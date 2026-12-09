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
  const lockedStage2 = p >= 0.74;
  const readyFlash = lockedStage2 ? 0.65 + 0.35 * Math.sin(performance.now() * 0.05) : 0;

  // Color-coded Counterplay Grammar: Crimson = Unblockable Grab, Cyan = Breath/Beam, Amber = Parryable Strike!
  const baseHex = kind === 'grab' ? 0xff3424 : kind === 'line' ? 0x46eaff : 0xffaa22;
  _c.setHex(baseHex);
  const cr = _c.r + (1 - _c.r) * readyFlash * 0.82;
  const cg = _c.g + (1 - _c.g) * readyFlash * 0.82;
  const cb = _c.b + (1 - _c.b) * readyFlash * 0.82;

  const halfArc = kind === 'ring' || kind === 'target' ? Math.PI : Math.max(0.42, Math.min(Math.PI * 0.96, arc * 0.55));
  const rOuter = Math.max(2.5, radius);
  const rimW = (kind === 'target' ? 0.85 : 0.68) * (lockedStage2 ? 1.38 : 1.0);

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
      const chevron = kind === 'grab' ? 1 + (1 - Math.abs(u - 0.5) * 2) * 0.16 : 1;
      pos[vFill0 * 3] = sa * rStart; pos[vFill0 * 3 + 1] = 0; pos[vFill0 * 3 + 2] = ca * rStart;
      pos[vFill1 * 3] = sa * rWave * chevron; pos[vFill1 * 3 + 1] = 0; pos[vFill1 * 3 + 2] = ca * rWave * chevron;

      pos[vRim0 * 3] = sa * (rOuter - rimW) * chevron; pos[vRim0 * 3 + 1] = 0.01; pos[vRim0 * 3 + 2] = ca * (rOuter - rimW) * chevron;
      pos[vRim1 * 3] = sa * rOuter * chevron; pos[vRim1 * 3 + 1] = 0.01; pos[vRim1 * 3 + 2] = ca * rOuter * chevron;
    }

    const innerI = 0.14 + p * 0.16;
    const waveI = 0.36 + p * 0.48 + readyFlash * 0.35;
    const rimI = 0.62 + p * 0.38 + readyFlash * 0.4;
    col[vFill0 * 3] = cr * innerI; col[vFill0 * 3 + 1] = cg * innerI; col[vFill0 * 3 + 2] = cb * innerI;
    col[vFill1 * 3] = cr * waveI; col[vFill1 * 3 + 1] = cg * waveI; col[vFill1 * 3 + 2] = cb * waveI;
    col[vRim0 * 3] = cr * rimI; col[vRim0 * 3 + 1] = cg * rimI; col[vRim0 * 3 + 2] = cb * rimI;
    col[vRim1 * 3] = cr * rimI; col[vRim1 * 3 + 1] = cg * rimI; col[vRim1 * 3 + 2] = cb * rimI;
  }

  tg.posAttr.needsUpdate = true;
  tg.colAttr.needsUpdate = true;
  tg.mesh.material.opacity = 0.54 + p * 0.34;
}
