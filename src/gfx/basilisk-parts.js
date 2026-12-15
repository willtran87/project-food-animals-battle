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
    [0, 5.72, 2.74, 0.72, 0.0],
    [0.92, 5.92, 2.58, 0.52, 0.26],
    [1.76, 6.24, 2.18, 0.46, 0.56],
    [2.44, 6.56, 1.54, 0.42, 0.9],
    [2.88, 6.8, 0.76, 0.38, 1.2],
    [3.04, 6.84, -0.1, 0.34, 1.46],
  ];

  // 1. INTACT COLLAR: Linked chunky golden rings + 11 pitch-black pearls flush at neck collar + 2 trapezius flank pearls
  const intact = new THREE.Group();
  {
    const pb = new Builder(PAL);
    pb.sym((s) => {
      pushSweptTube(
        pb,
        [
          [0, 5.74, 2.68],
          [s * 1.38, 6.08, 2.4],
          [s * 2.68, 6.66, 1.24],
          [s * 3.04, 6.82, -0.1],
        ],
        (u) => 0.26 - u * 0.08,
        { tubularSegs: 14, radialSegs: 8, color: (u) => lerpHex(PAL.goldBright, PAL.goldFin, u * 0.4), tile: 2, matClass: 2 }
      );
      for (let i = 1; i < chainPts.length; i++) {
        const [px, py, pz, pr, angY] = chainPts[i];
        pushGoldBezeledPearl(pb, s * px, py, pz, pr, -0.16, s * angY, 0);
      }
      // 2 trapezius flank pearls hugging upper chest beside collar (outer 5 shoulder pearls sit on arm.shoulder)
      pushGlossyBobaPearl(pb, s * 2.58, 6.24, 1.34, 0.3);
      pushGlossyBobaPearl(pb, s * 2.86, 6.44, 0.6, 0.25);
    });
    // Hero centerpiece sternum medallion + bold golden teardrop finial
    pushGoldBezeledPearl(pb, 0, 5.72, 2.78, 0.72, -0.18, 0, 0);
    pushCurvedHorn(pb, {
      pts: [[0, 5.24, 2.94], [0, 4.94, 2.86], [0, 4.64, 2.76]],
      r0: 0.24,
      r1: 0.04,
      baseHex: PAL.goldDark,
      tipHex: PAL.goldBright,
    });
    pb.sym((s) => {
      pushCurvedHorn(pb, {
        pts: [[s * 0.46, 5.22, 2.88], [s * 0.32, 4.86, 2.8], [s * 0.14, 4.56, 2.7]],
        r0: 0.2,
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
    db.gball('boilCore', 1.48, 0.5, 1, 0, 5.74, 3.0, 1.32, 0.7, 0.72);
    db.sym((s) => {
      db.gball('boilCore', 1.38, 0.36, 1, s * 1.38, 6.1, 2.56, 1.0, 0.62, 0.68);
      db.gball('boilCore', 1.35, 0.38, 1, s * 2.68, 6.68, 1.34, 0.82, 0.68, 0.72);
    });
    damaged.add(buildChar(db, false));
  }
  damaged.visible = false;
  torso.add(damaged);

  // 3. BROKEN REPLACEMENT: Snapped empty gold bezel sockets & broken chain stubs!
  const broken = new THREE.Group();
  {
    const bb = new Builder(PAL);
    bb.torus('goldDark', 0.68, 0.16, 0, 5.72, 2.78, -0.18, 0, 0, 14);
    bb.ball('syrup', 0.44, 1, 0, 5.72, 2.72, 1.0, 0.9, 0.45);
    bb.sym((s) => {
      bb.torus('goldDark', 0.44, 0.12, s * 0.92, 5.92, 2.58, -0.16, s * 0.26, 0, 10);
      bb.ball('syrup', 0.26, 1, s * 0.92, 5.92, 2.52, 0.9, 0.9, 0.4);
      bb.torus('goldDark', 0.36, 0.1, s * 2.44, 6.56, 1.52, -0.16, s * 0.9, 0, 10);
      bb.cyl('goldDark', 0.16, 0.12, 0.82, 8, s * 1.76, 6.24, 2.16, 0.3, s * 0.4, s * 0.9);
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
        const uMem = u * 0.82;
        // Deep concave bat/dragon wing scallop cutting back dramatically between sharp crescent spine tips
        const uSpan = uMem > 0.42 ? uMem - Math.sin(((uMem - 0.42) / 0.4) * Math.PI) * 0.36 : uMem;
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
        [s * 0.56 * scale, 1.22 * scale, 0.2 * scale],
        [s * 0.88 * scale, 1.62 * scale, -0.52 * scale],
        [s * 1.12 * scale, 1.88 * scale, -1.24 * scale],
      ],
      r0: 0.42 * scale,
      r1: 0.27 * scale,
      keel: 0.44,
      baseHex: PAL.taroDeep,
      tipHex: PAL.taroMid,
      tile: 3,
      matClass: 1,
    });
    // Segment 2: Dramatic Z-kink sweeping proudly above golden ear-fins
    pushCurvedHorn(b, {
      pts: [
        [s * 1.1 * scale, 1.82 * scale, -1.18 * scale],
        [s * 1.24 * scale, 2.6 * scale, -1.62 * scale],
        [s * 1.42 * scale, 3.42 * scale, -2.02 * scale],
      ],
      r0: 0.28 * scale,
      r1: 0.045 * scale,
      keel: 0.46,
      baseHex: PAL.taroMid,
      tipHex: PAL.taroBright,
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
  // Stepped dark-amethyst armored nasal bridge ending in sharp angular dragon snout plate (`z = 2.62 * scale`)
  for (let i = 0; i < 3; i++) {
    pushOrganicScute(b, {
      x: 0,
      y: (1.26 - i * 0.08) * scale,
      z: (1.02 + i * 0.52) * scale,
      w: (0.68 - i * 0.11) * scale,
      h: 0.48 * scale,
      d: 0.24 * scale,
      rx: -Math.PI * 0.4,
      keel: 0.42,
      baseHex: PAL.taroDeep,
      ridgeHex: PAL.taroLight,
      tile: 2,
    });
  }
  pushOrganicScute(b, {
    x: 0,
    y: 1.06 * scale,
    z: 2.58 * scale,
    w: 0.54 * scale,
    h: 0.38 * scale,
    d: 0.26 * scale,
    rx: -0.45,
    keel: 0.44,
    baseHex: PAL.taroMid,
    ridgeHex: PAL.taroBright,
    tile: 2,
  });
  b.ball('mouth', 0.56 * scale, 1, 0, 0.36 * scale, 1.45 * scale, 1.16, 0.42, 1.52);

  b.sym((s) => {
    // High swept supraorbital brow shield leaving large blazing eye 100% clear from front & 3/4 view
    pushOrganicScute(b, {
      x: s * 0.92 * scale,
      y: 1.38 * scale,
      z: 0.98 * scale,
      w: 0.36 * scale,
      h: 0.36 * scale,
      d: 0.88 * scale,
      ry: s * 0.88,
      rz: s * -0.24,
      keel: 0.42,
      baseHex: PAL.taroDeep,
      ridgeHex: PAL.taroBright,
      tile: 2,
    });
    // Angular zygomatic cheekbone flare cleanly below the deep-set eye socket
    pushOrganicScute(b, {
      x: s * 1.12 * scale,
      y: 0.52 * scale,
      z: 0.85 * scale,
      w: 0.38 * scale,
      h: 0.4 * scale,
      d: 0.94 * scale,
      ry: s * 1.24,
      keel: 0.38,
      baseHex: PAL.taroDeep,
      ridgeHex: PAL.taroMid,
      tile: 2,
    });
    // Sharply angled flared dragon nostril ridges (replaces smooth round nose ball)
    pushOrganicScute(b, {
      x: s * 0.32 * scale,
      y: 1.0 * scale,
      z: 2.66 * scale,
      w: 0.22 * scale,
      h: 0.22 * scale,
      d: 0.28 * scale,
      ry: s * 0.34,
      keel: 0.44,
      baseHex: PAL.taroDeep,
      ridgeHex: PAL.taroLight,
      tile: 2,
    });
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
