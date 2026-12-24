// @ts-check
/**
 * Cold Open film player (`src/ui/cold-open.js`).
 * First visit: boot curtain -> pulsing start symbol (browsers only allow sound after a press) -> film -> Title Menu.
 * Any key, click or controller button skips. If the film cannot load or stalls, the Title Menu simply appears.
 * The film streams on its own request after boot assets are ready, so it never slows the game's own loading.
 */
import './cold-open.css';
import { volumeToGain } from '../core/audio.js';
import { TUNE } from '../core/tune.js';

const FILM_URL = new URL('../../cinematics/cold-open/cold-open.mp4', import.meta.url).href;
export const COLD_OPEN_SEEN_KEY = 'wild-harvest-cold-open-v1';

/** Longest the boot curtain waits for the film before showing the Title Menu instead. */
const LOAD_WAIT_MS = 5000;
/** Longest freeze tolerated while playing before giving up on the connection. */
const STALL_WAIT_MS = 6000;
/** Presses this soon after the start are the tail of the starting press (double click), not a skip. */
const SKIP_GRACE_MS = 600;
const FADE_SKIP_MS = 320;
const FADE_END_MS = 1100;

/** Keys that belong to the browser, the system or a chord, not to "press any key". */
const PASSIVE_KEY = /^(Shift|Control|Alt|AltGraph|Meta|CapsLock|NumLock|ScrollLock|Fn|FnLock|F\d+|Audio.*|Media.*|Brightness.*|Unidentified|Dead|Process)$/;

/**
 * Should the film play by itself on this boot? `?coldopen=1` forces it, `?coldopen=0` turns it off.
 * Otherwise: once per browser, never under automation, reduced motion, data saver or a slow connection.
 * @param {string} search
 */
export function shouldAutoPlayColdOpen(search) {
  const force = new URLSearchParams(search).get('coldopen');
  if (force !== null) return force === '1';
  if (navigator.webdriver) return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  const net = /** @type {any} */ (navigator).connection;
  if (net && (net.saveData || /(^|-)[23]g$/.test(net.effectiveType || ''))) return false;
  try {
    return localStorage.getItem(COLD_OPEN_SEEN_KEY) !== '1';
  } catch {
    return false; // storage blocked: we could never remember a skip, so do not nag on every visit
  }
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
    this._startedAt = 0;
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
   * First-visit flow. `onStaged` fires once the screen beneath the boot curtain is ready to be revealed
   * (start symbol, or the Title Menu if the film is unavailable). Resolves when the Title Menu takes over.
   * @param {() => void} onStaged
   * @returns {Promise<void>}
   */
  async playIntro(onStaged) {
    const done = this._open('loading');
    const ready = await this._whenPlayable(LOAD_WAIT_MS);
    if (this.phase === 'loading') {
      if (ready) this._setPhase('gate');
      else this._leave(0);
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
    el.setAttribute('aria-label', 'Opening film. Press any key to start, and any key to skip.');
    el.innerHTML = `
      <video playsinline preload="auto" disablepictureinpicture></video>
      <svg class="cold-open-start" viewBox="1 0 14 14" aria-hidden="true"><path d="M3 1h2v1h2v1h2v1h2v1h2v1h2v2h-2v1h-2v1H9v1H7v1H5v1H3z"/></svg>
      <svg class="cold-open-skip" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h2v1h1v1h1v1h1v1h1V3h2v1h1v1h1v1h1V3h2v10h-2v-3h-1v1h-1v1h-1v1H8V9H7v1H6v1H5v1H4v1H2z"/></svg>`;
    const video = /** @type {HTMLVideoElement} */ (el.querySelector('video'));
    this.el = el;
    this.video = video;
    this._setPhase(phase);

    // `click` (not `pointerdown`) so the press is fully consumed here and never lands on a Title Menu button.
    el.addEventListener('click', () => this._press(false));
    el.addEventListener('pointermove', () => this._showHint());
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

  /** @param {number} ms @returns {Promise<boolean>} */
  _whenPlayable(ms) {
    const video = /** @type {HTMLVideoElement} */ (this.video);
    return new Promise((resolve) => {
      const settle = () => {
        clearTimeout(timer);
        // Some phones refuse to buffer before a press; knowing the film's length is enough to offer it there.
        resolve(!video.error && video.readyState >= HTMLMediaElement.HAVE_METADATA);
      };
      const timer = setTimeout(settle, ms);
      for (const type of ['canplay', 'error', 'cold-open-left']) video.addEventListener(type, settle, { once: true });
    });
  }

  _begin() {
    const video = this.video;
    if (!video) return;
    this._setPhase('playing');
    this._startedAt = performance.now();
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

  /** One press of anything. @param {boolean} isEscape */
  _press(isEscape) {
    if (this.phase === 'gate' && !isEscape) this._begin();
    else if (this.phase === 'gate' || this.phase === 'loading') this._leave(FADE_SKIP_MS);
    else if (this.phase === 'playing' && performance.now() - this._startedAt > SKIP_GRACE_MS) this._leave(FADE_SKIP_MS);
  }

  /** @param {KeyboardEvent} e */
  _onKey(e) {
    if (this.phase === 'idle') return;
    e.stopImmediatePropagation();
    if (PASSIVE_KEY.test(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (!e.repeat) this._press(e.code === 'Escape');
  }

  _pollPads() {
    if (!this.active) return;
    /** @type {Set<string>} */
    const held = new Set();
    for (const pad of navigator.getGamepads?.() || []) {
      pad?.buttons.forEach((b, i) => b.pressed && held.add(`${pad.index}:${i}`));
    }
    const before = this._padHeld;
    this._padHeld = held;
    // The first poll only records what is already held down.
    if (before && [...held].some((id) => !before.has(id))) this._press(false);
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
    this._hintTimer = window.setTimeout(() => el.classList.remove('show-hint'), 2600);
  }

  /** Remember the film once it was actually offered; a failed download gets another chance next visit. */
  _markSeen() {
    try {
      localStorage.setItem(COLD_OPEN_SEEN_KEY, '1');
    } catch {
      // storage blocked
    }
  }

  /** Hand the screen to the Title Menu, dissolving over `fadeMs`. @param {number} fadeMs */
  _leave(fadeMs) {
    const { el, video } = this;
    if (!el || !video || this.phase === 'leaving') return;
    const failed = Boolean(video.error) || (this.phase === 'playing' && video.currentTime === 0);
    if (!failed && this.phase !== 'loading') this._markSeen();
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
      this.video = null;
      this.phase = 'idle';
      this._resolve?.();
      this._resolve = null;
    };
    fade();
  }
}
