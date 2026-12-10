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
import { angleDiff } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';
import { ARENA_SPECS } from '../world/arenas.js';
import { resolveSmartComboYaw, shouldTriggerBackstepStrike } from './tactics.js';

/**
 * Process all player combat commands for the current frame.
 * @param {any} game
 */
export function processPlayerCombatCommands(game) {
  const p = game.player;
  if (!p.isAlive || (!game.rivals.some((/** @type {any} */ rv) => rv.isAlive) && !game.campaign?.allowSoloCombat)) return;

  // Companion Minion Assist / Emergency Culinary Feast (`[T]` — or Herd Shield & Pack Sync-Pounce in Courses 5–7!)
  if (game.input.consume('assist')) {
    if (game.campaign?.active && game.campaign.collarSevered) {
      game.campaign.triggerHerdShieldRally();
    } else {
      game.minions.commandCompanion(p, game.rival, game.resolver, false);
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

  const aimYaw = game._getPlayerAimYaw(true);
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
        game.hud.showCallout('COUNTER-CLINCH!', 'Seized Staggered Rival!', '#ffd86b');
        return;
      }
    }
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
          if (game.campaign?.active && game.campaign.collarSevered) {
            game.campaign.triggerPackSyncPounce();
          } else {
            game.minions.commandCompanion(p, game.rival, null, false);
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

  // 8. #5 Kaiju Clinch Grapple ([F] prioritized whenever a rival is within grab pocket!), Weaponized Prop Grab/Hurl, OR Setpiece Trigger
  if (game.input.consume('clinch')) {
    game.input.consume('power_exec', true);
    const holdingProp = game.resolver.weapons.hasHeldWeapon(p);
    if (holdingProp && game.resolver.weapons.hurlHeldProp(game.resolver, p, aimYaw)) {
      return;
    }
    const rivalInGrab = game.rivals.some((/** @type {any} */ rv) => {
      if (!rv.isAlive) return false;
      const d = Math.hypot(rv.x - p.x, rv.z - p.z);
      if (d <= 14.0 * TITAN_SCALE) return true;
      return d <= 20.5 * TITAN_SCALE && Math.abs(angleDiff(aimYaw, Math.atan2(rv.x - p.x, rv.z - p.z))) <= 1.25;
    });
    if (rivalInGrab) {
      const hadMomentum = p.momentum >= 0.35;
      if (p.startMove('clinch_attempt', aimYaw)) {
        /** @type {any} */ (p)._momentumGrabBoost = hadMomentum ? 1.15 : 1.0;
        return;
      }
    }
    if (game.arenaEnv?.tryInteractSetpiece?.(p, game.activeRoster, game.minions.pool, game.resolver.clockTime)) {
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
    if (shouldTriggerBackstepStrike(p, wishX, wishZ, aimYaw) && p.startMove('backstep', aimYaw)) {
      return;
    }
    if (p.startMove('heavy', aimYaw)) return;
  }

  // 10. Light Physical 3-Hit Combo Starter ([LMB] / [J] — never hijacked by retreating backstep!)
  if (game.input.consume('light')) {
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
  if (!game.campaign?.active && livingNow.length <= 1 && !game.powerDirector.active && !game._endgameCuePlayed) {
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
    let rawYaw = p.yaw;
    let snappedRival = null;
    if (game.input.hasMouse) {
      const pick = game.pixel.screenToRivalOrGround(game.input.mouseNdcX, game.input.mouseNdcY, game.rivals, game._cursorWorld);
      snappedRival = pick.hitRival;
      if (pick.ok) {
        const dx = game._cursorWorld.x - p.x;
        const dz = game._cursorWorld.z - p.z;
        if (dx * dx + dz * dz > 1.0) {
          rawYaw = Math.atan2(dx, dz);
        }
      }
    } else {
      const { wishX, wishZ } = game._getPlayerWishXZ();
      if (Math.hypot(wishX, wishZ) > 0.15) {
        rawYaw = Math.atan2(wishX, wishZ);
      }
    }
    if (snappedRival) {
      game.rival = snappedRival;
      p._preferredTarget = snappedRival;
      return Math.atan2(snappedRival.x - p.x, snappedRival.z - p.z);
    }
    if (forAttack) {
      let bestErr = 0.46;
      let bestYaw = rawYaw;
      for (const rv of game.rivals) {
        if (!rv || !rv.isAlive) continue;
        const d = Math.hypot(rv.x - p.x, rv.z - p.z);
        if (d > 29.5) continue;
        const ry = Math.atan2(rv.x - p.x, rv.z - p.z);
        const err = Math.abs(angleDiff(rawYaw, ry));
        if (err < bestErr) {
          bestErr = err;
          bestYaw = ry;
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
