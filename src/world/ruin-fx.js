// @ts-check
/**
 * 0-Draw-Call Living Smoldering Ruins Manager (`src/world/ruin-fx.js`).
 * Tracks up to 14 recently collapsed buildings & bays so destroyed cities breathe with rising soot plumes,
 * HDR blooming embers, crackling electrical arcs (substations/umbilicals/glass towers), and emerald bio-vapor (vats/domes).
 */

import * as THREE from 'three';
import { WORLD_TOON } from '../gfx/build.js';
import { TUNE } from '../core/tune.js';
import { clamp, damp } from '../core/util.js';
import { isCampBldDown } from './campaign-setpieces-geo.js';

const MAX_RUINS = 18;
const _swVec = new THREE.Vector3();

/** Emit story-collapse debris bursts, prop crushes, rubble scatter, world light, seismic pulse, & material-matched slab slam.
 * @param {any} bld @param {any} c @param {number} s @param {1|2} step @param {any} debris @param {any} fx @param {any} [hooks] */
export function emitStoryCollapseFx(bld, c, s, step, debris, fx, hooks) {
  const matFx = getBuildingMatFx(bld.kind);
  if (step === 1) {
    const yNow = bld.h * ((s + 0.4) * 0.25) * (1 - c.tiers[s].p * 0.35);
    debris.spawnArchitecturalDebris(bld.kind, c.x, yNow, c.z, c.hw * 1.4, c.hd * 1.4, c.leanX, c.leanZ, 2, 1);
    hooks?.audio?.playMaterialDestruction?.(bld.kind, 0.55, c.x, c.z);
    return;
  }
  const gx = c.x + c.leanX * 2.1;
  const gz = c.z + c.leanZ * 2.1;
  const slabs = s === 0 || s === 3 ? 3 : 2;
  debris.spawnArchitecturalDebris(bld.kind, gx, 1.8, gz, c.hw * 1.6, c.hd * 1.6, c.leanX, c.leanZ, slabs, 1);
  fx.dustPlume(gx, gz, 4, Math.max(c.hw, c.hd) * 2.5);
  fx.spawnScar?.(gx, gz, 0, Math.max(c.hw, c.hd) * 1.1, matFx.scarKind);
  hooks?.city?.crushStreetPropsAt?.(gx, gz, Math.max(c.hw, c.hd) * 1.45, -1, c.leanX, c.leanZ);
  debris.scatterAt?.(gx, gz, c.leanX, c.leanZ, Math.max(c.hw, c.hd) * 2.0, 0.9);
  hooks?.pixel?.pulseWorldLight?.(gx, 3.2, gz, matFx.lightHex, bld.tier >= 3 ? 1.5 : 0.9);
  if (hooks?.camera?.addDestructionPulse) {
    hooks.camera.addDestructionPulse(gx, gz, bld.tier >= 3 ? 0.52 : 0.26, bld.tier >= 3 ? 0.52 : 0.24, 0, bld.tier >= 3 ? 0.008 : 0.003);
  } else {
    hooks?.camera?.addShake?.(bld.tier >= 3 ? 0.52 : 0.26);
  }
  hooks?.audio?.playSlabSlam?.(bld.tier, gx, gz, bld.kind);
  if (bld.tier >= 3 && (s === 0 || s === 3)) hooks?.pixel?.triggerShockwave?.(_swVec.set(gx, 2.5, gz), 0.022);
  if (s === 0) fx.ring(c.x, c.z, 1.3, Math.max(c.hw, c.hd) * 2.6, matFx.dustCol, 0.55);
}

/** Queue staggered domino chain-detonation arcs into up to 3 intact neighbor structures within 17u (or radial fallback).
 * @param {any} city @param {any} bld @param {number} rad @param {number} dmg @param {number} breakerSlot @param {number} colHex */
export function queueNeighborDominoChain(city, bld, rad, dmg, breakerSlot, colHex) {
  const rq = city?.ruinFx;
  if (rq?.queueChainDetonation && city?.buildings) {
    let queued = 0;
    for (let i = 0; i < city.buildings.length; i++) {
      const nb = city.buildings[i];
      if (!nb || nb === bld || nb.destroyed) continue;
      if (Math.hypot(nb.x - bld.x, nb.z - bld.z) <= 17.0) {
        rq.queueChainDetonation(bld.x, bld.z, nb.x, nb.z, 9.5, dmg, breakerSlot, colHex, 0.2 + queued * 0.14, queued + 2);
        if (++queued >= 3) break;
      }
    }
    if (!queued) rq.queueChainDetonation(bld.x, bld.z, bld.x, bld.z, rad, dmg, breakerSlot, colHex, 0.22, 2);
    return;
  }
  city?.damageArea?.(bld.x, bld.z, rad, 2, dmg, breakerSlot);
}

/** Compute continuous structural integrity [0..1] relative to the 55% Stage-2 demolition threshold.
 * @param {any} bld @returns {number} */
export function getBuildingIntegrity(bld) {
  if (!bld || bld.destroyed) return 0;
  const cells = bld.cells || [];
  if (cells.length > 0) {
    const req = Math.max(1, Math.ceil(cells.length * 0.55));
    let dmgUnits = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (c.stage >= 2) dmgUnits += 1;
      else dmgUnits += (1 - clamp((c.hp || 0) / Math.max(1, c.maxHp || 1), 0, 1)) * 0.85;
    }
    return clamp(1 - dmgUnits / req, 0, 1);
  }
  return clamp((bld.hp || 0) / Math.max(1, bld.maxHp || 100), 0, 1);
}

/** Resolve punchy comic onomatopoeia for building/objective demolitions by material kind.
 * @param {string} [kind=''] @param {string} [fallback='BREACHED!'] */
export function getMaterialComicStamp(kind = '', fallback = 'BREACHED!') {
  if (kind === 'nursery_pen') return 'CAGE-FREE!!';
  if (kind === 'hatchery_manifold') return 'COOLANT-BLOW!!';
  if (kind === 'power_substation' || kind === 'ark_umbilical_pylon' || kind === 'radar_mast' || kind === 'proto_warframe_turret' || kind === 'skyrail_span') return 'KA-ZAP!!';
  if (kind === 'cryo_warehouse' || kind === 'desalination_tower' || kind === 'ark_train_loader' || kind === 'seawall_gate') return 'CRYO-CRACK!!';
  if (kind === 'cloning_vat' || kind === 'geodesic_dome' || kind === 'seed_greenhouse' || kind === 'nutrient_silo' || kind === 'agri_lab') return 'BIO-SHATTER!!';
  if (kind === 'pagoda_tower' || kind === 'market_hall' || kind === 'tea_vat_pavilion' || kind === 'torii_gate' || kind === 'floating_teahouse' || kind === 'world_tree') return 'TIMBER-CRASH!!';
  if (kind === 'broiler_gantry' || kind === 'dragon_wok' || kind === 'gantry_crane') return 'SKRA-KOOM!!';
  return fallback || 'KRA-SHATTER!!';
}

/** Resolve material-specific spark colors, glass ratio, ground scar type & light flash hex.
 * @param {string} kind @returns {{ sparkCols: number[], glassRatio: number, dustCol: number, scarKind: 'crater'|'skid'|'scorch'|'frost_crater'|'acid_burn'|'taro_scorch', lightHex: number }} */
export function getBuildingMatFx(kind = '') {
  if (kind === 'nursery_pen') return { sparkCols: [0xffe266, 0xffffff, 0xc8ccd8], glassRatio: 0.08, dustCol: 0xb8a87a, scarKind: 'crater', lightHex: 0xffe266 };
  if (kind === 'cloning_vat' || kind === 'geodesic_dome' || kind === 'seed_greenhouse' || kind === 'nutrient_silo' || kind === 'agri_lab' || kind === 'conservatory_rib') {
    return { sparkCols: [0x66ff9e, 0xa8ffe4, 0x38c878], glassRatio: 0.40, dustCol: 0x62a882, scarKind: 'acid_burn', lightHex: 0x58ffa8 };
  }
  if (kind === 'desalination_tower' || kind === 'cryo_warehouse' || kind === 'seawall_gate' || kind === 'hatchery_manifold' || kind === 'ark_train_loader') {
    return { sparkCols: [0x62ffda, 0xe8fbff, 0x58c8f8], glassRatio: kind === 'seawall_gate' ? 0.06 : 0.35, dustCol: 0xb6e8f8, scarKind: 'frost_crater', lightHex: kind === 'hatchery_manifold' ? 0x62ffda : 0x72eeff };
  }
  if (kind === 'power_substation' || kind === 'ark_umbilical_pylon' || kind === 'radar_mast' || kind === 'skyrail_span') {
    return { sparkCols: [0x72f8ff, 0xd896ff, 0xffffff], glassRatio: 0.14, dustCol: 0x8ea2b8, scarKind: 'scorch', lightHex: 0x72f8ff };
  }
  if (kind === 'broiler_gantry' || kind === 'container_stack' || kind === 'transit_shed' || kind === 'proto_warframe_turret' || kind === 'gantry_crane' || kind === 'harbor_lighthouse' || kind === 'suspension_pylon') {
    return { sparkCols: [0xffb848, 0xff5a28, 0xffe488], glassRatio: 0.04, dustCol: 0x7a767c, scarKind: 'scorch', lightHex: 0xffa43c };
  }
  if (kind === 'pagoda_tower' || kind === 'market_hall' || kind === 'tea_vat_pavilion' || kind === 'torii_gate' || kind === 'floating_teahouse' || kind === 'neon_diner') {
    return { sparkCols: [0xffc660, 0xd84434, 0xffe8a2], glassRatio: 0.08, dustCol: 0xc29868, scarKind: kind === 'tea_vat_pavilion' ? 'taro_scorch' : 'scorch', lightHex: kind === 'tea_vat_pavilion' ? 0xc864ff : 0xffbc48 };
  }
  const glass = kind.includes('glass') || kind.includes('skyscraper') || kind === 'corner_retail';
  return { sparkCols: glass ? [0xb4e6ff, 0xffffff, 0xb2a89c] : [0xc8bea8, 0xa29a8c, 0xffe296], glassRatio: glass ? 0.30 : 0.02, dustCol: 0xb8b2a8, scarKind: 'crater', lightHex: 0xffc864 };
}

/** Trigger brief structural recoil wobble on a struck building. @param {any} bld @param {number} dirX @param {number} dirZ @param {number} [power=1.0] */
export function triggerBuildingRecoil(bld, dirX, dirZ, power = 1.0) {
  if (!bld?.mesh || bld.destroyed) return;
  const len = Math.hypot(dirX, dirZ) || 1;
  bld._recoilT = 0.22;
  bld._recoilX = (dirX / len) * Math.min(1.6, 0.72 * power);
  bld._recoilZ = (dirZ / len) * Math.min(1.6, 0.72 * power);
  bld.mesh.matrixAutoUpdate = true;
}

/** Step active building recoil wobbles. @param {any[]} buildings @param {number} dt */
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

/** Step falling Harbor Crane / Eden World-Tree tilt and crush rivals beneath its actual fallen crown coords!
 * @param {any} mgr @param {any} mesh @param {number} fallYaw @param {string} flagKey @param {number} hex @param {any[]} roster @param {number} clockTime @param {number} dt */
export function stepFallenCenterpieceCrown(mgr, mesh, fallYaw, flagKey, hex, roster, clockTime, dt) {
  if (!mesh) return;
  if (mesh.rotation.order !== 'YXZ') mesh.rotation.order = 'YXZ';
  if (typeof fallYaw === 'number') mesh.rotation.y = fallYaw;
  if (mesh.rotation.x >= 1.38) return;
  mesh.rotation.x = Math.min(1.4, mesh.rotation.x + dt * 1.55);
  mesh.position.y = Math.max(-2.2, mesh.position.y - dt * 2.0);
  if (mesh.rotation.x >= 1.32 && !mgr[flagKey]) {
    mgr[flagKey] = true;
    const fy = fallYaw || 0;
    const dirX = Math.sin(fy);
    const dirZ = Math.cos(fy);
    const cx = dirX * 22;
    const cz = dirZ * 22;
    const bSlot = flagKey === 'craneCrownLanded' ? (mgr.craneBreakerSlot ?? -1) : (mgr.treeBreakerSlot ?? -1);
    mgr.fx.dustPlume(cx, cz, 14, 15.0);
    mgr.fx.ring(cx, cz, 3.0, 24.0, hex, 0.56);
    mgr.fx.spawnScar?.(cx, cz, fy, 8.5, 'crater');
    mgr.pixel?.triggerShockwave?.(_swVec.set(cx, 2, cz), 0.036);
    mgr.camera?.addDestructionPulse?.(cx, cz, 1.35, 1.15, 2.2, 0.015);
    mgr.fx?.weather?.pulseGust?.(dirX, dirZ, 18);
    mgr.audio?.playSlabSlam?.(3, cx, cz, flagKey === 'craneCrownLanded' ? 'gantry_crane' : 'world_tree');
    mgr.city?.crushStreetPropsAt?.(cx, cz, 13, bSlot, dirX, dirZ);
    mgr.city?.debris?.scatterAt?.(cx, cz, dirX, dirZ, 16, 1.4);
    mgr.city?.damageArea?.(cx, cz, 11.5, 2, 110, bSlot);
    for (const f of roster) {
      if (!f?.isAlive) continue;
      const d = Math.hypot(f.x - cx, f.z - cz);
      if (d <= 11.5 + f.spec.radius) {
        const dd = d || 1;
        f.receiveHit?.({ damage: 56, armorDamage: 32, balanceDamage: 28, knockX: ((f.x - cx) / dd) * 14, knockZ: ((f.z - cz) / dd) * 14, attackerX: cx, attackerZ: cz, clockTime });
      }
    }
    for (const m of mgr._lastMinions || []) {
      if (!m?.isAlive || m.campaignTeam === 'ally' || m.owner?.slot === bSlot) continue;
      const d = Math.hypot(m.x - cx, m.z - cz);
      if (d <= 11.5 + (m.spec?.radius || 2.0)) {
        const dd = d || 1;
        m.receiveHit?.({ damage: 90, knockX: ((m.x - cx) / dd) * 15, knockZ: ((m.z - cz) / dd) * 15 });
      }
    }
  }
}

const LANDMARK_DISTRESS_KINDS = new Set([
  'glass_tower',
  'teal_skyscraper',
  'stepped_artdeco',
  'corner_twin_glass',
  'corner_twin_teal',
  'pagoda_tower',
  'geodesic_dome',
  'container_stack',
  'gantry_crane',
  'agri_lab',
  'market_hall',
  'tea_vat_pavilion',
  'conservatory_rib',
  'hatchery_manifold',
]);

/** Structure kinds that always emit pre-collapse distress even without volatileKind. */
export const DISTRESS_KINDS = new Set([
  'mock_block',
  'radar_mast',
  'seawall_gate',
  'desalination_tower',
  'cloning_vat',
  'suspension_pylon',
  'nursery_pen',
  'test_bunker',
  'ark_umbilical_pylon',
  'proto_warframe_turret',
  'skyrail_span',
  'harbor_lighthouse',
  'torii_gate',
]);

/** @param {string} kind @returns {'elec'|'bio'|'cryo'|'steam'|'furnace'|'fire'} */
function classifyRuin(kind) {
  if (
    kind === 'power_substation' ||
    kind === 'glass_tower' ||
    kind === 'teal_skyscraper' ||
    kind === 'skyrail_span' ||
    kind === 'ark_umbilical_pylon' ||
    kind === 'proto_warframe_turret' ||
    kind === 'suspension_pylon' ||
    kind === 'radar_mast' ||
    kind === 'gantry_crane' ||
    kind === 'harbor_lighthouse' ||
    kind === 'seawall_gate'
  ) {
    return 'elec';
  }
  if (
    kind === 'cryo_warehouse' ||
    kind === 'desalination_tower' ||
    kind === 'ark_train_loader' ||
    kind === 'cryo_tanker'
  ) {
    return 'cryo';
  }
  if (
    kind === 'cloning_vat' ||
    kind === 'nutrient_silo' ||
    kind === 'agri_lab' ||
    kind === 'geodesic_dome' ||
    kind === 'seed_greenhouse' ||
    kind === 'conservatory_rib' ||
    kind === 'world_tree' ||
    kind === 'hatchery_manifold'
  ) {
    return 'bio';
  }
  if (kind === 'nursery_pen') return 'elec';
  if (kind === 'tea_vat_pavilion' || kind === 'floating_teahouse' || kind === 'market_hall' || kind === 'dragon_wok' || kind === 'neon_diner') {
    return 'steam';
  }
  if (kind === 'broiler_gantry' || kind === 'flensing_pit') {
    return 'furnace';
  }
  return 'fire';
}

export class RuinFxManager {
  constructor() {
    /** @type {Array<{ active: boolean, x: number, z: number, r: number, mode: 'elec'|'bio'|'cryo'|'steam'|'furnace'|'fire', life: number, cd: number }>} */
    this.slots = [];
    for (let i = 0; i < MAX_RUINS; i++) {
      this.slots.push({ active: false, x: 0, z: 0, r: 4, mode: 'fire', life: 0, cd: 0 });
    }
    this._head = 0;
    /** @type {Array<{ t: number, srcX: number, srcZ: number, x: number, z: number, rad: number, dmg: number, breakerSlot: number, hex: number, chainStep: number }>} */
    this.chainQueue = [];
    this._groanCd = 0;
  }

  reset() {
    for (const s of this.slots) {
      s.active = false;
      s.life = 0;
    }
    this._head = 0;
    this.chainQueue.length = 0;
  }

  /** Queue a staggered 0.22s domino chain-detonation ripple into adjacent structures.
   * @param {number} srcX @param {number} srcZ @param {number} x @param {number} z @param {number} rad @param {number} dmg @param {number} breakerSlot @param {number} [hex=0xffa84c] @param {number} [delay=0.22] @param {number} [chainStep=2] */
  queueChainDetonation(srcX, srcZ, x, z, rad, dmg, breakerSlot = -1, hex = 0xffa84c, delay = 0.22, chainStep = 2) {
    if (this.chainQueue.length >= 12) return;
    this.chainQueue.push({ t: delay, srcX, srcZ, x, z, rad, dmg, breakerSlot, hex, chainStep });
  }

  /** @param {number} x @param {number} z @param {string} kind @param {number} [radius=4.5] */
  register(x, z, kind, radius = 4.5) {
    // Deduplicate overlapping ruin plumes within 5.5u (e.g. volatile rupture + objective collapse)
    for (let i = 0; i < MAX_RUINS; i++) {
      const ex = this.slots[i];
      if (!ex.active || ex.life < 6) continue;
      if (Math.hypot(ex.x - x, ex.z - z) < 5.5) {
        ex.r = Math.max(ex.r, Math.min(8.5, radius));
        ex.life = Math.max(ex.life, 42.0);
        ex.mode = classifyRuin(kind);
        return;
      }
    }
    const s = this.slots[this._head];
    this._head = (this._head + 1) % MAX_RUINS;
    s.active = true;
    s.x = x;
    s.z = z;
    s.r = Math.max(2.5, Math.min(8.5, radius));
    s.mode = classifyRuin(kind);
    s.life = 42.0;
    s.cd = 0.08 + Math.random() * 0.25;
  }

  /** Emit 2-tier pre-collapse arcing/venting distress on damaged intact campaign, landmark, or volatile structures.
   * @param {any[]} buildings @param {any} fx @param {number} dt @param {any} [pixel=null] @param {any} [audio=null] */
  stepObjectiveDistress(buildings, fx, dt, pixel = null, audio = null) {
    if (!buildings || !fx) return;
    if (this._groanCd > 0) this._groanCd = Math.max(0, this._groanCd - dt);
    this._distressCd = (this._distressCd || 0) - dt;
    if (this._distressCd > 0) return;
    this._distressCd = 0.28;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b || b.destroyed) continue;
      const frac = getBuildingIntegrity(b);
      if (frac >= 0.88 || frac <= 0.01) continue;
      const isLandmark = b.tier >= 2 && LANDMARK_DISTRESS_KINDS.has(b.kind) && frac <= 0.4;
      if (!b.volatileKind && !b.isObjective && !DISTRESS_KINDS.has(b.kind) && !isLandmark) continue;
      const critical = frac <= 0.38;
      const mode = classifyRuin(b.kind);
      const sx = b.x + (Math.random() - 0.5) * (b.w || 6) * 0.72;
      const sz = b.z + (Math.random() - 0.5) * (b.d || 6) * 0.72;
      const sy = Math.min(b.h || 8, Math.max(1.5, (b.h || 8) * (0.32 + Math.random() * 0.52)));
      const col = mode === 'elec' ? 0x62f4ff : mode === 'cryo' ? 0xaef6ff : mode === 'bio' ? 0x66ff88 : 0xff9a3c;
      fx.burst?.(sx, sy, sz, {
        count: critical ? 5 : 2,
        colors: [col, 0xffffff],
        speed: critical ? 13 : 6.5,
        size: critical ? 0.48 : 0.28,
        life: critical ? 0.38 : 0.32,
      });
      if (critical) {
        const r = Math.max(b.w || 6, b.d || 6) * 0.52 + 2.5;
        pixel?.pulseWorldLight?.(sx, sy, sz, col, 0.9);
        if (Math.random() < 0.45) fx.ring?.(b.x, b.z, r * 0.45, r * 1.12, col, 0.42);
        if (Math.random() < 0.35) triggerBuildingRecoil(b, Math.random() - 0.5, Math.random() - 0.5, 0.35);
        if (audio && this._groanCd <= 0 && Math.random() < 0.35) {
          this._groanCd = 1.65;
          audio.playStructuralGroan?.(b.tier || 2, b.x, b.z, b.kind);
        }
      }
    }
  }

  /** @param {number} dt @param {import('../gfx/fx.js').FxManager} fx @param {any} [pixel=null] @param {any} [city=null] */
  update(dt, fx, pixel = null, city = null) {
    if (!fx) return;
    for (let q = this.chainQueue.length - 1; q >= 0; q--) {
      const ev = this.chainQueue[q];
      ev.t -= dt;
      if (ev.t > 0) continue;
      this.chainQueue.splice(q, 1);
      for (let k = 1; k <= 3; k++) {
        const tk = k / 4;
        fx.burst?.(ev.srcX + (ev.x - ev.srcX) * tk, 4.5, ev.srcZ + (ev.z - ev.srcZ) * tk, {
          count: 4, colors: [ev.hex, 0xffffff], speed: 12, size: 0.46, life: 0.32,
        });
      }
      const nb = city?.findNearestIntactBuilding?.(ev.x, ev.z, 10);
      const nbKind = nb?.kind || 'concrete';
      city?.damageArea?.(ev.x, ev.z, ev.rad, 3, ev.dmg, ev.breakerSlot);
      fx.ring?.(ev.x, ev.z, 1.4, ev.rad * 1.15, ev.hex, 0.45);
      fx.dustPlume?.(ev.x, ev.z, 6, ev.rad * 0.9);
      pixel?.pulseWorldLight?.(ev.x, 4.5, ev.z, ev.hex, 1.25);
      city?._camera?.addDestructionPulse?.(ev.x, ev.z, 0.65, 0.55, 0.9, 0.008);
      city?._audio?.playMaterialDestruction?.(nbKind, 0.85, ev.x, ev.z);
      if (ev.breakerSlot === 0) {
        city?._hud?.world?.spawnStructPopup?.(ev.x, 8.8, ev.z, 'DOMINO!!', ev.hex);
        city?._hud?.recordDemolitionEvent?.(1);
      }
    }
    const w = /** @type {any} */ (fx).weather;
    const wx = (w?.windX ?? w?.preset?.vx ?? 0) * 0.28;
    const wz = (w?.windZ ?? w?.preset?.vz ?? 0) * 0.28;
    for (let i = 0; i < MAX_RUINS; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      s.cd -= dt;
      if (s.cd > 0) continue;
      const fresh = s.life > 28.0;
      s.cd = (fresh ? 0.24 : 0.42) + Math.random() * 0.34;

      const ox = s.x + (Math.random() - 0.5) * s.r * 1.15;
      const oz = s.z + (Math.random() - 0.5) * s.r * 1.15;
      const smokeCol =
        s.mode === 'cryo'
          ? 0xbceeff
          : s.mode === 'bio'
            ? 0x2e6446
            : s.mode === 'steam'
              ? Math.random() < 0.55 ? 0xebe6da : 0xdce8f0
              : 0x2b2930;
      fx._spawnSingleParticle?.(
        ox,
        0.9 + Math.random() * 1.1,
        oz,
        wx + (Math.random() - 0.5) * 2.1,
        2.8 + Math.random() * 1.9,
        wz + (Math.random() - 0.5) * 2.1,
        s.mode === 'steam' ? 1.2 + Math.random() * 0.45 : 1.0 + Math.random() * 0.48,
        s.mode === 'furnace' || s.mode === 'steam' ? 1.75 : 1.4,
        -1.6,
        0.46,
        s.mode === 'steam' ? 1.8 : 1.5,
        smokeCol
      );
      if (pixel && fresh && Math.random() < 0.22 && (s.mode === 'elec' || s.mode === 'furnace' || s.mode === 'bio')) {
        const lHex = s.mode === 'elec' ? 0x72f8ff : s.mode === 'bio' ? 0x58ff9e : 0xff8430;
        pixel.pulseWorldLight?.(ox, 2.2, oz, lHex, 0.52);
      }
      if (s.mode === 'elec') {
        fx._spawnSingleParticle?.(
          ox,
          1.4 + Math.random() * 2.2,
          oz,
          wx + (Math.random() - 0.5) * 6.5,
          4.5 + Math.random() * 6.0,
          wz + (Math.random() - 0.5) * 6.5,
          0.32 + Math.random() * 0.2,
          0.52,
          12,
          0.8,
          -0.1,
          Math.random() < 0.55 ? 0x72f8ff : 0xffffff
        );
      } else if (s.mode === 'bio') {
        fx._spawnSingleParticle?.(
          ox,
          1.1 + Math.random() * 1.5,
          oz,
          wx + (Math.random() - 0.5) * 2.6,
          3.4 + Math.random() * 3.0,
          wz + (Math.random() - 0.5) * 2.6,
          0.44 + Math.random() * 0.28,
          1.15,
          -1.2,
          0.5,
          0.8,
          Math.random() < 0.6 ? 0x58ff9e : 0xc8ff88
        );
      } else if (s.mode === 'cryo') {
        fx._spawnSingleParticle?.(
          ox,
          1.2 + Math.random() * 1.8,
          oz,
          wx + (Math.random() - 0.5) * 3.4,
          4.2 + Math.random() * 3.2,
          wz + (Math.random() - 0.5) * 3.4,
          0.28 + Math.random() * 0.16,
          0.72,
          8.0,
          0.55,
          -0.1,
          Math.random() < 0.5 ? 0xffffff : 0x7ef6ff
        );
      } else if (s.mode === 'steam') {
        fx._spawnSingleParticle?.(
          ox,
          1.1 + Math.random() * 1.6,
          oz,
          wx + (Math.random() - 0.5) * 2.6,
          4.8 + Math.random() * 3.0,
          wz + (Math.random() - 0.5) * 2.6,
          0.55 + Math.random() * 0.25,
          0.62,
          -1.4,
          0.45,
          -0.1,
          0xffb848
        );
      } else {
        fx._spawnSingleParticle?.(
          ox,
          1.0 + Math.random() * 1.4,
          oz,
          wx + (Math.random() - 0.5) * 4.2,
          (s.mode === 'furnace' ? 6.8 : 5.2) + Math.random() * 4.5,
          wz + (Math.random() - 0.5) * 4.2,
          0.38 + Math.random() * 0.24,
          s.mode === 'furnace' ? 1.0 : 0.85,
          -0.4,
          0.45,
          -0.15,
          Math.random() < 0.5 ? 0xff7828 : 0xffe066
        );
      }
    }
  }
}

/** Shared high-impact setpiece shatter/derailment/pod-break FX (keeps tight setpiece modules slim).
 * @param {any} mgr @param {number} x @param {number} z @param {number} y @param {string} kind
 * @param {number} hex @param {string} popup @param {{ shake?: number, rumble?: number, sw?: number, flash?: number, scarR?: number, debCount?: number, debSpeed?: number, breakerSlot?: number, dx?: number, dz?: number }} [opts] */
export function emitSetpieceBreakFx(mgr, x, z, y, kind, hex, popup, opts = {}) {
  const matFx = getBuildingMatFx(kind);
  const dx = opts.dx ?? 0;
  const dz = opts.dz ?? 1;
  mgr.pixel?.triggerShockwave?.(_swVec.set(x, Math.max(1.5, y), z), opts.sw ?? 0.032);
  mgr.pixel?.triggerFlash?.(opts.flash ?? 0.1, hex);
  mgr.pixel?.pulseWorldLight?.(x, Math.max(4, y), z, hex, 1.85);
  mgr.fx?.spawnScar?.(x, z, Math.atan2(dx, dz), opts.scarR ?? 6.8, matFx.scarKind);
  mgr.city?.debris?.spawnArchitecturalDebris?.(kind, x, Math.max(3, y), z, 3.6, 3.6, dx, dz, opts.debCount ?? 8, opts.debSpeed ?? 2);
  mgr.city?.debris?.scatterAt?.(x, z, dx, dz, (opts.scarR ?? 6.8) * 1.4, 1.35);
  mgr.fx?.weather?.pulseGust?.(dx, dz, 18);
  mgr.camera?.addDestructionPulse?.(x, z, opts.shake ?? 0.95, opts.rumble ?? 0.85, 1.6, 0.012);
  if (popup) mgr.hud?.world?.spawnStructPopup?.(x, Math.max(7, y + 2), z, popup, hex);
  if (opts.breakerSlot === 0) mgr.hud?.recordDemolitionEvent?.(1);
}

/** Shared wall-splat structural recoil, freeze, shockwave & material shards.
 * @param {any} resolver @param {any} f @param {number} shiftX @param {number} shiftZ @param {any} hitBuilding @param {number} [attackerSlot] */
export function emitWallSplatFx(resolver, f, shiftX, shiftZ, hitBuilding, attackerSlot) {
  const kind = hitBuilding?.kind || 'concrete';
  const matFx = getBuildingMatFx(kind);
  const sMag = Math.hypot(shiftX, shiftZ);
  const kMag = Math.hypot(f.knockVx || 0, f.knockVz || 0) || 1;
  const rx = sMag > 0.05 ? -shiftX / sMag : (f.knockVx || 0) / kMag;
  const rz = sMag > 0.05 ? -shiftZ / sMag : (f.knockVz || 0) / kMag;
  if (hitBuilding) triggerBuildingRecoil(hitBuilding, rx, rz, 1.45);
  f.hitstopTimer = Math.max(f.hitstopTimer || 0, 0.085 * (TUNE.hitstopMul || 1));
  resolver.fx?.dustPlume?.(f.x, f.z, 12, 13.0);
  resolver.fx?.spawnScar?.(f.x, f.z, f.yaw, 6.2, matFx.scarKind);
  resolver.fx?.ring?.(f.x, f.z, 2.0, 14.0, matFx.lightHex, 0.45);
  resolver.fx?.burst?.(f.x, 6.5, f.z, { count: 14, colors: [...matFx.sparkCols, 0xffffff], speed: 18, size: 0.62, life: 0.45 });
  resolver.pixel?.pulseWorldLight?.(f.x, 7.5, f.z, matFx.lightHex, 1.55);
  resolver.pixel?.triggerShockwave?.(_swVec.set(f.x, 5.0, f.z), 0.028);
  resolver.city?.debris?.spawnArchitecturalDebris?.(kind, f.x, 6.5, f.z, 3.5, 3.5, Math.sign(rx), Math.sign(rz), 7, 3);
  resolver.camera?.addDestructionPulse?.(f.x, f.z, 1.25, 0.75, 1.1, 0.01);
  resolver.audio?.playMaterialDestruction?.(kind, 0.95, f.x, f.z);
  resolver.hud?.world?.spawnStructPopup?.(f.x, 9.5, f.z, 'WALL-SPLAT!!', matFx.lightHex);
  const bSlot = typeof attackerSlot === 'number' ? attackerSlot : (/** @type {any} */ (f)._lastAttackerSlot ?? hitBuilding?._lastBreakerSlot ?? (f.slot !== 0 ? 0 : -1));
  if (bSlot === 0 && f.slot !== 0) resolver.hud?.recordDemolitionEvent?.(1);
}

/** Shared clinch/throw/slam demolition FX so `grapple.js` & `contact.js` attribute & juice breaches uniformly.
 * @param {any} resolver @param {any} hitBld @param {any} driver @param {any} _pinned
 * @param {number} x @param {number} z @param {string} [label=''] @param {string} [kindHint='concrete'] */
export function emitGrappleDemolitionFx(resolver, hitBld, driver, _pinned, x, z, label = '', kindHint = 'concrete') {
  const kind = hitBld?.kind || kindHint || 'concrete';
  const matFx = getBuildingMatFx(kind);
  if (hitBld) {
    hitBld._lastBreakerSlot = driver?.slot ?? -1;
    triggerBuildingRecoil(hitBld, driver ? x - driver.x : 0, driver ? z - driver.z : 1, 1.35);
  }
  resolver.fx?.dustPlume?.(x, z, 12, 13.0);
  resolver.fx?.ring?.(x, z, 1.8, 12.0, matFx.lightHex, 0.44);
  resolver.pixel?.pulseWorldLight?.(x, 6.5, z, matFx.lightHex, 1.45);
  resolver.camera?.addDestructionPulse?.(x, z, 1.25, 0.75, 1.2, 0.009);
  resolver.audio?.playMaterialDestruction?.(kind, 0.96, x, z);
  resolver.audio?.playCollapse?.(0.9, x, z);
  if (driver?.slot === 0) {
    resolver.hud?.world?.spawnStructPopup?.(x, 9.5, z, label || getMaterialComicStamp(kind, 'CRUSHED!!'), matFx.lightHex);
    resolver.hud?.recordDemolitionEvent?.(1);
  }
}

/**
 * Reward centerpiece demolition with a dramatic shockwave blast that energizes the breaker and staggers nearby rivals!
 * @param {any} mgr @param {number} x @param {number} z @param {number} hex @param {any} [breakerArg=null] @param {string} [matKind='gantry_crane']
 */
export function emitCenterpieceShockwave(mgr, x, z, hex, breakerArg = null, matKind = 'gantry_crane') {
  mgr.fx.ring(x, z, 3.2, 26.5, hex, 0.72);
  mgr.fx.dustPlume(x, z, 14, 14.0);
  mgr.audio?.playSlabSlam?.(3, x, z, matKind);
  emitSetpieceBreakFx(mgr, x, z, 5.5, matKind, hex, 'CENTERPIECE FELLED!!', { sw: 0.036, flash: 0.12, scarR: 9.2, debCount: 0, shake: 1.45, rumble: 1.45 });
  const roster = mgr._lastRoster || [];
  let breaker = breakerArg;
  let bestD = Infinity;
  if (!breaker) {
    for (const f of roster) {
      if (!f?.isAlive) continue;
      const d = Math.hypot(f.x - x, f.z - z);
      const act = Math.hypot(f.vx || 0, f.vz || 0) >= 8.5 || f.phase === 'active' || f.phase === 'heave';
      if (act && d < 16.0 && d < bestD) { bestD = d; breaker = f; }
    }
  }
  if (breaker?.slot === 0) mgr.hud?.recordDemolitionEvent?.(1);
  const resv = mgr.resolver || mgr.city?._resolver;
  if (resv) { resv.hitSlowDur = 0.14; resv.hitSlowTimer = Math.max(resv.hitSlowTimer || 0, 0.14); }
  for (const f of roster) {
    if (!f?.isAlive || f.phase === 'power_victim') continue;
    if (f === breaker) {
      f.boil = clamp(f.boil + 18 * TUNE.boilMul, 0, 100);
      continue;
    }
    const dx = f.x - x;
    const dz = f.z - z;
    const d = Math.hypot(dx, dz) || 1;
    if (d <= 22.0 + f.spec.radius) {
      f.receiveHit({ damage: 82, armorDamage: 50, balanceDamage: 34, knockX: (dx / d) * 14, knockZ: (dz / d) * 14, attackerX: x, attackerZ: z, clockTime: mgr.clock || 0 });
    }
  }
  mgr.camera?.addKick?.(0, 0, -1.1, 4.4);
  for (const m of mgr._lastMinions || []) {
    if (m?.isAlive && m.owner !== breaker && Math.hypot(m.x - x, m.z - z) <= 22.0) {
      m.receiveHit({ damage: 85, knockX: 0, knockZ: 0 });
    }
  }
}

/**
 * Update building & centerpiece occlusion fade along camera sightlines (extracted from `city.js` to keep byte budgets slim).
 * @param {any} city @param {THREE.Vector3} camFwd @param {THREE.Vector3} targetA @param {THREE.Vector3} targetB @param {number} dt
 * @param {THREE.Vector3 | null} [targetC=null] @param {THREE.Vector3 | null} [targetD=null]
 */
export function updateCityOcclusion(city, camFwd, targetA, targetB, dt, targetC = null, targetD = null) {
  const rx = -camFwd.x, ry = Math.max(0.15, -camFwd.y), rz = -camFwd.z;
  const horizSq = rx * rx + rz * rz;
  const tgts = [targetA, targetB];
  if (targetC) tgts.push(targetC);
  if (targetD) tgts.push(targetD);
  /** @param {number} x @param {number} z @param {number} w @param {number} d @param {number} h @param {number} margin */
  const sampleWant = (x, z, w, d, h, margin) => {
    if (horizSq <= 0.01) return 0;
    const padX = w * 0.5 + margin, padZ = d * 0.5 + margin, minT = -Math.max(w, d) * 0.35;
    let want = 0;
    for (let k = 0; k < tgts.length; k++) {
      const tgt = tgts[k];
      const t = ((x - tgt.x) * rx + (z - tgt.z) * rz) / horizSq;
      if (t > minT && t < 72.0 && 3.6 + ry * t < h + 4.8 && Math.abs(tgt.x + rx * t - x) < padX && Math.abs(tgt.z + rz * t - z) < padZ) {
        want = k === 0 ? 0.85 : Math.max(want, 0.78);
        if (k === 0) break;
      }
    }
    return want;
  };
  let anyOcc = false;
  for (const bld of city.buildings) {
    const standH = bld.maxStandingH ?? bld.h;
    const want = standH >= 5.5 ? sampleWant(bld.x, bld.z, bld.w, bld.d, standH, 8.5) : 0;
    bld.occluding = damp(bld.occluding, want, want > bld.occluding ? 18 : 11, dt);
    if (want === 0 && bld.occluding < 0.008) bld.occluding = 0;
    const isOcc = bld.occluding > 0.005 && bld.mesh.visible;
    if (isOcc) anyOcc = true;
    const solid = /** @type {THREE.Mesh | undefined} */ (bld.mesh.userData.solid);
    if (solid && bld.occludeMat) {
      bld.occludeMat.userData.occlude.value = bld.occluding;
      const wantMat = isOcc ? bld.occludeMat : WORLD_TOON;
      if (solid.material !== wantMat) solid.material = wantMat;
      solid.layers.set(isOcc ? 1 : 0);
    }
  }
  let maxSpOcc = 0;
  for (const sp of city.setpieceOccluders) {
    const want = sp.group.visible && sp.h >= 8 ? sampleWant(sp.x, sp.z, sp.w, sp.d, sp.h, 8.0) : 0;
    sp.occluding = damp(sp.occluding, want, want > sp.occluding ? 18 : 11, dt);
    if (want === 0 && sp.occluding < 0.008) sp.occluding = 0;
    const isOcc = sp.occluding > 0.005 && sp.group.visible;
    if (isOcc) { anyOcc = true; maxSpOcc = Math.max(maxSpOcc, sp.occluding); }
    sp.group.traverse((o) => {
      const m = /** @type {THREE.Mesh} */ (o);
      if (m.isMesh && (m.material === WORLD_TOON || m.material === city._setpieceOccMat)) {
        const wantMat = isOcc ? city._setpieceOccMat : WORLD_TOON;
        if (m.material !== wantMat) m.material = wantMat;
        m.layers.set(isOcc ? 1 : 0);
      }
    });
  }
  city._setpieceOccMat.userData.occlude.value = maxSpOcc;
  city.scene.userData.hasOccluding = anyOcc;
}

/** Pick highest-priority objective/volatile building within 24u (fallback any intact within 16u) for solo minion sieges.
 * @param {any} city @param {any} m @returns {any} */
export function pickSoloObjectiveBuilding(city, m) {
  const blds = city?.buildings;
  if (!blds) return null;
  const c2Locked = city.arenaId === 'coastal_agro_port' && !city.arenaEnv?.setpieces?.campSet?.seawallOpen;
  const c5Pylons = city.arenaId === 'capital_processing_citadel' && blds.some((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
  let bestObj = null;
  let bestObjD2 = 28 * 28;
  let bestAny = null;
  let bestAnyD2 = 16 * 16;
  for (let i = 0; i < blds.length; i++) {
    const b = blds[i];
    if (!b || isCampBldDown(b) || (c2Locked && b.z < 15.0)) continue;
    if (c2Locked && b.kind !== 'seawall_gate' && b.kind !== 'cryo_warehouse' && !b.volatileKind) continue;
    if (c5Pylons && b.kind !== 'power_substation' && b.kind !== 'nursery_pen') continue;
    const d2 = (b.x - m.x) * (b.x - m.x) + (b.z - m.z) * (b.z - m.z);
    if ((b.isObjective || b.volatileKind || DISTRESS_KINDS.has(b.kind)) && d2 < bestObjD2) {
      bestObjD2 = d2;
      bestObj = b;
    } else if (d2 < bestAnyD2) {
      bestAnyD2 = d2;
      bestAny = b;
    }
  }
  return bestObj || bestAny;
}

/** Handle solo minion objective siege movement/strike cleanly without bloating `minions.js`.
 * @param {any} m @param {any} city @param {(a:number,b:number,c:number)=>number} rotFn @param {number} dt @returns {number} */
export function stepSoloMinionSiege(m, city, rotFn, dt) {
  const soloObj = m.owner?._campaignSolo && m.attackCooldown <= 0 ? pickSoloObjectiveBuilding(city, m) : null;
  if (!soloObj) return -1;
  const dx = soloObj.x - m.x;
  const dz = soloObj.z - m.z;
  const dist = Math.hypot(dx, dz) || 1;
  const engR = Math.max(soloObj.w || 8, soloObj.d || 8) * 0.5 + 5.6;
  if (dist < engR) {
    m.yaw = Math.atan2(dx, dz);
    m.phase = 'active';
    m.phaseTime = 0;
    m.phaseDur = m.spec.activeDur;
    m.strikeDealt = false;
    m.slashSpawned = false;
    return 0;
  }
  m.yaw = rotFn(m.yaw, Math.atan2(dx, dz), m.spec.turnSpeed * dt);
  const spd = m.spec.walkSpeed * 1.1;
  m.x += (dx / dist) * spd * dt;
  m.z += (dz / dist) * spd * dt;
  return spd;
}
