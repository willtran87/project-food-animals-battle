// @ts-check
/**
 * Recurring Phase-2 Campaign Boss Home-Arena Tactics & Freed-Ally Climax Covering Fire (`src/campaign/campaign-boss-tactics.js`).
 */
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import { isFighterEvading, triggerPerfectEvade } from '../combat/tactics.js';
import { getMuzzleWorld } from '../combat/projectiles.js';
import { isCampBldDown } from '../world/campaign-setpieces-geo.js';

const _muzPos = new THREE.Vector3();
const _beamEnd = new THREE.Vector3();

/** Pre-clear a checkpoint's earlier-phase structure silently without triggering Frame-1 volatile blasts or domino chains.
 * @param {any} g @param {any} dir @param {any} b @param {number} [rad=12] @param {number} [dmg=520] */
export function preClearCheckpointBuilding(g, dir, b, rad = 12, dmg = 520) {
  if (!b) return;
  b.volatileTriggered = true;
  b._objDone = true;
  b._chain = true;
  dir._objNotified?.add?.(b);
  g.city.damageArea(b.x, b.z, rad, 3, dmg);
  if (g.city.ruinFx?.chainQueue) g.city.ruinFx.chainQueue.length = 0;
}

/** @param {any} f @returns {boolean} */
function isBossIncapacitated(f) {
  return !f?.isAlive || f.phase === 'toppled' || f.phase === 'clinch' || f.phase === 'grapple' || f.phase === 'power_victim';
}

/** Reset recurring Phase-2 boss timers, bark flags, director cameo timers & beams across retries.
 * @param {any} g @param {any} dir */
export function resetCampaignBossTactics(g, dir) {
  for (const r of [g?.yeti, g?.basilisk, g?.mantis]) {
    if (!r) continue;
    r._c2BarricadeWarnT = 0; r._c2BarricadeCd = 4.5;
    r._c1ShellWarnT = 0; r._c1ShellCd = 5.0;
    r._c4GaleWarnT = 0; r._c4GaleCd = 4.0;
    r._c5RepeatCd = 9.5;
    r._c6TrackPushCd = 3.5;
    r._c7TetherWarnT = 0; r._c7TetherCd = 5.5;
    r._c7SlagWarnT = 0; r._c7SlagCd = 5.5;
    r._c7LowCrownBark = false; r._armorBarkDone = false; r._toppleBarkDone = false;
  }
  const da = /** @type {any} */ (dir);
  if (da) {
    da._c3AlphaLeapT = 0; da._c7HoldWaitT = 0; da._c7CoverT = 0; da._c7AllyBeamOn = false;
    da._tagLeadTimer = 0; da._lastTagLead = -1; da._c6TagSwapCount = 0;
    da._c2LowHpBark = false; da._c3SumpBarkDone = false; da._c1RelayBarkDone = false;
    da._c7FirstUmbBark = false; da._c7ValveBarkDone = false; da._c7PenBarkDone = false;
  }
  g?.fx?.setBeam?.(2, false);
  g?.fx?.setBeam?.(3, false);
  g?.fx?.setTelegraph?.(2, false, 0, 0, 0, 0, 'ring', 0, 0);
  g?.fx?.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
}

/**
 * Step recurring Phase-2 tactical loops for C2, C4, C5, C7 bosses and C7 liberated-ally covering fire.
 * Never mutates `g.rivals` or `activeRoster`.
 * @param {any} g @param {any} dir @param {number} num @param {number} dt
 */
export function stepCampaignBossPhase2Tactics(g, dir, num, dt) {
  const p = g.player;
  if (!p?.isAlive) return;
  const clk = g.resolver?.clockTime || 0;

  if (num === 1 && dir.phase === 'specimen_boss') {
    const y = g.yeti;
    if (isBossIncapacitated(y) || !y._campPhase2) {
      if (y && (y._c1ShellWarnT || 0) > 0) {
        y._c1ShellWarnT = 0;
        g.fx.setTelegraph?.(2, false, 0, 0, 0, 0, 'ring', 0, 0);
      }
      return;
    }
    if ((y._c1ShellWarnT || 0) > 0) {
      y._c1ShellWarnT -= dt;
      const sx = y._c1ShellTx ?? p.x;
      const sz = y._c1ShellTz ?? p.z;
      g.fx.setTelegraph?.(2, true, sx, sz, y.yaw, 9.5, 'ring', 1 - Math.max(0, y._c1ShellWarnT) / 0.9, Math.PI * 2);
      if (y._c1ShellWarnT <= 0) {
        g.fx.setTelegraph?.(2, false, 0, 0, 0, 0, 'ring', 0, 0);
        g.hazards.spawn('frost', sx, sz, 6.4, 9.0, y.slot);
        g.fx.ring(sx, sz, 1.5, 10.5, 0x7ef4ff, 0.48);
        g.audio.playSlabSlam?.(2, sx, sz, 'cryo_warehouse');
        if (Math.hypot(p.x - sx, p.z - sz) < 9.5) {
          if (isFighterEvading(p)) triggerPerfectEvade(g.resolver, p, y, 'Permafrost Shell-Drop');
          else p.receiveHit({ damage: 22, armorDamage: 14, balanceDamage: 16, knockX: 0, knockZ: 8, attackerX: sx, attackerZ: sz, clockTime: clk });
        }
      }
    } else {
      y._c1ShellCd = (y._c1ShellCd ?? 5.0) - dt;
      if (y._c1ShellCd <= 0) {
        y._c1ShellCd = 9.5;
        y._c1ShellWarnT = 0.9;
        y._c1ShellTx = p.x;
        y._c1ShellTz = p.z;
        g.hud.world?.spawnWorldBark?.(y, '❄ PERMAFROST BARRAGE!', 'alert', 2.0);
      }
    }
  } else if (num === 2 && dir.phase === 'siege_core') {
    const y = g.yeti;
    const tw = g.city.buildings
      .filter((/** @type {any} */ b) => b.kind === 'desalination_tower' && !isCampBldDown(b))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (isBossIncapacitated(y) || !y._campPhase2 || !tw) {
      if (y && (y._c2BarricadeWarnT || 0) > 0) {
        y._c2BarricadeWarnT = 0;
        g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
      }
      return;
    }
    if ((y._c2BarricadeWarnT || 0) > 0) {
      y._c2BarricadeWarnT -= dt;
      const bx = y._c2BarricadeBx ?? (y.x + tw.x) * 0.5;
      const bz = y._c2BarricadeBz ?? (y.z + tw.z) * 0.5;
      g.fx.setTelegraph?.(3, true, bx, bz, y.yaw, 11.5, 'ring', 1 - Math.max(0, y._c2BarricadeWarnT) / 0.9, Math.PI * 2);
      if (y._c2BarricadeWarnT <= 0) {
        g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
        g.hazards.spawn('frost', bx, bz, 7.6, 10.0, y.slot);
        g.fx.ring(bx, bz, 1.8, 12.5, 0x7ef4ff, 0.5);
        g.audio.playSlabSlam?.(2, bx, bz, 'desalination_tower');
        if (Math.hypot(p.x - bx, p.z - bz) < 11.5) {
          if (isFighterEvading(p)) triggerPerfectEvade(g.resolver, p, y, 'Frost Barricade');
          else p.receiveHit({ damage: 24, armorDamage: 14, balanceDamage: 16, knockX: 0, knockZ: 10, attackerX: bx, attackerZ: bz, clockTime: clk });
        }
      }
    } else {
      y._c2BarricadeCd = (y._c2BarricadeCd ?? 4.5) - dt;
      if (y._c2BarricadeCd <= 0) {
        y._c2BarricadeCd = 8.5;
        y._c2BarricadeWarnT = 0.9;
        y._c2BarricadeBx = (y.x + tw.x) * 0.5;
        y._c2BarricadeBz = (y.z + tw.z) * 0.5;
        g.hud.world?.spawnWorldBark?.(y, '❄ HOLDING THE DESALINATORS!', 'alert', 2.2);
      }
    }
  } else if (num === 4) {
    const m = g.mantis;
    if (isBossIncapacitated(m) || !m._campPhase2) {
      if (m && (m._c4GaleWarnT || 0) > 0) {
        m._c4GaleWarnT = 0;
        g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'target', 0, 0);
      }
      return;
    }
    if ((m._c4GaleWarnT || 0) > 0) {
      m._c4GaleWarnT -= dt;
      const gx = m._c4GaleTx ?? m.x;
      const gz = m._c4GaleTz ?? p.z;
      g.fx.setTelegraph?.(3, true, gx, gz, m.yaw, 13.5, 'target', 1 - Math.max(0, m._c4GaleWarnT) / 0.85, Math.PI * 2);
      if (m._c4GaleWarnT <= 0) {
        g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'target', 0, 0);
        const ld = Math.hypot(gx - m.x, gz - m.z) || 1;
        m.vx = ((gx - m.x) / ld) * 28;
        m.vz = ((gz - m.z) / ld) * 28;
        g.fx.ring(m.x, m.z, 1.2, 8.5, 0x58ff9c, 0.36);
        g.hazards.spawn('mint_acid', gx - 4.2, gz, 5.4, 9.0, m.slot);
        g.hazards.spawn('mint_acid', gx + 4.2, gz, 5.4, 9.0, m.slot);
        g.fx.ring(gx, gz, 1.8, 13.5, 0x58ff9c, 0.48);
        g.audio.playRoar?.('melon_mint_mantis', 0.72);
        if (Math.hypot(p.x - gx, p.z - gz) < 13.5) {
          if (isFighterEvading(p)) triggerPerfectEvade(g.resolver, p, m, 'Bridge Gale Dash');
          else {
            const side = p.x >= 0 ? 1 : -1;
            p.receiveHit({ damage: 22, armorDamage: 12, balanceDamage: 16, knockX: side * 12, knockZ: 0, attackerX: m.x, attackerZ: m.z, clockTime: clk });
          }
        }
      }
    } else {
      m._c4GaleCd = (m._c4GaleCd ?? 4.0) - dt;
      if (m._c4GaleCd <= 0) {
        m._c4GaleCd = 7.5;
        m._c4GaleWarnT = 0.85;
        m._c4GaleTx = clamp(p.x, -16.5, 16.5);
        m._c4GaleTz = p.z;
        m.yaw = Math.atan2(p.x - m.x, p.z - m.z);
      }
    }
  } else if (num === 5 && dir.phase === 'specimen_boss' && g.yeti?._campPhase2 && !isBossIncapacitated(g.yeti)) {
    const y = g.yeti;
    if (!((y._c5NovaWarnT || 0) > 0)) {
      y._c5RepeatCd = (y._c5RepeatCd ?? 9.5) - dt;
      if (y._c5RepeatCd <= 0) {
        y._c5RepeatCd = 9.5;
        y._c5NovaWarnT = 0.85;
        g.fx.ring(y.x, y.z, 1.4, 16.5, 0xff9444, 0.85);
        g.audio.playRoar?.('yogurt_yeti', 0.78);
      }
    }
  } else if (num === 6 && dir.phase === 'combat') {
    const cs = g.arenaEnv?.setpieces?.campSet;
    const lead = (g.rivals || []).find((/** @type {any} */ r) => r?.isAlive && !r._campaignHoldOff && !isBossIncapacitated(r));
    if (lead && (cs?.trainWarned || cs?.trainActive) && Math.abs(p.x) < 14.0) {
      lead._c6TrackPushCd = (lead._c6TrackPushCd ?? 3.5) - dt;
      if (lead._c6TrackPushCd <= 0 && lead.canAct && Math.hypot(p.x - lead.x, p.z - lead.z) < 22.0) {
        lead._c6TrackPushCd = 7.5;
        if (lead.startMove?.('clinch_attempt', Math.atan2(-lead.x, p.z - lead.z))) {
          g.hud.world?.spawnWorldBark?.(lead, '★ HOLD HIM ON THE RAILS!!', 'alert', 2.2);
        }
      }
    }
  } else if (num === 7) {
    const h = g.basilisk;
    const severed = dir._umbilicalsSevered || 0;
    const shocked = (h?._tetherShockT || 0) > 0;
    const intactPy =
      h?.isAlive && severed < 2 && !shocked
        ? g.city.buildings
            .filter((/** @type {any} */ b) => b.kind === 'ark_umbilical_pylon' && !isCampBldDown(b))
            .sort((/** @type {any} */ a, /** @type {any} */ b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || null
        : null;
    if (intactPy) {
      if ((h._c7TetherWarnT || 0) > 0) {
        h._c7TetherWarnT -= dt;
        g.fx.setTelegraph?.(3, true, intactPy.x, intactPy.z, 0, 12.5, 'ring', 1 - Math.max(0, h._c7TetherWarnT) / 1.0, Math.PI * 2);
        if (h._c7TetherWarnT <= 0) {
          g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
          g.hazards.spawn('tapioca', intactPy.x, intactPy.z, 7.2, 9.0, h.slot);
          g.fx.ring(intactPy.x, intactPy.z, 1.8, 13.5, 0xc874ff, 0.52);
          g.audio.playTeslaArc?.(0.7, intactPy.x, intactPy.z);
          if (Math.hypot(p.x - intactPy.x, p.z - intactPy.z) < 12.5) {
            if (isFighterEvading(p)) triggerPerfectEvade(g.resolver, p, h, 'Tether Shockwave');
            else p.receiveHit({ damage: 26, armorDamage: 14, balanceDamage: 18, knockX: (p.x - intactPy.x) * 0.6, knockZ: 8, attackerX: intactPy.x, attackerZ: intactPy.z, clockTime: clk });
          }
        }
      } else {
        h._c7TetherCd = (h._c7TetherCd ?? 5.5) - dt;
        if (h._c7TetherCd <= 0) {
          h._c7TetherCd = 8.0;
          h._c7TetherWarnT = 1.0;
        }
      }
    } else if (h && (h._c7TetherWarnT || 0) > 0) {
      h._c7TetherWarnT = 0;
      g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
    }
    if (severed >= 2 && h?.isAlive && !isBossIncapacitated(h) && !shocked) {
      if ((h._c7SlagWarnT || 0) > 0) {
        h._c7SlagWarnT -= dt;
        const bx = h._c7SlagTx ?? p.x;
        const bz = h._c7SlagTz ?? p.z;
        g.fx.setTelegraph?.(3, true, bx, bz, h.yaw, 11.2, 'ring', 1 - Math.max(0, h._c7SlagWarnT) / 0.95, Math.PI * 2);
        if (h._c7SlagWarnT <= 0) {
          g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
          g.hazards.spawn('tapioca', bx, bz, 6.8, 9.0, h.slot);
          g.fx.ring(bx, bz, 1.8, 12.2, 0xd874ff, 0.5);
          g.audio.playMaterialDestruction?.('bio_vat', 0.85, bx, bz);
          if (Math.hypot(p.x - bx, p.z - bz) < 11.2) {
            if (isFighterEvading(p)) triggerPerfectEvade(g.resolver, p, h, 'Tri-Siphon Slag Burst');
            else p.receiveHit({ damage: 24, armorDamage: 14, balanceDamage: 16, knockX: (p.x - bx) * 0.5, knockZ: 8, attackerX: bx, attackerZ: bz, clockTime: clk });
          }
        }
      } else {
        h._c7SlagCd = (h._c7SlagCd ?? 5.5) - dt;
        if (h._c7SlagCd <= 0) {
          h._c7SlagCd = 9.0;
          h._c7SlagWarnT = 0.95;
          h._c7SlagTx = clamp(p.x + (Math.random() - 0.5) * 4, -36, 36);
          h._c7SlagTz = clamp(p.z + (Math.random() - 0.5) * 4, -48, 48);
          g.hud.world?.spawnWorldBark?.(h, '❖ SIPHON-VALVE OVERFLOW!!', 'alert', 2.0);
        }
      }
    } else if (h && (h._c7SlagWarnT || 0) > 0) {
      h._c7SlagWarnT = 0;
      g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
    }
    if (dir.phase === 'bulkhead_hold' && dir._c7YetiCameo) {
      dir._c7CoverT = (dir._c7CoverT || 2.05) + dt;
      if (dir._c7CoverT >= 1.15) {
        dir._c7CoverT = 0;
        dir._c7CoverAlt = !dir._c7CoverAlt;
        const turret = g.city.buildings.find((/** @type {any} */ b) => b.kind === 'proto_warframe_turret' && !isCampBldDown(b));
        const ally = dir._c7CoverAlt && g.mantis ? g.mantis : g.yeti;
        if (ally) {
          const tx = turret ? turret.x : 12.0;
          const tz = turret ? turret.z : -44.0;
          dir._c7BeamAlly = ally;
          dir._c7BeamTx = tx;
          dir._c7BeamTz = tz;
          dir._c7BeamAlt = dir._c7CoverAlt;
          ally.yaw = Math.atan2(tx - ally.x, tz - ally.z);
          g.fx.ring(tx, tz, 1.4, 10.5, dir._c7CoverAlt ? 0x62ffba : 0x7ef4ff, 0.45);
          if (turret) g.city.damageArea?.(tx, tz, 7.5, 2, 160, 0);
          else g.hazards.spawn('frost', -6, -42, 6.2, 6.0, 0);
        }
      }
      if (dir._c7CoverT <= 0.36 && dir._c7BeamAlly) {
        const ally = dir._c7BeamAlly;
        ally.yaw = Math.atan2((dir._c7BeamTx ?? 12) - ally.x, (dir._c7BeamTz ?? -44) - ally.z);
        getMuzzleWorld(ally, _muzPos);
        _beamEnd.set(dir._c7BeamTx ?? 12, 8.0, dir._c7BeamTz ?? -44);
        const outerHex = dir._c7BeamAlt ? 0x62ffba : 0x7ef4ff;
        const coreHex = dir._c7BeamAlt ? 0xd8ffe6 : 0xffffff;
        dir._c7AllyBeamOn = true;
        g.fx.setBeam?.(2, true, _muzPos, _beamEnd, clk, outerHex, coreHex, 1.35);
      } else if (dir._c7AllyBeamOn) {
        dir._c7AllyBeamOn = false;
        g.fx.setBeam?.(2, false);
      }
    } else if (dir._c7AllyBeamOn) {
      dir._c7AllyBeamOn = false;
      g.fx.setBeam?.(2, false);
    }
  }
}

/** Course 5 Slaughterhouse Warden Nova + Overclock extracted to keep `campaign-boss-ai.js` trim.
 * @param {any} g @param {any} dir @param {any} y @param {any} cuts @param {number} clk @param {number} dt */
export function stepC5WardenNova(g, dir, y, cuts, clk, dt) {
  const maxHp = y._campaignMaxHp || y.spec.maxHp;
  if (isBossIncapacitated(y)) {
    if ((y._c5NovaWarnT || 0) > 0) {
      y._c5NovaWarnT = 0;
      g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
    }
    return;
  }
  if ((y._c5NovaWarnT || 0) > 0) {
    y._c5NovaWarnT -= dt;
    g.fx.setTelegraph?.(3, true, y.x, y.z, y.yaw, 16.5, 'ring', 1 - Math.max(0, y._c5NovaWarnT) / 0.85, Math.PI * 2);
    if (y._c5NovaWarnT <= 0) {
      g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
      g.hazards.spawn('frost', y.x, y.z, 9.2, 10.5, y.slot);
      g.fx.ring(y.x, y.z, 2.0, 17.5, 0xff9444, 0.55);
      g.fx.spawnScar?.(y.x, y.z, y.yaw, 7.8, 'scorch');
      g.audio.playTeslaArc?.(0.95);
      if (g.player?.isAlive && Math.hypot(g.player.x - y.x, g.player.z - y.z) < 16.5) {
        if (isFighterEvading(g.player)) {
          triggerPerfectEvade(g.resolver, g.player, y, 'Warden Collar Nova');
        } else {
          const dx = g.player.x - y.x;
          const dz = g.player.z - y.z;
          const dd = Math.hypot(dx, dz) || 1;
          g.player.receiveHit({ damage: 34, armorDamage: 18, balanceDamage: 18, knockX: (dx / dd) * 14, knockZ: (dz / dd) * 14, attackerX: y.x, attackerZ: y.z, clockTime: clk });
        }
      }
    }
  }
  if (!y._campPhase2 && y.hp <= maxHp * 0.55) {
    y._campPhase2 = true;
    y._collarOverload = true;
    y._c5NovaWarnT = 0.85;
    dir._bossPhase2Active = true;
    y.boil = Math.min(100, y.boil + 44);
    g.fx.ring(y.x, y.z, 1.4, 16.5, 0xff9444, 0.85);
    g.pixel?.pulseWorldLight?.(y.x, 8.0, y.z, 0xff8844, 1.5);
    g.soulsCam.addShake(0.95);
    g.audio.playRoar('yogurt_yeti', 1.14);
    g.hud.world?.spawnWorldBark?.(y, '❄ BREAK MY MUZZLE, TORTOISE—PLEASE!!', 'alert', 3.0);
    if (cuts.warden_overclock) dir.cutIn?.trigger?.(cuts.warden_overclock);
    g.hud.showCallout('WARDEN HARNESS OVERCLOCK!', 'Shock-Collar Nova Charging (0.85s) — Dodge & Trigger [F] Broiler Surge!', '#ff9654');
  }
}

/** Resolve objective fallback target for Herd Shield Pack Pounce when no enemy Titan/minion is active.
 * @param {any} g @param {any} p @returns {{ x: number, z: number, name: string, ref?: any, bld?: any } | null} */
export function resolveHerdObjectiveTarget(g, p) {
  const blds = g.city?.buildings || [];
  let best = null;
  let bestScore = Infinity;
  for (const b of blds) {
    if (isCampBldDown(b)) continue;
    const prio = /mock_|seawall|cloning|substation|umbilical|desalination|nursery_pen|proto_warframe/.test(b.kind) ? 0.45 : 1.0;
    const score = Math.hypot(b.x - p.x, b.z - p.z) * prio;
    if (score < bestScore) { bestScore = score; best = b; }
  }
  return best ? { x: best.x, z: best.z, name: 'Facility Target', bld: best } : null;
}
