// @ts-check
/**
 * Flesh-on-Shell 3D Body Contact & Momentum Body-Check Physics (`src/combat/contact.js`).
 * @typedef {import('./fighter.js').TitanFighter} TitanFighter
 * @typedef {import('./grapple.js').GrappleController} GrappleController
 */
import * as THREE from 'three';
import { TUNE } from '../core/tune.js';
import { angleDiff, clamp, damp, lerp, smooth, wrapAngle } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';
import { enforce3DCityClearance } from '../titans/volumes.js';
import { getMoveHitEnvelope } from './tactics.js';
import { emitGrappleDemolitionFx } from '../world/ruin-fx.js';
export { startBreathBlastFinisher, stepBreathBlastFinisher } from './projectiles.js';

const _handPos = new THREE.Vector3();
const _defPos = new THREE.Vector3();

/**
 * Sample the exact 3D world contact interface between attacker's striking weapon/claw/tail and defender's hull!
 * @param {TitanFighter} attacker
 * @param {TitanFighter} defender
 * @param {KB.MoveSpec} mv
 * @param {number} nx @param {number} nz
 * @param {THREE.Vector3} out
 */
export function sample3DStrikeImpactPoint(attacker, defender, mv, nx, nz, out) {
  const aAnch = attacker.rig?.anchors;
  const dAnch = defender.rig?.anchors;
  if (aAnch && dAnch && attacker.rig?.root && defender.rig?.root) {
    attacker.rig.root.updateMatrixWorld(false);
    defender.rig.root.updateMatrixWorld(false);
    const id = attacker.spec.id;
    const isTail = (id === 'sandwich_tortoise' || id === 'boba_basilisk') && mv.id === 'heavy';
    const atkNode = isTail
      ? aAnch.tailTip
      : mv.id === 'light_2'
        ? aAnch.clawTipL
        : mv.id === 'combo_finisher' && (id === 'sandwich_tortoise' || id === 'boba_basilisk')
          ? aAnch.jawTip
          : aAnch.clawTipR;
    atkNode.getWorldPosition(_handPos);
    dAnch.chest.getWorldPosition(_defPos);
    out.lerpVectors(_defPos, _handPos, 0.45);
    out.y = clamp(out.y, 4.5, 14.5);
    return out;
  }
  return out.set(defender.x - nx * 3.4, 10.2, defender.z - nz * 3.4);
}

/**
 * Step Sticky Multi-Frame Contact Plow (`contactWeldTimer`): keeps attacker's striking limb buried against
 * defender's caved-in chest while plowing both 60,000-ton Titans forward together across the street!
 * @param {import('./clash.js').CombatResolver} resolver
 * @param {TitanFighter[]} fighters
 * @param {number} dt
 */
export function stepStickyContactWeld(resolver, fighters, dt) {
  for (const atk of fighters) {
    if ((atk.contactWeldTimer || 0) <= 0 || !atk._contactWeldPartner) continue;
    const def = atk._contactWeldPartner;
    const inGrapple =
      def.phase === 'clinch' || def.phase === 'grapple' || atk.phase === 'clinch' || atk.phase === 'grapple';
    if (!def.isAlive || def.phase === 'toppled' || inGrapple) {
      atk.contactWeldTimer = 0;
      atk._contactWeldPartner = null;
      continue;
    }
    const dx = def.x - atk.x;
    const dz = def.z - atk.z;
    const d = Math.hypot(dx, dz) || 0.01;
    const nx = dx / d;
    const nz = dz / d;
    const wantSep = 9.15 * TITAN_SCALE;
    if (d > wantSep - 0.45 && d < 11.4 * TITAN_SCALE) {
      def.x = lerp(def.x, atk.x + nx * wantSep, clamp(dt * 30, 0, 1));
      def.z = lerp(def.z, atk.z + nz * wantSep, clamp(dt * 30, 0, 1));
    }
    def.contactStrain = 1.0;
    atk.contactStrain = Math.max(atk.contactStrain || 0, 0.85);
    def.hitFoldTimer = Math.max(def.hitFoldTimer, 0.16);
    def.hitShudder = Math.max(def.hitShudder, 0.62);
    if (Math.random() < 0.48) {
      // Exit-side blow-through spray & ground skid (keeps front striking fist/jaw silhouette 100% clear!)
      const exitX = def.x + nx * 3.4;
      const exitZ = def.z + nz * 3.4;
      resolver.fx?.spawnScar?.(def.x, def.z, Math.atan2(nx, nz), 4.6, 'skid');
      resolver.fx?.dustPlume?.(def.x, def.z, 4, 7.8);
      resolver.fx?.burst(exitX, 9.8, exitZ, {
        count: 5,
        colors: [0xffffff, atk.spec.themeColor, def.spec.themeColor],
        speed: 19,
        size: 0.5,
        life: 0.28,
        dirX: nx * 1.35,
        dirZ: nz * 1.35,
      });
    }
  }
}

/**
 * Emit unobstructed diegetic grapple VFX:
 *  - `grind`: ground-level heel dust (`Y <= 1.2u`) + high nostril/vent exertion steam (`Y = 14.8u`) — ZERO cube clutter over hands/faces!
 *  - `pummel`: upright shock-halo + exit-side blow-through spray punching out behind the struck rival!
 * @param {GrappleController} grapple
 * @param {TitanFighter} actor
 * @param {TitanFighter} victim
 * @param {'grind' | 'pummel'} kind
 */
export function emit3DClinchAnchorFx(grapple, actor, victim, kind) {
  const R = grapple.resolver;
  if (!R.fx) return;
  const sinY = Math.sin(actor.yaw);
  const cosY = Math.cos(actor.yaw);

  if (kind === 'pummel') {
    victim.hitFlashTimer = 0.14;
    const exitX = victim.x + sinY * 3.6;
    const exitZ = victim.z + cosY * 3.6;
    R.fx.clashHalo?.(lerp(actor.x, victim.x, 0.54), 11.0, lerp(actor.z, victim.z, 0.54), actor.yaw, 6.8, actor.spec.themeColor);
    R.fx.burst(exitX, 10.8, exitZ, {
      count: 12,
      colors: [actor.spec.themeColor, 0xffffff, 0xffe082],
      speed: 24,
      size: 0.64,
      life: 0.4,
      dirX: sinY * 1.4,
      dirZ: cosY * 1.4,
    });
    return;
  }

  // `grind`: subtle high exertion steam/frost breath puff drifting upward — never blocks the Collar-Tie V-Frame!
  R.fx.burst(actor.x - sinY * 1.2, 14.8, actor.z - cosY * 1.2, {
    count: 2,
    colors: [actor.spec.themeColor, 0xeef6ff],
    speed: 5.5,
    size: 0.42,
    life: 0.34,
    grav: -6,
    upBias: 0.9,
  });
}

/**
 * Emit localized hit-rim flash, ground pressure ring & tiny tangential spark when a single hand SLAMS onto a new outer hold!
 * @param {GrappleController} grapple
 * @param {TitanFighter} grabber
 * @param {TitanFighter} target
 */
export function emitRegripSlamFx(grapple, grabber, target) {
  const pulse = grabber._regripSlamPulse || 0;
  if (pulse < 0.72 || (grabber._regripFxCd || 0) > 0) return;
  grabber._regripFxCd = 0.32;
  const R = grapple.resolver;
  const sideSign = grabber._regripSide === 'L' ? 1 : -1;
  target.hitFlashTimer = 0.09;
  target._flinchImpulse = { pitch: -1.45, roll: sideSign * 1.9, yaw: -sideSign * 1.5 };
  target.hitShudder = Math.max(target.hitShudder, 0.28);
  grapple.chestCrush = Math.max(grapple.chestCrush, 0.28);
  R.fx?.ring(target.x, target.z, 1.2, 5.8, grabber.spec.themeColor, 0.26, 0.1);
  R.camera?.addShake(0.22);
  R.audio?.playGrappleWrench?.(0.75);
}

/**
 * Explosive `[Space]` Directional Sumo Surge-Drive inside an active clinch!
 * @param {GrappleController} grapple
 * @param {TitanFighter} actor
 * @param {number} wishX
 * @param {number} wishZ
 */
export function surgeDriveClinch(grapple, actor, wishX, wishZ) {
  if (!grapple.active || !grapple.initiator || !grapple.defender) return false;
  if (grapple.surgeDriveCd > 0 || actor.stamina < 10) return false;
  grapple.surgeDriveCd = 0.44;
  actor.stamina = Math.max(0, actor.stamina - 10);
  actor.staminaDelay = 0.55;

  const victim = actor === grapple.initiator ? grapple.defender : grapple.initiator;
  const sign = actor === grapple.initiator ? 1 : -1;
  let dx = wishX;
  let dz = wishZ;
  const len = Math.hypot(dx, dz);
  if (len > 0.15) {
    dx /= len;
    dz /= len;
  } else {
    dx = Math.sin(actor.yaw);
    dz = Math.cos(actor.yaw);
  }

  const latComp = dx * Math.cos(grapple.axisYaw) - dz * Math.sin(grapple.axisYaw);
  grapple.velX += dx * 22.5;
  grapple.velZ += dz * 22.5;
  grapple.angVel += clamp(latComp * 3.8, -3.6, 3.6);
  grapple.leverage = clamp(grapple.leverage + sign * 0.24, -1, 1);
  grapple.chestCrush = 0.72;
  grapple.beatPulse = 1.0;
  if (victim === grapple.defender) grapple.defLiftV = 10.4;
  else grapple.initLiftV = 10.4;

  victim.balance = clamp(victim.balance + 14 * TUNE.staggerMul, 0, victim.spec.maxBalance);
  victim._flinchImpulse = { pitch: -3.2, roll: latComp * 2.6, yaw: -latComp * 2.2 };
  victim.hitShudder = 0.75;

  const R = grapple.resolver;
  R.fx?.ring(grapple.midX, grapple.midZ, 1.4, 8.8, actor.spec.themeColor, 0.36);
  R.fx?.spawnScar?.(victim.x, victim.z, Math.atan2(dx, dz), 5.6, 'skid');
  R.fx?.dustPlume?.(grapple.midX, grapple.midZ, 10, 11.5);
  R.camera?.addShake(0.85);
  R.camera?.addKick?.(dx * 1.15, dz * 1.15, -0.45, 1.8);
  R.audio?.playGrappleWrench?.(1.1);
  R.onCombatCallout?.('SUMO SURGE-DRIVE!', `${actor.spec.name} bulldozes 120,000 tons across the street!`, '#7ef4ff');
  return true;
}

/**
 * Interactive `[Shift]` Clinch Counter-Reversal: when timed during a rival's clinch pummel or heavy surge,
 * violently whips both Titans `180°` around their shared pivot, steals `+0.58` leverage, and cancels the rival's attack!
 * Falls back cleanly to Seismic Chest-Blast Grapple Break (`shove`) if no rival attack window is active.
 * @param {GrappleController} grapple
 * @param {TitanFighter} actor
 */
export function braceOrCounterReverseClinch(grapple, actor) {
  if (!grapple.active || !grapple.initiator || !grapple.defender) return false;
  const victim = actor === grapple.initiator ? grapple.defender : grapple.initiator;
  const sign = actor === grapple.initiator ? 1 : -1;
  const actorDom = sign * grapple.leverage;

  const rivalPummeling = grapple.pummelTimer > 0.04 && grapple.pummelActor === victim;
  const rivalSurging = grapple.beatPulse > 0.42 && actorDom < -0.04;

  if (rivalPummeling || rivalSurging) {
    grapple.pummelTimer = 0;
    grapple.pummelCount = 0;
    grapple.pummelActor = null;
    grapple.leverage = clamp(grapple.leverage + sign * 0.58, -1, 1);
    const spinDir = actor.slot === 0 ? 1 : -1;
    grapple.angVel = spinDir * 7.6;
    const sinY = Math.sin(actor.yaw);
    const cosY = Math.cos(actor.yaw);
    grapple.velX += sinY * 14.5;
    grapple.velZ += cosY * 14.5;
    grapple.chestCrush = 0.82;
    grapple.beatPulse = 1.0;
    if (victim === grapple.defender) grapple.defLiftV = 13.5;
    else grapple.initLiftV = 13.5;

    victim.balance = clamp(victim.balance + 24 * TUNE.staggerMul, 0, victim.spec.maxBalance);
    victim._flinchImpulse = { pitch: -3.6, roll: spinDir * 3.8, yaw: -spinDir * 3.4 };
    victim.hitShudder = 0.92;

    const R = grapple.resolver;
    R.fx?.clashHalo?.(grapple.midX, 11.2, grapple.midZ, grapple.axisYaw, 9.8, 0x7ef4ff);
    R.fx?.ring(grapple.midX, grapple.midZ, 1.5, 10.5, 0x7ef4ff, 0.42);
    R.fx?.dustPlume?.(grapple.midX, grapple.midZ, 12, 12.5);
    R.hitstopTimer = Math.max(R.hitstopTimer, 0.065 * TUNE.hitstopMul);
    R.camera?.addShake(1.05);
    R.camera?.addKick?.(sinY * 0.95, cosY * 0.95, -0.55, 2.1);
    R.audio?.playPerfectBrace?.();
    R.audio?.playGrappleWrench?.(1.2);
    R.onCombatCallout?.('GRAPPLE COUNTER-REVERSAL!', `${actor.spec.name} whips ${victim.spec.name} 180° & steals leverage!`, '#7ef4ff');
    return true;
  }

  return grapple.resolveAction(actor, 'shove');
}

/**
 * Step the real-time `[F]` Point-Blank Bulldozer Takedown Crush (`slam`) finisher!
 * Bull-rushes the rival 12u backward, lifts them off their feet, and drops 64,000 tons chest-first into an asphalt crater!
 * @param {GrappleController} grapple
 * @param {TitanFighter} actor
 * @param {TitanFighter} victim
 * @param {number} p 0..1
 * @param {number} dt
 */
export function stepBulldozerSlamFinisher(grapple, actor, victim, p, dt) {
  const R = grapple.resolver;
  const bonus = grapple.finisherBonus;
  const yaw = grapple.throwStartYaw;
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);

  actor.yaw = yaw;
  victim.yaw = yaw + Math.PI;

  if (p < 0.44) {
    const k = p / 0.44;
    const rushSpd = 24.5 * (1 - k * 0.25);
    actor.x += sinY * rushSpd * dt;
    actor.z += cosY * rushSpd * dt;
    actor.y = Math.sin(k * Math.PI) * 2.4;
    const sep = lerp(grapple.entryFinisherSep || 9.45 * TITAN_SCALE, 9.15 * TITAN_SCALE, k);
    victim.x = actor.x + sinY * sep;
    victim.z = actor.z + cosY * sep;
    victim.y = Math.sin(k * Math.PI * 0.65) * 4.2;
    crushAirborneVictim(R, victim, sinY, cosY, actor);
    if (Math.random() < 0.55) {
      R.fx?.spawnScar?.(victim.x, victim.z, yaw, 4.6, 'skid');
      R.fx?.dustPlume?.(victim.x, victim.z, 5, 8.5);
    }
  } else {
    if (grapple.finisherStage === 0) {
      grapple.finisherStage = 1;
      actor.y = 0;
      victim.y = 0;
      const preBld = R.city?.findNearestIntactBuilding?.(victim.x, victim.z, 12) || null;
      const body = { x: victim.x, z: victim.z, radius: victim.spec.radius, slot: actor.slot };
      R.city?.resolveBody(body, 3, 210, actor);
      victim.x = body.x;
      victim.z = body.z;
      actor.x = victim.x - sinY * (9.25 * TITAN_SCALE);
      actor.z = victim.z - cosY * (9.25 * TITAN_SCALE);

      const sr = victim.receiveHit({
        damage: Math.round(142 * bonus), armorDamage: Math.round(108 * bonus), balanceDamage: Math.round(56 * bonus),
        knockX: sinY * 22, knockZ: cosY * 22, attackerX: actor.x, attackerZ: actor.z, clockTime: R.clockTime, unblockable: true,
      });
      if (sr.finalDamage) actor.damageDealt += sr.finalDamage;
      if (victim.isAlive && victim.phase !== 'toppled') victim.phase = 'grapple';
      actor.boil = clamp(actor.boil + 22 * TUNE.boilMul, 0, 100);
      const cx = lerp(actor.x, victim.x, 0.6);
      const cz = lerp(actor.z, victim.z, 0.6);
      const nearBld = R.city?.findNearestIntactBuilding?.(cx, cz, 12) || preBld;
      const nearKind = nearBld?.kind || 'concrete';
      const hitBays = R.city?.damageArea(cx, cz, 8.4, 3, 155, actor.slot) || 0;
      if (hitBays > 0) emitGrappleDemolitionFx(R, nearBld, actor, victim, cx, cz, 'SLAM-CRUSH!!', nearKind);
      R.fx?.spawnScar?.(cx, cz, yaw, 9.4, 'crater');
      R.fx?.clashHalo?.(cx, 6.5, cz, yaw, 11.5, actor.spec.themeColor);
      R._emitImpact(cx, 5.2, cz, 0.2, 1.9, actor.spec.themeColor, sinY, cosY, actor, victim);
      R.onCombatCallout?.('BULLDOZER TAKEDOWN CRUSH!', `${actor.spec.name} slams 64,000 tons through ${victim.spec.name}!`, '#ffb347');
    } else {
      actor.y = 0;
      victim.y = 0;
      victim.x += victim.knockVx * dt;
      victim.z += victim.knockVz * dt;
      victim.knockVx = damp(victim.knockVx, 0, 6.0, dt);
      victim.knockVz = damp(victim.knockVz, 0, 6.0, dt);
      R._resolveCityCollision(victim);
    }
  }

  actor.clinchPose = { mode: 'slam_atk', t: grapple.finisherTime, p, surge: 1, leverage: 1, dominance: bonus };
  victim.clinchPose = { mode: 'slam_vic', t: grapple.finisherTime, p, surge: -1, leverage: -1, dominance: bonus };
}

/**
 * @param {import('./clash.js').CombatResolver} R
 * @param {TitanFighter} victim
 * @param {number} dirX @param {number} dirZ
 * @param {any} [thrower=null]
 */
export function crushAirborneVictim(R, victim, dirX, dirZ, thrower = null) {
  if (!R.city) return;
  const bSlot = thrower ? thrower.slot : -1;
  if (typeof R.city.getCellStandingTopY === 'function') {
    const res = enforce3DCityClearance(victim, R.city, { crushAll: true, dirX, dirZ, breakerSlot: bSlot });
    if (res.crushed > 0) {
      R.camera?.addDestructionPulse?.(victim.x, victim.z, 0.95, 0.85, 1.4, 0.008) ?? R.camera?.addShake(0.95);
      R.fx?.dustPlume?.(victim.x, victim.z, 10, 12);
      R.audio?.playMaterialDestruction?.(res.hitBuilding?.kind || 'concrete', 0.92, victim.x, victim.z);
      R.audio?.playCollapse?.(0.75, victim.x, victim.z);
      if (bSlot === 0) {
        R.hud?.world?.spawnStructPopup?.(victim.x, 7.5, victim.z, 'WALL CRUSH!', 0xffe066);
        R.hud?.world?.recordDemolitionEvent?.(1);
      }
    }
  } else if (typeof R.city.crushByFallingTitan === 'function') {
    const hit = R.city.crushByFallingTitan(victim.x, (victim.y || 0) + 2.4, victim.z, victim.spec.radius * 0.95, dirX, dirZ, 2);
    if (hit.hits > 0) {
      R.camera?.addShake(0.88);
      R.audio?.playMaterialDestruction?.(hit.building?.kind || 'concrete', 0.9, victim.x, victim.z);
    }
  }
}

/**
 * Step the real-time 3-beat Savage Clinch Maul (`maul`) finisher!
 * @param {GrappleController} grapple
 * @param {TitanFighter} actor
 * @param {TitanFighter} victim
 * @param {number} p
 * @param {number} dt
 */
export function stepMaulFinisher(grapple, actor, victim, p, dt) {
  const R = grapple.resolver;
  const bonus = grapple.finisherBonus;
  grapple.pivotX += grapple.pivotVx * dt;
  grapple.pivotZ += grapple.pivotVz * dt;
  grapple.pivotVx = damp(grapple.pivotVx, 0, 8, dt);
  grapple.pivotVz = damp(grapple.pivotVz, 0, 8, dt);
  actor.x = grapple.pivotX;
  actor.z = grapple.pivotZ;
  const wrench = Math.sin(p * Math.PI * 4) * 0.34;
  const yaw = grapple.throwStartYaw + wrench;
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  actor.yaw = yaw;
  victim.yaw = yaw + Math.PI - wrench * 0.85;
  const maulSep = lerp(grapple.entryFinisherSep || 9.45 * TITAN_SCALE, 9.35 * TITAN_SCALE, clamp(p * 5, 0, 1));
  victim.x = actor.x + sinY * maulSep;
  victim.z = actor.z + cosY * maulSep;
  victim.y = 0;

  actor.clinchPose = { mode: 'maul_atk', t: grapple.finisherTime, p, surge: wrench, leverage: 1, dominance: bonus };
  victim.clinchPose = { mode: 'maul_vic', t: grapple.finisherTime, p, surge: -wrench, leverage: -1, dominance: bonus };

  if ((grapple.finisherStage === 0 && p >= 0.32) || (grapple.finisherStage === 1 && p >= 0.62)) {
    grapple.finisherStage++;
    const mr1 = victim.receiveHit({
      damage: Math.round(44 * bonus), armorDamage: Math.round(30 * bonus), balanceDamage: 10,
      knockX: sinY * 2.5, knockZ: cosY * 2.5, attackerX: actor.x, attackerZ: actor.z, clockTime: R.clockTime, unblockable: true,
    });
    if (mr1.finalDamage) actor.damageDealt += mr1.finalDamage;
    if (victim.isAlive && victim.phase !== 'toppled') victim.phase = 'grapple';
    R.fx?.burst(lerp(actor.x, victim.x, 0.56), 11.2, lerp(actor.z, victim.z, 0.56), {
      count: 14,
      colors: [actor.spec.themeColor, 0xffffff, 0xffe082],
      speed: 21,
      size: 0.78,
      life: 0.5,
      dirX: sinY,
      dirZ: cosY,
    });
    R.camera?.addShake(0.95);
    R.audio?.playImpact(0.95, 'hit');
  }

  if (grapple.finisherStage < 3 && p >= 0.9) {
    grapple.finisherStage = 3;
    const mr2 = victim.receiveHit({
      damage: Math.round(36 * bonus), armorDamage: Math.round(24 * bonus), balanceDamage: 14,
      knockX: sinY * 19, knockZ: cosY * 19, attackerX: actor.x, attackerZ: actor.z, clockTime: R.clockTime, unblockable: true,
    });
    if (mr2.finalDamage) actor.damageDealt += mr2.finalDamage;
    actor.boil = clamp(actor.boil + 25 * TUNE.boilMul, 0, 100);
    R._emitImpact(lerp(actor.x, victim.x, 0.6), 10.8, lerp(actor.z, victim.z, 0.6), 0.14, 1.35, actor.spec.themeColor, sinY, cosY, actor, victim);
  }
}

/**
 * Step the real-time `[Shift]` Seismic Chest-Blast Grapple Shove/Break (`shove`) finisher!
 * @param {GrappleController} grapple
 * @param {TitanFighter} actor
 * @param {TitanFighter} victim
 * @param {number} p
 * @param {number} dt
 */
export function stepShoveFinisher(grapple, actor, victim, p, dt) {
  const R = grapple.resolver;
  const bonus = grapple.finisherBonus;
  const sinY = Math.sin(grapple.throwStartYaw);
  const cosY = Math.cos(grapple.throwStartYaw);
  if (p < 0.36) {
    const cp = p / 0.36;
    const sep = lerp(grapple.entryFinisherSep || 9.45 * TITAN_SCALE, 9.15 * TITAN_SCALE, cp);
    victim.x = actor.x + sinY * sep;
    victim.z = actor.z + cosY * sep;
  } else if (grapple.finisherStage === 0) {
    grapple.finisherStage = 1;
    actor.knockVx -= sinY * 12.0;
    actor.knockVz -= cosY * 12.0;
    const shv = victim.receiveHit({
      damage: Math.round(72 * bonus), armorDamage: Math.round(50 * bonus), balanceDamage: Math.round(60 * bonus),
      knockX: sinY * 31, knockZ: cosY * 31, attackerX: actor.x, attackerZ: actor.z, clockTime: R.clockTime, unblockable: true,
    });
    if (shv.finalDamage) actor.damageDealt += shv.finalDamage;
    if (victim.isAlive && victim.phase !== 'toppled') victim.phase = 'grapple';
    const cx = (actor.x + victim.x) * 0.5;
    const cz = (actor.z + victim.z) * 0.5;
    R.fx?.clashHalo?.(cx, 10.4, cz, grapple.throwStartYaw, 10.2, 0xffffff);
    R.fx?.spawnScar?.(victim.x, victim.z, grapple.throwStartYaw, 5.8, 'skid');
    R.fx?.spawnScar?.(actor.x, actor.z, grapple.throwStartYaw, 4.0, 'skid');
    R.fx?.dustPlume?.(cx, cz, 11, 11.5);
    R._emitImpact(cx, 10.4, cz, 0.13, 1.35, 0xffffff, sinY, cosY, actor, victim);
    R.onCombatCallout?.('SEISMIC CHEST-BLAST!', 'Heavy Two-Body Posture Shock!', '#e8f6ff');
  } else {
    actor.x += actor.knockVx * dt;
    actor.z += actor.knockVz * dt;
    actor.knockVx = damp(actor.knockVx, 0, 7, dt);
    actor.knockVz = damp(actor.knockVz, 0, 7, dt);
    victim.x += victim.knockVx * dt;
    victim.z += victim.knockVz * dt;
    victim.knockVx = damp(victim.knockVx, 0, 5.5, dt);
    victim.knockVz = damp(victim.knockVz, 0, 5.5, dt);
    R._resolveCityCollision(actor);
    R._resolveCityCollision(victim);
  }

  actor.clinchPose = { mode: 'shove_atk', t: grapple.finisherTime, p, surge: 1, leverage: 1, dominance: bonus };
  victim.clinchPose = { mode: 'shove_vic', t: grapple.finisherTime, p, surge: -1, leverage: -1, dominance: bonus };
}

/**
 * Build 3 oriented world-space anatomical collision spheres per Titan:
 *  0: Pelvis / Belly Core | 1: Forward Snout / Silverback Pectoral & Gauntlet Bumper | 2: Dorsal Sandwich Shell / Parfait Chalice!
 * @param {TitanFighter} f
 * @param {number} scale
 * @param {Array<{x:number, z:number, r:number}>} out
 */
function buildOrientedHullSpheres(f, scale, out) {
  const sy = Math.sin(f.yaw);
  const cy = Math.cos(f.yaw);
  const isTort = f.spec.id === 'sandwich_tortoise';
  const rBase = f.spec.radius * scale;
  // Tight upright Godzilla trunk hull (`~7.5-8.2u` true chest-to-chest physical contact — zero 13.7u invisible bumper wall!)
  out[0].x = f.x;
  out[0].z = f.z;
  out[0].r = rBase * 0.76;
  const fwdOff = 0.42 * TITAN_SCALE * scale;
  out[1].x = f.x + sy * fwdOff;
  out[1].z = f.z + cy * fwdOff;
  out[1].r = rBase * 0.68;
  const backOff = (isTort ? 0.75 : 0.4) * TITAN_SCALE * scale;
  out[2].x = f.x - sy * backOff;
  out[2].z = f.z - cy * backOff;
  out[2].r = rBase * (isTort ? 0.7 : 0.65);
}

const _hullA = [
  { x: 0, z: 0, r: 1 },
  { x: 0, z: 0, r: 1 },
  { x: 0, z: 0, r: 1 },
];
const _hullB = [
  { x: 0, z: 0, r: 1 },
  { x: 0, z: 0, r: 1 },
  { x: 0, z: 0, r: 1 },
];

/**
 * Resolves physical 3-Sphere Oriented Anatomical Hull collision, glancing torque spin, contact strain, and sprint body-checks!
 * @param {GrappleController} grapple
 * @param {TitanFighter} a
 * @param {TitanFighter} b
 */
export function resolveBodyContact(grapple, a, b) {
  if (grapple.isLocked) return;
  if (Math.abs((a.y || 0) - (b.y || 0)) > 8.5) return;

  const scaleFor = (/** @type {TitanFighter} */ f) => {
    if (f.phase === 'active' && f.currentMove && f.currentMove.kind === 'clinch_attempt') return 0.94;
    if (f.phase === 'active' && f.currentMove && f.currentMove.kind !== 'breath') return 0.95;
    if (f.phase === 'commit' && f.currentMove && f.phaseTime >= f.phaseDur * 0.35) return 0.96;
    if (f.phase === 'heave' || f.momentum > 0.35) return 0.98;
    return 1.0;
  };

  buildOrientedHullSpheres(a, scaleFor(a), _hullA);
  buildOrientedHullSpheres(b, scaleFor(b), _hullB);

  let bestOverlap = 0;
  let nx = 0;
  let nz = 1;
  let cx = (a.x + b.x) * 0.5;
  let cz = (a.z + b.z) * 0.5;

  for (let i = 0; i < 3; i++) {
    const sa = _hullA[i];
    for (let j = 0; j < 3; j++) {
      const sb = _hullB[j];
      const sdx = sb.x - sa.x;
      const sdz = sb.z - sa.z;
      const minR = sa.r + sb.r;
      const d2 = sdx * sdx + sdz * sdz;
      if (d2 >= minR * minR) continue;
      const dist = Math.sqrt(d2) || 0.001;
      const ov = minR - dist;
      if (ov > bestOverlap) {
        bestOverlap = ov;
        nx = sdx / dist;
        nz = sdz / dist;
        cx = sa.x + nx * sa.r;
        cz = sa.z + nz * sa.r;
      }
    }
  }

  if (bestOverlap <= 0) return;
  const overlap = bestOverlap;
  const dx = b.x - a.x;
  const dz = b.z - a.z;

  const vax = a.vx + a.knockVx;
  const vaz = a.vz + a.knockVz;
  const vbx = b.vx + b.knockVx;
  const vbz = b.vz + b.knockVz;
  const closing = (vax - vbx) * nx + (vaz - vbz) * nz;

  const authA =
    (a.spec.weightTons / 60000) *
    (1 + a.momentum * 0.95) *
    (a.phase === 'brace' ? 1.5 : a.phase === 'heave' || a.phase === 'active' ? 1.35 : 1.0);
  const authB =
    (b.spec.weightTons / 60000) *
    (1 + b.momentum * 0.95) *
    (b.phase === 'brace' ? 1.5 : b.phase === 'heave' || b.phase === 'active' ? 1.35 : 1.0);
  const shareA = authB / (authA + authB);
  const shareB = authA / (authA + authB);

  a.x -= nx * overlap * shareA;
  a.z -= nz * overlap * shareA;
  b.x += nx * overlap * shareB;
  b.z += nz * overlap * shareB;

  // Smooth Tangential Shoulder-Slip: gentle normal damping (`0.32`) lets monsters glide cleanly past flanks without gluey speed stalls!
  if (closing > 0) {
    const aDot = a.vx * nx + a.vz * nz;
    if (aDot > 0) {
      a.vx -= nx * aDot * shareA * 0.32;
      a.vz -= nz * aDot * shareA * 0.32;
    }
    const bDot = b.vx * nx + b.vz * nz;
    if (bDot < 0) {
      b.vx -= nx * bDot * shareB * 0.32;
      b.vz -= nz * bDot * shareB * 0.32;
    }
  }

  // Only high-speed sprint collisions impart glancing yaw torque — zero involuntary yaw twist during normal close-quarters fighting!
  if (closing > 12.0) {
    const leverA = (cx - a.x) * -nz - (cz - a.z) * -nx;
    const leverB = (cx - b.x) * nz - (cz - b.z) * nx;
    a.yaw += clamp(leverA * overlap * 0.025 * shareA, -0.05, 0.05);
    b.yaw += clamp(leverB * overlap * 0.025 * shareB, -0.05, 0.05);
  }

  const strain = clamp(0.56 + Math.max(0, closing) * 0.04 + overlap * 0.3, 0.56, 1.0);
  a.contactStrain = Math.max(a.contactStrain, strain);
  b.contactStrain = Math.max(b.contactStrain, strain);
  a.contactSide = clamp(angleDiff(a.yaw, Math.atan2(dx, dz)), -1.2, 1.2);
  b.contactSide = clamp(angleDiff(b.yaw, Math.atan2(-dx, -dz)), -1.2, 1.2);

  if (closing > 10.5 && grapple._bodyCheckCd <= 0) {
    grapple._bodyCheckCd = 0.26;
    const R = grapple.resolver;
    const pushMag = clamp((closing - 7) * 0.65, 5.0, 17.5);
    a.knockVx -= nx * pushMag * shareA * 0.85;
    a.knockVz -= nz * pushMag * shareA * 0.85;
    b.knockVx += nx * pushMag * shareB * 1.15;
    b.knockVz += nz * pushMag * shareB * 1.15;

    const jolt = clamp(closing / 18, 0.5, 1.2);
    a.hitShudder = Math.max(a.hitShudder, 0.52 * jolt);
    a.hitShudderX = -nx;
    a.hitShudderZ = -nz;
    a._flinchImpulse = { pitch: -2.4 * jolt * shareA, roll: a.contactSide * 2.2, yaw: -a.contactSide * 1.8 };

    b.hitShudder = Math.max(b.hitShudder, 0.65 * jolt);
    b.hitShudderX = nx;
    b.hitShudderZ = nz;
    b._flinchImpulse = { pitch: -2.8 * jolt * shareB, roll: b.contactSide * 2.4, yaw: -b.contactSide * 2.0 };

    if (a.momentum >= 0.5 && b.phase !== 'brace') {
      b.balance = clamp(b.balance + 15 * TUNE.staggerMul, 0, b.spec.maxBalance);
      R.fx?.spawnScar?.(b.x, b.z, Math.atan2(nx, nz), 4.4, 'skid');
    } else if (b.momentum >= 0.5 && a.phase !== 'brace') {
      a.balance = clamp(a.balance + 15 * TUNE.staggerMul, 0, a.spec.maxBalance);
      R.fx?.spawnScar?.(a.x, a.z, Math.atan2(-nx, -nz), 4.4, 'skid');
    }

    const cx = (a.x + b.x) * 0.5;
    const cz = (a.z + b.z) * 0.5;
    R.fx?.dustPlume?.(cx, cz, 7, 9.2);
    R.fx?.burst(cx, 9.6, cz, { count: 10, colors: [0xffffff, a.spec.themeColor, b.spec.themeColor], speed: 16, size: 0.66, life: 0.42 });
    if (closing > 17.5 && (a.momentum >= 0.55 || b.momentum >= 0.55)) {
      R.fx?.clashHalo?.(cx, 10.2, cz, Math.atan2(nx, nz), 8.5, 0xffe8a4);
      R.audio?.playGrappleWrench?.(1.0);
      // Mutual full-speed head-on charge locks horns directly into a sliding Kaiju Clinch!
      if (a.momentum >= 0.48 && b.momentum >= 0.48 && a.canAct && b.canAct) {
        grapple.startClinch(authA >= authB ? a : b, authA >= authB ? b : a);
        return;
      }
    }
    R.camera?.addShake(0.62 * jolt);
    R.camera?.addKick?.(nx * 0.7 * jolt, nz * 0.7 * jolt, -0.35 * jolt, 0.9 * jolt);
    R.audio?.playImpact(0.75 * jolt, 'braced');
  }
}

/**
 * Drive progressive 0->100% directional ground telegraphs + final-180ms Apex Tension flash & audio cue!
 * @param {import('./clash.js').CombatResolver} resolver
 * @param {number} slot
 * @param {TitanFighter} f
 */
export function updateFighterTelegraphAndCue(resolver, slot, f) {
  if (!resolver.fx?.setTelegraph) return;
  if (resolver.grapple.active && (f === resolver.grapple.initiator || f === resolver.grapple.defender)) {
    const lm = resolver.grapple.targetLandmark;
    if (f === resolver.grapple.initiator && lm) {
      const lma = /** @type {any} */ (lm);
      const rad = Math.max(lma.w || (lma.radius ? lma.radius * 2 : 11), lma.d || (lma.radius ? lma.radius * 2 : 11)) * 0.68;
      resolver.fx.setTelegraph(slot, true, lm.x, lm.z, resolver.grapple.axisYaw, rad, 'target', 0.9, Math.PI * 2);
    } else {
      resolver.fx.setTelegraph(slot, false, 0, 0, 0, 1, 'ring');
    }
    return;
  }

  const mv = f.currentMove;
  const inAirLeap = f.phase === 'active' && !!mv && (mv.leapHeight || 0) > 0 && (f.y || 0) > 0.6;
  const inWindup = f.phase === 'tell' || f.phase === 'commit';
  if (!f.isAlive || !mv || (!inWindup && !inAirLeap)) {
    resolver.fx.setTelegraph(slot, false, 0, 0, 0, 1, 'ring');
    return;
  }

  const totalWind = Math.max(0.1, (mv.tell + mv.commit) * (TUNE.windupMul || 1));
  const elapsedWind =
    f.phase === 'tell'
      ? f.phaseTime
      : f.phase === 'commit'
        ? mv.tell * (TUNE.windupMul || 1) + f.phaseTime
        : totalWind;
  const prog = clamp(elapsedWind / totalWind, 0.05, 1.0);

  const sinY = Math.sin(f.yaw);
  const cosY = Math.cos(f.yaw);

  // Stage 2 (360ms Commit Lock Glint): direction is 0%-tracking locked -> bright strike glint + audio alert!
  if (f.phase === 'commit' && !f.windupCuePlayed && f.phaseDur - f.phaseTime <= 0.36) {
    f.windupCuePlayed = true;
    f.hitFlashTimer = Math.max(f.hitFlashTimer || 0, 0.18);
    resolver.audio?.playWindupAlert?.(f.spec.id, mv.kind === 'clinch_attempt');
    resolver.fx.clashHalo?.(
      f.x + sinY * 4.2,
      11.8,
      f.z + cosY * 4.2,
      f.yaw,
      8.8,
      mv.kind === 'clinch_attempt' ? 0xff4c40 : 0xfff4a8
    );
    resolver.fx.dustPlume?.(f.x - sinY * 3.0, f.z - cosY * 3.0, 5, 7.4);
  }

  // Exact 1:1 ground telegraph footprint matching `_checkMeleeStrike`'s `getMoveHitEnvelope`!
  const env = getMoveHitEnvelope(f, mv);
  if (mv.kind === 'breath') {
    resolver.fx.setTelegraph(slot, true, f.x, f.z, f.yaw, mv.range, 'line', prog, mv.arc);
  } else if (mv.leapHeight) {
    const remTime = f.phase === 'active' ? Math.max(0, f.phaseDur - f.phaseTime) : mv.active * 0.85;
    const lx = f.x + sinY * mv.lungeSpeed * remTime * 0.72;
    const lz = f.z + cosY * mv.lungeSpeed * remTime * 0.72;
    resolver.fx.setTelegraph(slot, true, lx, lz, f.yaw, env.reach * 0.62, 'target', prog, Math.PI * 2);
  } else if (mv.kind === 'clinch_attempt') {
    resolver.fx.setTelegraph(slot, true, f.x, f.z, f.yaw, env.reach, 'grab', prog, env.effArc);
  } else {
    resolver.fx.setTelegraph(slot, true, f.x, f.z, f.yaw, env.reach, 'cone', prog, env.effArc);
  }
}

/**
 * Heavy Whiff Ground-Quake: even when a 60,000-ton heavy slam or tail sweep misses the rival,
 * crashing into the street cracks an asphalt crater, kicks up debris, and shakes the camera!
 * @param {import('./clash.js').CombatResolver} resolver
 * @param {TitanFighter} attacker
 */
export function triggerHeavyWhiffQuake(resolver, attacker) {
  const mv = attacker.currentMove;
  if (!mv || attacker.moveHitConfirmed || attacker.whiffQuakeDone) return;
  if (mv.kind === 'breath' || mv.kind === 'clinch_attempt') return;
  if (attacker.phaseTime < attacker.phaseDur * 0.8) return;

  attacker.whiffQuakeDone = true;
  const isHeavy = mv.kind === 'heavy' || mv.kind === 'charge_heavy' || mv.id === 'combo_finisher' || mv.id === 'riposte';
  const sinY = Math.sin(attacker.yaw);
  const cosY = Math.cos(attacker.yaw);
  const reach = mv.leapHeight ? 3.5 : isHeavy ? 6.8 : 5.4;
  const qx = attacker.x + sinY * reach;
  const qz = attacker.z + cosY * reach;
  resolver.fx?.spawnScar?.(qx, qz, attacker.yaw, isHeavy ? 6.4 : 3.6, isHeavy ? 'crater' : 'skid');
  resolver.fx?.ring(qx, qz, isHeavy ? 1.8 : 1.1, isHeavy ? 13.2 : 7.8, attacker.spec.themeColor, isHeavy ? 0.44 : 0.3);
  resolver.fx?.dustPlume?.(qx, qz, isHeavy ? 11 : 5, isHeavy ? 11.8 : 7.4);
  resolver.city?.crushStreetPropsAt?.(qx, qz, isHeavy ? 6.5 : 4.2, attacker, sinY, cosY);
  resolver.city?.debris?.scatterAt?.(qx, qz, sinY, cosY, isHeavy ? 9.5 : 5.5, isHeavy ? 1.1 : 0.6);
  resolver.camera?.addShake(isHeavy ? 0.84 : 0.36);
  resolver.camera?.addKick?.(sinY * (isHeavy ? 0.48 : 0.24), cosY * (isHeavy ? 0.48 : 0.24), isHeavy ? -0.45 : -0.22, isHeavy ? 1.4 : 0.55);
  resolver.audio?.playImpact?.(isHeavy ? 0.74 : 0.44, 'braced');
  if (isHeavy) resolver.audio?.playSlabSlam?.(1, qx, qz, 'concrete');
}

/** Resolve slam collision body while remembering the nearest standing building BEFORE destruction wipes it.
 * @param {any} R @param {number} x @param {number} z @param {number} rad @param {number} tier @param {number} dmg @param {any} actor */
export function resolveSlamBodyAndFindBld(R, x, z, rad, tier, dmg, actor) {
  const preB = R.city?.findNearestIntactBuilding?.(x, z, 12) || null;
  const body = { x, z, radius: rad, slot: actor.slot };
  R.city?.resolveBody(body, tier, dmg, actor);
  return { x: body.x, z: body.z, nearB: R.city?.findNearestIntactBuilding?.(body.x, body.z, 12) || preB };
}

/** Emit grounded crater, scatter & seismic pulse on completion of a vault or lily-pad launch arc.
 * @param {any} R @param {any} f */
export function emitVaultTouchdownFx(R, f) {
  const vh = /** @type {any} */ (f)._vaultLanded;
  if (!(vh > 0)) return;
  /** @type {any} */ (f)._vaultLanded = 0;
  const s = clamp(vh / 4.5, 0.7, 1.35);
  const sy = Math.sin(f.yaw);
  const cz = Math.cos(f.yaw);
  R.fx?.spawnScar?.(f.x, f.z, f.yaw, 5.4 * s, 'crater');
  R.fx?.ring?.(f.x, f.z, 1.4, 9.2 * s, f.spec.themeColor, 0.42);
  R.fx?.dustPlume?.(f.x, f.z, 7, 8.6 * s);
  R.city?.crushStreetPropsAt?.(f.x, f.z, 5.2 * s, f, sy, cz);
  R.city?.debris?.scatterAt?.(f.x, f.z, sy, cz, 7.8 * s, 0.9 * s);
  R.audio?.playFootstep?.(1.18 * s, f.x, f.z);
  R.camera?.addDestructionPulse?.(f.x, f.z, (f.slot === 0 ? 0.65 : 0.22) * s, 0.42 * s, 0.8 * s, 0.006 * s);
}
