// @ts-check
/**
 * Wild Harvest — Unified 60 FPS Optical-Flow Comic Actor Animator (`src/campaign/comic-actors.js`).
 *  - Drives ALL 4 Mega-Titans (free AND natively collared/tethered 8-frame strips) AND ALL 4 Juvenile Food Animals
 *    (4-frame hand-drawn strips + baked pyramidal bilateral `flow-*.png` maps) through ONE unified hardware
 *    `SharedFlowMorphGL` pipeline with ZERO rubber-mesh Jell-O warping, ZERO 1-FPS snapping, and biome light grading.
 */
import { clamp } from '../core/util.js';
import { getSharedFlowMorphGL } from '../ui/title-flow-gl.js';
import {
  CELL,
  FLOW_PAIRS,
  JUVENILE_FLOW_PAIRS,
  SPECIES_META,
  evaluateJuvenileFlowState,
  evaluateTrueActionState,
  getBiomeLightProfile,
  resolveVariant,
} from './comic-actor-poses.js';
import { paintSpeciesRoarFx, tintNativeCollarLedsCrimson } from './comic-fx.js';
import { paintCharacterBacklight } from './comic-motifs.js';

export { getBiomeLightProfile };

/** @typedef {import('./comic-actor-poses.js').PuppetVariant} PuppetVariant */
/** @typedef {import('./comic-actor-poses.js').JuvenileSpecies} JuvenileSpecies */

/**
 * Build a bidirectional lookup map for optical-flow tile indices.
 * @param {Array<[number, number]>} pairList
 */
function buildPairMap(pairList) {
  /** @type {Map<string, { tileFwd: number, tileBwd: number }>} */
  const pairs = new Map();
  for (let i = 0; i < pairList.length; i++) {
    const [a, b] = pairList[i];
    pairs.set(`${a}->${b}`, { tileFwd: i * 2, tileBwd: i * 2 + 1 });
    pairs.set(`${b}->${a}`, { tileFwd: i * 2 + 1, tileBwd: i * 2 });
  }
  return pairs;
}

export class ComicActorRig {
  constructor() {
    /** @type {Record<string, { frames: HTMLCanvasElement[], gpu: import('../ui/title-flow-gl.js').FlowGpuHandle | null, pairs: Map<string, { tileFwd: number, tileBwd: number }>, cacheCv: HTMLCanvasElement, cacheKey: string }>} */
    this._puppets = {};

    /**
     * Unified 60 FPS optical-flow handles + locked union crop rectangles for all 4 juvenile sheets.
     * @type {Record<string, { frames: HTMLCanvasElement[], gpu: import('../ui/title-flow-gl.js').FlowGpuHandle | null, pairs: Map<string, { tileFwd: number, tileBwd: number }>, minX: number, minY: number, tw: number, th: number, aspect: number, cacheCv: HTMLCanvasElement, cacheKey: string }>}
     */
    this._juvenilePuppets = {};

    /** @type {Record<string, { canvas: HTMLCanvasElement, aspect: number }>} */
    this._trimmedFallbacks = {};
  }

  /**
   * Build & cache an 8-frame `480x480` Mega-Titan optical-flow puppet directly from its native lossless sprite sheet.
   * @param {PuppetVariant} variant
   * @param {Record<string, HTMLImageElement>} imgs
   */
  _ensurePuppet(variant, imgs) {
    if (this._puppets[variant]) return this._puppets[variant];
    if (typeof document === 'undefined') return null;

    const cfg = resolveVariant(variant);
    const sheetImg = imgs[cfg.sheetKey] || imgs[`sheet_${cfg.species}`];
    const flowImg = imgs[`flow_${cfg.species}`];
    if (!sheetImg || !sheetImg.complete || sheetImg.naturalWidth < 64) return null;
    if (flowImg && !flowImg.complete) return null;

    const cellH = Math.max(64, sheetImg.naturalHeight);
    const count = Math.max(1, Math.round(sheetImg.naturalWidth / cellH));
    const cellW = Math.round(sheetImg.naturalWidth / count);

    const litSheet = document.createElement('canvas');
    litSheet.width = cellW * count;
    litSheet.height = cellH;
    const lctx = litSheet.getContext('2d');

    /** @type {HTMLCanvasElement[]} */
    const frames = [];
    for (let i = 0; i < count; i++) {
      const fc = document.createElement('canvas');
      fc.width = cellW;
      fc.height = cellH;
      const fctx = fc.getContext('2d', { willReadFrequently: Boolean(cfg.crimsonTint) });
      if (fctx) {
        fctx.imageSmoothingEnabled = false;
        fctx.drawImage(sheetImg, i * cellW, 0, cellW, cellH, 0, 0, cellW, cellH);
        if (cfg.crimsonTint) {
          const id = fctx.getImageData(0, 0, cellW, cellH);
          tintNativeCollarLedsCrimson(id.data, cellW, cellH);
          fctx.putImageData(id, 0, 0);
        }
        lctx?.drawImage(fc, i * cellW, 0);
      }
      frames.push(fc);
    }

    /** @type {import('../ui/title-flow-gl.js').FlowGpuHandle | null} */
    let gpu = null;
    if (flowImg && flowImg.naturalWidth > 16 && lctx) {
      gpu = getSharedFlowMorphGL().uploadPuppet(litSheet, flowImg, count, FLOW_PAIRS[cfg.species].length);
    }

    const cacheCv = document.createElement('canvas');
    cacheCv.width = CELL;
    cacheCv.height = CELL;
    const entry = { frames, gpu, pairs: buildPairMap(FLOW_PAIRS[cfg.species]), cacheCv, cacheKey: '' };
    this._puppets[variant] = entry;
    return entry;
  }

  /**
   * Build & cache a 4-frame `480x480` Juvenile optical-flow puppet (`sheet-*.png` + `flow-*.png`) with ONE shared
   * union bounding box across all 4 frames so scale & sole placement stay 100% locked at 60 FPS!
   * @param {string} sheetKey
   * @param {string} flowKey
   * @param {Record<string, HTMLImageElement>} imgs
   */
  _ensureJuvenilePuppet(sheetKey, flowKey, imgs) {
    if (this._juvenilePuppets[sheetKey]) return this._juvenilePuppets[sheetKey];
    if (typeof document === 'undefined') return null;

    const sheetImg = imgs[sheetKey];
    const flowImg = imgs[flowKey];
    if (!sheetImg || !sheetImg.complete || sheetImg.naturalWidth < 64) return null;
    if (flowImg && !flowImg.complete) return null;

    const cellH = Math.max(64, sheetImg.naturalHeight);
    const count = Math.max(1, Math.round(sheetImg.naturalWidth / cellH));
    const cellW = Math.round(sheetImg.naturalWidth / count);

    const strip = document.createElement('canvas');
    strip.width = cellW * count;
    strip.height = cellH;
    // Kept in CPU memory: reading the pixels back off the GPU stalls the page for up to a second
    const sctx = strip.getContext('2d', { willReadFrequently: true });
    if (!sctx) return null;
    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(sheetImg, 0, 0);
    const d = sctx.getImageData(0, 0, strip.width, strip.height).data;

    let minX = cellW;
    let maxX = 0;
    let minY = cellH;
    let maxY = 0;
    for (let f = 0; f < count; f++) {
      const ox = f * cellW;
      for (let y = 0; y < cellH; y++) {
        for (let x = 0; x < cellW; x++) {
          if (d[(y * strip.width + (ox + x)) * 4 + 3] > 32) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return null;

    // 4px side/top safety margin for mid-transition optical-flow arcs; bottom stays flush with union sole line!
    minX = Math.max(0, minX - 4);
    maxX = Math.min(cellW - 1, maxX + 4);
    minY = Math.max(0, minY - 4);
    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;

    /** @type {HTMLCanvasElement[]} */
    const frames = [];
    for (let f = 0; f < count; f++) {
      const fc = document.createElement('canvas');
      fc.width = cellW;
      fc.height = cellH;
      const fctx = fc.getContext('2d');
      if (fctx) {
        fctx.imageSmoothingEnabled = false;
        fctx.drawImage(strip, f * cellW, 0, cellW, cellH, 0, 0, cellW, cellH);
      }
      frames.push(fc);
    }

    /** @type {import('../ui/title-flow-gl.js').FlowGpuHandle | null} */
    let gpu = null;
    if (flowImg && flowImg.naturalWidth > 16) {
      gpu = getSharedFlowMorphGL().uploadPuppet(strip, flowImg, count, JUVENILE_FLOW_PAIRS.length);
    }

    const cacheCv = document.createElement('canvas');
    cacheCv.width = CELL;
    cacheCv.height = CELL;
    const entry = {
      frames,
      gpu,
      pairs: buildPairMap(JUVENILE_FLOW_PAIRS),
      minX,
      minY,
      tw,
      th,
      aspect: tw / th,
      cacheCv,
      cacheKey: '',
    };
    this._juvenilePuppets[sheetKey] = entry;
    return entry;
  }

  /**
   * Apply panel biome lighting glaze onto the active `480x480` scratch canvas.
   * @param {CanvasRenderingContext2D} sctx
   * @param {string | undefined} bgKey
   * @param {boolean} dawnWarmth
   */
  _applyBiomeGrade(sctx, bgKey, dawnWarmth) {
    const prof = getBiomeLightProfile(bgKey);
    sctx.save();
    sctx.globalCompositeOperation = 'source-atop';
    const g = sctx.createLinearGradient(0, 0, 0, CELL);
    g.addColorStop(0, prof.rimTop);
    g.addColorStop(0.48, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, prof.washBot);
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, CELL, CELL);
    if (dawnWarmth) {
      sctx.fillStyle = 'rgba(255, 214, 134, 0.30)';
      sctx.fillRect(0, 0, CELL, CELL);
    }
    sctx.restore();
  }

  /**
   * Render a Mega-Titan frame at 60 FPS via `SharedFlowMorphGL` (or crisp Mantis whip-slash apex cel),
   * color-graded with the panel's biome light profile.
   * @param {PuppetVariant} variant
   * @param {{ mode: 'cel' | 'flow', frame: number, spline: number }} kin
   * @param {string | undefined} bgKey
   * @param {Record<string, HTMLImageElement>} imgs
   * @param {boolean} [dawnWarmth=false]
   * @returns {HTMLCanvasElement | null}
   */
  _renderActorFrame(variant, kin, bgKey, imgs, dawnWarmth = false) {
    const pup = this._ensurePuppet(variant, imgs);
    if (!pup || pup.frames.length === 0) return null;
    const scratch = pup.cacheCv;
    const sctx = scratch.getContext('2d');
    if (!sctx) return null;

    const maxIdx = pup.frames.length - 1;
    const renderKey =
      kin.mode === 'cel'
        ? `cel|${clamp(Math.round(kin.frame), 0, maxIdx)}|${bgKey || ''}|${dawnWarmth ? 1 : 0}`
        : `flow|${Math.round(clamp(kin.spline, 0, maxIdx - 0.0001) * 24)}|${bgKey || ''}|${dawnWarmth ? 1 : 0}`;
    if (renderKey === pup.cacheKey) return scratch;
    pup.cacheKey = renderKey;

    sctx.clearRect(0, 0, CELL, CELL);
    sctx.imageSmoothingEnabled = false;

    if (kin.mode === 'cel') {
      const idx = clamp(Math.round(kin.frame), 0, maxIdx);
      sctx.drawImage(pup.frames[idx], 0, 0, CELL, CELL);
    } else {
      const clamped = clamp(kin.spline, 0, maxIdx - 0.0001);
      const frameA = Math.min(maxIdx, Math.floor(clamped));
      const frameB = Math.min(maxIdx, frameA + 1);
      const u = clamped - frameA;

      let drewGpu = false;
      const pair = pup.pairs.get(`${frameA}->${frameB}`);
      if (pup.gpu && pair && u > 0.015 && u < 0.985) {
        const morphed = getSharedFlowMorphGL().renderMorph(pup.gpu, frameA, pair.tileFwd, frameB, pair.tileBwd, u);
        if (morphed) {
          sctx.drawImage(morphed, 0, 0, CELL, CELL);
          drewGpu = true;
        }
      }
      if (!drewGpu) {
        sctx.drawImage(pup.frames[u >= 0.5 ? frameB : frameA], 0, 0, CELL, CELL);
      }
    }

    this._applyBiomeGrade(sctx, bgKey, dawnWarmth);
    return scratch;
  }

  /**
   * Render a Juvenile frame at 60 FPS via `SharedFlowMorphGL` into the `480x480` scratch canvas with biome tinting.
   * @param {string} sheetKey
   * @param {string} flowKey
   * @param {{ frameA: number, frameB: number, u: number }} kin
   * @param {string | undefined} bgKey
   * @param {Record<string, HTMLImageElement>} imgs
   * @param {boolean} [dawnWarmth=false]
   */
  _renderJuvenileFlowFrame(sheetKey, flowKey, kin, bgKey, imgs, dawnWarmth = false) {
    const pup = this._ensureJuvenilePuppet(sheetKey, flowKey, imgs);
    if (!pup || pup.frames.length === 0) return null;
    const scratch = pup.cacheCv;
    const sctx = scratch.getContext('2d');
    if (!sctx) return null;

    const maxIdx = pup.frames.length - 1;
    const fA = clamp(kin.frameA, 0, maxIdx);
    const fB = clamp(kin.frameB, 0, maxIdx);
    const u = clamp(kin.u, 0, 1);
    const renderKey = `${fA}|${fB}|${Math.round(u * 24)}|${bgKey || ''}|${dawnWarmth ? 1 : 0}`;
    if (renderKey === pup.cacheKey) return { canvas: scratch, pup };
    pup.cacheKey = renderKey;

    sctx.clearRect(0, 0, CELL, CELL);
    sctx.imageSmoothingEnabled = false;

    let drewGpu = false;
    const pair = pup.pairs.get(`${fA}->${fB}`);
    if (pup.gpu && pair && fA !== fB && u > 0.015 && u < 0.985) {
      const morphed = getSharedFlowMorphGL().renderMorph(pup.gpu, fA, pair.tileFwd, fB, pair.tileBwd, u);
      if (morphed) {
        sctx.drawImage(morphed, 0, 0, CELL, CELL);
        drewGpu = true;
      }
    }
    if (!drewGpu) {
      sctx.drawImage(pup.frames[u >= 0.5 ? fB : fA], 0, 0, CELL, CELL);
    }

    this._applyBiomeGrade(sctx, bgKey, dawnWarmth);
    return { canvas: scratch, pup };
  }

  /**
   * Render a full Mega-Titan (`banquet_collared`, `banquet_free`, `yeti`, `mantis`, `hydra`) onto a comic panel!
   * @param {CanvasRenderingContext2D} ctx
   * @param {Record<string, HTMLImageElement>} imgs
   * @param {{
   *   spriteKey: string,
   *   bgKey?: string,
   *   cx: number,
   *   bottomY: number,
   *   height: number,
   *   pose: 'idle' | 'stride' | 'roar' | 'brace',
   *   age: number,
   *   isFocal: boolean,
   *   flipX?: boolean,
   *   hasCollar?: boolean,
   *   collarZap?: boolean,
   *   collarShatter?: boolean,
   *   tethered?: boolean,
   *   dawnWarmth?: boolean
   * }} opts
   */
  drawTitanActor(ctx, imgs, opts) {
    /** @type {PuppetVariant} */
    let variant = 'tortoise_free';
    if (opts.spriteKey === 'banquet_collared') {
      // Smooth continuous overheated crimson collar hardware during overload (zero harsh square-wave GIF blinking!)
      variant = opts.collarZap ? 'tortoise_collared_zap' : 'tortoise_collared';
    } else if (opts.spriteKey === 'banquet_free') {
      variant = 'tortoise_free';
    } else if (opts.spriteKey === 'yeti') {
      variant = opts.tethered ? 'yeti_tethered' : 'yeti';
    } else if (opts.spriteKey === 'hydra') {
      variant = opts.tethered ? 'hydra_tethered' : 'hydra';
    } else if (opts.spriteKey === 'mantis') {
      variant = opts.tethered ? 'mantis_tethered' : 'mantis';
    }

    const cfg = resolveVariant(variant);
    const meta = SPECIES_META[cfg.species];
    const kin = evaluateTrueActionState(cfg.species, opts.pose, opts.age, opts.isFocal, Boolean(opts.collarZap));
    const frameCv = this._renderActorFrame(variant, kin, opts.bgKey, imgs, Boolean(opts.dawnWarmth));

    const dh = Math.round(opts.height);
    const dw = dh;
    const soleY = Math.round(opts.bottomY);
    const prof = getBiomeLightProfile(opts.bgKey);

    if (frameCv && prof.reflect > 0) {
      ctx.save();
      ctx.translate(Math.round(opts.cx), soleY - 2);
      if (opts.flipX) ctx.scale(-1, 1);
      ctx.scale(1, -0.23);
      ctx.globalAlpha = prof.reflect;
      ctx.drawImage(frameCv, Math.round(-dw * 0.5), Math.round(-dh * meta.soleV), dw, dh);
      ctx.restore();
    }

    // Dynamic contact shadow & rim backlight scaled organically with Titan lung/posture expansion
    const shadowScale = 0.96 + (kin.breathAmt || 0.5) * 0.08;
    paintCharacterBacklight(ctx, opts.cx, soleY, dw * shadowScale, dh, opts);

    ctx.save();
    ctx.translate(Math.round(opts.cx), Math.round(soleY + kin.offsetY));
    if (opts.flipX) ctx.scale(-1, 1);

    if (frameCv) {
      ctx.drawImage(frameCv, Math.round(-dw * 0.5), Math.round(-dh * meta.soleV), dw, dh);
    } else {
      const fallback = imgs[opts.spriteKey];
      if (fallback?.complete && fallback.naturalWidth > 4) {
        ctx.drawImage(fallback, Math.round(-dw * 0.5), -dh, dw, dh);
      }
    }

    const collarX = Math.round(dw * (meta.collarU - 0.5));
    const collarY = Math.round(-dh * (meta.soleV - meta.collarV));

    if ((opts.hasCollar && opts.collarZap) || opts.tethered) {
      const pulse = 0.24 + 0.22 * (0.5 + 0.5 * Math.sin(opts.age * (opts.isFocal ? 8.5 : 3.4)));
      const rad = Math.max(20, dw * 0.13);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cg = ctx.createRadialGradient(collarX, collarY, 1, collarX, collarY, rad);
      if (opts.collarZap) {
        cg.addColorStop(0, `rgba(255, 132, 68, ${pulse.toFixed(2)})`);
        cg.addColorStop(0.55, `rgba(255, 68, 36, ${(pulse * 0.45).toFixed(2)})`);
        cg.addColorStop(1, 'rgba(255, 64, 32, 0)');
      } else {
        cg.addColorStop(0, `rgba(116, 238, 255, ${(pulse * 0.72).toFixed(2)})`);
        cg.addColorStop(1, 'rgba(64, 180, 255, 0)');
      }
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(collarX, collarY, rad, 0, Math.PI * 2);
      ctx.fill();
      if (opts.tethered) {
        ctx.strokeStyle = opts.collarZap ? 'rgba(255, 118, 68, 0.78)' : 'rgba(116, 238, 255, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(collarX, collarY, Math.max(8, dw * 0.055), 0.15, Math.PI - 0.15);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (opts.collarShatter && opts.age < 1.9) {
      const burstP = Math.min(1, opts.age / 1.45);
      const fade = Math.max(0, 1 - burstP * 0.92);
      ctx.save();
      for (let s = 0; s < 10; s++) {
        const ang = (s / 10) * Math.PI * 2 + 0.22;
        const speed = 58 + (s % 3) * 24;
        const dist = 12 + burstP * speed;
        const sx = collarX + Math.cos(ang) * dist;
        const sy = collarY + Math.sin(ang) * dist + burstP * burstP * 30;
        const tx = collarX + Math.cos(ang) * Math.max(4, dist - 16);
        const ty = collarY + Math.sin(ang) * Math.max(4, dist - 16) + burstP * burstP * 22;

        ctx.strokeStyle =
          s % 2 === 0
            ? `rgba(116, 248, 255, ${(fade * 0.58).toFixed(2)})`
            : `rgba(255, 174, 78, ${(fade * 0.62).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(sx, sy);
        ctx.stroke();

        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(sx, sy);
        ctx.rotate(ang + opts.age * (s % 2 === 0 ? 5.5 : -5.0));
        ctx.fillStyle = '#141922';
        ctx.beginPath();
        ctx.moveTo(-6, -2.5);
        ctx.lineTo(7, 0);
        ctx.lineTo(-4, 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = s % 3 === 0 ? '#8ea2ba' : '#ffd878';
        ctx.beginPath();
        ctx.moveTo(-4, -1.5);
        ctx.lineTo(5, 0);
        ctx.lineTo(-2.5, 2.0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    if (opts.pose === 'roar' && kin.roarActive) {
      paintSpeciesRoarFx(ctx, cfg.species, meta, dw, dh, opts.age, opts.isFocal);
    }

    ctx.restore();

    ctx.save();
    const mistRx = Math.max(24, Math.round(dw * (0.40 + (kin.breathAmt || 0.5) * 0.05)));
    const mistRy = Math.max(8, Math.round(dh * 0.068));
    ctx.translate(Math.round(opts.cx), soleY - 1);
    ctx.scale(1, mistRy / mistRx);
    const mg = ctx.createRadialGradient(0, 0, mistRx * 0.08, 0, 0, mistRx);
    mg.addColorStop(0, prof.footMist);
    mg.addColorStop(0.65, prof.footMist.replace(/[\d.]+\)$/, '0.07)'));
    mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(0, 0, mistRx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Grounded heavy Kaiju footfall dust / spray / snow puffs synced to stride & roar climax!
    if ((opts.pose === 'stride' || (opts.pose === 'roar' && kin.roarActive)) && dh >= 90) {
      const rate = opts.isFocal ? 1.0 : 0.42;
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const p = (opts.age * 0.92 * rate + i * 0.25) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const px = opts.cx + side * (dw * (0.14 + p * 0.24));
        const py = soleY - 2 - p * Math.min(20, dh * 0.09);
        const r = Math.max(3, dw * (0.025 + p * 0.045));
        const a = Math.sin(p * Math.PI) * (opts.isFocal ? 0.34 : 0.16);
        const pg = ctx.createRadialGradient(px, py, 0.5, px, py, r);
        pg.addColorStop(0, prof.footMist.replace(/[\d.]+\)$/, `${a.toFixed(2)})`));
        pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * Auto-trim fallback single cutout only while a 4-frame sheet is still loading.
   * @param {string} cacheKey
   * @param {HTMLImageElement | undefined} img
   * @param {number} [u0=0]
   * @param {number} [u1=1]
   */
  _ensureFallbackCutout(cacheKey, img, u0 = 0, u1 = 1) {
    if (this._trimmedFallbacks[cacheKey]) return this._trimmedFallbacks[cacheKey];
    if (!img || !img.complete || img.naturalWidth < 4 || typeof document === 'undefined') return null;

    const sx0 = Math.round(img.naturalWidth * u0);
    const sw = Math.max(4, Math.round(img.naturalWidth * (u1 - u0)));
    const sh = img.naturalHeight;
    const tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    const tctx = tmp.getContext('2d', { willReadFrequently: true });
    if (!tctx) return null;
    tctx.drawImage(img, sx0, 0, sw, sh, 0, 0, sw, sh);
    const d = tctx.getImageData(0, 0, sw, sh).data;

    let minY = sh;
    let maxY = 0;
    let minX = sw;
    let maxX = 0;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        if (d[(y * sw + x) * 4 + 3] > 24) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
    }
    if (maxY <= minY || maxX <= minX) return null;

    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;
    const trimmed = document.createElement('canvas');
    trimmed.width = tw;
    trimmed.height = th;
    const octx = trimmed.getContext('2d');
    if (octx) {
      octx.imageSmoothingEnabled = false;
      octx.drawImage(tmp, minX, minY, tw, th, 0, 0, tw, th);
    }
    const res = { canvas: trimmed, aspect: tw / th };
    this._trimmedFallbacks[cacheKey] = res;
    return res;
  }

  /**
   * Draw one grounded 60 FPS optical-flow juvenile sprite with crisp two-tier contact shadow (ZERO rubber-mesh wobble!).
   * @param {CanvasRenderingContext2D} ctx
   * @param {HTMLCanvasElement} srcCanvas
   * @param {number} sx
   * @param {number} sy
   * @param {number} sw
   * @param {number} sh
   * @param {number} cx
   * @param {number} soleY
   * @param {number} height
   */
  _drawGroundedJuvenileCrop(ctx, srcCanvas, sx, sy, sw, sh, cx, soleY, height) {
    const dh = Math.max(12, Math.round(height));
    const dw = Math.max(12, Math.round(height * (sw / Math.max(1, sh))));

    ctx.fillStyle = 'rgba(8, 10, 15, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cx, soleY - 2, dw * 0.42, Math.max(4, dh * 0.058), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10, 9, 13, 0.48)';
    ctx.beginPath();
    ctx.ellipse(cx, soleY - 3, dw * 0.29, Math.max(3, dh * 0.036), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.drawImage(srcCanvas, sx, sy, sw, sh, Math.round(cx - dw * 0.5), Math.round(soleY - dh), dw, dh);
    return { dw, dh, topY: soleY - dh };
  }

  /**
   * Draw living juvenile companions (`butterback_cub`, `mint_sprouts`, or dual-species `prototype_brood`)
   * driven by 60 FPS pyramidal bilateral WebGL optical flow (`SharedFlowMorphGL`)!
   * @param {CanvasRenderingContext2D} ctx
   * @param {Record<string, HTMLImageElement>} imgs
   * @param {{
   *   spriteKey: 'butterback_cub' | 'mint_sprouts' | 'prototype_brood',
   *   bgKey?: string,
   *   cx: number,
   *   bottomY: number,
   *   height: number,
   *   age: number,
   *   isFocal: boolean,
   *   isStriding?: boolean,
   *   mood?: 'calm' | 'stride' | 'cower' | 'cheer',
   *   dawnWarmth?: boolean
   * }} opts
   */
  drawJuvenileActor(ctx, imgs, opts) {
    const rate = opts.isFocal ? 1.0 : 0.42;
    const dawn = Boolean(opts.dawnWarmth);

    if (opts.spriteKey === 'mint_sprouts') {
      const kin = evaluateJuvenileFlowState('mint_sprouts', opts.age, opts.isFocal);
      const rendered = this._renderJuvenileFlowFrame(
        'sheet_brood_mint_sprouts',
        'flow_brood_mint_sprouts',
        kin,
        opts.bgKey,
        imgs,
        dawn
      );
      let box;
      if (rendered) {
        const { canvas, pup } = rendered;
        box = this._drawGroundedJuvenileCrop(ctx, canvas, pup.minX, pup.minY, pup.tw, pup.th, opts.cx, opts.bottomY, opts.height);
      } else {
        const fb = this._ensureFallbackCutout('mint_sprouts', imgs.mint_sprouts);
        if (!fb) return;
        box = this._drawGroundedJuvenileCrop(ctx, fb.canvas, 0, 0, fb.canvas.width, fb.canvas.height, opts.cx, opts.bottomY, opts.height);
      }
      const eggX = opts.cx;
      const eggY = box.topY + box.dh * 0.65;
      const glowR = box.dh * (0.16 + kin.eggGlow * 0.28);
      const eg = ctx.createRadialGradient(eggX, eggY, 2, eggX, eggY, glowR);
      eg.addColorStop(0, `rgba(255, 240, 138, ${kin.eggGlow.toFixed(2)})`);
      eg.addColorStop(0.55, 'rgba(116, 255, 178, 0.08)');
      eg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(eggX, eggY, glowR, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (opts.spriteKey === 'prototype_brood') {
      const subH = opts.height * 0.9;
      const sep = subH * 0.45;

      const yKin = evaluateJuvenileFlowState('yeti_cub', opts.age, opts.isFocal);
      const yRen = this._renderJuvenileFlowFrame('sheet_brood_yeti_cub', 'flow_brood_yeti_cub', yKin, opts.bgKey, imgs, dawn);
      if (yRen) {
        const { canvas, pup } = yRen;
        this._drawGroundedJuvenileCrop(ctx, canvas, pup.minX, pup.minY, pup.tw, pup.th, opts.cx - sep, opts.bottomY, subH * 0.95);
      } else {
        const fbY = this._ensureFallbackCutout('proto_yeti', imgs.prototype_brood, 0, 0.528);
        if (fbY) this._drawGroundedJuvenileCrop(ctx, fbY.canvas, 0, 0, fbY.canvas.width, fbY.canvas.height, opts.cx - sep, opts.bottomY, subH * 0.95);
      }

      const dKin = evaluateJuvenileFlowState('boba_drake', opts.age + 1.15, opts.isFocal);
      const dRen = this._renderJuvenileFlowFrame('sheet_brood_boba_drake', 'flow_brood_boba_drake', dKin, opts.bgKey, imgs, dawn);
      if (dRen) {
        const { canvas, pup } = dRen;
        this._drawGroundedJuvenileCrop(ctx, canvas, pup.minX, pup.minY, pup.tw, pup.th, opts.cx + sep, opts.bottomY, subH);
      } else {
        const fbD = this._ensureFallbackCutout('proto_drake', imgs.prototype_brood, 0.528, 1);
        if (fbD) this._drawGroundedJuvenileCrop(ctx, fbD.canvas, 0, 0, fbD.canvas.width, fbD.canvas.height, opts.cx + sep, opts.bottomY, subH);
      }
      return;
    }

    // Pip (`butterback_cub`): 60 FPS pyramidal optical flow (smooth blink, paw step, joyful chirp!)
    const pKin = evaluateJuvenileFlowState('butterback_cub', opts.age, opts.isFocal, opts.mood ?? Boolean(opts.isStriding));
    const pRen = this._renderJuvenileFlowFrame('sheet_cub_butterback', 'flow_cub_butterback', pKin, opts.bgKey, imgs, dawn);
    let box;
    if (pRen) {
      const { canvas, pup } = pRen;
      box = this._drawGroundedJuvenileCrop(ctx, canvas, pup.minX, pup.minY, pup.tw, pup.th, opts.cx, opts.bottomY, opts.height);
    } else {
      const fb = this._ensureFallbackCutout('butterback_cub', imgs.butterback_cub);
      if (!fb) return;
      box = this._drawGroundedJuvenileCrop(ctx, fb.canvas, 0, 0, fb.canvas.width, fb.canvas.height, opts.cx, opts.bottomY, opts.height);
    }

    for (let i = 0; i < 2; i++) {
      const p = (opts.age * 0.55 * rate + i * 0.5) % 1;
      const sx = opts.cx - box.dw * 0.04 + Math.sin(opts.age * 2.2 + i * 2) * 3.5;
      const sy = box.topY + box.dh * 0.14 - p * 15;
      const r = 3 + p * 4.5;
      const sg = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, r);
      sg.addColorStop(0, `rgba(255, 248, 218, ${((1 - p) * 0.34).toFixed(2)})`);
      sg.addColorStop(1, 'rgba(255, 248, 218, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Paint a crisp supersampled close-up Titan portrait inside `ComicCutInHud` (`168x124`)!
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {PuppetVariant} variant
   * @param {'speak' | 'clap' | 'zap' | 'gate_open' | 'pod_drop'} gesture
   * @param {string} bgKey
   * @param {number} t
   * @param {Record<string, HTMLImageElement>} imgs
   */
  drawCutInTitanPortrait(ctx, w, h, variant, gesture, bgKey, t, imgs) {
    const resolvedVariant =
      variant === 'tortoise_collared' && gesture === 'zap'
        ? 'tortoise_collared_zap'
        : variant;
    const cfg = resolveVariant(resolvedVariant);
    const meta = SPECIES_META[cfg.species];
    const pose = gesture === 'zap' ? 'brace' : 'roar';
    const kin = evaluateTrueActionState(cfg.species, pose, t + 0.25, true, gesture === 'zap');
    const frameCv = this._renderActorFrame(resolvedVariant, kin, bgKey, imgs);
    if (!frameCv) return false;

    ctx.save();
    ctx.strokeStyle =
      cfg.species === 'mantis'
        ? 'rgba(116, 255, 188, 0.24)'
        : cfg.species === 'hydra'
          ? 'rgba(210, 148, 255, 0.24)'
          : cfg.species === 'yeti'
            ? 'rgba(148, 242, 255, 0.24)'
            : 'rgba(255, 214, 108, 0.24)';
    ctx.lineWidth = 2;
    const streakShift = (t * 96) % 24;
    for (let i = -1; i < 8; i++) {
      const y0 = i * 18 + streakShift;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(w, y0 - 14);
      ctx.stroke();
    }
    ctx.restore();

    const [cx, cy, cw, ch] = meta.cutCrop;
    const srcAsp = cw / Math.max(0.01, ch);
    let dropOffY = 0;
    let slamScaleY = 1;
    if (gesture === 'pod_drop') {
      if (t < 0.26) {
        const u = t / 0.26;
        dropOffY = Math.round(-(1 - u * u) * h * 0.62);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 240, 186, 0.48)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const sx = Math.round(w * (0.12 + i * 0.15));
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, h * 0.85);
          ctx.stroke();
        }
        ctx.restore();
      } else if (t < 0.44) {
        const b = 1 - (t - 0.26) / 0.18;
        slamScaleY = 1 - 0.11 * b;
        dropOffY = Math.round(b * 6);
      }
    }
    const drawH = Math.round(h * 1.08 * slamScaleY);
    const dw = Math.round(h * 1.08 * srcAsp);
    ctx.drawImage(
      frameCv,
      Math.round(cx * CELL),
      Math.round(cy * CELL),
      Math.round(cw * CELL),
      Math.round(ch * CELL),
      Math.round((w - dw) * 0.5),
      Math.round(h - drawH + 3 + dropOffY),
      dw,
      drawH
    );
    if (gesture === 'zap') {
      const pulse = 0.55 + 0.45 * Math.sin(t * 28);
      const zapRgb =
        cfg.species === 'mantis'
          ? '98, 255, 168'
          : cfg.species === 'hydra'
            ? '208, 132, 255'
            : cfg.species === 'yeti'
              ? '118, 244, 255'
              : '255, 156, 72';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(${zapRgb}, ${(0.76 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2;
      const arcY = h * 0.66;
      for (let k = 0; k < 2; k++) {
        const jit = Math.sin(t * 43 + k * 2.4) * 5;
        ctx.beginPath();
        ctx.moveTo(w * 0.14, arcY + k * 7 + jit);
        ctx.lineTo(w * 0.36, arcY - 6 + k * 5 - jit);
        ctx.lineTo(w * 0.62, arcY + 5 + k * 4 + jit * 0.6);
        ctx.lineTo(w * 0.86, arcY - 4 + k * 6 - jit);
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(${zapRgb}, ${(0.58 * pulse).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.restore();
    }
    return true;
  }
}
