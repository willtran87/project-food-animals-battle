// @ts-check
/**
 * Procedural 1-Draw-Call VFX & Telegraph BufferGeometries (`src/gfx/fx-geo.js`).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ensureIndexedGeometry, getCachedUnitIcosahedron } from './geo-index.js';

const _c = new THREE.Color();

/** Build a filled 3-ring vertex-colored star-crater geometry (charred center disc + glowing HDR inner crack ring + jagged outer spikes). */
export function buildJaggedScarGeo() {
  const scarPts = 16;
  const scarPos = [];
  const scarCol = [];
  const pushV = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ shade, y = 0) => {
    scarPos.push(x, y, z);
    scarCol.push(shade, shade, shade);
  };
  for (let k = 0; k < scarPts; k++) {
    const a0 = (k / scarPts) * Math.PI * 2;
    const a1 = ((k + 1) / scarPts) * Math.PI * 2;
    const rMid0 = k % 2 === 0 ? 0.34 : 0.44;
    const rMid1 = (k + 1) % 2 === 0 ? 0.34 : 0.44;
    const rOut0 = k % 2 === 0 ? 1.08 : 0.76;
    const rOut1 = (k + 1) % 2 === 0 ? 1.08 : 0.76;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    // Ring 1: filled charred core disc (0.22 center -> 1.42 HDR glowing fracture rim)
    pushV(0, 0, 0.22);
    pushV(c0 * rMid0, s0 * rMid0, 1.42);
    pushV(c1 * rMid1, s1 * rMid1, 1.42);
    // Ring 2: glowing fracture rim -> ragged outer scorch spikes (0.58)
    pushV(c0 * rMid0, s0 * rMid0, 1.38);
    pushV(c0 * rOut0, s0 * rOut0, 0.58);
    pushV(c1 * rOut1, s1 * rOut1, 0.58);
    pushV(c0 * rMid0, s0 * rMid0, 1.38);
    pushV(c1 * rOut1, s1 * rOut1, 0.58);
    pushV(c1 * rMid1, s1 * rMid1, 1.38);
    // 8 sharp radial HDR crack fissures radiating past the scorch edge (0 extra draw calls!)
    if (k % 2 === 0) {
      const px = -s0 * 0.068;
      const pz = c0 * 0.068;
      const tipR = k % 4 === 0 ? 1.28 : 1.12;
      const bend = (k % 4 === 0 ? 1 : -1) * 0.08;
      pushV(c0 * 0.16 - px, s0 * 0.16 - pz, 1.72, 0.014);
      pushV(c0 * 0.16 + px, s0 * 0.16 + pz, 1.72, 0.014);
      pushV(c0 * tipR - s0 * bend, s0 * tipR + c0 * bend, 1.22, 0.014);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(scarPos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(scarCol, 3));
  g.computeVertexNormals();
  return g;
}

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
  const ringCount = 5;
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

  // 5 Crisp Supersonic Mach-Cone Shock-Collars spaced cleanly along the beam!
  const ringStartV = strands * vertsPerStrand;
  const ringUs = [0.10, 0.30, 0.50, 0.72, 0.90];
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
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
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

/** Build the 3-layer additive Beam-Clash sphere group using indexed unit icosahedra. @param {THREE.Scene} scene */
export function createClashSphereMesh(scene) {
  const group = new THREE.Group();
  const cGeo = getCachedUnitIcosahedron(2);
  cGeo.scale(2.05, 2.05, 2.05);
  const sGeo = getCachedUnitIcosahedron(1);
  sGeo.scale(3.45, 3.45, 3.45);
  const core = new THREE.Mesh(cGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(1.45), toneMapped: false }));
  const shell = new THREE.Mesh(
    sGeo,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffd074).multiplyScalar(1.05),
      transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true, toneMapped: false,
    })
  );
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(4.0, 5.05, 28),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x9ef6ff).multiplyScalar(1.1),
      transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    })
  );
  ring.rotation.x = Math.PI * 0.36;
  core.frustumCulled = shell.frustumCulled = ring.frustumCulled = false;
  group.add(core, shell, ring);
  group.visible = false;
  scene.add(group);
  return group;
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
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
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
  // Preserve outer rim saturation during Stage-2 flash so Grabs/Beams/Strikes remain unmistakably distinct!
  const baseHex = kind === 'grab' ? 0xff3424 : kind === 'line' ? 0x46eaff : 0xffaa22;
  _c.setHex(baseHex);
  const cr = _c.r + (1 - _c.r) * readyFlash * 0.68;
  const cg = _c.g + (1 - _c.g) * readyFlash * 0.68;
  const cb = _c.b + (1 - _c.b) * readyFlash * 0.68;
  const rr = _c.r + (1 - _c.r) * readyFlash * 0.32;
  const rg = _c.g + (1 - _c.g) * readyFlash * 0.32;
  const rb = _c.b + (1 - _c.b) * readyFlash * 0.32;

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
      const isLeft = i <= 9;
      const isRight = i >= 12;
      const railX = i <= 10 ? -halfW : halfW;
      const railU = isLeft ? i / 9 : isRight ? (i - 12) / 10 : i === 10 ? 1 : 0;
      const railZ = 1.5 + railU * (zLen - 1.5);
      const halfRim = i === 10 || i === 11 ? 0 : 0.35;
      pos[vRim0 * 3] = railX - halfRim; pos[vRim0 * 3 + 1] = 0.01; pos[vRim0 * 3 + 2] = railZ;
      pos[vRim1 * 3] = railX + halfRim; pos[vRim1 * 3 + 1] = 0.01; pos[vRim1 * 3 + 2] = railZ;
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
    col[vRim0 * 3] = rr * rimI; col[vRim0 * 3 + 1] = rg * rimI; col[vRim0 * 3 + 2] = rb * rimI;
    col[vRim1 * 3] = rr * rimI; col[vRim1 * 3 + 1] = rg * rimI; col[vRim1 * 3 + 2] = rb * rimI;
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
 * Build a 1-draw-call sakuga impact star-halo (`Ring` + 8 radial HDR spikes + 4-point inner cross-star flare in XY plane)!
 */
/** @param {THREE.BufferGeometry} g @param {number} b */
function _paintConst(g, b) {
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  c.fill(b);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return ensureIndexedGeometry(g);
}

/**
 * Build a 1-draw-call sakuga impact star-halo (`Ring` + 8 radial HDR spikes + 4-point inner cross-star flare in XY plane)!
 */
export function buildImpactStarHaloGeo() {
  const parts = [_paintConst(new THREE.RingGeometry(0.68, 1.0, 24), 1.18)];
  const spPos = [];
  const spCol = [];
  const pushTri = (ax, ay, bx, by, tx, ty, z, bc, tc) => {
    spPos.push(ax, ay, z, bx, by, z, tx, ty, z);
    spCol.push(bc, bc, bc, bc, bc, bc, tc, tc, tc);
  };
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const da = i % 2 === 0 ? 0.14 : 0.1;
    const tipR = i % 2 === 0 ? 1.72 : 1.44;
    pushTri(Math.cos(a - da) * 0.86, Math.sin(a - da) * 0.86, Math.cos(a + da) * 0.86, Math.sin(a + da) * 0.86, Math.cos(a) * tipR, Math.sin(a) * tipR, 0, 1.65, 0.42);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const pa = a + Math.PI * 0.5;
    pushTri(Math.cos(pa) * 0.16, Math.sin(pa) * 0.16, -Math.cos(pa) * 0.16, -Math.sin(pa) * 0.16, Math.cos(a) * 2.08, Math.sin(a) * 2.08, 0.01, 1.95, 0.55);
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.Float32BufferAttribute(spPos, 3));
  spGeo.setAttribute('color', new THREE.Float32BufferAttribute(spCol, 3));
  parts.push(ensureIndexedGeometry(spGeo));
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Merge a core sphere + dual shock-collar rings + 6 radial HDR star-burst spikes into a single indexed `BufferGeometry`!
 * @param {number} sphereR @param {number} ringInner @param {number} ringOuter @param {number} ringZ
 * @param {number} sphereBright @param {number} ringBright
 */
function buildFlareWithCollarGeo(sphereR, ringInner, ringOuter, ringZ, sphereBright, ringBright) {
  const sGeo = getCachedUnitIcosahedron(1);
  sGeo.scale(sphereR, sphereR, sphereR);
  const rGeo = new THREE.RingGeometry(ringInner, ringOuter, 20);
  if (ringZ !== 0) rGeo.translate(0, 0, ringZ);
  const r2Geo = new THREE.RingGeometry(ringOuter * 1.12, ringOuter * 1.38, 18);
  r2Geo.rotateX(0.32);
  r2Geo.translate(0, 0, ringZ * 1.65);

  const spPos = [];
  const spCol = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r0 = sphereR * 0.65;
    const r1 = ringOuter * (i % 2 === 0 ? 1.72 : 1.42);
    const z = ringZ * 0.5;
    spPos.push(Math.cos(a - 0.16) * r0, Math.sin(a - 0.16) * r0, z, Math.cos(a + 0.16) * r0, Math.sin(a + 0.16) * r0, z, Math.cos(a) * r1, Math.sin(a) * r1, z);
    spCol.push(1.48, 1.48, 1.48, 1.48, 1.48, 1.48, 0.38, 0.38, 0.38);
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.Float32BufferAttribute(spPos, 3));
  spGeo.setAttribute('color', new THREE.Float32BufferAttribute(spCol, 3));
  const parts = [_paintConst(sGeo, sphereBright), _paintConst(rGeo, ringBright), _paintConst(r2Geo, ringBright * 0.72), ensureIndexedGeometry(spGeo)];
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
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
      muzzleFlare: buildFlareWithCollarGeo(1.05, 1.05, 1.55, 0.34, 0.72, 1.0),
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
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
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
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const outer = new THREE.Mesh(geos.dualSheath, mOuter);
  const core = new THREE.Mesh(geos.cylCore, mCore);
  const helix = new THREE.Mesh(helixGeo, mHelix);
  const muzzle = new THREE.Mesh(geos.muzzleFlare, mOuter);
  const impact = new THREE.Mesh(geos.impactFlare, mOuter);

  for (const m of [outer, core, helix, muzzle, impact]) {
    m.frustumCulled = false;
  }
  group.add(outer, core, helix, muzzle, impact);
  group.visible = false;
  scene.add(group);
  return {
    group,
    outer,
    core,
    helix,
    muzzle,
    impact,
    mOuter,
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
  const ign = igniteAge < 0.22 ? 1 - igniteAge / 0.22 : 0;
  const igniteSurge = 1 + ign * 0.42;
  if (coreHex !== undefined) {
    b.mCore.color.setHex(coreHex).multiplyScalar(1.38 + ign * 0.77);
  }

  b.group.visible = true;
  b.group.position.copy(start);
  b.group.lookAt(end);

  const pt24 = Math.floor(pulseTime * 24) / 24;
  const throb = (1 + Math.sin(pt24 * 32 + spinSeed * 1.7) * 0.105) * distScale * igniteSurge;
  const auraThrob = (1 + Math.cos(pt24 * 24 + spinSeed * 1.3) * 0.12) * distScale * igniteSurge;

  b.outer.scale.set(throb, throb, tubeLen);
  b.core.scale.set(throb * 0.92, throb * 0.92, tubeLen);
  b.helix.scale.set(throb * 1.02, throb * 1.02, tubeLen);
  b.helix.rotation.z = pulseTime * (spinSeed % 2 === 0 ? 11.5 : -11.5);

  b.muzzle.scale.setScalar((1.05 + ign * 0.55) * throb);
  b.muzzle.rotation.z = pulseTime * 11;

  const impZ = Math.max(0.32, dist - 0.45);
  b.impact.position.set(0, 0, impZ);
  b.impact.scale.setScalar(1.04 * auraThrob);
  b.impact.rotation.z = -pulseTime * 12;
  return dist;
}

const _sunDir = new THREE.Vector3(0.52, 0.78, 0.34).normalize();
const _cBase = new THREE.Color();
const _cTop = new THREE.Color();
const _cShad = new THREE.Color();
const _cSpec = new THREE.Color();
const _cOut = new THREE.Color();

/**
 * Bake 3-band toon cel shading + crisp catchlights into vertex colors (`MeshBasicMaterial` + `vertexColors: true`).
 * @param {THREE.BufferGeometry} srcGeo
 * @param {number} baseHex @param {number} topHex @param {number} shadowHex @param {number} specHex
 * @param {number} [specThresh=0.82] @param {number} [yMin=-1.2] @param {number} [ySpan=2.4]
 */
function _bakeCelVertexColors(srcGeo, baseHex, topHex, shadowHex, specHex, specThresh = 0.82, yMin = -1.2, ySpan = 2.4) {
  const g = ensureIndexedGeometry(srcGeo.clone());
  g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const cols = new Float32Array(pos.count * 3);
  _cBase.setHex(baseHex);
  _cTop.setHex(topHex);
  _cShad.setHex(shadowHex);
  _cSpec.setHex(specHex);
  for (let i = 0; i < pos.count; i++) {
    const ndl = Math.max(
      0,
      Math.min(1, nor.getX(i) * _sunDir.x + nor.getY(i) * _sunDir.y + nor.getZ(i) * _sunDir.z)
    );
    const cel = Math.floor(ndl * 3 + 0.5) / 3;
    const hT = Math.max(0, Math.min(1, (pos.getY(i) - yMin) / ySpan));
    _cOut.copy(_cShad).lerp(_cBase, cel * 0.82 + 0.18).lerp(_cTop, hT * (0.35 + cel * 0.45));
    if (ndl >= specThresh) _cOut.lerp(_cSpec, 0.72);
    cols[i * 3] = _cOut.r;
    cols[i * 3 + 1] = _cOut.g;
    cols[i * 3 + 2] = _cOut.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

/** Build a faceted 3-shard hexagonal permafrost crystal cluster for `FxManager.spikeInst`. */
export function buildIceSpikeClusterGeo() {
  /** @type {Array<[number, number, number, number, number, number, number]>} */
  const shards = [
    [0, 0, 0, 0.94, 4.9, 0.04, 0.06],
    [-0.62, 0.0, 0.28, 0.56, 3.05, 0.08, 0.34],
    [0.58, 0.0, -0.34, 0.48, 2.45, -0.22, -0.38],
  ];
  /** @type {THREE.BufferGeometry[]} */
  const parts = [];
  for (const [x, y, z, r, h, rx, rz] of shards) {
    const body = new THREE.CylinderGeometry(r * 0.26, r, h * 0.76, 6);
    body.translate(0, h * 0.38, 0);
    const tip = new THREE.ConeGeometry(r * 0.28, h * 0.34, 6);
    tip.translate(0, h * 0.76 + h * 0.15, 0);
    for (const s of [body, tip]) {
      s.rotateZ(rz);
      s.rotateX(rx);
      s.translate(x, y, z);
      parts.push(_bakeCelVertexColors(s, 0x62c6f4, 0xeaffff, 0x26629a, 0xffffff, 0.76, 0, 4.9));
      s.dispose();
    }
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/** Build a sculpted bubbling Molten Cheddar or Pearl-Studded Taro Boba mortar bomb. @param {boolean} isBoba */
export function buildMortarBombGeo(isBoba) {
  /** @type {THREE.BufferGeometry[]} */
  const parts = [];
  const core = getCachedUnitIcosahedron(1);
  core.scale(isBoba ? 1.02 : 1.06, isBoba ? 1.02 : 1.06, isBoba ? 1.02 : 1.06);
  parts.push(
    isBoba
      ? _bakeCelVertexColors(core, 0x8a44ce, 0xe4b8ff, 0x3b125c, 0xf6e8ff, 0.8)
      : _bakeCelVertexColors(core, 0xffaa18, 0xfff08a, 0xb84c0c, 0xfffbe0, 0.8)
  );
  core.dispose();

  const bumps = isBoba
    ? [
        [0.74, 0.38, 0.34, 0.42],
        [-0.72, 0.42, -0.28, 0.42],
        [0.14, 0.8, -0.44, 0.4],
        [-0.36, -0.58, 0.6, 0.42],
        [0.54, -0.46, -0.54, 0.4],
        [-0.56, 0.08, 0.68, 0.38],
        [0.24, -0.78, 0.24, 0.38],
      ]
    : [
        [0.78, 0.42, 0.25, 0.5],
        [-0.74, 0.36, -0.32, 0.48],
        [0.18, 0.82, -0.45, 0.44],
        [-0.36, -0.58, 0.62, 0.46],
        [0.55, -0.48, -0.52, 0.42],
      ];
  for (const [bx, by, bz, br] of bumps) {
    const b = getCachedUnitIcosahedron(1);
    b.scale(br, br, br);
    b.translate(bx, by, bz);
    parts.push(
      isBoba
        ? _bakeCelVertexColors(b, 0x2b0c34, 0x622472, 0x110516, 0xf2d8ff, 0.72)
        : _bakeCelVertexColors(b, 0xffd23a, 0xffffb8, 0xd47616, 0xffffff, 0.74)
    );
    b.dispose();
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/** @param {string} kind @returns {number[]} */
export function getDebrisPalette(kind) {
  if (kind === 'container_stack' || kind === 'transit_shed') return [0xc83e36, 0x2f6cb4, 0xe2952c, 0x2e8e92, 0x626874];
  if (kind === 'gantry_crane' || kind === 'harbor_lighthouse') return [0xd63e30, 0xedb432, 0xe8eff6, 0x9ad8f6];
  if (kind === 'cryo_warehouse') return [0xe2ecf6, 0x58daff, 0x346cb0, 0x8a94a6];
  if (kind === 'geodesic_dome' || kind === 'seed_greenhouse' || kind === 'conservatory_rib') {
    return [0x68bab4, 0xe8eff6, 0x84ffb8, 0x488c52];
  }
  if (kind === 'nutrient_silo' || kind === 'agri_lab') return [0xe8eff6, 0x46de82, 0x549e9a, 0x9aa29c];
  if (
    kind === 'pagoda_tower' ||
    kind === 'market_hall' ||
    kind === 'tea_vat_pavilion' ||
    kind === 'torii_gate' ||
    kind === 'floating_teahouse'
  ) {
    return [0xc42b2b, 0xf5bc3c, 0x326660, 0x5c3c28, 0xc8703a];
  }
  if (kind === 'power_substation' || kind === 'skyrail_span' || kind === 'neon_diner') {
    return [0x586272, 0x5ef0ff, 0xffa43c, 0x9ad8f6];
  }
  if (kind === 'brick_midrise') return [0xb4624c, 0x964f3e, 0xcab698, 0x949aa6, 0x94d2f4];
  if (kind === 'stepped_artdeco') return [0xcab698, 0xaca092, 0x9298a4, 0x6694bc];
  if (kind === 'teal_skyscraper') return [0x4e98a2, 0xa8aebc, 0x687080, 0x9ad8f6];
  if (kind === 'glass_tower') return [0x5c8cb8, 0xaab0be, 0x687080, 0x9ad8f6];
  if (kind === 'corner_retail') return [0xb86a52, 0xcab698, 0xc84640, 0x448860, 0x9ad8f6];
  if (kind === 'test_bunker' || kind === 'mock_block' || kind === 'radar_mast') return [0xc8b896, 0x828894, 0xd63e30, 0xedb432];
  if (kind === 'seawall_gate' || kind === 'desalination_tower') return [0xe2ecf6, 0x58daff, 0x627080, 0xedb432];
  if (kind === 'hatchery_manifold') return [0x48c8a8, 0xa8fff0, 0x3a5256];
  if (kind === 'cloning_vat') return [0x3ce882, 0x72ffd4, 0x262c34, 0xedb432];
  if (kind === 'suspension_pylon') return [0xd63e30, 0x626c7c, 0x8a92a0, 0xffa43c];
  if (kind === 'broiler_gantry' || kind === 'nursery_pen') return [0x8c342c, 0xffb43c, 0x3a3e48, 0xedb432];
  if (kind === 'ark_train_loader' || kind === 'proto_warframe_turret' || kind === 'ark_umbilical_pylon') {
    return [0x465262, 0xe8eff6, 0x5ef0ff, 0x56f598];
  }
  return [0xa8aebc, 0xb6ac9e, 0x6c7484, 0x6896be];
}

/** @param {string} kind @param {number} craterHex @returns {number} */
export function resolveScarColor(kind, craterHex) {
  if (kind === 'scorch') return 0xd44b16;
  if (kind === 'frost_crater') return 0x62d8ff;
  if (kind === 'acid_burn') return 0x38e472;
  if (kind === 'taro_scorch') return 0x9e52e8;
  return craterHex;
}

/** @param {string} arenaId @returns {number[]} */
export function getBiomeStompPalette(arenaId) {
  if (arenaId === 'green_ark_blastgates') return [0xeaf8ff, 0xa8e0ff, 0x6c9ab8];
  if (arenaId === 'atoll_proving_ground') return [0xe6d2a4, 0xcab082, 0x988260];
  if (arenaId === 'capital_processing_citadel' || arenaId === 'wasteland_ark_railyard') return [0x7c747a, 0x4c4448, 0xff8a38];
  if (arenaId === 'eden_domes' || arenaId === 'subterranean_hatchery') return [0x6cd896, 0x428f64, 0x8ef8b8];
  if (arenaId === 'harbor_pier' || arenaId === 'coastal_agro_port' || arenaId === 'dmz_strait_bridge') return [0xa8d8ee, 0x7098b4, 0xd8f0ff];
  return [0xd4cabd, 0xa2a6b6, 0x7e8294];
}

const _UP_DIR = new THREE.Vector3(0, 1, 0);
const _VEL_DIR = new THREE.Vector3();

/**
 * Orient & elongate ballistic particle shards along velocity for crispy pixel-art motion streaks!
 * @param {THREE.Quaternion} q @param {THREE.Vector3} s
 * @param {number} vx @param {number} vy @param {number} vz @param {number} baseScale
 */
export function orientStretchedSpark(q, s, vx, vy, vz, baseScale) {
  const spd = Math.hypot(vx, vy, vz);
  if (spd > 6) {
    _VEL_DIR.set(vx / spd, vy / spd, vz / spd);
    q.setFromUnitVectors(_UP_DIR, _VEL_DIR);
    s.set(baseScale * 0.65, baseScale * Math.min(2.8, 1.0 + spd * 0.055), baseScale * 0.65);
  } else {
    s.setScalar(baseScale);
  }
}
