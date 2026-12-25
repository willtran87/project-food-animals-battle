// @ts-check
/**
 * Isometric TitanFighter Runtime Entity (`src/combat/fighter.js`).
 */
import { TUNE } from '../core/tune.js';
import { angleDiff, clamp, damp, rotateToward, wrapAngle } from '../core/util.js';
import { TITAN_SCALE, beginFighterDefeat, stepDeadFighterKinematics } from '../titans/defeat.js';
import { prepareSmartSurgeDash, stepActionPhaseKinematics, stepNeutralLocomotion, stepPadLaunchArc, stepSurgeDashLocomotion } from './locomotion.js';
import { ensureTacticalMoves, getAnatomyBreakMods, tryTellFeintDash, tryToppleWakeupOption } from './tactics.js';

export class TitanFighter {
  /** @param {number} slot @param {KB.TitanSpec} spec @param {any} [rig=null] */
  constructor(slot, spec, rig = null) {
    ensureTacticalMoves(spec);
    this.slot = slot;
    this.spec = spec;
    this.rig = rig;

    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.vx = 0;
    this.vz = 0;
    this.knockVx = 0;
    this.knockVz = 0;
    this.yaw = 0;
    this.angVel = 0;
    this._turnVel = 0;
    /** @type {number | null} */
    this._moveAimYaw = null;
    this.victoryActive = false;
    this.victoryTime = 0;
    /** @type {number | null} */
    this._victoryHeroYaw = null;

    this.hp = spec.maxHp;
    /** Share of each blow this titan feels, set by the difficulty */
    this.hurtMul = 1;
    /** Health no blow can take: 1 in practice */
    this.hpFloor = 0;
    this.stamina = spec.maxStamina;
    this.staminaDelay = 0;
    this.balance = 0;
    this.boil = 24;

    /** @type {KB.ActionPhase} */
    this.phase = 'idle';
    this.phaseTime = 0;
    this.phaseDur = 0;
    /** @type {KB.MoveSpec | null} */
    this.currentMove = null;
    this.moveHitConfirmed = false;
    this._hitMask = 0;
    this._areaSmashed = false;
    this.projectileSpawned = false;
    this.slashSpawned = false;
    this.whiffQuakeDone = false;
    this.windupCuePlayed = false;
    this.riposteTimer = 0;
    this.momentum = 0;
    this.parryFlashTimer = 0;
    this.hitFlashTimer = 0;
    this.hitstopTimer = 0;
    this.recoilTimer = 0;
    this.wallSplatTimer = 0;

    this.braceStartedAt = -99;
    this.heaveDirX = 0;
    this.heaveDirZ = 0;
    this.heaveRecovering = false;

    this.clinchPartner = /** @type {TitanFighter | null} */ (null);
    this.clinchRole = /** @type {'initiator' | 'defender' | null} */ (null);
    this.clinchWishX = 0;
    this.clinchWishZ = 0;
    /** @type {any} */
    this.clinchPose = null;

    this.contactStrain = 0;
    this.contactSide = 0;
    this.hitFoldTimer = 0;
    this.hitFoldPitch = 0;
    this.hitFoldRoll = 0;
    this.hitFoldYaw = 0;
    this.hitShudder = 0;
    this.hitShudderX = 0;
    this.hitShudderZ = 1;
    this._strikePinTimer = 0;
    /** @type {'L' | 'R' | 'BOTH'} */
    this._strikePinHand = 'R';
    /** @type {TitanFighter | null} */
    this._contactTarget = null;
    /** @type {TitanFighter | null} */
    this._preferredTarget = null;
    this._hasRivalTarget = false;
    this.plowTimer = 0;
    this.plowVx = 0;
    this.plowVz = 0;
    this.contactWeldTimer = 0;
    /** @type {TitanFighter | null} */
    this._contactWeldPartner = null;
    this.brakeSkidTimer = 0;
    this.brakeSkidCd = 0;
    this._justBraked = false;
    this._regripSlamPulse = 0;
    /** @type {'L' | 'R'} */
    this._regripSide = 'L';
    /** @type {number} */
    this._campaignDr = 0;
    /** @type {number} */
    this._campaignMaxHp = 0;
    /** @type {boolean} */
    this._campaignHoldOff = false;
    this._campaignLiberateKo = false;
    this._campaignSurviveKo = false;
    this._regripFxCd = 0;
    this._clinchSkidding = false;

    /** @type {KB.ArmorZoneState[]} */
    this.armorZones = spec.armorZones.map((z) => ({ ...z, hp: z.maxHp, broken: false }));

    this.inButter = false;
    this.inFrost = false;
    this.inTapioca = false;
    this.inMintAcid = false;
    this.butterBurnAcc = 0;

    this.animTime = 0;
    this.stridePhase = 0;
    /** @type {any} */
    this.cinePose = null;
    /** @type {any} */
    this._cineEntryPose = null;

    this.lastEvent = '';
    this.lastEventTime = -99;
    this.parryCount = 0;
    this.grappleCount = 0;
    this.powerMoveCount = 0;
    this.damageTaken = 0;
    this.damageDealt = 0;
    this.koScore = 0;
    /** @type {{ name: string, move: string } | null} */
    this.felledBy = null;
    this.hitSeq = 0;
    /** @type {{ dmg: number, outcome: string, mitPct: number, lateMs: number, relSigned: number, atkX?: number, atkZ?: number } | null} */
    this.lastHitPopup = {
      dmg: 0,
      outcome: '',
      mitPct: 0,
      lateMs: 0,
      relSigned: 0,
      atkX: 0,
      atkZ: 0,
    };
    /** @type {'stamina' | 'boil' | ''} */
    this.rejectKind = '';
    this.rejectTimer = 0;
    this._beamTick = 0;
    this._hazTick = 0;
    this.rivalX = 0;
    this.rivalY = 13.5;
    this.rivalZ = 0;
    this.cryoSlowTimer = 0;
    this._brineShredTimer = 0;
    this.wakeupArmorTimer = 0;
    this.rootGlazeTimer = 0;
    this.autoCruiseTimer = 0;
    this.sprintVaultTimer = 0;
    this.heaveVaultHeight = 0;
    this.heldPropKind = '';
    /** @type {{ pitch: number, roll: number, yaw: number } | null} */
    this._flinchImpulse = null;
    this._gait = null;
    this._act = null;
  }

  /** @param {number} x @param {number} z @param {number} yaw */
  resetAt(x, z, yaw) {
    this.x = x;
    this.y = 0;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.knockVx = 0;
    this.knockVz = 0;
    this.yaw = yaw;
    this.angVel = 0;
    this._turnVel = 0;
    this._moveAimYaw = null;
    this.victoryActive = false;
    this.victoryTime = 0;
    this._victoryHeroYaw = null;

    this.hp = this.spec.maxHp;
    this.stamina = this.spec.maxStamina;
    this.staminaDelay = 0;
    this.balance = 0;
    this.boil = 24;

    this.phase = 'idle';
    this.phaseTime = 0;
    this.phaseDur = 0;
    this.currentMove = null;
    this.moveHitConfirmed = false;
    this._hitMask = 0;
    this._areaSmashed = false;
    this.projectileSpawned = false;
    this.slashSpawned = false;
    this.whiffQuakeDone = false;
    this.windupCuePlayed = false;
    this.riposteTimer = 0;
    this.momentum = 0;
    this.parryFlashTimer = 0;
    this.hitFlashTimer = 0;
    this.hitstopTimer = 0;
    this.recoilTimer = 0;
    this.wallSplatTimer = 0;
    this.braceStartedAt = -99;
    this.heaveRecovering = false;
    this._preferredTarget = null;
    this.clinchPartner = null;
    this.clinchRole = null;
    this.clinchWishX = 0;
    this.clinchWishZ = 0;
    this.clinchPose = null;
    this.contactStrain = 0;
    this.contactSide = 0;
    this.hitFoldTimer = 0;
    this.hitFoldPitch = 0;
    this.hitFoldRoll = 0;
    this.hitFoldYaw = 0;
    this.hitShudder = 0;
    this._strikePinTimer = 0;
    this.plowTimer = 0;
    this.plowVx = 0;
    this.plowVz = 0;
    this.contactWeldTimer = 0;
    /** @type {TitanFighter | null} */
    this._contactWeldPartner = null;
    this.brakeSkidTimer = 0;
    this.brakeSkidCd = 0;
    this._justBraked = false;
    this._regripSlamPulse = 0;
    /** @type {'L' | 'R'} */
    this._regripSide = 'L';
    /** @type {number} */
    this._campaignDr = 0;
    /** @type {number} */
    this._campaignMaxHp = 0;
    /** @type {boolean} */
    this._campaignHoldOff = false;
    this._campaignLiberateKo = false;
    this._campaignSurviveKo = false;
    this._regripFxCd = 0;
    this._clinchSkidding = false;
    this.cinePose = null;
    this.lastEvent = '';
    this.lastEventTime = -99;
    /** @type {any} */ (this)._lastEvadeRewardAt = -99;
    /** @type {any} */ (this)._padCd = 0;
    /** @type {any} */ (this).evadeCount = 0;
    this.parryCount = 0;
    this.grappleCount = 0;
    this.powerMoveCount = 0;
    this.damageTaken = 0;
    this.damageDealt = 0;
    this.koScore = 0;
    /** @type {{ name: string, move: string } | null} */
    this.felledBy = null;
    this.hitSeq = 0;
    this.rejectKind = '';
    this.rejectTimer = 0;
    this.cryoSlowTimer = 0;
    this._brineShredTimer = 0;
    this.wakeupArmorTimer = 0;
    this.rootGlazeTimer = 0;
    this.autoCruiseTimer = 0;
    this.sprintVaultTimer = 0;
    this.heaveVaultHeight = 0;
    this.heldPropKind = '';
    this._flinchImpulse = null;
    this._gait = null;

    for (const z of this.armorZones) {
      z.hp = z.maxHp;
      z.broken = false;
      this._syncArmorMesh(z);
    }
  }

  /** @param {KB.ArmorZoneState} zone */
  _syncArmorMesh(zone) {
    const pair = this.rig?.armorMeshes?.[zone.id];
    if (!pair) return;
    pair.intact.visible = !zone.broken;
    if (pair.damaged) {
      pair.damaged.visible = !zone.broken && zone.hp <= zone.maxHp * 0.55;
    }
    pair.broken.visible = zone.broken;
  }

  get isAlive() {
    return this.hp > 0;
  }

  get canAct() {
    return this.isAlive && (this.phase === 'idle' || this.phase === 'brace' || (this.phase === 'heave' && this.heaveRecovering));
  }

  get currentPoise() {
    const base = this.currentMove && (this.phase === 'commit' || this.phase === 'active') ? this.currentMove.poise : 0;
    return this.wakeupArmorTimer > 0 ? Math.max(base, 260) : base;
  }

  /** @param {string} moveId @param {number} [targetYaw] @param {boolean} [forceChain=false] */
  startMove(moveId, targetYaw, forceChain = false) {
    if (!forceChain && !this.canAct) return false;
    const mv = this.spec.moves[moveId];
    if (!mv) return false;
    if (this.stamina < Math.min(8, mv.staminaCost)) {
      this.rejectKind = 'stamina';
      this.rejectTimer = 0.52;
      return false;
    }
    if (mv.boilCost && this.boil < mv.boilCost) {
      this.rejectKind = 'boil';
      this.rejectTimer = 0.52;
      return false;
    }

    this.stamina = Math.max(0, this.stamina - mv.staminaCost);
    this.staminaDelay = 0.92;
    if (mv.boilCost) {
      const upfrontBoil = mv.isPowerStarter === 'apex' ? 30 : mv.boilCost;
      this.boil = Math.max(0, this.boil - upfrontBoil);
    }

    this.currentMove = mv;
    this.moveHitConfirmed = false;
    this._hitMask = 0;
    this._areaSmashed = false;
    this.projectileSpawned = false;
    this.slashSpawned = false;
    this.whiffQuakeDone = false;
    this.windupCuePlayed = false;
    this.riposteTimer = 0;
    this.momentum = 0;
    this.parryFlashTimer = 0;
    this.hitFlashTimer = 0;
    this.recoilTimer = 0;
    this.wallSplatTimer = 0;
    this.heaveRecovering = false;
    /** @type {any} */ (this)._isSidestep = false;
    this.phase = 'tell';
    this.phaseTime = 0;
    this.phaseDur = mv.tell * TUNE.windupMul * (forceChain && mv.id !== 'riposte' ? 0.84 : 1.0);
    this._moveAimYaw = typeof targetYaw === 'number' ? targetYaw : null;
    this._turnVel = 0;
    if (typeof targetYaw === 'number') {
      this.yaw = rotateToward(this.yaw, targetYaw, forceChain ? 0.52 : 0.36);
    }
    return true;
  }

  /** @param {number} [targetYaw] @param {boolean} [wantFinisher=false] */
  tryChainCombo(targetYaw, wantFinisher = false) {
    if (!this.isAlive || !this.currentMove?.nextCombo) return false;
    const inLateActive = this.phase === 'active' && (this.phaseTime >= this.phaseDur * 0.40 || (this.moveHitConfirmed && this.phaseTime >= this.phaseDur * 0.24));
    const inEarlyRecov = this.phase === 'recovery' && this.phaseTime <= Math.max(0.40, this.phaseDur * 0.65);
    if (!inLateActive && !inEarlyRecov) return false;
    const nextId =
      wantFinisher && this.currentMove.id === 'light' && this.spec.moves.launcher
        ? 'launcher'
        : wantFinisher && this.spec.moves.combo_finisher
          ? 'combo_finisher'
          : this.currentMove.nextCombo;
    return this.startMove(nextId, targetYaw, true);
  }

  /** @param {number} wishX @param {number} wishZ */
  tryTellDashCancel(wishX, wishZ) {
    return tryTellFeintDash(this, wishX, wishZ);
  }

  /** @param {'roar'|'roll'} kind @param {number} wishX @param {number} wishZ */
  tryWakeup(kind, wishX, wishZ) {
    return tryToppleWakeupOption(this, kind, wishX, wishZ);
  }

  /** @param {number} [targetYaw] */
  tryChainGrapple(targetYaw) {
    if (!this.isAlive || !this.currentMove || this.currentMove.kind !== 'light' || !this.spec.moves.clinch_attempt) return false;
    const inLateActive = this.phase === 'active' && this.phaseTime >= this.phaseDur * 0.45;
    const inEarlyRecov = this.phase === 'recovery' && this.phaseTime <= 0.38;
    if (!inLateActive && !inEarlyRecov) return false;
    return this.startMove('clinch_attempt', targetYaw, true);
  }

  /** @param {number} [targetYaw] */
  tryDashGrapple(targetYaw) {
    if (!this.isAlive || this.phase !== 'heave' || !this.spec.moves.clinch_attempt || this.phaseTime < 0.05) return false;
    this.heaveRecovering = false;
    const ok = this.startMove('clinch_attempt', targetYaw ?? Math.atan2(this.heaveDirX, this.heaveDirZ), true);
    if (ok) this.phaseDur *= 0.55;
    return ok;
  }

  /** @param {number} [targetYaw] */
  tryDashAttack(targetYaw) {
    if (!this.isAlive || this.phase !== 'heave' || !this.spec.moves.dash_attack || this.phaseTime < 0.08) return false;
    this.heaveRecovering = false;
    return this.startMove('dash_attack', targetYaw ?? Math.atan2(this.heaveDirX, this.heaveDirZ), true);
  }

  /** @param {number} [targetYaw] */
  tryChargeSmash(targetYaw) {
    if (!this.canAct || this.momentum < 0.42 || !this.spec.moves.charge_smash) return false;
    const ok = this.startMove('charge_smash', targetYaw ?? this.yaw, true);
    if (ok) this.momentum = 0;
    return ok;
  }

  /** @param {number} [targetYaw] */
  tryRiposte(targetYaw) {
    const canRiposteNow = this.canAct || this.phase === 'heave' || (this.phase === 'recovery' && this.moveHitConfirmed);
    if (!this.isAlive || this.riposteTimer <= 0 || !this.spec.moves.riposte || !canRiposteNow) return false;
    this.riposteTimer = 0;
    return this.startMove('riposte', targetYaw, true);
  }

  /** @param {number} worldDirX @param {number} worldDirZ */
  tryHitConfirmDash(worldDirX, worldDirZ) {
    if (!this.isAlive || this.phase !== 'recovery' || this.recoilTimer > 0) return false;
    const prog = this.phaseTime / Math.max(0.05, this.phaseDur);
    if (this.moveHitConfirmed) {
      if (prog < 0.22) return false;
    } else if (prog < 0.50) {
      return false;
    }
    const extraTax = this.moveHitConfirmed ? 0 : 4;
    const rivalDist = this._hasRivalTarget ? Math.hypot(this.rivalX - this.x, this.rivalZ - this.z) : 999;
    const baseCost = rivalDist <= 17.5 * TITAN_SCALE ? 14 : this.spec.heaveCost;
    if (this.stamina < baseCost + extraTax) {
      this.rejectKind = 'stamina';
      this.rejectTimer = 0.52;
      return false;
    }
    this.stamina = Math.max(0, this.stamina - extraTax);
    this.phase = 'idle';
    this.currentMove = null;
    return this.startHeave(worldDirX, worldDirZ);
  }

  /** @param {number} worldDirX @param {number} worldDirZ @param {boolean} [forceLongDash=false] */
  startHeave(worldDirX, worldDirZ, forceLongDash = false) {
    if (!this.canAct) return false;
    const rivalDist = this._hasRivalTarget ? Math.hypot(this.rivalX - this.x, this.rivalZ - this.z) : 999;
    const isSidestep = !forceLongDash && rivalDist <= 17.5 * TITAN_SCALE;
    const cost = isSidestep ? 14 : this.spec.heaveCost;
    if (this.stamina < cost) {
      this.rejectKind = 'stamina';
      this.rejectTimer = 0.52;
      return false;
    }
    this.stamina = Math.max(0, this.stamina - cost);
    this.staminaDelay = isSidestep ? 0.56 : 0.76;

    const { dx, dz } = prepareSmartSurgeDash(this, worldDirX, worldDirZ, null, isSidestep);
    this.heaveDirX = dx;
    this.heaveDirZ = dz;
    this.heaveRecovering = false;
    /** @type {any} */ (this)._isSidestep = isSidestep;
    this.currentMove = null;
    this.phase = 'heave';
    this.phaseTime = 0;
    this.phaseDur = isSidestep ? 0.36 : this.spec.heaveTime;
    return true;
  }

  /** @param {boolean} wantBrace @param {boolean} freshPress @param {number} clockTime */
  updateBraceInput(wantBrace, freshPress, clockTime) {
    if (!this.isAlive) return;
    const canReactiveGuardCancel =
      freshPress &&
      (this.phase === 'heave' ||
        (this.phase === 'tell' && !this.currentMove?.isPowerStarter) ||
        (this.phase === 'recovery' && (this.moveHitConfirmed || this.phaseTime >= this.phaseDur * 0.68)));
    if (wantBrace && (this.phase === 'idle' || canReactiveGuardCancel) && this.stamina <= 5) {
      if (freshPress) {
        this.rejectKind = 'stamina';
        this.rejectTimer = 0.48;
      }
      return;
    }
    if (wantBrace && (this.phase === 'idle' || canReactiveGuardCancel) && this.stamina > 5) {
      if (canReactiveGuardCancel) {
        this.y = 0;
        this.vx *= 0.28;
        this.vz *= 0.28;
        /** @type {any} */ (this)._isSidestep = false;
      }
      this.phase = 'brace';
      this.currentMove = null;
      if (freshPress || clockTime - this.braceStartedAt > 0.6) {
        this.braceStartedAt = clockTime;
        this.parryFlashTimer = (TUNE.perfectBraceMs || 320) / 1000;
        /** @type {any} */ (this)._braceTapHoldUntil = freshPress ? clockTime + 0.22 : 0;
      }
    } else if (!wantBrace && this.phase === 'brace' && clockTime >= (/** @type {any} */ (this)._braceTapHoldUntil || 0)) {
      this.phase = 'idle';
    }
  }

  /** @param {number | null} [heroYaw=null] */
  beginVictory(heroYaw = null) {
    if (!this.isAlive || this.victoryActive) return;
    this.victoryActive = true;
    this.victoryTime = 0;
    this._victoryHeroYaw = heroYaw;
    this.recoilTimer = 0;
    this.wallSplatTimer = 0;
    this.hitFoldTimer = 0;
    this.hitShudder = 0;
    if (this.phase === 'brace' || this.phase === 'toppled') {
      this.phase = 'idle';
      this.currentMove = null;
    }
  }

  triggerTopple(duration = 5.4) {
    if (!this.isAlive) return;
    this.phase = 'toppled';
    this.phaseTime = 0;
    this.phaseDur = duration;
    this.currentMove = null;
    this.balance = 0;
    this.y = 0;
    this.vx = 0;
    this.vz = 0;
    this._preferredTarget = null;
    this.clinchPartner = null;
    this.clinchPose = null;
    this.lastEvent = 'TOPPLED';
  }

  /** @param {{ damage:number, armorDamage:number, balanceDamage:number, knockX:number, knockZ:number, attackerX:number, attackerZ:number, clockTime:number, unblockable?:boolean, preserveRoot?:boolean, minorChip?:boolean, hitZone?:'high'|'gut'|'flank'|'low'|'rear' }} hit */
  receiveHit(hit) {
    if (!this.isAlive) {
      return { outcome: 'dead', finalDamage: 0, brokenZone: null };
    }

    const toAtkX = hit.attackerX - this.x;
    const toAtkZ = hit.attackerZ - this.z;
    const toAtkYaw = Math.atan2(toAtkX, toAtkZ);
    const relSigned = angleDiff(this.yaw, toAtkYaw);
    const relAngle = Math.abs(relSigned);
    const cosFront = Math.cos(relAngle);

    if (!hit.minorChip) {
      const flinchMag = clamp(hit.damage / 100, 0.42, 1.55);
      const hitDist = Math.hypot(toAtkX, toAtkZ) || 1;
      const sideSign = Math.abs(relSigned) > 0.12 ? -Math.sign(relSigned) : this.slot % 2 === 0 ? -1 : 1;
      const resolvedZone =
        hit.hitZone ||
        (relAngle > 2.1 ? 'rear' : relAngle > 0.92 ? 'flank' : hit.damage >= 115 ? 'gut' : 'high');
      /** @type {any} */ (this)._lastHitZone = resolvedZone;
      /** @type {any} */ (this)._lastHitSide = sideSign;
      this.hitShudderX = -toAtkX / hitDist;
      this.hitShudderZ = -toAtkZ / hitDist;
      this.hitShudder = clamp(0.48 + hit.damage / 135, 0.48, 1.35);
      this.hitFoldTimer = clamp(0.24 + hit.damage * 0.0014, 0.24, 0.48);
      this.hitFoldPitch = Math.cos(relSigned) * 0.42 * flinchMag;
      this.hitFoldRoll = Math.sin(relSigned) * 0.38 * flinchMag;
      this.hitFoldYaw = -Math.sin(relSigned) * 0.46 * flinchMag;
      this.hitFlashTimer = 0.13;
      this._flinchImpulse = {
        pitch: -Math.cos(relSigned) * 4.4 * flinchMag,
        roll: Math.sin(relSigned) * 3.9 * flinchMag,
        yaw: -Math.sin(relSigned) * 3.4 * flinchMag,
      };
    }

    // 1. Check Plant & Brace / Perfect Brace (#9 Banquet Shell 360° Shell Retreat blocks back/flank angles too!)
    const braceCos = this.spec.id === 'sandwich_tortoise' ? -1.0 : this.spec.braceAngleCos;
    if (!hit.unblockable && this.phase === 'brace' && cosFront >= braceCos) {
      const elapsedMs = (hit.clockTime - this.braceStartedAt) * 1000;
      if (elapsedMs >= 0 && elapsedMs <= TUNE.perfectBraceMs) {
        this.parryCount++;
        this.boil = clamp(this.boil + 20 * TUNE.boilMul, 0, 100);
        this.stamina = Math.min(this.spec.maxStamina, this.stamina + 16);
        this.riposteTimer = 1.35;
        this.hitFoldTimer = 0.14;
        this.hitShudder = 0.55;
        this.knockVx += hit.knockX * 0.4;
        this.knockVz += hit.knockZ * 0.4;
        this.lastEvent = 'PERFECT BRACE';
        this.lastEventTime = hit.clockTime;
        this.hitSeq++;
        this.lastHitPopup = { dmg: 0, outcome: 'perfect_brace', mitPct: 100, lateMs: 0, relSigned, atkX: hit.attackerX, atkZ: hit.attackerZ };
        return { outcome: 'perfect_brace', finalDamage: 0, brokenZone: null };
      }

      const stamCost = hit.balanceDamage * 0.65;
      if (this.stamina >= stamCost * 0.5) {
        this.stamina = Math.max(0, this.stamina - stamCost);
        this.staminaDelay = 0.85;
        const finalDmg = Math.round(hit.damage * (1 - this.spec.braceMitigation) * this.hurtMul);
        this.hp = Math.max(this.hpFloor, this.hp - finalDmg);
        this.damageTaken += finalDmg;
        const lateMs = Math.max(0, Math.min(999, Math.round(elapsedMs - TUNE.perfectBraceMs)));
        this.boil = clamp(this.boil + 9 * TUNE.boilMul, 0, 100);
        this.balance = clamp(this.balance + hit.balanceDamage * 0.36 * TUNE.staggerMul, 0, this.spec.maxBalance);
        this.knockVx += hit.knockX * 0.94;
        this.knockVz += hit.knockZ * 0.94;

        const primaryZone = this.armorZones[0];
        /** @type {KB.ArmorZoneState | null} */
        let brokenZone = null;
        if (primaryZone && !primaryZone.broken) {
          primaryZone.hp -= hit.armorDamage * 0.55;
          if (primaryZone.hp <= 0) {
            primaryZone.hp = 0;
            primaryZone.broken = true;
            brokenZone = primaryZone;
          }
          this._syncArmorMesh(primaryZone);
        }

        if (this.hp <= 0) {
          beginFighterDefeat(this, hit.knockX, hit.knockZ, false);
          this.hitSeq++;
          this.lastHitPopup = { dmg: finalDmg, outcome: 'ko', mitPct: Math.round(this.spec.braceMitigation * 100), lateMs, relSigned, atkX: hit.attackerX, atkZ: hit.attackerZ };
          return { outcome: 'ko', finalDamage: finalDmg, brokenZone };
        }
        if (this.balance >= this.spec.maxBalance || brokenZone) {
          this.triggerTopple(brokenZone ? 5.6 : 5.2);
          const out = brokenZone ? 'part_break' : 'guard_crush';
          this.hitSeq++;
          this.lastHitPopup = { dmg: finalDmg, outcome: out, mitPct: Math.round(this.spec.braceMitigation * 100), lateMs, relSigned, atkX: hit.attackerX, atkZ: hit.attackerZ };
          return { outcome: out, finalDamage: finalDmg, brokenZone };
        }
        this.lastEvent = 'BRACED';
        this.lastEventTime = hit.clockTime;
        this.hitSeq++;
        this.lastHitPopup = { dmg: finalDmg, outcome: 'braced', mitPct: Math.round(this.spec.braceMitigation * 100), lateMs, relSigned, atkX: hit.attackerX, atkZ: hit.attackerZ };
        return { outcome: 'braced', finalDamage: finalDmg, brokenZone: null };
      } else {
        this.stamina = 0;
        this.staminaDelay = 1.15;
        const crushDmg = Math.round(hit.damage * 0.82 * this.hurtMul);
        this.hp = Math.max(this.hpFloor, this.hp - crushDmg);
        this.damageTaken += crushDmg;
        this.boil = clamp(this.boil + 12 * TUNE.boilMul, 0, 100);
        this.balance = clamp(this.balance + hit.balanceDamage * 0.9 * TUNE.staggerMul, 0, this.spec.maxBalance);
        this.knockVx += hit.knockX * 1.1;
        this.knockVz += hit.knockZ * 1.1;
        this.lastEvent = 'GUARD CRUSH';
        this.lastEventTime = hit.clockTime;
        this.hitSeq++;
        if (this.hp <= 0) {
          beginFighterDefeat(this, hit.knockX, hit.knockZ, false);
          this.lastHitPopup = { dmg: crushDmg, outcome: 'ko', mitPct: 0, lateMs: 0, relSigned, atkX: hit.attackerX, atkZ: hit.attackerZ };
          return { outcome: 'ko', finalDamage: crushDmg, brokenZone: null };
        }
        if (this.balance >= this.spec.maxBalance) {
          this.triggerTopple(5.2);
        } else {
          this.phase = 'recovery';
          this.phaseTime = 0;
          this.phaseDur = 1.25;
          this.recoilTimer = 1.15;
          this.rejectKind = 'stamina';
          this.rejectTimer = 0.7;
          this.currentMove = null;
        }
        this.lastHitPopup = { dmg: crushDmg, outcome: 'guard_crush', mitPct: 0, lateMs: 0, relSigned, atkX: hit.attackerX, atkZ: hit.attackerZ };
        return { outcome: 'guard_crush', finalDamage: crushDmg, brokenZone: null };
      }
    }

    // 2. Check Directional Anatomical Armor vs. Exposed Soft Spots
    let mult = 1.0;
    /** @type {KB.ArmorZoneState | null} */
    let hitZone = null;

    for (const z of this.armorZones) {
      if (z.broken) continue;
      if (z.angle === 'front' && relAngle <= Math.PI * 0.36) {
        hitZone = z;
        break;
      }
      if (z.angle === 'back' && relAngle >= Math.PI * 0.64) {
        hitZone = z;
        break;
      }
      if (z.angle === 'flank' && relAngle > Math.PI * 0.36 && relAngle < Math.PI * 0.64) {
        hitZone = z;
        break;
      }
    }

    const startupCounter =
      (this.phase === 'tell' || this.phase === 'commit') && hit.balanceDamage > this.currentPoise;
    const breathWindupVulnerable =
      this.currentMove?.kind === 'breath' && (this.phase === 'tell' || this.phase === 'commit') && relAngle < Math.PI * 0.45;
    const grabWindupStuffed =
      this.currentMove?.kind === 'clinch_attempt' && (this.phase === 'tell' || this.phase === 'commit');
    const whiffPunished =
      this.phase === 'recovery' && this.currentMove !== null && !this.moveHitConfirmed && this.recoilTimer <= 0;

    let outcome = 'hit';
    /** @type {KB.ArmorZoneState | null} */
    let brokenZone = null;

    if (breathWindupVulnerable || grabWindupStuffed) {
      mult = breathWindupVulnerable ? 1.35 : 1.28;
      outcome = 'soft_spot';
    } else if (hitZone) {
      mult = 1 - hitZone.mitigation;
      outcome = 'armored';
      hitZone.hp -= hit.armorDamage * (whiffPunished || startupCounter ? 1.25 : 1.0);
      if (hitZone.hp <= 0) {
        hitZone.hp = 0;
        hitZone.broken = true;
        brokenZone = hitZone;
        outcome = 'part_break';
      }
      this._syncArmorMesh(hitZone);
    } else if (relAngle >= Math.PI * 0.65) {
      mult = 1.28;
      outcome = 'soft_spot';
    }

    const breakMods = getAnatomyBreakMods(this);
    const cryoBrine = (this.inFrost && this.inMintAcid) || this._brineShredTimer > 0;
    if (hitZone) {
      const effMit = hitZone.mitigation * (cryoBrine ? 0.65 : 1.0);
      mult = 1 - effMit;
    } else if (relAngle >= Math.PI * 0.65) {
      mult = 1.28 * breakMods.backVulnMul;
    }
    if (startupCounter && !breathWindupVulnerable && !grabWindupStuffed) {
      mult *= 1.28;
    }
    if (whiffPunished) {
      mult *= 1.35;
      if (outcome !== 'part_break') {
        outcome = 'whiff_punish';
        this.lastEvent = 'WHIFF PUNISHED';
        this.lastEventTime = hit.clockTime;
      }
    }
    if (hitZone && this.inMintAcid) {
      hitZone.hp -= hit.armorDamage * 0.22;
    }
    if (this._campaignDr > 0) {
      mult *= 1 - clamp(this._campaignDr, 0, 0.65);
    }
    let glazeMul = 1.0;
    if (this.rootGlazeTimer > 0 && !hit.preserveRoot) {
      this.rootGlazeTimer = 0;
      glazeMul = 1.4;
      outcome = 'soft_spot';
    }
    const acidMult = (this.inMintAcid ? 1.18 : 1.0) * glazeMul;
    const finalDamage = Math.max(1, Math.round(hit.damage * mult * acidMult * this.hurtMul));
    this.hp = Math.max(this.hpFloor, this.hp - finalDamage);
    this.damageTaken += finalDamage;
    const mitPct = hitZone ? Math.round(hitZone.mitigation * 100) : 0;
    // A full strike stokes the core; a stray car or one beam tick only warms it
    this.boil = clamp(this.boil + 10 * Math.min(1, hit.damage / 110) * TUNE.boilMul, 0, 100);
    const massK = clamp(175000 / Math.max(90000, this.spec.weightTons), 0.78, 1.2);
    this.knockVx += hit.knockX * massK;
    this.knockVz += hit.knockZ * massK;

    const balGain =
      hit.balanceDamage *
      (outcome === 'whiff_punish' ? 1.48 : startupCounter ? 1.45 : outcome === 'soft_spot' ? 1.35 : outcome === 'armored' ? 0.75 : 1.0) *
      TUNE.staggerMul;
    this.balance = clamp(this.balance + balGain, 0, this.spec.maxBalance);

    if (this.hp <= 0) {
      beginFighterDefeat(this, hit.knockX, hit.knockZ, false);
      this.hitSeq++;
      this.lastHitPopup = { dmg: finalDamage, outcome: 'ko', mitPct, lateMs: 0, relSigned, atkX: hit.attackerX, atkZ: hit.attackerZ };
      return { outcome: 'ko', finalDamage, brokenZone };
    }

    if (brokenZone || this.balance >= this.spec.maxBalance) {
      this.triggerTopple(brokenZone ? 5.6 : 5.3);
      const out = brokenZone ? 'part_break' : 'topple';
      this.hitSeq++;
      this.lastHitPopup = { dmg: finalDamage, outcome: out, mitPct, lateMs: 0, relSigned, atkX: hit.attackerX, atkZ: hit.attackerZ };
      return { outcome: out, finalDamage, brokenZone };
    }

    if (startupCounter) {
      this.y = 0;
      this.phase = 'recovery';
      this.phaseTime = 0;
      this.phaseDur = 1.05;
      this.recoilTimer = Math.max(this.recoilTimer, 0.55);
      this.currentMove = null;
      outcome = breathWindupVulnerable ? 'throat_backfire' : grabWindupStuffed ? 'grab_stuffed' : 'interrupted';
      this.lastEvent = grabWindupStuffed ? 'GRAB STUFFED' : 'COUNTER-HIT!';
      this.lastEventTime = hit.clockTime;
    }

    if (!hit.minorChip) {
      this.hitSeq++;
      this.lastHitPopup = { dmg: finalDamage, outcome, mitPct, lateMs: 0, relSigned, atkX: hit.attackerX, atkZ: hit.attackerZ };
    }
    return { outcome, finalDamage, brokenZone };
  }

  /** @param {{ dt:number, wishX:number, wishZ:number, targetYaw:number|null, charge:boolean }} step */
  update(step) {
    const { dt, wishX, wishZ, targetYaw, charge } = step;
    if (!this.isAlive) {
      stepDeadFighterKinematics(this, dt);
      return;
    }
    if (this.hitstopTimer > 0) {
      return;
    }

    if (this.riposteTimer > 0) this.riposteTimer = Math.max(0, this.riposteTimer - dt);
    if (this.rejectTimer > 0) {
      this.rejectTimer = Math.max(0, this.rejectTimer - dt);
      if (this.rejectTimer <= 0) this.rejectKind = '';
    }
    if (this.parryFlashTimer > 0) this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt);
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.recoilTimer > 0) this.recoilTimer = Math.max(0, this.recoilTimer - dt);
    if (this.wallSplatTimer > 0) this.wallSplatTimer = Math.max(0, this.wallSplatTimer - dt);
    if (this.contactStrain > 0) this.contactStrain = Math.max(0, this.contactStrain - dt * 3.4);
    if (this.hitFoldTimer > 0) this.hitFoldTimer = Math.max(0, this.hitFoldTimer - dt);
    if (this.hitShudder > 0) this.hitShudder = Math.max(0, this.hitShudder - dt * 4.2);
    if (this._strikePinTimer > 0) this._strikePinTimer = Math.max(0, this._strikePinTimer - dt);
    if (this.contactWeldTimer > 0) {
      this.contactWeldTimer = Math.max(0, this.contactWeldTimer - dt);
      if (this.contactWeldTimer <= 0) this._contactWeldPartner = null;
    }
    if (this.brakeSkidTimer > 0) this.brakeSkidTimer = Math.max(0, this.brakeSkidTimer - dt);
    if (this.brakeSkidCd > 0) this.brakeSkidCd = Math.max(0, this.brakeSkidCd - dt);
    if (this.plowTimer > 0) {
      this.plowTimer = Math.max(0, this.plowTimer - dt);
      if (this.plowTimer <= 0) {
        this.plowVx = 0;
        this.plowVz = 0;
      }
    }

    if (this.inButter || this.inMintAcid) {
      this.butterBurnAcc += dt;
      if (this.butterBurnAcc >= 0.5) {
        this.butterBurnAcc = 0;
        const burn = Math.min(Math.max(0, this.hp - 1), Math.round((this.inButter && this.inMintAcid ? 8 : 5) * this.hurtMul));
        this.hp -= burn;
        this.damageTaken += burn;
      }
    } else {
      this.butterBurnAcc = 0;
    }

    const breakMods = getAnatomyBreakMods(this);
    const frostMul = (this.inFrost ? 0.76 : 1.0) * (this.cryoSlowTimer > 0 ? 0.74 : 1.0);
    const tapiocaPool = this.inTapioca ? 0.80 : 1.0;
    const envSlow = Math.max(0.68, frostMul * tapiocaPool) * (this.rootGlazeTimer > 0 ? 0.18 : 1.0);
    const spdMul = (TUNE.moveSpeedMul || 1.0) * envSlow * breakMods.speedMul;

    if (this.staminaDelay > 0) {
      this.staminaDelay = Math.max(0, this.staminaDelay - dt);
    } else if (this.phase === 'idle' || this.phase === 'brace') {
      const rate = (this.phase === 'brace' ? this.spec.staminaRegen * 0.32 : this.spec.staminaRegen) * (this.inTapioca ? 0.72 : 1.0) * breakMods.staminaRegenMul;
      this.stamina = Math.min(this.spec.maxStamina, this.stamina + rate * dt);
    }

    if (this.phase === 'idle') {
      this.balance = Math.max(0, this.balance - this.spec.balanceDecay * dt);
    }

    this.knockVx = damp(this.knockVx, 0, 7.4, dt);
    this.knockVz = damp(this.knockVz, 0, 7.4, dt);

    const prevYaw = this.yaw;
    stepPadLaunchArc(this, dt);

    if (this.phase === 'idle' || this.phase === 'brace') {
      stepNeutralLocomotion(this, dt, wishX, wishZ, targetYaw, charge, spdMul, frostMul);
    } else if (this.phase === 'heave') {
      stepSurgeDashLocomotion(this, dt, wishX, wishZ, charge, spdMul);
    } else if (this.phase === 'tell' || this.phase === 'commit' || this.phase === 'active' || this.phase === 'recovery') {
      stepActionPhaseKinematics(this, dt, targetYaw, frostMul, Math.hypot(wishX, wishZ));
    } else if (this.phase === 'toppled') {
      if (!((/** @type {any} */ (this)).padLaunchTimer > 0)) this.y = 0;
      this.phaseTime += dt;
      this.vx = damp(this.vx, 0, 10, dt);
      this.vz = damp(this.vz, 0, 10, dt);
      if (this.hp > 0 && this.phaseTime >= this.phaseDur) {
        this.phase = 'idle';
        this.balance = 0;
      }
    } else if (this.phase === 'clinch' || this.phase === 'grapple') {
      this.clinchWishX = wishX;
      this.clinchWishZ = wishZ;
      return;
    }

    const rawAngVel = dt > 0.0001 ? wrapAngle(this.yaw - prevYaw) / dt : 0;
    this.angVel = damp(this.angVel || 0, clamp(rawAngVel, -6.5, 6.5), 18, dt);
    this.x += (this.vx + this.knockVx + this.plowVx) * dt;
    this.z += (this.vz + this.knockVz + this.plowVz) * dt;
  }
}
