// @ts-check
/**
 * Cohesive High-Density (`640x360`) Atmospheric, Wet-Reflection & Shaped Pixel FX Engine (`src/ui/title-env-fx.js`).
 * Matches the `1344x756` HD pixel-art texel density with restrained, shaped multi-pixel FX clusters:
 *  - `skyCtx`    : Horizon sunbloom behind the distant bridge, twinkling stars, subtle searchlights & festival lanterns.
 *  - `cityCtx`   : Soft diagonal crepuscular sunbeams & distant bird silhouettes soaring above the boulevard.
 *  - `streetCtx` : Real vertically-mirrored, water-rippled Titan reflections on the wet 6-lane boulevard & stomp ripples.
 *  - `frontCtx`  : Shaped multi-pixel leaf/petal silhouettes, tapered ember streaks & soft atmospheric dust motes.
 */

export const FX_W = 640;
export const FX_H = 360;
const PARTICLE_COUNT = 78;

/** @type {Array<[number, number, number]>} */
const STARS = [
  [38, 18, 0.7], [92, 30, 2.1], [154, 15, 1.4], [212, 34, 3.6], [268, 20, 0.3],
  [324, 13, 4.1], [386, 28, 2.5], [442, 16, 1.1], [504, 32, 3.2], [568, 19, 1.8],
  [608, 36, 0.9], [124, 48, 2.9], [238, 52, 4.6], [354, 44, 1.5], [478, 49, 3.8],
];

/**
 * @type {Record<string, {
 *   sunCore: string,
 *   sunHalo: string,
 *   rayTop: string,
 *   rayMid: string,
 *   beamA: string,
 *   beamB: string,
 *   starsMul: number,
 *   beamsMul: number
 * }>}
 */
const ARENA_MOODS = {
  downtown_bayfront: {
    sunCore: 'rgba(255, 214, 138, 0.36)',
    sunHalo: 'rgba(232, 118, 174, 0.16)',
    rayTop: 'rgba(255, 208, 132, 0.10)',
    rayMid: 'rgba(208, 126, 214, 0.04)',
    beamA: 'rgba(255, 218, 142, 0.18)',
    beamB: 'rgba(158, 224, 255, 0.16)',
    starsMul: 1.0,
    beamsMul: 1.0,
  },
  harbor_pier: {
    sunCore: 'rgba(255, 240, 162, 0.52)',
    sunHalo: 'rgba(255, 138, 66, 0.28)',
    rayTop: 'rgba(255, 216, 116, 0.17)',
    rayMid: 'rgba(255, 138, 72, 0.07)',
    beamA: 'rgba(255, 208, 112, 0.20)',
    beamB: 'rgba(255, 158, 98, 0.18)',
    starsMul: 0.45,
    beamsMul: 0.9,
  },
  eden_domes: {
    sunCore: 'rgba(234, 255, 208, 0.42)',
    sunHalo: 'rgba(106, 238, 190, 0.20)',
    rayTop: 'rgba(216, 255, 180, 0.15)',
    rayMid: 'rgba(98, 236, 184, 0.06)',
    beamA: 'rgba(182, 255, 208, 0.18)',
    beamB: 'rgba(255, 238, 166, 0.16)',
    starsMul: 0.2,
    beamsMul: 0.25,
  },
  lantern_market: {
    sunCore: 'rgba(255, 156, 76, 0.28)',
    sunHalo: 'rgba(176, 66, 154, 0.18)',
    rayTop: 'rgba(255, 168, 86, 0.09)',
    rayMid: 'rgba(144, 74, 198, 0.04)',
    beamA: 'rgba(255, 170, 84, 0.18)',
    beamB: 'rgba(255, 102, 150, 0.16)',
    starsMul: 1.35,
    beamsMul: 0.75,
  },
  atoll_proving_ground: {
    sunCore: 'rgba(255, 242, 186, 0.50)',
    sunHalo: 'rgba(255, 196, 110, 0.24)',
    rayTop: 'rgba(255, 232, 156, 0.16)',
    rayMid: 'rgba(130, 212, 235, 0.06)',
    beamA: 'rgba(255, 224, 134, 0.18)',
    beamB: 'rgba(122, 226, 255, 0.14)',
    starsMul: 0.15,
    beamsMul: 0.35,
  },
  coastal_agro_port: {
    sunCore: 'rgba(148, 206, 246, 0.26)',
    sunHalo: 'rgba(72, 138, 196, 0.18)',
    rayTop: 'rgba(154, 216, 255, 0.10)',
    rayMid: 'rgba(66, 116, 176, 0.05)',
    beamA: 'rgba(130, 224, 255, 0.20)',
    beamB: 'rgba(255, 188, 102, 0.12)',
    starsMul: 0.35,
    beamsMul: 0.85,
  },
  subterranean_hatchery: {
    sunCore: 'rgba(110, 255, 176, 0.30)',
    sunHalo: 'rgba(46, 188, 128, 0.20)',
    rayTop: 'rgba(92, 255, 162, 0.14)',
    rayMid: 'rgba(38, 148, 106, 0.06)',
    beamA: 'rgba(98, 255, 172, 0.20)',
    beamB: 'rgba(176, 255, 136, 0.14)',
    starsMul: 0.05,
    beamsMul: 0.45,
  },
  dmz_strait_bridge: {
    sunCore: 'rgba(182, 214, 248, 0.26)',
    sunHalo: 'rgba(220, 124, 88, 0.18)',
    rayTop: 'rgba(184, 216, 255, 0.11)',
    rayMid: 'rgba(116, 106, 148, 0.05)',
    beamA: 'rgba(255, 168, 92, 0.18)',
    beamB: 'rgba(140, 212, 255, 0.18)',
    starsMul: 0.4,
    beamsMul: 0.85,
  },
  capital_processing_citadel: {
    sunCore: 'rgba(255, 124, 62, 0.36)',
    sunHalo: 'rgba(210, 48, 34, 0.22)',
    rayTop: 'rgba(255, 138, 66, 0.14)',
    rayMid: 'rgba(164, 52, 38, 0.06)',
    beamA: 'rgba(255, 144, 68, 0.22)',
    beamB: 'rgba(255, 216, 98, 0.15)',
    starsMul: 0.15,
    beamsMul: 1.0,
  },
  wasteland_ark_railyard: {
    sunCore: 'rgba(232, 168, 114, 0.30)',
    sunHalo: 'rgba(148, 86, 78, 0.20)',
    rayTop: 'rgba(226, 166, 118, 0.11)',
    rayMid: 'rgba(112, 86, 94, 0.05)',
    beamA: 'rgba(120, 245, 186, 0.16)',
    beamB: 'rgba(255, 152, 82, 0.16)',
    starsMul: 0.55,
    beamsMul: 0.7,
  },
  green_ark_blastgates: {
    sunCore: 'rgba(218, 246, 255, 0.42)',
    sunHalo: 'rgba(116, 206, 248, 0.24)',
    rayTop: 'rgba(202, 242, 255, 0.16)',
    rayMid: 'rgba(110, 232, 188, 0.07)',
    beamA: 'rgba(128, 255, 198, 0.20)',
    beamB: 'rgba(162, 228, 255, 0.20)',
    starsMul: 0.65,
    beamsMul: 0.5,
  },
};

export class LivingEnvironmentFX {
  /**
   * @param {{
   *   skyCanvas: HTMLCanvasElement,
   *   cityCanvas: HTMLCanvasElement,
   *   streetCanvas: HTMLCanvasElement,
   *   frontCanvas: HTMLCanvasElement,
   *   titanCanvases: {
   *     tortoise: HTMLCanvasElement,
   *     hydra: HTMLCanvasElement,
   *     mantis: HTMLCanvasElement,
   *     yeti: HTMLCanvasElement
   *   }
   * }} opts
   */
  constructor(opts) {
    for (const c of [opts.skyCanvas, opts.cityCanvas, opts.streetCanvas, opts.frontCanvas]) {
      c.width = FX_W;
      c.height = FX_H;
    }
    this.sctx = opts.skyCanvas.getContext('2d');
    this.cctx = opts.cityCanvas.getContext('2d');
    this.stctx = opts.streetCanvas.getContext('2d');
    this.fctx = opts.frontCanvas.getContext('2d');
    this.titans = opts.titanCanvases;
    /** @type {string} */
    this.arenaId = 'downtown_bayfront';
    /** @type {string} */
    this.focusedTitan = 'sandwich_tortoise';
    /** @type {string} */
    this._sunGradMood = '';
    /** @type {CanvasGradient | null} */
    this._sunGrad = null;

    /** @type {Array<{ x: number, y: number, r: number, maxR: number, color: string }>} */
    this.ripples = [];
    /** @type {Array<{ x: number, y: number, vx: number, vy: number, ph: number, life: number }>} */
    this.birds = [];
    this._birdRespawnT = 10;
    this.spawnStartledBirds(295, 168, 6);

    this.moodSprites = Array.from({ length: 20 }, (_, i) => ({
      x: (i * 32 + Math.random() * 18) % FX_W,
      y: Math.random() * 230,
      spd: 8 + (i % 5) * 2.6,
      ph: i * 0.85,
    }));

    this.particles = Array.from({ length: PARTICLE_COUNT }, (_, i) =>
      this._resetParticle(
        {
          kind: i % 4,
          baseKind: i % 4,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          life: 0,
          maxLife: 1,
          ph: Math.random() * 6.28,
          cMain: '#ffd24c',
          cSub: '#ff8a24',
        },
        true
      )
    );
  }

  /** @param {string} arenaId */
  setArenaMood(arenaId) {
    const next = ARENA_MOODS[arenaId] ? arenaId : 'downtown_bayfront';
    const changed = next !== this.arenaId;
    this.arenaId = next;
    if (changed && this.particles) {
      for (let i = 0; i < this.particles.length; i++) {
        this.particles[i].kind = this.particles[i].baseKind ?? i % 4;
        this._resetParticle(this.particles[i], true);
      }
    }
  }

  /** @param {string} id */
  setFocusedTitan(id) {
    this.focusedTitan = id || 'sandwich_tortoise';
  }

  /** Trigger wet-boulevard puddle ripple rings and scatter a distant rooftop bird flock! */
  triggerStompShock() {
    this.ripples.push(
      { x: 152, y: 306, r: 3, maxR: 46, color: '#ffd875' },
      { x: 256, y: 288, r: 3, maxR: 38, color: '#d8a2ff' },
      { x: 462, y: 304, r: 3, maxR: 42, color: '#9ee8ff' }
    );
    if (this.ripples.length > 12) this.ripples.splice(0, this.ripples.length - 12);
    this.spawnStartledBirds(235 + Math.random() * 170, 155 + Math.random() * 24, 6);
  }

  /** @param {number} ox @param {number} oy @param {number} count */
  spawnStartledBirds(ox, oy, count) {
    const dir = ox < 320 ? 1 : -1;
    for (let i = 0; i < count; i++) {
      if (this.birds.length >= 18) this.birds.shift();
      this.birds.push({
        x: ox + (Math.random() - 0.5) * 28,
        y: oy + (Math.random() - 0.5) * 12,
        vx: dir * (22 + Math.random() * 18),
        vy: -(13 + Math.random() * 14),
        ph: Math.random() * 6.28,
        life: 0,
      });
    }
  }

  /** @param {any} p @param {boolean} [initial=false] */
  _resetParticle(p, initial = false) {
    const aid = this.arenaId;
    if (aid === 'green_ark_blastgates') {
      p.kind = 2;
      p.x = initial ? Math.random() * FX_W : FX_W + 6;
      p.y = initial ? Math.random() * FX_H : Math.random() * 210;
      p.vx = -(24 + Math.random() * 28);
      p.vy = 14 + Math.random() * 18;
      p.cMain = '#ffffff';
      p.cSub = '#9ee2ff';
      p.maxLife = 2.6 + Math.random() * 2.4;
    } else if (aid === 'capital_processing_citadel') {
      p.kind = 0;
      p.x = Math.random() * FX_W;
      p.y = initial ? Math.random() * FX_H : FX_H + 4;
      p.vx = 4 + Math.random() * 14;
      p.vy = -(22 + Math.random() * 26);
      p.cMain = '#ffdf78';
      p.cSub = '#ff6820';
      p.maxLife = 1.6 + Math.random() * 1.8;
    } else if (aid === 'subterranean_hatchery') {
      p.kind = 3;
      p.x = Math.random() * FX_W;
      p.y = initial ? Math.random() * FX_H : FX_H + 4;
      p.vx = (Math.random() - 0.5) * 14;
      p.vy = -(10 + Math.random() * 14);
      p.cMain = '#9effc8';
      p.cSub = '#46e28e';
      p.maxLife = 3.2 + Math.random() * 2.4;
    } else if (aid === 'wasteland_ark_railyard') {
      p.kind = p.kind % 2 === 0 ? 0 : 3;
      p.x = initial ? Math.random() * FX_W : -8;
      p.y = Math.random() * 280;
      p.vx = 18 + Math.random() * 22;
      p.vy = 4 + Math.random() * 10;
      p.cMain = p.kind === 0 ? '#ff9642' : 'rgba(182, 174, 168, 0.55)';
      p.cSub = p.kind === 0 ? '#ff5c1e' : 'rgba(122, 116, 114, 0.4)';
      p.maxLife = 2.8 + Math.random() * 2.4;
    } else if (aid === 'coastal_agro_port' || aid === 'dmz_strait_bridge') {
      p.kind = 4;
      p.x = Math.random() * FX_W;
      p.y = initial ? Math.random() * FX_H : -10;
      p.vx = -(36 + Math.random() * 24);
      p.vy = 165 + Math.random() * 55;
      p.cMain = '#cceaff';
      p.cSub = '#6eb4e2';
      p.maxLife = 1.6 + Math.random() * 0.9;
    } else if (aid === 'lantern_market') {
      p.kind = 0;
      p.x = Math.random() * FX_W;
      p.y = initial ? Math.random() * FX_H : FX_H + 4;
      p.vx = 3 + Math.random() * 10;
      p.vy = -(16 + Math.random() * 18);
      p.cMain = '#fff0a4';
      p.cSub = '#ff8a36';
      p.maxLife = 2.4 + Math.random() * 2.0;
    } else if (p.kind === 0) {
      // Tapered warm ember streaks rising from left molten-butter boulevard cracks
      p.x = 42 + Math.random() * 148;
      p.y = initial ? 185 + Math.random() * 155 : 285 + Math.random() * 56;
      p.vx = 7 + Math.random() * 13;
      p.vy = -(18 + Math.random() * 24);
      p.cMain = '#fff2a6';
      p.cSub = '#ff8824';
      p.maxLife = 1.6 + Math.random() * 1.8;
    } else if (p.kind === 1) {
      // Shaped 3px tumbling mint-leaf / blossom-petal silhouettes in the upper-mid breeze
      const isEden = aid === 'eden_domes';
      p.x = initial ? Math.random() * FX_W : -10;
      p.y = 55 + Math.random() * 210;
      p.vx = 22 + Math.random() * 22;
      p.vy = -2 + Math.random() * 8;
      p.cMain = isEden ? '#ffd0e6' : '#74f29c';
      p.cSub = isEden ? '#ff94c2' : '#2ea866';
      p.maxLife = 5.5 + Math.random() * 3.5;
    } else if (p.kind === 2) {
      // Delicate cryo-frost vapor motes near Glacier Parfait on the right plaza
      p.x = 445 + Math.random() * 175;
      p.y = initial ? 130 + Math.random() * 195 : 155 + Math.random() * 170;
      p.vx = -(15 + Math.random() * 22);
      p.vy = -5 + Math.random() * 12;
      p.cMain = '#efffff';
      p.cSub = '#74dcff';
      p.maxLife = 1.5 + Math.random() * 1.8;
    } else {
      // Subtle atmospheric sunset dust motes
      p.x = Math.random() * FX_W;
      p.y = initial ? Math.random() * FX_H : FX_H + 4;
      p.vx = 4 + Math.random() * 8;
      p.vy = -(7 + Math.random() * 10);
      p.cMain = 'rgba(255, 228, 156, 0.36)';
      p.cSub = 'rgba(232, 168, 255, 0.24)';
      p.maxLife = 3.6 + Math.random() * 2.8;
    }
    p.life = initial ? Math.random() * p.maxLife : 0;
    return p;
  }

  /**
   * Draw subtle water-rippled reflections of all 4 animated Titans onto the wet rain-slicked boulevard.
   * @param {CanvasRenderingContext2D} stctx
   * @param {number} t
   */
  /**
   * Draw vertically mirrored puddle reflections beneath each Kaiju onto the street canvas.
   * @param {CanvasRenderingContext2D} stctx
   * @param {number} t
   * @param {number} [mantisNormX=0]
   */
  _drawWetTitanReflections(stctx, t, mantisNormX = 0) {
    stctx.imageSmoothingEnabled = false;
    /** @type {Array<{ id: string, cvs: HTMLCanvasElement, x: number, footY: number, w: number, reflH: number, alpha: number }>} */
    const placements = [
      { id: 'sandwich_tortoise', cvs: this.titans.tortoise, x: 8, footY: 315, w: 170, reflH: 38, alpha: 0.19 },
      { id: 'boba_basilisk', cvs: this.titans.hydra, x: 132, footY: 309, w: 162, reflH: 38, alpha: 0.19 },
      { id: 'melon_mint_mantis', cvs: this.titans.mantis, x: 298 + mantisNormX * 13, footY: 274, w: 122, reflH: 28, alpha: 0.11 },
      { id: 'yogurt_yeti', cvs: this.titans.yeti, x: 454, footY: 315, w: 176, reflH: 38, alpha: 0.19 },
    ];

    const dryOrAsh =
      this.arenaId === 'green_ark_blastgates' ||
      this.arenaId === 'wasteland_ark_railyard' ||
      this.arenaId === 'atoll_proving_ground' ||
      this.arenaId === 'capital_processing_citadel';
    const reflMul = dryOrAsh ? 0.35 : 1.0;

    const slices = 10;
    for (let p = 0; p < placements.length; p++) {
      const pl = placements[p];
      const cw = pl.cvs.width;
      const ch = pl.cvs.height;
      if (cw < 32 || ch < 32) continue;

      const sliceOutH = pl.reflH / slices;
      const srcRegionH = ch * 0.58;
      const srcBottom = ch * 0.985;
      const focusBoost = this.focusedTitan === pl.id ? 1.28 : 1.0;

      for (let s = 0; s < slices; s++) {
        const frac0 = s / slices;
        const frac1 = (s + 1) / slices;
        const sy = Math.max(0, Math.round(srcBottom - frac1 * srcRegionH));
        const sh = Math.max(1, Math.round((frac1 - frac0) * srcRegionH));
        const dy = Math.round(pl.footY + frac0 * pl.reflH);
        const dh = Math.max(2, Math.ceil(sliceOutH));
        const rippleX = Math.round(Math.sin(t * 4.2 + s * 0.95 + p * 1.7) * (1.0 + frac0 * 3.0));

        stctx.globalAlpha = pl.alpha * focusBoost * reflMul * (1 - frac0 * 0.9);
        stctx.save();
        stctx.translate(0, dy + dh);
        stctx.scale(1, -1);
        stctx.drawImage(pl.cvs, 0, sy, cw, sh, pl.x + rippleX, 0, pl.w, dh);
        stctx.restore();
      }
    }
    // Soft water-rippled focused-Titan elemental puddle underglow on the wet boulevard!
    /** @type {Record<string, [number, number, string]>} */
    const GLOW = {
      sandwich_tortoise: [96, 326, 'rgba(255, 198, 72, 0.24)'],
      boba_basilisk: [218, 322, 'rgba(202, 128, 255, 0.24)'],
      melon_mint_mantis: [362, 298, 'rgba(104, 255, 166, 0.20)'],
      yogurt_yeti: [542, 326, 'rgba(120, 232, 255, 0.24)'],
    };
    const g = GLOW[this.focusedTitan];
    if (g) {
      const pulse = 0.85 + 0.15 * Math.sin(t * 3.4);
      const gr = stctx.createRadialGradient(g[0], g[1], 6, g[0], g[1], 72 * pulse);
      gr.addColorStop(0, g[2]);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      stctx.globalAlpha = reflMul;
      stctx.fillStyle = gr;
      stctx.fillRect(g[0] - 80, g[1] - 26, 160, 52);
      stctx.globalAlpha = 1;
    }
    stctx.globalAlpha = 1;
  }

  /** @param {number} dt @param {number} t @param {number} [mantisNormX=0] */
  render(dt, t, mantisNormX = 0) {
    const sctx = this.sctx;
    const cctx = this.cctx;
    const stctx = this.stctx;
    const fctx = this.fctx;
    if (!sctx || !cctx || !stctx || !fctx) return;

    const mood = ARENA_MOODS[this.arenaId] || ARENA_MOODS.downtown_bayfront;

    sctx.clearRect(0, 0, FX_W, FX_H);
    cctx.clearRect(0, 0, FX_W, FX_H);
    stctx.clearRect(0, 0, FX_W, FX_H);
    fctx.clearRect(0, 0, FX_W, FX_H);

    // ---- 1. SKY CANVAS: Horizon Sunbloom Behind the Distant Bridge, Stars & Festival Lanterns ----
    if (this._sunGradMood !== this.arenaId || !this._sunGrad) {
      const sg = sctx.createRadialGradient(320, 178, 8, 320, 178, 168);
      sg.addColorStop(0, mood.sunCore);
      sg.addColorStop(0.5, mood.sunHalo);
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      this._sunGrad = sg;
      this._sunGradMood = this.arenaId;
    }
    sctx.fillStyle = this._sunGrad;
    sctx.fillRect(120, 32, 400, 210);

    if (mood.starsMul > 0.25) {
      for (let i = 0; i < STARS.length; i++) {
        const [sx, sy, ph] = STARS[i];
        const tw = Math.sin(t * 2.5 + ph);
        if (tw > 0.1 - mood.starsMul * 0.25) {
          sctx.fillStyle = tw > 0.68 ? '#fffdf0' : 'rgba(238, 226, 255, 0.65)';
          sctx.fillRect(sx, sy, tw > 0.85 ? 2 : 1, 1);
        }
      }
    }

    // Subtle distant searchlight beams rising from behind the harbor towers
    sctx.save();
    sctx.globalAlpha = mood.beamsMul ?? 1.0;
    for (let b = 0; b < 2; b++) {
      const bx = b === 0 ? 228 : 412;
      const by = 212;
      const ang = -Math.PI * 0.5 + Math.sin(t * (0.38 + b * 0.15) + b * 2.1) * 0.42;
      const ex = bx + Math.cos(ang) * 260;
      const ey = by + Math.sin(ang) * 260;
      const grad = sctx.createLinearGradient(bx, by, ex, ey);
      grad.addColorStop(0, b === 0 ? mood.beamA : mood.beamB);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      sctx.fillStyle = grad;
      sctx.beginPath();
      sctx.moveTo(bx - 3, by);
      sctx.lineTo(ex - 28, ey);
      sctx.lineTo(ex + 28, ey);
      sctx.lineTo(bx + 3, by);
      sctx.closePath();
      sctx.fill();
    }
    sctx.restore();

    if (this.arenaId === 'lantern_market') {
      for (let i = 0; i < this.moodSprites.length; i++) {
        const ms = this.moodSprites[i];
        ms.y -= ms.spd * dt;
        if (ms.y < -12) {
          ms.y = 225;
          ms.x = (ms.x + 67) % FX_W;
        }
        const lx = Math.round(ms.x + Math.sin(t * 1.3 + ms.ph) * 7);
        const ly = Math.round(ms.y);
        sctx.fillStyle = 'rgba(255, 146, 52, 0.22)';
        sctx.fillRect(lx - 2, ly - 2, 7, 9);
        sctx.fillStyle = '#4a1814';
        sctx.fillRect(lx, ly - 1, 3, 1);
        sctx.fillStyle = '#ff6e24';
        sctx.fillRect(lx, ly, 3, 4);
        sctx.fillStyle = '#fff5b8';
        sctx.fillRect(lx + 1, ly + 1, 1, 2);
      }
    } else if (this.arenaId === 'green_ark_blastgates' || this.arenaId === 'coastal_agro_port' || this.arenaId === 'dmz_strait_bridge') {
      const isRain = this.arenaId !== 'green_ark_blastgates';
      for (let i = 0; i < this.moodSprites.length; i++) {
        const ms = this.moodSprites[i];
        ms.y += ms.spd * (isRain ? 9.5 : 2.1) * dt;
        ms.x -= ms.spd * (isRain ? 2.4 : 0.8) * dt;
        if (ms.y > 235) { ms.y = -8; ms.x = (ms.x + 113) % FX_W; }
        if (ms.x < -8) ms.x += FX_W + 8;
        sctx.fillStyle = isRain ? 'rgba(176, 224, 255, 0.42)' : 'rgba(232, 248, 255, 0.72)';
        sctx.fillRect(ms.x | 0, ms.y | 0, isRain ? 1 : 2, isRain ? 8 : 2);
      }
    } else if (this.arenaId === 'eden_domes' || this.arenaId === 'subterranean_hatchery' || this.arenaId === 'capital_processing_citadel') {
      const isFire = this.arenaId === 'capital_processing_citadel';
      for (let i = 0; i < this.moodSprites.length; i++) {
        const ms = this.moodSprites[i];
        ms.y -= ms.spd * (isFire ? 2.2 : 1.1) * dt;
        if (ms.y < -10) { ms.y = 225; ms.x = (ms.x + 89) % FX_W; }
        const lx = Math.round(ms.x + Math.sin(t * 2.0 + ms.ph) * 8);
        sctx.fillStyle = isFire ? 'rgba(255, 148, 56, 0.68)' : 'rgba(116, 255, 184, 0.58)';
        sctx.fillRect(lx, ms.y | 0, 2, 2);
      }
    } else if (this.arenaId === 'wasteland_ark_railyard') {
      for (let i = 0; i < this.moodSprites.length; i++) {
        const ms = this.moodSprites[i];
        ms.y += ms.spd * 1.4 * dt;
        ms.x += ms.spd * 2.2 * dt;
        if (ms.y > 235) { ms.y = -8; ms.x = (ms.x + 73) % FX_W; }
        if (ms.x > FX_W + 8) ms.x = -6;
        sctx.fillStyle = i % 3 === 0 ? 'rgba(255, 138, 54, 0.72)' : 'rgba(164, 158, 152, 0.45)';
        sctx.fillRect(ms.x | 0, ms.y | 0, i % 3 === 0 ? 3 : 2, 1);
      }
    } else if (this.arenaId === 'atoll_proving_ground') {
      for (let i = 0; i < this.moodSprites.length; i++) {
        const ms = this.moodSprites[i];
        ms.x += ms.spd * 1.6 * dt;
        ms.y += Math.sin(t * 1.8 + ms.ph) * 14 * dt;
        if (ms.x > FX_W + 8) { ms.x = -6; ms.y = (ms.y + 53) % 210; }
        sctx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 148, 0.48)' : 'rgba(156, 234, 255, 0.42)';
        sctx.fillRect(ms.x | 0, ms.y | 0, 2, 2);
      }
    } else {
      // Downtown Bayfront & Harbor Pier golden-dusk pollen & harbour beacon motes
      for (let i = 0; i < this.moodSprites.length; i++) {
        const ms = this.moodSprites[i];
        ms.y -= ms.spd * 0.75 * dt;
        ms.x += Math.sin(t * 1.1 + ms.ph) * 10 * dt;
        if (ms.y < -8) { ms.y = 220; ms.x = (ms.x + 97) % FX_W; }
        sctx.fillStyle = i % 3 === 0 ? 'rgba(136, 222, 255, 0.45)' : 'rgba(255, 214, 138, 0.52)';
        sctx.fillRect(ms.x | 0, ms.y | 0, 2, 2);
      }
    }

    // ---- 2. CITY CANVAS: Soft Diagonal Crepuscular Sunbeams & Distant Bird Silhouettes ----
    cctx.save();
    for (let r = 0; r < 3; r++) {
      const rx = 130 + r * 145 + Math.sin(t * 0.3 + r) * 18;
      const grad = cctx.createLinearGradient(rx, 0, rx + 95, 260);
      grad.addColorStop(0, mood.rayTop);
      grad.addColorStop(0.68, mood.rayMid);
      grad.addColorStop(1, 'rgba(255, 152, 108, 0)');
      cctx.fillStyle = grad;
      cctx.beginPath();
      cctx.moveTo(rx, 0);
      cctx.lineTo(rx + 48, 0);
      cctx.lineTo(rx + 148, 260);
      cctx.lineTo(rx + 82, 260);
      cctx.closePath();
      cctx.fill();
    }
    cctx.restore();

    if (this.birds.length === 0) {
      this._birdRespawnT -= dt;
      if (this._birdRespawnT <= 0) {
        this._birdRespawnT = 14 + Math.random() * 8;
        this.spawnStartledBirds(140 + Math.random() * 360, 154 + Math.random() * 26, 4);
      }
    }
    const birdCol =
      this.arenaId === 'subterranean_hatchery' || this.arenaId === 'eden_domes'
        ? '#8ed6cc'
        : this.arenaId === 'downtown_bayfront' || this.arenaId === 'harbor_pier' || this.arenaId === 'capital_processing_citadel' || this.arenaId === 'wasteland_ark_railyard'
          ? '#d8a878'
          : '#281a3b';
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      b.life += dt;
      b.x += b.vx * dt;
      b.y += (b.vy + Math.sin(t * 5.8 + b.ph) * 4) * dt;
      if (b.life > 6.5 || b.y < -10 || b.x < -15 || b.x > FX_W + 15) {
        this.birds.splice(i, 1);
        continue;
      }
      const bx = b.x | 0;
      const by = b.y | 0;
      const wingUp = Math.sin(t * 16 + b.ph) > 0;
      cctx.fillStyle = birdCol;
      cctx.fillRect(bx, by, 2, 1);
      cctx.fillRect(bx - 1, wingUp ? by - 1 : by + 1, 1, 1);
      cctx.fillRect(bx + 2, wingUp ? by - 1 : by + 1, 1, 1);
    }

    // ---- 3. STREET CANVAS: Real Water-Mirrored Titan Reflections & Stomp Puddle Ripples ----
    this._drawWetTitanReflections(stctx, t, mantisNormX);

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += dt * 42;
      if (rp.r >= rp.maxR) {
        this.ripples.splice(i, 1);
        continue;
      }
      stctx.globalAlpha = (1 - rp.r / rp.maxR) * 0.65;
      stctx.fillStyle = rp.color;
      const rx = rp.r;
      const ry = rp.r * 0.28;
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        stctx.fillRect((rp.x + Math.cos(ang) * rx) | 0, (rp.y + Math.sin(ang) * ry) | 0, 2, 1);
      }
    }
    stctx.globalAlpha = 1;

    // ---- 4. SHAPED MULTI-PIXEL MICRO-SPRITE PARTICLES (No Raw Confetti Squares!) ----
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this._resetParticle(p, false);
        continue;
      }

      if (p.kind === 1) {
        p.x += p.vx * dt;
        p.y += (p.vy + Math.sin(t * 3.8 + p.ph) * 8) * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      const ix = p.x | 0;
      const iy = p.y | 0;
      if (ix < -8 || ix > FX_W + 8 || iy < -8 || iy > FX_H + 8) continue;

      const lifeRatio = p.life / p.maxLife;
      const alpha = lifeRatio < 0.16 ? lifeRatio / 0.16 : 1 - (lifeRatio - 0.16) / 0.84;
      fctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.86));

      if (p.kind === 0) {
        // Tapered 2-pixel ember streak (bright tip + warm trailing tail)
        fctx.fillStyle = p.cMain;
        fctx.fillRect(ix, iy, 1, 1);
        fctx.fillStyle = p.cSub;
        fctx.fillRect(ix, iy + 1, 1, 2);
      } else if (p.kind === 1) {
        // Shaped 3-pixel tumbling leaf / petal silhouette
        const flip = Math.sin(t * 7 + p.ph) > 0;
        fctx.fillStyle = p.cMain;
        fctx.fillRect(ix, iy, 2, 1);
        fctx.fillStyle = p.cSub;
        fctx.fillRect(flip ? ix + 1 : ix - 1, iy + 1, 2, 1);
      } else if (p.kind === 2) {
        // Delicate frost diamond mote
        fctx.fillStyle = p.cMain;
        fctx.fillRect(ix, iy, 1, 1);
        fctx.fillStyle = p.cSub;
        fctx.fillRect(ix + 1, iy, 1, 1);
      } else if (p.kind === 4) {
        fctx.fillStyle = p.cMain;
        fctx.fillRect(ix, iy, 1, 3);
        fctx.fillStyle = p.cSub;
        fctx.fillRect(ix + 1, iy - 3, 1, 3);
      } else {
        // Soft 2px atmospheric dust glint
        fctx.fillStyle = p.cMain;
        fctx.fillRect(ix, iy, 2, 1);
      }
    }
    fctx.globalAlpha = 1;
  }
}
