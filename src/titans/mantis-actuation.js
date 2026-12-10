// @ts-check
/**
 * Bespoke Praying-Mantis Wing/Gaster/Scythe Actuation & C0/C1 Power Move Choreography
 * for Titan 04: Melon Mint Mantis ("Melon-Grove Reaper", `src/titans/mantis-actuation.js`).
 */
import { angleDiff, clamp, damp, lerp, smooth, wrapAngle } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { TITAN_SCALE, applyMantisDefeatWings } from './defeat.js';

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

  const buzzFreq = isWingBurst ? 44 : 3.2 + sprint * 18;
  const buzzAmp = isWingBurst ? 0.42 : 0.06 + sprint * 0.22;
  const buzz = Math.sin(t * buzzFreq) * buzzAmp;

  let flare = 0.08 + sprint * 0.34 + airborne * 0.62;
  let liftPitch = 0.04 + sprint * 0.18 + airborne * 0.42;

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
  }

  J.wingL.rotation.x = damp(J.wingL.rotation.x, liftPitch + buzz * 0.55, k, dt);
  J.wingR.rotation.x = damp(J.wingR.rotation.x, liftPitch + buzz * 0.55, k, dt);
  J.wingL.rotation.y = damp(J.wingL.rotation.y, -flare - buzz * 0.45, k, dt);
  J.wingR.rotation.y = damp(J.wingR.rotation.y, flare + buzz * 0.45, k, dt);
  J.wingL.rotation.z = damp(J.wingL.rotation.z, -(flare * 0.68 + buzz * 0.75), k, dt);
  J.wingR.rotation.z = damp(J.wingR.rotation.z, flare * 0.68 + buzz * 0.75, k, dt);

  // Folded Praying-Mantis Neutral Scythe Poise & Honeydew Gaster Counter-Arch (outside active Arm-IK / moves)
  if (!fighter.cinePose && fighter.phase === 'idle' && (fighter._strikePinTimer || 0) <= 0 && (fighter.contactWeldTimer || 0) <= 0) {
    const idleK = clamp(1 - speed * 0.06, 0.2, 1.0);
    const foldArm = -0.78 * idleK;
    const foldFore = -1.28 * idleK;
    J.armL.rotation.x = damp(J.armL.rotation.x, J.armL.rotation.x + foldArm * 0.45, 16, dt);
    J.armR.rotation.x = damp(J.armR.rotation.x, J.armR.rotation.x + foldArm * 0.45, 16, dt);
    J.forearmL.rotation.x = damp(J.forearmL.rotation.x, lerp(J.forearmL.rotation.x, foldFore, 0.58 * idleK), 18, dt);
    J.forearmR.rotation.x = damp(J.forearmR.rotation.x, lerp(J.forearmR.rotation.x, foldFore, 0.58 * idleK), 18, dt);
    // Slight upward mantis abdomen curl on `tail1..tail3`
    if (J.tail1) J.tail1.rotation.x = damp(J.tail1.rotation.x, 0.22 + sprint * 0.14, 14, dt);
    if (J.tail2) J.tail2.rotation.x = damp(J.tail2.rotation.x, 0.12, 14, dt);
  }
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
      // Act II: 540° Corkscrew Wing-Thruster Sky-Hoist & Inverted Izuna Tombstone Dive
      const airP = (p - 0.24) / 0.4;
      const sAir = smooth(airP);
      const ang = airP * Math.PI;
      const spinAngle = dir.stageYaw + dir.hemiSign * sAir * Math.PI * 3.0;
      const sinSpin = Math.sin(spinAngle);
      const cosSpin = Math.cos(spinAngle);

      const centerX = lerp(lockMidX, dropX, sAir);
      const centerZ = lerp(lockMidZ, dropZ, sAir);
      const invK = smooth(clamp(airP / 0.54, 0, 1));
      const pairHalf = (lerp(5.1, 6.15, Math.sin(ang)) + Math.sin(invK * Math.PI) * 2.25) * TITAN_SCALE;
      const climbEnvelope = Math.pow(Math.sin(ang), 0.75) * (19.6 * TITAN_SCALE);
      const diveLead = smooth(clamp((airP - 0.46) / 0.44, 0, 1));

      atk.x = centerX - sinSpin * pairHalf * (1 - diveLead * 0.12);
      atk.z = centerZ - cosSpin * pairHalf * (1 - diveLead * 0.12);
      atk.y = climbEnvelope + (1 - sAir) * 1.0 + diveLead * 3.4;
      atk.yaw = spinAngle;

      vic.x = centerX + sinSpin * pairHalf * (1 - diveLead * 0.18);
      vic.z = centerZ + cosSpin * pairHalf * (1 - diveLead * 0.18);
      vic.y = (1 - airP) * 3.8 + climbEnvelope + (1 - diveLead) * 1.4 + airP * 1.8;
      vic.yaw = wrapAngle(spinAngle + Math.PI);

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

      const holdGrip = 1 - smooth(clamp((airP - 0.55) / 0.25, 0, 1));
      atk.cinePose = {
        pelvisY: -0.95,
        pelvisPitch: lerp(-0.18, 0.36, diveLead),
        pelvisRoll: dir.hemiSign * 0.22 * Math.sin(ang),
        torsoPitch: lerp(-0.16, 0.38, diveLead),
        headPitch: lerp(0.18, -0.26, diveLead),
        armLPitch: -1.78,
        armRPitch: -1.78,
        armLRoll: 0.56,
        armRRoll: -0.56,
        foreLPitch: -1.08,
        foreRPitch: -1.08,
        legLPitch: -0.58,
        legRPitch: -0.58,
        gripPartner: holdGrip,
        gripHigh: false,
        clawCurl: 1.2,
        wingFlare: 1.0,
        jawOpen: 0.86,
      };
      // Smoothly invert victim (`+2.36 rad` Tombstone head/shoulder-down lock) during corkscrew climb & dive!
      vic.cinePose = {
        pelvisY: -1.05 * invK,
        pelvisPitch: 2.36 * invK,
        torsoPitch: 0.24 * Math.sin(ang),
        armLPitch: 0.62,
        armRPitch: 0.62,
        legLPitch: -1.24,
        legRPitch: -1.24,
        jawOpen: 0.88,
      };
    } else {
      // Act III: Tombstone Crater Impact & Raptorial Winged Back-Vault Disengage
      const rebRaw = (p - 0.64) / 0.36;
      const k3 = smooth(rebRaw);
      const landAtkX = dropX - sinY * (13.0 * TITAN_SCALE);
      const landAtkZ = dropZ - cosY * (13.0 * TITAN_SCALE);

      atk.x = lerp(dropX - sinY * (3.8 * TITAN_SCALE), landAtkX, k3);
      atk.z = lerp(dropZ - cosY * (3.8 * TITAN_SCALE), landAtkZ, k3);
      atk.y = (1 - k3) * 8.8 + Math.sin(rebRaw * Math.PI) * (9.4 * TITAN_SCALE);
      atk.yaw = lerpAngle(wrapAngle(dir.stageYaw + dir.hemiSign * Math.PI), dir.stageYaw, k3);

      const rollUp = smooth(clamp((k3 - 0.24) / 0.76, 0, 1));
      vic.x = dropX + sinY * (1.8 * k3);
      vic.z = dropZ + cosY * (1.8 * k3);
      vic.y = lerp(2.2, 0, clamp(k3 * 3.4, 0, 1));
      vic.yaw = wrapAngle(dir.stageYaw + Math.PI);

      atk.cinePose = {
        pelvisY: lerp(-1.15, -0.55, k3),
        squashY: lerp(0.92, 1.0, k3),
        pelvisPitch: -0.24 * Math.sin(rebRaw * Math.PI),
        torsoPitch: lerp(0.26, 0.08, k3),
        headPitch: -0.16,
        armLPitch: lerp(-1.45, -0.78, k3),
        armRPitch: lerp(-1.45, -0.78, k3),
        foreLPitch: lerp(-0.95, -1.22, k3),
        foreRPitch: lerp(-0.95, -1.22, k3),
        legLPitch: -0.75 * Math.sin(rebRaw * Math.PI),
        legRPitch: -0.75 * Math.sin(rebRaw * Math.PI),
        wingFlare: 0.95 * (1 - k3 * 0.65),
        jawOpen: lerp(0.76, 0.28, k3),
      };
      vic.cinePose = {
        pelvisY: lerp(-1.15, -1.92, rollUp),
        squashY: 0.86,
        pelvisPitch: lerp(2.36, 0.26, rollUp),
        torsoPitch: 0.24,
        jawOpen: 0.64,
      };
    }
    return true;
  }

  if (pm.id === 'twin_scythe_skyscraper_bisection') {
    const skidK = smooth(clamp(p / 0.26, 0, 1));
    const postK = p > 0.64 ? smooth((p - 0.64) / 0.36) : 0;
    const impX = dir.vic0.x + sinY * 3.0;
    const impZ = dir.vic0.z + cosY * 3.0;
    const coilX = dir.atk0.x - sinY * 1.2;
    const coilZ = dir.atk0.z - cosY * 1.2;
    const cleaveHitX = impX - sinY * (10.9 * TITAN_SCALE);
    const cleaveHitZ = impZ - cosY * (10.9 * TITAN_SCALE);

    vic.x = lerp(dir.vic0.x, impX, skidK) + sinY * (3.6 * postK);
    vic.z = lerp(dir.vic0.z, impZ, skidK) + cosY * (3.6 * postK);
    vic.y = lerp(dir.vic0.y, 0, skidK);
    vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), skidK);

    if (p < 0.24) {
      const k = smooth(p / 0.24);
      atk.x = lerp(dir.atk0.x, coilX, k);
      atk.z = lerp(dir.atk0.z, coilZ, k);
      atk.y = lerp(dir.atk0.y, 0, k);
      atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, k);
      atk.cinePose = {
        pelvisY: -1.65 * k,
        squashY: 1 - 0.12 * k,
        torsoPitch: 0.22 * k,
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
    } else if (p < 0.64) {
      const airP = (p - 0.24) / 0.4;
      const sAir = smooth(airP);
      atk.x = lerp(coilX, cleaveHitX, sAir);
      atk.z = lerp(coilZ, cleaveHitZ, sAir);
      atk.y = Math.sin(airP * Math.PI) * 19.2 + sAir * 6.3;
      atk.yaw = dir.stageYaw;

      const guillotineDown = airP < 0.58 ? -2.38 : lerp(-2.38, -0.52, smooth((airP - 0.58) / 0.42));
      if (airP >= 0.72 && dir._beatBlowIdx !== 7) {
        dir._beatBlowIdx = 7;
        const sx = lerp(atk.x, vic.x, 0.54);
        const sz = lerp(atk.z, vic.z, 0.54);
        dir.fx?.slashArc?.(sx, 11.2, sz, dir.stageYaw, 18.5, 0xecff96, false);
        dir.fx?.slashArc?.(sx, 10.6, sz, dir.stageYaw, 18.5, 0x4ee878, true);
      }

      atk.cinePose = {
        pelvisY: -0.85,
        pelvisPitch: 0.18 * Math.sin(airP * Math.PI),
        torsoPitch: airP < 0.58 ? -0.22 : 0.34,
        headPitch: -0.18,
        armLPitch: guillotineDown,
        armRPitch: guillotineDown,
        armLRoll: 0.62,
        armRRoll: -0.62,
        foreLPitch: -0.78,
        foreRPitch: -0.78,
        legLPitch: -0.95,
        legRPitch: -0.95,
        wingFlare: 1.0,
        jawOpen: 0.96,
      };
      vic.cinePose = { pelvisY: -1.78, pelvisPitch: -0.24 * sAir, torsoPitch: -0.26 * sAir, headPitch: -0.44, jawOpen: 0.78 };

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
      const reb = (p - 0.64) / 0.36;
      const sReb = smooth(reb);
      atk.x = lerp(cleaveHitX, impX - sinY * (13.4 * TITAN_SCALE), sReb);
      atk.z = lerp(cleaveHitZ, impZ - cosY * (13.4 * TITAN_SCALE), sReb);
      atk.y = (1 - sReb) * 6.3 + Math.sin(reb * Math.PI) * 2.0;
      atk.yaw = dir.stageYaw;
      atk.cinePose = {
        pelvisY: -1.25 * (1 - sReb * 0.35),
        squashY: 0.9 + sReb * 0.1,
        torsoPitch: 0.18 * (1 - sReb * 0.5),
        headPitch: -0.14,
        armLPitch: lerp(-0.52, -0.78, sReb),
        armRPitch: lerp(-0.52, -0.78, sReb),
        wingFlare: 0.85 * (1 - sReb * 0.65),
        jawOpen: 0.78 * (1 - sReb * 0.5),
      };
      vic.cinePose = { pelvisY: -2.06, squashY: 0.86, pelvisPitch: -0.28, torsoPitch: -0.28, headPitch: -0.34, jawOpen: 0.62 };
    }
    return true;
  }

  return false;
}
