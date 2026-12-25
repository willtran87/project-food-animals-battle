// @ts-check
/**
 * Foot roll (`src/titans/foot-motion.js`). Runs after the leg IK has put each ankle where the gait wants it:
 *  - push-off peels the heel first and the toes stay flat on the street until the foot has cleared it;
 *  - in the air the toes hang, then lift ahead of the heel strike and slap down a moment after it;
 *  - at rest the toes of the leg that carries no weight ease off the ground.
 * Planted soles are never tilted, and toes are never bent below the street.
 */
import * as THREE from 'three';
import { clamp, damp, smooth } from '../core/util.js';

/** Heel peel (rad) and toe reach (rig units, ball of the foot to claw tip) per species. @type {Record<string, { peel: number, reach: number, slap: number }>} */
const FOOT = {
  sandwich_tortoise: { peel: 0.5, reach: 2.2, slap: 0.3 },
  yogurt_yeti: { peel: 0.62, reach: 2.15, slap: 0.36 },
  boba_basilisk: { peel: 0.64, reach: 2.15, slap: 0.42 },
  melon_mint_mantis: { peel: 0.72, reach: 1.95, slap: 0.46 },
};

const X = new THREE.Vector3(1, 0, 0);
const _q = new THREE.Quaternion();

/** Heel pitch (rad) wanted `t` of the way through a step. @param {string} id @param {number} t */
const pushOff = (id, t) => (FOOT[id] ?? FOOT.sandwich_tortoise).peel * smooth(t / 0.2) * (1 - smooth((t - 0.28) / 0.26));

/** World height the ankle gains at push-off while the ball of the foot is still down. @param {any} rig @param {string} id @param {number} t */
export function heelRise(rig, id, t) {
  return Math.sin(pushOff(id, t)) * (rig.joints.toeL?.position.z ?? 0) * (rig.root.scale.y || 1);
}

/**
 * @param {any} fighter @param {number} dt 0 while the pose is frozen
 * @param {number} tuck shell tuck 0..1 @param {number} weight which leg carries the body at rest, +1 left to -1 right
 */
export function rollFeet(fighter, dt, tuck = 0, weight = 0) {
  const J = fighter.rig?.joints;
  const ik = fighter.rig?.ikSpec;
  if (!J?.toeL || !ik) return;
  const style = FOOT[fighter.spec.id] ?? FOOT.sandwich_tortoise;
  const S = fighter.rig.root.scale.y || 1;
  /** @type {Array<{ bend: number }>} */
  const state = (fighter._toes ??= [{ bend: 0 }, { bend: 0 }]);
  const gait = fighter._gait;
  const walking = Boolean(gait) && !fighter.cinePose && !(fighter.y > 0.05) && tuck < 0.02 && Math.abs(J.pelvis.rotation.x) < 0.9;

  for (let i = 0; i < 2; i++) {
    const ankle = i ? J.ankleR : J.ankleL;
    const toe = i ? J.toeR : J.toeL;
    const f = gait?.feet[i];
    ankle.updateWorldMatrix(true, false);
    const m = ankle.matrixWorld.elements;
    const up = m[5] / (Math.hypot(m[4], m[5], m[6]) || 1);
    const sole = m[13] - ik.footH * S;
    const ball = toe.position.z * S;
    let pitch = Math.asin(clamp(-m[9] / (Math.hypot(m[8], m[9], m[10]) || 1), -1, 1));

    // `level` is the pitch the toes would like to have in the world; the foot's own pitch is taken out below
    let level = 0;
    let quick = 24;
    if (walking && f.stepping) {
      const t = f.t;
      const want = Math.min(pushOff(fighter.spec.id, t), Math.asin(clamp(sole / ball, 0, 0.9)));
      if (want > pitch) {
        ankle.quaternion.multiply(_q.setFromAxisAngle(X, want - pitch));
        pitch = want;
      }
      const hang = smooth((t - 0.26) / 0.16) * (1 - smooth((t - 0.52) / 0.16));
      const ready = smooth((t - 0.6) / 0.2);
      level = 0.34 * hang - style.slap * ready;
      quick = 46;
    } else if (walking) {
      const load = (i ? -1 : 1) * weight;
      level = -0.17 * smooth((-load - 0.35) / 0.5);
      quick = Math.abs(state[i].bend) > 0.2 ? 30 : 9;
    } else if (up > 0.6 && sole > 0.4) level = pitch + 0.26;
    else level = pitch;

    const clear = Math.asin(clamp((sole - Math.sin(pitch) * ball) / (style.reach * S), 0, 0.7));
    const onFeet = walking || (up > 0.6 && sole > -0.5);
    const want = clamp((onFeet ? Math.min(level, clear) : level) - pitch, -0.95, 0.5);
    let bend = dt > 0 ? damp(state[i].bend, want, quick, dt) : state[i].bend;
    // A walking foot meets the street exactly; a thrown one eases onto it, toes never lower than the ball of the foot
    bend = Math.min(bend, walking ? clear - pitch : Math.max(0, clear - pitch));
    state[i].bend = bend;
    toe.rotation.x = bend;
  }
}
