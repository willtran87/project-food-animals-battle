// @ts-check
/** Off the Menu — Living HD Pixel-Art Title Menu & Mode Deck (`src/ui/title-menu.js`). */
import './title-menu.css';
import { TITAN_SPECS } from '../titans/specs.js';
import { ARENA_ORDER, ARENA_SPECS } from '../world/arenas.js';
import { loadCampaignProgress } from '../campaign/campaign-courses.js';
import { SEVEN_COURSES_INDEX } from '../campaign/comic-data.js';
import { hexToCss, hexToRgba } from './hud-widgets.js';
import { LivingPixelSplashScene } from './title-scene.js';
import {
  ROSTER_ORDER,
  renderControlsDrawerInnerHtml,
  renderSkirmishArenaChipsHtml,
  renderTitleDossierHtml,
  renderTitleRosterAndRivalsHtml,
} from './title-widgets.js';
import { getUnlockedSkirmishArenas } from '../campaign/campaign-boss-ai.js';

export class TitleMenu {
  /**
   * @param {HTMLElement} parent
   * @param {{
   *   initialTitan: KB.TitanId,
   *   initialArena?: KB.ArenaId,
   *   initialMode?: KB.BattleMode,
   *   initialRival?: KB.TitanId | null,
   *   startOpen?: boolean,
   *   isMuted: () => boolean,
   *   onStartBrawl: (titanId: KB.TitanId, arenaId?: KB.ArenaId, mode?: KB.BattleMode, rivalId?: KB.TitanId) => void,
   *   onPreviewTitan?: (titanId: KB.TitanId) => void,
   *   onPreviewArena?: (arenaId: KB.ArenaId) => void,
   *   isOverlayBlocked?: () => boolean,
   *   onOpenArchive?: () => void,
   *   onResetCampaign?: () => void,
   *   onToggleMute: () => boolean,
   *   onToggleTune: () => void,
   *   onUiBlip?: (f0: number, f1: number, dur?: number) => void
   * }} opts
   */
  constructor(parent, opts) {
    this.parent = parent;
    this.opts = opts;
    /** @type {KB.TitanId} */
    this.selectedId = opts.initialTitan || 'sandwich_tortoise';
    /** @type {KB.ArenaId} */
    this.selectedArenaId = opts.initialArena || 'downtown_bayfront';
    /** @type {KB.BattleMode} */
    this.selectedMode = opts.initialMode || 'four_way_ffa';
    /** @type {KB.TitanId | 'auto'} */
    this.selectedRivalId = opts.initialRival && opts.initialRival !== this.selectedId ? opts.initialRival : 'auto';
    const openAtBirth = Boolean(opts.startOpen);
    this.isOpen = openAtBirth;
    this.artPreview = false;
    this.controlsOpen = false;
    this._resetArmed = false;
    /** @type {{ l: boolean, r: boolean, lb: boolean, rb: boolean, y: boolean, go: boolean } | null} */
    this._gpPrev = null;

    if (openAtBirth && typeof document !== 'undefined') {
      document.body.classList.add('title-open');
    }

    this.el = document.createElement('div');
    this.el.className = openAtBirth ? 'title-screen no-intro-fade' : 'title-screen hidden';
    this.el.id = 'title-screen';
    this.parent.appendChild(this.el);

    this._render();

    /** @param {string} sel */
    const q = (sel) => /** @type {HTMLElement} */ (this.el.querySelector(sel));
    /** @param {string} sel */
    const qc = (sel) => /** @type {HTMLCanvasElement} */ (this.el.querySelector(sel));

    this.cardEls = /** @type {HTMLElement[]} */ (Array.from(this.el.querySelectorAll('[data-pick-titan]')));
    this.arenaEls = /** @type {HTMLElement[]} */ (Array.from(this.el.querySelectorAll('[data-pick-arena]')));
    this.modeEls = /** @type {HTMLElement[]} */ (Array.from(this.el.querySelectorAll('[data-pick-mode]')));
    this.rivalEls = /** @type {HTMLElement[]} */ (Array.from(this.el.querySelectorAll('[data-pick-rival]')));
    this.elRivalPicker = q('#title-rival-picker');
    this.elDossier = q('#title-dossier');
    this.elArenaHook = q('#title-arena-hook');
    this.elStartSub = q('#title-start-sub');
    this.elControlsDrawer = q('#title-controls-drawer');
    this.elControlsBackdrop = q('#title-controls-backdrop');
    this.elBtnArt = q('#title-btn-art');
    this.elBtnControls = q('#title-btn-controls');
    this.elBtnMute = q('#title-btn-mute');
    this.elBtnTune = q('#title-btn-tune');

    this.scene = new LivingPixelSplashScene({
      stage: q('#title-stage'),
      logoCanvas: qc('#title-logo-canvas'),
      sky: q('#stage-sky'),
      skyCanvas: qc('#title-fx-sky'),
      cloudsFarA: q('#stage-clouds-far-a'),
      cloudsFarB: q('#stage-clouds-far-b'),
      cityFar: q('#stage-city-far'),
      cityCanvas: qc('#title-fx-city'),
      canyonMist: q('#stage-canyon-mist'),
      street: q('#stage-street'),
      streetCanvas: qc('#title-fx-street'),
      spotlight: q('#title-spotlight'),
      hydraCanvas: qc('#stage-hydra'),
      wingHL: q('#stage-mantis-wing-hl'),
      wingFL: q('#stage-mantis-wing-fl'),
      wingHR: q('#stage-mantis-wing-hr'),
      wingFR: q('#stage-mantis-wing-fr'),
      mantisCanvas: qc('#stage-mantis'),
      tortoiseCanvas: qc('#stage-tortoise'),
      yetiCanvas: qc('#stage-yeti'),
      frontCanvas: qc('#title-fx-front'),
      fgLeft: q('#stage-fg-left'),
      fgRight: q('#stage-fg-right'),
      portraits: {
        sandwich_tortoise: /** @type {HTMLCanvasElement | null} */ (this.el.querySelector('[data-portrait="sandwich_tortoise"]')),
        yogurt_yeti: /** @type {HTMLCanvasElement | null} */ (this.el.querySelector('[data-portrait="yogurt_yeti"]')),
        boba_basilisk: /** @type {HTMLCanvasElement | null} */ (this.el.querySelector('[data-portrait="boba_basilisk"]')),
        melon_mint_mantis: /** @type {HTMLCanvasElement | null} */ (this.el.querySelector('[data-portrait="melon_mint_mantis"]')),
      },
    });

    this.syncMuteLabel();
    this._bindEvents();
    this.setSelectedMode(this.selectedMode, false);
    this.setSelectedArena(this.selectedArenaId, false);
    this.setSelectedTitan(this.selectedId, false);
    this.scene.update(1 / 60);
  }

  /**
   * @param {number} f0
   * @param {number} f1
   * @param {number} [dur=0.055]
   */
  _playUiBlip(f0, f1, dur = 0.055) {
    if (this.opts.isMuted()) return;
    /** @type {any} */ (this.opts).onUiBlip?.(f0, f1, dur);
  }

  /** @returns {KB.TitanId} */
  resolveDuelRivalId() {
    const validRivals = ROSTER_ORDER.filter((id) => id !== this.selectedId);
    if (this.selectedRivalId !== 'auto' && validRivals.includes(this.selectedRivalId)) {
      return this.selectedRivalId;
    }
    return validRivals[0];
  }

  _render() {
    const { cardsHtml, rivalChipsHtml } = renderTitleRosterAndRivalsHtml();
    const arenasHtml = renderSkirmishArenaChipsHtml(loadCampaignProgress().clearedCourses);

    this.el.innerHTML = `
      <div class="title-stage" id="title-stage">
        <img class="stage-sky" id="stage-sky" src="./splash/layer-sky.jpg" alt="Sunset Harbor Sky" />
        <canvas class="title-fx-canvas title-fx-sky" id="title-fx-sky"></canvas>
        <img class="stage-clouds-far" id="stage-clouds-far-a" src="./splash/layer-clouds.png" alt="High Altitude Twilight Clouds A" />
        <img class="stage-clouds-far" id="stage-clouds-far-b" src="./splash/layer-clouds.png" alt="High Altitude Twilight Clouds B" />
        <img class="stage-city-far" id="stage-city-far" src="./splash/layer-city-far.png" alt="Distant Harbor Metropolis Skyline" />
        <canvas class="title-fx-canvas title-fx-city" id="title-fx-city"></canvas>
        <div class="stage-canyon-mist" id="stage-canyon-mist"></div>
        <img class="stage-street" id="stage-street" src="./splash/layer-street.png" alt="Kaiju-Scale Downtown Boulevard Stage" />
        <div class="stage-mood-tint" id="stage-mood-tint"></div>
        <canvas class="title-fx-canvas title-fx-street" id="title-fx-street"></canvas>
        <div class="title-spotlight" id="title-spotlight"></div>

        <div class="stage-ground-shadow shadow-hydra"></div>
        <div class="stage-ground-shadow shadow-left"></div>
        <div class="stage-ground-shadow shadow-right"></div>
        <div class="stage-ground-shadow shadow-mantis"></div>

        <canvas class="stage-titan stage-hydra" id="stage-hydra" aria-label="Taro Hydra Boba Basilisk"></canvas>

        <div class="mantis-rig" id="mantis-rig">
          <img class="stage-mantis-wing wing-hl" id="stage-mantis-wing-hl" src="./splash/layer-mantis-wing.png" alt="Peppermint Left Hindwing" />
          <img class="stage-mantis-wing wing-fl" id="stage-mantis-wing-fl" src="./splash/layer-mantis-wing.png" alt="Peppermint Left Forewing" />
          <img class="stage-mantis-wing wing-hr" id="stage-mantis-wing-hr" src="./splash/layer-mantis-wing.png" alt="Peppermint Right Hindwing" />
          <img class="stage-mantis-wing wing-fr" id="stage-mantis-wing-fr" src="./splash/layer-mantis-wing.png" alt="Peppermint Right Forewing" />
          <canvas class="stage-titan stage-mantis" id="stage-mantis" aria-label="Melon-Grove Reaper Melon Mint Mantis"></canvas>
        </div>

        <canvas class="stage-titan stage-tortoise" id="stage-tortoise" aria-label="Banquet Shell Sandwich Tortoise"></canvas>
        <canvas class="stage-titan stage-yeti" id="stage-yeti" aria-label="Glacier Parfait Yogurt Yeti"></canvas>

        <canvas class="title-fx-canvas title-fx-front" id="title-fx-front"></canvas>
        <img class="stage-fg stage-fg-left" id="stage-fg-left" src="./splash/layer-fg-left.png" alt="Foreground Cheddar Brioche Rubble" />
        <img class="stage-fg stage-fg-right" id="stage-fg-right" src="./splash/layer-fg-right.png" alt="Foreground Parfait Boba Mint Debris" />
        <div class="title-vignette"></div>
      </div>

      <div class="title-top-row">
        <div class="title-brand">
          <canvas class="title-logo-canvas" id="title-logo-canvas" aria-label="Off the Menu"></canvas>
        </div>

        <div class="title-util-bar">
          <button class="title-pill-btn" data-tact="random" id="title-btn-random" title="Pick a random Food-Animal Champion">
            <kbd>R</kbd><span>Random</span>
          </button>
          <button class="title-pill-btn" data-tact="art" id="title-btn-art" title="Hide menus to admire the 26-layer living pixel-art diorama">
            <kbd>Tab</kbd><span class="tpb-label">Watch Scene</span>
          </button>
          <button class="title-pill-btn" data-tact="controls" id="title-btn-controls" title="Open Combat Controls & Kaiju Mechanics guide">
            <kbd>H</kbd><span>Controls &amp; Guide</span>
          </button>
          <button class="title-pill-btn" data-tact="mute" id="title-btn-mute" title="Toggle WebAudio SFX & Kaiju Roars">
            <kbd>M</kbd><span class="tpb-label">Audio: ON</span>
          </button>
          <button class="title-pill-btn" data-tact="tune" id="title-btn-tune" title="Open live Feel, Camera & Resolution Tuner">
            <kbd>~</kbd><span>Feel &amp; Graphics</span>
          </button>
        </div>
      </div>

      <div class="title-controls-backdrop" id="title-controls-backdrop" data-tact="close-controls"></div>
      <div class="title-controls-drawer" id="title-controls-drawer" role="dialog" aria-label="Combat Controls and Kaiju Mechanics">
        ${renderControlsDrawerInnerHtml()}
      </div>

      <div class="title-bottom-deck">
        <div class="title-setup-bar" id="title-setup-bar">
          <div class="title-mode-group" id="title-mode-bar">
            <span class="title-arena-lbl">MODE <kbd>B</kbd></span>
            <button class="title-mode-chip" data-pick-mode="campaign" id="title-mode-campaign">
              <span class="tmc-title">Story Campaign</span>
            </button>
            <button class="title-mode-chip" data-pick-mode="duel_1v1" id="title-mode-1v1">
              <span class="tmc-title">1v1 Duel</span>
            </button>
            <button class="title-mode-chip" data-pick-mode="four_way_ffa" id="title-mode-ffa">
              <span class="tmc-title">4-Way Brawl</span>
            </button>
          </div>

          <div class="title-campaign-tools" id="title-campaign-tools">
            <span class="title-camp-badge" id="title-camp-badge">0/7 CLEARED</span>
            <button class="title-mode-chip camp-tool-btn" data-tact="archive" id="title-btn-archive" title="Re-read unlocked comic panels or select any cleared chapter [C]">
              <kbd>C</kbd><span class="tmc-title">Comic Archive &amp; Chapters</span>
            </button>
            <button class="title-mode-chip camp-tool-btn camp-reset-btn" data-tact="reset-run" id="title-btn-reset-run" title="Clear campaign progress to start a fresh run from Issue #1">
              <span class="tmc-title" id="title-lbl-reset-run">Reset Progress</span>
            </button>
          </div>

          <div class="title-rival-picker" id="title-rival-picker">
            <span class="title-arena-lbl">VS <kbd>V</kbd></span>
            <div class="title-rival-chips">${rivalChipsHtml}</div>
          </div>

          <div class="title-arena-group" id="title-arena-bar">
            <span class="title-arena-lbl">STAGE <kbd>N</kbd></span>
            <div class="title-arena-chips">${arenasHtml}</div>
          </div>
          <span class="title-arena-hook" id="title-arena-hook"></span>
        </div>

        <div class="title-roster-grid" id="title-roster-grid">
          ${cardsHtml}
        </div>

        <div class="title-launch-bar">
          <div class="title-dossier" id="title-dossier"></div>
          <button class="title-start-btn" data-tact="start" id="title-btn-start">
            <span class="tsb-sheen"></span>
            <span class="tsb-label">ENTER THE BREACH</span>
            <span class="tsb-sub" id="title-start-sub"></span>
          </button>
        </div>
      </div>
    `;
  }

  /** @param {boolean} [force] */
  toggleControls(force) {
    this.controlsOpen = force !== undefined ? force : !this.controlsOpen;
    this.elControlsDrawer.classList.toggle('open', this.controlsOpen);
    this.elControlsBackdrop.classList.toggle('open', this.controlsOpen);
    this.elBtnControls.classList.toggle('active', this.controlsOpen);
  }

  pickRandomTitan() {
    const pool = ROSTER_ORDER.filter((id) => id !== this.selectedId);
    const pick = pool[Math.floor(Math.random() * pool.length)] || ROSTER_ORDER[0];
    this._playUiBlip(340, 560, 0.07);
    this.setSelectedTitan(pick, true, true);
  }

  /** @param {KB.BattleMode} mode @param {boolean} [blip=true] */
  setSelectedMode(mode, blip = true) {
    this.selectedMode = mode === 'campaign' ? 'campaign' : mode === 'duel_1v1' ? 'duel_1v1' : 'four_way_ffa';
    if (this.selectedMode === 'campaign' && this.selectedId !== 'sandwich_tortoise') {
      this.selectedId = 'sandwich_tortoise';
      this.scene.setFocusedTitan('sandwich_tortoise', false);
    }
    this.elDossier.innerHTML = renderTitleDossierHtml(
      TITAN_SPECS[this.selectedId],
      this.selectedMode === 'campaign' ? loadCampaignProgress() : null
    );
    if (blip) this._playUiBlip(350, 540, 0.055);
    this._syncModeAndRivalUi();
    this._syncCardBadges();
    this._syncStartButtonSub();
  }

  /** @param {KB.TitanId | 'auto'} rivalId */
  setSelectedRival(rivalId) {
    if (rivalId !== 'auto' && rivalId === this.selectedId) return;
    this.selectedRivalId = rivalId;
    if (this.selectedMode !== 'duel_1v1') this.selectedMode = 'duel_1v1';
    this._playUiBlip(330, 500, 0.05);
    this._syncModeAndRivalUi();
    this._syncCardBadges();
    this._syncStartButtonSub();
  }

  cycleDuelRival() {
    const valid = /** @type {Array<KB.TitanId | 'auto'>} */ (['auto', ...ROSTER_ORDER.filter((id) => id !== this.selectedId)]);
    const cur = valid.indexOf(this.selectedRivalId);
    const next = valid[(cur + 1) % valid.length];
    this.setSelectedRival(next);
  }

  refreshCampaignUi() {
    this._resetArmed = false;
    const chipWrap = this.el.querySelector('.title-arena-chips');
    if (chipWrap) {
      chipWrap.innerHTML = renderSkirmishArenaChipsHtml(loadCampaignProgress().clearedCourses);
      this.arenaEls = /** @type {HTMLElement[]} */ (Array.from(this.el.querySelectorAll('[data-pick-arena]')));
      for (const el of this.arenaEls) el.classList.toggle('selected', el.dataset.pickArena === this.selectedArenaId);
    }
    this._syncModeAndRivalUi();
    this._syncStartButtonSub();
  }

  _syncModeAndRivalUi() {
    const is1v1 = this.selectedMode === 'duel_1v1';
    const isCamp = this.selectedMode === 'campaign';
    if (!isCamp) this._resetArmed = false;
    for (const el of this.modeEls) {
      el.classList.toggle('selected', el.dataset.pickMode === this.selectedMode);
    }
    this.elRivalPicker.classList.toggle('disabled', !is1v1);
    this.elRivalPicker.classList.toggle('camp-hidden', isCamp);
    const campTools = this.el.querySelector('#title-campaign-tools');
    if (campTools) campTools.classList.toggle('visible', isCamp);
    const arenaBar = this.el.querySelector('#title-arena-bar');
    if (arenaBar) arenaBar.classList.toggle('disabled', isCamp);
    if (this.elArenaHook) this.elArenaHook.classList.toggle('camp-hidden', isCamp);
    for (const el of this.rivalEls) {
      const rid = el.dataset.pickRival || 'auto';
      const isPlayerSelf = rid === this.selectedId;
      el.classList.toggle('hidden-self', isPlayerSelf);
      el.classList.toggle('selected', rid === this.selectedRivalId && !isPlayerSelf);
    }
    const prog = loadCampaignProgress();
    if (this.elDossier) this.elDossier.innerHTML = renderTitleDossierHtml(TITAN_SPECS[this.selectedId], isCamp ? prog : null);
    const curNum = prog.unlockedCourse || 1;
    const clearedCnt = prog.clearedCourses.length;
    const allDone = clearedCnt >= 7;
    /** @type {KB.ArenaId[]} */
    const campMoodArenas = ['atoll_proving_ground', 'coastal_agro_port', 'subterranean_hatchery', 'dmz_strait_bridge', 'capital_processing_citadel', 'wasteland_ark_railyard', 'green_ark_blastgates'];
    this.scene.setArenaTheme(isCamp ? (allDone ? 'eden_domes' : campMoodArenas[curNum - 1] || 'atoll_proving_ground') : this.selectedArenaId);
    const badgeEl = this.el.querySelector('#title-camp-badge');
    if (badgeEl) {
      badgeEl.textContent = allDone ? '7/7 CLEARED ★' : `${clearedCnt}/7 CLEARED`;
    }
    const resetBtn = this.el.querySelector('#title-btn-reset-run');
    const resetLbl = this.el.querySelector('#title-lbl-reset-run');
    if (resetBtn && resetLbl) {
      resetBtn.classList.toggle('armed', this._resetArmed);
      resetLbl.textContent = this._resetArmed ? 'Confirm Clear Save?' : 'Reset Progress';
    }
    const startLbl = this.el.querySelector('#title-btn-start .tsb-label');
    if (startLbl) {
      startLbl.textContent = isCamp
        ? allDone
          ? 'REPLAY FINALE (#7)'
          : curNum > 1
            ? `CONTINUE ISSUE #${curNum}`
            : 'BEGIN ISSUE #1'
        : 'ENTER THE BREACH';
    }
  }

  _syncCardBadges() {
    const is1v1 = this.selectedMode === 'duel_1v1';
    const duelRival = this.resolveDuelRivalId();
    for (const card of this.cardEls) {
      const cid = card.dataset.pickTitan;
      const isSel = cid === this.selectedId;
      const isRival = is1v1 && !isSel && cid === duelRival;
      card.classList.toggle('selected', isSel);
      card.classList.toggle('duel-rival', isRival);
      const keyEl = card.querySelector('.ttc-key');
      if (keyEl) {
        const slotNum = keyEl.getAttribute('data-slot-num') || '1';
        keyEl.textContent = isSel ? `★ ${slotNum}` : isRival ? `VS • ${slotNum}` : slotNum;
      }
    }
  }

  _bindEvents() {
    this.el.addEventListener('click', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      const modeBtn = /** @type {HTMLElement | null} */ (target.closest('[data-pick-mode]'));
      if (modeBtn && modeBtn.dataset.pickMode) {
        if (this.artPreview) this.toggleArtPreview(false);
        this.setSelectedMode(/** @type {KB.BattleMode} */ (modeBtn.dataset.pickMode), true);
        return;
      }
      const rivalBtn = /** @type {HTMLElement | null} */ (target.closest('[data-pick-rival]'));
      if (rivalBtn && rivalBtn.dataset.pickRival) {
        if (this.artPreview) this.toggleArtPreview(false);
        this.setSelectedRival(/** @type {KB.TitanId | 'auto'} */ (rivalBtn.dataset.pickRival));
        return;
      }
      const arenaBtn = /** @type {HTMLElement | null} */ (target.closest('[data-pick-arena]'));
      if (arenaBtn && arenaBtn.dataset.pickArena) {
        if (this.artPreview) this.toggleArtPreview(false);
        this._playUiBlip(340, 520, 0.05);
        this.setSelectedArena(/** @type {KB.ArenaId} */ (arenaBtn.dataset.pickArena), true);
        return;
      }
      const card = /** @type {HTMLElement | null} */ (target.closest('[data-pick-titan]'));
      if (card && card.dataset.pickTitan) {
        if (this.artPreview) this.toggleArtPreview(false);
        this._playUiBlip(310, 480, 0.06);
        this.setSelectedTitan(/** @type {KB.TitanId} */ (card.dataset.pickTitan), true, true);
        return;
      }
      const btn = /** @type {HTMLElement | null} */ (target.closest('[data-tact]'));
      if (!btn) {
        if (this.artPreview) this.toggleArtPreview(false);
        return;
      }
      const act = btn.dataset.tact;
      if (act === 'start') this.launch();
      else if (act === 'random') this.pickRandomTitan();
      else if (act === 'art') {
        this._playUiBlip(420, 320, 0.05);
        if (this.controlsOpen) this.toggleControls(false);
        this.toggleArtPreview();
      } else if (act === 'controls') {
        this._playUiBlip(380, 510, 0.05);
        if (this.artPreview) this.toggleArtPreview(false);
        this.toggleControls();
      } else if (act === 'close-controls') {
        this._playUiBlip(440, 320, 0.045);
        this.toggleControls(false);
      } else if (act === 'mute') {
        this.opts.onToggleMute();
        this.syncMuteLabel();
      } else if (act === 'tune') {
        this._playUiBlip(360, 490, 0.05);
        this.opts.onToggleTune();
      } else if (act === 'archive') {
        this._resetArmed = false;
        this._playUiBlip(360, 540, 0.055);
        this.opts.onOpenArchive?.();
      } else if (act === 'reset-run') {
        if (!this._resetArmed) {
          this._resetArmed = true;
          this._playUiBlip(300, 220, 0.06);
          this._syncModeAndRivalUi();
        } else {
          this._resetArmed = false;
          this._playUiBlip(520, 240, 0.09);
          this.opts.onResetCampaign?.();
          this.refreshCampaignUi();
        }
      }
    });

    this.el.addEventListener('mouseover', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      const card = /** @type {HTMLElement | null} */ (target.closest('[data-pick-titan]'));
      if (card && card.dataset.pickTitan) {
        this.scene.setFocusedTitan(/** @type {KB.TitanId} */ (card.dataset.pickTitan), false);
      }
    });
    this.el.addEventListener('mouseleave', () => {
      this.scene.setFocusedTitan(this.selectedId, false);
    });

    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.isOpen || e.repeat || this.opts.isOverlayBlocked?.()) return;
        if (e.code === 'Escape') {
          if (this.controlsOpen) {
            e.preventDefault();
            e.stopImmediatePropagation();
            this._playUiBlip(440, 320, 0.045);
            this.toggleControls(false);
          } else if (this.artPreview) {
            e.preventDefault();
            e.stopImmediatePropagation();
            this.toggleArtPreview(false);
          }
          return;
        }
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (this.controlsOpen) this.toggleControls(false);
          else this.launch();
        } else if (e.code === 'KeyB') {
          e.preventDefault();
          e.stopImmediatePropagation();
          const nextMode =
            this.selectedMode === 'campaign' ? 'duel_1v1' : this.selectedMode === 'duel_1v1' ? 'four_way_ffa' : 'campaign';
          this.setSelectedMode(nextMode, true);
        } else if (e.code === 'KeyV') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.cycleDuelRival();
        } else if (e.code === 'Tab') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (this.controlsOpen) this.toggleControls(false);
          this.toggleArtPreview();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.pickRandomTitan();
        } else if (e.code === 'Digit1') {
          e.stopImmediatePropagation();
          this.setSelectedTitan('sandwich_tortoise', true, true);
        } else if (e.code === 'Digit2') {
          e.stopImmediatePropagation();
          this.setSelectedTitan('yogurt_yeti', true, true);
        } else if (e.code === 'Digit3') {
          e.stopImmediatePropagation();
          this.setSelectedTitan('boba_basilisk', true, true);
        } else if (e.code === 'Digit4') {
          e.stopImmediatePropagation();
          this.setSelectedTitan('melon_mint_mantis', true, true);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          this._playUiBlip(310, 480, 0.05);
          const idx = (ROSTER_ORDER.indexOf(this.selectedId) + 1) % ROSTER_ORDER.length;
          this.setSelectedTitan(ROSTER_ORDER[idx], true, true);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this._playUiBlip(310, 480, 0.05);
          const idx = (ROSTER_ORDER.indexOf(this.selectedId) + ROSTER_ORDER.length - 1) % ROSTER_ORDER.length;
          this.setSelectedTitan(ROSTER_ORDER[idx], true, true);
        } else if (e.code === 'KeyN' || e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.stopImmediatePropagation();
          this._playUiBlip(340, 520, 0.05);
          const list = getUnlockedSkirmishArenas(loadCampaignProgress().clearedCourses);
          const idx = (list.indexOf(this.selectedArenaId) + 1) % list.length;
          this.setSelectedArena(list[idx], true);
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.stopImmediatePropagation();
          this._playUiBlip(340, 520, 0.05);
          const list = getUnlockedSkirmishArenas(loadCampaignProgress().clearedCourses);
          const idx = (list.indexOf(this.selectedArenaId) + list.length - 1) % list.length;
          this.setSelectedArena(list[idx], true);
        } else if (e.code === 'KeyH') {
          e.stopImmediatePropagation();
          this._playUiBlip(380, 510, 0.05);
          this.toggleControls();
        } else if (e.code === 'KeyC') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this._resetArmed = false;
          this._playUiBlip(360, 540, 0.055);
          this.opts.onOpenArchive?.();
        } else if (e.code === 'KeyM') {
          e.stopImmediatePropagation();
          this.opts.onToggleMute();
          this.syncMuteLabel();
        }
      },
      true
    );
  }

  syncMuteLabel() {
    const muted = this.opts.isMuted();
    const lbl = this.elBtnMute.querySelector('.tpb-label');
    if (lbl) lbl.textContent = muted ? 'Audio: Muted' : 'Audio: ON';
    this.elBtnMute.classList.toggle('active', !muted);
  }

  /** @param {boolean} [force] */
  toggleArtPreview(force) {
    this.artPreview = force !== undefined ? force : !this.artPreview;
    this.el.classList.toggle('art-preview', this.artPreview);
    this.elBtnArt.classList.toggle('active', this.artPreview);
    const lbl = this.elBtnArt.querySelector('.tpb-label');
    if (lbl) lbl.textContent = this.artPreview ? 'Return to Menu' : 'Watch Scene';
  }

  _syncStartButtonSub() {
    if (!this.elStartSub) return;
    const ar = ARENA_SPECS[this.selectedArenaId] || ARENA_SPECS.downtown_bayfront;
    if (this.selectedMode === 'campaign') {
      const prog = loadCampaignProgress();
      if (this.elDossier) this.elDossier.innerHTML = renderTitleDossierHtml(TITAN_SPECS[this.selectedId], prog);
      const cNum = prog.unlockedCourse || 1;
      const allDone = prog.clearedCourses.length >= 7;
      const stg = SEVEN_COURSES_INDEX[cNum - 1]?.setting || 'Atoll Proving Ground';
      this.elStartSub.innerHTML = allDone
        ? `<span>All 7 Cleared &bull; [C] Comic Archive</span> <kbd>Enter</kbd>`
        : `<span>Course ${cNum} &bull; ${stg}</span> <kbd>Enter</kbd>`;
    } else if (this.selectedMode === 'duel_1v1') {
      const rv = TITAN_SPECS[this.resolveDuelRivalId()];
      this.elStartSub.innerHTML = `<span>1v1 vs. ${rv.name}</span> <kbd>Enter</kbd>`;
    } else {
      this.elStartSub.innerHTML = `<span>4-Way &bull; ${ar.shortName}</span> <kbd>Enter</kbd>`;
    }
  }

  /**
   * @param {KB.TitanId} id
   * @param {boolean} [notify=true]
   * @param {boolean} [emote=false]
   */
  setSelectedTitan(id, notify = true, emote = false) {
    const sp = TITAN_SPECS[id] || TITAN_SPECS.sandwich_tortoise;
    this.selectedId = sp.id;
    if (this.selectedMode === 'campaign' && sp.id !== 'sandwich_tortoise') {
      this.selectedMode = 'duel_1v1';
    }
    if (this.selectedRivalId === sp.id) {
      this.selectedRivalId = 'auto';
    }
    this.el.style.setProperty('--sel-theme', hexToCss(sp.themeColor));
    this.el.style.setProperty('--sel-glow', hexToRgba(sp.themeColor, 0.44));

    this._syncModeAndRivalUi();
    this._syncCardBadges();
    this.scene.setFocusedTitan(sp.id, emote);
    this._syncStartButtonSub();
    if (notify) this.opts.onPreviewTitan?.(sp.id);
  }

  /** @param {KB.ArenaId} arenaId @param {boolean} [notify=true] */
  setSelectedArena(arenaId, notify = true) {
    const ar = ARENA_SPECS[arenaId] || ARENA_SPECS.downtown_bayfront;
    this.selectedArenaId = ar.id;
    for (const el of this.arenaEls) {
      el.classList.toggle('selected', el.dataset.pickArena === ar.id);
    }
    if (this.elArenaHook) {
      this.elArenaHook.textContent = `Stage Hazards: ${ar.hookLabel}`;
      this.elArenaHook.style.setProperty('--hook-accent', hexToCss(ar.accentHex));
    }
    if (this.selectedMode !== 'campaign') this.scene.setArenaTheme(ar.id);
    this._syncStartButtonSub();
    if (notify) this.opts.onPreviewArena?.(ar.id);
  }

  /**
   * @param {KB.TitanId} [currentId]
   * @param {KB.ArenaId} [currentArenaId]
   * @param {KB.BattleMode} [currentMode]
   * @param {KB.TitanId | null} [currentRivalId]
   */
  open(currentId, currentArenaId, currentMode, currentRivalId) {
    if (currentMode) this.selectedMode = currentMode;
    if (currentRivalId && currentRivalId !== (currentId || this.selectedId)) {
      this.selectedRivalId = currentRivalId;
    }
    if (currentArenaId) this.setSelectedArena(currentArenaId, false);
    if (currentId) this.setSelectedTitan(currentId, false, false);
    else this._syncModeAndRivalUi();
    this.artPreview = false;
    this.toggleControls(false);
    if (typeof document !== 'undefined') document.body.classList.add('title-open');
    this.el.classList.remove('art-preview', 'launching', 'hidden', 'no-intro-fade');
    this.elBtnArt.classList.remove('active');
    const lbl = this.elBtnArt.querySelector('.tpb-label');
    if (lbl) lbl.textContent = 'Watch Scene';
    this.syncMuteLabel();
    this.isOpen = true;
    this.scene.update(1 / 60);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.toggleControls(false);
    if (typeof document !== 'undefined') document.body.classList.remove('title-open');
    this.el.classList.remove('launching', 'no-intro-fade');
    this.el.classList.add('hidden');
  }

  launch() {
    if (!this.isOpen) return;
    this._playUiBlip(260, 680, 0.11);
    this.toggleControls(false);
    this.el.classList.remove('no-intro-fade');
    this.el.classList.add('launching');
    this.isOpen = false;
    if (typeof document !== 'undefined') document.body.classList.remove('title-open');
    let duelRival = this.resolveDuelRivalId();
    if (this.selectedMode === 'duel_1v1' && this.selectedRivalId === 'auto') {
      const valid = ROSTER_ORDER.filter((id) => id !== this.selectedId);
      duelRival = valid[0];
    }
    this.opts.onStartBrawl(this.selectedId, this.selectedArenaId, this.selectedMode, duelRival);
    setTimeout(() => {
      if (!this.isOpen) {
        this.el.classList.remove('launching');
        this.el.classList.add('hidden');
      }
    }, 160);
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.isOpen) return;
    this.pollGamepad();
    this.scene.update(dt);
  }

  pollGamepad() {
    if (!this.isOpen || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const gp = navigator.getGamepads()?.[0];
    if (!gp) return;
    if (!this._gpPrev) this._gpPrev = { l: false, r: false, lb: false, rb: false, y: false, go: false };
    const left = Boolean(gp.buttons[14]?.pressed || gp.axes[0] < -0.55);
    const right = Boolean(gp.buttons[15]?.pressed || gp.axes[0] > 0.55);
    const lb = Boolean(gp.buttons[4]?.pressed);
    const rb = Boolean(gp.buttons[5]?.pressed);
    const yBtn = Boolean(gp.buttons[3]?.pressed);
    const go = Boolean(gp.buttons[0]?.pressed || gp.buttons[9]?.pressed);
    if (left && !this._gpPrev.l) {
      const idx = (ROSTER_ORDER.indexOf(this.selectedId) - 1 + ROSTER_ORDER.length) % ROSTER_ORDER.length;
      this.setSelectedTitan(ROSTER_ORDER[idx], true, true);
    } else if (right && !this._gpPrev.r) {
      const idx = (ROSTER_ORDER.indexOf(this.selectedId) + 1) % ROSTER_ORDER.length;
      this.setSelectedTitan(ROSTER_ORDER[idx], true, true);
    } else if (lb && !this._gpPrev.lb) {
      const list = getUnlockedSkirmishArenas(loadCampaignProgress().clearedCourses);
      const idx = (list.indexOf(this.selectedArenaId) + list.length - 1) % list.length;
      this.setSelectedArena(list[idx], true);
    } else if (rb && !this._gpPrev.rb) {
      const list = getUnlockedSkirmishArenas(loadCampaignProgress().clearedCourses);
      const idx = (list.indexOf(this.selectedArenaId) + 1) % list.length;
      this.setSelectedArena(list[idx], true);
    } else if (yBtn && !this._gpPrev.y) {
      const nextMode =
        this.selectedMode === 'campaign' ? 'duel_1v1' : this.selectedMode === 'duel_1v1' ? 'four_way_ffa' : 'campaign';
      this.setSelectedMode(nextMode, true);
    } else if (go && !this._gpPrev.go) {
      this.launch();
    }
    this._gpPrev.l = left;
    this._gpPrev.r = right;
    this._gpPrev.lb = lb;
    this._gpPrev.rb = rb;
    this._gpPrev.y = yBtn;
    this._gpPrev.go = go;
  }
}
