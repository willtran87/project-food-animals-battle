// @ts-check
/**
 * Power Move timing: tempo ramps, impact holds, and strike / slam easing (`src/combat/powermove-timing.js`).
 *
 * Choreography is written against a normalized clock `p` (0..1) whose climax always sits at `CLIMAX_P`.
 * The director advances that clock at the tempo below, so a move can hang at its apex, accelerate into the
 * hit, freeze on contact, and drift through the aftermath without any choreography knowing about real time.
 */
import { clamp, lerp, smooth } from '../core/util.js';

export const CLIMAX_P = 0.64;

/**
 * Tempo knots `[p, rate]`, linearly interpolated. Only the shape matters: each curve is normalized
 * so the scene still lasts `spec.duration` seconds (impact holds are added on top).
 * @type {Record<string, Array<[number, number]>>}
 */
const TEMPO = {
  default: [[0, 1], [0.5, 0.95], [0.6, 1.15], [CLIMAX_P, 1.15], [0.645, 0.5], [0.76, 0.95], [1, 1.1]],
  // Pour, then a long coil before the shove
  broiler_jaw_pry: [[0, 1.1], [0.3, 1.05], [0.54, 0.95], [0.59, 0.7], [CLIMAX_P, 1.1], [0.645, 0.5], [0.78, 1], [1, 1.1]],
  triple_straw_siphon: [[0, 1.1], [0.3, 1.05], [0.54, 0.95], [0.59, 0.7], [CLIMAX_P, 1.1], [0.645, 0.5], [0.78, 1], [1, 1.1]],
  // Slow heave, weightless apex, fast drop
  skyscraper_suplex: [[0, 1.05], [0.24, 0.8], [0.32, 0.9], [0.46, 0.7], [0.56, 1], [CLIMAX_P, 1.05], [0.645, 0.45], [0.78, 1], [1, 1.2]],
  mint_wing_izuna_piledriver: [[0, 1.05], [0.22, 0.85], [0.34, 1.05], [0.49, 0.72], [0.57, 1], [CLIMAX_P, 1.05], [0.645, 0.45], [0.78, 1], [1, 1.15]],
  banquet_crater_press: [[0, 1.1], [0.2, 0.95], [0.4, 1.1], [0.55, 0.62], [0.6, 0.9], [CLIMAX_P, 1], [0.645, 0.42], [0.76, 1], [1, 1.2]],
  // One clean cut, then a held breath before the wound opens
  twin_scythe_skyscraper_bisection: [[0, 0.95], [0.22, 0.75], [0.4, 1.1], [0.52, 0.6], [0.6, 1], [CLIMAX_P, 1.1], [0.645, 0.3], [0.74, 0.55], [0.8, 1.1], [1, 1.2]],
};

/** @param {Array<[number, number]>} knots @param {number} p */
function sampleKnots(knots, p) {
  for (let i = 1; i < knots.length; i++) {
    const [p1, r1] = knots[i];
    if (p <= p1) {
      const [p0, r0] = knots[i - 1];
      return lerp(r0, r1, clamp((p - p0) / Math.max(1e-5, p1 - p0), 0, 1));
    }
  }
  return knots[knots.length - 1][1];
}

/** Real time a unit-duration scene takes under a tempo curve (`∫ dp / rate`, exact per linear segment). */
const _norm = new Map(
  Object.entries(TEMPO).map(([id, k]) => {
    let sum = 0;
    for (let i = 1; i < k.length; i++) {
      const dp = k[i][0] - k[i - 1][0];
      const dr = k[i][1] - k[i - 1][1];
      sum += Math.abs(dr) < 1e-6 ? dp / k[i][1] : (dp / dr) * Math.log(k[i][1] / k[i - 1][1]);
    }
    return [id, sum];
  })
);

/** Clock speed (1 = nominal) for a move at choreography position `p`. @param {string} id @param {number} p */
export function powerMoveTempo(id, p) {
  const key = TEMPO[id] ? id : 'default';
  return sampleKnots(TEMPO[key], clamp(p, 0, 1)) * /** @type {number} */ (_norm.get(key));
}

/**
 * Lift → hang → slam progress. Eases up to `split` by `u = hang`, then accelerates to 1 and ARRIVES at
 * full speed. `smooth()` must not be used for impacts: it brakes to zero velocity on contact.
 * @param {number} u @param {number} [hang=0.6] @param {number} [split=0.5] @param {number} [power=1.7]
 */
export function hangSlam(u, hang = 0.6, split = 0.5, power = 1.7) {
  const x = clamp(u, 0, 1);
  if (x <= hang) return split * smooth(x / hang);
  return split + (1 - split) * Math.pow((x - hang) / (1 - hang), power);
}

/** Decelerating launch: leaves at full speed and coasts out. @param {number} u @param {number} [power=2] */
export function launchOut(u, power = 2) {
  return 1 - Math.pow(1 - clamp(u, 0, 1), power);
}

/** Two decaying ground bounces, 0 at both ends. @param {number} u */
export function groundBounce(u) {
  const x = clamp(u, 0, 1);
  if (x < 0.62) return Math.sin((x / 0.62) * Math.PI);
  return 0.26 * Math.sin(((x - 0.62) / 0.38) * Math.PI);
}

/** Fraction of a blow window at which the strike makes contact. */
export const BLOW_CONTACT = 0.68;
/** Length of the snap itself. Shorter reads sharper but tears the hand IK between frames. */
const SNAP = 0.26;

/**
 * One blow: drift into a deeper coil, snap to contact, then stick. Goes 0 → about -0.16 → 1.
 * @param {number} u position inside the blow window (0..1)
 */
export function blowSnap(u) {
  const coilEnd = BLOW_CONTACT - SNAP;
  if (u <= 0) return 0;
  if (u < coilEnd) return -0.16 * smooth(u / coilEnd);
  if (u < BLOW_CONTACT) return -0.16 + 1.16 * Math.pow((u - coilEnd) / SNAP, 1.25);
  return 1;
}

/**
 * Alternating left/right flurry. `swing` runs -1..1 (positive = left lands) and is continuous across blows;
 * `landed` counts contacts so the director can fire each hit exactly when the strike arrives.
 * @param {number} u flurry position 0..1 @param {number} count
 */
export function flurry(u, count) {
  const x = clamp(u, 0, 1) * count;
  const idx = Math.min(count - 1, Math.floor(x));
  const local = clamp(x - idx, 0, 1);
  const side = idx % 2 === 0 ? 1 : -1;
  // The first blow starts from neutral, later ones from the previous follow-through
  const from = idx === 0 ? 0 : -1;
  const at = (/** @type {number} */ l) => side * (from + (1 - from) * blowSnap(l));
  return {
    idx,
    local,
    side,
    swing: at(local),
    // Hips, then chest, then fist: the body leads the strike by a fraction of the window
    hipSwing: at(Math.min(1, local + 0.12)),
    chestSwing: at(Math.min(1, local + 0.06)),
    landed: idx + (local >= BLOW_CONTACT ? 1 : 0),
    // Contact flash: 1 at contact, fading over the stick
    recoil: local >= BLOW_CONTACT ? 1 - (local - BLOW_CONTACT) / (1 - BLOW_CONTACT) : 0,
  };
}

/**
 * One limb's part in a sequence of `count` blows: about -0.16 while coiling, 1 through its own contact,
 * then eases back to 0 while the next limb takes over.
 * @param {number} u sequence position 0..1 @param {number} count @param {number} i this limb's turn
 */
export function strikeTrack(u, count, i) {
  const x = clamp(u, 0, 1) * count - i;
  if (x <= 0) return 0;
  if (x < 1) return blowSnap(x);
  return 1 - smooth((x - 1) / 0.38);
}
