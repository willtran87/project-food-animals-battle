// @ts-check
/**
 * Banquet's chapter screen (`src/campaign/campaign-dossier.js`, styled in `campaign-dossier.css`).
 * Opens from "Comics and replays", and after every cleared course. A list of courses and characters on the left, and
 * whatever is picked in one large panel on the right. The words are in `campaign-dossier-text.js`.
 */
import './campaign-dossier.css';
import { kbd } from '../ui/key-labels.js';
import { ARENA_SPECS } from '../world/arenas.js';
import { COURSE_UNLOCK_ARENA } from './campaign-boss-ai.js';
import { buildClearedComicPlaylist, loadCampaignProgress } from './campaign-courses.js';
import { CHAPTERS, ENDING, PEOPLE, SATO_LAST_LOG } from './campaign-dossier-text.js';
import { summarizeCampaignMastery } from './campaign-save.js';
import { COURSE_BONUS_OBJECTIVES } from './campaign-story-beats.js';

/** @typedef {import('./campaign-director.js').CampaignDirector} Director */

const NUMS = [1, 2, 3, 4, 5, 6, 7];
const VALID_GRADES = new Set(['S', 'A', 'B', 'C']);

/** @param {unknown} s */
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (ch) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
  );

/** @param {unknown} v */
function safeNonNegInt(v) {
  if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) return 0;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** @param {unknown} sec */
function clock(sec) {
  const s = safeNonNegInt(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** @param {number} n @param {string} one @param {string} many */
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** @param {string} plate */
const cover = (plate) => `style="background-image:url('./comics/bg-${esc(plate)}.jpg')"`;

/** @param {unknown} grade */
const gradeChip = (grade) => {
  if (typeof grade !== 'string' || !VALID_GRADES.has(grade)) return '';
  return `<span class="chap-grade grade-${grade[0].toLowerCase()}" title="Grade ${esc(grade)}">${esc(grade)}</span>`;
};

/** @param {string} attrs @param {string} label @param {string} [key] @param {string} [cls] */
const button = (attrs, label, key = '', cls = '') =>
  `<button type="button" class="pause-link${cls ? ` ${cls}` : ''}" ${attrs}>${label}${key ? `<kbd>${key}</kbd>` : ''}</button>`;

/** @param {string} tape */
const listen = (tape) => `<button type="button" class="tape-play-btn" data-play-tape="${tape}">Listen</button>`;

/** A bonus goal as a sentence of its own, with its key. What it uncovers is told once it has been done. @param {number} n */
function bonusGoal(n) {
  const text = (COURSE_BONUS_OBJECTIVES[n]?.short || '').replace(/^Bonus: /, '').replace(/\((\{\w+\})\)/, '$1');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} to uncover a secret.`.replace(/\{(\w+)\}/g, (_, id) => kbd(id));
}

/** Everything the screen needs to know about where the player is. @param {Director} dir */
function read(dir) {
  const progress = loadCampaignProgress();
  dir.progress = progress;
  const cleared = new Set(progress.clearedCourses);
  const allDone = cleared.size >= 7;
  const afterCourse = dir._archiveOrigin === 'campaign';
  const open = (/** @type {number} */ n) => n <= progress.unlockedCourse || cleared.has(n);
  // The course to play next: the one after this win, or the newest one that has not been cleared
  const next = allDone ? 0 : afterCourse ? (dir.courseNum < 7 ? dir.courseNum + 1 : 0) : progress.unlockedCourse;
  const pick = dir._selectedCastKey || dir._pickedCourse || (afterCourse ? dir.courseNum : allDone ? 'end' : progress.unlockedCourse);
  return { progress, cleared, allDone, afterCourse, open, next, pick, known: cleared.size ? Math.max(...cleared) : 0 };
}

/** @typedef {ReturnType<typeof read>} View */

/** @param {View} v @param {number} n */
function courseRow(v, n) {
  const ch = CHAPTERS[n];
  const open = v.open(n);
  const star = v.progress.bonuses?.includes(n) ? '<span class="chap-star" title="Bonus done">★</span>' : '';
  const mark = v.cleared.has(n) ? star + gradeChip(v.progress.grades?.[n] || '') : n === v.next ? '<span class="chap-note">Next</span>' : '';
  return `
    <button type="button" class="chap-row${open ? '' : ' is-locked'}" data-pick="${n}">
      <span class="chap-thumb" ${cover(ch.cover)}></span>
      <span class="chap-num">${n}</span>
      <span class="chap-name">${open ? ch.title : 'Locked'}</span>
      ${mark}
    </button>`;
}

/** @param {View} v */
function listHtml(v) {
  const people = Object.entries(PEOPLE).map(([key, tell]) => {
    const who = tell(v.known);
    return `
      <button type="button" class="chap-row chap-person" data-cast-key="${key}">
        <span class="chap-name">${who.name}</span>
        <span class="chap-note">${who.status}</span>
      </button>`;
  });
  const ending = v.allDone
    ? `<button type="button" class="chap-row" data-pick="end">
         <span class="chap-thumb" ${cover(ENDING.cover)}></span>
         <span class="chap-name">${ENDING.title}</span>
       </button>`
    : '';
  return `
    ${NUMS.map((n) => courseRow(v, n)).join('')}
    ${ending}
    <h3 class="chap-group">Characters</h3>
    <div id="campaign-cast-strip">${people.join('')}</div>`;
}

/** Only one gold button on the screen: after a win that is the way on, in the footer. @param {View} v @param {number} n @param {string} label */
const playButton = (v, n, label) =>
  v.afterCourse ? button(`data-play-course="${n}"`, label) : button(`data-play-course="${n}" id="campaign-btn-continue"`, label, 'Enter', 'primary');

/** How the course that was just cleared went. @param {Director} dir @param {View} v */
function resultHtml(dir, v) {
  const lg = dir.lastGrade;
  if (!lg) return '';
  const n = dir.courseNum;
  const par = n >= 6 ? 135 : n >= 4 ? 105 : 95;
  const bonus = Boolean(dir.bonusDone || v.progress.bonuses?.includes(n));
  const stage = ARENA_SPECS[/** @type {KB.ArenaId} */ (COURSE_UNLOCK_ARENA[/** @type {1} */ (n)])];
  const safeGrade = typeof lg.grade === 'string' && VALID_GRADES.has(lg.grade) ? lg.grade : 'B';
  const hpPct = safeNonNegInt(lg.hpPct);
  const facts = [
    ['Time', `${clock(lg.timeSec)}, par ${clock(par)}`],
    ['Health left', `${hpPct}%`],
    ['Buildings smashed', safeNonNegInt(lg.destroyed)],
    ['Parries', safeNonNegInt(lg.parries)],
    ...(n === 5 ? [['Pens opened', `${safeNonNegInt(lg.pensFreed)} of 4`]] : []),
    ['Bonus', bonus ? 'Done' : 'Missed'],
  ];
  return `
    <div class="chap-result" id="campaign-yield-cert">
      <div class="chap-grade chap-grade-big grade-${safeGrade[0].toLowerCase()}" aria-label="Grade ${esc(safeGrade)}">${esc(safeGrade)}</div>
      <dl class="chap-facts">${facts.map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl>
    </div>
    ${stage ? `<p>${esc(stage.shortName)} is open for duels and brawls.</p>` : ''}`;
}

/** @param {Director} dir @param {View} v @param {number} n */
function courseHtml(dir, v, n) {
  const ch = CHAPTERS[n];
  if (!v.open(n)) {
    return `
      <div class="chap-cover is-locked" ${cover(ch.cover)}></div>
      <h3 class="chap-title">Course ${n} is locked</h3>
      <p>Clear course ${n - 1} to open it.</p>`;
  }
  const done = v.cleared.has(n);
  const justWon = v.afterCourse && n === dir.courseNum;
  const best = /** @type {{ destroyed?: number, timeSec?: number, parries?: number } | undefined} */ (v.progress.courseStats?.[n]);
  const bestTime = safeNonNegInt(best?.timeSec);
  const bestDestroyed = safeNonNegInt(best?.destroyed);
  const bestParries = safeNonNegInt(best?.parries);
  const bestRun = [
    bestTime ? clock(bestTime) : '',
    bestDestroyed ? count(bestDestroyed, 'building smashed', 'buildings smashed') : '',
    bestParries ? count(bestParries, 'parry', 'parries') : '',
  ].filter(Boolean);
  const found = done && v.progress.bonuses?.includes(n);
  return `
    <div class="chap-cover${justWon ? ' is-won' : ''}" ${cover(ch.cover)}></div>
    <h3 class="chap-title">Course ${n}: ${ch.title}</h3>
    <p class="chap-place">${ch.place}. People alive: ${n === 7 && !done ? 'nobody knows' : ch.people}</p>
    ${justWon ? resultHtml(dir, v) : `<p>${ch.about}</p><p><b>Goal</b>${ch.goal}</p>`}
    ${!justWon && done && bestRun.length ? `<p><b>Best run</b>${esc(bestRun.join(', '))}</p>` : ''}
    ${found ? `<p><b>Bonus found</b>${ch.secret}</p>` : `<p><b>Bonus</b>${bonusGoal(n)}</p>`}
    ${done ? `<p class="chap-said"><b>${ch.log.who}</b>${ch.log.said} ${listen(`c${n}`)}</p>` : ''}
    <div class="chap-actions">
      ${justWon ? '' : playButton(v, n, `Play course ${n}${done ? ' again' : ''}`)}
      ${button(`data-read-comic="${n}:intro"`, 'Opening comic')}
      ${done ? button(`data-read-comic="${n}:outro"`, 'Closing comic') + button(`data-read-comic="${n}:issue"`, 'Read both') : '<span class="chap-place">Clear the course to read how it ends.</span>'}
    </div>`;
}

/** @param {View} v @param {string} key */
function personHtml(v, key) {
  const who = PEOPLE[key](v.known);
  const stars = v.progress.bonuses?.length || 0;
  const last =
    key !== 'sato' || v.known < 7
      ? ''
      : stars >= 7
        ? `<p class="chap-said"><b>Her last log</b>${SATO_LAST_LOG} ${listen('blackbox')}</p>`
        : `<p><b>Her last log</b>Find all 7 bonuses to hear it. You have ${stars}.</p>`;
  return `
    <div class="chap-cover is-person${who.hidden ? ' is-hidden' : ''}" ${cover(who.cover)}>${who.art ? `<img src="${who.art}" alt="" />` : ''}</div>
    <div class="chap-who" id="campaign-cast-detail">
      <h3 class="chap-title">${who.name}</h3>
      <p class="chap-place">${who.hidden ? 'Not met yet' : who.role}</p>
      <p>${who.bio}</p>
      ${who.said ? `<p class="chap-said">${who.said}</p>` : ''}
      ${last}
    </div>`;
}

/** @param {View} v */
function endingHtml(v) {
  const m = summarizeCampaignMastery(v.progress);
  const safeRankCls = /^[a-z]+$/.test(m.rankClass) ? m.rankClass : 'b';
  const safeDestroyed = safeNonNegInt(m.destroyed);
  const safeTime = safeNonNegInt(m.timeSec);
  const facts = [
    ['Rank', m.sealTitle],
    ['Bonuses found', `${safeNonNegInt(m.bonusCount)} of 7`],
    ...(safeDestroyed ? [['Buildings smashed', safeDestroyed]] : []),
    ...(safeTime ? [['Total time', clock(safeTime)]] : []),
  ];
  return `
    <div class="chap-cover" ${cover(ENDING.cover)}></div>
    <h3 class="chap-title">${ENDING.title}</h3>
    ${ENDING.about.map((p) => `<p>${p}</p>`).join('')}
    <div class="chap-result is-total" id="campaign-finale-banner">
      <div class="chap-grade chap-grade-big grade-${safeRankCls}" aria-label="Overall grade ${esc(m.overallRank)}">${esc(m.overallRank)}</div>
      <dl class="chap-facts">${facts.map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join('')}</dl>
    </div>
    <div class="chap-actions">
      ${playButton(v, 7, 'Play the finale again')}
      ${button('data-read-comic="7:outro"', 'Read the ending')}
    </div>`;
}

/** Show whatever is picked in the right-hand panel, and mark it in the list. The list itself stays as it is. @param {Director} dir */
export function showChapterPick(dir) {
  const v = read(dir);
  const detail = /** @type {HTMLElement} */ (dir.roadModal.querySelector('.chap-detail'));
  detail.innerHTML = typeof v.pick === 'string' ? (v.pick === 'end' ? endingHtml(v) : personHtml(v, v.pick)) : courseHtml(dir, v, v.pick);
  detail.scrollTop = 0;
  for (const row of /** @type {NodeListOf<HTMLElement>} */ (dir.roadModal.querySelectorAll('.chap-row'))) {
    const on = (row.dataset.pick || row.dataset.castKey) === String(v.pick);
    row.classList.toggle('is-picked', on);
    if (on) row.setAttribute('aria-current', 'true');
    else row.removeAttribute('aria-current');
  }
}

/** @param {Director} dir */
function eraseHtml(dir) {
  if (!dir._resetArmed) return button('data-road-act="arm-reset" id="campaign-btn-reset-progress"', 'Erase progress', '', 'danger');
  return `
    <span>Erase all seven courses?</span>
    ${button('data-road-act="confirm-new-run" id="campaign-btn-confirm-new-run"', 'Erase and start over', '', 'danger')}
    ${button('data-road-act="confirm-clear-only" id="campaign-btn-confirm-clear"', 'Just erase', '', 'danger')}
    ${button('data-road-act="cancel-reset"', 'Keep it')}`;
}

/** Build the whole screen in `dir.roadModal`. @param {Director} dir */
export function renderCampaignRoadModal(dir) {
  const v = read(dir);
  const n = dir.courseNum;
  const comics = buildClearedComicPlaylist(v.progress, 'all', 1).length;
  const stars = v.progress.bonuses?.length || 0;
  const tally = `${v.allDone ? 'All 7' : `${v.cleared.size} of 7`} courses cleared${stars ? `, ${count(stars, 'bonus', 'bonuses')} found` : ''}`;
  const hasNext = v.afterCourse && n < 7;
  const leave = v.afterCourse
    ? [
        button('data-road-act="replay"', 'Play it again', 'R'),
        button('data-road-act="title" id="campaign-btn-return-title"', 'Title screen', hasNext ? 'Esc' : 'Enter', hasNext ? '' : 'primary'),
        hasNext ? button('data-road-act="next" id="campaign-btn-next-course"', `Next: ${CHAPTERS[n + 1].title}`, 'Enter', 'primary') : '',
      ]
    : [button('data-road-act="close-archive" id="campaign-btn-close-archive"', 'Back', 'Esc')];
  dir.roadModal.innerHTML = `
    <div class="campaign-road-card" role="dialog" aria-label="Banquet Shell’s story">
      <header class="chap-head">
        <h2>${v.afterCourse ? `Course ${n} cleared` : 'Banquet Shell’s story'}</h2>
        <p>${tally}</p>
      </header>
      <nav class="chap-list" aria-label="Courses and characters">${listHtml(v)}</nav>
      <section class="chap-detail" aria-live="polite"></section>
      <footer class="chap-foot">
        ${button('data-road-act="read-all" id="campaign-btn-read-all"', `Read all comics (${comics})`)}
        <div class="chap-erase">${eraseHtml(dir)}</div>
        <div class="chap-leave">${leave.join('')}</div>
      </footer>
    </div>`;
  showChapterPick(dir);
}
