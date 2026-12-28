// @ts-check
/** What the title screen shows in Story mode for the picked titan (`src/ui/title-story.js`). */
import { loadCampaignProgress } from '../campaign/campaign-save.js';
import { SIDE_STORY_META, hasSideStory, loadSideProgress } from '../campaign/side-save.js';
import { buildStoryTrackPips, renderStoryTrackHtml } from './title-deck.js';
import { STORY_HOOKS } from './title-widgets.js';

/** Where each of the tortoise's seven issues takes place (index = issue number - 1). @type {KB.ArenaId[]} */
const STORY_ARENAS = [
  'atoll_proving_ground',
  'coastal_agro_port',
  'subterranean_hatchery',
  'dmz_strait_bridge',
  'capital_processing_citadel',
  'wasteland_ark_railyard',
  'green_ark_blastgates',
];

/**
 * @typedef {{ stage: KB.ArenaId, backdrop: KB.ArenaId, badge: string, track: string, trackPips: Array<{ cls: string, title: string, text: string }>, hook: string, start: string, empty: boolean, erase: string }} StoryView
 */

/** @param {string} titanId @returns {StoryView} */
export function readStoryView(titanId) {
  return hasSideStory(titanId) ? readSideView(titanId) : readTortoiseView();
}

/** @returns {StoryView} */
function readTortoiseView() {
  const prog = loadCampaignProgress();
  const num = prog.unlockedCourse || 1;
  const cleared = prog.clearedCourses.length;
  const allDone = cleared >= 7;
  const stage = STORY_ARENAS[num - 1] || STORY_ARENAS[0];
  return {
    stage,
    backdrop: allDone ? 'eden_domes' : stage,
    badge: allDone ? '7/7 CLEARED ★' : `${cleared}/7 CLEARED`,
    track: renderStoryTrackHtml(prog),
    trackPips: buildStoryTrackPips(prog),
    hook: STORY_HOOKS[Math.min(7, num)],
    start: allDone ? 'REPLAY FINALE (#7)' : num > 1 ? `CONTINUE ISSUE #${num}` : 'BEGIN ISSUE #1',
    empty: num <= 1 && !cleared,
    erase: 'Erase story progress?',
  };
}

/** @param {string} titanId @returns {StoryView} */
function readSideView(titanId) {
  const meta = SIDE_STORY_META[titanId];
  const { cleared, next, total } = loadSideProgress(titanId);
  const allDone = cleared.length >= total;
  const chapter = meta.chapters[next - 1];
  const trackPips = meta.chapters.map((c, i) => {
    const n = i + 1;
    const cls = `camp-pip${cleared.includes(n) ? ' cleared' : ''}${n === next && !allDone ? ' active' : ''}`;
    return { cls, title: `Chapter ${n}: ${c.title}`, text: String(n) };
  });
  const esc = (/** @type {string} */ s) =>
    s.replace(/[&<>"']/g, (ch) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const track = trackPips.map((p) => `<i class="${esc(p.cls)}" title="${esc(p.title)}">${esc(p.text)}</i>`).join('');
  return {
    stage: chapter.arenaId,
    backdrop: allDone ? 'eden_domes' : chapter.theme,
    badge: `${meta.title.toUpperCase()} ${cleared.length}/${total}${allDone ? ' ★' : ''}`,
    track,
    trackPips,
    hook: chapter.hook,
    start: allDone ? 'REPLAY CHAPTER 1' : next > 1 ? `CONTINUE CHAPTER ${next}` : 'BEGIN CHAPTER 1',
    empty: !cleared.length,
    erase: 'Erase this story?',
  };
}
