// @ts-check
/**
 * Subtle, Weighty 60-144 FPS Living-Portrait Kaiju Animator (`src/ui/title-puppet.js`).
 * Restricts every Food-Animal Titan strictly to its subtle, same-topology breathing frames
 * (`<= 4-10px` gentle micro-motion; zero arm/hand relocations, zero mouth open/shut flapping,
 * zero sudden emote cel snaps), interpolated continuously at 60-144 FPS via `SharedFlowMorphGL`:
 *  - Banquet Shell (`tortoise`) : `f0 <-> f1 <-> f2` (8.4s slow heavy neck, sandwich & tail breath; closed grin throughout)
 *  - Taro Hydra (`hydra`)       : `f0 <-> f1 <-> f2 <-> f3` (7.8s calm 3-head serpentine weave & tail curl; fixed claw poise)
 *  - Glacier Parfait (`yeti`)   : `f1 <-> f2` (7.6s subtle chest/shoulder breath; hands stay locked in wide brawler stance)
 *  - Melon-Grove Reaper (`mantis`): `f0 <-> f1 <-> f2 <-> f3` (7.2s subtle hovering poise & head tilt; fixed open scythe guard)
 */
import { getSharedFlowMorphGL } from './title-flow-gl.js';

export const SHEET_CELL = 480;
export const SHEET_FRAMES = 8;

/** @typedef {'tortoise' | 'yeti' | 'hydra' | 'mantis'} PuppetKind */

/** @type {Record<PuppetKind, number>} */
const PORTRAIT_REF_FRAME = {
  tortoise: 4,
  hydra: 2,
  yeti: 1,
  mantis: 0,
};

/** @type {Record<PuppetKind, [number, number, number, number]>} */
const PORTRAIT_CROPS = {
  tortoise: [0.24, 0.25, 0.72, 0.52],
  yeti: [0.20, 0.11, 0.46, 0.46],
  hydra: [0.40, 0.08, 0.58, 0.50],
  mantis: [0.18, 0.05, 0.54, 0.50],
};

/**
 * Subtle, zero-limb-jump living-portrait frame range `[min .. max]` per Kaiju.
 * @type {Record<PuppetKind, { min: number, max: number }>}
 */
const SUBTLE_IDLE_RANGE = {
  tortoise: { min: 0, max: 2 },
  hydra: { min: 0, max: 3 },
  yeti: { min: 1, max: 2 },
  mantis: { min: 0, max: 3 },
};

/**
 * Baked bilateral optical-flow transition pairs per Kaiju (matches `flow-*.png` tile order 1:1).
 * @type {Record<PuppetKind, Array<[number, number]>>}
 */
const FLOW_PAIRS = {
  tortoise: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [5, 7]],
  hydra: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [2, 4]],
  yeti: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [4, 6]],
  mantis: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [4, 5]],
};

/**
 * Slow, colossal 150m-Kaiju full breath cycle periods (seconds for `min -> max -> min`).
 * @type {Record<PuppetKind, number>}
 */
const BREATH_PERIOD = {
  tortoise: 8.40,
  hydra: 7.80,
  yeti: 7.60,
  mantis: 7.20,
};

export class PixelPuppet {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {string} sheetUrl
   * @param {PuppetKind} kind
   * @param {{ onStomp?: () => void, flowUrl?: string }} [hooks]
   */
  constructor(canvas, sheetUrl, kind, hooks = {}) {
    this.canvas = canvas;
    this.kind = kind;
    this.hooks = hooks;
    this.ready = false;
    this.settled = false;
    this.w = SHEET_CELL;
    this.h = SHEET_CELL;

    const range = SUBTLE_IDLE_RANGE[kind];
    this.frameIdx = range.min;
    this.frameA = range.min;
    this.frameB = Math.min(range.max, range.min + 1);
    this.morphU = 0;
    this.breathValue = 0;

    /** @type {CanvasRenderingContext2D | null} */
    this.ctx = null;
    /** @type {HTMLCanvasElement[]} */
    this.frameCanvases = [];
    this._frameCount = 0;
    /** @type {HTMLCanvasElement | null} */
    this._portraitCache = null;
    /** @type {HTMLCanvasElement | null} */
    this._footShadowCanvas = null;
    /** @type {import('./title-flow-gl.js').FlowGpuHandle | null} */
    this.gpuHandle = null;

    /** @type {Map<string, { tileFwd: number, tileBwd: number }>} */
    this._pairLookup = new Map();
    const pairs = FLOW_PAIRS[kind];
    for (let i = 0; i < pairs.length; i++) {
      const [a, b] = pairs[i];
      this._pairLookup.set(`${a}->${b}`, { tileFwd: i * 2, tileBwd: i * 2 + 1 });
      this._pairLookup.set(`${b}->${a}`, { tileFwd: i * 2 + 1, tileBwd: i * 2 });
    }

    const halfSpan = (range.max - range.min) * 0.5;
    this.breathTheta =
      kind === 'tortoise' ? 0.40 : kind === 'hydra' ? 2.00 : kind === 'mantis' ? 3.55 : 5.10;
    this.splinePos = range.min + halfSpan * (1 - Math.cos(this.breathTheta));

    this.emoteDur = 1.60;
    this.emoteTimer = 0;
    /** @type {HTMLCanvasElement | null} */
    this.portraitCanvas = null;

    const flowUrl = hooks.flowUrl || sheetUrl.replace('sheet-', 'flow-');
    this._loadAssets(sheetUrl, flowUrl);
  }

  /**
   * @param {string} sheetUrl
   * @param {string} flowUrl
   */
  _loadAssets(sheetUrl, flowUrl) {
    /** @param {string} src */
    const loadImg = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    Promise.all([loadImg(sheetUrl), loadImg(flowUrl).catch(() => null)])
      .then(([sheetImg, flowImg]) => {
        this._initFromAssets(sheetImg, flowImg);
      })
      .catch(() => {
        this.settled = true;
      });
  }

  /** Trigger a subtle, weighty focus breath swell when selecting this Titan (no abrupt pose/hand jumps). */
  triggerEmote() {
    this.emoteTimer = 0.001;
  }

  get emoteProgress() {
    return this.emoteTimer > 0 ? Math.min(1, this.emoteTimer / this.emoteDur) : 0;
  }

  get emoteEnvelope() {
    const p = this.emoteProgress;
    return p <= 0 ? 0 : Math.sin(p * Math.PI);
  }

  /** @param {HTMLCanvasElement | null} pCanvas */
  bindPortrait(pCanvas) {
    this.portraitCanvas = pCanvas;
    if (this._portraitCache && pCanvas) this._drawPortrait();
  }

  _drawPortrait() {
    const pc = this.portraitCanvas;
    const cache = this._portraitCache;
    if (!pc || !cache) return;
    pc.width = 48;
    pc.height = 48;
    const pctx = pc.getContext('2d');
    if (!pctx) return;
    pctx.imageSmoothingEnabled = false;
    pctx.clearRect(0, 0, 48, 48);
    pctx.drawImage(cache, 0, 0);
  }

  /** @param {HTMLCanvasElement} refCv */
  _cachePortraitFromCanvas(refCv) {
    const cache = document.createElement('canvas');
    cache.width = 48;
    cache.height = 48;
    const pctx = cache.getContext('2d');
    if (pctx) {
      pctx.imageSmoothingEnabled = false;
      const [cx, cy, cw, ch] = PORTRAIT_CROPS[this.kind];
      const fw = refCv.width;
      const fh = refCv.height;
      pctx.drawImage(refCv, Math.round(cx * fw), Math.round(cy * fh), Math.round(cw * fw), Math.round(ch * fh), 1, 2, 46, 46);
    }
    this._portraitCache = cache;
    if (this.portraitCanvas) this._drawPortrait();
  }

  /**
   * Time-sliced atmospheric lighting on ONLY active Title-Screen frames (`range.min..max` + portrait frame),
   * avoiding synchronous 32-frame main-thread stalls and 32 retained 480x480 DOM canvases.
   * @param {HTMLImageElement} sheetImg
   * @param {HTMLImageElement | null} flowImg
   */
  _initFromAssets(sheetImg, flowImg) {
    const cellH = Math.max(64, sheetImg.naturalHeight);
    const count = Math.max(1, Math.round(sheetImg.naturalWidth / cellH));
    const cellW = Math.round(sheetImg.naturalWidth / count);

    this.w = cellW;
    this.h = cellH;
    this._frameCount = count;
    this.canvas.width = cellW;
    this.canvas.height = cellH;

    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;

    this._bakeGroundedFootShadows();

    const range = SUBTLE_IDLE_RANGE[this.kind];
    const refIdx = Math.min(count - 1, PORTRAIT_REF_FRAME[this.kind] || 0);
    /** @type {number[]} */
    const neededFrames = [];
    for (let i = range.min; i <= Math.min(count - 1, range.max); i++) neededFrames.push(i);
    if (!neededFrames.includes(refIdx)) neededFrames.push(refIdx);

    const flowGL = flowImg ? getSharedFlowMorphGL() : null;
    const useGpu = Boolean(flowImg && flowGL?.available);
    const litSheet = useGpu ? document.createElement('canvas') : null;
    if (litSheet) {
      litSheet.width = cellW * count;
      litSheet.height = cellH;
    }
    const lctx = litSheet ? litSheet.getContext('2d') : null;

    const scratchCv = document.createElement('canvas');
    scratchCv.width = cellW;
    scratchCv.height = cellH;
    const sctx = scratchCv.getContext('2d', { willReadFrequently: true });
    const alphaBuf = new Uint8Array(cellW * cellH);

    this.frameCanvases = new Array(count);
    let cursor = 0;

    const processSlice = () => {
      const sliceStart = performance.now();
      while (cursor < neededFrames.length) {
        const i = neededFrames[cursor++];
        if (sctx) {
          sctx.imageSmoothingEnabled = false;
          sctx.clearRect(0, 0, cellW, cellH);
          sctx.drawImage(sheetImg, i * cellW, 0, cellW, cellH, 0, 0, cellW, cellH);
          const id = sctx.getImageData(0, 0, cellW, cellH);
          this._applyAtmosphericLighting(id.data, cellW, cellH, alphaBuf);
          sctx.putImageData(id, 0, 0);
          if (lctx) lctx.drawImage(scratchCv, i * cellW, 0);
          if (i === refIdx) this._cachePortraitFromCanvas(scratchCv);
          if (!useGpu) {
            const fc = document.createElement('canvas');
            fc.width = cellW;
            fc.height = cellH;
            const fctx = fc.getContext('2d');
            if (fctx) {
              fctx.imageSmoothingEnabled = false;
              fctx.drawImage(scratchCv, 0, 0);
            }
            this.frameCanvases[i] = fc;
          }
        }
        if (cursor < neededFrames.length && performance.now() - sliceStart >= 6) {
          setTimeout(processSlice, 0);
          return;
        }
      }

      scratchCv.width = 0;
      scratchCv.height = 0;
      if (useGpu && flowImg && litSheet && flowGL) {
        this.gpuHandle = flowGL.uploadPuppet(litSheet, flowImg, count, FLOW_PAIRS[this.kind].length);
        litSheet.width = 0;
        litSheet.height = 0;
      }

      this.ready = true;
      this.settled = true;
      this.render(0, 1 / 60, 1, false);
    };

    processSlice();
  }

  dispose() {
    if (this.gpuHandle) {
      const gl = getSharedFlowMorphGL().gl;
      if (gl) {
        gl.deleteTexture(this.gpuHandle.sheetTex);
        gl.deleteTexture(this.gpuHandle.flowTex);
      }
      this.gpuHandle = null;
    }
    if (this._footShadowCanvas) {
      this._footShadowCanvas.width = 0;
      this._footShadowCanvas.height = 0;
      this._footShadowCanvas = null;
    }
    if (this._portraitCache) {
      this._portraitCache.width = 0;
      this._portraitCache.height = 0;
      this._portraitCache = null;
    }
    for (const fc of this.frameCanvases) {
      if (fc) { fc.width = 0; fc.height = 0; }
    }
    this.frameCanvases = [];
  }

  /**
   * Advance subtle 60 FPS cosine living-portrait breath spline strictly inside `[min .. max]`.
   * @param {number} dt
   * @param {boolean} focused
   * @returns {{ a: number, b: number, u: number, breath: number }}
   */
  _stepSubtleBreath(dt, focused) {
    if (this.emoteTimer > 0) {
      this.emoteTimer += dt;
      if (this.emoteTimer >= this.emoteDur) this.emoteTimer = 0;
    }

    const maxIdx = Math.max(0, this._frameCount - 1);
    const range = SUBTLE_IDLE_RANGE[this.kind];
    const halfSpan = Math.max(0.5, (range.max - range.min) * 0.5);

    const tempo = focused ? 1.05 : 1.0;
    const omega = (Math.PI * 2 * tempo) / BREATH_PERIOD[this.kind];
    this.breathTheta = (this.breathTheta + omega * dt) % (Math.PI * 2);
    this.splinePos = range.min + halfSpan * (1 - Math.cos(this.breathTheta));

    const clamped = Math.max(range.min, Math.min(range.max - 0.0001, this.splinePos));
    const seg = Math.floor(clamped);
    const u = clamped - seg;
    const baseBreath = (this.splinePos - range.min) / halfSpan - 1.0;
    const focusBoost = this.emoteEnvelope * 0.45;
    return {
      a: Math.min(maxIdx, seg),
      b: Math.min(maxIdx, seg + 1),
      u,
      breath: baseBreath + focusBoost,
    };
  }

  /** Pre-bake static radial per-foot grounded contact shadows & base pearls once onto an offscreen canvas. */
  _bakeGroundedFootShadows() {
    if (this.kind === 'mantis') return;
    const W = this.w;
    const H = this.h;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    /**
     * @param {number} u @param {number} v @param {number} rw @param {number} rh @param {string} rimTint
     */
    const paintFootPad = (u, v, rw, rh, rimTint) => {
      const cx = u * W;
      const cy = v * H;
      const rx = Math.max(8, rw * W);
      const ry = Math.max(4, rh * H);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx * 1.15);
      grad.addColorStop(0, 'rgba(3, 2, 10, 0.88)');
      grad.addColorStop(0.55, 'rgba(7, 5, 18, 0.56)');
      grad.addColorStop(0.82, rimTint);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    if (this.kind === 'hydra') {
      paintFootPad(0.365, 0.986, 0.115, 0.018, 'rgba(176, 108, 245, 0.24)');
      paintFootPad(0.678, 0.946, 0.120, 0.018, 'rgba(176, 108, 245, 0.22)');
      const pearls = [
        [0.248, 0.982], [0.476, 0.988], [0.576, 0.952], [0.788, 0.948],
      ];
      for (let i = 0; i < pearls.length; i++) {
        const ix = (pearls[i][0] * W) | 0;
        const iy = (pearls[i][1] * H - 3) | 0;
        ctx.fillStyle = '#180618';
        ctx.fillRect(ix, iy, 5, 4);
        ctx.fillStyle = '#5e1a46';
        ctx.fillRect(ix + 1, iy + 1, 3, 2);
      }
    } else if (this.kind === 'tortoise') {
      paintFootPad(0.275, 0.986, 0.125, 0.018, 'rgba(255, 184, 56, 0.20)');
      paintFootPad(0.682, 0.964, 0.112, 0.017, 'rgba(255, 184, 56, 0.18)');
    } else if (this.kind === 'yeti') {
      paintFootPad(0.305, 0.986, 0.130, 0.018, 'rgba(126, 226, 255, 0.24)');
      paintFootPad(0.748, 0.986, 0.130, 0.018, 'rgba(126, 226, 255, 0.24)');
    }
    this._footShadowCanvas = cv;
  }

  /**
   * Blit cached grounded contact shadows & animate Hydra pearl glints (zero per-frame gradient allocations).
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} shimmerPhase
   */
  _drawGroundedFootShadows(ctx, shimmerPhase) {
    if (this._footShadowCanvas) ctx.drawImage(this._footShadowCanvas, 0, 0);
    if (this.kind !== 'hydra') return;
    const W = this.w;
    const H = this.h;
    const pearls = [
      [0.248, 0.982], [0.476, 0.988], [0.576, 0.952], [0.788, 0.948],
    ];
    ctx.fillStyle = '#f5d8ff';
    for (let i = 0; i < pearls.length; i++) {
      if (Math.sin(shimmerPhase * 1.1 + i * 1.7) > 0) {
        ctx.fillRect(((pearls[i][0] * W) | 0) + 1, ((pearls[i][1] * H - 3) | 0) + 1, 1, 1);
      }
    }
  }

  /**
   * Render continuous 60-144 FPS bilateral optical-flow morphed subtle Kaiju frame.
   * @param {number} t
   * @param {number} dt
   * @param {number} [_amp=1]
   * @param {boolean} [focused=false]
   */
  render(t, dt, _amp = 1, focused = false) {
    if (!this.ready || !this.ctx || this._frameCount === 0) return;

    const st = this._stepSubtleBreath(dt, focused);
    const damp = 1 - Math.exp(-7 * dt);
    this.breathValue += (st.breath - this.breathValue) * damp;

    this.frameA = st.a;
    this.frameB = st.b;
    this.morphU = st.u;
    this.frameIdx = st.u < 0.5 ? st.a : st.b;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.imageSmoothingEnabled = false;
    this._drawGroundedFootShadows(ctx, t);

    const pairInfo = this._pairLookup.get(`${st.a}->${st.b}`);
    if (this.gpuHandle && pairInfo) {
      const morphed = getSharedFlowMorphGL().renderMorph(
        this.gpuHandle,
        st.a,
        pairInfo.tileFwd,
        st.b,
        pairInfo.tileBwd,
        st.u
      );
      if (morphed) {
        ctx.drawImage(morphed, 0, 0);
        return;
      }
    }

    const fa = this.frameCanvases[st.a];
    const fb = this.frameCanvases[st.b];
    if (!fa || !fb) return;
    const s = st.u * st.u * (3 - 2 * st.u);
    ctx.globalAlpha = 1;
    ctx.drawImage(fa, 0, 0);
    ctx.globalAlpha = s;
    ctx.drawImage(fb, 0, 0);
    ctx.globalAlpha = 1;
  }

  /**
   * Bake directional golden-hour sunset inner rim-lighting (preserving crisp 1px dark outer pixel outlines)
   * and cool twilight-indigo underside bounce shadow so all 4 Titans sit inside one unified light field.
   * @param {Uint8ClampedArray} d
   * @param {number} W
   * @param {number} H
   * @param {Uint8Array} [alphaScratch]
   */
  _applyAtmosphericLighting(d, W, H, alphaScratch) {
    const sunDirX = this.kind === 'tortoise' || this.kind === 'hydra' ? 1 : -1;
    const total = W * H;
    const alpha = alphaScratch && alphaScratch.length === total ? alphaScratch : new Uint8Array(total);
    for (let i = 0, p = 3; i < total; i++, p += 4) alpha[i] = d[p] > 24 ? 1 : 0;

    const offSun1 = -2 * W + sunDirX * 2;
    const offSun2 = -3 * W + sunDirX * 3;
    const offTop = -2 * W;
    const shadeY0 = Math.floor(H * 0.75);
    const invShadeSpan = 1 / (H * 0.24);

    for (let y = 3; y < H - 3; y++) {
      const rowBase = y * W;
      const inShade = y > shadeY0;
      const shade = inShade ? Math.min(1, (y - shadeY0) * invShadeSpan) : 0;
      const dR = inShade ? Math.round(12 * shade) : 0;
      const dG = inShade ? Math.round(9 * shade) : 0;
      const dB = inShade ? Math.round(16 * shade) : 0;

      for (let x = 3; x < W - 3; x++) {
        const idx = rowBase + x;
        if (!alpha[idx]) continue;
        if (!alpha[idx - 1] || !alpha[idx + 1] || !alpha[idx - W] || !alpha[idx + W]) continue;

        const sunCheck1 = alpha[idx + offSun1];
        const topCheck = alpha[idx + offTop];
        const p = idx << 2;

        if (!sunCheck1 || !topCheck) {
          d[p] = d[p] + 44 > 255 ? 255 : d[p] + 44;
          d[p + 1] = d[p + 1] + 23 > 255 ? 255 : d[p + 1] + 23;
          d[p + 2] = d[p + 2] + 5 > 255 ? 255 : d[p + 2] + 5;
        } else if (!alpha[idx + offSun2]) {
          d[p] = d[p] + 26 > 255 ? 255 : d[p] + 26;
          d[p + 1] = d[p + 1] + 13 > 255 ? 255 : d[p + 1] + 13;
          d[p + 2] = d[p + 2] + 3 > 255 ? 255 : d[p + 2] + 3;
        } else if (inShade) {
          d[p] = d[p] > dR ? d[p] - dR : 0;
          d[p + 1] = d[p + 1] > dG ? d[p + 1] - dG : 0;
          d[p + 2] = d[p + 2] + dB > 255 ? 255 : d[p + 2] + dB;
        }
      }
    }
  }
}
