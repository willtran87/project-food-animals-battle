// @ts-check
/**
 * Campaign Multi-Phase Boss Choreography, World-Space Objective Beacons, Yield Mastery Grades
 * & Skirmish Arena Unlocks (`src/campaign/campaign-boss-ai.js`).
 */
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import { TUNE } from '../core/tune.js';
import { updateTitanAnimation } from '../titans/anim.js';
import { getMuzzleWorld } from '../combat/projectiles.js';
import { isFighterEvading, triggerPerfectEvade } from '../combat/tactics.js';
import { ARENA_ORDER } from '../world/arenas.js';
import { getBuildingIntegrity } from '../world/destruction-fx.js';
import { COURSE_COMIC_BUNDLES } from './comic-data-late.js';
import { isCampBldDown } from '../world/campaign-setpieces-geo.js';
import { resolveHerdObjectiveTarget, stepC5WardenNova, stepCampaignBossPhase2Tactics } from './campaign-boss-tactics.js';

const _camStart = new THREE.Vector3();
const _camEnd = new THREE.Vector3();

/** Campaign Course (`1..7`) -> permanently unlocked Skirmish Arena ID. @type {Record<number, KB.ArenaId>} */
export const COURSE_UNLOCK_ARENA = {
  1: 'atoll_proving_ground',
  2: 'coastal_agro_port',
  3: 'subterranean_hatchery',
  4: 'dmz_strait_bridge',
  5: 'capital_processing_citadel',
  6: 'wasteland_ark_railyard',
  7: 'green_ark_blastgates',
};

/**
 * Return all Skirmish-playable arenas (`ARENA_ORDER` + any cleared Campaign Course arenas).
 * @param {number[]} clearedCourses
 * @returns {KB.ArenaId[]}
 */
export function getUnlockedSkirmishArenas(clearedCourses) {
  /** @type {KB.ArenaId[]} */
  const list = [...ARENA_ORDER];
  for (const n of clearedCourses || []) {
    const aid = COURSE_UNLOCK_ARENA[n];
    if (aid && !list.includes(aid)) list.push(aid);
  }
  return list;
}

/**
 * Compute Yield Mastery Grade (`S` / `A` / `B` / `C`) from Banquet Shell's surviving HP ratio and course clear time.
 * @param {any} dir
 * @returns {{ grade: 'S' | 'A' | 'B' | 'C', hpPct: number, timeSec: number }}
 */
export function computeCourseYieldGrade(dir) {
  const p = dir.game.player;
  const hpPct = p ? Math.round(clamp(p.hp / Math.max(1, p.spec.maxHp), 0, 1) * 100) : 0;
  const timeSec = Math.round(dir.courseElapsed || 0);
  const parTime = dir.courseNum >= 6 ? 135 : dir.courseNum >= 4 ? 105 : 95;
  /** @type {'S' | 'A' | 'B' | 'C'} */
  let grade = 'C';
  if (hpPct >= 62 && timeSec <= parTime) grade = 'S';
  else if (hpPct >= 42) grade = 'A';
  else if (hpPct >= 18) grade = 'B';
  if (dir.bonusDone) {
    grade = grade === 'C' ? 'B' : grade === 'B' ? 'A' : 'S';
  }
  return { grade, hpPct, timeSec };
}

/**
 * Step Course 1–7 Multi-Phase Boss Escalations, Fair 1v2 Tag-Team Rotation, and Tethered Hydra DR.
 * @param {any} dir
 * @param {number} dt
 */
export function stepCampaignBossPhases(dir, dt) {
  const g = dir.game;
  const num = dir.courseNum;
  const cuts = COURSE_COMIC_BUNDLES[/** @type {1|2|3|4|5|6|7} */ (num)]?.cutIns || {};

  // Mark Courses 5–7 rival KOs as non-lethal Muzzles Shattered and C2/C4 KOs as non-lethal retreats
  for (const r of g.rivals) {
    if (r) {
      r._campaignLiberateKo = num >= 5;
      r._campaignSurviveKo = num === 2 || num === 4;
      if (r._collarOverload && r.isAlive && Math.random() < dt * 2.2) {
        g.fx.burst(r.x, 12.2, r.z, { count: 2, colors: [0xff6a32, 0xffe478], speed: 12, size: 0.36, life: 0.28 });
      }
    }
  }
  stepCampaignBossPhase2Tactics(g, dir, num, dt);

  // Course 1: Captive Boreal Glacier Parfait Cryo-Collar Overclock at <= 55% HP
  if (num === 1 && dir.phase === 'specimen_boss' && g.yeti?.isAlive) {
    const y = g.yeti;
    const maxHp = y._campaignMaxHp || y.spec.maxHp;
    if (!y._campPhase2 && y.hp <= maxHp * 0.55) {
      y._campPhase2 = true;
      y._collarOverload = true;
      y.boil = Math.min(100, y.boil + 38);
      y.balance = Math.max(0, y.balance - 30);
      g.hazards.spawn('frost', y.x, y.z, 9.5, 11.0, y.slot);
      g.fx.ring(y.x, y.z, 2.0, 16.5, 0x7ef4ff, 0.55);
      g.fx.burst(y.x, 7.5, y.z, { count: 18, colors: [0x8ef8ff, 0xffffff, 0x3eb8ff], speed: 18, size: 0.65, life: 0.52 });
      g.pixel?.pulseWorldLight?.(y.x, 7.5, y.z, 0x7ef4ff, 1.45);
      g.soulsCam.addShake(0.85);
      g.audio.playRoar('yogurt_yeti', 1.12);
      g.hud.world?.spawnWorldBark?.(y, '❄ MY HANDS WON’T STOP—FORGIVE ME!!', 'alert', 2.9);
      g.hud.showCallout('SPECIMEN OVERCLOCK!', 'Collar Surge — Cryo Nova Burst! Sidestep the Freeze!', '#88f4ff');
    }
    return;
  }

  // Course 2: Boreal Port Enforcer Phase-2 Frost Surge at <= 52% HP
  if (num === 2 && dir.phase === 'siege_core' && g.yeti?.isAlive) {
    const y = g.yeti;
    const maxHp = y._campaignMaxHp || y.spec.maxHp;
    if (!y._campPhase2 && y.hp <= maxHp * 0.52) {
      y._campPhase2 = true;
      y._collarOverload = true;
      y.boil = Math.min(100, y.boil + 42);
      g.hazards.spawn('frost', y.x, y.z, 8.8, 10.0, y.slot);
      g.fx.spawnScar?.(y.x, y.z, y.yaw, 7.6, 'frost_crater');
      g.fx.ring(y.x, y.z, 1.8, 15.0, 0x6af4ff, 0.52);
      g.pixel?.pulseWorldLight?.(y.x, 6.5, y.z, 0x6af4ff, 1.35);
      g.audio.playRoar('yogurt_yeti', 1.08);
      g.hud.world?.spawnWorldBark?.(y, '❄ COLLAR BURNING—CAN’T LOWER MY ARMS!!', 'alert', 2.9);
      if (cuts.enforcer_surge) dir.cutIn?.trigger?.(cuts.enforcer_surge);
      g.hud.showCallout('ENFORCER LAST STAND!', 'Glacier-04 Collar Spiking — Crush Twin Towers & Break Its Charge!', '#7ef4ff');
    }
    return;
  }

  // Course 3: Elite Mint-Sprout Alpha Mini-Boss Choreography (Telegraphed Mint-Acid Leap Slam + Phase-2 Spore Frenzy)
  if (num === 3) {
    const alpha = dir._waveMinions?.find((/** @type {any} */ m) => m.isAlive && m._isEliteAlpha);
    const p = g.player;
    if (alpha && p?.isAlive) {
      const aMax = alpha._maxHp || alpha.spec.maxHp * 3.2;
      if (!dir._c3AlphaPhase2 && alpha.hp <= aMax * 0.55) {
        dir._c3AlphaPhase2 = true;
        g.hazards.spawn('mint_acid', alpha.x - 6.5, alpha.z, 5.4, 10.0, 1);
        g.hazards.spawn('mint_acid', alpha.x + 6.5, alpha.z, 5.4, 10.0, 1);
        g.fx.ring(alpha.x, alpha.z, 1.8, 15.5, 0x58ff9c, 0.55);
        g.fx.burst(alpha.x, 6.2, alpha.z, { count: 18, colors: [0x62ff9c, 0xe8ff96, 0xffffff], speed: 18, size: 0.6, life: 0.5 });
        g.pixel?.pulseWorldLight?.(alpha.x, 7.5, alpha.z, 0x58ff9c, 1.45);
        g.soulsCam.addShake(0.75);
        g.audio.playRoar('melon_mint_mantis', 0.94);
        // Revive 1 dormant escort minion beside a genuinely intact cloning vat (`< 55%` stage-2) if any remain!
        const intactVat = g.city?.buildings?.find((/** @type {any} */ b) => {
          if (b.kind !== 'cloning_vat' || b.destroyed) return false;
          const cells = b.cells || [];
          if (!cells.length) return true;
          let br = 0;
          for (let i = 0; i < cells.length; i++) if (cells[i].stage >= 2) br++;
          return br < Math.max(1, Math.ceil(cells.length * 0.55));
        });
        const escort = intactVat
          ? g.minions?.pool?.find(
              (/** @type {any} */ c) => !c.isAlive && c.campaignTeam !== 'ally' && c.owner !== p && c !== alpha
            )
          : null;
        if (intactVat && escort) {
          const vRad = Math.hypot(intactVat.x, intactVat.z) || 1;
          escort.campaignTeam = 'enemy';
          escort._customScale = 0;
          escort.spawnNear(g.yeti, intactVat.x - (intactVat.x / vRad) * 7.8, intactVat.z - (intactVat.z / vRad) * 7.8, 0);
          escort.respawnTimer = 0;
          dir._waveMinions = Array.from(new Set((dir._waveMinions || []).concat([escort])));
          g.fx.ring(escort.x, escort.z, 1.0, 7.0, 0x6effa4, 0.48);
        }
        g.hud.world?.spawnWorldBark?.(alpha, 'SHRIEEEK!! SPORE FRENZY!', 'alert', 2.4);
        g.hud.showCallout('ALPHA SPORE FRENZY!', 'Elite Mint-Sprout Alpha Surging — Smash Remaining Vats!', '#6effa4');
      }
      if ((dir._c3AlphaLeapT || 0) > 0) {
        g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
        dir._c3AlphaLeapT = Math.max(0, dir._c3AlphaLeapT - dt);
        const u = 1 - dir._c3AlphaLeapT / 0.48;
        alpha.x = dir._c3AlphaSx + (dir._c3AlphaEx - dir._c3AlphaSx) * u;
        alpha.z = dir._c3AlphaSz + (dir._c3AlphaEz - dir._c3AlphaSz) * u;
        alpha.y = Math.sin(u * Math.PI) * 9.5;
        if (dir._c3AlphaLeapT <= 0) {
          alpha.y = 0;
          const bTmp = { x: dir._c3AlphaEx, z: dir._c3AlphaEz, radius: 4.0 };
          g.city?.resolveBody?.(bTmp, 0, 0);
          alpha.x = bTmp.x;
          alpha.z = bTmp.z;
          const lx = alpha.x;
          const lz = alpha.z;
          g.hazards.spawn('mint_acid', lx, lz, 6.2, 9.5, 1);
          g.fx.spawnScar?.(lx, lz, alpha.yaw, 5.8, 'acid_burn');
          g.fx.ring(lx, lz, 1.6, 11.5, 0x62ff9c, 0.48);
          g.fx.burst(lx, 4.2, lz, { count: 16, colors: [0x62ff9c, 0xecff96, 0xffffff], speed: 17, size: 0.56, life: 0.46 });
          g.soulsCam.addShake(0.68);
          g.audio.playImpact?.(0.9, 'heavy');
          const pd = Math.hypot(p.x - lx, p.z - lz);
          if (pd < 8.4) {
            if (isFighterEvading(p)) {
              triggerPerfectEvade(g.resolver, p, null, 'Elite Mint-Sprout Alpha');
            } else {
              const pnx = pd > 0.1 ? (p.x - lx) / pd : 0;
              const pnz = pd > 0.1 ? (p.z - lz) / pd : 1;
              p.receiveHit({ damage: 46, armorDamage: 24, balanceDamage: 22, knockX: pnx * 14, knockZ: pnz * 14, attackerX: lx, attackerZ: lz, clockTime: g.resolver.clockTime });
            }
          }
        }
      } else if ((dir._c3AlphaTeleT || 0) > 0) {
        dir._c3AlphaTeleT -= dt;
        g.fx.setTelegraph?.(3, true, dir._c3AlphaTx ?? p.x, dir._c3AlphaTz ?? p.z, alpha.yaw, 8.6, 'ring', 1 - Math.max(0, dir._c3AlphaTeleT) / 0.85, Math.PI * 2);
        if (dir._c3AlphaTeleT <= 0) {
          const lx = dir._c3AlphaTx ?? p.x;
          const lz = dir._c3AlphaTz ?? p.z;
          alpha.yaw = Math.atan2(lx - alpha.x, lz - alpha.z);
          dir._c3AlphaSx = alpha.x;
          dir._c3AlphaSz = alpha.z;
          dir._c3AlphaEx = lx;
          dir._c3AlphaEz = lz;
          dir._c3AlphaLeapT = 0.48;
          g.fx.dustPlume?.(alpha.x, alpha.z, 6, 7.5);
        }
      } else {
        dir._c3AlphaLeapCd = (dir._c3AlphaLeapCd ?? 3.4) - dt;
        const distP = Math.hypot(p.x - alpha.x, p.z - alpha.z);
        if (dir._c3AlphaLeapCd <= 0 && alpha.phase === 'idle' && distP > 7.5 && distP < 34.0) {
          dir._c3AlphaLeapCd = dir._c3AlphaPhase2 ? 4.6 : 5.8;
          dir._c3AlphaTeleT = 0.85;
          const dx = p.x - alpha.x;
          const dz = p.z - alpha.z;
          const dd = Math.hypot(dx, dz) || 1;
          const hop = Math.min(dd * 0.86, 20.0);
          const txTmp = { x: alpha.x + (dx / dd) * hop, z: alpha.z + (dz / dd) * hop, radius: 4.0 };
          g.city?.resolveBody?.(txTmp, 0, 0);
          dir._c3AlphaTx = txTmp.x;
          dir._c3AlphaTz = txTmp.z;
          alpha.yaw = Math.atan2(dx, dz);
          g.fx.ring(dir._c3AlphaTx, dir._c3AlphaTz, 1.3, 8.6, 0x62ff9c, 0.85);
          g.fx.ring(alpha.x, alpha.z, 1.1, 7.2, 0xe4ff96, 0.45);
          g.pixel?.pulseWorldLight?.(alpha.x, 7.2, alpha.z, 0x62ff9c, 1.25);
          g.audio.playRoar('melon_mint_mantis', 0.68);
        }
      }
    } else if ((dir._c3AlphaTeleT || 0) > 0) {
      dir._c3AlphaTeleT = 0;
      g.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'ring', 0, 0);
    }
    return;
  }

  // Course 4: Melon-Grove Reaper Stratospheric Spore Overdrive at <= 48% HP (decoupled from 72% mid_duel cut-in!)
  if (num === 4 && g.mantis?.isAlive) {
    const m = g.mantis;
    const maxHp = m._campaignMaxHp || m.spec.maxHp;
    if (!m._campPhase2 && m.hp <= maxHp * 0.48) {
      m._campPhase2 = true;
      m._collarOverload = true;
      dir._bossPhase2Active = true;
      m.boil = Math.min(100, m.boil + 48);
      m.stamina = m.spec.maxStamina;
      g.hazards.spawn('mint_acid', m.x - 8, m.z, 6.5, 11.0, m.slot);
      g.hazards.spawn('mint_acid', m.x + 8, m.z, 6.5, 11.0, m.slot);
      g.fx.spawnScar?.(m.x, m.z, m.yaw, 8.2, 'acid_burn');
      g.fx.ring(m.x, m.z, 2.2, 18.0, 0x58ff9c, 0.58);
      g.fx.burst(m.x, 8.5, m.z, { count: 22, colors: [0x66ff9e, 0xd8ff96, 0xffffff], speed: 20, size: 0.68, life: 0.55 });
      g.pixel?.pulseWorldLight?.(m.x, 8.5, m.z, 0x58ff9c, 1.5);
      g.soulsCam.addShake(0.95);
      g.audio.playRoar('melon_mint_mantis', 1.15);
      g.hud.world?.spawnWorldBark?.(m, '✦ EDEN SPIKED MY PAIN-GRID—DUCK!!', 'alert', 2.9);
      if (cuts.reaper_overdrive) dir.cutIn?.trigger?.(cuts.reaper_overdrive);
      g.hud.showCallout('SPORE OVERDRIVE!', 'Melon-Grove Reaper Venting Corrosive Mint Gale!', '#6effa6');
    }
    return;
  }

  // Course 5: Cyber-Leashed Slaughterhouse Warden Harness Overclock at <= 55% HP
  if (num === 5 && dir.phase === 'specimen_boss' && g.yeti?.isAlive) {
    stepC5WardenNova(g, dir, g.yeti, cuts, g.resolver.clockTime, dt);
    return;
  }

  // Course 6: Fair Staggered 1v2 Tag-Team Lead Rotation + First Muzzle-Liberation Beat
  if (num === 6) {
    const alive = g.rivals.filter((/** @type {any} */ r) => r.isAlive);
    if (dir._halfCutinShown && alive.length === 1 && !dir._c6FirstFreedShown) {
      dir._c6FirstFreedShown = true;
      const freedFirst = g.rivals.find((/** @type {any} */ r) => !r.isAlive);
      const isReaper = freedFirst?.spec?.id === 'melon_mint_mantis';
      const freedSprite = isReaper ? 'mantis' : 'yeti';
      const freedLabel = isReaper ? 'REAPER-02 // MUZZLE SHATTERED' : 'GLACIER-04 // MUZZLE SHATTERED';
      const freedCut = (isReaper ? cuts.first_muzzle_reaper : cuts.first_muzzle_glacier) || cuts.first_muzzle_broken;
      if (freedCut) {
        dir.cutIn?.trigger?.({ focusTarget: freedSprite, ...freedCut, speaker: freedLabel, tethered: false, speakerTag: 'free' });
      }
      g.hud.showCallout('PAIN-MUZZLE SHATTERED!', `${freedLabel.split(' //')[0]} Freed Into the Ash — Liberate the Last One!`, '#7cffb2');
    }
    if (alive.length >= 2) {
      dir._tagLeadTimer = (dir._tagLeadTimer || 0) + dt;
      const leadIdx = Math.floor(dir._tagLeadTimer / 5.5) % 2;
      if (dir._lastTagLead !== leadIdx) {
        dir._lastTagLead = leadIdx;
        const lead = alive[leadIdx];
        g.fx.ring(lead.x, lead.z, 1.6, 13.5, 0xffb84d, 0.45);
        g.audio.playRoar(lead.spec.id, 0.72);
        dir._c6TagSwapCount = (dir._c6TagSwapCount || 0) + 1;
        if (dir._c6TagSwapCount <= 2) {
          const line =
            lead.spec.id === 'melon_mint_mantis'
              ? '✦ MUZZLE SPIKING—MOVE, YETI, IT’S DRIVING MY BLADES!'
              : '❄ CAN’T STOP—COLLAR’S LOCKING MY STEP!';
          g.hud.world?.spawnWorldBark?.(lead, line, 'alert', 2.4);
        }
      }
      for (let i = 0; i < alive.length; i++) {
        alive[i]._campaignHoldOff = i !== leadIdx;
      }
    } else if (alive.length === 1) {
      alive[0]._campaignHoldOff = false;
    }
    return;
  }

  // Course 7: Gatekeeper Taro Hydra 3-Stage Boss + Freed Flagship Cameo Assists (NEVER pushed into g.rivals/activeRoster!)
  if (num === 7) {
    const h = g.basilisk;
    if (h?.isAlive) {
      if ((h._tetherShockT || 0) > 0) h._tetherShockT = Math.max(0, h._tetherShockT - dt);
      const severed = dir._umbilicalsSevered || 0;
      const shockSuspended = (h._tetherShockT || 0) > 0;
      h._campaignDr = severed < 2 && !shockSuspended ? (severed === 0 ? 0.55 : 0.28) : 0;
      const maxHp = h._campaignMaxHp || h.spec.maxHp;
      if (severed >= 2 && !h._campPhase2 && h.hp <= maxHp * 0.42) {
        h._campPhase2 = true;
        dir._bossPhase2Active = true;
        h.boil = Math.min(100, h.boil + 60);
        h.stamina = h.spec.maxStamina;
        g.hazards.spawn('tapioca', h.x - 9, h.z + 4, 7.2, 12.0, h.slot);
        g.hazards.spawn('tapioca', h.x + 9, h.z + 4, 7.2, 12.0, h.slot);
        g.fx.spawnScar?.(h.x, h.z, h.yaw, 9.0, 'taro_scorch');
        g.fx.ring(h.x, h.z, 2.4, 21.0, 0xd488ff, 0.62);
        g.fx.burst(h.x, 9.5, h.z, { count: 24, colors: [0xd488ff, 0x72ffd4, 0xffffff], speed: 22, size: 0.72, life: 0.58 });
        g.pixel?.pulseWorldLight?.(h.x, 9.5, h.z, 0xc87eff, 1.65);
        g.soulsCam.addShake(1.15);
        g.audio.playRoar('boba_basilisk', 1.18);
        g.hud.world?.spawnWorldBark?.(h, '❖ MACHINE FIRE IN OUR SKULLS—FREE US!!', 'alert', 3.1);
        if (cuts.hydra_unleashed) dir.cutIn?.trigger?.(cuts.hydra_unleashed);
        g.hud.showCallout('TARO HYDRA UNLEASHED!', 'T.A.B.S. Fault-Line Overload — Shatter Its Crown-Collar!', '#e0a2ff');
      }
      // Beat 1: Freed Melon-Grove Reaper Strafe Assist when Umbilicals severed & Hydra <= 64% HP (cleanly before 42% unleashed)!
      if (severed >= 2 && !dir._c7ReaperCameo && h.hp <= maxHp * 0.64 && g.mantis) {
        dir._c7ReaperCameo = true;
        dir._c7CameoT = 3.4;
        dir._c7ReaperHitDone = false;
        const yawToH = Math.atan2(h.x - -30.0, h.z - 10.0);
        g.mantis.resetAt(-30.0, 10.0, yawToH);
        g.mantis._restraintMode = null;
        g.mantis.boil = 100;
        g.mantis.rig.root.visible = true;
        updateTitanAnimation(g.mantis, 1 / 60, null);
        g.fx.ring(-30.0, 10.0, 2.0, 15.0, 0x62ffba, 0.52);
        g.audio.playRoar('melon_mint_mantis', 0.96);
        g.hud.world?.spawnWorldBark?.(g.mantis, '★ DEBT PAID, BANQUET—TAKE THE GATES!', 'free', 3.1);
        if (cuts.reaper_assist) dir.cutIn?.trigger?.(cuts.reaper_assist);
        g.hud.showCallout('FREED ALLY ASSIST // REAPER!', 'Unmuzzled Melon-Grove Reaper Strafe-Fires on Taro Hydra!', '#6effb0');
      }
      // Beat 1b: Hydra crown-crack plea at <= 18% HP after umbilicals severed
      if (severed >= 2 && !h._c7LowCrownBark && h.hp <= maxHp * 0.18) {
        h._c7LowCrownBark = true;
        g.hud.world?.spawnWorldBark?.(h, '❖ ONE MORE BLOW TO THE CROWN—END THE HUM!!', 'free', 3.0);
      }
    }
    if ((dir._c7CameoT || 0) > 0 && g.mantis) {
      dir._c7CameoT -= dt;
      if (h?.isAlive && dir._c7CameoT > 0) {
        g.mantis.yaw = Math.atan2(h.x - g.mantis.x, h.z - g.mantis.z);
        updateTitanAnimation(g.mantis, dt, null);
        if (dir._c7CameoT <= 2.6 && dir._c7CameoT > 1.4) {
          getMuzzleWorld(g.mantis, _camStart);
          _camEnd.set(h.x, 11.0 + (h.y || 0), h.z);
          g.fx.setBeam(3, true, _camStart, _camEnd, g.resolver.clockTime, 0x4ee878, 0xf2ffb8, 1.08);
          if (!dir._c7ReaperHitDone && dir._c7CameoT <= 2.35) {
            dir._c7ReaperHitDone = true;
            const turret = g.city?.buildings?.find((/** @type {any} */ b) => b.kind === 'proto_warframe_turret' && !isCampBldDown(b));
            if (turret) g.city.damageArea(turret.x, turret.z, 12.0, 3, 520);
            h.hp = Math.max(1, h.hp - 170);
            h.balance = Math.min(h.spec.maxBalance, h.balance + 32);
            h.hitShudder = 0.85;
            g.fx.ring(h.x, h.z, 2.0, 16.0, 0x62ffba, 0.52);
            g.fx.burst(h.x, 10.5, h.z, { count: 20, colors: [0x62ffba, 0xecff96, 0xffffff], speed: 20, size: 0.65, life: 0.5 });
            g.pixel?.pulseWorldLight?.(h.x, 10.5, h.z, 0x62ffba, 1.5);
            g.soulsCam.addShake(0.88);
            g.audio.playBeamIgnition?.('melon_mint_mantis');
          }
        } else {
          g.fx.setBeam(3, false);
        }
      } else {
        dir._c7CameoT = 0;
        g.fx.setBeam(3, false);
        g.mantis.rig.root.visible = false;
        g.mantis.hp = 0;
        g.mantis.phase = 'ko';
        g.mantis.x = 960;
        g.mantis.z = 960;
      }
    }
    // Beat 2: Freed Glacier Parfait Cryo Cover + Clean Herd Hatch Escape during Bulkhead Hold!
    if (dir.phase === 'bulkhead_hold' && g.yeti) {
      dir._c7HoldWaitT = (dir._c7HoldWaitT || 0) + dt;
      if (!dir._c7YetiCameo && (dir._c7HoldWaitT >= 0.85 || dir._bulkheadHolding)) {
        dir._c7YetiCameo = true;
        dir._c7YetiPulseT = 0;
        dir._herdEscaped = 0;
        dir._herdTotal = 0;
        for (const m of g.minions?.pool || []) {
          /** @type {any} */ (m)._escapedHatch = false;
          if (m.owner === g.player && m.isAlive) dir._herdTotal++;
        }
        g.yeti.resetAt(-8.0, -28.0, 0.35);
        g.yeti._restraintMode = null;
        g.yeti.boil = 85;
        g.yeti.rig.root.visible = true;
        updateTitanAnimation(g.yeti, 1 / 60, null);
        if (g.mantis) {
          g.mantis.resetAt(-14.0, -10.0, 0.52);
          g.mantis._restraintMode = null;
          g.mantis.boil = 85;
          g.mantis.rig.root.visible = true;
          updateTitanAnimation(g.mantis, 1 / 60, null);
          g.fx.ring(-14.0, -10.0, 1.8, 13.5, 0x62ffba, 0.5);
          g.hud.world?.spawnWorldBark?.(g.mantis, '★ RIDGE CLEAR—GET THEM OUT!!', 'free', 3.2);
        }
        const bobaCub = g.minions?.pool?.find((/** @type {any} */ c) => !c.isAlive && c.spec.parentTitanId === 'boba_basilisk');
        if (bobaCub) {
          bobaCub.campaignTeam = 'ally';
          bobaCub.spawnNear(g.player, 37.0, -51.5, 0.2);
          dir._herdTotal++;
          g.hud.world?.spawnWorldBark?.(bobaCub, '★ BOBAS CLEAR — TO THE MEADOW!!', 'ally', 2.8);
        }
        for (const m of g.minions?.pool || []) {
          if (m.owner === g.player && m.isAlive) {
            /** @type {any} */ (m)._escapingHatch = true;
            /** @type {any} */ (m)._escapedMid = false;
          }
        }
        g.fx.ring(-14, -34, 2.0, 15.0, 0x7ef4ff, 0.55);
        g.audio.playRoar('yogurt_yeti', 0.92);
        g.hud.world?.spawnWorldBark?.(g.yeti, '★ HOLD THE HATCH! NOBODY TOUCHES THESE CUBS!', 'free', 3.4);
        if (cuts.allies_ridge) dir.cutIn?.trigger?.(cuts.allies_ridge);
        g.hud.showCallout('FREED ALLIES ON THE RIDGE!', 'Glacier & Reaper Covering the Slope While You Hold the Hatch!', '#7ef4ff');
      }
      updateTitanAnimation(g.yeti, dt, null);
      if (g.mantis?.rig?.root?.visible) updateTitanAnimation(g.mantis, dt, null);
      // Usher escaping cubs OUTWARD from the Nursery Bay past Banquet's braced shell onto the snowy slope synced to holdFrac!
      const holdingHatch = g.player?.isAlive && Math.hypot(g.player.x - 38.0, g.player.z - -61.0) <= 18.0;
      const holdFrac = clamp((dir._bulkheadHoldTime || 0) / 3.5, 0, 1);
      if (holdingHatch) {
        dir._c7GroanT = (dir._c7GroanT || 0) - dt;
        if (dir._c7GroanT <= 0) {
          dir._c7GroanT = 0.6;
          g.audio?.playStructuralGroan?.(holdFrac >= 0.45 ? 3 : 2, 38.0, -61.0, 'steel');
        }
        if (holdFrac >= 0.08 && !dir._c7PipHoldBark) {
          dir._c7PipHoldBark = true;
          const pip = g.minions?.pool?.find((/** @type {any} */ m) => m.owner === g.player && m.isAlive && m.spec.id === 'butterback');
          if (pip) {
            g.hud.world?.spawnWorldBark?.(pip, '★ DON’T STAY BEHIND, BANQUET—GO WITH US!', 'ally', 2.8);
            g.audio?.playPipVocal?.('chirp');
          }
        }
        if (holdFrac >= 0.5 && !dir._c7TabsHoldWarn) {
          dir._c7TabsHoldWarn = true;
          g.hud.world?.spawnWorldBark?.(g.player, '⚠ T.A.B.S.: SEAL CLOSING — 1.8s TO WELD LOCK!', 'tabs', 2.6);
        }
        if (Math.random() < dt * 9) {
          g.fx.burst(g.player.x, 12.5, g.player.z, { count: 6, colors: [0xffd866, 0xffffff, 0x6effb0], speed: 16, size: 0.48, life: 0.42 });
        }
        const remTime = Math.max(0.14, 3.5 - (dir._bulkheadHoldTime || 0));
        for (const m of g.minions?.pool || []) {
          if (m.owner !== g.player || !m.isAlive || /** @type {any} */ (m)._escapedHatch) continue;
          const ma = /** @type {any} */ (m);
          const tx = ma._escapedMid ? 24.0 + (m.flankSign || 1) * 3.0 : 37.0 + (m.flankSign || 1) * 2.5;
          const tz = ma._escapedMid ? 26.0 + (m.index % 3) * 2.0 : -40.0 + (m.index % 3) * 2.0;
          const dx = tx - m.x;
          const dz = tz - m.z;
          const d = Math.hypot(dx, dz) || 1;
          if (!ma._escapedMid && d <= 5.5) {
            ma._escapedMid = true;
          } else if ((ma._escapedMid && d <= 6.0) || holdFrac >= 0.94) {
            ma._escapedHatch = true;
            dir._herdEscaped = (dir._herdEscaped || 0) + 1;
            g.fx.ring(m.x, m.z, 1.4, 11.5, 0x72ffc0, 0.48);
            if (!dir._escapeWaveCheerDone) {
              dir._escapeWaveCheerDone = true;
              g.audio?.playPipVocal?.('cheer');
            }
            const spId = m.spec.parentTitanId || m.spec.id;
            const escLine =
              spId === 'sandwich_tortoise' ? '★ WE MADE IT TO THE SNOW!'
              : spId === 'melon_mint_mantis' ? '*CHIRP!!* SNOW AIR!'
              : spId === 'yogurt_yeti' ? '*GROWF!!* COLD HOME!'
              : '*SQUEAK!!* FREE SKY!';
            g.hud.world?.spawnWorldBark?.(m, escLine, 'ally', 2.6);
          } else {
            const moveSpd = Math.max(24.0, (d / remTime) * 1.18);
            m.x += (dx / d) * moveSpd * dt;
            m.z += (dz / d) * moveSpd * dt;
            m.yaw = Math.atan2(dx, dz);
          }
        }
      }
    }
  }
}

/**
 * Resolve a pool minion slot for Campaign wave spawns, allowing `isEliteAlpha` to upgrade an already-active enemy slot.
 * @param {any} game @param {any} sp @param {Set<any>} picked
 */
export function resolveBroodSlot(game, sp, picked) {
  const cands = game.minions.pool.filter((/** @type {any} */ c) => c.spec.parentTitanId === sp.id && !picked.has(c));
  const dead = cands.find((/** @type {any} */ c) => !c.isAlive && c.campaignTeam !== 'ally' && c.owner !== game.player);
  if (dead) return dead;
  return sp.isEliteAlpha ? cands.find((/** @type {any} */ c) => c.campaignTeam === 'enemy') || null : null;
}

/**
 * Return up to 4 world-space objective beacons for `HudWorldOverlay` so players never hunt blindly for campaign targets!
 * @param {any} dir
 * @returns {Array<{ wx: number, wy: number, wz: number, label: string, color: string }>}
 */
/** @param {any} dir @param {boolean} [onlyPounce=false] */
export function executeHerdShieldRally(dir, onlyPounce = false) {
  const g = dir.game;
  const p = g.player;
  if (!p?.isAlive) return;
  if (!onlyPounce && dir.herdShieldCd > 0) {
    g.hud.showCallout('HERD SHIELD RECHARGING', `Ready in ${dir.herdShieldCd.toFixed(1)}s — Combo Finishers trigger free Pack Pounce!`, '#ffe27a');
    return;
  }
  const allies = g.minions.pool.filter((/** @type {any} */ m) => m.owner === p);
  /** @type {{ x: number, z: number, name: string, ref?: any, bld?: any } | null} */
  let target = null;
  const liveRival = g.rivals.find((/** @type {any} */ r) => r.isAlive);
  if (liveRival) target = { x: liveRival.x, z: liveRival.z, name: liveRival.spec.name, ref: liveRival };
  else {
    const enemyMinion = g.minions.pool.find((/** @type {any} */ m) => m.isAlive && m.owner && m.owner !== p);
    if (enemyMinion) target = { x: enemyMinion.x, z: enemyMinion.z, name: enemyMinion.spec.name, ref: enemyMinion };
    else target = resolveHerdObjectiveTarget(g, p);
  }
  for (const m of allies) {
    if (!m.isAlive && !onlyPounce) {
      if ((m._reviveBlockedUntil || 0) <= dir.courseElapsed) {
        m.campaignTeam = 'ally';
        m.spawnNear(p, p.x + (m.flankSign || 1) * 6.5, p.z + 2.5, p.yaw);
        m._reviveBlockedUntil = dir.courseElapsed + 10.0;
      } else continue;
    }
    if (!m.isAlive) continue;
    if (!onlyPounce) {
      m.hp = Math.min(m.spec.maxHp, m.hp + Math.round(m.spec.maxHp * 0.65));
      m._herdShieldTimer = 2.6;
      g.fx.ring(m.x, m.z, 0.8, 6.2, 0xffdf6b, 0.52);
    }
    if (target) {
      const dx = target.x - m.x;
      const dz = target.z - m.z;
      const d = Math.hypot(dx, dz) || 1;
      m.yaw = Math.atan2(dx, dz);
      if (d > 14.0 && (target.ref || target.bld)) {
        m._pounceChaseT = 1.25;
        m._pounceTarget = target.ref || target.bld;
        m.phase = 'idle';
        m.phaseTime = 0;
      } else {
        m.vx = (dx / d) * 34.0;
        m.vz = (dz / d) * 34.0;
        m.phase = 'active';
        m.phaseTime = 0;
        m.phaseDur = m.spec.activeDur * 1.45;
      }
      m._syncPounceActive = true;
      m.strikeDealt = false;
      m.slashSpawned = false;
      m.attackCooldown = 0;
      g.fx.ring(m.x, m.z, 0.9, 6.0, m.spec.slashColor, 0.36);
    }
  }
  if (onlyPounce) return;
  dir.herdShieldCd = 13.0;
  p.hp = Math.min(p.spec.maxHp, p.hp + 110);
  p.stamina = Math.min(p.spec.maxStamina, p.stamina + 24);
  p.boil = clamp(p.boil + 22 * TUNE.boilMul, 0, 100);
  p.balance = Math.max(0, p.balance - 28);
  g.fx.ring(p.x, p.z, 1.8, 13.8, 0xffd85c, 0.52);
  g.fx.burst(p.x, 5.2, p.z, { count: 14, colors: [0xffe478, 0x8effb8, 0xffb84d], speed: 14, size: 0.55, life: 0.48 });
  g.audio.playHerdRallyHorn();
  g.audio.playPipVocal?.('cheer');
  g.audio.playRoar('sandwich_tortoise', 0.85);
  g.hud.showCallout('HERD SHIELD & PACK POUNCE!', '75% Brood DR (2.6s) • +110 HP / +22 Boil — Never Devour the Young!', '#ffe066');
}

export function getCampaignObjectiveBeacons(dir) {
  if (!dir?.active || dir.phase === 'inactive' || dir.phase === 'failed' || dir.phase === 'outro_comic' || dir.phase === 'dossier') {
    return [];
  }
  const g = dir.game;
  const p = g.player;
  const blds = g.city?.buildings || [];
  const num = dir.courseNum;

  if (num === 7 && dir.phase === 'bulkhead_hold') {
    return [{ wx: 38.0, wy: 15.5, wz: -61.0, label: 'HOLD NURSERY HATCH [F]', color: '#6effb0' }];
  }

  /** @type {{ kinds: string[] | null, label: string, color: string } | null} */
  let filter = null;
  if (num === 1 && dir.phase === 'facilities') {
    filter = { kinds: ['mock_block', 'power_substation', 'radar_mast'], label: 'TARGET', color: '#ffd866' };
  } else if (num === 2 && dir.phase === 'facilities') {
    const seaOpen = Boolean(g.arenaEnv?.setpieces?.campSet?.seawallOpen);
    filter = { kinds: seaOpen ? ['seawall_gate', 'cryo_warehouse'] : ['seawall_gate'], label: 'SEAWALL', color: '#7ef4ff' };
  } else if (num === 2 && dir.phase === 'siege_core') {
    filter = { kinds: ['desalination_tower'], label: 'DESAL TOWER', color: '#64f4ff' };
  } else if (num === 3 && (dir.phase === 'combat' || dir.phase === 'facilities')) {
    filter = { kinds: ['cloning_vat'], label: 'CLONE VAT', color: '#6effa4' };
  } else if (num === 5 && dir.phase === 'facilities') {
    filter = { kinds: ['power_substation'], label: 'TESLA PYLON', color: '#ff9654' };
  } else if (num === 7 && dir._umbilicalsSevered < 2) {
    filter = { kinds: ['ark_umbilical_pylon'], label: 'UMBILICAL', color: '#7dffca' };
  }
  /** @type {{ kinds: string[], label: string, wx?: number, wy?: number, wz?: number } | null} */
  let bonusFilter = null;
  if (!dir.bonusDone) {
    if (num === 1) bonusFilter = { kinds: [], label: '★ BONUS: RELAY EMP [F]', wx: 0, wy: 12.5, wz: 0 };
    else if (num === 2 && dir.phase === 'siege_core') bonusFilter = { kinds: ['cryo_warehouse'], label: '★ BONUS CRYO' };
    else if (num === 3) bonusFilter = { kinds: [], label: '★ BONUS: BIO-SUMP [F]', wx: 0, wy: 5.5, wz: 0 };
    else if (num === 4) {
      const c4Cable = g.arenaEnv?.setpieces?.campSet?.cables?.find((/** @type {any} */ c) => !c.snapped);
      if (c4Cable) bonusFilter = { kinds: [], label: '★ BONUS: SNAP CABLE [F]', wx: c4Cable.x, wy: 14.0, wz: 0 };
      else bonusFilter = { kinds: ['suspension_pylon'], label: '★ BONUS PYLON' };
    } else if (num === 5) bonusFilter = { kinds: ['nursery_pen'], label: '★ BONUS PEN' };
    else if (num === 6) {
      const cs = g.arenaEnv?.setpieces?.campSet;
      if (cs?.trainActive) bonusFilter = { kinds: [], label: '★ BONUS: DERAIL SHUTTLE [F]', wx: 0, wy: 7.5, wz: clamp(cs.trainZ + 10.5, -45, 45) };
      else bonusFilter = { kinds: [], label: '★ BONUS: CALL SHUTTLE [F]', wx: p.x < 0 ? -12.5 : 12.5, wy: 5.2, wz: 0 };
    }
    else if (num === 7 && dir._umbilicalsSevered >= 2) bonusFilter = { kinds: ['proto_warframe_turret'], label: '★ BONUS TURRET' };
  } else if (num === 5 && (g.arenaEnv?.setpieces?.campSet?.freedPens?.size || 0) < 4) {
    bonusFilter = { kinds: ['nursery_pen'], label: '★ FREE PEN' };
  }
  if (!filter && !bonusFilter) return [];

  /** @type {Array<{ bldId?: string | number, wx: number, wy: number, wz: number, label: string, color: string, hpFrac?: number, d: number }>} */
  const cands = [];
  if (filter) {
    for (const bld of blds) {
      if (isCampBldDown(bld) || !filter.kinds?.includes(bld.kind)) continue;
      const hpFrac = getBuildingIntegrity(bld);
      const d = Math.hypot(bld.x - p.x, bld.z - p.z);
      cands.push({ bldId: bld.id ?? blds.indexOf(bld), wx: bld.x, wy: (bld.maxStandingH ?? bld.h) + 3.8, wz: bld.z, label: filter.label, color: filter.color, hpFrac, d });
    }
    cands.sort((a, b) => a.d - b.d);
  }
  /** @type {Array<{ bldId?: string | number, wx: number, wy: number, wz: number, label: string, color: string, hpFrac?: number }>} */
  const out = cands.slice(0, bonusFilter ? 3 : 4).map(({ bldId, wx, wy, wz, label, color, hpFrac }) => ({ bldId, wx, wy, wz, label, color, hpFrac }));
  if ((num === 3 || num === 2) && out.length === 0 && dir._waveMinions?.length) {
    for (const m of dir._waveMinions) {
      if (!m?.isAlive) continue;
      out.push({ wx: m.x, wy: 10.5, wz: m.z, label: m._isEliteAlpha ? 'BROOD ALPHA' : num === 2 ? 'GUARD' : 'GUARDIAN', color: num === 2 ? '#7ef4ff' : '#6effa4' });
      if (out.length >= 4) break;
    }
  }
  if (bonusFilter) {
    if (typeof bonusFilter.wx === 'number') {
      out.push({ wx: bonusFilter.wx, wy: bonusFilter.wy ?? 6.0, wz: bonusFilter.wz ?? 0, label: bonusFilter.label, color: '#ffe46c' });
    } else {
      let bestB = null;
      let bestD = Infinity;
      const freedPens = g.arenaEnv?.setpieces?.campSet?.freedPens;
      for (const bld of blds) {
        if (isCampBldDown(bld) || freedPens?.has?.(bld) || !bonusFilter.kinds.includes(bld.kind)) continue;
        const d = Math.hypot(bld.x - p.x, bld.z - p.z);
        if (d < bestD) {
          bestD = d;
          bestB = bld;
        }
      }
      if (bestB) {
        const hpFrac = getBuildingIntegrity(bestB);
        out.push({ wx: bestB.x, wy: (bestB.maxStandingH ?? bestB.h) + 4.0, wz: bestB.z, label: bonusFilter.label, color: '#ffe46c', hpFrac });
      }
    }
  }
  return out;
}
