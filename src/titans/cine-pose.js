// @ts-check
/**
 * Full-skeleton Power Move actuation (`src/titans/cine-pose.js`).
 * Drives every joint toward the choreographed `fighter.cinePose`, with three things layered on top:
 *  - Overlap: hips lead, then spine, chest, head, upper arm, forearm, hand. Heavy bodies never move as one piece.
 *  - Recoil: hit impulses travel up the spine (`act.flinch*`, the same springs live combat uses).
 *  - Struggle: victims fight the hold at `cinePose.struggle` strength (1 = thrashing, 0 = limp).
 * `cinePose._rate` is the director's clock speed, so poses freeze and drift with the choreography.
 */
import { clamp, damp, lerp } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { applyCoupledArmIK } from './arm-ik.js';
import { TITAN_SCALE } from './defeat.js';
import { applyPlantedLegIK, snapGaitFeet, stepPlantedGait } from './ik.js';
import { applyTortoiseHindLegShellTuck } from './tortoise-actuation.js';
import { enforce3DGroundFloor } from './volumes.js';

/**
 * The grip solver writes quaternions, and Three reads those back as angles in -180..180. An arm swung past
 * overhead would then unwind a full circle to reach a pose written as -240, so take the reading nearest the target.
 * @param {number} angle @param {number} target
 */
const nearestTurn = (angle, target) => angle - Math.PI * 2 * Math.round((angle - target) / (Math.PI * 2));

/**
 * Full-Skeleton Power Move Actuation (`applyFullCinePose`) + World-Space Arm IK Grip!
 * @param {any} fighter
 * @param {any} J
 * @param {boolean} _isTortoise
 * @param {number} realDt
 */
export function applyFullCinePose(fighter, J, _isTortoise, realDt) {
  const cp = fighter.cinePose;
  const dt = realDt * clamp(cp._rate ?? 1, 0.05, 1.5);
  const eb = clamp(cp._entryBlend || 0, 0, 1);
  const ep = eb > 0.001 ? fighter._cineEntryPose : null;
  // Per-link response: proximal joints arrive first, distal ones drag behind and whip through
  const k = cp.snapStiffness ?? 24;
  const kHip = k * 1.25;
  const kHead = k * 0.72;
  const kArm = k * 0.9;
  const kFore = k * 0.7;
  const kHand = k * 0.55;
  const act = fighter._act;
  const hitP = act ? act.flinchP : 0;
  const hitR = act ? act.flinchR : 0;
  const hitY = act ? act.flinchY * (_isTortoise ? 0.3 : 1) : 0;
  const baseY = fighter.rig?.ikSpec?.hipY ?? 7.15;
  const isVictim = fighter.phase === 'power_victim';
  fighter.animTime = (fighter.animTime || 0) + dt;
  const t = fighter.animTime;
  const fight = isVictim ? clamp(cp.struggle ?? 1, 0, 1) : 1;
  // Two incommensurate waves under a slow surge read as effort; a single sine reads as vibration
  const thrash = isVictim
    ? (Math.sin(t * 17.3) * 0.62 + Math.sin(t * 10.7 + 1.3) * 0.5) * (0.62 + 0.38 * Math.sin(t * 3.7)) * fight
    : Math.sin(t * 8.5) * 0.28;

  const partner = fighter._contactTarget || fighter.clinchPartner || null;
  const closeFaceOff =
    partner &&
    Math.hypot((partner.x || 0) - fighter.x, (partner.z || 0) - fighter.z) < 11.2 * TITAN_SCALE &&
    Math.abs((partner.y || 0) - (fighter.y || 0)) < 4.2 * TITAN_SCALE;
  const laneX = closeFaceOff ? 0.34 : 0;
  const laneHeadYaw = closeFaceOff ? 0.28 : 0;

  const wantPx = (ep ? lerp(cp.pelvisX || 0, ep.pelvisX, eb) : cp.pelvisX || 0) + laneX;
  const wantPy = ep ? lerp(cp.pelvisY || 0, ep.pelvisY, eb) : cp.pelvisY || 0;
  const wantPz = ep ? lerp(cp.pelvisZ || 0, ep.pelvisZ, eb) : cp.pelvisZ || 0;
  const wantPpitch = ep ? lerp(cp.pelvisPitch || 0, ep.pelvisPitch, eb) : cp.pelvisPitch || 0;
  const wantProll = ep ? lerp(cp.pelvisRoll || 0, ep.pelvisRoll, eb) : cp.pelvisRoll || 0;

  const prevCineTp = J.torso.rotation.x;
  const prevCineTy = J.torso.rotation.y;
  const prevCinePy = J.pelvis.position.y;

  J.pelvis.position.x = damp(J.pelvis.position.x, wantPx, kHip, dt);
  J.pelvis.position.y = damp(J.pelvis.position.y, baseY + wantPy, kHip, dt);
  J.pelvis.position.z = damp(J.pelvis.position.z, wantPz, kHip, dt);
  J.pelvis.rotation.x = damp(J.pelvis.rotation.x, wantPpitch + hitP * 0.16, kHip, dt);
  J.pelvis.rotation.y = damp(J.pelvis.rotation.y, (cp.pelvisYaw || 0) + hitY * 0.2, kHip, dt);
  J.pelvis.rotation.z = damp(J.pelvis.rotation.z, wantProll + hitR * 0.2 + (isVictim ? thrash * 0.08 : 0), kHip, dt);

  const tpRaw = cp.torsoPitch ?? 0.15;
  const tp = ep ? lerp(tpRaw, ep.torsoPitch, eb) : tpRaw;
  const tyRaw = cp.torsoYaw || 0;
  const tyUncapped = (ep ? lerp(tyRaw, ep.torsoYaw, eb) : tyRaw) + (isVictim ? thrash * 0.14 : 0);
  const ty = _isTortoise ? clamp(tyUncapped, -0.28, 0.28) : tyUncapped;
  const trRaw = cp.torsoRoll || 0;
  const tr = (ep ? lerp(trRaw, ep.torsoRoll, eb) : trRaw) + (isVictim ? -thrash * 0.12 : 0);
  if (J.lowerSpine) {
    J.lowerSpine.rotation.x = damp(J.lowerSpine.rotation.x, tp * 0.42 + hitP * 0.3, k, dt);
    J.lowerSpine.rotation.y = damp(J.lowerSpine.rotation.y, ty * 0.42 + hitY * 0.3, k, dt);
    J.lowerSpine.rotation.z = damp(J.lowerSpine.rotation.z, tr * 0.45 + hitR * 0.3, k, dt);
  }
  J.torso.rotation.x = damp(J.torso.rotation.x, tp * 0.62 + hitP * 0.5, k, dt);
  J.torso.rotation.y = damp(J.torso.rotation.y, ty * 0.68 + hitY * 0.45, k, dt);
  J.torso.rotation.z = damp(J.torso.rotation.z, tr * 0.55 + hitR * 0.45, k, dt);

  if (act) {
    fighter._act.torsoPitchVel = (J.torso.rotation.x - prevCineTp) / Math.max(0.001, dt);
    fighter._act.torsoYawVel = (J.torso.rotation.y - prevCineTy) / Math.max(0.001, dt);
    fighter._act.pelvisYVel = (J.pelvis.position.y - prevCinePy) / Math.max(0.001, dt);
  }

  const sq = cp.squashY ?? (1 + Math.sin(t * 12) * (isVictim ? 0.04 : 0.028));
  const invSq = 1 / Math.sqrt(Math.max(0.76, sq));
  J.torso.scale.set(invSq, sq, invSq);

  const shellTuck = _isTortoise ? clamp(cp.shellTuck || 0, 0, 1) : 0;
  const hp = cp.headPitch || 0;
  const hy = (cp.headYaw ?? laneHeadYaw) + (isVictim ? -thrash * 0.22 : 0);
  const nl = cp.neckLunge || 0;
  if (J.neck1) {
    J.neck1.rotation.x = damp(J.neck1.rotation.x, lerp(hp * 0.32 + hitP * 0.35 + nl * 0.42, -0.54, shellTuck), k, dt);
    J.neck1.rotation.y = damp(J.neck1.rotation.y, hy * 0.4 * (1 - shellTuck), k, dt);
  }
  J.neck.rotation.x = damp(J.neck.rotation.x, lerp(hp * 0.36 + hitP * 0.4 + nl * 0.3, 0.38, shellTuck), k, dt);
  J.neck.rotation.y = damp(J.neck.rotation.y, hy * 0.5 * (1 - shellTuck), k, dt);
  J.head.rotation.x = damp(J.head.rotation.x, lerp(hp * 0.6 + hitP * 0.55 - nl * 0.45, 0.34, shellTuck), kHead, dt);
  J.head.rotation.y = damp(J.head.rotation.y, (hy * 0.55 + hitY * 0.6) * (1 - shellTuck), kHead, dt);
  J.head.rotation.z = damp(J.head.rotation.z, hitR * 0.5 * (1 - shellTuck), kHead, dt);
  if (J.brow) J.brow.rotation.x = damp(J.brow.rotation.x, isVictim ? -0.18 : 0.36, k, dt);
  J.jaw.rotation.x = damp(J.jaw.rotation.x, (cp.jawOpen ?? 0.35) + (isVictim ? Math.abs(thrash) * 0.18 : 0), 24, dt);

  if (J.clavicleL) J.clavicleL.rotation.y = damp(J.clavicleL.rotation.y, lerp(cp.clavLYaw ?? -0.24, -0.46, shellTuck), k, dt);
  if (J.clavicleR) J.clavicleR.rotation.y = damp(J.clavicleR.rotation.y, lerp(cp.clavRYaw ?? 0.24, 0.46, shellTuck), k, dt);

  // Arms are thrown forward by the blow as the chest snaps back
  const flailArm = isVictim ? thrash * 0.42 : 0;
  const hitArm = isVictim ? hitP * 0.9 : 0;
  const wantArmL = lerp(cp.armLPitch ?? -0.95, -0.52, shellTuck);
  const wantArmR = lerp(cp.armRPitch ?? -0.95, -0.52, shellTuck);
  const wantRollL = lerp(cp.armLRoll ?? (isVictim ? 0.58 : 0.25), -0.76, shellTuck);
  const wantRollR = lerp(cp.armRRoll ?? (isVictim ? -0.58 : -0.25), 0.76, shellTuck);
  const wantForeL = lerp(cp.foreLPitch ?? (isVictim ? -0.35 + flailArm * 0.35 : -0.42), -1.32, shellTuck);
  const wantForeR = lerp(cp.foreRPitch ?? (isVictim ? -0.35 - flailArm * 0.35 : -0.42), -1.32, shellTuck);
  const armTargetL = wantArmL + flailArm + hitArm;
  const armTargetR = wantArmR - flailArm + hitArm;
  J.armL.rotation.x = damp(nearestTurn(J.armL.rotation.x, armTargetL), armTargetL, kArm, dt);
  J.armR.rotation.x = damp(nearestTurn(J.armR.rotation.x, armTargetR), armTargetR, kArm, dt);
  J.armL.rotation.y = damp(J.armL.rotation.y, 0, k, dt);
  J.armR.rotation.y = damp(J.armR.rotation.y, 0, k, dt);
  J.armL.rotation.z = damp(J.armL.rotation.z, wantRollL, kArm, dt);
  J.armR.rotation.z = damp(J.armR.rotation.z, wantRollR, kArm, dt);
  J.forearmL.rotation.x = damp(J.forearmL.rotation.x, wantForeL, kFore, dt);
  J.forearmR.rotation.x = damp(J.forearmR.rotation.x, wantForeR, kFore, dt);
  J.forearmL.rotation.y = damp(J.forearmL.rotation.y, 0, k, dt);
  J.forearmR.rotation.y = damp(J.forearmR.rotation.y, 0, k, dt);
  J.forearmL.rotation.z = damp(J.forearmL.rotation.z, 0, k, dt);
  J.forearmR.rotation.z = damp(J.forearmR.rotation.z, 0, k, dt);
  if (J.handL) {
    J.handL.rotation.x = damp(J.handL.rotation.x, cp.handLPitch ?? -0.25, kHand, dt);
    J.handL.rotation.y = damp(J.handL.rotation.y, 0, k, dt);
    J.handL.rotation.z = damp(J.handL.rotation.z, 0, k, dt);
  }
  if (J.handR) {
    J.handR.rotation.x = damp(J.handR.rotation.x, cp.handRPitch ?? -0.25, kHand, dt);
    J.handR.rotation.y = damp(J.handR.rotation.y, 0, k, dt);
    J.handR.rotation.z = damp(J.handR.rotation.z, 0, k, dt);
  }
  const wantClaw = cp.clawCurl ?? (isVictim ? -0.45 : 0.95);
  if (J.clawL) J.clawL.rotation.x = damp(J.clawL.rotation.x, wantClaw, 25, dt);
  if (J.clawR) J.clawR.rotation.x = damp(J.clawR.rotation.x, wantClaw, 25, dt);

  const tailJoints = [J.tail1, J.tail2, J.tail3, J.tail4, J.tail5];
  const tailFreq = isVictim ? 14.5 : 7.0;
  const tailAmp = isVictim ? 0.1 + 0.34 * fight : 0.28;
  for (let i = 0; i < 5; i++) {
    const tj = tailJoints[i];
    if (!tj) continue;
    const tyaw = (Math.sin(t * tailFreq - i * 0.55) * (tailAmp + i * 0.09 * fight) - ty * 0.35 - hitY * (0.2 + i * 0.1)) * (1 - shellTuck);
    const tpitch = lerp(-0.06 + Math.cos(t * (tailFreq * 0.7) - i * 0.4) * 0.09 + hitP * (0.1 + i * 0.07), -0.22, shellTuck);
    tj.rotation.y = damp(tj.rotation.y, tyaw, 16 - i * 1.3, dt);
    tj.rotation.x = damp(tj.rotation.x, tpitch, 14, dt);
  }

  if (shellTuck > 0.02) {
    applyTortoiseHindLegShellTuck(fighter, J, shellTuck, dt);
  } else if ((fighter.y || 0) < 0.85 && Math.abs(cp.pelvisPitch || 0) < 0.65 && Math.abs(cp.pelvisRoll || 0) < 0.65 && (cp.pelvisY || 0) > -2.8) {
    stepPlantedGait(fighter, dt, null);
    applyPlantedLegIK(fighter);
    // Feather out hyper-folded two-bone leg IK when a victim's pelvis is crushed deep (`pelvisY < -1.05`)
    // so thighs splay naturally across the asphalt with zero hip/groin radial vertex fan-pinching!
    const crushDepth = -(cp.pelvisY || 0);
    if (crushDepth > 1.35) {
      const splayW = smoother(clamp((crushDepth - 1.35) / 0.85, 0, 1)) * 0.65;
      const kick = isVictim ? Math.sin(t * 18) * 0.12 * splayW * fight : 0;
      J.hipL.rotation.x = lerp(J.hipL.rotation.x, -0.44 + kick, splayW);
      J.hipR.rotation.x = lerp(J.hipR.rotation.x, -0.4 - kick, splayW);
      J.hipL.rotation.z = lerp(J.hipL.rotation.z, 0.26, splayW);
      J.hipR.rotation.z = lerp(J.hipR.rotation.z, -0.26, splayW);
      J.kneeL.rotation.x = lerp(J.kneeL.rotation.x, 0.92, splayW);
      J.kneeR.rotation.x = lerp(J.kneeR.rotation.x, 0.88, splayW);
      if (J.ankleL) J.ankleL.rotation.x = lerp(J.ankleL.rotation.x, -0.22, splayW);
      if (J.ankleR) J.ankleR.rotation.x = lerp(J.ankleR.rotation.x, -0.22, splayW);
    }
  } else {
    const kick = isVictim ? Math.sin(t * 13.4) * 0.5 * (0.25 + 0.75 * fight) : 0;
    J.hipL.rotation.x = damp(J.hipL.rotation.x, (cp.legLPitch ?? -0.52) + kick, k, dt);
    J.hipR.rotation.x = damp(J.hipR.rotation.x, (cp.legRPitch ?? -0.52) - kick, k, dt);
    J.hipL.rotation.z = damp(J.hipL.rotation.z, isVictim ? 0.26 : 0.14, k, dt);
    J.hipR.rotation.z = damp(J.hipR.rotation.z, isVictim ? -0.26 : -0.14, k, dt);
    J.kneeL.rotation.x = damp(J.kneeL.rotation.x, 0.72 - kick * 0.45, k, dt);
    J.kneeR.rotation.x = damp(J.kneeR.rotation.x, 0.72 + kick * 0.45, k, dt);
    if ((fighter.y || 0) < 0.1) snapGaitFeet(fighter);
  }

  enforce3DGroundFloor(fighter);
  applyCoupledArmIK(fighter);
}
