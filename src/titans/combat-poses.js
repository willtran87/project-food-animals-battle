// @ts-check
/**
 * Species-Specific Combat Strike Choreography, Missing Move Archetypes (`launcher`, `backstep`, `wakeup`),
 * True 3D Directional Hit Reactions, and Grounded Topple Struggles (`src/titans/combat-poses.js`).
 */
import { clamp, lerp } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { applyDirectionalHitZonePose, coilHold, crispStrike } from './anim-curves.js';
import {
  applyClinchAttemptPose,
  applyFinisherOrRipostePose,
  applySignatureBreathPose,
  applySpeciesChargeOrApexPose,
  applyWakeupRoarPose,
} from './apex-poses.js';
import { heavySettle } from './grapple-anim.js';

/** @param {number} t @param {number} lag */
const whip = (t, lag) => coilHold(t, lag);

/** @param {number} t @param {number} lag */
const snapWhip = (t, lag) => crispStrike(t, lag);

/** Subtle post-impact kinetic overshoot wave (`0 -> +peak -> 0`) during `active` follow-through. @param {number} pNorm */
function impactOvershoot(pNorm) {
  if (pNorm < 0.35) return 0;
  return Math.sin(clamp((pNorm - 0.35) / 0.65, 0, 1) * Math.PI) * 0.16;
}

/**
 * Evaluate directional hit recoil, grounded topple struggles, defensive guards, and species-bespoke
 * 4-phase (`tell -> commit -> active -> recovery`) combat moves onto pose `P`.
 *
 * @param {any} fighter
 * @param {{ curY: number, knockSpeed: number, pNorm: number, evalTime?: number }} ctx
 * @param {any} P
 */
export function applyReactionOrCombatPose(fighter, ctx, P) {
  const id = fighter.spec.id;
  const isTortoise = id === 'sandwich_tortoise';
  const isYeti = id === 'yogurt_yeti';
  const isBasilisk = id === 'boba_basilisk';
  const isMantis = id === 'melon_mint_mantis';
  const t = ctx.evalTime ?? (fighter.animTime || 0);
  const { curY, knockSpeed, pNorm } = ctx;
  const mv = fighter.currentMove;

  if ((fighter.wallSplatTimer || 0) > 0) {
    const sp = clamp((fighter.wallSplatTimer || 0) / 0.5, 0, 1);
    P.pelvisY -= 1.72 * sp;
    P.wantSquashY = 0.86;
    P.spinePitch = -0.36 * sp;
    P.torsoPitch = -0.45 * sp;
    P.headPitch = 0.36 * sp;
    P.armLPitch = -0.98 * sp;
    P.armRPitch = -0.98 * sp;
    P.armLRoll = 1.08 * sp;
    P.armRRoll = -1.08 * sp;
    P.clawLCurl = -0.45;
    P.clawRCurl = -0.45;
    P.jawOpen = 0.88 * sp;
    return;
  }

  if ((fighter.recoilTimer || 0) > 0) {
    // True 3D Directional Recoil + Hit-Zone Anatomy Decomposition (`high` / `gut` / `flank` / `low` / `rear`)!
    const rc = smoother(clamp((fighter.recoilTimer || 0) / 0.65, 0, 1));
    const relSigned = fighter.lastHitPopup?.relSigned ?? (fighter.slot % 2 === 0 ? 0.5 : -0.5);
    const sideDir = Math.abs(relSigned) > 0.12 ? -Math.sign(relSigned) : fighter.slot % 2 === 0 ? -1 : 1;
    const isRearHit = Math.abs(relSigned) > 2.1;
    const pitchSign = isRearHit ? 1 : -1;

    P.pelvisY -= 0.78 * rc;
    P.pelvisPitch = 0.06 * pitchSign * rc;
    P.spinePitch = 0.11 * pitchSign * rc;
    P.torsoPitch = 0.16 * pitchSign * rc;
    P.spineYaw = 0.2 * sideDir * rc;
    P.torsoYaw = 0.34 * sideDir * rc;
    P.torsoRoll = 0.14 * sideDir * rc;
    P.neck1Pitch = 0.11 * pitchSign * rc;
    P.headPitch = 0.16 * pitchSign * rc;
    P.headYaw = 0.28 * sideDir * rc;
    P.armLPitch = -0.68 * rc;
    P.armRPitch = -0.58 * rc;
    P.armLRoll = (0.58 + sideDir * 0.16) * rc;
    P.armRRoll = (-0.58 + sideDir * 0.16) * rc;
    P.foreLPitch = -0.78 * rc;
    P.foreRPitch = -0.72 * rc;
    P.clawLCurl = -0.28 * rc;
    P.clawRCurl = -0.28 * rc;
    P.jawOpen = 0.78 * rc;
    applyDirectionalHitZonePose(fighter, P, rc * 0.45);
    return;
  }

  if (fighter.phase === 'brace') {
    const pFlash = smoother(clamp((fighter.parryFlashTimer || 0) / 0.24, 0, 1));
    P.wantSquashY = 0.91 - pFlash * 0.04;
    if (isTortoise) {
      // Armored Snapping-Turtle Bunker Guard: elbows braced tight, forearms crossed inward in front of plastron!
      P.pelvisY -= 1.48 + pFlash * 0.38;
      P.pelvisYaw = 0.38 + pFlash * 0.16;
      P.spinePitch = 0.18 + pFlash * 0.08;
      P.spineYaw = 0.08 + pFlash * 0.04;
      P.torsoPitch = 0.22 + pFlash * 0.1;
      P.torsoYaw = 0.12 + pFlash * 0.05;
      P.clavLYaw = -0.28;
      P.clavRYaw = 0.28;
      P.armLPitch = -0.44 - pFlash * 0.18;
      P.armRPitch = -0.34 - pFlash * 0.14;
      P.armLYaw = -0.34;
      P.armRYaw = 0.34;
      P.armLRoll = 0.38 + pFlash * 0.08;
      P.armRRoll = -0.42 - pFlash * 0.08;
      P.foreLPitch = -1.62 - pFlash * 0.16;
      P.foreRPitch = -1.54 - pFlash * 0.14;
      P.foreLRoll = -0.72;
      P.foreRRoll = 0.68;
      P.handLPitch = -0.28;
      P.handRPitch = -0.26;
      P.clawLCurl = 0.94;
      P.clawRCurl = 0.94;
      P.neck1Pitch = -0.26 - pFlash * 0.12;
      P.neck2Pitch = 0.2 + pFlash * 0.08;
      P.neck1Yaw = -0.28 - pFlash * 0.14;
      P.neck2Yaw = -0.24 - pFlash * 0.12;
      P.headPitch = 0.16;
      P.browPitch = 0.38;
    } else if (isMantis) {
      // Clean Samurai Cross-Scythe Parry Wall held proudly in front of the thorax (zero face/chest clipping!)
      P.pelvisY -= 1.28 + pFlash * 0.34;
      P.spinePitch = 0.16 + pFlash * 0.08;
      P.torsoPitch = 0.2 + pFlash * 0.1;
      P.torsoYaw = -0.14;
      P.clavLYaw = -0.26 - pFlash * 0.12;
      P.clavRYaw = 0.26 + pFlash * 0.12;
      P.armLPitch = -1.14 - pFlash * 0.18;
      P.armRPitch = -1.22 - pFlash * 0.18;
      P.armLYaw = -0.2;
      P.armRYaw = 0.2;
      P.armLRoll = 0.28 + pFlash * 0.08;
      P.armRRoll = -0.28 - pFlash * 0.08;
      P.foreLPitch = -1.56;
      P.foreRPitch = -1.62;
      P.foreLRoll = -0.34;
      P.foreRRoll = 0.34;
      P.handLPitch = 0.28;
      P.handRPitch = 0.28;
      P.clawLCurl = 1.02;
      P.clawRCurl = 1.02;
      P.headPitch = -0.18;
      P.headYaw = 0.12;
      P.browPitch = 0.42;
    } else if (isYeti) {
      // True Silverback Peek-a-Boo Crystal-Gauntlet Boxer Guard: massive cryo-gauntlets angled inward shielding jaw & strawberry heart!
      P.pelvisY -= 1.38 + pFlash * 0.38;
      P.spinePitch = 0.18 + pFlash * 0.08;
      P.torsoPitch = 0.22 + pFlash * 0.1;
      P.torsoYaw = -0.16;
      P.clavLYaw = -0.32 - pFlash * 0.14;
      P.clavRYaw = 0.32 + pFlash * 0.14;
      P.armLPitch = -0.62 - pFlash * 0.18;
      P.armRPitch = -0.74 - pFlash * 0.2;
      P.armLYaw = -0.36;
      P.armRYaw = 0.36;
      P.armLRoll = 0.38 + pFlash * 0.08;
      P.armRRoll = -0.38 - pFlash * 0.08;
      P.foreLPitch = -1.82 - pFlash * 0.12;
      P.foreRPitch = -1.88 - pFlash * 0.12;
      P.foreLRoll = -0.68;
      P.foreRRoll = 0.68;
      P.handLPitch = -0.24;
      P.handRPitch = -0.24;
      P.clawLCurl = 1.06;
      P.clawRCurl = 1.06;
      P.headPitch = -0.14;
      P.headYaw = 0.14;
      P.browPitch = 0.4;
    } else {
      // Coiled 3-Headed Hydra Dragon Phalanx Brace: elbows tight at flanks, forearms crossed sharply inward over cream chest!
      P.pelvisY -= 1.34 + pFlash * 0.36;
      P.spinePitch = 0.16 + pFlash * 0.08;
      P.torsoPitch = 0.2 + pFlash * 0.1;
      P.torsoYaw = 0.14;
      P.clavLYaw = -0.28 - pFlash * 0.1;
      P.clavRYaw = 0.28 + pFlash * 0.1;
      P.armLPitch = -0.32 - pFlash * 0.14;
      P.armRPitch = -0.44 - pFlash * 0.16;
      P.armLYaw = -0.36;
      P.armRYaw = 0.36;
      P.armLRoll = 0.44 + pFlash * 0.08;
      P.armRRoll = -0.44 - pFlash * 0.08;
      P.foreLPitch = -1.72 - pFlash * 0.14;
      P.foreRPitch = -1.78 - pFlash * 0.14;
      P.foreLRoll = -0.74;
      P.foreRRoll = 0.74;
      P.handLPitch = -0.32;
      P.handRPitch = -0.34;
      P.clawLCurl = 0.98;
      P.clawRCurl = 0.98;
      P.headPitch = -0.16;
      P.browPitch = 0.38;
    }
    return;
  }

  if (fighter.phase === 'heave') {
    const bell = Math.sin(pNorm * Math.PI);
    const isWakeRoll = (fighter.wakeupArmorTimer || 0) > 0.25;
    P.pelvisY -= (isWakeRoll ? 2.15 : 1.38) * bell;
    P.wantSquashY = 1 - (isWakeRoll ? 0.16 : 0.1) * bell;
    P.spinePitch = isWakeRoll ? 0.48 * bell + 0.18 : 0.2;
    P.torsoPitch = isWakeRoll ? 0.56 * bell + 0.22 : 0.24;
    P.headPitch = -0.24;
    // Athletic forward-driving Kaiju dash crouch (NO backward Naruto-airplane arms!)
    P.armLPitch = isMantis ? -1.18 : isWakeRoll ? -0.96 : -0.74;
    P.armRPitch = isMantis ? -1.04 : isWakeRoll ? -0.82 : -0.56;
    P.armLRoll = isMantis ? 0.44 : 0.46;
    P.armRRoll = isMantis ? -0.44 : -0.46;
    P.foreLPitch = isMantis ? -1.36 : -0.86;
    P.foreRPitch = isMantis ? -1.32 : -0.94;
    P.clawLCurl = 0.82;
    P.clawRCurl = 0.86;
    P.jawOpen = 0.36;
    return;
  }

  if (fighter.phase === 'toppled') {
    // 3-Stage Grounded Kaiju Topple: Asymmetric Hip Crash -> Forearm Push Struggle -> Heavy Recovery Rise!
    const elapsed = fighter.phaseTime || 0;
    const dur = Math.max(1.5, fighter.phaseDur || 5.0);
    const crashK = smoother(clamp(elapsed / 0.44, 0, 1));
    const riseK = elapsed > dur - 0.72 ? smoother(clamp((elapsed - (dur - 0.72)) / 0.72, 0, 1)) : 0;
    const downW = crashK * (1 - riseK * 0.82);
    const side = fighter.slot % 2 === 0 ? 1 : -1;
    const struggle = Math.sin(t * 6.2) * (1 - riseK);
    const headShake = Math.sin(t * 11.5) * 0.18 * (1 - riseK);

    P.pelvisY -= 2.75 * downW;
    P.wantSquashY = 1 - 0.12 * downW;
    P.pelvisPitch = 0.34 * downW;
    P.pelvisRoll = side * 0.38 * downW;
    P.spinePitch = (0.36 - Math.max(0, struggle) * 0.14) * downW;
    P.spineRoll = side * 0.28 * downW;
    P.torsoPitch = (0.42 - Math.max(0, struggle) * 0.22) * downW;
    P.torsoRoll = side * 0.24 * downW;
    P.neck1Pitch = 0.22 * downW;
    P.headPitch = (0.28 - Math.max(0, struggle) * 0.2) * downW;
    P.headYaw = headShake * downW;
    P.headRoll = side * 0.22 * downW;
    // Planted forearms trying to push the 180,000-ton body back up off the street
    P.armLPitch = (-0.82 + struggle * 0.22) * downW;
    P.armRPitch = (-0.74 - struggle * 0.18) * downW;
    P.armLRoll = (0.48 + side * 0.15) * downW;
    P.armRRoll = (-0.48 + side * 0.15) * downW;
    P.foreLPitch = (-0.68 - Math.max(0, struggle) * 0.28) * downW;
    P.foreRPitch = (-0.68 - Math.max(0, struggle) * 0.28) * downW;
    P.clawLCurl = -0.34 * downW;
    P.clawRCurl = -0.34 * downW;
    P.jawOpen = 0.56 * downW + Math.max(0, struggle) * 0.22;
    return;
  }

  if (mv && (fighter.phase === 'tell' || fighter.phase === 'commit' || fighter.phase === 'active' || fighter.phase === 'recovery')) {
    const isWindup = fighter.phase === 'tell' || fighter.phase === 'commit';
    // Deep coil during `tell` (`0 -> 0.90`), followed by a taut Apex Suspension Hold (`0.90 -> 1.0`) during `commit`!
    const windT = fighter.phase === 'tell' ? pNorm * 0.9 : 0.9 + Math.min(1, pNorm / 0.65) * 0.1;
    const apexTremor = fighter.phase === 'commit' ? Math.sin(t * 36) * 0.072 * (0.35 + pNorm * 0.65) : 0;
    const over = fighter.phase === 'active' ? impactOvershoot(pNorm) : 0;
    const whiffLagHold = fighter.moveHitConfirmed ? 0.38 : 0.56;
    P.browPitch = 0.42;

    if (
      mv.kind !== 'breath' &&
      !mv.leapHeight &&
      mv.id !== 'wakeup_roar' &&
      mv.id !== 'backstep' &&
      !(isTortoise && mv.kind === 'apex_starter')
    ) {
      P.pelvisY -= isWindup ? 0.42 * smoother(windT) : fighter.phase === 'active' ? 0.56 : 0.48 * heavySettle(pNorm, whiffLagHold);
      P.pelvisZ += isWindup
        ? -0.86 * smoother(windT)
        : fighter.phase === 'active'
          ? lerp(-0.82, 1.68, snapWhip(pNorm, 0)) + over * 0.78
          : 1.08 * heavySettle(pNorm, whiffLagHold);
    }

    // A. DEDICATED ASYMMETRIC WAKE-UP SHOCKWAVE ROAR (`wakeup_roar`)
    if (mv.id === 'wakeup_roar') {
      applyWakeupRoarPose(fighter, { isWindup, windT, pNorm }, P);
      return;
    }

    // B. DEDICATED RISING LAUNCHER (`L -> H` Skyward Uppercut / Scythe Scoop / Jaw Upswing!)
    if (mv.id === 'launcher') {
      if (isWindup) {
        const w0 = whip(windT, 0.0);
        const w1 = whip(windT, 0.12);
        // Athletic uppercut dip: head stays locked forward on rival, power arm cocks low beside hip (ZERO +102° dirt faceplant!)
        P.pelvisY -= 1.08 * w0;
        P.wantSquashY = 1 - 0.1 * w0;
        P.pelvisPitch = 0.08 * w0;
        P.pelvisYaw = -0.22 * w0;
        P.spinePitch = 0.14 * w0;
        P.torsoPitch = 0.18 * w0 + apexTremor;
        P.torsoYaw = (isMantis ? -0.26 : -0.44) * w0;
        P.neck1Pitch = -0.14 * w0;
        P.headPitch = -0.32 * w0;
        P.headYaw = (isMantis ? 0.24 : 0.42) * w0;
        P.armRPitch = (isMantis ? -0.46 : 0.34) * w1 + apexTremor;
        P.armLPitch = isMantis ? -0.92 * w1 : -0.78 * w0;
        P.armLYaw = -0.28 * w0;
        P.armRYaw = 0.22 * w1;
        P.armRRoll = -0.58 * w1;
        P.armLRoll = 0.44 * w1;
        P.foreRPitch = -1.26 * w1;
        P.foreLPitch = isMantis ? -1.48 * w1 : -1.16 * w0;
        P.foreLRoll = -0.44 * w0;
        P.foreRRoll = 0.32 * w1;
        P.clawRCurl = 0.98;
        P.clawLCurl = 0.92;
        P.jawOpen = 0.64 * w0;
      } else if (fighter.phase === 'active') {
        const w0 = snapWhip(pNorm, 0.0);
        const w1 = snapWhip(pNorm, 0.08);
        const w2 = snapWhip(pNorm, 0.16);
        // Grounded rising Shoryuken uppercut / twin-scythe sky-scoop (ZERO -84° backward fall or airborne leg!)
        P.pelvisY += lerp(-0.98, 0.28, w0);
        P.wantSquashY = lerp(0.9, 1.09, w0);
        P.pelvisPitch = lerp(0.08, -0.05, w0);
        P.spinePitch = lerp(0.14, -0.08, w0);
        P.torsoPitch = lerp(0.18, -0.1, w0) - over * 0.35;
        P.torsoYaw = isMantis ? 0 : lerp(-0.44, 0.38, w0);
        P.neck1Pitch = isBasilisk ? -0.14 * w0 : -0.06 * w0;
        P.headPitch = -0.14 * w0;
        P.headYaw = isMantis ? 0 : -0.3 * w0;
        P.armRPitch = lerp(isMantis ? -0.46 : 0.34, isMantis ? -2.04 : -2.16, w1) - over * 0.35;
        P.armLPitch = isMantis ? lerp(-0.92, -1.92, w1) - over * 0.3 : -0.68;
        P.armRYaw = lerp(0.22, -0.1, w1);
        P.armLYaw = isMantis ? -0.12 : -0.28;
        P.armRRoll = isMantis ? -0.52 : -0.46;
        P.armLRoll = isMantis ? 0.52 : 0.54;
        P.foreRPitch = lerp(-1.26, -0.56, w2);
        P.foreLPitch = isMantis ? lerp(-1.48, -0.58, w2) : -1.16;
        P.foreRRoll = 0.24;
        P.foreLRoll = -0.34;
        P.clawRCurl = isMantis ? 0.65 : 0.98;
        P.jawOpen = 0.92;
      } else {
        const r = heavySettle(pNorm, 0.3);
        P.pelvisY += 0.22 * r;
        P.torsoPitch = -0.1 * r;
        P.armRPitch = -1.78 * r - 0.45 * (1 - r);
        if (isMantis) P.armLPitch = -1.68 * r - 0.72 * (1 - r);
      }
      return;
    }

    // C. DEDICATED RETREATING BACK-STEP COUNTER (`Back + Atk`)
    if (mv.id === 'backstep') {
      if (isWindup) {
        const w = whip(windT, 0.0);
        P.pelvisY -= 0.78 * w;
        P.pelvisZ -= 1.05 * w;
        P.spinePitch = -0.08 * w;
        P.torsoPitch = -0.1 * w;
        P.torsoYaw = 0.46 * w + apexTremor;
        P.headYaw = -0.36 * w;
        P.armLPitch = -0.78 * w;
        P.armRPitch = -1.26 * w;
        P.armRYaw = -0.22 * w;
        P.armLRoll = 0.54 * w;
        P.armRRoll = -0.78 * w;
        P.foreLPitch = -1.16 * w;
        P.foreRPitch = -1.12 * w;
        P.jawOpen = 0.52 * w;
      } else if (fighter.phase === 'active') {
        const w0 = snapWhip(pNorm, 0.0);
        const w1 = snapWhip(pNorm, 0.1);
        P.pelvisY -= 0.72;
        P.pelvisZ -= 0.95 * (1 - pNorm * 0.4);
        P.spinePitch = 0.06;
        P.torsoPitch = 0.14;
        P.torsoYaw = lerp(0.46, -0.54, w0) - over * 0.45;
        P.headYaw = lerp(-0.36, 0.42, w0);
        P.armRPitch = lerp(-1.26, -1.04, w1);
        P.armRYaw = lerp(-0.22, 0.24, w1);
        P.armRRoll = lerp(-0.78, -0.18, w1);
        P.foreRPitch = lerp(-1.12, -0.32, w1);
        P.foreRRoll = lerp(0.24, -0.4, w1);
        P.armLPitch = -0.64;
        P.armLRoll = 0.56;
        P.foreLPitch = -1.12;
        P.jawOpen = 0.82;
      } else {
        const r = heavySettle(pNorm, 0.25);
        P.torsoYaw = -0.48 * r;
        P.armRPitch = -0.78 * r;
      }
      return;
    }

    // D. MOMENTUM STAMPEDE SMASH (`charge_smash` — Species-Distinct Battering Ram / Cryo-Lariat / Hydra Ram / Scythe Blitz!)
    if (mv.id === 'charge_smash') {
      if (isWindup) {
        const w = whip(windT, 0.0);
        const wArm = whip(windT, 0.08);
        P.pelvisY -= 0.96 * w;
        P.wantSquashY = 1 - 0.09 * w;
        P.pelvisPitch = 0.08 * w;
        P.spinePitch = 0.16 * w;
        P.torsoPitch = 0.2 * w + apexTremor;
        P.neck1Pitch = -0.12 * w;
        P.headPitch = -0.28 * w;
        if (isTortoise) {
          // Armored shoulder-battering ram crouch: left shoulder & clawed guard tucked inward, right claw coiled wide!
          P.pelvisYaw = 0.22 * w;
          P.spineYaw = 0.12 * w;
          P.torsoYaw = 0.18 * w;
          P.headYaw = -0.26 * w;
          P.clavLYaw = -0.28 * wArm;
          P.armLPitch = -0.92 * wArm + apexTremor;
          P.armRPitch = -0.22 * wArm;
          P.armLYaw = -0.34 * wArm;
          P.armRYaw = 0.22 * wArm;
          P.armLRoll = 0.42 * wArm;
          P.armRRoll = -0.66 * wArm;
          P.foreLPitch = -1.22 * wArm;
          P.foreRPitch = -1.04 * wArm;
          P.foreLRoll = -0.52 * wArm;
          P.foreRRoll = 0.36 * wArm;
        } else if (isMantis) {
          // Asymmetric samurai jet-blitz draw: right scythe drawn high over shoulder, left scythe guarding forward!
          P.torsoYaw = -0.34 * w;
          P.headYaw = 0.32 * w;
          P.armLPitch = -0.98 * wArm + apexTremor;
          P.armRPitch = -0.68 * wArm + apexTremor;
          P.armLYaw = -0.38 * wArm;
          P.armRYaw = 0.24 * wArm;
          P.armLRoll = 0.38 * wArm;
          P.armRRoll = -0.84 * wArm;
          P.foreLPitch = -1.52 * wArm;
          P.foreRPitch = -1.68 * wArm;
          P.foreLRoll = -0.44 * wArm;
          P.foreRRoll = 0.34 * wArm;
        } else if (isBasilisk) {
          // Predatory 3-head dragon ram crouch with wide-raised raking foreclaws!
          P.torsoYaw = -0.24 * w;
          P.headYaw = 0.22 * w;
          P.armLPitch = -0.74 * wArm + apexTremor;
          P.armRPitch = -0.64 * wArm;
          P.armLYaw = -0.24 * wArm;
          P.armRYaw = 0.24 * wArm;
          P.armLRoll = 0.64 * wArm;
          P.armRRoll = -0.62 * wArm;
          P.foreLPitch = -1.16 * wArm;
          P.foreRPitch = -1.14 * wArm;
          P.foreLRoll = -0.42 * wArm;
          P.foreRRoll = 0.42 * wArm;
        } else {
          // Silverback Yeti cryo-lariat ram: chest & roaring face open to camera, left lariat arm cocked wide!
          P.spineYaw = 0.22 * w;
          P.torsoYaw = 0.32 * w + apexTremor;
          P.headYaw = -0.28 * w;
          P.armLPitch = -0.78 * wArm + apexTremor;
          P.armRPitch = -1.06 * wArm;
          P.armLYaw = -0.24 * wArm;
          P.armRYaw = 0.3 * wArm;
          P.armLRoll = 0.78 * wArm;
          P.armRRoll = -0.46 * wArm;
          P.foreLPitch = -1.02 * wArm;
          P.foreRPitch = -1.18 * wArm;
          P.foreLRoll = -0.44 * wArm;
          P.foreRRoll = 0.46 * wArm;
        }
        P.clawLCurl = 0.94;
        P.clawRCurl = 0.96;
        P.jawOpen = 0.74 * w;
      } else if (fighter.phase === 'active') {
        const w = snapWhip(pNorm, 0.0);
        P.pelvisY -= 1.32;
        P.wantSquashY = 1.08 - 0.14 * pNorm;
        P.pelvisPitch = 0.1;
        P.spinePitch = 0.14;
        P.torsoPitch = 0.18 + over * 0.45;
        P.headPitch = -0.22;
        if (isTortoise) {
          P.pelvisYaw = lerp(0.24, -0.2, w);
          P.spineYaw = lerp(0.14, -0.12, w);
          P.torsoYaw = lerp(0.18, -0.18, w);
          P.armLPitch = lerp(-0.96, -0.58, w);
          P.armRPitch = lerp(-0.48, -0.84, w);
          P.armLRoll = lerp(0.36, 0.58, w);
          P.armRRoll = lerp(-0.52, -0.44, w);
          P.foreLPitch = -1.04;
          P.foreRPitch = -0.92;
          P.foreLRoll = -0.42;
          P.foreRRoll = 0.42;
        } else if (isMantis) {
          // Clean twin-scythe outward-to-forward blitz shear (ZERO chest/belly clipping!)
          P.torsoYaw = lerp(-0.28, 0.3, w) + over * 0.4;
          P.armLPitch = lerp(-1.16, -0.78, w);
          P.armRPitch = lerp(-1.36, -0.64, w);
          P.armLRoll = lerp(0.68, 0.2, w);
          P.armRRoll = lerp(-0.72, -0.18, w);
          P.foreLPitch = lerp(-1.36, -0.56, w);
          P.foreRPitch = lerp(-1.4, -0.44, w);
          P.foreLRoll = -0.32;
          P.foreRRoll = 0.32;
          P.headYaw = -0.22 * w;
        } else if (isBasilisk) {
          // Wide 3-head forward dragon ram with coiled raking foreclaws (ZERO sideways stacked head lump!)
          P.spineYaw = lerp(-0.18, 0.16, w);
          P.torsoYaw = lerp(-0.22, 0.2, w);
          P.headYaw = -0.14 * w;
          P.armLPitch = lerp(-0.78, -0.54, w);
          P.armRPitch = lerp(-0.64, -0.82, w);
          P.armLRoll = 0.56;
          P.armRRoll = -0.52;
          P.foreLPitch = -1.24;
          P.foreRPitch = -1.16;
          P.foreLRoll = -0.46;
          P.foreRRoll = 0.46;
        } else {
          // Heroic Silverback Cryo-Lariat Smash: keeps Yeti's roaring face, strawberry heart & sweeping crystal gauntlet open to camera!
          P.spineYaw = lerp(0.24, -0.18, w);
          P.torsoYaw = lerp(0.36, -0.26, w) - over * 0.24;
          P.headYaw = lerp(-0.26, 0.22, w);
          P.armLPitch = lerp(-0.84, -1.36, w) + over * 0.42;
          P.armRPitch = lerp(-1.12, -0.58, w);
          P.armLRoll = lerp(0.76, 0.22, w);
          P.armRRoll = -0.54;
          P.armLYaw = lerp(-0.22, -0.58, w);
          P.armRYaw = 0.28;
          P.foreLPitch = lerp(-0.96, -0.56, w);
          P.foreRPitch = -1.18;
          P.foreLRoll = -0.52;
          P.foreRRoll = 0.44;
        }
        P.clawLCurl = 0.96;
        P.clawRCurl = 0.96;
        P.jawOpen = 0.92;
      } else {
        const r = heavySettle(pNorm, 0.36);
        P.pelvisY -= 1.18 * r;
        P.spinePitch = 0.24 * r;
        P.torsoPitch = 0.32 * r;
        P.torsoYaw = (isTortoise ? -0.2 : 0.44) * r;
      }
      return;
    }

    // E. ASYMMETRIC 3RD-HIT COMBO FINISHER, DASH-STRIKE & PARRY RIPOSTE
    if (mv.id === 'combo_finisher' || mv.id === 'dash_attack' || mv.id === 'riposte') {
      applyFinisherOrRipostePose(fighter, { isWindup, windT, pNorm, apexTremor, over }, P);
      return;
    }

    // F. OPENING & 2ND-LINK LIGHT STRIKES (`light` Right / `light_2` Left — Mirrored Athletic Hook / Scythe Slash!)
    if (mv.id === 'light_2' || mv.kind === 'light') {
      const isL = mv.id === 'light_2';
      const s = isL ? 1 : -1;
      const windArmP = isMantis ? -1.68 : isBasilisk ? -1.18 : -1.48;
      const windRoll = isMantis ? 0.94 : 0.86;
      const windFore = isMantis ? -1.32 : -1.08;
      const setArm = (/** @type {number} */ cl, /** @type {number} */ ap, /** @type {number} */ ay, /** @type {number} */ ar, /** @type {number} */ fp, /** @type {number} */ fr, /** @type {number} */ hp, /** @type {number} */ cc, /** @type {number} */ gp, /** @type {number} */ gr, /** @type {number} */ gfp) => {
        if (isL) {
          P.clavLYaw = cl; P.armLPitch = ap; P.armLYaw = ay; P.armLRoll = ar;
          P.foreLPitch = fp; P.foreLRoll = fr; P.handLPitch = hp; P.clawLCurl = cc;
          P.armRPitch = gp; P.armRRoll = gr; P.foreRPitch = gfp;
        } else {
          P.clavRYaw = cl; P.armRPitch = ap; P.armRYaw = ay; P.armRRoll = ar;
          P.foreRPitch = fp; P.foreRRoll = fr; P.handRPitch = hp; P.clawRCurl = cc;
          P.armLPitch = gp; P.armLRoll = gr; P.foreLPitch = gfp;
        }
      };
      if (isWindup) {
        const w0 = whip(windT, 0.0);
        const w1 = whip(windT, 0.12);
        const w2 = whip(windT, 0.2);
        P.pelvisY -= 0.68 * w0;
        P.spineYaw = s * (isBasilisk ? 0.24 : 0.34) * w0;
        P.torsoYaw = s * ((isBasilisk ? 0.38 : 0.54) * w0 + apexTremor);
        P.headYaw = -s * (isBasilisk ? 0.24 : 0.38) * w0;
        if (isTortoise) P.neck1Pitch = -0.2 * w0;
        setArm(s * 0.36 * w1, windArmP * w1 + apexTremor, s * 0.24 * w1, s * windRoll * w1, windFore * w2, -s * 0.28 * w2, 0.44 * w2, isTortoise ? -0.58 : 0.94, -0.58 * w0, -s * 0.56 * w0, -1.08 * w0);
        P.jawOpen = 0.55 * w0;
      } else if (fighter.phase === 'active') {
        const wHip = snapWhip(pNorm, 0.0);
        const w0 = snapWhip(pNorm, 0.06);
        const wTorso = snapWhip(pNorm, 0.11);
        const w1 = snapWhip(pNorm, 0.16);
        const w2 = snapWhip(pNorm, 0.24);
        P.pelvisY -= 0.78;
        P.pelvisYaw = s * lerp(0.18, -0.2, wHip);
        P.spineYaw = s * lerp(isBasilisk ? 0.24 : 0.34, isBasilisk ? -0.26 : -0.32, w0);
        P.torsoYaw = s * (lerp(isBasilisk ? 0.38 : 0.54, isBasilisk ? -0.42 : -0.46, wTorso) - over * 0.6);
        P.torsoPitch = 0.24;
        P.headYaw = s * lerp(-0.38, 0.46, wTorso);
        if (isTortoise) {
          P.neck1Pitch = 0.24;
          P.neck2Pitch = 0.18;
        }
        setArm(
          s * lerp(0.36, -0.34, w1),
          lerp(windArmP, isMantis ? -0.92 : -1.04, w1) + over * 0.5,
          s * lerp(0.24, isTortoise ? -0.16 : -0.34, w1),
          s * lerp(windRoll, isMantis ? 0.18 : 0.22, w1),
          lerp(windFore, -0.34, w2),
          s * lerp(-0.28, 0.44, w2),
          lerp(0.44, -0.48, w2),
          0.96,
          -0.56,
          -s * 0.58,
          -1.12
        );
        P.jawOpen = 0.82;
      } else {
        const r = heavySettle(pNorm, 0.26);
        P.pelvisY -= 0.48 * r;
        P.spineYaw = -s * 0.28 * r;
        P.torsoYaw = -s * 0.44 * r;
        const rp = -0.84 * r - (isMantis ? 0.45 * (1 - r) : 0);
        if (isL) P.armLPitch = rp;
        else P.armRPitch = rp;
      }
      return;
    }

    // H. HEAVY SIGNATURE SMASH / TAIL-MORTAR / X-SCISSOR GALE WAVE (`mv.kind === 'heavy'`)
    if (mv.kind === 'heavy') {
      if (isTortoise || isBasilisk) {
        // 230°–240° Rotational Tail-Whip & Mortar Volley!
        if (isWindup) {
          const w = smoother(windT);
          P.pelvisY -= 1.52 * w;
          P.wantSquashY = 1 - 0.11 * w;
          P.pelvisYaw = (isTortoise ? 0.36 : 0.46) * w;
          P.spinePitch = 0.18 * w;
          P.torsoPitch = 0.22 * w + apexTremor;
          P.spineYaw = (isTortoise ? 0.12 : 0.32) * w;
          P.torsoYaw = (isTortoise ? 0.16 : 0.42) * w;
          P.neck1Yaw = -0.4 * w;
          P.neck2Yaw = -0.4 * w;
          // Active counter-balancing claw coil (left arm drawn wide as counterweight, right arm braced forward!)
          P.armLPitch = (isTortoise ? -0.42 : 0.12) * w;
          P.armRPitch = -0.78 * w;
          P.armLYaw = -0.26 * w;
          P.armRYaw = 0.32 * w;
          P.armLRoll = 0.76 * w;
          P.armRRoll = -0.44 * w;
          P.foreLPitch = -1.18 * w;
          P.foreRPitch = -1.28 * w;
          P.foreLRoll = -0.38 * w;
          P.foreRRoll = 0.48 * w;
          P.clawLCurl = 0.92;
          P.clawRCurl = 0.94;
          P.jawOpen = 0.72 * w;
          for (let i = 0; i < 5; i++) {
            P.tailYaws[i] = (0.52 + i * 0.14) * whip(windT, i * 0.06) + apexTremor;
            P.tailPitches[i] = (-0.04 + i * 0.02) * w;
          }
        } else if (fighter.phase === 'active') {
          const w0 = snapWhip(pNorm, 0.0);
          const hitBounce = fighter.moveHitConfirmed ? Math.sin(clamp(pNorm * 2.2, 0, 1) * Math.PI) * 0.28 : 0;
          P.pelvisY -= 1.46;
          P.pelvisYaw = lerp(isTortoise ? 0.38 : 0.54, isTortoise ? -0.38 : -0.68, w0) + hitBounce;
          P.spinePitch = 0.24;
          P.torsoPitch = 0.28;
          P.spineYaw = lerp(isTortoise ? 0.12 : 0.36, isTortoise ? -0.14 : -0.44, w0);
          P.torsoYaw = lerp(isTortoise ? 0.16 : 0.48, isTortoise ? -0.18 : -0.58, w0);
          for (let i = 0; i < 5; i++) {
            const wi = snapWhip(pNorm, i * 0.08);
            P.tailYaws[i] = lerp(0.56, -0.82 - i * 0.1, wi) + hitBounce * (0.6 + i * 0.15);
            P.tailPitches[i] = -0.06 + Math.sin(wi * Math.PI) * 0.06;
          }
        } else {
          const r = heavySettle(pNorm, 0.36);
          P.pelvisY -= 1.32 * r;
          P.pelvisYaw = (isTortoise ? -0.36 : -0.52) * r;
          P.spineYaw = (isTortoise ? -0.12 : -0.32) * r;
          P.torsoYaw = (isTortoise ? -0.16 : -0.42) * r;
          for (let i = 0; i < 5; i++) P.tailYaws[i] = (-0.64 - i * 0.06) * r;
        }
      } else if (isMantis) {
        // Mantis Cross-Body X-Scissor Gale Wave: asymmetric samurai iaido coil -> inward X-shear wave (ZERO "W" cheerleader pose!)
        if (isWindup) {
          const w0 = whip(windT, 0.0);
          const w1 = whip(windT, 0.1);
          P.pelvisY -= 1.52 * w0;
          P.pelvisYaw = -0.22 * w0;
          P.spinePitch = 0.18 * w0;
          P.spineYaw = -0.18 * w0;
          P.torsoPitch = 0.24 * w0 + apexTremor;
          P.torsoYaw = -0.36 * w0;
          P.headPitch = -0.32 * w0;
          P.headYaw = 0.38 * w0;
          P.clavLYaw = -0.24 * w1;
          P.clavRYaw = -0.34 * w1;
          P.armLPitch = -0.96 * w1 + apexTremor;
          P.armRPitch = -0.64 * w1 + apexTremor;
          P.armLYaw = -0.42 * w1;
          P.armRYaw = 0.24 * w1;
          P.armLRoll = 0.36 * w1;
          P.armRRoll = -0.88 * w1;
          P.foreLPitch = -1.54 * w1;
          P.foreRPitch = -1.72 * w1;
          P.foreLRoll = -0.46 * w1;
          P.foreRRoll = 0.34 * w1;
          P.handLPitch = 0.36 * w1;
          P.handRPitch = 0.42 * w1;
          P.jawOpen = 0.84 * w0;
        } else if (fighter.phase === 'active') {
          const w0 = snapWhip(pNorm, 0.0);
          const w1 = snapWhip(pNorm, 0.08);
          const w2 = snapWhip(pNorm, 0.15);
          P.pelvisY -= 0.86;
          P.spinePitch = lerp(0.12, 0.24, w0);
          P.torsoPitch = lerp(0.16, 0.32, w0) + over * 0.5;
          P.torsoYaw = lerp(-0.36, 0.26, w0);
          P.headPitch = lerp(-0.28, -0.24, w0);
          P.headYaw = lerp(0.32, -0.22, w0);
          P.clavLYaw = lerp(-0.24, -0.18, w1);
          P.clavRYaw = lerp(-0.34, 0.22, w1);
          P.armLPitch = lerp(-0.96, -1.24, w1);
          P.armRPitch = lerp(-0.64, -0.66, w1);
          P.armLYaw = lerp(-0.42, -0.16, w1);
          P.armRYaw = lerp(0.24, 0.14, w1);
          P.armLRoll = lerp(0.36, -0.14, w1);
          P.armRRoll = lerp(-0.88, 0.14, w1);
          P.foreLPitch = lerp(-1.54, -0.28, w2);
          P.foreRPitch = lerp(-1.72, -0.34, w2);
          P.foreLRoll = lerp(-0.46, 0.22, w2);
          P.foreRRoll = lerp(0.34, -0.22, w2);
          P.jawOpen = 0.92;
        } else {
          const r = heavySettle(pNorm, 0.34);
          P.pelvisY -= 0.74 * r;
          P.torsoPitch = 0.28 * r;
          P.armLPitch = -1.12;
          P.armRPitch = -0.68;
          P.armLRoll = -0.12 * r;
          P.armRRoll = 0.12 * r;
        }
      } else {
        // Silverback Yeti Two-Fist Seismic Kong Ground-Pound: planted gorilla squat + coiled overhead double-hammer (ZERO -61° stiff backward lean!)
        if (isWindup) {
          const wHip = whip(windT, 0.0);
          const wArm = whip(windT, 0.1);
          const wFore = whip(windT, 0.18);
          P.pelvisY -= 1.18 * wHip;
          P.wantSquashY = 1 - 0.08 * wHip;
          P.pelvisYaw = -0.18 * wHip;
          P.spinePitch = -0.08 * wHip;
          P.torsoPitch = -0.12 * wHip + apexTremor;
          P.torsoYaw = -0.22 * wHip;
          P.armLPitch = -2.14 * wArm + apexTremor;
          P.armRPitch = -2.32 * wArm + apexTremor;
          P.armLRoll = 0.58 * wArm;
          P.armRRoll = -0.62 * wArm;
          P.foreLPitch = -1.08 * wFore;
          P.foreRPitch = -1.02 * wFore;
          P.clawLCurl = 1.05;
          P.clawRCurl = 1.05;
          P.headPitch = -0.18 * wHip;
          P.headYaw = 0.2 * wHip;
          P.jawOpen = 0.94 * wHip;
        } else if (fighter.phase === 'active') {
          const w0 = snapWhip(pNorm, 0.0);
          const w1 = snapWhip(pNorm, 0.08);
          const w2 = snapWhip(pNorm, 0.16);
          P.pelvisY -= (1.42 + over * 0.45) * w0;
          P.wantSquashY = 1 - 0.14 * w0;
          P.pelvisPitch = 0.08 * w0;
          P.spinePitch = lerp(-0.08, 0.24, w0);
          P.torsoPitch = lerp(-0.12, 0.34, w0) + over * 0.5;
          P.torsoYaw = lerp(-0.22, 0.14, w0);
          P.neck1Pitch = lerp(-0.1, -0.26, w0);
          P.headPitch = lerp(-0.18, -0.56, w0);
          P.armLPitch = lerp(-2.14, -1.04, w1) + over * 0.4;
          P.armRPitch = lerp(-2.32, -0.94, w1) + over * 0.4;
          P.armLRoll = lerp(0.58, 0.32, w1);
          P.armRRoll = lerp(-0.62, -0.32, w1);
          P.foreLPitch = lerp(-1.08, -0.38, w2);
          P.foreRPitch = lerp(-1.02, -0.34, w2);
          P.clawLCurl = 1.05;
          P.clawRCurl = 1.05;
          P.jawOpen = 0.88;
        } else {
          const r = heavySettle(pNorm, 0.42);
          P.pelvisY -= 1.28 * r;
          P.wantSquashY = 1 - 0.1 * r;
          P.spinePitch = 0.22 * r;
          P.torsoPitch = 0.3 * r;
          P.armLPitch = -0.68 * r - (isYeti ? 0.3 * (1 - r) : 0);
          P.armRPitch = -0.68 * r - (isYeti ? 0.3 * (1 - r) : 0);
        }
      }
      return;
    }

    // I. SPECIES-BESPOKE VAULTING QUAKE-LEAP (`charge_heavy`) & OVERBOIL APEX STARTER (`apex_starter`)
    if (mv.kind === 'charge_heavy' || mv.kind === 'apex_starter') {
      applySpeciesChargeOrApexPose(fighter, { curY, isWindup, windT, pNorm, apexTremor, over }, P);
      return;
    }

    // J. ASYMMETRIC CONTRAPPOSTO SIGNATURE CULINARY BREATH BEAM (`breath`)
    if (mv.kind === 'breath') {
      applySignatureBreathPose(fighter, { isWindup, windT, pNorm, apexTremor, t }, P);
      return;
    }

    // K. ASYMMETRIC PREDATORY CLINCH GRAPPLE REACH (`clinch_attempt`)
    if (mv.kind === 'clinch_attempt') {
      applyClinchAttemptPose(fighter, { isWindup, windT, pNorm, apexTremor }, P);
      return;
    }
  } else if (knockSpeed > 6.5) {
    const sk = clamp((knockSpeed - 6.5) / 14.0, 0, 1);
    P.pelvisY -= 1.25 * sk;
    P.wantSquashY = 1 - 0.07 * sk;
    P.spinePitch += 0.24 * sk;
    P.torsoPitch += 0.32 * sk;
    P.armLPitch = -0.65 * sk;
    P.armRPitch = -0.65 * sk;
    P.armLRoll = 0.75 * sk;
    P.armRRoll = -0.75 * sk;
    P.headPitch = 0.2 * sk;
    P.jawOpen = Math.max(P.jawOpen, 0.45 * sk);
  }
}
