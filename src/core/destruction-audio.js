// @ts-check
/**
 * Procedural Material-Specific Destruction, Groan-Before-Collapse & Spatial Mix Audio (`src/core/destruction-audio.js`).
 * Extracted from `audio.js` to keep modules modular and cleanly below the 34 KB hygiene ceiling.
 */

/** @type {Record<string, number>} */
const _catCooldowns = Object.create(null);
/** @type {Record<string, { t: number, intensity: number }>} */
const _matGates = Object.create(null);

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
export function makeSpatialBus(ctx, masterGain, sp) {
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
  if (kind === 'glass' || kind === 'glass_tower' || kind === 'teal_skyscraper' || kind === 'corner_retail' || kind === 'corner_twin_glass' || kind === 'corner_twin_teal' || kind === 'stepped_artdeco' || kind === 'midrise_office') {
    return 'glass';
  }
  if (
    kind === 'cloning_vat' ||
    kind === 'spore_tank' ||
    kind === 'bio_vat' ||
    kind === 'geodesic_dome' ||
    kind === 'seed_greenhouse' ||
    kind === 'nutrient_silo' ||
    kind === 'agri_lab' ||
    kind === 'conservatory_rib' ||
    kind === 'hatchery_manifold'
  ) {
    return 'bio_vat';
  }
  if (kind === 'cryo' || kind === 'desalination_tower' || kind === 'cryo_warehouse' || kind === 'ark_train_loader') {
    return 'cryo';
  }
  if (kind === 'electric' || kind === 'power_substation' || kind === 'ark_umbilical_pylon' || kind === 'radar_mast' || kind === 'skyrail_span' || kind === 'proto_warframe_turret') return 'electric';
  if (kind === 'neon_diner') return 'glass';
  if (kind === 'timber' || kind === 'pagoda_tower' || kind === 'market_hall' || kind === 'tea_vat_pavilion' || kind === 'torii_gate' || kind === 'floating_teahouse' || kind === 'world_tree') return 'timber';
  if (
    kind === 'steel' ||
    kind === 'seawall_gate' ||
    kind === 'broiler_gantry' ||
    kind === 'container_stack' ||
    kind === 'transit_shed' ||
    kind === 'gantry_crane' ||
    kind === 'harbor_lighthouse' ||
    kind === 'suspension_pylon' ||
    kind === 'nursery_pen' ||
    kind === 'dragon_wok' ||
    kind === 'monorail_span' ||
    kind === 'monorail_long'
  ) {
    return 'steel';
  }
  return 'concrete';
}

/** Resolve pooled debris slab bounce material class. @param {string} kind @param {boolean} isGlass @returns {'glass'|'cryo'|'timber'|'steel'|'bio'|'electric'|'concrete'} */
export function resolveDebrisClatterMat(kind = '', isGlass = false) {
  if (isGlass) return 'glass';
  const m = resolveAudioMaterialKind(kind);
  if (m === 'bio_vat') return 'bio';
  return m === 'cryo' || m === 'timber' || m === 'steel' || m === 'glass' || m === 'electric' ? m : 'concrete';
}

/**
 * Layered material-specific building / objective fracture & shatter SFX.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {string} kind
 * @param {number} [intensity=0.85]
 * @param {number | null} [wx=null]
 * @param {number | null} [wz=null]
 * @param {boolean} [bypassGate=false]
 */
export function playMaterialDestructionSfx(audio, kind, intensity = 0.85, wx = null, wz = null, bypassGate = false) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const mat = resolveAudioMaterialKind(kind);
  const t = ctx.currentTime;
  const gateKey = `mat_${mat}`;
  const prevG = _matGates[gateKey];
  if (!bypassGate && prevG && prevG.t > t - 0.065 && intensity <= prevG.intensity + 0.15) return;
  _matGates[gateKey] = { t, intensity };

  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const vol = Math.min(1.15, Math.max(0.25, intensity));
  const jit = 0.88 + Math.random() * 0.24;

  // Sub-masonry punch (all materials carry heavy titan-scale body)
  const sub = ctx.createOscillator();
  const sg = ctx.createGain();
  sub.type = 'triangle';
  sub.frequency.setValueAtTime((mat === 'steel' ? 115 : 88) * jit, t);
  sub.frequency.exponentialRampToValueAtTime(28 * jit, t + 0.24);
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
    f.frequency.setValueAtTime((mat === 'glass' ? 2400 : mat === 'cryo' ? 1900 : mat === 'timber' ? 920 : 520) * jit, t);
    if (mat === 'cryo') f.frequency.exponentialRampToValueAtTime(680 * jit, t + 0.34);
    ng.gain.setValueAtTime(0.18 * vol, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    n.connect(f);
    f.connect(ng);
    ng.connect(out);
    n.start(t);
    n.stop(t + 0.36);

    if (vol >= 0.85) {
      const rb = ctx.createBufferSource();
      rb.buffer = audio._noiseBuf;
      const rf = ctx.createBiquadFilter();
      rf.type = 'bandpass';
      rf.frequency.setValueAtTime(340 * jit, t + 0.14);
      rf.Q.value = 1.4;
      const rg = ctx.createGain();
      rg.gain.setValueAtTime(0.001, t + 0.14);
      rg.gain.linearRampToValueAtTime(0.11 * vol, t + 0.18);
      rg.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      rb.connect(rf);
      rf.connect(rg);
      rg.connect(out);
      rb.start(t + 0.14);
      rb.stop(t + 0.54);
    }
  }

  if (mat === 'glass' || mat === 'cryo' || mat === 'bio_vat') {
    const count = mat === 'cryo' ? 5 : 4;
    const baseHz = (mat === 'cryo' ? 3400 : 2500) * jit;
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
    bo.frequency.setValueAtTime(220 * jit, t + 0.03);
    bo.frequency.exponentialRampToValueAtTime(640 * jit, t + 0.19);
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
      mo.frequency.setValueAtTime(340 * ratio * jit, t);
      mo.frequency.exponentialRampToValueAtTime(260 * ratio * jit, t + 0.26);
      mg.gain.setValueAtTime((0.09 / ratio) * vol, t);
      mg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      mo.connect(mg);
      mg.connect(out);
      mo.start(t);
      mo.stop(t + 0.30);
    }
    for (const hz of [620, 910, 1380]) {
      const ch = ctx.createOscillator();
      const cg = ctx.createGain();
      ch.type = 'sine';
      ch.frequency.setValueAtTime(hz * jit, t + 0.01);
      ch.frequency.exponentialRampToValueAtTime(hz * 0.82 * jit, t + 0.22);
      cg.gain.setValueAtTime(0.042 * vol, t + 0.01);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      ch.connect(cg);
      cg.connect(out);
      ch.start(t + 0.01);
      ch.stop(t + 0.25);
    }
  } else if (mat === 'timber') {
    for (let k = 0; k < 3; k++) {
      const dt = k * 0.038;
      const hz = [290, 210, 165][k] * jit;
      const wo = ctx.createOscillator();
      const wg = ctx.createGain();
      wo.type = 'square';
      wo.frequency.setValueAtTime(hz, t + dt);
      wo.frequency.exponentialRampToValueAtTime(hz * 0.44, t + dt + 0.075);
      wg.gain.setValueAtTime(0.11 * vol, t + dt);
      wg.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.085);
      wo.connect(wg);
      wg.connect(out);
      wo.start(t + dt);
      wo.stop(t + dt + 0.095);
    }
  } else if (mat === 'electric') {
    const hum = ctx.createOscillator();
    const hg = ctx.createGain();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(120, t);
    hum.frequency.setValueAtTime(60, t + 0.11);
    hg.gain.setValueAtTime(0.075 * vol, t);
    hg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    hum.connect(hg);
    hg.connect(out);
    hum.start(t);
    hum.stop(t + 0.25);
    for (let k = 0; k < 3; k++) {
      const dt = k * 0.055;
      const eo = ctx.createOscillator();
      const eg = ctx.createGain();
      eo.type = 'sawtooth';
      eo.frequency.setValueAtTime((980 + Math.random() * 680) * jit, t + dt);
      eo.frequency.exponentialRampToValueAtTime(240 * jit, t + dt + 0.09);
      eg.gain.setValueAtTime(0.085 * vol, t + dt);
      eg.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.105);
      eo.connect(eg);
      eg.connect(out);
      eo.start(t + dt);
      eo.stop(t + dt + 0.115);
    }
  } else if (mat === 'cryo') {
    const co = ctx.createOscillator();
    const cg = ctx.createGain();
    co.type = 'sine';
    co.frequency.setValueAtTime(1650 * jit, t);
    co.frequency.exponentialRampToValueAtTime(580 * jit, t + 0.24);
    cg.gain.setValueAtTime(0.11 * vol, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    co.connect(cg);
    cg.connect(out);
    co.start(t);
    co.stop(t + 0.27);
    if (audio._noiseBuf) {
      const cn = ctx.createBufferSource();
      cn.buffer = audio._noiseBuf;
      const cf = ctx.createBiquadFilter();
      cf.type = 'highpass';
      cf.frequency.setValueAtTime(3200, t);
      cf.frequency.exponentialRampToValueAtTime(1100, t + 0.30);
      const cng = ctx.createGain();
      cng.gain.setValueAtTime(0.095 * vol, t);
      cng.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      cn.connect(cf);
      cf.connect(cng);
      cng.connect(out);
      cn.start(t);
      cn.stop(t + 0.34);
    }
  } else if (mat === 'concrete' && audio._noiseBuf) {
    for (let k = 0; k < 2; k++) {
      const dt = k * 0.045;
      const kn = ctx.createBufferSource();
      kn.buffer = audio._noiseBuf;
      const kf = ctx.createBiquadFilter();
      kf.type = 'bandpass';
      kf.frequency.setValueAtTime((k === 0 ? 1150 : 780) * jit, t + dt);
      kf.Q.value = 1.6;
      const kg = ctx.createGain();
      kg.gain.setValueAtTime(0.14 * vol, t + dt);
      kg.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.095);
      kn.connect(kf);
      kf.connect(kg);
      kg.connect(out);
      kn.start(t + dt);
      kn.stop(t + dt + 0.11);
    }
    const rb = ctx.createOscillator();
    const rbg = ctx.createGain();
    rb.type = 'triangle';
    rb.frequency.setValueAtTime(360 * jit, t + 0.03);
    rb.frequency.exponentialRampToValueAtTime(140 * jit, t + 0.13);
    rbg.gain.setValueAtTime(0.08 * vol, t + 0.03);
    rbg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    rb.connect(rbg);
    rbg.connect(out);
    rb.start(t + 0.03);
    rb.stop(t + 0.15);
  }
}

/**
 * Low metallic & masonry stress groan just before unsupported upper stories tip and give way.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {number} [tier=2] @param {number | null} [wx=null] @param {number | null} [wz=null] @param {string} [kind='concrete']
 */
export function playStructuralGroanSfx(audio, tier = 2, wx = null, wz = null, kind = 'concrete') {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  if ((_catCooldowns.groan || 0) > t - 0.22) return;
  _catCooldowns.groan = t;
  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const mat = resolveAudioMaterialKind(kind);
  const scale = tier >= 3 ? 1.0 : 0.72;
  const jit = 0.86 + Math.random() * 0.30;
  const pairs =
    mat === 'glass' || mat === 'cryo'
      ? [[180, 118], [265, 165]]
      : mat === 'steel'
        ? [[148, 86], [295, 168]]
        : mat === 'timber'
          ? [[118, 72], [176, 108]]
          : [[92, 54], [139, 81]];
  for (const [f0, f1] of pairs) {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = mat === 'glass' || mat === 'cryo' ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(f0 * jit, t);
    osc.frequency.exponentialRampToValueAtTime(f1 * jit, t + 0.42);
    filt.type = mat === 'steel' ? 'bandpass' : 'lowpass';
    filt.frequency.setValueAtTime((mat === 'glass' || mat === 'cryo' ? 680 : mat === 'steel' ? 540 : 420) * jit, t);
    if (mat !== 'steel') filt.frequency.exponentialRampToValueAtTime(160, t + 0.42);
    else filt.Q.value = 1.8;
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
 * @param {number} [tier=2] @param {number | null} [wx=null] @param {number | null} [wz=null] @param {string} [kind='concrete']
 */
export function playSlabSlamSfx(audio, tier = 2, wx = null, wz = null, kind = 'concrete') {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  if ((_catCooldowns.slam || 0) > t - 0.09) return;
  _catCooldowns.slam = t;
  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const mat = resolveAudioMaterialKind(kind);
  const scale = tier >= 3 ? 1.0 : tier === 2 ? 0.78 : 0.55;
  const jit = 0.90 + Math.random() * 0.20;

  const sub = ctx.createOscillator();
  const g = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(64 * jit, t);
  sub.frequency.exponentialRampToValueAtTime(24 * jit, t + 0.34);
  g.gain.setValueAtTime(0.28 * scale, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
  sub.connect(g);
  g.connect(out);
  sub.start(t);
  sub.stop(t + 0.40);

  const punch = ctx.createOscillator();
  const pg = ctx.createGain();
  punch.type = 'triangle';
  punch.frequency.setValueAtTime(92 * jit, t);
  punch.frequency.exponentialRampToValueAtTime(28, t + 0.14);
  pg.gain.setValueAtTime(0.18 * scale, t);
  pg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  punch.connect(pg);
  pg.connect(out);
  punch.start(t);
  punch.stop(t + 0.16);

  if (mat === 'glass' || mat === 'cryo') {
    for (let k = 0; k < 3; k++) {
      const sh = ctx.createOscillator();
      const sg = ctx.createGain();
      sh.type = 'sine';
      sh.frequency.setValueAtTime((mat === 'cryo' ? 3100 : 2400) * jit + k * 620, t + k * 0.025);
      sg.gain.setValueAtTime(0.045 * scale, t + k * 0.025);
      sg.gain.exponentialRampToValueAtTime(0.001, t + k * 0.025 + 0.11);
      sh.connect(sg);
      sg.connect(out);
      sh.start(t + k * 0.025);
      sh.stop(t + k * 0.025 + 0.12);
    }
  } else if (mat === 'steel') {
    const cl = ctx.createOscillator();
    const cg = ctx.createGain();
    cl.type = 'triangle';
    cl.frequency.setValueAtTime(365 * jit, t);
    cl.frequency.exponentialRampToValueAtTime(210 * jit, t + 0.22);
    cg.gain.setValueAtTime(0.075 * scale, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    cl.connect(cg);
    cg.connect(out);
    cl.start(t);
    cl.stop(t + 0.25);
  } else if (mat === 'timber') {
    for (let k = 0; k < 2; k++) {
      const tw = ctx.createOscillator();
      const tg = ctx.createGain();
      tw.type = 'square';
      tw.frequency.setValueAtTime((k === 0 ? 250 : 175) * jit, t + k * 0.04);
      tw.frequency.exponentialRampToValueAtTime(85, t + k * 0.04 + 0.075);
      tg.gain.setValueAtTime(0.065 * scale, t + k * 0.04);
      tg.gain.exponentialRampToValueAtTime(0.001, t + k * 0.04 + 0.08);
      tw.connect(tg);
      tg.connect(out);
      tw.start(t + k * 0.04);
      tw.stop(t + k * 0.04 + 0.09);
    }
  } else if (mat === 'bio_vat' || mat === 'electric') {
    const spO = ctx.createOscillator();
    const spG = ctx.createGain();
    spO.type = mat === 'electric' ? 'sawtooth' : 'sine';
    spO.frequency.setValueAtTime((mat === 'electric' ? 680 : 195) * jit, t + 0.02);
    spO.frequency.exponentialRampToValueAtTime(mat === 'electric' ? 180 : 510, t + 0.18);
    spG.gain.setValueAtTime(0.07 * scale, t + 0.02);
    spG.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    spO.connect(spG);
    spG.connect(out);
    spO.start(t + 0.02);
    spO.stop(t + 0.22);
  }

  if (audio._noiseBuf) {
    const n = ctx.createBufferSource();
    n.buffer = audio._noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = mat === 'glass' || mat === 'cryo' ? 'highpass' : 'bandpass';
    f.frequency.setValueAtTime(mat === 'glass' || mat === 'cryo' ? 1900 : mat === 'concrete' ? 280 : 380, t);
    f.Q.value = 0.9;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.14 * scale, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + (mat === 'concrete' ? 0.26 : 0.18));
    n.connect(f);
    f.connect(ng);
    ng.connect(out);
    n.start(t);
    n.stop(t + (mat === 'concrete' ? 0.28 : 0.2));
  }
}

/** Brief clatter audio when falling slabs, glass, steel, timber or cryo shards bounce on the street.
 * @param {import('./audio.js').KaijuAudio} audio @param {boolean | string} kindOrSteel
 * @param {number | null} [wx=null] @param {number | null} [wz=null] */
export function playDebrisClatterSfx(audio, kindOrSteel = false, wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  if ((_catCooldowns.clatter || 0) > t - 0.11) return;
  _catCooldowns.clatter = t;
  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const mode =
    kindOrSteel === true || kindOrSteel === 'steel'
      ? 'steel'
      : kindOrSteel === 'glass' || kindOrSteel === 'timber' || kindOrSteel === 'cryo' || kindOrSteel === 'bio' || kindOrSteel === 'electric'
        ? kindOrSteel
        : 'concrete';
  const jit = 0.85 + Math.random() * 0.3;
  if (mode === 'glass' || mode === 'cryo' || mode === 'electric') {
    const fBase = mode === 'cryo' ? [1800, 3100] : mode === 'electric' ? [1480, 660] : [2900, 4150];
    for (let k = 0; k < 2; k++) {
      const gO = ctx.createOscillator();
      const gG = ctx.createGain();
      gO.type = mode === 'electric' ? 'triangle' : 'sine';
      gO.frequency.setValueAtTime(fBase[k] * jit, t + k * 0.018);
      gG.gain.setValueAtTime(mode === 'electric' ? 0.044 : 0.048, t + k * 0.018);
      gG.gain.exponentialRampToValueAtTime(0.001, t + k * 0.018 + 0.068);
      gO.connect(gG);
      gG.connect(out);
      gO.start(t + k * 0.018);
      gO.stop(t + k * 0.018 + 0.075);
    }
    return;
  }
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = mode === 'steel' || mode === 'timber' ? 'triangle' : 'sine';
  o.frequency.setValueAtTime((mode === 'steel' ? 460 : mode === 'timber' ? 240 : mode === 'bio' ? 185 : 125) * jit, t);
  o.frequency.exponentialRampToValueAtTime((mode === 'steel' ? 230 : mode === 'timber' ? 135 : mode === 'bio' ? 92 : 48) * jit, t + 0.085);
  g.gain.setValueAtTime(mode === 'steel' ? 0.065 : 0.075, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + 0.105);
  if (mode === 'concrete' && audio._noiseBuf) {
    const cn = ctx.createBufferSource();
    cn.buffer = audio._noiseBuf;
    const cf = ctx.createBiquadFilter();
    cf.type = 'bandpass';
    cf.frequency.setValueAtTime(640 * jit, t);
    cf.Q.value = 1.4;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.055, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    cn.connect(cf);
    cf.connect(cg);
    cg.connect(out);
    cn.start(t);
    cn.stop(t + 0.065);
  }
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
  const isBio = arenaId === 'eden_domes' || arenaId === 'subterranean_hatchery';
  const isWood = arenaId === 'lantern_market';
  const isCryo = arenaId === 'green_ark_blastgates';
  const isIron = arenaId === 'capital_processing_citadel' || arenaId === 'wasteland_ark_railyard' || arenaId === 'dmz_strait_bridge';
  const isPort = arenaId === 'harbor_pier' || arenaId === 'coastal_agro_port';
  const jit = 0.88 + Math.random() * 0.24;
  o.type = isWood ? 'square' : isCryo ? 'sine' : tier <= 1 ? 'sawtooth' : 'triangle';
  o.frequency.setValueAtTime((isBio ? 420 : isCryo ? 680 : isWood ? 310 : isIron ? 360 : isPort ? 240 : tier === 0 ? 190 : 280) * jit, t);
  o.frequency.exponentialRampToValueAtTime((isBio ? 96 : isCryo ? 180 : isWood ? 72 : 48) * jit, t + 0.11);
  g.gain.setValueAtTime(0.11, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + 0.13);

  if (audio._noiseBuf) {
    const isHydrant = arenaId === 'downtown_bayfront' && tier === 2;
    const n = ctx.createBufferSource();
    n.buffer = audio._noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = isBio || isWood || isCryo || isHydrant ? 'highpass' : 'bandpass';
    f.frequency.setValueAtTime(isHydrant ? 2600 : isCryo ? 2200 : isBio ? 1800 : isWood ? 1200 : isPort ? 760 : 540, t);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(isHydrant ? 0.095 : 0.065, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + (isHydrant ? 0.22 : 0.085));
    n.connect(f);
    f.connect(ng);
    ng.connect(out);
    n.start(t);
    n.stop(t + (isHydrant ? 0.24 : 0.095));
  }

  // Brief dual-tone car-horn chirp on crushed vehicles + metallic clang on port/bridge/citadel hardware
  const isMetalProp = arenaId === 'harbor_pier' || arenaId === 'coastal_agro_port' || arenaId === 'dmz_strait_bridge' || arenaId === 'capital_processing_citadel' || arenaId === 'green_ark_blastgates';
  if (isMetalProp) {
    const cl = ctx.createOscillator();
    const cg = ctx.createGain();
    cl.type = 'triangle';
    cl.frequency.setValueAtTime(520 * jit, t);
    cl.frequency.exponentialRampToValueAtTime(240 * jit, t + 0.11);
    cg.gain.setValueAtTime(0.055, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    cl.connect(cg);
    cg.connect(out);
    cl.start(t);
    cl.stop(t + 0.13);
  }
  if (tier === 0 && (arenaId === 'downtown_bayfront' || arenaId === 'wasteland_ark_railyard' || arenaId === 'dmz_strait_bridge') && Math.random() < 0.28) {
    for (const hz of [415, 523]) {
      const h = ctx.createOscillator();
      const hg = ctx.createGain();
      h.type = 'sawtooth';
      h.frequency.setValueAtTime(hz, t + 0.02);
      hg.gain.setValueAtTime(0.024, t + 0.02);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      h.connect(hg);
      hg.connect(out);
      h.start(t + 0.02);
      h.stop(t + 0.15);
    }
  }
}

/**
 * Spatialized frothy water splashdown spray for Harbor Pier, Lagoon, Moat & DMZ Strait Bridge.
 * @param {import('./audio.js').KaijuAudio} audio @param {number} [intensity=0.85]
 * @param {number | null} [wx=null] @param {number | null} [wz=null]
 */
export function playWaterSplashSfx(audio, intensity = 0.85, wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain || !audio._noiseBuf) return;
  const sp = computeSpatialMix(audio, wx, wz);
  if (sp.gain <= 0.01) return;
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const t = ctx.currentTime;
  const n = ctx.createBufferSource();
  n.buffer = audio._noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(1400, t);
  f.frequency.exponentialRampToValueAtTime(320, t + 0.42);
  f.Q.value = 1.2;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.26 * intensity, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  n.connect(f);
  f.connect(g);
  g.connect(out);
  n.start(t);
  n.stop(t + 0.48);
}

/**
 * Heavy objective / hero-landmark demolition payoff chord + sub-drop + brief music duck so key targets feel monumental.
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {string} kind
 * @param {number | null} [wx=null]
 * @param {number | null} [wz=null]
 */
export function playObjectiveDemolishedSfx(audio, kind, wx = null, wz = null) {
  playMaterialDestructionSfx(audio, kind, 1.15, wx, wz, true);
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const drop = ctx.createOscillator();
  const dg = ctx.createGain();
  drop.type = 'sine';
  drop.frequency.setValueAtTime(56, t);
  drop.frequency.exponentialRampToValueAtTime(18, t + 0.44);
  dg.gain.setValueAtTime(0.28, t);
  dg.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
  drop.connect(dg);
  dg.connect(out);
  drop.start(t);
  drop.stop(t + 0.48);
  if (audio._noiseBuf) {
    const th = ctx.createBufferSource();
    th.buffer = audio._noiseBuf;
    const tf = ctx.createBiquadFilter();
    tf.type = 'lowpass';
    tf.frequency.setValueAtTime(310, t + 0.16);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, t + 0.16);
    tg.gain.linearRampToValueAtTime(0.14, t + 0.2);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.56);
    th.connect(tf);
    tf.connect(tg);
    tg.connect(out);
    th.start(t + 0.16);
    th.stop(t + 0.58);
  }
  /** @type {any} */ (audio)._demoDuckT = Math.max(/** @type {any} */ (audio)._demoDuckT || 0, 0.55);
  const notes =
    kind === 'cloning_vat' ? [329.63, 493.88, 659.25] :
    kind === 'desalination_tower' || kind === 'seawall_gate' ? [392.0, 587.33, 783.99] :
    kind === 'nursery_pen' ? [261.63, 392.0, 523.25] :
    kind === 'ark_umbilical_pylon' || kind === 'proto_warframe_turret' ? [220.0, 440.0, 659.25] :
    kind === 'gantry_crane' || kind === 'suspension_pylon' || kind === 'ark_train_loader' ? [196.0, 293.66, 392.0] :
    kind === 'world_tree' ? [293.66, 440.0, 587.33, 880.0] :
    kind === 'dragon_wok' ? [261.63, 392.0, 523.25, 783.99] :
    kind === 'broiler_gantry' || kind === 'radar_mast' ? [233.08, 349.23, 523.25] :
    [293.66, 440.0, 587.33];
  for (let idx = 0; idx < notes.length; idx++) {
    const hz = notes[idx];
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = kind === 'nursery_pen' || kind === 'world_tree' ? 'sine' : kind === 'dragon_wok' ? 'sawtooth' : 'triangle';
    o.frequency.setValueAtTime(hz, t + idx * 0.045);
    g.gain.setValueAtTime(0.001, t + idx * 0.045);
    g.gain.exponentialRampToValueAtTime(kind === 'dragon_wok' ? 0.072 : 0.095, t + idx * 0.045 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.42);
    o.connect(g);
    g.connect(out);
    o.start(t + idx * 0.045);
    o.stop(t + idx * 0.045 + 0.45);
  }
}

const CHAIN_SCALE = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
/** Spatialized ascending pentatonic chime on multi-structure demolition chains.
 * @param {import('./audio.js').KaijuAudio} audio @param {number} [chainCount=2] @param {number|null} [wx=null] @param {number|null} [wz=null] */
export function playDemolitionChainSfx(audio, chainCount = 2, wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  const idx = Math.max(0, Math.min(CHAIN_SCALE.length - 1, (chainCount | 0) - 2));
  const hz = CHAIN_SCALE[idx];
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(hz, t);
  o.frequency.setValueAtTime(hz * 1.5, t + 0.055);
  g.gain.setValueAtTime(0.085, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + 0.27);
}

/**
 * Distinct spatialized SFX for all 6 cross-culinary ground hazard reactions (`thermal_shatter`, `cryo_brine`, etc.).
 * @param {import('./audio.js').KaijuAudio} audio
 * @param {string} reactionKind
 * @param {number | null} [wx=null]
 * @param {number | null} [wz=null]
 */
export function playCulinaryReactionSfx(audio, reactionKind, wx = null, wz = null) {
  const ctx = audio._ensure();
  if (!ctx || !audio.masterGain) return;
  const t = ctx.currentTime;
  const sp = computeSpatialMix(audio, wx, wz);
  const { input: out } = makeSpatialBus(ctx, audio.masterGain, sp);
  if (reactionKind === 'thermal_shatter' || reactionKind === 'cryo_pearl_hail') {
    playMaterialDestructionSfx(audio, 'cryo', 1.0, wx, wz, true);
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
      g.connect(out);
      n.start(t);
      n.stop(t + 0.38);
    }
  } else if (reactionKind === 'brulee_glaze') {
    playMaterialDestructionSfx(audio, 'glass', 0.88, wx, wz, true);
  } else if (reactionKind === 'caustic_pop') {
    playMaterialDestructionSfx(audio, 'bio_vat', 1.05, wx, wz, true);
  } else if (reactionKind === 'cryo_brine') {
    playMaterialDestructionSfx(audio, 'cryo', 0.82, wx, wz, true);
    if (audio._noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = audio._noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(2200, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      n.connect(f);
      f.connect(g);
      g.connect(out);
      n.start(t);
      n.stop(t + 0.36);
    }
  } else {
    playMaterialDestructionSfx(audio, 'cryo', 0.85, wx, wz, true);
  }
}
