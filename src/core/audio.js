// @ts-check
/**
 * Procedural WebAudio Kaiju Soundscape (`src/core/audio.js`).
 * Zero external audio files: synthesizes sub-bass footstep tremors, distinct Godzilla/Kong formant roars,
 * crust/crystal shatters, Perfect-Brace shockwaves, breath beam roar, collapsing skyscrapers, and distant
 * human evacuation sirens.
 */

export class KaijuAudio {
  constructor() {
    /** @type {AudioContext | null} */
    this.ctx = null;
    this.muted = false;
    this.masterGain = /** @type {GainNode | null} */ (null);
    this._noiseBuf = /** @type {AudioBuffer | null} */ (null);
  }

  /** Toggle master audio mute and return the new `muted` state. */
  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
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
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.42;
      this.masterGain.connect(this.ctx.destination);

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

  /** Sub-bass kaiju footstep thud + asphalt seismic tremor. @param {number} [weight=0.8] */
  playFootstep(weight = 0.8) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(64, t);
    osc.frequency.exponentialRampToValueAtTime(20, t + 0.34);

    gain.gain.setValueAtTime(0.38 * weight, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.38);

    if (this._noiseBuf && weight >= 0.75) {
      const noise = ctx.createBufferSource();
      noise.buffer = this._noiseBuf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(165, t);
      filt.frequency.exponentialRampToValueAtTime(55, t + 0.24);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.18 * weight, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      noise.connect(filt);
      filt.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(t);
      noise.stop(t + 0.28);
    }
  }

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
    nFilt.type = outcome === 'part_break' || outcome === 'power_climax' ? 'bandpass' : 'lowpass';
    nFilt.frequency.setValueAtTime(outcome === 'part_break' ? 1400 : 620, t);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.38 * power, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + (outcome === 'part_break' ? 0.55 : 0.25));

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

  /** Multi-stage concrete & glass skyscraper collapse rumble. @param {number} [scale=1.0] */
  playCollapse(scale = 1.0) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain || !this._noiseBuf) return;
    const t = ctx.currentTime;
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
    g.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 1.5);
  }

  /**
   * Tactile localized building punch / wall-breach crunch:
   * Combines sub-bass masonry snap, crystalline window-glass shatter cascade, and twisted steel girder groan!
   * @param {number} [intensity=0.85]
   * @param {boolean} [hasGlass=true]
   */
  playBuildingCrunch(intensity = 0.85, hasGlass = true) {
    const ctx = this._ensure();
    if (!ctx || !this.masterGain || !this._noiseBuf) return;
    const t = ctx.currentTime;
    const amp = Math.min(1.3, Math.max(0.25, intensity));

    // 1. Punchy reinforced-concrete & masonry crack (115 Hz -> 26 Hz)
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(118, t);
    thud.frequency.exponentialRampToValueAtTime(26, t + 0.32);
    tGain.gain.setValueAtTime(0.42 * amp, t);
    tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    thud.connect(tGain);
    tGain.connect(this.masterGain);
    thud.start(t);
    thud.stop(t + 0.36);

    // 2. Mid-band brick & concrete spall burst
    const spall = ctx.createBufferSource();
    spall.buffer = this._noiseBuf;
    const sFilt = ctx.createBiquadFilter();
    sFilt.type = 'bandpass';
    sFilt.frequency.setValueAtTime(880, t);
    sFilt.frequency.exponentialRampToValueAtTime(210, t + 0.38);
    sFilt.Q.value = 1.4;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.30 * amp, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.40);
    spall.connect(sFilt);
    sFilt.connect(sGain);
    sGain.connect(this.masterGain);
    spall.start(t);
    spall.stop(t + 0.42);

    // 3. Sparkling high-frequency curtain-wall glass tinkle & steel girder groan
    if (hasGlass) {
      const glass = ctx.createBufferSource();
      glass.buffer = this._noiseBuf;
      const gFilt = ctx.createBiquadFilter();
      gFilt.type = 'highpass';
      gFilt.frequency.setValueAtTime(2600, t);
      const gGain = ctx.createGain();
      gGain.gain.setValueAtTime(0.18 * amp, t + 0.015);
      gGain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      glass.connect(gFilt);
      gFilt.connect(gGain);
      gGain.connect(this.masterGain);
      glass.start(t + 0.015);
      glass.stop(t + 0.38);
    }

    if (amp >= 0.7) {
      const steel = ctx.createOscillator();
      const stFilt = ctx.createBiquadFilter();
      const stGain = ctx.createGain();
      steel.type = 'sawtooth';
      steel.frequency.setValueAtTime(168, t + 0.05);
      steel.frequency.exponentialRampToValueAtTime(92, t + 0.55);
      stFilt.type = 'bandpass';
      stFilt.frequency.value = 420;
      stFilt.Q.value = 4.2;
      stGain.gain.setValueAtTime(0.001, t + 0.05);
      stGain.gain.linearRampToValueAtTime(0.11 * amp, t + 0.14);
      stGain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
      steel.connect(stFilt);
      stFilt.connect(stGain);
      stGain.connect(this.masterGain);
      steel.start(t + 0.05);
      steel.stop(t + 0.60);
    }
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
}
