// @ts-check
/**
 * Deduplicated WebGL Shader Permutation Precompiler & Time-Sliced Async Warm-Up (`src/core/shader-warmup.js`).
 *  - Deduplicates scene compile targets by actual WebGL shader permutation (not `material.uuid`), reducing
 *    ~500 scene meshes to ~18–22 unique shader representatives.
 *  - Compiles representatives + post-processing shaders via `renderer.compileAsync(rep, cam, scene)` in
 *    time-budgeted `~8 ms` frame slices using a background-tab-safe yield (zero 8-second main-thread/GPU stalls).
 *  - Pre-uploads all unique textures (`renderer.initTexture`) in time-sliced batches to eliminate mid-game hitches.
 */
import * as THREE from 'three';
import { getPatternAtlas } from '../gfx/atlas-patterns.js';
import { flushSkins, settleSkins } from '../titans/skin-queue.js';

/**
 * Fast deterministic FNV-1a 32-bit string hash for custom `ShaderMaterial` source deduplication.
 * @param {string} str
 */
function hashShaderSrc(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Compute the WebGL shader program permutation key for a renderable `(object, material)` pair.
 * Two meshes with identical keys compile to the exact same cached WebGLProgram.
 * @param {THREE.Object3D} obj
 * @param {THREE.Material} mat
 * @returns {string}
 */
export function getShaderPermutationKey(obj, mat) {
  const m = /** @type {any} */ (mat);
  const o = /** @type {any} */ (obj);
  const customKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '';
  const shaderSig =
    mat.type === 'ShaderMaterial' || mat.type === 'RawShaderMaterial'
      ? `${hashShaderSrc(m.vertexShader || '')}:${hashShaderSrc(m.fragmentShader || '')}`
      : '';
  return [
    mat.type,
    customKey,
    shaderSig,
    m.vertexColors ? 1 : 0,
    m.map ? 1 : 0,
    m.alphaMap ? 1 : 0,
    m.emissiveMap ? 1 : 0,
    m.transparent ? 1 : 0,
    m.wireframe ? 1 : 0,
    m.side ?? 0,
    m.blending ?? 1,
    m.depthWrite !== false ? 1 : 0,
    m.toneMapped !== false ? 1 : 0,
    o.isSkinnedMesh ? 1 : 0,
    o.isInstancedMesh ? 1 : 0,
    o.isInstancedMesh && o.instanceColor ? 1 : 0,
    o.receiveShadow ? 1 : 0,
  ].join('|');
}

/**
 * Traverse `scene` and return one representative renderable per unique WebGL shader permutation
 * plus every unique `THREE.Texture` referenced by scene materials or `extraTextures`.
 * @param {THREE.Scene} scene
 * @param {Array<THREE.Texture | null | undefined>} [extraTextures]
 */
export function collectUniqueShaderTargets(scene, extraTextures = []) {
  /** @type {Set<string>} */
  const seenKeys = new Set();
  /** @type {Set<THREE.Object3D>} */
  const seenMeshes = new Set();
  /** @type {THREE.Object3D[]} */
  const reps = [];
  /** @type {Set<THREE.Texture>} */
  const texSet = new Set();
  let totalMeshes = 0;

  const patAtlas = getPatternAtlas();
  if (patAtlas && /** @type {any} */ (patAtlas).isTexture) texSet.add(patAtlas);
  for (let i = 0; i < extraTextures.length; i++) {
    const t = extraTextures[i];
    if (t && /** @type {any} */ (t).isTexture) texSet.add(t);
  }

  scene.traverse((o) => {
    const obj = /** @type {any} */ (o);
    if (!(obj.isMesh || obj.isPoints || obj.isLine || obj.isSprite) || !obj.material) return;
    totalMeshes++;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m) continue;
      if (m.map?.isTexture) texSet.add(m.map);
      if (m.alphaMap?.isTexture) texSet.add(m.alphaMap);
      if (m.emissiveMap?.isTexture) texSet.add(m.emissiveMap);
      if (m.normalMap?.isTexture) texSet.add(m.normalMap);
      if (m.gradientMap?.isTexture) texSet.add(m.gradientMap);
      const key = getShaderPermutationKey(o, m);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        if (!seenMeshes.has(o)) {
          seenMeshes.add(o);
          reps.push(o);
        }
      }
    }
  });

  return {
    reps,
    textures: Array.from(texSet),
    totalMeshes,
    uniquePermutations: seenKeys.size,
  };
}

/** Background-tab-safe frame yield: uses `rAF` when visible and falls back to a timer when hidden/throttled. */
export function yieldFrameSafe() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function' || (typeof document !== 'undefined' && document.hidden)) {
      setTimeout(resolve, 16);
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(tid);
      resolve(undefined);
    };
    const tid = setTimeout(finish, 48);
    requestAnimationFrame(finish);
  });
}

/** Camera layer that holds one object at a time while its first draw is warmed. */
const WARM_LAYER = 30;

/**
 * Resolves once the graphics process has worked through everything sent so far. Windows compiles a shader a second
 * time at its first draw, off this thread, so "all draws sent" can be seconds ahead of "ready to play".
 * @param {any} r
 */
async function graphicsCaughtUp(r) {
  const gl = r.getContext?.();
  const fence = gl?.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  gl.flush();
  const giveUp = performance.now() + 20000;
  while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() < giveUp) {
    await new Promise((resolve) => setTimeout(resolve, 4));
  }
  gl.deleteSync(fence);
}

/**
 * Draw one object by itself into the scene target, so the title screen gets a frame between two slow shaders.
 * @param {any} pixel @param {THREE.Scene} scene @param {THREE.Object3D} rep @param {boolean} shadows
 */
function drawAlone(pixel, scene, rep, shadows) {
  const r = pixel.renderer;
  const { layers } = pixel.camera;
  const mask = layers.mask;
  layers.set(WARM_LAYER);
  rep.layers.enable(WARM_LAYER);
  r.shadowMap.needsUpdate = shadows;
  r.setRenderTarget(pixel.rtColor);
  r.render(scene, pixel.camera);
  r.setRenderTarget(null);
  rep.layers.disable(WARM_LAYER);
  layers.mask = mask;
}

/**
 * Prepare scene visibility/culling/lights for shader warm-up and return a guaranteed idempotent restore callback.
 * @param {any} pixel @param {THREE.Scene} scene @param {() => void} showHidden @param {() => void} restoreHidden
 */
function beginWarmSession(pixel, scene, showHidden, restoreHidden) {
  if (typeof pixel._activeWarmAbort === 'function') {
    pixel._activeWarmAbort();
    pixel._activeWarmAbort = null;
  }
  /** @type {Array<[THREE.Object3D, boolean]>} */
  const savedCull = [];
  showHidden();
  scene.traverse((o) => {
    savedCull.push([o, o.frustumCulled]);
    o.frustumCulled = false;
    // Light counts are part of every shader, so the lights must also shine on objects drawn alone
    if (/** @type {any} */ (o).isLight) o.layers.enable(WARM_LAYER);
  });
  pixel.clashLight.intensity = 1.0;
  pixel.beamLight.intensity = 1.0;
  scene.updateMatrixWorld(true);
  pixel.renderer.shadowMap.needsUpdate = true;

  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    pixel.camera.layers.set(0);
    for (let i = 0; i < savedCull.length; i++) {
      savedCull[i][0].frustumCulled = savedCull[i][1];
      savedCull[i][0].layers.disable(WARM_LAYER);
    }
    pixel.clashLight.intensity = 0;
    pixel.beamLight.intensity = 0;
    restoreHidden();
    scene.updateMatrixWorld(true);
    pixel.renderer.shadowMap.needsUpdate = true;
  };
  return restore;
}

/**
 * Synchronous deduplicated warm-up (used for `?autostart=1`, automated tests, or early Play click flush).
 * @param {any} pixel @param {THREE.Scene} scene
 * @param {() => void} showHidden @param {() => void} restoreHidden
 * @param {Array<THREE.Texture | null | undefined>} [extraTextures]
 */
export function runWarmUpSync(pixel, scene, showHidden, restoreHidden, extraTextures = []) {
  flushSkins();
  const t0 = performance.now();
  const restore = beginWarmSession(pixel, scene, showHidden, restoreHidden);
  try {
    const targets = collectUniqueShaderTargets(scene, extraTextures);
    const r = pixel.renderer;
    pixel.camera.layers.enable(1);
    for (let i = 0; i < targets.reps.length; i++) {
      r.compile(targets.reps[i], pixel.camera, scene);
    }
    if (typeof r.initTexture === 'function') {
      for (let i = 0; i < targets.textures.length; i++) {
        r.initTexture(targets.textures[i]);
      }
    }
    const postMats = [pixel.composeMat, pixel.brightMat, pixel.blurMat, pixel.finalMat];
    const origFsMat = pixel.fsQuad.material;
    for (let i = 0; i < postMats.length; i++) {
      pixel.fsQuad.material = postMats[i];
      r.compile(pixel.fsQuad, pixel.fsCam, pixel.fsScene);
    }
    pixel.fsQuad.material = origFsMat;
    pixel.camera.layers.set(0);
    pixel.render(scene, 1 / 60);
    pixel.lastWarmStats = {
      totalMeshes: targets.totalMeshes,
      compileTargets: targets.reps.length,
      uniquePermutations: targets.uniquePermutations,
      texturesUploaded: targets.textures.length,
      mode: 'sync',
      ms: +(performance.now() - t0).toFixed(1),
    };
  } finally {
    restore();
  }
}

/**
 * Time-sliced non-blocking `compileAsync` + `initTexture` warm-up across frames (zero multi-second startup stalls).
 * Safe to interrupt at any point via synchronous `runWarmUpSync` (restores exact culling/visibility state first).
 * @param {any} pixel @param {THREE.Scene} scene
 * @param {() => void} showHidden @param {() => void} restoreHidden
 * @param {{ extraTextures?: Array<THREE.Texture | null | undefined>, onProgress?: (ratio: number) => void, batchBudgetMs?: number }} [opts]
 * @returns {Promise<boolean>}
 */
export async function runWarmUpAsync(pixel, scene, showHidden, restoreHidden, opts = {}) {
  const t0 = performance.now();
  const budgetMs = opts.batchBudgetMs ?? 8;
  const onProgress = opts.onProgress;
  let aborted = false;
  // Titan hides are still baking in workers: a sync warm-up may overtake this wait, so stay abortable
  pixel._activeWarmAbort?.();
  pixel._activeWarmAbort = () => {
    aborted = true;
  };
  await settleSkins();
  if (aborted) return false;
  pixel._activeWarmAbort = null;
  const restore = beginWarmSession(pixel, scene, showHidden, restoreHidden);

  pixel._activeWarmAbort = () => {
    aborted = true;
    restore();
  };

  try {
    const targets = collectUniqueShaderTargets(scene, opts.extraTextures || []);
    const r = pixel.renderer;
    const postMats = [pixel.composeMat, pixel.brightMat, pixel.blurMat, pixel.finalMat];
    const totalSteps = Math.max(1, targets.reps.length * 2 + postMats.length + targets.textures.length + 1);
    let doneSteps = 0;
    const report = () => {
      if (onProgress && !aborted) onProgress(Math.min(0.99, doneSteps / totalSteps));
    };

    // 1. Hand every scene shader to the driver in small time-budgeted batches, then wait: it links them side by side
    const hasAsync = typeof r.compileAsync === 'function';
    pixel.camera.layers.enable(1);
    /** @type {Promise<any>[]} */
    const pending = [];
    let idx = 0;
    while (idx < targets.reps.length) {
      if (aborted) return false;
      const sliceStart = performance.now();
      while (idx < targets.reps.length && performance.now() - sliceStart < budgetMs) {
        const rep = targets.reps[idx++];
        if (hasAsync) pending.push(r.compileAsync(rep, pixel.camera, scene));
        else r.compile(rep, pixel.camera, scene);
        doneSteps++;
      }
      report();
      await yieldFrameSafe();
    }
    await Promise.all(pending);
    if (aborted) return false;

    // 2. Time-sliced texture pre-uploads (`initTexture`) so mid-game arena switches upload 0 textures
    if (typeof r.initTexture === 'function' && targets.textures.length > 0) {
      let tIdx = 0;
      while (tIdx < targets.textures.length) {
        if (aborted) return false;
        const sliceStart = performance.now();
        let batch = 0;
        while (tIdx < targets.textures.length && batch < 4) {
          r.initTexture(targets.textures[tIdx++]);
          batch++;
          doneSteps++;
          if (performance.now() - sliceStart >= budgetMs) break;
        }
        report();
        if (tIdx < targets.textures.length && performance.now() - sliceStart >= budgetMs) {
          await yieldFrameSafe();
        }
      }
    } else {
      doneSteps += targets.textures.length;
    }

    // 3. Precompile post-processing fullscreen quad passes (`compose`, `bright`, `blur`, `final`)
    const origFsMat = pixel.fsQuad.material;
    try {
      for (let i = 0; i < postMats.length; i++) {
        if (aborted) return false;
        const sliceStart = performance.now();
        pixel.fsQuad.material = postMats[i];
        if (hasAsync) await r.compileAsync(pixel.fsQuad, pixel.fsCam, pixel.fsScene);
        else r.compile(pixel.fsQuad, pixel.fsCam, pixel.fsScene);
        doneSteps++;
        if (aborted) return false;
        report();
        if (i + 1 < postMats.length && performance.now() - sliceStart >= budgetMs) {
          await yieldFrameSafe();
        }
      }
    } finally {
      pixel.fsQuad.material = origFsMat;
    }

    if (aborted) return false;
    await yieldFrameSafe();
    if (aborted) return false;

    // 4. First draw of each scene shader, one per turn, waiting for the graphics process each time
    if (pixel.rtColor && typeof r.getContext === 'function') {
      for (let i = 0; i < targets.reps.length; i++) {
        drawAlone(pixel, scene, targets.reps[i], i === 0);
        await graphicsCaughtUp(r);
        if (aborted) return false;
        doneSteps++;
        report();
      }
    }

    // 5. Final full render (all scene & post shaders already drawn -> warms shadow depth pass & VBOs)
    pixel.camera.layers.set(0);
    pixel.renderer.shadowMap.needsUpdate = true;
    pixel.render(scene, 1 / 60);
    await graphicsCaughtUp(r);
    if (aborted) return false;

    pixel._activeWarmAbort = null;
    restore();
    pixel.lastWarmStats = {
      totalMeshes: targets.totalMeshes,
      compileTargets: targets.reps.length,
      uniquePermutations: targets.uniquePermutations,
      texturesUploaded: targets.textures.length,
      mode: 'async',
      ms: +(performance.now() - t0).toFixed(1),
    };
    if (onProgress) onProgress(1);
    return true;
  } catch (err) {
    if (pixel._activeWarmAbort) {
      pixel._activeWarmAbort = null;
      restore();
    }
    throw err;
  }
}
