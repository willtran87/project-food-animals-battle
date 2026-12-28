// @ts-check
/** Campaign save validation & boot-time XSS regression tests (`tests/campaign-save.test.mjs`). */
import assert from 'node:assert/strict';
import {
  loadCampaignProgress,
  recordCourseCleared,
  resetCampaignProgress,
  summarizeCampaignMastery,
} from '../src/campaign/campaign-save.js';
import { buildStoryTrackPips, renderStoryTrackHtml } from '../src/ui/title-deck.js';
import { readStoryView } from '../src/ui/title-story.js';

const STORAGE_KEY = 'wild-harvest-campaign-v1';
const store = new Map();
/** @type {any} */ (globalThis).localStorage = {
  getItem: (/** @type {string} */ k) => (store.has(k) ? store.get(k) : null),
  setItem: (/** @type {string} */ k, /** @type {string} */ v) => { store.set(k, String(v)); },
  removeItem: (/** @type {string} */ k) => { store.delete(k); },
};

const XSS_TAG = '"><img src=x onerror=alert(1)>';
const XSS_ATTR = '" onmouseover="alert(1)';

// 1. Corrupt/non-object top-level localStorage payloads never crash boot and yield clean defaults
for (const raw of ['not json', 'null', '[]', '42', '"hello"', '{}']) {
  store.set(STORAGE_KEY, raw);
  const p = loadCampaignProgress();
  assert.deepEqual(p, { unlockedCourse: 1, clearedCourses: [], grades: {}, bonuses: [], courseStats: {} });
}

// 2. Poisoned grades & courseStats in localStorage are strictly allowlisted/coerced
store.set(
  STORAGE_KEY,
  JSON.stringify({
    unlockedCourse: '99',
    clearedCourses: [1, 1, 2.5, 0, 8, '3', XSS_TAG],
    bonuses: [2, 'bad', 9, 2],
    grades: {
      1: XSS_TAG,
      2: 123,
      3: ['S'],
      4: 'S',
      5: 'A',
      6: 'INVALID',
      99: 'S',
    },
    courseStats: {
      1: { destroyed: XSS_TAG, timeSec: XSS_ATTR, parries: -10 },
      2: 'not-an-object',
      3: { destroyed: 12, timeSec: 65.4, parries: 4 },
      4: { destroyed: null, timeSec: '', parries: 'NaN' },
      99: { destroyed: 5, timeSec: 10, parries: 1 },
    },
  })
);
const sanitized = loadCampaignProgress();
assert.equal(sanitized.unlockedCourse, 7);
assert.deepEqual(sanitized.clearedCourses, [1, 3]);
assert.deepEqual(sanitized.bonuses, [2]);
assert.deepEqual(sanitized.grades, { 4: 'S', 5: 'A' });
assert.deepEqual(sanitized.courseStats, {
  1: { destroyed: 0, timeSec: 0, parries: 0 },
  3: { destroyed: 12, timeSec: 65, parries: 4 },
  4: { destroyed: 0, timeSec: 0, parries: 0 },
});

// 3. Boot-time title story view & track rendering remain clean under poisoned localStorage
const view = readStoryView('sandwich_tortoise');
assert.equal(view.trackPips.length, 7);
assert.ok(!view.track.includes('<img'));
assert.ok(!view.track.includes('onerror'));
assert.ok(!view.track.includes('onmouseover'));

// 4. Direct calls to renderStoryTrackHtml & buildStoryTrackPips neutralize untrusted in-memory objects
const maliciousProg = /** @type {any} */ ({
  unlockedCourse: 'bad',
  clearedCourses: [1, 2],
  grades: { 1: XSS_TAG, 2: 999, 3: 'S' },
  bonuses: [],
});
const html = renderStoryTrackHtml(maliciousProg);
assert.ok(!html.includes('<img'), 'renderStoryTrackHtml must reject non-allowlisted grade XSS');
assert.ok(!html.includes('onerror'), 'renderStoryTrackHtml must not emit event handlers');
const pips = buildStoryTrackPips(maliciousProg);
assert.equal(pips[0].text, '1');
assert.equal(pips[1].text, '2');
assert.equal(pips[2].text, 'S');

// 5. summarizeCampaignMastery tolerates malformed grades/courseStats without NaN or unsafe output
const mastery = summarizeCampaignMastery(/** @type {any} */ ({
  grades: { 1: XSS_TAG, 2: 42 },
  bonuses: ['bad', 1],
  courseStats: { 1: { destroyed: XSS_TAG, timeSec: 'nope' } },
}));
assert.ok(['S+', 'S', 'A', 'B', 'C'].includes(mastery.overallRank));
assert.equal(mastery.destroyed, 0);
assert.equal(mastery.timeSec, 0);

// 6. Normal campaign clear round-trip still works cleanly
resetCampaignProgress();
const after = recordCourseCleared(1, 'S', true, { destroyed: 14, timeSec: 82, parries: 3 });
assert.equal(after.unlockedCourse, 2);
assert.deepEqual(after.clearedCourses, [1]);
assert.equal(after.grades[1], 'S');
assert.deepEqual(after.bonuses, [1]);
assert.deepEqual(after.courseStats[1], { destroyed: 14, timeSec: 82, parries: 3 });
assert.equal(after.firstClear, true);

// Invalid grade passed to recordCourseCleared defaults safely to 'B'
const afterBadGrade = recordCourseCleared(2, XSS_TAG, false, { destroyed: 3, timeSec: 40, parries: 1 });
assert.equal(afterBadGrade.grades[2], 'B');

console.log('Campaign save validation & XSS hardening tests passed');
