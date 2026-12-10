// @ts-check
/**
 * Environmental City Combat, Hurled Architecture Weapons & Wall-Splat Tower Avalanches (`src/combat/arena-weapons.js`).
 * Powers:
 *  5. Weaponized Architecture & Hurled Vehicles/Debris (`[F]` on ruins/monorail/props when no rival is in grab range:
 *     rips up a 3D Monorail Train Car, Concrete Slab, or Rooftop Water Tower into the Titan's grip & hurls it on `[F]`/`[RMB]`!).
 *  6. True Building Wall-Splats (`knockSpeed >= 15.5` into intact Tier-2/3 facade triggers `wallSplatTimer`, bonus posture
 *     damage + combo opening) & Directional Toppling Tower Avalanches (collapsed Tier-2/3 towers crush enemies in their fall zone!).
 * @typedef {import('./fighter.js').TitanFighter} TitanFighter
 * @typedef {import('./clash.js').CombatResolver} CombatResolver
 */
import * as THREE from 'three';
import { WORLD_TOON } from '../gfx/build.js';
import { TUNE } from '../core/tune.js';
import { clamp } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';
import { enforce3DCityClearance } from '../titans/volumes.js';

const MAX_THROWN_PROPS = 4;
const _handPos = new THREE.Vector3();

/** @typedef {'monorail_car' | 'concrete_slab' | 'street_bus'} PropWeaponKind */

export class ArenaWeaponController {
  /** @param {THREE.Scene | null} [scene=null] */
  constructor(scene = null) {
    this.scene = scene;
    /** @type {THREE.Group | null} */
    this.root = null;
    /** @type {Record<PropWeaponKind, THREE.BufferGeometry> | null} */
    this.geos = null;
    /** @type {Record<PropWeaponKind, THREE.Material> | null} */
    this.mats = null;

    /** @type {Map<TitanFighter, { kind: PropWeaponKind, mesh: THREE.Mesh | null, label: string }>} */
    this.heldByFighter = new Map();

    /** @type {Array<{ active: boolean, ownerSlot: number, kind: PropWeaponKind, x: number, y: number, z: number, vx: number, vy: number, vz: number, rotX: number, rotY: number, age: number, mesh: THREE.Mesh | null }>} */
    this.thrown = Array.from({ length: MAX_THROWN_PROPS }, () => ({
      active: false,
      ownerSlot: 0,
      kind: 'concrete_slab',
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotY: 0,
      age: 0,
      mesh: null,
    }));

    /** @type {WeakSet<object>} */
    this._collapsedAvalancheSeen = new WeakSet();

    if (scene) this._initMeshes(scene);
  }

  /** @param {THREE.Scene} scene */
  _initMeshes(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);

    /** @param {THREE.BufferGeometry} geo @param {number} hex */
    const tintGeo = (geo, hex) => {
      const g = geo.index ? geo.toNonIndexed() : geo;
      const c = new THREE.Color(hex);
      const count = g.attributes.position.count;
      const cols = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        cols[i * 3] = c.r;
        cols[i * 3 + 1] = c.g;
        cols[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      return g;
    };

    this.geos = {
      monorail_car: tintGeo(new THREE.BoxGeometry(2.3, 1.85, 7.6), 0xdce6f2),
      concrete_slab: tintGeo(new THREE.DodecahedronGeometry(2.35, 0), 0x8b8680),
      street_bus: tintGeo(new THREE.BoxGeometry(2.0, 1.65, 5.4), 0xe6b42c),
    };
    this.mats = {
      monorail_car: WORLD_TOON,
      concrete_slab: WORLD_TOON,
      street_bus: WORLD_TOON,
    };

    // Pre-allocate 4 held meshes (1 per Titan slot) + 4 thrown projectile meshes -> ZERO runtime allocations!
    /** @type {THREE.Mesh[]} */
    this._heldPool = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(this.geos.concrete_slab, this.mats.concrete_slab);
      m.visible = false;
      m.frustumCulled = false;
      this.root.add(m);
      this._heldPool.push(m);
    }
    for (let i = 0; i < MAX_THROWN_PROPS; i++) {
      const m = new THREE.Mesh(this.geos.concrete_slab, this.mats.concrete_slab);
      m.visible = false;
      m.frustumCulled = false;
      this.root.add(m);
      this.thrown[i].mesh = m;
    }
  }

  reset() {
    this.heldByFighter.clear();
    this._collapsedAvalancheSeen = new WeakSet();
    if (this._heldPool) {
      for (const m of this._heldPool) m.visible = false;
    }
    for (const t of this.thrown) {
      t.active = false;
      if (t.mesh) t.mesh.visible = false;
    }
  }

  /** @param {TitanFighter} f */
  hasHeldWeapon(f) {
    return this.heldByFighter.has(f);
  }

  /**
   * #5 Rip up a nearby Monorail Train Car, Ruined Concrete Slab, or Street Bus when pressing `[F]` outside clinch range!
   * Or, if the Titan is ALREADY holding an architectural weapon, hurl it at high velocity along `aimYaw`!
   * @param {CombatResolver} resolver
   * @param {TitanFighter} actor
   * @param {TitanFighter[]} opponents
   * @param {number} aimYaw
   */
  tryGrabOrHurlProp(resolver, actor, opponents, aimYaw) {
    if (!actor.isAlive || !actor.canAct) return false;

    // 1. If already holding a weaponized prop -> HURL IT!
    if (this.heldByFighter.has(actor)) {
      return this.hurlHeldProp(resolver, actor, aimYaw);
    }

    // Don't hijack `[F]` if a living rival is right inside melee grab range (`<= 15.8 * TITAN_SCALE`)!
    for (const o of opponents) {
      if (!o || o === actor || !o.isAlive) continue;
      if (Math.hypot(o.x - actor.x, o.z - actor.z) <= 15.2 * TITAN_SCALE) {
        return false;
      }
    }

    // Check what biome structure or lived-in prop is within reach of the Titan!
    /** @type {PropWeaponKind} */
    let kind = 'concrete_slab';
    const aid = resolver.city?.arenaId || 'downtown_bayfront';
    let label =
      aid === 'harbor_pier'
        ? 'SEAWALL CONCRETE BLOCK'
        : aid === 'eden_domes'
          ? 'MARBLE CONSERVATORY COLUMN'
          : aid === 'lantern_market'
            ? 'CARVED PAGODA STONE BLOCK'
            : 'REINFORCED CONCRETE SLAB';
    const city = resolver.city;
    if (city) {
      const nearMono = city.buildings?.find(
        (b) =>
          (b.kind === 'monorail_span' || b.kind === 'monorail_long' || b.kind === 'skyrail_span') &&
          Math.hypot(b.x - actor.x, b.z - actor.z) < 28
      );
      if (aid === 'downtown_bayfront' && (nearMono || Math.abs(actor.z - -38) < 12.5 || Math.abs(actor.z - -19.8) < 11.5)) {
        kind = 'monorail_car';
        label = 'ELEVATED MONORAIL TRAIN CAR';
      } else if (city.streetProps?.some((p) => !p.crushed && p.kind === 'car' && Math.hypot(p.x - actor.x, p.z - actor.z) < 16)) {
        kind = 'street_bus';
        label =
          aid === 'harbor_pier'
            ? 'PORT FORKLIFT & TRAILER'
            : aid === 'eden_domes'
              ? '6-WHEEL AUTONOMOUS BIO-ROVER'
              : aid === 'lantern_market'
                ? 'NIGHT-MARKET HAWKER STALL'
                : 'DOWNTOWN TRANSIT BUS';
        city.crushStreetPropsAt?.(actor.x, actor.z, 14);
      } else {
        const nearBld = city.buildings?.find(
          (b) => Math.hypot(b.x - actor.x, b.z - actor.z) <= Math.max(b.w, b.d) * 0.5 + 14.5
        );
        if (!nearBld && Math.hypot(actor.x, actor.z) < 9.5) return false;
        if (nearBld && !nearBld.destroyed) {
          if (aid === 'harbor_pier' && nearBld.kind === 'container_stack') {
            kind = 'monorail_car';
            label = '20-TON ISO SHIPPING CONTAINER';
          } else if (aid === 'eden_domes' && (nearBld.kind === 'geodesic_dome' || nearBld.kind === 'seed_greenhouse')) {
            kind = 'concrete_slab';
            label = 'GEODESIC BIO-GLASS POD';
          } else if (aid === 'lantern_market' && (nearBld.kind === 'tea_vat_pavilion' || nearBld.kind === 'floating_teahouse')) {
            kind = 'street_bus';
            label = 'COPPER BOBA BOILER VAT';
          }
          city.damageBuilding?.(nearBld, 36, Math.sin(actor.yaw), Math.cos(actor.yaw));
        }
      }
    }

    const mesh = this._heldPool ? this._heldPool[actor.slot % this._heldPool.length] : null;
    if (mesh && this.geos && this.mats) {
      mesh.geometry = this.geos[kind];
      mesh.material = this.mats[kind];
      mesh.scale.setScalar(TITAN_SCALE * 0.92);
      mesh.visible = true;
    }
    this.heldByFighter.set(actor, { kind, mesh, label });
    /** @type {any} */ (actor).heldPropKind = kind;

    resolver.fx?.dustPlume?.(actor.x + Math.sin(actor.yaw) * 4.5, actor.z + Math.cos(actor.yaw) * 4.5, 10, 11.5);
    resolver.fx?.spawnScar?.(actor.x + Math.sin(actor.yaw) * 4.0, actor.z + Math.cos(actor.yaw) * 4.0, actor.yaw, 5.2, 'crater');
    resolver.camera?.addShake(0.75);
    resolver.audio?.playBuildingCrunch?.(0.85, kind === 'monorail_car');
    resolver.onCombatCallout?.('ARCHITECTURE WEAPONIZED!', `Ripped Up ${label} — Press [F / RMB] to Hurl!`, '#ffd86b');
    return true;
  }

  /**
   * Launch the currently held architectural weapon along `aimYaw`!
   * @param {CombatResolver} resolver
   * @param {TitanFighter} actor
   * @param {number} aimYaw
   */
  hurlHeldProp(resolver, actor, aimYaw) {
    const held = this.heldByFighter.get(actor);
    if (!held) return false;
    this.heldByFighter.delete(actor);
    /** @type {any} */ (actor).heldPropKind = '';
    if (held.mesh) held.mesh.visible = false;

    let slot = this.thrown.find((t) => !t.active);
    if (!slot) slot = this.thrown[0];

    const sinY = Math.sin(aimYaw);
    const cosY = Math.cos(aimYaw);
    const spd = held.kind === 'monorail_car' ? 54 : held.kind === 'street_bus' ? 58 : 50;

    actor.yaw = aimYaw;
    slot.active = true;
    slot.ownerSlot = actor.slot;
    slot.kind = held.kind;
    slot.x = actor.x + sinY * (6.2 * TITAN_SCALE);
    slot.y = 12.8 * TITAN_SCALE;
    slot.z = actor.z + cosY * (6.2 * TITAN_SCALE);
    slot.vx = sinY * spd;
    slot.vy = 4.5;
    slot.vz = cosY * spd;
    slot.rotX = 0;
    slot.rotY = aimYaw;
    slot.age = 0;

    if (slot.mesh && this.geos && this.mats) {
      slot.mesh.geometry = this.geos[held.kind];
      slot.mesh.material = this.mats[held.kind];
      slot.mesh.scale.setScalar(TITAN_SCALE * 0.96);
      slot.mesh.position.set(slot.x, slot.y, slot.z);
      slot.mesh.visible = true;
    }

    actor.hitShudder = 0.65;
    resolver.camera?.addShake(0.95);
    resolver.audio?.playRoar?.(actor.spec.id, 0.85);
    resolver.onCombatCallout?.('HURLED CITY WEAPON!', `${actor.spec.name} Launched ${held.label}!`, '#ffb84d');
    return true;
  }

  /**
   * Step held weapon attachment transforms, flying hurled vehicles/debris, Wall-Splat triggers, & Toppling Tower Avalanches!
   * @param {CombatResolver} resolver
   * @param {TitanFighter[]} fighters
   * @param {number} dt
   */
  update(resolver, fighters, dt) {
    // 1. Sync held 3D prop meshes onto each carrier's right hand joint (or drop if toppled/KO'd/clinched)
    for (const [carrier, held] of this.heldByFighter.entries()) {
      if (!carrier.isAlive || carrier.phase === 'toppled' || carrier.phase === 'clinch' || carrier.phase === 'grapple') {
        if (held.mesh) held.mesh.visible = false;
        /** @type {any} */ (carrier).heldPropKind = '';
        this.heldByFighter.delete(carrier);
        continue;
      }
      if (held.mesh) {
        const handR = carrier.rig?.joints?.handR;
        if (handR) {
          carrier.rig.root.updateMatrixWorld(true);
          handR.getWorldPosition(_handPos);
          held.mesh.position.set(_handPos.x, _handPos.y + 1.4, _handPos.z);
        } else {
          held.mesh.position.set(
            carrier.x + Math.cos(carrier.yaw) * 4.2 * TITAN_SCALE,
            11.5 * TITAN_SCALE,
            carrier.z - Math.sin(carrier.yaw) * 4.2 * TITAN_SCALE
          );
        }
        held.mesh.rotation.set(0.25, carrier.yaw + 0.4, 0.18);
      }
    }

    // 2. Step flying hurled architectural projectiles!
    for (const p of this.thrown) {
      if (!p.active) continue;
      p.age += dt;
      p.vy -= 26 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rotX += 5.5 * dt;

      if (p.mesh) {
        p.mesh.position.set(p.x, Math.max(1.0, p.y), p.z);
        p.mesh.rotation.set(p.rotX, p.rotY, p.rotX * 0.4);
      }

      const caster = fighters.find((f) => f.slot === p.ownerSlot) || fighters[0];
      /** @type {TitanFighter | null} */
      let hitFighter = null;
      for (const f of fighters) {
        if (f.slot === p.ownerSlot || !f.isAlive) continue;
        if (Math.hypot(f.x - p.x, f.z - p.z) <= f.spec.radius + 3.2 * TITAN_SCALE && p.y <= 21 * TITAN_SCALE) {
          hitFighter = f;
          break;
        }
      }

      if (hitFighter || p.y <= 1.1 || p.age > 2.1) {
        p.active = false;
        if (p.mesh) p.mesh.visible = false;
        const dmg = p.kind === 'monorail_car' ? 168 : p.kind === 'street_bus' ? 148 : 136;
        const bal = p.kind === 'monorail_car' ? 54 : 44;
        const spd = Math.hypot(p.vx, p.vz) || 1;
        const nx = p.vx / spd;
        const nz = p.vz / spd;

        if (hitFighter) {
          const res = hitFighter.receiveHit({
            damage: dmg,
            armorDamage: 128,
            balanceDamage: bal,
            knockX: nx * 24,
            knockZ: nz * 24,
            attackerX: caster.x,
            attackerZ: caster.z,
            clockTime: resolver.clockTime,
          });
          if (res.finalDamage > 0) caster.damageDealt = (caster.damageDealt || 0) + res.finalDamage;
          caster.boil = clamp(caster.boil + 18 * TUNE.boilMul, 0, 100);
        }

        resolver.city?.damageArea?.(p.x, p.z, 7.2, 3, 115);
        resolver.fx?.spawnScar?.(p.x, p.z, p.rotY, 7.2, 'crater');
        resolver.fx?.dustPlume?.(p.x, p.z, 14, 14.0);
        resolver._emitImpact(p.x, Math.max(2.5, p.y), p.z, 0.14, 1.55, 0xffc864, nx, nz);
        resolver.audio?.playBuildingCrunch?.(1.0, p.kind !== 'concrete_slab');
        resolver.audio?.playImpact?.(1.05, 'heavy');
      }
    }

    // 3. #6 Directional Toppling Skyscraper Avalanches: when a Tier-2/3 building collapses, crush nearby Titans in its fall zone!
    if (resolver.city?.buildings) {
      for (const bld of resolver.city.buildings) {
        if (!bld.destroyed || this._collapsedAvalancheSeen.has(bld)) continue;
        this._collapsedAvalancheSeen.add(bld);
        if (bld.tier < 2) continue;

        const crushRad = Math.max(bld.w, bld.d) * 0.65 + 7.5 * TITAN_SCALE;
        for (const f of fighters) {
          if (!f.isAlive || f.phase === 'power_victim') continue;
          const dx = f.x - bld.x;
          const dz = f.z - bld.z;
          const d = Math.hypot(dx, dz);
          if (d <= crushRad) {
            const nx = d > 0.1 ? dx / d : 1;
            const nz = d > 0.1 ? dz / d : 0;
            const avDmg = bld.tier === 3 ? 96 : 62;
            f.receiveHit({
              damage: avDmg,
              armorDamage: 85,
              balanceDamage: bld.tier === 3 ? 42 : 28,
              knockX: nx * 16,
              knockZ: nz * 16,
              attackerX: bld.x,
              attackerZ: bld.z,
              clockTime: resolver.clockTime,
              unblockable: true,
            });
            resolver.onCombatCallout?.('SKYSCRAPER AVALANCHE!', `${f.spec.name} Buried Under Falling High-Rise!`, '#ffa94d');
          }
        }
      }
    }
  }
}

/**
 * #6 Check & trigger a True Building Wall-Splat when a knocked-back Titan slams into a standing building facade!
 * @param {CombatResolver} resolver
 * @param {TitanFighter} f
 * @param {number} knockSpeed
 * @param {number} shiftX
 * @param {number} shiftZ
 * @param {KB.Building | null} hitBuilding
 */
export function checkFighterBuildingWallSplat(resolver, f, knockSpeed, shiftX, shiftZ, hitBuilding) {
  if (!f.isAlive || knockSpeed < 14.5 || f.wallSplatTimer > 0) return false;
  const shiftMag = Math.hypot(shiftX, shiftZ);
  if (shiftMag < 0.18 && !hitBuilding) return false;

  f.wallSplatTimer = 1.05;
  f.recoilTimer = Math.max(f.recoilTimer, 0.92);
  f.knockVx *= -0.25;
  f.knockVz *= -0.25;
  f.hp = Math.max(1, f.hp - 44);
  f.balance = clamp(f.balance + 34 * TUNE.staggerMul, 0, f.spec.maxBalance);
  f.hitFoldTimer = 0.42;
  f.hitShudder = 1.15;
  f.lastEvent = 'WALL SPLAT!';
  f.hitSeq++;
  f.lastHitPopup = { dmg: 44, outcome: 'soft_spot', mitPct: 0, lateMs: 0, relSigned: 0 };

  if (f.balance >= f.spec.maxBalance && f.phase !== 'toppled') {
    f.triggerTopple(5.5);
  } else if (f.phase !== 'toppled' && f.phase !== 'clinch' && f.phase !== 'grapple') {
    f.phase = 'recovery';
    f.phaseTime = 0;
    f.phaseDur = 1.05;
    f.currentMove = null;
  }

  resolver.fx?.dustPlume?.(f.x, f.z, 12, 13.0);
  resolver.fx?.spawnScar?.(f.x, f.z, f.yaw, 6.2, 'crater');
  resolver.camera?.addShake(1.25);
  resolver.audio?.playBuildingCrunch?.(0.95, true);
  resolver.onCombatCallout?.('HIGH-RISE WALL-SPLAT!', `${f.spec.name} Slammed Into Facade (+34 Posture)!`, '#ff944d');
  return true;
}

/**
 * @param {CombatResolver} resolver
 * @param {TitanFighter} f
 * @param {boolean} [emitSkids=true]
 */
export function resolveFighterCityCollision(resolver, f, emitSkids = true) {
  if (!resolver.city) return;
  const knockSpeed = Math.hypot(f.knockVx, f.knockVz);
  const moveSpeed = Math.hypot(f.vx, f.vz);
  const isToppling = f.phase === 'toppled' && (!f.isAlive || f.phaseTime < 0.95);
  const isAirborne = (f.y || 0) > 0.45;
  const isStaggerFall = knockSpeed > 2.4 || (f.recoilTimer || 0) > 0.05 || (f.contactWeldTimer || 0) > 0;
  const isActiveStrike = f.phase === 'active' && !!f.currentMove && f.currentMove.kind !== 'breath';

  const fa = /** @type {any} */ (f);
  const preVx = f.vx;
  const preVz = f.vz;
  const isCommittedAttack = (f.phase === 'active' || f.phase === 'commit') && !!f.currentMove && f.currentMove.kind !== 'breath';
  const sustainedWallBreach = (fa._tier3PushTimer || 0) >= 0.16;

  // 190,000-ton Kaiju stride physics:
  //  - Normal walking (`moveSpeed > 1.4`) plows effortlessly through all Tier-1 & Tier-2 buildings (`forceTier = 2`).
  //  - Sprinting, Surge Dashing (`heave`), committed attacks, knockback, toppling, or pushing head-on into a tower
  //    for `>= 0.16s` (`sustainedWallBreach`) upgrades to `forceTier = 3` and shears straight through Tier-3 skyscrapers!
  let forceTier = moveSpeed > 1.4 ? 2 : 0;
  if (
    isToppling ||
    knockSpeed > 5.8 ||
    (f.recoilTimer || 0) > 0.12 ||
    isStaggerFall ||
    f.phase === 'heave' ||
    f.momentum >= 0.20 ||
    moveSpeed > f.spec.walkSpeed * 1.12 ||
    isCommittedAttack ||
    sustainedWallBreach
  ) {
    forceTier = 3;
  }
  if (f.phase === 'idle' && (f.momentum >= 0.35 || moveSpeed > f.spec.walkSpeed * 1.2) && (fa.sprintVaultTimer || 0) <= 0 && (f.y || 0) <= 0.1) {
    const pX = f.x + (f.vx / Math.max(1, moveSpeed)) * (8.5 * TITAN_SCALE);
    const pZ = f.z + (f.vz / Math.max(1, moveSpeed)) * (8.5 * TITAN_SCALE);
    for (const bld of resolver.city.buildings || []) {
      if (bld.destroyed) continue;
      if ((bld.tier === 1 || bld.kind === 'monorail_span' || bld.kind === 'monorail_long') && Math.abs(pX - bld.x) <= bld.w * 0.5 + 3.2 && Math.abs(pZ - bld.z) <= bld.d * 0.5 + 3.2) {
        fa.sprintVaultTimer = 0.44;
        break;
      }
    }
  }

  if (emitSkids) {
    if (f.phase === 'heave' && !f.heaveRecovering && Math.random() < 0.42) {
      resolver.fx?.spawnScar?.(f.x, f.z, Math.atan2(f.heaveDirX, f.heaveDirZ), 4.4, 'skid');
      resolver.fx?.dustPlume?.(f.x, f.z, 3, 7.5);
    } else if (knockSpeed > 7.5 && Math.random() < 0.48) {
      resolver.fx?.spawnScar?.(f.x, f.z, Math.atan2(f.knockVx, f.knockVz), 4.8, 'skid');
      resolver.fx?.dustPlume?.(f.x, f.z, 4, 8.5);
    } else if (f.momentum > 0.35 && moveSpeed > 18 && Math.random() < 0.32) {
      resolver.fx?.dustPlume?.(f.x - Math.sin(f.yaw) * 3.0, f.z - Math.cos(f.yaw) * 3.0, 3, 8.0);
    }
  }

  const impactStructDmg = isToppling ? 145 : knockSpeed > 7.5 ? 150 : isStaggerFall ? 85 : isActiveStrike ? 65 : forceTier >= 2 ? 48 : forceTier === 1 ? 24 : 0;
  /** @type {KB.Building | null} */
  let demolished = null;

  if (typeof resolver.city.getCellStandingTopY === 'function') {
    const dirX = knockSpeed > 1.5 ? f.knockVx / knockSpeed : Math.sin(f.yaw);
    const dirZ = knockSpeed > 1.5 ? f.knockVz / knockSpeed : Math.cos(f.yaw);
    const res = enforce3DCityClearance(f, resolver.city, {
      isFalling: isToppling || isAirborne,
      forceTier,
      structDamage: impactStructDmg,
      dirX,
      dirZ,
    });
    if (res.crushed > 0) {
      demolished = res.hitBuilding;
      if ((fa._tier3PushTimer || 0) >= 0.16) fa._tier3PushTimer = 0.28;
    }
    const shiftLen = Math.hypot(res.shiftX, res.shiftZ);
    const intoWallSpd = shiftLen > 0.004 ? -(preVx * (res.shiftX / shiftLen) + preVz * (res.shiftZ / shiftLen)) : 0;
    const pushedAgainstWall = shiftLen > 0.008 && moveSpeed > 2.0 && intoWallSpd > Math.max(1.6, moveSpeed * 0.52);
    if (pushedAgainstWall) {
      fa._tier3PushTimer = Math.min(0.45, (fa._tier3PushTimer || 0) + 1 / 60);
    } else if (res.crushed === 0) {
      fa._tier3PushTimer = Math.max(0, (fa._tier3PushTimer || 0) - 2.0 / 60);
    }
    checkFighterBuildingWallSplat(resolver, f, knockSpeed, res.shiftX, res.shiftZ, res.hitBuilding);
  } else {
    const body = { x: f.x, z: f.z, radius: f.spec.radius };
    demolished = resolver.city.resolveBody(body, Math.max(1, forceTier), impactStructDmg);
    f.x = body.x;
    f.z = body.z;
  }

  if (demolished) {
    f.boil = clamp(f.boil + 3.5 * TUNE.boilMul, 0, 100);
    resolver.camera?.addShake(demolished.tier === 3 ? 1.35 : 0.72);
    resolver.camera?.addKick?.(Math.sin(f.yaw) * 0.42, Math.cos(f.yaw) * 0.42, -0.30, 0.65);
    resolver.audio?.playBuildingCrunch?.(demolished.tier === 3 ? 1.0 : 0.75, true);
    resolver.audio?.playCollapse(demolished.tier === 3 ? 0.85 : 0.52);
    resolver.fx?.dustPlume?.(f.x + Math.sin(f.yaw) * 3.0, f.z + Math.cos(f.yaw) * 3.0, demolished.tier === 3 ? 10 : 6, 10.5);
    // Brief weighty masonry-crunch stride drag (`0.91x` Tier-1/2, `0.84x` Tier-3) instead of jarring hitstop stutter!
    fa.buildingCrunchDragTimer = Math.max(fa.buildingCrunchDragTimer || 0, demolished.tier >= 3 ? 0.18 : 0.12);
    fa.buildingCrunchDragMul = demolished.tier >= 3 ? 0.84 : 0.91;
    if (f.isAlive && knockSpeed > 9 && demolished.tier >= 2 && (f.wallSplatTimer || 0) <= 0.05) {
      const bonus = demolished.tier === 3 ? 85 : 35;
      f.hp = Math.max(1, f.hp - bonus);
      f.wallSplatTimer = 0.5;
      f.hitstopTimer = Math.max(f.hitstopTimer || 0, 0.13 * TUNE.hitstopMul);
      f.balance = clamp(f.balance + 28 * TUNE.staggerMul, 0, f.spec.maxBalance);
      resolver.onCombatCallout?.('SKYSCRAPER WALL-SPLAT!', `-${bonus} Structural Collapse`);
      if (f.balance >= f.spec.maxBalance && f.phase !== 'toppled') {
        f.triggerTopple(4.2);
      }
    }
  }
}

/**
 * @param {CombatResolver} resolver
 * @param {TitanFighter[]} fighters
 */
export function stepPostPoseCityCollisions(resolver, fighters) {
  if (!resolver.city) return;
  const G = resolver.grapple;
  if (G.finisherActive && G.finisherActor && G.finisherVictim) {
    const dx = Math.sin(G.throwStartYaw);
    const dz = Math.cos(G.throwStartYaw);
    const onShift = (/** @type {number} */ sx, /** @type {number} */ sz) => {
      G.pivotX += sx;
      G.pivotZ += sz;
    };
    const rA = enforce3DCityClearance(G.finisherActor, resolver.city, { crushAll: true, dirX: dx, dirZ: dz, partner: G.finisherVictim, onShift });
    const rV = enforce3DCityClearance(G.finisherVictim, resolver.city, { crushAll: true, dirX: dx, dirZ: dz, partner: G.finisherActor, onShift });
    if (rA.crushed + rV.crushed > 0) {
      resolver.camera?.addShake(1.05);
      resolver.audio?.playBuildingCrunch?.(0.94, true);
      resolver.audio?.playCollapse?.(0.78);
    }
  } else if (G.active && G.initiator && G.defender) {
    const cSpd = Math.hypot(G.velX, G.velZ);
    const surging = cSpd > 2.8 || Math.abs(G.angVel) > 0.68;
    const onShift = (/** @type {number} */ sx, /** @type {number} */ sz) => {
      G.midX += sx;
      G.midZ += sz;
    };
    const r0 = enforce3DCityClearance(G.initiator, resolver.city, {
      forceTier: surging ? 3 : 0,
      structDamage: surging ? 130 : 0,
      partner: G.defender,
      onShift,
    });
    const r1 = enforce3DCityClearance(G.defender, resolver.city, {
      forceTier: surging ? 3 : 0,
      structDamage: surging ? 130 : 0,
      partner: G.initiator,
      onShift,
    });
    if (r0.crushed + r1.crushed > 0) {
      resolver.camera?.addShake(1.1);
      resolver.audio?.playBuildingCrunch?.(0.92, true);
      resolver.audio?.playCollapse?.(0.8);
    }
  }

  for (const f of fighters) {
    const koToppling = !f.isAlive && f.phase === 'toppled' && (/** @type {any} */ (f).koTime || 0) < 1.8;
    if (!f.isAlive && !koToppling) continue;
    if (G.isLocked && (f === G.initiator || f === G.defender || f === G.finisherActor || f === G.finisherVictim)) continue;
    resolveFighterCityCollision(resolver, f, false);
  }
}
