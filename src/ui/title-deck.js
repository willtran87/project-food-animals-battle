// @ts-check
/**
 * Title Menu counter, name plates, story track & icon buttons (`src/ui/title-deck.js`).
 * The four titans stand in four columns on the stage, so their names sit in the same four columns on the counter below.
 */
import { LEVELS } from '../combat/difficulty.js';
import { TITAN_SPECS } from '../titans/specs.js';
import { ICONS } from './pixel-icons.js';

/** Left-to-right order in which the titans stand on the title stage. */
export const STAGE_ORDER = /** @type {KB.TitanId[]} */ ([
  'sandwich_tortoise',
  'boba_basilisk',
  'melon_mint_mantis',
  'yogurt_yeti',
]);

/** Top-right icon buttons; each shows its label on hover, while active, and to screen readers. */
export function renderTitleUtilBarHtml() {
  /** @param {string} act @param {string} key @param {string} label @param {string} icon */
  const btn = (act, key, label, icon) =>
    `<button class="title-util-btn" data-tact="${act}" id="title-btn-${act}" title="${label} [${key}]">${icon}<span class="tub-label">${label}</span></button>`;
  return `
    <button class="title-util-btn has-label" data-tact="controls" id="title-btn-controls" title="How to play [H]"><span class="tub-label">How to play</span></button>
    ${btn('random', 'R', 'Random fighter', ICONS.random)}
    ${btn('film', 'F', 'Watch the film', ICONS.film)}
    ${btn('mute', 'M', 'Sound on', ICONS.sound + ICONS.muted)}
    ${btn('tune', '~', 'Settings', ICONS.settings)}
    ${btn('art', 'Tab', 'Hide menu', ICONS.scene)}`;
}

/** Name plates, one under each titan. The spare corner holds Details (your fighter) or Rival (1v1 Duel). */
function renderTitlePlatesHtml() {
  return STAGE_ORDER.map((id) => {
    const sp = TITAN_SPECS[id];
    const theme = `#${sp.themeColor.toString(16).padStart(6, '0')}`;
    return `
      <div class="title-plate" style="--card-theme:${theme}">
        <button class="title-titan-card" data-pick-titan="${id}">
          <span class="ttc-name">${sp.name}</span>
          <span class="ttc-epithet">${sp.epithet.replace(/^The /, '')}</span>
        </button>
        <button class="title-plate-btn plate-rival" data-pick-rival="${id}" title="Fight ${sp.name} [V]">Rival</button>
        <button class="title-plate-btn plate-details" data-tact="details" aria-controls="title-dossier" title="Armor, attacks and companion [I]">Details</button>
      </div>`;
  }).join('');
}

const VALID_GRADES = new Set(['S', 'A', 'B', 'C']);

/** @param {unknown} s */
function escapeHtml(s) {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (ch) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
  );
}

/**
 * Structured descriptors for the seven story issues so DOM builders can render via `textContent`.
 * @param {{ unlockedCourse: number, clearedCourses: number[], grades?: Record<number, string>, bonuses?: number[] }} prog
 * @returns {Array<{ cls: string, title: string, text: string }>}
 */
export function buildStoryTrackPips(prog) {
  const clearedCourses = Array.isArray(prog?.clearedCourses) ? prog.clearedCourses : [];
  const bonuses = Array.isArray(prog?.bonuses) ? prog.bonuses : [];
  const rawUnlocked = Number(prog?.unlockedCourse);
  const next = Number.isFinite(rawUnlocked) ? Math.max(1, Math.min(7, Math.trunc(rawUnlocked))) : 1;
  const done = clearedCourses.length >= 7;
  return [1, 2, 3, 4, 5, 6, 7].map((n) => {
    const cleared = clearedCourses.includes(n);
    const rawGrade = prog?.grades?.[n];
    const grade = typeof rawGrade === 'string' && VALID_GRADES.has(rawGrade) ? rawGrade : '';
    const star = bonuses.includes(n);
    const cls = `camp-pip${cleared ? ' cleared' : ''}${grade === 'S' ? ' gr-s' : ''}${n === next && !done ? ' active' : ''}`;
    const title = `Issue #${n}${grade ? `, grade ${grade}` : ''}${star ? ', bonus earned' : ''}`;
    return { cls, title, text: star ? '★' : grade || String(n) };
  });
}

/**
 * The seven story issues in order: grade if cleared, number if not.
 * @param {{ unlockedCourse: number, clearedCourses: number[], grades?: Record<number, string>, bonuses?: number[] }} prog
 */
export function renderStoryTrackHtml(prog) {
  return buildStoryTrackPips(prog)
    .map((p) => `<i class="${escapeHtml(p.cls)}" title="${escapeHtml(p.title)}">${escapeHtml(p.text)}</i>`)
    .join('');
}

/** @param {string} arenasHtml */
export function renderTitleDeckHtml(arenasHtml) {
  return `
    <div class="title-dossier" id="title-dossier"></div>

    <div class="title-roster-grid" id="title-roster-grid" role="group" aria-label="Choose your fighter">
      ${renderTitlePlatesHtml()}
    </div>

    <div class="title-setup-bar" id="title-setup-bar">
      <div class="title-picks">
        <div class="title-mode-group" id="title-mode-bar" role="group" aria-label="Game mode">
          <button class="title-mode-chip" data-pick-mode="campaign" id="title-mode-campaign">Story</button>
          <button class="title-mode-chip" data-pick-mode="duel_1v1" id="title-mode-1v1">1v1 Duel</button>
          <button class="title-mode-chip" data-pick-mode="four_way_ffa" id="title-mode-ffa">4-Way Brawl</button>
          <button class="title-mode-chip" data-pick-mode="practice" id="title-mode-practice">Practice</button>
        </div>
        <div class="title-mode-group title-level-group" role="group" aria-label="Difficulty">
          ${LEVELS.map((l, i) => `<button class="title-mode-chip" data-pick-level="${i}" title="${l.hint}">${l.name}</button>`).join('')}
        </div>
      </div>

      <div class="title-campaign-tools" id="title-campaign-tools">
        <div class="title-track" id="title-story-track"></div>
        <div class="title-arena-info">
          <span class="title-arena-name" id="title-camp-badge">0/7 CLEARED</span>
          <span class="title-arena-hook" id="title-story-hook"></span>
        </div>
        <button class="title-text-btn" data-tact="archive" id="title-btn-archive" title="Re-read comics and replay cleared issues [C]">Comics and replays</button>
        <button class="title-text-btn is-danger" data-tact="reset-run" id="title-btn-reset-run">Reset story</button>
      </div>

      <div class="title-arena-group" id="title-arena-bar">
        <div class="title-arena-chips" role="group" aria-label="Stage">${arenasHtml}</div>
        <div class="title-arena-info">
          <span class="title-arena-name" id="title-arena-name"></span>
          <span class="title-arena-hook" id="title-arena-hook"></span>
        </div>
      </div>

      <button class="title-start-btn" data-tact="start" id="title-btn-start">
        <span class="tsb-label">ENTER THE BREACH</span>
        <span class="tsb-sub"><span id="title-start-sub"></span><kbd>Enter</kbd></span>
      </button>
    </div>`;
}
