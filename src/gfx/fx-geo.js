// @ts-check
/**
 * Procedural 1-Draw-Call VFX & Telegraph BufferGeometries (`src/gfx/fx-geo.js`).
 */
import * as THREE from 'three';

const _c = new THREE.Color();

/**
 * Build a dual-layer 3D crescent weapon/tail smear geometry (outer wide wake + bright inner HDR razor blade)
 * merged into a single draw call!
 */
export function buildDualSlashArcGeo() {
  const segs = 24;
  const vertsPerLayer = (segs + 1) * 2;
  const pos = new Float32Array(vertsPerLayer * 2 * 3);
  const col = new Float32Array(vertsPerLayer * 2 * 3);
  const idx = [];

  for (let layer = 0; layer < 2; layer++) {
    const isCore = layer === 1;
    const baseV = layer * vertsPerLayer;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const ang = -1.42 + u * 2.84;
      const env = Math.sin(Math.pow(u, 0.68) * Math.PI);
      const width = env * (isCore ? 0.26 : 0.64);
      const rOuter = (isCore ? 1.04 : 1.0) + width * 0.32;
      const rInner = Math.max(0.18, rOuter - width);
      const lift = (u - 0.5) * 0.22 + (isCore ? 0.08 : 0.0);

      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const v0 = baseV + i * 2;
      const v1 = v0 + 1;

      pos[v0 * 3] = sa * rInner;
      pos[v0 * 3 + 1] = lift;
      pos[v0 * 3 + 2] = ca * rInner;

      pos[v1 * 3] = sa * rOuter;
      pos[v1 * 3 + 1] = lift + (isCore ? 0.09 : 0.05);
      pos[v1 * 3 + 2] = ca * rOuter;

      const bright = (0.35 + 0.65 * u) * (isCore ? 1.55 : 0.82);
      const innerB = bright * (isCore ? 0.95 : 0.55);
      col[v0 * 3] = innerB;
      col[v0 * 3 + 1] = innerB;
      col[v0 * 3 + 2] = innerB;
      col[v1 * 3] = bright;
      col[v1 * 3 + 1] = bright;
      col[v1 * 3 + 2] = bright;
    }

    for (let i = 0; i < segs; i++) {
      const a = baseV + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, c, b, b, c, d);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Build a 1-draw-call counter-wound triple-helix plasma vortex (`3` crisp ribbons)
 * + `4` well-spaced supersonic Mach shock-collars along a Breath Beam!
 */
export function buildDoubleHelixGeo() {
  const segs = 38;
  const strands = 3;
  const vertsPerStrand = (segs + 1) * 2;
  const ringCount = 4;
  const ringSegs = 16;
  const vertsPerRing = (ringSegs + 1) * 2;
  const totalVerts = strands * vertsPerStrand + ringCount * vertsPerRing;

  const pos = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const idx = [];

  for (let strand = 0; strand < strands; strand++) {
    const sign = strand === 2 ? -1 : 1;
    const turns = strand === 2 ? 5.2 : 3.8;
    const phase = strand === 2 ? Math.PI * 0.5 : strand * Math.PI;
    const rMul = strand === 0 ? 1.0 : strand === 1 ? 0.92 : 0.64;
    const baseV = strand * vertsPerStrand;

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = sign * u * Math.PI * 2 * turns + phase;
      const flare = 0.68 + 1.38 * Math.pow(u, 0.48);
      const r = flare * rMul;
      const cx = Math.cos(a) * r;
      const cy = Math.sin(a) * r;
      const ribbonW = 0.068 + 0.075 * Math.sin(u * Math.PI);
      const v0 = baseV + i * 2;
      const v1 = v0 + 1;

      pos[v0 * 3] = cx * (1 - ribbonW);
      pos[v0 * 3 + 1] = cy * (1 - ribbonW);
      pos[v0 * 3 + 2] = Math.max(0, u - 0.015);

      pos[v1 * 3] = cx * (1 + ribbonW);
      pos[v1 * 3 + 1] = cy * (1 + ribbonW);
      pos[v1 * 3 + 2] = Math.min(1, u + 0.015);

      const hdr = (strand === 2 ? 1.24 : 1.02) * (0.72 + 0.42 * Math.sin(u * Math.PI));
      col[v0 * 3] = hdr * 0.78;
      col[v0 * 3 + 1] = hdr * 0.78;
      col[v0 * 3 + 2] = hdr * 0.78;
      col[v1 * 3] = hdr;
      col[v1 * 3 + 1] = hdr;
      col[v1 * 3 + 2] = hdr;
    }
    for (let i = 0; i < segs; i++) {
      const a = baseV + i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  // 4 Crisp Supersonic Mach-Cone Shock-Collars spaced cleanly along the beam!
  const ringStartV = strands * vertsPerStrand;
  const ringUs = [0.14, 0.38, 0.64, 0.88];
  for (let rIdx = 0; rIdx < ringCount; rIdx++) {
    const u = ringUs[rIdx];
    const baseR = 0.86 + 1.52 * Math.pow(u, 0.48);
    const rInner = baseR * 0.86;
    const rOuter = baseR * 1.16;
    const baseV = ringStartV + rIdx * vertsPerRing;
    const hdr = 1.18 - rIdx * 0.06;

    for (let s = 0; s <= ringSegs; s++) {
      const ang = (s / ringSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const v0 = baseV + s * 2;
      const v1 = v0 + 1;

      pos[v0 * 3] = ca * rInner;
      pos[v0 * 3 + 1] = sa * rInner;
      pos[v0 * 3 + 2] = Math.max(0, u - 0.008);

      pos[v1 * 3] = ca * rOuter;
      pos[v1 * 3 + 1] = sa * rOuter;
      pos[v1 * 3 + 2] = Math.max(0, u - 0.026);

      col[v0 * 3] = hdr;
      col[v0 * 3 + 1] = hdr;
      col[v0 * 3 + 2] = hdr;
      col[v1 * 3] = hdr * 0.48;
      col[v1 * 3 + 1] = hdr * 0.48;
      col[v1 * 3 + 2] = hdr * 0.48;
    }
    for (let s = 0; s < ringSegs; s++) {
      const a = baseV + s * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Build the 1-draw-call Diegetic Clinch Ground Tension Ring + Forward Push-Vector Chevron!
 * @param {THREE.Scene} scene
 */
export function createClinchGaugeMesh(scene) {
  const pos = [];
  const idx = [];
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(sa * 7.2, 0, ca * 7.2, sa * 7.95, 0, ca * 7.95);
  }
  for (let i = 0; i < segs; i++) {
    const b = i * 2;
    idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  const cv = pos.length / 3;
  pos.push(-2.5, 0, 8.3, -2.1, 0, 7.6, 0.0, 0, 10.6, 0.0, 0, 9.4, 2.5, 0, 8.3, 2.1, 0, 7.6);
  idx.push(cv, cv + 2, cv + 1, cv + 1, cv + 2, cv + 3, cv + 2, cv + 4, cv + 3, cv + 3, cv + 4, cv + 5);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffd86b,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.085;
  mesh.visible = false;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

/**
 * Create a 1-draw-call progressive filling directional ground telegraph entry.
 * @param {THREE.Scene} scene
 * @param {number} slotIdx
 */
export function createTelegraphEntry(scene, slotIdx) {
  const segs = 22;
  const vertsPerLayer = (segs + 1) * 2;
  const pos = new Float32Array(vertsPerLayer * 2 * 3);
  const col = new Float32Array(vertsPerLayer * 2 * 3);
  const idx = [];
  for (let layer = 0; layer < 2; layer++) {
    const base = layer * vertsPerLayer;
    for (let s = 0; s < segs; s++) {
      const a = base + s * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const colAttr = new THREE.BufferAttribute(col, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.position.y = 0.09 + slotIdx * 0.01;
  scene.add(mesh);
  return { mesh, posAttr, colAttr };
}

/**
 * Update the progressive 0->100% filling directional danger zone vertices & vertex colors in place!
 * @param {{mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, posAttr: THREE.BufferAttribute, colAttr: THREE.BufferAttribute}} tg
 * @param {number} slot @param {number} x @param {number} z @param {number} yaw @param {number} radius
 * @param {'ring'|'target'|'line'|'cone'|'grab'} kind @param {number} progress @param {number} arc
 */
export function updateTelegraphBuffers(tg, slot, x, z, yaw, radius, kind, progress, arc) {
  tg.mesh.visible = true;
  tg.mesh.position.x = x;
  tg.mesh.position.z = z;
  tg.mesh.rotation.y = yaw;
  tg.mesh.scale.set(1, 1, 1);

  const segs = 22;
  const vertsPerLayer = (segs + 1) * 2;
  const pos = /** @type {Float32Array} */ (tg.posAttr.array);
  const col = /** @type {Float32Array} */ (tg.colAttr.array);
  const p = Math.max(0.06, Math.min(1, progress));
  const lockedStage2 = p >= 0.64;
  const readyFlash = lockedStage2 ? 0.68 + 0.32 * Math.sin(performance.now() * 0.055) : 0;

  // Color-coded Counterplay Grammar: Crimson = Unblockable Grab, Cyan = Breath/Beam, Amber = Parryable Strike!
  const baseHex = kind === 'grab' ? 0xff3424 : kind === 'line' ? 0x46eaff : 0xffaa22;
  _c.setHex(baseHex);
  const cr = _c.r + (1 - _c.r) * readyFlash * 0.86;
  const cg = _c.g + (1 - _c.g) * readyFlash * 0.86;
  const cb = _c.b + (1 - _c.b) * readyFlash * 0.86;

  // Exact 1:1 angular parity (`arc * 0.5`) with `_checkMeleeStrike`'s `getMoveHitEnvelope`!
  const halfArc = kind === 'ring' || kind === 'target' ? Math.PI : Math.max(0.2, Math.min(Math.PI * 0.98, arc * 0.5));
  const rOuter = Math.max(2.5, radius);
  const rimW = (kind === 'target' ? 0.9 : 0.74) * (lockedStage2 ? 1.45 : 1.0);

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const vFill0 = i * 2;
    const vFill1 = vFill0 + 1;
    const vRim0 = vertsPerLayer + i * 2;
    const vRim1 = vRim0 + 1;

    if (kind === 'line') {
      const halfW = 4.2;
      const zLen = rOuter;
      const zFill = zLen * p;
      const xOff = -halfW + u * halfW * 2;
      pos[vFill0 * 3] = xOff; pos[vFill0 * 3 + 1] = 0; pos[vFill0 * 3 + 2] = 1.5;
      pos[vFill1 * 3] = xOff; pos[vFill1 * 3 + 1] = 0; pos[vFill1 * 3 + 2] = Math.max(2.0, zFill);
      const railX = i <= segs * 0.5 ? -halfW : halfW;
      const railU = i <= segs * 0.5 ? i / (segs * 0.5) : (i - segs * 0.5) / (segs * 0.5);
      const railZ = 1.5 + railU * (zLen - 1.5);
      pos[vRim0 * 3] = railX - 0.35; pos[vRim0 * 3 + 1] = 0.01; pos[vRim0 * 3 + 2] = railZ;
      pos[vRim1 * 3] = railX + 0.35; pos[vRim1 * 3 + 1] = 0.01; pos[vRim1 * 3 + 2] = railZ;
    } else {
      const ang = -halfArc + u * halfArc * 2;
      const sa = Math.sin(ang);
      const ca = Math.cos(ang);
      const rStart = kind === 'ring' || kind === 'target' ? 0.8 : 2.6;
      const rWave = rStart + (rOuter - rStart) * p;
      const waveNotch = kind === 'grab' ? 0.9 + (1 - Math.abs(u - 0.5) * 2) * 0.1 : 1;
      pos[vFill0 * 3] = sa * rStart; pos[vFill0 * 3 + 1] = 0; pos[vFill0 * 3 + 2] = ca * rStart;
      pos[vFill1 * 3] = sa * rWave * waveNotch; pos[vFill1 * 3 + 1] = 0; pos[vFill1 * 3 + 2] = ca * rWave * waveNotch;

      // Outer threshold ring stays fixed at exact `rOuter` so stepping outside the border ALWAYS evades!
      pos[vRim0 * 3] = sa * (rOuter - rimW); pos[vRim0 * 3 + 1] = 0.01; pos[vRim0 * 3 + 2] = ca * (rOuter - rimW);
      pos[vRim1 * 3] = sa * rOuter; pos[vRim1 * 3 + 1] = 0.01; pos[vRim1 * 3 + 2] = ca * rOuter;
    }

    const innerI = 0.16 + p * 0.18;
    const waveI = 0.42 + p * 0.46 + readyFlash * 0.38;
    const rimI = 0.72 + p * 0.28 + readyFlash * 0.48;
    col[vFill0 * 3] = cr * innerI; col[vFill0 * 3 + 1] = cg * innerI; col[vFill0 * 3 + 2] = cb * innerI;
    col[vFill1 * 3] = cr * waveI; col[vFill1 * 3 + 1] = cg * waveI; col[vFill1 * 3 + 2] = cb * waveI;
    col[vRim0 * 3] = cr * rimI; col[vRim0 * 3 + 1] = cg * rimI; col[vRim0 * 3 + 2] = cb * rimI;
    col[vRim1 * 3] = cr * rimI; col[vRim1 * 3 + 1] = cg * rimI; col[vRim1 * 3 + 2] = cb * rimI;
  }

  tg.posAttr.needsUpdate = true;
  tg.colAttr.needsUpdate = true;
  tg.mesh.material.opacity = 0.54 + p * 0.34;
}

/**
 * Build a 1-draw-call dual-sheath concentric plasma cylinder (`cylOuter` + `cylAura` merged with vertex brightness)
 * oriented along `+Z` (`z = 0..1`) so `mesh.scale.z` equals `tubeLen`.
 */
function buildDualBeamSheathGeo() {
  const segs = 12;
  const layers = [
    { r0: 0.84, r1: 1.92, bright: 1.0 },
    { r0: 1.15, r1: 2.65, bright: 0.36 },
  ];
  const vertsPerLayer = (segs + 1) * 2;
  const pos = new Float32Array(vertsPerLayer * layers.length * 3);
  const col = new Float32Array(vertsPerLayer * layers.length * 3);
  const idx = [];

  for (let l = 0; l < layers.length; l++) {
    const { r0, r1, bright } = layers[l];
    const base = l * vertsPerLayer;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const v0 = base + i * 2;
      const v1 = v0 + 1;
      pos[v0 * 3] = ca * r0;
      pos[v0 * 3 + 1] = sa * r0;
      pos[v0 * 3 + 2] = 0;
      pos[v1 * 3] = ca * r1;
      pos[v1 * 3 + 1] = sa * r1;
      pos[v1 * 3 + 2] = 1;
      col[v0 * 3] = col[v0 * 3 + 1] = col[v0 * 3 + 2] = bright;
      col[v1 * 3] = col[v1 * 3 + 1] = col[v1 * 3 + 2] = bright * 0.92;
    }
    for (let i = 0; i < segs; i++) {
      const a = base + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/**
 * Merge a non-indexed or indexed sphere + shock-collar ring into a single vertex-colored `BufferGeometry`!
 * @param {number} sphereR @param {number} ringInner @param {number} ringOuter @param {number} ringZ
 * @param {number} sphereBright @param {number} ringBright
 */
function buildFlareWithCollarGeo(sphereR, ringInner, ringOuter, ringZ, sphereBright, ringBright) {
  const rawS = new THREE.IcosahedronGeometry(sphereR, 1);
  const sGeo = rawS.index ? rawS.toNonIndexed() : rawS;
  const rawR = new THREE.RingGeometry(ringInner, ringOuter, 20);
  const rGeo = rawR.index ? rawR.toNonIndexed() : rawR;
  if (ringZ !== 0) rGeo.translate(0, 0, ringZ);
  const sPos = sGeo.attributes.position.array;
  const rPos = rGeo.attributes.position.array;
  const total = sPos.length + rPos.length;
  const pos = new Float32Array(total);
  const col = new Float32Array(total);
  pos.set(sPos, 0);
  pos.set(rPos, sPos.length);
  col.fill(sphereBright, 0, sPos.length);
  col.fill(ringBright, sPos.length, total);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

let _sharedBeamGeos = null;
function getSharedBeamGeos() {
  if (!_sharedBeamGeos) {
    const cylCore = new THREE.CylinderGeometry(0.78, 0.36, 1, 10, 1, false);
    cylCore.translate(0, 0.5, 0);
    cylCore.rotateX(Math.PI / 2);
    _sharedBeamGeos = {
      dualSheath: buildDualBeamSheathGeo(),
      cylCore,
      muzzleCore: new THREE.IcosahedronGeometry(0.82, 1),
      muzzleRing: new THREE.RingGeometry(0.8, 1.0, 20),
      impactCore: new THREE.IcosahedronGeometry(1.04, 1),
      impactFlare: buildFlareWithCollarGeo(1.88, 1.88, 2.35, -0.15, 0.65, 1.05),
    };
  }
  return _sharedBeamGeos;
}

/**
 * Create a 6-draw-call counter-wound double-helix plasma beam assembly (supports primary & Hydra triple-head beams).
 * @param {THREE.Scene} scene
 * @param {THREE.BufferGeometry} helixGeo
 * @param {number} outerHex
 * @param {number} coreHex
 */
export function createBeamGroup(scene, helixGeo, outerHex, coreHex) {
  const geos = getSharedBeamGeos();
  const group = new THREE.Group();

  const mOuter = new THREE.MeshBasicMaterial({
    color: new THREE.Color(outerHex).multiplyScalar(0.96),
    vertexColors: true,
    transparent: true,
    opacity: 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mRing = new THREE.MeshBasicMaterial({
    color: new THREE.Color(outerHex).multiplyScalar(0.96),
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mCore = new THREE.MeshBasicMaterial({
    color: new THREE.Color(coreHex).multiplyScalar(1.36),
    toneMapped: false,
  });
  const mHelix = new THREE.MeshBasicMaterial({
    color: coreHex,
    vertexColors: true,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const outer = new THREE.Mesh(geos.dualSheath, mOuter);
  const core = new THREE.Mesh(geos.cylCore, mCore);
  const helix = new THREE.Mesh(helixGeo, mHelix);
  const muzzle = new THREE.Mesh(geos.muzzleCore, mCore);
  const muzzleRing = new THREE.Mesh(geos.muzzleRing, mRing);
  const impactCore = new THREE.Mesh(geos.impactCore, mCore);
  const impact = new THREE.Mesh(geos.impactFlare, mOuter);

  for (const m of [outer, core, helix, muzzle, muzzleRing, impactCore, impact]) {
    m.frustumCulled = false;
  }
  group.add(outer, core, helix, muzzle, muzzleRing, impactCore, impact);
  group.visible = false;
  scene.add(group);
  return {
    group,
    outer,
    core,
    helix,
    muzzle,
    muzzleRing,
    impactCore,
    impact,
    mOuter,
    mRing,
    mCore,
    mHelix,
    igniteT: -1,
  };
}

/**
 * Position, orient, pulse, and width-scale a plasma beam between `start` and `end`.
 * @param {ReturnType<typeof createBeamGroup>} b
 * @param {number} spinSeed
 * @param {boolean} active
 * @param {THREE.Vector3} [start]
 * @param {THREE.Vector3} [end]
 * @param {number} [pulseTime=0]
 * @param {number} [outerHex]
 * @param {number} [coreHex]
 * @param {number} [widthScale=1]
 */
export function updateBeamGroup(b, spinSeed, active, start, end, pulseTime = 0, outerHex, coreHex, widthScale = 1) {
  if (!b) return 0;
  if (!active || !start || !end) {
    b.group.visible = false;
    b.igniteT = -1;
    return 0;
  }
  if (!b.group.visible || b.igniteT < 0) {
    b.igniteT = pulseTime;
  }
  if (outerHex !== undefined) {
    b.mOuter.color.setHex(outerHex).multiplyScalar(0.96);
    b.mRing.color.setHex(outerHex).multiplyScalar(0.96);
  }
  if (coreHex !== undefined) {
    b.mCore.color.setHex(coreHex).multiplyScalar(1.36);
    if (outerHex !== undefined) {
      b.mHelix.color.setHex(outerHex).lerp(_c.setHex(coreHex), 0.58);
    } else {
      b.mHelix.color.setHex(coreHex);
    }
  }

  const dist = Math.max(0.5, start.distanceTo(end));
  const tubeLen = Math.max(0.35, dist - 0.28);
  const distScale = Math.min(1.08, Math.max(0.58, 0.54 + dist * 0.022)) * widthScale;
  const igniteAge = Math.max(0, pulseTime - b.igniteT);
  const igniteSurge = igniteAge < 0.18 ? 1 + (1 - igniteAge / 0.18) * 0.22 : 1.0;

  b.group.visible = true;
  b.group.position.copy(start);
  b.group.lookAt(end);

  const throb = (1 + Math.sin(pulseTime * 26 + spinSeed * 1.7) * 0.075) * distScale * igniteSurge;
  const auraThrob = (1 + Math.cos(pulseTime * 20 + spinSeed * 1.3) * 0.09) * distScale * igniteSurge;

  b.outer.scale.set(throb, throb, tubeLen);
  b.core.scale.set(throb * 0.92, throb * 0.92, tubeLen);
  b.helix.scale.set(throb * 1.02, throb * 1.02, tubeLen);
  b.helix.rotation.z = pulseTime * (spinSeed % 2 === 0 ? 11.5 : -11.5);

  b.muzzle.scale.setScalar(0.96 * throb);
  b.muzzle.rotation.z = -pulseTime * 9;
  b.muzzleRing.position.set(0, 0, 0.34);
  b.muzzleRing.scale.setScalar(1.65 * throb);
  b.muzzleRing.rotation.z = pulseTime * 11;

  const impZ = Math.max(0.32, dist - 0.45);
  b.impactCore.position.set(0, 0, impZ);
  b.impactCore.scale.setScalar(0.95 * throb);
  b.impact.position.set(0, 0, impZ);
  b.impact.scale.setScalar(0.98 * auraThrob);
  b.impact.rotation.z = -pulseTime * 12;
  return dist;
}
