// @ts-check
/**
 * Zero-Draw-Call 3D Godzilla Musculature, Striated Myomeres, Dermal Scale Rows & Dorsal Spines (`src/gfx/godzilla-detail.js`).
 * Merges layered 3D pectoral slabs, 8-pack abdominal myomeres, serratus rib digitations, sternocleidomastoid neck cords,
 * quadriceps/gastrocnemius muscle plates, vascular veins, and jagged multi-row Godzilla dorsal fins directly into joint `Builder`s.
 */
import { clamp } from '../core/util.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from './sculpt.js';
import { pushCurvedHorn, pushOrganicScute } from './anatomy.js';

/**
 * Layer bold 3D Godzilla pectoral slabs, 6-tier abdominal myomere shields, 5-finger serratus anterior rib digitations,
 * external oblique muscle cords, and multi-row lateral dermal osteoderm scales onto an upright Kaiju torso `Builder`!
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   rx: number,
 *   rz: number,
 *   h: number,
 *   y0?: number,
 *   muscleHex: number,
 *   highlightHex: number,
 *   sulcusHex: number,
 *   scuteHex: number,
 *   veinHex?: number,
 *   veinGlow?: number,
 *   dorsalSpines?: boolean,
 *   spineBaseHex?: number,
 *   spineTipHex?: number,
 *   spineGlow?: number,
 *   scale?: number
 * }} o
 */
export function pushGodzillaTorsoMusculature(b, o) {
  const y0 = o.y0 ?? 0;
  const sc = o.scale ?? 1.0;

  b.sym((s) => {
    // 1. Thick Clavicular + Sternal Pectoralis Major Armor Slabs with deep sternal cleavage & striations
    for (let lobe = 0; lobe < 2; lobe++) {
      const ly = y0 + o.h * (0.64 + lobe * 0.11);
      const pw = o.rx * (0.48 - lobe * 0.04);
      const ph = o.h * (0.14 - lobe * 0.015);
      const pd = o.rz * 0.24;
      pushLoftedOrganism(
        b,
        8,
        12,
        (u, _ang, ca, sa) => {
          const env = Math.sin(clamp(u, 0.03, 0.97) * Math.PI);
          const fiber = 1 + 0.11 * Math.cos(u * Math.PI * 5);
          const lx = s * (o.rx * 0.36 + ca * pw * Math.pow(env, 0.65));
          const py = ly + (u - 0.5) * ph * 1.45 + s * ca * 0.16;
          const pz = o.rz * 0.86 + sa * pd * env * fiber;
          const col = sa < -0.1 ? o.sulcusHex : lerpHex(o.muscleHex, o.highlightHex, clamp(sa * 0.65 + 0.35, 0, 1));
          return { x: lx, y: py, z: pz, color: col, flex: 1.88 };
        },
        { tile: 2, matClass: 1 }
      );
    }

    // 2. 6-Pack / 8-Pack Rectus Abdominis Myomere Blocks flanking the central Linea Alba
    for (let row = 0; row < 4; row++) {
      const f = row / 3;
      const ay = y0 + o.h * (0.15 + f * 0.38);
      const taper = 0.78 + f * 0.24;
      pushOrganicScute(b, {
        x: s * o.rx * 0.22 * taper,
        y: ay,
        z: o.rz * (0.86 + Math.sin(f * Math.PI) * 0.09),
        w: o.rx * 0.38 * taper,
        h: o.h * 0.105,
        d: 0.52 * sc,
        ry: s * 0.12,
        keel: 0.28,
        baseHex: o.muscleHex,
        ridgeHex: o.highlightHex,
        rimHex: o.sulcusHex,
        tile: 2,
      });
    }

    // 3. 5-Finger Serratus Anterior Rib Digitations & External Oblique Muscle Cords wrapping the ribcage!
    for (let rib = 0; rib < 5; rib++) {
      const rf = rib / 4;
      const ry = y0 + o.h * (0.28 + rf * 0.34);
      const ribFlare = 0.86 + rf * 0.22;
      pushSweptTube(
        b,
        [
          [s * o.rx * 0.66 * ribFlare, ry - 0.24 * sc, o.rz * 0.62],
          [s * o.rx * 0.96 * ribFlare, ry + 0.04 * sc, o.rz * 0.18],
          [s * o.rx * 0.88 * ribFlare, ry + 0.28 * sc, -o.rz * 0.32],
        ],
        (u) => (0.22 + Math.sin(u * Math.PI) * 0.18) * sc,
        {
          tubularSegs: 7,
          radialSegs: 7,
          color: (u) => lerpHex(o.sulcusHex, o.highlightHex, Math.sin(u * Math.PI)),
          tile: 2,
          matClass: 1,
          flex: 1.76,
        }
      );
    }

    // 4. Multi-Row Lateral Flank Dermal Osteoderm Scutes & Vascular Muscle Veins
    for (let k = 0; k < 4; k++) {
      const kf = k / 3;
      const ky = y0 + o.h * (0.2 + kf * 0.56);
      pushOrganicScute(b, {
        x: s * o.rx * (0.88 + kf * 0.16),
        y: ky,
        z: -o.rz * (0.14 + kf * 0.1),
        w: 0.72 * sc,
        h: 0.88 * sc,
        d: 0.44 * sc,
        ry: s * 1.28,
        keel: 0.44,
        baseHex: o.scuteHex,
        ridgeHex: o.highlightHex,
        rimHex: o.sulcusHex,
      });
    }

    if (o.veinHex !== undefined) {
      pushSweptTube(
        b,
        [
          [s * o.rx * 0.18, y0 + o.h * 0.58, o.rz * 0.96],
          [s * o.rx * 0.54, y0 + o.h * 0.68, o.rz * 0.86],
          [s * o.rx * 0.88, y0 + o.h * 0.78, o.rz * 0.48],
        ],
        (u) => (0.14 - u * 0.05) * sc,
        { tubularSegs: 7, radialSegs: 6, color: o.veinHex, glow: o.veinGlow ?? 0, flex: 1.82 }
      );
    }
  });

  if (o.dorsalSpines) {
    pushGodzillaDorsalSpines(b, {
      count: 4,
      y0: y0 + o.h * 0.18,
      y1: y0 + o.h * 0.88,
      z0: -o.rz * 0.92,
      z1: -o.rz * 1.04,
      len: 1.65 * sc,
      r0: 0.52 * sc,
      baseHex: o.spineBaseHex ?? o.scuteHex,
      tipHex: o.spineTipHex ?? o.highlightHex,
      glow: o.spineGlow ?? 0,
      paravertebralOffset: 0.92 * sc,
    });
  }
}

/**
 * Add V-shaped Sternocleidomastoid muscle cords, Trapezius shoulder-yoke pillars, and pulsing throat gullet rings
 * onto an upright Kaiju neck segment `Builder`.
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   len: number,
 *   r: number,
 *   muscleHex: number,
 *   highlightHex: number,
 *   sulcusHex: number,
 *   spineHex?: number,
 *   spineTipHex?: number,
 *   spineGlow?: number
 * }} o
 */
export function pushGodzillaNeckMusculature(b, o) {
  b.sym((s) => {
    // Sternocleidomastoid diagonal V-cord from sternum to mastoid skull base
    pushSweptTube(
      b,
      [
        [s * o.r * 0.34, 0.08, o.r * 0.82],
        [s * o.r * 0.68, o.len * 0.5, o.r * 0.44],
        [s * o.r * 0.78, o.len * 0.92, -o.r * 0.08],
      ],
      (u) => o.r * (0.26 - u * 0.05),
      {
        tubularSegs: 7,
        radialSegs: 7,
        color: (u) => lerpHex(o.muscleHex, o.highlightHex, 0.3 + 0.5 * Math.sin(u * Math.PI)),
        tile: 2,
        matClass: 1,
        flex: 1.84,
      }
    );
    // Posterior Trapezius / Splenius Capitis muscular pillar
    pushSweptTube(
      b,
      [
        [s * o.r * 0.54, 0.05, -o.r * 0.66],
        [s * o.r * 0.46, o.len * 0.52, -o.r * 0.74],
        [s * o.r * 0.38, o.len * 0.94, -o.r * 0.62],
      ],
      (u) => o.r * (0.3 - u * 0.06),
      { tubularSegs: 6, radialSegs: 7, color: o.muscleHex, tile: 2, matClass: 1, flex: 1.72 }
    );
  });

  // Low-profile esophageal throat rings (`uOrganPulse = 2.6`) seated flush in throat hide
  for (let k = 0; k < 3; k++) {
    const ty = o.len * (0.22 + k * 0.28);
    pushOrganicScute(b, {
      x: 0,
      y: ty,
      z: o.r * 0.74,
      w: o.r * 0.86,
      h: o.len * 0.18,
      d: o.r * 0.2,
      keel: 0.16,
      baseHex: o.highlightHex,
      ridgeHex: o.highlightHex,
      rimHex: o.sulcusHex,
      tile: 2,
    });
  }

  if (o.spineHex !== undefined) {
    pushCurvedHorn(b, {
      pts: [
        [0, o.len * 0.32, -o.r * 0.85],
        [0, o.len * 0.58, -o.r * 1.48],
        [0, o.len * 0.86, -o.r * 1.86],
      ],
      r0: o.r * 0.34,
      r1: 0.06,
      baseHex: o.spineHex,
      tipHex: o.spineTipHex ?? o.highlightHex,
      keel: 0.38,
      glow: o.spineGlow ?? 0,
    });
  }
}

/**
 * Add sculpted 3D Quadriceps/Gastrocnemius/Deltoid/Bicep muscle plates, dermal osteoderm rows, and vascular veins
 * onto a limb joint `Builder` (`thigh`, `calf`, `upperArm`, or `forearm`).
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   kind: 'thigh' | 'calf' | 'upperArm' | 'forearm',
 *   side: 1 | -1,
 *   len: number,
 *   r: number,
 *   muscleHex: number,
 *   highlightHex: number,
 *   scuteHex: number,
 *   veinHex?: number,
 *   veinGlow?: number
 * }} o
 */
export function pushGodzillaLimbMuscleOverlays(b, o) {
  const s = o.side;
  if (o.kind === 'thigh') {
    // Bold overlapping femoral armor shields hugging the outer thigh curve + proud patella knee-crest
    for (let k = 0; k < 3; k++) {
      const f = k / 2;
      pushOrganicScute(b, {
        x: s * o.r * (1.08 - f * 0.14),
        y: -o.len * (0.2 + f * 0.48),
        z: 0.08 - f * 0.12,
        w: o.r * 0.84,
        h: o.r * 0.82,
        d: o.r * 0.44,
        ry: s * 1.52,
        rz: -s * 0.14,
        keel: 0.42,
        baseHex: o.scuteHex,
        ridgeHex: o.highlightHex,
        rimHex: o.muscleHex,
      });
    }
    pushOrganicScute(b, {
      x: s * 0.16,
      y: -o.len * 0.86,
      z: o.r * 0.88,
      w: o.r * 0.72,
      h: o.r * 0.68,
      d: o.r * 0.42,
      rx: -0.18,
      keel: 0.44,
      baseHex: o.scuteHex,
      ridgeHex: o.highlightHex,
      rimHex: o.muscleHex,
    });
  } else if (o.kind === 'calf') {
    // Bold overlapping anterior tibial shin greave plates + swept Achilles heel-fin spur
    for (let k = 0; k < 3; k++) {
      const f = k / 2;
      pushOrganicScute(b, {
        x: s * 0.06,
        y: -o.len * (0.22 + f * 0.44),
        z: o.r * (1.04 - f * 0.14),
        w: o.r * (0.76 - f * 0.1),
        h: o.r * 0.72,
        d: o.r * 0.42,
        keel: 0.4,
        baseHex: o.scuteHex,
        ridgeHex: o.highlightHex,
        rimHex: o.muscleHex,
      });
    }
    pushCurvedHorn(b, {
      pts: [
        [0, -o.len * 0.7, -o.r * 0.82],
        [0, -o.len * 0.79, -o.r * 1.08],
        [0, -o.len * 0.88, -o.r * 1.32],
      ],
      r0: o.r * 0.24,
      r1: 0.06,
      baseHex: o.scuteHex,
      tipHex: o.highlightHex,
      keel: 0.36,
    });
  } else if (o.kind === 'upperArm') {
    // Broad swept deltoid/bicep pauldron shields tracking the outward upper-arm arch
    for (let k = 0; k < 2; k++) {
      pushOrganicScute(b, {
        x: s * o.r * (1.08 - k * 0.08),
        y: -o.len * (0.18 + k * 0.34),
        z: 0.14,
        w: o.r * 0.88,
        h: o.r * 0.92,
        d: o.r * 0.46,
        ry: s * 1.48,
        rz: -s * 0.22,
        keel: 0.42,
        baseHex: o.scuteHex,
        ridgeHex: o.highlightHex,
        rimHex: o.muscleHex,
      });
    }
    if (o.veinHex !== undefined) {
      pushSweptTube(
        b,
        [
          [s * o.r * 0.2, -o.len * 0.24, o.r * 0.88],
          [s * o.r * 0.08, -o.len * 0.52, o.r * 0.94],
          [-s * o.r * 0.04, -o.len * 0.78, o.r * 0.78],
        ],
        (u) => o.r * (0.1 - u * 0.025),
        { tubularSegs: 6, radialSegs: 6, color: o.veinHex, glow: (o.veinGlow ?? 0) * 0.55, flex: 1.9 }
      );
    }
  } else {
    // 3 overlapping radial wrist-guard bracer scutes + olecranon elbow bone-spur
    for (let k = 0; k < 3; k++) {
      pushOrganicScute(b, {
        x: s * o.r * (0.74 - k * 0.08),
        y: -o.len * (0.18 + k * 0.26),
        z: -o.r * (0.66 - k * 0.06),
        w: o.r * (0.76 - k * 0.06),
        h: o.r * 0.68,
        d: o.r * 0.42,
        ry: s * 2.38,
        keel: 0.38,
        baseHex: o.scuteHex,
        ridgeHex: o.highlightHex,
        rimHex: o.muscleHex,
      });
    }
    pushCurvedHorn(b, {
      pts: [
        [s * o.r * 0.48, -0.25, -o.r * 0.78],
        [s * o.r * 0.72, -0.42, -o.r * 1.08],
        [s * o.r * 0.92, -0.58, -o.r * 1.34],
      ],
      r0: o.r * 0.28,
      r1: 0.06,
      baseHex: o.scuteHex,
      tipHex: o.highlightHex,
      keel: 0.36,
    });
  }
}

/**
 * Add iconic jagged 3-row Godzilla Dorsal Spines (tall central maple/shark-fin plate flanked by twin paravertebral spines).
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   count: number,
 *   y0: number,
 *   y1: number,
 *   z0: number,
 *   z1: number,
 *   len: number,
 *   r0: number,
 *   baseHex: number,
 *   tipHex: number,
 *   glow?: number,
 *   paravertebralOffset?: number
 * }} o
 */
export function pushGodzillaDorsalSpines(b, o) {
  const n = Math.max(1, o.count);
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0.5 : i / (n - 1);
    const py = o.y0 + (o.y1 - o.y0) * f;
    const pz = o.z0 + (o.z1 - o.z0) * f;
    const crownScale = 0.78 + Math.sin(f * Math.PI) * 0.42;
    const L = o.len * crownScale;
    pushCurvedHorn(b, {
      pts: [
        [0, py, pz],
        [0, py + L * 0.28, pz - L * 0.64],
        [0, py + L * 0.62, pz - L * 1.06],
      ],
      r0: o.r0 * crownScale,
      r1: 0.06,
      sx: 0.52,
      sy: 1.32,
      keel: 0.46,
      baseHex: o.baseHex,
      tipHex: o.tipHex,
      glow: o.glow ?? 0,
    });
    if (o.paravertebralOffset) {
      const offX = o.paravertebralOffset;
      b.sym((s) => {
        pushCurvedHorn(b, {
          pts: [
            [s * offX, py - 0.08, pz + 0.16],
            [s * (offX + L * 0.22), py + L * 0.18, pz - L * 0.36],
            [s * (offX + L * 0.36), py + L * 0.4, pz - L * 0.62],
          ],
          r0: o.r0 * 0.56 * crownScale,
          r1: 0.05,
          sx: 0.56,
          sy: 1.18,
          keel: 0.38,
          baseHex: o.baseHex,
          tipHex: o.tipHex,
          glow: o.glow ? o.glow * 0.7 : 0,
        });
      });
    }
  }
}
