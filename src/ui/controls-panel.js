// @ts-check
/**
 * Controls screen (`src/ui/controls-panel.js`): change any key, mouse button or controller button.
 * Any element with `data-open-controls` opens it. While it is open, no input reaches the game or the menu behind it.
 */
import { ACTIONS, PAD_PAUSE, SLOTS, controlsScreen, isDefault, keyName, keysOf, labelOf, onBindingsChange, padName, padOf, rebind, rebindPad, resetBindings, unbind } from '../core/bindings.js';

const HINT = 'Pick a key to change it. If the new key is in use, the two swap.';
const GROUPS = /** @type {const} */ ([['fight', 'Fighting'], ['other', 'Game'], ['move', 'Moving and aiming']]);
/** Controller inputs that cannot be changed. @type {Record<string, string>} */
const FIXED_PAD = { up: 'Left stick', left: 'Left stick', down: 'Left stick', right: 'Left stick', camL: 'Right stick', camR: 'Right stick', pause: 'Start' };

/** @returns {number[]} the buttons held on the first controller */
const padHeld = () => navigator.getGamepads?.()?.[0]?.buttons.flatMap((b, i) => (b.pressed ? [i] : [])) || [];

export class ControlsPanel {
  /** @param {HTMLElement} root */
  constructor(root) {
    this.root = root;
    /** @type {() => void} */
    this.onOpen = () => {};
    /** The slot waiting for a key; slot -1 is the controller. @type {{ id: string, slot: number } | null} */
    this.waiting = null;
    /** The mouse press that chose a button must not also click what is under it. */
    this._eatClick = false;
    /** @type {Set<number>} */
    this._padBefore = new Set();
    /** @type {HTMLElement | null} */
    this._cameFrom = null;

    this.el = document.createElement('div');
    this.el.className = 'controls-screen';
    this.el.hidden = true;
    root.appendChild(this.el);
    this.el.innerHTML = `
      <div class="controls-box" role="dialog" aria-modal="true" aria-labelledby="controls-title">
        <div class="tune-title"><span id="controls-title">Controls</span><button class="ui-btn" data-ctl="close">Done</button></div>
        <div class="controls-groups"></div>
        <div class="controls-foot"><span id="controls-status" role="status"></span><button class="ui-btn" data-ctl="reset">Reset controls</button></div>
      </div>`;
    this.elGroups = /** @type {HTMLElement} */ (this.el.querySelector('.controls-groups'));
    this.elStatus = /** @type {HTMLElement} */ (this.el.querySelector('#controls-status'));
    this.elReset = /** @type {HTMLButtonElement} */ (this.el.querySelector('[data-ctl="reset"]'));
    this._bind();
    onBindingsChange(() => this._render());
  }

  get isOpen() {
    return controlsScreen.open;
  }

  open() {
    if (this.isOpen) return;
    this._cameFrom = /** @type {HTMLElement | null} */ (document.activeElement);
    this.onOpen();
    if (!this.el.isConnected) this.root.appendChild(this.el);
    controlsScreen.open = true;
    this.el.hidden = false;
    this._say(HINT);
    this._render();
    /** @type {HTMLElement} */ (this.el.querySelector('[data-ctl="close"]')).focus();
  }

  close() {
    this.waiting = null;
    controlsScreen.open = false;
    this.el.hidden = true;
    // A button that keeps focus would also react to Space in the fight
    if (this._cameFrom?.offsetParent) this._cameFrom.focus();
    else /** @type {HTMLElement | null} */ (document.activeElement)?.blur();
  }

  /** @param {string} text @param {boolean} [refused] */
  _say(text, refused = false) {
    this.elStatus.textContent = text;
    this.elStatus.classList.toggle('refused', refused);
  }

  _render() {
    if (!this.isOpen) return;
    const w = this.waiting;
    const cell = (/** @type {string} */ id, /** @type {number} */ slot, /** @type {string} */ name) => {
      const on = w?.id === id && w.slot === slot;
      const what = slot < 0 ? 'controller' : slot ? 'second key' : 'key';
      return `<button class="ui-btn bind-btn${on ? ' waiting' : ''}${name ? '' : ' empty'}" data-bind="${id}" data-slot="${slot}" aria-label="${labelOf(id)}, ${what}: ${name || 'none'}">${on ? 'Press…' : name || 'Add'}</button>`;
    };
    const row = (/** @type {import('../core/bindings.js').Action} */ a) => {
      const pad = a.pad === undefined ? `<span class="bind-fixed">${FIXED_PAD[a.id] || ''}</span>` : cell(a.id, -1, padName(padOf(a.id)));
      const keys = Array.from({ length: SLOTS }, (_, i) => cell(a.id, i, keyName(keysOf(a.id)[i])));
      return `<span class="bind-name">${a.label}</span>${keys.join('')}${pad}`;
    };
    this.elGroups.innerHTML = GROUPS.map(
      ([id, title]) => `<section class="controls-group" data-group="${id}">
        <h3>${title}</h3><span class="bind-head keys">Keys and mouse</span><span class="bind-head">Controller</span>
        ${ACTIONS.filter((a) => a.group === id).map(row).join('')}
      </section>`
    ).join('');
    this.elReset.disabled = isDefault();
    if (this._focus) /** @type {HTMLElement | null} */ (this.elGroups.querySelector(this._focus))?.focus();
  }

  /** @param {string} id @param {number} slot */
  _wait(id, slot) {
    this.waiting = { id, slot };
    this._focus = `[data-bind="${id}"][data-slot="${slot}"]`;
    const empty = slot === 1 && keysOf(id)[1] ? ' Delete leaves it empty.' : '';
    const quit = document.body.classList.contains('using-pad') ? 'B' : 'Esc';
    this._say(slot < 0 ? `Press a controller button for “${labelOf(id)}”. Esc cancels.` : `Press a key or mouse button for “${labelOf(id)}”. ${quit} cancels.${empty}`);
    this._render();
    if (slot < 0) {
      this._padBefore = new Set(padHeld());
      this._watchPad();
    }
  }

  _cancel() {
    this.waiting = null;
    this._say(HINT);
    this._render();
  }

  _watchPad() {
    if (!this.waiting || this.waiting.slot >= 0) return;
    const now = padHeld();
    const hit = now.find((b) => !this._padBefore.has(b));
    this._padBefore = new Set(now);
    if (hit === undefined) {
      requestAnimationFrame(() => this._watchPad());
      return;
    }
    const { id } = this.waiting;
    const was = padName(padOf(id));
    this.waiting = null;
    const r = rebindPad(id, hit);
    if (r.ok) this._done(id, padName(hit), r.swapped, was);
    else {
      this._say(hit === PAD_PAUSE ? 'Start always pauses the game. Pick another button.' : 'That button can’t be used. Pick another one.', true);
      this._render();
    }
  }

  /** @param {string} code */
  _take(code) {
    if (!this.waiting) return;
    const { id, slot } = this.waiting;
    this.waiting = null;
    if (code === 'Delete' && slot === 1 && unbind(id, slot)) {
      this._say(`“${labelOf(id)}” now has one key, ${keyName(keysOf(id)[0])}.`);
      return;
    }
    const was = keyName(keysOf(id)[slot]);
    const r = rebind(id, slot, code);
    if (r.ok) this._done(id, keyName(code === 'ShiftRight' ? 'ShiftLeft' : code), r.swapped, was);
    else {
      this._say(r.only ? `${keyName(code)} is the only key for “${labelOf(r.only)}”. Give that another key first.` : `${keyName(code)} is used by menus or the browser. Pick another key.`, true);
      this._render();
    }
  }

  /** @param {string} id @param {string} name @param {string | undefined} swapped @param {string} was */
  _done(id, name, swapped, was) {
    const other = !swapped ? '' : was ? ` “${labelOf(swapped)}” moved to ${was}.` : ` “${labelOf(swapped)}” no longer uses it.`;
    this._say(`“${labelOf(id)}” is now ${name}.${other}`);
    this._render();
  }

  _bind() {
    document.addEventListener('click', (e) => {
      if (/** @type {HTMLElement} */ (e.target).closest?.('[data-open-controls]')) this.open();
    });

    // Registered before the menus' own listeners, so a key pressed here goes nowhere else
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.isOpen) return;
        e.stopImmediatePropagation();
        if (this.waiting) {
          e.preventDefault();
          if (e.repeat) return;
          if (e.code === 'Escape') this._cancel();
          else if (this.waiting.slot >= 0) this._take(e.code);
        } else if (e.code === 'Escape') {
          e.preventDefault();
          this.close();
        } else if (e.code === 'Tab') this._keepFocus(e);
      },
      true
    );

    window.addEventListener(
      'mousedown',
      (e) => {
        if (!this.isOpen || !this.waiting) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this._eatClick = true;
        if (this.waiting.slot >= 0) this._take(`Mouse${e.button}`);
        else this._cancel();
      },
      true
    );
    window.addEventListener(
      'mouseup',
      (e) => {
        if (!this._eatClick) return;
        e.preventDefault();
        setTimeout(() => (this._eatClick = false), 0);
      },
      true
    );
    for (const type of ['click', 'auxclick', 'contextmenu']) {
      window.addEventListener(
        type,
        (e) => {
          if (type === 'contextmenu' ? !this.isOpen : !this._eatClick) return;
          e.preventDefault();
          e.stopImmediatePropagation();
        },
        true
      );
    }

    this.el.addEventListener('click', (e) => {
      const btn = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('button'));
      if (btn?.dataset.bind) this._wait(btn.dataset.bind, Number(btn.dataset.slot));
      else if (btn?.dataset.ctl === 'close' || e.target === this.el) this.close();
      else if (btn?.dataset.ctl === 'reset') {
        this._focus = '';
        resetBindings();
        this._say('All controls are back to the originals.');
        /** @type {HTMLElement} */ (this.el.querySelector('[data-ctl="close"]')).focus();
      }
    });
  }

  /** Tab goes round inside the screen, not into the menu behind it. @param {KeyboardEvent} e */
  _keepFocus(e) {
    const all = /** @type {HTMLElement[]} */ ([...this.el.querySelectorAll('button:not(:disabled)')]);
    const edge = e.shiftKey ? all[0] : all[all.length - 1];
    if (document.activeElement !== edge && this.el.contains(document.activeElement)) return;
    e.preventDefault();
    (e.shiftKey ? all[all.length - 1] : all[0]).focus();
  }
}
