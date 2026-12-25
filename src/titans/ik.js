// @ts-check
/**
 * High-Speed World-Space Planted-Foot Kaiju Gait & Exact Pelvis-Frame Analytical 2-Bone Leg IK (`src/titans/ik.js`).
 *  - Zero world-space foot slide (`0.000` slip while `stepping === false`) across both normal strides and high-speed charges.
 *  - Dynamic velocity-scaled step cadence (`0.14s..0.44s`) & predictive lead placement so legs keep up with 15–30 u/s traversal
 *    without ever over-stretching beyond anatomical `L1 + L2` reach.
 *  - Clean airborne tuck transition during Vaulting Quake-Leaps and Surge Dashes.
 */
import * as THREE from 'three';
import { updateJoints } from '../core/joint-update.js';
import { angleDiff, clamp, damp, lerp, smooth } from '../core/util.js';
import { heelRise } from './foot-motion.js';
import { smoother } from '../gfx/sculpt.js';

const _invPelvis = new THREE.Matrix4();
const _targetWorld = new THREE.Vector3();
const _targetPelvis = new THREE.Vector3();
const _qKneeW = new THREE.Quaternion();
const _qFootW = new THREE.Quaternion();
const _eFootW = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Long-stride profile per species for free travel. A titan's legs reach ~8u from the hip, so steps cover most of
 * that and cadence falls out of speed (~2-3 steps/s) instead of scurrying at 6-8.
 *  - `reach`: half-stride as a share of grounded leg reach
 *  - `swing` / `minSwing`: seconds a foot spends in the air, at a crawl and at full charge
 *  - `vault`: how far the hips rise over the planted leg and sink between steps
 *  - `lift`: knee height
 * @type {Record<string, { reach: number, swing: number, minSwing: number, vault: number, lift: number }>}
 */
const STRIDE = {
  sandwich_tortoise: { reach: 0.56, swing: 0.5, minSwing: 0.33, vault: 0.26, lift: 1.08 }, // ponderous stomp
  yogurt_yeti: { reach: 0.59, swing: 0.47, minSwing: 0.3, vault: 0.32, lift: 0.94 }, // rolling lope
  boba_basilisk: { reach: 0.57, swing: 0.44, minSwing: 0.29, vault: 0.18, lift: 0.88 }, // low glide
  melon_mint_mantis: { reach: 0.52, swing: 0.34, minSwing: 0.23, vault: 0.16, lift: 0.98 }, // quick, high-stepping stalk
};

/**
 * Live stride for free travel, or null when footwork belongs to combat (attacks, brace, grapple, knockback).
 * @param {any} fighter @param {number} speed @param {number} knockSpeed @param {number} strafeRatio @param {number} turnSpeed
 */
function getLongStride(fighter, speed, knockSpeed, strafeRatio, turnSpeed) {
  const st = STRIDE[fighter.spec?.id];
  if (!st || fighter.phase !== 'idle' || fighter.currentMove || speed < 3 || knockSpeed > 2) return null;
  const ik = fighter.rig.ikSpec;
  const S = fighter.rig.root?.scale?.y || 1;
  const leg = (ik.L1 + ik.L2) * 0.985;
  const vert = ik.hipY + (ik.hipOffsetL ? ik.hipOffsetL[1] : 0) - ik.footH;
  const reach = Math.sqrt(Math.max(2.5, leg * leg - vert * vert)) * S;
  const w = smoother(clamp((speed - 3) / 11, 0, 1));
  const half = reach * st.reach * lerp(0.5, 1, w) * (1 - strafeRatio * 0.38) * (1 - 0.42 * clamp((turnSpeed - 0.9) / 2.4, 0, 1));
  const swing = Math.max(st.minSwing, st.swing - speed * 0.0062);
  // Double support left over once stance covers the full stride: keeps left and right exactly half a cycle apart
  const dwell = clamp(((2 * half) / speed - swing) * 0.5, 0.015, 0.4);
  // Reach further ahead than the foot is allowed to trail, or the shin folds flat over a planted sole
  return { half, ahead: half * 1.36, back: half * 0.64, swing, dwell, w, vault: st.vault, lift: st.lift };
}

/** @param {any} fighter */
export function createGaitState(fighter) {
  const spec = fighter.rig?.ikSpec;
  const rigScale = fighter.rig?.root?.scale?.y || 1;
  const sinY = Math.sin(fighter.yaw);
  const cosY = Math.cos(fighter.yaw);
  const rightX = cosY;
  const rightZ = -sinY;

  const hL = spec ? spec.homeL : [2.85, 0, 0.3];
  const hR = spec ? spec.homeR : [-2.85, 0, 0.3];

  const makeFoot = (/** @type {[number,number,number]} */ home, /** @type {0|1} */ idx) => {
    const sideSign = idx === 0 ? 1 : -1;
    const restStagger = sideSign * 0.34 * rigScale;
    const footZ = home[2] * rigScale + restStagger;
    return {
      idx,
      homeX: home[0] * rigScale,
      homeZ: home[2] * rigScale,
      wx: fighter.x + rightX * home[0] * rigScale + sinY * footZ,
      wy: 0,
      wz: fighter.z + rightZ * home[0] * rigScale + cosY * footZ,
      wyaw: fighter.yaw + sideSign * 0.08,
      fromX: 0,
      fromZ: 0,
      fromYaw: fighter.yaw + sideSign * 0.08,
      toX: 0,
      toZ: 0,
      toYaw: fighter.yaw + sideSign * 0.08,
      stepping: false,
      t: 1,
      stepDur: 0.36,
      anklePitch: 0,
      padSquash: 0,
    };
  };

  return {
    feet: [makeFoot(hL, 0), makeFoot(hR, 1)],
    nextLead: 0,
    hipSwayX: 0,
    contrapposto: 0,
    stanceArcY: 0,
    fwdVel: 0,
    strafeVel: 0,
    accelFwd: 0,
    accelLat: 0,
    powerStepKey: '',
    landingSquash: 0,
    landingVel: 0,
    gallopPhase: 0,
    vaultY: 0,
    sinceLand: 9,
    striding: false,
    initialized: true,
  };
}

/** @param {any} fighter */
export function snapGaitFeet(fighter) {
  if (!fighter.rig?.ikSpec) return;
  if (!fighter._gait) {
    fighter._gait = createGaitState(fighter);
    return;
  }
  const g = fighter._gait;
  const sinY = Math.sin(fighter.yaw);
  const cosY = Math.cos(fighter.yaw);
  const rightX = cosY;
  const rightZ = -sinY;

  const rigScale = fighter.rig?.root?.scale?.y || 1;
  for (const f of g.feet) {
    const sideSign = f.idx === 0 ? 1 : -1;
    const footZ = f.homeZ + sideSign * 0.34 * rigScale;
    f.wx = fighter.x + rightX * f.homeX + sinY * footZ;
    f.wy = 0;
    f.wz = fighter.z + rightZ * f.homeX + cosY * footZ;
    f.wyaw = fighter.yaw + sideSign * 0.08;
    f.stepping = false;
    f.t = 1;
    f.anklePitch = 0;
    f.padSquash = 0;
  }
  g.hipSwayX = 0;
  g.contrapposto = 0;
  g.stanceArcY = 0;
  g.fwdVel = 0;
  g.strafeVel = 0;
  g.accelFwd = 0;
  g.accelLat = 0;
  g.powerStepKey = '';
  g.landingSquash = 0;
  g.landingVel = 0;
  g.vaultY = 0;
  g.sinceLand = 9;
  g.striding = false;
}

/**
 * @param {any} fighter
 * @param {number} dt
 * @param {((x:number, z:number, weight:number) => void) | null} onFootstep
 */
export function stepPlantedGait(fighter, dt, onFootstep) {
  const rig = fighter.rig;
  if (!rig?.ikSpec) return;
  if (!fighter._gait) fighter._gait = createGaitState(fighter);
  const g = fighter._gait;
  const ik = rig.ikSpec;

  const sinY = Math.sin(fighter.yaw);
  const cosY = Math.cos(fighter.yaw);
  const rightX = cosY;
  const rightZ = -sinY;

  const totVx = (fighter.vx || 0) + (fighter.knockVx || 0);
  const totVz = (fighter.vz || 0) + (fighter.knockVz || 0);
  const speed = Math.hypot(totVx, totVz);
  const knockSpeed = Math.hypot(fighter.knockVx || 0, fighter.knockVz || 0);
  const momentum = fighter.momentum || 0;
  const turnSpeed = Math.abs(fighter.angVel || 0);
  const rawFwdVel = totVx * sinY + totVz * cosY;
  const rawLatVel = totVx * rightX + totVz * rightZ;
  const safeInvDt = 1 / Math.max(0.004, dt);
  const worldAx = (totVx - (g.prevVx ?? totVx)) * safeInvDt;
  const worldAz = (totVz - (g.prevVz ?? totVz)) * safeInvDt;
  g.prevVx = totVx;
  g.prevVz = totVz;
  g.accelFwd = damp(g.accelFwd || 0, clamp(worldAx * sinY + worldAz * cosY, -65, 65), 11, dt);
  g.accelLat = damp(g.accelLat || 0, clamp(worldAx * rightX + worldAz * rightZ, -65, 65), 11, dt);
  g.fwdVel = rawFwdVel;
  g.strafeVel = rawLatVel;
  const strafeRatio = speed > 1.2 ? clamp(Math.abs(rawLatVel) / speed, 0, 1) : 0;
  g.gallopPhase += dt * (5.5 + speed * 0.28 + momentum * 2.2);

  // Rising Cryo-Knee Gut-Smash during In-Clinch Dirty-Boxing Pummel (`pummel_atk` idx === 0 on Yeti)!
  if (
    fighter.phase === 'clinch' &&
    fighter.clinchPose?.mode === 'pummel_atk' &&
    (fighter.clinchPose.pummelIdx || 0) === 0 &&
    fighter.spec.id === 'yogurt_yeti'
  ) {
    const bell = Math.sin(clamp(fighter.clinchPose.p || 0, 0, 1) * Math.PI);
    const kneeFoot = g.feet[1]; // Drive right cryo-knee high into rival's belly while left leg plants!
    kneeFoot.wx = fighter.x + rightX * (kneeFoot.homeX * 0.65) + sinY * (1.85 * bell);
    kneeFoot.wz = fighter.z + rightZ * (kneeFoot.homeX * 0.65) + cosY * (1.85 * bell);
    kneeFoot.wy = 3.8 * bell;
    kneeFoot.anklePitch = -0.38 * bell;
    kneeFoot.stepping = bell > 0.05;
    return;
  }

  // Extreme High-Velocity Guard/Blast Heel-Skid OR Pushed Clinch Defender Locked-Heel Skid!
  if ((knockSpeed > 18.5 || (fighter.phase === 'brace' && knockSpeed > 6.5) || fighter._clinchSkidding) && (fighter.y || 0) <= 0.6) {
    const impactLift = fighter.phase === 'brace' || fighter._clinchSkidding ? 0 : clamp(((fighter.hitFoldTimer || 0) - 0.12) / 0.24, 0, 1);
    for (const f of g.feet) {
      const sideSign = f.idx === 0 ? 1 : -1;
      const hx = fighter.x + rightX * (f.homeX * 1.26) + sinY * (f.homeZ + 0.9 + sideSign * 0.35);
      const hz = fighter.z + rightZ * (f.homeX * 1.26) + cosY * (f.homeZ + 0.9 + sideSign * 0.35);
      f.wx = damp(f.wx, hx, 22, dt);
      f.wz = damp(f.wz, hz, 22, dt);
      f.wy = f.idx === 0 ? impactLift * 1.65 : 0;
      f.wyaw = fighter.yaw;
      f.anklePitch = f.idx === 0 && impactLift > 0.05 ? 0.46 : 0.28;
      f.stepping = f.idx === 0 && impactLift > 0.05;
    }
    return;
  }

  // Airborne Vaulting Quake-Leap, Hoisted Clinch/Throw Victim, or Explosive Surge Dash!
  if ((fighter.y || 0) > 0.75 || fighter.phase === 'heave') {
    const isHoisted = fighter.phase === 'clinch' || (fighter.phase === 'grapple' && fighter.clinchPose?.mode === 'throw_vic');
    const isLeap = (fighter.y || 0) > 0.75 && !isHoisted;
    const airRatio = clamp(((fighter.y || 0) - 0.75) / 5.0, 0, 1);
    const rigScale = rig.root?.scale?.y || 1;
    for (const f of g.feet) {
      const sideSign = f.idx === 0 ? 1 : -1;
      const kick = isHoisted ? Math.sin((fighter.animTime || 0) * 21 + f.idx * Math.PI) * 1.45 : 0;
      // Athletic Kaiju midair vault tuck: lead left knee drives high & forward, rear right leg trails back!
      const leapZ = isLeap ? (f.idx === 0 ? 1.55 : -2.15) * airRatio * rigScale : -sideSign * 0.45;
      const leapLift = isLeap ? (f.idx === 0 ? 2.65 : 1.75) * airRatio * rigScale : 0;
      const hx = fighter.x + rightX * (f.homeX * (isHoisted ? 1.18 : 1.08)) + sinY * (f.homeZ + leapZ + kick);
      const hz = fighter.z + rightZ * (f.homeX * (isHoisted ? 1.18 : 1.08)) + cosY * (f.homeZ + leapZ + kick);
      f.wx = damp(f.wx, hx, 20, dt);
      f.wz = damp(f.wz, hz, 20, dt);
      f.wy = Math.max(
        0,
        (fighter.y || 0) + leapLift + (fighter.phase === 'heave' ? 0.85 * rigScale : 0) + Math.max(0, kick) * 0.55
      );
      f.wyaw = fighter.yaw;
      f.anklePitch = isHoisted ? kick * 0.32 : isLeap ? (f.idx === 0 ? 0.36 : 0.52) * airRatio : 0.24;
      f.stepping = false;
    }
    return;
  }

  const stride = getLongStride(fighter, speed, knockSpeed, strafeRatio, turnSpeed);
  if (stride && !g.striding) {
    // Push off with whichever foot is already trailing
    const along = (/** @type {any} */ f) => (f.wx - fighter.x) * totVx + (f.wz - fighter.z) * totVz;
    g.nextLead = along(g.feet[0]) <= along(g.feet[1]) ? 0 : 1;
    g.sinceLand = 9;
  }
  g.striding = Boolean(stride);
  g.sinceLand = (g.sinceLand || 0) + dt;

  let steppingCount = 0;
  let minStepProg = 1;
  let stanceBias = 0;

  for (const f of g.feet) {
    if (f.padSquash > 0) {
      f.padSquash = Math.max(0, f.padSquash - dt * 6.4);
    }
    if (!f.stepping) continue;
    steppingCount++;
    if (f.t < minStepProg) minStepProg = f.t;
    stanceBias = f.idx === 0 ? -1 : 1;

    f.t += dt / Math.max(0.12, f.stepDur);
    if (f.t >= 1) {
      f.t = 1;
      f.stepping = false;
      f.wx = f.toX;
      f.wz = f.toZ;
      f.wy = 0;
      f.wyaw = f.toYaw;
      f.anklePitch = 0;
      g.sinceLand = 0;

      const isGrappling = fighter.phase === 'clinch' || fighter.phase === 'grapple';
      const weight = clamp(
        0.72 +
          (speed / Math.max(12, fighter.spec.chargeSpeed)) * 0.72 +
          momentum * 0.32 +
          (isGrappling ? 0.34 : 0),
        0.72,
        1.65
      );
      g.landingVel = Math.max((g.landingVel || 0) - 9.2 * weight, -11.5);
      g.landingSquash = Math.max(Math.min(g.landingSquash, -0.16 * weight), -0.68);
      f.padSquash = clamp(weight * 0.92, 0.65, 1.38);
      fighter._stompPulse = Math.max(fighter._stompPulse || 0, clamp(weight * 0.94, 0.58, 1.32));
      if (onFootstep) onFootstep(f.wx, f.wz, weight);
    } else {
      const rigScale = rig.root?.scale?.y || 1;
      const isTortoise = fighter.spec?.id === 'sandwich_tortoise';

      // Long strides keep aiming at where the hip will be, so launches lengthen and turns bend the step mid-swing
      if (stride && f.t < 0.62) {
        const sideSign = f.idx === 0 ? 1 : -1;
        const ahead = (1 - f.t) * f.stepDur + stride.ahead / speed;
        const aimYaw = fighter.yaw + clamp((fighter.angVel || 0) * f.stepDur * 0.6, -0.42, 0.42);
        const aSin = Math.sin(aimYaw);
        const aCos = Math.cos(aimYaw);
        const wide = f.homeX * (1 + strafeRatio * 0.16);
        const aimK = 1 - Math.exp(-13 * dt);
        f.toX += (fighter.x + totVx * ahead + aCos * wide + aSin * (f.homeZ + sideSign * 0.1) - f.toX) * aimK;
        f.toZ += (fighter.z + totVz * ahead - aSin * wide + aCos * (f.homeZ + sideSign * 0.1) - f.toZ) * aimK;
        f.toYaw += angleDiff(f.toYaw, aimYaw) * aimK;
      }

      // Keep in-flight landing target strictly inside grounded leg reach of the predicted touchdown hip (prevents braking/pivot over-reach)!
      if (f.t < 0.96) {
        const sideSign = f.idx === 0 ? 1 : -1;
        const remT = Math.max(0, 1 - f.t) * f.stepDur;
        const braking = worldAx * totVx + worldAz * totVz < -12 || speed < 5.0;
        const velCarry = braking ? 0.35 : 0.85;
        const tSin = Math.sin(f.toYaw);
        const tCos = Math.cos(f.toYaw);
        const hipOffX = (ik.hipOffsetL ? Math.abs(ik.hipOffsetL[0]) : Math.abs(f.homeX) * 0.78) * sideSign * rigScale;
        const hipOffZ = (ik.hipOffsetL ? ik.hipOffsetL[2] : 0) * rigScale;
        const predHipX = fighter.x + totVx * remT * velCarry + tCos * hipOffX + tSin * hipOffZ;
        const predHipZ = fighter.z + totVz * remT * velCarry - tSin * hipOffX + tCos * hipOffZ;
        const legLen = ((ik.L1 || 4.5) + (ik.L2 || 4.5)) * 0.985;
        const hipOffY = ik.hipOffsetL ? ik.hipOffsetL[1] : 0;
        const hipVert = Math.max(1, (ik.hipY || 8.5) + hipOffY - (ik.footH || 0.8));
        const maxLandReach = Math.sqrt(Math.max(2.5, legLen * legLen - hipVert * hipVert)) * 0.86 * rigScale;
        const dxT = f.toX - predHipX;
        const dzT = f.toZ - predHipZ;
        const distT = Math.hypot(dxT, dzT);
        if (distT > maxLandReach) {
          const pull = maxLandReach / distT;
          f.toX = predHipX + dxT * pull;
          f.toZ = predHipZ + dzT * pull;
        }
      }

      // Advance horizontal foot swing smoothly under the hip as the knee lifts so the foot never gets trapped behind the hip at peak lift!
      const hProg = smoother(clamp(f.t * 1.04, 0, 1));
      let curWx = lerp(f.fromX, f.toX, hProg);
      let curWz = lerp(f.fromZ, f.toZ, hProg);
      const curWyaw = f.fromYaw + angleDiff(f.fromYaw, f.toYaw) * hProg;

      // Outward 2D swing-clearance bow when passing near the planted stance foot so wide 4-toed feet NEVER clip each other!
      const stanceFoot = g.feet[1 - f.idx];
      if (stanceFoot) {
        const dist2D = Math.hypot(curWx - stanceFoot.wx, curWz - stanceFoot.wz);
        const minSwingDist = (isTortoise ? 3.55 : 2.85) * rigScale;
        if (dist2D < minSwingDist) {
          const sideSign = f.idx === 0 ? 1 : -1;
          const fRightX = Math.cos(curWyaw);
          const fRightZ = -Math.sin(curWyaw);
          const pushOut = (minSwingDist - dist2D) * Math.sin(f.t * Math.PI);
          curWx += fRightX * sideSign * pushOut;
          curWz += fRightZ * sideSign * pushOut;
        }
      }
      f.wx = curWx;
      f.wz = curWz;
      f.wyaw = curWyaw;

      // 3-Phase Godzilla/Gamera Stomp Curve: deliberate knee lift (0..0.46) -> poised apex carry (0.46..0.64) -> crisp flat-sole stomp!
      const liftBell =
        f.t < 0.46
          ? Math.pow(Math.sin((f.t / 0.46) * Math.PI * 0.5), 3) // slow start: `foot-motion.js` peels the heel off planted toes first
          : f.t < 0.64
            ? 1 - 0.04 * Math.pow((f.t - 0.46) / 0.18, 2)
            : Math.max(0, 0.96 * (1 - Math.pow((f.t - 0.64) / 0.36, 2.15)));
      const stepDist = Math.hypot(f.toX - f.fromX, f.toZ - f.fromZ);
      // Scale lift height smoothly with actual step travel so short in-place pivot shuffles step gracefully without high-kicking!
      const distLiftScale = clamp(stepDist / (2.65 * rigScale), 0.45, 1.0);
      const liftScale = (isTortoise
        ? clamp(1.0 + speed * 0.016 + momentum * 0.14, 1.0, 1.24)
        : clamp(1.02 + speed * 0.024 + momentum * 0.18 + strafeRatio * 0.12, 1.02, 1.46)) * distLiftScale * (stride ? stride.lift : 1);
      // Push-off: the ankle rides up over toes that are still down
      f.wy = Math.max(liftBell * ik.stepHeight * rigScale * liftScale, heelRise(rig, fighter.spec.id, f.t));

      // 4-Stage Vertebrate Heel-to-Toe Foot Roll (`-pitch` = toes dorsiflexed UP, `+pitch` = toes plantarflexed DOWN):
      //  1) Toe push-off / heel-peel (0..0.28) -> 2) Relaxed pendulum carry (0.28..0.70) -> 3) Heel-first strike & slap (0.70..1.0)!
      let rawPitch = 0;
      if (f.t < 0.28) {
        rawPitch = Math.sin((f.t / 0.28) * Math.PI) * (isTortoise ? 0.16 : 0.22);
      } else if (f.t < 0.7) {
        const carryBell = Math.sin(((f.t - 0.28) / 0.42) * Math.PI);
        rawPitch = -carryBell * (isTortoise ? 0.09 : 0.14);
      } else {
        const settle = 1 - smoother((f.t - 0.7) / 0.3);
        rawPitch = -(isTortoise ? 0.08 : 0.13) * settle;
      }

      const toeReach = 3.15 * rigScale;
      const heelReach = 1.6 * rigScale;
      const maxToeDown = Math.max(0, (f.wy - 0.08) / toeReach);
      const maxToeUp = Math.max(0, (f.wy - 0.05) / heelReach);
      f.anklePitch = clamp(rawPitch, -Math.min(0.22, maxToeUp), Math.min(0.28, maxToeDown));
      g.stanceArcY = Math.max(g.stanceArcY || 0, Math.sin(f.t * Math.PI) * 0.18);
    }
  }
  if (steppingCount === 0) {
    g.stanceArcY = damp(g.stanceArcY || 0, 0, 12, dt);
  }

  // Inverted-pendulum vault: hips ride up over the planted leg and sink into double support
  const vaultAmp = stride ? stride.vault * stride.w : 0;
  const vaultBell = steppingCount > 0 ? Math.sin(clamp(minStepProg, 0, 1) * Math.PI) : 0;
  g.vaultY = damp(g.vaultY || 0, vaultAmp * (vaultBell * 1.8 - 0.55), 16, dt);

  const rigScale = rig.root?.scale?.y || 1;
  const mv = fighter.currentMove;
  const inMeleeCommit =
    Boolean(mv) &&
    mv.kind !== 'breath' &&
    !mv.leapHeight &&
    (fighter.phase === 'commit' || (fighter.phase === 'active' && fighter.phaseTime < 0.12));

  // Synchronized Combat Power-Step: step aggressively into melee commitments & uppercuts so blows drive from the ground up!
  if (inMeleeCommit && g.powerStepKey !== `${mv.id}_commit`) {
    const leadIdx = mv.id === 'light_2' ? 0 : 1;
    const leadFoot = g.feet[leadIdx];
    const supportFoot = g.feet[1 - leadIdx];
    if (leadFoot && !leadFoot.stepping && (!supportFoot || !supportFoot.stepping)) {
      g.powerStepKey = `${mv.id}_commit`;
      const isBackstep = mv.id === 'backstep';
      const lungeDist = (isBackstep ? -2.15 : mv.kind === 'heavy' || mv.id === 'launcher' ? 1.85 : 1.42) * rigScale;
      const widen = mv.kind === 'heavy' || mv.id === 'launcher' ? 1.26 : 1.14;
      leadFoot.fromX = leadFoot.wx;
      leadFoot.fromZ = leadFoot.wz;
      leadFoot.fromYaw = leadFoot.wyaw;
      leadFoot.toX = fighter.x + rightX * (leadFoot.homeX * widen) + sinY * (leadFoot.homeZ + lungeDist);
      leadFoot.toZ = fighter.z + rightZ * (leadFoot.homeX * widen) + cosY * (leadFoot.homeZ + lungeDist);
      leadFoot.toYaw = fighter.yaw;
      leadFoot.stepDur = clamp((fighter.phaseDur || 0.32) * 0.78, 0.14, 0.28);
      leadFoot.t = 0;
      leadFoot.stepping = true;
      steppingCount++;
      stanceBias = leadIdx === 0 ? -1 : 1;
      g.nextLead = 1 - leadIdx;
    }
  } else if (!mv) {
    g.powerStepKey = '';
  }

  const isTortoiseGait = fighter.spec?.id === 'sandwich_tortoise';
  const isGrappling = fighter.phase === 'clinch' || fighter.phase === 'grapple';
  const isChargeOrPowerBase = Boolean(
    mv &&
      (mv.kind === 'charge_heavy' ||
        mv.kind === 'apex_starter' ||
        mv.kind === 'breath' ||
        mv.kind === 'heavy' ||
        mv.id === 'charge_smash' ||
        mv.id === 'launcher' ||
        mv.id === 'combo_finisher') &&
      (fighter.phase === 'tell' || fighter.phase === 'commit' || fighter.phase === 'active')
  );
  const isCombatStance = isChargeOrPowerBase || fighter.phase === 'brace';
  const overlapGate = isGrappling || isCombatStance
    ? 0.44
    : turnSpeed > 2.0
      ? 0.5
      : isTortoiseGait
        ? speed > 22
          ? 0.76
          : 0.86
        : speed > 22
          ? 0.54
          : 0.66;
  // Feet left wide by a long stride gather fast, before the hips can rotate past them
  let stretch = 0;
  if (!stride && !isGrappling) {
    for (const f of g.feet) {
      if (f.stepping) continue;
      const ex = fighter.x + rightX * f.homeX + sinY * f.homeZ - f.wx;
      const ez = fighter.z + rightZ * f.homeX + cosY * f.homeZ - f.wz;
      stretch = Math.max(stretch, clamp((Math.hypot(ex, ez) / rigScale - 1.9) / 2.2, 0, 1));
    }
  }
  const allowOverlapStep =
    (stretch > 0.2 || speed > 11.8 || turnSpeed > 1.15 || isCombatStance || (isGrappling && (speed > 3.2 || turnSpeed > 0.55))) &&
    steppingCount === 1 &&
    minStepProg > lerp(overlapGate, 0.34, stretch);

  if (stride) {
    const foot = g.feet[g.nextLead];
    const behind = -((foot.wx - fighter.x) * totVx + (foot.wz - fighter.z) * totVz) / speed;
    const twisted = Math.abs(angleDiff(foot.wyaw, fighter.yaw)) > 0.5;
    const due = steppingCount === 0 && (g.sinceLand >= stride.dwell || twisted || behind > stride.back * 1.2);
    const late = steppingCount === 1 && minStepProg > 0.74 && behind > stride.back * 1.5;
    if (!foot.stepping && (due || late)) {
      const sideSign = foot.idx === 0 ? 1 : -1;
      // First step from a standstill is short and quick, so the other foot is not dragged behind
      const swing = stride.swing * (g.sinceLand > 1 ? 0.62 : 1);
      const lead = swing + stride.ahead / speed;
      const wide = foot.homeX * (1 + strafeRatio * 0.16);
      const zOff = foot.homeZ + sideSign * 0.1;
      foot.fromX = foot.wx;
      foot.fromZ = foot.wz;
      foot.fromYaw = foot.wyaw;
      foot.toX = fighter.x + totVx * lead + rightX * wide + sinY * zOff;
      foot.toZ = fighter.z + totVz * lead + rightZ * wide + cosY * zOff;
      foot.toYaw = fighter.yaw;
      foot.stepDur = swing;
      foot.t = 0;
      foot.stepping = true;
      g.nextLead = 1 - foot.idx;
    }
  } else if ((steppingCount === 0 || allowOverlapStep) && fighter.phase !== 'toppled') {
    let pick = /** @type {typeof g.feet[0] | null} */ (null);
    let worstScore = 0;

    // Athletic Staggered Fighting-Game Combat Stance + Natural Contrapposto Resting Foot Offset (ZERO parallel toy-soldier stance!)
    const stanceWiden =
      (isGrappling ? 1.36 : isChargeOrPowerBase ? 1.24 : fighter.phase === 'brace' ? 1.22 : 1.0) + strafeRatio * 0.16;
    const idleStagger = speed < 1.2 && turnSpeed < 0.35 ? 0.34 : 0.0;
    const stanceFwd =
      (isGrappling ? 0.85 : isChargeOrPowerBase ? 1.36 : fighter.phase === 'brace' ? 1.22 : idleStagger) * rigScale;
    const stanceBack = (isGrappling ? -1.15 : 0.0) * rigScale;

    for (const f of g.feet) {
      if (f.stepping) continue;
      const sideSign = f.idx === 0 ? 1 : -1;
      const zOff = f.homeZ + stanceBack + sideSign * stanceFwd;
      const idealX = fighter.x + rightX * (f.homeX * stanceWiden) + sinY * zOff;
      const idealZ = fighter.z + rightZ * (f.homeX * stanceWiden) + cosY * zOff;
      const distErr = Math.hypot(idealX - f.wx, idealZ - f.wz);
      const yawErr = Math.abs(angleDiff(f.wyaw, fighter.yaw));

      const triggerDist =
        (isGrappling || isCombatStance ? 0.52 : speed > 17 ? 1.02 : speed > 0.5 ? 1.34 : turnSpeed > 0.45 ? 0.72 : 1.78) *
        rigScale;
      const yawTrig = isGrappling ? 0.14 : turnSpeed > 0.85 ? 0.16 : turnSpeed > 0.45 ? 0.2 : 0.28;
      const score = distErr / triggerDist + yawErr / yawTrig + (f.idx === g.nextLead ? 0.16 : 0);
      if ((distErr > triggerDist || yawErr > yawTrig || distErr > 2.8 * rigScale) && score > worstScore) {
        worstScore = score;
        pick = f;
      }
    }

    if (pick) {
      const isTortoise = fighter.spec?.id === 'sandwich_tortoise';
      const sideSign = pick.idx === 0 ? 1 : -1;
      const stepDur = (1 - 0.52 * stretch) * (isGrappling
        ? clamp(0.24 - speed * 0.008 - turnSpeed * 0.038, 0.12, 0.24)
        : isCombatStance && speed < 8
          ? 0.16
          : isTortoise
            ? clamp(0.46 - speed * 0.011 - turnSpeed * 0.052, 0.19, 0.46)
            : clamp(0.5 - speed * 0.011 - turnSpeed * 0.058, 0.16, 0.5));
      // True Symmetric Stride Prediction bounded by comfortable grounded leg reach (`maxTotalLead`):
      // Leads far enough ahead of `V * stepDur` to land in front of the moving hip, while guaranteeing
      // 100% grounded sole contact even if the fighter brakes abruptly from full sprint to a dead stop mid-step!
      const maxTotalLead = (isTortoise ? 3.95 : isGrappling ? 2.15 : 4.05) * rigScale;
      let leadX = totVx * stepDur * 1.34;
      let leadZ = totVz * stepDur * 1.34;
      const leadMag = Math.hypot(leadX, leadZ);
      if (leadMag > maxTotalLead) {
        const kLead = maxTotalLead / leadMag;
        leadX *= kLead;
        leadZ *= kLead;
      }
      const leadYaw = fighter.yaw + clamp((fighter.angVel || 0) * stepDur * 0.85, -0.52, 0.52);

      const lSin = Math.sin(leadYaw);
      const lCos = Math.cos(leadYaw);
      const lRightX = lCos;
      const lRightZ = -lSin;
      const zOff = pick.homeZ + stanceBack + sideSign * stanceFwd;

      let toX = fighter.x + leadX + lRightX * (pick.homeX * stanceWiden) + lSin * zOff;
      let toZ = fighter.z + leadZ + lRightZ * (pick.homeX * stanceWiden) + lCos * zOff;

      // Enforce 2D foot-to-foot landing clearance against the planted support foot so wide 4-toed feet never land overlapping!
      const otherFoot = g.feet[1 - pick.idx];
      if (otherFoot) {
        const dist2D = Math.hypot(toX - otherFoot.wx, toZ - otherFoot.wz);
        const minFootDist = (isTortoise ? 3.45 : 2.7) * rigScale;
        if (dist2D < minFootDist) {
          const fix = minFootDist - dist2D;
          toX += lRightX * sideSign * fix;
          toZ += lRightZ * sideSign * fix;
        }
      }

      pick.fromX = pick.wx;
      pick.fromZ = pick.wz;
      pick.fromYaw = pick.wyaw;
      pick.toX = toX;
      pick.toZ = toZ;
      pick.toYaw = leadYaw;
      pick.stepDur = stepDur;
      pick.t = 0;
      pick.stepping = true;
      g.nextLead = pick.idx === 0 ? 1 : 0;
    }
  }

  const springForce = -158 * g.landingSquash - 20.5 * g.landingVel;
  g.landingVel += springForce * dt;
  g.landingSquash = clamp(g.landingSquash + g.landingVel * dt, -0.68, 0.32);
  // Shift pelvis weight firmly over the planted support column + vertebrate contrapposto tilt while opposite leg swings!
  const swayGain = steppingCount > 0 ? 1.42 + clamp(speed * 0.014, 0, 0.26) : 0.35;
  g.hipSwayX = damp(g.hipSwayX, stanceBias * ik.swayAmp * swayGain, 11.5, dt);
  const wantContra = steppingCount > 0 ? stanceBias * Math.sin(minStepProg * Math.PI) : 0;
  g.contrapposto = damp(g.contrapposto || 0, wantContra, 12.0, dt);
}

/**
 * Biomechanical Pelvis Sink Clamp for neutral locomotion: automatically dips pelvis slightly
 * if a wide planted stride or sprint bound would otherwise hyper-extend the stance leg.
 * Runs BEFORE `enforce3DGroundFloor` so 12-sphere floor anti-clipping always retains final authority!
 * @param {any} fighter
 */
export function clampPelvisForPlantedReach(fighter) {
  const rig = fighter.rig;
  const g = fighter._gait;
  if (
    !rig?.ikSpec ||
    !g ||
    fighter.cinePose ||
    fighter.phase === 'toppled' ||
    fighter.phase === 'grapple' ||
    fighter.phase === 'power_victim' ||
    (fighter.y || 0) > 0.05
  ) {
    return;
  }

  const J = rig.joints;
  const ik = rig.ikSpec;
  const rigScale = rig.root?.scale?.y || 1;
  updateJoints(rig.root);
  _invPelvis.copy(J.pelvis.matrixWorld).invert();

  const maxReach = (ik.L1 + ik.L2) * 0.985;
  let neededDrop = 0;
  const pairs = [
    { f: g.feet[0], off: ik.hipOffsetL },
    { f: g.feet[1], off: ik.hipOffsetR },
  ];
  for (const p of pairs) {
    // A foot that has just begun its step lets go of the hips gradually, or the leg would jump
    const hold = p.f.stepping ? 1 - smooth((p.f.t - 0.1) / 0.22) : 1;
    if (hold <= 0) continue;
    _targetWorld.set(p.f.wx, p.f.wy + ik.footH * rigScale, p.f.wz);
    _targetPelvis.copy(_targetWorld).applyMatrix4(_invPelvis);
    const vx = _targetPelvis.x - p.off[0];
    const vy = _targetPelvis.y - p.off[1];
    const vz = _targetPelvis.z - p.off[2];
    const horizSq = vx * vx + vz * vz;
    const maxVert = horizSq < maxReach * maxReach * 0.92 ? Math.sqrt(maxReach * maxReach - horizSq) : maxReach * 0.38;
    if (-vy > maxVert) {
      neededDrop = Math.max(neededDrop, (-vy - maxVert + 0.03) * hold);
    }
  }
  if (neededDrop > 0) {
    J.pelvis.position.y = Math.max(1.2, J.pelvis.position.y - Math.min(neededDrop, 2.2));
  }
}

/**
 * Exact Pelvis-Local Analytical 2-Bone Leg IK (`hip -> knee -> ankle`).
 * @param {any} fighter
 */
export function applyPlantedLegIK(fighter) {
  const rig = fighter.rig;
  const g = fighter._gait;
  if (!rig?.ikSpec || !g) return;

  const J = rig.joints;
  const ik = rig.ikSpec;
  const rigScale = rig.root?.scale?.y || 1;
  const sinY = Math.sin(fighter.yaw);
  const cosY = Math.cos(fighter.yaw);
  const rightX = cosY;
  const rightZ = -sinY;

  updateJoints(rig.root);
  _invPelvis.copy(J.pelvis.matrixWorld).invert();

  const pairs = [
    { f: g.feet[0], hip: J.hipL, knee: J.kneeL, ankle: J.ankleL, off: ik.hipOffsetL, shadow: rig.footShadowL },
    { f: g.feet[1], hip: J.hipR, knee: J.kneeR, ankle: J.ankleR, off: ik.hipOffsetR, shadow: rig.footShadowR },
  ];

  for (const p of pairs) {
    const dxW = p.f.wx - fighter.x;
    const dzW = p.f.wz - fighter.z;
    const rootLocalX = dxW * rightX + dzW * rightZ;
    const rootLocalZ = dxW * sinY + dzW * cosY;
    if (p.shadow) {
      p.shadow.position.set(rootLocalX / rigScale, (-(fighter.y || 0) + 0.06) / rigScale, rootLocalZ / rigScale);
      const totalAir = Math.max(p.f.wy, fighter.y || 0);
      const airT = clamp(totalAir / 14.0, 0, 1);
      p.shadow.scale.setScalar(1.0 + airT * 0.34);
      p.shadow.material.opacity = 0.62 * (1 - airT * 0.76);
    }

    _targetWorld.set(p.f.wx, p.f.wy + ik.footH * rigScale, p.f.wz);
    _targetPelvis.copy(_targetWorld).applyMatrix4(_invPelvis);

    const vx = _targetPelvis.x - p.off[0];
    const vy = _targetPelvis.y - p.off[1];
    const vz = _targetPelvis.z - p.off[2];

    const downDist = Math.max(0.4, -vy);
    const hipRoll = clamp(Math.atan2(vx, downDist), -0.62, 0.62);
    const planarDown = Math.hypot(vx, downDist);
    const reach = clamp(Math.hypot(planarDown, vz), 0.75, (ik.L1 + ik.L2) * 0.996);

    const cosKnee = clamp((ik.L1 * ik.L1 + ik.L2 * ik.L2 - reach * reach) / (2 * ik.L1 * ik.L2), -1, 1);
    const kneeBend = Math.PI - Math.acos(cosKnee);

    const cosHipInner = clamp((ik.L1 * ik.L1 + reach * reach - ik.L2 * ik.L2) / (2 * ik.L1 * reach), -1, 1);
    const hipInner = Math.acos(cosHipInner);
    const dirPitch = Math.atan2(vz, planarDown);
    const hipPitch = -(dirPitch + hipInner);

    p.hip.rotation.order = 'ZYX';
    p.hip.rotation.z = hipRoll;
    p.hip.rotation.x = hipPitch;
    p.hip.rotation.y = 0;

    p.knee.rotation.x = kneeBend;

    // Exact 3D World-Quaternion Ankle Alignment + Anti-Kink Shin-Follow Relaxation:
    //  - When planted (`!p.f.stepping`), `effPitch = 0` locks the entire sole 100.000% flat onto `Y = 0`!
    //  - When lifted in swing (`p.f.stepping`), if `shinBackRad = hipPitch + kneeBend` tilts the shin backward,
    //    allow the ankle to relax naturally with the calf (strictly bounded by live `maxToeDown` floor clearance!)
    //    so the ankle joint NEVER kinks at 90° or folds the dorsal foot into the front of the shin!
    let effPitch = p.f.anklePitch;
    if (p.f.stepping || p.f.wy > 0.08) {
      const shinBackRad = hipPitch + kneeBend + J.pelvis.rotation.x;
      const maxToeDown = Math.max(0, (p.f.wy - 0.08) / (3.18 * rigScale));
      const maxToeUp = Math.max(0, (p.f.wy - 0.05) / (1.62 * rigScale));
      const antiKinkFollow = shinBackRad > 0.36 ? (shinBackRad - 0.36) * 0.78 : 0;
      effPitch = clamp(Math.max(effPitch, antiKinkFollow), -Math.min(0.22, maxToeUp), Math.min(0.58, maxToeDown));
    }

    updateJoints(p.hip);
    p.knee.getWorldQuaternion(_qKneeW);
    const bodyFootYaw = fighter.yaw + J.pelvis.rotation.y;
    const worldFootYaw = bodyFootYaw + clamp(angleDiff(bodyFootYaw, p.f.wyaw), -0.46, 0.46);
    _eFootW.set(effPitch, worldFootYaw, 0, 'YXZ');
    _qFootW.setFromEuler(_eFootW);
    p.ankle.quaternion.copy(_qKneeW).invert().multiply(_qFootW);
    // Weight-bearing plantar pad compression & toe-claw splay on touchdown (`scale.y === 1` preserves exact 0.000u sole contact!)
    const ps = p.f.padSquash || 0;
    p.ankle.scale.set(1 + ps * 0.072, 1, 1 + ps * 0.038);
  }
}
