// @ts-check
/**
 * Wild Harvest — Prestige Graphic-Novel Strategic Dossier & Comic Chronicle Rack (`src/campaign/campaign-dossier.js`).
 * Extracted from `campaign-director.js` to house:
 *  - Post-Course Yield Certification Stamp Card (Grade Seal, HP %, Time vs Par, ★ Bonus, Unlocked Skirmish Arena, Field Log)
 *  - 7-Node Extinction Timeline Bar (`#1 8.42B` -> `#7 0 BPM` with grades & bonus stars)
 *  - 3-Act Comic-Rack Issue Cards with cropped HD `public/comics/bg-*.jpg` cover banners & biome icons
 */
import { SEVEN_COURSES_INDEX } from './comic-data.js';
import { COURSE_BONUS_LOGS, COURSE_FIELD_LOGS } from './comic-data-late.js';
import { buildClearedComicPlaylist, loadCampaignProgress } from './campaign-courses.js';
import { summarizeCampaignMastery } from './campaign-save.js';
import { COURSE_UNLOCK_ARENA } from './campaign-boss-ai.js';
import { ARENA_SPECS } from '../world/arenas.js';
import { ARENA_BIOME_ICONS } from '../ui/title-widgets.js';

/** @type {Record<number, { cover: string, pop: string, act: 1 | 2 | 3, eraLbl: string }>} */
const ISSUE_RACK_META = {
  1: { cover: './comics/bg-atoll-crater.jpg', pop: '8.42B', act: 1, eraLbl: 'ACT I' },
  2: { cover: './comics/bg-coastal-port.jpg', pop: '8.14B', act: 1, eraLbl: 'ACT I' },
  3: { cover: './comics/bg-cloning-hatchery.jpg', pop: '6.48B', act: 1, eraLbl: 'ACT I' },
  4: { cover: './comics/bg-strait-bridge.jpg', pop: '3.12B', act: 2, eraLbl: 'ACT II' },
  5: { cover: './comics/bg-slaughterhouse-pit.jpg', pop: '620M', act: 2, eraLbl: 'ACT II' },
  6: { cover: './comics/bg-ash-railyard.jpg', pop: '< 2M', act: 3, eraLbl: 'ACT III' },
  7: { cover: './comics/bg-green-ark-gates.jpg', pop: '0 BPM', act: 3, eraLbl: 'FINALE' },
};

/** @param {number} sec */
function fmtClock(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Render the Strategic Escalation Dossier / Graphic-Novel Chronicle modal into `dir.roadModal`.
 * Preserves all interactive `data-*` selectors and DOM IDs used by gameplay and automated verification.
 * @param {import('./campaign-director.js').CampaignDirector} dir
 */
export function renderCampaignRoadModal(dir) {
  dir.progress = loadCampaignProgress();
  const clearedSet = new Set(dir.progress.clearedCourses);
  const allDone = clearedSet.size >= 7;
  const isMenuArchive = dir._archiveOrigin !== 'campaign';
  const hasNext = !isMenuArchive && dir.courseNum < 7;
  const nextCourse = SEVEN_COURSES_INDEX[Math.min(6, dir.courseNum)];
  const curCourse = SEVEN_COURSES_INDEX[dir.courseNum - 1] || SEVEN_COURSES_INDEX[0];
  const allSpreadsCount = buildClearedComicPlaylist(dir.progress, 'all', 1).length;

  // 1. 7-Node Extinction Timeline Bar
  const timelineHtml = SEVEN_COURSES_INDEX.map((c) => {
    const rm = ISSUE_RACK_META[c.num];
    const isClr = clearedSet.has(c.num);
    const isUnl = c.num <= dir.progress.unlockedCourse || isClr;
    const isCur = isMenuArchive ? c.num === dir.progress.unlockedCourse && !allDone : c.num === dir.courseNum;
    const gr = dir.progress.grades?.[c.num] || '';
    const star = dir.progress.bonuses?.includes(c.num) ? '★' : '';
    const cls = ['ext-node', isClr ? 'cleared' : '', isCur ? 'current' : '', !isUnl ? 'locked' : '']
      .filter(Boolean)
      .join(' ');
    return `
      <button type="button" class="${cls}" data-pick-course="${c.num}" data-act="${rm.act}" title="Issue #${c.num}: ${c.title} (${rm.pop})">
        <span class="ext-num">#${c.num}${gr ? `·${gr}` : ''}${star}</span>
        <span class="ext-pop">${rm.pop}</span>
      </button>`;
  }).join('');

  // 2. Post-Course Yield Certification Stamp Card (when arriving directly from a Course clear!)
  let yieldStampHtml = '';
  if (!isMenuArchive && dir.lastGrade) {
    const lg = dir.lastGrade;
    const parSec = dir.courseNum >= 6 ? 135 : dir.courseNum >= 4 ? 105 : 95;
    const unlockId = COURSE_UNLOCK_ARENA[dir.courseNum];
    const unlockSpec = unlockId ? ARENA_SPECS[unlockId] : null;
    const unlockIcon = unlockId ? ARENA_BIOME_ICONS[unlockId] || '' : '';
    const bonusDone = Boolean(dir.bonusDone || dir.progress.bonuses?.includes(dir.courseNum));
    const logLine = COURSE_FIELD_LOGS[dir.courseNum] || '';
    const bonusLog = bonusDone ? COURSE_BONUS_LOGS[dir.courseNum] || '' : '';
    yieldStampHtml = `
      <div class="yield-cert-card" id="campaign-yield-cert">
        <div class="ycc-seal-wrap">
          <span class="ycc-kicker">ISSUE #0${dir.courseNum} CERTIFIED</span>
          <span class="ycc-grade grade-${lg.grade.toLowerCase()}">${lg.grade}</span>
        </div>
        <div class="ycc-body">
          <div class="ycc-metrics">
            <span class="ycc-chip"><b>HP</b> ${lg.hpPct}%</span>
            <span class="ycc-chip"><b>TIME</b> ${fmtClock(lg.timeSec)} / ${fmtClock(parSec)} PAR</span>
            <span class="ycc-chip${bonusDone ? ' bonus-ok' : ''}"><b>★ BONUS</b> ${bonusDone ? 'COMPLETE' : 'MISSED'}</span>
            ${
              unlockSpec
                ? `<span class="ycc-chip arena-unlock">${unlockIcon}<b>SKIRMISH UNLOCKED:</b> ${unlockSpec.shortName}</span>`
                : ''
            }
          </div>
          ${logLine ? `<div class="ycc-log">${logLine}</div>` : ''}
          ${
            bonusLog
              ? `<div class="campaign-bonus-log">${bonusLog}</div>`
              : `<div class="campaign-bonus-redacted">[★ BONUS INTEL REDACTED — COMPLETE COURSE ${dir.courseNum} BONUS DIRECTIVE TO DECRYPT]</div>`
          }
        </div>
      </div>
    `;
  }

  // 3. 3-Act Comic-Rack Issue Cards with HD Cover Banner Strips & Biome Icons
  const itemsHtml = SEVEN_COURSES_INDEX.map((c) => {
    const rm = ISSUE_RACK_META[c.num] || ISSUE_RACK_META[1];
    const isCleared = clearedSet.has(c.num);
    const isUnlocked = c.num <= dir.progress.unlockedCourse || isCleared;
    const isNextFocus = isMenuArchive
      ? c.num === dir.progress.unlockedCourse && !allDone
      : (!allDone && c.num === dir.courseNum + 1) || (allDone && c.num === 7);
    const cls = [
      'campaign-issue-item',
      isCleared ? 'cleared' : '',
      !isUnlocked ? 'locked' : '',
      isNextFocus ? 'current' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const statusTag = isCleared ? 'CERTIFIED' : isUnlocked ? 'READY' : 'CLASSIFIED';
    const grade = dir.progress.grades?.[c.num] || '';
    const hasBonusStar = Boolean(dir.progress.bonuses?.includes(c.num));
    const starHtml = hasBonusStar ? `<span class="campaign-bonus-star" title="Story Bonus Objective Completed">★</span>` : '';
    const gradeHtml = isCleared && grade ? `<span class="campaign-grade-badge grade-${grade.toLowerCase()}">${grade}</span>` : '';
    const badgeNum = String(c.num).padStart(2, '0');
    const outroLbl = c.num === 7 ? 'Epilogue' : 'Outro';
    const arenaId = COURSE_UNLOCK_ARENA[c.num];
    const biomeIcon = arenaId ? ARENA_BIOME_ICONS[arenaId] || '' : '';
    const actionsHtml = isUnlocked
      ? `<div class="campaign-issue-actions">
           <button type="button" class="issue-act-btn play" data-play-course="${c.num}" title="Play Course ${c.num}">&#9654; Play</button>
           <button type="button" class="issue-act-btn" data-read-comic="${c.num}:intro" title="Re-read Issue #${c.num} Opening Panels">Intro Comic</button>
           ${
             isCleared
               ? `<button type="button" class="issue-act-btn" data-read-comic="${c.num}:outro" title="Re-read Issue #${c.num} ${outroLbl} Panels">${outroLbl} Comic</button>
                  <button type="button" class="issue-act-btn full" data-read-comic="${c.num}:issue" title="Read Issue #${c.num} Opening + ${outroLbl} back-to-back">Full Issue</button>`
               : `<span class="issue-act-locked" title="Clear Course ${c.num} to unlock its closing comic spread">${outroLbl} Locked</span>`
           }
         </div>`
      : '';
    const logHtml =
      isCleared && COURSE_FIELD_LOGS[c.num]
        ? `<div class="campaign-issue-log">${COURSE_FIELD_LOGS[c.num]}${
            hasBonusStar && COURSE_BONUS_LOGS[c.num]
              ? `<div class="campaign-bonus-log">${COURSE_BONUS_LOGS[c.num]}</div>`
              : `<div class="campaign-bonus-redacted">[★ BONUS INTEL REDACTED]</div>`
          }</div>`
        : '';
    return `
      <div class="${cls}" data-pick-course="${c.num}" data-act="${rm.act}">
        <div class="issue-cover-strip" style="background-image:url('${rm.cover}')">
          <span class="issue-corner-tag">ISSUE #${badgeNum} &bull; ${rm.eraLbl}</span>
          <span class="issue-pop-pill">${rm.pop}</span>
        </div>
        <div class="issue-card-body">
          <div class="campaign-issue-top">
            <span class="campaign-issue-biome">${biomeIcon}<span>${c.setting}</span></span>
            ${starHtml}${gradeHtml}<b class="campaign-issue-seal">${statusTag}</b>
          </div>
          <div class="campaign-issue-name"><strong>${c.title.split('//')[1]?.trim() || c.title}</strong></div>
          <div class="campaign-issue-scale">${c.scale}</div>
          ${logHtml}
          ${actionsHtml}
        </div>
      </div>
    `;
  }).join('');

  const stampLabel = allDone
    ? 'YEAR ZERO POST-HUMAN // ALL 7 ISSUES ARCHIVED'
    : isMenuArchive
      ? `ARCHIVE: ${clearedSet.size}/7 COURSES CLEARED • ${allSpreadsCount}/14 SPREADS UNLOCKED`
      : dir.courseNum >= 5
        ? 'COLLAR SEVERED // FERAL EXODUS'
        : 'ARMS RACE ESCALATING // CLICK ANY UNLOCKED ISSUE';

  const summaryHtml = isMenuArchive
    ? allDone
      ? `<strong>Complete Graphic Novel Unlocked (14/14 Spreads):</strong> Re-read any Issue’s Opening, Outro, or Epilogue panels below, binge-read the entire chronicle in order, replay any Course, or start a fresh run.`
      : `<strong>Campaign Chronicle (${clearedSet.size} of 7 Cleared):</strong> Re-read any unlocked Opening or cleared Closing comic spread without combat, deploy directly into any unlocked Course, or clear your save to start over from Issue #1.`
    : allDone
      ? `<strong>Seven Courses Complete:</strong> <em>Banquet Shell</em> held open Project Green Ark’s exterior nursery bay until the surface broods escaped into the snow. Deep underground, <strong>T.A.B.S. v1.0</strong> watches empty chairs and hibernating war-frames—setting the table for <em>Harvest Friends</em> and <em>Harvest Protocol</em>.`
      : `<strong>${curCourse.title} Complete:</strong> ${curCourse.summary} Re-read any unlocked comic panels below or deploy directly into <strong>${nextCourse.title}</strong>.`;

  const resetControlsHtml = dir._resetArmed
    ? `<div class="campaign-reset-confirm" id="campaign-reset-confirm">
         <span class="crc-lbl">Reset Run Progress?</span>
         <button type="button" class="comic-btn danger" data-road-act="confirm-new-run" id="campaign-btn-confirm-new-run">Restart Game (Issue #1)</button>
         <button type="button" class="comic-btn danger-outline" data-road-act="confirm-clear-only" id="campaign-btn-confirm-clear">Clear Save Only</button>
         <button type="button" class="comic-btn" data-road-act="cancel-reset">Cancel</button>
       </div>`
    : `<button type="button" class="comic-btn danger-outline" data-road-act="arm-reset" id="campaign-btn-reset-progress">Clear Progress / New Run</button>`;

  let rightNavHtml = '';
  if (isMenuArchive) {
    const closeLbl = dir._archiveOrigin === 'pause' ? 'Back to Pause Menu' : 'Back to Title Screen';
    const contLbl = allDone ? 'Replay Course 7 Finale' : `Play Issue #${dir.progress.unlockedCourse}`;
    rightNavHtml = `
      <button type="button" class="comic-btn" data-road-act="close-archive" id="campaign-btn-close-archive">${closeLbl} <kbd>Esc</kbd></button>
      <button type="button" class="comic-btn primary" data-road-act="continue-unlocked" id="campaign-btn-continue">${contLbl}</button>
    `;
  } else {
    const nextBtnHtml = hasNext
      ? `<button type="button" class="comic-btn primary" data-road-act="next" id="campaign-btn-next-course">
           Deploy Course ${dir.courseNum + 1}: ${nextCourse.title.split('//')[1]?.trim() || ''}
         </button>`
      : `<button type="button" class="comic-btn primary" data-road-act="title" id="campaign-btn-return-title">Return to Title Menu</button>`;
    const extraTitleBtn = hasNext
      ? `<button type="button" class="comic-btn" data-road-act="title" id="campaign-btn-return-title">Title Menu</button>`
      : '';
    rightNavHtml = `
      <button type="button" class="comic-btn" data-road-act="reread">Re-Read Issue #${dir.courseNum}</button>
      <button type="button" class="comic-btn" data-road-act="replay">Replay Course ${dir.courseNum}</button>
      ${extraTitleBtn}
      ${nextBtnHtml}
    `;
  }

  const mastery = allDone ? summarizeCampaignMastery(dir.progress) : null;
  const finaleBannerHtml = mastery
    ? `
      <div class="campaign-finale-banner" id="campaign-finale-banner">
        <div class="cfb-left">
          <span class="cfb-seal">POST-HUMAN DAWN // YEAR ZERO</span>
          <span class="cfb-rank grade-${mastery.rankClass}">${mastery.overallRank}</span>
        </div>
        <div class="cfb-mid">
          <div class="cfb-title">CHRONICLE COMPLETE &bull; ${mastery.sealTitle}</div>
          <div class="cfb-stars">${mastery.starsBar} <span>(${mastery.bonusCount}/7 STORY BONUS STARS)</span></div>
        </div>
        <div class="cfb-metrics">
          <span class="cfb-chip"><b>${mastery.destLabel}</b></span>
          <span class="cfb-chip"><b>${mastery.timeLabel}</b></span>
          <span class="cfb-chip"><b>4/4 TITANS FREE</b></span>
        </div>
      </div>
    `
    : '';

  dir.roadModal.innerHTML = `
    <div class="campaign-road-card${allDone ? ' all-cleared' : ''}">
      <div class="campaign-road-head">
        <h2>${allDone ? 'Post-Human Surface Chronicle' : isMenuArchive ? 'Comic Chronicle & Chapter Select' : 'Strategic Escalation Dossier'}</h2>
        <span class="comic-stamp">${stampLabel}</span>
      </div>
      <div class="extinction-timeline" aria-label="Seven Courses Extinction Timeline">${timelineHtml}</div>
      ${yieldStampHtml}
      ${finaleBannerHtml}
      <p class="campaign-road-summary">${summaryHtml}</p>
      <div class="campaign-road-list">${itemsHtml}</div>
      <div class="campaign-road-footer">
        <div class="campaign-road-util">
          <button type="button" class="comic-btn archive-all-btn" data-road-act="read-all" id="campaign-btn-read-all">
            Read All Unlocked Comics (${allSpreadsCount})
          </button>
          ${resetControlsHtml}
        </div>
        <div class="campaign-road-nav">
          ${rightNavHtml}
        </div>
      </div>
    </div>
  `;
}
