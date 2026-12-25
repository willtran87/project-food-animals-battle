// @ts-check
/**
 * Static DOM Markup Template & Cached Element Query for `BattleHud` (`src/ui/hud-template.js`).
 */
import { TITAN_SPECS } from '../titans/specs.js';
import { TITAN_CRESTS } from './hud-widgets.js';
import { FLOAT_POOL_SIZE } from './hud-world.js';
import { ICONS } from './pixel-icons.js';

const FLOAT_ITEMS_HTML = Array.from(
  { length: FLOAT_POOL_SIZE },
  (_, i) => `<div class="dmg-float" id="dmg-float-${i}" style="display:none"></div>`
).join('');

/** Number keys 1-4 pick these. @type {Array<[KB.TitanId, string]>} */
const FIGHTERS = [
  ['sandwich_tortoise', 'Tortoise'],
  ['yogurt_yeti', 'Yeti'],
  ['boba_basilisk', 'Hydra'],
  ['melon_mint_mantis', 'Mantis'],
];

const FIGHTER_BUTTONS_HTML = FIGHTERS.map(
  ([id], i) =>
    `<button class="sys-btn" data-titan="${id}"><span class="crest-slot">${TITAN_CRESTS[id]}</span>${TITAN_SPECS[id].name}<kbd>${i + 1}</kbd></button>`
).join('');

const KO_SWAP_HTML = FIGHTERS.map(
  ([id, label], i) => `<button class="ko-swap-pill" data-ko-titan="${id}"><kbd>${i + 1}</kbd><span>${label}</span></button>`
).join('');

/** @param {number} i index of the rival card @param {string} k id prefix */
const rivalCardHtml = (i, k) => `
      <div class="boss-card${i ? ' compact' : ' targeted'}" id="boss-card-${i}" data-rival-idx="${i}" title="Click to fight this rival, or press V to switch">
        <div class="boss-header">
          <span class="crest-slot" id="${k}-crest"></span>
          <span class="boss-name" id="${k}-name"></span>
          <span class="boss-hp-num" id="${k}-hp-num"></span>
          <span class="boss-epithet" id="${k}-epithet"></span>
        </div>
        <div class="bar-frame hp-bar">
          <div class="bar-ghost" id="${k}-hp-ghost"></div>
          <div class="bar-fill hp-fill-rival" id="${k}-hp"></div>
        </div>
        <div class="boss-sub-bars">
          <div class="bar-frame posture-bar" title="Posture: topples when full">
            <div class="bar-ghost posture-ghost" id="${k}-bal-ghost"></div>
            <div class="bar-fill posture-fill" id="${k}-balance"></div>
          </div>
          <div class="bar-frame rival-boil-bar" title="Boil: can breathe fire past the mark, overboils when full">
            <div class="bar-fill boil-fill-player" id="${k}-boil"></div>
            <div class="meter-notch" style="left:42%"></div>
          </div>
        </div>
        <div class="status-row" id="${k}-status"></div>
        <div class="armor-row" id="${k}-armor"></div>
      </div>`;

export const HUD_MARKUP = `
  <div class="letterbox-top"></div>
  <div class="letterbox-bottom"></div>
  <div class="hit-edge-flash" id="hit-edge-flash" data-side="top" style="opacity:0"></div>

  <div class="world-ui-layer" id="world-ui-layer">
    ${FLOAT_ITEMS_HTML}
    <div class="rival-over-tag" id="over-tag-0" style="display:none">
      <div class="over-tag-lbl" id="over-lbl-0">[V] RIVAL</div>
      <div class="over-tag-bar"><div class="over-tag-fill" id="over-fill-0"></div></div>
    </div>
    <div class="rival-over-tag" id="over-tag-1" style="display:none">
      <div class="over-tag-lbl" id="over-lbl-1">[V] RIVAL</div>
      <div class="over-tag-bar"><div class="over-tag-fill" id="over-fill-1"></div></div>
    </div>
    <div class="rival-over-tag" id="over-tag-2" style="display:none">
      <div class="over-tag-lbl" id="over-lbl-2">[V] RIVAL</div>
      <div class="over-tag-bar"><div class="over-tag-fill" id="over-fill-2"></div></div>
    </div>
    <div class="flank-warning" id="flank-warning" style="display:none">
      <span class="flank-arrow" id="flank-arrow">➤</span>
      <span class="flank-text" id="flank-text">FLANK!</span>
    </div>
    <div class="aim-reticle" id="aim-reticle" style="display:none">
      <div class="reticle-ring"></div>
      <div class="reticle-label" id="aim-reticle-label">LOCK</div>
    </div>
  </div>

  <div class="standoff-banner" id="standoff-banner" style="display:none">
    <div class="standoff-title" id="standoff-title">FOUR-WAY CONTAINMENT BREACH</div>
    <div class="standoff-sub" id="standoff-sub"></div>
  </div>

  <div class="hud-left-top">
    <div class="boss-hud">
${rivalCardHtml(0, 'rival')}${rivalCardHtml(1, 'rival2')}${rivalCardHtml(2, 'rival3')}

      <div class="open-prompt" id="open-prompt">
        <div class="open-prompt-head">
          <kbd id="open-prompt-key">F</kbd>
          <span id="open-prompt-text"></span>
          <span class="open-range-tag" id="open-range-tag"></span>
        </div>
        <div class="open-timer-track"><div class="open-timer-fill" id="open-timer-fill"></div></div>
      </div>
    </div>

    <div class="callout-stack">
      <div class="callout-box" id="callout-box" style="display:none">
        <div class="callout-row">
          <span class="crest-slot callout-crest" id="callout-crest-0"></span>
          <div>
            <div class="callout-main" id="callout-main"></div>
            <div class="callout-sub" id="callout-sub"></div>
          </div>
        </div>
      </div>
      <div class="callout-box callout-secondary" id="callout-box-1" style="display:none">
        <div class="callout-row">
          <span class="crest-slot callout-crest" id="callout-crest-1"></span>
          <div>
            <div class="callout-main" id="callout-main-1"></div>
            <div class="callout-sub" id="callout-sub-1"></div>
          </div>
        </div>
      </div>
      <div class="callout-box callout-tertiary" id="callout-box-2" style="display:none">
        <div class="callout-row">
          <span class="crest-slot callout-crest" id="callout-crest-2"></span>
          <div>
            <div class="callout-main" id="callout-main-2"></div>
            <div class="callout-sub" id="callout-sub-2"></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="arena-bar" id="arena-bar">
    <div class="arena-chip"><strong id="arena-clock">00:00</strong></div>
    <div class="arena-chip skyline-chip" title="How much of the city is still standing">
      <span class="arena-lbl">City</span>
      <div class="skyline-track"><div class="skyline-fill" id="skyline-fill"></div></div>
      <span class="arena-lbl" id="skyline-lbl">100%</span>
    </div>
    <button class="arena-btn compass-btn" data-act="cam-left" title="Turn the camera (Z and X)">
      <span class="compass-diamond" id="compass-diamond">◆</span>
      <span id="compass-lbl">NE</span>
    </button>
    <button class="arena-btn aim-btn" data-act="lockon" id="btn-aim-mode" title="Aim with the cursor, or stay locked on your rival">
      <span id="lbl-aim-mode">Free aim</span><kbd data-key="lock"></kbd>
    </button>
  </div>

  <div class="top-bar-actions" id="top-bar-actions">
    <div class="btn-group">
      <span class="hud-fps" id="hud-fps" style="display:none"></span>
      <button class="hud-icon-btn" data-act="mute" id="btn-mute" title="Sound (M)" aria-label="Sound">${ICONS.sound}${ICONS.muted}</button>
      <button class="hud-icon-btn" data-act="pause" id="btn-pause" title="Pause and see your moves (P)" aria-label="Pause">${ICONS.pause}</button>
      <button class="hud-icon-btn has-label" data-act="drawer" id="btn-drawer">${ICONS.menu}<span>Menu</span></button>
    </div>
    <div class="system-drawer" id="system-drawer" style="display:none">
      <div class="sys-fighters">
        <div class="sys-title">Restart as</div>
        ${FIGHTER_BUTTONS_HTML}
      </div>
      <button class="sys-btn" data-act="rival">Switch target<kbd data-key="target"></kbd></button>
      <button class="sys-btn" data-act="mode"><span id="lbl-mode">Switch to 1v1 duel</span><kbd data-key="mode"></kbd></button>
      <button class="sys-btn" data-act="arena">Next stage<kbd data-key="arena"></kbd></button>
      <button class="sys-btn" data-act="help" id="btn-help">Controls<kbd data-key="help"></kbd></button>
      <button class="sys-btn" data-act="hud-mode"><span id="lbl-hud-mode">Display: full</span><kbd data-key="hud"></kbd></button>
      <button class="sys-btn" data-act="fps" id="btn-fps">Show frame rate<kbd data-key="fps"></kbd></button>
      <button class="sys-btn" data-act="tune">Settings<kbd>\`</kbd></button>
      <button class="sys-btn" data-act="title">Title screen</button>
    </div>
  </div>

  <div class="clash-dock">
    <div class="beam-clash-hud" id="beam-clash-hud" style="display:none">
      <div class="clash-header">
        <span class="clash-side" id="beam-left-name"></span>
        <span class="clash-center-title" id="beam-title">Beam clash!</span>
        <span class="clash-side" id="beam-right-name"></span>
      </div>
      <div class="beam-track">
        <div class="beam-fill" id="beam-fill"></div>
        <div class="beam-spark" id="beam-spark" style="left:50%"></div>
      </div>
      <div class="clinch-hint" id="beam-hint"></div>
    </div>

    <div class="clinch-hud" id="clinch-hud" style="display:none">
      <div class="clinch-header-row">
        <span class="clinch-title" id="clinch-title">Grapple</span>
        <span class="pummel-pips" id="clinch-pummels"></span>
      </div>
      <div class="clinch-track">
        <div class="clinch-fill" id="clinch-fill"></div>
        <div class="clinch-midline"></div>
      </div>
      <div class="clinch-timer-track"><div class="clinch-timer-fill" id="clinch-timer-fill"></div></div>
      <div class="clinch-hint" id="clinch-hint"></div>
    </div>
  </div>

  <div class="timing-prompt" id="timing-prompt" style="display:none">
    <div class="timing-label" id="timing-label"></div>
    <div class="timing-track"><div class="timing-fill" id="timing-fill"></div></div>
  </div>

  <div class="spectator-bar" id="spectator-bar" style="display:none">
    <div class="spec-left">
      <span class="spec-badge">You are down</span>
      <span class="spec-matchup" id="spec-matchup"></span>
    </div>
    <div class="spec-actions">
      <button class="spec-btn" data-act="cam-left" title="Rotate 90° Isometric Camera"><kbd data-key="camL"></kbd><kbd data-key="camR"></kbd><span>Turn view</span></button>
      <button class="spec-btn" data-act="rival" title="Cycle Spotlight Between Living Titans"><kbd data-key="target"></kbd><span>Follow next</span></button>
      <button class="spec-btn" data-act="spec-ff" id="btn-spec-ff" title="Fast-Forward Remaining AI Clash (2x Speed)"><kbd data-key="grapple"></kbd><span id="lbl-spec-ff">Fast forward</span></button>
      <button class="spec-btn spec-btn-primary" data-act="rematch"><kbd>Enter</kbd><span>Rematch</span></button>
    </div>
  </div>

  <div class="power-banner">
    <div class="power-banner-title" id="pm-title"></div>
    <div class="power-banner-sub" id="pm-sub"></div>
  </div>

  <div class="hud-bottom-left">
    <div class="player-hud" id="player-hud-panel">
      <div class="player-title-row">
        <span class="crest-slot crest-lg" id="player-crest"></span>
        <div class="player-name" id="player-name"></div>
        <span class="player-state-tag" id="player-phase">Ready</span>
      </div>

      <div class="player-move-row" id="player-move-row" style="display:none">
        <span class="player-move-name" id="player-move-name"></span>
        <span class="combo-pips" id="player-combo-pips"></span>
      </div>

      <div class="phase-strip" id="phase-strip">
        <div class="phase-seg" data-ph="tell" title="Winding up"><i id="ph-fill-0"></i></div>
        <div class="phase-seg" data-ph="commit" title="Committed"><i id="ph-fill-1"></i></div>
        <div class="phase-seg" data-ph="active" title="Striking"><i id="ph-fill-2"></i><b class="cancel-zone cz-active"></b></div>
        <div class="phase-seg" data-ph="recovery" title="Recovering"><i id="ph-fill-3"></i><b class="cancel-zone cz-recov"></b></div>
      </div>

      <div class="meter-row" id="row-player-hp">
        <span class="meter-label">Health</span>
        <div class="meter-track hp-track">
          <div class="bar-ghost" id="player-hp-ghost"></div>
          <div class="bar-fill hp-fill-player" id="player-hp"></div>
        </div>
        <span class="meter-val" id="player-hp-val">1180</span>
      </div>

      <div class="meter-row" id="row-player-stam">
        <span class="meter-label">Stamina</span>
        <div class="meter-track">
          <div class="bar-ghost" id="player-stam-ghost"></div>
          <div class="bar-fill stam-fill-player" id="player-stam"></div>
        </div>
        <span class="meter-val" id="player-stam-val">105</span>
      </div>

      <div class="meter-row" id="row-player-bal">
        <span class="meter-label">Posture</span>
        <div class="meter-track">
          <div class="bar-ghost posture-ghost" id="player-bal-ghost"></div>
          <div class="bar-fill posture-fill" id="player-balance"></div>
        </div>
        <span class="meter-val" id="player-bal-val">0%</span>
      </div>

      <div class="meter-row" id="row-player-boil">
        <span class="meter-label">Boil</span>
        <div class="meter-track boil-track">
          <div class="bar-fill boil-fill-player" id="player-boil"></div>
          <div class="meter-notch" style="left:42%" title="Enough for a breath attack"></div>
        </div>
        <span class="meter-val" id="player-boil-val">24%</span>
      </div>

      <div class="meter-row momentum-row" id="row-player-mom" style="display:none">
        <span class="meter-label">Run-up</span>
        <div class="meter-track">
          <div class="bar-fill mom-fill-player" id="player-mom"></div>
          <div class="meter-notch" style="left:35%" title="Fast enough to tackle"></div>
          <div class="meter-notch notch-gold" style="left:55%" title="Fast enough to stampede"></div>
        </div>
        <span class="meter-val" id="player-mom-val">0%</span>
      </div>

      <div class="status-row" id="player-status"></div>
      <div class="armor-row" id="player-armor"></div>
    </div>

    <div class="ability-dock" id="ability-dock">
      <button class="ability-btn" data-act="dash" id="btn-dash" title="Dash across a block">
        <span class="ability-content"><kbd data-key="dash"></kbd><span>Dash</span></span>
      </button>
      <button class="ability-btn" data-act="brace" id="btn-brace" title="Hold to brace. Tap just before a hit to parry it">
        <span class="ability-content"><kbd data-key="brace"></kbd><span>Parry</span></span>
      </button>
      <button class="ability-btn" data-act="breath" id="btn-breath" title="Breath attack (needs 42% boil)">
        <i class="ability-fill" id="fill-breath"></i>
        <span class="ability-content"><kbd data-key="breath"></kbd><span>Breath</span></span>
      </button>
      <button class="ability-btn" data-act="grapple" id="btn-grapple" title="Grapple, or finish a toppled rival">
        <span class="ability-content"><kbd data-key="grapple"></kbd><span id="lbl-grapple">Grapple</span></span>
      </button>
      <button class="ability-btn" data-act="power" id="btn-power-move" title="Finisher (needs 100% boil or a toppled rival)">
        <i class="ability-fill fill-apex" id="fill-power"></i>
        <span class="ability-content"><kbd data-key="apex"></kbd><span id="lbl-power">Finisher</span></span>
      </button>
      <button class="ability-btn" data-act="assist" id="btn-herd" title="Call your companion">
        <i class="ability-fill" id="fill-herd"></i>
        <span class="ability-content"><kbd data-key="assist"></kbd><span id="lbl-herd">Herd</span></span>
      </button>
    </div>
  </div>

  <div class="controls-card" id="controls-card"></div>
  <button class="manual-pill-btn" data-act="help" id="btn-manual-pill" style="display:none">Controls<kbd data-key="help"></kbd></button>

  <div class="pause-overlay" id="pause-overlay">
    <div class="pause-box" role="dialog" aria-label="Paused">
      <div class="pause-menu">
        <div class="pause-title">Paused</div>
        <button class="pause-link primary" data-act="pause">Resume<kbd data-key="pause"></kbd></button>
        <button class="pause-link" data-act="rematch">Restart fight</button>
        <button class="pause-link" data-act="tune">Settings<kbd>\`</kbd></button>
        <button class="pause-link" data-open-controls>Controls</button>
        <button class="pause-link" data-act="mute"><span id="lbl-pause-mute">Sound: on</span><kbd data-key="mute"></kbd></button>
        <button class="pause-link" data-act="dossier" id="btn-pause-dossier">Comics and replays</button>
        <button class="pause-link" data-act="title">Title screen</button>
        <button class="pause-link danger" data-act="full-reset" id="btn-pause-reset">Erase all story progress</button>
      </div>
      <div class="pause-moveset" id="pause-moveset"></div>
    </div>
  </div>

  <!-- Post-match result and standings -->
  <div class="ko-overlay" id="ko-overlay">
    <div class="ko-top-card" id="ko-top-card">
      <div class="ko-portrait-frame">
        <span class="ko-crest-fallback" id="ko-crest-fallback"></span>
        <canvas class="ko-portrait-canvas" id="ko-portrait-canvas" width="48" height="48"></canvas>
      </div>
      <div class="ko-headline-col">
        <div class="ko-kicker" id="ko-kicker"></div>
        <div class="ko-title" id="ko-title"></div>
        <div class="ko-sub" id="ko-sub"></div>
      </div>
      <div class="ko-top-tools">
        <button class="ko-tool-btn" data-act="cam-left" title="Turn the camera"><kbd data-key="camL"></kbd><kbd data-key="camR"></kbd><span>Turn view</span></button>
        <button class="ko-tool-btn" data-act="ko-inspect" id="btn-ko-inspect" title="Hide the results and look over the ruins"><kbd data-key="lock"></kbd><span id="lbl-ko-inspect">Look around</span></button>
      </div>
    </div>

    <div class="ko-bottom-dock" id="ko-bottom-dock">
      <div class="ko-dock-bar">
        <div class="ko-stats-grid" id="ko-stats-grid">
          <div class="ko-stat"><span class="ko-stat-lbl">Time</span><strong id="st-time">00:00</strong></div>
          <div class="ko-stat"><span class="ko-stat-lbl">Your health</span><strong id="st-hp">0%</strong></div>
          <div class="ko-stat"><span class="ko-stat-lbl">City leveled</span><strong id="st-city">0</strong></div>
          <div class="ko-stat"><span class="ko-stat-lbl">Armor broken</span><strong id="st-armor">0</strong></div>
          <div class="ko-stat"><span class="ko-stat-lbl">Parries, grabs, finishers</span><strong id="st-tech">0, 0, 0</strong></div>
        </div>
        <button class="ko-collapse-btn" data-act="ko-collapse" id="btn-ko-collapse" >Hide standings</button>
      </div>

      <div class="ko-scoreboard" id="ko-scoreboard"></div>

      <div class="ko-actions">
        <button class="ko-cta-btn" data-act="rematch"><kbd>Enter</kbd><span>Rematch</span></button>
        <div class="ko-swap-group" aria-label="Swap Champion and Fight">
          <span class="ko-swap-lbl">Rematch as</span>
          ${KO_SWAP_HTML}
        </div>
        <div class="ko-sec-group">
          <button class="ko-sec-btn" data-act="ko-next-arena"><kbd data-key="arena"></kbd><span>Next stage</span></button>
          <button class="ko-sec-btn" data-act="title"><kbd>Esc</kbd><span>Title screen</span></button>
        </div>
      </div>
    </div>
  </div>
`;

/**
 * Bind and return all cached DOM element references inside `root`.
 * @param {HTMLElement} root
 */
export function queryHudElements(root) {
  /** @param {string} id */
  const byId = (id) => /** @type {HTMLElement} */ (root.querySelector(`#${id}`));
  const phaseStrip = byId('phase-strip');
  const floats = Array.from({ length: FLOAT_POOL_SIZE }, (_, i) => byId(`dmg-float-${i}`));
  return {
    edgeFlash: byId('hit-edge-flash'),
    floats,
    flankEl: byId('flank-warning'),
    flankArrow: byId('flank-arrow'),
    flankText: byId('flank-text'),
    overTags: [
      { root: byId('over-tag-0'), lbl: byId('over-lbl-0'), fill: byId('over-fill-0') },
      { root: byId('over-tag-1'), lbl: byId('over-lbl-1'), fill: byId('over-fill-1') },
      { root: byId('over-tag-2'), lbl: byId('over-lbl-2'), fill: byId('over-fill-2') },
    ],
    aimReticle: byId('aim-reticle'),
    aimReticleLbl: byId('aim-reticle-label'),
    standoffBanner: byId('standoff-banner'),
    standoffTitle: byId('standoff-title'),
    standoffSub: byId('standoff-sub'),
    bossCards: [
      {
        key: 'r0',
        card: byId('boss-card-0'),
        crest: byId('rival-crest'),
        name: byId('rival-name'),
        hpNum: byId('rival-hp-num'),
        badge: byId('rival-epithet'),
        hp: byId('rival-hp'),
        hpGhost: byId('rival-hp-ghost'),
        bal: byId('rival-balance'),
        balGhost: byId('rival-bal-ghost'),
        boil: byId('rival-boil'),
        status: byId('rival-status'),
        armor: byId('rival-armor'),
      },
      {
        key: 'r1',
        card: byId('boss-card-1'),
        crest: byId('rival2-crest'),
        name: byId('rival2-name'),
        hpNum: byId('rival2-hp-num'),
        badge: byId('rival2-epithet'),
        hp: byId('rival2-hp'),
        hpGhost: byId('rival2-hp-ghost'),
        bal: byId('rival2-balance'),
        balGhost: byId('rival2-bal-ghost'),
        boil: byId('rival2-boil'),
        status: byId('rival2-status'),
        armor: byId('rival2-armor'),
      },
      {
        key: 'r2',
        card: byId('boss-card-2'),
        crest: byId('rival3-crest'),
        name: byId('rival3-name'),
        hpNum: byId('rival3-hp-num'),
        badge: byId('rival3-epithet'),
        hp: byId('rival3-hp'),
        hpGhost: byId('rival3-hp-ghost'),
        bal: byId('rival3-balance'),
        balGhost: byId('rival3-bal-ghost'),
        boil: byId('rival3-boil'),
        status: byId('rival3-status'),
        armor: byId('rival3-armor'),
      },
    ],
    openPrompt: byId('open-prompt'),
    openKey: byId('open-prompt-key'),
    openText: byId('open-prompt-text'),
    openRange: byId('open-range-tag'),
    openFill: byId('open-timer-fill'),
    calloutSlots: [
      { box: byId('callout-box'), crest: byId('callout-crest-0'), main: byId('callout-main'), sub: byId('callout-sub') },
      { box: byId('callout-box-1'), crest: byId('callout-crest-1'), main: byId('callout-main-1'), sub: byId('callout-sub-1') },
      { box: byId('callout-box-2'), crest: byId('callout-crest-2'), main: byId('callout-main-2'), sub: byId('callout-sub-2') },
    ],
    arenaClock: byId('arena-clock'),
    skylineLbl: byId('skyline-lbl'),
    skylineFill: byId('skyline-fill'),
    compassDiamond: byId('compass-diamond'),
    compassLbl: byId('compass-lbl'),
    lblAimMode: byId('lbl-aim-mode'),
    btnDrawer: byId('btn-drawer'),
    systemDrawer: byId('system-drawer'),
    lblMode: byId('lbl-mode'),
    lblPauseMute: byId('lbl-pause-mute'),
    fps: byId('hud-fps'),
    btnMute: byId('btn-mute'),
    btnPause: byId('btn-pause'),
    btnFps: byId('btn-fps'),
    lblHudMode: byId('lbl-hud-mode'),
    btnHelp: byId('btn-help'),
    beamHud: byId('beam-clash-hud'),
    beamLeft: byId('beam-left-name'),
    beamTitle: byId('beam-title'),
    beamRight: byId('beam-right-name'),
    beamFill: byId('beam-fill'),
    beamSpark: byId('beam-spark'),
    beamHint: byId('beam-hint'),
    clinchHud: byId('clinch-hud'),
    clinchTitle: byId('clinch-title'),
    clinchPummels: byId('clinch-pummels'),
    clinchFill: byId('clinch-fill'),
    clinchTimer: byId('clinch-timer-fill'),
    clinchHint: byId('clinch-hint'),
    timingPrompt: byId('timing-prompt'),
    timingLabel: byId('timing-label'),
    timingFill: byId('timing-fill'),
    spectatorBar: byId('spectator-bar'),
    specMatchup: byId('spec-matchup'),
    btnSpecFf: byId('btn-spec-ff'),
    lblSpecFf: byId('lbl-spec-ff'),
    pmTitle: byId('pm-title'),
    pmSub: byId('pm-sub'),
    playerPanel: byId('player-hud-panel'),
    playerCrest: byId('player-crest'),
    playerName: byId('player-name'),
    playerPhase: byId('player-phase'),
    playerMoveRow: byId('player-move-row'),
    playerMoveName: byId('player-move-name'),
    playerComboPips: byId('player-combo-pips'),
    phaseStrip,
    phaseSegs: /** @type {HTMLElement[]} */ (Array.from(phaseStrip.querySelectorAll('.phase-seg'))),
    phaseFills: [byId('ph-fill-0'), byId('ph-fill-1'), byId('ph-fill-2'), byId('ph-fill-3')],
    rowHp: byId('row-player-hp'),
    playerHp: byId('player-hp'),
    playerHpGhost: byId('player-hp-ghost'),
    playerHpVal: byId('player-hp-val'),
    rowStam: byId('row-player-stam'),
    playerStam: byId('player-stam'),
    playerStamGhost: byId('player-stam-ghost'),
    playerStamVal: byId('player-stam-val'),
    rowBal: byId('row-player-bal'),
    playerBal: byId('player-balance'),
    playerBalGhost: byId('player-bal-ghost'),
    playerBalVal: byId('player-bal-val'),
    rowBoil: byId('row-player-boil'),
    playerBoil: byId('player-boil'),
    playerBoilVal: byId('player-boil-val'),
    rowMom: byId('row-player-mom'),
    playerMom: byId('player-mom'),
    playerMomVal: byId('player-mom-val'),
    playerStatus: byId('player-status'),
    playerArmor: byId('player-armor'),
    btnDash: byId('btn-dash'),
    btnBrace: byId('btn-brace'),
    btnBreath: byId('btn-breath'),
    btnGrapple: byId('btn-grapple'),
    btnPower: byId('btn-power-move'),
    btnHerd: byId('btn-herd'),
    fillBreath: byId('fill-breath'),
    fillPower: byId('fill-power'),
    fillHerd: byId('fill-herd'),
    lblGrapple: byId('lbl-grapple'),
    lblPower: byId('lbl-power'),
    lblHerd: byId('lbl-herd'),
    controls: byId('controls-card'),
    btnManualPill: byId('btn-manual-pill'),
    pauseOverlay: byId('pause-overlay'),
    pauseMoveset: byId('pause-moveset'),
    koOverlay: byId('ko-overlay'),
    koKicker: byId('ko-kicker'),
    koTitle: byId('ko-title'),
    koSub: byId('ko-sub'),
    koCrestFallback: byId('ko-crest-fallback'),
    koPortraitCanvas: byId('ko-portrait-canvas'),
    btnKoInspect: byId('btn-ko-inspect'),
    lblKoInspect: byId('lbl-ko-inspect'),
    btnKoCollapse: byId('btn-ko-collapse'),
    koScoreboard: byId('ko-scoreboard'),
    stTime: byId('st-time'),
    stHp: byId('st-hp'),
    stCity: byId('st-city'),
    stArmor: byId('st-armor'),
    stTech: byId('st-tech'),
    koSwapButtons: /** @type {HTMLElement[]} */ (Array.from(root.querySelectorAll('button[data-ko-titan]'))),
    titanButtons: /** @type {HTMLElement[]} */ (Array.from(root.querySelectorAll('button[data-titan]'))),
  };
}
