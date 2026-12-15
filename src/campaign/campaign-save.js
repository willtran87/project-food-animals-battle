// @ts-check
/**
 * Off the Menu — Persistent Campaign Save State & Comic Archive Playlist Builder (`src/campaign/campaign-save.js`).
 */
import { clamp } from '../core/util.js';
import { COURSE_COMIC_BUNDLES } from './comic-data-late.js';

const STORAGE_KEY = 'wild-harvest-campaign-v1';
const GRADE_RANK = /** @type {Record<string, number>} */ ({ C: 1, B: 2, A: 3, S: 4 });

/**
 * Load persistent Campaign unlock, completion, Yield Grade, Bonus Star & destruction stats from `localStorage`.
 * @returns {{ unlockedCourse: number, clearedCourses: number[], grades: Record<number, string>, bonuses: number[], courseStats: Record<number, { destroyed: number, timeSec: number, parries?: number }> }}
 */
export function loadCampaignProgress() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      const unlocked = clamp(Number(parsed?.unlockedCourse) || 1, 1, 7);
      const cleared = Array.isArray(parsed?.clearedCourses)
        ? parsed.clearedCourses.map(Number).filter((n) => n >= 1 && n <= 7)
        : [];
      const grades = parsed?.grades && typeof parsed.grades === 'object' ? { ...parsed.grades } : {};
      const bonuses = Array.isArray(parsed?.bonuses)
        ? parsed.bonuses.map(Number).filter((n) => n >= 1 && n <= 7)
        : [];
      const courseStats = parsed?.courseStats && typeof parsed.courseStats === 'object' ? { ...parsed.courseStats } : {};
      return { unlockedCourse: unlocked, clearedCourses: cleared, grades, bonuses, courseStats };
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
  const cur = loadCampaignProgress();
  const clearedSet = new Set(cur.clearedCourses);
  const firstClear = !clearedSet.has(courseNum);
  clearedSet.add(courseNum);
  const bonusSet = new Set(cur.bonuses || []);
  if (bonusDone) bonusSet.add(courseNum);
  const grades = { ...(cur.grades || {}) };
  const prevRank = GRADE_RANK[grades[courseNum]] || 0;
  if ((GRADE_RANK[grade] || 0) >= prevRank) grades[courseNum] = grade;
  const courseStats = { ...(cur.courseStats || {}) };
  if (runStats) {
    const prev = courseStats[courseNum] || { destroyed: 0, timeSec: 0, parries: 0 };
    const dest = Math.max(prev.destroyed || 0, Math.round(runStats.destroyed || 0));
    const sec = Math.max(0, Math.round(runStats.timeSec || 0));
    const bestTime = prev.timeSec > 0 && sec > 0 ? Math.min(prev.timeSec, sec) : Math.max(prev.timeSec || 0, sec);
    const parries = Math.max(prev.parries || 0, Math.round(runStats.parries || 0));
    courseStats[courseNum] = { destroyed: dest, timeSec: bestTime, parries };
  }
  const next = {
    unlockedCourse: clamp(Math.max(cur.unlockedCourse, courseNum + 1), 1, 7),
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
  const grades = progress?.grades || {};
  const bonuses = Array.isArray(progress?.bonuses) ? progress.bonuses : [];
  const stats = progress?.courseStats || {};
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
      totalDestroyed += Number(st.destroyed) || 0;
      totalTimeSec += Number(st.timeSec) || 0;
    }
  }
  const avg = sumRank / 7;
  const bonusCount = Math.min(7, bonuses.length);
  const overallRank = allS && bonusCount === 7 ? 'S+' : avg >= 3.55 ? 'S' : avg >= 2.65 ? 'A' : avg >= 1.75 ? 'B' : 'C';
  const rankClass = overallRank.startsWith('S') ? 's' : overallRank.toLowerCase();
  const sealTitle =
    overallRank === 'S+'
      ? 'APEX HERD SOVEREIGN'
      : overallRank === 'S'
        ? 'DAWN LIBERATOR'
        : overallRank === 'A'
          ? 'ALPHA COLLAR-BREAKER'
          : 'OFF THE MENU';
  const starsBar = '★'.repeat(bonusCount) + '☆'.repeat(7 - bonusCount);
  const mm = Math.floor(totalTimeSec / 60);
  const ss = String(totalTimeSec % 60).padStart(2, '0');
  return {
    overallRank,
    rankClass,
    sealTitle,
    bonusCount,
    starsBar,
    destLabel: totalDestroyed > 0 ? `${totalDestroyed} RAZED` : '7/7 SECTORS',
    timeLabel: totalTimeSec > 0 ? `${mm}:${ss}` : '14/14 SPREADS',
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
