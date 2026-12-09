// @ts-check
/**
 * 3D Sculpted Culinary Street Hazards (`src/world/hazards.js`).
 *  - `butter`: Scalloped molten cheddar/butter pool with 3D bubbling blisters & rising steam droplets.
 *  - `frost`: Jagged permafrost rime sheet with 3D protruding ice-crystal clusters that shatter on Quake-Slams.
 *  - Bakes all 3D surface bumps into 2 shared geometries + 2 materials -> ZERO extra draw calls!
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAX_HAZARDS = 16;

/** @param {'butter' | 'frost' | 'tapioca' | 'mint_acid'} kind */
function buildHazardGeometry(kind) {
  /** @type {THREE.BufferGeometry[]} */
  const parts = [];
  const base = new THREE.CircleGeometry(1.0, kind === 'frost' ? 9 : 18);
  base.rotateX(-Math.PI / 2);
  parts.push(base);

  if (kind === 'frost') {
    // 5 jagged 3D ice-crystal shards sprouting out of the frost patch (unit-radius normalized)
    const coords = [
      [0.0, 0.0, 0.34, 0.0],
      [0.45, 0.25, 0.26, 0.22],
      [-0.42, 0.3, 0.25, -0.2],
      [0.25, -0.5, 0.24, 0.18],
      [-0.38, -0.35, 0.28, -0.24],
    ];
    for (const [cx, cz, h, tilt] of coords) {
      const cone = new THREE.ConeGeometry(0.11, h, 5);
      cone.rotateZ(tilt);
      cone.translate(cx, h * 0.45, cz);
      parts.push(cone);
    }
  } else if (kind === 'tapioca') {
    // 7 plump 3D spherical Boba Tapioca Pearls resting in sticky taro/brown-sugar syrup!
    const coords = [
      [0.0, 0.04, 0.14],
      [0.38, -0.18, 0.13],
      [-0.36, 0.24, 0.135],
      [0.18, 0.44, 0.12],
      [-0.28, -0.36, 0.125],
      [0.52, 0.26, 0.11],
      [-0.5, -0.06, 0.115],
    ];
    for (const [bx, bz, r] of coords) {
      const pearl = new THREE.IcosahedronGeometry(r, 1);
      pearl.scale(1.0, 0.86, 1.0);
      pearl.translate(bx, r * 0.65, bz);
      parts.push(pearl);
    }
  } else if (kind === 'mint_acid') {
    // 6 serrated 3D Mint-Leaf & Honeydew-Wedge crystals fizzing inside corrosive citrus-mint acid!
    const coords = [
      [0.04, 0.02, 0.24, 0.28, 0.3],
      [0.42, -0.2, 0.21, -0.22, 1.4],
      [-0.38, 0.26, 0.22, 0.24, 2.5],
      [0.2, 0.46, 0.19, -0.18, 3.7],
      [-0.34, -0.34, 0.2, 0.2, 4.9],
      [0.52, 0.24, 0.17, -0.26, 5.8],
    ];
    for (const [cx, cz, h, tilt, yaw] of coords) {
      const leaf = new THREE.ConeGeometry(0.13, h, 4);
      leaf.scale(1.35, 1.0, 0.52);
      leaf.rotateZ(tilt);
      leaf.rotateY(yaw);
      leaf.translate(cx, h * 0.42, cz);
      parts.push(leaf);
    }
  } else {
    // 5 glossy 3D molten butter/cheddar blister domes bubbling across the puddle
    const coords = [
      [0.05, 0.05, 0.15],
      [0.44, -0.22, 0.12],
      [-0.4, 0.28, 0.13],
      [0.22, 0.46, 0.1],
      [-0.32, -0.38, 0.11],
    ];
    for (const [bx, bz, r] of coords) {
      const dome = new THREE.IcosahedronGeometry(r, 1);
      dome.scale(1.3, 0.45, 1.3);
      dome.translate(bx, 0.03, bz);
      parts.push(dome);
    }
  }

  const nonIndexed = parts.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g;
    ni.deleteAttribute('uv');
    return ni;
  });
  const merged = mergeGeometries(nonIndexed, false);
  for (const g of parts) g.dispose();
  return merged;
}

export class HazardManager {
  /** @param {THREE.Scene} scene @param {import('../gfx/fx.js').FxManager} fx */
  constructor(scene, fx) {
    this.scene = scene;
    this.fx = fx;
    this._nextId = 1;

    this.butterGeo = buildHazardGeometry('butter');
    this.frostGeo = buildHazardGeometry('frost');
    this.tapiocaGeo = buildHazardGeometry('tapioca');
    this.mintGeo = buildHazardGeometry('mint_acid');

    this.butterMat = new THREE.MeshBasicMaterial({
      color: 0xf8ab22,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      toneMapped: false,
    });
    this.frostMat = new THREE.MeshBasicMaterial({
      color: 0x76e8ff,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      toneMapped: false,
    });
    this.tapiocaMat = new THREE.MeshBasicMaterial({
      color: 0x9c4ee8,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      toneMapped: false,
    });
    this.mintMat = new THREE.MeshBasicMaterial({
      color: 0x42e874,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      toneMapped: false,
    });

    /** @type {KB.GroundHazard[]} */
    this.pool = [];
    for (let i = 0; i < MAX_HAZARDS; i++) {
      /** @type {KB.HazardKind} */
      const initKind = i % 4 === 1 ? 'frost' : i % 4 === 2 ? 'tapioca' : i % 4 === 3 ? 'mint_acid' : 'butter';
      const mesh = new THREE.Mesh(this._geoFor(initKind), this._matFor(initKind));
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.position.y = 0.11 + (i % 5) * 0.008;
      scene.add(mesh);
      this.pool.push({
        id: 0,
        kind: initKind,
        x: 0,
        z: 0,
        radius: 5,
        ttl: 0,
        maxTtl: 10,
        ownerId: -1,
        mesh,
      });
    }
    this._sparkTimer = 0;
    /** @type {null | { reaction: 'thermal_shatter' | 'brulee_glaze' | 'cryo_brine', x: number, z: number, radius: number, ownerId: number }} */
    this.lastReaction = null;
  }

  /** @param {KB.HazardKind} kind */
  _geoFor(kind) {
    return kind === 'frost' ? this.frostGeo : kind === 'tapioca' ? this.tapiocaGeo : kind === 'mint_acid' ? this.mintGeo : this.butterGeo;
  }

  /** @param {KB.HazardKind} kind */
  _matFor(kind) {
    return kind === 'frost' ? this.frostMat : kind === 'tapioca' ? this.tapiocaMat : kind === 'mint_acid' ? this.mintMat : this.butterMat;
  }

  /** @param {boolean} on */
  setWarmVisibility(on) {
    if (this.pool[0]) this.pool[0].mesh.visible = on;
    if (this.pool[1]) this.pool[1].mesh.visible = on;
    if (this.pool[2]) this.pool[2].mesh.visible = on;
    if (this.pool[3]) this.pool[3].mesh.visible = on;
  }

  reset() {
    this.lastReaction = null;
    for (const h of this.pool) {
      h.ttl = 0;
      h.mesh.visible = false;
    }
  }

  /**
   * @param {KB.HazardKind} kind
   * @param {number} x @param {number} z
   * @param {number} [radius=6.5] @param {number} [duration=11] @param {number} [ownerId=0]
   */
  spawn(kind, x, z, radius = 6.5, duration = 11, ownerId = 0) {
    /** @type {null | { reaction: 'thermal_shatter' | 'brulee_glaze' | 'cryo_brine', x: number, z: number, radius: number, ownerId: number }} */
    let reaction = null;

    // #7 Cross-Culinary Elemental Hazard Reactions when opposing food pools overlap!
    for (const h of this.pool) {
      if (h.ttl <= 0 || h.kind === kind) continue;
      if (Math.hypot(h.x - x, h.z - z) <= (h.radius + radius) * 0.72) {
        const pair = [h.kind, kind].sort().join('+');
        const mx = (h.x + x) * 0.5;
        const mz = (h.z + z) * 0.5;
        const mRad = Math.max(h.radius, radius) * 1.35;
        if (pair === 'butter+frost') {
          h.ttl = 0;
          h.mesh.visible = false;
          this.fx.ring(mx, mz, 2.0, mRad * 2.1, 0xfff2b2, 0.5);
          this.fx.burst(mx, 1.8, mz, {
            count: 24,
            colors: [0xffffff, 0x7ef6ff, 0xffd24c],
            speed: 24,
            size: 0.85,
            life: 0.65,
          });
          reaction = { reaction: 'thermal_shatter', x: mx, z: mz, radius: mRad * 1.45, ownerId };
          this.lastReaction = reaction;
          return reaction;
        } else if (pair === 'butter+tapioca') {
          h.ttl = Math.max(h.ttl, 8.5);
          this.fx.ring(mx, mz, 1.5, mRad * 1.6, 0xffb84d, 0.45);
          this.fx.burst(mx, 1.4, mz, {
            count: 16,
            colors: [0xffbe3d, 0xc982ff, 0x3b1808],
            speed: 17,
            size: 0.72,
            life: 0.58,
          });
          reaction = { reaction: 'brulee_glaze', x: mx, z: mz, radius: mRad * 1.25, ownerId };
          this.lastReaction = reaction;
        } else if (pair === 'frost+mint_acid') {
          h.ttl = Math.max(h.ttl, 11.5);
          this.fx.ring(mx, mz, 1.6, mRad * 1.7, 0x72ffd4, 0.45);
          this.fx.burst(mx, 1.4, mz, {
            count: 16,
            colors: [0x72ff9e, 0x7ef6ff, 0xffffff],
            speed: 18,
            size: 0.7,
            life: 0.55,
          });
          reaction = { reaction: 'cryo_brine', x: mx, z: mz, radius: mRad * 1.3, ownerId };
          this.lastReaction = reaction;
        }
        break;
      }
    }

    for (const h of this.pool) {
      if (h.ttl > 0 && h.kind === kind && Math.hypot(h.x - x, h.z - z) < radius * 0.55) {
        h.ttl = Math.max(h.ttl, duration);
        h.maxTtl = Math.max(h.maxTtl, duration);
        h.radius = Math.min(12, Math.max(h.radius, radius));
        h.mesh.scale.set(h.radius, Math.min(4.5, h.radius * 0.52), h.radius);
        return reaction;
      }
    }

    let slot = this.pool.find((p) => p.ttl <= 0);
    if (!slot) slot = this.pool.reduce((a, b) => (a.ttl < b.ttl ? a : b));

    slot.id = this._nextId++;
    slot.kind = kind;
    slot.x = x;
    slot.z = z;
    slot.radius = radius;
    slot.ttl = duration;
    slot.maxTtl = duration;
    slot.ownerId = ownerId;
    slot.mesh.geometry = this._geoFor(kind);
    slot.mesh.material = this._matFor(kind);
    slot.mesh.position.x = x;
    slot.mesh.position.z = z;
    slot.mesh.rotation.y = (slot.id * 1.7) % (Math.PI * 2);
    slot.mesh.scale.set(radius, Math.min(4.5, radius * 0.52), radius);
    slot.mesh.visible = true;
    return reaction;
  }

  /** @param {number} x @param {number} z @param {number} bodyRadius */
  sampleAt(x, z, bodyRadius) {
    let inButter = false;
    let inFrost = false;
    let inTapioca = false;
    let inMintAcid = false;
    for (const h of this.pool) {
      if (h.ttl <= 0) continue;
      const rr = h.radius + bodyRadius * 0.45;
      const dx = x - h.x;
      const dz = z - h.z;
      if (dx * dx + dz * dz <= rr * rr) {
        if (h.kind === 'butter') inButter = true;
        else if (h.kind === 'frost') inFrost = true;
        else if (h.kind === 'tapioca') inTapioca = true;
        else if (h.kind === 'mint_acid') inMintAcid = true;
      }
    }
    return { inButter, inFrost, inTapioca, inMintAcid };
  }

  /** @param {number} x @param {number} z @param {number} radius */
  shatterFrostAt(x, z, radius) {
    let shattered = false;
    for (const h of this.pool) {
      if (h.ttl <= 0 || h.kind !== 'frost') continue;
      if (Math.hypot(h.x - x, h.z - z) <= h.radius + radius * 0.6) {
        h.ttl = 0;
        h.mesh.visible = false;
        shattered = true;
        this.fx.burst(h.x, 1.0, h.z, {
          count: 16,
          colors: [0x8ef2ff, 0xffffff, 0x48b8e8],
          speed: 20,
          size: 0.78,
          life: 0.65,
        });
      }
    }
    return shattered;
  }

  /** @param {number} dt */
  update(dt) {
    this._sparkTimer += dt;
    const emit = this._sparkTimer >= 0.24;
    if (emit) this._sparkTimer = 0;

    for (const h of this.pool) {
      if (h.ttl <= 0) continue;
      h.ttl -= dt;
      if (h.ttl <= 0) {
        h.mesh.visible = false;
        continue;
      }
      if (emit && Math.random() < 0.45) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * h.radius * 0.8;
        this.fx.burst(h.x + Math.cos(a) * r, 0.35, h.z + Math.sin(a) * r, {
          count: 1,
          colors:
            h.kind === 'butter'
              ? [0xffd86b, 0xfff4d2]
              : h.kind === 'tapioca'
                ? [0xc982ff, 0xffe4bd, 0x3b1236]
                : h.kind === 'mint_acid'
                  ? [0x6eff92, 0xecff96, 0xffffff]
                  : [0xb4f8ff, 0xffffff],
          speed: 4.0,
          size: 0.38,
          life: 0.55,
          grav: -4.2,
        });
      }
    }
  }
}
