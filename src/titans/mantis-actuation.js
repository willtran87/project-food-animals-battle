// @ts-check
/**
 * Bespoke Praying-Mantis Wing/Gaster/Scythe Actuation & C0/C1 Power Move Choreography
 * for Titan 04: Melon Mint Mantis ("Melon-Grove Reaper", `src/titans/mantis-actuation.js`).
 */
import { angleDiff, clamp, damp, lerp, smooth, wrapAngle } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { TITAN_SCALE, applyMantisDefeatWings } from './defeat.js';
import { getMantisVictoryWings } from './victory.js';
import { headDrop, readHold } from './grip-hold.js';
import { CLIMAX_P, groundBounce, launchOut } from '../combat/powermove-timing.js';

/**
 * Piledriver hold: where the rival's ribs sit from the Mantis's shoulders (ahead, up) in the air and in the dive,
 * how far the Mantis folds over it, and how deep the skull goes into the street.
 */
const PILE = { airF: 10.5, airY: -4, diveF: 9.5, diveY: -7, lean: 0.36, legs: -0.9, skull: 2.2 };

/** @param {number} a @param {number} b @param {number} t */
function lerpAngle(a, b, t) {
  return wrapAngle(a + angleDiff(a, b) * clamp(t, 0, 1));
}

/**
 * Drive Melon Mint Mantis's Mint-Leaf Dorsal Elytra Wing flutter (`wingL`, `wingR`),
 * Honeydew-Melon Gaster counter-balance arch, and folded raptorial praying-mantis scythe posture!
 * @param {any} fighter
 * @param {number} dt
 * @param {boolean} [inHitstop=false]
 */
export function updateMantisActuation(fighter, dt, inHitstop = false) {
  const J = fighter?.rig?.joints;
  if (!J?.wingL || !J?.wingR || fighter?.spec?.id !== 'melon_mint_mantis') return;
  if (!fighter.isAlive && !fighter.cinePose) {
    applyMantisDefeatWings(fighter, J, dt);
    return;
  }

  if (fighter.cinePose && !inHitstop) {
    fighter.animTime = (fighter.animTime || 0) + dt;
  }
  const t = fighter.animTime || 0;
  const speed = Math.hypot(fighter.vx || 0, fighter.vz || 0);
  const sprint = smoother(clamp((speed - 14.5) / 7.5, 0, 1));
  const airborne = clamp((fighter.y || 0) / 4.5, 0, 1);
  const mv = fighter.currentMove;
  const k = inHitstop ? 38 : 22;

  const isWingBurst =
    airborne > 0.08 ||
    fighter.phase === 'heave' ||
    (fighter.parryFlashTimer || 0) > 0 ||
    (mv && (mv.id === 'charge_heavy' || mv.id === 'heavy' || mv.id === 'apex_starter' || mv.id === 'riposte') && fighter.phase !== 'recovery');

  const walkDrive = clamp((speed - 1.4) / 10.0, 0, 1);
  const buzzFreq = isWingBurst ? 44 : 3.2 + walkDrive * 7.5 + sprint * 14;
  const buzzAmp = isWingBurst ? 0.42 : 0.05 + walkDrive * 0.08 + sprint * 0.18;
  const buzz = Math.sin(t * buzzFreq) * buzzAmp;

  let flare = 0.08 + walkDrive * 0.08 + sprint * 0.3 + airborne * 0.62;
  let liftPitch = 0.04 + walkDrive * 0.05 + sprint * 0.16 + airborne * 0.42;

  if (fighter.cinePose) {
    const wf = fighter.cinePose.wingFlare ?? (fighter.phase === 'power_victim' ? 0.15 : 0.72);
    flare = wf * 0.85;
    liftPitch = wf * 0.45;
  } else if (fighter.phase === 'brace') {
    // Scissor-Cross Scythe Guard: dorsal Mint Elytra fan out behind shoulders like an armored mantle!
    const pFlash = smoother(clamp((fighter.parryFlashTimer || 0) / 0.24, 0, 1));
    flare = 0.36 + pFlash * 0.52;
    liftPitch = 0.22 + pFlash * 0.32;
  } else if (fighter.phase === 'toppled') {
    flare = 0.14;
    liftPitch = -0.18;
  } else if (isWingBurst) {
    flare = Math.max(flare, 0.66);
    liftPitch = Math.max(liftPitch, 0.38);
  } else if (fighter.victoryActive && fighter.phase === 'idle') {
    const vw = getMantisVictoryWings(fighter, speed);
    if (vw) {
      flare = lerp(flare, vw.flare, vw.w);
      liftPitch = lerp(liftPitch, vw.liftPitch, vw.w);
    }
  }

  const vicWings = !fighter.cinePose && fighter.victoryActive && fighter.phase === 'idle' ? getMantisVictoryWings(fighter, speed) : null;
  const effBuzz = vicWings ? lerp(buzz, vicWings.buzz, vicWings.w) : buzz;

  J.wingL.rotation.x = damp(J.wingL.rotation.x, liftPitch + effBuzz * 0.55, k, dt);
  J.wingR.rotation.x = damp(J.wingR.rotation.x, liftPitch + effBuzz * 0.55, k, dt);
  J.wingL.rotation.y = damp(J.wingL.rotation.y, -flare - effBuzz * 0.45, k, dt);
  J.wingR.rotation.y = damp(J.wingR.rotation.y, flare + effBuzz * 0.45, k, dt);
  J.wingL.rotation.z = damp(J.wingL.rotation.z, -(flare * 0.68 + effBuzz * 0.75), k, dt);
  J.wingR.rotation.z = damp(J.wingR.rotation.z, flare * 0.68 + effBuzz * 0.75, k, dt);
}

/**
 * C0/C1-Continuous Zero-Teleport, Zero-Clip Power Move Choreography for Melon Mint Mantis
 * (`mint_wing_izuna_piledriver` & `twin_scythe_skyscraper_bisection`).
 * @param {any} dir PowerMoveDirector
 * @param {KB.PowerMoveSpec} pm
 * @param {any} atk
 * @param {any} vic
 * @param {number} p
 * @param {number} sinY @param {number} cosY
 * @returns {boolean}
 */
export function choreographMantisPowerMove(dir, pm, atk, vic, p, sinY, cosY) {
  const slot = atk.slot;

  if (pm.id === 'mint_wing_izuna_piledriver') {
    dir.clearCutsceneBeam(slot);
    const lockSep = 10.2 * TITAN_SCALE;
    const lockAtkX = dir.vic0.x - sinY * lockSep;
    const lockAtkZ = dir.vic0.z - cosY * lockSep;
    const lockMidX = (lockAtkX + dir.vic0.x) * 0.5;
    const lockMidZ = (lockAtkZ + dir.vic0.z) * 0.5;
    const dropX = dir.vic0.x + sinY * (10.8 * TITAN_SCALE);
    const dropZ = dir.vic0.z + cosY * (10.8 * TITAN_SCALE);

    if (p < 0.24) {
      dir._carry = null;
      // Act I: Raptorial X-Vice Scythe Lock & Mint-Gale Wing Updraft
      const k = smooth(p / 0.24);
      const kTurn = smooth(clamp(p / 0.14, 0, 1));
      const kClose = smooth(clamp((p - 0.05) / 0.19, 0, 1));

      atk.x = lerp(dir.atk0.x, lockAtkX, kClose);
      atk.z = lerp(dir.atk0.z, lockAtkZ, kClose);
      atk.y = lerp(dir.atk0.y, 0, k);
      atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, k);

      vic.x = dir.vic0.x;
      vic.z = dir.vic0.z;
      vic.y = lerp(dir.vic0.y, 4.6, kClose);
      vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), kTurn);

      if (p >= 0.16 && dir._beatBlowIdx !== 1) {
        dir._beatBlowIdx = 1;
        dir.fx?.ring?.(dir.vic0.x, dir.vic0.z, 1.8, 17.5, 0x58ff88, 0.42);
        dir.fx?.dustPlume?.(dir.vic0.x, dir.vic0.z, 9, 11.5);
        dir.camera?.addShake(0.85);
        dir.audio?.playImpact?.(0.88, 'hit');
      }

      atk.cinePose = {
        pelvisY: -1.58 * k,
        squashY: 1 - 0.1 * k,
        torsoPitch: 0.18 * kClose,
        headPitch: -0.2 * kClose,
        wingFlare: 0.45 + 0.55 * k,
        gripPartner: kClose,
        gripHigh: false,
        gripRear: false,
        clawCurl: 1.18,
        jawOpen: 0.56 * k,
      };
      vic.cinePose = {
        pelvisY: -0.45 * (1 - k),
        torsoPitch: 0.14 * k,
        armLPitch: 0.48 * k,
        armRPitch: 0.48 * k,
        legLPitch: -0.92 * k,
        legRPitch: -0.92 * k,
        jawOpen: 0.74,
      };
    } else if (p < 0.64) {
      // Act II: 720° corkscrew hoist. The rival stays chest to chest at arm's length and cartwheels upside down at
      // the top, so its shell or cup is never between the bodies; then both drop at full speed, skull first.
      // Two whole turns bring the pair back onto the stage line, so Act III picks up exactly where this ends.
      const airP = (p - 0.24) / 0.4;
      const turnU = clamp(airP / 0.96, 0, 1);
      const sAir = lerp(turnU, smooth(turnU), 0.6);
      const ang = airP * Math.PI;
      const spinAngle = dir.stageYaw + dir.hemiSign * sAir * Math.PI * 4.0;
      const sinSpin = Math.sin(spinAngle);
      const cosSpin = Math.cos(spinAngle);
      const centerX = lerp(lockMidX, dropX, sAir);
      const centerZ = lerp(lockMidZ, dropZ, sAir);

      const h = readHold(atk, vic);
      if (!dir._carry) {
        const f = Math.hypot(vic.x - atk.x, vic.z - atk.z) + h.gripF - h.shoulderF;
        const y = vic.y + h.gripY - atk.y - h.shoulderY;
        dir._carry = { f, y };
      }
      const flip = smooth(clamp((airP - 0.3) / 0.38, 0, 1));
      const plunge = Math.pow(clamp((airP - 0.68) / 0.32, 0, 1), 1.6);
      const dive = smooth(clamp((airP - 0.5) / 0.4, 0, 1));
      const out = smooth(clamp(airP / 0.3, 0, 1));
      const holdF = lerp(lerp(dir._carry.f, PILE.airF, out), PILE.diveF, dive);
      const holdY = lerp(lerp(dir._carry.y, PILE.airY, out), PILE.diveY, dive);

      const sep = h.shoulderF + holdF - h.gripF;
      atk.x = centerX - sinSpin * sep * 0.5;
      atk.z = centerZ - cosSpin * sep * 0.5;
      const climb = smooth(clamp(airP / 0.56, 0, 1)) * (19.6 * TITAN_SCALE);
      const planted = Math.max(0, headDrop(vic) + PILE.skull - h.shoulderY - holdY);
      atk.y = lerp(climb, planted, plunge);
      atk.yaw = spinAngle;

      // Turns around the claws, not around its own hips
      vic.x = centerX + sinSpin * sep * 0.5 - cosSpin * h.gripS;
      vic.z = centerZ + cosSpin * sep * 0.5 + sinSpin * h.gripS;
      vic.y = atk.y + h.shoulderY + holdY - h.gripY;
      vic.yaw = wrapAngle(spinAngle + Math.PI);
      dir._plant = { sep, atkY: planted, vicY: vic.y - atk.y + planted };

      // Apex sonic mint-gale ring & slash ribbon as Mantis inverts the rival for the Tombstone dive
      if (airP >= 0.5 && dir._beatBlowIdx !== 2) {
        dir._beatBlowIdx = 2;
        dir.fx?.slashArc?.(centerX, atk.y + 8.5, centerZ, spinAngle, 17.5, 0xecff96, false);
        dir.fx?.slashArc?.(centerX, atk.y + 7.5, centerZ, wrapAngle(spinAngle + Math.PI), 17.5, 0x4ee878, true);
        dir.camera?.addShake(0.95);
        dir.audio?.playRoar?.('melon_mint_mantis', 0.85);
      }

      if (Math.random() < 0.68) {
        dir.fx?.burst(centerX, atk.y + 6.5, centerZ, {
          count: 4,
          colors: [0x6eff92, 0xecff96, 0xffffff],
          speed: 17,
          size: 0.82,
          life: 0.38,
        });
      }

      atk.cinePose = {
        pelvisY: -0.95,
        pelvisPitch: lerp(-0.18, PILE.lean, dive),
        pelvisRoll: dir.hemiSign * 0.22 * Math.sin(ang),
        torsoPitch: lerp(-0.16, PILE.lean, dive),
        headPitch: lerp(0.18, -0.26, dive),
        legLPitch: lerp(-0.58, PILE.legs, dive),
        legRPitch: lerp(-0.58, PILE.legs, dive),
        gripPartner: 1,
        gripRoll: flip,
        gripClaw: 1.1,
        wingFlare: 1.0,
        jawOpen: 0.86,
      };
      vic.cinePose = {
        pelvisY: -0.6 * flip,
        pelvisRoll: dir.hemiSign * Math.PI * flip,
        torsoPitch: 0.12 * Math.sin(ang),
        armLPitch: 0.62,
        armRPitch: 0.62,
        armLRoll: lerp(0.4, 1.1, flip),
        armRRoll: lerp(-0.4, -1.1, flip),
        legLPitch: lerp(-0.92, -0.35, flip),
        legRPitch: lerp(-0.92, -0.7, flip),
        jawOpen: 0.88,
      };
    } else {
      // Act III: skull-first crater, a beat planted upside down, then the rival keels over as the Mantis vaults clear
      const rebRaw = (p - 0.64) / 0.36;
      const k3 = smooth(rebRaw);
      const plant = dir._plant || { sep: 12.8, atkY: 3.4, vicY: 1.8 };
      const vault = smooth(clamp((rebRaw - 0.05) / 0.7, 0, 1));
      const atkAlong = lerp(-plant.sep * 0.5, -13.0 * TITAN_SCALE, vault);

      atk.x = dropX + sinY * atkAlong;
      atk.z = dropZ + cosY * atkAlong;
      atk.y = plant.atkY * (1 - vault) + Math.sin(vault * Math.PI) * (9.4 * TITAN_SCALE);
      atk.yaw = dir.stageYaw;

      const keel = smooth(clamp((rebRaw - 0.12) / 0.4, 0, 1));
      const rollUp = smooth(clamp((k3 - 0.5) / 0.5, 0, 1));
      const lying = Math.sin(clamp(keel * 0.5 + rollUp * 0.5, 0, 1) * Math.PI);
      const vicAlong = plant.sep * 0.5 + 3.4 * keel;
      vic.x = dropX + sinY * vicAlong;
      vic.z = dropZ + cosY * vicAlong;
      vic.y = plant.vicY * (1 - keel) + groundBounce((rebRaw - 0.45) / 0.3) * 1.2;
      if (keel >= 0.98) dir.landBeat(10, { ground: true, power: 0.8 });
      if (vault >= 1) dir.landBeat(11, { ground: true, power: 0.45, x: atk.x, z: atk.z });
      vic.yaw = wrapAngle(dir.stageYaw + Math.PI);

      atk.cinePose = {
        pelvisY: lerp(-1.15, -0.55, k3),
        squashY: lerp(0.92, 1.0, k3),
        pelvisPitch: lerp(PILE.lean, 0, smooth(clamp(rebRaw / 0.4, 0, 1))) - 0.24 * Math.sin(rebRaw * Math.PI),
        torsoPitch: lerp(PILE.lean, 0.08, smooth(clamp(rebRaw / 0.4, 0, 1))),
        headPitch: -0.16,
        armLPitch: lerp(-1.45, -0.78, k3),
        armRPitch: lerp(-1.45, -0.78, k3),
        foreLPitch: lerp(-0.95, -1.22, k3),
        foreRPitch: lerp(-0.95, -1.22, k3),
        legLPitch: lerp(PILE.legs, -0.75 * Math.sin(rebRaw * Math.PI), smooth(clamp(rebRaw / 0.3, 0, 1))),
        legRPitch: lerp(PILE.legs, -0.75 * Math.sin(rebRaw * Math.PI), smooth(clamp(rebRaw / 0.3, 0, 1))),
        gripPartner: 1 - smooth(clamp((rebRaw - 0.02) / 0.1, 0, 1)),
        gripRoll: 1,
        gripClaw: lerp(1.1, -0.2, smooth(clamp(rebRaw / 0.1, 0, 1))),
        wingFlare: 0.95 * (1 - k3 * 0.65),
        jawOpen: lerp(0.76, 0.28, k3),
      };
      vic.cinePose = {
        pelvisY: lerp(-0.6, -1.92, rollUp) - 3.4 * lying,
        squashY: 0.86,
        pelvisRoll: dir.hemiSign * Math.PI * (1 - 0.5 * keel - 0.5 * rollUp),
        pelvisPitch: 0.26 * rollUp,
        torsoPitch: 0.24 * rollUp,
        armLPitch: lerp(0.62, 0, rollUp),
        armRPitch: lerp(0.62, 0, rollUp),
        armLRoll: lerp(1.1, 0.4, keel),
        armRRoll: lerp(-1.1, -0.4, keel),
        jawOpen: 0.64,
      };
    }
    return true;
  }

  if (pm.id === 'twin_scythe_skyscraper_bisection') {
    // Coil, hang overhead with both scythes high, one falling cut, a held breath, then the wound opens
    const OPEN_P = 0.77;
    const skidK = smooth(clamp(p / 0.26, 0, 1));
    const impX = dir.vic0.x + sinY * 3.0;
    const impZ = dir.vic0.z + cosY * 3.0;
    const coilX = dir.atk0.x - sinY * 2.6;
    const coilZ = dir.atk0.z - cosY * 2.6;
    const cleaveHitX = impX - sinY * (11.6 * TITAN_SCALE);
    const cleaveHitZ = impZ - cosY * (11.6 * TITAN_SCALE);
    const blown = clamp((p - OPEN_P) / 0.16, 0, 1);

    vic.x = lerp(dir.vic0.x, impX, skidK) + sinY * (6.2 * launchOut(blown));
    vic.z = lerp(dir.vic0.z, impZ, skidK) + cosY * (6.2 * launchOut(blown));
    vic.y = lerp(dir.vic0.y, 0, skidK) + groundBounce(blown) * 2.4;
    vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), skidK);

    if (p < 0.24) {
      const k = smooth(p / 0.24);
      const load = smooth(clamp((p - 0.12) / 0.1, 0, 1));
      atk.x = lerp(dir.atk0.x, coilX, k);
      atk.z = lerp(dir.atk0.z, coilZ, k);
      atk.y = lerp(dir.atk0.y, 0, k);
      atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, k);
      atk.cinePose = {
        pelvisY: -1.2 * k - 0.75 * load,
        squashY: 1 - 0.14 * load,
        torsoPitch: 0.16 * k + 0.16 * load,
        headPitch: -0.24 * k,
        armLPitch: -2.18 * k,
        armRPitch: -2.18 * k,
        armLRoll: -0.48 * k,
        armRRoll: 0.48 * k,
        foreLPitch: -1.1 * k,
        foreRPitch: -1.1 * k,
        wingFlare: 0.95 * k,
        jawOpen: 0.72,
      };
      vic.cinePose = { pelvisY: -1.48 * k, torsoPitch: -0.18 * k, headPitch: -0.22 * k };
    } else if (p < CLIMAX_P) {
      const airP = (p - 0.24) / 0.4;
      const leap = launchOut(airP / 0.6, 1.8);
      const fall = Math.pow(clamp((airP - 0.72) / 0.28, 0, 1), 1.6);
      // The scythes stay cocked until the last instant and arrive with the body
      const cut = Math.pow(clamp((airP - 0.86) / 0.14, 0, 1), 1.5);
      const along = 0.72 * smooth(clamp(airP / 0.8, 0, 1)) + 0.28 * fall;
      atk.x = lerp(coilX, cleaveHitX, along);
      atk.z = lerp(coilZ, cleaveHitZ, along);
      atk.y = 21.5 * leap * (1 - fall) + 6.3 * fall;
      atk.yaw = dir.stageYaw;

      const arm = lerp(lerp(-2.18, -2.62, leap), -0.5, cut);
      atk.cinePose = {
        pelvisY: lerp(-1.95, -0.85, clamp(airP / 0.12, 0, 1)),
        squashY: 1.06 - 0.06 * fall,
        pelvisPitch: 0.14 * leap + 0.12 * fall,
        torsoPitch: lerp(-0.3 * leap, 0.46, cut),
        headPitch: -0.18,
        armLPitch: arm,
        armRPitch: arm,
        armLRoll: lerp(0.62, -0.2, cut),
        armRRoll: lerp(-0.62, 0.2, cut),
        foreLPitch: lerp(-1.15, -0.4, cut),
        foreRPitch: lerp(-1.15, -0.4, cut),
        legLPitch: lerp(-1.15, -0.45, fall),
        legRPitch: lerp(-0.6, -0.95, fall),
        wingFlare: 1.0,
        jawOpen: 0.96,
      };
      vic.cinePose = { pelvisY: -1.6, pelvisPitch: -0.12 * leap, torsoPitch: -0.24 * leap, headPitch: -0.5 * leap, jawOpen: 0.78 };

      if (Math.random() < 0.55) {
        dir.fx?.burst(atk.x - sinY * 2.4, atk.y + 5.4, atk.z - cosY * 2.4, {
          count: 3,
          colors: [0x6eff92, 0xecff96],
          speed: 15,
          size: 0.75,
          life: 0.36,
        });
      }
    } else {
      const reb = (p - CLIMAX_P) / (1 - CLIMAX_P);
      const drop = smooth(clamp(reb / 0.2, 0, 1));
      const rise = smooth(clamp((p - 0.86) / 0.12, 0, 1));
      if (dir._beatBlowIdx < 10) {
        const sx = lerp(atk.x, vic.x, 0.54);
        const sz = lerp(atk.z, vic.z, 0.54);
        if (dir._slashShown !== dir.spec) {
          dir._slashShown = dir.spec;
          dir.fx?.slashArc?.(sx, 11.2, sz, dir.stageYaw, 18.5, 0xecff96, false);
          dir.fx?.slashArc?.(sx, 10.6, sz, dir.stageYaw, 18.5, 0x4ee878, true);
        }
        if (p >= OPEN_P) {
          dir._slashShown = null;
          dir.fx?.slashArc?.(vic.x, 14, vic.z, dir.stageYaw, 22, 0xffffff, false);
          dir.landBeat(10, { power: 1.35, side: dir.hemiSign, x: vic.x, z: vic.z, colors: [0x58ff88, 0xecff96, 0xffffff] });
        }
      }
      atk.x = cleaveHitX;
      atk.z = cleaveHitZ;
      atk.y = 6.3 * (1 - drop);
      atk.yaw = dir.stageYaw;
      // Lands low with the blades swept through and does not move until the rival comes apart
      atk.cinePose = {
        pelvisY: lerp(-1.1, -1.95, drop) + 1.2 * rise,
        squashY: lerp(1, 0.92, drop) + 0.08 * rise,
        torsoPitch: lerp(0.46, 0.34, drop) - 0.26 * rise,
        torsoYaw: 0.1 * drop * (1 - rise),
        headPitch: lerp(-0.16, 0.16, drop) - 0.34 * rise,
        armLPitch: lerp(-0.5, 0.3, drop) - 1.1 * rise,
        armRPitch: lerp(-0.5, 0.3, drop) - 1.1 * rise,
        armLRoll: lerp(-0.2, 0.7, drop),
        armRRoll: lerp(0.2, -0.7, drop),
        foreLPitch: lerp(-0.4, -0.12, drop) - 0.9 * rise,
        foreRPitch: lerp(-0.4, -0.12, drop) - 0.9 * rise,
        wingFlare: lerp(1, 0.3, drop) + 0.4 * rise,
        jawOpen: 0.2 + 0.7 * rise,
      };
      vic.cinePose = {
        pelvisY: lerp(-1.6, -2.06, launchOut(blown)),
        squashY: blown > 0 ? 0.88 : 1,
        pelvisPitch: -0.12 - 0.18 * launchOut(blown),
        torsoPitch: -0.24 - 0.08 * blown,
        headPitch: lerp(-0.5, 0.1, smooth(blown)),
        jawOpen: 0.9,
        // Frozen upright, not struggling, until the cut opens
        struggle: blown > 0 ? 0.2 : 0,
      };
    }
    return true;
  }

  return false;
}
