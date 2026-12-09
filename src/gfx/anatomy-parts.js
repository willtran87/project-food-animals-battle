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
import { pushCurvedHorn } from './anatomy.js';
import {
  pushArtisanLoafDome,
  pushDrapedMeltedCheese,
  pushGlandBlister,
  pushOrganicButterPat,
  pushVascularVein,
} from './culinary-sculpt.js';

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
    // Thenar thumb muscle mound + curved keeled opposable grapple thumb talon
    b.ball(o.topHex, o.palmRx * 0.42, 1, -s * o.palmRx * 0.72, -0.18, 0.24, 0.95, 0.85, 1.1);
    pushCurvedHorn(b, {
      pts: [
        [-s * o.palmRx * 0.78, -0.2, 0.26],
        [-s * o.palmRx * 1.04, -0.92, 0.82],
        [-s * o.palmRx * 0.82, -1.52, 0.96],
      ],
      r0: 0.42,
      r1: 0.08,
      baseHex: o.thumbBaseHex,
      tipHex: o.clawTipHex,
      keel: 0.24,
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
    for (let i = 0; i < nF; i++) {
      const fx = (i - (nF - 1) * 0.5) * spread;
      cb.ball(o.topHex, 0.38, 1, fx, 0.04, 0.04, 0.95, 0.82, 1.08);
      pushCurvedHorn(cb, {
        pts: [
          [fx, 0, 0],
          [fx * 1.06, -cLen * 0.52, 0.62],
          [fx * 0.98, -cLen, cZ],
        ],
        r0: 0.42,
        r1: 0.07,
        baseHex: o.fingerBaseHex,
        tipHex: o.clawTipHex,
        keel: 0.26,
      });
    }
    clawBank.add(buildChar(cb, false));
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
    { tile: 5, matClass: 5 }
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
}

/**
 * Sculpt a hollow beveled purple Boba-Straw horn along +Y.
 * @param {Builder} b @param {number} x @param {number} y @param {number} z
 * @param {number} r @param {number} len @param {number} [rx=0] @param {number} [rz=0]
 */
export function pushStrawHorn(b, x, y, z, r, len, rx = 0, rz = 0) {
  b.cyl('straw', r, r * 0.96, len, 10, x, y, z, rx, 0, rz);
  b.torus(
    'cupRim',
    r * 0.94,
    r * 0.16,
    x - Math.sin(rz) * len * 0.48,
    y + Math.cos(rx) * len * 0.48,
    z + Math.sin(rx) * len * 0.48,
    Math.PI / 2 + rx,
    0,
    rz,
    10
  );
  b.cyl(
    'strawBore',
    r * 0.62,
    r * 0.6,
    0.28,
    8,
    x - Math.sin(rz) * len * 0.49,
    y + Math.cos(rx) * len * 0.49,
    z + Math.sin(rx) * len * 0.49,
    rx,
    0,
    rz
  );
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
  lettuceSkirt.position.set(0, 3.4, -3.8);
  {
    const lb = new Builder(PAL);
    lb.sym((s) => {
      pushSweptTube(
        lb,
        [
          [s * 3.7, -2.8, 0.3],
          [s * 5.05, -0.95, -0.25],
          [s * 4.85, 0.95, -0.68],
          [s * 5.15, 2.95, -0.35],
        ],
        (u) => 0.82 + Math.sin(u * Math.PI * 6) * 0.25,
        {
          tubularSegs: 16,
          radialSegs: 8,
          sx: 1.5,
          sy: 0.4,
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
        [-3.8, 3.75, -0.6],
        [-1.3, 4.55, -0.95],
        [1.3, 4.45, -0.9],
        [3.8, 3.75, -0.6],
      ],
      (u) => 0.78 + Math.sin(u * Math.PI * 5) * 0.24,
      { tubularSegs: 14, radialSegs: 8, sx: 1.35, sy: 0.4, color: PAL.lettuce, tile: 5, matClass: 4, flex: 0.35 }
    );
    lettuceSkirt.add(buildChar(lb, false));
    torso.add(lettuceSkirt);
    regSpring(lettuceSkirt, 68, 7.5, 0.032, 0.35);
  }

  const cheeseDrips = new THREE.Group();
  cheeseDrips.position.set(0, 2.8, -4.6);
  {
    const cb = new Builder(PAL);
    for (const [dx, dy, dz, len] of [
      [-4.0, -1.1, 0.4, 1.85],
      [4.1, -0.75, 0.3, 2.05],
      [-2.5, -2.85, 0.6, 1.65],
      [2.35, -2.75, 0.5, 1.75],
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
    gb.gbox('butter', 1.85, 8.6, 0.85, 2.4, 0, 1.35 + i * 2.1, -4.1 - i * 0.2);
    const gm = buildChar(gb, false);
    gm.visible = false;
    torso.add(gm);
    deckGlows.push(/** @type {THREE.Mesh} */ (gm.userData.glow));
  }

  // BREAKABLE ZONE 1: Vaulted, Split-Top Seeded Artisan Brioche Tortoise Carapace Dome (`carapace`, ZERO `rbox` slabs!)
  const carapaceIntact = new THREE.Group();
  {
    const b = new Builder(PAL);
    pushArtisanLoafDome(b, {
      x: 0,
      y: 3.62,
      z: -5.65,
      w: 8.95,
      h: 7.95,
      d: 1.48,
      rx: Math.PI - 0.14,
      dome: 0.82,
      scallopAmp: 0.065,
      splitTop: true,
      crustHex: PAL.crust,
      toastHex: PAL.toast,
      crumbHex: PAL.crumb,
      crownHex: PAL.crown,
    });
    const seedCoords = [
      [-2.4, 5.7], [2.5, 5.6], [-2.9, 3.6], [2.9, 3.8], [-2.1, 1.6], [2.2, 1.7],
      [0, 6.05], [0, 1.4], [-1.3, 4.7], [1.4, 2.5],
    ];
    for (const [sx, sy] of seedCoords) {
      b.ball('seed', 0.22, 0, sx, sy, -6.92 - (sy - 3.6) * 0.14, 1.35, 0.72, 0.62);
    }
    // Heat-slumped, scalloped golden Butter Medallion + radial simmering butter veins!
    pushOrganicButterPat(b, {
      x: 0,
      y: 3.88,
      z: -7.02,
      r: 1.75,
      thick: 0.78,
      rx: -Math.PI * 0.5 - 0.14,
      ry: 0.35,
      butterHex: PAL.butter,
      richHex: PAL.cheese,
    });
    pushVascularVein(b, {
      pts: [[0.35, 3.55, -7.05], [1.35, 2.35, -6.92], [2.15, 1.25, -6.55]],
      r0: 0.36,
      r1: 0.18,
      baseHex: PAL.cheese,
      pulseHex: PAL.butter,
      glow: 1.25,
    });
    pushVascularVein(b, {
      pts: [[-0.35, 3.5, -7.02], [-1.28, 2.25, -6.88], [-1.95, 1.15, -6.48]],
      r0: 0.34,
      r1: 0.16,
      baseHex: PAL.cheese,
      pulseHex: PAL.butter,
      glow: 1.25,
    });
    carapaceIntact.add(buildChar(b, true));
  }
  torso.add(carapaceIntact);

  const carapaceDamaged = new THREE.Group();
  {
    const b = new Builder(PAL);
    b.rbox('charCrumb', 5.2, 0.48, 0.55, -0.4, 4.6, -6.92, 0.12, -0.14, 0, 0.62);
    b.rbox('charCrumb', 4.6, 0.44, 0.55, 0.5, 2.8, -6.72, 0.12, -0.14, 0, -0.48);
    b.gbox('boilSeam', 1.65, 4.4, 0.26, 0.62, -0.4, 4.6, -6.96, -0.14, 0, 0.62);
    carapaceDamaged.add(buildChar(b, false));
  }
  carapaceDamaged.visible = false;
  torso.add(carapaceDamaged);

  const carapaceBroken = new THREE.Group();
  {
    const b = new Builder(PAL);
    b.rbox('charCrumb', 7.5, 6.5, 0.88, 0, 3.6, -5.75, 0.25, -0.14, 0, 0);
    b.rbox('crust', 2.6, 3.2, 1.3, -2.85, 5.25, -5.95, 0.22, -0.2, 0.15, 0.25);
    b.rbox('crust', 2.7, 3.0, 1.3, 2.75, 1.9, -5.7, 0.22, -0.1, -0.2, -0.3);
    b.gbox('cheese', 1.6, 5.0, 4.5, 0.58, 0, 3.6, -5.98, -0.14, 0, 0);
    carapaceBroken.add(buildChar(b, false));
  }
  carapaceBroken.visible = false;
  torso.add(carapaceBroken);

  // BREAKABLE ZONE 2: Pimento-Olive Dorsal Skewer Mast (`spire`)
  const spireIntact = new THREE.Group();
  {
    const b = new Builder(PAL);
    b.cyl('crust', 0.88, 1.22, 0.9, 10, 0, 6.65, -4.95, -0.24, 0, 0);
    b.gball('butter', 1.3, 0.78, 1, 0, 6.98, -5.05, 1.25, 0.55, 1.25);
    b.cyl('wood', 0.18, 0.38, 7.6, 10, 0, 8.4, -5.35, -0.24, 0, 0);
    b.ball('olive', 1.48, 2, 0, 8.75, -5.45, 1.0, 1.28, 1.0);
    b.cyl('tomato', 0.54, 0.54, 0.72, 10, 0, 9.55, -4.62, Math.PI / 2 - 0.24, 0, 0);
    b.torus('seed', 0.48, 0.16, 0, 10.35, -5.82, Math.PI / 2 - 0.24, 0, 0, 10);
    spireIntact.add(buildChar(b, false));

    const flagPivot = new THREE.Group();
    flagPivot.position.set(0, 10.9, -5.96);
    const fb = new Builder(PAL);
    for (const fy of [0.22, -0.22]) {
      pushSweptTube(
        fb,
        [
          [0, fy * 0.4, 0],
          [0.14, fy * 0.85, -1.45],
          [-0.1, fy * 1.25, -2.95],
        ],
        (u) => (1 - u * 0.72) * 0.52,
        { tubularSegs: 10, radialSegs: 6, sx: 0.18, sy: 1.05, color: PAL.flagRed, tile: 4, matClass: 4, flex: (u) => u * 0.55 }
      );
    }
    flagPivot.add(buildChar(fb, false));
    spireIntact.add(flagPivot);
    regSpring(flagPivot, 42, 4.5, 0.05, 0.65);
  }
  torso.add(spireIntact);

  const spireDamaged = new THREE.Group();
  {
    const b = new Builder(PAL);
    b.rbox('charCrumb', 0.55, 1.9, 0.55, 0.22, 8.4, -5.3, 0.1, -0.24, 0, 0.35);
    spireDamaged.add(buildChar(b, false));
  }
  spireDamaged.visible = false;
  torso.add(spireDamaged);

  const spireBroken = new THREE.Group();
  {
    const b = new Builder(PAL);
    b.cyl('crust', 0.88, 1.22, 0.9, 10, 0, 6.65, -4.95, -0.24, 0, 0);
    b.cyl('wood', 0.28, 0.38, 1.85, 8, 0, 7.2, -5.08, -0.24, 0, 0);
    pushCurvedHorn(b, {
      pts: [[0, 7.9, -5.22], [0.06, 8.35, -5.3], [0.12, 8.75, -5.38]],
      r0: 0.28,
      baseHex: PAL.wood,
      tipHex: PAL.crumb,
    });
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
 * Build the Boba Basilisk's 3-stage Dorsal Bubble-Tea Cauldron (`cauldron`), including the
 * churning cheese-foam blister organ (`cauldronFoam`) and recoiling purple straw spire (`strawOrgan`).
 *
 * @param {THREE.Group} cauldronPivot
 * @param {(b: Builder, shadow?: boolean) => THREE.Group} buildChar
 * @param {Record<string, number>} PAL
 */
export function buildBasiliskCauldronMeshes(cauldronPivot, buildChar, PAL) {
  const cauldronIntact = new THREE.Group();
  const cauldronFoam = new THREE.Group();
  const strawOrgan = new THREE.Group();
  {
    const b = new Builder(PAL);
    // Organic Taro-Scale & Golden Dragon-Cartilage Bio-Calyx Saddle (replaces flat bolted-on cup!)
    addJointBulb(b, { x: 0, y: 0.25, z: 0.35, rx: 2.68, ry: 1.38, rz: 2.48, topHex: PAL.taroMid, botHex: PAL.taroDeep, ruffAmp: 0.08 });

    // Ribbed organic Bio-Calyx Vessel with pulsing vascular milk-tea flutes!
    pushLoftedOrganism(
      b,
      16,
      24,
      (u, ang, ca, sa) => {
        const y = 0.52 + u * 4.28;
        const flute = 1 + 0.075 * Math.cos(ang * 8) * Math.sin(u * Math.PI);
        const bulge = Math.sin(u * Math.PI) * 0.24;
        const r = (2.22 + u * 0.82 + bulge) * flute;
        const isRib = Math.cos(ang * 8) > 0.72 && u < 0.76;
        const col = isRib
          ? lerpHex(PAL.taroDeep, PAL.goldFin, clamp(u * 0.85 + 0.15, 0, 1))
          : u < 0.34
            ? lerpHex(PAL.taroDeep, PAL.cupTea, u * 2.2)
            : u < 0.86
              ? lerpHex(PAL.cupTea, PAL.taroLight, (u - 0.34) * 1.4)
              : PAL.foam;
        return { x: ca * r, y, z: sa * r - 0.55, color: col, flex: isRib ? 1.35 : 2.32 };
      },
      { tile: 14, matClass: 4 }
    );

    // 6 Curved Golden Dragon-Cartilage Buttress Ribs cradling the Bio-Calyx into the dorsal spine!
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.25;
      const sx = Math.sin(a);
      const cz = Math.cos(a);
      pushCurvedHorn(b, {
        pts: [
          [sx * 2.45, 0.35, cz * 2.45 - 0.48],
          [sx * 2.75, 2.25, cz * 2.75 - 0.55],
          [sx * 3.12, 4.55, cz * 3.12 - 0.55],
        ],
        r0: 0.32,
        r1: 0.12,
        baseHex: PAL.goldDark,
        tipHex: PAL.goldFin,
      });
    }

    // Embedded dermal Tapioca Gland Blisters around the lower bio-calyx wall!
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const row = i % 2;
      const rCup = 2.38 + row * 0.18;
      pushGlandBlister(b, {
        x: Math.sin(a) * rCup,
        y: 1.25 + row * 0.72,
        z: Math.cos(a) * rCup - 0.55,
        nx: Math.sin(a),
        ny: 0.15,
        nz: Math.cos(a),
        r: 0.42,
        rimHex: PAL.taroMid,
        sacHex: PAL.bobaRuby,
        coreHex: PAL.boba,
      });
    }
    b.torus('goldFin', 3.08, 0.26, 0, 4.82, -0.55, Math.PI / 2, 0, 0, 20);
    cauldronIntact.add(buildChar(b, true));

    cauldronFoam.position.set(0, 4.75, -0.55);
    const fb = new Builder(PAL);
    pushLoftedOrganism(
      fb,
      12,
      20,
      (u, ang, ca, sa) => {
        const swirl = ang + u * 1.4;
        const y = Math.sin(u * Math.PI * 0.5) * 1.48 + 0.08 * Math.cos(swirl * 5) * (1 - u);
        const r = (1 - u * 0.88) * (2.98 + 0.16 * Math.cos(swirl * 7));
        return {
          x: ca * r,
          y,
          z: sa * r,
          color: lerpHex(PAL.cream, PAL.foam, clamp(u + 0.25, 0, 1)),
          flex: 2.38 + u * 0.48,
        };
      },
      { tile: 1, matClass: 4 }
    );
    fb.flex(2.75);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const len = 0.75 + (i % 3) * 0.36;
      fb.ball('foam', 0.42, 1, Math.sin(a) * 3.05, -0.2 - len * 0.5, Math.cos(a) * 3.05, 0.85, 1.55 + (i % 2) * 0.4, 0.85);
    }
    pushBobaPearl(fb, -1.15, 0.82, 0.75, 0.42);
    pushBobaPearl(fb, 1.25, 0.74, -0.65, 0.38);
    fb.flex(0);
    cauldronFoam.add(buildChar(fb, false));
    cauldronIntact.add(cauldronFoam);

    strawOrgan.position.set(0.35, 6.45, -0.82);
    const sb = new Builder(PAL);
    sb.flex(2.7);
    pushStrawHorn(sb, 0, 0, 0, 0.68, 3.55, -0.18, -0.16);
    sb.flex(0);
    strawOrgan.add(buildChar(sb, false));
    cauldronIntact.add(strawOrgan);
  }
  cauldronPivot.add(cauldronIntact);

  const cauldronDamaged = new THREE.Group();
  {
    const db = new Builder(PAL);
    db.gbox('boilCore', 1.75, 0.36, 3.6, 0.45, 1.85, 2.75, -2.55, 0, 0.5, 0.24);
    db.gbox('boilCore', 1.75, 0.36, 3.4, 0.45, -1.75, 2.65, -2.65, 0, -0.5, -0.28);
    cauldronDamaged.add(buildChar(db, false));
  }
  cauldronDamaged.visible = false;
  cauldronPivot.add(cauldronDamaged);

  const cauldronBroken = new THREE.Group();
  {
    const bb = new Builder(PAL);
    addJointBulb(bb, { x: 0, y: 0.25, z: 0.35, rx: 2.55, ry: 1.25, rz: 2.35, topHex: PAL.taroMid, botHex: PAL.taroDeep, ruffAmp: 0.06 });
    bb.torus('goldDark', 2.45, 0.34, 0, 0.65, -0.45, Math.PI / 2, 0, 0, 16);
    bb.cyl('syrup', 2.35, 2.18, 1.15, 14, 0, 1.15, -0.55);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      pushCurvedHorn(bb, {
        pts: [
          [Math.sin(a) * 2.15, 1.55, Math.cos(a) * 2.15 - 0.55],
          [Math.sin(a) * 2.25, 2.15, Math.cos(a) * 2.25 - 0.55],
          [Math.sin(a) * 2.32, 2.75, Math.cos(a) * 2.32 - 0.55],
        ],
        r0: 0.52,
        baseHex: PAL.taroDeep,
        tipHex: PAL.cupTea,
      });
      pushBobaPearl(bb, Math.sin(a + 0.4) * 1.4, 1.78, Math.cos(a + 0.4) * 1.4 - 0.55, 0.46);
    }
    cauldronBroken.add(buildChar(bb, false));
  }
  cauldronBroken.visible = false;
  cauldronPivot.add(cauldronBroken);

  return {
    cauldron: { intact: cauldronIntact, damaged: cauldronDamaged, broken: cauldronBroken },
    cauldronFoam,
    strawOrgan,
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
        color: (u, sa) => (sa > 0.12 ? PAL.melonCore : lerpHex(PAL.limeBright, PAL.melonFlesh, clamp(0.78 - u * 0.35, 0, 1))),
        tile: 14,
        matClass: 6,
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
      (u) => (1 - Math.pow(u, 1.52) * 0.84) * 0.78,
      {
        tubularSegs: 14,
        radialSegs: 8,
        sx: 0.36,
        sy: 1.18,
        color: (u) => lerpHex(PAL.rindDeep, PAL.mintBright, clamp(0.32 + u * 0.55, 0, 1)),
        tile: 14,
        matClass: 6,
      }
    );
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
    db.gbox('acidSap', 1.9, 0.32, 3.8, 0.55, side * 0.58, -2.4, 1.85, 0.16, 0, 0);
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
