// @ts-check
/**
 * 26-Layer Living HD Pixel-Art Title Menu, Champion & Battleground Selector, and 1v1 Duel / 4-Way Brawl Mode Deck (`src/ui/title-menu.js`).
 */
import './title-menu.css';
import { TITAN_SPECS } from '../titans/specs.js';
import { ARENA_ORDER, ARENA_SPECS } from '../world/arenas.js';
import { loadCampaignProgress } from '../campaign/campaign-courses.js';
import { SEVEN_COURSES_INDEX } from '../campaign/comic-data.js';
import { hexToCss, hexToRgba } from './hud-widgets.js';
import { LivingPixelSplashScene } from './title-scene.js';
import {
  ARENA_BIOME_ICONS,
  ROSTER_ORDER,
  renderControlsDrawerInnerHtml,
  renderTitleDossierHtml,
} from './title-widgets.js';

export class TitleMenu {
  /**
   * @param {HTMLElement} parent
   * @param {{
   *   initialTitan: KB.TitanId,
   *   initialArena?: KB.ArenaId,
   *   initialMode?: KB.BattleMode,
   *   initialRival?: KB.TitanId | null,
   *   isMuted: () => boolean,
   *   onStartBrawl: (titanId: KB.TitanId, arenaId?: KB.ArenaId, mode?: KB.BattleMode, rivalId?: KB.TitanId) => void,
   *   onPreviewTitan?: (titanId: KB.TitanId) => void,
   *   onPreviewArena?: (arenaId: KB.ArenaId) => void,
   *   onToggleMute: () => boolean,
   *   onToggleTune: () => void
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
    this.isOpen = false;
    this.artPreview = false;
    this.controlsOpen = false;
    /** @type {AudioContext | null} */
    this._uiAudioCtx = null;
    /** @type {{ l: boolean, r: boolean, lb: boolean, rb: boolean, y: boolean, go: boolean } | null} */
    this._gpPrev = null;

    this.el = document.createElement('div');
    this.el.className = 'title-screen hidden';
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
    this.elKickerText = q('#title-kicker-text');
    this.elTaglineText = q('#title-tagline-text');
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
    if (this.opts.isMuted() || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (!AC) return;
      if (!this._uiAudioCtx) this._uiAudioCtx = new AC();
      const ctx = this._uiAudioCtx;
      if (ctx.state === 'suspended') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      /* ignore autoplay restriction */
    }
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
    const cardsHtml = ROSTER_ORDER.map((id, idx) => {
      const sp = TITAN_SPECS[id];
      const theme = hexToCss(sp.themeColor);
      const themeSoft = hexToRgba(sp.themeColor, 0.24);
      const shortRole = sp.archetype.split('//')[0].trim();
      const hpFmt = sp.maxHp.toLocaleString('en-US');
      return `
        <button class="title-titan-card" data-pick-titan="${id}" style="--card-theme:${theme};--card-soft:${themeSoft}">
          <span class="ttc-corner corner-tl"></span>
          <span class="ttc-corner corner-br"></span>
          <div class="ttc-head">
            <span class="ttc-portrait-frame">
              <canvas class="ttc-portrait" data-portrait="${id}" width="48" height="48"></canvas>
            </span>
            <div class="ttc-title-wrap">
              <div class="ttc-name-row">
                <span class="ttc-name">${sp.name}</span>
                <kbd class="ttc-key" data-slot-num="${idx + 1}">${idx + 1}</kbd>
              </div>
              <div class="ttc-epithet">${sp.epithet}</div>
            </div>
          </div>
          <div class="ttc-pills">
            <span class="ttc-pill pill-role">${shortRole}</span>
            <span class="ttc-pill pill-scale">${hpFmt} HP &bull; ${sp.heightMeters}m</span>
          </div>
        </button>
      `;
    }).join('');

    const arenasHtml = ARENA_ORDER.map((aid) => {
      const ar = ARENA_SPECS[aid];
      const icon = ARENA_BIOME_ICONS[aid] || '';
      return `
        <button class="title-arena-chip" data-pick-arena="${aid}" style="--arena-accent:${hexToCss(ar.accentHex)}" title="${ar.timeLabel} • Hazards: ${ar.hookLabel}">
          <span class="tac-icon">${icon}</span>
          <span class="tac-name">${ar.shortName}</span>
        </button>
      `;
    }).join('');

    const rivalChipsHtml = [
      `<button class="title-rival-chip" data-pick-rival="auto">Auto Rival</button>`,
      ...ROSTER_ORDER.map((id) => {
        const sp = TITAN_SPECS[id];
        return `<button class="title-rival-chip" data-pick-rival="${id}" style="--rival-dot:${hexToCss(sp.themeColor)}"><i class="trc-dot"></i><span>${sp.name}</span></button>`;
      }),
    ].join('');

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
          <div class="title-kicker">
            <span class="title-kicker-dot"></span>
            <span id="title-kicker-text">CONTAINMENT BREACH ARCHIVE &bull; 4-WAY KAIJU BRAWL</span>
          </div>
          <canvas class="title-logo-canvas" id="title-logo-canvas" aria-label="Wild Harvest"></canvas>
          <div class="title-tagline-ribbon">
            <span class="title-tagline" id="title-tagline-text">Colossal Food-Animal Kaiju Free-For-All &mdash; Select Your Champion &amp; Battleground</span>
          </div>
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

          <div class="title-rival-picker" id="title-rival-picker">
            <span class="title-arena-lbl">VS <kbd>V</kbd></span>
            <div class="title-rival-chips">${rivalChipsHtml}</div>
          </div>

          <div class="title-arena-group" id="title-arena-bar">
            <span class="title-arena-lbl">STAGE <kbd>N</kbd></span>
            <div class="title-arena-chips">${arenasHtml}</div>
          </div>
          <span class="title-arena-hook" id="title-arena-hook" hidden></span>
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
      this.elDossier.innerHTML = renderTitleDossierHtml(TITAN_SPECS.sandwich_tortoise);
    }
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

  _syncModeAndRivalUi() {
    const is1v1 = this.selectedMode === 'duel_1v1';
    const isCamp = this.selectedMode === 'campaign';
    for (const el of this.modeEls) {
      el.classList.toggle('selected', el.dataset.pickMode === this.selectedMode);
    }
    this.elRivalPicker.classList.toggle('disabled', !is1v1);
    const arenaBar = this.el.querySelector('#title-arena-bar');
    if (arenaBar) arenaBar.classList.toggle('disabled', isCamp);
    for (const el of this.rivalEls) {
      const rid = el.dataset.pickRival || 'auto';
      const isPlayerSelf = rid === this.selectedId;
      el.classList.toggle('hidden-self', isPlayerSelf);
      el.classList.toggle('selected', rid === this.selectedRivalId && !isPlayerSelf);
    }
    const prog = loadCampaignProgress();
    const curNum = prog.unlockedCourse || 1;
    const curIssue = SEVEN_COURSES_INDEX[curNum - 1] || SEVEN_COURSES_INDEX[0];
    const startLbl = this.el.querySelector('#title-btn-start .tsb-label');
    if (startLbl) {
      startLbl.textContent = isCamp ? (curNum > 1 ? `CONTINUE ISSUE #${curNum}` : 'BEGIN ISSUE #1') : 'ENTER THE BREACH';
    }
    if (this.elKickerText) {
      this.elKickerText.innerHTML = isCamp
        ? `PRE-ARK EXTINCTION CHRONICLE &bull; ${curIssue.title.toUpperCase()}`
        : is1v1
          ? 'CONTAINMENT BREACH ARCHIVE &bull; 1 VS 1 APEX DUEL'
          : 'CONTAINMENT BREACH ARCHIVE &bull; 4-WAY KAIJU BRAWL';
    }
    if (this.elTaglineText) {
      this.elTaglineText.innerHTML = isCamp
        ? 'Seven Courses to Extinction &mdash; Play as Banquet Shell Through Living Comic Panels &amp; Siege Trials'
        : is1v1
          ? 'Skilled 1-on-1 Food-Animal Duel &mdash; Read Telegraphs, Dodge &amp; Reactive Parry'
          : 'Colossal Food-Animal Kaiju Free-For-All &mdash; Select Your Champion &amp; Battleground';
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
        if (!this.isOpen || e.repeat) return;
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
          const idx = (ARENA_ORDER.indexOf(this.selectedArenaId) + 1) % ARENA_ORDER.length;
          this.setSelectedArena(ARENA_ORDER[idx], true);
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.stopImmediatePropagation();
          this._playUiBlip(340, 520, 0.05);
          const idx = (ARENA_ORDER.indexOf(this.selectedArenaId) + ARENA_ORDER.length - 1) % ARENA_ORDER.length;
          this.setSelectedArena(ARENA_ORDER[idx], true);
        } else if (e.code === 'KeyH') {
          e.stopImmediatePropagation();
          this._playUiBlip(380, 510, 0.05);
          this.toggleControls();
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
      this.elStartSub.innerHTML = `<span>Course 1 &bull; Atoll Proving Ground</span> <kbd>Enter</kbd>`;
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
    this.elDossier.innerHTML = renderTitleDossierHtml(sp);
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
    this.scene.setArenaTheme(ar.id);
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
    this.el.classList.remove('art-preview', 'launching', 'hidden');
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
    this.el.classList.remove('launching');
    this.el.classList.add('hidden');
  }

  launch() {
    if (!this.isOpen) return;
    this._playUiBlip(260, 680, 0.11);
    this.toggleControls(false);
    this.el.classList.add('launching');
    this.isOpen = false;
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
      const idx = (ARENA_ORDER.indexOf(this.selectedArenaId) + ARENA_ORDER.length - 1) % ARENA_ORDER.length;
      this.setSelectedArena(ARENA_ORDER[idx], true);
    } else if (rb && !this._gpPrev.rb) {
      const idx = (ARENA_ORDER.indexOf(this.selectedArenaId) + 1) % ARENA_ORDER.length;
      this.setSelectedArena(ARENA_ORDER[idx], true);
    } else if (yBtn && !this._gpPrev.y) {
      this.setSelectedMode(this.selectedMode === 'duel_1v1' ? 'four_way_ffa' : 'duel_1v1', true);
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
