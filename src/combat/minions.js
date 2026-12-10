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

export const MINION_MODEL_SCALE = TITAN_SCALE * 1.12;

const _muz = new THREE.Vector3();

/** @typedef {{ id:string, parentTitanId:KB.TitanId, name:string, epithet:string, scaleRatio:number, heightMeters:number, weightTons:number, radius:number, maxHp:number, walkSpeed:number, turnSpeed:number, attackRange:number, attackDamage:number, balanceDamage:number, tellDur:number, activeDur:number, recoveryDur:number, lungeSpeed:number, hazard:KB.HazardKind, slashColor:number, burstColors:number[] }} MinionSpec */

/** @type {Record<KB.TitanId, MinionSpec>} */
export const MINION_SPECS = {
  sandwich_tortoise: {
    id: 'butterback',
    parentTitanId: 'sandwich_tortoise',
    name: 'Butterback',
    epithet: 'Lesser Toast Tortoise',
    scaleRatio: 0.5,
    heightMeters: 71,
    weightTons: 24500,
    radius: 3.18,
    maxHp: 600,
    walkSpeed: 10.6,
    turnSpeed: 3.8,
    attackRange: 8.2,
    attackDamage: 24,
    balanceDamage: 10,
    tellDur: 0.82,
    activeDur: 0.28,
    recoveryDur: 0.86,
    lungeSpeed: 16.5,
    hazard: 'butter',
    slashColor: 0xffcf48,
    burstColors: [0xffe978, 0xdc913b, 0x70cc42],
  },
  yogurt_yeti: {
    id: 'parfait_yeti',
    parentTitanId: 'yogurt_yeti',
    name: 'Parfait Yeti',
    epithet: 'Lesser Yogurt Cub',
    scaleRatio: 0.5,
    heightMeters: 72,
    weightTons: 21500,
    radius: 3.05,
    maxHp: 560,
    walkSpeed: 11.4,
    turnSpeed: 4.2,
    attackRange: 8.1,
    attackDamage: 25,
    balanceDamage: 11,
    tellDur: 0.78,
    activeDur: 0.26,
    recoveryDur: 0.82,
    lungeSpeed: 17.2,
    hazard: 'frost',
    slashColor: 0x6af4ff,
    burstColors: [0xb2f6ff, 0x4ec8ff, 0xdc2a52],
  },
  boba_basilisk: {
    id: 'tapioca_basilisk',
    parentTitanId: 'boba_basilisk',
    name: 'Tapioca Basilisk',
    epithet: 'Single-Head Boba Drake',
    scaleRatio: 0.5,
    heightMeters: 75,
    weightTons: 22800,
    radius: 3.14,
    maxHp: 580,
    walkSpeed: 11.8,
    turnSpeed: 4.3,
    attackRange: 8.4,
    attackDamage: 25,
    balanceDamage: 10,
    tellDur: 0.8,
    activeDur: 0.27,
    recoveryDur: 0.84,
    lungeSpeed: 17.6,
    hazard: 'tapioca',
    slashColor: 0xd47eff,
    burstColors: [0xc672ff, 0xf6dcbe, 0x260a22],
  },
  melon_mint_mantis: {
    id: 'mint_sprout_mantis',
    parentTitanId: 'melon_mint_mantis',
    name: 'Mint-Sprout Mantis',
    epithet: 'Lesser Melon Mantis',
    scaleRatio: 0.5,
    heightMeters: 72,
    weightTons: 19600,
    radius: 3.08,
    maxHp: 530,
    walkSpeed: 12.6,
    turnSpeed: 4.7,
    attackRange: 8.5,
    attackDamage: 26,
    balanceDamage: 9,
    tellDur: 0.76,
    activeDur: 0.25,
    recoveryDur: 0.8,
    lungeSpeed: 18.8,
    hazard: 'mint_acid',
    slashColor: 0x62ff9c,
    burstColors: [0x58ed91, 0xe9fa9e, 0x78c754],
  },
};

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
    this.hp = this.spec.maxHp;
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
    this.rig.root.visible = true;
    this.rig.root.scale.setScalar(MINION_MODEL_SCALE);
    this.updateAnimation(1 / 60, 0);
  }

  /** @param {{ damage:number, knockX:number, knockZ:number, attackerTitan?:import('./fighter.js').TitanFighter|null }} hit @returns {'hit'|'ko'|'ignored'} */
  receiveHit(hit) {
    if (!this.isAlive) return 'ignored';
    const dmg = Math.max(1, Math.round(hit.damage));
    this.hp = Math.max(0, this.hp - dmg);
    this.vx += hit.knockX;
    this.vz += hit.knockZ;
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
    } else if (this.phase !== 'active') {
      this.phase = 'flinch';
      this.phaseTime = 0;
      this.phaseDur = 0.26;
    }

    this.hitSeq++;
    this.lastHitPopup = {
      dmg,
      outcome: ko ? 'ko' : 'clean',
      mitPct: 0,
      lateMs: 0,
      relSigned: 0,
    };
    return ko ? 'ko' : 'hit';
  }

  /** @param {number} dt @param {number} moveSpeed */
  updateAnimation(dt, moveSpeed) {
    updateMinionFullAnimation(this, dt, moveSpeed, MINION_MODEL_SCALE);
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
      x: owner.x + rightX * (6.4 * m.flankSign) + fwdX * 2.4,
      z: owner.z + rightZ * (6.4 * m.flankSign) + fwdZ * 2.4,
      radius: m.spec.radius,
    };
    this.city.resolveBody(proxy, 0, 0);
    return proxy;
  }

  /** @param {import('./fighter.js').TitanFighter} owner @param {import('./fighter.js').TitanFighter|null} targetTitan @param {import('./clash.js').CombatResolver|null} [resolver=null] @param {boolean} [forceConsume=false] */
  commandCompanion(owner, targetTitan, resolver = null, forceConsume = false) {
    if (!owner || !owner.isAlive) return '';
    const m = this.pool.find((p) => p.owner === owner && p.isAlive);
    if (!m) return '';

    const lowHp = owner.hp <= owner.spec.maxHp * 0.42;
    if ((forceConsume || lowHp) && Math.hypot(m.x - owner.x, m.z - owner.z) <= 28.0) {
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

    if (!targetTitan || !targetTitan.isAlive) return '';
    const dx = targetTitan.x - m.x;
    const dz = targetTitan.z - m.z;
    const dist = Math.hypot(dx, dz) || 1;
    m.yaw = Math.atan2(dx, dz);
    m.vx = (dx / dist) * 24.0;
    m.vz = (dz / dist) * 24.0;
    m.phase = 'active';
    m.phaseTime = 0;
    m.phaseDur = m.spec.activeDur * 1.35;
    m.strikeDealt = false;
    m.slashSpawned = false;
    m.attackCooldown = 0;
    this.fx.ring(m.x, m.z, 0.9, 5.8, m.spec.slashColor, 0.35);
    resolver?.onCombatCallout?.('COMPANION SYNC-POUNCE!', `${m.spec.name} Lunged at ${targetTitan.spec.name}!`, '#8effb2');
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

    // 2. Step each minion's state machine, AI steering, attacks & respawn waves
    for (const m of this.pool) {
      if (m.flashTimer > 0) m.flashTimer = Math.max(0, m.flashTimer - dt);
      if (m.beamHitCooldown > 0) m.beamHitCooldown = Math.max(0, m.beamHitCooldown - dt);

      if (m.phase === 'ko') {
        m.phaseTime += dt;
        if (m.phaseTime >= m.phaseDur) {
          m.rig.root.visible = false;
        } else {
          m.updateAnimation(dt, 0);
        }
        if (m.owner && m.owner.isAlive) {
          m.respawnTimer -= dt;
          if (m.respawnTimer <= 0) {
            const pos = this._computeCompanionSpawn(m.owner, m);
            m.spawnNear(m.owner, pos.x, pos.z, m.owner.yaw);
            this.fx.ring(m.x, m.z, 0.9, 5.2, m.owner.spec.themeColor, 0.42);
            this.fx.dustPlume(m.x, m.z, 6, 5.4);
          }
        }
        continue;
      }

      if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - dt);

      const target = this._pickTarget(m, roster);
      let moveSpeed = 0;

      m.x += m.vx * dt;
      m.z += m.vz * dt;
      m.vx = damp(m.vx, 0, 8.5, dt);
      m.vz = damp(m.vz, 0, 8.5, dt);

      if (m.phase === 'idle') {
        if (target) {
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
          const goal = this._computeCompanionSpawn(m.owner, m);
          const dx = goal.x - m.x;
          const dz = goal.z - m.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 2.2) {
            m.yaw = rotateToward(m.yaw, Math.atan2(dx, dz), m.spec.turnSpeed * dt);
            moveSpeed = m.spec.walkSpeed * 0.8;
            m.x += (dx / dist) * moveSpeed * dt;
            m.z += (dz / dist) * moveSpeed * dt;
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
          m.phase = 'recovery';
          m.phaseTime = 0;
          m.phaseDur = m.spec.recoveryDur;
          m.attackCooldown = 3.8;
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
      m._bodyProxy.radius = m.spec.radius;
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

  /** @param {MinionFighter} m @param {import('./fighter.js').TitanFighter[]} roster */
  _pickTarget(m, roster) {
    /** @type {{ isTitan: true, ref: import('./fighter.js').TitanFighter, x: number, z: number } | { isTitan: false, ref: MinionFighter, x: number, z: number } | null} */
    let best = null;
    let bestScore = Infinity;

    for (const other of this.pool) {
      if (other === m || !other.isAlive) continue;
      if (m.owner && other.owner && other.owner.slot === m.owner.slot) continue;
      const d = Math.hypot(other.x - m.x, other.z - m.z);
      const score = d < 18.0 ? d * 0.72 : d * 1.05;
      if (score < bestScore) {
        bestScore = score;
        best = { isTitan: false, ref: other, x: other.x, z: other.z };
      }
    }

    const ownerPref = m.owner?._preferredTarget;
    for (const f of roster) {
      if (!f.isAlive || f === m.owner) continue;
      if (f.phase === 'power_victim') continue;
      const d = Math.hypot(f.x - m.x, f.z - m.z);
      const prefBonus = ownerPref === f ? 0.82 : 1.0;
      const score = d * prefBonus;
      if (score < bestScore) {
        bestScore = score;
        best = { isTitan: true, ref: f, x: f.x, z: f.z };
      }
    }
    return best;
  }

  /** @param {MinionFighter} atk @param {import('./fighter.js').TitanFighter[]} roster @param {import('./clash.js').CombatResolver} resolver */
  _executeMinionStrike(atk, roster, resolver) {
    const sinY = Math.sin(atk.yaw);
    const cosY = Math.cos(atk.yaw);
    const sx = atk.x + sinY * 3.1;
    const sz = atk.z + cosY * 3.1;

    // Chip low/mid-rise street-level building bays on strike
    if (typeof this.city.strikeBuildingAt === 'function') {
      this.city.strikeBuildingAt(sx, 3.8, sz, 2.8, 1, 26, sinY, cosY);
    }

    // 1. Check enemy Minions
    for (const def of this.pool) {
      if (def === atk || !def.isAlive) continue;
      if (atk.owner && def.owner && atk.owner.slot === def.owner.slot) continue;
      const dx = def.x - atk.x;
      const dz = def.z - atk.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= atk.spec.attackRange + def.spec.radius * 0.55) {
        const off = Math.abs(angleDiff(atk.yaw, Math.atan2(dx, dz)));
        if (off <= 1.2) {
          const outcome = def.receiveHit({
            damage: Math.round(atk.spec.attackDamage * 1.45),
            knockX: sinY * 9.5,
            knockZ: cosY * 9.5,
            attackerTitan: atk.owner,
          });
          this._spawnMinionHitFx(def, outcome === 'ko');
          if (atk.owner && atk.owner.isAlive) {
            atk.owner.boil = clamp(atk.owner.boil + 3.0 * TUNE.boilMul, 0, 100);
          }
          return;
        }
      }
    }

    // 2. Check enemy Apex Titans
    for (const f of roster) {
      if (!f.isAlive || f === atk.owner) continue;
      if (f.phase === 'power_victim' || f.phase === 'clinch' || f.phase === 'grapple') continue;
      const dx = f.x - atk.x;
      const dz = f.z - atk.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= atk.spec.attackRange + f.spec.radius * 1.05) {
        const off = Math.abs(angleDiff(atk.yaw, Math.atan2(dx, dz)));
        if (off <= 1.25) {
          f.receiveHit({
            damage: atk.spec.attackDamage,
            armorDamage: Math.round(atk.spec.attackDamage * 0.65),
            balanceDamage: 0,
            knockX: sinY * 2.2,
            knockZ: cosY * 2.2,
            attackerX: atk.x,
            attackerZ: atk.z,
            clockTime: resolver.clockTime,
            minorChip: true,
          });
          if (f.isAlive && f.phase !== 'toppled') {
            f.balance = clamp(f.balance + atk.spec.balanceDamage * 0.55 * TUNE.staggerMul, 0, f.spec.maxBalance);
          }
          this.fx.burst(atk.x + sinY * 3.4, 4.8, atk.z + cosY * 3.4, {
            count: 7,
            colors: atk.spec.burstColors,
            speed: 13,
            size: 0.45,
            life: 0.38,
          });
          if (atk.owner && atk.owner.isAlive) {
            atk.owner.boil = clamp(atk.owner.boil + 4.0 * TUNE.boilMul, 0, 100);
          }
          return;
        }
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

      // A. Breath Beam searing enemy minions inside beam ray
      if (mv.kind === 'breath') {
        getMuzzleWorld(atk, _muz);
        const dirX = Math.sin(atk.yaw);
        const dirZ = Math.cos(atk.yaw);
        for (const m of this.pool) {
          if (!m.isAlive || m.owner === atk || m.beamHitCooldown > 0) continue;
          const rx = m.x - _muz.x;
          const rz = m.z - _muz.z;
          const along = rx * dirX + rz * dirZ;
          if (along > 1.0 && along < mv.range) {
            const perp = Math.abs(rx * dirZ - rz * dirX);
            if (perp <= m.spec.radius + 2.1) {
              m.beamHitCooldown = 0.22;
              const out = m.receiveHit({
                damage: 46,
                knockX: dirX * 8.5,
                knockZ: dirZ * 8.5,
                attackerTitan: atk,
              });
              this._spawnMinionHitFx(m, out === 'ko');
            }
          }
        }
        continue;
      }

      // B. Physical Titan melee swings, leaps & charge stampedes
      const hitGate = mv.leapHeight ? 0.7 : 0.3;
      if (atk.phaseTime < atk.phaseDur * hitGate) continue;

      const isTailWhip = (atk.spec.id === 'sandwich_tortoise' || atk.spec.id === 'boba_basilisk') && mv.id === 'heavy';
      const baseReach = mv.leapHeight ? mv.range + 2.0 : (isTailWhip ? 13.4 : Math.max(11.0, mv.range * 0.92)) * TITAN_SCALE;

      for (const m of this.pool) {
        if (!m.isAlive || m.owner === atk) continue;
        const bit = 1 << m.index;
        if ((tracker.mask & bit) !== 0) continue;

        const dx = m.x - atk.x;
        const dz = m.z - atk.z;
        const dist = Math.hypot(dx, dz);
        if (dist > baseReach + m.spec.radius * 0.6) continue;

        const offAngle = Math.abs(angleDiff(atk.yaw, Math.atan2(dx, dz)));
        if (!mv.leapHeight && offAngle > mv.arc * 0.5 + 0.32) continue;

        tracker.mask |= bit;
        atk.moveHitConfirmed = true;
        const nx = dist > 0.01 ? dx / dist : Math.sin(atk.yaw);
        const nz = dist > 0.01 ? dz / dist : Math.cos(atk.yaw);
        const out = m.receiveHit({
          damage: Math.round(mv.damage * 1.18),
          knockX: nx * Math.max(12, mv.knockback * 0.9),
          knockZ: nz * Math.max(12, mv.knockback * 0.9),
          attackerTitan: atk,
        });
        this._spawnMinionHitFx(m, out === 'ko');
        if (atk.slot === 0) {
          resolver.hitstopTimer = Math.max(resolver.hitstopTimer, 0.028 * TUNE.hitstopMul);
        }
        this.audio.playImpact(0.72, 'clean');
      }
    }

    // C. Active Mortars & Fissures splashing enemy minions
    for (const proj of resolver.mortars) {
      if (!proj.active || proj.y > 9.5) continue;
      const caster = roster.find((f) => f.slot === proj.ownerSlot) || null;
      for (const m of this.pool) {
        if (!m.isAlive || (caster && m.owner === caster)) continue;
        if (Math.hypot(m.x - proj.x, m.z - proj.z) <= m.spec.radius + 3.2) {
          proj.y = 0.2; // Detonate mortar on direct minion impact
          const out = m.receiveHit({
            damage: 64,
            knockX: (proj.vx / 30) * 11,
            knockZ: (proj.vz / 30) * 11,
            attackerTitan: caster,
          });
          this._spawnMinionHitFx(m, out === 'ko');
        }
      }
    }

    for (let fi = 0; fi < resolver.fissures.length; fi++) {
      const fs = resolver.fissures[fi];
      if (!fs.active) continue;
      const fx = fs.ox + fs.dx * fs.dist;
      const fz = fs.oz + fs.dz * fs.dist;
      const caster = roster.find((f) => f.slot === fs.ownerSlot) || null;
      const fBit = 1 << fi;
      for (const m of this.pool) {
        if (!m.isAlive || (caster && m.owner === caster)) continue;
        if (fs.dist < 2.5) m._fissureMask &= ~fBit;
        if ((m._fissureMask & fBit) !== 0) continue;
        if (Math.hypot(m.x - fx, m.z - fz) <= m.spec.radius + 3.4) {
          m._fissureMask |= fBit;
          const out = m.receiveHit({
            damage: 58,
            knockX: fs.dx * 11,
            knockZ: fs.dz * 11,
            attackerTitan: caster,
          });
          this._spawnMinionHitFx(m, out === 'ko');
        }
      }
    }
  }

  /** @param {MinionFighter} m @param {boolean} isKo */
  _spawnMinionHitFx(m, isKo) {
    this.fx.burst(m.x, 4.4, m.z, {
      count: isKo ? 16 : 8,
      colors: m.spec.burstColors,
      speed: isKo ? 19 : 13,
      size: isKo ? 0.65 : 0.45,
      life: isKo ? 0.55 : 0.38,
    });
    this.fx.ring(m.x, m.z, 0.9, isKo ? 6.4 : 3.8, m.spec.slashColor, 0.35);
    if (isKo && this.hazards && m.owner) {
      this.hazards.spawn(m.spec.hazard, m.x, m.z, 4.8, 10.5, m.owner.slot);
    }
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
