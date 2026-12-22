// @ts-check
/**
 * Colossal Kaiju Scale Constant & Sensational Multi-Stage Defeat Choreography (`src/titans/defeat.js`).
 *  - Exports `TITAN_SCALE = 1.48` (+48% taller, wider, deeper = 3.24x physical 3D monster volume).
 *  - Drives a 3-Act Kaiju Death-Throes & Culinary Overload Finale whenever any Titan reaches 0 HP:
 *      Act I  (0.00s..0.90s): Slow-mo fatal rupture, armor shatter, incandescent core meltdown & agonized skyward death-roar.
 *      Act II (0.90s..1.48s): Asymmetric 100,000-ton timber-fall collapse onto the downtown boulevard.
 *      Act III(1.48s+):       Earth-shattering street touchdown crater, culinary geyser pool & fading post-mortem twitches.
 */
import * as THREE from 'three';
import { TUNE } from '../core/tune.js';
import { clamp, damp, lerp, wrapAngle } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';

/** Physical 3D world-space scale multiplier applied uniformly across all Food Monster rigs, IK, volumes & reach. */
export const TITAN_SCALE = 1.48;

const _koShock = new THREE.Vector3();

/** @type {Record<string, { colors: number[], flash: number, hazard: KB.HazardKind }>} */
const KO_PALETTES = {
  sandwich_tortoise: {
    colors: [0xffd24a, 0xff7b1c, 0x68b844, 0xe03c28, 0xe2a85c],
    flash: 0xffe498,
    hazard: 'butter',
  },
  yogurt_yeti: {
    colors: [0x7ef6ff, 0xffffff, 0xe6456a, 0x9b5de5, 0x38b6ff],
    flash: 0xc8f8ff,
    hazard: 'frost',
  },
  boba_basilisk: {
    colors: [0xc982ff, 0xffe4bd, 0x240b24, 0x9d4edd, 0xffffff],
    flash: 0xe8baff,
    hazard: 'tapioca',
  },
  melon_mint_mantis: {
    colors: [0x7eff98, 0xecff82, 0x2ec47a, 0xffffff, 0xff9e6d],
    flash: 0xcaffd4,
    hazard: 'mint_acid',
  },
};

/**
 * Initialize multi-stage defeat state on a Titan the moment its HP drops to 0.
 * @param {any} fighter
 * @param {number} [knockX=0]
 * @param {number} [knockZ=0]
 * @param {boolean} [fromCutscene=false]
 */
export function beginFighterDefeat(fighter, knockX = 0, knockZ = 0, fromCutscene = false) {
  fighter.y = 0;
  fighter.phase = 'toppled';
  fighter.currentMove = null;
  fighter.clinchPartner = null;
  fighter.clinchPose = null;
  fighter.koTime = fromCutscene ? 0.18 : 0;
  fighter._koStage = fromCutscene ? 1 : 0;
  fighter._koBurstAcc = 0;
  const cross = Math.sin(fighter.yaw) * knockZ - Math.cos(fighter.yaw) * knockX;
  fighter._koSide = Math.abs(cross) > 0.2 ? (cross > 0 ? 1 : -1) : fighter.slot % 2 === 0 ? 1 : -1;
  if (!fromCutscene) {
    const kMag = Math.hypot(knockX, knockZ);
    if (kMag > 0.1) {
      const boost = Math.max(18.5, kMag * 1.15) / kMag;
      fighter.knockVx = knockX * boost;
      fighter.knockVz = knockZ * boost;
    } else {
      fighter.knockVx = -Math.sin(fighter.yaw) * 16.5;
      fighter.knockVz = -Math.cos(fighter.yaw) * 16.5;
    }
  }
}

/**
 * Advance post-KO kinematics (`koTime`, staggering death-throes skid & timber-fall momentum) inside `fighter.update()`.
 * @param {any} fighter
 * @param {number} dt
 */
export function stepDeadFighterKinematics(fighter, dt) {
  fighter.y = 0;
  fighter.koTime = (fighter.koTime || 0) + dt;
  const t = fighter.koTime;

  if (fighter.hitFlashTimer > 0) fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
  if (fighter.hitFoldTimer > 0) fighter.hitFoldTimer = Math.max(0, fighter.hitFoldTimer - dt);
  if (fighter.hitShudder > 0) fighter.hitShudder = Math.max(0, fighter.hitShudder - dt * 2.6);
  if (fighter.contactStrain > 0) fighter.contactStrain = Math.max(0, fighter.contactStrain - dt * 3.0);

  const prevYaw = fighter.yaw;
  if (t < 0.92) {
    // Act I: Agonized backward reel & staggering death-throes skid across downtown asphalt
    const reel = (1 - t / 0.92) * 5.4;
    fighter.vx = damp(fighter.vx, -Math.sin(fighter.yaw) * reel, 7, dt);
    fighter.vz = damp(fighter.vz, -Math.cos(fighter.yaw) * reel, 7, dt);
    fighter.knockVx = damp(fighter.knockVx, 0, 2.7, dt);
    fighter.knockVz = damp(fighter.knockVz, 0, 2.7, dt);
    fighter.yaw = wrapAngle(fighter.yaw + Math.sin(t * 10.5) * 0.55 * (fighter._koSide || 1) * dt);
  } else if (t < 1.52) {
    // Act II: 100,000-ton forward/flank timber-fall lurch onto the street
    const fallBell = Math.sin(((t - 0.92) / 0.6) * Math.PI);
    const side = fighter._koSide || 1;
    const fallDir = fighter.yaw + side * 0.34;
    fighter.vx = Math.sin(fallDir) * 5.8 * fallBell;
    fighter.vz = Math.cos(fallDir) * 5.8 * fallBell;
    fighter.knockVx = damp(fighter.knockVx, 0, 8, dt);
    fighter.knockVz = damp(fighter.knockVz, 0, 8, dt);
  } else {
    fighter.vx = damp(fighter.vx, 0, 12, dt);
    fighter.vz = damp(fighter.vz, 0, 12, dt);
    fighter.knockVx = 0;
    fighter.knockVz = 0;
  }

  fighter.angVel = dt > 0.0001 ? wrapAngle(fighter.yaw - prevYaw) / dt : 0;
  fighter.x += (fighter.vx + fighter.knockVx) * dt;
  fighter.z += (fighter.vz + fighter.knockVz) * dt;
}

/**
 * Emit sensational multi-stage defeat hitstop, culinary overload explosions, death-roar audio & timber-fall crater shockwave!
 * @param {any} fighter
 * @param {any} resolver
 * @param {number} dt
 */
export function stepFighterDefeatFX(fighter, resolver, dt) {
  if (fighter.isAlive) return;
  const pal = KO_PALETTES[fighter.spec.id] || KO_PALETTES.sandwich_tortoise;
  const S = TITAN_SCALE;
  const t = fighter.koTime || 0;
  const stage = fighter._koStage ?? 0;

  const lib = Boolean(fighter._campaignLiberateKo);
  const survive = Boolean(lib || fighter._campaignSurviveKo);

  // Stage 0 (t = 0): Fatal Blow Rupture (or Non-Lethal Retreat / Liberation Shatter!)
  if (stage === 0) {
    fighter._koStage = 1;
    fighter.hitShudder = survive ? 1.15 : 1.45;
    fighter.hitFlashTimer = 0.22;

    if (!survive) {
      // Shatter all remaining culinary armor in a dramatic death-overload burst!
      for (const z of fighter.armorZones || []) {
        if (!z.broken) {
          z.hp = 0;
          z.broken = true;
          fighter._syncArmorMesh?.(z);
        }
      }
    }

    resolver.hitstopTimer = Math.max(resolver.hitstopTimer || 0, (survive ? 0.2 : 0.24) * TUNE.hitstopMul);
    resolver.hitSlowDur = survive ? 0.48 : 0.56;
    resolver.hitSlowTimer = Math.max(resolver.hitSlowTimer || 0, survive ? 0.48 : 0.56);

    const kLen = Math.hypot(fighter.knockVx || 0, fighter.knockVz || 0) || 1;
    const dx = (fighter.knockVx || 0) / kLen;
    const dz = (fighter.knockVz || 0) / kLen;

    const libColors = [0x7effc4, 0xffe466, 0x72f4ff, 0xffffff];
    resolver.camera?.addShake?.(survive ? 1.85 : 2.45);
    resolver.camera?.addKick?.(dx * (survive ? 1.4 : 2.1), dz * (survive ? 1.4 : 2.1), -1.05, 4.4);
    resolver.pixel?.triggerFlash?.(survive ? 0.22 : 0.28, lib ? 0x9effd6 : pal.flash);
    resolver.pixel?.triggerShockwave?.(_koShock.set(fighter.x, 12.5 * S, fighter.z), survive ? 0.036 : 0.044);

    resolver.fx?.clashHalo?.(fighter.x, 12.5 * S, fighter.z, fighter.yaw, (survive ? 15.5 : 18.5) * S, lib ? 0x9effd6 : pal.flash);
    resolver.fx?.ring?.(fighter.x, fighter.z, 2.8, survive ? 24.0 : 28.0, lib ? 0x7effc4 : fighter.spec.themeColor, 0.62);
    resolver.fx?.ring?.(fighter.x, fighter.z, 1.5, 16.5, lib ? 0xffe466 : 0xffffff, 0.38, 0.22);
    resolver.fx?.burst?.(fighter.x, 13.8 * S, fighter.z, {
      count: survive ? 38 : 42,
      colors: lib ? libColors : pal.colors,
      speed: survive ? 28 : 32,
      size: survive ? 1.0 : 1.15,
      life: 1.15,
      upBias: survive ? 1.12 : 0.82,
      dirX: dx,
      dirZ: dz,
    });
    if (!survive) {
      resolver.fx?.dustPlume?.(fighter.x, fighter.z, 14, 15.0);
      resolver.fx?.spawnScar?.(fighter.x, fighter.z, Math.atan2(dx, dz), 7.5, 'skid');
    }

    if (lib) {
      // Visually shatter & remove the 3D Pain-Muzzle / Triple-Head Ark Crown-Collars the instant liberation triggers!
      fighter._restraintMode = null;
      fighter._collarOverload = false;
      resolver.audio?.playCollarShatter?.();
      resolver.audio?.playRoar?.(fighter.spec.id, 1.02);
      const isHydra = fighter.spec.id === 'boba_basilisk';
      resolver.onCombatCallout?.(
        isHydra ? 'CROWN-COLLAR SHATTERED!' : 'PAIN-MUZZLE SHATTERED!',
        isHydra
          ? 'Taro Hydra Breaks Free of T.A.B.S. Tether — Bowing Clear!'
          : `${fighter.spec.name} Shakes Off Ministry Control & Breaks Free!`,
        '#7effc4'
      );
    } else if (survive) {
      resolver.audio?.playRoar?.(fighter.spec.id, 0.8);
      resolver.onCombatCallout?.(
        fighter.spec.id === 'yogurt_yeti' ? 'ENFORCER RETREATING!' : 'REAPER WITHDRAWING!',
        `${fighter.spec.name} Breaks Contact Under Heavy Damage!`,
        '#8ee8ff'
      );
    } else {
      resolver.audio?.playDefeatRoar?.(fighter.spec.id);
      resolver.audio?.playImpact?.(1.35, 'part_break');
      resolver.onCombatCallout?.(
        'KAIJU VANQUISHED!',
        `${fighter.spec.name} Erupts in Culinary Overload!`,
        '#ffd464'
      );
    }
    return;
  }

  // Stage 1: Liberation sparks & respectful kneel (survive) OR Erupting Culinary Geysers & Timber-Fall (lethal)
  if (stage === 1) {
    fighter._koBurstAcc = (fighter._koBurstAcc || 0) + dt;
    if (survive) {
      if (t < 1.1 && fighter._koBurstAcc >= 0.14) {
        fighter._koBurstAcc = 0;
        resolver.fx?.burst?.(fighter.x, 13.0 * S, fighter.z, {
          count: 8,
          colors: [0x7effc4, 0xffe466, 0x8cf4ff],
          speed: 16,
          size: 0.72,
          life: 0.75,
          upBias: 1.35,
        });
      }
      if (t >= 1.18) {
        fighter._koStage = 2;
        resolver.fx?.ring?.(fighter.x, fighter.z, 2.2, 22.0, 0x7effc4, 0.56);
        resolver.audio?.playFootstep?.(1.0);
      }
      return;
    }
    if (t < 1.38 && fighter._koBurstAcc >= 0.11) {
      fighter._koBurstAcc = 0;
      const side = (Math.random() - 0.5) * 4.5 * S;
      const upY = lerp(14.5, 7.5, clamp(t / 1.38, 0, 1)) * S;
      const bx = fighter.x + Math.cos(fighter.yaw) * side;
      const bz = fighter.z - Math.sin(fighter.yaw) * side;
      resolver.fx?.burst?.(bx, upY, bz, {
        count: 9,
        colors: pal.colors,
        speed: 20,
        size: 0.88,
        life: 0.72,
        upBias: 1.05,
      });
      if (Math.random() < 0.55) {
        resolver.fx?.dustPlume?.(fighter.x, fighter.z, 4, 9.5);
      }
    }

    // Stage 1 -> 2 (t >= 1.44s): Colossal 100,000-Ton Timber-Fall Street Touchdown Crater & Shockwave!
    if (t >= 1.44) {
      fighter._koStage = 2;
      const side = fighter._koSide || 1;
      const impactYaw = fighter.yaw + side * 0.28;
      const ix = fighter.x + Math.sin(impactYaw) * (4.2 * S);
      const iz = fighter.z + Math.cos(impactYaw) * (4.2 * S);

      const nearMat = resolver.city?.findNearestIntactBuilding?.(ix, iz, 14)?.kind || 'concrete';
      const killerSlot = typeof (/** @type {any} */ (fighter)._lastAttackerSlot) === 'number' ? /** @type {any} */ (fighter)._lastAttackerSlot : -1;
      const hitBays = resolver.city?.damageArea?.(ix, iz, 11.5 * S, 3, 190, killerSlot) || 0;
      if (hitBays > 0) {
        resolver.audio?.playMaterialDestruction?.(nearMat, 1.05, ix, iz);
        if (killerSlot === 0) resolver.hud?.world?.recordDemolitionEvent?.(1);
      }
      resolver.camera?.addRumble?.(1.2);
      resolver.hazards?.spawn?.(pal.hazard, ix, iz, 10.8 * S, 16, fighter.slot);

      resolver.fx?.spawnScar?.(ix, iz, impactYaw, 11.8 * S, 'crater');
      resolver.fx?.ring?.(ix, iz, 3.2, 31.0, fighter.spec.themeColor, 0.68);
      resolver.fx?.ring?.(ix, iz, 1.8, 19.0, 0xffffff, 0.42, 0.2);
      resolver.fx?.dustPlume?.(ix, iz, 24, 18.5);
      resolver.fx?.burst?.(ix, 4.2 * S, iz, {
        count: 34,
        colors: pal.colors,
        speed: 27,
        size: 1.08,
        life: 1.05,
        upBias: 0.72,
      });

      resolver.pixel?.triggerShockwave?.(_koShock.set(ix, 3.5, iz), 0.036);
      resolver.camera?.addShake?.(2.25);
      resolver.camera?.addKick?.(Math.sin(impactYaw) * 0.9, Math.cos(impactYaw) * 0.9, -1.55, 2.8);
      resolver.audio?.playCollapse?.(1.18, ix, iz);
      resolver.audio?.playFootstep?.(1.65);
    }
  }
}

/**
 * Modulate character shader boil/wound glow & dorsal deck glows during Meltdown Overload -> Extinguish.
 * @param {any} fighter
 */
export function applyDefeatMaterialState(fighter) {
  const rig = fighter.rig;
  if (!rig) return;
  const t = fighter.koTime || 0;
  if (rig.mat?.userData) {
    if (rig.mat.userData.rim) rig.mat.userData.rim.value = 0.24;
    if (rig.mat.userData.rimColor) rig.mat.userData.rimColor.value.setRGB(1.0, 0.94, 0.84);
    if (Boolean(fighter._campaignLiberateKo || fighter._campaignSurviveKo)) {
      rig.mat.userData.boil.value = clamp(0.95 * Math.exp(-t * 1.4), 0, 1.2);
      rig.mat.userData.wound.value = 0.14;
    } else {
      const meltdown =
        t < 1.28
          ? 1.25 + Math.sin(t * 44) * 0.55
          : Math.max(0, 1.35 * (1 - (t - 1.28) / 0.75));
      rig.mat.userData.boil.value = clamp(meltdown, 0, 1.95);
      rig.mat.userData.wound.value = 0.95;
    }
  }
  if (rig.deckGlows) {
    const blaze = Boolean(fighter._campaignLiberateKo || fighter._campaignSurviveKo) ? t < 0.9 : t < 1.35 && Math.sin(t * 38) > -0.35;
    for (let i = 0; i < rig.deckGlows.length; i++) {
      const g = rig.deckGlows[i];
      if (g?.parent) g.parent.visible = blaze;
    }
  }
}

/**
 * Full-skeleton 3-Act Kaiju Death-Throes Choreography (or Non-Lethal Liberation Bow in Campaign Courses 5-7).
 * @param {any} fighter
 * @param {boolean} isTortoise
 * @param {any} P
 */
export function applyDefeatPose(fighter, isTortoise, P) {
  const t = fighter.koTime || 0;
  const side = fighter._koSide || (fighter.slot % 2 === 0 ? 1 : -1);

  if (fighter._campaignLiberateKo || fighter._campaignSurviveKo) {
    // Liberation Choreography: Act I Collar-Snap Head Shake -> Act II Respectful Kneel & Bow (alive & free!)
    const snap = smoother(clamp(t / 0.35, 0, 1));
    const kneel = smoother(clamp((t - 0.62) / 0.65, 0, 1));
    const breath = Math.sin(t * 2.4) * 0.045;
    const shake = t < 0.72 ? Math.sin(t * 26) * (1 - t / 0.72) * 0.42 : 0;

    P.pelvisY = P.pelvisY - 1.28 * kneel + breath * 0.25;
    P.pelvisPitch = lerp(-0.12 * snap, 0.18, kneel);
    P.pelvisRoll = side * 0.06 * kneel;
    P.spinePitch = lerp(-0.22 * snap, 0.24, kneel) + breath;
    P.spineYaw = shake * 0.35;
    P.torsoPitch = lerp(-0.26 * snap, 0.32, kneel) + breath;
    P.torsoYaw = shake * 0.45;
    P.wantSquashY = lerp(1.04, 0.95, kneel);
    P.neck1Pitch = lerp(-0.24 * snap, 0.28, kneel);
    P.neck2Pitch = lerp(-0.2 * snap, 0.24, kneel);
    P.headPitch = lerp(-0.32 * snap, 0.36, kneel) + breath * 0.6;
    P.headYaw = shake;
    P.browPitch = lerp(-0.18, 0.12, kneel);
    P.jawOpen = lerp(0.85 * snap, 0.12, kneel);
    P.armLPitch = lerp(-1.25 * snap, -0.45, kneel);
    P.armRPitch = lerp(-1.25 * snap, -0.45, kneel);
    P.armLRoll = lerp(0.68 * snap, 0.28, kneel);
    P.armRRoll = lerp(-0.68 * snap, -0.28, kneel);
    P.foreLPitch = lerp(-0.35, -0.68, kneel);
    P.foreRPitch = lerp(-0.35, -0.68, kneel);
    P.clawLCurl = lerp(-0.5, 0.18, kneel);
    P.clawRCurl = lerp(-0.5, 0.18, kneel);
    for (let i = 0; i < 5; i++) {
      P.tailYaws[i] = Math.sin(t * 2.6 - i * 0.5) * (0.14 + i * 0.03);
      P.tailPitches[i] = -0.06 * kneel;
    }
    return;
  }

  const arch = smoother(clamp(t / 0.24, 0, 1));
  const u1 = clamp(t / 0.9, 0, 1);
  const spasm = Math.sin(t * 23) * (1 - u1 * 0.3);

  // Act I targets (Grounded Agonized Skyward Death-Roar & Convulsion — zero backwards spine-snap arch!)
  const a1PelvisY = P.pelvisY - 0.42 * arch - Math.abs(Math.sin(t * 9.5)) * 0.28;
  const a1PelvisPitch = -0.1 * arch + spasm * 0.04;
  const a1PelvisRoll = side * 0.16 * u1 + Math.sin(t * 12.5) * 0.1;
  const a1SpinePitch = -0.16 * arch + spasm * 0.05;
  const a1SpineYaw = Math.sin(t * 11.2) * (isTortoise ? 0.16 : 0.36);
  const a1SpineRoll = side * 0.14 * u1 + Math.cos(t * 14.5) * 0.11;
  const a1TorsoPitch = -0.24 * arch + spasm * 0.06;
  const a1TorsoYaw = Math.sin(t * 10.4 + 0.5) * (isTortoise ? 0.2 : 0.54);
  const a1Squash = 1.08 + Math.sin(t * 21) * 0.055;
  const a1Neck1P = -0.2 * arch;
  const a1Neck2P = -0.18 * arch;
  const a1HeadP = -0.26 * arch + Math.sin(t * 27) * 0.08;
  const a1HeadY = Math.sin(t * 13.2) * 0.42;
  const a1Jaw = 1.14 + Math.sin(t * 31) * 0.1;
  const a1ArmL = -1.52 * arch + Math.sin(t * 16.5) * 0.36;
  const a1ArmR = -1.52 * arch - Math.sin(t * 16.5 + 0.9) * 0.36;
  const a1RollL = 0.88 * arch;
  const a1RollR = -0.88 * arch;

  if (t < 0.9) {
    P.pelvisY = a1PelvisY;
    P.pelvisPitch = a1PelvisPitch;
    P.pelvisRoll = a1PelvisRoll;
    P.spinePitch = a1SpinePitch;
    P.spineYaw = a1SpineYaw;
    P.spineRoll = a1SpineRoll;
    P.torsoPitch = a1TorsoPitch;
    P.torsoYaw = a1TorsoYaw;
    P.wantSquashY = a1Squash;
    P.neck1Pitch = a1Neck1P;
    P.neck2Pitch = a1Neck2P;
    P.headPitch = a1HeadP;
    P.headYaw = a1HeadY;
    P.browPitch = -0.26;
    P.jawOpen = a1Jaw;
    P.clavLYaw = 0.42 * arch;
    P.clavRYaw = -0.42 * arch;
    P.armLPitch = a1ArmL;
    P.armRPitch = a1ArmR;
    P.armLRoll = a1RollL;
    P.armRRoll = a1RollR;
    P.foreLPitch = -0.3 + Math.cos(t * 18.5) * 0.28;
    P.foreRPitch = -0.3 - Math.cos(t * 18.5) * 0.28;
    P.clawLCurl = -0.68;
    P.clawRCurl = -0.68;
    for (let i = 0; i < 5; i++) {
      P.tailYaws[i] = Math.sin(t * 15.5 - i * 0.62) * (0.58 + i * 0.13);
      P.tailPitches[i] = 0.18 * arch;
    }
    return;
  }

  // Act II & III: Gravity-Accelerating Timber-Fall Collapse -> Heavy Impact Bounce -> Fading Post-Mortem Twitches
  const fallRaw = clamp((t - 0.9) / 0.54, 0, 1);
  const fallK = Math.pow(fallRaw, 1.85);
  const afterT = Math.max(0, t - 1.44);
  const bounce = afterT > 0 && afterT < 0.44 ? Math.sin((afterT / 0.44) * Math.PI) * Math.exp(-afterT * 4.4) : 0;
  const twitch = afterT > 0 ? Math.sin(afterT * 18.5) * Math.exp(-afterT * 1.55) : 0;

  P.pelvisY = lerp(a1PelvisY, P.pelvisY - 4.45 + bounce * 1.15, fallK);
  P.pelvisZ = (P.pelvisZ || 0) + 1.35 * fallK;
  P.pelvisPitch = lerp(a1PelvisPitch, isTortoise ? 0.62 : 0.78, fallK) - bounce * 0.2;
  P.pelvisRoll = lerp(a1PelvisRoll, side * (isTortoise ? 0.46 : 0.64), fallK) + twitch * 0.05;
  P.spinePitch = lerp(a1SpinePitch, 0.34, fallK) - bounce * 0.14;
  P.spineYaw = lerp(a1SpineYaw, -side * 0.16, fallK);
  P.spineRoll = lerp(a1SpineRoll, side * 0.28, fallK);
  P.torsoPitch = lerp(a1TorsoPitch, 0.42, fallK) - bounce * 0.18;
  P.torsoYaw = lerp(a1TorsoYaw, -side * (isTortoise ? 0.18 : 0.38), fallK) + twitch * 0.09;
  P.wantSquashY = fallRaw > 0.92 && afterT < 0.22 ? 0.79 + bounce * 0.14 : lerp(a1Squash, 0.88, fallK);

  P.neck1Pitch = lerp(a1Neck1P, 0.2, fallK);
  P.neck2Pitch = lerp(a1Neck2P, 0.16, fallK);
  P.headPitch = lerp(a1HeadP, 0.24, fallK) + twitch * 0.13;
  P.headYaw = lerp(a1HeadY, -side * 0.52, fallK);
  P.browPitch = -0.24;
  P.jawOpen = lerp(a1Jaw, 0.62, fallK) + Math.max(0, twitch) * 0.24;

  P.clavLYaw = lerp(0.42, 0.26, fallK);
  P.clavRYaw = lerp(-0.42, -0.26, fallK);
  P.armLPitch = lerp(a1ArmL, -1.36, fallK) + twitch * 0.24;
  P.armRPitch = lerp(a1ArmR, -0.45, fallK) - twitch * 0.2;
  P.armLRoll = lerp(a1RollL, 0.98, fallK);
  P.armRRoll = lerp(a1RollR, -1.14, fallK);
  P.foreLPitch = lerp(-0.3, -0.22, fallK);
  P.foreRPitch = lerp(-0.3, -0.58, fallK);
  P.clawLCurl = lerp(-0.68, -0.15, fallK) + twitch * 0.36;
  P.clawRCurl = lerp(-0.68, -0.1, fallK) - twitch * 0.32;

  for (let i = 0; i < 5; i++) {
    P.tailYaws[i] = lerp(Math.sin(t * 15.5 - i * 0.62) * 0.5, -side * (0.34 + i * 0.08), fallK) + twitch * (0.24 + i * 0.08);
    P.tailPitches[i] = lerp(0.18, -0.08, fallK) + bounce * 0.12;
  }
}

/**
 * Bespoke Three-Headed Hydra Death-Throes Spiraling & Collapse for Boba Basilisk (`neckL1/2->headL`, `neckR1/2->headR`).
 * @param {any} fighter
 * @param {any} J
 * @param {number} dt
 */
export function applyHydraDefeatHeads(fighter, J, dt) {
  const t = fighter.koTime || 0;
  const side = fighter._koSide || 1;
  const k = 22;

  let nL1P, nL1Y, nL2P, hLP, jawL, nR1P, nR1Y, nR2P, hRP, jawR;
  if (fighter._campaignLiberateKo || fighter._campaignSurviveKo) {
    // All 3 Hydra heads shake off the T.A.B.S. crown-collar, then bow peacefully toward Banquet Shell!
    const bow = smoother(clamp((t - 0.55) / 0.7, 0, 1));
    const sway = Math.sin(t * 2.2) * 0.06;
    nL1P = lerp(-0.28, 0.34, bow) + sway;
    nL1Y = lerp(0.54, 0.32, bow);
    nL2P = lerp(-0.18, 0.28, bow);
    hLP = lerp(-0.24, 0.38, bow);
    jawL = lerp(0.8, 0.08, bow);
    nR1P = lerp(-0.28, 0.34, bow) - sway;
    nR1Y = lerp(-0.54, -0.32, bow);
    nR2P = lerp(-0.18, 0.28, bow);
    hRP = lerp(-0.24, 0.38, bow);
    jawR = lerp(0.8, 0.08, bow);
  } else if (t < 0.9) {
    // All 3 dragon necks whip wildly out-of-phase toward the sky without clipping back through the cauldron
    nL1P = -0.24 + Math.sin(t * 17.5) * 0.18;
    nL1Y = 0.64 + Math.cos(t * 14.2) * 0.36;
    nL2P = -0.18 + Math.cos(t * 19.0) * 0.14;
    hLP = -0.24 + Math.sin(t * 24.0) * 0.12;
    jawL = 1.12;

    nR1P = -0.24 + Math.cos(t * 18.2 + 1.1) * 0.18;
    nR1Y = -0.64 + Math.sin(t * 15.1) * 0.36;
    nR2P = -0.18 + Math.sin(t * 20.5) * 0.14;
    hRP = -0.24 + Math.cos(t * 25.0) * 0.12;
    jawR = 1.12;
  } else {
    const fallK = Math.pow(clamp((t - 0.9) / 0.54, 0, 1), 1.85);
    const afterT = Math.max(0, t - 1.44);
    const twitch = afterT > 0 ? Math.sin(afterT * 19.5) * Math.exp(-afterT * 1.5) : 0;
    nL1P = lerp(-0.24, 0.38, fallK) + twitch * 0.12;
    nL1Y = lerp(0.64, 0.72, fallK) + twitch * 0.15;
    nL2P = lerp(-0.18, 0.24, fallK);
    hLP = lerp(-0.24, 0.22, fallK);
    jawL = lerp(1.12, 0.58, fallK) + Math.max(0, twitch) * 0.25;

    nR1P = lerp(-0.24, 0.42, fallK) - twitch * 0.12;
    nR1Y = lerp(-0.64, -0.68 - side * 0.12, fallK) - twitch * 0.14;
    nR2P = lerp(-0.18, 0.26, fallK);
    hRP = lerp(-0.24, 0.24, fallK);
    jawR = lerp(1.12, 0.54, fallK) + Math.max(0, -twitch) * 0.25;
  }

  const isAliveFree = Boolean(fighter._campaignLiberateKo || fighter._campaignSurviveKo);
  J.neckL1.rotation.x = damp(J.neckL1.rotation.x, nL1P, k, dt);
  J.neckL1.rotation.y = damp(J.neckL1.rotation.y, nL1Y, k, dt);
  J.neckL2.rotation.x = damp(J.neckL2.rotation.x, nL2P, k, dt);
  J.headL.rotation.x = damp(J.headL.rotation.x, hLP, k, dt);
  if (J.browL) J.browL.rotation.x = damp(J.browL.rotation.x, isAliveFree ? 0.08 : -0.24, k, dt);
  J.jawL.rotation.x = damp(J.jawL.rotation.x, jawL, 26, dt);

  J.neckR1.rotation.x = damp(J.neckR1.rotation.x, nR1P, k, dt);
  J.neckR1.rotation.y = damp(J.neckR1.rotation.y, nR1Y, k, dt);
  J.neckR2.rotation.x = damp(J.neckR2.rotation.x, nR2P, k, dt);
  J.headR.rotation.x = damp(J.headR.rotation.x, hRP, k, dt);
  if (J.browR) J.browR.rotation.x = damp(J.browR.rotation.x, isAliveFree ? 0.08 : -0.24, k, dt);
  J.jawR.rotation.x = damp(J.jawR.rotation.x, jawR, 26, dt);
}

/**
 * Bespoke Frantic 56 Hz Elytra Wing-Buzz Spasm & Splayed Collapse for Melon Mint Mantis (`wingL`, `wingR`).
 * @param {any} fighter
 * @param {any} J
 * @param {number} dt
 */
export function applyMantisDefeatWings(fighter, J, dt) {
  const t = fighter.koTime || 0;
  const k = 24;
  let flare, pitch, buzz;
  if (fighter._campaignLiberateKo || fighter._campaignSurviveKo) {
    const fold = smoother(clamp((t - 0.5) / 0.6, 0, 1));
    buzz = Math.sin(t * 14) * (1 - fold) * 0.22;
    flare = lerp(0.75, 0.18, fold);
    pitch = lerp(0.32, 0.04, fold);
  } else if (t < 0.95) {
    // Frantic insectoid death-buzz with dorsal mint-leaf wings splayed wide!
    buzz = Math.sin(t * 58) * 0.48;
    flare = 0.88;
    pitch = 0.52;
  } else {
    const fallK = Math.pow(clamp((t - 0.95) / 0.5, 0, 1), 1.8);
    const afterT = Math.max(0, t - 1.45);
    const twitch = afterT > 0 ? Math.sin(afterT * 36) * Math.exp(-afterT * 1.9) : 0;
    buzz = twitch * 0.26;
    flare = lerp(0.88, 0.52, fallK);
    pitch = lerp(0.52, -0.14, fallK);
  }
  J.wingL.rotation.x = damp(J.wingL.rotation.x, pitch + buzz * 0.5, k, dt);
  J.wingR.rotation.x = damp(J.wingR.rotation.x, pitch - buzz * 0.5, k, dt);
  J.wingL.rotation.y = damp(J.wingL.rotation.y, -flare - buzz * 0.4, k, dt);
  J.wingR.rotation.y = damp(J.wingR.rotation.y, flare - buzz * 0.4, k, dt);
  J.wingL.rotation.z = damp(J.wingL.rotation.z, -(flare * 0.72 + buzz * 0.7), k, dt);
  J.wingR.rotation.z = damp(J.wingR.rotation.z, flare * 0.72 - buzz * 0.7, k, dt);
}
