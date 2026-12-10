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
  b.ball('strawBore', r * 0.52, 1, tipX, tipY + 0.04, tipZ, 1.0, 0.45, 1.0, rx, 0, rz);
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
    gb.gcyl('butter', 1.85, 4.1, 4.3, 0.88, 16, 0, 1.35 + i * 2.1, -4.1 - i * 0.2, Math.PI * 0.5, 0, 0);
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
    // Jagged charred sourdough fracture fissures leaking glowing molten butter (zero `rbox` / `gbox`!)
    pushSweptTube(
      b,
      [[-2.5, 3.3, -6.82], [-0.4, 4.6, -6.96], [2.1, 5.7, -6.78]],
      (u) => 0.34 * Math.sin(clamp(u, 0.05, 0.95) * Math.PI),
      { tubularSegs: 9, radialSegs: 7, color: PAL.charCrumb, tile: 1, matClass: 5 }
    );
    pushSweptTube(
      b,
      [[-1.8, 3.6, -6.75], [0.5, 2.8, -6.74], [2.5, 1.8, -6.52]],
      (u) => 0.3 * Math.sin(clamp(u, 0.05, 0.95) * Math.PI),
      { tubularSegs: 9, radialSegs: 7, color: PAL.charCrumb, tile: 1, matClass: 5 }
    );
    pushVascularVein(b, {
      pts: [[-2.1, 3.5, -6.88], [-0.4, 4.6, -7.02], [1.8, 5.5, -6.84]],
      r0: 0.24,
      r1: 0.16,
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
    // Torn blistered crumb crater + ragged crust rim shards + exposed bubbling molten-cheddar boiler core!
    pushArtisanLoafDome(b, {
      x: 0,
      y: 3.6,
      z: -5.55,
      w: 7.8,
      h: 6.8,
      d: 0.85,
      rx: Math.PI - 0.14,
      dome: 0.22,
      scallopAmp: 0.12,
      crustHex: PAL.charCrumb,
      toastHex: PAL.crust,
      crumbHex: PAL.charCrumb,
    });
    for (const [sx, sy, rot] of [[-2.85, 5.2, 0.25], [2.75, 1.9, -0.3], [-2.5, 1.8, 0.4]]) {
      pushOrganicScute(b, {
        x: sx,
        y: sy,
        z: -5.85,
        w: 2.5,
        h: 2.9,
        d: 1.15,
        rz: rot,
        baseHex: PAL.charCrumb,
        ridgeHex: PAL.crust,
      });
    }
    b.flex(2.85).gball('cheese', 1.6, 2.45, 2, 0, 3.6, -5.95, 1.02, 0.92, 0.35).flex(0);
    carapaceBroken.add(buildChar(b, false));
  }
  carapaceBroken.visible = false;
  torso.add(carapaceBroken);

  // BREAKABLE ZONE 2: Living Heirloom-Tomato & Toasted-Brioche Neural Horn Crest (`spire`, ZERO human toothpicks or paper flags!)
  const spireIntact = new THREE.Group();
  {
    const b = new Builder(PAL);
    // Fused brioche-keratin dorsal saddle overlapping `torso` cleanly (`0.000u` attachment gap!)
    pushOrganicScute(b, {
      x: 0,
      y: 6.35,
      z: -3.65,
      w: 2.95,
      h: 2.25,
      d: 3.15,
      rx: 0.28,
      keel: 0.44,
      baseHex: PAL.crust,
      ridgeHex: PAL.toast,
    });
    // Sweeping central toasted-brioche & molten-butter neural ridge horn
    pushCurvedHorn(b, {
      pts: [
        [0, 6.45, -4.45],
        [0, 8.65, -5.28],
        [0, 10.75, -6.18],
      ],
      r0: 1.24,
      r1: 0.22,
      baseHex: PAL.crust,
      tipHex: PAL.crown,
      keel: 0.42,
    });
    b.sym((s) => {
      pushCurvedHorn(b, {
        pts: [
          [s * 1.18, 6.25, -4.35],
          [s * 1.72, 7.65, -5.05],
          [s * 2.08, 8.95, -5.75],
        ],
        r0: 0.72,
        r1: 0.14,
        baseHex: PAL.shellRim,
        tipHex: PAL.toast,
        keel: 0.36,
      });
      // Living Heirloom-Tomato Bio-Calyx Lobes flanking the neural crest
      b.ball('tomato', 0.92, 1, s * 0.78, 7.35, -4.95, 0.85, 1.15, 0.95);
    });
    b.gball('butter', 1.35, 0.68, 1, 0, 7.15, -4.85, 1.15, 0.75, 1.05);
    spireIntact.add(buildChar(b, false));

    // Spring-actuated Crisp Romaine Dorsal Frond Plume growing naturally behind the neural horn!
    const frondPivot = new THREE.Group();
    frondPivot.position.set(0, 8.85, -5.45);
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
      pts: [[0.08, 7.2, -4.85], [0.22, 8.2, -5.25], [0.32, 9.1, -5.58]],
      r0: 0.36,
      r1: 0.09,
      baseHex: PAL.charCrumb,
      tipHex: PAL.boilSeam,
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
      y: 6.35,
      z: -3.65,
      w: 2.65,
      h: 1.65,
      d: 2.75,
      rx: 0.28,
      baseHex: PAL.charCrumb,
      ridgeHex: PAL.crust,
    });
    b.gball('butter', 1.45, 0.62, 1, 0, 6.85, -4.65);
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
    // Broad Muscular Taro-Scale Dorsal Spine Root (fuses volcanic caldera organically into the Hydra's back!)
    addJointBulb(b, { x: 0, y: 0.25, z: 0.15, rx: 3.05, ry: 1.48, rz: 3.25, topHex: PAL.taroMid, botHex: PAL.taroDeep, ruffAmp: 0.09 });

    // Tapered Organic Volcanic Taro-Root Caldera Cone (wide dorsal base tapering INWARD to craggy crater summit — ZERO cup flare!)
    pushLoftedOrganism(
      b,
      16,
      24,
      (u, ang, ca, sa) => {
        const y = 0.42 + u * 3.92;
        const crag = 1 + 0.085 * Math.cos(ang * 5) + 0.055 * Math.sin(ang * 3 + u * 1.4);
        const swell = Math.sin(u * Math.PI) * 0.22;
        const rx = (2.88 - u * 1.06 + swell) * crag;
        const rz = (3.24 - u * 1.18 + swell) * crag;
        const isRidge = Math.cos(ang * 5) > 0.68;
        const isFissure = Math.cos(ang * 5) < -0.78 && u > 0.22 && u < 0.88;
        const col = isFissure
          ? PAL.boilCore
          : isRidge
            ? lerpHex(PAL.taroDeep, PAL.goldFin, clamp(u * 0.72 + 0.12, 0, 1))
            : lerpHex(PAL.taroDeep, PAL.taroMid, clamp(u * 0.82 + 0.14, 0, 1));
        return {
          x: ca * rx,
          y,
          z: sa * rz - 0.38 - u * 0.28,
          color: col,
          flex: isFissure ? 2.45 : 1.35,
        };
      },
      { tile: 2, matClass: 1 }
    );

    // 6 Inward-Arching Dragon-Osteoderm Horn Crags crowning the volcanic taro crater (curves INWARD like dinosaur osteoderms!)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.32;
      const sx = Math.sin(a);
      const cz = Math.cos(a);
      pushCurvedHorn(b, {
        pts: [
          [sx * 2.72, 0.55, cz * 2.98 - 0.38],
          [sx * 2.26, 2.35, cz * 2.48 - 0.52],
          [sx * 1.78, 4.48, cz * 1.96 - 0.66],
        ],
        r0: 0.38,
        r1: 0.12,
        baseHex: PAL.taroDeep,
        tipHex: PAL.goldFin,
      });
    }

    // Flush obsidian Boba-Pearl osteoderms embedded into the lower volcanic flanks
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pushGlandBlister(b, {
        x: Math.sin(a) * 2.42,
        y: 1.48 + (i % 2) * 0.42,
        z: Math.cos(a) * 2.68 - 0.44,
        nx: Math.sin(a),
        ny: 0.28,
        nz: Math.cos(a),
        r: 0.42,
        rimHex: PAL.taroDeep,
        sacHex: PAL.bobaRuby,
        coreHex: PAL.boba,
      });
    }
    cauldronIntact.add(buildChar(b, true));

    // Churning Violet Taro-Magma & Boba-Embryo Crater Pool nestled INSIDE the oval volcanic vent (NO white overhanging cup foam!)
    cauldronFoam.position.set(0, 4.18, -0.66);
    const fb = new Builder(PAL);
    pushLoftedOrganism(
      fb,
      10,
      18,
      (u, ang, ca, sa) => {
        const swirl = ang + u * 1.3;
        const y = Math.sin(u * Math.PI * 0.5) * 0.88 + 0.06 * Math.cos(swirl * 5) * (1 - u);
        const rx = (1 - u * 0.9) * (1.72 + 0.12 * Math.cos(swirl * 5));
        const rz = (1 - u * 0.9) * (1.96 + 0.14 * Math.sin(swirl * 5));
        return {
          x: ca * rx,
          y,
          z: sa * rz,
          color: lerpHex(PAL.cupTea, PAL.boilCore, clamp(u * 0.85 + 0.15, 0, 1)),
          flex: 2.38 + u * 0.45,
        };
      },
      { tile: 14, matClass: 4 }
    );
    fb.flex(2.75);
    pushBobaPearl(fb, -0.78, 0.58, 0.48, 0.4);
    pushBobaPearl(fb, 0.82, 0.52, -0.44, 0.38);
    pushBobaPearl(fb, 0.05, 0.72, 0.08, 0.42);
    fb.flex(0);
    cauldronFoam.add(buildChar(fb, false));
    cauldronIntact.add(cauldronFoam);

    // Swept-Back Chitinous Neural Siphon Horn arching naturally backward along the Hydra's spine!
    strawOrgan.position.set(0, 5.05, -1.25);
    const sb = new Builder(PAL);
    sb.flex(2.65);
    pushCurvedHorn(sb, {
      pts: [
        [0, -0.85, 0.45],
        [0, 0.78, -0.35],
        [0, 2.35, -1.48],
      ],
      r0: 0.68,
      r1: 0.22,
      baseHex: PAL.strawDark,
      tipHex: PAL.straw,
      keel: 0.38,
    });
    sb.flex(0);
    strawOrgan.add(buildChar(sb, false));
    cauldronIntact.add(strawOrgan);

    // Articulated Sloshing Internal Tapioca-Embryo Pearl Cluster (`cauldronPearls`, solid-only 1 draw call!)
    const cauldronPearls = new THREE.Group();
    cauldronPearls.position.set(0, 2.65, -0.52);
    const pb = new Builder(PAL);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const py = (i % 3) * 0.48 - 0.45;
      pushGlandBlister(pb, {
        x: Math.cos(a) * 2.15,
        y: py,
        z: Math.sin(a) * 2.38,
        nx: Math.cos(a),
        ny: 0.32,
        nz: Math.sin(a),
        r: 0.42,
        rimHex: PAL.taroDeep,
        sacHex: PAL.bobaRuby,
        coreHex: PAL.boba,
      });
    }
    cauldronPearls.add(buildChar(pb, false));
    cauldronIntact.add(cauldronPearls);
    cauldronIntact.userData.cauldronPearls = cauldronPearls;
  }
  cauldronPivot.add(cauldronIntact);

  const cauldronDamaged = new THREE.Group();
  {
    const db = new Builder(PAL);
    pushVascularVein(db, {
      pts: [[1.52, 1.05, -2.15], [1.42, 2.45, -2.28], [1.18, 3.85, -2.12]],
      r0: 0.24,
      r1: 0.14,
      baseHex: PAL.straw,
      pulseHex: PAL.boilCore,
      glow: 1.75,
    });
    pushVascularVein(db, {
      pts: [[-1.48, 1.02, -2.18], [-1.38, 2.42, -2.32], [-1.14, 3.82, -2.15]],
      r0: 0.24,
      r1: 0.14,
      baseHex: PAL.straw,
      pulseHex: PAL.boilCore,
      glow: 1.75,
    });
    cauldronDamaged.add(buildChar(db, false));
  }
  cauldronDamaged.visible = false;
  cauldronPivot.add(cauldronDamaged);

  const cauldronBroken = new THREE.Group();
  {
    const bb = new Builder(PAL);
    addJointBulb(bb, { x: 0, y: 0.25, z: 0.35, rx: 2.55, ry: 1.25, rz: 2.35, topHex: PAL.taroMid, botHex: PAL.taroDeep, ruffAmp: 0.06 });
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
    cauldronPearls: /** @type {THREE.Group} */ (cauldronIntact.userData.cauldronPearls),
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
