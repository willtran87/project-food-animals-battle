// @ts-check
/**
 * Static Presentation Helpers, Biome Icons, Dossier & Field-Manual Templates for `TitleMenu` (`src/ui/title-widgets.js`).
 */
import { MINION_SPECS } from '../combat/minions.js';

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
});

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
 * @param {string} [extraClass='']
 */
export function renderArcadePips(pct, extraClass = '') {
  const lit = Math.max(1, Math.min(10, Math.round(pct / 10)));
  let html = `<span class="dos-pips ${extraClass}">`;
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

/** @param {KB.TitanSpec} sp */
export function renderTitleDossierHtml(sp) {
  const hpPct = Math.round(Math.min(100, (sp.maxHp / 2600) * 100));
  const massPct = Math.round(Math.min(100, (sp.weightTons / 200000) * 100));
  const armorHtml = sp.armorZones
    .map(
      (z) =>
        `<div class="dos-line"><span class="dos-tag">${z.angle.toUpperCase()}</span><span class="dos-text">${z.name}</span><span class="dos-mit">-${Math.round(z.mitigation * 100)}%</span></div>`
    )
    .join('');
  const breathName = formatMoveTitle(sp.moves.breath?.name || 'Signature Breath');
  const execName = formatMoveTitle(sp.powerMoves.execution?.name || 'Topple Execution');
  const apexName = formatMoveTitle(sp.powerMoves.apex?.name || 'Overboil Apex');
  const mSpec = MINION_SPECS[sp.id];
  const mRole = MINION_ROLE_NOTES[sp.id];

  return `
    <div class="dos-cell">
      <div class="dos-heading">Vitality &amp; Mass</div>
      <div class="dos-meter-row">
        <span class="dos-meter-val">${sp.maxHp.toLocaleString('en-US')} HP</span>
        ${renderArcadePips(hpPct)}
      </div>
      <div class="dos-meter-row">
        <span class="dos-meter-val">${(sp.weightTons / 1000).toFixed(0)}kt Mass</span>
        ${renderArcadePips(massPct, 'pips-mass')}
      </div>
      <div class="dos-sub-stat">${sp.heightMeters}m Tall &bull; Sprint ${sp.chargeSpeed.toFixed(1)} u/s</div>
    </div>
    <div class="dos-cell">
      <div class="dos-heading">Breakable Culinary Armor</div>
      ${armorHtml}
    </div>
    <div class="dos-cell">
      <div class="dos-heading">Signature Boil &amp; Finishers</div>
      <div class="dos-line"><kbd class="dos-key">E</kbd><span class="dos-text">${breathName}</span></div>
      <div class="dos-line"><kbd class="dos-key">F</kbd><span class="dos-text">${execName}</span></div>
      <div class="dos-line"><kbd class="dos-key">R</kbd><span class="dos-text">${apexName}</span></div>
    </div>
    <div class="dos-cell">
      <div class="dos-heading">Ally Kaiju Companion</div>
      <div class="dos-minion-top">
        <span class="dos-minion-name">${mSpec.name}</span>
        <span class="dos-minion-stat">${mSpec.heightMeters}m &bull; ${mSpec.maxHp} HP</span>
      </div>
      <div class="dos-minion-desc">${mRole}</div>
    </div>
  `;
}

export function renderControlsDrawerInnerHtml() {
  return `
    <div class="tcd-header">
      <div class="tcd-title-group">
        <span class="tcd-badge">FIELD MANUAL</span>
        <h2 class="tcd-title">Combat Controls &amp; Skilled Counterplay</h2>
      </div>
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
      <div class="tcd-tip"><strong>3. 1v1 Duel or 4-Way Chaos:</strong> Press <kbd>B</kbd> to switch between focused 1v1 Apex Duels and 4-Titan Free-For-Alls.</div>
    </div>
  `;
}
