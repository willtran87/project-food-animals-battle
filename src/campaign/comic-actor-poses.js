// @ts-check
/**
 * Wild Harvest — Unified 60 FPS Optical-Flow Pose Timelines, Biome Light Profiles & Species Metadata (`src/campaign/comic-actor-poses.js`).
 * Drives ALL 4 Mega-Titans AND ALL 4 Juvenile Food Animals on smooth continuous ease-in-out optical-flow splines
 * (zero choppy 10-FPS flipbook cel-snapping on Tortoise/Yeti/Hydra, zero rubber-mesh wobble, zero popsicle-stick hoverY).
 */
import { clamp, lerp } from '../core/util.js';

export const CELL = 480;
export const FRAMES = 8;

/** @typedef {'tortoise' | 'yeti' | 'hydra' | 'mantis'} SheetSpecies */
/** @typedef {'tortoise_free' | 'tortoise_collared' | 'tortoise_collared_zap' | 'yeti' | 'yeti_tethered' | 'hydra' | 'hydra_tethered' | 'mantis' | 'mantis_tethered'} PuppetVariant */
/** @typedef {'butterback_cub' | 'mint_sprouts' | 'yeti_cub' | 'boba_drake'} JuvenileSpecies */

/** @type {Record<SheetSpecies, Array<[number, number]>>} */
export const FLOW_PAIRS = {
  tortoise: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [5, 7]],
  hydra: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [2, 4]],
  yeti: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [4, 6]],
  mantis: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [4, 5]],
};

/** @type {Array<[number, number]>} */
export const JUVENILE_FLOW_PAIRS = [
  [0, 1],
  [1, 2],
  [2, 3],
  [0, 2],
  [0, 3],
];

/** @type {Record<SheetSpecies, { soleV: number, collarU: number, collarV: number, mouthU: number, mouthV: number, cutCrop: [number, number, number, number] }>} */
export const SPECIES_META = {
  tortoise: {
    soleV: 0.985,
    collarU: 0.692,
    collarV: 0.562,
    mouthU: 0.865,
    mouthV: 0.548,
    cutCrop: [0.46, 0.27, 0.51, 0.46],
  },
  yeti: {
    soleV: 0.985,
    collarU: 0.425,
    collarV: 0.45,
    mouthU: 0.428,
    mouthV: 0.345,
    cutCrop: [0.14, 0.1, 0.58, 0.54],
  },
  hydra: {
    soleV: 0.985,
    collarU: 0.648,
    collarV: 0.52,
    mouthU: 0.76,
    mouthV: 0.382,
    cutCrop: [0.38, 0.1, 0.58, 0.54],
  },
  mantis: {
    soleV: 0.952,
    collarU: 0.435,
    collarV: 0.4,
    mouthU: 0.455,
    mouthV: 0.255,
    cutCrop: [0.15, 0.06, 0.62, 0.56],
  },
};

/**
 * Smooth 60 FPS keyframe-transition timelines for all 4 juvenile optical-flow sheets.
 * Each tuple is `[fromFrame, toFrame, morphSeconds, holdEndSeconds]`; every `[fromFrame, toFrame]` pair
 * is backed by a verified razor-sharp bidirectional tile pair in `public/comics/flow-*.png`.
 * @type {Record<string, Array<[number, number, number, number]>>}
 */
const JUVENILE_FLOW_TIMELINES = {
  pip_calm: [
    [0, 1, 0.22, 0.14],
    [1, 0, 0.22, 0.72],
    [0, 2, 0.42, 0.34],
    [2, 3, 0.34, 0.46],
    [3, 0, 0.42, 0.56],
  ],
  pip_stride: [
    [0, 2, 0.30, 0.06],
    [2, 3, 0.26, 0.10],
    [3, 2, 0.24, 0.06],
    [2, 0, 0.28, 0.08],
    [0, 1, 0.18, 0.06],
    [1, 0, 0.18, 0.08],
  ],
  pip_cower: [
    [0, 1, 0.14, 0.28],
    [1, 0, 0.14, 0.22],
    [0, 1, 0.12, 0.44],
  ],
  pip_cheer: [
    [2, 3, 0.16, 0.08],
    [3, 2, 0.16, 0.08],
    [2, 3, 0.18, 0.18],
    [3, 0, 0.24, 0.12],
    [0, 2, 0.20, 0.08],
  ],
  mint_sprouts: [
    [0, 1, 0.58, 0.42],
    [1, 2, 0.58, 0.46],
    [2, 3, 0.62, 0.66],
    [3, 2, 0.56, 0.28],
    [2, 1, 0.54, 0.24],
    [1, 0, 0.54, 0.48],
  ],
  yeti_cub: [
    [0, 1, 0.36, 0.22],
    [1, 2, 0.24, 0.68],
    [2, 3, 0.32, 0.38],
    [3, 0, 0.44, 0.46],
  ],
  boba_drake: [
    [0, 1, 0.38, 0.22],
    [1, 2, 0.28, 0.66],
    [2, 3, 0.36, 0.36],
    [3, 0, 0.44, 0.48],
  ],
};

/** @param {number} x */
function smoothstep(x) {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Evaluate continuous 60 FPS optical-flow state for a juvenile Food Animal.
 * @param {JuvenileSpecies} kind
 * @param {number} age
 * @param {boolean} isFocal
 * @param {boolean | 'calm' | 'stride' | 'cower' | 'cheer'} [moodOrStride=false]
 */
export function evaluateJuvenileFlowState(kind, age, isFocal, moodOrStride = false) {
  const rate = isFocal ? 1.0 : 0.42;
  const tlKey =
    kind === 'butterback_cub'
      ? moodOrStride === 'cower'
        ? 'pip_cower'
        : moodOrStride === 'cheer'
          ? 'pip_cheer'
          : moodOrStride === 'stride' || moodOrStride === true
            ? 'pip_stride'
            : 'pip_calm'
      : kind;
  const seq = JUVENILE_FLOW_TIMELINES[tlKey] || JUVENILE_FLOW_TIMELINES.pip_calm;
  let total = 0;
  for (let i = 0; i < seq.length; i++) total += seq[i][2] + seq[i][3];
  let rem = ((age * rate) % total + total) % total;

  let frameA = 0;
  let frameB = 0;
  let u = 0;
  for (let i = 0; i < seq.length; i++) {
    const [a, b, moveDur, holdDur] = seq[i];
    const segDur = moveDur + holdDur;
    if (rem < segDur) {
      frameA = a;
      frameB = b;
      u = rem < moveDur ? smoothstep(rem / Math.max(0.001, moveDur)) : 1.0;
      break;
    }
    rem -= segDur;
  }

  const glowLut = [0.14, 0.17, 0.25, 0.34];
  const eggGlow = lerp(glowLut[frameA] || 0.14, glowLut[frameB] || 0.14, u);
  return { frameA, frameB, u, eggGlow };
}

/** @param {string | undefined} bgKey */
export function getBiomeLightProfile(bgKey) {
  switch (bgKey) {
    case 'coastal_port':
    case 'strait_bridge':
      return {
        rimTop: 'rgba(176, 234, 255, 0.20)',
        washBot: 'rgba(22, 68, 118, 0.20)',
        footMist: 'rgba(148, 206, 238, 0.22)',
        reflect: 0.16,
      };
    case 'cloning_hatchery':
    case 'spore_breadbasket':
      return {
        rimTop: 'rgba(132, 255, 206, 0.19)',
        washBot: 'rgba(14, 92, 68, 0.19)',
        footMist: 'rgba(92, 232, 178, 0.20)',
        reflect: bgKey === 'cloning_hatchery' ? 0.15 : 0.04,
      };
    case 'slaughterhouse_pit':
    case 'ash_railyard':
      return {
        rimTop: 'rgba(255, 176, 110, 0.19)',
        washBot: 'rgba(138, 32, 18, 0.22)',
        footMist: 'rgba(214, 102, 60, 0.19)',
        reflect: bgKey === 'slaughterhouse_pit' ? 0.11 : 0.0,
      };
    case 'cryo_hangar':
    case 'green_ark_gates':
      return {
        rimTop: 'rgba(208, 246, 255, 0.22)',
        washBot: 'rgba(42, 98, 148, 0.19)',
        footMist: 'rgba(196, 234, 252, 0.24)',
        reflect: 0.18,
      };
    case 'posthuman_dawn':
      return {
        rimTop: 'rgba(255, 244, 168, 0.23)',
        washBot: 'rgba(98, 158, 82, 0.12)',
        footMist: 'rgba(248, 236, 168, 0.16)',
        reflect: 0.0,
      };
    default:
      return {
        rimTop: 'rgba(255, 234, 176, 0.17)',
        washBot: 'rgba(54, 42, 32, 0.14)',
        footMist: 'rgba(222, 204, 172, 0.20)',
        reflect: 0.0,
      };
  }
}

/**
 * Resolve each `PuppetVariant` to its exact lossless sheet image key, species, and optional LED tint.
 * @param {PuppetVariant} variant
 * @returns {{ species: SheetSpecies, sheetKey: string, crimsonTint: boolean, tethered: boolean }}
 */
export function resolveVariant(variant) {
  switch (variant) {
    case 'tortoise_collared':
      return { species: 'tortoise', sheetKey: 'sheet_tortoise_collared', crimsonTint: false, tethered: false };
    case 'tortoise_collared_zap':
      return { species: 'tortoise', sheetKey: 'sheet_tortoise_collared', crimsonTint: true, tethered: false };
    case 'tortoise_free':
      return { species: 'tortoise', sheetKey: 'sheet_tortoise', crimsonTint: false, tethered: false };
    case 'yeti_tethered':
      return { species: 'yeti', sheetKey: 'sheet_yeti_tethered', crimsonTint: false, tethered: true };
    case 'hydra_tethered':
      return { species: 'hydra', sheetKey: 'sheet_hydra_tethered', crimsonTint: false, tethered: true };
    case 'mantis_tethered':
      return { species: 'mantis', sheetKey: 'sheet_mantis_tethered', crimsonTint: false, tethered: true };
    default:
      return { species: variant, sheetKey: `sheet_${variant}`, crimsonTint: false, tethered: false };
  }
}

/**
 * Unified 60 FPS Continuous Optical-Flow Pose Evaluator for all 4 Mega-Titans.
 * - Tortoise, Yeti, and Hydra glide smoothly at 60 FPS across ALL 8 frames (`0.0 <-> 7.0`, verified 100% smear-free!).
 * - Mantis glides smoothly at 60 FPS across `0.0 <-> 5.0` (verified 100% smear-free!) with a crisp 55ms anime whip-slash
 *   through `6 -> 7` on roar climax and ZERO rigid `hoverY` popsicle-stick bobbing.
 * @param {SheetSpecies} species
 * @param {'idle' | 'stride' | 'roar' | 'brace'} pose
 * @param {number} age
 * @param {boolean} isFocal
 * @param {boolean} collarZap
 */
export function evaluateTrueActionState(species, pose, age, isFocal, collarZap) {
  const rate = isFocal ? 1.0 : 0.38;
  const maxSpline = FRAMES - 1.0001;

  if (pose === 'idle' || pose === 'stride') {
    const wave = 0.5 * (1 - Math.cos(age * (pose === 'stride' ? 1.85 : 1.18) * rate));
    const spline =
      species === 'tortoise'
        ? wave * 2.6
        : species === 'yeti'
          ? 0.5 + wave * 2.2
          : wave * 3.0;
    return {
      mode: /** @type {'flow'} */ ('flow'),
      frame: 0,
      spline: clamp(spline, 0, maxSpline),
      offsetY: 0,
      roarActive: false,
      breathAmt: wave,
    };
  }

  if (pose === 'brace') {
    const enter = smoothstep(age / (isFocal ? 0.65 : 0.45));
    const tense = 0.5 * (1 - Math.cos(Math.max(0, age - 0.5) * (collarZap ? 3.4 : 1.65) * rate));
    const base =
      species === 'tortoise'
        ? collarZap
          ? 4.0
          : 3.0
        : species === 'yeti'
          ? 3.8
          : species === 'hydra'
            ? 2.6
            : 2.8;
    const amp = species === 'mantis' ? 1.15 : 1.18;
    const startF = species === 'yeti' ? 1.0 : 0.0;
    const spline = lerp(startF, base, enter) + enter * tense * amp;
    return {
      mode: /** @type {'flow'} */ ('flow'),
      frame: 0,
      spline: clamp(spline, 0, species === 'mantis' ? 3.98 : maxSpline),
      offsetY: 0,
      roarActive: false,
      breathAmt: tense,
    };
  }

  // Roar: full 5.2s living 60 FPS performance loop across ALL 4 Titans (zero frozen static holds!)
  if (species === 'mantis') {
    if (!isFocal) {
      const sibWave = 0.5 * (1 - Math.cos(age * 1.35 * rate));
      return {
        mode: /** @type {'flow'} */ ('flow'),
        frame: 6,
        spline: 6.04 + sibWave * 0.94,
        offsetY: 0,
        roarActive: true,
        breathAmt: sibWave,
      };
    }
    const cycleT = ((age % 5.2) + 5.2) % 5.2;
    if (cycleT < 1.05) {
      const p = smoothstep(cycleT / 1.05);
      return {
        mode: /** @type {'flow'} */ ('flow'),
        frame: 0,
        spline: p * 3.98,
        offsetY: 0,
        roarActive: cycleT > 0.86,
        breathAmt: p,
      };
    }
    if (cycleT < 1.10) {
      return { mode: /** @type {'cel'} */ ('cel'), frame: 5, spline: 5, offsetY: 0, roarActive: true, breathAmt: 0.95 };
    }
    if (cycleT < 2.80) {
      // Silky 60 FPS X-slash scythe grind & living combat flex across verified razor-sharp `6.0 <-> 7.0`!
      const flex = 0.5 * (1 - Math.cos((cycleT - 1.10) * 3.7));
      return {
        mode: /** @type {'flow'} */ ('flow'),
        frame: 7,
        spline: 6.02 + flex * 0.96,
        offsetY: 0,
        roarActive: true,
        breathAmt: 0.75 + flex * 0.25,
      };
    }
    if (cycleT < 2.85) {
      return { mode: /** @type {'cel'} */ ('cel'), frame: 5, spline: 5, offsetY: 0, roarActive: false, breathAmt: 0.6 };
    }
    if (cycleT < 3.92) {
      const p = smoothstep((cycleT - 2.85) / 1.07);
      return {
        mode: /** @type {'flow'} */ ('flow'),
        frame: 4,
        spline: lerp(3.98, 0.35, p),
        offsetY: 0,
        roarActive: false,
        breathAmt: 1 - p,
      };
    }
    const restWave = 0.5 * (1 - Math.cos(((cycleT - 3.92) / 1.28) * Math.PI * 2));
    return {
      mode: /** @type {'flow'} */ ('flow'),
      frame: 0,
      spline: 0.35 + restWave * 2.2,
      offsetY: 0,
      roarActive: false,
      breathAmt: restWave * 0.6,
    };
  }

  // Tortoise, Yeti, Hydra: 100% continuous 60 FPS optical flow through all 8 frames (`0.0 <-> 7.0`)!
  if (!isFocal) {
    const sibBreath = 0.5 * (1 - Math.cos(age * 0.95 * rate));
    return {
      mode: /** @type {'flow'} */ ('flow'),
      frame: 7,
      spline: clamp(5.9 + sibBreath * 1.08, 0, maxSpline),
      offsetY: 0,
      roarActive: true,
      breathAmt: sibBreath,
    };
  }

  const cycleT = ((age % 5.2) + 5.2) % 5.2;
  let spline = 0;
  let roarActive = false;
  let breathAmt = 0.5;
  if (cycleT < 0.45) {
    const p = smoothstep(cycleT / 0.45);
    spline = p * 1.6;
    breathAmt = p * 0.35;
  } else if (cycleT < 1.45) {
    const p = smoothstep((cycleT - 0.45) / 1.0);
    spline = lerp(1.6, 6.88, p);
    roarActive = spline >= 5.2;
    breathAmt = 0.35 + p * 0.65;
  } else if (cycleT < 2.95) {
    const climaxBreath = 0.5 * (1 - Math.cos((cycleT - 1.45) * 3.1));
    spline = 6.02 + climaxBreath * 0.96;
    roarActive = true;
    breathAmt = 0.72 + climaxBreath * 0.28;
  } else if (cycleT < 4.05) {
    const p = smoothstep((cycleT - 2.95) / 1.1);
    spline = lerp(6.88, 1.1, p);
    breathAmt = (1 - p) * 0.75;
  } else {
    const restWave = 0.5 * (1 - Math.cos(((cycleT - 4.05) / 1.15) * Math.PI * 2));
    spline = 0.2 + restWave * 1.5;
    breathAmt = restWave * 0.4;
  }

  return {
    mode: /** @type {'flow'} */ ('flow'),
    frame: 7,
    spline: clamp(spline, 0, maxSpline),
    offsetY: 0,
    roarActive,
    breathAmt,
  };
}
