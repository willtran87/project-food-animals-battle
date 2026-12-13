// @ts-check
/**
 * Wild Harvest — Multi-Rate Living Layered HD Pixel-Art Comic-Book Page Composer (`src/campaign/comic-panel.js`).
 * Implements the Three-Tier Living Panel Motion Hierarchy (`docs/CAMPAIGN_DESIGN.md` §2.2) over Nano Banana HD pixel-art layers:
 *  - Tier 1 (Active Focal Panel, 60 Hz): Full multi-plane parallax camera push/pan/shake, articulated character acting (`roar`, `stride`, `brace`, `toast`), and pixel FX.
 *  - Tier 2 (Revealed Sibling Panels, ~15 Hz time-sliced): Calm ambient micro-loops (breathing heave, drifting clouds/embers, radar/collar pulses).
 *  - Tier 3 (Intentional Stillness / Restraint): `freeze_recon` tracks live for 0.55s then shutter-snaps into a frozen monochrome spy-satellite print while only the red targeting reticle ticks.
 */
import './comic-panel.css';
import { clamp } from '../core/util.js';
import { ComicLayerCompositor, RECON_SHUTTER_TIME } from './comic-layers.js';
import { ComicCutInHud, paintPanelMotif } from './comic-motifs.js';

export { ComicCutInHud, ComicLayerCompositor };

/** @type {Record<string, KB.ArenaId>} */
const BG_TO_ARENA_AMBIENCE = {
  atoll_crater: 'atoll_proving_ground',
  atoll_mocktown: 'atoll_proving_ground',
  atoll_ruins: 'atoll_proving_ground',
  atoll_recon: 'atoll_proving_ground',
  coldwar_map: 'atoll_proving_ground',
  coastal_port: 'coastal_agro_port',
  cryo_hangar: 'coastal_agro_port',
  cloning_hatchery: 'subterranean_hatchery',
  spore_breadbasket: 'subterranean_hatchery',
  strait_bridge: 'dmz_strait_bridge',
  slaughterhouse_pit: 'capital_processing_citadel',
  ash_railyard: 'wasteland_ark_railyard',
  green_ark_gates: 'green_ark_blastgates',
  ark_dead_control: 'green_ark_blastgates',
  tabs_mainframe: 'green_ark_blastgates',
  posthuman_dawn: 'eden_domes',
};

/**
 * Classify a comic panel's speech balloon style so off-screen radio/PA humans & T.A.B.S. AI never point
 * a false physical monster speech tail at Banquet Shell or rival Titans!
 * @param {import('./comic-data.js').ComicPanelSpec} p
 * @returns {string}
 */
function classifyBalloonMode(p) {
  const sp = (p.speaker || '').toUpperCase();
  if (sp.includes('T.A.B.S')) return 'balloon-ai';
  if (sp.includes('SATO')) return p.shot.bunkerForeground ? 'balloon-scene balloon-sato' : 'balloon-comms balloon-sato';
  if (p.shot.bunkerForeground && sp.includes('VANCE')) return 'balloon-scene';
  if (sp.includes('INTERCEPT') || sp.includes('DISPATCHER') || sp.includes('CABLE') || sp.includes('COMMAND') || sp.includes('PREMIER') || sp.includes('COLONEL')) {
    return 'balloon-comms balloon-intercept';
  }
  return 'balloon-comms';
}

/**
 * Classify an inked manga SFX action stamp into a visual color/burst theme.
 * @param {string} sfx
 * @returns {string}
 */
function classifySfxTheme(sfx) {
  const u = sfx.toUpperCase();
  if (u.includes('BZZT') || u.includes('KZZZ') || u.includes('ZAP') || u.includes('BEEP')) return 'sfx-electric';
  if (u.includes('CHIRP')) return 'sfx-bio';
  if (u.includes('SHING') || u.includes('SLICE') || u.includes('SHATTER') || u.includes('CRACK')) return 'sfx-slash';
  if (u.includes('VROOO') || u.includes('SPLOO') || u.includes('WEE-O')) return 'sfx-ice';
  if (
    u.includes('THOOM') ||
    u.includes('RUMMM') ||
    u.includes('GRIII') ||
    u.includes('KLANG') ||
    u.includes('CLANG') ||
    u.includes('CLANK') ||
    u.includes('STRAIN') ||
    u.includes('GLUB') ||
    u.includes('GRIND') ||
    u.includes('CHUG') ||
    u.includes('HISS') ||
    u.includes('BUZZ')
  ) {
    return 'sfx-heavy';
  }
  return 'sfx-fire';
}

export class ComicBookOverlay {
  /**
   * @param {HTMLElement} parent
   * @param {{ isMuted: () => boolean, layers?: ComicLayerCompositor }} opts
   */
  constructor(parent, opts) {
    this.parent = parent;
    this.opts = opts;
    this.layers =
      opts.layers ||
      new ComicLayerCompositor(() => {
        if (!this.isOpen || !this._game || this._assetFlushQueued) return;
        this._assetFlushQueued = true;
        requestAnimationFrame(() => {
          this._assetFlushQueued = false;
          if (this.isOpen && this._game) this._renderAllVisible(this._game);
        });
      });
    this._assetFlushQueued = false;
    this.isOpen = false;
    this._closing = false;
    this.focusZoom = false;
    this.maxRevealedIdx = 0;
    /** @type {{ ctaLabel?: string, badgeLabel?: string, onPrevSpread?: (() => void) | null, onExitArchive?: (() => void) | null } | null} */
    this.archiveOpts = null;
    /** @type {import('./comic-data.js').ComicSpreadSpec | null} */
    this.spread = null;
    this.revealedIdx = 0;
    this.animT = 0;
    this._siblingAcc = 0;
    this._siblingCursor = 0;
    /** @type {number[]} */
    this._panelTimers = [];
    /** @type {Array<HTMLCanvasElement | null>} */
    this._frozenWorldFrames = [];
    /** @type {(() => void) | null} */
    this._onFinish = null;

    this.el = document.createElement('div');
    this.el.className = 'comic-overlay hidden';
    this.el.id = 'comic-overlay';
    this.parent.appendChild(this.el);

    /** @type {HTMLElement[]} */
    this.panelEls = [];
    /** @type {HTMLCanvasElement[]} */
    this.canvases = [];

    this._bindEvents();
    window.addEventListener('resize', () => {
      if (this.isOpen && this._game) {
        this._syncCanvasAspects();
        this._renderAllVisible(this._game);
      }
    });
  }

  /**
   * @param {number} f0
   * @param {number} f1
   * @param {number} [dur=0.07]
   */
  _playStampSound(f0, f1, dur = 0.07) {
    if (this.opts.isMuted()) return;
    this._game?.audio?.playUiBlip?.(f0, f1, dur);
  }

  _bindEvents() {
    this.el.addEventListener('click', (e) => {
      if (!this.isOpen || this._closing || !this.spread) return;
      const target = /** @type {HTMLElement} */ (e.target);
      const dot = /** @type {HTMLElement | null} */ (target.closest('[data-comic-dot]'));
      if (dot && dot.dataset.comicDot !== undefined) {
        const idx = Number(dot.dataset.comicDot);
        if (idx >= 0 && idx < this.spread.panels.length && (this.archiveOpts || idx <= this.maxRevealedIdx)) {
          this.jumpToPanel(idx);
        }
        return;
      }
      const actBtn = /** @type {HTMLElement | null} */ (target.closest('[data-comic-act]'));
      if (actBtn) {
        const act = actBtn.dataset.comicAct;
        if (act === 'skip') this.finish(true);
        else if (act === 'next') this.advance();
        else if (act === 'zoom') this.toggleFocusZoom();
        else if (act === 'reveal-all') this.revealAllPanels();
        else if (act === 'prev-spread' && this.archiveOpts?.onPrevSpread) this.archiveOpts.onPrevSpread();
        else if (act === 'exit-archive' && this.archiveOpts?.onExitArchive) this.exitArchive();
        return;
      }
      const promptEl = /** @type {HTMLElement | null} */ (target.closest('.comic-interactive-prompt'));
      if (promptEl) {
        this.advance(true);
        return;
      }
      const panelEl = /** @type {HTMLElement | null} */ (target.closest('.comic-panel'));
      if (panelEl) {
        const pIdx = Number(panelEl.dataset.panelIdx);
        const curPanel = this.spread?.panels[this.revealedIdx];
        if (pIdx >= 0 && pIdx < this.maxRevealedIdx && pIdx !== this.revealedIdx) {
          this.jumpToPanel(pIdx);
        } else if (!curPanel?.interactivePrompt) {
          this.advance();
        }
      }
    });

    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.isOpen || this._closing || e.repeat || !this.spread) return;
        const activePanel = this.spread.panels[this.revealedIdx];
        const promptKey = activePanel?.interactivePrompt?.keyCode;
        if (promptKey && e.code === promptKey) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.advance(true);
          return;
        }
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (promptKey) {
            // Do NOT let Space/Enter bypass interactive [T]/[F] frame-shatter moments — pulse the prompt instead!
            const pEl = this.panelEls[this.revealedIdx]?.querySelector('.comic-interactive-prompt');
            if (pEl) {
              pEl.classList.remove('pulse-hint');
              void /** @type {HTMLElement} */ (pEl).offsetWidth;
              pEl.classList.add('pulse-hint');
            }
            this._playStampSound(180, 140, 0.045);
            return;
          }
          this.advance(false);
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (this.revealedIdx > 0) this.jumpToPanel(this.revealedIdx - 1);
          else if (this.archiveOpts?.onPrevSpread) this.archiveOpts.onPrevSpread();
        } else if (e.code === 'ArrowRight') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (promptKey) {
            const pEl = this.panelEls[this.revealedIdx]?.querySelector('.comic-interactive-prompt');
            if (pEl) {
              pEl.classList.remove('pulse-hint');
              void /** @type {HTMLElement} */ (pEl).offsetWidth;
              pEl.classList.add('pulse-hint');
            }
            this._playStampSound(180, 140, 0.045);
            return;
          }
          this.advance();
        } else if (e.code === 'KeyV') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.toggleFocusZoom();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (this.archiveOpts?.onExitArchive) this.exitArchive();
          else this.finish(true);
        }
      },
      true
    );
  }

  /**
   * Open a multi-panel living HD pixel-art comic spread.
   * @param {import('./comic-data.js').ComicSpreadSpec} spread
   * @param {any} game
   * @param {() => void} onFinish
   * @param {{ ctaLabel?: string, badgeLabel?: string, onPrevSpread?: (() => void) | null, onExitArchive?: (() => void) | null } | null} [archiveOpts=null]
   */
  open(spread, game, onFinish, archiveOpts = null) {
    this.layers.ensureSpreadLoaded(spread);
    this.spread = spread;
    this._game = game;
    this._onFinish = onFinish;
    this.archiveOpts = archiveOpts;
    this.revealedIdx = 0;
    this.maxRevealedIdx = 0;
    this.animT = 0;
    this._siblingAcc = 0;
    this._siblingCursor = 0;
    this._closing = false;
    this.focusZoom = false;
    this._panelTimers = spread.panels.map(() => 0);
    this._frozenWorldFrames = spread.panels.map(() => null);
    this.isOpen = true;

    this.el.className = `comic-overlay era-${spread.era}`;
    this._renderDom(spread);
    this._syncRevealUi();
    this._syncCanvasAspects();
    this._triggerPanelTremor(0);
    this._renderAllVisible(game);
    this._playStampSound(220, 96, 0.085);
    this._playPanelRevealAudio(0);
  }

  /**
   * Match each `.comic-panel-canvas` internal buffer aspect ratio to its live DOM panel cell (`0%` `object-fit: cover` clipping!).
   */
  _syncCanvasAspects() {
    if (!this.spread) return;
    const isTriptych = this.spread.layout === 'triptych';
    const isFinale = this.spread.layout === 'finale';
    for (let i = 0; i < this.canvases.length; i++) {
      const cv = this.canvases[i];
      const el = this.panelEls[i];
      if (!cv || !el) continue;
      const rw = el.clientWidth;
      const rh = el.clientHeight;
      const fallbackAsp = isFinale && i === 3 && !this.focusZoom ? 3.45 : isTriptych && i === 2 && !this.focusZoom ? 3.55 : 2.05;
      let aspect = rw > 48 && rh > 48 ? rw / rh : fallbackAsp;
      aspect = clamp(aspect, 1.1, 4.8);
      const targetH = aspect > 2.75 ? 360 : 440;
      const targetW = clamp(Math.round(targetH * aspect), 440, 1400);
      const finalH = clamp(Math.round(targetW / aspect), 268, 540);
      if (cv.width !== targetW || cv.height !== finalH) {
        cv.width = targetW;
        cv.height = finalH;
      }
    }
  }

  /** @param {any} game */
  _renderAllVisible(game) {
    if (!this.spread) return;
    for (let i = 0; i < this.spread.panels.length; i++) {
      this._renderPanelFrame(game, i, i === this.revealedIdx);
    }
  }

  /** @param {import('./comic-data.js').ComicSpreadSpec} spread */
  _renderDom(spread) {
    const ledgerHtml = spread.ledger
      .map(
        (item, li) =>
          `<span class="comic-ledger-chip${item.warn ? ' warn' : ''}" style="--chip-i:${li}">${item.label}: <b>${item.value}</b></span>`
      )
      .join('');

    const panelsHtml = spread.panels
      .map((p, idx) => {
        const capHtml = p.caption ? `<div class="comic-caption">${p.caption}</div>` : '';
        const bMode = classifyBalloonMode(p);
        const speakerBadgeIcon = bMode.includes('balloon-comms')
          ? `<span class="comms-eq" aria-hidden="true"><i></i><i></i><i></i></span>`
          : bMode === 'balloon-ai'
            ? `<span class="ai-led" aria-hidden="true"></span>`
            : '';
        const speechHtml = p.speech
          ? `<div class="comic-balloon ${bMode}${p.speechAlign === 'right' ? ' pos-right' : ''}${p.speaker ? ' has-speaker' : ''}">
               ${p.speaker ? `<span class="comic-balloon-speaker">${speakerBadgeIcon}${p.speaker}</span>` : ''}
               <span class="comic-balloon-copy">&ldquo;${p.speech}&rdquo;</span>
             </div>`
          : '';
        const telHtml = p.telemetry
          ? `<div class="comic-telemetry${p.telemetryAlert ? ' alert' : ''}">${p.telemetry}</div>`
          : '';
        const sfxTheme = p.sfx ? classifySfxTheme(p.sfx) : '';
        const sfxPosCls = p.sfxPos ? ` sfx-pos-${p.sfxPos}` : '';
        const sfxHtml = p.sfx ? `<div class="comic-sfx ${sfxTheme}${sfxPosCls}">${p.sfx}</div>` : '';
        const promptHtml = p.interactivePrompt
          ? `<div class="comic-interactive-prompt">
               <span class="cip-key">[${p.interactivePrompt.keyLabel}]</span>
               <span class="cip-label">${p.interactivePrompt.label}</span>
             </div>`
          : '';
        const extraCls = p.borderlessDawn ? ' borderless-dawn' : '';
        const isWideSplash = (spread.layout === 'triptych' && idx === 2) || (spread.layout === 'finale' && idx === 3);
        const initW = isWideSplash ? 1200 : 820;
        const initH = isWideSplash ? 344 : 424;

        return `
          <div class="comic-panel${extraCls}" data-panel-idx="${idx}">
            <canvas class="comic-panel-canvas" width="${initW}" height="${initH}"></canvas>
            <div class="comic-panel-halftone"></div>
            <span class="comic-panel-num">${idx + 1}</span>
            ${capHtml}
            ${sfxHtml}
            ${promptHtml}
            <div class="comic-panel-bottom">
              ${speechHtml}
              ${telHtml}
            </div>
          </div>
        `;
      })
      .join('');

    const dotsHtml = spread.panels
      .map((_, i) => `<span class="comic-dot" data-comic-dot="${i}"></span>`)
      .join('');

    const archiveBadgeHtml = this.archiveOpts?.badgeLabel
      ? `<span class="comic-archive-pill">${this.archiveOpts.badgeLabel}</span>`
      : '';
    const archiveBtnsHtml = this.archiveOpts
      ? `${this.archiveOpts.onPrevSpread ? `<button class="comic-btn" data-comic-act="prev-spread" id="comic-btn-prev-spread">&larr; Prev Spread</button>` : ''}
         <button class="comic-btn" data-comic-act="reveal-all" id="comic-btn-reveal-all">Reveal All</button>
         <button class="comic-btn" data-comic-act="exit-archive" id="comic-btn-exit-archive">Comic Archive <kbd>Esc</kbd></button>`
      : `<button class="comic-btn" data-comic-act="skip">Skip Spread <kbd>Esc</kbd></button>`;

    this.el.innerHTML = `
      <div class="comic-sheet">
        <div class="comic-masthead">
          <div class="comic-issue-badge">
            <span class="comic-corner-seal">OFF THE MENU</span>
            <span class="comic-stamp">${spread.issueLabel}</span>
            <span class="comic-issue-title">${spread.title}</span>
            ${archiveBadgeHtml}
          </div>
          <div class="comic-ledger-bar">${ledgerHtml}</div>
        </div>

        <div class="comic-grid layout-${spread.layout}">
          ${panelsHtml}
        </div>

        <div class="comic-footer">
          <div class="comic-progress-dots">
            ${dotsHtml}
            <span id="comic-step-label">PANEL 1 OF ${spread.panels.length}</span>
          </div>
          <div class="comic-actions">
            <button class="comic-btn" data-comic-act="zoom" id="comic-btn-zoom">Focus Panel <kbd>V</kbd></button>
            ${archiveBtnsHtml}
            <button class="comic-btn primary" data-comic-act="next" id="comic-btn-next">
              Next Panel <kbd>Space</kbd>
            </button>
          </div>
        </div>
      </div>
    `;

    this.panelEls = Array.from(this.el.querySelectorAll('.comic-panel'));
    this.canvases = Array.from(this.el.querySelectorAll('.comic-panel-canvas'));
  }

  /** @param {number} idx */
  _triggerPanelTremor(idx) {
    if (!this.spread) return;
    const shot = this.spread.panels[idx]?.shot;
    if (shot?.shakeOnReveal && this.panelEls[idx]) {
      const el = this.panelEls[idx];
      el.classList.remove('panel-tremor');
      void el.offsetWidth;
      el.classList.add('panel-tremor');
    }
  }

  /**
   * Composite a single panel's multi-plane HD pixel-art layers (or reuse its frozen emerald recon print for `freeze_recon`).
   * @param {any} _game
   * @param {number} idx
   * @param {boolean} isFocal
   */
  _renderPanelFrame(_game, idx, isFocal) {
    if (!this.spread) return;
    const panel = this.spread.panels[idx];
    const canvas = this.canvases[idx];
    if (!panel || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const shot = panel.shot;
    const panelAge = this._panelTimers[idx] || 0;

    const frozen = this._frozenWorldFrames[idx];
    if (shot.motionMode === 'freeze_recon' && frozen) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frozen, 0, 0, canvas.width, canvas.height);
      paintPanelMotif(ctx, canvas.width, canvas.height, shot, panelAge, isFocal);
      return;
    }

    this.layers.renderLayeredPanel(ctx, canvas.width, canvas.height, shot, panelAge, isFocal);

    // Freeze into grainy emerald-monochrome Cold-War spy-satellite recon print at chunky 192x108 (15x faster, zero hitch!)
    if (shot.motionMode === 'freeze_recon' && panelAge >= RECON_SHUTTER_TIME && this.layers.imgs.atoll_recon?.complete) {
      const lw = 192;
      const lh = Math.max(80, Math.round((canvas.height / Math.max(1, canvas.width)) * lw));
      const low = document.createElement('canvas');
      low.width = lw;
      low.height = lh;
      const lctx = low.getContext('2d');
      if (lctx) {
        lctx.drawImage(canvas, 0, 0, lw, lh);
        const img = lctx.getImageData(0, 0, lw, lh);
        const d = img.data;
        for (let pIdx = 0; pIdx < d.length; pIdx += 4) {
          const lum = d[pIdx] * 0.3 + d[pIdx + 1] * 0.59 + d[pIdx + 2] * 0.11;
          const grain = ((pIdx * 17) % 19) - 9;
          const v = clamp(lum * 1.06 + grain, 0, 255);
          d[pIdx] = Math.round(v * 0.44);
          d[pIdx + 1] = Math.round(v * 0.96);
          d[pIdx + 2] = Math.round(v * 0.68);
        }
        lctx.putImageData(img, 0, 0);
        const snap = document.createElement('canvas');
        snap.width = canvas.width;
        snap.height = canvas.height;
        const sctx = snap.getContext('2d');
        if (sctx) {
          sctx.imageSmoothingEnabled = false;
          sctx.drawImage(low, 0, 0, snap.width, snap.height);
          this._frozenWorldFrames[idx] = snap;
          ctx.drawImage(snap, 0, 0);
          this._game?.audio?.playComicShutter?.();
        }
      }
    }

    paintPanelMotif(ctx, canvas.width, canvas.height, shot, panelAge, isFocal);
  }

  _syncRevealUi() {
    if (!this.spread) return;
    const total = this.spread.panels.length;
    for (let i = 0; i < this.panelEls.length; i++) {
      const el = this.panelEls[i];
      el.classList.toggle('revealed', i <= this.maxRevealedIdx);
      el.classList.toggle('active-panel', i === this.revealedIdx);
    }
    const dots = this.el.querySelectorAll('[data-comic-dot]');
    dots.forEach((d, idx) => {
      d.classList.toggle('on', idx <= this.maxRevealedIdx);
      d.classList.toggle('current', idx === this.revealedIdx);
    });
    const stepLbl = this.el.querySelector('#comic-step-label');
    if (stepLbl) stepLbl.textContent = `PANEL ${this.revealedIdx + 1} OF ${total}`;
    const sheet = this.el.querySelector('.comic-sheet');
    if (sheet) sheet.classList.toggle('focus-zoom', Boolean(this.focusZoom));
    this.el.classList.toggle('dawn-active', Boolean(this.spread.panels[this.revealedIdx]?.borderlessDawn));
    const zoomBtn = this.el.querySelector('#comic-btn-zoom');
    if (zoomBtn) {
      zoomBtn.innerHTML = this.focusZoom
        ? `Full Spread <kbd>V</kbd>`
        : `Focus Panel <kbd>V</kbd>`;
    }
    const nextBtn = this.el.querySelector('#comic-btn-next');
    if (nextBtn) {
      const atEnd = this.revealedIdx >= total - 1;
      const prompt = this.spread.panels[this.revealedIdx]?.interactivePrompt;
      nextBtn.classList.toggle('interactive-cta', Boolean(prompt));
      if (prompt) {
        nextBtn.innerHTML = `${prompt.label} <kbd>${prompt.keyLabel}</kbd>`;
      } else {
        const endCta = this.archiveOpts?.ctaLabel || this.spread.ctaLabel;
        nextBtn.innerHTML = atEnd
          ? `${endCta} <kbd>Space</kbd>`
          : `Next Panel <kbd>Space</kbd>`;
      }
    }
  }

  /** @param {number} idx */
  jumpToPanel(idx) {
    if (!this.isOpen || !this.spread) return;
    const clamped = clamp(idx, 0, this.spread.panels.length - 1);
    this.revealedIdx = clamped;
    if (clamped > this.maxRevealedIdx) {
      this.maxRevealedIdx = clamped;
      this._panelTimers[clamped] = 0;
    }
    this._playStampSound(260, 180, 0.05);
    this._syncRevealUi();
    this._triggerPanelTremor(clamped);
    if (this._game) {
      this._renderAllVisible(this._game);
      this._playPanelRevealAudio(clamped);
    }
  }

  revealAllPanels() {
    if (!this.isOpen || !this.spread) return;
    const lastIdx = this.spread.panels.length - 1;
    this.maxRevealedIdx = lastIdx;
    this.revealedIdx = lastIdx;
    this._playStampSound(240, 420, 0.065);
    this._syncRevealUi();
    if (this._game) this._renderAllVisible(this._game);
  }

  exitArchive() {
    if (!this.isOpen || this._closing) return;
    const exitCb = this.archiveOpts?.onExitArchive || null;
    this._playStampSound(360, 240, 0.065);
    this.isOpen = false;
    this._closing = false;
    this.focusZoom = false;
    this.archiveOpts = null;
    this._onFinish = null;
    this.el.classList.remove('uncropping');
    this.el.classList.add('hidden');
    if (exitCb) exitCb();
  }

  toggleFocusZoom() {
    if (!this.isOpen || !this.spread) return;
    this.focusZoom = !this.focusZoom;
    this._playStampSound(this.focusZoom ? 240 : 320, this.focusZoom ? 360 : 210, 0.055);
    this._syncRevealUi();
    this._syncCanvasAspects();
    if (this._game) this._renderAllVisible(this._game);
  }

  /** @param {number} idx */
  _playPanelRevealAudio(idx) {
    if (!this._game || !this.spread) return;
    const p = this.spread.panels[idx];
    if (!p) return;
    const a = this._game.audio;
    if (!a) return;
    if (p.shot.collarZap) a.playTeslaArc?.(0.75);
    if (p.shot.beamClashFx) a.playBeamIgnition?.('sandwich_tortoise');
    if (p.shot.playerPose === 'roar') a.playRoar?.('sandwich_tortoise', 0.85);
    if (p.shot.rivalLayout?.pose === 'roar') {
      const sp = p.shot.rivalLayout.sprite;
      const rid = sp === 'yeti' ? 'yogurt_yeti' : sp === 'mantis' ? 'melon_mint_mantis' : sp === 'hydra' ? 'boba_basilisk' : '';
      if (rid) a.playRoar?.(rid, 0.82);
    }
    if (p.shot.rival2Layout?.pose === 'roar') {
      const sp2 = p.shot.rival2Layout.sprite;
      const rid2 = sp2 === 'yeti' ? 'yogurt_yeti' : sp2 === 'mantis' ? 'melon_mint_mantis' : sp2 === 'hydra' ? 'boba_basilisk' : '';
      if (rid2) a.playRoar?.(rid2, 0.72);
    }
    if (p.shot.motionMode === 'tabs_cursor' || /t\.a\.b\.s/i.test(p.speaker || '')) {
      a.playTabsVoice?.(Boolean(p.telemetryAlert));
    } else if (/sato/i.test(p.speaker || '')) {
      a.playSatoComms?.(/cough|spore-fever/i.test(p.speech || ''));
    } else if (/vance/i.test(p.speaker || '')) {
      a.playVanceChime?.(this.spread.era !== 'propaganda');
    }
    if (p.shot.fgKey === 'fg_train' || /CHUG-HISS/i.test(p.sfx || '')) {
      a.playRailHorn?.();
    }
    if (p.shot.storyProp === 'distress_wave' || p.shot.storyProp === 'jammed_wave') {
      a.playDistressSirenSnap?.(p.shot.storyProp === 'jammed_wave');
    }
    if (p.shot.motionMode === 'terminal_still' && p.shot.bgKey === 'ark_dead_control') {
      a.playFlatline?.();
    }
    if (p.borderlessDawn) {
      a.playDawnSwell?.();
      a.playPipVocal?.('cheer');
    } else if (p.shot.collarShatterFx) a.playPipVocal?.('cheer');
    else if (p.shot.collarZap || p.shot.hostageInset || (this.spread.id === 'issue_4_outro' && p.shot.cubLayout)) {
      a.playPipVocal?.('whimper');
    } else if (/chirp/i.test(p.sfx || '')) a.playPipVocal?.('chirp');
    else if (p.shot.cubLayout) a.playPipVocal?.('yip');
    if (p.sfx) a.playComicSfxStinger?.(classifySfxTheme(p.sfx));
  }

  /** @param {boolean} [fromInteractive=false] */
  advance(fromInteractive = false) {
    if (!this.isOpen || this._closing || !this.spread) return;
    const prevPanel = this.spread.panels[this.revealedIdx];
    if ((fromInteractive || prevPanel?.interactivePrompt) && this.panelEls[this.revealedIdx]) {
      this.panelEls[this.revealedIdx].classList.add('shattered');
      if (this._game) {
        if (prevPanel?.interactivePrompt?.keyCode === 'KeyT' && this._game.audio?.playCollarShatter) {
          this._game.audio.playCollarShatter();
        } else {
          this._game.audio.playCollapse(0.95);
        }
        const nextShot = this.spread.panels[this.revealedIdx + 1]?.shot;
        if (nextShot?.playerPose !== 'roar' && nextShot?.motionMode !== 'terminal_still') {
          this._game.audio.playRoar('sandwich_tortoise', 1.08);
        }
      }
    }
    if (this.revealedIdx < this.spread.panels.length - 1) {
      this.revealedIdx++;
      if (this.revealedIdx > this.maxRevealedIdx) {
        this.maxRevealedIdx = this.revealedIdx;
        this._panelTimers[this.revealedIdx] = 0;
      }
      this._syncRevealUi();
      this._triggerPanelTremor(this.revealedIdx);
      this._game?.audio?.playComicPageTurn?.();
      if (this._game) {
        this._renderPanelFrame(this._game, this.revealedIdx, true);
        this._playPanelRevealAudio(this.revealedIdx);
      }
    } else {
      this.finish(false);
    }
  }

  /** @param {boolean} [immediate=false] */
  finish(immediate = false) {
    if (!this.isOpen || this._closing) return;
    this._playStampSound(360, 520, 0.08);
    const finalize = () => {
      this.isOpen = false;
      this._closing = false;
      this.focusZoom = false;
      this.archiveOpts = null;
      this.el.classList.remove('uncropping');
      this.el.classList.add('hidden');
      const cb = this._onFinish;
      this._onFinish = null;
      if (cb) cb();
    };

    if (!immediate && !this.archiveOpts && this.spread?.uncropToGameplay) {
      this._closing = true;
      this.el.classList.add('uncropping');
      setTimeout(finalize, 200);
    } else {
      finalize();
    }
  }

  /**
   * Render the active focal panel at 60 Hz and time-slice revealed sibling ambient loops at ~15 Hz.
   * @param {number} dt
   * @param {any} game
   */
  update(dt, game) {
    if (!this.isOpen || this._closing || !this.spread) return;
    const stepDt = Math.min(0.05, Math.max(0.001, dt));
    const curPanel = this.spread.panels[this.revealedIdx];
    const isSilentStill = curPanel?.shot?.motionMode === 'terminal_still' || curPanel?.shot?.motionMode === 'tabs_cursor';
    const era = curPanel?.borderlessDawn ? 'dawn' : this.spread.era;
    const panelArena = (curPanel?.shot?.bgKey && BG_TO_ARENA_AMBIENCE[curPanel.shot.bgKey]) || game.city?.arenaId || 'downtown_bayfront';
    game?.audio?.updateScore?.(stepDt, {
      arenaId: panelArena,
      era,
      intensity: 0.2,
      calm: true,
      silent: isSilentStill,
    });
    const prevT = this._panelTimers[this.revealedIdx] || 0;
    this.animT += stepDt;

    for (let i = 0; i <= this.maxRevealedIdx; i++) {
      this._panelTimers[i] = (this._panelTimers[i] || 0) + stepDt;
    }
    if (curPanel?.shot?.motionMode === 'tabs_cursor') {
      const curT = this._panelTimers[this.revealedIdx] || 0;
      if (curT < 3.4 && Math.floor(curT * 11) > Math.floor(prevT * 11)) {
        game?.audio?.playCrtKey?.();
      }
    }

    this._renderPanelFrame(game, this.revealedIdx, true);

    if (this.maxRevealedIdx > 0) {
      this._siblingAcc += stepDt;
      // Smooth 30 FPS ambient playback across ALL revealed sibling panels (eliminates 5-FPS GIF stuttering!)
      if (this._siblingAcc >= 0.032) {
        this._siblingAcc = 0;
        for (let sibIdx = 0; sibIdx <= this.maxRevealedIdx; sibIdx++) {
          if (sibIdx === this.revealedIdx) continue;
          const sibShot = this.spread.panels[sibIdx]?.shot;
          if (sibShot?.motionMode === 'freeze_recon' && this._frozenWorldFrames[sibIdx]) continue;
          this._renderPanelFrame(game, sibIdx, false);
        }
      }
    }
  }
}
