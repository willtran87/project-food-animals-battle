// @ts-check
/** @typedef {import('../combat/fighter.js').TitanFighter} TitanFighter */
import { TUNE } from '../core/tune.js';
import { bindHudEvents, syncPostMatchHud } from './hud-ko.js';
import { HUD_MARKUP, queryHudElements } from './hud-template.js';
import {
  GLYPHS,
  TITAN_CRESTS,
  collectFighterStatusPills,
  formatMatchClock,
  hexToCss,
  hexToRgba,
  renderArmorChipsHtml,
  renderBeamHintHtml,
  renderClinchHintHtml,
  renderControlsCardHtml,
  renderMovesetGuideHtml,
  renderStatusPillsHtml,
  resolveCalloutCrestSvg,
} from './hud-widgets.js';
import { placeBanner } from './hud-label-settle.js';
import { HudWorldOverlay } from './hud-world.js';

const PHASES_4 = ['tell', 'commit', 'active', 'recovery'];
const HUD_MODES = /** @type {const} */ (['tactical', 'minimal', 'cinema']);
const HUD_MODE_LABELS = { tactical: 'Display: full', minimal: 'Display: minimal', cinema: 'Display: nothing' };
const PHASE_LABELS = /** @type {Record<string, string>} */ ({
  tell: 'Winding up',
  commit: 'Committed',
  active: 'Striking',
  recovery: 'Recovering',
  heave: 'Dashing',
  brace: 'Bracing',
});
const HELP_PREF_KEY = 'kaiju-hud-manual-open-v1';

/** The HUD is drawn for a 1600x900 window and grows or shrinks with it. @param {{ W?: number, H?: number } | undefined} px */
export const hudFit = (px) => (px?.W && px.H ? Math.max(px.W < 860 ? 0.72 : 0.86, Math.min(3, px.W / 1600, px.H / 900)) : 1);

export class BattleHud {
  /** @param {HTMLElement} root @param {Record<string, any>} callbacks */
  constructor(root, callbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this.helpVisible = true;
    this._helpPinned = false;
    this._autoCollapsedThisMatch = false;
    this.drawerOpen = false;
    /** @type {'tactical' | 'minimal' | 'cinema'} */
    this.hudMode = 'tactical';
    this._standoffTimer = 0;
    this._keys = GLYPHS.kb;
    this._koRevealTimer = 0;
    this.koInspectArena = false;
    this.koStatsCollapsed = false;

    try {
      const savedHelp = typeof localStorage !== 'undefined' ? localStorage.getItem(HELP_PREF_KEY) : null;
      if (savedHelp === '0') {
        this.helpVisible = false;
        this._helpPinned = true;
      }
    } catch {
      /* ignore */
    }

    /** @type {WeakMap<Element, Record<string, any>>} */
    this._domCache = new WeakMap();
    /** @type {KB.TitanId} */
    this._currentPlayerId = 'sandwich_tortoise';

    /** @type {Array<{ main: string, sub: string, color: string, crestSvg: string, ttl: number }>} */
    this._callouts = [];
    /** @type {Record<string, { val: number, hold: number }>} */
    this._ghosts = {};
    /** @type {Record<string, Record<string, boolean>>} */
    this._armorPrev = { p: {}, r0: {}, r1: {}, r2: {} };
    this._fpsFrames = 0;
    this._fpsAcc = 0;
    this._fpsText = '60 FPS';

    this.root.innerHTML = HUD_MARKUP;
    this.ui = queryHudElements(this.root);
    this.world = new HudWorldOverlay({
      floats: this.ui.floats,
      flankEl: this.ui.flankEl,
      flankArrow: this.ui.flankArrow,
      flankText: this.ui.flankText,
      overTags: this.ui.overTags,
      aimReticle: this.ui.aimReticle,
      aimReticleLbl: this.ui.aimReticleLbl,
      edgeFlash: this.ui.edgeFlash,
    });

    this._syncInputPrompts(false);
    this._syncHelpDisplay();
    bindHudEvents(this);
  }

  /** @param {HTMLElement} el @param {string} key @param {any} val */
  _changed(el, key, val) {
    let rec = this._domCache.get(el);
    if (!rec) {
      rec = {};
      this._domCache.set(el, rec);
    }
    if (rec[key] === val) return false;
    rec[key] = val;
    return true;
  }

  /** @param {HTMLElement} el @param {string} text */
  _setText(el, text) {
    if (this._changed(el, 't', text)) el.textContent = text;
  }

  /** @param {HTMLElement} el @param {string} html @param {string} sig */
  _setHtml(el, html, sig) {
    if (this._changed(el, 'h', sig)) el.innerHTML = html;
  }

  /** @param {HTMLElement} el @param {number} ratio0to1 */
  _setScaleX(el, ratio0to1) {
    const q = Math.max(0, Math.min(1000, Math.round(ratio0to1 * 1000)));
    if (this._changed(el, 'sx', q)) {
      el.style.transform = `scaleX(${(q * 0.001).toFixed(3)})`;
    }
  }

  /** @param {HTMLElement} el @param {string} cls @param {boolean} on */
  _setClass(el, cls, on) {
    if (this._changed(el, `c_${cls}`, on)) el.classList.toggle(cls, on);
  }

  /** @param {HTMLElement} el @param {string} disp */
  _setDisplay(el, disp) {
    if (this._changed(el, 'd', disp)) el.style.display = disp;
  }

  /** @param {HTMLElement} el @param {string} prop @param {string} val */
  _setCssVar(el, prop, val) {
    if (this._changed(el, `v_${prop}`, val)) el.style.setProperty(prop, val);
  }

  /** @param {string} key @param {number} target @param {number} dt */
  _stepGhost(key, target, dt) {
    const clamped = Math.max(0, Math.min(1, target));
    let g = this._ghosts[key];
    if (!g) {
      g = { val: clamped, hold: 0 };
      this._ghosts[key] = g;
      return clamped;
    }
    if (clamped >= g.val) {
      g.val = clamped;
      g.hold = 0;
    } else {
      if (g.val - clamped > 0.015 && g.hold <= 0) g.hold = 0.34;
      if (g.hold > 0) g.hold = Math.max(0, g.hold - dt);
      else g.val = Math.max(clamped, g.val - dt * 0.72);
    }
    return g.val;
  }

  /** @param {boolean} isPad */
  _syncInputPrompts(isPad) {
    const sig = isPad ? 'pad' : 'kb';
    if (!this._changed(this.root, 'input_mode', sig)) return;
    const g = isPad ? GLYPHS.pad : GLYPHS.kb;
    this._keys = g;
    const u = this.ui;
    this._setHtml(u.controls, renderControlsCardHtml(isPad), sig);
    this._setHtml(u.clinchHint, renderClinchHintHtml(isPad), sig);
    this._setHtml(u.beamHint, renderBeamHintHtml(isPad), sig);
    this._setText(u.kbdDash, g.dash);
    this._setText(u.kbdBrace, g.brace);
    this._setText(u.kbdBreath, g.breath);
    this._setText(u.kbdGrapple, g.grapple);
    this._setText(u.kbdPower, g.apex);
  }

  _syncHelpDisplay() {
    this._setDisplay(this.ui.controls, this.helpVisible ? 'block' : 'none');
    this._setDisplay(this.ui.btnManualPill, this.helpVisible ? 'none' : 'inline-flex');
    this._setClass(this.ui.btnHelp, 'active', this.helpVisible);
  }

  /** @param {boolean} [userExplicit=false] */
  toggleHelp(userExplicit = false) {
    this.helpVisible = !this.helpVisible;
    if (userExplicit) {
      this._helpPinned = true;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(HELP_PREF_KEY, this.helpVisible ? '1' : '0');
        }
      } catch {
        /* ignore */
      }
    }
    this._syncHelpDisplay();
  }

  toggleKoInspect() {
    this.koInspectArena = !this.koInspectArena;
    return this.koInspectArena;
  }

  cycleHudMode() {
    const nextIdx = (HUD_MODES.indexOf(this.hudMode) + 1) % HUD_MODES.length;
    this.hudMode = HUD_MODES[nextIdx];
    this._setClass(this.root, 'hud-minimal', this.hudMode === 'minimal');
    this._setClass(this.root, 'hud-cinema', this.hudMode === 'cinema');
    this._setText(this.ui.lblHudMode, HUD_MODE_LABELS[this.hudMode]);
  }

  clearCallouts() {
    this._callouts.length = 0;
    this._autoCollapsedThisMatch = false;
    this._koRevealTimer = 0;
    this.world.reset();
    this._renderCallouts();
  }

  /** @param {string} title @param {string} subtitle */
  showStandoffBanner(title, subtitle) {
    this._standoffTimer = 1.65;
    this._setText(this.ui.standoffTitle, title);
    this._setText(this.ui.standoffSub, this._withKeys(subtitle));
    this._setDisplay(this.ui.standoffBanner, 'block');
    placeBanner(this.ui.standoffBanner);
    if (this._changed(this.ui.standoffBanner, 'op', '1')) {
      this.ui.standoffBanner.style.opacity = '1';
    }
  }

  /** Fill in `{grapple}`, `{light}` and so on with the key or button in use. @param {string} text */
  _withKeys(text) {
    return text.replace(/\{(\w+)\}/g, (_, k) => /** @type {any} */ (this._keys)[k] || k);
  }

  /** @param {string} main @param {string} [sub=''] @param {string} [color='#ffe694'] */
  showCallout(main, sub = '', color = '#ffe694') {
    sub = this._withKeys(sub);
    const crestSvg = resolveCalloutCrestSvg(main, sub, this._currentPlayerId);
    if (this._callouts.length > 0 && this._callouts[0].main === main && this._callouts[0].sub === sub) {
      this._callouts[0].ttl = 2.2;
      this._callouts[0].color = color;
    } else {
      this._callouts.unshift({ main, sub, color, crestSvg, ttl: 2.2 });
      if (this._callouts.length > 3) this._callouts.length = 3;
    }
    this._renderCallouts();
  }

  _renderCallouts() {
    const slots = this.ui.calloutSlots;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const item = this._callouts[i];
      if (!item) {
        this._setDisplay(slot.box, 'none');
        continue;
      }
      this._setDisplay(slot.box, 'block');
      this._setHtml(slot.crest, item.crestSvg, item.crestSvg.slice(120, 160));
      this._setDisplay(slot.crest, item.crestSvg ? 'inline-flex' : 'none');
      this._setText(slot.main, item.main);
      this._setText(slot.sub, item.sub);
      if (this._changed(slot.main, 'col', item.color)) slot.main.style.color = item.color;
      if (this._changed(slot.box, 'bcol', item.color)) slot.box.style.borderLeftColor = item.color;
      const op = item.ttl < 0.35 ? (item.ttl / 0.35).toFixed(2) : i === 0 ? '1' : i === 1 ? '0.82' : '0.64';
      if (this._changed(slot.box, 'op', op)) slot.box.style.opacity = op;
    }
  }

  /** @param {string} title @param {string} subtitle @param {boolean} active */
  setPowerBanner(title, subtitle, active) {
    this._setClass(this.root, 'cine-active', active);
    this._setText(this.ui.pmTitle, active ? title : '');
    this._setText(this.ui.pmSub, active ? subtitle : '');
  }

  /** @param {TitanFighter} player @param {TitanFighter | TitanFighter[]} rivalsOrRival @param {import('../combat/clash.js').CombatResolver} resolver @param {number} dt @param {TitanFighter} [primaryRival] @param {Record<string, any>} [ctx] */
  update(player, rivalsOrRival, resolver, dt, primaryRival, ctx) {
    const u = this.ui;
    this._currentPlayerId = player.spec.id;
    const rivals = Array.isArray(rivalsOrRival) ? rivalsOrRival : [rivalsOrRival];
    const lockedRival = primaryRival || rivals[0];
    const isPad = Boolean(ctx?.input?.usingGamepad);
    const g = isPad ? GLYPHS.pad : GLYPHS.kb;
    this._syncInputPrompts(isPad);

    this.world.uiScale = hudFit(ctx?.pixel) * (TUNE.hudScale || 1);
    this._setCssVar(this.root, '--hud-scale', this.world.uiScale.toFixed(3));
    this._setClass(this.root, 'cb-mode', Boolean(TUNE.colorblindHud));

    if (
      this.helpVisible &&
      !this._helpPinned &&
      !this._autoCollapsedThisMatch &&
      (ctx?.input?.combatInputCount || 0) >= 10
    ) {
      this._autoCollapsedThisMatch = true;
      this.helpVisible = false;
      this._syncHelpDisplay();
    }

    // Standoff Opening Title Card decay
    if (this._standoffTimer > 0 && dt > 0) {
      this._standoffTimer = Math.max(0, this._standoffTimer - dt);
      if (this._standoffTimer <= 0) {
        this._setDisplay(u.standoffBanner, 'none');
      } else if (this._standoffTimer < 0.4) {
        const op = (this._standoffTimer / 0.4).toFixed(2);
        if (this._changed(u.standoffBanner, 'op', op)) u.standoffBanner.style.opacity = op;
      }
    }

    const pTheme = hexToCss(player.spec.themeColor);
    this._setCssVar(this.root, '--player-theme', pTheme);
    this._setCssVar(this.root, '--player-accent', hexToCss(player.spec.accentColor));
    this._setCssVar(this.root, '--player-glow', hexToRgba(player.spec.themeColor, 0.32));

    for (let i = 0; i < u.titanButtons.length; i++) {
      const el = u.titanButtons[i];
      this._setClass(el, 'active', el.dataset.titan === player.spec.id);
    }

    // System Toolbar & FPS
    const muted = Boolean(ctx?.audio?.muted);
    const paused = Boolean(ctx?.paused);
    const fpsVis = Boolean(ctx?.fpsVisible);
    const is1v1 = rivals.length === 1;
    this._setText(u.lblMode, is1v1 ? 'Switch to 4-way brawl' : 'Switch to 1v1 duel');
    this._setClass(u.btnMute, 'is-muted', muted);
    this._setText(u.lblPauseMute, muted ? 'Sound: off' : 'Sound: on');
    this._setClass(u.btnFps, 'active', fpsVis);
    this._setDisplay(u.fps, fpsVis ? 'block' : 'none');
    if (fpsVis && dt > 0.0001) {
      this._fpsFrames++;
      this._fpsAcc += dt;
      if (this._fpsAcc >= 0.35) {
        this._fpsText = `${Math.round(this._fpsFrames / this._fpsAcc)} FPS`;
        this._fpsFrames = 0;
        this._fpsAcc = 0;
      }
      this._setText(u.fps, this._fpsText);
    }

    // Arena Telemetry Bar
    this._setText(u.arenaClock, formatMatchClock(resolver.clockTime));
    let totalBlds = 0;
    let destroyedBlds = 0;
    if (ctx?.city) {
      totalBlds = ctx.city.buildings.length;
      for (let i = 0; i < totalBlds; i++) if (ctx.city.buildings[i].destroyed) destroyedBlds++;
    }
    const intactRatio = totalBlds > 0 ? (totalBlds - destroyedBlds) / totalBlds : 1;
    this._setText(u.skylineLbl, `${Math.round(intactRatio * 100)}%`);
    this._setScaleX(u.skylineFill, intactRatio);
    this._setClass(u.skylineFill, 'skyline-warn', intactRatio <= 0.65 && intactRatio > 0.35);
    this._setClass(u.skylineFill, 'skyline-crit', intactRatio <= 0.35);

    if (ctx?.camera) {
      const deg = (((ctx.camera.yaw * 180) / Math.PI) % 360 + 360) % 360;
      const qIdx = (Math.round((deg - 45) / 90) % 4 + 4) % 4;
      this._setText(u.compassLbl, ['NE', 'SE', 'SW', 'NW'][qIdx]);
      const rotQuant = Math.round(deg / 5) * 5;
      if (this._changed(u.compassDiamond, 'rot', rotQuant)) {
        u.compassDiamond.style.transform = `rotate(${rotQuant}deg)`;
      }
    }
    const lockedOn = ctx?.input ? ctx.input.lockedOn : false;
    this._setText(u.lblAimMode, lockedOn ? 'Locked on' : 'Free aim');
    this._setText(u.kbdLock, g.lock);

    // Step Stacked Callouts
    if (this._callouts.length > 0 && dt > 0) {
      let changed = false;
      for (let i = this._callouts.length - 1; i >= 0; i--) {
        this._callouts[i].ttl -= dt;
        if (this._callouts[i].ttl <= 0) {
          this._callouts.splice(i, 1);
          changed = true;
        }
      }
      if (changed || this._callouts.some((c) => c.ttl < 0.36)) this._renderCallouts();
    }

    // Multi-Rival Boss HUD Cards
    for (let i = 0; i < u.bossCards.length; i++) {
      const bc = u.bossCards[i];
      const rv = rivals[i];
      if (!rv || !rv.rig.root.visible) {
        this._setDisplay(bc.card, 'none');
        continue;
      }
      this._setDisplay(bc.card, 'block');
      this._setCssVar(bc.card, '--rival-theme', hexToCss(rv.spec.themeColor));
      this._setHtml(bc.crest, TITAN_CRESTS[rv.spec.id] || '', rv.spec.id);

      const isTarget = rv === lockedRival && rv.isAlive;
      const isCompact = !isTarget && rv.phase !== 'toppled';
      this._setClass(bc.card, 'targeted', isTarget);
      this._setClass(bc.card, 'compact', isCompact);
      this._setClass(bc.card, 'felled', !rv.isAlive);
      this._setClass(bc.card, 'toppled', rv.isAlive && rv.phase === 'toppled');
      this._setClass(bc.card, 'hit-recoil', rv.hitFlashTimer > 0);
      const isOverclock = rv.isAlive && Boolean(/** @type {any} */ (rv)._collarOverload);
      this._setClass(bc.card, 'overclock', isOverclock);
      this._setClass(bc.card, 'haz-butter', rv.inButter);
      this._setClass(bc.card, 'haz-frost', rv.inFrost);
      this._setClass(bc.card, 'haz-tapioca', rv.inTapioca);
      this._setClass(bc.card, 'haz-mint', Boolean(rv.inMintAcid));

      const rvMax = /** @type {any} */ (rv)._campaignMaxHp || rv.spec.maxHp;
      this._setText(bc.name, rv.spec.name);
      this._setText(bc.hpNum, `${Math.max(0, Math.ceil(rv.hp))}`);

      const statusText = !rv.isAlive
        ? /** @type {any} */ (rv)._campaignLiberateKo
          ? 'Freed'
          : /** @type {any} */ (rv)._campaignSurviveKo
            ? 'Retreated'
            : 'Down'
        : rv.phase === 'toppled'
          ? 'Toppled!'
          : isOverclock
            ? 'Overclocked'
            : rv.boil >= 100 && !isTarget
              ? 'Overboil!'
              : isTarget
                ? rivals.length > 1
                  ? 'Target'
                  : ''
                : rv.phase === 'clinch'
                  ? 'Grappling'
                  : '';
      this._setText(bc.badge, statusText);

      const hpRatio = Math.max(0, rv.hp / rvMax);
      const balRatio = rv.isAlive ? Math.max(0, rv.balance / rv.spec.maxBalance) : 0;
      const boilRatio = rv.isAlive ? Math.max(0, Math.min(1, rv.boil / 100)) : 0;
      this._setScaleX(bc.hp, hpRatio);
      this._setScaleX(bc.hpGhost, this._stepGhost(`${bc.key}_hp`, hpRatio, dt));
      this._setScaleX(bc.bal, balRatio);
      this._setScaleX(bc.balGhost, this._stepGhost(`${bc.key}_bal`, balRatio, dt));
      this._setClass(bc.bal, 'danger', balRatio >= 0.8);
      this._setScaleX(bc.boil, boilRatio);
      this._setClass(bc.boil, 'maxed', rv.boil >= 100);
      this._setClass(bc.boil, 'breath-ready', rv.boil >= 42 && rv.boil < 100);

      const pills = collectFighterStatusPills(rv, true);
      this._setDisplay(bc.status, !isCompact && pills.length ? 'flex' : 'none');
      this._setHtml(bc.status, renderStatusPillsHtml(pills), pills.map((p) => p.label).join('|'));
      this._renderArmor(bc.armor, rv.armorZones, this._armorPrev[bc.key]);
    }

    const toppledRival = player.isAlive
      ? (lockedRival.isAlive && lockedRival.phase === 'toppled' ? lockedRival : null) ||
        rivals.find((r) => r.isAlive && r.phase === 'toppled') ||
        null
      : null;
    const livingRivalsCount = rivals.reduce((n, r) => n + (r.isAlive ? 1 : 0), 0);
    const anyRivalAlive = livingRivalsCount > 0;
    const totalLiving = (player.isAlive ? 1 : 0) + livingRivalsCount;
    const apexReady = player.isAlive && anyRivalAlive && player.boil >= 100;
    const showOpen = Boolean(toppledRival || apexReady);
    this._setDisplay(u.openPrompt, showOpen ? 'block' : 'none');
    this._setClass(u.openPrompt, 'exec-mode', Boolean(toppledRival));
    this._setClass(u.openPrompt, 'apex-mode', !toppledRival && apexReady);
    if (toppledRival) {
      const inRange = Math.hypot(toppledRival.x - player.x, toppledRival.z - player.z) <= 34.5;
      const remRatio = toppledRival.phaseDur > 0 ? Math.max(0, 1 - toppledRival.phaseTime / toppledRival.phaseDur) : 1;
      this._setText(u.openKey, g.grapple);
      this._setText(u.openText, player.spec.powerMoves.execution.name);
      this._setText(u.openRange, inRange ? `${toppledRival.spec.name} is down` : 'Get closer');
      this._setClass(u.openRange, 'far', !inRange);
      this._setScaleX(u.openFill, remRatio);
    } else if (apexReady) {
      this._setText(u.openKey, g.apex);
      this._setText(u.openText, player.spec.powerMoves.apex.name);
      this._setText(u.openRange, 'Finisher ready');
      this._setClass(u.openRange, 'far', false);
      this._setScaleX(u.openFill, 1);
    }

    // Breath Beam Clash Tug-of-War HUD
    const beamActive = resolver.beamClashActive && Boolean(resolver.beamClashA && resolver.beamClashB);
    this._setDisplay(u.beamHud, beamActive ? 'block' : 'none');
    if (beamActive && resolver.beamClashA && resolver.beamClashB) {
      const playerIsA = player === resolver.beamClashA;
      const playerIsB = player === resolver.beamClashB;
      const leftF = playerIsB ? resolver.beamClashB : resolver.beamClashA;
      const rightF = playerIsB ? resolver.beamClashA : resolver.beamClashB;
      const clampedBal = Math.max(0.04, Math.min(0.96, playerIsB ? 1 - resolver.beamClashBalance : resolver.beamClashBalance));

      this._setCssVar(u.beamHud, '--clash-left', hexToCss(leftF.spec.themeColor));
      this._setCssVar(u.beamHud, '--clash-right', hexToCss(rightF.spec.themeColor));
      this._setText(u.beamLeft, leftF.spec.name);
      this._setText(u.beamRight, rightF.spec.name);
      this._setText(u.beamTitle, playerIsA || playerIsB ? `Beam clash ${Math.round(clampedBal * 100)}%` : 'Beam clash!');
      this._setScaleX(u.beamFill, clampedBal);
      const sparkPct = `${(clampedBal * 100).toFixed(1)}%`;
      if (this._changed(u.beamSpark, 'l', sparkPct)) u.beamSpark.style.left = sparkPct;
      this._setDisplay(u.beamHint, playerIsA || playerIsB ? 'block' : 'none');
    }

    const grappleOn = resolver.clinchActive || resolver.grappleFinisherActive;
    const playerInGrapple =
      grappleOn && (player === resolver.grapple.initiator || player === resolver.grapple.defender);
    const specGrapple = !player.isAlive && grappleOn && Boolean(resolver.grapple.initiator && resolver.grapple.defender);
    this._setDisplay(u.clinchHud, playerInGrapple || specGrapple ? 'block' : 'none');
    if (playerInGrapple || specGrapple) {
      const leftF = playerInGrapple ? player : /** @type {TitanFighter} */ (resolver.grapple.initiator);
      const rightF = leftF === resolver.grapple.initiator ? resolver.grapple.defender : resolver.grapple.initiator;
      if (rightF) {
        this._setCssVar(u.clinchHud, '--clash-left', hexToCss(leftF.spec.themeColor));
        this._setCssVar(u.clinchHud, '--clash-right', hexToCss(rightF.spec.themeColor));
      }
      const dom = leftF === resolver.grapple.initiator ? resolver.clinchLeverage : -resolver.clinchLeverage;
      const ratio = Math.max(0.05, Math.min(0.95, 0.5 + dom * 0.48));
      this._setScaleX(u.clinchFill, ratio);
      this._setScaleX(u.clinchTimer, resolver.grappleFinisherActive ? 1 : Math.max(0, Math.min(1, resolver.grapple.timer / 4.0)));

      const pCount = resolver.grapple.pummelActor === leftF ? resolver.grapple.pummelCount : 0;
      this._setText(u.clinchPummels, `Hits ${Math.min(3, pCount)}/3`);
      this._setClass(u.clinchPummels, 'hot', pCount >= 2);
      this._setDisplay(u.clinchHint, playerInGrapple ? 'block' : 'none');

      const rivalPummeling =
        playerInGrapple && resolver.grapple.pummelActor && resolver.grapple.pummelActor !== player && resolver.grapple.pummelTimer > 0;
      if (resolver.grappleFinisherActive) {
        this._setText(u.clinchTitle, 'Grapple finisher!');
      } else if (specGrapple && rightF) {
        this._setText(u.clinchTitle, `${leftF.spec.name} vs. ${rightF.spec.name}`);
      } else if (rivalPummeling) {
        this._setText(u.clinchTitle, `Press ${g.brace} to reverse!`);
      } else if (resolver.grapple.targetLandmark) {
        this._setText(u.clinchTitle, `Tower in reach: ${g.heavy} to hurl!`);
      } else {
        this._setText(u.clinchTitle, `Grapple ${Math.round(ratio * 100)}%`);
      }
    }

    // Transient Action-Window Micro-Prompt
    let showTiming = false;
    if (player.isAlive && !playerInGrapple && !beamActive) {
      if (player.riposteTimer > 0 && (player.canAct || player.phase === 'heave')) {
        showTiming = true;
        this._setText(u.timingLabel, `Counter now: ${g.light}, ${g.heavy} or ${g.grapple}`);
        this._setScaleX(u.timingFill, Math.min(1, player.riposteTimer / 1.35));
      } else if (player.currentMove?.id === 'heavy' && player.phase === 'tell' && ctx?.input?.heavyHeld && ctx.input.heavyHoldTime > 0.02) {
        showTiming = true;
        this._setText(u.timingLabel, 'Hold to charge the slam');
        this._setScaleX(u.timingFill, Math.min(1, ctx.input.heavyHoldTime / 0.2));
      } else if (player.phase === 'recovery' && player.moveHitConfirmed && player.phaseTime < 0.45) {
        showTiming = true;
        this._setText(u.timingLabel, `Hit! ${g.dash} to dash out`);
        this._setScaleX(u.timingFill, Math.max(0, 1 - player.phaseTime / 0.45));
      }
    }
    this._setDisplay(u.timingPrompt, showTiming ? 'block' : 'none');

    const isCine = this.root.classList.contains('cine-active');
    const brawlConcluded = totalLiving <= 1 && !isCine && !ctx?.campaignHoldKo;
    if (brawlConcluded) {
      this._koRevealTimer += dt;
    } else {
      this._koRevealTimer = 0;
      this.koInspectArena = false;
    }
    const revealThreshold = 1.85;
    const showFinalModal = brawlConcluded && this._koRevealTimer >= revealThreshold;
    const spectating = !player.isAlive && !showFinalModal && !isCine && !ctx?.campaignHoldKo;
    this._setClass(this.root, 'spectating', spectating);

    this.world.update({
      player,
      rivals,
      lockedRival,
      pixel: ctx?.pixel,
      input: ctx?.input,
      cursorWorld: ctx?.cursorWorld,
      minions: ctx?.minions,
      campaignActive: ctx?.campaignActive,
      campaignBeacons: ctx?.campaignBeacons,
      allowSoloCombat: ctx?.allowSoloCombat,
      grappleKey: g.grapple,
      targetKey: g.target,
      hidden: isCine || paused || showFinalModal || this.hudMode === 'cinema',
      dt,
    });

    // Player Status Block
    this._setHtml(u.playerCrest, TITAN_CRESTS[player.spec.id] || '', player.spec.id);
    this._setText(u.playerName, player.spec.name);

    const pHpRatio = Math.max(0, player.hp / player.spec.maxHp);
    this._setClass(u.playerPanel, 'hit-recoil', player.hitFlashTimer > 0);
    this._setClass(u.playerPanel, 'haz-butter', player.inButter);
    this._setClass(u.playerPanel, 'haz-frost', player.inFrost);
    this._setClass(u.playerPanel, 'haz-tapioca', player.inTapioca);
    this._setClass(u.playerPanel, 'haz-mint', Boolean(player.inMintAcid));
    this._setClass(
      u.playerPanel,
      'idle-fade',
      this.hudMode === 'minimal' && player.phase === 'idle' && pHpRatio > 0.98 && !showOpen
    );

    const playerInBeamClash = resolver.beamClashActive && (player === resolver.beamClashA || player === resolver.beamClashB);
    let tag = !player.isAlive ? 'Down' : PHASE_LABELS[player.phase] || player.phase[0].toUpperCase() + player.phase.slice(1);
    if (player.isAlive) {
      if (playerInBeamClash) tag = 'Beam clash';
      else if (playerInGrapple && resolver.grappleFinisherActive) tag = 'Finisher';
      else if (playerInGrapple && resolver.clinchActive) tag = 'Grappling';
      else if (player.riposteTimer > 0 && (player.canAct || player.phase === 'heave')) tag = 'Counter!';
      else if (player.parryFlashTimer > 0 && player.phase === 'brace') tag = 'Parry!';
      else if (Boolean(ctx?.input?.chargeHeld) && player.momentum >= 0.55 && player.canAct) tag = 'Stampede!';
      else if (player.currentPoise > 0) tag = 'Unflinching';
      else if (player.phase === 'idle') tag = 'Ready';
    }
    this._setText(u.playerPhase, tag);
    this._setClass(u.playerPhase, 'poise', player.currentPoise > 0);

    // Full-Width Active Move Name & 3-Hit Combo Chain Pips (Zero Truncation!)
    const mv = player.currentMove;
    this._setDisplay(u.playerMoveRow, mv ? 'flex' : 'none');
    if (mv) {
      this._setText(u.playerMoveName, mv.name);
      const comboTxt =
        mv.id === 'combo_finisher'
          ? 'Combo 3/3'
          : mv.id === 'light_2'
            ? 'Combo 2/3'
            : mv.id === 'light'
              ? 'Combo 1/3'
              : mv.poise > 0
                ? `Poise ${mv.poise}`
                : '';
      this._setText(u.playerComboPips, comboTxt);
    }

    // 4-Phase Commitment Strip + Live Combo/Dash Cancel Sub-Zone Glow
    const phIdx = PHASES_4.indexOf(player.phase);
    const canChainNow =
      Boolean(mv?.nextCombo || mv?.kind === 'light') &&
      ((player.phase === 'active' && player.phaseTime >= player.phaseDur * 0.4) ||
        (player.phase === 'recovery' && player.phaseTime <= 0.36));
    const canHitDashNow = player.phase === 'recovery' && player.moveHitConfirmed && player.phaseTime <= 0.45;
    this._setClass(u.phaseStrip, 'poise-active', player.currentPoise > 0);
    this._setClass(u.phaseStrip, 'cancel-live', canChainNow || canHitDashNow);
    for (let i = 0; i < 4; i++) {
      const active = phIdx === i;
      const done = phIdx > i;
      this._setClass(u.phaseSegs[i], 'active', active);
      this._setClass(u.phaseSegs[i], 'done', done);
      this._setScaleX(u.phaseFills[i], done ? 1 : active && player.phaseDur > 0 ? Math.min(1, player.phaseTime / player.phaseDur) : 0);
    }

    // Player Core Meters
    this._setScaleX(u.playerHp, pHpRatio);
    this._setScaleX(u.playerHpGhost, this._stepGhost('p_hp', pHpRatio, dt));
    this._setText(u.playerHpVal, `${Math.max(0, Math.ceil(player.hp))}`);
    this._setClass(u.rowHp, 'low-vitality', player.isAlive && pHpRatio < 0.26);

    const pStamRatio = Math.max(0, player.stamina / player.spec.maxStamina);
    this._setScaleX(u.playerStam, pStamRatio);
    this._setScaleX(u.playerStamGhost, this._stepGhost('p_stam', pStamRatio, dt));
    this._setText(u.playerStamVal, `${Math.round(player.stamina)}`);
    this._setClass(u.playerStam, 'delayed', player.staminaDelay > 0.05);
    this._setClass(u.rowStam, 'rejected', player.rejectTimer > 0 && player.rejectKind === 'stamina');

    const pBalRatio = Math.max(0, player.balance / player.spec.maxBalance);
    this._setScaleX(u.playerBal, pBalRatio);
    this._setScaleX(u.playerBalGhost, this._stepGhost('p_bal', pBalRatio, dt));
    this._setText(u.playerBalVal, `${Math.round(pBalRatio * 100)}%`);
    this._setClass(u.rowBal, 'high-posture', pBalRatio >= 0.72);

    const pBoilRatio = Math.max(0, Math.min(1, player.boil / 100));
    this._setScaleX(u.playerBoil, pBoilRatio);
    this._setText(u.playerBoilVal, `${Math.floor(player.boil)}%`);
    this._setClass(u.playerBoil, 'breath-ready', player.boil >= 42 && player.boil < 100);
    this._setClass(u.playerBoil, 'maxed', player.boil >= 100);
    this._setClass(u.rowBoil, 'rejected', player.rejectTimer > 0 && player.rejectKind === 'boil');

    const showMom = player.momentum > 0.02 || Boolean(ctx?.input?.chargeHeld);
    this._setDisplay(u.rowMom, showMom ? 'flex' : 'none');
    if (showMom) {
      this._setScaleX(u.playerMom, Math.min(1, player.momentum));
      this._setText(u.playerMomVal, `${Math.round(player.momentum * 100)}%`);
      this._setClass(u.playerMom, 'stampede-ready', Boolean(ctx?.input?.chargeHeld) && player.momentum >= 0.55);
    }

    const pPills = collectFighterStatusPills(player, false);
    this._setDisplay(u.playerStatus, pPills.length ? 'flex' : 'none');
    this._setHtml(u.playerStatus, renderStatusPillsHtml(pPills), pPills.map((p) => p.label).join('|'));
    this._renderArmor(u.playerArmor, player.armorZones, this._armorPrev.p);

    // 5/6-Slot Progressive-Fill Tactical Ability Dock
    const rivalNear = lockedRival?.isAlive && Math.hypot(lockedRival.x - player.x, lockedRival.z - player.z) <= 25.9;
    const dashMin = rivalNear ? 14 : player.spec.heaveCost;
    const canDash = (player.canAct || canHitDashNow) && player.stamina >= dashMin;
    this._setClass(u.btnDash, 'ready', canDash);
    this._setClass(u.btnDash, 'disabled', !canDash);
    this._setClass(u.btnBrace, 'ready', player.phase === 'brace' || player.riposteTimer > 0);
    this._setClass(u.btnBrace, 'disabled', !player.canAct && player.phase !== 'clinch');

    this._setScaleX(u.fillBreath, resolver.clinchActive ? 1 : Math.min(1, player.boil / 42));
    this._setClass(u.btnBreath, 'ready', (player.boil >= 42 && player.canAct) || resolver.clinchActive);
    this._setClass(u.btnBreath, 'disabled', player.boil < 42 && !resolver.clinchActive);

    this._setClass(u.btnGrapple, 'ready', Boolean(toppledRival) || (player.canAct && player.stamina >= 12));
    this._setClass(u.btnGrapple, 'gold', Boolean(toppledRival));
    this._setText(u.lblGrapple, toppledRival ? 'Finish!' : 'Grapple');

    this._setScaleX(u.fillPower, showOpen ? 1 : pBoilRatio);
    this._setClass(u.btnPower, 'active', showOpen);
    this._setClass(u.btnPower, 'gold', showOpen);
    this._setClass(u.btnPower, 'disabled', !showOpen);
    this._setText(u.lblPower, 'Finisher');

    const herdSevered = Boolean(ctx?.collarSevered);
    const campOn = Boolean(ctx?.campaignActive);
    const herdCd = ctx?.herdShieldCd || 0;
    const myPip = Array.isArray(ctx?.minions) ? ctx.minions.find((/** @type {any} */ m) => m.owner === player && m.isAlive) : null;
    const pipCd = myPip ? myPip._assistCd || 0 : 0;
    const nearFeast = !campOn && Boolean(myPip) && player.hp <= player.spec.maxHp * 0.42 && Math.hypot(myPip.x - player.x, myPip.z - player.z) <= 28;
    const herdReady = herdSevered ? herdCd <= 0.05 : Boolean(myPip && (nearFeast || pipCd <= 0.05));
    this._setDisplay(u.btnHerd, herdSevered || campOn || Boolean(myPip) ? 'inline-flex' : 'none');
    this._setScaleX(
      u.fillHerd,
      herdSevered ? Math.max(0, Math.min(1, 1 - herdCd / 13.0)) : myPip ? Math.max(0, Math.min(1, 1 - pipCd / 6.0)) : 0
    );
    const pipHostage = !herdSevered && campOn && !myPip;
    this._setClass(u.btnHerd, 'ready', herdReady && player.isAlive);
    this._setClass(u.btnHerd, 'gold', ((herdSevered && herdReady) || nearFeast) && player.isAlive);
    this._setClass(u.btnHerd, 'pen-locked', pipHostage);
    this._setClass(u.btnHerd, 'disabled', !herdReady || !player.isAlive);
    this._setText(
      u.lblHerd,
      pipHostage
        ? 'Pen 04'
        : herdSevered
          ? herdCd > 0.1
            ? `${Math.ceil(herdCd)}s`
            : 'Shield'
          : nearFeast
            ? 'Feast!'
            : pipCd > 0.1
              ? `${Math.ceil(pipCd)}s`
              : campOn
                ? 'Pip'
                : 'Assist'
    );

    const showPause = paused && !showFinalModal && !isCine;
    this._setClass(u.pauseOverlay, 'visible', showPause);
    if (showPause) {
      this._setHtml(u.pauseMoveset, renderMovesetGuideHtml(player.spec, isPad), `${player.spec.id}_${isPad ? 1 : 0}`);
    }

    syncPostMatchHud(this, {
      player,
      rivals,
      lockedRival,
      resolver,
      city: ctx?.city,
      brawlConcluded,
      showFinalModal,
      spectating,
      paused,
      fastForward: Boolean(ctx?.fastForward),
      totalBlds,
      destroyedBlds,
      pHpRatio,
    });
  }

  spawnWorldBark(actorOrPos, text, style = 'hero', dur = 2.6) {
    this.world.spawnWorldBark(actorOrPos, text, /** @type {any} */ (style), dur);
  }
  /** @param {number} [n=1] */
  recordDemolitionEvent(n = 1) { this.world.recordDemolitionEvent(n); }

  /** @param {HTMLElement} container @param {KB.ArmorZoneState[]} zones @param {Record<string, boolean>} prevBroken */
  _renderArmor(container, zones, prevBroken) {
    const sig = zones.map((z) => `${z.id}:${z.broken ? 0 : Math.ceil((z.hp / Math.max(1, z.maxHp)) * 20)}`).join('|');
    if (!this._changed(container, 'sig', sig)) return;
    container.innerHTML = renderArmorChipsHtml(zones, prevBroken);
  }
}
