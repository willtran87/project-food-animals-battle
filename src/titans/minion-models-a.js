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
  scaleTop: 0x3f6f29,
  scaleMid: 0x629940,
  scaleSpot: 0x31591e,
  scaleLight: 0x8bc25c,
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
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0xffa028, charFlag: 0.45 });
  /** @param {Builder} b @param {boolean} [shadow=true] */
  const buildChar = (b, shadow = true) => b.build(mat, { shadow, receiveShadow: false });
  const root = new THREE.Group();

  const shadowMesh = createMinionShadowMesh(3.4, 3.9);
  root.add(shadowMesh);

  // 1. QUADRUPEDAL TORTOISE BODY + OPEN-TOP SINGLE-DECKER BUTTERED TOAST SHELL (`y = 0..9.8u`)
  const body = new THREE.Group();
  body.position.set(0, 3.15, 0);
  root.add(body);
  {
    const b = new Builder(BUTTERBACK_PAL);

    // Low-slung biological tortoise plastron & muscular spotted green under-body (`y = -1.35..+1.35`)
    pushLoftedOrganism(
      b,
      14,
      22,
      (u, ang, ca, sa) => {
        const z = -2.75 + u * 5.55;
        const swell = Math.sin(u * Math.PI);
        const flankMuscle = 0.1 * Math.cos(ang * 4) * swell;
        const rx = 2.45 * (0.58 + 0.48 * swell) + flankMuscle;
        const ry = 1.42 * (0.55 + 0.52 * swell);
        const y = sa * ry - 0.12;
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

    // Biological marginal scute bridge fusing the spotted green tortoise body into its toasted sourdough carapace!
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pushOrganicScute(b, {
        x: Math.cos(a) * 2.52,
        y: 0.96,
        z: -0.15 + Math.sin(a) * 2.74,
        w: 1.28,
        h: 0.56,
        d: 0.95,
        ry: Math.atan2(Math.cos(a), Math.sin(a)),
        rx: 0.35,
        baseHex: BUTTERBACK_PAL.scaleTop,
        ridgeHex: BUTTERBACK_PAL.crust,
        rimHex: BUTTERBACK_PAL.scaleMid,
      });
    }

    // Vaulted Artisan Lower Sourdough Carapace Base (`y = +0.92..+2.05`, zero `rbox` slabs!)
    pushArtisanLoafDome(b, {
      x: 0,
      y: 1.26,
      z: -0.15,
      w: 5.48,
      h: 5.88,
      d: 0.92,
      rx: -Math.PI * 0.5,
      dome: 0.36,
      scallopAmp: 0.06,
      crustHex: BUTTERBACK_PAL.crust,
      toastHex: BUTTERBACK_PAL.toast,
      crumbHex: BUTTERBACK_PAL.crumb,
    });

    // Ruffled green romaine lettuce leaves spilling organically around the shell seam (`y = +2.08`)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const lx = Math.cos(a) * 2.46;
      const lz = -0.15 + Math.sin(a) * 2.64;
      b.ball(i % 2 === 0 ? 'lettuce' : 'lettuceDark', 0.94, 1, lx, 2.08, lz, 1.32, 0.42, 1.2, 0.16 * Math.sin(a), a, 0.14 * Math.cos(a));
    }

    // Juicy heirloom tomato medallions + gravity-draped molten butter-cheddar seam (`y = +2.52..+2.88`)
    const tomOffsets = [
      [-1.55, 1.75],
      [1.55, 1.75],
      [-1.72, -1.75],
      [1.72, -1.75],
      [0, 2.05],
      [0, -2.15],
    ];
    for (const [tx, tz] of tomOffsets) {
      b.cyl('tomato', 1.18, 1.18, 0.46, 12, tx, 2.52, tz);
    }
    pushDrapedMeltedCheese(b, {
      x: 0,
      y: 2.84,
      z: -0.15,
      w: 5.45,
      h: 5.8,
      d: 0.42,
      rx: -Math.PI * 0.5,
      drapeDrop: 0.62,
      cheeseHex: BUTTERBACK_PAL.butterRich,
      hotHex: BUTTERBACK_PAL.boilSeam,
      flex: 2.74,
    });

    // Throbbing molten-butter boiler veins pulsing from the shell core into the shoulders & throat!
    b.sym((s) => {
      pushVascularVein(b, {
        pts: [
          [s * 1.45, 2.65, 1.15],
          [s * 2.18, 1.35, 1.72],
          [s * 1.62, 0.32, 2.25],
        ],
        r0: 0.22,
        r1: 0.11,
        baseHex: BUTTERBACK_PAL.boilSeam,
        pulseHex: BUTTERBACK_PAL.butter,
        glow: 1.15,
      });
    });

    // Vaulted Split-Top Artisan Golden Toast Carapace Dome (`y = +2.88..+4.85`, zero `rbox` blocks!)
    pushArtisanLoafDome(b, {
      x: 0,
      y: 3.36,
      z: -0.15,
      w: 5.75,
      h: 6.18,
      d: 1.32,
      rx: -Math.PI * 0.5,
      dome: 0.54,
      scallopAmp: 0.075,
      splitTop: true,
      crustHex: BUTTERBACK_PAL.crust,
      toastHex: BUTTERBACK_PAL.toast,
      crumbHex: BUTTERBACK_PAL.crumb,
      crownHex: BUTTERBACK_PAL.butterRich,
    });

    // Heat-slumped scalloped Golden Butter Medallion crowning the toast dome (`y = +4.78..+6.72` -> world `~9.85u`!)
    pushOrganicButterPat(b, {
      x: 0,
      y: 4.92,
      z: -0.12,
      r: 1.72,
      thick: 1.12,
      ry: 0.22,
      butterHex: BUTTERBACK_PAL.butter,
      richHex: BUTTERBACK_PAL.butterRich,
    });
    b.flex(2.72).ball('butter', 0.96, 1, 0, 6.02, -0.12, 1.25, 0.72, 1.25).flex(0);

    // 3 viscous tapered molten-butter meniscus rivulets running down the vaulted toast shell
    const drips = [
      [2.52, 4.15, 0.85, 1.45],
      [1.68, 3.98, 2.68, 1.62],
      [-2.56, 4.12, -0.45, 1.38],
    ];
    for (const [dx, dy, dz, dh] of drips) {
      pushSweptTube(
        b,
        [
          [dx * 0.86, dy + 0.35, dz * 0.88],
          [dx * 1.02, dy - dh * 0.45, dz * 1.02],
          [dx * 0.98, dy - dh * 0.95, dz * 0.98],
        ],
        (u) => (u < 0.7 ? 0.28 - u * 0.1 : 0.22 + (u - 0.7) * 0.48),
        { tubularSegs: 7, radialSegs: 8, color: BUTTERBACK_PAL.butterRich, tile: 6, matClass: 2, flex: 2.74 }
      );
    }

    body.add(buildChar(b, true));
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
    b.flex(2.82).ball('butter', 0.62, 1, 0, -0.42, 0.52, 1.15, 0.78, 1.2).flex(0);
    head.add(buildChar(b, false));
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

  // 3. FOUR STUBBY SPOTTED QUADRUPEDAL TORTOISE LEGS (`legFL`, `legFR`, `legBL`, `legBR`)
  /** @param {1 | -1} side @param {boolean} isFront */
  const makeQuadLeg = (side, isFront) => {
    const leg = new THREE.Group();
    leg.position.set(side * (isFront ? 2.15 : 2.05), -0.45, isFront ? 1.65 : -1.75);
    body.add(leg);
    const b = new Builder(BUTTERBACK_PAL);
    addJointBulb(b, { rx: 0.92, ry: 0.85, rz: 0.92, topHex: BUTTERBACK_PAL.scaleMid, botHex: BUTTERBACK_PAL.scaleTop, tile: 2, matClass: 1 });
    pushMuscularLimb(b, {
      kind: isFront ? 'upperArm' : 'thigh',
      side,
      pts: [
        [0, 0.05, 0],
        [side * 0.42, -1.25, isFront ? 0.28 : -0.18],
        [side * 0.48, -2.35, isFront ? 0.42 : -0.05],
      ],
      r0: 0.88,
      r1: 0.74,
      muscleAmp: 1.18,
      sulcusColor: BUTTERBACK_PAL.scaleSpot,
      color: (u, sa) =>
        Math.sin(u * 10 + sa * 4) > 0.52
          ? BUTTERBACK_PAL.scaleSpot
          : lerpHex(BUTTERBACK_PAL.scaleTop, BUTTERBACK_PAL.scaleLight, clamp(0.65 - u * 0.3, 0, 1)),
      tile: 2,
      matClass: 1,
    });
    pushOrganicScute(b, {
      x: side * 0.86,
      y: -0.95,
      z: isFront ? 0.32 : -0.12,
      w: 0.92,
      h: 1.05,
      d: 0.62,
      ry: side * 1.35,
      baseHex: BUTTERBACK_PAL.crust,
      ridgeHex: BUTTERBACK_PAL.toast,
    });
    // Sculpted arched elephantine tortoise paw + 3 curved digging claws resting cleanly at `y = -2.70` (world `y = 0`)
    const fz = isFront ? 0.56 : 0.12;
    b.ball('scaleMid', 0.82, 2, side * 0.48, -2.36, fz, 1.02, 0.42, 1.15);
    for (let c = -1; c <= 1; c++) {
      const cx = side * 0.48 + c * 0.42;
      const cz = (isFront ? 1.12 : 0.68) + (c === 0 ? 0.12 : 0);
      b.ball('scaleLight', 0.24, 1, cx, -2.38, cz);
      pushCurvedHorn(b, {
        pts: [
          [cx, -2.36, cz + 0.05],
          [cx + c * 0.08, -2.48, cz + 0.42],
          [cx + c * 0.14, -2.66, cz + 0.76],
        ],
        r0: 0.24,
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
    baseBodyY: 3.15,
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
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0x58e6ff, charFlag: 0.25 });
  /** @param {Builder} b @param {boolean} [shadow=true] */
  const buildChar = (b, shadow = true) => b.build(mat, { shadow, receiveShadow: false });
  const root = new THREE.Group();

  const shadowMesh = createMinionShadowMesh(3.2, 3.1);
  root.add(shadowMesh);

  // 1. STOCKY FLUFFY CREAM-WHITE YETI CUB TORSO + RED BERRY HARNESS + PARFAIT JAR BACKPACK
  const body = new THREE.Group();
  body.position.set(0, 3.85, 0);
  root.add(body);
  {
    const b = new Builder(PARFAIT_CUB_PAL);

    // Round muscular yeti-cub torso tilted slightly forward in knuckle-brawler stance
    pushLoftedOrganism(
      b,
      15,
      22,
      (u, ang, ca, sa) => {
        const y = -1.65 + u * 4.35;
        const z = -0.35 + u * 0.72;
        const swell = Math.sin(Math.pow(clamp(u, 0.02, 0.98), 0.82) * Math.PI);
        const pecBulge = sa > 0.25 && u > 0.45 ? 0.2 * (1 - Math.exp(-ca * ca * 18)) * swell : 0;
        const tuft = 0.14 * Math.cos(ang * 7) * swell;
        const rx = (2.28 + swell * 0.52 + tuft + pecBulge * 0.5) * (1 - u * 0.06);
        const rz = (1.98 + swell * 0.44 + tuft + pecBulge) * (1 - u * 0.05);
        const col = lerpHex(PARFAIT_CUB_PAL.furDeep, PARFAIT_CUB_PAL.furBright, clamp(u * 0.62 + sa * 0.22 + 0.25, 0, 1));
        return { x: ca * rx, y, z: z + sa * rz, color: col, flex: 1.4 };
      },
      { tile: 7, matClass: 6 }
    );

    // Sculpted glacier-fur & ice-crystal bio-calyx fusing the dorsal Parfait Jar into the silverback cub's trapezius!
    b.sym((s) => {
      b.ball('furCream', 1.18, 1, s * 1.95, 1.55, 0.35, 1.15, 0.88, 1.05);
      b.ball('furShadow', 0.98, 1, s * 1.45, 1.18, -1.42, 1.12, 1.05, 1.15);
      pushHexCrystal(b, {
        x: s * 1.48,
        y: 0.72,
        z: -1.85,
        r: 0.36,
        len: 1.55,
        rx: -0.34,
        rz: -s * 0.32,
        baseHex: PARFAIT_CUB_PAL.iceDark,
        tipHex: PARFAIT_CUB_PAL.iceCore,
        glow: 0.65,
      });
      // Living berry-compote cryo-vascular veins pulsing from dorsal parfait organ into the sternum Frost-Heart!
      pushVascularVein(b, {
        pts: [
          [s * 0.95, 1.55, -1.52],
          [s * 1.78, 2.08, 0.15],
          [s * 1.35, 1.38, 1.68],
          [s * 0.38, 0.88, 2.14],
        ],
        r0: 0.24,
        r1: 0.14,
        baseHex: PARFAIT_CUB_PAL.strapDark,
        pulseHex: PARFAIT_CUB_PAL.compote,
        glow: 0.95,
      });
      // Embedded cryo-berry dermal gland blisters on upper deltoid fur
      pushGlandBlister(b, {
        x: s * 1.92,
        y: 1.88,
        z: -0.35,
        nx: s * 0.8,
        ny: 0.5,
        nz: -0.2,
        r: 0.34,
        rimHex: PARFAIT_CUB_PAL.furShadow,
        sacHex: PARFAIT_CUB_PAL.compote,
        coreHex: PARFAIT_CUB_PAL.berry,
      });
    });
    b.cyl('strapDark', 0.66, 0.66, 0.28, 12, 0, 0.88, 2.12, Math.PI * 0.5, 0, 0);
    // Pulsing frost-heart sternum organ (`flex = 2.85`)!
    b.flex(2.85).gball('iceCore', 1.55, 0.52, 1, 0, 0.88, 2.22, 1.05, 1.08, 0.68).flex(0);

    // Strapped Glass Yogurt-Parfait Jar Backpack on dorsal back (`z = -1.95`, tilted at `-0.24` rad)
    const jz = -1.95;
    const jy = 1.15;
    b.cyl('granola', 1.34, 1.18, 0.95, 14, 0, jy - 0.85, jz - 0.15, -0.22, 0, 0);
    b.flex(2.65);
    b.cyl('compote', 1.42, 1.34, 0.88, 14, 0, jy - 0.02, jz - 0.34, -0.22, 0, 0);
    b.gcyl('compote', 1.15, 1.44, 1.36, 0.34, 14, 0, jy + 0.32, jz - 0.42, -0.22, 0, 0);
    b.cyl('furBright', 1.46, 1.42, 0.95, 14, 0, jy + 0.82, jz - 0.53, -0.22, 0, 0);
    b.flex(0);
    b.torus('jarGlass', 1.52, 0.22, 0, jy + 1.28, jz - 0.64, Math.PI * 0.5 - 0.22, 0, 0, 14);
    b.torus('jarGlass', 1.26, 0.16, 0, jy - 1.28, jz - 0.05, Math.PI * 0.5 - 0.22, 0, 0, 14);
    b.flex(2.65).cone('furBright', 1.28, 1.35, 12, 0, jy + 1.85, jz - 0.76, -0.22, 0, 0).flex(0);
    b.ball('strawberry', 0.54, 1, -0.45, jy + 1.75, jz - 0.42, 1.0, 1.15, 0.85);
    b.ball('berry', 0.36, 1, 0.62, jy + 1.65, jz - 0.55);
    b.ball('berry', 0.32, 1, 0.25, jy + 1.58, jz - 1.18);
    b.ball('granolaDark', 0.28, 1, -0.58, jy + 1.52, jz - 1.05, 1.25, 0.85, 1.1);

    body.add(buildChar(b, true));
  }

  // 2. CUTE YETI CUB HEAD + TWIN BLUE PARFAIT-SPOON EARS/HORNS + WHIPPED-CREAM TOPPING SWIRL (`world y up to ~10.4u`)
  const head = new THREE.Group();
  head.position.set(0, 2.55, 0.72);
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

    // Iconic Twin Blue Parfait Tasting-Spoon Ears/Horns flaring outward from temples!
    b.sym((s) => {
      pushSweptTube(
        b,
        [[s * 1.18, 1.08, 0.08], [s * 1.85, 1.38, 0.08], [s * 2.45, 1.68, 0.06]],
        () => 0.16,
        { tubularSegs: 6, radialSegs: 7, sx: 1.1, sy: 0.7, color: PARFAIT_CUB_PAL.spoonBlue, tile: 11, matClass: 7 }
      );
      b.ball('spoonBlue', 0.68, 1, s * 2.68, 1.82, 0.05, 1.25, 0.82, 0.36, 0.15, -s * 0.15, s * 0.48);
      b.ball('spoonRim', 0.48, 1, s * 2.66, 1.84, 0.16, 1.12, 0.68, 0.22, 0.15, -s * 0.15, s * 0.48);
    });

    // Churning Whipped-Cream Swirl Crown Tuft on top of head (`y = +1.85..+3.95` -> world `y = 10.35u`!)
    pushSweptTube(
      b,
      [
        [0, 1.65, 0.05],
        [0.18, 2.45, 0.12],
        [-0.12, 3.25, -0.05],
        [0.08, 3.88, -0.22],
      ],
      (u) => (1 - u * 0.78) * 1.18,
      { tubularSegs: 10, radialSegs: 10, color: PARFAIT_CUB_PAL.furBright, tile: 7, matClass: 6, flex: 2.62 }
    );
    b.ball('strawberry', 0.52, 1, -0.58, 2.25, 0.48, 1.05, 1.15, 0.78, 0.25, 0, 0.35);
    b.ball('strawHeart', 0.34, 1, -0.62, 2.28, 0.72, 0.85, 0.95, 0.32, 0.25, 0, 0.35);
    b.ball('berry', 0.34, 1, 0.62, 2.18, 0.55);
    b.ball('berry', 0.3, 1, 0.45, 2.45, -0.45);
    b.ball('granola', 0.25, 1, -0.35, 2.08, -0.58, 1.25, 0.85, 1.1);

    head.add(buildChar(b, false));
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

  // 3. LONG STOCKY KNUCKLE-WALKING BRAWLER FOREARMS WITH FROST-BLUE 3-TOED PAWS (no giant gauntlets!)
  /** @param {1 | -1} side */
  const makeArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 2.38, 1.45, 0.45);
    body.add(arm);
    const b = new Builder(PARFAIT_CUB_PAL);
    addJointBulb(b, { rx: 1.05, ry: 1.02, rz: 1.02, topHex: PARFAIT_CUB_PAL.furBright, botHex: PARFAIT_CUB_PAL.furShadow, tile: 7, matClass: 6 });
    pushMuscularLimb(b, {
      kind: 'upperArm',
      side,
      pts: [
        [0, 0.05, 0],
        [side * 0.52, -1.95, 0.58],
        [side * 0.38, -4.35, 0.92],
      ],
      r0: 0.96,
      r1: 1.12,
      muscleAmp: 1.24,
      sulcusColor: PARFAIT_CUB_PAL.furDeep,
      color: (u) => lerpHex(PARFAIT_CUB_PAL.furBright, PARFAIT_CUB_PAL.furShadow, u * 0.55),
      tile: 7,
      matClass: 6,
    });
    // Sculpted arched frost-blue 3-toed Yeti-cub knuckle paw (`y = -4.95`, resting near street level!)
    b.ball('ice', 0.88, 2, side * 0.38, -4.72, 1.06, 0.98, 0.48, 1.08);
    for (let c = -1; c <= 1; c++) {
      const cx = side * 0.38 + c * 0.46;
      b.ball('ice', 0.28, 1, cx, -4.76, 1.66);
      pushCurvedHorn(b, {
        pts: [
          [cx, -4.72, 1.72],
          [cx + c * 0.08, -4.88, 2.08],
          [cx + c * 0.12, -5.08, 2.38],
        ],
        r0: 0.25,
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

  // 4. MUSCULAR HIND LEGS WITH ARCHED FROST-BLUE 3-TOED PAWS (`world y = 0`)
  /** @param {1 | -1} side */
  const makeLeg = (side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 1.48, -1.05, -0.18);
    body.add(leg);
    const b = new Builder(PARFAIT_CUB_PAL);
    addJointBulb(b, { rx: 0.96, ry: 0.9, rz: 0.96, topHex: PARFAIT_CUB_PAL.furCream, botHex: PARFAIT_CUB_PAL.furDeep, tile: 7, matClass: 6 });
    pushMuscularLimb(b, {
      kind: 'thigh',
      side,
      pts: [
        [0, 0, 0],
        [side * 0.16, -1.35, -0.12],
        [side * 0.14, -2.45, 0.18],
      ],
      r0: 0.98,
      r1: 0.84,
      muscleAmp: 1.2,
      sulcusColor: PARFAIT_CUB_PAL.furDeep,
      color: (u) => lerpHex(PARFAIT_CUB_PAL.furCream, PARFAIT_CUB_PAL.furDeep, u * 0.5),
      tile: 7,
      matClass: 6,
    });
    b.ball('iceDark', 0.86, 2, side * 0.14, -2.46, 0.45, 0.96, 0.42, 1.22);
    for (let c = -1; c <= 1; c++) {
      const cx = side * 0.14 + c * 0.44;
      b.ball('ice', 0.26, 1, cx, -2.5, 1.18);
      pushCurvedHorn(b, {
        pts: [
          [cx, -2.46, 1.22],
          [cx + c * 0.08, -2.6, 1.56],
          [cx + c * 0.12, -2.76, 1.86],
        ],
        r0: 0.24,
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
    baseBodyY: 3.85,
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
