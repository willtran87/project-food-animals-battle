// @ts-check
/**
 * Companion limb layer (`src/titans/minion-motion.js`). `minion-anim.js` decides the pose of the moment; this gives it weight:
 *  - feet plant flat and stay put while the body travels over them, roll up onto the toes to push off, and reach forward to land;
 *  - arms, tail and head chase their pose instead of jumping to it, quick into a strike and loose on the way out;
 *  - the trunk rocks over the pair of legs that carries it.
 */
import * as THREE from 'three';
import { clamp, damp, smooth } from '../core/util.js';

/**
 * `reach` half a stride and `lift` swing height in model units, `crouch` how far the hips drop so knees keep some bend, `duty` the
 * share of a stride each foot stays down when walking and when running, `lead` phase offset of the hind pair, `peel` how far the heel
 * comes up at push-off (rad).
 * @type {Record<string, { reach: number, lift: number, crouch: number, duty: [number, number], lead: number, sway: number, peel: number }>}
 */
const GAIT = {
  quad_tortoise: { reach: 0.92, lift: 0.5, crouch: 0.1, duty: [0.68, 0.56], lead: 0.08, sway: 0.1, peel: 0.55 },
  quad_drake: { reach: 1.06, lift: 0.58, crouch: 0.12, duty: [0.64, 0.5], lead: 0.12, sway: 0.13, peel: 0.7 },
  brawler_yeti: { reach: 0.98, lift: 0.6, crouch: 0.12, duty: [0.62, 0.52], lead: 0, sway: 0.2, peel: 0.75 },
  strider_mantis: { reach: 1.05, lift: 0.8, crouch: 0.2, duty: [0.62, 0.48], lead: 0.14, sway: 0.07, peel: 0.5 },
};

const _p = new THREE.Vector3();
const _inv = new THREE.Matrix4();
/** @type {WeakMap<object, LegPlan[]>} */
const plans = new WeakMap();

/** @typedef {{ key: string, leg: any, shin: any, foot: any, hip: THREE.Vector3, sole: THREE.Vector3, ankle: THREE.Vector3, up: number, low: number, upA: number, lowA: number, offset: number }} LegPlan */

/**
 * Leg lengths and rest soles come from the sculpt itself, so every species stands on its own feet.
 * @param {any} rig @returns {LegPlan[]}
 */
function legPlans(rig) {
  const known = plans.get(rig);
  if (known) return known;
  const g = GAIT[rig.kind];
  const biped = Boolean(rig.joints.legL);
  const list = Object.keys(rig.joints)
    .filter((k) => k.startsWith('leg'))
    .map((key) => {
      const leg = rig.joints[key];
      const shin = leg.userData.shin;
      const sole = soleOf(shin);
      const knee = shin.position;
      const foot = leg.userData.foot;
      const ankle = foot.position;
      // Diagonal pairs travel together; the hind foot of a pair lands a touch later
      const first = biped ? key === 'legR' : key === 'legFL' || key === 'legBR';
      return {
        key,
        leg,
        shin,
        foot,
        hip: leg.position.clone(),
        sole,
        ankle: ankle.clone(),
        up: Math.hypot(knee.y, knee.z),
        low: Math.hypot(ankle.y, ankle.z),
        upA: Math.atan2(knee.z, -knee.y),
        lowA: Math.atan2(ankle.z, -ankle.y),
        offset: (first ? 0 : 0.5) + (key.startsWith('legB') ? g.lead : 0),
      };
    });
  plans.set(rig, list);
  return list;
}

/** Centre of the lowest slice of the shin mesh. @param {any} shin */
function soleOf(shin) {
  const c = new THREE.Vector3();
  let low = Infinity;
  let n = 0;
  for (const pass of [0, 1]) {
    shin.traverse((/** @type {any} */ mesh) => {
      const pos = mesh.geometry?.attributes?.position;
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (pass === 0) low = Math.min(low, y);
        else if (y < low + 0.3) {
          c.x += pos.getX(i);
          c.z += pos.getZ(i);
          n++;
        }
      }
    });
  }
  return n ? c.multiplyScalar(1 / n).setY(low) : c.set(0, -1.7, 0.2);
}

/** @param {any} m */
function limbState(m) {
  if (!m._limbs) m._limbs = { cycle: (m.index || 0) * 0.37, live: 0, pose: {}, vel: {}, trunk: 0, sway: 0 };
  return m._limbs;
}

/** Strides per second that keep a planted foot still under the body. @param {any} g @param {number} v @param {number} run */
function cadence(g, v, run) {
  const duty = g.duty[0] + (g.duty[1] - g.duty[0]) * run;
  return { duty, rate: clamp((v * duty) / (2 * g.reach * (0.62 + 0.38 * run)), 0, 3.1) };
}

/**
 * Call after the pose has been written to the rig, before anything reads world matrices.
 * @param {any} m @param {number} dt @param {number} moveSpeed @param {number} modelScale @param {number} speedNorm @param {number} rest rest height of the body
 */
export function driveMinionLimbs(m, dt, moveSpeed, modelScale, speedNorm, rest) {
  const rig = m.rig;
  const g = GAIT[rig.kind];
  if (!g) return;
  const s = limbState(m);
  const grounded = m.phase === 'idle' && !(m.y > 0.02) && !(m._herdShieldTimer > 0);
  s.live = damp(s.live, grounded ? 1 : 0, grounded ? 11 : m.phase === 'active' ? 24 : 13, dt);

  const run = smooth((speedNorm - 0.35) / 0.6);
  const v = moveSpeed / modelScale;
  const { duty, rate } = cadence(g, v, run);
  if (grounded) s.cycle += rate * dt;
  // Bounce, roll and arm swing in `minion-anim.js` read the same clock as the feet
  m.gaitPhase = s.cycle * Math.PI * 2;
  const moving = smooth(speedNorm / 0.16);

  const body = rig.joints.body;
  const beat = Math.sin((s.cycle - 0.1) * Math.PI * 2);
  s.sway = damp(s.sway, grounded ? beat * moving : 0, 14, dt);
  body.position.x = s.sway * g.sway * s.live;
  body.position.y = Math.min(body.position.y, rest + 0.34) - g.crouch * s.live;
  body.updateMatrix();
  _inv.copy(body.matrix).invert();

  for (const L of legPlans(rig)) {
    const t = (((s.cycle + L.offset) % 1) + 1) % 1;
    const stride = g.reach * (0.62 + 0.38 * run) * moving;
    let fwd;
    let lift = 0;
    let pitch = 0;
    const effort = moving * (0.6 + 0.4 * run);
    if (t < duty) {
      fwd = 1 - (2 * t) / duty;
      pitch = g.peel * smooth((t / duty - 0.7) / 0.3) * effort;
    } else {
      const w = (t - duty) / (1 - duty);
      fwd = -1 + 2 * smooth(w);
      lift = Math.sin(Math.PI * Math.pow(w, 0.8)) * g.lift * effort;
      // Toes trail out of the push-off, then lift clear of the street before the foot comes down flat
      pitch = effort * (g.peel * (1 - smooth(w / 0.45)) - 0.24 * smooth((w - 0.35) / 0.3) * (1 - smooth((w - 0.82) / 0.18)));
    }
    // The foot turns about its ball, so the ankle rides up and forward as the heel comes off
    const dy = L.ankle.y - L.sole.y;
    const dz = L.ankle.z - L.sole.z;
    const cos = Math.cos(pitch);
    const sin = Math.sin(pitch);
    const ground = 0.03 + lift + Math.max(0, -sin) * 0.9;
    _p.set(
      L.hip.x + L.shin.position.x + L.sole.x,
      ground + dy * cos - dz * sin,
      L.hip.z + L.shin.position.z + L.sole.z + fwd * stride + dy * sin + dz * cos
    );
    _p.applyMatrix4(_inv).sub(L.hip);
    solve(L, _p, pitch, s.live, m, dt, s);
  }

  followPose(m, s, dt);
}

/**
 * Two-bone solve in the leg's own fore-aft plane, blended with whatever the pose asked for.
 * @param {LegPlan} L @param {THREE.Vector3} foot where the ankle goes, from the hip @param {number} pitch the foot's own pitch @param {number} live @param {any} m @param {number} dt @param {any} s
 */
function solve(L, foot, pitch, live, m, dt, s) {
  const reach = clamp(Math.hypot(foot.y, foot.z), Math.abs(L.up - L.low) + 0.05, (L.up + L.low) * 0.998);
  const toFoot = Math.atan2(foot.z, -foot.y);
  const atHip = Math.acos(clamp((L.up * L.up + reach * reach - L.low * L.low) / (2 * L.up * reach), -1, 1));
  const atKnee = Math.acos(clamp((L.up * L.up + L.low * L.low - reach * reach) / (2 * L.up * L.low), -1, 1));
  // A positive turn about X carries a hanging limb backward, so angles measured forward change sign
  const upper = toFoot + atHip;
  const lower = upper - (Math.PI - atKnee);
  const hip = L.upA - upper;
  const knee = L.lowA - lower - hip;
  const quick = m.phase === 'active' ? 40 : m.phase === 'flinch' ? 30 : 20;
  const poseHip = ease(s, `${L.key}h`, L.leg.rotation.x, quick, dt);
  const poseKnee = ease(s, `${L.key}k`, L.shin.rotation.x, quick, dt);
  L.leg.rotation.x = poseHip + (hip - poseHip) * live;
  L.shin.rotation.x = poseKnee + (knee - poseKnee) * live;
  // On the ground the sole answers to the street, not to the shin; in a pounce it trails
  const flat = pitch - m.rig.joints.body.rotation.x - L.leg.rotation.x - L.shin.rotation.x;
  const loose = m.phase === 'active' || m.phase === 'ko' ? 0.4 : flat * 0.85;
  const held = ease(s, `${L.key}f`, loose, quick, dt);
  L.foot.rotation.x = clamp(held + (flat - held) * live, -1.15, 1.15);
}

/** @param {any} s @param {string} key @param {number} want @param {number} k @param {number} dt */
function ease(s, key, want, k, dt) {
  s.pose[key] = damp(s.pose[key] ?? want, want, k, dt);
  return s.pose[key];
}

/** Under-damped chase: the limb arrives, runs a little past, and settles. @param {any} s @param {string} key @param {number} want @param {number} w @param {number} z @param {number} dt */
function chase(s, key, want, w, z, dt) {
  let x = s.pose[key] ?? want;
  let v = s.vel[key] ?? 0;
  const h = dt / 2;
  for (let i = 0; i < 2; i++) {
    v = (v + w * w * (want - x) * h) / (1 + 2 * z * w * h + w * w * h * h);
    x += v * h;
  }
  s.pose[key] = x;
  s.vel[key] = v;
  return x;
}

/** @param {any} m @param {any} s @param {number} dt */
function followPose(m, s, dt) {
  const J = m.rig.joints;
  const w = m.phase === 'active' ? 46 : m.phase === 'flinch' ? 34 : m.phase === 'tell' ? 24 : 15;
  const z = m.phase === 'active' ? 0.85 : m.phase === 'idle' ? 0.6 : 0.66;
  for (const key of ['armL', 'armR']) {
    const arm = J[key];
    if (!arm) continue;
    // Arms answer the opposite leg a beat late, and hang back when the body turns
    if (m.phase === 'idle') arm.rotation.y -= clamp((m._headYawLag || 0) * 0.2, -0.12, 0.12);
    arm.rotation.x = chase(s, `${key}x`, arm.rotation.x, w, z, dt);
    arm.rotation.y = chase(s, `${key}y`, arm.rotation.y, w, z, dt);
    arm.rotation.z = chase(s, `${key}z`, arm.rotation.z, w, z, dt);
  }
  if (J.tail) {
    J.tail.rotation.y = chase(s, 'tailY', J.tail.rotation.y, 11, 0.42, dt);
    // Only the mantis poses its tail in pitch each tick; the others hang from the angle they were built with
    s.tailRest ??= J.tail.rotation.x;
    const base = m.rig.kind === 'strider_mantis' ? J.tail.rotation.x : s.tailRest;
    J.tail.rotation.x = chase(s, 'tailX', base - J.body.rotation.x * 0.6, 12, 0.45, dt);
  }
  // Eyes stay level while the trunk pitches and dips
  J.head.rotation.x -= clamp(J.body.rotation.x, -0.25, 0.25) * 0.4 * s.live;
}
