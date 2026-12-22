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
import { BG_TO_ARENA_AMBIENCE, ComicLayerCompositor, RECON_SHUTTER_TIME, captureFrozenReconSnap, classifyBalloonMode } from './comic-layers.js';
import { ComicCutInHud, paintPanelMotif } from './comic-motifs.js';
import { cancelNarrativeAudioTimers, classifySfxTheme, playComicPanelRevealAudio } from '../core/narrative-audio.js';

export { ComicCutInHud, ComicLayerCompositor };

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
    this.autoRead = false;
    this.focusZoom = false;
    this._autoTimer = 0;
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
        else if (act === 'auto') this.toggleAutoRead();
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
        if (pIdx >= 0 && pIdx <= this.maxRevealedIdx && pIdx !== this.revealedIdx) {
          this.jumpToPanel(pIdx);
        } else if (!this._isPromptPending()) {
          this.advance();
        } else {
          this._pulsePrompt(panelEl);
          this._playStampSound(180, 140, 0.045);
        }
      }
    });

    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.isOpen || this._closing || e.repeat || !this.spread) return;
        const activePanel = this.spread.panels[this.revealedIdx];
        const promptKey = this._isPromptPending() ? activePanel?.interactivePrompt?.keyCode : undefined;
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
            this._pulsePrompt(this.panelEls[this.revealedIdx]);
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
            this._pulsePrompt(this.panelEls[this.revealedIdx]);
            this._playStampSound(180, 140, 0.045);
            return;
          }
          this.advance();
        } else if (e.code === 'KeyV') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.toggleFocusZoom();
        } else if (e.code === 'KeyA') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.toggleAutoRead();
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
    this._autoTimer = 0;
    this._gpPrev = null;
    this._panelTimers = spread.panels.map(() => 0);
    this._shutterPlayed = spread.panels.map(() => false);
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
      if (this.focusZoom && el.clientWidth === 0) continue;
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
        if (this._frozenWorldFrames) this._frozenWorldFrames[i] = null;
      }
    }
  }

  /** @param {HTMLElement | null | undefined} panelEl */
  _pulsePrompt(panelEl) {
    const pEl = /** @type {HTMLElement | null | undefined} */ (panelEl?.querySelector('.comic-interactive-prompt'));
    if (!pEl) return;
    pEl.classList.remove('pulse-hint');
    void pEl.offsetWidth;
    pEl.classList.add('pulse-hint');
    pEl.addEventListener('animationend', () => pEl.classList.remove('pulse-hint'), { once: true });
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
        const isRev = Boolean(p.reply && p.speechAlign === 'right' && p.reply.align !== 'right');
        const speechHtml = p.speech
          ? `<div class="comic-balloon ${bMode}${p.speechAlign === 'right' && (!p.reply || isRev) ? ' pos-right' : ''}${p.speaker ? ' has-speaker' : ''}">
               ${p.speaker ? `<span class="comic-balloon-speaker">${speakerBadgeIcon}${p.speaker}</span>` : ''}
               <span class="comic-balloon-copy">&ldquo;${p.speech}&rdquo;</span>
             </div>`
          : '';
        const rSpk = p.reply?.speaker || '';
        const rAlign = isRev || p.reply?.align === 'left' ? '' : ' pos-right';
        const rMode = classifyBalloonMode(/** @type {any} */ ({ speaker: rSpk, shot: p.shot }));
        const rIcon = rMode.includes('balloon-comms')
          ? `<span class="comms-eq" aria-hidden="true"><i></i><i></i><i></i></span>`
          : rMode === 'balloon-ai'
            ? `<span class="ai-led" aria-hidden="true"></span>`
            : '';
        const replyHtml = p.reply
          ? `<div class="comic-balloon comic-reply-balloon ${rMode}${rAlign} has-speaker">
               <span class="comic-balloon-speaker">${rIcon}${rSpk}</span>
               <span class="comic-balloon-copy">&ldquo;${p.reply.speech}&rdquo;</span>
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
              ${speechHtml && replyHtml ? `<div class="comic-dialogue-row${isRev ? ' dir-reverse' : ''}">${speechHtml}${replyHtml}</div>` : `${speechHtml}${replyHtml}`}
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
            <button class="comic-btn" data-comic-act="auto" id="comic-btn-auto">Auto-Read <kbd>A</kbd></button>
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

    if (shot.motionMode === 'freeze_recon' && panelAge >= RECON_SHUTTER_TIME && this.layers.imgs.atoll_recon?.complete) {
      const snap = captureFrozenReconSnap(canvas);
      if (snap) {
        this._frozenWorldFrames[idx] = snap;
        ctx.drawImage(snap, 0, 0);
        if (isFocal) this._game?.audio?.playComicShutter?.();
      }
    }

    paintPanelMotif(ctx, canvas.width, canvas.height, shot, panelAge, isFocal);
  }

  /** @param {number} [idx=this.revealedIdx] */
  _isPromptPending(idx = this.revealedIdx) {
    return Boolean(this.spread?.panels[idx]?.interactivePrompt && !this.panelEls[idx]?.classList.contains('shattered'));
  }

  _syncRevealUi() {
    if (!this.spread) return;
    const total = this.spread.panels.length;
    for (let i = 0; i < this.panelEls.length; i++) {
      const el = this.panelEls[i];
      el.classList.toggle('revealed', i <= this.maxRevealedIdx);
      el.classList.toggle('active-panel', i === this.revealedIdx);
      el.classList.toggle('awaiting-prompt', i === this.revealedIdx && this._isPromptPending(i));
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
    const chips = this.el.querySelectorAll('.comic-ledger-chip');
    const merged = this.spread.ledger.map((it) => ({ ...it }));
    for (let i = 0; i <= this.revealedIdx; i++) {
      for (const ov of this.spread.panels[i]?.ledgerOverrides || []) {
        const slot = merged.find((m) => m.label === ov.label);
        if (slot) {
          slot.value = ov.value;
          if (ov.warn !== undefined) slot.warn = ov.warn;
        }
      }
    }
    chips.forEach((chip, ci) => {
      const m = merged[ci];
      if (!m) return;
      const bEl = chip.querySelector('b');
      const changed = bEl && bEl.textContent !== m.value;
      if (bEl && changed) bEl.textContent = m.value;
      chip.classList.toggle('warn', Boolean(m.warn));
      if (changed) {
        chip.classList.remove('ledger-flip');
        void /** @type {HTMLElement} */ (chip).offsetWidth;
        chip.classList.add('ledger-flip');
      }
    });
    const autoBtn = this.el.querySelector('#comic-btn-auto');
    if (autoBtn) autoBtn.classList.toggle('active', Boolean(this.autoRead));
    const zoomBtn = this.el.querySelector('#comic-btn-zoom');
    if (zoomBtn) {
      zoomBtn.innerHTML = this.focusZoom
        ? `Full Spread <kbd>V</kbd>`
        : `Focus Panel <kbd>V</kbd>`;
    }
    const nextBtn = this.el.querySelector('#comic-btn-next');
    if (nextBtn) {
      const atEnd = this.revealedIdx >= total - 1;
      const prompt = this._isPromptPending() ? this.spread.panels[this.revealedIdx]?.interactivePrompt : null;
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
    cancelNarrativeAudioTimers();
    this._autoTimer = 0;
    const clamped = clamp(idx, 0, this.spread.panels.length - 1);
    this.revealedIdx = clamped;
    if (clamped > this.maxRevealedIdx) {
      this.maxRevealedIdx = clamped;
      this._panelTimers[clamped] = 0;
    }
    this._playStampSound(260, 180, 0.05);
    this._syncRevealUi();
    if (this.focusZoom) this._syncCanvasAspects();
    this._triggerPanelTremor(clamped);
    if (this._game) {
      this._renderAllVisible(this._game);
      this._playPanelRevealAudio(clamped);
    }
  }

  revealAllPanels() {
    if (!this.isOpen || !this.spread) return;
    cancelNarrativeAudioTimers();
    const lastIdx = this.spread.panels.length - 1;
    this.maxRevealedIdx = lastIdx;
    this.revealedIdx = lastIdx;
    for (let i = 0; i < this.spread.panels.length; i++) {
      const mMode = this.spread.panels[i]?.shot?.motionMode;
      if (mMode === 'tabs_cursor') {
        this._panelTimers[i] = Math.max(this._panelTimers[i] || 0, 9.0);
      } else if (mMode === 'freeze_recon') {
        this._panelTimers[i] = Math.max(this._panelTimers[i] || 0, RECON_SHUTTER_TIME + 0.1);
      }
      const prompt = this.spread.panels[i]?.interactivePrompt;
      const el = this.panelEls[i];
      if (prompt && el) {
        el.classList.add('shattered');
        if (prompt.keyCode === 'KeyF') el.classList.add('shattered-bulkhead');
      }
    }
    this.focusZoom = false;
    this.autoRead = false;
    this._autoTimer = 0;
    this._playStampSound(240, 420, 0.065);
    this._syncRevealUi();
    this._syncCanvasAspects();
    if (this._game) this._renderAllVisible(this._game);
  }

  exitArchive() {
    if (!this.isOpen || this._closing) return;
    cancelNarrativeAudioTimers();
    const exitCb = this.archiveOpts?.onExitArchive || null;
    this._playStampSound(360, 240, 0.065);
    this.isOpen = false;
    this._closing = false;
    this.autoRead = false;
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

  toggleAutoRead() {
    if (!this.isOpen) return;
    this.autoRead = !this.autoRead;
    this._autoTimer = 0;
    this._playStampSound(this.autoRead ? 440 : 280, this.autoRead ? 660 : 200, 0.05);
    this._syncRevealUi();
  }

  /** @param {number} idx @param {boolean} [fromInteractive=false] */
  _playPanelRevealAudio(idx, fromInteractive = false) {
    if (!this._game || !this.spread) return;
    playComicPanelRevealAudio(this._game.audio, this.spread, this.spread.panels[idx], fromInteractive);
  }

  /** @param {boolean} [fromInteractive=false] */
  advance(fromInteractive = false) {
    if (!this.isOpen || this._closing || !this.spread) return;
    cancelNarrativeAudioTimers();
    this._autoTimer = 0;
    const prevPanel = this.spread.panels[this.revealedIdx];
    if (prevPanel?.shot?.motionMode === 'tabs_cursor') {
      this._panelTimers[this.revealedIdx] = Math.max(this._panelTimers[this.revealedIdx] || 0, 9.0);
      if (this._game) this._renderPanelFrame(this._game, this.revealedIdx, false);
    }
    const isInteractive = this._isPromptPending() && Boolean(fromInteractive || prevPanel?.interactivePrompt);
    if (isInteractive && this.panelEls[this.revealedIdx]) {
      const pEl = this.panelEls[this.revealedIdx];
      pEl.classList.add('shattered');
      if (prevPanel?.interactivePrompt?.keyCode === 'KeyF') pEl.classList.add('shattered-bulkhead');
      const sheetEl = this.el.querySelector('.comic-sheet');
      if (sheetEl) {
        sheetEl.classList.remove('sheet-shatter-shake');
        void /** @type {HTMLElement} */ (sheetEl).offsetWidth;
        sheetEl.classList.add('sheet-shatter-shake');
      }
      if (this._game) {
        if (prevPanel?.interactivePrompt?.keyCode === 'KeyT' && this._game.audio?.playCollarShatter) {
          this._game.audio.playCollarShatter();
        } else if (prevPanel?.interactivePrompt?.keyCode === 'KeyF') {
          this._game.audio.playStructuralGroan?.(3, null, null, 'steel');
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
      if (this.focusZoom) this._syncCanvasAspects();
      this._triggerPanelTremor(this.revealedIdx);
      if (isInteractive && this.panelEls[this.revealedIdx]) {
        const revEl = this.panelEls[this.revealedIdx];
        revEl.classList.remove('shatter-reveal-bloom');
        void revEl.offsetWidth;
        revEl.classList.add('shatter-reveal-bloom');
      }
      if (!isInteractive) this._game?.audio?.playComicPageTurn?.();
      if (this._game) {
        this._renderPanelFrame(this._game, this.revealedIdx, true);
        this._playPanelRevealAudio(this.revealedIdx, isInteractive);
      }
    } else {
      this.finish(false);
    }
  }

  /** @param {boolean} [immediate=false] */
  finish(immediate = false) {
    if (!this.isOpen || this._closing) return;
    cancelNarrativeAudioTimers();
    this._playStampSound(360, 520, 0.08);
    const finalize = () => {
      this.isOpen = false;
      this._closing = false;
      if (!this.archiveOpts) this.autoRead = false;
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
    const era = curPanel?.borderlessDawn
      ? 'dawn'
      : this.spread.id === 'issue_5_intro' && this.revealedIdx < 3
        ? 'coldwar'
        : this.spread.id === 'issue_7_epilogue' && this.revealedIdx === 0
          ? 'mutiny'
          : this.spread.era;
    const panelArena = (curPanel?.shot?.bgKey && BG_TO_ARENA_AMBIENCE[curPanel.shot.bgKey]) || game.city?.arenaId || 'downtown_bayfront';
    const panelIntensity =
      curPanel?.shot?.shakeOnReveal || curPanel?.telemetryAlert || curPanel?.interactivePrompt
        ? 0.55
        : curPanel?.borderlessDawn
          ? 0.28
          : 0.2;
    const heroSp = curPanel?.shot?.heroLayout?.sprite;
    const collarFree =
      this.spread.id === 'issue_5_intro'
        ? this.revealedIdx >= 3
        : heroSp === 'banquet_collared'
          ? false
          : Boolean(
              heroSp === 'banquet_free' ||
                curPanel?.shot?.collarShatterFx ||
                era === 'mutiny' ||
                era === 'dawn' ||
                era === 'terminal'
            );
    const comicClimax = Boolean(
      curPanel?.shot?.collarShatterFx ||
        (curPanel?.interactivePrompt && !this.panelEls[this.revealedIdx]?.classList?.contains('shattered'))
    );
    game?.audio?.updateScore?.(stepDt, {
      arenaId: panelArena,
      era,
      intensity: panelIntensity,
      calm: true,
      collarSevered: collarFree,
      comicClimax,
      silent: isSilentStill,
    });
    const gp = navigator.getGamepads?.()[0];
    if (gp) {
      const btn = (/** @type {number} */ idx) => Boolean(gp.buttons?.[idx]?.pressed);
      const prevGp = /** @type {any} */ (this)._gpPrev || { a: btn(0), b: btn(1), y: btn(3), lb: btn(4), rb: btn(5), l: btn(14), r: btn(15), st: btn(9) };
      const curGp = { a: btn(0), b: btn(1), y: btn(3), lb: btn(4), rb: btn(5), l: btn(14), r: btn(15), st: btn(9) };
      /** @type {any} */ (this)._gpPrev = curGp;
      const blocked = this._isPromptPending();
      if ((curGp.a && !prevGp.a) || (curGp.rb && !prevGp.rb) || (curGp.r && !prevGp.r)) {
        if (blocked && curGp.a && !prevGp.a) this.advance(true);
        else if (!blocked) this.advance(false);
      } else if ((curGp.lb && !prevGp.lb) || (curGp.l && !prevGp.l)) {
        if (this.revealedIdx > 0) this.jumpToPanel(this.revealedIdx - 1);
        else if (this.archiveOpts?.onPrevSpread) this.archiveOpts.onPrevSpread();
      } else if (curGp.y && !prevGp.y) {
        this.toggleFocusZoom();
      } else if ((curGp.b && !prevGp.b) || (curGp.st && !prevGp.st)) {
        if (this.archiveOpts?.onExitArchive) this.exitArchive();
        else this.finish(true);
      }
    }
    const blockedPrompt = this._isPromptPending();
    let autoFrac = 0;
    const canArchiveChain = Boolean(this.archiveOpts?.ctaLabel?.startsWith('Next:'));
    if (this.autoRead && !blockedPrompt && (this.revealedIdx < this.spread.panels.length - 1 || canArchiveChain)) {
      this._autoTimer += stepDt;
      const totalChars =
        (curPanel?.speech?.length || 0) +
        (curPanel?.reply?.speech?.length || 0) +
        (curPanel?.telemetry?.length || 0) +
        (curPanel?.caption?.length || 0);
      let waitSec = clamp(3.0 + totalChars * 0.032, 4.4, 9.5) + (this.revealedIdx >= this.spread.panels.length - 1 ? 1.5 : 0);
      if (curPanel?.shot?.motionMode === 'tabs_cursor') {
        const tLines = curPanel.shot.tabsLines || [
          '> T.A.B.S. v1.0 // ARK LOCKDOWN SEALED [184-YR TIMER]',
          '> HUMAN OPERATOR BIOSIGNATURES: 0 BPM',
          '> SURFACE BIOSPHERE: CULINARY FLORA STABILIZING',
          '> INITIALIZING COZY MARKET PROTOCOL... SETTING THE TABLE.',
        ];
        const tChars = tLines.reduce((acc, s) => acc + s.length, 0);
        waitSec = Math.max(waitSec, tChars / 56 + 2.5);
      }
      autoFrac = clamp(this._autoTimer / waitSec, 0, 1);
      if (this._autoTimer >= waitSec) {
        this._autoTimer = 0;
        autoFrac = 0;
        this.advance(false);
      }
    }
    const autoBtn = /** @type {HTMLElement | null} */ (this.el.querySelector('#comic-btn-auto'));
    if (autoBtn) {
      autoBtn.style.setProperty('--auto-frac', autoFrac.toFixed(3));
      autoBtn.classList.toggle('paused', this.autoRead && blockedPrompt);
    }
    const prevT = this._panelTimers[this.revealedIdx] || 0;
    this.animT += stepDt;

    for (let i = 0; i <= this.maxRevealedIdx; i++) {
      this._panelTimers[i] = (this._panelTimers[i] || 0) + stepDt;
    }
    if (curPanel?.shot?.motionMode === 'tabs_cursor') {
      const curT = this._panelTimers[this.revealedIdx] || 0;
      const lines = curPanel.shot.tabsLines || [
        '> T.A.B.S. v1.0 // ARK LOCKDOWN SEALED [184-YR TIMER]',
        '> HUMAN OPERATOR BIOSIGNATURES: 0 BPM',
        '> SURFACE BIOSPHERE: CULINARY FLORA STABILIZING',
        '> INITIALIZING COZY MARKET PROTOCOL... SETTING THE TABLE.',
      ];
      const totalChars = lines.reduce((acc, s) => acc + s.length, 0);
      const lastLen = lines[lines.length - 1]?.length || 0;
      const bodyDur = Math.max(0, totalChars - lastLen) / 56;
      const endDur = lastLen / 56;
      const totalDur = bodyDur + 0.7 + endDur;
      if (curT <= bodyDur && Math.floor(curT * 11) > Math.floor(prevT * 11)) {
        game?.audio?.playCrtKey?.();
      } else if (curT >= bodyDur + 0.7 && curT < totalDur && Math.floor(curT * 6.5) > Math.floor(prevT * 6.5)) {
        game?.audio?.playCrtKey?.();
      } else if (prevT < totalDur && curT >= totalDur) {
        game?.audio?.playTabsVoice?.(false);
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
          this._renderPanelFrame(game, sibIdx, false);
        }
      }
    }
  }
}
