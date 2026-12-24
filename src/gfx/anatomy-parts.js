// @ts-check
/**
 * High-Detail Shared Anatomical & Culinary Rig Sub-Assemblies (`src/gfx/anatomy-parts.js`).
 *  - Provides multi-jointed talon hands (`buildArticulatedClawHand`), veined botanical leaves (`pushBotanicalLeaf`),
 *    tapioca boba osteoderms & beveled straw horns (`pushBobaPearl`, `pushStrawHorn`), flickering forked tongues
 *    (`buildForkedTongue`), and the Banquet Shell's dorsal sandwich carapace/skewer decks (`buildTortoiseBanquetShellExtras`).
 */
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import { Builder } from './build.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from './sculpt.js';
import { addJointBulb } from '../titans/sockets.js';
import { pushCurvedHorn, pushOrganicScute } from './anatomy.js';
import {
  pushArtisanLoafDome,
  pushDrapedMeltedCheese,
  pushGlandBlister,
  pushOrganicButterPat,
  pushVascularVein,
} from './culinary-sculpt.js';
import {
  pushMantisFaceAndScytheDetail,
  pushTortoiseHeadAndSandwichDetail,
} from './titan-detail.js';

/**
 * Turn a one-piece claw bank into fingers with a knuckle and a middle joint each. All fingers stay in one skinned mesh, so the
 * hand costs the same draw call as before; `clawBank` is still the parent that curls the whole hand.
 * @param {THREE.Group} clawBank
 * @param {Array<{ root: number[], mid: number[], across: number, verts: number }>} digits in vertex order
 */
function jointFingers(clawBank, digits) {
  const holder = clawBank.children[clawBank.children.length - 1];
  const mesh = /** @type {THREE.Mesh} */ (holder.userData.solid);
  const pos = mesh.geometry.attributes.position;
  const index = new Uint8Array(pos.count * 4);
  const weight = new Float32Array(pos.count * 4);
  /** @type {THREE.Bone[]} */
  const bones = [];
  let v = 0;
  clawBank.userData.fingers = digits.map((d, i) => {
    const knuckle = new THREE.Bone();
    const tip = new THREE.Bone();
    knuckle.position.fromArray(d.root);
    tip.position.set(d.mid[0] - d.root[0], d.mid[1] - d.root[1], d.mid[2] - d.root[2]);
    knuckle.add(tip);
    holder.add(knuckle);
    bones.push(knuckle, tip);
    const span = d.root[1] - d.mid[1];
    for (const end = v + d.verts; v < end; v++) {
      const t = clamp((d.root[1] - pos.getY(v)) / span - 0.65, 0, 0.7) / 0.7;
      index[v * 4] = i * 2;
      index[v * 4 + 1] = i * 2 + 1;
      weight[v * 4 + 1] = t * t * (3 - 2 * t);
      weight[v * 4] = 1 - weight[v * 4 + 1];
    }
    return { knuckle, tip, across: d.across };
  });
  mesh.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  mesh.geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  const skin = new THREE.SkinnedMesh(mesh.geometry, mesh.material);
  skin.name = 'fingers';
  skin.castShadow = mesh.castShadow;
  skin.receiveShadow = mesh.receiveShadow;
  holder.remove(mesh);
  holder.add(skin);
  holder.userData.solid = skin;
  clawBank.updateWorldMatrix(true, true);
  skin.bind(new THREE.Skeleton(bones), skin.matrixWorld);
  mesh.geometry.computeBoundingSphere();
  skin.boundingSphere = /** @type {THREE.Sphere} */ (mesh.geometry.boundingSphere).clone();
  skin.boundingSphere.radius *= 1.6;
}

/**
 * Build a muscular palm (`hand`) with an opposable inner grapple thumb talon and an articulated
 * 3- or 4-finger curved talon bank (`clawBank`) ready for `arm-ik.js` surface-normal gripping!
 *
 * @param {(b: Builder, shadow?: boolean) => THREE.Group} buildChar
 * @param {Record<string, number>} pal
 * @param {{
 *   side: 1 | -1,
 *   pos: [number, number, number],
 *   palmRx: number, palmRy: number, palmRz: number,
 *   topHex: number, botHex: number,
 *   thumbBaseHex: number,
 *   fingerBaseHex: number,
 *   clawTipHex: number,
 *   fingers?: 3 | 4,
 *   fingerSpread?: number,
 *   clawLen?: number,
 *   clawZ?: number,
 *   bankPos?: [number, number, number]
 * }} o
 */
export function buildArticulatedClawHand(buildChar, pal, o) {
  const s = o.side;
  const hand = new THREE.Group();
  hand.position.set(o.pos[0], o.pos[1], o.pos[2]);
  {
    const b = new Builder(pal);
    addJointBulb(b, {
      rx: o.palmRx,
      ry: o.palmRy,
      rz: o.palmRz,
      topHex: o.topHex,
      botHex: o.botHex,
      ruffAmp: 0.05,
      tile: 2,
      matClass: 1,
    });
    // Tapered carpal wrist-ruff collar + dorsal metacarpal armor shield
    addJointBulb(b, {
      x: 0,
      y: o.palmRy * 0.72,
      z: -0.06,
      rx: o.palmRx * 0.96,
      ry: o.palmRy * 0.42,
      rz: o.palmRz * 0.94,
      topHex: o.topHex,
      botHex: o.botHex,
      ruffAmp: 0.08,
      tile: 2,
      matClass: 1,
    });
    pushOrganicScute(b, {
      x: 0,
      y: 0.08,
      z: o.palmRz * 0.62,
      w: o.palmRx * 1.38,
      h: o.palmRy * 1.18,
      d: o.palmRz * 0.42,
      rx: -0.18,
      keel: 0.28,
      baseHex: o.topHex,
      ridgeHex: lerpHex(o.topHex, o.clawTipHex, 0.26),
      rimHex: o.botHex,
    });
    // Fleshy palmar metacarpal cushion + thenar thumb muscle mound + curved keeled opposable grapple thumb talon
    const palmPadHex = lerpHex(o.botHex, 0x161214, 0.25);
    b.ball(palmPadHex, o.palmRx * 0.52, 1, 0, -o.palmRy * 0.46, 0.08, 1.08, 0.42, 0.96);
    b.ball(o.topHex, o.palmRx * 0.44, 1, -s * o.palmRx * 0.72, -0.18, 0.24, 0.95, 0.85, 1.12);
    pushCurvedHorn(b, {
      pts: [
        [-s * o.palmRx * 0.78, -0.2, 0.26],
        [-s * o.palmRx * 1.06, -0.94, 0.84],
        [-s * o.palmRx * 0.84, -1.56, 0.98],
      ],
      r0: 0.43,
      r1: 0.075,
      baseHex: o.thumbBaseHex,
      tipHex: o.clawTipHex,
      keel: 0.28,
    });
    hand.add(buildChar(b, false));
  }

  const clawBank = new THREE.Group();
  const bp = o.bankPos ?? [0, -0.26, 0.46];
  clawBank.position.set(bp[0], bp[1], bp[2]);
  hand.add(clawBank);
  {
    const cb = new Builder(pal);
    const nF = o.fingers ?? 3;
    const spread = o.fingerSpread ?? 0.72;
    const cLen = o.clawLen ?? 1.76;
    const cZ = o.clawZ ?? 0.28;
    /** @type {Array<{ root: number[], mid: number[], across: number, verts: number }>} */
    const digits = [];
    for (let i = 0; i < nF; i++) {
      const first = cb.solid.length;
      const tNorm = nF > 1 ? (i / (nF - 1)) * 2 - 1 : 0; // -1..+1 across knuckle arch
      const fx = (i - (nF - 1) * 0.5) * spread;
      const archY = (1 - tNorm * tNorm) * 0.12;
      const lenScale = 1.06 - Math.abs(tNorm) * 0.16;
      const fLen = cLen * lenScale;
      const fRad = 0.42 * (1.02 - Math.abs(tNorm) * 0.12);
      cb.ball(o.topHex, fRad * 0.92, 1, fx, 0.04 + archY, 0.04, 0.96, 0.84, 1.1);
      pushCurvedHorn(cb, {
        pts: [
          [fx, archY, 0],
          [fx * 1.1, archY - fLen * 0.52, 0.62 + (1 - Math.abs(tNorm)) * 0.08],
          [fx * 1.04, archY - fLen, cZ],
        ],
        r0: fRad,
        r1: 0.068,
        baseHex: o.fingerBaseHex,
        tipHex: o.clawTipHex,
        keel: 0.28,
      });
      digits.push({
        root: [fx, archY, 0],
        mid: [fx * 1.1, archY - fLen * 0.46, 0.55],
        across: tNorm,
        verts: cb.solid.slice(first).reduce((n, g) => n + g.attributes.position.count, 0),
      });
    }
    clawBank.add(buildChar(cb, false));
    jointFingers(clawBank, digits);
  }

  return { hand, clawBank };
}

/**
 * Sculpt a veined, serrated 3D Mint Leaf along local +Y (base at 0, tip at `len`), facing local +Z,
 * with delicate cellular leaf pores (`tile: 5`) and wind/motion flutter (`flex`).
 *
 * @param {Builder} b
 * @param {{ mintDeep: number, mintBright: number, melonFlesh: number, mintDew?: string | number }} pal
 * @param {{
 *   x?: number, y?: number, z?: number,
 *   rx?: number, ry?: number, rz?: number,
 *   len: number, wid: number, thick?: number,
 *   serrate?: number, dew?: boolean, flutter?: number
 * }} o
 */
export function pushBotanicalLeaf(b, pal, o) {
  const ox = o.x ?? 0;
  const oy = o.y ?? 0;
  const oz = o.z ?? 0;
  const eul = new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'XYZ');
  const q = new THREE.Quaternion().setFromEuler(eul);
  const v = new THREE.Vector3();
  const thick = o.thick ?? 0.24;
  const ser = o.serrate ?? 0.14;
  const flut = o.flutter ?? 0.36;

  pushLoftedOrganism(
    b,
    11,
    14,
    (u, _ang, ca, sa) => {
      const env = Math.sin(Math.pow(clamp(u, 0.01, 0.99), 0.72) * Math.PI);
      const tooth = 1 + ser * Math.sin(u * Math.PI * 9) * (0.3 + 0.7 * Math.abs(ca));
      const lx = ca * o.wid * env * tooth;
      const ly = u * o.len;
      const midrib = Math.exp(-ca * ca * 9) * thick * 0.68 * env;
      const curlZ = -u * u * o.len * 0.14;
      const lz = sa * thick * env + (sa > 0 ? midrib : -midrib * 0.4) + curlZ;
      v.set(lx, ly, lz).applyQuaternion(q);
      const isVein = Math.abs(ca) < 0.17 || Math.abs(Math.sin(u * 15 - Math.abs(ca) * 4.2)) < 0.16;
      const baseCol = lerpHex(pal.mintDeep, pal.mintBright, clamp(u * 0.68 + (sa > 0 ? 0.24 : 0.05), 0, 1));
      return {
        x: ox + v.x,
        y: oy + v.y,
        z: oz + v.z,
        color: isVein ? lerpHex(baseCol, pal.melonFlesh, 0.44) : baseCol,
        flex: u * flut,
      };
    },
    { tile: 5, matClass: 4 }
  );

  if (o.dew && pal.mintDew !== undefined) {
    v.set(o.wid * 0.22, o.len * 0.56, thick * 0.96).applyQuaternion(q);
    b.ball(pal.mintDew, 0.22, 1, ox + v.x, oy + v.y, oz + v.z, 0.85, 1.15, 0.7);
  }
}

/**
 * Sculpt a glossy 3D obsidian-ruby Tapioca Boba Pearl osteoderm with caramel rim.
 * @param {Builder} b @param {number} x @param {number} y @param {number} z @param {number} r
 */
export function pushBobaPearl(b, x, y, z, r) {
  b.ball('bobaRuby', r * 1.08, 1, x, y, z);
  b.ball('boba', r, 1, x, y + r * 0.08, z + r * 0.06);
  b.gball(0xffffff, 1.38, r * 0.23, 0, x - r * 0.24, y + r * 0.42, z + r * 0.46);
}

/**
 * Sculpt an organic Curved Chitinous Taro-Reed Siphon Horn along +Y with ribbed cartilage rings & hollow siphon bore
 * (replaces straight plastic drinking-straw cylinders & takeout cup rims!).
 * @param {Builder} b @param {number} x @param {number} y @param {number} z
 * @param {number} r @param {number} len @param {number} [rx=0] @param {number} [rz=0]
 */
export function pushStrawHorn(b, x, y, z, r, len, rx = 0, rz = 0) {
  const pal = /** @type {Record<string, number>} */ (b.pal || {});
  const cRim = pal.cupRim ?? 0xe6c3ff;
  const cDark = pal.strawDark ?? 0x6c28a8;
  const cMid = pal.straw ?? 0xc46eff;
  const tipX = x - Math.sin(rz) * len * 0.52;
  const tipY = y + Math.cos(rx) * len * 0.52;
  const tipZ = z + Math.sin(rx) * len * 0.52 - len * 0.14;
  const baseX = x + Math.sin(rz) * len * 0.48;
  const baseY = y - Math.cos(rx) * len * 0.48;
  const baseZ = z - Math.sin(rx) * len * 0.48;
  pushSweptTube(
    b,
    [
      [baseX, baseY, baseZ],
      [(baseX + tipX) * 0.5, (baseY + tipY) * 0.5 + len * 0.04, (baseZ + tipZ) * 0.5 + len * 0.05],
      [tipX, tipY, tipZ],
    ],
    (u) => r * (1.14 - u * 0.34),
    {
      tubularSegs: 10,
      radialSegs: 9,
      ribFreq: 5,
      ribAmp: 0.06,
      color: (u) => lerpHex(cDark, u > 0.72 ? cRim : cMid, clamp(u * 1.15, 0, 1)),
      tile: 3,
      matClass: 4,
    }
  );
  b.torus(cMid, r * 0.68, r * 0.13, tipX, tipY + 0.02, tipZ, Math.PI * 0.5 + rx, 0, rz, 10);
  b.ball('strawBore', r * 0.44, 1, tipX, tipY + 0.01, tipZ, 1.0, 0.35, 1.0, rx, 0, rz);
}

/**
 * Build an articulated flickering forked reptile/hydra tongue (`tongue` Group).
 * @param {(b: Builder, shadow?: boolean) => THREE.Group} buildChar
 * @param {Record<string, number>} pal
 * @param {number} scale
 * @param {number} tongueHex
 */
export function buildForkedTongue(buildChar, pal, scale, tongueHex) {
  const tongue = new THREE.Group();
  tongue.position.set(0, -0.04 * scale, 0.92 * scale);
  const tb = new Builder(pal);
  pushSweptTube(
    tb,
    [
      [0, 0, 0],
      [0, 0.05 * scale, 0.78 * scale],
      [0, 0.02 * scale, 1.32 * scale],
    ],
    (u) => (0.42 - u * 0.14) * scale,
    { tubularSegs: 7, radialSegs: 7, sx: 1.15, sy: 0.34, color: tongueHex, tile: 16, matClass: 1, flex: 2.6 }
  );
  tb.sym((s) => {
    pushCurvedHorn(tb, {
      pts: [
        [s * 0.08 * scale, 0.02 * scale, 1.24 * scale],
        [s * 0.28 * scale, 0.06 * scale, 1.72 * scale],
        [s * 0.46 * scale, -0.04 * scale, 2.18 * scale],
      ],
      r0: 0.16 * scale,
      r1: 0.03 * scale,
      baseHex: tongueHex,
      tipHex: tongueHex,
    });
  });
  tongue.add(buildChar(tb, false));
  return tongue;
}

/**
 * Build the Banquet Shell's spring-actuated Romaine Lettuce Skirts, Molten Cheddar Drips,
 * Overboil Deck Seams, 3-stage Seeded Brioche Carapace (`carapace`), and Pimento-Olive Dorsal Mast (`spire`).
 *
 * @param {THREE.Group} torso
 * @param {(b: Builder, shadow?: boolean) => THREE.Group} buildChar
 * @param {Record<string, number>} PAL
 * @param {(node: THREE.Object3D, stiffness: number, damping: number, linGain: number, angGain: number) => void} regSpring
 */
export function buildTortoiseBanquetShellExtras(torso, buildChar, PAL, regSpring) {
  const lettuceSkirt = new THREE.Group();
  lettuceSkirt.position.set(0, 3.9, -3.45);
  {
    const lb = new Builder(PAL);
    lb.sym((s) => {
      pushSweptTube(
        lb,
        [
          [s * 3.45, -3.1, 0.35],
          [s * 4.35, -0.95, -0.25],
          [s * 4.22, 1.05, -0.62],
          [s * 4.38, 3.35, -0.35],
        ],
        (u) => 0.72 + Math.sin(u * Math.PI * 6) * 0.22,
        {
          tubularSegs: 16,
          radialSegs: 8,
          sx: 1.45,
          sy: 0.38,
          color: (u) => lerpHex(PAL.lettuceDark, PAL.lettuce, 0.35 + 0.65 * Math.abs(Math.sin(u * 9))),
          tile: 5,
          matClass: 4,
          flex: 0.35,
        }
      );
    });
    pushSweptTube(
      lb,
      [
        [-3.0, 4.05, -0.55],
        [-1.0, 4.85, -0.88],
        [1.0, 4.78, -0.85],
        [3.0, 4.05, -0.55],
      ],
      (u) => 0.68 + Math.sin(u * Math.PI * 5) * 0.2,
      { tubularSegs: 14, radialSegs: 8, sx: 1.35, sy: 0.38, color: PAL.lettuce, tile: 5, matClass: 4, flex: 0.35 }
    );
    lettuceSkirt.add(buildChar(lb, false));
    torso.add(lettuceSkirt);
    regSpring(lettuceSkirt, 68, 7.5, 0.032, 0.35);
  }

  const cheeseDrips = new THREE.Group();
  cheeseDrips.position.set(0, 3.2, -4.18);
  {
    const cb = new Builder(PAL);
    for (const [dx, dy, dz, len] of [
      [-3.15, -1.1, 0.4, 1.85],
      [3.2, -0.75, 0.3, 2.05],
      [-1.95, -2.85, 0.6, 1.65],
      [1.88, -2.75, 0.5, 1.75],
    ]) {
      pushSweptTube(
        cb,
        [
          [dx, dy + 0.5, dz],
          [dx * 1.04, dy - len * 0.5, dz - 0.15],
          [dx * 1.05, dy - len, dz - 0.2],
        ],
        (u) => (u < 0.7 ? 0.38 - u * 0.12 : 0.3 + (u - 0.7) * 0.48),
        { tubularSegs: 8, radialSegs: 8, color: PAL.cheese, tile: 6, matClass: 2, flex: 2.55 }
      );
    }
    cheeseDrips.add(buildChar(cb, false));
    torso.add(cheeseDrips);
    regSpring(cheeseDrips, 52, 6.0, 0.04, 0.42);
  }

  /** @type {THREE.Mesh[]} */
  const deckGlows = [];
  for (let i = 0; i < 3; i++) {
    const gb = new Builder(PAL);
    gb.gcyl('butter', 1.16, 3.05, 3.25, 0.34, 16, 0, 1.75 + i * 2.0, -3.72 - i * 0.16, Math.PI * 0.5, 0, 0);
    const gm = buildChar(gb, false);
    gm.visible = false;
    torso.add(gm);
    deckGlows.push(/** @type {THREE.Mesh} */ (gm.userData.glow));
  }

  // BREAKABLE ZONE 1: Sleek Shield-Vaulted, Split-Top Seeded Artisan Brioche Tortoise Carapace (`carapace`)
  const carapaceIntact = new THREE.Group();
  {
    const b = new Builder(PAL);
    pushArtisanLoafDome(b, {
      x: 0,
      y: 3.92,
      z: -5.22,
      w: 8.15,
      h: 9.75,
      d: 1.48,
      rx: Math.PI - 0.14,
      dome: 0.84,
      scallopAmp: 0.068,
      splitTop: true,
      crustHex: PAL.crust,
      toastHex: PAL.toast,
      crumbHex: PAL.crumb,
      crownHex: PAL.crown,
    });
    // Exact outer surface Z of the vaulted brioche carapace (`rx = Math.PI - 0.14`, hugging dome slope flush to the rim!)
    /** @param {number} sx @param {number} sy */
    const loafOuterZ = (sx, sy) => {
      const rN = clamp(Math.hypot(sx / 3.9, (sy - 3.92) / 4.7), 0, 0.92);
      const domeH = 0.56 + 1.44 * Math.pow(Math.cos(rN * Math.PI * 0.48), 1.48);
      return -5.22 - (sy - 3.92) * 0.1395 - domeH * 0.9902;
    };
    const seedCoords = [
      [-2.15, 6.15], [2.18, 6.08], [-2.55, 4.15], [2.55, 4.25], [-1.95, 1.85], [2.02, 1.92],
      [0, 6.72], [0, 1.45], [-1.35, 5.42], [1.38, 5.32], [-1.42, 2.75], [1.44, 2.65],
      [-0.75, 6.18], [0.82, 6.12], [-2.05, 5.15], [2.05, 3.05], [-0.88, 1.95], [0.92, 2.02],
    ];
    for (const [sx, sy] of seedCoords) {
      b.ball('seed', 0.24, 0, sx, sy, loafOuterZ(sx, sy) + 0.04, 1.48, 0.82, 0.56, 0, 0, (sx * 0.18) % 0.8);
    }
    // Sculpted Heat-Slumped Melted Butter Pat & Warm Golden Cascade Drips melted flush into outer brioche apex!
    pushOrganicButterPat(b, {
      x: 0,
      y: 4.35,
      z: loafOuterZ(0, 4.35) + 0.12,
      r: 1.2,
      thick: 0.44,
      rx: -Math.PI * 0.5 - 0.14,
      ry: 0.35,
      butterHex: PAL.cheese,
      richHex: PAL.toast,
    });
    pushVascularVein(b, {
      pts: [
        [0.3, 4.05, loafOuterZ(0.3, 4.05) + 0.08],
        [1.06, 2.85, loafOuterZ(1.06, 2.85) + 0.08],
        [1.62, 1.72, loafOuterZ(1.62, 1.72) + 0.08],
      ],
      r0: 0.24,
      r1: 0.11,
      baseHex: PAL.toast,
      pulseHex: PAL.cheese,
      glow: 0.14,
    });
    pushVascularVein(b, {
      pts: [
        [-0.3, 4.0, loafOuterZ(-0.3, 4.0) + 0.08],
        [-1.02, 2.78, loafOuterZ(-1.02, 2.78) + 0.08],
        [-1.58, 1.68, loafOuterZ(-1.58, 1.68) + 0.08],
      ],
      r0: 0.22,
      r1: 0.1,
      baseHex: PAL.toast,
      pulseHex: PAL.cheese,
      glow: 0.14,
    });
    pushTortoiseHeadAndSandwichDetail(b, PAL, 'sandwich');
    carapaceIntact.add(buildChar(b, true));
  }
  torso.add(carapaceIntact);

  const carapaceDamaged = new THREE.Group();
  {
    const b = new Builder(PAL);
    pushSweptTube(
      b,
      [[-1.95, 3.7, -6.3], [-0.35, 5.0, -6.44], [1.7, 6.1, -6.28]],
      (u) => 0.32 * Math.sin(clamp(u, 0.05, 0.95) * Math.PI),
      { tubularSegs: 9, radialSegs: 7, color: PAL.charCrumb, tile: 1, matClass: 5 }
    );
    pushSweptTube(
      b,
      [[-1.45, 4.0, -6.24], [0.4, 3.1, -6.22], [1.95, 2.05, -6.02]],
      (u) => 0.28 * Math.sin(clamp(u, 0.05, 0.95) * Math.PI),
      { tubularSegs: 9, radialSegs: 7, color: PAL.charCrumb, tile: 1, matClass: 5 }
    );
    pushVascularVein(b, {
      pts: [[-1.7, 3.9, -6.36], [-0.35, 5.0, -6.48], [1.45, 5.9, -6.32]],
      r0: 0.22,
      r1: 0.14,
      baseHex: PAL.boilSeam,
      pulseHex: PAL.butter,
      glow: 1.65,
    });
    carapaceDamaged.add(buildChar(b, false));
  }
  carapaceDamaged.visible = false;
  torso.add(carapaceDamaged);

  const carapaceBroken = new THREE.Group();
  {
    const b = new Builder(PAL);
    pushArtisanLoafDome(b, {
      x: 0,
      y: 4.1,
      z: -5.12,
      w: 6.1,
      h: 7.35,
      d: 0.8,
      rx: Math.PI - 0.14,
      dome: 0.22,
      scallopAmp: 0.12,
      crustHex: PAL.charCrumb,
      toastHex: PAL.crust,
      crumbHex: PAL.charCrumb,
    });
    for (const [sx, sy, rot] of [[-2.15, 5.6, 0.25], [2.1, 2.2, -0.3], [-1.95, 2.1, 0.4]]) {
      pushOrganicScute(b, {
        x: sx,
        y: sy,
        z: -5.42,
        w: 2.0,
        h: 2.8,
        d: 1.05,
        rz: rot,
        baseHex: PAL.charCrumb,
        ridgeHex: PAL.crust,
      });
    }
    b.flex(2.85).gball('cheese', 1.5, 2.05, 2, 0, 4.1, -5.52, 0.88, 1.02, 0.35).flex(0);
    carapaceBroken.add(buildChar(b, false));
  }
  carapaceBroken.visible = false;
  torso.add(carapaceBroken);

  // BREAKABLE ZONE 2: Living Heirloom-Tomato & Toasted-Brioche Neural Horn Crest (`spire`)
  const spireIntact = new THREE.Group();
  {
    const b = new Builder(PAL);
    pushOrganicScute(b, {
      x: 0,
      y: 7.05,
      z: -3.25,
      w: 2.45,
      h: 2.25,
      d: 2.85,
      rx: 0.28,
      keel: 0.46,
      baseHex: PAL.crust,
      ridgeHex: PAL.toast,
    });
    pushCurvedHorn(b, {
      pts: [
        [0, 7.15, -4.05],
        [0, 9.45, -4.88],
        [0, 11.65, -5.85],
      ],
      r0: 1.08,
      r1: 0.18,
      baseHex: PAL.crust,
      tipHex: PAL.crown,
      keel: 0.44,
    });
    b.sym((s) => {
      pushCurvedHorn(b, {
        pts: [
          [s * 0.98, 6.95, -3.95],
          [s * 1.48, 8.45, -4.65],
          [s * 1.82, 9.85, -5.35],
        ],
        r0: 0.62,
        r1: 0.12,
        baseHex: PAL.shellRim,
        tipHex: PAL.toast,
        keel: 0.38,
      });
      b.ball('tomato', 0.82, 1, s * 0.68, 8.05, -4.55, 0.82, 1.15, 0.92);
    });
    b.gball('butter', 1.25, 0.62, 1, 0, 7.85, -4.45, 1.05, 0.72, 0.98);
    pushTortoiseHeadAndSandwichDetail(b, PAL, 'spireOlive');
    spireIntact.add(buildChar(b, false));

    const frondPivot = new THREE.Group();
    frondPivot.position.set(0, 9.65, -5.05);
    const fb = new Builder(PAL);
    for (const [fx, fy] of [
      [0, 0.25],
      [0.45, -0.15],
      [-0.45, -0.15],
    ]) {
      pushSweptTube(
        fb,
        [
          [fx * 0.4, fy * 0.4, 0],
          [fx * 0.9, fy + 0.75, -1.35],
          [fx * 1.2, fy + 1.25, -2.65],
        ],
        (u) => Math.sin(clamp(u, 0.08, 0.96) * Math.PI) * 0.68,
        {
          tubularSegs: 9,
          radialSegs: 7,
          sx: 1.35,
          sy: 0.32,
          color: (u) => lerpHex(PAL.lettuceDark, PAL.lettuce, clamp(u * 0.85 + 0.2, 0, 1)),
          tile: 5,
          matClass: 4,
          flex: (u) => u * 0.48,
        }
      );
    }
    frondPivot.add(buildChar(fb, false));
    spireIntact.add(frondPivot);
    regSpring(frondPivot, 48, 5.2, 0.04, 0.52);
  }
  torso.add(spireIntact);

  const spireDamaged = new THREE.Group();
  {
    const b = new Builder(PAL);
    pushCurvedHorn(b, {
      pts: [[0.08, 7.9, -4.45], [0.22, 8.95, -4.85], [0.32, 9.9, -5.22]],
      r0: 0.34,
      r1: 0.09,
      baseHex: PAL.charCrumb,
      tipHex: PAL.boilSeam,
    });
    pushVascularVein(b, {
      pts: [[-0.82, 7.25, -4.18], [0, 8.2, -4.65], [0.78, 9.1, -5.05]],
      r0: 0.2,
      r1: 0.11,
      baseHex: PAL.boilSeam,
      pulseHex: PAL.cheese,
      glow: 1.65,
    });
    spireDamaged.add(buildChar(b, false));
  }
  spireDamaged.visible = false;
  torso.add(spireDamaged);

  const spireBroken = new THREE.Group();
  {
    const b = new Builder(PAL);
    pushOrganicScute(b, {
      x: 0,
      y: 7.05,
      z: -3.25,
      w: 2.25,
      h: 1.65,
      d: 2.45,
      rx: 0.28,
      baseHex: PAL.charCrumb,
      ridgeHex: PAL.crust,
    });
    b.sym((s) => {
      pushCurvedHorn(b, {
        pts: [[s * 0.72, 7.05, -3.98], [s * 0.96, 7.68, -4.34], [s * 1.12, 8.15, -4.55]],
        r0: 0.44,
        r1: 0.14,
        baseHex: PAL.charCrumb,
        tipHex: PAL.crust,
      });
      b.gball('cheese', 1.45, 0.34, 1, s * 0.56, 7.45, -4.22);
    });
    b.gball('butter', 1.35, 0.58, 1, 0, 7.55, -4.25);
    spireBroken.add(buildChar(b, false));
  }
  spireBroken.visible = false;
  torso.add(spireBroken);

  return {
    deckGlows,
    carapace: { intact: carapaceIntact, damaged: carapaceDamaged, broken: carapaceBroken },
    spire: { intact: spireIntact, damaged: spireDamaged, broken: spireBroken },
  };
}

/**
 * Build one 3-stage Serrated Honeydew-Melon Raptorial Scythe Blade (`scIn`, `scDm`, `scBr`)
 * with curved hollow-ground shark-tooth serrations (eliminates 4-sided pyramid cones!).
 *
 * @param {THREE.Group} forearm
 * @param {(b: Builder, shadow?: boolean) => THREE.Group} buildChar
 * @param {Record<string, number>} PAL
 * @param {1 | -1} side
 */
export function buildMantisScytheMeshes(forearm, buildChar, PAL, side) {
  const scIn = new THREE.Group();
  {
    const sb = new Builder(PAL);
    pushSweptTube(
      sb,
      [
        [side * 0.56, 1.25, 0.55],
        [side * 0.72, -0.85, 2.48],
        [side * 0.62, -3.45, 3.05],
        [side * 0.42, -5.95, 2.15],
        [side * 0.2, -7.75, 0.65],
      ],
      (u) => (1 - Math.pow(u, 1.62) * 0.82) * 1.04,
      {
        tubularSegs: 16,
        radialSegs: 10,
        sx: 0.48,
        sy: 1.28,
        color: (u, sa) => (sa > 0.16 ? PAL.melonCore : lerpHex(PAL.limeBright, PAL.melonFlesh, clamp(0.82 - u * 0.32, 0, 1))),
        tile: 5,
        matClass: 4,
      }
    );
    pushSweptTube(
      sb,
      [
        [side * 0.48, 0.75, 0.2],
        [side * 0.58, -1.25, 1.65],
        [side * 0.48, -3.55, 2.08],
        [side * 0.3, -5.75, 1.32],
        [side * 0.14, -7.6, 0.38],
      ],
      (u) => (1 - Math.pow(u, 1.52) * 0.84) * 0.84,
      {
        tubularSegs: 14,
        radialSegs: 8,
        sx: 0.42,
        sy: 1.22,
        color: (u) => lerpHex(PAL.rindDeep, PAL.rindMid, clamp(0.25 + u * 0.55, 0, 1)),
        tile: 15,
        matClass: 4,
      }
    );
    pushMantisFaceAndScytheDetail(sb, PAL, 'scythe', side);
    // Curved rind hilt spur + 5 hollow-ground curved shark-tooth serrations!
    pushCurvedHorn(sb, {
      pts: [
        [side * 0.55, 1.15, 0.48],
        [side * 0.68, 1.85, 0.78],
        [side * 0.76, 2.52, 1.02],
      ],
      r0: 0.52,
      baseHex: PAL.rindMid,
      tipHex: PAL.limeBright,
      keel: 0.34,
    });
    const toothY = [-0.95, -2.25, -3.65, -5.05, -6.35];
    const toothZ = [1.45, 1.88, 1.92, 1.48, 0.88];
    for (let t = 0; t < 5; t++) {
      const tx = side * (0.46 - t * 0.05);
      const ty = toothY[t];
      const tz = toothZ[t];
      const len = 1.48 - t * 0.1;
      pushCurvedHorn(sb, {
        pts: [
          [tx, ty + 0.18, tz],
          [tx * 0.96, ty - 0.22, tz - len * 0.55],
          [tx * 0.92, ty - 0.62, tz - len],
        ],
        r0: 0.42 - t * 0.032,
        r1: 0.05,
        baseHex: t % 2 === 0 ? PAL.rindMid : PAL.mintMid,
        tipHex: PAL.claw,
        keel: 0.36,
        sx: 0.52,
        sy: 1.24,
      });
    }
    scIn.add(buildChar(sb, true));
  }
  forearm.add(scIn);

  const scDm = new THREE.Group();
  {
    const db = new Builder(PAL);
    pushVascularVein(db, {
      pts: [[side * 0.56, -0.65, 1.55], [side * 0.62, -2.45, 2.05], [side * 0.48, -4.25, 1.75]],
      r0: 0.22,
      r1: 0.12,
      baseHex: PAL.mintBright,
      pulseHex: PAL.acidSap,
      glow: 1.85,
    });
    scDm.add(buildChar(db, false));
  }
  scDm.visible = false;
  forearm.add(scDm);

  const scBr = new THREE.Group();
  {
    const bb = new Builder(PAL);
    pushCurvedHorn(bb, {
      pts: [
        [side * 0.48, 0.15, 0.72],
        [side * 0.52, -0.85, 1.18],
        [side * 0.46, -1.95, 1.32],
      ],
      r0: 0.58,
      r1: 0.14,
      baseHex: PAL.rindMid,
      tipHex: PAL.melonFlesh,
    });
    bb.gball('acidSap', 1.75, 0.46, 1, side * 0.46, -2.25, 1.22);
    scBr.add(buildChar(bb, false));
  }
  scBr.visible = false;
  forearm.add(scBr);

  return { scIn, scDm, scBr };
}
