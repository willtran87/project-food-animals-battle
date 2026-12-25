// @ts-check
/**
 * Wording audit: every event card, story goal and target marker in `src/` is written the way
 * `src/combat/callout-words.js` says. Reads the source, so a new line that shouts or names a fixed key
 * fails here before anyone sees it.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { YETI_STORY } from '../src/campaign/side-story-yeti.js';
import { MANTIS_STORY } from '../src/campaign/side-story-mantis.js';
import { HYDRA_STORY } from '../src/campaign/side-story-hydra.js';
import { CHAPTERS, ENDING, PEOPLE } from '../src/campaign/campaign-dossier-text.js';
import { glyphs, showKeys } from '../src/ui/key-labels.js';
import { resolveCalloutCrestSvg, TITAN_CRESTS } from '../src/ui/hud-widgets.js';
import { oneOf, tipFor, who, whom, whose } from '../src/combat/callout-words.js';

/** @param {string} dir @returns {string[]} */
const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : [];
});

/**
 * The argument text of every call to one of `names`.
 * @param {string} src @param {string[]} names
 */
function callsTo(src, names) {
  const found = [];
  const re = new RegExp(`\\b(${names.join('|')})(?:\\?\\.)?\\(`, 'g');
  for (let m = re.exec(src); m; m = re.exec(src)) {
    let depth = 1;
    let quote = '';
    let i = re.lastIndex;
    for (; i < src.length && depth; i++) {
      const c = src[i];
      if (quote) {
        if (c === '\\') i++;
        else if (c === quote) quote = '';
      } else if ('\'"`'.includes(c)) quote = c;
      else if ('([{'.includes(c)) depth++;
      else if (')]}'.includes(c)) depth--;
    }
    found.push({ line: src.slice(0, m.index).split('\n').length, args: src.slice(re.lastIndex, i - 1) });
  }
  return found;
}

/** The words a player reads in a piece of code: string contents, without `${…}` or colours. @param {string} code */
function wordsIn(code) {
  const out = [];
  for (const m of code.matchAll(/'((?:\\.|[^'\\])*)'|`((?:\\.|[^`\\])*)`/g)) {
    const text = (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, '…');
    if (/[A-Za-z]{2}/.test(text) && !/^#[0-9a-f]{3,8}$/i.test(text)) out.push(text);
  }
  return out;
}

const NAMES_IN_CAPS = /\b(?:T\.A\.B\.S\.|DMZ)/g;
const keys = new Set(Object.keys(glyphs(false)));
let cards = 0;
/** @type {string[]} */
const problems = [];

/** @param {string} where @param {string} text */
function checkCard(where, text) {
  cards++;
  const plain = text.replace(NAMES_IN_CAPS, '');
  if (/[A-Z]{3,}/.test(plain)) problems.push(`${where} shouts: ${text}`);
  if (/[!—]| \/\/ /.test(plain)) problems.push(`${where} has an exclamation mark, dash or slashes: ${text}`);
  if (/\[[A-Z]|\bLMB\b|\bRMB\b|\b[B-HJ-Z]\b(?!\.)/.test(plain)) problems.push(`${where} names a fixed key, use {grapple} and so on: ${text}`);
  for (const m of text.matchAll(/\{(\w+)\}/g)) if (!keys.has(m[1])) problems.push(`${where} asks for an unknown key {${m[1]}}: ${text}`);
}

for (const file of walk('src')) {
  const src = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const at = file.replace(/\\/g, '/');
  for (const call of callsTo(src, ['showCallout', 'onCallout', 'onCombatCallout'])) {
    for (const text of wordsIn(call.args)) checkCard(`${at}:${call.line}`, text);
  }
  // Banner titles are set in capitals; the line under them follows the cards
  for (const call of callsTo(src, ['showStandoffBanner'])) {
    for (const text of wordsIn(call.args).filter((t) => t !== t.toUpperCase())) checkCard(`${at}:${call.line}`, text);
  }
}

// Cards whose words are kept in a table.
const beats = readFileSync('src/campaign/campaign-story-beats.js', 'utf8');
for (const m of beats.matchAll(/^ {4}(?:title|detail): '([^']+)'/gm)) checkCard('campaign-story-beats.js', m[1]);
for (const m of readFileSync('src/world/arenas.js', 'utf8').matchAll(/\{ title: '([^']+)', sub: '([^']+)'/g)) {
  checkCard('arenas.js', m[1]);
  checkCard('arenas.js', m[2]);
}

for (const m of readFileSync('src/campaign/campaign-courses.js', 'utf8').matchAll(/bannerSub: '([^']+)'/g)) checkCard('campaign-courses.js', m[1]);

// ---- The goal panel and the markers over targets
const eventCards = cards;
const read = (/** @type {string} */ f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
for (const f of ['campaign-courses', 'campaign-director', 'campaign-story-beats', 'story-director']) {
  const src = read(`src/campaign/${f}.js`);
  for (const m of src.matchAll(/(?:\bel(?:Main|Leash|Bonus|Course)\.textContent|_leashBonusNote|\bnextTxt|\bprogSuffix|\bconst note) = ([^;]*);|(?:courseHud|leashHud|short): ('[^']+')/g)) {
    for (const text of wordsIn(m[1] || m[2])) checkCard(`${f}.js goal panel`, text);
  }
}
for (const m of read('src/campaign/campaign-boss-ai.js').matchAll(/\blabel: ([^\n]*?), (?:color|wx)|\blabel: ('[^']+') \}/g)) {
  for (const text of wordsIn(m[1] || m[2])) checkCard('campaign-boss-ai.js marker', text);
}
const field = read('src/campaign/story-field.js');
for (const call of callsTo(field, ['mark'])) for (const text of wordsIn(call.args)) checkCard('story-field.js marker', text);
for (const text of wordsIn(field.slice(field.indexOf('  status() {'), field.indexOf('  beacons() {')))) checkCard('story-field.js status', text);
for (const chapter of [YETI_STORY, MANTIS_STORY, HYDRA_STORY].flat()) {
  const lines = [chapter.leash, chapter.win[0]];
  for (const st of chapter.stages) lines.push(st.goal, st.beacon || '', st.leash || '', st.shelter || '', st.limitWord || '', ...(st.words || []), ...(st.spots || []).map((s) => s.label || ''));
  for (const text of lines.filter(Boolean)) checkCard('side story goal', text.replace(/\{[nts]\}/g, '5'));
}
// The chapter screen, apart from what the characters say and write themselves
for (const ch of Object.values(CHAPTERS)) for (const text of [ch.title, ch.place, ch.people, ch.about, ch.goal, ch.secret]) checkCard('campaign-dossier-text.js', text);
for (const text of [ENDING.title, ...ENDING.about]) checkCard('campaign-dossier-text.js', text);
for (const tell of Object.values(PEOPLE)) {
  for (let c = 0; c <= 7; c++) for (const text of [tell(c).name, tell(c).role, tell(c).status, tell(c).bio]) checkCard('campaign-dossier-text.js', text);
}
assert.ok(cards - eventCards > 150, `the audit must find the goal lines it checks (found ${cards - eventCards})`);
assert.equal(showKeys('Hold {grapple}. [T] HERD SHIELD, {n}'), 'Hold F. [T] HERD SHIELD, {n}', 'story text must name keys written either way');

assert.deepEqual(problems, [], `event cards and goals must be plain:\n${problems.join('\n')}`);
assert.ok(cards > 150, `the audit must find the cards it checks (found ${cards})`);

// Who a card is about
const you = { slot: 0, spec: { name: 'Banquet Shell' } };
const rival = { slot: 2, spec: { name: 'Taro Hydra' } };
assert.equal(`${who(you)} grabbed ${whom(rival)}`, 'You grabbed Taro Hydra');
assert.equal(`${who(rival)} grabbed ${whom(you)}`, 'Taro Hydra grabbed you');
assert.equal(`${whose(you)} ${whose(rival)}`, 'Your Taro Hydra’s');
assert.equal(tipFor(rival, 'tip', 'plain'), 'plain', 'a rival’s card must not give the player a tip');
assert.deepEqual([oneOf('CITY BUS'), oneOf('ARMY TRUCK')], ['a city bus', 'an army truck']);

// The crest belongs to the first titan named, or to the player
const crest = (/** @type {string} */ main, /** @type {string} */ sub) => resolveCalloutCrestSvg(main, sub, 'sandwich_tortoise');
assert.equal(crest('Grapple', 'Taro Hydra grabbed Glacier Parfait'), TITAN_CRESTS.boba_basilisk);
assert.equal(crest('Grapple', 'Glacier Parfait grabbed you'), TITAN_CRESTS.yogurt_yeti);
assert.equal(crest('Cold store ruptured', 'Frost spreads around it'), TITAN_CRESTS.sandwich_tortoise, 'frost alone must not show the yeti');

console.log(`Wording audit passed: ${eventCards} card lines and ${cards - eventCards} goal lines checked.`);
