// @ts-check
/**
 * Arm Actuation (`src/titans/arm-motion.js`).
 * Pose files say where an arm should be; this layer decides how it gets there, so motion runs down the chain instead of
 * arriving everywhere at once:
 *  - shoulders glide on the ribcage (protract on reach, lift overhead, drop and rebound on footfalls);
 *  - swings travel in arcs, with the forearm rolling and the elbow folding as the hand passes the hip;
 *  - elbow, wrist and each finger are progressively softer springs that trail the joint above them.
 * Shoulder glide lives on `arm.position` inside the clavicle: arm IK already subtracts it and Banquet Shell's tuck, which owns
 * the clavicle position, is untouched. `claw.rotation.x` stays the whole-hand curl that poses and grips write.
 */
import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../core/util.js';
import { springJoint } from './anim-curves.js';

const _dir = new THREE.Vector3();

/**
 * `elbow` / `wrist` / `finger` are spring rates (lower trails more), `travel` shoulder glide, `arc` side-to-side swing,
 * `twist` forearm roll, `pump` extra stride swing for species that hold their arms up, `fidget` idle hand life.
 * @type {Record<string, { elbow: number, wrist: number, finger: number, travel: number, arc: number, twist: number, pump: number, fidget: number }>}
 */
const STYLE = {
  sandwich_tortoise: { elbow: 13, wrist: 13.5, finger: 11, travel: 0.9, arc: 0.9, twist: 0.9, pump: 0, fidget: 0.75 },
  yogurt_yeti: { elbow: 11.5, wrist: 12, finger: 10, travel: 1.25, arc: 1.2, twist: 1.1, pump: 0, fidget: 1 },
  boba_basilisk: { elbow: 13, wrist: 13, finger: 12, travel: 0.85, arc: 1, twist: 1.2, pump: 0, fidget: 1.1 },
  melon_mint_mantis: { elbow: 17, wrist: 17, finger: 15, travel: 0.8, arc: 0.6, twist: 0.45, pump: 1.25, fidget: 1.2 },
};

/** @typedef {{ mean: number, jounce: number, coil: number, v: Record<string, number>, f: number[] }} ArmState */

/** @param {any} act @returns {{ life: number, L: ArmState, R: ArmState }} */
function armState(act) {
  if (!act.arms) {
    const side = () => ({ mean: -0.4, jounce: 0, coil: 0, v: {}, f: [0, 0, 0, 0] });
    act.arms = { life: 0, L: side(), R: side() };
  }
  return act.arms;
}

/**
 * Loose spring while the arm swings freely, the pose layer's own damping while it fights. Speed is kept across the change.
 * @param {Record<string, number>} v @param {string} key @param {number} cur @param {number} want
 * @param {{ free: number, k: number, rate: number, zeta: number, dt: number }} o
 */
function follow(v, key, cur, want, o) {
  const next = lerp(damp(cur, want, o.k, o.dt), springJoint(v, key, cur, want, o.rate, o.zeta, o.dt), o.free);
  v[key] = clamp((next - cur) / o.dt, -26, 26);
  return next;
}

/** Hand opens, then closes finger by finger, once per `period`. @param {number} t @param {number} period */
function clawFlex(t, period) {
  const u = (((t % period) + period) % period) / 1.5;
  if (u >= 1) return 0;
  return u < 0.42 ? -smooth(u / 0.42) : lerp(-1, 0.75, smooth((u - 0.42) / 0.3)) * (1 - smooth((u - 0.74) / 0.26));
}

/**
 * @param {any} fighter @param {any} J @param {any} P pose targets, already blended
 * @param {any} act
 * @param {{
 *   dt: number, kLimb: number, directSnap: boolean, hardSnap: boolean, breath: number, breathDeep: number, idleFactor: number,
 *   sprint: number, carry: number, stride: number, time: number, tuck: number
 * }} c `carry` is how much the right arm is holding a prop; `hardSnap` marks blows and hitstop, `directSnap` also held poses
 */
export function driveArms(fighter, J, P, act, c) {
  const arms = armState(act);
  const neutral = fighter.isAlive && fighter.phase === 'idle' && !c.hardSnap;
  arms.life = damp(arms.life, neutral ? 1 : 0, neutral ? 5 : 18, c.dt);
  driveArm('L', 1, fighter, J, P, act, c);
  driveArm('R', -1, fighter, J, P, act, c);
}

/**
 * @param {'L' | 'R'} k @param {1 | -1} s @param {any} fighter @param {any} J @param {any} P @param {any} act
 * @param {Parameters<typeof driveArms>[4]} c
 */
function driveArm(k, s, fighter, J, P, act, c) {
  const { dt, kLimb, directSnap } = c;
  const style = STYLE[fighter.spec.id] ?? STYLE.sandwich_tortoise;
  const arms = armState(act);
  const st = arms[k];
  const arm = J[`arm${k}`];
  const fore = J[`forearm${k}`];
  const hand = J[`hand${k}`];
  const clavicle = J[`clavicle${k}`];
  const free = arms.life * (k === 'R' ? 1 - clamp(c.carry, 0, 1) : 1) * (1 - clamp(c.tuck * 4, 0, 1));
  const calm = free * c.idleFactor;
  // Wind-ups keep coiling through the held pose; recoveries let the elbow and wrist run on after the blow
  const held = clamp((fighter.phaseTime || 0) / Math.max(0.1, fighter.phaseDur || 0), 0, 1);
  const wound = !fighter.isAlive ? 0 : fighter.phase === 'tell' ? held * 0.5 : fighter.phase === 'commit' ? 0.5 + held * 0.5 : 0;
  st.coil = damp(st.coil, wound * (1 - clamp(c.tuck * 4, 0, 1)), 22, dt);
  const coil = st.coil;
  const settling = fighter.isAlive && fighter.phase === 'recovery' && !c.hardSnap;
  const slack = Math.max(free, settling ? 0.9 : 0);
  const t = c.time + (s > 0 ? 0 : 2.35);
  const drift = Math.sin(t * 0.83) * 0.6 + Math.sin(t * 1.37 + 1.1) * 0.4;
  const driftLate = Math.sin((t - 0.32) * 0.83) * 0.6 + Math.sin((t - 0.32) * 1.37 + 1.1) * 0.4;

  // Scapular rhythm + respiratory heave
  const posePitch = P[`arm${k}Pitch`];
  const scap = clamp((-posePitch - 0.55) * 0.24, -0.2, 0.3);
  const heave = fighter.isAlive ? clamp(c.breathDeep * 0.26, -0.075, 0.085) : 0;
  if (clavicle) {
    clavicle.rotation.y = damp(clavicle.rotation.y, P[`clav${k}Yaw`] - s * scap * 0.52, kLimb, dt);
    clavicle.rotation.z = damp(clavicle.rotation.z, s * (scap * 0.28 + heave), kLimb, dt);
  }

  // Shoulder: `swing` is +1 fully forward, `vel` is + while travelling forward
  const before = arm.rotation.x;
  st.mean = damp(st.mean, posePitch, 1.1, dt);
  const swing = clamp((st.mean - before) / 0.34, -1.2, 1.2);
  const pitch = posePitch + free * s * style.pump * c.stride + calm * 0.055 * drift;
  const yaw = (P[`arm${k}Yaw`] || 0) - free * (s * 0.13 * style.arc * swing + clamp((act.torsoYawVel || 0) * 0.05, -0.16, 0.16));
  const lastVel = st.v.swing || 0;
  const roll = P[`arm${k}Roll`] + s * free * (style.arc * (0.03 * lastVel - 0.13 * swing) + c.idleFactor * 0.03 * driftLate) + s * 0.07 * coil;
  const kSoft = lerp(kLimb, Math.min(kLimb, 13), free);
  arm.rotation.set(
    directSnap ? damp(before, pitch, kLimb, dt) : springJoint(act.jVel, `a${k.toLowerCase()}`, before, pitch, 18, 0.56, dt),
    damp(arm.rotation.y, yaw, kSoft, dt),
    damp(arm.rotation.z, roll, kSoft, dt)
  );
  const vel = clamp((before - arm.rotation.x) / dt, -5.5, 5.5);
  st.v.swing = damp(lastVel, vel, 16, dt);

  glideShoulder(arm, st, act, s, style.travel * (1 - clamp(c.tuck * 4, 0, 1)), swing * free, free * c.breath * c.idleFactor, directSnap, dt);

  // Elbow: trails the shoulder, folds on the way forward and opens behind the hip
  const pendKey = `pend${k}`;
  act[pendKey] = damp(act[pendKey] || 0, st.v.swing * 0.085 * free, 11, dt);
  const pend = act[pendKey] * (style.pump ? 0.6 : 1);
  const fold = swing > 0 ? -0.56 * swing : -0.36 * swing;
  const forePitch = clamp(P[`fore${k}Pitch`] + pend + free * (fold + st.jounce * 0.55) - 0.24 * coil - calm * 0.075 * driftLate, -2.7, 0.06);
  const foreTwist = s * free * style.twist * (0.2 - 0.24 * swing + c.idleFactor * 0.12 * driftLate);
  const loose = { free: slack, k: kLimb, rate: style.elbow, zeta: 0.52, dt };
  fore.rotation.set(
    follow(st.v, 'ex', fore.rotation.x, forePitch, loose),
    damp(fore.rotation.y, foreTwist, kSoft, dt),
    damp(fore.rotation.z, P[`fore${k}Roll`] || 0, kSoft, dt)
  );

  // Wrist: the last heavy link, dragged by everything above it
  if (hand) {
    const rest = neutralRest(fighter, c.idleFactor);
    const drag = clamp(st.v.swing * 0.045 - st.v.ex * 0.024, -0.36, 0.36) * free;
    const want = [
      P[`hand${k}Pitch`] + pend * 0.68 + drag + 0.24 * coil + calm * 0.09 * driftLate,
      s * free * style.twist * (0.16 - 0.2 * swing) + s * calm * 0.12 * drift,
      s * (pend * 0.32 - rest - free * 0.05 * (st.v.swing || 0)),
    ];
    loose.rate = style.wrist;
    loose.zeta = 0.46;
    hand.rotation.set(
      follow(st.v, 'hx', hand.rotation.x, want[0], loose),
      follow(st.v, 'hy', hand.rotation.y, want[1], loose),
      follow(st.v, 'hz', hand.rotation.z, want[2], loose)
    );
  }

  const claw = J[`claw${k}`];
  if (claw) {
    const flex = fighter.isAlive && fighter.phase === 'idle' ? -c.breath * 0.065 * c.idleFactor : 0;
    claw.rotation.x = damp(claw.rotation.x, P[`claw${k}Curl`] + flex, directSnap ? 52 : 26, dt);
    driveFingers(claw, st, s, fighter, {
      dt,
      life: free,
      drag: clamp((st.v.swing || 0) * 0.07, -0.3, 0.3) * free + c.sprint * 0.38 * free,
      flex: (/** @type {number} */ i) => calm * style.fidget * 0.62 * clawFlex(t - i * 0.12, s > 0 ? 5.3 : 6.7),
      rate: style.finger,
    });
  }
}

/** @param {any} fighter @param {number} idleFactor */
const neutralRest = (fighter, idleFactor) => (fighter.isAlive && fighter.phase === 'idle' ? 0.1 * idleFactor : 0);

/**
 * Slide the shoulder over the ribcage: forward with reach and swing, up with overhead arms, down and back up after a footfall.
 * @param {any} arm @param {ArmState} st @param {any} act @param {1 | -1} s @param {number} travel
 * @param {number} swing @param {number} breath @param {boolean} snap @param {number} dt
 */
function glideShoulder(arm, st, act, s, travel, swing, breath, snap, dt) {
  st.jounce = springJoint(st.v, 'j', st.jounce, clamp(-(act.pelvisYVel || 0) * 0.055, -0.3, 0.3), 9, 0.36, dt);
  // Read the upper arm's direction, not its Euler angles: IK leaves those free to flip by half a turn
  _dir.set(0, -1, 0).applyQuaternion(arm.quaternion);
  const reach = _dir.z - 0.42;
  const overhead = smooth((_dir.y + 0.1) / 0.95);
  const want = [
    -s * travel * (0.16 * Math.max(0, reach) + 0.08 * swing),
    travel * (0.32 * overhead + 0.13 * breath + 0.09 * Math.abs(swing) + st.jounce),
    travel * (0.3 * reach + 0.34 * swing),
  ];
  const p = arm.position;
  const k = snap ? 34 : 15;
  p.set(damp(p.x, want[0], k, dt), damp(p.y, want[1], k, dt), damp(p.z, want[2], k, dt));
}

/**
 * Per-finger curl and splay on top of the whole-hand curl.
 * @param {any} claw @param {ArmState} st @param {1 | -1} s @param {any} fighter
 * @param {{ dt: number, life: number, drag: number, flex: (i: number) => number, rate: number }} o
 */
function driveFingers(claw, st, s, fighter, o) {
  const fingers = claw.userData.fingers;
  if (!fingers) return;
  const phase = fighter.phase;
  // Splay wide while winding up or reeling, hook on release, close with the hand when it grips
  const windup = phase === 'tell' || phase === 'commit' ? 1 : 0;
  const strike = phase === 'active' ? 1 : 0;
  const reel = (fighter.hitFoldTimer || 0) > 0.05 || phase === 'toppled' ? 1 : 0;
  const grip = smooth((claw.rotation.x - 0.6) / 0.45);
  const curl = o.drag - 0.34 * windup + 0.42 * strike - 0.24 * reel + 0.5 * grip;
  const splay = 0.05 * o.life + 0.17 * windup + 0.14 * reel - 0.05 * grip;
  for (let i = 0; i < fingers.length; i++) {
    const { knuckle, tip, across } = fingers[i];
    // Outer fingers relax further closed and answer later
    const order = s > 0 ? i : fingers.length - 1 - i;
    const want = curl + 0.08 + 0.07 * order * o.life + o.flex(order);
    st.f[i] = springJoint(st.v, `f${i}`, st.f[i] || 0, want, (windup || strike || reel ? 22 : o.rate) - order, 0.5, o.dt);
    const f = clamp(st.f[i], -0.5, 1.15);
    knuckle.rotation.x = f * 0.5;
    knuckle.rotation.z = damp(knuckle.rotation.z, across * splay, 14, o.dt);
    tip.rotation.x = f > 0 ? f * 0.85 : f * 0.4;
  }
}

/**
 * Shoulders and fingers during cinematic power moves, where the scene poses the arm joints itself. Runs before that pose so its
 * hand IK sees the final shoulder position.
 * @param {any} fighter @param {any} J @param {any} act @param {number} dt @param {number} tuck
 */
export function driveCineArms(fighter, J, act, dt, tuck) {
  const arms = armState(act);
  arms.life = 0;
  arms.L.v = {};
  arms.R.v = {};
  const travel = (STYLE[fighter.spec.id] ?? STYLE.sandwich_tortoise).travel * (1 - clamp(tuck * 4, 0, 1));
  for (const k of /** @type {const} */ (['L', 'R'])) {
    const s = k === 'L' ? 1 : -1;
    glideShoulder(J[`arm${k}`], arms[k], act, s, travel, 0, 0, true, dt);
    if (J[`claw${k}`]) driveFingers(J[`claw${k}`], arms[k], s, fighter, { dt, life: 0, drag: 0.1, flex: () => 0, rate: 16 });
  }
}
