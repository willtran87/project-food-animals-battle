// @ts-check
/**
 * 03 · TARO HYDRA (`boba_basilisk`) Anatomical Ornaments & Culinary Details (`src/gfx/basilisk-parts.js`).
 *
 * Delivers high-fidelity title-screen sculpt details:
 *  - Pure pitch-black glossy boba pearls (`bobaCore` satin class — zero brown tint)
 *  - Chunky gleaming 11-pearl linked royal gold collar with solid bezel cups + 5-pearl outer shoulder clusters
 *  - Deeply-scalloped jagged golden webbed wing-fins (ears & tail fan, 100% closed outward-winding meshes)
 *  - Twin crisp 2-segment angular Z-kinked lavender dragon horns
 *  - Flush 6-spine golden dorsal neck crests & fierce short chiseled dragon skull armor
 */
import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';
import { Builder } from './build.js';
import { pushCurvedHorn, pushOrganicScute } from './anatomy.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from './sculpt.js';

/**
 * Push a pure pitch-black glossy boba pearl orb (`bobaCore`) with a crisp white specular catchlight dot.
 * @param {Builder} b
 * @param {number} x @param {number} y @param {number} z @param {number} r
 */
export function pushGlossyBobaPearl(b, x, y, z, r) {
  b.ball('bobaCore', r, 1, x, y, z);
  b.gball(0xffffff, 1.55, r * 0.22, 0, x - r * 0.22, y + r * 0.34, z + r * 0.46);
}

/**
 * Push a chunky gleaming golden-bezeled pearl medallion seated proudly outside the chest surface.
 * Includes a solid gold coin-cup backing disc so purple skin never clips through the ring.
 * @param {Builder} b
 * @param {number} x @param {number} y @param {number} z
 * @param {number} r
 * @param {number} rx @param {number} ry @param {number} rz
 */
function pushGoldBezeledPearl(b, x, y, z, r, rx, ry, rz) {
  const sinY = Math.sin(ry);
  const cosY = Math.cos(ry);
  // Offset bezel & pearl proudly along outward medallion normal (`sinY, 0, cosY`)
  const px = x + sinY * 0.16;
  const pz = z + cosY * 0.16;
  b.cyl('goldFin', r * 1.24, r * 1.24, r * 0.28, 16, x, y, z, rx + Math.PI * 0.5, ry, rz);
  b.torus('goldDark', r * 1.16, r * 0.22, px, y, pz, rx, ry, rz, 16);
  b.torus('goldBright', r * 1.08, r * 0.32, px + sinY * 0.05, y, pz + cosY * 0.05, rx, ry, rz, 16);
  pushGlossyBobaPearl(b, px + sinY * (r * 0.14), y, pz + cosY * (r * 0.14), r * 0.74);
}

/**
 * Build the 3-stage breakable 11-Pearl Linked Royal Gold Collar Necklace & 5-Pearl Outer Shoulder Clusters (`pearls`).
 * @param {THREE.Group} torso
 * @param {(b: Builder, shadow?: boolean) => THREE.Group} buildChar
 * @param {Record<string, number>} PAL
 */
export function buildBasiliskPearlCollar(torso, buildChar, PAL) {
  /** @type {Array<[number, number, number, number, number]>} */
  const chainPts = [
    [0, 5.42, 2.78, 0.78, 0.0],
    [1.02, 5.66, 2.6, 0.55, 0.28],
    [1.92, 6.06, 2.2, 0.49, 0.58],
    [2.64, 6.46, 1.56, 0.45, 0.92],
    [3.08, 6.76, 0.74, 0.4, 1.22],
    [3.16, 6.78, -0.16, 0.36, 1.48],
  ];

  // 1. INTACT COLLAR: Linked chunky golden rings + 11 pitch-black pearls + 5-pearl outer shoulder clusters
  const intact = new THREE.Group();
  {
    const pb = new Builder(PAL);
    pb.sym((s) => {
      pushSweptTube(
        pb,
        [
          [0, 5.44, 2.72],
          [s * 1.48, 5.86, 2.44],
          [s * 2.86, 6.58, 1.24],
          [s * 3.16, 6.76, -0.18],
        ],
        (u) => 0.28 - u * 0.08,
        { tubularSegs: 14, radialSegs: 8, color: (u) => lerpHex(PAL.goldBright, PAL.goldFin, u * 0.4), tile: 2, matClass: 2 }
      );
      for (let i = 1; i < chainPts.length; i++) {
        const [px, py, pz, pr, angY] = chainPts[i];
        pushGoldBezeledPearl(pb, s * px, py, pz, pr, -0.16, s * angY, 0);
      }
      // 5 varied-size pitch-black outer shoulder pearls matching title-screen illustration
      pushGlossyBobaPearl(pb, s * 3.14, 5.68, 0.84, 0.42);
      pushGlossyBobaPearl(pb, s * 3.28, 4.92, 0.36, 0.34);
      pushGlossyBobaPearl(pb, s * 2.98, 4.32, 1.04, 0.28);
      pushGlossyBobaPearl(pb, s * 3.18, 5.18, -0.22, 0.24);
      pushGlossyBobaPearl(pb, s * 2.88, 4.68, 1.38, 0.2);
    });
    // Hero centerpiece sternum medallion + bold golden teardrop finial
    pushGoldBezeledPearl(pb, 0, 5.42, 2.82, 0.78, -0.2, 0, 0);
    pushCurvedHorn(pb, {
      pts: [[0, 4.94, 3.0], [0, 4.64, 2.92], [0, 4.34, 2.8]],
      r0: 0.26,
      r1: 0.04,
      baseHex: PAL.goldDark,
      tipHex: PAL.goldBright,
    });
    pb.sym((s) => {
      pushCurvedHorn(pb, {
        pts: [[s * 0.48, 4.9, 2.94], [s * 0.34, 4.54, 2.86], [s * 0.14, 4.24, 2.74]],
        r0: 0.22,
        r1: 0.04,
        baseHex: PAL.goldDark,
        tipHex: PAL.goldBright,
      });
    });
    intact.add(buildChar(pb, true));
  }
  torso.add(intact);

  // 2. DAMAGED OVERLAY (additive): Glowing taro energy fissures over 11-pearl collar!
  const damaged = new THREE.Group();
  {
    const db = new Builder(PAL);
    db.gball('boilCore', 1.48, 0.5, 1, 0, 5.44, 3.04, 1.38, 0.72, 0.75);
    db.sym((s) => {
      db.gball('boilCore', 1.38, 0.36, 1, s * 1.48, 5.88, 2.6, 1.05, 0.65, 0.7);
      db.gball('boilCore', 1.35, 0.38, 1, s * 2.86, 6.6, 1.34, 0.85, 0.7, 0.75);
      db.gball('boilCore', 1.35, 0.38, 1, s * 3.18, 5.56, 0.86, 0.8, 0.85, 0.8);
    });
    damaged.add(buildChar(db, false));
  }
  damaged.visible = false;
  torso.add(damaged);

  // 3. BROKEN REPLACEMENT: Snapped empty gold bezel sockets & broken chain stubs!
  const broken = new THREE.Group();
  {
    const bb = new Builder(PAL);
    bb.torus('goldDark', 0.72, 0.16, 0, 5.42, 2.82, -0.2, 0, 0, 14);
    bb.ball('syrup', 0.46, 1, 0, 5.42, 2.76, 1.0, 0.9, 0.45);
    bb.sym((s) => {
      bb.torus('goldDark', 0.45, 0.12, s * 1.02, 5.66, 2.6, -0.16, s * 0.28, 0, 10);
      bb.ball('syrup', 0.28, 1, s * 1.02, 5.66, 2.54, 0.9, 0.9, 0.4);
      bb.torus('goldDark', 0.38, 0.1, s * 2.64, 6.46, 1.54, -0.16, s * 0.92, 0, 10);
      bb.cyl('goldDark', 0.16, 0.12, 0.82, 8, s * 1.92, 6.06, 2.18, 0.3, s * 0.4, s * 0.9);
    });
    broken.add(buildChar(bb, false));
  }
  broken.visible = false;
  torso.add(broken);

  return { intact, damaged, broken };
}

/**
 * Sculpt a fierce, deeply-scalloped jagged golden dragon wing-fin
 * (long protruding golden spine rays bridged by concave scalloped membrane sheets, 100% closed `vol6 > 0`).
 *
 * @param {Builder} b
 * @param {Record<string, number>} PAL
 * @param {{
 *   rays: Array<Array<[number, number, number]>>,
 *   r0?: number,
 *   r1?: number,
 *   thickness?: number
 * }} opts
 */
export function pushDragonWebbedFin(b, PAL, opts) {
  const rays = opts.rays;
  const r0 = opts.r0 ?? 0.14;
  const r1 = opts.r1 ?? 0.03;
  const thick = opts.thickness ?? 0.045;

  // 1. Deeply-Scalloped Concave Webbed Membrane Sheets (terminate at 86% spine length so sharp tips protrude!)
  for (let rIdx = 0; rIdx < rays.length - 1; rIdx++) {
    const cA = new THREE.CatmullRomCurve3(rays[rIdx].map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const cB = new THREE.CatmullRomCurve3(rays[rIdx + 1].map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const span = new THREE.Vector3();
    const chord = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    const p0 = new THREE.Vector3();
    const p1 = new THREE.Vector3();

    pushLoftedOrganism(
      b,
      10,
      10,
      (u, _ang, ca, sa) => {
        const uMem = u * 0.86;
        // Deep concave bat/dragon wing scallop cutting back dramatically between spine tips
        const uSpan = uMem > 0.46 ? uMem - Math.sin(((uMem - 0.46) / 0.4) * Math.PI) * 0.34 : uMem;
        cA.getPoint(clamp(uSpan, 0, 1), pA);
        cB.getPoint(clamp(uSpan, 0, 1), pB);
        mid.addVectors(pA, pB).multiplyScalar(0.5);
        span.subVectors(pB, pA);
        const u0 = clamp(uMem - 0.04, 0, 0.92);
        const u1 = clamp(u0 + 0.08, 0.08, 1);
        cA.getPoint(u0, p0);
        cA.getPoint(u1, p1);
        chord.subVectors(p1, p0);
        nrm.crossVectors(span, chord);
        if (nrm.lengthSq() < 1e-6) nrm.set(0, 1, 0);
        nrm.normalize();

        const halfW = span.length() * 0.5 * 0.96;
        const archT = Math.sqrt(Math.max(0.05, 1 - ca * ca * 0.82)) * thick * (1 - u * 0.35);
        return {
          x: mid.x + (span.x / (span.length() || 1)) * ca * halfW + nrm.x * sa * archT,
          y: mid.y + (span.y / (span.length() || 1)) * ca * halfW + nrm.y * sa * archT,
          z: mid.z + (span.z / (span.length() || 1)) * ca * halfW + nrm.z * sa * archT,
          color: lerpHex(PAL.goldDark, PAL.goldBright, clamp(0.45 + u * 0.45, 0, 1)),
          flex: u * 0.28,
        };
      },
      { tile: 2, matClass: 2 }
    );
  }

  // 2. Crisp Protruding Golden Fin Spine Rays extending 100% past scalloped membrane
  for (let i = 0; i < rays.length; i++) {
    pushCurvedHorn(b, {
      pts: rays[i],
      r0: r0 * (1 - i * 0.08),
      r1,
      keel: 0.32,
      baseHex: PAL.goldDark,
      tipHex: PAL.goldBright,
    });
  }
}

/**
 * Push ONLY the Hydra's twin sharp, 2-segment angular Z-kinked lavender-purple horns (matching title art).
 * @param {Builder} b
 * @param {Record<string, number>} PAL
 * @param {number} scale
 */
export function pushSweptHydraHorns(b, PAL, scale) {
  b.sym((s) => {
    // Segment 1: Skull crown -> sharp angular posterior elbow joint
    pushCurvedHorn(b, {
      pts: [
        [s * 0.56 * scale, 1.18 * scale, 0.22 * scale],
        [s * 0.84 * scale, 1.5 * scale, -0.46 * scale],
        [s * 1.04 * scale, 1.72 * scale, -1.16 * scale],
      ],
      r0: 0.36 * scale,
      r1: 0.24 * scale,
      keel: 0.42,
      baseHex: PAL.taroDeep,
      tipHex: PAL.taroMid,
      tile: 3,
      matClass: 1,
    });
    // Segment 2: Sharp upward Z-kink bend -> crisp needle point
    pushCurvedHorn(b, {
      pts: [
        [s * 1.02 * scale, 1.66 * scale, -1.1 * scale],
        [s * 1.16 * scale, 2.34 * scale, -1.52 * scale],
        [s * 1.32 * scale, 3.06 * scale, -1.94 * scale],
      ],
      r0: 0.25 * scale,
      r1: 0.04 * scale,
      keel: 0.44,
      baseHex: PAL.taroMid,
      tipHex: PAL.taroLight,
      tile: 3,
      matClass: 1,
    });
  });
}

/**
 * Push 6 overlapping jagged golden dorsal crest spines along the rear spine (`-Z`) of one neck segment.
 * (No floating belly tiles — continuous ribbed cream belly is sculpted seamlessly into the neck hull!)
 * @param {Builder} b
 * @param {Record<string, number>} PAL
 * @param {number} len
 * @param {number} r0
 * @param {number} r1
 * @param {number} scale
 * @param {number} zArch
 * @param {number} [xArch=0]
 */
export function pushHydraNeckCrest(b, PAL, len, r0, r1, scale, zArch, xArch = 0) {
  const spineCount = 6;
  for (let i = 0; i < spineCount; i++) {
    const f = (i + 0.42) / spineCount;
    const py = f * len;
    const px = f * xArch;
    const pz = f * zArch;
    const rHere = lerp(r0, r1, f);
    pushCurvedHorn(b, {
      pts: [
        [px, py - 0.1 * scale, pz - rHere * 0.78],
        [px, py + 0.38 * scale, pz - rHere * 1.4],
        [px, py + 0.68 * scale, pz - rHere * 1.94],
      ],
      r0: 0.22 * scale,
      r1: 0.03 * scale,
      sx: 0.28,
      sy: 1.55,
      keel: 0.48,
      baseHex: PAL.goldDark,
      tipHex: PAL.goldBright,
    });
  }
}

/**
 * Push fierce short angular dragon snout armor, upturned dragon nose, angular cheeks, magenta palate & saber fangs.
 * @param {Builder} b
 * @param {Record<string, number>} PAL
 * @param {number} scale
 */
export function pushHydraHeadDetails(b, PAL, scale) {
  // Stepped dark-amethyst armored nasal bridge ending in bold boxy upturned snout tip (`z = 2.68 * scale`)
  for (let i = 0; i < 3; i++) {
    pushOrganicScute(b, {
      x: 0,
      y: (1.24 - i * 0.08) * scale,
      z: (1.05 + i * 0.54) * scale,
      w: (0.68 - i * 0.1) * scale,
      h: 0.46 * scale,
      d: 0.24 * scale,
      rx: -Math.PI * 0.42,
      keel: 0.38,
      baseHex: PAL.taroDeep,
      ridgeHex: PAL.taroLight,
      tile: 2,
    });
  }
  b.ball('taroMid', 0.38 * scale, 1, 0, 1.02 * scale, 2.68 * scale, 1.18, 0.84, 0.88);
  b.ball('mouth', 0.56 * scale, 1, 0, 0.36 * scale, 1.45 * scale, 1.16, 0.42, 1.52);

  b.sym((s) => {
    // Angular zygomatic cheekbone flare cleanly below the deep-set eye socket (leaves glowing iris 100% visible!)
    pushOrganicScute(b, {
      x: s * 1.12 * scale,
      y: 0.56 * scale,
      z: 0.85 * scale,
      w: 0.38 * scale,
      h: 0.42 * scale,
      d: 0.94 * scale,
      ry: s * 1.24,
      keel: 0.38,
      baseHex: PAL.taroDeep,
      ridgeHex: PAL.taroMid,
      tile: 2,
    });
    // Flared boxy dragon nostrils
    b.ball('taroDeep', 0.16 * scale, 1, s * 0.34 * scale, 0.98 * scale, 2.74 * scale, 0.85, 0.72, 1.05);
    // Bold saber canine fang at front + 3 sharp upper jaw fangs behind (`z = 2.52 -> 1.12 * scale`)
    for (let f = 0; f < 4; f++) {
      const fz = (2.52 - f * 0.46) * scale;
      const fx = (0.48 + f * 0.13) * scale;
      const fLen = (f === 0 ? 0.58 : 0.38) * scale;
      pushCurvedHorn(b, {
        pts: [
          [s * fx, 0.38 * scale, fz],
          [s * fx, 0.38 * scale - fLen * 0.55, fz + 0.04 * scale],
          [s * (fx * 0.94), 0.38 * scale - fLen, fz],
        ],
        r0: (f === 0 ? 0.18 : 0.12) * scale,
        r1: 0.02 * scale,
        baseHex: PAL.clawBase,
        tipHex: PAL.claw,
      });
    }
  });
}
