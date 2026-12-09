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
 *   tile?: number, matClass?: number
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
    12,
    18,
    (u, ang, ca, sa) => {
      const phi = (u - 0.5) * Math.PI;
      const ring = Math.cos(phi);
      const sp = Math.sin(phi);
      // Streamlined capsule waist (eliminates bulbous balloon-sphere silhouette while keeping axial socket seal)
      const streamline = 0.88 + 0.06 * Math.abs(sp);
      // Anatomical bony/tendon landmarks: posterior olecranon/heel spur, anterior patellar/deltoid crest, collateral tendon grooves
      const olecranon = (kind === 'elbow' || kind === 'ankle') && sa < -0.25 ? Math.pow(-sa - 0.25, 1.5) * 0.22 * ring : 0;
      const patella = (kind === 'knee' || kind === 'shoulder') && sa > 0.25 ? Math.pow(sa - 0.25, 1.5) * 0.18 * ring : 0;
      const collateralGroove = Math.exp(-sa * sa * 10) * Math.pow(Math.abs(ca), 1.6) * 0.085 * ring;
      // Dermal flexion wrinkle rings + subtle muscle fiber fluting
      const wrinkle = 0.032 * Math.cos(u * Math.PI * 7) * ring;
      const tendonFlute = ruff * 0.55 * Math.cos(ang * 8) * ring;
      const radScale = streamline + olecranon + patella - collateralGroove + wrinkle + tendonFlute;

      const x = ox + ca * ring * opts.rx * radScale;
      const y = oy + sp * opts.ry * 1.04;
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
    { tile: opts.tile ?? 2, matClass: opts.matClass ?? 1 }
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

/**
 * Create a soft ground-contact shadow disc placed beneath planted feet so 60,000-ton contact reads clearly.
 */
export function createFootShadowMesh() {
  const geo = new THREE.CircleGeometry(2.3, 16);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x070910,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.06;
  return mesh;
}
