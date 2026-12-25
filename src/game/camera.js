// @ts-check
/**
 * Orthographic Isometric Multi-Titan Brawl & Cinematic Camera (`src/game/camera.js`).
 *  - True isometric 3/4 overhead framing (`30°` elevation, `45°` diamond azimuth, rotatable in `90°` steps via `[Z]`/`[X]`).
 *  - Dynamically frames all living Titans in a 3-Way Free-For-All (`34..98` world units), automatically tightening
 *    into close-quarters framing as monsters cluster or when the brawl narrows down to the final 2 survivors!
 *  - Seamless orthographic zoom-punch & orbital sweep choreography during frozen-time Power Moves.
 */
import * as THREE from 'three';
import { rumble as controller } from '../core/rumble.js';
import { TUNE } from '../core/tune.js';
import { angleDiff, clamp, damp, lerp, wrapAngle } from '../core/util.js';

const DEG2RAD = Math.PI / 180;
const _viewDir = new THREE.Vector3();
const _cutDelta = new THREE.Vector3();

/** How far each winner's highest point rises above a gaze height of 11.4 in its victory pose, seen from the result camera. */
const WINNER_CROWN = /** @type {Record<string, number>} */ ({
  sandwich_tortoise: 27.4,
  yogurt_yeti: 28.8,
  boba_basilisk: 32.3,
  melon_mint_mantis: 29.7,
});

/**
 * Frame the winner between the result banner and the standings: crown just under the banner, shins behind the standings.
 * @param {string | undefined} id
 */
export function frameWinner(id) {
  const crown = WINNER_CROWN[id || ''] ?? 30;
  const viewHeight = (crown + 8) / 0.56;
  return { viewHeight, lookY: 11.4 + (crown - viewHeight * 0.32) / 0.9 };
}

export class IsometricKaijuCamera {
  /**
   * @param {import('../core/pixel.js').PixelRenderer} pixel
   */
  constructor(pixel) {
    this.pixel = pixel;
    this.camera = pixel.camera;

    this.baseYaw = Math.PI * 0.25;
    this.targetYaw = this.baseYaw;
    this.yaw = this.baseYaw;
    this.elev = (TUNE.isoElevDeg || 30) * DEG2RAD;

    this.look = new THREE.Vector3(0, 9.5, 0);
    this.viewHeight = 46;
    /** How much more ground to show than in a normal fight; story maps have things to watch besides the rival. */
    this.wide = 1;
    this.camDist = pixel.camDist || 195;

    this.shakeAmp = 0;
    this.shakeTime = 0;
    this.rumbleAmp = 0;
    this.kickX = 0;
    this.kickY = 0;
    this.kickZ = 0;
    this.zoomPunch = 0;
    this.rollTilt = 0;
    this._victoryOrbitT = 0;

    this.cutsceneActive = false;
    this.cutCamPos = new THREE.Vector3();
    this.cutLookPos = new THREE.Vector3();
    this.cutFov = 50;
    this.cutViewHeight = 0;
    this.cutYaw = null;
    this.cutElev = null;
    /** @type {number | null} */
    this._lockedThrowYaw = null;
    /** @type {number | null} */
    this._latchedBasisYaw = null;
    this._prevMoveHeld = false;
  }

  /** Rotate the isometric quadrant by `steps * 90°` (`[Z]` / `[X]`). @param {number} steps */
  rotateQuadrant(steps) {
    this.targetYaw = wrapAngle(this.targetYaw + steps * (Math.PI * 0.5));
  }

  /** Exit a frozen-time cutscene without snapping camera azimuth across 180° — pick nearest 45° diamond quadrant! */
  endCutsceneSmooth() {
    this.cutsceneActive = false;
    this.cutViewHeight = 0;
    this.cutYaw = null;
    this.cutElev = null;
    let bestQ = this.targetYaw;
    let bestErr = 99;
    for (let k = 0; k < 4; k++) {
      const q = wrapAngle(Math.PI * 0.25 + k * Math.PI * 0.5);
      const err = Math.abs(angleDiff(this.yaw, q));
      if (err < bestErr) {
        bestErr = err;
        bestQ = q;
      }
    }
    this.targetYaw = bestQ;
  }

  /**
   * Collect the set of active Titans to keep framed on screen.
   * @param {any} player
   * @param {any} rivalsOrRival
   * @returns {any[]}
   */
  _gatherActiveTitans(player, rivalsOrRival) {
    const rivals = (Array.isArray(rivalsOrRival) ? rivalsOrRival : [rivalsOrRival]).filter(
      (r) => r && r.rig?.root?.visible !== false
    );
    const livingRivals = rivals.filter((r) => r.isAlive === undefined || r.isAlive);
    if (player && (player.isAlive === undefined || player.isAlive)) {
      return [player, ...livingRivals];
    }
    const focusRivals = livingRivals.length > 0 ? livingRivals : rivals;
    return focusRivals.length > 0 ? focusRivals : [player];
  }

  /** Snap immediately to balanced multi-Titan isometric framing at match start. */
  snapTo(player, rivalsOrRival) {
    this.yaw = this.targetYaw;
    this.elev = (TUNE.isoElevDeg || 30) * DEG2RAD;
    const active = this._gatherActiveTitans(player, rivalsOrRival);

    const lead = active[0] || player;
    let minX = lead.x;
    let maxX = lead.x;
    let minZ = lead.z;
    let maxZ = lead.z;
    for (const f of active) {
      if (f.x < minX) minX = f.x;
      if (f.x > maxX) maxX = f.x;
      if (f.z < minZ) minZ = f.z;
      if (f.z > maxZ) maxZ = f.z;
    }
    const boxX = (minX + maxX) * 0.5;
    const boxZ = (minZ + maxZ) * 0.5;
    const playerLive = Boolean(player && (player.isAlive === undefined || player.isAlive));
    const mx = playerLive ? lerp(player.x, boxX, active.length > 2 ? 0.36 : 0.52) : boxX;
    const mz = playerLive ? lerp(player.z, boxZ, active.length > 2 ? 0.36 : 0.52) : boxZ;
    this.look.set(mx, 12.6, mz);

    const span = Math.hypot(maxX - minX, maxZ - minZ);
    const minSnapVH = active.length <= 2 ? 48 : 35;
    this.viewHeight = clamp(34 + span * 0.44, minSnapVH, 86) * (TUNE.isoZoom || 0.78) * this.wide;
    this._applyTransform(0, 0, 0);
  }

  /** Add low-frequency seismic tremor (footsteps, slams, building collapses). @param {number} amt */
  addShake(amt) {
    controller.shake(amt);
    this.shakeAmp = Math.min(3.4, Math.max(this.shakeAmp, amt * TUNE.shakeMul));
  }

  /** Add deep tectonic ground roll (~7.5 Hz) for objective demolitions, collapses & centerpiece falls. @param {number} amt */
  addRumble(amt) {
    controller.shake(amt * 0.8);
    this.rumbleAmp = Math.min(2.6, Math.max(this.rumbleAmp, amt * TUNE.shakeMul));
  }

  /**
   * Directional 60,000-ton camera impulse kick along the blow/stomp vector + orthographic impact zoom-punch!
   * @param {number} dx @param {number} dz @param {number} [dy=0] @param {number} [zoomAmt=0]
   */
  addKick(dx, dz, dy = 0, zoomAmt = 0) {
    const mul = TUNE.shakeMul || 1.0;
    this.kickX = clamp(this.kickX + dx * mul, -2.6, 2.6);
    this.kickZ = clamp(this.kickZ + dz * mul, -2.6, 2.6);
    this.kickY = clamp(this.kickY + dy * mul, -1.9, 1.9);
    if (zoomAmt > 0) {
      this.zoomPunch = Math.min(6.8, Math.max(this.zoomPunch, zoomAmt * mul));
    }
  }

  /**
   * Distance-attenuated, directionally rolled destruction impact pulse.
   * Accepts `(wx, wz, shake, rumble, zoom, roll)` or legacy 2-arg `(power, dirSign)`.
   * @param {number} [wx=0] @param {number} [wz=0]
   * @param {number} [shake=0.72] @param {number} [rumble=0.44] @param {number} [zoom=1.45] @param {number} [roll=0.011]
   */
  addDestructionPulse(wx = 1.0, wz = 1, shake = 0.72, rumble = 0.44, zoom = 1.45, roll = 0.011) {
    const mul = TUNE.shakeMul || 1.0;
    if (arguments.length <= 2) {
      const p = clamp(wx, 0.25, 2.5);
      controller.shake(p * 0.72);
      this.shakeAmp = Math.min(3.4, Math.max(this.shakeAmp, p * 0.72 * mul));
      this.rumbleAmp = Math.min(1.85, Math.max(this.rumbleAmp, p * 0.44 * mul));
      this.zoomPunch = Math.min(6.8, Math.max(this.zoomPunch, p * 1.45 * mul));
      this.rollTilt = clamp(this.rollTilt + (wz >= 0 ? 1 : -1) * p * 0.011 * mul, -0.026, 0.026);
      return;
    }
    const dx = wx - this.look.x;
    const dz = wz - this.look.z;
    const att = clamp(1.15 - Math.hypot(dx, dz) / 130, 0.28, 1.0);
    controller.shake(shake * att);
    const sideSign = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw) >= 0 ? 1 : -1;
    this.shakeAmp = Math.min(3.4, Math.max(this.shakeAmp, shake * att * mul));
    this.rumbleAmp = Math.min(1.85, Math.max(this.rumbleAmp, rumble * att * mul));
    this.zoomPunch = Math.min(6.8, Math.max(this.zoomPunch, zoom * att * mul));
    this.rollTilt = clamp(this.rollTilt + sideSign * roll * att * mul, -0.026, 0.026);
  }

  /**
   * Screen-relative movement basis in world `(X, Z)` for `WASD` input (`W` = isometric screen up-forward, `D` = screen right).
   * #10 Latches the basis azimuth while `WASD` is continuously held during a `[Z]`/`[X]` quadrant rotation so rotating the camera
   * mid-stride never curves or veers a walking monster off the boulevard!
   * @param {boolean} [moveHeld=false]
   */
  getScreenBasisXZ(moveHeld = false) {
    const rotating = Math.abs(angleDiff(this.yaw, this.targetYaw)) > 0.04;
    if (moveHeld) {
      if (this._latchedBasisYaw === null) {
        this._latchedBasisYaw = rotating ? this.targetYaw : this.yaw;
      } else if (!rotating) {
        this._latchedBasisYaw = this.yaw;
      }
    } else {
      this._latchedBasisYaw = null;
    }
    this._prevMoveHeld = moveHeld;
    const basisYaw = this._latchedBasisYaw ?? (rotating ? this.targetYaw : this.yaw);
    const sy = Math.sin(basisYaw);
    const cy = Math.cos(basisYaw);
    return {
      rightX: cy,
      rightZ: -sy,
      upX: -sy,
      upZ: -cy,
    };
  }

  /**
   * @param {any} player
   * @param {any} rivalsOrRival
   * @param {boolean} _lockedOn
   * @param {number} freeYawDelta
   * @param {number} dt
   * @param {boolean} [inHitstop=false]
   */
  update(player, rivalsOrRival, _lockedOn, freeYawDelta, dt, inHitstop = false) {
    const punchDt = inHitstop ? dt * 0.2 : dt;
    this.shakeTime += dt;
    this.shakeAmp = Math.max(0, this.shakeAmp - punchDt * 3.8);
    this.rumbleAmp = Math.max(0, this.rumbleAmp - punchDt * 1.55);
    this.kickX = damp(this.kickX, 0, 12, punchDt);
    this.kickY = damp(this.kickY, 0, 12, punchDt);
    this.kickZ = damp(this.kickZ, 0, 12, punchDt);
    this.zoomPunch = damp(this.zoomPunch, 0, 8.2, punchDt);
    this.rollTilt = damp(this.rollTilt, 0, 10.5, punchDt);

    const sx = Math.sin(this.shakeTime * 23.1) * this.shakeAmp * 0.48 + Math.sin(this.shakeTime * 7.5) * this.rumbleAmp * 0.56 + this.kickX;
    const sy = Math.cos(this.shakeTime * 19.3) * this.shakeAmp * 0.44 + Math.cos(this.shakeTime * 6.8 + 0.5) * this.rumbleAmp * 0.42 + this.kickY;
    const sz = Math.sin(this.shakeTime * 21.7 + 1.1) * this.shakeAmp * 0.42 + Math.sin(this.shakeTime * 8.1 + 1.9) * this.rumbleAmp * 0.56 + this.kickZ;

    if (this.cutsceneActive) {
      this.look.x = damp(this.look.x, this.cutLookPos.x, 15, dt);
      this.look.y = damp(this.look.y, this.cutLookPos.y, 15, dt);
      this.look.z = damp(this.look.z, this.cutLookPos.z, 15, dt);

      if (this.cutViewHeight > 0 && this.cutYaw !== null) {
        const diff = angleDiff(this.yaw, this.cutYaw);
        const maxYawStep = 2.6 * dt;
        const rawStep = diff * (1 - Math.exp(-8.5 * dt));
        this.yaw = wrapAngle(this.yaw + clamp(rawStep, -maxYawStep, maxYawStep));
        this.elev = damp(this.elev, this.cutElev ?? 26 * DEG2RAD, 8.5, dt);
        this.viewHeight = damp(this.viewHeight, Math.max(18, this.cutViewHeight - this.zoomPunch * 0.85), 9.5, dt);
      } else {
        _cutDelta.subVectors(this.cutCamPos, this.cutLookPos);
        const horiz = Math.max(0.5, Math.hypot(_cutDelta.x, _cutDelta.z));
        const dist = Math.max(8, _cutDelta.length());
        this.yaw = Math.atan2(_cutDelta.x, _cutDelta.z);
        this.elev = clamp(Math.atan2(Math.max(3, _cutDelta.y), horiz), 14 * DEG2RAD, 55 * DEG2RAD);
        const derivedVH = 2 * dist * Math.tan(this.cutFov * 0.5 * DEG2RAD);
        this.viewHeight = clamp(derivedVH - this.zoomPunch * 0.85, 18, 64);
      }

      this._applyTransform(sx, sy, sz);
      return;
    }

    if (Math.abs(freeYawDelta) > 0.0001) {
      this.targetYaw = wrapAngle(this.targetYaw + freeYawDelta);
    }

    const active = this._gatherActiveTitans(player, rivalsOrRival);
    const rivalsList = Array.isArray(rivalsOrRival) ? rivalsOrRival : [rivalsOrRival];
    const livingCount =
      (player && (player.isAlive === undefined || player.isAlive) ? 1 : 0) +
      rivalsList.filter((r) => r && (r.isAlive === undefined || r.isAlive)).length;
    const postMatchHero = livingCount <= 1 && !Boolean(/** @type {any} */ (player)?._campaignSolo);
    const isThreeWayLive = active.length > 2;

    const clinchA = active.find((f) => f.phase === 'clinch' && f.clinchPartner);
    const playerInClinch = player.isAlive && player.phase === 'clinch' && player.clinchPartner;
    const inClinch = Boolean((playerInClinch || clinchA) && !isThreeWayLive);
    const inFinisher =
      !inClinch && Boolean(!isThreeWayLive && ((player.isAlive && player.phase === 'grapple') || active.some((f) => f.phase === 'grapple')));
    const inGrapple = inClinch || inFinisher;

    let effectiveTargetYaw = this.targetYaw;
    if (postMatchHero && !inGrapple) {
      this._victoryOrbitT += dt;
      effectiveTargetYaw = wrapAngle(this.targetYaw + Math.sin(this._victoryOrbitT * 0.45) * 0.14);
    } else {
      this._victoryOrbitT = 0;
    }
    if (inClinch) {
      const ca = playerInClinch ? player : clinchA;
      const cb = ca.clinchPartner;
      const clinchAxis = Math.atan2(cb.x - ca.x, cb.z - ca.z);
      const broadA = wrapAngle(clinchAxis + Math.PI * 0.44);
      const broadB = wrapAngle(clinchAxis - Math.PI * 0.44);
      const bestBroad = Math.abs(angleDiff(this.yaw, broadA)) <= Math.abs(angleDiff(this.yaw, broadB)) ? broadA : broadB;
      effectiveTargetYaw = bestBroad;
      this._lockedThrowYaw = bestBroad;
    } else if (inFinisher) {
      effectiveTargetYaw = this._lockedThrowYaw ?? this.yaw;
    } else {
      this._lockedThrowYaw = null;
    }

    const yawDiff = angleDiff(this.yaw, effectiveTargetYaw);
    const rawLiveStep = yawDiff * (1 - Math.exp(-(inGrapple ? 6.5 : 8.5) * dt));
    const maxLiveStep = Math.abs(freeYawDelta) > 0.0001 ? 99 : 2.6 * dt;
    this.yaw = wrapAngle(this.yaw + clamp(rawLiveStep, -maxLiveStep, maxLiveStep));
    const activeBreaths = active.filter((f) => f.phase === 'active' && f.currentMove?.kind === 'breath').length;
    const elevBias = postMatchHero ? 4.2 : activeBreaths >= 2 ? 2.5 : inGrapple && !isThreeWayLive ? 3.0 : 0;
    this.elev = damp(this.elev, ((TUNE.isoElevDeg || 30) - elevBias) * DEG2RAD, postMatchHero ? 4.8 : 8, dt);

    // 1. Compute bounding box & player-weighted battle center across all living Titans (clamping non-focused outliers in 4-way FFA!)
    let minX = active[0].x;
    let maxX = active[0].x;
    let minZ = active[0].z;
    let maxZ = active[0].z;
    let maxAir = 0;
    let anyBreathOrLeap = false;
    const focusTarget = player?.isAlive ? player._preferredTarget : null;
    const specTarget = !player?.isAlive ? (player?._preferredTarget?.isAlive ? player._preferredTarget : active[0]) : null;
    for (const f of active) {
      let fx = f.x;
      let fz = f.z;
      if (isThreeWayLive && player?.isAlive && f !== player && f !== focusTarget) {
        fx = player.x + clamp(fx - player.x, -34, 34);
        fz = player.z + clamp(fz - player.z, -34, 34);
      }
      if (fx < minX) minX = fx;
      if (fx > maxX) maxX = fx;
      if (fz < minZ) minZ = fz;
      if (fz > maxZ) maxZ = fz;
      if ((f.y || 0) > maxAir) maxAir = f.y || 0;
      if (f.currentMove?.kind === 'breath' || f.currentMove?.kind === 'charge_heavy') {
        anyBreathOrLeap = true;
      }
    }
    const boxMidX = (minX + maxX) * 0.5;
    const boxMidZ = (minZ + maxZ) * 0.5;

    const leadX = inGrapple ? 0 : clamp((player.vx || 0) * 0.14, -4.0, 4.0);
    const leadZ = inGrapple ? 0 : clamp((player.vz || 0) * 0.14, -4.0, 4.0);
    let wantX = boxMidX;
    let wantZ = boxMidZ;
    if (player && (player.isAlive === undefined || player.isAlive)) {
      const boxWeight = inGrapple && !isThreeWayLive ? 1.0 : isThreeWayLive ? 0.34 : 0.48;
      wantX = lerp(player.x, boxMidX, boxWeight) + leadX;
      wantZ = lerp(player.z, boxMidZ, boxWeight) + leadZ;
    } else if (specTarget?.isAlive) {
      wantX = lerp(specTarget.x, boxMidX, 0.35);
      wantZ = lerp(specTarget.z, boxMidZ, 0.35);
    }
    const winner = postMatchHero && !inGrapple ? frameWinner(active[0]?.spec?.id) : null;
    const wantY = (winner ? winner.lookY : postMatchHero ? 11.4 : inGrapple && !isThreeWayLive ? 11.4 : 12.6) + maxAir * 0.62;

    this.look.x = damp(this.look.x, wantX, postMatchHero ? 5.2 : inGrapple ? 11.5 : 8.5, dt);
    this.look.y = damp(this.look.y, wantY, maxAir > 1.5 ? 13.5 : winner ? 2.6 : 8.5, dt);
    this.look.z = damp(this.look.z, wantZ, postMatchHero ? 5.2 : inGrapple ? 11.5 : 8.5, dt);

    // 2. Measure screen-projected half-extents across active Titans (soft-clamping unengaged far outliers so monsters stay huge!)
    const aspect = Math.max(1.1, (this.pixel.W || 1280) / Math.max(1, this.pixel.H || 720));
    const syYaw = Math.sin(this.yaw);
    const cyYaw = Math.cos(this.yaw);
    const sinElev = Math.sin(this.elev);
    const playerFocus = player?.isAlive ? player._preferredTarget : null;
    let maxHalfRight = 0;
    let maxHalfDepth = 0;
    for (const f of active) {
      let rx = f.x - wantX;
      let rz = f.z - wantZ;
      if (isThreeWayLive && player?.isAlive && f !== player && f !== playerFocus) {
        rx = clamp(rx, -34, 34);
        rz = clamp(rz, -34, 34);
      }
      const hr = Math.abs(rx * cyYaw - rz * syYaw);
      const hd = Math.abs(rx * syYaw + rz * cyYaw) * sinElev + (f.y || 0) * 0.95;
      if (hr > maxHalfRight) maxHalfRight = hr;
      if (hd > maxHalfDepth) maxHalfDepth = hd;
    }
    const padR = postMatchHero ? 19.5 : inGrapple && !isThreeWayLive ? 21.5 : !isThreeWayLive ? 28.5 : 22.5;
    const padD = postMatchHero ? 20.5 : inGrapple && !isThreeWayLive ? 22.5 : !isThreeWayLive ? 27.5 : 21.0;
    const spanRight = maxHalfRight * 2 + padR;
    const spanDepth = maxHalfDepth * 2 + padD;
    const actionPull = (anyBreathOrLeap ? 3.5 : 0) + Math.min(2.4, (this.rumbleAmp || 0) * 1.65);

    const isSoloSiege = Boolean(/** @type {any} */ (player)?._campaignSolo);
    const minVH = (postMatchHero ? 45.5 : isSoloSiege ? 56.0 : inGrapple && !isThreeWayLive ? 36 : !isThreeWayLive ? 47.5 : 35.5) + maxAir * 1.3;
    const maxVH = isThreeWayLive ? 86 : 68;
    const reqHeight = Math.max(minVH, spanDepth, spanRight / aspect) + actionPull - this.zoomPunch;
    const targetVH = winner ? winner.viewHeight - this.zoomPunch : clamp(reqHeight, (inGrapple || postMatchHero) && !isThreeWayLive ? 27.5 : 33, maxVH) * (TUNE.isoZoom || 0.78) * (inGrapple || postMatchHero ? 1 : this.wide);
    this.viewHeight = damp(this.viewHeight, targetVH, this.zoomPunch > 0.8 ? 13.5 : maxAir > 1.5 ? 11.5 : winner ? 2.6 : inGrapple ? 7.8 : 5.8, dt);

    this._applyTransform(sx, sy, sz);
  }

  /**
   * @param {number} sx @param {number} sy @param {number} sz
   */
  _applyTransform(sx, sy, sz) {
    const ce = Math.cos(this.elev);
    _viewDir.set(ce * Math.sin(this.yaw), Math.sin(this.elev), ce * Math.cos(this.yaw));
    this.pixel.viewHeight = this.viewHeight;

    const lx = this.look.x + sx;
    const ly = this.look.y + sy;
    const lz = this.look.z + sz;
    this.camera.position.set(
      lx + _viewDir.x * this.camDist,
      ly + _viewDir.y * this.camDist,
      lz + _viewDir.z * this.camDist
    );
    this.camera.lookAt(lx, ly, lz);
    if (Math.abs(this.rollTilt) > 0.0005) {
      this.camera.rotateZ(this.rollTilt);
    }
  }
}

// Preserve backwards-compatible export alias
export { IsometricKaijuCamera as SoulsKaijuCamera };
