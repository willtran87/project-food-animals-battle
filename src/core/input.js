// @ts-check
/**
 * Isometric Keyboard, Mouse-Cursor Aiming & Gamepad Input Manager (`src/core/input.js`).
 *  - Which key does what comes from `bindings.js`, so the player can change it in Settings.
 *  - Screen-relative isometric movement, omnidirectional sprint, 90° camera turns and mouse-wheel zoom.
 *  - Mouse-cursor NDC tracking (`mouseNdcX`, `mouseNdcY`) for unlocked ground-plane aiming alongside rival lock-on.
 *  - ~240ms input buffer for responsive 3-hit combo chains, Surge Dash-Attacks, and Perfect-Brace Ripostes.
 */
import { ACTIONS, PAD_PAUSE, actionOf, controlsScreen, keysOf, padOf } from './bindings.js';
import { TUNE, saveTune } from './tune.js';
import { clamp } from './util.js';

const BUFFER_SEC = 0.32;

/** What each fight control asks the titan to do. @type {Record<string, string[]>} */
const MOVES = {
  light: ['light'],
  heavy: ['heavy'],
  dash: ['heave'],
  brace: ['brace_press'],
  breath: ['breath'],
  grapple: ['clinch', 'power_exec'],
  apex: ['apex'],
  assist: ['assist'],
};

/** Controls the game itself answers, by the code `handleGameSpecialKey` knows them by. @type {Record<string, string>} */
const COMMANDS = { grapple: 'KeyF', lock: 'Tab', target: 'KeyV', pause: 'KeyP', mute: 'KeyM', help: 'KeyH', hud: 'F10', fps: 'KeyG', arena: 'KeyN', mode: 'KeyB', drill: 'KeyY' };

/** Actions that can sit on a controller button */
const PAD_ACTIONS = ACTIONS.filter((a) => a.pad !== undefined).map((a) => a.id);

/** Keys with a fixed job in menus and on the result screens. */
const MENU_KEYS = new Set(['Enter', 'Escape', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4']);

export class InputManager {
  /** @param {HTMLElement} targetEl */
  constructor(targetEl) {
    this.targetEl = targetEl;
    /** Keys and mouse buttons held down, the buttons as `Mouse0` to `Mouse4`. @type {Set<string>} */
    this.keys = new Set();
    /** Controller buttons that were down on the last look. @type {Set<number>} */
    this._padDown = new Set();
    /** @type {Record<string, number>} */
    this.bufferedUntil = {};
    this.time = 0;

    this.moveX = 0;
    this.moveZ = 0;
    this.camYawDelta = 0;
    this.quadrantTurn = 0;

    this.mouseNdcX = 0;
    this.mouseNdcY = 0;
    this.hasMouse = false;
    this.mouseMoveAge = 99;

    this.braceHeld = false;
    this.chargeHeld = false;
    this.spaceHoldTime = 0;
    this._doubleTapSprint = false;
    /** @type {Record<string, number>} */
    this._lastDirTapAt = {};
    this.heavyHeld = false;
    this.heavyHoldTime = 0;
    this.lockedOn = false;
    this.usingGamepad = false;
    /** A menu has the controller, so its buttons do nothing in the fight. */
    this.padInMenu = false;
    this.combatInputCount = 0;

    /** @type {((code: string) => void) | null} */
    this.onSpecialKey = null;

    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.usingGamepad = false;
      if (e.code === 'Backquote') {
        e.preventDefault();
        if (this.onSpecialKey) this.onSpecialKey('Backquote');
        return;
      }
      const free = document.activeElement === document.body || document.activeElement === this.targetEl;
      if (free && actionOf(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      this.keys.add(e.code);
      this._press(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.heavyHeld = false;
    });

    this.targetEl.addEventListener('contextmenu', (e) => e.preventDefault());

    this.targetEl.addEventListener('mousedown', (e) => {
      this.usingGamepad = false;
      this._updateMouseNdc(e);
      // The middle button scrolls and the side buttons leave the page
      if (e.button === 1 || e.button > 2) e.preventDefault();
      this.keys.add(`Mouse${e.button}`);
      this._press(`Mouse${e.button}`);
    });

    window.addEventListener('mouseup', (e) => {
      const code = `Mouse${e.button}`;
      if (e.button > 2 && actionOf(code)) e.preventDefault();
      this.keys.delete(code);
    });

    window.addEventListener('mousemove', (e) => {
      this._updateMouseNdc(e);
    });

    window.addEventListener(
      'mousedown',
      (e) => {
        this._updateMouseNdc(e);
      },
      { passive: true }
    );

    this.targetEl.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) > 1) {
          TUNE.isoZoom = clamp((TUNE.isoZoom || 1.0) + Math.sign(e.deltaY) * 0.06, 0.7, 1.45);
          saveTune();
        }
      },
      { passive: true }
    );
  }

  /** @param {MouseEvent} e */
  _updateMouseNdc(e) {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.mouseNdcX = (e.clientX / w) * 2 - 1;
    this.mouseNdcY = -(e.clientY / h) * 2 + 1;
    this.hasMouse = true;
    this.mouseMoveAge = 0;
  }

  /** A key or mouse button went down. @param {string} code */
  _press(code) {
    const action = actionOf(code);
    if (action) this._act(action);
    if (MENU_KEYS.has(code)) this.onSpecialKey?.(code);
  }

  /** @param {string} action an action from `bindings.js` */
  _act(action) {
    for (const move of MOVES[action] || []) this.buffer(move);
    if (action === 'heavy') {
      this.heavyHeld = true;
      this.heavyHoldTime = 0;
    } else if (action === 'camL') this.quadrantTurn -= 1;
    else if (action === 'camR') this.quadrantTurn += 1;
    if (COMMANDS[action]) this.onSpecialKey?.(COMMANDS[action]);
  }

  /** Is a key or mouse button for this action down? @param {string} action */
  held(action) {
    return keysOf(action).some((code) => this.keys.has(code) || (code === 'ShiftLeft' && this.keys.has('ShiftRight')));
  }

  /** Held on the keyboard, mouse or controller. @param {string} action */
  holding(action) {
    return this.held(action) || this._padDown.has(padOf(action) ?? -1);
  }

  /** @param {string} action */
  buffer(action) {
    this.bufferedUntil[action] = this.time + BUFFER_SEC;
    this.combatInputCount++;
  }

  /** Check & optionally consume a buffered action. @param {string} action @param {boolean} [consume=true] */
  consume(action, consume = true) {
    const until = this.bufferedUntil[action] || -1;
    if (until >= this.time) {
      if (consume) this.bufferedUntil[action] = -1;
      return true;
    }
    return false;
  }

  /** Consume any queued 90° isometric camera rotation steps. */
  consumeQuadrantTurn() {
    const q = this.quadrantTurn;
    this.quadrantTurn = 0;
    return q;
  }

  /** @param {number} dt @param {boolean} [inHitstop=false] */
  update(dt, inHitstop = false) {
    if (!inHitstop) this.time += dt;
    let mx = 0;
    let mz = 0;
    if (this.held('left')) mx -= 1;
    if (this.held('right')) mx += 1;
    if (this.held('up')) mz += 1;
    if (this.held('down')) mz -= 1;

    let brace = this.held('brace');
    let sprint = this.held('sprint');
    let heavy = this.held('heavy');

    const gp = typeof navigator !== 'undefined' ? navigator.getGamepads?.()?.[0] : null;
    if (gp) {
      const live = !controlsScreen.open && !this.padInMenu;
      const stick = (/** @type {number} */ i) => (!controlsScreen.open && Math.abs(gp.axes[i]) > 0.18 ? gp.axes[i] : 0);
      const lx = stick(0);
      const ly = -stick(1);
      const rx = stick(2);
      const down = new Set(gp.buttons.flatMap((b, i) => (b?.pressed ? [i] : [])));
      if (lx || ly || rx || (down.size && !controlsScreen.open)) this.usingGamepad = true;
      if (live) {
        mx += lx;
        mz += ly;
      }
      if (rx) this.camYawDelta -= rx * 1.8 * dt;
      const padHeld = (/** @type {string} */ action) => live && down.has(padOf(action) ?? -1);
      brace ||= padHeld('brace');
      sprint ||= padHeld('sprint');
      heavy ||= padHeld('heavy');
      const fresh = (/** @type {number | undefined} */ i) => live && i !== undefined && down.has(i) && !this._padDown.has(i);
      for (const action of PAD_ACTIONS) if (fresh(padOf(action))) this._act(action);
      if (fresh(PAD_PAUSE)) this._act('pause');
      this._padDown = down;
    }

    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    this.moveX = mx;
    this.moveZ = mz;
    this.mouseMoveAge += dt;
    if (this.held('dash')) {
      this.spaceHoldTime += dt;
    } else {
      this.spaceHoldTime = 0;
    }
    this.braceHeld = brace;
    const ergonomicSprint = sprint || this.spaceHoldTime >= 0.42;
    // The sprint key sprints at once; holding the dash key for 0.42s flows into a run as well
    this.chargeHeld = ergonomicSprint && !brace && Math.hypot(this.moveX, this.moveZ) > 0.25;

    if (heavy) {
      this.heavyHeld = true;
      this.heavyHoldTime += dt;
    } else {
      this.heavyHeld = false;
      this.heavyHoldTime = 0;
    }
  }

  /** Programmatic injection for automated browser tests. @param {Partial<{moveX:number, moveZ:number, brace:boolean, sprint:boolean, action:string}>} cmd */
  inject(cmd) {
    if (typeof cmd.moveX === 'number') this.moveX = cmd.moveX;
    if (typeof cmd.moveZ === 'number') this.moveZ = cmd.moveZ;
    if (typeof cmd.brace === 'boolean') this.braceHeld = cmd.brace;
    if (typeof cmd.sprint === 'boolean') this.chargeHeld = cmd.sprint;
    if (cmd.action) this.buffer(cmd.action);
  }
}
