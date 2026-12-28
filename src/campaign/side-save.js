// @ts-check
/**
 * Side Dishes — chapter index & saved progress for the Yeti, Mantis and Hydra stories (`src/campaign/side-save.js`).
 * Kept free of comic data so the title menu can read it cheaply.
 */
const SIDE_KEY = 'wild-harvest-side-stories-v1';

/** @typedef {{ title: string, chapters: Array<{ title: string, hook: string, arenaId: KB.ArenaId, theme: KB.ArenaId }> }} SideStoryMeta */

/** @type {Record<string, SideStoryMeta>} */
export const SIDE_STORY_META = {
  yogurt_yeti: {
    title: 'The Water Keeper',
    chapters: [
      { title: 'Night Shift', hook: 'A hospital ward needs the ice road. Something is walking out of the sea.', arenaId: 'story_ice_road', theme: 'coastal_agro_port' },
      { title: 'The Retaliation Order', hook: 'The Premier wants the wells poisoned. Glacier-04 thinks about cups.', arenaId: 'story_waterworks', theme: 'harbor_pier' },
      { title: 'Hold the Ridge', hook: 'Small feet, thin snow, and every gun the Ark has left.', arenaId: 'story_ridge_road', theme: 'green_ark_blastgates' },
    ],
  },
  melon_mint_mantis: {
    title: 'Last of the Orchard',
    chapters: [
      { title: 'Eight Quiet Vats', hook: 'There were nine seedlings. Go back down and count.', arenaId: 'story_hatchery_nine', theme: 'subterranean_hatchery' },
      { title: 'The Bridge', hook: 'Meet the tortoise who smells of butter. Bring eight reasons.', arenaId: 'story_long_bridge', theme: 'dmz_strait_bridge' },
      { title: 'Two Left', hook: 'The muzzle is off. Somebody small is chirping on the platform.', arenaId: 'story_terminus', theme: 'wasteland_ark_railyard' },
    ],
  },
  boba_basilisk: {
    title: 'Three Voices',
    chapters: [
      { title: 'First Vote', hook: 'Taro remembers, Pearl obeys, Straw asks. All in favor?', arenaId: 'story_lantern_night', theme: 'lantern_market' },
      { title: 'Chorus Wire', hook: 'T.A.B.S. thinks three minds are two too many.', arenaId: 'story_calibration', theme: 'atoll_proving_ground' },
      { title: 'The Last Table, from the Gate', hook: 'You are the final boss. Try not to win.', arenaId: 'story_ark_gate', theme: 'green_ark_blastgates' },
    ],
  },
};

/** @param {string | null | undefined} id */
export function hasSideStory(id) {
  return Boolean(id && SIDE_STORY_META[id]);
}

/** @returns {Record<string, number[]>} */
function readAll() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SIDE_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch {
    /* storage blocked or damaged: start fresh */
  }
  return {};
}

/** @param {Record<string, number[]>} all */
function writeAll(all) {
  try {
    localStorage.setItem(SIDE_KEY, JSON.stringify(all));
  } catch {
    /* storage blocked: progress lasts until the page closes */
  }
}

/** Chapters cleared, and the next one to play (the first again once all are cleared). @param {string} id @returns {{ cleared: number[], next: number, total: number }} */
export function loadSideProgress(id) {
  const total = SIDE_STORY_META[id]?.chapters.length || 0;
  const saved = readAll()[id];
  const cleared = Array.isArray(saved) ? [...new Set(saved.map(Number))].filter((n) => Number.isInteger(n) && n >= 1 && n <= total).sort((a, b) => a - b) : [];
  const next = SIDE_STORY_META[id]?.chapters.findIndex((_, i) => !cleared.includes(i + 1)) ?? -1;
  return { cleared, next: next + 1 || 1, total };
}

/** @param {string} id @param {number} chapter */
export function recordSideChapter(id, chapter) {
  const { cleared } = loadSideProgress(id);
  if (!cleared.includes(chapter)) writeAll({ ...readAll(), [id]: [...cleared, chapter] });
  return loadSideProgress(id);
}

/** @param {string} id */
export function clearSideProgress(id) {
  const all = readAll();
  delete all[id];
  writeAll(all);
}
