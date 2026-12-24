// @ts-check
/**
 * Side Dishes — plays the Yeti, Mantis and Hydra stories on top of the tortoise campaign (`src/campaign/story-director.js`).
 * With no side story running, every call falls through to `CampaignDirector` unchanged.
 */
import './side-story.css';
import { clamp } from '../core/util.js';
import { updateTitanAnimation } from '../titans/anim.js';
import { TITAN_SPECS } from '../titans/specs.js';
import { resolveHeroCameraYaw } from '../combat/commands.js';
import { ARENA_SPECS } from '../world/arenas.js';
import { themeOf } from '../world/story-arenas.js';
import { isCampBldDown } from '../world/campaign-setpieces-geo.js';
import { getBuildingIntegrity } from '../world/ruin-fx.js';
import { CampaignDirector } from './campaign-director.js';
import { countDemolishedBuildings, deployCampaignBoss, spawnAlliedHerdBrood, spawnEnemyBroodWave } from './campaign-courses.js';
import { preClearCheckpointBuilding, resetCampaignBossTactics } from './campaign-boss-tactics.js';
import { resetCampaignStoryFlags } from './campaign-story-beats.js';
import { SIDE_STORY_META, clearSideProgress, hasSideStory, loadSideProgress, recordSideChapter } from './side-save.js';
import { YETI_STORY } from './side-story-yeti.js';
import { MANTIS_STORY } from './side-story-mantis.js';
import { HYDRA_STORY } from './side-story-hydra.js';
import { FIELD_TYPES, StoryField } from './story-field.js';

/** @typedef {import('./side-story-kit.js').SideChapter} SideChapter */
/** @typedef {import('./side-story-kit.js').SideStage} SideStage */

/** @type {Record<string, SideChapter[]>} */
export const SIDE_STORIES = {
  yogurt_yeti: YETI_STORY,
  melon_mint_mantis: MANTIS_STORY,
  boba_basilisk: HYDRA_STORY,
};

const STAGE_COLOR = '#ffe46c';
const SMASH_COLOR = '#7ef4ff';
/** Story maps are seen from further back than a normal fight. */
const STORY_VIEW = 1.4;

export class StoryDirector extends CampaignDirector {
  /** @param {any} game @param {HTMLElement} uiRoot */
  constructor(game, uiRoot) {
    super(game, uiRoot);
    /** @type {{ id: string, num: number, chapter: SideChapter } | null} */
    this.side = null;
    this.stageIdx = 0;
    this.stageT = 0;
    this.stageHeld = 0;
    this._stageHalf = false;
    this._stageCount = 0;
    this._stageBase = 0;
    this._ringT = 0;
    this._cutDelay = 0;
    /** The rival of the running chapter, kept after they stop fighting. @type {any} */
    this.sideRival = null;
    this._rivalCalm = false;
    /** Convoys, cubs, trucks and places to visit. */
    this.field = new StoryField(game);
    this._leashText = '';

    this.sideCard = document.createElement('div');
    this.sideCard.className = 'campaign-fail-modal era-free side-card hidden';
    this.sideCard.id = 'side-story-card';
    this.sideCard.addEventListener('click', (e) => {
      const btn = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-side-act]'));
      if (btn) this._runCardAction(btn.dataset.sideAct || '');
    });
    uiRoot.appendChild(this.sideCard);

    /** Titan whose chapter list is open, over the title screen or the pause menu. @type {string | null} */
    this._listId = null;
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this._listId || this.comic.isOpen || e.code !== 'Escape') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this._closeChapterList();
      },
      true
    );
  }

  /** @returns {SideStage | null} */
  get stage() {
    return this.side?.chapter.stages[this.stageIdx] || null;
  }

  // ---- Starting and stopping ----

  /**
   * Play the story of the titan picked on the title screen: Banquet's campaign, or one of the side stories.
   * @param {string} titanId @param {number} [chapterNum=0] `0` continues from saved progress. @param {boolean} [skipIntro=false]
   */
  startStory(titanId, chapterNum = 0, skipIntro = false) {
    if (!hasSideStory(titanId)) {
      this.startCourse(0, skipIntro);
      return;
    }
    const { next, total } = loadSideProgress(titanId);
    this._startChapter(titanId, chapterNum >= 1 ? clamp(Math.floor(chapterNum), 1, total) : next, skipIntro);
  }

  /** @param {number} [courseNum] @param {boolean} [skipIntro] */
  startCourse(courseNum = 1, skipIntro = false) {
    this._leaveSide();
    super.startCourse(courseNum, skipIntro);
  }

  stopCampaign() {
    this._leaveSide();
    super.stopCampaign();
  }

  _leaveSide() {
    if (this.side) {
      const p = this.game.player;
      if (p) {
        p._restraintMode = null;
        p._campaignDr = 0;
      }
      if (this.sideRival) this.sideRival._restraintMode = null;
    }
    if (this.game.soulsCam) this.game.soulsCam.wide = 1;
    this.side = null;
    this.sideRival = null;
    this._rivalCalm = false;
    this.field?.clear();
    /** @type {any} */ (this.game.city).hazardFoe = null;
    this._closeChapterList();
    this.uiRoot.classList.remove('mode-side-story');
  }

  /** @param {string} titanId @param {number} num @param {boolean} skipIntro @param {number} [fromStage=0] */
  _startChapter(titanId, num, skipIntro, fromStage = 0) {
    const chapter = SIDE_STORIES[titanId][num - 1];
    const g = this.game;
    this._stopDossierTape();
    g.ensureShadersWarmed?.();
    this._leaveSide();
    this.side = { id: titanId, num, chapter };
    g.soulsCam.wide = STORY_VIEW;
    this._archiveOrigin = 'campaign';
    this._resetArmed = false;
    this.active = true;
    this.courseNum = chapter.mood;
    this.courseId = `side_${titanId}_${num}`;
    this.phaseTimer = 0;
    this.courseElapsed = 0;
    this.checkpointPhase = null;
    this.lastGrade = null;
    this._waveMinions = [];
    this._outroDelay = 0;
    this.holdKoModal = true;
    this.comic.abort();
    this.roadModal.classList.add('hidden');
    this.failModal.classList.add('hidden');
    this.uiRoot.classList.add('mode-campaign', 'mode-side-story');
    this.cutIn.clear();
    this.cutIn.setCourse(chapter.cutBg, `story-${chapter.plate}`);
    this.elBonus.textContent = '';
    this.elBonus.classList.remove('done');

    this._stageChapter(chapter, fromStage);
    if (skipIntro) {
      this._beginChapter(fromStage);
      return;
    }
    this.phase = 'intro_comic';
    this.objEl.classList.add('hidden');
    g.hud.clearCallouts();
    this.comic.open(chapter.intro, g, () => this._beginChapter(fromStage));
  }

  /** Set the arena, the player's titan and any young allies. @param {SideChapter} chapter @param {number} fromStage */
  _stageChapter(chapter, fromStage) {
    const g = this.game;
    const side = /** @type {{ id: string, num: number }} */ (this.side);
    const meta = SIDE_STORY_META[side.id];
    const ar = ARENA_SPECS[meta.chapters[side.num - 1].arenaId];
    this.layers.ensureCutInsLoaded(7);
    this.layers.ensureKey(`story-${chapter.plate}`);

    g.battleMode = 'campaign';
    g.city.setArena(ar.id);
    g.pixel.applyArenaLighting(ar.lighting, themeOf(ar.id));
    const me = g.roster.find((/** @type {any} */ f) => f.spec.id === side.id);
    const other = g.roster.find((/** @type {any} */ f) => f !== me);
    g.player = me;
    g.rivals = [other];
    g.rival = other;
    g._syncActiveRoster();
    g.resetMatch();
    g.rivals = [];
    g._syncActiveRoster();

    me.resetAt(chapter.spawn[0], chapter.spawn[1], chapter.spawn[1] > 0 ? Math.PI : 0);
    g._prevAlive = [true];
    g.hud.clearCallouts();
    this.collarSevered = chapter.free;
    resetCampaignStoryFlags(this);
    resetCampaignBossTactics(g, this);
    g.tortoise._restraintMode = null;
    me._restraintMode = chapter.restraint || null;
    me._collarOverload = false;
    me._campaignDr = chapter.guard || 0;
    updateTitanAnimation(me, 1 / 60, null);
    if (chapter.wild) /** @type {any} */ (g.city).campaignMode = false;

    this.field.reset(chapter, fromStage);
    if (chapter.allies) spawnAlliedHerdBrood(g, chapter.allies);
    else g.minions.reset([]);

    // Retrying from a later stage: put the world back the way the finished stages left it.
    for (const done of chapter.stages.slice(0, fromStage)) {
      if (done.unleash) me._restraintMode = null;
      if (done.type !== 'smash') continue;
      const left = g.city.buildings.filter((/** @type {any} */ b) => done.kinds?.includes(b.kind));
      for (const b of left.slice(0, done.count || 1)) preClearCheckpointBuilding(g, this, b, 10, 520);
    }
    if (fromStage > 0) {
      g.hazards.reset();
      const last = chapter.stages.slice(0, fromStage).reverse().find((s) => s.rival);
      if (last && !last.frees) this._deployRival(last);
    }

    this.objEl.classList.toggle('feral-broken', chapter.free);
    this.objEl.classList.remove('holding-bulkhead');
    this.objEl.style.removeProperty('--hold-pct');
    this.objEl.style.removeProperty('--hold-frac');
    this.elCourse.textContent = `${meta.title.toUpperCase()} // ${side.num} OF ${meta.chapters.length}`;
    this._leashText = chapter.leash;
    this.elLeash.textContent = chapter.leash;
    this.elLeash.classList.remove('warn');
    // Each opening is placed for the default view; a finisher may have left the camera facing another way
    g.soulsCam.targetYaw = g.soulsCam.baseYaw;
    g.soulsCam.snapTo(g.player, g.rivals);
    g.pixel.syncOrthoFrustumAndSnap();
  }

  /** @param {number} fromStage */
  _beginChapter(fromStage) {
    const side = /** @type {{ id: string, chapter: SideChapter }} */ (this.side);
    this.phase = 'combat';
    this.phaseTimer = 0;
    this.objEl.classList.remove('hidden');
    this.layers.ensureSpreadLoaded(side.chapter.outro);
    this._enterStage(fromStage);
    this.game.soulsCam.snapTo(this.game.player, this.game.rivals);
    this.game.audio.playRoar(side.id, 0.95);
  }

  // ---- Stages ----

  /** @param {SideStage} st */
  _deployRival(st) {
    const g = this.game;
    const spec = /** @type {NonNullable<SideStage['rival']>} */ (st.rival);
    const r = g.roster.find((/** @type {any} */ f) => f.spec.id === spec.id);
    deployCampaignBoss(g, r, { x: spec.x, z: spec.z, hpScale: spec.hp, ringColor: r.spec.themeColor });
    if (st.keepRival) r._restraintMode = null;
    else if (spec.id === 'sandwich_tortoise') r._restraintMode = 'neural';
    r._campaignLiberateKo = Boolean(st.frees);
    r._campaignSurviveKo = !st.frees;
    this.sideRival = r;
    this._rivalCalm = false;
    this.allowSoloCombat = false;
  }

  /** The rival stops fighting and stands where they are; nobody dies in these stories. */
  _calmRival() {
    const g = this.game;
    const r = this.sideRival;
    if (!r || this._rivalCalm) return;
    this._rivalCalm = true;
    this.allowSoloCombat = true;
    if (!r.isAlive) return;
    const { x, z, yaw, hp, _restraintMode: restraint } = r;
    g.rivals = [];
    g._syncActiveRoster();
    g._prevAlive = [g.player.isAlive];
    r.resetAt(x, z, yaw);
    r.hp = hp;
    r._restraintMode = restraint;
    r.rig.root.visible = true;
    g.fx?.setTelegraph?.(r.slot, false, 0, 0, 0, 0, 'ring', 0, 0);
    updateTitanAnimation(r, 1 / 60, null);
  }

  /** @param {number} idx */
  _enterStage(idx) {
    const g = this.game;
    this.stageIdx = idx;
    const st = /** @type {SideStage} */ (this.stage);
    this.stageT = 0;
    this.stageHeld = 0;
    this._stageHalf = false;
    this._ringT = 0;
    this._cutDelay = idx === 0 ? 0.45 : 0.1;
    this.checkpointPhase = idx > 0 ? `stage_${idx}` : null;

    if (st.calm) this._calmRival();
    if (st.unleash) {
      g.player._restraintMode = null;
      g.audio.playCollarShatter?.();
      g.audio.playRoar(g.player.spec.id, 1.05);
    }
    if (st.rival) this._deployRival(st);
    const fighting = g.rivals.some((/** @type {any} */ r) => r.isAlive);
    this.allowSoloCombat = !fighting;
    /** @type {any} */ (g.city).hazardFoe = fighting && (st.keepRival || ['hold', 'stand', 'escort'].includes(st.type)) ? this.sideRival : null;

    this._waveMinions = [];
    this.field.enter(st);
    if (st.wave) {
      // The Hydra's earlier votes decide who turns up, and in what state
      const { votes } = this.field;
      const wave = st.wave.slice(0, votes.has('pearl') ? -1 : undefined).map((w) => (votes.has('straw') ? { ...w, hpScale: (w.hpScale || 1) * 0.6 } : w));
      const dormant = g.roster.find((/** @type {any} */ f) => f !== g.player && !g.rivals.includes(f) && f !== this.sideRival);
      this._waveMinions = spawnEnemyBroodWave(g, dormant, wave);
    }
    // Targets that already fell in an earlier stage do not count; ask for what is still standing.
    const kinds = st.kinds || [];
    this._stageBase = countDemolishedBuildings(g.city, kinds);
    const standing = g.city.buildings.filter((/** @type {any} */ b) => kinds.includes(b.kind)).length - this._stageBase;
    this.targetFacilities = st.type === 'smash' ? Math.min(st.count || 1, standing) : 0;
    this._stageCount = 0;
    this.destroyedFacilities = 0;
    for (const b of g.city.buildings) b.isObjective = Boolean(st.kinds?.includes(b.kind));
    if (st.leash) this._leashText = st.leash;
    this.elLeash.textContent = this._leashText;
    if (st.banner) g.hud.showStandoffBanner(st.banner[0], st.banner[1]);
    this._paintGoal(st);
  }

  /** How far along the stage is, as `done` of `total`, plus what to show. @param {SideStage} st */
  _stageProgress(st) {
    if (FIELD_TYPES.has(st.type)) return this.field.progress();
    const r = this.sideRival;
    if (st.type === 'smash') return { frac: this._stageCount / (this.targetFacilities || 1) || (this.targetFacilities ? 0 : 1), n: this._stageCount, t: this.targetFacilities, s: 0 };
    if (st.type === 'wave') {
      const t = this._waveMinions.length;
      const n = this._waveMinions.filter((m) => !m.isAlive).length;
      return { frac: t ? n / t : 1, n, t, s: 0 };
    }
    if (st.type === 'duel') {
      const floor = st.spareAt || 0;
      const guard = r?.isAlive ? clamp((r.hp / (r._campaignMaxHp || r.spec.maxHp) - floor) / (1 - floor), 0, 1) : 0;
      return { frac: 1 - guard, n: Math.ceil(guard * 100), t: 100, s: 0 };
    }
    const secs = st.seconds || 1;
    const spent = st.type === 'hold' ? this.stageT : this.stageHeld;
    const frac = clamp(spent / secs, 0, 1);
    const t = st.shown || secs;
    return { frac, n: Math.floor(frac * t), t, s: Math.max(0, Math.ceil(secs - spent)) };
  }

  /** @param {SideStage} st */
  _paintGoal(st) {
    const p = this._stageProgress(st);
    const text = st.goal.replace('{n}', String(p.n)).replace('{t}', String(p.t)).replace('{s}', String(p.s));
    if (this.elMain.textContent !== text) this.elMain.textContent = text;
    const tot = this.targetFacilities;
    const sig = `side ${this.destroyedFacilities}/${tot}`;
    if (sig === this._pipSig) return;
    this._pipSig = sig;
    this.elPips.style.display = tot > 0 ? 'flex' : 'none';
    this.elPips.innerHTML = Array.from({ length: tot }, (_, i) => `<i class="camp-obj-pip${i < this.destroyedFacilities ? ' filled' : ''}"></i>`).join('');
  }

  /** Where the player has to stand. @param {SideStage} st */
  _standSpot(st) {
    if (st.at === 'rival') return { x: this.sideRival?.x || 0, z: this.sideRival?.z || 0 };
    return { x: st.at?.[0] || 0, z: st.at?.[1] || 0 };
  }

  /** @param {number} dt */
  _stepStage(dt) {
    const g = this.game;
    const st = this.stage;
    if (!st) return;
    const r = this.sideRival;
    this.stageT += dt;
    this.field.step(dt);
    const left = st.limit ? Math.ceil(st.limit - this.stageT) : 1;
    if (this.field.lost || left <= 0) {
      this.field.lost = true;
      this._failChapter();
      return;
    }
    const note = this.field.status() || (st.limit ? `${st.limitWord} IN ${left}s` : this._leashText);
    if (this.elLeash.textContent !== note) this.elLeash.textContent = note;
    this.elLeash.classList.toggle('warn', Boolean(st.limit && left <= 20));
    if (this._cutDelay > 0) {
      this._cutDelay -= dt;
      if (this._cutDelay <= 0 && st.cut) this.cutIn.trigger(st.cut);
    }

    if (st.type === 'smash') {
      const n = Math.min(this.targetFacilities, countDemolishedBuildings(g.city, st.kinds || []) - this._stageBase);
      for (; this._stageCount < n; this._stageCount++) {
        const line = st.steps?.[this._stageCount];
        if (line) g.hud.world?.spawnWorldBark?.(g.player, line, 'free', 3.4);
      }
      this.destroyedFacilities = this._stageCount;
    } else if (st.type === 'stand') {
      const at = this._standSpot(st);
      const rad = st.radius || 10;
      if (Math.hypot(g.player.x - at.x, g.player.z - at.z) <= rad) this.stageHeld += dt;
      this._ringT -= dt;
      if (this._ringT <= 0) {
        this._ringT = 1.1;
        g.fx.ring(at.x, at.z, rad * 0.86, rad, 0xffe46c, 1.0);
      }
    }

    // The tortoise has to be on their feet when the gate opens.
    if (st.keepRival && r) {
      if (!r.isAlive) {
        this._failChapter();
        return;
      }
      const floor = (r._campaignMaxHp || r.spec.maxHp) * 0.45;
      if (r.hp < floor) r.hp = Math.min(floor, r.hp + 70 * dt);
    }

    const { frac } = this._stageProgress(st);
    this._paintGoal(st);
    if (!this._stageHalf && frac >= 0.5 && frac < 1) {
      this._stageHalf = true;
      if (st.half) this.cutIn.trigger(st.half);
      if (st.rival?.overload && r) r._collarOverload = true;
    }
    const rivalDown = Boolean(st.type === 'hold' && r && !r.isAlive);
    if ((frac < 1 && !rivalDown) || g.powerDirector.active) return;
    if (this.stageIdx >= this._stageTotal() - 1) {
      this._winChapter();
      return;
    }
    // A second wind between stages
    g.player.hp = Math.min(g.player.spec.maxHp, g.player.hp + g.player.spec.maxHp * 0.2);
    this._enterStage(this.stageIdx + 1);
  }

  _stageTotal() {
    return this.side?.chapter.stages.length || 0;
  }

  getObjectiveBeacons() {
    if (!this.side) return super.getObjectiveBeacons();
    const st = this.stage;
    const p = this.game.player;
    if (!st?.beacon || this.phase !== 'combat' || !p) return [];
    const label = st.beacon;
    if (FIELD_TYPES.has(st.type)) return this.field.beacons();
    if (st.type === 'wave') {
      return this._waveMinions.filter((m) => m.isAlive).slice(0, 4).map((m) => ({ wx: m.x, wy: 10.5, wz: m.z, label, color: SMASH_COLOR }));
    }
    if (st.type === 'stand') {
      const at = this._standSpot(st);
      return [{ wx: at.x, wy: 6, wz: at.z, label, color: STAGE_COLOR }];
    }
    /** @param {any} b */
    const dist = (b) => Math.hypot(b.x - p.x, b.z - p.z);
    return this.game.city.buildings
      .filter((/** @type {any} */ b) => st.kinds?.includes(b.kind) && !isCampBldDown(b))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => dist(a) - dist(b))
      .slice(0, 4)
      .map((/** @type {any} */ b) => ({
        bldId: b.id ?? this.game.city.buildings.indexOf(b),
        wx: b.x,
        wy: (b.maxStandingH ?? b.h) + 3.8,
        wz: b.z,
        label,
        color: SMASH_COLOR,
        hpFrac: getBuildingIntegrity(b),
      }));
  }

  // ---- Winning, failing and the card between chapters ----

  _winChapter() {
    const g = this.game;
    const side = /** @type {{ id: string, num: number, chapter: SideChapter }} */ (this.side);
    this._calmRival();
    for (const m of this._waveMinions) {
      if (!m.isAlive) continue;
      m.hp = 0;
      m.phase = 'ko';
      m.phaseTime = 0;
      m.phaseDur = 1.1;
    }
    this.phase = 'outro_wait';
    this._outroDelay = 3.2;
    this.elMain.textContent = side.chapter.win[0];
    recordSideChapter(side.id, side.num);
    g.titleMenu?.refreshCampaignUi?.();
    if (g.player.isAlive) g.player.beginVictory(resolveHeroCameraYaw(g, g.player));
    g.audio.playCampaignVictorySting?.(this.courseNum);
    g.hud.showCallout('Chapter complete', side.chapter.win[1], '#ffd35c');
  }

  _failChapter() {
    this.phase = 'failed';
    this._clearCampaignFx();
    this.elMain.textContent = 'CHAPTER FAILED';
    this.elLeash.classList.add('warn');
    this.game.audio?.playDefeatSting?.();
    this._showFailModal();
  }

  _showFailModal() {
    if (!this.side) {
      super._showFailModal();
      return;
    }
    const { id, num, chapter } = this.side;
    const hasCp = Boolean(this.checkpointPhase);
    const name = TITAN_SPECS[/** @type {KB.TitanId} */ (id)].name;
    const down = this.field.lost ? 'TOO LATE' : this.game.player.isAlive ? 'TOO MUCH' : `${name.toUpperCase()} DOWN`;
    this.failModal.classList.toggle('era-free', chapter.free);
    this.failModal.innerHTML = `
      <div class="cfm-card">
        <div class="cfm-stamp">${down}</div>
        <h2 class="cfm-title">${SIDE_STORY_META[id].chapters[num - 1].title}</h2>
        <p class="cfm-dispatch">${chapter.fail[0]}</p>
        <p class="cfm-hint">${chapter.fail[1]}</p>
        <div class="cfm-actions">
          <button type="button" class="comic-btn primary" data-fail-act="checkpoint" id="camp-fail-retry">${hasCp ? 'Retry from Checkpoint' : 'Retry Chapter'} <kbd>Enter</kbd></button>
          ${hasCp ? '<button type="button" class="comic-btn" data-fail-act="restart">Restart Chapter <kbd>R</kbd></button>' : ''}
          <button type="button" class="comic-btn" data-fail-act="title">Title Menu <kbd>Esc</kbd></button>
        </div>
      </div>`;
    this.failModal.classList.remove('hidden');
  }

  retryCurrentCourse() {
    if (this.side) this._startChapter(this.side.id, this.side.num, true);
    else super.retryCurrentCourse();
  }

  retryCheckpointOrCourse() {
    if (this.side) this._startChapter(this.side.id, this.side.num, true, this.checkpointPhase ? this.stageIdx : 0);
    else super.retryCheckpointOrCourse();
  }

  /** The next untold side story, if any. @returns {string | null} */
  _nextStoryId() {
    const ids = Object.keys(SIDE_STORIES);
    const at = ids.indexOf(this.side?.id || '');
    const later = [...ids.slice(at + 1), ...ids.slice(0, Math.max(0, at))];
    return later.find((id) => loadSideProgress(id).cleared.length < SIDE_STORIES[id].length) || null;
  }

  _showCard() {
    const { id, num } = /** @type {{ id: string, num: number }} */ (this.side);
    const meta = SIDE_STORY_META[id];
    const next = meta.chapters[num];
    const other = next ? null : this._nextStoryId();
    const primary = next
      ? `<button type="button" class="comic-btn primary" data-side-act="next">Chapter ${num + 1}: ${next.title} <kbd>Enter</kbd></button>`
      : other
        ? `<button type="button" class="comic-btn primary" data-side-act="other">Next story: ${SIDE_STORY_META[other].title} <kbd>Enter</kbd></button>`
        : '';
    this.phase = 'dossier';
    this.sideCard.innerHTML = `
      <div class="cfm-card">
        <div class="cfm-stamp">${next ? 'CHAPTER CLEARED' : 'STORY COMPLETE'}</div>
        <h2 class="cfm-title">${meta.title}</h2>
        <p class="cfm-sub">${next ? `Next: ${next.hook}` : other ? 'There are other sides to this story.' : 'Every side of the story is told.'}</p>
        <div class="cfm-actions">
          ${primary}
          <button type="button" class="comic-btn" data-side-act="replay">Replay Chapter ${num} <kbd>R</kbd></button>
          <button type="button" class="comic-btn${primary ? '' : ' primary'}" data-side-act="title">Title Menu <kbd>${primary ? 'Esc' : 'Enter'}</kbd></button>
        </div>
      </div>`;
    this.sideCard.classList.remove('hidden');
  }

  /**
   * "Comics and replays" opens the chapter list when a side story is picked or running, and Banquet's dossier otherwise.
   * @param {'campaign' | 'title' | 'pause'} [origin]
   */
  openArchiveModal(origin = 'campaign') {
    const id = origin === 'title' ? this.game.titleMenu?.selectedId : this.side?.id;
    if (hasSideStory(id)) this._openChapterList(id);
    else super.openArchiveModal(origin);
  }

  /** @param {string} id */
  _openChapterList(id) {
    const meta = SIDE_STORY_META[id];
    const { cleared, next, total } = loadSideProgress(id);
    const open = cleared.length >= total ? total : next;
    const rows = meta.chapters.map((c, i) => {
      const n = i + 1;
      const locked = n > open;
      return `
        <li class="side-row${locked ? ' locked' : ''}">
          <span class="side-row-name">${n}. ${c.title}</span>
          ${locked ? '<span class="side-row-note">Locked</span>' : `
          <button type="button" class="comic-btn" data-side-act="read:${n}" aria-label="Read ${c.title}">Read</button>
          <button type="button" class="comic-btn primary" data-side-act="play:${n}" aria-label="Play ${c.title}">Play</button>`}
        </li>`;
    });
    this._listId = id;
    this.sideCard.innerHTML = `
      <div class="cfm-card">
        <div class="cfm-stamp">${TITAN_SPECS[/** @type {KB.TitanId} */ (id)].name}</div>
        <h2 class="cfm-title">${meta.title}</h2>
        <ol class="side-rows">${rows.join('')}</ol>
        <div class="cfm-actions">
          <button type="button" class="comic-btn" data-side-act="close">Close <kbd>Esc</kbd></button>
        </div>
      </div>`;
    this.sideCard.classList.remove('hidden');
  }

  _closeChapterList() {
    this._listId = null;
    this.sideCard?.classList.add('hidden');
  }

  /** Read a chapter's pages again: its opening, then its ending once cleared. @param {string} id @param {number} num */
  _readChapter(id, num) {
    const { intro, outro } = SIDE_STORIES[id][num - 1];
    const pages = loadSideProgress(id).cleared.includes(num) ? [intro, outro] : [intro];
    const back = () => this._openChapterList(id);
    this.sideCard.classList.add('hidden');
    /** @param {number} i */
    const show = (i) =>
      this.comic.open(pages[i], this.game, () => (i + 1 < pages.length ? show(i + 1) : back()), {
        badgeLabel: `${SIDE_STORY_META[id].title} • Chapter ${num}`,
        ctaLabel: i + 1 < pages.length ? 'Next page' : 'Back to chapters',
        onPrevSpread: i > 0 ? () => show(i - 1) : null,
        onExitArchive: back,
      });
    show(0);
  }

  /** @param {string} act */
  _runCardAction(act) {
    const listId = this._listId;
    if (listId) {
      const [verb, num] = act.split(':');
      if (verb === 'read') this._readChapter(listId, Number(num));
      else if (verb === 'play') {
        this.game.userPaused = false;
        this.game.titleMenu?.close();
        this._startChapter(listId, Number(num), false);
      } else this._closeChapterList();
      return;
    }
    const side = this.side;
    if (!side) return;
    const other = this._nextStoryId();
    if (act === 'next') this._startChapter(side.id, side.num + 1, false);
    else if (act === 'other' && other) this.startStory(other);
    else if (act === 'replay') this._startChapter(side.id, side.num, true);
    else this.game.openTitleMenu();
  }

  // ---- Shared hooks ----

  isModalOverlayOpen() {
    return super.isModalOverlayOpen() || Boolean(this.sideCard && !this.sideCard.classList.contains('hidden'));
  }

  /** @param {string} code */
  handleSpecialKey(code) {
    if (this._listId) return code !== 'KeyM';
    if (this.side && !this.sideCard.classList.contains('hidden')) {
      if (code === 'Enter') /** @type {HTMLButtonElement | null} */ (this.sideCard.querySelector('.primary'))?.click();
      else if (code === 'KeyR') this._runCardAction('replay');
      else if (code === 'Escape') this._runCardAction('title');
      return code !== 'KeyM';
    }
    return super.handleSpecialKey(code);
  }

  /**
   * "Erase all story progress" in the pause menu covers the side stories too; the dossier's own reset is Banquet's only.
   * @param {boolean} [startNewRun] @param {boolean} [returnToTitle]
   */
  clearProgressAndRestart(startNewRun = false, returnToTitle = false) {
    if (returnToTitle) for (const id of Object.keys(SIDE_STORIES)) clearSideProgress(id);
    const keep = this.side && !startNewRun && !returnToTitle ? [this.courseNum, this.courseId, this.collarSevered] : null;
    super.clearProgressAndRestart(startNewRun, returnToTitle);
    if (keep && this.side) [this.courseNum, this.courseId, this.collarSevered] = /** @type {[number, string, boolean]} */ (keep);
  }

  /** @param {number} dt */
  update(dt) {
    if (this._listId && !this.comic.isOpen) {
      this._pollModalGamepad(this.sideCard, '.primary', () => this._closeChapterList());
      return true;
    }
    if (!this.side || this.comic.isOpen || !this.roadModal.classList.contains('hidden')) return super.update(dt);
    const g = this.game;
    if (!this.sideCard.classList.contains('hidden')) {
      this._pollModalGamepad(this.sideCard, '.primary', () => this._runCardAction('title'));
      const { id, num } = this.side;
      const done = num >= SIDE_STORIES[id].length;
      g.audio?.updateScore?.(dt, { arenaId: done ? 'eden_domes' : g.city.themeId, era: done ? 'dawn' : 'coldwar', intensity: 0.16, calm: true, collarSevered: done });
      return true;
    }
    if (!this.active || g.userPaused || g.powerDirector?.active) return false;

    this.cutIn.update(dt);
    this.phaseTimer += dt;
    this.courseElapsed += dt;
    if (this.herdShieldCd > 0) this.herdShieldCd = Math.max(0, this.herdShieldCd - dt);
    g.player._campaignSolo = Boolean(this.allowSoloCombat);
    if (this._rivalCalm && this.sideRival?.isAlive) updateTitanAnimation(this.sideRival, dt, null);

    if (!g.player.isAlive && this.phase === 'combat') {
      this._failChapter();
      return false;
    }
    if (this.phase === 'failed') {
      this._pollModalGamepad(this.failModal, '#camp-fail-retry', () => g.openTitleMenu());
      return false;
    }
    this._modalGpPrev = null;
    if (this.phase === 'outro_wait') {
      this._outroDelay -= dt;
      if (this._outroDelay > 0 || g.powerDirector.active) return false;
      const { id, num, chapter } = this.side;
      this.phase = 'outro_comic';
      this.objEl.classList.add('hidden');
      this.cutIn.clear();
      const next = SIDE_STORIES[id][num];
      if (next) this.layers.ensureSpreadLoaded(next.intro);
      this.comic.open(chapter.outro, g, () => this._showCard());
      return true;
    }
    if (this.phase === 'combat') this._stepStage(dt);
    return false;
  }

  serialize() {
    const base = super.serialize();
    if (!base || !this.side) return base;
    const st = this.stage;
    return {
      ...base,
      side: {
        titanId: this.side.id,
        chapter: this.side.num,
        stage: this.stageIdx,
        stageType: st?.type || null,
        progress: st ? +this._stageProgress(st).frac.toFixed(3) : 0,
        cardOpen: !this.sideCard.classList.contains('hidden'),
        cleared: loadSideProgress(this.side.id).cleared,
      },
    };
  }
}
