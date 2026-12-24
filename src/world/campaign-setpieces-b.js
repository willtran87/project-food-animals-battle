// @ts-check
/**
 * Late-Course Step & Trigger Helpers (C4 DMZ Bridge, C5 Citadel, C6 Rail Terminus, C7 Green Ark)
 * + Campaign World Prompts (`src/world/campaign-setpieces-b.js`).
 */
import { TUNE } from '../core/tune.js';
import { clamp } from '../core/util.js';
import { isFighterEvading } from '../combat/tactics.js';
import { conductElectricHazard } from './destruction-fx.js';
import { emitSetpieceBreakFx } from './ruin-fx.js';
import {
  emitEnvImpactFx,
  getC6SwitchLabel,
  isCampBldDown,
  radialKnock,
  resolveSkirmishPenBeneficiary,
  rewardHazardEvade,
  stepC4CableCheck,
  stepC5PitEruption,
  stepC6TrainDerailFall,
} from './campaign-setpieces-geo.js';

export const C4_FLARE_POSITIONS = [
  [-6.2, -11.5],
  [6.2, -11.5],
  [-6.2, 11.5],
  [6.2, 11.5],
];

/** @param {any} mgr @param {any} c @param {any} actor @param {any[]} roster @param {number} clockTime */
export function triggerBridgeCableSnap(mgr, c, actor, roster, clockTime) {
  c.snapped = true;
  c.mesh.visible = false;
  if (mgr.city?.campaignMode === false) c.respawnT = 24.0;
  if (mgr.campSet && (mgr.city?.campaignMode === false || actor?.slot === 0)) mgr.campSet.cableSnapped = true;
  mgr.interactionsCount++;
  if (actor?.isAlive) actor.boil = clamp(actor.boil + 20 * TUNE.boilMul, 0, 100);
  conductElectricHazard(mgr, c.x * 0.5, 0, 28.0, 35, actor, clockTime);
  mgr.fx.ring(c.x * 0.45, 0, 2.2, 22.0, 0xffb84d, 0.58);
  mgr.fx.burst(c.x * 0.6, 12.0, 0, { count: 26, colors: [0xffe066, 0x6ef4ff, 0xffffff], speed: 24, size: 0.72, life: 0.56 });
  for (const sz of [-24, -12, 0, 12, 24]) {
    mgr.fx.ring(c.x * 0.35, sz, 1.2, 7.2, 0xffe066, 0.46);
    mgr.fx.burst(c.x * 0.35, 3.4, sz, { count: 6, colors: [0xffe066, 0x6ef4ff, 0xffffff], speed: 15, size: 0.52, life: 0.44 });
  }
  emitSetpieceBreakFx(mgr, c.x * 0.5, 0, 11.0, 'suspension_pylon', 0xffb84d, 'CABLE SNAPPED!!', { shake: 1.25, rumble: 1.0, breakerSlot: actor?.slot ?? -1 });
  mgr.camera?.addKick?.(0, 0, -0.85, 3.6);
  mgr.audio?.playTeslaArc?.(1.0, c.x * 0.5, 0) ?? mgr.audio?.playCollapse?.(0.9, c.x * 0.5, 0);
  mgr.onCallout?.('SUSPENSION CABLE SNAPPED!', 'High-Voltage Whip Sweeps the Strait Bridge Span!', '#ffd258');
  for (const v of roster) {
    if (!v?.isAlive || v === actor) continue;
    if (Math.abs(v.z) < 34.0) {
      if (isFighterEvading(v)) rewardHazardEvade(mgr, v, 'Cable Snap Whip', clockTime);
      else v.receiveHit({ damage: 84, armorDamage: 52, balanceDamage: 34, knockX: -Math.sign(c.x) * 12, knockZ: 0, attackerX: c.x, attackerZ: 0, clockTime });
    }
  }
}

/** @param {any} mgr @param {any} actor @param {any[]} roster */
export function triggerBridgeFlare(mgr, actor, roster) {
  const st = mgr.campSet;
  const pref = actor?._preferredTarget;
  const target =
    pref?.isAlive && pref !== actor
      ? pref
      : roster
          .filter((f) => f?.isAlive && f !== actor)
          .sort((a, b) => Math.hypot(a.x - actor.x, a.z - actor.z) - Math.hypot(b.x - actor.x, b.z - actor.z))[0] || actor;
  st.flareCd = 11.5;
  st.flareWarnT = 1.2;
  st.flareTx = target.x;
  st.flareTz = target.z;
  st.flareCaller = actor || null;
  if (mgr.city?.campaignMode === false || actor?.slot === 0) st.flareUsed = true;
  mgr.interactionsCount++;
  mgr.fx.ring(target.x, target.z, 1.8, 13.5, 0xff8866, 1.2);
  mgr.audio?.playCollapse?.(0.55, target.x, target.z);
  mgr.onCallout?.('NAVAL BARRAGE LOCKED!', `Off-Bridge Destroyer Batteries Firing on ${target.spec.name} in 1.2s!`, '#ff9854');
}

/** @param {any} mgr @param {any} actor @param {any[]} roster @param {number} clockTime */
export function triggerArkTrainDerail(mgr, actor, roster, clockTime) {
  const st = mgr.campSet;
  st.trainActive = false;
  if (mgr.city?.campaignMode === false || actor?.slot === 0) st.trainDerailed = true;
  st.trainCd = 17.0;
  const tz = clamp(st.trainZ, -32, 32);
  st.trainZ = tz;
  st.trainDerailT = 0.9;
  st.rationActive = true;
  st.rationX = actor.x > 0 ? -9.5 : 9.5;
  st.rationZ = tz;
  if (st.auxMesh) {
    st.auxMesh.position.set(st.rationX, 0.2, st.rationZ);
    st.auxMesh.visible = true;
  }
  mgr.interactionsCount++;
  mgr.fx.ring(0, tz, 2.5, 22.0, 0x72f5c0, 0.62);
  mgr.fx.burst(0, 6.5, tz, { count: 28, colors: [0x72f5c0, 0xffd258, 0xffffff], speed: 26, size: 0.85, life: 0.65 });
  mgr.city?.damageArea?.(0, tz, 13.5, 2, 110, actor?.slot ?? -1);
  emitSetpieceBreakFx(mgr, 0, tz, 6.5, 'skyrail_span', 0x72f5c0, 'DERAILED!!', { sw: 0.04, shake: 1.45, rumble: 1.35, breakerSlot: actor?.slot ?? -1 });
  mgr.camera?.addKick?.(0, 0, -1.0, 4.2);
  mgr.audio?.playCollapse?.(1.0, 0, tz);
  mgr.onCallout?.('ARK SHUTTLE DERAILED!', 'Heavy Smash Hits Coalition Kill-Team & Spills Ration Crate!', '#72f5c0');
  for (const v of roster) {
    if (!v?.isAlive || v === actor) continue;
    if (Math.hypot(v.x, v.z - tz) < 26.0) {
      if (isFighterEvading(v)) rewardHazardEvade(mgr, v, 'Derailment Shockwave', clockTime);
      else v.receiveHit({ damage: 145, armorDamage: 88, balanceDamage: 46, knockX: Math.sign(v.x || 1) * 14, knockZ: -10, attackerX: 0, attackerZ: tz, clockTime });
    }
  }
}

/** @param {any} mgr @param {number} wx */
export function triggerArkSwitch(mgr, wx) {
  const st = mgr.campSet;
  if (st.trainActive || st.trainWarned) return;
  st.switchCd = 11.0;
  st.trainCd = Math.min(st.trainCd || 0, 2.95);
  st.trainWarned = false;
  mgr.interactionsCount++;
  mgr.fx.ring(wx < 0 ? -12.5 : 12.5, 0, 1.4, 9.5, 0xffd866, 0.5);
  mgr.audio?.playCollapse?.(0.5, wx < 0 ? -12.5 : 12.5, 0);
  mgr.onCallout?.('TRACK SWITCH THROWN!', 'Emergency Ark Shuttle Incoming on Center Kill-Track!', '#ffd866');
}

/** @param {any} mgr @param {any} actor */
export function triggerC5BroilerSurge(mgr, actor) {
  const st = mgr.campSet;
  st.broilerSurgeTimer = 3.8;
  st._surgeActor = actor;
  st.cd = 8.5;
  st.gantryHitCd = 0.2;
  if (mgr.city?.campaignMode === false || actor?.slot === 0) st.broilerSurged = true;
  mgr.interactionsCount++;
  mgr.fx.ring(0, 0, 2.0, 18.0, 0xffaa38, 0.52);
  mgr.pixel?.pulseWorldLight?.(0, 6.5, 0, 0xff9838, 1.5);
  mgr.audio?.playTeslaArc?.(0.95, 0, 0);
  mgr.onCallout?.('BROILER OVERDRIVE SURGE!', 'Pit Gantry Re-Ignited for 3.8s — Lure the Warden Into the Beam!', '#ffb84d');
}

/** @param {any} mgr @param {any} st @param {any} actor @param {any[]} roster @param {number} clockTime */
export function triggerC7SurgeValve(mgr, st, actor, roster, clockTime) {
  st.valveCd = 10.0;
  const isSk = mgr.city?.campaignMode === false;
  if (isSk || actor?.slot === 0) {
    st.valveSurged = true;
    st.valveUsed = true;
  }
  const pylons = mgr.city?.buildings?.filter((/** @type {any} */ b) => b.kind === 'ark_umbilical_pylon' && !isCampBldDown(b)) || [];
  const blastR = 19.5 + pylons.length * 4.0;
  mgr.interactionsCount++;
  mgr.fx.ring(0, -14.0, 2.0, blastR, 0x7effea, 0.56);
  mgr.fx.burst(0, 4.5, -14.0, { count: 22, colors: [0x7effea, 0x8ef8ff, 0xffffff], speed: 22, size: 0.72, life: 0.52 });
  mgr.audio?.playTeslaArc?.(0.95, 0, -14.0);
  emitEnvImpactFx(mgr, 0, -14.0, { hex: 0x7effea, lightH: 7.5, lightI: 1.55, scar: 'scorch', scarR: 6.4, dust: 10, pulse: 0.95, sw: 0.032, propR: 16.0, debR: 16.0 });
  conductElectricHazard(mgr, 0, -14.0, blastR + 8.0, 32, actor, clockTime);
  for (const p of pylons) {
    for (let k = 1; k <= 3; k++) {
      const tk = k / 4;
      mgr.fx.burst(p.x * tk, 5 + k * 2, -14.0 + (p.z + 14.0) * tk, { count: 4, colors: [0x7effea, 0xffffff], speed: 12, size: 0.52, life: 0.36 });
    }
    mgr.city?.damageArea?.(p.x, p.z, 7.5, 3, 140, actor?.slot ?? -1);
  }
  mgr.onCallout?.('GEOTHERMAL SURGE VALVE!', 'Superheated vent shocks the pylons & tethered basin (+35 Balance vs Hydra)!', '#7effea');
  for (const v of roster) {
    if (!v?.isAlive || v === actor || Math.hypot(v.x, v.z + 14.0) > blastR) continue;
    if (isFighterEvading(v)) {
      rewardHazardEvade(mgr, v, 'Geothermal Surge', clockTime);
      continue;
    }
    const isHydra = mgr.city?.campaignMode !== false && v.spec.id === 'boba_basilisk';
    if (isHydra) v._tetherShockT = 3.5;
    const rk = radialKnock(v.x, v.z, 0, -14.0, 12);
    v.receiveHit({ damage: isHydra ? 82 : 68, armorDamage: 46, balanceDamage: isHydra ? 35 : 24, knockX: rk.x, knockZ: rk.z, attackerX: 0, attackerZ: -14.0, clockTime });
  }
}

/** @param {any} mgr @param {any} st @param {number} dt @param {any[]} roster @param {any} player @param {number} clockTime */
export function stepC4Bridge(mgr, st, dt, roster, player, clockTime) {
  if (st.flareCd > 0) st.flareCd = Math.max(0, st.flareCd - dt);
  if (st.auxMesh) st.auxMesh.scale.y = st.flareCd > 0 ? 0.65 : 1.0;
  st.ambientShellT -= dt;
  if (st.ambientShellT <= 0) {
    st.ambientShellT = 4.6;
    const sx = (Math.random() < 0.5 ? -1 : 1) * (58 + Math.random() * 26);
    const sz = (Math.random() - 0.5) * 76;
    mgr.fx.ring(sx, sz, 1.5, 10.5, 0xff9854, 0.55);
    mgr.fx.burst(sx, 2.0, sz, { count: 10, colors: [0xffb84d, 0x9ef6ff, 0xffffff], speed: 16, size: 0.6, life: 0.45 });
  }
  if (st.flareWarnT > 0) {
    const prevFW = st.flareWarnT;
    st.flareWarnT -= dt;
    if (prevFW > 0.55 && st.flareWarnT <= 0.55) mgr.fx.ring(st.flareTx, st.flareTz, 1.4, 13.5, 0xff5a36, 0.55);
    if (st.flareWarnT <= 0) {
      mgr.fx.ring(st.flareTx, st.flareTz, 2.0, 16.5, 0xff7854, 0.58);
      mgr.fx.burst(st.flareTx, 4.0, st.flareTz, { count: 22, colors: [0xff9854, 0xffe266, 0xffffff], speed: 22, size: 0.75, life: 0.55 });
      emitEnvImpactFx(mgr, st.flareTx, st.flareTz, { hex: 0xff7854, scar: 'scorch', scarR: 6.2, pulse: 1.1, sw: 0.03, dmgR: 11.5, dmgTier: 2, dmgAmt: 95, slot: st.flareCaller?.slot ?? -1, propR: 12.0, debR: 13.0 });
      mgr.audio?.playCollapse?.(0.88, st.flareTx, st.flareTz);
      const isSk4 = mgr.city?.campaignMode === false;
      for (const v of roster) {
        if (!v?.isAlive || Math.hypot(v.x - st.flareTx, v.z - st.flareTz) > 13.5) continue;
        if (st.flareCaller === v) continue;
        if (isFighterEvading(v)) rewardHazardEvade(mgr, v, 'Destroyer Salvo', clockTime);
        else v.receiveHit({ damage: isSk4 ? 82 : v === player ? 24 : 96, armorDamage: 56, balanceDamage: v === player && !isSk4 ? 12 : 38, knockX: 0, knockZ: v === player ? 6 : -10, attackerX: st.flareTx, attackerZ: st.flareTz, clockTime });
      }
      st.flareCaller = null;
    }
  }
  for (const c of st.cables) {
    stepC4CableCheck(mgr, st, c, dt, roster, player, clockTime, triggerBridgeCableSnap);
  }
  if (st.pulseTimer >= 0.45) {
    st.pulseTimer = 0;
    if (Math.random() < 0.35) {
      const liveC = st.cables.find((/** @type {any} */ c) => !c.snapped);
      if (liveC) mgr.fx.ring(liveC.x * 0.85, (Math.random() - 0.5) * 32, 0.8, 4.4, 0xffd258, 0.42);
    }
  }
  for (const f of roster) {
    if (!f?.isAlive || Math.abs(f.x) < 20.4 || Math.hypot(f.knockVx, f.knockVz) <= 5.0) continue;
    const lastRail = st.railSlamCd?.get(f) ?? -99;
    if ((mgr.clock || 0) - lastRail >= 3.0) {
      st.railSlamCd?.set(f, mgr.clock || 0);
      f.receiveHit({ damage: 55, armorDamage: 28, balanceDamage: 28, knockX: -Math.sign(f.x) * 11, knockZ: 0, attackerX: Math.sign(f.x) * 24, attackerZ: f.z, clockTime });
      mgr.fx.ring(Math.sign(f.x) * 22.0, f.z, 1.4, 11.5, 0x8ef6ff, 0.48);
      mgr.fx.burst(Math.sign(f.x) * 24.0, 2.4, f.z, { count: 16, colors: [0x9ef6ff, 0xffffff, 0x3b8ec4], speed: 20, size: 0.72, life: 0.54 });
      mgr.audio?.playWaterSplash?.(0.88, Math.sign(f.x) * 24.0, f.z);
      const pusher = roster.find((r) => r?.isAlive && r !== f && Math.hypot(r.x - f.x, r.z - f.z) < 26);
      if (pusher) pusher.boil = clamp((pusher.boil || 0) + 14, 0, 100);
      mgr.onCallout?.('STRAIT RAIL SLAM!', `${f.spec.name} crashed into the DMZ bridge guardrail!`, '#8ef6ff');
    }
  }
}

/** @param {any} mgr @param {any} st @param {number} dt @param {any[]} roster @param {any[]} minions @param {any} player @param {number} clockTime */
export function stepC5Citadel(mgr, st, dt, roster, minions, player, clockTime) {
  stepC5PitEruption(mgr, st, roster, clockTime);
  if (st.broilerSurgeTimer > 0) st.broilerSurgeTimer = Math.max(0, st.broilerSurgeTimer - dt);
  const pylonsLeft = mgr.city.buildings.some((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
  const gantryOn = pylonsLeft || st.broilerSurgeTimer > 0;
  const isSk5 = mgr.city?.campaignMode === false;
  for (const b of mgr.city.buildings) {
    if (b.kind !== 'nursery_pen' || st.freedPens.has(b) || !isCampBldDown(b)) continue;
    st.freedPens.add(b);
    const benef = resolveSkirmishPenBeneficiary(mgr, b, roster, player);
    if (benef?.isAlive) benef.boil = clamp((benef.boil || 0) + 12 * TUNE.boilMul, 0, 100);
    if (!isSk5 && benef?.isAlive) {
      const nextKind = ['yogurt_yeti', 'melon_mint_mantis', 'boba_basilisk'][(st.freedPens.size - 1) % 3];
      const allySlot =
        minions.find((m) => !m.isAlive && (m.spec?.parentTitanId === nextKind || m.spec?.id === nextKind)) ||
        minions.find((m) => !m.isAlive);
      if (allySlot) {
        allySlot.campaignTeam = 'ally';
        allySlot.spawnNear(benef, b.x * 0.72, b.z * 0.72, benef.yaw);
        /** @type {any} */ (allySlot)._herdShieldTimer = 3.5;
      } else {
        benef.hp = Math.min(benef.spec.maxHp, benef.hp + 65);
        for (const m of minions) if (m.isAlive && m.owner === benef) /** @type {any} */ (m)._herdShieldTimer = 3.5;
      }
      mgr.audio?.playPipVocal?.('cheer');
    } else if (isSk5) {
      emitSetpieceBreakFx(mgr, b.x, b.z, 6.5, 'nursery_pen', 0xffe266, 'CAGE-FREE!!', { shake: 0.9, rumble: 0.75, breakerSlot: benef?.slot ?? -1 });
    }
    mgr.fx.ring(b.x, b.z, 1.4, 12.5, 0xffe266, 0.52);
    mgr.pixel?.pulseWorldLight?.(b.x, 4.5, b.z, 0xffe266, 1.25);
  }
  st.gantryHitMap ||= new WeakMap();
  if (st.heroMesh) {
    st.heroMesh.visible = true;
    st.heroMesh.scale.y = st.broilerSurgeTimer > 0 ? 1.35 : pylonsLeft ? 1.0 : 0.45;
    if (!pylonsLeft && st.cd <= 0 && Math.floor(mgr.clock * 1.8) !== Math.floor((mgr.clock - dt) * 1.8)) {
      mgr.fx.ring(0, 0, 2.0, 10.5, 0xffb84d, 0.48);
    }
    if (gantryOn) {
      const surge = st.broilerSurgeTimer > 0;
      st.gantryAngle += dt * (surge ? 1.32 : 0.56);
      st.heroMesh.rotation.y = st.gantryAngle;
      const bx = Math.cos(st.gantryAngle);
      const bz = -Math.sin(st.gantryAngle);
      const gCd = surge ? 0.95 : 1.45;
      for (const f of roster) {
        if (!f?.isAlive || (surge && (isSk5 ? f === st._surgeActor : f === player))) continue;
        if ((mgr.clock || 0) - (st.gantryHitMap.get(f) ?? -99) < gCd) continue;
        const along = f.x * bx + f.z * bz;
        const perp = Math.abs(-f.x * bz + f.z * bx);
        if (Math.abs(along) < 32.0 && perp < 3.5 && (f.y || 0) < 3.8) {
          st.gantryHitMap.set(f, mgr.clock || 0);
          if (isFighterEvading(f)) {
            rewardHazardEvade(mgr, f, 'Broiler Gantry', clockTime);
            continue;
          }
          mgr.fx.spawnScar?.(f.x, f.z, st.gantryAngle, 4.4, 'scorch');
          mgr.fx.burst(f.x, 3.8, f.z, { count: 12, colors: [0xffa838, 0xffe478], speed: 15, size: 0.58, life: 0.44 });
          mgr.audio?.playMaterialDestruction?.('broiler_gantry', 0.72, f.x, f.z);
          mgr.camera?.addShake?.(0.65);
          const gDmg = isSk5 ? (surge ? 84 : 58) : (f === player ? 28 : surge ? 96 : 62);
          const sgn = along >= 0 ? 1 : -1;
          const kx = sgn * bz * 10;
          const kz = -sgn * bx * 10;
          f.receiveHit({ damage: gDmg, armorDamage: f === player && !isSk5 ? 14 : 44, balanceDamage: f === player && !isSk5 ? 12 : 28, knockX: kx, knockZ: kz, attackerX: 0, attackerZ: 0, clockTime });
          for (const m of minions) {
            if (m.isAlive && (!surge || m.owner !== (isSk5 ? st._surgeActor : player)) && Math.hypot(m.x - f.x, m.z - f.z) < 12.0) m.receiveHit({ damage: 65, knockX: kx, knockZ: kz });
          }
        }
      }
    }
  }
}

/** @param {any} mgr @param {any} st @param {number} dt @param {any[]} roster @param {any[]} minions @param {any} player @param {number} clockTime */
export function stepC6Railyard(mgr, st, dt, roster, minions, player, clockTime) {
  for (const swM of st.switchMeshes || []) swM.scale.y = (st.switchCd || 0) > 0 ? 0.55 : 1.0;
  if (st.trainRamCd > 0) st.trainRamCd = Math.max(0, st.trainRamCd - dt);
  stepC6TrainDerailFall(mgr, st, dt);
  if (!st.trainActive) {
    st.trainCd -= dt;
    if (!st.trainWarned && st.trainCd <= 3.0) {
      st.trainWarned = true;
      for (const wz of [42, 16, -10, -36]) mgr.fx.ring(0, wz, 1.4, 7.2, 0xff5a38, 1.25);
      mgr.pixel?.pulseWorldLight?.(0, 7.0, 20, 0xff5a38, 1.2);
      mgr.audio?.playTabsVoice?.(true);
      mgr.audio?.playRailHorn?.();
      mgr.onCallout?.('RAIL CROSSING ALERT (3.0s)!', 'Ark Shuttle Inbound on Center Track — Knock Bosses Onto Rails or Derail [F]!', '#ff9854');
    }
    if (st.trainCd <= 0) {
      st.trainActive = true;
      st.trainWarned = false;
      st.trainLanded = false;
      st.passHitBosses = 0;
      st.trainZ = 78;
      if (st.heroMesh) {
        st.heroMesh.rotation.set(0, 0, 0);
        st.heroMesh.visible = true;
      }
      mgr.onCallout?.('ARK SHUTTLE INBOUND!', 'Armored Seed-Train on Center Track — [F] or Slam to Derail!', '#72f5c0');
    }
  } else {
    st.trainZ -= 24.0 * dt;
    if (st.heroMesh) st.heroMesh.position.set(0, 0.15, st.trainZ);
    const derailActor = (mgr.city?.campaignMode === false ? roster : player ? [player] : []).find(
      (f) => f?.isAlive && f.phase === 'active' && Math.abs(f.x) < 12.0 && f.z > -58 && f.z >= st.trainZ - 8.5 && f.z <= st.trainZ + 29.0
    );
    if (derailActor) {
      triggerArkTrainDerail(mgr, derailActor, roster, clockTime);
    } else {
      for (const m of minions) {
        if (m.isAlive && Math.abs(m.x) < 6.0 && m.z > -58 && m.z >= st.trainZ - 6.8 && m.z <= st.trainZ + 27.5) {
          m.receiveHit({ damage: 95, knockX: (m.x >= 0 ? 1 : -1) * 14, knockZ: -10 });
        }
      }
      for (const f of roster) {
        if (!f?.isAlive) continue;
        const lastHit = st.trainHitMap?.get(f) ?? -99;
        if ((mgr.clock || 0) - lastHit < 1.1) continue;
        if (Math.abs(f.x) < 5.6 && f.z > -58 && f.z >= st.trainZ - 6.8 && f.z <= st.trainZ + 27.5) {
          st.trainHitMap?.set(f, mgr.clock || 0);
          if ((f.y || 0) >= 5.2 || isFighterEvading(f)) {
            rewardHazardEvade(mgr, f, 'Ark Shuttle', clockTime);
            continue;
          }
          const pushX = (f.x >= 0 ? 1 : -1) * 18;
          mgr.fx.ring(0, f.z, 2.0, 16.0, 0xffaa44, 0.52);
          mgr.fx.burst(0, 5.0, f.z, { count: 18, colors: [0xffc44d, 0xffffff, 0x72f5c0], speed: 22, size: 0.72, life: 0.52 });
          emitEnvImpactFx(mgr, 0, f.z, { hex: 0xffaa44, scar: 'skid', scarR: 6.0, pulse: 1.15, sw: 0.032, propR: 10.0, debR: 12.0 });
          mgr.audio?.playCollapse?.(0.82, 0, f.z);
          const isSk6 = mgr.city?.campaignMode === false;
          f.receiveHit({
            damage: isSk6 ? 96 : f === player ? 52 : 120,
            armorDamage: isSk6 ? 56 : f === player ? 24 : 72,
            balanceDamage: isSk6 ? 38 : f === player ? 22 : 44,
            knockX: pushX,
            knockZ: -12,
            attackerX: 0,
            attackerZ: st.trainZ,
            clockTime,
          });
          if (f !== player) {
            st.passHitBosses = (st.passHitBosses || 0) + 1;
            mgr.onCallout?.(st.passHitBosses >= 2 ? 'DOUBLE RAILWAY IMPACT!!' : 'RAILWAY IMPACT!!', `Armored Ark Shuttle Slammed ${f.spec.name} Off the Tracks!`, '#ffe066');
          }
        }
      }
      mgr.city?.crushStreetPropsAt?.(0, clamp(st.trainZ + 12.0, -58, 58), 7.2, null, 0, -1);
      mgr.city?.debris?.scatterAt?.(0, clamp(st.trainZ + 12.0, -58, 58), 0, -1, 8.5, 0.8);
      if (st.trainZ < -90) {
        st.trainActive = false;
        st.trainCd = 14.5;
        if (st.heroMesh) st.heroMesh.visible = false;
      }
    }
  }
  if (st.rationActive && st.auxMesh) {
    st.auxMesh.rotation.y += dt * 2.2;
    const claimers = mgr.city?.campaignMode === false ? roster : player ? [player] : [];
    for (const picker of claimers) {
      if (!picker?.isAlive || Math.hypot(picker.x - st.rationX, picker.z - st.rationZ) >= 9.5) continue;
      st.rationActive = false;
      st.auxMesh.visible = false;
      if (picker === player || mgr.city?.campaignMode === false) st.rationHealFlash = 1.6;
      picker.hp = Math.min(picker.spec.maxHp, picker.hp + 120);
      picker.boil = clamp(picker.boil + 25, 0, 100);
      mgr.fx.ring(picker.x, picker.z, 1.4, 12.0, 0x6effa6, 0.5);
      mgr.onCallout?.('ARK RATION CRATE!', `${picker.spec.name} Claimed Bio-Stock (+120 HP / +25 Boil)!`, '#6effa6');
      break;
    }
  }
}

/** @param {any} mgr @param {any} st @param {number} dt @param {any[]} roster @param {any[]} minions @param {any} player @param {number} clockTime @param {any} _vA @param {any} _vB @param {any} _vMid @param {any} _upY @param {any} _quat */
export function stepC7GreenArk(mgr, st, dt, roster, minions, player, clockTime, _vA, _vB, _vMid, _upY, _quat) {
  const isSk7 = mgr.city?.campaignMode === false;
  if (st.auxMesh2) st.auxMesh2.scale.setScalar((st.valveCd || 0) > 0 ? 0.75 : 1.0);
  for (const b of mgr.city.buildings) {
    if (b.kind !== 'nursery_pen' || st.freedPens.has(b)) continue;
    const bene7 = resolveSkirmishPenBeneficiary(mgr, b, roster, player);
    if (isCampBldDown(b) && bene7?.isAlive) {
      st.freedPens.add(b);
      bene7.boil = clamp(bene7.boil + 12 * TUNE.boilMul, 0, 100);
      bene7.hp = Math.min(bene7.spec.maxHp, bene7.hp + 60);
      for (const m of minions) {
        if (m.owner === bene7 && m.isAlive) {
          m.hp = m.spec.maxHp;
          /** @type {any} */ (m)._herdShieldTimer = 3.0;
        }
      }
      mgr.fx.ring(b.x, b.z, 1.4, 12.0, 0xffe266, 0.5);
      mgr.pixel?.pulseWorldLight?.(b.x, 4.5, b.z, 0xffe266, 1.2);
      if (isSk7) emitSetpieceBreakFx(mgr, b.x, b.z, 6.5, 'nursery_pen', 0xffe266, 'CAGE-FREE!!', { shake: 0.9, rumble: 0.75, breakerSlot: bene7?.slot ?? -1 });
      else mgr.audio?.playPipVocal?.('cheer');
      mgr.onCallout?.(`EXTERIOR PEN ${st.freedPens.size}/2 LIBERATED!`, 'Juveniles Rallied (+60 HP • +12 Boil)!', '#ffe266');
    }
  }
  const hydra = isSk7 ? null : roster.find((f) => f.spec.id === 'boba_basilisk' && f.isAlive);
  const pylons = mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'ark_umbilical_pylon');
  if (!st.lockdownFlashed && pylons.length > 0 && pylons.every((/** @type {any} */ p) => isCampBldDown(p))) {
    st.lockdownFlashed = true;
    mgr.fx.ring(0, -61.0, 3.0, 26.0, 0xff4a3a, 0.72);
    mgr.pixel?.pulseWorldLight?.(0, 12.0, -58.0, 0xff4a3a, 1.6);
  }
  for (let i = 0; i < st.beams.length; i++) {
    const bm = st.beams[i];
    const py = pylons[i];
    if ((!hydra && !isSk7) || !py || isCampBldDown(py)) { bm.visible = false; continue; }
    bm.visible = true;
    _vA.set(py.x, 19.5, py.z);
    if (hydra) _vB.set(hydra.x, 10.5 + (hydra.y || 0), hydra.z);
    else _vB.set(0, 3.0, -14.0);
    _vMid.addVectors(_vA, _vB).multiplyScalar(0.5);
    const len = Math.max(0.5, _vA.distanceTo(_vB));
    bm.position.copy(_vMid);
    _vMid.subVectors(_vB, _vA).normalize();
    _quat.setFromUnitVectors(_upY, _vMid);
    bm.quaternion.copy(_quat);
    const pulse = 0.85 + 0.25 * Math.sin(mgr.clock * 14 + i * 2.1);
    bm.scale.set(pulse, len, pulse);
  }
  const turrets = mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'proto_warframe_turret' && !isCampBldDown(b));
  if (st.turretWarnTimer > 0) {
    st.turretWarnTimer -= dt;
    if (st.turretWarnTimer <= 0) {
      const intactT = st.turretTarget && !isCampBldDown(st.turretTarget);
      st.turretTarget = null;
      if (intactT) {
        if (st.turretSrcX !== undefined) {
          for (let k = 1; k <= 5; k++) {
            const tk = k / 6;
            mgr.fx.burst(st.turretSrcX + (st.turretTx - st.turretSrcX) * tk, 8.5 * (1 - tk) + 2.2 * tk, st.turretSrcZ + (st.turretTz - st.turretSrcZ) * tk, {
              count: 3, colors: [0x5ef8ff, 0xffffff], speed: 8, size: 0.48, life: 0.28,
            });
          }
        }
        mgr.fx.ring(st.turretTx, st.turretTz, 1.0, 7.6, 0x5ef8ff, 0.45);
        mgr.fx.burst(st.turretTx, 2.5, st.turretTz, { count: 14, colors: [0x5ef8ff, 0xffffff, 0xd488ff], speed: 18, size: 0.58, life: 0.45 });
        emitEnvImpactFx(mgr, st.turretTx, st.turretTz, { hex: 0x5ef8ff, scar: 'frost_crater', scarR: 4.2, pulse: 0.58, sw: 0.022, dmgR: 6.5, dmgTier: 2, dmgAmt: 55, propR: 7.0 });
        mgr.audio?.playTeslaArc?.(0.75, st.turretTx, st.turretTz);
        for (const f of roster) {
          if (!f?.isAlive || Math.hypot(f.x - st.turretTx, f.z - st.turretTz) >= (f === hydra ? 8.4 : 6.4)) continue;
          if (isFighterEvading(f)) { rewardHazardEvade(mgr, f, 'Ark Turret Laser', clockTime); continue; }
          const isBossFriendly = !isSk7 && f === hydra;
          const dmgL = isSk7 ? 48 : isBossFriendly ? 112 : 28;
          f.receiveHit({ damage: dmgL, armorDamage: isBossFriendly ? 64 : 24, balanceDamage: isBossFriendly ? 42 : 18, knockX: 0, knockZ: isBossFriendly ? -10 : 6, attackerX: st.turretTx, attackerZ: st.turretTz, clockTime });
          if (isBossFriendly) {
            mgr.camera?.addShake?.(0.85);
            mgr.onCallout?.('FRIENDLY FIRE LASER!', 'Baited Ark Proto-Turret Scorched Taro Hydra!', '#6ef8ff');
          }
        }
      }
    }
  } else if ((isSk7 || hydra) && turrets.length > 0 && st.pulseTimer >= (3.8 + (4 - Math.min(4, turrets.length)) * 1.15)) {
    const alive7 = roster.filter((f) => f?.isAlive);
    const lTgt = isSk7 ? alive7[Math.floor(mgr.clock * 0.6) % Math.max(1, alive7.length)] : mgr.city?.hazardFoe || player;
    if (lTgt?.isAlive) {
      st.pulseTimer = 0;
      const t = turrets[Math.floor(mgr.clock) % turrets.length];
      st.turretTarget = t;
      st.turretWarnTimer = 1.25;
      st.turretSrcX = t.x;
      st.turretSrcZ = t.z;
      st.turretTx = lTgt.x;
      st.turretTz = lTgt.z;
      mgr.fx.ring(t.x, t.z, 1.2, 8.5, 0x5ef8ff, 0.5);
      mgr.fx.ring(lTgt.x, lTgt.z, 1.0, 6.2, 0x6ef4ff, 1.25);
      mgr.pixel?.pulseWorldLight?.(t.x, 8.5, t.z, 0x5ef8ff, 1.2);
    }
  }
  if (st.hatchBeacon) {
    const showHatch = mgr.city?.campaignMode !== false && !hydra && Boolean(player?.isAlive);
    st.hatchBeacon.visible = showHatch;
    if (showHatch) st.hatchBeacon.rotation.y += dt * 1.8;
  }
}

/** @param {number} hp @param {number} maxHp */
function hpTag(hp, maxHp) {
  const pct = Math.max(1, Math.round((hp / maxHp) * 100));
  return pct >= 99 ? '' : pct <= 35 ? ` CRACKING (${pct}%)!` : ` (${pct}%)`;
}

/**
 * Populate up to 2 nearby ready interactive setpiece world tags for `HudWorldOverlay`.
 * @param {any} mgr @param {any} player
 */
export function collectSetpiecePrompts(mgr, player) {
  const buf = mgr._promptBuf;
  buf.length = 0;
  if (!player || !player.isAlive) return buf;
  const aid = mgr.city.arenaId;
  /** @type {Array<{ wx:number, wy:number, wz:number, label:string, color:string, dist:number }>} */
  const cands = [];
  /** @param {number} wx @param {number} wy @param {number} wz @param {string} label @param {string} color @param {number} [maxD] @param {number} [actDist] */
  const add = (wx, wy, wz, label, color, maxD = 32, actDist = maxD) => {
    const d = Math.hypot(player.x - wx, player.z - wz);
    if (d <= maxD) {
      const display = d <= actDist ? label : label.replace(/^\[F[^\]]*\]\s*/, '◆ ');
      cands.push({ wx, wy, wz, label: display, color, dist: d });
    }
  };
  if (aid === 'downtown_bayfront') {
    let bestOb = null;
    let bestObD = 28;
    for (const o of mgr.obelisks) {
      if (o.broken) continue;
      const d = Math.hypot(player.x - o.x, player.z - o.z);
      if (d < bestObD) { bestObD = d; bestOb = o; }
    }
    if (bestOb) {
      const ht = hpTag(bestOb.hp, 130);
      if (bestOb.cd <= 0) add(bestOb.x, 18.5, bestOb.z, `[F / HIT] TESLA CHAIN-ARC${ht}`, '#7ef6ff', 28, 13.5);
      else add(bestOb.x, 18.5, bestOb.z, `⏳ RECHARGING ${Math.ceil(bestOb.cd)}s${ht}`, '#9ab0c8', 18, 0);
    }
    if (mgr.trainDerailedTimer <= 0) add(mgr.trainX, 18.2, -19.8, '[F / HIT] DERAIL MONORAIL', '#ffd866', 28, 16.0);
    if (mgr.reactorVentCd <= 0) {
      const oc = mgr.reactorOverchargeT > 0;
      add(0, 3.2, 0, oc ? '[F / SLAM] ⚡ OVERCHARGED PLASMA VENT' : '[F / SLAM] REACTOR PLASMA VENT', oc ? '#ffdc5e' : '#6ef4ff', 22, 9.5);
    } else add(0, 3.2, 0, `⏳ RECHARGING ${Math.ceil(mgr.reactorVentCd)}s`, '#9ab0c8', 18, 0);
  } else if (aid === 'harbor_pier') {
    if (!mgr.craneCollapsed && Math.abs(mgr.jibSpinVel) <= 1.25) {
      add(Math.sin(mgr.jibYaw) * 14.8, 15.0, Math.cos(mgr.jibYaw) * 14.8, `[F / HIT] WHIP 40T CRANE${hpTag(mgr.craneHp, 240)}`, '#ffc84d', 34, 14.5);
    }
    const cz = player.z < 0 ? -17.5 : 17.5;
    if (cz > 0 ? !mgr.tankerBroken : !mgr.freighterBroken) {
      const shTag = cz > 0 ? hpTag(mgr.tankerHp, 140) : hpTag(mgr.freighterHp, 190);
      if (mgr.shipCatapultCd <= 0) add(19.5, 5.5, cz, `[F / HIT] SHIP CARGO AVALANCHE${shTag}`, '#7ef0ff', 30, 12.5);
      else add(19.5, 5.5, cz, `⏳ RECHARGING ${Math.ceil(mgr.shipCatapultCd)}s${shTag}`, '#9ab0c8', 18, 0);
    }
  } else if (aid === 'eden_domes') {
    if (!mgr.treeCollapsed) {
      const tt = hpTag(mgr.treeHp, 240);
      if (mgr.treeDropCd <= 0) add(0, 17.5, 0, `[F / HIT] SHAKE NECTAR TREE${tt}`, '#8effa8', 32, 15.0);
      else add(0, 17.5, 0, `⏳ RECHARGING ${Math.ceil(mgr.treeDropCd)}s${tt}`, '#9ab0c8', 18, 0);
    }
    let bestSp = null;
    let bestSpD = 26;
    for (const s of mgr.sporePods) {
      if (s.broken) continue;
      const d = Math.hypot(player.x - s.x, player.z - s.z);
      if (d < bestSpD) { bestSpD = d; bestSp = s; }
    }
    if (bestSp) {
      if (bestSp.cd <= 0) add(bestSp.x, 7.2, bestSp.z, '[F / HIT] SPORE POLLEN BLAST', '#e09eff', 26, 11.5);
      else add(bestSp.x, 7.2, bestSp.z, `⏳ RECHARGING ${Math.ceil(bestSp.cd)}s`, '#9ab0c8', 18, 0);
    }
  } else if (aid === 'lantern_market') {
    if (!mgr.wokCollapsed) {
      const wt = hpTag(mgr.wokHp, 240);
      if (mgr.wokEruptCd <= 0) add(0, 18.5, 0, `[F / HIT] RING DRAGON WOK GONG${wt}`, '#ffd258', 34, 16.8);
      else add(0, 18.5, 0, `⏳ RECHARGING ${Math.ceil(mgr.wokEruptCd)}s${wt}`, '#9ab0c8', 18, 0);
    }
    let bestRk = null;
    let bestRkD = 25;
    for (const r of mgr.fireworkRacks) {
      const d = Math.hypot(player.x - r.x, player.z - r.z);
      if (d < bestRkD) { bestRkD = d; bestRk = r; }
    }
    if (bestRk) {
      if (bestRk.cd <= 0) add(bestRk.x, 6.4, bestRk.z, '[F / HIT] FIREWORK SALVO', '#ff8668', 25, 11.0);
      else add(bestRk.x, 6.4, bestRk.z, `⏳ RECHARGING ${Math.ceil(bestRk.cd)}s`, '#9ab0c8', 18, 0);
    }
  } else {
    collectCampaignSetpiecePrompts(mgr, player, add);
  }
  cands.sort((a, b) => a.dist - b.dist);
  for (let i = 0; i < Math.min(2, cands.length); i++) {
    const c = cands[i];
    buf.push({ wx: c.wx, wy: c.wy, wz: c.wz, label: c.label, color: c.color });
  }
  return buf;
}

/**
 * Append contextual `[F]` & `⏳ RECHARGING Xs` prompts for all 7 Campaign Arena Setpieces into `HudWorldOverlay`.
 * @param {any} mgr @param {any} player @param {(wx:number, wy:number, wz:number, label:string, color:string, maxD?:number, actDist?:number)=>void} add
 */
export function collectCampaignSetpiecePrompts(mgr, player, add) {
  const st = mgr.campSet;
  if (!st) return;
  const aid = st.arenaId;
  if (aid === 'atoll_proving_ground') {
    if (st.cd <= 0) add(0, 12.5, 0, '[F / HIT] RELAY EMP PULSE', '#7ef6ff', 28, 13.5);
    else add(0, 12.5, 0, `⏳ RECHARGING ${Math.ceil(st.cd)}s`, '#9ab0c8', 18, 0);
  } else if (aid === 'coastal_agro_port' && st.seawallOpen) {
    const vx = player.x < 0 ? -16.5 : 16.5;
    if (st.cd <= 0) add(vx, 5.2, 3.5, '[F / HIT] VENT CRYO-MANIFOLD', '#8ef8ff', 28, 13.0);
    else add(vx, 5.2, 3.5, `⏳ RECHARGING ${Math.ceil(st.cd)}s`, '#9ab0c8', 18, 0);
  } else if (aid === 'subterranean_hatchery') {
    if (st.cd <= 0) add(0, 5.5, 0, '[F / HIT] VENT BIO-SUMP STEAM', '#6effa4', 30, 14.0);
    else add(0, 5.5, 0, `⏳ RECHARGING ${Math.ceil(st.cd)}s`, '#9ab0c8', 18, 0);
  } else if (aid === 'dmz_strait_bridge' && Math.abs(player.z) < 58.0) {
    let nearC = null;
    let bestCD = Infinity;
    for (const x of st.cables) {
      if (x.snapped) continue;
      const d = Math.abs(player.x - x.x);
      if (d < 18 && d < bestCD) { bestCD = d; nearC = x; }
    }
    if (nearC && Math.abs(player.z) < 32.0) add(nearC.x, 16.0, clamp(player.z, -22, 22), '[F / HIT] SNAP BRIDGE CABLE', '#ffd258', 30, 13.5);
    let nearF = C4_FLARE_POSITIONS[0];
    let bestFD = Infinity;
    for (const fc of C4_FLARE_POSITIONS) {
      const fd = Math.hypot(player.x - fc[0], player.z - fc[1]);
      if (fd < bestFD) { bestFD = fd; nearF = fc; }
    }
    if ((st.flareCd || 0) <= 0) add(nearF[0], 4.5, nearF[1], '[F] CALL NAVAL BARRAGE', '#ff8866', 28, 12.5);
    else add(nearF[0], 4.5, nearF[1], `⏳ RECHARGING ${Math.ceil(st.flareCd)}s`, '#9ab0c8', 18, 0);
  } else if (aid === 'capital_processing_citadel') {
    const pylonsLeft = mgr.city.buildings.some((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
    if (!pylonsLeft || mgr.city?.campaignMode === false) {
      const lbl = pylonsLeft ? '[F] BROILER OVERDRIVE' : '[F] BROILER SURGE TRAP';
      if (st.cd <= 0 && st.broilerSurgeTimer <= 0) add(0, 5.5, 0, lbl, '#ffb84d', 28, 16.0);
      else if (st.cd > 0) add(0, 5.5, 0, `⏳ RECHARGING ${Math.ceil(st.cd)}s`, '#9ab0c8', 18, 0);
    }
  } else if (aid === 'wasteland_ark_railyard') {
    const inTrainBox = Math.abs(player.x) < 16.0 && player.z >= st.trainZ - 12.0 && player.z <= st.trainZ + 32.0;
    if (st.trainActive && st.trainZ > -58) add(0, 7.5, clamp(st.trainZ + 10.5, -45, 45), inTrainBox ? '[F / HIT] DERAIL ARK SHUTTLE' : 'ARK SHUTTLE ON RAILS', '#72f5c0', 34, inTrainBox ? 16.0 : 0);
    else if (!st.trainActive) add(player.x < 0 ? -12.5 : 12.5, 5.2, 0, getC6SwitchLabel(st), st.trainWarned ? '#ff9854' : !st.trainWarned && (st.switchCd || 0) <= 0 ? '#ffd866' : '#9ab0c8', 24, !st.trainWarned && (st.switchCd || 0) <= 0 ? 12.0 : 0);
    if (st.rationActive) add(st.rationX, 4.4, st.rationZ, '★ ARK RATION (+120 HP)', '#6effa6', 44, 44);
  } else if (aid === 'green_ark_blastgates') {
    if ((st.valveCd || 0) <= 0) add(0, 4.8, -14.0, '[F / HIT] SURGE GEOTHERMAL VALVE', '#7effea', 30, 13.0);
    else add(0, 4.8, -14.0, `⏳ RECHARGING ${Math.ceil(st.valveCd)}s`, '#9ab0c8', 18, 0);
    if (st.hatchBeacon?.visible && mgr.city?.campaignMode !== false) {
      add(38.0, 12.0, -61.0, '[F] WEDGE SHELL — HOLD BULKHEAD!', '#6effb0', 78, 18.0);
    }
  }
}
