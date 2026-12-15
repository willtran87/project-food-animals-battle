// @ts-check
/** Centerpieces, Ships, Flora & Prompts (`src/world/arena-setpieces-dmg.js`). */
import { clamp } from '../core/util.js';
import { TUNE } from '../core/tune.js';
import { isFighterEvading } from '../combat/tactics.js';
import {
  triggerLanternFireworkRack,
  triggerLanternWokGong,
} from './arena-setpieces-b.js';
import { canEmitSetpieceBeamFx, emitEnvImpactFx, rewardHazardEvade } from './campaign-setpieces-geo.js';
export { collectSetpiecePrompts } from './campaign-setpieces-b.js';
import {
  damageCampaignSetpieceAt,
  tryCampaignSetpieceInteract,
} from './campaign-setpieces.js';
import { conductElectricHazard, stepCenterpieceDistress } from './destruction-fx.js';
import { emitCenterpieceShockwave, emitSetpieceBreakFx } from './ruin-fx.js';

/**
 * Explicit `[F]` contextual environmental activation when standing near a ready intact setpiece!
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {import('../combat/fighter.js').TitanFighter} actor
 * @param {import('../combat/fighter.js').TitanFighter[]} roster
 * @param {import('../combat/minions.js').MinionFighter[]} minions
 * @param {number} clockTime
 */
export function trySetpieceContextualInteract(mgr, actor, roster, minions, clockTime) {
  const aid = mgr.city.arenaId;
  if (aid === 'downtown_bayfront') {
    let bestOb = null;
    let bestObD = 13.5;
    for (const o of mgr.obelisks) {
      if (o.broken || o.cd > 0) continue;
      const d = Math.hypot(actor.x - o.x, actor.z - o.z);
      if (d < bestObD) { bestObD = d; bestOb = o; }
    }
    const dCore = Math.hypot(actor.x, actor.z);
    if (dCore < 9.5 && mgr.reactorVentCd <= 0 && (!bestOb || mgr.reactorOverchargeT > 0 || dCore < bestObD)) {
      triggerDowntownReactorVent(mgr, actor, roster, clockTime);
      return true;
    }
    if (bestOb) {
      triggerDowntownTeslaChain(mgr, bestOb, actor, roster, clockTime);
      return true;
    }
    if (mgr.trainDerailedTimer <= 0 && Math.hypot(actor.x - mgr.trainX, actor.z + 19.8) < 16.0) {
      triggerDowntownDerail(mgr, actor, roster, clockTime, -16.5);
      return true;
    }
  } else if (aid === 'harbor_pier') {
    const boxX = Math.sin(mgr.jibYaw) * 14.8;
    const boxZ = Math.cos(mgr.jibYaw) * 14.8;
    if (!mgr.craneCollapsed && Math.abs(mgr.jibSpinVel) <= 1.25 && Math.hypot(actor.x - boxX, actor.z - boxZ) < 14.5) {
      launchHarborPendulum(mgr, actor, boxX, boxZ);
      return true;
    }
    const cz = actor.z < 0 ? -17.5 : 17.5;
    const sideOk = cz > 0 ? !mgr.tankerBroken : !mgr.freighterBroken;
    if (sideOk && mgr.shipCatapultCd <= 0 && Math.hypot(actor.x - 19.5, actor.z - cz) < 12.5) {
      triggerHarborShipAvalanche(mgr, actor);
      return true;
    }
  } else if (aid === 'eden_domes') {
    if (!mgr.treeCollapsed && mgr.treeDropCd <= 0 && Math.hypot(actor.x, actor.z) < 15.0) {
      triggerEdenTreeDrop(mgr, actor);
      return true;
    }
    let bestSp = null;
    let bestSpD = 11.5;
    for (const sp of mgr.sporePods) {
      if (sp.broken || sp.cd > 0) continue;
      const d = Math.hypot(actor.x - sp.x, actor.z - sp.z);
      if (d < bestSpD) { bestSpD = d; bestSp = sp; }
    }
    if (bestSp) {
      triggerEdenSporePod(mgr, bestSp, actor, roster, minions, clockTime);
      return true;
    }
  } else if (aid === 'lantern_market') {
    if (!mgr.wokCollapsed && mgr.wokEruptCd <= 0 && Math.hypot(actor.x, actor.z) < 16.8) {
      triggerLanternWokGong(mgr, actor, roster, clockTime, false, minions);
      return true;
    }
    let bestRk = null;
    let bestRkD = 11.0;
    for (const rk of mgr.fireworkRacks) {
      if (rk.cd > 0) continue;
      const d = Math.hypot(actor.x - rk.x, actor.z - rk.z);
      if (d < bestRkD) { bestRkD = d; bestRk = rk; }
    }
    if (bestRk) {
      triggerLanternFireworkRack(mgr, bestRk, actor, roster);
      return true;
    }
  } else {
    return tryCampaignSetpieceInteract(mgr, actor, roster, minions, clockTime);
  }
  return false;
}

/** @param {any} mgr @param {any} f @param {any[]} roster @param {number} clockTime @param {number} crashZ */
export function triggerDowntownDerail(mgr, f, roster, clockTime, crashZ) {
  mgr.trainDerailedTimer = 15.0;
  mgr.trainDerailDur = 15.0;
  mgr.reactorOverchargeT = Math.max(mgr.reactorOverchargeT || 0, 5.0);
  mgr.interactionsCount++;
  mgr.fx.spawnScar?.(mgr.trainX, crashZ, 0, 7.2, 'scorch');
  mgr.hazards.spawn('tapioca', mgr.trainX, crashZ, 5.8, 10.0, f ? f.slot : -1);
  conductElectricHazard(mgr, mgr.trainX, crashZ, 22.0, 28, f, clockTime);
  mgr.fx.ring(mgr.trainX, crashZ, 2.2, 16.5, 0x56f4ff, 0.58);
  mgr.fx.burst(mgr.trainX, 10.5, crashZ, { count: 26, colors: [0x6ef4ff, 0xffd24c, 0xffffff], speed: 25, size: 0.82, life: 0.65 });
  mgr.camera?.addKick?.(0, 0, -0.9, 3.8);
  mgr.audio.playCollapse(0.95, mgr.trainX, crashZ);
  emitSetpieceBreakFx(mgr, mgr.trainX, crashZ, 8.5, 'skyrail_span', 0x56f4ff, 'DERAILED!!', { sw: 0.038, shake: 1.35, rumble: 1.15, breakerSlot: f?.slot ?? -1 });
  mgr.onCallout?.('BULLET MONORAIL DERAILED!', '4-car express train crashes off the sky-rail in an arc explosion!', '#6ef4ff');
  for (const v of roster) {
    if (!v.isAlive || v === f) continue;
    if (Math.hypot(v.x - mgr.trainX, v.z - crashZ) < 19.5) {
      if (isFighterEvading(v)) { rewardHazardEvade(mgr, v, 'Monorail Derailment', clockTime); continue; }
      v.receiveHit({ damage: 125, armorDamage: 82, balanceDamage: 32, knockX: 0, knockZ: 14, attackerX: mgr.trainX, attackerZ: crashZ - 4, clockTime });
    }
  }
}

/** @param {any} mgr @param {{x:number, z:number, idx:number, cd:number, hp:number, broken:boolean}} ob @param {any} actor @param {any[]} roster @param {number} clockTime */
export function triggerDowntownTeslaChain(mgr, ob, actor, roster, clockTime) {
  for (const p of mgr.obelisks) if (!p.broken) p.cd = 9.0;
  mgr.reactorOverchargeT = 6.0;
  mgr.reactorVentCd = Math.max(0, mgr.reactorVentCd - 4.0);
  mgr.interactionsCount++;
  actor.boil = clamp(actor.boil + 30 * TUNE.boilMul, 0, 100);
  mgr.fx.ring(0, 0, 2.0, 15.5, 0x6ef4ff, 0.52);
  mgr.fx.ring(ob.x, ob.z, 1.4, 10.5, 0xffd24c, 0.45);
  mgr.pixel?.pulseWorldLight?.(0, 8.0, 0, 0x6ef4ff, 1.65);
  for (const p of mgr.obelisks) if (!p.broken) mgr.fx.burst(p.x * 0.5, 6.5, p.z * 0.5, { count: 8, colors: [0x6ef4ff, 0xffd24c, 0xffffff], speed: 20, size: 0.65, life: 0.46 });
  mgr.camera?.addDestructionPulse?.(ob.x, ob.z, 0.95, 0.85, 1.3, 0.01);
  mgr.audio.playTeslaArc(0.92, ob.x, ob.z);
  conductElectricHazard(mgr, 0, 0, 22.0, 28, actor, clockTime);
  mgr.onCallout?.('TESLA REACTOR CHAIN-ARC!', `${actor.spec.name} siphons +30% Boil & overcharges the central rotunda!`, '#7ef6ff');
  for (const v of roster) {
    if (!v.isAlive || v === actor) continue;
    if (Math.hypot(v.x, v.z) < 16.5 + v.spec.radius) {
      if (isFighterEvading(v)) { rewardHazardEvade(mgr, v, 'Tesla Chain-Arc', clockTime); continue; }
      const d = Math.hypot(v.x, v.z) || 1;
      v.receiveHit({ damage: 102, armorDamage: 58, balanceDamage: 34, knockX: (v.x / d) * 12, knockZ: (v.z / d) * 12, attackerX: 0, attackerZ: 0, clockTime });
    }
  }
}

/** @param {any} mgr @param {any} actor @param {any[]} roster @param {number} clockTime */
export function triggerDowntownReactorVent(mgr, actor, roster, clockTime) {
  const oc = mgr.reactorOverchargeT > 0;
  mgr.reactorVentCd = 10.0;
  mgr.reactorOverchargeT = 0;
  mgr.interactionsCount++;
  mgr.fx.ring(0, 0, 1.8, oc ? 18.0 : 13.5, oc ? 0x8ef8ff : 0x56f4ff, 0.55);
  mgr.fx.burst(0, 2.5, 0, { count: 24, colors: [0x56f4ff, 0xffd24c, 0xffffff], speed: 26, size: 0.85, life: 0.65 });
  mgr.fx.spawnScar?.(0, 0, 0, oc ? 7.2 : 5.4, 'scorch');
  mgr.fx.dustPlume?.(0, 0, 10, 12.0);
  mgr.pixel?.pulseWorldLight?.(0, 8.0, 0, 0x6ef4ff, 1.65);
  mgr.pixel?.triggerShockwave?.(mgr._swPos?.set?.(0, 3.0, 0) || { x: 0, y: 3.0, z: 0 }, 0.032);
  mgr.camera?.addDestructionPulse?.(0, 0, 1.05, 0.95, 1.5, 0.011);
  mgr.audio?.playMaterialDestruction?.('power_substation', oc ? 1.0 : 0.85, 0, 0);
  mgr.audio.playCollapse(0.85, 0, 0);
  mgr.onCallout?.(oc ? 'REACTOR OVERCHARGE SURGE!' : 'FUSION REACTOR VENT SURGE!', 'Plasma-steam column erupts through the glass rotunda!', '#7ef6ff');
  for (const v of roster) {
    if (!v.isAlive || v === actor) continue;
    if (Math.hypot(v.x, v.z) < (oc ? 14.5 : 11.5) + v.spec.radius) {
      if (isFighterEvading(v)) { rewardHazardEvade(mgr, v, 'Reactor Vent', clockTime); continue; }
      const d = Math.hypot(v.x, v.z) || 1;
      v.receiveHit({ damage: oc ? 113 : 88, armorDamage: oc ? 60 : 45, balanceDamage: oc ? 36 : 26, knockX: (v.x / d) * 11, knockZ: (v.z / d) * 11, attackerX: 0, attackerZ: 0, clockTime });
    }
  }
}

/** @param {any} mgr @param {number} dt */
export function stepDowntownOvercharge(mgr, dt) {
  if ((mgr.reactorOverchargeT || 0) <= 0) return;
  mgr.reactorOverchargeT = Math.max(0, mgr.reactorOverchargeT - dt);
  if (Math.random() < dt * 7.5) {
    mgr.fx.burst((Math.random() - 0.5) * 6, 3.2, (Math.random() - 0.5) * 6, {
      count: 3, colors: [0x8ef8ff, 0xffffff, 0xffd24c], speed: 12, size: 0.45, life: 0.32,
    });
  }
}

/** @param {any} mgr @param {boolean} isTanker @param {number} clockTime @param {any} [breaker=null] */
export function onHarborShipBreach(mgr, isTanker, clockTime, breaker = null) {
  mgr.camera?.addKick?.(-0.8, 0, -0.6, 2.4);
  if (isTanker) {
    mgr.hazards.spawn('frost', 20.0, 26.0, 8.5, 16.0, breaker ? breaker.slot : -1);
    mgr.hazards.spawn('frost', 20.0, 34.0, 7.5, 14.0, breaker ? breaker.slot : -1);
    mgr.audio?.playMaterialDestruction?.('cryo_warehouse', 0.9, 31, 34.5);
    mgr.city?.ruinFx?.register?.(31.0, 34.5, 'cryo_warehouse', 6.5);
    emitSetpieceBreakFx(mgr, 31.0, 34.5, 6.0, 'cryo_warehouse', 0x6ef4ff, 'CRYO BREACH!!', { shake: 1.15, rumble: 1.1, breakerSlot: breaker?.slot ?? -1 });
    return;
  }
  mgr.fx.ring(31.0, -34.0, 2.5, 22.0, 0xff9438, 0.58);
  mgr.audio?.playMaterialDestruction?.('container_stack', 0.92, 32, -35);
  mgr.city?.ruinFx?.register?.(32.0, -35.0, 'container_stack', 6.8);
  emitSetpieceBreakFx(mgr, 31.0, -34.0, 6.5, 'container_stack', 0xff9438, 'BROADSIDE!!', { shake: 1.15, rumble: 1.1, breakerSlot: breaker?.slot ?? -1 });
  for (const v of mgr._lastRoster || []) {
    if (!v?.isAlive || v === breaker || Math.hypot(v.x - 31.0, v.z - -34.0) > 19.5) continue;
    if (isFighterEvading(v)) {
      rewardHazardEvade(mgr, v, 'Freighter Broadside', clockTime);
      continue;
    }
    v.receiveHit({ damage: 64, armorDamage: 38, balanceDamage: 26, knockX: -14, knockZ: 8, attackerX: 32, attackerZ: -35, clockTime });
  }
}

/** @param {any} mgr @param {number} dt @param {number} boxX @param {number} boxZ @param {boolean} isWhipping */
export function stepHarborFoghornAndCrane(mgr, dt, boxX, boxZ, isWhipping) {
  mgr.foghornTimer = (mgr.foghornTimer ?? 8.0) - dt;
  if (mgr.foghornTimer <= 0) {
    mgr.foghornTimer = 18.0;
    const lh = mgr.city.buildings.find((/** @type {any} */ b) => b.kind === 'harbor_lighthouse' && !b.destroyed);
    if (lh) {
      mgr.fx.ring(lh.x, lh.z, 2.0, 14.5, 0xffd24c, 0.72);
      mgr.fx.ring(22.0, 0, 2.5, 15.0, 0x8ef8ff, 0.65);
      mgr.hazards?.spawn?.('frost', 22.0, 0, 7.2, 5.0, -1);
      (/** @type {any} */ (mgr.audio))?.playFoghorn?.() ?? mgr.audio?.playRoar?.('sandwich_tortoise', 0.34);
      if (!mgr._foghornAnnounced) {
        mgr._foghornAnnounced = true;
        mgr.onCallout?.('LIGHTHOUSE CRYO-HORN!', 'Beacon vents cryo-tide across East Quay — smash the NW Lighthouse to trigger blackout!', '#8ef8ff');
      }
    }
  }
  if (!mgr.craneCollapsed) stepCenterpieceDistress(mgr, dt, mgr.craneHp ?? 240, 240, mgr.craneRoot, 'gantry_crane', 0xffa83e, 14.0);
  if (isWhipping && Math.random() < dt * 9.0) {
    mgr.city.damageArea(boxX, boxZ, 7.5, 2, 95, mgr._pendSender ? mgr._pendSender.slot : -1);
  }
}

export { isFighterEvading, rewardHazardEvade };

/** Step Harbor Lighthouse blackout & tumbling ship cargo physics.
 * @param {any} mgr @param {number} dt @param {any[]} roster @param {number} clockTime */
export function stepHarborCargoAndBlackout(mgr, dt, roster, clockTime) {
  if (!mgr._lighthouseDown) {
    const lh = mgr.city.buildings.find((/** @type {any} */ b) => b.kind === 'harbor_lighthouse');
    if (lh && lh.destroyed) {
      mgr._lighthouseDown = true;
      const brkSlot = typeof /** @type {any} */ (lh)._lastBreakerSlot === 'number' ? /** @type {any} */ (lh)._lastBreakerSlot : -1;
      const brk = roster.find((r) => r?.isAlive && r.slot === brkSlot) || null;
      if (brk) brk.boil = clamp((brk.boil || 0) + 25 * TUNE.boilMul, 0, 100);
      conductElectricHazard(mgr, -10, -24, 34.0, 32, brk, clockTime);
      emitSetpieceBreakFx(mgr, lh.x, lh.z, 9.0, 'harbor_lighthouse', 0x6ef4ff, 'PORT BLACKOUT!!', { shake: 1.25, rumble: 1.15, breakerSlot: brkSlot });
      mgr.onCallout?.('HARBOR LIGHTHOUSE FELLED!', 'Port Blackout arcs across the north quay & silences tidal surges (+25 Boil)!', '#6ef4ff');
    }
  }
  for (const c of mgr.tumblingCargo) {
    if (!c.active) continue;
    c.age += dt;
    c.vy -= 28 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.z += c.vz * dt;
    if (c.y < 1.6) { c.y = 1.6; c.vy = Math.abs(c.vy) * 0.44; c.vx *= 0.82; c.vz *= 0.82; }
    c.mesh.position.set(c.x, c.y, c.z);
    c.mesh.rotation.z += dt * 4.5;
    c.mesh.rotation.x += dt * 2.4;
    let hit = false;
    for (const v of roster) {
      if (!v.isAlive || v.slot === c.ownerSlot) continue;
      if (c.y < 13.5 && Math.hypot(v.x - c.x, v.z - c.z) < v.spec.radius + 3.4) {
        hit = true;
        if (isFighterEvading(v)) { rewardHazardEvade(mgr, v, 'Cargo Avalanche', clockTime); break; }
        v.receiveHit({ damage: 105, armorDamage: 72, balanceDamage: 30, knockX: -14, knockZ: (c.vz / 12) * 8, attackerX: c.x + 6, attackerZ: c.z, clockTime });
        break;
      }
    }
    if (hit || c.age > 2.6) {
      c.active = false;
      c.mesh.visible = false;
      mgr.city?.damageArea?.(c.x, c.z, 6.4, 2, c.isCryo ? 62 : 84, c.ownerSlot);
      mgr.audio?.playSlabSlam?.(2, c.x, c.z, 'container_stack');
      emitEnvImpactFx(mgr, c.x, c.z, { hex: c.isCryo ? 0x8ef8ff : 0xf2b632, scar: c.isCryo ? 'frost_crater' : 'crater', scarR: 5.0, dust: 8, debR: 8.5, pulse: 0.72, sw: 0.024 });
      if (c.isCryo) {
        mgr.hazards.spawn('frost', c.x, c.z, 5.6, 9.0, c.ownerSlot);
        for (const v of roster) if (v?.isAlive && v.slot !== c.ownerSlot && Math.hypot(v.x - c.x, v.z - c.z) < 7.5) v.cryoSlowTimer = Math.max(v.cryoSlowTimer || 0, 2.2);
      }
      mgr.fx.burst(c.x, 2.5, c.z, { count: 14, colors: c.isCryo ? [0x8ef8ff, 0xffffff, 0x4ec4e8] : [0xf2b632, 0xc43c34, 0x989ca6], speed: 18, size: 0.65, life: 0.48 });
    }
  }
}

export function launchHarborPendulum(mgr, f, boxX, boxZ) {
  const tangSign = Math.cos(mgr.jibYaw) * Math.sin(f.yaw) - Math.sin(mgr.jibYaw) * Math.cos(f.yaw) >= 0 ? 1 : -1;
  mgr.jibSpinVel = tangSign * 3.9;
  mgr._pendSender = f;
  mgr.pendCooldown = 0;
  mgr.interactionsCount++;
  mgr.fx.ring(boxX, boxZ, 1.5, 10.5, 0xffb838, 0.42);
  mgr.pixel?.pulseWorldLight?.(boxX, 8.0, boxZ, 0xffb838, 1.25);
  mgr.audio.playCollapse(0.78, boxX, boxZ);
  mgr.onCallout?.('40-TON WRECKING CRANE WHIPPED!', 'Suspended cryo-container sweeps 360° across the pier!', '#ffc44d');
}

export function triggerHarborShipAvalanche(mgr, actor) {
  mgr.shipCatapultCd = 11.0;
  mgr.shipRockTimer = 1.0;
  mgr.interactionsCount++;
  const southSide = actor.z > 2;
  const az = southSide ? 24.0 : -24.0;
  mgr.audio.playCollapse(0.92, 24.0, az);
  mgr.fx.ring(22.0, az, 2.2, 16.0, southSide ? 0x7ef6ff : 0xffa83e, 0.55);
  mgr.pixel?.pulseWorldLight?.(22.0, 8.0, az, southSide ? 0x7ef6ff : 0xffa83e, 1.45);
  mgr.onCallout?.(
    southSide ? 'TANKER CRYO-CARGO AVALANCHE!' : 'FREIGHTER CARGO AVALANCHE!',
    `${actor.spec.name} rocks the moored vessel — cargo rains onto the pier!`,
    southSide ? '#7ef6ff' : '#ffb84d'
  );
  for (let i = 0; i < mgr.tumblingCargo.length; i++) {
    const c = mgr.tumblingCargo[i];
    c.active = true;
    c.isCryo = southSide;
    c.ownerSlot = actor.slot;
    c.age = 0;
    c.x = 31.0;
    c.y = 14.5 + i * 2.0;
    c.z = (southSide ? 34.0 : -34.0) + (southSide ? -i : i) * 9.5;
    c.vx = -17.5 - i * 2.2;
    c.vy = 7.5 + i * 1.5;
    c.vz = (i - 1) * 5.8;
    c.mesh.visible = true;
  }
}

/**
 * Shatter a floating Sampan Boat or Giant Lily-Pad into 3D splinters & water spray!
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {{ mesh: import('three').Object3D, x:number, z:number, r:number, hp:number, broken:boolean }} fl
 * @param {number} dmg @param {any} [breaker=null]
 */
export function damageSetpieceFloater(mgr, fl, dmg, breaker = null) {
  if (fl.broken || fl.r <= 0) return false;
  fl.hp -= dmg;
  if (fl.hp > 0) {
    mgr.fx.burst(fl.x, 1.0, fl.z, { count: 4, colors: [0x7ee8ff, 0xffbe3b], speed: 9, size: 0.34, life: 0.3 });
    return false;
  }
  fl.broken = true;
  if (mgr.city?.arenaId === 'eden_domes') /** @type {any} */ (fl).regrowT = 16.0;
  fl.mesh.visible = false;
  mgr.interactionsCount++;
  mgr.city.debris.spawnArchitecturalDebris('market_hall', fl.x, 1.0, fl.z, 3.0, 3.0, 0, 0, 5, 2);
  mgr.fx.ring(fl.x, fl.z, 1.2, 7.5, 0x7ee8ff, 0.42);
  mgr.fx.burst(fl.x, 1.2, fl.z, { count: 14, colors: [0xffbe3b, 0x7ee8ff, 0x5c3c28], speed: 16, size: 0.55, life: 0.48 });
  mgr.audio?.playMaterialDestruction?.('timber', 0.65, fl.x, fl.z);
  mgr.audio?.playWaterSplash?.(0.45, fl.x, fl.z);
  if (mgr.city?.arenaId === 'lantern_market') {
    const cr = breaker || (mgr._lastRoster || []).find((/** @type {any} */ f) => f?.isAlive && Math.hypot(f.x - fl.x, f.z - fl.z) < 16);
    mgr.hazards?.spawn?.('tapioca', fl.x, fl.z, 5.2, 9.0, cr ? cr.slot : -1);
    if (cr?.isAlive) cr.boil = clamp((cr.boil || 0) + 10 * TUNE.boilMul, 0, 100);
  }
  return true;
}

/** @param {any} mgr @param {number} x @param {number} z @param {number} y @param {number} hex @param {string} kind */
function emitSetpieceHitFx(mgr, x, z, y, hex, kind) {
  mgr.fx.burst(x, y, z, { count: 6, colors: [hex, 0xffffff], speed: 12, size: 0.44, life: 0.34 });
  mgr.pixel?.pulseWorldLight?.(x, y, z, hex, 0.72);
  mgr.audio?.playMaterialDestruction?.(kind, 0.5, x, z);
}

/** @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr @param {number} x @param {number} z @param {number} radius @param {number} dmg @param {any} [breaker=null] @returns {{ hits: number, broke: number, matKind: string, hpFrac?: number }} */
export function damageSetpieceAt(mgr, x, z, radius, dmg, breaker = null) {
  let hits = 0;
  let broke = 0;
  let matKind = 'concrete';
  /** @type {number | undefined} */
  let hpFrac;
  const aid = mgr.city.arenaId;
  const deb = mgr.city.debris;
  const fxOk = canEmitSetpieceBeamFx(mgr, dmg);

  for (const fl of mgr.waterFloaters) {
    if (!fl.broken && fl.r > 0 && Math.hypot(fl.x - x, fl.z - z) <= radius + fl.r) {
      hits++;
      matKind = 'market_hall';
      if (damageSetpieceFloater(mgr, fl, dmg, breaker)) broke++;
    }
  }

  if (aid === 'downtown_bayfront') {
    for (const ob of mgr.obelisks) {
      if (!ob.broken && Math.hypot(ob.x - x, ob.z - z) <= radius + 3.2) {
        ob.hp -= dmg;
        hits++;
        matKind = 'power_substation';
        hpFrac = Math.max(0, ob.hp / 130);
        if (ob.hp <= 0) {
          ob.broken = true;
          broke++;
          mgr.interactionsCount++;
          mgr.fx.ring(ob.x, ob.z, 1.4, 11.0, 0x6ef4ff, 0.48);
          mgr.audio?.playMaterialDestruction?.('power_substation', 0.85, ob.x, ob.z);
          conductElectricHazard(mgr, ob.x, ob.z, 18.0, 26, breaker, mgr.clock || 0);
          emitSetpieceBreakFx(mgr, ob.x, ob.z, 8.0, 'power_substation', 0x6ef4ff, 'KA-ZAP!!', { debCount: 7, debSpeed: 4, breakerSlot: breaker?.slot ?? -1 });
          mgr.city?.ruinFx?.register?.(ob.x, ob.z, 'power_substation', 4.5);
          mgr.onCallout?.('TESLA PYLON DEMOLISHED!', '25m arc tower shatters in a shower of sparks & steel!', '#7ef6ff');
        } else if (fxOk) {
          emitSetpieceHitFx(mgr, ob.x, ob.z, 9.0, 0x6ef4ff, 'power_substation');
        }
      }
    }
  } else if (aid === 'harbor_pier') {
    if (!mgr.craneCollapsed && Math.hypot(x, z) <= radius + 6.0) {
      mgr.craneHp -= dmg;
      hits++;
      matKind = 'gantry_crane';
      hpFrac = Math.max(0, mgr.craneHp / 240);
      if (fxOk) deb.spawnArchitecturalDebris('gantry_crane', 0, 9.0, 0, 3.5, 3.5, 0, 0, 3, 2);
      if (mgr.craneHp <= 0) {
        mgr.craneCollapsed = true;
        /** @type {any} */ (mgr).craneFallYaw = breaker ? Math.atan2(-breaker.x, -breaker.z) : 0;
        /** @type {any} */ (mgr).craneBreakerSlot = breaker?.slot ?? -1;
        /** @type {any} */ (mgr).craneCrownLanded = false;
        for (const oc of mgr.city?.setpieceOccluders || []) if (oc.group === mgr.craneRoot) oc.h = 0;
        broke++;
        mgr.interactionsCount++;
        deb.spawnArchitecturalDebris('gantry_crane', 0, 16.0, 0, 9.0, 9.0, 0.5, 0.5, 14, 8);
        mgr.hazards.spawn('frost', Math.sin(mgr.jibYaw) * 12, Math.cos(mgr.jibYaw) * 12, 8.5, 14.0, breaker?.slot ?? -1);
        mgr.fx.ring(0, 0, 2.5, 20.0, 0xffa83e, 0.6);
        emitCenterpieceShockwave(mgr, 0, 0, 0xffa83e, breaker, 'gantry_crane');
        mgr.audio?.playObjectiveDemolished?.('gantry_crane', 0, 0);
        mgr.city?.ruinFx?.register?.(0, 0, 'gantry_crane', 7.5);
        mgr.onCallout?.('42M HAMMERHEAD CRANE TOPPLED!', 'Colossal port crane buckles & crashes onto the quay!', '#ffc44d');
      } else if (fxOk) {
        mgr.shipRockTimer = Math.max(mgr.shipRockTimer || 0, 0.35);
        emitSetpieceHitFx(mgr, 0, 0, 11.0, 0xffa83e, 'gantry_crane');
      }
    }
    const capR = Math.min(radius, 5.0) + 2.8;
    const southCap = z > 2;
    if (mgr.shipCatapultCd <= 0 && !(southCap ? mgr.tankerBroken : mgr.freighterBroken) && (Math.hypot(x - 19.5, z + 17.5) <= capR || Math.hypot(x - 19.5, z - 17.5) <= capR)) {
      const capActor = breaker || (mgr._lastRoster || []).find((/** @type {any} */ f) => f?.isAlive) || null;
      if (capActor) {
        hits++;
        broke++;
        matKind = 'gantry_crane';
        triggerHarborShipAvalanche(mgr, { ...capActor, z });
      }
    }
    if (!mgr.freighterBroken && Math.hypot(32.0 - x, -35.0 - z) <= radius + 16.0) {
      mgr.freighterHp -= dmg;
      hits++;
      matKind = 'container_stack';
      hpFrac = Math.max(0, mgr.freighterHp / 190);
      if (fxOk) deb.spawnArchitecturalDebris('container_stack', 32.0, 7.0, -35.0, 5.0, 5.0, -1, 0, 4, 2);
      if (mgr.freighterHp <= 0) {
        mgr.freighterBroken = true;
        for (const oc of mgr.city?.setpieceOccluders || []) if (oc.group === mgr.freighterMesh) oc.h = 0;
        broke++;
        mgr.interactionsCount++;
        deb.spawnArchitecturalDebris('container_stack', 32.0, 10.0, -35.0, 8.0, 10.0, -1, 0.2, 12, 6);
        onHarborShipBreach(mgr, false, mgr.clock || 0, breaker);
        mgr.onCallout?.('CARGO FREIGHTER BREACHED!', 'Broadside shockwave blasts across the north berth!', '#ffb84d');
      } else if (fxOk) {
        mgr.shipRockTimer = Math.max(mgr.shipRockTimer || 0, 0.55);
        emitSetpieceHitFx(mgr, 32.0, -35.0, 7.0, 0xffb84d, 'container_stack');
      }
    }
    if (!mgr.tankerBroken && Math.hypot(31.0 - x, 34.5 - z) <= radius + 16.0) {
      mgr.tankerHp -= dmg;
      hits++;
      matKind = 'cryo_warehouse';
      hpFrac = Math.max(0, mgr.tankerHp / 140);
      if (fxOk) deb.spawnArchitecturalDebris('cryo_warehouse', 31.0, 7.0, 34.5, 4.0, 4.0, -1, 0, 3, 2);
      if (mgr.tankerHp <= 0) {
        mgr.tankerBroken = true;
        for (const oc of mgr.city?.setpieceOccluders || []) if (oc.group === mgr.tankerMesh) oc.h = 0;
        broke++;
        mgr.interactionsCount++;
        deb.spawnArchitecturalDebris('cryo_warehouse', 31.0, 8.0, 34.5, 7.0, 8.0, -1, -0.2, 10, 5);
        onHarborShipBreach(mgr, true, mgr.clock || 0, breaker);
        mgr.fx.ring(31.0, 34.5, 2.4, 18.0, 0x6ef4ff, 0.58);
        mgr.onCallout?.('CRYO-TANKER RUPTURED!', 'Twin permafrost spills freeze the southern quay!', '#7ef4ff');
      } else if (fxOk) {
        mgr.shipRockTimer = Math.max(mgr.shipRockTimer || 0, 0.55);
        emitSetpieceHitFx(mgr, 31.0, 34.5, 7.0, 0x7ef4ff, 'cryo_warehouse');
      }
    }
  } else if (aid === 'eden_domes') {
    if (!mgr.treeCollapsed && Math.hypot(x, z) <= radius + 6.2) {
      mgr.treeHp -= dmg;
      hits++;
      matKind = 'world_tree';
      hpFrac = Math.max(0, mgr.treeHp / 240);
      if (fxOk) deb.spawnArchitecturalDebris('geodesic_dome', 0, 8.0, 0, 3.5, 3.5, 0, 0, 3, 1);
      if (mgr.treeHp <= 0) {
        mgr.treeCollapsed = true;
        /** @type {any} */ (mgr).treeFallYaw = breaker ? Math.atan2(-breaker.x, -breaker.z) : 0;
        /** @type {any} */ (mgr).treeBreakerSlot = breaker?.slot ?? -1;
        /** @type {any} */ (mgr).treeCrownLanded = false;
        for (const oc of mgr.city?.setpieceOccluders || []) if (oc.group === mgr.worldTree) oc.h = 0;
        broke++;
        triggerEdenTreeDrop(mgr, breaker);
        deb.spawnArchitecturalDebris('geodesic_dome', 0, 18.0, 0, 10.0, 10.0, 0, 1, 14, 5);
        mgr.fx.ring(0, 0, 2.6, 21.0, 0x82ffc4, 0.62);
        emitCenterpieceShockwave(mgr, 0, 0, 0x82ffc4, breaker, 'world_tree');
        mgr.audio?.playObjectiveDemolished?.('world_tree', 0, 0);
        mgr.city?.ruinFx?.register?.(0, 0, 'world_tree', 7.5);
        mgr.onCallout?.('PRIME-HARVEST WORLD-TREE FELLED!', '46m bioluminescent crown crashes down in a nectar shower!', '#8effa8');
      } else if (fxOk) {
        mgr.treeShake = Math.max(mgr.treeShake || 0, 0.55);
        emitSetpieceHitFx(mgr, 0, 0, 10.0, 0x82ffc4, 'geodesic_dome');
      }
    }
    for (const pod of mgr.snapPods) {
      if (!pod.broken && Math.hypot(pod.x - x, pod.z - z) <= radius + 4.8) {
        pod.hp -= dmg;
        hits++;
        matKind = 'bio_vat';
        if (pod.hp <= 0) {
          pod.broken = true;
          pod.root.visible = false;
          broke++;
          mgr.interactionsCount++;
          mgr.hazards.spawn('mint_acid', pod.x, pod.z, 6.8, 12.0, breaker?.slot ?? -1);
          mgr.fx.dustPlume?.(pod.x, pod.z, 6, 8.5);
          mgr.audio?.playMaterialDestruction?.('bio_vat', 0.72, pod.x, pod.z);
          emitSetpieceBreakFx(mgr, pod.x, pod.z, 3.5, 'nutrient_silo', 0xff82c4, 'SNAP-SHATTER!!', { debCount: 6, debSpeed: 2, breakerSlot: breaker?.slot ?? -1 });
          mgr.onCallout?.('CARNIVOROUS SNAP-POD SHATTERED!', 'Giant flytrap ripped apart into corrosive sap!', '#ff82c4');
        } else if (fxOk) {
          emitSetpieceHitFx(mgr, pod.x, pod.z, 3.5, 0xff82c4, 'bio_vat');
        }
      }
    }
    for (const sp of mgr.sporePods) {
      if (!sp.broken && Math.hypot(sp.x - x, sp.z - z) <= radius + 3.8) {
        sp.hp -= dmg;
        hits++;
        matKind = 'bio_vat';
        if (sp.hp <= 0) {
          sp.broken = true;
          sp.cd = 14.0;
          sp.mesh.visible = false;
          broke++;
          mgr.hazards.spawn('mint_acid', sp.x, sp.z, 6.2, 10.0, breaker ? breaker.slot : -1);
          mgr.fx.ring(sp.x, sp.z, 1.6, 14.5, 0xc874ff, 0.55);
          mgr.fx.dustPlume?.(sp.x, sp.z, 5, 7.5);
          mgr.audio?.playMaterialDestruction?.('bio_vat', 0.65, sp.x, sp.z);
          emitSetpieceBreakFx(mgr, sp.x, sp.z, 3.5, 'geodesic_dome', 0xc874ff, 'SPORE-BURST!!', { debCount: 5, debSpeed: 1, breakerSlot: breaker?.slot ?? -1 });
          for (const v of mgr._lastRoster || []) {
            if (!v?.isAlive || v === breaker || Math.hypot(v.x - sp.x, v.z - sp.z) > 13.5 + v.spec.radius) continue;
            v.cryoSlowTimer = Math.max(v.cryoSlowTimer || 0, 2.2);
            v.receiveHit?.({ damage: 44, armorDamage: 20, balanceDamage: 22, knockX: (v.x - sp.x) * 0.5, knockZ: (v.z - sp.z) * 0.5, attackerX: sp.x, attackerZ: sp.z, clockTime: mgr.clock || 0 });
          }
        } else if (fxOk) {
          emitSetpieceHitFx(mgr, sp.x, sp.z, 3.5, 0xc874ff, 'bio_vat');
        }
      }
    }
  } else if (aid === 'lantern_market') {
    if (!mgr.wokCollapsed && Math.hypot(x, z) <= radius + 8.2) {
      mgr.wokHp -= dmg;
      hits++;
      matKind = 'dragon_wok';
      hpFrac = Math.max(0, mgr.wokHp / 240);
      if (fxOk) deb.spawnArchitecturalDebris('tea_vat_pavilion', 0, 8.0, 0, 4.0, 4.0, 0, 0, 3, 2);
      if (mgr.wokHp <= 0) {
        mgr.wokCollapsed = true;
        /** @type {any} */ (mgr).wokLanded = false;
        for (const oc of mgr.city?.setpieceOccluders || []) if (oc.group === mgr.dragonWok) oc.h = 0;
        broke++;
        mgr.interactionsCount++;
        deb.spawnArchitecturalDebris('pagoda_tower', 0, 14.0, 0, 9.5, 9.5, 0.4, 0.4, 15, 7);
        mgr.hazards.spawn('butter', 0, 0, 11.5, 16.0, breaker?.slot ?? -1);
        mgr.hazards.spawn('tapioca', 6.4, -4.8, 7.2, 14.0, breaker?.slot ?? -1);
        mgr.fx.ring(0, 0, 3.0, 24.0, 0xffbe36, 0.62);
        emitCenterpieceShockwave(mgr, 0, 0, 0xffbe36, breaker, 'dragon_wok');
        mgr.audio?.playObjectiveDemolished?.('dragon_wok', 0, 0);
        mgr.city?.ruinFx?.register?.(0, 0, 'dragon_wok', 8.0);
        mgr.onCallout?.('DRAGON-FURNACE WOK SHATTERED!', '33m Temple Gong & iron cauldron rupture into a golden broth flood!', '#ffd258');
      } else if (fxOk) {
        mgr.wokRingShake = Math.max(mgr.wokRingShake || 0, 0.6);
        emitSetpieceHitFx(mgr, 0, 0, 11.0, 0xffbe36, 'dragon_wok');
      }
    }
    for (const rk of mgr.fireworkRacks) {
      if (rk.cd <= 0 && Math.hypot(rk.x - x, rk.z - z) <= radius + 3.2) {
        const roster = mgr._lastRoster || [];
        let nearestLiving = roster[0] || null;
        let bestD = Infinity;
        for (const f of roster) {
          if (!f?.isAlive) continue;
          const d = Math.hypot(f.x - rk.x, f.z - rk.z);
          if (d < bestD) {
            bestD = d;
            nearestLiving = f;
          }
        }
        const actor = breaker || nearestLiving;
        hits++;
        broke++;
        matKind = 'market_hall';
        deb.spawnArchitecturalDebris('market_hall', rk.x, 2.0, rk.z, 2.2, 2.2, 0, 0, 4, 1);
        if (actor) {
          triggerLanternFireworkRack(mgr, rk, actor, roster);
        } else {
          rk.cd = 14.0;
          rk.mesh.scale.set(1, 0.55, 1);
          mgr.fx.burst(rk.x, 2.8, rk.z, { count: 14, colors: [0xff4a3a, 0xffd84c, 0x56f4ff], speed: 19, size: 0.62, life: 0.5 });
        }
      }
    }
  } else {
    const campRes = damageCampaignSetpieceAt(mgr, x, z, radius, dmg, breaker);
    if (typeof campRes === 'number') {
      broke += campRes;
      hits += campRes;
    } else if (campRes && campRes.hits > 0) {
      broke += campRes.broke;
      hits += campRes.hits;
      matKind = campRes.matKind;
      if (campRes.hpFrac !== undefined) hpFrac = campRes.hpFrac;
    }
  }
  return { hits, broke, matKind, hpFrac };
}

/** @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr @param {any} [actor=null] */
export function triggerEdenTreeDrop(mgr, actor = null) {
  mgr.treeDropCd = 9.5;
  mgr.treeShake = 1.0;
  mgr.interactionsCount++;
  if (actor?.isAlive) actor.boil = clamp((actor.boil || 0) + 8 * TUNE.boilMul, 0, 100);
  mgr.onCallout?.('PRIME-HARVEST NECTAR DROP!', '3 Golden Nectar Melons shaken loose — grab for +110 HP & +30% Boil!', '#8effa8');
  mgr.fx.ring(0, 0, 2.2, 14.0, 0x7effa2, 0.52);
  mgr.camera?.addShake?.(0.65);
  mgr.pixel?.pulseWorldLight?.(0, 12.0, 0, 0x8effa8, 1.2);
  mgr.audio?.playMaterialDestruction?.('bio_vat', 0.72, 0, 0);
  for (let i = 0; i < mgr.nectarOrbs.length; i++) {
    const orb = mgr.nectarOrbs[i];
    const a = i === 0 && actor ? Math.atan2(actor.z, actor.x) : (i / 3) * Math.PI * 2 + mgr.clock;
    const spd = i === 0 && actor ? 3.2 : 5.2;
    orb.active = true;
    orb.x = Math.cos(a) * 6.2;
    orb.y = 18.5;
    orb.z = Math.sin(a) * 6.2;
    orb.vx = Math.cos(a) * spd;
    orb.vy = 4.5;
    orb.vz = Math.sin(a) * spd;
    orb.mesh.visible = true;
  }
}

/**
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {{x:number, z:number, mesh:any, cd:number}} sp
 * @param {import('../combat/fighter.js').TitanFighter} actor
 * @param {import('../combat/fighter.js').TitanFighter[]} roster
 * @param {import('../combat/minions.js').MinionFighter[]} minions
 * @param {number} clockTime
 */
export function triggerEdenSporePod(mgr, sp, actor, roster, minions, clockTime) {
  sp.cd = 10.0;
  mgr.interactionsCount++;
  mgr.audio?.playMaterialDestruction?.('bio_vat', 0.85, sp.x, sp.z);
  mgr.fx.spawnScar?.(sp.x, sp.z, 0, 6.2, 'acid_burn');
  mgr.pixel?.pulseWorldLight?.(sp.x, 5.5, sp.z, 0xc874ff, 1.35);
  mgr.camera?.addDestructionPulse?.(sp.x, sp.z, 0.85, 0.72, 1.1, 0.008);
  mgr.hazards.spawn('mint_acid', sp.x, sp.z, 6.2, 10.0, actor ? actor.slot : -1);
  mgr.fx.ring(sp.x, sp.z, 1.6, 14.5, 0xc874ff, 0.55);
  mgr.fx.burst(sp.x, 4.5, sp.z, { count: 22, colors: [0xc874ff, 0x82ffc4, 0xffe25a], speed: 20, size: 0.78, life: 0.62 });
  mgr.onCallout?.('SPORE-BLOSSOM ERUPTION!', `${actor.spec.name} blasts a drowsy bioluminescent pollen cloud!`, '#d68eff');
  for (const v of roster) {
    if (!v.isAlive || v === actor) continue;
    if (Math.hypot(v.x - sp.x, v.z - sp.z) < 14.5 + v.spec.radius) {
      if (isFighterEvading(v)) {
        rewardHazardEvade(mgr, v, 'Spore Pollen Blast', clockTime);
        continue;
      }
      v.cryoSlowTimer = Math.max(v.cryoSlowTimer || 0, 2.8);
      v.stamina = Math.max(0, v.stamina - 30);
      v.receiveHit({ damage: 52, armorDamage: 24, balanceDamage: 26, knockX: 0, knockZ: 0, attackerX: sp.x, attackerZ: sp.z, clockTime });
    }
  }
  for (const m of minions) {
    if (m.isAlive && m.owner === actor && Math.hypot(m.x - sp.x, m.z - sp.z) < 18.0) {
      m.hp = Math.min(m.spec.maxHp, m.hp + 45);
    }
  }
}

/** Centerpiece cylinder pushout: charges/slams/heaves break through destructible cores.
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {import('../combat/fighter.js').TitanFighter} f
 * @param {number} cx @param {number} cz @param {number} cr */
export function pushFighterOutOfCenterpiece(mgr, f, cx, cz, cr) {
  const dx = f.x - cx;
  const dz = f.z - cz;
  const d = Math.hypot(dx, dz) || 0.01;
  const minSep = f.spec.radius * 0.78 + cr;
  if (d >= minSep) return false;
  const spd = Math.hypot(f.vx || 0, f.vz || 0);
  const radDot = spd > 0.1 ? (-(dx / d) * (f.vx || 0) - (dz / d) * (f.vz || 0)) / spd : 0;
  if ((radDot > 0.72 && spd >= 11.2) || Math.hypot(f.knockVx || 0, f.knockVz || 0) > 8.0 || f.phase === 'heave') {
    const spRes = mgr.damageAt(cx, cz, cr + 6.5, 290, f);
    if (spRes?.broke > 0) return true;
  }
  f.x += (dx / d) * (minSep - d);
  f.z += (dz / d) * (minSep - d);
  return true;
}
