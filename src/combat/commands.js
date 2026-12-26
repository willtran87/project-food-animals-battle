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
import { angleDiff, wrapAngle } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';
import { stepFighterVictoryChoreography } from '../titans/victory.js';
import { ARENA_SPECS } from '../world/arenas.js';
import { resolveSmartComboYaw, shouldTriggerBackstepStrike } from './tactics.js';

/**
 * Process all player combat commands for the current frame.
 * @param {any} game
 */
export function processPlayerCombatCommands(game) {
  const p = game.player;
  const anyRivalAlive = game.rivals.some((/** @type {any} */ rv) => rv.isAlive);
  const canPostVictoryFreeplay = Boolean(p.victoryActive && (p.victoryTime || 0) >= 1.5 && !game.campaign?.active);
  if (!p.isAlive || (!anyRivalAlive && !game.campaign?.allowSoloCombat && !canPostVictoryFreeplay)) return;

  // Companion Minion Assist / Emergency Culinary Feast (`[T]` — Pip is NEVER devoured in Campaign; evolves into Herd Shield in C5–C7!)
  if (game.input.consume('assist')) {
    if (game.campaign?.active && game.campaign.collarSevered) {
      game.campaign.triggerHerdShieldRally();
    } else if (game.campaign?.active && game.campaign.courseNum === 4) {
      game.audio?.playPipVocal?.('whimper');
      game.audio?.playTeslaArc?.(0.35);
      game.fx?.ring?.(p.x, p.z, 1.2, 7.2, 0xff9444, 0.3);
      game.hud?.spawnWorldBark?.(p, '⚡ VANCE: PEN 04 STAYS LOCKED UNTIL REAPER FALLS!', 'alert', 2.4);
      game.hud?.showCallout?.('Pip is locked in pen 4', 'Beat Melon-Grove Reaper to get Pip back', '#ff9c64');
    } else {
      game.minions.commandCompanion(p, game.rival, game.resolver, false, Boolean(game.campaign?.active));
    }
  }

  if (game.resolver.beamClashActive && (p === game.resolver.beamClashA || p === game.resolver.beamClashB)) {
    if (game.input.consume('light') || game.input.consume('breath') || game.input.consume('heavy')) {
      game.resolver.pushBeamClash(p.slot, 0.095);
    }
    return;
  }

  if (game.resolver.clinchActive && p.phase === 'clinch') {
    const { wishX: cWishX, wishZ: cWishZ } = game._getPlayerWishXZ();
    if (game.input.consume('breath', false) && game.resolver.resolveClinchAction(p, 'breath')) {
      game.input.consume('breath', true);
    } else if (game.input.consume('heave', false) && game.resolver.surgeClinch(p, cWishX, cWishZ)) {
      game.input.consume('heave', true);
    } else if (game.input.consume('light', false) && game.resolver.pummelClinch(p)) {
      game.input.consume('light', true);
    } else if (game.input.consume('heavy', false) && game.resolver.resolveClinchAction(p, 'throw')) {
      game.input.consume('heavy', true);
    } else if (game.input.consume('clinch', false) && game.resolver.resolveClinchAction(p, 'slam')) {
      game.input.consume('clinch', true);
      game.input.consume('power_exec', true);
    } else if (game.input.consume('brace_press', false) && game.resolver.braceClinch(p)) {
      game.input.consume('brace_press', true);
    }
    return;
  }
  if (p.phase === 'grapple') return;

  const aimYaw = game._getPlayerAimYaw(true);
  const { wishX, wishZ } = game._getPlayerWishXZ();

  // #4 Wake-Up Getup Options when Player is Toppled (`> 1.05s`): [Space] = Rolling Escape, [LMB/RMB] = Armored Getup Shockwave Roar!
  if (p.phase === 'toppled' && p.phaseTime >= 1.05) {
    if (game.input.consume('heave', false)) {
      if (p.tryWakeup('roll', wishX, wishZ)) {
        game.input.consume('heave', true);
        game.hud.showCallout('Rolled clear', '', '#8ef8ff');
        return;
      }
    }
    if (game.input.consume('light', false) || game.input.consume('heavy', false)) {
      if (p.tryWakeup('roar', wishX, wishZ)) {
        game.input.consume('light', true);
        game.input.consume('heavy', true);
        game.audio.playRoar(p.spec.id, 1.0);
        game.hud.showCallout('Back up with a roar', '', '#ffe478');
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
      game.hud.showCallout('Finisher rush', 'Land this hit to set it off', '#ffd24c');
      return;
    }
  }

  // 2. Plant & Brace stance (supports reactive `[Shift]` Guard-Cancel with heavy planted foot-stomp!)
  const prevPhase = p.phase;
  const freshBrace = game.input.consume('brace_press', false);
  if (freshBrace && (p.phase === 'idle' || p.phase === 'heave' || (p.phase === 'tell' && !p.currentMove?.isPowerStarter) || (p.phase === 'recovery' && (p.moveHitConfirmed || p.phaseTime >= p.phaseDur * 0.68)))) {
    game.input.consume('brace_press', true);
  }
  const holdingBulkhead =
    game.campaign?.phase === 'bulkhead_hold' && Math.hypot(p.x - 38.0, p.z - -61.0) <= 18.0;
  if (!holdingBulkhead) p.updateBraceInput(game.input.braceHeld || freshBrace, freshBrace, game.resolver.clockTime);
  if (freshBrace && p.phase === 'brace' && prevPhase !== 'brace') {
    game.fx.dustPlume(p.x, p.z, 5, 6.8);
    game.soulsCam.addShake(0.22);
    game.audio.playFootstep(1.15);
    if (prevPhase !== 'idle') game.fx.ring(p.x, p.z, 1.4, 8.6, 0xffe885, 0.28);
  }

  // 3. Perfect-Brace & Perfect-Evade Counter Punishes: [LMB/RMB] Counter-Riposte OR [F] Counter-Clinch Grab!
  if (p.riposteTimer > 0 && (p.canAct || p.phase === 'heave')) {
    if (game.input.consume('clinch', false)) {
      game.input.consume('clinch', true);
      game.input.consume('power_exec', true);
      p.updateBraceInput(false, false, game.resolver.clockTime);
      p.riposteTimer = 0;
      p.heaveRecovering = false;
      if (p.startMove('clinch_attempt', aimYaw, true)) {
        p.phaseDur *= 0.55;
        game.audio.playRoar(p.spec.id, 0.92);
        game.hud.showCallout('Counter grab', 'You caught them off balance', '#ffd86b');
        return;
      }
    }
    if (game.input.consume('light', false) || game.input.consume('heavy', false)) {
      game.input.consume('light', true);
      game.input.consume('heavy', true);
      p.updateBraceInput(false, false, game.resolver.clockTime);
      if (p.tryRiposte(aimYaw)) {
        game.audio.playRoar(p.spec.id, 0.95);
        game.hud.showCallout('Counter strike', p.spec.moves.riposte.name, '#ffe885');
        return;
      }
    }
  }

  if (!p.canAct) {
    // #2 Late-Tell Feint / Dash-Cancel (`[Space]` during `tell` windup before `commit` locks in!)
    if (p.phase === 'tell' && game.input.consume('heave', false)) {
      if (p.tryTellDashCancel(wishX, wishZ)) {
        game.input.consume('heave', true);
        game.hud.showCallout('Feint', 'You cancelled the swing into a dash', '#9ef8ff');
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
          if (game.campaign?.active && game.campaign.collarSevered) {
            game.campaign.triggerPackSyncPounce();
          } else {
            game.minions.commandCompanion(p, game.rival, null, false, Boolean(game.campaign?.active));
          }
        }
        return;
      }
    }

    if (p.phase === 'recovery' && game.input.consume('heave', false)) {
      if (p.tryHitConfirmDash(wishX, wishZ)) {
        game.input.consume('heave', true);
        return;
      }
    }
    return;
  }

  // 4. Momentum Run-Up Stampede (only when Sprint is intentionally held — never hijacks standing/feathered WASD jabs!)
  if (game.input.chargeHeld && p.momentum >= 0.55 && (game.input.consume('light', false) || game.input.consume('heavy', false))) {
    if (p.tryChargeSmash(aimYaw)) {
      game.input.consume('light', true);
      game.input.consume('heavy', true);
      game.audio.playRoar(p.spec.id, 1.05);
      game.hud.showCallout('Stampede', p.spec.moves.charge_smash.name, '#ffd666');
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

  // 6. In-Pocket Tactical Sidestep ([Space]) or Block-Crossing Surge Dash ([C]+[Space] / far range)
  if (game.input.consume('heave')) {
    if (p.startHeave(wishX, wishZ, Boolean(game.input.chargeHeld))) return;
  }

  // 7. Signature Breath Beam ([E] at 42+ Boil)
  if (game.input.consume('breath')) {
    if (p.startMove('breath', aimYaw)) {
      game.audio.playRoar(p.spec.id, 0.9);
      return;
    }
  }

  // 8. #5 Contextual Setpiece Trigger, Bulkhead Anchor, Kaiju Clinch Grapple ([F]), & Weaponized Prop Grab/Hurl
  if (game.input.consume('clinch')) {
    game.input.consume('power_exec', true);
    if (
      game.campaign?.active &&
      game.campaign.phase === 'bulkhead_hold' &&
      Math.hypot(p.x - 38.0, p.z - -61.0) <= 18.0
    ) {
      game.campaign._bulkheadHoldTime = (game.campaign._bulkheadHoldTime || 0) + 0.85;
      p.yaw = Math.atan2(38.0 - p.x, -61.0 - p.z);
      p.updateBraceInput(true, false, game.resolver.clockTime);
      game.fx.ring(38.0, -61.0, 2.2, 16.5, 0x6effb0, 0.48);
      game.pixel?.pulseWorldLight?.(38.0, 9.0, -61.0, 0x6effb0, 1.5);
      game.soulsCam.addShake(0.65);
      game.audio.playRoar('sandwich_tortoise', 0.95);
      game.hud.showCallout('You’re holding the hatch', 'Keep it open until the herd is out', '#7cffb2');
      return;
    }
    const holdingProp = game.resolver.weapons.hasHeldWeapon(p);
    if (holdingProp && game.resolver.weapons.hurlHeldProp(game.resolver, p, aimYaw)) {
      return;
    }
    const rivalPointBlank = game.rivals.some((/** @type {any} */ rv) => {
      if (!rv.isAlive) return false;
      const d = Math.hypot(rv.x - p.x, rv.z - p.z);
      return d <= 11.5 && rv.phase === 'brace';
    });
    if (!rivalPointBlank && game.arenaEnv?.tryInteractSetpiece?.(p, game.activeRoster, game.minions.pool, game.resolver.clockTime)) {
      return;
    }
    const rivalClinchReady = game.rivals.some((/** @type {any} */ rv) => {
      if (!rv.isAlive) return false;
      const d = Math.hypot(rv.x - p.x, rv.z - p.z);
      return d <= 12.2 * TITAN_SCALE && (rv.phase === 'brace' || Math.abs(angleDiff(aimYaw, Math.atan2(rv.x - p.x, rv.z - p.z))) <= 1.05);
    });
    if (rivalClinchReady) {
      const hadMomentum = p.momentum >= 0.35;
      if (p.startMove('clinch_attempt', aimYaw)) {
        /** @type {any} */ (p)._momentumGrabBoost = hadMomentum ? 1.15 : 1.0;
        return;
      }
    }
    if (game.arenaEnv?.tryInteractSetpiece?.(p, game.activeRoster, game.minions.pool, game.resolver.clockTime)) {
      return;
    }
    const rivalInGrab = game.rivals.some((/** @type {any} */ rv) => {
      if (!rv.isAlive) return false;
      const d = Math.hypot(rv.x - p.x, rv.z - p.z);
      if (d <= 14.5 * TITAN_SCALE && d <= 19.6) return true;
      return d <= 19.6 && Math.abs(angleDiff(aimYaw, Math.atan2(rv.x - p.x, rv.z - p.z))) <= 1.25;
    });
    if (rivalInGrab) {
      const hadMomentum = p.momentum >= 0.35;
      if (p.startMove('clinch_attempt', aimYaw)) {
        /** @type {any} */ (p)._momentumGrabBoost = hadMomentum ? 1.15 : 1.0;
        return;
      }
    }
    if (game.minions?.tryGrappleCrushMinion?.(p, game.resolver, aimYaw)) {
      return;
    }
    if (game.resolver.weapons.tryGrabOrHurlProp(game.resolver, p, game.rivals, aimYaw)) {
      return;
    }
    const hadMomentum = p.momentum >= 0.35;
    if (p.startMove('clinch_attempt', aimYaw)) {
      /** @type {any} */ (p)._momentumGrabBoost = hadMomentum ? 1.15 : 1.0;
      return;
    }
  }

  // 9. Heavy Physical / Hurled Prop / Retreating Back-Step Strike ([RMB] / [K])
  if (game.input.consume('heavy')) {
    if (game.resolver.weapons.hasHeldWeapon(p) && game.resolver.weapons.hurlHeldProp(game.resolver, p, aimYaw)) {
      return;
    }
    const mouseStale = !game.input.hasMouse || (game.input.mouseMoveAge ?? 99) > 0.45;
    const bsRefYaw = !game.input.lockedOn && mouseStale
      ? (game.rival?.isAlive ? Math.atan2(game.rival.x - p.x, game.rival.z - p.z) : p.yaw)
      : aimYaw;
    if (shouldTriggerBackstepStrike(p, wishX, wishZ, bsRefYaw) && p.startMove('backstep', bsRefYaw)) {
      return;
    }
    if (p.startMove('heavy', aimYaw)) return;
  }

  // 10. Light Physical 3-Hit Combo Starter ([LMB] / [J] — never hijacked by retreating backstep!)
  if (game.input.consume('light')) {
    if (p.startMove('light', aimYaw)) return;
  }
}

/** @param {any} game @param {any} fighter */
export function resolveHeroCameraYaw(game, fighter) {
  const camYaw = game?.soulsCam?.yaw ?? Math.PI * 0.25;
  const optA = wrapAngle(camYaw - 0.36);
  const optB = wrapAngle(camYaw + 0.36);
  return Math.abs(angleDiff(fighter.yaw, optA)) <= Math.abs(angleDiff(fighter.yaw, optB)) ? optA : optB;
}

/** @param {any} game @param {number} [dt=0.0167] */
export function stepEndgameAndAttribution(game, dt = 1 / 60) {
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
  if (!game.campaign?.active && livingNow.length <= 1 && !game.powerDirector.active && !game._endgameCuePlayed) {
    game._endgameCuePlayed = true;
    if (livingNow[0]) {
      livingNow[0].beginVictory(resolveHeroCameraYaw(game, livingNow[0]));
      game.audio.playRoar(livingNow[0].spec.id, 0.92);
    }
    if (game.player.isAlive && livingNow.length === 1) game.audio.playVictoryFanfare();
    else game.audio.playDefeatSting();
  }

  for (const f of game.activeRoster) {
    if (f.isAlive && f.victoryActive) {
      stepFighterVictoryChoreography(f, game, dt);
    }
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
    rival: game.rival ? serializeFighter(game.rival) : serializeFighter(game.player),
    rivals: game.rivals.map(serializeFighter),
    minions: game.minions.serialize(),
    campaign: game.campaign?.serialize() || null,
  };
}

/**
 * Resolve player aim yaw via 3D Rival Silhouette Ray-Snap + Close-Quarters Soft Melee Magnetism (`<= 26°`).
 * @param {any} game
 * @param {boolean} [forAttack=false]
 */
export function resolvePlayerAimYaw(game, forAttack = false) {
  const p = game.player;
  const r = game.rival;
  if (!game.input.lockedOn || !r) {
    const enemyMinions = game.minions?.pool
      ? game.minions.pool.filter((/** @type {any} */ m) => m.isAlive && m.owner !== p)
      : [];
    const { wishX, wishZ } = game._getPlayerWishXZ();
    const hasWish = Math.hypot(wishX, wishZ) > 0.15;
    const wishYaw = hasWish ? Math.atan2(wishX, wishZ) : p.yaw;
    const mouseStale = !game.input.hasMouse || (game.input.mouseMoveAge ?? 99) > 0.45;

    let rawYaw = wishYaw;
    /** @type {any} */
    let snappedRival = null;
    /** @type {any} */
    let snappedMinion = null;
    if (game.input.hasMouse) {
      const pick = game.pixel.screenToRivalOrGround(
        game.input.mouseNdcX,
        game.input.mouseNdcY,
        game.rivals,
        game._cursorWorld,
        enemyMinions
      );
      snappedRival = pick.hitRival;
      snappedMinion = pick.hitMinion || null;
      if (!mouseStale && pick.ok) {
        const dx = game._cursorWorld.x - p.x;
        const dz = game._cursorWorld.z - p.z;
        if (dx * dx + dz * dz > 1.0) {
          rawYaw = Math.atan2(dx, dz);
        }
      }
    }
    if (snappedRival) {
      game.rival = snappedRival;
      p._preferredTarget = snappedRival;
      return Math.atan2(snappedRival.x - p.x, snappedRival.z - p.z);
    }
    if (forAttack && snappedMinion) {
      return Math.atan2(snappedMinion.x - p.x, snappedMinion.z - p.z);
    }
    if (forAttack) {
      // Stale-Mouse / Keyboard-WASD Smart Pocket Targeting + Generous Close-Quarters Melee Magnetism!
      const coneRad = mouseStale ? 1.42 : 0.64;
      let bestScore = Infinity;
      let bestYaw = rawYaw;
      for (const rv of game.rivals) {
        if (!rv || !rv.isAlive) continue;
        const d = Math.hypot(rv.x - p.x, rv.z - p.z);
        if (d > 29.5) continue;
        const ry = Math.atan2(rv.x - p.x, rv.z - p.z);
        const err = Math.abs(angleDiff(rawYaw, ry));
        const effCone = d <= 12.8 ? Math.max(coneRad, mouseStale && !hasWish ? Math.PI : 1.15) : coneRad;
        if (err <= effCone) {
          const score = err * 12 + d * 0.35;
          if (score < bestScore) {
            bestScore = score;
            bestYaw = ry;
            game.rival = rv;
            p._preferredTarget = rv;
          }
        }
      }
      if (bestScore < Infinity) return bestYaw;

      for (const m of enemyMinions) {
        const d = Math.hypot(m.x - p.x, m.z - p.z);
        if (d > 20.5) continue;
        const my = Math.atan2(m.x - p.x, m.z - p.z);
        const err = Math.abs(angleDiff(rawYaw, my));
        const effCone = d <= 9.5 ? Math.max(coneRad, mouseStale && !hasWish ? Math.PI : 1.15) : coneRad;
        if (err <= effCone) {
          const score = err * 12 + d * 0.4;
          if (score < bestScore) {
            bestScore = score;
            bestYaw = my;
          }
        }
      }
      return bestYaw;
    }
    return rawYaw;
  }
  return Math.atan2(r.x - p.x, r.z - p.z);
}

/** @param {any} game */
export function installDebugBattleHook(game) {
  /** @type {any} */ (window).render_game_to_text = () => JSON.stringify(game.toStateObject());
  /** @type {any} */ (window).__battle = {
    game,
    hold(on = true) {
      if (on) game.titleMenu.close();
      game.held = !!on;
    },
    openTitleMenu() {
      game.titleMenu.open(game.player.spec.id, game.city.arenaId, game.battleMode, game.rival?.spec.id || null);
    },
    /** @param {KB.BattleMode} mode @param {KB.TitanId} [rivalId] */
    setMode(mode, rivalId) {
      game.setBattleMode(mode, rivalId);
      game.pixel.render(game.scene, 1 / 60);
    },
    /** @param {KB.ArenaId} arenaId */
    selectArena(arenaId) {
      game.selectArena(arenaId);
      game.pixel.render(game.scene, 1 / 60);
    },
    step(dt = 1 / 60, n = 1, draw = true) {
      game.titleMenu.close();
      for (let i = 0; i < n; i++) {
        if (game.campaign.active && !game.campaign.comic.isOpen) game.campaign.update(dt);
        if (!game.campaign.comic.isOpen) game.stepSimulation(dt);
        if (n > 1) game.pixel.flash = Math.max(0, game.pixel.flash - dt * 3.8);
      }
      if (draw) game.pixel.render(game.scene, dt);
    },
    startCampaign(skipIntro = false, courseNum = 1) {
      game.titleMenu.close();
      game.campaign.startCourse(courseNum, skipIntro);
      game.pixel.render(game.scene, 1 / 60);
    },
    /** @param {number} ms */
    advance(ms) {
      this.step(1 / 60, Math.max(1, Math.round(ms / (1000 / 60))), true);
    },
    /** @param {KB.TitanId} id */
    selectTitan(id) {
      game.selectPlayerTitan(id);
      game.pixel.render(game.scene, 1 / 60);
    },
    reset() {
      game.resetMatch();
      game.pixel.render(game.scene, 1 / 60);
    },
    forceToppleRival() {
      game.rival.x = game.player.x + Math.sin(game.player.yaw) * 16.8;
      game.rival.z = game.player.z + Math.cos(game.player.yaw) * 16.8;
      game.rival.triggerTopple(5.0);
      for (const other of game.rivals) {
        if (other !== game.rival && Math.hypot(other.x - game.rival.x, other.z - game.rival.z) < 16) {
          other.x = 24.0;
          other.z = 0;
        }
      }
    },
    fillPlayerBoil() {
      game.player.boil = 100;
    },
    /** @param {'execution'|'apex'|'landmark'|'beam_win'} [key='execution'] */
    triggerPowerMove(key = 'execution') {
      game.powerDirector.start(game.player, game.rival, key, game.city.findNearestIntactBuilding(game.rival.x, game.rival.z, 44));
    },
  };
}

/**
 * Unified keyboard shortcut dispatcher (`src/combat/commands.js`) respecting Campaign Mode guards & solo-phase pause.
 * @param {any} game
 * @param {string} code
 */
export function handleGameSpecialKey(game, code) {
  const settings = code === 'Backquote' || (code === 'Escape' && game.tunePanel.isOpen);
  if (settings && !game.campaign?.isModalOverlayOpen?.()) {
    game.tunePanel.toggle();
    return;
  }
  if (game.titleMenu?.isOpen || game.campaign?.handleSpecialKey?.(code)) return;
  const livingTotal = (game.player.isAlive ? 1 : 0) + game.rivals.filter((/** @type {any} */ r) => r.isAlive).length;
  const concluded = livingTotal <= 1 && !game.powerDirector.active && !(game.campaign?.active && game.player.isAlive);
  if (code === 'Tab') {
    if (concluded) game.hud.toggleKoInspect();
    else {
      game.input.lockedOn = !game.input.lockedOn;
      game._announceAimMode();
    }
  } else if (code === 'KeyF') {
    if (!game.player.isAlive && !concluded) game.spectatorFastForward = !game.spectatorFastForward;
  } else if (code === 'Digit1') game.selectPlayerTitan('sandwich_tortoise');
  else if (code === 'Digit2') game.selectPlayerTitan('yogurt_yeti');
  else if (code === 'Digit3') game.selectPlayerTitan('boba_basilisk');
  else if (code === 'Digit4') game.selectPlayerTitan('melon_mint_mantis');
  else if (code === 'KeyB') game.toggleBattleMode();
  else if (code === 'KeyY') {
    if (game.practice.on) game.practice.setDrill();
  }
  else if (code === 'KeyN') game.cycleArena();
  else if (code === 'KeyV') game.cycleRivalTitan();
  else if (code === 'KeyH') game.hud.toggleHelp();
  else if (code === 'KeyM') {
    const muted = game.audio.toggleMute();
    game.hud.showCallout(
      muted ? 'Sound off' : 'Sound on',
      muted ? 'Press {mute} to turn it back on' : '',
      '#c8dcff'
    );
  } else if (code === 'KeyG') {
    game.fpsVisible = !game.fpsVisible;
  } else if (code === 'F10') {
    game.hud.cycleHudMode();
  } else if (code === 'KeyP' || code === 'Escape') {
    if (concluded && code === 'Escape') game.openTitleMenu();
    else game.toggleUserPause();
  } else if (code === 'Enter') {
    if (game.campaign?.active && !game.player.isAlive) game.campaign.retryCheckpointOrCourse();
    else if (!game.player.isAlive || (!game.campaign?.active && livingTotal <= 1)) game.resetMatch();
    else if (game.userPaused) game.toggleUserPause();
    else if (game.practice.on) game.resetMatch();
  }
}

/**
 * Sync adaptive procedural score for Title Menu or live Combat frames.
 * @param {any} game
 * @param {number} dt
 * @param {boolean} isTitle
 */
export function syncMainMusicScore(game, dt, isTitle) {
  if (isTitle) {
    let era = 'skirmish';
    let arenaId = game.titleMenu.selectedArenaId || 'downtown_bayfront';
    let cNum = 1;
    if (game.titleMenu.selectedMode === 'campaign') {
      const prog = game.campaign.progress || {};
      cNum = prog.unlockedCourse || 1;
      const clearedAll = (prog.clearedCourses?.length || 0) >= 7;
      era = clearedAll ? 'dawn' : cNum <= 2 ? 'propaganda' : cNum <= 4 ? 'coldwar' : cNum <= 6 ? 'mutiny' : 'terminal';
      const CAMP_ARENAS = ['atoll_proving_ground', 'coastal_agro_port', 'subterranean_hatchery', 'dmz_strait_bridge', 'capital_processing_citadel', 'wasteland_ark_railyard', 'green_ark_blastgates'];
      arenaId = clearedAll ? 'eden_domes' : CAMP_ARENAS[cNum - 1] || 'atoll_proving_ground';
    }
    game.audio.updateScore(dt, {
      arenaId,
      era,
      intensity: 0.15,
      calm: true,
      collarSevered: era === 'mutiny' || era === 'dawn' || (game.titleMenu.selectedMode === 'campaign' && cNum >= 5),
    });
    return;
  }
  const baseEra = game.campaign.active
    ? game.campaign.courseNum <= 2
      ? 'propaganda'
      : game.campaign.courseNum <= 4
        ? 'coldwar'
        : game.campaign.courseNum <= 6
          ? 'mutiny'
          : 'terminal'
    : 'skirmish';
  const isFailed = game.campaign.active && game.campaign.phase === 'failed';
  const isOutroWait = game.campaign.active && game.campaign.phase === 'outro_wait';
  const era = isFailed ? 'vault_interior' : isOutroWait && game.campaign.courseNum === 7 ? 'mutiny' : isOutroWait && game.campaign.courseNum === 5 ? 'terminal' : baseEra;
  const combatAdd = game.rivals.some((/** @type {any} */ r) => r.isAlive)
    ? 0.35
    : game.minions?.pool?.some((/** @type {any} */ m) => m.isAlive && m.campaignTeam === 'enemy')
      ? 0.24
      : 0;
  const intensity = isFailed ? 0.12 : Math.min(1, ((game.player.boil || 0) / 100) * 0.65 + combatAdd);
  game.audio.updateScore(dt, {
    arenaId: isFailed ? 'vault_interior' : game.city.themeId,
    era,
    intensity,
    calm: isFailed || isOutroWait,
    bossPhase2: !isFailed && (Boolean(game.rivals.some((/** @type {any} */ r) => r.isAlive && r._campPhase2)) || Boolean(game.campaign.active && (game.campaign._c3AlphaPhase2 || (game.campaign.courseNum === 6 && game.rivals.filter((/** @type {any} */ r) => r.isAlive).length >= 2)))),
    beamClash: !isFailed && Boolean(game.resolver.beamClashActive),
    collarSevered: isFailed ? false : Boolean(game.campaign.active && game.campaign.collarSevered),
    bulkheadHold: !isFailed && Boolean(game.campaign.active && game.campaign.phase === 'bulkhead_hold'),
    cutInActive: isOutroWait || Boolean(game.campaign.active && game.campaign.cutIn?.ttl > 0),
    lowHp: Boolean(game.player.isAlive && game.player.hp <= game.player.spec.maxHp * 0.25),
  });
}
