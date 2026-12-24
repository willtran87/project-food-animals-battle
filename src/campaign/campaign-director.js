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
import { updateTitanAnimation } from '../titans/anim.js';
import { resolveHeroCameraYaw } from '../combat/commands.js';
import { cancelNarrativeAudioTimers } from '../core/narrative-audio.js';
import { COURSE_COMIC_BUNDLES } from './comic-data-late.js';
import { ComicBookOverlay, ComicCutInHud, ComicLayerCompositor } from './comic-panel.js';
import { renderCampaignRoadModal } from './campaign-dossier.js';
import {
  COURSE_STAGE_META,
  buildClearedComicPlaylist,
  countDemolishedBuildings,
  executeHerdShieldRally,
  loadCampaignProgress,
  recordCourseCleared,
  resetCampaignProgress,
  restoreCourseCheckpoint,
  stageCourseArenaAndActors,
  stepLiveCourseEncounter,
} from './campaign-courses.js';
import {
  COURSE_UNLOCK_ARENA,
  computeCourseYieldGrade,
  getCampaignObjectiveBeacons,
} from './campaign-boss-ai.js';
import { ARENA_SPECS } from '../world/arenas.js';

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
    /** @type {'inactive' | 'intro_comic' | 'facilities' | 'minions' | 'siege_core' | 'specimen_boss' | 'combat' | 'bulkhead_hold' | 'outro_wait' | 'outro_comic' | 'dossier' | 'failed'} */
    this.phase = 'inactive';
    this.phaseTimer = 0;
    this.courseElapsed = 0;
    /** @type {string | null} */
    this.checkpointPhase = null;
    /** @type {{ grade: string, hpPct: number, timeSec: number, destroyed?: number, parries?: number, pensFreed?: number } | null} */
    this.lastGrade = null;
    this.allowSoloCombat = false;
    this.holdKoModal = false;
    this.collarSevered = false;
    this.herdShieldCd = 0;

    this.targetFacilities = 6;
    this.destroyedFacilities = 0;
    this._halfCutinShown = false;
    this._leashBonusNote = '';
    this._startCutinShown = false;
    this._hesitationShown = false;
    this._umbilicalsSevered = 0;
    this._envPulseStep = 0;
    this._bulkheadHoldTime = 0;
    this._bulkheadHolding = false;
    this._c7SiphonBark = false;
    this._herdEscaped = 0;
    this._herdTotal = 0;
    this._outroDelay = 0;
    /** @type {'campaign' | 'title' | 'pause'} */
    this._archiveOrigin = 'campaign';
    this._resetArmed = false;
    /** @type {string | null} */
    this._selectedCastKey = null;
    /** @type {import('../combat/minions.js').MinionFighter[]} */
    this._waveMinions = [];

    this.progress = loadCampaignProgress();

    this.layers = new ComicLayerCompositor(() => {
      this.comic?.queueArtRefresh();
      if (this.cutIn?.ttl > 0) this.cutIn._paintArt();
    });
    this.comic = new ComicBookOverlay(uiRoot, {
      isMuted: () => this.game.audio.muted,
      layers: this.layers,
    });
    this.cutIn = new ComicCutInHud(uiRoot, this.layers, this.game.audio);

    this.objEl = document.createElement('div');
    this.objEl.className = 'campaign-obj-hud hidden';
    this.objEl.id = 'campaign-obj-hud';
    this.objEl.innerHTML = `
      <div class="campaign-obj-meta">
        <span class="campaign-obj-course" id="camp-obj-course">COURSE 1 // YIELD CALIBRATION</span>
        <span class="campaign-obj-leash" id="camp-obj-leash">NEURAL LEASH: 99.4%</span>
      </div>
      <span class="campaign-obj-main" id="camp-obj-main">DEMOLISH TARGET STRUCTURES: 0 / 6</span>
      <div class="camp-obj-pips" id="camp-obj-pips"></div>
      <span class="campaign-obj-bonus" id="camp-obj-bonus"></span>
    `;
    uiRoot.appendChild(this.objEl);
    this.elCourse = /** @type {HTMLElement} */ (this.objEl.querySelector('#camp-obj-course'));
    this.elPips = /** @type {HTMLElement} */ (this.objEl.querySelector('#camp-obj-pips'));
    this._pipSig = '';
    this.elMain = /** @type {HTMLElement} */ (this.objEl.querySelector('#camp-obj-main'));
    this.elLeash = /** @type {HTMLElement} */ (this.objEl.querySelector('#camp-obj-leash'));
    this.elBonus = /** @type {HTMLElement} */ (this.objEl.querySelector('#camp-obj-bonus'));
    this.bonusDone = false;

    this.roadModal = document.createElement('div');
    this.roadModal.className = 'campaign-road-modal hidden';
    this.roadModal.id = 'campaign-road-modal';
    uiRoot.appendChild(this.roadModal);
    this._bindRoadModalEvents();
    this._renderRoadModal();

    this.failModal = document.createElement('div');
    this.failModal.className = 'campaign-fail-modal hidden';
    this.failModal.id = 'campaign-fail-modal';
    this.failModal.addEventListener('click', (e) => {
      const btn = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-fail-act]'));
      if (!btn) return;
      const act = btn.dataset.failAct;
      if (act === 'checkpoint') this.retryCheckpointOrCourse();
      else if (act === 'restart') this.retryCurrentCourse();
      else if (act === 'title') this.game.openTitleMenu();
    });
    uiRoot.appendChild(this.failModal);
  }

  /** @returns {number} Default Course (`1..7`) to launch from Title Menu ("Continue Campaign"). */
  getContinueCourse() {
    this.progress = loadCampaignProgress();
    return clamp(this.progress.unlockedCourse || 1, 1, 7);
  }

  /** @returns {boolean} True when either a full-screen Comic Spread or the Archive/Dossier modal is open. */
  isModalOverlayOpen() {
    return Boolean(this.comic.isOpen || !this.roadModal.classList.contains('hidden'));
  }

  /**
   * Open the Strategic Dossier & Comic Chronicle from the Title Menu, Pause Menu, or Campaign flow.
   * @param {'campaign' | 'title' | 'pause'} [origin='campaign']
   */
  openArchiveModal(origin = 'campaign') {
    this._archiveOrigin = origin;
    this._resetArmed = false;
    this._renderRoadModal();
    this.roadModal.classList.remove('hidden');
  }

  _stopDossierTape() {
    clearTimeout(this._tapeTimer);
    cancelNarrativeAudioTimers();
    if (this.game.audio) /** @type {any} */ (this.game.audio)._demoDuckT = 0;
    this.roadModal?.querySelectorAll('.tape-play-btn.playing').forEach((el) => {
      el.classList.remove('playing');
      el.textContent = '\u25B6 PLAY LOG';
    });
  }

  closeArchiveModal() {
    this._stopDossierTape();
    this._resetArmed = false;
    this.roadModal.classList.add('hidden');
    if (this._archiveOrigin === 'title' && this.game.titleMenu?.isOpen) {
      this.game.titleMenu.refreshCampaignUi?.();
    }
  }

  /**
   * Open an unlocked/cleared comic spread or full multi-spread story playlist in Archive Reader mode (no combat drop).
   * @param {'intro' | 'outro' | 'issue' | 'all'} mode
   * @param {number} [courseNum=1]
   * @param {'campaign' | 'title' | 'pause'} [origin=this._archiveOrigin]
   */
  openComicArchivePlaylist(mode, courseNum = 1, origin = this._archiveOrigin) {
    this.progress = loadCampaignProgress();
    const playlist = buildClearedComicPlaylist(this.progress, mode, courseNum);
    if (!playlist.length) return;
    this._stopDossierTape();
    this._archiveOrigin = origin;
    this._resetArmed = false;
    this.roadModal.classList.add('hidden');

    const reopenDossier = () => {
      this._renderRoadModal();
      this.roadModal.classList.remove('hidden');
    };

    /** @param {number} idx */
    const showAt = (idx) => {
      const item = playlist[idx];
      if (!item) {
        reopenDossier();
        return;
      }
      const hasNext = idx < playlist.length - 1;
      const nextLabel = hasNext ? `Next: ${playlist[idx + 1].label}` : 'Back to Comic Archive';
      this.comic.open(
        item.spread,
        this.game,
        () => {
          if (hasNext) showAt(idx + 1);
          else reopenDossier();
        },
        {
          badgeLabel: `ARCHIVE ${idx + 1}/${playlist.length} • ${item.label}`,
          ctaLabel: nextLabel,
          onPrevSpread: idx > 0 ? () => showAt(idx - 1) : null,
          onExitArchive: reopenDossier,
        }
      );
    };

    showAt(0);
  }

  /** Clear progress and optionally start a new Issue #1 run. @param {boolean} [startNewRun=false] @param {boolean} [returnToTitle=false] */
  clearProgressAndRestart(startNewRun = false, returnToTitle = false) {
    this._stopDossierTape();
    this.progress = resetCampaignProgress();
    this._resetArmed = false;
    this.courseNum = 1;
    this.courseId = 'course_1';
    this.collarSevered = false;
    this.game.titleMenu?.refreshCampaignUi?.();

    if (startNewRun) {
      this.game.userPaused = false;
      this.game.titleMenu?.close();
      this.roadModal.classList.add('hidden');
      this.startCourse(1, false);
      this.game.pixel.render(this.game.scene, 1 / 60);
      return;
    }

    if (returnToTitle) {
      this.game.userPaused = false;
      this.stopCampaign();
      this.game.titleMenu.open('sandwich_tortoise', 'downtown_bayfront', 'campaign', null);
      return;
    }

    if (this.active && this._archiveOrigin === 'campaign') {
      this._archiveOrigin = 'title';
      this.stopCampaign();
      this.game.titleMenu.open('sandwich_tortoise', 'downtown_bayfront', 'campaign', null);
      this.openArchiveModal('title');
      return;
    }

    this._renderRoadModal();
  }

  _bindRoadModalEvents() {
    window.addEventListener(
      'keydown',
      (e) => {
        if (this.roadModal.classList.contains('hidden') || this.comic.isOpen || e.repeat) return;
        if (e.code === 'Escape' && this._archiveOrigin !== 'campaign') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.closeArchiveModal();
        } else if (e.code === 'Enter' && !this._resetArmed && !(document.activeElement && document.activeElement.tagName === 'BUTTON')) {
          const cta = /** @type {HTMLButtonElement | null} */ (
            this.roadModal.querySelector('#campaign-btn-next-course, #campaign-btn-continue, #campaign-btn-return-title')
          );
          if (cta) {
            e.preventDefault();
            e.stopImmediatePropagation();
            cta.click();
          }
        }
      },
      true
    );

    this.roadModal.addEventListener('click', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);

      const castBtn = /** @type {HTMLElement | null} */ (target.closest('[data-cast-key]'));
      if (castBtn && castBtn.dataset.castKey) {
        this._stopDossierTape();
        const ck = castBtn.dataset.castKey;
        this._selectedCastKey = this._selectedCastKey === ck ? null : ck;
        this._renderRoadModal();
        this.game.audio?.playUiBlip?.(440, 620, 0.05);
        return;
      }

      const tapeBtn = /** @type {HTMLElement | null} */ (target.closest('[data-play-tape]'));
      if (tapeBtn && tapeBtn.dataset.playTape) {
        const wasPlaying = tapeBtn.classList.contains('playing');
        this._stopDossierTape();
        if (wasPlaying) return;
        const tKind = tapeBtn.dataset.playTape;
        const durMap = { c1: 1800, c2: 1900, c3: 2100, c4: 2200, c5: 2600, c6: 2200, c7: 3250, blackbox: 3200 };
        const durMs = durMap[/** @type {keyof typeof durMap} */ (tKind)] || 2200;
        if (this.game.audio) /** @type {any} */ (this.game.audio)._demoDuckT = durMs / 1000;
        this.game.audio?.playTapePlayback?.(tKind);
        tapeBtn.classList.add('playing');
        tapeBtn.textContent = '\u25A0 PLAYING';
        this._tapeTimer = setTimeout(() => {
          tapeBtn.classList.remove('playing');
          tapeBtn.textContent = '\u25B6 PLAY LOG';
        }, durMs);
        return;
      }

      const readBtn = /** @type {HTMLElement | null} */ (target.closest('[data-read-comic]'));
      if (readBtn && readBtn.dataset.readComic) {
        const [numStr, modeStr] = readBtn.dataset.readComic.split(':');
        const cNum = Number(numStr);
        const rMode = /** @type {'intro' | 'outro' | 'issue'} */ (
          modeStr === 'outro' ? 'outro' : modeStr === 'issue' ? 'issue' : 'intro'
        );
        this.openComicArchivePlaylist(rMode, cNum, this._archiveOrigin);
        return;
      }

      const playBtn = /** @type {HTMLElement | null} */ (target.closest('[data-play-course]'));
      if (playBtn && playBtn.dataset.playCourse) {
        const pNum = Number(playBtn.dataset.playCourse);
        if (pNum >= 1 && pNum <= this.progress.unlockedCourse) {
          this.game.userPaused = false;
          this.game.titleMenu?.close();
          this.roadModal.classList.add('hidden');
          this.startCourse(pNum, false);
        }
        return;
      }

      const card = /** @type {HTMLElement | null} */ (target.closest('[data-pick-course]'));
      if (card) {
        const pickNum = Number(card.dataset.pickCourse);
        if (pickNum >= 1 && pickNum <= this.progress.unlockedCourse) {
          this.game.userPaused = false;
          this.game.titleMenu?.close();
          this.roadModal.classList.add('hidden');
          this.startCourse(pickNum, false);
        }
        return;
      }

      const btn = /** @type {HTMLElement | null} */ (target.closest('[data-road-act]'));
      if (!btn) return;
      const act = btn.dataset.roadAct;

      if (act === 'read-all') {
        this.openComicArchivePlaylist('all', 1, this._archiveOrigin);
        return;
      }
      if (act === 'arm-reset') {
        this._resetArmed = true;
        this._renderRoadModal();
        return;
      }
      if (act === 'cancel-reset') {
        this._resetArmed = false;
        this._renderRoadModal();
        return;
      }
      if (act === 'confirm-new-run') {
        this.clearProgressAndRestart(true, false);
        return;
      }
      if (act === 'confirm-clear-only') {
        this.clearProgressAndRestart(false, false);
        return;
      }
      if (act === 'close-archive') {
        this.closeArchiveModal();
        return;
      }

      this.roadModal.classList.add('hidden');
      if (act === 'next') {
        const nextNum = clamp(this.courseNum + 1, 1, 7);
        this.startCourse(nextNum, false);
      } else if (act === 'continue-unlocked') {
        this.game.userPaused = false;
        this.game.titleMenu?.close();
        this.startCourse(0, false);
      } else if (act === 'replay') {
        this.startCourse(this.courseNum, true);
      } else if (act === 'reread') {
        this.openComicArchivePlaylist('issue', this.courseNum, this._archiveOrigin);
      } else if (act === 'title') {
        this.stopCampaign();
        this.game.titleMenu.open('sandwich_tortoise', 'downtown_bayfront', 'campaign', null);
      }
    });
  }

  _renderRoadModal() {
    const prevModalScroll = this.roadModal.scrollTop || 0;
    const prevCardScroll = this.roadModal.querySelector('.campaign-road-card')?.scrollTop || 0;
    renderCampaignRoadModal(this);
    this.roadModal.scrollTop = prevModalScroll;
    const newCard = this.roadModal.querySelector('.campaign-road-card');
    if (newCard) newCard.scrollTop = prevCardScroll;
  }

  _clearCampaignFx() {
    for (const s of [2, 3]) {
      this.game.fx?.setBeam?.(s, false);
      this.game.fx?.setTelegraph?.(s, false, 0, 0, 0, 0, 'ring', 0, 0);
    }
  }

  /** Exit Campaign Mode cleanly when switching back to Skirmish. */
  stopCampaign() {
    this._stopDossierTape();
    this.active = false;
    this.phase = 'inactive';
    this.allowSoloCombat = false;
    this.holdKoModal = false;
    this.collarSevered = false;
    this.comic.abort();
    this.roadModal.classList.add('hidden');
    this.failModal.classList.add('hidden');
    this.objEl.classList.add('hidden');
    this.objEl.classList.remove('feral-broken');
    this.uiRoot.classList.remove('mode-campaign');
    if (this.game.player) this.game.player._campaignSolo = false;
    for (const f of this.game.roster || []) {
      f._restraintMode = null;
      f._collarOverload = false;
      f._campaignLiberateKo = false;
      f._campaignSurviveKo = false;
    }
    this.cutIn.clear();
    this._clearCampaignFx();
  }

  /** Intercept Skirmish hotkeys during Campaign. @param {string} code */
  handleSpecialKey(code) {
    if (!this.active || this.game.userPaused || this.game.powerDirector?.active) return false;
    if (this.isModalOverlayOpen()) return code !== 'KeyM';
    if (this.phase === 'failed') {
      if (code === 'Enter') {
        this.retryCheckpointOrCourse();
        return true;
      }
      if (code === 'KeyR') {
        this.retryCurrentCourse();
        return true;
      }
      if (code === 'Escape') {
        this.game.openTitleMenu();
        return true;
      }
    }
    if (
      code === 'Digit1' ||
      code === 'Digit2' ||
      code === 'Digit3' ||
      code === 'Digit4' ||
      code === 'KeyB' ||
      code === 'KeyN' ||
      (code === 'KeyV' && this.game.rivals.filter((r) => r.isAlive).length <= 1)
    ) {
      return true;
    }
    return false;
  }

  /** Return world-space objective beacons for `HudWorldOverlay`. */
  getObjectiveBeacons() {
    return getCampaignObjectiveBeacons(this);
  }

  /** Backward-compatible alias for `startCourse(1, skipIntro)`. */
  startCourse1(skipIntro = false) {
    this.startCourse(1, skipIntro);
  }

  retryCurrentCourse() {
    this.checkpointPhase = null;
    this.failModal.classList.add('hidden');
    this.startCourse(this.courseNum, true);
  }

  retryCheckpointOrCourse() {
    const keptBonus = Boolean(this.bonusDone);
    this.failModal.classList.add('hidden');
    if (this.checkpointPhase && restoreCourseCheckpoint(this)) {
      this.bonusDone = keptBonus;
      this.objEl.classList.remove('hidden');
      this._tagObjectiveBuildings();
      if (this.courseNum === 4 && this.elLeash) {
        this.elLeash.textContent = 'NEURAL LEASH: 61.5% INSULATION CRACKING';
        this.elLeash.classList.add('warn');
      }
      const g = this.game;
      g.hud.world?.spawnWorldBark?.(
        g.player,
        this.collarSevered ? '★ BACK ON YOUR FEET — HOLD THE LINE!' : '⚡ REDEPLOYED — BACK TO THE FIGHT!',
        this.collarSevered ? 'free' : 'alert',
        2.6
      );
      return;
    }
    this.retryCurrentCourse();
  }

  _showFailModal() {
    const meta = COURSE_STAGE_META[this.courseNum] || COURSE_STAGE_META[1];
    const hasCp = Boolean(this.checkpointPhase);
    /** @type {Record<number, string>} */
    const FAIL_DISPATCHES = {
      1: 'VANCE PA: “Range telemetry spiked too high—re-run the calibration block and keep Asset 01 upright.”',
      2: 'MINISTRY LOG: “Port Novaya brine-batteries still standing. Amphibian extraction halted off the seawall.”',
      3: 'VANCE PA: “Hatchery contagion spreading! Seal the lower cavern deck and flush another obedience pulse!”',
      4: 'VANCE PA: “Reaper’s taking the strait! Remember Butterback-07’s cell lock—get back on that bridge!”',
      5: 'SATO (STATIC): “Pip dragged under the conveyor! Hold the grate—you’re not back on their menu tonight!”',
      6: 'SATO (WEAK): “Railhead snow’s piling over your tracks... Break through the Coalition hounds and follow north!”',
      7: 'T.A.B.S. v1.0: “Exterior quarantine holding. Surface specimen Banquet-01 vitals failing—sealing Nursery Hatch East.”',
    };
    const hints = {
      1: 'TIP: Smash Mock Blocks for +Boil, then release [E] Broiler Beam.',
      2: 'TIP: Breach 4 gates first, then knock Glacier into Desalination Mortars.',
      3: 'TIP: Vent [F] Central Bio-Sump to clear acid floor & drop leash gain.',
      4: 'TIP: Snap [F] Bridge Cables for electric whip & dodge on Reaper gale dash.',
      5: 'TIP: Use [T] Herd Shield (+110 HP) and trigger [F] Broiler Pit Surge.',
      6: 'TIP: Lure bosses onto center rails or derail [F] Ark Shuttle for +145 DMG.',
      7: 'TIP: Sever both Ark Umbilicals to shatter Hydra’s -55% shield.',
    };
    const dispatch = FAIL_DISPATCHES[this.courseNum] || FAIL_DISPATCHES[1];
    const hint = hints[/** @type {keyof typeof hints} */ (this.courseNum)] || hints[1];
    this.failModal.classList.toggle('era-free', this.courseNum >= 5);
    this.failModal.innerHTML = `
      <div class="cfm-card">
        <div class="cfm-stamp">${this.collarSevered ? 'HERD ALPHA DOWN' : 'SIGNAL TERMINATED'}</div>
        <h2 class="cfm-title">${meta.bannerTitle}</h2>
        <p class="cfm-dispatch">${dispatch}</p>
        <p class="cfm-hint">${hint}</p>
        <p class="cfm-sub">${hasCp ? 'Mid-course checkpoint secured. Deploy directly to the final phase or restart from the beginning.' : 'Banquet Shell has fallen. Regroup and redeploy into the engagement.'}</p>
        <div class="cfm-actions">
          <button type="button" class="comic-btn primary" data-fail-act="checkpoint" id="camp-fail-retry">${hasCp ? 'Retry from Checkpoint' : `Retry Course ${this.courseNum}`} <kbd>Enter</kbd></button>
          ${hasCp ? `<button type="button" class="comic-btn" data-fail-act="restart">Restart Full Course <kbd>R</kbd></button>` : ''}
          <button type="button" class="comic-btn" data-fail-act="title">Title Menu <kbd>Esc</kbd></button>
        </div>
      </div>
    `;
    this.failModal.classList.remove('hidden');
  }

  /**
   * Launch any Campaign Course (`1..7`) starring fixed protagonist Banquet Shell.
   * Pass `courseNum = 0` to automatically continue from highest unlocked course.
   * @param {number} [courseNum=1]
   * @param {boolean} [skipIntro=false]
   */
  startCourse(courseNum = 1, skipIntro = false) {
    this._stopDossierTape();
    this.game.ensureShadersWarmed?.();
    this._archiveOrigin = 'campaign';
    this._resetArmed = false;
    const resolved = courseNum >= 1 && courseNum <= 7 ? Math.floor(courseNum) : this.getContinueCourse();
    const g = this.game;
    this.active = true;
    this.courseNum = resolved;
    this.courseId = `course_${resolved}`;
    this.phaseTimer = 0;
    this.courseElapsed = 0;
    this.checkpointPhase = null;
    this.lastGrade = null;
    this.destroyedFacilities = 0;
    this._halfCutinShown = false;
    this._leashBonusNote = '';
    this._startCutinShown = false;
    this._hesitationShown = false;
    this._umbilicalsSevered = 0;
    this._envPulseStep = 0;
    this._bulkheadHoldTime = 0;
    this._bulkheadHolding = false;
    this._c7SiphonBark = false;
    this._herdEscaped = 0;
    this._herdTotal = 0;
    this._outroDelay = 0;
    this._waveMinions = [];
    this.holdKoModal = true;
    this.comic.abort();
    this.roadModal.classList.add('hidden');
    this.failModal.classList.add('hidden');
    this.uiRoot.classList.add('mode-campaign');
    this.cutIn.clear();
    this.cutIn.setCourse(resolved);
    if (this.elBonus) {
      this.elBonus.textContent = '';
      this.elBonus.classList.remove('done');
    }

    stageCourseArenaAndActors(this, resolved);
    this._tagObjectiveBuildings();

    const bundle = COURSE_COMIC_BUNDLES[/** @type {1|2|3|4|5|6|7} */ (resolved)];
    this._introSkipped = Boolean(skipIntro);
    this._satoFarewellDelay = 0;
    this._satoFarewellPending = false;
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

  _tagObjectiveBuildings() {
    const kinds = [
      'mock_block',
      'test_bunker',
      'power_substation',
      'radar_mast',
      'seawall_gate',
      'desalination_tower',
      'cryo_warehouse',
      'cloning_vat',
      'suspension_pylon',
      'broiler_gantry',
      'nursery_pen',
      'ark_train_loader',
      'proto_warframe_turret',
      'ark_umbilical_pylon',
    ];
    for (const b of this.game.city?.buildings || []) {
      b.isObjective = kinds.includes(b.kind);
    }
  }

  /** Fetch the next page's art early, so it is there when the page opens. @param {number} num @param {'intro' | 'outro'} page */
  _preloadPage(num, page) {
    this.layers.ensureSpreadLoaded(/** @type {any} */ (COURSE_COMIC_BUNDLES)[num]?.[page]);
  }

  _beginLiveEncounter() {
    const meta = COURSE_STAGE_META[this.courseNum] || COURSE_STAGE_META[1];
    this.phase = [1, 2, 5].includes(this.courseNum) ? 'facilities' : 'combat';
    this.phaseTimer = 0;
    this._preloadPage(this.courseNum, 'outro');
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
    this._outroDelay = this.courseNum === 5 ? 6.6 : this.courseNum === 7 ? 4.0 : this.courseNum === 6 ? 3.2 : this.courseNum === 1 ? 3.1 : 2.15;
    if (this.courseNum === 5 && !this._satoFarewellDone) {
      this._satoFarewellPending = true;
      this._satoFarewellDelay = 0.85;
    }
    const baseGrade = computeCourseYieldGrade(this);
    const destroyed = countDemolishedBuildings(this.game.city, null);
    const parries = this.game.player?.parryCount || 0;
    const pensFreed = this.courseNum === 5 ? this.game.arenaEnv?.setpieces?.campSet?.freedPens?.size || 0 : 0;
    this.lastGrade = { ...baseGrade, destroyed, parries, pensFreed };
    const rec = recordCourseCleared(this.courseNum, this.lastGrade.grade, Boolean(this.bonusDone), {
      destroyed,
      timeSec: this.lastGrade.timeSec,
      parries,
    });
    this.progress = rec;
    this.game.titleMenu?.refreshCampaignUi?.();
    const unlockId = COURSE_UNLOCK_ARENA[this.courseNum];
    const unlockName = unlockId && ARENA_SPECS[unlockId]?.shortName;
    const bonusNote = /** @type {any} */ (this)._leashBonusNote || '';
    const extraSub = `${rec.firstClear && unlockName ? ` • Yield Grade ${this.lastGrade.grade} • ${unlockName} Unlocked in Skirmish!` : ` • Yield Grade ${this.lastGrade.grade}`}${bonusNote}`;
    this.elMain.textContent = `COURSE ${this.courseNum} COMPLETE (GRADE ${this.lastGrade.grade}) — OPENING ISSUE #${this.courseNum}`;
    if (this.game.player?.isAlive) {
      this.game.player.beginVictory(resolveHeroCameraYaw(this.game, this.game.player));
    }
    this.game.audio.playCampaignVictorySting?.(this.courseNum);
    this.game.hud.showCallout(calloutTitle, `${calloutSub}${extraSub}`, '#ffd35c');
  }

  /**
   * Step campaign objectives, comic overlays, and live cut-ins each frame.
   * @param {number} dt
   * @returns {boolean} `true` if a full-screen comic page or dossier modal is pausing live simulation.
   */
  /**
   * Poll gamepad A/B/Start rising edges for campaign overlay modals.
   * @param {HTMLElement} modalEl
   * @param {string} primarySel
   * @param {() => void} onBack
   */
  _pollModalGamepad(modalEl, primarySel, onBack) {
    const gp = navigator.getGamepads?.()[0];
    if (!gp) {
      this._modalGpPrev = null;
      return;
    }
    const cur = {
      a: Boolean(gp.buttons?.[0]?.pressed),
      b: Boolean(gp.buttons?.[1]?.pressed),
      st: Boolean(gp.buttons?.[9]?.pressed),
    };
    const prev = this._modalGpPrev || cur;
    this._modalGpPrev = cur;
    if (cur.a && !prev.a) {
      /** @type {HTMLButtonElement | null} */ (modalEl.querySelector(primarySel))?.click();
    } else if ((cur.b && !prev.b) || (cur.st && !prev.st)) {
      onBack();
    }
  }

  update(dt) {
    if (this.comic.isOpen) {
      this._modalGpPrev = null;
      this.comic.update(dt, this.game);
      return true;
    }
    if (!this.roadModal.classList.contains('hidden')) {
      this._pollModalGamepad(this.roadModal, '#campaign-btn-next-course, #campaign-btn-continue, #campaign-btn-return-title', () => {
        if (this._archiveOrigin !== 'campaign') this.closeArchiveModal();
      });
      const dossierCourse = this._archiveOrigin === 'campaign' ? this.courseNum : (this.progress?.unlockedCourse || 1);
      const allCleared = (this.progress?.clearedCourses?.length || 0) >= 7;
      const isC12Post = this._archiveOrigin === 'campaign' && (this.courseNum === 1 || this.courseNum === 2);
      const isC6Post = this._archiveOrigin === 'campaign' && this.courseNum === 6;
      const dossierEra = allCleared ? 'dawn' : (dossierCourse >= 7 || isC6Post) ? 'terminal' : dossierCourse >= 5 ? 'mutiny' : (dossierCourse >= 3 || isC12Post) ? 'coldwar' : 'propaganda';
      const D_ARENA = /** @type {Record<number, string>} */ ({ 1: 'atoll_proving_ground', 2: 'coastal_agro_port', 3: 'subterranean_hatchery', 4: 'dmz_strait_bridge', 5: 'capital_processing_citadel', 6: 'wasteland_ark_railyard', 7: 'green_ark_blastgates' });
      const dossierArena = allCleared ? 'eden_domes' : this._archiveOrigin === 'title' ? D_ARENA[dossierCourse] || 'atoll_proving_ground' : this.game.city?.arenaId || 'downtown_bayfront';
      this.game.audio?.updateScore?.(dt, {
        arenaId: dossierArena,
        era: dossierEra,
        intensity: 0.16,
        calm: true,
        collarSevered: allCleared || dossierCourse >= 5,
      });
      return true;
    }
    if (!this.active || this.game.userPaused || this.game.powerDirector?.active) return false;

    this.cutIn.update(dt);
    this.phaseTimer += dt;
    this.courseElapsed += dt;
    if (this.herdShieldCd > 0) this.herdShieldCd = Math.max(0, this.herdShieldCd - dt);

    const g = this.game;
    if (g.player) g.player._campaignSolo = Boolean(this.allowSoloCombat);
    if (!g.player.isAlive && this.phase !== 'failed') {
      this.phase = 'failed';
      this._clearCampaignFx();
      this.elMain.textContent = `COURSE ${this.courseNum} FAILED`;
      this.elLeash.textContent = this.collarSevered ? 'ALPHA DOWN' : 'SIGNAL LOST';
      this.elLeash.classList.add('warn');
      g.audio?.playDefeatSting?.();
      g.audio?.playPipVocal?.('whimper');
      if (this.courseNum >= 7) {
        g.audio?.playTabsVoice?.(true);
        g.audio?.playFlatline?.(0.35);
      } else if (this.courseNum >= 5) g.audio?.playSatoComms?.(true);
      else g.audio?.playVanceChime?.(this.courseNum >= 4);
      this._showFailModal();
      return false;
    }
    if (this.phase === 'failed') {
      if (!this.failModal.classList.contains('hidden')) {
        this._pollModalGamepad(this.failModal, '#camp-fail-retry', () => {
          /** @type {HTMLButtonElement | null} */ (this.failModal.querySelector('[data-fail-act="title"]'))?.click();
        });
      }
      return false;
    }
    this._modalGpPrev = null;

    if (this.phase === 'outro_wait') {
      if (this.courseNum === 7) {
        g.fx?.setBeam?.(2, false);
        for (const r of [g.yeti, g.mantis]) {
          if (r?.rig?.root?.visible) updateTitanAnimation(r, dt, null);
        }
      }
      if (this._satoFarewellPending) {
        this._satoFarewellDelay = (this._satoFarewellDelay || 0) - dt;
        if (this._satoFarewellDelay <= 0) {
          this._satoFarewellPending = false;
          this._satoFarewellDone = true;
          const satoCut = COURSE_COMIC_BUNDLES[5]?.cutIns?.sato_farewell;
          if (satoCut) this.cutIn?.trigger?.(satoCut);
          g.hud.world?.spawnWorldBark?.(g.player, '★ SATO (STATIC): “...I’LL WEDGE THE ARK HATCH... RUN...”', 'comms', 3.6);
        }
      }
      this._outroDelay -= dt;
      if (this._outroDelay <= 0 && !g.powerDirector.active) {
        this.phase = 'outro_comic';
        this.objEl.classList.add('hidden');
        this.cutIn.clear();
        this._preloadPage(this.courseNum + 1, 'intro');
        const outro = COURSE_COMIC_BUNDLES[/** @type {1|2|3|4|5|6|7} */ (this.courseNum)].outro;
        this.comic.open(outro, g, () => {
          this.phase = 'dossier';
          this._archiveOrigin = 'campaign';
          this._resetArmed = false;
          this._renderRoadModal();
          this.roadModal.classList.remove('hidden');
          this.game.audio?.playGradeStamp?.(this.lastGrade?.grade === 'S');
        });
        return true;
      }
      return false;
    }

    stepLiveCourseEncounter(this, dt);
    if (this.elPips) {
      const hidePips = this.phase === 'specimen_boss' || this.phase === 'minions' || this.phase === 'bulkhead_hold';
      const tot = !hidePips && this.targetFacilities > 0 ? Math.min(8, this.targetFacilities) : 0;
      const done = tot > 0 ? clamp(this.destroyedFacilities, 0, tot) : 0;
      const sig = `${done}/${tot}`;
      if (sig !== this._pipSig) {
        this._pipSig = sig;
        this.elPips.style.display = tot > 0 ? 'flex' : 'none';
        this.elPips.innerHTML = tot > 0
          ? Array.from({ length: tot }, (_, idx) => `<i class="camp-obj-pip${idx < done ? ' filled' : ''}"></i>`).join('')
          : '';
      }
    }
    return false;
  }

  serialize() {
    if (!this.active && !this.isModalOverlayOpen()) return null;
    this.progress = loadCampaignProgress();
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
