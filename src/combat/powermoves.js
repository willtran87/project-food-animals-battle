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

    for (let s = 0; s < 3; s++) {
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
    const t = this.elapsed;
    const dur = this.spec.duration;
    const p = clamp(t / dur, 0, 1);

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
      if (shot.shake) this.camera?.addShake(shot.shake * 0.65);
    }

    // Step continuous two-body choreography FIRST so camera tracks the exact live midpoint & airborne height!
    this._choreograph(this.spec, this.attacker, this.victim, p, sinY, cosY);

    // Stamp live skeletal entry-blend weight (0.28s smooth handoff from live grapple/gameplay crouch into cinePose!)
    const entryBlend = 1 - smooth(clamp(t / 0.28, 0, 1));
    if (this.attacker.cinePose) this.attacker.cinePose._entryBlend = entryBlend;
    if (this.victim.cinePose) this.victim.cinePose._entryBlend = entryBlend;

    // Real-time 12-sphere 3D hull demolition at ALL elevations (0..45u) so descending suplexes & meteor drops break roofs & stories on contact!
    this.resolve3DCityImpact();

    if (this.camera) {
      const midX = lerp(this.attacker.x, this.victim.x, 0.52);
      const midZ = lerp(this.attacker.z, this.victim.z, 0.52);
      const maxAir = Math.max(this.attacker.y || 0, this.victim.y || 0);
      this.camera.cutLookPos.set(midX, 11.4 + maxAir * 0.62, midZ);
      this.camera.cutFov = shot.fov;

      // Single-take C1-continuous orbital crane interpolation across shot waypoints (zero hard angle cuts!)
      const nextShot = this.spec.shots[Math.min(this.spec.shots.length - 1, shotIdx + 1)];
      const shotBlend = smooth(shotP);
      const mag0 = clamp(Math.abs(shot.isoYawOffset ?? 0.78), 0.52, 1.04);
      const mag1 = clamp(Math.abs(nextShot.isoYawOffset ?? mag0), 0.52, 1.04);
      const craneYaw = wrapAngle(this.stageYaw + this.hemiSign * (lerp(mag0, mag1, shotBlend) + Math.sin(p * Math.PI) * 0.1));
      const openBlend = smooth(clamp(t / 0.34, 0, 1));
      this.camera.cutYaw = lerpAngle(this.entryCamYaw, craneYaw, openBlend);

      const elev0 = shot.isoElevDeg ?? 26;
      const elev1 = nextShot.isoElevDeg ?? elev0;
      this.camera.cutElev = lerp(elev0, elev1, shotBlend) * DEG2RAD;

      const span = Math.hypot(this.victim.x - this.attacker.x, this.victim.z - this.attacker.z);
      const vhWay = lerp(shot.isoViewHeight ?? 28, nextShot.isoViewHeight ?? (shot.isoViewHeight ?? 28), shotBlend) * (TITAN_SCALE / 1.15);
      const reqVH = Math.max(vhWay, 21 + span * 0.76 + maxAir * 0.92);
      this.camera.cutViewHeight = lerp(this.entryCamVH, reqVH, openBlend);
    }

    if (!this.climaxApplied && p >= 0.64) {
      this._applyClimax();
    }

    this._splashTick += dt;
    this.syncBeams();

    if (t >= dur) {
      this._finish(true);
    }
    return true;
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
    const slot = atk.slot;

    if (pm.id === 'broiler_jaw_pry') {
      // Attacker lunges onto downed victim (0..0.22), pins shoulders at arm's length, rears wide-open jaws & pours molten cheddar from mouth!
      const closeK = smooth(clamp(p / 0.22, 0, 1));
      const pryOsc = Math.sin(p * 28) * closeK;
      const blastK = p > 0.64 ? smooth((p - 0.64) / 0.36) : 0;

      const lockAtkX = this.vic0.x - sinY * (11.5 * TITAN_SCALE);
      const lockAtkZ = this.vic0.z - cosY * (11.5 * TITAN_SCALE);
      atk.x = lerp(this.atk0.x, lockAtkX, closeK);
      atk.z = lerp(this.atk0.z, lockAtkZ, closeK);
      atk.y = lerp(this.atk0.y, 0, closeK);
      atk.yaw = lerpAngle(this.atk0.yaw, this.stageYaw, closeK);

      vic.x = this.vic0.x + sinY * (4.8 * blastK);
      vic.z = this.vic0.z + cosY * (4.8 * blastK);
      vic.y = lerp(this.vic0.y, 0, closeK);
      vic.yaw = lerpAngle(this.vic0.yaw, wrapAngle(this.stageYaw + Math.PI), closeK);

      const pouring = p >= 0.30 && p <= 0.86;
      const gripW = closeK * (1 - blastK);
      atk.cinePose = {
        pelvisY: -1.05 * closeK + pryOsc * 0.1,
        torsoPitch: pouring ? 0.12 : 0.08 + p * 0.08,
        torsoYaw: pryOsc * 0.09,
        headPitch: pouring ? -0.22 : -0.18,
        headYaw: 0,
        jawOpen: pouring ? 1.08 : 0.45 + closeK * 0.25,
        gripPartner: gripW,
        gripHigh: true,
        clawCurl: 1.08,
      };
      vic.cinePose = {
        pelvisY: -1.9,
        torsoPitch: -0.28 - Math.abs(pryOsc) * 0.1 - blastK * 0.16,
        headPitch: -0.42,
        headYaw: 0,
        jawOpen: 0.96,
        gripPartner: gripW * 0.85,
        gripHigh: true,
      };

      if (pouring) this.setCutsceneBeam(slot, 0xffbe2a, 0xfff8cf, true, 1);
      else this.clearCutsceneBeam(slot);
    } else if (pm.id === 'banquet_crater_press') {
      const skidK = smooth(clamp(p / 0.26, 0, 1));
      const postK = p > 0.64 ? smooth((p - 0.64) / 0.36) : 0;
      const impX = this.vic0.x + sinY * 3.0;
      const impZ = this.vic0.z + cosY * 3.0;
      const coilX = this.atk0.x - sinY * 1.2;
      const coilZ = this.atk0.z - cosY * 1.2;
      const shellHitX = impX - sinY * (10.8 * TITAN_SCALE);
      const shellHitZ = impZ - cosY * (10.8 * TITAN_SCALE);

      vic.x = lerp(this.vic0.x, impX, skidK) + sinY * (3.2 * postK);
      vic.z = lerp(this.vic0.z, impZ, skidK) + cosY * (3.2 * postK);
      vic.y = lerp(this.vic0.y, 0, skidK);
      vic.yaw = lerpAngle(this.vic0.yaw, wrapAngle(this.stageYaw + Math.PI), skidK);

      if (p < 0.24) {
        const k = smooth(p / 0.24);
        atk.x = lerp(this.atk0.x, coilX, k);
        atk.z = lerp(this.atk0.z, coilZ, k);
        atk.y = lerp(this.atk0.y, 0, k);
        atk.yaw = lerpAngle(this.atk0.yaw, this.stageYaw, k);
        atk.cinePose = { pelvisY: -1.65 * k, squashY: 1 - 0.12 * k, torsoPitch: -0.16 * k, headPitch: -0.24 * k, armLPitch: 0.45 * k, armRPitch: 0.45 * k, jawOpen: 0.68 };
        vic.cinePose = { pelvisY: -1.45 * k, torsoPitch: -0.16 * k, headPitch: -0.22 * k };
      } else if (p < 0.64) {
        const airP = (p - 0.24) / 0.4;
        const sAir = smooth(airP);
        atk.x = lerp(coilX, shellHitX, sAir);
        atk.z = lerp(coilZ, shellHitZ, sAir);
        atk.y = Math.sin(airP * Math.PI) * (18.2 * TITAN_SCALE) + sAir * (6.2 * TITAN_SCALE);
        atk.yaw = this.stageYaw;
        const tuck = Math.sin(airP * Math.PI);
        atk.cinePose = {
          pelvisY: -1.35 * tuck,
          pelvisPitch: 0.42 * tuck,
          pelvisRoll: this.hemiSign * 0.38 * tuck,
          torsoPitch: 0.36 * tuck,
          headPitch: -0.22,
          armLPitch: 0.68,
          armRPitch: 0.68,
          legLPitch: -1.15,
          legRPitch: -1.15,
          jawOpen: 0.45,
        };
        vic.cinePose = { pelvisY: -1.75, pelvisPitch: -0.24 * sAir, torsoPitch: -0.24 * sAir, headPitch: -0.45, jawOpen: 0.68 };
        if (Math.random() < 0.55) {
          this.fx?.burst(atk.x - sinY * 2.5, atk.y + 4.8, atk.z - cosY * 2.5, {
            count: 3,
            colors: [0xffd84a, 0xff7818],
            speed: 15,
            size: 0.85,
            life: 0.38,
          });
        }
      } else {
        const reb = (p - 0.64) / 0.36;
        const sReb = smooth(reb);
        atk.x = lerp(shellHitX, impX - sinY * (13.4 * TITAN_SCALE), sReb);
        atk.z = lerp(shellHitZ, impZ - cosY * (13.4 * TITAN_SCALE), sReb);
        atk.y = (1 - sReb) * (6.2 * TITAN_SCALE) + Math.sin(reb * Math.PI) * 2.2;
        atk.yaw = this.stageYaw;
        atk.cinePose = { pelvisY: -1.35 * (1 - sReb * 0.35), squashY: 0.88 + sReb * 0.12, torsoPitch: -0.06, headPitch: -0.16, jawOpen: 0.72 * (1 - sReb * 0.5) };
        vic.cinePose = { pelvisY: -2.05, squashY: 0.86, pelvisPitch: -0.28, torsoPitch: -0.26, headPitch: -0.34, jawOpen: 0.55 };
      }
    } else if (pm.id === 'skyscraper_suplex') {
      const lockAtkX = this.vic0.x - sinY * (11.1 * TITAN_SCALE);
      const lockAtkZ = this.vic0.z - cosY * (11.1 * TITAN_SCALE);

      if (p < 0.26) {
        const k = smooth(p / 0.26);
        const kTurn = smooth(clamp(p / 0.14, 0, 1));
        const kClose = smooth(clamp((p - 0.06) / 0.2, 0, 1));
        atk.x = lerp(this.atk0.x, lockAtkX, kClose);
        atk.z = lerp(this.atk0.z, lockAtkZ, kClose);
        atk.y = lerp(this.atk0.y, 0, k);
        atk.yaw = lerpAngle(this.atk0.yaw, this.stageYaw, k);

        vic.x = this.vic0.x;
        vic.z = this.vic0.z;
        vic.y = lerp(this.vic0.y, 4.2, kClose);
        vic.yaw = lerpAngle(this.vic0.yaw, wrapAngle(this.stageYaw + Math.PI), kTurn);

        atk.cinePose = {
          pelvisY: -1.65 * k,
          squashY: 1 - 0.1 * k,
          torsoPitch: 0.16 * kClose,
          headPitch: -0.18 * kClose,
          gripPartner: kClose,
          gripHigh: false,
          gripRear: false,
          clawCurl: 1.12,
        };
        vic.cinePose = {
          pelvisY: -0.4 * (1 - k),
          torsoPitch: 0.12,
          armLPitch: 0.45 * k,
          armRPitch: 0.45 * k,
          legLPitch: -0.95 * k,
          legRPitch: -0.95 * k,
          jawOpen: 0.72,
        };
      } else if (p < 0.66) {
        const arcP = smooth((p - 0.26) / 0.4);
        const ang = arcP * Math.PI;
        const horiz = Math.cos(ang) * lerp(11.1 * TITAN_SCALE, 17.6 * TITAN_SCALE, arcP);
        atk.x = lockAtkX;
        atk.z = lockAtkZ;
        atk.y = 0;
        atk.yaw = this.stageYaw;

        vic.x = lockAtkX + sinY * horiz;
        vic.z = lockAtkZ + cosY * horiz;
        vic.y = (1 - arcP) * 4.2 + Math.pow(Math.sin(ang), 0.72) * (23.4 * TITAN_SCALE) + arcP * 2.4;
        vic.yaw = wrapAngle(this.stageYaw + Math.PI);

        const bridgeArch = Math.sin(arcP * Math.PI * 0.86);
        const holdGrip = 1 - smooth(clamp((arcP - 0.42) / 0.2, 0, 1));
        atk.cinePose = {
          pelvisY: -1.25 - bridgeArch * 0.35,
          squashY: 1.06,
          pelvisPitch: -0.48 * bridgeArch,
          torsoPitch: -0.56 * bridgeArch,
          headPitch: 0.28 * bridgeArch,
          armLPitch: -2.42 * arcP,
          armRPitch: -2.42 * arcP,
          foreLPitch: -0.55,
          foreRPitch: -0.55,
          gripPartner: holdGrip,
          gripHigh: false,
          gripRear: false,
          jawOpen: 0.92,
        };
        // Forward somersault (`+1.92 * arcP`): flat plastron faces Yeti below, -7.35u sandwich dome faces the sky above, limbs tucked!
        vic.cinePose = {
          pelvisY: -1.1 * arcP,
          pelvisPitch: 1.92 * arcP,
          torsoPitch: 0.24 * Math.sin(ang),
          armLPitch: 0.58,
          armRPitch: 0.58,
          legLPitch: -1.25,
          legRPitch: -1.25,
          jawOpen: 0.86,
        };
      } else {
        const k3 = smooth((p - 0.66) / 0.34);
        atk.x = lockAtkX;
        atk.z = lockAtkZ;
        atk.y = 0;
        atk.yaw = wrapAngle(this.stageYaw + this.hemiSign * Math.PI * k3);

        const rollUp = smooth(clamp((k3 - 0.28) / 0.72, 0, 1));
        vic.x = lockAtkX - sinY * (17.6 * TITAN_SCALE + 1.6 * k3);
        vic.z = lockAtkZ - cosY * (17.6 * TITAN_SCALE + 1.6 * k3);
        vic.y = lerp(2.4, 0, clamp(k3 * 3.2, 0, 1));
        vic.yaw = wrapAngle(this.stageYaw + Math.PI + this.hemiSign * Math.PI * rollUp);
        atk.cinePose = {
          pelvisY: lerp(-1.35, -0.65, k3),
          squashY: lerp(1.04, 0.95, k3),
          pelvisPitch: lerp(-0.52, 0, k3),
          torsoPitch: lerp(-0.62, 0.24, k3),
          armLPitch: lerp(-2.42, -0.72, k3),
          armRPitch: lerp(-2.42, -0.72, k3),
          foreLPitch: -0.55,
          foreRPitch: -0.55,
          jawOpen: lerp(0.9, 0.42, k3),
        };
        vic.cinePose = {
          pelvisY: lerp(-1.1, -1.8, rollUp),
          squashY: 0.88,
          pelvisPitch: lerp(1.92, 0.26, rollUp),
          torsoPitch: 0.24,
        };
      }
    } else if (pm.id === 'glacier_avalanche_beatdown') {
      // Clean 10.05u Collar-Frame Pounce -> 4-blow 3D Arm-IK chest/jaw mauling flurry advancing 4.2u -> point-blank cryo-beam blast!
      const closeK = smooth(clamp(p / 0.22, 0, 1));
      const flurryU = clamp((p - 0.22) / 0.42, 0, 1);
      const blastK = p > 0.64 ? smooth((p - 0.64) / 0.36) : 0;

      const baseAtkX = this.vic0.x - sinY * (10.9 * TITAN_SCALE);
      const baseAtkZ = this.vic0.z - cosY * (10.9 * TITAN_SCALE);
      const driveDist = flurryU * 4.2;

      atk.x = lerp(this.atk0.x, baseAtkX, closeK) + sinY * driveDist;
      atk.z = lerp(this.atk0.z, baseAtkZ, closeK) + cosY * driveDist;
      atk.y = lerp(this.atk0.y, 0, closeK);
      atk.yaw = lerpAngle(this.atk0.yaw, this.stageYaw, closeK);

      vic.x = this.vic0.x + sinY * (driveDist + blastK * 6.8);
      vic.z = this.vic0.z + cosY * (driveDist + blastK * 6.8);
      vic.y = lerp(this.vic0.y, 0, closeK);
      vic.yaw = lerpAngle(this.vic0.yaw, wrapAngle(this.stageYaw + Math.PI), closeK);

      if (p < 0.22) {
        const drum = Math.sin(p * 56) * closeK;
        atk.cinePose = {
          pelvisY: -0.95 * closeK,
          torsoPitch: -0.22 * closeK,
          headPitch: -0.3 * closeK,
          jawOpen: 0.94 * closeK,
          armLPitch: lerp(-0.35, -1.35, closeK) + drum * 0.45,
          armRPitch: lerp(-0.35, -1.35, closeK) - drum * 0.45,
          armLRoll: -0.45 * closeK,
          armRRoll: 0.45 * closeK,
          foreLPitch: lerp(-0.5, -0.85, closeK),
          foreRPitch: lerp(-0.5, -0.85, closeK),
        };
        vic.cinePose = { pelvisY: -1.65, torsoPitch: -0.18 * closeK, headPitch: -0.22 * closeK };
      } else if (p < 0.64) {
        const swing = Math.sin(flurryU * Math.PI * 4);
        const blowIdx = Math.floor(flurryU * 4);
        if (blowIdx !== this._beatBlowIdx) {
          this._beatBlowIdx = blowIdx;
          this.fx?.burst(lerp(atk.x, vic.x, 0.56), 11.2, lerp(atk.z, vic.z, 0.56), {
            count: 14,
            colors: [0x7ef4ff, 0xffffff, 0xe6456a],
            speed: 21,
            size: 0.78,
            life: 0.42,
            dirX: sinY,
            dirZ: cosY,
          });
          this.camera?.addShake(0.95);
          this.audio?.playImpact(0.92, 'hit');
        }
        const punchEnv = smooth(clamp(flurryU / 0.15, 0, 1)) * (1 - smooth(clamp((flurryU - 0.86) / 0.14, 0, 1)));
        atk.cinePose = {
          pelvisY: -1.35,
          torsoPitch: 0.18,
          torsoYaw: swing * 0.86,
          headPitch: -0.14,
          jawOpen: 0.88,
          punchPartner: punchEnv,
          punchSwing: swing,
        };
        vic.cinePose = {
          pelvisY: -1.75 - Math.abs(swing) * 0.2,
          torsoPitch: -0.22 - Math.abs(swing) * 0.16,
          torsoYaw: -swing * 0.5,
          torsoRoll: swing * 0.24,
          headPitch: -0.35,
          jawOpen: 0.88,
        };
      } else {
        const roarK = smooth(clamp((p - 0.64) / 0.16, 0, 1));
        const settleOut = 1 - smooth(clamp((p - 0.84) / 0.16, 0, 1));
        const roarArm = lerp(-0.42, lerp(-0.95, -1.82, roarK), settleOut);
        atk.cinePose = { pelvisY: lerp(-1.35, -0.75, roarK), torsoPitch: lerp(0.24, 0.14, 1 - settleOut), headPitch: -0.18, headYaw: 0, armLPitch: roarArm, armRPitch: roarArm, jawOpen: 0.28 + 0.76 * settleOut };
        vic.cinePose = { pelvisY: -2.05, pelvisPitch: -0.36, torsoPitch: -0.32 };
        if (p < 0.88) this.setCutsceneBeam(slot, 0x68eeff, 0xffffff, false, 1);
        else this.clearCutsceneBeam(slot);
      }
    } else if (pm.trigger === 'landmark') {
      const comX = lerp(this.atk0.x, this.vic0.x, 0.22);
      const comZ = lerp(this.atk0.z, this.vic0.z, 0.22);
      const rAtk0 = this.entrySep * 0.22;
      const rVic0 = this.entrySep * 0.78;
      const rAtkEnd = 2.45 * TITAN_SCALE;
      const rVicEnd = 11.45 * TITAN_SCALE;

      const bldX = this.landmark ? this.landmark.x : comX + sinY * (18 * TITAN_SCALE);
      const bldZ = this.landmark ? this.landmark.z : comZ + cosY * (18 * TITAN_SCALE);
      const relAtkX = comX - sinY * rAtkEnd;
      const relAtkZ = comZ - cosY * rAtkEnd;
      const relX = comX + sinY * rVicEnd;
      const relZ = comZ + cosY * rVicEnd;
      const impX = lerp(relX, bldX, 0.76);
      const impZ = lerp(relZ, bldZ, 0.76);

      let totalTurn = angleDiff(this.pairYaw, this.stageYaw);
      if (totalTurn * this.hemiSign < Math.PI * 0.68) {
        totalTurn += this.hemiSign * Math.PI * 2;
      }
      if (Math.abs(totalTurn) > Math.PI * 1.45) {
        totalTurn -= Math.sign(totalTurn) * Math.PI * 2;
      }

      if (p < 0.44) {
        const spin = smooth(p / 0.44);
        const curYaw = wrapAngle(this.pairYaw + totalTurn * spin);
        const cSin = Math.sin(curYaw);
        const cCos = Math.cos(curYaw);
        const curRAtk = lerp(rAtk0, rAtkEnd, spin);
        const curRVic = lerp(rVic0, rVicEnd, spin);

        const prevAx = atk.x;
        const prevAz = atk.z;
        atk.x = comX - cSin * curRAtk;
        atk.z = comZ - cCos * curRAtk;
        atk.y = lerp(this.atk0.y, 0, clamp(p * 4, 0, 1));
        atk.vx = (atk.x - prevAx) * 60;
        atk.vz = (atk.z - prevAz) * 60;
        atk.angVel = this.hemiSign * 3.6;
        atk.yaw = lerpAngle(this.atk0.yaw, curYaw, clamp(p * 8, 0, 1));

        // Exact C0 match at spin=0 (atk === atk0, vic === vic0!) and at spin=1 (relAtk, relX/Z, y=6.4)!
        vic.x = comX + cSin * curRVic;
        vic.z = comZ + cCos * curRVic;
        vic.y = lerp(this.vic0.y, 6.4, spin);
        vic.yaw = wrapAngle(curYaw + Math.PI);

        const grabIn = smooth(clamp(p / 0.08, 0, 1));
        const relFade = 1 - smooth(clamp((p - 0.35) / 0.09, 0, 1));
        atk.cinePose = {
          pelvisY: -1.25 * (1 - spin * 0.3),
          pelvisPitch: -0.22 * spin,
          torsoPitch: -0.32 * spin,
          torsoYaw: this.hemiSign * 0.2 * relFade,
          headPitch: -0.26 * spin,
          gripPartner: grabIn * relFade,
          gripHigh: true,
          jawOpen: 0.88,
        };
        vic.cinePose = {
          pelvisPitch: 0.92 * spin,
          pelvisRoll: 0.22 * spin,
          torsoPitch: 0.08 * spin,
          headPitch: -0.92 * spin,
          legLPitch: -0.75 * spin,
          legRPitch: -0.75 * spin,
          jawOpen: 0.88,
        };
      } else {
        const fly = clamp((p - 0.44) / 0.24, 0, 1);
        const sFly = smooth(fly);
        const followK = smooth(clamp((p - 0.44) / 0.16, 0, 1));
        atk.x = relAtkX;
        atk.z = relAtkZ;
        atk.y = 0;
        atk.vx = atk.vz = 0;
        atk.angVel = 0;
        atk.yaw = this.stageYaw;

        vic.x = lerp(relX, impX, sFly);
        vic.z = lerp(relZ, impZ, sFly);
        vic.y = (1 - sFly) * 6.4 + Math.sin(fly * Math.PI) * 3.6;
        vic.yaw = wrapAngle(this.stageYaw + Math.PI + sFly * 0.42 * this.hemiSign);

        atk.cinePose = {
          pelvisY: lerp(-0.88, -1.2, followK),
          torsoPitch: lerp(-0.32, 0.36, followK),
          torsoYaw: -this.hemiSign * 0.24 * followK,
          armLPitch: -0.72,
          armRPitch: -0.72,
          clawCurl: -0.45 * followK,
          jawOpen: 0.76,
        };
        vic.cinePose = { pelvisY: fly >= 0.96 ? -1.85 : 0, pelvisPitch: lerp(0.92, 0.34, sFly), torsoPitch: 0.16, headPitch: lerp(-0.92, 0, sFly) };
      }
    } else if (pm.trigger === 'beam_win') {
      atk.x = this.atk0.x;
      atk.z = this.atk0.z;
      atk.y = lerp(this.atk0.y, 0, clamp(p * 4, 0, 1));
      atk.yaw = lerpAngle(this.atk0.yaw, this.stageYaw, clamp(p * 4, 0, 1));

      const pushK = p >= 0.64 ? smooth((p - 0.64) / 0.36) : 0;
      vic.x = this.vic0.x + sinY * (5.2 * pushK);
      vic.z = this.vic0.z + cosY * (5.2 * pushK);
      vic.y = lerp(this.vic0.y, 0, clamp(p * 4, 0, 1));
      vic.yaw = lerpAngle(this.vic0.yaw, wrapAngle(this.stageYaw + Math.PI), clamp(p * 4, 0, 1));

      const reachFrac = p < 0.64 ? lerp(0.52, 1.0, smooth(p / 0.64)) : 1.0;
      const bOuter =
        atk.spec.id === 'sandwich_tortoise'
          ? 0xffbe2a
          : atk.spec.id === 'boba_basilisk'
            ? 0xb668ff
            : atk.spec.id === 'melon_mint_mantis'
              ? 0x4ee878
              : 0x68eeff;
      const bCore =
        atk.spec.id === 'sandwich_tortoise'
          ? 0xfff8cf
          : atk.spec.id === 'boba_basilisk'
            ? 0xfff0d6
            : atk.spec.id === 'melon_mint_mantis'
              ? 0xf2ffb8
              : 0xffffff;
      if (p < 0.88) this.setCutsceneBeam(slot, bOuter, bCore, false, reachFrac);
      else this.clearCutsceneBeam(slot);

      atk.cinePose = { pelvisY: -0.8, torsoPitch: 0.24, headPitch: -0.22, headYaw: 0, jawOpen: 1.04 };
      vic.cinePose = {
        pelvisY: p >= 0.64 ? -3.5 * pushK - 0.8 * (1 - pushK) : -0.8,
        torsoPitch: p >= 0.64 ? -0.4 : 0.3,
        jawOpen: 0.84,
      };
    }
  }

  _applyClimax() {
    this.climaxApplied = true;
    if (!this.spec || !this.attacker || !this.victim) return;

    const vic = this.victim;
    const atk = this.attacker;

    vic.hp = Math.max(0, vic.hp - this.spec.damage);
    vic.balance = 0;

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
      this.city.damageBuilding(this.landmark, 9999, Math.sin(this.stageYaw), Math.cos(this.stageYaw), vic.x, vic.z);
    }
    if (this.city) {
      this.city.damageArea(vic.x, vic.z, this.spec.trigger === 'apex' ? 7.2 : 5.6, 2, 58);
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
    this.pixel?.triggerFlash(isPhysicalThrow ? 0.42 : 0.85, isTort ? 0xffe498 : isBas ? 0xe6b8ff : isMantis ? 0xd8ffae : 0xc4f8ff);
    this.camera?.addShake(2.3);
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
    this.audio?.playCollapse(1.1);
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
    const rA = enforce3DCityClearance(this.attacker, this.city, { crushAll: true, dirX: dx, dirZ: dz, partner: this.victim, onShift });
    const rV = enforce3DCityClearance(this.victim, this.city, { crushAll: true, dirX: dx, dirZ: dz, partner: this.attacker, onShift });
    if (rA.crushed + rV.crushed > 0 && this._crunchCd <= 0) {
      this._crunchCd = 0.14;
      const hitBld = rV.hitBuilding || rA.hitBuilding;
      this.camera?.addShake(1.12);
      this.audio?.playBuildingCrunch?.(0.96, true);
      this.audio?.playCollapse?.(0.82);
      if (hitBld) this.fx?.dustPlume?.(this.victim.x, this.victim.z, 10, 12.5);
    }
  }

  /** @param {boolean} _snapCamera */
  _finish(_snapCamera) {
    this._pendingBeam = null;
    for (let s = 0; s < 4; s++) this.fx?.setBeam(s, false);
    if (this.attacker) {
      this.attacker.y = 0;
      this.attacker.cinePose = null;
      this.attacker._cineEntryPose = null;
      this.attacker.phase = 'idle';
      if (this.city) enforce3DCityClearance(this.attacker, this.city, { crushAll: true });
      snapGaitFeet(this.attacker);
    }
    if (this.victim) {
      this.victim.y = 0;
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
