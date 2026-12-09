// @ts-check
/**
 * Destructible Hero Centerpieces, Moored Ships, Floating Boats, Flora Traps & World HUD Prompts (`src/world/arena-setpieces-dmg.js`).
 */
import {
  triggerEdenSporePod,
  triggerEdenTreeDrop,
  triggerLanternFireworkRack,
  triggerLanternWokGong,
} from './arena-setpieces-b.js';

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
        mgr._triggerDowntownTeslaChain(ob, actor, roster, clockTime);
        return true;
      }
    }
    if (mgr.trainDerailedTimer <= 0 && Math.abs(actor.z - -19.8) < 11.5 && Math.abs(actor.x - mgr.trainX) < 16.0) {
      mgr._triggerDowntownDerail(actor, roster, clockTime, -16.5);
      return true;
    }
    if (mgr.reactorVentCd <= 0 && Math.hypot(actor.x, actor.z) < 9.5) {
      mgr._triggerDowntownReactorVent(actor, roster, clockTime);
      return true;
    }
  } else if (aid === 'harbor_pier') {
    const boxX = Math.sin(mgr.jibYaw) * 14.8;
    const boxZ = Math.cos(mgr.jibYaw) * 14.8;
    if (!mgr.craneCollapsed && Math.abs(mgr.jibSpinVel) <= 1.25 && Math.hypot(actor.x - boxX, actor.z - boxZ) < 14.5) {
      mgr._launchHarborPendulum(actor, boxX, boxZ);
      return true;
    }
    if (mgr.shipCatapultCd <= 0 && Math.abs(actor.x - 19.5) < 11.0 && (Math.abs(actor.z - -17.5) < 11.0 || Math.abs(actor.z - 17.5) < 11.0)) {
      mgr._triggerHarborShipAvalanche(actor);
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
  }
  return false;
}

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
  /** @param {number} wx @param {number} wy @param {number} wz @param {string} label @param {string} color @param {number} maxD */
  const add = (wx, wy, wz, label, color, maxD = 32) => {
    if (buf.length < 2 && Math.hypot(player.x - wx, player.z - wz) <= maxD) buf.push({ wx, wy, wz, label, color });
  };
  if (aid === 'downtown_bayfront') {
    const ob = mgr.obelisks.find((o) => !o.broken && o.cd <= 0 && Math.hypot(player.x - o.x, player.z - o.z) < 28);
    if (ob) add(ob.x, 18.5, ob.z, '[F / HIT] TESLA CHAIN-ARC', '#7ef6ff', 28);
    if (mgr.trainDerailedTimer <= 0) add(mgr.trainX, 18.2, -19.8, '[F / HIT] DERAIL MONORAIL', '#ffd866', 28);
    if (mgr.reactorVentCd <= 0) add(0, 3.2, 0, '[F / SLAM] REACTOR PLASMA VENT', '#6ef4ff', 22);
  } else if (aid === 'harbor_pier') {
    if (!mgr.craneCollapsed && Math.abs(mgr.jibSpinVel) <= 1.25) {
      add(Math.sin(mgr.jibYaw) * 14.8, 15.0, Math.cos(mgr.jibYaw) * 14.8, '[F / HIT] WHIP 40T CRANE', '#ffc84d', 34);
    }
    if (mgr.shipCatapultCd <= 0) add(19.5, 5.5, player.z < 0 ? -17.5 : 17.5, '[F / HIT] SHIP CARGO AVALANCHE', '#7ef0ff', 30);
  } else if (aid === 'eden_domes') {
    if (!mgr.treeCollapsed && mgr.treeDropCd <= 0) add(0, 17.5, 0, '[F / HIT] SHAKE NECTAR TREE', '#8effa8', 32);
    const sp = mgr.sporePods.find((s) => !s.broken && s.cd <= 0 && Math.hypot(player.x - s.x, player.z - s.z) < 26);
    if (sp) add(sp.x, 7.2, sp.z, '[F / HIT] SPORE POLLEN BLAST', '#e09eff', 26);
  } else if (aid === 'lantern_market') {
    if (!mgr.wokCollapsed && mgr.wokEruptCd <= 0) add(0, 18.5, 0, '[F / HIT] RING DRAGON WOK GONG', '#ffd258', 34);
    const rk = mgr.fireworkRacks.find((r) => r.cd <= 0 && Math.hypot(player.x - r.x, player.z - r.z) < 25);
    if (rk) add(rk.x, 6.4, rk.z, '[F / HIT] FIREWORK SALVO', '#ff8668', 25);
  }
  return buf;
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
  return true;
}

/**
 * Apply structural combat/beam/explosion damage to ALL hero centerpieces, moored ships, boats, flora traps & pylons!
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {number} x @param {number} z @param {number} radius @param {number} dmg
 */
export function damageSetpieceAt(mgr, x, z, radius, dmg) {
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
        mgr.audio.playCollapse(1.0);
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
        mgr.fx.ring(28.0, -26.0, 2.2, 16.0, 0xff9438, 0.55);
        mgr.onCallout?.('CARGO FREIGHTER BREACHED!', '86m container vessel hull & cargo deck smashed open!', '#ffb84d');
      }
    }
    if (!mgr.tankerBroken && Math.hypot(31.0 - x, 27.5 - z) <= radius + 13.5) {
      mgr.tankerHp -= dmg;
      if (mgr.tankerHp <= 0) {
        mgr.tankerBroken = true;
        broke++;
        mgr.interactionsCount++;
        deb.spawnArchitecturalDebris('cryo_warehouse', 26.0, 8.0, 24.0, 7.0, 8.0, -1, -0.2, 10, 5);
        mgr.hazards.spawn('frost', 19.5, 20.5, 9.5, 16.0, -1);
        mgr.fx.ring(26.0, 24.0, 2.4, 18.0, 0x6ef4ff, 0.58);
        mgr.onCallout?.('CRYO-TANKER RUPTURED!', 'Pressurized ship spheres detonate in a permafrost wave!', '#7ef4ff');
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
        mgr.audio.playCollapse(1.0);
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
          mgr.onCallout?.('CARNIVOROUS SNAP-POD SHATTERED!', 'Giant flytrap ripped apart into corrosive sap!', '#ff82c4');
        }
      }
    }
    for (const sp of mgr.sporePods) {
      if (!sp.broken && Math.hypot(sp.x - x, sp.z - z) <= radius + 3.8) {
        sp.hp -= dmg;
        if (sp.hp <= 0) {
          sp.broken = true;
          sp.mesh.visible = false;
          broke++;
          deb.spawnArchitecturalDebris('geodesic_dome', sp.x, 3.0, sp.z, 2.8, 2.8, 0, 0, 5, 1);
          mgr.fx.ring(sp.x, sp.z, 1.4, 12.0, 0xc874ff, 0.5);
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
        mgr.fx.ring(0, 0, 3.0, 24.0, 0xffbe36, 0.62);
        mgr.audio.playCollapse(1.0);
        mgr.onCallout?.('DRAGON-FURNACE WOK SHATTERED!', '33m Temple Gong & iron cauldron rupture into a golden broth flood!', '#ffd258');
      }
    }
    for (const rk of mgr.fireworkRacks) {
      if (rk.cd <= 0 && Math.hypot(rk.x - x, rk.z - z) <= radius + 3.2) {
        rk.cd = 14.0;
        rk.mesh.visible = false;
        broke++;
        deb.spawnArchitecturalDebris('market_hall', rk.x, 2.0, rk.z, 2.2, 2.2, 0, 0, 4, 1);
        mgr.fx.burst(rk.x, 2.8, rk.z, { count: 14, colors: [0xff4a3a, 0xffd84c, 0x56f4ff], speed: 19, size: 0.62, life: 0.5 });
      }
    }
  }
  return broke;
}
