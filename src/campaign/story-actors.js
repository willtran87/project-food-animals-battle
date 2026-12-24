// @ts-check
/** Side Dishes: the small things a story level protects, finds or stops (`src/campaign/story-actors.js`). */
import * as THREE from 'three';
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { ARENA_PAL } from '../world/arena-arch.js';

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _c = new THREE.Color(0xffffff);

/** @type {Record<string, (b: Builder) => void>} */
const SHAPES = {
  /** A hospital bed on runners, with a lantern so it can be seen from far off. */
  sled(b) {
    for (const x of [-0.85, 0.85]) b.box('steel', 0.18, 0.3, 4.2, x, 0.2, 0);
    b.rbox('cryoWhite', 2.1, 0.5, 3.5, 0, 0.75, 0, 0.16);
    b.rbox('contRed', 2.2, 0.42, 2.2, 0, 1.05, -0.45, 0.16);
    b.box('carRed', 0.9, 0.06, 0.28, 0, 1.3, -0.45);
    b.box('carRed', 0.28, 0.06, 0.9, 0, 1.3, -0.45);
    b.ball('sandstone', 0.42, 1, 0, 1.3, 1.1);
    b.box('hullDark', 2.2, 1.3, 0.18, 0, 1.1, 1.75);
    b.cyl('hullDark', 0.08, 0.1, 2.4, 6, 0.9, 2, 1.7);
    b.gball('neonAmber', 2.1, 0.42, 1, 0.9, 3.2, 1.7);
  },
  cub(b) {
    b.ball('cryoWhite', 1.05, 1, 0, 1.15, -0.2, 1, 0.92, 1.25);
    b.ball('cryoWhite', 0.78, 1, 0, 1.95, 0.95);
    for (const x of [-0.5, 0.5]) {
      b.ball('snowSlate', 0.27, 0, x, 2.6, 0.75);
      b.ball('ironBlack', 0.1, 0, x * 0.56, 2.1, 1.62);
      for (const z of [-0.9, 0.6]) b.cyl('snowSlate', 0.26, 0.34, 0.8, 6, x * 1.1, 0.4, z);
    }
    b.ball('ironBlack', 0.15, 0, 0, 1.85, 1.72);
    b.rbox('contRed', 1.15, 0.28, 1.05, 0, 1.45, 0.62, 0.1);
  },
  truck(b) {
    b.box('hullDark', 3, 0.7, 7, 0, 0.9, 0);
    b.rbox('contRed', 3, 2.3, 2, 0, 2.1, 2.5, 0.2);
    b.box('glassLit', 2.6, 0.8, 0.1, 0, 2.6, 3.55);
    b.cyl('ironBlack', 1.5, 1.5, 4.3, 10, 0, 2.6, -1.1, Math.PI / 2);
    b.gtorus('sapGreen', 1.9, 1.55, 0.16, 0, 2.6, -0.1, 0, 0, 0, 12);
    b.gtorus('sapGreen', 1.9, 1.55, 0.16, 0, 2.6, -2.2, 0, 0, 0, 12);
    for (const x of [-1.5, 1.5]) for (const z of [-2.4, 0, 2.4]) b.cyl('ironBlack', 0.7, 0.7, 0.5, 9, x, 0.7, z, 0, 0, Math.PI / 2);
  },
  vat(b) {
    b.cyl('ironBlack', 3, 3.4, 1.6, 12, 0, 0.8, 0);
    b.cyl('domeGlass', 2.5, 2.5, 7, 12, 0, 5, 0);
    b.gball('sapGreen', 1.5, 1.25, 1, 0, 4.8, 0, 0.85, 1.35, 0.85);
    b.gtorus('neonAmber', 1.7, 2.7, 0.18, 0, 1.75, 0, Math.PI / 2, 0, 0, 12);
    b.cyl('ironBlack', 2.9, 2.6, 1.3, 12, 0, 9, 0);
  },
  /** A vat after its light has been put out. */
  vatDark(b) {
    b.cyl('ironBlack', 3, 3.4, 1.6, 12, 0, 0.8, 0);
    b.cyl('concreteDark', 2.4, 2.6, 1.1, 12, 0, 2, 0);
    for (let i = 0; i < 6; i++) b.tbox('domeGlass', 1.1, 1.4 + (i % 3), 0.2, 0.3, 1, Math.sin(i * 1.05) * 2.4, 2.8 + (i % 3) * 0.4, Math.cos(i * 1.05) * 2.4, 0, i * 1.05, 0);
  },
  /** What the Reaper leaves for each of the six. */
  sprout(b) {
    b.tbox('timberDark', 4.4, 1, 3.6, 0.6, 0.6, 0, 0.5, 0);
    b.cyl('turfBright', 0.16, 0.24, 3, 6, 0, 2.2, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.ball(i % 2 ? 'turfBright' : 'domeGlow', 0.9, 0, Math.cos(a) * 0.9, 2.6 + (i % 3) * 0.7, Math.sin(a) * 0.9, 1.2, 0.34, 0.8);
    }
    b.gball('domeGlow', 1.7, 0.36, 0, 0, 4.2, 0);
  },
  car(b) {
    b.box('ironBlack', 4.4, 0.8, 13, 0, 1.1, 0);
    b.box('rustRed', 5, 5, 12.4, 0, 4, 0);
    b.box('hullDark', 5.2, 0.5, 12.8, 0, 6.7, 0);
    for (const z of [-4.6, -2.3, 2.3, 4.6]) b.box('hullDark', 5.2, 4.8, 0.26, 0, 4, z);
    for (const x of [-2.56, 2.56]) {
      b.box('craneYellow', 0.14, 3.8, 3.4, x, 3.6, 0);
      b.box('hullDark', 0.24, 0.4, 3.8, x, 3.6, 0);
    }
    for (const x of [-1.7, 1.7]) for (const z of [-4.6, 4.6]) b.cyl('steel', 0.8, 0.8, 0.5, 9, x, 0.8, z, 0, 0, Math.PI / 2);
  },
  carOpen(b) {
    b.box('ironBlack', 4.4, 0.8, 13, 0, 1.1, 0);
    b.box('ironBlack', 4.6, 0.3, 12, 0, 1.7, 0);
    for (const z of [-6, 6]) b.box('rustRed', 5, 5, 0.4, 0, 4, z);
    for (const x of [-2.4, 2.4]) for (const z of [-4, 4]) b.box('rustRed', 0.3, 5, 4.2, x, 4, z);
    for (const s of [-1, 1]) b.box('craneYellow', 3.4, 0.2, 3.4, s * 4.2, 0.9, 0, 0, 0, s * -0.42);
    b.gbox('neonAmber', 1.5, 3.8, 0.14, 11, 0, 1.95, 0);
  },
  mast(b) {
    b.box('concreteDark', 3, 1.2, 3, 0, 0.6, 0);
    b.cyl('steel', 0.3, 0.55, 11, 8, 0, 6.4, 0);
    for (const y of [5, 7.4, 9.8]) b.box('steel', 3.6 - y * 0.2, 0.24, 0.24, 0, y, 0, 0, y, 0);
    b.gball('lanternRed', 2.1, 0.75, 1, 0, 12.4, 0);
  },
  /** A mast that has done its job. */
  mastOff(b) {
    b.box('concreteDark', 3, 1.2, 3, 0, 0.6, 0);
    b.cyl('steel', 0.4, 0.55, 5, 8, 0, 3.4, 0);
    b.cyl('steel', 0.3, 0.4, 6, 8, 2.7, 5.4, 0, 0, 0, -1.2);
    b.gball('domeGlow', 1.9, 0.6, 1, 0, 6.2, 0);
  },
  taro(b) {
    votePost(b, 'neonPurple');
  },
  pearl(b) {
    votePost(b, 'whiteSteel');
  },
  straw(b) {
    votePost(b, 'lanternRed');
  },
  /** Open water where the ice road broke. */
  gap(b) {
    b.cyl('oceanDeep', 7.4, 7.4, 0.12, 9, 0, 0.12, 0);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      b.tbox(i % 2 ? 'cryoWhite' : 'snowSlate', 2.8, 0.9, 2.2, 0.6, 0.6, Math.cos(a) * 7.2, 0.4, Math.sin(a) * 7.2, 0.18 * (i % 3), a, 0.2);
    }
    b.tbox('snowSlate', 2.6, 0.4, 2, 0.8, 0.8, 1.6, 0.25, -1.2, 0, 0.6, 0);
    b.tbox('cryoWhite', 1.9, 0.4, 1.6, 0.8, 0.8, -2.3, 0.25, 1.9, 0, 1.2, 0);
  },
  ice(b) {
    b.cyl('cryoWhite', 7.6, 7.9, 0.3, 11, 0, 0.2, 0);
    for (let i = 0; i < 5; i++) b.gbox('cryoCyan', 1.2, 0.16, 0.1, 5 + i, Math.sin(i * 2) * 2, 0.38, Math.cos(i * 3) * 2, 0, i * 1.2, 0);
  },
  well(b) {
    b.cyl('concrete', 5, 5.6, 1.6, 14, 0, 0.8, 0);
    b.gcyl('riverAqua', 1.4, 4.3, 4.3, 0.3, 14, 0, 1.6, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.78;
      b.cyl('timberDark', 0.35, 0.45, 9, 6, Math.cos(a) * 3.8, 5.4, Math.sin(a) * 3.8);
    }
    b.cyl('cryoWhite', 4.4, 4.4, 4.4, 12, 0, 11.4, 0);
    b.gtorus('cryoCyan', 1.8, 4.5, 0.2, 0, 11.4, 0, Math.PI / 2, 0, 0, 14);
    b.cone('contBlue', 5, 2.8, 12, 0, 15, 0);
  },
  /** A buttery footprint. High enough to lie on top of a walkway, not under it. */
  print(b) {
    b.gcyl('lanternGold', 1.15, 1.9, 1.9, 0.08, 12, 0, 0.38, 0);
    for (const x of [-1.2, 0, 1.2]) b.gcyl('lanternGold', 1.15, 0.6, 0.6, 0.08, 8, x, 0.38, 2.4);
  },
  /** A spot on the ground worth a look. */
  mark(b) {
    b.gtorus('lanternGold', 1.6, 6, 0.3, 0, 0.25, 0, Math.PI / 2, 0, 0, 22);
    b.gcyl('lanternGold', 1.1, 2.6, 2.6, 0.1, 14, 0, 0.36, 0);
  },
  /** Where a frightened cub waits under the snow. */
  mound(b) {
    b.ball('cryoWhite', 1.5, 1, 0, 0.3, 0, 1.2, 0.7, 1.1);
    for (const x of [-0.4, 0.4]) b.ball('ironBlack', 0.14, 0, x, 0.8, 1.35);
  },
};

/** @param {Builder} b @param {string} c */
function votePost(b, c) {
  b.cyl('ironBlack', 2.6, 3, 0.8, 12, 0, 0.4, 0);
  b.cyl('pagodaRed', 0.45, 0.6, 9, 8, 0, 5, 0);
  b.tbox('roofJade', 5, 1.2, 5, 0.2, 0.2, 0, 10.2, 0);
  b.gball(c === 'neonPurple' ? 'neonAmber' : c, 1.9, 1.5, 1, 0, 7.6, 0);
}

/** Built once and shared by every level. @type {Map<string, THREE.BufferGeometry>} */
const geometries = new Map();

/** @param {string} kind */
function shape(kind) {
  let geo = geometries.get(kind);
  if (!geo) {
    const b = new Builder(ARENA_PAL);
    b.inlineGlow = true;
    SHAPES[kind](b);
    geo = /** @type {THREE.Mesh} */ (b.build(WORLD_TOON, { shadow: false }).userData.solid).geometry;
    geometries.set(kind, geo);
  }
  return geo;
}

/** Up to `max` copies of one shape, drawn together. */
export class Flock {
  /** @param {THREE.Object3D} root @param {string} kind @param {number} max */
  constructor(root, kind, max) {
    this.kind = kind;
    this.mesh = new THREE.InstancedMesh(shape(kind), WORLD_TOON, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    for (let i = 0; i < max; i++) {
      this.mesh.setColorAt(i, _c);
      this.hide(i);
    }
    root.add(this.mesh);
  }

  /** @param {number} i @param {number} x @param {number} z @param {number} [yaw] @param {number} [scale] @param {number} [y] @param {number} [roll] */
  put(i, x, z, yaw = 0, scale = 1, y = 0, roll = 0) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, yaw, roll)), _s.setScalar(scale));
    this.mesh.setMatrixAt(i, _m);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** @param {number} i */
  hide(i) {
    this.put(i, 0, 0, 0, 0, -60);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }
}
