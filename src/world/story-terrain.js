// @ts-check
/**
 * Side Dishes: shared pieces for the story maps (`src/world/story-terrain.js`).
 * Inside a map's bounds, ground detail stays flat; anything taller gets a wall, so titans never walk through it.
 */
import { ARENA_SPECS } from './arenas.js';

/** @typedef {{ x: number, z: number, hw: number, hd: number }} Wall */
/** @typedef {import('../gfx/build.js').Builder} Builder */
/** Props use the tiers of `buildLivedInPropsAndHelis`: 0 moving vehicle, 1 parked, 2 lamp or marker, 3 plant or crate. @typedef {{ t: 0|1|2|3, x: number, z: number, yaw: number, hex: number, scale?: number, motion?: string, spd?: number, span?: number, phase?: number }} StoryProp */
/**
 * @typedef {import('./arenas.js').ArenaSpec & {
 *   theme: KB.ArenaId,
 *   bounds: [number, number, number, number],
 *   terrain: (b: Builder, walls: Wall[]) => void,
 *   water?: (x: number, z: number) => boolean,
 *   props: StoryProp[]
 * }} StoryArena
 */

/** Repeatable 0..1 noise, so a map looks the same every time. @param {number} n */
const jitter = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Scenery between the camera and the player is kept low, so it never hides the fight. @param {number} x @param {number} z */
export const seeOver = (x, z) => (x + z > 40 ? 0.35 : 1);

/**
 * A story map: weather, light and sound of an existing place, with its own ground and buildings.
 * @param {KB.ArenaId} theme @param {any} own @returns {StoryArena}
 */
export function likeArena(theme, own) {
  const base = ARENA_SPECS[theme];
  return { ...base, props: [], ...own, theme, lighting: { ...base.lighting, ...own.lighting } };
}

/** @param {string} kind @param {number} x @param {number} z @param {number} w @param {number} d @param {number} h @param {1|2|3} [tier] @param {any} [extra] */
export const block = (kind, x, z, w, d, h, tier = 1, extra = {}) => ({ kind, x, z, w, d, h, tier, shadow: tier > 1, ...extra });

/** `n` props in a line. @param {0|1|2|3} t @param {[number, number]} a @param {[number, number]} b @param {number} n @param {any} [extra] @returns {StoryProp[]} */
export function row(t, a, b, n, extra = {}) {
  return Array.from({ length: n }, (_, i) => {
    const k = n > 1 ? i / (n - 1) : 0;
    return { t, x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), hex: 0xffffff, ...extra };
  });
}

/** A low rock wall: titans go around it, the camera sees over it. @param {Builder} b @param {Wall[]} walls @param {number} x @param {number} z @param {number} w @param {number} d @param {number} [h] @param {string} [rock] @param {string} [cap] */
export function ridge(b, walls, x, z, w, d, h = 6, rock = 'concreteDark', cap = 'cryoWhite') {
  const wide = w >= d;
  const long = wide ? w : d;
  const n = Math.max(1, Math.round(long / 9));
  for (let i = 0; i < n; i++) {
    const at = ((i + 0.5) / n - 0.5) * long;
    const px = x + (wide ? at : 0);
    const pz = z + (wide ? 0 : at);
    const r = jitter(px * 1.7 + pz * 3.1);
    const ph = h * (0.72 + r * 0.5);
    const pw = (wide ? long / n : w) * (1.02 + r * 0.1);
    const pd = (wide ? d : long / n) * (1.02 + r * 0.1);
    b.tbox(rock, pw, ph, pd, 0.72, 0.68, px, ph * 0.5 - 0.2, pz);
    b.tbox(cap, pw * 0.8, ph * 0.22, pd * 0.78, 0.7, 0.7, px, ph * 0.93, pz);
  }
  walls.push({ x, z, hw: w * 0.5, hd: d * 0.5 });
}

/** A raised block of ground nobody can climb. @param {Builder} b @param {Wall[]} walls @param {number} x @param {number} z @param {number} w @param {number} d @param {number} h @param {string} side @param {string} top */
export function mesa(b, walls, x, z, w, d, h, side, top) {
  b.box(side, w, h, d, x, h * 0.5 - 0.2, z);
  b.box(top, w * 0.96, 0.5, d * 0.96, x, h, z);
  const n = Math.round((w + d) / 12);
  for (let i = 0; i < n; i++) {
    const r = jitter(i * 5.3 + x + z * 2);
    const q = jitter(i * 9.1 + x * 2 + z);
    b.tbox(side, 5 + r * 7, 3 + q * 7, 5 + q * 6, 0.45, 0.5, x + (r - 0.5) * w * 0.78, h + 1.4 + q * 2.6, z + (q - 0.5) * d * 0.78);
  }
  walls.push({ x, z, hw: w * 0.5, hd: d * 0.5 });
}

/** A flat road through `pts`. @param {Builder} b @param {string} c @param {number} w @param {Array<[number, number]>} pts @param {number} [y] @param {string} [edge] */
export function road(b, c, w, pts, y = 0.05, edge = '') {
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const len = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(bx - ax, bz - az);
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    if (edge) b.box(edge, w + 1.6, 0.08, len + 1.6, mx, y - 0.02, mz, 0, yaw, 0);
    b.box(c, w, 0.1, len, mx, y, mz, 0, yaw, 0);
    b.cyl(c, w * 0.5, w * 0.5, 0.1, 14, bx, y, bz);
  }
}

/** Snowy pines for the scenery outside the playable ground. @param {Builder} b @param {number} x @param {number} z @param {number} [s] @param {string} [leaf] @param {string} [cap] */
export function pine(b, x, z, s = 1, leaf = 'turfDark', cap = 'cryoWhite') {
  b.cyl('timberDark', 0.5 * s, 0.7 * s, 3 * s, 6, x, 1.4 * s, z);
  for (let i = 0; i < 3; i++) {
    b.cone(leaf, (3.6 - i * 0.9) * s, 4.2 * s, 7, x, (4.2 + i * 2.5) * s, z);
    b.cone(cap, (2.3 - i * 0.6) * s, 1.6 * s, 7, x, (5.6 + i * 2.5) * s, z);
  }
}

/** A row of snow-capped mountains far behind the map. @param {Builder} b @param {number} z @param {number} spread @param {string} [rock] @param {string} [cap] @param {number} [tall] */
export function mountains(b, z, spread, rock = 'dockDeck', cap = 'cryoWhite', tall = 1) {
  for (let i = -4; i <= 4; i++) {
    const r = jitter(i * 3.7 + z);
    const h = (30 + r * 34) * tall;
    const x = (i / 4) * spread;
    const mz = z - r * 22;
    b.tbox(rock, spread * 0.36, h, 38, 0.3, 0.4, x, h * 0.5 - 2, mz);
    b.tbox(cap, spread * 0.15, h * 0.34, 20, 0.24, 0.32, x, h * 0.86, mz);
  }
}

/** Chunks of loose ice on open water. @param {Builder} b @param {number} x0 @param {number} x1 @param {number} z0 @param {number} z1 @param {number} n @param {number} [y] */
export function floes(b, x0, x1, z0, z1, n, y = -0.6) {
  for (let i = 0; i < n; i++) {
    const r = jitter(i * 2.3 + x0);
    const q = jitter(i * 7.9 + z0);
    b.tbox(i % 3 ? 'snowSlate' : 'cryoWhite', 4 + r * 7, 0.7, 3 + q * 7, 0.86, 0.84, x0 + r * (x1 - x0), y, z0 + q * (z1 - z0), 0, r * 3, 0);
  }
}

/** Glowing street lamps on thin poles. @param {Builder} b @param {Array<[number, number]>} pts @param {string} [c] @param {number} [h] */
export function lamps(b, pts, c = 'neonAmber', h = 6) {
  for (const [x, z] of pts) {
    b.cyl('hullDark', 0.16, 0.26, h, 6, x, h / 2, z);
    b.gball(c, 1.9, 0.55, 0, x, h + 0.3, z);
  }
}
