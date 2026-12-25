// @ts-check
/**
 * Where every sound ends up (`src/core/mixer.js`).
 * Music and effects each pass their own slider, then share one compressor and the overall volume. The gains the game
 * moves by itself (`masterGain`, `musicGain`, `ambientGain`) come before the sliders, so neither disturbs the other.
 */
import { TUNE } from './tune.js';

/** The sliders in Settings. */
const SLIDERS = /** @type {const} */ (['volume', 'musicVol', 'effectsVol']);

/** Hearing is not linear: squaring makes half way on the slider sound about half as loud. @param {number} v */
export const volumeToGain = (v) => v * v;

/** @param {AudioContext} ctx */
export function buildMixer(ctx) {
  /** @param {number} level @param {AudioNode} to */
  const gain = (level, to) => {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(to);
    return g;
  };
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.ratio.value = 4;
  const volume = gain(volumeToGain(TUNE.volume), ctx.destination);
  compressor.connect(volume);
  const musicVol = gain(volumeToGain(TUNE.musicVol), compressor);
  const effectsVol = gain(volumeToGain(TUNE.effectsVol), compressor);
  return {
    masterGain: gain(0.42, effectsVol),
    musicGain: gain(0.18, musicVol),
    // Wind, rain and hum belong to the place, so they follow the effects
    ambientGain: gain(0.05, effectsVol),
    sliders: { volume, musicVol, effectsVol },
  };
}

/** Remembers where the sliders stood, to tell whether one has moved. */
export class VolumeWatch {
  constructor() {
    this.seen = SLIDERS.map((k) => TUNE[k]);
  }

  /** What changed since the last call. @returns {'' | 'moved' | 'raised'} */
  check() {
    const now = SLIDERS.map((k) => TUNE[k]);
    const raised = now.some((v, i) => v > this.seen[i]);
    const moved = now.some((v, i) => v !== this.seen[i]);
    this.seen = now;
    return raised ? 'raised' : moved ? 'moved' : '';
  }
}

/** Glide to the new levels; a jump would click. @param {ReturnType<typeof buildMixer>} mixer @param {number} t */
export function applyVolumes(mixer, t) {
  for (const k of SLIDERS) mixer.sliders[k].gain.setTargetAtTime(volumeToGain(TUNE[k]), t, 0.02);
}
