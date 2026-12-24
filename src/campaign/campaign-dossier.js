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
import { COURSE_BONUS_OBJECTIVES } from './campaign-story-beats.js';
import { buildClearedComicPlaylist, loadCampaignProgress } from './campaign-courses.js';
import { summarizeCampaignMastery } from './campaign-save.js';
import { COURSE_UNLOCK_ARENA } from './campaign-boss-ai.js';
import { ARENA_SPECS } from '../world/arenas.js';
import { showKeys } from '../ui/key-labels.js';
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
    const popLbl = isUnl ? (c.num === 7 && !isClr ? 'LOCKDOWN' : rm.pop) : 'LOCKED';
    return `
      <button type="button" class="${cls}" data-pick-course="${c.num}" data-act="${rm.act}" title="Issue #${c.num}: ${isUnl ? `${c.title} (${popLbl})` : 'CLASSIFIED DIRECTIVE'}">
        <span class="ext-num">#${c.num}${gr ? `·${gr}` : ''}${star}</span>
        <span class="ext-pop">${popLbl}</span>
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
    const bonusHint = COURSE_BONUS_OBJECTIVES[dir.courseNum]?.short || `COURSE ${dir.courseNum} BONUS DIRECTIVE`;
    const yccKicker =
      dir.courseNum >= 7
        ? 'YEAR ZERO // SURFACE FREE'
        : dir.courseNum >= 5
          ? `ISSUE #0${dir.courseNum} // OFF THE MENU`
          : `ISSUE #0${dir.courseNum} CERTIFIED`;
    yieldStampHtml = `
      <div class="yield-cert-card" id="campaign-yield-cert">
        <div class="ycc-seal-wrap">
          <span class="ycc-kicker">${yccKicker}</span>
          <span class="ycc-grade grade-${lg.grade.toLowerCase()}">${lg.grade}</span>
        </div>
        <div class="ycc-body">
          <div class="ycc-metrics">
            <span class="ycc-chip"><b>HP</b> ${lg.hpPct}%</span>
            <span class="ycc-chip"><b>TIME</b> ${fmtClock(lg.timeSec)} / ${fmtClock(parSec)} PAR</span>
            ${(lg.destroyed || 0) > 0 ? `<span class="ycc-chip"><b>RAZED</b> ${lg.destroyed}</span>` : ''}
            ${(lg.parries || 0) > 0 ? `<span class="ycc-chip"><b>PARRIES</b> ${lg.parries}</span>` : ''}
            ${dir.courseNum === 5 && (lg.pensFreed || 0) > 0 ? `<span class="ycc-chip bonus-ok"><b>PENS</b> ${lg.pensFreed}/4</span>` : ''}
            <span class="ycc-chip${bonusDone ? ' bonus-ok' : ''}"><b>★ BONUS</b> ${bonusDone ? 'COMPLETE' : 'MISSED'}</span>
            ${
              unlockSpec
                ? `<span class="ycc-chip arena-unlock">${unlockIcon}<b>SKIRMISH UNLOCKED:</b> ${unlockSpec.shortName}</span>`
                : ''
            }
          </div>
          ${logLine ? `<div class="ycc-log">${logLine} <button type="button" class="tape-play-btn" data-play-tape="c${dir.courseNum}" title="Play recovered audio field log">&#9654; PLAY LOG</button></div>` : ''}
          ${
            bonusLog
              ? `<div class="campaign-bonus-log">${bonusLog}</div>`
              : `<div class="campaign-bonus-redacted">[★ INTEL REDACTED — HINT: ${showKeys(bonusHint).toUpperCase()}]</div>`
          }
        </div>
      </div>
    `;
  }

  // 2b. Dynamic 5-Badge Herd & Cast Status Strip (Interactive Dossier Bios!)
  const maxCleared = clearedSet.size > 0 ? Math.max(...clearedSet) : 0;
  const c = maxCleared;
  const castBadges = [
    ['banquet', 'BANQUET', c >= 5 ? 'FREE ALPHA' : c >= 3 ? 'LEASH CRACKING' : 'COLLARED', c >= 5 ? 'free' : c >= 3 ? 'warn' : ''],
    ['pip', 'PIP (07)', c < 3 ? 'BY YOUR SIDE' : c === 3 ? 'TARGETED' : c === 4 ? 'HELD IN PEN 04' : c < 7 ? 'PACK FREE' : 'IN THE SNOW', c >= 5 ? 'free' : c >= 3 ? 'warn' : ''],
    ['glacier', 'GLACIER-04', c < 2 ? 'UNKNOWN' : c < 5 ? 'RETREATED' : c < 7 ? 'UNMUZZLED' : 'FREE ON RIDGE', c >= 5 ? 'free' : c >= 2 ? 'warn' : ''],
    ['reaper', 'REAPER', c >= 7 ? 'FREE ON RIDGE' : c >= 6 ? 'UNMUZZLED' : c === 5 ? 'MUZZLED' : c === 4 ? 'RETREATED' : 'EDEN BIO-CORP', c >= 6 ? 'free' : c >= 4 ? 'warn' : ''],
    ['sato', 'SATO / T.A.B.S.', c < 2 ? 'FIELD MONITOR' : c < 4 ? 'QUIET DISSENT' : c === 4 ? 'LOGGING BREACH' : c === 5 ? 'OVER-RIDING' : c === 6 ? 'NURSERY DECK' : 'ARCHIVE // 0 BPM', c >= 7 ? 'archive' : c >= 4 ? 'warn' : ''],
  ];
  const bonusCount = (dir.progress.bonuses || []).length;
  const selCast = dir._selectedCastKey || '';
  /** @type {Record<string, { title: string, bio: string, quote: string }>} */
  const CAST_DOSSIER = {
    banquet: {
      title: 'ASSET BANQUET-01 // BRIOCHE TITAN TORTOISE (192KT)',
      bio:
        c >= 7
          ? 'Led Pip, Glacier, Reaper, and Hydra clear of Project Green Ark’s dropping bulkhead into Post-Human Spring.'
          : c >= 5
            ? 'Collared prototype turned Herd Alpha after snapping his 400kV obedience neckband in Capital Processing Citadel.'
            : c === 0
              ? 'Atlantic Agro-Defense combat tortoise deployed under Test Crater Protocol.'
              : 'Atlantic Agro-Defense dual-use siege tortoise whose self-sealing crust hides a forbidden protective instinct toward young cubs.',
      quote:
        c >= 7
          ? '“No muzzle. No ledger. Walk into the snow.”'
          : c >= 5
            ? '“Stay behind my shell—out of the pit.”'
            : c === 4
              ? '“Leash cracked at 61.5%—Vance locked Pip inside Pen 04.”'
              : c === 3
                ? '“Collar gain spiking at 81.0%—he recognized the Hatchery young.”'
                : c === 0
                  ? '“Await crater range telemetry.”'
                  : '“0.9s hesitation logged at Test Crater 01.”',
    },
    pip: {
      title: 'BUTTERBACK-07 (“PIP”) // JUVENILE HERD CUB',
      bio:
        c >= 7
          ? 'Escaped Pen 04 during the 400kV mutiny and now rallies the wild broods beside Banquet into the Green Ark spring.'
          : c >= 5
            ? 'Escaped Pen 04 during the 400kV mutiny and now fights beside Banquet up the northern rail approach.'
            : c >= 4
              ? 'Sequestered in Pen 04 as leverage by Director Vance after Chief Handler Sato got caught calling inventory by name.'
              : c === 3
                ? 'Flagged by Ministry auditors after Banquet’s hesitation anomaly in Hatchery 09; Sato is quietly masking his pen log.'
                : 'Small butter-carapace juvenile imprinting on Banquet’s footsteps and cheering every parry.',
      quote:
        c >= 7
          ? '“★ We made it to the snow!”'
          : c >= 5
            ? '“★ Stay with us, Banquet!”'
            : c === 4
              ? '“*Whimper...* Banquet? The grate bars came down...”'
              : c === 3
                ? '“*Chirp...* They’re like us?”'
                : '“*Yip!!* Iron shell!”',
    },
    glacier: {
      title: c < 2 ? 'SPECIMEN GLACIER-04 // EYES ONLY' : 'SPECIMEN GLACIER-04 // BOREAL YOGURT YETI',
      bio:
        c < 2
          ? 'Classified Arctic cryogenics silhouette logged on distant satellite passes — declassifies after Issue #02.'
          : c >= 7
            ? 'Freed from Boreal and Coalition pain-muzzles; now guards the snow approaches of Green Ark alongside Reaper.'
            : c === 6
              ? 'Liberated from his Coalition pain-muzzle at Ash Railyard; tracking north across the snows toward Project Green Ark.'
              : c === 5
                ? 'Tore loose from his Slaughterhouse shock-muzzle during Banquet’s breakout and vanished north into the storm.'
                : 'Boreal flagship forged in Arctic cold-storage hangars to answer Atlantic’s amphibious strikes at Port Novaya.',
      quote:
        c < 2
          ? '“[SIGNAL ENCRYPTED — CLEAR ISSUE #02 TO DECLASSIFY]”'
          : c >= 7
            ? '“Nobody touches these cubs!”'
            : c === 6
              ? '“Free at last—head for the snow!”'
              : c >= 5
                ? '“...It’s off. Run—we’ll meet again north!”'
                : '“They drink from these towers—stay back!”',
    },
    reaper: {
      title: c < 3 ? 'SPECIMEN REAPER-02 // EYES ONLY' : c === 5 ? 'SPECIMEN REAPER-02 // RECAPTURED' : 'SPECIMEN REAPER-02 // EDEN MELON-MINT MANTIS',
      bio:
        c < 3
          ? 'Eden Bio-Corp flagship guarding overseas grain corridors — declassifies after Issue #03.'
          : c >= 7
            ? 'Cleared the Proto-Warframe line at Project Green Ark’s gates after shattering her Coalition pain-muzzle at the Ash Railyard.'
            : c === 6
              ? 'Liberated at the Ash Railyard after Banquet shattered her Coalition pain-muzzle; vanished north up the snow ridge ahead of the Ark tracks.'
              : c === 5
                ? 'Disabled along the strait by Coalition interception crews and bolted into a twin-muzzle haulage frame bound north up the Ash Railyard tracks.'
                : 'Bio-Engineered Eden flagship deployed over the DMZ Strait Bridge as culinary spores choked half the global wheat belt.',
      quote:
        c < 3
          ? '“[RECON LOCKED — CLEAR ISSUE #03 TO DECLASSIFY]”'
          : c >= 7
            ? '“Debt paid, Banquet—take the gates!”'
            : c === 6
              ? '“Even score, tortoise—see you at the Ark!”'
              : c === 5
                ? '“Ghhk—Atlantic iron on my thorax... don’t let them weld my crest shut!”'
                : c === 3
                  ? '“[RECON SIGNAL: HATCHERY SURVIVOR AIRLIFTED TO DMZ SPAN]”'
                  : '“You burned our hatchery—cross this span!”',
    },
    sato: {
      title:
        c >= 7
          ? 'CHIEF HANDLER E. SATO // T.A.B.S. v1.0 ARCHIVE'
          : c === 6
            ? 'CHIEF HANDLER E. SATO // NURSERY DECK'
            : c === 5
              ? 'CHIEF HANDLER E. SATO // ASH RAILYARD UPLINK'
              : c >= 4
                ? 'CHIEF HANDLER E. SATO // FIELD HANDLER'
                : c >= 2
                  ? 'TELEMETRY LEAD E. SATO // QUIET DISSENT'
                  : 'TELEMETRY LEAD E. SATO // OPS LOG',
      bio:
        c >= 7
          ? 'Spore-fever claimed Dr. Sato inside Sealed Vault 01 (0 BPM)—not before her final override wedged open Exterior Nursery Hatch East.'
          : c === 6
            ? 'Quarantined aboard the Nursery Deck bound north for Project Green Ark; her last static whisper urges Banquet up the tracks.'
            : c === 5
              ? 'Pulled Pen 04’s manual latch through Slaughterhouse grate static, fighting Hatchery spore-fever while vowing to wedge Green Ark’s East Nursery Hatch.'
              : c >= 4
                ? 'Built the obedience logs and quietly copied Pen 04’s override keys behind Vance’s back.'
                : c === 3
                  ? 'Logged anomalous protective resonance between Banquet-01 and subterranean nursery pods—suppressing Vance’s escalation memo.'
                  : c === 2
                    ? 'Quietly rerouted harbor hospital-band telemetry after Port Novaya’s evacuation sirens stalled on her deck monitor.'
                    : 'Lead telemetry handler for Asset Banquet-01; logs acoustic sensitivity anomalies while concealing Butterback-07’s bond.',
      quote:
        bonusCount >= 7
          ? '“If the hatch holds, tell the little one the snow is free.”'
          : c >= 7
            ? '“[ARCHIVE SEALED — RECOVER 7 ★ INTEL DIRECTIVES TO DECRYPT FINAL LOG]”'
            : c === 6
              ? '“Up the tracks, Banquet... get the cubs to Green Ark.”'
              : c === 5
                ? '“I pulled Pen 04’s manual latch—run through the grate for Green Ark’s East Hatch!”'
                : c === 4
                  ? '“Pen 04’s override keys are copied. Hold on—for Pip.”'
                  : c === 3
                    ? '“He isn’t malfunctioning... he’s recognizing them.”'
                    : c === 2
                      ? '“Hospital sirens died on our deck feed... hold your breath, Asset 01.”'
                      : '“Telemetry steady. Keep Banquet-01 inside the crater perimeter.”',
    },
  };
  const detailInfo = selCast ? CAST_DOSSIER[selCast] : null;
  const detailHtml = detailInfo
    ? `<div class="dcs-detail-card" id="campaign-cast-detail">
         <div class="dcs-detail-head"><strong>${detailInfo.title}</strong></div>
         <div>${detailInfo.bio}</div>
         <div class="dcs-detail-quote">${detailInfo.quote}</div>
       </div>`
    : '';
  const castStripHtml = `
    <div class="dossier-cast-strip" id="campaign-cast-strip">
      ${castBadges
        .map(([key, nm, st, cls]) => `<span class="dcs-badge interactive${cls ? ` is-${cls}` : ''}${selCast === key ? ' is-selected' : ''}" data-cast-key="${key}" title="Click to inspect ${nm} dossier"><b>${nm}</b> ${st}</span>`)
        .join('')}
      <span class="dcs-intel">★ INTEL: ${bonusCount}/7</span>
    </div>
    ${detailHtml}
  `;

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
    const cHint = COURSE_BONUS_OBJECTIVES[c.num]?.short || '';
    const cStats = /** @type {{ destroyed?: number, timeSec?: number, parries?: number } | undefined} */ (dir.progress.courseStats?.[c.num]);
    const bestHtml =
      isCleared && cStats && ((cStats.timeSec || 0) > 0 || (cStats.destroyed || 0) > 0)
        ? `<div class="campaign-issue-best">BEST: ${fmtClock(cStats.timeSec || 0)} &bull; ${cStats.destroyed || 0} RAZED${cStats.parries ? ` &bull; ${cStats.parries} PARRIES` : ''}</div>`
        : '';
    const tapeKind = `c${c.num}`;
    const logHtml =
      isCleared && COURSE_FIELD_LOGS[c.num]
        ? `<div class="campaign-issue-log">${COURSE_FIELD_LOGS[c.num]} <button type="button" class="tape-play-btn" data-play-tape="${tapeKind}" title="Play recovered audio field log">&#9654; PLAY LOG</button>${bestHtml}${
            hasBonusStar && COURSE_BONUS_LOGS[c.num]
              ? `<div class="campaign-bonus-log">${COURSE_BONUS_LOGS[c.num]}</div>`
              : `<div class="campaign-bonus-redacted">[★ INTEL REDACTED${cHint ? ` — ${showKeys(cHint).toUpperCase()}` : ''}]</div>`
          }</div>`
        : '';
    const cardTitle = isUnlocked ? c.title.split('//')[1]?.trim() || c.title : 'CLASSIFIED DIRECTIVE';
    const cardScale = isUnlocked ? c.scale : `CLEAR ISSUE #0${Math.max(1, c.num - 1)} TO DECLASSIFY`;
    const cardSetting = isUnlocked ? c.setting : 'CLASSIFIED SECTOR';
    return `
      <div class="${cls}" data-pick-course="${c.num}" data-act="${rm.act}">
        <div class="issue-cover-strip" style="background-image:url('${rm.cover}')">
          <span class="issue-corner-tag">ISSUE #${badgeNum} &bull; ${rm.eraLbl}</span>
          <span class="issue-pop-pill">${isUnlocked ? (c.num === 7 && !isCleared ? 'LOCKDOWN' : rm.pop) : 'LOCKED'}</span>
        </div>
        <div class="issue-card-body">
          <div class="campaign-issue-top">
            <span class="campaign-issue-biome">${biomeIcon}<span>${cardSetting}</span></span>
            ${starHtml}${gradeHtml}<b class="campaign-issue-seal">${statusTag}</b>
          </div>
          <div class="campaign-issue-name"><strong>${cardTitle}</strong></div>
          <div class="campaign-issue-scale">${cardScale}</div>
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
  const blackboxLine = mastery
    ? mastery.bonusCount >= 7
      ? 'SATO FINAL LOG (0 BPM): “If the hatch holds, tell the little one the snow is free.” — Dr. E. Sato <button type="button" class="tape-play-btn" data-play-tape="blackbox">&#9654; PLAY LOG</button>'
      : `BLACK-BOX TAPE // COLLECT ALL 7 ★ INTEL DIRECTIVES TO DECRYPT SATO’S FINAL LOG (${mastery.bonusCount}/7)`
    : '';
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
          <div class="cfb-blackbox${mastery.bonusCount >= 7 ? ' unlocked' : ''}">${blackboxLine}</div>
        </div>
        <div class="cfb-metrics">
          <span class="cfb-chip"><b>${mastery.destLabel}</b></span>
          <span class="cfb-chip"><b>${mastery.timeLabel}</b></span>
          <span class="cfb-chip"><b>4/4 TITANS FREE</b></span>
          <span class="cfb-chip"><b>HYDRA-00: THREE HEADS QUIET IN THE SPRING MEADOW</b></span>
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
      ${castStripHtml}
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
