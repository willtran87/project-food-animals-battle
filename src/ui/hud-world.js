// @ts-check
/**
 * World-Projected Spatial Combat HUD Overlay (`src/ui/hud-world.js`).
 *  - Zero-GC 8-slot pool of floating pixel damage & hit-outcome popups (`CRIT`, `SHATTER!`, `DEFLECT!`, `BLOCK +ms`).
 *  - Third-Party Flank / Off-Target Danger Chevron warning when an untargeted rival winds up an attack toward the player.
 *  - Minimal overhead micro-tags on untargeted rivals in 3-Way Free-For-All.
 *  - Directional screen-edge hit vignette flash & range-aware Lock-On / Ground-Cursor reticle.
 */
import { angleDiff } from '../core/util.js';
import { createWorldTelemetryNodes, updateBeaconsAndBarks } from './hud-world-telemetry.js';

export const FLOAT_POOL_SIZE = 8;

export class HudWorldOverlay {
  /**
   * @param {{
   *   floats: HTMLElement[],
   *   flankEl: HTMLElement,
   *   flankArrow: HTMLElement,
   *   flankText: HTMLElement,
   *   overTags: Array<{ root: HTMLElement, lbl: HTMLElement, fill: HTMLElement }>,
   *   aimReticle: HTMLElement,
   *   aimReticleLbl: HTMLElement,
   *   edgeFlash: HTMLElement
   * }} els
   */
  constructor(els) {
    this.els = els;
    /** @type {Array<{ active: boolean, wx: number, wy: number, wz: number, jx: number, age: number, dur: number, el: HTMLElement }>} */
    this.pool = els.floats.map((el) => ({
      active: false,
      wx: 0,
      wy: 0,
      wz: 0,
      jx: 0,
      age: 0,
      dur: 0.95,
      el,
    }));
    this._nextSlot = 0;
    /** @type {WeakMap<object, number>} */
    this._seenHitSeq = new WeakMap();
    this._pt = { x: 0, y: 0 };
    this._pScreen = { x: 640, y: 360 };
    this._edgeTimer = 0;

    const host = els.overTags[0]?.root?.parentElement;
    const nodes = createWorldTelemetryNodes(host);
    this.minionTags = nodes.minionTags;
    this.setpieceTags = nodes.setpieceTags;
    this.objBeacons = nodes.objBeacons;
    this.structPopups = nodes.structPopups;
    this._nextStructPop = 0;
    this.demoChainPill = nodes.demoChainPill;
    this._demoChain = 0;
    this._demoChainT = 0;
    this.barks = nodes.barks;
    this._nextBark = 0;
    this.heldPropTag = nodes.heldPropTag;
  }

  reset() {
    for (const p of this.pool) {
      p.active = false;
      p.el.style.display = 'none';
    }
    this._edgeTimer = 0;
    this.els.edgeFlash.style.opacity = '0';
    this.els.flankEl.style.display = 'none';
    for (const t of this.els.overTags) t.root.style.display = 'none';
    for (const t of this.minionTags) t.root.style.display = 'none';
    for (const t of this.setpieceTags) t.style.display = 'none';
    for (const t of this.objBeacons) t.root.style.display = 'none';
    for (const s of this.structPopups) {
      s.active = false;
      s.el.style.display = 'none';
    }
    this._demoChain = 0;
    this._demoChainT = 0;
    if (this.demoChainPill) this.demoChainPill.style.display = 'none';
    if (this.heldPropTag) this.heldPropTag.style.display = 'none';
    for (const b of this.barks) {
      b.active = false;
      b.el.style.display = 'none';
    }
  }

  /**
   * Spawn a floating world-projected structural breach / objective demolition callout popup!
   * @param {number} wx @param {number} wy @param {number} wz @param {string} text @param {string | number} [color='#ffe68a']
   */
  spawnStructPopup(wx, wy, wz, text, color = '#ffe68a') {
    if (!this.structPopups.length) return;
    const slot = this.structPopups[this._nextStructPop % this.structPopups.length];
    this._nextStructPop++;
    slot.active = true;
    slot.wx = wx;
    slot.wy = wy;
    slot.wz = wz;
    slot.age = 0;
    slot.dur = 1.05;
    const cssCol = typeof color === 'number' ? `#${color.toString(16).padStart(6, '0')}` : color;
    slot.el.textContent = text;
    slot.el.style.color = cssCol;
    slot.el.style.borderColor = cssCol;
    slot.el.style.display = 'block';
  }

  /** @param {number} [n=1] */
  recordDemolitionEvent(n = 1) {
    this._demoChain += n;
    this._demoChainT = 3.2;
    if (!this.demoChainPill) return;
    if (this._demoChain >= 2) {
      this.demoChainPill.textContent = `${this._demoChain}x DEMOLITION CHAIN!`;
      this.demoChainPill.style.display = 'block';
    }
  }

  /**
   * Spawn a floating 3D world-space comic speech/emotion bubble pinned above an actor or world point!
   * @param {any} actorOrPos
   * @param {string} text
   * @param {'ally'|'alert'|'hero'|'free'} [style='hero']
   * @param {number} [dur=2.6]
   */
  spawnWorldBark(actorOrPos, text, style = 'hero', dur = 2.6) {
    if (!this.barks.length || !actorOrPos) return;
    const slot = this.barks[this._nextBark % this.barks.length];
    this._nextBark++;
    slot.active = true;
    slot.actor = typeof actorOrPos.spec === 'object' ? actorOrPos : null;
    slot.wx = actorOrPos.x || 0;
    slot.wy = slot.actor ? (slot.actor.spec?.parentTitanId ? 11.8 : 19.2) : (actorOrPos.y || 14.0);
    slot.wz = actorOrPos.z || 0;
    slot.age = 0;
    slot.dur = dur;
    slot.el.className = `world-bark bark-${style}`;
    slot.el.textContent = text;
    slot.el.style.display = 'block';
  }

  /**
   * @param {import('../combat/fighter.js').TitanFighter | import('../combat/minions.js').MinionFighter} f
   * @param {boolean} isPlayer
   * @param {number} [popY]
   * @param {any} [pixel=null]
   * @param {any} [player=null]
   */
  _checkFighterHit(f, isPlayer, popY, pixel = null, player = null) {
    const prev = this._seenHitSeq.get(f);
    if (prev === undefined) {
      this._seenHitSeq.set(f, f.hitSeq || 0);
      return;
    }
    if ((f.hitSeq || 0) === prev) return;
    this._seenHitSeq.set(f, f.hitSeq || 0);

    const info = /** @type {any} */ (f.lastHitPopup);
    if (!info || !info.outcome) return;

    // Trigger directional screen-edge impact vignette in screen space when player takes a real blow
    if (isPlayer && info.outcome !== 'perfect_brace' && info.outcome !== 'perfect_evade') {
      this._edgeTimer = 0.28;
      let side =
        info.relSigned < -0.55
          ? 'left'
          : info.relSigned > 0.55
            ? 'right'
            : Math.abs(info.relSigned) > 2.15
              ? 'bottom'
              : 'top';
      if (pixel && player && Number.isFinite(info.atkX) && Number.isFinite(info.atkZ)) {
        pixel.worldToScreen(player.x, 10, player.z, this._pScreen);
        pixel.worldToScreen(info.atkX, 10, info.atkZ, this._pt);
        const vx = this._pt.x - this._pScreen.x;
        const vy = this._pt.y - this._pScreen.y;
        if (Math.hypot(vx, vy) > 4) {
          side = Math.abs(vx) >= Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'top' : 'bottom';
        }
      }
      this.els.edgeFlash.dataset.side = side;
      this.els.edgeFlash.style.opacity = info.outcome === 'braced' ? '0.45' : '0.88';
    }

    const slot = this.pool[this._nextSlot];
    this._nextSlot = (this._nextSlot + 1) % this.pool.length;

    slot.active = true;
    slot.age = 0;
    slot.dur = info.outcome === 'part_break' || info.outcome === 'perfect_brace' || info.outcome === 'ko' ? 1.18 : 0.92;
    slot.wx = f.x;
    slot.wy = (popY ?? (f.phase === 'toppled' ? 8.2 : 14.4)) + (f.y || 0);
    slot.wz = f.z;
    slot.jx = ((this._nextSlot % 3) - 1) * 18;

    let text = `${info.dmg}`;
    let cls = 'dmg-float pop-hit';
    const isLiberated = !isPlayer && Boolean(/** @type {any} */ (f)._campaignLiberateKo);
    switch (info.outcome) {
      case 'perfect_brace':
        text = 'CLANG!! DEFLECT';
        cls = 'dmg-float pop-parry pop-comic';
        break;
      case 'perfect_evade':
        text = 'WHOOSH!! EVADE';
        cls = 'dmg-float pop-parry pop-comic';
        break;
      case 'siphon':
        text = `+${info.dmg} SIPHON`;
        cls = 'dmg-float pop-parry';
        break;
      case 'whiff_punish':
        text = `BAM!! ${info.dmg} PUNISH`;
        cls = 'dmg-float pop-crit pop-comic';
        break;
      case 'braced':
        text = info.lateMs > 0 ? `BLOCK -${info.mitPct}% (+${info.lateMs}ms)` : `BLOCK -${info.mitPct}%`;
        cls = 'dmg-float pop-block';
        break;
      case 'guard_crush':
        text = `CRACK!! ${info.dmg} CRUSH`;
        cls = 'dmg-float pop-break pop-comic';
        break;
      case 'part_break':
        text = `KRA-SHATTER!! ${info.dmg}`;
        cls = 'dmg-float pop-break pop-comic';
        break;
      case 'ko':
        text = isLiberated ? 'MUZZLE SHATTERED!!' : `K.O.!! ${info.dmg}`;
        cls = isLiberated ? 'dmg-float pop-liberate pop-comic' : 'dmg-float pop-break pop-comic';
        break;
      case 'topple':
        text = `THOOM!! ${info.dmg} TOPPLED`;
        cls = 'dmg-float pop-crit pop-comic';
        break;
      case 'soft_spot':
      case 'throat_backfire':
        text = `${info.dmg}! CRIT`;
        cls = 'dmg-float pop-crit';
        break;
      case 'grab_stuffed':
        text = `${info.dmg}! STUFFED`;
        cls = 'dmg-float pop-crit';
        break;
      case 'interrupted':
        text = `BAM!! ${info.dmg} COUNTER`;
        cls = 'dmg-float pop-crit pop-comic';
        break;
      case 'armored':
        text = `${info.dmg} (-${info.mitPct}%)`;
        cls = 'dmg-float pop-armor';
        break;
      default:
        text = `${info.dmg}`;
        cls = isPlayer ? 'dmg-float pop-self' : 'dmg-float pop-hit';
        break;
    }

    slot.el.className = cls;
    slot.el.textContent = text;
    slot.el.style.display = 'block';
  }

  /**
   * @param {{
   *   player: import('../combat/fighter.js').TitanFighter,
   *   rivals: import('../combat/fighter.js').TitanFighter[],
   *   lockedRival: import('../combat/fighter.js').TitanFighter,
   *   pixel?: import('../core/pixel.js').PixelRenderer,
   *   input?: import('../core/input.js').InputManager,
   *   cursorWorld?: { x: number, y: number, z: number },
   *   minions?: import('../combat/minions.js').MinionFighter[],
   *   campaignActive?: boolean,
   *   campaignBeacons?: Array<{ wx: number, wy: number, wz: number, label: string, color: string, hpFrac?: number }>,
   *   allowSoloCombat?: boolean,
   *   grappleKey: string,
   *   targetKey: string,
   *   hidden: boolean,
   *   dt: number
   * }} state
   */
  update(state) {
    const {
      player,
      rivals,
      lockedRival,
      pixel,
      input,
      cursorWorld,
      minions,
      campaignActive,
      campaignBeacons,
      allowSoloCombat,
      grappleKey,
      targetKey,
      hidden,
      dt,
    } = state;

    this._checkFighterHit(player, true, undefined, pixel, player);
    for (let i = 0; i < rivals.length; i++) {
      if (rivals[i]) this._checkFighterHit(rivals[i], false);
    }
    if (minions) {
      for (let i = 0; i < minions.length; i++) {
        if (minions[i]) this._checkFighterHit(minions[i], false, 7.6);
      }
    }

    if (this._edgeTimer > 0) {
      this._edgeTimer = Math.max(0, this._edgeTimer - dt);
      if (this._edgeTimer <= 0) this.els.edgeFlash.style.opacity = '0';
    }

    if (!pixel || hidden) {
      this.els.aimReticle.style.display = 'none';
      this.els.flankEl.style.display = 'none';
      for (const t of this.els.overTags) t.root.style.display = 'none';
      for (const t of this.minionTags) t.root.style.display = 'none';
      for (const t of this.setpieceTags) t.style.display = 'none';
      for (const t of this.objBeacons) t.root.style.display = 'none';
      for (const s of this.structPopups) if (s.active) s.el.style.display = 'none';
      if (this.demoChainPill) this.demoChainPill.style.display = 'none';
      if (this.heldPropTag) this.heldPropTag.style.display = 'none';
      for (const b of this.barks) if (b.active) b.el.style.display = 'none';
      for (const p of this.pool) if (p.active) p.el.style.display = 'none';
      return;
    }

    // 1. Step & project floating damage/outcome popups
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.dur) {
        p.active = false;
        p.el.style.display = 'none';
        continue;
      }
      const vis = pixel.worldToScreen(p.wx, p.wy + p.age * 4.5, p.wz, this._pt);
      if (!vis) {
        p.el.style.display = 'none';
        continue;
      }
      p.el.style.display = 'block';
      const prog = p.age / p.dur;
      const op = prog > 0.65 ? ((1 - prog) / 0.35).toFixed(2) : '1';
      p.el.style.opacity = op;
      p.el.style.transform = `translate3d(${Math.round(this._pt.x + p.jx)}px, ${Math.round(this._pt.y - p.age * 24)}px, 0)`;
    }
    if (this._demoChainT > 0) {
      this._demoChainT = Math.max(0, this._demoChainT - dt);
      if (this._demoChainT <= 0) {
        this._demoChain = 0;
        if (this.demoChainPill) this.demoChainPill.style.display = 'none';
      }
    }
    for (let i = 0; i < this.structPopups.length; i++) {
      const s = this.structPopups[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.dur) {
        s.active = false;
        s.el.style.display = 'none';
        continue;
      }
      if (!pixel.worldToScreen(s.wx, s.wy + s.age * 5.2, s.wz, this._pt)) {
        s.el.style.display = 'none';
        continue;
      }
      s.el.style.display = 'block';
      const pr = s.age / s.dur;
      s.el.style.opacity = pr > 0.65 ? ((1 - pr) / 0.35).toFixed(2) : '1';
      s.el.style.transform = `translate3d(${Math.round(this._pt.x)}px, ${Math.round(this._pt.y - s.age * 22)}px, 0) translate(-50%, -100%)`;
    }

    // 2. Range-Aware Ground-Cursor Aim Guide (Default) & Optional Rival Lock-On Reticle
    const anyRivalAlive = rivals.some((r) => r.isAlive);
    const soloMode = Boolean(allowSoloCombat);
    const lockedOn = input && anyRivalAlive ? input.lockedOn : false;
    if (player.isAlive && (anyRivalAlive || soloMode)) {
      let wx = lockedRival ? lockedRival.x : player.x + Math.sin(player.yaw) * 18.0;
      let wy = lockedRival ? (lockedRival.phase === 'toppled' ? 6.5 : 12.0 + (lockedRival.y || 0)) : 0.6;
      let wz = lockedRival ? lockedRival.z : player.z + Math.cos(player.yaw) * 18.0;
      let cursorDist = lockedRival ? Math.hypot(lockedRival.x - player.x, lockedRival.z - player.z) : 18.0;
      if (!lockedOn) {
        if (input?.hasMouse && cursorWorld) {
          wx = cursorWorld.x;
          wy = 0.6;
          wz = cursorWorld.z;
        } else {
          wx = player.x + Math.sin(player.yaw) * 18.0;
          wy = 0.6;
          wz = player.z + Math.cos(player.yaw) * 18.0;
        }
        cursorDist = Math.hypot(wx - player.x, wz - player.z);
      }
      const onScreen = pixel.worldToScreen(wx, wy, wz, this._pt);
      this.els.aimReticle.style.display = onScreen ? 'block' : 'none';
      if (onScreen) {
        this.els.aimReticle.style.transform = `translate3d(${Math.round(this._pt.x)}px, ${Math.round(this._pt.y)}px, 0)`;
        this.els.aimReticle.classList.toggle('cursor-mode', !lockedOn);
        /** @type {import('../combat/fighter.js').TitanFighter | null} */
        let statusRival = lockedRival && lockedRival.isAlive ? lockedRival : null;
        let bestStatusScore = Infinity;
        for (const rv of rivals) {
          if (!rv?.isAlive) continue;
          const d = Math.hypot(rv.x - player.x, rv.z - player.z);
          const wind = (rv.phase === 'tell' || rv.phase === 'commit') && rv.currentMove && d <= 30.5 &&
            Math.abs(angleDiff(rv.yaw, Math.atan2(player.x - rv.x, player.z - rv.z))) <= 1.05;
          const score = d - (wind ? 42 : 0) - (rv === lockedRival ? 6 : 0);
          if (score < bestStatusScore) { bestStatusScore = score; statusRival = rv; }
        }
        const hasRival = Boolean(statusRival && statusRival.isAlive);
        const rivalDist = hasRival && statusRival ? Math.hypot(statusRival.x - player.x, statusRival.z - player.z) : 999;
        const rivalWindingUp =
          hasRival && statusRival &&
          (statusRival.phase === 'tell' || statusRival.phase === 'commit') &&
          Boolean(statusRival.currentMove) &&
          rivalDist <= 30.5 &&
          Math.abs(angleDiff(statusRival.yaw, Math.atan2(player.x - statusRival.x, player.z - statusRival.z))) <= 1.05;
        const isGrabTell = rivalWindingUp && statusRival?.currentMove?.kind === 'clinch_attempt';
        const rivalOpen =
          hasRival && statusRival &&
          rivalDist <= 28.0 &&
          ((statusRival.recoilTimer || 0) > 0.1 || (statusRival.phase === 'recovery' && !statusRival.moveHitConfirmed));
        this.els.aimReticle.classList.toggle('exec-mode', (hasRival && statusRival?.phase === 'toppled') || Boolean(rivalWindingUp) || Boolean(rivalOpen));
        this.els.aimReticle.classList.toggle('out-of-range', !lockedOn && cursorDist > 21.5 && !rivalWindingUp);
        const heldKind = /** @type {any} */ (player).heldPropKind || '';
        let soloMinDist = 999;
        if (!hasRival && soloMode && minions?.length) {
          for (const m of minions) {
            if (m.isAlive && m.owner !== player && /** @type {any} */ (m).campaignTeam !== 'ally') {
              const md = Math.hypot(m.x - player.x, m.z - player.z);
              if (md < soloMinDist) soloMinDist = md;
            }
          }
        }
        const lbl = hasRival && statusRival?.phase === 'toppled' && rivalDist <= 34.5
          ? `EXEC [${grappleKey}]`
          : isGrabTell
            ? 'GRAB! SIDESTEP [SPACE]'
            : rivalWindingUp && statusRival?.phase === 'commit'
              ? 'LOCKED — PARRY [SHIFT] / DODGE!'
              : heldKind
                ? `HURL [${grappleKey} / RMB]`
                : rivalWindingUp
                  ? 'WINDUP — STEP / COUNTER!'
                  : rivalOpen
                    ? 'OPEN — PUNISH!'
                    : !hasRival && soloMinDist < 42
                      ? `BROOD ${Math.round(soloMinDist)}m`
                      : !lockedOn
                        ? cursorDist <= 21.5
                          ? `AIM ${Math.round(cursorDist)}m`
                          : `RANGED ${Math.round(cursorDist)}m`
                        : 'LOCK';
        if (this.els.aimReticleLbl.textContent !== lbl) this.els.aimReticleLbl.textContent = lbl;
      }
    } else {
      this.els.aimReticle.style.display = 'none';
    }

    // 3. Minimal Overhead Micro-Tags on Untargeted Rivals + Third-Party Flank Threat Detection
    pixel.worldToScreen(player.x, 10.5 + (player.y || 0), player.z, this._pScreen);
    /** @type {import('../combat/fighter.js').TitanFighter | null} */
    let flanker = null;
    let flankScrX = 0;
    let flankScrY = 0;
    let bestFlankUrgency = -Infinity;

    for (let i = 0; i < this.els.overTags.length; i++) {
      const tagUi = this.els.overTags[i];
      const rv = rivals[i];
      if (!rv || !rv.isAlive) {
        tagUi.root.style.display = 'none';
      } else {
        const rvDist = Math.hypot(player.x - rv.x, player.z - rv.z);
        const rvAimed =
          player.isAlive &&
          Boolean(rv.currentMove) &&
          rvDist <= 28.5 &&
          Math.abs(angleDiff(rv.yaw, Math.atan2(player.x - rv.x, player.z - rv.z))) <= 1.05;
        const rvCommit = rvAimed && rv.phase === 'commit';
        const rvTell = rvAimed && rv.phase === 'tell';
        const rvGrab = rvAimed && (rv.phase === 'tell' || rv.phase === 'commit') && rv.currentMove?.kind === 'clinch_attempt';
        const rvWhiff =
          player.isAlive &&
          rvDist <= 26.5 &&
          ((rv.recoilTimer || 0) > 0.1 || (rv.phase === 'recovery' && !rv.moveHitConfirmed));
        const hasHoldTag = /** @type {any} */ (rv)._campaignHoldOff !== undefined && rivals.filter((r) => r?.isAlive).length >= 2;
        const hideAsLockedTarget =
          player.isAlive && rv === lockedRival && lockedOn && !rvGrab && !rvCommit && !rvTell && !hasHoldTag;
        if (hideAsLockedTarget) {
          tagUi.root.style.display = 'none';
        } else {
          const vis = pixel.worldToScreen(rv.x, (rv.phase === 'toppled' ? 11.5 : 19.2) + (rv.y || 0), rv.z, this._pt);
          const W = pixel.W || 1280;
          const H = pixel.H || 720;
          const clampedOffscreen = !vis || this._pt.x < 46 || this._pt.x > W - 46 || this._pt.y < 46 || this._pt.y > H - 46;
          tagUi.root.style.display = 'block';
          if (vis || clampedOffscreen) {
            const sx = clampedOffscreen ? Math.max(68, Math.min(W - 68, Math.round(this._pt.x))) : Math.round(this._pt.x);
            const sy = clampedOffscreen ? Math.max(64, Math.min(H - 64, Math.round(this._pt.y))) : Math.round(this._pt.y);
            tagUi.root.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
            tagUi.root.style.opacity = clampedOffscreen ? '0.86' : '1';
            tagUi.root.classList.toggle('toppled', rv.phase === 'toppled');
            tagUi.root.classList.toggle('warn-grab', Boolean(rvGrab));
            tagUi.root.classList.toggle('warn-parry', Boolean((rvCommit || rvTell) && !rvGrab && rv.phase !== 'toppled'));
            tagUi.root.classList.toggle('warn-open', Boolean(rvWhiff && !rvGrab && !rvCommit && !rvTell && rv.phase !== 'toppled'));
            const shortName = rv.spec.name.split(' ')[0].toUpperCase();
            const tagRole = hasHoldTag ? (/** @type {any} */ (rv)._campaignHoldOff ? ' · FLANK' : ' · LEAD') : '';
            const dirArr = !clampedOffscreen ? '' : Math.abs(this._pt.x - W * 0.5) >= Math.abs(this._pt.y - H * 0.5)
              ? (this._pt.x < W * 0.5 ? '◄ ' : '► ')
              : (this._pt.y < H * 0.5 ? '▲ ' : '▼ ');
            const distTag = clampedOffscreen ? ` ${Math.round(rvDist)}m` : '';
            const txt = !player.isAlive
              ? rv.phase === 'toppled'
                ? `${shortName} TOPPLED`
                : shortName
              : rv.phase === 'toppled'
                ? `${dirArr}EXEC [${grappleKey}]!`
                : rvGrab
                  ? `${dirArr}${shortName} // GRAB! SIDESTEP`
                  : rvCommit
                    ? `${dirArr}${shortName} // PARRY / DODGE!`
                    : rvTell
                      ? `${dirArr}${shortName} // WINDUP!`
                      : rvWhiff
                        ? `${dirArr}${shortName} // OPEN! PUNISH!`
                        : lockedOn && rv !== lockedRival
                          ? `${dirArr}[${targetKey}] ${shortName}${tagRole}${distTag}`
                          : `${dirArr}${shortName}${tagRole}${distTag}`;
            if (tagUi.lbl.textContent !== txt) tagUi.lbl.textContent = txt;
            const rvMax = /** @type {any} */ (rv)._campaignMaxHp || rv.spec.maxHp;
            tagUi.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, rv.hp / rvMax)).toFixed(3)})`;
          }
        }
      }

      // Check ANY rival (including off-camera locked target!) actively winding up an attack aimed at the player (#13)!
      if (rv && rv.isAlive && player.isAlive && rv.currentMove) {
        if (rv.phase === 'tell' || rv.phase === 'commit' || (rv.phase === 'active' && (rv.currentMove.kind === 'breath' || rv.currentMove.leapHeight))) {
          const dx = player.x - rv.x;
          const dz = player.z - rv.z;
          const dist = Math.hypot(dx, dz);
          const threatReach =
            (rv.currentMove.range || 18) * 1.35 +
            (rv.currentMove.kind === 'breath' || rv.currentMove.projectile ? 34 : 16);
          const aimErr = Math.abs(angleDiff(rv.yaw, Math.atan2(dx, dz)));
          if (dist <= threatReach && aimErr <= 1.08) {
            const onScr = pixel.worldToScreen(rv.x, 12.0, rv.z, this._pt);
            const W = pixel.W || 1280;
            const H = pixel.H || 720;
            const isOffscreen = !onScr || this._pt.x < 50 || this._pt.x > W - 50 || this._pt.y < 50 || this._pt.y > H - 50;
            const urg = (rv.phase === 'commit' ? 200 : rv.phase === 'tell' ? 100 : 150) - dist;
            if ((rv !== lockedRival || isOffscreen) && urg > bestFlankUrgency) {
              bestFlankUrgency = urg;
              flanker = rv;
              flankScrX = this._pt.x;
              flankScrY = this._pt.y;
            }
          }
        }
      }
    }

    if (flanker) {
      const W = pixel.W || 1280;
      const H = pixel.H || 720;
      const isOff = flankScrX < 60 || flankScrX > W - 60 || flankScrY < 60 || flankScrY > H - 60;
      const vx = flankScrX - this._pScreen.x;
      const vy = flankScrY - this._pScreen.y;
      const ang = Math.atan2(vy, vx);
      let wx = Math.round(this._pScreen.x + Math.cos(ang) * 76);
      let wy = Math.round(this._pScreen.y + Math.sin(ang) * 76);
      if (isOff) {
        wx = Math.max(92, Math.min(W - 140, Math.round(flankScrX)));
        wy = Math.max(74, Math.min(H - 86, Math.round(flankScrY)));
      }
      const mvKind = flanker.currentMove?.kind || 'heavy';
      const warnColor = mvKind === 'clinch_attempt' ? '#ff5c5c' : mvKind === 'breath' ? '#7ef6ff' : '#ffd24c';
      const tagKind = mvKind === 'clinch_attempt' ? 'GRAB!' : mvKind === 'breath' ? 'BEAM!' : mvKind === 'charge_heavy' ? 'LEAP!' : 'STRIKE!';
      this.els.flankEl.style.display = 'flex';
      this.els.flankEl.style.borderColor = warnColor;
      this.els.flankEl.style.color = warnColor;
      this.els.flankEl.style.transform = `translate3d(${wx}px, ${wy}px, 0)`;
      this.els.flankArrow.style.transform = `rotate(${Math.round((ang * 180) / Math.PI)}deg)`;
      const fTxt = `${tagKind} ${flanker.spec.name.split(' ')[0].toUpperCase()}`;
      this.els.flankText.textContent !== fTxt && (this.els.flankText.textContent = fTxt);
    } else {
      this.els.flankEl.style.display = 'none';
    }

    // 4. Overhead Micro-Tags on Half-Size Lesser-Form Minions (Ally vs. Rival Lesser Forms)
    for (let i = 0; i < this.minionTags.length; i++) {
      const mTag = this.minionTags[i];
      const m = minions ? minions[i] : null;
      if (!m || !m.isAlive) {
        mTag.root.style.display = 'none';
        continue;
      }
      const vis = pixel.worldToScreen(m.x, 10.6 + (m.y || 0), m.z, this._pt);
      mTag.root.style.display = vis ? 'block' : 'none';
      if (vis) {
        const isAlly = m.owner === player;
        mTag.root.style.transform = `translate3d(${Math.round(this._pt.x)}px, ${Math.round(this._pt.y)}px, 0) translate(-50%, -100%)`;
        const isPip = isAlly && Boolean(campaignActive) && m.spec.id === 'butterback';
        const isAlpha = !isAlly && Boolean(/** @type {any} */ (m)._isEliteAlpha);
        const dispName = isPip ? 'PIP (07)' : isAlpha ? 'ELITE MINT-SPROUT ALPHA' : m.spec.name.toUpperCase();
        const label = isAlly || isAlpha ? `★ ${dispName}` : dispName;
        if (mTag.lbl.textContent !== label) mTag.lbl.textContent = label;
        const col = isAlly ? '#8effb2' : isAlpha ? '#6effa4' : '#ffd58a';
        if (mTag.lbl.style.color !== col) mTag.lbl.style.color = col;
        mTag.fill.style.background = isAlly ? '#4ce884' : isAlpha ? '#58ff9c' : '#ff8c52';
        const mMax = /** @type {any} */ (m)._maxHp || m.spec.maxHp;
        mTag.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, m.hp / mMax)).toFixed(3)})`;
      }
    }

    // 4b. Diegetic Held Architectural Weapon Tag & `[F] RIP PROP` Pre-Pickup Prompt
    if (this.heldPropTag) {
      const heldLabel = player.isAlive ? /** @type {any} */ (player).heldPropLabel || '' : '';
      if (heldLabel && pixel.worldToScreen(player.x, 17.8 + (player.y || 0), player.z, this._pt)) {
        this.heldPropTag.style.display = 'block';
        this.heldPropTag.style.transform = `translate3d(${Math.round(this._pt.x)}px, ${Math.round(this._pt.y)}px, 0) translate(-50%, -100%)`;
        const hTxt = `[${grappleKey} / RMB] HURL ${heldLabel}`;
        if (this.heldPropTag.textContent !== hTxt) this.heldPropTag.textContent = hTxt;
      } else {
        const cityRef = /** @type {any} */ (player)._cityRef;
        let grabBld = null;
        if (player.isAlive && !heldLabel && cityRef?.buildings) {
          for (const bld of cityRef.buildings) {
            if (!bld.destroyed && bld.tier <= 2 && Math.hypot(bld.x - player.x, bld.z - player.z) <= 13.5) {
              grabBld = bld;
              break;
            }
          }
        }
        if (grabBld && pixel.worldToScreen(grabBld.x, 8.5, grabBld.z, this._pt)) {
          this.heldPropTag.style.display = 'block';
          this.heldPropTag.style.transform = `translate3d(${Math.round(this._pt.x)}px, ${Math.round(this._pt.y)}px, 0) translate(-50%, -100%)`;
          const rTxt = `[${grappleKey}] RIP PROP`;
          if (this.heldPropTag.textContent !== rTxt) this.heldPropTag.textContent = rTxt;
        } else {
          this.heldPropTag.style.display = 'none';
        }
      }
    }

    // 5. Diegetic Interactive Arena Setpiece Prompts (`[F / HIT] WHIP 40T CRANE`, `[F / HIT] SHAKE NECTAR TREE`, etc.)
    const arenaEnv = /** @type {any} */ (player)?._cityRef?.arenaEnv;
    const prompts = arenaEnv && player.isAlive ? arenaEnv.getInteractivePrompts(player) : null;
    for (let i = 0; i < this.setpieceTags.length; i++) {
      const el = this.setpieceTags[i];
      const pr = prompts ? prompts[i] : null;
      if (!pr) {
        el.style.display = 'none';
        continue;
      }
      const vis = pixel.worldToScreen(pr.wx, pr.wy, pr.wz, this._pt);
      el.style.display = vis ? 'block' : 'none';
      if (vis) {
        el.style.transform = `translate3d(${Math.round(this._pt.x)}px, ${Math.round(this._pt.y)}px, 0) translate(-50%, -50%)`;
        if (el.textContent !== pr.label) el.textContent = pr.label;
        if (el.style.color !== pr.color) {
          el.style.color = pr.color;
          el.style.borderColor = pr.color;
        }
      }
    }

    // 6-7. Campaign World-Space Objective Beacons & 3D World-Space Comic Story Speech Bubbles
    updateBeaconsAndBarks(this, pixel, player, campaignBeacons, dt);
  }
}
