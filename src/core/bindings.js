// @ts-check
/**
 * Which key, mouse button or controller button does what (`src/core/bindings.js`).
 * `input.js` acts on these, `src/ui/key-labels.js` names them on screen, and players change them in
 * Settings. Every action always keeps at least one key: taking a key in use swaps the two.
 */

/** @typedef {{ id: string, label: string, group: 'move' | 'fight' | 'other', keys: string[], pad?: number }} Action */

/** Ctrl is left out on purpose: together with W it closes the browser tab. @type {Action[]} */
export const ACTIONS = [
  { id: 'up', label: 'Move up', group: 'move', keys: ['KeyW', 'ArrowUp'] },
  { id: 'left', label: 'Move left', group: 'move', keys: ['KeyA', 'ArrowLeft'] },
  { id: 'down', label: 'Move down', group: 'move', keys: ['KeyS', 'ArrowDown'] },
  { id: 'right', label: 'Move right', group: 'move', keys: ['KeyD', 'ArrowRight'] },
  { id: 'sprint', label: 'Sprint', group: 'move', keys: ['KeyC'], pad: 10 },
  { id: 'camL', label: 'Turn camera', group: 'move', keys: ['KeyZ', 'BracketLeft'] },
  { id: 'camR', label: 'Turn camera back', group: 'move', keys: ['KeyX', 'BracketRight'] },
  { id: 'lock', label: 'Lock on or free aim', group: 'move', keys: ['Tab', 'Mouse1'], pad: 11 },
  { id: 'target', label: 'Switch target', group: 'move', keys: ['KeyV'], pad: 15 },
  { id: 'light', label: 'Attack', group: 'fight', keys: ['Mouse0', 'KeyJ'], pad: 5 },
  { id: 'heavy', label: 'Heavy attack', group: 'fight', keys: ['Mouse2', 'KeyK'], pad: 7 },
  { id: 'brace', label: 'Block and parry', group: 'fight', keys: ['ShiftLeft', 'KeyQ'], pad: 4 },
  { id: 'dash', label: 'Dash', group: 'fight', keys: ['Space'], pad: 0 },
  { id: 'breath', label: 'Breath', group: 'fight', keys: ['KeyE'], pad: 6 },
  { id: 'grapple', label: 'Grapple and throw', group: 'fight', keys: ['KeyF'], pad: 3 },
  { id: 'apex', label: 'Finisher', group: 'fight', keys: ['KeyR'], pad: 1 },
  { id: 'assist', label: 'Companion or herd shield', group: 'fight', keys: ['KeyT'], pad: 2 },
  { id: 'pause', label: 'Pause', group: 'other', keys: ['KeyP'] },
  { id: 'mute', label: 'Sound on or off', group: 'other', keys: ['KeyM'] },
  { id: 'help', label: 'Show the controls', group: 'other', keys: ['KeyH'] },
  { id: 'hud', label: 'Change the display', group: 'other', keys: ['F10'] },
  { id: 'fps', label: 'Frame rate', group: 'other', keys: ['KeyG'] },
  { id: 'arena', label: 'Next stage', group: 'other', keys: ['KeyN'] },
  { id: 'mode', label: 'Duel or 4-way brawl', group: 'other', keys: ['KeyB'] },
  { id: 'drill', label: 'Practice: change the rival', group: 'other', keys: ['KeyY'], pad: 12 },
];

/** Keys an action may have, and the slots the Controls screen shows */
export const SLOTS = 2;
/** The controller's Start button always pauses */
export const PAD_PAUSE = 9;

/** Old extra keys that still work until the player gives them a job. @type {Record<string, string>} */
const SPARE = { KeyL: 'lock' };

/** Keys that menus or the browser need. */
const TAKEN = /^(Escape|Enter|NumpadEnter|Backquote|Digit[1-4]|Meta.*|Alt.*|ContextMenu|F([1-9]|1[12]))$/;

const STORAGE_KEY = 'kaiju-food-battle-controls-v1';

/** @type {Record<string, string[]>} */
let keys = {};
/** @type {Record<string, number>} */
let pad = {};
/** @type {Map<string, string>} */
const byKey = new Map();
/** @type {Set<() => void>} */
const listeners = new Set();
/** The letters printed on this player's keyboard, where the browser can tell. @type {Record<string, string>} */
const printed = {};

/** While the Controls screen is open, no key or button reaches the game. */
export const controlsScreen = { open: false };

/** Run `fn` whenever a key changes. @param {() => void} fn */
export function onBindingsChange(fn) {
  listeners.add(fn);
}

function changed() {
  byKey.clear();
  for (const [code, id] of Object.entries(SPARE)) byKey.set(code, id);
  for (const { id } of ACTIONS) for (const code of keys[id]) byKey.set(code, id);
  for (const fn of listeners) fn();
}

function save() {
  try {
    if (isDefault()) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify({ keys, pad }));
  } catch {
    /* the change still lasts until the page closes */
  }
}

function setDefaults() {
  keys = Object.fromEntries(ACTIONS.map((a) => [a.id, [...a.keys]]));
  pad = Object.fromEntries(ACTIONS.flatMap((a) => (a.pad === undefined ? [] : [[a.id, a.pad]])));
}

export function resetBindings() {
  setDefaults();
  save();
  changed();
}

export function isDefault() {
  return ACTIONS.every((a) => a.keys.join() === keys[a.id].join() && a.pad === pad[a.id]);
}

/** Both Shift keys count as one. @param {string} code */
const norm = (code) => (code === 'ShiftRight' ? 'ShiftLeft' : code);

/** @param {string} code a key's `code`, or `Mouse0` to `Mouse4` */
export const actionOf = (code) => byKey.get(norm(code));

/** @param {string} id */
export const keysOf = (id) => keys[id];

/** The controller button for an action, or undefined. @param {string} id @returns {number | undefined} */
export const padOf = (id) => pad[id];

/** @param {string} id */
export const labelOf = (id) => ACTIONS.find((a) => a.id === id)?.label || id;

/**
 * Give an action a key. A key already in use changes places with the one it replaces.
 * @param {string} id @param {number} slot @param {string} rawCode
 * @returns {{ ok: boolean, swapped?: string, only?: string }} `only`: the action that would be left with no key
 */
export function rebind(id, slot, rawCode) {
  const code = norm(rawCode);
  if (TAKEN.test(code)) return { ok: false };
  const mine = keys[id];
  const at = Math.min(slot, mine.length);
  const old = mine[at];
  if (old === code) return { ok: true };
  const other = ACTIONS.find((a) => keys[a.id].includes(code))?.id;
  if (other === id) {
    // Already this action's other key: put it first or second, as asked
    mine.reverse();
  } else {
    if (other) {
      const theirs = keys[other];
      if (!old && theirs.length === 1) return { ok: false, only: other };
      if (old) theirs[theirs.indexOf(code)] = old;
      else theirs.splice(theirs.indexOf(code), 1);
    }
    mine[at] = code;
  }
  save();
  changed();
  return { ok: true, swapped: other === id ? undefined : other };
}

/** Take away an action's key, unless it is the only one. @param {string} id @param {number} slot */
export function unbind(id, slot) {
  if (keys[id].length < 2 || !keys[id][slot]) return false;
  keys[id].splice(slot, 1);
  save();
  changed();
  return true;
}

/** Give an action a controller button; the two actions swap. @param {string} id @param {number} button @returns {{ ok: boolean, swapped?: string }} */
export function rebindPad(id, button) {
  if (button === PAD_PAUSE || !PAD_NAMES[button]) return { ok: false };
  if (pad[id] === button) return { ok: true };
  const other = Object.keys(pad).find((k) => pad[k] === button);
  if (other) pad[other] = pad[id];
  pad[id] = button;
  save();
  changed();
  return { ok: true, swapped: other };
}

const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Start', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];

/** @param {number | undefined} button */
export const padName = (button) => (button === undefined ? '' : PAD_NAMES[button] || '');

/** @type {Record<string, string>} */
const KEY_NAMES = {
  Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5',
  ShiftLeft: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', CapsLock: 'Caps',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  Delete: 'Del', Insert: 'Ins', PageUp: 'PgUp', PageDown: 'PgDn',
  BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
};

/** What a key is called on screen. Never contains markup. @param {string | undefined} code */
export function keyName(code) {
  if (!code) return '';
  const name = printed[code] || KEY_NAMES[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
  return name === '<' ? 'Less than' : name === '&' ? 'And' : name;
}

/** Learn what is printed on the keys, so a French keyboard says ZQSD. @param {Iterable<[string, string]>} layout */
export function setLayout(layout) {
  for (const [code, char] of layout) if (char.trim()) printed[code] = char.toUpperCase();
  changed();
}

/** Give an action that is newer than the player's saved set its usual key and button, or a free one. @param {any} saved */
function addNewActions(saved) {
  const used = new Set(Object.values(saved.keys).flat());
  const usedPad = new Set(Object.values(saved.pad));
  for (const a of ACTIONS) {
    if (!saved.keys[a.id]) {
      const own = a.keys.filter((k) => !used.has(k));
      saved.keys[a.id] = own.length ? own : [[...'YUIOGHNML'].map((c) => `Key${c}`).find((k) => !used.has(k))];
      for (const k of saved.keys[a.id]) used.add(k);
    }
    if (a.pad !== undefined && saved.pad[a.id] === undefined) {
      saved.pad[a.id] = [a.pad, 12, 13, 14, 8].find((b) => !usedPad.has(b));
      usedPad.add(saved.pad[a.id]);
    }
  }
}

/** A saved set is used only if it is complete: every action has a key, and no key has two jobs. */
function load() {
  setDefaults();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved) return;
    addNewActions(saved);
    const allKeys = ACTIONS.flatMap((a) => saved.keys[a.id]);
    const allPad = ACTIONS.filter((a) => a.pad !== undefined).map((a) => saved.pad[a.id]);
    const whole =
      ACTIONS.every((a) => saved.keys[a.id].length >= 1 && saved.keys[a.id].length <= SLOTS) &&
      allKeys.every((c) => typeof c === 'string' && /^\w+$/.test(c) && !TAKEN.test(c)) &&
      allPad.every((b) => b !== PAD_PAUSE && PAD_NAMES[b]) &&
      new Set(allKeys).size === allKeys.length &&
      new Set(allPad).size === allPad.length;
    if (!whole) return;
    for (const a of ACTIONS) {
      keys[a.id] = [...saved.keys[a.id]];
      if (a.pad !== undefined) pad[a.id] = saved.pad[a.id];
    }
  } catch {
    /* no storage, or an unreadable save: keep the defaults */
  }
}

load();
changed();
/** @type {any} */ (globalThis.navigator)?.keyboard?.getLayoutMap?.().then(setLayout, () => {});
