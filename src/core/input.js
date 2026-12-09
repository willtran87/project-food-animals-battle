// @ts-check
/**
 * Isometric Keyboard, Mouse-Cursor Aiming & Gamepad Input Manager (`src/core/input.js`).
 *  - Screen-relative isometric `WASD` movement & omnidirectional `[C]` / `[Ctrl]` Momentum Sprint.
 *  - `[Z]` / `[X]` (or `[` / `]`) 90° isometric quadrant rotation + mouse-wheel zoom bias.
 *  - Mouse-cursor NDC tracking (`mouseNdcX`, `mouseNdcY`) for unlocked ground-plane aiming alongside `[Tab]` Rival Lock-On.
 *  - ~240ms input buffer for responsive 3-hit combo chains, Surge Dash-Attacks, and Perfect-Brace Ripostes.
 */
import { TUNE, saveTune } from './tune.js';
import { clamp } from './util.js';

const BUFFER_SEC = 0.25;

export class InputManager {
  /** @param {HTMLElement} targetEl */
  constructor(targetEl) {
    this.targetEl = targetEl;
    /** @type {Set<string>} */
    this.keys = new Set();
    /** @type {Set<number>} */
    this.mouseBtns = new Set();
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
      if (e.code === 'Tab' || e.code === 'Space') {
        if (document.activeElement === document.body || document.activeElement === this.targetEl) {
          e.preventDefault();
        }
      }
      if (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD' || e.code.startsWith('Arrow')) {
        const prevTap = this._lastDirTapAt[e.code] || -9;
        if (this.time - prevTap <= 0.30) this._doubleTapSprint = true;
        this._lastDirTapAt[e.code] = this.time;
      }
      this.keys.add(e.code);
      this._triggerForKey(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseBtns.clear();
      this.heavyHeld = false;
    });

    this.targetEl.addEventListener('contextmenu', (e) => e.preventDefault());

    this.targetEl.addEventListener('mousedown', (e) => {
      this.usingGamepad = false;
      this._updateMouseNdc(e);
      this.mouseBtns.add(e.button);
      if (e.button === 0) this.buffer('light');
      else if (e.button === 2) {
        this.buffer('heavy');
        this.heavyHeld = true;
        this.heavyHoldTime = 0;
      } else if (e.button === 1) {
        e.preventDefault();
        this.lockedOn = !this.lockedOn;
        if (this.onSpecialKey) this.onSpecialKey('AimModeChanged');
      }
    });

    window.addEventListener('mouseup', (e) => {
      this.mouseBtns.delete(e.button);
      if (e.button === 2) this.heavyHeld = false;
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
  }

  /** @param {string} code */
  _triggerForKey(code) {
    switch (code) {
      case 'KeyJ':
        this.buffer('light');
        break;
      case 'KeyK':
        this.buffer('heavy');
        this.heavyHeld = true;
        this.heavyHoldTime = 0;
        break;
      case 'Space':
        this.buffer('heave');
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
      case 'KeyQ':
        this.buffer('brace_press');
        break;
      case 'KeyE':
        this.buffer('breath');
        break;
      case 'KeyF':
        this.buffer('clinch');
        this.buffer('power_exec');
        if (this.onSpecialKey) this.onSpecialKey('KeyF');
        break;
      case 'KeyR':
        this.buffer('apex');
        break;
      case 'KeyZ':
      case 'BracketLeft':
        this.quadrantTurn -= 1;
        break;
      case 'KeyX':
      case 'BracketRight':
        this.quadrantTurn += 1;
        break;
      case 'Tab':
        this.lockedOn = !this.lockedOn;
        if (this.onSpecialKey) {
          this.onSpecialKey('Tab');
          this.onSpecialKey('AimModeChanged');
        }
        break;
      case 'KeyL':
        this.lockedOn = !this.lockedOn;
        if (this.onSpecialKey) this.onSpecialKey('AimModeChanged');
        break;
      case 'KeyT':
        this.buffer('assist');
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
      case 'KeyB':
      case 'KeyN':
      case 'KeyV':
      case 'KeyH':
      case 'KeyM':
      case 'KeyP':
      case 'KeyG':
      case 'F10':
      case 'Enter':
      case 'Escape':
        if (this.onSpecialKey) this.onSpecialKey(code);
        break;
      default:
        break;
    }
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

  /** @param {number} dt */
  update(dt) {
    this.time += dt;
    let mx = 0;
    let mz = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz -= 1;

    let brace = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyQ');
    let sprint = this.keys.has('KeyC') || this.keys.has('ControlLeft');
    let padHeavy = false;

    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const gp = pads && pads[0];
      if (gp) {
        const lx = Math.abs(gp.axes[0]) > 0.18 ? gp.axes[0] : 0;
        const ly = Math.abs(gp.axes[1]) > 0.18 ? -gp.axes[1] : 0;
        const rx = Math.abs(gp.axes[2]) > 0.18 ? gp.axes[2] : 0;
        const anyBtn = gp.buttons.some((b) => b?.pressed);
        if (lx || ly || rx || anyBtn) {
          this.usingGamepad = true;
        }
        if (lx || ly) {
          mx += lx;
          mz += ly;
        }
        if (rx) this.camYawDelta -= rx * 1.8 * dt;
        if (gp.buttons[4]?.pressed) brace = true;
        if (gp.buttons[10]?.pressed) sprint = true;
        if (gp.buttons[7]?.pressed) padHeavy = true;
        this._edgePad(gp, 5, 'light');
        this._edgePad(gp, 7, 'heavy');
        this._edgePad(gp, 0, 'heave');
        this._edgePad(gp, 6, 'breath');
        this._edgePad(gp, 3, 'clinch');
        this._edgePad(gp, 3, 'power_exec');
        this._edgePad(gp, 1, 'apex');
        this._edgePadSpecial(gp, 11, () => {
          this.lockedOn = !this.lockedOn;
        });
        this._edgePadSpecial(gp, 9, () => {
          if (this.onSpecialKey) this.onSpecialKey('KeyP');
        });
      }
    }

    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    this.moveX = mx;
    this.moveZ = mz;
    if (len <= 0.18) {
      this._doubleTapSprint = false;
    }
    if (this.keys.has('Space')) {
      this.spaceHoldTime += dt;
    } else {
      this.spaceHoldTime = 0;
    }
    this.braceHeld = brace;
    const ergonomicSprint = sprint || this._doubleTapSprint || this.spaceHoldTime >= 0.20;
    // Allow omnidirectional isometric sprinting whenever moving (`len > 0.25`) via [C], Double-Tap WASD, or Hold [Space]!
    this.chargeHeld = ergonomicSprint && !brace && Math.hypot(this.moveX, this.moveZ) > 0.25;

    const kHeavy = this.mouseBtns.has(2) || this.keys.has('KeyK') || padHeavy;
    if (kHeavy) {
      this.heavyHeld = true;
      this.heavyHoldTime += dt;
    } else {
      this.heavyHeld = false;
      this.heavyHoldTime = 0;
    }
  }

  /** @param {Gamepad} gp @param {number} idx @param {string} action */
  _edgePad(gp, idx, action) {
    if (!this._padPrev) this._padPrev = {};
    const key = `${idx}_${action}`;
    const down = !!gp.buttons[idx]?.pressed;
    if (down && !this._padPrev[key]) {
      this.buffer(action);
    }
    this._padPrev[key] = down;
  }

  /** @param {Gamepad} gp @param {number} idx @param {() => void} fn */
  _edgePadSpecial(gp, idx, fn) {
    if (!this._padPrev) this._padPrev = {};
    const key = `sp_${idx}`;
    const down = !!gp.buttons[idx]?.pressed;
    if (down && !this._padPrev[key]) {
      fn();
    }
    this._padPrev[key] = down;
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
