// @ts-check
/** Side story scripts and saved progress (`tests/side-stories.test.mjs`). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARENA_SPECS } from '../src/world/arenas.js';
import { STORY_ARENAS } from '../src/world/story-arenas.js';
import { ARENA_PAL } from '../src/world/arena-arch.js';
import { FIELD_TYPES, makePath } from '../src/campaign/story-field.js';
import { SIDE_STORY_META, clearSideProgress, loadSideProgress, recordSideChapter } from '../src/campaign/side-save.js';
import { YETI_STORY } from '../src/campaign/side-story-yeti.js';
import { MANTIS_STORY } from '../src/campaign/side-story-mantis.js';
import { HYDRA_STORY } from '../src/campaign/side-story-hydra.js';
import { STORY_PLATES } from '../src/campaign/side-story-kit.js';

/** @type {Record<string, import('../src/campaign/side-story-kit.js').SideChapter[]>} */
const STORIES = { yogurt_yeti: YETI_STORY, melon_mint_mantis: MANTIS_STORY, boba_basilisk: HYDRA_STORY };

// ---- The maps: nine of their own, larger than the shared ones, and left out of the skirmish lists
assert.equal(new Set(Object.values(SIDE_STORY_META).flatMap((m) => m.chapters.map((c) => c.arenaId))).size, 9, 'Every chapter has its own map');
assert.ok(!Object.keys(ARENA_SPECS).some((id) => id.startsWith('story_')), 'Story maps must stay out of the skirmish lists');

/** @typedef {{ x: number, z: number, hw: number, hd: number }} Box */
/** @type {Map<string, { rocks: Box[], houses: Box[], open: (x: number, z: number, r: number, clear?: boolean) => boolean, bounds: number[] }>} */
const maps = new Map();
const inside = (/** @type {Box} */ b, /** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ pad) => Math.abs(x - b.x) < b.hw + pad && Math.abs(z - b.z) < b.hd + pad;
for (const spec of STORY_ARENAS) {
  assert.ok(ARENA_SPECS[spec.theme] && !spec.theme.startsWith('story_'), `${spec.id}: unknown theme`);
  /** @type {Box[]} */
  const rocks = [];
  /** Scenery a titan would bump into. @type {Box[]} */
  const tall = [];
  // Colours are looked up by name; a wrong one would only show up as a black shape
  const b = new Proxy({}, {
    get: (_, shape) => (/** @type {any[]} */ ...args) => {
      assert.ok(args[0] in ARENA_PAL, `${spec.id}: ${String(shape)} uses an unknown colour "${args[0]}"`);
      for (const v of args.slice(1)) assert.ok(Number.isFinite(v), `${spec.id}: ${String(shape)} has a size or place that is not a number`);
      const [, a, h, d] = args;
      /** @type {Record<string, any[]>} */
      const big = { box: [a, h, d, args[4], args[5], args[6]], tbox: [a, h, d, args[6], args[7], args[8]], cyl: [a * 2, d, a * 2, args[5], args[6], args[7]], cone: [a * 2, h, a * 2, args[4], args[5], args[6]] };
      const s = big[String(shape)];
      if (s && Math.min(s[0], s[2]) >= 3 && s[4] + s[1] / 2 > 3 && s[4] - s[1] / 2 < 8) tall.push({ x: s[3], z: s[5], hw: s[0] / 2, hd: s[2] / 2 });
    },
  });
  spec.terrain(/** @type {any} */ (b), rocks);
  const [x0, x1, z0, z1] = spec.bounds;
  const houses = spec.buildings.map((h) => ({ x: h.x, z: h.z, hw: h.w / 2, hd: h.d / 2 }));
  for (const h of houses) {
    assert.ok(h.x - h.hw >= x0 - 7 && h.x + h.hw <= x1 + 7 && h.z - h.hd >= z0 - 7 && h.z + h.hd <= z1 + 7, `${spec.id}: a building at ${h.x}, ${h.z} is out of reach`);
    assert.ok(!spec.water?.(h.x, h.z) || spec.id === 'story_ice_road', `${spec.id}: a building at ${h.x}, ${h.z} stands in water`);
    for (const r of rocks) assert.ok(Math.abs(h.x - r.x) >= h.hw + r.hw - 0.5 || Math.abs(h.z - r.z) >= h.hd + r.hd - 0.5, `${spec.id}: a building at ${h.x}, ${h.z} is inside a rock`);
    for (const o of houses) if (o !== h) assert.ok(Math.abs(h.x - o.x) >= h.hw + o.hw || Math.abs(h.z - o.z) >= h.hd + o.hd, `${spec.id}: buildings at ${h.x}, ${h.z} and ${o.x}, ${o.z} overlap`);
  }
  // Flood the walkable ground from the first chapter's start, for a titan 5 units around
  const [titan, i] = Object.entries(SIDE_STORY_META).flatMap(([id, m]) => m.chapters.map((c, n) => /** @type {[string, number, string]} */ ([id, n, c.arenaId]))).filter((c) => c[2] === spec.id)[0];
  const [sx, sz] = STORIES[titan][i].spawn;
  const cell = (/** @type {number} */ x, /** @type {number} */ z) => `${Math.round(x / 2)},${Math.round(z / 2)}`;
  const flood = (/** @type {Box[]} */ walls, pad = 5) => {
    const seen = new Set([cell(sx, sz)]);
    const queue = [[Math.round(sx / 2), Math.round(sz / 2)]];
    for (let q = queue.pop(); q; q = queue.pop()) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [cx, cz] = [q[0] + dx, q[1] + dz];
        const [x, z] = [cx * 2, cz * 2];
        if (seen.has(`${cx},${cz}`) || x < x0 || x > x1 || z < z0 || z > z1 || walls.some((r) => inside(r, x, z, pad))) continue;
        seen.add(`${cx},${cz}`);
        queue.push([cx, cz]);
      }
    }
    return seen;
  };
  const seen = flood(rocks);
  const clearWay = flood([...rocks, ...houses], 6);
  /** Can a titan stand within `r` of here? With `clear`, without having to smash a way through. */
  const near = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ r, clear = false) => {
    const ground = clear ? clearWay : seen;
    for (let ox = -r; ox <= r; ox += 2) for (let oz = -r; oz <= r; oz += 2) if (Math.hypot(ox, oz) <= r && ground.has(cell(x + ox, z + oz))) return true;
    return false;
  };
  for (const k of seen) {
    const [x, z] = k.split(',').map((v) => Number(v) * 2);
    const hit = tall.find((t) => inside(t, x, z, 1));
    assert.ok(!hit, `${spec.id}: titans can walk through scenery at ${hit?.x.toFixed(0)}, ${hit?.z.toFixed(0)}`);
  }
  maps.set(spec.id, { rocks, houses, open: near, bounds: spec.bounds });
  for (const h of houses) assert.ok(near(h.x, h.z, 14), `${spec.id}: nobody can walk to the building at ${h.x}, ${h.z}`);
}

// ---- Every chapter can be finished, and nothing in it is missing
const ids = new Set();
/** @type {Map<string, string>} */
const lines = new Map();
/** Backgrounds of their own that a page shows. @type {Set<string>} */
const shown = new Set();
for (const [titan, story] of Object.entries(STORIES)) {
  const meta = SIDE_STORY_META[titan];
  assert.equal(story.length, meta.chapters.length, `${titan}: script and chapter list must match`);
  story.forEach((ch, i) => {
    const at = `${titan} chapter ${i + 1}`;
    const arena = ARENA_SPECS[meta.chapters[i].arenaId];
    assert.ok(arena, `${at}: unknown stage`);
    const buildings = /** @type {any[]} */ (arena.buildings || []);
    const map = /** @type {NonNullable<ReturnType<typeof maps.get>>} */ (maps.get(arena.id));
    const clear = (/** @type {string} */ what, /** @type {number} */ x, /** @type {number} */ z, reach = 6, pad = 4) => {
      assert.ok(map.open(x, z, reach), `${at}: ${what} at ${x.toFixed(0)}, ${z.toFixed(0)} cannot be reached`);
      assert.ok(map.open(x, z, 14, true), `${at}: no clear road to ${what} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      const hit = [...map.houses, ...map.rocks].find((b) => inside(b, x, z, pad));
      assert.ok(!hit, `${at}: ${what} at ${x.toFixed(0)}, ${z.toFixed(0)} is inside something at ${hit?.x}, ${hit?.z}`);
    };
    /** Small ones never walk through a house. */
    const roadClear = (/** @type {Array<[number, number]>} */ pts, /** @type {string} */ what) => {
      const path = makePath(pts);
      for (let d = 0; d <= path.len; d += 2) {
        const p = path.at(d);
        const hit = [...map.houses, ...map.rocks].find((b) => inside(b, p.x, p.z, 1.5));
        assert.ok(!hit, `${at}: ${what} runs into something at ${hit?.x}, ${hit?.z}`);
      }
    };
    clear('the start', ch.spawn[0], ch.spawn[1], 2, 5);
    let rival = '';
    for (const st of ch.stages) {
      if (st.rival) clear('the rival', st.rival.x, st.rival.z, 2, 5);
      for (const w of st.wave || []) clear('a prototype', w.x, w.z, 4, 3);
      for (const s of [...(st.spots || []), ...(st.options || [])]) clear(`a ${s.kind}`, s.x, s.z, 12, 2);
      if (Array.isArray(st.at)) clear('the goal', st.at[0], st.at[1], 10, 0);
      if (st.type === 'escort') {
        assert.ok(st.path && st.shown && st.speed, `${at}: a convoy needs a road, a size and a speed`);
        roadClear(st.path, 'the convoy');
        for (const g of st.gaps || []) assert.ok(g > (st.from || 0) && g < (st.to ?? st.path.length - 1), `${at}: a break lies outside this part of the road`);
      }
      if (st.type === 'gather') {
        assert.ok(st.at && st.radius && st.dens?.length && st.shelter, `${at}: cubs need a start and a shelter`);
        for (const d of st.dens) clear('a den', d.x, d.z, 10, 3);
      }
      if (st.type === 'intercept') {
        assert.ok(st.trucks?.length && st.speed, `${at}: no trucks to stop`);
        for (const k of st.trucks) roadClear(k.path, 'a truck');
      }
      if (st.type === 'search') assert.ok(st.spots?.some((s) => s.live !== false), `${at}: nothing to find`);
      if (st.type === 'vote') assert.ok((st.options?.length || 0) >= (st.need || 1) && st.options?.every((o) => o.id), `${at}: not enough to choose from`);
      if (st.limit) assert.ok(st.limitWord, `${at}: a time limit needs a name`);
      if (FIELD_TYPES.has(st.type)) assert.ok(st.beacon, `${at}: ${st.type} needs a marker`);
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
        if (p.shot.plate) shown.add(p.shot.plate.replace('story-', ''));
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

// ---- The stories' own backgrounds: the same size as the campaign's, each one shown on a page
for (const plate of Object.keys(STORY_PLATES)) {
  const jpg = readFileSync(new URL(`../public/comics/bg-story-${plate}.jpg`, import.meta.url));
  let at = 2;
  while (jpg[at + 1] < 0xc0 || jpg[at + 1] > 0xc2) at += 2 + jpg.readUInt16BE(at + 2);
  assert.deepEqual([jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)], [960, 540], `bg-story-${plate}.jpg must be 960 by 540`);
  assert.ok(jpg.length < 230_000, `bg-story-${plate}.jpg is too heavy: ${jpg.length} bytes`);
  assert.ok(shown.has(plate), `No page shows bg-story-${plate}.jpg`);
}
assert.ok([...shown].every((plate) => plate in STORY_PLATES), 'A page asks for a background that is not listed');
for (const story of Object.values(STORIES)) for (const ch of story) assert.ok(ch.plate in STORY_PLATES, 'A chapter needs a background for its cut-ins');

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
