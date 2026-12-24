// @ts-check
/**
 * Targeted Unit & Regression Tests for Lossless Performance Optimizations (`tests/perf-opt.test.mjs`).
 * Covers: indexed Builder/Sculpt geometry, cached unit icosahedra, fast numeric normal welding,
 * DataTexture pattern atlas, shader permutation deduplication + async warm-up abort/restore,
 * tiered building collapse skipping, dynamic instanced pool culling, and shared shadow resources.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Builder, WORLD_TOON, withBuilderLod } from '../src/gfx/build.js';
import {
  disposeUnitIcoCache,
  ensureIndexedGeometry,
  freezeStaticHierarchy,
  getCachedUnitIcosahedron,
  weldSmoothNormalsFast,
} from '../src/gfx/geo-index.js';
import { pushLoftedOrganism, pushSweptTube } from '../src/gfx/sculpt.js';
import { getPatternAtlas } from '../src/gfx/atlas-patterns.js';
import {
  collectUniqueShaderTargets,
  getShaderPermutationKey,
  runWarmUpAsync,
  runWarmUpSync,
} from '../src/core/shader-warmup.js';
import { CityArena } from '../src/world/city.js';
import {
  CityDebrisManager,
  breakCompartmentStory,
  resetBuildingCompartments,
  stepBuildingCollapse,
} from '../src/world/city-debris.js';
import { updateCollapseGeometryTiered } from '../src/world/collapse-tiers.js';
import { FxManager } from '../src/gfx/fx.js';
import { buildBobaBasiliskRig } from '../src/titans/basilisk-model.js';
import { buildMelonMintMantisRig } from '../src/titans/mantis-model.js';
import { buildSandwichTortoiseRig } from '../src/titans/tortoise-model.js';
import { buildYogurtYetiRig } from '../src/titans/yeti-model.js';
import { buildButterbackMinionRig, buildParfaitYetiMinionRig } from '../src/titans/minion-models-a.js';
import { buildSproutMantisMinionRig, buildTapiocaBasiliskMinionRig } from '../src/titans/minion-models-b.js';

// 1. Cached Welded Unit Icosahedron & Indexed Builder/Sculpt Geometry
{
  const i0 = getCachedUnitIcosahedron(0);
  const i1 = getCachedUnitIcosahedron(1);
  const i2 = getCachedUnitIcosahedron(2);
  assert.ok(i0.index && i1.index && i2.index, 'Unit icosahedra must be indexed');
  assert.equal(i0.attributes.position.count, 12, 'detail=0 welded vert count');
  assert.equal(i0.index.count / 3, 20, 'detail=0 tri count');
  assert.equal(i1.attributes.position.count, 42, 'detail=1 welded vert count');
  assert.equal(i1.index.count / 3, 80, 'detail=1 tri count');
  assert.equal(i2.attributes.position.count, 92, 'detail=2 welded vert count');
  assert.equal(i2.index.count / 3, 180, 'detail=2 tri count');

  for (const g of [i0, i1, i2]) {
    const nor = g.attributes.normal;
    for (let k = 0; k < nor.count; k++) {
      const len = Math.hypot(nor.getX(k), nor.getY(k), nor.getZ(k));
      assert.ok(Number.isFinite(len) && Math.abs(len - 1) < 1e-4, 'Unit ico normal must be unit length');
    }
    g.dispose();
  }

  // Default Builder produces indexed merged geometry (vert/tri << 3.0)
  const b = new Builder({ scaleMid: 0x6b9440, goldFin: 0xd98e3e });
  b.box('scaleMid', 2, 2, 2, 0, 1, 0);
  b.ball('scaleMid', 0.8, 1, 0, 2, 0);
  b.cyl('goldFin', 0.5, 0.5, 1.5, 10, 1, 1, 0);
  b.torus('goldFin', 0.8, 0.15, 0, 1, 1);
  pushSweptTube(b, [[0, 0, 0], [0, 1, 0.5], [0, 2, 0]], () => 0.4, { color: 0x6b9440, tubularSegs: 6, radialSegs: 8 });
  pushLoftedOrganism(b, 6, 8, (u, _a, ca, sa) => ({ x: ca * 0.6, y: u * 2, z: sa * 0.6, color: 0x6b9440 }));
  const grp = b.build(WORLD_TOON, { staticFreeze: true });
  const solid = /** @type {THREE.Mesh} */ (grp.userData.solid);
  assert.ok(solid.geometry.index !== null, 'Default Builder mesh must be indexed');
  const tris = solid.geometry.index.count / 3;
  const verts = solid.geometry.attributes.position.count;
  assert.ok(verts / tris < 1.6, `Expected indexed vert/tri < 1.6, got ${(verts / tris).toFixed(2)}`);
  assert.equal(solid.matrixAutoUpdate, false, 'staticFreeze must disable matrixAutoUpdate');
  solid.geometry.dispose();

  // Destructible keepNonIndexed Builder produces unshared triangles
  const nb = new Builder({ concrete: 0x999999 });
  nb.keepNonIndexed = true;
  nb.box('concrete', 4, 6, 4, 0, 3, 0);
  const nGrp = nb.build(WORLD_TOON);
  const nSolid = /** @type {THREE.Mesh} */ (nGrp.userData.solid);
  assert.equal(nSolid.geometry.index, null, 'keepNonIndexed Builder must produce non-indexed geometry');
  assert.equal(nSolid.geometry.attributes.position.count, 36, 'Box has 12 tris * 3 unshared verts');
  nSolid.geometry.dispose();

  // Fast normal welding: welds seam & never creates NaN/near-zero normals even on canceling faces
  const wg = new THREE.BufferGeometry();
  wg.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0], 3)
  );
  wg.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute([0, 1, 0, 1, 0, 0, 0, 1, 0, 0, -1, 0], 3)
  );
  weldSmoothNormalsFast(wg);
  const wn = wg.attributes.normal;
  assert.ok(Math.abs(wn.getX(0) - Math.SQRT1_2) < 1e-4 && Math.abs(wn.getY(0) - Math.SQRT1_2) < 1e-4, 'Seam normals welded');
  assert.ok(Math.abs(wn.getX(1) - Math.SQRT1_2) < 1e-4, 'Coincident pair shares welded normal');
  // Canceling pair at (1,0,0) must preserve valid unit normals (0 near-zero / NaN)
  assert.ok(Math.abs(Math.hypot(wn.getX(2), wn.getY(2), wn.getZ(2)) - 1) < 1e-4, 'Canceling normal stays unit length');
  assert.ok(Math.abs(Math.hypot(wn.getX(3), wn.getY(3), wn.getZ(3)) - 1) < 1e-4, 'Opposing normal stays unit length');
  wg.dispose();

  const seq = ensureIndexedGeometry(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)));
  assert.ok(seq.index && seq.index.count === 3, 'ensureIndexedGeometry creates sequential index');
  seq.dispose();
  disposeUnitIcoCache();
}

// 2. Direct Uint8Array DataTexture Pattern Atlas
{
  const pat = getPatternAtlas();
  assert.equal(pat.image.width, 2048);
  assert.equal(pat.image.height, 128);
  assert.equal(pat.generateMipmaps, false);
  assert.equal(pat.flipY, false);
  assert.equal(pat.minFilter, THREE.NearestFilter);
  const bytes = /** @type {Uint8Array} */ (pat.image.data);
  let nonNeutral = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    if (bytes[i] !== 128) nonNeutral++;
  }
  assert.ok(nonNeutral > 10000, 'DataTexture pattern atlas must contain real procedural relief pixels');
}

// 3. Shader Permutation Deduplication & Time-Sliced Async Warm-Up (including abort/flush)
{
  const scene = new THREE.Scene();
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 30; i++) {
    const m = new THREE.Mesh(boxG, WORLD_TOON);
    m.receiveShadow = true;
    scene.add(m);
  }
  const shVert = 'void main(){ gl_Position = vec4(position,1.0); }';
  const shFrag = 'void main(){ gl_FragColor = vec4(1.0); }';
  for (let i = 0; i < 4; i++) {
    const sm = new THREE.ShaderMaterial({ vertexShader: shVert, fragmentShader: shFrag });
    scene.add(new THREE.Mesh(boxG, sm));
  }
  const inst = new THREE.InstancedMesh(boxG, WORLD_TOON, 4);
  inst.receiveShadow = true;
  inst.setColorAt(0, new THREE.Color(0xffffff));
  scene.add(inst);
  const basicMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
  scene.add(new THREE.Mesh(boxG, basicMat));

  const res = collectUniqueShaderTargets(scene);
  assert.equal(res.totalMeshes, 36);
  assert.equal(res.reps.length, 4, `36 meshes should deduplicate to 4 shader reps, got ${res.reps.length}`);
  assert.notEqual(
    getShaderPermutationKey(inst, WORLD_TOON),
    getShaderPermutationKey(scene.children[0], WORLD_TOON),
    'Instanced vs non-instanced WORLD_TOON must remain distinct keys'
  );

  // Mock PixelRenderer to verify runWarmUpAsync & safe mid-flight sync abort
  let compiledReps = 0;
  let uploadedTex = 0;
  let rendered = 0;
  let hiddenShown = 0;
  let hiddenRestored = 0;
  const dummyMat = new THREE.MeshBasicMaterial();
  const mockPixel = {
    camera: new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 100),
    fsCam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    fsScene: new THREE.Scene(),
    fsQuad: new THREE.Mesh(boxG, dummyMat),
    composeMat: dummyMat,
    brightMat: dummyMat,
    blurMat: dummyMat,
    finalMat: dummyMat,
    clashLight: { intensity: 0 },
    beamLight: { intensity: 0 },
    _activeWarmAbort: null,
    lastWarmStats: null,
    renderer: {
      shadowMap: { needsUpdate: false },
      compile() { compiledReps++; },
      async compileAsync() {
        compiledReps++;
        await new Promise((r) => setTimeout(r, 2));
      },
      initTexture() { uploadedTex++; },
    },
    render() { rendered++; },
  };

  let lastProg = 0;
  const ok = await runWarmUpAsync(
    mockPixel,
    scene,
    () => { hiddenShown++; },
    () => { hiddenRestored++; },
    { onProgress: (r) => { lastProg = r; } }
  );
  assert.equal(ok, true, 'Async warm-up must resolve true');
  assert.equal(lastProg, 1, 'Progress must reach 1');
  assert.equal(compiledReps, 4 + 4, 'Must compile 4 scene reps + 4 post mats');
  assert.ok(uploadedTex >= 1, 'Must pre-upload pattern atlas texture');
  assert.equal(rendered, 1, 'Must run 1 final warm render');
  assert.equal(hiddenShown, 1);
  assert.equal(hiddenRestored, 1);
  assert.equal(mockPixel.clashLight.intensity, 0, 'Warm lights restored to 0');

  // Test mid-flight interruption by runWarmUpSync: async exits false, culling/visibility restored cleanly
  scene.children[0].frustumCulled = true;
  const pAsync = runWarmUpAsync(mockPixel, scene, () => {}, () => {});
  runWarmUpSync(mockPixel, scene, () => {}, () => {});
  const asyncResult = await pAsync;
  assert.equal(asyncResult, false, 'Interrupted async warm-up must abort cleanly');
  assert.equal(scene.children[0].frustumCulled, true, 'Original frustumCulled must be preserved across abort + sync flush');
  boxG.dispose();
  dummyMat.dispose();
  basicMat.dispose();
}

// 3b. Each surface shader carries only the half its material can reach (the full one froze Windows for seconds)
{
  /** @param {THREE.Material} mat */
  const surface = (mat) => {
    const sh = { uniforms: {}, vertexShader: '', fragmentShader: '#include <common>\n#include <color_fragment>\n#include <opaque_fragment>\n#include <dithering_fragment>' };
    mat.onBeforeCompile(/** @type {any} */ (sh), /** @type {any} */ (null));
    return sh.fragmentShader;
  };
  const rigs = [
    buildSandwichTortoiseRig(),
    buildYogurtYetiRig(),
    buildBobaBasiliskRig(),
    buildMelonMintMantisRig(),
    buildButterbackMinionRig(),
    buildParfaitYetiMinionRig(),
    buildTapiocaBasiliskMinionRig(),
    buildSproutMantisMinionRig(),
  ];
  const world = surface(WORLD_TOON);
  assert.ok(world.includes('float caust') && !world.includes('float scarMask') && !world.includes('hitFlash *'), 'World keeps water, drops wounds');
  for (const rig of /** @type {any[]} */ (rigs)) {
    const skin = rig.mat || rig.material;
    const hide = surface(skin);
    assert.ok(hide.includes('float scarMask') && !hide.includes('float caust') && !hide.includes('vec3 cHot'), 'Hides keep wounds, drop water and magma');
    assert.ok(!/uChar (<|>=) 0\.75/.test(hide + world), 'No version still asks which side it is on');
    assert.ok(skin.userData.charFlag.value < 0.75, 'Characters stay on the character side');
    rig.root.traverse((/** @type {any} */ o) => {
      const fx = o.material === skin && o.geometry?.attributes?.aFx;
      if (!fx) return;
      for (let i = 0; i < fx.count; i++) assert.ok(fx.getZ(i) < 10 * 32 - 0.5, `${o.name || 'part'}: no hide may use a water or magma surface`);
    });
  }
  const U = WORLD_TOON.userData;
  for (const k of ['wound', 'boil', 'rim', 'hitFlash']) assert.equal(U[k].value, 0, `World ${k} has no shader code to show it`);
}

// 4. CityArena Dead-Material Removal, Static Freezing, Tiered Collapse & Dynamic Debris/FX Pools
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const city = new CityArena(scene, fx);

  // Dead occlusion materials eliminated
  assert.equal(city._occludeMatPool.length, 0, 'No eager _occludeMatPool allocations');
  assert.equal(city._setpieceOccMat, null, 'No eager _setpieceOccMat allocation');

  // Building solid meshes are frozen
  const bld = city.buildings[0];
  const solid = /** @type {THREE.Mesh} */ (bld.mesh.userData.solid);
  assert.equal(bld.mesh.matrixAutoUpdate, false);
  assert.equal(solid.matrixAutoUpdate, false, 'Building solid child mesh must have matrixAutoUpdate=false');

  // All WORLD_TOON meshes in CityArena unify on receiveShadow = true & instanced meshes unify on instanceColor
  let wrongWorldRecv = 0;
  let missingInstColor = 0;
  city.root.traverse((o) => {
    const m = /** @type {THREE.Mesh} */ (o);
    if (m.isMesh && m.material === WORLD_TOON && !m.receiveShadow) wrongWorldRecv++;
    if (/** @type {any} */ (m).isInstancedMesh && m.material === WORLD_TOON && !/** @type {any} */ (m).instanceColor) {
      missingInstColor++;
    }
  });
  assert.equal(wrongWorldRecv, 0, 'Every WORLD_TOON mesh in CityArena must have receiveShadow=true');
  assert.equal(missingInstColor, 0, 'Every instanced WORLD_TOON mesh must set instanceColor for single-program reuse');

  // Transparent DoubleSide depthWrite=false FX & weather materials use forceSinglePass=true (no duplicate 2-pass shaders)
  for (const m of [fx.scarMat, fx.ringMat, fx.weather.mat, fx.halos[0].mesh.material, fx.slashes[0].mesh.material]) {
    assert.equal(m.forceSinglePass, true, 'Transparent DoubleSide depthWrite=false FX material must set forceSinglePass=true');
  }

  // Idle instanced pools draw 0 instances
  assert.equal(city.debris.slabInst.count, 0);
  assert.equal(city.debris.slabInst.visible, false);
  assert.equal(city.debris.girderInst.count, 0);
  assert.equal(city.debris.girderInst.visible, false);
  assert.equal(fx.instMesh.count, 0);
  assert.equal(fx.instMesh.visible, false);
  assert.equal(fx.spikeInst.count, 0);
  assert.equal(fx.spikeInst.visible, false);
  assert.equal(fx.scarInst.count, 0);
  assert.equal(fx.scarInst.visible, false);
  assert.equal(fx.ringInst.count, 0);
  assert.equal(fx.ringInst.visible, false);

  // Warm visibility temporarily shows 1 instance then restores 0/false cleanly
  city.setWarmVisibility(true);
  fx.setWarmVisibility(true);
  assert.ok(city.debris.slabInst.visible && city.debris.slabInst.count >= 1);
  assert.ok(fx.instMesh.visible && fx.spikeInst.visible && fx.scarInst.visible && fx.ringInst.visible);
  city.setWarmVisibility(false);
  fx.setWarmVisibility(false);
  assert.equal(city.debris.slabInst.visible, false);
  assert.equal(fx.instMesh.visible, false);
  assert.equal(fx.scarInst.visible, false);

  // Spawning debris & FX grows dynamic `.count` and hides again after expiry/reset
  city.debris.spawnArchitecturalDebris(bld.kind, 0, 5, 0, 2, 2, 1, 0, 4, 2);
  assert.ok(city.debris.slabInst.visible && city.debris.slabInst.count >= 4);
  assert.ok(city.debris.girderInst.visible && city.debris.girderInst.count >= 2);
  city.debris.reset();
  assert.equal(city.debris.slabInst.count, 0);
  assert.equal(city.debris.slabInst.visible, false);

  fx.burst(0, 2, 0, { count: 5, life: 0.1 });
  fx.spawnIceSpike(0, 0, 1);
  fx.spawnScar(0, 0, 0, 3, 'crater');
  fx.ring(0, 0, 1, 5, 0xffffff, 0.1);
  assert.ok(fx.instMesh.visible && fx.instMesh.count > 0);
  assert.ok(fx.spikeInst.visible && fx.spikeInst.count > 0);
  assert.ok(fx.scarInst.visible && fx.scarInst.count > 0);
  assert.ok(fx.ringInst.visible && fx.ringInst.count > 0);
  for (let i = 0; i < 30; i++) fx.update(0.1);
  assert.equal(fx.instMesh.visible, false, 'Expired particles must hide instMesh');
  assert.equal(fx.spikeInst.visible, false, 'Expired spikes must hide spikeInst');
  assert.equal(fx.ringInst.visible, false, 'Expired rings must hide ringInst');
  fx.clearArenaScars();
  assert.equal(fx.scarInst.visible, false);

  // Tiered building collapse skips untouched bays and settled rubble
  const cell0 = /** @type {KB.BuildingCompartment[]} */ (bld.cells)[0];
  breakCompartmentStory(bld, cell0, 3, 1, 0, city.debris, fx, 0);
  const f = /** @type {any} */ (bld._fracture);
  const posAttr = /** @type {THREE.BufferAttribute} */ (solid.geometry.attributes.position);
  const colAttr = /** @type {THREE.BufferAttribute} */ (solid.geometry.attributes.color);
  const fxAttr = /** @type {THREE.BufferAttribute | undefined} */ (solid.geometry.attributes.aFx);
  const pArr = /** @type {Float32Array} */ (posAttr.array);
  const cArr = /** @type {Float32Array} */ (colAttr.array);
  const fxArr = /** @type {Float32Array | null} */ (fxAttr ? fxAttr.array : null);

  const totalTris = f.triCell.length;
  assert.equal(f.tiers.contiguous, true, 'Building collapse tiers must be counting-sorted into contiguous slices');
  assert.ok(f.tiers.triCenter && f.tiers.triCenter.length === totalTris * 3, 'Precomputed triCenter must exist');
  for (let t = 1; t < totalTris; t++) {
    const prevTid = f.triCell[t - 1] * 4 + f.triStory[t - 1];
    const curTid = f.triCell[t] * 4 + f.triStory[t];
    assert.ok(curTid >= prevTid, 'Packed building triangles must be monotonically ordered by tier id');
  }
  const firstStep = updateCollapseGeometryTiered(bld, f, pArr, cArr, fxArr);
  assert.ok(firstStep.posDirty && firstStep.updatedTris > 0, 'Damaged tier must update vertices');
  assert.ok(firstStep.updatedTris < totalTris, `Untouched bays must be skipped (${firstStep.updatedTris} < ${totalTris})`);
  assert.ok(
    firstStep.posMaxTri - firstStep.posMinTri < totalTris,
    'Contiguous dirty upload range must be strictly smaller than the full building VBO'
  );
  // Stepping slightly within the same 1/16 color shade bucket must update positions without rewriting color VBO
  cell0.tiers[3].p += 0.01;
  const microStep = updateCollapseGeometryTiered(bld, f, pArr, cArr, fxArr);
  assert.equal(microStep.posDirty, true, 'Position updates smoothly on every collapse tick');
  assert.equal(microStep.colDirty, false, 'Unchanged 1/16 color shade bucket skips redundant color VBO upload');

  // Step until fully settled (`p === 1`), then verify subsequent call does 0 vertex writes
  for (let i = 0; i < 80; i++) stepBuildingCollapse(bld, 0.1, city.debris, fx);
  assert.equal(cell0.tiers[3].p, 1, 'Broken story must settle at p=1');
  const settledCheck = updateCollapseGeometryTiered(bld, f, pArr, cArr, fxArr);
  assert.equal(settledCheck.updatedTris, 0, 'Settled building must touch 0 triangles');
  assert.equal(settledCheck.posDirty, false, 'Settled building must not re-upload pos VBO');

  resetBuildingCompartments(bld);
  assert.equal(pArr[0], f.origPos[0], 'Reset restores original vertex positions');
}

// 5. Basilisk Cup ReceiveShadow Parity & Shared Minion Shadow Resources
{
  const basilisk = buildBobaBasiliskRig();
  let cupRecv = 0;
  basilisk.root.traverse((o) => {
    const m = /** @type {THREE.Mesh} */ (o);
    if (m.isMesh && m.receiveShadow) cupRecv++;
  });
  assert.equal(cupRecv, 0, 'All character rig meshes (including dorsal boba cup & straw) must use receiveShadow=false');

  const m1 = buildButterbackMinionRig();
  const m2 = buildParfaitYetiMinionRig();
  const m3 = buildTapiocaBasiliskMinionRig();
  const m4 = buildSproutMantisMinionRig();
  assert.equal(m1.shadowMesh.geometry, m2.shadowMesh.geometry, 'Minions share contact shadow geometry');
  assert.equal(m2.shadowMesh.geometry, m3.shadowMesh.geometry);
  assert.equal(m3.shadowMesh.geometry, m4.shadowMesh.geometry);
  assert.equal(m1.shadowMesh.material, m4.shadowMesh.material, 'Minions share contact shadow material');
  assert.notEqual(m1.shadowMesh.userData.baseRz, m2.shadowMesh.userData.baseRz, 'Per-minion shadow aspect preserved');

  const g = new THREE.Group();
  const child = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), WORLD_TOON);
  g.add(child);
  freezeStaticHierarchy(g);
  assert.equal(g.matrixAutoUpdate, false);
  assert.equal(child.matrixAutoUpdate, false);
  child.geometry.dispose();

  // 6. Scoped Reversible Builder LOD (`withBuilderLod`) & Exception Safety
  const buildSample = () => {
    const b = new Builder({ scaleMid: 0x6b9440 });
    b.rbox('scaleMid', 3, 3, 3, 0, 1.5, 0);
    b.cyl('scaleMid', 1, 1, 2, 16, 0, 1, 0);
    pushLoftedOrganism(b, 14, 18, (u, _a, ca, sa) => ({ x: ca * 1.2, y: u * 4, z: sa * 1.2, color: 0x6b9440 }));
    const grp = b.build(WORLD_TOON);
    const geo = /** @type {THREE.Mesh} */ (grp.userData.solid).geometry;
    return geo;
  };
  const hiGeo = buildSample();
  const loGeo = withBuilderLod(0.62, buildSample);
  assert.ok(loGeo.index && hiGeo.index);
  assert.ok(loGeo.index.count < hiGeo.index.count * 0.72, 'withBuilderLod(0.62) must significantly trim segment count');
  const loNor = loGeo.attributes.normal;
  for (let i = 0; i < loNor.count; i++) {
    const len = Math.hypot(loNor.getX(i), loNor.getY(i), loNor.getZ(i));
    assert.ok(Number.isFinite(len) && Math.abs(len - 1) < 1e-3, 'LOD normals must stay valid unit vectors');
  }
  hiGeo.dispose();
  loGeo.dispose();
  let threw = false;
  try {
    withBuilderLod(0.55, () => { throw new Error('restore-check'); });
  } catch { threw = true; }
  assert.equal(threw, true);
  assert.equal(new Builder().lodScale, 1, 'withBuilderLod must restore lodScale=1 even on throw');
}

console.log('PASS: All performance optimization unit & regression checks verified!');
