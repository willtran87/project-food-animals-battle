// @ts-check
/**
 * Colossal Kaiju Locomotion, Pivot-Plant Agility, Auto-Cruise, Dash Steering & Low-Block Vaulting (`src/combat/locomotion.js`).
 * Implements all core player/Titan movement feel upgrades:
 *  4 & 5. Automatic Travel Cruise (`autoCruiseTimer >= 0.42s` in a steady direction) + Zero-Stamina Out-of-Combat Travel Sprint.
 *  6. Decoupled Locomotion Facing vs. Combat Lock-On: monsters face their travel vector naturally when retreating (`> 58°` off target)
 *     or repositioning outside close footsies (`> 22 * TITAN_SCALE`), eliminating sluggish backward "moonwalking".
 *  7. Snappy Asymmetric Acceleration, Crisp Stop Friction (`18.5`), and High-Grip Pivot-Plant Reversals (`1.55x` grip instead of brake penalty!).
 *  8. Speed-Adaptive Spot-Pivot Turn Agility (`2.25x` fast pivot at low speed / reversal, tapering smoothly at top stampede speed).
 *  9. Smooth Mid-Dash Micro-Steering (`1.85 rad/s`), Seamless Walk/Sprint Carry-Over Cancel out of `heaveRecovering`, & Smart Neutral Back-Hop.
 * 12. Low-Block / Monorail Hurdle Vault (`heaveVaultHeight` parabolic hop over Tier-1 storefronts & elevated monorail spans during Surge Dash / Sprint!).
 * @typedef {import('./fighter.js').TitanFighter} TitanFighter
 */
import { TUNE } from '../core/tune.js';
import { angleDiff, clamp, damp, rotateToward, smooth, wrapAngle } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';
import { isCampBldDown } from '../world/campaign-setpieces-geo.js';

/**
 * Step responsive neutral & brace locomotion (`phase === 'idle' || phase === 'brace'`).
 * @param {TitanFighter} f
 * @param {number} dt
 * @param {number} wishX
 * @param {number} wishZ
 * @param {number | null} targetYaw
 * @param {boolean} charge
 * @param {number} spdMul
 * @param {number} frostMul
 */
export function stepNeutralLocomotion(f, dt, wishX, wishZ, targetYaw, charge, spdMul, frostMul) {
  const fa = /** @type {any} */ (f);
  const isBrace = f.phase === 'brace';
  const wishMag = clamp(Math.hypot(wishX, wishZ), 0, 1);
  const wishYaw = wishMag > 0.1 ? Math.atan2(wishX, wishZ) : f.yaw;
  const curSpd = Math.hypot(f.vx, f.vz);
  const dotDir = curSpd > 0.25 && wishMag > 0.12 ? (f.vx * wishX + f.vz * wishZ) / (curSpd * wishMag) : 1;

  const rivalDist = f._hasRivalTarget ? Math.hypot(f.rivalX - f.x, f.rivalZ - f.z) : 999;
  const inCombatRange = rivalDist <= 25.0 * TITAN_SCALE;

  // #5 Automatic Travel Cruise ONLY outside close combat (`> 27.5 * TITAN_SCALE`): inside engagement footsies,
  // WASD micro-spacing never involuntarily breaks into a sprint unless the player deliberately holds `[C]` Sprint!
  if (!isBrace && !inCombatRange && wishMag > 0.55 && dotDir > 0.55) {
    fa.autoCruiseTimer = Math.min(1.5, (fa.autoCruiseTimer || 0) + dt);
  } else {
    fa.autoCruiseTimer = 0;
  }
  const autoCruising = !inCombatRange && (fa.autoCruiseTimer || 0) >= 0.42;

  const isCharging = !isBrace && wishMag > 0.2 && (charge || autoCruising) && (f.stamina > 5 || !inCombatRange);
  if (isCharging) {
    // #5 Out-of-combat travel sprinting costs ZERO stamina so players never arrive at a fight exhausted!
    if (charge && inCombatRange) {
      f.stamina = Math.max(0, f.stamina - 7.5 * dt);
    }
    f.momentum = clamp(f.momentum + dt * (charge ? 1.32 : 0.95), 0, 1);
  } else {
    f.momentum = Math.max(0, f.momentum - dt * 2.1);
  }

  // Preserve Lily-Pad & C4 Gale Dash spring arcs while keeping neutral walk, auto-cruise & sprint grounded (`f.y = 0`)
  fa.sprintVaultTimer = 0;
  if ((fa.padLaunchTimer || 0) <= 0 && !(fa._c4GaleDashT > 0)) f.y = 0;

  // #6 Decouple Locomotion Facing from Combat Lock-On with Smooth Hysteresis (`enter <= 49°`, `exit >= 73°`):
  // Prevents binary strafe/turn jitter when walking diagonally near the strafe cone boundary!
  let desiredYaw = f.yaw;
  let isStrafing = false;
  if (isBrace && targetYaw !== null) {
    desiredYaw = targetYaw;
    isStrafing = true;
    fa._strafeLatched = true;
  } else if (isCharging && wishMag > 0.15) {
    desiredYaw = wishYaw;
    fa._strafeLatched = false;
  } else if (wishMag > 0.15) {
    const offTarget = targetYaw !== null ? Math.abs(angleDiff(wishYaw, targetYaw)) : 9;
    const strafeLim = fa._strafeLatched ? 1.28 : 0.86;
    if (targetYaw !== null && rivalDist <= 19.5 * TITAN_SCALE && offTarget <= strafeLim) {
      desiredYaw = targetYaw;
      isStrafing = true;
      fa._strafeLatched = true;
    } else {
      desiredYaw = wishYaw;
      fa._strafeLatched = false;
    }
  } else if (targetYaw !== null) {
    desiredYaw = targetYaw;
  }

  // #8 Grounded Godzilla Pivot & Smooth Damped Turn Rate:
  // Weighty, planted spot-pivots when standing idle with mouse-gaze (`wishMag <= 0.15`), and responsive continuous
  // WASD directional turning with zero step-cliff jerk or single-frame yaw pops!
  const speedRatio = clamp(curSpd / Math.max(1, f.spec.chargeSpeed), 0, 1.15);
  const signedDiff = angleDiff(f.yaw, desiredYaw);
  const headingErr = Math.abs(signedDiff);
  const smoothErr = smooth(clamp((headingErr - 0.3) / 1.35, 0, 1));
  let pivotAgility;
  if (wishMag <= 0.15) {
    pivotAgility = 1.36 + smoothErr * 0.28;
  } else {
    const revBoost = 1 + smooth(clamp((0.25 - dotDir) / 0.85, 0, 1)) * 0.24;
    pivotAgility = (2.65 - speedRatio * 1.12) * (1 + smoothErr * 0.64) * revBoost;
  }
  const maxTurnRate = (isCharging ? f.spec.chargeTurnSpeed * 1.18 : f.spec.turnSpeed) * pivotAgility * TUNE.turnInertia * frostMul;
  const wantTurnVel = clamp(signedDiff * 12.5, -maxTurnRate, maxTurnRate);
  fa._turnVel = damp(fa._turnVel || 0, wantTurnVel, 24, dt);
  const stepYaw = fa._turnVel * dt;
  if (Math.abs(stepYaw) >= headingErr) {
    f.yaw = desiredYaw;
    fa._turnVel = 0;
  } else {
    f.yaw = wrapAngle(f.yaw + stepYaw);
  }

  // #7 Keep visual/audio asphalt skid on high-speed stop/reversal WITHOUT penalizing acceleration — apply 1.55x Pivot-Plant Grip!
  const isReversing = wishMag > 0.18 && curSpd > 6.5 && dotDir < -0.15;
  if (!isBrace && curSpd > 17.5 && (wishMag < 0.18 || isReversing) && f.brakeSkidCd <= 0) {
    f.brakeSkidTimer = 0.24;
    f.brakeSkidCd = 0.48;
    f._justBraked = true;
  }

  const momentumBoost = 1 + f.momentum * 0.16;
  const strafeMul = isStrafing && !isBrace ? 0.94 : 1.0;
  // Smooth distance-blended engagement stride (`0.94x` agile pocket footwork inside 18*S -> `1.04x` open approach at 28*S, zero speed cliff!)
  const distRamp = clamp((rivalDist - 18.0 * TITAN_SCALE) / (10.0 * TITAN_SCALE), 0, 1);
  const footsiesMul = !isCharging ? 0.94 + distRamp * 0.10 : 1.0;
  if ((fa.buildingCrunchDragTimer || 0) > 0) {
    fa.buildingCrunchDragTimer = Math.max(0, fa.buildingCrunchDragTimer - dt);
  }
  const crunchMul = (fa.buildingCrunchDragTimer || 0) > 0 ? (fa.buildingCrunchDragMul || 0.9) : 1.0;
  const cruiseSpd = charge ? f.spec.chargeSpeed * (inCombatRange ? 0.92 : 1.0) : f.spec.walkSpeed * 1.32;
  const maxSpd = (isBrace ? f.spec.walkSpeed * 0.44 : isCharging ? cruiseSpd * momentumBoost : f.spec.walkSpeed * strafeMul * footsiesMul) * spdMul * crunchMul;

  // Asymmetric responsive damping: crisp stop friction (`18.5`) when releasing WASD, `19.5` claw-dig reversal grip, `14.5` launch accel!
  const accelRate = (wishMag < 0.12 ? 18.5 : isReversing ? 19.5 : 14.5) * TUNE.moveAccel;
  f.vx = damp(f.vx, wishX * maxSpd, accelRate, dt);
  f.vz = damp(f.vz, wishZ * maxSpd, accelRate, dt);
}

/**
 * #9 + #12 Step Surge Dash (`phase === 'heave'`) with smooth mid-dash micro-steering, parabolic Low-Block Vaulting,
 * and seamless Walk/Sprint Carry-Over Cancel out of `heaveRecovering` so dashing never causes a dead-stop pause!
 * @param {TitanFighter} f
 * @param {number} dt
 * @param {number} wishX
 * @param {number} wishZ
 * @param {boolean} charge
 * @param {number} spdMul
 */
export function stepSurgeDashLocomotion(f, dt, wishX, wishZ, charge, spdMul) {
  const fa = /** @type {any} */ (f);
  f.phaseTime += dt;
  const wishMag = Math.hypot(wishX, wishZ);
  const isSidestep = Boolean(fa._isSidestep);

  if (!f.heaveRecovering) {
    // Mid-dash micro-steering (`1.95 rad/s`) lets players bend dashes smoothly around building corners & rivals!
    if (wishMag > 0.2) {
      const curDashYaw = Math.atan2(f.heaveDirX, f.heaveDirZ);
      const steeredYaw = rotateToward(curDashYaw, Math.atan2(wishX, wishZ), (isSidestep ? 2.4 : 1.95) * dt);
      f.heaveDirX = Math.sin(steeredYaw);
      f.heaveDirZ = Math.cos(steeredYaw);
    }
    if (!isSidestep && !fa._isBackHop) {
      f.yaw = rotateToward(f.yaw, Math.atan2(f.heaveDirX, f.heaveDirZ), 8.6 * dt);
    }
    if (isSidestep && f._hasRivalTarget) {
      // Keep eyes & weapon turned toward the rival while slipping onto their flank!
      const toRivalYaw = Math.atan2(f.rivalX - f.x, f.rivalZ - f.z);
      f.yaw = rotateToward(f.yaw, toRivalYaw, 6.4 * dt);
    }

    const prog = clamp(f.phaseTime / Math.max(0.05, f.phaseDur), 0, 1);
    const vaultH = fa.heaveVaultHeight || 0;
    f.y = vaultH > 0 ? Math.sin(prog * Math.PI) * vaultH : 0;

    // Tactical Sidestep covers a controlled ~7.2u pocket arc instead of overshooting 16u past the attacker's flank!
    const baseBurst = isSidestep ? f.spec.heaveSpeed * 0.72 : f.spec.heaveSpeed;
    const burst = baseBurst * spdMul * (1 - prog * (isSidestep ? 0.46 : 0.34));
    f.vx = f.heaveDirX * burst;
    f.vz = f.heaveDirZ * burst;

    if (f.phaseTime >= f.phaseDur) {
      f.y = 0;
      if (vaultH >= 2.2) fa._vaultLanded = vaultH;
      fa.heaveVaultHeight = 0;
      // Seamless carry-over: if player is holding WASD at the end of a dash, flow straight into stride/sprint at speed!
      if (wishMag > 0.25) {
        f.phase = 'idle';
        f.heaveRecovering = false;
        fa._isSidestep = false;
        const carrySpd = (charge ? f.spec.chargeSpeed * 0.88 : f.spec.walkSpeed * (isSidestep ? 0.85 : 1.18)) * spdMul;
        f.vx = f.heaveDirX * carrySpd;
        f.vz = f.heaveDirZ * carrySpd;
        if (charge && !isSidestep) f.momentum = Math.max(f.momentum, 0.52);
        return;
      }
      f.heaveRecovering = true;
      f.phaseTime = 0;
      f.phaseDur = (isSidestep ? 0.16 : f.spec.heaveRecovery) * TUNE.recoveryMul;
    }
  } else {
    f.y = 0;
    // Frame-1 Walk/Sprint Carry-Over Cancel out of post-dash recovery whenever WASD is pressed!
    if (wishMag > 0.18) {
      f.phase = 'idle';
      f.heaveRecovering = false;
      fa._isSidestep = false;
      return;
    }
    f.vx = damp(f.vx, 0, 18, dt);
    f.vz = damp(f.vz, 0, 18, dt);
    if (f.phaseTime >= f.phaseDur) {
      f.phase = 'idle';
      f.heaveRecovering = false;
      fa._isSidestep = false;
    }
  }
}

/** Step active Eden Lily-Pad ballistic bounce arcs regardless of grounded recovery/topple/stun phase.
 * @param {TitanFighter} f @param {number} dt */
export function stepPadLaunchArc(f, dt) {
  const fa = /** @type {any} */ (f);
  if ((fa.padLaunchTimer || 0) <= 0) return;
  if (f.phase === 'active' && f.currentMove?.leapHeight) return;
  fa.padLaunchTimer = Math.max(0, fa.padLaunchTimer - dt);
  const dur = Math.max(0.1, fa.padLaunchDur || 0.52);
  const frac = clamp(1 - fa.padLaunchTimer / dur, 0, 1);
  f.y = Math.sin(frac * Math.PI) * (fa.padLaunchH || 5.8);
  if (fa.padLaunchTimer <= 0 && (fa.padLaunchH || 0) >= 2.2) {
    f.y = 0;
    fa._vaultLanded = fa.padLaunchH;
    fa.padLaunchH = 0;
  }
}

/**
 * #9 Resolve smart neutral Surge Dash direction when `[Space]` is pressed with no `WASD` direction held:
 *  - Point-blank (`<= 14.2 * TITAN_SCALE`): crisp Combat Back-Hop away from the rival to create breathing room!
 *  - Mid/far range: forward Surge Dash along current facing/aim direction.
 * Also checks if a low Tier-1 storefront, elevated monorail span, C5 Broiler Beam, Eden moat, or whipping crane cable lies directly ahead to trigger a Hurdle Vault!
 * @param {TitanFighter} f
 * @param {number} worldDirX
 * @param {number} worldDirZ
 * @param {any} [city=null]
 */
export function prepareSmartSurgeDash(f, worldDirX, worldDirZ, city = null, isSidestep = false) {
  let dx = worldDirX;
  let dz = worldDirZ;
  const len = Math.hypot(dx, dz);
  let isBackHop = false;

  if (len < 0.12) {
    const rivalDist = f._hasRivalTarget ? Math.hypot(f.rivalX - f.x, f.rivalZ - f.z) : 999;
    if (rivalDist <= (isSidestep ? 18.0 : 13.8) * TITAN_SCALE) {
      // Crisp Combat Back-Hop away from point-blank threat while keeping eyes on rival!
      const awayX = f.x - f.rivalX;
      const awayZ = f.z - f.rivalZ;
      const aLen = Math.hypot(awayX, awayZ) || 1;
      dx = awayX / aLen;
      dz = awayZ / aLen;
      isBackHop = true;
    } else {
      dx = Math.sin(f.yaw);
      dz = Math.cos(f.yaw);
    }
  } else {
    dx /= len;
    dz /= len;
  }

  /** @type {any} */ (f)._isBackHop = isBackHop;
  /** @type {any} */ (f)._turnVel = 0;
  if (!isBackHop && !isSidestep) {
    f.yaw = rotateToward(f.yaw, Math.atan2(dx, dz), 0.42);
  }

  // Explicit [Space] Surge Dash vaults over elevated monorail spans, C5 Broiler Beam, Eden moat, or Harbor whipping crane; buildings NEVER cause vertical hops!
  let vaultHeight = 0;
  const checkCity = city || /** @type {any} */ (f)._cityRef;
  if (checkCity?.buildings) {
    const probeX = f.x + dx * (10.5 * TITAN_SCALE);
    const probeZ = f.z + dz * (10.5 * TITAN_SCALE);
    for (const bld of checkCity.buildings) {
      if (bld.destroyed) continue;
      const isMonorailSpan = bld.kind === 'monorail_span' || bld.kind === 'monorail_long' || bld.kind === 'skyrail_span';
      if (!isMonorailSpan) continue;
      if (Math.abs(probeX - bld.x) <= bld.w * 0.5 + 4.5 && Math.abs(probeZ - bld.z) <= bld.d * 0.5 + 4.5) {
        vaultHeight = 7.4 * TITAN_SCALE;
        break;
      }
    }
    const env = checkCity.arenaEnv;
    const sp = env?.setpieces;
    if (!vaultHeight && checkCity.arenaId === 'capital_processing_citadel' && sp?.campSet) {
      const cs = sp.campSet;
      const pylons = checkCity.buildings.some((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
      if (pylons || cs.broilerSurgeTimer > 0) {
        const bx = Math.cos(cs.gantryAngle || 0);
        const bz = -Math.sin(cs.gantryAngle || 0);
        const px = (f.x + probeX) * 0.5;
        const pz = (f.z + probeZ) * 0.5;
        if (Math.abs(px * bx + pz * bz) < 33 && Math.abs(-px * bz + pz * bx) < 8.5) {
          vaultHeight = 6.2 * TITAN_SCALE;
          f.stamina = Math.min(f.spec.maxStamina, f.stamina + 8);
          env.fx?.ring?.(f.x, f.z, 1.4, 8.0, 0xffd258, 0.36);
        }
      }
    } else if (
      !vaultHeight &&
      (checkCity.arenaId === 'eden_domes' || checkCity.arenaId === 'lantern_market' || checkCity.arenaId === 'subterranean_hatchery') &&
      env?.isWaterAt?.(probeX, probeZ)
    ) {
      vaultHeight = (checkCity.arenaId === 'eden_domes' ? 5.4 : 5.0) * TITAN_SCALE;
    } else if (!vaultHeight && checkCity.arenaId === 'wasteland_ark_railyard' && sp?.campSet?.trainActive) {
      const cs = sp.campSet;
      if (Math.abs(probeX) < 6.8 && probeZ >= cs.trainZ - 8.0 && probeZ <= cs.trainZ + 29.0) {
        vaultHeight = 7.2 * TITAN_SCALE;
      }
    } else if (!vaultHeight && checkCity.arenaId === 'harbor_pier' && sp && !sp.craneCollapsed && Math.abs(sp.jibSpinVel || 0) > 1.2) {
      const bx = Math.sin(sp.jibYaw) * 14.8;
      const bz = Math.cos(sp.jibYaw) * 14.8;
      if (Math.hypot(probeX - bx, probeZ - bz) < 12.0) vaultHeight = 5.8 * TITAN_SCALE;
    }
  }
  /** @type {any} */ (f).heaveVaultHeight = vaultHeight;

  return { dx, dz };
}

/**
 * Step deliberate 4-phase action kinematics (`tell -> commit -> active -> recovery`), including
 * tapered `tell` tracking, hard `520ms` 0%-tracking Commit Lock, zero magnetic `gapBoost` homing,
 * and `1.42x` asymmetric whiffed recovery lag.
 * @param {TitanFighter} f
 * @param {number} dt
 * @param {number | null} targetYaw
 * @param {number} frostMul
 */
export function stepActionPhaseKinematics(f, dt, targetYaw, frostMul, wishMag = 0) {
  f.phaseTime += dt;
  const mv = f.currentMove;

  if (f.phase === 'tell') {
    f.y = 0;
    f.momentum = Math.max(0, f.momentum - dt * 1.5);
    const tellProg = clamp(f.phaseTime / Math.max(0.05, f.phaseDur), 0, 1);
    const aimYaw = targetYaw ?? /** @type {any} */ (f)._moveAimYaw ?? null;
    if (aimYaw !== null) {
      const turnK = 4.35 - tellProg * 1.55;
      f.yaw = rotateToward(f.yaw, aimYaw, f.spec.turnSpeed * turnK * frostMul * dt);
    }
    if (mv && mv.id === 'charge_smash' && mv.runUpSpeed && mv.runUpSpeed > 0) {
      const runSpd = mv.runUpSpeed * 0.7 * (TUNE.moveSpeedMul || 1.0);
      f.vx = damp(f.vx, Math.sin(f.yaw) * runSpd, 10, dt);
      f.vz = damp(f.vz, Math.cos(f.yaw) * runSpd, 10, dt);
    } else {
      // Planted Godzilla anchor stance during windup — zero backward `coilBack` drift out of melee/grapple reach!
      f.vx = damp(f.vx, 0, 14, dt);
      f.vz = damp(f.vz, 0, 14, dt);
    }
    if (f.phaseTime >= f.phaseDur && mv) {
      f.phase = 'commit';
      f.phaseTime = 0;
      f.phaseDur = mv.commit * TUNE.windupMul;
    }
  } else if (f.phase === 'commit') {
    const cProg = clamp(f.phaseTime / Math.max(0.05, f.phaseDur), 0, 1);
    const isTortShellJet = f.spec.id === 'sandwich_tortoise' && mv?.kind === 'apex_starter';
    f.y = isTortShellJet ? cProg * cProg * (2.35 * TITAN_SCALE) : 0;
    const remCommit = f.phaseDur - f.phaseTime;
    if (targetYaw !== null && remCommit > 0.36) {
      f.yaw = rotateToward(f.yaw, targetYaw, f.spec.turnSpeed * 0.26 * dt);
    }
    if (mv && mv.id === 'charge_smash' && mv.runUpSpeed && mv.runUpSpeed > 0) {
      const runSpd = mv.runUpSpeed * (0.62 + 0.35 * cProg) * (TUNE.moveSpeedMul || 1.0);
      f.vx = Math.sin(f.yaw) * runSpd;
      f.vz = Math.cos(f.yaw) * runSpd;
    } else if (mv && mv.kind === 'apex_starter' && cProg >= 0.5 && !mv.leapHeight) {
      let stopMul = 1;
      if (f._hasRivalTarget && Math.hypot(f.rivalX - f.x, f.rivalZ - f.z) <= 8.95 * TITAN_SCALE) stopMul = 0.12;
      const stalk = mv.lungeSpeed * ((cProg - 0.5) / 0.5) * 0.45 * stopMul * (TUNE.moveSpeedMul || 1.0);
      f.vx = Math.sin(f.yaw) * stalk;
      f.vz = Math.cos(f.yaw) * stalk;
    } else if (mv && mv.lungeSpeed > 0 && cProg >= 0.84 && !mv.leapHeight) {
      const releaseK = (cProg - 0.84) / 0.16;
      const pre = mv.lungeSpeed * TITAN_SCALE * releaseK * 0.55 * (TUNE.moveSpeedMul || 1.0);
      f.vx = Math.sin(f.yaw) * pre;
      f.vz = Math.cos(f.yaw) * pre;
    } else {
      f.vx = damp(f.vx, 0, 16, dt);
      f.vz = damp(f.vz, 0, 16, dt);
    }
    if (f.phaseTime >= f.phaseDur && mv) {
      f.phase = 'active';
      f.phaseTime = 0;
      f.phaseDur = mv.active;
    }
  } else if (f.phase === 'active') {
    if (mv) {
      const aProg = clamp(f.phaseTime / Math.max(0.05, f.phaseDur), 0, 1);
      if (mv.kind === 'breath' && targetYaw !== null) {
        f.yaw = rotateToward(f.yaw, targetYaw, 0.72 * frostMul * dt);
      } else if (f.spec.id === 'sandwich_tortoise' && mv.id === 'heavy') {
        const spinRate = f.moveHitConfirmed ? 1.6 * (1 - aProg) : -4.65 * (1 - aProg * 0.45);
        f.yaw = wrapAngle(f.yaw + spinRate * dt);
      }
      if (mv.leapHeight && mv.leapHeight > 0) {
        f.y = Math.sin(aProg * Math.PI) * mv.leapHeight;
        const airSpd = mv.lungeSpeed * (TUNE.moveSpeedMul || 1.0) * (aProg < 0.88 ? 1.0 : 0.25);
        f.vx = Math.sin(f.yaw) * airSpd;
        f.vz = Math.cos(f.yaw) * airSpd;
      } else {
        const isTortShellJet = f.spec.id === 'sandwich_tortoise' && mv.kind === 'apex_starter';
        f.y = isTortShellJet ? (2.35 + Math.sin(aProg * Math.PI) * 1.15) * TITAN_SCALE : 0;
        let stopMul = 1;
        if (f._hasRivalTarget && mv.kind !== 'breath') {
          const rDist = Math.hypot(f.rivalX - f.x, f.rivalZ - f.z);
          const isTail = f.spec.id === 'sandwich_tortoise' && mv.id === 'heavy';
          const wantStop = (mv.kind === 'clinch_attempt' ? 8.85 : isTail ? 10.6 : 8.95) * TITAN_SCALE;
          if (rDist <= wantStop) stopMul = 0.1;
        }
        const scaleMul =
          mv.kind === 'apex_starter' || mv.id === 'charge_smash'
            ? 1.08
            : mv.kind === 'clinch_attempt' || mv.id === 'riposte' || mv.id === 'dash_attack' || mv.id === 'backstep'
              ? 1.32
              : TITAN_SCALE * 1.68;
        const grabMul = mv.kind === 'clinch_attempt' ? (/** @type {any} */ (f)._momentumGrabBoost || 1) : 1;
        const decel = mv.kind === 'clinch_attempt' || mv.kind === 'apex_starter' ? 0.28 : 0.36;
        const lunge = mv.lungeSpeed * scaleMul * grabMul * (1 - aProg * decel) * stopMul * (TUNE.moveSpeedMul || 1.0);
        f.vx = Math.sin(f.yaw) * lunge;
        f.vz = Math.cos(f.yaw) * lunge;
      }
    }
    if (f.phaseTime >= f.phaseDur) {
      f.y = 0;
      /** @type {any} */ (f)._momentumGrabBoost = 1;
      const whiffMul = !f.moveHitConfirmed && mv && mv.kind !== 'breath' && mv.id !== 'wakeup_roar' ? 1.42 : 1.0;
      f.phase = 'recovery';
      f.phaseTime = 0;
      f.phaseDur = (mv ? mv.recovery : 0.7) * TUNE.recoveryMul * whiffMul;
    }
  } else if (f.phase === 'recovery') {
    const rProg = clamp(f.phaseTime / Math.max(0.05, f.phaseDur), 0, 1);
    const isTortShellJet = f.spec.id === 'sandwich_tortoise' && mv?.kind === 'apex_starter';
    f.y = isTortShellJet && rProg < 0.28 ? (1 - rProg / 0.28) * (1.8 * TITAN_SCALE) : 0;
    if (f.spec.id === 'sandwich_tortoise' && mv?.id === 'heavy' && targetYaw !== null) {
      f.yaw = rotateToward(f.yaw, targetYaw, f.spec.turnSpeed * 1.45 * dt);
    }
    f.vx = damp(f.vx, 0, 13.5, dt);
    f.vz = damp(f.vz, 0, 13.5, dt);
    const walkCancelGate = f.moveHitConfirmed ? 0.56 : 0.76;
    if (f.recoilTimer <= 0 && wishMag > 0.24 && f.phaseTime >= f.phaseDur * walkCancelGate) {
      f.phase = 'idle';
      f.currentMove = null;
      return;
    }
    if (f.phaseTime >= f.phaseDur) {
      f.phase = 'idle';
      f.currentMove = null;
    }
  }
}
