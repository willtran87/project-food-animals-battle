// @ts-check
/**
 * How a companion takes a blow (`src/titans/minion-hit.js`). Every hit is a shove away from whoever landed it, scaled by its damage:
 * the trunk tips, twists and gives ground over a few frames, then rocks back. Feet stay where they are; `minion-motion.js` bends
 * the legs to suit. Hits that land in quick succession add up.
 */
import { clamp } from '../core/util.js';

const DAMP = 0.45;
/** A spring launched at `rate / PEAK` crests at 1. */
const PEAK = 0.575;

/**
 * `[axis, peak size, limit, spring rate]`; angles in rad, distances in model units. The tilt crests about 5 frames after contact; the
 * mass gives ground and drops a beat later, which also spares a leg that was nearly straight.
 * @type {Array<['pitch' | 'roll' | 'yaw' | 'x' | 'z' | 'sink', number, number, number]>}
 */
const AXES = [
  ['pitch', 0.36, 0.55, 16],
  ['roll', 0.34, 0.5, 16],
  ['yaw', 0.26, 0.5, 14],
  ['x', 0.46, 0.8, 11],
  ['z', 0.5, 0.85, 11],
  ['sink', 0.3, 0.5, 9],
];

/** @typedef {{ seq: number, vx: number, vz: number, side: number, front: number, pitch: number, roll: number, yaw: number, x: number, z: number, sink: number, vel: Record<string, number> }} HitState */

/** @param {any} m @param {number} dt @returns {HitState} */
export function feelHit(m, dt) {
  /** @type {HitState} */
  const h = (m._hit ??= { seq: m.hitSeq || 0, vx: 0, vz: 0, side: 0, front: 0, pitch: 0, roll: 0, yaw: 0, x: 0, z: 0, sink: 0, vel: {} });
  if ((m.hitSeq || 0) !== h.seq) {
    h.seq = m.hitSeq;
    shove(m, h);
  }
  h.vx = m.vx || 0;
  h.vz = m.vz || 0;
  if (dt <= 0) return h;
  const step = dt / 2;
  for (const [k, , limit, rate] of AXES) {
    let v = h.vel[k] || 0;
    for (let i = 0; i < 2; i++) {
      v = (v - rate * rate * h[k] * step) / (1 + 2 * DAMP * rate * step + rate * rate * step * step);
      h[k] = clamp(h[k] + v * step, -limit, limit);
    }
    h.vel[k] = v;
  }
  return h;
}

/** Turn the knock that `receiveHit` just added to the velocity into a push on the trunk. @param {any} m @param {HitState} h */
function shove(m, h) {
  const dx = (m.vx || 0) - h.vx;
  const dz = (m.vz || 0) - h.vz;
  const len = Math.hypot(dx, dz);
  const sin = Math.sin(m.yaw);
  const cos = Math.cos(m.yaw);
  // Shielded hits carry no knock: they only press the companion down
  const right = len > 0.5 ? (dx * cos - dz * sin) / len : 0;
  const ahead = len > 0.5 ? (dx * sin + dz * cos) / len : 0;
  const hard = clamp(0.5 + (m.lastHitPopup?.dmg ?? 60) / 170, 0.55, 1.25) * (len > 0.5 ? 1 : 0.5);
  h.side = right;
  h.front = ahead;
  const push = {
    pitch: ahead,
    roll: -right,
    yaw: (Math.abs(right) > 0.3 ? Math.sign(right) : m.flankSign || 1) * (0.4 + 0.6 * Math.abs(right)),
    x: right,
    z: ahead,
    sink: -1,
  };
  for (const [k, size, , rate] of AXES) h.vel[k] = (h.vel[k] || 0) * 0.5 + (push[k] * size * hard * rate) / PEAK;
}
