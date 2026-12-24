// @ts-check
/**
 * Static Presentation Helpers, Biome Icons, Dossier & Field-Manual Templates for `TitleMenu` (`src/ui/title-widgets.js`).
 */
import { MINION_SPECS } from '../combat/minions.js';
import { TITAN_SPECS } from '../titans/specs.js';
import { ARENA_SPECS } from '../world/arenas.js';
import { getUnlockedSkirmishArenas } from '../campaign/campaign-boss-ai.js';

export const ROSTER_ORDER = /** @type {KB.TitanId[]} */ ([
  'sandwich_tortoise',
  'yogurt_yeti',
  'boba_basilisk',
  'melon_mint_mantis',
]);

/** Crisp 16x16 pixel-art inline SVG biome icons for the 4 Battleground pills. */
export const ARENA_BIOME_ICONS = /** @type {Record<string, string>} */ ({
  downtown_bayfront:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="2" y="5" width="5" height="10" fill="#7aa2ff"/><rect x="8" y="2" width="6" height="13" fill="#b48eff"/><rect x="10" y="0" width="2" height="2" fill="#ffe28a"/><rect x="3" y="7" width="1" height="1" fill="#ffe89c"/><rect x="5" y="9" width="1" height="1" fill="#ffe89c"/><rect x="9" y="4" width="1" height="1" fill="#ffe89c"/><rect x="12" y="6" width="1" height="1" fill="#ffe89c"/><rect x="9" y="8" width="1" height="1" fill="#ffe89c"/></svg>',
  harbor_pier:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="4" y="3" width="8" height="6" fill="#ffb338"/><rect x="5" y="2" width="6" height="2" fill="#ffe885"/><rect x="1" y="10" width="14" height="2" fill="#ff7b38"/><rect x="3" y="13" width="10" height="2" fill="#ffd875"/><rect x="2" y="6" width="2" height="5" fill="#46251c"/><rect x="2" y="5" width="5" height="1" fill="#46251c"/></svg>',
  eden_domes:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="4" y="4" width="8" height="9" fill="#4de8a4"/><rect x="6" y="2" width="4" height="2" fill="#a8ffda"/><rect x="2" y="7" width="12" height="6" fill="#2cc488"/><rect x="7" y="5" width="2" height="7" fill="#dcfff0"/><rect x="1" y="13" width="14" height="2" fill="#1b7a58"/></svg>',
  lantern_market:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="6" y="1" width="4" height="2" fill="#5c2218"/><rect x="4" y="3" width="8" height="8" fill="#ff6a28"/><rect x="6" y="5" width="4" height="4" fill="#fff4b2"/><rect x="6" y="11" width="4" height="2" fill="#5c2218"/><rect x="7" y="13" width="2" height="2" fill="#ffd258"/></svg>',
  atoll_proving_ground:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="2" y="2" width="12" height="12" fill="#2c8ab8"/><rect x="4" y="4" width="8" height="8" fill="#e8d094"/><rect x="6" y="6" width="4" height="4" fill="#d93d2e"/><rect x="7" y="7" width="2" height="2" fill="#ffe266"/></svg>',
  coastal_agro_port:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="1" y="11" width="14" height="4" fill="#2a78b4"/><rect x="2" y="7" width="12" height="4" fill="#90a6ba"/><rect x="4" y="2" width="3" height="6" fill="#e4f4ff"/><rect x="9" y="2" width="3" height="6" fill="#e4f4ff"/><rect x="4" y="2" width="8" height="2" fill="#5ce6ff"/></svg>',
  subterranean_hatchery:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="1" y="1" width="14" height="14" fill="#182226"/><rect x="4" y="3" width="8" height="10" fill="#2f6652"/><rect x="5" y="4" width="6" height="8" fill="#56f598"/><rect x="4" y="2" width="8" height="2" fill="#46525c"/><rect x="4" y="12" width="8" height="2" fill="#46525c"/></svg>',
  dmz_strait_bridge:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="1" y="11" width="14" height="4" fill="#1e3c64"/><rect x="1" y="8" width="14" height="3" fill="#6b7482"/><rect x="3" y="2" width="2" height="9" fill="#d93d2e"/><rect x="11" y="2" width="2" height="9" fill="#d93d2e"/><rect x="5" y="4" width="6" height="1" fill="#ff9654"/></svg>',
  capital_processing_citadel:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="1" y="1" width="14" height="14" fill="#28161a"/><rect x="2" y="5" width="12" height="8" fill="#7c2824"/><rect x="4" y="7" width="8" height="2" fill="#ffb84d"/><rect x="3" y="2" width="2" height="4" fill="#5a606c"/><rect x="11" y="2" width="2" height="4" fill="#5a606c"/></svg>',
  wasteland_ark_railyard:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="1" y="1" width="14" height="14" fill="#323036"/><rect x="5" y="2" width="6" height="12" fill="#565e6a"/><rect x="6" y="2" width="1" height="12" fill="#c8d2dc"/><rect x="9" y="2" width="1" height="12" fill="#c8d2dc"/><rect x="4" y="3" width="8" height="3" fill="#72f5c0"/></svg>',
  green_ark_blastgates:
    '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges"><rect x="1" y="1" width="14" height="14" fill="#dcebf6"/><rect x="2" y="2" width="12" height="9" fill="#465260"/><rect x="7" y="2" width="2" height="9" fill="#66ffb2"/><rect x="1" y="11" width="14" height="4" fill="#9eb4c8"/></svg>',
});

/**
 * Render the Skirmish Stage selector tiles (4 Core Stages + any unlocked Campaign Course Stages).
 * @param {number[]} clearedCourses
 */
export function renderSkirmishArenaChipsHtml(clearedCourses) {
  const arenas = getUnlockedSkirmishArenas(clearedCourses);
  return arenas
    .map((aid) => {
      const ar = ARENA_SPECS[aid];
      if (!ar) return '';
      return `
        <button class="title-arena-chip" data-pick-arena="${aid}" aria-label="${ar.shortName}" title="${ar.shortName}, ${ar.timeLabel} [N]">
          ${ARENA_BIOME_ICONS[aid] || ''}
        </button>
      `;
    })
    .join('');
}

/** @type {Record<KB.TitanId, string>} */
export const MINION_ROLE_NOTES = {
  sandwich_tortoise: 'Autonomous flanker that drops sizzling butter pools',
  yogurt_yeti: 'Aggressive cub brawler that spreads slowing frost patches',
  boba_basilisk: 'Swift drake ally that harries rivals with tapioca mire',
  melon_mint_mantis: 'Agile scythe strider that carves corrosive mint-acid zones',
};

/**
 * Render a 10-pip chiseled pixel-art arcade stat bar (`0..100`%).
 * @param {number} pct
 */
export function renderArcadePips(pct) {
  const lit = Math.max(1, Math.min(10, Math.round(pct / 10)));
  let html = `<span class="dos-pips">`;
  for (let i = 0; i < 10; i++) {
    html += `<i class="dos-pip${i < lit ? ' lit' : ''}"></i>`;
  }
  html += '</span>';
  return html;
}

/**
 * Normalize ALL-CAPS move names into clean Title Case for consistent, high-legibility dossier reading.
 * @param {string | undefined} raw
 */
export function formatMoveTitle(raw) {
  if (!raw) return '';
  if (raw !== raw.toUpperCase()) return raw;
  return raw.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
}

/** One-line story setup per campaign issue (index = issue number). */
export const STORY_HOOKS = [
  '',
  'Leashed weapon Banquet-01 & juvenile Pip-07 enter live weapons trials.',
  'Breach Boreal Port Novaya while Handler Sato hides a civilian signal.',
  'Raid the subterranean hatchery — and confront what they are cloning.',
  'Vance holds Pip hostage in Pen 04. Survive Reaper on the DMZ span.',
  'Shatter the neural collar [T] and lead the young out of the slaughterhouse!',
  'Break the Coalition’s pain-muzzles across the scorched Ark railhead.',
  'Sever T.A.B.S.’s Ark umbilicals and hold the Nursery Bulkhead open.',
];

/**
 * Fighter details panel: size, armor, attacks and companion.
 * @param {KB.TitanSpec} sp
 */
export function renderTitleDossierHtml(sp) {
  const hpPct = Math.round(Math.min(100, (sp.maxHp / 2600) * 100));
  const massPct = Math.round(Math.min(100, (sp.weightTons / 200000) * 100));
  const armorHtml = sp.armorZones
    .map(
      (z) =>
        `<div class="dos-line"><span class="dos-text">${z.name}</span><span class="dos-mit">${z.angle} -${Math.round(z.mitigation * 100)}%</span></div>`
    )
    .join('');
  const breathName = formatMoveTitle(sp.moves.breath?.name || 'Signature Breath');
  const execName = formatMoveTitle(sp.powerMoves.execution?.name || 'Topple Execution');
  const apexName = formatMoveTitle(sp.powerMoves.apex?.name || 'Overboil Apex');
  const mSpec = MINION_SPECS[sp.id];

  return `
    <div class="dos-cell">
      <div class="dos-heading">${sp.archetype.split('//')[0].trim()}</div>
      <div class="dos-line"><span class="dos-text">${sp.maxHp.toLocaleString('en-US')} HP</span>${renderArcadePips(hpPct)}</div>
      <div class="dos-line"><span class="dos-text">${(sp.weightTons / 1000).toFixed(0)} kilotons</span>${renderArcadePips(massPct)}</div>
      <div class="dos-note">${sp.heightMeters}m tall, sprints at ${sp.chargeSpeed.toFixed(1)}</div>
    </div>
    <div class="dos-cell">
      <div class="dos-heading">Breakable armor, damage cut</div>
      ${armorHtml}
    </div>
    <div class="dos-cell">
      <div class="dos-heading">Breath and finishers</div>
      <div class="dos-line"><kbd>E</kbd><span class="dos-text">${breathName}</span></div>
      <div class="dos-line"><kbd>F</kbd><span class="dos-text">${execName}</span></div>
      <div class="dos-line"><kbd>R</kbd><span class="dos-text">${apexName}</span></div>
    </div>
    <div class="dos-cell">
      <div class="dos-heading">Companion: ${mSpec.name}</div>
      <div class="dos-line"><span class="dos-text">${mSpec.maxHp} HP, ${mSpec.heightMeters}m tall</span></div>
      <div class="dos-note">${MINION_ROLE_NOTES[sp.id]}</div>
    </div>
  `;
}

export function renderControlsDrawerInnerHtml() {
  return `
    <div class="tcd-header">
      <h2 class="tcd-title">How to play</h2>
      <button class="tcd-close-btn" data-tact="close-controls"><kbd>Esc</kbd><span>Close</span></button>
    </div>

    <div class="tcd-grid">
      <div class="tcd-col">
        <div class="tcd-heading">Movement, Evasion &amp; Reactive Parry</div>
        <div class="tcd-row">
          <span class="tcd-keys"><kbd>WASD</kbd> / <kbd>Stick</kbd></span>
          <span class="tcd-desc">Isometric Stride &mdash; double-tap or hold <kbd>C</kbd> to Sprint</span>
        </div>
        <div class="tcd-row">
          <span class="tcd-keys"><kbd>Space</kbd> / <kbd>A</kbd></span>
          <span class="tcd-desc">Surge Dash i-frames &mdash; Just-Dodge grants <strong>Perfect Evade + Riposte</strong></span>
        </div>
        <div class="tcd-row">
          <span class="tcd-keys"><kbd>Shift</kbd> / <kbd>LB</kbd></span>
          <span class="tcd-desc">Reactive Guard-Cancel &mdash; Tap on strike glint for <strong>Parry + Riposte</strong></span>
        </div>
        <div class="tcd-row">
          <span class="tcd-keys"><kbd>B</kbd> &bull; <kbd>V</kbd> &bull; <kbd>Z/X</kbd></span>
          <span class="tcd-desc">1v1 Duel / 4-Way Mode &bull; Cycle Rival &bull; Rotate 90&deg; Camera</span>
        </div>
      </div>

      <div class="tcd-col">
        <div class="tcd-heading">Strikes, Whiff Punishes &amp; Finishers</div>
        <div class="tcd-row">
          <span class="tcd-keys"><kbd>LMB</kbd> &bull; <kbd>RMB</kbd></span>
          <span class="tcd-desc">Branching Combos (<kbd>L&rarr;H</kbd> Launcher) &bull; Heavy Smash / Vault Leap</span>
        </div>
        <div class="tcd-row">
          <span class="tcd-keys"><kbd>E</kbd> / <kbd>RB</kbd></span>
          <span class="tcd-desc">Signature Culinary Breath Beam (costs 42% Core Boil)</span>
        </div>
        <div class="tcd-row">
          <span class="tcd-keys"><kbd>F</kbd> / <kbd>Y</kbd></span>
          <span class="tcd-desc">Unblockable Clinch Grapple, Debris Throw &amp; Topple Execution</span>
        </div>
        <div class="tcd-row">
          <span class="tcd-keys"><kbd>R</kbd> &bull; <kbd>T</kbd> &bull; <kbd>P</kbd></span>
          <span class="tcd-desc">Overboil Apex (100% Boil) &bull; Companion Assist &bull; Pause</span>
        </div>
      </div>
    </div>

    <div class="tcd-tips">
      <div class="tcd-tip"><strong>1. Read the Glint:</strong> Watch ground danger cones &amp; the 250ms strike flash &mdash; tap <kbd>Shift</kbd> to Parry strikes or <kbd>Space</kbd> to Evade grabs!</div>
      <div class="tcd-tip"><strong>2. Punish Whiffs:</strong> Sidestep committed lunges and strike their recovery for <strong>1.28x Whiff Punish</strong> crits &amp; massive posture break.</div>
      <div class="tcd-tip"><strong>3. In this menu:</strong> Click a monster or use the arrow keys to pick a fighter. <kbd>B</kbd> changes mode, <kbd>N</kbd> stage, <kbd>V</kbd> rival, <kbd>I</kbd> details.</div>
    </div>
  `;
}
