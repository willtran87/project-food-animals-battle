// @ts-check
/**
 * Procedural Narrative & Character Audio Cues (`src/core/narrative-audio.js`).
 * Extracted from `audio.js` to keep modules modular and cleanly below the 34 KB ceiling:
 *  - Pip (07) & freed juvenile vocal chirps (`yip`, `chirp`, `whimper`, `cheer`)
 *  - Iconic Issue #5 & Liberation KO Collar-Shatter sequence (400kV snap + chain ring + liberation chord)
 *  - Cold synthetic T.A.B.S. mainframe telemetry voice
 *  - Comic SFX theme reveal stingers
 */
import { computeSpatialMix, makeSpatialBus, resolveAudioMaterialKind } from './destruction-audio.js';

let _beamSizzleCd = 0;
let _ruinTickCd = 0;

/**
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {'yip' | 'chirp' | 'whimper' | 'cheer'} [mood='yip']
 */
export function playPipVocalSfx(audio, mood = 'yip') {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const out = audio.masterGain;

  const makeNote = (/** @type {number} */ delay, /** @type {number} */ f0, /** @type {number} */ f1, /** @type {number} */ dur, /** @type {number} */ vol) => {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f0, t + delay);
    osc.frequency.exponentialRampToValueAtTime(f1, t + delay + dur);
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime((f0 + f1) * 0.65, t + delay);
    filt.Q.value = 3.2;
    g.gain.setValueAtTime(0.001, t + delay);
    g.gain.exponentialRampToValueAtTime(vol, t + delay + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(out);
    osc.start(t + delay);
    osc.stop(t + delay + dur + 0.02);
  };

  if (mood === 'whimper') {
    makeNote(0, 620, 410, 0.22, 0.16);
    makeNote(0.16, 460, 340, 0.24, 0.13);
  } else if (mood === 'chirp') {
    makeNote(0, 540, 790, 0.13, 0.15);
    makeNote(0.12, 720, 880, 0.11, 0.12);
  } else if (mood === 'cheer') {
    makeNote(0, 520, 780, 0.12, 0.18);
    makeNote(0.11, 660, 1040, 0.16, 0.20);
  } else {
    makeNote(0, 560, 920, 0.11, 0.17);
  }
}

/**
 * 400kV electric collar snap + steel chain clank + neural leash power-down whine + heroic brass-fifth liberation chord!
 * @param {import('./audio.js').KaijuAudio} audio
 */
export function playCollarShatterSfx(audio) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const out = audio.masterGain;

  audio.playTeslaArc?.(0.95);
  // 1. Metallic steel collar-clamp snap & descending neural whine
  const whine = ctx.createOscillator();
  const wg = ctx.createGain();
  whine.type = 'sawtooth';
  whine.frequency.setValueAtTime(1680, t);
  whine.frequency.exponentialRampToValueAtTime(110, t + 0.42);
  wg.gain.setValueAtTime(0.14, t);
  wg.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
  whine.connect(wg);
  wg.connect(out);
  whine.start(t);
  whine.stop(t + 0.46);

  // 2. Heroic open-fifth liberation brass chord (D3 + A3 + D4 + F#4)
  [146.83, 220.0, 293.66, 369.99].forEach((hz, i) => {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = i < 2 ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(hz, t + 0.14);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1400, t + 0.14);
    filt.frequency.exponentialRampToValueAtTime(520, t + 1.05);
    g.gain.setValueAtTime(0.001, t + 0.14);
    g.gain.exponentialRampToValueAtTime(i < 2 ? 0.13 : 0.09, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    osc.connect(filt);
    filt.connect(g);
    g.connect(out);
    osc.start(t + 0.14);
    osc.stop(t + 1.15);
  });
}

/**
 * Cold synthetic dual-oscillator mainframe chime for T.A.B.S. AI cut-ins & terminal panels.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {boolean} [alert=false]
 */
export function playTabsVoiceSfx(audio, alert = false) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const notes = alert ? [880, 622.25, 932.33] : [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((hz, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = alert ? 'square' : i % 2 === 0 ? 'sine' : 'triangle';
    const dtNote = alert ? 0.065 : 0.08;
    osc.frequency.setValueAtTime(hz, t + i * dtNote);
    const filt = ctx.createBiquadFilter();
    filt.type = alert ? 'bandpass' : 'lowpass';
    filt.frequency.value = alert ? hz * 1.1 : hz * 2.2;
    filt.Q.value = alert ? 3.5 : 1.0;
    g.gain.setValueAtTime(0.001, t + i * dtNote);
    g.gain.exponentialRampToValueAtTime(alert ? 0.085 : 0.075, t + i * dtNote + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * dtNote + (alert ? 0.09 : 0.16));
    osc.connect(filt);
    filt.connect(g);
    g.connect(/** @type {AudioNode} */ (audio.masterGain));
    osc.start(t + i * dtNote);
    osc.stop(t + i * dtNote + (alert ? 0.1 : 0.18));
  });
}

/**
 * Comic panel SFX reveal stinger keyed by all 5 real `classifySfxTheme(p.sfx)` classes.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {string} theme
 */
export function playComicSfxStingerSfx(audio, theme) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  if (theme === 'sfx-electric') {
    audio.playTeslaArc?.(0.5);
    return;
  }
  const t = ctx.currentTime;
  const out = audio.masterGain;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  if (theme === 'sfx-slash') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1480, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.14);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  } else if (theme === 'sfx-ice') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1120, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.22);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.1, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
  } else if (theme === 'sfx-bio') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, t);
    osc.frequency.exponentialRampToValueAtTime(540, t + 0.08);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    const b2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    b2.type = 'sine';
    b2.frequency.setValueAtTime(420, t + 0.06);
    b2.frequency.exponentialRampToValueAtTime(720, t + 0.15);
    g2.gain.setValueAtTime(0.001, t + 0.06);
    g2.gain.exponentialRampToValueAtTime(0.09, t + 0.08);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    b2.connect(g2);
    g2.connect(audio.masterGain);
    b2.start(t + 0.06);
    b2.stop(t + 0.19);
  } else if (theme === 'sfx-heavy') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.24);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
  } else {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(76, t + 0.19);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.13, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
  }
  osc.connect(g);
  g.connect(out);
  osc.start(t);
  osc.stop(t + 0.28);
}

/** Haunting quiet 0 BPM flatline pulse for dead Ark control room panels. @param {import('./audio.js').KaijuAudio} audio @param {number} [delaySec=0] */
export function playFlatlineSfx(audio, delaySec = 0) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime + Math.max(0, delaySec);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1046.5, t);
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.06, t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
  osc.connect(g);
  g.connect(audio.masterGain);
  osc.start(t);
  osc.stop(t + 0.98);
}

/** Crisp CRT teletype keyclick for T.A.B.S. v1.0 terminal readout lines. @param {import('./audio.js').KaijuAudio} audio */
export function playCrtKeySfx(audio) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(920 + Math.random() * 240, t);
  g.gain.setValueAtTime(0.032, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
  osc.connect(g);
  g.connect(audio.masterGain);
  osc.start(t);
  osc.stop(t + 0.032);
}

/** Heavy low industrial diesel-rail crossing horn for Course 6 Armored Ark Shuttle. @param {import('./audio.js').KaijuAudio} audio */
export function playRailHornSfx(audio) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const out = audio.masterGain;
  [116.54, 146.83, 185.0].forEach((hz) => {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(hz * 0.95, t + 0.65);
    filt.type = 'lowpass';
    filt.frequency.value = 620;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
    osc.connect(filt);
    filt.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.72);
  });
}

/**
 * Resonant heroic brass-horn fifth for Course 5-7 `[T]` Herd Shield & Pack Sync-Pounce!
 * @param {import('./audio.js').KaijuAudio} audio
 */
export function playHerdRallyHornSfx(audio) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const master = audio.masterGain;
  [220, 329.63].forEach((hz, idx) => {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(hz, t + idx * 0.08);
    filt.type = 'lowpass';
    filt.frequency.value = 1150;
    g.gain.setValueAtTime(0.001, t + idx * 0.08);
    g.gain.exponentialRampToValueAtTime(0.2, t + idx * 0.08 + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.08 + 0.46);
    osc.connect(filt);
    filt.connect(g);
    g.connect(master);
    osc.start(t + idx * 0.08);
    osc.stop(t + idx * 0.08 + 0.48);
  });
}

/**
 * Polished cocktail-glass / brass-PA director chime for Director Vance (sour tritone when strained).
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {boolean} [strained=false]
 */
export function playVanceChimeSfx(audio, strained = false) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const notes = strained ? [784, 1108.73, 739.99] : [784, 987.77, 1174.66];
  notes.forEach((hz, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = i === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(hz, t + i * 0.07);
    g.gain.setValueAtTime(0.001, t + i * 0.07);
    g.gain.exponentialRampToValueAtTime(0.08, t + i * 0.07 + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.24);
    osc.connect(g);
    g.connect(/** @type {AudioNode} */ (audio.masterGain));
    osc.start(t + i * 0.07);
    osc.stop(t + i * 0.07 + 0.26);
  });
}

/**
 * Muted handheld radio squelch + warm sympathetic tone for Chief Handler Sato (+ cough breath hiss).
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {boolean} [coughing=false]
 */
export function playSatoCommsSfx(audio, coughing = false) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filt = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(coughing ? 390 : 460, t);
  osc.frequency.exponentialRampToValueAtTime(coughing ? 310 : 540, t + 0.14);
  filt.type = 'bandpass';
  filt.frequency.value = 980;
  filt.Q.value = 2.6;
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
  osc.connect(filt);
  filt.connect(g);
  g.connect(audio.masterGain);
  osc.start(t);
  osc.stop(t + 0.19);
  if (coughing && audio._noiseBuf) {
    const n = ctx.createBufferSource();
    n.buffer = audio._noiseBuf;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 1280;
    nf.Q.value = 1.8;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, t + 0.12);
    ng.gain.exponentialRampToValueAtTime(0.09, t + 0.16);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    n.connect(nf);
    nf.connect(ng);
    ng.connect(audio.masterGain);
    n.start(t + 0.12);
    n.stop(t + 0.36);
  }
}

/**
 * Dual-tone pediatric distress siren — abruptly cut by dead radio squelch when `jammed`, or trailing out cleanly when live.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {boolean} [jammed=true]
 */
export function playDistressSirenSnapSfx(audio, jammed = true) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(660, t);
  osc.frequency.setValueAtTime(880, t + 0.18);
  osc.frequency.setValueAtTime(660, t + 0.36);
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.095, t + 0.04);
  if (jammed) {
    g.gain.setValueAtTime(0.09, t + 0.44);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(g);
    g.connect(audio.masterGain);
    osc.start(t);
    osc.stop(t + 0.5);
    audio.playRadioSquelch?.(true);
  } else {
    osc.frequency.setValueAtTime(880, t + 0.54);
    g.gain.setValueAtTime(0.09, t + 0.56);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
    osc.connect(g);
    g.connect(audio.masterGain);
    osc.start(t);
    osc.stop(t + 0.8);
  }
}

/** Lush Cmaj9 sunrise swell when Epilogue Panel 4 ("Spring on a Quiet Earth") blooms open. @param {import('./audio.js').KaijuAudio} audio */
export function playDawnSwellSfx(audio) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const master = audio.masterGain;
  [130.81, 196.0, 246.94, 293.66, 329.63, 392.0].forEach((hz, idx) => {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = idx < 2 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(hz, t);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(620, t);
    filt.frequency.exponentialRampToValueAtTime(1900, t + 1.1);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(idx < 2 ? 0.08 : 0.055, t + 0.72);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.45);
    osc.connect(filt);
    filt.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 2.5);
  });
}

/** Tactile ink-stamp thud (+ golden S-rank chime) for Post-Course Yield Certification Dossier. @param {import('./audio.js').KaijuAudio} audio @param {boolean} [isS=false] */
export function playGradeStampSfx(audio, isS = false) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const thud = ctx.createOscillator();
  const tg = ctx.createGain();
  thud.type = 'triangle';
  thud.frequency.setValueAtTime(140, t);
  thud.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  tg.gain.setValueAtTime(0.22, t);
  tg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  thud.connect(tg);
  tg.connect(audio.masterGain);
  thud.start(t);
  thud.stop(t + 0.18);
  if (isS) {
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t + 0.08 + i * 0.055);
      g.gain.setValueAtTime(0.001, t + 0.08 + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.1 + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48 + i * 0.055);
      osc.connect(g);
      g.connect(/** @type {AudioNode} */ (audio.masterGain));
      osc.start(t + 0.08 + i * 0.055);
      osc.stop(t + 0.52 + i * 0.055);
    });
  }
}

/** Deep pitched 62->26 Hz seismic sub-bass drop layered onto collapsing buildings & setpieces. @param {import('./audio.js').KaijuAudio} audio @param {number} [scale=1] @param {AudioNode | null} [out=null] */
export function playCollapseSubSfx(audio, scale = 1.0, out = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const sub = ctx.createOscillator();
  const sg = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(62, t);
  sub.frequency.exponentialRampToValueAtTime(26, t + 0.72);
  sg.gain.setValueAtTime(0.24 * scale, t);
  sg.gain.exponentialRampToValueAtTime(0.001, t + 0.76);
  sub.connect(sg);
  sg.connect(out || audio.masterGain);
  sub.start(t);
  sub.stop(t + 0.78);
}

/** Rising firework sky-rocket whistle for Lantern Market firework batteries! @param {import('./audio.js').KaijuAudio} audio */
export function playFireworkLaunchSfx(audio) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.exponentialRampToValueAtTime(2200, t + 0.28);
  g.gain.setValueAtTime(0.18, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.31);
  osc.connect(g);
  g.connect(audio.masterGain);
  osc.start(t);
  osc.stop(t + 0.33);
}

/**
 * Era-scored Campaign Course completion cadence: solemn minor (1-4), defiant liberation (5), iron brass (6), rising dawn (7).
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {number} [courseNum=1]
 */
export function playCampaignVictoryStingSfx(audio, courseNum = 1) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const master = audio.masterGain;
  const notes =
    courseNum <= 4
      ? [220, 261.63, 246.94, 196.0]
      : courseNum === 5
        ? [261.63, 392.0, 523.25, 659.25]
        : courseNum === 6
          ? [196.0, 293.66, 392.0, 440.0]
          : [261.63, 329.63, 392.0, 493.88, 587.33];
  const wave = courseNum >= 5 && courseNum < 7 ? 'sawtooth' : 'triangle';
  notes.forEach((hz, i) => {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const st = t + i * 0.11;
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, st);
    filt.type = 'lowpass';
    filt.frequency.value = courseNum <= 4 ? 860 : 1480;
    g.gain.setValueAtTime(0.001, st);
    g.gain.exponentialRampToValueAtTime(0.14, st + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, st + (i === notes.length - 1 ? 0.65 : 0.32));
    osc.connect(filt);
    filt.connect(g);
    g.connect(master);
    osc.start(st);
    osc.stop(st + 0.7);
  });
}

/**
 * Mechanical cassette click + per-issue channel warble for recovered field tape playback in Dossier.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {'sato'|'tabs'|'vance'|'c1'|'c2'|'c3'|'c4'|'c5'|'c6'|'c7'|'blackbox'|string} [kind='sato']
 */
/** @type {Set<ReturnType<typeof setTimeout>>} */
const _pendingNarTimers = new Set();

/** Schedule a tracked narrative audio callback that clears cleanly on comic page turns or skips.
 * @param {() => void} fn @param {number} ms */
export function scheduleNarAudio(fn, ms) {
  const id = setTimeout(() => {
    _pendingNarTimers.delete(id);
    fn();
  }, ms);
  _pendingNarTimers.add(id);
}

/** Cancel all queued narrative sound effects when leaving or skipping a comic panel/tape. */
export function cancelNarrativeAudioTimers() {
  for (const id of _pendingNarTimers) clearTimeout(id);
  _pendingNarTimers.clear();
}

export function playTapePlaybackSfx(audio, kind = 'sato') {
  cancelNarrativeAudioTimers();
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const cl = ctx.createOscillator();
  const cg = ctx.createGain();
  cl.type = 'square';
  cl.frequency.setValueAtTime(160, t);
  cl.frequency.exponentialRampToValueAtTime(55, t + 0.045);
  cg.gain.setValueAtTime(0.16, t);
  cg.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
  cl.connect(cg);
  cg.connect(audio.masterGain);
  cl.start(t);
  cl.stop(t + 0.06);
  if (kind === 'c6') {
    playVanceChimeSfx(audio, true);
    scheduleNarAudio(() => playTabsVoiceSfx(audio, true), 260);
    scheduleNarAudio(() => audio.playGradeStamp?.(false), 620);
  } else if (kind === 'tabs') playTabsVoiceSfx(audio, false);
  else if (kind === 'vance') playVanceChimeSfx(audio, true);
  else if (kind === 'c1') {
    playSatoCommsSfx(audio, false);
    scheduleNarAudio(() => audio.playRadioSquelch?.(false), 180);
    scheduleNarAudio(() => audio.playPipVocal?.('whimper'), 360);
  } else if (kind === 'c2') {
    playTabsVoiceSfx(audio, true);
    scheduleNarAudio(() => audio.playDistressSirenSnap?.(true), 240);
  } else if (kind === 'c3') {
    playSatoCommsSfx(audio, true);
    scheduleNarAudio(() => audio.playPipVocal?.('chirp'), 320);
  } else if (kind === 'c4') {
    playSatoCommsSfx(audio, true);
    scheduleNarAudio(() => playPenLatchCue(audio), 220);
    scheduleNarAudio(() => audio.playThunderRoll?.(), 420);
  } else if (kind === 'c5') {
    playSatoCommsSfx(audio, true);
    scheduleNarAudio(() => audio.playCollarShatter?.(), 140);
    scheduleNarAudio(() => audio.playPipVocal?.('cheer'), 560);
  } else if (kind === 'c7') {
    playFlatlineSfx(audio, 0);
    scheduleNarAudio(() => playTabsVoiceSfx(audio, false), 360);
    scheduleNarAudio(() => playDawnSwellSfx(audio), 720);
  } else if (kind === 'blackbox') {
    playSatoCommsSfx(audio, true);
    scheduleNarAudio(() => playDawnSwellSfx(audio), 320);
    scheduleNarAudio(() => audio.playPipVocal?.('cheer'), 760);
  } else {
    playSatoCommsSfx(audio, true);
  }
}

/**
 * Classify an inked manga SFX action stamp into a visual color/burst theme.
 * @param {string} sfx
 * @returns {string}
 */
export function classifySfxTheme(sfx) {
  const u = sfx.toUpperCase();
  if (u.includes('BZZT') || u.includes('KZZZ') || u.includes('ZAP') || u.includes('BEEP')) return 'sfx-electric';
  if (u.includes('CHIRP') || u.includes('GLUB')) return 'sfx-bio';
  if (u.includes('SHING') || u.includes('SLICE') || u.includes('SHATTER') || u.includes('CRACK')) return 'sfx-slash';
  if (u.includes('VROOO') || u.includes('SPLOO') || u.includes('WEE-O')) return 'sfx-ice';
  if (
    u.includes('THOOM') ||
    u.includes('RUMMM') ||
    u.includes('GRIII') ||
    u.includes('KLANG') ||
    u.includes('CLANG') ||
    u.includes('CLANK') ||
    u.includes('STRAIN') ||
    u.includes('GRIND') ||
    u.includes('CHUG') ||
    u.includes('HISS') ||
    u.includes('BUZZ')
  ) {
    return 'sfx-heavy';
  }
  return 'sfx-fire';
}

/** Crisp 2-stage mechanical bolt latch clank for Pen-04 detention scenes. @param {import('./audio.js').KaijuAudio} audio */
function playPenLatchCue(audio) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  [0, 0.11].forEach((off, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = idx === 0 ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(idx === 0 ? 310 : 190, t + off);
    osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 115 : 72, t + off + 0.08);
    g.gain.setValueAtTime(0.001, t + off);
    g.gain.exponentialRampToValueAtTime(0.11, t + off + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.11);
    osc.connect(g);
    g.connect(/** @type {AudioNode} */ (audio.masterGain));
    osc.start(t + off);
    osc.stop(t + off + 0.12);
  });
}

/**
 * Staggered comic panel reveal audio orchestrator (Collar Shatter, Dawn swell, reply comms, Pen-04 latch, SFX dedupe).
 * @param {import('./audio.js').KaijuAudio | null | undefined} a
 * @param {any} spread
 * @param {any} p
 * @param {boolean} [fromInteractive=false]
 */
export function playComicPanelRevealAudio(a, spread, p, fromInteractive = false) {
  if (!a || !spread || !p) return;
  const playSpeakerVoice = (spk, speechText = '') => {
    if (!spk) return;
    if (/t\.a\.b\.s/i.test(spk)) a.playTabsVoice?.(Boolean(p.telemetryAlert));
    else if (/sato/i.test(spk)) a.playSatoComms?.(/cough|spore-fever/i.test(speechText) || /fading|recorded/i.test(spk));
    else if (/vance/i.test(spk)) a.playVanceChime?.(spread.era !== 'propaganda');
    else a.playRadioSquelch?.(Boolean(p.telemetryAlert));
  };

  if (p.shot.collarZap) a.playTeslaArc?.(0.75);
  if (p.shot.beamClashFx) a.playBeamIgnition?.('sandwich_tortoise');
  const heroRoars = p.shot.playerPose === 'roar' && !p.shot.collarShatterFx;
  if (heroRoars) a.playRoar?.('sandwich_tortoise', 0.85);
  const dualRoar = p.shot.rivalLayout?.pose === 'roar';
  if (dualRoar) {
    const sp = p.shot.rivalLayout.sprite;
    const rid = sp === 'yeti' ? 'yogurt_yeti' : sp === 'mantis' ? 'melon_mint_mantis' : sp === 'hydra' ? 'boba_basilisk' : '';
    if (rid) {
      if (heroRoars) scheduleNarAudio(() => a.playRoar?.(rid, 0.82), 160);
      else a.playRoar?.(rid, 0.82);
    }
  }
  if (p.shot.rival2Layout?.pose === 'roar') {
    const sp2 = p.shot.rival2Layout.sprite;
    const rid2 = sp2 === 'yeti' ? 'yogurt_yeti' : sp2 === 'mantis' ? 'melon_mint_mantis' : sp2 === 'hydra' ? 'boba_basilisk' : '';
    if (rid2) scheduleNarAudio(() => a.playRoar?.(rid2, 0.72), dualRoar ? 190 : 0);
  }
  if (p.shot.storyProp === 'umbilical_beams') a.playTeslaArc?.(0.35);
  if (p.shot.storyProp === 'sato_tape' && !/sato/i.test(p.speaker || '')) scheduleNarAudio(() => a.playSatoComms?.(true), 120);
  if (p.shot.storyProp !== 'boarding_denied') {
    if (p.shot.motionMode === 'tabs_cursor' || /t\.a\.b\.s/i.test(p.speaker || '')) {
      a.playTabsVoice?.(Boolean(p.telemetryAlert));
    } else {
      playSpeakerVoice(p.speaker, p.speech || '');
    }
  }
  if (p.reply?.speaker) {
    scheduleNarAudio(() => playSpeakerVoice(p.reply.speaker, p.reply.speech || ''), 550);
  }
  if ((p.shot.fgKey === 'fg_train' && !p.shot.broodLayout) || /CHUG-HISS/i.test(p.sfx || '')) a.playRailHorn?.();
  if (/thunder/i.test(p.sfx || '')) a.playThunderRoll?.();
  if (p.shot.storyProp === 'distress_wave' || p.shot.storyProp === 'jammed_wave') {
    a.playDistressSirenSnap?.(p.shot.storyProp === 'jammed_wave');
  }
  if (p.shot.motionMode === 'terminal_still' && p.shot.bgKey === 'ark_dead_control') scheduleNarAudio(() => a.playFlatline?.(0), 480);
  if (p.shot.storyProp === 'boarding_denied') {
    a.playVanceChime?.(true);
    scheduleNarAudio(() => a.playTabsVoice?.(true), 240);
    scheduleNarAudio(() => a.playGradeStamp?.(false), 560);
  }
  if (p.shot.hostageInset || /pen\s*04/i.test(p.caption || '')) playPenLatchCue(a);

  if (p.borderlessDawn) {
    /** @type {any} */ (a)._demoDuckT = Math.max(/** @type {any} */ (a)._demoDuckT || 0, 1.4);
    a.playDawnSwell?.();
    scheduleNarAudio(() => a.playPipVocal?.('cheer'), 750);
  } else if (p.shot.collarShatterFx) {
    /** @type {any} */ (a)._demoDuckT = Math.max(/** @type {any} */ (a)._demoDuckT || 0, 1.2);
    if (!fromInteractive) a.playCollarShatter?.();
    scheduleNarAudio(() => a.playRoar?.('sandwich_tortoise', 0.96), 220);
    scheduleNarAudio(() => a.playPipVocal?.('cheer'), 520);
  } else if (
    (p.shot.collarZap && p.shot.cubLayout) ||
    p.shot.hostageInset ||
    (spread.id === 'issue_4_outro' && p.shot.cubLayout) ||
    (p.shot.bgKey === 'slaughterhouse_pit' && !p.shot.collarShatterFx && p.shot.cubLayout) ||
    (p.shot.bgKey === 'ash_railyard' && p.shot.broodLayout) ||
    p.shot.fgKey === 'fg_bulkhead'
  ) {
    a.playPipVocal?.('whimper');
  } else if (p.shot.bgKey === 'ash_railyard' && (p.shot.rivalLayout || p.shot.rival2Layout) && !p.shot.rivalLayout?.tethered) {
    a.playPipVocal?.('cheer');
  } else if (/chirp/i.test(p.sfx || '')) {
    a.playPipVocal?.('chirp');
  } else if (p.shot.cubLayout) {
    a.playPipVocal?.('yip');
  }

  if (/splooosh/i.test(p.sfx || '')) {
    a.playWaterSplash?.(0.78);
    a.playFoghorn?.();
  }
  if (p.sfx) {
    if (/beep/i.test(p.sfx)) {
      a.playUiBlip?.(1320, 1760, 0.08);
      return;
    }
    const theme = classifySfxTheme(p.sfx);
    if (
      !/chirp/i.test(p.sfx) &&
      !(theme === 'sfx-electric' && p.shot.collarZap) &&
      !(theme === 'sfx-slash' && p.shot.collarShatterFx) &&
      !(p.shot.storyProp === 'distress_wave' && /wee-o/i.test(p.sfx)) &&
      !/splooosh/i.test(p.sfx)
    ) {
      a.playComicSfxStinger?.(theme);
    }
  }
}

/** Spatialized sub-bass kaiju footstep thud + asphalt tremor.
 * @param {import('./audio.js').KaijuAudio} audio @param {number} [weight=0.8] @param {number|null} [wx=null] @param {number|null} [wz=null] */
export function playSpatialFootstepSfx(audio, weight = 0.8, wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, computeSpatialMix(audio, wx, wz));
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(64, t);
  osc.frequency.exponentialRampToValueAtTime(20, t + 0.34);
  gain.gain.setValueAtTime(0.38 * weight, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
  osc.connect(gain);
  gain.connect(out);
  osc.start(t);
  osc.stop(t + 0.38);
  if (audio._noiseBuf && weight >= 0.75) {
    const noise = ctx.createBufferSource();
    noise.buffer = audio._noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(165, t);
    filt.frequency.exponentialRampToValueAtTime(55, t + 0.24);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18 * weight, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    noise.connect(filt);
    filt.connect(nGain);
    nGain.connect(out);
    noise.start(t);
    noise.stop(t + 0.28);
  }
}

/** Spatialized continuous material beam-scorch sizzle/crackle.
 * @param {import('./audio.js').KaijuAudio} audio @param {string} [kind='concrete'] @param {number|null} [wx=null] @param {number|null} [wz=null] */
export function playBeamMaterialSizzleSfx(audio, kind = 'concrete', wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain || !audio._noiseBuf) return;
  const t = ctx.currentTime;
  if (_beamSizzleCd > t - 0.14) return;
  _beamSizzleCd = t;
  const sp = computeSpatialMix(audio, wx, wz);
  if (sp.gain <= 0.02) return;
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const mat = resolveAudioMaterialKind(kind);
  const hz = mat === 'glass' ? 3200 : mat === 'steel' || mat === 'electric' ? 2150 : mat === 'bio_vat' ? 1150 : mat === 'cryo' ? 2600 : 1450;
  const n = ctx.createBufferSource();
  n.buffer = audio._noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(hz * (0.9 + Math.random() * 0.2), t);
  f.Q.value = mat === 'glass' || mat === 'electric' ? 2.4 : 1.4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.065, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  n.connect(f);
  f.connect(g);
  g.connect(out);
  n.start(t);
  n.stop(t + 0.13);
}

/** Subtle spatialized crackling/hissing/bubbling tick from active smoldering ruins.
 * @param {import('./audio.js').KaijuAudio} audio @param {string} [mode='fire'] @param {number|null} [wx=null] @param {number|null} [wz=null] */
export function playRuinAmbientTickSfx(audio, mode = 'fire', wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain || !audio._noiseBuf) return;
  const t = ctx.currentTime;
  if (_ruinTickCd > t - 0.55) return;
  _ruinTickCd = t;
  const sp = computeSpatialMix(audio, wx, wz);
  if (sp.gain <= 0.08) return;
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  if (mode === 'elec' || mode === 'bio') {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = mode === 'elec' ? 'sawtooth' : 'sine';
    o.frequency.setValueAtTime(mode === 'elec' ? 1850 + Math.random() * 700 : 165, t);
    o.frequency.exponentialRampToValueAtTime(mode === 'elec' ? 680 : 290, t + 0.08);
    g.gain.setValueAtTime(0.022, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.09);
    return;
  }
  const n = ctx.createBufferSource();
  n.buffer = audio._noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(mode === 'cryo' || mode === 'steam' ? 2400 : 1200, t);
  f.Q.value = 2.0;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.024, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  n.connect(f);
  f.connect(g);
  g.connect(out);
  n.start(t);
  n.stop(t + 0.10);
}
