// @ts-check
/**
 * Half-Size (`~0.5x`) Lesser Pre-Evolution 3D Organic Minion Models — Part A (`src/titans/minion-models-a.js`).
 *
 * 1. `buildButterbackMinionRig()` — Lesser form of `sandwich_tortoise` (*Banquet Shell* ~92m -> *Butterback* ~46m):
 *    - Low-slung quadrupedal spotted green tortoise (distinct from upright bipedal 3-decker *Banquet Shell*!).
 *    - Open-face single-decker toast carapace: toasted lower crust base, ruffled romaine lettuce + heirloom tomato
 *      slices, single thick golden square toast slice on top, and a melting square yellow Butter Pat with 3 corner drips
 *      (no 3-decker bacon club stack, no olive-toothpick spire, no spiked brioche tail mace).
 *
 * 2. `buildParfaitYetiMinionRig()` — Lesser form of `yogurt_yeti` (*Glacier Parfait* ~92m -> *Parfait Yeti* ~46m):
 *    - Stocky semi-quadrupedal knuckle-brawler fluffy cream-white yeti cub with frost-blue 3-toed paws (no giant cryo-gauntlets)
 *      and stubby baby-blue lower ice-fangs.
 *    - Twin blue tasting-spoon ears/horns angling outward from temples, whipped-cream crown tuft with blueberries, granola &
 *      halved strawberry, red berry chest harness with round frost-blue gem buckle, and a strapped glass Yogurt-Parfait Jar
 *      backpack showing layered granola, red berry compote, blueberries, and yogurt cream (no Pirouline wafer masts).
 */
import * as THREE from 'three';
import { Builder, createToonMaterial } from '../gfx/build.js';
import { pushCurvedHorn, pushHexCrystal, pushMuscularLimb, pushOrganicScute } from '../gfx/anatomy.js';
import {
  pushArtisanLoafDome,
  pushDrapedMeltedCheese,
  pushGlandBlister,
  pushOrganicButterPat,
  pushVascularVein,
} from '../gfx/culinary-sculpt.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from '../gfx/sculpt.js';
import { addJointBulb } from './sockets.js';
import { clamp } from '../core/util.js';

/**
 * Create a single oval ground-contact shadow disc sized to a half-scale minion's stance.
 * @param {number} rx
 * @param {number} rz
 */
export function createMinionShadowMesh(rx, rz) {
  const geo = new THREE.CircleGeometry(1.0, 16);
  geo.rotateX(-Math.PI / 2);
  geo.scale(rx, 1, rz);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x070910,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.05;
  return mesh;
}

const BUTTERBACK_PAL = {
  scaleTop: 0x4c6e2e,
  scaleMid: 0x6b9440,
  scaleSpot: 0x3b5822,
  scaleLight: 0x8db858,
  belly: 0xdcc282,
  bellyDeep: 0xa6894e,
  claw: 0xf0e7cc,
  toast: 0xdc913b,
  crust: 0x8c4a1c,
  crumb: 0xf7e3b2,
  butter: 0xffe978,
  butterRich: 0xffc938,
  boilSeam: 0xff9824,
  tomato: 0xdc3628,
  lettuce: 0x70cc42,
  lettuceDark: 0x3f8f26,
  eye: 0xffce3b,
  pupil: 0x15100e,
  tongue: 0xca5c54,
};

/**
 * Build the half-size (`~9.8u` / `~46m`) quadrupedal **Butterback** lesser-form minion rig.
 */
export function buildButterbackMinionRig() {
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0xffa028, charFlag: 0.52 });
  /** @param {Builder} b @param {boolean} [shadow=true] */
  const buildChar = (b, shadow = true) => b.build(mat, { shadow, receiveShadow: false });
  const root = new THREE.Group();

  const shadowMesh = createMinionShadowMesh(3.4, 3.9);
  root.add(shadowMesh);

  // 1. TALL-STRIDING LEAN QUADRUPEDAL TORTOISE BODY + SLEEK BUTTERED TOAST CARAPACE
  const body = new THREE.Group();
  body.position.set(0, 3.88, 0);
  root.add(body);
  const butterOrgan = new THREE.Group();
  const throatSac = new THREE.Group();
  {
    const b = new Builder(BUTTERBACK_PAL);

    pushLoftedOrganism(
      b,
      14,
      22,
      (u, ang, ca, sa) => {
        const z = -2.65 + u * 5.35;
        const swell = Math.sin(u * Math.PI);
        const flankMuscle = 0.08 * Math.cos(ang * 4) * swell;
        const rx = 1.92 * (0.56 + 0.48 * swell) + flankMuscle;
        const ry = 1.24 * (0.55 + 0.52 * swell);
        const y = sa * ry - 0.1;
        const spot = Math.sin(u * 15) * Math.cos(ang * 5) > 0.45;
        const col =
          sa < -0.2
            ? lerpHex(BUTTERBACK_PAL.bellyDeep, BUTTERBACK_PAL.belly, clamp(-sa, 0, 1))
            : spot
              ? BUTTERBACK_PAL.scaleSpot
              : lerpHex(BUTTERBACK_PAL.scaleTop, BUTTERBACK_PAL.scaleLight, clamp(sa * 0.5 + 0.45, 0, 1));
        return { x: ca * rx, y, z, color: col, flex: sa > -0.1 ? 1.35 : 2.35 };
      },
      { tile: 2, matClass: 1 }
    );

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pushOrganicScute(b, {
        x: Math.cos(a) * 1.98,
        y: 0.92,
        z: -0.15 + Math.sin(a) * 2.48,
        w: 1.05,
        h: 0.54,
        d: 0.86,
        ry: Math.atan2(Math.cos(a), Math.sin(a)),
        rx: 0.35,
        baseHex: BUTTERBACK_PAL.scaleTop,
        ridgeHex: BUTTERBACK_PAL.crust,
        rimHex: BUTTERBACK_PAL.scaleMid,
      });
    }

    pushArtisanLoafDome(b, {
      x: 0,
      y: 1.28,
      z: -0.15,
      w: 4.35,
      h: 5.35,
      d: 0.96,
      rx: -Math.PI * 0.5,
      dome: 0.4,
      scallopAmp: 0.06,
      crustHex: BUTTERBACK_PAL.crust,
      toastHex: BUTTERBACK_PAL.toast,
      crumbHex: BUTTERBACK_PAL.crumb,
    });

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const lx = Math.cos(a) * 1.95;
      const lz = -0.15 + Math.sin(a) * 2.38;
      b.ball(i % 2 === 0 ? 'lettuce' : 'lettuceDark', 0.78, 1, lx, 2.15, lz, 1.25, 0.42, 1.15, 0.16 * Math.sin(a), a, 0.14 * Math.cos(a));
    }

    const tomOffsets = [
      [-1.18, 1.55],
      [1.18, 1.55],
      [-1.32, -1.55],
      [1.32, -1.55],
      [0, 1.85],
      [0, -1.95],
    ];
    for (const [tx, tz] of tomOffsets) {
      b.cyl('tomato', 0.96, 0.96, 0.46, 12, tx, 2.62, tz);
    }
    pushDrapedMeltedCheese(b, {
      x: 0,
      y: 2.96,
      z: -0.15,
      w: 4.32,
      h: 5.28,
      d: 0.44,
      rx: -Math.PI * 0.5,
      drapeDrop: 0.62,
      cheeseHex: BUTTERBACK_PAL.butterRich,
      hotHex: BUTTERBACK_PAL.boilSeam,
      flex: 2.74,
    });

    b.sym((s) => {
      pushVascularVein(b, {
        pts: [
          [s * 1.18, 2.75, 1.05],
          [s * 1.72, 1.35, 1.58],
          [s * 1.32, 0.32, 2.12],
        ],
        r0: 0.2,
        r1: 0.1,
        baseHex: BUTTERBACK_PAL.boilSeam,
        pulseHex: BUTTERBACK_PAL.butter,
        glow: 1.15,
      });
    });

    pushArtisanLoafDome(b, {
      x: 0,
      y: 3.55,
      z: -0.15,
      w: 4.55,
      h: 5.58,
      d: 1.48,
      rx: -Math.PI * 0.5,
      dome: 0.62,
      scallopAmp: 0.075,
      splitTop: true,
      crustHex: BUTTERBACK_PAL.crust,
      toastHex: BUTTERBACK_PAL.toast,
      crumbHex: BUTTERBACK_PAL.crumb,
      crownHex: BUTTERBACK_PAL.butterRich,
    });

    const drips = [
      [1.98, 4.35, 0.78, 1.45],
      [1.32, 4.18, 2.38, 1.62],
      [-2.02, 4.32, -0.42, 1.38],
    ];
    for (const [dx, dy, dz, dh] of drips) {
      pushSweptTube(
        b,
        [
          [dx * 0.86, dy + 0.35, dz * 0.88],
          [dx * 1.02, dy - dh * 0.45, dz * 1.02],
          [dx * 0.98, dy - dh * 0.95, dz * 0.98],
        ],
        (u) => (u < 0.7 ? 0.25 - u * 0.09 : 0.2 + (u - 0.7) * 0.42),
        { tubularSegs: 7, radialSegs: 8, color: BUTTERBACK_PAL.butterRich, tile: 6, matClass: 2, flex: 2.74 }
      );
    }

    body.add(buildChar(b, true));

    butterOrgan.position.set(0, 5.28, -0.12);
    const bb = new Builder(BUTTERBACK_PAL);
    pushOrganicButterPat(bb, {
      x: 0,
      y: 0,
      z: 0,
      r: 1.42,
      thick: 1.18,
      ry: 0.22,
      butterHex: BUTTERBACK_PAL.butter,
      richHex: BUTTERBACK_PAL.butterRich,
    });
    bb.flex(2.78).ball('butter', 0.84, 2, 0, 1.18, 0, 1.18, 0.76, 1.18).flex(0);
    butterOrgan.add(buildChar(bb, false));
    body.add(butterOrgan);
  }

  // 2. CUTE SPOTTED TORTOISE HEAD & SNAPPING BEAK JAW (protruding forward from front shell arch)
  const head = new THREE.Group();
  head.position.set(0, 0.45, 2.65);
  body.add(head);
  {
    const b = new Builder(BUTTERBACK_PAL);
    addJointBulb(b, { rx: 1.05, ry: 0.95, rz: 1.15, topHex: BUTTERBACK_PAL.scaleMid, botHex: BUTTERBACK_PAL.belly, tile: 2, matClass: 1 });
    pushLoftedOrganism(
      b,
      11,
      16,
      (u, ang, ca, sa) => {
        const z = -0.2 + u * 2.55;
        const profile = Math.sin(Math.pow(clamp(u, 0.02, 0.98), 0.72) * Math.PI);
        const rx = (1.36 - u * 0.34) * (0.45 + 0.65 * profile);
        const ry = (1.18 - u * 0.26) * (0.45 + 0.65 * profile);
        const spot = Math.sin(u * 12) * Math.cos(ang * 4) > 0.42;
        const col =
          sa < -0.25
            ? BUTTERBACK_PAL.belly
            : spot
              ? BUTTERBACK_PAL.scaleSpot
              : lerpHex(BUTTERBACK_PAL.scaleMid, BUTTERBACK_PAL.scaleLight, clamp(sa * 0.5 + 0.45, 0, 1));
        return { x: ca * rx, y: sa * ry + 0.24, z, color: col };
      },
      { tile: 2, matClass: 1 }
    );
    // Warm amber eyes + nostrils + curved hooked upper tortoise beak + pulsing gular throat pouch
    b.sym((s) => {
      b.gball('eye', 1.4, 0.34, 1, s * 0.92, 0.58, 1.18, 0.82, 1.02, 0.95);
      b.ball('pupil', 0.19, 1, s * 1.06, 0.58, 1.28, 0.55, 0.95, 0.8);
      b.ball('scaleSpot', 0.1, 0, s * 0.26, 0.44, 2.22);
    });
    pushCurvedHorn(b, {
      pts: [[0, 0.34, 1.95], [0, 0.08, 2.34], [0, -0.34, 2.42]],
      r0: 0.44,
      baseHex: BUTTERBACK_PAL.bellyDeep,
      tipHex: BUTTERBACK_PAL.claw,
    });
    head.add(buildChar(b, false));

    // Articulated Inflating Gular Butter Throat-Pouch (`throatSac`)!
    throatSac.position.set(0, -0.42, 0.56);
    const tb = new Builder(BUTTERBACK_PAL);
    tb.flex(2.86).ball('butter', 0.64, 2, 0, 0, 0, 1.18, 0.82, 1.24).flex(0);
    throatSac.add(buildChar(tb, false));
    head.add(throatSac);
  }

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.22, 0.85);
  head.add(jaw);
  {
    const b = new Builder(BUTTERBACK_PAL);
    pushSweptTube(
      b,
      [[0, -0.1, 0.05], [0, -0.16, 0.72], [0, 0.02, 1.32]],
      (u) => 0.68 - u * 0.3,
      { tubularSegs: 7, radialSegs: 9, sx: 1.12, sy: 0.58, color: BUTTERBACK_PAL.belly, tile: 2, matClass: 1 }
    );
    pushSweptTube(
      b,
      [[0, 0.05, 0.18], [0, 0.08, 0.65], [0, 0.04, 1.08]],
      (u) => 0.42 - u * 0.18,
      { tubularSegs: 6, radialSegs: 7, sx: 1.1, sy: 0.36, color: BUTTERBACK_PAL.tongue, tile: 16, matClass: 1, flex: 2.6 }
    );
    jaw.add(buildChar(b, false));
  }

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.1, 2.35);
  head.add(muzzleAnchor);

  // 3. FOUR TALL, SINEWY SPOTTED QUADRUPEDAL TORTOISE LEGS (`legFL`, `legFR`, `legBL`, `legBR`)
  /** @param {1 | -1} side @param {boolean} isFront */
  const makeQuadLeg = (side, isFront) => {
    const leg = new THREE.Group();
    leg.position.set(side * (isFront ? 1.78 : 1.68), -0.45, isFront ? 1.55 : -1.65);
    body.add(leg);
    const b = new Builder(BUTTERBACK_PAL);
    addJointBulb(b, { rx: 0.76, ry: 0.76, rz: 0.76, topHex: BUTTERBACK_PAL.scaleMid, botHex: BUTTERBACK_PAL.scaleTop, tile: 2, matClass: 1 });
    pushMuscularLimb(b, {
      kind: isFront ? 'upperArm' : 'thigh',
      side,
      pts: [
        [0, 0.05, 0],
        [side * 0.36, -1.55, isFront ? 0.26 : -0.18],
        [side * 0.4, -3.08, isFront ? 0.38 : -0.05],
      ],
      r0: 0.72,
      r1: 0.56,
      muscleAmp: 1.22,
      sulcusColor: BUTTERBACK_PAL.scaleSpot,
      color: (u, sa) =>
        Math.sin(u * 10 + sa * 4) > 0.52
          ? BUTTERBACK_PAL.scaleSpot
          : lerpHex(BUTTERBACK_PAL.scaleTop, BUTTERBACK_PAL.scaleLight, clamp(0.65 - u * 0.3, 0, 1)),
      tile: 2,
      matClass: 1,
    });
    pushOrganicScute(b, {
      x: side * 0.68,
      y: -1.15,
      z: isFront ? 0.28 : -0.12,
      w: 0.76,
      h: 1.15,
      d: 0.52,
      ry: side * 1.35,
      baseHex: BUTTERBACK_PAL.crust,
      ridgeHex: BUTTERBACK_PAL.toast,
    });
    const fz = isFront ? 0.52 : 0.12;
    b.ball('scaleMid', 0.68, 2, side * 0.4, -3.12, fz, 1.0, 0.4, 1.15);
    for (let c = -1; c <= 1; c++) {
      const cx = side * 0.4 + c * 0.36;
      const cz = (isFront ? 1.02 : 0.62) + (c === 0 ? 0.12 : 0);
      b.ball('scaleLight', 0.2, 1, cx, -3.14, cz);
      pushCurvedHorn(b, {
        pts: [
          [cx, -3.12, cz + 0.05],
          [cx + c * 0.07, -3.24, cz + 0.38],
          [cx + c * 0.12, -3.38, cz + 0.68],
        ],
        r0: 0.2,
        r1: 0.05,
        baseHex: BUTTERBACK_PAL.bellyDeep,
        tipHex: BUTTERBACK_PAL.claw,
      });
    }
    leg.add(buildChar(b, false));
    return leg;
  };

  const legFL = makeQuadLeg(1, true);
  const legFR = makeQuadLeg(-1, true);
  const legBL = makeQuadLeg(1, false);
  const legBR = makeQuadLeg(-1, false);

  // 4. SHORT STUBBY TORTOISE TAIL (NO spiked brioche mace — pure lesser Butterback tail!)
  const tail = new THREE.Group();
  tail.position.set(0, -0.25, -2.55);
  body.add(tail);
  {
    const b = new Builder(BUTTERBACK_PAL);
    pushSweptTube(
      b,
      [
        [0, 0.05, 0],
        [0, -0.18, -1.05],
        [0, -0.05, -2.05],
      ],
      (u) => (1 - u * 0.78) * 0.74,
      {
        tubularSegs: 8,
        radialSegs: 9,
        color: (u, sa) => (sa < -0.2 ? BUTTERBACK_PAL.belly : lerpHex(BUTTERBACK_PAL.scaleTop, BUTTERBACK_PAL.scaleMid, 1 - u * 0.4)),
        tile: 2,
        matClass: 1,
      }
    );
    tail.add(buildChar(b, false));
  }

  return {
    kind: /** @type {const} */ ('quad_tortoise'),
    root,
    material: mat,
    shadowMesh,
    muzzleAnchor,
    baseBodyY: 3.88,
    organs: { butterOrgan, throatSac },
    joints: {
      body,
      head,
      jaw,
      legFL,
      legFR,
      legBL,
      legBR,
      tail,
    },
  };
}

const PARFAIT_CUB_PAL = {
  furBright: 0xf9fbff,
  furCream: 0xedf2fa,
  furShadow: 0xc2d7ee,
  furDeep: 0x91aecb,
  skinBlue: 0x42668f,
  ice: 0x4ec8ff,
  iceDark: 0x2685be,
  iceCore: 0xb2f6ff,
  spoonBlue: 0x3eb6f2,
  spoonRim: 0x8be4ff,
  strapRed: 0xc92c46,
  strapDark: 0x8a182d,
  compote: 0xdc2a52,
  berry: 0x3546bd,
  strawberry: 0xe83848,
  strawHeart: 0xffccd4,
  granola: 0xc98a42,
  granolaDark: 0x945c22,
  jarGlass: 0xd4f2ff,
  eye: 0x18263d,
  eyeShine: 0xffffff,
};

/**
 * Build the half-size (`~10.4u` / `~46m`) semi-quadrupedal **Parfait Yeti** lesser-form cub rig.
 */
export function buildParfaitYetiMinionRig() {
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0x58e6ff, charFlag: 0.20 });
  /** @param {Builder} b @param {boolean} [shadow=true] */
  const buildChar = (b, shadow = true) => b.build(mat, { shadow, receiveShadow: false });
  const root = new THREE.Group();

  const shadowMesh = createMinionShadowMesh(3.2, 3.1);
  root.add(shadowMesh);

  // 1. LEAN ATHLETIC V-TAPER YETI CUB TORSO + WHIPPED-PARFAIT DORSAL MANE
  const body = new THREE.Group();
  body.position.set(0, 4.78, 0);
  root.add(body);
  const heartOrgan = new THREE.Group();
  const earSpoonL = new THREE.Group();
  const earSpoonR = new THREE.Group();
  {
    const b = new Builder(PARFAIT_CUB_PAL);

    pushLoftedOrganism(
      b,
      15,
      22,
      (u, ang, ca, sa) => {
        const y = -1.75 + u * 4.95;
        const z = -0.3 + u * 0.68;
        const flare = Math.pow(u, 0.85) * Math.sin(clamp(u * 0.92 + 0.06, 0, 1) * Math.PI);
        const waistPinch = Math.sin(clamp(u * 1.4, 0, 1) * Math.PI) * 0.24 * (1 - u);
        const pecBulge = sa > 0.25 && u > 0.45 ? 0.18 * (1 - Math.exp(-ca * ca * 18)) * flare : 0;
        const tuft = 0.1 * Math.cos(ang * 7) * flare;
        const rx = 1.48 - waistPinch + flare * 0.68 + tuft + pecBulge * 0.5;
        const rz = 1.36 - waistPinch * 0.7 + flare * 0.48 + tuft + pecBulge;
        const col = lerpHex(PARFAIT_CUB_PAL.furDeep, PARFAIT_CUB_PAL.furBright, clamp(u * 0.62 + sa * 0.22 + 0.25, 0, 1));
        return { x: ca * rx, y, z: z + sa * rz, color: col, flex: 1.4 };
      },
      { tile: 7, matClass: 6 }
    );

    b.sym((s) => {
      for (let k = 0; k < 2; k++) {
        pushCurvedHorn(b, {
          pts: [
            [s * (1.18 + k * 0.36), 2.55 - k * 0.25, 0.38 - k * 0.48],
            [s * (1.82 + k * 0.3), 1.95 - k * 0.35, 0.28 - k * 0.58],
            [s * (1.65 + k * 0.28), 1.15 - k * 0.35, 0.12 - k * 0.68],
          ],
          r0: 0.48,
          r1: 0.12,
          baseHex: PARFAIT_CUB_PAL.furBright,
          tipHex: PARFAIT_CUB_PAL.furShadow,
          tile: 10,
          matClass: 6,
        });
      }
      pushHexCrystal(b, {
        x: s * 1.18,
        y: 1.05,
        z: -1.48,
        r: 0.32,
        len: 1.55,
        rx: -0.34,
        rz: -s * 0.32,
        baseHex: PARFAIT_CUB_PAL.iceDark,
        tipHex: PARFAIT_CUB_PAL.iceCore,
        glow: 0.65,
      });
      pushVascularVein(b, {
        pts: [
          [s * 0.78, 1.95, -1.25],
          [s * 1.42, 2.48, 0.15],
          [s * 1.08, 1.72, 1.38],
          [s * 0.32, 1.18, 1.76],
        ],
        r0: 0.2,
        r1: 0.12,
        baseHex: PARFAIT_CUB_PAL.strapDark,
        pulseHex: PARFAIT_CUB_PAL.compote,
        glow: 0.95,
      });
      pushGlandBlister(b, {
        x: s * 1.52,
        y: 2.25,
        z: -0.28,
        nx: s * 0.8,
        ny: 0.5,
        nz: -0.2,
        r: 0.28,
        rimHex: PARFAIT_CUB_PAL.furShadow,
        sacHex: PARFAIT_CUB_PAL.compote,
        coreHex: PARFAIT_CUB_PAL.berry,
      });
    });
    b.cyl('strapDark', 0.56, 0.56, 0.24, 12, 0, 1.18, 1.74, Math.PI * 0.5, 0, 0);
    b.flex(2.85).gball('iceCore', 1.45, 0.42, 1, 0, 1.18, 1.82, 0.96, 1.04, 0.6).flex(0);

    const jz = -1.42;
    const jy = 1.35;
    pushLoftedOrganism(
      b,
      11,
      16,
      (u, ang, ca, sa) => {
        const y = jy - 0.75 + u * 2.85;
        const rBase = (1 - Math.pow(u, 1.35)) * 1.28;
        const flute = 1 + 0.14 * Math.sin(ang * 5 + u * 8);
        const col =
          u < 0.28
            ? PARFAIT_CUB_PAL.furShadow
            : u < 0.56
              ? lerpHex(PARFAIT_CUB_PAL.compote, PARFAIT_CUB_PAL.furBright, (u - 0.28) * 2.2)
              : PARFAIT_CUB_PAL.furBright;
        return {
          x: ca * rBase * flute,
          y,
          z: jz - u * 0.42 + sa * rBase * flute,
          color: col,
          flex: 2.35 + u * 0.4,
        };
      },
      { tile: 10, matClass: 6 }
    );
    b.sym((s) => {
      pushHexCrystal(b, {
        x: s * 0.76,
        y: jy + 1.15,
        z: jz - 0.38,
        r: 0.36,
        len: 1.55,
        rx: -0.32,
        rz: -s * 0.34,
        baseHex: PARFAIT_CUB_PAL.compote,
        tipHex: PARFAIT_CUB_PAL.iceCore,
      });
    });

    body.add(buildChar(b, true));

    heartOrgan.position.set(0, 1.18, 1.84);
    const hb = new Builder(PARFAIT_CUB_PAL);
    hb.flex(2.9).ball('ice', 0.48, 2, 0, 0, 0, 1.04, 1.14, 0.66).flex(0);
    heartOrgan.add(buildChar(hb, false));
    body.add(heartOrgan);
  }

  // 2. YETI CUB HEAD + FROSTED TUFT EARS + WHIPPED-PARFAIT CREST
  const head = new THREE.Group();
  head.position.set(0, 3.05, 0.68);
  body.add(head);
  {
    const b = new Builder(PARFAIT_CUB_PAL);
    pushLoftedOrganism(
      b,
      11,
      16,
      (u, ang, ca, sa) => {
        const y = -0.55 + u * 2.55;
        const swell = Math.sin(u * Math.PI);
        const fluff = 0.12 * Math.cos(ang * 6) * swell;
        const rx = 1.68 * (0.48 + 0.62 * swell) + fluff;
        const rz = 1.54 * (0.48 + 0.62 * swell) + fluff;
        return {
          x: ca * rx,
          y,
          z: sa * rz,
          color: lerpHex(PARFAIT_CUB_PAL.furShadow, PARFAIT_CUB_PAL.furBright, clamp(u * 0.65 + 0.3, 0, 1)),
        };
      },
      { tile: 10, matClass: 6 }
    );

    // Sculpted simian frost-blue face mask + cute round dark eyes + curved fur brow ridges (no flat rbox blocks!)
    b.ball('skinBlue', 1.05, 2, 0, 0.62, 1.18, 0.95, 0.52, 0.44);
    b.sym((s) => {
      b.ball('eye', 0.28, 1, s * 0.58, 0.68, 1.54, 0.85, 1.05, 0.65);
      b.ball('eyeShine', 0.11, 0, s * 0.62, 0.76, 1.68);
      b.ball('furDeep', 0.1, 0, s * 0.18, 0.46, 1.62);
      pushOrganicScute(b, {
        x: s * 0.58,
        y: 1.04,
        z: 1.46,
        w: 0.78,
        h: 0.28,
        d: 0.44,
        rz: -s * 0.18,
        baseHex: PARFAIT_CUB_PAL.furShadow,
        ridgeHex: PARFAIT_CUB_PAL.furBright,
        tile: 7,
        matClass: 6,
      });
    });

    // Churning Whipped-Yogurt & Berry-Glaze Sagittal Crest Tuft on top of head (`y = +1.85..+3.88` -> world `y = 10.35u`!)
    pushSweptTube(
      b,
      [
        [0, 1.65, 0.05],
        [0.14, 2.45, 0.08],
        [-0.08, 3.25, -0.12],
        [0.05, 3.88, -0.32],
      ],
      (u) => (1 - u * 0.78) * 1.18,
      {
        tubularSegs: 10,
        radialSegs: 10,
        color: (u) => lerpHex(PARFAIT_CUB_PAL.furBright, PARFAIT_CUB_PAL.compote, clamp((u - 0.55) * 1.8, 0, 0.75)),
        tile: 7,
        matClass: 6,
        flex: 2.62,
      }
    );

    head.add(buildChar(b, false));

    // Articulated Fluffy Frosted Yeti-Cub Tuft Ears (`earSpoonL`, `earSpoonR` — replaces plastic tasting spoons with real animal ears!)
    for (const [s, eNode] of /** @type {const} */ ([[1, earSpoonL], [-1, earSpoonR]])) {
      eNode.position.set(s * 1.18, 1.08, 0.08);
      const eb = new Builder(PARFAIT_CUB_PAL);
      pushCurvedHorn(eb, {
        pts: [
          [0, 0, 0],
          [s * 0.68, 0.42, -0.08],
          [s * 1.28, 0.86, -0.22],
        ],
        r0: 0.58,
        r1: 0.14,
        baseHex: PARFAIT_CUB_PAL.furBright,
        tipHex: PARFAIT_CUB_PAL.ice,
        keel: 0.28,
        tile: 10,
        matClass: 6,
      });
      eb.ball('compote', 0.34, 1, s * 0.56, 0.34, 0.12, 1.1, 0.75, 0.35, 0.15, -s * 0.15, s * 0.42);
      eNode.add(buildChar(eb, false));
      head.add(eNode);
    }
  }

  // Sculpted lower jaw with curved baby-blue underbite ice-fangs
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.05, 0.92);
  head.add(jaw);
  {
    const b = new Builder(PARFAIT_CUB_PAL);
    pushSweptTube(
      b,
      [[-0.58, -0.08, 0.15], [0, -0.1, 0.68], [0.58, -0.08, 0.15]],
      () => 0.36,
      { tubularSegs: 8, radialSegs: 8, sx: 1.15, sy: 0.78, color: PARFAIT_CUB_PAL.furCream, tile: 7, matClass: 6 }
    );
    b.sym((s) => {
      pushCurvedHorn(b, {
        pts: [[s * 0.5, 0.08, 0.68], [s * 0.53, 0.34, 0.78], [s * 0.48, 0.6, 0.75]],
        r0: 0.18,
        baseHex: PARFAIT_CUB_PAL.ice,
        tipHex: PARFAIT_CUB_PAL.iceCore,
      });
    });
    jaw.add(buildChar(b, false));
  }

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.35, 1.65);
  head.add(muzzleAnchor);

  // 3. LONG, SINEWY KNUCKLE-WALKING BRAWLER FOREARMS WITH FROST-BLUE 3-TOED PAWS
  /** @param {1 | -1} side */
  const makeArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.92, 1.85, 0.42);
    body.add(arm);
    const b = new Builder(PARFAIT_CUB_PAL);
    addJointBulb(b, { rx: 0.84, ry: 0.84, rz: 0.84, topHex: PARFAIT_CUB_PAL.furBright, botHex: PARFAIT_CUB_PAL.furShadow, tile: 7, matClass: 6 });
    pushMuscularLimb(b, {
      kind: 'upperArm',
      side,
      pts: [
        [0, 0.05, 0],
        [side * 0.42, -2.55, 0.52],
        [side * 0.32, -5.75, 0.88],
      ],
      r0: 0.78,
      r1: 0.68,
      muscleAmp: 1.28,
      sulcusColor: PARFAIT_CUB_PAL.furDeep,
      color: (u) => lerpHex(PARFAIT_CUB_PAL.furBright, PARFAIT_CUB_PAL.furShadow, u * 0.55),
      tile: 7,
      matClass: 6,
    });
    b.ball('ice', 0.74, 2, side * 0.32, -6.12, 1.02, 0.96, 0.45, 1.08);
    for (let c = -1; c <= 1; c++) {
      const cx = side * 0.32 + c * 0.38;
      b.ball('ice', 0.24, 1, cx, -6.16, 1.56);
      pushCurvedHorn(b, {
        pts: [
          [cx, -6.12, 1.62],
          [cx + c * 0.07, -6.32, 1.95],
          [cx + c * 0.1, -6.54, 2.24],
        ],
        r0: 0.22,
        r1: 0.05,
        baseHex: PARFAIT_CUB_PAL.ice,
        tipHex: PARFAIT_CUB_PAL.iceCore,
      });
    }
    arm.add(buildChar(b, false));
    return arm;
  };
  const armL = makeArm(1);
  const armR = makeArm(-1);

  // 4. TALL, SINEWY HIND LEGS WITH ARCHED FROST-BLUE 3-TOED PAWS (`world y = 0`)
  /** @param {1 | -1} side */
  const makeLeg = (side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 1.24, -1.15, -0.18);
    body.add(leg);
    const b = new Builder(PARFAIT_CUB_PAL);
    addJointBulb(b, { rx: 0.78, ry: 0.78, rz: 0.78, topHex: PARFAIT_CUB_PAL.furCream, botHex: PARFAIT_CUB_PAL.furDeep, tile: 7, matClass: 6 });
    pushMuscularLimb(b, {
      kind: 'thigh',
      side,
      pts: [
        [0, 0, 0],
        [side * 0.14, -1.68, -0.12],
        [side * 0.12, -3.25, 0.18],
      ],
      r0: 0.78,
      r1: 0.62,
      muscleAmp: 1.24,
      sulcusColor: PARFAIT_CUB_PAL.furDeep,
      color: (u) => lerpHex(PARFAIT_CUB_PAL.furCream, PARFAIT_CUB_PAL.furDeep, u * 0.5),
      tile: 7,
      matClass: 6,
    });
    b.ball('iceDark', 0.72, 2, side * 0.12, -3.28, 0.42, 0.94, 0.4, 1.2);
    for (let c = -1; c <= 1; c++) {
      const cx = side * 0.12 + c * 0.36;
      b.ball('ice', 0.22, 1, cx, -3.32, 1.08);
      pushCurvedHorn(b, {
        pts: [
          [cx, -3.28, 1.12],
          [cx + c * 0.07, -3.42, 1.42],
          [cx + c * 0.1, -3.56, 1.68],
        ],
        r0: 0.2,
        r1: 0.05,
        baseHex: PARFAIT_CUB_PAL.ice,
        tipHex: PARFAIT_CUB_PAL.iceCore,
      });
    }
    leg.add(buildChar(b, false));
    return leg;
  };
  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  return {
    kind: /** @type {const} */ ('brawler_yeti'),
    root,
    material: mat,
    shadowMesh,
    muzzleAnchor,
    baseBodyY: 4.78,
    organs: { heartOrgan, earSpoonL, earSpoonR },
    joints: {
      body,
      head,
      jaw,
      armL,
      armR,
      legL,
      legR,
    },
  };
}
