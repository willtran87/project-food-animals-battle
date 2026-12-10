// @ts-check
/**
 * Wild Harvest — Multi-Plane Layered High-Resolution Pixel-Art Comic Compositor (`src/campaign/comic-layers.js`).
 * Composites Nano Banana HD pixel-art background plates (`public/comics/bg-*.jpg`), drifting cloud planes
 * (`public/splash/layer-clouds.png`), chroma-keyed articulated character cutouts (`char-banquet-collared.png`,
 * `layer-tortoise.png`, `layer-mantis.png`, `layer-yeti.png`, `layer-hydra.png`, `char-butterback-cub.png`,
 * `char-prototype-brood.png`, `char-mint-sprouts.png`), live pixel FX, and intentional stillness modes
 * (`freeze_recon`, `terminal_still`, `tabs_cursor`) at crisp integer pixel coordinates.
 */
import { lerp } from '../core/util.js';

export const RECON_SHUTTER_TIME = 0.55;

/** @type {Record<string, string>} */
const LAYER_URLS = {
  atoll_crater: './comics/bg-atoll-crater.jpg',
  atoll_mocktown: './comics/bg-atoll-mocktown.jpg',
  atoll_ruins: './comics/bg-atoll-ruins.jpg',
  atoll_recon: './comics/bg-atoll-recon.jpg',
  coldwar_map: './comics/bg-coldwar-map.jpg',
  coastal_port: './comics/bg-coastal-port.jpg',
  cloning_hatchery: './comics/bg-cloning-hatchery.jpg',
  strait_bridge: './comics/bg-strait-bridge.jpg',
  slaughterhouse_pit: './comics/bg-slaughterhouse-pit.jpg',
  ash_railyard: './comics/bg-ash-railyard.jpg',
  green_ark_gates: './comics/bg-green-ark-gates.jpg',
  ark_dead_control: './comics/bg-ark-dead-control.jpg',
  posthuman_dawn: './comics/bg-posthuman-dawn.jpg',
  banquet_collared: './comics/char-banquet-collared.png',
  banquet_free: './splash/layer-tortoise.png',
  butterback_cub: './comics/char-butterback-cub.png',
  prototype_brood: './comics/char-prototype-brood.png',
  mint_sprouts: './comics/char-mint-sprouts.png',
  bunker_generals: './comics/fg-bunker-generals.png',
  clouds: './splash/layer-clouds.png',
  yeti: './splash/layer-yeti.png',
  mantis: './splash/layer-mantis.png',
  hydra: './splash/layer-hydra.png',
};

/**
 * Draw an image scaled to cover `(0, 0, w, h)` with camera zoom & pan offset `(panX, panY)`, snapped to integer pixels.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLImageElement | undefined} img
 * @param {number} w
 * @param {number} h
 * @param {number} zoom
 * @param {number} panX
 * @param {number} panY
 */
function drawCoverLayer(ctx, img, w, h, zoom = 1.0, panX = 0, panY = 0) {
  if (!img || !img.complete || img.naturalWidth < 4) return false;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const baseScale = Math.max(w / iw, h / ih) * zoom;
  const dw = Math.round(iw * baseScale);
  const dh = Math.round(ih * baseScale);
  const dx = Math.round((w - dw) * 0.5 + panX);
  const dy = Math.round((h - dh) * 0.5 + panY);
  ctx.drawImage(img, dx, dy, dw, dh);
  return true;
}

/**
 * Draw an articulated HD pixel-art Titan cutout using 2-part upper/lower spring-hinge slicing.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLImageElement | undefined} img
 * @param {{
 *   cx: number, bottomY: number, height: number,
 *   pose: 'idle' | 'stride' | 'roar' | 'brace',
 *   age: number, isFocal: boolean, flipX?: boolean,
 *   hasCollar?: boolean, collarZap?: boolean, collarShatter?: boolean, tethered?: boolean
 * }} opts
 */
function drawArticulatedCharacter(ctx, img, opts) {
  if (!img || !img.complete || img.naturalWidth < 4) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = opts.height / ih;
  const dw = Math.round(iw * scale);
  const dh = Math.round(opts.height);

  const rate = opts.isFocal ? 1.0 : 0.38;
  const t = opts.age;
  let bodyBobY = Math.sin(t * 2.8 * rate) * 2.2;
  let upperBounceY = Math.sin(t * 2.8 * rate - 0.55) * 3.4;
  let upperTilt = Math.sin(t * 2.2 * rate) * 0.018;
  let strideShiftX = 0;

  if (opts.pose === 'stride') {
    const walkP = opts.isFocal ? Math.min(1, t / 2.2) : 1;
    strideShiftX = lerp(-24, 12, walkP);
    const stepPhase = t * 6.4 * rate;
    bodyBobY = -Math.abs(Math.sin(stepPhase)) * (opts.isFocal && t < 2.2 ? 6.2 : 1.8);
    upperBounceY = -Math.abs(Math.sin(stepPhase - 0.45)) * (opts.isFocal && t < 2.2 ? 8.2 : 2.4);
    upperTilt = Math.sin(stepPhase) * 0.03;
  } else if (opts.pose === 'brace') {
    const slam = opts.isFocal ? Math.exp(-t * 3.5) * Math.cos(t * 18) * 7 : 0;
    bodyBobY = 4 + slam * 0.5;
    upperBounceY = 6 + slam + Math.sin(t * 3.2 * rate) * 2.2;
    upperTilt = -0.025 + slam * 0.004;
  } else if (opts.pose === 'roar') {
    const roarEnv = opts.isFocal ? Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5) : 0.65;
    const tremble = opts.isFocal ? Math.sin(t * 26) * 1.4 * Math.max(0, 1 - t * 0.45) : 0;
    bodyBobY = -3 * roarEnv + Math.sin(t * 4.2 * rate) * 2.0;
    upperBounceY = -8 * roarEnv + tremble + Math.sin(t * 4.2 * rate - 0.35) * 3.0;
    upperTilt = -0.048 * roarEnv + Math.sin(t * 5.0 * rate) * 0.015;
  }

  const x0 = Math.round(opts.cx - dw * 0.5 + strideShiftX);
  const y0 = Math.round(opts.bottomY - dh + bodyBobY);
  const splitSrcY = Math.round(ih * 0.62);
  const splitDstH = Math.round(dh * 0.62);
  const lowerSrcH = ih - splitSrcY;
  const lowerDstH = dh - splitDstH;

  ctx.save();
  if (opts.flipX) {
    ctx.translate(opts.cx * 2, 0);
    ctx.scale(-1, 1);
  }

  ctx.fillStyle = 'rgba(10, 12, 18, 0.36)';
  ctx.beginPath();
  ctx.ellipse(x0 + dw * 0.48, opts.bottomY - 4, dw * 0.36, Math.max(5, dh * 0.045), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.drawImage(img, 0, splitSrcY, iw, lowerSrcH, x0, y0 + splitDstH, dw, lowerDstH);

  const pivotX = x0 + dw * 0.52;
  const pivotY = y0 + splitDstH;
  ctx.save();
  ctx.translate(pivotX, pivotY + (upperBounceY - bodyBobY));
  ctx.rotate(upperTilt);
  ctx.drawImage(img, 0, 0, iw, splitSrcY, Math.round(-dw * 0.52), -splitDstH, dw, splitDstH + 2);

  const collarX = Math.round(dw * 0.12);
  const collarY = Math.round(-splitDstH * 0.28);

  if (opts.hasCollar) {
    const pulseR = 6 + ((t * (opts.isFocal ? 28 : 12)) % 34);
    const pulseAlpha = Math.max(0, 0.72 - pulseR / 48);
    ctx.strokeStyle = opts.collarZap
      ? `rgba(255, 88, 56, ${pulseAlpha.toFixed(2)})`
      : `rgba(94, 248, 255, ${pulseAlpha.toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(collarX, collarY, pulseR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Flying broken neural-collar steel & cyan shards on Course 5 mutiny frame-break!
  if (opts.collarShatter && t < 1.8) {
    const burstP = Math.min(1, t / 1.4);
    for (let s = 0; s < 10; s++) {
      const ang = (s / 10) * Math.PI * 2 + 0.3;
      const dist = 10 + burstP * (48 + (s % 3) * 18);
      const sx = Math.round(collarX + Math.cos(ang) * dist);
      const sy = Math.round(collarY + Math.sin(ang) * dist + burstP * burstP * 24);
      ctx.fillStyle = s % 2 === 0 ? '#6ef8ff' : '#ff9448';
      ctx.fillRect(sx, sy, 5, 4);
    }
  }

  // High-voltage umbilical restraint cables on pain-muzzled / Ark-tethered rival Titans
  if (opts.tethered) {
    ctx.strokeStyle = Math.floor(t * 10) % 2 === 0 ? '#6af6ff' : '#ff6848';
    ctx.lineWidth = 2.2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(collarX, collarY);
      ctx.quadraticCurveTo(collarX + side * 42, collarY + 26 + Math.sin(t * 9 + side) * 8, collarX + side * 96, 60);
      ctx.stroke();
    }
  }

  if (opts.pose === 'roar') {
    const mouthX = Math.round(dw * 0.27);
    const mouthY = Math.round(-splitDstH * 0.42);
    ctx.fillStyle = 'rgba(255, 214, 78, 0.42)';
    ctx.beginPath();
    ctx.arc(mouthX, mouthY, 8 + Math.sin(t * 14) * 2.5, 0, Math.PI * 2);
    ctx.fill();
    for (let k = 0; k < 5; k++) {
      const pCycle = (t * (opts.isFocal ? 1.6 : 0.7) + k * 0.21) % 1;
      const ex = Math.round(mouthX + 6 + pCycle * 36 + Math.sin(t * 5 + k) * 4);
      const ey = Math.round(mouthY - 2 - pCycle * 26);
      ctx.fillStyle = k % 2 === 0 ? '#ffe878' : '#fff7d6';
      ctx.fillRect(ex, ey, pCycle < 0.5 ? 4 : 3, pCycle < 0.5 ? 4 : 3);
    }
  }

  ctx.restore();
  ctx.restore();
}

/**
 * Draw environmental pixel FX particles over the background plate.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {string | undefined} cue
 * @param {number} age
 * @param {boolean} isFocal
 */
function paintEnvFx(ctx, w, h, cue, age, isFocal) {
  if (!cue) return;
  const spd = isFocal ? 1.0 : 0.42;
  if (cue === 'cradle_steam' || cue === 'tesla_cage') {
    for (let i = 0; i < 8; i++) {
      const p = (age * 0.85 * spd + i * 0.13) % 1;
      const side = i % 2 === 0 ? w * 0.11 : w * 0.89;
      const sx = Math.round(side + Math.sin(age * 3 + i) * 7);
      const sy = Math.round(h * 0.84 - p * 72);
      const r = Math.round(4 + p * 7);
      ctx.fillStyle = `rgba(238, 248, 255, ${(0.5 * (1 - p)).toFixed(2)})`;
      ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
    if (Math.floor(age * (isFocal ? 14 : 5)) % 2 === 0) {
      ctx.strokeStyle = cue === 'tesla_cage' ? '#ff6e48' : '#7cf8ff';
      ctx.lineWidth = 2.2;
      for (const tx of [w * 0.09, w * 0.91]) {
        ctx.beginPath();
        ctx.moveTo(tx, h * 0.18);
        ctx.lineTo(tx + Math.sin(age * 31) * 16, h * 0.36);
        ctx.lineTo(tx - 8, h * 0.54);
        ctx.stroke();
      }
    }
  } else if (cue === 'crater_smoke' || cue === 'falling_ash') {
    const down = cue === 'falling_ash';
    for (let i = 0; i < 16; i++) {
      const p = (age * 0.65 * spd + i * 0.0625) % 1;
      const ex = Math.round(w * (((i * 41) % 96) / 100) + Math.sin(age * 2 + i) * 10);
      const ey = Math.round(down ? p * h : h * 0.9 - p * h * 0.78);
      ctx.fillStyle = down ? (i % 4 === 0 ? '#ff944c' : '#b9b4ad') : i % 3 === 0 ? '#ffd86b' : '#ff7b38';
      ctx.fillRect(ex, ey, 3, 3);
    }
  } else if (cue === 'rain_searchlights') {
    ctx.save();
    for (let b = 0; b < 2; b++) {
      const bx = w * (0.28 + b * 0.44);
      const swing = Math.sin(age * 1.1 * spd + b * 2.1) * 78;
      ctx.fillStyle = 'rgba(210, 244, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(bx, h * 0.95);
      ctx.lineTo(bx + swing - 36, 0);
      ctx.lineTo(bx + swing + 36, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(182, 224, 255, 0.46)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      const p = (age * 2.4 * spd + i * 0.07) % 1;
      const rx = ((i * 53) % w) - p * 34;
      const ry = p * h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 16);
      ctx.stroke();
    }
    ctx.restore();
  } else if (cue === 'vat_bubbles') {
    for (let i = 0; i < 16; i++) {
      const p = (age * 0.55 * spd + i * 0.065) % 1;
      const bx = Math.round(w * (0.08 + ((i * 29) % 84) / 100) + Math.sin(age * 2.6 + i) * 6);
      const by = Math.round(h * 0.92 - p * h * 0.8);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 226, 118, 0.75)' : 'rgba(116, 255, 188, 0.72)';
      ctx.fillRect(bx, by, 4, 4);
    }
  } else if (cue === 'falling_snow') {
    for (let i = 0; i < 22; i++) {
      const p = (age * 0.72 * spd + i * 0.047) % 1;
      const sx = Math.round(((i * 61 + age * 28 * spd) % (w + 24)) - 12);
      const sy = Math.round(p * h);
      ctx.fillStyle = i % 5 === 0 ? '#8ef8ff' : '#eef7ff';
      ctx.fillRect(sx, sy, 3, 3);
    }
  } else if (cue === 'dawn_pollen') {
    for (let i = 0; i < 18; i++) {
      const p = (age * 0.35 * spd + i * 0.056) % 1;
      const px = Math.round(w * (0.05 + ((i * 47) % 90) / 100) + Math.sin(age * 1.4 + i) * 12);
      const py = Math.round(h * 0.86 - p * h * 0.68);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(164, 255, 196, 0.82)' : 'rgba(255, 238, 152, 0.85)';
      ctx.fillRect(px, py, 3, 3);
    }
  }
}

export class ComicLayerCompositor {
  /** @param {() => void} [onAssetLoaded] */
  constructor(onAssetLoaded) {
    /** @type {Record<string, HTMLImageElement>} */
    this.imgs = {};
    this._onAssetLoaded = onAssetLoaded || null;
  }

  /** @param {string | undefined} key */
  ensureKey(key) {
    if (!key || this.imgs[key] || !LAYER_URLS[key] || typeof Image === 'undefined') return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (this._onAssetLoaded) this._onAssetLoaded();
    };
    img.src = LAYER_URLS[key];
    this.imgs[key] = img;
  }

  /** @param {import('./comic-data.js').ComicSpreadSpec} spread */
  ensureSpreadLoaded(spread) {
    this.ensureKey('clouds');
    for (const p of spread.panels) {
      const s = p.shot;
      this.ensureKey(s.bgKey);
      if (s.heroLayout) this.ensureKey(s.heroLayout.sprite || 'banquet_collared');
      if (s.rivalLayout) this.ensureKey(s.rivalLayout.sprite);
      if (s.cubLayout) this.ensureKey('butterback_cub');
      if (s.broodLayout) this.ensureKey(s.broodLayout.sprite);
      if (s.bunkerForeground) this.ensureKey('bunker_generals');
    }
  }

  ensureLoaded() {
    for (const key of Object.keys(LAYER_URLS)) this.ensureKey(key);
  }

  /** @returns {boolean} */
  allReady() {
    const vals = Object.values(this.imgs);
    return vals.length > 0 && vals.every((im) => im.complete && im.naturalWidth >= 4);
  }

  /**
   * Render a multi-plane HD pixel-art comic panel composition onto `ctx` (`560x330`).
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {import('./comic-data.js').ComicDioramaShot} shot
   * @param {number} age
   * @param {boolean} isFocal
   */
  renderLayeredPanel(ctx, w, h, shot, age, isFocal) {
    ctx.imageSmoothingEnabled = false;

    // Tier 3 Intentional Stillness B: Pure-black T.A.B.S. v1.0 blinking-cursor CRT terminal frame!
    if (shot.motionMode === 'tabs_cursor') {
      ctx.fillStyle = '#050a08';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(84, 255, 168, 0.05)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      ctx.strokeStyle = 'rgba(78, 232, 152, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, 18, w - 36, h - 36);

      const lines = shot.tabsLines || [
        '> T.A.B.S. v1.0 // ARK LOCKDOWN SEALED [184-YR TIMER]',
        '> HUMAN OPERATOR BIOSIGNATURES: 0 BPM',
        '> SURFACE BIOSPHERE: CULINARY FLORA STABILIZING',
        '> INITIALIZING COZY MARKET PROTOCOL... SETTING THE TABLE.',
      ];
      const totalChars = lines.reduce((acc, s) => acc + s.length, 0);
      let budget = Math.floor(age * 58);
      ctx.fillStyle = '#7dffb8';
      ctx.font = 'bold 13px monospace';
      let cursorX = 34;
      let cursorY = 126;
      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        const take = Math.max(0, Math.min(ln.length, budget));
        const sub = ln.slice(0, take);
        const y = 126 + i * 28;
        if (take > 0) {
          ctx.fillStyle = i === lines.length - 1 ? '#ffe478' : '#7dffb8';
          ctx.fillText(sub, 34, y);
          cursorX = 34 + ctx.measureText(sub).width + 4;
          cursorY = y;
        }
        budget -= ln.length;
        if (budget <= 0) break;
      }
      if (age * 58 < totalChars || Math.floor(age * 2.4) % 2 === 0) {
        ctx.fillStyle = '#7dffb8';
        ctx.fillRect(Math.round(cursorX), cursorY - 12, 9, 14);
      }
      return;
    }

    ctx.fillStyle = '#121620';
    ctx.fillRect(0, 0, w, h);

    // Tier 3 Intentional Stillness A: `terminal_still` locks camera & room completely motionless!
    const isStillRoom = shot.motionMode === 'terminal_still';
    const ease = isStillRoom ? 1 : 1 - Math.exp(-age * 1.75);
    const rate = isStillRoom ? 0 : isFocal ? 1.0 : 0.35;
    const driftX = isStillRoom ? 0 : Math.sin(age * 0.95 * rate) * (isFocal ? 7.5 : 2.8);
    const driftY = isStillRoom ? 0 : Math.cos(age * 0.75 * rate) * (isFocal ? 3.2 : 1.2);
    const shakeX =
      !isStillRoom && isFocal && shot.shakeOnReveal && age < 0.52
        ? Math.sin(age * 46) * (1 - age / 0.52) * 7.0
        : 0;
    const shakeY =
      !isStillRoom && isFocal && shot.shakeOnReveal && age < 0.52
        ? Math.cos(age * 39) * (1 - age / 0.52) * 4.5
        : 0;

    const camZoom = isStillRoom ? shot.bgZoomTo || 1.02 : lerp(shot.bgZoomFrom || 1.12, shot.bgZoomTo || 1.04, ease);
    const camPanX = isStillRoom ? 0 : lerp(shot.bgPanFromX || 0, shot.bgPanToX || 0, ease) + driftX * 0.45 + shakeX * 0.5;
    const camPanY = isStillRoom ? 0 : lerp(shot.bgPanFromY || 0, shot.bgPanToY || 0, ease) + driftY * 0.45 + shakeY * 0.5;

    const bgKey = shot.bgKey || 'atoll_crater';
    this.ensureKey(bgKey);
    drawCoverLayer(ctx, this.imgs[bgKey], w, h, camZoom, camPanX, camPanY);

    // Lone green CRT scanline & flatline heartbeat pulse inside the motionless dead Ark control room
    if (isStillRoom && bgKey === 'ark_dead_control') {
      const crtX = Math.round(w * 0.502);
      const crtY = Math.round(h * 0.715);
      const crtW = Math.round(w * 0.056);
      const crtH = Math.round(h * 0.088);
      const glow = 0.16 + Math.sin(age * 3.1) * 0.06;
      ctx.fillStyle = `rgba(110, 255, 172, ${glow.toFixed(2)})`;
      ctx.fillRect(crtX, crtY, crtW, crtH);
      const scanY = crtY + Math.round(((age * 18) % 1) * crtH);
      ctx.fillStyle = 'rgba(195, 255, 220, 0.65)';
      ctx.fillRect(crtX + 2, scanY, crtW - 4, 2);
      return;
    }

    if (shot.cloudLayer) {
      this.ensureKey('clouds');
      if (this.imgs.clouds?.complete && this.imgs.clouds.naturalWidth > 4) {
        ctx.save();
        ctx.globalAlpha = shot.cloudAlpha ?? 0.42;
        const cw = Math.round(w * 1.15);
        const ch = Math.round(h * 0.42);
        const scrollX = Math.round((age * (isFocal ? 11 : 4.5)) % cw);
        ctx.drawImage(this.imgs.clouds, scrollX, -8, cw, ch);
        ctx.drawImage(this.imgs.clouds, scrollX - cw, -8, cw, ch);
        ctx.restore();
      }
    }

    paintEnvFx(ctx, w, h, shot.fxCue, age, isFocal);

    // Rival Flagship Layer (`mantis`, `yeti`, `hydra`)
    if (shot.rivalLayout) {
      const rl = shot.rivalLayout;
      this.ensureKey(rl.sprite);
      drawArticulatedCharacter(ctx, this.imgs[rl.sprite], {
        cx: w * rl.x + driftX * 0.76 + shakeX,
        bottomY: h * rl.bottomY + driftY * 0.6 + shakeY,
        height: h * rl.scaleH,
        pose: rl.pose || 'roar',
        age: age + 0.35,
        isFocal,
        flipX: rl.flipX,
        hasCollar: Boolean(rl.tethered),
        collarZap: Boolean(rl.tethered),
        tethered: Boolean(rl.tethered),
      });
    }

    // Protagonist Banquet Shell Layer (`banquet_collared` vs uncollared `banquet_free`)
    if (shot.heroLayout) {
      const hl = shot.heroLayout;
      const spKey = hl.sprite || 'banquet_collared';
      this.ensureKey(spKey);
      drawArticulatedCharacter(ctx, this.imgs[spKey], {
        cx: w * hl.x + driftX * 0.82 + shakeX,
        bottomY: h * hl.bottomY + driftY * 0.65 + shakeY,
        height: h * hl.scaleH,
        pose: shot.playerPose || 'idle',
        age,
        isFocal,
        flipX: hl.flipX,
        hasCollar: spKey === 'banquet_collared',
        collarZap: Boolean(shot.collarZap),
        collarShatter: Boolean(shot.collarShatterFx),
      });
    }

    // Strait Bridge Beam-Clash Energy Collision (Molten-Butter Ray vs Mint-Slush Jet + Spore Cloud!)
    if (shot.beamClashFx) {
      const meetX = Math.round(w * (0.5 + Math.sin(age * 9) * 0.025));
      const meetY = Math.round(h * 0.53);
      ctx.lineWidth = 10 + Math.sin(age * 22) * 2.5;
      ctx.strokeStyle = '#ffd654';
      ctx.beginPath();
      ctx.moveTo(w * 0.28, h * 0.56);
      ctx.lineTo(meetX, meetY);
      ctx.stroke();

      ctx.strokeStyle = '#62ffba';
      ctx.beginPath();
      ctx.moveTo(w * 0.72, h * 0.5);
      ctx.lineTo(meetX, meetY);
      ctx.stroke();

      const r = 18 + Math.sin(age * 24) * 5;
      ctx.fillStyle = 'rgba(255, 252, 210, 0.88)';
      ctx.beginPath();
      ctx.arc(meetX, meetY, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Juvenile Companion & Brood Cutout Layers (`butterback_cub`, `mint_sprouts`, `prototype_brood`)
    if (shot.cubLayout) {
      this.ensureKey('butterback_cub');
      const cubImg = this.imgs.butterback_cub;
      if (cubImg?.complete && cubImg.naturalWidth > 4) {
        const cl = shot.cubLayout;
        const ch = Math.round(h * cl.scaleH);
        const cw = Math.round((cubImg.naturalWidth / cubImg.naturalHeight) * ch);
        const hop =
          shot.playerPose === 'stride'
            ? -Math.abs(Math.sin(age * 8.2 * rate)) * (isFocal ? 6 : 2)
            : Math.sin(age * 3.4 * rate) * 2.2;
        const walkX = shot.playerPose === 'stride' ? lerp(-18, 10, Math.min(1, age / 2.2)) : 0;
        ctx.drawImage(
          cubImg,
          Math.round(w * cl.x - cw * 0.5 + walkX + driftX * 0.95 + shakeX),
          Math.round(h * cl.bottomY - ch + hop + driftY * 0.75 + shakeY),
          cw,
          ch
        );
      }
    }

    if (shot.broodLayout) {
      const bl = shot.broodLayout;
      this.ensureKey(bl.sprite);
      const bImg = this.imgs[bl.sprite];
      if (bImg?.complete && bImg.naturalWidth > 4) {
        const bh = Math.round(h * bl.scaleH);
        const bw = Math.round((bImg.naturalWidth / bImg.naturalHeight) * bh);
        const bob = Math.sin(age * 3.8 * rate + 0.7) * 2.5;
        ctx.drawImage(
          bImg,
          Math.round(w * bl.x - bw * 0.5 + driftX * 0.92 + shakeX),
          Math.round(h * bl.bottomY - bh + bob + driftY * 0.72 + shakeY),
          bw,
          bh
        );
      }
    }

    if (shot.bunkerForeground) {
      this.ensureKey('bunker_generals');
      if (this.imgs.bunker_generals?.complete && this.imgs.bunker_generals.naturalWidth > 4) {
        const fgZoom = shot.bunkerZoom || 1.05;
        const fgPanX = -driftX * 0.85 + shakeX * 0.35;
        const fgPanY = (shot.bunkerOffsetY || 0) - driftY * 0.65 + shakeY * 0.35;
        drawCoverLayer(ctx, this.imgs.bunker_generals, w, h, fgZoom, fgPanX, fgPanY);

        const sweepAng = age * (isFocal ? 3.2 : 1.2);
        ctx.strokeStyle = 'rgba(120, 255, 170, 0.75)';
        ctx.lineWidth = 1.6;
        for (const [rx, ry] of [
          [w * 0.118 + fgPanX, h * 0.825 + fgPanY],
          [w * 0.88 + fgPanX, h * 0.825 + fgPanY],
        ]) {
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + Math.cos(sweepAng) * 14, ry + Math.sin(sweepAng) * 14);
          ctx.stroke();
        }

        if (shot.actorGesture === 'toast' && isFocal && age > 0.18 && age < 1.6) {
          const gx = w * 0.598 + fgPanX;
          const gy = h * 0.605 + fgPanY;
          const sp = 5 + Math.sin(age * 16) * 3;
          ctx.strokeStyle = '#fff6b8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(gx - sp, gy);
          ctx.lineTo(gx + sp, gy);
          ctx.moveTo(gx, gy - sp);
          ctx.lineTo(gx, gy + sp);
          ctx.stroke();
        }
      }
    }

    if (bgKey === 'coldwar_map') {
      const blinkA = Math.floor(age * 4) % 2 === 0;
      ctx.fillStyle = blinkA ? '#ff5436' : '#ffd24c';
      ctx.fillRect(Math.round(w * 0.088), Math.round(h * 0.855), 5, 5);
      ctx.fillStyle = !blinkA ? '#66ffaa' : '#ff6840';
      ctx.fillRect(Math.round(w * 0.935), Math.round(h * 0.72), 5, 5);
    }
  }

  /**
   * Paint layered HD pixel-art cut-in scenes (`136x100`) during live combat!
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {'player' | 'player_free' | 'rival' | 'mantis' | 'hydra' | 'bunker' | 'minion' | 'mint_sprouts' | 'tabs'} focus
   * @param {'speak' | 'clap' | 'zap' | 'gate_open' | 'pod_drop'} gesture
   * @param {number} t
   */
  paintLayeredCutIn(ctx, w, h, focus, gesture, t) {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#141822';
    ctx.fillRect(0, 0, w, h);

    if (focus === 'tabs') {
      ctx.fillStyle = '#06120d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#48e89a';
      ctx.lineWidth = 2;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#7dffbe';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('T.A.B.S.', 14, 24);
      if (Math.floor(t * 3) % 2 === 0) ctx.fillRect(80, 14, 7, 11);
      for (let i = 0; i < 14; i++) {
        const bh = Math.round(4 + Math.abs(Math.sin(t * 9 + i * 0.6)) * 34);
        ctx.fillStyle = i % 3 === 0 ? '#ffe270' : '#58f0a4';
        ctx.fillRect(14 + i * 8, h - 14 - bh, 5, bh);
      }
      return;
    }

    if (focus === 'bunker') {
      this.ensureKey('atoll_crater');
      this.ensureKey('bunker_generals');
      drawCoverLayer(ctx, this.imgs.atoll_crater, w, h, 1.15, Math.sin(t * 0.9) * 5, -6);
      const bImg = this.imgs.bunker_generals;
      if (bImg?.complete && bImg.naturalWidth > 4) {
        const bob = Math.round(Math.sin(t * (gesture === 'clap' ? 12 : 6.5)) * 2);
        ctx.drawImage(
          bImg,
          Math.round(bImg.naturalWidth * 0.23),
          Math.round(bImg.naturalHeight * 0.42),
          Math.round(bImg.naturalWidth * 0.52),
          Math.round(bImg.naturalHeight * 0.56),
          0,
          Math.max(0, bob),
          w,
          h
        );
      }
      ctx.fillStyle = Math.floor(t * 5) % 2 === 0 ? '#ff5c38' : '#5e1d14';
      ctx.fillRect(w - 13, 7, 6, 6);
      ctx.fillStyle = '#72ffd0';
      for (let i = 0; i < 8; i++) {
        const bh = Math.round(3 + Math.abs(Math.sin(t * 14 + i * 0.85)) * 13);
        ctx.fillRect(8 + i * 5, h - 6 - bh, 3, bh);
      }
    } else if (focus === 'player' || focus === 'player_free') {
      const free = focus === 'player_free';
      const bgK = free ? 'slaughterhouse_pit' : 'atoll_mocktown';
      const chK = free ? 'banquet_free' : 'banquet_collared';
      this.ensureKey(bgK);
      this.ensureKey(chK);
      drawCoverLayer(ctx, this.imgs[bgK], w, h, 1.2, 0, 8);
      const pImg = this.imgs[chK];
      if (pImg?.complete && pImg.naturalWidth > 4) {
        const jolt = Math.round(Math.sin(t * (free ? 10 : 24)) * 1.8);
        ctx.drawImage(
          pImg,
          Math.round(pImg.naturalWidth * (free ? 0.18 : 0.34)),
          Math.round(pImg.naturalHeight * (free ? 0.1 : 0.22)),
          Math.round(pImg.naturalWidth * 0.64),
          Math.round(pImg.naturalHeight * 0.56),
          jolt,
          2,
          w,
          h - 2
        );
      }
      ctx.strokeStyle = free ? '#ffd95e' : Math.floor(t * 12) % 2 === 0 ? '#6af4ff' : '#ff6a48';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      if (free) {
        ctx.arc(w * 0.5, h * 0.55, 22 + ((t * 28) % 22), 0, Math.PI * 2);
      } else {
        for (let a = 0; a < 7; a++) {
          const ang = (a / 6) * Math.PI * 2 + t * 7;
          const r = 18 + ((a % 2) * 6 - 3);
          const lx = 58 + Math.cos(ang) * r;
          const ly = 56 + Math.sin(ang) * r;
          if (a === 0) ctx.moveTo(lx, ly);
          else ctx.lineTo(lx, ly);
        }
      }
      ctx.stroke();
    } else if (focus === 'mint_sprouts') {
      this.ensureKey('cloning_hatchery');
      this.ensureKey('mint_sprouts');
      drawCoverLayer(ctx, this.imgs.cloning_hatchery, w, h, 1.18, 0, 4);
      const mImg = this.imgs.mint_sprouts;
      if (mImg?.complete && mImg.naturalWidth > 4) {
        const bob = Math.round(Math.sin(t * 5.2) * 2);
        ctx.drawImage(mImg, 4, 6 + bob, w - 8, h - 8);
      }
    } else if (focus === 'minion') {
      this.ensureKey('atoll_mocktown');
      this.ensureKey('prototype_brood');
      drawCoverLayer(ctx, this.imgs.atoll_mocktown, w, h, 1.15, 0, 10);
      const mImg = this.imgs.prototype_brood;
      if (mImg?.complete && mImg.naturalWidth > 4) {
        const hop = Math.round(Math.abs(Math.sin(t * 7.8)) * 5);
        ctx.drawImage(mImg, -4, 8 - hop, w + 8, h - 4);
      }
      const barH = Math.max(8, Math.round(82 - t * 56));
      for (let x = 12; x < w; x += 22) {
        ctx.fillStyle = '#14171f';
        ctx.fillRect(x, 0, 5, barH);
        ctx.fillStyle = '#3b4354';
        ctx.fillRect(x + 1, 0, 1, barH);
      }
      ctx.fillStyle = '#14171f';
      ctx.fillRect(0, barH - 5, w, 5);
    } else {
      const spKey = focus === 'mantis' ? 'mantis' : focus === 'hydra' ? 'hydra' : 'yeti';
      const bgKey = focus === 'mantis' ? 'strait_bridge' : focus === 'hydra' ? 'green_ark_gates' : '';
      if (bgKey) {
        this.ensureKey(bgKey);
        drawCoverLayer(ctx, this.imgs[bgKey], w, h, 1.16, 0, 0);
      } else {
        ctx.fillStyle = '#102234';
        ctx.fillRect(0, 0, w, h);
      }
      this.ensureKey(spKey);
      const rImg = this.imgs[spKey];
      if (rImg?.complete && rImg.naturalWidth > 4) {
        const shudder = Math.round(Math.sin(t * 28) * 2.0);
        ctx.drawImage(
          rImg,
          Math.round(rImg.naturalWidth * 0.12),
          Math.round(rImg.naturalHeight * 0.04),
          Math.round(rImg.naturalWidth * 0.68),
          Math.round(rImg.naturalHeight * 0.6),
          shudder,
          4,
          w,
          h - 2
        );
      }
      ctx.strokeStyle =
        focus === 'mantis' ? 'rgba(116, 255, 188, 0.78)' : focus === 'hydra' ? 'rgba(210, 150, 255, 0.78)' : 'rgba(154, 246, 255, 0.78)';
      ctx.lineWidth = 2;
      const scroll = (t * 210) % 26;
      for (let i = 0; i < 9; i++) {
        const x = 8 + i * 15;
        ctx.beginPath();
        ctx.moveTo(x, -scroll);
        ctx.lineTo(x - 5, h);
        ctx.stroke();
      }
    }
  }
}
