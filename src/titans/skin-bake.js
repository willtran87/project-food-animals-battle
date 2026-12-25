// @ts-check
/**
 * Skin Bake (`src/titans/skin-bake.js`): the numeric half of `titan-skin.js`. Turns captured hull parts plus a bone layout into
 * GPU-ready arrays. Touches no scene objects, so `skin-worker.js` can run it off the main thread.
 */
import { clamp, smooth } from '../core/util.js';
import { SkinField, bakeSkinOcclusion, meshSkinField, partPatternCoord, sampleSkinSurface } from '../gfx/skin-field.js';
import { COMPANION_SPECS } from './companion-specs.js';
import { SKIN_SPECS } from './skin-specs.js';

/** @typedef {import('./titan-skin.js').SkinSpec} SkinSpec */
/** @typedef {import('./titan-skin.js').SkinPoint} SkinPoint */

/**
 * Structured-cloneable description of one hide.
 * @typedef {{
 *   id: string, parts: import('../gfx/skin-field.js').SkinPart[], groups: number, nBones: number,
 *   chains: Array<{
 *     name: string, bone: number[], half: number[], width: number[], offset?: number[],
 *     frames: Array<{ p: number[], d: number[] }>
 *   }>,
 *   bulges: Array<{ at: number[], r: number, idx: number, seg: number }>
 * }} SkinJob
 *
 * @typedef {{
 *   position: Float32Array, normal: Float32Array, color: Float32Array, aFx: Float32Array,
 *   skinIndex: Uint8Array, skinWeight: Float32Array, index: Uint16Array | Uint32Array
 * }} SkinArrays
 */

/** @param {SkinJob} job @returns {SkinArrays} */
export function bakeSkin(job) {
  const spec = SKIN_SPECS[job.id] ?? COMPANION_SPECS[job.id];
  const field = new SkinField(job.parts, { k: spec.blend, groupK: new Array(job.groups).fill(spec.digitBlend ?? 0.12) });
  return shadeAndWeigh(meshSkinField(field, spec.voxel), field, spec, job);
}

/**
 * @param {ReturnType<typeof meshSkinField>} net
 * @param {SkinField} field
 * @param {SkinSpec} spec
 * @param {SkinJob} job
 */
function shadeAndWeigh(net, field, spec, job) {
  const { count, pos, nor, quads, lists } = net;
  const { chains, bulges, nBones } = job;
  const parts = field.parts;

  const weights = new Float32Array(count * nBones);
  const col = new Float32Array(count * 3);
  const flex = new Float32Array(count);
  const domPart = new Uint8Array(count);
  const coord = new Float32Array(count * 2);
  const surf = { r: 0, g: 0, b: 0, part: 0, flex: 0 };
  const chainW = new Float32Array(chains.length);
  const uv = [0, 0];
  /** @type {SkinPoint} */
  const pt = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, r: 0, g: 0, b: 0, ao: 0, chain: '', turn: 0, along: 0 };
  const aoAmt = spec.ao ?? 0.6;
  const tint = spec.aoTint ?? [0.7, 0.62, 0.78];
  const lift = spec.relief ? new Float32Array(count) : null;

  for (let i = 0; i < count; i++) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    const z = pos[i * 3 + 2];
    const L = lists[i];
    sampleSkinSurface(field, x, y, z, L, surf);
    domPart[i] = surf.part;
    flex[i] = surf.flex;
    chainW.fill(0);
    for (let q = 0; q < L.length; q++) chainW[parts[L[q]].chain] += field.w[L[q]];

    for (let c = 0; c < chains.length; c++) {
      let r = chainW[c];
      if (r < 0.01) continue;
      const { bone, half, frames: fr, width, offset } = chains[c];
      for (let k = 1; k < bone.length; k++) {
        const w = width[k - 1];
        const proj =
          (x - fr[k].p[0]) * fr[k].d[0] + (y - fr[k].p[1]) * fr[k].d[1] + (z - fr[k].p[2]) * fr[k].d[2] + (offset?.[k - 1] ?? 0);
        const t = smooth((proj + w) / (2 * w));
        if (half[k] >= 0) {
          weights[i * nBones + bone[k - 1]] += r * Math.max(0, 1 - 2 * t);
          weights[i * nBones + half[k]] += r * (1 - Math.abs(1 - 2 * t));
          r *= Math.max(0, 2 * t - 1);
        } else {
          weights[i * nBones + bone[k - 1]] += r * (1 - t);
          r *= t;
        }
        if (r <= 0) break;
      }
      weights[i * nBones + bone[bone.length - 1]] += Math.max(0, r);
    }

    const ao = aoAmt * bakeSkinOcclusion(field, x, y, z, nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], L);
    partPatternCoord(parts[surf.part], x, y, z, uv);
    coord[i * 2] = uv[0];
    coord[i * 2 + 1] = uv[1];
    pt.x = x;
    pt.y = y;
    pt.z = z;
    pt.nx = nor[i * 3];
    pt.ny = nor[i * 3 + 1];
    pt.nz = nor[i * 3 + 2];
    pt.r = surf.r;
    pt.g = surf.g;
    pt.b = surf.b;
    pt.ao = ao;
    pt.chain = chains[parts[surf.part].chain].name;
    pt.turn = uv[0];
    pt.along = uv[1];
    if (lift && spec.relief) lift[i] = spec.relief(pt);
    spec.paint?.(pt);
    col[i * 3] = clamp(pt.r * (1 - ao * (1.35 - tint[0])), 0, 1);
    col[i * 3 + 1] = clamp(pt.g * (1 - ao * (1.35 - tint[1])), 0, 1);
    col[i * 3 + 2] = clamp(pt.b * (1 - ao * (1.35 - tint[2])), 0, 1);
  }

  if (lift) {
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] += nor[i * 3 + k] * lift[i];
    }
    blendMeshNormals(pos, nor, quads);
  }
  diffuseWeights(weights, nBones, quads, count, 5);
  for (let i = 0; i < count; i++) {
    for (let q = 0; q < bulges.length; q++) {
      const b = bulges[q];
      const d = Math.hypot(pos[i * 3] - b.at[0], pos[i * 3 + 1] - b.at[1], pos[i * 3 + 2] - b.at[2]) / b.r;
      const take = weights[i * nBones + b.seg] * Math.exp(-d * d * 1.4) * 0.85;
      weights[i * nBones + b.seg] -= take;
      weights[i * nBones + b.idx] += take;
    }
  }

  return packGeometry(net, field, { weights, nBones, col, flex, domPart, coord });
}

/** Mix relief-displaced face normals into the smooth field normals. @param {Float32Array} pos @param {Float32Array} nor @param {Uint32Array} quads */
function blendMeshNormals(pos, nor, quads) {
  const acc = new Float32Array(nor.length);
  for (let q = 0; q < quads.length; q += 4) {
    const a = quads[q] * 3;
    const b = quads[q + 1] * 3;
    const c = quads[q + 2] * 3;
    const d = quads[q + 3] * 3;
    const ux = pos[c] - pos[a];
    const uy = pos[c + 1] - pos[a + 1];
    const uz = pos[c + 2] - pos[a + 2];
    const vx = pos[d] - pos[b];
    const vy = pos[d + 1] - pos[b + 1];
    const vz = pos[d + 2] - pos[b + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (let k = 0; k < 4; k++) {
      const o = quads[q + k] * 3;
      acc[o] += nx;
      acc[o + 1] += ny;
      acc[o + 2] += nz;
    }
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(acc[i], acc[i + 1], acc[i + 2]) || 1;
    const x = nor[i] * 0.25 + (acc[i] / l) * 0.75;
    const y = nor[i + 1] * 0.25 + (acc[i + 1] / l) * 0.75;
    const z = nor[i + 2] * 0.25 + (acc[i + 2] / l) * 0.75;
    const n = Math.hypot(x, y, z) || 1;
    nor[i] = x / n;
    nor[i + 1] = y / n;
    nor[i + 2] = z / n;
  }
}

/**
 * Laplacian weight diffusion along mesh edges so folds spread instead of creasing. Each bone only visits its own support.
 * @param {Float32Array} w @param {number} nB @param {Uint32Array} quads @param {number} count @param {number} iters
 */
function diffuseWeights(w, nB, quads, count, iters) {
  const start = new Uint32Array(count + 1);
  for (let q = 0; q < quads.length; q++) start[quads[q] + 1] += 2;
  for (let i = 0; i < count; i++) start[i + 1] += start[i];
  const fill = start.slice(0, count);
  const adj = new Uint32Array(quads.length * 2);
  for (let q = 0; q < quads.length; q += 4) {
    for (let e = 0; e < 4; e++) {
      const a = quads[q + e];
      adj[fill[a]++] = quads[q + ((e + 1) & 3)];
      adj[fill[a]++] = quads[q + ((e + 3) & 3)];
    }
  }
  const cur = new Float32Array(count);
  const nxt = new Float32Array(count);
  const mark = new Int32Array(count).fill(-1);
  for (let b = 0; b < nB; b++) {
    /** @type {number[]} */
    const act = [];
    for (let i = 0; i < count; i++) {
      const v = w[i * nB + b];
      cur[i] = v;
      if (v > 0) {
        mark[i] = b;
        act.push(i);
      }
    }
    if (!act.length || act.length === count) continue;
    for (let it = 0; it < iters; it++) {
      const n = act.length;
      for (let q = 0; q < n; q++) {
        for (let k = start[act[q]]; k < start[act[q] + 1]; k++) {
          if (mark[adj[k]] === b) continue;
          mark[adj[k]] = b;
          act.push(adj[k]);
        }
      }
      for (let q = 0; q < act.length; q++) {
        const i = act[q];
        let sum = 0;
        for (let k = start[i]; k < start[i + 1]; k++) sum += cur[adj[k]];
        nxt[i] = cur[i] * 0.4 + (sum * 0.6) / Math.max(1, start[i + 1] - start[i]);
      }
      for (let q = 0; q < act.length; q++) cur[act[q]] = nxt[act[q]];
    }
    for (let q = 0; q < act.length; q++) w[act[q] * nB + b] = cur[act[q]];
  }
}

/**
 * Triangulate, split vertices where the surface pattern changes, and pack GPU attributes.
 * @param {ReturnType<typeof meshSkinField>} net @param {SkinField} field
 * @param {{ weights: Float32Array, nBones: number, col: Float32Array, flex: Float32Array, domPart: Uint8Array, coord: Float32Array }} a
 */
function packGeometry(net, field, a) {
  const { pos, nor, quads } = net;
  const { parts } = field;
  const UV = 0.36;
  /** @type {Map<number, number>} */
  const seen = new Map();
  /** @type {number[]} */
  const src = [];
  /** @type {number[]} */
  const fx = [];
  /** @type {number[]} */
  const index = [];
  const uv = [0, 0];
  const turn = [0, 0, 0];
  const along = [0, 0, 0];
  const tri = (/** @type {number} */ i0, /** @type {number} */ i1, /** @type {number} */ i2) => {
    const p1 = a.domPart[i1];
    const pi = p1 === a.domPart[i2] ? p1 : a.domPart[i0];
    const p = parts[pi];
    const vs = [i0, i1, i2];
    for (let k = 0; k < 3; k++) {
      const v = vs[k];
      if (a.domPart[v] === pi) {
        turn[k] = a.coord[v * 2];
        along[k] = a.coord[v * 2 + 1];
      } else {
        partPatternCoord(p, pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], uv);
        turn[k] = uv[0];
        along[k] = uv[1];
      }
    }
    const wrap = Math.max(turn[0], turn[1], turn[2]) - Math.min(turn[0], turn[1], turn[2]) > 0.5;
    const reps = Math.max(1, Math.round(p.circ * UV));
    for (let k = 0; k < 3; k++) {
      const w = wrap && turn[k] < 0.5 ? 1 : 0;
      const key = (vs[k] * parts.length + pi) * 2 + w;
      let id = seen.get(key);
      if (id === undefined) {
        id = src.push(vs[k]) - 1;
        fx.push((turn[k] + w) * reps, along[k] * UV, p.tile + 32 * p.matClass, a.flex[vs[k]]);
        seen.set(key, id);
      }
      index.push(id);
    }
  };
  const d2 = (/** @type {number} */ i, /** @type {number} */ j) =>
    (pos[i * 3] - pos[j * 3]) ** 2 + (pos[i * 3 + 1] - pos[j * 3 + 1]) ** 2 + (pos[i * 3 + 2] - pos[j * 3 + 2]) ** 2;
  for (let q = 0; q < quads.length; q += 4) {
    const [i0, i1, i2, i3] = [quads[q], quads[q + 1], quads[q + 2], quads[q + 3]];
    if (d2(i0, i2) <= d2(i1, i3)) {
      tri(i0, i1, i2);
      tri(i0, i2, i3);
    } else {
      tri(i1, i2, i3);
      tri(i1, i3, i0);
    }
  }

  const n = src.length;
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  const C = new Float32Array(n * 3);
  const SI = new Uint8Array(n * 4);
  const SW = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const s = src[i];
    for (let k = 0; k < 3; k++) {
      P[i * 3 + k] = pos[s * 3 + k];
      N[i * 3 + k] = nor[s * 3 + k];
      C[i * 3 + k] = a.col[s * 3 + k];
    }
    let sum = 0;
    for (let b = 0; b < a.nBones; b++) {
      const w = a.weights[s * a.nBones + b];
      if (w <= SW[i * 4 + 3]) continue;
      let slot = 3;
      while (slot > 0 && w > SW[i * 4 + slot - 1]) {
        SW[i * 4 + slot] = SW[i * 4 + slot - 1];
        SI[i * 4 + slot] = SI[i * 4 + slot - 1];
        slot--;
      }
      SW[i * 4 + slot] = w;
      SI[i * 4 + slot] = b;
    }
    for (let k = 0; k < 4; k++) sum += SW[i * 4 + k];
    for (let k = 0; k < 4; k++) SW[i * 4 + k] /= sum || 1;
  }
  return {
    position: P,
    normal: N,
    color: C,
    aFx: Float32Array.from(fx),
    skinIndex: SI,
    skinWeight: SW,
    index: n > 65535 ? Uint32Array.from(index) : Uint16Array.from(index),
  };
}
