// @ts-check
/**
 * 100% Organic, Culinary & Human-City Procedural Geometry Builder + Stepped Pixel-Toon Shader.
 * Adapted from Harvest Protocol's Builder architecture with zero robotic/mech plate shaders:
 *  - 16-tile 32x32 procedural surface detail atlas (bread crumb, reptile scale, char crust, wood grain,
 *    lettuce leaf, molten cheddar/butter, concrete facade, asphalt, glass windows, frost fur, berry glaze,
 *    sesame seeds, seared bacon, ice crystal facets, wafer grid, tomato pores).
 *  - Per-material highlight classes (matte, wet scale, bread, molten gloss, produce, leaf, ice crystal, glass, fur).
 *  - Dynamic `uBoil` internal core glow for dorsal food seams, `uWound` fracture darkening, and `uOcclude`
 *    unified alpha-translucency for skyscrapers crossing between the isometric camera and either Titan.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KEY_CLASS, KEY_TILE } from './atlas-patterns.js';
import { FX_TIME, SHADE, FLUTTER_KEYS, createToonMaterial, WORLD_TOON, SHARED_GLOW, createOccGlowMaterial, setWindSway } from './build-shaders.js';
import { ensureIndexedGeometry, getCachedUnitIcosahedron } from './geo-index.js';

export { FX_TIME, SHADE, FLUTTER_KEYS, createToonMaterial, WORLD_TOON, SHARED_GLOW, createOccGlowMaterial, setWindSway };

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _c = new THREE.Color();

let _defaultLodScale = 1;

/**
 * Temporarily scope procedural tessellation density for half-scale minions or small instanced props.
 * Reversible, exception-safe, and preserves exact silhouettes, vertex colors, and smooth welded normals.
 * @template T
 * @param {number} scale
 * @param {() => T} fn
 * @returns {T}
 */
export function withBuilderLod(scale, fn) {
  const prev = _defaultLodScale;
  _defaultLodScale = Math.max(0.45, Math.min(1, scale));
  try {
    return fn();
  } finally {
    _defaultLodScale = prev;
  }
}

export class Builder {
  /** @param {Record<string, number>} [pal] */
  constructor(pal = {}) {
    this.pal = pal;
    /** @type {Map<number, string>} */
    this._hexKey = new Map();
    for (const k of Object.keys(pal)) {
      if (!this._hexKey.has(pal[k])) this._hexKey.set(pal[k], k);
    }
    /** @type {THREE.BufferGeometry[]} */
    this.solid = [];
    /** @type {THREE.BufferGeometry[]} */
    this.glow = [];
    /** Body-hull lofts awaiting `weldTitanSkin` (geometry + recorded grids). @type {THREE.BufferGeometry[]} */
    this.hull = [];
    /** @type {import('./skin-field.js').HullGrid[]} */
    this.hullGrids = [];
    this.hullNext = false;
    this.inlineGlow = false;
    this.keepNonIndexed = false;
    this.subdiv = false;
    this.ao = 0.24;
    this.fk = 0;
    this.ox = 0;
    this.oy = 0;
    this.oz = 0;
    this.oyaw = 0;
    this.uvScale = 0.36;
    this.lodScale = _defaultLodScale;
  }

  /** @param {number} x @param {number} y @param {number} z @param {number} [yaw=0] */
  at(x = 0, y = 0, z = 0, yaw = 0) {
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.oyaw = yaw;
    return this;
  }

  /** @param {number} k */
  flex(k = 0) {
    this.fk = k;
    return this;
  }

  /** @param {string | number} c */
  _color(c) {
    const hex = typeof c === 'string' ? (this.pal[c] ?? 0xff00ff) : c;
    return _c.setHex(hex);
  }

  /** @param {string | number} c */
  _tileAndClass(c) {
    const key = typeof c === 'string' ? c : this._hexKey.get(c);
    if (key) {
      const tile = KEY_TILE[key] ?? 2;
      const cls = KEY_CLASS[key] ?? 1;
      return tile + 32 * cls;
    }
    // Never fall back to Tile 7 (skyscraper office windows)! Use smooth organic sheen on characters, subtle stone grain on empty-pal world builders.
    return this._hexKey.size > 0 ? 32 : 8;
  }

  /**
   * @param {THREE.BufferGeometry} geo
   * @param {string | number} color
   * @param {number} glowMul
   * @param {number} x @param {number} y @param {number} z
   * @param {number} rx @param {number} ry @param {number} rz
   */
  _push(geo, color, glowMul, x, y, z, rx, ry, rz) {
    const g = this.keepNonIndexed
      ? geo.index
        ? geo.toNonIndexed()
        : geo
      : ensureIndexedGeometry(geo);
    if (g !== geo) geo.dispose();
    g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const n = pos.count;

    let fk = this.fk;
    if (!fk && !glowMul && typeof color === 'string' && FLUTTER_KEYS[/** @type {keyof typeof FLUTTER_KEYS} */ (color)]) {
      fk = FLUTTER_KEYS[/** @type {keyof typeof FLUTTER_KEYS} */ (color)];
    }

    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s);
    g.applyMatrix4(_m);
    if (this.oyaw || this.ox || this.oy || this.oz) {
      _m.makeRotationY(this.oyaw).setPosition(this.ox, this.oy, this.oz);
      g.applyMatrix4(_m);
    }

    const col = new Float32Array(n * 3);
    const fx = new Float32Array(n * 4);
    const base = this._color(color);
    const nor = g.attributes.normal;
    const inlineEmissive = glowMul > 0 && this.inlineGlow;
    const tid = inlineEmissive ? 32 * 9 : glowMul ? 0 : this._tileAndClass(color);

    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      const yy = pos.getY(i);
      if (yy < minY) minY = yy;
      if (yy > maxY) maxY = yy;
    }
    const span = maxY - minY || 1;
    const cr = base.r;
    const cg = base.g;
    const cb = base.b;

    const tallWorldStruct = !glowMul && minY < 0.8 && maxY > 2.6 && this.ao > 0;
    for (let i = 0; i < n; i++) {
      const yy = pos.getY(i);
      const baseAo = tallWorldStruct && yy < 2.2 ? 0.88 + 0.12 * (Math.max(0, yy) / 2.2) : 1.0;
      const k = glowMul ? glowMul : (1 - this.ao * (1 - (yy - minY) / span)) * baseAo;
      col[i * 3] = cr * k;
      col[i * 3 + 1] = cg * k;
      col[i * 3 + 2] = cb * k;

      const ax = Math.abs(nor.getX(i));
      const ay = Math.abs(nor.getY(i));
      const az = Math.abs(nor.getZ(i));
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      let u = px;
      let v = yy;
      if (ay >= ax && ay >= az) {
        u = px;
        v = pz;
      } else if (ax >= az) {
        u = pz;
        v = yy;
      }
      fx[i * 4] = u * this.uvScale;
      fx[i * 4 + 1] = v * this.uvScale;
      fx[i * 4 + 2] = tid;
      fx[i * 4 + 3] = fk;
    }

    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
    (glowMul && !inlineEmissive ? this.glow : this.solid).push(g);
    return this;
  }

  /** Rounded organic box (bread slabs, muscles, snouts, limbs). */
  rbox(c, w, h, d, x = 0, y = 0, z = 0, rv = 0.16, rx = 0, ry = 0, rz = 0) {
    const seg = this.lodScale < 0.8 || Math.max(w, h, d) <= 2.2 ? 2 : 3;
    const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
    const dims = [w, h, d].slice().sort((a, b) => a - b);
    const R = Math.max(rv * 1.5, dims[1] * 0.28);
    const rr = [Math.min(R, w * 0.48), Math.min(R, h * 0.48), Math.min(R, d * 0.48)];
    const hf = [w / 2, h / 2, d / 2];
    const p = g.attributes.position;
    const nm = g.attributes.normal;
    const v = [0, 0, 0];
    const e = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      v[0] = p.getX(i);
      v[1] = p.getY(i);
      v[2] = p.getZ(i);
      let len = 0;
      for (let k = 0; k < 3; k++) {
        const lim = hf[k] - rr[k];
        const q = Math.max(-lim, Math.min(lim, v[k]));
        e[k] = (v[k] - q) / (rr[k] || 1);
        len += e[k] * e[k];
        v[k] = q;
      }
      if (len > 1e-8) {
        len = Math.sqrt(len);
        let nl = 0;
        for (let k = 0; k < 3; k++) {
          v[k] += (e[k] / len) * rr[k];
          e[k] = e[k] / len / (rr[k] || 1);
          nl += e[k] * e[k];
        }
        nl = Math.sqrt(nl) || 1;
        p.setXYZ(i, v[0], v[1], v[2]);
        nm.setXYZ(i, e[0] / nl, e[1] / nl, e[2] / nl);
      }
    }
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }

  box(c, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (this.subdiv && (w > 3.2 || h > 3.2 || d > 3.2)) {
      const sx = w > 3.2 ? Math.min(6, Math.max(2, Math.round(w / 3.4))) : 1;
      const sy = h > 3.2 ? Math.min(8, Math.max(2, Math.round(h / 3.1))) : 1;
      const sz = d > 3.2 ? Math.min(6, Math.max(2, Math.round(d / 3.4))) : 1;
      return this._push(new THREE.BoxGeometry(w, h, d, sx, sy, sz), c, 0, x, y, z, rx, ry, rz);
    }
    return this._push(new THREE.BoxGeometry(w, h, d), c, 0, x, y, z, rx, ry, rz);
  }

  gbox(c, glowMul, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (this.subdiv && (w > 3.2 || d > 3.2)) {
      const sx = w > 3.2 ? Math.min(6, Math.max(2, Math.round(w / 3.2))) : 1;
      const sz = d > 3.2 ? Math.min(6, Math.max(2, Math.round(d / 3.2))) : 1;
      return this._push(new THREE.BoxGeometry(w, h, d, sx, 1, sz), c, glowMul, x, y, z, rx, ry, rz);
    }
    return this._push(new THREE.BoxGeometry(w, h, d), c, glowMul, x, y, z, rx, ry, rz);
  }

  tbox(c, w, h, d, tx, tz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) {
        p.setX(i, p.getX(i) * tx);
        p.setZ(i, p.getZ(i) * tz);
      }
    }
    g.computeVertexNormals();
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }

  cyl(c, rTop, rBot, h, seg = 14, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const nSeg = this.lodScale < 0.99 ? Math.max(6, Math.round(seg * this.lodScale)) : Math.max(8, seg);
    return this._push(new THREE.CylinderGeometry(rTop, rBot, h, nSeg), c, 0, x, y, z, rx, ry, rz);
  }

  gcyl(c, glowMul, rTop, rBot, h, seg = 14, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const nSeg = this.lodScale < 0.99 ? Math.max(6, Math.round(seg * this.lodScale)) : Math.max(8, seg);
    return this._push(new THREE.CylinderGeometry(rTop, rBot, h, nSeg), c, glowMul, x, y, z, rx, ry, rz);
  }

  ball(c, r, detail = 1, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    const effR = Math.abs(r) * Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)) * this.lodScale;
    const capDet = effR < 0.72 ? Math.min(detail, 1) : detail;
    const det = this.lodScale < 0.99 ? (effR > 1.25 ? Math.min(2, capDet) : effR > 0.34 ? Math.min(1, capDet) : 0) : Math.max(capDet, effR > 1.35 ? 2 : effR > 0.35 ? 1 : 0);
    const g = getCachedUnitIcosahedron(det);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const rsx = r * sx;
    const rsy = r * sy;
    const rsz = r * sz;
    const invX = 1 / (Math.abs(sx) > 1e-4 ? sx : 1e-4);
    const invY = 1 / (Math.abs(sy) > 1e-4 ? sy : 1e-4);
    const invZ = 1 / (Math.abs(sz) > 1e-4 ? sz : 1e-4);
    for (let i = 0; i < pos.count; i++) {
      const ux = pos.getX(i);
      const uy = pos.getY(i);
      const uz = pos.getZ(i);
      pos.setXYZ(i, ux * rsx, uy * rsy, uz * rsz);
      const nx = ux * invX;
      const ny = uy * invY;
      const nz = uz * invZ;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nor.setXYZ(i, nx / nl, ny / nl, nz / nl);
    }
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }

  gball(c, glowMul, r, detail = 1, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const effR = Math.abs(r) * Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)) * this.lodScale;
    const capDet = effR < 0.72 ? Math.min(detail, 1) : detail;
    const det = this.lodScale < 0.99 ? (effR > 1.25 ? Math.min(2, capDet) : effR > 0.34 ? Math.min(1, capDet) : 0) : Math.max(capDet, effR > 1.35 ? 2 : effR > 0.35 ? 1 : 0);
    const g = getCachedUnitIcosahedron(det);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const rsx = r * sx;
    const rsy = r * sy;
    const rsz = r * sz;
    const invX = 1 / (Math.abs(sx) > 1e-4 ? sx : 1e-4);
    const invY = 1 / (Math.abs(sy) > 1e-4 ? sy : 1e-4);
    const invZ = 1 / (Math.abs(sz) > 1e-4 ? sz : 1e-4);
    for (let i = 0; i < pos.count; i++) {
      const ux = pos.getX(i);
      const uy = pos.getY(i);
      const uz = pos.getZ(i);
      pos.setXYZ(i, ux * rsx, uy * rsy, uz * rsz);
      const nx = ux * invX;
      const ny = uy * invY;
      const nz = uz * invZ;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nor.setXYZ(i, nx / nl, ny / nl, nz / nl);
    }
    return this._push(g, c, glowMul, x, y, z, 0, 0, 0);
  }

  cone(c, r, h, seg = 10, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const nSeg = this.lodScale < 0.99 ? Math.max(6, Math.round(seg * this.lodScale)) : Math.max(8, seg);
    return this._push(new THREE.ConeGeometry(r, h, nSeg), c, 0, x, y, z, rx, ry, rz);
  }

  gcone(c, glowMul, r, h, seg = 10, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const nSeg = this.lodScale < 0.99 ? Math.max(6, Math.round(seg * this.lodScale)) : Math.max(8, seg);
    return this._push(new THREE.ConeGeometry(r, h, nSeg), c, glowMul, x, y, z, rx, ry, rz);
  }

  torus(c, r, tube, x = 0, y = 0, z = 0, rx = Math.PI / 2, ry = 0, rz = 0, seg = 16) {
    const rad = this.lodScale < 0.8 ? 5 : 7;
    const tub = this.lodScale < 0.99 ? Math.max(8, Math.round(seg * this.lodScale)) : Math.max(12, seg);
    return this._push(new THREE.TorusGeometry(r, tube, rad, tub), c, 0, x, y, z, rx, ry, rz);
  }

  gtorus(c, glowMul, r, tube, x = 0, y = 0, z = 0, rx = Math.PI / 2, ry = 0, rz = 0, seg = 14) {
    const rad = this.lodScale < 0.8 ? 5 : 6;
    const tub = this.lodScale < 0.99 ? Math.max(8, Math.round(seg * this.lodScale)) : seg;
    return this._push(new THREE.TorusGeometry(r, tube, rad, tub), c, glowMul, x, y, z, rx, ry, rz);
  }

  /** @param {(side: 1 | -1) => void} fn */
  sym(fn) {
    fn(1);
    fn(-1);
    return this;
  }

  /**
   * Merge accumulated geometries into a single draw-call Group (+ optional emissive glow mesh).
   * @param {THREE.Material} [mat]
   * @param {{ shadow?: boolean, receiveShadow?: boolean, glowMat?: THREE.Material, staticFreeze?: boolean }} [opts]
   */
  build(mat = WORLD_TOON, opts = {}) {
    const shadow = opts.shadow !== false;
    const receive = opts.receiveShadow !== false;
    const glowMat = opts.glowMat || SHARED_GLOW;
    const group = new THREE.Group();

    // Auto-inline emissive glow geometry into the parent toon mesh (Class 9 HDR emissive) whenever solid geometry exists
    // and the target material runs our custom toon shader (`WORLD_TOON` or character shader).
    const hasToonFx = mat === WORLD_TOON || Boolean(/** @type {any} */ (mat)?.userData?.charFlag);
    if (!opts.glowMat && hasToonFx && this.solid.length > 0 && this.glow.length > 0) {
      for (const g of this.glow) {
        const fx = g.attributes.aFx;
        if (fx) {
          for (let i = 0; i < fx.count; i++) fx.setZ(i, 32 * 9);
        }
        this.solid.push(g);
      }
      this.glow = [];
    }

    if (this.solid.length) {
      const geo = mergeGeometries(this.solid, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = shadow;
      mesh.receiveShadow = receive;
      if (opts.staticFreeze) {
        mesh.updateMatrix();
        mesh.matrixAutoUpdate = false;
      }
      group.add(mesh);
      group.userData.solid = mesh;
    }
    if (this.hull.length) {
      const mesh = new THREE.Mesh(mergeGeometries(this.hull, false), mat);
      mesh.castShadow = shadow;
      mesh.receiveShadow = receive;
      mesh.userData.hullGrids = this.hullGrids;
      group.add(mesh);
      group.userData.hull = mesh;
      for (const g of this.hull) g.dispose();
      this.hull = [];
      this.hullGrids = [];
    }
    if (this.glow.length) {
      const geo = mergeGeometries(this.glow, false);
      const mesh = new THREE.Mesh(geo, glowMat);
      if (opts.staticFreeze) {
        mesh.updateMatrix();
        mesh.matrixAutoUpdate = false;
      }
      group.add(mesh);
      group.userData.glow = mesh;
    }
    if (opts.staticFreeze) {
      group.updateMatrix();
      group.matrixAutoUpdate = false;
    }
    for (const g of this.solid) g.dispose();
    for (const g of this.glow) g.dispose();
    this.solid = [];
    this.glow = [];
    this.fk = 0;
    this.ox = 0;
    this.oy = 0;
    this.oz = 0;
    this.oyaw = 0;
    return group;
  }
}
