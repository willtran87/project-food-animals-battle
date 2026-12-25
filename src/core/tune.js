// @ts-check
/**
 * Live-tunable isometric combat feel, speed, camera, and pixel pipeline parameters.
 * Toggle panel in-game with ` (backquote); persisted to localStorage.
 */

export const TUNE_DEFAULTS = {
  // Pacing, speed & weight
  timeScale: 0.6,
  moveSpeedMul: 1.0,
  turnInertia: 1.0,
  moveAccel: 1.0,
  strideWeight: 1.48,
  /** 0 easy, 1 normal, 2 hard: see `src/combat/difficulty.js` */
  difficulty: 1,
  // Commitment & combat windows
  windupMul: 1.0,
  recoveryMul: 1.0,
  hitstopMul: 1.15,
  perfectBraceMs: 360,
  staggerMul: 1.24,
  boilMul: 1.25,
  // Isometric camera & presentation
  isoZoom: 0.94,
  isoElevDeg: 30,
  shakeMul: 1.25,
  pixelRows: 380,
  bloomAmt: 0.78,
  // Sound
  volume: 1.0,
  musicVol: 1.0,
  effectsVol: 1.0,
  // Controller
  rumble: 1.0,
  // HUD accessibility & presentation
  hudScale: 1.0,
  colorblindHud: 0,
};

/** @type {Record<keyof typeof TUNE_DEFAULTS, [number, number, number, string]>} */
export const TUNE_META = {
  timeScale: [0.6, 1.4, 0.02, 'Game speed'],
  moveSpeedMul: [0.7, 1.6, 0.05, 'Movement speed'],
  turnInertia: [0.6, 2.0, 0.05, 'Turning speed'],
  moveAccel: [0.6, 2.0, 0.05, 'Acceleration'],
  strideWeight: [0.5, 2.0, 0.05, 'Footstep weight'],
  difficulty: [0, 2, 1, 'Difficulty'],
  windupMul: [0.65, 1.8, 0.05, 'Wind-up length'],
  recoveryMul: [0.6, 1.8, 0.05, 'Recovery after a miss'],
  hitstopMul: [0.0, 2.2, 0.05, 'Freeze on impact'],
  perfectBraceMs: [110, 440, 10, 'Parry window'],
  staggerMul: [0.5, 2.0, 0.05, 'How easily titans topple'],
  boilMul: [0.5, 2.5, 0.05, 'How fast boil builds'],
  isoZoom: [0.62, 1.45, 0.04, 'Camera distance'],
  isoElevDeg: [22, 42, 1, 'Camera angle'],
  shakeMul: [0.0, 2.0, 0.05, 'Screen shake'],
  pixelRows: [260, 720, 20, 'Pixel detail'],
  bloomAmt: [0.0, 1.25, 0.05, 'Glow'],
  volume: [0.0, 1.0, 0.05, 'Overall volume'],
  musicVol: [0.0, 1.0, 0.05, 'Music'],
  effectsVol: [0.0, 1.0, 0.05, 'Sound effects'],
  rumble: [0.0, 1.0, 0.05, 'Controller vibration'],
  hudScale: [0.8, 1.25, 0.05, 'Size of text and bars'],
  colorblindHud: [0, 1, 1, 'High-contrast bars for colorblind players'],
};

export const TUNE = { ...TUNE_DEFAULTS };

const STORAGE_KEY = 'kaiju-food-battle-tune-iso-v13';
const PREV_STORAGE_KEY = 'kaiju-food-battle-tune-iso-v12';

try {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem(STORAGE_KEY);
    const raw = saved || localStorage.getItem(PREV_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // v12 stored every value on any change, so an untouched pacing of 1.0 must not mask the slower default
      if (!saved && parsed.timeScale === 1) delete parsed.timeScale;
      for (const k of /** @type {Array<keyof typeof TUNE_DEFAULTS>} */ (Object.keys(TUNE_DEFAULTS))) {
        if (typeof parsed[k] === 'number' && Number.isFinite(parsed[k])) {
          TUNE[k] = parsed[k];
        }
      }
    }
  }
} catch {
  /* ignore storage errors */
}

/** @type {Set<() => void>} */
const listeners = new Set();

/** Run `fn` after every settings change. @param {() => void} fn */
export function onTuneChange(fn) {
  listeners.add(fn);
}

export function saveTune() {
  for (const fn of listeners) fn();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(TUNE));
    }
  } catch {
    /* ignore */
  }
}

export function resetTune() {
  Object.assign(TUNE, TUNE_DEFAULTS);
  saveTune();
}
