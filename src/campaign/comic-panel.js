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
        if (this.isOpen && this._game) this._renderAllVisible(this._game);
      });
    this.isOpen = false;
    this._closing = false;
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
    /** @type {AudioContext | null} */
    this._audioCtx = null;

    this.el = document.createElement('div');
    this.el.className = 'comic-overlay hidden';
    this.el.id = 'comic-overlay';
    this.parent.appendChild(this.el);

    /** @type {HTMLElement[]} */
    this.panelEls = [];
    /** @type {HTMLCanvasElement[]} */
    this.canvases = [];

    this._bindEvents();
  }

  /**
   * @param {number} f0
   * @param {number} f1
   * @param {number} [dur=0.07]
   */
  _playStampSound(f0, f1, dur = 0.07) {
    if (this.opts.isMuted() || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (!AC) return;
      if (!this._audioCtx) this._audioCtx = new AC();
      const ctx = this._audioCtx;
      if (ctx.state === 'suspended') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      /* ignore autoplay */
    }
  }

  _bindEvents() {
    this.el.addEventListener('click', (e) => {
      if (!this.isOpen || this._closing || !this.spread) return;
      const target = /** @type {HTMLElement} */ (e.target);
      const actBtn = /** @type {HTMLElement | null} */ (target.closest('[data-comic-act]'));
      if (actBtn) {
        const act = actBtn.dataset.comicAct;
        if (act === 'skip') this.finish(true);
        else if (act === 'next') this.advance();
        return;
      }
      if (target.closest('.comic-panel')) {
        this.advance();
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
          this.advance(Boolean(promptKey));
        } else if (e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.finish(true);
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
   */
  open(spread, game, onFinish) {
    this.layers.ensureSpreadLoaded(spread);
    this.spread = spread;
    this._game = game;
    this._onFinish = onFinish;
    this.revealedIdx = 0;
    this.animT = 0;
    this._siblingAcc = 0;
    this._siblingCursor = 0;
    this._closing = false;
    this._panelTimers = spread.panels.map(() => 0);
    this._frozenWorldFrames = spread.panels.map(() => null);
    this.isOpen = true;

    this.el.className = `comic-overlay era-${spread.era}`;
    this._renderDom(spread);
    this._triggerPanelTremor(0);
    this._renderAllVisible(game);
    this._syncRevealUi();
    this._playStampSound(220, 96, 0.085);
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
        (item) =>
          `<span class="comic-ledger-chip${item.warn ? ' warn' : ''}">${item.label}: <b>${item.value}</b></span>`
      )
      .join('');

    const panelsHtml = spread.panels
      .map((p, idx) => {
        const capHtml = p.caption ? `<div class="comic-caption">${p.caption}</div>` : '';
        const speechHtml = p.speech
          ? `<div class="comic-balloon${p.speechAlign === 'right' ? ' pos-right' : ''}">
               ${p.speaker ? `<span class="comic-balloon-speaker">${p.speaker}</span>` : ''}
               <span>&ldquo;${p.speech}&rdquo;</span>
             </div>`
          : '';
        const telHtml = p.telemetry
          ? `<div class="comic-telemetry${p.telemetryAlert ? ' alert' : ''}">${p.telemetry}</div>`
          : '';
        const sfxHtml = p.sfx ? `<div class="comic-sfx">${p.sfx}</div>` : '';
        const promptHtml = p.interactivePrompt
          ? `<div class="comic-interactive-prompt">
               <span class="cip-key">[${p.interactivePrompt.keyLabel}]</span>
               <span class="cip-label">${p.interactivePrompt.label}</span>
             </div>`
          : '';
        const extraCls = p.borderlessDawn ? ' borderless-dawn' : '';

        return `
          <div class="comic-panel${extraCls}" data-panel-idx="${idx}">
            <canvas class="comic-panel-canvas" width="560" height="330"></canvas>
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

    this.el.innerHTML = `
      <div class="comic-sheet">
        <div class="comic-masthead">
          <div class="comic-issue-badge">
            <span class="comic-stamp">${spread.issueLabel}</span>
            <span class="comic-issue-title">${spread.title}</span>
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
            <button class="comic-btn" data-comic-act="skip">Skip Spread <kbd>Esc</kbd></button>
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
      ctx.drawImage(frozen, 0, 0);
      paintPanelMotif(ctx, canvas.width, canvas.height, shot, panelAge, isFocal);
      return;
    }

    this.layers.renderLayeredPanel(ctx, canvas.width, canvas.height, shot, panelAge, isFocal);

    // Freeze into grainy emerald-monochrome Cold-War spy-satellite recon print once shutter time (`0.55s`) is reached!
    if (shot.motionMode === 'freeze_recon' && panelAge >= RECON_SHUTTER_TIME && this.layers.imgs.atoll_recon?.complete) {
      const snap = document.createElement('canvas');
      snap.width = canvas.width;
      snap.height = canvas.height;
      const sctx = snap.getContext('2d');
      if (sctx) {
        sctx.drawImage(canvas, 0, 0);
        const img = sctx.getImageData(0, 0, snap.width, snap.height);
        const d = img.data;
        for (let pIdx = 0; pIdx < d.length; pIdx += 4) {
          const lum = d[pIdx] * 0.3 + d[pIdx + 1] * 0.59 + d[pIdx + 2] * 0.11;
          const grain = ((pIdx * 17) % 19) - 9;
          const v = clamp(lum * 1.06 + grain, 0, 255);
          d[pIdx] = Math.round(v * 0.44);
          d[pIdx + 1] = Math.round(v * 0.96);
          d[pIdx + 2] = Math.round(v * 0.68);
        }
        sctx.putImageData(img, 0, 0);
        this._frozenWorldFrames[idx] = snap;
        ctx.drawImage(snap, 0, 0);
      }
    }

    paintPanelMotif(ctx, canvas.width, canvas.height, shot, panelAge, isFocal);
  }

  _syncRevealUi() {
    if (!this.spread) return;
    const total = this.spread.panels.length;
    for (let i = 0; i < this.panelEls.length; i++) {
      const el = this.panelEls[i];
      el.classList.toggle('revealed', i <= this.revealedIdx);
      el.classList.toggle('active-panel', i === this.revealedIdx);
    }
    const dots = this.el.querySelectorAll('[data-comic-dot]');
    dots.forEach((d, idx) => d.classList.toggle('on', idx <= this.revealedIdx));
    const stepLbl = this.el.querySelector('#comic-step-label');
    if (stepLbl) stepLbl.textContent = `PANEL ${this.revealedIdx + 1} OF ${total}`;
    const nextBtn = this.el.querySelector('#comic-btn-next');
    if (nextBtn) {
      const atEnd = this.revealedIdx >= total - 1;
      const prompt = this.spread.panels[this.revealedIdx]?.interactivePrompt;
      nextBtn.classList.toggle('interactive-cta', Boolean(prompt));
      if (prompt) {
        nextBtn.innerHTML = `${prompt.label} <kbd>${prompt.keyLabel}</kbd>`;
      } else {
        nextBtn.innerHTML = atEnd
          ? `${this.spread.ctaLabel} <kbd>Space</kbd>`
          : `Next Panel <kbd>Space</kbd>`;
      }
    }
  }

  /** @param {boolean} [fromInteractive=false] */
  advance(fromInteractive = false) {
    if (!this.isOpen || this._closing || !this.spread) return;
    const prevPanel = this.spread.panels[this.revealedIdx];
    if ((fromInteractive || prevPanel?.interactivePrompt) && this.panelEls[this.revealedIdx]) {
      this.panelEls[this.revealedIdx].classList.add('shattered');
      if (this._game) {
        this._game.audio.playCollapse(0.95);
        this._game.audio.playRoar('sandwich_tortoise', 1.1);
      }
    }
    if (this.revealedIdx < this.spread.panels.length - 1) {
      this.revealedIdx++;
      this._panelTimers[this.revealedIdx] = 0;
      this._syncRevealUi();
      this._triggerPanelTremor(this.revealedIdx);
      this._playStampSound(280, 130, 0.065);
      if (this._game) {
        this._renderPanelFrame(this._game, this.revealedIdx, true);
        const activeSpec = this.spread.panels[this.revealedIdx];
        if (activeSpec?.shot.playerPose === 'roar') {
          this._game.audio.playRoar(this._game.player.spec.id, 0.85);
        }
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
      this.el.classList.remove('uncropping');
      this.el.classList.add('hidden');
      const cb = this._onFinish;
      this._onFinish = null;
      if (cb) cb();
    };

    if (!immediate && this.spread?.uncropToGameplay) {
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
    this.animT += stepDt;

    for (let i = 0; i <= this.revealedIdx; i++) {
      this._panelTimers[i] = (this._panelTimers[i] || 0) + stepDt;
    }

    this._renderPanelFrame(game, this.revealedIdx, true);

    if (this.revealedIdx > 0) {
      this._siblingAcc += stepDt;
      if (this._siblingAcc >= 0.065) {
        this._siblingAcc = 0;
        const sibIdx = this._siblingCursor % this.revealedIdx;
        this._siblingCursor++;
        this._renderPanelFrame(game, sibIdx, false);
      }
    }
  }
}
