// @ts-check
/**
 * High-Detail Organic Spline Sweeping & Anatomical Lofting Toolkit (`src/gfx/sculpt.js`).
 * Enables continuous, welded, multi-tone biological & culinary 3D forms (muscular torsos, arched tortoise
 * carapace bridges, ribbed necks, S-curve tails, wavy bacon ribbons, ruffled lettuce skirts, swirled yogurt
 * fur locks, clawed digits, and faceted glacier crystals) that merge straight into a Builder's single draw call.
 */
import * as THREE from 'three';
import { clamp, lerp, TAU } from '../core/util.js';
import { ensureIndexedGeometry, weldSmoothNormalsFast } from './geo-index.js';

const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _up = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _nrm = new THREE.Vector3();
const _bin = new THREE.Vector3();
const _pt = new THREE.Vector3();

let _hullCapture = false;

/**
 * While on, lofts flagged as body hull are recorded for `weldTitanSkin` as well as built, so one continuous
 * skinned hide can replace the separate limb segments. @param {boolean} on
 */
export function setHullCapture(on) {
  _hullCapture = on;
}

/**
 * Record a loft grid as body hull and route its geometry to `builder.hull` (no-op outside capture).
 * @param {import('./build.js').Builder} b
 * @param {boolean | string | undefined} flag `true`, or a smooth-union group name for small digits
 * @param {{ pos: Float32Array, col: Float32Array, flex: Float32Array, rows: number, cols: number, tile: number, matClass: number }} grid
 */
export function markHull(b, flag, grid) {
  if (!_hullCapture || !flag) return;
  b.hullNext = true;
  b.hullGrids.push({ ...grid, group: typeof flag === 'string' ? flag : undefined });
}

/** A captured loft is only sampled, never drawn, so it keeps full detail. @param {import('./build.js').Builder} b @param {boolean | string | undefined} hull */
const gridLod = (b, hull) => (_hullCapture && hull ? 1 : (b.lodScale ?? 1));

/** Quintic C2 smootherstep (zero 1st & 2nd derivatives at endpoints). @param {number} x */
export function smoother(x) {
  const t = clamp(x, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** Linearly interpolate two 0xRRGGBB hex colors. @param {number} h1 @param {number} h2 @param {number} t */
export function lerpHex(h1, h2, t) {
  _cA.setHex(h1);
  _cB.setHex(h2);
  _cA.lerp(_cB, clamp(t, 0, 1));
  return _cA.getHex();
}

/**
 * Weld normals across coincident seam/pole vertices (e.g. `ang = 0` and `ang = 2π` on lofted/swept hulls)
 * so smooth organic surfaces have zero sharp longitudinal seam lines in `COMPOSE_FRAG`.
 * @param {THREE.BufferGeometry} geo
 */
export function weldSmoothNormals(geo) {
  weldSmoothNormalsFast(geo);
}

/**
 * Push a custom indexed or non-indexed BufferGeometry with pre-baked vertex colors and `aFx`
 * directly into `builder.solid` or `builder.glow`.
 * @param {import('./build.js').Builder} b
 * @param {THREE.BufferGeometry} indexedGeo
 * @param {Float32Array} vertColors RGB per vertex of `indexedGeo`
 * @param {number} tile1Based 1..16 pattern tile (0 = none)
 * @param {number} matClass 0..8 highlight class
 * @param {number | Float32Array} [flexWeight=0]
 * @param {number} [glowMul=0]
 * @param {boolean} [sharpFacets=false]
 * @param {Float32Array | null} [customUvs=null]
 */
export function pushCustomSculpt(
  b,
  indexedGeo,
  vertColors,
  tile1Based,
  matClass,
  flexWeight = 0,
  glowMul = 0,
  sharpFacets = false,
  customUvs = null
) {
  // Automatic positive signed-volume guard: guarantee closed custom hulls ALWAYS have outward CCW winding!
  const idxPre = indexedGeo.index;
  const posPre = indexedGeo.attributes.position;
  if (idxPre && posPre && idxPre.count >= 12) {
    const arr = idxPre.array;
    let vol6 = 0;
    for (let t = 0; t < arr.length; t += 3) {
      const i0 = arr[t];
      const i1 = arr[t + 1];
      const i2 = arr[t + 2];
      const ax = posPre.getX(i0);
      const ay = posPre.getY(i0);
      const az = posPre.getZ(i0);
      const bx = posPre.getX(i1);
      const by = posPre.getY(i1);
      const bz = posPre.getZ(i1);
      const cx = posPre.getX(i2);
      const cy = posPre.getY(i2);
      const cz = posPre.getZ(i2);
      vol6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    }
    if (vol6 < -1e-4) {
      for (let t = 0; t < arr.length; t += 3) {
        const tmp = arr[t + 1];
        /** @type {any} */ (arr)[t + 1] = arr[t + 2];
        /** @type {any} */ (arr)[t + 2] = tmp;
      }
      idxPre.needsUpdate = true;
    }
  }

  indexedGeo.setAttribute('color', new THREE.BufferAttribute(vertColors, 3));
  indexedGeo.computeVertexNormals();
  if (!sharpFacets && matClass !== 8) {
    weldSmoothNormals(indexedGeo);
  }
  const idxAttr = indexedGeo.index;
  const expanded = Boolean(b.keepNonIndexed && idxAttr);
  const mapIdx = expanded && idxAttr ? idxAttr.array : null;
  const g = expanded ? indexedGeo.toNonIndexed() : b.keepNonIndexed ? indexedGeo : ensureIndexedGeometry(indexedGeo);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const col = g.attributes.color;
  const n = pos.count;

  const fx = new Float32Array(n * 4);
  const tid = glowMul ? 0 : tile1Based + 32 * matClass;
  const flexIsNum = typeof flexWeight === 'number';
  const flexScalar = flexIsNum ? flexWeight : 0;

  for (let i = 0; i < n; i++) {
    if (glowMul) {
      col.setXYZ(i, col.getX(i) * glowMul, col.getY(i) * glowMul, col.getZ(i) * glowMul);
    }
    const srcIdx = mapIdx ? mapIdx[i] : i;
    let u;
    let v;
    if (customUvs) {
      u = customUvs[srcIdx * 2];
      v = customUvs[srcIdx * 2 + 1];
    } else {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const ax = Math.abs(nor.getX(i));
      const ay = Math.abs(nor.getY(i));
      const az = Math.abs(nor.getZ(i));
      u = px;
      v = py;
      if (ay >= ax && ay >= az) {
        u = px;
        v = pz;
      } else if (ax >= az) {
        u = pz;
        v = py;
      }
    }
    fx[i * 4] = u * b.uvScale;
    fx[i * 4 + 1] = v * b.uvScale;
    fx[i * 4 + 2] = tid;
    fx[i * 4 + 3] = flexIsNum ? flexScalar : /** @type {Float32Array} */ (flexWeight)[srcIdx] || 0;
  }

  g.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
  (glowMul ? b.glow : b.hullNext ? b.hull : b.solid).push(g);
  b.hullNext = false;
  if (g !== indexedGeo) indexedGeo.dispose();
}

/**
 * Sweep a seamless C2-continuous organic tube with hemispherical endcaps, elliptical squash,
 * optional longitudinal/ring ribbing, and baked multi-tone vertex countershading.
 *
 * @param {import('./build.js').Builder} b
 * @param {Array<[number, number, number]>} controlPts
 * @param {(u: number) => number} radiusFn
 * @param {{
 *   tubularSegs?: number,
 *   radialSegs?: number,
 *   sx?: number,
 *   sy?: number,
 *   ribFreq?: number,
 *   ribAmp?: number,
 *   bellyFlat?: number,
 *   color: number | ((u: number, sinA: number, cosA: number) => number),
 *   tile?: number,
 *   matClass?: number,
 *   flex?: number | ((u: number) => number),
 *   glow?: number,
 *   upHint?: [number, number, number],
 *   imbricatedEnd?: boolean,
 *   hull?: boolean | string
 * }} opts
 */
export function pushSweptTube(b, controlPts, radiusFn, opts) {
  const curve = new THREE.CatmullRomCurve3(
    controlPts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'centripetal',
    0.5
  );
  const curveLen = Math.max(0.5, curve.getLength());
  const midCircum = Math.max(1.2, Math.round(radiusFn(0.5) * TAU * 0.5) * 2);
  const lod = gridLod(b, opts.hull);
  const rawTSeg = opts.tubularSegs ?? 20;
  const rawRSeg = opts.radialSegs ?? 12;
  const tSeg = lod < 0.99 ? Math.max(6, Math.round(rawTSeg * lod)) : rawTSeg;
  const rSeg = lod < 0.99 ? Math.max(8, Math.round(rawRSeg * lod)) : rawRSeg;
  const sx = opts.sx ?? 1;
  const sy = opts.sy ?? 1;
  const ribFreq = opts.ribFreq ?? 0;
  const ribAmp = opts.ribAmp ?? 0;
  const bellyFlat = opts.bellyFlat ?? 0;
  const tile = opts.tile ?? 2;
  const matClass = opts.matClass ?? 1;
  const glow = opts.glow ?? 0;
  const imbricated = Boolean(opts.imbricatedEnd);

  // Add subtle endcap rings near u=0 and u=1 so limbs/digits close smoothly with zero open holes
  const us = [0, 0.018, 0.045];
  for (let i = 1; i < tSeg; i++) {
    us.push(0.045 + (i / tSeg) * 0.91);
  }
  us.push(0.955, 0.985, 1.0);

  const rows = us.length;
  const cols = rSeg + 1;
  const vCount = rows * cols;
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const flexArr = new Float32Array(vCount);
  const indices = [];

  _up.set(...(opts.upHint || [0, 1, 0])).normalize();

  for (let i = 0; i < rows; i++) {
    const u = us[i];
    curve.getPoint(u, _pt);
    curve.getTangent(clamp(u, 0.002, 0.998), _tan);

    // Parallel-transport frame along curve
    _bin.crossVectors(_tan, _up);
    if (_bin.lengthSq() < 1e-5) {
      _up.set(1, 0, 0);
      _bin.crossVectors(_tan, _up);
    }
    _bin.normalize();
    _nrm.crossVectors(_bin, _tan).normalize();
    _up.copy(_nrm);

    let capScale = 1;
    if (i === 0) capScale = 0.05;
    else if (i === 1) capScale = 0.58;
    else if (i === 2) capScale = 0.88;
    else if (imbricated) {
      // Smoothly tapered telescoping armor sleeve: seats flush over child joint bulb without abrupt flat step rings!
      if (i === rows - 3) capScale = 0.96;
      else if (i === rows - 2) capScale = 0.72;
      else if (i === rows - 1) capScale = 0.08;
    } else {
      if (i === rows - 3) capScale = 0.86;
      else if (i === rows - 2) capScale = 0.55;
      else if (i === rows - 1) capScale = 0.04;
    }

    const baseR = Math.max(0.01, radiusFn(u)) * capScale;
    const rib = ribFreq > 0 ? 1 + ribAmp * Math.cos(u * Math.PI * ribFreq) : 1;
    const flexVal = typeof opts.flex === 'function' ? opts.flex(u) : (opts.flex ?? 0);

    for (let j = 0; j < cols; j++) {
      const ang = (j / rSeg) * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);

      let localY = sa * sy;
      if (bellyFlat > 0 && sa < -0.15) {
        localY *= 1 - bellyFlat * Math.min(1, (-sa - 0.15) / 0.85);
      }
      const r = baseR * rib;
      const vx = _pt.x + (_bin.x * ca * sx + _nrm.x * localY) * r;
      const vy = _pt.y + (_bin.y * ca * sx + _nrm.y * localY) * r;
      const vz = _pt.z + (_bin.z * ca * sx + _nrm.z * localY) * r;

      const idx = i * cols + j;
      pos[idx * 3] = vx;
      pos[idx * 3 + 1] = vy;
      pos[idx * 3 + 2] = vz;
      uvs[idx * 2] = (j / rSeg) * midCircum;
      uvs[idx * 2 + 1] = u * curveLen;
      flexArr[idx] = flexVal;

      const hex = typeof opts.color === 'function' ? opts.color(u, sa, ca) : opts.color;
      _cA.setHex(hex);
      // Subtle ambient occlusion toward underside
      const ao = 1 - 0.16 * clamp(-sa, 0, 1);
      col[idx * 3] = _cA.r * ao;
      col[idx * 3 + 1] = _cA.g * ao;
      col[idx * 3 + 2] = _cA.b * ao;
    }
  }

  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < rSeg; j++) {
      const a = i * cols + j;
      const bIdx = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, bIdx, bIdx, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(indices);
  markHull(b, opts.hull, { pos, col, flex: flexArr, rows, cols, tile, matClass });
  pushCustomSculpt(b, geo, col, tile, matClass, flexArr, glow, false, uvs);
}

/**
 * Loft a closed anatomical hull along an axial parameter `u = 0..1` and radial angle `ang = 0..2PI`.
 * Ideal for continuous muscular torsos, skulls, arched turtle shells, and domed brioche crowns
 * with zero faceted box seams.
 *
 * @param {import('./build.js').Builder} b
 * @param {number} axialSegs
 * @param {number} radialSegs
 * @param {(u: number, ang: number, ca: number, sa: number) => { x: number, y: number, z: number, color: number, flex?: number }} evalVertex
 * @param {{ tile?: number, matClass?: number, glow?: number, hull?: boolean | string }} [opts]
 */
export function pushLoftedOrganism(b, axialSegs, radialSegs, evalVertex, opts = {}) {
  const lod = gridLod(b, opts.hull);
  const effAxial = lod < 0.99 ? Math.max(6, Math.round(axialSegs * lod)) : axialSegs;
  const effRadial = lod < 0.99 ? Math.max(8, Math.round(radialSegs * lod)) : radialSegs;
  // Cluster 3 hemispherical dome rings at u=0 and u=1 (matching `pushSweptTube`) so endcaps form
  // smooth rounded domes instead of flat 1-ring 20-spoke pie-wheels under cel shading!
  /** @type {number[]} */
  const us = [0, 0.015, 0.045];
  for (let i = 1; i < effAxial; i++) {
    us.push(0.045 + (i / effAxial) * 0.91);
  }
  us.push(0.955, 0.985, 1.0);

  const rows = us.length;
  const cols = effRadial + 1;
  const vCount = rows * cols;
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const flexArr = new Float32Array(vCount);
  const indices = [];

  const e0 = evalVertex(0, 0, 1, 0);
  const e1 = evalVertex(1, 0, 1, 0);
  const eMidA = evalVertex(0.5, 0, 1, 0);
  const eMidB = evalVertex(0.5, Math.PI, -1, 0);
  const midCircum = Math.max(2.0, Math.round(Math.hypot(eMidA.x - eMidB.x, eMidA.y - eMidB.y, eMidA.z - eMidB.z) * 1.55));
  const axX = e1.x - e0.x;
  const axY = e1.y - e0.y;
  const axZ = e1.z - e0.z;
  const axLen = Math.hypot(axX, axY, axZ) || 1;
  const dirX = axX / axLen;
  const dirY = axY / axLen;
  const dirZ = axZ / axLen;

  for (let i = 0; i < rows; i++) {
    const u = us[i];
    let cap = 1.0;
    let domeSign = 0;
    if (i === 0) {
      cap = 0.02;
      domeSign = -1;
    } else if (i === 1) {
      cap = 0.44;
      domeSign = -0.78;
    } else if (i === 2) {
      cap = 0.8;
      domeSign = -0.36;
    } else if (i === rows - 3) {
      cap = 0.8;
      domeSign = 0.36;
    } else if (i === rows - 2) {
      cap = 0.44;
      domeSign = 0.78;
    } else if (i === rows - 1) {
      cap = 0.02;
      domeSign = 1;
    } else if (u < 0.16) {
      cap = 0.8 + 0.2 * Math.sin(((u - 0.045) / 0.115) * (Math.PI * 0.5));
    } else if (u > 0.84) {
      cap = 0.8 + 0.2 * Math.sin(((0.955 - u) / 0.115) * (Math.PI * 0.5));
    }

    const pA = evalVertex(u, 0, 1, 0);
    const pB = evalVertex(u, Math.PI, -1, 0);
    const pC = evalVertex(u, Math.PI * 0.5, 0, 1);
    const pD = evalVertex(u, Math.PI * 1.5, 0, -1);
    const cx = (pA.x + pB.x + pC.x + pD.x) * 0.25;
    const cy = (pA.y + pB.y + pC.y + pD.y) * 0.25;
    const cz = (pA.z + pB.z + pC.z + pD.z) * 0.25;
    const avgR = (Math.hypot(pA.x - cx, pA.y - cy, pA.z - cz) + Math.hypot(pC.x - cx, pC.y - cy, pC.z - cz)) * 0.5;
    const domePush = domeSign * avgR * 0.22;

    for (let j = 0; j < cols; j++) {
      const ang = (j / effRadial) * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const v = evalVertex(u, ang, ca, sa);

      const idx = i * cols + j;
      pos[idx * 3] = (cap < 0.999 ? lerp(cx, v.x, cap) : v.x) + dirX * domePush;
      pos[idx * 3 + 1] = (cap < 0.999 ? lerp(cy, v.y, cap) : v.y) + dirY * domePush;
      pos[idx * 3 + 2] = (cap < 0.999 ? lerp(cz, v.z, cap) : v.z) + dirZ * domePush;
      uvs[idx * 2] = (j / effRadial) * midCircum;
      uvs[idx * 2 + 1] = u * Math.max(1.2, axLen);

      _cA.setHex(v.color);
      col[idx * 3] = _cA.r;
      col[idx * 3 + 1] = _cA.g;
      col[idx * 3 + 2] = _cA.b;
      flexArr[idx] = v.flex ?? 0;
    }
  }

  // Auto-detect outward winding at mid-section so every lofted hull is guaranteed front-facing!
  const midI = Math.floor(rows * 0.5);
  const m0 = midI * cols;
  const mHalf = midI * cols + Math.floor(effRadial * 0.5);
  const rcx = (pos[m0 * 3] + pos[mHalf * 3]) * 0.5;
  const rcy = (pos[m0 * 3 + 1] + pos[mHalf * 3 + 1]) * 0.5;
  const rcz = (pos[m0 * 3 + 2] + pos[mHalf * 3 + 2]) * 0.5;
  const ax0 = pos[(m0 + cols) * 3] - pos[m0 * 3];
  const ay0 = pos[(m0 + cols) * 3 + 1] - pos[m0 * 3 + 1];
  const az0 = pos[(m0 + cols) * 3 + 2] - pos[m0 * 3 + 2];
  const bx0 = pos[(m0 + 1) * 3] - pos[m0 * 3];
  const by0 = pos[(m0 + 1) * 3 + 1] - pos[m0 * 3 + 1];
  const bz0 = pos[(m0 + 1) * 3 + 2] - pos[m0 * 3 + 2];
  const nx = ay0 * bz0 - az0 * by0;
  const ny = az0 * bx0 - ax0 * bz0;
  const nz = ax0 * by0 - ay0 * bx0;
  const outwardDot = nx * (pos[m0 * 3] - rcx) + ny * (pos[m0 * 3 + 1] - rcy) + nz * (pos[m0 * 3 + 2] - rcz);
  const flip = outwardDot < 0;

  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < effRadial; j++) {
      const a = i * cols + j;
      const bIdx = a + 1;
      const c = a + cols;
      const d = c + 1;
      if (flip) {
        indices.push(a, bIdx, c, bIdx, d, c);
      } else {
        indices.push(a, c, bIdx, bIdx, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(indices);
  markHull(b, opts.hull, { pos, col, flex: flexArr, rows, cols, tile: opts.tile ?? 2, matClass: opts.matClass ?? 1 });
  pushCustomSculpt(b, geo, col, opts.tile ?? 2, opts.matClass ?? 1, flexArr, opts.glow ?? 0, false, uvs);
}
