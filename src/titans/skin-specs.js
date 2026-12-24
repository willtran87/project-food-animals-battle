// @ts-check
/**
 * Per-Species Skin Layouts (`src/titans/skin-specs.js`): bone chains, bind pose, muscle bulges, surface relief & hide markings
 * consumed by `weldTitanSkin`. Relief and paint are written against bind-space landmarks, never against single lofts, so
 * they flow across every joint.
 */
import { clamp, lerp, smooth } from '../core/util.js';

/** @typedef {import('./titan-skin.js').SkinSpec} SkinSpec */
/** @typedef {import('./titan-skin.js').SkinChain} SkinChain */
/** @typedef {import('./titan-skin.js').SkinPoint} SkinPoint */

/**
 * Shared biped chain layout; widths are blend half-widths (in rig units) around each pivot.
 * @param {{ hip: number, knee: number, shoulder: number, elbow: number, neck: string[][], stubTail?: boolean }} o
 * @returns {SkinChain[]}
 */
function bipedChains(o) {
  /** @type {SkinChain[]} */
  const out = [
    { name: 'trunk', joints: ['pelvisHull', 'lowerSpineHull', 'torso'], width: [1.3, 1.5], axis: [0, 1, 0] },
  ];
  for (const s of ['L', 'R']) {
    out.push({
      name: `leg${s}`,
      joints: ['pelvisHull', `hip${s}`, `knee${s}`, `ankle${s}`, `toe${s}`],
      width: [o.hip, o.knee, 0.55, 0.4],
      offset: [0.35, 0, 0.3, 0],
      half: [0.05, 0.1, 0, 0],
    });
    out.push({
      name: `arm${s}`,
      joints: ['torso', `arm${s}`, `forearm${s}`, `hand${s}`],
      width: [o.shoulder, o.elbow, 0.6],
      offset: [0.3, 0, 0],
      half: [0.05, 0.1, 0.02],
    });
  }
  for (const n of o.neck) {
    out.push({ name: 'neck', joints: n, width: n.slice(1).map(() => 0.95), half: n.slice(1).map(() => 0.02) });
  }
  out.push(
    o.stubTail
      ? { name: 'tail', joints: ['pelvisHull', 'tail1'], width: [0.9], axis: [0, 0, -1] }
      : {
          name: 'tail',
          joints: ['pelvisHull', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'],
          width: [1.2, 1.15, 1.05, 0.95, 0.85],
        },
  );
  return out;
}

/**
 * Muscle bellies that swell as the next joint folds: biceps, quads, calves.
 * @param {number} upperArm @param {number} thigh @param {number} girth @param {number} amt
 * @returns {NonNullable<SkinSpec['bulges']>}
 */
function bipedBulges(upperArm, thigh, girth, amt) {
  /** @type {NonNullable<SkinSpec['bulges']>} */
  const out = [];
  for (const s of ['L', 'R']) {
    out.push({ joint: `arm${s}`, driver: `forearm${s}`, at: [0, -upperArm * 0.56, 0.3], r: girth, amt });
    out.push({ joint: `hip${s}`, driver: `knee${s}`, at: [0, -thigh * 0.5, 0.3], r: girth * 1.3, amt: amt * 0.55 });
    out.push({ joint: `knee${s}`, driver: `ankle${s}`, at: [0, -1.25, -0.45], r: girth, amt: amt * 0.8 });
  }
  return out;
}

/** Gaussian bump. @param {number} v @param {number} c @param {number} w */
export const bump = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
/** Smooth 0..1 ramp from `a` to `b`. @param {number} v @param {number} a @param {number} b */
export const ramp = (v, a, b) => smooth((v - a) / (b - a));

/** @param {number} x @param {number} y @param {number} z */
function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Value noise in `0..1`. @param {number} x @param {number} y @param {number} z */
export function noise(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const fz = smooth(z - iz);
  const row = (/** @type {number} */ dy, /** @type {number} */ dz) =>
    lerp(hash3(ix, iy + dy, iz + dz), hash3(ix + 1, iy + dy, iz + dz), fx);
  return lerp(lerp(row(0, 0), row(1, 0), fy), lerp(row(0, 1), row(1, 1), fy), fz);
}

/** sRGB hex -> linear RGB triple. @param {number} hex */
export function linear(hex) {
  return [16, 8, 0].map((k) => {
    const v = ((hex >> k) & 255) / 255;
    return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
}

/** Blend a vertex toward a linear colour. @param {SkinPoint} p @param {number[]} c @param {number} t */
export function stain(p, c, t) {
  const k = clamp(t, 0, 1);
  p.r = lerp(p.r, c[0], k);
  p.g = lerp(p.g, c[1], k);
  p.b = lerp(p.b, c[2], k);
}

/**
 * Bind-space landmarks of a titan body (left side; the right mirrors).
 * @typedef {{
 *   hipY: number, kneeY: number, ankleY: number, shoulder: number[], elbow: number[], wrist: number[],
 *   ankle: number, calf: number, amp: number
 * }} Body `ankle` / `calf` are how far the shin tapers and swells; `amp` scales every other muscle
 */

/** Limb coordinates of the last `locate` call. */
const at = { shin: 0, thigh: 0, upper: 0, fore: 0, leg: 0, arm: 0, front: 0, back: 0, top: 0, out: 0 };

/** @param {Body} B @param {SkinPoint} p */
function locate(B, p) {
  const ax = Math.abs(p.x);
  const s = p.x < 0 ? -1 : 1;
  const [sx, sy] = B.shoulder;
  const ux = B.elbow[0] - sx;
  const uy = B.elbow[1] - sy;
  const fx = B.wrist[0] - B.elbow[0];
  const fy = B.wrist[1] - B.elbow[1];
  at.shin = (p.y - B.ankleY) / (B.kneeY - B.ankleY);
  at.thigh = (p.y - B.kneeY) / (B.hipY - B.kneeY);
  at.upper = ((ax - sx) * ux + (p.y - sy) * uy) / (ux * ux + uy * uy);
  at.fore = ((ax - B.elbow[0]) * fx + (p.y - B.elbow[1]) * fy) / (fx * fx + fy * fy);
  at.leg = ramp(p.y, B.hipY + 1.2, B.hipY - 0.8) * (1 - ramp(-p.z, 2.6, 3.4));
  at.arm = ramp(at.upper, -0.12, 0.16) * ramp(p.y, B.hipY, B.hipY + 1.5);
  at.front = Math.max(0, p.nz);
  at.back = Math.max(0, -p.nz);
  at.out = p.nx * s;
  // Outward-facing side of the arm in its spread bind pose
  const l = Math.hypot(ux, uy);
  at.top = Math.max(0, (p.nx * s * -uy + p.ny * ux) / l);
  return at;
}

/**
 * Broad light-to-dark plan that survives the play camera: bright shoulders, forearms and hands against shaded flanks and inner
 * limbs, so an arm stands out from the body it crosses. Runs after the species markings.
 * @param {Body} B @param {SkinPoint} p @param {number} amt @param {number} gain overall brightness of the hide
 */
function values(B, p, amt, gain) {
  const a = at;
  const torso = (1 - a.arm) * (1 - a.leg);
  const up = ramp(p.y, B.hipY - 1, B.shoulder[1] + 1);
  let v = 0.16 * torso * (up - 0.45) + 0.12 * Math.max(0, p.ny);
  v -= 0.34 * torso * ramp(Math.abs(p.nx), 0.45, 0.9) * bump(p.y, (B.hipY + B.shoulder[1]) * 0.52, 3.6);
  v += a.arm * (0.1 + 0.34 * ramp(a.fore, 0.1, 0.9) + 0.12 * a.top);
  v += a.leg * (0.3 * ramp(a.shin, 0.55, 0.05) - 0.1 * Math.max(0, -a.out));
  const f = (1 + v * amt) * gain;
  p.r *= f;
  p.g *= f;
  p.b *= f;
}

/** Muscle & bone landmarks shared by every biped. @param {Body} B @param {SkinPoint} p */
function anatomy(B, p) {
  const a = locate(B, p);
  let d = 0;
  if (a.leg > 0) {
    let leg = -B.ankle * bump(a.shin, 0.42, 0.25) * (1 + a.back * 0.35);
    leg += B.calf * bump(a.shin, 0.8, 0.22) * (a.back + 0.35 * Math.abs(p.nx));
    leg += B.amp * 0.2 * bump(a.shin, 1.05, 0.14) * a.front * a.front;
    leg -= B.amp * 0.15 * bump(a.shin, 0.88, 0.07) * a.front;
    leg -= B.amp * 0.14 * bump(a.shin, 1.06, 0.09) * a.back;
    leg += B.amp * bump(a.thigh, 0.5, 0.28) * (0.16 * a.front + 0.12 * a.back - 0.13 * bump(p.nz, 0.05, 0.24));
    d += leg * a.leg;
  }
  if (a.arm > 0) {
    let arm = 0.24 * bump(a.upper, 0.2, 0.22) * a.top;
    arm -= 0.13 * bump(a.upper, 0.5, 0.1) * (0.35 + a.top);
    arm += bump(a.upper, 0.68, 0.2) * (0.13 * a.front + 0.15 * a.back - 0.1 * bump(p.nz, 0, 0.25));
    arm += 0.17 * bump(a.fore, 0.26, 0.2);
    arm -= 0.2 * bump(a.fore, 0.86, 0.16);
    d += arm * B.amp * a.arm;
  }
  return d;
}

// ---------------------------------------------------------------- Sandwich Tortoise: leathery, folded, mossy

/** @type {Body} */
const TORTOISE = {
  hipY: 8.1, kneeY: 3.8, ankleY: -0.2, shoulder: [3, 16.9], elbow: [5.9, 14.7], wrist: [8.3, 12.4],
  ankle: 0.3, calf: 0.24, amp: 1,
};
const MOSS = linear(0x3e6126);
const LEAF = linear(0xa8d466);
const OLIVE = linear(0x5d6b26);

/** Elephant-hide folds that ring the joints. @param {SkinPoint} p */
function hideFolds(p) {
  const a = at;
  const wob = noise(p.x * 0.9, p.y * 0.5, p.z * 0.9) * 2.6;
  const ring = (/** @type {number} */ v) => Math.max(0, Math.cos(v + wob)) ** 3;
  const knee = a.leg * (bump(a.shin, 1.04, 0.2) * (0.4 + a.back) + bump(a.shin, 0.34, 0.13) * 0.9);
  const elbow = a.arm * bump(a.upper, 1, 0.2) * 0.9;
  return ring(p.y * 7) * knee + ring((a.upper + a.fore) * 13) * elbow;
}

/** @type {SkinSpec} */
export const TORTOISE_SKIN = {
  id: 'tortoise',
  voxel: 0.25,
  toes: 0.97,
  blend: 0.34,
  bind: { armL: [0, 0, 0.8], armR: [0, 0, -0.8], hipL: [0, 0, 0.12], hipR: [0, 0, -0.12] },
  chains: bipedChains({ hip: 1.5, knee: 1.25, shoulder: 1.4, elbow: 1.1, neck: [['torso', 'neck1', 'neck2']] }),
  bulges: bipedBulges(3.6, 4.3, 1.4, 0.16),
  relief: (p) => anatomy(TORTOISE, p) - hideFolds(p) * 0.1 + (noise(p.x * 1.3, p.y * 1.3, p.z * 1.3) - 0.5) * 0.07,
  paint: (p) => {
    const a = locate(TORTOISE, p);
    const hide = ramp(p.g - p.r, -0.02, 0.05);
    const blotch = noise(p.x * 0.85 + 7, p.y * 0.7, p.z * 0.85) * 0.65 + noise(p.x * 2.1, p.y * 1.9, p.z * 2.1) * 0.35;
    // Moss saddles over the outer limbs and back, leaf-light inner faces, worn olive knees and elbows
    stain(p, MOSS, hide * ramp(blotch, 0.5, 0.6) * (0.14 + 0.24 * Math.max(0, a.out, a.back)));
    stain(p, LEAF, hide * 0.3 * ramp(blotch, 0.44, 0.34) * (0.5 + 0.5 * a.front));
    stain(p, OLIVE, hide * 0.55 * (a.leg * bump(a.shin, 1.03, 0.16) * a.front + a.arm * bump(a.fore, 0, 0.16)));
    stain(p, LEAF, hide * 0.34 * (a.arm * ramp(a.fore, 0.2, 0.95) + a.leg * ramp(a.shin, 0.4, 0)));
    values(TORTOISE, p, 1, 1 + 0.42 * hide);
    const f = 1 - 0.42 * hideFolds(p);
    p.r *= f;
    p.g *= f;
    p.b *= f;
  },
  ao: 0.72,
  aoTint: [0.62, 0.68, 0.8],
};

// ---------------------------------------------------------------- Yogurt Yeti: tiers of shaggy fur locks

/** @type {Body} */
const YETI = {
  hipY: 8, kneeY: 3.5, ankleY: -0.6, shoulder: [3.7, 17.6], elbow: [7.2, 14.9], wrist: [10.2, 12],
  ankle: 0.1, calf: 0.2, amp: 1.1,
};
const FROST = linear(0xeef4ff);
const SLATE = linear(0x5f7fae);
const DUSK = linear(0x7f95c4);

/** Fur tier phase: 0 just under a fringe, 1 at the hanging tips. @param {SkinPoint} p */
export function furTier(p) {
  const lock = noise(p.x * 1.9 + 3, p.y * 0.3, p.z * 1.9) * 0.95 + noise(p.x * 0.6, p.y * 0.3, p.z * 0.6) * 1.1;
  const v = -p.y * 0.5 + lock;
  return v - Math.floor(v);
}

/** Bare skin (chest window, palms, soles) carries no fur. @param {SkinPoint} p */
const furry = (p) => ramp(p.r + p.g + p.b, 0.55, 1.1);

/** @type {SkinSpec} */
export const YETI_SKIN = {
  id: 'yeti',
  voxel: 0.25,
  toes: 0.94,
  blend: 0.36,
  bind: { armL: [0, 0, 0.8], armR: [0, 0, -0.8], hipL: [0, 0, 0.12], hipR: [0, 0, -0.12] },
  chains: bipedChains({ hip: 1.5, knee: 1.25, shoulder: 1.5, elbow: 1.2, neck: [['torso', 'neck1']], stubTail: true }),
  bulges: bipedBulges(4.4, 4.5, 1.6, 0.14),
  relief: (p) => {
    const t = furTier(p);
    const fringe = t * t * (1 - ramp(t, 0.86, 1));
    return anatomy(YETI, p) + furry(p) * (fringe * 0.3 - 0.06) * ramp(p.y, 0.7, 1.6);
  },
  paint: (p) => {
    const a = locate(YETI, p);
    const fur = furry(p);
    const t = furTier(p);
    stain(p, SLATE, fur * 0.26 * (ramp(t, 0.26, 0) + ramp(t, 0.94, 1)));
    stain(p, FROST, fur * 0.45 * ramp(t, 0.2, 0.8) * ramp(t, 1, 0.9));
    // Cold bounce under the arms, belly and inner legs; darker boots and gauntlets
    stain(p, DUSK, fur * 0.3 * clamp(-p.ny * 0.9 + 0.1, 0, 1));
    stain(p, SLATE, fur * 0.62 * (a.leg * ramp(a.shin, 0.55, 0.2) + a.arm * ramp(a.fore, 0.35, 0.9)));
    values(YETI, p, 0.8, 0.94);
  },
  ao: 0.7,
  aoTint: [0.6, 0.72, 0.95],
};

// ---------------------------------------------------------------- Boba Basilisk: sleek, banded, taro-dipped

/** @type {Body} */
const BASILISK = {
  hipY: 8.4, kneeY: 3.7, ankleY: -0.7, shoulder: [2.8, 17.7], elbow: [5.4, 15.6], wrist: [7.7, 13.4],
  ankle: 0.3, calf: 0.26, amp: 0.95,
};
const TARO = linear(0x3a1766);
const ORCHID = linear(0xb67cf0);
const MILK = linear(0xdcb0ff);

/** @type {SkinSpec} */
export const BASILISK_SKIN = {
  id: 'basilisk',
  voxel: 0.24,
  toes: 0.93,
  blend: 0.3,
  bind: { armL: [0, 0, 0.8], armR: [0, 0, -0.8], hipL: [0, 0, 0.12], hipR: [0, 0, -0.12] },
  chains: bipedChains({
    hip: 1.4,
    knee: 1.15,
    shoulder: 1.1,
    elbow: 0.85,
    neck: [['torso', 'neck1', 'neck2'], ['torso', 'neckL1', 'neckL2'], ['torso', 'neckR1', 'neckR2']],
  }),
  bulges: bipedBulges(3.3, 4.7, 1.25, 0.16),
  relief: (p) => anatomy(BASILISK, p) + (noise(p.x * 1.1, p.y * 1.1, p.z * 1.1) - 0.5) * 0.05,
  paint: (p) => {
    const a = locate(BASILISK, p);
    const hide = ramp(p.b - p.g, 0.02, 0.14);
    const warp = noise(p.x * 0.7, p.y * 0.7 + 5, p.z * 0.7) * 3.2;
    // Tiger bands wrap the back and outer limbs and fade out before the milk-tea belly
    const run = p.z < -2.6 ? -p.z * 2.3 : a.arm > 0.5 ? (a.upper + Math.max(0, a.fore)) * 9 : p.y * 2.3;
    const side = clamp(Math.max(a.back, a.out * 0.9, p.z < -2.6 ? p.ny + 0.35 : 0) * 1.5 - 0.3, 0, 1);
    stain(p, ORCHID, hide * 0.4 * (a.front * 0.6 + Math.max(0, p.ny) * 0.5));
    stain(p, TARO, hide * 0.46 * side * ramp(Math.sin(run + warp), 0.25, 0.7));
    stain(p, MILK, hide * 0.35 * side * bump(Math.sin(run + warp), 0.12, 0.14));
    stain(p, MILK, hide * 0.24 * (a.leg * ramp(a.shin, 0.4, 0) + a.arm * ramp(a.fore, 0.2, 0.95)));
    values(BASILISK, p, 1.1, 1 + 0.14 * hide);
  },
  ao: 0.66,
  aoTint: [0.66, 0.55, 0.85],
};

// ---------------------------------------------------------------- Melon Mint Mantis: striped rind plates

/** @type {Body} */
const MANTIS = {
  hipY: 8.5, kneeY: 3.7, ankleY: -0.7, shoulder: [4.8, 18.2], elbow: [8.2, 15.5], wrist: [11, 12.8],
  ankle: 0.16, calf: 0.16, amp: 0.55,
};
const RIND = linear(0x123f22);
const NET = linear(0x9fdc62);

/** @type {SkinSpec} */
export const MANTIS_SKIN = {
  id: 'mantis',
  voxel: 0.22,
  toes: 0.85,
  blend: 0.24,
  bind: { armL: [0, 0, 0.8], armR: [0, 0, -0.8], hipL: [0, 0, 0.12], hipR: [0, 0, -0.12] },
  chains: bipedChains({ hip: 1.1, knee: 0.9, shoulder: 1, elbow: 0.8, neck: [['torso', 'neck1', 'neck2']] }),
  bulges: bipedBulges(4.3, 4.8, 1, 0.1),
  relief: (p) => anatomy(MANTIS, p),
  paint: (p) => {
    const a = locate(MANTIS, p);
    const hide = ramp(p.g - p.r, 0.04, 0.16);
    // Watermelon stripes run lengthwise down each plate with a pale rind edge
    const zig = noise(p.x * 0.5, p.y * 1.5, p.z * 0.5) * 1.5;
    const stripe = Math.sin(p.turn * Math.PI * 10 + zig);
    stain(p, RIND, hide * 0.4 * ramp(stripe, 0.15, 0.5));
    stain(p, NET, hide * 0.5 * bump(stripe, -0.12, 0.2));
    stain(p, NET, hide * 0.35 * (a.leg * bump(a.shin, 1.04, 0.14) * a.front + a.arm * bump(a.fore, 0, 0.14)));
    stain(p, NET, hide * 0.3 * (a.arm * ramp(a.fore, 0.3, 1) + a.leg * ramp(a.shin, 0.35, 0)));
    values(MANTIS, p, 1, 1 + 0.1 * hide);
  },
  ao: 0.6,
  aoTint: [0.6, 0.75, 0.75],
};

/** Marking colours the companions share with their titan (linear RGB). */
export const INK = {
  moss: MOSS, leaf: LEAF, olive: OLIVE, frost: FROST, slate: SLATE, dusk: DUSK,
  taro: TARO, orchid: ORCHID, milk: MILK, rind: RIND, net: NET,
};

/** @type {Record<string, SkinSpec>} */
export const SKIN_SPECS = { tortoise: TORTOISE_SKIN, yeti: YETI_SKIN, basilisk: BASILISK_SKIN, mantis: MANTIS_SKIN };
