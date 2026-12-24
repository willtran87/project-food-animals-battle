// @ts-check
/**
 * Modular Pixel-Art HUD Widgets, Crests, Input Glyphs, Moveset & Scoreboard Helpers (`src/ui/hud-widgets.js`).
 */

/** @param {number} hex */
export function hexToCss(hex) {
  return `#${(hex >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
}

/** @param {number} hex @param {number} alpha */
export function hexToRgba(hex, alpha) {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** @param {number} totalSec */
export function formatMatchClock(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/** Crisp 16x16 pixel-grid SVG crests for each playable Culinary Kaiju. @type {Record<KB.TitanId, string>} */
export const TITAN_CRESTS = {
  sandwich_tortoise: `<svg class="titan-crest" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="7" y="1" width="2" height="3" fill="#8bc34a"/>
    <rect x="6" y="2" width="4" height="2" fill="#689f38"/>
    <rect x="8" y="2" width="1" height="1" fill="#e53935"/>
    <rect x="3" y="5" width="10" height="4" fill="#d9822b"/>
    <rect x="4" y="4" width="8" height="2" fill="#f2a649"/>
    <rect x="2" y="8" width="12" height="2" fill="#ffd54f"/>
    <rect x="2" y="10" width="12" height="2" fill="#5cb85c"/>
    <rect x="3" y="12" width="10" height="2" fill="#b86b23"/>
    <rect x="11" y="7" width="4" height="4" fill="#8d6e43"/>
    <rect x="13" y="8" width="1" height="1" fill="#fff176"/>
  </svg>`,
  yogurt_yeti: `<svg class="titan-crest" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="2" width="2" height="4" fill="#80deea"/>
    <rect x="12" y="2" width="2" height="4" fill="#80deea"/>
    <rect x="6" y="1" width="4" height="3" fill="#ffffff"/>
    <rect x="7" y="1" width="2" height="2" fill="#ec407a"/>
    <rect x="4" y="4" width="8" height="9" fill="#e1f5fe"/>
    <rect x="3" y="6" width="10" height="6" fill="#b3e5fc"/>
    <rect x="5" y="7" width="6" height="3" fill="#263248"/>
    <rect x="5" y="8" width="2" height="1" fill="#40ffff"/>
    <rect x="9" y="8" width="2" height="1" fill="#40ffff"/>
    <rect x="5" y="12" width="6" height="2" fill="#ad1457"/>
  </svg>`,
  boba_basilisk: `<svg class="titan-crest" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="2" width="2" height="5" fill="#ce93d8"/>
    <rect x="12" y="2" width="2" height="5" fill="#ce93d8"/>
    <rect x="7" y="1" width="2" height="3" fill="#ffe0b2"/>
    <rect x="4" y="4" width="8" height="8" fill="#8e44ad"/>
    <rect x="5" y="3" width="6" height="3" fill="#b565d9"/>
    <rect x="5" y="7" width="2" height="2" fill="#ffe082"/>
    <rect x="9" y="7" width="2" height="2" fill="#ffe082"/>
    <rect x="5" y="11" width="2" height="2" fill="#2c122e"/>
    <rect x="9" y="11" width="2" height="2" fill="#2c122e"/>
    <rect x="6" y="12" width="1" height="2" fill="#ffffff"/>
    <rect x="9" y="12" width="1" height="2" fill="#ffffff"/>
  </svg>`,
  melon_mint_mantis: `<svg class="titan-crest" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="7" y="1" width="2" height="4" fill="#2ecc71"/>
    <rect x="5" y="2" width="6" height="3" fill="#4ee878"/>
    <rect x="2" y="2" width="2" height="2" fill="#b6f274"/>
    <rect x="12" y="2" width="2" height="2" fill="#b6f274"/>
    <rect x="4" y="5" width="8" height="5" fill="#8ee359"/>
    <rect x="3" y="6" width="3" height="3" fill="#1de9b6"/>
    <rect x="10" y="6" width="3" height="3" fill="#1de9b6"/>
    <rect x="4" y="7" width="1" height="1" fill="#0d3b2e"/>
    <rect x="11" y="7" width="1" height="1" fill="#0d3b2e"/>
    <rect x="1" y="9" width="3" height="6" fill="#ecff96"/>
    <rect x="2" y="10" width="2" height="4" fill="#4ee878"/>
    <rect x="12" y="9" width="3" height="6" fill="#ecff96"/>
    <rect x="12" y="10" width="2" height="4" fill="#4ee878"/>
  </svg>`,
};

/** @type {Array<[KB.TitanId, RegExp]>} */
const CREST_NAMES = [
  ['sandwich_tortoise', /Banquet/],
  ['yogurt_yeti', /Glacier/],
  ['boba_basilisk', /Taro|Hydra/],
  ['melon_mint_mantis', /Reaper/],
];

/**
 * Pick the crest for an event card: the first titan it names, or the player's own.
 * @param {string} main
 * @param {string} sub
 * @param {KB.TitanId} [fallbackId]
 */
export function resolveCalloutCrestSvg(main, sub, fallbackId) {
  const text = `${main} ${sub}`;
  let id = fallbackId;
  let first = Infinity;
  for (const [titan, name] of CREST_NAMES) {
    const at = text.search(name);
    if (at >= 0 && at < first) { first = at; id = titan; }
  }
  return id ? TITAN_CRESTS[id] || '' : '';
}

export const GLYPHS = {
  kb: {
    move: 'WASD',
    sprint: 'C',
    cam: 'Z/X',
    light: 'LMB',
    heavy: 'RMB',
    dash: 'Space',
    brace: 'Shift',
    breath: 'E',
    grapple: 'F',
    apex: 'R',
    target: 'V',
    lock: 'Tab',
    pause: 'P',
    rematch: 'Enter',
  },
  pad: {
    move: 'L-Stick',
    sprint: 'L3',
    cam: 'R-Stick',
    light: 'RB',
    heavy: 'RT',
    dash: 'A',
    brace: 'LB',
    breath: 'LT',
    grapple: 'Y',
    apex: 'B',
    target: 'V',
    lock: 'R3',
    pause: 'Start',
    rematch: 'Start',
  },
};

/** @param {boolean} isPad */
export function renderControlsCardHtml(isPad) {
  const g = isPad ? GLYPHS.pad : GLYPHS.kb;
  /** @type {Array<[string, string]>} */
  const keys = [
    [g.move, 'Move'],
    [g.sprint, 'Sprint'],
    [g.light, 'Attack'],
    [g.heavy, 'Heavy'],
    [g.dash, 'Dash'],
    [g.brace, 'Parry, brace'],
    [g.breath, 'Breath'],
    [g.grapple, 'Grapple, throw'],
    [g.apex, 'Finisher'],
    ['T', 'Companion'],
    [g.target, 'Switch target'],
    [g.cam, 'Turn camera'],
  ];
  /** @type {Array<[string, string]>} */
  const combos = [
    [`${g.light} then ${g.heavy}`, 'Launch them skyward'],
    [`Back + ${g.heavy}`, 'Strike while retreating'],
    [`${g.sprint} + ${g.light}`, 'Stampede'],
  ];
  const row = (/** @type {string} */ cls) => (/** @type {[string, string]} */ [k, label]) => `<div${cls}><dt><kbd>${k}</kbd></dt><dd>${label}</dd></div>`;
  return `
    <div class="controls-header"><span>Controls</span><span><kbd>H</kbd> to hide</span></div>
    <dl class="controls-grid">${keys.map(row('')).join('')}${combos.map(row(' class="wide"')).join('')}</dl>
  `;
}

/** @param {boolean} isPad */
export function renderClinchHintHtml(isPad) {
  const g = isPad ? GLYPHS.pad : GLYPHS.kb;
  return [[g.move, 'Steer'], [g.dash, 'Surge'], [g.light, 'Hit, three to maul'], [g.heavy, 'Hurl'], [g.grapple, 'Slam'], [g.brace, 'Reverse']]
    .map(([k, label]) => `<span><kbd>${k}</kbd> ${label}</span>`)
    .join('');
}

/** @param {boolean} isPad */
export function renderBeamHintHtml(isPad) {
  const g = isPad ? GLYPHS.pad : GLYPHS.kb;
  return `Mash <kbd>${g.light}</kbd> <kbd>${g.heavy}</kbd> <kbd>${g.breath}</kbd> to push them back!`;
}

const ANGLE_META = {
  front: { tag: 'Front' },
  flank: { tag: 'Flank' },
  back: { tag: 'Back' },
  all: { tag: 'Shell' },
};

/**
 * Render 2-column directional 3-stage anatomical armor chips with inline compositor fill bars.
 * @param {KB.ArmorZoneState[]} zones
 * @param {Record<string, boolean>} prevBroken
 */
export function renderArmorChipsHtml(zones, prevBroken) {
  return zones
    .map((z) => {
      const ratio = Math.max(0, Math.min(1, z.hp / Math.max(1, z.maxHp)));
      const pct = Math.round(ratio * 100);
      const cracked = !z.broken && ratio <= 0.55;
      const justBroke = z.broken && prevBroken[z.id] === false;
      prevBroken[z.id] = z.broken;
      const meta = ANGLE_META[z.angle] || ANGLE_META.all;
      const mitPct = Math.round(z.mitigation * 100);
      const stateCls = z.broken
        ? `broken${justBroke ? ' just-shattered' : ''}`
        : cracked
          ? 'cracked'
          : 'intact';
      const statusLabel = z.broken ? 'Broken' : `${pct}%`;
      return `<div class="armor-chip ${stateCls}" title="${z.name}: blocks ${mitPct}% of damage from the ${meta.tag.toLowerCase()} until it breaks">
        <span class="armor-dir">${meta.tag}</span>
        <div class="armor-mini-track"><div class="armor-mini-fill" style="transform:scaleX(${z.broken ? 0 : ratio.toFixed(3)})"></div></div>
        <span class="armor-pct">${statusLabel}</span>
      </div>`;
    })
    .join('');
}

/**
 * Collect active combat state & culinary ground-hazard debuff pills for a Titan.
 * @param {import('../combat/fighter.js').TitanFighter} f
 * @param {boolean} [includeOverboil=false]
 * @returns {Array<{ label: string, cls: string }>}
 */
export function collectFighterStatusPills(f, includeOverboil = false) {
  /** @type {Array<{ label: string, cls: string }>} */
  const pills = [];
  if (!f.isAlive) return pills;

  if (includeOverboil && f.boil >= 100) {
    pills.push({ label: 'Boil full', cls: 'pill-danger' });
  } else if (includeOverboil && f.boil >= 42) {
    pills.push({ label: 'Breath ready', cls: 'pill-butter' });
  }
  if (f.parryFlashTimer > 0 && f.phase === 'brace') {
    pills.push({ label: 'Parry window', cls: 'pill-gold' });
  } else if (f.phase === 'brace') {
    pills.push({ label: `Blocking ${Math.round(f.spec.braceMitigation * 100)}%`, cls: 'pill-steel' });
  }
  if (f.currentPoise >= 70) {
    pills.push({ label: 'Unstoppable', cls: 'pill-poise' });
  } else if (f.currentPoise > 0) {
    pills.push({ label: 'Hard to stagger', cls: 'pill-poise' });
  }
  if (f.wallSplatTimer > 0) {
    pills.push({ label: 'Winded', cls: 'pill-danger' });
  }
  const fa = /** @type {any} */ (f);
  if (fa.heldPropKind) {
    const lbl = fa.heldPropLabel ? `Holding ${String(fa.heldPropLabel).toLowerCase()}` : 'Holding debris';
    pills.push({ label: lbl, cls: 'pill-gold' });
  }
  if (fa.rootGlazeTimer > 0) {
    pills.push({ label: 'Stuck', cls: 'pill-butter' });
  }
  if (fa.cryoSlowTimer > 0) {
    pills.push({ label: 'Slowed', cls: 'pill-frost' });
  }
  if (fa.wakeupArmorTimer > 0) {
    pills.push({ label: 'Getup armor', cls: 'pill-poise' });
  }
  if (f.armorZones[0]?.broken) {
    const breakTag =
      f.spec.id === 'sandwich_tortoise'
        ? 'Broiler rage'
        : f.spec.id === 'melon_mint_mantis'
          ? 'Light frame +18%'
          : f.spec.id === 'boba_basilisk'
            ? 'Cauldron leak'
            : 'Cryo surge';
    pills.push({ label: breakTag, cls: 'pill-warn' });
  }
  if (f.inButter) {
    pills.push({ label: 'Scalded', cls: 'pill-butter' });
  }
  if (f.inFrost) {
    pills.push({ label: 'Frostbitten', cls: 'pill-frost' });
  }
  if (f.inTapioca) {
    pills.push({ label: 'In syrup', cls: 'pill-tapioca' });
  }
  if (f.inMintAcid) {
    pills.push({ label: 'Corroded', cls: 'pill-mint' });
  }
  if (f.stamina < 12) {
    pills.push({ label: 'Low stamina', cls: 'pill-warn' });
  }
  return pills;
}

/** @param {Array<{ label: string, cls: string }>} pills */
export function renderStatusPillsHtml(pills) {
  if (pills.length === 0) return '';
  return pills.map((p) => `<span class="status-pill ${p.cls}">${p.label}</span>`).join('');
}

/**
 * Render active Titan's bespoke moveset & Power Moves inside `#pause-overlay`.
 * @param {KB.TitanSpec} spec
 * @param {boolean} isPad
 */
export function renderMovesetGuideHtml(spec, isPad) {
  const g = isPad ? GLYPHS.pad : GLYPHS.kb;
  /** @type {Array<[string, string]>} */
  const rows = [
    ['light', g.light],
    ['launcher', `${g.light} ${g.heavy}`],
    ['combo_finisher', `${g.light} x3`],
    ['backstep', `Back ${g.heavy}`],
    ['heavy', g.heavy],
    ['charge_heavy', `Hold ${g.heavy}`],
    ['riposte', `${g.brace} ${g.light}`],
    ['breath', g.breath],
  ];
  const row = (/** @type {string} */ key, /** @type {any} */ mv, /** @type {string} */ cost, /** @type {string} */ note, cls = '') =>
    `<tr${cls}><td><kbd>${key}</kbd></td><td>${mv.name}</td><td>${mv.damage}</td><td>${cost}</td><td>${note}</td></tr>`;
  const moveHtml = rows
    .map(([id, key]) => {
      const mv = spec.moves[id];
      if (!mv) return '';
      const note = mv.leapHeight ? 'Leaps' : mv.projectile ? 'Ranged' : `${mv.range.toFixed(0)}m`;
      return row(key, mv, mv.boilCost ? `${mv.boilCost}% boil` : `${mv.staminaCost} stamina`, note);
    })
    .join('');
  const { execution, apex } = spec.powerMoves;
  const finisher = ' class="mv-finisher"';
  return `
    <div class="mv-header">${spec.name}'s moves</div>
    <table class="mv-table">
      <tr><th>Key</th><th>Move</th><th>Damage</th><th>Cost</th><th>Reach</th></tr>
      ${moveHtml}
      ${execution ? row(g.grapple, execution, 'Toppled rival', '', finisher) : ''}
      ${apex ? row(g.apex, apex, '100% boil', '', finisher) : ''}
    </table>
  `;
}

/**
 * Render 3-Titan Free-For-All Comparison Table for `#ko-overlay`.
 * @param {import('../combat/fighter.js').TitanFighter} player
 * @param {import('../combat/fighter.js').TitanFighter[]} rivals
 */
export function renderThreeWayScoreboardHtml(player, rivals) {
  const all = [player, ...rivals.filter(Boolean)];
  const ranked = [...all].sort((a, b) => {
    if (a.isAlive !== b.isAlive) return a.isAlive ? -1 : 1;
    const hpDiff = b.hp / b.spec.maxHp - a.hp / a.spec.maxHp;
    if (Math.abs(hpDiff) > 0.01) return hpDiff;
    return (b.damageDealt || 0) - (a.damageDealt || 0);
  });
  const places = ['1ST', '2ND', '3RD', '4TH'];

  return ranked
    .map((f, idx) => {
      const isP = f === player;
      const hpPct = Math.max(0, Math.round((f.hp / f.spec.maxHp) * 100));
      const intactArmor = f.armorZones.filter((z) => !z.broken).length;
      return `<div class="sb-row ${isP ? 'sb-you' : ''} ${!f.isAlive ? 'sb-dead' : ''}">
        <span class="sb-rank">${places[idx] || ''}</span>
        <span class="crest-slot">${TITAN_CRESTS[f.spec.id] || ''}</span>
        <span class="sb-name">${f.spec.name}${isP ? ' (YOU)' : ''}</span>
        <span class="sb-cell">${f.isAlive ? `${hpPct}% HP` : 'FELLED'}</span>
        <span class="sb-cell">${f.damageDealt || 0} DMG</span>
        <span class="sb-cell">${f.koScore || 0} KO</span>
        <span class="sb-cell">${intactArmor}/${f.armorZones.length} ARMOR</span>
        <span class="sb-cell">${f.parryCount || 0}P / ${f.grappleCount || 0}G</span>
      </div>`;
    })
    .join('');
}
