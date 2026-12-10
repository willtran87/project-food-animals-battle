// @ts-check
/**
 * Wild Harvest — Seven-Course Narrative Campaign Director (`src/campaign/campaign-director.js`).
 * Orchestrates all 7 Courses ("Seven Courses to Extinction") starring fixed protagonist Banquet Shell:
 *  - Multi-plane layered Nano Banana HD pixel-art comic spreads (`COURSE_COMIC_BUNDLES[1..7]`)
 *  - Interactive playable frame-break comic prompts (`[T]` Collar-Break in Issue #5, `[F]` Bulkhead Hold in Issue #7)
 *  - Live combat encounters (`1v0` facilities, `1vPack` broods, `1v1` flagships, max `1v2` staggered in Course 6)
 *  - Permanent `[T]` Herd Shield & Pack Sync-Pounce from Course 5 onward
 *  - Persistent `localStorage` chapter unlocks + clickable Strategic Escalation Dossier / Chapter Select
 */
import { clamp } from '../core/util.js';
import { SEVEN_COURSES_INDEX } from './comic-data.js';
import { COURSE_COMIC_BUNDLES } from './comic-data-late.js';
import { ComicBookOverlay, ComicCutInHud } from './comic-panel.js';
import {
  COURSE_STAGE_META,
  executeHerdShieldRally,
  loadCampaignProgress,
  recordCourseCleared,
  stageCourseArenaAndActors,
  stepLiveCourseEncounter,
} from './campaign-courses.js';

export class CampaignDirector {
  /**
   * @param {any} game
   * @param {HTMLElement} uiRoot
   */
  constructor(game, uiRoot) {
    this.game = game;
    this.uiRoot = uiRoot;
    this.active = false;
    this.courseNum = 1;
    this.courseId = 'course_1';
    /** @type {'inactive' | 'intro_comic' | 'facilities' | 'minions' | 'siege_core' | 'specimen_boss' | 'combat' | 'outro_wait' | 'outro_comic' | 'dossier' | 'failed'} */
    this.phase = 'inactive';
    this.phaseTimer = 0;
    this.allowSoloCombat = false;
    this.holdKoModal = false;
    this.collarSevered = false;
    this.herdShieldCd = 0;

    this.targetFacilities = 6;
    this.destroyedFacilities = 0;
    this._halfCutinShown = false;
    this._startCutinShown = false;
    this._hesitationShown = false;
    this._umbilicalsSevered = 0;
    this._envPulseStep = 0;
    this._outroDelay = 0;
    /** @type {import('../combat/minions.js').MinionFighter[]} */
    this._waveMinions = [];

    this.progress = loadCampaignProgress();

    this.comic = new ComicBookOverlay(uiRoot, {
      isMuted: () => this.game.audio.muted,
    });
    this.cutIn = new ComicCutInHud(uiRoot, this.comic.layers);

    this.objEl = document.createElement('div');
    this.objEl.className = 'campaign-obj-hud hidden';
    this.objEl.id = 'campaign-obj-hud';
    this.objEl.innerHTML = `
      <span class="campaign-obj-course" id="camp-obj-course">COURSE 1 // YIELD CALIBRATION</span>
      <span class="campaign-obj-main" id="camp-obj-main">DEMOLISH TARGET STRUCTURES: 0 / 6</span>
      <span class="campaign-obj-leash" id="camp-obj-leash">NEURAL LEASH: 99.4%</span>
    `;
    uiRoot.appendChild(this.objEl);
    this.elCourse = /** @type {HTMLElement} */ (this.objEl.querySelector('#camp-obj-course'));
    this.elMain = /** @type {HTMLElement} */ (this.objEl.querySelector('#camp-obj-main'));
    this.elLeash = /** @type {HTMLElement} */ (this.objEl.querySelector('#camp-obj-leash'));

    this.roadModal = document.createElement('div');
    this.roadModal.className = 'campaign-road-modal hidden';
    this.roadModal.id = 'campaign-road-modal';
    uiRoot.appendChild(this.roadModal);
    this._bindRoadModalEvents();
    this._renderRoadModal();
  }

  /** @returns {number} Default Course (`1..7`) to launch from Title Menu ("Continue Campaign"). */
  getContinueCourse() {
    this.progress = loadCampaignProgress();
    return clamp(this.progress.unlockedCourse || 1, 1, 7);
  }

  _bindRoadModalEvents() {
    this.roadModal.addEventListener('click', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      const card = /** @type {HTMLElement | null} */ (target.closest('[data-pick-course]'));
      if (card) {
        const pickNum = Number(card.dataset.pickCourse);
        if (pickNum >= 1 && pickNum <= this.progress.unlockedCourse) {
          this.roadModal.classList.add('hidden');
          this.startCourse(pickNum, false);
        }
        return;
      }

      const btn = /** @type {HTMLElement | null} */ (target.closest('[data-road-act]'));
      if (!btn) return;
      const act = btn.dataset.roadAct;
      this.roadModal.classList.add('hidden');
      if (act === 'next') {
        const nextNum = clamp(this.courseNum + 1, 1, 7);
        this.startCourse(nextNum, false);
      } else if (act === 'replay') {
        this.startCourse(this.courseNum, true);
      } else if (act === 'reread') {
        this.startCourse(this.courseNum, false);
      } else if (act === 'title') {
        this.stopCampaign();
        this.game.titleMenu.open('sandwich_tortoise', 'downtown_bayfront', 'campaign', null);
      }
    });
  }

  _renderRoadModal() {
    this.progress = loadCampaignProgress();
    const clearedSet = new Set(this.progress.clearedCourses);
    const allDone = clearedSet.size >= 7 || clearedSet.has(7);
    const hasNext = this.courseNum < 7;
    const nextCourse = SEVEN_COURSES_INDEX[Math.min(6, this.courseNum)];
    const curCourse = SEVEN_COURSES_INDEX[this.courseNum - 1] || SEVEN_COURSES_INDEX[0];

    const itemsHtml = SEVEN_COURSES_INDEX.map((c) => {
      const isCleared = clearedSet.has(c.num);
      const isUnlocked = c.num <= this.progress.unlockedCourse;
      const isNextFocus = (!allDone && c.num === this.courseNum + 1) || (allDone && c.num === 7);
      const cls = [
        'campaign-issue-item',
        isCleared ? 'cleared' : '',
        !isUnlocked ? 'locked' : '',
        isNextFocus ? 'current' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const statusTag = isCleared ? '• CERTIFIED' : isUnlocked ? '• READY TO DEPLOY' : '• CLASSIFIED';
      return `
        <div class="${cls}" data-pick-course="${c.num}">
          <b>ISSUE #${c.num} ${statusTag}</b>
          <div><strong>${c.title.split('//')[1]?.trim() || c.title}</strong> (${c.setting})</div>
          <div style="opacity:0.84;font-size:11.5px;margin-top:2px">${c.scale}</div>
        </div>
      `;
    }).join('');

    const stampLabel = allDone
      ? 'YEAR ZERO POST-HUMAN // TABLE SET'
      : this.courseNum >= 5
        ? 'COLLAR SEVERED // FERAL EXODUS'
        : 'ARMS RACE ESCALATING // CLICK ANY UNLOCKED ISSUE';

    const summaryHtml = allDone
      ? `<strong>Seven Courses Complete:</strong> <em>Banquet Shell</em> held open Project Green Ark’s exterior nursery bay until the surface broods escaped into the snow. Deep underground, <strong>T.A.B.S. v1.0</strong> watches empty chairs and hibernating war-frames—setting the table for <em>Harvest Friends</em> and <em>Harvest Protocol</em>.`
      : `<strong>${curCourse.title} Complete:</strong> ${curCourse.summary} Select any unlocked Issue below or deploy directly into <strong>${nextCourse.title}</strong>.`;

    const nextBtnHtml = hasNext
      ? `<button class="comic-btn primary" data-road-act="next" id="campaign-btn-next-course">
           Deploy Course ${this.courseNum + 1}: ${nextCourse.title.split('//')[1]?.trim() || ''}
         </button>`
      : `<button class="comic-btn primary" data-road-act="title" id="campaign-btn-return-title">Return to Title Menu</button>`;

    const extraTitleBtn = hasNext
      ? `<button class="comic-btn" data-road-act="title" id="campaign-btn-return-title">Title Menu</button>`
      : '';

    this.roadModal.innerHTML = `
      <div class="campaign-road-card">
        <div class="campaign-road-head">
          <h2>${allDone ? 'Post-Human Surface Chronicle' : 'Strategic Escalation Dossier'}</h2>
          <span class="comic-stamp">${stampLabel}</span>
        </div>
        <p style="margin:0 0 8px;font-size:14.2px;line-height:1.35">${summaryHtml}</p>
        <div class="campaign-road-list">${itemsHtml}</div>
        <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap">
          <button class="comic-btn" data-road-act="reread">Re-Read Issue #${this.courseNum}</button>
          <button class="comic-btn" data-road-act="replay">Replay Course ${this.courseNum}</button>
          ${extraTitleBtn}
          ${nextBtnHtml}
        </div>
      </div>
    `;
  }

  /** Exit Campaign Mode cleanly when switching back to Skirmish (`duel_1v1` or `four_way_ffa`). */
  stopCampaign() {
    this.active = false;
    this.phase = 'inactive';
    this.allowSoloCombat = false;
    this.holdKoModal = false;
    this.collarSevered = false;
    this.comic.isOpen = false;
    this.comic.el.classList.add('hidden');
    this.roadModal.classList.add('hidden');
    this.objEl.classList.add('hidden');
    this.objEl.classList.remove('feral-broken');
    this.cutIn.clear();
  }

  /** Backward-compatible alias for `startCourse(1, skipIntro)`. */
  startCourse1(skipIntro = false) {
    this.startCourse(1, skipIntro);
  }

  retryCurrentCourse() {
    this.startCourse(this.courseNum, true);
  }

  /**
   * Launch any Campaign Course (`1..7`) starring fixed protagonist Banquet Shell.
   * Pass `courseNum = 0` to automatically continue from highest unlocked course.
   * @param {number} [courseNum=1]
   * @param {boolean} [skipIntro=false]
   */
  startCourse(courseNum = 1, skipIntro = false) {
    const resolved = courseNum >= 1 && courseNum <= 7 ? Math.floor(courseNum) : this.getContinueCourse();
    const g = this.game;
    this.active = true;
    this.courseNum = resolved;
    this.courseId = `course_${resolved}`;
    this.phaseTimer = 0;
    this.destroyedFacilities = 0;
    this._halfCutinShown = false;
    this._startCutinShown = false;
    this._hesitationShown = false;
    this._umbilicalsSevered = 0;
    this._envPulseStep = 0;
    this._outroDelay = 0;
    this._waveMinions = [];
    this.holdKoModal = true;
    this.comic.isOpen = false;
    this.comic._closing = false;
    this.comic.el.classList.remove('uncropping');
    this.comic.el.classList.add('hidden');
    this.roadModal.classList.add('hidden');
    this.cutIn.clear();

    stageCourseArenaAndActors(this, resolved);

    const bundle = COURSE_COMIC_BUNDLES[/** @type {1|2|3|4|5|6|7} */ (resolved)];
    if (skipIntro) {
      this._beginLiveEncounter();
    } else {
      this.phase = 'intro_comic';
      this.objEl.classList.add('hidden');
      g.hud.clearCallouts();
      this.comic.open(bundle.intro, g, () => {
        this._beginLiveEncounter();
      });
    }
  }

  _beginLiveEncounter() {
    const meta = COURSE_STAGE_META[this.courseNum] || COURSE_STAGE_META[1];
    this.phase = [1, 2, 5].includes(this.courseNum) ? 'facilities' : 'combat';
    this.phaseTimer = 0;
    this.objEl.classList.remove('hidden');
    this.game.soulsCam.snapTo(this.game.player, this.game.rivals);
    this.game.hud.showStandoffBanner(meta.bannerTitle, meta.bannerSub);
    this.game.audio.playRoar('sandwich_tortoise', 0.95);
  }

  /** Trigger Course 5–7 `[T]` Herd Shield & Synchronized Pack Pounce! */
  triggerHerdShieldRally() {
    executeHerdShieldRally(this, false);
  }

  /** Command allied herd juveniles to Sync-Pounce during combo finishers without spending Herd Shield cooldown. */
  triggerPackSyncPounce() {
    executeHerdShieldRally(this, true);
  }

  /**
   * Transition cleanly from final target/boss defeat into the Issue's closing comic spread & Strategic Dossier.
   * @param {string} calloutTitle
   * @param {string} calloutSub
   */
  beginCourseVictory(calloutTitle, calloutSub) {
    if (this.phase === 'outro_wait' || this.phase === 'outro_comic' || this.phase === 'dossier') return;
    this.phase = 'outro_wait';
    this._outroDelay = 1.85;
    this.progress = recordCourseCleared(this.courseNum);
    this.elMain.textContent = `COURSE ${this.courseNum} COMPLETE — OPENING ISSUE #${this.courseNum} CHRONICLE`;
    this.game.audio.playVictoryFanfare();
    this.game.hud.showCallout(calloutTitle, calloutSub, '#ffd35c');
  }

  /**
   * Step campaign objectives, comic overlays, and live cut-ins each frame.
   * @param {number} dt
   * @returns {boolean} `true` if a full-screen comic page or dossier modal is pausing live simulation.
   */
  update(dt) {
    if (!this.active) return false;

    if (this.comic.isOpen) {
      this.comic.update(dt, this.game);
      return true;
    }
    if (!this.roadModal.classList.contains('hidden')) {
      return true;
    }

    this.cutIn.update(dt);
    this.phaseTimer += dt;
    if (this.herdShieldCd > 0) this.herdShieldCd = Math.max(0, this.herdShieldCd - dt);

    const g = this.game;
    if (!g.player.isAlive && this.phase !== 'failed') {
      this.phase = 'failed';
      this.elMain.textContent = `COURSE ${this.courseNum} FAILED — PRESS [ENTER] TO RETRY`;
      this.elLeash.textContent = this.collarSevered ? 'ALPHA DOWN' : 'SIGNAL LOST';
      this.elLeash.classList.add('warn');
      g.hud.showCallout('MISSION FAILED', `Press [Enter] to retry Course ${this.courseNum}`, '#ff7658');
      return false;
    }
    if (this.phase === 'failed') return false;

    if (this.phase === 'outro_wait') {
      this._outroDelay -= dt;
      if (this._outroDelay <= 0 && !g.powerDirector.active) {
        this.phase = 'outro_comic';
        this.objEl.classList.add('hidden');
        this.cutIn.clear();
        const outro = COURSE_COMIC_BUNDLES[/** @type {1|2|3|4|5|6|7} */ (this.courseNum)].outro;
        this.comic.open(outro, g, () => {
          this.phase = 'dossier';
          this._renderRoadModal();
          this.roadModal.classList.remove('hidden');
        });
        return true;
      }
      return false;
    }

    stepLiveCourseEncounter(this, dt);
    return false;
  }

  serialize() {
    if (!this.active) return null;
    return {
      courseNum: this.courseNum,
      courseId: this.courseId,
      phase: this.phase,
      collarSevered: this.collarSevered,
      herdShieldCd: +this.herdShieldCd.toFixed(2),
      unlockedCourse: this.progress.unlockedCourse,
      clearedCourses: this.progress.clearedCourses,
      comicOpen: this.comic.isOpen,
      comicSpreadId: this.comic.isOpen ? this.comic.spread?.id || null : null,
      comicPanelIdx: this.comic.revealedIdx,
      dossierOpen: !this.roadModal.classList.contains('hidden'),
      destroyedFacilities: this.destroyedFacilities,
      targetFacilities: this.targetFacilities,
      cutInActive: this.cutIn.ttl > 0,
    };
  }
}
