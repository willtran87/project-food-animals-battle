// @ts-check
/**
 * World label placement (`tests/label-audit.mjs`): labels never cover each other or a HUD panel, and stay near their target.
 */
import assert from 'node:assert/strict';
import { BUMP_WORD_GAP, WORD_GAP, isSoundWord } from '../src/combat/callout-words.js';
import { findClearSpot, placeLabel, settleLabels } from '../src/ui/hud-label-settle.js';
import { HudWorldOverlay } from '../src/ui/hud-world.js';

const W = 1600;
const H = 900;
const ABOVE = 'translate(-50%, -100%)';

/** @param {string} text @param {number} w @param {number} [h] */
const label = (text, w, h = 24) =>
  /** @type {any} */ ({ className: '', textContent: text, offsetWidth: w, offsetHeight: h, style: { transform: '', translate: '', display: 'block', visibility: '' }, classList: { contains: () => false } });

/** Where a label ended up on screen. @param {any} el */
function boxOf(el) {
  const [x, y] = el.style.translate.match(/-?[\d.]+px/g).map(parseFloat);
  return { left: x - el.offsetWidth / 2, right: x + el.offsetWidth / 2, top: y - el.offsetHeight, bottom: y };
}
/** @param {any} a @param {any} b */
const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

// A crowd of labels of very different widths around one spot, next to the rival cards
{
  const panel = { left: 0, top: 0, right: 400, bottom: 420 };
  const tags = [label('Glacier Parfait', 150), label('Tapioca Basilisk', 170), label('Butterback', 90)];
  const pops = [label('THOOM!! 60', 240, 30), label('55', 30), label('KRA-SHATTER!! 120', 230, 30), label('K.O.!! 110', 120, 30)];
  const all = [...tags, ...pops];
  all.forEach((el, i) => placeLabel(el, 330 + i * 12, 300 + (i % 3) * 8, ABOVE));
  settleLabels(tags, pops, [panel], W, H);
  const shown = all.filter((el) => el.style.visibility !== 'hidden');
  assert.ok(tags.every((el) => shown.includes(el)), 'Tags must always be shown');
  assert.ok(shown.length >= 6, `Pop-ups with room nearby must be shown (${shown.length} of ${all.length})`);
  for (const [i, a] of shown.entries()) {
    assert.ok(!overlap(boxOf(a), panel), `"${a.textContent}" must not cover the panel`);
    for (const b of shown.slice(i + 1)) assert.ok(!overlap(boxOf(a), boxOf(b)), `"${a.textContent}" must not cover "${b.textContent}"`);
  }
}

// A label with space to itself sits exactly on its target, and one that was moved returns there once the way is free
{
  const tag = label('Taro Hydra', 120);
  const other = label('Butterback', 120);
  placeLabel(other, 800, 450, ABOVE);
  placeLabel(tag, 800, 450, ABOVE);
  settleLabels([other, tag], [], [], W, H);
  assert.equal(other.style.translate, '800px 450px');
  assert.notEqual(tag.style.translate, '800px 450px');
  other.style.display = 'none';
  let last = Infinity;
  for (let i = 0; i < 40; i++) {
    settleLabels([other, tag], [], [], W, H);
    const off = Math.abs(boxOf(tag).bottom - 450);
    assert.ok(off <= last + 0.01, 'A freed label must drift back without jumping');
    last = off;
  }
  assert.equal(last, 0, 'A freed label must end on its target');
}

// Deep behind a panel a pop-up is left out rather than thrown across the screen; its slot shows the next pop-up normally
{
  const pop = label('88', 40);
  placeLabel(pop, 300, 300, ABOVE);
  settleLabels([], [pop], [{ left: 0, top: 0, right: 700, bottom: 700 }], W, H);
  assert.equal(pop.style.visibility, 'hidden');
  pop.textContent = '91';
  placeLabel(pop, 1100, 500, ABOVE);
  settleLabels([], [pop], [{ left: 0, top: 0, right: 700, bottom: 700 }], W, H);
  assert.equal(pop.style.visibility, '');
}

assert.deepEqual(findClearSpot({ left: 100, right: 140, top: 100, bottom: 120 }, [{ left: 90, right: 300, top: 90, bottom: 160 }], W, H, 400), { dx: 0, dy: -30 }, 'The shortest way out must win');

// Sound words are rationed, so a run through the city is not a string of CRASH! CRASH! CRASH!
{
  const el = () => /** @type {any} */ ({ style: {}, dataset: {}, textContent: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false } });
  const hud = /** @type {any} */ (new HudWorldOverlay({ floats: [], flankEl: el(), flankArrow: el(), flankText: el(), overTags: [], aimReticle: el(), aimReticleLbl: el(), edgeFlash: el() }));
  for (let i = 0; i < 6; i++) hud.structPopups.push({ active: false, wx: 0, wy: 0, wz: 0, age: 0, dur: 1, el: el() });
  const wait = (/** @type {number} */ dt) => hud.update({ player: { hitSeq: 0 }, rivals: [], hidden: true, dt });
  /** Does this text reach the screen? @param {string} text @param {number} [gap] */
  const shows = (text, gap) => {
    for (const p of hud.structPopups) p.active = false;
    hud.spawnStructPopup(0, 8, 0, text, '#ffffff', gap);
    return hud.structPopups.some((/** @type {any} */ p) => p.active);
  };
  assert.ok(shows('CRASH!', BUMP_WORD_GAP), 'The first building run into gets its word');
  wait(WORD_GAP + 0.1);
  assert.ok(!shows('BLAM!!', BUMP_WORD_GAP) && !shows('Strike x2!', BUMP_WORD_GAP), 'Running on into things stays quiet');
  assert.ok(shows('50% left') && shows('CAGE-FREE!! Nursery pen'), 'Text that tells the player something is never held back');
  assert.ok(shows('CRASH!'), 'A deliberate hit still gets its word soon after');
  assert.ok(!shows('SHRIKK!'), 'Deliberate hits do not stack words either');
  assert.ok(shows('SKREEECH!!', 0), 'A big one-off event always gets its word');
  wait(BUMP_WORD_GAP);
  assert.ok(shows('TIMBERRR!!', BUMP_WORD_GAP), 'After a quiet spell a bump gets a word again');
  hud.reset();
  assert.ok(shows('CRASH!', BUMP_WORD_GAP), 'A new fight starts fresh');
  // A long streak pays out every time but says so only now and then
  const p = /** @type {any} */ ({ isAlive: true, hitSeq: 0, boil: 0, stamina: 0, spec: { maxStamina: 100 }, x: 0, z: 0 });
  hud._lastPlayer = p;
  const smash = (/** @type {number} */ n) => {
    for (const s of hud.structPopups) s.active = false;
    hud.recordDemolitionEvent(n);
    return hud.structPopups.some((/** @type {any} */ s) => s.active && s.el.textContent.includes('boil up'));
  };
  assert.ok(smash(3) && p.boil === 6, 'The first streak says boil went up');
  assert.ok(!smash(2) && !smash(3) && p.boil === 22, 'Further steps still pay, without another pop-up');
  hud.update({ player: p, rivals: [], hidden: true, dt: BUMP_WORD_GAP });
  assert.ok(smash(4), 'A streak that goes on is mentioned again later');
  assert.ok(['KA-ZAP!!', 'KRA-THOOM!!'].every(isSoundWord) && !['12 in a row, boil up', '88'].some(isSoundWord));
}

console.log('Label audit passed: tags and pop-ups keep clear of each other and of the panels, and sound words are rationed.');
