// @ts-check
/**
 * Menus on a controller (`src/ui/pad-menu.js`).
 * The D-pad or left stick moves a highlight between the buttons on screen by where they are, `A` presses the highlighted
 * one and `B` goes back. It works on whatever buttons a menu has, so a new menu needs nothing more than an entry in `_layer`.
 * A button that shows a controller button's name, such as "Fast forward LT", also answers to that button.
 */
import { controlsScreen, padOf } from '../core/bindings.js';
import { rumble } from '../core/rumble.js';
import { pauseFight } from './away-pause.js';

/**
 * @typedef {{
 *   root: HTMLElement,
 *   main?: string,
 *   back?: () => void,
 *   start?: () => void,
 *   press?: (el: HTMLElement | null) => boolean,
 *   move?: (from: HTMLElement | null, dir: Dir) => HTMLElement | null,
 *   land?: (el: HTMLElement, from: HTMLElement) => HTMLElement | null,
 *   buttons?: Record<number, () => void>,
 *   settle?: number,
 *   hint?: string,
 * }} Layer
 *   main: the button highlighted first
 *   back: what `B` does; `start`: what Start does, if not the same
 *   press, move: handle `A` or a direction before the usual way does
 *   land: swap the button a move arrived at for another
 *   settle: milliseconds before it listens, for menus that open while the player is still hammering buttons
 *   hint: what else the controller does here
 */
/** @typedef {'up' | 'down' | 'left' | 'right'} Dir */

const A = 0;
const B = 1;
const Y = 3;
const LB = 4;
const RB = 5;
const START = 9;
/** @type {[Dir, number][]} */
const DPAD = [['up', 12], ['down', 13], ['left', 14], ['right', 15]];
/** Everything the highlight can sit on. A slider is highlighted with its label, as one row. */
const STOPS = 'button:not(:disabled), summary, label.tune-check, .tune-row';
/** How far the stick must lean to count, and how far it must come back to let go */
const LEAN = 0.55;
const LET_GO = 0.35;
/** Holding a direction repeats it, in milliseconds */
const REPEAT_AFTER = 420;
const REPEAT_EVERY = 130;
const SLIDE_EVERY = 70;

const pad0 = () => (typeof navigator !== 'undefined' && navigator.getGamepads?.()?.[0]) || null;

/** @param {Element} el */
const seen = (el) => el.getClientRects().length > 0 && (el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true);

/**
 * The nearest of `boxes` in a direction. Left and right stay in their row; up and down take whatever is closest to straight.
 * @param {DOMRect} from @param {DOMRect[]} boxes @param {Dir} dir @returns {number} index, or -1
 */
export function nearest(from, boxes, dir) {
  const across = dir === 'left' || dir === 'right';
  const sign = dir === 'left' || dir === 'up' ? -1 : 1;
  /** @param {DOMRect} r */
  const mid = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  /** Gap between two spans, 0 when they overlap. @param {number} a0 @param {number} a1 @param {number} b0 @param {number} b1 */
  const gap = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);
  const f = mid(from);
  /** @param {boolean} clear only what lies wholly past the middle of `from` */
  const pick = (clear) => {
    let best = -1;
    let bestScore = Infinity;
    boxes.forEach((r, i) => {
      const m = mid(r);
      const ahead = sign * (across ? m.x - f.x : m.y - f.y);
      const edge = dir === 'right' ? r.left - f.x : dir === 'left' ? f.x - r.right : dir === 'down' ? r.top - f.y : f.y - r.bottom;
      if (ahead < 3 || (clear && edge < 0)) return;
      const along = across ? gap(from.left, from.right, r.left, r.right) : gap(from.top, from.bottom, r.top, r.bottom);
      const aside = across ? gap(from.top, from.bottom, r.top, r.bottom) : gap(from.left, from.right, r.left, r.right);
      if (across && aside > from.height * 0.5) return;
      const off = across ? Math.abs(m.y - f.y) : Math.abs(m.x - f.x);
      const score = along + aside * 2 + off * 0.25 + ahead * 0.05;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    return best;
  };
  const best = pick(true);
  return best >= 0 ? best : pick(false);
}

export class PadMenu {
  /** @param {any} game */
  constructor(game) {
    this.game = game;
    /** A card or list the story has open this frame. @type {Layer | null} */
    this.modal = null;
    /** The controller was the last thing the player touched */
    this.inUse = false;
    /** @type {HTMLElement | null} */
    this.on = null;
    /** Where the highlight was, to land near it if its button goes away. @type {DOMRect | null} */
    this._box = null;
    /** Where the button that asked a question was, to return there after the answer. @type {DOMRect | null} */
    this._askedAt = null;
    /** @type {HTMLElement | null} */
    this._root = null;
    this._since = 0;
    /** Where the highlight was in the menus underneath. @type {Map<HTMLElement, HTMLElement>} */
    this._left = new Map();
    /** @type {Set<number>} */
    this._down = new Set();
    /** @type {Dir | null} */
    this._dir = null;
    this._repeatAt = 0;
    /** A stick still held from the fight steers nothing until it has been let go */
    this._letGo = true;
    this._choosingButton = false;

    this.elHint = document.createElement('div');
    this.elHint.className = 'pad-hint';
    this.elHint.setAttribute('aria-hidden', 'true');
    document.body.appendChild(this.elHint);

    const away = () => this._setInUse(false);
    window.addEventListener('keydown', away, true);
    window.addEventListener('mousedown', away, true);
    window.addEventListener('mousemove', (e) => (e.movementX || e.movementY) && away(), true);
    window.addEventListener('gamepaddisconnected', () => {
      if (this.inUse) pauseFight(game);
    });
  }

  /** @param {boolean} on */
  _setInUse(on) {
    if (this.inUse === on) return;
    this.inUse = on;
    document.body.classList.toggle('using-pad', on);
    this.on?.classList.toggle('pad-on', on);
  }

  /** The menu the controller is working, the topmost first. @returns {Layer | null | 'elsewhere'} */
  _layer() {
    const g = this.game;
    const { modal } = this;
    this.modal = null;
    // Tests hold the game and step it by hand
    if (g.held) return null;
    if (g.coldOpen.active || g.campaign.comic.isOpen) return 'elsewhere';
    const panel = g.tunePanel;
    if (controlsScreen.open) {
      const { controls } = panel;
      // While it waits for a button to be chosen, that press is not for the menu
      const choosing = controls.waiting?.slot < 0;
      const wait = choosing || this._choosingButton;
      this._choosingButton = choosing;
      if (wait) return 'elsewhere';
      const main = '[data-bind][data-slot="-1"]';
      // Waiting for a key, with only a controller in hand: B gets out
      if (controls.waiting) return { root: controls.el, main, back: () => controls._cancel(), press: () => true, move: (from) => from };
      return { root: controls.el, main, back: () => controls.close() };
    }
    if (modal) return modal;
    const over = g.hud.root.classList.contains('ko-concluded');
    if (panel.isOpen && (g.titleMenu.isOpen || g.userPaused || over)) {
      return { root: panel.el, main: '[data-difficulty].active', back: () => panel.toggle() };
    }
    if (g.titleMenu.isOpen) return this._title(g.titleMenu);
    const byId = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
    if (g.userPaused) {
      const card = /** @type {HTMLElement | null} */ (document.querySelector('.graphics-card'));
      if (card) return { root: card };
      return { root: byId('pause-overlay'), main: '.primary', back: () => g.toggleUserPause() };
    }
    if (over) {
      const looking = g.hud.koInspectArena;
      return {
        root: byId('ko-overlay'),
        main: '[data-act="rematch"]',
        settle: 700,
        back: looking ? () => g.hud.toggleKoInspect() : undefined,
        start: () => /** @type {HTMLElement | null} */ (byId('ko-overlay').querySelector('[data-act="rematch"]'))?.click(),
      };
    }
    const watching = byId('spectator-bar');
    if (!g.player.isAlive && watching.style.display !== 'none') {
      return { root: watching, main: '[data-act="rival"]', settle: 900, start: () => g.toggleUserPause() };
    }
    return null;
  }

  /** @param {import('./title-menu.js').TitleMenu} t @returns {Layer} */
  _title(t) {
    if (t.controlsOpen) return { root: t.elControlsDrawer, main: '[data-open-controls]', back: () => t.toggleControls(false) };
    if (t.artPreview) {
      const show = () => t.toggleArtPreview(false);
      return { root: t.el, back: show, start: show, press: () => (show(), true), move: () => null };
    }
    if (t.starting) return { root: t.el, back: () => t._cancelStart(), start: () => {}, press: () => true, move: (from) => from };
    const story = t.selectedMode === 'campaign';
    const plate = (/** @type {HTMLElement | null} */ el) => Boolean(el?.dataset.pickTitan);
    return {
      root: t.el,
      main: '.title-titan-card[aria-pressed="true"]',
      hint: story ? 'story' : 'title',
      back: t.detailsOpen ? () => t.toggleDetails(false) : undefined,
      start: () => t.launch(),
      // On your fighter, A goes straight into the fight
      press: (el) => {
        if (el && !plate(el)) return false;
        t.launch();
        return true;
      },
      move: (from, dir) => {
        if ((from && !plate(from)) || (dir !== 'left' && dir !== 'right')) return null;
        t.stepTitan(dir === 'left' ? -1 : 1);
        return t.el.querySelector('.title-titan-card[aria-pressed="true"]');
      },
      // Coming back to the fighters means coming back to yours
      land: (el) => (plate(el) ? t.el.querySelector('.title-titan-card[aria-pressed="true"]') : el),
      // The story picks its own stages
      buttons: story ? { [Y]: () => t.stepMode() } : { [Y]: () => t.stepMode(), [LB]: () => t.stepArena(-1), [RB]: () => t.stepArena(1) },
    };
  }

  /** Once a frame, before the game or its menus move on. */
  frame() {
    const now = performance.now();
    const pad = pad0();
    /** @type {Set<number>} */
    const down = new Set(pad ? pad.buttons.flatMap((b, i) => (b?.pressed ? [i] : [])) : []);
    const fresh = new Set([...down].filter((b) => !this._down.has(b)));
    this._down = down;
    const dir = pad ? this._direction(pad, down) : null;
    if (down.size || dir) this._setInUse(true);

    const layer = this._layer();
    const menu = layer !== null && layer !== 'elsewhere' ? layer : null;
    // Buttons that belong to a menu must not also reach the fight, now or when it goes on
    this.game.input.padInMenu = layer !== null;
    rumble.pad = this.inUse && !layer && this.game.player.isAlive ? pad : null;
    rumble.follow(this.game.player);

    const root = menu?.root || null;
    if (root !== this._root) {
      if (this._root && this.on) this._left.set(this._root, this.on);
      if (layer === null) this._left.clear();
      this._light(null);
      this._box = null;
      this._askedAt = null;
      this._root = root;
      this._since = now;
      this._letGo = !dir;
    }
    if (!dir) this._letGo = true;
    if (menu && this.inUse) this._drive(menu, fresh, dir, now, pad);
    this._dir = dir;
    this._showHint(menu);
  }

  /** @param {Gamepad} pad @param {Set<number>} down @returns {Dir | null} */
  _direction(pad, down) {
    for (const [dir, i] of DPAD) if (down.has(i)) return dir;
    const [x = 0, y = 0] = pad.axes;
    const lean = Math.max(Math.abs(x), Math.abs(y));
    if (lean < (this._dir ? LET_GO : LEAN)) return null;
    if (Math.abs(x) > Math.abs(y)) return x < 0 ? 'left' : 'right';
    return y < 0 ? 'up' : 'down';
  }

  /** @param {Layer} menu @param {Set<number>} fresh @param {Dir | null} dir @param {number} now @param {Gamepad | null} pad */
  _drive(menu, fresh, dir, now, pad) {
    const stops = /** @type {HTMLElement[]} */ ([...menu.root.querySelectorAll(STOPS)]).filter(seen);
    if (!this.on || !stops.includes(this.on)) this._light(this._home(menu, stops));
    else this._light(this.on);
    if (pad?.axes) this._scroll(menu.root, pad.axes[3] || 0);
    // Counted from when there is something to press, since a result takes a moment to appear
    if (!stops.length) this._since = now;
    if (now - this._since < (menu.settle || 0)) return;
    const tapped = dir !== null && dir !== this._dir;
    if (tapped) this._repeatAt = now + REPEAT_AFTER;

    const labelled = stops.find((el) => {
      const key = /** @type {HTMLElement | null} */ (el.querySelector('kbd[data-key]'))?.dataset.key;
      const button = key ? padOf(key) : undefined;
      return button !== undefined && button !== A && button !== B && fresh.has(button);
    });
    if (fresh.has(A)) this._press(menu);
    else if (fresh.has(B)) menu.back?.();
    else if (fresh.has(START)) (menu.start || menu.back)?.();
    else if (labelled) labelled.click();
    else {
      const extra = Object.keys(menu.buttons || {}).find((b) => fresh.has(Number(b)));
      if (extra) menu.buttons?.[Number(extra)]();
      else if (dir && this._letGo && (tapped || now >= this._repeatAt)) this._steer(menu, stops, dir, tapped ? 0 : now);
    }
  }

  /** The first button to highlight: where the player left it, near where it was, or the menu's main one. @param {Layer} menu @param {HTMLElement[]} stops */
  _home(menu, stops) {
    const left = this._left.get(menu.root);
    this._left.delete(menu.root);
    if (left && stops.includes(left)) return left;
    // A question that took the button's place, such as whether to erase everything, focuses its harmless answer
    const asked = /** @type {HTMLElement | null} */ (document.activeElement);
    if (this._box && asked && stops.includes(asked)) {
      this._askedAt = this._box;
      return asked;
    }
    if (this._box && stops.length) {
      const at = this._askedAt || this._box;
      this._askedAt = null;
      const far = (/** @type {HTMLElement} */ el) => {
        const r = el.getBoundingClientRect();
        return Math.hypot(r.left - at.left, r.top - at.top);
      };
      return stops.reduce((a, b) => (far(b) < far(a) ? b : a));
    }
    const main = menu.main && /** @type {HTMLElement | null} */ (menu.root.querySelector(menu.main));
    return main && stops.includes(main) ? main : stops[0] || null;
  }

  /** @param {HTMLElement | null} el */
  _light(el) {
    if (el !== this.on) this.on?.classList.remove('pad-on');
    this.on = el;
    if (!el) return;
    this._box = el.getBoundingClientRect();
    if (!el.classList.contains('pad-on')) el.classList.add('pad-on');
  }

  /** @param {Layer} menu */
  _press(menu) {
    if (menu.press?.(this.on)) return;
    if (!this.on) return;
    this._blip(300, 460);
    this.on.click();
  }

  /** @param {Layer} menu @param {HTMLElement[]} stops @param {Dir} dir @param {number} now 0 on the first tap, else the time of this repeat */
  _steer(menu, stops, dir, now) {
    const slider = /** @type {HTMLInputElement | null | undefined} */ (this.on?.querySelector('input[type="range"]'));
    const slide = slider && (dir === 'left' || dir === 'right');
    if (now) this._repeatAt = now + (slide ? SLIDE_EVERY : REPEAT_EVERY);
    if (slide) {
      if (dir === 'left') slider.stepDown();
      else slider.stepUp();
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      const pad = pad0();
      if (slider.dataset.key === 'rumble' && pad) rumble.buzz(pad, 0.7);
      return;
    }
    const own = menu.move?.(this.on, dir);
    if (own) {
      this._light(own);
      return;
    }
    const at = this.on;
    if (!at) return;
    const others = stops.filter((el) => el !== at);
    const near = others[nearest(at.getBoundingClientRect(), others.map((el) => el.getBoundingClientRect()), dir)];
    const next = near && menu.land ? menu.land(near, at) : near;
    if (!next) return;
    this._light(next);
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this._box = next.getBoundingClientRect();
    this._blip(310, 380);
  }

  /** The right stick scrolls what does not fit. @param {HTMLElement} root @param {number} lean */
  _scroll(root, lean) {
    if (Math.abs(lean) < 0.25) return;
    for (let el = this.on?.parentElement; el; el = el === root ? null : el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
        el.scrollTop += lean * 16;
        return;
      }
    }
    const pane = [root, ...root.querySelectorAll('[data-pad-scroll], .chap-detail')].find((el) => el.scrollHeight > el.clientHeight + 4);
    if (pane) pane.scrollTop += lean * 16;
  }

  /** @param {number} from @param {number} to */
  _blip(from, to) {
    this.game.audio.playUiBlip?.(from, to, 0.035);
  }

  /** @param {Layer | null} menu */
  _showHint(menu) {
    const kind = !this.inUse || !menu ? '' : menu.hint || (menu.back ? 'back' : '');
    if (this.elHint.dataset.kind === kind) return;
    this.elHint.dataset.kind = kind;
    const keys = {
      title: [['A', 'Choose'], ['LB / RB', 'Stage'], ['Y', 'Mode'], ['Start', 'Fight']],
      story: [['A', 'Choose'], ['Y', 'Mode'], ['Start', 'Fight']],
      back: [['A', 'Choose'], ['B', 'Back']],
    }[kind];
    this.elHint.innerHTML = (keys || []).map(([k, what]) => `<span><kbd>${k}</kbd>${what}</span>`).join('');
  }
}
