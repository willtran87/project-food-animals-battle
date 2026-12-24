// @ts-check
/**
 * World label placement (`tests/label-audit.mjs`): labels never cover each other or a HUD panel, and stay near their target.
 */
import assert from 'node:assert/strict';
import { findClearSpot, placeLabel, settleLabels } from '../src/ui/hud-label-settle.js';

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
  const pops = [label('THOOM!! 60 TOPPLED', 240, 30), label('55', 30), label('KRA-SHATTER!! 120', 230, 30), label('K.O.!! 110', 120, 30)];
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

console.log('Label audit passed: tags and pop-ups keep clear of each other and of the panels.');
