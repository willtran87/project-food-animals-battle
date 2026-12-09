// @ts-check
/**
 * Player Combat Command Router (`src/combat/commands.js`).
 * Connects responsive player inputs to all 13 upgraded combat mechanics:
 *  - Branching Combos (`L -> H` Launcher vs. `L -> L -> H` Finisher) + Smart Soft-Lock Crowd-Pivot (`WASD` mid-combo)
 *  - Retreating Back-Step Strikes (`Back + LMB/RMB`)
 *  - Late-Tell Feint / Dash-Cancels (`[Space]` during `tell` phase)
 *  - Wake-Up Getup Options After Topple (`[LMB/RMB]` Getup Shockwave Roar vs. `[Space]` Rolling Surge Escape)
 *  - Weaponized Architecture & Hurled Vehicles/Debris (`[F]` outside grab range / `[RMB]` or `[F]` to Hurl!)
 *  - Companion Minion Tag-Team Sync-Pounce & Emergency Culinary Devour (`[T]` + automatic Finisher Sync-Pounce!)
 *  - Clinch Wrestling, Beam Clashes, Perfect-Brace Counter-Ripostes, Momentum Stampedes & Overboil Apex Power Moves.
 */
import { TUNE } from '../core/tune.js';
import { ARENA_SPECS } from '../world/arenas.js';
import { resolveSmartComboYaw, shouldTriggerBackstepStrike } from './tactics.js';

/**
 * Process all player combat commands for the current frame.
 * @param {any} game
 */
export function processPlayerCombatCommands(game) {
  const p = game.player;
  if (!p.isAlive || !game.rivals.some((/** @type {any} */ rv) => rv.isAlive)) return;

  // Companion Minion Assist / Emergency Culinary Feast (`[T]`)
  if (game.input.consume('assist')) {
    game.minions.commandCompanion(p, game.rival, game.resolver, false);
  }

  if (game.resolver.beamClashActive && (p === game.resolver.beamClashA || p === game.resolver.beamClashB)) {
    if (game.input.consume('light') || game.input.consume('breath') || game.input.consume('heavy')) {
      game.resolver.pushBeamClash(p.slot, 0.095);
    }
    return;
  }

  if (game.resolver.clinchActive && p.phase === 'clinch') {
    const { wishX: cWishX, wishZ: cWishZ } = game._getPlayerWishXZ();
    if (game.input.consume('breath')) {
      game.resolver.resolveClinchAction(p, 'breath');
    } else if (game.input.consume('heave')) {
      game.resolver.surgeClinch(p, cWishX, cWishZ);
    } else if (game.input.consume('light')) {
      game.resolver.pummelClinch(p);
    } else if (game.input.consume('heavy')) {
      game.resolver.resolveClinchAction(p, 'throw');
    } else if (game.input.consume('clinch')) {
      game.input.consume('power_exec', true);
      game.resolver.resolveClinchAction(p, 'slam');
    } else if (game.input.consume('brace_press')) {
      game.resolver.braceClinch(p);
    }
    return;
  }
  if (p.phase === 'grapple') return;

  const aimYaw = game._getPlayerAimYaw();
  const { wishX, wishZ } = game._getPlayerWishXZ();

  // #4 Wake-Up Getup Options when Player is Toppled (`> 1.05s`): [Space] = Rolling Escape, [LMB/RMB] = Armored Getup Shockwave Roar!
  if (p.phase === 'toppled' && p.phaseTime >= 1.05) {
    if (game.input.consume('heave', false)) {
      if (p.tryWakeup('roll', wishX, wishZ)) {
        game.input.consume('heave', true);
        game.hud.showCallout('WAKE-UP ROLL ESCAPE!', 'Armored Surge Dash Recovery', '#8ef8ff');
        return;
      }
    }
    if (game.input.consume('light', false) || game.input.consume('heavy', false)) {
      if (p.tryWakeup('roar', wishX, wishZ)) {
        game.input.consume('light', true);
        game.input.consume('heavy', true);
        game.audio.playRoar(p.spec.id, 1.0);
        game.hud.showCallout('WAKE-UP SHOCKWAVE ROAR!', p.spec.moves.wakeup_roar.name, '#ffe478');
        return;
      }
    }
    return;
  }

  // 1. Earned Topple Execution Power Move ([F] on ANY Toppled Rival!)
  const toppledTarget =
    (game.rival.isAlive && game.rival.phase === 'toppled' ? game.rival : null) ||
    game.rivals.find((/** @type {any} */ rv) => rv.isAlive && rv.phase === 'toppled') ||
    null;
  if (toppledTarget && (game.input.consume('power_exec', false) || game.input.consume('clinch', false))) {
    game.rival = toppledTarget;
    if (game.tryExecution(p, toppledTarget)) {
      game.input.consume('power_exec', true);
      game.input.consume('clinch', true);
      return;
    }
    const dx = toppledTarget.x - p.x;
    const dz = toppledTarget.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 34.5 && (p.canAct || (p.phase === 'recovery' && p.moveHitConfirmed))) {
      game.input.consume('power_exec', true);
      game.input.consume('clinch', true);
      if (p.phase === 'recovery') p.tryHitConfirmDash(dx / d, dz / d);
      else p.startHeave(dx / d, dz / d);
      return;
    }
  }

  // 1B. Overboil Apex Power Move ([R] at 100% Boil)
  if (
    p.boil >= 100 &&
    (p.canAct || (p.phase === 'recovery' && p.moveHitConfirmed) || p.phase === 'heave') &&
    game.input.consume('apex', false)
  ) {
    if (p.startMove('apex_starter', aimYaw, true)) {
      game.input.consume('apex', true);
      game.audio.playRoar(p.spec.id, 1.1);
      game.hud.showCallout('OVERBOIL APEX RUSH!', p.spec.powerMoves.apex.name, '#ffd24c');
      return;
    }
  }

  // 2. Plant & Brace stance (supports reactive `[Shift]` Guard-Cancel with heavy planted foot-stomp!)
  const prevPhase = p.phase;
  const freshBrace = game.input.consume('brace_press');
  p.updateBraceInput(game.input.braceHeld, freshBrace, game.resolver.clockTime);
  if (freshBrace && p.phase === 'brace' && prevPhase !== 'brace') {
    game.fx.dustPlume(p.x, p.z, 5, 6.8);
    game.soulsCam.addShake(0.22);
    game.audio.playFootstep(1.15);
    if (prevPhase !== 'idle') game.fx.ring(p.x, p.z, 1.4, 8.6, 0xffe885, 0.28);
  }

  // 3. Perfect-Brace & Perfect-Evade Counter-Riposte (also cancels straight out of Surge Dash!)
  if (p.riposteTimer > 0 && (p.canAct || p.phase === 'heave')) {
    if (game.input.consume('light', false) || game.input.consume('heavy', false)) {
      game.input.consume('light', true);
      game.input.consume('heavy', true);
      p.updateBraceInput(false, false, game.resolver.clockTime);
      if (p.tryRiposte(aimYaw)) {
        game.audio.playRoar(p.spec.id, 0.95);
        game.hud.showCallout('COUNTER-RIPOSTE!', p.spec.moves.riposte.name, '#ffe885');
        return;
      }
    }
  }

  if (!p.canAct) {
    // #2 Late-Tell Feint / Dash-Cancel (`[Space]` during `tell` windup before `commit` locks in!)
    if (p.phase === 'tell' && game.input.consume('heave', false)) {
      if (p.tryTellDashCancel(wishX, wishZ)) {
        game.input.consume('heave', true);
        game.hud.showCallout('FEINT DASH-CANCEL!', 'Aborted Windup Into Surge Dash', '#9ef8ff');
        return;
      }
    }

    if (
      p.currentMove?.id === 'heavy' &&
      p.phase === 'tell' &&
      game.input.heavyHeld &&
      game.input.heavyHoldTime >= 0.2 &&
      p.stamina >= 8
    ) {
      p.stamina = Math.max(0, p.stamina - 8);
      p.currentMove = p.spec.moves.charge_heavy;
      p.phaseDur = p.currentMove.tell * TUNE.windupMul;
      game.audio.playRoar(p.spec.id, 0.9);
      return;
    }

    if (p.phase === 'heave') {
      if (game.input.consume('clinch', false)) {
        if (p.tryDashGrapple(aimYaw)) {
          game.input.consume('clinch', true);
          game.input.consume('power_exec', true);
          game.audio.playRoar(p.spec.id, 0.85);
          return;
        }
      }
      if (game.input.consume('light', false) || game.input.consume('heavy', false)) {
        if (p.tryDashAttack(aimYaw)) {
          game.input.consume('light', true);
          game.input.consume('heavy', true);
          return;
        }
      }
    }

    if (p.currentMove?.kind === 'light' && game.input.consume('clinch', false)) {
      if (p.tryChainGrapple(aimYaw)) {
        game.input.consume('clinch', true);
        game.input.consume('power_exec', true);
        game.audio.playRoar(p.spec.id, 0.82);
        return;
      }
    }

    // #1 + #3 Branching Combos (`L -> H` Launcher vs. `L -> L -> H` Finisher) + Smart Soft-Lock Crowd-Pivot (`WASD`)!
    if (p.currentMove?.nextCombo) {
      const wantFinisher = game.input.consume('heavy', false);
      const wantNext = wantFinisher || game.input.consume('light', false);
      const comboYaw = resolveSmartComboYaw(p, game.rivals, wishX, wishZ, aimYaw);
      if (wantNext && p.tryChainCombo(comboYaw, wantFinisher)) {
        game.input.consume('light', true);
        if (wantFinisher) game.input.consume('heavy', true);
        // #11 Automatic Companion Minion Sync-Pounce when player unleashes `combo_finisher` or `launcher`!
        if (p.currentMove?.id === 'combo_finisher' || p.currentMove?.id === 'launcher') {
          game.minions.commandCompanion(p, game.rival, null, false);
        }
        return;
      }
    }

    if (p.phase === 'recovery' && p.moveHitConfirmed && game.input.consume('heave', false)) {
      if (p.tryHitConfirmDash(wishX, wishZ)) {
        game.input.consume('heave', true);
        return;
      }
    }
    return;
  }

  // 4. Momentum Run-Up Stampede
  if (p.momentum >= 0.42 && (game.input.consume('light', false) || game.input.consume('heavy', false))) {
    if (p.tryChargeSmash(aimYaw)) {
      game.input.consume('light', true);
      game.input.consume('heavy', true);
      game.audio.playRoar(p.spec.id, 1.05);
      game.hud.showCallout('MOMENTUM STAMPEDE!', p.spec.moves.charge_smash.name, '#ffd666');
      return;
    }
  }

  // 5. Overboil Apex Power Move Starter ([R] at 100% Boil)
  if (game.input.consume('apex')) {
    if (p.boil >= 100 && p.startMove('apex_starter', aimYaw)) {
      game.audio.playRoar(p.spec.id, 1.1);
      return;
    }
  }

  // 6. Block-Crossing Surge Dash ([Space])
  if (game.input.consume('heave')) {
    if (p.startHeave(wishX, wishZ)) return;
  }

  // 7. Signature Breath Beam ([E] at 42+ Boil)
  if (game.input.consume('breath')) {
    if (p.startMove('breath', aimYaw)) {
      game.audio.playRoar(p.spec.id, 0.9);
      return;
    }
  }

  // 8. #5 Weaponized Architecture Grab/Hurl, Contextual Arena Setpiece Trigger, OR Kaiju Clinch Grapple ([F])
  if (game.input.consume('clinch')) {
    game.input.consume('power_exec', true);
    const holdingProp = game.resolver.weapons.hasHeldWeapon(p);
    const rivalInGrab = game.rivals.some((/** @type {any} */ rv) => rv.isAlive && Math.hypot(rv.x - p.x, rv.z - p.z) < 19.5);
    if (!holdingProp && !rivalInGrab && game.arenaEnv?.tryInteractSetpiece?.(p, game.activeRoster, game.minions.pool, game.resolver.clockTime)) {
      return;
    }
    if (game.resolver.weapons.tryGrabOrHurlProp(game.resolver, p, game.rivals, aimYaw)) {
      return;
    }
    if (!rivalInGrab && game.arenaEnv?.tryInteractSetpiece?.(p, game.activeRoster, game.minions.pool, game.resolver.clockTime)) {
      return;
    }
    const hadMomentum = p.momentum >= 0.35;
    if (p.startMove('clinch_attempt', aimYaw)) {
      if (hadMomentum) p.phaseDur *= 0.48;
      return;
    }
  }

  // 9. Heavy Physical / Hurled Prop / Retreating Back-Step Strike ([RMB] / [K])
  if (game.input.consume('heavy')) {
    if (game.resolver.weapons.hasHeldWeapon(p) && game.resolver.weapons.hurlHeldProp(game.resolver, p, aimYaw)) {
      return;
    }
    if (shouldTriggerBackstepStrike(p, wishX, wishZ, aimYaw) && p.startMove('backstep', aimYaw)) {
      return;
    }
    if (p.startMove('heavy', aimYaw)) return;
  }

  // 10. Light Physical 3-Hit Combo Starter or Retreating Back-Step Strike ([LMB] / [J])
  if (game.input.consume('light')) {
    if (shouldTriggerBackstepStrike(p, wishX, wishZ, aimYaw) && p.startMove('backstep', aimYaw)) {
      return;
    }
    if (p.startMove('light', aimYaw)) return;
  }
}

/** @param {any} game */
export function stepEndgameAndAttribution(game) {
  for (let i = 0; i < game.activeRoster.length; i++) {
    const f = game.activeRoster[i];
    if (game._prevAlive[i] && !f.isAlive && !f.felledBy) {
      /** @type {any} */
      let killer = null;
      let bestD = Infinity;
      for (const cand of game.activeRoster) {
        if (cand === f || !cand.isAlive) continue;
        const d = Math.hypot(cand.x - f.x, cand.z - f.z) - (cand.currentMove ? 18 : 0);
        if (d < bestD) {
          bestD = d;
          killer = cand;
        }
      }
      if (killer) {
        killer.koScore = (killer.koScore || 0) + 1;
        f.felledBy = { name: killer.spec.name, move: killer.currentMove?.name || 'Culinary Surge' };
      }
    }
    game._prevAlive[i] = f.isAlive;
  }

  const livingNow = game.activeRoster.filter((/** @type {any} */ f) => f.isAlive);
  if (livingNow.length <= 1 && !game.powerDirector.active && !game._endgameCuePlayed) {
    game._endgameCuePlayed = true;
    if (livingNow[0]) game.audio.playRoar(livingNow[0].spec.id, 0.92);
    if (game.player.isAlive && livingNow.length === 1) game.audio.playVictoryFanfare();
    else game.audio.playDefeatSting();
  }
}

/** @param {any} game */
export function serializeBattleState(game) {
  const intactBuildings = game.city.buildings.filter((/** @type {any} */ b) => !b.destroyed).length;
  const destroyedBuildings = game.city.buildings.length - intactBuildings;
  const activeHazards = game.hazards.pool
    .filter((/** @type {any} */ h) => h.ttl > 0)
    .map((/** @type {any} */ h) => ({ kind: h.kind, x: +h.x.toFixed(1), z: +h.z.toFixed(1) }));

  /** @param {any} f */
  const serializeFighter = (f) => ({
    id: f.spec.id,
    name: f.spec.name,
    slot: f.slot,
    x: +f.x.toFixed(2),
    y: +(f.y || 0).toFixed(2),
    z: +f.z.toFixed(2),
    yaw: +f.yaw.toFixed(2),
    hp: Math.round(f.hp),
    maxHp: f.spec.maxHp,
    stamina: Math.round(f.stamina),
    balance: Math.round(f.balance),
    boil: Math.round(f.boil),
    momentum: +f.momentum.toFixed(2),
    phase: f.phase,
    move: f.currentMove?.id || null,
    armor: f.armorZones.map((/** @type {any} */ z) => ({ id: z.id, hp: Math.round(z.hp), broken: z.broken })),
    lastEvent: f.lastEvent,
  });

  const ar = ARENA_SPECS[game.city.arenaId] || ARENA_SPECS.downtown_bayfront;
  return {
    mode: game.battleMode,
    aimMode: game.input.lockedOn ? 'locked' : 'cursor',
    arena: {
      id: ar.id,
      name: ar.name,
      timeLabel: ar.timeLabel,
      hookLabel: ar.hookLabel,
      detonations: game.arenaEnv.detonationsCount,
    },
    cameraMode: 'isometric_orthographic',
    viewHeight: +game.soulsCam.viewHeight.toFixed(1),
    clock: +game.resolver.clockTime.toFixed(2),
    powerMoveActive: game.powerDirector.active,
    powerMoveId: game.powerDirector.spec?.id || null,
    beamClashActive: game.resolver.beamClashActive,
    clinchActive: game.resolver.clinchActive,
    grappleFinisherActive: game.resolver.grappleFinisherActive,
    clinchLeverage: +game.resolver.clinchLeverage.toFixed(2),
    buildings: { intact: intactBuildings, destroyed: destroyedBuildings },
    hazards: activeHazards,
    player: serializeFighter(game.player),
    rival: serializeFighter(game.rival),
    rivals: game.rivals.map(serializeFighter),
    minions: game.minions.serialize(),
  };
}
