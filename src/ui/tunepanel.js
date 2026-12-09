// @ts-check
/**
 * Live Backquote (`) Feel-Tuning Panel (`src/ui/tunepanel.js`).
 * Mirrors Harvest Protocol's instant live feel slider workflow for dialing in heavy Kaiju Souls weight.
 */
import { TUNE, TUNE_META, resetTune, saveTune } from '../core/tune.js';

export class TunePanel {
  /** @param {HTMLElement} root */
  constructor(root) {
    this.root = root;
    this.el = document.createElement('div');
    this.el.className = 'tune-panel';
    root.appendChild(this.el);
    this.isOpen = false;
    this._fpsFrames = 0;
    this._fpsAcc = 0;
    /** @type {HTMLElement | null} */
    this.elFps = null;
    this._render();
  }

  /** Update live FPS & frame-time readout when panel is open. @param {number} dt */
  tickFps(dt) {
    if (!this.isOpen || !this.elFps) return;
    if (!this.el.isConnected) this.root.appendChild(this.el);
    this._fpsFrames++;
    this._fpsAcc += dt;
    if (this._fpsAcc >= 0.4) {
      const fps = Math.round(this._fpsFrames / this._fpsAcc);
      const ms = ((this._fpsAcc / this._fpsFrames) * 1000).toFixed(1);
      this.elFps.textContent = `${fps} FPS (${ms} ms)`;
      this._fpsFrames = 0;
      this._fpsAcc = 0;
    }
  }

  toggle() {
    if (!this.el.isConnected) this.root.appendChild(this.el);
    this.isOpen = !this.isOpen;
    this.el.classList.toggle('open', this.isOpen);
  }

  _render() {
    const keys = /** @type {Array<keyof typeof TUNE_META>} */ (Object.keys(TUNE_META));
    let rowsHtml = '';
    for (const key of keys) {
      const [min, max, step, label] = TUNE_META[key];
      const val = TUNE[key];
      rowsHtml += `
        <div class="tune-row">
          <label><span>${label}</span><strong id="tv-${key}">${val}</strong></label>
          <input type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${val}" />
        </div>
      `;
    }

    this.el.innerHTML = `
      <div class="tune-title">
        <span>KAIJU FEEL TUNER [\`]</span>
        <div>
          <span id="tune-fps" style="color:#7ef4a8;margin-right:8px;font-size:11px">-- FPS</span>
          <button class="ui-btn" data-tune-act="reset" style="padding:3px 7px;font-size:10px">Reset</button>
          <button class="ui-btn" data-tune-act="close" style="padding:3px 7px;font-size:10px">X</button>
        </div>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:10px">
        <button class="ui-btn" data-preset="fast" style="flex:1;padding:4px;font-size:10px">Fast (280p)</button>
        <button class="ui-btn" data-preset="balanced" style="flex:1;padding:4px;font-size:10px">Balanced (360p)</button>
        <button class="ui-btn" data-preset="hd" style="flex:1;padding:4px;font-size:10px">HD (520p)</button>
      </div>
      ${rowsHtml}
    `;
    this.elFps = this.el.querySelector('#tune-fps');

    this.el.addEventListener('input', (e) => {
      const inp = /** @type {HTMLInputElement} */ (e.target);
      const key = /** @type {keyof typeof TUNE_META | undefined} */ (inp.dataset?.key);
      if (!key) return;
      const num = parseFloat(inp.value);
      if (!Number.isFinite(num)) return;
      TUNE[key] = num;
      const readout = this.el.querySelector(`#tv-${key}`);
      if (readout) readout.textContent = String(num);
      saveTune();
    });

    this.el.addEventListener('click', (e) => {
      const btn = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('button'));
      if (!btn) return;
      const preset = btn.dataset.preset;
      if (preset === 'fast') {
        TUNE.pixelRows = 280;
        TUNE.bloomAmt = 0.0;
        saveTune();
        this._render();
        return;
      }
      if (preset === 'balanced') {
        TUNE.pixelRows = 360;
        TUNE.bloomAmt = 0.75;
        saveTune();
        this._render();
        return;
      }
      if (preset === 'hd') {
        TUNE.pixelRows = 520;
        TUNE.bloomAmt = 0.85;
        saveTune();
        this._render();
        return;
      }
      if (btn.dataset.tuneAct === 'reset') {
        resetTune();
        this._render();
      } else if (btn.dataset.tuneAct === 'close') {
        this.toggle();
      }
    });
  }
}
