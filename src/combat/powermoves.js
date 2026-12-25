// @ts-check
/**
 * Seamless Zero-Teleport Isometric Power Move Cinematic Director (`src/combat/powermoves.js`).
 */
import * as THREE from 'three';
import { angleDiff, clamp, lerp, smooth, wrapAngle } from '../core/util.js';
import { TITAN_SCALE, beginFighterDefeat } from '../titans/defeat.js';
import { snapGaitFeet } from '../titans/ik.js';
import { enforce3DCityClearance } from '../titans/volumes.js';
import { choreographBasiliskPowerMove } from '../titans/basilisk-actuation.js';
import { choreographMantisPowerMove } from '../titans/mantis-actuation.js';
import { choreographTortoisePowerMove } from '../titans/tortoise-actuation.js';
import { choreographYetiPowerMove } from '../titans/yeti-actuation.js';
import { choreographSharedPowerMove } from './powermove-shared.js';
import { CLIMAX_P, powerMoveTempo } from './powermove-timing.js';
import { syncTargetedMouthBeam } from './projectiles.js';

const DEG2RAD = Math.PI / 180;
const _pmShock = new THREE.Vector3();

/** @param {number} a @param {number} b @param {number} t */
function lerpAngle(a, b, t) {
  return wrapAngle(a + angleDiff(a, b) * clamp(t, 0, 1));
}

export class PowerMoveDirector {
  /**
   * @param {{
   *   camera?: import('../game/camera.js').IsometricKaijuCamera | null,
   *   city?: import('../world/city.js').CityArena | null,
   *   hazards?: import('../world/hazards.js').HazardManager | null,
   *   fx?: import('../gfx/fx.js').FxManager | null,
   *   pixel?: import('../core/pixel.js').PixelRenderer | null,
   *   audio?: any,
   *   hud?: any,
   *   onBanner?: ((title: string, subtitle: string, active: boolean) => void) | null
   * }} deps
   */
  constructor(deps = {}) {
    this.camera = deps.camera || null;
    this.city = deps.city || null;
    this.hazards = deps.hazards || null;
    this.fx = deps.fx || null;
    this.pixel = deps.pixel || null;
    this.audio = deps.audio || null;
    this.hud = deps.hud || null;
    this.onBanner = deps.onBanner || null;

    this.active = false;
    this.elapsed = 0;
    /** @type {KB.PowerMoveSpec | null} */
    this.spec = null;
    /** @type {import('./fighter.js').TitanFighter | null} */
    this.attacker = null;
    /** @type {import('./fighter.js').TitanFighter | null} */
    this.victim = null;
    /** @type {KB.Building | null} */
    this.landmark = null;

    this.atk0 = { x: 0, y: 0, z: 0, yaw: 0 };
    this.vic0 = { x: 0, y: 0, z: 0, yaw: 0 };
    this.entrySep = 8.0;
    this.pairYaw = 0;
    this.stageYaw = 0;
    this.entryCamYaw = Math.PI * 0.25;
    this.entryCamVH = 44;
    /** @type {1 | -1} */
    this.hemiSign = 1;
    this.climaxApplied = false;
    this._lastShotIdx = -1;
    this._beatBlowIdx = -1;
    /** @type {{ active: boolean, slot: number, outerHex: number, coreHex: number, aimAtMouth: boolean, reachFrac: number } | null} */
    this._pendingBeam = null;
    this._splashTick = 0;
    this._crunchCd = 0;
    /** Choreography clock in seconds: `elapsed` bent by the move's tempo curve and impact holds. */
    this.clock = 0;
    this._hold = 0;
    this._rate = 1;
  }

  reset() {
    if (this.active) this._finish(false);
    this.active = false;
    this.spec = null;
    this.attacker = null;
    this.victim = null;
    this.landmark = null;
  }

  /**
   * @param {import('./fighter.js').TitanFighter} attacker
   * @param {import('./fighter.js').TitanFighter} victim
   * @param {'execution' | 'apex' | 'landmark' | 'beam_win'} key
   * @param {KB.Building | null} [landmark=null]
   */
  start(attacker, victim, key, landmark = null) {
    const pm = attacker.spec.powerMoves[key];
    if (!pm || this.active) return false;

    this.active = true;
    this.elapsed = 0;
    this.spec = pm;
    this.attacker = attacker;
    this.victim = victim;
    this.landmark = landmark;
    this.climaxApplied = false;
    this._lastShotIdx = -1;
    this._beatBlowIdx = -1;
    this._pendingBeam = null;
    this._splashTick = 0;
    this._crunchCd = 0;
    this.clock = 0;
    this._hold = 0;
    this._rate = 1;

    // Capture exact live world coordinates & facing angles — ZERO frame-0 teleport!
    this.atk0 = { x: attacker.x, y: attacker.y || 0, z: attacker.z, yaw: attacker.yaw };
    this.vic0 = { x: victim.x, y: victim.y || 0, z: victim.z, yaw: victim.yaw };
    const pdx = victim.x - attacker.x;
    const pdz = victim.z - attacker.z;
    const pDist = Math.hypot(pdx, pdz);
    this.entrySep = Math.max(4.5, pDist);
    this.pairYaw = pDist > 0.05 ? Math.atan2(pdx, pdz) : attacker.yaw;

    if (landmark) {
      this.stageYaw = Math.atan2(landmark.x - attacker.x, landmark.z - attacker.z);
    } else {
      this.stageYaw = this.pairYaw;
    }

    // Lock cutscene shots to the active gameplay camera's 180°-rule viewing hemisphere so Titans never swap sides!
    const liveCamYaw = this.camera ? this.camera.yaw : Math.PI * 0.25;
    this.entryCamYaw = liveCamYaw;
    this.entryCamVH = this.camera ? this.camera.viewHeight : 44;
    const broadPos = wrapAngle(this.stageYaw + Math.PI * 0.44);
    const broadNeg = wrapAngle(this.stageYaw - Math.PI * 0.44);
    this.hemiSign = Math.abs(angleDiff(liveCamYaw, broadPos)) <= Math.abs(angleDiff(liveCamYaw, broadNeg)) ? 1 : -1;

    // Capture live 3D skeletal joint posture (e.g. deep sumo clinch crouch, surge lean, jaw open) so frame 0 has 0.000u posture snap!
    attacker._cineEntryPose = PowerMoveDirector._captureSkeletalPose(attacker);
    victim._cineEntryPose = PowerMoveDirector._captureSkeletalPose(victim);

    attacker.vx = attacker.vz = attacker.knockVx = attacker.knockVz = 0;
    victim.vx = victim.vz = victim.knockVx = victim.knockVz = 0;
    attacker.plowTimer = victim.plowTimer = 0;
    attacker.plowVx = attacker.plowVz = victim.plowVx = victim.plowVz = 0;
    attacker.contactWeldTimer = victim.contactWeldTimer = 0;
    attacker.currentMove = null;
    victim.currentMove = null;
    attacker.phase = 'idle';
    victim.phase = 'power_victim';
    attacker._contactTarget = victim;
    victim._contactTarget = attacker;

    for (let s = 0; s < 4; s++) {
      this.fx?.setBeam(s, false);
      this.fx?.setTelegraph?.(s, false, 0, 0, 0, 1, 'ring');
    }
    this.fx?.setClashSphere(false);

    if (this.camera) {
      this.camera.cutsceneActive = true;
    }
    this.audio?.playRoar(attacker.spec.id, 1.15);
    this.onBanner?.(pm.name, `${attacker.spec.name} — ${pm.subtitle}`, true);
    return true;
  }

  /** @param {number} dt */
  update(dt) {
    if (!this.active || !this.spec || !this.attacker || !this.victim) return false;

    this.elapsed += dt;
    if (this._crunchCd > 0) this._crunchCd = Math.max(0, this._crunchCd - dt);
    const dur = this.spec.duration;
    // Tempo-warped clock: hang at the apex, accelerate into contact, freeze on it, drift out. Never steps past
    // the climax in one frame, so the contact pose is always shown and held.
    const held = this._hold > 0;
    this._hold = Math.max(0, this._hold - dt);
    this._rate = held ? 0.05 : powerMoveTempo(this.spec.id, this.clock / dur);
    const next = this.clock + dt * this._rate;
    this.clock = this.climaxApplied ? next : Math.min(next, CLIMAX_P * dur);
    const t = this.clock;
    const p = clamp(t / dur, 0, 1);
    const preAtk = { x: this.attacker.x, z: this.attacker.z };
    const preVic = { x: this.victim.x, z: this.victim.z };

    const sinY = Math.sin(this.stageYaw);
    const cosY = Math.cos(this.stageYaw);

    let shotIdx = this.spec.shots.length - 1;
    for (let i = 0; i < this.spec.shots.length; i++) {
      if (t <= this.spec.shots[i].t1) {
        shotIdx = i;
        break;
      }
    }
    const shot = this.spec.shots[shotIdx];
    const shotP = clamp((t - shot.t0) / Math.max(0.05, shot.t1 - shot.t0), 0, 1);

    if (shotIdx !== this._lastShotIdx) {
      this._lastShotIdx = shotIdx;
      if (shot.shake) {
        this.camera?.addShake(shot.shake * 0.68);
        this.camera?.addKick?.(0, 0, -0.35 * clamp(shot.shake, 0.4, 1.8), clamp(shot.shake * 1.45, 0.8, 3.2));
      }
    }

    // Step continuous two-body choreography FIRST so camera tracks the exact live midpoint & airborne height!
    this._choreograph(this.spec, this.attacker, this.victim, p, sinY, cosY);

    if (!this.climaxApplied && p >= CLIMAX_P - 1e-6) this._applyClimax();

    // Stamp live skeletal entry-blend weight (0.28s smooth handoff from live grapple/gameplay crouch into cinePose!)
    const entryBlend = 1 - smooth(clamp(this.elapsed / 0.28, 0, 1));
    // The victim fights the hold until the finisher lands, then goes to dead weight
    const struggle = this.climaxApplied ? lerp(0.5, 0.1, smooth(clamp((p - CLIMAX_P) / 0.12, 0, 1))) : 1;
    for (const [f, pre] of /** @type {const} */ ([[this.attacker, preAtk], [this.victim, preVic]])) {
      if (!f.cinePose) continue;
      f.cinePose._entryBlend = entryBlend;
      f.cinePose._rate = this._rate;
      f.cinePose.struggle ??= struggle;
      if (f === this.victim && this.climaxApplied && f.cinePose.armLPitch === undefined) {
        // Nothing left in the arms: they fall open instead of staying braced in front
        const limp = smooth(clamp((p - CLIMAX_P) / 0.14, 0, 1));
        f.cinePose.armLPitch = lerp(-0.95, -0.3, limp);
        f.cinePose.armRPitch = lerp(-0.95, -0.15, limp);
        f.cinePose.armLRoll = lerp(0.58, 0.95, limp);
        f.cinePose.armRRoll = lerp(-0.58, -0.85, limp);
      }
      // Real root velocity lets the planted gait step ahead of the body and drives the fur / topping springs
      f.vx = clamp((f.x - pre.x) / dt, -60, 60);
      f.vz = clamp((f.z - pre.z) / dt, -60, 60);
    }

    // Real-time 12-sphere 3D hull demolition at ALL elevations (0..45u) so descending suplexes & meteor drops break roofs & stories on contact!
    this.resolve3DCityImpact();

    if (this.camera) {
      const midX = lerp(this.attacker.x, this.victim.x, 0.52);
      const midZ = lerp(this.attacker.z, this.victim.z, 0.52);
      // Crowns, straws and cups on the tallest actor must clear the letterbox
      const tall = clamp((Math.max(this.attacker.spec.heightMeters, this.victim.spec.heightMeters) - 156) / 8, 0, 1);
      const maxAir = Math.max(this.attacker.y || 0, this.victim.y || 0);
      // Calibrated for `TITAN_SCALE = 1.48`: center vertically on the live chest/head action centroid (`~15.6u` grounded)
      // so roaring crowns never clip the top letterbox bar and the lower third isn't wasted on empty asphalt!
      const atkPelvisOff = (this.attacker.cinePose?.pelvisY || 0) * TITAN_SCALE * 0.35;
      const vicPelvisOff = (this.victim.cinePose?.pelvisY || 0) * TITAN_SCALE * 0.35;
      const focalY = (11.4 + tall * 1.6) * TITAN_SCALE + (atkPelvisOff + vicPelvisOff) * 0.5 + maxAir * 0.68;
      this.camera.cutLookPos.set(midX, clamp(focalY, 12.2, 46.0), midZ);
      this.camera.cutFov = shot.fov;

      // Single-take C1-continuous orbital crane interpolation across shot waypoints (zero hard angle cuts!)
      const nextShot = this.spec.shots[Math.min(this.spec.shots.length - 1, shotIdx + 1)];
      const shotBlend = smooth(shotP);
      const mag0 = clamp(Math.abs(shot.isoYawOffset ?? 0.78), 0.52, 1.04);
      const mag1 = clamp(Math.abs(nextShot.isoYawOffset ?? mag0), 0.52, 1.04);
      const craneYaw = wrapAngle(this.stageYaw + this.hemiSign * (lerp(mag0, mag1, shotBlend) + Math.sin(p * Math.PI) * 0.1));
      const openBlend = smooth(clamp(this.elapsed / 0.34, 0, 1));
      this.camera.cutYaw = lerpAngle(this.entryCamYaw, craneYaw, openBlend);

      const elev0 = shot.isoElevDeg ?? 26;
      const elev1 = nextShot.isoElevDeg ?? elev0;
      this.camera.cutElev = lerp(elev0, elev1, shotBlend) * DEG2RAD;

      const span = Math.hypot(this.victim.x - this.attacker.x, this.victim.z - this.attacker.z);
      const vhWay = lerp(shot.isoViewHeight ?? 28, nextShot.isoViewHeight ?? (shot.isoViewHeight ?? 28), shotBlend) * (TITAN_SCALE / 1.15);
      // Subtle wind-up tension tighten (`p < 0.28`) -> full framing headroom (`24.5 * S/1.48`) across tall crowns & leaps!
      const tensionTighten = p < 0.28 ? -1.4 * Math.sin((p / 0.28) * Math.PI) : 0;
      const reqVH = Math.max(vhWay + tensionTighten, 29 + tall * 4 + span * 0.72 + maxAir * 0.96);
      this.camera.cutViewHeight = lerp(this.entryCamVH, reqVH, openBlend);
    }

    this._splashTick += dt;
    this.syncBeams();

    if (t >= dur) {
      this._finish(true);
    }
    return true;
  }

  /** World time during the scene: debris and particles slow with the action but never fully stop. @param {number} dt */
  worldDt(dt) {
    return dt * (this._hold > 0 ? 0.16 : clamp(this._rate, 0.4, 1));
  }

  /**
   * Land one hit: contact burst, shake, impact hold and a recoil impulse through the victim's spine.
   * Beats are numbered in order and each fires once, on the frame the strike actually arrives.
   * @param {number} beat
   * @param {{ power?: number, side?: number, x?: number, y?: number, z?: number, colors?: number[], ground?: boolean }} [opts]
   */
  landBeat(beat, opts = {}) {
    if (beat <= this._beatBlowIdx || !this.attacker || !this.victim) return;
    this._beatBlowIdx = beat;
    const { attacker: atk, victim: vic } = this;
    const power = opts.power ?? 1;
    const side = opts.side ?? 0;
    const sinY = Math.sin(this.stageYaw);
    const cosY = Math.cos(this.stageYaw);
    const x = opts.x ?? (opts.ground ? vic.x : lerp(atk.x, vic.x, 0.62));
    const z = opts.z ?? (opts.ground ? vic.z : lerp(atk.z, vic.z, 0.62));
    this._hold = Math.max(this._hold, 0.035 + 0.035 * power);
    vic._flinchImpulse = opts.ground
      ? { pitch: 2.6 * power, roll: side * 1.6, yaw: 0 }
      : { pitch: -3.4 * power, roll: side * 2.8 * power, yaw: -side * 2.6 * power };
    this.fx?.burst(x, opts.y ?? (opts.ground ? 1.4 : 17), z, {
      count: Math.round(10 + 8 * power),
      colors: opts.colors || [atk.spec.themeColor, 0xffffff, atk.spec.accentColor],
      speed: 20 + 6 * power,
      size: 0.8,
      life: 0.42,
      dirX: sinY,
      dirZ: cosY,
    });
    if (opts.ground) {
      this.fx?.ring?.(x, z, 2, 12 + 6 * power, atk.spec.themeColor, 0.42);
      this.fx?.dustPlume?.(x, z, Math.round(7 * power), 10);
    }
    this.camera?.addShake(0.95 * power);
    this.camera?.addKick?.(sinY * 0.7 * power, cosY * 0.7 * power, opts.ground ? -0.6 * power : 0, 1.3 * power);
    this.audio?.playImpact?.(0.86 + 0.1 * power, 'hit');
  }

  /**
   * @param {number} slot @param {number} outerHex @param {number} coreHex
   * @param {boolean} [aimAtMouth=false] @param {number} [reachFrac=1]
   */
  setCutsceneBeam(slot, outerHex, coreHex, aimAtMouth = false, reachFrac = 1) {
    this._pendingBeam = { active: true, slot, outerHex, coreHex, aimAtMouth, reachFrac };
  }

  /** @param {number} slot */
  clearCutsceneBeam(slot) {
    this._pendingBeam = { active: false, slot, outerHex: 0, coreHex: 0, aimAtMouth: false, reachFrac: 1 };
  }

  /** @param {import('./fighter.js').TitanFighter[]} [roster] */
  syncBeams(roster) {
    if (!this.active || !this.fx || !this._pendingBeam) return;
    const pb = this._pendingBeam;
    if (!pb.active || !this.attacker || !this.victim) {
      this.fx.setBeam(pb.slot, false);
      return;
    }
    const doSplash = this._splashTick >= 0.09;
    if (doSplash) {
      this._splashTick = 0;
      this.audio?.playBeamPulse?.(this.attacker.spec.id, true);
    }
    syncTargetedMouthBeam(this.fx, pb.slot, this.attacker, this.victim, roster || [this.victim], this.elapsed, {
      outerHex: pb.outerHex,
      coreHex: pb.coreHex,
      aimAtMouth: pb.aimAtMouth,
      reachFrac: pb.reachFrac,
      splash: doSplash,
      pixel: this.pixel,
    });
  }

  /**
   * @param {KB.PowerMoveSpec} pm
   * @param {import('./fighter.js').TitanFighter} atk
   * @param {import('./fighter.js').TitanFighter} vic
   * @param {number} p
   * @param {number} sinY @param {number} cosY
   */
  _choreograph(pm, atk, vic, p, sinY, cosY) {
    this._pendingBeam = null;
    if (choreographBasiliskPowerMove(this, pm, atk, vic, p, sinY, cosY)) return;
    if (choreographMantisPowerMove(this, pm, atk, vic, p, sinY, cosY)) return;
    if (choreographTortoisePowerMove(this, pm, atk, vic, p, sinY, cosY)) return;
    if (choreographYetiPowerMove(this, pm, atk, vic, p, sinY, cosY)) return;
    choreographSharedPowerMove(this, pm, atk, vic, p, sinY, cosY);
  }

  _applyClimax() {
    this.climaxApplied = true;
    if (!this.spec || !this.attacker || !this.victim) return;

    const vic = this.victim;
    const atk = this.attacker;

    const dr = /** @type {any} */ (vic)._campaignDr || 0;
    const effDmg = Math.max(1, Math.round(this.spec.damage * (1 - dr) * vic.hurtMul));
    vic.hp = Math.max(vic.hpFloor, vic.hp - effDmg);
    atk.damageDealt = (atk.damageDealt || 0) + effDmg;
    vic.damageTaken = (vic.damageTaken || 0) + effDmg;
    vic.hitSeq++;
    vic.lastHitPopup = {
      dmg: effDmg,
      outcome: vic.hp <= 0 ? 'ko' : 'soft_spot',
      mitPct: Math.round(dr * 100),
      lateMs: 0,
      relSigned: 0,
    };
    vic.balance = 0;
    this._hold = this.spec.trigger === 'apex' ? 0.15 : 0.12;
    this._beatBlowIdx = Math.max(this._beatBlowIdx, 9);
    vic._flinchImpulse = { pitch: -6.2, roll: this.hemiSign * 2.2, yaw: -this.hemiSign * 1.8 };

    for (const z of vic.armorZones) {
      if (!z.broken) {
        z.hp -= this.spec.armorDamage;
        if (z.hp <= 0) {
          z.hp = 0;
          z.broken = true;
        }
        vic._syncArmorMesh(z);
        break;
      }
    }

    if (this.landmark && this.city) {
      const sx = Math.sin(this.stageYaw);
      const sz = Math.cos(this.stageYaw);
      /** @type {any} */ (this.landmark)._lastBreakerSlot = atk.slot;
      if (this.city.cascadeCollapseBuilding) this.city.cascadeCollapseBuilding(this.landmark, sx, sz, 0.06);
      else this.city.damageBuilding(this.landmark, 9999, sx, sz, vic.x, vic.z, atk.slot);
      this.city.ruinFx?.register?.(vic.x, vic.z, this.landmark.kind || 'concrete', 6.5);
      this.city.crushStreetPropsAt?.(vic.x, vic.z, 11.5, atk, sx, sz);
      this.city.debris?.scatterAt?.(vic.x, vic.z, sx, sz, 11.5, 1.3);
      this.city.debris?.spawnArchitecturalDebris?.(this.landmark.kind, vic.x, 7.5, vic.z, 4, 4, sx, sz, 10, 3);
      this.audio?.playObjectiveDemolished?.(this.landmark.kind || 'concrete', vic.x, vic.z);
      if (atk.slot === 0) this.hud?.recordDemolitionEvent?.(1);
    }
    if (this.city) {
      this.city.damageArea(vic.x, vic.z, this.spec.trigger === 'apex' ? 7.2 : 5.6, 2, 58, atk.slot);
    }

    if (this.hazards) {
      this.hazards.spawn(this.spec.hazard, vic.x, vic.z, this.spec.trigger === 'apex' ? 11.0 : 8.5, 15, atk.slot);
    }

    this.fx?.spawnScar?.(vic.x, vic.z, this.stageYaw, 10.2, 'crater');
    this.pixel?.triggerShockwave(_pmShock.set(vic.x, 8, vic.z), 0.042);
    const isTort = atk.spec.id === 'sandwich_tortoise';
    const isBas = atk.spec.id === 'boba_basilisk';
    const isMantis = atk.spec.id === 'melon_mint_mantis';
    const isPhysicalThrow = this.spec.id === 'skyscraper_suplex' || this.spec.id === 'mint_wing_izuna_piledriver';
    this.pixel?.triggerFlash(isPhysicalThrow ? 0.34 : 0.46, isTort ? 0xffe498 : isBas ? 0xe6b8ff : isMantis ? 0xd8ffae : 0xc4f8ff);
    this.pixel?.pulseWorldLight?.(vic.x, 9.0, vic.z, isTort ? 0xffc84a : isBas ? 0xc982ff : isMantis ? 0x62ff9c : 0x74ecff, 1.85);
    this.fx?.weather?.pulseGust?.(Math.sin(this.stageYaw), Math.cos(this.stageYaw), 24);
    this.camera?.addShake(2.3);
    this.camera?.addRumble?.(1.45);
    this.camera?.addKick?.(Math.sin(this.stageYaw) * 1.4, Math.cos(this.stageYaw) * 1.4, -1.25, 3.2);
    this.fx?.burst(vic.x, 8, vic.z, {
      count: 38,
      colors: isTort
        ? [0xffd24a, 0xff7818, 0x969aa4]
        : isBas
          ? [0xc982ff, 0xffe4bd, 0x260a22]
          : isMantis
            ? [0x58ff88, 0xecff96, 0xffffff]
            : [0x74ecff, 0xffffff, 0xe63858],
      speed: 28,
      size: 1.2,
      life: 1.2,
      dirX: Math.sin(this.stageYaw),
      dirZ: Math.cos(this.stageYaw),
    });
    this.fx?.ring(vic.x, vic.z, 3.0, 26.0, atk.spec.themeColor, 0.65);
    this.audio?.playImpact(1.35, 'power_climax');
    this.audio?.playCollapse(1.1, vic.x, vic.z);
  }

  resolve3DCityImpact() {
    if (!this.active || !this.city || !this.attacker || !this.victim) return;
    const isSuplex = this.spec?.id === 'skyscraper_suplex';
    const dx = Math.sin(this.stageYaw) * (isSuplex ? -1 : 1);
    const dz = Math.cos(this.stageYaw) * (isSuplex ? -1 : 1);
    const onShift = (/** @type {number} */ sx, /** @type {number} */ sz) => {
      this.atk0.x += sx;
      this.atk0.z += sz;
      this.vic0.x += sx;
      this.vic0.z += sz;
    };
    const rA = enforce3DCityClearance(this.attacker, this.city, { crushAll: true, dirX: dx, dirZ: dz, partner: this.victim, breakerSlot: this.attacker.slot, skipBuilding: this.landmark, onShift });
    const rV = enforce3DCityClearance(this.victim, this.city, { crushAll: true, dirX: dx, dirZ: dz, partner: this.attacker, breakerSlot: this.attacker.slot, skipBuilding: this.landmark, onShift });
    if (rA.crushed + rV.crushed > 0 && this._crunchCd <= 0) {
      this._crunchCd = 0.14;
      const hitBld = rV.hitBuilding || rA.hitBuilding;
      this.camera?.addDestructionPulse?.(this.victim.x, this.victim.z, 1.12, 0.95, 1.5, 0.01) ?? this.camera?.addShake(1.12);
      this.audio?.playMaterialDestruction?.(hitBld?.kind || 'concrete', 0.96, this.victim.x, this.victim.z);
      this.audio?.playCollapse?.(0.82, this.victim.x, this.victim.z);
      if (hitBld) this.fx?.dustPlume?.(this.victim.x, this.victim.z, 10, 12.5);
      if (this.attacker.slot === 0) this.hud?.recordDemolitionEvent?.(1);
    }
  }

  /** @param {boolean} _snapCamera */
  _finish(_snapCamera) {
    this._pendingBeam = null;
    for (let s = 0; s < 4; s++) this.fx?.setBeam(s, false);
    if (this.attacker) {
      this.attacker.y = 0;
      this.attacker.vx = this.attacker.vz = 0;
      this.attacker.cinePose = null;
      this.attacker._cineEntryPose = null;
      this.attacker.phase = 'idle';
      if (this.city) enforce3DCityClearance(this.attacker, this.city, { crushAll: true });
      snapGaitFeet(this.attacker);
    }
    if (this.victim) {
      this.victim.y = 0;
      this.victim.vx = this.victim.vz = 0;
      this.victim.cinePose = null;
      this.victim._cineEntryPose = null;
      if (this.victim.hp <= 0) {
        if (this.attacker && !this.victim.felledBy) {
          this.attacker.koScore = (this.attacker.koScore || 0) + 1;
          this.victim.felledBy = { name: this.attacker.spec.name, move: this.spec?.name || 'Power Move' };
        }
        beginFighterDefeat(this.victim, Math.sin(this.stageYaw) * 16, Math.cos(this.stageYaw) * 16, true);
      } else {
        this.victim.phase = 'recovery';
        this.victim.phaseTime = 0;
        this.victim.phaseDur = 0.85;
      }
      if (this.city) enforce3DCityClearance(this.victim, this.city, { crushAll: true });
      snapGaitFeet(this.victim);
    }
    if (this.camera) {
      this.camera.endCutsceneSmooth();
    }
    this.onBanner?.('', '', false);
    this.active = false;
    this.spec = null;
  }

  /** @param {any} fighter */
  static _captureSkeletalPose(fighter) {
    const J = fighter?.rig?.joints;
    const baseY = fighter?.rig?.ikSpec?.hipY ?? 7.15;
    if (!J?.pelvis || !J?.torso) return null;
    return {
      pelvisX: J.pelvis.position.x || 0,
      pelvisY: (J.pelvis.position.y ?? baseY) - baseY,
      pelvisZ: J.pelvis.position.z || 0,
      pelvisPitch: J.pelvis.rotation.x || 0,
      pelvisRoll: J.pelvis.rotation.z || 0,
      torsoPitch: (J.torso.rotation.x || 0) / 0.62,
      torsoYaw: (J.torso.rotation.y || 0) / 0.68,
      torsoRoll: (J.torso.rotation.z || 0) / 0.55,
      headPitch: (J.head?.rotation?.x || 0) / 0.6,
      jawOpen: J.jaw?.rotation?.x ?? 0.35,
    };
  }
}
