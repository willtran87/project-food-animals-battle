// @ts-check
/**
 * World-Projected Spatial Combat HUD Overlay (`src/ui/hud-world.js`).
 *  - Zero-GC 8-slot pool of floating pixel damage & hit-outcome popups (`CRIT`, `SHATTER!`, `DEFLECT!`, `BLOCK +ms`).
 *  - Third-Party Flank / Off-Target Danger Chevron warning when an untargeted rival winds up an attack toward the player.
 *  - Minimal overhead micro-tags on untargeted rivals in 3-Way Free-For-All.
 *  - Directional screen-edge hit vignette flash & range-aware Lock-On / Ground-Cursor reticle.
 */
import { angleDiff } from '../core/util.js';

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

    /** @type {Array<{ root: HTMLElement, lbl: HTMLElement, fill: HTMLElement }>} */
    this.minionTags = [];
    const host = els.overTags[0]?.root?.parentElement;
    if (host && typeof document !== 'undefined') {
      for (let i = 0; i < 4; i++) {
        const root = document.createElement('div');
        root.className = 'over-tag';
        root.style.cssText = 'display:none;position:absolute;top:0;left:0;width:max-content;opacity:0.88;transform:translate(-50%,-100%);pointer-events:none;';
        const lbl = document.createElement('div');
        lbl.className = 'over-tag-lbl';
        lbl.style.fontSize = '9px';
        const bar = document.createElement('div');
        bar.className = 'over-tag-bar';
        bar.style.width = '54px';
        const fill = document.createElement('div');
        fill.className = 'over-tag-fill';
        bar.appendChild(fill);
        root.append(lbl, bar);
        host.appendChild(root);
        this.minionTags.push({ root, lbl, fill });
      }
      /** @type {HTMLElement[]} */
      this.setpieceTags = [];
      for (let i = 0; i < 2; i++) {
        const tag = document.createElement('div');
        tag.className = 'setpiece-tag';
        tag.style.cssText =
          'display:none;position:absolute;top:0;left:0;width:max-content;padding:3px 8px;background:rgba(10,15,28,0.92);border:1.5px solid #ffd258;border-radius:3px;font-family:Silkscreen,monospace;font-size:9px;font-weight:700;letter-spacing:0.05em;color:#ffd258;box-shadow:0 2px 8px rgba(0,0,0,0.65);text-shadow:0 1px 2px #000;pointer-events:none;white-space:nowrap;';
        host.appendChild(tag);
        this.setpieceTags.push(tag);
      }
    } else {
      /** @type {HTMLElement[]} */
      this.setpieceTags = [];
    }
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
  }

  /**
   * @param {import('../combat/fighter.js').TitanFighter | import('../combat/minions.js').MinionFighter} f
   * @param {boolean} isPlayer
   * @param {number} [popY]
   */
  _checkFighterHit(f, isPlayer, popY) {
    const prev = this._seenHitSeq.get(f);
    if (prev === undefined) {
      this._seenHitSeq.set(f, f.hitSeq || 0);
      return;
    }
    if ((f.hitSeq || 0) === prev) return;
    this._seenHitSeq.set(f, f.hitSeq || 0);

    const info = f.lastHitPopup;
    if (!info || !info.outcome) return;

    // Trigger directional screen-edge impact vignette when player takes a real blow
    if (isPlayer && info.outcome !== 'perfect_brace' && info.outcome !== 'perfect_evade') {
      this._edgeTimer = 0.28;
      const side =
        info.relSigned < -0.55
          ? 'left'
          : info.relSigned > 0.55
            ? 'right'
            : Math.abs(info.relSigned) > 2.15
              ? 'bottom'
              : 'top';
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
    switch (info.outcome) {
      case 'perfect_brace':
        text = 'DEFLECT! +20 BOIL';
        cls = 'dmg-float pop-parry';
        break;
      case 'perfect_evade':
        text = 'EVADE! +20 BOIL';
        cls = 'dmg-float pop-parry';
        break;
      case 'whiff_punish':
        text = `${info.dmg}! PUNISH`;
        cls = 'dmg-float pop-crit';
        break;
      case 'braced':
        text = info.lateMs > 0 ? `BLOCK -${info.mitPct}% (+${info.lateMs}ms)` : `BLOCK -${info.mitPct}%`;
        cls = 'dmg-float pop-block';
        break;
      case 'guard_crush':
        text = `${info.dmg} GUARD CRUSH!`;
        cls = 'dmg-float pop-break';
        break;
      case 'part_break':
        text = `${info.dmg} SHATTER!`;
        cls = 'dmg-float pop-break';
        break;
      case 'ko':
        text = `${info.dmg} FELLED!`;
        cls = 'dmg-float pop-break';
        break;
      case 'topple':
        text = `${info.dmg} TOPPLED!`;
        cls = 'dmg-float pop-crit';
        break;
      case 'soft_spot':
      case 'throat_backfire':
        text = `${info.dmg}! CRIT`;
        cls = 'dmg-float pop-crit';
        break;
      case 'grab_stuffed':
        text = `${info.dmg}! GRAB STUFFED`;
        cls = 'dmg-float pop-crit';
        break;
      case 'interrupted':
        text = `${info.dmg}! COUNTER!`;
        cls = 'dmg-float pop-crit';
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
   *   grappleKey: string,
   *   targetKey: string,
   *   hidden: boolean,
   *   dt: number
   * }} state
   */
  update(state) {
    const { player, rivals, lockedRival, pixel, input, cursorWorld, minions, grappleKey, targetKey, hidden, dt } = state;

    this._checkFighterHit(player, true);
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

    // 2. Range-Aware Ground-Cursor Aim Guide (Default) & Optional Rival Lock-On Reticle
    const anyRivalAlive = rivals.some((r) => r.isAlive);
    const lockedOn = input ? input.lockedOn : false;
    if (player.isAlive && anyRivalAlive) {
      let wx = lockedRival.x;
      let wy = lockedRival.phase === 'toppled' ? 6.5 : 12.0 + (lockedRival.y || 0);
      let wz = lockedRival.z;
      let cursorDist = Math.hypot(lockedRival.x - player.x, lockedRival.z - player.z);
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
        const rivalDist = Math.hypot(lockedRival.x - player.x, lockedRival.z - player.z);
        const rivalWindingUp =
          lockedRival.isAlive &&
          (lockedRival.phase === 'tell' || lockedRival.phase === 'commit') &&
          Boolean(lockedRival.currentMove) &&
          rivalDist <= 30.5 &&
          Math.abs(angleDiff(lockedRival.yaw, Math.atan2(player.x - lockedRival.x, player.z - lockedRival.z))) <= 1.05;
        const isGrabTell = rivalWindingUp && lockedRival.currentMove?.kind === 'clinch_attempt';
        const rivalOpen =
          lockedRival.isAlive &&
          rivalDist <= 28.0 &&
          ((lockedRival.recoilTimer || 0) > 0.1 || (lockedRival.phase === 'recovery' && !lockedRival.moveHitConfirmed));
        this.els.aimReticle.classList.toggle('exec-mode', lockedRival.phase === 'toppled' || rivalWindingUp || rivalOpen);
        this.els.aimReticle.classList.toggle('out-of-range', !lockedOn && cursorDist > 21.5 && !rivalWindingUp);
        const lbl = lockedRival.phase === 'toppled' && rivalDist <= 28.0
          ? `EXEC [${grappleKey}]`
          : isGrabTell
            ? 'GRAB! SIDESTEP [SPACE]'
            : rivalWindingUp && lockedRival.phase === 'commit'
              ? 'LOCKED — PARRY [SHIFT] / DODGE!'
              : rivalWindingUp
                ? 'WINDUP — STEP / COUNTER!'
                : rivalOpen
                  ? 'OPEN — PUNISH!'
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

    for (let i = 0; i < this.els.overTags.length; i++) {
      const tagUi = this.els.overTags[i];
      const rv = rivals[i];
      const hideAsLockedTarget = player.isAlive && rv === lockedRival && lockedOn;
      if (!rv || !rv.isAlive || hideAsLockedTarget) {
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
          tagUi.root.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
          tagUi.root.style.opacity = clampedOffscreen ? '0.82' : '1';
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
          tagUi.root.classList.toggle('toppled', rv.phase === 'toppled' || rvCommit || rvGrab || rvTell);
          const shortName = rv.spec.name.split(' ')[0].toUpperCase();
          const txt = !player.isAlive
            ? rv.phase === 'toppled'
              ? `${shortName} TOPPLED`
              : shortName
            : rv.phase === 'toppled'
              ? `EXEC [${grappleKey}]!`
              : rvGrab
                ? `${shortName} // GRAB! SIDESTEP`
                : rvCommit
                  ? `${shortName} // PARRY / DODGE!`
                  : rvTell
                    ? `${shortName} // WINDUP!`
                    : rvWhiff
                      ? `${shortName} // OPEN! PUNISH!`
                      : lockedOn
                        ? `[${targetKey}] ${shortName}`
                        : shortName;
          if (tagUi.lbl.textContent !== txt) tagUi.lbl.textContent = txt;
          tagUi.fill.style.transform = `scaleX(${Math.max(0, rv.hp / rv.spec.maxHp).toFixed(3)})`;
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
            if (rv !== lockedRival || isOffscreen) {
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
        const label = isAlly ? `★ ${m.spec.name.toUpperCase()}` : m.spec.name.toUpperCase();
        if (mTag.lbl.textContent !== label) mTag.lbl.textContent = label;
        const col = isAlly ? '#8effb2' : '#ffd58a';
        if (mTag.lbl.style.color !== col) mTag.lbl.style.color = col;
        mTag.fill.style.background = isAlly ? '#4ce884' : '#ff8c52';
        mTag.fill.style.transform = `scaleX(${Math.max(0, m.hp / m.spec.maxHp).toFixed(3)})`;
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
  }
}
