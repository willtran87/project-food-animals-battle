// @ts-check
/**
 * Species-Bespoke Overboil `[R]` Starters, Charged `[E]` Meteor/Pounce/Viper/Blitz Choreography,
 * and Asymmetric `30°/45°` Isometric Silhouettes (`wakeup_roar`, `combo_finisher`, `breath`, `clinch_attempt`)
 * (`src/titans/apex-poses.js`).
 */
import { clamp, lerp } from '../core/util.js';
import { coilHold, crispStrike } from './anim-curves.js';
import { heavySettle } from './grapple-anim.js';
import { applyTortoiseShellJetPose } from './tortoise-actuation.js';

/**
 * Asymmetric Camera-Readable Wake-Up Shockwave Roar (`wakeup_roar`):
 * Staggered contrapposto shoulder flare & diagonal torso twist so both arms frame clear negative space
 * around the roaring jaws from the 45° isometric camera.
 *
 * @param {any} fighter
 * @param {{ isWindup: boolean, windT: number, pNorm: number }} env
 * @param {any} P
 */
export function applyWakeupRoarPose(fighter, env, P) {
  const { isWindup, windT, pNorm } = env;
  const id = fighter.spec.id;
  const isTortoise = id === 'sandwich_tortoise';
  const isMantis = id === 'melon_mint_mantis';

  if (isWindup) {
    const w = coilHold(windT, 0.0);
    const wArm = coilHold(windT, 0.08);
    P.pelvisY -= 1.65 * w;
    P.wantSquashY = 1 - 0.13 * w;
    P.pelvisYaw = (isTortoise ? 0.24 : -0.28) * w;
    P.spinePitch = 0.3 * w;
    P.spineYaw = (isTortoise ? 0.12 : -0.22) * w;
    P.torsoPitch = 0.38 * w;
    P.torsoYaw = (isTortoise ? 0.18 : -0.34) * w;
    P.neck1Pitch = 0.2 * w;
    P.headPitch = 0.24 * w;
    P.clavLYaw = -0.36 * wArm;
    P.clavRYaw = 0.24 * wArm;
    P.armLPitch = -1.62 * wArm;
    P.armRPitch = -1.28 * wArm;
    P.armLRoll = -0.62 * wArm;
    P.armRRoll = 0.44 * wArm;
    P.foreLPitch = -1.24 * wArm;
    P.foreRPitch = -1.06 * wArm;
    P.clawLCurl = 0.98;
    P.clawRCurl = 0.98;
    P.jawOpen = 0.28 * w;
    return;
  }

  const w = fighter.phase === 'active' ? crispStrike(pNorm, 0.0, 0.74) : heavySettle(pNorm, 0.36);
  const wArm = fighter.phase === 'active' ? crispStrike(pNorm, 0.08, 0.74) : w;
  const burst = fighter.phase === 'active' ? 1 : 0;
  P.pelvisY -= (1 - burst) * 0.56 * w;
  P.wantSquashY = 1 + 0.12 * burst * (1 - pNorm * 0.35);
  P.pelvisYaw = (isTortoise ? -0.18 : 0.22) * w;
  P.spinePitch = -0.14 * w;
  P.spineYaw = (isTortoise ? -0.08 : 0.16) * w;
  P.torsoPitch = -0.18 * w;
  P.torsoYaw = (isTortoise ? -0.14 : 0.24) * w;
  P.torsoRoll = -0.09 * w;
  P.neck1Pitch = -0.18 * w;
  P.neck1Yaw = (isTortoise ? 0.1 : -0.14) * w;
  P.headPitch = -0.24 * w;
  P.headYaw = -0.12 * w;
  P.clavLYaw = 0.34 * wArm;
  P.clavRYaw = -0.24 * wArm;
  // Asymmetric diagonal chest-flare: left arm sweeps high & wide, right arm anchors lower for unmistakable silhouette!
  P.armLPitch = (isMantis ? -1.12 : -0.92) * wArm;
  P.armRPitch = (isMantis ? -0.56 : -0.48) * wArm;
  P.armLRoll = 1.12 * wArm;
  P.armRRoll = -0.98 * wArm;
  P.foreLPitch = -0.28 * wArm;
  P.foreRPitch = -0.44 * wArm;
  P.clawLCurl = -0.64 * wArm;
  P.clawRCurl = -0.58 * wArm;
  P.jawOpen = 1.14 * w;
}

/**
 * Asymmetric 3rd-Hit Combo Finisher, Dash-Strike & Parry Riposte (`combo_finisher`, `dash_attack`, `riposte`):
 * Replaces twin-arm mirror symmetry with staggered right-lead power drive + left counter-hook & proximal-to-distal whip.
 *
 * @param {any} fighter
 * @param {{ isWindup: boolean, windT: number, pNorm: number, apexTremor: number, over: number }} env
 * @param {any} P
 */
export function applyFinisherOrRipostePose(fighter, env, P) {
  const { isWindup, windT, pNorm, apexTremor, over } = env;
  const id = fighter.spec.id;
  const isTortoise = id === 'sandwich_tortoise';
  const isMantis = id === 'melon_mint_mantis';
  const isBasilisk = id === 'boba_basilisk';

  if (isWindup) {
    const wHip = coilHold(windT, 0.0);
    const wTorso = coilHold(windT, 0.07);
    const wArmR = coilHold(windT, 0.13);
    const wArmL = coilHold(windT, 0.18);

    // Grounded Kaiju Haymaker / Twin-Scythe / Tri-Fang Finisher Coil (ZERO -45° backward fall, surrender hands, or chest clipping!)
    P.pelvisY -= 1.24 * wHip;
    P.wantSquashY = 1 - 0.11 * wHip;
    P.pelvisPitch = 0.06 * wHip;
    P.pelvisYaw = (isTortoise ? -0.22 : -0.3) * wHip;
    P.spinePitch = 0.08 * wTorso;
    P.spineYaw = (isTortoise ? -0.14 : -0.24) * wTorso;
    P.torsoPitch = 0.12 * wTorso + apexTremor;
    P.torsoYaw = (isTortoise ? -0.22 : -0.44) * wTorso;

    if (isTortoise) {
      P.neck1Pitch = -0.14 * wTorso;
      P.neck2Pitch = -0.06 * wTorso;
      P.headPitch = -0.18 * wTorso;
      P.headYaw = 0.34 * wTorso;
    } else {
      P.neck1Pitch = -0.12 * wTorso;
      P.headPitch = -0.24 * wTorso;
      P.headYaw = 0.42 * wTorso;
    }

    if (isMantis) {
      // Clean asymmetric samurai cross-draw (ZERO scythes stabbed through chest/neck!)
      P.clavRYaw = -0.32 * wArmR;
      P.clavLYaw = -0.24 * wArmL;
      P.armRPitch = -0.66 * wArmR + apexTremor;
      P.armLPitch = -1.04 * wArmL + apexTremor;
      P.armRYaw = 0.24 * wArmR;
      P.armLYaw = -0.4 * wArmL;
      P.armRRoll = -0.88 * wArmR;
      P.armLRoll = 0.38 * wArmL;
      P.foreRPitch = -1.72 * wArmR;
      P.foreLPitch = -1.56 * wArmL;
      P.foreRRoll = 0.34 * wArmR;
      P.foreLRoll = -0.46 * wArmL;
    } else {
      // Right power arm cocked wide & back like a devastating Kaiju haymaker; left ward arm braced across front!
      P.clavRYaw = -0.34 * wArmR;
      P.clavLYaw = -0.24 * wArmL;
      P.armRPitch = (isBasilisk ? -0.78 : -1.16) * wArmR + apexTremor;
      P.armLPitch = -0.76 * wArmL + apexTremor;
      P.armRYaw = 0.26 * wArmR;
      P.armLYaw = -0.32 * wArmL;
      P.armRRoll = -0.92 * wArmR;
      P.armLRoll = 0.44 * wArmL;
      P.foreRPitch = -1.14 * wArmR;
      P.foreLPitch = -1.24 * wArmL;
      P.foreRRoll = 0.34 * wArmR;
      P.foreLRoll = -0.48 * wArmL;
    }
    P.clawLCurl = 0.94;
    P.clawRCurl = 0.98;
    P.jawOpen = 0.92 * wTorso;
    return;
  }

  if (fighter.phase === 'active') {
    const wHip = crispStrike(pNorm, 0.0);
    const wTorso = crispStrike(pNorm, 0.06);
    const wArmR = crispStrike(pNorm, 0.11);
    const wArmL = crispStrike(pNorm, 0.16);
    const wFore = crispStrike(pNorm, 0.21);

    // Grounded Kaiju Power Haymaker / Twin-Scythe Cross-Cleave (ZERO +95° kneeling floor bow or thigh clipping!)
    P.pelvisY -= 0.94 * wHip;
    P.wantSquashY = 1.08 - 0.14 * clamp(pNorm * 1.4, 0, 1);
    P.pelvisPitch = 0.06 * wHip;
    P.pelvisYaw = lerp(isTortoise ? -0.22 : -0.28, isTortoise ? 0.22 : 0.26, wHip);
    P.spinePitch = lerp(0.08, 0.18, wTorso);
    P.spineYaw = lerp(isTortoise ? -0.14 : -0.24, isTortoise ? 0.14 : 0.24, wTorso);
    P.torsoPitch = lerp(0.12, 0.24, wTorso) + over * 0.45;
    P.torsoYaw = lerp(isTortoise ? -0.22 : -0.44, isTortoise ? 0.26 : isBasilisk ? 0.34 : 0.46, wTorso);
    P.torsoRoll = -0.1 * wTorso;

    if (isTortoise) {
      P.neck1Pitch = lerp(-0.14, 0.14, wTorso);
      P.neck2Pitch = lerp(-0.06, 0.08, wTorso);
      P.headPitch = -0.22;
      P.headYaw = -0.28 * wTorso;
      P.jawOpen = pNorm < 0.36 ? 1.04 : 0.1;
    } else {
      P.neck1Pitch = -0.08 * wTorso;
      P.headPitch = -0.22;
      P.headYaw = -0.34 * wTorso;
      P.jawOpen = pNorm < 0.48 ? 0.98 : 0.3;
    }

    // Right power arm drives cleanly forward at chest height; left arm counter-frames outside torso (zero self-clip!)
    P.clavRYaw = lerp(-0.34, 0.34, wArmR);
    P.clavLYaw = lerp(-0.24, -0.18, wArmL);
    P.armRPitch = lerp(isMantis ? -0.66 : isBasilisk ? -0.78 : -1.16, isMantis ? -1.16 : -1.24, wArmR) + over * 0.4;
    P.armLPitch = lerp(isMantis ? -1.04 : -0.76, isMantis ? -0.64 : -0.58, wArmL);
    P.armRYaw = lerp(0.26, isTortoise ? 0.14 : 0.28, wArmR);
    P.armLYaw = lerp(-0.36, -0.18, wArmL);
    P.armRRoll = lerp(isMantis ? -0.88 : -0.92, isMantis ? -0.2 : -0.24, wArmR);
    P.armLRoll = lerp(isMantis ? 0.38 : 0.44, isMantis ? 0.48 : 0.62, wArmL);
    P.foreRPitch = lerp(isMantis ? -1.72 : -1.14, -0.26, wFore);
    P.foreLPitch = lerp(isMantis ? -1.56 : -1.24, isMantis ? -0.46 : -1.12, wFore);
    P.foreRRoll = lerp(0.34, -0.42, wFore);
    P.foreLRoll = -0.32;
    P.clawLCurl = 0.96;
    P.clawRCurl = 0.98;
    return;
  }

  const r = heavySettle(pNorm, 0.38);
  P.pelvisY -= 0.78 * r;
  P.spinePitch = 0.16 * r;
  P.torsoPitch = 0.22 * r;
  P.torsoYaw = (isTortoise ? 0.22 : 0.36) * r;
  P.armRPitch = -0.98 * r - (isMantis ? 0.48 * (1 - r) : 0);
  P.armLPitch = -0.58 * r - (isMantis ? 0.56 * (1 - r) : 0);
}

/**
 * 100% Species-Distinct Overboil `[R]` `apex_starter` & Charged `[E]` `charge_heavy` Choreography!
 *  - Banquet Shell (`sandwich_tortoise`):
 *      * `apex_starter`: Horizontal Gamera Shell-Jet Flying-Saucer Rush (`applyTortoiseShellJetPose`)
 *      * `charge_heavy`: Airborne Spinning Cannonball Shell-Tuck -> Earth-Cracking Plastron Belly-Flop Slam!
 *  - Glacier Parfait (`yogurt_yeti`):
 *      * Primal Silverback Knuckle-Plant Coil -> Asymmetric Kong Sky-Vault -> Staggered Double-Hammer Icebreaker Drop!
 *  - Taro Hydra (`boba_basilisk`):
 *      * Deep Serpentine Tri-Head S-Coil Pullback -> Explosive Triple-Jaw Viper Convergence Lunge!
 *  - Melon-Grove Reaper (`melon_mint_mantis`):
 *      * Low Praying-Mantis Wing-Buzz Ambush Crouch -> Blinding Diagonal X-Scythe Gale Blitz Cleave!
 *
 * @param {any} fighter
 * @param {{ curY: number, isWindup: boolean, windT: number, pNorm: number, apexTremor: number, over: number }} env
 * @param {any} P
 */
export function applySpeciesChargeOrApexPose(fighter, env, P) {
  const { curY, isWindup, windT, pNorm, apexTremor, over } = env;
  const id = fighter.spec.id;
  const mv = fighter.currentMove;

  // 1. BANQUET SHELL (`sandwich_tortoise`)
  if (id === 'sandwich_tortoise') {
    if (mv.kind === 'apex_starter') {
      applyTortoiseShellJetPose(fighter, pNorm, P);
      return;
    }
    // Charged [RMB] `Vaulting Banquet Meteor Slam`: Asymmetric Godzilla/Bowser Juggernaut Coil -> Airborne Shell Cannonball -> Crater Slam!
    if (isWindup) {
      const w = coilHold(windT, 0.0);
      const wArm = coilHold(windT, 0.08);
      const isCommit = fighter.phase === 'commit';
      const cRamp = isCommit ? clamp(pNorm, 0, 1) : 0;
      P.pelvisY -= lerp(1.42, 1.68, cRamp) * w;
      P.pelvisZ -= 0.58 * w;
      P.wantSquashY = 1 - (0.1 + 0.04 * cRamp) * w;
      P.pelvisPitch = 0.12 * w;
      P.pelvisYaw = -0.22 * w;
      P.spinePitch = 0.14 * w;
      P.spineYaw = -0.1 * w;
      P.torsoPitch = 0.18 * w + apexTremor;
      P.torsoYaw = -0.2 * w;
      P.neck1Pitch = -0.16 * w;
      P.neck2Pitch = -0.04 * w;
      P.headPitch = -0.2 * w;
      P.headYaw = 0.3 * w;
      // Asymmetric Kaiju Juggernaut Coil: left ward claw braced inward across plastron, right power claw cocked way back behind hip!
      P.clavLYaw = -0.26 * wArm;
      P.clavRYaw = 0.32 * wArm;
      P.armLPitch = (-0.82 - 0.12 * cRamp) * wArm + apexTremor;
      P.armRPitch = (0.28 + 0.18 * cRamp) * wArm + apexTremor;
      P.armLYaw = -0.36 * wArm;
      P.armRYaw = 0.18 * wArm;
      P.armLRoll = 0.36 * wArm;
      P.armRRoll = -0.78 * wArm;
      P.foreLPitch = (-1.36 - 0.12 * cRamp) * wArm;
      P.foreRPitch = (-1.12 - 0.14 * cRamp) * wArm;
      P.foreLRoll = -0.58 * wArm;
      P.foreRRoll = 0.32 * wArm;
      P.handLPitch = -0.24 * wArm;
      P.handRPitch = -0.28 * wArm;
      P.clawLCurl = 0.94;
      P.clawRCurl = 0.98;
      P.jawOpen = (0.72 + 0.28 * cRamp) * w;
      for (let i = 0; i < 5; i++) {
        P.tailYaws[i] = (0.26 + i * 0.08) * w;
        P.tailPitches[i] = (-0.08 + i * 0.02) * w;
      }
    } else if (fighter.phase === 'active') {
      if (curY > 0.75) {
        // Airborne horizontal sandwich cannonball meteor!
        const dive = clamp(pNorm * 1.4, 0, 1);
        P.pelvisPitch = lerp(0.96, 1.28, dive);
        P.spinePitch = 0.06;
        P.torsoPitch = 0.08;
        P.wantSquashY = 0.9;
        P.neck1Pitch = -0.52;
        P.neck2Pitch = 0.36;
        P.headPitch = 0.32;
        P.armLPitch = -0.54;
        P.armRPitch = -0.54;
        P.armLRoll = -0.76;
        P.armRRoll = 0.76;
        P.foreLPitch = -1.3;
        P.foreRPitch = -1.3;
        P.jawOpen = 0.06;
      } else {
        // Thunderous street crater touchdown: limbs & roaring jaws burst outward!
        const w = crispStrike(pNorm, 0.0, 0.75);
        P.pelvisY -= 2.35 * w;
        P.wantSquashY = 0.82;
        P.pelvisPitch = 0.28;
        P.pelvisYaw = 0.18;
        P.spinePitch = 0.24;
        P.torsoPitch = 0.32;
        P.neck1Pitch = 0.18;
        P.headPitch = -0.22;
        P.armLPitch = -0.54;
        P.armRPitch = -0.74;
        P.armLRoll = 0.96;
        P.armRRoll = -0.92;
        P.foreLPitch = -0.32;
        P.foreRPitch = -0.38;
        P.clawLCurl = -0.48;
        P.clawRCurl = -0.48;
        P.jawOpen = 1.02;
      }
    } else {
      const r = heavySettle(pNorm, 0.44);
      P.pelvisY -= 1.85 * r;
      P.wantSquashY = 1 - 0.11 * r;
      P.pelvisPitch = 0.22 * r;
      P.spinePitch = 0.2 * r;
      P.torsoPitch = 0.26 * r;
      P.jawOpen = 0.44 * r;
    }
    return;
  }

  // 2. GLACIER PARFAIT (`yogurt_yeti` — King-Kong Sky-Roar Overboil & One-Hand Sky-Cocked Icebreaker Coil!)
  if (id === 'yogurt_yeti') {
    if (isWindup) {
      const wHip = coilHold(windT, 0.0);
      const wArm = coilHold(windT, 0.08);
      const isApex = mv.kind === 'apex_starter';
      const rise = fighter.phase === 'commit' ? clamp(pNorm * 1.15, 0, 1) : 0;
      P.pelvisY -= lerp(1.46, 1.18, rise) * wHip;
      P.pelvisZ -= 0.72 * wHip;
      P.wantSquashY = lerp(0.9, 0.98, rise);
      P.pelvisPitch = lerp(0.12, 0.05, rise) * wHip;
      P.pelvisYaw = (isApex ? -0.18 : -0.3) * wHip;
      P.spinePitch = (isApex ? 0.04 : lerp(0.12, 0.04, rise)) * wHip;
      P.torsoPitch = (isApex ? -0.08 : lerp(0.16, -0.04, rise)) * wHip + apexTremor;
      P.torsoYaw = (isApex ? -0.16 : -0.38) * wHip;
      if (isApex) {
        // Ferocious King-Kong Overboil Sky-Roar: BOTH massive crystal gauntlets reared high & wide overhead (ZERO passive dangling arms!)
        P.clavLYaw = 0.24 * wArm;
        P.clavRYaw = -0.24 * wArm;
        P.armLPitch = lerp(-2.12, -2.38, rise) * wArm + apexTremor;
        P.armRPitch = lerp(-2.24, -2.48, rise) * wArm + apexTremor;
        P.armLRoll = 0.84 * wArm;
        P.armRRoll = -0.84 * wArm;
        P.foreLPitch = -0.86 * wArm;
        P.foreRPitch = -0.78 * wArm;
        P.foreLRoll = -0.26 * wArm;
        P.foreRRoll = 0.26 * wArm;
        P.headPitch = -0.4 * wHip;
        P.headYaw = 0.16 * wHip;
      } else {
        // Asymmetric One-Hand Sky-Cocked Icebreaker Coil: head lifted staring straight ahead, left gauntlet cleanly proud!
        P.clavLYaw = -0.22 * wArm;
        P.clavRYaw = 0.28 * wArm;
        P.armRPitch = lerp(-1.74, -2.28, rise) * wArm + apexTremor;
        P.armLPitch = lerp(-0.74, -1.04, rise) * wArm + apexTremor;
        P.armLYaw = -0.18 * wArm;
        P.armRYaw = 0.2 * wArm;
        P.armRRoll = lerp(-0.68, -0.78, rise) * wArm;
        P.armLRoll = 0.54 * wArm;
        P.foreRPitch = lerp(-0.98, -0.84, rise) * wArm;
        P.foreLPitch = -1.16 * wArm;
        P.foreLRoll = -0.32 * wArm;
        P.foreRRoll = 0.34 * wArm;
        P.neck1Pitch = -0.18 * wHip;
        P.headPitch = lerp(-0.34, -0.38, rise) * wHip;
        P.headYaw = 0.34 * wHip;
      }
      P.handLPitch = -0.24 * wArm;
      P.handRPitch = -0.28 * wArm;
      P.clawLCurl = 1.04;
      P.clawRCurl = 1.06;
      P.jawOpen = lerp(0.84, 1.06, rise) * wHip;
    } else if (fighter.phase === 'active') {
      const w0 = crispStrike(pNorm, 0.0, 0.72);
      const wR = crispStrike(pNorm, 0.08, 0.72);
      const wL = crispStrike(pNorm, 0.14, 0.72);
      if (curY > 0.8) {
        const isApex = mv.kind === 'apex_starter';
        // Heroic Kong Sky-Vault Dive: wide overhead double-hammer on [R] Apex (framing face & strawberry heart!) or asymmetric hammer on [E] Charge!
        P.wantSquashY = 1.08;
        P.pelvisPitch = lerp(0.08, 0.2, pNorm);
        P.pelvisYaw = isApex ? lerp(-0.16, 0.14, pNorm) : lerp(-0.26, 0.18, pNorm);
        P.spinePitch = lerp(0.04, 0.14, pNorm);
        P.torsoPitch = lerp(-0.08, 0.16, pNorm);
        P.torsoYaw = isApex ? lerp(-0.18, 0.14, pNorm) : lerp(-0.32, 0.22, pNorm);
        P.headPitch = -0.22;
        P.headYaw = isApex ? lerp(0.14, -0.1, pNorm) : lerp(0.24, -0.14, pNorm);
        P.armRPitch = isApex ? lerp(-2.06, -1.78, pNorm) : lerp(-2.34, -1.68, pNorm);
        P.armLPitch = isApex ? lerp(-1.92, -1.66, pNorm) : lerp(-0.98, -0.68, pNorm);
        P.armLYaw = isApex ? 0.18 : -0.26;
        P.armRYaw = isApex ? -0.18 : 0.18;
        P.armRRoll = isApex ? -0.86 : -0.62;
        P.armLRoll = isApex ? 0.86 : 0.56;
        P.foreRPitch = isApex ? lerp(-0.84, -0.58, pNorm) : lerp(-1.12, -0.78, pNorm);
        P.foreLPitch = isApex ? lerp(-0.88, -0.64, pNorm) : -1.32;
        P.foreRRoll = 0.28;
        P.foreLRoll = -0.28;
        P.clawLCurl = 1.04;
        P.clawRCurl = 1.04;
        P.jawOpen = 1.0;
      } else {
        // Crushing staggered icebreaker knuckle-slam!
        P.pelvisY -= 2.38 * w0;
        P.wantSquashY = 0.82;
        P.pelvisPitch = 0.26;
        P.pelvisYaw = 0.24 * w0;
        P.spinePitch = 0.3;
        P.torsoPitch = 0.42 + over;
        P.torsoYaw = 0.3 * w0;
        P.armRPitch = lerp(-2.55, -0.62, wR);
        P.armLPitch = lerp(-2.05, -0.46, wL);
        P.armRRoll = -0.38;
        P.armLRoll = 0.52;
        P.foreRPitch = -0.22;
        P.foreLPitch = -0.3;
        P.clawLCurl = 1.04;
        P.clawRCurl = 1.04;
        P.jawOpen = 0.84;
      }
    } else {
      const r = heavySettle(pNorm, 0.44);
      P.pelvisY -= 2.02 * r;
      P.wantSquashY = 1 - 0.12 * r;
      P.spinePitch = 0.3 * r;
      P.torsoPitch = 0.42 * r;
      P.torsoYaw = 0.24 * r;
      P.armRPitch = -0.54 * r;
      P.armLPitch = -0.44 * r;
    }
    return;
  }

  // 3. TARO HYDRA (`boba_basilisk` — Majestic King-Ghidorah Dragon Ambush Coil -> Triple-Jaw Viper Convergence Lunge!)
  if (id === 'boba_basilisk') {
    if (isWindup) {
      const wHip = coilHold(windT, 0.0);
      const wNeck = coilHold(windT, 0.09);
      P.pelvisY -= 1.38 * wHip;
      P.pelvisZ -= 0.72 * wHip;
      P.wantSquashY = 1 - 0.09 * wHip;
      // Predatory forward-lunging dragon coil with wide-raked dragon claws & horizontal streaming tail (ZERO shy praying T-Rex hands!)
      P.pelvisPitch = 0.14 * wHip;
      P.pelvisYaw = 0.22 * wHip;
      P.spinePitch = 0.16 * wHip;
      P.spineYaw = 0.16 * wHip;
      P.torsoPitch = 0.18 * wHip + apexTremor;
      P.torsoYaw = 0.22 * wHip;
      // Sovereign center neck rears high & S-coils menacingly above the fanned outer heads!
      P.neck1Pitch = -0.44 * wNeck;
      P.neck1Yaw = -0.18 * wNeck;
      P.neck2Pitch = 0.3 * wNeck;
      P.headPitch = -0.1 * wNeck;
      P.headYaw = -0.16 * wNeck;
      // Wide-raised raking dragon claws poised menacingly at chest-height (ZERO hanging arms or shy T-Rex chest tuck!)
      P.clavLYaw = 0.22 * wHip;
      P.clavRYaw = -0.22 * wHip;
      P.armLPitch = -0.66 * wHip + apexTremor;
      P.armRPitch = -0.84 * wHip + apexTremor;
      P.armLYaw = -0.26 * wHip;
      P.armRYaw = 0.28 * wHip;
      P.armLRoll = 0.74 * wHip;
      P.armRRoll = -0.68 * wHip;
      P.foreLPitch = -1.14 * wHip;
      P.foreRPitch = -1.24 * wHip;
      P.foreLRoll = -0.44 * wHip;
      P.foreRRoll = 0.44 * wHip;
      P.handLPitch = -0.22 * wHip;
      P.handRPitch = -0.26 * wHip;
      P.clawLCurl = 0.9;
      P.clawRCurl = 0.94;
      P.jawOpen = 1.0 * wNeck;
      // Horizontal streaming counterbalance dragon tail (ZERO tight downward curl under the cauldron!)
      for (let i = 0; i < 5; i++) {
        P.tailYaws[i] = (-0.22 - i * 0.07) * wHip;
        P.tailPitches[i] = (-0.08 + i * 0.03) * wHip;
      }
    } else if (fighter.phase === 'active') {
      const w0 = crispStrike(pNorm, 0.0, 0.72);
      const wHead = crispStrike(pNorm, 0.1, 0.72);
      P.pelvisY -= curY > 0.8 ? 0.35 : 1.72 * w0;
      P.pelvisZ += lerp(-0.82, 1.85, w0);
      P.wantSquashY = curY > 0.8 ? 1.08 : 0.88;
      // Predatory forward dragon lunge (total pitch capped ~28° so all 3 Hydra heads spear FORWARD at rival — ZERO upside-down knee faceplant!)
      P.pelvisPitch = lerp(0.08, curY > 0.8 ? 0.14 : 0.2, w0);
      P.pelvisYaw = lerp(0.22, -0.16, w0);
      P.spinePitch = lerp(0.1, curY > 0.8 ? 0.12 : 0.2, w0);
      P.torsoPitch = lerp(0.08, curY > 0.8 ? 0.14 : 0.24, w0) + over * 0.5;
      P.torsoYaw = lerp(0.24, -0.18, w0);
      P.neck1Pitch = lerp(-0.34, curY > 0.8 ? 0.08 : 0.22, wHead);
      P.neck2Pitch = lerp(0.26, -0.08, wHead);
      P.headPitch = -0.22;
      // Wide viper fang gape on lunge (`0..0.34`), snapping shut into a vicious lock-bite (`0.06`)!
      P.jawOpen = pNorm < 0.34 ? 1.12 : 0.08;
      const isApex = mv.kind === 'apex_starter';
      P.armLPitch = (isApex ? -0.82 : -0.44) * w0;
      P.armRPitch = (isApex ? -0.88 : -0.62) * w0;
      P.armLYaw = isApex ? 0.18 : -0.24;
      P.armRYaw = isApex ? -0.18 : 0.24;
      P.armLRoll = isApex ? 0.86 : 0.58;
      P.armRRoll = isApex ? -0.86 : -0.54;
      P.foreLPitch = isApex ? -0.68 : -1.28;
      P.foreRPitch = isApex ? -0.72 : -1.34;
      P.foreLRoll = isApex ? -0.26 : -0.48;
      P.foreRRoll = isApex ? 0.26 : 0.48;
      P.clawLCurl = 0.96;
      P.clawRCurl = 0.98;
      for (let i = 0; i < 5; i++) {
        P.tailYaws[i] = lerp(-0.36, 0.44 + i * 0.08, w0);
      }
    } else {
      const r = heavySettle(pNorm, 0.4);
      P.pelvisY -= 1.48 * r;
      P.pelvisZ += 1.15 * r;
      P.spinePitch = 0.26 * r;
      P.torsoPitch = 0.34 * r;
      P.neck1Pitch = 0.24 * r;
    }
    return;
  }

  // 4. MELON-GROVE REAPER (`melon_mint_mantis` — Razor-Sharp Samurai Iaido Ambush Crouch -> X-Scythe Blitz!)
  if (isWindup) {
    const wHip = coilHold(windT, 0.0);
    const wScythe = coilHold(windT, 0.09);
    P.pelvisY -= 1.62 * wHip;
    P.pelvisZ -= 0.72 * wHip;
    P.wantSquashY = 0.88;
    P.pelvisPitch = 0.16 * wHip;
    P.pelvisYaw = -0.28 * wHip;
    P.spinePitch = 0.2 * wHip;
    P.spineYaw = -0.22 * wHip;
    P.torsoPitch = 0.26 * wHip + apexTremor;
    P.torsoYaw = -0.42 * wHip;
    // Asymmetric Samurai Katana-Draw Scythe Coil: right scythe drawn high & back over shoulder, left scythe guarding low & tight across front (ZERO "W" jazz-hands!)
    P.clavRYaw = -0.34 * wScythe;
    P.clavLYaw = -0.26 * wScythe;
    P.armRPitch = -0.62 * wScythe + apexTremor;
    P.armLPitch = -0.98 * wScythe + apexTremor;
    P.armRYaw = 0.26 * wScythe;
    P.armLYaw = -0.44 * wScythe;
    P.armRRoll = -0.92 * wScythe;
    P.armLRoll = 0.34 * wScythe;
    P.foreRPitch = -1.78 * wScythe;
    P.foreLPitch = -1.58 * wScythe;
    P.foreRRoll = 0.36 * wScythe;
    P.foreLRoll = -0.48 * wScythe;
    P.handLPitch = 0.38 * wScythe;
    P.handRPitch = 0.44 * wScythe;
    P.clawLCurl = 0.96;
    P.clawRCurl = 0.98;
    P.neck1Pitch = -0.14 * wHip;
    P.headPitch = -0.36 * wHip;
    P.headYaw = 0.44 * wHip;
    P.headRoll = -0.12 * wHip;
    P.jawOpen = 0.84 * wHip;
    for (let i = 0; i < 4; i++) P.tailPitches[i] = (0.34 - i * 0.08) * wHip;
  } else if (fighter.phase === 'active') {
    const w0 = crispStrike(pNorm, 0.0, 0.72);
    const wR = crispStrike(pNorm, 0.07, 0.72);
    const wL = crispStrike(pNorm, 0.14, 0.72);
    P.pelvisY -= curY > 0.8 ? 0.36 : 1.78 * w0;
    P.pelvisZ += lerp(-0.82, 1.85, w0);
    P.wantSquashY = curY > 0.8 ? 1.08 : 0.9;
    P.pelvisPitch = curY > 0.8 ? 0.16 : 0.18;
    P.pelvisYaw = lerp(-0.24, 0.28, w0);
    P.spinePitch = 0.18;
    P.spineYaw = lerp(-0.18, 0.22, w0);
    P.torsoPitch = 0.24 + over * 0.5;
    P.torsoYaw = lerp(-0.28, 0.34, w0);
    // Razor-sleek outward-swept sky-cleave with wide clear chest framing (ZERO chest-clipping scythes or backward head snap!)
    P.clavRYaw = lerp(-0.22, 0.28, wR);
    P.clavLYaw = lerp(0.2, -0.26, wL);
    P.armRPitch = lerp(-1.28, -0.64, wR) + over * 0.5;
    P.armLPitch = lerp(-1.04, -0.86, wL) + over * 0.5;
    P.armRRoll = lerp(-0.68, -0.12, wR);
    P.armLRoll = lerp(0.62, 0.16, wL);
    P.foreRPitch = lerp(-1.58, -0.52, wR);
    P.foreLPitch = lerp(-1.52, -0.68, wL);
    P.foreRRoll = lerp(0.32, 0.44, wR);
    P.foreLRoll = lerp(-0.32, -0.44, wL);
    P.clawLCurl = 0.88;
    P.clawRCurl = 0.88;
    P.headPitch = -0.22;
    P.headYaw = -0.24 * w0;
    P.jawOpen = 0.96;
  } else {
    const r = heavySettle(pNorm, 0.38);
    P.pelvisY -= 1.38 * r;
    P.torsoPitch = 0.28 * r;
    P.torsoYaw = 0.32 * r;
    P.armRPitch = -0.58 * r - 0.78 * (1 - r);
    P.armLPitch = -0.78 * r - 0.78 * (1 - r);
    P.armRRoll = -0.52 * r;
    P.armLRoll = 0.52 * r;
  }
}

/**
 * Asymmetric Contrapposto Breath-Beam Stance (`breath`):
 * Braces body in a diagonal isometric silhouette while counter-steering neck/head yaw to `0.00`
 * so `rig.muzzleAnchor` fires dead-on the forward `fighter.yaw` ray!
 *
 * @param {any} fighter
 * @param {{ isWindup: boolean, windT: number, pNorm: number, apexTremor: number, t: number }} env
 * @param {any} P
 */
export function applySignatureBreathPose(fighter, env, P) {
  const { isWindup, windT, pNorm, apexTremor, t } = env;
  const id = fighter.spec.id;
  const isTortoise = id === 'sandwich_tortoise';
  const isMantis = id === 'melon_mint_mantis';

  if (isWindup) {
    // Grounded Forward-Braced Godzilla Atomic-Breath Charge: wide planted stance, neutral-forward proud torso (ZERO backward banana bend!),
    // forearms braced WIDE & LOW outside the ribs framing the roaring chest & jaws (ZERO praying-squirrel claw-clap or chin-stabbing scythes!).
    const w = coilHold(windT, 0.0);
    const wArm = coilHold(windT, 0.08);
    P.pelvisY -= 1.12 * w;
    P.pelvisZ -= 0.44 * w;
    P.wantSquashY = 1 - 0.06 * w;
    P.pelvisPitch = 0.06 * w;
    P.pelvisYaw = (isTortoise ? 0.14 : -0.16) * w;
    P.spinePitch = 0.06 * w;
    P.spineYaw = (isTortoise ? 0.06 : -0.08) * w;
    P.torsoPitch = 0.08 * w + apexTremor;
    P.torsoYaw = (isTortoise ? 0.08 : -0.12) * w;
    // S-curved predatory breath inhale: lower neck draws slightly back, jaws lock dead-level on target!
    P.neck1Pitch = -0.22 * w;
    P.neck1Yaw = -(P.pelvisYaw + P.spineYaw + P.torsoYaw) * 0.6;
    P.neck2Pitch = 0.1 * w;
    P.neck2Yaw = -(P.pelvisYaw + P.spineYaw + P.torsoYaw) * 0.4;
    P.headPitch = -0.18 * w;
    P.headYaw = 0;
    // Wide-flared Kaiju recoil brace flanking the swelling chest cleanly (Mantis scythes swept outward, zero face clipping!)
    P.clavLYaw = 0.22 * wArm;
    P.clavRYaw = -0.22 * wArm;
    P.armLPitch = (isMantis ? -0.62 : -0.24) * wArm + apexTremor;
    P.armRPitch = (isMantis ? -0.68 : -0.3) * wArm + apexTremor;
    P.armLYaw = -0.14 * wArm;
    P.armRYaw = 0.14 * wArm;
    P.armLRoll = (isMantis ? 0.78 : 0.64) * wArm;
    P.armRRoll = (isMantis ? -0.78 : -0.62) * wArm;
    P.foreLPitch = (isMantis ? -1.42 : -0.92) * wArm;
    P.foreRPitch = (isMantis ? -1.46 : -0.98) * wArm;
    P.foreLRoll = (isMantis ? -0.12 : -0.16) * wArm;
    P.foreRRoll = (isMantis ? 0.12 : 0.16) * wArm;
    P.handLPitch = (isMantis ? 0.34 : -0.22) * wArm;
    P.handRPitch = (isMantis ? 0.36 : -0.26) * wArm;
    P.clawLCurl = 0.88 * wArm;
    P.clawRCurl = 0.92 * wArm;
    P.jawOpen = 0.68 * w;
    return;
  }

  if (fighter.phase === 'active') {
    const kickBack = Math.exp(-pNorm * 5.5) * 0.18;
    const isLongNeck = id === 'boba_basilisk' || id === 'melon_mint_mantis';
    P.pelvisY -= 1.08;
    P.pelvisZ -= 0.54 + kickBack * 1.05;
    P.pelvisYaw = 0;
    P.spinePitch = 0.08 - kickBack * 0.4;
    P.spineYaw = 0;
    P.torsoPitch = 0.1 - kickBack * 0.55;
    P.torsoYaw = 0;
    // Level horizontal skull alignment aiming dead-on down the firing beam (zero sky-stare on Hydra/Mantis!)
    P.neck1Pitch = isLongNeck ? 0.14 : -0.08;
    P.neck1Yaw = 0;
    P.neck2Pitch = isLongNeck ? 0.08 : -0.04;
    P.neck2Yaw = 0;
    P.headPitch = isLongNeck ? -0.14 : -0.22;
    P.headYaw = 0;
    P.clavLYaw = 0.18;
    P.clavRYaw = -0.18;
    P.armLPitch = isMantis ? -0.66 : -0.34;
    P.armRPitch = isMantis ? -0.72 : -0.4;
    P.armLYaw = -0.16;
    P.armRYaw = 0.16;
    P.armLRoll = isMantis ? 0.78 : 0.64;
    P.armRRoll = isMantis ? -0.78 : -0.66;
    P.foreLPitch = isMantis ? -1.36 : -0.96;
    P.foreRPitch = isMantis ? -1.38 : -1.0;
    P.foreLRoll = -0.2;
    P.foreRRoll = 0.2;
    P.clawLCurl = 0.84;
    P.clawRCurl = 0.88;
    P.jawOpen = 1.06 + Math.sin(t * 34) * 0.06;
    return;
  }

  const r = heavySettle(pNorm, 0.3);
  P.torsoPitch = 0.3 * r;
  P.torsoYaw = (isTortoise ? 0.1 : 0.18) * r;
  P.jawOpen = 0.54 * r;
}

/**
 * Asymmetric Predatory Grapple Reach (`clinch_attempt`):
 * Lead claw reaches high for the rival's collar while rear claw hooks low for the underhook,
 * reading instantly as a grab telegraph from the isometric camera.
 *
 * @param {any} fighter
 * @param {{ isWindup: boolean, windT: number, pNorm: number, apexTremor: number }} env
 * @param {any} P
 */
export function applyClinchAttemptPose(fighter, env, P) {
  const { isWindup, windT, pNorm, apexTremor } = env;
  const isTortoise = fighter.spec.id === 'sandwich_tortoise';

  if (isWindup) {
    const w = coilHold(windT, 0.0);
    const wArm = coilHold(windT, 0.08);
    P.pelvisY -= 2.08 * w;
    P.wantSquashY = 1 - 0.15 * w;
    P.pelvisYaw = (isTortoise ? -0.2 : -0.3) * w;
    P.spinePitch = 0.24 * w;
    P.torsoPitch = 0.34 * w + apexTremor;
    P.torsoYaw = (isTortoise ? -0.16 : -0.36) * w;
    P.clavLYaw = 0.68 * wArm;
    P.clavRYaw = -0.52 * wArm;
    P.armLPitch = -2.02 * wArm + apexTremor;
    P.armRPitch = -1.58 * wArm + apexTremor;
    P.armLRoll = 1.52 * wArm;
    P.armRRoll = -1.34 * wArm;
    P.handLPitch = -0.68 * wArm;
    P.handRPitch = -0.68 * wArm;
    P.clawLCurl = -0.82;
    P.clawRCurl = -0.82;
    P.jawOpen = 0.96 * w;
    return;
  }

  const w = fighter.phase === 'active' ? crispStrike(pNorm, 0.0, 0.72) : heavySettle(pNorm, 0.32);
  // Grounded upright wrestler's grapple lunge (ZERO +90° kneeling floor bow!)
  P.pelvisY -= 0.72 * w;
  P.wantSquashY = lerp(1.0, 1.04, w);
  P.pelvisPitch = 0.06 * w;
  P.pelvisYaw = (isTortoise ? 0.16 : 0.22) * w;
  P.spinePitch = 0.14 * w;
  P.torsoPitch = 0.18 * w;
  P.torsoYaw = (isTortoise ? 0.14 : 0.26) * w;
  P.neck1Pitch = -0.14 * w;
  P.headPitch = -0.22 * w;
  P.headYaw = -(isTortoise ? 0.14 : 0.24) * w;
  P.clavLYaw = -0.22 * w;
  P.clavRYaw = 0.28 * w;
  // Wide staggered collar-and-underhook grapple reach with open claws!
  P.armRPitch = -1.36 * w;
  P.armLPitch = -1.08 * w;
  P.armRYaw = 0.22 * w;
  P.armLYaw = -0.22 * w;
  P.armRRoll = -0.38 * w;
  P.armLRoll = 0.36 * w;
  P.foreRPitch = -0.48 * w;
  P.foreLPitch = -0.64 * w;
  P.foreRRoll = -0.22 * w;
  P.foreLRoll = 0.22 * w;
  P.handLPitch = -0.32 * w;
  P.handRPitch = -0.38 * w;
  P.clawLCurl = -0.36 * w;
  P.clawRCurl = -0.36 * w;
  P.jawOpen = 0.74 * w;
}
