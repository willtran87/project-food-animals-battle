// @ts-check
/**
 * Procedural WebAudio Kaiju Soundscape (`src/core/audio.js`).
 * Zero external audio files: synthesizes sub-bass footstep tremors, distinct Godzilla/Kong formant roars,
 * crust/crystal shatters, Perfect-Brace shockwaves, breath beam roar, collapsing skyscrapers, and distant
 * human evacuation sirens.
 */

import { ProceduralScoreEngine } from './music.js';
import { TUNE, onTuneChange } from './tune.js';
import {
  playPipVocalSfx,
  playCollarShatterSfx,
  playTabsVoiceSfx,
  playComicSfxStingerSfx,
  playHerdRallyHornSfx,
  playFlatlineSfx,
  playCrtKeySfx,
  playRailHornSfx,
  playVanceChimeSfx,
  playSatoCommsSfx,
  playDistressSirenSnapSfx,
  playDawnSwellSfx,
  playGradeStampSfx,
  playCollapseSubSfx,
  playFireworkLaunchSfx,
  playCampaignVictoryStingSfx,
  playTapePlaybackSfx,
  playSpatialFootstepSfx,
  playBeamMaterialSizzleSfx,
  playRuinAmbientTickSfx,
} from './narrative-audio.js';
import {
  computeSpatialMix,
  makeSpatialBus,
  playCulinaryReactionSfx,
  playDebrisClatterSfx,
  playDemolitionChainSfx,
  playMaterialDestructionSfx,
  playObjectiveDemolishedSfx,
  playSlabSlamSfx,
  playStreetPropCrunchSfx,
  playStructuralGroanSfx,
  playWaterSplashSfx,
} from './destruction-audio.js';

/** Hearing is not linear: squaring makes half way on the slider sound about half as loud. @param {number} v */
export const volumeToGain = (v) => v * v;

export class KaijuAudio {
  constructor() {
    /** @type {AudioContext | null} */
    this.ctx = null;
    this.muted = false;
    this.compressor = /** @type {DynamicsCompressorNode | null} */ (null);
    this.masterGain = /** @type {GainNode | null} */ (null);
    this.musicGain = /** @type {GainNode | null} */ (null);
    this.ambientGain = /** @type {GainNode | null} */ (null);
    this.volumeGain = /** @type {GainNode | null} */ (null);
    this._volume = TUNE.volume;
    this._noiseBuf = /** @type {AudioBuffer | null} */ (null);
    this._listener = { x: 0, z: 0, rx: 1, rz: 0 };
    this.score = new ProceduralScoreEngine(this);
    onTuneChange(() => this._applyVolume());
  }

  /** Follow the volume slider. Raising it while muted turns the sound back on. */
  _applyVolume() {
    if (TUNE.volume === this._volume) return;
    if (this.muted && TUNE.volume > this._volume) this.toggleMute();
    this._volume = TUNE.volume;
    if (this.ctx) this.volumeGain?.gain.setTargetAtTime(volumeToGain(this._volume), this.ctx.currentTime, 0.02);
  }

  /** @param {number} x @param {number} z @param {number} rx @param {number} rz */
  setListener(x, z, rx, rz) {
    this._listener.x = x;
    this._listener.z = z;
    this._listener.rx = rx;
    this._listener.rz = rz;
  }

  /** Toggle master audio mute and return the new `muted` state. */
  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      if (this.ctx) {
        const t = this.ctx.currentTime;
        if (this.masterGain) this.masterGain.gain.setValueAtTime(0, t);
        if (this.musicGain) this.musicGain.gain.setValueAtTime(0, t);
        if (this.ambientGain) this.ambientGain.gain.setValueAtTime(0, t);
      }
    } else {
      const ctx = this._ensure();
      if (ctx && this.masterGain) {
        this.masterGain.gain.setValueAtTime(0.42, ctx.currentTime);
      }
    }
    return this.muted;
  }

  _ensure() {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.ratio.value = 4;
      this.volumeGain = this.ctx.createGain();
      this.volumeGain.gain.value = volumeToGain(this._volume);
      this.compressor.connect(this.volumeGain);
      this.volumeGain.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.42;
      this.masterGain.connect(this.compressor);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.18;
      this.musicGain.connect(this.compressor);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.05;
      this.ambientGain.connect(this.compressor);

      // Pre-build 2-second white/brown noise buffer for impacts, collapses & breath torrents
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this._noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** @param {number} dt @param {Parameters<ProceduralScoreEngine['update']>[1]} state */
  updateScore(dt, state) {
    this.score.update(dt, state);
  }

  /** Sub-bass kaiju footstep thud + asphalt seismic tremor. @param {number} [weight=0.8] @param {number|null} [wx=null] @param {number|null} [wz=null] */
  playFootstep(weight = 0.8, wx = null, wz = null) { playSpatialFootstepSfx(this, weight, wx, wz); }

  /**
   * Distinct biological kaiju roar!
   * @param {KB.TitanId} titanId
   * @param {number} [intensity=1.0]
   */
  playRoar(titanId, intensity = 1.0) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const dur = 1.15 * Math.min(1.3, intensity);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (titanId === 'sandwich_tortoise') {
      // Classic Toho brassy reptile bellow: high resonant screech plunging into sub-growl
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(290, t);
      osc1.frequency.exponentialRampToValueAtTime(145, t + dur * 0.45);
      osc1.frequency.exponentialRampToValueAtTime(62, t + dur);

      osc2.frequency.setValueAtTime(148, t);
      osc2.frequency.exponentialRampToValueAtTime(48, t + dur);

      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(520, t);
      filt.frequency.exponentialRampToValueAtTime(190, t + dur);
      filt.Q.value = 3.2;
    } else if (titanId === 'boba_basilisk') {
      // Three-Headed Hydra chorded Ghidorah bell-shriek plunging into resonant dragon bellow
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(420, t);
      osc1.frequency.exponentialRampToValueAtTime(250, t + dur * 0.35);
      osc1.frequency.exponentialRampToValueAtTime(92, t + dur);

      osc2.frequency.setValueAtTime(315, t);
      osc2.frequency.exponentialRampToValueAtTime(185, t + dur * 0.45);
      osc2.frequency.exponentialRampToValueAtTime(64, t + dur);

      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(760, t);
      filt.frequency.exponentialRampToValueAtTime(240, t + dur);
      filt.Q.value = 3.8;
    } else if (titanId === 'melon_mint_mantis') {
      // Gigan-style serrated insectoid scythe buzz-shriek & resonant chitinous mandible stridulation!
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc1.frequency.setValueAtTime(620, t);
      osc1.frequency.exponentialRampToValueAtTime(340, t + dur * 0.28);
      osc1.frequency.exponentialRampToValueAtTime(118, t + dur);

      osc2.frequency.setValueAtTime(465, t);
      osc2.frequency.exponentialRampToValueAtTime(220, t + dur * 0.4);
      osc2.frequency.exponentialRampToValueAtTime(84, t + dur);

      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1080, t);
      filt.frequency.exponentialRampToValueAtTime(320, t + dur);
      filt.Q.value = 4.6;
    } else {
      // Silverback Yeti guttural sub-zero roar
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc1.frequency.setValueAtTime(135, t);
      osc1.frequency.linearRampToValueAtTime(185, t + 0.22);
      osc1.frequency.exponentialRampToValueAtTime(54, t + dur);

      osc2.frequency.setValueAtTime(68, t);
      osc2.frequency.exponentialRampToValueAtTime(36, t + dur);

      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(640, t);
      filt.frequency.exponentialRampToValueAtTime(210, t + dur);
      filt.Q.value = 2.4;
    }

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.36 * intensity, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc1.connect(filt);
    osc2.connect(filt);
    filt.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
  }

  /**
   * Heavy physical strike / part-break / climax impact.
   * @param {number} power
   * @param {string} [outcome='hit']
   */
  playImpact(power = 1.0, outcome = 'hit') {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain || !this._noiseBuf) return;
    const t = ctx.currentTime;

    // Low seismic punch + 60,000-ton sub-bass tectonic drop
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    const startHz = outcome === 'armored' || outcome === 'braced' ? 155 : 102;
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(22, t + 0.42);
    oGain.gain.setValueAtTime(0.56 * power, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.46);

    if (power >= 0.85) {
      const sub = ctx.createOscillator();
      const sGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(52, t);
      sub.frequency.exponentialRampToValueAtTime(18, t + 0.52);
      sGain.gain.setValueAtTime(0.42 * power, t);
      sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      sub.connect(sGain);
      sGain.connect(this.masterGain);
      sub.start(t);
      sub.stop(t + 0.56);
    }

    // Crunch / shatter noise layer
    const noise = ctx.createBufferSource();
    noise.buffer = this._noiseBuf;
    const nFilt = ctx.createBiquadFilter();
    const brk = outcome === 'part_break' || outcome === 'guard_crush';
    nFilt.type = brk || outcome === 'power_climax' ? 'bandpass' : 'lowpass';
    nFilt.frequency.setValueAtTime(brk ? 1400 : 620, t);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.38 * power, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + (brk ? 0.55 : 0.25));

    noise.connect(nFilt);
    nFilt.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.58);
  }

  playPerfectBrace() {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    for (const hz of [220, 330, 510]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.72, t + 0.45);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.48);
    }
  }

  /** Multi-stage concrete & glass skyscraper collapse rumble. @param {number} [scale=1.0] @param {number|null} [wx=null] @param {number|null} [wz=null] */
  playCollapse(scale = 1.0, wx = null, wz = null) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain || !this._noiseBuf) return;
    const t = ctx.currentTime;
    const sp = computeSpatialMix(this, wx, wz);
    const { input: out } = makeSpatialBus(ctx, this.masterGain, sp);
    const noise = ctx.createBufferSource();
    noise.buffer = this._noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(720, t);
    filt.frequency.exponentialRampToValueAtTime(85, t + 1.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.30 * scale, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.48);
    noise.connect(filt);
    filt.connect(g);
    g.connect(out);
    noise.start(t);
    noise.stop(t + 1.5);
    playCollapseSubSfx(this, scale, out);
  }

  /** @param {number} [intensity=0.85] @param {boolean | string} [kindOrGlass=true] @param {number | null} [wx=null] @param {number | null} [wz=null] */
  playBuildingCrunch(intensity = 0.85, kindOrGlass = true, wx = null, wz = null) {
    const kind = typeof kindOrGlass === 'string' ? kindOrGlass : kindOrGlass ? 'glass' : 'concrete';
    playMaterialDestructionSfx(this, kind, intensity, wx, wz);
  }

  /**
   * Deep sub-bass 60,000-ton grapple wrench, re-grip slam & flesh-on-shell grinding crunch!
   * @param {number} [intensity=1.0]
   */
  playGrappleWrench(intensity = 1.0) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain || !this._noiseBuf) return;
    const t = ctx.currentTime;
    const amp = Math.min(1.35, Math.max(0.3, intensity));

    // 1. Sub-bass tectonic / muscular chest-grind thud (62 Hz -> 27 Hz)
    const osc = ctx.createOscillator();
    const oFilt = ctx.createBiquadFilter();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(64, t);
    osc.frequency.exponentialRampToValueAtTime(27, t + 0.24);
    oFilt.type = 'lowpass';
    oFilt.frequency.setValueAtTime(175, t);
    oFilt.Q.value = 2.6;
    oGain.gain.setValueAtTime(0.36 * amp, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(oFilt);
    oFilt.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.28);

    // 2. Toasted-crust / permafrost-crystal surface friction crunch
    const noise = ctx.createBufferSource();
    noise.buffer = this._noiseBuf;
    const nFilt = ctx.createBiquadFilter();
    nFilt.type = 'bandpass';
    nFilt.frequency.setValueAtTime(480, t);
    nFilt.frequency.exponentialRampToValueAtTime(220, t + 0.18);
    nFilt.Q.value = 1.8;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24 * amp, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    noise.connect(nFilt);
    nFilt.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.22);
  }

  /**
   * Pre-strike Apex Tension audio cue (`~180ms` before blow release): sub-bass coil creak + parry-timing glint!
   * @param {KB.TitanId} titanId
   * @param {boolean} [isGrab=false]
   */
  playWindupAlert(titanId, isGrab = false) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;

    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(titanId === 'sandwich_tortoise' ? 74 : 62, t);
    sub.frequency.exponentialRampToValueAtTime(138, t + 0.17);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 340;
    sGain.gain.setValueAtTime(0.01, t);
    sGain.gain.linearRampToValueAtTime(0.22, t + 0.11);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    sub.connect(filt);
    filt.connect(sGain);
    sGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.2);

    const glint = ctx.createOscillator();
    const gGain = ctx.createGain();
    glint.type = 'triangle';
    const hz = isGrab ? 310 : 460;
    glint.frequency.setValueAtTime(hz, t + 0.03);
    glint.frequency.exponentialRampToValueAtTime(hz * (isGrab ? 0.78 : 1.35), t + 0.17);
    gGain.gain.setValueAtTime(0.001, t + 0.03);
    gGain.gain.linearRampToValueAtTime(0.14, t + 0.07);
    gGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    glint.connect(gGain);
    gGain.connect(this.masterGain);
    glint.start(t + 0.03);
    glint.stop(t + 0.19);
  }

  /**
   * Agonized multi-octave Kaiju Death-Cry + Core Overload Rupture (`playDefeatRoar`)!
   * @param {KB.TitanId} titanId
   */
  playDefeatRoar(titanId) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const dur = 1.95;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    const baseHz =
      titanId === 'melon_mint_mantis'
        ? 580
        : titanId === 'boba_basilisk'
          ? 440
          : titanId === 'sandwich_tortoise'
            ? 320
            : 210;

    osc1.type = 'sawtooth';
    osc2.type = titanId === 'yogurt_yeti' || titanId === 'melon_mint_mantis' ? 'square' : 'triangle';

    // Pitch-warbling agonized skyward shriek (0..0.55s) plunging two octaves into a dying sub-bass groan (0.55..1.95s)!
    osc1.frequency.setValueAtTime(baseHz * 0.85, t);
    osc1.frequency.linearRampToValueAtTime(baseHz * 1.28, t + 0.34);
    osc1.frequency.exponentialRampToValueAtTime(baseHz * 0.42, t + 1.05);
    osc1.frequency.exponentialRampToValueAtTime(28, t + dur);

    osc2.frequency.setValueAtTime(baseHz * 0.52, t);
    osc2.frequency.linearRampToValueAtTime(baseHz * 0.76, t + 0.38);
    osc2.frequency.exponentialRampToValueAtTime(21, t + dur);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(13.5, t);
    lfo.frequency.linearRampToValueAtTime(4.5, t + dur);
    lfoGain.gain.setValueAtTime(baseHz * 0.085, t);
    lfoGain.gain.exponentialRampToValueAtTime(2.0, t + dur);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(baseHz * 1.9, t);
    filt.frequency.exponentialRampToValueAtTime(115, t + dur);
    filt.Q.value = 3.4;

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.5, t + 0.09);
    gain.gain.setValueAtTime(0.46, t + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc1.connect(filt);
    osc2.connect(filt);
    filt.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(t);
    osc2.start(t);
    lfo.start(t);
    osc1.stop(t + dur + 0.03);
    osc2.stop(t + dur + 0.03);
    lfo.stop(t + dur + 0.03);
  }

  /**
   * Rising dorsal-spine capacitor turbine hum during Breath Beam charge-up (`tell` -> `commit`).
   * @param {KB.TitanId} titanId
   */
  playBeamCharge(titanId) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const dur = 0.88;

    const sub = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    const baseHz =
      titanId === 'sandwich_tortoise' ? 54 : titanId === 'boba_basilisk' ? 68 : titanId === 'melon_mint_mantis' ? 82 : 60;
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(baseHz, t);
    sub.frequency.exponentialRampToValueAtTime(baseHz * 4.2, t + dur);

    harm.type = 'triangle';
    harm.frequency.setValueAtTime(baseHz * 1.5, t);
    harm.frequency.exponentialRampToValueAtTime(baseHz * 6.8, t + dur);

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(220, t);
    filt.frequency.exponentialRampToValueAtTime(1450, t + dur);
    filt.Q.value = 4.2;

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.exponentialRampToValueAtTime(0.28, t + dur * 0.85);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.05);

    sub.connect(filt);
    harm.connect(filt);
    filt.connect(gain);
    gain.connect(this.masterGain);
    sub.start(t);
    harm.start(t);
    sub.stop(t + dur + 0.06);
    harm.stop(t + dur + 0.06);
  }

  /**
   * Cataclysmic Kaiju Atomic-Breath Ignition Detonation:
   *  1) Sub-bass chest-cannon air-displacement boom (98 Hz -> 20 Hz)
   *  2) Supersonic plasma whip-crack
   *  3) Elemental harmonic jet scream
   * @param {KB.TitanId} titanId
   */
  playBeamIgnition(titanId) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain || !this._noiseBuf) return;
    const t = ctx.currentTime;

    const boom = ctx.createOscillator();
    const bGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(98, t);
    boom.frequency.exponentialRampToValueAtTime(20, t + 0.58);
    bGain.gain.setValueAtTime(0.64, t);
    bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    boom.connect(bGain);
    bGain.connect(this.masterGain);
    boom.start(t);
    boom.stop(t + 0.64);

    const crack = ctx.createBufferSource();
    crack.buffer = this._noiseBuf;
    const cFilt = ctx.createBiquadFilter();
    cFilt.type = 'bandpass';
    cFilt.frequency.setValueAtTime(1750, t);
    cFilt.frequency.exponentialRampToValueAtTime(280, t + 0.52);
    cFilt.Q.value = 1.6;
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.46, t);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    crack.connect(cFilt);
    cFilt.connect(cGain);
    cGain.connect(this.masterGain);
    crack.start(t);
    crack.stop(t + 0.56);

    const jet1 = ctx.createOscillator();
    const jet2 = ctx.createOscillator();
    const jFilt = ctx.createBiquadFilter();
    const jGain = ctx.createGain();
    const f0 =
      titanId === 'sandwich_tortoise' ? 145 : titanId === 'boba_basilisk' ? 260 : titanId === 'melon_mint_mantis' ? 340 : 195;
    jet1.type = 'sawtooth';
    jet2.type = 'square';
    jet1.frequency.setValueAtTime(f0 * 1.45, t);
    jet1.frequency.exponentialRampToValueAtTime(f0 * 0.72, t + 0.52);
    jet2.frequency.setValueAtTime(f0 * 2.18, t);
    jet2.frequency.exponentialRampToValueAtTime(f0 * 1.08, t + 0.52);
    jFilt.type = 'bandpass';
    jFilt.frequency.setValueAtTime(980, t);
    jFilt.frequency.exponentialRampToValueAtTime(420, t + 0.52);
    jFilt.Q.value = 3.2;
    jGain.gain.setValueAtTime(0.28, t);
    jGain.gain.exponentialRampToValueAtTime(0.001, t + 0.54);
    jet1.connect(jFilt);
    jet2.connect(jFilt);
    jFilt.connect(jGain);
    jGain.connect(this.masterGain);
    jet1.start(t);
    jet2.start(t);
    jet1.stop(t + 0.56);
    jet2.stop(t + 0.56);
  }

  /**
   * Sustained pressurized torrent rumble & scorching plasma crackle pulsed every ~0.13s during an active beam!
   * @param {KB.TitanId} titanId
   * @param {boolean} [hitting=false]
   */
  playBeamPulse(titanId, hitting = false) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain || !this._noiseBuf) return;
    const t = ctx.currentTime;
    const amp = hitting ? 1.25 : 0.9;

    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sawtooth';
    const hz = titanId === 'sandwich_tortoise' ? 44 : titanId === 'boba_basilisk' ? 56 : 50;
    sub.frequency.setValueAtTime(hz * (hitting ? 1.15 : 1.0), t);
    sub.frequency.exponentialRampToValueAtTime(32, t + 0.19);
    const sFilt = ctx.createBiquadFilter();
    sFilt.type = 'lowpass';
    sFilt.frequency.value = hitting ? 260 : 190;
    sGain.gain.setValueAtTime(0.24 * amp, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    sub.connect(sFilt);
    sFilt.connect(sGain);
    sGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.21);

    const hiss = ctx.createBufferSource();
    hiss.buffer = this._noiseBuf;
    const hFilt = ctx.createBiquadFilter();
    hFilt.type = 'bandpass';
    hFilt.frequency.setValueAtTime(hitting ? 1350 : 780, t);
    hFilt.Q.value = hitting ? 1.5 : 2.1;
    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.20 * amp, t);
    hGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    hiss.connect(hFilt);
    hFilt.connect(hGain);
    hGain.connect(this.masterGain);
    hiss.start(t);
    hiss.stop(t + 0.19);
  }

  /** Triumphant brass-synth fifth + octave Victory Fanfare when the player stands victorious. */
  playVictoryFanfare() {
    const ctx = this._ensure();
    const master = this.masterGain;
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const notes = [261.63, 329.63, 392.0, 523.25];
    notes.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const st = t + idx * 0.11;
      const dur = idx === notes.length - 1 ? 0.72 : 0.22;
      osc.type = 'sawtooth';
      harm.type = 'triangle';
      osc.frequency.setValueAtTime(hz, st);
      harm.frequency.setValueAtTime(hz * 2, st);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(1650, st);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.exponentialRampToValueAtTime(idx === notes.length - 1 ? 0.22 : 0.16, st + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, st + dur);
      osc.connect(filt);
      harm.connect(filt);
      filt.connect(gain);
      gain.connect(master);
      osc.start(st);
      harm.start(st);
      osc.stop(st + dur + 0.03);
      harm.stop(st + dur + 0.03);
    });
  }

  /** Heavy tectonic minor-second Kaiju toll when the player falls in battle. */
  playDefeatSting() {
    const ctx = this._ensure();
    const master = this.masterGain;
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    [130.81, 123.47, 87.31].forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const st = t + idx * 0.18;
      const dur = idx === 2 ? 0.85 : 0.28;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(hz, st);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.92, st + dur);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(620, st);
      gain.gain.setValueAtTime(0.20, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + dur);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(master);
      osc.start(st);
      osc.stop(st + dur + 0.03);
    });
  }

  /** Unified UI / comic navigation blip routed through the single AudioContext. @param {number} f0 @param {number} f1 @param {number} [dur=0.055] */
  playUiBlip(f0, f1, dur = 0.055) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  /** Crisp comic paper turn whoosh + ink stamp. */
  playComicPageTurn() {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain || !this._noiseBuf) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this._noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(2400, t);
    f.frequency.exponentialRampToValueAtTime(750, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    n.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    n.start(t);
    n.stop(t + 0.11);
  }

  /** Spy-satellite recon mechanical shutter click + emerald telemetry lock beep. */
  playComicShutter() {
    this.playUiBlip(1420, 880, 0.04);
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime + 0.05;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, t);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  /** Walkie-talkie radio squelch + Ministry PA chime when a live ComicCutIn slides in. @param {boolean} [alert=false] */
  playRadioSquelch(alert = false) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain || !this._noiseBuf) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this._noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1850;
    f.Q.value = 3.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    n.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    n.start(t);
    n.stop(t + 0.08);
    this.playUiBlip(alert ? 880 : 620, alert ? 440 : 880, 0.09);
  }

  /** High-voltage sizzling electric arc whip for neural collars, Tesla Obelisks, substations & bridge cables.
   * @param {number} [intensity=0.9] @param {number|null} [wx=null] @param {number|null} [wz=null] */
  playTeslaArc(intensity = 0.9, wx = null, wz = null) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain || !this._noiseBuf) return;
    const t = ctx.currentTime;
    const sp = computeSpatialMix(this, wx, wz);
    const { input: out } = makeSpatialBus(ctx, this.masterGain, sp);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.24);
    g.gain.setValueAtTime(0.28 * intensity, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.28);

    const n = ctx.createBufferSource();
    n.buffer = this._noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 2600;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22 * intensity, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    n.connect(f);
    f.connect(ng);
    ng.connect(out);
    n.start(t);
    n.stop(t + 0.24);
  }

  /** Rich inharmonic metallic temple bell partials for Grand Wok Lagoon's Emperor Gong! */
  playGoldenGong() {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const master = this.masterGain;
    [118, 238, 326, 480].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.96, t + 1.35);
      g.gain.setValueAtTime(0.26 / (i + 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (1.4 - i * 0.22));
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 1.45);
    });
  }

  /** Frothy ocean splashdown spray for Harbor Pier & DMZ Strait Bridge.
   * @param {number} [intensity=0.85] @param {number | null} [wx=null] @param {number | null} [wz=null] */
  playWaterSplash(intensity = 0.85, wx = null, wz = null) { playWaterSplashSfx(this, intensity, wx, wz); }

  playFireworkLaunch() { playFireworkLaunchSfx(this); }

  playHerdRallyHorn() { playHerdRallyHornSfx(this); }
  /** @param {'yip'|'chirp'|'whimper'|'cheer'} [m='yip'] */
  playPipVocal(m = 'yip') { playPipVocalSfx(this, m); }
  playCollarShatter() { playCollarShatterSfx(this); }
  /** @param {boolean} [a=false] */
  playTabsVoice(a = false) { playTabsVoiceSfx(this, a); }
  /** @param {string} th */
  playComicSfxStinger(th) { playComicSfxStingerSfx(this, th); }
  /** @param {number} [delaySec=0] */
  playFlatline(delaySec = 0) { playFlatlineSfx(this, delaySec); }
  playCrtKey() { playCrtKeySfx(this); }
  playRailHorn() { playRailHornSfx(this); }
  /** @param {boolean} [s=false] */
  playVanceChime(s = false) { playVanceChimeSfx(this, s); }
  /** @param {boolean} [c=false] */
  playSatoComms(c = false) { playSatoCommsSfx(this, c); }
  /** @param {boolean} [j=true] */
  playDistressSirenSnap(j = true) { playDistressSirenSnapSfx(this, j); }
  playDawnSwell() { playDawnSwellSfx(this); }
  /** @param {boolean} [s=false] */
  playGradeStamp(s = false) { playGradeStampSfx(this, s); }
  /** @param {number} [c=1] */
  playCampaignVictorySting(c = 1) { playCampaignVictoryStingSfx(this, c); }
  /** @param {string} [k='sato'] */
  playTapePlayback(k = 'sato') { playTapePlaybackSfx(this, k); }
  playThunderRoll() { this.score?.playThunderRoll?.(); }
  playFoghorn() { this.score?.playFoghorn?.(); }
  /** @param {string} k @param {number} [v=0.85] @param {number|null} [x=null] @param {number|null} [z=null] */
  playMaterialDestruction(k, v = 0.85, x = null, z = null) { playMaterialDestructionSfx(this, k, v, x, z); }
  /** @param {boolean | string} [s=false] @param {number|null} [x=null] @param {number|null} [z=null] */
  playDebrisClatter(s = false, x = null, z = null) { playDebrisClatterSfx(this, s, x, z); }
  /** @param {number} [t=2] @param {number|null} [x=null] @param {number|null} [z=null] @param {string} [k='concrete'] */
  playStructuralGroan(t = 2, x = null, z = null, k = 'concrete') { playStructuralGroanSfx(this, t, x, z, k); }
  /** @param {number} [t=2] @param {number|null} [x=null] @param {number|null} [z=null] @param {string} [k='concrete'] */
  playSlabSlam(t = 2, x = null, z = null, k = 'concrete') { playSlabSlamSfx(this, t, x, z, k); }
  /** @param {string} a @param {number} [t=0] @param {number|null} [x=null] @param {number|null} [z=null] */
  playStreetPropCrunch(a, t = 0, x = null, z = null) { playStreetPropCrunchSfx(this, a, t, x, z); }
  /** @param {string} k @param {number|null} [x=null] @param {number|null} [z=null] */
  playObjectiveDemolished(k, x = null, z = null) { playObjectiveDemolishedSfx(this, k, x, z); }
  /** @param {string} rk @param {number|null} [x=null] @param {number|null} [z=null] */
  playCulinaryReaction(rk, x = null, z = null) { playCulinaryReactionSfx(this, rk, x, z); }
  /** @param {number} [c=2] @param {number|null} [x=null] @param {number|null} [z=null] */
  playDemolitionChain(c = 2, x = null, z = null) { playDemolitionChainSfx(this, c, x, z); }
  /** @param {string} [k='concrete'] @param {number|null} [x=null] @param {number|null} [z=null] */
  playBeamMaterialSizzle(k = 'concrete', x = null, z = null) { playBeamMaterialSizzleSfx(this, k, x, z); }
  /** @param {string} [m='fire'] @param {number|null} [x=null] @param {number|null} [z=null] */
  playRuinAmbientTick(m = 'fire', x = null, z = null) { playRuinAmbientTickSfx(this, m, x, z); }
}
