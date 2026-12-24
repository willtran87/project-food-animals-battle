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
import { addAnkle } from '../gfx/bend-bone.js';
import { Builder, createToonMaterial } from '../gfx/build.js';
import { pushCurvedHorn, pushHexCrystal, pushMuscularLimb, pushOrganicScute } from '../gfx/anatomy.js';
import {
  pushGodzillaDorsalSpines,
} from '../gfx/godzilla-detail.js';
import {
  pushArtisanLoafDome,
  pushDrapedMeltedCheese,
  pushGlandBlister,
  pushOrganicButterPat,
  pushVascularVein,
} from '../gfx/culinary-sculpt.js';
import { pushBaconRibbon } from '../gfx/titan-detail.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from '../gfx/sculpt.js';
import { addJointBulb, getContactShadowAlphaTex } from './sockets.js';
import { beginCompanionSkin, pushPaw, weldCompanionSkin } from './companion-skin.js';
import { clamp } from '../core/util.js';

/** @type {THREE.BufferGeometry | null} */
let _minionShadowGeo = null;
/** @type {THREE.MeshBasicMaterial | null} */
let _minionShadowMat = null;

/**
 * Create a single oval ground-contact shadow disc sized to a half-scale minion's stance.
 * Shares a single unit geometry & material across all minions (`mesh.scale` carries `(rx, rz)`).
 * @param {number} rx
 * @param {number} rz
 */
export function createMinionShadowMesh(rx, rz) {
  if (!_minionShadowGeo) {
    _minionShadowGeo = new THREE.CircleGeometry(1.12, 16);
    _minionShadowGeo.rotateX(-Math.PI / 2);
  }
  if (!_minionShadowMat) {
    _minionShadowMat = new THREE.MeshBasicMaterial({
      color: 0x0d1226,
      alphaMap: getContactShadowAlphaTex(),
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      toneMapped: false,
    });
  }
  const mesh = new THREE.Mesh(_minionShadowGeo, _minionShadowMat);
  mesh.position.y = 0.05;
  mesh.scale.set(rx, 1, rz);
  mesh.userData.baseRx = rx;
  mesh.userData.baseRz = rz;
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
  butter: 0xdca82e,
  butterRich: 0xb8781a,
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
  beginCompanionSkin();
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
        const flankMuscle = 0.14 * Math.cos(ang * 4) * swell;
        const rx = 2.08 * (0.58 + 0.5 * swell) + flankMuscle;
        const ry = 1.34 * (0.58 + 0.52 * swell);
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
      { tile: 2, matClass: 1, hull: true }
    );

    b.sym((s) => {
      for (let k = 0; k < 4; k++) {
        pushOrganicScute(b, {
          x: s * (1.88 + Math.sin((k / 3) * Math.PI) * 0.32),
          y: 0.12,
          z: -1.6 + k * 1.05,
          w: 0.68,
          h: 0.64,
          d: 0.48,
          ry: s * 1.48,
          keel: 0.4,
          baseHex: BUTTERBACK_PAL.crust,
          ridgeHex: lerpHex(BUTTERBACK_PAL.crust, BUTTERBACK_PAL.scaleTop, 0.28),
        });
      }
    });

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
      drapeDrop: 0.14,
      cheeseHex: BUTTERBACK_PAL.butterRich,
      hotHex: BUTTERBACK_PAL.toast,
      flex: 2.42,
    });

    b.sym((s) => {
      pushBaconRibbon(
        b,
        [
          [s * 1.35, 2.74, 1.85],
          [s * 2.15, 2.68, 0.15],
          [s * 1.48, 2.72, -1.95],
        ],
        0.38,
        0x7c2618,
        0xf4d5a6
      );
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
      crownHex: BUTTERBACK_PAL.toast,
    });
    for (const [sx, sz] of [
      [-0.85, 1.2],
      [0.92, 1.1],
      [-1.25, -0.3],
      [1.22, -0.4],
      [-0.72, -1.55],
      [0.82, -1.45],
    ]) {
      b.ball(0xfff0c4, 0.14, 0, sx, 4.46, sz, 1.3, 0.55, 0.85);
    }

    const drips = [
      [1.78, 4.02, 0.72, 1.15],
      [1.12, 3.92, 1.98, 1.18],
      [-1.82, 4.02, -0.42, 1.12],
    ];
    for (const [dx, dy, dz, dh] of drips) {
      pushSweptTube(
        b,
        [
          [dx * 0.88, dy + 0.28, dz * 0.9],
          [dx * 1.0, dy - dh * 0.42, dz * 1.0],
          [dx * 0.96, dy - dh * 0.88, dz * 0.96],
        ],
        (u) => (u < 0.72 ? 0.19 - u * 0.06 : 0.15 + (u - 0.72) * 0.24),
        { tubularSegs: 7, radialSegs: 8, color: BUTTERBACK_PAL.butterRich, tile: 6, matClass: 2, flex: 2.38 }
      );
    }

    body.add(buildChar(b, true));

    butterOrgan.position.set(0, 4.88, -0.12);
    const bb = new Builder(BUTTERBACK_PAL);
    pushOrganicButterPat(bb, {
      x: 0,
      y: 0,
      z: 0,
      r: 1.48,
      thick: 0.98,
      ry: 0.24,
      butterHex: BUTTERBACK_PAL.butterRich,
      richHex: BUTTERBACK_PAL.toast,
      matClass: 5,
    });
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
      { tile: 2, matClass: 1, hull: true }
    );
    // Expressive snapping-turtle brow scutes, recessed amber slit-pupil eyes, nostrils & hooked beak
    b.sym((s) => {
      b.ball('scaleTop', 0.38, 1, s * 0.88, 0.58, 1.16, 0.84, 1.0, 0.96);
      b.gball('eye', 1.22, 0.31, 1, s * 0.94, 0.58, 1.2, 0.82, 0.98, 0.92);
      b.ball('pupil', 0.16, 1, s * 1.08, 0.58, 1.3, 0.36, 1.12, 0.65);
      b.gball(0xffffff, 1.2, 0.075, 0, s * 1.1, 0.68, 1.38);
      pushOrganicScute(b, {
        x: s * 0.86,
        y: 0.94,
        z: 1.18,
        w: 0.54,
        h: 0.24,
        d: 0.72,
        ry: s * 0.34,
        rz: -s * 0.28,
        keel: 0.32,
        baseHex: BUTTERBACK_PAL.crust,
        ridgeHex: BUTTERBACK_PAL.toast,
      });
      b.ball('scaleSpot', 0.1, 0, s * 0.26, 0.44, 2.22);
    });
    pushCurvedHorn(b, {
      pts: [[0, 0.34, 1.95], [0, 0.08, 2.34], [0, -0.34, 2.42]],
      r0: 0.44,
      baseHex: BUTTERBACK_PAL.bellyDeep,
      tipHex: BUTTERBACK_PAL.claw,
    });
    head.add(buildChar(b, false));

    // Soft warm-cream gular throat pouch nestled neatly beneath lower jaw (zero neon-yellow chin blob!)
    throatSac.position.set(0, -0.44, 0.48);
    const tb = new Builder(BUTTERBACK_PAL);
    tb.flex(2.35).ball('belly', 0.48, 2, 0, 0, 0, 1.05, 0.64, 1.08).flex(0);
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

  // 3. FOUR 2-JOINTED CHUNKY SPOTTED QUADRUPEDAL TORTOISE LEGS (`leg -> shin` for natural knee flexion!)
  /** @param {1 | -1} side @param {boolean} isFront */
  const makeQuadLeg = (side, isFront) => {
    const leg = new THREE.Group();
    leg.position.set(side * (isFront ? 1.72 : 1.64), -0.45, isFront ? 1.55 : -1.65);
    body.add(leg);
    {
      const b = new Builder(BUTTERBACK_PAL);
      addJointBulb(b, { rx: 0.84, ry: 0.8, rz: 0.84, topHex: BUTTERBACK_PAL.scaleMid, botHex: BUTTERBACK_PAL.scaleTop, tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: isFront ? 'upperArm' : 'thigh',
        side,
        pts: [
          [0, 0.08, 0],
          [side * 0.24, -0.85, isFront ? 0.14 : -0.1],
          [side * 0.34, -1.72, isFront ? 0.22 : -0.04],
        ],
        r0: 0.84,
        r1: 0.72,
        muscleAmp: 0.32,
        sulcusColor: lerpHex(BUTTERBACK_PAL.scaleTop, BUTTERBACK_PAL.scaleMid, 0.55),
        color: (u, sa) =>
          Math.sin(u * 11 + sa * 5) > 0.72
            ? lerpHex(BUTTERBACK_PAL.scaleTop, BUTTERBACK_PAL.scaleSpot, 0.65)
            : lerpHex(BUTTERBACK_PAL.scaleTop, BUTTERBACK_PAL.scaleMid, clamp(0.65 - u * 0.25 + sa * 0.2, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushOrganicScute(b, {
        x: side * 0.82,
        y: -0.95,
        z: isFront ? 0.18 : -0.08,
        w: 0.74,
        h: 1.05,
        d: 0.46,
        ry: side * 1.35,
        baseHex: BUTTERBACK_PAL.crust,
        ridgeHex: lerpHex(BUTTERBACK_PAL.crust, BUTTERBACK_PAL.scaleTop, 0.28),
      });
      leg.add(buildChar(b, false));
    }

    const shin = new THREE.Group();
    shin.position.set(side * 0.34, -1.66, isFront ? 0.22 : -0.04);
    leg.add(shin);
    leg.userData.shin = shin;
    {
      const sb = new Builder(BUTTERBACK_PAL);
      addJointBulb(sb, { rx: 0.72, ry: 0.68, rz: 0.72, topHex: BUTTERBACK_PAL.scaleMid, botHex: BUTTERBACK_PAL.scaleTop, tile: 2, matClass: 1 });
      pushOrganicScute(sb, {
        x: side * 0.14,
        y: -0.08,
        z: isFront ? 0.56 : 0.52,
        w: 0.72,
        h: 0.64,
        d: 0.34,
        rx: -0.14,
        ry: side * 0.32,
        keel: 0.38,
        baseHex: BUTTERBACK_PAL.crust,
        ridgeHex: BUTTERBACK_PAL.toast,
        rimHex: BUTTERBACK_PAL.scaleTop,
      });
      pushMuscularLimb(sb, {
        kind: isFront ? 'forearm' : 'calf',
        side,
        pts: [
          [0, 0.06, 0],
          [side * 0.04, -0.75, isFront ? 0.1 : 0.04],
          [side * 0.06, -1.52, isFront ? 0.16 : 0.08],
        ],
        r0: 0.72,
        r1: 0.62,
        muscleAmp: 0.28,
        sulcusColor: lerpHex(BUTTERBACK_PAL.scaleTop, BUTTERBACK_PAL.scaleMid, 0.55),
        color: (u) => lerpHex(BUTTERBACK_PAL.scaleMid, BUTTERBACK_PAL.scaleTop, u * 0.32),
        tile: 2,
        matClass: 1,
      });
      const fz = isFront ? 0.3 : 0.16;
      pushPaw(sb, { x: side * 0.06, y: -1.48, z: fz, w: 0.77, h: 0.31, len: 0.87, hex: BUTTERBACK_PAL.scaleMid, soleHex: BUTTERBACK_PAL.bellyDeep, tile: 2, matClass: 1 });
      for (let c = -1; c <= 1; c++) {
        const cx = side * 0.06 + c * 0.36;
        const cz = (isFront ? 0.78 : 0.64) + (c === 0 ? 0.12 : 0);
        sb.ball('scaleLight', 0.2, 1, cx, -1.5, cz);
        pushCurvedHorn(sb, {
          pts: [
            [cx, -1.48, cz + 0.05],
            [cx + c * 0.07, -1.6, cz + 0.36],
            [cx + c * 0.11, -1.72, cz + 0.64],
          ],
          r0: 0.2,
          r1: 0.05,
          baseHex: BUTTERBACK_PAL.bellyDeep,
          tipHex: BUTTERBACK_PAL.claw,
        });
      }
      shin.add(buildChar(sb, false));
      addAnkle(leg, shin, [side * 0.05, -1.2, isFront ? 0.13 : 0.06]);
    }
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
        hull: true,
      }
    );
    pushGodzillaDorsalSpines(b, {
      count: 2,
      y0: 0.35,
      y1: 0.18,
      z0: -0.45,
      z1: -1.45,
      len: 0.58,
      r0: 0.24,
      baseHex: BUTTERBACK_PAL.crust,
      tipHex: BUTTERBACK_PAL.toast,
    });
    tail.add(buildChar(b, false));
  }

  return weldCompanionSkin({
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
  });
}

const PARFAIT_CUB_PAL = {
  furBright: 0xdbe4f0,
  furCream: 0xc8d6e8,
  furShadow: 0x94b0d4,
  furDeep: 0x6b89b0,
  skinBlue: 0x3b5c85,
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
  beginCompanionSkin();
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
        const pecBulge = sa > 0.22 && u > 0.42 ? 0.32 * (1 - Math.exp(-ca * ca * 16)) * flare : 0;
        const tuft = 0.12 * Math.cos(ang * 7) * flare;
        const rx = 1.62 - waistPinch * 0.8 + flare * 0.78 + tuft + pecBulge * 0.6;
        const rz = 1.5 - waistPinch * 0.6 + flare * 0.56 + tuft + pecBulge;
        const chestOv = Math.pow((u - 0.62) / 0.2, 2) + Math.pow(ca / (0.58 + (u - 0.44) * 0.32), 2);
        const feather = sa > 0.44 && chestOv < 1.1 ? clamp((1.1 - chestOv) * 2.1, 0, 1) * clamp((sa - 0.44) * 2.5, 0, 1) : 0;
        const baseFur = lerpHex(PARFAIT_CUB_PAL.furDeep, PARFAIT_CUB_PAL.furBright, clamp(u * 0.62 + sa * 0.22 + 0.25, 0, 1));
        const col = feather > 0 ? lerpHex(baseFur, PARFAIT_CUB_PAL.skinBlue, feather * 0.78) : baseFur;
        return { x: ca * rx, y, z: z + sa * rz, color: col, flex: 1.4 };
      },
      { tile: 10, matClass: 6, hull: true }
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
    b.torus('granola', 0.54, 0.12, 0, 1.18, 1.72, 0, 0, 0, 12);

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
    hb.flex(2.4);
    hb.ball('strawberry', 0.52, 2, 0, 0, 0, 0.96, 1.14, 0.68);
    // Reset flex(0) before seeds, calyx & catchlight so GPU organPulse never bloats tiny berry seeds!
    hb.flex(0);
    hb.ball('granola', 0.055, 0, -0.18, 0.1, 0.35);
    hb.ball('granola', 0.055, 0, 0.18, -0.06, 0.35);
    hb.ball('granola', 0.055, 0, 0.02, -0.22, 0.34);
    hb.ball(0x4eb044, 0.16, 1, 0, 0.52, 0.08, 1.55, 0.55, 1.0);
    hb.sym((s) =>
      pushCurvedHorn(hb, {
        pts: [[0, 0.48, 0.08], [s * 0.22, 0.62, 0.14], [s * 0.4, 0.5, 0.12]],
        r0: 0.1,
        r1: 0.025,
        baseHex: 0x267e36,
        tipHex: 0x6ae05c,
        tile: 5,
        matClass: 4,
      })
    );
    hb.ball(0xffdce2, 0.055, 0, -0.16, 0.22, 0.36);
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
      { tile: 10, matClass: 6, hull: true }
    );

    // Sculpted simian frost-blue face mask + bright expressive cryo-cyan eyes + curved fur brow ridges
    b.ball('skinBlue', 1.05, 2, 0, 0.62, 1.18, 0.95, 0.52, 0.44);
    b.sym((s) => {
      b.gball('ice', 1.18, 0.26, 1, s * 0.56, 0.68, 1.54, 0.92, 1.06, 0.68);
      b.ball('eye', 0.14, 1, s * 0.58, 0.68, 1.66, 0.85, 1.05, 0.55);
      b.gball('eyeShine', 1.22, 0.08, 0, s * 0.63, 0.76, 1.72);
      b.ball('furDeep', 0.1, 0, s * 0.18, 0.46, 1.62);
      pushOrganicScute(b, {
        x: s * 0.58,
        y: 0.98,
        z: 1.54,
        w: 0.82,
        h: 0.28,
        d: 0.48,
        rz: s * 0.24,
        baseHex: PARFAIT_CUB_PAL.furShadow,
        ridgeHex: PARFAIT_CUB_PAL.furBright,
        tile: 10,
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
        tile: 10,
        matClass: 6,
        flex: 2.62,
      }
    );

    head.add(buildChar(b, false));

    // Articulated Plush Rounded Frost-Tipped Yeti-Cub Ears (`earSpoonL`, `earSpoonR` — soft rounded bear-cub silhouettes!)
    for (const [s, eNode] of /** @type {const} */ ([[1, earSpoonL], [-1, earSpoonR]])) {
      eNode.position.set(s * 1.14, 1.16, 0.08);
      const eb = new Builder(PARFAIT_CUB_PAL);
      eb.ball('furBright', 0.58, 2, s * 0.38, 0.34, -0.06, 1.08, 1.14, 0.62, 0, -s * 0.18, -s * 0.28);
      eb.ball('ice', 0.34, 1, s * 0.44, 0.38, 0.14, 0.92, 0.96, 0.36, 0, -s * 0.18, -s * 0.28);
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
      { tubularSegs: 8, radialSegs: 8, sx: 1.15, sy: 0.78, color: PARFAIT_CUB_PAL.furCream, tile: 10, matClass: 6 }
    );
    b.sym((s) => {
      pushCurvedHorn(b, {
        pts: [[s * 0.56, 0.04, 0.68], [s * 0.64, 0.24, 0.78], [s * 0.66, 0.44, 0.74]],
        r0: 0.15,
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
    addJointBulb(b, { rx: 0.9, ry: 0.9, rz: 0.9, topHex: PARFAIT_CUB_PAL.furBright, botHex: PARFAIT_CUB_PAL.furShadow, ruffAmp: 0.06, tile: 10, matClass: 6 });
    // Muscular elbow-bent silverback cub brawler arms with tapered wrist ruff & sapphire-ice shards!
    pushMuscularLimb(b, {
      kind: 'upperArm',
      side,
      pts: [
        [0, 0.05, 0],
        [side * 0.68, -2.15, -0.45],
        [side * 0.34, -4.35, 0.58],
      ],
      r0: 1.02,
      r1: 0.76,
      muscleAmp: 0.44,
      sulcusColor: lerpHex(PARFAIT_CUB_PAL.furShadow, PARFAIT_CUB_PAL.furDeep, 0.42),
      color: (u, sa) => lerpHex(PARFAIT_CUB_PAL.furShadow, PARFAIT_CUB_PAL.furBright, clamp(0.72 - u * 0.32 + sa * 0.2, 0, 1)),
      tile: 10,
      matClass: 6,
    });
    for (let k = 0; k < 2; k++) {
      pushCurvedHorn(b, {
        pts: [
          [side * (0.98 - k * 0.14), -1.75 - k * 1.15, -0.25 + k * 0.35],
          [side * (1.28 - k * 0.14), -2.12 - k * 1.15, -0.56 + k * 0.28],
          [side * (1.12 - k * 0.14), -2.56 - k * 1.15, -0.72 + k * 0.22],
        ],
        r0: 0.26,
        r1: 0.07,
        baseHex: PARFAIT_CUB_PAL.furBright,
        tipHex: PARFAIT_CUB_PAL.furShadow,
        tile: 10,
        matClass: 6,
      });
    }
    pushHexCrystal(b, {
      x: side * 0.72,
      y: -3.15,
      z: 0.18,
      r: 0.26,
      len: 1.06,
      rx: 0.42,
      rz: -side * 0.34,
      baseHex: PARFAIT_CUB_PAL.iceDark,
      tipHex: PARFAIT_CUB_PAL.iceCore,
    });
    pushHexCrystal(b, {
      x: side * 0.56,
      y: -3.85,
      z: 0.46,
      r: 0.22,
      len: 0.84,
      rx: 0.56,
      rz: -side * 0.24,
      baseHex: PARFAIT_CUB_PAL.ice,
      tipHex: PARFAIT_CUB_PAL.iceCore,
    });
    b.ball('furCream', 0.76, 2, side * 0.34, -4.25, 0.58, 1.04, 0.58, 1.04);
    b.ball('skinBlue', 0.72, 2, side * 0.34, -4.64, 0.74, 0.96, 0.48, 1.08);
    for (let c = -1; c <= 1; c++) {
      const cx = side * 0.34 + c * 0.36;
      b.ball('iceDark', 0.22, 1, cx, -4.72, 1.24);
      pushCurvedHorn(b, {
        pts: [
          [cx, -4.68, 1.28],
          [cx + c * 0.06, -4.86, 1.58],
          [cx + c * 0.09, -5.04, 1.86],
        ],
        r0: 0.2,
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

  // 4. 2-JOINTED FURRY HIND LEGS WITH ARCHED FROST-BLUE 3-TOED PAWS (`leg -> shin`, `world y = 0`)
  /** @param {1 | -1} side */
  const makeLeg = (side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 1.24, -1.15, -0.18);
    body.add(leg);
    {
      const b = new Builder(PARFAIT_CUB_PAL);
      addJointBulb(b, { rx: 0.98, ry: 0.94, rz: 0.98, topHex: PARFAIT_CUB_PAL.furCream, botHex: PARFAIT_CUB_PAL.furDeep, tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'thigh',
        side,
        pts: [
          [0, 0.06, 0],
          [side * 0.14, -0.88, -0.08],
          [side * 0.12, -1.72, 0.04],
        ],
        r0: 1.04,
        r1: 0.88,
        muscleAmp: 0.46,
        sulcusColor: lerpHex(PARFAIT_CUB_PAL.furShadow, PARFAIT_CUB_PAL.furDeep, 0.45),
        color: (u) => lerpHex(PARFAIT_CUB_PAL.furCream, PARFAIT_CUB_PAL.furShadow, u * 0.5),
        tile: 10,
        matClass: 6,
      });
      leg.add(buildChar(b, false));
    }

    const shin = new THREE.Group();
    shin.position.set(side * 0.12, -1.68, 0.04);
    leg.add(shin);
    leg.userData.shin = shin;
    {
      const sb = new Builder(PARFAIT_CUB_PAL);
      addJointBulb(sb, { rx: 0.86, ry: 0.8, rz: 0.86, topHex: PARFAIT_CUB_PAL.furCream, botHex: PARFAIT_CUB_PAL.furDeep, tile: 10, matClass: 6 });
      pushMuscularLimb(sb, {
        kind: 'calf',
        side,
        pts: [
          [0, 0.05, 0],
          [0, -0.8, 0.05],
          [0, -1.62, 0.14],
        ],
        r0: 0.84,
        r1: 0.68,
        muscleAmp: 0.36,
        sulcusColor: lerpHex(PARFAIT_CUB_PAL.furShadow, PARFAIT_CUB_PAL.furDeep, 0.4),
        color: (u) => lerpHex(PARFAIT_CUB_PAL.furCream, PARFAIT_CUB_PAL.furShadow, 0.32 + u * 0.5),
        tile: 10,
        matClass: 6,
      });
      pushPaw(sb, { x: 0, y: -1.6, z: 0.38, w: 0.71, h: 0.3, len: 0.89, hex: PARFAIT_CUB_PAL.iceDark, soleHex: PARFAIT_CUB_PAL.furDeep, tile: 10, matClass: 6 });
      for (let c = -1; c <= 1; c++) {
        const cx = c * 0.36;
        sb.ball('ice', 0.22, 1, cx, -1.64, 1.04);
        pushCurvedHorn(sb, {
          pts: [
            [cx, -1.6, 1.08],
            [cx + c * 0.07, -1.74, 1.38],
            [cx + c * 0.1, -1.88, 1.64],
          ],
          r0: 0.2,
          r1: 0.05,
          baseHex: PARFAIT_CUB_PAL.ice,
          tipHex: PARFAIT_CUB_PAL.iceCore,
        });
      }
      shin.add(buildChar(sb, false));
      addAnkle(leg, shin, [0, -1.28, 0.1]);
    }
    return leg;
  };
  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  return weldCompanionSkin({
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
  });
}
