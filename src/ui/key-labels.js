// @ts-check
/**
 * Names the player's own keys and buttons on screen (`src/ui/key-labels.js`).
 *  - `glyphs(isPad)`: the name of every control, for code that builds its own text.
 *  - `<kbd data-key="grapple">` is filled in by `fillKeyLabels`.
 *  - Story text names a key as `{grapple}`, or in comic lettering with the original key, such as "HOLD [F]"; `showKeys` puts in the current ones.
 */
import { ACTIONS, keyName, keysOf, onBindingsChange, padName, padOf } from '../core/bindings.js';

/** @typedef {Record<string, string>} Glyphs */

let version = 0;
let device = 'kb';
/** @type {{ kb?: Glyphs, pad?: Glyphs }} */
let cache = {};

/** @param {string[]} names */
const together = (names) => (names.every((n) => n.length === 1) ? names.join('') : names.join(' '));

/** @param {boolean} isPad @returns {Glyphs} */
function build(isPad) {
  /** @type {Glyphs} */
  const g = {};
  // Actions without a controller button keep showing their key
  for (const { id } of ACTIONS) g[id] = (isPad && padName(padOf(id))) || keyName(keysOf(id)[0]);
  g.move = isPad ? 'L-Stick' : together(['up', 'left', 'down', 'right'].map((id) => g[id]));
  g.cam = isPad ? 'R-Stick' : `${g.camL}/${g.camR}`;
  if (isPad) g.pause = 'Start';
  g.sig = `${isPad ? 'pad' : 'kb'}${version}`;
  return g;
}

/** @param {boolean} isPad */
export function glyphs(isPad) {
  return isPad ? (cache.pad ||= build(true)) : (cache.kb ||= build(false));
}

/** Story text names these original keys. @type {Record<string, string>} */
const WRITTEN = { WASD: 'move', LMB: 'light', RMB: 'heavy', C: 'sprint', E: 'breath', F: 'grapple', R: 'apex', T: 'assist', V: 'target', Shift: 'brace', Space: 'dash', Tab: 'lock' };
const KEY = `(?:${Object.keys(WRITTEN).join('|')})`;
const IN_BRACKETS = new RegExp(`\\[(${KEY}(?: ?(?:/|->) ?(?:${KEY}|HIT|SLAM))*)\\]`, 'g');

/** Put the current keys into story text. @param {string} text */
export function showKeys(text) {
  if (!/[[{]/.test(text)) return text;
  const g = glyphs(device === 'pad');
  return text.replace(/\{(\w+)\}/g, (all, id) => g[id] || all).replace(IN_BRACKETS, (_, inner) => `[${inner.replace(new RegExp(`\\b${KEY}\\b`, 'g'), (/** @type {string} */ k) => g[WRITTEN[k]])}]`);
}

/** The story panels whose text is written elsewhere, some of it every frame. */
const STORY_TEXT = ['camp-obj-main', 'camp-obj-leash', 'camp-obj-bonus', 'comic-cutin-text', 'comic-cutin-sub'];
/** @type {WeakMap<HTMLElement, { written: string, shown: string, sig: string }>} */
const texts = new WeakMap();

/** Write a story line with its keys already named, so `{grapple}` never shows. @param {HTMLElement} el @param {string} written */
export function writeStory(el, written) {
  const { sig } = glyphs(device === 'pad');
  const shown = showKeys(written);
  texts.set(el, { written, shown, sig });
  if (el.textContent !== shown) el.textContent = shown;
}

function showStoryKeys() {
  const { sig } = glyphs(device === 'pad');
  for (const id of STORY_TEXT) {
    const el = document.getElementById(id);
    if (!el) continue;
    const now = el.textContent || '';
    const last = texts.get(el);
    if (last && last.sig === sig && last.shown === now) continue;
    const written = last && last.shown === now ? last.written : now;
    const shown = showKeys(written);
    texts.set(el, { written, shown, sig });
    if (shown !== now) el.textContent = shown;
  }
}

/** Name keys for the device in use, and keep the story panels right. Called every frame. @param {boolean} isPad */
export function followDevice(isPad) {
  device = isPad ? 'pad' : 'kb';
  showStoryKeys();
  return glyphs(isPad);
}

/** Fill in every `<kbd data-key>`; `<kbd data-pad>` always shows the controller's button. */
export function fillKeyLabels() {
  if (typeof document === 'undefined') return;
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('kbd[data-key], kbd[data-pad]'))) {
    el.textContent = glyphs(Boolean(el.dataset.pad) || device === 'pad')[el.dataset.pad || el.dataset.key || ''];
  }
}

/** A key label that follows the player's settings. @param {string} id @param {boolean} [padOnly] */
export const kbd = (id, padOnly = false) => `<kbd data-${padOnly ? 'pad' : 'key'}="${id}">${glyphs(padOnly || device === 'pad')[id]}</kbd>`;

onBindingsChange(() => {
  version++;
  cache = {};
  fillKeyLabels();
});
