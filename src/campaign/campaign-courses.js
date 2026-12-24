// @ts-check
/**
 * Wild Harvest — Seven-Course Encounter Scripting, Persistence & Herd Shield Mechanics (`src/campaign/campaign-courses.js`).
 * Implements bespoke mission choreography across all 7 Campaign Courses (`course_1` .. `course_7`) with zero 4-way fights
 * (strictly `1v0` facilities, `1vPack` prototype broods, `1v1` rival flagships, and `1v2` max in Course 6).
 */
import { clamp } from '../core/util.js';
import { TUNE } from '../core/tune.js';
import { updateTitanAnimation } from '../titans/anim.js';
import { MINION_MODEL_SCALE } from '../combat/minions.js';
import { ARENA_SPECS } from '../world/arenas.js';
import { writeStory } from '../ui/key-labels.js';
import { COURSE_COMIC_BUNDLES } from './comic-data-late.js';
import { resolveBroodSlot, stepCampaignBossPhases } from './campaign-boss-ai.js';
import { preClearCheckpointBuilding, resetCampaignBossTactics } from './campaign-boss-tactics.js';
import { resetCampaignStoryFlags, stepCampaignStoryBeats } from './campaign-story-beats.js';
export {
  loadCampaignProgress,
  recordCourseCleared,
  resetCampaignProgress,
  buildClearedComicPlaylist,
} from './campaign-save.js';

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
    if (bld.destroyed) {
      count++;
      continue;
    }
    if (bld.cells && bld.cells.length > 0) {
      let broken = 0;
      for (let i = 0; i < bld.cells.length; i++) {
        if (bld.cells[i].stage >= 2) broken++;
      }
      if (broken >= Math.max(1, Math.ceil(bld.cells.length * 0.55))) {
        count++;
      }
    }
  }
  return count;
}

/** @param {any} titan */
function parkDormantTitan(titan) {
  titan.hp = 0;
  titan.phase = 'ko';
  titan.x = 960;
  titan.z = 960;
  titan.rig.root.visible = false;
}

/** @param {any} game @param {KB.TitanId[]} allyParentIds */
export function spawnAlliedHerdBrood(game, allyParentIds) {
  game.minions.reset([]);
  const p = game.player;
  allyParentIds.forEach((pid, idx) => {
    const m = game.minions.pool.find((/** @type {any} */ c) => c.spec.parentTitanId === pid);
    if (!m) return;
    m.campaignTeam = 'ally';
    m._customScale = 0;
    m._reviveBlockedUntil = 0;
    const ang = p.yaw + (idx === 0 ? 1.15 : idx === 1 ? -1.15 : 2.35);
    m.spawnNear(p, p.x + Math.sin(ang) * 7.4, p.z + Math.cos(ang) * 7.4, p.yaw);
  });
}

/**
 * Spawn an enemy Mini-Titan brood wave on shared `campaignTeam = 'enemy'` without hijacking live minions or duplicating slots.
 * @param {any} game
 * @param {any} dormantOwner
 * @param {Array<{ id: KB.TitanId, x: number, z: number, hpScale?: number, scaleMul?: number, modelScale?: number, isEliteAlpha?: boolean }>} spawns
 * @returns {any[]}
 */
export function spawnEnemyBroodWave(game, dormantOwner, spawns) {
  parkDormantTitan(dormantOwner);
  /** @type {any[]} */
  const spawned = [];
  /** @type {Set<any>} */
  const picked = new Set();
  for (const sp of spawns) {
    const m = resolveBroodSlot(game, sp, picked);
    if (!m) continue;
    picked.add(m);
    m.campaignTeam = 'enemy';
    m._customScale = sp.scaleMul ? MINION_MODEL_SCALE * sp.scaleMul : sp.modelScale || 0;
    m.spawnNear(dormantOwner, sp.x, sp.z, 0);
    if (sp.hpScale) {
      m.hp = Math.round(m.spec.maxHp * sp.hpScale);
      m._maxHp = m.hp;
    }
    m._isEliteAlpha = Boolean(sp.isEliteAlpha);
    m.respawnTimer = 0;
    game.fx.ring(sp.x, sp.z, 1.1, 6.8, m.spec.slashColor, 0.45);
    game.fx.dustPlume(sp.x, sp.z, 7, 6.4);
    spawned.push(m);
  }
  if (spawned.length > 0) {
    game.soulsCam.addShake(0.65);
    game.audio.playCollapse(0.8, spawned[0].x, spawned[0].z);
  }
  return spawned;
}

/**
 * Drop or stage an Apex Rival Titan into the active campaign encounter (`1v1` or staggered `1v2`).
 * @param {any} game
 * @param {any} boss
 * @param {{ x: number, z: number, hpScale: number, appendToRivals?: boolean, ringColor?: number }} opts
 */
export function deployCampaignBoss(game, boss, opts) {
  // Detach dead non-ally minions before resurrecting a boss so Phase II broods NEVER auto-respawn mid-boss!
  for (const m of game.minions.pool) {
    if (!m.isAlive && m.campaignTeam !== 'ally' && m.owner !== game.player) {
      m.owner = null;
      m.respawnTimer = 0;
      m.campaignTeam = null;
    }
  }
  if (opts.appendToRivals && game.rivals.length > 0 && !game.rivals.includes(boss)) {
    game.rivals = [...game.rivals, boss];
  } else {
    game.rivals = [boss];
  }
  game._syncActiveRoster();
  const faceYaw = Math.atan2(game.player.x - opts.x, game.player.z - opts.z);
  boss.resetAt(opts.x, opts.z, faceYaw);
  const scaledHp = Math.max(1, Math.round(boss.spec.maxHp * opts.hpScale));
  boss.hp = scaledHp;
  boss._campaignMaxHp = scaledHp;
  boss._campPhase2 = false;
  boss._restraintMode = boss.spec.id === 'boba_basilisk' ? 'crown' : 'muzzle';
  boss._collarOverload = false;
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
  game.audio.playCollapse(0.95, opts.x, opts.z);
  game.audio.playRoar(boss.spec.id, 1.05);
}

export { executeHerdShieldRally } from './campaign-boss-ai.js';

/** The parts of a goal that are still to do, as short sentences. @param {(string | false)[]} parts */
const whatIsLeft = (...parts) => parts.filter(Boolean).join('. ');

/** @type {Record<number, { arenaId: KB.ArenaId, spawnZ: number, spawnX?: number, bannerTitle: string, bannerSub: string, courseHud: string, leashHud: string, feral: boolean }>} */
export const COURSE_STAGE_META = {
  1: {
    arenaId: 'atoll_proving_ground',
    spawnZ: 36.0,
    bannerTitle: 'YIELD CALIBRATION',
    bannerSub: 'Atoll Proving Ground • Smash 6 targets',
    courseHud: 'Course 1: Atoll Proving Ground',
    leashHud: 'Collar control: 99.4%',
    feral: false,
  },
  2: {
    arenaId: 'coastal_agro_port',
    spawnZ: 43.0,
    bannerTitle: 'SUPPLY CHAIN ADJUSTMENT',
    bannerSub: 'Boreal Desalination Port • Break the seawall, then both towers',
    courseHud: 'Course 2: Boreal Desalination Port',
    leashHud: 'Collar control: 97.8%, radio jammed',
    feral: false,
  },
  3: {
    arenaId: 'subterranean_hatchery',
    spawnZ: 32.0,
    bannerTitle: 'PRUNING THE BATCH',
    bannerSub: 'Subterranean Hatchery • Smash 8 cloning vats and beat the guards',
    courseHud: 'Course 3: Cloning Hatchery 09',
    leashHud: 'Collar control: 89.4%, straining',
    feral: false,
  },
  4: {
    arenaId: 'dmz_strait_bridge',
    spawnZ: 34.0,
    bannerTitle: 'COUNTER-SERVICE',
    bannerSub: 'DMZ Strait Bridge • Beat Melon-Grove Reaper',
    courseHud: 'Course 4: DMZ Strait Bridge',
    leashHud: 'Collar control: 74.2%, overheating',
    feral: false,
  },
  5: {
    arenaId: 'capital_processing_citadel',
    spawnZ: 47.0,
    bannerTitle: 'REFUSAL OF HARVEST ROUTING',
    bannerSub: 'Capital Slaughterhouse • Smash 4 Tesla pylons. {assist} shields your herd',
    courseHud: 'Course 5: Capital Slaughterhouse',
    leashHud: 'Collar off. {assist} shields your herd',
    feral: true,
  },
  6: {
    arenaId: 'wasteland_ark_railyard',
    spawnZ: 34.0,
    spawnX: 12.0,
    bannerTitle: 'SCORCHED PANTRY',
    bannerSub: 'Ark Railyard • Two hunters are waiting. {assist} shields your herd',
    courseHud: 'Course 6: Ark Rail Terminus',
    leashHud: 'You lead the herd. {assist} shields them',
    feral: true,
  },
  7: {
    arenaId: 'green_ark_blastgates',
    spawnZ: 36.0,
    bannerTitle: 'THE LAST TABLE',
    bannerSub: 'Green Ark Gates • Break 2 pylons and free Taro Hydra',
    courseHud: 'Course 7: Project Green Ark',
    leashHud: 'Last stand. {assist} shields your herd',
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
  dir.comic?.layers?.ensureCutInsLoaded?.(num);

  g.battleMode = 'campaign';
  g.city.setArena(ar.id);
  g.pixel.applyArenaLighting(ar.lighting, ar.id);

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

  g.player.resetAt(meta.spawnX ?? 0, meta.spawnZ, Math.PI);
  updateTitanAnimation(g.player, 1 / 60, null);
  g._prevAlive = [true];
  g.hud.clearCallouts();

  dir.collarSevered = meta.feral;
  g.player._restraintMode = meta.feral ? null : 'neural';
  g.player._collarOverload = false;
  resetCampaignStoryFlags(dir);
  resetCampaignBossTactics(g, dir);
  dir.objEl.classList.toggle('feral-broken', meta.feral);
  dir.objEl.classList.remove('holding-bulkhead');
  dir.objEl.style.removeProperty('--hold-pct');
  dir.objEl.style.removeProperty('--hold-frac');
  dir.elCourse.textContent = meta.courseHud;
  writeStory(dir.elLeash, meta.leashHud);
  dir.elLeash.classList.remove('warn');

  if (num === 1) {
    dir.targetFacilities = 6;
    dir.allowSoloCombat = true;
    g.minions.reset([g.player]);
    dir.elMain.textContent = 'Smash the targets: 0 of 6. Radar masts aim the warship';
  } else if (num === 2) {
    dir.targetFacilities = 4;
    dir.allowSoloCombat = true;
    g.minions.reset([g.player]);
    dir.elMain.textContent = 'Break the seawall gates and cold stores: 0 of 4';
  } else if (num === 3) {
    dir.targetFacilities = 8;
    dir.allowSoloCombat = true;
    g.minions.reset([g.player]);
    dir._waveMinions = spawnEnemyBroodWave(g, g.mantis, [
      { id: 'melon_mint_mantis', x: -12.0, z: 8.0 },
      { id: 'boba_basilisk', x: 12.0, z: 8.0 },
    ]);
    dir.elMain.textContent = 'Smash the cloning vats: 0 of 8. Beat the guards';
  } else if (num === 4) {
    dir.targetFacilities = 0;
    dir.allowSoloCombat = false;
    deployCampaignBoss(g, g.mantis, { x: 0, z: -30.0, hpScale: 0.9, ringColor: 0x62ffba });
    // Vance is holding Pip (07) hostage inside Pen 04 during Course 4 — Banquet fights alone on the DMZ span!
    g.minions.reset([g.mantis]);
    dir.elMain.textContent = 'Beat Melon-Grove Reaper to save Pip';
  } else if (num === 5) {
    dir.targetFacilities = 4;
    dir.allowSoloCombat = true;
    spawnAlliedHerdBrood(g, ['sandwich_tortoise', 'melon_mint_mantis']);
    dir.elMain.textContent = 'Smash the Tesla pylons: 0 of 4';
  } else if (num === 6) {
    dir.targetFacilities = 0;
    dir.allowSoloCombat = false;
    spawnAlliedHerdBrood(g, ['sandwich_tortoise', 'melon_mint_mantis']);
    deployCampaignBoss(g, g.mantis, { x: 4.0, z: -28.0, hpScale: 0.82, ringColor: 0x62ffba });
    dir.elMain.textContent = 'Break Melon-Grove Reaper’s muzzle';
  } else if (num === 7) {
    dir.targetFacilities = 2;
    dir.allowSoloCombat = false;
    spawnAlliedHerdBrood(g, ['sandwich_tortoise', 'melon_mint_mantis', 'yogurt_yeti']);
    deployCampaignBoss(g, g.basilisk, { x: 0, z: -30.0, hpScale: 1.0, ringColor: 0xc28cff });
    dir.elMain.textContent = 'Break the pylons: 0 of 2. Then free Taro Hydra';
  }

  g.soulsCam.snapTo(g.player, g.rivals);
  g.pixel.syncOrthoFrustumAndSnap();
}

/**
 * Fast-forward a retried Course straight to its saved mid-course boss/siege checkpoint with full player vitality!
 * @param {import('./campaign-director.js').CampaignDirector} dir
 */
export function restoreCourseCheckpoint(dir) {
  const g = dir.game;
  const num = dir.courseNum;
  const cp = dir.checkpointPhase;
  if (!cp) return false;
  stageCourseArenaAndActors(dir, num);
  dir.phaseTimer = 0;
  dir._startCutinShown = true;
  /** @type {any} */ (dir)._barkStartDone = true;
  if (num === 1 && cp === 'specimen_boss') {
    dir.phase = 'specimen_boss';
    dir.allowSoloCombat = false;
    dir.destroyedFacilities = 6;
    let mDone = 0;
    let pDone = 0;
    for (const b of g.city.buildings) {
      if (b.kind === 'mock_block' && mDone < 4) { preClearCheckpointBuilding(g, dir, b, 8.5, 520); mDone++; }
      else if (b.kind === 'power_substation' && pDone < 2) { preClearCheckpointBuilding(g, dir, b, 8.5, 520); pDone++; }
    }
    g.hazards.reset();
    deployCampaignBoss(g, g.yeti, { x: 0, z: -31.0, hpScale: 0.65 });
    dir.elMain.textContent = 'Beat the captive, Glacier Parfait';
    if (dir.elLeash) { dir.elLeash.textContent = 'Collar control: 98.1%, power up 12%'; dir.elLeash.classList.add('warn'); }
    g.hud.showStandoffBanner('CHECKPOINT', 'Beat Glacier Parfait');
  } else if (num === 2 && cp === 'siege_core') {
    dir.phase = 'siege_core';
    dir.allowSoloCombat = true;
    dir.targetFacilities = 2;
    dir._halfCutinShown = true;
    /** @type {any} */ (dir)._c2RadioJamDone = true;
    /** @type {any} */ (dir)._c2PipIntro = true;
    /** @type {any} */ (dir)._barkMidDone = true;
    const campSet = g.arenaEnv?.setpieces?.campSet;
    if (campSet) {
      campSet.seawallOpen = true;
      if (campSet.heroMesh) campSet.heroMesh.visible = false;
      const scIdx = g.city.staticColliders.indexOf(campSet.seawallCollider);
      if (scIdx >= 0) g.city.staticColliders.splice(scIdx, 1);
    }
    for (const b of g.city.buildings) {
      if (b.kind === 'seawall_gate') preClearCheckpointBuilding(g, dir, b, 10.0, 520);
    }
    g.hazards.reset();
    g.player.resetAt(0, 14.0, Math.PI);
    deployCampaignBoss(g, g.yeti, { x: 0, z: -26.0, hpScale: 0.58, ringColor: 0x6af4ff });
    dir._waveMinions = spawnEnemyBroodWave(g, g.basilisk, [
      { id: 'yogurt_yeti', x: -13.0, z: -22.0 },
      { id: 'boba_basilisk', x: -6.5, z: -20.5 },
      { id: 'melon_mint_mantis', x: 13.0, z: -22.0 },
    ]);
    dir.elMain.textContent = 'Topple both towers and beat Glacier Parfait';
    if (dir.elLeash) { dir.elLeash.textContent = 'Collar control: 95.8%, distress calls muted'; dir.elLeash.classList.add('warn'); }
    g.hud.showStandoffBanner('CHECKPOINT', 'Topple both towers and beat Glacier Parfait');
  } else if (num === 3 && cp === 'brood_wave2') {
    dir.phase = 'combat';
    dir._hesitationShown = true;
    dir._halfCutinShown = true;
    /** @type {any} */ (dir)._barkMidDone = true;
    const vats = g.city.buildings.filter((/** @type {any} */ b) => b.kind === 'cloning_vat');
    for (let i = 0; i < Math.min(5, vats.length); i++) preClearCheckpointBuilding(g, dir, vats[i], 12.0, 520);
    if (g.arenaEnv?.setpieces?.campSet) g.arenaEnv.setpieces.campSet.overpressurePhase = true;
    g.hazards.reset();
    for (const m of g.minions.pool) if (m.isAlive && m.campaignTeam === 'enemy') { m.hp = 0; m.phase = 'ko'; m.rig.root.visible = false; }
    dir._waveMinions = spawnEnemyBroodWave(g, g.yeti, [
      { id: 'melon_mint_mantis', x: 0.0, z: -28.0, hpScale: 3.2, scaleMul: 1.35, isEliteAlpha: true },
      { id: 'yogurt_yeti', x: -12.0, z: -16.0, hpScale: 1.25 },
      { id: 'boba_basilisk', x: 16.5, z: -13.5, hpScale: 1.25 },
    ]);
    dir.elMain.textContent = 'Beat the alpha and smash the vats that are left';
    if (dir.elLeash) { dir.elLeash.textContent = 'Collar control: 81.0%, doubts growing'; dir.elLeash.classList.add('warn'); }
    g.hud.showStandoffBanner('CHECKPOINT', 'Beat the alpha and smash the vats that are left');
  } else if (num === 4 && cp === 'reaper_overdrive') {
    dir.phase = 'combat';
    dir._halfCutinShown = true;
    /** @type {any} */ (dir)._barkMidDone = true;
    g.mantis.hp = Math.round((g.mantis._campaignMaxHp || g.mantis.spec.maxHp) * 0.55);
    dir.elMain.textContent = 'Beat Melon-Grove Reaper to save Pip';
    g.hud.showStandoffBanner('CHECKPOINT', 'Beat Melon-Grove Reaper to save Pip');
  } else if (num === 5 && cp === 'specimen_boss') {
    dir.phase = 'specimen_boss';
    dir.allowSoloCombat = false;
    dir.destroyedFacilities = 4;
    /** @type {any} */ (dir)._c5VanceEscalated = 2;
    for (const b of g.city.buildings) {
      if (b.kind === 'power_substation') preClearCheckpointBuilding(g, dir, b, 10.0, 520);
    }
    g.hazards.reset();
    deployCampaignBoss(g, g.yeti, { x: 0, z: -30.0, hpScale: 0.82 });
    dir.elMain.textContent = 'Break Glacier Parfait’s muzzle';
    g.hud.showStandoffBanner('CHECKPOINT', 'Break Glacier Parfait’s muzzle. {assist} shields your herd');
  } else if (num === 6 && cp === 'wave_b') {
    dir.phase = 'combat';
    dir.allowSoloCombat = false;
    dir._halfCutinShown = true;
    deployCampaignBoss(g, g.mantis, { x: 20.0, z: -32.0, hpScale: 0.52, ringColor: 0x62ffba });
    deployCampaignBoss(g, g.yeti, { x: -20.0, z: -32.0, hpScale: 0.72, appendToRivals: true, ringColor: 0x7ef6ff });
    dir.elMain.textContent = 'Free both rivals';
    g.hud.showStandoffBanner('CHECKPOINT', 'Free both rivals. {assist} shields your herd');
  } else if (num === 7 && cp === 'hydra_unleashed') {
    dir.phase = 'combat';
    dir._umbilicalsSevered = 2;
    /** @type {any} */ (dir)._c7FirstUmbBark = true;
    /** @type {any} */ (dir)._barkMidDone = true;
    if (g.basilisk) /** @type {any} */ (g.basilisk)._collarOverload = true;
    const umbs = g.city.buildings.filter((/** @type {any} */ b) => b.kind === 'ark_umbilical_pylon');
    for (const u of umbs) preClearCheckpointBuilding(g, dir, u, 15.0, 680);
    if (g.arenaEnv?.setpieces?.campSet) g.arenaEnv.setpieces.campSet.lockdownFlashed = true;
    g.hazards.reset();
    g.basilisk.hp = Math.round((g.basilisk._campaignMaxHp || g.basilisk.spec.maxHp) * 0.68);
    dir.elMain.textContent = 'Break Taro Hydra’s crown-collar';
    g.hud.showStandoffBanner('CHECKPOINT', 'Break Taro Hydra’s crown-collar, then hold the hatch');
  } else {
    return false;
  }
  g.soulsCam.snapTo(g.player, g.rivals);
  g.pixel.syncOrthoFrustumAndSnap();
  return true;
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

  stepCampaignBossPhases(dir, dt);
  stepCampaignStoryBeats(dir, dt);

  if (!dir._startCutinShown && dir.phaseTimer >= 0.45) {
    dir._startCutinShown = true;
    const firstCut = cuts.start || cuts.beachhead || cuts.collar_free;
    if (firstCut) dir.cutIn.trigger(firstCut);
  }

  // ---- COURSE 1: Atoll Proving Ground ----
  if (num === 1) {
    if (dir.phase === 'facilities') {
      dir.destroyedFacilities = Math.min(6, countDemolishedBuildings(g.city, null));
      dir.elMain.textContent = `Smash the targets: ${dir.destroyedFacilities} of 6. Radar masts aim the warship`;
      if (!dir._halfCutinShown && dir.destroyedFacilities >= 3 && dir.destroyedFacilities < 6) {
        dir._halfCutinShown = true;
        dir.cutIn.trigger(cuts.half_facilities);
      }
      if (dir.destroyedFacilities >= 6) {
        dir.phase = 'minions';
        dir.phaseTimer = 0;
        dir.cutIn.trigger(cuts.phase2_minions);
        g.hud.showCallout('The prototypes are loose', 'Beat them all', '#ffd35c');
        dir._waveMinions = spawnEnemyBroodWave(g, g.yeti, [
          { id: 'yogurt_yeti', x: -11.5, z: -24.5 },
          { id: 'boba_basilisk', x: 0.0, z: -27.5 },
          { id: 'melon_mint_mantis', x: 11.5, z: -24.5 },
        ]);
      }
    } else if (dir.phase === 'minions') {
      const total = dir._waveMinions.length || 3;
      const culled = dir._waveMinions.filter((m) => !m.isAlive).length;
      dir.elMain.textContent = `Beat the prototypes: ${culled} of ${total}`;
      if (!dir._hesitationShown && culled >= 1 && culled < total) {
        dir._hesitationShown = true;
        dir.cutIn.trigger(cuts.hesitation_seed);
        dir.elLeash.textContent = `Collar control: 98.1%, ${dir._leashBonusNote || 'power up 12%'}`;
        dir.elLeash.classList.add('warn');
      }
      if (culled >= total) {
        dir.phase = 'specimen_boss';
        dir.checkpointPhase = 'specimen_boss';
        dir.allowSoloCombat = false;
        deployCampaignBoss(g, g.yeti, { x: 0, z: -31.0, hpScale: 0.65 });
        dir.cutIn.trigger(cuts.phase3_specimen);
        g.hud.showStandoffBanner('FINAL TRIAL', 'Beat the captive, Glacier Parfait');
        dir.elMain.textContent = 'Beat the captive, Glacier Parfait';
      }
    } else if (dir.phase === 'specimen_boss' && !g.yeti.isAlive && !g.powerDirector.active) {
      dir.beginCourseVictory('Trial passed', 'Course 1 complete');
    }
    return;
  }

  // ---- COURSE 2: Boreal Coastal Desalination Port ----
  if (num === 2) {
    if (dir.phase === 'facilities') {
      const breached = Math.min(4, countDemolishedBuildings(g.city, ['seawall_gate', 'cryo_warehouse', 'container_stack']));
      dir.destroyedFacilities = breached;
      dir.elMain.textContent = `Break the seawall gates and cold stores: ${breached} of 4`;
      if (!dir._halfCutinShown && breached >= 2 && breached < 4) {
        dir._halfCutinShown = true;
        dir.cutIn.trigger(cuts.radio_jam);
        dir.elLeash.textContent = 'Collar control: 95.8%, distress calls muted';
        dir.elLeash.classList.add('warn');
      }
      if (breached >= 4) {
        dir.phase = 'siege_core';
        dir.checkpointPhase = 'siege_core';
        dir.phaseTimer = 0;
        dir.targetFacilities = 2;
        dir.allowSoloCombat = true;
        dir.cutIn.trigger(cuts.towers_exposed);
        deployCampaignBoss(g, g.yeti, { x: 0, z: -26.0, hpScale: 0.58, ringColor: 0x6af4ff });
        g.hud.showStandoffBanner('THE SEAWALL IS DOWN', 'Topple both towers and beat Glacier Parfait');
        dir._waveMinions = spawnEnemyBroodWave(g, g.basilisk, [
          { id: 'yogurt_yeti', x: -13.0, z: -22.0 },
          { id: 'boba_basilisk', x: -6.5, z: -20.5 },
          { id: 'melon_mint_mantis', x: 13.0, z: -22.0 },
        ]);
      }
    } else if (dir.phase === 'siege_core') {
      const towersDown = Math.min(2, countDemolishedBuildings(g.city, ['desalination_tower']));
      dir.destroyedFacilities = towersDown;
      const guardsAlive = dir._waveMinions.filter((m) => m.isAlive).length;
      const bossAlive = g.yeti.isAlive;
      dir.elMain.textContent = whatIsLeft(
        towersDown < 2 && `Topple the towers: ${towersDown} of 2`,
        bossAlive && 'Beat Glacier Parfait',
        guardsAlive > 0 && `Guards left: ${guardsAlive}`
      ) || 'The port is cut off';
      if (towersDown >= 2 && !bossAlive && guardsAlive === 0 && !g.powerDirector.active) {
        dir.beginCourseVictory('The port is cut off', 'Course 2 complete');
      }
    }
    return;
  }

  // ---- COURSE 3: Subterranean Cloning Hatchery ----
  if (num === 3) {
    const vatsDown = Math.min(8, countDemolishedBuildings(g.city, ['cloning_vat']));
    dir.destroyedFacilities = vatsDown;
    const broodAlive = dir._waveMinions.filter((m) => m.isAlive).length;
    dir.elMain.textContent = whatIsLeft(vatsDown < 8 && `Smash the cloning vats: ${vatsDown} of 8`, broodAlive > 0 && `Guards left: ${broodAlive}`) || 'The hatchery is gone';

    if (!dir._hesitationShown && vatsDown >= 3) {
      dir._hesitationShown = true;
      dir.cutIn.trigger(cuts.pattern_doubt);
      dir.elLeash.textContent = `Collar control: 81.0%, ${dir._leashBonusNote || 'doubts growing'}`;
      dir.elLeash.classList.add('warn');
      g.fx.ring(g.player.x, g.player.z, 1.6, 11.5, 0x56f0ff, 0.45);
      g.pixel?.pulseWorldLight?.(g.player.x, 9.5, g.player.z, 0x56f0ff, 1.2);
    }
    if (!dir._halfCutinShown && vatsDown >= 5) {
      dir._halfCutinShown = true;
      dir.checkpointPhase = 'brood_wave2';
      dir.cutIn.trigger(cuts.brood_wave2);
      const wave2 = spawnEnemyBroodWave(g, g.yeti, [
        { id: 'melon_mint_mantis', x: 0.0, z: -28.0, hpScale: 3.2, scaleMul: 1.35, isEliteAlpha: true },
        { id: 'yogurt_yeti', x: -12.0, z: -16.0, hpScale: 1.25 },
        { id: 'boba_basilisk', x: 16.5, z: -13.5, hpScale: 1.25 },
      ]);
      dir._waveMinions = Array.from(new Set(dir._waveMinions.filter((m) => m.isAlive).concat(wave2)));
      g.hud.showCallout('The brood alpha is out', 'Beat it, and smash all 8 vats', '#6effa4');
    }
    if (vatsDown >= 8 && dir._waveMinions.every((m) => !m.isAlive)) {
      dir.beginCourseVictory('The hatchery is gone', 'Course 3 complete');
    }
    return;
  }

  // ---- COURSE 4: DMZ Strait Bridge (`1v1` Melon-Grove Reaper) ----
  if (num === 4) {
    if (!dir._halfCutinShown && (g.mantis.hp <= (g.mantis._campaignMaxHp || g.mantis.spec.maxHp) * 0.65 || g.resolver.beamClashActive)) {
      dir._halfCutinShown = true;
      dir.checkpointPhase = 'reaper_overdrive';
      dir.cutIn.trigger(cuts.mid_duel);
      dir.elLeash.textContent = 'Collar control: 61.5%, cracking';
      dir.elLeash.classList.add('warn');
    }
    if (!g.mantis.isAlive && !g.powerDirector.active) {
      dir.beginCourseVictory('You held the bridge', 'Course 4 complete');
    }
    return;
  }

  // ---- COURSE 5: Capital Slaughterhouse (Collar-Break Mutiny & Breakout) ----
  if (num === 5) {
    if (dir.phase === 'facilities') {
      const pylonsDown = Math.min(4, countDemolishedBuildings(g.city, ['power_substation']));
      dir.destroyedFacilities = pylonsDown;
      dir.elMain.textContent = `Smash the Tesla pylons: ${pylonsDown} of 4`;
      if (!dir._halfCutinShown && pylonsDown >= 2 && pylonsDown < 4) {
        dir._halfCutinShown = true;
        if (cuts.sato_override) dir.cutIn.trigger(cuts.sato_override);
        g.hud.showCallout('Sato opened the chute', 'Smash the last 2 Tesla pylons', '#ffe266');
      }
      if (pylonsDown >= 4) {
        dir.phase = 'specimen_boss';
        dir.checkpointPhase = 'specimen_boss';
        dir.allowSoloCombat = false;
        deployCampaignBoss(g, g.yeti, { x: 0, z: -30.0, hpScale: 0.82 });
        dir.cutIn.trigger(cuts.warden_drop);
        g.hud.showStandoffBanner('THE WARDEN', 'Break Glacier Parfait’s muzzle');
        dir.elMain.textContent = 'Break Glacier Parfait’s muzzle';
      }
    } else if (dir.phase === 'specimen_boss' && !g.yeti.isAlive && !g.powerDirector.active) {
      dir.beginCourseVictory('The herd is free', 'Course 5 complete');
    }
    return;
  }

  // ---- COURSE 6: Ash-Wasteland Ark Railyard (Staggered `1v2` Coalition Gauntlet) ----
  if (num === 6) {
    const mMax = g.mantis._campaignMaxHp || g.mantis.spec.maxHp;
    if (!dir._halfCutinShown && (!g.mantis.isAlive || g.mantis.hp <= mMax * 0.58 || (dir.phaseTimer >= 24.0 && g.mantis.hp <= mMax * 0.85) || dir.phaseTimer >= 38.0)) {
      dir._halfCutinShown = true;
      (/** @type {any} */ (dir))._c6WaveBElapsed = 0;
      dir.checkpointPhase = 'wave_b';
      deployCampaignBoss(g, g.yeti, {
        x: -20.0,
        z: -32.0,
        hpScale: 0.72,
        appendToRivals: true,
        ringColor: 0x7ef6ff,
      });
      dir.cutIn.trigger(cuts.second_titan_drop);
      g.hud.showCallout('Glacier Parfait joins in', 'It’s two against one. {assist} shields your herd', '#ff8c64');
    } else if (dir._halfCutinShown) {
      const da = /** @type {any} */ (dir);
      da._c6WaveBElapsed = (da._c6WaveBElapsed || 0) + dt;
    }
    const aliveRivals = g.rivals.filter((/** @type {any} */ r) => r.isAlive).length;
    dir.elMain.textContent = dir._halfCutinShown
      ? `Free both rivals. Still muzzled: ${aliveRivals}`
      : 'Break Melon-Grove Reaper’s muzzle';

    if (dir._halfCutinShown && aliveRivals === 0 && !g.powerDirector.active) {
      dir.beginCourseVictory('Reaper and Glacier are free', 'Course 6 complete');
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
        dir.checkpointPhase = 'hydra_unleashed';
        hydra.triggerTopple(5.8);
        hydra._toppleBarkDone = true;
      }
      g.fx.ring(hydra.x, hydra.z, 2.0, 17.5, 0x72ffd4, 0.55);
      g.fx.dustPlume(hydra.x, hydra.z, 12, 11.0);
      g.soulsCam.addShake(1.0);
      g.audio.playCollapse(0.95, hydra.x, hydra.z);
      dir.cutIn.trigger(severed >= 2 && cuts.umbilical_two ? cuts.umbilical_two : cuts.umbilical_severed);
      g.hud.showCallout(
        severed >= 2 ? 'Both pylons are down' : 'First pylon down',
        severed >= 2 ? 'Break Taro Hydra’s crown-collar with {grapple}' : 'The backlash hurt Taro Hydra',
        '#7dffca'
      );
    }

    if (severed < 2 && hydra.isAlive && (hydra._tetherShockT || 0) <= 0 && Math.floor(dir.phaseTimer / 2.8) > dir._envPulseStep) {
      dir._envPulseStep = Math.floor(dir.phaseTimer / 2.8);
      const maxH = hydra._campaignMaxHp || hydra.spec.maxHp;
      hydra.hp = Math.min(maxH, hydra.hp + 48);
      hydra.hitSeq = (hydra.hitSeq || 0) + 1;
      hydra.lastHitPopup = { dmg: 48, outcome: 'siphon', mitPct: 0, lateMs: 0, relSigned: 0 };
      g.fx.ring(hydra.x, hydra.z, 1.4, 10.5, 0xc87eff, 0.42);
      if (!dir._c7SiphonBark) {
        dir._c7SiphonBark = true;
        g.hud.world?.spawnWorldBark?.(hydra, '❖ IT’S SIPHONING THE PYLONS—BREAK THE TETHERS!!', 'alert', 2.8);
      }
    }

    dir.elMain.textContent =
      severed < 2
        ? (hydra._tetherShockT || 0) > 0
          ? `Taro Hydra’s shield is down for ${hydra._tetherShockT.toFixed(1)}s. Strike now`
          : `Break the pylons: ${severed} of 2. They block ${severed === 0 ? '55%' : '28%'} of your damage`
        : 'Break Taro Hydra’s crown-collar';

    if (dir.phase === 'bulkhead_hold') {
      if (Math.floor(dir.phaseTimer / 0.9) !== Math.floor((dir.phaseTimer - dt) / 0.9)) {
        for (const cz of [-38.0, -47.0, -56.5]) g.fx.ring(38.0, cz, 0.9, 3.6, 0x6effb0, 0.48);
      }
      const distHatch = Math.hypot(g.player.x - 38.0, g.player.z - -61.0);
      const holding = distHatch <= 18.0;
      dir._bulkheadHolding = holding;
      const holdRate = g.input?.holding?.('grapple') || g.input?.braceHeld ? 1.6 : 1.0;
      if (holding) {
        dir._bulkheadHoldTime = (dir._bulkheadHoldTime || 0) + dt * holdRate;
        g.player.yaw = Math.atan2(38.0 - g.player.x, -61.0 - g.player.z);
        g.player.updateBraceInput(true, false, g.resolver.clockTime);
        g.soulsCam.addShake(0.38);
        if (Math.random() < dt * 7) {
          g.fx.ring(38.0, -61.0, 2.0, 12.5, 0x6effb0, 0.36);
          g.pixel?.pulseWorldLight?.(38.0, 8.5, -61.0, 0x6effb0, 1.25);
        }
      }
      if ((dir._bulkheadHoldTime || 0) >= 3.5) {
        for (const m of g.minions?.pool || []) {
          if (m.owner === g.player && m.isAlive) {
            const ma = /** @type {any} */ (m);
            ma._escapingHatch = false;
            ma._escapedHatch = true;
          }
        }
        const dirAny = /** @type {any} */ (dir);
        if (!dirAny._c7HydraBlessBark && g.basilisk) {
          dirAny._c7HydraBlessBark = true;
          g.hud.world?.spawnWorldBark?.(g.basilisk, '❖ THREE VOICES WATCH THE GATE—RUN FREE, SHELL.', 'ally', 3.4);
        }
        dir.beginCourseVictory('Every herd made it out', 'Course 7 complete');
        return;
      }
      const frac = clamp((dir._bulkheadHoldTime || 0) / 3.5, 0, 1);
      const pct = Math.min(100, Math.round(frac * 100));
      dir.objEl.classList.add('holding-bulkhead');
      dir.objEl.style.setProperty('--hold-pct', `${pct}%`);
      dir.objEl.style.setProperty('--hold-frac', frac.toFixed(3));
      const herdEsc = dir._herdEscaped || 0;
      const herdTot = dir._herdTotal || 0;
      dir.elMain.textContent = holding
        ? `Holding the hatch: ${pct}%${herdTot ? `. Herd through: ${herdEsc} of ${herdTot}` : ''}`
        : 'Run to the green hatch in the east and hold {grapple}';
      return;
    }

    if (!hydra.isAlive && !g.powerDirector.active) {
      dir.phase = 'bulkhead_hold';
      dir.allowSoloCombat = true;
      dir._bulkheadHoldTime = 0;
      dir._bulkheadHolding = false;
      g.fx.ring(38.0, -61.0, 2.5, 18.0, 0x6effb0, 0.65);
      g.pixel?.pulseWorldLight?.(38.0, 10.0, -61.0, 0x6effb0, 1.65);
      if (cuts.bulkhead_climax) dir.cutIn.trigger(cuts.bulkhead_climax);
      g.hud.world?.spawnWorldBark?.(g.player, '★ TO THE EAST HATCH—HOLD THE DOOR!', 'free', 3.0);
      g.hud.showStandoffBanner('HOLD THE HATCH', 'Run to the green hatch in the east and hold {grapple}');
      dir.elMain.textContent = 'Run to the green hatch in the east and hold {grapple}';
    }
  }
}
