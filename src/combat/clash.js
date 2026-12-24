// @ts-check
/** Isometric Multi-Titan Combat, Parry, Strike-Clash, Grapple & Beam-Clash Resolver (`src/combat/clash.js`). @typedef {import('./fighter.js').TitanFighter} TitanFighter */
import { tipFor, who, whom, whose } from './callout-words.js';
import * as THREE from 'three';
import { TUNE } from '../core/tune.js';
import { angleDiff, clamp, lerp } from '../core/util.js';
import { TITAN_SCALE, stepFighterDefeatFX } from '../titans/defeat.js';
import { stepLiveTortoiseShellJetFx } from '../titans/tortoise-actuation.js';
import { emitBuildingMeleeHitFx } from '../world/destruction-fx.js';
import {
  emitVaultTouchdownFx,
  sample3DStrikeImpactPoint,
  stepStickyContactWeld,
  triggerHeavyWhiffQuake,
  updateFighterTelegraphAndCue,
} from './contact.js';
import {
  ArenaWeaponController,
  resolveFighterCityCollision,
  stepPostPoseCityCollisions,
} from './arena-weapons.js';
import { GrappleController } from './grapple.js';
import {
  applyCulinaryHazardReaction,
  applySpeciesSignatureDefense,
  checkMutualStrikeClash,
  getMoveHitEnvelope,
  isFighterEvading,
  rewardCounterHit,
  rewardWhiffPunish,
  stepFighterTacticalState,
  triggerPerfectEvade,
} from './tactics.js';
import {
  resolveBeamsAndClashMulti,
  spawnMortarVolley,
  spawnPermafrostFissure,
  stepProjectilesMulti,
  syncLiveBeamsPostAnim,
} from './projectiles.js';

const _impactPt = new THREE.Vector3();
const _vShock = new THREE.Vector3();

const MAX_MORTARS = 9;
const MAX_FISSURES = 6;

export class CombatResolver {
  /** @param {{ city?:any, hazards?:any, fx?:any, pixel?:any, camera?:any, audio?:any, hud?:any, scene?:any, minions?:any, onPowerMoveTrigger?:any, onCombatCallout?:any }} [deps] */
  constructor(deps = {}) {
    this.city = deps.city || null;
    this.hazards = deps.hazards || null;
    this.fx = deps.fx || null;
    this.pixel = deps.pixel || null;
    this.camera = deps.camera || null;
    this.audio = deps.audio || null;
    this.hud = deps.hud || null;
    if (this.city) {
      this.city._audio = this.audio;
      this.city._camera = this.camera;
      this.city._pixel = this.pixel;
      this.city._hud = this.hud;
      this.city._resolver = this;
    }
    if (this.hud?.world) /** @type {any} */ (this.hud.world)._audio = this.audio;
    if (this.fx) this.fx._audio = this.audio;
    this.minions = deps.minions || null;
    this.onPowerMoveTrigger = deps.onPowerMoveTrigger || null;
    this.onCombatCallout = deps.onCombatCallout || null;

    this.clockTime = 0;
    this.hitstopTimer = 0;
    this.hitSlowTimer = 0;
    this.hitSlowDur = 0.14;
    this.hasPlayerContext = false;
    /** @type {any[]} */
    this._lastFighters = [];
    this.playerSlot = -1;
    this.campaignMode = false;

    this.beamClashActive = false;
    /** @type {TitanFighter | null} */
    this.beamClashA = null;
    /** @type {TitanFighter | null} */
    this.beamClashB = null;
    this.beamClashBalance = 0.5;
    this.beamClashTimer = 0;

    this.grapple = new GrappleController(this);
    this.weapons = new ArenaWeaponController(deps.scene || this.city?.scene || null);

    /** @type {Array<{active:boolean, ownerSlot:number, isBoba:boolean, x:number, y:number, z:number, vx:number, vy:number, vz:number, age:number}>} */
    this.mortars = Array.from({ length: MAX_MORTARS }, () => ({ active: false, ownerSlot: 0, isBoba: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0 }));

    /** @type {Array<{active:boolean, ownerSlot:number, isMintWave?:boolean, ox:number, oz:number, dx:number, dz:number, dist:number, maxDist:number, nextSpike:number, hitMask:number}>} */
    this.fissures = Array.from({ length: MAX_FISSURES }, () => ({ active: false, ownerSlot: 1, isMintWave: false, ox: 0, oz: 0, dx: 0, dz: 1, dist: 0, maxDist: 30, nextSpike: 0, hitMask: 0 }));
  }

  get clinchActive() {
    return this.grapple.active;
  }

  get grappleFinisherActive() {
    return this.grapple.finisherActive;
  }

  get clinchLeverage() {
    return this.grapple.leverage;
  }

  /** Crisp player-only post-hitstop impact slow-mo ramp (`0.45x -> 1.0x`) — never stalls off-screen AI brawls! */
  get timeDilation() {
    if (this.hitSlowTimer <= 0) return 1.0;
    const p = 1 - clamp(this.hitSlowTimer / Math.max(0.04, this.hitSlowDur), 0, 1);
    return lerp(0.45, 1.0, p * p);
  }

  /** @param {TitanFighter | null | undefined} a @param {TitanFighter | null | undefined} [b=null] */
  isPlayerParticipant(a, b = null) {
    if (!this.hasPlayerContext) return true;
    return Boolean((a && a.slot === this.playerSlot) || (b && b.slot === this.playerSlot));
  }

  reset() {
    this.clockTime = 0;
    this.hitstopTimer = 0;
    this.hitSlowTimer = 0;
    this.beamClashActive = false;
    this.beamClashA = null;
    this.beamClashB = null;
    this.beamClashBalance = 0.5;
    this.beamClashTimer = 0;
    this.grapple.reset();
    this.weapons.reset();
    for (let i = 0; i < MAX_MORTARS; i++) {
      this.mortars[i].active = false;
      this.fx?.setMortarMesh?.(i, false, 0, 0, 0, 1);
    }
    for (let i = 0; i < MAX_FISSURES; i++) {
      this.fissures[i].active = false;
    }
    if (this.fx) {
      for (let s = 0; s < 4; s++) {
        this.fx.setBeam(s, false);
        this.fx.setTelegraph?.(s, false, 0, 0, 0, 1, 'ring');
      }
      this.fx.setClashSphere(false);
    }
  }

  /** @param {number} slot @param {number} [amt=0.085] */
  pushBeamClash(slot, amt = 0.085) {
    if (!this.beamClashActive) return;
    if (this.beamClashA && this.beamClashB) {
      const pusher = slot === this.beamClashA.slot ? this.beamClashA : slot === this.beamClashB.slot ? this.beamClashB : null;
      if (pusher === this.beamClashA) this.beamClashBalance = clamp(this.beamClashBalance + amt, 0, 1);
      else if (pusher === this.beamClashB) this.beamClashBalance = clamp(this.beamClashBalance - amt, 0, 1);
      if (pusher) {
        this.camera?.addShake(0.65);
        this.camera?.addKick?.(Math.sin(pusher.yaw) * 0.55, Math.cos(pusher.yaw) * 0.55, -0.32, 0.9);
        this.audio?.playBeamPulse?.(pusher.spec.id, true);
      }
      return;
    }
    this.beamClashBalance = clamp(this.beamClashBalance + (slot === 0 ? amt : -amt), 0, 1);
  }

  /** @param {TitanFighter} actor @param {'maul' | 'shove' | 'slam' | 'throw' | 'breath'} choice */
  resolveClinchAction(actor, choice) {
    return this.grapple.resolveAction(actor, choice);
  }

  /** @param {TitanFighter[]} fighters */
  syncPostAnimBeams(fighters) {
    syncLiveBeamsPostAnim(this, fighters);
    this.fx?.stepWeaponRibbons?.(fighters);
  }

  /** @param {TitanFighter} actor @param {number} wishX @param {number} wishZ */
  surgeClinch(actor, wishX, wishZ) {
    return this.grapple.surgeDrive(actor, wishX, wishZ);
  }

  /** @param {TitanFighter} actor */
  braceClinch(actor) {
    return this.grapple.braceOrReverse(actor);
  }

  /** @param {TitanFighter} actor */
  pummelClinch(actor) {
    return this.grapple.pummel(actor);
  }

  /** @param {TitanFighter} actor @param {number} [amt=0.14] */
  pushClinchLeverage(actor, amt = 0.14) {
    this.grapple.pushLeverage(actor, amt);
  }

  /** @param {TitanFighter | TitanFighter[]} fightersOrF0 @param {TitanFighter | number} f1OrDt @param {number} [maybeDt] */
  update(fightersOrF0, f1OrDt, maybeDt) {
    /** @type {TitanFighter[]} */
    const fighters = Array.isArray(fightersOrF0)
      ? fightersOrF0
      : [fightersOrF0, /** @type {TitanFighter} */ (f1OrDt)];
    const dt = Array.isArray(fightersOrF0) ? /** @type {number} */ (f1OrDt) : /** @type {number} */ (maybeDt);

    this.clockTime += dt;

    // Release active grapple cleanly if an external 3rd-party blow/beam KOs one of the clinched Titans!
    if (
      this.grapple.isLocked &&
      this.grapple.initiator &&
      this.grapple.defender &&
      (!this.grapple.initiator.isAlive || !this.grapple.defender.isAlive)
    ) {
      this.grapple.reset();
    }

    // Bind each Titan's gaze & close-quarters Arm-IK target (`_contactTarget`) to their active grapple/weld/nearest living rival!
    for (const f of fighters) {
      if (!f.isAlive) {
        f._hasRivalTarget = false;
        this.fx?.setTelegraph?.(f.slot, false, 0, 0, 0, 1, 'ring');
        this.fx?.setBeam(f.slot, false);
        stepFighterDefeatFX(f, this, dt);
        continue;
      }
      /** @type {TitanFighter | null} */
      let tgt = f.clinchPartner && f.clinchPartner.isAlive ? f.clinchPartner : f._contactWeldPartner && f._contactWeldPartner.isAlive ? f._contactWeldPartner : null;
      if (!tgt && /** @type {any} */ (f)._preferredTarget?.isAlive && /** @type {any} */ (f)._preferredTarget !== f) {
        tgt = /** @type {any} */ (f)._preferredTarget;
      }
      if (!tgt) {
        let bestD = Infinity;
        for (const other of fighters) {
          if (other === f || !other.isAlive) continue;
          const d = Math.hypot(other.x - f.x, other.z - f.z);
          if (d < bestD) {
            bestD = d;
            tgt = other;
          }
        }
      }
      if (tgt) {
        f.rivalX = tgt.x;
        f.rivalZ = tgt.z;
        f.rivalY = tgt.phase === 'toppled' ? 7.5 : 13.5 + (tgt.y || 0);
        f._contactTarget = tgt;
        f._hasRivalTarget = true;
      } else {
        f._hasRivalTarget = false;
      }
    }

    // Per-fighter hitstop isolation: off-screen AI collisions never freeze the player or uninvolved rivals!
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    }
    let livingCount = 0;
    let frozenCount = 0;
    this._lastFighters = fighters;
    for (const f of fighters) {
      if ((f.hitstopTimer || 0) > 0) {
        f.hitstopTimer = Math.max(0, f.hitstopTimer - dt);
      }
      if (f.isAlive) {
        livingCount++;
        if ((f.hitstopTimer || 0) > 0 || this.hitstopTimer > 0) frozenCount++;
      }
    }
    if (this.hitSlowTimer > 0) {
      this.hitSlowTimer = Math.max(0, this.hitSlowTimer - dt);
    }
    if (livingCount > 0 && frozenCount === livingCount) {
      return true;
    }

    if (this.hazards) {
      if (this.hazards.pendingReactions?.length) {
        while (this.hazards.pendingReactions.length) {
          const rx = this.hazards.pendingReactions.shift();
          if (rx) applyCulinaryHazardReaction(this, rx, fighters);
        }
        this.hazards.lastReaction = null;
      } else if (this.hazards.lastReaction) {
        const rx = this.hazards.lastReaction;
        this.hazards.lastReaction = null;
        applyCulinaryHazardReaction(this, rx, fighters);
      }
      for (const f of fighters) {
        if (!f.isAlive) continue;
        stepFighterTacticalState(f, this, dt);
        const h = this.hazards.sampleAt(f.x, f.z, f.spec.radius);
        f.inButter = h.inButter && f.spec.id !== 'sandwich_tortoise';
        f.inFrost = h.inFrost && f.spec.id !== 'yogurt_yeti';
        f.inTapioca = Boolean(h.inTapioca) && f.spec.id !== 'boba_basilisk';
        f.inMintAcid = Boolean(h.inMintAcid) && f.spec.id !== 'melon_mint_mantis';
        this.hazards.tryHazardSlam?.(f, fighters, this);
      }
    }

    this.grapple.update(dt);
    stepStickyContactWeld(this, fighters, dt);

    // Pairwise 3-sphere body separation across all living pairs (skipping only the actively locked grapple pair itself)
    for (let i = 0; i < fighters.length; i++) {
      const a = fighters[i];
      if (!a.isAlive) continue;
      for (let j = i + 1; j < fighters.length; j++) {
        const b = fighters[j];
        if (!b.isAlive) continue;
        const lockedPair =
          this.grapple.isLocked &&
          ((a === this.grapple.initiator && b === this.grapple.defender) ||
            (b === this.grapple.initiator && a === this.grapple.defender));
        if (!lockedPair) {
          this._separateBodies(a, b);
        }
      }
    }

    for (const f of fighters) {
      const koToppling = !f.isAlive && f.phase === 'toppled' && (/** @type {any} */ (f).koTime || 0) < 1.8;
      if (!f.isAlive && !koToppling) continue;
      const inLockedGrapple =
        this.grapple.isLocked && (f === this.grapple.initiator || f === this.grapple.defender);
      if (!inLockedGrapple) {
        this._resolveCityCollision(f);
      }
      if (f.isAlive) {
        this._updateTelegraph(f.slot, f);
        stepLiveTortoiseShellJetFx(this, f, dt);
        emitVaultTouchdownFx(this, f);
      }
    }

    resolveBeamsAndClashMulti(this, fighters, dt);

    if (!this.beamClashActive) {
      // 0. Unleash once-per-swing slash trails & ranged mortar/fissure volleys on entering `active`
      for (const atk of fighters) {
        if (!atk.isAlive || (atk.hitstopTimer || 0) > 0 || atk.phase === 'clinch' || atk.phase === 'grapple') continue;
        this._beginMeleeSwingEffects(atk);
      }

      // 1. Check mutual head-on heavy collisions across all non-grappling pairs
      for (let i = 0; i < fighters.length; i++) {
        const a = fighters[i];
        if (!a.isAlive || (a.hitstopTimer || 0) > 0 || a.phase === 'clinch' || a.phase === 'grapple') continue;
        for (let j = i + 1; j < fighters.length; j++) {
          const b = fighters[j];
          if (!b.isAlive || (b.hitstopTimer || 0) > 0 || b.phase === 'clinch' || b.phase === 'grapple') continue;
          if (this.campaignMode && a.slot > 0 && b.slot > 0) continue;
          this._checkMutualStrikeClash(a, b);
        }
      }

      // 2. Resolve melee swings, tail sweeps, leaps & third-party grapple crashes across all living opponents!
      const livingF = fighters.filter((f) => f.isAlive);
      for (const atk of fighters) {
        if (!atk.isAlive || (atk.hitstopTimer || 0) > 0 || atk.phase === 'clinch' || atk.phase === 'grapple') continue;
        if (livingF.length <= 1 && atk.phase === 'active') triggerHeavyWhiffQuake(this, atk);
        for (const def of fighters) {
          if (def === atk || !def.isAlive) continue;
          if (this.campaignMode && atk.slot > 0 && def.slot > 0) continue;
          this._checkMeleeStrike(atk, def);
        }
      }
    }

    stepProjectilesMulti(this, fighters, dt);
    this.weapons.update(this, fighters, dt);
    return false;
  }

  /** @param {TitanFighter} f0 @param {TitanFighter} f1 */
  _checkMutualStrikeClash(f0, f1) {
    return checkMutualStrikeClash(this, f0, f1);
  }

  /** @param {number} slot @param {TitanFighter} f */
  _updateTelegraph(slot, f) {
    updateFighterTelegraphAndCue(this, slot, f);
  }

  /** @param {TitanFighter} a @param {TitanFighter} b */
  _separateBodies(a, b) {
    this.grapple.resolveBodyContact(a, b);
  }

  /** @param {TitanFighter[]} fighters */
  resolvePostPoseCityCollisions(fighters) {
    stepPostPoseCityCollisions(this, fighters);
  }

  /** @param {TitanFighter} f @param {boolean} [emitSkids=true] */
  _resolveCityCollision(f, emitSkids = true) {
    resolveFighterCityCollision(this, f, emitSkids);
  }

  /** @param {TitanFighter} attacker */
  _beginMeleeSwingEffects(attacker) {
    const mv = attacker.currentMove;
    if (!mv || attacker.phase !== 'active' || mv.kind === 'breath') return;
    const sinY = Math.sin(attacker.yaw);
    const cosY = Math.cos(attacker.yaw);

    if (!attacker.slashSpawned && attacker.phaseTime >= attacker.phaseDur * 0.2) {
      attacker.slashSpawned = true;
      if (mv.slashColor && !mv.leapHeight) {
        const isTailArc = mv.kind === 'heavy' && (attacker.spec.id === 'sandwich_tortoise' || attacker.spec.id === 'boba_basilisk');
        const flip = mv.id === 'light_2' || isTailArc;
        this.fx?.slashArc?.(
          attacker.x + sinY * 3.4,
          isTailArc ? 5.8 : 10.0,
          attacker.z + cosY * 3.4,
          attacker.yaw,
          mv.range * 0.86,
          mv.slashColor,
          flip
        );
      }
    }

    if (mv.projectile && !attacker.projectileSpawned) {
      attacker.projectileSpawned = true;
      if (mv.projectile === 'mortar' || mv.projectile === 'boba_volley') {
        spawnMortarVolley(this, attacker, mv.projectile === 'boba_volley');
      } else if (mv.projectile === 'fissure' || mv.projectile === 'mint_wave') {
        spawnPermafrostFissure(this, attacker, mv.projectile === 'mint_wave');
      }
    }

    const isTailSpin = (attacker.spec.id === 'sandwich_tortoise' || attacker.spec.id === 'boba_basilisk') && mv.id === 'heavy';
    const hitGate = mv.leapHeight ? 0.72 : mv.kind === 'clinch_attempt' ? 0.06 : isTailSpin ? 0.34 : 0.16;
    if (attacker.phaseTime < attacker.phaseDur * hitGate) return;

    if (!/** @type {any} */ (attacker)._areaSmashed && this.city && mv.kind !== 'clinch_attempt' && (mv.leapHeight || attacker.phaseTime < attacker.phaseDur * 0.52)) {
      /** @type {any} */ (attacker)._areaSmashed = true;
      /** @type {any} */ (attacker)._leapCraterDone = false;
      const isTailArc = mv.kind === 'heavy' && (attacker.spec.id === 'sandwich_tortoise' || attacker.spec.id === 'boba_basilisk');
      const is360 = (mv.arc || 0) >= Math.PI * 1.9;
      const reach = is360 ? 0 : mv.leapHeight ? 4.8 : 9.2;
      const sx = attacker.x + sinY * reach;
      const sy = mv.leapHeight ? 2.4 : isTailArc ? 5.8 : mv.kind === 'light' ? 10.2 : 8.4;
      const sz = attacker.z + cosY * reach;
      const strikeRad = is360 ? Math.min(13.5, (mv.range || 16) * 0.65) : mv.leapHeight ? 8.8 : mv.buildingTier >= 3 ? 7.6 : 6.2;
      const strikeDmg = mv.leapHeight ? 124 : mv.buildingTier >= 3 ? 92 : mv.buildingTier === 2 ? 62 : 44;

      const res =
        typeof this.city.strikeBuildingAt === 'function'
          ? this.city.strikeBuildingAt(sx, sy, sz, strikeRad, mv.buildingTier, strikeDmg, sinY, cosY, attacker.slot)
          : { hits: this.city.damageArea(sx, sz, strikeRad, mv.buildingTier, strikeDmg, attacker.slot), breached: 1, sheared: 0, hasGlass: true, matKind: 'concrete', hitBld: null };

      if (res.hits > 0 || mv.leapHeight) {
        const camScale = attacker.slot === 0 ? 1.0 : 0.28;
        this.camera?.addShake((mv.leapHeight ? 1.45 : res.breached > 0 ? 0.78 : (res.sheared || 0) > 0 ? 0.56 : 0.40) * camScale);
        if (res.hits > 0) {
          attacker.moveHitConfirmed = true;
          attacker.hitShudder = Math.max(attacker.hitShudder || 0, res.breached > 0 ? 0.82 : (res.sheared || 0) > 0 ? 0.56 : 0.35);
          attacker.boil = clamp(attacker.boil + (res.breached > 0 ? 4.5 : (res.sheared || 0) > 0 ? 3.0 : 2.0) * TUNE.boilMul, 0, 100);
          this.camera?.addKick?.(sinY * 0.48, cosY * 0.48, -0.28, (res.breached > 0 ? 0.95 : (res.sheared || 0) > 0 ? 0.6 : 0.36) * camScale);
          if (res.breached > 0 && attacker.slot === 0) {
            this.camera?.addDestructionPulse?.(sx, sz, 0.72, 0.68, 0.9, 0.008);
          }
          emitBuildingMeleeHitFx(this, res, sx, sy, sz, attacker, strikeDmg);
        }
      }
      if (mv.id === 'riposte' || mv.id === 'combo_finisher') {
        this.fx?.spawnScar?.(sx, sz, attacker.yaw, 5.8, 'crater');
        this.fx?.ring(sx, sz, 2.2, mv.range * 0.85, attacker.spec.themeColor, 0.48);
      }
      if (mv.hazard && this.hazards) {
        this.hazards.spawn(mv.hazard, sx, sz, 7.8, 12, attacker.slot);
      }
      if (mv.kind === 'charge_heavy' && this.hazards) {
        if (this.hazards.shatterFrostAt(sx, sz, 10.5, this._lastFighters, attacker.slot, this.clockTime)) {
          this.onCombatCallout?.('Ice shattered', 'Everyone standing on it was hit', '#7ef6ff');
        }
      }
    }
    if (mv.leapHeight && !/** @type {any} */ (attacker)._leapCraterDone && attacker.phaseTime >= attacker.phaseDur * 0.90) {
      /** @type {any} */ (attacker)._leapCraterDone = true;
      const lx = attacker.x + sinY * 4.8;
      const lz = attacker.z + cosY * 4.8;
      this.fx?.spawnScar?.(lx, lz, attacker.yaw, 8.5, 'crater');
      this.fx?.ring(lx, lz, 2.2, mv.range * 0.85, attacker.spec.themeColor, 0.48);
      this.fx?.dustPlume?.(lx, lz, 9, 10.5);
      this.audio?.playSlabSlam?.(1, lx, lz, 'concrete');
    }
  }

  /** @param {TitanFighter} attacker @param {TitanFighter} defender */
  _checkMeleeStrike(attacker, defender) {
    const mv = attacker.currentMove;
    if (!mv || attacker.phase !== 'active' || mv.kind === 'breath') return;

    const isTailSpin = (attacker.spec.id === 'sandwich_tortoise' || attacker.spec.id === 'boba_basilisk') && mv.id === 'heavy';
    const hitGate = mv.leapHeight ? 0.72 : mv.kind === 'clinch_attempt' ? 0.06 : isTailSpin ? 0.34 : 0.16;
    if (attacker.phaseTime < attacker.phaseDur * hitGate) return;

    const defBit = 1 << defender.slot;
    if ((attacker._hitMask & defBit) !== 0) return;

    const sinY = Math.sin(attacker.yaw);
    const cosY = Math.cos(attacker.yaw);
    const dx = defender.x - attacker.x;
    const dz = defender.z - attacker.z;
    const dist = Math.hypot(dx, dz);
    const { reach, halfArc, isTailWhip } = getMoveHitEnvelope(attacker, mv);

    if (dist > reach) {
      if (mv.leapHeight) attacker._hitMask |= defBit;
      triggerHeavyWhiffQuake(this, attacker);
      return;
    }

    const toDefYaw = Math.atan2(dx, dz);
    const offAngle = Math.abs(angleDiff(attacker.yaw, toDefYaw));
    // Close-quarters body-overlap catch: inside true physical body-hug range (`< 9.2 * TITAN_SCALE = 13.6u`,
    // well below the outer telegraph edge `0.92 * reach >= 15.4u`), account for the defender's physical 3D chest width
    // so point-blank strikes and `[F]` grapples never slip past a rival pressed right against your shoulder!
    const closeBodyK = clamp((9.2 * TITAN_SCALE - dist) / (3.0 * TITAN_SCALE), 0, 1);
    const effHalfArc = (defender.phase === 'clinch' ? halfArc + 0.48 : halfArc) + closeBodyK * 2.35;
    if (offAngle > effHalfArc) {
      if (mv.leapHeight) attacker._hitMask |= defBit;
      triggerHeavyWhiffQuake(this, attacker);
      return;
    }

    if (isFighterEvading(defender)) {
      attacker._hitMask |= defBit;
      triggerPerfectEvade(this, defender, attacker);
      return;
    }

    attacker._hitMask |= defBit;
    attacker.moveHitConfirmed = true;
    attacker._contactTarget = defender;

    const nx = dist > 0.01 ? dx / dist : sinY;
    const nz = dist > 0.01 ? dz / dist : cosY;

    // 1. Clinch / Grapple Lock-Up (or Third-Party Clinch Crash if another pair is already grappling!)
    if (mv.kind === 'clinch_attempt') {
      if (defender.phase === 'toppled') return;
      if (this.grapple.isLocked) {
        const otherClinched = defender === this.grapple.initiator ? this.grapple.defender : this.grapple.initiator;
        this.grapple.reset();
        for (const v of [defender, otherClinched]) {
          if (!v || !v.isAlive) continue;
          v.receiveHit({ damage: 88, armorDamage: 62, balanceDamage: 42, knockX: nx * 21, knockZ: nz * 21, attackerX: attacker.x, attackerZ: attacker.z, clockTime: this.clockTime });
        }
        attacker.boil = clamp(attacker.boil + 22 * TUNE.boilMul, 0, 100);
        this._emitImpact(defender.x - nx * 2.5, 10.5, defender.z - nz * 2.5, 0.19, 1.65, attacker.spec.themeColor, nx, nz, attacker, defender);
        this.onCombatCallout?.('Double hit', `${who(attacker)} crashed into both grapplers`, '#ffd24c');
        return;
      }
      attacker._hitMask = 0xff;
      attacker.grappleCount = (attacker.grappleCount || 0) + 1;
      this.grapple.startClinch(attacker, defender);
      return;
    }

    // 2. Overboil Apex Power Move Starter Hit-Confirm (skip if defender is locked inside another grapple)
    if (mv.isPowerStarter === 'apex' && this.onPowerMoveTrigger && !this.grapple.isLocked) {
      const defCos = defender.spec.id === 'sandwich_tortoise' ? -1.0 : defender.spec.braceAngleCos;
      const isPerfect =
        defender.phase === 'brace' &&
        Math.cos(Math.abs(angleDiff(defender.yaw, Math.atan2(-dx, -dz)))) >= defCos &&
        (this.clockTime - defender.braceStartedAt) * 1000 <= TUNE.perfectBraceMs;

      if (!isPerfect) {
        attacker.boil = 0;
        attacker._hitMask = 0xff;
        this.onPowerMoveTrigger(attacker, defender, 'apex', null);
        return;
      }
    }

    // 3. Third-Party Heavy Strike Crash into an active Clinch!
    if (
      this.grapple.isLocked &&
      (defender === this.grapple.initiator || defender === this.grapple.defender) &&
      (mv.poise >= 70 || mv.damage >= 115)
    ) {
      this.grapple.reset();
      this.onCombatCallout?.('Grapple broken up', `${who(attacker)} hit them mid-hold`, '#ffd24c');
    }

    // 4. Seat attacker flush in limb-reach & pin striking hand via Arm IK
    if (!mv.leapHeight && !isTailWhip && defender.phase !== 'clinch' && defender.phase !== 'grapple') {
      if (dist > 9.35 * TITAN_SCALE) {
        const seatDist = Math.max(9.25 * TITAN_SCALE, dist - 0.72);
        attacker.x = defender.x - nx * seatDist;
        attacker.z = defender.z - nz * seatDist;
      }
      attacker._strikePinTimer = Math.max(0.2, mv.hitstop + 0.07);
      attacker._strikePinHand =
        mv.id === 'light_2'
          ? 'L'
          : mv.id === 'combo_finisher' || mv.id === 'riposte' || ((attacker.spec.id === 'yogurt_yeti' || attacker.spec.id === 'melon_mint_mantis') && mv.kind === 'heavy')
            ? 'BOTH'
            : 'R';
    } else if (isTailWhip) {
      attacker.knockVx -= nx * 7.5;
      attacker.knockVz -= nz * 7.5;
    }

    const defRelAngle = Math.abs(angleDiff(defender.yaw, Math.atan2(attacker.x - defender.x, attacker.z - defender.z)));
    /** @type {'high'|'gut'|'flank'|'low'|'rear'} */
    const hitZone =
      defRelAngle > 2.1
        ? 'rear'
        : defRelAngle > 0.92
          ? 'flank'
          : isTailWhip || mv.id === 'backstep'
            ? 'low'
            : mv.id === 'launcher' || mv.id === 'light' || mv.leapHeight
              ? 'high'
              : 'gut';

    const res = defender.receiveHit({
      damage: mv.damage,
      armorDamage: mv.armorDamage,
      balanceDamage: mv.balanceDamage,
      knockX: nx * mv.knockback,
      knockZ: nz * mv.knockback,
      attackerX: attacker.x,
      attackerZ: attacker.z,
      clockTime: this.clockTime,
      hitZone,
    });
    if (res.finalDamage > 0) attacker.damageDealt = (attacker.damageDealt || 0) + res.finalDamage;
    if (res.outcome === 'ko') {
      attacker.koScore = (attacker.koScore || 0) + 1;
      defender.felledBy = { name: attacker.spec.name, move: mv.name };
    }

    if (res.outcome === 'perfect_brace') {
      const contactX = lerp(defender.x, attacker.x, 0.42);
      const contactZ = lerp(defender.z, attacker.z, 0.42);
      attacker.balance = clamp(attacker.balance + 58 * TUNE.staggerMul, 0, attacker.spec.maxBalance);
      attacker.recoilTimer = 1.35;
      attacker.phase = 'recovery';
      attacker.phaseTime = 0;
      attacker.phaseDur = 2.05 * TUNE.recoveryMul;
      // Keep staggered attacker within close melee/clinch punish pocket instead of blasting 24 u/s out of reach!
      attacker.knockVx -= nx * 11.5;
      attacker.knockVz -= nz * 11.5;
      attacker._hitMask = 0xff;
      if (attacker.balance >= attacker.spec.maxBalance) attacker.triggerTopple(5.6);
      this.fx?.spawnScar?.(contactX, contactZ, defender.yaw, 6.4, 'crater');
      this.fx?.spawnScar?.(defender.x, defender.z, defender.yaw, 5.8, 'skid');
      this.fx?.clashHalo?.(contactX, 10.8, contactZ, Math.atan2(nx, nz), 14.2, 0xfff2a6);
      this.fx?.dustPlume?.(contactX, contactZ, 14, 13.8);
      this._emitImpact(contactX, 10.8, contactZ, 0.28, 2.05, 0xfff5c0, -nx, -nz, defender, attacker);
      this.camera?.addKick?.(-nx * 1.4, -nz * 1.4, -0.7, 3.8);
      this.pixel?.triggerFlash(0.38, 0xfff8d8);
      this.audio?.playPerfectBrace();
      this.onCombatCallout?.('Perfect parry', tipFor(defender, 'They’re open. Strike, or grab with {grapple}', `${defender.spec.name} parried ${whom(attacker)}`), '#ffe885');
      applySpeciesSignatureDefense(this, defender, attacker, 'perfect_brace');
      return;
    }

    if (res.outcome === 'braced') {
      this.fx?.spawnScar?.(defender.x, defender.z, defender.yaw, 5.8, 'skid');
      this.fx?.dustPlume?.(defender.x, defender.z, mv.knockback >= 18 ? 10 : 5, 10.5);
      applySpeciesSignatureDefense(this, defender, attacker, 'braced');
    }

    const isCounter = res.outcome === 'interrupted' || res.outcome === 'grab_stuffed' || res.outcome === 'throat_backfire';
    const isSoft = res.outcome === 'soft_spot' || isCounter || res.outcome === 'whiff_punish' || res.outcome === 'guard_crush';
    const isArmored = res.outcome === 'armored' || res.outcome === 'braced';
    if (res.outcome === 'whiff_punish') rewardWhiffPunish(this, attacker, defender);
    else if (isCounter) rewardCounterHit(this, attacker, defender, res.outcome);
    attacker.boil = clamp(attacker.boil + mv.boilGain * TUNE.boilMul, 0, 100);
    attacker.hitShudder = Math.max(attacker.hitShudder, clamp(mv.hitstop * 5.2, 0.45, 1.15));
    attacker.hitShudderX = nx * 0.72;
    attacker.hitShudderZ = nz * 0.72;
    if (mv.knockback >= 15 && res.outcome !== 'braced') {
      this.fx?.spawnScar?.(defender.x, defender.z, attacker.yaw, 5.4, 'skid');
      this.fx?.dustPlume?.(defender.x, defender.z, 7, 9.4);
    }
    if (!mv.leapHeight && !isTailWhip && defender.phase !== 'clinch' && defender.phase !== 'grapple') {
      const baseWeld = mv.knockback >= 13 ? 0.15 : 0.095;
      const weldDur = isSoft ? baseWeld * 1.28 : isArmored ? baseWeld * 0.75 : baseWeld;
      const plowSpd = clamp(mv.knockback * (isSoft ? 1.24 : 1.08), 11.5, 24.0);
      attacker.plowTimer = weldDur;
      attacker.plowVx = nx * plowSpd;
      attacker.plowVz = nz * plowSpd;
      if (defender.isAlive && defender.phase !== 'toppled') {
        attacker.contactWeldTimer = weldDur;
        attacker._contactWeldPartner = defender;
      }
      this.audio?.playGrappleWrench?.(mv.knockback >= 13 ? 0.95 : 0.62);
    }
    const impactColor = isArmored ? 0xd8dce8 : attacker.spec.themeColor;
    const effHitstop = mv.hitstop * (isSoft ? 1.22 : isArmored ? 1.06 : 1.0);
    sample3DStrikeImpactPoint(attacker, defender, mv, nx, nz, _impactPt);
    if (mv.knockback >= 11 || isArmored) {
      this.fx?.clashHalo?.(_impactPt.x, _impactPt.y, _impactPt.z, Math.atan2(nx, nz), clamp(mv.knockback * 0.45, 5.2, 10.8), impactColor);
    }
    this._emitImpact(_impactPt.x, _impactPt.y, _impactPt.z, effHitstop, mv.knockback * (isSoft ? 0.11 : 0.095), impactColor, nx, nz, attacker, defender);
    this.audio?.playImpact(mv.kind === 'light' ? 0.72 : 1.05, res.outcome);

    if (res.brokenZone) {
      if (this.hazards) {
        this.hazards.spawn(res.brokenZone.breakHazard, defender.x, defender.z, 8.8, 14, defender.slot);
      }
      // Reward aggressive anatomy breaks with a modest comeback vitality rally!
      if (attacker.isAlive) attacker.hp = Math.min(attacker.spec.maxHp, attacker.hp + 70);
      this.camera?.addKick?.(nx * 1.8, nz * 1.8, -0.95, 4.4);
      this.pixel?.triggerFlash(0.45, 0xfff0c8);
      this.onCombatCallout?.('Armor broken', `${whose(defender)} ${res.brokenZone.name}`, '#ff8a4c');
    } else if (res.outcome === 'topple' || res.outcome === 'guard_crush') {
      this.camera?.addKick?.(nx * 1.9, nz * 1.9, -1.0, 4.8);
      if (res.outcome === 'guard_crush' && defender.phase !== 'toppled') {
        this.fx?.clashHalo?.(_impactPt.x, _impactPt.y, _impactPt.z, Math.atan2(nx, nz), 11.4, 0xffaa55);
        this.pixel?.triggerFlash?.(0.32, 0xffaa55);
        this.onCombatCallout?.('Guard broken', tipFor(attacker, `Hit ${defender.spec.name} now`, `${whose(defender)} block gave way`), '#ff9c4c');
      } else {
        this.onCombatCallout?.('Knocked down', tipFor(attacker, `Use {grapple} on ${defender.spec.name} for a power move`, `${who(defender)} went down`), '#ffd24c');
      }
    } else if (res.outcome === 'throat_backfire') {
      this.pixel?.triggerFlash(0.35, 0xffaa44);
      this.onCombatCallout?.('Breath interrupted', `${who(attacker)} hit ${whom(defender)} first`, '#ff7a45');
    } else if (res.outcome === 'grab_stuffed') {
      this.onCombatCallout?.('Grab stopped', `${who(attacker)} hit ${whom(defender)} first`, '#ff9852');
    } else if (res.outcome === 'soft_spot') {
      this.onCombatCallout?.('Weak spot hit', `${who(attacker)} dealt ${res.finalDamage}`);
    }
  }

  /** @param {number} x @param {number} y @param {number} z @param {number} hitstop @param {number} shake @param {number} color @param {number} [dirX=0] @param {number} [dirZ=0] @param {TitanFighter | null} [actorA=null] @param {TitanFighter | null} [actorB=null] */
  _emitImpact(x, y, z, hitstop, shake, color, dirX = 0, dirZ = 0, actorA = null, actorB = null) {
    const hs = hitstop * TUNE.hitstopMul;
    if (actorA || actorB) {
      if (actorA) actorA.hitstopTimer = Math.max(actorA.hitstopTimer || 0, hs);
      if (actorB) actorB.hitstopTimer = Math.max(actorB.hitstopTimer || 0, hs);
    } else {
      this.hitstopTimer = Math.max(this.hitstopTimer, hs);
    }
    const playerInvolved = this.isPlayerParticipant(actorA, actorB);
    if (playerInvolved && hitstop >= 0.12) {
      this.hitSlowDur = clamp(hitstop * 0.58, 0.09, 0.15);
      this.hitSlowTimer = Math.max(this.hitSlowTimer, this.hitSlowDur);
    }
    const camMul = playerInvolved ? 1.0 : 0.28;
    this.camera?.addShake(shake * 1.15 * camMul);
    if (playerInvolved) {
      const kickMag = clamp(shake * 1.35, 0.5, 2.5);
      const zoomPunch = hitstop >= 0.12 ? clamp(shake * 2.4, 1.8, 5.6) : 0.65;
      this.camera?.addKick?.(dirX * kickMag, dirZ * kickMag, -0.62 * clamp(shake, 0.5, 1.85), zoomPunch);
    }
    if (this.fx) {
      this.fx.burst(x, y, z, {
        count: 20,
        colors: [color, 0xffffff, 0xffe49c],
        speed: 24,
        size: 0.8,
        life: 0.6,
        dirX,
        dirZ,
      });
      this.fx.ring(x, z, 2.2, 16.5, color, 0.45);
      this.fx.ring(x, z, 1.2, 9.5, 0xffffff, 0.28, 0.18);
      if (hitstop >= 0.14) {
        this.fx.dustPlume?.(x, z, 9, 11.5);
        this.fx.weather?.pulseGust?.(dirX || 1, dirZ || 0, 14);
      }
    }
    if (this.pixel) {
      this.pixel.pulseWorldLight?.(x, y, z, color, hitstop >= 0.14 ? 1.55 : 1.15);
      if (hitstop >= 0.13) {
        this.pixel.triggerShockwave(_vShock.set(x, y, z), hitstop >= 0.18 ? 0.036 : 0.028);
        if (playerInvolved) {
          this.pixel.triggerFlash?.(hitstop >= 0.2 ? 0.18 : 0.1, color);
        }
      }
    }
  }
}
