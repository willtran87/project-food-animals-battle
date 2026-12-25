// @ts-check
/**
 * Shared math, angle, and deterministic PRNG utilities.
 */

export const TAU = Math.PI * 2;

/** @param {number} v @param {number} lo @param {number} hi */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** @param {number} a @param {number} b @param {number} t */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Frame-rate independent exponential damping. @param {number} a @param {number} b @param {number} lambda @param {number} dt */
export function damp(a, b, lambda, dt) {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

/** Turn a name written in capitals into normal title case; anything else is left alone. @param {string | undefined} raw */
export function titleCase(raw) {
  if (!raw || raw !== raw.toUpperCase()) return raw || '';
  return raw
    .toLowerCase()
    .replace(/(^|[\s-])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase())
    .replace(/ (Of|The|And|From|To|In) /g, (w) => w.toLowerCase());
}

/** Hermite smoothstep 0..1. @param {number} t */
export function smooth(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Wrap angle into [-PI, PI]. @param {number} a */
export function wrapAngle(a) {
  let r = (a + Math.PI) % TAU;
  if (r < 0) r += TAU;
  return r - Math.PI;
}

/** Shortest signed angular difference from a to b in [-PI, PI]. @param {number} a @param {number} b */
export function angleDiff(a, b) {
  return wrapAngle(b - a);
}

/** Step angle `cur` toward `target` by at most `maxStep` radians. @param {number} cur @param {number} target @param {number} maxStep */
export function rotateToward(cur, target, maxStep) {
  const d = angleDiff(cur, target);
  if (Math.abs(d) <= maxStep) return wrapAngle(target);
  return wrapAngle(cur + Math.sign(d) * maxStep);
}

/** Deterministic Mulberry32 PRNG. @param {number} seed */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
