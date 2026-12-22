// @ts-check
/**
 * Tier-Bucketed Building Collapse Geometry Updater (`src/world/collapse-tiers.js`).
 * Pre-buckets building triangles by `(cellIdx, storyIdx)` tier (`nx * nz * 4` tiers total) and caches each
 * tier's last written visual state so untouched standing bays and settled (`p >= 1`) rubble tiers are skipped
 * in O(1), avoiding redundant full-mesh vertex loops and VBO re-uploads without changing a single pixel.
 */
import { clamp } from '../core/util.js';

/** @param {number} x */
function smoothStep01(x) {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Classify building kind once at init for fracture glow tint (`0=default, 1=cryo, 2=bio, 3=elec`) & smolder flag.
 * @param {string} kind
 */
function classifyKindFlags(kind) {
  const isC =
    kind === 'cryo_warehouse' ||
    kind === 'desalination_tower' ||
    kind === 'seawall_gate' ||
    kind === 'hatchery_manifold' ||
    kind === 'ark_train_loader';
  const isB =
    kind === 'cloning_vat' ||
    kind === 'geodesic_dome' ||
    kind === 'seed_greenhouse' ||
    kind === 'nutrient_silo' ||
    kind === 'agri_lab';
  const isE =
    kind === 'power_substation' ||
    kind === 'ark_umbilical_pylon' ||
    kind === 'radar_mast' ||
    kind === 'skyrail_span';
  const smolderKind =
    kind === 'broiler_gantry' ||
    kind === 'cloning_vat' ||
    kind === 'power_substation' ||
    kind === 'ark_umbilical_pylon' ||
    kind === 'desalination_tower' ||
    kind === 'cryo_warehouse' ||
    kind === 'reactor_core';
  return { isC, isB, isE, smolderKind };
}

/**
 * Build CSR per-tier triangle buckets and dirty/settled state caches for a destructible building.
 * @param {Uint8Array} triCell
 * @param {Uint8Array} triStory
 * @param {number} cellCount
 * @param {string} kind
 */
export function buildCollapseTierIndex(triCell, triStory, cellCount, kind) {
  const numTiers = cellCount * 4;
  const triCount = triCell.length;
  const tierOffset = new Int32Array(numTiers + 1);
  for (let t = 0; t < triCount; t++) {
    tierOffset[triCell[t] * 4 + triStory[t] + 1]++;
  }
  for (let i = 0; i < numTiers; i++) {
    tierOffset[i + 1] += tierOffset[i];
  }
  const cursor = new Int32Array(tierOffset.subarray(0, numTiers));
  const tierTris = new Uint32Array(triCount);
  for (let t = 0; t < triCount; t++) {
    const tid = triCell[t] * 4 + triStory[t];
    tierTris[cursor[tid]++] = t;
  }
  const flags = classifyKindFlags(kind);
  return {
    numTiers,
    tierOffset,
    tierTris,
    isC: flags.isC,
    isB: flags.isB,
    isE: flags.isE,
    smolderKind: flags.smolderKind,
    tierMode: new Uint8Array(numTiers),
    tierP: new Float64Array(numTiers).fill(-1),
    tierHp: new Float64Array(numTiers).fill(-1),
    tierStage: new Uint8Array(numTiers),
    tierScar: new Uint8Array(numTiers),
    tierLeanX: new Float64Array(numTiers),
    tierLeanZ: new Float64Array(numTiers),
  };
}

/** Reset per-tier cached visual state after restoring original geometry buffers. @param {any} td */
export function resetCollapseTierCache(td) {
  if (!td) return;
  td.tierMode.fill(0);
  td.tierP.fill(-1);
  td.tierHp.fill(-1);
  td.tierStage.fill(0);
  td.tierScar.fill(0);
  td.tierLeanX.fill(0);
  td.tierLeanZ.fill(0);
}

/**
 * Update ONLY actively groaning, newly damaged, or actively falling building tiers in `pArr`/`cArr`/`fxArr`.
 * Skips untouched standing bays and settled (`p >= 1`) rubble tiers with 0 redundant vertex writes.
 * @param {any} bld
 * @param {any} f
 * @param {Float32Array} pArr
 * @param {Float32Array} cArr
 * @param {Float32Array | null} fxArr
 * @returns {{ posDirty: boolean, colDirty: boolean, fxDirty: boolean, updatedTris: number }}
 */
export function updateCollapseGeometryTiered(bld, f, pArr, cArr, fxArr) {
  const cells = bld.cells;
  let td = f.tiers;
  if (!td) {
    td = f.tiers = buildCollapseTierIndex(f.triCell, f.triStory, cells.length, bld.kind);
  }
  const oPos = f.origPos;
  const oCol = f.origCol;
  const triHash = f.triHash;
  const triEmissive = f.triEmissive;
  const { tierOffset, tierTris, tierMode, tierP, tierHp, tierStage, tierScar, tierLeanX, tierLeanZ } = td;
  const { isC, isB, isE, smolderKind } = td;

  let posDirty = false;
  let colDirty = false;
  let fxDirty = false;
  let updatedTris = 0;

  for (let cIdx = 0; cIdx < cells.length; cIdx++) {
    const c = cells[cIdx];
    const cellDmg = clamp(1 - (c.hp || 0) / Math.max(1, c.maxHp || 1), 0, 1);
    const bayDamaged = c.stage >= 1 || cellDmg > 0.22;
    const leanX = c.leanX;
    const leanZ = c.leanZ;
    const baseTid = cIdx * 4;

    for (let s = 0; s < 4; s++) {
      const tid = baseTid + s;
      const start = tierOffset[tid];
      const end = tierOffset[tid + 1];
      if (start === end) continue;

      const st = c.tiers[s];
      if (!st.falling || st.delay > 0) {
        const groaning = st.falling && st.delay > 0 && st.delay < 0.45;
        const scarNeighbor = (s < 3 && c.tiers[s + 1].falling) || (s > 0 && c.tiers[s - 1].falling) || bayDamaged;
        const scarFlag = scarNeighbor ? 1 : 0;

        if (!groaning) {
          if (!bayDamaged && !scarNeighbor) {
            if (tierMode[tid] === 0) continue;
          } else if (
            tierMode[tid] === 1 &&
            tierHp[tid] === c.hp &&
            tierStage[tid] === c.stage &&
            tierScar[tid] === scarFlag &&
            tierLeanX[tid] === leanX &&
            tierLeanZ[tid] === leanZ
          ) {
            continue;
          }
        }

        const dmgLean = bayDamaged ? Math.min(0.55, s * (0.08 + cellDmg * 0.12)) : 0;
        const sag = groaning ? (0.45 - st.delay) * 0.35 : dmgLean * 0.45;
        const soot = scarNeighbor ? Math.min(0.32, 0.12 + cellDmg * 0.22) : 0;
        const glowR = (isC ? 0.05 : isB ? 0.04 : isE ? 0.06 : 0.28) * cellDmg;
        const glowG = (isC ? 0.24 : isB ? 0.32 : isE ? 0.28 : 0.14) * cellDmg;
        const glowB = (isC ? 0.34 : isB ? 0.14 : isE ? 0.36 : 0.0) * cellDmg;
        const leanOffX = leanX * dmgLean;
        const leanOffZ = leanZ * dmgLean;
        const blowThr = 0.35 + cellDmg * 0.35;
        const canGlow = scarNeighbor && cellDmg > 0.48;
        const baseR = groaning ? 0.80 : 1.0 - soot;
        const baseG = groaning ? 0.78 : 1.0 - soot * 1.15;
        const baseB = groaning ? 0.76 : 1.0 - soot * 1.3;
        const stDelay95 = groaning ? st.delay * 95 : 0;

        for (let k = start; k < end; k++) {
          const t = tierTris[k];
          const tremor = groaning ? Math.sin(stDelay95 + t) * 0.10 : 0;
          const emKind = triEmissive[t];
          const h = triHash[t];
          const windowBlown = !groaning && emKind === 2 && scarNeighbor && h < blowThr;
          const fractureGlow = canGlow && h > 0.8;
          const toneR = (windowBlown ? 0.38 : baseR) + (fractureGlow ? glowR : 0);
          const toneG = (windowBlown ? 0.38 : baseG) + (fractureGlow ? glowG : 0);
          const toneB = (windowBlown ? 0.42 : baseB) + (fractureGlow ? glowB : 0);
          if (fxArr && ((emKind === 1 && scarNeighbor) || (emKind !== 1 && fractureGlow))) {
            const flickW = emKind === 1 ? (h < 0.72 ? (cellDmg > 0.55 ? 5.0 : 6.0) : 0.0) : 2.2;
            const i0 = t * 3;
            if (fxArr[i0 * 4 + 3] !== flickW) {
              fxArr[i0 * 4 + 3] = fxArr[(i0 + 1) * 4 + 3] = fxArr[(i0 + 2) * 4 + 3] = flickW;
              fxDirty = true;
            }
          }
          const ox = tremor + leanOffX;
          const oz = -tremor * 0.7 + leanOffZ;
          const base = t * 9;
          for (let v = 0; v < 3; v++) {
            const vi = base + v * 3;
            pArr[vi] = oPos[vi] + ox;
            pArr[vi + 1] = Math.max(0.08, oPos[vi + 1] - sag);
            pArr[vi + 2] = oPos[vi + 2] + oz;
            cArr[vi] = oCol[vi] * toneR;
            cArr[vi + 1] = oCol[vi + 1] * toneG;
            cArr[vi + 2] = oCol[vi + 2] * toneB;
          }
        }

        posDirty = true;
        colDirty = true;
        updatedTris += end - start;
        tierMode[tid] = groaning ? 2 : bayDamaged || scarNeighbor ? 1 : 0;
        tierHp[tid] = c.hp;
        tierStage[tid] = c.stage;
        tierScar[tid] = scarFlag;
        tierLeanX[tid] = leanX;
        tierLeanZ[tid] = leanZ;
        continue;
      }

      // Falling or settled rubble tier (`st.falling && st.delay <= 0`)
      const p = st.p;
      if (tierMode[tid] === 3 && tierP[tid] === p && tierLeanX[tid] === leanX && tierLeanZ[tid] === leanZ) {
        continue;
      }

      const fallT = p <= 0.22 ? 0 : (p - 0.22) / 0.78;
      const drop = Math.pow(fallT, 1.92);
      const oneMinusDrop = 1 - drop;
      const spillMul = p * 0.35 + Math.pow(fallT, 1.08) * 0.95;
      const storySpillBase = 1.25 + s * 0.78;
      const storyRubbleOff = 0.24 + (s & 1) * 0.38;
      const groundContact = smoothStep01((drop - 0.78) / 0.22);
      const vertFlatten = 1 - groundContact * 0.52;
      const horizShrink = 1 - groundContact * 0.26;
      const pUnder26 = p < 0.26;
      const shudAmp = pUnder26 ? 0.16 * (p / 0.26) : 0;
      const p135 = p * 135;
      const pUnder22 = p < 0.22;
      const airBase = pUnder22 ? (p / 0.22) * 0.16 : 0.16 + fallT * 0.75;
      const airHashMul = pUnder22 ? 0 : fallT * 0.55;
      const pGe45 = p >= 0.45;
      const neonShade = pGe45 ? 0.14 : Math.max(0.14, 1 - p * 3.5);
      const canSmolder = smolderKind && pGe45;

      for (let k = start; k < end; k++) {
        const t = tierTris[k];
        const base = t * 9;
        const h = triHash[t];
        const isNeon = triEmissive[t] === 1;
        const shudder = pUnder26 ? Math.sin(p135 + h * 14) * shudAmp : 0;
        const spill = spillMul * (storySpillBase + h * 1.65);
        const rubbleH = storyRubbleOff + h * 1.65;
        const airAngle = airBase + h * airHashMul;
        const cosA = Math.cos(airAngle);
        const sinA = Math.sin(airAngle);
        const smolder = canSmolder && h > 0.88;
        const shade = isNeon ? neonShade : smolder ? 0.92 : 1 - Math.min(0.40, p * (0.22 + h * 0.26));

        if (fxArr && ((isNeon && pGe45) || smolder)) {
          const i0 = t * 3;
          const wantW = smolder ? 1.6 : 0;
          if (fxArr[i0 * 4 + 3] !== wantW) {
            fxArr[i0 * 4 + 3] = fxArr[(i0 + 1) * 4 + 3] = fxArr[(i0 + 2) * 4 + 3] = wantW;
            fxDirty = true;
          }
        }

        const cx = (oPos[base] + oPos[base + 3] + oPos[base + 6]) / 3;
        const cy = (oPos[base + 1] + oPos[base + 4] + oPos[base + 7]) / 3;
        const cz = (oPos[base + 2] + oPos[base + 5] + oPos[base + 8]) / 3;
        const targetY = cy * oneMinusDrop + rubbleH * drop;
        const shiftX = leanX * spill + shudder + (h - 0.5) * drop * 1.25;
        const shiftZ = leanZ * spill - shudder * 0.7 + (0.5 - h) * drop * 1.25;

        for (let v = 0; v < 3; v++) {
          const vi = base + v * 3;
          const dx = (oPos[vi] - cx) * horizShrink;
          const dy = (oPos[vi + 1] - cy) * vertFlatten;
          const dz = (oPos[vi + 2] - cz) * horizShrink;
          const rad = dx * leanX + dz * leanZ;
          const perpX = dx - rad * leanX;
          const perpZ = dz - rad * leanZ;
          const rotRad = rad * cosA + dy * sinA;
          const rotY = -rad * sinA + dy * cosA;

          pArr[vi] = cx + shiftX + perpX + rotRad * leanX;
          pArr[vi + 1] = Math.max(0.10, targetY + rotY);
          pArr[vi + 2] = cz + shiftZ + perpZ + rotRad * leanZ;
          cArr[vi] = oCol[vi] * shade;
          cArr[vi + 1] = oCol[vi + 1] * shade;
          cArr[vi + 2] = oCol[vi + 2] * shade;
        }
      }

      posDirty = true;
      colDirty = true;
      updatedTris += end - start;
      tierMode[tid] = 3;
      tierP[tid] = p;
      tierLeanX[tid] = leanX;
      tierLeanZ[tid] = leanZ;
    }
  }

  return { posDirty, colDirty, fxDirty, updatedTris };
}
