// @ts-check
/**
 * Controls audit (`tests/controls-audit.mjs`): changing keys and buttons, what the game then hears, and what the screen says.
 */
import assert from 'node:assert/strict';

/** @type {Record<string, string>} */
const store = {};
/** @type {Record<string, Array<(e: any) => void>>} */
const heard = {};
const listen = (/** @type {string} */ type, /** @type {(e: any) => void} */ fn) => (heard[type] ||= []).push(fn);
/** @type {any} */
let gamepad = null;
const body = {};
const fake = /** @type {any} */ (globalThis);
fake.localStorage = { getItem: (/** @type {string} */ k) => store[k] ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => void (store[k] = v), removeItem: (/** @type {string} */ k) => void delete store[k] };
fake.window = { addEventListener: listen, innerWidth: 1600, innerHeight: 900 };
fake.document = { body, activeElement: body, getElementById: () => null, querySelectorAll: () => [] };
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [gamepad] }, configurable: true });

const B = await import('../src/core/bindings.js');
const { InputManager } = await import('../src/core/input.js');
const { followDevice, glyphs, showKeys } = await import('../src/ui/key-labels.js');

const input = new InputManager(/** @type {any} */ ({ addEventListener: listen }));
/** @type {string[]} */
let special = [];
input.onSpecialKey = (code) => void special.push(code);
const send = (/** @type {string} */ type, /** @type {any} */ e) => heard[type].forEach((fn) => fn({ preventDefault() {}, clientX: 0, clientY: 0, ...e }));
/** Press and let go of a key or `MouseN`; returns what the game heard. @param {string} code */
function tap(code) {
  input.bufferedUntil = {};
  special = [];
  const mouse = code.startsWith('Mouse');
  send(mouse ? 'mousedown' : 'keydown', mouse ? { button: Number(code[5]) } : { code });
  send(mouse ? 'mouseup' : 'keyup', mouse ? { button: Number(code[5]) } : { code });
  return [...Object.keys(input.bufferedUntil), ...special].join(' ');
}
/** Hold controller buttons for one step. @param {number[]} down */
function pad(...down) {
  input.bufferedUntil = {};
  special = [];
  gamepad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) };
  input.update(1 / 60);
  return [...Object.keys(input.bufferedUntil), ...special].join(' ');
}

// ---- The original controls still do what they did
const ORIGINAL = {
  KeyJ: 'light', Mouse0: 'light', KeyK: 'heavy', Mouse2: 'heavy', Space: 'heave', ShiftLeft: 'brace_press', ShiftRight: 'brace_press', KeyQ: 'brace_press',
  KeyE: 'breath', KeyF: 'clinch power_exec KeyF', KeyR: 'apex KeyR', KeyT: 'assist', Tab: 'Tab', KeyL: 'Tab', Mouse1: 'Tab', KeyV: 'KeyV', KeyP: 'KeyP', Escape: 'Escape', Enter: 'Enter',
  KeyM: 'KeyM', KeyH: 'KeyH', KeyG: 'KeyG', F10: 'F10', KeyN: 'KeyN', KeyB: 'KeyB', Digit1: 'Digit1', Digit4: 'Digit4', KeyY: 'KeyY', KeyU: '',
};
for (const [code, does] of Object.entries(ORIGINAL)) assert.equal(tap(code), does, `${code} must do its original job`);
const PAD = { 0: 'heave', 1: 'apex', 2: 'assist', 3: 'clinch power_exec KeyF', 4: 'brace_press', 5: 'light', 6: 'breath', 7: 'heavy', 9: 'KeyP', 11: 'Tab', 12: 'KeyY', 15: 'KeyV' };
for (const [button, does] of Object.entries(PAD)) {
  assert.equal(pad(Number(button)), does, `Controller button ${B.padName(Number(button))} must do its job`);
  assert.equal(pad(Number(button)), '', 'Holding a button must not repeat it');
  pad();
}
for (const a of B.ACTIONS.filter((x) => x.group === 'fight')) assert.ok(a.pad !== undefined, `${a.label} must have a controller button`);

assert.ok(!B.ACTIONS.some((a) => a.keys.some((k) => k.startsWith('Control'))), 'Ctrl with W closes the tab, so no original control may use it');

// ---- "Hold" works on every device
{
  const held = Object.assign(Object.create(InputManager.prototype), { keys: new Set(), _padDown: new Set() });
  assert.equal(held.holding('grapple'), false);
  held._padDown.add(B.padOf('grapple'));
  assert.equal(held.holding('grapple'), true, 'holding a control must count on a controller');
  held._padDown.clear();
  held.keys.add(B.keysOf('grapple')[0]);
  assert.equal(held.holding('grapple'), true);
}

// ---- Moving, sprinting and blocking follow the keys that are held
const hold = (/** @type {string[]} */ ...codes) => {
  gamepad = null;
  codes.forEach((code) => send('keydown', { code }));
  input.update(1 / 60);
  codes.forEach((code) => send('keyup', { code }));
  return { x: Math.sign(input.moveX), z: Math.sign(input.moveZ), sprint: input.chargeHeld, block: input.braceHeld };
};
assert.deepEqual(hold('KeyW', 'KeyC'), { x: 0, z: 1, sprint: true, block: false });
assert.deepEqual(hold('ArrowLeft', 'ShiftRight'), { x: -1, z: 0, sprint: false, block: true });

// ---- A key in use swaps with the one it replaces, and nothing is ever left without a key
assert.deepEqual(B.rebind('breath', 0, 'KeyF'), { ok: true, swapped: 'grapple' });
assert.deepEqual([tap('KeyF'), tap('KeyE')], ['breath', 'clinch power_exec KeyF'], 'Swapped keys must trade jobs');
assert.deepEqual(B.rebind('dash', 1, 'KeyT'), { ok: false, only: 'assist' }, 'A spare slot must not take another action’s only key');
assert.deepEqual(B.rebind('dash', 1, 'KeyJ'), { ok: true, swapped: 'light' });
assert.deepEqual([B.keysOf('dash'), B.keysOf('light')], [['Space', 'KeyJ'], ['Mouse0']]);
assert.deepEqual(B.rebind('light', 0, 'KeyU'), { ok: true, swapped: undefined });
assert.deepEqual([tap('KeyU'), tap('Mouse0')], ['light', ''], 'A replaced key must stop working');
assert.deepEqual(B.rebind('up', 0, 'KeyL').ok && tap('KeyL'), '', 'The spare lock-on key must give way to a chosen one');
for (const code of ['Escape', 'Enter', 'Backquote', 'Digit2', 'F5', 'F12', 'MetaLeft', 'AltLeft']) assert.equal(B.rebind('light', 0, code).ok, false, `${code} must stay free for menus and the browser`);
assert.ok(B.unbind('dash', 1) && !B.unbind('dash', 0), 'The last key of an action must stay');
assert.deepEqual(hold('KeyL'), { x: 0, z: 1, sprint: false, block: false }, 'Moving must follow a changed key');

assert.deepEqual(B.rebindPad('assist', 3), { ok: true, swapped: 'grapple' });
assert.equal(pad(3), 'assist');
pad();
assert.equal(pad(2), 'clinch power_exec KeyF');
pad();
assert.equal(B.rebindPad('assist', B.PAD_PAUSE).ok, false, 'Start must always pause');

// ---- What the screen says
assert.deepEqual([glyphs(false).breath, glyphs(false).grapple, glyphs(false).move, glyphs(true).assist], ['F', 'E', 'LASD', 'Y']);
assert.equal(showKeys('[F / HIT] SHAKE TREE'), '[E / HIT] SHAKE TREE');
assert.equal(showKeys('[LMB -> RMB] Sweep, [E] Breath, [184-YR TIMER]'), '[U -> RMB] Sweep, [F] Breath, [184-YR TIMER]');
followDevice(true);
assert.equal(showKeys('HOLD WITH [T] HERD SHIELD'), 'HOLD WITH [Y] HERD SHIELD', 'Story text must name controller buttons too');
followDevice(false);
B.setLayout([['KeyL', 'l'], ['KeyA', 'q'], ['KeyS', 's'], ['KeyD', 'd'], ['IntlBackslash', '<']]);
assert.equal(glyphs(false).move, 'LQSD', 'Labels must follow the player’s own keyboard');
assert.ok(!B.keyName('IntlBackslash').includes('<'), 'A key name must never contain markup');

// ---- While the Controls screen is open, a controller does nothing in the game
B.controlsScreen.open = true;
assert.equal(pad(0, 9), '', 'Buttons must not reach the game behind the Controls screen');
B.controlsScreen.open = false;
assert.equal(pad(0, 9), '', 'A button still held when it closes must not fire');
pad();
assert.equal(pad(0), 'heave');

// ---- Choices are kept, a damaged save is ignored, and a reset clears it
const saved = JSON.parse(Object.values(store)[0]);
const KEY = Object.keys(store)[0];
const again = async (/** @type {string} */ tag) => import(`../src/core/bindings.js?${tag}`);
assert.deepEqual((await again('kept')).keysOf('breath'), ['KeyF'], 'A changed key must still be there next time');
for (const [tag, spoil] of /** @type {Array<[string, (s: any) => any]>} */ ([
  ['twice', (s) => ({ ...s, keys: { ...s.keys, breath: ['KeyT'] } })],
  ['none', (s) => ({ ...s, keys: { ...s.keys, breath: [] } })],
  ['markup', (s) => ({ ...s, keys: { ...s.keys, breath: ['<img>'] } })],
  ['old', () => ({ keys: {} })],
])) {
  store[KEY] = JSON.stringify(spoil(saved));
  assert.deepEqual((await again(tag)).keysOf('breath'), ['KeyE'], `A damaged save (${tag}) must fall back to the original keys`);
}
// Controls saved before an action existed are kept, and the new action takes its usual key only if that is free
for (const [tag, mine] of /** @type {Array<[string, Record<string, string[]>]>} */ ([['newer', {}], ['newer-taken', { light: ['KeyY'] }]])) {
  const older = JSON.parse(JSON.stringify(saved));
  delete older.keys.drill;
  delete older.pad.drill;
  Object.assign(older.keys, mine);
  store[KEY] = JSON.stringify(older);
  const now = await again(tag);
  assert.deepEqual([now.keysOf('breath'), now.padOf('assist')], [['KeyF'], 3], `The player's own controls must outlive an update (${tag})`);
  assert.equal(now.keysOf('drill').length, 1);
  assert.equal(now.keysOf('drill')[0] === 'KeyY', tag === 'newer');
  assert.equal(now.padOf('drill'), 12);
}
B.resetBindings();
assert.ok(B.isDefault() && !(KEY in store), 'Reset must bring back every original control');
assert.equal(tap('KeyE'), 'breath');

console.log(`Controls audit passed: ${Object.keys(ORIGINAL).length} keys and ${Object.keys(PAD).length} controller buttons checked.`);
