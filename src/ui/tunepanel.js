// @ts-check
/**
 * Settings panel, opened with the backquote key (`src/ui/tunepanel.js`). Every change applies live.
 * Difficulty, sound, controls, picture and comfort options come first; the fight-feel sliders sit folded away below them.
 */
import { LEVELS } from '../combat/difficulty.js';
import { TUNE, TUNE_META, resetTune, saveTune } from '../core/tune.js';
import { ControlsPanel } from './controls-panel.js';

/** @typedef {keyof typeof TUNE_META} TuneKey */

/** @type {Record<string, { rows: number, bloom: number, label: string }>} */
const PRESETS = {
  fast: { rows: 280, bloom: 0, label: 'Fast' },
  balanced: { rows: 360, bloom: 0.75, label: 'Balanced' },
  hd: { rows: 520, bloom: 0.85, label: 'Sharp' },
};

const SOUND = /** @type {TuneKey[]} */ (['volume', 'musicVol', 'effectsVol']);
const CONTROLLER = /** @type {TuneKey[]} */ (['rumble']);
const PICTURE = /** @type {TuneKey[]} */ (['pixelRows', 'bloomAmt', 'isoZoom', 'isoElevDeg']);
const COMFORT = /** @type {TuneKey[]} */ (['hudScale', 'shakeMul', 'hitstopMul']);
const TOGGLES = /** @type {TuneKey[]} */ (['colorblindHud']);

/** Multipliers read as percentages; the rest keep their own unit. @param {TuneKey} key @param {number} val */
function formatValue(key, val) {
  if (key === 'pixelRows') return `${val} lines`;
  if (key === 'isoElevDeg') return `${val}°`;
  if (key === 'perfectBraceMs') return `${val} ms`;
  return `${Math.round(val * 100)}%`;
}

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
    this.controls = new ControlsPanel(root);
    this._render();
    this._bind();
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
      this.elFps.textContent = `${fps} FPS, ${ms} ms`;
      this._fpsFrames = 0;
      this._fpsAcc = 0;
    }
  }

  toggle() {
    if (!this.el.isConnected) this.root.appendChild(this.el);
    this.isOpen = !this.isOpen;
    // The title screen and the mouse wheel change some of these too
    if (this.isOpen) this._render();
    this.el.classList.toggle('open', this.isOpen);
  }

  _render() {
    const slider = (/** @type {TuneKey} */ key) => {
      const [min, max, step, label] = TUNE_META[key];
      return `<div class="tune-row">
        <label for="tune-${key}"><span>${label}</span><strong id="tv-${key}">${formatValue(key, TUNE[key])}</strong></label>
        <input type="range" id="tune-${key}" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${TUNE[key]}" />
      </div>`;
    };
    const toggle = (/** @type {TuneKey} */ key) =>
      `<label class="tune-check"><input type="checkbox" data-key="${key}" ${TUNE[key] ? 'checked' : ''} />${TUNE_META[key][3]}</label>`;
    const feel = /** @type {TuneKey[]} */ (Object.keys(TUNE_META)).filter((k) => !['difficulty', ...SOUND, ...CONTROLLER, ...PICTURE, ...COMFORT, ...TOGGLES].includes(k));
    const feelOpen = Boolean(this.el.querySelector('details')?.open);

    this.el.innerHTML = `
      <div class="tune-title">Settings<span id="tune-fps"></span><button class="ui-btn" data-tune-act="close">Close</button></div>
      <div class="tune-heading">Difficulty</div>
      <div class="tune-presets">
        ${LEVELS.map((l, i) => `<button class="ui-btn ${TUNE.difficulty === i ? 'active' : ''}" data-difficulty="${i}" aria-pressed="${TUNE.difficulty === i}">${l.name}</button>`).join('')}
      </div>
      <p class="tune-note">${(LEVELS[TUNE.difficulty] || LEVELS[1]).hint}</p>
      <div class="tune-heading">Sound</div>
      ${SOUND.map(slider).join('')}
      <div class="tune-heading">Controls</div>
      <button class="ui-btn" data-open-controls>Change keys and buttons</button>
      ${CONTROLLER.map(slider).join('')}
      <div class="tune-heading">Picture</div>
      <div class="tune-presets">
        ${Object.entries(PRESETS)
          .map(([id, p]) => `<button class="ui-btn ${TUNE.pixelRows === p.rows && TUNE.bloomAmt === p.bloom ? 'active' : ''}" data-preset="${id}">${p.label}</button>`)
          .join('')}
      </div>
      ${PICTURE.map(slider).join('')}
      <div class="tune-heading">Comfort</div>
      ${COMFORT.map(slider).join('')}${TOGGLES.map(toggle).join('')}
      <details ${feelOpen ? 'open' : ''}><summary>Fight feel</summary>${feel.map(slider).join('')}</details>
      <button class="ui-btn tune-foot" data-tune-act="reset">Reset everything but the controls</button>
    `;
    this.elFps = this.el.querySelector('#tune-fps');
  }

  _bind() {
    this.el.addEventListener('input', (e) => {
      const inp = /** @type {HTMLInputElement} */ (e.target);
      const key = /** @type {keyof typeof TUNE_META | undefined} */ (inp.dataset?.key);
      if (!key) return;
      const num = inp.type === 'checkbox' ? Number(inp.checked) : parseFloat(inp.value);
      if (!Number.isFinite(num)) return;
      TUNE[key] = num;
      const readout = this.el.querySelector(`#tv-${key}`);
      if (readout) readout.textContent = formatValue(key, num);
      saveTune();
    });

    this.el.addEventListener('click', (e) => {
      const btn = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('button'));
      if (!btn) return;
      if (btn.dataset.difficulty) {
        TUNE.difficulty = Number(btn.dataset.difficulty);
        saveTune();
        this._render();
        return;
      }
      const preset = PRESETS[btn.dataset.preset || ''];
      if (preset) {
        TUNE.pixelRows = preset.rows;
        TUNE.bloomAmt = preset.bloom;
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
