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
import { angleDiff, clamp, damp, rotateToward } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';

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

  // #5 Automatic Travel Cruise: holding a steady travel vector (`dotDir > 0.65`) for 0.42s smoothly engages Travel Cruise!
  if (!isBrace && wishMag > 0.55 && dotDir > 0.55) {
    fa.autoCruiseTimer = Math.min(1.5, (fa.autoCruiseTimer || 0) + dt);
  } else {
    fa.autoCruiseTimer = 0;
  }
  const autoCruising = (fa.autoCruiseTimer || 0) >= 0.42;

  const rivalDist = f._hasRivalTarget ? Math.hypot(f.rivalX - f.x, f.rivalZ - f.z) : 999;
  const inCombatRange = rivalDist <= 27.5 * TITAN_SCALE;

  const isCharging = !isBrace && wishMag > 0.2 && (charge || autoCruising) && (f.stamina > 5 || !inCombatRange);
  if (isCharging) {
    // #5 Out-of-combat travel sprinting costs ZERO stamina so players never arrive at a fight exhausted!
    if (charge && inCombatRange) {
      f.stamina = Math.max(0, f.stamina - 6.5 * dt);
    }
    f.momentum = clamp(f.momentum + dt * (charge ? 1.42 : 0.95), 0, 1);
  } else {
    f.momentum = Math.max(0, f.momentum - dt * 2.1);
  }

  // #12 Low-Obstacle Sprint Vault decay (`sprintVaultTimer` triggered when sprinting into a Tier-1 block or monorail!)
  if ((fa.sprintVaultTimer || 0) > 0) {
    fa.sprintVaultTimer = Math.max(0, fa.sprintVaultTimer - dt);
    const vp = 1 - fa.sprintVaultTimer / 0.44;
    f.y = Math.sin(clamp(vp, 0, 1) * Math.PI) * (6.6 * TITAN_SCALE);
  } else {
    f.y = 0;
  }

  // #6 Decouple Locomotion Facing from Combat Lock-On:
  // Only hold strafing lock-on facing when inside close footsies (`<= 19.5 * TITAN_SCALE`) AND moving within 58° of target (or while bracing/standing still).
  // When disengaging, flanking wide, or sprinting, turn the monster's body naturally into its `WASD` travel direction!
  let desiredYaw = f.yaw;
  let isStrafing = false;
  if (isBrace && targetYaw !== null) {
    desiredYaw = targetYaw;
    isStrafing = true;
  } else if (isCharging && wishMag > 0.15) {
    desiredYaw = wishYaw;
  } else if (wishMag > 0.15) {
    if (targetYaw !== null && rivalDist <= 19.5 * TITAN_SCALE && Math.abs(angleDiff(wishYaw, targetYaw)) <= 1.02) {
      desiredYaw = targetYaw;
      isStrafing = true;
    } else {
      desiredYaw = wishYaw;
    }
  } else if (targetYaw !== null) {
    desiredYaw = targetYaw;
  }

  // #8 Speed-Adaptive Spot-Pivot Agility: fast 2.85x spot-pivot turn rate when pivoting from rest or facing >90° off wishYaw,
  // tapering smoothly into weighty Kaiju banking inertia at top stampede speed!
  const speedRatio = clamp(curSpd / Math.max(1, f.spec.chargeSpeed), 0, 1.15);
  const headingErr = Math.abs(angleDiff(f.yaw, desiredYaw));
  const reversalBoost = (wishMag > 0.2 && dotDir < 0.15) || headingErr > 1.35 ? 1.55 : 1.0;
  const pivotAgility = (2.85 - speedRatio * 1.45) * reversalBoost;
  const baseTurn = (isCharging ? f.spec.chargeTurnSpeed * 1.25 : f.spec.turnSpeed) * pivotAgility * TUNE.turnInertia * frostMul;
  f.yaw = rotateToward(f.yaw, desiredYaw, baseTurn * dt);

  // #7 Keep visual/audio asphalt skid on high-speed stop/reversal WITHOUT penalizing acceleration — apply 1.55x Pivot-Plant Grip!
  const isReversing = wishMag > 0.18 && curSpd > 6.5 && dotDir < -0.15;
  if (!isBrace && curSpd > 17.5 && (wishMag < 0.18 || isReversing) && f.brakeSkidCd <= 0) {
    f.brakeSkidTimer = 0.24;
    f.brakeSkidCd = 0.48;
    f._justBraked = true;
  }

  const momentumBoost = 1 + f.momentum * 0.18;
  const strafeMul = isStrafing && !isBrace ? 0.92 : 1.0;
  const cruiseSpd = charge ? f.spec.chargeSpeed : f.spec.walkSpeed * 1.32;
  const maxSpd = (isBrace ? f.spec.walkSpeed * 0.44 : isCharging ? cruiseSpd * momentumBoost : f.spec.walkSpeed * strafeMul) * spdMul;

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

  if (!f.heaveRecovering) {
    // Mid-dash micro-steering (`1.95 rad/s`) lets players bend dashes smoothly around building corners & rivals!
    if (wishMag > 0.2) {
      const curDashYaw = Math.atan2(f.heaveDirX, f.heaveDirZ);
      const steeredYaw = rotateToward(curDashYaw, Math.atan2(wishX, wishZ), 1.95 * dt);
      f.heaveDirX = Math.sin(steeredYaw);
      f.heaveDirZ = Math.cos(steeredYaw);
      f.yaw = rotateToward(f.yaw, steeredYaw, 4.2 * dt);
    }

    const prog = clamp(f.phaseTime / Math.max(0.05, f.phaseDur), 0, 1);
    const vaultH = fa.heaveVaultHeight || 0;
    f.y = vaultH > 0 ? Math.sin(prog * Math.PI) * vaultH : 0;

    const burst = f.spec.heaveSpeed * spdMul * (1 - prog * 0.34);
    f.vx = f.heaveDirX * burst;
    f.vz = f.heaveDirZ * burst;

    if (f.phaseTime >= f.phaseDur) {
      f.y = 0;
      fa.heaveVaultHeight = 0;
      // Seamless carry-over: if player is holding WASD at the end of a dash, flow straight into stride/sprint at speed!
      if (wishMag > 0.25) {
        f.phase = 'idle';
        f.heaveRecovering = false;
        const carrySpd = (charge ? f.spec.chargeSpeed : f.spec.walkSpeed * 1.18) * spdMul;
        f.vx = f.heaveDirX * carrySpd;
        f.vz = f.heaveDirZ * carrySpd;
        if (charge) f.momentum = Math.max(f.momentum, 0.52);
        return;
      }
      f.heaveRecovering = true;
      f.phaseTime = 0;
      f.phaseDur = f.spec.heaveRecovery * TUNE.recoveryMul;
    }
  } else {
    f.y = 0;
    // Early Walk/Sprint Carry-Over Cancel out of post-dash recovery whenever WASD is pressed!
    if (wishMag > 0.22 && f.phaseTime >= f.phaseDur * 0.28) {
      f.phase = 'idle';
      f.heaveRecovering = false;
      return;
    }
    f.vx = damp(f.vx, 0, 16, dt);
    f.vz = damp(f.vz, 0, 16, dt);
    if (f.phaseTime >= f.phaseDur) {
      f.phase = 'idle';
      f.heaveRecovering = false;
    }
  }
}

/**
 * #9 Resolve smart neutral Surge Dash direction when `[Space]` is pressed with no `WASD` direction held:
 *  - Point-blank (`<= 14.2 * TITAN_SCALE`): crisp Combat Back-Hop away from the rival to create breathing room!
 *  - Mid/far range: forward Surge Dash along current facing/aim direction.
 * Also checks if a low Tier-1 storefront or elevated monorail span lies directly ahead (`#12`) to trigger a Hurdle Vault!
 * @param {TitanFighter} f
 * @param {number} worldDirX
 * @param {number} worldDirZ
 * @param {any} [city=null]
 */
export function prepareSmartSurgeDash(f, worldDirX, worldDirZ, city = null) {
  let dx = worldDirX;
  let dz = worldDirZ;
  const len = Math.hypot(dx, dz);
  let isBackHop = false;

  if (len < 0.12) {
    const rivalDist = f._hasRivalTarget ? Math.hypot(f.rivalX - f.x, f.rivalZ - f.z) : 999;
    if (rivalDist <= 13.8 * TITAN_SCALE) {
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

  if (!isBackHop) {
    f.yaw = rotateToward(f.yaw, Math.atan2(dx, dz), 2.2);
  }

  // #12 Check for low obstacle (Tier-1 storefront or monorail viaduct) within 16u along dash path -> Vault cleanly over it!
  let vaultHeight = 0;
  const checkCity = city || /** @type {any} */ (f)._cityRef;
  if (checkCity?.buildings) {
    const probeX = f.x + dx * (10.5 * TITAN_SCALE);
    const probeZ = f.z + dz * (10.5 * TITAN_SCALE);
    for (const bld of checkCity.buildings) {
      if (bld.destroyed) continue;
      const isLowBlock = bld.tier === 1 || bld.kind === 'monorail_span' || bld.kind === 'monorail_long' || bld.h <= 9.5;
      if (!isLowBlock) continue;
      if (Math.abs(probeX - bld.x) <= bld.w * 0.5 + 4.5 && Math.abs(probeZ - bld.z) <= bld.d * 0.5 + 4.5) {
        vaultHeight = 7.4 * TITAN_SCALE;
        break;
      }
    }
  }
  /** @type {any} */ (f).heaveVaultHeight = vaultHeight;

  return { dx, dz };
}
