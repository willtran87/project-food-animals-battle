// @ts-check
/** Full-Body Kaiju Actuation, Species Biomechanics, Pose Cross-Fading & IK (`src/titans/anim.js`). */
import { angleDiff, clamp, damp, lerp } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { applyCoupledArmIK } from './arm-ik.js';
import {
  applyDirectionalLimbSmears,
  getPhaseJointStiffness,
  getPixelSteppedPoseTiming,
} from './anim-curves.js';
import { applyReactionOrCombatPose } from './combat-poses.js';
import { applySpeciesLocomotionAndIdles, blendPoseTransition } from './locomotion-poses.js';
import {
  applyContactLeanAndHitFold,
  applyCoupledGrapplePose,
  ensureActuationState,
  springJoint,
  updateSecondarySprings,
} from './grapple-anim.js';
import { applyFullCinePose } from './cine-pose.js';
import { applyPlantedLegIK, clampPelvisForPlantedReach, snapGaitFeet, stepPlantedGait } from './ik.js';
import { clampFusedCarapaceTwist, enforce3DGroundFloor } from './volumes.js';
import { updateBasiliskHydraHeads } from './basilisk-actuation.js';
import { updateMantisActuation } from './mantis-actuation.js';
import {
  applyTortoiseHindLegShellTuck,
  applyTortoiseLimbRetraction,
  getTortoiseShellJetState,
} from './tortoise-actuation.js';
import { updateTitanOrgansAndMuscles } from './organ-anim.js';
import { applyDefeatMaterialState, applyDefeatPose } from './defeat.js';
import { applyVictoryPose } from './victory.js';
import { updateTortoiseShellJetMeshes } from '../gfx/weapon-ribbons.js';
import { syncTitanRestraintVisual } from '../gfx/titan-detail.js';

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
  const shellJet = isTortoise ? getTortoiseShellJetState(fighter) : { tuck: 0, spinOffset: 0 };
  rig.root.position.set(fighter.x, curY, fighter.z);
  rig.root.rotation.y = fighter.yaw + shellJet.spinOffset;
  if (isTortoise) {
    const activeRetract = fighter.cinePose ? clamp(fighter.cinePose.shellTuck || 0, 0, 1) : shellJet.tuck;
    applyTortoiseLimbRetraction(J, activeRetract);
    updateTortoiseShellJetMeshes(fighter, J, activeRetract, safeDt);
  }
  syncTitanRestraintVisual(fighter, safeDt);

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
  const sprintBlend =
    smoother(clamp((momentum - 0.38) / 0.45, 0, 1)) * smoother(clamp((speed - 15.0) / 5.0, 0, 1));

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
    const overclock = Boolean(/** @type {any} */ (fighter)._collarOverload);
    const overboilJet =
      (isTortoise && fighter.currentMove?.kind === 'apex_starter') || Boolean(fighter.cinePose?.overboilGlow);
    const breathBoost =
      overboilJet
        ? 1.75
        : fighter.currentMove?.kind === 'breath' && (fighter.phase === 'tell' || fighter.phase === 'commit' || fighter.phase === 'active')
          ? 1.42
          : sprintBlend * 0.24 + momentum * 0.22 + commitGlow * 0.75 + parryPulse + (overclock ? 0.42 : 0);
    rig.mat.userData.boil.value = clamp(boilRatio * 0.42 + breathBoost, 0, 2.05);
    rig.mat.userData.wound.value = woundRatio * 0.85;
    if (rig.mat.userData.rim) {
      const parryGlow = fighter.parryFlashTimer > 0 || fighter.wakeupArmorTimer > 0;
      const cryoGlow = (fighter.cryoSlowTimer || 0) > 0;
      const glazeGlow = (fighter.rootGlazeTimer || 0) > 0;
      const brineGlow = (/** @type {any} */ (fighter)._brineShredTimer || 0) > 0;
      const collarShock = (/** @type {any} */ (fighter)._collarShockT || 0) > 0;
      const boilReady = fighter.boil >= 99.5;
      const toppledTele = fighter.phase === 'toppled';
      const commitTele = fighter.phase === 'commit' && Boolean(fighter.currentMove);
      const tellTele = fighter.phase === 'tell' && Boolean(fighter.currentMove);
      const mvK = fighter.currentMove?.kind;
      const teleCol = mvK === 'clinch_attempt' ? 0xff4238 : mvK === 'breath' ? 0x54f0ff : 0xffcb52;
      rig.mat.userData.rim.value = collarShock
        ? 0.78
        : overclock
          ? 0.74
          : toppledTele
            ? 0.68 + 0.08 * Math.sin(fighter.phaseTime * 10)
            : parryGlow
              ? 0.70
              : commitTele
                ? 0.68
                : cryoGlow
                  ? 0.66
                  : glazeGlow
                    ? 0.64
                    : brineGlow
                      ? 0.64
                      : tellTele
                        ? 0.54
                        : boilReady
                          ? 0.66
                          : 0.40;
      if (rig.mat.userData.rimColor) {
        if (collarShock) rig.mat.userData.rimColor.value.setHex(0x64f4ff);
        else if (overclock) rig.mat.userData.rimColor.value.setHex(0xff5a2a);
        else if (toppledTele) rig.mat.userData.rimColor.value.setHex(0xffd258);
        else if (parryGlow) rig.mat.userData.rimColor.value.setHex(0xffe066);
        else if (commitTele) rig.mat.userData.rimColor.value.setHex(teleCol);
        else if (cryoGlow) rig.mat.userData.rimColor.value.setHex(0x6ef4ff);
        else if (glazeGlow) rig.mat.userData.rimColor.value.setHex(0xc87eff);
        else if (brineGlow) rig.mat.userData.rimColor.value.setHex(0x62ff9a);
        else if (tellTele) rig.mat.userData.rimColor.value.setHex(teleCol);
        else if (boilReady) rig.mat.userData.rimColor.value.setHex(fighter.spec.boilColor || 0xffb838);
        else rig.mat.userData.rimColor.value.setRGB(1.0, 0.94, 0.84);
      }
    }
  }

  if (fighter.isAlive && rig.deckGlows) {
    const isBreath =
      fighter.currentMove?.kind === 'breath' ||
      fighter.currentMove?.kind === 'apex_starter' ||
      fighter.currentMove?.id === 'charge_smash';
    let chargeStage = 0;
    if (fighter.cinePose?.overboilGlow) {
      chargeStage = 3.2;
    } else if (isBreath) {
      if (fighter.phase === 'tell') chargeStage = clamp((fighter.phaseTime / Math.max(0.1, fighter.phaseDur)) * 2, 0, 2);
      else if (fighter.phase === 'commit') chargeStage = 2 + clamp(fighter.phaseTime / Math.max(0.1, fighter.phaseDur), 0, 1);
      else if (fighter.phase === 'active') chargeStage = 3.2;
    } else if (fighter.victoryActive || boilRatio >= 0.99 || fighter.parryFlashTimer > 0) {
      chargeStage = 3.2;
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
    act._postCineSmooth = 0.24;
    for (const k of Object.keys(act.jVel)) act.jVel[k] = 0;
    // Seed pose cross-fade buffer from live end-of-cutscene skeleton angles so Frame 1 after `_finish()` has zero pop!
    act._lastEvalPose = {
      pelvisX: J.pelvis.position.x,
      pelvisY: J.pelvis.position.y,
      pelvisZ: J.pelvis.position.z,
      pelvisPitch: J.pelvis.rotation.x,
      pelvisYaw: J.pelvis.rotation.y,
      pelvisRoll: J.pelvis.rotation.z,
      spinePitch: J.lowerSpine?.rotation.x || 0,
      spineYaw: J.lowerSpine?.rotation.y || 0,
      spineRoll: J.lowerSpine?.rotation.z || 0,
      torsoPitch: J.torso.rotation.x,
      torsoYaw: J.torso.rotation.y,
      torsoRoll: J.torso.rotation.z,
      neck1Pitch: J.neck1?.rotation.x || 0,
      neck1Yaw: J.neck1?.rotation.y || 0,
      neck2Pitch: J.neck.rotation.x,
      neck2Yaw: J.neck.rotation.y,
      headPitch: J.head.rotation.x,
      headYaw: J.head.rotation.y,
      headRoll: J.head.rotation.z,
      browPitch: J.brow?.rotation.x || 0,
      jawOpen: J.jaw.rotation.x,
      clavLYaw: J.clavicleL?.rotation.y || 0,
      clavRYaw: J.clavicleR?.rotation.y || 0,
      armLPitch: J.armL.rotation.x,
      armRPitch: J.armR.rotation.x,
      armLRoll: J.armL.rotation.z,
      armRRoll: J.armR.rotation.z,
      foreLPitch: J.forearmL.rotation.x,
      foreRPitch: J.forearmR.rotation.x,
      handLPitch: J.handL?.rotation.x || 0,
      handRPitch: J.handR?.rotation.x || 0,
      clawLCurl: J.clawL?.rotation.x || 0,
      clawRCurl: J.clawR?.rotation.x || 0,
    };
    act._blendStateKey = '__cine_exit__';
  }
  if ((act._postCineSmooth || 0) > 0) {
    act._postCineSmooth = Math.max(0, act._postCineSmooth - safeDt);
  }

  if (!inHitstop) {
    fighter.animTime += safeDt;
    stepPlantedGait(fighter, safeDt, (fx, fz, weight) => {
      act.flinchVp += 0.24 * weight;
      act.tailStepAmp = Math.max(act.tailStepAmp || 0, clamp(0.11 * weight, 0.05, 0.19));
      act.tailStepAge = 0;
      if (onFootstep) onFootstep(fx, fz, weight);
    });
  } else if (!fighter._gait) {
    snapGaitFeet(fighter);
  }
  if ((act.tailStepAmp || 0) > 0.001 && !inHitstop) {
    act.tailStepAge = (act.tailStepAge || 0) + safeDt;
    act.tailStepAmp *= Math.exp(-3.8 * safeDt);
  }

  const gait = fighter._gait;
  const hipBaseY = rig.ikSpec?.hipY ?? 7.15;

  const exertion = clamp(1 - fighter.stamina / fighter.spec.maxStamina, 0, 1) * 0.85 + boilRatio * 0.45 + momentum * 0.4;
  act.breathPhase += (1.78 + exertion * 2.25 + speed * 0.08) * safeDt;
  // Asymmetric biological inhale-hold-exhale curve (brisk fill -> poised apex -> heavy sigh release, never mechanical!)
  const breath = Math.sin(act.breathPhase) + 0.22 * Math.sin(act.breathPhase * 2.0 - 0.55);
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

  // Whole-body inertia: tons of mass tip into a launch, get carried past a stop, then rock back upright
  const freeMove = fighter.isAlive && fighter.phase === 'idle' && !fighter.currentMove;
  const accel = freeMove ? fighter._gait?.accelFwd || 0 : 0;
  act.leanV = (act.leanV || 0) + (accel * 0.105 - 42 * (act.lean || 0) - 6.8 * (act.leanV || 0)) * safeDt;
  act.lean = clamp((act.lean || 0) + act.leanV * safeDt, -0.2, 0.22);
  const lean = act.lean;

  const speedBankFactor = smoother(clamp((speed - 5.5) / 15.0, 0, 1));
  const wantBank = clamp(-(fighter.angVel || 0) * 0.015 * speedBankFactor, -0.055, 0.055);
  act.bankRoll = damp(act.bankRoll, wantBank, 9.5, safeDt);
  act.turnYawLag = damp(act.turnYawLag || 0, clamp(fighter.angVel || 0, -5.5, 5.5), 10, safeDt);
  const turnLead = clamp(act.turnYawLag * 0.048, -0.22, 0.22);

  const rawPNorm = fighter.phaseDur > 0.001 ? clamp(fighter.phaseTime / fighter.phaseDur, 0, 1) : 0;
  const { evalPNorm, evalTime, isSteppedPhase } = getPixelSteppedPoseTiming(fighter, rawPNorm, speed);

  const strideDiffZ = gait
    ? ((gait.feet[0].wz - gait.feet[1].wz) * Math.cos(fighter.yaw) + (gait.feet[0].wx - gait.feet[1].wx) * Math.sin(fighter.yaw)) * 0.036
    : 0;
  // The chest answers the hips a beat late, and the arms a beat after that
  act.strideChest = damp(act.strideChest || 0, strideDiffZ, 13, safeDt);
  act.strideArm = damp(act.strideArm || 0, act.strideChest, 12, safeDt);
  const strideChest = act.strideChest;
  const strideArm = act.strideArm * 1.2;
  // Non-metronomic golden-ratio harmonic idle prowl wave so breathing/weight-shifting never feels looped!
  const pArg = evalTime * 1.92 + fighter.slot * 1.9;
  const prowl = Math.sin(pArg) * 0.76 + Math.sin(pArg * 1.618 + 1.1) * 0.24;
  const idleFactor = clamp(1 - speed * 0.08, 0.25, 1.0);
  const athleticCrouch = clamp(sprintBlend * 0.34 + momentum * 0.22, 0, 0.56) * (isTortoise ? 0.38 : 1.0);

  const tailWaveBase = evalTime * (2.05 + speed * 0.14);
  const stepWhipAmp = act.tailStepAmp || 0;
  const stepWhipAge = act.tailStepAge || 0;
  /** @type {number[]} */
  const tailYaws = [0, 0, 0, 0, 0];
  /** @type {number[]} */
  const tailPitches = [-0.14, -0.06, 0.03, 0.09, 0.11];
  for (let i = 0; i < 5; i++) {
    const lag = i * 0.48;
    const amp = (0.16 + i * 0.068) * (1 + sprintBlend * 0.5);
    tailYaws[i] = Math.sin(tailWaveBase - lag) * amp - clamp(act.turnYawLag * (0.026 + i * 0.01), -0.16, 0.16);
    // Traveling footstep impact shockwave + delayed respiratory pitch wave down the tail/abdomen!
    const stepWave = stepWhipAmp > 0.002 ? Math.sin(Math.max(0, stepWhipAge * 13.5 - i * 0.68)) * stepWhipAmp * (0.55 + i * 0.14) : 0;
    tailPitches[i] += Math.sin(act.breathPhase - 0.65 - i * 0.42) * 0.024 + stepWave;
  }

  const contra = gait ? gait.contrapposto || 0 : 0;
  const armPump = 1.65 + momentum * 0.65;
  // Phase-shifted traveling axial respiration & prowl wave (`pelvis -> lowerSpine -> torso -> neck -> counter-stabilized head`)
  const spineBreath = (Math.sin(act.breathPhase - 0.36) + 0.2 * Math.sin((act.breathPhase - 0.36) * 2.0 - 0.55)) * (0.13 + exertion * 0.17);
  const neckBreath = (Math.sin(act.breathPhase - 0.72) + 0.18 * Math.sin((act.breathPhase - 0.72) * 2.0 - 0.55)) * (0.13 + exertion * 0.17);
  const prowlSpine = Math.sin(pArg - 0.35) * 0.76 + Math.sin((pArg - 0.35) * 1.618 + 1.1) * 0.24;
  const prowlTorso = Math.sin(pArg - 0.72) * 0.76 + Math.sin((pArg - 0.72) * 1.618 + 1.1) * 0.24;
  const stepSquash = gait ? gait.landingSquash || 0 : 0;
  act.stepHeadLag =
    fighter.isAlive && fighter.phase === 'idle'
      ? damp(act.stepHeadLag || 0, clamp(-(gait?.landingVel || 0) * 0.014, -0.09, 0.09), 14, safeDt)
      : damp(act.stepHeadLag || 0, 0, 18, safeDt);
  const headStepLag = act.stepHeadLag || 0;
  const breathClaw = -breath * 0.065 * idleFactor;
  const P = {
    pelvisX: (gait ? gait.hipSwayX : 0) + prowl * 0.28 * idleFactor,
    pelvisY: hipBaseY + stepSquash + breathDeep * 0.62 - athleticCrouch - Math.abs(prowl) * 0.1 * idleFactor - Math.abs(lean) * 3.2,
    pelvisZ: sprintBlend * 0.24 + momentum * 0.18,
    pelvisPitch: -0.01 + sprintBlend * 0.06 + momentum * 0.05 + lean * 0.24,
    pelvisYaw: strideDiffZ * 0.4 - turnLead * 0.14,
    pelvisRoll: (gait ? -gait.hipSwayX * 0.06 : 0) + contra * 0.06 + act.bankRoll * 0.35 - prowl * 0.025 * idleFactor,
    wantSquashY: 1.0,
    spinePitch: (isTortoise ? 0.01 : 0.015) - spineBreath * 0.08 + sprintBlend * 0.04 + momentum * 0.03 - stepSquash * 0.09 + lean * 0.42,
    spineYaw: -strideChest * 0.44 + turnLead * 0.24 + prowlSpine * 0.12 * idleFactor,
    spineRoll: (gait ? gait.hipSwayX * 0.05 : 0) - contra * 0.045 + act.bankRoll * 0.55 + prowlSpine * 0.025 * idleFactor,
    torsoPitch: (isTortoise ? 0.015 : 0.02) - spineBreath * 0.13 + sprintBlend * 0.04 + momentum * 0.03 - stepSquash * 0.11 + lean * 0.4,
    torsoYaw: -strideChest * 0.58 + turnLead * 0.34 + prowlTorso * 0.18 * idleFactor,
    torsoRoll: -contra * 0.03,
    neck1Pitch: 0.02 + neckBreath * 0.26 - sprintBlend * 0.06 - momentum * 0.05 + stepSquash * 0.13 - lean * 0.45,
    neck1Yaw: gazeYaw * 0.48 + turnLead * 0.58 + strideChest * 0.32 - prowlTorso * 0.1 * idleFactor,
    neck2Pitch: 0.01 + gazePitch * 0.45 - sprintBlend * 0.05 - momentum * 0.04 + headStepLag * 0.35,
    neck2Yaw: gazeYaw * 0.58 + turnLead * 0.72 + strideChest * 0.26,
    headPitch: -0.02 + gazePitch * 0.55 - neckBreath * 0.12 - sprintBlend * 0.05 + stepSquash * 0.08 + headStepLag * 0.65 + Math.cos(evalTime * 2.8) * 0.045 * idleFactor,
    headYaw: turnLead * 1.06 + prowl * 0.11 * idleFactor,
    headRoll: contra * 0.035,
    browPitch: 0.1 + sprintBlend * 0.2 + momentum * 0.18,
    jawOpen: 0.12 + Math.max(0, breath) * (0.1 + exertion * 0.11) + sprintBlend * 0.26 + momentum * 0.22,
    clavLYaw: strideArm * 0.36 + turnLead * 0.14 - breath * 0.036 * idleFactor,
    clavRYaw: strideArm * 0.36 + turnLead * 0.14 + breath * 0.036 * idleFactor,
    armLPitch: strideArm * armPump - 0.48 + prowl * 0.14 * idleFactor + breath * 0.044 * idleFactor,
    armRPitch: -strideArm * armPump - 0.48 - prowl * 0.14 * idleFactor + breath * 0.044 * idleFactor,
    armLYaw: 0,
    armRYaw: 0,
    armLRoll: (isTortoise ? 0.32 : 0.28) + breath * 0.034 * idleFactor,
    armRRoll: (isTortoise ? -0.32 : -0.28) - breath * 0.034 * idleFactor,
    foreLPitch: isTortoise ? -0.68 : -0.76,
    foreRPitch: isTortoise ? -0.68 : -0.76,
    foreLRoll: isTortoise ? -0.14 : -0.18,
    foreRRoll: isTortoise ? 0.14 : 0.18,
    handLPitch: 0.16,
    handRPitch: 0.16,
    clawLCurl: (isTortoise ? 0.22 : 0.34) + breathClaw,
    clawRCurl: (isTortoise ? 0.22 : 0.34) + breathClaw,
    tailYaws,
    tailPitches,
  };

  applySpeciesLocomotionAndIdles(
    fighter,
    gait,
    { speed, sprintBlend, momentum, boilRatio, woundRatio, idleFactor, prowl, strideDiffZ: strideArm },
    P
  );

  // Layer phase-delayed biological arm/shoulder/claw respiration AFTER species idle poses override them
  if (fighter.isAlive && fighter.phase === 'idle') {
    const armBreath = (Math.sin(act.breathPhase - 0.55) + 0.18 * Math.sin((act.breathPhase - 0.55) * 2.0 - 0.55)) * idleFactor;
    P.armLPitch += armBreath * 0.048;
    P.armRPitch += armBreath * 0.048;
    P.armLRoll += armBreath * 0.038;
    P.armRRoll -= armBreath * 0.038;
    P.foreLPitch -= armBreath * 0.034;
    P.foreRPitch -= armBreath * 0.034;
    P.clawLCurl -= armBreath * 0.055;
    P.clawRCurl -= armBreath * 0.055;
  }

  const fAny = /** @type {any} */ (fighter);
  const isHoldingProp = Boolean(fighter.isAlive && fighter.heldPropKind && fighter.phase === 'idle');
  act.heldPropBlend = damp(act.heldPropBlend || 0, isHoldingProp ? 1 : 0, 13, safeDt);
  if ((fAny._propThrowTimer || 0) > 0) {
    fAny._propThrowTimer = Math.max(0, fAny._propThrowTimer - safeDt);
  }
  const propThrowT = fighter.isAlive && fighter.phase === 'idle' ? fAny._propThrowTimer || 0 : 0;
  const hb = act.heldPropBlend || 0;
  if (hb > 0.005) {
    const isMantis = fighter.spec.id === 'melon_mint_mantis';
    const carryBob = Math.sin((gait?.cycle || 0) * 2.0) * 0.045 * clamp(speed / 12, 0, 1);
    P.pelvisY -= 0.22 * hb;
    P.spineRoll = (P.spineRoll || 0) + 0.065 * hb;
    P.torsoRoll = (P.torsoRoll || 0) + 0.11 * hb;
    P.torsoYaw = (P.torsoYaw || 0) - 0.14 * hb;
    P.clavRYaw = (P.clavRYaw || 0) - 0.18 * hb;
    P.armRPitch = lerp(P.armRPitch, (isMantis ? -1.76 : -2.02) + carryBob, hb);
    P.armRYaw = lerp(P.armRYaw || 0, -0.26, hb);
    P.armRRoll = lerp(P.armRRoll, isMantis ? -0.68 : -0.54, hb);
    P.foreRPitch = lerp(P.foreRPitch, (isMantis ? -0.66 : -0.92) - carryBob * (isMantis ? 0.5 : 0.6), hb);
    P.foreRRoll = lerp(P.foreRRoll || 0, 0.24, hb);
    P.handRPitch = lerp(P.handRPitch, -0.34, hb);
    P.clawRCurl = lerp(P.clawRCurl, 1.12, hb);
    P.armLRoll += 0.22 * hb;
    P.armLPitch += 0.12 * hb;
    P.browPitch += 0.14 * hb;
  }
  if (propThrowT > 0.005) {
    const u = 1 - propThrowT / 0.36;
    const throwEnv = Math.sin(clamp(u, 0, 1) * Math.PI) * (1 - u * 0.25);
    P.torsoYaw += 0.56 * throwEnv;
    P.spineYaw += 0.24 * throwEnv;
    P.torsoPitch += 0.22 * throwEnv;
    P.armRPitch = lerp(P.armRPitch, 0.36, throwEnv);
    P.armRRoll = lerp(P.armRRoll, -0.22, throwEnv);
    P.foreRPitch = lerp(P.foreRPitch, -0.18, throwEnv);
    P.clawRCurl = lerp(P.clawRCurl, -0.24, throwEnv);
    P.armLPitch -= 0.42 * throwEnv;
    P.jawOpen += 0.36 * throwEnv;
    P.browPitch += 0.22 * throwEnv;
  }

  const pNorm = evalPNorm;

  if (!fighter.isAlive) {
    applyDefeatPose(fighter, isTortoise, P);
  } else if (fighter.phase === 'clinch' || fighter.phase === 'grapple') {
    applyCoupledGrapplePose(fighter, isTortoise, P);
  } else {
    applyReactionOrCombatPose(fighter, { curY, knockSpeed, pNorm, evalTime }, P);
    if (fighter.isAlive && fighter.phase === 'commit') {
      const k = fighter.currentMove?.kind;
      if (k === 'heavy' || k === 'charge_heavy' || k === 'breath' || k === 'apex_starter') {
        const strain = Math.sin(evalTime * 42 + fighter.slot * 1.7) * 0.018 * pNorm;
        P.torsoRoll = (P.torsoRoll || 0) + strain;
        P.jawOpen += Math.abs(strain) * 1.8;
        P.browPitch += 0.04 * pNorm;
      }
    }
    applyVictoryPose(fighter, speed, P);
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

  const { kBody: baseKBody, kLimb: baseKLimb, useDirectSnap } = getPhaseJointStiffness(fighter, inHitstop);
  const allowSteppedSnap = isSteppedPhase && (act._postCineSmooth || 0) <= 0;
  // Crisp stepped pixel-art holds track onto their stepped pose plateau swiftly (`k >= 38`) instead of smearing across 60 Hz!
  const kBody = allowSteppedSnap ? Math.max(baseKBody, 38) : baseKBody;
  const kLimb = allowSteppedSnap ? Math.max(baseKLimb, 46) : baseKLimb;
  const directSnap = useDirectSnap || allowSteppedSnap;

  if (useDirectSnap) {
    // Zero stale spring velocities during ballistic release / hitstop so recovery overshoot starts clean
    act.jVel.tp = 0;
    act.jVel.ty = 0;
    act.jVel.al = 0;
    act.jVel.ar = 0;
  }

  const prevTorsoPitch = J.torso.rotation.x;
  const prevTorsoYaw = J.torso.rotation.y;
  const prevPelvisY = J.pelvis.position.y;

  J.pelvis.position.x = directSnap ? damp(J.pelvis.position.x, P.pelvisX, kBody, safeDt) : springJoint(act.jVel, 'px', J.pelvis.position.x, P.pelvisX, 18, 0.58, safeDt);
  J.pelvis.position.y = directSnap ? damp(J.pelvis.position.y, P.pelvisY, kBody, safeDt) : springJoint(act.jVel, 'py', J.pelvis.position.y, P.pelvisY, 18, 0.56, safeDt);
  J.pelvis.position.z = directSnap ? damp(J.pelvis.position.z, P.pelvisZ, kBody, safeDt) : springJoint(act.jVel, 'pz', J.pelvis.position.z, P.pelvisZ, 19, 0.56, safeDt);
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
  J.torso.rotation.x = directSnap ? damp(J.torso.rotation.x, wantTp, kBody, safeDt) : springJoint(act.jVel, 'tp', J.torso.rotation.x, wantTp, 16, 0.54, safeDt);
  J.torso.rotation.y = directSnap ? damp(J.torso.rotation.y, wantTy, kBody, safeDt) : springJoint(act.jVel, 'ty', J.torso.rotation.y, wantTy, 16, 0.52, safeDt);
  J.torso.rotation.z = damp(J.torso.rotation.z, (P.torsoRoll || 0) + act.flinchR * 0.5, kBody, safeDt);

  // Record live torso rotational velocity & vertical pelvis velocity for secondary culinary springs!
  act.torsoPitchVel = (J.torso.rotation.x - prevTorsoPitch) / safeDt;
  act.torsoYawVel = (J.torso.rotation.y - prevTorsoYaw) / safeDt;
  act.pelvisYVel = (J.pelvis.position.y - prevPelvisY) / safeDt;

  act.squashY = damp(act.squashY, P.wantSquashY, directSnap ? 38 : 16, safeDt);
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
  J.head.rotation.x = directSnap ? damp(J.head.rotation.x, wantHp, kLimb, safeDt) : springJoint(act.jVel, 'hp', J.head.rotation.x, wantHp, 24, 0.65, safeDt);
  J.head.rotation.y = damp(J.head.rotation.y, P.headYaw, kLimb, safeDt);
  J.head.rotation.z = damp(J.head.rotation.z, (P.headRoll || 0) + act.flinchR * 0.3, kLimb, safeDt);
  if (J.brow) J.brow.rotation.x = damp(J.brow.rotation.x, P.browPitch, kLimb, safeDt);
  J.jaw.rotation.x = damp(J.jaw.rotation.x, P.jawOpen, directSnap ? 52 : 26, safeDt);

  // 30% Scapular Rhythm + Respiratory Clavicle Heave: shoulders elevate subtly on deep inhalations & follow arm reach!
  const scapL = clamp((-P.armLPitch - 0.55) * 0.24, -0.2, 0.3);
  const scapR = clamp((-P.armRPitch - 0.55) * 0.24, -0.2, 0.3);
  const breathHeave = fighter.isAlive ? clamp(breathDeep * 0.26, -0.075, 0.085) : 0;
  if (J.clavicleL) {
    J.clavicleL.rotation.y = damp(J.clavicleL.rotation.y, P.clavLYaw - scapL * 0.52, kLimb, safeDt);
    J.clavicleL.rotation.z = damp(J.clavicleL.rotation.z, scapL * 0.28 + breathHeave, kLimb, safeDt);
  }
  if (J.clavicleR) {
    J.clavicleR.rotation.y = damp(J.clavicleR.rotation.y, P.clavRYaw + scapR * 0.52, kLimb, safeDt);
    J.clavicleR.rotation.z = damp(J.clavicleR.rotation.z, -scapR * 0.28 - breathHeave, kLimb, safeDt);
  }

  const prevArmLPitch = J.armL.rotation.x;
  const prevArmRPitch = J.armR.rotation.x;
  J.armL.rotation.set(
    directSnap ? damp(J.armL.rotation.x, P.armLPitch, kLimb, safeDt) : springJoint(act.jVel, 'al', J.armL.rotation.x, P.armLPitch, 18, 0.56, safeDt),
    damp(J.armL.rotation.y, P.armLYaw || 0, kLimb, safeDt),
    damp(J.armL.rotation.z, P.armLRoll, kLimb, safeDt)
  );
  J.armR.rotation.set(
    directSnap ? damp(J.armR.rotation.x, P.armRPitch, kLimb, safeDt) : springJoint(act.jVel, 'ar', J.armR.rotation.x, P.armRPitch, 18, 0.56, safeDt),
    damp(J.armR.rotation.y, P.armRYaw || 0, kLimb, safeDt),
    damp(J.armR.rotation.z, P.armRRoll, kLimb, safeDt)
  );
  // 2-Link Pendulum Elbow & Wrist Follow-Through during neutral locomotion (eliminates rigid mannequin elbow locks!)
  const isNeutralSwing = fighter.isAlive && fighter.phase === 'idle';
  const armVelL = isNeutralSwing ? clamp((J.armL.rotation.x - prevArmLPitch) / safeDt, -5.5, 5.5) : 0;
  const armVelR = isNeutralSwing && hb < 0.25 ? clamp((J.armR.rotation.x - prevArmRPitch) / safeDt, -5.5, 5.5) : 0;
  act.pendL = damp(act.pendL || 0, -armVelL * 0.085, 11, safeDt);
  act.pendR = damp(act.pendR || 0, -armVelR * 0.085, 11, safeDt);
  const pScale = fighter.spec.id === 'melon_mint_mantis' ? 0.35 : 1.0;
  const pendForeL = (act.pendL || 0) * pScale;
  const pendForeR = (act.pendR || 0) * pScale;

  J.forearmL.rotation.set(
    damp(J.forearmL.rotation.x, P.foreLPitch + pendForeL, kLimb, safeDt),
    damp(J.forearmL.rotation.y, 0, kLimb, safeDt),
    damp(J.forearmL.rotation.z, P.foreLRoll || 0, kLimb, safeDt)
  );
  J.forearmR.rotation.set(
    damp(J.forearmR.rotation.x, P.foreRPitch + pendForeR, kLimb, safeDt),
    damp(J.forearmR.rotation.y, 0, kLimb, safeDt),
    damp(J.forearmR.rotation.z, P.foreRRoll || 0, kLimb, safeDt)
  );
  const wristRestRoll = isNeutralSwing ? 0.1 * idleFactor : 0;
  if (J.handL) {
    J.handL.rotation.set(
      damp(J.handL.rotation.x, P.handLPitch + pendForeL * 0.68, kLimb, safeDt),
      damp(J.handL.rotation.y, 0, kLimb, safeDt),
      damp(J.handL.rotation.z, -wristRestRoll + pendForeL * 0.32, kLimb, safeDt)
    );
  }
  if (J.handR) {
    J.handR.rotation.set(
      damp(J.handR.rotation.x, P.handRPitch + pendForeR * 0.68, kLimb, safeDt),
      damp(J.handR.rotation.y, 0, kLimb, safeDt),
      damp(J.handR.rotation.z, wristRestRoll - pendForeR * 0.32, kLimb, safeDt)
    );
  }
  const breathFlex = isNeutralSwing ? -breath * 0.065 * idleFactor : 0;
  if (J.clawL) J.clawL.rotation.x = damp(J.clawL.rotation.x, P.clawLCurl + breathFlex, directSnap ? 52 : 26, safeDt);
  if (J.clawR) J.clawR.rotation.x = damp(J.clawR.rotation.x, P.clawRCurl + breathFlex, directSnap ? 52 : 26, safeDt);

  const isActiveTailWhip =
    fighter.phase === 'active' &&
    fighter.currentMove?.kind === 'heavy' &&
    (isTortoise || fighter.spec.id === 'boba_basilisk');
  const tailJoints = [J.tail1, J.tail2, J.tail3, J.tail4, J.tail5];
  for (let i = 0; i < 5; i++) {
    const tj = tailJoints[i];
    if (!tj) continue;
    const kTailY = isActiveTailWhip ? 52 - i * 3.5 : directSnap ? 26 - i * 1.8 : 15 - i * 1.4;
    const kTailX = isActiveTailWhip ? 44 - i * 2.5 : directSnap ? 24 - i * 1.5 : 14 - i * 1.1;
    tj.rotation.y = damp(tj.rotation.y, P.tailYaws[i], kTailY, safeDt);
    tj.rotation.x = damp(tj.rotation.x, P.tailPitches[i], kTailX, safeDt);
  }

  applyDirectionalLimbSmears(fighter, J, rawPNorm, inHitstop);

  updateBasiliskHydraHeads(fighter, safeDt, inHitstop);
  updateMantisActuation(fighter, safeDt, inHitstop);
  if (shellJet.tuck <= 0.15) {
    clampPelvisForPlantedReach(fighter);
  }
  applyPlantedLegIK(fighter);
  if (shellJet.tuck > 0.01) {
    applyTortoiseHindLegShellTuck(fighter, J, shellJet.tuck, safeDt);
  }
  enforce3DGroundFloor(fighter);
  applyCoupledArmIK(fighter);
  updateSecondarySprings(fighter, act, safeDt);
  updateTitanOrgansAndMuscles(fighter, safeDt, inHitstop);
}
