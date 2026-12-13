// @ts-check
/**
 * Procedural Material-Specific Destruction, Groan-Before-Collapse & Spatial Mix Audio (`src/core/destruction-audio.js`).
 * Extracted from `audio.js` to keep modules modular and cleanly below the 34 KB hygiene ceiling.
 */

/** @type {Record<string, number>} */
const _catCooldowns = Object.create(null);

/**
 * Spatial pan `[-0.65, +0.65]` and distance gain `[0.28, 1.0]` using camera listener basis.
 * @param {any} audio
 * @param {number | null | undefined} wx
 * @param {number | null | undefined} wz
 * @returns {{ gain: number, pan: number, lpfHz: number }}
 */
export function computeSpatialMix(audio, wx, wz) {
  if (!Number.isFinite(wx) || !Number.isFinite(wz) || !audio?._listener) {
    return { gain: 1.0, pan: 0, lpfHz: 14000 };
  }
  const { x, z, rx, rz } = audio._listener;
  const dx = /** @type {number} */ (wx) - x;
  const dz = /** @type {number} */ (wz) - z;
  const d = Math.hypot(dx, dz);
  const gain = d <= 18 ? 1.0 : Math.max(0.28, 1.0 - ((d - 18) / 77) * 0.72);
  const pan = Math.max(-0.65, Math.min(0.65, ((dx * rx + dz * rz) / Math.max(24, d)) * 0.72));
  const lpfHz = d <= 24 ? 14000 : Math.max(3600, 14000 - ((d - 24) / 75) * 10200);
  return { gain, pan, lpfHz };
}

/**
 * Route an AudioNode through distance-filtered panner or directly into `masterGain`.
 * @param {AudioContext} ctx
 * @param {AudioNode} masterGain
 * @param {{ gain: number, pan: number, lpfHz: number }} sp
 * @returns {{ input: GainNode }}
 */
function makeSpatialBus(ctx, masterGain, sp) {
  const g = ctx.createGain();
  g.gain.value = sp.gain;
  if (sp.lpfHz < 12000 && typeof ctx.createBiquadFilter === 'function') {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = sp.lpfHz;
    g.connect(f);
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(sp.pan) > 0.03) {
      const p = ctx.createStereoPanner();
      p.pan.value = sp.pan;
      f.connect(p);
      p.connect(masterGain);
    } else {
      f.connect(masterGain);
    }
  } else if (typeof ctx.createStereoPanner === 'function' && Math.abs(sp.pan) > 0.03) {
    const p = ctx.createStereoPanner();
    p.pan.value = sp.pan;
    g.connect(p);
    p.connect(masterGain);
  } else {
    g.connect(masterGain);
  }
  return { input: g };
}

/**
 * Resolve building/objective kind into one of 7 material acoustic families.
 * @param {string} kind
 * @returns {'glass' | 'concrete' | 'steel' | 'timber' | 'bio_vat' | 'cryo' | 'electric'}
 */
export function resolveAudioMaterialKind(kind = '') {
  if (kind === 'glass' || kind === 'glass_tower' || kind === 'teal_skyscraper' || kind === 'corner_retail') {
    return 'glass';
  }
  if (
    kind === 'cloning_vat' ||
    kind === 'bio_vat' ||
    kind === 'geodesic_dome' ||
    kind === 'seed_greenhouse' ||
    kind === 'nutrient_silo' ||
    kind === 'agri_lab' ||
    kind === 'conservatory_rib'
  ) {
    return 'bio_vat';
  }
  if (kind === 'cryo' || kind === 'desalination_tower' || kind === 'cryo_warehouse') {
    return 'cryo';
  }
  if (
    kind === 'electric' ||
    kind === 'power_substation' ||
    kind === 'ark_umbilical_pylon' ||
    kind === 'radar_mast' ||
    kind === 'skyrail_span'
  ) {
    return 'electric';
  }
  if (
    kind === 'timber' ||
    kind === 'pagoda_tower' ||
    kind === 'market_hall' ||
    kind === 'tea_vat_pavilion' ||
    kind === 'torii_gate' ||
    kind === 'floating_teahouse' ||
    kind === 'neon_diner'
  ) {
    return 'timber';
  }
  if (
    kind === 'steel' ||
    kind === 'seawall_gate' ||
    kind === 'broiler_gantry' ||
    kind === 'container_stack' ||
    kind === 'transit_shed' ||
    kind === 'gantry_crane' ||
    kind === 'harbor_lighthouse' ||
    kind === 'suspension_pylon' ||
    kind === 'proto_warframe_turret' ||
    kind === 'ark_train_loader' ||
    kind === 'nursery_pen'
  ) {
    return 'steel';
  }
  return 'concrete';
}

/**
 * Layered material-specific building / objective fracture & shatter SFX.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {string} kind
 * @param {number} [intensity=0.85]
 * @param {number | null} [wx=null]
 * @param {number | null} [wz=null]
 */
export function playMaterialDestructionSfx(audio, kind, intensity = 0.85, wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const mat = resolveAudioMaterialKind(kind);
  const t = ctx.currentTime;
  const gateKey = `mat_${mat}`;
  if ((_catCooldowns[gateKey] || 0) > t - 0.065) return;
  _catCooldowns[gateKey] = t;

  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const vol = Math.min(1.15, Math.max(0.25, intensity));

  // Sub-masonry punch (all materials carry heavy titan-scale body)
  const sub = ctx.createOscillator();
  const sg = ctx.createGain();
  sub.type = 'triangle';
  sub.frequency.setValueAtTime(mat === 'steel' ? 115 : 88, t);
  sub.frequency.exponentialRampToValueAtTime(28, t + 0.24);
  sg.gain.setValueAtTime(0.24 * vol, t);
  sg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
  sub.connect(sg);
  sg.connect(out);
  sub.start(t);
  sub.stop(t + 0.28);

  if (audio._noiseBuf) {
    const n = ctx.createBufferSource();
    n.buffer = audio._noiseBuf;
    const f = ctx.createBiquadFilter();
    const ng = ctx.createGain();
    f.type = mat === 'glass' || mat === 'cryo' ? 'highpass' : mat === 'timber' || mat === 'bio_vat' ? 'bandpass' : 'lowpass';
    f.frequency.setValueAtTime(mat === 'glass' ? 2400 : mat === 'cryo' ? 1900 : mat === 'timber' ? 920 : 520, t);
    if (mat === 'cryo') f.frequency.exponentialRampToValueAtTime(680, t + 0.34);
    ng.gain.setValueAtTime(0.18 * vol, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    n.connect(f);
    f.connect(ng);
    ng.connect(out);
    n.start(t);
    n.stop(t + 0.36);
  }

  if (mat === 'glass' || mat === 'cryo' || mat === 'bio_vat') {
    const count = mat === 'cryo' ? 5 : 4;
    const baseHz = mat === 'cryo' ? 3400 : 2500;
    for (let i = 0; i < count; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const dt = i * 0.024;
      o.type = 'sine';
      o.frequency.setValueAtTime(baseHz + Math.random() * 2600, t + dt);
      g.gain.setValueAtTime(0.055 * vol, t + dt);
      g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.085);
      o.connect(g);
      g.connect(out);
      o.start(t + dt);
      o.stop(t + dt + 0.095);
    }
  }
  if (mat === 'bio_vat') {
    // Pressurized viscous liquid squelch + bubble pop
    const bo = ctx.createOscillator();
    const bg = ctx.createGain();
    bo.type = 'sine';
    bo.frequency.setValueAtTime(220, t + 0.03);
    bo.frequency.exponentialRampToValueAtTime(640, t + 0.19);
    bg.gain.setValueAtTime(0.13 * vol, t + 0.03);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    bo.connect(bg);
    bg.connect(out);
    bo.start(t + 0.03);
    bo.stop(t + 0.25);
  } else if (mat === 'steel') {
    for (const ratio of [1.0, 1.47, 2.31]) {
      const mo = ctx.createOscillator();
      const mg = ctx.createGain();
      mo.type = 'triangle';
      mo.frequency.setValueAtTime(340 * ratio, t);
      mo.frequency.exponentialRampToValueAtTime(260 * ratio, t + 0.26);
      mg.gain.setValueAtTime((0.09 / ratio) * vol, t);
      mg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      mo.connect(mg);
      mg.connect(out);
      mo.start(t);
      mo.stop(t + 0.30);
    }
  } else if (mat === 'timber') {
    const wo = ctx.createOscillator();
    const wg = ctx.createGain();
    wo.type = 'square';
    wo.frequency.setValueAtTime(215, t);
    wo.frequency.exponentialRampToValueAtTime(84, t + 0.09);
    wg.gain.setValueAtTime(0.14 * vol, t);
    wg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    wo.connect(wg);
    wg.connect(out);
    wo.start(t);
    wo.stop(t + 0.12);
  } else if (mat === 'electric') {
    audio.playTeslaArc?.(0.55 * vol);
  }
}

/**
 * Low metallic & masonry stress groan just before unsupported upper stories tip and give way.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {number} [tier=2]
 * @param {number | null} [wx=null]
 * @param {number | null} [wz=null]
 */
export function playStructuralGroanSfx(audio, tier = 2, wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  if ((_catCooldowns.groan || 0) > t - 0.22) return;
  _catCooldowns.groan = t;
  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const scale = tier >= 3 ? 1.0 : 0.72;
  for (const [f0, f1] of [[92, 54], [139, 81]]) {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + 0.42);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(420, t);
    filt.frequency.exponentialRampToValueAtTime(160, t + 0.42);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.08 * scale, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    osc.connect(filt);
    filt.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.46);
  }
}

/**
 * Delayed heavy slab ground-pancake slam when falling stories actually impact the street.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {number} [tier=2]
 * @param {number | null} [wx=null]
 * @param {number | null} [wz=null]
 */
export function playSlabSlamSfx(audio, tier = 2, wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  if ((_catCooldowns.slam || 0) > t - 0.09) return;
  _catCooldowns.slam = t;
  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const scale = tier >= 3 ? 1.0 : tier === 2 ? 0.78 : 0.55;

  const sub = ctx.createOscillator();
  const g = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(58, t);
  sub.frequency.exponentialRampToValueAtTime(24, t + 0.34);
  g.gain.setValueAtTime(0.28 * scale, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
  sub.connect(g);
  g.connect(out);
  sub.start(t);
  sub.stop(t + 0.40);
}

/**
 * Tactile street-prop crunch (cars, hydrants, lamps, crates, cryo barrels, bio carts) with cooldown gate.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {string} arenaId
 * @param {number} [tier=0]
 * @param {number | null} [wx=null]
 * @param {number | null} [wz=null]
 */
export function playStreetPropCrunchSfx(audio, arenaId, tier = 0, wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  if ((_catCooldowns.prop || 0) > t - 0.075) return;
  _catCooldowns.prop = t;

  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);

  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tier <= 1 ? 'sawtooth' : 'triangle';
  o.frequency.setValueAtTime(tier === 0 ? 190 : 280, t);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
  g.gain.setValueAtTime(0.11, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + 0.13);

  // Brief car-horn chirp when trampling downtown/railyard vehicles
  if (tier === 0 && (arenaId === 'downtown_bayfront' || arenaId === 'wasteland_ark_railyard') && Math.random() < 0.28) {
    const h = ctx.createOscillator();
    const hg = ctx.createGain();
    h.type = 'sawtooth';
    h.frequency.setValueAtTime(440, t + 0.02);
    hg.gain.setValueAtTime(0.032, t + 0.02);
    hg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    h.connect(hg);
    hg.connect(out);
    h.start(t + 0.02);
    h.stop(t + 0.15);
  }
}

/**
 * Heavy objective / hero-landmark demolition payoff chord + brief music duck so key targets feel monumental.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {string} kind
 * @param {number | null} [wx=null]
 * @param {number | null} [wz=null]
 */
export function playObjectiveDemolishedSfx(audio, kind, wx = null, wz = null) {
  playMaterialDestructionSfx(audio, kind, 1.15, wx, wz);
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  if (audio.musicGain) {
    const base = audio.musicGain.gain.value || 0.18;
    audio.musicGain.gain.setValueAtTime(base * 0.65, t);
    audio.musicGain.gain.linearRampToValueAtTime(base, t + 0.35);
  }
  for (const [idx, hz] of [[0, 293.66], [1, 440.0], [2, 587.33]]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(hz, t + idx * 0.045);
    g.gain.setValueAtTime(0.001, t + idx * 0.045);
    g.gain.exponentialRampToValueAtTime(0.095, t + idx * 0.045 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.42);
    o.connect(g);
    g.connect(audio.masterGain);
    o.start(t + idx * 0.045);
    o.stop(t + idx * 0.045 + 0.45);
  }
}

/**
 * Distinct SFX for all 5 cross-culinary ground hazard reactions (`thermal_shatter`, `brulee_glaze`, etc.).
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {string} reactionKind
 */
export function playCulinaryReactionSfx(audio, reactionKind) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  if (reactionKind === 'thermal_shatter') {
    playMaterialDestructionSfx(audio, 'cryo', 1.0);
  } else if (reactionKind === 'grease_blaze') {
    audio.playImpact?.(0.95, 'heavy');
    if (audio._noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = audio._noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(340, t);
      f.frequency.exponentialRampToValueAtTime(1600, t + 0.32);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      n.connect(f);
      f.connect(g);
      g.connect(audio.masterGain);
      n.start(t);
      n.stop(t + 0.38);
    }
  } else if (reactionKind === 'brulee_glaze') {
    playMaterialDestructionSfx(audio, 'glass', 0.85);
  } else if (reactionKind === 'caustic_pop') {
    playMaterialDestructionSfx(audio, 'bio_vat', 1.05);
  } else {
    playMaterialDestructionSfx(audio, 'cryo', 0.85);
  }
}
