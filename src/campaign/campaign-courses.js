// @ts-check
/**
 * Wild Harvest — Seven-Course Encounter Scripting, Persistence & Herd Shield Mechanics (`src/campaign/campaign-courses.js`).
 * Implements bespoke mission choreography across all 7 Campaign Courses (`course_1` .. `course_7`) with zero 4-way fights
 * (strictly `1v0` facilities, `1vPack` prototype broods, `1v1` rival flagships, and `1v2` max in Course 6).
 */
import { clamp } from '../core/util.js';
import { TUNE } from '../core/tune.js';
import { updateTitanAnimation } from '../titans/anim.js';
import { ARENA_SPECS } from '../world/arenas.js';
import { COURSE_COMIC_BUNDLES } from './comic-data-late.js';

const STORAGE_KEY = 'wild-harvest-campaign-v1';

/**
 * Load persistent Campaign unlock & completion progress from `localStorage`.
 * @returns {{ unlockedCourse: number, clearedCourses: number[] }}
 */
export function loadCampaignProgress() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      const unlocked = clamp(Number(parsed?.unlockedCourse) || 1, 1, 7);
      const cleared = Array.isArray(parsed?.clearedCourses)
        ? parsed.clearedCourses.map(Number).filter((n) => n >= 1 && n <= 7)
        : [];
      return { unlockedCourse: unlocked, clearedCourses: cleared };
    }
  } catch {
    /* ignore storage restrictions */
  }
  return { unlockedCourse: 1, clearedCourses: [] };
}

/**
 * Mark `courseNum` (`1..7`) cleared and unlock `courseNum + 1` in `localStorage`.
 * @param {number} courseNum
 * @returns {{ unlockedCourse: number, clearedCourses: number[] }}
 */
export function recordCourseCleared(courseNum) {
  const cur = loadCampaignProgress();
  const clearedSet = new Set(cur.clearedCourses);
  clearedSet.add(courseNum);
  const next = {
    unlockedCourse: clamp(Math.max(cur.unlockedCourse, courseNum + 1), 1, 7),
    clearedCourses: Array.from(clearedSet).sort((a, b) => a - b),
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    /* ignore storage restrictions */
  }
  return next;
}

/**
 * Count demolished or heavily fractured (>45% broken cells) buildings, optionally filtered by `kind`.
 * @param {any} city
 * @param {string[] | null} [kinds=null]
 * @returns {number}
 */
export function countDemolishedBuildings(city, kinds = null) {
  let count = 0;
  for (const bld of city.buildings) {
    if (kinds && !kinds.includes(bld.kind)) continue;
    if (bld.destroyed || bld.volatileTriggered) {
      count++;
      continue;
    }
    if (bld.cells && bld.cells.length > 0) {
      let broken = 0;
      for (let i = 0; i < bld.cells.length; i++) {
        if (bld.cells[i].stage >= 2) broken++;
      }
      if (broken >= Math.max(1, Math.ceil(bld.cells.length * 0.45))) {
        count++;
      }
    }
  }
  return count;
}

/**
 * Park an unused Titan off-stage and dormant so it can serve as a non-respawning brood owner or reserve drop.
 * @param {any} titan
 */
function parkDormantTitan(titan) {
  titan.hp = 0;
  titan.phase = 'ko';
  titan.x = 960;
  titan.z = 960;
  titan.rig.root.visible = false;
}

/**
 * Spawn allied Herd Juveniles (`owner = game.player`) beside Banquet Shell.
 * @param {any} game
 * @param {KB.TitanId[]} allyParentIds
 */
export function spawnAlliedHerdBrood(game, allyParentIds) {
  game.minions.reset([]);
  const p = game.player;
  allyParentIds.forEach((pid, idx) => {
    const m = game.minions.pool.find((/** @type {any} */ c) => c.spec.parentTitanId === pid);
    if (!m) return;
    const ang = p.yaw + (idx === 0 ? 1.15 : idx === 1 ? -1.15 : 2.35);
    const ox = p.x + Math.sin(ang) * 7.4;
    const oz = p.z + Math.cos(ang) * 7.4;
    m.spawnNear(p, ox, oz, p.yaw);
  });
}

/**
 * Spawn an enemy Mini-Titan brood wave owned by an off-stage dormant Titan so they cooperate without auto-respawning.
 * @param {any} game
 * @param {any} dormantOwner
 * @param {Array<{ id: KB.TitanId, x: number, z: number }>} spawns
 * @returns {any[]}
 */
export function spawnEnemyBroodWave(game, dormantOwner, spawns) {
  parkDormantTitan(dormantOwner);
  /** @type {any[]} */
  const spawned = [];
  for (const sp of spawns) {
    const m = game.minions.pool.find((/** @type {any} */ c) => c.spec.parentTitanId === sp.id && c.owner !== game.player);
    if (!m) continue;
    m.spawnNear(dormantOwner, sp.x, sp.z, 0);
    game.fx.ring(sp.x, sp.z, 1.1, 6.8, m.spec.slashColor, 0.45);
    game.fx.dustPlume(sp.x, sp.z, 7, 6.4);
    spawned.push(m);
  }
  game.soulsCam.addShake(0.65);
  game.audio.playCollapse(0.8);
  return spawned;
}

/**
 * Drop or stage an Apex Rival Titan into the active campaign encounter (`1v1` or staggered `1v2`).
 * @param {any} game
 * @param {any} boss
 * @param {{ x: number, z: number, hpScale: number, appendToRivals?: boolean, ringColor?: number }} opts
 */
export function deployCampaignBoss(game, boss, opts) {
  if (opts.appendToRivals && game.rivals.length > 0 && !game.rivals.includes(boss)) {
    game.rivals = [...game.rivals, boss];
  } else {
    game.rivals = [boss];
  }
  game._syncActiveRoster();
  const faceYaw = Math.atan2(game.player.x - opts.x, game.player.z - opts.z);
  boss.resetAt(opts.x, opts.z, faceYaw);
  boss.hp = Math.max(1, Math.round(boss.spec.maxHp * opts.hpScale));
  boss.rig.root.visible = true;
  updateTitanAnimation(boss, 1 / 60, null);

  game.rival = game.rivals.find((/** @type {any} */ r) => r.isAlive) || boss;
  game.player._preferredTarget = game.rival;
  game._prevAlive = game.activeRoster.map((/** @type {any} */ f) => f.isAlive);
  if (game.rivals[0] === boss) game.aiA.reset();
  if (game.rivals[1] === boss) game.aiB.reset();

  game.fx.ring(opts.x, opts.z, 2.2, 16.5, opts.ringColor || 0x6af4ff, 0.55);
  game.fx.dustPlume(opts.x, opts.z, 14, 12.0);
  game.soulsCam.addShake(1.1);
  game.audio.playCollapse(0.95);
  game.audio.playRoar(boss.spec.id, 1.05);
}

/**
 * Execute Course 5–7 `[T]` **Herd Shield & Synchronized Pack Pounce** (replaces Culinary Feast devour after collar break!).
 * @param {import('./campaign-director.js').CampaignDirector} dir
 * @param {boolean} [onlyPounce=false]
 */
export function executeHerdShieldRally(dir, onlyPounce = false) {
  const g = dir.game;
  const p = g.player;
  if (!p?.isAlive) return;

  const allies = g.minions.pool.filter((/** @type {any} */ m) => m.owner === p);
  /** @type {{ x: number, z: number, name: string } | null} */
  let target = null;
  const liveRival = g.rivals.find((/** @type {any} */ r) => r.isAlive);
  if (liveRival) {
    target = { x: liveRival.x, z: liveRival.z, name: liveRival.spec.name };
  } else {
    const enemyMinion = g.minions.pool.find((/** @type {any} */ m) => m.isAlive && m.owner && m.owner !== p);
    if (enemyMinion) target = { x: enemyMinion.x, z: enemyMinion.z, name: enemyMinion.spec.name };
  }

  for (const m of allies) {
    if (!m.isAlive && !onlyPounce && dir.herdShieldCd <= 0) {
      m.spawnNear(p, p.x + (m.flankSign || 1) * 6.5, p.z + 2.5, p.yaw);
    }
    if (!m.isAlive) continue;
    if (!onlyPounce && dir.herdShieldCd <= 0) {
      m.hp = m.spec.maxHp;
      g.fx.ring(m.x, m.z, 0.8, 5.6, 0xffdf6b, 0.45);
    }
    if (target) {
      const dx = target.x - m.x;
      const dz = target.z - m.z;
      const d = Math.hypot(dx, dz) || 1;
      m.yaw = Math.atan2(dx, dz);
      m.vx = (dx / d) * 25.0;
      m.vz = (dz / d) * 25.0;
      m.phase = 'active';
      m.phaseTime = 0;
      m.phaseDur = m.spec.activeDur * 1.4;
      m.strikeDealt = false;
      m.slashSpawned = false;
      m.attackCooldown = 0;
      g.fx.ring(m.x, m.z, 0.9, 6.0, m.spec.slashColor, 0.36);
    }
  }

  if (onlyPounce) return;

  if (dir.herdShieldCd > 0) {
    g.hud.showCallout(
      'PACK SYNC-POUNCE!',
      `Herd Shield Recharging (${dir.herdShieldCd.toFixed(1)}s)`,
      '#ffe27a'
    );
    return;
  }

  dir.herdShieldCd = 8.5;
  p.hp = Math.min(p.spec.maxHp, p.hp + 150);
  p.stamina = Math.min(p.spec.maxStamina, p.stamina + 30);
  p.boil = clamp(p.boil + 24 * TUNE.boilMul, 0, 100);
  p.balance = Math.max(0, p.balance - 22);

  g.fx.ring(p.x, p.z, 1.8, 13.8, 0xffd85c, 0.52);
  g.fx.burst(p.x, 5.2, p.z, {
    count: 14,
    colors: [0xffe478, 0x8effb8, 0xffb84d],
    speed: 14,
    size: 0.55,
    life: 0.48,
  });
  g.audio.playRoar('sandwich_tortoise', 0.92);
  g.hud.showCallout(
    'HERD SHIELD & PACK POUNCE!',
    'Brood Protected (+150 HP / +24 Boil) — Never Devour the Young!',
    '#ffe066'
  );
}

/** @type {Record<number, { arenaId: KB.ArenaId, spawnZ: number, bannerTitle: string, bannerSub: string, courseHud: string, leashHud: string, feral: boolean }>} */
export const COURSE_STAGE_META = {
  1: {
    arenaId: 'atoll_proving_ground',
    spawnZ: 36.0,
    bannerTitle: 'COURSE 1 // YIELD CALIBRATION',
    bannerSub: 'Atoll Proving Ground • Smash 6 Target Blocks & Collar Pylons',
    courseHud: 'COURSE 1 // ATOLL PROVING GROUND',
    leashHud: 'NEURAL LEASH: 99.4% LOCKED',
    feral: false,
  },
  2: {
    arenaId: 'coastal_agro_port',
    spawnZ: 43.0,
    bannerTitle: 'COURSE 2 // SUPPLY CHAIN ADJUSTMENT',
    bannerSub: 'Boreal Desalination Port • Breach Seawall & Crush Twin Cryo-Towers',
    courseHud: 'COURSE 2 // BOREAL DESALINATION PORT',
    leashHud: 'NEURAL LEASH: 97.8% JAMMING RADIO',
    feral: false,
  },
  3: {
    arenaId: 'subterranean_hatchery',
    spawnZ: 32.0,
    bannerTitle: 'COURSE 3 // PRUNING THE BATCH',
    bannerSub: 'Subterranean Hatchery • Shatter 8 Cloning Vats & Guardian Broods',
    courseHud: 'COURSE 3 // CLONING HATCHERY 09',
    leashHud: 'NEURAL LEASH: 89.4% STRAINED',
    feral: false,
  },
  4: {
    arenaId: 'dmz_strait_bridge',
    spawnZ: 34.0,
    bannerTitle: 'COURSE 4 // COUNTER-SERVICE',
    bannerSub: 'DMZ Strait Bridge • Defeat Flagship Melon-Grove Reaper (1v1)',
    courseHud: 'COURSE 4 // DMZ STRAIT BRIDGE',
    leashHud: 'NEURAL LEASH: 74.2% OVERCLOCKED',
    feral: false,
  },
  5: {
    arenaId: 'capital_processing_citadel',
    spawnZ: 12.0,
    bannerTitle: 'COURSE 5 // REFUSAL OF HARVEST ROUTING',
    bannerSub: 'Collar Severed! Press [T] for Herd Shield • Smash 4 Tesla Substations',
    courseHud: 'COURSE 5 // CAPITAL SLAUGHTERHOUSE',
    leashHud: 'COLLAR: SEVERED // [T] HERD SHIELD',
    feral: true,
  },
  6: {
    arenaId: 'wasteland_ark_railyard',
    spawnZ: 34.0,
    bannerTitle: 'COURSE 6 // SCORCHED PANTRY',
    bannerSub: 'Ash-Wasteland Ark Railyard • Survive Staggered 1v2 Coalition Kill-Team',
    courseHud: 'COURSE 6 // ARK RAIL TERMINUS',
    leashHud: 'HERD ALPHA // [T] HERD SHIELD',
    feral: true,
  },
  7: {
    arenaId: 'green_ark_blastgates',
    spawnZ: 36.0,
    bannerTitle: 'COURSE 7 // THE LAST TABLE',
    bannerSub: 'Project Green Ark Gates • Sever 2 Geothermal Umbilicals & Defeat Taro Hydra',
    courseHud: 'COURSE 7 // PROJECT GREEN ARK',
    leashHud: 'LAST SURFACE STAND // [T] HERD SHIELD',
    feral: true,
  },
};

/**
 * Configure arena, protagonist Banquet Shell, companion/enemy broods, and initial phase for Course `num` (`1..7`).
 * @param {import('./campaign-director.js').CampaignDirector} dir
 * @param {number} num
 */
export function stageCourseArenaAndActors(dir, num) {
  const g = dir.game;
  const meta = COURSE_STAGE_META[num] || COURSE_STAGE_META[1];
  const ar = ARENA_SPECS[meta.arenaId];

  g.battleMode = 'campaign';
  g.city.setArena(ar.id);
  g.pixel.applyArenaLighting(ar.lighting);

  g.player = g.tortoise;
  g.rivals = [g.yeti];
  g.rival = g.yeti;
  g._syncActiveRoster();
  g.resetMatch();

  parkDormantTitan(g.yeti);
  parkDormantTitan(g.basilisk);
  parkDormantTitan(g.mantis);
  g.rivals = [];
  g._syncActiveRoster();

  g.player.resetAt(0, meta.spawnZ, Math.PI);
  updateTitanAnimation(g.player, 1 / 60, null);
  g._prevAlive = [true];
  g.hud.clearCallouts();

  dir.collarSevered = meta.feral;
  dir.herdShieldCd = 0;
  dir.objEl.classList.toggle('feral-broken', meta.feral);
  dir.elCourse.textContent = meta.courseHud;
  dir.elLeash.textContent = meta.leashHud;
  dir.elLeash.classList.remove('warn');

  if (num === 1) {
    dir.targetFacilities = 6;
    dir.allowSoloCombat = true;
    g.minions.reset([g.player]);
    dir.elMain.textContent = 'PHASE I — DEMOLISH MOCK BLOCKS & PYLONS: 0 / 6';
  } else if (num === 2) {
    dir.targetFacilities = 4;
    dir.allowSoloCombat = true;
    g.minions.reset([g.player]);
    dir.elMain.textContent = 'ZONE A — BREACH SEAWALL GATES & SILOS: 0 / 4';
  } else if (num === 3) {
    dir.targetFacilities = 8;
    dir.allowSoloCombat = true;
    g.minions.reset([g.player]);
    dir._waveMinions = spawnEnemyBroodWave(g, g.mantis, [
      { id: 'melon_mint_mantis', x: -14.0, z: 4.0 },
      { id: 'boba_basilisk', x: 14.0, z: 4.0 },
    ]);
    dir.elMain.textContent = 'SHATTER CLONING VATS: 0 / 8 • CLEAR BROODS';
  } else if (num === 4) {
    dir.targetFacilities = 0;
    dir.allowSoloCombat = false;
    deployCampaignBoss(g, g.mantis, { x: 0, z: -30.0, hpScale: 0.9, ringColor: 0x62ffba });
    g.minions.reset([g.player, g.mantis]);
    dir.elMain.textContent = '1v1 APEX CLASH — DEFEAT MELON-GROVE REAPER';
  } else if (num === 5) {
    dir.targetFacilities = 4;
    dir.allowSoloCombat = true;
    spawnAlliedHerdBrood(g, ['sandwich_tortoise', 'melon_mint_mantis']);
    dir.elMain.textContent = 'PHASE I — SMASH 4 TESLA RESTRAINT PYLONS: 0 / 4';
  } else if (num === 6) {
    dir.targetFacilities = 0;
    dir.allowSoloCombat = false;
    spawnAlliedHerdBrood(g, ['sandwich_tortoise', 'melon_mint_mantis']);
    deployCampaignBoss(g, g.mantis, { x: 4.0, z: -28.0, hpScale: 0.82, ringColor: 0x62ffba });
    dir.elMain.textContent = 'ARK RAIL GAUNTLET — DEFEAT PAIN-MUZZLED REAPER (1v1)';
  } else if (num === 7) {
    dir.targetFacilities = 2;
    dir.allowSoloCombat = false;
    spawnAlliedHerdBrood(g, ['sandwich_tortoise', 'melon_mint_mantis', 'yogurt_yeti']);
    deployCampaignBoss(g, g.basilisk, { x: 0, z: -30.0, hpScale: 1.0, ringColor: 0xc28cff });
    dir.elMain.textContent = 'SEVER 2 ARK UMBILICAL PYLONS (0/2) & DEFEAT TARO HYDRA';
  }

  g.soulsCam.snapTo(g.player, g.rivals);
  g.pixel.syncOrthoFrustumAndSnap();
}

/**
 * Step live mission objectives, wave transitions, environmental hazards, and boss triggers for Courses 1–7.
 * @param {import('./campaign-director.js').CampaignDirector} dir
 * @param {number} dt
 */
export function stepLiveCourseEncounter(dir, dt) {
  const g = dir.game;
  const num = dir.courseNum;
  const cuts = COURSE_COMIC_BUNDLES[/** @type {1|2|3|4|5|6|7} */ (num)].cutIns;

  // Keep `game.rival` pointed at a living rival during staggered `1v2`
  if (g.rivals.length > 0 && (!g.rival || !g.rival.isAlive)) {
    const nextAlive = g.rivals.find((/** @type {any} */ r) => r.isAlive);
    if (nextAlive) {
      g.rival = nextAlive;
      g.player._preferredTarget = nextAlive;
    }
  }

  if (!dir._startCutinShown && dir.phaseTimer >= 0.45) {
    dir._startCutinShown = true;
    const firstCut = cuts.start || cuts.beachhead || cuts.collar_free;
    if (firstCut) dir.cutIn.trigger(firstCut);
  }

  // ---- COURSE 1: Atoll Proving Ground ----
  if (num === 1) {
    if (dir.phase === 'facilities') {
      dir.destroyedFacilities = Math.min(6, countDemolishedBuildings(g.city, null));
      dir.elMain.textContent = `PHASE I — DEMOLISH MOCK BLOCKS & PYLONS: ${dir.destroyedFacilities} / 6`;
      if (!dir._halfCutinShown && dir.destroyedFacilities >= 3 && dir.destroyedFacilities < 6) {
        dir._halfCutinShown = true;
        dir.cutIn.trigger(cuts.half_facilities);
      }
      if (dir.destroyedFacilities >= 6) {
        dir.phase = 'minions';
        dir.phaseTimer = 0;
        dir.cutIn.trigger(cuts.phase2_minions);
        g.hud.showCallout('PHASE II // BATCH PRUNING', 'Foreign Prototype Mini-Titans Released!', '#ffd35c');
        dir._waveMinions = spawnEnemyBroodWave(g, g.yeti, [
          { id: 'yogurt_yeti', x: -11.5, z: -33.0 },
          { id: 'boba_basilisk', x: 0.0, z: -36.5 },
          { id: 'melon_mint_mantis', x: 11.5, z: -33.0 },
        ]);
      }
    } else if (dir.phase === 'minions') {
      const total = dir._waveMinions.length || 3;
      const culled = dir._waveMinions.filter((m) => !m.isAlive).length;
      dir.elMain.textContent = `PHASE II — CULL FOREIGN PROTOTYPE BROOD: ${culled} / ${total}`;
      if (!dir._hesitationShown && culled >= 1 && culled < total) {
        dir._hesitationShown = true;
        dir.cutIn.trigger(cuts.hesitation_seed);
        dir.elLeash.textContent = 'NEURAL LEASH: 98.1% (GAIN +12%)';
        dir.elLeash.classList.add('warn');
      }
      if (culled >= total) {
        dir.phase = 'specimen_boss';
        dir.allowSoloCombat = false;
        deployCampaignBoss(g, g.yeti, { x: 0, z: -31.0, hpScale: 0.65 });
        dir.cutIn.trigger(cuts.phase3_specimen);
        g.hud.showStandoffBanner('FINAL CALIBRATION // CAPTIVE SPECIMEN', 'Defeat Captured Boreal Glacier Parfait (1v1)');
        dir.elMain.textContent = 'FINAL TRIAL — NEUTRALIZE CAPTIVE BOREAL SPECIMEN (1v1)';
      }
    } else if (dir.phase === 'specimen_boss' && !g.yeti.isAlive && !g.powerDirector.active) {
      dir.beginCourseVictory('YIELD CERTIFIED!', 'Course 1 Complete — Preparing Ministry Dossier...');
    }
    return;
  }

  // ---- COURSE 2: Boreal Coastal Desalination Port ----
  if (num === 2) {
    if (dir.phase === 'facilities') {
      const breached = Math.min(4, countDemolishedBuildings(g.city, ['seawall_gate', 'cryo_warehouse', 'container_stack']));
      dir.destroyedFacilities = breached;
      dir.elMain.textContent = `ZONE A — BREACH SEAWALL GATES & SILOS: ${breached} / 4`;
      if (!dir._halfCutinShown && breached >= 2 && breached < 4) {
        dir._halfCutinShown = true;
        dir.cutIn.trigger(cuts.radio_jam);
        dir.elLeash.textContent = 'NEURAL LEASH: 95.8% (DISTRESS BAND MUTED)';
        dir.elLeash.classList.add('warn');
      }
      if (breached >= 4) {
        dir.phase = 'siege_core';
        dir.phaseTimer = 0;
        dir.targetFacilities = 2;
        dir.cutIn.trigger(cuts.towers_exposed);
        g.hud.showCallout('SEAWALL BREACHED!', 'Demolish Twin Northern Desalination Towers & Guard Pack!', '#6af4ff');
        dir._waveMinions = spawnEnemyBroodWave(g, g.yeti, [
          { id: 'yogurt_yeti', x: -13.0, z: -22.0 },
          { id: 'yogurt_yeti', x: 13.0, z: -22.0 },
        ]).concat(
          spawnEnemyBroodWave(g, g.basilisk, [
            { id: 'boba_basilisk', x: 0.0, z: -25.0 },
            { id: 'melon_mint_mantis', x: 14.0, z: -22.0 },
          ])
        );
      }
    } else if (dir.phase === 'siege_core') {
      const towersDown = Math.min(2, countDemolishedBuildings(g.city, ['desalination_tower']));
      dir.destroyedFacilities = towersDown;
      const guardsAlive = dir._waveMinions.filter((m) => m.isAlive).length;
      dir.elMain.textContent = `CRUSH TWIN DESALINATION TOWERS: ${towersDown} / 2 • GUARDS LEFT: ${guardsAlive}`;
      if (towersDown < 2 && Math.floor(dir.phaseTimer / 4.2) > dir._envPulseStep) {
        dir._envPulseStep = Math.floor(dir.phaseTimer / 4.2);
        const gx = dir._envPulseStep % 2 === 0 ? -16.5 : 16.5;
        g.hazards.spawn('frost', gx, -12.0, 5.2, 6.0, 1);
        g.fx.ring(gx, -12.0, 1.0, 6.5, 0x8ef8ff, 0.4);
      }
      if (towersDown >= 2 && guardsAlive === 0) {
        dir.beginCourseVictory('PORT LIFELINE SEVERED!', 'Course 2 Complete — Boreal Desalination Grid Offline');
      }
    }
    return;
  }

  // ---- COURSE 3: Subterranean Cloning Hatchery ----
  if (num === 3) {
    const vatsDown = Math.min(8, countDemolishedBuildings(g.city, ['cloning_vat']));
    dir.destroyedFacilities = vatsDown;
    const broodAlive = dir._waveMinions.filter((m) => m.isAlive).length;
    dir.elMain.textContent = `SHATTER CLONING VATS: ${vatsDown} / 8 • BROOD GUARDIANS: ${broodAlive}`;

    if (!dir._hesitationShown && vatsDown >= 3) {
      dir._hesitationShown = true;
      dir.cutIn.trigger(cuts.pattern_doubt);
      dir.elLeash.textContent = 'NEURAL LEASH: 81.0% (PATTERN DOUBT!)';
      dir.elLeash.classList.add('warn');
    }
    if (!dir._halfCutinShown && vatsDown >= 5) {
      dir._halfCutinShown = true;
      dir.cutIn.trigger(cuts.brood_wave2);
      const wave2 = spawnEnemyBroodWave(g, g.yeti, [
        { id: 'yogurt_yeti', x: 0.0, z: -26.0 },
        { id: 'melon_mint_mantis', x: -16.0, z: -18.0 },
        { id: 'boba_basilisk', x: 16.0, z: -18.0 },
      ]);
      dir._waveMinions = dir._waveMinions.filter((m) => m.isAlive).concat(wave2);
    }
    if (vatsDown >= 8 && dir._waveMinions.every((m) => !m.isAlive)) {
      dir.beginCourseVictory('HATCHERY PURGED!', 'Course 3 Complete — Spore Plumes Venting to Surface...');
    }
    return;
  }

  // ---- COURSE 4: DMZ Strait Bridge (`1v1` Melon-Grove Reaper) ----
  if (num === 4) {
    if (!dir._halfCutinShown && (g.mantis.hp <= g.mantis.spec.maxHp * 0.52 || g.resolver.beamClashActive)) {
      dir._halfCutinShown = true;
      dir.cutIn.trigger(cuts.mid_duel);
      dir.elLeash.textContent = 'NEURAL LEASH: 61.5% INSULATION CRACKING';
      dir.elLeash.classList.add('warn');
    }
    if (!g.mantis.isAlive && !g.powerDirector.active) {
      dir.beginCourseVictory('EDEN FLAGSHIP FELLED!', 'Course 4 Complete — Stratospheric Spore Drift Critical');
    }
    return;
  }

  // ---- COURSE 5: Capital Slaughterhouse (Collar-Break Mutiny & Breakout) ----
  if (num === 5) {
    if (dir.phase === 'facilities') {
      const pylonsDown = Math.min(4, countDemolishedBuildings(g.city, ['power_substation']));
      dir.destroyedFacilities = pylonsDown;
      dir.elMain.textContent = `SMASH TESLA RESTRAINT SUBSTATIONS: ${pylonsDown} / 4 • [T] HERD SHIELD`;
      if (pylonsDown >= 4) {
        dir.phase = 'specimen_boss';
        dir.allowSoloCombat = false;
        deployCampaignBoss(g, g.yeti, { x: 0, z: -30.0, hpScale: 0.82 });
        dir.cutIn.trigger(cuts.warden_drop);
        g.hud.showStandoffBanner('SLAUGHTERHOUSE WARDEN!', 'Defeat Cyber-Leashed Glacier Parfait with Your Herd!');
        dir.elMain.textContent = 'BREAKOUT CLIMAX — DEFEAT CYBER-LEASHED WARDEN (1v1)';
      }
    } else if (dir.phase === 'specimen_boss' && !g.yeti.isAlive && !g.powerDirector.active) {
      dir.beginCourseVictory('THE HERD BREAKS FREE!', 'Course 5 Complete — Leading Freed Juveniles Into the Wild');
    }
    return;
  }

  // ---- COURSE 6: Ash-Wasteland Ark Railyard (Staggered `1v2` Coalition Gauntlet) ----
  if (num === 6) {
    if (!dir._halfCutinShown && (!g.mantis.isAlive || g.mantis.hp <= g.mantis.spec.maxHp * 0.54 || dir.phaseTimer >= 24.0)) {
      dir._halfCutinShown = true;
      deployCampaignBoss(g, g.yeti, {
        x: -14.0,
        z: -30.0,
        hpScale: 0.72,
        appendToRivals: g.mantis.isAlive,
        ringColor: 0x7ef6ff,
      });
      dir.cutIn.trigger(cuts.second_titan_drop);
      g.hud.showCallout('REINFORCEMENT DROP (1v2)!', 'Glacier Parfait Joined Reaper — Use [T] Herd Shield!', '#ff8c64');
    }
    const aliveRivals = g.rivals.filter((/** @type {any} */ r) => r.isAlive).length;
    dir.elMain.textContent = dir._halfCutinShown
      ? `COALITION 1v2 GAUNTLET — TITANS REMAINING: ${aliveRivals}`
      : 'ARK RAIL GAUNTLET — DEFEAT PAIN-MUZZLED REAPER (1v1)';

    if (dir._halfCutinShown && aliveRivals === 0 && !g.powerDirector.active) {
      dir.beginCourseVictory('KILL-TEAM SHATTERED!', 'Course 6 Complete — Following Ark Tracks Up the Mountain');
    }
    return;
  }

  // ---- COURSE 7: Project Green Ark Exterior Blast-Gates (`Taro Hydra` + 2 Geothermal Umbilicals) ----
  if (num === 7) {
    const hydra = g.basilisk;
    const severed = Math.min(2, countDemolishedBuildings(g.city, ['ark_umbilical_pylon']));
    dir.destroyedFacilities = severed;

    if (severed > dir._umbilicalsSevered && hydra.isAlive) {
      dir._umbilicalsSevered = severed;
      hydra.hp = Math.max(1, hydra.hp - 145);
      hydra.balance = Math.min(hydra.spec.maxBalance, hydra.balance + 62);
      if (severed >= 2 && hydra.phase !== 'toppled') {
        hydra.triggerTopple(4.5);
      }
      g.fx.ring(hydra.x, hydra.z, 2.0, 17.5, 0x72ffd4, 0.55);
      g.fx.dustPlume(hydra.x, hydra.z, 12, 11.0);
      g.soulsCam.addShake(1.0);
      g.audio.playCollapse(0.95);
      dir.cutIn.trigger(cuts.umbilical_severed);
      g.hud.showCallout(
        severed >= 2 ? 'ALL ARK UMBILICALS SEVERED!' : 'ARK UMBILICAL SEVERED (1/2)!',
        severed >= 2 ? 'Taro Hydra Toppled — Press [F] to Execute!' : 'Geothermal Backlash Damaged Taro Hydra!',
        '#7dffca'
      );
    }

    if (severed < 2 && hydra.isAlive && Math.floor(dir.phaseTimer / 3.4) > dir._envPulseStep) {
      dir._envPulseStep = Math.floor(dir.phaseTimer / 3.4);
      hydra.hp = Math.min(hydra.spec.maxHp, hydra.hp + 20);
      g.fx.ring(hydra.x, hydra.z, 1.4, 9.5, 0x6af6ff, 0.38);
    }

    dir.elMain.textContent =
      severed < 2
        ? `SEVER ARK UMBILICAL PYLONS (${severed} / 2) & DEFEAT TARO HYDRA`
        : 'UMBILICALS SEVERED — FINISH GATEKEEPER TARO HYDRA!';

    if (!hydra.isAlive && !g.powerDirector.active) {
      dir.beginCourseVictory('NURSERY BAY BREACHED!', 'Hold the Bulkhead Open for the Surface Herds!');
    }
  }
}
