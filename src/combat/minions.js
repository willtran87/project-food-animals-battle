// @ts-check
/** Half-Size Lesser-Form Minions (`src/combat/minions.js`). */
import * as THREE from 'three';
import { TUNE } from '../core/tune.js';
import { angleDiff, clamp, damp, rotateToward } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';
import { buildButterbackMinionRig, buildParfaitYetiMinionRig } from '../titans/minion-models-a.js';
import { buildSproutMantisMinionRig, buildTapiocaBasiliskMinionRig } from '../titans/minion-models-b.js';
import { updateMinionFullAnimation } from '../titans/organ-anim.js';
import { getMuzzleWorld } from './projectiles.js';
import { MINION_SPECS } from '../titans/minion-specs.js';
export { MINION_SPECS };

export const MINION_MODEL_SCALE = TITAN_SCALE * 1.12;

const _muz = new THREE.Vector3();

/** @typedef {import('../titans/minion-specs.js').MinionSpec} MinionSpec */

  /** @param {KB.TitanId} titanId */
  export function buildMinionRigForTitan(titanId) {
  switch (titanId) {
    case 'sandwich_tortoise':
      return buildButterbackMinionRig();
    case 'yogurt_yeti':
      return buildParfaitYetiMinionRig();
    case 'boba_basilisk':
      return buildTapiocaBasiliskMinionRig();
    case 'melon_mint_mantis':
      return buildSproutMantisMinionRig();
  }
}

export class MinionFighter {
  /** @param {number} index @param {MinionSpec} spec @param {ReturnType<typeof buildMinionRigForTitan>} rig */
  constructor(index, spec, rig) {
    this.index = index;
    this.spec = spec;
    this.rig = rig;
    /** @type {import('./fighter.js').TitanFighter | null} */
    this.owner = null;

    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.vx = 0;
    this.vz = 0;
    this.yaw = 0;
    this.hp = spec.maxHp;
    /** @type {'idle' | 'tell' | 'active' | 'recovery' | 'flinch' | 'ko'} */
    this.phase = 'idle';
    this.phaseTime = 0;
    this.phaseDur = 0;
    this.attackCooldown = 1.8;
    this.strikeDealt = false;
    this.slashSpawned = false;
    this.respawnTimer = 0;
    this.gaitPhase = index * 1.57;
    this.idleClock = index * 2.1;
    this.flankSign = index % 2 === 0 ? 1 : -1;
    this.flashTimer = 0;
    this.beamHitCooldown = 0;
    this._fissureMask = 0;

    // Compatible with `HudWorldOverlay` floating damage numbers
    this.hitSeq = 0;
    /** @type {{ dmg: number, outcome: string, mitPct: number, lateMs: number, relSigned: number } | null} */
    this.lastHitPopup = null;
    /** @type {'ally' | 'enemy' | null} */
    this.campaignTeam = null;
    this._herdShieldTimer = 0;
    this._syncPounceActive = false;
    this._pounceChaseT = 0;
    /** @type {any} */ (this)._escapingHatch = false;
    /** @type {any} */ (this)._hesitateTimer = 0;
    /** @type {any} */
    this._pounceTarget = null;
    this._assistCd = 0;
    this._reviveBlockedUntil = 0;
    this._customScale = 0;
    this._maxHp = spec.maxHp;
    this._isEliteAlpha = false;
    this._bodyProxy = { x: 0, z: 0, radius: spec.radius };
  }

  get isAlive() {
    return this.hp > 0 && this.phase !== 'ko';
  }

  /** @param {import('./fighter.js').TitanFighter} owner @param {number} x @param {number} z @param {number} yaw */
  spawnNear(owner, x, z, yaw) {
    this.owner = owner;
    this.x = x;
    this.y = 0;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.yaw = yaw;
    /** @type {any} */ (this)._prevAnimYaw = yaw;
    /** @type {any} */ (this)._bankRoll = 0;
    this.hp = this.spec.maxHp;
    this._maxHp = this.spec.maxHp;
    this._isEliteAlpha = false;
    this.phase = 'idle';
    this.phaseTime = 0;
    this.phaseDur = 0;
    this.attackCooldown = 0.75 + (this.index % 3) * 0.25;
    this.strikeDealt = false;
    this.slashSpawned = false;
    this.respawnTimer = 0;
    this.flashTimer = 0;
    this.beamHitCooldown = 0;
    this._fissureMask = 0;
    this._herdShieldTimer = 0;
    this._syncPounceActive = false;
    this._pounceChaseT = 0;
    /** @type {any} */ (this)._escapingHatch = false;
    /** @type {any} */ (this)._hesitateTimer = 0;
    this._pounceTarget = null;
    this._assistCd = 0;
    this.rig.root.visible = true;
    const sc = this._customScale || MINION_MODEL_SCALE;
    this.rig.root.scale.setScalar(sc);
    this.updateAnimation(1 / 60, 0);
  }

  /** @param {{ damage:number, knockX:number, knockZ:number, attackerTitan?:import('./fighter.js').TitanFighter|null }} hit @returns {'hit'|'ko'|'ignored'} */
  receiveHit(hit) {
    if (!this.isAlive) return 'ignored';
    const shielded = this._herdShieldTimer > 0;
    const dmg = Math.max(1, Math.round(hit.damage * (shielded ? 0.25 : 1.0)));
    this.hp = Math.max(0, this.hp - dmg);
    if (!shielded) {
      this.vx += hit.knockX;
      this.vz += hit.knockZ;
    }
    this.flashTimer = 0.16;

    const ko = this.hp <= 0;
    if (ko) {
      this.phase = 'ko';
      this.phaseTime = 0;
      this.phaseDur = 1.65;
      this.respawnTimer = 15.0;
      if (hit.attackerTitan && hit.attackerTitan.isAlive) {
        hit.attackerTitan.boil = clamp(hit.attackerTitan.boil + 15 * TUNE.boilMul, 0, 100);
        hit.attackerTitan.stamina = Math.min(hit.attackerTitan.spec.maxStamina, hit.attackerTitan.stamina + 20);
      }
    } else if (!shielded && this.phase !== 'active' && (!this._isEliteAlpha || dmg >= 130)) {
      this.phase = 'flinch';
      this.phaseTime = 0;
      this.phaseDur = 0.26;
    }

    this.hitSeq++;
    this.lastHitPopup = {
      dmg,
      outcome: ko ? 'ko' : shielded ? 'brace' : 'clean',
      mitPct: shielded ? 75 : 0,
      lateMs: 0,
      relSigned: 0,
    };
    return ko ? 'ko' : 'hit';
  }

  /** @param {number} dt @param {number} moveSpeed */
  updateAnimation(dt, moveSpeed) {
    updateMinionFullAnimation(this, dt, moveSpeed, this._customScale || MINION_MODEL_SCALE);
  }
}

export class MinionManager {
  /** @param {{ scene:THREE.Scene, city:any, hazards:any, fx:any, audio:any }} deps */
  constructor(deps) {
    this.scene = deps.scene;
    this.city = deps.city;
    this.hazards = deps.hazards;
    this.fx = deps.fx;
    this.audio = deps.audio;

    /** @type {KB.TitanId[]} */
    const order = ['sandwich_tortoise', 'yogurt_yeti', 'boba_basilisk', 'melon_mint_mantis'];
    /** @type {MinionFighter[]} */
    this.pool = order.map((titanId, idx) => {
      const rig = buildMinionRigForTitan(titanId);
      this.scene.add(rig.root);
      return new MinionFighter(idx, MINION_SPECS[titanId], rig);
    });

    /** @type {WeakMap<import('./fighter.js').TitanFighter, { moveSeq: string, mask: number }>} */
    this._titanSwingTracker = new WeakMap();
  }

  /** @param {boolean} on */
  setWarmVisibility(on) {
    for (const m of this.pool) {
      m.rig.root.visible = on;
    }
  }

  /** @param {import('./fighter.js').TitanFighter[]} roster */
  reset(roster) {
    for (const m of this.pool) {
      m.campaignTeam = null;
      m._customScale = 0;
      m._isEliteAlpha = false;
      m._maxHp = m.spec.maxHp;
      m._assistCd = 0;
      m._reviveBlockedUntil = 0;
      const owner = roster.find((f) => f.spec.id === m.spec.parentTitanId) || null;
      if (!owner) {
        m.owner = null;
        m.hp = 0;
        m.phase = 'ko';
        m.phaseTime = 99;
        m.phaseDur = 1;
        m.rig.root.visible = false;
        continue;
      }
      const pos = this._computeCompanionSpawn(owner, m);
      m.spawnNear(owner, pos.x, pos.z, owner.yaw);
    }
    this._resolveEntitySeparation(roster);
    for (const m of this.pool) {
      if (!m.isAlive) continue;
      m._bodyProxy.x = m.x;
      m._bodyProxy.z = m.z;
      this.city.resolveBody(m._bodyProxy, 0, 0);
      m.x = m._bodyProxy.x;
      m.z = m._bodyProxy.z;
    }
    this._resolveEntitySeparation(roster);
  }

  /** @param {import('./fighter.js').TitanFighter} owner @param {MinionFighter} m */
  _computeCompanionSpawn(owner, m) {
    const rightX = Math.cos(owner.yaw);
    const rightZ = -Math.sin(owner.yaw);
    const fwdX = Math.sin(owner.yaw);
    const fwdZ = Math.cos(owner.yaw);
    const proxy = {
      x: owner.x + rightX * (8.6 * m.flankSign) - fwdX * 1.8,
      z: owner.z + rightZ * (8.6 * m.flankSign) - fwdZ * 1.8,
      radius: m.spec.radius,
    };
    this.city.resolveBody(proxy, 0, 0);
    return proxy;
  }

  /**
   * Point-blank `[F]` Grapple Crush-Punt against an enemy Companion Minion when no Rival Titan is in grab range!
   * @param {import('./fighter.js').TitanFighter} titan
   * @param {import('./clash.js').CombatResolver} resolver
   * @param {number} aimYaw
   */
  tryGrappleCrushMinion(titan, resolver, aimYaw) {
    if (!titan || !titan.isAlive || !titan.canAct) return false;
    /** @type {MinionFighter | null} */
    let best = null;
    let bestScore = Infinity;
    for (const m of this.pool) {
      if (!m.isAlive || m.owner === titan) continue;
      const dx = m.x - titan.x;
      const dz = m.z - titan.z;
      const d = Math.hypot(dx, dz);
      if (d > 14.2) continue;
      const err = Math.abs(angleDiff(aimYaw, Math.atan2(dx, dz)));
      if (d > 8.6 && err > 1.45) continue;
      const score = d + err * 4.5;
      if (score < bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (!best) return false;
    if (titan.stamina < 12) {
      titan.rejectKind = 'stamina';
      titan.rejectTimer = 0.45;
      return false;
    }
    titan.stamina = Math.max(0, titan.stamina - 12);
    titan.staminaDelay = 0.65;
    titan.yaw = Math.atan2(best.x - titan.x, best.z - titan.z);
    const sx = Math.sin(aimYaw);
    const sz = Math.cos(aimYaw);
    const out = best.receiveHit({
      damage: 148,
      knockX: sx * 28,
      knockZ: sz * 28,
      attackerTitan: titan,
    });
    titan.phase = 'recovery';
    titan.phaseTime = 0;
    titan.phaseDur = 0.42;
    titan.currentMove = null;
    titan.boil = clamp(titan.boil + 12 * TUNE.boilMul, 0, 100);
    this._spawnMinionHitFx(best, out === 'ko');
    this.fx.spawnScar?.(best.x, best.z, aimYaw, 4.6, 'crater');
    this.audio.playImpact(0.88, 'clean');
    resolver?.camera?.addShake?.(0.55);
    resolver?.onCombatCallout?.('MINION CRUSH-PUNT!', `${titan.spec.name} Stomp-Hurled ${best.spec.name}!`, '#ffd24c');
    return true;
  }

  /**
   * @param {import('./fighter.js').TitanFighter} owner
   * @param {import('./fighter.js').TitanFighter|null} targetTitan
   * @param {import('./clash.js').CombatResolver|null} [resolver=null]
   * @param {boolean} [forceConsume=false]
   * @param {boolean} [noConsume=false]
   */
  commandCompanion(owner, targetTitan, resolver = null, forceConsume = false, noConsume = false) {
    if (!owner || !owner.isAlive) return '';
    const m = this.pool.find((p) => p.owner === owner && p.isAlive);
    if (!m) return '';

    const lowHp = owner.hp <= owner.spec.maxHp * 0.42;
    if (!noConsume && (forceConsume || lowHp) && Math.hypot(m.x - owner.x, m.z - owner.z) <= 28.0) {
      m.hp = 0;
      m.phase = 'ko';
      m.phaseTime = 0;
      m.phaseDur = 1.1;
      m.respawnTimer = 16.0;
      owner.hp = Math.min(owner.spec.maxHp, owner.hp + 210);
      owner.stamina = Math.min(owner.spec.maxStamina, owner.stamina + 35);
      owner.boil = clamp(owner.boil + 32 * TUNE.boilMul, 0, 100);
      this._spawnMinionHitFx(m, true);
      resolver?.onCombatCallout?.('CULINARY FEAST!', `${owner.spec.name} Devoured ${m.spec.name} (+210 HP / +32 Boil)!`, '#8effb2');
      return 'consume';
    }

    if (m._assistCd > 0) {
      if (noConsume) {
        resolver?.onCombatCallout?.('PIP REGROUPING', `Butterback-07 Ready in ${m._assistCd.toFixed(1)}s!`, '#ffe27a');
      }
      return 'cooldown';
    }

    /** @type {{ x: number, z: number, name: string, ref?: any, bld?: any } | null} */
    let tgt = targetTitan && targetTitan.isAlive ? { x: targetTitan.x, z: targetTitan.z, name: targetTitan.spec.name, ref: targetTitan } : null;
    if (!tgt && noConsume) {
      const foe = this.pool.find((p) => p.isAlive && p.owner && p.owner !== owner);
      if (foe) tgt = { x: foe.x, z: foe.z, name: foe.spec.name, ref: foe };
    }
    if (!tgt && noConsume && this.city?.buildings?.length) {
      let bestB = null;
      let bestD = Infinity;
      for (const b of this.city.buildings) {
        if (b.destroyed) continue;
        const prio = /mock_|seawall|cloning|substation|umbilical|desalination/.test(b.kind) ? 0.5 : 1.0;
        const d = Math.hypot(b.x - m.x, b.z - m.z) * prio;
        if (d < bestD) { bestD = d; bestB = b; }
      }
      if (bestB) tgt = { x: bestB.x, z: bestB.z, name: 'Facility Target', bld: bestB };
    }
    if (!tgt) return '';
    const dx = tgt.x - m.x;
    const dz = tgt.z - m.z;
    const dist = Math.hypot(dx, dz) || 1;
    m.yaw = Math.atan2(dx, dz);
    m._syncPounceActive = true;
    m.strikeDealt = false;
    m.slashSpawned = false;
    m.attackCooldown = 0;
    m._assistCd = 6.0;
    if (!tgt.bld && dist > 13.5) {
      m._pounceChaseT = 0.78;
      m._pounceTarget = tgt.ref || null;
      m.phase = 'idle';
      m.phaseTime = 0;
    } else {
      m._pounceChaseT = 0;
      m._pounceTarget = null;
      m.vx = (dx / dist) * 34.0;
      m.vz = (dz / dist) * 34.0;
      m.phase = 'active';
      m.phaseTime = 0;
      m.phaseDur = m.spec.activeDur * 1.45;
    }
    this.fx.ring(m.x, m.z, 0.9, 5.8, m.spec.slashColor, 0.35);
    if (tgt.bld) {
      this.city.damageArea(tgt.x, tgt.z, 7.5, 2, 95);
      this.fx.ring(tgt.x, tgt.z, 1.2, 7.8, 0xffd866, 0.42);
      owner.boil = clamp(owner.boil + 12 * TUNE.boilMul, 0, 100);
      this.audio?.playPipVocal?.('yip');
      resolver?.onCombatCallout?.('PIP DEMOLITION RAM!', 'Butterback-07 ("Pip") Smashed Objective (+12 Boil)!', '#8effb2');
    } else if (noConsume) {
      owner.boil = clamp(owner.boil + 10 * TUNE.boilMul, 0, 100);
      this.audio?.playPipVocal?.('yip');
      resolver?.onCombatCallout?.('PIP SYNC-POUNCE!', `Butterback-07 ("Pip") Lunged at ${tgt.name} (+10 Boil)!`, '#8effb2');
    } else {
      resolver?.onCombatCallout?.('COMPANION SYNC-POUNCE!', `${m.spec.name} Lunged at ${tgt.name}!`, '#8effb2');
    }
    return 'assist';
  }

  /** @param {number} dt @param {import('./fighter.js').TitanFighter | null} pmAtk @param {import('./fighter.js').TitanFighter | null} pmVic */
  updateDuringPowerMove(dt, pmAtk, pmVic) {
    for (const m of this.pool) {
      if (!m.isAlive) continue;
      for (const actor of [pmAtk, pmVic]) {
        if (!actor) continue;
        const dx = m.x - actor.x;
        const dz = m.z - actor.z;
        const d = Math.hypot(dx, dz) || 0.01;
        const minSep = m.spec.radius + actor.spec.radius + 1.8;
        if (d < minSep) {
          m.x += (dx / d) * (minSep - d);
          m.z += (dz / d) * (minSep - d);
        }
      }
      m._bodyProxy.x = m.x;
      m._bodyProxy.z = m.z;
      this.city.resolveBody(m._bodyProxy, 1, 15);
      m.x = m._bodyProxy.x;
      m.z = m._bodyProxy.z;
      m.updateAnimation(dt, 0);
    }
  }

  /** @param {number} dt @param {import('./fighter.js').TitanFighter[]} roster @param {import('./clash.js').CombatResolver} resolver @param {boolean} inHitstop */
  update(dt, roster, resolver, inHitstop) {
    if (inHitstop) {
      for (const m of this.pool) {
        if (m.rig.root.visible) m.updateAnimation(0, 0);
      }
      return;
    }

    // 1. Check incoming Titan melee strikes, Breath Beams, mortars & fissures against enemy minions!
    this._resolveTitanAttacksAgainstMinions(dt, roster, resolver);
    const matchVictor = roster.find((f) => f.isAlive && f.victoryActive) || null;

    // 2. Step each minion's state machine, AI steering, attacks & respawn waves
    for (const m of this.pool) {
      if (m.flashTimer > 0) m.flashTimer = Math.max(0, m.flashTimer - dt);
      if (m.beamHitCooldown > 0) m.beamHitCooldown = Math.max(0, m.beamHitCooldown - dt);
      if (m._herdShieldTimer > 0) m._herdShieldTimer = Math.max(0, m._herdShieldTimer - dt);
      if (m._assistCd > 0) m._assistCd = Math.max(0, m._assistCd - dt);

      if (matchVictor && m.owner && m.owner.slot !== matchVictor.slot && m.isAlive) {
        m.receiveHit({ damage: 9999, knockX: 0, knockZ: 0 });
        this._spawnMinionHitFx(m, true);
      }

      if (m.phase === 'ko') {
        m._syncPounceActive = false;
        m._pounceChaseT = 0;
        m._pounceTarget = null;
        m.phaseTime += dt;
        if (m.phaseTime >= m.phaseDur) {
          m.rig.root.visible = false;
        } else {
          m.updateAnimation(dt, 0);
        }
        if (m.owner && m.owner.isAlive) {
          m.respawnTimer = matchVictor === m.owner ? Math.min(m.respawnTimer, 0.35) - dt : m.respawnTimer - dt;
          if (m.respawnTimer <= 0) {
            const pos = this._computeCompanionSpawn(m.owner, m);
            m.spawnNear(m.owner, pos.x, pos.z, m.owner.yaw);
            this.fx.ring(m.x, m.z, 0.9, 5.2, m.owner.spec.themeColor, 0.42);
            this.fx.dustPlume(m.x, m.z, 6, 5.4);
          }
        }
        continue;
      }

      const ma = /** @type {any} */ (m);
      if (ma._escapingHatch) { m.updateAnimation(dt, 14.0); continue; }
      if (ma._hesitateTimer > 0) ma._hesitateTimer = Math.max(0, ma._hesitateTimer - dt);
      if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - dt);

      const isVictorCompanion = Boolean(matchVictor && m.owner && m.owner.slot === matchVictor.slot);
      if (isVictorCompanion && m.phase !== 'idle') {
        m.phase = 'idle';
        m.phaseTime = 0;
      }
      const target = matchVictor ? null : this._pickTarget(m, roster);
      let moveSpeed = 0;

      m.x += m.vx * dt;
      m.z += m.vz * dt;
      m.vx = damp(m.vx, 0, 8.5, dt);
      m.vz = damp(m.vz, 0, 8.5, dt);

      if (m.phase === 'idle') {
        if (m._pounceChaseT > 0 && m._pounceTarget?.isAlive) {
          m._pounceChaseT -= dt;
          const dx = m._pounceTarget.x - m.x;
          const dz = m._pounceTarget.z - m.z;
          const dist = Math.hypot(dx, dz) || 0.01;
          m.yaw = Math.atan2(dx, dz);
          if (dist <= 12.5 || m._pounceChaseT <= 0) {
            m._pounceChaseT = 0;
            m._pounceTarget = null;
            m.vx = (dx / dist) * 32.0;
            m.vz = (dz / dist) * 32.0;
            m.phase = 'active';
            m.phaseTime = 0;
            m.phaseDur = m.spec.activeDur * 1.45;
            m.strikeDealt = false;
            m.slashSpawned = false;
          } else {
            moveSpeed = 36.0;
            m.x += (dx / dist) * moveSpeed * dt;
            m.z += (dz / dist) * moveSpeed * dt;
          }
        } else if (target && !(ma._hesitateTimer > 0)) {
          const dx = target.x - m.x;
          const dz = target.z - m.z;
          const dist = Math.hypot(dx, dz) || 0.01;
          const desiredYaw = Math.atan2(dx, dz);
          m.yaw = rotateToward(m.yaw, desiredYaw, m.spec.turnSpeed * dt);

          const engageDist = m.spec.attackRange + (target.isTitan ? target.ref.spec.radius * 0.96 : target.ref.spec.radius * 0.55);
          if (dist <= engageDist && m.attackCooldown <= 0 && Math.abs(angleDiff(m.yaw, desiredYaw)) < 0.65) {
            m.phase = 'tell';
            m.phaseTime = 0;
            m.phaseDur = m.spec.tellDur;
            m.strikeDealt = false;
            m.slashSpawned = false;
          } else if (dist > engageDist * 0.84) {
            const tangX = Math.cos(desiredYaw) * m.flankSign * 0.24;
            const tangZ = -Math.sin(desiredYaw) * m.flankSign * 0.24;
            const dirX = dx / dist + tangX;
            const dirZ = dz / dist + tangZ;
            const dLen = Math.hypot(dirX, dirZ) || 1;
            const hazardSlow = this._sampleHazardSpeedMul(m);
            moveSpeed = m.spec.walkSpeed * hazardSlow;
            m.x += (dirX / dLen) * moveSpeed * dt;
            m.z += (dirZ / dLen) * moveSpeed * dt;
          }
        } else if (m.owner && m.owner.isAlive) {
          const soloObj = ma.owner._campaignSolo && m.attackCooldown <= 0
            ? this.city?.buildings?.find((b) => !b.destroyed && Math.hypot(b.x - m.x, b.z - m.z) < 16.0) : null;
          if (soloObj) {
            m.yaw = Math.atan2(soloObj.x - m.x, soloObj.z - m.z);
            m.phase = 'active';
            m.phaseTime = 0;
            m.phaseDur = m.spec.activeDur;
            m.strikeDealt = false;
            m.slashSpawned = false;
          } else {
            const goal = this._computeCompanionSpawn(m.owner, m);
            const dx = goal.x - m.x;
            const dz = goal.z - m.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 2.2) {
              m.yaw = rotateToward(m.yaw, Math.atan2(dx, dz), m.spec.turnSpeed * dt);
              moveSpeed = m.spec.walkSpeed * (isVictorCompanion ? 1.15 : 0.8);
              m.x += (dx / dist) * moveSpeed * dt;
              m.z += (dz / dist) * moveSpeed * dt;
            } else if (isVictorCompanion) {
              m.yaw = rotateToward(m.yaw, m.owner.yaw, m.spec.turnSpeed * 1.4 * dt);
            }
          }
        }
      } else if (m.phase === 'tell') {
        m.phaseTime += dt;
        // Lock minion pounce direction during the final 50% of `tell` so sidesteps evade cleanly!
        if (target && m.phaseTime < m.phaseDur * 0.5) {
          m.yaw = rotateToward(m.yaw, Math.atan2(target.x - m.x, target.z - m.z), m.spec.turnSpeed * 1.1 * dt);
        }
        if (m.phaseTime >= m.phaseDur) {
          m.phase = 'active';
          m.phaseTime = 0;
          m.phaseDur = m.spec.activeDur;
        }
      } else if (m.phase === 'active') {
        m.phaseTime += dt;
        const lunge = m.spec.lungeSpeed * (1 - (m.phaseTime / Math.max(0.05, m.phaseDur)) * 0.45);
        m.x += Math.sin(m.yaw) * lunge * dt;
        m.z += Math.cos(m.yaw) * lunge * dt;
        moveSpeed = lunge;

        if (!m.slashSpawned && m.phaseTime >= m.phaseDur * 0.18) {
          m.slashSpawned = true;
          this.fx.slashArc(
            m.x + Math.sin(m.yaw) * 1.9,
            4.2,
            m.z + Math.cos(m.yaw) * 1.9,
            m.yaw,
            m.spec.attackRange * 0.72,
            m.spec.slashColor,
            m.flankSign < 0
          );
        }
        if (!m.strikeDealt && m.phaseTime >= m.phaseDur * 0.36) {
          m.strikeDealt = true;
          this._executeMinionStrike(m, roster, resolver);
        }
        if (m.phaseTime >= m.phaseDur) {
          m._syncPounceActive = false;
          m._pounceChaseT = 0;
          m._pounceTarget = null;
          m.phase = 'recovery';
          m.phaseTime = 0;
          m.phaseDur = m.spec.recoveryDur;
          m.attackCooldown = m._isEliteAlpha ? 1.85 : 3.8;
        }
      } else if (m.phase === 'recovery' || m.phase === 'flinch') {
        m.phaseTime += dt;
        if (m.phaseTime >= m.phaseDur) {
          m.phase = 'idle';
          m.phaseTime = 0;
        }
      }

      // 3. Building collision & street prop crush
      const isLunging = m.phase === 'active';
      m._bodyProxy.x = m.x;
      m._bodyProxy.z = m.z;
      m._bodyProxy.radius = m.spec.radius * (m._isEliteAlpha ? 1.32 : 1.0);
      this.city.resolveBody(m._bodyProxy, isLunging ? 2 : 1, isLunging ? 34 : 10);
      m.x = m._bodyProxy.x;
      m.z = m._bodyProxy.z;

      m.updateAnimation(dt, moveSpeed);
    }

    // 4. Zero-clip physical separation against all 4 Apex Titans and sibling/rival Minions
    this._resolveEntitySeparation(roster);
  }

  /**
   * @param {MinionFighter} m
   */
  _sampleHazardSpeedMul(m) {
    let mul = 1.0;
    for (const h of this.hazards.pool) {
      if (h.ttl <= 0) continue;
      if (m.owner && h.ownerId === m.owner.slot) continue;
      const d = Math.hypot(m.x - h.x, m.z - h.z);
      if (d < h.radius) {
        if (h.kind === 'tapioca') mul = Math.min(mul, 0.58);
        else if (h.kind === 'frost') mul = Math.min(mul, 0.72);
      }
    }
    return mul;
  }

  /** @param {MinionFighter} m @param {import('./fighter.js').TitanFighter} t */
  _sameTeamTitan(m, t) {
    return m.owner === t || (m.campaignTeam === 'ally' && t.slot === 0) || (m.campaignTeam === 'enemy' && t.slot > 0);
  }
  /** @param {MinionFighter} a @param {MinionFighter} b */
  _sameTeamMinion(a, b) {
    return (a.campaignTeam && b.campaignTeam && a.campaignTeam === b.campaignTeam) || (a.owner && b.owner && a.owner.slot === b.owner.slot);
  }

  /** @param {MinionFighter} m @param {import('./fighter.js').TitanFighter[]} roster */
  _pickTarget(m, roster) {
    /** @type {{ isTitan: true, ref: import('./fighter.js').TitanFighter, x: number, z: number } | { isTitan: false, ref: MinionFighter, x: number, z: number } | null} */
    let best = null;
    let bestScore = Infinity;

    for (const other of this.pool) {
      if (other === m || !other.isAlive || /** @type {any} */ (other)._escapingHatch || this._sameTeamMinion(m, other)) continue;
      const d = Math.hypot(other.x - m.x, other.z - m.z);
      const score = d < 18.0 ? d * 0.72 : d * 1.05;
      if (score < bestScore) { bestScore = score; best = { isTitan: false, ref: other, x: other.x, z: other.z }; }
    }

    const ownerPref = m.owner?._preferredTarget;
    for (const f of roster) {
      if (!f.isAlive || this._sameTeamTitan(m, f) || f.phase === 'power_victim') continue;
      const score = Math.hypot(f.x - m.x, f.z - m.z) * (ownerPref === f ? 0.82 : 1.0);
      if (score < bestScore) { bestScore = score; best = { isTitan: true, ref: f, x: f.x, z: f.z }; }
    }
    return best;
  }

  /** @param {MinionFighter} atk @param {import('./fighter.js').TitanFighter[]} roster @param {import('./clash.js').CombatResolver} resolver */
  _executeMinionStrike(atk, roster, resolver) {
    const sinY = Math.sin(atk.yaw);
    const cosY = Math.cos(atk.yaw);
    if (typeof this.city.strikeBuildingAt === 'function') {
      this.city.strikeBuildingAt(atk.x + sinY * 3.1, 3.8, atk.z + cosY * 3.1, 2.8, 1, 26, sinY, cosY);
    }

    for (const def of this.pool) {
      if (def === atk || !def.isAlive || this._sameTeamMinion(atk, def)) continue;
      const dx = def.x - atk.x, dz = def.z - atk.z;
      if (Math.hypot(dx, dz) <= atk.spec.attackRange + def.spec.radius * 0.55 && Math.abs(angleDiff(atk.yaw, Math.atan2(dx, dz))) <= 1.2) {
        const out = def.receiveHit({ damage: Math.round(atk.spec.attackDamage * 1.45), knockX: sinY * 9.5, knockZ: cosY * 9.5, attackerTitan: atk.owner });
        this._spawnMinionHitFx(def, out === 'ko');
        if (atk.owner?.isAlive) atk.owner.boil = clamp(atk.owner.boil + 3.0 * TUNE.boilMul, 0, 100);
        return;
      }
    }

    const sp = Boolean(atk._syncPounceActive);
    const isAlpha = Boolean(atk._isEliteAlpha);
    const atkBonus = sp ? 4.5 : isAlpha ? 2.4 : 0;
    const dmgMul = sp ? 2.1 : isAlpha ? 1.85 : 1.0;

    for (const f of roster) {
      if (!f.isAlive || this._sameTeamTitan(atk, f) || f.phase === 'power_victim' || f.phase === 'clinch' || f.phase === 'grapple') continue;
      const dx = f.x - atk.x, dz = f.z - atk.z;
      if (Math.hypot(dx, dz) <= atk.spec.attackRange + atkBonus + f.spec.radius * 1.05 && Math.abs(angleDiff(atk.yaw, Math.atan2(dx, dz))) <= 1.35) {
        const kn = sp ? 5.2 : isAlpha ? 6.5 : 2.2;
        f.receiveHit({
          damage: Math.round(atk.spec.attackDamage * dmgMul), armorDamage: Math.round(atk.spec.attackDamage * 0.75 * dmgMul), balanceDamage: 0,
          knockX: sinY * kn, knockZ: cosY * kn, attackerX: atk.x, attackerZ: atk.z, clockTime: resolver.clockTime, minorChip: !sp && !isAlpha,
        });
        if (isAlpha) this.hazards.spawn('mint_acid', f.x, f.z, 5.2, 8.5, 1);
        if (f.isAlive && f.phase !== 'toppled') {
          f.balance = clamp(f.balance + atk.spec.balanceDamage * (sp ? 1.55 : 0.55) * TUNE.staggerMul, 0, f.spec.maxBalance);
        }
        this.fx.burst(atk.x + sinY * 3.4, 4.8, atk.z + cosY * 3.4, { count: 7, colors: atk.spec.burstColors, speed: 13, size: 0.45, life: 0.38 });
        if (atk.owner?.isAlive) atk.owner.boil = clamp(atk.owner.boil + 4.0 * TUNE.boilMul, 0, 100);
        return;
      }
    }
  }

  /** @param {number} dt @param {import('./fighter.js').TitanFighter[]} roster @param {import('./clash.js').CombatResolver} resolver */
  _resolveTitanAttacksAgainstMinions(dt, roster, resolver) {
    for (const atk of roster) {
      if (!atk.isAlive) continue;
      const mv = atk.currentMove;
      if (!mv || atk.phase !== 'active') {
        const tr = this._titanSwingTracker.get(atk);
        if (tr) tr.mask = 0;
        continue;
      }
      const seqKey = `${mv.id}:${atk.phaseDur.toFixed(3)}`;
      let tracker = this._titanSwingTracker.get(atk);
      if (!tracker || tracker.moveSeq !== seqKey || atk.phaseTime < dt * 1.5) {
        tracker = { moveSeq: seqKey, mask: 0 };
        this._titanSwingTracker.set(atk, tracker);
      }

      if (mv.kind === 'breath') {
        getMuzzleWorld(atk, _muz);
        const dirX = Math.sin(atk.yaw), dirZ = Math.cos(atk.yaw);
        for (const m of this.pool) {
          if (!m.isAlive || m.beamHitCooldown > 0 || this._sameTeamTitan(m, atk)) continue;
          const rx = m.x - _muz.x, rz = m.z - _muz.z;
          const along = rx * dirX + rz * dirZ;
          if (along > 1.0 && along < mv.range && Math.abs(rx * dirZ - rz * dirX) <= m.spec.radius + 2.1) {
            m.beamHitCooldown = 0.22;
            const out = m.receiveHit({ damage: 46, knockX: dirX * 8.5, knockZ: dirZ * 8.5, attackerTitan: atk });
            this._spawnMinionHitFx(m, out === 'ko');
          }
        }
        continue;
      }

      if (atk.phaseTime < atk.phaseDur * (mv.leapHeight ? 0.7 : 0.16)) continue;
      const isTailWhip = (atk.spec.id === 'sandwich_tortoise' || atk.spec.id === 'boba_basilisk') && mv.id === 'heavy';
      const baseReach = mv.leapHeight ? mv.range + 2.0 : (isTailWhip ? 13.4 : Math.max(11.0, mv.range * 0.92)) * TITAN_SCALE;

      for (const m of this.pool) {
        if (!m.isAlive || this._sameTeamTitan(m, atk)) continue;
        const bit = 1 << m.index;
        if ((tracker.mask & bit) !== 0) continue;
        const dx = m.x - atk.x, dz = m.z - atk.z, dist = Math.hypot(dx, dz);
        if (dist > baseReach + m.spec.radius * 0.6) continue;
        if (!mv.leapHeight && dist > 6.5 * TITAN_SCALE && Math.abs(angleDiff(atk.yaw, Math.atan2(dx, dz))) > mv.arc * 0.5 + 0.36) continue;

        tracker.mask |= bit;
        atk.moveHitConfirmed = true;
        const nx = dist > 0.01 ? dx / dist : Math.sin(atk.yaw);
        const nz = dist > 0.01 ? dz / dist : Math.cos(atk.yaw);
        const kn = Math.max(12, mv.knockback * 0.9);
        const out = m.receiveHit({ damage: Math.round(mv.damage * 1.18), knockX: nx * kn, knockZ: nz * kn, attackerTitan: atk });
        this._spawnMinionHitFx(m, out === 'ko');
        if (atk.slot === 0) resolver.hitstopTimer = Math.max(resolver.hitstopTimer, 0.028 * TUNE.hitstopMul);
        this.audio.playImpact(0.72, 'clean');
      }
    }

    for (const proj of resolver.mortars) {
      if (!proj.active || proj.y > 9.5) continue;
      const caster = roster.find((f) => f.slot === proj.ownerSlot) || null;
      for (const m of this.pool) {
        if (!m.isAlive || (caster && this._sameTeamTitan(m, caster))) continue;
        if (Math.hypot(m.x - proj.x, m.z - proj.z) <= m.spec.radius + 3.2) {
          proj.y = 0.2;
          const out = m.receiveHit({ damage: 64, knockX: (proj.vx / 30) * 11, knockZ: (proj.vz / 30) * 11, attackerTitan: caster });
          this._spawnMinionHitFx(m, out === 'ko');
        }
      }
    }

    for (let fi = 0; fi < resolver.fissures.length; fi++) {
      const fs = resolver.fissures[fi];
      if (!fs.active) continue;
      const fx = fs.ox + fs.dx * fs.dist, fz = fs.oz + fs.dz * fs.dist;
      const caster = roster.find((f) => f.slot === fs.ownerSlot) || null;
      const fBit = 1 << fi;
      for (const m of this.pool) {
        if (!m.isAlive || (caster && this._sameTeamTitan(m, caster))) continue;
        if (fs.dist < 2.5) m._fissureMask &= ~fBit;
        if ((m._fissureMask & fBit) !== 0) continue;
        if (Math.hypot(m.x - fx, m.z - fz) <= m.spec.radius + 3.4) {
          m._fissureMask |= fBit;
          const out = m.receiveHit({ damage: 58, knockX: fs.dx * 11, knockZ: fs.dz * 11, attackerTitan: caster });
          this._spawnMinionHitFx(m, out === 'ko');
        }
      }
    }
  }

  /** @param {MinionFighter} m @param {boolean} isKo */
  _spawnMinionHitFx(m, isKo) {
    this.fx.burst(m.x, 4.4, m.z, { count: isKo ? 16 : 8, colors: m.spec.burstColors, speed: isKo ? 19 : 13, size: isKo ? 0.65 : 0.45, life: isKo ? 0.55 : 0.38 });
    this.fx.ring(m.x, m.z, 0.9, isKo ? 6.4 : 3.8, m.spec.slashColor, 0.35);
    if (isKo && this.hazards && m.owner) this.hazards.spawn(m.spec.hazard, m.x, m.z, 4.8, 10.5, m.owner.slot);
  }

  /** @param {import('./fighter.js').TitanFighter[]} roster */
  _resolveEntitySeparation(roster) {
    for (let i = 0; i < this.pool.length; i++) {
      const a = this.pool[i];
      if (!a.isAlive) continue;

      for (const t of roster) {
        if (!t.isAlive) continue;
        const dx = a.x - t.x;
        const dz = a.z - t.z;
        const d = Math.hypot(dx, dz) || 0.01;
        const tSpeed = Math.hypot(t.vx || 0, t.vz || 0);
        const minSep = a.spec.radius + t.spec.radius + (tSpeed > 4 ? 1.45 : 0.55);
        if (d < minSep) {
          const push = minSep - d;
          const nx = dx / d;
          const nz = dz / d;
          a.x += nx * push;
          a.z += nz * push;
            if (tSpeed > 3.5) {
            const latSign = nx * (t.vz || 0) - nz * (t.vx || 0) >= 0 ? 1 : -1;
            const tx = (t.vz || 0) / tSpeed * latSign;
            const tz = -(t.vx || 0) / tSpeed * latSign;
            a.x += tx * Math.min(1.2, push * 0.85);
            a.z += tz * Math.min(1.2, push * 0.85);
          }
        }
      }

      for (let j = i + 1; j < this.pool.length; j++) {
        const b = this.pool[j];
        if (!b.isAlive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz) || 0.01;
        const minSep = a.spec.radius + b.spec.radius + 0.35;
        if (d < minSep) {
          const half = (minSep - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * half;
          a.z -= nz * half;
          b.x += nx * half;
          b.z += nz * half;
        }
      }

      a.rig.root.position.x = a.x;
      a.rig.root.position.z = a.z;
    }
  }

  serialize() {
    return this.pool.filter((m) => m.owner !== null).map((m) => ({
      id: m.spec.id,
      name: m.spec.name,
      epithet: m.spec.epithet,
      parentTitanId: m.spec.parentTitanId,
      scaleRatio: m.spec.scaleRatio,
      heightMeters: m.spec.heightMeters,
      x: +m.x.toFixed(2),
      y: +m.y.toFixed(2),
      z: +m.z.toFixed(2),
      yaw: +m.yaw.toFixed(2),
      hp: Math.round(m.hp),
      maxHp: m.spec.maxHp,
      phase: m.phase,
    }));
  }
}
