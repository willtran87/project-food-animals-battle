// @ts-check
/**
 * Destructible Hero Centerpieces, Moored Ships, Floating Boats, Flora Traps & World HUD Prompts (`src/world/arena-setpieces-dmg.js`).
 */
import { clamp } from '../core/util.js';
import { TUNE } from '../core/tune.js';
import { isFighterEvading } from '../combat/tactics.js';
import {
  triggerLanternFireworkRack,
  triggerLanternWokGong,
} from './arena-setpieces-b.js';
import {
  collectCampaignSetpiecePrompts,
  rewardHazardEvade,
} from './campaign-setpieces-geo.js';
import {
  damageCampaignSetpieceAt,
  tryCampaignSetpieceInteract,
} from './campaign-setpieces.js';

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
    for (const ob of mgr.obelisks) {
      if (!ob.broken && ob.cd <= 0 && Math.hypot(actor.x - ob.x, actor.z - ob.z) < 13.5) {
        triggerDowntownTeslaChain(mgr, ob, actor, roster, clockTime);
        return true;
      }
    }
    if (mgr.trainDerailedTimer <= 0 && Math.abs(actor.z - -19.8) < 11.5 && Math.abs(actor.x - mgr.trainX) < 16.0) {
      triggerDowntownDerail(mgr, actor, roster, clockTime, -16.5);
      return true;
    }
    if (mgr.reactorVentCd <= 0 && Math.hypot(actor.x, actor.z) < 9.5) {
      triggerDowntownReactorVent(mgr, actor, roster, clockTime);
      return true;
    }
  } else if (aid === 'harbor_pier') {
    const boxX = Math.sin(mgr.jibYaw) * 14.8;
    const boxZ = Math.cos(mgr.jibYaw) * 14.8;
    if (!mgr.craneCollapsed && Math.abs(mgr.jibSpinVel) <= 1.25 && Math.hypot(actor.x - boxX, actor.z - boxZ) < 14.5) {
      launchHarborPendulum(mgr, actor, boxX, boxZ);
      return true;
    }
    if (mgr.shipCatapultCd <= 0 && Math.abs(actor.x - 19.5) < 11.0 && (Math.abs(actor.z - -17.5) < 11.0 || Math.abs(actor.z - 17.5) < 11.0)) {
      triggerHarborShipAvalanche(mgr, actor);
      return true;
    }
  } else if (aid === 'eden_domes') {
    if (!mgr.treeCollapsed && mgr.treeDropCd <= 0 && Math.hypot(actor.x, actor.z) < 15.0) {
      triggerEdenTreeDrop(mgr);
      return true;
    }
    for (const sp of mgr.sporePods) {
      if (!sp.broken && sp.cd <= 0 && Math.hypot(actor.x - sp.x, actor.z - sp.z) < 11.5) {
        triggerEdenSporePod(mgr, sp, actor, roster, minions, clockTime);
        return true;
      }
    }
  } else if (aid === 'lantern_market') {
    if (!mgr.wokCollapsed && mgr.wokEruptCd <= 0 && Math.hypot(actor.x, actor.z) < 16.8) {
      triggerLanternWokGong(mgr, actor, roster, clockTime, false);
      return true;
    }
    for (const rk of mgr.fireworkRacks) {
      if (rk.cd <= 0 && Math.hypot(actor.x - rk.x, actor.z - rk.z) < 11.0) {
        triggerLanternFireworkRack(mgr, rk, actor, roster);
        return true;
      }
    }
  } else {
    return tryCampaignSetpieceInteract(mgr, actor, roster, minions, clockTime);
  }
  return false;
}

/** @param {any} mgr @param {any} f @param {any[]} roster @param {number} clockTime @param {number} crashZ */
export function triggerDowntownDerail(mgr, f, roster, clockTime, crashZ) {
  mgr.trainDerailedTimer = 15.0;
  mgr.interactionsCount++;
  mgr.fx.spawnScar?.(mgr.trainX, crashZ, 0, 7.2, 'scorch');
  mgr.hazards.spawn('butter', mgr.trainX, crashZ, 5.8, 10.0, f ? f.slot : -1);
  mgr.fx.ring(mgr.trainX, crashZ, 2.2, 16.5, 0x56f4ff, 0.58);
  mgr.fx.burst(mgr.trainX, 10.5, crashZ, { count: 26, colors: [0x6ef4ff, 0xffd24c, 0xffffff], speed: 25, size: 0.82, life: 0.65 });
  mgr.camera?.addShake?.(1.35);
  mgr.camera?.addKick?.(0, 0, -0.9, 3.8);
  mgr.audio.playCollapse(0.95);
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
  for (const p of mgr.obelisks) p.cd = 9.0;
  mgr.reactorOverchargeT = 6.0;
  mgr.reactorVentCd = Math.max(0, mgr.reactorVentCd - 4.0);
  mgr.interactionsCount++;
  actor.boil = clamp(actor.boil + 30 * TUNE.boilMul, 0, 100);
  mgr.fx.ring(0, 0, 2.0, 15.5, 0x6ef4ff, 0.52);
  mgr.fx.ring(ob.x, ob.z, 1.4, 10.5, 0xffd24c, 0.45);
  for (const p of mgr.obelisks) mgr.fx.burst(p.x * 0.5, 6.5, p.z * 0.5, { count: 8, colors: [0x6ef4ff, 0xffd24c, 0xffffff], speed: 20, size: 0.65, life: 0.46 });
  mgr.camera?.addShake?.(0.95);
  mgr.audio.playTeslaArc(0.92);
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
  mgr.audio.playCollapse(0.85);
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
  mgr.camera?.addShake?.(1.1);
  if (isTanker) {
    mgr.hazards.spawn('frost', 20.0, 20.0, 8.5, 16.0, breaker ? breaker.slot : -1);
    mgr.hazards.spawn('frost', 20.0, 28.0, 7.5, 14.0, breaker ? breaker.slot : -1);
    mgr.pixel?.pulseWorldLight?.(22, 6, 24, 0x6ef4ff, 1.5);
    mgr.audio?.playMaterialDestruction?.('cryo_warehouse', 26, 24, 0.9);
    mgr.city?.ruinFx?.register?.(26.0, 24.0, 'cryo_warehouse', 6.5);
    return;
  }
  mgr.fx.ring(28.0, -26.0, 2.5, 22.0, 0xff9438, 0.58);
  mgr.pixel?.pulseWorldLight?.(26, 7, -26, 0xff9438, 1.55);
  mgr.audio?.playMaterialDestruction?.('container_stack', 26, -25, 0.92);
  mgr.city?.ruinFx?.register?.(27.0, -25.0, 'container_stack', 6.8);
  for (const v of mgr._lastRoster || []) {
    if (!v?.isAlive || v === breaker || Math.hypot(v.x - 28.0, v.z - -26.0) > 19.5) continue;
    if (isFighterEvading(v)) {
      rewardHazardEvade(mgr, v, 'Freighter Broadside', clockTime);
      continue;
    }
    v.receiveHit({ damage: 64, armorDamage: 38, balanceDamage: 26, knockX: -14, knockZ: 8, attackerX: 30, attackerZ: -26, clockTime });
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
      (/** @type {any} */ (mgr.audio))?.playFoghorn?.() ?? mgr.audio?.playRoar?.('sandwich_tortoise', 0.34);
    }
  }
  if (isWhipping && Math.random() < dt * 9.0) {
    mgr.city.damageArea(boxX, boxZ, 7.5, 1, 55);
  }
}

export { isFighterEvading, rewardHazardEvade };

/**
 * Populate up to 2 nearby ready interactive setpiece world tags for `HudWorldOverlay`.
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {import('../combat/fighter.js').TitanFighter} player
 */
export function collectSetpiecePrompts(mgr, player) {
  const buf = mgr._promptBuf;
  buf.length = 0;
  if (!player || !player.isAlive) return buf;
  const aid = mgr.city.arenaId;
  /** @param {number} wx @param {number} wy @param {number} wz @param {string} label @param {string} color @param {number} [maxD] @param {number} [actDist] */
  const add = (wx, wy, wz, label, color, maxD = 32, actDist = maxD) => {
    const d = Math.hypot(player.x - wx, player.z - wz);
    if (buf.length < 2 && d <= maxD) {
      const display = d <= actDist ? label : label.replace(/^\[F[^\]]*\]\s*/, '◆ ');
      buf.push({ wx, wy, wz, label: display, color });
    }
  };
  if (aid === 'downtown_bayfront') {
    const ob = mgr.obelisks.find((o) => !o.broken && o.cd <= 0 && Math.hypot(player.x - o.x, player.z - o.z) < 28);
    if (ob) add(ob.x, 18.5, ob.z, '[F / HIT] TESLA CHAIN-ARC', '#7ef6ff', 28, 13.5);
    if (mgr.trainDerailedTimer <= 0) add(mgr.trainX, 18.2, -19.8, '[F / HIT] DERAIL MONORAIL', '#ffd866', 28, 16.0);
    if (mgr.reactorVentCd <= 0) add(0, 3.2, 0, '[F / SLAM] REACTOR PLASMA VENT', '#6ef4ff', 22, 9.5);
  } else if (aid === 'harbor_pier') {
    if (!mgr.craneCollapsed && Math.abs(mgr.jibSpinVel) <= 1.25) {
      add(Math.sin(mgr.jibYaw) * 14.8, 15.0, Math.cos(mgr.jibYaw) * 14.8, '[F / HIT] WHIP 40T CRANE', '#ffc84d', 34, 14.5);
    }
    if (mgr.shipCatapultCd <= 0) add(19.5, 5.5, player.z < 0 ? -17.5 : 17.5, '[F / HIT] SHIP CARGO AVALANCHE', '#7ef0ff', 30, 12.5);
  } else if (aid === 'eden_domes') {
    if (!mgr.treeCollapsed && mgr.treeDropCd <= 0) add(0, 17.5, 0, '[F / HIT] SHAKE NECTAR TREE', '#8effa8', 32, 15.0);
    const sp = mgr.sporePods.find((s) => !s.broken && s.cd <= 0 && Math.hypot(player.x - s.x, player.z - s.z) < 26);
    if (sp) add(sp.x, 7.2, sp.z, '[F / HIT] SPORE POLLEN BLAST', '#e09eff', 26, 11.5);
  } else if (aid === 'lantern_market') {
    if (!mgr.wokCollapsed && mgr.wokEruptCd <= 0) add(0, 18.5, 0, '[F / HIT] RING DRAGON WOK GONG', '#ffd258', 34, 16.8);
    const rk = mgr.fireworkRacks.find((r) => r.cd <= 0 && Math.hypot(player.x - r.x, player.z - r.z) < 25);
    if (rk) add(rk.x, 6.4, rk.z, '[F / HIT] FIREWORK SALVO', '#ff8668', 25, 11.0);
  } else {
    collectCampaignSetpiecePrompts(mgr, player, add);
  }
  return buf;
}

/** @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr @param {import('../combat/fighter.js').TitanFighter} f @param {number} boxX @param {number} boxZ */
export function launchHarborPendulum(mgr, f, boxX, boxZ) {
  const tangSign = Math.cos(mgr.jibYaw) * Math.sin(f.yaw) - Math.sin(mgr.jibYaw) * Math.cos(f.yaw) >= 0 ? 1 : -1;
  mgr.jibSpinVel = tangSign * 3.9;
  mgr._pendSender = f;
  mgr.pendCooldown = 0;
  mgr.interactionsCount++;
  mgr.fx.ring(boxX, boxZ, 1.5, 10.5, 0xffb838, 0.42);
  mgr.audio.playCollapse(0.78);
  mgr.onCallout?.('40-TON WRECKING CRANE WHIPPED!', 'Suspended cryo-container sweeps 360° across the pier!', '#ffc44d');
}

/** @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr @param {import('../combat/fighter.js').TitanFighter} actor */
export function triggerHarborShipAvalanche(mgr, actor) {
  mgr.shipCatapultCd = 11.0;
  mgr.shipRockTimer = 1.0;
  mgr.interactionsCount++;
  mgr.audio.playCollapse(0.92);
  const southSide = actor.z > 2;
  mgr.fx.ring(22.0, southSide ? 18.0 : -18.0, 2.2, 16.0, southSide ? 0x7ef6ff : 0xffa83e, 0.55);
  mgr.onCallout?.(
    southSide ? 'TANKER CRYO-CARGO AVALANCHE!' : 'FREIGHTER CARGO AVALANCHE!',
    `${actor.spec.name} rocks the moored vessel — cargo rains onto the pier!`,
    southSide ? '#7ef6ff' : '#ffb84d'
  );
  for (let i = 0; i < mgr.tumblingCargo.length; i++) {
    const c = mgr.tumblingCargo[i];
    c.active = true;
    c.ownerSlot = actor.slot;
    c.age = 0;
    c.x = 31.0;
    c.y = 14.5 + i * 2.0;
    c.z = (southSide ? 25.0 : -25.0) + (southSide ? -i : i) * 9.5;
    c.vx = -17.5 - i * 2.2;
    c.vy = 7.5 + i * 1.5;
    c.vz = (i - 1) * 5.8;
    c.mesh.visible = true;
  }
}

/**
 * Reward centerpiece demolition with a dramatic shockwave blast that energizes the breaker and staggers nearby rivals!
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {number} x @param {number} z @param {number} hex
 */
/**
 * @param {any} mgr @param {number} x @param {number} z @param {number} hex @param {any} [breakerArg=null]
 */
function emitCenterpieceShockwave(mgr, x, z, hex, breakerArg = null) {
  mgr.fx.ring(x, z, 3.2, 26.5, hex, 0.72);
  mgr.fx.dustPlume(x, z, 14, 14.0);
  mgr.fx.spawnScar?.(x, z, 0, 9.2, 'crater');
  mgr.pixel?.pulseWorldLight?.(x, 12.0, z, hex, 1.8);
  const roster = mgr._lastRoster || [];
  let breaker = breakerArg;
  let bestD = Infinity;
  if (!breaker) {
    for (const f of roster) {
      if (!f?.isAlive) continue;
      const d = Math.hypot(f.x - x, f.z - z);
      const active = Math.hypot(f.vx || 0, f.vz || 0) >= 8.5 || f.phase === 'active' || f.phase === 'heave';
      if (active && d < 16.0 && d < bestD) {
        bestD = d;
        breaker = f;
      }
    }
  }
  for (const f of roster) {
    if (!f?.isAlive || f.phase === 'power_victim') continue;
    if (f === breaker) {
      f.boil = clamp(f.boil + 18 * TUNE.boilMul, 0, 100);
      continue;
    }
    const dx = f.x - x;
    const dz = f.z - z;
    const d = Math.hypot(dx, dz) || 1;
    if (d <= 22.0 + f.spec.radius) {
      f.receiveHit({
        damage: 82,
        armorDamage: 50,
        balanceDamage: 34,
        knockX: (dx / d) * 14,
        knockZ: (dz / d) * 14,
        attackerX: x,
        attackerZ: z,
        clockTime: mgr.clock || 0,
      });
    }
  }
  mgr.camera?.addShake?.(1.45);
  mgr.camera?.addKick?.(0, 0, -1.1, 4.4);
  for (const m of mgr._lastMinions || []) {
    if (m?.isAlive && m.owner !== breaker && Math.hypot(m.x - x, m.z - z) <= 22.0) {
      m.receiveHit({ damage: 85, knockX: 0, knockZ: 0 });
    }
  }
}

/**
 * Shatter a floating Sampan Boat or Giant Lily-Pad into 3D splinters & water spray!
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {{ mesh: import('three').Object3D, x:number, z:number, r:number, hp:number, broken:boolean }} fl
 * @param {number} dmg
 */
export function damageSetpieceFloater(mgr, fl, dmg) {
  if (fl.broken || fl.r <= 0) return false;
  fl.hp -= dmg;
  if (fl.hp > 0) return false;
  fl.broken = true;
  fl.mesh.visible = false;
  mgr.interactionsCount++;
  mgr.city.debris.spawnArchitecturalDebris('market_hall', fl.x, 1.0, fl.z, 3.0, 3.0, 0, 0, 5, 2);
  mgr.fx.ring(fl.x, fl.z, 1.2, 7.5, 0x7ee8ff, 0.42);
  mgr.fx.burst(fl.x, 1.2, fl.z, { count: 14, colors: [0xffbe3b, 0x7ee8ff, 0x5c3c28], speed: 16, size: 0.55, life: 0.48 });
  mgr.audio?.playMaterialDestruction?.('timber', fl.x, fl.z, 0.65);
  return true;
}

/**
 * Apply structural combat/beam/explosion damage to ALL hero centerpieces, moored ships, boats, flora traps & pylons!
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {number} x @param {number} z @param {number} radius @param {number} dmg @param {any} [breaker=null]
 */
export function damageSetpieceAt(mgr, x, z, radius, dmg, breaker = null) {
  let broke = 0;
  const aid = mgr.city.arenaId;
  const deb = mgr.city.debris;

  for (const fl of mgr.waterFloaters) {
    if (!fl.broken && fl.r > 0 && Math.hypot(fl.x - x, fl.z - z) <= radius + fl.r) {
      if (damageSetpieceFloater(mgr, fl, dmg)) broke++;
    }
  }

  if (aid === 'downtown_bayfront') {
    for (const ob of mgr.obelisks) {
      if (!ob.broken && Math.hypot(ob.x - x, ob.z - z) <= radius + 3.2) {
        ob.hp -= dmg;
        if (ob.hp <= 0) {
          ob.broken = true;
          broke++;
          mgr.interactionsCount++;
          deb.spawnArchitecturalDebris('power_substation', ob.x, 8.0, ob.z, 3.0, 3.0, 0, 0, 7, 4);
          mgr.fx.ring(ob.x, ob.z, 1.4, 11.0, 0x6ef4ff, 0.48);
          mgr.pixel?.pulseWorldLight?.(ob.x, 10.0, ob.z, 0x6ef4ff, 1.4);
          mgr.camera?.addShake?.(0.8);
          mgr.audio?.playMaterialDestruction?.('power_substation', ob.x, ob.z, 0.85);
          mgr.city?.ruinFx?.register?.(ob.x, ob.z, 'power_substation', 4.5);
          mgr.onCallout?.('TESLA PYLON DEMOLISHED!', '25m arc tower shatters in a shower of sparks & steel!', '#7ef6ff');
        }
      }
    }
  } else if (aid === 'harbor_pier') {
    if (!mgr.craneCollapsed && Math.hypot(x, z) <= radius + 6.0) {
      mgr.craneHp -= dmg;
      deb.spawnArchitecturalDebris('gantry_crane', 0, 9.0, 0, 3.5, 3.5, 0, 0, 3, 2);
      if (mgr.craneHp <= 0) {
        mgr.craneCollapsed = true;
        broke++;
        mgr.interactionsCount++;
        deb.spawnArchitecturalDebris('gantry_crane', 0, 16.0, 0, 9.0, 9.0, 0.5, 0.5, 14, 8);
        mgr.hazards.spawn('frost', Math.sin(mgr.jibYaw) * 12, Math.cos(mgr.jibYaw) * 12, 8.5, 14.0, -1);
        mgr.fx.ring(0, 0, 2.5, 20.0, 0xffa83e, 0.6);
        emitCenterpieceShockwave(mgr, 0, 0, 0xffa83e, breaker);
        mgr.audio?.playMaterialDestruction?.('gantry_crane', 0, 0, 1.0) ?? mgr.audio.playCollapse(1.0);
        mgr.city?.ruinFx?.register?.(0, 0, 'gantry_crane', 7.5);
        mgr.onCallout?.('42M HAMMERHEAD CRANE TOPPLED!', 'Colossal port crane buckles & crashes onto the quay!', '#ffc44d');
      }
    }
    if (!mgr.freighterBroken && Math.hypot(32.0 - x, -28.5 - z) <= radius + 14.0) {
      mgr.freighterHp -= dmg;
      deb.spawnArchitecturalDebris('container_stack', 26.0, 7.0, -24.0, 5.0, 5.0, -1, 0, 4, 2);
      if (mgr.freighterHp <= 0) {
        mgr.freighterBroken = true;
        broke++;
        mgr.interactionsCount++;
        deb.spawnArchitecturalDebris('container_stack', 27.0, 10.0, -25.0, 8.0, 10.0, -1, 0.2, 12, 6);
        onHarborShipBreach(mgr, false, mgr.clock || 0, breaker);
        mgr.onCallout?.('CARGO FREIGHTER BREACHED!', 'Broadside shockwave blasts across the north berth!', '#ffb84d');
      }
    }
    if (!mgr.tankerBroken && Math.hypot(31.0 - x, 27.5 - z) <= radius + 13.5) {
      mgr.tankerHp -= dmg;
      if (mgr.tankerHp <= 0) {
        mgr.tankerBroken = true;
        broke++;
        mgr.interactionsCount++;
        deb.spawnArchitecturalDebris('cryo_warehouse', 26.0, 8.0, 24.0, 7.0, 8.0, -1, -0.2, 10, 5);
        onHarborShipBreach(mgr, true, mgr.clock || 0, breaker);
        mgr.fx.ring(26.0, 24.0, 2.4, 18.0, 0x6ef4ff, 0.58);
        mgr.onCallout?.('CRYO-TANKER RUPTURED!', 'Twin permafrost spills freeze the southern quay!', '#7ef4ff');
      }
    }
  } else if (aid === 'eden_domes') {
    if (!mgr.treeCollapsed && Math.hypot(x, z) <= radius + 6.2) {
      mgr.treeHp -= dmg;
      deb.spawnArchitecturalDebris('geodesic_dome', 0, 8.0, 0, 3.5, 3.5, 0, 0, 3, 1);
      if (mgr.treeHp <= 0) {
        mgr.treeCollapsed = true;
        broke++;
        triggerEdenTreeDrop(mgr);
        deb.spawnArchitecturalDebris('geodesic_dome', 0, 18.0, 0, 10.0, 10.0, 0, 1, 14, 5);
        mgr.fx.ring(0, 0, 2.6, 21.0, 0x82ffc4, 0.62);
        emitCenterpieceShockwave(mgr, 0, 0, 0x82ffc4, breaker);
        mgr.audio?.playMaterialDestruction?.('world_tree', 0, 0, 1.0) ?? mgr.audio.playCollapse(1.0);
        mgr.city?.ruinFx?.register?.(0, 0, 'world_tree', 7.5);
        mgr.onCallout?.('PRIME-HARVEST WORLD-TREE FELLED!', '46m bioluminescent crown crashes down in a nectar shower!', '#8effa8');
      }
    }
    for (const pod of mgr.snapPods) {
      if (!pod.broken && Math.hypot(pod.x - x, pod.z - z) <= radius + 4.8) {
        pod.hp -= dmg;
        if (pod.hp <= 0) {
          pod.broken = true;
          pod.root.visible = false;
          broke++;
          mgr.interactionsCount++;
          deb.spawnArchitecturalDebris('nutrient_silo', pod.x, 3.0, pod.z, 3.5, 3.5, 0, 0, 6, 2);
          mgr.hazards.spawn('mint_acid', pod.x, pod.z, 6.8, 12.0, -1);
          mgr.audio?.playMaterialDestruction?.('bio_vat', pod.x, pod.z, 0.72);
          mgr.pixel?.pulseWorldLight?.(pod.x, 4.5, pod.z, 0xff82c4, 1.2);
          mgr.onCallout?.('CARNIVOROUS SNAP-POD SHATTERED!', 'Giant flytrap ripped apart into corrosive sap!', '#ff82c4');
        }
      }
    }
    for (const sp of mgr.sporePods) {
      if (!sp.broken && Math.hypot(sp.x - x, sp.z - z) <= radius + 3.8) {
        sp.hp -= dmg;
        if (sp.hp <= 0) {
          sp.broken = true;
          sp.cd = 14.0;
          sp.mesh.visible = false;
          broke++;
          deb.spawnArchitecturalDebris('geodesic_dome', sp.x, 3.0, sp.z, 2.8, 2.8, 0, 0, 5, 1);
          mgr.fx.ring(sp.x, sp.z, 1.4, 12.0, 0xc874ff, 0.5);
          mgr.audio?.playMaterialDestruction?.('bio_vat', sp.x, sp.z, 0.65);
          mgr.pixel?.pulseWorldLight?.(sp.x, 4.5, sp.z, 0xc874ff, 1.15);
        }
      }
    }
  } else if (aid === 'lantern_market') {
    if (!mgr.wokCollapsed && Math.hypot(x, z) <= radius + 8.2) {
      mgr.wokHp -= dmg;
      deb.spawnArchitecturalDebris('tea_vat_pavilion', 0, 8.0, 0, 4.0, 4.0, 0, 0, 3, 2);
      if (mgr.wokHp <= 0) {
        mgr.wokCollapsed = true;
        broke++;
        mgr.interactionsCount++;
        deb.spawnArchitecturalDebris('pagoda_tower', 0, 14.0, 0, 9.5, 9.5, 0.4, 0.4, 15, 7);
        mgr.hazards.spawn('butter', 0, 0, 11.5, 16.0, -1);
        mgr.hazards.spawn('tapioca', 6.4, -4.8, 7.2, 14.0, -1);
        mgr.fx.ring(0, 0, 3.0, 24.0, 0xffbe36, 0.62);
        emitCenterpieceShockwave(mgr, 0, 0, 0xffbe36, breaker);
        mgr.audio?.playMaterialDestruction?.('dragon_wok', 0, 0, 1.0) ?? mgr.audio.playCollapse(1.0);
        mgr.city?.ruinFx?.register?.(0, 0, 'dragon_wok', 8.0);
        mgr.onCallout?.('DRAGON-FURNACE WOK SHATTERED!', '33m Temple Gong & iron cauldron rupture into a golden broth flood!', '#ffd258');
      }
    }
    for (const rk of mgr.fireworkRacks) {
      if (rk.cd <= 0 && Math.hypot(rk.x - x, rk.z - z) <= radius + 3.2) {
        const roster = mgr._lastRoster || [];
        let actor = roster[0] || null;
        let bestD = Infinity;
        for (const f of roster) {
          if (!f?.isAlive) continue;
          const d = Math.hypot(f.x - rk.x, f.z - rk.z);
          if (d < bestD) {
            bestD = d;
            actor = f;
          }
        }
        broke++;
        deb.spawnArchitecturalDebris('market_hall', rk.x, 2.0, rk.z, 2.2, 2.2, 0, 0, 4, 1);
        if (actor) {
          triggerLanternFireworkRack(mgr, rk, actor, roster);
        } else {
          rk.cd = 14.0;
          rk.mesh.visible = false;
          mgr.fx.burst(rk.x, 2.8, rk.z, { count: 14, colors: [0xff4a3a, 0xffd84c, 0x56f4ff], speed: 19, size: 0.62, life: 0.5 });
        }
      }
    }
  } else {
    broke += damageCampaignSetpieceAt(mgr, x, z, radius, dmg);
  }
  return broke;
}

/** @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr */
export function triggerEdenTreeDrop(mgr) {
  mgr.treeDropCd = 9.5;
  mgr.treeShake = 1.0;
  mgr.interactionsCount++;
  mgr.onCallout?.('PRIME-HARVEST NECTAR DROP!', '3 Golden Nectar Melons shaken loose — grab for +110 HP & +30% Boil!', '#8effa8');
  mgr.fx.ring(0, 0, 2.2, 14.0, 0x7effa2, 0.52);
  mgr.camera?.addShake?.(0.65);
  mgr.pixel?.pulseWorldLight?.(0, 12.0, 0, 0x8effa8, 1.2);
  mgr.audio?.playMaterialDestruction?.('bio_vat', 0, 0, 0.72);
  for (let i = 0; i < mgr.nectarOrbs.length; i++) {
    const orb = mgr.nectarOrbs[i];
    const a = (i / 3) * Math.PI * 2 + mgr.clock;
    orb.active = true;
    orb.x = Math.cos(a) * 6.2;
    orb.y = 18.5;
    orb.z = Math.sin(a) * 6.2;
    orb.vx = Math.cos(a) * 5.2;
    orb.vy = 4.5;
    orb.vz = Math.sin(a) * 5.2;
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
  mgr.audio.playCollapse(0.7);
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
      v.receiveHit({
        damage: 52,
        armorDamage: 24,
        balanceDamage: 26,
        knockX: 0,
        knockZ: 0,
        attackerX: sp.x,
        attackerZ: sp.z,
        clockTime,
      });
    }
  }
  for (const m of minions) {
    if (m.isAlive && m.owner === actor && Math.hypot(m.x - sp.x, m.z - sp.z) < 18.0) {
      m.hp = Math.min(m.spec.maxHp, m.hp + 45);
    }
  }
}

/**
 * Centerpiece cylinder collision: deliberate head-on charges (`radDot > 0.72 && spd >= 11.2`),
 * knockback slams, dashes, or attacks topple the centerpiece; glancing walks slide cleanly around!
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {import('../combat/fighter.js').TitanFighter} f
 * @param {number} cx @param {number} cz @param {number} cr
 */
export function pushFighterOutOfCenterpiece(mgr, f, cx, cz, cr) {
  const dx = f.x - cx;
  const dz = f.z - cz;
  const d = Math.hypot(dx, dz) || 0.01;
  const minSep = f.spec.radius * 0.78 + cr;
  if (d >= minSep) return false;
  const spd = Math.hypot(f.vx || 0, f.vz || 0);
  const radDot = spd > 0.1 ? (-(dx / d) * (f.vx || 0) - (dz / d) * (f.vz || 0)) / spd : 0;
  if (
    (radDot > 0.72 && spd >= 11.2) ||
    Math.hypot(f.knockVx || 0, f.knockVz || 0) > 8.0 ||
    f.phase === 'heave'
  ) {
    mgr.damageAt(cx, cz, cr + 6.5, 290, f);
    return true;
  }
  f.x += (dx / d) * (minSep - d);
  f.z += (dz / d) * (minSep - d);
  return true;
}
