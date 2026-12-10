// @ts-check
/**
 * Species-Specific Combat Strike Choreography, Missing Move Archetypes (`launcher`, `backstep`, `wakeup`),
 * True 3D Directional Hit Reactions, and Grounded Topple Struggles (`src/titans/combat-poses.js`).
 */
import { clamp, lerp } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { ballisticSnap, heavySettle } from './grapple-anim.js';

/** @param {number} t @param {number} lag */
const whip = (t, lag) => smoother(clamp((t - lag) / Math.max(0.05, 1 - lag), 0, 1));

/** @param {number} t @param {number} lag */
const snapWhip = (t, lag) => ballisticSnap(clamp((t - lag) / Math.max(0.05, 1 - lag), 0, 1));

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
 * @param {{ curY: number, knockSpeed: number, pNorm: number }} ctx
 * @param {any} P
 */
export function applyReactionOrCombatPose(fighter, ctx, P) {
  const id = fighter.spec.id;
  const isTortoise = id === 'sandwich_tortoise';
  const isYeti = id === 'yogurt_yeti';
  const isBasilisk = id === 'boba_basilisk';
  const isMantis = id === 'melon_mint_mantis';
  const t = fighter.animTime || 0;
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
    // True 3D Directional Recoil driven by `lastHitPopup.relSigned` (whips AWAY from incoming strike side!)
    const rc = smoother(clamp((fighter.recoilTimer || 0) / 0.65, 0, 1));
    const relSigned = fighter.lastHitPopup?.relSigned ?? (fighter.slot % 2 === 0 ? 0.5 : -0.5);
    const sideDir = Math.abs(relSigned) > 0.12 ? -Math.sign(relSigned) : fighter.slot % 2 === 0 ? -1 : 1;
    const isRearHit = Math.abs(relSigned) > 2.1;
    const pitchSign = isRearHit ? 1 : -1;

    P.pelvisY -= 0.98 * rc;
    P.pelvisPitch = 0.22 * pitchSign * rc;
    P.spinePitch = 0.36 * pitchSign * rc;
    P.torsoPitch = 0.52 * pitchSign * rc;
    P.spineYaw = 0.24 * sideDir * rc;
    P.torsoYaw = 0.52 * sideDir * rc;
    P.torsoRoll = 0.22 * sideDir * rc;
    P.neck1Pitch = 0.3 * pitchSign * rc;
    P.headPitch = 0.44 * pitchSign * rc;
    P.headYaw = 0.36 * sideDir * rc;
    P.armLPitch = -1.15 * rc;
    P.armRPitch = -1.15 * rc;
    P.armLRoll = (0.88 + sideDir * 0.22) * rc;
    P.armRRoll = (-0.88 + sideDir * 0.22) * rc;
    P.foreLPitch = -0.26;
    P.foreRPitch = -0.26;
    P.clawLCurl = -0.48 * rc;
    P.clawRCurl = -0.48 * rc;
    P.jawOpen = 0.82 * rc;
    return;
  }

  if (fighter.phase === 'brace') {
    const pFlash = smoother(clamp((fighter.parryFlashTimer || 0) / 0.24, 0, 1));
    P.wantSquashY = 0.92 - pFlash * 0.04;
    if (isTortoise) {
      // Armored Snapping-Turtle Shell Bunker + Defensive Neck-Retraction beneath the Toasted-Brioche Nuchal Hood!
      P.pelvisY -= 1.52 + pFlash * 0.42;
      P.pelvisYaw = 0.72 + pFlash * 0.24;
      P.spinePitch = 0.24 + pFlash * 0.1;
      P.spineYaw = 0.12 + pFlash * 0.04;
      P.torsoPitch = 0.3 + pFlash * 0.12;
      P.torsoYaw = 0.16 + pFlash * 0.05;
      P.clavLYaw = 0.34;
      P.armLPitch = -0.98 - pFlash * 0.25;
      P.armRPitch = -0.86;
      P.foreLPitch = -0.92;
      P.foreRPitch = -0.92;
      P.clawLCurl = 0.72;
      P.clawRCurl = 0.72;
      P.neck1Pitch = -0.36 - pFlash * 0.14;
      P.neck2Pitch = 0.26 + pFlash * 0.1;
      P.neck1Yaw = -0.48 - pFlash * 0.2;
      P.neck2Yaw = -0.5 - pFlash * 0.18;
      P.headPitch = 0.28;
    } else if (isMantis) {
      // Praying-Mantis X-Scissor Blade Wall
      P.pelvisY -= 1.24 + pFlash * 0.36;
      P.spinePitch = 0.18 + pFlash * 0.08;
      P.torsoPitch = 0.24 + pFlash * 0.12;
      P.clavLYaw = -0.46 - pFlash * 0.16;
      P.clavRYaw = 0.46 + pFlash * 0.16;
      P.armLPitch = -1.52 - pFlash * 0.24;
      P.armRPitch = -1.52 - pFlash * 0.24;
      P.armLRoll = -0.74 - pFlash * 0.22;
      P.armRRoll = 0.74 + pFlash * 0.22;
      P.foreLPitch = -1.38;
      P.foreRPitch = -1.38;
      P.handLPitch = -0.32;
      P.handRPitch = -0.32;
      P.clawLCurl = 1.02;
      P.clawRCurl = 1.02;
      P.browPitch = 0.38;
    } else {
      // Silverback Gauntlet Shell-Guard / Hydra Phalanx Brace
      P.pelvisY -= 1.34 + pFlash * 0.4;
      P.spinePitch = 0.24 + pFlash * 0.1;
      P.torsoPitch = 0.28 + pFlash * 0.14;
      P.clavLYaw = -0.36 - pFlash * 0.18;
      P.clavRYaw = 0.36 + pFlash * 0.18;
      P.armLPitch = -1.38 - pFlash * 0.26;
      P.armRPitch = -1.38 - pFlash * 0.26;
      P.armLRoll = -0.58 - pFlash * 0.2;
      P.armRRoll = 0.58 + pFlash * 0.2;
      P.foreLPitch = -1.22;
      P.foreRPitch = -1.22;
      P.handLPitch = -0.38;
      P.handRPitch = -0.38;
      P.clawLCurl = 0.98;
      P.clawRCurl = 0.98;
      P.browPitch = 0.34;
    }
    return;
  }

  if (fighter.phase === 'heave') {
    const bell = Math.sin(pNorm * Math.PI);
    const isWakeRoll = (fighter.wakeupArmorTimer || 0) > 0.25;
    P.pelvisY -= (isWakeRoll ? 2.35 : 1.75) * bell;
    P.wantSquashY = 1 - (isWakeRoll ? 0.18 : 0.12) * bell;
    P.spinePitch = isWakeRoll ? 0.62 * bell + 0.25 : 0.38;
    P.torsoPitch = isWakeRoll ? 0.78 * bell + 0.28 : 0.44;
    P.armLPitch = isMantis ? -1.15 : isWakeRoll ? -0.95 : 0.55;
    P.armRPitch = isMantis ? -1.15 : isWakeRoll ? -0.95 : 0.55;
    P.armLRoll = isMantis ? 0.32 : 0.72;
    P.armRRoll = isMantis ? -0.32 : -0.72;
    P.foreLPitch = isMantis ? -1.38 : -0.65;
    P.foreRPitch = isMantis ? -1.38 : -0.65;
    P.clawLCurl = 0.85;
    P.clawRCurl = 0.85;
    P.jawOpen = 0.38;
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

    if (mv.kind !== 'breath' && !mv.leapHeight && mv.id !== 'wakeup_roar' && mv.id !== 'backstep') {
      P.pelvisY -= isWindup ? 0.64 * smoother(windT) : fighter.phase === 'active' ? 0.68 : 0.62 * heavySettle(pNorm, whiffLagHold);
      P.pelvisZ += isWindup
        ? -2.02 * smoother(windT)
        : fighter.phase === 'active'
          ? lerp(-1.45, 1.82, snapWhip(pNorm, 0)) + over * 0.88
          : 1.24 * heavySettle(pNorm, whiffLagHold);
    }

    // A. DEDICATED WAKE-UP SHOCKWAVE ROAR (`wakeup_roar`)
    if (mv.id === 'wakeup_roar') {
      const w = isWindup ? smoother(windT) : fighter.phase === 'active' ? 1 : heavySettle(pNorm, 0.32);
      const burst = fighter.phase === 'active' ? 1 : 0;
      P.pelvisY -= isWindup ? 1.55 * w : (1 - burst) * 0.65 * w;
      P.wantSquashY = isWindup ? 1 - 0.12 * w : 1 + 0.15 * burst * (1 - pNorm * 0.4);
      P.spinePitch = isWindup ? 0.28 * w : -0.32 * w;
      P.torsoPitch = isWindup ? 0.36 * w : -0.44 * w;
      P.neck1Pitch = isWindup ? 0.18 * w : -0.38 * w;
      P.headPitch = isWindup ? 0.22 * w : -0.48 * w;
      P.armLPitch = isWindup ? -1.45 * w : -0.78 * w;
      P.armRPitch = isWindup ? -1.45 * w : -0.78 * w;
      P.armLRoll = isWindup ? -0.52 * w : 1.24 * w;
      P.armRRoll = isWindup ? 0.52 * w : -1.24 * w;
      P.foreLPitch = isWindup ? -1.15 * w : -0.32 * w;
      P.foreRPitch = isWindup ? -1.15 * w : -0.32 * w;
      P.clawLCurl = isWindup ? 0.95 : -0.58 * w;
      P.clawRCurl = isWindup ? 0.95 : -0.58 * w;
      P.jawOpen = isWindup ? 0.35 * w : 1.12 * w;
      return;
    }

    // B. DEDICATED RISING LAUNCHER (`L -> H` Skyward Uppercut / Scythe Scoop / Jaw Upswing!)
    if (mv.id === 'launcher') {
      if (isWindup) {
        const w0 = whip(windT, 0.0);
        const w1 = whip(windT, 0.12);
        P.pelvisY -= 1.85 * w0;
        P.wantSquashY = 1 - 0.14 * w0;
        P.pelvisPitch = 0.24 * w0;
        P.spinePitch = 0.34 * w0;
        P.torsoPitch = 0.44 * w0 + apexTremor;
        P.torsoYaw = (isMantis ? 0 : -0.72) * w0;
        P.armRPitch = (isMantis ? -0.35 : 0.32) * w1 + apexTremor;
        P.armLPitch = isMantis ? -0.35 * w1 : -0.85 * w0;
        P.armRRoll = -0.46 * w1;
        P.armLRoll = 0.46 * w1;
        P.foreRPitch = -1.26 * w1;
        P.foreLPitch = isMantis ? -1.26 * w1 : -0.75;
        P.clawRCurl = 0.98;
        P.clawLCurl = 0.92;
        P.jawOpen = 0.58 * w0;
      } else if (fighter.phase === 'active') {
        const w0 = snapWhip(pNorm, 0.0);
        const w1 = snapWhip(pNorm, 0.08);
        const w2 = snapWhip(pNorm, 0.16);
        P.pelvisY += lerp(-1.55, 0.82, w0);
        P.wantSquashY = lerp(0.88, 1.16, w0);
        P.pelvisPitch = lerp(0.22, -0.24, w0);
        P.spinePitch = lerp(0.32, -0.32, w0);
        P.torsoPitch = lerp(0.42, -0.38, w0) - over;
        P.torsoYaw = isMantis ? 0 : lerp(-0.72, 0.68, w0);
        P.headPitch = -0.36 * w0;
        P.armRPitch = lerp(0.25, -2.68, w1) - over;
        P.armLPitch = isMantis ? lerp(-0.25, -2.62, w1) - over : -0.62;
        P.armRRoll = isMantis ? -0.42 : -0.24;
        P.armLRoll = isMantis ? 0.42 : 0.48;
        P.foreRPitch = lerp(-1.26, -0.28, w2);
        P.foreLPitch = isMantis ? lerp(-1.26, -0.28, w2) : -0.65;
        P.clawRCurl = isMantis ? 0.65 : 0.98;
        P.jawOpen = 0.96;
      } else {
        const r = heavySettle(pNorm, 0.3);
        P.pelvisY += 0.35 * r;
        P.torsoPitch = -0.26 * r;
        P.armRPitch = -2.1 * r - 0.45 * (1 - r);
        if (isMantis) P.armLPitch = -2.05 * r - 0.85 * (1 - r);
      }
      return;
    }

    // C. DEDICATED RETREATING BACK-STEP COUNTER (`Back + Atk`)
    if (mv.id === 'backstep') {
      if (isWindup) {
        const w = whip(windT, 0.0);
        P.pelvisY -= 1.05 * w;
        P.pelvisZ -= 1.38 * w;
        P.spinePitch = -0.18 * w;
        P.torsoPitch = -0.22 * w;
        P.torsoYaw = 0.92 * w + apexTremor;
        P.armLPitch = -1.55 * w;
        P.armRPitch = -1.35 * w;
        P.armLRoll = -0.65 * w;
        P.armRRoll = -0.92 * w;
        P.foreRPitch = -1.18 * w;
        P.jawOpen = 0.54 * w;
      } else if (fighter.phase === 'active') {
        const w0 = snapWhip(pNorm, 0.0);
        const w1 = snapWhip(pNorm, 0.1);
        P.pelvisY -= 0.88;
        P.pelvisZ -= 1.15 * (1 - pNorm * 0.4);
        P.torsoPitch = 0.18;
        P.torsoYaw = lerp(0.92, -1.18, w0) - over;
        P.armRPitch = lerp(-1.35, -0.82, w1);
        P.armRRoll = lerp(-0.92, 0.98, w1);
        P.foreRPitch = lerp(-1.18, -0.16, w1);
        P.jawOpen = 0.84;
      } else {
        const r = heavySettle(pNorm, 0.25);
        P.torsoYaw = -0.88 * r;
        P.armRPitch = -0.68 * r;
      }
      return;
    }

    // D. MOMENTUM STAMPEDE SMASH (`charge_smash`)
    if (mv.id === 'charge_smash') {
      if (isWindup) {
        const w = whip(windT, 0.0);
        P.pelvisY -= 1.75 * w;
        P.wantSquashY = 1 - 0.14 * w;
        P.spinePitch = 0.42 * w;
        P.torsoPitch = 0.54 * w + apexTremor;
        P.spineYaw = (isTortoise ? 0.48 : -0.58) * w;
        P.torsoYaw = (isTortoise ? 0.72 : -0.92) * w + apexTremor;
        P.armLPitch = (isTortoise ? 0.65 : -2.25) * w;
        P.armRPitch = (isTortoise ? 0.65 : isMantis ? -2.25 : -0.55) * w;
        P.armLRoll = 0.92 * w;
        P.armRRoll = -0.92 * w;
        P.clawLCurl = 0.96;
        P.clawRCurl = 0.96;
        P.jawOpen = 0.78 * w;
      } else if (fighter.phase === 'active') {
        const w = snapWhip(pNorm, 0.0);
        P.pelvisY -= 1.55;
        P.wantSquashY = 1.12 - 0.18 * pNorm;
        P.spinePitch = 0.48;
        P.torsoPitch = 0.64 + over;
        P.spineYaw = lerp(isTortoise ? 0.48 : -0.58, isTortoise ? -0.42 : 0.68, w);
        P.torsoYaw = lerp(isTortoise ? 0.72 : -0.92, isTortoise ? -0.64 : 1.08, w) + over;
        P.armLPitch = isTortoise ? 0.68 : lerp(-2.25, -0.68, w);
        P.armRPitch = isTortoise ? 0.68 : isMantis ? lerp(-2.25, -0.68, w) : -0.65;
        P.armLRoll = isTortoise ? 0.72 : lerp(0.92, -0.52, w);
        P.armRRoll = -0.72;
        P.clawLCurl = 0.98;
        P.clawRCurl = 0.98;
        P.jawOpen = 0.96;
      } else {
        const r = heavySettle(pNorm, 0.36);
        P.pelvisY -= 1.38 * r;
        P.spinePitch = 0.4 * r;
        P.torsoPitch = 0.52 * r;
        P.torsoYaw = (isTortoise ? -0.54 : 0.78) * r;
      }
      return;
    }

    // E. SECOND COMBO LINK (`light_2` — Species-Distinct Left Strike!)
    if (mv.id === 'light_2') {
      if (isWindup) {
        const w0 = whip(windT, 0.0);
        const w1 = whip(windT, 0.12);
        P.pelvisY -= 0.78 * w0;
        P.spineYaw = 0.68 * w0;
        P.torsoYaw = (isBasilisk ? 0.62 : 1.14) * w0 + apexTremor;
        P.clavLYaw = 0.56 * w1;
        P.armLPitch = (isMantis ? -2.32 : isBasilisk ? -1.35 : -2.06) * w1 + apexTremor;
        P.armLRoll = (isMantis ? 1.42 : 1.22) * w1;
        P.foreLPitch = (isMantis ? -1.52 : -1.18) * w1;
        if (isTortoise) P.neck1Pitch = -0.28 * w0;
        P.clawLCurl = isTortoise ? -0.58 : 0.94;
        P.jawOpen = 0.58 * w0;
      } else if (fighter.phase === 'active') {
        // Proximal-to-distal whip chain: pelvis (0.00) -> spine (0.06) -> torso (0.11) -> shoulder/clavicle (0.16) -> forearm/weapon (0.24)
        const wHip = snapWhip(pNorm, 0.0);
        const w0 = snapWhip(pNorm, 0.06);
        const wTorso = snapWhip(pNorm, 0.11);
        const w1 = snapWhip(pNorm, 0.16);
        const w2 = snapWhip(pNorm, 0.24);
        P.pelvisY -= 0.92;
        P.pelvisYaw = lerp(0.28, -0.34, wHip);
        P.spineYaw = lerp(0.68, -0.76, w0);
        P.torsoYaw = lerp(isBasilisk ? 0.62 : 1.14, isBasilisk ? -0.68 : -1.28, wTorso) - over;
        P.torsoPitch = 0.38;
        if (isTortoise) {
          P.neck1Pitch = 0.34;
          P.neck2Pitch = 0.24;
        }
        P.clavLYaw = lerp(0.56, -0.64, w1);
        P.armLPitch = lerp(isMantis ? -2.32 : -2.06, isMantis ? -0.42 : -0.56, w1) + over;
        P.armLRoll = lerp(isMantis ? 1.42 : 1.22, isMantis ? -0.82 : -0.58, w1);
        P.foreLPitch = lerp(isMantis ? -1.52 : -1.18, -0.08, w2);
        P.handLPitch = -0.62 * w2;
        P.clawLCurl = 0.96;
        P.jawOpen = 0.84;
      } else {
        const r = heavySettle(pNorm, 0.26);
        P.pelvisY -= 0.55 * r;
        P.torsoYaw = -0.96 * r;
        P.armLPitch = -0.58 * r - (isMantis ? 0.85 * (1 - r) : 0);
      }
      return;
    }

    // F. 3RD-HIT COMBO FINISHER, DASH-STRIKE & PARRY RIPOSTE
    if (mv.id === 'combo_finisher' || mv.id === 'dash_attack' || mv.id === 'riposte') {
      if (isWindup) {
        const w = whip(windT, 0.0);
        const wArm = whip(windT, 0.1);
        P.pelvisY -= 1.78 * w;
        P.wantSquashY = 1 - 0.14 * w;
        P.spinePitch = (isTortoise ? 0.16 : -0.34) * w;
        P.torsoPitch = (isTortoise ? 0.22 : -0.44) * w + apexTremor;
        if (isTortoise) {
          // Retract snapping-turtle neck deep into toasted brioche collar before biting!
          P.neck1Pitch = -0.42 * w;
          P.neck2Pitch = -0.36 * w;
          P.headPitch = 0.24 * w;
        } else {
          P.headPitch = -0.28 * w;
        }
        P.clavLYaw = (isMantis ? -0.45 : 0.35) * wArm;
        P.clavRYaw = (isMantis ? 0.45 : -0.35) * wArm;
        P.armLPitch = (isMantis ? -2.28 : -2.48) * wArm + apexTremor;
        P.armRPitch = (isMantis ? -2.28 : -2.48) * wArm + apexTremor;
        // Mantis crosses scythes inward (`-0.75 / +0.75`) to tear outward in an X-cleave; Yeti opens wide to smash down!
        P.armLRoll = (isMantis ? -0.78 : 1.16) * wArm;
        P.armRRoll = (isMantis ? 0.78 : -1.16) * wArm;
        P.foreLPitch = (isMantis ? -1.42 : -0.68) * wArm;
        P.foreRPitch = (isMantis ? -1.42 : -0.68) * wArm;
        P.clawLCurl = isTortoise ? -0.56 : 0.96;
        P.clawRCurl = isTortoise ? -0.56 : 0.96;
        P.jawOpen = 0.86 * w;
      } else if (fighter.phase === 'active') {
        const w0 = snapWhip(pNorm, 0.0);
        const w1 = snapWhip(pNorm, 0.08);
        const w2 = snapWhip(pNorm, 0.16);
        P.pelvisY -= 1.95 * w0;
        P.wantSquashY = 1.14 - 0.24 * pNorm;
        P.spinePitch = lerp(isTortoise ? 0.16 : -0.34, 0.48, w0);
        P.torsoPitch = lerp(isTortoise ? 0.22 : -0.44, 0.66, w0) + over;
        if (isTortoise) {
          // Explosive snapping-turtle jaw thrust!
          P.neck1Pitch = lerp(-0.42, 0.46, w0);
          P.neck2Pitch = lerp(-0.36, 0.38, w0);
          P.headPitch = -0.18;
          P.jawOpen = pNorm < 0.42 ? 1.12 : 0.06;
        } else {
          P.jawOpen = 0.96;
        }
        P.armLPitch = lerp(isMantis ? -2.28 : -2.48, isMantis ? -0.48 : -0.72, w1) + over;
        P.armRPitch = lerp(isMantis ? -2.28 : -2.48, isMantis ? -0.48 : -0.72, w1) + over;
        P.armLRoll = lerp(isMantis ? -0.78 : 1.16, isMantis ? 1.05 : -0.48, w1);
        P.armRRoll = lerp(isMantis ? 0.78 : -1.16, isMantis ? -1.05 : 0.48, w1);
        P.foreLPitch = lerp(isMantis ? -1.42 : -0.68, -0.14, w2);
        P.foreRPitch = lerp(isMantis ? -1.42 : -0.68, -0.14, w2);
        P.clawLCurl = 0.98;
        P.clawRCurl = 0.98;
      } else {
        const r = heavySettle(pNorm, 0.36);
        P.pelvisY -= 1.65 * r;
        P.spinePitch = 0.42 * r;
        P.torsoPitch = 0.54 * r;
        P.armLPitch = -0.64 * r - (isMantis ? 0.8 * (1 - r) : 0);
        P.armRPitch = -0.64 * r - (isMantis ? 0.8 * (1 - r) : 0);
      }
      return;
    }

    // G. OPENING LIGHT STRIKE (`light` — Species-Distinct Right Hook / Scythe Slash / Hydra Fang Snap!)
    if (mv.kind === 'light') {
      if (isWindup) {
        const wSpine = whip(windT, 0.0);
        const wArm = whip(windT, 0.12);
        const wHand = whip(windT, 0.2);
        P.pelvisY -= 0.74 * wSpine;
        P.spineYaw = (isBasilisk ? -0.38 : -0.68) * wSpine;
        P.torsoYaw = (isBasilisk ? -0.58 : -1.12) * wSpine - apexTremor;
        if (isTortoise) P.neck1Pitch = -0.28 * wSpine;
        P.clavRYaw = -0.56 * wArm;
        P.armRPitch = (isMantis ? -2.34 : isBasilisk ? -1.28 : -2.04) * wArm + apexTremor;
        P.armRRoll = (isMantis ? -1.42 : -1.2) * wArm;
        P.foreRPitch = (isMantis ? -1.52 : -1.16) * wHand;
        P.handRPitch = 0.54 * wHand;
        P.clawRCurl = isTortoise ? -0.58 : 0.94;
        P.jawOpen = 0.56 * wSpine;
      } else if (fighter.phase === 'active') {
        // Proximal-to-distal whip chain: pelvis (0.00) -> spine (0.06) -> torso (0.11) -> shoulder/clavicle (0.16) -> forearm/weapon (0.24)
        const wHip = snapWhip(pNorm, 0.0);
        const w0 = snapWhip(pNorm, 0.06);
        const wTorso = snapWhip(pNorm, 0.11);
        const w1 = snapWhip(pNorm, 0.16);
        const w2 = snapWhip(pNorm, 0.24);
        P.pelvisY -= 0.9;
        P.pelvisYaw = lerp(-0.28, 0.34, wHip);
        P.spineYaw = lerp(isBasilisk ? -0.38 : -0.68, isBasilisk ? 0.44 : 0.76, w0);
        P.torsoYaw = lerp(isBasilisk ? -0.58 : -1.12, isBasilisk ? 0.68 : 1.28, wTorso) + over;
        P.torsoPitch = 0.38;
        if (isTortoise) {
          P.neck1Pitch = 0.34;
          P.neck2Pitch = 0.24;
        }
        P.clavRYaw = lerp(-0.56, 0.62, w1);
        P.armRPitch = lerp(isMantis ? -2.34 : -2.04, isMantis ? -0.42 : -0.58, w1) + over;
        P.armRRoll = lerp(isMantis ? -1.42 : -1.2, isMantis ? 0.82 : 0.56, w1);
        P.foreRPitch = lerp(isMantis ? -1.52 : -1.16, -0.08, w2);
        P.handRPitch = lerp(0.54, -0.62, w2);
        P.clawRCurl = 0.96;
        P.jawOpen = 0.82;
      } else {
        const r = heavySettle(pNorm, 0.26);
        P.pelvisY -= 0.52 * r;
        P.spineYaw = 0.52 * r;
        P.torsoYaw = 0.92 * r;
        P.armRPitch = -0.56 * r - (isMantis ? 0.85 * (1 - r) : 0);
      }
      return;
    }

    // H. HEAVY SIGNATURE SMASH / TAIL-MORTAR / X-SCISSOR GALE WAVE (`mv.kind === 'heavy'`)
    if (mv.kind === 'heavy') {
      if (isTortoise || isBasilisk) {
        // 230°–240° Rotational Tail-Whip & Mortar Volley!
        if (isWindup) {
          const w = smoother(windT);
          P.pelvisY -= 1.54 * w;
          P.wantSquashY = 1 - 0.11 * w;
          P.pelvisYaw = (isTortoise ? 0.38 : 0.54) * w;
          P.spinePitch = 0.22 * w;
          P.torsoPitch = 0.28 * w + apexTremor;
          P.spineYaw = (isTortoise ? 0.12 : 0.36) * w;
          P.torsoYaw = (isTortoise ? 0.16 : 0.48) * w;
          P.neck1Yaw = -0.44 * w;
          P.neck2Yaw = -0.44 * w;
          P.jawOpen = 0.64 * w;
          for (let i = 0; i < 5; i++) {
            P.tailYaws[i] = (0.56 + i * 0.15) * whip(windT, i * 0.06) + apexTremor;
            P.tailPitches[i] = 0.06 * w;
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
        // Mantis Cross-Body X-Scissor Gale Wave: wide flared wing-coil -> inward X-shear wave!
        if (isWindup) {
          const w0 = whip(windT, 0.0);
          const w1 = whip(windT, 0.1);
          P.pelvisY -= 1.38 * w0;
          P.spinePitch = -0.26 * w0;
          P.torsoPitch = -0.34 * w0 + apexTremor;
          P.clavLYaw = 0.58 * w1;
          P.clavRYaw = -0.58 * w1;
          P.armLPitch = -2.18 * w1 + apexTremor;
          P.armRPitch = -2.18 * w1 + apexTremor;
          P.armLRoll = 1.36 * w1;
          P.armRRoll = -1.36 * w1;
          P.foreLPitch = -1.28 * w1;
          P.foreRPitch = -1.28 * w1;
          P.jawOpen = 0.84 * w0;
        } else if (fighter.phase === 'active') {
          const w0 = snapWhip(pNorm, 0.0);
          const w1 = snapWhip(pNorm, 0.08);
          const w2 = snapWhip(pNorm, 0.15);
          P.pelvisY -= 1.68;
          P.spinePitch = lerp(-0.26, 0.36, w0);
          P.torsoPitch = lerp(-0.34, 0.48, w0) + over;
          P.clavLYaw = lerp(0.58, -0.56, w1);
          P.clavRYaw = lerp(-0.58, 0.56, w1);
          P.armLPitch = lerp(-2.18, -0.76, w1);
          P.armRPitch = lerp(-2.18, -0.76, w1);
          P.armLRoll = lerp(1.36, -0.88, w1) - over;
          P.armRRoll = lerp(-1.36, 0.88, w1) + over;
          P.foreLPitch = lerp(-1.28, -0.18, w2);
          P.foreRPitch = lerp(-1.28, -0.18, w2);
          P.jawOpen = 0.94;
        } else {
          const r = heavySettle(pNorm, 0.34);
          P.pelvisY -= 1.25 * r;
          P.torsoPitch = 0.38 * r;
          P.armLPitch = -0.86;
          P.armRPitch = -0.86;
          P.armLRoll = -0.62 * r;
          P.armRRoll = 0.62 * r;
        }
      } else {
        // Silverback Yeti Two-Fist Seismic Kong Ground-Pound!
        if (isWindup) {
          const crouchFirst = fighter.phase === 'tell' ? lerp(-1.25, 1.35, smoother(pNorm)) : 1.35 + pNorm * 0.24;
          const wHip = whip(windT, 0.0);
          const wArm = whip(windT, 0.1);
          const wFore = whip(windT, 0.18);
          P.pelvisY += crouchFirst;
          P.wantSquashY = 1 + 0.16 * wHip;
          P.spinePitch = -0.46 * wHip;
          P.torsoPitch = -0.6 * wHip + apexTremor;
          P.armLPitch = -3.04 * wArm + apexTremor;
          P.armRPitch = -3.04 * wArm + apexTremor;
          P.armLRoll = -0.28;
          P.armRRoll = 0.28;
          P.foreLPitch = -0.88 * wFore;
          P.foreRPitch = -0.88 * wFore;
          P.clawLCurl = 1.05;
          P.clawRCurl = 1.05;
          P.headPitch = -0.3 * wHip;
          P.jawOpen = 0.94 * wHip;
        } else if (fighter.phase === 'active') {
          const w0 = snapWhip(pNorm, 0.0);
          const w1 = snapWhip(pNorm, 0.08);
          const w2 = snapWhip(pNorm, 0.16);
          P.pelvisY -= (2.68 + over * 1.2) * w0;
          P.wantSquashY = 1 - 0.22 * w0;
          P.spinePitch = lerp(-0.46, 0.52, w0);
          P.torsoPitch = lerp(-0.6, 0.66, w0) + over;
          P.armLPitch = lerp(-3.04, -0.92, w1) + over;
          P.armRPitch = lerp(-3.04, -0.92, w1) + over;
          P.foreLPitch = lerp(-0.88, -0.18, w2);
          P.foreRPitch = lerp(-0.88, -0.18, w2);
          P.clawLCurl = 1.05;
          P.clawRCurl = 1.05;
          P.jawOpen = 0.88;
        } else {
          const r = heavySettle(pNorm, 0.42);
          P.pelvisY -= 2.28 * r;
          P.wantSquashY = 1 - 0.12 * r;
          P.spinePitch = 0.5 * r;
          P.torsoPitch = 0.64 * r;
          P.armLPitch = -0.44 * r - (isYeti ? 0.35 * (1 - r) : 0);
          P.armRPitch = -0.44 * r - (isYeti ? 0.35 * (1 - r) : 0);
        }
      }
      return;
    }

    // I. VAULTING QUAKE-LEAP & OVERBOIL APEX STARTER (`charge_heavy` / `apex_starter`)
    if (mv.kind === 'charge_heavy' || mv.kind === 'apex_starter') {
      if (isWindup) {
        const w = smoother(windT);
        const crouchThenSpring = fighter.phase === 'tell' ? -2.08 * smoother(pNorm) : lerp(-2.08, -0.65, smoother(pNorm));
        P.pelvisY += crouchThenSpring;
        P.wantSquashY = fighter.phase === 'tell' ? 0.83 : 0.92;
        P.pelvisPitch = -0.38 * w;
        P.spinePitch = -0.34 * w;
        P.torsoPitch = -0.42 * w + apexTremor;
        P.armLPitch = -2.85 * whip(windT, 0.08) + apexTremor;
        P.armRPitch = -2.85 * whip(windT, 0.08) + apexTremor;
        P.armLRoll = 0.88;
        P.armRRoll = -0.88;
        P.foreLPitch = -0.68;
        P.foreRPitch = -0.68;
        P.clawLCurl = isTortoise ? -0.52 : 0.98;
        P.clawRCurl = isTortoise ? -0.52 : 0.98;
        P.headPitch = -0.44 * w;
        P.jawOpen = 0.94 * w;
      } else if (fighter.phase === 'active') {
        const w = snapWhip(pNorm, 0.0);
        if (curY > 0.8) {
          P.wantSquashY = 1.14;
          P.pelvisPitch = lerp(-0.36, 0.48, pNorm);
          P.torsoPitch = lerp(-0.38, 0.62, pNorm);
          P.armLPitch = lerp(-2.85, -0.82, pNorm);
          P.armRPitch = lerp(-2.85, -0.82, pNorm);
          P.clawLCurl = 0.98;
          P.clawRCurl = 0.98;
          P.jawOpen = 0.94;
        } else {
          P.pelvisY -= 2.75 * w;
          P.wantSquashY = 0.8;
          P.pelvisPitch = 0.42;
          P.spinePitch = 0.48;
          P.torsoPitch = 0.62;
          P.armLPitch = -0.55;
          P.armRPitch = -0.55;
          P.clawLCurl = 0.96;
          P.clawRCurl = 0.96;
          P.jawOpen = 0.56;
        }
      } else {
        const r = heavySettle(pNorm, 0.44);
        P.pelvisY -= 2.38 * r;
        P.wantSquashY = 1 - 0.13 * r;
        P.spinePitch = 0.42 * r;
        P.torsoPitch = 0.56 * r;
      }
      return;
    }

    // J. SIGNATURE CULINARY BREATH BEAM (`breath`)
    if (mv.kind === 'breath') {
      if (isWindup) {
        const w = smoother(windT);
        P.pelvisY -= 0.92 * w;
        P.wantSquashY = 1 + 0.13 * w;
        P.spinePitch = -0.38 * w;
        P.torsoPitch = -0.46 * w + apexTremor;
        P.neck1Pitch = -0.34 * w;
        P.neck2Pitch = -0.34 * w;
        P.headPitch = -0.38 * w;
        P.armLPitch = 0.48 * w;
        P.armRPitch = 0.48 * w;
        P.armLRoll = 0.88;
        P.armRRoll = -0.88;
        P.clawLCurl = -0.58 * w;
        P.clawRCurl = -0.58 * w;
        P.jawOpen = 0.46 * w;
      } else if (fighter.phase === 'active') {
        const kickBack = Math.exp(-pNorm * 5.5) * 0.18;
        P.pelvisY -= 1.18;
        P.pelvisZ -= kickBack * 1.4;
        P.spinePitch = 0.18 - kickBack;
        P.torsoPitch = 0.24 - kickBack;
        P.neck1Pitch = 0.08;
        P.neck2Pitch = 0.04;
        P.headPitch = -0.38;
        P.armLPitch = 0.52;
        P.armRPitch = 0.52;
        P.armLRoll = 0.78;
        P.armRRoll = -0.78;
        P.clawLCurl = -0.56;
        P.clawRCurl = -0.56;
        P.jawOpen = 1.04 + Math.sin(t * 34) * 0.06;
      } else {
        const r = heavySettle(pNorm, 0.28);
        P.torsoPitch = 0.3 * r;
        P.jawOpen = 0.54 * r;
      }
      return;
    }

    // K. CLINCH GRAPPLE REACH (`clinch_attempt` — Wide Open Bear-Hug Pounce Telegraph!)
    if (mv.kind === 'clinch_attempt') {
      const w = isWindup ? smoother(windT) : 1;
      P.pelvisY -= (isWindup ? 2.04 : 1.18) * w;
      P.wantSquashY = isWindup ? 1 - 0.15 * w : 1.05;
      P.spinePitch = (isWindup ? 0.24 : 0.38) * w;
      P.torsoPitch = (isWindup ? 0.34 : 0.52) * w + apexTremor;
      P.clavLYaw = (isWindup ? 0.62 : -0.42) * w;
      P.clavRYaw = (isWindup ? -0.62 : 0.42) * w;
      P.armLPitch = (isWindup ? -1.86 : -1.56) * w + apexTremor;
      P.armRPitch = (isWindup ? -1.86 : -1.56) * w + apexTremor;
      P.armLRoll = isWindup ? 1.48 * w : -0.38;
      P.armRRoll = isWindup ? -1.48 * w : 0.38;
      P.handLPitch = -0.68 * w;
      P.handRPitch = -0.68 * w;
      P.clawLCurl = isWindup ? -0.78 : 0.96;
      P.clawRCurl = isWindup ? -0.78 : 0.96;
      P.jawOpen = isWindup ? 0.96 * w : 0.68;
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
