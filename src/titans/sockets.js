// @ts-check
/**
 * Surface-Measured Anatomical Socket Helpers & Overlapping Joint Cuffs (`src/titans/sockets.js`).
 * Ensures every limb, neck, tail, dorsal sandwich shell, and parfait crown seats deeply into its
 * parent hull with an anatomical joint bulb + muscle/scale/fur collar so wide rotations never expose air gaps.
 */
import * as THREE from 'three';
import { lerpHex, pushLoftedOrganism } from '../gfx/sculpt.js';
import { clamp } from '../core/util.js';

const _v = new THREE.Vector3();

/**
 * Sculpt a tapered, tendon-fluted anatomical joint capsule + dermal flexion folds around `(x, y, z)`
 * so child limbs pivoting up to ±105° remain 100% sealed inside biological tissue without spherical "toy ball" bloat!
 *
 * @param {import('../gfx/build.js').Builder} b
 * @param {{
 *   x?: number, y?: number, z?: number,
 *   rx: number, ry: number, rz: number,
 *   topHex: number, botHex: number,
 *   ruffAmp?: number,
 *   kind?: 'shoulder' | 'elbow' | 'knee' | 'hip' | 'neck' | 'ankle',
 *   tile?: number, matClass?: number, hull?: boolean | string
 * }} opts
 */
export function addJointBulb(b, opts) {
  const ox = opts.x ?? 0;
  const oy = opts.y ?? 0;
  const oz = opts.z ?? 0;
  const ruff = opts.ruffAmp ?? 0.06;
  const kind = opts.kind ?? 'elbow';

  pushLoftedOrganism(
    b,
    8,
    12,
    (u, ang, ca, sa) => {
      const phi = (u - 0.5) * Math.PI;
      const ring = Math.cos(phi);
      const sp = Math.sin(phi);
      // Matched anatomical condyle (`0.78x` core — completely encloses hemispherical child limb domes with zero protruding saucer rings!)
      const streamline = 0.78 + 0.06 * Math.abs(sp);
      // Crisp bony/tendon landmarks: posterior olecranon/calcaneal spur, anterior patellar shield, lateral/medial condyle ridges
      const olecranon = (kind === 'elbow' || kind === 'ankle') && sa < -0.22 ? Math.pow(-sa - 0.22, 1.45) * 0.31 * ring : 0;
      const patella = (kind === 'knee' || kind === 'shoulder') && sa > 0.22 ? Math.pow(sa - 0.22, 1.45) * 0.21 * ring : 0;
      const condyleKnob = (kind === 'knee' || kind === 'elbow' || kind === 'ankle') ? Math.pow(Math.abs(ca), 3.2) * Math.exp(-sa * sa * 6) * 0.11 * ring : 0;
      const collateralGroove = Math.exp(-Math.pow(sa - 0.18, 2) * 12) * Math.pow(Math.abs(ca), 1.4) * 0.13 * ring;
      // Dermal flexion wrinkle rings + subtle tendon cord fluting
      const wrinkle = 0.025 * Math.cos(u * Math.PI * 6) * ring;
      const tendonFlute = ruff * 0.45 * Math.cos(ang * 6) * ring;
      const radScale = streamline + olecranon + patella + condyleKnob - collateralGroove + wrinkle + tendonFlute;

      const x = ox + ca * ring * opts.rx * radScale;
      const y = oy + sp * opts.ry * 0.94;
      const z = oz + sa * ring * opts.rz * radScale;
      const creaseAo = clamp(collateralGroove * 2.4 - wrinkle * 2.2, 0, 0.28);
      const shadeT = clamp((sp + 1) * 0.5 - creaseAo * 0.55 + patella * 0.35, 0, 1);
      return {
        x,
        y,
        z,
        color: lerpHex(opts.botHex, opts.topHex, shadeT),
        flex: patella > 0.03 ? 1.35 : 0,
      };
    },
    { tile: opts.tile ?? 2, matClass: opts.matClass ?? 1, hull: opts.hull ?? true }
  );
}

/**
 * Measure the outermost vertex reach of `parentGroup` near a directional ray from `origin` along `dir`
 * and return an attachment socket position seated `inset` units inside the hull surface.
 *
 * @param {THREE.Object3D} parentGroup
 * @param {[number, number, number]} origin
 * @param {[number, number, number]} dir
 * @param {number} [coneCos=0.72]
 * @param {number} [inset=0.38]
 * @returns {[number, number, number]}
 */
export function measureSurfaceSocket(parentGroup, origin, dir, coneCos = 0.72, inset = 0.38) {
  const ox = origin[0];
  const oy = origin[1];
  const oz = origin[2];
  const dLen = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const dx = dir[0] / dLen;
  const dy = dir[1] / dLen;
  const dz = dir[2] / dLen;

  let maxProj = 0.5;
  parentGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(parentGroup.matrixWorld).invert();
  const localMat = new THREE.Matrix4();

  parentGroup.traverse((o) => {
    const mesh = /** @type {THREE.Mesh} */ (o);
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    localMat.copy(mesh.matrixWorld).premultiply(invRoot);
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(localMat);
      const vx = _v.x - ox;
      const vy = _v.y - oy;
      const vz = _v.z - oz;
      const dist = Math.hypot(vx, vy, vz);
      if (dist < 0.05) continue;
      const cos = (vx * dx + vy * dy + vz * dz) / dist;
      if (cos >= coneCos) {
        const proj = vx * dx + vy * dy + vz * dz;
        if (proj > maxProj) maxProj = proj;
      }
    }
  });

  const reach = Math.max(0.15, maxProj - inset);
  return [ox + dx * reach, oy + dy * reach, oz + dz * reach];
}

/** @type {THREE.DataTexture | null} */
let _shadowAlphaTex = null;

/** Boot-generated 32x32 4x4-Bayer-dithered radial contact-shadow alpha mask (0 DOM dependency, works in WebGL2 & Node!). */
export function getContactShadowAlphaTex() {
  if (_shadowAlphaTex) return _shadowAlphaTex;
  const sz = 32;
  const data = new Uint8Array(sz * sz * 4);
  const b4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const dx = ((x + 0.5) / sz - 0.5) * 2;
      const dy = ((y + 0.5) / sz - 0.5) * 2;
      const dist = Math.hypot(dx, dy);
      const falloff = clamp((1 - dist * dist) * 1.18, 0, 1);
      const thr = (b4[(x & 3) + (y & 3) * 4] + 0.5) / 16;
      const v = dist < 0.52 ? 255 : dist < 0.98 && falloff > thr ? 255 : 0;
      const idx = (y * sz + x) * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, sz, sz, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _shadowAlphaTex = tex;
  return tex;
}

/** @type {THREE.BufferGeometry | null} */
let _footShadowGeo = null;

/**
 * Create a Bayer-dithered twilight-indigo ground-contact shadow disc placed beneath planted feet.
 */
export function createFootShadowMesh() {
  if (!_footShadowGeo) {
    _footShadowGeo = new THREE.CircleGeometry(3.35, 16);
    _footShadowGeo.rotateX(-Math.PI / 2);
  }
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0d1226,
    alphaMap: getContactShadowAlphaTex(),
    transparent: true,
    opacity: 0.62,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(_footShadowGeo, mat);
  mesh.position.y = 0.06;
  return mesh;
}

/**
 * Create a 3D world-space ground footprint & directional aim-chevron compass ring (`r = 1.0`) for the player Titan.
 * Depth-tested in the pixel-art scene so the Titan's feet stand cleanly inside and on top of the ring!
 */
export function createPlayerGroundCompassMesh() {
  const segs = 32;
  const rIn = 0.93;
  const rOut = 1.0;
  /** @type {number[]} */
  const verts = [];
  const pushTriXZ = (
    /** @type {number} */ ax,
    /** @type {number} */ az,
    /** @type {number} */ bx,
    /** @type {number} */ bz,
    /** @type {number} */ cx,
    /** @type {number} */ cz
  ) => {
    // Ensure +Y normal: cross(B - A, C - A).y = (bz - az)*(cx - ax) - (bx - ax)*(cz - az) > 0
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (ny >= 0) {
      verts.push(ax, 0, az, bx, 0, bz, cx, 0, cz);
    } else {
      verts.push(ax, 0, az, cx, 0, cz, bx, 0, bz);
    }
  };

  for (let i = 0; i < segs; i++) {
    // Leave subtle 4-degree cardinal micro-breaks on the back/flanks for a crisp tactical ring read
    if (i === 8 || i === 16 || i === 24) continue;
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const s0 = Math.sin(a0);
    const c0 = Math.cos(a0);
    const s1 = Math.sin(a1);
    const c1 = Math.cos(a1);
    pushTriXZ(s0 * rIn, c0 * rIn, s1 * rIn, c1 * rIn, s1 * rOut, c1 * rOut);
    pushTriXZ(s0 * rIn, c0 * rIn, s1 * rOut, c1 * rOut, s0 * rOut, c0 * rOut);
  }

  // Bold forward directional aim chevron pointing toward +Z (`yaw = 0` forward in local Titan space)
  pushTriXZ(-0.22, 1.03, 0.0, 1.11, 0.0, 1.32);
  pushTriXZ(0.0, 1.11, 0.22, 1.03, 0.0, 1.32);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshBasicMaterial({
    color: 0x8ef4ff,
    transparent: true,
    opacity: 0.64,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.09;
  return mesh;
}
