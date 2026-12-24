// @ts-check
/**
 * Continuous Organic Skin Field & Surface-Net Mesher (`src/gfx/skin-field.js`).
 * Turns the authored hull lofts of a rig (thigh, calf, torso, neck, tail...) into ONE continuous hide:
 *  - Each loft becomes a ring-sampled radial distance part (authored muscles, colours & flex channels preserved).
 *  - Parts are fused with a smooth union, so hips, shoulders, neck and tail roots flow with muscle fillets
 *    instead of rigid tubes poking through ball joints.
 *  - A sparse surface net extracts the hide, and the same field bakes crease ambient occlusion.
 */
import { clamp, TAU } from '../core/util.js';

/** Angular samples per ring. */
const NA = 28;
/** Voxels per sparse block edge. */
const BLOCK = 4;
const HALF = BLOCK / 2;

/**
 * Raw loft grid recorded by the sculpt helpers while a rig is being built.
 * @typedef {{
 *   pos: Float32Array, col: Float32Array, flex: Float32Array,
 *   rows: number, cols: number, tile: number, matClass: number, group?: string
 * }} HullGrid
 */

/**
 * @typedef {{
 *   n: number, c: Float32Array, nrm: Float32Array, e1: Float32Array, e2: Float32Array,
 *   rad: Float32Array, col: Float32Array, flex: Float32Array, len: Float32Array,
 *   inv: Float64Array, box: Float64Array, circ: number,
 *   tile: number, matClass: number, chain: number, group: number, bias: number
 * }} SkinPart
 */

/**
 * Resample a recorded loft grid into per-ring frames + angular radius / colour / flex tables.
 * @param {HullGrid} g
 * @param {import('three').Matrix4} toRoot loft-local -> root bind space (rigid)
 * @param {number} chain
 * @param {number} group smooth-union group index (-1 = none)
 * @param {number} bias iso offset (`> 0` fattens the part)
 * @returns {SkinPart}
 */
export function makeSkinPart(g, toRoot, chain, group, bias) {
  const n0 = g.rows;
  const m = g.cols - 1;
  const c = new Float32Array(n0 * 3);
  const nrm = new Float32Array(n0 * 3);
  const P = g.pos;

  for (let i = 0; i < n0; i++) {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let j = 0; j < m; j++) {
      const k = (i * g.cols + j) * 3;
      cx += P[k];
      cy += P[k + 1];
      cz += P[k + 2];
    }
    c[i * 3] = cx / m;
    c[i * 3 + 1] = cy / m;
    c[i * 3 + 2] = cz / m;
  }

  // Ring planes come from the Newell area vector of a healthy ring; tiny cap rings inherit the nearest one
  const area = new Float32Array(n0);
  let maxArea = 0;
  for (let i = 0; i < n0; i++) {
    let ax = 0;
    let ay = 0;
    let az = 0;
    for (let j = 0; j < m; j++) {
      const a = (i * g.cols + j) * 3;
      const b = (i * g.cols + ((j + 1) % m)) * 3;
      ax += (P[a + 1] - P[b + 1]) * (P[a + 2] + P[b + 2]);
      ay += (P[a + 2] - P[b + 2]) * (P[a] + P[b]);
      az += (P[a] - P[b]) * (P[a + 1] + P[b + 1]);
    }
    const l = Math.hypot(ax, ay, az);
    area[i] = l;
    if (l > maxArea) maxArea = l;
    nrm[i * 3] = ax / (l || 1);
    nrm[i * 3 + 1] = ay / (l || 1);
    nrm[i * 3 + 2] = az / (l || 1);
  }
  // Tiny cap rings inherit the plane of their inner neighbour; caps that fold back on themselves are dropped,
  // which keeps ring planes monotone along the part (`partDistance` binary-searches them)
  const mid = Math.floor(n0 / 2);
  const axis = [c[(n0 - 1) * 3] - c[0], c[(n0 - 1) * 3 + 1] - c[1], c[(n0 - 1) * 3 + 2] - c[2]];
  const m3 = mid * 3;
  const flip = nrm[m3] * axis[0] + nrm[m3 + 1] * axis[1] + nrm[m3 + 2] * axis[2] < 0 ? -1 : 1;
  for (let k = 0; k < 3; k++) nrm[m3 + k] *= flip;
  /** @type {number[]} */
  const keep = [mid];
  for (const dir of [1, -1]) {
    let last = mid;
    for (let i = mid + dir; i >= 0 && i < n0; i += dir) {
      const a = last * 3;
      const o = i * 3;
      if (area[i] < maxArea * 0.02) nrm.copyWithin(o, a, a + 3);
      else if (nrm[o] * nrm[a] + nrm[o + 1] * nrm[a + 1] + nrm[o + 2] * nrm[a + 2] < 0) {
        for (let k = 0; k < 3; k++) nrm[o + k] *= -1;
      }
      const ahead =
        ((c[o] - c[a]) * nrm[a] + (c[o + 1] - c[a + 1]) * nrm[a + 1] + (c[o + 2] - c[a + 2]) * nrm[a + 2]) * dir;
      if (ahead < 0.012) continue;
      if (dir > 0) keep.push(i);
      else keep.unshift(i);
      last = i;
    }
  }
  const n = keep.length;
  const midK = keep.indexOf(mid);

  // One reference direction, re-orthogonalised per ring, keeps `angle` continuous along the whole part
  const e1 = new Float32Array(n * 3);
  const e2 = new Float32Array(n * 3);
  const rad = new Float32Array(n * NA);
  const col = new Float32Array(n * NA * 3);
  const flex = new Float32Array(n * NA);
  const len = new Float32Array(n);
  let hx = P[mid * g.cols * 3] - c[mid * 3];
  let hy = P[mid * g.cols * 3 + 1] - c[mid * 3 + 1];
  let hz = P[mid * g.cols * 3 + 2] - c[mid * 3 + 2];
  const ang = new Float32Array(m);
  const rho = new Float32Array(m);
  let circ = 0;
  for (let i = 0; i < n; i++) {
    const src = keep[i];
    for (let k = 0; k < 3; k++) {
      c[i * 3 + k] = c[src * 3 + k];
      nrm[i * 3 + k] = nrm[src * 3 + k];
    }
    const nx = nrm[i * 3];
    const ny = nrm[i * 3 + 1];
    const nz = nrm[i * 3 + 2];
    const d = hx * nx + hy * ny + hz * nz;
    let ex = hx - nx * d;
    let ey = hy - ny * d;
    let ez = hz - nz * d;
    const el = Math.hypot(ex, ey, ez) || 1;
    ex /= el;
    ey /= el;
    ez /= el;
    const fx = ny * ez - nz * ey;
    const fy = nz * ex - nx * ez;
    const fz = nx * ey - ny * ex;
    e1.set([ex, ey, ez], i * 3);
    e2.set([fx, fy, fz], i * 3);

    for (let j = 0; j < m; j++) {
      const k = (src * g.cols + j) * 3;
      const qx = P[k] - c[i * 3];
      const qy = P[k + 1] - c[i * 3 + 1];
      const qz = P[k + 2] - c[i * 3 + 2];
      const x = qx * ex + qy * ey + qz * ez;
      const y = qx * fx + qy * fy + qz * fz;
      ang[j] = Math.atan2(y, x);
      rho[j] = Math.hypot(x, y);
    }
    for (let a = 0; a < NA; a++) {
      const th = (a / NA) * TAU;
      let bestJ = 0;
      let bestT = 0;
      let bestErr = 1e9;
      for (let j = 0; j < m; j++) {
        const j2 = (j + 1) % m;
        const d0 = Math.atan2(Math.sin(th - ang[j]), Math.cos(th - ang[j]));
        const span = Math.atan2(Math.sin(ang[j2] - ang[j]), Math.cos(ang[j2] - ang[j]));
        const t = Math.abs(span) > 1e-6 ? d0 / span : 0;
        const err = t < 0 ? -t * Math.abs(span) : t > 1 ? (t - 1) * Math.abs(span) : 0;
        if (err < bestErr) {
          bestErr = err;
          bestJ = j;
          bestT = clamp(t, 0, 1);
          if (err === 0) break;
        }
      }
      const jA = src * g.cols + bestJ;
      const jB = src * g.cols + ((bestJ + 1) % m);
      const o = i * NA + a;
      rad[o] = rho[bestJ] + (rho[(bestJ + 1) % m] - rho[bestJ]) * bestT;
      for (let k = 0; k < 3; k++) col[o * 3 + k] = g.col[jA * 3 + k] + (g.col[jB * 3 + k] - g.col[jA * 3 + k]) * bestT;
      flex[o] = bestT < 0.5 ? g.flex[jA] : g.flex[jB];
      if (i === midK) circ += rad[o] / NA;
    }
    if (i > 0) {
      len[i] =
        len[i - 1] + Math.hypot(c[i * 3] - c[i * 3 - 3], c[i * 3 + 1] - c[i * 3 - 2], c[i * 3 + 2] - c[i * 3 - 1]);
    }
  }

  // Root-space bounds (loft vertices through the bind matrix)
  const E = toRoot.elements;
  const box = new Float64Array([1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
  for (let i = 0; i < n0 * g.cols; i++) {
    const x = P[i * 3];
    const y = P[i * 3 + 1];
    const z = P[i * 3 + 2];
    for (let k = 0; k < 3; k++) {
      const v = E[k] * x + E[k + 4] * y + E[k + 8] * z + E[k + 12];
      if (v < box[k]) box[k] = v;
      if (v > box[k + 3]) box[k + 3] = v;
    }
  }
  // Rigid inverse as 3 rows + translation
  const inv = new Float64Array(12);
  for (let k = 0; k < 3; k++) {
    const rx = E[k * 4];
    const ry = E[k * 4 + 1];
    const rz = E[k * 4 + 2];
    inv.set([rx, ry, rz, -(rx * E[12] + ry * E[13] + rz * E[14])], k * 4);
  }
  return {
    n, c, nrm, e1, e2, rad, col, flex, len, inv, box,
    circ: circ * TAU, tile: g.tile, matClass: g.matClass, chain, group, bias,
  };
}

/** `atan2` as a fractional angular bin `0..NA` (max error under 0.001 bin). @param {number} y @param {number} x */
function angleBin(y, x) {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const mx = ax > ay ? ax : ay;
  if (mx < 1e-9) return 0;
  const r = (ax > ay ? ay : ax) / mx;
  const s = r * r;
  let a = ((((-0.0117192 * s + 0.0536381) * s - 0.1065626) * s + 0.1973556) * s - 0.3332331) * s * r + 0.99999612 * r;
  if (ay > ax) a = Math.PI / 2 - a;
  if (x < 0) a = Math.PI - a;
  if (y < 0) a = TAU - a;
  const f = (a / TAU) * NA;
  return f >= NA ? 0 : f;
}

/** Last `partDistance` hit: ring index, ring blend, and fractional angular bin. */
const hit = { i: 0, t: 0, a: 0 };

/**
 * Signed radial distance from a root-space point to one part (`< 0` inside). Fills `hit`.
 * @param {SkinPart} p @param {number} x @param {number} y @param {number} z
 */
export function partDistance(p, x, y, z) {
  const M = p.inv;
  const lx = M[0] * x + M[1] * y + M[2] * z + M[3];
  const ly = M[4] * x + M[5] * y + M[6] * z + M[7];
  const lz = M[8] * x + M[9] * y + M[10] * z + M[11];
  const { c, nrm, e1, e2, rad, n } = p;
  const side = (/** @type {number} */ i) =>
    (lx - c[i * 3]) * nrm[i * 3] + (ly - c[i * 3 + 1]) * nrm[i * 3 + 1] + (lz - c[i * 3 + 2]) * nrm[i * 3 + 2];
  let lo = 0;
  let hi = n - 1;
  let sLo = side(lo);
  let sHi = side(hi);
  const cap = sLo < 0 ? sLo : sHi >= 0 ? sHi : 0;
  const depth = Math.min(sLo, -sHi);
  if (sLo < 0) hi = 0;
  else if (sHi >= 0) lo = hi;
  else {
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      const s = side(mid);
      if (s >= 0) {
        lo = mid;
        sLo = s;
      } else {
        hi = mid;
        sHi = s;
      }
    }
  }
  const t = lo === hi ? 0 : sLo / (sLo - sHi || 1e-6);
  const a = lo * 3;
  const b = hi * 3;
  const qx = lx - (c[a] + (c[b] - c[a]) * t);
  const qy = ly - (c[a + 1] + (c[b + 1] - c[a + 1]) * t);
  const qz = lz - (c[a + 2] + (c[b + 2] - c[a + 2]) * t);
  const u = qx * e1[a] + qy * e1[a + 1] + qz * e1[a + 2];
  const v = qx * e2[a] + qy * e2[a + 1] + qz * e2[a + 2];
  const rho = Math.sqrt(u * u + v * v);
  const f = angleBin(v, u);
  const f0 = Math.floor(f) % NA;
  const f1 = (f0 + 1) % NA;
  const ft = f - Math.floor(f);
  const o0 = lo * NA;
  const o1 = hi * NA;
  const r0 = rad[o0 + f0] + (rad[o0 + f1] - rad[o0 + f0]) * ft;
  const r1 = rad[o1 + f0] + (rad[o1 + f1] - rad[o1 + f0]) * ft;
  let best = rho - (r0 + (r1 - r0) * t);
  if (cap !== 0) best = Math.sqrt(cap * cap + (best > 0 ? best * best : 0));
  // Radial depth alone claims solid interior right up to a part's end plane
  else if (best < -depth) best = -depth;
  hit.i = lo;
  hit.t = t;
  hit.a = f;
  return best - p.bias;
}

export class SkinField {
  /**
   * @param {SkinPart[]} parts
   * @param {{ k: number, groupK: number[] }} opts main smooth-union radius + per-group radii
   */
  constructor(parts, opts) {
    this.parts = parts;
    this.k = opts.k;
    this.groupK = opts.groupK;
    this.d = new Float64Array(parts.length);
    this.w = new Float64Array(parts.length);
    this._g = new Float64Array(opts.groupK.length);
    this._gd = new Float64Array(opts.groupK.length);
  }

  /**
   * Smooth-union distance over `list` (part indices). With `weights`, fills `this.w` with normalised part influence.
   * @param {number} x @param {number} y @param {number} z @param {ArrayLike<number>} list @param {boolean} [weights=false]
   */
  eval(x, y, z, list, weights = false) {
    const { parts, d, w, k, groupK, _g, _gd } = this;
    let min = 1e9;
    const far = k * 7;
    for (let q = 0; q < list.length; q++) {
      const p = parts[list[q]];
      const b = p.box;
      const ox = x < b[0] ? b[0] - x : x > b[3] ? x - b[3] : 0;
      const oy = y < b[1] ? b[1] - y : y > b[4] ? y - b[4] : 0;
      const oz = z < b[2] ? b[2] - z : z > b[5] ? z - b[5] : 0;
      const v = Math.max(ox, oy, oz) - p.bias > min + far ? 1e3 : partDistance(p, x, y, z);
      d[list[q]] = v;
      if (v < min) min = v;
    }
    if (list.length === 0) return 1e3;
    _g.fill(0);
    let sum = 0;
    for (let q = 0; q < list.length; q++) {
      const i = list[q];
      const gi = parts[i].group;
      if (gi < 0) sum += w[i] = Math.exp((min - d[i]) / k);
      else _g[gi] += w[i] = Math.exp((min - d[i]) / groupK[gi]);
    }
    for (let gi = 0; gi < _g.length; gi++) {
      if (_g[gi] <= 0) continue;
      _gd[gi] = Math.exp((groupK[gi] * Math.log(_g[gi])) / k);
      sum += _gd[gi];
    }
    if (weights) {
      for (let q = 0; q < list.length; q++) {
        const i = list[q];
        const gi = parts[i].group;
        // A digit group out of reach underflows to 0: it has no influence, not 0 / 0
        w[i] = gi < 0 ? w[i] / sum : _g[gi] > 0 ? ((w[i] / _g[gi]) * _gd[gi]) / sum : 0;
      }
    }
    return min - k * Math.log(sum);
  }
}

/**
 * Extract the zero surface with a sparse naive surface net, then relax each vertex onto the exact field.
 * @param {SkinField} field
 * @param {number} h voxel size
 * @returns {{ pos: Float32Array, nor: Float32Array, quads: Uint32Array, count: number, lists: Array<Uint8Array> }}
 */
export function meshSkinField(field, h) {
  const { parts } = field;
  const lo = [1e9, 1e9, 1e9];
  const hi = [-1e9, -1e9, -1e9];
  for (const p of parts) {
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], p.box[k] - 0.9);
      hi[k] = Math.max(hi[k], p.box[k + 3] + 0.9);
    }
  }
  const bs = BLOCK * h;
  const bn = lo.map((v, k) => Math.ceil((hi[k] - v) / bs) + 1);
  const nx = bn[0] * BLOCK + 1;
  const ny = bn[1] * BLOCK + 1;
  const nz = bn[2] * BLOCK + 1;
  const grid = new Float32Array(nx * ny * nz).fill(1);
  const bRad = bs * 0.8661;
  /** @type {Array<Uint8Array | null>} */
  const blockList = new Array(bn[0] * bn[1] * bn[2]).fill(null);
  const reach = bRad + 1.5;
  const near = new Uint8Array(parts.length);
  /** Origins (in voxels) of blocks the surface can pass through. @type {number[]} */
  const active = [];

  for (let bz = 0; bz < bn[2]; bz++) {
    for (let by = 0; by < bn[1]; by++) {
      for (let bx = 0; bx < bn[0]; bx++) {
        const cx = lo[0] + (bx + 0.5) * bs;
        const cy = lo[1] + (by + 0.5) * bs;
        const cz = lo[2] + (bz + 0.5) * bs;
        let cnt = 0;
        let dMin = 1e9;
        for (let i = 0; i < parts.length; i++) {
          const b = parts[i].box;
          const ox = Math.max(b[0] - cx, cx - b[3], 0);
          const oy = Math.max(b[1] - cy, cy - b[4], 0);
          const oz = Math.max(b[2] - cz, cz - b[5], 0);
          if (ox * ox + oy * oy + oz * oz > reach * reach) continue;
          const d = partDistance(parts[i], cx, cy, cz);
          if (d < dMin) dMin = d;
          if (d < reach) near[cnt++] = i;
        }
        const inside = dMin < -(bRad * 1.35 + 0.5);
        if (!inside && (cnt === 0 || dMin > bRad * 1.25 + field.k * 2 + 0.4)) continue;
        const list = near.slice(0, cnt);
        if (!inside) {
          blockList[bx + bn[0] * (by + bn[1] * bz)] = list;
          active.push(bx * BLOCK, by * BLOCK, bz * BLOCK);
        }
        // 2x2x2 cells too far from the surface to shape it (or its normals) keep their first sample
        for (let c = 0; c < BLOCK ** 3 / 8; c++) {
          const x = bx * BLOCK + (c % HALF) * 2;
          const y = by * BLOCK + (Math.floor(c / HALF) % HALF) * 2;
          const z = bz * BLOCK + Math.floor(c / (HALF * HALF)) * 2;
          const d0 = inside ? -1 : field.eval(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h, list);
          const fine = !inside && Math.abs(d0) < h * 5;
          for (let q = 0; q < 8; q++) {
            const ix = x + (q & 1);
            const iy = y + ((q >> 1) & 1);
            const iz = z + (q >> 2);
            grid[ix + nx * (iy + ny * iz)] = fine && q ? field.eval(lo[0] + ix * h, lo[1] + iy * h, lo[2] + iz * h, list) : d0;
          }
        }
      }
    }
  }

  // Surface-net vertices: one per sign-changing cell at the mean of its edge crossings
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  /** @type {number[]} */
  const vp = [];
  /** @type {Array<Uint8Array>} */
  const lists = [];
  const dxs = [0, 1, 0, 1, 0, 1, 0, 1];
  const dys = [0, 0, 1, 1, 0, 0, 1, 1];
  const dzs = [0, 0, 0, 0, 1, 1, 1, 1];
  const EDGES = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  const cv = new Float32Array(8);
  const allParts = Uint8Array.from(parts.keys());
  for (let q = 0; q < active.length; q += 3) {
    const list = blockList[active[q] / BLOCK + bn[0] * (active[q + 1] / BLOCK + (bn[1] * active[q + 2]) / BLOCK)] || allParts;
    // One extra cell layer below the block: its quads reach back across the block face
    const N = BLOCK + 1;
    for (let v = 0; v < N ** 3; v++) {
      const x = active[q] + (v % N) - 1;
      const y = active[q + 1] + (Math.floor(v / N) % N) - 1;
      const z = active[q + 2] + Math.floor(v / (N * N)) - 1;
      if (x < 0 || y < 0 || z < 0) continue;
      const o = x + nx * (y + ny * z);
      if (cellVert[o] >= 0) continue;
      let mask = 0;
      for (let q = 0; q < 8; q++) {
        cv[q] = grid[o + dxs[q] + nx * (dys[q] + ny * dzs[q])];
        if (cv[q] < 0) mask |= 1 << q;
      }
      if (mask === 0 || mask === 255) continue;
      let sx = 0;
      let sy = 0;
      let sz = 0;
      let cnt = 0;
      for (let e = 0; e < 24; e += 2) {
        const a = EDGES[e];
        const b = EDGES[e + 1];
        if (cv[a] < 0 === cv[b] < 0) continue;
        const t = cv[a] / (cv[a] - cv[b]);
        sx += dxs[a] + (dxs[b] - dxs[a]) * t;
        sy += dys[a] + (dys[b] - dys[a]) * t;
        sz += dzs[a] + (dzs[b] - dzs[a]) * t;
        cnt++;
      }
      cellVert[o] = vp.length / 3;
      vp.push(lo[0] + (x + sx / cnt) * h, lo[1] + (y + sy / cnt) * h, lo[2] + (z + sz / cnt) * h);
      lists.push(list);
    }
  }

  const count = vp.length / 3;
  const pos = new Float32Array(vp);
  const nor = new Float32Array(count * 3);
  const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    const gx = (x - lo[0]) / h;
    const gy = (y - lo[1]) / h;
    const gz = (z - lo[2]) / h;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fy = gy - iy;
    const fz = gz - iz;
    const o = ix + nx * (iy + ny * iz);
    const lerpX = (/** @type {number} */ q) => grid[q] + (grid[q + 1] - grid[q]) * fx;
    const z0 = lerpX(o) + (lerpX(o + nx) - lerpX(o)) * fy;
    const o2 = o + nx * ny;
    const z1 = lerpX(o2) + (lerpX(o2 + nx) - lerpX(o2)) * fy;
    return z0 + (z1 - z0) * fz;
  };
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    const z = pos[i * 3 + 2];
    const gx = at(x + h, y, z) - at(x - h, y, z);
    const gy = at(x, y + h, z) - at(x, y - h, z);
    const gz = at(x, y, z + h) - at(x, y, z - h);
    const gl = Math.hypot(gx, gy, gz) || 1;
    const step = clamp(field.eval(x, y, z, lists[i]) * Math.min(1.4, (2 * h) / gl), -h * 0.5, h * 0.5);
    nor[i * 3] = gx / gl;
    nor[i * 3 + 1] = gy / gl;
    nor[i * 3 + 2] = gz / gl;
    pos[i * 3] = x - (gx / gl) * step;
    pos[i * 3 + 1] = y - (gy / gl) * step;
    pos[i * 3 + 2] = z - (gz / gl) * step;
  }

  // One quad per sign-changing grid edge, wound outward
  /** @type {number[]} */
  const quads = [];
  const sy = nx;
  const sz = nx * ny;
  for (let q = 0; q < active.length; q += 3) {
    for (let v = 0; v < BLOCK ** 3; v++) {
      const x = active[q] + (v % BLOCK);
      const y = active[q + 1] + (Math.floor(v / BLOCK) % BLOCK);
      const z = active[q + 2] + Math.floor(v / (BLOCK * BLOCK));
      if (x < 1 || y < 1 || z < 1) continue;
      const o = x + sy * y + sz * z;
      const neg = grid[o] < 0;
      if (neg !== grid[o + 1] < 0) {
        const a = cellVert[o - sy - sz];
        const b = cellVert[o - sz];
        const c = cellVert[o];
        const d = cellVert[o - sy];
        if (neg) quads.push(a, b, c, d);
        else quads.push(a, d, c, b);
      }
      if (neg !== grid[o + sy] < 0) {
        const a = cellVert[o - 1 - sz];
        const b = cellVert[o - 1];
        const c = cellVert[o];
        const d = cellVert[o - sz];
        if (neg) quads.push(a, b, c, d);
        else quads.push(a, d, c, b);
      }
      if (neg !== grid[o + sz] < 0) {
        const a = cellVert[o - 1 - sy];
        const b = cellVert[o - sy];
        const c = cellVert[o];
        const d = cellVert[o - 1];
        if (neg) quads.push(a, b, c, d);
        else quads.push(a, d, c, b);
      }
    }
  }
  return { pos, nor, quads: Uint32Array.from(quads), count, lists };
}

/**
 * Sample blended authored colour + dominant part surface data at a skin vertex.
 * @param {SkinField} field @param {number} x @param {number} y @param {number} z @param {ArrayLike<number>} list
 * @param {{ r: number, g: number, b: number, part: number, flex: number }} out
 */
export function sampleSkinSurface(field, x, y, z, list, out) {
  field.eval(x, y, z, list, true);
  let r = 0;
  let g = 0;
  let b = 0;
  let bestW = -1;
  let swell = 0;
  out.part = list[0];
  out.flex = 0;
  for (let q = 0; q < list.length; q++) {
    const i = list[q];
    const w = field.w[i];
    if (w < 0.004) continue;
    const p = field.parts[i];
    partDistance(p, x, y, z);
    const f0 = Math.floor(hit.a) % NA;
    const f1 = (f0 + 1) % NA;
    const ft = hit.a - Math.floor(hit.a);
    const o0 = hit.i * NA;
    const o1 = Math.min(p.n - 1, hit.i + 1) * NA;
    const w00 = (1 - hit.t) * (1 - ft) * w;
    const w01 = (1 - hit.t) * ft * w;
    const w10 = hit.t * (1 - ft) * w;
    const w11 = hit.t * ft * w;
    const C = p.col;
    r += C[(o0 + f0) * 3] * w00 + C[(o0 + f1) * 3] * w01 + C[(o1 + f0) * 3] * w10 + C[(o1 + f1) * 3] * w11;
    g += C[(o0 + f0) * 3 + 1] * w00 + C[(o0 + f1) * 3 + 1] * w01 + C[(o1 + f0) * 3 + 1] * w10 + C[(o1 + f1) * 3 + 1] * w11;
    b += C[(o0 + f0) * 3 + 2] * w00 + C[(o0 + f1) * 3 + 2] * w01 + C[(o1 + f0) * 3 + 2] * w10 + C[(o1 + f1) * 3 + 2] * w11;
    const fx = p.flex[(hit.t < 0.5 ? o0 : o1) + (ft < 0.5 ? f0 : f1)];
    if (fx >= 1 && fx < 2) swell += (fx - 1) * w;
    if (w > bestW) {
      bestW = w;
      out.part = i;
      out.flex = fx;
    }
  }
  out.r = r;
  out.g = g;
  out.b = b;
  // Muscle swell (channel 1) blends across parts; organ / peristalsis channels stay with their own part
  if (out.flex < 2) out.flex = swell > 0.02 ? 1 + Math.min(0.92, swell) : 0;
}

/**
 * Cylindrical pattern coordinates of a point in one part (`[turns 0..1, axial length]`).
 * @param {SkinPart} p @param {number} x @param {number} y @param {number} z @param {Float64Array | number[]} out
 */
export function partPatternCoord(p, x, y, z, out) {
  partDistance(p, x, y, z);
  const i1 = Math.min(p.n - 1, hit.i + 1);
  out[0] = hit.a / NA;
  out[1] = p.len[hit.i] + (p.len[i1] - p.len[hit.i]) * hit.t;
}

/**
 * Crease ambient occlusion from the same field: how much of the space just above the hide is filled.
 * @param {SkinField} field @param {number} x @param {number} y @param {number} z
 * @param {number} nx @param {number} ny @param {number} nz @param {ArrayLike<number>} list
 */
export function bakeSkinOcclusion(field, x, y, z, nx, ny, nz, list) {
  let occ = 0;
  for (let q = 0; q < 2; q++) {
    const s = q === 0 ? 0.45 : 1.2;
    const d = field.eval(x + nx * s, y + ny * s, z + nz * s, list);
    occ += clamp((s - d) / s, 0, 1) * 0.55;
  }
  return clamp(occ, 0, 1);
}
