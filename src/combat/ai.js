// @ts-check
/**
 * High-Speed Isometric Rival Kaiju AI (`src/combat/ai.js`).
 * Obeys identical turn-rate inertia, stamina, boil, and 4-phase commitment rules—never cheats!
 * Upgraded for 3-Way Free-For-All & 1v1 arena-spanning isometric battles:
 *  - Dynamically scores and switches between multiple living opponents (retaliating against attackers,
 *    pouncing on toppled Titans for executions, and crashing rival clinches).
 *  - Chains 2- to 3-hit advancing combos (`light -> light_2 -> combo_finisher`) when pressure lands.
 *  - Uses Block-Crossing Surge Dashes + Dash-Attacks, Vaulting Quake-Leaps, Mortars/Fissures, and 56u Breath Beams.
 */
import { angleDiff, mulberry32 } from '../core/util.js';

export class KaijuRivalAI {
  /** @param {number} [seed=77] */
  constructor(seed = 77) {
    this.rnd = mulberry32(seed);
    this.thinkTimer = 0.65;
    this.strafeSign = 1;
    this.strafeTimer = 2.8;
    this.wantBraceTimer = 0;
    this.clinchWait = 0;
    /** @type {import('./fighter.js').TitanFighter | null} */
    this.target = null;
    this.targetTimer = 0;
  }

  reset() {
    this.thinkTimer = 0.72;
    this.wantBraceTimer = 0;
    this.clinchWait = 0;
    this.target = null;
    this.targetTimer = 0;
  }

  /**
   * Select and hold a tactical opponent among all living rivals in a 3-way brawl (with hysteresis so AI doesn't thrash).
   * @param {import('./fighter.js').TitanFighter} self
   * @param {import('./fighter.js').TitanFighter[]} opponents
   * @param {number} dt
   * @returns {import('./fighter.js').TitanFighter | null}
   */
  _pickTarget(self, opponents, dt) {
    const living = opponents.filter((o) => o && o !== self && o.isAlive);
    if (living.length === 0) return null;
    if (living.length === 1) {
      this.target = living[0];
      return this.target;
    }
    if (self.clinchPartner && self.clinchPartner.isAlive) {
      this.target = self.clinchPartner;
      return this.target;
    }

    // Immediate opportunist pounce if any opponent within 30u is toppled!
    for (const o of living) {
      if (o.phase === 'toppled' && Math.hypot(o.x - self.x, o.z - self.z) <= 30.0) {
        this.target = o;
        this.targetTimer = 1.6;
        return o;
      }
    }

    // Immediate self-defense switch if an untracked opponent rushes into point-blank windup while current target is far!
    if (this.target && this.target.isAlive && this.targetTimer > 0) {
      this.targetTimer -= dt;
      const curDist = Math.hypot(this.target.x - self.x, this.target.z - self.z);
      for (const o of living) {
        if (o === this.target) continue;
        const od = Math.hypot(o.x - self.x, o.z - self.z);
        const oAtk = o.phase === 'commit' || o.phase === 'tell' || o.phase === 'active';
        if (oAtk && od < 15.5 && curDist > 20.0) {
          this.target = o;
          this.targetTimer = 2.4 + this.rnd() * 1.4;
          return o;
        }
      }
      if (this.targetTimer > 0) return this.target;
    }

    let best = living[0];
    let bestScore = -1e9;
    for (const o of living) {
      const d = Math.hypot(o.x - self.x, o.z - self.z);
      let score = -d + (this.rnd() - 0.5) * 9.5;
      if (o.phase === 'toppled') score += 16;
      if (o._preferredTarget === self) score += 6.5;
      if (o.phase === 'clinch' && d < 26) score += 5.5;
      // #12 Anti-Dogpile Threat Budget: penalize piling onto a defender who ALREADY has another rival actively swinging at them!
      let dogpilers = 0;
      for (const peer of living) {
        if (peer === o || peer === self) continue;
        if (peer._preferredTarget === o && (peer.phase === 'tell' || peer.phase === 'commit' || peer.phase === 'active')) {
          dogpilers++;
        }
      }
      if (dogpilers >= 1) score -= 18 * dogpilers;
      if (score > bestScore) {
        bestScore = score;
        best = o;
      }
    }
    this.target = best;
    this.targetTimer = 2.4 + this.rnd() * 1.9;
    return best;
  }

  /**
   * @param {import('./fighter.js').TitanFighter} self
   * @param {import('./fighter.js').TitanFighter | import('./fighter.js').TitanFighter[]} opponentsOrTarget
   * @param {import('./clash.js').CombatResolver} resolver
   * @param {number} dt
   * @param {(victim: import('./fighter.js').TitanFighter) => boolean} tryTriggerExecution
   */
  update(self, opponentsOrTarget, resolver, dt, tryTriggerExecution) {
    if (!self.isAlive) {
      return { wishX: 0, wishZ: 0, targetYaw: null, charge: false };
    }

    const opponents = Array.isArray(opponentsOrTarget) ? opponentsOrTarget : [opponentsOrTarget];
    const foe = this._pickTarget(self, opponents, dt);
    self._preferredTarget = foe;
    if (!foe || !foe.isAlive) {
      return { wishX: 0, wishZ: 0, targetYaw: null, charge: false };
    }

    if (resolver.beamClashActive && (self === resolver.beamClashA || self === resolver.beamClashB)) {
      this.thinkTimer -= dt;
      if (this.thinkTimer <= 0) {
        this.thinkTimer = 0.21 + this.rnd() * 0.08;
        resolver.pushBeamClash(self.slot, 0.068);
      }
      return { wishX: 0, wishZ: 0, targetYaw: null, charge: false };
    }

    if (resolver.clinchActive && self.phase === 'clinch') {
      const partner = self.clinchPartner || foe;
      this.clinchWait += dt;
      const counterWave = Math.max(-0.2, Math.sin(this.clinchWait * 5.2));
      const fwdX = Math.sin(self.yaw);
      const fwdZ = Math.cos(self.yaw);
      const latX = Math.cos(self.yaw) * this.strafeSign;
      const latZ = -Math.sin(self.yaw) * this.strafeSign;
      let wX = fwdX * (0.55 * counterWave) + latX * 0.58;
      let wZ = fwdZ * (0.55 * counterWave) + latZ * 0.58;
      const lm = resolver.grapple.targetLandmark;
      if (lm && counterWave > 0.25) {
        const bdx = lm.x - partner.x;
        const bdz = lm.z - partner.z;
        const bd = Math.hypot(bdx, bdz) || 1;
        wX = (bdx / bd) * 0.72 + latX * 0.28;
        wZ = (bdz / bd) * 0.72 + latZ * 0.28;
      }

      const selfDom = self === resolver.grapple.initiator ? resolver.clinchLeverage : -resolver.clinchLeverage;
      if (this.clinchWait > 0.52 && this.clinchWait < 1.55 && resolver.grapple.pummelTimer <= 0 && this.rnd() < 0.042) {
        resolver.pummelClinch(self);
      }
      const commitThreshold = lm && selfDom > 0.15 ? 1.45 : 2.15;
      if (this.clinchWait >= commitThreshold) {
        this.clinchWait = 0;
        const r = this.rnd();
        const choice =
          selfDom < -0.28
            ? 'shove'
            : lm || r < 0.38
              ? 'throw'
              : r < 0.72
                ? 'slam'
                : r < 0.9
                  ? 'maul'
                  : 'shove';
        resolver.resolveClinchAction(self, choice);
      }
      return { wishX: wX, wishZ: wZ, targetYaw: null, charge: false };
    }
    if (self.phase === 'grapple') {
      return { wishX: 0, wishZ: 0, targetYaw: null, charge: false };
    }
    this.clinchWait = 0;

    const dx = foe.x - self.x;
    const dz = foe.z - self.z;
    const dist = Math.hypot(dx, dz);
    const toFoeYaw = Math.atan2(dx, dz);
    const facingErr = Math.abs(angleDiff(self.yaw, toFoeYaw));

    if (self.phase === 'toppled' && self.phaseTime >= 1.35 && this.rnd() < 0.08) {
      // #4 AI uses Wake-Up Shockwave Roar or Rolling Escape when crowded on knockdown!
      const crowded = opponents.some((o) => o && o !== self && o.isAlive && Math.hypot(o.x - self.x, o.z - self.z) < 20);
      if (crowded) {
        self.tryWakeup(this.rnd() < 0.55 ? 'roar' : 'roll', -Math.sin(toFoeYaw), -Math.cos(toFoeYaw));
        this.thinkTimer = 0.75;
      }
    }

    // Earned Topple Execution Power Move (against EITHER toppled player OR toppled third Titan!)
    if (foe.phase === 'toppled' && self.canAct) {
      if (dist <= 23.5) {
        if (tryTriggerExecution(foe)) {
          return { wishX: 0, wishZ: 0, targetYaw: toFoeYaw, charge: false };
        }
      } else {
        return {
          wishX: dx / Math.max(1, dist),
          wishZ: dz / Math.max(1, dist),
          targetYaw: toFoeYaw,
          charge: true,
        };
      }
    }

    // Hit-Confirmed Combo Follow-ups (including new `L -> H` Launcher mix-ups!)
    if (self.currentMove?.nextCombo && self.moveHitConfirmed && dist < 22.8 && self.stamina >= 18) {
      if ((self.phase === 'active' && self.phaseTime > self.phaseDur * 0.68) || (self.phase === 'recovery' && self.phaseTime < 0.22)) {
        if (this.rnd() < 0.72) {
          const wantBranch = self.currentMove.id === 'light' && this.rnd() < 0.38;
          self.tryChainCombo(toFoeYaw, wantBranch);
          this.thinkTimer = 0.95 + this.rnd() * 0.4;
        }
      }
    } else if (self.phase === 'tell' && self.currentMove && !self.currentMove.isPowerStarter && self.stamina >= 24) {
      // #2 AI Late-Tell Feint Dash-Cancel if foe suddenly rushes out of range or winds up an armored counter!
      if (foe.phase === 'active' && (foe.currentMove?.poise || 0) >= 80 && dist < 19 && this.rnd() < 0.06) {
        const latX = Math.cos(toFoeYaw) * this.strafeSign;
        const latZ = -Math.sin(toFoeYaw) * this.strafeSign;
        self.tryTellDashCancel(latX, latZ);
        this.thinkTimer = 0.65;
      }
    } else if (self.phase === 'heave' && !self.heaveRecovering && dist < 20 && facingErr < 0.68 && self.stamina >= 18) {
      if (this.rnd() < 0.028) {
        self.tryDashAttack(toFoeYaw);
        this.thinkTimer = 1.05;
      }
    }

    if (this.wantBraceTimer > 0) {
      this.wantBraceTimer = Math.max(0, this.wantBraceTimer - dt);
      self.updateBraceInput(this.wantBraceTimer > 0, false, resolver.clockTime);
    } else if (self.phase === 'brace') {
      self.updateBraceInput(false, false, resolver.clockTime);
    }

    if (self.momentum >= 0.48 && self.canAct && dist < 22.5 && facingErr < 0.55) {
      if (self.tryChargeSmash(toFoeYaw)) {
        this.thinkTimer = 0.55;
      }
    }

    if (self.riposteTimer > 0 && self.canAct && dist < 22) {
      self.updateBraceInput(false, false, resolver.clockTime);
      if (self.tryRiposte(toFoeYaw)) {
        this.wantBraceTimer = 0;
        this.thinkTimer = 0.5;
      }
    }

    this.thinkTimer -= dt;
    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeTimer = 2.2 + this.rnd() * 2.0;
      this.strafeSign = this.rnd() < 0.5 ? 1 : -1;
    }

    // #12 Archetype AI Personality Profiles + Anti-Dogpile Pacing
    const arch = self.spec.id;
    const isArtillery = arch === 'boba_basilisk';
    const isAssassin = arch === 'melon_mint_mantis';
    const isGrappler = arch === 'yogurt_yeti';
    const isJuggernaut = arch === 'sandwich_tortoise';
    const otherAttackerActive = opponents.some(
      (o) => o && o !== self && o !== foe && o.isAlive && o._preferredTarget === foe && (o.phase === 'commit' || o.phase === 'active')
    );

    // Deliberate stalking cadence: when AI whiffs or recoils from a parry, enforce a 0.70s-0.90s opening before acting again!
    if (self.recoilTimer > 0) {
      this.thinkTimer = Math.max(this.thinkTimer, 0.90);
    } else if (self.phase === 'recovery' && !self.moveHitConfirmed) {
      this.thinkTimer = Math.max(this.thinkTimer, 0.68);
    }

    if (this.thinkTimer <= 0 && self.canAct) {
      this.thinkTimer = (otherAttackerActive ? 1.85 : 1.35) + this.rnd() * 0.75;

      const foeAttacking = foe.phase === 'commit' || (foe.phase === 'tell' && foe.phaseTime > foe.phaseDur * 0.65);
      const foeWhiffed = foe.phase === 'recovery' && foe.phaseDur - foe.phaseTime > 0.42;
      const foeBracing = foe.phase === 'brace';

      // Hurl held architectural weapon if carrying one, or occasionally rip up debris at mid-far range!
      if (resolver.weapons?.hasHeldWeapon(self) && facingErr < 0.45 && dist < 48) {
        resolver.weapons.hurlHeldProp(resolver, self, toFoeYaw);
        this.thinkTimer = 0.85;
      } else if (dist > 26 && dist < 44 && !foeAttacking && this.rnd() < 0.14 && resolver.weapons?.tryGrabOrHurlProp(resolver, self, opponents, toFoeYaw)) {
        this.thinkTimer = 0.65;
      } else if (otherAttackerActive && !foeAttacking && dist < 28 && !isArtillery) {
        // Anti-dogpile hold: circle & look for ranged/flank angle instead of 3-monster pile-up!
        if (isArtillery && self.boil >= 42 && facingErr < 0.5) self.startMove('breath', toFoeYaw);
      } else if (foeAttacking && dist < 22.0) {
        const isGrabPounce = foe.currentMove?.kind === 'clinch_attempt';
        const roll = this.rnd();
        if (isGrabPounce) {
          if (roll < 0.22 && dist < 17.5 && facingErr < 0.65) {
            self.startMove(isAssassin ? 'backstep' : 'light', toFoeYaw);
            this.thinkTimer = 0.95;
          } else if (roll < 0.44 && self.stamina >= 24) {
            const latX = Math.cos(toFoeYaw) * this.strafeSign;
            const latZ = -Math.sin(toFoeYaw) * this.strafeSign;
            self.startHeave(latX, latZ);
            this.thinkTimer = 0.85;
          }
        } else if (isAssassin && roll < 0.34 && dist < 19.5) {
          self.startMove('backstep', toFoeYaw);
          this.thinkTimer = 0.78;
        } else if (roll < (isJuggernaut ? 0.18 : 0.38) && self.stamina >= 24) {
          const latX = Math.cos(toFoeYaw) * this.strafeSign;
          const latZ = -Math.sin(toFoeYaw) * this.strafeSign;
          self.startHeave(latX, latZ);
          this.thinkTimer = 0.82;
        } else if (roll < (isJuggernaut ? 0.92 : 0.84) && self.stamina >= 20) {
          this.wantBraceTimer = 0.85 + this.rnd() * 0.35;
          self.updateBraceInput(true, true, resolver.clockTime);
          this.thinkTimer = 0.68;
        }
      } else if (self.boil >= 100 && dist < 24.0 && facingErr < 0.65 && this.rnd() < 0.82) {
        self.startMove('apex_starter', toFoeYaw);
        this.thinkTimer = 1.15;
      } else if (foeBracing && dist < 24.5 && facingErr < 0.72 && this.rnd() < 0.86) {
        self.startMove('clinch_attempt', toFoeYaw);
        this.thinkTimer = 1.05;
      } else if (foeWhiffed && dist < 28.5 && facingErr < 0.7) {
        self.startMove(isAssassin ? 'dash_attack' : dist > 22.5 || (self.stamina >= 35 && this.rnd() < 0.52) ? 'charge_heavy' : 'heavy', toFoeYaw);
        this.thinkTimer = 1.15;
      } else if (
        self.boil >= 42 &&
        facingErr < 0.48 &&
        ((foe.currentMove?.kind === 'breath' && (foe.phase === 'commit' || foe.phase === 'active')) ||
          (dist > (isArtillery ? 22.0 : 26.5) && dist < 56.0 && this.rnd() < (isArtillery ? 0.68 : 0.42)))
      ) {
        self.startMove('breath', toFoeYaw);
        this.thinkTimer = 1.25;
      } else if (dist > 23.5 && dist <= 34.5 && facingErr < 0.58 && self.stamina >= 36) {
        const r = this.rnd();
        if (isArtillery || r < 0.42) self.startMove('heavy', toFoeYaw);
        else if (r < 0.72) self.startMove('charge_heavy', toFoeYaw);
        else self.startHeave(dx / dist, dz / dist);
        this.thinkTimer = 1.55 + this.rnd() * 0.65;
      } else if (dist <= 24.0 && facingErr < 0.68 && self.stamina >= 24) {
        const r = this.rnd();
        const grabCut = isGrappler ? 0.44 : 0.24;
        if (isArtillery && dist < 17.5 && r < 0.36) self.startMove('backstep', toFoeYaw);
        else if (r < 0.36) self.startMove('light', toFoeYaw);
        else if (r < 0.36 + grabCut) self.startMove('clinch_attempt', toFoeYaw);
        else if (r < 0.86) self.startMove('heavy', toFoeYaw);
        else self.startMove('charge_heavy', toFoeYaw);
        this.thinkTimer = 1.45 + this.rnd() * 0.65;
      }
    }

    const nx = dist > 0.01 ? dx / dist : 0;
    const nz = dist > 0.01 ? dz / dist : 1;
    const tx = Math.cos(toFoeYaw) * this.strafeSign;
    const tz = -Math.sin(toFoeYaw) * this.strafeSign;

    let radial = 0;
    let tangent = isAssassin ? 0.85 : 0.58;
    let charge = false;
    const idealMax = isArtillery ? 31.5 : 26.5;
    const idealMin = isArtillery ? 21.5 : 15.8;

    if (otherAttackerActive) {
      radial = dist > 28 ? 0.35 : -0.28;
      tangent = 0.88;
    } else if (dist > idealMax) {
      radial = 0.96;
      tangent = 0.22;
      charge = dist > idealMax + 1.5 && self.stamina > 38;
    } else if (dist > idealMin + 5.5) {
      radial = isArtillery ? 0.25 : 0.65;
      tangent = 0.58;
    } else if (dist < idealMin) {
      radial = isArtillery ? -0.72 : -0.4;
      tangent = 0.68;
    }

    if (self.stamina < 22) {
      radial = Math.min(radial, -0.35);
      charge = false;
    }

    return {
      wishX: nx * radial + tx * tangent,
      wishZ: nz * radial + tz * tangent,
      targetYaw: toFoeYaw,
      charge,
    };
  }
}
