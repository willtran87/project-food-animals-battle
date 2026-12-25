// @ts-check
/** Off the Menu — Living HD Pixel-Art Title Menu & Mode Deck (`src/ui/title-menu.js`). */
import './title-menu.css';
import './title-chrome.css';
import { TITAN_SPECS } from '../titans/specs.js';
import { ARENA_ORDER, ARENA_SPECS } from '../world/arenas.js';
import { loadCampaignProgress } from '../campaign/campaign-courses.js';
import { clearSideProgress, hasSideStory } from '../campaign/side-save.js';
import { controlsScreen } from '../core/bindings.js';
import { hexToCss, hexToRgba } from './hud-widgets.js';
import { LivingPixelSplashScene } from './title-scene.js';
import { fitTitleStage } from './title-fit.js';
import { STAGE_ORDER, renderTitleDeckHtml, renderTitleUtilBarHtml } from './title-deck.js';
import { readStoryView } from './title-story.js';
import {
  ROSTER_ORDER,
  renderControlsDrawerInnerHtml,
  renderSkirmishArenaChipsHtml,
  renderTitleDossierHtml,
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
   *   prepareBattle?: () => Promise<any> | null,
   *   onOpenArchive?: () => void,
   *   onPlayFilm?: () => void,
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
    this.detailsOpen = false;
    this._resetArmed = false;
    /** Start was pressed and the battle is still being prepared */
    this.starting = false;
    this._startLabel = '';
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
    this.elDeck = q('#title-bottom-deck');
    this.elDossier = q('#title-dossier');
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
    });

    this.syncMuteLabel();
    this._bindEvents();
    this.setSelectedMode(this.selectedMode, false);
    this.setSelectedArena(this.selectedArenaId, false);
    this.setSelectedTitan(this.selectedId, false);
    this.scene.update(1 / 60);

    new ResizeObserver(() => this._fitStage()).observe(this.elDeck);
    window.addEventListener('resize', () => this._fitStage());
    this._fitStage();
  }

  /** Scale the scene and menus together so every window size shows the same picture. */
  _fitStage() {
    const f = fitTitleStage(window.innerWidth, window.innerHeight, this.artPreview ? 0 : this.elDeck.offsetHeight);
    /** @type {Record<string, string>} */
    const vars = {
      '--stage-w': `${f.w.toFixed(1)}px`,
      '--stage-h': `${f.h.toFixed(1)}px`,
      '--stage-bottom': `${f.bottom.toFixed(1)}px`,
      '--pad-x': `${f.padX.toFixed(1)}px`,
      '--pad-top': `${f.padTop.toFixed(1)}px`,
      '--sky-zoom': f.skyZoom.toFixed(3),
      '--u': `${f.unit.toFixed(4)}px`,
      '--line': `${Math.max(2, Math.round(f.unit * 3))}px`,
    };
    for (const [k, v] of Object.entries(vars)) this.el.style.setProperty(k, v);
    this.el.classList.toggle('stage-tall', f.tall);
    this.el.classList.toggle('stage-wide', f.padX > 1);
    this._showSelectedStage();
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
    const arenasHtml = renderSkirmishArenaChipsHtml(loadCampaignProgress().clearedCourses);

    this.el.innerHTML = `
      <div class="title-stage" id="title-stage">
        <img class="stage-sky" id="stage-sky" src="./splash/layer-sky.jpg" alt="Sunset Harbor Sky" />
        <canvas class="title-fx-canvas title-fx-sky" id="title-fx-sky"></canvas>
        <img class="stage-clouds-far" id="stage-clouds-far-a" src="./splash/layer-clouds.png" alt="High Altitude Twilight Clouds A" />
        <img class="stage-clouds-far" id="stage-clouds-far-b" src="./splash/layer-clouds.png" alt="High Altitude Twilight Clouds B" />
        <div class="stage-city-far stage-pan" id="stage-city-far"><img src="./splash/layer-city-far.png" alt="Distant Harbor Metropolis Skyline" /><img class="pan-l" src="./splash/layer-city-far.png" alt="" /><img class="pan-r" src="./splash/layer-city-far.png" alt="" /></div>
        <canvas class="title-fx-canvas title-fx-city" id="title-fx-city"></canvas>
        <div class="stage-canyon-mist" id="stage-canyon-mist"></div>
        <div class="stage-street stage-pan" id="stage-street"><img src="./splash/layer-street.png" alt="Kaiju-Scale Downtown Boulevard Stage" /><img class="pan-l" src="./splash/layer-street.png" alt="" /><img class="pan-r" src="./splash/layer-street.png" alt="" /></div>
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

        <div class="title-util-bar">${renderTitleUtilBarHtml()}</div>
      </div>

      <div class="title-controls-backdrop" id="title-controls-backdrop" data-tact="close-controls"></div>
      <div class="title-controls-drawer" id="title-controls-drawer" role="dialog" aria-label="How to play">
        ${renderControlsDrawerInnerHtml()}
      </div>

      <div class="title-bottom-deck" id="title-bottom-deck">${renderTitleDeckHtml(arenasHtml)}</div>
    `;
  }

  /** @param {boolean} [force] */
  toggleControls(force) {
    this.controlsOpen = force !== undefined ? force : !this.controlsOpen;
    this.elControlsDrawer.classList.toggle('open', this.controlsOpen);
    this.elControlsBackdrop.classList.toggle('open', this.controlsOpen);
    this.elBtnControls.classList.toggle('active', this.controlsOpen);
  }

  /** Show or hide the selected fighter's armor, attacks and companion. @param {boolean} [force] */
  toggleDetails(force) {
    this.detailsOpen = force !== undefined ? force : !this.detailsOpen;
    this.el.classList.toggle('details-open', this.detailsOpen);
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
    const valid = STAGE_ORDER.filter((id) => id !== this.selectedId);
    const cur = this.selectedMode === 'duel_1v1' ? valid.indexOf(this.resolveDuelRivalId()) : -1;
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
    const isCamp = this.selectedMode === 'campaign';
    if (!isCamp) this._resetArmed = false;
    this.el.dataset.mode = this.selectedMode;
    for (const el of this.modeEls) {
      const on = el.dataset.pickMode === this.selectedMode;
      el.classList.toggle('selected', on);
      el.setAttribute('aria-pressed', String(on));
    }
    const story = readStoryView(this.selectedId);
    this.elDossier.innerHTML = renderTitleDossierHtml(TITAN_SPECS[this.selectedId]);
    this._showSelectedStage();
    this.scene.setArenaTheme(isCamp ? story.backdrop : this.selectedArenaId);
    const badgeEl = this.el.querySelector('#title-camp-badge');
    if (badgeEl) badgeEl.textContent = story.badge;
    const trackEl = this.el.querySelector('#title-story-track');
    if (trackEl) trackEl.innerHTML = story.track;
    const hookEl = this.el.querySelector('#title-story-hook');
    if (hookEl) hookEl.textContent = story.hook;
    const resetBtn = this.el.querySelector('#title-btn-reset-run');
    if (resetBtn) {
      resetBtn.classList.toggle('armed', this._resetArmed);
      resetBtn.classList.toggle('nothing-saved', story.empty);
      resetBtn.textContent = this._resetArmed ? story.erase : 'Reset story';
    }
    this._startLabel = isCamp ? story.start : 'ENTER THE BREACH';
    this._syncStartLabel();
  }

  _syncStartLabel() {
    const label = this.el.querySelector('#title-btn-start .tsb-label');
    if (label) label.textContent = this.starting ? 'GETTING READY' : this._startLabel;
    const key = this.el.querySelector('#title-btn-start kbd');
    if (key) key.textContent = this.starting ? 'Esc' : 'Enter';
  }

  /** Scroll the stage tiles so the selected one is in view when they do not all fit. */
  _showSelectedStage() {
    const tile = this.arenaEls.find((el) => el.dataset.pickArena === this.selectedArenaId);
    const strip = tile?.parentElement;
    if (tile && strip) strip.scrollLeft = tile.offsetLeft - (strip.clientWidth - tile.offsetWidth) / 2;
  }

  _syncCardBadges() {
    const is1v1 = this.selectedMode === 'duel_1v1';
    const duelRival = this.resolveDuelRivalId();
    for (const card of this.cardEls) {
      const cid = card.dataset.pickTitan;
      const isSel = cid === this.selectedId;
      const isRival = is1v1 && !isSel && cid === duelRival;
      card.setAttribute('aria-pressed', String(isSel));
      card.parentElement?.classList.toggle('selected', isSel);
      card.parentElement?.classList.toggle('duel-rival', isRival);
      this.rivalEls.find((el) => el.dataset.pickRival === cid)?.setAttribute('aria-pressed', String(isRival));
    }
    this.scene.setCast(
      this.selectedMode === 'campaign' ? [this.selectedId] : is1v1 ? [this.selectedId, duelRival] : STAGE_ORDER
    );
  }

  _bindEvents() {
    this.el.addEventListener('click', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      if (this.starting && !target.closest('[data-tact="mute"]')) return;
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
        if (this.artPreview) {
          this.toggleArtPreview(false);
          return;
        }
        const onStage = target.closest('.title-bottom-deck') ? null : this.scene.titanAt(e.clientX, e.clientY);
        if (onStage) {
          this._playUiBlip(310, 480, 0.06);
          this.setSelectedTitan(onStage, true, true);
        }
        return;
      }
      const act = btn.dataset.tact;
      if (act === 'start') this.launch();
      else if (act === 'random') this.pickRandomTitan();
      else if (act === 'art') {
        this._playUiBlip(420, 320, 0.05);
        if (this.controlsOpen) this.toggleControls(false);
        this.toggleArtPreview();
      } else if (act === 'film') {
        this.opts.onPlayFilm?.();
      } else if (act === 'details') {
        this._playUiBlip(380, 510, 0.05);
        this.toggleDetails();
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
          if (hasSideStory(this.selectedId)) clearSideProgress(this.selectedId);
          else this.opts.onResetCampaign?.();
          this.refreshCampaignUi();
        }
      }
    });

    // Pointing at a titan, or at its name plate, brings it out of the shadows
    this.el.addEventListener('mousemove', (e) => {
      if (this.controlsOpen || this.artPreview) return;
      const target = /** @type {HTMLElement} */ (e.target);
      const card = /** @type {HTMLElement | null} */ (target.closest('[data-pick-titan]'));
      const overUi = target.closest('.title-bottom-deck, .title-top-row, .title-controls-drawer');
      const stageId = overUi ? null : this.scene.titanAt(e.clientX, e.clientY);
      this.el.classList.toggle('over-titan', Boolean(stageId));
      const id = /** @type {KB.TitanId | null | undefined} */ (card?.dataset.pickTitan) || stageId || this.selectedId;
      if (id !== this.scene.focusedTitan) this.scene.setFocusedTitan(id, false);
    });
    this.el.addEventListener('mouseleave', () => {
      this.scene.setFocusedTitan(this.selectedId, false);
    });

    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.isOpen || e.repeat || this.opts.isOverlayBlocked?.()) return;
        if (this.starting && e.code !== 'KeyM') {
          // The fight is loading with the choices as they stand. Only sound and cancel still answer
          e.stopImmediatePropagation();
          if (/^(Escape|Enter|Space|Tab|Arrow)/.test(e.code)) e.preventDefault();
          if (e.code === 'Escape') this._cancelStart();
          return;
        }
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
          } else if (this.detailsOpen) {
            e.preventDefault();
            e.stopImmediatePropagation();
            this.toggleDetails(false);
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
          const idx = (STAGE_ORDER.indexOf(this.selectedId) + 1) % STAGE_ORDER.length;
          this.setSelectedTitan(STAGE_ORDER[idx], true, true);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this._playUiBlip(310, 480, 0.05);
          const idx = (STAGE_ORDER.indexOf(this.selectedId) + STAGE_ORDER.length - 1) % STAGE_ORDER.length;
          this.setSelectedTitan(STAGE_ORDER[idx], true, true);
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
        } else if (e.code === 'KeyF') {
          e.stopImmediatePropagation();
          this.opts.onPlayFilm?.();
        } else if (e.code === 'KeyH') {
          e.stopImmediatePropagation();
          this._playUiBlip(380, 510, 0.05);
          this.toggleControls();
        } else if (e.code === 'KeyI') {
          e.stopImmediatePropagation();
          this._playUiBlip(380, 510, 0.05);
          this.toggleDetails();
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
    const lbl = this.elBtnMute.querySelector('.tub-label');
    if (lbl) lbl.textContent = muted ? 'Sound off' : 'Sound on';
    this.elBtnMute.classList.toggle('is-muted', muted);
  }

  /** @param {boolean} [force] */
  toggleArtPreview(force) {
    this.artPreview = force !== undefined ? force : !this.artPreview;
    this.el.classList.toggle('art-preview', this.artPreview);
    this._fitStage();
    this.elBtnArt.classList.toggle('active', this.artPreview);
    const lbl = this.elBtnArt.querySelector('.tub-label');
    if (lbl) lbl.textContent = this.artPreview ? 'Show menu' : 'Hide menu';
  }

  _syncStartButtonSub() {
    if (this.starting) {
      this.elStartSub.textContent = 'Cancel';
    } else if (this.selectedMode === 'campaign') {
      this.elStartSub.textContent = ARENA_SPECS[readStoryView(this.selectedId).stage].shortName;
    } else if (this.selectedMode === 'duel_1v1') {
      this.elStartSub.textContent = `vs ${TITAN_SPECS[this.resolveDuelRivalId()].name}`;
    } else {
      this.elStartSub.textContent = 'vs everyone';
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
    this._resetArmed = false;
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
      const on = el.dataset.pickArena === ar.id;
      el.classList.toggle('selected', on);
      el.setAttribute('aria-pressed', String(on));
    }
    this._showSelectedStage();
    const nameEl = this.el.querySelector('#title-arena-name');
    if (nameEl) nameEl.textContent = ar.shortName;
    const hookEl = this.el.querySelector('#title-arena-hook');
    if (hookEl) hookEl.textContent = ar.hookLabel;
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
    this.toggleArtPreview(false);
    this.toggleControls(false);
    this.toggleDetails(false);
    if (typeof document !== 'undefined') document.body.classList.add('title-open');
    this.el.classList.remove('launching', 'hidden', 'no-intro-fade');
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

  /** Start the battle, or hold on the title until its shaders are ready: starting early would freeze the opening. */
  launch() {
    if (!this.isOpen || this.starting) return;
    this._playUiBlip(260, 680, 0.11);
    const preparing = this.opts.prepareBattle?.();
    if (!preparing) {
      this._enterBattle();
      return;
    }
    this._setStarting(true);
    preparing.then(() => {
      if (!this.starting) return;
      this._setStarting(false);
      if (this.isOpen && !this.opts.isOverlayBlocked?.()) this._enterBattle();
    });
  }

  /** @param {boolean} on */
  _setStarting(on) {
    this.starting = on;
    this.el.classList.toggle('is-starting', on);
    this.el.querySelector('#title-btn-start')?.setAttribute('aria-busy', String(on));
    this._syncStartLabel();
    this._syncStartButtonSub();
  }

  _cancelStart() {
    this._playUiBlip(440, 320, 0.045);
    this._setStarting(false);
  }

  /** How far the fight has loaded, shown as the start button filling up. @param {number} ratio 0 to 1 */
  showProgress(ratio) {
    this.el.style.setProperty('--ready', String(ratio));
  }

  _enterBattle() {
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
    if (!this.isOpen || controlsScreen.open || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const gp = navigator.getGamepads()?.[0];
    if (!gp) return;
    if (!this._gpPrev) this._gpPrev = { l: false, r: false, lb: false, rb: false, y: false, go: false };
    if (this.starting) {
      if (gp.buttons[1]?.pressed) this._cancelStart();
      return;
    }
    const left = Boolean(gp.buttons[14]?.pressed || gp.axes[0] < -0.55);
    const right = Boolean(gp.buttons[15]?.pressed || gp.axes[0] > 0.55);
    const lb = Boolean(gp.buttons[4]?.pressed);
    const rb = Boolean(gp.buttons[5]?.pressed);
    const yBtn = Boolean(gp.buttons[3]?.pressed);
    const go = Boolean(gp.buttons[0]?.pressed || gp.buttons[9]?.pressed);
    if (left && !this._gpPrev.l) {
      const idx = (STAGE_ORDER.indexOf(this.selectedId) - 1 + STAGE_ORDER.length) % STAGE_ORDER.length;
      this.setSelectedTitan(STAGE_ORDER[idx], true, true);
    } else if (right && !this._gpPrev.r) {
      const idx = (STAGE_ORDER.indexOf(this.selectedId) + 1) % STAGE_ORDER.length;
      this.setSelectedTitan(STAGE_ORDER[idx], true, true);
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
