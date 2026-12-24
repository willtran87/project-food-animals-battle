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
import { isCampBldDown } from '../world/campaign-setpieces-geo.js';

export class KaijuRivalAI {
  /** @param {number} [seed=77] */
  constructor(seed = 77) {
    this.rnd = mulberry32(seed);
    this.thinkTimer = 1.15;
    this.strafeSign = 1;
    this.strafeTimer = 3.2;
    this.wantBraceTimer = 0;
    this.clinchWait = 0;
    /** @type {import('./fighter.js').TitanFighter | null} */
    this.target = null;
    this.targetTimer = 0;
    this._stuckT = 0;
    this._lastX = 0;
    this._lastZ = 0;
    this._unstuckT = 0;
  }

  reset() {
    this.thinkTimer = 1.25;
    this.wantBraceTimer = 0;
    this.clinchWait = 0;
    this.target = null;
    this.targetTimer = 0;
    this._stuckT = 0;
    this._unstuckT = 0;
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
   * @param {import('./fighter.js').TitanFighter[]} [peerRivals]
   */
  update(self, opponentsOrTarget, resolver, dt, tryTriggerExecution, peerRivals) {
    if (!self.isAlive || (/** @type {any} */ (self)._c4GaleDashT || 0) > 0) {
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
      const pummelP = 1 - Math.pow(1 - 0.042, Math.max(0.01, dt * 60));
      if (this.clinchWait > 0.52 && this.clinchWait < 1.55 && resolver.grapple.pummelTimer <= 0 && this.rnd() < pummelP) {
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

    const dtScale = Math.max(0.01, dt * 60);
    /** @param {number} p60 */
    const frameChance = (p60) => this.rnd() < 1 - Math.pow(1 - p60, dtScale);

    if (self.phase === 'toppled' && self.phaseTime >= 1.35 && frameChance(0.08)) {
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

    const holdOff = Boolean(/** @type {any} */ (self)._campaignHoldOff);
    const p2 = Boolean(/** @type {any} */ (self)._campPhase2);

    // Hit-Confirmed Combo Follow-ups (disciplined commitment, honors Course 6 tag-team hold-off & Phase 2 tempo!)
    if (!holdOff && self.currentMove?.nextCombo && self.moveHitConfirmed && dist < 22.8 && self.stamina >= 18) {
      if ((self.phase === 'active' && self.phaseTime > self.phaseDur * 0.68) || (self.phase === 'recovery' && self.phaseTime < 0.22)) {
        if (this.rnd() < (p2 ? 0.62 : 0.45)) {
          const wantBranch = self.currentMove.id === 'light' && this.rnd() < 0.38;
          self.tryChainCombo(toFoeYaw, wantBranch);
          this.thinkTimer = (p2 ? 1.05 : 1.45) + this.rnd() * 0.55;
        }
      }
    } else if (self.phase === 'tell' && self.currentMove && !self.currentMove.isPowerStarter && self.stamina >= 22) {
      // #2 AI Late-Tell Feint Dash-Cancel if foe suddenly winds up an unstoppable armored counter or slips out of range!
      const outOfReach = dist > (self.currentMove.range || 18) * 1.28 && self.phaseTime > self.phaseDur * 0.45;
      if (((foe.phase === 'active' && (foe.currentMove?.poise || 0) >= 80 && dist < 19) || outOfReach) && frameChance(0.055)) {
        const latX = Math.cos(toFoeYaw) * this.strafeSign;
        const latZ = -Math.sin(toFoeYaw) * this.strafeSign;
        self.tryTellDashCancel(latX, latZ);
        this.thinkTimer = 1.15;
      }
    } else if (self.phase === 'heave' && !self.heaveRecovering && !/** @type {any} */ (self)._isSidestep && dist < 20 && facingErr < 0.68 && self.stamina >= 22) {
      if (frameChance(0.02)) {
        self.tryDashAttack(toFoeYaw);
        this.thinkTimer = 1.45;
      }
    }

    if (this.wantBraceTimer > 0) {
      this.wantBraceTimer = Math.max(0, this.wantBraceTimer - dt);
      self.updateBraceInput(this.wantBraceTimer > 0, false, resolver.clockTime);
    } else if (self.phase === 'brace') {
      self.updateBraceInput(false, false, resolver.clockTime);
    }

    if (!holdOff && self.momentum >= 0.48 && self.canAct && dist < 22.5 && facingErr < 0.55) {
      if (self.tryChargeSmash(toFoeYaw)) {
        this.thinkTimer = 0.55;
      }
    }

    if (!holdOff && self.riposteTimer > 0 && self.canAct && dist < 22) {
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

    // #12 Archetype AI Personality Profiles + Strict Tell-Inclusive Multi-Titan Anti-Dogpile Pacing
    const arch = self.spec.id;
    const isArtillery = arch === 'boba_basilisk';
    const isAssassin = arch === 'melon_mint_mantis';
    const isGrappler = arch === 'yogurt_yeti';
    const isJuggernaut = arch === 'sandwich_tortoise';
    const peerPool = peerRivals && peerRivals.length > 0 ? opponents.concat(peerRivals) : opponents;
    const otherAttackerActive =
      Boolean(/** @type {any} */ (self)._campaignHoldOff) ||
      peerPool.some(
        (o) =>
          o &&
          o !== self &&
          o !== foe &&
          o.isAlive &&
          o._preferredTarget === foe &&
          (o.phase === 'tell' || o.phase === 'commit' || o.phase === 'active')
      );

    // Deliberate stalking cadence: when AI whiffs or recoils from a parry, enforce a clear 1.0s-1.35s opening before acting again!
    if (self.recoilTimer > 0) {
      this.thinkTimer = Math.max(this.thinkTimer, 1.3);
    } else if (self.phase === 'recovery' && !self.moveHitConfirmed) {
      this.thinkTimer = Math.max(this.thinkTimer, 0.98);
    }

    if (this.thinkTimer <= 0 && self.canAct) {
      if (holdOff) {
        const foeW = foe.phase === 'tell' ? foe.phaseTime : foe.phase === 'commit' ? (foe.currentMove?.tell || 0.45) + foe.phaseTime : 0;
        if ((foe.phase === 'tell' || foe.phase === 'commit') && foeW >= 0.32 && dist < 21.0) {
          if (this.rnd() < 0.48 && self.stamina > 12) {
            this.wantBraceTimer = 0.65;
            self.updateBraceInput(true, true, resolver.clockTime);
            this.thinkTimer = 0.72;
          } else if (self.stamina >= 18 && self.startHeave?.(this.strafeSign, -0.35)) this.thinkTimer = 0.65;
          else this.thinkTimer = 0.9;
        } else {
          this.strafeSign = this.rnd() < 0.5 ? 1 : -1;
          this.thinkTimer = 1.65 + this.rnd() * 0.55;
        }
      } else {
        this.thinkTimer = ((otherAttackerActive ? 2.65 : 1.15) + this.rnd() * (otherAttackerActive ? 0.85 : 0.60)) * (p2 ? 0.78 : 1.0);

        // Human-realistic 320ms visual reaction delay so AI never frame-1 input-reads player startups & respects feints!
        const foeWindElapsed =
          foe.phase === 'tell'
            ? foe.phaseTime
            : foe.phase === 'commit'
              ? (foe.currentMove?.tell || 0.45) + foe.phaseTime
              : 0;
        const foeAttacking = (foe.phase === 'tell' || foe.phase === 'commit') && foeWindElapsed >= 0.32;
        const foeWhiffed = foe.phase === 'recovery' && !foe.moveHitConfirmed && foe.phaseDur - foe.phaseTime > 0.48;
        const foeBracing = foe.phase === 'brace';

        // Hurl held architectural weapon if carrying one, opportunistically trigger nearby setpiece, or rip up debris!
        const arenaEnv = /** @type {any} */ (resolver.city)?.arenaEnv;
        const allowSp = resolver.city?.campaignMode === false;
        if (resolver.weapons?.hasHeldWeapon(self) && facingErr < 0.45 && dist < 48) {
          resolver.weapons.hurlHeldProp(resolver, self, toFoeYaw);
          this.thinkTimer = 1.45;
        } else if (
          !holdOff &&
          !otherAttackerActive &&
          allowSp &&
          arenaEnv &&
          this.rnd() < (this._wantSetpiece ? 0.72 : 0.22) &&
          arenaEnv.tryInteractSetpiece?.(self, Array.from(new Set(opponents.concat(peerPool, self))), resolver.minions?.pool || [], resolver.clockTime)
        ) {
          this._wantSetpiece = false;
          this.thinkTimer = 1.15;
        } else if (dist > 26 && dist < 44 && !foeAttacking && this.rnd() < 0.14 && resolver.weapons?.tryGrabOrHurlProp(resolver, self, opponents, toFoeYaw)) {
          this.thinkTimer = 1.05;
        } else if (otherAttackerActive && !foeAttacking && dist < 30 && !isArtillery) {
          // Anti-dogpile hold: circle laterally & wait your turn instead of overlapping two off-angle windups!
          this.strafeSign = this.rnd() < 0.5 ? 1 : -1;
        } else if (foeAttacking && dist < 22.0) {
          const isGrabPounce = foe.currentMove?.kind === 'clinch_attempt';
          const roll = this.rnd();
          if (isGrabPounce) {
            if (roll < 0.24 && dist < 17.5 && facingErr < 0.65) {
              self.startMove(isAssassin ? 'backstep' : 'light', toFoeYaw);
              this.thinkTimer = 1.45;
            } else if (roll < 0.56 && self.stamina >= 16) {
              const latX = Math.cos(toFoeYaw) * this.strafeSign;
              const latZ = -Math.sin(toFoeYaw) * this.strafeSign;
              self.startHeave(latX, latZ);
              this.thinkTimer = 1.35;
            }
          } else if (isAssassin && roll < 0.32 && dist < 19.5) {
            self.startMove('backstep', toFoeYaw);
            this.thinkTimer = 1.35;
          } else if (roll < (isJuggernaut ? 0.18 : 0.38) && self.stamina >= 16) {
            const latX = Math.cos(toFoeYaw) * this.strafeSign;
            const latZ = -Math.sin(toFoeYaw) * this.strafeSign;
            self.startHeave(latX, latZ);
            this.thinkTimer = 1.35;
          } else if (roll < (isJuggernaut ? 0.88 : 0.78) && self.stamina >= 20) {
            this.wantBraceTimer = 0.85 + this.rnd() * 0.35;
            self.updateBraceInput(true, true, resolver.clockTime);
            this.thinkTimer = 1.1;
          }
        } else if (self.boil >= 100 && dist < 23.5 && facingErr < 0.6 && this.rnd() < 0.9) {
          self.startMove('apex_starter', toFoeYaw);
          this.thinkTimer = 1.85;
        } else if (foeBracing && dist < 23.5 && facingErr < 0.68 && this.rnd() < 0.78) {
          self.startMove('clinch_attempt', toFoeYaw);
          this.thinkTimer = 1.75;
        } else if (foeWhiffed && dist < 27.0 && facingErr < 0.68) {
          self.startMove(isAssassin ? 'dash_attack' : dist > 21.5 || (self.stamina >= 35 && this.rnd() < 0.45) ? 'charge_heavy' : 'heavy', toFoeYaw);
          this.thinkTimer = 1.85;
        } else if (
          self.boil >= 42 &&
          facingErr < 0.46 &&
          ((foe.currentMove?.kind === 'breath' && (foe.phase === 'commit' || foe.phase === 'active')) ||
            ((self.boil < 100 || dist > 33) && dist > (isArtillery ? 23.0 : 27.5) && dist < 56.0 && this.rnd() < (isArtillery ? 0.56 : 0.34)))
        ) {
          self.startMove('breath', toFoeYaw);
          this.thinkTimer = 2.05;
        } else if (this.rnd() < 0.22) {
          // Intentional Neutral Footsies Stalk / Flank-Circle Turn (22% of neutral beats): hold spacing & circle!
          this.strafeSign = this.rnd() < 0.5 ? 1 : -1;
          this.thinkTimer = 1.05 + this.rnd() * 0.55;
        } else if (dist > 22.5 && dist <= 33.5 && facingErr < 0.56 && self.stamina >= 36) {
          const r = this.rnd();
          if (isArtillery || r < 0.44) self.startMove('heavy', toFoeYaw);
          else if (r < 0.74) self.startMove('charge_heavy', toFoeYaw);
          else self.startHeave(dx / dist, dz / dist, true);
          this.thinkTimer = 1.65 + this.rnd() * 0.65;
        } else if (dist <= 22.5 && facingErr < 0.64 && self.stamina >= 24) {
          const r = this.rnd();
          const grabCut = isGrappler ? 0.38 : 0.22;
          if (isArtillery && dist < 17.5 && r < 0.34) self.startMove('backstep', toFoeYaw);
          else if (r < 0.38) self.startMove('light', toFoeYaw);
          else if (r < 0.38 + grabCut) self.startMove('clinch_attempt', toFoeYaw);
          else if (r < 0.88) self.startMove('heavy', toFoeYaw);
          else self.startMove('charge_heavy', toFoeYaw);
          this.thinkTimer = 1.55 + this.rnd() * 0.65;
        }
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
      radial = dist > 28 ? 0.35 : -0.32;
      tangent = 0.92;
    } else if (self.boil >= 100 && dist > 19) {
      // Full meter and a clear lane: save it from the beam and close in for the finisher
      radial = 0.92;
      tangent = 0.2;
      charge = dist > 27 && self.stamina > 42;
    } else if (dist > idealMax) {
      radial = 0.92;
      tangent = 0.26;
      charge = dist > idealMax + 4.5 && self.stamina > 42;
    } else if (dist > idealMin + 5.5) {
      radial = isArtillery ? 0.22 : 0.48;
      tangent = 0.68;
    } else if (dist < idealMin) {
      radial = isArtillery ? -0.72 : -0.45;
      tangent = 0.74;
    }

    if (self.stamina < 22) {
      radial = Math.min(radial, -0.35);
      charge = false;
    }

    // Environmental IQ: Sidestep Course 6 Ark Shuttle Kill-Track & Contest Fallen Eden Nectar Melons!
    const sp = /** @type {any} */ (resolver.city)?.arenaEnv?.setpieces;
    const cs = sp?.campSet;
    if (
      cs?.arenaId === 'wasteland_ark_railyard' &&
      (cs.trainWarned || (cs.trainActive && cs.trainZ > self.z - 29 && cs.trainZ < self.z + 54)) &&
      Math.abs(self.x) < 8.6
    ) {
      const side = self.x >= 0 ? 1 : -1;
      if (self.canAct && Math.abs(self.x) < 7.0 && self.stamina >= 16) {
        self.startHeave(side, 0);
      }
      return { wishX: side, wishZ: 0, targetYaw: toFoeYaw, charge: true };
    }
    /** @type {{ wishX: number, wishZ: number, targetYaw: number, charge: boolean } | null} */
    let steerGoal = null;
    if (
      resolver.city?.arenaId === 'eden_domes' &&
      !holdOff &&
      !otherAttackerActive &&
      (self.hp < self.spec.maxHp * 0.88 || self.boil < 85) &&
      sp?.nectarOrbs?.length
    ) {
      /** @type {any} */
      let bestOrb = null;
      let bestD = 34.0;
      for (const orb of sp.nectarOrbs) {
        if (!orb.active || orb.y >= 11) continue;
        const od = Math.hypot(orb.x - self.x, orb.z - self.z);
        if (od < bestD) {
          bestD = od;
          bestOrb = orb;
        }
      }
      if (bestOrb) {
        const ox = bestOrb.x - self.x;
        const oz = bestOrb.z - self.z;
        const ol = Math.hypot(ox, oz) || 1;
        steerGoal = {
          wishX: ox / ol,
          wishZ: oz / ol,
          targetYaw: Math.atan2(ox, oz),
          charge: bestD > 14 && self.stamina > 34,
        };
      }
      if (!steerGoal && !sp.treeCollapsed && sp.treeDropCd <= 0 && self.hp < self.spec.maxHp * 0.72) {
        const td = Math.hypot(self.x, self.z) || 1;
        if (td > 10 && td < 42) {
          steerGoal = { wishX: -self.x / td, wishZ: -self.z / td, targetYaw: Math.atan2(-self.x, -self.z), charge: td > 18 && self.stamina > 34 };
        }
      }
    }
    if (!steerGoal && !holdOff && !otherAttackerActive && sp) {
      const aidSk = resolver.city?.arenaId;
      /** @param {number} tx @param {number} tz @param {number} minD @param {number} maxD @param {boolean} [allowCharge=true] */
      const steerTo = (tx, tz, minD, maxD, allowCharge = true) => {
        const dxS = tx - self.x;
        const dzS = tz - self.z;
        const dS = Math.hypot(dxS, dzS) || 1;
        if (dS <= minD) {
          this._wantSetpiece = true;
          this.thinkTimer = Math.min(this.thinkTimer, 0.3);
        }
        if (dS >= minD && dS <= maxD) {
          this._wantSetpiece = true;
          return { wishX: dxS / dS, wishZ: dzS / dS, targetYaw: Math.atan2(dxS, dzS), charge: allowCharge && dS > 18 && self.stamina > 34 };
        }
        return null;
      };
      if (aidSk === 'downtown_bayfront') {
        if (sp.reactorVentCd <= 0 && Math.hypot(foe.x, foe.z) < 15.0) steerGoal = steerTo(0, 0, 9, 32);
        const ob = !steerGoal ? (sp.obelisks || []).find((/** @type {any} */ o) => !o.broken && o.cd <= 0 && Math.hypot(foe.x - o.x, foe.z - o.z) < 16.0) : null;
        if (ob) steerGoal = steerTo(ob.x, ob.z, 7, 28);
      } else if (aidSk === 'lantern_market') {
        if (!sp.wokCollapsed && sp.wokEruptCd <= 0 && Math.hypot(foe.x, foe.z) < 15.0) steerGoal = steerTo(0, 0, 13.5, 32, Math.hypot(self.x, self.z) > 16.0);
        const rk = !steerGoal ? (sp.fireworkRacks || []).find((/** @type {any} */ r) => r.cd <= 0 && Math.hypot(foe.x - r.x, foe.z - r.z) < 18.0) : null;
        if (rk) steerGoal = steerTo(rk.x, rk.z, 6, 26);
      } else if (aidSk === 'harbor_pier') {
        if (!sp.craneCollapsed && Math.abs(sp.jibSpinVel || 0) <= 1.25 && Math.hypot(foe.x, foe.z) >= 11 && Math.hypot(foe.x, foe.z) <= 21) {
          steerGoal = steerTo(Math.sin(sp.jibYaw) * 14.8, Math.cos(sp.jibYaw) * 14.8, 6, 26);
        }
        if (!steerGoal && sp.shipCatapultCd <= 0 && foe.x < 18 && foe.x > -10) {
          const cz = foe.z < 0 && !sp.freighterBroken ? -17.5 : foe.z >= 0 && !sp.tankerBroken ? 17.5 : 0;
          if (cz !== 0) steerGoal = steerTo(19.5, cz, 6, 26);
        }
      } else if (aidSk === 'eden_domes') {
        const ep = (sp.sporePods || []).find((/** @type {any} */ e) => !e.broken && e.cd <= 0 && Math.hypot(foe.x - e.x, foe.z - e.z) < 14.0);
        if (ep) steerGoal = steerTo(ep.x, ep.z, 6, 24);
      } else if (cs && resolver.city?.campaignMode === false) {
        if (aidSk === 'atoll_proving_ground' && cs.cd <= 0 && Math.hypot(foe.x, foe.z) < 18.0) steerGoal = steerTo(0, 0, 7, 26);
        else if (aidSk === 'subterranean_hatchery' && cs.cd <= 0 && Math.hypot(foe.x, foe.z) < 18.0) steerGoal = steerTo(0, 0, 7, 28);
        else if (aidSk === 'coastal_agro_port' && cs.seawallOpen && cs.cd <= 0 && foe.z < -4) { const vx = foe.x < 0 ? -16.5 : 16.5; steerGoal = steerTo(vx, 3.5, 6, 24); }
        else if (aidSk === 'dmz_strait_bridge') {
          const cb = (cs.cables || []).find((/** @type {any} */ c) => !c.snapped && Math.abs(foe.z) < 32);
          if (cb) steerGoal = steerTo(cb.x, 0, 7, 28);
          if (!steerGoal && (cs.flareCd || 0) <= 0) steerGoal = steerTo(self.x < 0 ? -6.2 : 6.2, self.z < 0 ? -11.5 : 11.5, 7, 24);
        } else if (aidSk === 'capital_processing_citadel' && cs.cd <= 0 && cs.broilerSurgeTimer <= 0 && Math.hypot(foe.x, foe.z) < 28.0) {
          steerGoal = steerTo(0, 0, 8, 28);
        } else if (aidSk === 'wasteland_ark_railyard') {
          if (cs.trainActive && Math.hypot(foe.x, foe.z - (cs.trainZ + 10)) < 24) steerGoal = steerTo((self.x >= 0 ? 1 : -1) * 9.5, cs.trainZ + 10, 4.5, 28);
          else if (!cs.trainActive && !cs.trainWarned && (cs.switchCd || 0) <= 0 && Math.abs(foe.x) < 11) steerGoal = steerTo(self.x < 0 ? -12.5 : 12.5, 0, 6, 24);
        } else if (aidSk === 'green_ark_blastgates' && (cs.valveCd || 0) <= 0 && Math.hypot(foe.x, foe.z + 14.0) < 18.0) steerGoal = steerTo(0, -14.0, 6, 26);
      }
    }

    let wishX = steerGoal ? steerGoal.wishX : nx * radial + tx * tangent;
    let wishZ = steerGoal ? steerGoal.wishZ : nz * radial + tz * tangent;
    const targetYaw = steerGoal ? steerGoal.targetYaw : toFoeYaw;
    if (steerGoal) charge = steerGoal.charge;
    // Arena Hazard Avoidance, Setpiece Threat Evasion, Centerpiece Steering & Skirmish Ration Contest!
    const aid = resolver.city?.arenaId;
    if (resolver.hazards?.pool) {
      const ownHaz = arch === 'sandwich_tortoise' ? 'butter' : arch === 'yogurt_yeti' ? 'frost' : arch === 'boba_basilisk' ? 'tapioca' : 'mint_acid';
      for (const h of resolver.hazards.pool) {
        if (h.ttl <= 0 || h.kind === ownHaz) continue;
        const hx = self.x - h.x;
        const hz = self.z - h.z;
        const hd = Math.hypot(hx, hz) || 0.1;
        if (hd < h.radius + self.spec.radius + 3.5) {
          wishX += (hx / hd) * 0.85;
          wishZ += (hz / hd) * 0.85;
        }
      }
    }
    if (aid === 'downtown_bayfront' && (sp?.reactorOverchargeT || 0) > 0 && (sp?.reactorVentCd || 0) <= 0 && Math.hypot(self.x, self.z) < 15.5) {
      const d0 = Math.hypot(self.x, self.z) || 0.1;
      wishX += (self.x / d0) * 1.4;
      wishZ += (self.z / d0) * 1.4;
    } else if (aid === 'dmz_strait_bridge' && Math.abs(self.x) > 18.8) {
      wishX -= Math.sign(self.x) * 1.35;
    } else if (aid === 'harbor_pier') {
      if (self.x > 18.8 && Math.abs(self.z) > 12.5) wishX -= 1.35;
      if (self.x > 22.5 && Math.abs(self.z) > 10.5) wishZ -= Math.sign(self.z) * 1.35;
      if (self.z < -21.5 && Math.abs(self.x) > 15.5) wishZ += 1.35;
      if (sp && !sp.craneCollapsed && Math.abs(sp.jibSpinVel || 0) > 1.25) {
        const bx = Math.sin(sp.jibYaw) * 14.8;
        const bz = Math.cos(sp.jibYaw) * 14.8;
        const dx = self.x - bx;
        const dz = self.z - bz;
        const dd = Math.hypot(dx, dz) || 0.1;
        if (dd < 11.5) { wishX += (dx / dd) * 1.45; wishZ += (dz / dd) * 1.45; }
      }
      for (const cg of sp?.tumblingCargo || []) {
        if (!cg.active) continue;
        const dd = Math.hypot(self.x - cg.x, self.z - cg.z) || 0.1;
        if (dd < 12.0) { wishX += ((self.x - cg.x) / dd) * 1.4; wishZ += ((self.z - cg.z) / dd) * 1.4; }
      }
    } else if (aid === 'lantern_market' && sp?.rockets?.length) {
      for (const rk of sp.rockets) {
        if (!rk.active || rk.ownerSlot === self.slot) continue;
        const dd = Math.hypot(self.x - rk.x, self.z - rk.z) || 0.1;
        if (dd < 12.0) { wishX += ((self.x - rk.x) / dd) * 1.4; wishZ += ((self.z - rk.z) / dd) * 1.4; }
      }
    } else if (aid === 'eden_domes' && sp?.snapPods?.length) {
      for (const pod of sp.snapPods) {
        if (pod.broken || pod.shutTimer > 0) continue;
        const dx = self.x - pod.x;
        const dz = self.z - pod.z;
        const dd = Math.hypot(dx, dz) || 0.1;
        if (dd < 9.0) { wishX += (dx / dd) * 1.25; wishZ += (dz / dd) * 1.25; }
      }
    }
    if ((aid === 'harbor_pier' && !sp?.craneCollapsed) || (aid === 'eden_domes' && !sp?.treeCollapsed) || (aid === 'lantern_market' && !sp?.wokCollapsed)) {
      const cd = Math.hypot(self.x, self.z);
      if (cd > 0.1 && cd < 12.5) {
        wishX += (-self.z / cd) * 0.72 * this.strafeSign;
        wishZ += (self.x / cd) * 0.72 * this.strafeSign;
      }
    }
    if (cs) {
      /** @param {number} tx @param {number} tz @param {number} warnT @param {number} rad */
      const evadeRing = (tx, tz, warnT, rad) => {
        if (!(warnT > 0)) return;
        const dx = self.x - tx;
        const dz = self.z - tz;
        const dd = Math.hypot(dx, dz) || 0.1;
        if (dd < rad) {
          wishX += (dx / dd) * 1.5;
          wishZ += (dz / dd) * 1.5;
          if (self.canAct && warnT < 0.55 && self.stamina >= 18) self.startHeave(dx / dd, dz / dd);
        }
      };
      evadeRing(cs.pylonTx, cs.pylonTz, cs.pylonWarnTimer, 16.0);
      evadeRing(cs.cruiserTx, cs.cruiserTz, cs.cruiserWarnT, 10.5);
      evadeRing(cs.flareTx, cs.flareTz, cs.flareWarnT, 15.0);
      evadeRing(cs.turretTx, cs.turretTz, cs.turretWarnTimer, 8.8);
      for (const orb of cs.orbs || []) {
        if (!orb.active) continue;
        const dd = Math.hypot(self.x - orb.x, self.z - orb.z) || 0.1;
        if (dd < 10.5) { wishX += ((self.x - orb.x) / dd) * 1.35; wishZ += ((self.z - orb.z) / dd) * 1.35; }
      }
      if (cs.arenaId === 'wasteland_ark_railyard' && resolver.city?.campaignMode === false && cs.rationActive && self.hp < self.spec.maxHp * 0.85) {
        const rx = cs.rationX - self.x;
        const rz = cs.rationZ - self.z;
        const rd = Math.hypot(rx, rz);
        if (rd > 0.1 && rd < 34) { wishX += (rx / rd) * 1.1; wishZ += (rz / rd) * 1.1; }
      }
      if (resolver.city?.campaignMode !== false && self.slot > 0) {
        if (aid === 'coastal_agro_port' || aid === 'green_ark_blastgates') {
          const objK = aid === 'coastal_agro_port' ? 'desalination_tower' : 'ark_umbilical_pylon';
          const objs = (resolver.city.buildings || []).filter((/** @type {any} */ b) => b.kind === objK && !isCampBldDown(b));
          const threatObj = objs.find((/** @type {any} */ b) => Math.hypot(foe.x - b.x, foe.z - b.z) < 24.0);
          if (threatObj) {
            const gx = threatObj.x * 0.65 + foe.x * 0.35 - self.x;
            const gz = threatObj.z * 0.65 + foe.z * 0.35 - self.z;
            const gd = Math.hypot(gx, gz) || 1;
            wishX += (gx / gd) * 0.95;
            wishZ += (gz / gd) * 0.95;
          } else if (aid === 'green_ark_blastgates' && objs.length > 0) {
            const avgX = objs.reduce((/** @type {number} */ s, /** @type {any} */ o) => s + o.x, 0) / objs.length;
            const dMid = Math.hypot(self.x - avgX, self.z + 24.0);
            if (dMid > 38.0) {
              const gx = avgX - self.x;
              const gz = -24.0 - self.z;
              const gd = Math.hypot(gx, gz) || 1;
              wishX += (gx / gd) * 1.1;
              wishZ += (gz / gd) * 1.1;
            }
          }
        }
      }
      if (cs.arenaId === 'capital_processing_citadel') {
        if ((self.hp < self.spec.maxHp * 0.65 || self.balance > self.spec.maxBalance * 0.55) && Math.hypot(self.x, self.z) < 16.5) {
          const pd = Math.hypot(self.x, self.z) || 0.1;
          wishX += (self.x / pd) * 1.1;
          wishZ += (self.z / pd) * 1.1;
        }
        const pylonsUp = resolver.city?.buildings?.some((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
        if (cs.heroMesh?.visible && (cs.broilerSurgeTimer > 0 || pylonsUp)) {
          const bx = Math.cos(cs.gantryAngle || 0);
          const bz = -Math.sin(cs.gantryAngle || 0);
          const perp = -self.x * bz + self.z * bx;
          if (Math.abs(self.x * bx + self.z * bz) < 33 && Math.abs(perp) < 8.5) {
            const pushSign = perp >= 0 ? 1 : -1;
            wishX += -bz * pushSign * 1.1;
            wishZ += bx * pushSign * 1.1;
          }
        }
      }
    }

    for (const sc of resolver.city?.staticColliders || []) {
      const hw = (sc.hw ?? sc.r ?? 4) + self.spec.radius + 2.2;
      const hd = (sc.hd ?? sc.r ?? 4) + self.spec.radius + 2.2;
      const dx = self.x - sc.x;
      const dz = self.z - sc.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const px = hw - Math.abs(dx) < hd - Math.abs(dz);
        const nx = px ? Math.sign(dx || 1) : 0;
        const nz = px ? 0 : Math.sign(dz || 1);
        if (wishX * nx + wishZ * nz < 0) {
          wishX += -nz * 0.9 * this.strafeSign + nx * 0.6;
          wishZ += nx * 0.9 * this.strafeSign + nz * 0.6;
        }
      }
    }
    if (this._unstuckT > 0) {
      this._unstuckT = Math.max(0, this._unstuckT - dt);
      const wx = wishX;
      wishX += -wishZ * 0.75 * this.strafeSign;
      wishZ += wx * 0.75 * this.strafeSign;
    } else if (self.phase === 'idle' && Math.hypot(wishX, wishZ) > 0.35) {
      this._stuckT += dt;
      if (this._stuckT >= 0.65) {
        const moved = Math.hypot(self.x - this._lastX, self.z - this._lastZ);
        this._lastX = self.x;
        this._lastZ = self.z;
        this._stuckT = 0;
        if (moved < 0.9) {
          this.strafeSign *= -1;
          this._unstuckT = 0.45;
        }
      }
    } else {
      this._stuckT = 0;
      this._lastX = self.x;
      this._lastZ = self.z;
    }

    return {
      wishX,
      wishZ,
      targetYaw,
      charge,
    };
  }
}
