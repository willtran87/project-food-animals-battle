// @ts-check
/** Side story scripts and saved progress (`tests/side-stories.test.mjs`). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARENA_SPECS } from '../src/world/arenas.js';
import { SIDE_STORY_META, clearSideProgress, loadSideProgress, recordSideChapter } from '../src/campaign/side-save.js';
import { YETI_STORY } from '../src/campaign/side-story-yeti.js';
import { MANTIS_STORY } from '../src/campaign/side-story-mantis.js';
import { HYDRA_STORY } from '../src/campaign/side-story-hydra.js';

/** @type {Record<string, import('../src/campaign/side-story-kit.js').SideChapter[]>} */
const STORIES = { yogurt_yeti: YETI_STORY, melon_mint_mantis: MANTIS_STORY, boba_basilisk: HYDRA_STORY };

// ---- Every chapter can be finished, and nothing in it is missing
const ids = new Set();
/** @type {Map<string, string>} */
const lines = new Map();
for (const [titan, story] of Object.entries(STORIES)) {
  const meta = SIDE_STORY_META[titan];
  assert.equal(story.length, meta.chapters.length, `${titan}: script and chapter list must match`);
  story.forEach((ch, i) => {
    const at = `${titan} chapter ${i + 1}`;
    const arena = ARENA_SPECS[meta.chapters[i].arenaId];
    assert.ok(arena, `${at}: unknown stage`);
    const buildings = /** @type {any[]} */ (arena.buildings || []);
    let rival = '';
    for (const st of ch.stages) {
      if (st.rival) {
        assert.notEqual(st.rival.id, titan, `${at}: a titan cannot fight themselves`);
        rival = st.rival.id;
      }
      const goal = st.goal.replace('{n}', '10').replace('{t}', '10').replace('{s}', '45');
      assert.ok(goal.length <= 48, `${at}: the goal will not fit on one line: "${goal}"`);
      if (st.type === 'smash') {
        assert.ok(buildings.length, `${at}: the stage lists no buildings`);
        const found = buildings.filter((b) => st.kinds?.includes(b.kind)).length;
        assert.ok(found >= (st.count || 1), `${at}: needs ${st.count} of ${st.kinds}, the stage has ${found}`);
        assert.ok((st.steps?.length || 0) <= (st.count || 1), `${at}: more lines than targets`);
      }
      if (st.type === 'duel' || st.type === 'hold' || st.at === 'rival') assert.ok(rival, `${at}: ${st.type} needs a rival`);
      if (st.type === 'hold' || st.type === 'stand') assert.ok((st.seconds || 0) > 0, `${at}: ${st.type} needs a time`);
      if (st.type === 'stand') assert.ok(st.at && st.radius && st.beacon, `${at}: a place to stand needs a spot, a size and a marker`);
      if (st.type === 'wave') assert.ok(st.wave?.length, `${at}: an empty wave`);
      for (const w of st.wave || []) assert.ok(!ch.allies?.includes(w.id), `${at}: ${w.id} is both an ally and an enemy`);
      for (const cut of [st.cut, st.half]) {
        if (!cut) continue;
        assert.ok(!ids.has(cut.id), `Cut-in id used twice: ${cut.id}`);
        ids.add(cut.id);
      }
    }
    for (const page of [ch.intro, ch.outro]) {
      assert.ok(!ids.has(page.id), `Page id used twice: ${page.id}`);
      ids.add(page.id);
      assert.equal(page.panels.length, page.layout === 'finale' ? 4 : 3, `${page.id}: panel count must fit its layout`);
      for (const p of page.panels) {
        for (const text of [p.speech, p.reply?.speech]) {
          if (!text) continue;
          assert.ok(text.length <= 125, `${page.id}: a balloon is too long: "${text}"`);
          assert.ok(!lines.has(text), `${page.id} repeats a line from ${lines.get(text)}: "${text}"`);
          lines.set(text, page.id);
        }
      }
    }
  });
}

// ---- Facts shared with the campaign and the other Harvest Friends games (see "Canon" in docs/SIDE_STORIES.md)
/** @type {Record<string, [string, string][]>} when each chapter happens, and the T.A.B.S. versions it may show */
const CANON = {
  yogurt_yeti: [['29 MONTHS BEFORE', ''], ['28 MONTHS BEFORE', ''], ['HOUR ZERO', 'v1.0']],
  melon_mint_mantis: [['20 MONTHS BEFORE', ''], ['12 MONTHS BEFORE', ''], ['3 WEEKS BEFORE', '']],
  boba_basilisk: [['38 MONTHS BEFORE', 'v0.6'], ['13 MONTHS BEFORE', 'v0.8'], ['HOUR ZERO', 'v1.0']],
};
for (const [titan, story] of Object.entries(STORIES)) {
  story.forEach((ch, i) => {
    const at = `${titan} chapter ${i + 1}`;
    const all = JSON.stringify(ch);
    const [when, tabs] = CANON[titan][i];
    assert.ok(ch.intro.panels.some((p) => p.caption?.includes(when)), `${at} must open at "${when}"`);
    for (const v of all.match(/v\d\.\d/g) || []) assert.equal(v, tabs, `${at} shows the wrong T.A.B.S. version`);
    assert.ok(!/\bWren\b/.test(all), `${at}: Wren belongs to Food Animals: Revolt`);
    assert.ok(!/OCCUPANTS|PASSENGER/.test(all), `${at}: no people are aboard the Ark after Hour Zero`);
  });
}

// ---- Saved progress
const box = new Map();
/** @type {any} */ (globalThis).localStorage = {
  getItem: (/** @type {string} */ k) => box.get(k) ?? null,
  setItem: (/** @type {string} */ k, /** @type {string} */ v) => box.set(k, v),
};
assert.deepEqual(loadSideProgress('yogurt_yeti'), { cleared: [], next: 1, total: 3 });
recordSideChapter('yogurt_yeti', 1);
recordSideChapter('yogurt_yeti', 1);
assert.deepEqual(loadSideProgress('yogurt_yeti'), { cleared: [1], next: 2, total: 3 });
assert.deepEqual(loadSideProgress('boba_basilisk').cleared, [], 'Stories must be saved apart');
recordSideChapter('yogurt_yeti', 2);
recordSideChapter('yogurt_yeti', 3);
assert.equal(loadSideProgress('yogurt_yeti').next, 1, 'A finished story starts over');
recordSideChapter('boba_basilisk', 1);
clearSideProgress('yogurt_yeti');
assert.deepEqual([loadSideProgress('yogurt_yeti').cleared, loadSideProgress('boba_basilisk').cleared], [[], [1]], 'Erasing one story must keep the others');
box.set([...box.keys()][0], '{"yogurt_yeti":[9,"2",null,-1]}');
assert.deepEqual(loadSideProgress('yogurt_yeti').cleared, [2], 'Damaged saves must not break the menu');
box.set([...box.keys()][0], 'not json');
assert.equal(loadSideProgress('yogurt_yeti').next, 1);

// ---- The game and the title screen are both connected to the stories
const main = readFileSync('src/main.js', 'utf8');
assert.ok(main.includes('new StoryDirector(') && main.includes('campaign.startStory(id)'));

console.log(`Side stories: 9 chapters, ${ids.size} pages and cut-ins, saves OK`);
