// @ts-check
/**
 * 03 · TARO HYDRA (`boba_basilisk`) Dorsal Translucent Boba Tea Cup (`src/gfx/basilisk-cup.js`).
 *
 * Replaces the old volcanic taro caldera with the iconic title-screen centerpiece:
 *  - Tilted clear-frosted translucent plastic tapered boba cup (`THREE.FrontSide`, watertight outward winding)
 *    with rolled icy cyan-white lip rim & molded collar rings
 *  - Visible pastel lavender-taro milk tea core + dozens of glossy black-plum tapioca pearls (`cauldronPearls`)
 *    seen clearly through the translucent plastic wall
 *  - Thick creamy-white overflowing cheese-foam crown with sculpted static lip drips + swirling top foam
 *    pool & 4 tilted faceted ice cubes (`cauldronFoam`)
 *  - Oversized candy-striped lavender & white boba straw (`strawOrgan`)
 *  - 3-stage breakable armor states (`intact`, additive `damaged` spill/fracture overlay, standalone `broken`)
 */
import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';
import { Builder } from './build.js';
import { pushCurvedHorn } from './anatomy.js';
import { pushGlossyBobaPearl } from './basilisk-parts.js';
import { pushVascularVein } from './culinary-sculpt.js';
import { lerpHex, pushCustomSculpt, pushLoftedOrganism, pushSweptTube } from './sculpt.js';
import { addJointBulb } from '../titans/sockets.js';

/**
 * Translucent crystal-clear plastic cup wall material calibrated so black boba pearls inside stay pitch-black.
 * @returns {THREE.MeshToonMaterial}
 */
export function createCupPlasticMaterial() {
  return new THREE.MeshToonMaterial({
    color: 0xffffff,
    emissive: 0xdaf0ff,
    emissiveIntensity: 0.14,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

/**
 * Translucent icy-crystal material for floating & meniscus ice cubes inside the boba tea cup.
 * @returns {THREE.MeshToonMaterial}
 */
export function createIceCubeMaterial() {
  return new THREE.MeshToonMaterial({
    color: 0xe6f9ff,
    emissive: 0x8cc8ff,
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.8,
    depthWrite: true,
    side: THREE.FrontSide,
  });
}

/**
 * Push a razor-sharp candy-striped oversized boba straw (lavender-purple & snow-white diagonal helical stripes).
 * @param {Builder} b
 * @param {Record<string, number>} PAL
 * @param {number} len
 * @param {number} radius
 */
function pushStripedBobaStraw(b, PAL, len, radius) {
  pushLoftedOrganism(
    b,
    44,
    26,
    (u, ang, ca, sa) => {
      const y = u * len;
      const topBevel = u > 0.9 ? (u - 0.9) * 1.4 : 0;
      const stripe = Math.sin(u * 28 + ang * 2);
      const col = stripe > 0 ? PAL.foam : PAL.straw;
      return {
        x: ca * radius,
        y: y + ca * radius * 0.22 * Math.max(0, (u - 0.7) / 0.3) + topBevel * sa * 0.12,
        z: sa * radius,
        color: col,
        flex: 2.15 + u * 0.35,
      };
    },
    { tile: 14, matClass: 6 }
  );
  b.cyl('strawBore', radius * 0.74, radius * 0.74, 0.24, 16, 0, len - 0.04, 0, 0.18, 0, 0);
}

/**
 * Build closed translucent-look ice cube meshes with crisp edge specular highlights.
 * @param {THREE.Group} parent
 * @param {THREE.Material} iceMat
 * @param {Array<[number, number, number, number, number, number, number]>} cubes
 */
function addTranslucentIceCubes(parent, iceMat, cubes) {
  const b = new Builder();
  for (const [cx, cy, cz, sz, rx, ry, rz] of cubes) {
    b.rbox(0xe6f9ff, sz, sz * 0.9, sz, cx, cy, cz, sz * 0.16, rx, ry, rz);
  }
  const grp = b.build(iceMat, { shadow: false, receiveShadow: false });
  if (grp.userData.solid) {
    grp.userData.solid.renderOrder = 1;
  }
  parent.add(grp);
}

/**
 * Push billowy snow-white cheese-foam rim collar and 11 chunky rounded lip drips hanging over the cup rim.
 * @param {Builder} b
 * @param {Record<string, number>} PAL
 */
function pushOverflowingCheeseFoam(b, PAL) {
  // Lush billowy snow-white cheese-foam collar crowning the rolled rim (`y = 6.22..6.86`, `z = -0.18`)
  pushLoftedOrganism(
    b,
    9,
    26,
    (u, ang, ca, sa) => {
      const lobe = 1 + 0.105 * Math.cos(ang * 7) + 0.055 * Math.sin(ang * 4);
      const tubeAng = u * Math.PI;
      const archR = 2.94 * lobe + Math.sin(tubeAng) * 0.6;
      const y = 6.24 + Math.sin(tubeAng) * 0.62 + 0.07 * Math.sin(ang * 6);
      const col = u < 0.25 ? lerpHex(PAL.cream, PAL.foam, 0.55 + u * 1.8) : PAL.foam;
      return {
        x: ca * archR,
        y,
        z: -0.18 + sa * archR,
        color: col,
        flex: 1.4,
      };
    },
    { tile: 2, matClass: 6 }
  );

  // 11 chunky organic rounded snow-white foam drips draping generously over the rim down the clear wall
  const dripSpecs = [
    [0.04, 1.86, 0.5],
    [0.54, 1.32, 0.4],
    [1.06, 1.72, 0.48],
    [1.62, 1.02, 0.38],
    [2.18, 1.48, 0.44],
    [2.76, 1.14, 0.38],
    [-0.48, 1.62, 0.46],
    [-1.02, 1.12, 0.38],
    [-1.56, 1.72, 0.46],
    [-2.14, 1.24, 0.4],
    [-2.68, 1.54, 0.42],
  ];
  for (const [ang, dropLen, w0] of dripSpecs) {
    const sx = Math.sin(ang);
    const cz = Math.cos(ang);
    const rTop = 3.34;
    const rBot = 3.34 - dropLen * 0.14;
    pushSweptTube(
      b,
      [
        [sx * (rTop - 0.16), 6.58, -0.18 + cz * (rTop - 0.16)],
        [sx * (rTop + 0.1), 6.38 - dropLen * 0.38, -0.18 + cz * (rTop + 0.1)],
        [sx * (rBot + 0.08), 6.38 - dropLen, -0.18 + cz * (rBot + 0.08)],
      ],
      (u) => w0 * (u < 0.72 ? 0.94 - u * 0.3 : 0.72 + Math.sin(((u - 0.72) / 0.28) * Math.PI) * 0.44),
      {
        tubularSegs: 9,
        radialSegs: 10,
        sx: 1.18,
        sy: 0.78,
        color: PAL.foam,
        tile: 2,
        matClass: 6,
      }
    );
  }
}

/**
 * Push ONLY the clean closed, outward-winding tapered plastic cup shell (`openEnded = false`) with zero opaque bars.
 * @param {THREE.Group} parent
 * @param {THREE.Material} cupMat
 */
function addTranslucentCupWall(parent, cupMat) {
  const cupGeo = new THREE.CylinderGeometry(3.28, 2.32, 6.2, 32, 1, false);
  const cupMesh = new THREE.Mesh(cupGeo, cupMat);
  cupMesh.position.set(0, 3.52, -0.18);
  cupMesh.renderOrder = 2;
  cupMesh.castShadow = false;
  cupMesh.receiveShadow = false;
  parent.add(cupMesh);
}

/**
 * Build the Boba Basilisk's 3-stage Dorsal Tilted Boba Tea Cup (`cauldron`), including swirling top foam
 * & ice cubes (`cauldronFoam`), visible swirling internal tapioca pearls (`cauldronPearls`), and oversized
 * candy-striped straw (`strawOrgan`).
 *
 * @param {THREE.Group} cauldronPivot
 * @param {(b: Builder, shadow?: boolean) => THREE.Group} buildChar
 * @param {Record<string, number>} PAL
 */
export function buildBasiliskBobaCupMeshes(cauldronPivot, buildChar, PAL) {
  const cupMat = createCupPlasticMaterial();
  const iceMat = createIceCubeMaterial();
  const cauldronIntact = new THREE.Group();
  const cauldronFoam = new THREE.Group();
  const strawOrgan = new THREE.Group();
  const cauldronPearls = new THREE.Group();

  {
    const b = new Builder(PAL);

    // 1. Dorsal Scale Saddle fusing the tilted cup cleanly into the Hydra's upper back (`aabbGap = 0`)
    addJointBulb(b, {
      x: 0,
      y: 0.24,
      z: 0.22,
      rx: 2.54,
      ry: 1.24,
      rz: 2.74,
      topHex: PAL.taroMid,
      botHex: PAL.taroDeep,
      ruffAmp: 0.07,
      tile: 2,
      matClass: 1,
    });

    // Caramel-gold sawtooth dorsal cradle spines seated strictly ALONG THE FRONT-OUTER JUNCTION (zero piercing cup wall!)
    b.sym((s) => {
      for (let k = 0; k < 4; k++) {
        const sy = 0.45 + k * 1.02;
        const sx = s * (1.72 + k * 0.14);
        const sz = 2.42 - k * 0.12;
        pushCurvedHorn(b, {
          pts: [
            [sx, sy, sz],
            [sx + s * 0.48, sy + 0.42, sz + 0.36],
            [sx + s * 0.86, sy + 0.88, sz + 0.68],
          ],
          r0: 0.28,
          r1: 0.04,
          keel: 0.38,
          baseHex: PAL.goldDark,
          tipHex: PAL.goldFin,
        });
      }
    });

    // 2. Solid Icy Cyan-White Cup Bottom Cap, Base Rim, Stepped Collar & Rolled Top Lip Rim
    b.cyl('cupRim', 2.34, 2.26, 0.22, 26, 0, 0.45, -0.18);
    b.torus('cupRim', 2.34, 0.16, 0, 0.48, -0.18, Math.PI * 0.5, 0, 0, 26);
    b.torus('cupRim', 3.2, 0.11, 0, 6.02, -0.18, Math.PI * 0.5, 0, 0, 28);
    b.torus('cupRim', 3.32, 0.26, 0, 6.56, -0.18, Math.PI * 0.5, 0, 0, 28);

    // 3. Narrowed Pastel Lavender-Taro Milk Tea Core so ALL 45 pitch-black pearls stand 100% proud inside plastic wall!
    pushLoftedOrganism(
      b,
      14,
      24,
      (u, ang, ca, sa) => {
        const y = 0.65 + u * 4.5;
        const r = lerp(1.62, 2.36, clamp(u, 0, 1)) + Math.sin(u * 9 + ang * 2) * 0.04;
        const swirl = 0.5 + 0.5 * Math.sin(u * 10 + ang * 3);
        const teaHex = lerpHex(PAL.cupTeaDeep, PAL.cupTea, clamp(u * 0.72 + swirl * 0.28, 0, 1));
        return {
          x: ca * r,
          y,
          z: -0.18 + sa * r,
          color: u > 0.8 ? lerpHex(teaHex, PAL.taroLight, ((u - 0.8) / 0.2) * 0.55) : teaHex,
          flex: 1.25,
        };
      },
      { tile: 14, matClass: 6 }
    );

    // 4. Billowy Snow-White Cheese-Foam Crown + 11 Chunky Lip Drips
    pushOverflowingCheeseFoam(b, PAL);

    const solidGroup = buildChar(b, true);
    if (solidGroup.userData.solid) solidGroup.userData.solid.renderOrder = 0;
    cauldronIntact.add(solidGroup);

    // 2 large translucent-look glistening ice cubes visible at the lavender tea meniscus inside the clear wall!
    addTranslucentIceCubes(cauldronIntact, iceMat, [
      [-1.36, 5.38, 1.32, 1.32, 0.28, 0.48, -0.22],
      [1.28, 5.26, -1.68, 1.24, -0.34, -0.52, 0.26],
    ]);

    // 5. 45 Pitch-Black Glossy Boba Pearls (`cauldronPearls`, sitting proudly around the lower tea core!)
    cauldronPearls.position.set(0, 2.25, -0.18);
    cauldronPearls.userData.restY = 2.25;
    const pb = new Builder(PAL);
    pb.flex(2.45);
    const pearlRings = [
      { count: 13, py: -1.25, rad: 1.84 },
      { count: 12, py: -0.58, rad: 1.98 },
      { count: 11, py: 0.08, rad: 2.12 },
      { count: 9, py: 0.74, rad: 2.26 },
    ];
    for (let ring = 0; ring < pearlRings.length; ring++) {
      const { count, py, rad } = pearlRings[ring];
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ring * 0.46;
        const jitterY = ((i % 3) - 1) * 0.13;
        const pr = 0.36 + ((i + ring) % 2) * 0.06;
        pushGlossyBobaPearl(pb, Math.cos(a) * rad, py + jitterY, Math.sin(a) * rad, pr);
      }
    }
    pb.flex(0);
    const pearlGroup = buildChar(pb, false);
    if (pearlGroup.userData.solid) pearlGroup.userData.solid.renderOrder = 1;
    cauldronPearls.add(pearlGroup);
    cauldronIntact.add(cauldronPearls);

    // 6. Swirling Top Snow-White Foam Pool & Large Translucent Ice Cubes (`cauldronFoam`)
    cauldronFoam.position.set(0, 6.02, -0.18);
    const fb = new Builder(PAL);
    pushLoftedOrganism(
      fb,
      10,
      20,
      (u, ang, ca, sa) => {
        const swirl = ang + u * 1.4;
        const wave = 0.08 * Math.cos(swirl * 5) * (1 - u);
        const y = Math.sin(u * Math.PI * 0.5) * 0.56 + wave;
        const r = (1 - u * 0.88) * (2.82 + 0.1 * Math.cos(swirl * 4));
        return {
          x: ca * r,
          y,
          z: sa * r,
          color: lerpHex(PAL.cream, PAL.foam, clamp(u * 0.45 + 0.55, 0, 1)),
          flex: 2.3 + u * 0.35,
        };
      },
      { tile: 2, matClass: 6 }
    );
    const foamGroup = buildChar(fb, false);
    if (foamGroup.userData.solid) foamGroup.userData.solid.renderOrder = 1;
    cauldronFoam.add(foamGroup);
    addTranslucentIceCubes(cauldronFoam, iceMat, [
      [-1.18, 0.52, 0.96, 1.26, 0.34, 0.54, 0.24],
      [1.12, 0.48, -1.04, 1.18, -0.32, 0.46, -0.28],
    ]);
    cauldronIntact.add(cauldronFoam);

    // 7. Giant Razor-Sharp Candy-Striped Boba Straw (`strawOrgan`)
    strawOrgan.position.set(0.38, 5.75, -0.32);
    strawOrgan.userData.restY = 5.75;
    strawOrgan.rotation.set(-0.2, 0, 0.3);
    const sb = new Builder(PAL);
    pushStripedBobaStraw(sb, PAL, 6.2, 0.64);
    const strawGroup = buildChar(sb, true);
    if (strawGroup.userData.solid) strawGroup.userData.solid.renderOrder = 1;
    strawOrgan.add(strawGroup);
    cauldronIntact.add(strawOrgan);

    // 8. Watertight Translucent Frosted-Plastic Outer Wall wrapping pearls & tea!
    addTranslucentCupWall(cauldronIntact, cupMat);
  }
  cauldronPivot.add(cauldronIntact);

  // DAMAGED OVERLAY (renders on top of `cauldronIntact` when HP <= 55%): crack seams, overflowing tea & foam spills!
  const cauldronDamaged = new THREE.Group();
  {
    const db = new Builder(PAL);
    for (const ang of [0.55, -0.78, 2.25, -2.1]) {
      const sx = Math.sin(ang);
      const cz = Math.cos(ang);
      pushVascularVein(db, {
        pts: [
          [sx * 2.52, 1.15, -0.18 + cz * 2.52],
          [sx * 2.94, 3.2, -0.18 + cz * 2.94],
          [sx * 3.28, 5.45, -0.18 + cz * 3.28],
        ],
        r0: 0.18,
        r1: 0.1,
        baseHex: PAL.cupTea,
        pulseHex: PAL.boilCore,
        glow: 1.55,
      });
      // Spilling lavender taro-tea trickle running down the exterior plastic wall
      pushSweptTube(
        db,
        [
          [sx * 3.3, 5.75, -0.18 + cz * 3.3],
          [sx * 3.06, 3.75, -0.18 + cz * 3.06],
          [sx * 2.58, 1.45, -0.18 + cz * 2.58],
        ],
        (u) => 0.24 * (1 - u * 0.45),
        { tubularSegs: 8, radialSegs: 8, color: PAL.cupTea, tile: 14, matClass: 6 }
      );
    }
    cauldronDamaged.add(buildChar(db, false));
  }
  cauldronDamaged.visible = false;
  cauldronPivot.add(cauldronDamaged);

  // BROKEN STANDALONE REPLACEMENT (renders when `cauldron` breaks at 0 HP): shattered lower cup + spilled pearls + snapped straw stub!
  const cauldronBroken = new THREE.Group();
  {
    const bb = new Builder(PAL);
    addJointBulb(bb, {
      x: 0,
      y: 0.24,
      z: 0.16,
      rx: 2.66,
      ry: 1.32,
      rz: 2.74,
      topHex: PAL.taroMid,
      botHex: PAL.taroDeep,
      ruffAmp: 0.08,
      tile: 2,
    });
    bb.cyl('cupRim', 2.34, 2.26, 0.22, 22, 0, 0.46, -0.18);
    bb.torus('cupRim', 2.34, 0.16, 0, 0.5, -0.18, Math.PI * 0.5, 0, 0, 22);

    // Exposed jagged broken taro tea puddle & frothy foam core
    bb.cyl('cupTeaDeep', 2.18, 1.92, 1.38, 16, 0, 1.22, -0.18);
    bb.flex(4.8);
    bb.gball('boilCore', 1.85, 1.24, 1, 0, 1.68, -0.18, 1.15, 0.52, 1.15);
    bb.flex(0);

    // Jagged shattered plastic shards sticking up from broken lower rim
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const sx = Math.sin(a);
      const cz = Math.cos(a);
      const hJagged = 1.45 + (i % 3) * 0.55;
      pushCurvedHorn(bb, {
        pts: [
          [sx * 2.28, 0.56, -0.18 + cz * 2.28],
          [sx * 2.46, 0.56 + hJagged * 0.55, -0.18 + cz * 2.46],
          [sx * 2.62, 0.56 + hJagged, -0.18 + cz * 2.62],
        ],
        r0: 0.44,
        r1: 0.08,
        sx: 1.35,
        sy: 0.35,
        baseHex: PAL.cupRim,
        tipHex: PAL.iceCube,
      });
      pushGlossyBobaPearl(bb, Math.sin(a + 0.38) * 1.48, 1.88, -0.18 + Math.cos(a + 0.38) * 1.48, 0.4);
    }

    // Crooked snapped candy-striped boba straw stub leaning out of the wreckage
    const brokenGroup = buildChar(bb, false);
    cauldronBroken.add(brokenGroup);

    const stubB = new Builder(PAL);
    pushStripedBobaStraw(stubB, PAL, 2.35, 0.5);
    const stubMesh = buildChar(stubB, false);
    stubMesh.position.set(0.45, 1.65, -0.25);
    stubMesh.rotation.set(-0.55, 0.2, 0.68);
    cauldronBroken.add(stubMesh);

    const brokenCupGeo = new THREE.CylinderGeometry(2.6, 2.34, 1.68, 24, 1, false);
    const brokenCup = new THREE.Mesh(brokenCupGeo, cupMat);
    brokenCup.position.set(0, 1.38, -0.18);
    brokenCup.renderOrder = 2;
    cauldronBroken.add(brokenCup);
  }
  cauldronBroken.visible = false;
  cauldronPivot.add(cauldronBroken);

  void pushCustomSculpt;
  return {
    cauldron: { intact: cauldronIntact, damaged: cauldronDamaged, broken: cauldronBroken },
    cauldronFoam,
    strawOrgan,
    cauldronPearls,
  };
}
