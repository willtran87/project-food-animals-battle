// @ts-check
/**
 * Procedural Narrative & Character Audio Cues (`src/core/narrative-audio.js`).
 * Extracted from `audio.js` to keep modules modular and cleanly below the 34 KB ceiling:
 *  - Pip (07) & freed juvenile vocal chirps (`yip`, `chirp`, `whimper`, `cheer`)
 *  - Iconic Issue #5 & Liberation KO Collar-Shatter sequence (400kV snap + chain ring + liberation chord)
 *  - Cold synthetic T.A.B.S. mainframe telemetry voice
 *  - Comic SFX theme reveal stingers
 */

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
  const notes = alert ? [880, 622.25, 932.33] : [523.25, 659.25, 783.99];
  notes.forEach((hz, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(hz, t + i * 0.065);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = hz * 1.1;
    filt.Q.value = 3.5;
    g.gain.setValueAtTime(0.001, t + i * 0.065);
    g.gain.exponentialRampToValueAtTime(0.085, t + i * 0.065 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.09);
    osc.connect(filt);
    filt.connect(g);
    g.connect(/** @type {AudioNode} */ (audio.masterGain));
    osc.start(t + i * 0.065);
    osc.stop(t + i * 0.065 + 0.1);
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
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(860, t + 0.09);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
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

/** Haunting quiet 0 BPM flatline pulse for dead Ark control room panels. @param {import('./audio.js').KaijuAudio} audio */
export function playFlatlineSfx(audio) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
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

/** Deep pitched 62->26 Hz seismic sub-bass drop layered onto collapsing buildings & setpieces. @param {import('./audio.js').KaijuAudio} audio @param {number} [scale=1] */
export function playCollapseSubSfx(audio, scale = 1.0) {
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
  sg.connect(audio.masterGain);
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
