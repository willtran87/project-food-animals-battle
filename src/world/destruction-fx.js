// @ts-check
/**
 * Material-Matched Fracture Palettes, Building Recoil Wobble, Ballistic Street Props & Objective Demolition Payoffs (`src/world/destruction-fx.js`).
 */
import * as THREE from 'three';
import { TUNE } from '../core/tune.js';
import { clamp } from '../core/util.js';

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();

/** @typedef {{ sparkCols: number[], glassRatio: number, dustCol: number, scarKind: 'crater'|'skid'|'scorch'|'frost_crater'|'acid_burn'|'taro_scorch', lightHex: number }} BuildingMatFx */

/**
 * Resolve material-specific spark colors, glass ratio, ground scar type & light flash hex for any structure kind.
 * @param {string} kind
 * @returns {BuildingMatFx}
 */
export function getBuildingMatFx(kind = '') {
  if (
    kind === 'cloning_vat' ||
    kind === 'geodesic_dome' ||
    kind === 'seed_greenhouse' ||
    kind === 'nutrient_silo' ||
    kind === 'agri_lab' ||
    kind === 'conservatory_rib' ||
    kind === 'nursery_pen'
  ) {
    return {
      sparkCols: [0x66ff9e, 0xa8ffe4, 0x38c878],
      glassRatio: kind === 'nursery_pen' ? 0.05 : 0.40,
      dustCol: 0x62a882,
      scarKind: 'acid_burn',
      lightHex: 0x58ffa8,
    };
  }
  if (kind === 'desalination_tower' || kind === 'cryo_warehouse' || kind === 'seawall_gate') {
    return {
      sparkCols: [0x9ceeff, 0xe8fbff, 0x58c8f8],
      glassRatio: kind === 'seawall_gate' ? 0.06 : 0.35,
      dustCol: 0xb6e8f8,
      scarKind: 'frost_crater',
      lightHex: 0x72eeff,
    };
  }
  if (kind === 'power_substation' || kind === 'ark_umbilical_pylon' || kind === 'radar_mast' || kind === 'skyrail_span') {
    return {
      sparkCols: [0x72f8ff, 0xd896ff, 0xffffff],
      glassRatio: 0.14,
      dustCol: 0x8ea2b8,
      scarKind: 'scorch',
      lightHex: 0x72f8ff,
    };
  }
  if (kind === 'broiler_gantry' || kind === 'container_stack' || kind === 'transit_shed' || kind === 'proto_warframe_turret' || kind === 'ark_train_loader' || kind === 'gantry_crane' || kind === 'harbor_lighthouse' || kind === 'suspension_pylon') {
    return {
      sparkCols: [0xffb848, 0xff5a28, 0xffe488],
      glassRatio: 0.04,
      dustCol: 0x7a767c,
      scarKind: 'scorch',
      lightHex: 0xffa43c,
    };
  }
  if (kind === 'pagoda_tower' || kind === 'market_hall' || kind === 'tea_vat_pavilion' || kind === 'torii_gate' || kind === 'floating_teahouse' || kind === 'neon_diner') {
    return {
      sparkCols: [0xffc660, 0xd84434, 0xffe8a2],
      glassRatio: 0.08,
      dustCol: 0xc29868,
      scarKind: kind === 'tea_vat_pavilion' ? 'taro_scorch' : 'scorch',
      lightHex: kind === 'tea_vat_pavilion' ? 0xc864ff : 0xffbc48,
    };
  }
  const hasCurtainGlass = kind.includes('glass') || kind.includes('skyscraper') || kind === 'corner_retail';
  return {
    sparkCols: hasCurtainGlass ? [0xb4e6ff, 0xffffff, 0xb2a89c] : [0xc8bea8, 0xa29a8c, 0xffe296],
    glassRatio: hasCurtainGlass ? 0.30 : 0.02,
    dustCol: 0xb8b2a8,
    scarKind: 'crater',
    lightHex: 0xffc864,
  };
}

/**
 * Trigger a brief structural recoil wobble on a struck standing building/objective (`0` overhead once settled).
 * @param {any} bld
 * @param {number} dirX
 * @param {number} dirZ
 * @param {number} [power=1.0]
 */
export function triggerBuildingRecoil(bld, dirX, dirZ, power = 1.0) {
  if (!bld?.mesh || bld.destroyed) return;
  const len = Math.hypot(dirX, dirZ) || 1;
  bld._recoilT = 0.22;
  bld._recoilX = (dirX / len) * Math.min(1.6, 0.72 * power);
  bld._recoilZ = (dirZ / len) * Math.min(1.6, 0.72 * power);
  bld.mesh.matrixAutoUpdate = true;
}

/**
 * Step active building recoil wobbles and restore `matrixAutoUpdate = false` when settled.
 * @param {any[]} buildings
 * @param {number} dt
 */
export function stepBuildingRecoils(buildings, dt) {
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (!(b._recoilT > 0)) continue;
    b._recoilT = Math.max(0, b._recoilT - dt);
    if (b._recoilT <= 0) {
      b.mesh.position.set(b.x, 0, b.z);
      b.mesh.rotation.set(0, 0, 0);
      b.mesh.updateMatrix();
      b.mesh.matrixAutoUpdate = false;
      continue;
    }
    const env = b._recoilT / 0.22;
    const osc = Math.sin((1 - env) * 28.0) * env;
    b.mesh.position.set(b.x + (b._recoilX || 0) * osc * 0.55, 0, b.z + (b._recoilZ || 0) * osc * 0.55);
    b.mesh.rotation.set(-(b._recoilZ || 0) * osc * 0.022, 0, (b._recoilX || 0) * osc * 0.022);
  }
}

/**
 * Launch a crushed street/arena prop along a genuine ballistic trajectory instead of instant flat pancaking.
 * @param {import('./arena-props.js').LivedInProp} p
 * @param {number} srcX @param {number} srcZ
 */
export function launchCrushedPropPhysics(p, srcX, srcZ) {
  const dx = p.x - srcX;
  const dz = p.z - srcZ;
  const len = Math.hypot(dx, dz) || 1;
  const nx = dx / len;
  const nz = dz / len;
  const speed = (p.tier === 0 ? 18 : p.tier === 1 ? 15 : 13) + Math.random() * 11;
  const pa = /** @type {any} */ (p);
  pa._fly = true;
  pa._vx = nx * speed + (Math.random() - 0.5) * 6;
  pa._vy = 8.5 + Math.random() * 9.5;
  pa._vz = nz * speed + (Math.random() - 0.5) * 6;
  pa._y = 0.25;
  pa._rx = 0;
  pa._rz = 0;
  pa._wx = (Math.random() - 0.5) * 11;
  pa._wz = (Math.random() - 0.5) * 11;
  pa._restT = 0;
}

/**
 * Step all airborne flying crushed props, updating only dirty `propInsts` tiers (`+0` idle cost).
 * @param {any[]} streetProps
 * @param {THREE.InstancedMesh[]} propInsts
 * @param {number} dt
 */
export function stepFlyingProps(streetProps, propInsts, dt) {
  const dirty = [false, false, false, false];
  for (let i = 0; i < streetProps.length; i++) {
    const p = streetProps[i];
    if (!p._fly) continue;
    p._vy -= 30 * dt;
    p.x += p._vx * dt;
    p._y += p._vy * dt;
    p.z += p._vz * dt;
    p._rx += p._wx * dt;
    p._rz += p._wz * dt;

    if (p._y <= 0.14) {
      p._y = 0.14;
      if (Math.abs(p._vy) > 4.2 && (p._restT || 0) < 2) {
        p._vy = -p._vy * 0.32;
        p._vx *= 0.58;
        p._vz *= 0.58;
        p._restT = (p._restT || 0) + 1;
      } else {
        p._fly = false;
      }
    }

    const inst = propInsts[p.tier];
    if (inst) {
      _e.set(p._rx, p.yaw + p._rx * 0.35, p._rz);
      _q.setFromEuler(_e);
      const sy = p._fly ? p.scale : p.scale * 0.42;
      _s.set(p.scale, sy, p.scale);
      _m.compose(_p.set(p.x, p._y, p.z), _q, _s);
      inst.setMatrixAt(p.idx, _m);
      dirty[p.tier] = true;
    }
  }
  for (let t = 0; t < 4; t++) {
    if (dirty[t] && propInsts[t]) propInsts[t].instanceMatrix.needsUpdate = true;
  }
}

/**
 * Get campaign-appropriate particle colors when trampling props in ANY of the 11 arenas.
 * @param {string} aid
 * @param {number} tier
 * @returns {{ debKind: string, cols: number[] }}
 */
export function getPropDestructColors(aid, tier) {
  if (aid === 'downtown_bayfront' && tier === 2) return { debKind: 'corner_retail', cols: [0x7ee8ff, 0xffffff, 0xffd24c] };
  if (aid === 'harbor_pier' || aid === 'coastal_agro_port') return { debKind: 'container_stack', cols: [0x6ef4ff, 0xf2b632, 0xffffff] };
  if (aid === 'eden_domes' || aid === 'subterranean_hatchery') return { debKind: 'geodesic_dome', cols: [0x66ff9e, 0xd8ff96, 0x98ffe8] };
  if (aid === 'lantern_market') return { debKind: 'market_hall', cols: [0xffbe3b, 0xff4a3a, 0xfff5e4] };
  if (aid === 'capital_processing_citadel' || aid === 'wasteland_ark_railyard') return { debKind: 'broiler_gantry', cols: [0xff9a38, 0xff5228, 0x726e76] };
  if (aid === 'green_ark_blastgates') return { debKind: 'cryo_warehouse', cols: [0xa6e8ff, 0xffffff, 0x60c0f0] };
  return { debKind: 'corner_retail', cols: [0xc8b48a, 0xffb848, 0x9ad8f6] };
}

/**
 * Full high-impact payoff when a Campaign Objective or Key Structure crosses demolition threshold:
 * shockwave, flash, world light, hitSlow pulse, material shards, enemy knockback stagger, +Boil/+Stamina & HUD popup.
 * @param {any} g
 * @param {any} bld
 * @param {string} label
 * @param {number} [hex]
 */
export function emitObjectiveDemolishedPayoff(g, bld, label, hex) {
  if (!g || !bld || bld._objDone) return;
  bld._objDone = true;
  const fx = getBuildingMatFx(bld.kind);
  const colHex = hex ?? fx.lightHex;
  const rad = Math.max(bld.w, bld.d) * 0.65 + 7.0;

  g.city?.ruinFx?.register?.(bld.x, bld.z, bld.kind, rad * 0.55);
  g.fx?.ring?.(bld.x, bld.z, 2.2, rad + 6.5, colHex, 0.58);
  g.fx?.ring?.(bld.x, bld.z, 1.2, rad * 0.72, 0xffffff, 0.34);
  g.fx?.burst?.(bld.x, Math.max(4.5, bld.h * 0.42), bld.z, {
    count: 22,
    colors: [...fx.sparkCols, 0xffffff],
    speed: 22,
    size: 0.72,
    life: 0.62,
  });
  g.fx?.dustPlume?.(bld.x, bld.z, 10, 12.5);
  g.fx?.spawnScar?.(bld.x, bld.z, 0, Math.min(9.5, rad * 0.58), fx.scarKind);

  g.pixel?.pulseWorldLight?.(bld.x, Math.max(6, bld.h * 0.45), bld.z, colHex, 2.6);
  g.pixel?.triggerShockwave?.(new THREE.Vector3(bld.x, 4.5, bld.z), 0.032);
  g.pixel?.triggerFlash?.(0.11, colHex);
  g.soulsCam?.addShake?.(1.18);
  g.soulsCam?.addKick?.(0, 0, -0.75, 2.2);
  if (g.resolver) {
    g.resolver.hitSlowDur = 0.14;
    g.resolver.hitSlowTimer = Math.max(g.resolver.hitSlowTimer || 0, 0.14);
  }
  g.audio?.playObjectiveDemolished?.(bld.kind, bld.x, bld.z);

  const breakerSlot = typeof bld._lastBreakerSlot === 'number' && bld._lastBreakerSlot >= 0 ? bld._lastBreakerSlot : 0;
  const breaker = g.activeRoster?.find((/** @type {any} */ f) => f.slot === breakerSlot) || g.player;
  if (breaker?.isAlive) {
    breaker.boil = clamp((breaker.boil || 0) + 14 * TUNE.boilMul, 0, 100);
    breaker.stamina = Math.min(breaker.spec.maxStamina, (breaker.stamina || 0) + 22);
  }
  g.hud?.world?.spawnStructPopup?.(bld.x, Math.max(7.5, bld.h * 0.55), bld.z, label, colHex);
  g.hud?.recordDemolitionEvent?.(1);

  for (const r of g.activeRoster || []) {
    if (!r.isAlive || r.slot === breakerSlot) continue;
    const dx = r.x - bld.x;
    const dz = r.z - bld.z;
    const d = Math.hypot(dx, dz);
    if (d <= rad + r.spec.radius) {
      const dd = d || 1;
      r.receiveHit?.({
        damage: 28,
        armorDamage: 24,
        balanceDamage: 26,
        knockX: (dx / dd) * 14,
        knockZ: (dz / dd) * 14,
        attackerX: bld.x,
        attackerZ: bld.z,
        clockTime: g.resolver?.clockTime || 0,
      });
    }
  }
}

/**
 * Shared projectile/fissure city strike with material destruction audio, shake & +Boil reward.
 * @param {any} resolver @param {any[]} fighters @param {number} ownerSlot
 * @param {number} x @param {number} y @param {number} z @param {number} rad @param {number} dmg
 * @param {number} dx @param {number} dz @param {number} boilGain
 */
export function applyProjectileCityStrike(resolver, fighters, ownerSlot, x, y, z, rad, dmg, dx, dz, boilGain) {
  if (!resolver.city) return;
  if (typeof resolver.city.strikeBuildingAt === 'function') {
    const hit = resolver.city.strikeBuildingAt(x, y, z, rad, 2, dmg, dx, dz, ownerSlot);
    if (hit.hits > 0) {
      resolver.audio?.playMaterialDestruction?.(hit.matKind || 'concrete', hit.breached > 0 ? 0.85 : 0.6, x, z);
      if (hit.breached > 0) {
        resolver.audio?.playCollapse?.(0.55);
        resolver.camera?.addShake?.(0.45);
        const mc = fighters.find((f) => f.slot === ownerSlot);
        if (mc?.isAlive) mc.boil = clamp(mc.boil + boilGain, 0, 100);
      }
    }
  } else {
    resolver.city.damageArea(x, z, rad, 2, dmg, ownerSlot);
  }
}

const THROW_OBJ_KINDS = new Set([
  'seawall_gate', 'desalination_tower', 'cloning_vat', 'suspension_pylon',
  'power_substation', 'nursery_pen', 'ark_train_loader', 'proto_warframe_turret',
  'ark_umbilical_pylon', 'radar_mast', 'mock_block', 'broiler_gantry',
]);

/** @param {any} city @param {number} vx @param {number} vz @param {number} [maxD=21.5] */
export function pickBestThrowLandmark(city, vx, vz, maxD = 21.5) {
  if (!city?.buildings) return null;
  let best = null;
  let bestScore = -1e9;
  for (const b of city.buildings) {
    if (b.destroyed) continue;
    const d = Math.hypot(b.x - vx, b.z - vz);
    if (d > maxD + Math.max(b.w, b.d) * 0.45) continue;
    const score = (b.volatileKind ? 32 : 0) + (THROW_OBJ_KINDS.has(b.kind) ? 45 : 0) + (b.tier || 1) * 14 - d;
    if (score > bestScore) { bestScore = score; best = b; }
  }
  return best || city.findNearestIntactBuilding?.(vx, vz, maxD) || null;
}
