// @ts-check
/**
 * Off the Menu — Persistent Campaign Save State & Comic Archive Playlist Builder (`src/campaign/campaign-save.js`).
 */
import { clamp } from '../core/util.js';
import { COURSE_COMIC_BUNDLES } from './comic-data-late.js';

const STORAGE_KEY = 'wild-harvest-campaign-v1';
const GRADE_RANK = /** @type {Record<string, number>} */ ({ C: 1, B: 2, A: 3, S: 4 });
const VALID_GRADES = new Set(['S', 'A', 'B', 'C']);

/** @param {unknown} v @returns {number} */
function nonNegInt(v) {
  if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) return 0;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

/** @param {unknown} list @returns {number[]} */
function sanitizeCourseList(list) {
  if (!Array.isArray(list)) return [];
  const out = new Set();
  for (const item of list) {
    if (typeof item !== 'number' && (typeof item !== 'string' || !item.trim())) continue;
    const n = Number(item);
    if (Number.isInteger(n) && n >= 1 && n <= 7) out.add(n);
  }
  return Array.from(out).sort((a, b) => a - b);
}

/** @param {unknown} raw @returns {Record<number, string>} */
function sanitizeGrades(raw) {
  /** @type {Record<number, string>} */
  const grades = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return grades;
  const rec = /** @type {Record<string, unknown>} */ (raw);
  for (let n = 1; n <= 7; n++) {
    const g = rec[n];
    if (typeof g === 'string' && VALID_GRADES.has(g)) grades[n] = g;
  }
  return grades;
}

/** @param {unknown} raw @returns {Record<number, { destroyed: number, timeSec: number, parries?: number }>} */
function sanitizeCourseStats(raw) {
  /** @type {Record<number, { destroyed: number, timeSec: number, parries?: number }>} */
  const courseStats = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return courseStats;
  const rec = /** @type {Record<string, unknown>} */ (raw);
  for (let n = 1; n <= 7; n++) {
    const st = rec[n];
    if (!st || typeof st !== 'object' || Array.isArray(st)) continue;
    const s = /** @type {Record<string, unknown>} */ (st);
    courseStats[n] = {
      destroyed: nonNegInt(s.destroyed),
      timeSec: nonNegInt(s.timeSec),
      parries: nonNegInt(s.parries),
    };
  }
  return courseStats;
}

/**
 * Load persistent Campaign unlock, completion, Yield Grade, Bonus Star & destruction stats from `localStorage`.
 * @returns {{ unlockedCourse: number, clearedCourses: number[], grades: Record<number, string>, bonuses: number[], courseStats: Record<number, { destroyed: number, timeSec: number, parries?: number }> }}
 */
export function loadCampaignProgress() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const rawUnlocked = Number(parsed.unlockedCourse);
        const unlocked = Number.isFinite(rawUnlocked) ? clamp(Math.trunc(rawUnlocked), 1, 7) : 1;
        const cleared = sanitizeCourseList(parsed.clearedCourses);
        const grades = sanitizeGrades(parsed.grades);
        const bonuses = sanitizeCourseList(parsed.bonuses);
        const courseStats = sanitizeCourseStats(parsed.courseStats);
        return { unlockedCourse: unlocked, clearedCourses: cleared, grades, bonuses, courseStats };
      }
    }
  } catch {
    /* ignore storage restrictions */
  }
  return { unlockedCourse: 1, clearedCourses: [], grades: {}, bonuses: [], courseStats: {} };
}

/**
 * Mark `courseNum` (`1..7`) cleared, persist highest Yield Grade (`S/A/B/C`) + Bonus Star + run stats, and unlock `courseNum + 1`.
 * @param {number} courseNum
 * @param {string} [grade='B']
 * @param {boolean} [bonusDone=false]
 * @param {{ destroyed?: number, timeSec?: number, parries?: number } | null} [runStats=null]
 * @returns {{ unlockedCourse: number, clearedCourses: number[], grades: Record<number, string>, bonuses: number[], courseStats: Record<number, { destroyed: number, timeSec: number, parries?: number }>, firstClear: boolean }}
 */
export function recordCourseCleared(courseNum, grade = 'B', bonusDone = false, runStats = null) {
  const cNum = Number.isFinite(Number(courseNum)) ? clamp(Math.trunc(Number(courseNum)), 1, 7) : 1;
  const safeGrade = typeof grade === 'string' && VALID_GRADES.has(grade) ? grade : 'B';
  const cur = loadCampaignProgress();
  const clearedSet = new Set(cur.clearedCourses);
  const firstClear = !clearedSet.has(cNum);
  clearedSet.add(cNum);
  const bonusSet = new Set(cur.bonuses || []);
  if (bonusDone) bonusSet.add(cNum);
  const grades = { ...(cur.grades || {}) };
  const prevRank = GRADE_RANK[grades[cNum]] || 0;
  if ((GRADE_RANK[safeGrade] || 0) >= prevRank) grades[cNum] = safeGrade;
  const courseStats = { ...(cur.courseStats || {}) };
  if (runStats && typeof runStats === 'object') {
    const prev = courseStats[cNum] || { destroyed: 0, timeSec: 0, parries: 0 };
    const dest = Math.max(nonNegInt(prev.destroyed), nonNegInt(runStats.destroyed));
    const sec = nonNegInt(runStats.timeSec);
    const prevTime = nonNegInt(prev.timeSec);
    const bestTime = prevTime > 0 && sec > 0 ? Math.min(prevTime, sec) : Math.max(prevTime, sec);
    const parries = Math.max(nonNegInt(prev.parries), nonNegInt(runStats.parries));
    courseStats[cNum] = { destroyed: dest, timeSec: bestTime, parries };
  }
  const next = {
    unlockedCourse: clamp(Math.max(cur.unlockedCourse, cNum + 1), 1, 7),
    clearedCourses: Array.from(clearedSet).sort((a, b) => a - b),
    grades,
    bonuses: Array.from(bonusSet).sort((a, b) => a - b),
    courseStats,
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    /* ignore storage restrictions */
  }
  return { ...next, firstClear };
}

/**
 * Clear persistent Campaign run progress in `localStorage` back to a fresh Issue #1 run.
 * @returns {{ unlockedCourse: number, clearedCourses: number[], grades: Record<number, string>, bonuses: number[], courseStats: Record<number, { destroyed: number, timeSec: number, parries?: number }> }}
 */
export function resetCampaignProgress() {
  const fresh = {
    unlockedCourse: 1,
    clearedCourses: /** @type {number[]} */ ([]),
    grades: /** @type {Record<number, string>} */ ({}),
    bonuses: /** @type {number[]} */ ([]),
    courseStats: /** @type {Record<number, { destroyed: number, timeSec: number, parries?: number }>} */ ({}),
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    }
  } catch {
    /* ignore storage restrictions */
  }
  return fresh;
}

/**
 * Compute aggregate 7-Course Campaign Finale Chronicle Mastery rank, star track, and carnage totals (legacy-save safe!).
 * @param {{ clearedCourses?: number[], grades?: Record<number, string>, bonuses?: number[], courseStats?: Record<number, { destroyed: number, timeSec: number }> }} progress
 */
export function summarizeCampaignMastery(progress) {
  const grades = sanitizeGrades(progress?.grades);
  const bonuses = sanitizeCourseList(progress?.bonuses);
  const stats = sanitizeCourseStats(progress?.courseStats);
  let sumRank = 0;
  let allS = true;
  let totalDestroyed = 0;
  let totalTimeSec = 0;
  for (let n = 1; n <= 7; n++) {
    const g = grades[n] || 'B';
    const r = GRADE_RANK[g] || 2;
    sumRank += r;
    if (g !== 'S') allS = false;
    const st = stats[n];
    if (st) {
      totalDestroyed += st.destroyed;
      totalTimeSec += st.timeSec;
    }
  }
  const avg = sumRank / 7;
  const bonusCount = Math.min(7, bonuses.length);
  const overallRank = allS && bonusCount === 7 ? 'S+' : avg >= 3.55 ? 'S' : avg >= 2.65 ? 'A' : avg >= 1.75 ? 'B' : 'C';
  const rankClass = overallRank.startsWith('S') ? 's' : overallRank.toLowerCase();
  const sealTitle =
    overallRank === 'S+'
      ? 'Herd Sovereign'
      : overallRank === 'S'
        ? 'Dawn Liberator'
        : overallRank === 'A'
          ? 'Collar Breaker'
          : 'Off the Menu';
  return {
    overallRank,
    rankClass,
    sealTitle,
    bonusCount,
    destroyed: totalDestroyed,
    timeSec: totalTimeSec,
  };
}

/**
 * Build an ordered Comic Archive playlist of unlocked/cleared spreads for re-reading without combat.
 * @param {{ unlockedCourse: number, clearedCourses: number[] }} progress
 * @param {'intro' | 'outro' | 'issue' | 'all'} mode
 * @param {number} [courseNum=1]
 * @returns {Array<{ spread: import('./comic-data.js').ComicSpreadSpec, label: string }>}
 */
export function buildClearedComicPlaylist(progress, mode, courseNum = 1) {
  const clearedSet = new Set(progress.clearedCourses);
  const unlocked = clamp(progress.unlockedCourse || 1, 1, 7);
  /** @type {Array<{ spread: import('./comic-data.js').ComicSpreadSpec, label: string }>} */
  const list = [];

  if (mode === 'all') {
    for (let n = 1; n <= 7; n++) {
      const b = COURSE_COMIC_BUNDLES[/** @type {1|2|3|4|5|6|7} */ (n)];
      if (n <= unlocked || clearedSet.has(n)) {
        list.push({ spread: b.intro, label: `ISSUE #${n} OPENING` });
      }
      if (clearedSet.has(n)) {
        list.push({ spread: b.outro, label: n === 7 ? 'ISSUE #7 EPILOGUE' : `ISSUE #${n} CLOSING` });
      }
    }
    return list;
  }

  const cNum = /** @type {1|2|3|4|5|6|7} */ (clamp(courseNum, 1, 7));
  const bundle = COURSE_COMIC_BUNDLES[cNum];
  const canIntro = cNum <= unlocked || clearedSet.has(cNum);
  const canOutro = clearedSet.has(cNum);

  if ((mode === 'intro' || mode === 'issue') && canIntro) {
    list.push({ spread: bundle.intro, label: `ISSUE #${cNum} OPENING` });
  }
  if ((mode === 'outro' || mode === 'issue') && canOutro) {
    list.push({ spread: bundle.outro, label: cNum === 7 ? 'ISSUE #7 EPILOGUE' : `ISSUE #${cNum} CLOSING` });
  }
  return list;
}
