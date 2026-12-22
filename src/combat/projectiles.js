// @ts-check
/**
 * Multi-Fighter Projectiles (Cheddar & Boba Tapioca Mortars, Permafrost Fissures)
 * and 3-Way Breath Beams + Beam-Clash Resolution (`src/combat/projectiles.js`).
 * @typedef {import('./fighter.js').TitanFighter} TitanFighter
 * @typedef {import('./clash.js').CombatResolver} CombatResolver
 */
import * as THREE from 'three';
import { TUNE } from '../core/tune.js';
import { angleDiff, clamp, damp, lerp, smooth, wrapAngle } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';
import { clipBeamRayAgainstTitans } from '../titans/volumes.js';
import {
  checkMortarBuildingHit,
  emitHydraChargeParticles,
  hasHydraTripleMuzzles,
  pulseBeamClashEnvironment,
  syncClashBeamsForFighter,
  syncHydraTargetedMouthBeams,
  traceAndSyncHydraFreeBeams,
} from './hydra-beams.js';
import { isFighterEvading, triggerPerfectEvade } from './tactics.js';
import { applyProjectileCityStrike, emitBeamBuildingHitFx } from '../world/destruction-fx.js';
import { emitWaterImpactSplash } from './arena-weapon-geo.js';

const _vStartA = new THREE.Vector3();
const _vStartB = new THREE.Vector3();
const _vStartS = new THREE.Vector3();
const _vEndS = new THREE.Vector3();
const _vClash = new THREE.Vector3();
const _vAim = new THREE.Vector3();
const _vMuzVic = new THREE.Vector3();

/**
 * @param {TitanFighter} f
 * @param {THREE.Vector3} out
 */
export function getMuzzleWorld(f, out) {
  if (f.rig?.muzzleAnchor) {
    f.rig.root.updateMatrixWorld(false);
    f.rig.muzzleAnchor.getWorldPosition(out);
  } else {
    out.set(f.x + Math.sin(f.yaw) * 4.2, 15.5, f.z + Math.cos(f.yaw) * 4.2);
  }
}

/**
 * @param {CombatResolver} resolver
 * @param {TitanFighter} atk
 * @param {boolean} [isBoba=false]
 */
export function spawnMortarVolley(resolver, atk, isBoba = false) {
  const cauldronBroken = isBoba && atk.armorZones[0]?.broken;
  const spread = cauldronBroken ? [-0.46, 0, 0.46] : [-0.24, 0, 0.24];
  for (let k = 0; k < 3; k++) {
    const slot = resolver.mortars.find((m) => !m.active);
    if (!slot) break;
    const ang = atk.yaw + spread[k];
    const spd = (isBoba ? 31 : 29) + (k === 1 ? 3.5 : 0);
    slot.active = true;
    slot.ownerSlot = atk.slot;
    slot.isBoba = isBoba;
    slot.x = atk.x + Math.sin(ang) * 5.2;
    slot.y = isBoba ? 11.2 : 8.5;
    slot.z = atk.z + Math.cos(ang) * 5.2;
    slot.vx = Math.sin(ang) * spd;
    slot.vy = isBoba ? 15.2 : 14.5;
    slot.vz = Math.cos(ang) * spd;
    slot.age = 0;
  }
}

/**
 * @param {CombatResolver} resolver
 * @param {TitanFighter} atk
 * @param {boolean} [isMintWave=false]
 */
export function spawnPermafrostFissure(resolver, atk, isMintWave = false) {
  const slot = resolver.fissures.find((f) => !f.active);
  if (!slot) return;
  slot.active = true;
  slot.ownerSlot = atk.slot;
  slot.isMintWave = isMintWave;
  slot.dx = Math.sin(atk.yaw);
  slot.dz = Math.cos(atk.yaw);
  slot.ox = atk.x + slot.dx * 5.2;
  slot.oz = atk.z + slot.dz * 5.2;
  slot.dist = 0;
  slot.maxDist = isMintWave ? 34.0 : 30.0;
  slot.nextSpike = 0;
  slot.hitMask = 0;
}

/**
 * @param {CombatResolver} resolver
 * @param {TitanFighter[]} fighters
 * @param {number} dt
 */
export function stepProjectilesMulti(resolver, fighters, dt) {
  const R = resolver;
  // 1. Molten Cheddar & Boba Tapioca Pearl Mortars
  for (let i = 0; i < R.mortars.length; i++) {
    const m = R.mortars[i];
    if (!m.active) continue;
    m.age += dt;
    m.vy -= 36 * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.z += m.vz * dt;

    const caster = fighters.find((f) => f.slot === m.ownerSlot) || fighters[0];
    /** @type {TitanFighter | null} */
    let directTarget = null;
    if (m.y < 14.5) {
      for (const f of fighters) {
        if (f.slot === m.ownerSlot || !f.isAlive) continue;
        if (R.campaignMode && m.ownerSlot > 0 && f.slot > 0) continue;
        if (Math.hypot(f.x - m.x, f.z - m.z) <= f.spec.radius + 1.8) {
          directTarget = f;
          break;
        }
      }
    }

    const hitFacade = !directTarget && m.y > 0.4 ? checkMortarBuildingHit(R, m) : false;
    if (directTarget || hitFacade || m.y <= 0.4 || m.age > 2.2) {
      m.active = false;
      R.fx?.setMortarMesh?.(i, false, 0, 0, 0, 1, m.isBoba);
      R.hazards?.spawn(m.isBoba ? 'tapioca' : 'butter', m.x, m.z, 5.4, 9.5, m.ownerSlot);
      if (!directTarget && !hitFacade && R.city?.arenaEnv?.isWaterAt?.(m.x, m.z)) {
        emitWaterImpactSplash(R, m.x, m.z, 8.2, 0.62);
      } else {
        R.fx?.spawnScar?.(m.x, m.z, 0, 4.4, m.isBoba ? 'taro_scorch' : 'scorch');
        R.pixel?.pulseWorldLight?.(m.x, Math.max(2.5, m.y), m.z, m.isBoba ? 0xc982ff : 0xffb428, 1.15);
        R.fx?.ring(m.x, m.z, 1.2, 6.8, m.isBoba ? 0xb668ff : 0xffb428, 0.34);
        R.fx?.burst(m.x, Math.max(0.8, m.y), m.z, {
          count: 10,
          colors: m.isBoba ? [0xc982ff, 0xffe4bd, 0x260a22] : [0xffe066, 0xff9418],
          speed: 16,
          size: 0.65,
          life: 0.48,
        });
        const bHit = applyProjectileCityStrike(R, fighters, m.ownerSlot, m.x, Math.max(2.0, m.y), m.z, 4.4, 58, m.vx, m.vz, 2.5);
        if (!bHit) R.audio?.playSlabSlam?.(1, m.x, m.z, m.isBoba ? 'bio_vat' : 'concrete');
      }

      for (const f of fighters) {
        if (f.slot === m.ownerSlot || !f.isAlive) continue;
        if (R.campaignMode && m.ownerSlot > 0 && f.slot > 0) continue;
        const dTarget = Math.hypot(f.x - m.x, f.z - m.z);
        if (dTarget <= f.spec.radius + 5.2) {
          if (isFighterEvading(f)) {
            triggerPerfectEvade(R, f, caster);
            continue;
          }
          const hr = f.receiveHit({
            damage: f === directTarget ? 54 : 32,
            armorDamage: 34,
            balanceDamage: 15,
            knockX: (m.vx / 30) * 6.5,
            knockZ: (m.vz / 30) * 6.5,
            attackerX: caster.x,
            attackerZ: caster.z,
            clockTime: R.clockTime,
          });
          if (hr.finalDamage) caster.damageDealt += hr.finalDamage;
        }
      }
    } else {
      R.fx?.setMortarMesh?.(i, true, m.x, m.y, m.z, 1 + Math.sin(m.age * 24) * 0.15, m.isBoba);
    }
  }

  // 2. Traveling Permafrost Crystal Fissures & Crescent Mint-Acid Slash Waves!
  for (let i = 0; i < resolver.fissures.length; i++) {
    const fs = resolver.fissures[i];
    if (!fs.active) continue;
    const isMint = Boolean(fs.isMintWave);
    fs.dist += (isMint ? 48.0 : 42.0) * dt;
    const fx = fs.ox + fs.dx * fs.dist;
    const fz = fs.oz + fs.dz * fs.dist;
    const waveYaw = Math.atan2(fs.dx, fs.dz);

    while (fs.nextSpike <= fs.dist && fs.nextSpike <= fs.maxDist) {
      const sx = fs.ox + fs.dx * fs.nextSpike;
      const sz = fs.oz + fs.dz * fs.nextSpike;
      if (isMint) {
        resolver.fx?.slashArc?.(sx, 7.6, sz, waveYaw, 10.5, 0x7eff96, (Math.round(fs.nextSpike) & 1) === 1);
        resolver.fx?.burst(sx, 5.2, sz, {
          count: 4,
          colors: [0x58ff88, 0xecff96, 0xffffff],
          speed: 14,
          size: 0.52,
          life: 0.34,
          dirX: fs.dx,
          dirZ: fs.dz,
        });
      } else {
        const grow = 0.85 + (fs.nextSpike / fs.maxDist) * 0.65;
        resolver.fx?.spawnIceSpike?.(sx, sz, grow);
      }
      applyProjectileCityStrike(resolver, fighters, fs.ownerSlot, sx, isMint ? 6.2 : 3.2, sz, isMint ? 4.2 : 3.6, 68, fs.dx, fs.dz, 2.2);
      if ((isMint && Math.abs(fs.nextSpike - 8.4) < 2.2) || (fs.nextSpike > 10 && Math.abs(fs.nextSpike - 18) < 2.6)) {
        resolver.hazards?.spawn(isMint ? 'mint_acid' : 'frost', sx, sz, 5.8, 10.5, fs.ownerSlot);
      }
      fs.nextSpike += isMint ? 4.2 : 3.1;
    }

    const caster = fighters.find((f) => f.slot === fs.ownerSlot) || fighters[0];
    for (const target of fighters) {
      if (target.slot === fs.ownerSlot || !target.isAlive || (target.y || 0) >= (isMint ? 9.5 : 4.5)) continue;
      if (resolver.campaignMode && fs.ownerSlot > 0 && target.slot > 0) continue;
      const bit = 1 << target.slot;
      if ((fs.hitMask & bit) !== 0) continue;
      if (Math.hypot(target.x - fx, target.z - fz) <= target.spec.radius + (isMint ? 3.8 : 3.2)) {
        fs.hitMask |= bit;
        if (isFighterEvading(target)) {
          triggerPerfectEvade(resolver, target, caster);
          continue;
        }
        const hr = target.receiveHit({
          damage: isMint ? 92 : 86,
          armorDamage: isMint ? 76 : 62,
          balanceDamage: 26,
          knockX: fs.dx * 12,
          knockZ: fs.dz * 12,
          attackerX: caster.x,
          attackerZ: caster.z,
          clockTime: resolver.clockTime,
        });
        if (hr.finalDamage) caster.damageDealt += hr.finalDamage;
        if (isMint) {
          resolver.hazards?.spawn('mint_acid', target.x, target.z, 6.0, 11.0, fs.ownerSlot);
        }
        resolver._emitImpact(fx, isMint ? 8.8 : 6.5, fz, 0.09, 0.95, isMint ? 0x6eff92 : 0x7ef4ff, fs.dx, fs.dz, caster, target);
      }
    }

    if (fs.dist >= fs.maxDist) {
      fs.active = false;
    }
  }
}

/**
 * @param {CombatResolver} resolver
 * @param {TitanFighter[]} fighters
 * @param {number} dt
 */
export function resolveBeamsAndClashMulti(resolver, fighters, dt) {
  /** @type {TitanFighter[]} */
  const firing = [];
  for (const f of fighters) {
    if (f.isAlive && f.phase === 'active' && f.currentMove?.kind === 'breath') {
      firing.push(f);
    }
  }

  /** @type {[TitanFighter, TitanFighter] | null} */
  let clashPair = null;
  for (let i = 0; i < firing.length && !clashPair; i++) {
    for (let j = i + 1; j < firing.length; j++) {
      const a = firing[i];
      const b = firing[j];
      if (resolver.campaignMode && a.slot > 0 && b.slot > 0) continue;
      const toBYaw = Math.atan2(b.x - a.x, b.z - a.z);
      const toAYaw = Math.atan2(a.x - b.x, a.z - b.z);
      if (Math.abs(angleDiff(a.yaw, toBYaw)) < 0.78 && Math.abs(angleDiff(b.yaw, toAYaw)) < 0.78) {
        clashPair = [a, b];
        break;
      }
    }
  }

  if (clashPair) {
    const [cA, cB] = clashPair;
    if (!resolver.beamClashActive || resolver.beamClashA !== cA || resolver.beamClashB !== cB) {
      resolver.beamClashActive = true;
      resolver.beamClashA = cA;
      resolver.beamClashB = cB;
      resolver.beamClashBalance = 0.5;
      resolver.beamClashTimer = 0;
      getMuzzleWorld(cA, _vStartA);
      getMuzzleWorld(cB, _vStartB);
      _vClash.lerpVectors(_vStartA, _vStartB, 0.5);
      resolver.pixel?.triggerShockwave?.(_vClash, 0.042);
      resolver.pixel?.triggerFlash?.(0.38, 0xffffff);
      resolver.fx?.clashHalo?.(_vClash.x, _vClash.y, _vClash.z, cA.yaw, 18.0, 0xfff2a8);
      resolver.fx?.ring(_vClash.x, _vClash.z, 2.5, 22.0, 0xffffff, 0.5);
      resolver.audio?.playBeamIgnition?.(cA.spec.id);
      resolver.audio?.playImpact?.(1.2, 'power_climax');
      resolver.onCombatCallout?.('CATACLYSMIC BEAM CLASH!', `${cA.spec.name} vs. ${cB.spec.name} — Mash [LMB / E]!`, '#7ef4ff');
    }
    cA.phaseTime = Math.min(cA.phaseTime, cA.phaseDur * 0.5);
    cB.phaseTime = Math.min(cB.phaseTime, cB.phaseDur * 0.5);
    cA.hitShudder = Math.max(cA.hitShudder, 0.45);
    cB.hitShudder = Math.max(cB.hitShudder, 0.45);
    resolver.beamClashTimer += dt;

    getMuzzleWorld(cA, _vStartA);
    getMuzzleWorld(cB, _vStartB);
    _vClash.lerpVectors(_vStartA, _vStartB, resolver.beamClashBalance);
    syncClashBeamsForFighter(resolver.fx, cA, _vStartA, _vClash, resolver.clockTime);
    syncClashBeamsForFighter(resolver.fx, cB, _vStartB, _vClash, resolver.clockTime);
    resolver.fx?.setClashSphere(true, _vClash, resolver.clockTime);
    resolver.camera?.addShake(0.92);
    resolver.pixel?.setBeamLights?.(_vStartA, _vClash, 0xffe49c, 1.45);

    const prevPulse = Math.floor((resolver.beamClashTimer - dt) / 0.16);
    const curPulse = Math.floor(resolver.beamClashTimer / 0.16);
    if (curPulse > prevPulse) {
      resolver.audio?.playBeamPulse?.(cA.spec.id, true);
      resolver.fx?.ring(_vClash.x, _vClash.z, 2.2, 16.5, curPulse & 1 ? cA.spec.themeColor : cB.spec.themeColor, 0.36);
      pulseBeamClashEnvironment(resolver, _vClash, cA, cB, curPulse);
      if ((curPulse & 1) === 0) {
        resolver.fx?.clashHalo?.(_vClash.x, _vClash.y, _vClash.z, cA.yaw, 15.5, 0xffffff);
      }
    }

    for (const f of fighters) {
      if (f === cA || f === cB) continue;
      stepSingleBeamMulti(resolver, f, firing.includes(f), fighters, dt);
    }

    if (resolver.beamClashBalance >= 0.86 || resolver.beamClashBalance <= 0.14 || resolver.beamClashTimer >= 3.4) {
      const winner = resolver.beamClashBalance >= 0.5 ? cA : cB;
      const loser = winner === cA ? cB : cA;
      resolver.beamClashActive = false;
      resolver.beamClashA = null;
      resolver.beamClashB = null;
      for (const f of fighters) resolver.fx?.setBeam(f.slot, false);
      resolver.fx?.setClashSphere(false);
      if (resolver.pixel) resolver.pixel.clashLight.intensity = 0;
      resolver.onPowerMoveTrigger?.(winner, loser, 'beam_win', null);
    }
    return;
  }

  if (resolver.beamClashActive) {
    resolver.beamClashActive = false;
    resolver.beamClashA = null;
    resolver.beamClashB = null;
    resolver.fx?.setClashSphere(false);
    if (resolver.pixel) resolver.pixel.clashLight.intensity = 0;
  }

  for (const f of fighters) {
    stepSingleBeamMulti(resolver, f, firing.includes(f), fighters, dt);
  }
}

/**
 * @param {CombatResolver} resolver
 * @param {TitanFighter} caster
 * @param {boolean} active
 * @param {TitanFighter[]} fighters
 * @param {number} dt
 */
function stepSingleBeamMulti(resolver, caster, active, fighters, dt) {
  const casterAny = /** @type {any} */ (caster);

  // Charge-up spine capacitor hum + intake energy swirl during `tell` / `commit` windup!
  if (!active && caster.isAlive && caster.currentMove?.kind === 'breath' && (caster.phase === 'tell' || caster.phase === 'commit')) {
    if (!casterAny._beamChargePlayed) {
      casterAny._beamChargePlayed = true;
      resolver.audio?.playBeamCharge?.(caster.spec.id);
    }
    casterAny._beamIgnited = false;
    casterAny._beamHitConfirmed = false;
    getMuzzleWorld(caster, _vStartS);
    resolver.pixel?.setBeamLights?.(_vStartS, _vStartS, caster.spec.themeColor, caster.phase === 'commit' ? 0.65 : 0.3);
    if (hasHydraTripleMuzzles(caster)) {
      emitHydraChargeParticles(resolver.fx, caster);
    } else if (Math.random() < 0.55) {
      const a = Math.random() * Math.PI * 2;
      const r = 3.2 + Math.random() * 2.4;
      const sx = _vStartS.x + Math.cos(a) * r;
      const sy = _vStartS.y + (Math.random() - 0.5) * 3.0;
      const sz = _vStartS.z + Math.sin(a) * r;
      resolver.fx?._spawnSingleParticle?.(
        sx,
        sy,
        sz,
        (_vStartS.x - sx) * 6.5,
        (_vStartS.y - sy) * 6.5,
        (_vStartS.z - sz) * 6.5,
        0.18,
        0.52,
        0,
        0,
        -0.4,
        caster.spec.themeColor
      );
    }
    if (caster.phase === 'commit') resolver.camera?.addShake(0.22);
    resolver.fx?.setBeam(caster.slot, false);
    return;
  }

  if (!active || !caster.currentMove) {
    casterAny._beamChargePlayed = false;
    casterAny._beamIgnited = false;
    casterAny._beamHitConfirmed = false;
    const inGrappleBeam =
      resolver.grapple.finisherActive &&
      resolver.grapple.finisherKind === 'breath' &&
      resolver.grapple.finisherActor === caster;
    if (!inGrappleBeam) resolver.fx?.setBeam(caster.slot, false);
    return;
  }

  getMuzzleWorld(caster, _vStartS);
  const mv = caster.currentMove;
  const dirX = Math.sin(caster.yaw);
  const dirZ = Math.cos(caster.yaw);
  let beamLen = mv.range;
  let hittingBuilding = false;

  // Cataclysmic Frame-0 Atomic-Breath Ignition Detonation & Recoil Thrust!
  if (!casterAny._beamIgnited) {
    casterAny._beamIgnited = true;
    casterAny._beamHitConfirmed = false;
    casterAny._beamSoundTick = 0.12;
    caster.hitShudder = Math.max(caster.hitShudder, 0.65);
    caster.knockVx -= dirX * 3.8;
    caster.knockVz -= dirZ * 3.8;
    resolver.audio?.playBeamIgnition?.(caster.spec.id);
    resolver.pixel?.triggerShockwave?.(_vStartS, 0.03);
    resolver.pixel?.triggerFlash?.(0.11, caster.spec.themeColor);
    resolver.fx?.ring(caster.x, caster.z, 2.2, 16.0, caster.spec.themeColor, 0.44);
    resolver.fx?.clashHalo?.(_vStartS.x, _vStartS.y, _vStartS.z, caster.yaw, 9.5, caster.spec.themeColor);
    resolver.fx?.dustPlume?.(caster.x - dirX * 2.6, caster.z - dirZ * 2.6, 9, 11.5);
    resolver.fx?.spawnScar?.(caster.x, caster.z, caster.yaw, 5.2, 'skid');
    resolver.camera?.addShake(1.32);
    resolver.camera?.addKick?.(-dirX * 1.45, -dirZ * 1.45, -0.72, 2.75);
  }

  const bCore =
    caster.spec.id === 'sandwich_tortoise'
      ? 0xfff5c0
      : caster.spec.id === 'boba_basilisk'
        ? 0xfff0d6
        : caster.spec.id === 'melon_mint_mantis'
          ? 0xf2ffb8
          : 0xebffff;

  /** @type {TitanFighter | null} */
  let hitTarget = null;
  let effHorizLen = beamLen;

  if (hasHydraTripleMuzzles(caster)) {
    const hydraRes = traceAndSyncHydraFreeBeams(resolver, caster, fighters, dt, bCore, true);
    hitTarget = hydraRes.hitTarget;
    hittingBuilding = hydraRes.hittingBuilding;
    effHorizLen = hydraRes.effHorizLen;
    _vStartS.copy(hydraRes.startCenter);
    _vEndS.copy(hydraRes.endCenter);
  } else {
    const beamTargets = resolver.campaignMode && caster.slot > 0 ? fighters.filter((f) => f.slot === 0) : fighters;
    let aimEndY = lerp(_vStartS.y, 3.2, clamp(beamLen / mv.range, 0, 1));
    for (const t of beamTargets) {
      if (t === caster || !t.isAlive) continue;
      const tdx = t.x - _vStartS.x;
      const tdz = t.z - _vStartS.z;
      const td = Math.hypot(tdx, tdz);
      if (td > 1.5 && td <= beamLen + 6 && Math.abs(angleDiff(caster.yaw, Math.atan2(tdx, tdz))) < 0.44) {
        const wantY = (t.phase === 'toppled' ? 6.8 : 11.6) * TITAN_SCALE + (t.y || 0);
        const slope = (wantY - _vStartS.y) / td;
        aimEndY = clamp(_vStartS.y + slope * beamLen, 2.4, 18.5 * TITAN_SCALE);
        break;
      }
    }

    _vEndS.set(_vStartS.x + dirX * beamLen, aimEndY, _vStartS.z + dirZ * beamLen);
    const beamHit = clipBeamRayAgainstTitans(_vStartS, _vEndS, caster, beamTargets, _vEndS);
    hitTarget = beamHit.hitTarget;
    const titanClipLen = hitTarget ? Math.hypot(_vEndS.x - _vStartS.x, _vEndS.z - _vStartS.z) : beamLen;

    if (resolver.city) {
      var bRes = null;
      const maxCityLen = Math.min(beamLen, titanClipLen);
      if (typeof resolver.city.traceBeamDamage === 'function') {
        bRes = resolver.city.traceBeamDamage(_vStartS.x, _vStartS.z, dirX, dirZ, maxCityLen, 148 * dt, _vStartS.y * 0.72, caster.slot);
        beamLen = bRes.hitLen;
        hittingBuilding = !!bRes.hitting;
      } else {
        beamLen = maxCityLen;
        for (const bld of resolver.city.buildings) {
          if (bld.destroyed) continue;
          const proj = (bld.x - caster.x) * dirX + (bld.z - caster.z) * dirZ;
          const perp = Math.abs((bld.x - caster.x) * dirZ - (bld.z - caster.z) * dirX);
          if (proj > 2 && proj < beamLen && perp < Math.max(bld.w, bld.d) * 0.55) {
            beamLen = proj; hittingBuilding = true;
            if (resolver.city.damageBuilding(bld, 135 * dt, dirX, dirZ)) { resolver.camera?.addShake(1.05); resolver.audio?.playCollapse(0.8); }
          }
        }
      }
      if (beamLen < titanClipLen - 0.4) {
        hitTarget = null;
        const bFrac = mv.range > 0 ? clamp(beamLen / mv.range, 0, 1) : 1;
        _vEndS.set(_vStartS.x + dirX * beamLen, lerp(_vStartS.y, aimEndY, bFrac), _vStartS.z + dirZ * beamLen);
      }
    }
    casterAny._lastBeamCityLen = beamLen;
    effHorizLen = Math.hypot(_vEndS.x - _vStartS.x, _vEndS.z - _vStartS.z);
    resolver.fx?.setBeam(caster.slot, true, _vStartS, _vEndS, resolver.clockTime, caster.spec.themeColor, bCore);
    resolver.pixel?.setBeamLights?.(_vStartS, _vEndS, caster.spec.themeColor, hitTarget ? 1.25 : 1.0);
  }

  const splashColors =
    caster.spec.id === 'sandwich_tortoise'
      ? [0xffd858, 0xff8818, 0xffffff]
      : caster.spec.id === 'boba_basilisk'
        ? [0xc982ff, 0xffe4bd, 0xffffff]
        : caster.spec.id === 'melon_mint_mantis'
          ? [0x6eff92, 0xecff96, 0xffffff]
          : [0x8ef4ff, 0xffffff, 0xe63858];

  // Sustained pressurized sub-bass torrent audio pulse every 0.13s!
  casterAny._beamSoundTick = (casterAny._beamSoundTick || 0) + dt;
  if (casterAny._beamSoundTick >= 0.13) {
    casterAny._beamSoundTick = 0;
    resolver.audio?.playBeamPulse?.(caster.spec.id, Boolean(hitTarget || hittingBuilding));
  }

  const beamPlayerInvolved = resolver.isPlayerParticipant(caster, hitTarget);
  if (hitTarget && hitTarget.isAlive) {
    if (isFighterEvading(hitTarget)) {
      triggerPerfectEvade(resolver, hitTarget, caster);
    } else {
      // Massive First-Contact 3D Surface Detonation!
      if (!casterAny._beamHitConfirmed) {
        casterAny._beamHitConfirmed = true;
        resolver.fx?.ring(hitTarget.x, hitTarget.z, 2.0, 12.5, bCore, 0.36);
        resolver.fx?.clashHalo?.(_vEndS.x, _vEndS.y, _vEndS.z, caster.yaw, 12.2, bCore);
        resolver.pixel?.triggerShockwave?.(_vEndS, 0.025);
        resolver.pixel?.triggerFlash?.(0.08, caster.spec.themeColor);
        if (beamPlayerInvolved) {
          resolver.hitSlowDur = 0.2;
          resolver.hitSlowTimer = Math.max(resolver.hitSlowTimer, 0.2);
          resolver.camera?.addKick?.(dirX * 1.2, dirZ * 1.2, -0.58, 2.1);
        }
        resolver.camera?.addShake(beamPlayerInvolved ? 1.2 : 0.32);
        resolver.audio?.playImpact?.(0.98, 'hit');
      }

      caster._beamTick = (caster._beamTick || 0) + dt;
      if (caster._beamTick >= 0.13 && resolver.clockTime >= (/** @type {any} */ (hitTarget)._beamParriedUntil || 0)) {
        const ticks = Math.max(1, mv.active / 0.13);
        caster._beamTick = 0;
        const isFinalBurst = caster.phaseTime >= caster.phaseDur - 0.18;
        const pushSpd = isFinalBurst ? 17.5 : 10.2;
        const br = hitTarget.receiveHit({
          damage: mv.damage / ticks,
          armorDamage: mv.armorDamage / ticks,
          balanceDamage: mv.balanceDamage / ticks,
          knockX: dirX * pushSpd,
          knockZ: pushSpd * dirZ,
          attackerX: caster.x,
          attackerZ: caster.z,
          clockTime: resolver.clockTime,
        });
        if (br.finalDamage) caster.damageDealt += br.finalDamage;
        if (br.outcome === 'perfect_brace') {
          /** @type {any} */ (hitTarget)._beamParriedUntil = resolver.clockTime + 0.45;
          resolver.fx?.clashHalo?.(_vEndS.x, _vEndS.y, _vEndS.z, hitTarget.yaw, 11.5, 0xfff2a6);
          resolver.audio?.playPerfectBrace?.();
        } else {
          hitTarget.hitShudder = Math.max(hitTarget.hitShudder, 0.58);
          hitTarget.hitFlashTimer = Math.max(hitTarget.hitFlashTimer || 0, 0.085);
          hitTarget._flinchImpulse = { pitch: -1.1, roll: (Math.random() - 0.5) * 0.85, yaw: (Math.random() - 0.5) * 0.75 };
          resolver.fx?.spawnScar?.(hitTarget.x, hitTarget.z, caster.yaw, 4.6, 'skid');
          resolver.fx?.dustPlume?.(hitTarget.x, hitTarget.z, 6, 9.8);
          resolver.fx?.ring(_vEndS.x, _vEndS.z, 1.5, isFinalBurst ? 14.5 : 9.2, caster.spec.themeColor, 0.32);
          resolver.fx?.burst(_vEndS.x, _vEndS.y, _vEndS.z, { count: 8, colors: splashColors, speed: 22, size: 0.64, life: 0.4, dirX: -dirX * 0.8, dirZ: -dirZ * 0.8 });
        }
      }
    }
  } else if (!hasHydraTripleMuzzles(caster) && hittingBuilding) {
    emitBeamBuildingHitFx(resolver, _vEndS, bRes || { matKind: 'concrete', collapsed: false }, dirX, dirZ, caster, 0.6);
  }

  caster.hitShudder = Math.max(caster.hitShudder, 0.28);
  resolver.camera?.addShake((hitTarget ? 0.76 : 0.52) * (beamPlayerInvolved ? 1 : 0.28));

  caster._hazTick = (caster._hazTick || 0) + dt;
  if (mv.hazard && resolver.hazards && caster._hazTick >= 0.20) {
    caster._hazTick = 0;
    const hazD = hitTarget ? Math.max(3.0, effHorizLen) : Math.min(effHorizLen, 38);
    const hx = _vStartS.x + dirX * hazD;
    const hz = _vStartS.z + dirZ * hazD;
    resolver.hazards.spawn(mv.hazard, hx, hz, 7.6, 12, caster.slot);
    resolver.fx?.spawnScar?.(hx, hz, caster.yaw, 4.8, 'skid');
  }
}

/** @type {Record<string, [number, number]>} */
const BEAM_PALETTE = {
  sandwich_tortoise: [0xffbe2a, 0xfff8cf],
  boba_basilisk: [0xb668ff, 0xfff0d6],
  melon_mint_mantis: [0x4ee878, 0xf2ffb8],
};

/**
 * Anchor a targeted energy beam directly to `caster`'s mouth and clip on 3D surface.
 * @param {import('../gfx/fx.js').FxManager | null | undefined} fx
 * @param {number} slot
 * @param {TitanFighter} caster
 * @param {TitanFighter} target
 * @param {TitanFighter[]} opponents
 * @param {number} pulseTime
 * @param {{ outerHex?: number, coreHex?: number, aimAtMouth?: boolean, reachFrac?: number, splash?: boolean, pixel?: any }} [opts]
 */
export function syncTargetedMouthBeam(fx, slot, caster, target, opponents, pulseTime, opts = {}) {
  if (!fx) return;
  const pal = BEAM_PALETTE[caster.spec.id];
  const bOuter = opts.outerHex ?? (pal ? pal[0] : 0x68eeff);
  const bCore = opts.coreHex ?? (pal ? pal[1] : 0xffffff);

  if (hasHydraTripleMuzzles(caster)) {
    syncHydraTargetedMouthBeams(fx, slot, caster, target, opponents, pulseTime, bOuter, bCore, opts);
    return;
  }

  getMuzzleWorld(caster, _vStartS);

  if (target.rig?.anchors?.chest) {
    target.rig.root.updateMatrixWorld(false);
    target.rig.anchors.chest.getWorldPosition(_vAim);
    const upperAnchor = target.rig.anchors.chin || target.rig.muzzleAnchor;
    if (opts.aimAtMouth && upperAnchor) {
      upperAnchor.getWorldPosition(_vMuzVic);
      _vAim.lerp(_vMuzVic, 0.16);
    }
  } else {
    _vAim.set(target.x, (target.y || 0) + (opts.aimAtMouth ? 10.8 : 10.0), target.z);
  }

  const rdx = _vAim.x - _vStartS.x;
  const rdy = _vAim.y - _vStartS.y;
  const rdz = _vAim.z - _vStartS.z;
  const rLen = Math.hypot(rdx, rdy, rdz) || 1;
  const ux = rdx / rLen;
  const uy = rdy / rLen;
  const uz = rdz / rLen;
  _vEndS.set(_vStartS.x + ux * (rLen + 6.5), _vStartS.y + uy * (rLen + 6.5), _vStartS.z + uz * (rLen + 6.5));

  clipBeamRayAgainstTitans(_vStartS, _vEndS, caster, opponents, _vEndS);

  const rf = clamp(opts.reachFrac ?? 1, 0.05, 1);
  if (rf < 0.999) {
    _vEndS.lerpVectors(_vStartS, _vEndS, rf);
  }

  fx.setBeam(slot, true, _vStartS, _vEndS, pulseTime, bOuter, bCore);

  if (opts.splash && rf >= 0.96) {
    fx.burst(_vEndS.x, _vEndS.y, _vEndS.z, {
      count: 5,
      colors: [bCore, bOuter, 0xffffff],
      speed: 18,
      size: 0.58,
      life: 0.3,
      dirX: -ux * 0.85,
      dirZ: -uz * 0.85,
    });
  }
  opts.pixel?.setBeamLights?.(_vStartS, _vEndS, bOuter, 0.95);
}

/**
 * Re-sync active live `[E]` breath beams, 2-way beam clashes, and Clinch Grapple `'breath'` mouth-beams
 * AFTER `updateTitanAnimation` + `enforce3DPairClearance` so 3D mouth attachment & 12-sphere surface collision have 0.000u lag!
 * @param {CombatResolver} resolver
 * @param {TitanFighter[]} fighters
 */
export function syncLiveBeamsPostAnim(resolver, fighters) {
  if (!resolver.fx) return;

  if (resolver.beamClashActive && resolver.beamClashA && resolver.beamClashB) {
    const cA = resolver.beamClashA;
    const cB = resolver.beamClashB;
    getMuzzleWorld(cA, _vStartA);
    getMuzzleWorld(cB, _vStartB);
    _vClash.lerpVectors(_vStartA, _vStartB, resolver.beamClashBalance);
    syncClashBeamsForFighter(resolver.fx, cA, _vStartA, _vClash, resolver.clockTime);
    syncClashBeamsForFighter(resolver.fx, cB, _vStartB, _vClash, resolver.clockTime);
    resolver.fx.setClashSphere(true, _vClash, resolver.clockTime);
    if (resolver.pixel) resolver.pixel.clashLight.position.copy(_vClash);
  }

  const G = resolver.grapple;
  if (G.finisherActive && G.finisherKind === 'breath' && G.finisherActor && G.finisherVictim) {
    const p = clamp(G.finisherTime / Math.max(0.1, G.finisherDur), 0, 1);
    if (p >= 0.16 && p <= 0.86) {
      syncTargetedMouthBeam(resolver.fx, G.finisherActor.slot, G.finisherActor, G.finisherVictim, fighters, resolver.clockTime, {
        aimAtMouth: true,
        reachFrac: p < 0.24 ? clamp((p - 0.16) / 0.08, 0.2, 1) : 1,
      });
    } else {
      resolver.fx.setBeam(G.finisherActor.slot, false);
    }
  }

  for (const f of fighters) {
    if (resolver.beamClashActive && (f === resolver.beamClashA || f === resolver.beamClashB)) continue;
    if (!f.isAlive || f.phase !== 'active' || f.currentMove?.kind !== 'breath') continue;
    const bCore =
      f.spec.id === 'sandwich_tortoise'
        ? 0xfff5c0
        : f.spec.id === 'boba_basilisk'
          ? 0xfff0d6
          : f.spec.id === 'melon_mint_mantis'
            ? 0xf2ffb8
            : 0xebffff;
    if (hasHydraTripleMuzzles(f)) {
      traceAndSyncHydraFreeBeams(resolver, f, fighters, 0, bCore, false);
      continue;
    }
    getMuzzleWorld(f, _vStartS);
    const mv = f.currentMove;
    const dirX = Math.sin(f.yaw);
    const dirZ = Math.cos(f.yaw);
    const beamLen = /** @type {any} */ (f)._lastBeamCityLen ?? mv.range;
    let aimEndY = lerp(_vStartS.y, 3.2, clamp(beamLen / mv.range, 0, 1));
    for (const t of fighters) {
      if (t === f || !t.isAlive) continue;
      const tdx = t.x - _vStartS.x;
      const tdz = t.z - _vStartS.z;
      const td = Math.hypot(tdx, tdz);
      if (td > 1.5 && td <= beamLen + 6 && Math.abs(angleDiff(f.yaw, Math.atan2(tdx, tdz))) < 0.44) {
        const wantY = (t.phase === 'toppled' ? 6.8 : 11.6) * TITAN_SCALE + (t.y || 0);
        aimEndY = clamp(_vStartS.y + ((wantY - _vStartS.y) / td) * beamLen, 2.4, 18.5 * TITAN_SCALE);
        break;
      }
    }
    _vEndS.set(_vStartS.x + dirX * beamLen, aimEndY, _vStartS.z + dirZ * beamLen);
    clipBeamRayAgainstTitans(_vStartS, _vEndS, f, fighters, _vEndS);
    resolver.fx.setBeam(f.slot, true, _vStartS, _vEndS, resolver.clockTime, f.spec.themeColor, bCore);
    resolver.pixel?.setBeamLights?.(_vStartS, _vEndS, f.spec.themeColor, 1.15);
  }
}

/**
 * Start & step the real-time `[E]` Point-Blank Collar-Grapple Mouth-Beam (`breath`) finisher!
 * @param {import('./grapple.js').GrappleController} grapple @param {TitanFighter} actor @param {TitanFighter} victim
 * @param {number} actorDom @param {number} bonus
 */
export function startBreathBlastFinisher(grapple, actor, victim, actorDom, bonus) {
  const R = grapple.resolver;
  victim.phase = 'grapple';
  grapple.finisherDur = 0.98;
  actor.clinchPose = { mode: 'breath_atk', t: 0, p: 0, surge: 1, leverage: actorDom, dominance: bonus };
  victim.clinchPose = { mode: 'breath_vic', t: 0, p: 0, surge: -1, leverage: actorDom, dominance: bonus };
  R.audio?.playRoar(actor.spec.id, 0.96);
  R.audio?.playBeamCharge?.(actor.spec.id);
  R.camera?.addShake(0.85);
  const title =
    actor.spec.id === 'sandwich_tortoise'
      ? 'GRAPPLE BROILER BEAM!'
      : actor.spec.id === 'boba_basilisk'
        ? 'TRIPLE HYDRA SIPHON!'
        : actor.spec.id === 'melon_mint_mantis'
          ? 'GRAPPLE MINT-ACID JET!'
          : 'GRAPPLE CRYO-BEAM!';
  R.onCombatCallout?.(title, `${actor.spec.name} blasts point-blank from open jaws!`, '#ffd86b');
  return true;
}

/**
 * @param {import('./grapple.js').GrappleController} grapple @param {TitanFighter} actor @param {TitanFighter} victim
 * @param {number} p @param {number} dt
 */
export function stepBreathBlastFinisher(grapple, actor, victim, p, dt) {
  const R = grapple.resolver;
  const bonus = grapple.finisherBonus;
  const sinY = Math.sin(grapple.throwStartYaw);
  const cosY = Math.cos(grapple.throwStartYaw);

  if (p < 0.82) {
    const pushOut = smooth(clamp(p / 0.2, 0, 1));
    const sep = lerp(grapple.entryFinisherSep || 10.22 * TITAN_SCALE, 11.45 * TITAN_SCALE, pushOut);
    actor.yaw = grapple.throwStartYaw;
    victim.x = actor.x + sinY * sep;
    victim.z = actor.z + cosY * sep;
    victim.yaw = wrapAngle(grapple.throwStartYaw + Math.PI);
    R._resolveCityCollision(victim);

    if (p >= 0.16) {
      if (!/** @type {any} */ (grapple)._breathIgnited) {
        /** @type {any} */ (grapple)._breathIgnited = true;
        R.audio?.playBeamIgnition?.(actor.spec.id);
        R.pixel?.triggerFlash?.(0.24, actor.spec.themeColor);
        R.camera?.addKick?.(-sinY * 1.1, -cosY * 1.1, -0.55, 2.2);
      }
      const doSplash = (Math.floor(p * 30) & 1) === 0;
      syncTargetedMouthBeam(R.fx, actor.slot, actor, victim, [victim], R.clockTime, {
        aimAtMouth: true,
        reachFrac: p < 0.24 ? clamp((p - 0.16) / 0.08, 0.25, 1) : 1,
        splash: doSplash,
        pixel: R.pixel,
      });
      R.camera?.addShake(0.72);
    } else {
      /** @type {any} */ (grapple)._breathIgnited = false;
    }

    if ((grapple.finisherStage === 0 && p >= 0.32) || (grapple.finisherStage === 1 && p >= 0.56)) {
      grapple.finisherStage++;
      R.audio?.playBeamPulse?.(actor.spec.id, true);
      const br1 = victim.receiveHit({
        damage: Math.round(38 * bonus), armorDamage: Math.round(32 * bonus), balanceDamage: Math.round(16 * bonus),
        knockX: sinY * 2, knockZ: cosY * 2, attackerX: actor.x, attackerZ: actor.z, clockTime: R.clockTime, unblockable: true,
      });
      if (br1.finalDamage) actor.damageDealt += br1.finalDamage;
      if (victim.isAlive && victim.phase !== 'toppled') victim.phase = 'grapple';
      const haz = ({ sandwich_tortoise: 'butter', boba_basilisk: 'tapioca', melon_mint_mantis: 'mint_acid' })[actor.spec.id] || 'frost';
      if (grapple.finisherStage === 1) R.hazards?.spawn(haz, victim.x, victim.z, 6.2, 10.0, actor.slot);
    }
  } else if (grapple.finisherStage < 2) {
    grapple.finisherStage = 2;
    R.fx?.setBeam(actor.slot, false);
    const br2 = victim.receiveHit({
      damage: Math.round(62 * bonus), armorDamage: Math.round(52 * bonus), balanceDamage: Math.round(38 * bonus),
      knockX: sinY * 25, knockZ: cosY * 25, attackerX: actor.x, attackerZ: actor.z, clockTime: R.clockTime, unblockable: true,
    });
    if (br2.finalDamage) actor.damageDealt += br2.finalDamage;
    if (victim.isAlive && victim.phase !== 'toppled') victim.phase = 'grapple';
    actor.boil = clamp(actor.boil + 18 * TUNE.boilMul, 0, 100);
    R._emitImpact(victim.x - sinY * 2.2, 10.4, victim.z - cosY * 2.2, 0.14, 1.45, actor.spec.themeColor, sinY, cosY, actor, victim);
  } else {
    R.fx?.setBeam(actor.slot, false);
    victim.x += victim.knockVx * dt;
    victim.z += victim.knockVz * dt;
    victim.knockVx = damp(victim.knockVx, 0, 5.5, dt);
    victim.knockVz = damp(victim.knockVz, 0, 5.5, dt);
    R._resolveCityCollision(victim);
  }

  actor.clinchPose = { mode: 'breath_atk', t: grapple.finisherTime, p, surge: 1, leverage: 1, dominance: bonus };
  victim.clinchPose = { mode: 'breath_vic', t: grapple.finisherTime, p, surge: -1, leverage: -1, dominance: bonus };
}
