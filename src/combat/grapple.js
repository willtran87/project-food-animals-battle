// @ts-check
/** Kaiju Clinch Controller (`src/combat/grapple.js`). @typedef {import('./fighter.js').TitanFighter} TitanFighter */
import { TUNE } from '../core/tune.js';
import { angleDiff, clamp, damp, lerp, wrapAngle } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';
import { getSpeciesClinchPummelLabel } from './tactics.js';
import { braceOrCounterReverseClinch, crushAirborneVictim, emit3DClinchAnchorFx, emitRegripSlamFx, resolveBodyContact as solveBodyContact, startBreathBlastFinisher, stepBreathBlastFinisher, stepBulldozerSlamFinisher, stepMaulFinisher, stepShoveFinisher, surgeDriveClinch } from './contact.js';
import { computeThrowSpinTotal, pickBestThrowLandmark } from '../world/destruction-fx.js';
import { emitGrappleDemolitionFx } from '../world/ruin-fx.js';

const LOCKED_SEP = 9.85 * TITAN_SCALE;

export class GrappleController {
  /** @param {import('./clash.js').CombatResolver} resolver */
  constructor(resolver) {
    this.resolver = resolver;
    this.active = false;
    this.timer = 0;
    this.age = 0;
    /** @type {TitanFighter | null} */
    this.initiator = null;
    /** @type {TitanFighter | null} */
    this.defender = null;

    this.midX = 0;
    this.midZ = 0;
    this.axisYaw = 0;
    this.velX = 0;
    this.velZ = 0;
    this.angVel = 0;
    /** `+1` = initiator dominant, `-1` = defender dominant */
    this.leverage = 0;
    this.surgePhase = 0;
    this.fxTick = 0;
    this.burstTimer = 0.36;
    this.burstIndex = 0;
    this.chestCrush = 0;
    this.initLiftY = 0;
    this.initLiftV = 0;
    this.defLiftY = 0;
    this.defLiftV = 0;
    this._wallCrushCd = 0;

    this.pummelCount = 0;
    this.pummelTimer = 0;
    /** @type {TitanFighter | null} */
    this.pummelActor = null;
    this.pummelIndex = 0;

    /** @type {KB.Building | null} */
    this.targetLandmark = null;

    this.finisherActive = false;
    /** @type {'maul' | 'throw' | 'slam' | 'shove' | 'breath' | null} */
    this.finisherKind = null;
    this.beatPulse = 0;
    this.surgeDriveCd = 0;
    this._whipSteerCd = 0;
    this._prevWishX = 0;
    this._prevWishZ = 0;
    this._lockSep = LOCKED_SEP;
    this._defWrenchOff = 0;
    this.entryFinisherSep = LOCKED_SEP;
    this.pivotVx = 0;
    this.pivotVz = 0;
    /** @type {TitanFighter | null} */
    this.finisherActor = null;
    /** @type {TitanFighter | null} */
    this.finisherVictim = null;
    this.finisherTime = 0;
    this.finisherDur = 0;
    this.finisherStage = 0;
    this.finisherBonus = 1;
    this.throwStartYaw = 0;
    this.throwSpinDir = 1;
    this.pivotX = 0;
    this.pivotZ = 0;

    this._bodyCheckCd = 0;
  }

  get isLocked() {
    return this.active || this.finisherActive;
  }

  reset() {
    this._clearFighters();
    this.active = false;
    this.finisherActive = false;
    this.finisherKind = null;
    this.finisherActor = null;
    this.finisherVictim = null;
    this.initiator = null;
    this.defender = null;
    this.timer = 0;
    this.age = 0;
    this.velX = 0;
    this.velZ = 0;
    this.angVel = 0;
    this.leverage = 0;
    this.pummelCount = 0;
    this.pummelTimer = 0;
    this.pummelActor = null;
    this.chestCrush = 0;
    this.initLiftY = 0;
    this.initLiftV = 0;
    this.defLiftY = 0;
    this.defLiftV = 0;
    this._wallCrushCd = 0;
    this.targetLandmark = null;
    this._bodyCheckCd = 0;
  }

  _clearFighters() {
    this.resolver.fx?.setClinchGauge?.(false);
    if (this.finisherActor) this.resolver.fx?.setBeam(this.finisherActor.slot, false);
    for (const f of [this.initiator, this.defender, this.finisherActor, this.finisherVictim]) {
      if (!f) continue;
      if (f.phase === 'clinch' || f.phase === 'grapple') f.phase = 'idle';
      f.clinchPartner = null;
      f.clinchRole = null;
      f.clinchPose = null;
      f._clinchSkidding = false;
      f.y = 0;
    }
  }

  /** @param {TitanFighter} attacker @param {TitanFighter} defender */
  startClinch(attacker, defender) {
    this.active = true;
    this.finisherActive = false;
    this.finisherKind = null;
    this.timer = 4.0;
    this.age = 0;
    this.initiator = attacker;
    this.defender = defender;
    this.pummelCount = 0;
    this.pummelTimer = 0;
    this.pummelActor = null;
    this.pummelIndex = 0;
    this.burstTimer = 0.56;
    this.burstIndex = 0;
    this.chestCrush = 0.25;

    const dx = defender.x - attacker.x;
    const dz = defender.z - attacker.z;
    const rawDist = Math.hypot(dx, dz);
    this.axisYaw = rawDist > 0.05 ? Math.atan2(dx, dz) : attacker.yaw;
    this.midX = (attacker.x + defender.x) * 0.5;
    this.midZ = (attacker.z + defender.z) * 0.5;
    this._lockSep = clamp(rawDist || LOCKED_SEP, 9.65 * TITAN_SCALE, 10.85 * TITAN_SCALE);
    this._defWrenchOff = angleDiff(wrapAngle(this.axisYaw + Math.PI), defender.yaw);
    const sinY = Math.sin(this.axisYaw);
    const cosY = Math.cos(this.axisYaw);
    this.velX = sinY * 16.5;
    this.velZ = cosY * 16.5;
    this.angVel = (attacker.slot === 0 ? 1 : -1) * 1.85;
    this.leverage = 0.26;
    this.surgePhase = 0;
    this.fxTick = 0;

    attacker.phase = 'clinch';
    defender.phase = 'clinch';
    attacker.currentMove = null;
    defender.currentMove = null;
    attacker.clinchPartner = defender;
    defender.clinchPartner = attacker;
    attacker._contactTarget = defender;
    defender._contactTarget = attacker;
    attacker.clinchRole = 'initiator';
    defender.clinchRole = 'defender';
    attacker.y = 0;
    defender.y = 0;

    const half = this._lockSep * 0.5;
    attacker.x = this.midX - sinY * half;
    attacker.z = this.midZ - cosY * half;
    attacker.yaw = this.axisYaw;
    defender.x = this.midX + sinY * half;
    defender.z = this.midZ + cosY * half;

    attacker.hitFoldTimer = 0.24;
    attacker.hitFoldPitch = 0.22;
    attacker.hitShudder = 0.72;
    attacker.hitShudderX = -sinY;
    attacker.hitShudderZ = -cosY;
    attacker._flinchImpulse = { pitch: 3.4, roll: -1.8, yaw: 1.6 };

    defender.hitFoldTimer = 0.3;
    defender.hitFoldPitch = -0.32;
    defender.hitShudder = 0.92;
    defender.hitShudderX = sinY;
    defender.hitShudderZ = cosY;
    defender._flinchImpulse = { pitch: -4.5, roll: 2.1, yaw: -1.9 };

    attacker.clinchPose = { mode: 'wrestle', t: 0, p: 0, surge: 0.65, leverage: this.leverage, dominance: 0.26, pummelIdx: 0 };
    defender.clinchPose = { mode: 'wrestle', t: 0, p: 0, surge: -0.65, leverage: this.leverage, dominance: -0.26, pummelIdx: 0 };

    const R = this.resolver;
    R.fx?.clashHalo?.(this.midX, 10.6, this.midZ, this.axisYaw, 8.8, 0xffe8a4);
    R.fx?.spawnScar?.(defender.x, defender.z, this.axisYaw, 5.2, 'skid');
    R.fx?.dustPlume?.(this.midX, this.midZ, 10, 11.0);
    R._emitImpact(this.midX, 10.6, this.midZ, 0.11, 1.25, 0xfff2c6, sinY, cosY, attacker, defender);
    R.audio?.playRoar(attacker.spec.id, 0.82);
    R.onCombatCallout?.(
      'KAIJU GRAPPLE TACKLE!',
      'WASD+Space: Surge  |  LMB: Pummel  |  E: Mouth Beam  |  RMB: Hurl  |  F: Slam',
      '#ffe484'
    );
  }

  /** @param {TitanFighter} actor */
  pummel(actor) {
    if (!this.active || !this.initiator || !this.defender) return false;
    if (this.pummelTimer > 0.08) return false;

    if (this.pummelCount >= 2 && this.pummelActor === actor) {
      return this.resolveAction(actor, 'maul');
    }

    const victim = actor === this.initiator ? this.defender : this.initiator;
    const sign = actor === this.initiator ? 1 : -1;
    const samePummeler = this.pummelActor === actor;
    this.pummelActor = actor;
    this.pummelCount = samePummeler ? this.pummelCount + 1 : 1;
    this.pummelIndex = (this.pummelIndex + 1) % 2;
    this.pummelTimer = 0.36;
    this.timer = Math.min(4.4, this.timer + 0.38);

    this.leverage = clamp(this.leverage + sign * 0.26, -1, 1);
    const sinY = Math.sin(actor.yaw);
    const cosY = Math.cos(actor.yaw);
    const latX = cosY;
    const latZ = -sinY;
    const hookSign = this.pummelIndex === 0 ? 1 : -1;

    this.velX += sinY * 12.0 + latX * hookSign * 4.2;
    this.velZ += cosY * 12.0 + latZ * hookSign * 4.2;
    this.angVel += hookSign * 2.55;
    this.chestCrush = 0.56;
    if (victim === this.defender) this.defLiftV = 11.2;
    else this.initLiftV = 11.2;

    const R = this.resolver;
    const pr = victim.receiveHit({
      damage: 36, armorDamage: 26, balanceDamage: 12, knockX: sinY * 3.5, knockZ: cosY * 3.5,
      attackerX: actor.x, attackerZ: actor.z, clockTime: R.clockTime, unblockable: true,
    });
    if (pr.finalDamage) actor.damageDealt += pr.finalDamage;
    if (victim.isAlive && /** @type {KB.ActionPhase} */ (victim.phase) !== 'toppled') {
      victim.phase = 'clinch';
    }

    const moveLabel = getSpeciesClinchPummelLabel(actor, this.pummelIndex);
    if (actor.spec.id === 'melon_mint_mantis') R.hazards?.spawn('mint_acid', victim.x, victim.z, 5.2, 8.5, actor.slot);
    else if (actor.spec.id === 'boba_basilisk') actor.boil = clamp(actor.boil + 6 * TUNE.boilMul, 0, 100);

    emit3DClinchAnchorFx(this, actor, victim, 'pummel');
    R.fx?.spawnScar?.(victim.x, victim.z, actor.yaw, 4.4, 'skid');
    R.fx?.dustPlume?.(victim.x, victim.z, 6, 8.5);
    const pHs = 0.055 * TUNE.hitstopMul;
    actor.hitstopTimer = Math.max(actor.hitstopTimer || 0, pHs);
    victim.hitstopTimer = Math.max(victim.hitstopTimer || 0, pHs);
    R.camera?.addShake(R.isPlayerParticipant(actor, victim) ? 0.88 : 0.24);
    R.audio?.playImpact(0.88, 'hit');
    R.onCombatCallout?.(moveLabel, `Clinch Pummel ${this.pummelCount}/3 — +26% Leverage!`, '#ffd86b');
    return true;
  }

  /** @param {TitanFighter} actor @param {number} [amt=0.14] */
  pushLeverage(actor, amt = 0.14) {
    if (!this.active || !this.initiator || !this.defender) return;
    const sign = actor === this.initiator ? 1 : -1;
    this.leverage = clamp(this.leverage + sign * amt, -1, 1);
    const sinY = Math.sin(this.axisYaw);
    const cosY = Math.cos(this.axisYaw);
    this.velX += sinY * sign * 4.2;
    this.velZ += cosY * sign * 4.2;
    this.angVel += sign * 1.4;
  }

  /** @param {TitanFighter} actor @param {number} wishX @param {number} wishZ */
  surgeDrive(actor, wishX, wishZ) {
    return surgeDriveClinch(this, actor, wishX, wishZ);
  }

  /** @param {TitanFighter} actor */
  braceOrReverse(actor) {
    return braceOrCounterReverseClinch(this, actor);
  }

  /**
   * @param {TitanFighter} actor
   * @param {'maul' | 'throw' | 'slam' | 'shove' | 'breath'} choice
   */
  resolveAction(actor, choice) {
    if (!this.active || !this.initiator || !this.defender) return false;
    const victim = actor === this.initiator ? this.defender : this.initiator;
    const R = this.resolver;

    const actorDom = actor === this.initiator ? this.leverage : -this.leverage;
    const bonus = clamp(1 + Math.max(0, actorDom) * 0.32, 0.9, 1.35);

    const dirX = Math.sin(actor.yaw);
    const dirZ = Math.cos(actor.yaw);

    if (choice === 'throw') {
      const bld = pickBestThrowLandmark(R.city, victim.x, victim.z, 21.5);
      if (bld && R.onPowerMoveTrigger) {
        for (let s = 0; s < 4; s++) R.fx?.setTelegraph?.(s, false, 0, 0, 0, 1, 'ring');
        R.fx?.setClinchGauge?.(false);
        R.onPowerMoveTrigger(actor, victim, 'landmark', bld);
        for (const f of [this.initiator, this.defender, this.finisherActor, this.finisherVictim]) {
          if (!f) continue;
          f.clinchPartner = null;
          f.clinchRole = null;
          f.clinchPose = null;
        }
        this.active = false;
        this.finisherActive = false;
        this.initiator = null;
        this.defender = null;
        return true;
      }
    }

    this.active = false;
    this.finisherActive = true;
    R.fx?.setClinchGauge?.(false);
    this.finisherKind = choice;
    this.finisherActor = actor;
    this.finisherVictim = victim;
    this.finisherTime = 0;
    this.finisherStage = 0;
    this.finisherBonus = bonus;
    const envTarget = this.targetLandmark;
    this.targetLandmark = null;

    actor.phase = 'grapple';
    this.entryFinisherSep = clamp(Math.hypot(victim.x - actor.x, victim.z - actor.z) || LOCKED_SEP, 9.25 * TITAN_SCALE, 10.65 * TITAN_SCALE);
    this.pivotVx = this.velX * 0.35;
    this.pivotVz = this.velZ * 0.35;
    actor.vx = actor.vz = victim.vx = victim.vz = 0;
    this.throwStartYaw = Math.atan2(victim.x - actor.x, victim.z - actor.z);
    this.throwSpinDir = actor.slot === 0 ? 1 : -1;
    this.throwSpinTotal = computeThrowSpinTotal(this.throwStartYaw, envTarget, actor.x, actor.z, this.throwSpinDir);
    this.pivotX = actor.x;
    this.pivotZ = actor.z;

    if (choice === 'maul') {
      this.finisherDur = 0.78;
      const mr = victim.receiveHit({
        damage: Math.round(38 * bonus), armorDamage: Math.round(26 * bonus), balanceDamage: 8, knockX: dirX * 2, knockZ: dirZ * 2,
        attackerX: actor.x, attackerZ: actor.z, clockTime: R.clockTime, unblockable: true,
      });
      if (mr.finalDamage) actor.damageDealt += mr.finalDamage;
      if (victim.isAlive && victim.phase !== 'toppled') victim.phase = 'grapple';
      actor.clinchPose = { mode: 'maul_atk', t: 0, p: 0, surge: 1, leverage: actorDom, dominance: bonus };
      victim.clinchPose = { mode: 'maul_vic', t: 0, p: 0, surge: -1, leverage: actorDom, dominance: bonus };
      R.fx?.burst(lerp(actor.x, victim.x, 0.58), 11.4, lerp(actor.z, victim.z, 0.58), {
        count: 13,
        colors: [actor.spec.themeColor, 0xffffff, 0xffd86b],
        speed: 19,
        size: 0.72,
        life: 0.45,
        dirX,
        dirZ,
      });
      R.camera?.addShake(0.9);
      R.audio?.playImpact(0.9, 'hit');
      R.onCombatCallout?.('SAVAGE CLINCH MAUL!', `${actor.spec.name} tears into ${victim.spec.name}!`, '#ffb84d');
      return true;
    }

    if (choice === 'throw') {
      victim.phase = 'grapple';
      this.finisherDur = 1.14;
      actor.clinchPose = { mode: 'throw_atk', t: 0, p: 0, surge: 1, leverage: actorDom, dominance: bonus };
      victim.clinchPose = { mode: 'throw_vic', t: 0, p: 0, surge: -1, leverage: actorDom, dominance: bonus };
      R.audio?.playRoar(actor.spec.id, 0.95);
      R.camera?.addShake(0.68);
      R.onCombatCallout?.('ROTATIONAL KAIJU HURL!', `${actor.spec.name} hoists 60,000 tons airborne!`, '#ffd86b');
      return true;
    }

    if (choice === 'slam') {
      victim.phase = 'grapple';
      this.finisherDur = 0.86;
      actor.clinchPose = { mode: 'slam_atk', t: 0, p: 0, surge: 1, leverage: actorDom, dominance: bonus };
      victim.clinchPose = { mode: 'slam_vic', t: 0, p: 0, surge: -1, leverage: actorDom, dominance: bonus };
      R.audio?.playRoar(actor.spec.id, 0.92);
      R.audio?.playGrappleWrench?.(1.1);
      R.camera?.addShake(0.75);
      return true;
    }

    if (choice === 'breath') {
      return startBreathBlastFinisher(this, actor, victim, actorDom, bonus);
    }

    victim.phase = 'grapple';
    this.finisherDur = 0.46;
    actor.clinchPose = { mode: 'shove_atk', t: 0, p: 0, surge: 1, leverage: actorDom, dominance: bonus };
    victim.clinchPose = { mode: 'shove_vic', t: 0, p: 0, surge: -1, leverage: actorDom, dominance: bonus };
    return true;
  }

  /** @param {number} dt */
  update(dt) {
    if (this._bodyCheckCd > 0) this._bodyCheckCd = Math.max(0, this._bodyCheckCd - dt);

    if (this.finisherActive) {
      this._stepFinisher(dt);
      return;
    }
    if (!this.active || !this.initiator || !this.defender) return;

    const init = this.initiator;
    const def = this.defender;
    if (!init.isAlive || !def.isAlive || init.phase === 'toppled' || def.phase === 'toppled') {
      this.reset();
      return;
    }

    this.age += dt;
    this.timer -= dt;
    if (this.pummelTimer > 0) this.pummelTimer = Math.max(0, this.pummelTimer - dt);
    if (this.surgeDriveCd > 0) this.surgeDriveCd = Math.max(0, this.surgeDriveCd - dt);
    if (this._whipSteerCd > 0) this._whipSteerCd = Math.max(0, this._whipSteerCd - dt);
    if (this._wallCrushCd > 0) this._wallCrushCd = Math.max(0, this._wallCrushCd - dt);
    if (init._regripFxCd > 0) init._regripFxCd = Math.max(0, init._regripFxCd - dt);
    if (def._regripFxCd > 0) def._regripFxCd = Math.max(0, def._regripFxCd - dt);
    this.chestCrush = Math.max(0, this.chestCrush - dt * 2.2);
    this.beatPulse = Math.max(0, this.beatPulse - dt * 4.5);

    emitRegripSlamFx(this, init, def);
    emitRegripSlamFx(this, def, init);

    const sinY = Math.sin(this.axisYaw);
    const cosY = Math.cos(this.axisYaw);
    const latX = cosY;
    const latZ = -sinY;
    const initLatPre = init.clinchWishX * latX + init.clinchWishZ * latZ;
    const R = this.resolver;

    // 1. Pose-to-pose struggle exchanges (every 0.72s)
    this.burstTimer -= dt;
    if (this.burstTimer <= 0 && this.pummelTimer <= 0) {
      this.burstTimer = 0.7 + (this.burstIndex % 2) * 0.1;
      const bType = this.burstIndex % 4;
      this.burstIndex++;
      const domSign = this.leverage >= -0.05 ? 1 : -1;
      const steerSpinSign = Math.abs(initLatPre) > 0.2 ? Math.sign(initLatPre) : bType === 0 ? 1 : -1;

      if (bType === 0 || bType === 2) {
        const wSign = steerSpinSign;
        this.angVel += wSign * 3.6;
        this.velX += latX * wSign * 8.8 + sinY * domSign * 7.2;
        this.velZ += latZ * wSign * 8.8 + cosY * domSign * 7.2;
        this.beatPulse = 0.85;
        init._flinchImpulse = { pitch: 2.0, roll: wSign * 3.2, yaw: -wSign * 2.8 };
        def._flinchImpulse = { pitch: -2.2, roll: -wSign * 3.2, yaw: wSign * 2.8 };
        init.hitShudder = Math.max(init.hitShudder, 0.5);
        def.hitShudder = Math.max(def.hitShudder, 0.5);
        R.audio?.playGrappleWrench?.(0.85);
      } else if (bType === 1) {
        this.velX += sinY * domSign * 18.5;
        this.velZ += cosY * domSign * 18.5;
        this.angVel += steerSpinSign * 2.2;
        this.chestCrush = 0.72;
        this.beatPulse = 1.0;
        const pushed = domSign > 0 ? def : init;
        if (pushed === def) this.defLiftV = 12.2;
        else this.initLiftV = 12.2;
        pushed.hitFoldTimer = 0.28;
        pushed.hitFoldPitch = -0.38;
        pushed.hitShudder = 0.82;
        R.fx?.spawnScar?.(pushed.x, pushed.z, this.axisYaw, 5.4, 'skid');
        R.audio?.playGrappleWrench?.(1.05);
      } else {
        this.chestCrush = 0.68;
        this.beatPulse = 1.0;
        this.angVel += (init.slot === 0 ? -1 : 1) * 2.8;
        init._flinchImpulse = { pitch: -2.9, roll: 2.2, yaw: -1.8 };
        def._flinchImpulse = { pitch: -3.2, roll: -2.2, yaw: 1.8 };
        R.fx?.clashHalo?.(this.midX, 12.2, this.midZ, this.axisYaw, 6.8, 0xffe8a4);
        R.fx?.burst(this.midX, 12.2, this.midZ, {
          count: 11,
          colors: [0xffffff, init.spec.themeColor, def.spec.themeColor],
          speed: 18,
          size: 0.7,
          life: 0.42,
        });
        R.camera?.addShake(0.58);
        R.audio?.playImpact(0.68, 'braced');
      }
    }

    // 2. Live WASD/AI bull-rush & steering whip-torque
    const initFwd = init.clinchWishX * sinY + init.clinchWishZ * cosY;
    const initLat = init.clinchWishX * latX + init.clinchWishZ * latZ;
    const defFwd = -(def.clinchWishX * sinY + def.clinchWishZ * cosY);
    const defLat = def.clinchWishX * latX + def.clinchWishZ * latZ;

    const wishDelta = Math.hypot(init.clinchWishX - this._prevWishX, init.clinchWishZ - this._prevWishZ);
    const wishLen = Math.hypot(init.clinchWishX, init.clinchWishZ);
    if (wishDelta > 0.42 && wishLen > 0.25 && this._whipSteerCd <= 0) {
      this._whipSteerCd = 0.18;
      this.velX += init.clinchWishX * 8.4;
      this.velZ += init.clinchWishZ * 8.4;
      this.angVel += clamp(initLat * 2.6, -2.8, 2.8);
      this.chestCrush = Math.max(this.chestCrush, 0.62);
      this.beatPulse = Math.max(this.beatPulse, 0.75);
      def._flinchImpulse = { pitch: -1.8 * initFwd, roll: initLat * 2.4, yaw: -initLat * 2.0 };
      R.camera?.addKick?.(init.clinchWishX * 0.45, init.clinchWishZ * 0.45, -0.22, 0.65);
      R.audio?.playGrappleWrench?.(0.72);
    }
    this._prevWishX = init.clinchWishX;
    this._prevWishZ = init.clinchWishZ;

    const initMass = init.spec.weightTons / 60000;
    const defMass = def.spec.weightTons / 60000;
    const netAxial = initFwd * initMass * 1.25 - defFwd * defMass * 0.85;
    const netSpin = (initLat * 1.25 - defLat * 0.85) * 2.75;

    this.leverage = clamp(this.leverage + (initFwd - defFwd * 0.82) * 0.68 * dt, -1, 1);

    const speedPre = Math.hypot(this.velX, this.velZ);
    const activeSteerBoost = wishLen > 0.25 ? 1.8 : 0;
    this.surgePhase += dt * (4.2 + activeSteerBoost + speedPre * 0.22 + Math.abs(this.angVel) * 0.8);
    const surgeOsc = Math.sin(this.surgePhase);
    const wrenchOsc = Math.cos(this.surgePhase * 0.78);

    const hipWaveX = latX * wrenchOsc * 3.4 + sinY * surgeOsc * 3.2;
    const hipWaveZ = latZ * wrenchOsc * 3.4 + cosY * surgeOsc * 3.2;
    const targetVx = sinY * (netAxial * 19.5 + this.leverage * 5.2) + latX * (initLat + defLat) * 7.6 + hipWaveX;
    const targetVz = cosY * (netAxial * 19.5 + this.leverage * 5.2) + latZ * (initLat + defLat) * 7.6 + hipWaveZ;
    this.velX = damp(this.velX, targetVx, 2.45, dt);
    this.velZ = damp(this.velZ, targetVz, 2.45, dt);
    const spinTarget = clamp(netSpin + (Math.abs(initLatPre) > 0.2 ? 0 : wrenchOsc * 0.78), -3.6, 3.6);
    this.angVel = damp(this.angVel, spinTarget, 3.4, dt);

    this.midX += this.velX * dt;
    this.midZ += this.velZ * dt;
    this.axisYaw = wrapAngle(this.axisYaw + this.angVel * dt);

    const nSin = Math.sin(this.axisYaw);
    const nCos = Math.cos(this.axisYaw);
    this._lockSep = damp(this._lockSep, LOCKED_SEP, 20, dt);
    this._defWrenchOff = damp(this._defWrenchOff, 0, 18, dt);
    const dynamicHalf = (this._lockSep - this.chestCrush * 0.16) * 0.5;

    const prevIx = init.x;
    const prevIz = init.z;
    const prevIyaw = init.yaw;
    const prevDx = def.x;
    const prevDz = def.z;
    const prevDyaw = def.yaw;

    if (this.initLiftY > 0 || this.initLiftV > 0) {
      this.initLiftV -= 34 * dt;
      this.initLiftY += this.initLiftV * dt;
      if (this.initLiftY <= 0) {
        this.initLiftY = 0;
        this.initLiftV = 0;
        R.fx?.ring(init.x, init.z, 1.3, 7.6, def.spec.themeColor, 0.34);
        R.fx?.dustPlume?.(init.x, init.z, 7, 8.8);
        R.camera?.addKick?.(0, 0, -0.65, 1.3);
        R.audio?.playFootstep?.(1.3);
      }
    }
    if (this.defLiftY > 0 || this.defLiftV > 0) {
      this.defLiftV -= 34 * dt;
      this.defLiftY += this.defLiftV * dt;
      if (this.defLiftY <= 0) {
        this.defLiftY = 0;
        this.defLiftV = 0;
        R.fx?.ring(def.x, def.z, 1.3, 7.6, init.spec.themeColor, 0.34);
        R.fx?.dustPlume?.(def.x, def.z, 7, 8.8);
        R.camera?.addKick?.(0, 0, -0.65, 1.3);
        R.audio?.playFootstep?.(1.3);
      }
    }

    init.x = this.midX - nSin * dynamicHalf;
    init.z = this.midZ - nCos * dynamicHalf;
    init.y = this.initLiftY;
    init.yaw = this.axisYaw;

    def.x = this.midX + nSin * dynamicHalf;
    def.z = this.midZ + nCos * dynamicHalf;
    def.y = this.defLiftY;
    def.yaw = wrapAngle(this.axisYaw + Math.PI + this._defWrenchOff);

    if (R.city) {
      const b0 = { x: init.x, z: init.z, radius: init.spec.radius, slot: init.slot };
      const b1 = { x: def.x, z: def.z, radius: def.spec.radius, slot: init.slot };
      const d0 = R.city.resolveBody(b0, 3, 140, init);
      const d1 = R.city.resolveBody(b1, 3, 140, init);
      const corrX = (b0.x - init.x + (b1.x - def.x)) * 0.5;
      const corrZ = (b0.z - init.z + (b1.z - def.z)) * 0.5;
      this.midX += corrX;
      this.midZ += corrZ;
      init.x += corrX;
      init.z += corrZ;
      def.x += corrX;
      def.z += corrZ;
      if (d0 || d1) {
        const hitBld = d1 || d0;
        const pinned = d1 ? def : init;
        const driver = pinned === def ? init : def;
        emitGrappleDemolitionFx(R, hitBld, driver, pinned, pinned.x, pinned.z, 'GRAPPLE CRUSH!!');
        if (hitBld && hitBld.tier >= 2 && this._wallCrushCd <= 0) {
          this._wallCrushCd = 0.75;
          pinned.hp = Math.max(1, pinned.hp - 105);
          pinned.balance = clamp(pinned.balance + 32 * TUNE.staggerMul, 0, pinned.spec.maxBalance);
          pinned.wallSplatTimer = 0.45;
          driver.boil = clamp(driver.boil + 20 * TUNE.boilMul, 0, 100);
          R.fx?.clashHalo?.(pinned.x, 10.5, pinned.z, driver.yaw, 10.5, driver.spec.themeColor);
          R._emitImpact(pinned.x, 10.5, pinned.z, 0.16, 1.55, driver.spec.themeColor, Math.sin(driver.yaw), Math.cos(driver.yaw), driver, pinned);
          R.onCombatCallout?.('SKYSCRAPER GRAPPLE CRUSH!', `${driver.spec.name} slams ${pinned.spec.name} through concrete!`, '#ff9e4a');
        }
      }
    }

    const invDt = 1 / Math.max(0.001, dt);
    init.vx = (init.x - prevIx) * invDt;
    init.vz = (init.z - prevIz) * invDt;
    init.angVel = wrapAngle(init.yaw - prevIyaw) * invDt;
    def.vx = (def.x - prevDx) * invDt;
    def.vz = (def.z - prevDz) * invDt;
    def.angVel = wrapAngle(def.yaw - prevDyaw) * invDt;

    const axialPushSpd = this.velX * nSin + this.velZ * nCos;
    init._clinchSkidding = axialPushSpd < -15.5;
    def._clinchSkidding = axialPushSpd > 15.5;

    init.contactStrain = 1.0;
    def.contactStrain = 1.0;

    if (this.pummelTimer > 0 && this.pummelActor) {
      const pp = 1 - this.pummelTimer / 0.36;
      const initIsAtk = this.pummelActor === init;
      init.clinchPose = { mode: initIsAtk ? 'pummel_atk' : 'pummel_vic', t: this.age, p: pp, surge: surgeOsc, wrench: wrenchOsc, beatPulse: this.beatPulse, leverage: this.leverage, dominance: this.leverage, pummelIdx: this.pummelIndex };
      def.clinchPose = { mode: initIsAtk ? 'pummel_vic' : 'pummel_atk', t: this.age, p: pp, surge: -surgeOsc, wrench: -wrenchOsc, beatPulse: -this.beatPulse, leverage: this.leverage, dominance: -this.leverage, pummelIdx: this.pummelIndex };
    } else {
      const pNorm = clamp(this.age / 4.0, 0, 1);
      const wBeat = this.burstIndex % 4;
      const bProg = clamp(1 - this.burstTimer / 0.78, 0, 1);
      const initRole = this.leverage >= -0.05 ? 1 : -1;
      init.clinchPose = { mode: 'wrestle', t: this.age, p: pNorm, surge: surgeOsc, wrench: wrenchOsc, beatPulse: this.beatPulse, wrestleBeat: wBeat, beatProg: bProg, roleSign: initRole, leverage: this.leverage, dominance: this.leverage, pummelIdx: 0 };
      def.clinchPose = { mode: 'wrestle', t: this.age, p: pNorm, surge: -surgeOsc, wrench: -wrenchOsc, beatPulse: -this.beatPulse, wrestleBeat: wBeat, beatProg: bProg, roleSign: -initRole, leverage: this.leverage, dominance: -this.leverage, pummelIdx: 0 };
    }

    const domVictim = this.leverage >= 0 ? def : init;
    const domDriver = this.leverage >= 0 ? init : def;
    this.targetLandmark = pickBestThrowLandmark(R.city, domVictim.x, domVictim.z, 21.5, true);
    const pushYaw = this.targetLandmark
      ? Math.atan2(this.targetLandmark.x - this.midX, this.targetLandmark.z - this.midZ)
      : domDriver.yaw;
    const gaugeHex = this.targetLandmark ? 0xff622e : domDriver.spec.themeColor;
    R.fx?.setClinchGauge?.(true, this.midX, this.midZ, pushYaw, gaugeHex, Math.abs(this.leverage));

    this.fxTick += dt;
    if (this.fxTick >= 0.18) {
      this.fxTick = 0;
      const moveSpd = Math.hypot(this.velX, this.velZ);
      emit3DClinchAnchorFx(this, init, def, 'grind');
      if (moveSpd > 2.6 || Math.abs(this.angVel) > 0.55) {
        const pushed = netAxial >= 0 ? def : init;
        R.fx?.spawnScar?.(pushed.x, pushed.z, this.axisYaw, 4.2, 'skid');
        R.fx?.dustPlume?.(pushed.x, pushed.z, 4, 7.2);
        R.camera?.addShake(0.24);
      }
    }

    if (this.leverage <= -0.82 && this.age > 0.45) {
      R.onCombatCallout?.('GRAPPLE REVERSAL!', `${def.spec.name} breaks the lock!`, '#7ef4ff');
      this.resolveAction(def, 'shove');
      return;
    }

    if (this.timer <= 0) {
      const winner = this.leverage >= -0.05 ? init : def;
      this.resolveAction(winner, 'shove');
    }
  }

  /** @param {number} dt */
  _stepFinisher(dt) {
    const actor = this.finisherActor;
    const victim = this.finisherVictim;
    const R = this.resolver;
    if (!actor || !victim || !actor.isAlive) {
      this._endFinisher();
      return;
    }

    this.finisherTime += dt;
    const p = clamp(this.finisherTime / Math.max(0.1, this.finisherDur), 0, 1);
    const bonus = this.finisherBonus;

    if (this.finisherKind === 'maul') {
      stepMaulFinisher(this, actor, victim, p, dt);
      if (p >= 1) {
        this._endFinisher(0.42, 0.52);
      }
      return;
    }

    if (this.finisherKind === 'slam') {
      stepBulldozerSlamFinisher(this, actor, victim, p, dt);
      if (p >= 1) this._endFinisher(0.32, 0.65);
      return;
    }

    if (this.finisherKind === 'breath') {
      stepBreathBlastFinisher(this, actor, victim, p, dt);
      if (p >= 1) this._endFinisher(0.34, 0.58);
      return;
    }

    if (this.finisherKind === 'throw') {
      // CoM counterweight + centrifugal horizontal hammer-throw:
      this.pivotX += this.pivotVx * dt;
      this.pivotZ += this.pivotVz * dt;
      this.pivotVx = damp(this.pivotVx, 0, 9, dt);
      this.pivotVz = damp(this.pivotVz, 0, 9, dt);
      const startSin = Math.sin(this.throwStartYaw);
      const startCos = Math.cos(this.throwStartYaw);
      const rAtk0 = this.entryFinisherSep * 0.22;
      const rVic0 = this.entryFinisherSep * 0.78;
      const comX = this.pivotX + startSin * rAtk0;
      const comZ = this.pivotZ + startCos * rAtk0;
      const totalSpin = this.throwSpinTotal || Math.PI * this.throwSpinDir;
      if (p < 0.24) {
        const lp = p / 0.24;
        const yaw = this.throwStartYaw;
        const rAtk = lerp(rAtk0, 2.55 * TITAN_SCALE, lp);
        const rVic = lerp(rVic0, 11.4 * TITAN_SCALE, lp);
        actor.x = comX - startSin * rAtk;
        actor.z = comZ - startCos * rAtk;
        actor.yaw = yaw;
        victim.x = comX + startSin * rVic;
        victim.z = comZ + startCos * rVic;
        victim.y = lp * 4.2;
        victim.yaw = wrapAngle(yaw + Math.PI);
      } else if (p < 0.72) {
        const sp = (p - 0.24) / 0.48;
        const spinU = sp < 0.44 ? (sp / 0.44) * 0.5 : sp < 0.62 ? 0.5 + ((sp - 0.44) / 0.18) * 0.08 : 0.58 + Math.pow((sp - 0.62) / 0.38, 1.35) * 0.42;
        const yaw = wrapAngle(this.throwStartYaw + totalSpin * spinU);
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        const prevAx = actor.x;
        const prevAz = actor.z;
        const prevAy = actor.yaw;
        actor.x = comX - sinY * (2.55 * TITAN_SCALE);
        actor.z = comZ - cosY * (2.55 * TITAN_SCALE);
        actor.vx = (actor.x - prevAx) / Math.max(0.001, dt);
        actor.vz = (actor.z - prevAz) / Math.max(0.001, dt);
        actor.yaw = yaw;
        actor.angVel = wrapAngle(yaw - prevAy) / Math.max(0.001, dt);

        const hangArc = sp < 0.44 ? Math.sin((sp / 0.44) * Math.PI * 0.5) : sp < 0.64 ? 1.0 : Math.cos(((sp - 0.64) / 0.36) * Math.PI * 0.5);
        const rVic = lerp(11.4 * TITAN_SCALE, 14.4 * TITAN_SCALE, clamp(sp * 1.45, 0, 1));
        victim.x = comX + sinY * rVic;
        victim.z = comZ + cosY * rVic;
        victim.y = 4.2 * (1 - sp) + hangArc * 6.4;
        victim.yaw = wrapAngle(yaw + Math.PI);
        if (sp >= 0.30) crushAirborneVictim(R, victim, sinY, cosY, actor);
      } else {
        const endYaw = wrapAngle(this.throwStartYaw + totalSpin);
        const sinY = Math.sin(endYaw);
        const cosY = Math.cos(endYaw);
        actor.x = comX - sinY * (2.55 * TITAN_SCALE);
        actor.z = comZ - cosY * (2.55 * TITAN_SCALE);
        actor.vx = actor.vz = 0;
        actor.yaw = endYaw;
        actor.angVel = 0;

        if (this.finisherStage === 0) {
          this.finisherStage = 1;
          victim.y = 0;
          const body = { x: victim.x, z: victim.z, radius: victim.spec.radius, slot: actor.slot };
          R.city?.resolveBody(body, 3, 220, actor);
          victim.x = body.x;
          victim.z = body.z;

          const tr = victim.receiveHit({
            damage: Math.round(148 * bonus), armorDamage: Math.round(104 * bonus), balanceDamage: Math.round(52 * bonus),
            knockX: sinY * 29, knockZ: cosY * 29, attackerX: actor.x, attackerZ: actor.z, clockTime: R.clockTime, unblockable: true,
          });
          if (tr.finalDamage) actor.damageDealt += tr.finalDamage;
          if (victim.isAlive && victim.phase !== 'toppled') victim.phase = 'grapple';
          actor.boil = clamp(actor.boil + 20 * TUNE.boilMul, 0, 100);
          const nearB = R.city?.findNearestIntactBuilding?.(victim.x, victim.z, 12) || null;
          const nearK = nearB?.kind || 'concrete';
          const hitBays = R.city?.damageArea(victim.x, victim.z, 8.4, 3, 155, actor.slot) || 0;
          if (hitBays > 0) emitGrappleDemolitionFx(R, nearB, actor, victim, victim.x, victim.z, 'THROW IMPACT!!', nearK);
          R.fx?.spawnScar?.(victim.x, victim.z, endYaw, 9.2, 'crater');
          R._emitImpact(victim.x, 4.5, victim.z, 0.21, 1.95, actor.spec.themeColor, sinY, cosY, actor, victim);
        } else {
          victim.y = 0;
          victim.x += victim.knockVx * dt;
          victim.z += victim.knockVz * dt;
          victim.knockVx = damp(victim.knockVx, 0, 5.5, dt);
          victim.knockVz = damp(victim.knockVz, 0, 5.5, dt);
          R._resolveCityCollision(victim);
        }
      }

      actor.clinchPose = { mode: 'throw_atk', t: this.finisherTime, p, surge: 1, leverage: 1, dominance: bonus };
      victim.clinchPose = { mode: 'throw_vic', t: this.finisherTime, p, surge: -1, leverage: -1, dominance: bonus };

      if (p >= 1) {
        this._endFinisher(0.36, 0.62);
      }
      return;
    }

    stepShoveFinisher(this, actor, victim, p, dt);
    if (p >= 1) {
      this._endFinisher(0.22, 0.54);
    }
  }

  /** @param {number} [actorRecov=0.35] @param {number} [vicRecov=0.55] */
  _endFinisher(actorRecov = 0.35, vicRecov = 0.55) {
    if (this.finisherActor) this.resolver.fx?.setBeam(this.finisherActor.slot, false);
    for (const [f, rec] of /** @type {Array<[TitanFighter | null, number]>} */ ([
      [this.finisherActor, actorRecov],
      [this.finisherVictim, vicRecov],
    ])) {
      if (!f) continue;
      f.y = 0;
      f.clinchPose = null;
      f.clinchPartner = null;
      f.clinchRole = null;
      f._clinchSkidding = false;
      if (f.isAlive && f.phase === 'grapple') {
        f.phase = 'recovery';
        f.phaseTime = 0;
        f.phaseDur = rec;
      }
    }
    this.finisherActive = false;
    this.finisherKind = null;
    this.finisherActor = null;
    this.finisherVictim = null;
    this.initiator = null;
    this.defender = null;
  }

  /** @param {TitanFighter} a @param {TitanFighter} b */
  resolveBodyContact(a, b) {
    solveBodyContact(this, a, b);
  }
}
