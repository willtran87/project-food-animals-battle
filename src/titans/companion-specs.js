// @ts-check
/**
 * Companion Skin Layouts (`src/titans/companion-specs.js`): the lesser forms' bone chains, bind pose, relief and markings. They
 * wear their parent titan's pattern at half its size, so a cub reads as the same animal.
 */
import { clamp, smooth } from '../core/util.js';
import { INK, bump, furTier, linear, noise, ramp, stain } from './skin-specs.js';

/** @typedef {import('./titan-skin.js').SkinSpec} SkinSpec */
/** @typedef {import('./titan-skin.js').SkinChain} SkinChain */
/** @typedef {import('./titan-skin.js').SkinPoint} SkinPoint */

/**
 * @param {{ legs: string[], hip: number, knee: number, ankle: number, fold?: number, head: number, arm?: number, reach?: [number, number, number], tail?: number }} o
 *   blend half-widths; `fold` is the flesh a bent knee keeps; `reach` is the way the left arm points in the bind pose (one joint alone cannot tell)
 * @returns {SkinChain[]}
 */
function chains(o) {
  /** @type {SkinChain[]} */
  const out = [{ name: 'trunk', joints: ['body'], width: [] }];
  out.push({ name: 'neck', joints: ['body', 'head'], width: [o.head] });
  for (const s of o.legs) {
    out.push({
      name: 'leg',
      joints: ['body', `leg${s}`, `shin${s}`, `foot${s}`],
      width: [o.hip, o.knee, o.ankle],
      offset: [0.12, 0, 0.06],
      half: [0.04, o.fold ?? 0.08, 0],
    });
  }
  if (o.arm && o.reach) {
    const [x, y, z] = o.reach;
    for (const s of ['L', 'R']) {
      out.push({ name: 'arm', joints: ['body', `arm${s}`], width: [o.arm], offset: [0.2], half: [0.04], axis: [s === 'L' ? x : -x, y, z] });
    }
  }
  if (o.tail) out.push({ name: 'tail', joints: ['body', 'tail'], width: [o.tail], half: [0.02] });
  return out;
}

const QUAD = ['FL', 'FR', 'BL', 'BR'];

/** Same point on a body twice the size, so titan noise scales carry over. @param {SkinPoint} p */
const doubled = (p) => ({ ...p, x: p.x * 2, y: p.y * 2, z: p.z * 2 });

/** @param {SkinPoint} p @param {number} f */
function gain(p, f) {
  p.r *= f;
  p.g *= f;
  p.b *= f;
}

/** Folds that ring a bent joint at height `y`. @param {SkinPoint} p @param {number} y @param {number} w */
const kneeFolds = (p, y, w) => bump(p.y, y, w) * Math.max(0, Math.cos(p.y * 15 + noise(p.x * 2, p.y, p.z * 2) * 2.4)) ** 3;

/** Lit from above, shaded in the flanks and between the legs. @param {SkinPoint} p @param {number} foot height of the ankle */
const plan = (p, foot) => 1 + 0.12 * Math.max(0, p.ny) - 0.2 * Math.max(0, -p.ny) * ramp(p.y, foot, foot + 1) + 0.26 * ramp(p.y, foot + 0.9, foot);

const ICE = linear(0x3fb4ee);
const MASK = linear(0x3b5c85);

/** Bare face of the yeti cub: an oval on the front of the skull that wears no fur. @param {SkinPoint} p */
const cubFace = (p) =>
  p.chain === 'neck' && p.z > 0.68 ? ramp((p.x / 0.86) ** 2 + ((p.y - 8.42) / 0.62) ** 2, 1.25, 0.8) : 0;

/** @type {Record<string, SkinSpec>} */
export const COMPANION_SPECS = {
  quad_tortoise: {
    id: 'quad_tortoise',
    voxel: 0.165,
    blend: 0.24,
    bind: { legFL: [0, 0, 0.1], legFR: [0, 0, -0.1], legBL: [0, 0, 0.1], legBR: [0, 0, -0.1] },
    chains: chains({ legs: QUAD, hip: 0.75, knee: 0.55, ankle: 0.26, head: 0.6, tail: 0.6 }),
    relief: (p) =>
      (noise(p.x * 2.6, p.y * 2.6, p.z * 2.6) - 0.5) * 0.05 - 0.06 * kneeFolds(p, 1.75, 0.45) - 0.04 * kneeFolds(p, 0.62, 0.2),
    paint: (p) => {
      const hide = ramp(p.g - p.r, -0.02, 0.05);
      const d = doubled(p);
      const blotch = noise(d.x * 0.85 + 7, d.y * 0.7, d.z * 0.85) * 0.65 + noise(d.x * 2.1, d.y * 1.9, d.z * 2.1) * 0.35;
      stain(p, INK.moss, hide * ramp(blotch, 0.5, 0.6) * (0.14 + 0.24 * Math.max(0, p.ny, Math.abs(p.nx))));
      stain(p, INK.leaf, hide * 0.3 * ramp(blotch, 0.44, 0.34));
      stain(p, INK.olive, hide * 0.4 * bump(p.y, 1.78, 0.32) * Math.max(0, p.nz));
      stain(p, INK.leaf, hide * 0.34 * ramp(p.y, 1.3, 0.3));
      gain(p, plan(p, 0.5) * (1 + 0.3 * hide) * (1 - 0.4 * kneeFolds(p, 1.75, 0.45)));
    },
    ao: 0.66,
    aoTint: [0.62, 0.68, 0.8],
  },
  brawler_yeti: {
    id: 'brawler_yeti',
    voxel: 0.165,
    blend: 0.26,
    bind: { armL: [0, 0, 0.62], armR: [0, 0, -0.62], legL: [0, 0, 0.16], legR: [0, 0, -0.16] },
    chains: chains({ legs: ['L', 'R'], hip: 0.85, knee: 0.62, ankle: 0.28, head: 0.5, arm: 0.85, reach: [0.58, -0.81, 0] }),
    relief: (p) => {
      const t = furTier(doubled(p));
      const bare = cubFace(p);
      const chest = bump(p.x, 0, 0.8) * bump(p.y, 5.9, 0.9) * ramp(p.nz, 0.3, 0.8);
      const fur = ramp(p.r + p.g + p.b, 0.55, 1.1) * ramp(p.y, 0.5, 1.1) * (1 - Math.max(bare, chest * 0.8));
      return fur * (t * t * (1 - ramp(t, 0.86, 1)) * 0.15 - 0.03) - bare * 0.1;
    },
    paint: (p) => {
      const fur = ramp(p.r + p.g + p.b, 0.55, 1.1);
      const t = furTier(doubled(p));
      stain(p, INK.slate, fur * 0.26 * (ramp(t, 0.26, 0) + ramp(t, 0.94, 1)));
      stain(p, INK.frost, fur * 0.45 * ramp(t, 0.2, 0.8) * ramp(t, 1, 0.9));
      stain(p, INK.dusk, fur * 0.34 * clamp(-p.ny * 0.9 + 0.1, 0, 1));
      stain(p, INK.slate, fur * 0.4 * ramp(p.y, 1.7, 0.8));
      stain(p, ICE, 0.85 * ramp(p.y, 0.85, 0.55));
      stain(p, MASK, 0.9 * cubFace(p));
    },
    ao: 0.7,
    aoTint: [0.6, 0.72, 0.95],
  },
  quad_drake: {
    id: 'quad_drake',
    voxel: 0.16,
    blend: 0.22,
    bind: { legFL: [0, 0, 0.1], legFR: [0, 0, -0.1], legBL: [0, 0, 0.1], legBR: [0, 0, -0.1] },
    chains: chains({ legs: QUAD, hip: 0.7, knee: 0.52, ankle: 0.26, head: 0.65, tail: 0.75 }),
    relief: (p) => (noise(p.x * 2.2, p.y * 2.2, p.z * 2.2) - 0.5) * 0.035 - 0.035 * kneeFolds(p, 1.8, 0.4),
    paint: (p) => {
      const hide = ramp(p.b - p.g, 0.02, 0.14);
      const warp = noise(p.x * 1.4, p.y * 1.4 + 5, p.z * 1.4) * 3.2;
      // Bands ring the trunk, neck and tail along their length and each leg down its height
      const run = p.chain === 'leg' ? p.y * 4.6 : p.z * 3.4 + (p.chain === 'neck' ? p.y * 2 : 0);
      const side = clamp(Math.max(p.ny + 0.3, Math.abs(p.nx) * 0.9) * 1.5 - 0.3, 0, 1);
      stain(p, INK.orchid, hide * 0.34 * Math.max(0, p.ny));
      stain(p, INK.taro, hide * 0.46 * side * ramp(Math.sin(run + warp), 0.25, 0.7));
      stain(p, INK.milk, hide * 0.35 * side * bump(Math.sin(run + warp), 0.12, 0.14));
      stain(p, INK.milk, hide * 0.26 * ramp(p.y, 1.3, 0.3));
      gain(p, plan(p, 0.5));
    },
    ao: 0.62,
    aoTint: [0.66, 0.55, 0.85],
  },
  strider_mantis: {
    id: 'strider_mantis',
    voxel: 0.125,
    blend: 0.2,
    bind: {},
    chains: chains({ legs: QUAD, hip: 0.42, knee: 0.3, ankle: 0.12, fold: 0.01, head: 0.4, arm: 0.36, reach: [0.22, -0.12, 0.97] }),
    paint: (p) => {
      const hide = ramp(p.g - p.r, 0.04, 0.16);
      const stripe = Math.sin(p.turn * Math.PI * 10 + noise(p.x, p.y * 3, p.z) * 1.5);
      stain(p, INK.rind, hide * 0.4 * ramp(stripe, 0.15, 0.5));
      stain(p, INK.net, hide * 0.45 * bump(stripe, -0.12, 0.2));
      stain(p, INK.net, hide * 0.3 * smooth((1.6 - p.y) / 1.2));
      gain(p, plan(p, 0.2));
    },
    ao: 0.55,
    aoTint: [0.6, 0.75, 0.75],
  },
};
