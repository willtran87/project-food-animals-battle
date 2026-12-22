// @ts-check
/**
 * Adaptive 32-Step (4-Bar) Procedural Kaiju Score, Biome Skirmish Motifs & Continuous Ambience (`src/core/music.js`).
 * Pure WebAudio synthesis routed through `KaijuAudio`'s `musicGain` & `ambientGain` buses (zero external audio files,
 * zero extra AudioContexts, zero overhead when muted or suspended).
 */

const ERA_PATTERNS = {
  propaganda: {
    stepSec: 0.26,
    bass: [73.42, 0, 73.42, 82.41, 87.31, 0, 110.0, 82.41],
    lead: [293.66, 0, 329.63, 349.23, 440.0, 0, 349.23, 329.63],
    bars: [1.0, 1.0, 1.122, 0.891],
    wave: /** @type {OscillatorType} */ ('sawtooth'),
    cut: 940,
  },
  coldwar: {
    stepSec: 0.25,
    bass: [65.41, 65.41, 77.78, 65.41, 61.74, 0, 73.42, 65.41],
    lead: [261.63, 0, 311.13, 0, 293.66, 261.63, 0, 246.94],
    bars: [1.0, 0.944, 1.189, 0.891],
    wave: /** @type {OscillatorType} */ ('triangle'),
    cut: 700,
  },
  mutiny: {
    stepSec: 0.215,
    bass: [82.41, 82.41, 98.0, 82.41, 110.0, 98.0, 82.41, 73.42],
    lead: [329.63, 0, 392.0, 440.0, 493.88, 0, 440.0, 392.0],
    bars: [1.0, 1.0, 1.189, 1.335],
    wave: /** @type {OscillatorType} */ ('sawtooth'),
    cut: 1220,
  },
  terminal: {
    stepSec: 0.36,
    bass: [55.0, 0, 65.41, 0, 51.91, 0, 61.74, 55.0],
    lead: [220.0, 0, 261.63, 0, 329.63, 0, 293.66, 0],
    bars: [1.0, 1.0, 1.189, 1.0],
    wave: /** @type {OscillatorType} */ ('sine'),
    cut: 620,
  },
  dawn: {
    stepSec: 0.50,
    bass: [130.81, 0, 164.81, 0, 196.0, 0, 164.81, 0],
    lead: [523.25, 0, 659.25, 0, 587.33, 0, 783.99, 0],
    bars: [1.0, 1.122, 1.335, 1.0],
    wave: /** @type {OscillatorType} */ ('sine'),
    cut: 1280,
  },
  vault_interior: {
    stepSec: 0.34,
    bass: [55.0, 0, 58.27, 0, 51.91, 0, 49.0, 55.0],
    lead: [220.0, 0, 233.08, 0, 261.63, 0, 246.94, 0],
    bars: [1.0, 1.0, 1.059, 0.944],
    wave: /** @type {OscillatorType} */ ('triangle'),
    cut: 540,
  },
  skirmish: {
    stepSec: 0.23,
    bass: [73.42, 73.42, 0, 87.31, 98.0, 0, 87.31, 65.41],
    lead: [293.66, 0, 349.23, 392.0, 440.0, 392.0, 349.23, 293.66],
    bars: [1.0, 1.0, 1.189, 0.891],
    wave: /** @type {OscillatorType} */ ('sawtooth'),
    cut: 1060,
  },
  // Distinct Skirmish Biome Musical Identities!
  harbor_pier: {
    stepSec: 0.24,
    bass: [65.41, 0, 69.3, 65.41, 87.31, 0, 77.78, 69.3],
    lead: [261.63, 277.18, 0, 329.63, 349.23, 0, 329.63, 277.18],
    bars: [1.0, 1.0, 1.059, 0.891],
    wave: /** @type {OscillatorType} */ ('sawtooth'),
    cut: 840,
  },
  eden_domes: {
    stepSec: 0.24,
    bass: [87.31, 0, 110.0, 0, 130.81, 0, 123.47, 110.0],
    lead: [349.23, 440.0, 493.88, 523.25, 659.25, 523.25, 493.88, 440.0],
    bars: [1.0, 1.122, 1.26, 1.0],
    wave: /** @type {OscillatorType} */ ('triangle'),
    cut: 1320,
  },
  lantern_market: {
    stepSec: 0.225,
    bass: [73.42, 0, 82.41, 87.31, 110.0, 0, 116.54, 87.31],
    lead: [293.66, 329.63, 349.23, 0, 440.0, 466.16, 440.0, 349.23],
    bars: [1.0, 1.0, 1.189, 1.0],
    wave: /** @type {OscillatorType} */ ('triangle'),
    cut: 1180,
  },
  atoll_proving_ground: {
    stepSec: 0.24,
    bass: [73.42, 0, 73.42, 82.41, 98.0, 0, 110.0, 82.41],
    lead: [293.66, 349.23, 392.0, 0, 440.0, 392.0, 349.23, 329.63],
    bars: [1.0, 1.0, 1.122, 0.891],
    wave: /** @type {OscillatorType} */ ('sawtooth'),
    cut: 960,
  },
  coastal_agro_port: {
    stepSec: 0.235,
    bass: [65.41, 0, 77.78, 65.41, 98.0, 0, 87.31, 77.78],
    lead: [261.63, 0, 311.13, 349.23, 392.0, 0, 349.23, 311.13],
    bars: [1.0, 0.944, 1.122, 0.891],
    wave: /** @type {OscillatorType} */ ('sawtooth'),
    cut: 880,
  },
  subterranean_hatchery: {
    stepSec: 0.245,
    bass: [61.74, 0, 73.42, 61.74, 82.41, 0, 73.42, 58.27],
    lead: [246.94, 293.66, 0, 369.99, 329.63, 293.66, 0, 246.94],
    bars: [1.0, 1.059, 1.189, 0.944],
    wave: /** @type {OscillatorType} */ ('triangle'),
    cut: 780,
  },
  dmz_strait_bridge: {
    stepSec: 0.21,
    bass: [82.41, 82.41, 98.0, 0, 110.0, 98.0, 123.47, 82.41],
    lead: [329.63, 392.0, 440.0, 493.88, 523.25, 493.88, 440.0, 392.0],
    bars: [1.0, 1.0, 1.189, 1.26],
    wave: /** @type {OscillatorType} */ ('sawtooth'),
    cut: 1240,
  },
  capital_processing_citadel: {
    stepSec: 0.205,
    bass: [69.3, 69.3, 0, 82.41, 92.5, 0, 82.41, 61.74],
    lead: [277.18, 0, 329.63, 369.99, 415.3, 369.99, 329.63, 277.18],
    bars: [1.0, 1.0, 1.189, 1.335],
    wave: /** @type {OscillatorType} */ ('sawtooth'),
    cut: 1200,
  },
  wasteland_ark_railyard: {
    stepSec: 0.22,
    bass: [65.41, 0, 73.42, 65.41, 87.31, 0, 98.0, 73.42],
    lead: [261.63, 293.66, 349.23, 0, 392.0, 349.23, 293.66, 261.63],
    bars: [1.0, 0.944, 1.122, 1.0],
    wave: /** @type {OscillatorType} */ ('sawtooth'),
    cut: 980,
  },
  green_ark_blastgates: {
    stepSec: 0.26,
    bass: [55.0, 0, 65.41, 73.42, 82.41, 0, 73.42, 65.41],
    lead: [220.0, 0, 261.63, 329.63, 349.23, 329.63, 261.63, 220.0],
    bars: [1.0, 1.0, 1.189, 1.0],
    wave: /** @type {OscillatorType} */ ('triangle'),
    cut: 860,
  },
};

export class ProceduralScoreEngine {
  /** @param {import('./audio.js').KaijuAudio} audio */
  constructor(audio) {
    this.audio = audio;
    this.stepAcc = 0;
    this.stepIdx = 0;
    this.ambAcc = 0;
    this.sirenAcc = 0;
    this._ambNode = /** @type {AudioBufferSourceNode | null} */ (null);
    this._ambFilt = /** @type {BiquadFilterNode | null} */ (null);
    this._ambArena = '';
    this._lastPatKey = '';
    this._wasSilent = false;
  }

  /**
   * @param {number} dt
   * @param {{ arenaId: string, era: keyof typeof ERA_PATTERNS, intensity: number, calm: boolean, silent?: boolean, bossPhase2?: boolean, beamClash?: boolean, collarSevered?: boolean, bulkheadHold?: boolean, cutInActive?: boolean, lowHp?: boolean, comicClimax?: boolean }} state
   */
  update(dt, state) {
    const ctx = this.audio.ctx;
    if (this.audio.muted || !ctx || ctx.state !== 'running' || !this.audio.musicGain || !this.audio.ambientGain) {
      return;
    }

    // 1. Continuous filtered biome ambience noise bed
    this._syncBiomeBed(ctx, state.arenaId, state.calm || Boolean(state.silent));
    if (state.silent) {
      this._wasSilent = true;
      this.audio.musicGain.gain.setTargetAtTime(0.001, ctx.currentTime, 0.16);
      return;
    }

    // 2. Priority: Bulkhead Hold (`mutiny`) > live Arena Score (`!calm`) > Comic Era theme
    const patKey = state.bulkheadHold
      ? 'mutiny'
      : !state.calm && state.arenaId in ERA_PATTERNS
        ? /** @type {keyof typeof ERA_PATTERNS} */ (state.arenaId)
        : state.era;
    if (patKey !== this._lastPatKey || this._wasSilent) {
      this._lastPatKey = patKey;
      this._wasSilent = false;
      this.stepIdx = 0;
      this.stepAcc = 0;
    }
    const pat = ERA_PATTERNS[patKey] || ERA_PATTERNS.skirmish;
    const tempoMul = state.bossPhase2 || state.beamClash || state.bulkheadHold ? 0.88 : 1.0;
    const effStep = pat.stepSec * tempoMul;

    const aa = /** @type {any} */ (this.audio);
    if (aa._demoDuckT > 0) aa._demoDuckT = Math.max(0, aa._demoDuckT - dt);
    const duck = Math.min(state.cutInActive ? 0.68 : 1.0, (aa._demoDuckT || 0) > 0 ? 0.48 : 1.0);
    const targetMusicGain = (state.calm ? 0.13 : 0.18 + state.intensity * 0.09 + (state.bossPhase2 ? 0.03 : 0)) * duck;
    this.audio.musicGain.gain.setTargetAtTime(targetMusicGain, ctx.currentTime, 0.22);

    this.stepAcc += dt;
    if (this.stepAcc >= effStep) {
      this.stepAcc -= effStep;
      this._triggerStep(ctx, pat, this.stepIdx, state, effStep);
      this.stepIdx = (this.stepIdx + 1) % 32;
    }

    // 3. Periodic atmospheric stingers tailored to all 11 biomes (softened during non-silent comic spreads)!
    if (!state.silent) {
      this.sirenAcc += dt;
      if (this.sirenAcc >= (state.calm ? 14.0 : 19.0)) {
        this.sirenAcc = 0;
        const a = state.arenaId;
        if (a === 'downtown_bayfront' || a === 'wasteland_ark_railyard') this._playDistantSiren(ctx);
        else if (a === 'harbor_pier' || a === 'coastal_agro_port') this._playFoghorn(ctx);
        else if (a === 'dmz_strait_bridge') this._playThunderRoll(ctx);
        else if (a === 'green_ark_blastgates') this._playArcticGust(ctx);
        else if (a === 'subterranean_hatchery' || a === 'atoll_proving_ground') this._playBioSonar(ctx);
        else if (a === 'foundry_meltdown' || a === 'capital_processing_citadel') this._playFoundryClang(ctx);
        else if (a === 'vault_interior') this._playBunkerHum(ctx);
        else this._playTempleChime(ctx, a === 'lantern_market' ? 587.33 : 659.25);
      }
    }
  }

  /** @param {AudioContext} ctx @param {string} arenaId @param {boolean} calm */
  _syncBiomeBed(ctx, arenaId, calm) {
    if (!this.audio._noiseBuf || !this.audio.ambientGain) return;
    if (!this._ambNode) {
      const src = ctx.createBufferSource();
      src.buffer = this.audio._noiseBuf;
      src.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 260;
      filt.Q.value = 1.4;
      src.connect(filt);
      filt.connect(this.audio.ambientGain);
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      lg.gain.value = 65;
      lfo.connect(lg);
      lg.connect(filt.frequency);
      lfo.start();
      src.start();
      this._ambNode = src;
      this._ambFilt = filt;
    }
    if (this._ambFilt && this._ambArena !== arenaId) {
      this._ambArena = arenaId;
      const cfg =
        arenaId === 'green_ark_blastgates'
          ? { hz: 540, q: 2.6 }
          : arenaId === 'vault_interior'
            ? { hz: 120, q: 2.8 }
            : arenaId === 'eden_domes' || arenaId === 'posthuman_dawn'
            ? { hz: 680, q: 0.85 }
            : arenaId === 'dmz_strait_bridge' || arenaId === 'coastal_agro_port' || arenaId === 'harbor_pier'
              ? { hz: 360, q: 1.1 }
              : arenaId === 'subterranean_hatchery' || arenaId === 'capital_processing_citadel'
                ? { hz: 145, q: 2.2 }
                : { hz: 240, q: 1.5 };
      this._ambFilt.frequency.setTargetAtTime(cfg.hz, ctx.currentTime, 0.35);
      this._ambFilt.Q.setTargetAtTime(cfg.q, ctx.currentTime, 0.35);
    }
    this.audio.ambientGain.gain.setTargetAtTime(calm ? 0.028 : 0.062, ctx.currentTime, 0.3);
  }

  /**
   * @param {AudioContext} ctx
   * @param {typeof ERA_PATTERNS.skirmish} pat
   * @param {number} step32
   * @param {{ arenaId: string, era: keyof typeof ERA_PATTERNS, intensity: number, calm: boolean, bossPhase2?: boolean, beamClash?: boolean, collarSevered?: boolean, bulkheadHold?: boolean, cutInActive?: boolean, lowHp?: boolean, comicClimax?: boolean }} st
   * @param {number} [stepSec]
   */
  _triggerStep(ctx, pat, step32, st, stepSec = pat.stepSec) {
    const out = this.audio.musicGain;
    if (!out) return;
    const t = ctx.currentTime;
    const idx = step32 & 7;
    const bar = (step32 >> 3) & 3;
    const barMul = pat.bars[bar] || 1.0;
    const brightLift = st.collarSevered || st.bulkheadHold ? 1.122 : 1.0;
    const bassHz = pat.bass[idx] * barMul;
    const baseLead = pat.lead[idx] * barMul;
    const leadHz = baseLead * (bar === 3 && idx >= 4 && (st.era === 'skirmish' || st.era === 'propaganda') ? 1.122 : 1.0);

    // Sustained warm harmonic pad at the top of each 8-step bar (gives rich 4-bar arc!)
    if (idx === 0 && bassHz > 0) {
      const pad = ctx.createOscillator();
      const pf = ctx.createBiquadFilter();
      const pg = ctx.createGain();
      pad.type = 'triangle';
      pad.frequency.setValueAtTime(bassHz * 2.0 * (st.bulkheadHold ? 1.5 : 1.0), t);
      pf.type = 'lowpass';
      pf.frequency.value = pat.cut * 0.85 * brightLift;
      const dur = stepSec * 7.6;
      pg.gain.setValueAtTime(0.001, t);
      pg.gain.exponentialRampToValueAtTime(st.calm ? 0.07 : 0.10, t + 0.25);
      pg.gain.exponentialRampToValueAtTime(0.001, t + dur);
      pad.connect(pf);
      pf.connect(pg);
      pg.connect(out);
      pad.start(t);
      pad.stop(t + dur + 0.05);
    }

    // Heroic filtered open-fifth brass counter-harmony after collar severance, Bulkhead Hold & comic climaxes
    if ((idx === 0 || idx === 4) && bassHz > 0 && (st.collarSevered || st.bulkheadHold || st.comicClimax) && (!st.calm || st.comicClimax)) {
      const fifth = ctx.createOscillator();
      const ff = ctx.createBiquadFilter();
      const fg = ctx.createGain();
      fifth.type = 'sawtooth';
      fifth.frequency.setValueAtTime(bassHz * 3.0, t);
      ff.type = 'lowpass';
      ff.frequency.setValueAtTime(1450, t);
      ff.frequency.exponentialRampToValueAtTime(580, t + stepSec * 1.85);
      fg.gain.setValueAtTime(0.001, t);
      fg.gain.exponentialRampToValueAtTime(0.068, t + 0.03);
      fg.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 1.85);
      fifth.connect(ff);
      ff.connect(fg);
      fg.connect(out);
      fifth.start(t);
      fifth.stop(t + stepSec * 1.9);
    }

    // Subtle 4-note "Herd / Pip" Leitmotif on Bar 4: tonic-anchored minor bell -> liberated major rise (octave lift)
    if (bar === 3 && idx % 2 === 0 && st.era !== 'skirmish') {
      const rootHz = (pat.lead[0] || 261.63) * barMul;
      const freeMotif = Boolean(st.collarSevered || st.bulkheadHold || st.era === 'dawn');
      const ratios = st.era === 'dawn' ? [1.0, 1.25, 1.5, 2.0] : freeMotif ? [1.0, 1.5, 1.782, 2.0] : [1.0, 1.189, 1.335, 1.498];
      let hz = rootHz * ratios[(idx >> 1) & 3] * (st.calm ? 1.0 : 2.0);
      if (!st.calm && hz > 1050) hz *= 0.5;
      const lo = ctx.createOscillator();
      const lg = ctx.createGain();
      lo.type = freeMotif ? 'triangle' : 'sine';
      lo.frequency.setValueAtTime(hz, t);
      lg.gain.setValueAtTime(0.001, t);
      lg.gain.exponentialRampToValueAtTime(st.calm ? 0.042 : 0.036, t + 0.02);
      lg.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 1.35);
      lo.connect(lg);
      lg.connect(out);
      lo.start(t);
      lo.stop(t + stepSec * 1.4);
    }

    // Soft wind-chime harmonics over the sunlit Post-Human Dawn epilogue
    if (st.calm && st.era === 'dawn' && idx % 3 === 0 && leadHz > 0) {
      const ch = ctx.createOscillator();
      const cg = ctx.createGain();
      ch.type = 'sine';
      ch.frequency.setValueAtTime(leadHz * 2.0, t);
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.exponentialRampToValueAtTime(0.045, t + 0.02);
      cg.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 2.2);
      ch.connect(cg);
      cg.connect(out);
      ch.start(t);
      ch.stop(t + stepSec * 2.25);
    }

    if (bassHz > 0) {
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = pat.wave;
      osc.frequency.setValueAtTime(bassHz, t);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(pat.cut * (0.65 + st.intensity * 0.55) * brightLift, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(st.calm ? 0.14 : 0.23, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 0.92);
      osc.connect(filt);
      filt.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + stepSec);
    }

    if (leadHz > 0 && (st.intensity > 0.3 || pat.stepSec >= 0.35 || idx % 2 === 0)) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = pat.stepSec >= 0.35 ? 'sine' : st.bossPhase2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(st.beamClash ? leadHz * 1.5 : leadHz, t);
      const amp = st.calm ? 0.075 : 0.095 + st.intensity * 0.085;
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(amp, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 0.94);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + stepSec + 0.02);
    }

    if (!st.calm && (st.bossPhase2 || st.beamClash) && leadHz > 0 && idx % 2 === 1) {
      const tp = ctx.createOscillator();
      const tf = ctx.createBiquadFilter();
      const tg = ctx.createGain();
      tp.type = st.arenaId === 'green_ark_blastgates' ? 'sawtooth' : 'triangle';
      tp.frequency.setValueAtTime(leadHz * (st.arenaId === 'green_ark_blastgates' ? 1.5 : 1.498), t);
      tf.type = 'lowpass';
      tf.frequency.setValueAtTime(1650, t);
      tg.gain.setValueAtTime(0.001, t);
      tg.gain.exponentialRampToValueAtTime(st.bossPhase2 ? 0.055 : 0.042, t + 0.015);
      tg.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 0.85);
      tp.connect(tf);
      tf.connect(tg);
      tg.connect(out);
      tp.start(t);
      tp.stop(t + stepSec * 0.9);
    }

    // Driving Toho taiko kick + 3-act percussion differentiation (Act I march rim, Act II mutiny drive, Act III solemn sub)
    const doubleTime = Boolean(st.bossPhase2 || st.beamClash || st.bulkheadHold || st.era === 'mutiny');
    const isAct1 = st.era === 'propaganda' || st.era === 'coldwar';
    const isAct3 = (st.era === 'terminal' || st.era === 'vault_interior') && !st.bulkheadHold && !st.bossPhase2 && !st.beamClash;
    if (!st.calm && pat.stepSec < 0.38 && (idx === 0 || idx === 4 || (!isAct3 && doubleTime) || (st.intensity > 0.5 && idx % 2 === 1 && !isAct3))) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      const isDownbeat = idx === 0 || idx === 4;
      kick.frequency.setValueAtTime((isDownbeat ? 112 : 168) * (isAct3 ? 0.78 : 1.0), t);
      kick.frequency.exponentialRampToValueAtTime((isDownbeat ? 36 : 62) * (isAct3 ? 0.78 : 1.0), t + 0.12);
      kg.gain.setValueAtTime(isDownbeat ? 0.24 : (doubleTime ? 0.13 : 0.10 * st.intensity), t);
      kg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      kick.connect(kg);
      kg.connect(out);
      kick.start(t);
      kick.stop(t + 0.15);
    }
    if (!st.calm && isAct1 && (idx === 2 || idx === 6)) {
      const rim = ctx.createOscillator();
      const rg = ctx.createGain();
      rim.type = 'triangle';
      rim.frequency.setValueAtTime(920, t);
      rim.frequency.exponentialRampToValueAtTime(340, t + 0.035);
      rg.gain.setValueAtTime(0.055, t);
      rg.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      rim.connect(rg);
      rg.connect(out);
      rim.start(t);
      rim.stop(t + 0.05);
    }
    // Critical-HP pulse heartbeat
    if (!st.calm && st.lowHp && (idx === 0 || idx === 2)) {
      const hb = ctx.createOscillator();
      const hg = ctx.createGain();
      hb.type = 'sine';
      hb.frequency.setValueAtTime(48, t);
      hg.gain.setValueAtTime(0.085, t);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      hb.connect(hg);
      hg.connect(out);
      hb.start(t);
      hb.stop(t + 0.12);
    }
  }

  /** @param {AudioContext} ctx */
  _playDistantSiren(ctx) {
    if (!this.audio.ambientGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.linearRampToValueAtTime(640, t + 1.1);
    osc.frequency.linearRampToValueAtTime(380, t + 2.4);
    filt.type = 'bandpass';
    filt.frequency.value = 540;
    filt.Q.value = 2.4;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.5);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.audio.ambientGain);
    osc.start(t);
    osc.stop(t + 2.6);
  }

  /** @param {AudioContext} ctx @param {boolean} [toMaster=false] */
  _playFoghorn(ctx, toMaster = false) {
    const dest = toMaster ? this.audio.masterGain : this.audio.ambientGain;
    if (!dest) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(88, t);
    osc.frequency.exponentialRampToValueAtTime(82, t + 1.9);
    filt.type = 'lowpass';
    filt.frequency.value = 260;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(toMaster ? 0.15 : 0.22, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.0);
    osc.connect(filt);
    filt.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 2.1);
  }

  playThunderRoll() {
    if (this.audio.muted) return;
    const ctx = this.audio._ensure();
    if (ctx) this._playThunderRoll(ctx, true);
  }

  playFoghorn() {
    if (this.audio.muted) return;
    const ctx = this.audio._ensure();
    if (ctx) this._playFoghorn(ctx, true);
  }

  /** @param {AudioContext} ctx @param {boolean} [toMaster=false] */
  _playThunderRoll(ctx, toMaster = false) {
    const dest = toMaster ? this.audio.masterGain : this.audio.ambientGain;
    if (!dest || !this.audio._noiseBuf) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.audio._noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(160, t);
    f.frequency.exponentialRampToValueAtTime(52, t + 2.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(toMaster ? 0.18 : 0.32, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    n.connect(f);
    f.connect(g);
    g.connect(dest);
    n.start(t);
    n.stop(t + 2.3);
  }

  /** @param {AudioContext} ctx */
  _playArcticGust(ctx) {
    if (!this.audio.ambientGain || !this.audio._noiseBuf) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.audio._noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(340, t);
    f.frequency.linearRampToValueAtTime(760, t + 0.9);
    f.frequency.linearRampToValueAtTime(300, t + 2.0);
    f.Q.value = 4.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.1);
    n.connect(f);
    f.connect(g);
    g.connect(this.audio.ambientGain);
    n.start(t);
    n.stop(t + 2.2);
  }

  /** @param {AudioContext} ctx */
  _playBioSonar(ctx) {
    if (!this.audio.ambientGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(580, t);
    osc.frequency.exponentialRampToValueAtTime(310, t + 0.55);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    osc.connect(g);
    g.connect(this.audio.ambientGain);
    osc.start(t);
    osc.stop(t + 0.65);
  }

  /** @param {AudioContext} ctx */
  _playFoundryClang(ctx) {
    if (!this.audio.ambientGain) return;
    const t = ctx.currentTime;
    [290, 446].forEach((hz) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(/** @type {AudioNode} */ (this.audio.ambientGain));
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  /** @param {AudioContext} ctx @param {number} baseHz */
  _playTempleChime(ctx, baseHz) {
    if (!this.audio.ambientGain) return;
    const t = ctx.currentTime;
    [baseHz, baseHz * 1.25].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t + i * 0.22);
      g.gain.setValueAtTime(0.001, t + i * 0.22);
      g.gain.exponentialRampToValueAtTime(0.11, t + i * 0.22 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.22 + 1.15);
      osc.connect(g);
      g.connect(/** @type {AudioNode} */ (this.audio.ambientGain));
      osc.start(t + i * 0.22);
      osc.stop(t + i * 0.22 + 1.2);
    });
  }

  /** Low cold-war vault / mainframe hum for sealed underground rooms. @param {AudioContext} ctx */
  _playBunkerHum(ctx) {
    if (!this.audio.ambientGain) return;
    const t = ctx.currentTime;
    for (const hz of [55, 82.41]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      osc.connect(g);
      g.connect(/** @type {AudioNode} */ (this.audio.ambientGain));
      osc.start(t);
      osc.stop(t + 1.65);
    }
  }
}
