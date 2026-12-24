// @ts-check
/**
 * 3D Sculpted Culinary Street Hazards (`src/world/hazards.js`).
 *  - `butter`: Scalloped molten cheddar/butter pool with 3D bubbling blisters & rising steam droplets.
 *  - `frost`: Jagged permafrost rime sheet with 3D protruding ice-crystal clusters that shatter on Quake-Slams.
 *  - Bakes all 3D surface bumps into 2 shared geometries + 2 materials -> ZERO extra draw calls!
 */
import { who } from '../combat/callout-words.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FX_TIME, SHADE } from '../gfx/build.js';
import { ensureIndexedGeometry, getCachedUnitIcosahedron } from '../gfx/geo-index.js';

const MAX_HAZARDS = 16;

/** @param {'butter' | 'frost' | 'tapioca' | 'mint_acid'} kind */
function buildHazardGeometry(kind) {
  /** @type {THREE.BufferGeometry[]} */
  const parts = [];
  const base = new THREE.CircleGeometry(1.0, 18);
  base.rotateX(-Math.PI / 2);
  parts.push(base);

  if (kind === 'frost') {
    // 5 paired hexagonal permafrost crystal clusters (10 shards total) sprouting out of the rime patch!
    const coords = [
      [0.0, 0.0, 0.36, 0.05],
      [0.45, 0.25, 0.28, 0.24],
      [-0.42, 0.3, 0.27, -0.22],
      [0.25, -0.5, 0.25, 0.2],
      [-0.38, -0.35, 0.3, -0.26],
    ];
    for (const [cx, cz, h, tilt] of coords) {
      const cone = new THREE.ConeGeometry(0.11, h, 6);
      cone.rotateZ(tilt);
      cone.translate(cx, h * 0.46, cz);
      parts.push(cone);
      const sub = new THREE.ConeGeometry(0.068, h * 0.64, 6);
      sub.rotateZ(-tilt * 1.15);
      sub.rotateX(0.22);
      sub.translate(cx + 0.09, h * 0.3, cz - 0.07);
      parts.push(sub);
    }
  } else if (kind === 'tapioca') {
    // 7 hero 3D Boba Pearls + 5 smaller half-submerged pearls resting in sticky taro/brown-sugar syrup!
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
      const pearl = getCachedUnitIcosahedron(1);
      pearl.scale(r, r * 0.86, r);
      pearl.translate(bx, r * 0.65, bz);
      parts.push(pearl);
    }
    for (const [bx, bz, r] of [
      [-0.14, 0.28, 0.092],
      [0.26, -0.44, 0.088],
      [-0.54, -0.28, 0.085],
      [0.54, -0.04, 0.095],
      [0.02, -0.26, 0.09],
    ]) {
      const mini = getCachedUnitIcosahedron(1);
      mini.scale(r, r * 0.84, r);
      mini.translate(bx, r * 0.45, bz);
      parts.push(mini);
    }
  } else if (kind === 'mint_acid') {
    // 6 paired serrated 3D Mint-Leaf crystal clusters + 5 fizzing citrus acid domes!
    const coords = [
      [0.04, 0.02, 0.25, 0.28, 0.3],
      [0.42, -0.2, 0.22, -0.22, 1.4],
      [-0.38, 0.26, 0.23, 0.24, 2.5],
      [0.2, 0.46, 0.2, -0.18, 3.7],
      [-0.34, -0.34, 0.21, 0.2, 4.9],
      [0.52, 0.24, 0.18, -0.26, 5.8],
    ];
    for (const [cx, cz, h, tilt, yaw] of coords) {
      const leaf = new THREE.ConeGeometry(0.12, h, 4);
      leaf.scale(1.42, 1.0, 0.42);
      leaf.rotateZ(tilt);
      leaf.rotateY(yaw);
      leaf.translate(cx, h * 0.42, cz);
      parts.push(leaf);
      const twin = new THREE.ConeGeometry(0.09, h * 0.72, 4);
      twin.scale(1.38, 1.0, 0.4);
      twin.rotateZ(-tilt * 0.9);
      twin.rotateY(yaw + 0.75);
      twin.translate(cx - 0.06, h * 0.3, cz + 0.06);
      parts.push(twin);
    }
    for (const [bx, bz, r] of [
      [-0.18, 0.14, 0.065],
      [0.26, 0.18, 0.06],
      [-0.12, -0.46, 0.068],
      [0.46, -0.42, 0.058],
      [-0.52, -0.02, 0.062],
    ]) {
      const fizz = getCachedUnitIcosahedron(1);
      fizz.scale(r * 1.2, r * 0.55, r * 1.2);
      fizz.translate(bx, 0.025, bz);
      parts.push(fizz);
    }
  } else {
    // 5 primary simmering butter blisters + 6 clustered smaller cheddar foam bubbles
    const coords = [
      [0.05, 0.05, 0.15, 0.46],
      [0.44, -0.22, 0.12, 0.46],
      [-0.4, 0.28, 0.13, 0.46],
      [0.22, 0.46, 0.1, 0.46],
      [-0.32, -0.38, 0.11, 0.46],
      [-0.14, -0.18, 0.082, 0.58],
      [0.34, 0.16, 0.078, 0.58],
      [-0.56, 0.04, 0.072, 0.58],
      [0.04, -0.48, 0.075, 0.58],
      [0.54, 0.36, 0.068, 0.58],
      [-0.18, 0.48, 0.07, 0.58],
    ];
    for (const [bx, bz, r, sy] of coords) {
      const dome = getCachedUnitIcosahedron(1);
      dome.scale(r * 1.26, r * sy, r * 1.26);
      dome.translate(bx, 0.03, bz);
      parts.push(dome);
    }
  }

  const indexed = parts.map((g) => {
    g.deleteAttribute('uv');
    return ensureIndexedGeometry(g);
  });
  const merged = mergeGeometries(indexed, false);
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

    /**
     * Single shared, boot-warmed animated 3D pixel-art puddle shader (`0` extra draw calls, `0` new shaders!)
     * Renders organic scalloped/crystalline edges, directional 3D cel relief on pearls/crystals/blisters, & HDR catchlights.
     * @param {number} coreHex @param {number} rimHex @param {number} kindIdx
     */
    const mkHazardMat = (coreHex, rimHex, kindIdx) =>
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        uniforms: {
          uTime: FX_TIME,
          uCore: { value: new THREE.Color(coreHex) },
          uRim: { value: new THREE.Color(rimHex) },
          uKind: { value: kindIdx },
          uCool: SHADE.cool,
          uWarm: SHADE.warm,
          uDarkness: SHADE.dark,
          uPixOff: SHADE.off,
          uSunDir: SHADE.sunDir,
        },
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uKind;
          out vec3 vPos;
          out vec3 vNormal;
          out vec3 vViewNormal;
          void main() {
            vec3 pos = position;
            float bLift = smoothstep(0.022, 0.055, pos.y) * step(0.2, abs(uKind - 1.0));
            pos.y += bLift * 0.016 * sin(uTime * 4.5 + pos.x * 9.0 + pos.z * 7.0);
            vPos = pos;
            vNormal = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
            vViewNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uCore;
          uniform vec3 uRim;
          uniform float uKind;
          uniform vec3 uCool;
          uniform vec3 uWarm;
          uniform float uDarkness;
          uniform vec2 uPixOff;
          uniform vec3 uSunDir;
          in vec3 vPos;
          in vec3 vNormal;
          in vec3 vViewNormal;
          layout(location = 0) out vec4 pc_fragColor;
          layout(location = 1) out highp vec4 kbNormalOut;
          float hBayer(vec2 p) {
            ivec2 q = ivec2(mod(p, 4.0));
            const int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
            return float(m[q.x + q.y * 4]) * 0.0625;
          }
          void main() {
            float r = length(vPos.xz);
            float ang = atan(vPos.z, vPos.x);
            float is3D = step(0.024, vPos.y);
            float edgeLim = uKind < 0.5
              ? 0.84 + 0.13 * sin(ang * 5.0 + uTime * 0.85) * cos(ang * 3.0 - uTime * 0.55)
              : uKind < 1.5
                ? 0.78 + 0.19 * abs(sin(ang * 4.5 + 0.35))
                : uKind < 2.5
                  ? 0.85 + 0.12 * sin(ang * 4.0 + 0.7) * cos(ang * 2.0)
                  : 0.82 + 0.15 * sin(ang * 7.0 + uTime * 1.35);
            if (is3D < 0.5) {
              float bay = hBayer(gl_FragCoord.xy + uPixOff);
              if (r > edgeLim - (1.0 - bay) * 0.13) discard;
            }
            vec3 sunDir = normalize(uSunDir);
            float ndl = clamp(dot(normalize(vNormal), sunDir), 0.0, 1.0);
            float cel = floor(ndl * 3.0 + 0.5) / 3.0;
            float bubble = sin(r * 7.8 - uTime * 4.2 + sin(ang * 3.0 + uTime * 1.4) * 0.9);
            float ring = step(0.54, bubble) * smoothstep(0.10, 0.88, r);
            float edge = smoothstep(0.68, 0.94, r);
            float lumScale = mix(1.0, 0.72, clamp(uDarkness, 0.0, 1.0));
            vec3 col = mix(uCore * mix(vec3(0.78), uCool, 0.32), uCore * 1.08, step(0.12, bubble)) * lumScale;
            col = mix(col, uRim * mix(vec3(1.08), uWarm, 0.22) * lumScale, max(ring * 0.56, edge * 0.72));
            if (uKind > 0.5 && uKind < 1.5) {
              // Faceted frost rime lines + crystalline ice shards with HDR white-cyan tips
              float crack = step(0.86, abs(sin((vPos.x * 6.2 + vPos.z * 4.4) * 1.8) * cos((vPos.x * 3.8 - vPos.z * 6.6) * 1.5)));
              col = mix(col, uRim * 1.15 * lumScale, crack * 0.5);
              if (is3D > 0.5) {
                vec3 crystalCol = mix(uCore * 0.65, uRim * 1.32, clamp(cel * 0.75 + vPos.y * 2.4, 0.0, 1.0)) * lumScale;
                col = crystalCol + vec3(0.9, 1.0, 1.05) * step(0.84, ndl) * 0.5 * lumScale;
              }
            } else if (uKind > 1.5 && uKind < 2.5) {
              // Swirling taro milk-tea cream + glossy dark obsidian-plum 3D boba pearls with wet specular catchlights
              float swirl = step(0.45, sin(ang * 2.0 + r * 5.2 - uTime * 1.8));
              col = mix(col, uRim * 1.08 * lumScale, swirl * 0.35);
              if (is3D < 0.5) {
                col += uRim * smoothstep(0.68, 0.92, r) * (0.24 + 0.12 * sin(uTime * 3.8)) * lumScale;
              } else {
                vec3 pearlBase = mix(vec3(0.014, 0.004, 0.024), vec3(0.085, 0.025, 0.135), cel) * lumScale;
                float wetSpec = step(0.82, ndl);
                col = pearlBase + vec3(1.15, 0.96, 1.25) * wetSpec * 0.92 * lumScale;
              }
            } else if (uKind > 2.5) {
              // Fizzing corrosive mint acid + glowing chartreuse serrated mint crystal crests
              float fizz = step(0.88, sin(vPos.x * 13.0 + uTime * 5.2) * cos(vPos.z * 13.0 - uTime * 4.4));
              col += uRim * fizz * 0.44 * lumScale;
              if (is3D < 0.5) {
                col += uRim * smoothstep(0.70, 0.92, r) * (0.26 + 0.14 * cos(uTime * 4.2 + ang * 3.0)) * lumScale;
              } else {
                col = mix(uCore * 0.72, uRim * 1.32, clamp(cel * 0.7 + vPos.y * 2.8, 0.0, 1.0)) * lumScale;
              }
            } else if (is3D > 0.5) {
              // Simmering 3D molten butter/cheddar blisters with warm glossy specular domes
              col = (mix(uCore * 0.92, uRim * 1.28, cel) + vec3(1.0, 0.95, 0.75) * step(0.85, ndl) * 0.56) * lumScale;
            }
            float meniscus = is3D < 0.5 ? smoothstep(edgeLim - 0.14, edgeLim - 0.02, r) : 0.0;
            col *= 1.0 - meniscus * 0.38;
            float glint = step(0.90, sin(vPos.x * 9.0 + uTime * 3.0) * cos(vPos.z * 9.0 - uTime * 2.4));
            col += mix(uWarm, vec3(1.0), 0.6) * glint * 0.34 * lumScale;
            pc_fragColor = vec4(col, 1.0);
            kbNormalOut = vec4(normalize(vViewNormal) * 0.5 + 0.5, 1.0);
          }`,
        transparent: false,
        depthWrite: true,
        toneMapped: false,
      });

    this.butterMat = mkHazardMat(0xf49c18, 0xffe876, 0.0);
    this.frostMat = mkHazardMat(0x4ac8f5, 0xdcf9ff, 1.0);
    this.tapiocaMat = mkHazardMat(0x7c34c8, 0xe498ff, 2.0);
    this.mintMat = mkHazardMat(0x28c860, 0xb8ff88, 3.0);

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
    this._reactClock = 0;
    /** @type {Record<string, { at: number, x: number, z: number }>} */
    this._pairCd = {};
    /** @type {Array<{ reaction: 'thermal_shatter' | 'brulee_glaze' | 'cryo_brine' | 'grease_blaze' | 'caustic_pop' | 'cryo_pearl_hail', x: number, z: number, radius: number, ownerId: number }>} */
    this.pendingReactions = [];
    this._slamCd = new WeakMap();
    /** @type {null | { reaction: 'thermal_shatter' | 'brulee_glaze' | 'cryo_brine' | 'grease_blaze' | 'caustic_pop' | 'cryo_pearl_hail', x: number, z: number, radius: number, ownerId: number }} */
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
    this.pendingReactions.length = 0;
    this.lastReaction = null;
    this._reactClock = 0;
    this._pairCd = {};
    this._slamCd = new WeakMap();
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
    /** @type {null | { reaction: 'thermal_shatter' | 'brulee_glaze' | 'cryo_brine' | 'grease_blaze' | 'caustic_pop' | 'cryo_pearl_hail', x: number, z: number, radius: number, ownerId: number }} */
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
          this.fx.spawnScar?.(mx, mz, 0, mRad * 0.9, 'frost_crater');
          reaction = { reaction: 'thermal_shatter', x: mx, z: mz, radius: mRad * 1.45, ownerId };
          this.lastReaction = reaction;
          this.pendingReactions.push(reaction);
          return reaction;
        } else if (pair === 'butter+tapioca') {
          h.ttl = Math.max(h.ttl, 8.5);
          const cd = this._pairCd[pair];
          if (!cd || this._reactClock - cd.at >= 2.4 || Math.hypot(mx - cd.x, mz - cd.z) >= 14) {
            this._pairCd[pair] = { at: this._reactClock, x: mx, z: mz };
            this.fx.ring(mx, mz, 1.5, mRad * 1.6, 0xffb84d, 0.45);
            this.fx.burst(mx, 1.4, mz, { count: 16, colors: [0xffbe3d, 0xc982ff, 0x3b1808], speed: 17, size: 0.72, life: 0.58 });
            this.fx.spawnScar?.(mx, mz, 0, mRad * 0.8, 'taro_scorch');
            reaction = { reaction: 'brulee_glaze', x: mx, z: mz, radius: mRad * 1.25, ownerId };
            this.lastReaction = reaction;
            this.pendingReactions.push(reaction);
          }
        } else if (pair === 'frost+mint_acid') {
          h.ttl = Math.max(h.ttl, 11.5);
          const cd = this._pairCd[pair];
          if (!cd || this._reactClock - cd.at >= 2.4 || Math.hypot(mx - cd.x, mz - cd.z) >= 14) {
            this._pairCd[pair] = { at: this._reactClock, x: mx, z: mz };
            this.fx.ring(mx, mz, 1.6, mRad * 1.7, 0x72ffd4, 0.45);
            this.fx.burst(mx, 1.4, mz, { count: 16, colors: [0x72ff9e, 0x7ef6ff, 0xffffff], speed: 18, size: 0.7, life: 0.55 });
            this.fx.spawnScar?.(mx, mz, 0, mRad * 0.85, 'acid_burn');
            reaction = { reaction: 'cryo_brine', x: mx, z: mz, radius: mRad * 1.3, ownerId };
            this.lastReaction = reaction;
            this.pendingReactions.push(reaction);
          }
        } else if (pair === 'butter+mint_acid') {
          h.ttl = 0;
          h.mesh.visible = false;
          this.fx.ring(mx, mz, 2.0, mRad * 2.0, 0xffcc42, 0.52);
          this.fx.burst(mx, 2.0, mz, {
            count: 22,
            colors: [0xffc838, 0x6eff9e, 0xffffff],
            speed: 23,
            size: 0.82,
            life: 0.62,
          });
          this.fx.spawnScar?.(mx, mz, 0, mRad * 0.95, 'scorch');
          reaction = { reaction: 'grease_blaze', x: mx, z: mz, radius: mRad * 1.4, ownerId };
          this.lastReaction = reaction;
          this.pendingReactions.push(reaction);
          return reaction;
        } else if (pair === 'mint_acid+tapioca') {
          h.ttl = 0;
          h.mesh.visible = false;
          this.fx.ring(mx, mz, 1.8, mRad * 1.9, 0xd478ff, 0.5);
          this.fx.burst(mx, 1.8, mz, {
            count: 20,
            colors: [0xd478ff, 0x6effa4, 0xffffff],
            speed: 21,
            size: 0.78,
            life: 0.6,
          });
          this.fx.spawnScar?.(mx, mz, 0, mRad * 0.9, 'taro_scorch');
          reaction = { reaction: 'caustic_pop', x: mx, z: mz, radius: mRad * 1.35, ownerId };
          this.lastReaction = reaction;
          this.pendingReactions.push(reaction);
          return reaction;
        } else if (pair === 'frost+tapioca') {
          h.ttl = Math.max(h.ttl, 9.0);
          const cd = this._pairCd[pair];
          if (!cd || this._reactClock - cd.at >= 2.4 || Math.hypot(mx - cd.x, mz - cd.z) >= 14) {
            this._pairCd[pair] = { at: this._reactClock, x: mx, z: mz };
            this.fx.ring(mx, mz, 1.8, mRad * 1.8, 0xa8d8ff, 0.52);
            this.fx.burst(mx, 1.8, mz, {
              count: 20,
              colors: [0x9ef4ff, 0xd488ff, 0xffffff],
              speed: 22,
              size: 0.78,
              life: 0.6,
            });
            this.fx.spawnScar?.(mx, mz, 0, mRad * 0.9, 'frost_crater');
            reaction = { reaction: 'cryo_pearl_hail', x: mx, z: mz, radius: mRad * 1.35, ownerId };
            this.lastReaction = reaction;
            this.pendingReactions.push(reaction);
          }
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

  /**
   * @param {number} x @param {number} z @param {number} radius
   * @param {any[] | null} [fighters=null] @param {number} [attackerSlot=-1] @param {number} [clockTime=0]
   */
  shatterFrostAt(x, z, radius, fighters = null, attackerSlot = -1, clockTime = 0) {
    let shattered = false;
    for (const h of this.pool) {
      if (h.ttl <= 0 || h.kind !== 'frost') continue;
      if (Math.hypot(h.x - x, h.z - z) <= h.radius + radius * 0.6) {
        h.ttl = 0;
        h.mesh.visible = false;
        shattered = true;
        this.fx.ring(h.x, h.z, 1.6, h.radius + 5.5, 0x8ef2ff, 0.52);
        this.fx.burst(h.x, 1.0, h.z, {
          count: 16,
          colors: [0x8ef2ff, 0xffffff, 0x48b8e8],
          speed: 20,
          size: 0.78,
          life: 0.65,
        });
        for (const f of fighters || []) {
          if (!f?.isAlive || f.slot === attackerSlot) continue;
          if (Math.hypot(f.x - h.x, f.z - h.z) <= h.radius + (f.spec?.radius || 4) * 0.65) {
            f.cryoSlowTimer = Math.max(f.cryoSlowTimer || 0, 1.8);
            f.receiveHit?.({ damage: 48, armorDamage: 24, balanceDamage: 30, knockX: 0, knockZ: 0, attackerX: h.x, attackerZ: h.z, clockTime });
          }
        }
      }
    }
    return shattered;
  }

  /**
   * Reward knocking or slamming an enemy Titan into any opposing elemental street pool!
   * @param {any} f @param {any[]} fighters @param {any} resolver
   */
  tryHazardSlam(f, fighters, resolver) {
    if (!f?.isAlive) return false;
    const slammed = f.phase === 'toppled' || Math.hypot(f.knockVx || 0, f.knockVz || 0) >= 12.0;
    if (!slammed) return false;
    const prevT = this._slamCd?.get(f) ?? -99;
    const now = this._reactClock || 0;
    if (now - prevT < 2.5) return false;
    for (const h of this.pool) {
      if (h.ttl <= 0 || h.ownerId === f.slot) continue;
      if (
        (h.kind === 'butter' && f.spec?.id === 'sandwich_tortoise') ||
        (h.kind === 'frost' && f.spec?.id === 'yogurt_yeti') ||
        (h.kind === 'tapioca' && f.spec?.id === 'boba_basilisk') ||
        (h.kind === 'mint_acid' && f.spec?.id === 'melon_mint_mantis')
      ) continue;
      if (Math.hypot(f.x - h.x, f.z - h.z) > h.radius + (f.spec?.radius || 4) * 0.45) continue;
      this._slamCd?.set(f, now);
      const col = h.kind === 'frost' ? 0x8ef2ff : h.kind === 'tapioca' ? 0xd488ff : h.kind === 'mint_acid' ? 0x6effa4 : 0xffbe38;
      this.fx.ring(f.x, f.z, 1.8, 10.5, col, 0.46);
      this.fx.burst(f.x, 2.2, f.z, { count: 14, colors: [col, 0xffffff], speed: 18, size: 0.66, life: 0.5 });
      if (h.kind === 'frost') f.cryoSlowTimer = Math.max(f.cryoSlowTimer || 0, 2.2);
      else if (h.kind === 'tapioca') f.rootGlazeTimer = Math.max(f.rootGlazeTimer || 0, 1.6);
      else if (h.kind === 'mint_acid') f._brineShredTimer = Math.max(f._brineShredTimer || 0, 2.4);
      else if (h.kind === 'butter') this.fx?.spawnScar?.(f.x, f.z, 0, 3.8, 'scorch');
      const armorDmg = h.kind === 'butter' ? 28 : 18;
      f.receiveHit?.({ damage: 32, armorDamage: armorDmg, balanceDamage: 22, knockX: 0, knockZ: 0, attackerX: h.x, attackerZ: h.z, clockTime: resolver.clockTime || 0 });
      const atk = fighters.find((c) => c?.isAlive && c.slot === h.ownerId);
      if (atk) atk.boil = Math.min(100, (atk.boil || 0) + 10);
      resolver.audio?.playCulinaryReaction?.(h.kind === 'frost' ? 'thermal_shatter' : h.kind === 'mint_acid' ? 'caustic_pop' : 'grease_blaze', f.x, f.z);
      resolver.onCombatCallout?.('Bad landing', `${who(f)} fell in ${h.kind === 'butter' ? 'hot butter' : h.kind === 'frost' ? 'the frost' : h.kind === 'tapioca' ? 'the syrup' : 'the acid'}`, '#ffe066');
      return true;
    }
    return false;
  }

  /** @param {number} dt */
  update(dt) {
    this._reactClock = (this._reactClock || 0) + dt;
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
      // Smooth splash-in pop & shrink-out ease so culinary hazards materialize and dissolve organically!
      const age = Math.max(0, h.maxTtl - h.ttl);
      const popIn = age < 0.22 ? 0.35 + (age / 0.22) * 0.72 : age < 0.34 ? 1.07 - ((age - 0.22) / 0.12) * 0.07 : 1.0;
      const fadeOut = h.ttl < 1.15 ? Math.max(0.05, h.ttl / 1.15) : 1.0;
      const sc = popIn * fadeOut;
      h.mesh.scale.set(h.radius * sc, Math.min(4.5, h.radius * 0.52) * sc, h.radius * sc);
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
