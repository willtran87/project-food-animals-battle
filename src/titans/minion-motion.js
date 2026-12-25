// @ts-check
/**
 * Companion limb layer (`src/titans/minion-motion.js`). `minion-anim.js` decides the pose of the moment; this gives it weight:
 *  - feet plant flat and stay put while the body travels over them, roll up onto the toes to push off, and reach forward to land;
 *  - a hit leaves the feet where they stand: hips and knees give, fore and aft and sideways, while the trunk is knocked about;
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

/** Fastest a hip or knee turns (rad/s): rocked by a blow, thrown into a strike, and otherwise. */
const QUICKEST = { flinch: 25, active: 34, free: 70 };

const _p = new THREE.Vector3();
const _inv = new THREE.Matrix4();
const _up = new THREE.Matrix4();
const _aim = { hip: 0, knee: 0, roll: 0 };
/** @type {WeakMap<object, LegPlan[]>} */
const plans = new WeakMap();

/** @typedef {{ key: string, leg: any, shin: any, foot: any, hip: THREE.Vector3, sole: THREE.Vector3, ankle: THREE.Vector3, up: number, low: number, upA: number, lowA: number, side: number, offset: number }} LegPlan `side` is how far out from the hip the ankle hangs */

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
      const knee = shin.position;
      const foot = leg.userData.foot;
      const sole = foot.userData.sole;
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
        side: knee.x + ankle.x,
        offset: (first ? 0 : 0.5) + (key.startsWith('legB') ? g.lead : 0),
      };
    });
  plans.set(rig, list);
  return list;
}

/** @param {any} m */
function limbState(m) {
  if (!m._limbs) m._limbs = { cycle: (m.index || 0) * 0.37, live: 0, moving: 0, run: 0, quickest: QUICKEST.free, pose: {}, vel: {}, sway: 0 };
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
  const struck = m.phase === 'flinch';
  const grounded = (m.phase === 'idle' || struck) && !(m.y > 0.02) && !(m._herdShieldTimer > 0);
  s.live = damp(s.live, grounded ? 1 : 0, grounded ? 11 : m.phase === 'active' ? 24 : 13, dt);

  // A shove changes speed at once; the stride only follows once the feet are under it again
  if (!struck) s.run = damp(s.run, smooth((speedNorm - 0.35) / 0.6), 9, dt);
  const run = s.run;
  const v = moveSpeed / modelScale;
  const { duty, rate } = cadence(g, v, run);
  if (grounded && !struck) s.cycle += rate * dt;
  // Bounce, roll and arm swing in `minion-anim.js` read the same clock as the feet
  m.gaitPhase = s.cycle * Math.PI * 2;
  // Knocked back is not walking: every foot comes down and skids
  s.moving = damp(s.moving, struck ? 0 : smooth(speedNorm / 0.16), struck ? 10 : 30, dt);
  const moving = s.moving;

  const body = rig.joints.body;
  const beat = Math.sin((s.cycle - 0.1) * Math.PI * 2);
  s.sway = damp(s.sway, grounded ? beat * moving : 0, 14, dt);
  body.position.x = s.sway * g.sway * s.live + (m._hit?.x || 0);
  body.position.y = Math.min(body.position.y, rest + 0.34) - g.crouch * s.live;
  body.updateMatrix();
  _inv.copy(body.matrix).invert();

  const legs = legPlans(rig);
  for (const L of legs) {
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
      L.hip.x + L.side,
      ground + dy * cos - dz * sin,
      L.hip.z + L.shin.position.z + L.sole.z + fwd * stride + dy * sin + dz * cos
    );
    _p.applyMatrix4(_inv).sub(L.hip);
    solve(L, _p, pitch, s.live, m, dt, s);
  }

  stayAboveStreet(m, legs, 0.03 - m.y / modelScale);
  // A knee near straight whips round for a tiny change of reach, so a shaken leg is held to what muscle could do, then let go
  s.quickest = QUICKEST[m.phase] ?? damp(s.quickest, QUICKEST.free, 3, dt);
  const most = s.quickest * dt;
  for (const L of legs) {
    L.leg.rotation.x = toward(s, `${L.key}H`, L.leg.rotation.x, most);
    L.shin.rotation.x = toward(s, `${L.key}K`, L.shin.rotation.x, most);
  }
  followPose(m, s, dt);
}

/**
 * Knee from the length of the reach, then hip roll and pitch to aim it.
 * @param {LegPlan} L @param {THREE.Vector3} to where the ankle goes, from the hip in body space
 */
function reachFor(L, to) {
  const flat = Math.sqrt(Math.max(0.01, to.lengthSq() - L.side * L.side));
  const reach = clamp(flat, Math.abs(L.up - L.low) + 0.05, (L.up + L.low) * 0.998);
  const atKnee = Math.acos(clamp((L.up * L.up + L.low * L.low - reach * reach) / (2 * L.up * L.low), -1, 1));
  const knee = L.lowA - L.upA + Math.PI - atKnee;
  // Where that bend leaves the ankle in the leg's own frame: `drop` below the hip and `ahead` of it
  const drop = L.up * Math.cos(L.upA) + L.low * Math.cos(L.lowA - knee);
  const ahead = L.up * Math.sin(L.upA) + L.low * Math.sin(L.lowA - knee);
  const roll = clamp(Math.asin(clamp(to.x / Math.hypot(L.side, drop), -0.95, 0.95)) - Math.atan2(L.side, drop), -0.6, 0.6);
  const down = drop * Math.cos(roll) - L.side * Math.sin(roll);
  // A positive turn about X carries a hanging limb backward
  _aim.hip = Math.atan2(ahead, down) - Math.atan2(to.z, -to.y);
  _aim.knee = knee;
  _aim.roll = roll;
  return _aim;
}

/**
 * Planted solve blended with whatever the pose asked for.
 * @param {LegPlan} L @param {THREE.Vector3} to where the ankle goes, from the hip @param {number} pitch the foot's own pitch @param {number} live @param {any} m @param {number} dt @param {any} s
 */
function solve(L, to, pitch, live, m, dt, s) {
  const { hip, knee, roll } = reachFor(L, to);
  const quick = m.phase === 'active' ? 40 : 20;
  const poseHip = ease(s, `${L.key}h`, L.leg.rotation.x, quick, dt);
  const poseKnee = ease(s, `${L.key}k`, L.shin.rotation.x, quick, dt);
  L.leg.rotation.x = poseHip + (hip - poseHip) * live;
  L.leg.rotation.z = roll * live;
  L.shin.rotation.x = poseKnee + (knee - poseKnee) * live;
  // On the ground the sole answers to the street, not to the shin; in a pounce it trails
  const flat = levelFoot(m, L) + pitch;
  const loose = m.phase === 'active' || m.phase === 'ko' ? 0.4 : flat * 0.85;
  const held = ease(s, `${L.key}f`, loose, quick, dt);
  L.foot.rotation.x = clamp(held + (flat - held) * live, -1.15, 1.15);
  L.foot.rotation.z = -clamp(m.rig.joints.body.rotation.z + roll, -0.6, 0.6) * live;
}

/** Foot pitch that lays the sole on the street. @param {any} m @param {LegPlan} L */
const levelFoot = (m, L) => -m.rig.joints.body.rotation.x - L.leg.rotation.x - L.shin.rotation.x;

/**
 * No foot goes through the street, whatever the pose: a pouncing leg folds against it, and a body that topples rides up over its
 * outer feet.
 * @param {any} m @param {LegPlan[]} legs @param {number} street height of the street in body-root space
 */
function stayAboveStreet(m, legs, street) {
  const body = m.rig.joints.body;
  body.updateMatrix();
  let deepest = 0;
  for (const L of legs) {
    L.leg.updateMatrix();
    L.shin.updateMatrix();
    L.foot.updateMatrix();
    _up.multiplyMatrices(body.matrix, L.leg.matrix).multiply(L.shin.matrix).multiply(L.foot.matrix);
    const sunk = street - _p.subVectors(L.sole, L.ankle).applyMatrix4(_up).y;
    if (sunk <= 0) continue;
    deepest = Math.max(deepest, sunk);
    if (m.phase === 'ko') continue;
    const press = smooth(sunk / 0.3);
    _p.setFromMatrixPosition(_up);
    _p.y += sunk + (street + L.ankle.y - L.sole.y - _p.y - sunk) * press;
    const { hip, knee, roll } = reachFor(L, _p.applyMatrix4(_inv.copy(body.matrix).invert()).sub(L.hip));
    L.leg.rotation.x = hip;
    L.leg.rotation.z = roll;
    L.shin.rotation.x = knee;
    L.foot.rotation.x += (clamp(levelFoot(m, L), -1.15, 1.15) - L.foot.rotation.x) * press;
  }
  if (m.phase === 'ko') body.position.y += deepest;
}

/** Follow `want` by at most `most` a tick. @param {any} s @param {string} key @param {number} want @param {number} most */
function toward(s, key, want, most) {
  const was = s.pose[key] ?? want;
  s.pose[key] = was + clamp(want - was, -most, most);
  return s.pose[key];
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
  const w = m.phase === 'active' ? 46 : m.phase === 'flinch' || m.phase === 'tell' ? 24 : 15;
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
