// @ts-check
/** Compartmentalized 4-story partial building collapse & 2-draw-call lit 3D architectural debris (`src/world/city-debris.js`). */
import * as THREE from 'three';
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { getDebrisPalette } from '../gfx/fx-geo.js';
import { emitStoryCollapseFx, getBuildingMatFx } from './ruin-fx.js';
import { writeStandingBayVertexData } from './destruction-fx.js';
import { resolveDebrisClatterMat } from '../core/destruction-audio.js';
import { clamp } from '../core/util.js';

const TAU = Math.PI * 2;
const SLAB_POOL = 560;
const GIRDER_POOL = 240;

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _zeroM = new THREE.Matrix4().makeScale(0, 0, 0);

const GIRDER_COLORS = [0x3e4656, 0x78443a, 0x7e8898, 0x525a6a, 0x6e4e36];

/** Deterministic hash in `[0, 1)`. @param {number} n */
function hash01(n) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Pick the next reusable debris slot, preferring settled/inactive chunks over airborne ones.
 * @param {Array<{settled:boolean}>} pool @param {number} head @param {number} len @returns {{ idx: number, nextHead: number }} */
function allocDebrisSlot(pool, head, len) {
  for (let o = 0; o < 24; o++) {
    const cand = (head + o) % len;
    if (pool[cand].settled) return { idx: cand, nextHead: (cand + 1) % len };
  }
  const idx = head % len;
  return { idx, nextHead: (idx + 1) % len };
}

export class CityDebrisManager {
  /** @param {THREE.Group} root @param {import('../gfx/fx.js').FxManager} fx */
  constructor(root, fx) {
    this.fx = fx;

    // 1. Rebar-studded multi-faceted fractured concrete / brick slab geometry (1 draw call with WORLD_TOON)
    const sb = new Builder({ base: 0xffffff, core: 0xd0d4de, rebar: 0x343944 });
    sb.tbox('base', 1.12, 0.36, 0.88, 0.78, 0.84, 0, 0, 0);
    sb.tbox('core', 0.70, 0.30, 0.58, 0.68, 0.66, -0.22, 0.14, 0.12, 0.14, 0.44, -0.12);
    sb.box('rebar', 0.58, 0.055, 0.055, 0.68, 0.03, 0.18, 0, 0.18, 0.14);
    sb.box('rebar', 0.48, 0.05, 0.05, 0.62, -0.05, -0.20, 0.08, -0.22, -0.18);
    const slabGrp = sb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    const slabGeo = /** @type {THREE.Mesh} */ (slabGrp.userData.solid).geometry;

    this.slabInst = new THREE.InstancedMesh(slabGeo, WORLD_TOON, SLAB_POOL);
    this.slabInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.slabInst.receiveShadow = true;
    this.slabInst.frustumCulled = false;

    // 2. Buckled / kinked structural steel I-beam girder & cross-truss geometry (1 draw call with WORLD_TOON)
    const gb = new Builder({ steel: 0xffffff, dark: 0xb8beca });
    gb.box('steel', 1.02, 0.07, 0.28, -0.46, 0.11, -0.04, 0, 0.14, 0.08);
    gb.box('steel', 1.02, 0.07, 0.28, -0.46, -0.11, -0.04, 0, 0.14, 0.08);
    gb.box('dark', 1.02, 0.20, 0.07, -0.46, 0, -0.04, 0, 0.14, 0.08);
    gb.box('steel', 1.02, 0.07, 0.28, 0.46, 0.09, 0.05, 0, -0.16, -0.10);
    gb.box('steel', 1.02, 0.07, 0.28, 0.46, -0.13, 0.05, 0, -0.16, -0.10);
    gb.box('dark', 1.02, 0.20, 0.07, 0.46, -0.02, 0.05, 0, -0.16, -0.10);
    gb.box('steel', 0.06, 0.06, 0.66, 0.22, 0.04, 0.18, 0.22, 0.38, 0);
    const girderGrp = gb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    const girderGeo = /** @type {THREE.Mesh} */ (girderGrp.userData.solid).geometry;
    this.girderInst = new THREE.InstancedMesh(girderGeo, WORLD_TOON, GIRDER_POOL);
    this.girderInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.girderInst.receiveShadow = true;
    this.girderInst.frustumCulled = false;

    /** @type {Array<{active:boolean, settled:boolean, x:number, y:number, z:number, vx:number, vy:number, vz:number, rx:number, ry:number, rz:number, wx:number, wy:number, wz:number, sx:number, sy:number, sz:number, restY:number, restTilt:number, drag:number, bounces:number, mat:string}>} */
    this.slabs = [];
    for (let i = 0; i < SLAB_POOL; i++) {
      this.slabInst.setMatrixAt(i, _zeroM);
      this.slabInst.setColorAt(i, _c.setHex(0x7b808c));
      this.slabs.push({ active: false, settled: true, x: 0, y: -20, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, sx: 1, sy: 1, sz: 1, restY: 0.2, restTilt: 0.35, drag: 0.2, bounces: 0, mat: 'concrete' });
    }
    /** @type {Array<{active:boolean, settled:boolean, x:number, y:number, z:number, vx:number, vy:number, vz:number, rx:number, ry:number, rz:number, wx:number, wy:number, wz:number, sx:number, sy:number, sz:number, restY:number, restTilt:number, bounces:number, mat:string}>} */
    this.girders = [];
    for (let i = 0; i < GIRDER_POOL; i++) {
      this.girderInst.setMatrixAt(i, _zeroM);
      this.girderInst.setColorAt(i, _c.setHex(0x3d4350));
      this.girders.push({ active: false, settled: true, x: 0, y: -20, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, sx: 1, sy: 1, sz: 1, restY: 0.18, restTilt: 0.28, bounces: 0, mat: 'steel' });
    }

    this.slabInst.instanceMatrix.needsUpdate = true;
    if (this.slabInst.instanceColor) this.slabInst.instanceColor.needsUpdate = true;
    this.girderInst.instanceMatrix.needsUpdate = true;
    if (this.girderInst.instanceColor) this.girderInst.instanceColor.needsUpdate = true;

    root.add(this.slabInst);
    root.add(this.girderInst);
    this._slabHead = 0;
    this._girderHead = 0;
    this._movingSlabs = 0;
    this._movingGirders = 0;
  }

  reset() {
    for (let i = 0; i < SLAB_POOL; i++) {
      this.slabs[i].active = false;
      this.slabs[i].settled = true;
      this.slabInst.setMatrixAt(i, _zeroM);
    }
    for (let i = 0; i < GIRDER_POOL; i++) {
      this.girders[i].active = false;
      this.girders[i].settled = true;
      this.girderInst.setMatrixAt(i, _zeroM);
    }
    this.slabInst.instanceMatrix.needsUpdate = true;
    this.girderInst.instanceMatrix.needsUpdate = true;
    this._slabHead = 0;
    this._girderHead = 0;
    this._movingSlabs = 0;
    this._movingGirders = 0;
  }

  /**
   * Spawn realistic tumbling rebar-concrete/brick slabs, glinting glass panes & buckled steel I-beams.
   * @param {string} kind
   * @param {number} x @param {number} y @param {number} z
   * @param {number} spanX @param {number} spanZ
   * @param {number} dirX @param {number} dirZ
   * @param {number} slabCount @param {number} girderCount
   */
  spawnArchitecturalDebris(kind, x, y, z, spanX, spanZ, dirX, dirZ, slabCount, girderCount) {
    const pal = getDebrisPalette(kind);
    const matFx = getBuildingMatFx(kind);
    for (let k = 0; k < slabCount; k++) {
      const slot = allocDebrisSlot(this.slabs, this._slabHead, SLAB_POOL);
      const idx = slot.idx;
      this._slabHead = slot.nextHead;
      const ch = this.slabs[idx];
      if (!ch.settled) this._movingSlabs = Math.max(0, this._movingSlabs - 1);

      const isGlass = Math.random() < matFx.glassRatio;
      const isMoundChunk = !isGlass && k % 3 === 0;
      const ang = Math.random() * Math.PI * 2;
      const outSpd = isMoundChunk ? 2.2 + Math.random() * 4.5 : (5.0 + Math.random() * 11.0) * (isGlass ? 1.25 : 1.0);
      ch.active = true;
      ch.settled = false;
      ch.bounces = 0;
      ch.x = x + (Math.random() - 0.5) * spanX * 1.4;
      ch.y = Math.max(0.8, y + (Math.random() - 0.5) * 2.4);
      ch.z = z + (Math.random() - 0.5) * spanZ * 1.4;
      ch.vx = Math.cos(ang) * outSpd * 0.8 + dirX * (isMoundChunk ? 2.5 + Math.random() * 4.0 : 5.5 + Math.random() * 9.0);
      ch.vz = Math.sin(ang) * outSpd * 0.8 + dirZ * (isMoundChunk ? 2.5 + Math.random() * 4.0 : 5.5 + Math.random() * 9.0);
      ch.vy = 2.0 + Math.random() * 7.5;
      ch.rx = Math.random() * 6.28;
      ch.ry = Math.random() * 6.28;
      ch.rz = Math.random() * 6.28;
      ch.wx = (Math.random() - 0.5) * (isGlass ? 12 : 6.5);
      ch.wy = (Math.random() - 0.5) * 6.5;
      ch.wz = (Math.random() - 0.5) * (isGlass ? 12 : 6.5);
      ch.sx = isGlass ? 0.72 + Math.random() * 0.75 : 0.82 + Math.random() * 1.35;
      ch.sy = isGlass ? 0.28 : 0.78 + Math.random() * 1.15;
      ch.sz = isGlass ? 0.72 + Math.random() * 0.75 : 0.82 + Math.random() * 1.25;
      // Near-base chunks stack into angled 3D rubble mounds; street-thrown chunks rest lower on pavement
      ch.restY = isMoundChunk ? 0.26 + Math.random() * 0.68 : 0.14 * ch.sy + Math.random() * 0.14;
      ch.restTilt = isGlass ? 0.14 : isMoundChunk ? 0.58 : 0.34;
      ch.drag = isGlass ? 0.88 : 0.16;
      ch.mat = resolveDebrisClatterMat(kind, isGlass);

      const hex = isGlass ? pal[pal.length - 1] : pal[k % (pal.length - 1)];
      this.slabInst.setColorAt(idx, _c.setHex(hex));
      _e.set(ch.rx, ch.ry, ch.rz);
      _q.setFromEuler(_e);
      _s.set(ch.sx, ch.sy, ch.sz);
      _m.compose(_p.set(ch.x, ch.y, ch.z), _q, _s);
      this.slabInst.setMatrixAt(idx, _m);
      this._movingSlabs++;
    }

    for (let k = 0; k < girderCount; k++) {
      const slot = allocDebrisSlot(this.girders, this._girderHead, GIRDER_POOL);
      const idx = slot.idx;
      this._girderHead = slot.nextHead;
      const gd = this.girders[idx];
      if (!gd.settled) this._movingGirders = Math.max(0, this._movingGirders - 1);

      const ang = Math.random() * Math.PI * 2;
      const outSpd = 3.8 + Math.random() * 8.5;
      const nearMound = k % 2 === 0;
      gd.active = true;
      gd.settled = false;
      gd.bounces = 0;
      gd.x = x + (Math.random() - 0.5) * spanX * 1.3;
      gd.y = Math.max(1.0, y + (Math.random() - 0.5) * 2.2);
      gd.z = z + (Math.random() - 0.5) * spanZ * 1.3;
      gd.vx = Math.cos(ang) * outSpd * 0.75 + dirX * (nearMound ? 3.2 : 5.8 + Math.random() * 6.5);
      gd.vz = Math.sin(ang) * outSpd * 0.75 + dirZ * (nearMound ? 3.2 : 5.8 + Math.random() * 6.5);
      gd.vy = 2.0 + Math.random() * 6.0;
      gd.rx = (Math.random() - 0.5) * 1.6;
      gd.ry = Math.random() * 6.28;
      gd.rz = (Math.random() - 0.5) * 1.6;
      gd.wx = (Math.random() - 0.5) * 4.8;
      gd.wy = (Math.random() - 0.5) * 5.2;
      gd.wz = (Math.random() - 0.5) * 4.8;
      gd.sx = 0.85 + Math.random() * 1.05;
      gd.sy = 0.92 + Math.random() * 0.50;
      gd.sz = 0.92 + Math.random() * 0.50;
      gd.restY = nearMound ? 0.25 + Math.random() * 0.55 : 0.16 * gd.sy;
      gd.restTilt = nearMound ? 0.48 : 0.24;
      gd.mat = resolveDebrisClatterMat(kind, false);

      const hex =
        kind === 'brick_midrise' && k === 0 ? 0x5e4430 :
        kind === 'cloning_vat' || kind === 'spore_tank' ? (k % 2 === 0 ? 0x329870 : 0x52c898) :
        kind === 'desalination_tower' || kind === 'seawall_gate' || kind === 'proto_warframe_turret' ? (k % 2 === 0 ? 0x4e7e98 : 0x8ad8f0) :
        kind === 'suspension_pylon' || kind === 'broiler_gantry' ? (k % 2 === 0 ? 0x983c34 : 0x564c4a) :
        kind === 'pagoda_tower' || kind === 'torii_gate' || kind === 'market_hall' ? (k % 2 === 0 ? 0xa82e24 : 0x5c3c28) :
        kind === 'nursery_pen' ? (k % 2 === 0 ? 0xc29e44 : 0x7c8492) :
        GIRDER_COLORS[(idx + k) % 4];
      this.girderInst.setColorAt(idx, _c.setHex(hex));
      _e.set(gd.rx, gd.ry, gd.rz);
      _q.setFromEuler(_e);
      _s.set(gd.sx, gd.sy, gd.sz);
      _m.compose(_p.set(gd.x, gd.y, gd.z), _q, _s);
      this.girderInst.setMatrixAt(idx, _m);
      this._movingGirders++;
    }

    if (slabCount > 0) {
      this.slabInst.instanceMatrix.needsUpdate = true;
      if (this.slabInst.instanceColor) this.slabInst.instanceColor.needsUpdate = true;
    }
    if (girderCount > 0) {
      this.girderInst.instanceMatrix.needsUpdate = true;
      if (this.girderInst.instanceColor) this.girderInst.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Kick & scatter settled street rubble slabs and steel girders when a 60,000-ton Titan strides, dashes, or slams!
   * @param {number} x @param {number} z
   * @param {number} dirX @param {number} dirZ
   * @param {number} radius @param {number} [force=1.0]
   */
  scatterAt(x, z, dirX, dirZ, radius, force = 1.0) {
    const r2 = radius * radius;
    let wokeSlabs = 0;
    for (let i = 0; i < SLAB_POOL; i++) {
      const ch = this.slabs[i];
      if (!ch.active || !ch.settled) continue;
      const dx = ch.x - x;
      const dz = ch.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2) || 0.5;
      const k = (1 - d / radius) * force;
      ch.settled = false;
      ch.bounces = k > 0.35 ? 0 : 1;
      ch.restY = 0.14 * ch.sy;
      ch.restTilt = 0.26;
      ch.vx = (dx / d) * (5.5 + 7.5 * k) + dirX * 5.0 * force;
      ch.vz = (dz / d) * (5.5 + 7.5 * k) + dirZ * 5.0 * force;
      ch.vy = 2.4 + 4.8 * k;
      ch.wx = (Math.random() - 0.5) * 7.5;
      ch.wy = (Math.random() - 0.5) * 7.5;
      ch.wz = (Math.random() - 0.5) * 7.5;
      this._movingSlabs++;
      wokeSlabs++;
    }

    for (let i = 0; i < GIRDER_POOL; i++) {
      const gd = this.girders[i];
      if (!gd.active || !gd.settled) continue;
      const dx = gd.x - x;
      const dz = gd.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2) || 0.5;
      const k = (1 - d / radius) * force;
      gd.settled = false;
      gd.bounces = k > 0.35 ? 0 : 1;
      gd.restY = 0.16 * gd.sy;
      gd.restTilt = 0.22;
      gd.vx = (dx / d) * (4.5 + 6.5 * k) + dirX * 4.5 * force;
      gd.vz = (dz / d) * (4.5 + 6.5 * k) + dirZ * 4.5 * force;
      gd.vy = 2.0 + 4.0 * k;
      gd.wx = (Math.random() - 0.5) * 5.5;
      gd.wy = (Math.random() - 0.5) * 5.5;
      gd.wz = (Math.random() - 0.5) * 5.5;
      this._movingGirders++;
    }

    if (wokeSlabs > 2 && Math.random() < 0.45) {
      this.fx.dustPlume(x, z, 2, 4.2);
    }
  }

  /** @param {number} dt @param {any} [audio=null] */
  update(dt, audio = null) {
    if (this._movingSlabs > 0) {
      let moving = 0;
      for (let i = 0; i < SLAB_POOL; i++) {
        const ch = this.slabs[i];
        if (!ch.active || ch.settled) continue;
        const dampH = Math.max(0, 1 - ch.drag * dt);
        ch.vx *= dampH;
        ch.vz *= dampH;
        ch.vy -= 24.5 * dt;
        ch.x += ch.vx * dt;
        ch.y += ch.vy * dt;
        ch.z += ch.vz * dt;
        ch.rx += ch.wx * dt;
        ch.ry += ch.wy * dt;
        ch.rz += ch.wz * dt;

        if (ch.y <= ch.restY) {
          ch.y = ch.restY;
          if (ch.bounces < 2 && Math.abs(ch.vy) > 3.0) {
            if (ch.bounces === 0 && (ch.mat === 'glass' || ch.sx > 0.95)) {
              audio?.playDebrisClatter?.(ch.mat, ch.x, ch.z);
              if (Math.random() < 0.35) this.fx.dustPlume(ch.x, ch.z, 2, 3.8);
            }
            ch.vy = -ch.vy * 0.25;
            ch.vx *= 0.55;
            ch.vz *= 0.55;
            ch.wx *= 0.48;
            ch.wy *= 0.58;
            ch.wz *= 0.48;
            ch.bounces++;
            moving++;
          } else {
            ch.vy = 0;
            ch.vx = 0;
            ch.vz = 0;
            // Preserve authentic 3D angled rubble tilt instead of snapping flat!
            const tLim = ch.restTilt;
            ch.rx = clamp((((ch.rx % TAU) + TAU + Math.PI) % TAU) - Math.PI, -tLim, tLim);
            ch.rz = clamp((((ch.rz % TAU) + TAU + Math.PI) % TAU) - Math.PI, -tLim, tLim);
            ch.settled = true;
          }
        } else {
          moving++;
        }

        _e.set(ch.rx, ch.ry, ch.rz);
        _q.setFromEuler(_e);
        _s.set(ch.sx, ch.sy, ch.sz);
        _m.compose(_p.set(ch.x, ch.y, ch.z), _q, _s);
        this.slabInst.setMatrixAt(i, _m);
      }
      this._movingSlabs = moving;
      this.slabInst.instanceMatrix.needsUpdate = true;
    }

    if (this._movingGirders > 0) {
      let moving = 0;
      for (let i = 0; i < GIRDER_POOL; i++) {
        const gd = this.girders[i];
        if (!gd.active || gd.settled) continue;
        gd.vx *= Math.max(0, 1 - 0.15 * dt);
        gd.vz *= Math.max(0, 1 - 0.15 * dt);
        gd.vy -= 25.5 * dt;
        gd.x += gd.vx * dt;
        gd.y += gd.vy * dt;
        gd.z += gd.vz * dt;
        gd.rx += gd.wx * dt;
        gd.ry += gd.wy * dt;
        gd.rz += gd.wz * dt;

        if (gd.y <= gd.restY) {
          gd.y = gd.restY;
          if (gd.bounces === 0 && gd.sx > 1.25) {
            audio?.playDebrisClatter?.(gd.mat, gd.x, gd.z);
            this.fx?.burst?.(gd.x, gd.restY + 0.35, gd.z, { count: 3, colors: [0x9a968e, 0xd4cfc4, 0x5c5852], speed: 6.5, size: 0.38, life: 0.34 });
          }
          if (gd.bounces < 2 && Math.abs(gd.vy) > 2.8) {
            gd.vy = -gd.vy * 0.22;
            gd.vx *= 0.54;
            gd.vz *= 0.54;
            gd.wx *= 0.42;
            gd.wy *= 0.52;
            gd.wz *= 0.42;
            gd.bounces++;
            moving++;
          } else {
            gd.vy = 0;
            gd.vx = 0;
            gd.vz = 0;
            const tLim = gd.restTilt;
            gd.rx = clamp((((gd.rx % TAU) + TAU + Math.PI) % TAU) - Math.PI, -tLim, tLim);
            gd.rz = clamp((((gd.rz % TAU) + TAU + Math.PI) % TAU) - Math.PI, -tLim, tLim);
            gd.settled = true;
          }
        } else {
          moving++;
        }

        _e.set(gd.rx, gd.ry, gd.rz);
        _q.setFromEuler(_e);
        _s.set(gd.sx, gd.sy, gd.sz);
        _m.compose(_p.set(gd.x, gd.y, gd.z), _q, _s);
        this.girderInst.setMatrixAt(i, _m);
      }
      this._movingGirders = moving;
      this.girderInst.instanceMatrix.needsUpdate = true;
    }
  }
}

/**
 * Precompute structural bay grid (`nx x nz`) and 4-story per-triangle `(cellIdx, storyIdx, rubbleHash)` metadata.
 * @param {KB.Building} bld
 */
export function initBuildingCompartments(bld) {
  const solid = /** @type {THREE.Mesh} */ (bld.mesh.userData.solid);
  const geo = solid.geometry;
  const pos = /** @type {THREE.BufferAttribute} */ (geo.attributes.position);
  const col = /** @type {THREE.BufferAttribute} */ (geo.attributes.color);
  const fxAttr = /** @type {THREE.BufferAttribute | undefined} */ (geo.attributes.aFx);

  const nx = bld.w > 32 ? 6 : bld.w > 16 ? 4 : 3;
  const nz = bld.d > 32 ? 6 : bld.d > 16 ? 4 : bld.d < 5 ? 1 : 3;
  const cellW = bld.w / nx;
  const cellD = bld.d / nz;
  const cellMaxHp = bld.tier === 3 ? 96 : bld.tier === 2 ? 48 : 22;

  /** @type {KB.BuildingCompartment[]} */
  const cells = [];
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const lx = -bld.w * 0.5 + (ix + 0.5) * cellW;
      const lz = -bld.d * 0.5 + (iz + 0.5) * cellD;
      cells.push({
        idx: cells.length,
        x: bld.x + lx,
        z: bld.z + lz,
        lx,
        lz,
        hw: cellW * 0.5,
        hd: cellD * 0.5,
        hp: cellMaxHp,
        maxHp: cellMaxHp,
        stage: 0,
        cooldown: 0,
        leanX: lx >= 0 ? 0.7 : -0.7,
        leanZ: lz >= 0 ? 0.7 : -0.7,
        tiers: [
          { falling: false, delay: 0, p: 0, emitStep: 0 },
          { falling: false, delay: 0, p: 0, emitStep: 0 },
          { falling: false, delay: 0, p: 0, emitStep: 0 },
          { falling: false, delay: 0, p: 0, emitStep: 0 },
        ],
      });
    }
  }

  const fxArr = /** @type {Float32Array | null} */ (fxAttr ? fxAttr.array : null);
  const origFxW = fxAttr ? new Float32Array(pos.count) : null;
  if (origFxW && fxAttr) {
    for (let v = 0; v < pos.count; v++) origFxW[v] = fxAttr.getW(v);
  }
  const triCount = (pos.count / 3) | 0;
  const triCell = new Uint8Array(triCount);
  const triStory = new Uint8Array(triCount);
  const triEmissive = new Uint8Array(triCount);
  const triHash = new Float32Array(triCount);

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const cx = (pos.getX(i0) + pos.getX(i0 + 1) + pos.getX(i0 + 2)) / 3;
    const cy = (pos.getY(i0) + pos.getY(i0 + 1) + pos.getY(i0 + 2)) / 3;
    const cz = (pos.getZ(i0) + pos.getZ(i0 + 1) + pos.getZ(i0 + 2)) / 3;
    const h1 = hash01(t * 1.37 + bld.id * 17.1);
    const h2 = hash01(t * 2.91 + bld.id * 31.7);

    const jx = cx + (h1 - 0.5) * 0.75;
    const jz = cz + (h2 - 0.5) * 0.75;
    const ix = clamp(Math.floor(((jx + bld.w * 0.5) / bld.w) * nx), 0, nx - 1);
    const iz = clamp(Math.floor(((jz + bld.d * 0.5) / bld.d) * nz), 0, nz - 1);
    triCell[t] = iz * nx + ix;

    const ny = cy / Math.max(3.0, bld.h) + (h1 - 0.5) * 0.08;
    triStory[t] = ny < 0.25 ? 0 : ny < 0.50 ? 1 : ny < 0.76 ? 2 : 3;
    const fz = fxAttr ? fxAttr.getZ(i0) : 0;
    triEmissive[t] = fz > 270 ? 1 : fz >= 255 ? 2 : 0;
    triHash[t] = h1;
  }

  bld.cells = cells;
  bld.nx = nx;
  bld.nz = nz;
  bld.damaged = false;
  bld.activeCollapse = false;
  bld.maxStandingH = bld.h;
  bld._fracture = {
    origPos: new Float32Array(pos.array),
    origCol: new Float32Array(col.array),
    origFxW,
    triCell,
    triStory,
    triEmissive,
    triHash,
  };
}

/** @param {KB.Building} bld */
export function resetBuildingCompartments(bld) {
  const f = bld._fracture;
  if (bld.damaged && f) {
    const solid = /** @type {THREE.Mesh} */ (bld.mesh.userData.solid);
    const pos = /** @type {THREE.BufferAttribute} */ (solid.geometry.attributes.position);
    const col = /** @type {THREE.BufferAttribute} */ (solid.geometry.attributes.color);
    const fxAttr = /** @type {THREE.BufferAttribute | undefined} */ (solid.geometry.attributes.aFx);
    /** @type {Float32Array} */ (pos.array).set(f.origPos);
    /** @type {Float32Array} */ (col.array).set(f.origCol);
    pos.needsUpdate = true;
    col.needsUpdate = true;
    if (fxAttr && f.origFxW) {
      const fxArr = /** @type {Float32Array} */ (fxAttr.array);
      for (let v = 0; v < f.origFxW.length; v++) fxArr[v * 4 + 3] = f.origFxW[v];
      fxAttr.needsUpdate = true;
    }
  }
  bld.damaged = false;
  bld.activeCollapse = false;
  bld.maxStandingH = bld.h;
  for (const c of bld.cells || []) {
    c.hp = c.maxHp;
    c.stage = 0;
    c.cooldown = 0;
    for (const st of c.tiers) {
      st.falling = false;
      st.delay = 0;
      st.p = 0;
      st.emitStep = 0;
    }
  }
}

/** Recompute `bld.maxStandingH` and `bld.destroyed` while preserving partial standing ruins. @param {KB.Building} bld */
function syncBuildingStandingState(bld) {
  const cells = bld.cells || [];
  let breached = 0;
  let maxStand = 1.4;
  for (const c of cells) {
    if (c.tiers[0].falling) {
      c.stage = 3;
      breached++;
    } else if (c.tiers[1].falling) {
      c.stage = 2;
      maxStand = Math.max(maxStand, bld.h * 0.26);
    } else if (c.tiers[2].falling) {
      c.stage = 1;
      maxStand = Math.max(maxStand, bld.h * 0.52);
    } else if (c.tiers[3].falling) {
      c.stage = 1;
      maxStand = Math.max(maxStand, bld.h * 0.76);
    } else {
      maxStand = bld.h;
    }
  }
  bld.maxStandingH = maxStand;
  if (breached > cells.length * 0.68) {
    bld.destroyed = true;
  }
}

/**
 * Live 3D solid standing roof height (`0..bld.h`) of a single building compartment `cell`.
 * Accounts for intact stories, groaning overhangs (`delay > 0`), and actively collapsing stories.
 * @param {KB.Building} bld
 * @param {KB.BuildingCompartment} cell
 * @returns {number}
 */
export function getCellStandingTopY(bld, cell) {
  const tiers = cell.tiers;
  if (!tiers) return cell.stage >= 3 ? 0 : bld.h;
  for (let s = 3; s >= 0; s--) {
    const st = tiers[s];
    const bandTop = bld.h * (s === 3 ? 1.0 : s === 2 ? 0.76 : s === 1 ? 0.5 : 0.25);
    if (!st.falling || st.delay > 0) return bandTop;
    if (st.p < 0.72) {
      const fallT = st.p <= 0.22 ? 0 : (st.p - 0.22) / 0.78;
      const curY = bandTop * (1 - fallT * fallT);
      if (curY > 2.2) return curY;
    }
  }
  return 0;
}

/**
 * Solid horizontal collision height (`0..bld.h`) of compartment `cell`.
 * Once ground/lower stories fracture (`falling === true`), crumbling masonry yields zero ghost-wall pushback
 * so Titans stride cleanly through collapsing bays while upper overhangs cascade visually around them.
 * @param {KB.Building} bld
 * @param {KB.BuildingCompartment} cell
 * @returns {number}
 */
export function getCellCollisionTopY(bld, cell) {
  const tiers = cell.tiers;
  if (!tiers) return cell.stage >= 3 ? 0 : bld.h;
  if (tiers[0].falling && tiers[1].falling) return 0;
  for (let s = 3; s >= 0; s--) {
    if (!tiers[s].falling) {
      return bld.h * (s === 3 ? 1.0 : s === 2 ? 0.76 : s === 1 ? 0.5 : 0.25);
    }
  }
  return 0;
}

/**
 * @param {KB.Building} bld @param {KB.BuildingCompartment} cell
 * @param {number} yCrush @param {number} dirX @param {number} dirZ
 * @param {CityDebrisManager} debris @param {import('../gfx/fx.js').FxManager} fx
 * @returns {{ newlyBroken: boolean, stage3Breached: boolean }}
 */
export function crushCompartmentAtY(bld, cell, yCrush, dirX, dirZ, debris, fx) {
  const prevStage = cell.stage;
  const s0 = yCrush <= 4.8 ? 0 : clamp(Math.floor((yCrush / Math.max(4.0, bld.h)) * 4), 0, 3);
  let newlyBroken = false;

  for (let s = s0; s <= 3; s++) {
    if (!cell.tiers[s].falling) {
      breakCompartmentStory(bld, cell, s0, dirX, dirZ, debris, fx, 0);
      newlyBroken = true;
      break;
    }
  }

  const bandH = Math.max(2.2, bld.h * 0.25);
  let drove = false;
  for (let s = s0; s <= 3; s++) {
    const st = cell.tiers[s];
    const bandTop = bld.h * ((s + 1) * 0.25);
    const bandBot = bld.h * (s * 0.25);
    const directHit = s === s0 || bandBot <= yCrush + bandH * 0.5;
    if (directHit) {
      if (st.delay > 0) {
        st.delay = 0;
        drove = true;
      }
      if (bandTop > yCrush - 0.4) {
        const penFrac = clamp((bandTop - yCrush) / bandH, 0.14, 1.0);
        const minP = clamp(0.38 + Math.sqrt(penFrac) * 0.14, 0.38, 0.52);
        if (st.p < minP) {
          st.p = minP;
          drove = true;
        }
      }
    } else if (st.p < 0.08 && st.delay <= 0) {
      st.delay = (s - s0) * 0.14;
      drove = true;
    }
  }

  if (drove) {
    bld.damaged = true;
    bld.activeCollapse = true;
    syncBuildingStandingState(bld);
  }
  return { newlyBroken, stage3Breached: cell.stage === 3 && prevStage < 3 };
}

/**
 * Knock out a specific vertical story `storyIdx ∈ {0,1,2,3}` of compartment `cell`!
 * Any intact stories ABOVE `storyIdx` in that same bay lose vertical column support and
 * slowly groan, lean, and cascade down one-by-one (`+0.62s` per story)!
 *
 * @param {KB.Building} bld
 * @param {KB.BuildingCompartment} cell
 * @param {number} storyIdx
 * @param {number} dirX @param {number} dirZ
 * @param {CityDebrisManager} debris
 * @param {import('../gfx/fx.js').FxManager} fx
 * @param {number} [extraDelay=0]
 */
export function breakCompartmentStory(bld, cell, storyIdx, dirX, dirZ, debris, fx, extraDelay = 0) {
  const s0 = clamp(storyIdx | 0, 0, 3);
  let newlyBroken = 0;

  const outX = cell.lx;
  const outZ = cell.lz;
  const olen = Math.hypot(outX, outZ) || 1;
  const bx = dirX * 0.55 + (outX / olen) * 0.65;
  const bz = dirZ * 0.55 + (outZ / olen) * 0.65;
  const blen = Math.hypot(bx, bz) || 1;
  cell.leanX = bx / blen;
  cell.leanZ = bz / blen;

  for (let s = s0; s <= 3; s++) {
    const st = cell.tiers[s];
    if (!st.falling) {
      st.falling = true;
      // Direct struck story breaks immediately (plus wave delay); overhanging upper stories groan & fail sequentially!
      st.delay = extraDelay + (s - s0) * 0.62 + (cell.idx % 3) * 0.09;
      st.p = 0.001;
      st.emitStep = 0;
      newlyBroken++;
    }
  }

  if (newlyBroken === 0) return 0;
  bld.damaged = true;
  bld.activeCollapse = true;

  const fracY = bld.h * ((s0 + 0.5) * 0.25);
  debris.spawnArchitecturalDebris(
    bld.kind,
    cell.x,
    fracY,
    cell.z,
    cell.hw * 1.5,
    cell.hd * 1.5,
    cell.leanX,
    cell.leanZ,
    bld.tier === 3 ? 6 : 4,
    bld.tier >= 2 ? 2 : 1
  );
  // Material-matched shard & dust burst right out of the punched hole!
  const matFx = getBuildingMatFx(bld.kind);
  fx.burst(cell.x + cell.leanX * cell.hw, fracY, cell.z + cell.leanZ * cell.hd, {
    count: 7,
    colors: matFx.sparkCols,
    speed: 17,
    size: 0.44,
    life: 0.62,
    dirX: cell.leanX,
    dirZ: cell.leanZ,
  });
  fx.dustPlume(cell.x, cell.z, 3, Math.max(cell.hw, cell.hd) * 2.1);

  const prevStage = cell.stage;
  syncBuildingStandingState(bld);
  return cell.stage === 3 && prevStage < 3 ? 2 : 1;
}

/**
 * Trigger structural failure on story tiers of compartment `cell` up to `targetStage` (`1` = crown/upper, `2` = mid, `3` = full bay).
 * @param {KB.Building} bld
 * @param {KB.BuildingCompartment} cell
 * @param {1|2|3} targetStage
 * @param {number} dirX @param {number} dirZ
 * @param {CityDebrisManager} debris
 * @param {import('../gfx/fx.js').FxManager} fx
 * @param {number} [extraDelay=0]
 * @returns {0|1|2}
 */
export function advanceCompartmentStage(bld, cell, targetStage, dirX, dirZ, debris, fx, extraDelay = 0) {
  if (targetStage <= cell.stage) return 0;
  const storyIdx = targetStage === 1 ? 2 : targetStage === 2 ? 1 : 0;
  return breakCompartmentStory(bld, cell, storyIdx, dirX, dirZ, debris, fx, extraDelay);
}

/**
 * Step slow progressive structural groan, hinged rigid-panel outward topple & parabolic fall on an active building.
 * @param {KB.Building} bld
 * @param {number} dt
 * @param {CityDebrisManager} debris
 * @param {import('../gfx/fx.js').FxManager} fx
 * @param {{ audio?: any, camera?: any, pixel?: any }} [hooks]
 */
export function stepBuildingCollapse(bld, dt, debris, fx, hooks) {
  const cells = bld.cells;
  const f = bld._fracture;
  if (!cells || !f) return;

  let anyActive = false;
  const matFx = getBuildingMatFx(bld.kind);
  const rate = bld.tier === 3 ? 0.25 : bld.tier === 2 ? 0.31 : 0.40;

  for (const c of cells) {
    if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
    for (let s = 0; s < 4; s++) {
      const st = c.tiers[s];
      if (!st.falling || st.p >= 1) continue;
      anyActive = true;
      if (st.delay > 0) {
        const prevD = st.delay;
        st.delay -= dt;
        if (prevD >= 0.38 && st.delay < 0.38) {
          hooks?.audio?.playStructuralGroan?.(bld.tier, c.x, c.z, bld.kind);
        }
        // Bleed warning mortar dust just before an unsupported overhanging story gives way!
        if (st.delay > 0 && st.delay < 0.22 && Math.random() < 0.18) {
          const warnY = bld.h * (s * 0.25);
          fx.burst(c.x + c.leanX * c.hw, warnY, c.z + c.leanZ * c.hd, {
            count: 1,
            colors: matFx.sparkCols,
            speed: 5,
            size: 0.35,
            life: 0.45,
          });
        }
        continue;
      }
      st.p = Math.min(1, st.p + dt * rate);

      if (st.emitStep === 0 && st.p >= 0.30) {
        st.emitStep = 1;
        emitStoryCollapseFx(bld, c, s, 1, debris, fx, hooks);
      } else if (st.emitStep === 1 && st.p >= 0.80) {
        st.emitStep = 2;
        emitStoryCollapseFx(bld, c, s, 2, debris, fx, hooks);
      }
    }
  }

  const solid = /** @type {THREE.Mesh} */ (bld.mesh.userData.solid);
  const pos = /** @type {THREE.BufferAttribute} */ (solid.geometry.attributes.position);
  const col = /** @type {THREE.BufferAttribute} */ (solid.geometry.attributes.color);
  const fxAttr = /** @type {THREE.BufferAttribute | undefined} */ (solid.geometry.attributes.aFx);
  const pArr = /** @type {Float32Array} */ (pos.array);
  const cArr = /** @type {Float32Array} */ (col.array);
  const fxArr = /** @type {Float32Array | null} */ (fxAttr ? fxAttr.array : null);
  const oPos = f.origPos;
  const oCol = f.origCol;
  const triCount = f.triCell.length;
  let fxDirty = false;

  for (let t = 0; t < triCount; t++) {
    const c = cells[f.triCell[t]];
    const s = f.triStory[t];
    const st = c.tiers[s];
    const base = t * 9;

    if (!st.falling || st.delay > 0) {
      if (writeStandingBayVertexData(f, t, c, s, st, oPos, oCol, pArr, cArr, fxArr, bld.kind)) fxDirty = true;
      continue;
    }

    const p = st.p;
    const h = f.triHash[t];
    const isNeon = f.triEmissive[t] === 1;

    // Phase 1 (p < 0.24): structural crack, 18 Hz shudder & slow initial hinge lean (0 -> 10 deg)
    // Phase 2 (p >= 0.24): rigid-panel outward rotation (up to 55 deg) & parabolic gravity fall to tilted 3D rubble pile!
    const shudder = p < 0.26 ? Math.sin(p * 135 + h * 14) * 0.16 * (p / 0.26) : 0;
    const fallT = p <= 0.22 ? 0 : (p - 0.22) / 0.78;
    const drop = Math.pow(fallT, 1.92);
    const spill = (p * 0.35 + Math.pow(fallT, 1.08) * 0.95) * (1.25 + s * 0.78 + h * 1.65);
    const rubbleH = 0.24 + h * 1.65 + (s & 1) * 0.38;

    // Rigid 3D panel rotation angle around horizontal axis perpendicular to `(c.leanX, c.leanZ)`
    // Keeps panels solid & un-squished while falling in mid-air, only settling to tilted slab angle on ground contact!
    const airAngle = p < 0.22 ? (p / 0.22) * 0.16 : 0.16 + fallT * (0.75 + h * 0.55);
    const cosA = Math.cos(airAngle);
    const sinA = Math.sin(airAngle);
    const groundContact = smoothStep01((drop - 0.78) / 0.22);
    const vertFlatten = 1 - groundContact * 0.52;
    const horizShrink = 1 - groundContact * 0.26;
    const shade = isNeon ? (p >= 0.45 ? 0.14 : Math.max(0.14, 1 - p * 3.5)) : 1 - Math.min(0.40, p * (0.22 + h * 0.26));
    if (fxArr && isNeon && p >= 0.45) {
      const i0 = t * 3;
      if (fxArr[i0 * 4 + 3] !== 0) {
        fxArr[i0 * 4 + 3] = fxArr[(i0 + 1) * 4 + 3] = fxArr[(i0 + 2) * 4 + 3] = 0;
        fxDirty = true;
      }
    }

    const cx = (oPos[base] + oPos[base + 3] + oPos[base + 6]) / 3;
    const cy = (oPos[base + 1] + oPos[base + 4] + oPos[base + 7]) / 3;
    const cz = (oPos[base + 2] + oPos[base + 5] + oPos[base + 8]) / 3;

    const targetY = cy * (1 - drop) + rubbleH * drop;
    const shiftX = c.leanX * spill + shudder + (h - 0.5) * drop * 1.25;
    const shiftZ = c.leanZ * spill - shudder * 0.7 + (0.5 - h) * drop * 1.25;

    for (let v = 0; v < 3; v++) {
      const vi = base + v * 3;
      const dx = (oPos[vi] - cx) * horizShrink;
      const dy = (oPos[vi + 1] - cy) * vertFlatten;
      const dz = (oPos[vi + 2] - cz) * horizShrink;

      // Project local offset onto `(leanX, leanZ)` radial plane and rotate rigidly by `airAngle`!
      const rad = dx * c.leanX + dz * c.leanZ;
      const perpX = dx - rad * c.leanX;
      const perpZ = dz - rad * c.leanZ;
      const rotRad = rad * cosA + dy * sinA;
      const rotY = -rad * sinA + dy * cosA;

      pArr[vi] = cx + shiftX + perpX + rotRad * c.leanX;
      pArr[vi + 1] = Math.max(0.10, targetY + rotY);
      pArr[vi + 2] = cz + shiftZ + perpZ + rotRad * c.leanZ;

      cArr[vi] = oCol[vi] * shade;
      cArr[vi + 1] = oCol[vi + 1] * shade;
      cArr[vi + 2] = oCol[vi + 2] * shade;
    }
  }

  pos.needsUpdate = true;
  col.needsUpdate = true;
  if (fxDirty && fxAttr) fxAttr.needsUpdate = true;
  bld.activeCollapse = anyActive;
}

/** @param {number} x */
function smoothStep01(x) {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}
