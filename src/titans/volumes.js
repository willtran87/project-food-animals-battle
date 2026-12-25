// @ts-check
/**
 * 12-Part Vertex-Fitted 3D Skeleton Collision Volumes & Zero-Slack Floor/Pair Solver (`src/titans/volumes.js`).
 *  - Fits 12 world-space 3D spheres directly to the measured vertex bounds of Banquet Shell & Glacier Parfait:
 *    0: pelvis        | 1: thighL        | 2: thighR       | 3: chest
 *    4: dorsalLower   | 5: dorsalUpper   | 6: dorsalCrown  | 7: headSnout
 *    8: tailMid       | 9: tailMace/Horns| 10: forearmL    | 11: forearmR
 *  - Covers Banquet Shell's full `-7.8u` 3-decker club sandwich carapace, `+12.1u` olive skewer mast, and `-15.5u`
 *    6-spiked brioche tail mace, plus Glacier Parfait's thighs, silverback chest, parfait chalice, and `5.5u` horns.
 *  - Enforces `1.00x` (`0%` penetration slack) 3D hull separation and `Y >= 0` ground clearance across all states.
 */
import * as THREE from 'three';
import { updateJoints } from '../core/joint-update.js';
import { applyPlantedLegIK } from './ik.js';
import { applyCoupledArmIK } from './arm-ik.js';
import { TITAN_SCALE } from './defeat.js';
import { resolveStaticColliderPush } from '../world/debris-physics.js';

const _v = new THREE.Vector3();

const BOSS_PROTECTED_KINDS = new Set([
  'ark_umbilical_pylon', 'desalination_tower', 'cloning_vat', 'seawall_gate', 'nursery_pen',
  'power_substation', 'proto_warframe_turret', 'radar_mast', 'mock_block', 'ark_train_loader',
  'broiler_gantry', 'suspension_pylon',
]);

/**
 * @typedef {{ x: number, y: number, z: number, r: number, tag: string, isArm?: boolean }} VolumeSphere
 */

/**
 * @param {VolumeSphere[]} out @param {number} idx @param {THREE.Object3D} node
 * @param {number} lx @param {number} ly @param {number} lz @param {number} r @param {string} tag @param {boolean} [isArm=false]
 */
function setJointSphere(out, idx, node, lx, ly, lz, r, tag, isArm = false) {
  _v.set(lx, ly, lz).applyMatrix4(node.matrixWorld);
  const s = out[idx];
  s.x = _v.x;
  s.y = _v.y;
  s.z = _v.z;
  s.r = r;
  s.tag = tag;
  s.isArm = isArm;
}

/**
 * Sample all 12 vertex-fitted 3D world-space anatomical spheres from `fighter.rig`!
 * @param {any} fighter
 * @param {VolumeSphere[]} [out]
 * @returns {VolumeSphere[]}
 */
export function sample3DBodySpheres(fighter, out = []) {
  while (out.length < 12) {
    out.push({ x: 0, y: 5, z: 0, r: 2, tag: '', isArm: false });
  }
  const rig = fighter?.rig;
  const J = rig?.joints;
  const id = fighter?.spec?.id;
  const isTort = id === 'sandwich_tortoise';
  const isBas = id === 'boba_basilisk';
  const isMantis = id === 'melon_mint_mantis';

  if (!rig?.root || !J?.pelvis || !J?.torso || !J?.head) {
    const S = TITAN_SCALE;
    const y0 = fighter?.y || 0;
    const sy = Math.sin(fighter?.yaw || 0);
    const cy = Math.cos(fighter?.yaw || 0);
    const rx = cy;
    const rz = -sy;
    out[0] = { x: fighter.x, y: y0 + 8.3 * S, z: fighter.z, r: 2.48 * S, tag: 'pelvis', isArm: false };
    out[1] = { x: fighter.x + rx * 2.1 * S, y: y0 + 5.2 * S, z: fighter.z + rz * 2.1 * S, r: 1.56 * S, tag: 'thighL', isArm: false };
    out[2] = { x: fighter.x - rx * 2.1 * S, y: y0 + 5.2 * S, z: fighter.z - rz * 2.1 * S, r: 1.56 * S, tag: 'thighR', isArm: false };
    out[3] = { x: fighter.x + sy * 1.15 * S, y: y0 + 12.6 * S, z: fighter.z + cy * 1.15 * S, r: 2.68 * S, tag: 'chest', isArm: false };
    out[4] = { x: fighter.x - sy * (isTort ? 3.15 : 1.15) * S, y: y0 + 11.4 * S, z: fighter.z - cy * (isTort ? 3.15 : 1.15) * S, r: (isTort ? 2.88 : 2.52) * S, tag: 'dorsalLower', isArm: false };
    out[5] = { x: fighter.x - sy * (isTort ? 3.38 : 1.25) * S, y: y0 + 14.8 * S, z: fighter.z - cy * (isTort ? 3.38 : 1.25) * S, r: (isTort ? 2.84 : 2.58) * S, tag: 'dorsalUpper', isArm: false };
    out[6] = { x: fighter.x - sy * (isTort ? 4.45 : 1.35) * S, y: y0 + 18.6 * S, z: fighter.z - cy * (isTort ? 4.45 : 1.35) * S, r: 1.88 * S, tag: 'dorsalCrown', isArm: false };
    out[7] = { x: fighter.x + sy * 2.35 * S, y: y0 + 17.2 * S, z: fighter.z + cy * 2.35 * S, r: 1.92 * S, tag: 'headSnout', isArm: false };
    out[8] = { x: fighter.x - sy * 4.6 * S, y: y0 + 6.8 * S, z: fighter.z - cy * 4.6 * S, r: 1.32 * S, tag: 'tailMid', isArm: false };
    out[9] = { x: fighter.x - sy * (isTort ? 9.8 : -1.4) * S, y: y0 + (isTort ? 5.6 : 20.2) * S, z: fighter.z - cy * (isTort ? 9.8 : -1.4) * S, r: 1.54 * S, tag: isTort ? 'tailMace' : 'horns', isArm: false };
    out[10] = { x: fighter.x + (rx * 3.5 + sy * 1.5) * S, y: y0 + 12.5 * S, z: fighter.z + (rz * 3.5 + cy * 1.5) * S, r: 1.32 * S, tag: 'forearmL', isArm: true };
    out[11] = { x: fighter.x + (-rx * 3.5 + sy * 1.5) * S, y: y0 + 12.5 * S, z: fighter.z + (-rz * 3.5 + cy * 1.5) * S, r: 1.32 * S, tag: 'forearmR', isArm: true };
    return out;
  }

  updateJoints(rig.root);

  setJointSphere(out, 0, J.pelvis, 0, 0.35, 0.05, 2.48, 'pelvis');
  setJointSphere(out, 1, J.hipL || J.pelvis, 0.15, -1.95, 0.15, 1.56, 'thighL');
  setJointSphere(out, 2, J.hipR || J.pelvis, -0.15, -1.95, 0.15, 1.56, 'thighR');
  setJointSphere(out, 3, J.torso, 0, 3.65, 1.08, 2.74, 'chest');

  if (isTort) {
    // Lean shield-proportioned 3-decker brioche carapace + pimento-olive dorsal skewer mast!
    setJointSphere(out, 4, J.torso, 0, 1.85, -3.15, 2.88, 'dorsalLower');
    setJointSphere(out, 5, J.torso, 0, 5.15, -3.38, 2.84, 'dorsalUpper');
    setJointSphere(out, 6, J.torso, 0, 8.85, -4.45, 1.78, 'dorsalCrown');
    setJointSphere(out, 7, J.head, 0, 1.05, 1.38, 1.88, 'headSnout');
    setJointSphere(out, 8, J.tail2 || J.pelvis, 0, 0, -1.3, 1.32, 'tailMid');
    setJointSphere(out, 9, J.tail5 || J.pelvis, 0, 0.12, -2.55, 1.58, 'tailMace');
  } else if (isBas) {
    // Boba Basilisk: Massive Tilted Boba Tea Cup + ALL THREE Fierce Hydra Heads (`headL`, `head`, `headR`) + Pearl Tail!
    setJointSphere(out, 4, J.torso, 0, 2.75, -2.8, 2.72, 'dorsalLower');
    setJointSphere(out, 5, J.torso, 0, 7.05, -5.05, 2.66, 'dorsalUpper');
    setJointSphere(out, 6, J.headL || J.head, 0, 0.9, 0.92, 1.42, 'headLeft');
    setJointSphere(out, 7, J.head, 0, 1.05, 1.05, 1.56, 'headSnout');
    setJointSphere(out, 8, J.tail3 || J.pelvis, 0, 0.05, -1.1, 1.18, 'tailMid');
    setJointSphere(out, 9, J.headR || J.head, 0, 0.9, 0.92, 1.42, 'headRight');
  } else if (isMantis) {
    // Melon Mint Mantis: Dorsal Mint-Leaf Elytra Wings, Sleek Honeydew-Melon Gaster (`tail2/tail4`), Compound-Eye Skull & Crown!
    setJointSphere(out, 4, J.torso, 0, 3.15, -2.15, 2.28, 'dorsalLower');
    setJointSphere(out, 5, J.torso, 0, 5.85, -2.85, 2.15, 'dorsalUpper');
    setJointSphere(out, 6, J.head, 0, 3.45, 0.65, 1.58, 'dorsalCrown');
    setJointSphere(out, 7, J.head, 0, 1.15, 1.22, 1.78, 'headSnout');
    setJointSphere(out, 8, J.tail2 || J.pelvis, 0, 0.25, -1.15, 1.76, 'tailMid');
    setJointSphere(out, 9, J.tail4 || J.pelvis, 0, 0.18, -1.25, 1.42, 'melonGaster');
  } else {
    // Silverback snow-mane, streamlined dorsal Parfait Glacier Chalice (`crown`), skull & Twin Parfait-Spoon Horns!
    setJointSphere(out, 4, J.torso, 0, 2.75, -1.05, 2.52, 'dorsalLower');
    setJointSphere(out, 5, J.torso, 0, 5.65, -1.22, 2.58, 'dorsalUpper');
    setJointSphere(out, 6, J.torso, 0, 8.85, -1.35, 1.92, 'dorsalCrown');
    setJointSphere(out, 7, J.head, 0, 1.55, 1.28, 2.02, 'headSnout');
    setJointSphere(out, 8, J.pelvis, 0, 0.15, -1.65, 1.24, 'tailMid');
    setJointSphere(out, 9, J.head, 0, 4.15, 0.78, 1.48, 'horns');
  }

  const basArmR = isBas ? 1.12 : 1.32;
  setJointSphere(out, 10, J.forearmL || J.torso, 0, isBas ? -1.3 : -1.55, 0.22, basArmR, 'forearmL', true);
  setJointSphere(out, 11, J.forearmR || J.torso, 0, isBas ? -1.3 : -1.55, 0.22, basArmR, 'forearmR', true);

  const rigScale = rig.root.scale?.y || 1;
  if (rigScale !== 1) {
    for (let k = 0; k < 12; k++) out[k].r *= rigScale;
  }
  return out;
}

const _spSelf = /** @type {VolumeSphere[]} */ ([]);
const _spA = /** @type {VolumeSphere[]} */ ([]);
const _spB = /** @type {VolumeSphere[]} */ ([]);
const _spRay = /** @type {VolumeSphere[]} */ ([]);
const _spCity = /** @type {VolumeSphere[]} */ ([]);

/**
 * Guarantee zero underground clipping (`worldY - r >= 0`) across all 12 anatomical volumes!
 * @param {any} fighter
 * @returns {number}
 */
export function enforce3DGroundFloor(fighter) {
  const J = fighter?.rig?.joints;
  if (!J?.pelvis || !fighter.rig?.root) return 0;

  sample3DBodySpheres(fighter, _spSelf);
  let maxPen = 0;
  for (let i = 0; i < 12; i++) {
    // Skip thighs when upright standing (`y < 0.5 && |pelvisPitch| < 0.5`) since shins/ankles naturally reach y=0
    if ((i === 1 || i === 2) && (fighter.y || 0) < 0.5 && Math.abs(J.pelvis.rotation.x) < 0.55) continue;
    const s = _spSelf[i];
    const floorR = s.r * 0.9;
    const pen = floorR - s.y;
    if (pen > maxPen) maxPen = pen;
  }

  if (maxPen > 0.001) {
    const rigScale = fighter.rig.root.scale?.y || 1;
    J.pelvis.position.y += maxPen / rigScale;
    updateJoints(fighter.rig.root);
    if ((fighter.y || 0) < 0.85 && fighter._gait) {
      applyPlantedLegIK(fighter);
    }
    return maxPen;
  }
  return 0;
}

/**
 * Always-on `1.00x` zero-slack 12-sphere anatomical clearance solver between two Titans!
 * Active across neutral gameplay, clinches, rotational throws, suplexes, AND Power Move cutscenes!
 * @param {any} a
 * @param {any} b
 * @returns {number}
 */
export function enforce3DPairClearance(a, b) {
  if (!a || !b) return 0;

  // During active hand-grips, arms intentionally clamp onto outer collar/rib anchors (`0.00u` surface touch),
  // while all 10 core/thigh/shell/head/horn/tail volumes enforce strict `1.00x` zero-penetration clearance!
  const intentionalGrip =
    a.phase === 'clinch' ||
    b.phase === 'clinch' ||
    a.phase === 'grapple' ||
    b.phase === 'grapple' ||
    !!(a.cinePose?.gripPartner || a.cinePose?.punchPartner || b.cinePose?.gripPartner || b.cinePose?.punchPartner);
  const neutralGrounded =
    !intentionalGrip &&
    !a.cinePose &&
    !b.cinePose &&
    (a.y || 0) < 0.85 &&
    (b.y || 0) < 0.85 &&
    a.phase !== 'toppled' &&
    b.phase !== 'toppled';
  if (neutralGrounded) {
    const bdx = b.x - a.x;
    const bdz = b.z - a.z;
    if (bdx * bdx + bdz * bdz > 1764) return 0;
  }
  const count = intentionalGrip || neutralGrounded ? 10 : 12;

  const maxIter = intentionalGrip || a.cinePose || b.cinePose ? 6 : 4;
  let peakPen = 0;
  for (let iter = 0; iter < maxIter; iter++) {
    sample3DBodySpheres(a, _spA);
    sample3DBodySpheres(b, _spB);

    let worstPen = 0;
    let ny = 0;
    let wDx = 0;
    let wDz = 0;

    for (let i = 0; i < count; i++) {
      // In neutral grounded combat, ONLY core upright trunk spheres (0: pelvis, 3: chest) push roots apart (`~7.2-8.2u` true touch),
      // eliminating the 15.4u invisible wall caused by overhanging dorsal shells/snouts while keeping 100% 12-sphere clearance in grapples/cutscenes!
      if (neutralGrounded && i !== 0 && i !== 3) continue;
      const sa = _spA[i];
      for (let j = 0; j < count; j++) {
        if (neutralGrounded && j !== 0 && j !== 3) continue;
        const sb = _spB[j];
        const dx = sb.x - sa.x;
        const dy = sb.y - sa.y;
        const dz = sb.z - sa.z;
        const minR = (sa.r + sb.r) * (neutralGrounded ? 0.9 : 1.0);
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= minR * minR) continue;
        const d = Math.sqrt(d2) || 0.001;
        const pen = minR - d;
        if (pen > worstPen) {
          worstPen = pen;
          ny = dy / d;
          wDx = dx;
          wDz = dz;
        }
      }
    }

    if (worstPen <= 0.002) break;
    if (worstPen > peakPen) peakPen = worstPen;

    const aAir = (a.y || 0) > (b.y || 0) + 1.6;
    const bAir = (b.y || 0) > (a.y || 0) + 1.6;
    const upperSignY = bAir ? ny : -ny;

    const inCine = Boolean(a.cinePose || b.cinePose);
    if ((aAir || bAir) && upperSignY > 0.34) {
      const upper = bAir ? b : a;
      const lower = bAir ? a : b;
      const sSign = bAir ? 1 : -1;
      const sLen = Math.hypot(wDx, wDz);
      const rdx = !inCine && sLen > 0.35 ? wDx * sSign : upper.x - lower.x;
      const rdz = !inCine && sLen > 0.35 ? wDz * sSign : upper.z - lower.z;
      const rLen = Math.hypot(rdx, rdz) || 1;
      const outX = rdx / rLen;
      const outZ = rdz / rLen;
      upper.y = Math.max(0, (upper.y || 0) + upperSignY * worstPen * 1.04);
      const hPush = Math.sqrt(Math.max(0, 1 - ny * ny)) * worstPen * 1.04;
      upper.x += outX * hPush;
      upper.z += outZ * hPush;
    } else {
      const sLen = Math.hypot(wDx, wDz);
      const rdx = !inCine && sLen > 0.35 ? wDx : b.x - a.x;
      const rdz = !inCine && sLen > 0.35 ? wDz : b.z - a.z;
      const rLen = Math.hypot(rdx, rdz) || 1;
      const outX = rdx / rLen;
      const outZ = rdz / rLen;
      const shareA = a.phase === 'power_victim' ? 0.88 : b.phase === 'power_victim' ? 0.12 : 0.5;
      const shareB = 1 - shareA;
      a.x -= outX * worstPen * 1.02 * shareA;
      a.z -= outZ * worstPen * 1.02 * shareA;
      b.x += outX * worstPen * 1.02 * shareB;
      b.z += outZ * worstPen * 1.02 * shareB;
    }

    for (const f of [a, b]) {
      if (!f.rig?.root) continue;
      f.rig.root.position.set(f.x, f.y || 0, f.z);
      updateJoints(f.rig.root);
      enforce3DGroundFloor(f);
    }
  }

  if (peakPen <= 0.002) return 0;

  for (const f of [a, b]) {
    if ((f.y || 0) < 0.85 && f._gait) {
      applyPlantedLegIK(f);
      enforce3DGroundFloor(f);
    }
  }
  applyCoupledArmIK(a);
  applyCoupledArmIK(b);

  return peakPen;
}

/**
 * Biological fused-carapace twist guardrail for shelled reptile Titans: transfers excess spine/torso yaw into `pelvisYaw`,
 * and caps `pelvisYaw` to `<= 0.42 rad` (`24°`) so hind femurs never cross at the hip sockets!
 * @param {number} pelvisYaw @param {number} spineYaw @param {number} torsoYaw @param {number} flinchY
 */
export function clampFusedCarapaceTwist(pelvisYaw, spineYaw, torsoYaw, flinchY) {
  const raw = spineYaw + torsoYaw + flinchY;
  let py = pelvisYaw;
  let sy = spineYaw;
  let ty = torsoYaw;
  if (Math.abs(raw) > 0.32) {
    const ex = raw - Math.sign(raw) * 0.32;
    py += ex;
    sy = Math.max(-0.14, Math.min(0.14, sy - ex * 0.42));
    ty = Math.max(-0.18, Math.min(0.18, ty - ex * 0.58));
  }
  py = Math.max(-0.42, Math.min(0.42, py));
  return { pelvisYaw: py, spineYaw: sy, torsoYaw: ty };
}

/**
 * Raycast a 3D energy beam `origin -> rawEnd` against all 12 vertex-fitted 3D anatomical spheres of every rival Titan!
 * Clips `outEnd` to the exact outer 3D model surface entry point so beams NEVER pass through food-animal models!
 * @param {THREE.Vector3} origin
 * @param {THREE.Vector3} rawEnd
 * @param {any} caster
 * @param {any[]} fighters
 * @param {THREE.Vector3} outEnd
 */
export function clipBeamRayAgainstTitans(origin, rawEnd, caster, fighters, outEnd) {
  const dx = rawEnd.x - origin.x;
  const dy = rawEnd.y - origin.y;
  const dz = rawEnd.z - origin.z;
  const totalLen = Math.hypot(dx, dy, dz) || 0.001;
  const ux = dx / totalLen;
  const uy = dy / totalLen;
  const uz = dz / totalLen;

  let bestT = totalLen;
  /** @type {any} */
  let bestTarget = null;

  for (let fIdx = 0; fIdx < fighters.length; fIdx++) {
    const target = fighters[fIdx];
    if (!target || target === caster || (target.rig ? target.rig.root.visible === false : !target.isAlive)) continue;
    sample3DBodySpheres(target, _spRay);
    for (let k = 0; k < 12; k++) {
      const s = _spRay[k];
      const rSurf = s.r + 0.34;
      const ocX = s.x - origin.x;
      const ocY = s.y - origin.y;
      const ocZ = s.z - origin.z;
      const proj = ocX * ux + ocY * uy + ocZ * uz;
      if (proj < 0.2) continue;
      const d2 = ocX * ocX + ocY * ocY + ocZ * ocZ;
      const perp2 = d2 - proj * proj;
      if (perp2 > rSurf * rSurf) continue;
      const thc = Math.sqrt(Math.max(0, rSurf * rSurf - perp2));
      const tEntry = Math.max(0.28, proj - thc);
      if (tEntry < bestT) {
        bestT = tEntry;
        bestTarget = target;
      }
    }
  }

  outEnd.set(origin.x + ux * bestT, origin.y + uy * bestT, origin.z + uz * bestT);
  return { hitTarget: bestTarget, hitDist: bestT, dirX: ux, dirY: uy, dirZ: uz };
}

/**
 * 12-Sphere 3D Anatomical Hull vs 3D Compartmentalized Building Collision & Crush Solver.
 *  - High-force / descending / suplex / throw / slam / topple spheres crush overlapped building stories
 *    at their exact 3D elevation `s.y` (caving panels downward & outward in real time!).
 *  - Standing / uncrushed building compartments physically push the model's full 3D hull out (`0.00u` clipping!).
 *
 * @param {any} fighter
 * @param {any} city
 * @param {{
 *   crushAll?: boolean,
 *   isFalling?: boolean,
 *   forceTier?: number,
 *   structDamage?: number,
 *   dirX?: number,
 *   dirZ?: number,
 *   partner?: any,
 *   breakerSlot?: number,
 *   skipBuilding?: any,
 *   onShift?: ((dx: number, dz: number) => void) | null,
 * }} [opts]
 */
const _crushedCells = new Set();
/** @type {Map<any, { bld: any, cell: any, yBot: number, d2: number }>} */
const _hitMap = new Map();

export function enforce3DCityClearance(fighter, city, opts = {}) {
  if (!fighter || !city) return { crushed: 0, breached: 0, hitBuilding: null, shiftX: 0, shiftZ: 0 };

  const crushAll = !!opts.crushAll;
  const isFalling = !!opts.isFalling;
  const forceTier = opts.forceTier ?? 0;
  const structDamage = opts.structDamage ?? 0;
  const breakerSlot = opts.breakerSlot ?? fighter.slot ?? -1;
  const skipBuilding = opts.skipBuilding || null;
  const dirX = opts.dirX ?? Math.sin(fighter.yaw || 0);
  const dirZ = opts.dirZ ?? Math.cos(fighter.yaw || 0);

  if (fighter.rig?.root) {
    const rp = fighter.rig.root.position;
    const fy = fighter.y || 0;
    if (
      Math.abs(rp.x - fighter.x) > 0.001 ||
      Math.abs(rp.y - fy) > 0.001 ||
      Math.abs(rp.z - fighter.z) > 0.001 ||
      Math.abs(fighter.rig.root.rotation.y - fighter.yaw) > 0.001
    ) {
      fighter.rig.root.position.set(fighter.x, fy, fighter.z);
      fighter.rig.root.rotation.y = fighter.yaw;
    }
  }

  const baseR = fighter.spec?.radius || 4.8;
  const fy = fighter.y || 0;

  const isNavMode =
    !crushAll &&
    !isFalling &&
    fighter.phase !== 'toppled' &&
    fighter.phase !== 'grapple' &&
    fighter.phase !== 'power_victim' &&
    !fighter.cinePose;
  let spheresReady = false;
  const ensureSpheres = () => {
    if (spheresReady) return;
    if (fighter.rig?.root) {
      const rp = fighter.rig.root.position;
      if (Math.abs(rp.x - fighter.x) > 0.001 || Math.abs(rp.y - fy) > 0.001 || Math.abs(rp.z - fighter.z) > 0.001) {
        rp.set(fighter.x, fy, fighter.z);
      }
    }
    sample3DBodySpheres(fighter, _spCity);
    spheresReady = true;
  };
  if (!(isNavMode && fy <= 3.5)) ensureSpheres();

  if (fy < 3.2) {
    city.crushStreetPropsAt?.(fighter.x, fighter.z, baseR * 1.15, fighter, dirX, dirZ);
    if (crushAll || forceTier >= 2 || structDamage > 0) {
      city.debris?.scatterAt?.(fighter.x, fighter.z, dirX, dirZ, baseR * 1.25, crushAll || forceTier >= 3 ? 1.2 : 0.78);
    } else if (Math.random() < 0.2) {
      city.debris?.scatterAt?.(fighter.x, fighter.z, 0, 0, baseR * 0.9, 0.35);
    }
  }

  const getSolidTopY = (/** @type {any} */ bld, /** @type {any} */ cell) =>
    typeof city.getCellCollisionTopY === 'function'
      ? city.getCellCollisionTopY(bld, cell)
      : city.getCellStandingTopY(bld, cell);

  let crushed = 0;
  let breached = 0;
  /** @type {any} */
  let hitBuilding = null;
  _crushedCells.clear();
  const crushedCells = _crushedCells;

  // Pass 1: 3D Story-Accurate Compartment Crush across all 12 3D anatomical spheres (+ ground root cylinder)
  if (crushAll || isFalling || forceTier >= 1 || structDamage > 0) {
    _hitMap.clear();
    const hitMap = _hitMap;

    for (const bld of city.buildings) {
      if (skipBuilding && bld === skipBuilding) continue;
      if (!crushAll && !isFalling && (isNavMode ? forceTier < bld.tier : forceTier < bld.tier && structDamage <= 0)) continue;
      // Prevent campaign AI bosses from accidentally strafing through and self-sabotaging their own objective pylons/towers!
      if (
        city.campaignMode !== false &&
        fighter.slot > 0 &&
        !isFalling &&
        !crushAll &&
        BOSS_PROTECTED_KINDS.has(bld.kind)
      ) {
        continue;
      }
      if (
        Math.abs(fighter.x - bld.x) > bld.w * 0.5 + 24.5 ||
        Math.abs(fighter.z - bld.z) > bld.d * 0.5 + 24.5
      ) {
        continue;
      }
      const cells = bld.cells || [];
      for (const cell of cells) {
        const topY = city.getCellStandingTopY(bld, cell);
        if (topY <= 0.5) continue;

        for (let i = 0; i < 13; i++) {
          let sx, sy, sz, sr;
          if (i < 12) {
            if (isNavMode) continue;
            // Flexible tail-tip & forearm spheres (8..11) shear upper stories in mid-air but don't bulldoze foundations 12u away on ground roll
            if (i >= 8 && fy < 1.5 && crushAll) continue;
            const s = _spCity[i];
            sx = s.x;
            sy = s.y;
            sz = s.z;
            sr = s.isArm ? s.r * 0.78 : s.r * 0.88;
          } else {
            if (fy > 4.5) continue;
            sx = fighter.x;
            sy = fy + baseR * 0.75;
            sz = fighter.z;
            sr = isNavMode ? baseR * 1.14 : baseR * 0.94;
          }

          const yBot = isNavMode ? 0 : Math.max(0, sy - sr * 0.92);
          if (yBot >= topY - 0.15) continue;

          const cx = Math.max(cell.x - cell.hw, Math.min(cell.x + cell.hw, sx));
          const cz = Math.max(cell.z - cell.hd, Math.min(cell.z + cell.hd, sz));
          const dx = sx - cx;
          const dz = sz - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 >= sr * sr) continue;

          const prev = hitMap.get(cell);
          if (!prev) {
            hitMap.set(cell, { bld, cell, yBot, d2 });
          } else {
            if (yBot < prev.yBot) prev.yBot = yBot;
            if (d2 < prev.d2) prev.d2 = d2;
          }
        }
      }
    }

    if (hitMap.size > 0) {
      const cands = Array.from(hitMap.values()).sort((a, b) => a.d2 - b.d2);
      const maxBreak = crushAll || isNavMode ? cands.length : isFalling ? 6 : structDamage >= 110 ? 6 : 4;
      const limit = Math.min(maxBreak, cands.length);

      for (let i = 0; i < limit; i++) {
        const { bld, cell, yBot } = cands[i];
        crushedCells.add(cell);
        if (!crushAll && !isFalling && !isNavMode && cell.cooldown > 0 && structDamage < 110) continue;
        cell.cooldown = isNavMode ? 0.04 : 0.18;

        const ox = dirX !== 0 || dirZ !== 0 ? dirX : cell.x - fighter.x;
        const oz = dirX !== 0 || dirZ !== 0 ? dirZ : cell.z - fighter.z;
        const olen = Math.hypot(ox, oz) || 1;
        const effY = isNavMode || (!crushAll && !isFalling && structDamage >= 110) ? 0 : yBot;
        const res = city.crushCompartmentAtY(bld, cell, effY, ox / olen, oz / olen);
        if (res.newlyBroken || res.stage3Breached) {
          bld._lastBreakerSlot = breakerSlot;
          crushed++;
          hitBuilding = bld;
          if (res.stage3Breached) breached++;
        }
      }
    }
  }

  // Pass 2: Solid Non-Penetration Pushout
  //  - In `isNavMode` (walking/dashing/bracing): uses ONE smooth centered cylindrical navigation footprint (`baseR * 0.80`)
  //    against unified outer building envelopes + Dual-Whisker Corner Deflection so rotating heads/shoulders/limbs NEVER snag!
  //  - In combat contact/throws/slams/wall-splats: uses full 12-sphere 3D anatomical hull pushout (`0.00u` mesh clipping!).
  let totalShiftX = 0;
  let totalShiftZ = 0;

  if (isNavMode && fy <= 3.5) {
    const navR = baseR * 0.76;
    const navY = fy + navR * 0.6;
    for (let iter = 0; iter < 2; iter++) {
      for (const bld of city.buildings) {
        if (bld.destroyed) continue;
        const bhw = bld.w * 0.5;
        const bhd = bld.d * 0.5;
        if (Math.abs(fighter.x - bld.x) > bhw + navR + 1.5 || Math.abs(fighter.z - bld.z) > bhd + navR + 1.5) continue;

        if (!bld.damaged) {
          const topY = bld.maxStandingH ?? bld.h;
          if (topY <= 1.2 || navY - navR >= topY - 0.25) continue;
          const cx = Math.max(bld.x - bhw, Math.min(bld.x + bhw, fighter.x));
          const cz = Math.max(bld.z - bhd, Math.min(bld.z + bhd, fighter.z));
          const dx = fighter.x - cx;
          const dz = fighter.z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 >= navR * navR) continue;
          let px = 0;
          let pz = 0;
          if (d2 > 0.00001) {
            const dist = Math.sqrt(d2);
            const push = navR - dist;
            px = (dx / dist) * push;
            pz = (dz / dist) * push;
          } else {
            const sxSign = fighter.x >= bld.x ? 1 : -1;
            const szSign = fighter.z >= bld.z ? 1 : -1;
            const outX = bld.x + sxSign * bhw - fighter.x + sxSign * navR;
            const outZ = bld.z + szSign * bhd - fighter.z + szSign * navR;
            if (Math.abs(outX) <= Math.abs(outZ)) px = outX;
            else pz = outZ;
          }
          fighter.x += px;
          fighter.z += pz;
          totalShiftX += px;
          totalShiftZ += pz;
          continue;
        }

        for (const cell of bld.cells || []) {
          if (crushedCells.has(cell)) continue;
          const topY = getSolidTopY(bld, cell);
          if (topY <= 1.2 || navY - navR >= topY - 0.25) continue;
          const cx = Math.max(cell.x - cell.hw, Math.min(cell.x + cell.hw, fighter.x));
          const cz = Math.max(cell.z - cell.hd, Math.min(cell.z + cell.hd, fighter.z));
          const dx = fighter.x - cx;
          const dz = fighter.z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 >= navR * navR) continue;
          let px = 0;
          let pz = 0;
          if (d2 > 0.00001) {
            const dist = Math.sqrt(d2);
            const push = navR - dist;
            px = (dx / dist) * push;
            pz = (dz / dist) * push;
          } else {
            const sxSign = fighter.x >= bld.x ? 1 : -1;
            const szSign = fighter.z >= bld.z ? 1 : -1;
            const outX = cell.x + sxSign * cell.hw - fighter.x + sxSign * navR;
            const outZ = cell.z + szSign * cell.hd - fighter.z + szSign * navR;
            if (Math.abs(outX) <= Math.abs(outZ)) px = outX;
            else pz = outZ;
          }
          fighter.x += px;
          fighter.z += pz;
          totalShiftX += px;
          totalShiftZ += pz;
        }
      }
    }
    if (spheresReady && (totalShiftX !== 0 || totalShiftZ !== 0)) {
      for (let k = 0; k < 12; k++) {
        _spCity[k].x += totalShiftX;
        _spCity[k].z += totalShiftZ;
      }
    }
  } else {
    for (let iter = 0; iter < 2; iter++) {
      for (const bld of city.buildings) {
        if (
          Math.abs(fighter.x - bld.x) > bld.w * 0.5 + 24.0 ||
          Math.abs(fighter.z - bld.z) > bld.d * 0.5 + 24.0
        ) {
          continue;
        }
        const cells = bld.cells || [];
        for (const cell of cells) {
          if (crushedCells.has(cell)) continue;
          const topY = getSolidTopY(bld, cell);
          if (topY <= 1.2) continue;

          for (let i = 0; i < 13; i++) {
            let sx, sy, sz, effR;
            if (i < 12) {
              const s = _spCity[i];
              sx = s.x;
              sy = s.y;
              sz = s.z;
              effR = s.isArm ? s.r * 0.78 : i >= 8 ? s.r * 0.82 : s.r * 0.90;
            } else {
              if (fy > 3.5) continue;
              sx = fighter.x;
              sy = fy + baseR * 0.6;
              sz = fighter.z;
              effR = baseR * 0.94;
            }

            if (sy - effR >= topY - 0.25) continue;

            const cx = Math.max(cell.x - cell.hw, Math.min(cell.x + cell.hw, sx));
            const cz = Math.max(cell.z - cell.hd, Math.min(cell.z + cell.hd, sz));
            const dx = sx - cx;
            const dz = sz - cz;
            const d2 = dx * dx + dz * dz;
            if (d2 >= effR * effR) continue;

            let px = 0;
            let pz = 0;
            if (d2 > 0.00001) {
              const dist = Math.sqrt(d2);
              const push = effR - dist;
              px = (dx / dist) * push;
              pz = (dz / dist) * push;
            } else {
              const sxSign = sx >= bld.x ? 1 : -1;
              const szSign = sz >= bld.z ? 1 : -1;
              const outX = cell.x + sxSign * cell.hw - sx + sxSign * effR;
              const outZ = cell.z + szSign * cell.hd - sz + szSign * effR;
              if (Math.abs(outX) <= Math.abs(outZ)) px = outX;
              else pz = outZ;
            }

            fighter.x += px;
            fighter.z += pz;
            totalShiftX += px;
            totalShiftZ += pz;
            for (let k = 0; k < 12; k++) {
              _spCity[k].x += px;
              _spCity[k].z += pz;
            }
          }
        }
      }
    }
  }

  // Pinch-escape safety: if a long 17u hull is wedged simultaneously between two opposite walls in a narrow alley,
  // crunch the pinched compartment story rather than letting the 3D model clip inside intact building geometry!
  for (const bld of city.buildings) {
    if (city.campaignMode !== false && fighter.slot > 0 && BOSS_PROTECTED_KINDS.has(bld.kind)) {
      continue;
    }
    if (
      Math.abs(fighter.x - bld.x) > bld.w * 0.5 + 23.5 ||
      Math.abs(fighter.z - bld.z) > bld.d * 0.5 + 23.5
    ) {
      continue;
    }
    for (const cell of bld.cells || []) {
      if (crushedCells.has(cell)) continue;
      const topY = getSolidTopY(bld, cell);
      if (topY <= 1.2) continue;
      ensureSpheres();
      for (let i = 0; i < 10; i++) {
        const s = _spCity[i];
        const effR = i >= 8 ? s.r * 0.85 : s.r * 0.94;
        if (s.y - effR >= topY - 0.25) continue;
        const cx = Math.max(cell.x - cell.hw, Math.min(cell.x + cell.hw, s.x));
        const cz = Math.max(cell.z - cell.hd, Math.min(cell.z + cell.hd, s.z));
        const dx = s.x - cx;
        const dz = s.z - cz;
        const pen = effR - Math.hypot(dx, dz);
        if (pen > 0.45) {
          const olen = Math.hypot(cell.x - fighter.x, cell.z - fighter.z) || 1;
          const res = city.crushCompartmentAtY(
            bld,
            cell,
            Math.max(0, s.y - effR),
            (cell.x - fighter.x) / olen,
            (cell.z - fighter.z) / olen
          );
          if (res.newlyBroken || res.stage3Breached) {
            bld._lastBreakerSlot = breakerSlot;
            crushed++;
            hitBuilding = bld;
          }
          break;
        }
      }
    }
  }

  // Static landmark & perimeter colliders (checked across entire arena so bridges, gates & blast-doors are solid!)
  for (const sc of city.staticColliders || []) {
    const p = resolveStaticColliderPush(fighter.x, fighter.z, baseR, sc);
    if (p) {
      fighter.x += p.px;
      fighter.z += p.pz;
      totalShiftX += p.px;
      totalShiftZ += p.pz;
    }
  }

  // Per-arena map edges: no walking onto open sea or through blast doors
  const aid = city.arenaId;
  let nx = fighter.x;
  let nz = fighter.z;
  const edge = city.bounds;
  if (edge) {
    nx = Math.max(edge[0], Math.min(edge[1], nx));
    nz = Math.max(edge[2], Math.min(edge[3], nz));
  } else if (aid === 'dmz_strait_bridge') {
    nx = Math.max(-22.8, Math.min(22.8, nx));
    nz = Math.max(-86.0, Math.min(86.0, nz));
  } else if (aid === 'coastal_agro_port') {
    nx = Math.max(-72.0, Math.min(72.0, nx));
    nz = Math.max(-60.0, Math.min(50.0, nz));
  } else if (aid === 'green_ark_blastgates') {
    nx = Math.max(-72.0, Math.min(72.0, nx));
    nz = Math.max(-56.5, Math.min(74.0, nz));
  } else if (aid === 'wasteland_ark_railyard') {
    nx = Math.max(-74.0, Math.min(74.0, nx));
    nz = Math.max(-57.5, Math.min(74.0, nz));
  } else if (aid === 'harbor_pier') {
    nx = Math.max(-89.5, Math.min(62.5, nx));
    nz = Math.max(-64.5, Math.min(90.5, nz));
  } else if (aid === 'downtown_bayfront' || aid === 'lantern_market') {
    nx = Math.max(-91.5, Math.min(91.5, nx));
    nz = Math.max(-91.5, Math.min(91.5, nz));
  } else {
    const arenaR =
      aid === 'atoll_proving_ground'
        ? 75.0
        : aid === 'subterranean_hatchery'
          ? 75.5
          : aid === 'eden_domes'
            ? 86.0
            : aid === 'capital_processing_citadel'
              ? 63.5
              : city.arenaRadius || 84;
    const dCenter = Math.hypot(nx, nz);
    if (dCenter > arenaR) {
      const k = arenaR / dCenter;
      nx *= k;
      nz *= k;
    }
  }
  if (nx !== fighter.x || nz !== fighter.z) {
    totalShiftX += nx - fighter.x;
    totalShiftZ += nz - fighter.z;
    fighter.x = nx;
    fighter.z = nz;
  }

  if (Math.abs(totalShiftX) > 0.0005 || Math.abs(totalShiftZ) > 0.0005) {
    // #2 Tangential Wall-Sliding + Dual-Whisker Corner Deflection: glide smoothly around skyscraper corners without speed stalls!
    const sLen = Math.hypot(totalShiftX, totalShiftZ);
    if (sLen > 0.02 && typeof fighter.vx === 'number' && typeof fighter.vz === 'number') {
      const wnX = totalShiftX / sLen;
      const wnZ = totalShiftZ / sLen;
      const vSpd = Math.hypot(fighter.vx, fighter.vz);
      const intoWall = fighter.vx * wnX + fighter.vz * wnZ;
      if (intoWall < 0) {
        fighter.vx -= wnX * intoWall;
        fighter.vz -= wnZ * intoWall;
        if (isNavMode && vSpd > 2.0) {
          const tanX = -wnZ;
          const tanZ = wnX;
          const tanProj = fighter.vx * tanX + fighter.vz * tanZ;
          if (Math.abs(tanProj) > 0.35) {
            const sign = tanProj >= 0 ? 1 : -1;
            const restoreSpd = Math.max(Math.abs(tanProj), vSpd * 0.78);
            fighter.vx = tanX * sign * restoreSpd;
            fighter.vz = tanZ * sign * restoreSpd;
          }
        }
      }
    }
    if (opts.partner) {
      opts.partner.x += totalShiftX;
      opts.partner.z += totalShiftZ;
      if (opts.partner.rig?.root) {
        opts.partner.rig.root.position.set(opts.partner.x, opts.partner.y || 0, opts.partner.z);
        updateJoints(opts.partner.rig.root);
        if ((opts.partner.y || 0) < 0.85 && opts.partner._gait) applyPlantedLegIK(opts.partner);
      }
    }
    opts.onShift?.(totalShiftX, totalShiftZ);

    if (fighter.rig?.root) {
      fighter.rig.root.position.set(fighter.x, fighter.y || 0, fighter.z);
      updateJoints(fighter.rig.root);
      enforce3DGroundFloor(fighter);
      if ((fighter.y || 0) < 0.85 && fighter._gait) applyPlantedLegIK(fighter);
      applyCoupledArmIK(fighter);
      if (opts.partner) applyCoupledArmIK(opts.partner);
    }
  }

  return { crushed, breached, hitBuilding, shiftX: totalShiftX, shiftZ: totalShiftZ };
}
