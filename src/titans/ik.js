// @ts-check
/**
 * High-Speed World-Space Planted-Foot Kaiju Gait & Exact Pelvis-Frame Analytical 2-Bone Leg IK (`src/titans/ik.js`).
 *  - Zero world-space foot slide (`0.000` slip while `stepping === false`) across both normal strides and high-speed charges.
 *  - Dynamic velocity-scaled step cadence (`0.14s..0.44s`) & predictive lead placement so legs keep up with 15–30 u/s traversal
 *    without ever over-stretching beyond anatomical `L1 + L2` reach.
 *  - Clean airborne tuck transition during Vaulting Quake-Leaps and Surge Dashes.
 */
import * as THREE from 'three';
import { angleDiff, clamp, damp, lerp } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';

const _invPelvis = new THREE.Matrix4();
const _targetWorld = new THREE.Vector3();
const _targetPelvis = new THREE.Vector3();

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

  const makeFoot = (/** @type {[number,number,number]} */ home, /** @type {0|1} */ idx) => ({
    idx,
    homeX: home[0] * rigScale,
    homeZ: home[2] * rigScale,
    wx: fighter.x + rightX * home[0] * rigScale + sinY * home[2] * rigScale,
    wy: 0,
    wz: fighter.z + rightZ * home[0] * rigScale + cosY * home[2] * rigScale,
    wyaw: fighter.yaw,
    fromX: 0,
    fromZ: 0,
    fromYaw: fighter.yaw,
    toX: 0,
    toZ: 0,
    toYaw: fighter.yaw,
    stepping: false,
    t: 1,
    stepDur: 0.36,
    anklePitch: 0,
  });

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

  for (const f of g.feet) {
    f.wx = fighter.x + rightX * f.homeX + sinY * f.homeZ;
    f.wy = 0;
    f.wz = fighter.z + rightZ * f.homeX + cosY * f.homeZ;
    f.wyaw = fighter.yaw;
    f.stepping = false;
    f.t = 1;
    f.anklePitch = 0;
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
  g.accelFwd = damp(g.accelFwd || 0, clamp((rawFwdVel - (g.fwdVel || 0)) * safeInvDt, -85, 85), 11, dt);
  g.accelLat = damp(g.accelLat || 0, clamp((rawLatVel - (g.strafeVel || 0)) * safeInvDt, -85, 85), 11, dt);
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
    const tuckLift = (fighter.y || 0) > 0.75 ? Math.min(2.4, (fighter.y || 0) * 0.32) : 0.85;
    for (const f of g.feet) {
      const sideSign = f.idx === 0 ? 1 : -1;
      const kick = isHoisted ? Math.sin((fighter.animTime || 0) * 21 + f.idx * Math.PI) * 1.45 : 0;
      const hx = fighter.x + rightX * (f.homeX * (isHoisted ? 1.18 : 1)) + sinY * (f.homeZ - sideSign * 0.45 + kick);
      const hz = fighter.z + rightZ * (f.homeX * (isHoisted ? 1.18 : 1)) + cosY * (f.homeZ - sideSign * 0.45 + kick);
      f.wx = damp(f.wx, hx, 20, dt);
      f.wz = damp(f.wz, hz, 20, dt);
      f.wy = Math.max(
        0,
        (fighter.y || 0) - tuckLift * 0.35 + (fighter.phase === 'heave' ? 0.55 : 0) + Math.max(0, kick) * 0.55
      );
      f.wyaw = fighter.yaw;
      f.anklePitch = isHoisted ? kick * 0.32 : -0.28;
      f.stepping = false;
    }
    return;
  }

  let steppingCount = 0;
  let minStepProg = 1;
  let stanceBias = 0;

  for (const f of g.feet) {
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

      const isGrappling = fighter.phase === 'clinch' || fighter.phase === 'grapple';
      const weight = clamp(
        0.58 +
          (speed / Math.max(12, fighter.spec.chargeSpeed)) * 0.75 +
          momentum * 0.32 +
          (isGrappling ? 0.36 : 0),
        0.58,
        1.6
      );
      g.landingVel -= 11.2 * weight;
      if (onFootstep) onFootstep(f.wx, f.wz, weight);
    } else {
      const hProg = smoother(f.t);
      f.wx = lerp(f.fromX, f.toX, hProg);
      f.wz = lerp(f.fromZ, f.toZ, hProg);
      f.wyaw = f.fromYaw + angleDiff(f.fromYaw, f.toYaw) * hProg;

      const rigScale = rig.root?.scale?.y || 1;
      // Asymmetric 190,000-ton gravity stomp curve: deliberate muscular lift (0..0.58) -> accelerating gravity drop (0.58..1.0)!
      const liftBell =
        f.t < 0.58
          ? Math.sin((f.t / 0.58) * Math.PI * 0.5)
          : Math.max(0, 1 - Math.pow((f.t - 0.58) / 0.42, 2.05));
      f.wy = liftBell * ik.stepHeight * rigScale * clamp(0.76 + speed * 0.032 + momentum * 0.24 + strafeRatio * 0.14, 0.76, 1.48);
      // Authentic 3-stage Kaiju foot articulation: plantar toe push-off -> dorsiflexed mid-swing -> heel-strike touchdown roll!
      if (f.t < 0.28) {
        f.anklePitch = -Math.sin((f.t / 0.28) * Math.PI) * 0.32;
      } else if (f.t < 0.72) {
        f.anklePitch = Math.sin(((f.t - 0.28) / 0.44) * Math.PI) * 0.24;
      } else {
        f.anklePitch = Math.sin(((1 - f.t) / 0.28) * Math.PI * 0.5) * 0.42;
      }
      g.stanceArcY = Math.max(g.stanceArcY || 0, Math.sin(f.t * Math.PI) * 0.12);
    }
  }
  if (steppingCount === 0) {
    g.stanceArcY = damp(g.stanceArcY || 0, 0, 12, dt);
  }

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

  const isGrappling = fighter.phase === 'clinch' || fighter.phase === 'grapple';
  const allowOverlapStep =
    (speed > 11.8 || turnSpeed > 1.35 || (isGrappling && (speed > 3.2 || turnSpeed > 0.55))) &&
    steppingCount === 1 &&
    minStepProg > 0.44;

  if ((steppingCount === 0 || allowOverlapStep) && fighter.phase !== 'toppled') {
    let pick = /** @type {typeof g.feet[0] | null} */ (null);
    let worstScore = 0;

    const isHeavyBase = Boolean(mv && (mv.kind === 'heavy' || mv.id === 'launcher' || mv.id === 'combo_finisher'));
    const stanceWiden = (isGrappling ? 1.36 : fighter.phase === 'brace' ? 1.22 : isHeavyBase ? 1.18 : 1.0) + strafeRatio * 0.16;
    const stanceFwd = (isGrappling ? 0.85 : fighter.phase === 'brace' ? 0.95 : isHeavyBase ? 0.55 : 0.0) * rigScale;
    const stanceBack = (isGrappling ? -1.15 : 0.0) * rigScale;

    for (const f of g.feet) {
      if (f.stepping) continue;
      const sideSign = f.idx === 0 ? 1 : -1;
      const zOff = f.homeZ + stanceBack + sideSign * stanceFwd;
      const idealX = fighter.x + rightX * (f.homeX * stanceWiden) + sinY * zOff;
      const idealZ = fighter.z + rightZ * (f.homeX * stanceWiden) + cosY * zOff;
      const distErr = Math.hypot(idealX - f.wx, idealZ - f.wz);
      const yawErr = Math.abs(angleDiff(f.wyaw, fighter.yaw));

      const triggerDist = (isGrappling ? 0.54 : speed > 16 ? 0.94 : speed > 0.5 ? 1.08 : turnSpeed > 0.55 ? 0.92 : 1.72) * rigScale;
      const yawTrig = isGrappling ? 0.14 : turnSpeed > 0.65 ? 0.21 : 0.29;
      const score = distErr / triggerDist + yawErr / yawTrig + (f.idx === g.nextLead ? 0.16 : 0);
      if ((distErr > triggerDist || yawErr > yawTrig || distErr > 2.6 * rigScale) && score > worstScore) {
        worstScore = score;
        pick = f;
      }
    }

    if (pick) {
      const sideSign = pick.idx === 0 ? 1 : -1;
      const stepDur = isGrappling
        ? clamp(0.24 - speed * 0.008 - turnSpeed * 0.035, 0.12, 0.24)
        : clamp(0.42 - speed * 0.0095 - turnSpeed * 0.032, 0.14, 0.44);
      const maxLead = (speed > 20 ? 2.35 : isGrappling ? 1.85 : 1.68) * rigScale;
      const leadTime = stepDur * 0.48;
      const leadX = clamp(totVx * leadTime, -maxLead, maxLead);
      const leadZ = clamp(totVz * leadTime, -maxLead, maxLead);
      const leadYaw = fighter.yaw + clamp((fighter.angVel || 0) * stepDur * 0.45, -0.45, 0.45);

      const lSin = Math.sin(leadYaw);
      const lCos = Math.cos(leadYaw);
      const lRightX = lCos;
      const lRightZ = -lSin;
      const zOff = pick.homeZ + stanceBack + sideSign * stanceFwd;

      pick.fromX = pick.wx;
      pick.fromZ = pick.wz;
      pick.fromYaw = pick.wyaw;
      pick.toX = fighter.x + leadX + lRightX * (pick.homeX * stanceWiden) + lSin * zOff;
      pick.toZ = fighter.z + leadZ + lRightZ * (pick.homeX * stanceWiden) + lCos * zOff;
      pick.toYaw = leadYaw;
      pick.stepDur = stepDur;
      pick.t = 0;
      pick.stepping = true;
      g.nextLead = pick.idx === 0 ? 1 : 0;
    }
  }

  const springForce = -84 * g.landingSquash - 12.0 * g.landingVel;
  g.landingVel += springForce * dt;
  g.landingSquash = clamp(g.landingSquash + g.landingVel * dt, -1.45, 0.45);
  // Shift pelvis weight firmly over the planted support column + vertebrate contrapposto tilt while opposite leg swings!
  const swayGain = steppingCount > 0 ? 1.22 + clamp(speed * 0.012, 0, 0.22) : 0.35;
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
  rig.root.updateMatrixWorld(true);
  _invPelvis.copy(J.pelvis.matrixWorld).invert();

  const maxReach = (ik.L1 + ik.L2) * 0.985;
  let neededDrop = 0;
  const pairs = [
    { f: g.feet[0], off: ik.hipOffsetL },
    { f: g.feet[1], off: ik.hipOffsetR },
  ];
  for (const p of pairs) {
    if (p.f.stepping) continue;
    _targetWorld.set(p.f.wx, p.f.wy + ik.footH * rigScale, p.f.wz);
    _targetPelvis.copy(_targetWorld).applyMatrix4(_invPelvis);
    const vx = _targetPelvis.x - p.off[0];
    const vy = _targetPelvis.y - p.off[1];
    const vz = _targetPelvis.z - p.off[2];
    const horizSq = vx * vx + vz * vz;
    const maxVert = horizSq < maxReach * maxReach * 0.92 ? Math.sqrt(maxReach * maxReach - horizSq) : maxReach * 0.38;
    if (-vy > maxVert) {
      neededDrop = Math.max(neededDrop, -vy - maxVert + 0.03);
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

  rig.root.updateMatrixWorld(true);
  _invPelvis.copy(J.pelvis.matrixWorld).invert();

  const pelvisPitch = J.pelvis.rotation.x;
  const pelvisRoll = J.pelvis.rotation.z;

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
      const airFade = clamp(1 - totalAir / 16.0, 0.25, 1);
      p.shadow.scale.setScalar(airFade);
      p.shadow.material.opacity = 0.4 * airFade;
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
    p.hip.rotation.y = clamp(angleDiff(fighter.yaw, p.f.wyaw), -0.5, 0.5);

    p.knee.rotation.x = kneeBend;

    p.ankle.rotation.order = 'YXZ';
    p.ankle.rotation.x = -(hipPitch + kneeBend + pelvisPitch) + p.f.anklePitch;
    p.ankle.rotation.z = -(hipRoll + pelvisRoll);
  }
}
