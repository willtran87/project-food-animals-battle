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
import { buildPropWeaponGeo } from './arena-weapon-geo.js';
import { isFighterEvading, triggerPerfectEvade } from './tactics.js';

const MAX_THROWN_PROPS = 4;
const _handPos = new THREE.Vector3();

/** @typedef {import('./arena-weapon-geo.js').PropWeaponKind} PropWeaponKind */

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

    /** @type {Array<{ active: boolean, ownerSlot: number, kind: PropWeaponKind, label: string, x: number, y: number, z: number, vx: number, vy: number, vz: number, rotX: number, rotY: number, age: number, mesh: THREE.Mesh | null }>} */
    this.thrown = Array.from({ length: MAX_THROWN_PROPS }, () => ({
      active: false,
      ownerSlot: 0,
      kind: 'concrete_slab',
      label: '',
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
    /** @type {WeakMap<object, number>} */
    this._avalancheWarnCd = new WeakMap();

    if (scene) this._initMeshes(scene);
  }

  /** @param {THREE.Scene} scene */
  _initMeshes(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);

    this.geos = {
      monorail_car: buildPropWeaponGeo('monorail_car'),
      concrete_slab: buildPropWeaponGeo('concrete_slab'),
      street_bus: buildPropWeaponGeo('street_bus'),
      shipping_container: buildPropWeaponGeo('shipping_container'),
      bio_pod: buildPropWeaponGeo('bio_pod'),
      boba_vat: buildPropWeaponGeo('boba_vat'),
      military_truck: buildPropWeaponGeo('military_truck'),
    };
    this.mats = {
      monorail_car: WORLD_TOON,
      concrete_slab: WORLD_TOON,
      street_bus: WORLD_TOON,
      shipping_container: WORLD_TOON,
      bio_pod: WORLD_TOON,
      boba_vat: WORLD_TOON,
      military_truck: WORLD_TOON,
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
    for (const f of this.heldByFighter.keys()) {
      /** @type {any} */ (f).heldPropKind = '';
      /** @type {any} */ (f).heldPropLabel = '';
    }
    this.heldByFighter.clear();
    this._collapsedAvalancheSeen = new WeakSet();
    this._avalancheWarnCd = new WeakMap();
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

    // Don't hijack `[F]` if a living rival is right inside melee clinch grab range (`<= 18.5u`)!
    for (const o of opponents) {
      if (!o || o === actor || !o.isAlive) continue;
      if (Math.hypot(o.x - actor.x, o.z - actor.z) <= 18.5) {
        return false;
      }
    }

    // Check what biome structure or lived-in prop is within reach of the Titan!
    /** @type {PropWeaponKind} */
    let kind = 'concrete_slab';
    const aid = resolver.city?.arenaId || 'downtown_bayfront';
    let label =
      aid === 'harbor_pier' || aid === 'coastal_agro_port'
        ? 'SEAWALL CONCRETE BLOCK'
        : aid === 'eden_domes'
          ? 'MARBLE CONSERVATORY COLUMN'
          : aid === 'lantern_market'
            ? 'CARVED PAGODA STONE BLOCK'
            : aid === 'atoll_proving_ground'
              ? 'CIVIL-DEFENSE TARGET SLAB'
              : aid === 'subterranean_hatchery'
                ? 'CRACKED BASALT VAT CASING'
                : aid === 'dmz_strait_bridge'
                  ? 'SUSPENSION BRIDGE GIRDER'
                  : aid === 'capital_processing_citadel'
                    ? 'CAST-IRON BROILER BEAM'
                    : aid === 'wasteland_ark_railyard'
                      ? 'ARMORED RAIL TIE BLOCK'
                      : aid === 'green_ark_blastgates'
                        ? 'GRANITE VAULT BLAST-SLAB'
                        : 'REINFORCED CONCRETE SLAB';
    const city = resolver.city;
    if (city) {
      const nearMono = city.buildings?.find(
        (b) =>
          (b.kind === 'monorail_span' || b.kind === 'monorail_long' || b.kind === 'skyrail_span') &&
          Math.hypot(b.x - actor.x, b.z - actor.z) < 28
      );
      const nearCar = city.streetProps?.find(
        (p) => !p.crushed && p.kind === 'car' && Math.hypot(p.x - actor.x, p.z - actor.z) < 16
      );
      if (aid === 'downtown_bayfront' && (nearMono || Math.abs(actor.z - -38) < 12.5 || Math.abs(actor.z - -19.8) < 11.5)) {
        kind = 'monorail_car';
        label = 'ELEVATED MONORAIL TRAIN CAR';
      } else if (nearCar) {
        if (aid === 'harbor_pier' || aid === 'coastal_agro_port') {
          kind = 'shipping_container';
          label = 'PORT CARGO CONTAINER';
        } else if (aid === 'eden_domes' || aid === 'subterranean_hatchery') {
          kind = 'bio_pod';
          label = aid === 'eden_domes' ? 'AUTONOMOUS BIO-SPECIMEN POD' : 'HATCHERY CRYO-BIO POD';
        } else if (aid === 'lantern_market') {
          kind = 'boba_vat';
          label = 'NIGHT-MARKET BOBA BOILER VAT';
        } else if (
          aid === 'dmz_strait_bridge' ||
          aid === 'atoll_proving_ground' ||
          aid === 'capital_processing_citadel' ||
          aid === 'wasteland_ark_railyard' ||
          aid === 'green_ark_blastgates'
        ) {
          kind = 'military_truck';
          label = aid === 'wasteland_ark_railyard' || aid === 'green_ark_blastgates' ? 'ARK SEED-STOCK HAULER' : 'ARMORED MILITARY CONVOY TRUCK';
        } else {
          kind = 'street_bus';
          label = 'DOWNTOWN TRANSIT BUS';
        }
        city.crushStreetPropsAt?.(nearCar.x, nearCar.z, 1.8);
      } else {
        const nearBld = city.buildings?.find(
          (b) => !b.destroyed && Math.hypot(b.x - actor.x, b.z - actor.z) <= Math.max(b.w, b.d) * 0.5 + 14.5
        );
        if (!nearBld && Math.hypot(actor.x, actor.z) < 9.5) return false;
        if (nearBld) {
          if (nearBld.kind === 'container_stack' || nearBld.kind === 'desalination_tower' || nearBld.kind === 'seawall_gate' || nearBld.kind === 'ark_train_loader') {
            kind = 'shipping_container';
            label = nearBld.kind === 'container_stack' ? '20-TON ISO SHIPPING CONTAINER' : 'CRYO-REINFORCED CASING';
          } else if (nearBld.kind === 'geodesic_dome' || nearBld.kind === 'seed_greenhouse' || nearBld.kind === 'cloning_vat') {
            kind = 'bio_pod';
            label = 'BIO-GLASS SPECIMEN VAT';
          } else if (nearBld.kind === 'tea_vat_pavilion' || nearBld.kind === 'floating_teahouse' || nearBld.kind === 'broiler_gantry') {
            kind = 'boba_vat';
            label = nearBld.kind === 'broiler_gantry' ? 'MOLTEN BROILER CAULDRON' : 'COPPER BOBA BOILER VAT';
          } else if (nearBld.kind === 'radar_mast' || nearBld.kind === 'suspension_pylon' || nearBld.kind === 'ark_umbilical_pylon') {
            kind = 'monorail_car';
            label = 'ENERGIZED CONDUIT GIRDER';
          }
          city.damageBuilding?.(nearBld, 36, Math.sin(actor.yaw), Math.cos(actor.yaw), actor.x, actor.z, actor.slot);
        }
      }
    }

    const mesh = this._heldPool ? this._heldPool[actor.slot % this._heldPool.length] : null;
    if (mesh && this.geos && this.mats) {
      mesh.geometry = this.geos[kind];
      mesh.material = this.mats[kind];
      mesh.scale.setScalar(TITAN_SCALE * (kind === 'concrete_slab' ? 1.1 : 0.96));
      mesh.visible = true;
    }
    this.heldByFighter.set(actor, { kind, mesh, label });
    /** @type {any} */ (actor).heldPropKind = kind;
    /** @type {any} */ (actor).heldPropLabel = label;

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
    /** @type {any} */ (actor).heldPropLabel = '';
    if (held.mesh) held.mesh.visible = false;

    let slot = this.thrown.find((t) => !t.active);
    if (!slot) slot = this.thrown[0];

    const sinY = Math.sin(aimYaw);
    const cosY = Math.cos(aimYaw);
    const spd =
      held.kind === 'monorail_car' || held.kind === 'shipping_container'
        ? 54
        : held.kind === 'street_bus' || held.kind === 'military_truck' || held.kind === 'boba_vat'
          ? 56
          : 50;

    actor.yaw = aimYaw;
    slot.active = true;
    slot.ownerSlot = actor.slot;
    slot.kind = held.kind;
    slot.label = held.label;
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
    /** @type {any} */ (actor)._propThrowTimer = 0.36;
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
        /** @type {any} */ (carrier).heldPropLabel = '';
        this.heldByFighter.delete(carrier);
        resolver.fx?.dustPlume?.(carrier.x, carrier.z, 6, 8.5);
        resolver.fx?.spawnScar?.(carrier.x, carrier.z, carrier.yaw, 4.2, 'crater');
        resolver.camera?.addShake?.(0.45);
        resolver.audio?.playMaterialDestruction?.('concrete', 0.72, carrier.x, carrier.z);
        continue;
      }
      if (held.mesh) {
        const handR = carrier.rig?.joints?.handR;
        const sinY = Math.sin(carrier.yaw);
        const cosY = Math.cos(carrier.yaw);
        const rX = -cosY;
        const rZ = sinY;
        const isCompact = held.kind === 'concrete_slab' || held.kind === 'bio_pod' || held.kind === 'boba_vat';
        const isUpright = held.kind === 'bio_pod' || held.kind === 'boba_vat';
        if (handR) {
          carrier.rig.root.updateMatrixWorld(true);
          handR.getWorldPosition(_handPos);
          held.mesh.position.set(
            _handPos.x + rX * (isCompact ? 1.08 : 1.15) * TITAN_SCALE + sinY * 0.72 * TITAN_SCALE,
            _handPos.y + (isUpright ? 1.56 : isCompact ? 1.32 : 1.45) * TITAN_SCALE,
            _handPos.z + rZ * (isCompact ? 1.08 : 1.15) * TITAN_SCALE + cosY * 0.72 * TITAN_SCALE
          );
        } else {
          held.mesh.position.set(
            carrier.x + rX * 4.2 * TITAN_SCALE,
            11.5 * TITAN_SCALE,
            carrier.z + rZ * 4.2 * TITAN_SCALE
          );
        }
        held.mesh.rotation.set(isUpright ? 0.08 : 0.14, carrier.yaw + (isCompact ? 0.45 : Math.PI * 0.42), -0.18);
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
        if (resolver.campaignMode && p.ownerSlot > 0 && f.slot > 0) continue;
        if (Math.hypot(f.x - p.x, f.z - p.z) <= f.spec.radius + 3.2 * TITAN_SCALE && p.y <= 21 * TITAN_SCALE) {
          if (isFighterEvading(f)) {
            triggerPerfectEvade(resolver, f, caster, p.label || 'Hurled Prop');
            continue;
          }
          hitFighter = f;
          break;
        }
      }
      // Also collide hurled props with enemy Minions & tall intact buildings mid-flight!
      let hitMinion = null;
      const minMgr = /** @type {any} */ (resolver).minions;
      if (!hitFighter && minMgr?.pool) {
        for (const m of minMgr.pool) {
          if (!m.isAlive || (caster && m.owner === caster)) continue;
          if (Math.hypot(m.x - p.x, m.z - p.z) <= m.spec.radius + 2.8 && p.y <= 13.5) {
            hitMinion = m;
            break;
          }
        }
      }
      let hitBld = false;
      if (!hitFighter && !hitMinion && p.age > 0.14 && resolver.city?.buildings) {
        const getTopY = resolver.city.getCellStandingTopY;
        for (const b of resolver.city.buildings) {
          if (b.destroyed || p.y > b.h + 1.5) continue;
          if (Math.abs(p.x - b.x) >= b.w * 0.5 + 2.2 || Math.abs(p.z - b.z) >= b.d * 0.5 + 2.2) continue;
          for (const c of b.cells || []) {
            if (c.stage >= 3) continue;
            const topY = getTopY ? getTopY.call(resolver.city, b, c) : b.h;
            if (topY > 0.5 && p.y <= topY + 1.4 && Math.abs(p.x - c.x) < c.hw + 1.8 && Math.abs(p.z - c.z) < c.hd + 1.8) {
              hitBld = true;
              break;
            }
          }
          if (hitBld) break;
        }
      }

      if (hitFighter || hitMinion || hitBld || p.y <= 1.1 || p.age > 2.1) {
        p.active = false;
        if (p.mesh) p.mesh.visible = false;
        const isHeavy = p.kind === 'monorail_car' || p.kind === 'shipping_container';
        const isMed = p.kind === 'street_bus' || p.kind === 'military_truck' || p.kind === 'boba_vat';
        const dmg = isHeavy ? 168 : isMed ? 148 : 136;
        const bal = isHeavy ? 54 : 44;
        const spd = Math.hypot(p.vx, p.vz) || 1;
        const nx = p.vx / spd;
        const nz = p.vz / spd;

        if (hitMinion) {
          hitMinion.receiveHit({ damage: 155, knockX: nx * 16, knockZ: nz * 16, attackerTitan: caster });
        }
        if (hitFighter) {
          const armorDmg = p.kind === 'concrete_slab' ? 168 : 128;
          const extraBal = p.kind === 'street_bus' ? 26 : 0;
          const res = hitFighter.receiveHit({
            damage: dmg,
            armorDamage: armorDmg,
            balanceDamage: bal + extraBal,
            knockX: nx * (p.kind === 'street_bus' ? 30 : 24),
            knockZ: nz * (p.kind === 'street_bus' ? 30 : 24),
            attackerX: caster.x,
            attackerZ: caster.z,
            clockTime: resolver.clockTime,
          });
          if (res.finalDamage > 0) caster.damageDealt = (caster.damageDealt || 0) + res.finalDamage;
          caster.boil = clamp(caster.boil + 18 * TUNE.boilMul, 0, 100);
        }

        resolver.city?.damageArea?.(p.x, p.z, 7.2, 3, 115, p.ownerSlot);
        resolver.fx?.spawnScar?.(p.x, p.z, p.rotY, 7.2, p.kind === 'military_truck' ? 'scorch' : 'crater');
        resolver.fx?.dustPlume?.(p.x, p.z, 14, 14.0);
        const lbl = p.label || '';
        if (p.kind === 'boba_vat' || lbl.includes('BOBA BOILER')) {
          resolver.hazards?.spawn('tapioca', p.x, p.z, 6.8, 11.0, p.ownerSlot);
        } else if (p.kind === 'bio_pod' || lbl.includes('BIO-GLASS')) {
          resolver.hazards?.spawn('mint_acid', p.x, p.z, 6.6, 10.5, p.ownerSlot);
        } else if (p.kind === 'shipping_container' || lbl.includes('CRYO') || lbl.includes('SHIPPING CONTAINER')) {
          resolver.hazards?.spawn('frost', p.x, p.z, 6.8, 10.5, p.ownerSlot);
        } else if (p.kind === 'military_truck') {
          resolver.hazards?.spawn('butter', p.x, p.z, 7.0, 10.5, p.ownerSlot);
          resolver.fx?.burst?.(p.x, 3.2, p.z, { count: 14, colors: [0xff9830, 0xffe46c, 0xff4c24], speed: 18, size: 0.62, life: 0.52 });
        } else if (p.kind === 'monorail_car') {
          resolver.fx?.ring?.(p.x, p.z, 2.0, 14.5, 0x6ef4ff, 0.45);
          resolver.pixel?.pulseWorldLight?.(p.x, 6.5, p.z, 0x6ef4ff, 1.35);
          if (caster?.isAlive) caster.boil = clamp(caster.boil + 10 * TUNE.boilMul, 0, 100);
        }
        resolver._emitImpact(p.x, Math.max(2.5, p.y), p.z, 0.14, 1.55, 0xffc864, nx, nz, caster, hitFighter);
        resolver.audio?.playMaterialDestruction?.(p.kind === 'bio_pod' ? 'bio_vat' : p.kind === 'military_truck' ? 'steel' : p.kind === 'concrete_slab' ? 'concrete' : 'glass', 1.0, p.x, p.z);
        resolver.audio?.playImpact?.(1.05, 'heavy');
      }
    }

    // 3. #6 Directional Toppling Skyscraper Avalanches: pre-collapse amber danger ring + synchronous collapse crush!
    if (resolver.city?.buildings) {
      for (const bld of resolver.city.buildings) {
        const bldAny = /** @type {any} */ (bld);
        if (bld.tier < 2 || bldAny._brokenByWalk) continue;
        const crushRad = Math.max(bld.w, bld.d) * 0.65 + 7.5 * TITAN_SCALE;

        if (!bld.destroyed) {
          if (bld.damaged && bld.cells?.some((/** @type {any} */ c) => c.stage >= 2)) {
            const lastW = this._avalancheWarnCd.get(bld) ?? -99;
            if (resolver.clockTime - lastW >= 0.95) {
              const near = fighters.some(
                (f) => f.isAlive && f.slot !== bldAny._lastBreakerSlot && Math.hypot(f.x - bld.x, f.z - bld.z) <= crushRad + 16
              );
              if (near) {
                this._avalancheWarnCd.set(bld, resolver.clockTime);
                resolver.fx?.ring?.(bld.x, bld.z, crushRad * 0.45, crushRad * 1.05, 0xffaa44, 0.72);
              }
            }
          }
          continue;
        }
        if (this._collapsedAvalancheSeen.has(bld)) continue;
        this._collapsedAvalancheSeen.add(bld);
        const c0 = bld.cells?.[0];
        const ax = bld.x + (c0?.leanX || 0) * 3.5;
        const az = bld.z + (c0?.leanZ || 0) * 3.5;
        resolver.fx?.ring?.(ax, az, 2.0, crushRad * 1.08, 0xffaa44, 0.56);
        resolver.fx?.ring?.(ax, az, 1.2, crushRad * 0.72, 0xffe088, 0.4);
        resolver.fx?.spawnScar?.(ax, az, 0, Math.min(9.5, crushRad * 0.52), 'crater');
        resolver.fx?.dustPlume?.(ax, az, 14, 14.0);
        resolver.pixel?.pulseWorldLight?.(ax, 7.5, az, 0xffaa44, 1.65);
        resolver.camera?.addShake?.(bld.tier === 3 ? 1.15 : 0.72);
        resolver.audio?.playMaterialDestruction?.(bld.kind, 1.1, ax, az);
        resolver.audio?.playSlabSlam?.(bld.tier, ax, az);

        for (const f of fighters) {
          if (!f.isAlive || f.phase === 'power_victim' || f.slot === bldAny._lastBreakerSlot) continue;
          const dx = f.x - ax;
          const dz = f.z - az;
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
  const isCommittedAttack = (f.phase === 'active' || f.phase === 'commit') && !!f.currentMove && f.currentMove.kind !== 'breath';

  // Unstoppable 190,000-ton Godzilla Stride Physics:
  //  - Any intentional walk, stomp, dash, or attack (`moveSpeed > 1.05`) crushes straight through Tier-1, Tier-2, AND Tier-3
  //    buildings at ANY approach angle (`forceTier = 3`) before solid pushout can clamp velocity!
  //  - Feather-slow idle brush (`moveSpeed <= 1.05`) glides tangentially along intact facades; involuntary high-knockback
  //    launches (`knockSpeed > 9`) still trigger `SKYSCRAPER WALL-SPLAT!` posture & bonus structural damage!
  const intentionalStomp = moveSpeed > 1.05 || f.phase === 'heave' || f.momentum >= 0.12 || isCommittedAttack;
  let forceTier = intentionalStomp ? 3 : 0;
  if (isToppling || knockSpeed > 5.8 || (f.recoilTimer || 0) > 0.12 || isStaggerFall) {
    forceTier = 3;
  }
  // Keep Titans firmly planted on the street (`f.y = 0`) when walking, sprinting, or cruising through any building!
  fa.sprintVaultTimer = 0;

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

  const impactStructDmg =
    isToppling || knockSpeed > 7.5 ? 150 : intentionalStomp ? 135 : isStaggerFall ? 95 : isActiveStrike ? 115 : 0;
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
    }
    checkFighterBuildingWallSplat(resolver, f, knockSpeed, res.shiftX, res.shiftZ, res.hitBuilding);
  } else {
    const body = { x: f.x, z: f.z, radius: f.spec.radius };
    demolished = resolver.city.resolveBody(body, Math.max(1, forceTier), impactStructDmg);
    f.x = body.x;
    f.z = body.z;
  }

  if (demolished) {
    const isCombatSmash = isToppling || knockSpeed > 5.8 || isCommittedAttack || isActiveStrike;
    const demAny = /** @type {any} */ (demolished);
    demAny._lastBreakerSlot = f.slot;
    if (!isCombatSmash) demAny._brokenByWalk = true;
    f.boil = clamp(f.boil + 3.5 * TUNE.boilMul, 0, 100);
    const isPlayer = f.slot === 0;
    if (isCombatSmash) {
      const camMul = isPlayer ? 1.0 : 0.45;
      resolver.camera?.addShake((demolished.tier === 3 ? 1.35 : 0.72) * camMul);
      if (isPlayer) {
        resolver.camera?.addKick?.(Math.sin(f.yaw) * 0.42, Math.cos(f.yaw) * 0.42, -0.26, 0.65);
      }
    } else if (isPlayer) {
      // Grounded horizontal rumble with zero vertical `dy` bounce or zoom-punch when walking through compartments
      resolver.camera?.addShake(demolished.tier === 3 ? 0.42 : 0.24);
      resolver.camera?.addKick?.(Math.sin(f.yaw) * 0.18, Math.cos(f.yaw) * 0.18, 0, 0);
    }
    resolver.audio?.playBuildingCrunch?.(demolished.tier === 3 ? 1.0 : 0.75, true);
    resolver.audio?.playCollapse(demolished.tier === 3 ? 0.85 : 0.52);
    resolver.fx?.dustPlume?.(f.x + Math.sin(f.yaw) * 3.0, f.z + Math.cos(f.yaw) * 3.0, demolished.tier === 3 ? 10 : 6, 10.5);
    // Whisper-light tactile rubble feel (`0.96x` for `0.09s`) so Kaiju bulldoze buildings effortlessly with zero bog-down!
    fa.buildingCrunchDragTimer = Math.max(fa.buildingCrunchDragTimer || 0, 0.09);
    fa.buildingCrunchDragMul = 0.96;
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
