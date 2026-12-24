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
  // HUD accessibility & presentation
  hudScale: 1.0,
  colorblindHud: 0,
};

/** @type {Record<keyof typeof TUNE_DEFAULTS, [number, number, number, string]>} */
export const TUNE_META = {
  timeScale: [0.6, 1.4, 0.02, 'Global Pacing (Slow <-> Turbo)'],
  moveSpeedMul: [0.7, 1.6, 0.05, 'Titan Movement & Lunge Speed'],
  turnInertia: [0.6, 2.0, 0.05, 'Turn Agility'],
  moveAccel: [0.6, 2.0, 0.05, 'Sprint & Stride Acceleration'],
  strideWeight: [0.5, 2.0, 0.05, 'Footstep Tremor Weight'],
  windupMul: [0.65, 1.8, 0.05, 'Wind-Up Telegraph Duration'],
  recoveryMul: [0.6, 1.8, 0.05, 'Whiff Recovery Duration'],
  hitstopMul: [0.0, 2.2, 0.05, 'Impact Hitstop Freeze'],
  perfectBraceMs: [110, 440, 10, 'Perfect Brace Window (ms)'],
  staggerMul: [0.5, 2.0, 0.05, 'Off-Balance / Topple Gain'],
  boilMul: [0.5, 2.5, 0.05, 'Core Boil Gain Rate'],
  isoZoom: [0.62, 1.45, 0.04, 'Isometric Camera Zoom Span'],
  isoElevDeg: [22, 42, 1, 'Isometric Pitch Angle (deg)'],
  shakeMul: [0.0, 2.0, 0.05, 'Seismic Screen Shake'],
  pixelRows: [260, 720, 20, 'Pixel-Art Vertical Rows'],
  bloomAmt: [0.0, 1.25, 0.05, 'Bloom Glow Intensity (0 = Fastest)'],
  hudScale: [0.8, 1.25, 0.05, 'HUD Scale (80% <-> 125%)'],
  colorblindHud: [0, 1, 1, 'Colorblind High-Contrast HUD (0/1)'],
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

export function saveTune() {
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
