// @ts-check
/**
 * Indexed Geometry Utilities, Cached Welded Primitives & Fast Numeric Normal Welding (`src/gfx/geo-index.js`).
 * Keeps procedural Builder/Sculpt/VFX batches indexed (eliminating 3x non-indexed vertex inflation),
 * caches welded unit icosahedra per detail level, and welds coincident normals with zero string/array churn.
 */
import * as THREE from 'three';

/** @type {Map<number, THREE.BufferGeometry>} */
const _unitIcoCache = new Map();

/**
 * Return a fresh indexed clone of a welded unit-radius icosahedron for `detail` (`0, 1, 2, ...`).
 * Eliminates `IcosahedronGeometry`'s 5-6x non-indexed vertex duplication while preserving exact outward normals.
 * @param {number} detail
 * @returns {THREE.BufferGeometry}
 */
export function getCachedUnitIcosahedron(detail) {
  const det = Math.max(0, Math.min(3, Math.round(detail)));
  let tmpl = _unitIcoCache.get(det);
  if (!tmpl) {
    const raw = new THREE.IcosahedronGeometry(1, det);
    const rawPos = raw.attributes.position.array;
    const rawCount = raw.attributes.position.count;
    /** @type {Map<number, number>} */
    const vertMap = new Map();
    /** @type {number[]} */
    const uniqPos = [];
    /** @type {number[]} */
    const uniqNor = [];
    const indices = new Uint16Array(rawCount);

    for (let i = 0; i < rawCount; i++) {
      const i3 = i * 3;
      const x = rawPos[i3];
      const y = rawPos[i3 + 1];
      const z = rawPos[i3 + 2];
      // Quantize to 1e-4 on unit sphere (coordinates in [-1, 1] -> [0, 20000], safely fits 51-bit integer key)
      const kx = Math.round(x * 10000) + 16384;
      const ky = Math.round(y * 10000) + 16384;
      const kz = Math.round(z * 10000) + 16384;
      const key = kx * 1073741824 + ky * 32768 + kz;
      let idx = vertMap.get(key);
      if (idx === undefined) {
        idx = uniqPos.length / 3;
        vertMap.set(key, idx);
        const len = Math.hypot(x, y, z) || 1;
        uniqPos.push(x, y, z);
        uniqNor.push(x / len, y / len, z / len);
      }
      indices[i] = idx;
    }

    raw.dispose();
    tmpl = new THREE.BufferGeometry();
    tmpl.setAttribute('position', new THREE.Float32BufferAttribute(uniqPos, 3));
    tmpl.setAttribute('normal', new THREE.Float32BufferAttribute(uniqNor, 3));
    tmpl.setIndex(new THREE.BufferAttribute(indices, 1));
    _unitIcoCache.set(det, tmpl);
  }
  return tmpl.clone();
}

/**
 * Ensure a BufferGeometry has an `.index` attribute so `mergeGeometries` keeps batches indexed.
 * If already indexed, returns `geo` unchanged; otherwise attaches a compact sequential index buffer.
 * @param {THREE.BufferGeometry} geo
 * @returns {THREE.BufferGeometry}
 */
export function ensureIndexedGeometry(geo) {
  if (geo.index) return geo;
  const pos = geo.attributes.position;
  if (!pos) return geo;
  const n = pos.count;
  const arr = n <= 65535 ? new Uint16Array(n) : new Uint32Array(n);
  for (let i = 0; i < n; i++) arr[i] = i;
  geo.setIndex(new THREE.BufferAttribute(arr, 1));
  return geo;
}

/**
 * Weld vertex normals across coincident seam/pole vertices (quantized to `1/250` unit) using flat TypedArrays
 * and 51-bit packed integer spatial keys (zero per-vertex template strings or JS bucket arrays).
 * Guarantees zero NaN or near-zero normals (preserves original unit normal if opposite faces cancel).
 * @param {THREE.BufferGeometry} geo
 */
export function weldSmoothNormalsFast(geo) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  if (!pos || !nor) return;
  const n = pos.count;
  if (n < 2) return;

  const posArr = pos.array;
  const norArr = nor.array;
  /** @type {Map<number | string, number>} */
  const head = new Map();
  const rootOf = new Int32Array(n);
  const counts = new Uint16Array(n);
  const sx = new Float32Array(n);
  const sy = new Float32Array(n);
  const sz = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const i3 = i * 3;
    const kx = Math.round(posArr[i3] * 250) + 65536;
    const ky = Math.round(posArr[i3 + 1] * 250) + 65536;
    const kz = Math.round(posArr[i3 + 2] * 250) + 65536;
    /** @type {number | string} */
    const key =
      kx >= 0 && kx < 131072 && ky >= 0 && ky < 131072 && kz >= 0 && kz < 131072
        ? kx * 17179869184 + ky * 131072 + kz
        : `${kx},${ky},${kz}`;
    let r = head.get(key);
    if (r === undefined) {
      r = i;
      head.set(key, i);
    }
    rootOf[i] = r;
    counts[r]++;
    sx[r] += norArr[i3];
    sy[r] += norArr[i3 + 1];
    sz[r] += norArr[i3 + 2];
  }

  let anyWelded = false;
  for (let i = 0; i < n; i++) {
    if (counts[i] < 2) continue;
    const len = Math.hypot(sx[i], sy[i], sz[i]);
    if (len > 1e-5) {
      const inv = 1 / len;
      sx[i] *= inv;
      sy[i] *= inv;
      sz[i] *= inv;
      anyWelded = true;
    } else {
      counts[i] = 0;
    }
  }

  if (!anyWelded) return;
  for (let i = 0; i < n; i++) {
    const r = rootOf[i];
    if (counts[r] >= 2) {
      const i3 = i * 3;
      norArr[i3] = sx[r];
      norArr[i3 + 1] = sy[r];
      norArr[i3 + 2] = sz[r];
    }
  }
  nor.needsUpdate = true;
}

/**
 * Bake world matrices once and disable per-frame `matrixAutoUpdate` across a static Object3D hierarchy.
 * @param {THREE.Object3D} root
 */
export function freezeStaticHierarchy(root) {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
}

/** Dispose cached unit icosahedron templates (for clean teardown / tests). */
export function disposeUnitIcoCache() {
  for (const g of _unitIcoCache.values()) g.dispose();
  _unitIcoCache.clear();
}
