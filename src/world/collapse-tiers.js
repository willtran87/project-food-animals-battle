// @ts-check
/**
 * Contiguous Tier-Bucketed Building Collapse Geometry Updater (`src/world/collapse-tiers.js`).
 *  - Counting-sorts non-indexed destructible building triangles into contiguous `(cellIdx, storyIdx)` tiers once
 *    at arena build so inner collapse loops write sequentially in memory with precomputed centroids & trig LUTs.
 *  - Caches per-tier visual & quantized color state so untouched bays, settled rubble, and unchanged color steps
 *    skip redundant vertex writes and upload only the contiguous dirty triangle range via `addUpdateRange`.
 */
import { clamp } from '../core/util.js';

const LUT_N = 1024;
const LUT_MASK = LUT_N - 1;
const LUT_SCALE = LUT_N / (Math.PI * 2);
const COS_LUT = new Float32Array(LUT_N);
const SIN_LUT = new Float32Array(LUT_N);
for (let i = 0; i < LUT_N; i++) {
  const a = (i / LUT_N) * Math.PI * 2;
  COS_LUT[i] = Math.cos(a);
  SIN_LUT[i] = Math.sin(a);
}

/** @param {number} x */
function smoothStep01(x) {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Classify building kind once at init for fracture glow tint & smolder flag.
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
 * Build per-tier triangle index & state caches without permuting geometry buffers (fallback path).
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
    contiguous: false,
    numTiers,
    tierOffset,
    tierTris,
    triCenter: /** @type {Float32Array | null} */ (null),
    triLocal: /** @type {Float32Array | null} */ (null),
    isC: flags.isC,
    isB: flags.isB,
    isE: flags.isE,
    smolderKind: flags.smolderKind,
    tierMode: new Uint8Array(numTiers),
    tierP: new Float64Array(numTiers).fill(-1),
    tierColStep: new Int16Array(numTiers).fill(-1),
    tierHp: new Float64Array(numTiers).fill(-1),
    tierStage: new Uint8Array(numTiers),
    tierScar: new Uint8Array(numTiers),
    tierLeanX: new Float64Array(numTiers),
    tierLeanZ: new Float64Array(numTiers),
  };
}

/**
 * Counting-sort a non-indexed building's BufferGeometry attributes & per-triangle metadata into contiguous
 * `(cellIdx, storyIdx)` tier slices and precompute triangle centroids + local vertex offsets once at arena build.
 * @param {any} geo
 * @param {Uint8Array} triCell
 * @param {Uint8Array} triStory
 * @param {Float32Array} triHash
 * @param {Uint8Array} triEmissive
 * @param {number} cellCount
 * @param {string} kind
 */
export function packBuildingCollapseTiers(geo, triCell, triStory, triHash, triEmissive, cellCount, kind) {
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
  const order = new Uint32Array(triCount);
  for (let t = 0; t < triCount; t++) {
    const tid = triCell[t] * 4 + triStory[t];
    order[cursor[tid]++] = t;
  }

  // Permute every BufferAttribute in-place so each tier spans a single contiguous GPU VBO slice
  const attrs = geo?.attributes || {};
  for (const key of Object.keys(attrs)) {
    const attr = attrs[key];
    const src = attr?.array;
    if (!src || attr.count !== triCount * 3) continue;
    const stride = attr.itemSize * 3;
    const tmp = new src.constructor(src.length);
    for (let k = 0; k < triCount; k++) {
      const sOff = order[k] * stride;
      const dOff = k * stride;
      for (let j = 0; j < stride; j++) tmp[dOff + j] = src[sOff + j];
    }
    src.set(tmp);
    attr.needsUpdate = true;
  }

  const nextCell = new Uint8Array(triCount);
  const nextStory = new Uint8Array(triCount);
  const nextHash = new Float32Array(triCount);
  const nextEm = new Uint8Array(triCount);
  for (let k = 0; k < triCount; k++) {
    const old = order[k];
    nextCell[k] = triCell[old];
    nextStory[k] = triStory[old];
    nextHash[k] = triHash[old];
    nextEm[k] = triEmissive[old];
  }
  triCell.set(nextCell);
  triStory.set(nextStory);
  triHash.set(nextHash);
  triEmissive.set(nextEm);

  // Precompute per-triangle centroid & local offsets from sorted positions (eliminates hot per-frame centroid math)
  const posArr = /** @type {Float32Array} */ (attrs.position.array);
  const triCenter = new Float32Array(triCount * 3);
  const triLocal = new Float32Array(triCount * 9);
  for (let t = 0; t < triCount; t++) {
    const b = t * 9;
    const cx = (posArr[b] + posArr[b + 3] + posArr[b + 6]) * (1 / 3);
    const cy = (posArr[b + 1] + posArr[b + 4] + posArr[b + 7]) * (1 / 3);
    const cz = (posArr[b + 2] + posArr[b + 5] + posArr[b + 8]) * (1 / 3);
    const cOff = t * 3;
    triCenter[cOff] = cx;
    triCenter[cOff + 1] = cy;
    triCenter[cOff + 2] = cz;
    for (let v = 0; v < 3; v++) {
      const vi = b + v * 3;
      triLocal[vi] = posArr[vi] - cx;
      triLocal[vi + 1] = posArr[vi + 1] - cy;
      triLocal[vi + 2] = posArr[vi + 2] - cz;
    }
  }

  const flags = classifyKindFlags(kind);
  return {
    contiguous: true,
    numTiers,
    tierOffset,
    tierTris: /** @type {Uint32Array | null} */ (null),
    triCenter,
    triLocal,
    isC: flags.isC,
    isB: flags.isB,
    isE: flags.isE,
    smolderKind: flags.smolderKind,
    tierMode: new Uint8Array(numTiers),
    tierP: new Float64Array(numTiers).fill(-1),
    tierColStep: new Int16Array(numTiers).fill(-1),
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
  if (td.tierColStep) td.tierColStep.fill(-1);
  td.tierHp.fill(-1);
  td.tierStage.fill(0);
  td.tierScar.fill(0);
  td.tierLeanX.fill(0);
  td.tierLeanZ.fill(0);
}

/**
 * Update ONLY actively groaning, newly damaged, or actively falling building tiers in `pArr`/`cArr`/`fxArr`.
 * Returns tight contiguous dirty triangle ranges so `city-debris.js` uploads minimal `gl.bufferSubData` slices.
 * @param {any} bld
 * @param {any} f
 * @param {Float32Array} pArr
 * @param {Float32Array} cArr
 * @param {Float32Array | null} fxArr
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
  const {
    contiguous,
    tierOffset,
    tierTris,
    triCenter,
    triLocal,
    tierMode,
    tierP,
    tierColStep,
    tierHp,
    tierStage,
    tierScar,
    tierLeanX,
    tierLeanZ,
    isC,
    isB,
    isE,
    smolderKind,
  } = td;

  let posMinTri = 0x7fffffff;
  let posMaxTri = -1;
  let colMinTri = 0x7fffffff;
  let colMaxTri = -1;
  let fxMinTri = 0x7fffffff;
  let fxMaxTri = -1;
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
        const nextMode = groaning ? 2 : bayDamaged || scarNeighbor ? 1 : 0;
        const writeCol =
          tierMode[tid] !== nextMode || tierHp[tid] !== c.hp || tierStage[tid] !== c.stage || tierScar[tid] !== scarFlag;

        for (let k = start; k < end; k++) {
          const t = contiguous ? k : tierTris[k];
          const tremor = groaning ? SIN_LUT[((stDelay95 + t) * LUT_SCALE) & LUT_MASK] * 0.10 : 0;
          const ox = tremor + leanOffX;
          const oz = -tremor * 0.7 + leanOffZ;
          const base = t * 9;

          pArr[base] = oPos[base] + ox;
          pArr[base + 1] = Math.max(0.08, oPos[base + 1] - sag);
          pArr[base + 2] = oPos[base + 2] + oz;
          pArr[base + 3] = oPos[base + 3] + ox;
          pArr[base + 4] = Math.max(0.08, oPos[base + 4] - sag);
          pArr[base + 5] = oPos[base + 5] + oz;
          pArr[base + 6] = oPos[base + 6] + ox;
          pArr[base + 7] = Math.max(0.08, oPos[base + 7] - sag);
          pArr[base + 8] = oPos[base + 8] + oz;

          if (writeCol) {
            const emKind = triEmissive[t];
            const h = triHash[t];
            const windowBlown = !groaning && emKind === 2 && scarNeighbor && h < blowThr;
            const fractureGlow = canGlow && h > 0.8;
            const toneR = (windowBlown ? 0.38 : baseR) + (fractureGlow ? glowR : 0);
            const toneG = (windowBlown ? 0.38 : baseG) + (fractureGlow ? glowG : 0);
            const toneB = (windowBlown ? 0.42 : baseB) + (fractureGlow ? glowB : 0);
            cArr[base] = oCol[base] * toneR;
            cArr[base + 1] = oCol[base + 1] * toneG;
            cArr[base + 2] = oCol[base + 2] * toneB;
            cArr[base + 3] = oCol[base + 3] * toneR;
            cArr[base + 4] = oCol[base + 4] * toneG;
            cArr[base + 5] = oCol[base + 5] * toneB;
            cArr[base + 6] = oCol[base + 6] * toneR;
            cArr[base + 7] = oCol[base + 7] * toneG;
            cArr[base + 8] = oCol[base + 8] * toneB;
            if (fxArr && ((emKind === 1 && scarNeighbor) || (emKind !== 1 && fractureGlow))) {
              const flickW = emKind === 1 ? (h < 0.72 ? (cellDmg > 0.55 ? 5.0 : 6.0) : 0.0) : 2.2;
              const i0 = t * 12;
              if (fxArr[i0 + 3] !== flickW) {
                fxArr[i0 + 3] = fxArr[i0 + 7] = fxArr[i0 + 11] = flickW;
                if (t < fxMinTri) fxMinTri = t;
                if (t + 1 > fxMaxTri) fxMaxTri = t + 1;
              }
            }
          }
        }

        if (contiguous) {
          if (start < posMinTri) posMinTri = start;
          if (end > posMaxTri) posMaxTri = end;
          if (writeCol) {
            if (start < colMinTri) colMinTri = start;
            if (end > colMaxTri) colMaxTri = end;
          }
        } else {
          posMinTri = 0;
          posMaxTri = f.triHash.length;
          if (writeCol) {
            colMinTri = 0;
            colMaxTri = f.triHash.length;
          }
        }
        updatedTris += end - start;
        tierMode[tid] = nextMode;
        tierColStep[tid] = -1;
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
      const colStep = p >= 1 ? 16 : (p * 16) | 0;
      const writeCol = tierMode[tid] !== 3 || tierColStep[tid] !== colStep;
      const drop125 = drop * 1.25;

      for (let k = start; k < end; k++) {
        const t = contiguous ? k : tierTris[k];
        const base = t * 9;
        const h = triHash[t];
        const shudder = pUnder26 ? SIN_LUT[((p135 + h * 14) * LUT_SCALE) & LUT_MASK] * shudAmp : 0;
        const spill = spillMul * (storySpillBase + h * 1.65);
        const rubbleH = storyRubbleOff + h * 1.65;
        const lutIdx = ((airBase + h * airHashMul) * LUT_SCALE) & LUT_MASK;
        const cosA = COS_LUT[lutIdx];
        const sinA = SIN_LUT[lutIdx];

        let cx, cy, cz;
        if (triCenter) {
          const cOff = t * 3;
          cx = triCenter[cOff];
          cy = triCenter[cOff + 1];
          cz = triCenter[cOff + 2];
        } else {
          cx = (oPos[base] + oPos[base + 3] + oPos[base + 6]) * (1 / 3);
          cy = (oPos[base + 1] + oPos[base + 4] + oPos[base + 7]) * (1 / 3);
          cz = (oPos[base + 2] + oPos[base + 5] + oPos[base + 8]) * (1 / 3);
        }

        const targetY = cy * oneMinusDrop + rubbleH * drop;
        const baseX = cx + leanX * spill + shudder + (h - 0.5) * drop125;
        const baseZ = cz + leanZ * spill - shudder * 0.7 + (0.5 - h) * drop125;

        for (let v = 0; v < 3; v++) {
          const vi = base + v * 3;
          const dx = (triLocal ? triLocal[vi] : oPos[vi] - cx) * horizShrink;
          const dy = (triLocal ? triLocal[vi + 1] : oPos[vi + 1] - cy) * vertFlatten;
          const dz = (triLocal ? triLocal[vi + 2] : oPos[vi + 2] - cz) * horizShrink;
          const rad = dx * leanX + dz * leanZ;
          const rotRad = rad * cosA + dy * sinA;
          const rotY = -rad * sinA + dy * cosA;
          const dRad = rotRad - rad;

          pArr[vi] = baseX + dx + dRad * leanX;
          pArr[vi + 1] = Math.max(0.10, targetY + rotY);
          pArr[vi + 2] = baseZ + dz + dRad * leanZ;
        }

        if (writeCol) {
          const isNeon = triEmissive[t] === 1;
          const smolder = canSmolder && h > 0.88;
          const shade = isNeon ? neonShade : smolder ? 0.92 : 1 - Math.min(0.40, p * (0.22 + h * 0.26));
          cArr[base] = oCol[base] * shade;
          cArr[base + 1] = oCol[base + 1] * shade;
          cArr[base + 2] = oCol[base + 2] * shade;
          cArr[base + 3] = oCol[base + 3] * shade;
          cArr[base + 4] = oCol[base + 4] * shade;
          cArr[base + 5] = oCol[base + 5] * shade;
          cArr[base + 6] = oCol[base + 6] * shade;
          cArr[base + 7] = oCol[base + 7] * shade;
          cArr[base + 8] = oCol[base + 8] * shade;

          if (fxArr && ((isNeon && pGe45) || smolder)) {
            const i0 = t * 12;
            const wantW = smolder ? 1.6 : 0;
            if (fxArr[i0 + 3] !== wantW) {
              fxArr[i0 + 3] = fxArr[i0 + 7] = fxArr[i0 + 11] = wantW;
              if (t < fxMinTri) fxMinTri = t;
              if (t + 1 > fxMaxTri) fxMaxTri = t + 1;
            }
          }
        }
      }

      if (contiguous) {
        if (start < posMinTri) posMinTri = start;
        if (end > posMaxTri) posMaxTri = end;
        if (writeCol) {
          if (start < colMinTri) colMinTri = start;
          if (end > colMaxTri) colMaxTri = end;
        }
      } else {
        posMinTri = 0;
        posMaxTri = f.triHash.length;
        if (writeCol) {
          colMinTri = 0;
          colMaxTri = f.triHash.length;
        }
      }
      updatedTris += end - start;
      tierMode[tid] = 3;
      tierP[tid] = p;
      tierColStep[tid] = colStep;
      tierLeanX[tid] = leanX;
      tierLeanZ[tid] = leanZ;
    }
  }

  return {
    posDirty: posMaxTri > posMinTri,
    posMinTri: posMaxTri > posMinTri ? posMinTri : 0,
    posMaxTri: posMaxTri > posMinTri ? posMaxTri : 0,
    colDirty: colMaxTri > colMinTri,
    colMinTri: colMaxTri > colMinTri ? colMinTri : 0,
    colMaxTri: colMaxTri > colMinTri ? colMaxTri : 0,
    fxDirty: fxMaxTri > fxMinTri,
    fxMinTri: fxMaxTri > fxMinTri ? fxMinTri : 0,
    fxMaxTri: fxMaxTri > fxMinTri ? fxMaxTri : 0,
    updatedTris,
  };
}
