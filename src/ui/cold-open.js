// @ts-check
/**
 * Cold Open film player (`src/ui/cold-open.js`).
 * Every load: boot curtain -> a choice of start or skip (browsers only allow sound after a press) -> film -> Title Menu.
 * Once it plays, only its skip button, Escape or B on a controller ends it; a stray click or key does nothing.
 * If the film is missing or stalls for long, the Title Menu simply appears.
 * The film streams on its own request after boot assets are ready, so it never slows the game's own loading.
 */
import './cold-open.css';
import { volumeToGain } from '../core/mixer.js';
import { TUNE } from '../core/tune.js';

const FILM_URL = new URL('../../cinematics/cold-open/cold-open.mp4', import.meta.url).href;

/** Longest the boot curtain waits to hear whether there is a film. It goes on loading behind the choice. */
const LOAD_WAIT_MS = 1500;
/** Longest freeze tolerated while playing before giving up on the connection; skip is on screen all the while. */
const STALL_WAIT_MS = 12_000;
/** As long as a slow double click, whose second half must not reach the start button beneath the skip button */
const FADE_SKIP_MS = 500;
/** How long the skip button stays lit after a movement or a press */
const HINT_MS = 4000;
const FADE_END_MS = 1100;

/** What a key or a controller button asks for; anything else asks for nothing. @typedef {'prev' | 'next' | 'press' | 'skip'} Ask */
/** @type {Record<string, Ask>} */
const KEYS = { ArrowLeft: 'prev', ArrowUp: 'prev', KeyA: 'prev', ArrowRight: 'next', ArrowDown: 'next', KeyD: 'next', Enter: 'press', NumpadEnter: 'press', Space: 'press', Escape: 'skip' };
/** @type {Record<string, Ask>} */
const PAD = { 0: 'press', 9: 'press', 1: 'skip', 12: 'prev', 14: 'prev', left: 'prev', 13: 'next', 15: 'next', right: 'next' };
/** Keys that belong to the browser or the system */
const SYSTEM_KEY = /^(F\d+|Audio.*|Media.*|Brightness.*)$/;

/**
 * Should the film be offered on this load? `?coldopen=1` forces it, `?coldopen=0` turns it off.
 * Otherwise: always, but not under automation, or where 30 MB would not arrive in time (data saver, a slow connection).
 * @param {string} search
 */
export function shouldOfferColdOpen(search) {
  const force = new URLSearchParams(search).get('coldopen');
  if (force !== null) return force === '1';
  if (navigator.webdriver) return false;
  const net = /** @type {any} */ (navigator).connection;
  return !(net && (net.saveData || /(^|-)[23]g$/.test(net.effectiveType || '')));
}

export class ColdOpen {
  /** Construct before any other UI so its capture-phase key listener runs first. @param {any} game */
  constructor(game) {
    this.game = game;
    /** True while the film owns the screen; the main loop idles. */
    this.active = false;
    /** @type {'idle' | 'loading' | 'gate' | 'playing' | 'leaving'} */
    this.phase = 'idle';
    this.el = /** @type {HTMLElement | null} */ (null);
    this.video = /** @type {HTMLVideoElement | null} */ (null);
    /** The highlighted button: Enter, Space or A presses it. @type {HTMLButtonElement | null} */
    this._on = null;
    this._stallTimer = 0;
    this._hintTimer = 0;
    /** @type {Set<string> | null} */
    this._padHeld = null;
    /** @type {(() => void) | null} */
    this._resolve = null;

    window.addEventListener('keydown', (e) => this._onKey(e), true);
    document.addEventListener('visibilitychange', () => this._onVisibility());
  }

  /**
   * The flow on every load. `onStaged` fires once the screen beneath the boot curtain is ready to be revealed
   * (start and skip, or the Title Menu if the film is missing). Resolves when the Title Menu takes over.
   * @param {() => void} onStaged
   * @returns {Promise<void>}
   */
  async playIntro(onStaged) {
    const done = this._open('loading');
    const ready = await this._whenKnown(LOAD_WAIT_MS);
    if (this.phase === 'loading') {
      if (ready) {
        this._setPhase('gate');
        this._highlight('.cold-open-start');
      } else this._leave(0);
    }
    onStaged();
    return done;
  }

  /** Replay from the Title Menu. Runs inside the click, so sound is already allowed. */
  replay() {
    if (this.phase !== 'idle') return;
    this._open('loading');
    this._begin();
  }

  /** @param {'loading' | 'gate' | 'playing' | 'leaving'} phase */
  _setPhase(phase) {
    this.phase = phase;
    if (this.el) this.el.dataset.phase = phase;
  }

  /** @param {'loading'} phase @returns {Promise<void>} */
  _open(phase) {
    this.active = true;
    this._padHeld = null;
    const el = document.createElement('div');
    el.id = 'cold-open';
    el.tabIndex = -1;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Opening film');
    el.innerHTML = `
      <video playsinline preload="auto" disablepictureinpicture></video>
      <div class="cold-open-choice">
        <button type="button" class="cold-open-start" aria-label="Start the opening film"><svg viewBox="1 0 14 14" aria-hidden="true"><path d="M3 1h2v1h2v1h2v1h2v1h2v1h2v2h-2v1h-2v1H9v1H7v1H5v1H3z"/></svg></button>
        <button type="button" class="cold-open-skip" aria-label="Skip the opening film"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h2v1h1v1h1v1h1v1h1V3h2v1h1v1h1v1h1V3h2v10h-2v-3h-1v1h-1v1h-1v1H8V9H7v1H6v1H5v1H4v1H2z"/></svg></button>
      </div>`;
    const video = /** @type {HTMLVideoElement} */ (el.querySelector('video'));
    this.el = el;
    this.video = video;
    this._setPhase(phase);

    // `click` (not `pointerdown`) so the press is fully consumed here and never lands on a Title Menu button.
    // Anywhere but on a button it only lights up the skip button.
    el.addEventListener('click', (e) => {
      const button = /** @type {HTMLElement} */ (e.target).closest('button');
      if (button) this._press(button);
      else this._showHint();
    });
    // A press beside the buttons leaves the highlight where it is
    el.addEventListener('mousedown', (e) => e.preventDefault());
    el.addEventListener('pointermove', (e) => {
      this._showHint();
      const button = /** @type {HTMLElement} */ (e.target).closest('button');
      if (button && this.phase === 'gate') this._highlight(button.className);
    });
    video.addEventListener('ended', () => this._leave(FADE_END_MS));
    video.addEventListener('error', () => this._onVideoError());
    video.addEventListener('waiting', () => this._armStallTimer());
    video.addEventListener('timeupdate', () => this._clearStallTimer());

    document.body.appendChild(el);
    /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.();
    el.focus({ preventScroll: true });
    // Hold the title score while the film has the speakers (the score resumes itself on its next update).
    this.game.audio.ctx?.suspend?.().catch(() => {});
    video.src = FILM_URL;
    video.load();
    requestAnimationFrame(() => this._pollPads());
    return new Promise((resolve) => (this._resolve = resolve));
  }

  /** Is there a film? No answer in time counts as yes. @param {number} ms @returns {Promise<boolean>} */
  _whenKnown(ms) {
    const video = /** @type {HTMLVideoElement} */ (this.video);
    return new Promise((resolve) => {
      const settle = () => {
        clearTimeout(timer);
        resolve(!video.error);
      };
      const timer = setTimeout(settle, ms);
      for (const type of ['loadedmetadata', 'error', 'cold-open-left']) video.addEventListener(type, settle, { once: true });
    });
  }

  _begin() {
    const video = this.video;
    if (!video) return;
    this._setPhase('playing');
    this._highlight('');
    this._armStallTimer();
    this._showHint();
    video.muted = Boolean(this.game.audio.muted);
    video.volume = volumeToGain(TUNE.volume);
    video.play().catch((err) => {
      // A controller press does not count as permission for sound in every browser: play it silent instead.
      if (err?.name !== 'NotAllowedError' || video !== this.video || video.muted) return;
      video.muted = true;
      video.play().catch(() => this._leave(0));
    });
  }

  /** Move the highlight to a button, or take it away. @param {string} name its class */
  _highlight(name) {
    const { el } = this;
    if (!el) return;
    this._on = name ? el.querySelector(`.${name.replace(/^\./, '')}`) : null;
    /** @type {HTMLElement} */ (this._on || el).focus({ preventScroll: true });
  }

  /** @param {Element} button */
  _press(button) {
    if (button.classList.contains('cold-open-skip')) this._leave(FADE_SKIP_MS);
    else if (this.phase === 'gate') this._begin();
  }

  /** @param {Ask | undefined} ask */
  _ask(ask) {
    this._showHint();
    if (ask === 'skip') this._leave(FADE_SKIP_MS);
    else if (this.phase !== 'gate' && this.phase !== 'playing') return;
    else if (ask === 'press' && this._on) this._press(this._on);
    // While it plays there is only the one button, and it has to be picked before it can be pressed
    else if (ask === 'next' || (ask === 'prev' && this.phase === 'playing')) this._highlight('.cold-open-skip');
    else if (ask === 'prev') this._highlight('.cold-open-start');
  }

  /** @param {KeyboardEvent} e */
  _onKey(e) {
    if (this.phase === 'idle') return;
    e.stopImmediatePropagation();
    if (SYSTEM_KEY.test(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (e.repeat) return;
    this._ask(e.code === 'Tab' ? (this._on?.classList.contains('cold-open-skip') ? 'prev' : 'next') : KEYS[e.code]);
  }

  _pollPads() {
    if (!this.active) return;
    /** @type {Set<string>} */
    const held = new Set();
    for (const pad of navigator.getGamepads?.() || []) {
      pad?.buttons.forEach((b, i) => b.pressed && held.add(`${pad.index}:${i}`));
      const x = pad?.axes[0] || 0;
      if (Math.abs(x) > 0.6) held.add(`${pad?.index}:${x < 0 ? 'left' : 'right'}`);
    }
    const before = this._padHeld;
    this._padHeld = held;
    // The first poll only records what is already held down.
    if (before) for (const id of held) if (!before.has(id)) this._ask(PAD[id.split(':')[1]]);
    requestAnimationFrame(() => this._pollPads());
  }

  _onVisibility() {
    if (this.phase !== 'playing' || !this.video) return;
    if (document.hidden) {
      this._clearStallTimer();
      this.video.pause();
    } else {
      this.video.play().catch(() => this._leave(0));
    }
  }

  _onVideoError() {
    if (this.phase === 'gate' || this.phase === 'playing') this._leave(FADE_SKIP_MS);
  }

  _armStallTimer() {
    this._clearStallTimer();
    if (this.phase === 'playing') this._stallTimer = window.setTimeout(() => this._leave(FADE_SKIP_MS), STALL_WAIT_MS);
  }

  _clearStallTimer() {
    clearTimeout(this._stallTimer);
  }

  _showHint() {
    const el = this.el;
    if (!el || this.phase !== 'playing') return;
    el.classList.add('show-hint');
    clearTimeout(this._hintTimer);
    this._hintTimer = window.setTimeout(() => {
      el.classList.remove('show-hint');
      if (this.phase === 'playing') this._highlight('');
    }, HINT_MS);
  }

  /** Hand the screen to the Title Menu, dissolving over `fadeMs`. @param {number} fadeMs */
  _leave(fadeMs) {
    const { el, video } = this;
    if (!el || !video || this.phase === 'leaving') return;
    this._setPhase('leaving');
    this._clearStallTimer();
    clearTimeout(this._hintTimer);
    video.dispatchEvent(new Event('cold-open-left'));
    this.active = false; // the Title Menu animates again beneath the dissolve
    // A controller button still held from the skip must be released before the Title Menu reacts to it.
    this.game.titleMenu._gpPrev = { l: true, r: true, lb: true, rb: true, y: true, go: true };
    el.style.transitionDuration = `${fadeMs}ms`;
    el.classList.add('is-leaving');

    const t0 = performance.now();
    const fade = () => {
      const k = fadeMs > 0 ? Math.min(1, (performance.now() - t0) / fadeMs) : 1;
      video.volume = 1 - k;
      if (k < 1) {
        setTimeout(fade, 16);
        return;
      }
      video.pause();
      video.removeAttribute('src'); // drop the download and decoder
      video.load();
      el.remove();
      this.el = null;
      this._on = null;
      this.video = null;
      this.phase = 'idle';
      this._resolve?.();
      this._resolve = null;
    };
    fade();
  }
}
