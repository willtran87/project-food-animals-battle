// @ts-check
/** Full-Body Kaiju Actuation, Species Biomechanics, Pose Cross-Fading & IK (`src/titans/anim.js`). */
import { angleDiff, clamp, damp } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { applyCoupledArmIK } from './arm-ik.js';
import { applyReactionOrCombatPose } from './combat-poses.js';
import { applySpeciesLocomotionAndIdles, blendPoseTransition } from './locomotion-poses.js';
import {
  applyContactLeanAndHitFold,
  applyCoupledGrapplePose,
  applyFullCinePose,
  ensureActuationState,
  springJoint,
  updateSecondarySprings,
} from './grapple-anim.js';
import { applyPlantedLegIK, clampPelvisForPlantedReach, snapGaitFeet, stepPlantedGait } from './ik.js';
import { clampFusedCarapaceTwist, enforce3DGroundFloor } from './volumes.js';
import { updateBasiliskHydraHeads } from './basilisk-actuation.js';
import { updateMantisActuation } from './mantis-actuation.js';
import { updateTitanOrgansAndMuscles } from './organ-anim.js';
import { applyDefeatMaterialState, applyDefeatPose } from './defeat.js';

/**
 * @param {any} fighter
 * @param {number} dt
 * @param {((x:number, z:number, heavy:number) => void) | null} onFootstep
 * @param {boolean} [inHitstop=false]
 */
export function updateTitanAnimation(fighter, dt, onFootstep, inHitstop = false) {
  const rig = fighter.rig;
  if (!rig) return;
  const J = rig.joints;
  const isTortoise = fighter.spec.id === 'sandwich_tortoise';
  const act = ensureActuationState(fighter);
  const safeDt = Math.min(0.05, Math.max(0.0005, dt));

  const curY = fighter.y || 0;
  rig.root.position.set(fighter.x, curY, fighter.z);
  rig.root.rotation.y = fighter.yaw;

  if (act.prevY > 0.6 && curY <= 0.05) {
    act.squashY = 0.74;
    act.flinchVp += 3.9;
    snapGaitFeet(fighter);
  }
  act.prevY = curY;

  if (act.prevPhase === 'power_victim' && fighter.phase !== 'power_victim') {
    snapGaitFeet(fighter);
  }
  act.prevPhase = fighter.phase;

  if (fighter._flinchImpulse) {
    act.flinchVp += fighter._flinchImpulse.pitch;
    act.flinchVr += fighter._flinchImpulse.roll;
    act.flinchVy += fighter._flinchImpulse.yaw;
    fighter._flinchImpulse = null;
  }

  {
    const k = 96;
    const d = 10.2;
    act.flinchVp += (-k * act.flinchP - d * act.flinchVp) * safeDt;
    act.flinchVr += (-k * act.flinchR - d * act.flinchVr) * safeDt;
    act.flinchVy += (-k * act.flinchY - d * act.flinchVy) * safeDt;
    act.flinchP = clamp(act.flinchP + act.flinchVp * safeDt, -0.54, 0.64);
    act.flinchR = clamp(act.flinchR + act.flinchVr * safeDt, -0.54, 0.54);
    act.flinchY = clamp(act.flinchY + act.flinchVy * safeDt, -0.58, 0.58);
  }

  const speed = Math.hypot(fighter.vx || 0, fighter.vz || 0);
  const knockSpeed = Math.hypot(fighter.knockVx || 0, fighter.knockVz || 0);
  const momentum = fighter.momentum || 0;
  const sprintBlend = smoother(clamp((speed - 12.8) / 5.5, 0, 1));

  const boilRatio = clamp(fighter.boil / 100, 0, 1);
  const woundRatio = clamp(1 - fighter.hp / fighter.spec.maxHp, 0, 1);
  if (!fighter.isAlive) {
    applyDefeatMaterialState(fighter);
  } else if (rig.mat?.userData) {
    const commitGlow =
      fighter.phase === 'commit' && fighter.currentMove
        ? clamp(fighter.phaseTime / Math.max(0.05, fighter.phaseDur), 0, 1) * 0.65
        : fighter.phase === 'tell' && fighter.currentMove
          ? clamp(fighter.phaseTime / Math.max(0.05, fighter.phaseDur), 0, 1) * 0.25
          : 0;
    const parryPulse = fighter.parryFlashTimer > 0 ? 0.55 : fighter.wakeupArmorTimer > 0 ? 0.62 : 0;
    const breathBoost =
      fighter.currentMove?.kind === 'breath' && (fighter.phase === 'tell' || fighter.phase === 'commit' || fighter.phase === 'active')
        ? 1.48
        : sprintBlend * 0.4 + momentum * 0.35 + commitGlow + parryPulse;
    rig.mat.userData.boil.value = clamp(boilRatio * 0.8 + breathBoost, 0, 2.35);
    rig.mat.userData.wound.value = woundRatio * 0.85;
  }

  if (fighter.isAlive && rig.deckGlows) {
    const isBreath =
      fighter.currentMove?.kind === 'breath' ||
      fighter.currentMove?.kind === 'apex_starter' ||
      fighter.currentMove?.id === 'charge_smash';
    let chargeStage = 0;
    if (isBreath) {
      if (fighter.phase === 'tell') chargeStage = clamp((fighter.phaseTime / Math.max(0.1, fighter.phaseDur)) * 2, 0, 2);
      else if (fighter.phase === 'commit') chargeStage = 2 + clamp(fighter.phaseTime / Math.max(0.1, fighter.phaseDur), 0, 1);
      else if (fighter.phase === 'active') chargeStage = 3.2;
    } else if (boilRatio >= 0.99 || fighter.parryFlashTimer > 0) {
      chargeStage = 3.0;
    } else if (momentum > 0.35 || sprintBlend > 0.5 || fighter.phase === 'heave') {
      chargeStage = 1.2 + momentum * 1.9;
    }
    for (let i = 0; i < rig.deckGlows.length; i++) {
      const g = rig.deckGlows[i];
      if (g && g.parent) g.parent.visible = chargeStage > i + 0.25;
    }
  }

  // Keep eyes, organs, muscles, secondary springs & Hydra/Mantis limbs alive throughout cinematic Power Moves!
  if (fighter.cinePose) {
    act._wasCine = true;
    updateBasiliskHydraHeads(fighter, safeDt, inHitstop);
    updateMantisActuation(fighter, safeDt, inHitstop);
    applyFullCinePose(fighter, J, isTortoise, safeDt);
    updateSecondarySprings(fighter, act, safeDt);
    updateTitanOrgansAndMuscles(fighter, safeDt, inHitstop);
    return;
  }
  if (act._wasCine) {
    act._wasCine = false;
    for (const k of Object.keys(act.jVel)) act.jVel[k] = 0;
  }

  if (!inHitstop) {
    fighter.animTime += safeDt;
    stepPlantedGait(fighter, safeDt, (fx, fz, weight) => {
      act.flinchVp += 1.18 * weight;
      if (onFootstep) onFootstep(fx, fz, weight);
    });
  } else if (!fighter._gait) {
    snapGaitFeet(fighter);
  }

  const gait = fighter._gait;
  const hipBaseY = rig.ikSpec?.hipY ?? 7.15;

  const exertion = clamp(1 - fighter.stamina / fighter.spec.maxStamina, 0, 1) * 0.85 + boilRatio * 0.45 + momentum * 0.4;
  act.breathPhase += (1.85 + exertion * 2.3 + speed * 0.08) * safeDt;
  const breath = Math.sin(act.breathPhase);
  const breathDeep = (0.13 + exertion * 0.17) * breath;

  let gazeYaw = 0;
  let gazePitch = 0;
  if (typeof fighter.rivalX === 'number' && typeof fighter.rivalZ === 'number') {
    const rdx = fighter.rivalX - fighter.x;
    const rdz = fighter.rivalZ - fighter.z;
    const rDist = Math.hypot(rdx, rdz);
    if (rDist > 1) {
      gazeYaw = clamp(angleDiff(fighter.yaw, Math.atan2(rdx, rdz)), -0.68, 0.68);
      gazePitch = clamp((13.5 - (fighter.rivalY ?? 13.5)) / Math.max(10, rDist), -0.35, 0.35);
    }
  }

  const wantBank = clamp(-(fighter.angVel || 0) * (0.095 + speed * 0.0135), -0.38, 0.38);
  act.bankRoll = damp(act.bankRoll, wantBank, 11, safeDt);

  const strideDiffZ = gait
    ? ((gait.feet[0].wz - gait.feet[1].wz) * Math.cos(fighter.yaw) + (gait.feet[0].wx - gait.feet[1].wx) * Math.sin(fighter.yaw)) * 0.085
    : 0;
  const prowl = Math.sin(fighter.animTime * 2.35 + fighter.slot * 1.9);
  const idleFactor = clamp(1 - speed * 0.08, 0.25, 1.0);
  const athleticCrouch = clamp(speed * 0.038 + momentum * 0.35, 0, 1.15);

  const tailWaveBase = fighter.animTime * (2.2 + speed * 0.15);
  /** @type {number[]} */
  const tailYaws = [0, 0, 0, 0, 0];
  /** @type {number[]} */
  const tailPitches = [0.05, 0.03, 0.01, -0.02, -0.03];
  for (let i = 0; i < 5; i++) {
    const lag = i * 0.56;
    const amp = (0.16 + i * 0.068) * (1 + sprintBlend * 0.55);
    tailYaws[i] = Math.sin(tailWaveBase - lag) * amp - clamp((fighter.angVel || 0) * (0.16 + i * 0.055), -0.55, 0.55);
  }

  const contra = gait ? gait.contrapposto || 0 : 0;
  const armPump = 2.45 + momentum * 0.85;
  const P = {
    pelvisX: (gait ? gait.hipSwayX : 0) + prowl * 0.28 * idleFactor,
    pelvisY: hipBaseY + (gait ? gait.landingSquash : 0) + breathDeep * 0.62 - athleticCrouch - Math.abs(prowl) * 0.14 * idleFactor,
    pelvisZ: sprintBlend * 0.42 + momentum * 0.28,
    pelvisPitch: 0.04 + sprintBlend * 0.14 + momentum * 0.1,
    pelvisYaw: strideDiffZ * 0.42,
    pelvisRoll: (gait ? -gait.hipSwayX * 0.13 : 0) + contra * 0.11 + act.bankRoll * 0.48 - prowl * 0.05 * idleFactor,
    wantSquashY: 1.0,
    spinePitch: (isTortoise ? 0.07 : 0.09) + sprintBlend * 0.24 + momentum * 0.18,
    spineYaw: -strideDiffZ * 0.88 + prowl * 0.12 * idleFactor,
    spineRoll: (gait ? gait.hipSwayX * 0.08 : 0) - contra * 0.06 + act.bankRoll * 0.58 + prowl * 0.06 * idleFactor,
    torsoPitch: (isTortoise ? 0.09 : 0.14) - breathDeep * 0.45 + sprintBlend * 0.32 + momentum * 0.22,
    torsoYaw: -strideDiffZ * 1.68 + prowl * 0.2 * idleFactor,
    torsoRoll: -contra * 0.09,
    neck1Pitch: 0.04 + breathDeep * 0.3 - sprintBlend * 0.18 - momentum * 0.14,
    neck1Yaw: gazeYaw * 0.48 + strideDiffZ * 0.38 - prowl * 0.1 * idleFactor,
    neck2Pitch: 0.02 + gazePitch * 0.45 - sprintBlend * 0.15 - momentum * 0.12,
    neck2Yaw: gazeYaw * 0.58 + strideDiffZ * 0.24,
    headPitch: -0.05 + gazePitch * 0.55 - sprintBlend * 0.14 + Math.cos(fighter.animTime * 3.1) * 0.06 * idleFactor,
    headYaw: clamp((fighter.angVel || 0) * 0.18, -0.32, 0.32) + prowl * 0.12 * idleFactor,
    headRoll: contra * 0.05,
    browPitch: 0.08 + sprintBlend * 0.2 + momentum * 0.18,
    jawOpen: 0.1 + Math.max(0, breath) * (0.09 + exertion * 0.11) + sprintBlend * 0.26 + momentum * 0.22,
    clavLYaw: strideDiffZ * 0.32,
    clavRYaw: strideDiffZ * 0.32,
    armLPitch: strideDiffZ * armPump - 0.28 + prowl * 0.16 * idleFactor,
    armRPitch: -strideDiffZ * armPump - 0.28 - prowl * 0.16 * idleFactor,
    armLRoll: isTortoise ? 0.25 : 0.22,
    armRRoll: isTortoise ? -0.25 : -0.22,
    foreLPitch: isTortoise ? -0.45 : -0.52,
    foreRPitch: isTortoise ? -0.45 : -0.52,
    handLPitch: 0.12,
    handRPitch: 0.12,
    clawLCurl: isTortoise ? 0.1 : 0.24,
    clawRCurl: isTortoise ? 0.1 : 0.24,
    tailYaws,
    tailPitches,
  };

  applySpeciesLocomotionAndIdles(
    fighter,
    gait,
    { speed, sprintBlend, momentum, boilRatio, woundRatio, idleFactor, prowl, strideDiffZ },
    P
  );

  const pNorm = fighter.phaseDur > 0.001 ? clamp(fighter.phaseTime / fighter.phaseDur, 0, 1) : 0;

  if (!fighter.isAlive) {
    applyDefeatPose(fighter, isTortoise, P);
  } else if (fighter.phase === 'clinch' || fighter.phase === 'grapple') {
    applyCoupledGrapplePose(fighter, isTortoise, P);
  } else {
    applyReactionOrCombatPose(fighter, { curY, knockSpeed, pNorm }, P);
  }

  // Smooth C1 pose-to-pose transition blending across combo links, feints, and cancel windows
  if (fighter.isAlive && !inHitstop) {
    blendPoseTransition(act, fighter, P, safeDt);
  }

  // Contact lean, braking skid, sticky plow, hitstop fold & asymmetric shudder
  applyContactLeanAndHitFold(fighter, act, P, inHitstop, safeDt);

  if (isTortoise) {
    ({ pelvisYaw: P.pelvisYaw, spineYaw: P.spineYaw, torsoYaw: P.torsoYaw } = clampFusedCarapaceTwist(
      P.pelvisYaw,
      P.spineYaw,
      P.torsoYaw,
      act.flinchY
    ));
  }

  const kBody = inHitstop ? 38 : 21;
  const kLimb = inHitstop ? 42 : 25;

  J.pelvis.position.x = inHitstop ? damp(J.pelvis.position.x, P.pelvisX, kBody, safeDt) : springJoint(act.jVel, 'px', J.pelvis.position.x, P.pelvisX, 18, 0.58, safeDt);
  J.pelvis.position.y = inHitstop ? damp(J.pelvis.position.y, P.pelvisY, kBody, safeDt) : springJoint(act.jVel, 'py', J.pelvis.position.y, P.pelvisY, 18, 0.56, safeDt);
  J.pelvis.position.z = inHitstop ? damp(J.pelvis.position.z, P.pelvisZ, kBody, safeDt) : springJoint(act.jVel, 'pz', J.pelvis.position.z, P.pelvisZ, 19, 0.56, safeDt);
  J.pelvis.rotation.x = damp(J.pelvis.rotation.x, P.pelvisPitch + act.flinchP * 0.25, kBody, safeDt);
  J.pelvis.rotation.y = damp(J.pelvis.rotation.y, P.pelvisYaw, kBody, safeDt);
  J.pelvis.rotation.z = damp(J.pelvis.rotation.z, P.pelvisRoll + act.flinchR * 0.25, kBody, safeDt);

  const flinchYawCap = isTortoise ? clamp(act.flinchY, -0.12, 0.12) : act.flinchY;
  if (J.lowerSpine) {
    J.lowerSpine.rotation.x = damp(J.lowerSpine.rotation.x, P.spinePitch + act.flinchP * 0.35, kBody, safeDt);
    J.lowerSpine.rotation.y = damp(J.lowerSpine.rotation.y, P.spineYaw + flinchYawCap * 0.4, kBody, safeDt);
    J.lowerSpine.rotation.z = damp(J.lowerSpine.rotation.z, P.spineRoll + act.flinchR * 0.35, kBody, safeDt);
  }

  const wantTp = P.torsoPitch + act.flinchP * 0.55;
  const wantTy = isTortoise ? clamp(P.torsoYaw + flinchYawCap * 0.6, -0.22, 0.22) : P.torsoYaw + act.flinchY * 0.6;
  J.torso.rotation.x = inHitstop ? damp(J.torso.rotation.x, wantTp, kBody, safeDt) : springJoint(act.jVel, 'tp', J.torso.rotation.x, wantTp, 16, 0.54, safeDt);
  J.torso.rotation.y = inHitstop ? damp(J.torso.rotation.y, wantTy, kBody, safeDt) : springJoint(act.jVel, 'ty', J.torso.rotation.y, wantTy, 16, 0.52, safeDt);
  J.torso.rotation.z = damp(J.torso.rotation.z, (P.torsoRoll || 0) + act.bankRoll * 0.35 + act.flinchR * 0.5, kBody, safeDt);

  act.squashY = damp(act.squashY, P.wantSquashY, 16, safeDt);
  const inCrush =
    fighter.phase === 'clinch'
      ? 0.085
      : (fighter.contactWeldTimer || 0) > 0 || (fighter.hitFoldTimer || 0) > 0.05
        ? 0.075
        : (fighter.contactStrain || 0) * 0.055;
  act.crushZ = damp(act.crushZ || 0, inCrush, 18, safeDt);
  const invSq = 1 / Math.sqrt(Math.max(0.74, act.squashY));
  const chestBase = invSq * (1 + breathDeep * 0.068);
  J.torso.scale.set(chestBase * (1 + act.crushZ * 0.8), act.squashY, chestBase * (1 - act.crushZ));

  if (J.neck1) {
    J.neck1.rotation.x = damp(J.neck1.rotation.x, P.neck1Pitch + act.flinchP * 0.3, kBody, safeDt);
    J.neck1.rotation.y = damp(J.neck1.rotation.y, P.neck1Yaw, kBody, safeDt);
  }
  J.neck.rotation.x = damp(J.neck.rotation.x, P.neck2Pitch, kBody, safeDt);
  J.neck.rotation.y = damp(J.neck.rotation.y, P.neck2Yaw, kBody, safeDt);

  const wantHp = P.headPitch + act.flinchP * 0.4;
  J.head.rotation.x = inHitstop ? damp(J.head.rotation.x, wantHp, kLimb, safeDt) : springJoint(act.jVel, 'hp', J.head.rotation.x, wantHp, 24, 0.65, safeDt);
  J.head.rotation.y = damp(J.head.rotation.y, P.headYaw, kLimb, safeDt);
  J.head.rotation.z = damp(J.head.rotation.z, (P.headRoll || 0) + act.flinchR * 0.3, kLimb, safeDt);
  if (J.brow) J.brow.rotation.x = damp(J.brow.rotation.x, P.browPitch, kLimb, safeDt);
  J.jaw.rotation.x = damp(J.jaw.rotation.x, P.jawOpen, 25, safeDt);

  if (J.clavicleL) J.clavicleL.rotation.y = damp(J.clavicleL.rotation.y, P.clavLYaw, kLimb, safeDt);
  if (J.clavicleR) J.clavicleR.rotation.y = damp(J.clavicleR.rotation.y, P.clavRYaw, kLimb, safeDt);

  J.armL.rotation.set(
    inHitstop ? damp(J.armL.rotation.x, P.armLPitch, kLimb, safeDt) : springJoint(act.jVel, 'al', J.armL.rotation.x, P.armLPitch, 18, 0.56, safeDt),
    damp(J.armL.rotation.y, 0, kLimb, safeDt),
    damp(J.armL.rotation.z, P.armLRoll, kLimb, safeDt)
  );
  J.armR.rotation.set(
    inHitstop ? damp(J.armR.rotation.x, P.armRPitch, kLimb, safeDt) : springJoint(act.jVel, 'ar', J.armR.rotation.x, P.armRPitch, 18, 0.56, safeDt),
    damp(J.armR.rotation.y, 0, kLimb, safeDt),
    damp(J.armR.rotation.z, P.armRRoll, kLimb, safeDt)
  );
  J.forearmL.rotation.set(damp(J.forearmL.rotation.x, P.foreLPitch, kLimb, safeDt), damp(J.forearmL.rotation.y, 0, kLimb, safeDt), damp(J.forearmL.rotation.z, 0, kLimb, safeDt));
  J.forearmR.rotation.set(damp(J.forearmR.rotation.x, P.foreRPitch, kLimb, safeDt), damp(J.forearmR.rotation.y, 0, kLimb, safeDt), damp(J.forearmR.rotation.z, 0, kLimb, safeDt));
  if (J.handL) J.handL.rotation.set(damp(J.handL.rotation.x, P.handLPitch, kLimb, safeDt), damp(J.handL.rotation.y, 0, kLimb, safeDt), damp(J.handL.rotation.z, 0, kLimb, safeDt));
  if (J.handR) J.handR.rotation.set(damp(J.handR.rotation.x, P.handRPitch, kLimb, safeDt), damp(J.handR.rotation.y, 0, kLimb, safeDt), damp(J.handR.rotation.z, 0, kLimb, safeDt));
  if (J.clawL) J.clawL.rotation.x = damp(J.clawL.rotation.x, P.clawLCurl, 26, safeDt);
  if (J.clawR) J.clawR.rotation.x = damp(J.clawR.rotation.x, P.clawRCurl, 26, safeDt);

  const tailJoints = [J.tail1, J.tail2, J.tail3, J.tail4, J.tail5];
  for (let i = 0; i < 5; i++) {
    const tj = tailJoints[i];
    if (!tj) continue;
    tj.rotation.y = damp(tj.rotation.y, P.tailYaws[i], 15 - i * 1.4, safeDt);
    tj.rotation.x = damp(tj.rotation.x, P.tailPitches[i], 14 - i * 1.1, safeDt);
  }

  updateBasiliskHydraHeads(fighter, safeDt, inHitstop);
  updateMantisActuation(fighter, safeDt, inHitstop);
  clampPelvisForPlantedReach(fighter);
  applyPlantedLegIK(fighter);
  enforce3DGroundFloor(fighter);
  applyCoupledArmIK(fighter);
  updateSecondarySprings(fighter, act, safeDt);
  updateTitanOrgansAndMuscles(fighter, safeDt, inHitstop);
}
