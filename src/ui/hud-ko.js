// @ts-check
/**
 * Unveiled Split-Perimeter Victory / Defeat After-Action HUD & Spectator Controller (`src/ui/hud-ko.js`).
 * Keeps the center ~65% of the 3D pixel-art battlefield completely unobstructed (zero dark full-screen veil),
 * framing the surviving Kaiju between a top Heraldic Outcome Ribbon and a compact, collapsible bottom
 * Standings & Fast-Replay Dock with live `[Tab]` Arena Inspection and `[Z]/[X]` camera orbit.
 */
import { ARENA_SPECS } from '../world/arenas.js';
import { TITAN_CRESTS, formatMatchClock, hexToCss, hexToRgba } from './hud-widgets.js';

/** @type {Record<KB.TitanId, { url: string, crop: [number, number, number, number] }>} */
const KO_PORTRAIT_META = {
  sandwich_tortoise: { url: './splash/layer-tortoise.png', crop: [0.22, 0.24, 0.74, 0.54] },
  yogurt_yeti: { url: './splash/layer-yeti.png', crop: [0.16, 0.05, 0.62, 0.55] },
  boba_basilisk: { url: './splash/layer-hydra.png', crop: [0.40, 0.06, 0.58, 0.52] },
  melon_mint_mantis: { url: './splash/layer-mantis.png', crop: [0.18, 0.03, 0.54, 0.50] },
};

/** @type {Partial<Record<KB.TitanId, HTMLImageElement>>} */
const _portraitImgs = {};

/**
 * Draw a crisp `48x48` pixel-art Champion bust onto `#ko-portrait-canvas`.
 * @param {HTMLCanvasElement | null} canvas
 * @param {KB.TitanId} titanId
 */
export function drawKoPortrait(canvas, titanId) {
  if (!canvas || typeof Image === 'undefined') return;
  const meta = KO_PORTRAIT_META[titanId] || KO_PORTRAIT_META.sandwich_tortoise;
  const paint = (/** @type {HTMLImageElement} */ img) => {
    if (!img.complete || img.naturalWidth < 8) return;
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 48, 48);
    const [cx, cy, cw, ch] = meta.crop;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    ctx.drawImage(img, Math.round(cx * nw), Math.round(cy * nh), Math.round(cw * nw), Math.round(ch * nh), 1, 2, 46, 46);
    canvas.dataset.drawnId = titanId;
  };

  let img = _portraitImgs[titanId];
  if (!img) {
    img = new Image();
    img.onload = () => {
      if (canvas.dataset.targetId === titanId) paint(/** @type {HTMLImageElement} */ (img));
    };
    img.src = meta.url;
    _portraitImgs[titanId] = img;
  }
  canvas.dataset.targetId = titanId;
  if (img.complete && img.naturalWidth >= 8) {
    if (canvas.dataset.drawnId !== titanId) paint(img);
  }
}

/**
 * Rank all participating Titans by survival, remaining Vitality %, KOs, and total damage dealt.
 * @param {import('../combat/fighter.js').TitanFighter} player
 * @param {import('../combat/fighter.js').TitanFighter[]} rivals
 */
export function rankBrawlFighters(player, rivals) {
  const all = [player, ...rivals.filter(Boolean)];
  return [...all].sort((a, b) => {
    if (a.isAlive !== b.isAlive) return a.isAlive ? -1 : 1;
    const hpDiff = b.hp / b.spec.maxHp - a.hp / a.spec.maxHp;
    if (Math.abs(hpDiff) > 0.01) return hpDiff;
    const koDiff = (b.koScore || 0) - (a.koScore || 0);
    if (koDiff !== 0) return koDiff;
    return (b.damageDealt || 0) - (a.damageDealt || 0);
  });
}

/**
 * Build rich Victory / Defeat / Mutual-KO copy, placement badge, and spectator live feed text.
 * @param {import('../combat/fighter.js').TitanFighter} player
 * @param {import('../combat/fighter.js').TitanFighter[]} rivals
 * @param {import('../combat/fighter.js').TitanFighter} lockedRival
 * @param {string} [arenaLabel]
 */
export function describeUnveiledEndgame(player, rivals, lockedRival, arenaLabel = 'the arena') {
  const isDuel = rivals.length === 1;
  const livingRivals = rivals.filter((r) => r.isAlive);
  const ranked = rankBrawlFighters(player, rivals);
  const playerRankIdx = Math.max(0, ranked.indexOf(player));
  const ordinals = ['1ST PLACE', '2ND PLACE', '3RD PLACE', '4TH PLACE'];
  const playerPlace = ordinals[playerRankIdx] || 'FALLEN';

  let specText = '';
  if (livingRivals.length >= 3) {
    specText = `${livingRivals.length} Clashing: ${livingRivals.map((r) => r.spec.name).join(' • ')}`;
  } else if (livingRivals.length === 2) {
    specText = `Showdown: ${livingRivals[0].spec.name} vs. ${livingRivals[1].spec.name}`;
  } else if (livingRivals.length === 1) {
    specText = `${livingRivals[0].spec.name} Stands Victorious!`;
  } else {
    specText = 'Mutual Double Knockout!';
  }

  const felledInfo = /** @type {{ name?: string, move?: string } | null} */ (/** @type {any} */ (player).felledBy || null);
  const felledClause =
    felledInfo?.name && felledInfo?.move
      ? `Felled by ${felledInfo.name}'s ${felledInfo.move}`
      : felledInfo?.name
        ? `Felled by ${felledInfo.name}`
        : `${player.spec.name} collapsed in the clash`;

  if (player.isAlive && livingRivals.length === 0) {
    const hpPct = Math.max(1, Math.round((player.hp / player.spec.maxHp) * 100));
    return {
      outcome: /** @type {'victory'} */ ('victory'),
      specText,
      featuredId: player.spec.id,
      accentHex: player.spec.themeColor || 0xffd464,
      kicker: isDuel ? 'VICTORY • 1 VS 1 APEX DUEL' : 'VICTORY • 1ST PLACE APEX CHAMPION',
      koTitle: `${player.spec.name.toUpperCase()} STANDS SUPREME`,
      koSub: isDuel
        ? `Defeated ${rivals[0]?.spec.name || 'their rival'} across ${arenaLabel} with ${hpPct}% Vitality remaining!`
        : `Outlasted ${rivals.map((r) => r.spec.name).join(', ')} across ${arenaLabel}!`,
    };
  }

  const champ = livingRivals[0] || null;
  if (champ) {
    const champHpPct = Math.max(1, Math.round((champ.hp / champ.spec.maxHp) * 100));
    return {
      outcome: /** @type {'defeat'} */ ('defeat'),
      specText,
      featuredId: champ.spec.id,
      accentHex: 0xff6248,
      kicker: isDuel ? 'DEFEAT • 1 VS 1 APEX DUEL' : `DEFEAT • ${playerPlace} FINISH`,
      koTitle: `DEFEAT — ${champ.spec.name.toUpperCase()} PREVAILS`,
      koSub: `${felledClause} • ${champ.spec.name} claimed ${arenaLabel} (${champHpPct}% Vitality left).`,
    };
  }

  return {
    outcome: /** @type {'draw'} */ ('draw'),
    specText,
    featuredId: player.spec.id,
    accentHex: 0xffa858,
    kicker: 'DOUBLE KO • NO SURVIVORS',
    koTitle: 'MUTUAL ANNIHILATION',
    koSub: `Both ${player.spec.name} and ${(lockedRival || rivals[0] || player).spec.name} collapsed together in ${arenaLabel}.`,
  };
}

/**
 * Render Mode-Aware Standings Table with column headers and proportional visual damage bars.
 * @param {import('../combat/fighter.js').TitanFighter} player
 * @param {import('../combat/fighter.js').TitanFighter[]} rivals
 */
export function renderUnveiledStandingsHtml(player, rivals) {
  const ranked = rankBrawlFighters(player, rivals);
  const places = ['1ST', '2ND', '3RD', '4TH'];
  let maxDmg = 1;
  for (const f of ranked) {
    if ((f.damageDealt || 0) > maxDmg) maxDmg = f.damageDealt || 0;
  }

  const headerHtml = `
    <div class="sb-header">
      <span>RANK</span>
      <span>CHAMPION</span>
      <span>STATUS</span>
      <span>DAMAGE DEALT</span>
      <span class="sb-num-hdr">KOs</span>
      <span class="sb-num-hdr">ARMOR</span>
      <span class="sb-num-hdr">TECHNIQUE</span>
    </div>
  `;

  const rowsHtml = ranked
    .map((f, idx) => {
      const isP = f === player;
      const isWinner = idx === 0 && f.isAlive;
      const hpPct = Math.max(0, Math.round((f.hp / f.spec.maxHp) * 100));
      const dmg = Math.round(f.damageDealt || 0);
      const dmgRatio = maxDmg > 0 ? Math.max(4, Math.round((dmg / maxDmg) * 100)) : 4;
      const intactArmor = f.armorZones.filter((z) => !z.broken).length;
      const themeCss = hexToCss(f.spec.themeColor);
      const parries = f.parryCount || 0;
      const grabs = f.grappleCount || 0;
      const finishers = /** @type {any} */ (f).powerMoveCount || 0;
      const techParts = [];
      if (parries > 0) techParts.push(`${parries} Parry`);
      if (grabs > 0) techParts.push(`${grabs} Grab`);
      if (finishers > 0) techParts.push(`${finishers} Finisher`);
      const techText = techParts.length > 0 ? techParts.join(' • ') : '0 Counters';

      const statusHtml = f.isAlive
        ? `<span class="sb-status sb-alive">${isWinner ? '★ ' : ''}${hpPct}% HP (${Math.ceil(f.hp).toLocaleString('en-US')})</span>`
        : `<span class="sb-status sb-felled">FELLED</span>`;

      return `
        <div class="sb-row ${isP ? 'sb-you' : ''} ${isWinner ? 'sb-victor' : ''} ${!f.isAlive ? 'sb-dead' : ''}" style="--row-theme:${themeCss}">
          <span class="sb-rank">${isWinner ? '★ 1ST' : places[idx] || ''}</span>
          <span class="sb-champ">
            <span class="crest-slot sb-crest">${TITAN_CRESTS[f.spec.id] || ''}</span>
            <span class="sb-name">${f.spec.name}</span>
            ${isP ? '<span class="sb-you-pill">YOU</span>' : ''}
          </span>
          ${statusHtml}
          <span class="sb-dmg-cell">
            <span class="sb-dmg-bar-track"><i class="sb-dmg-bar-fill" style="width:${dmg > 0 ? dmgRatio : 0}%"></i></span>
            <strong class="sb-dmg-val">${dmg.toLocaleString('en-US')}</strong>
          </span>
          <span class="sb-cell">${f.koScore || 0}</span>
          <span class="sb-cell">${intactArmor}/${f.armorZones.length}</span>
          <span class="sb-cell sb-tech-cell">${techText}</span>
        </div>
      `;
    })
    .join('');

  return headerHtml + rowsHtml;
}

/**
 * Synchronize the Spectator Strip and Unveiled Post-Match Victory/Defeat HUD each frame.
 * @param {any} hud
 * @param {{
 *   player: import('../combat/fighter.js').TitanFighter,
 *   rivals: import('../combat/fighter.js').TitanFighter[],
 *   lockedRival: import('../combat/fighter.js').TitanFighter,
 *   resolver: any,
 *   city: any,
 *   brawlConcluded: boolean,
 *   showFinalModal: boolean,
 *   spectating: boolean,
 *   paused: boolean,
 *   fastForward: boolean,
 *   totalBlds: number,
 *   destroyedBlds: number,
 *   pHpRatio: number
 * }} p
 */
export function syncPostMatchHud(hud, p) {
  const u = hud.ui;
  const arSpec = p.city?.arenaId ? ARENA_SPECS[/** @type {KB.ArenaId} */ (p.city.arenaId)] : null;
  const arenaLabel = arSpec?.name || 'Downtown Bayfront';
  const endCopy = describeUnveiledEndgame(p.player, p.rivals, p.lockedRival, arenaLabel);

  // Fade out active combat panels as soon as the match concludes so the battlefield is completely unveiled
  hud._setClass(hud.root, 'ko-concluded', p.brawlConcluded);

  // Fallen-player live Spectator Bar (while remaining AI Titans finish fighting)
  hud._setDisplay(u.spectatorBar, p.spectating && !p.paused ? 'flex' : 'none');
  if (p.spectating) {
    hud._setText(u.specMatchup, endCopy.specText);
    if (u.btnSpecFf) {
      hud._setClass(u.btnSpecFf, 'active', p.fastForward);
      if (u.lblSpecFf) hud._setText(u.lblSpecFf, p.fastForward ? '2x Speed: ON' : '2x Speed');
    }
  }

  hud._setClass(u.koOverlay, 'visible', p.showFinalModal);
  if (!p.showFinalModal) return;

  hud._setClass(u.koOverlay, 'state-victory', endCopy.outcome === 'victory');
  hud._setClass(u.koOverlay, 'state-defeat', endCopy.outcome === 'defeat');
  hud._setClass(u.koOverlay, 'state-draw', endCopy.outcome === 'draw');
  hud._setClass(u.koOverlay, 'ko-inspect-mode', Boolean(hud.koInspectArena));
  hud._setClass(u.koOverlay, 'ko-stats-collapsed', Boolean(hud.koStatsCollapsed));

  const accentCss = hexToCss(endCopy.accentHex);
  const glowCss = hexToRgba(endCopy.accentHex, 0.38);
  if (hud._changed(u.koOverlay, 'accent', accentCss)) {
    u.koOverlay.style.setProperty('--ko-accent', accentCss);
    u.koOverlay.style.setProperty('--ko-glow', glowCss);
  }

  if (u.koKicker) hud._setText(u.koKicker, endCopy.kicker);
  hud._setText(u.koTitle, endCopy.koTitle);
  hud._setText(u.koSub, endCopy.koSub);

  if (u.koCrestFallback) {
    hud._setHtml(u.koCrestFallback, TITAN_CRESTS[endCopy.featuredId] || '', endCopy.featuredId);
  }
  if (u.koPortraitCanvas) {
    drawKoPortrait(/** @type {HTMLCanvasElement} */ (u.koPortraitCanvas), endCopy.featuredId);
  }

  if (u.lblKoInspect) {
    hud._setText(u.lblKoInspect, hud.koInspectArena ? 'Show Results' : 'Inspect Arena');
  }
  if (u.btnKoInspect) {
    hud._setClass(u.btnKoInspect, 'active', Boolean(hud.koInspectArena));
  }
  if (u.btnKoCollapse) {
    hud._setText(u.btnKoCollapse, hud.koStatsCollapsed ? '▲ Expand Standings' : '▼ Compact Dock');
  }

  let brokenEnemyZones = 0;
  let totalEnemyZones = 0;
  for (const rv of p.rivals) {
    for (const z of rv.armorZones) {
      totalEnemyZones++;
      if (z.broken) brokenEnemyZones++;
    }
  }
  const cityPct = p.totalBlds > 0 ? Math.round((p.destroyedBlds / p.totalBlds) * 100) : 0;
  const parries = p.player.parryCount || 0;
  const grabs = p.player.grappleCount || 0;
  const finishers = /** @type {any} */ (p.player).powerMoveCount || 0;

  hud._setText(u.stTime, formatMatchClock(p.resolver.clockTime));
  hud._setText(
    u.stHp,
    p.player.isAlive ? `${Math.max(1, Math.round(p.pHpRatio * 100))}% (${Math.ceil(p.player.hp).toLocaleString('en-US')})` : 'FELLED (0%)'
  );
  hud._setText(u.stCity, p.totalBlds > 0 ? `${p.destroyedBlds}/${p.totalBlds} (${cityPct}%)` : `${p.destroyedBlds}`);
  hud._setText(u.stArmor, `${brokenEnemyZones}/${totalEnemyZones} Plates`);
  hud._setText(u.stTech, `${parries}P • ${grabs}G • ${finishers}F`);

  for (const btn of u.koSwapButtons || []) {
    hud._setClass(btn, 'active', btn.dataset.koTitan === p.player.spec.id);
  }

  const sbSig = `${p.player.spec.id}_${Math.round(p.player.hp)}_${Math.round(p.player.damageDealt || 0)}_${p.rivals
    .map((r) => `${r.spec.id}:${Math.round(r.hp)}:${Math.round(r.damageDealt || 0)}:${r.koScore || 0}`)
    .join('|')}`;
  hud._setHtml(u.koScoreboard, renderUnveiledStandingsHtml(p.player, p.rivals), sbSig);
}

/** @param {any} hud */
export function bindHudEvents(hud) {
  hud.root.addEventListener('click', (/** @type {MouseEvent} */ e) => {
    const targetEl = /** @type {HTMLElement} */ (e.target);
    const bossCard = /** @type {HTMLElement | null} */ (targetEl.closest('.boss-card'));
    if (bossCard && bossCard.dataset.rivalIdx !== undefined) {
      hud.callbacks.onSelectRivalIndex?.(Number(bossCard.dataset.rivalIdx));
      return;
    }
    const btn = /** @type {HTMLElement | null} */ (targetEl.closest('button'));
    if (!btn) return;
    const koTitan = /** @type {KB.TitanId | undefined} */ (btn.dataset.koTitan);
    if (koTitan) {
      hud.callbacks.onSelectTitan(koTitan);
      return;
    }
    const titan = /** @type {KB.TitanId | undefined} */ (btn.dataset.titan);
    if (titan) {
      hud.callbacks.onSelectTitan(titan);
      return;
    }
    const act = btn.dataset.act;
    if (act === 'tune') hud.callbacks.onToggleTune();
    else if (act === 'help') hud.toggleHelp(true);
    else if (act === 'drawer') {
      hud.drawerOpen = !hud.drawerOpen;
      hud._setDisplay(hud.ui.systemDrawer, hud.drawerOpen ? 'flex' : 'none');
      hud._setClass(hud.ui.btnDrawer, 'active', hud.drawerOpen);
    } else if (act === 'hud-mode') hud.cycleHudMode();
    else if (act === 'mute') hud.callbacks.onToggleMute?.();
    else if (act === 'pause') hud.callbacks.onTogglePause?.();
    else if (act === 'fps') hud.callbacks.onToggleFps?.();
    else if (act === 'lockon') hud.callbacks.onToggleLockOn?.();
    else if (act === 'cam-left') hud.callbacks.onRotateCam?.(1);
    else if (act === 'rival') hud.callbacks.onCycleRival?.();
    else if (act === 'mode') hud.callbacks.onToggleMode?.();
    else if (act === 'arena') hud.callbacks.onCycleArena?.();
    else if (act === 'dash') hud.callbacks.onDash?.();
    else if (act === 'brace') hud.callbacks.onBrace?.();
    else if (act === 'breath') hud.callbacks.onBreath?.();
    else if (act === 'grapple') hud.callbacks.onGrapple?.();
    else if (act === 'power') hud.callbacks.onPowerMove?.();
    else if (act === 'assist') hud.callbacks.onAssist?.();
    else if (act === 'rematch') hud.callbacks.onRematch();
    else if (act === 'title') hud.callbacks.onOpenTitle?.();
    else if (act === 'dossier' || act === 'full-reset') hud.callbacks.onCampaignAct?.(act, btn);
    else if (act === 'ko-inspect') hud.toggleKoInspect();
    else if (act === 'ko-collapse') {
      hud.koStatsCollapsed = !hud.koStatsCollapsed;
    } else if (act === 'ko-next-arena') hud.callbacks.onCycleArena?.();
    else if (act === 'spec-ff') hud.callbacks.onToggleFastForward?.();
    else if (act === 'swap') {
      const order = /** @type {KB.TitanId[]} */ ([
        'sandwich_tortoise',
        'yogurt_yeti',
        'boba_basilisk',
        'melon_mint_mantis',
      ]);
      const next = order[(order.indexOf(hud._currentPlayerId) + 1) % order.length];
      hud.callbacks.onSelectTitan(next);
    }
  });
}
