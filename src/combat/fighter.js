// @ts-check
/**
 * Isometric TitanFighter Runtime Entity (`src/combat/fighter.js`).
 */
import { TUNE } from '../core/tune.js';
import { angleDiff, clamp, damp, rotateToward, wrapAngle } from '../core/util.js';
import { TITAN_SCALE, beginFighterDefeat, stepDeadFighterKinematics } from '../titans/defeat.js';
import { prepareSmartSurgeDash, stepNeutralLocomotion, stepSurgeDashLocomotion } from './locomotion.js';
import { ensureTacticalMoves, getAnatomyBreakMods, stepFighterTacticalState, tryTellFeintDash, tryToppleWakeupOption } from './tactics.js';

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

    this.hp = spec.maxHp;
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
    this.lastHitPopup = {
      dmg: 0,
      outcome: '',
      mitPct: 0,
      lateMs: 0,
      relSigned: 0,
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
    this._regripFxCd = 0;
    this._clinchSkidding = false;
    this.cinePose = null;
    this.lastEvent = '';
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
    return this.isAlive && (this.phase === 'idle' || this.phase === 'brace');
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
    this.phase = 'tell';
    this.phaseTime = 0;
    this.phaseDur = mv.tell * TUNE.windupMul;
    if (typeof targetYaw === 'number') {
      this.yaw = rotateToward(this.yaw, targetYaw, forceChain ? 0.85 : 0.65);
    }
    return true;
  }

  /** @param {number} [targetYaw] @param {boolean} [wantFinisher=false] */
  tryChainCombo(targetYaw, wantFinisher = false) {
    if (!this.isAlive || !this.currentMove?.nextCombo) return false;
    const inLateActive = this.phase === 'active' && this.phaseTime >= this.phaseDur * 0.55;
    const inEarlyRecov = this.phase === 'recovery' && this.phaseTime <= 0.36;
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
    if (!this.isAlive || this.phase !== 'recovery' || !this.moveHitConfirmed) return false;
    if (this.stamina < this.spec.heaveCost) {
      this.rejectKind = 'stamina';
      this.rejectTimer = 0.52;
      return false;
    }
    this.phase = 'idle';
    this.currentMove = null;
    return this.startHeave(worldDirX, worldDirZ);
  }

  /** @param {number} worldDirX @param {number} worldDirZ */
  startHeave(worldDirX, worldDirZ) {
    if (!this.canAct) return false;
    if (this.stamina < this.spec.heaveCost) {
      this.rejectKind = 'stamina';
      this.rejectTimer = 0.52;
      return false;
    }
    this.stamina = Math.max(0, this.stamina - this.spec.heaveCost);
    this.staminaDelay = 0.76;

    const { dx, dz } = prepareSmartSurgeDash(this, worldDirX, worldDirZ);
    this.heaveDirX = dx;
    this.heaveDirZ = dz;
    this.heaveRecovering = false;
    this.currentMove = null;
    this.phase = 'heave';
    this.phaseTime = 0;
    this.phaseDur = this.spec.heaveTime;
    return true;
  }

  /** @param {boolean} wantBrace @param {boolean} freshPress @param {number} clockTime */
  updateBraceInput(wantBrace, freshPress, clockTime) {
    if (!this.isAlive) return;
    const canReactiveGuardCancel =
      freshPress &&
      (this.phase === 'heave' ||
        (this.phase === 'tell' && this.phaseTime <= this.phaseDur * 0.78 && !this.currentMove?.isPowerStarter) ||
        (this.phase === 'recovery' && (this.moveHitConfirmed || this.phaseTime >= this.phaseDur * 0.3)));
    if (wantBrace && (this.phase === 'idle' || canReactiveGuardCancel) && this.stamina > 5) {
      if (canReactiveGuardCancel) {
        this.y = 0;
        this.vx *= 0.28;
        this.vz *= 0.28;
      }
      this.phase = 'brace';
      this.currentMove = null;
      if (freshPress || clockTime - this.braceStartedAt > 0.6) {
        this.braceStartedAt = clockTime;
        this.parryFlashTimer = (TUNE.perfectBraceMs || 320) / 1000;
      }
    } else if (!wantBrace && this.phase === 'brace') {
      this.phase = 'idle';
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

  /** @param {{ damage:number, armorDamage:number, balanceDamage:number, knockX:number, knockZ:number, attackerX:number, attackerZ:number, clockTime:number, unblockable?:boolean, preserveRoot?:boolean, minorChip?:boolean }} hit */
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
        this.lastHitPopup = { dmg: 0, outcome: 'perfect_brace', mitPct: 100, lateMs: 0, relSigned };
        return { outcome: 'perfect_brace', finalDamage: 0, brokenZone: null };
      }

      const stamCost = hit.balanceDamage * 0.65;
      if (this.stamina >= stamCost * 0.5) {
        this.stamina = Math.max(0, this.stamina - stamCost);
        this.staminaDelay = 0.85;
        const finalDmg = Math.round(hit.damage * (1 - this.spec.braceMitigation));
        this.hp = Math.max(0, this.hp - finalDmg);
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
          this.lastHitPopup = { dmg: finalDmg, outcome: 'ko', mitPct: Math.round(this.spec.braceMitigation * 100), lateMs, relSigned };
          return { outcome: 'ko', finalDamage: finalDmg, brokenZone };
        }
        if (this.balance >= this.spec.maxBalance || brokenZone) {
          this.triggerTopple(brokenZone ? 5.6 : 5.2);
          const out = brokenZone ? 'part_break' : 'guard_crush';
          this.hitSeq++;
          this.lastHitPopup = { dmg: finalDmg, outcome: out, mitPct: Math.round(this.spec.braceMitigation * 100), lateMs, relSigned };
          return { outcome: out, finalDamage: finalDmg, brokenZone };
        }
        this.lastEvent = 'BRACED';
        this.lastEventTime = hit.clockTime;
        this.hitSeq++;
        this.lastHitPopup = { dmg: finalDmg, outcome: 'braced', mitPct: Math.round(this.spec.braceMitigation * 100), lateMs, relSigned };
        return { outcome: 'braced', finalDamage: finalDmg, brokenZone: null };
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
      mult = breathWindupVulnerable ? 1.35 : 1.25;
      outcome = 'soft_spot';
    } else if (hitZone) {
      mult = 1 - hitZone.mitigation;
      outcome = 'armored';
      hitZone.hp -= hit.armorDamage * (whiffPunished ? 1.25 : 1.0);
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
    const cryoBrine = this.inFrost && this.inMintAcid;
    if (hitZone) {
      const effMit = hitZone.mitigation * (cryoBrine ? 0.65 : 1.0);
      mult = 1 - effMit;
    } else if (relAngle >= Math.PI * 0.65) {
      mult = 1.28 * breakMods.backVulnMul;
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
    let glazeMul = 1.0;
    if (this.rootGlazeTimer > 0 && !hit.preserveRoot) {
      this.rootGlazeTimer = 0;
      glazeMul = 1.4;
      outcome = 'soft_spot';
    }
    const acidMult = (this.inMintAcid ? 1.18 : 1.0) * glazeMul;
    const finalDamage = Math.max(1, Math.round(hit.damage * mult * acidMult));
    this.hp = Math.max(0, this.hp - finalDamage);
    this.damageTaken += finalDamage;
    const mitPct = hitZone ? Math.round(hitZone.mitigation * 100) : 0;
    this.boil = clamp(this.boil + 10 * TUNE.boilMul, 0, 100);
    const massK = clamp(175000 / Math.max(90000, this.spec.weightTons), 0.78, 1.2);
    this.knockVx += hit.knockX * massK;
    this.knockVz += hit.knockZ * massK;

    const balGain =
      hit.balanceDamage *
      (outcome === 'whiff_punish' ? 1.48 : outcome === 'soft_spot' ? 1.35 : outcome === 'armored' ? 0.75 : 1.0) *
      TUNE.staggerMul;
    this.balance = clamp(this.balance + balGain, 0, this.spec.maxBalance);

    if (this.hp <= 0) {
      beginFighterDefeat(this, hit.knockX, hit.knockZ, false);
      this.hitSeq++;
      this.lastHitPopup = { dmg: finalDamage, outcome: 'ko', mitPct, lateMs: 0, relSigned };
      return { outcome: 'ko', finalDamage, brokenZone };
    }

    if (brokenZone || this.balance >= this.spec.maxBalance) {
      this.triggerTopple(brokenZone ? 5.6 : 5.3);
      const out = brokenZone ? 'part_break' : 'topple';
      this.hitSeq++;
      this.lastHitPopup = { dmg: finalDamage, outcome: out, mitPct, lateMs: 0, relSigned };
      return { outcome: out, finalDamage, brokenZone };
    }

    if ((this.phase === 'tell' || this.phase === 'commit') && hit.balanceDamage > this.currentPoise) {
      this.y = 0;
      this.phase = 'recovery';
      this.phaseTime = 0;
      this.phaseDur = grabWindupStuffed ? 0.92 : 0.72;
      this.currentMove = null;
      outcome = breathWindupVulnerable ? 'throat_backfire' : grabWindupStuffed ? 'grab_stuffed' : 'interrupted';
      this.lastEvent = grabWindupStuffed ? 'GRAB STUFFED' : 'INTERRUPTED';
      this.lastEventTime = hit.clockTime;
    }

    if (!hit.minorChip) {
      this.hitSeq++;
      this.lastHitPopup = { dmg: finalDamage, outcome, mitPct, lateMs: 0, relSigned };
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
        this.hp = Math.max(1, this.hp - (this.inButter && this.inMintAcid ? 8 : 5));
      }
    } else {
      this.butterBurnAcc = 0;
    }

    stepFighterTacticalState(this, null, dt);
    const breakMods = getAnatomyBreakMods(this);
    const frostMul = (this.inFrost ? 0.72 : 1.0) * (this.cryoSlowTimer > 0 ? 0.64 : 1.0);
    const tapiocaMul = (this.inTapioca ? 0.76 : 1.0) * (this.rootGlazeTimer > 0 ? 0.18 : 1.0);
    const spdMul = (TUNE.moveSpeedMul || 1.0) * frostMul * tapiocaMul * breakMods.speedMul;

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

    if (this.phase === 'idle' || this.phase === 'brace') {
      stepNeutralLocomotion(this, dt, wishX, wishZ, targetYaw, charge, spdMul, frostMul);
    } else if (this.phase === 'heave') {
      stepSurgeDashLocomotion(this, dt, wishX, wishZ, charge, spdMul);
    } else if (this.phase === 'tell' || this.phase === 'commit' || this.phase === 'active' || this.phase === 'recovery') {
      this.phaseTime += dt;
      const mv = this.currentMove;

      if (this.phase === 'tell') {
        this.y = 0;
        this.momentum = Math.max(0, this.momentum - dt * 1.5);
        if (targetYaw !== null) {
          this.yaw = rotateToward(this.yaw, targetYaw, this.spec.turnSpeed * 0.72 * frostMul * dt);
        }
        if (mv && mv.id === 'charge_smash' && mv.runUpSpeed && mv.runUpSpeed > 0) {
          const runSpd = mv.runUpSpeed * 0.72 * (TUNE.moveSpeedMul || 1.0);
          this.vx = damp(this.vx, Math.sin(this.yaw) * runSpd, 10, dt);
          this.vz = damp(this.vz, Math.cos(this.yaw) * runSpd, 10, dt);
        } else if (mv && mv.kind !== 'breath') {
          const coilBack = -1.25 * (TUNE.moveSpeedMul || 1.0);
          this.vx = damp(this.vx, Math.sin(this.yaw) * coilBack, 11, dt);
          this.vz = damp(this.vz, Math.cos(this.yaw) * coilBack, 11, dt);
        } else {
          this.vx = damp(this.vx, 0, 10, dt);
          this.vz = damp(this.vz, 0, 10, dt);
        }
        if (this.phaseTime >= this.phaseDur && mv) {
          this.phase = 'commit';
          this.phaseTime = 0;
          this.phaseDur = mv.commit * TUNE.windupMul;
        }
      } else if (this.phase === 'commit') {
        this.y = 0;
        const cProg = clamp(this.phaseTime / Math.max(0.05, this.phaseDur), 0, 1);
        const remCommit = this.phaseDur - this.phaseTime;
        const isPounce = mv?.kind === 'clinch_attempt' || mv?.kind === 'apex_starter';
        if (targetYaw !== null && remCommit > 0.30) {
          const turnMul = isPounce ? 0.44 : 0.12;
          this.yaw = rotateToward(this.yaw, targetYaw, this.spec.turnSpeed * turnMul * dt);
        }
        if (mv && mv.id === 'charge_smash' && mv.runUpSpeed && mv.runUpSpeed > 0) {
          const runSpd = mv.runUpSpeed * (0.62 + 0.35 * cProg) * (TUNE.moveSpeedMul || 1.0);
          this.vx = Math.sin(this.yaw) * runSpd;
          this.vz = Math.cos(this.yaw) * runSpd;
        } else if (mv && isPounce && cProg >= 0.34 && !mv.leapHeight) {
          let stopMul = 1;
          if (this._hasRivalTarget && Math.hypot(this.rivalX - this.x, this.rivalZ - this.z) <= 9.85 * TITAN_SCALE) stopMul = 0.12;
          const stalk = mv.lungeSpeed * ((cProg - 0.34) / 0.66) * 0.56 * stopMul * (TUNE.moveSpeedMul || 1.0);
          this.vx = Math.sin(this.yaw) * stalk;
          this.vz = Math.cos(this.yaw) * stalk;
        } else if (mv && mv.lungeSpeed > 0 && cProg >= 0.84 && !mv.leapHeight) {
          const releaseK = (cProg - 0.84) / 0.16;
          const pre = mv.lungeSpeed * releaseK * 0.42 * (TUNE.moveSpeedMul || 1.0);
          this.vx = Math.sin(this.yaw) * pre;
          this.vz = Math.cos(this.yaw) * pre;
        } else {
          this.vx = damp(this.vx, 0, 16, dt);
          this.vz = damp(this.vz, 0, 16, dt);
        }
        if (this.phaseTime >= this.phaseDur && mv) {
          this.phase = 'active';
          this.phaseTime = 0;
          this.phaseDur = mv.active;
        }
      } else if (this.phase === 'active') {
        if (mv) {
          const aProg = clamp(this.phaseTime / Math.max(0.05, this.phaseDur), 0, 1);
          if (mv.kind === 'breath' && targetYaw !== null) {
            this.yaw = rotateToward(this.yaw, targetYaw, 0.85 * frostMul * dt);
          } else if (this.spec.id === 'sandwich_tortoise' && mv.id === 'heavy') {
            const spinRate = this.moveHitConfirmed ? 1.6 * (1 - aProg) : -4.65 * (1 - aProg * 0.45);
            this.yaw = wrapAngle(this.yaw + spinRate * dt);
          }
          if (mv.leapHeight && mv.leapHeight > 0) {
            this.y = Math.sin(aProg * Math.PI) * mv.leapHeight;
            const airSpd = mv.lungeSpeed * (TUNE.moveSpeedMul || 1.0) * (aProg < 0.88 ? 1.0 : 0.25);
            this.vx = Math.sin(this.yaw) * airSpd;
            this.vz = Math.cos(this.yaw) * airSpd;
          } else {
            this.y = 0;
            let stopMul = 1;
            let gapBoost = 0;
            if (this._hasRivalTarget && mv.kind !== 'breath') {
              const rdx = this.rivalX - this.x;
              const rdz = this.rivalZ - this.z;
              const rDist = Math.hypot(rdx, rdz);
              const isTail = this.spec.id === 'sandwich_tortoise' && mv.id === 'heavy';
              const wantStop = (mv.kind === 'clinch_attempt' ? 9.8 : isTail ? 11.4 : 9.9) * TITAN_SCALE;
              if (rDist <= wantStop) stopMul = 0.1;
              else if (aProg < 0.85 && rDist < Math.max(19.2 * TITAN_SCALE, mv.range * TITAN_SCALE) && Math.abs(angleDiff(this.yaw, Math.atan2(rdx, rdz))) < 0.30) {
                gapBoost = clamp((rDist - wantStop) * 4.9, 0, 22.5 * TITAN_SCALE);
              }
            }
            const lunge = (mv.lungeSpeed * (1 - aProg * 0.52) + gapBoost) * stopMul * (TUNE.moveSpeedMul || 1.0);
            this.vx = Math.sin(this.yaw) * lunge;
            this.vz = Math.cos(this.yaw) * lunge;
          }
        }
        if (this.phaseTime >= this.phaseDur) {
          this.y = 0;
          this.phase = 'recovery';
          this.phaseTime = 0;
          this.phaseDur = (mv ? mv.recovery : 0.7) * TUNE.recoveryMul;
        }
      } else if (this.phase === 'recovery') {
        this.y = 0;
        if (this.spec.id === 'sandwich_tortoise' && mv?.id === 'heavy' && targetYaw !== null) {
          this.yaw = rotateToward(this.yaw, targetYaw, this.spec.turnSpeed * 1.45 * dt);
        }
        this.vx = damp(this.vx, 0, 12, dt);
        this.vz = damp(this.vz, 0, 12, dt);
        if (this.phaseTime >= this.phaseDur) {
          this.phase = 'idle';
          this.currentMove = null;
        }
      }
    } else if (this.phase === 'toppled') {
      this.y = 0;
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

    this.angVel = dt > 0.0001 ? wrapAngle(this.yaw - prevYaw) / dt : 0;
    this.x += (this.vx + this.knockVx + this.plowVx) * dt;
    this.z += (this.vz + this.knockVz + this.plowVz) * dt;
  }
}
