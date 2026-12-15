// @ts-check
/**
 * Wild Harvest — Art-Directed Comic Visual Effects, Native Collar Overload LED Shifter,
 * Subtle Biome-Matched Mantis Wing Shimmer, Inked Roar Arcs, Lightning & Atmospheric Bokeh (`src/campaign/comic-fx.js`).
 */
import { clamp } from '../core/util.js';

/**
 * Hue-shift strictly the glowing cyan emitter LED pixels inside Banquet Shell's natively illustrated steel collar
 * (`sheet-tortoise-collared.png`) to blazing crimson-amber warning light during `collarZap` overload!
 * @param {Uint8ClampedArray} d
 * @param {number} W
 * @param {number} H
 */
export function tintNativeCollarLedsCrimson(d, W, H) {
  const xMin = Math.floor(W * 0.56);
  const xMax = Math.ceil(W * 0.81);
  const yMin = Math.floor(H * 0.43);
  const yMax = Math.ceil(H * 0.68);
  for (let y = yMin; y <= yMax; y++) {
    for (let x = xMin; x <= xMax; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] < 160) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      if (b > 118 && g > 114 && b > r + 18) {
        const hot = Math.max(0, (g + b - 240) / 270);
        d[i] = Math.min(255, Math.round(238 + hot * 17));
        d[i + 1] = Math.min(255, Math.round(72 + hot * 168));
        d[i + 2] = Math.min(255, Math.round(36 + hot * 92));
      }
    }
  }
}

/**
 * Draw subtle, painterly tapered sonic air-pressure ripples strictly ahead of a roaring Titan's snout
 * (zero plain geometric `)))` Wi-Fi arcs, zero mouth-covering blobs!).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} mouthX
 * @param {number} mouthY
 * @param {number} age
 * @param {boolean} isFocal
 * @param {string} [tintHex]
 * @param {number} [dirX=1]
 */
export function paintRoarShockwaves(ctx, mouthX, mouthY, age, isFocal, tintHex = '255, 224, 118', dirX = 1) {
  ctx.save();
  const rate = isFocal ? 1.0 : 0.36;
  const baseAng = dirX >= 0 ? -0.04 : Math.PI + 0.04;
  // Tapered directional air-burst streaks (graphic-novel speed-wash ahead of jaws)
  for (let i = 0; i < 5; i++) {
    const p = (age * 1.35 * rate + i * 0.2) % 1;
    const spread = (i - 2) * 0.22;
    const ang = baseAng + spread;
    const r0 = 20 + p * (isFocal ? 44 : 26);
    const len = (1 - p * 0.55) * (isFocal ? 46 : 26);
    const alpha = Math.sin(p * Math.PI) * (isFocal ? 0.52 : 0.22);
    if (alpha <= 0.02) continue;
    const x0 = mouthX + Math.cos(ang) * r0;
    const y0 = mouthY + Math.sin(ang) * r0;
    const x1 = mouthX + Math.cos(ang) * (r0 + len);
    const y1 = mouthY + Math.sin(ang) * (r0 + len);
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, `rgba(${tintHex}, 0)`);
    grad.addColorStop(0.35, `rgba(${tintHex}, ${alpha.toFixed(2)})`);
    grad.addColorStop(1, `rgba(255, 252, 240, 0)`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = (1 - p * 0.5) * 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Paint restrained, art-directed species roar energy strictly AHEAD of each Titan's hand-drawn jaws/scythes
 * (zero mouth-covering blobs, zero `+` crosshairs, zero confetti `fillRect` squares!).
 * @param {CanvasRenderingContext2D} ctx
 * @param {'tortoise' | 'yeti' | 'hydra' | 'mantis'} species
 * @param {{ soleV: number, mouthU: number, mouthV: number }} meta
 * @param {number} dw
 * @param {number} dh
 * @param {number} age
 * @param {boolean} isFocal
 */
export function paintSpeciesRoarFx(ctx, species, meta, dw, dh, age, isFocal) {
  const mx = dw * (meta.mouthU - 0.5);
  const my = -dh * (meta.soleV - meta.mouthV);

  if (species === 'tortoise') {
    paintRoarShockwaves(ctx, mx + dw * 0.09, my, age, isFocal, '255, 212, 102', 1);
  } else if (species === 'yeti') {
    paintRoarShockwaves(ctx, mx - dw * 0.08, my, age, isFocal, '158, 242, 255', -1);
  } else if (species === 'hydra') {
    paintRoarShockwaves(ctx, mx + dw * 0.07, my, age, isFocal, '218, 152, 255', 1);
  } else {
    const sx = dw * (0.44 - 0.5);
    const sy = -dh * (meta.soleV - 0.44);
    paintRoarShockwaves(ctx, sx, sy, age, isFocal, '132, 255, 198', -1);
  }
}

/**
 * Draw branched jagged high-voltage comic lightning arcs (`collarZap`, `tesla_cage`, storm flashes).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} seed
 * @param {string} outerColor
 */
export function paintJaggedLightningBolt(ctx, x0, y0, x1, y1, seed, outerColor) {
  const segs = 7;
  /** @type {Array<[number, number]>} */
  const pts = [[x0, y0]];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const perpX = -dy * 0.13;
  const perpY = dx * 0.13;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jag = Math.sin(seed * 13.7 + i * 4.3) * (1 - Math.abs(t - 0.5) * 1.4);
    pts.push([Math.round(x0 + dx * t + perpX * jag), Math.round(y0 + dy * t + perpY * jag)]);
  }
  pts.push([x1, y1]);

  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'round';
  for (const [lw, col] of /** @type {Array<[number, string]>} */ ([
    [7.2, 'rgba(12, 10, 14, 0.7)'],
    [4.4, outerColor],
    [1.8, '#ffffff'],
  ])) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Paint mid-plane story energy visual effects (storm lightning flashes, collar-shatter liberation nova,
 * high-voltage Tesla cage arcs, bioluminescent spore mist ribbons).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {import('./comic-data.js').ComicDioramaShot} shot
 * @param {number} age
 * @param {boolean} isFocal
 */
export function paintMidgroundStoryFx(ctx, w, h, shot, age, isFocal, relZoom = 1, dPanX = 0, dPanY = 0) {
  const cue = shot.fxCue;
  const rate = isFocal ? 1.0 : 0.4;
  ctx.save();
  if (relZoom !== 1 || dPanX !== 0 || dPanY !== 0) {
    ctx.translate(w * 0.5 + dPanX, h * 0.5 + dPanY);
    ctx.scale(relZoom, relZoom);
    ctx.translate(-w * 0.5, -h * 0.5);
  }

  if (cue === 'rain_searchlights') {
    const cycle = (age * 0.55 * rate) % 2.4;
    if (cycle < 0.16) {
      const flashA = (1 - cycle / 0.16) * (isFocal ? 0.2 : 0.08);
      ctx.fillStyle = `rgba(205, 238, 255, ${flashA.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
      const bx = w * (Math.floor(age) % 2 === 0 ? 0.22 : 0.78);
      paintJaggedLightningBolt(ctx, bx, 0, bx + 28, h * 0.48, Math.floor(age * 9), 'rgba(130, 224, 255, 0.76)');
    }
  }

  if (cue === 'tesla_cage') {
    const step = Math.floor(age * (shot.collarZap ? 14 : 8) * rate);
    const arcCol = shot.collarZap ? 'rgba(255, 134, 72, 0.85)' : 'rgba(110, 240, 255, 0.72)';
    for (const [ax, bx] of [
      [w * (0.06 + (step % 3) * 0.015), w * (0.08 + ((step + 1) % 3) * 0.01)],
      [w * (0.94 - ((step + 1) % 3) * 0.015), w * (0.91 - (step % 3) * 0.01)],
    ]) {
      paintJaggedLightningBolt(ctx, ax, h * 0.08, bx, h * 0.88, step + ax * 0.03, arcCol);
    }
    if (shot.collarZap && step % 2 === 0) {
      paintJaggedLightningBolt(ctx, w * 0.08, h * 0.14, w * 0.92, h * 0.16, step + 5, 'rgba(120, 242, 255, 0.55)');
    }
  }

  // Collar overload feedback stays strictly diegetic on Banquet's native collar LEDs & warm radial neck glow
  // inside `ComicActorRig` (zero floating jagged lines cutting across his sandwich!).

  if (shot.collarShatterFx && age < 2.4) {
    const p = Math.min(1, age / 1.6);
    const hl = shot.heroLayout;
    const nx = hl ? w * (hl.x + (hl.flipX ? -0.11 : 0.11)) : w * 0.48;
    const ny = hl ? clamp(h * (hl.bottomY - hl.scaleH * 0.44), h * 0.24, h * 0.76) : h * 0.46;
    if (age < 0.28) {
      const fl = 1 - age / 0.28;
      ctx.fillStyle = `rgba(255, 244, 198, ${(fl * 0.42).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (age < 0.75) {
      const rayA = (1 - age / 0.75) * 0.85;
      ctx.strokeStyle = `rgba(255, 232, 122, ${rayA.toFixed(2)})`;
      ctx.lineWidth = 3;
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + 0.22;
        ctx.beginPath();
        ctx.moveTo(nx + Math.cos(ang) * 14, ny + Math.sin(ang) * 14);
        ctx.lineTo(nx + Math.cos(ang) * (42 + p * 90), ny + Math.sin(ang) * (42 + p * 90));
        ctx.stroke();
      }
    }
    const ringR = 16 + p * w * 0.44;
    ctx.strokeStyle = `rgba(255, 224, 112, ${((1 - p) * 0.78).toFixed(2)})`;
    ctx.lineWidth = (1 - p * 0.7) * 6;
    ctx.beginPath();
    ctx.arc(nx, ny, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(110, 250, 255, ${((1 - p) * 0.62).toFixed(2)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(nx, ny, ringR * 0.74, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hydraulic shear sparks spraying off Banquet's braced shell during Issue #7 Bulkhead Hold!
  if (shot.fgKey === 'fg_bulkhead' && shot.playerPose === 'brace') {
    for (let i = 0; i < 10; i++) {
      const p = (age * 1.45 * rate + i * 0.1) % 1;
      const sx = w * (0.28 + ((i * 19) % 32) / 100) + (i % 2 === 0 ? -1 : 1) * p * 34;
      const sy = h * 0.30 + p * p * h * 0.28;
      ctx.fillStyle = i % 2 === 0 ? '#ffe888' : '#ff7a38';
      ctx.fillRect(Math.round(sx), Math.round(sy), 3, 2);
    }
  }

  // Sunlit golden stream shimmer across the valley brook on Post-Human Dawn (`ISSUE_7_EPILOGUE` Panel 4)
  if (/** @type {string | undefined} */ (shot.bgKey) === 'posthuman_dawn') {
    for (let i = 0; i < 7; i++) {
      const gx = w * (0.48 + ((i * 17) % 24) / 100) + Math.sin(age * 1.8 + i) * 6;
      const gy = h * (0.60 + i * 0.05);
      const gl = 0.28 + 0.34 * Math.abs(Math.sin(age * 2.8 + i * 1.3));
      ctx.fillStyle = `rgba(255, 246, 186, ${gl.toFixed(2)})`;
      ctx.fillRect(Math.round(gx), Math.round(gy), 10 + (i % 3) * 5, 2);
    }
  }

  // Painterly curving braided Ark umbilical energy conduits anchored behind Hydra (zero flat straight sticks over face!)
  if (shot.storyProp === 'umbilical_beams') {
    const tx = w * 0.62;
    const ty = h * 0.52;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of [
      { sx: w * 0.06, sy: h * 0.34, cx: w * 0.32, cy: h * 0.26, col: '188, 126, 255' },
      { sx: w * 0.96, sy: h * 0.28, cx: w * 0.80, cy: h * 0.24, col: '98, 240, 255' },
    ]) {
      const pulse = 0.58 + 0.32 * Math.sin(age * 9 * rate + b.sx);
      const sway = Math.sin(age * 3.4 * rate + b.sx) * 7;
      ctx.strokeStyle = `rgba(${b.col}, ${(0.28 * pulse).toFixed(2)})`;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.quadraticCurveTo(b.cx, b.cy + sway, tx, ty);
      ctx.stroke();

      ctx.strokeStyle = `rgba(240, 246, 255, ${(0.76 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.quadraticCurveTo(b.cx, b.cy + sway, tx, ty);
      ctx.stroke();

      for (let k = 0; k < 3; k++) {
        const u = (age * 0.9 * rate + k * 0.333) % 1;
        const inv = 1 - u;
        const px = inv * inv * b.sx + 2 * inv * u * b.cx + u * u * tx;
        const py = inv * inv * b.sy + 2 * inv * u * (b.cy + sway) + u * u * ty;
        const bg = ctx.createRadialGradient(px, py, 0.5, px, py, 7.5);
        bg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        bg.addColorStop(0.5, `rgba(${b.col}, 0.55)`);
        bg.addColorStop(1, `rgba(${b.col}, 0)`);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(px, py, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  if (cue === 'vat_bubbles' || /** @type {string | undefined} */ (shot.bgKey) === 'spore_breadbasket') {
    for (let b = 0; b < 2; b++) {
      const yBase = h * (0.62 + b * 0.14);
      ctx.strokeStyle = b === 0 ? 'rgba(116, 255, 192, 0.22)' : 'rgba(214, 142, 255, 0.20)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 28) {
        const wy = yBase + Math.sin(x * 0.016 + age * 1.6 * rate + b * 2.1) * 14;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Paint close-camera foreground bokeh particles, embers, snow flurries, rain droplets, dawn butterflies,
 * and subtle warm anamorphic lens bloom IN FRONT OF the foreground parallax framing layer (`1.45x` depth)!
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {import('./comic-data.js').ComicDioramaShot} shot
 * @param {number} age
 * @param {boolean} isFocal
 * @param {number} driftX
 */
export function paintForegroundBokehAndBloom(ctx, w, h, shot, age, isFocal, driftX) {
  if (shot.motionMode === 'terminal_still' || shot.motionMode === 'tabs_cursor') return;
  const cue = shot.fxCue;
  const bg = /** @type {string | undefined} */ (shot.bgKey);
  const rate = isFocal ? 1.0 : 0.35;
  const fgShift = -driftX * 1.35;
  ctx.save();

  if (cue === 'crater_smoke' || cue === 'falling_ash' || cue === 'tesla_cage' || bg === 'slaughterhouse_pit') {
    for (let i = 0; i < 9; i++) {
      const p = (age * 0.48 * rate + i * 0.11) % 1;
      const fx = ((w * (((i * 37 + 13) % 97) / 97) + fgShift + Math.sin(age * 1.9 + i) * 18) % (w + 30)) - 15;
      const fy = cue === 'falling_ash' ? p * h : h * (1.04 - p * 1.08);
      const rad = 4.5 + (i % 3) * 2.6;
      const g = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, rad);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(255, 224, 130, 0.78)' : 'rgba(255, 118, 52, 0.72)');
      g.addColorStop(1, 'rgba(255, 92, 32, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cue === 'falling_snow' || bg === 'cryo_hangar' || bg === 'green_ark_gates') {
    for (let i = 0; i < 10; i++) {
      const p = (age * 0.54 * rate + i * 0.1) % 1;
      const fx = ((w * (((i * 43 + 9) % 97) / 97) + fgShift + age * 22 * rate) % (w + 30)) - 15;
      const fy = p * h;
      const rad = 4 + (i % 3) * 2.2;
      const g = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, rad);
      g.addColorStop(0, 'rgba(235, 250, 255, 0.68)');
      g.addColorStop(1, 'rgba(180, 235, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cue === 'dawn_pollen' || bg === 'posthuman_dawn') {
    for (let i = 0; i < 10; i++) {
      const p = (age * 0.28 * rate + i * 0.1) % 1;
      const fx = w * (0.06 + ((i * 31) % 88) / 100) + fgShift * 0.7 + Math.sin(age * 1.3 + i) * 16;
      const fy = h * (0.94 - p * 0.78);
      const rad = 5 + (i % 3) * 3;
      const g = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, rad);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(172, 255, 206, 0.66)' : 'rgba(255, 242, 162, 0.72)');
      g.addColorStop(1, 'rgba(255, 236, 140, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let b = 0; b < 3; b++) {
      const bx = w * (0.22 + b * 0.3) + Math.sin(age * 1.4 * rate + b * 2.3) * 26 + fgShift * 0.5;
      const by = h * (0.64 - b * 0.08) + Math.cos(age * 2.1 * rate + b) * 14;
      const flap = Math.max(1.5, Math.abs(Math.sin(age * 13 * rate + b)) * 6);
      ctx.fillStyle = b === 1 ? '#8effc8' : '#ffe86e';
      ctx.fillRect(Math.round(bx - flap - 1), Math.round(by - 2), Math.round(flap), 4);
      ctx.fillRect(Math.round(bx + 1), Math.round(by - 2), Math.round(flap), 4);
      ctx.fillStyle = '#241a12';
      ctx.fillRect(Math.round(bx), Math.round(by - 2), 1, 5);
    }
  } else if (cue === 'vat_bubbles') {
    for (let i = 0; i < 8; i++) {
      const p = (age * 0.42 * rate + i * 0.125) % 1;
      const fx = w * (0.08 + ((i * 39) % 84) / 100) + fgShift * 0.6 + Math.sin(age * 2 + i) * 10;
      const fy = h * (0.98 - p * 0.9);
      const rad = 4 + (i % 3) * 2.2;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(132, 255, 208, 0.58)' : 'rgba(232, 176, 255, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fx, fy, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fillRect(Math.round(fx - rad * 0.4), Math.round(fy - rad * 0.4), 2, 2);
    }
  } else if (cue === 'rain_searchlights' || bg === 'coastal_port' || bg === 'strait_bridge') {
    ctx.strokeStyle = 'rgba(190, 234, 255, 0.44)';
    ctx.lineWidth = 2.0;
    for (let i = 0; i < 12; i++) {
      const p = (age * 2.9 * rate + i * 0.083) % 1;
      const rx = ((w * (((i * 37 + 11) % 97) / 97) + fgShift - p * 46) % (w + 40) + (w + 40)) % (w + 40) - 20;
      const ry = p * h;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 26);
      ctx.stroke();
    }
  }

  const bloomG = ctx.createRadialGradient(w * 0.5, 0, 10, w * 0.5, 0, w * 0.68);
  const bloomTint =
    bg === 'posthuman_dawn'
      ? 'rgba(255, 232, 146, 0.24)'
      : bg === 'slaughterhouse_pit' || bg === 'ash_railyard'
        ? 'rgba(255, 114, 52, 0.14)'
        : bg === 'cloning_hatchery' || bg === 'spore_breadbasket'
          ? 'rgba(98, 255, 196, 0.13)'
          : cue === 'rain_searchlights' || bg === 'coastal_port' || bg === 'strait_bridge'
            ? 'rgba(136, 212, 255, 0.15)'
            : 'rgba(255, 240, 192, 0.12)';
  bloomG.addColorStop(0, bloomTint);
  bloomG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bloomG;
  ctx.fillRect(0, 0, w, h * 0.48);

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
 * @param {string} [bgKey='']
 */
export function paintEnvFx(ctx, w, h, cue, age, isFocal, bgKey = '') {
  if (!cue && bgKey !== 'spore_breadbasket') return;
  const spd = isFocal ? 1.0 : 0.42;
  if (bgKey === 'spore_breadbasket') {
    for (let i = 0; i < 14; i++) {
      const p = (age * 0.34 * spd + i * 0.072) % 1;
      const sx = w * (0.06 + ((i * 37) % 88) / 100) + Math.sin(age * 1.6 + i) * 14;
      const sy = h * (0.88 - p * 0.72);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(138, 255, 176, 0.78)' : 'rgba(218, 138, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(sx, sy, i % 3 === 0 ? 2.6 : 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (cue === 'cradle_steam' || cue === 'tesla_cage') {
    for (let i = 0; i < 8; i++) {
      const p = (age * 0.85 * spd + i * 0.13) % 1;
      const side = i % 2 === 0 ? w * 0.11 : w * 0.89;
      const sx = Math.round(side + Math.sin(age * 3 + i) * 7);
      const sy = Math.round(h * 0.84 - p * 72);
      const r = 6 + p * 9;
      const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, r);
      g.addColorStop(0, `rgba(238, 248, 255, ${(0.44 * (1 - p)).toFixed(2)})`);
      g.addColorStop(1, 'rgba(238, 248, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cue === 'crater_smoke' || cue === 'falling_ash') {
    const down = cue === 'falling_ash';
    for (let i = 0; i < 18; i++) {
      const p = (age * 0.65 * spd + i * 0.056) % 1;
      const ex = Math.round(w * (((i * 41) % 96) / 100) + Math.sin(age * 2.2 + i) * 11);
      const ey = Math.round(down ? p * h : h * 0.9 - p * h * 0.78);
      const r = i % 3 === 0 ? 3.2 : 2.2;
      ctx.fillStyle = down ? 'rgba(20, 16, 14, 0.5)' : 'rgba(255, 130, 46, 0.32)';
      ctx.beginPath();
      ctx.arc(ex, ey, r + 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = down ? (i % 4 === 0 ? '#ffa458' : '#cfc9c0') : i % 3 === 0 ? '#ffe680' : '#ff7b38';
      ctx.beginPath();
      ctx.arc(ex, ey, r, 0, Math.PI * 2);
      ctx.fill();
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
      const r = 2.4 + (i % 3) * 1.1;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 226, 118, 0.78)' : 'rgba(116, 255, 188, 0.76)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(bx - 1, by - 1, 1.5, 1.5);
    }
  } else if (cue === 'spore_plume') {
    for (let i = 0; i < 16; i++) {
      const p = (age * 0.42 * spd + i * 0.062) % 1;
      const sx = Math.round(w * (0.10 + ((i * 37) % 80) / 100) + Math.sin(age * 2.1 + i) * 14);
      const sy = Math.round(h * 0.94 - p * h * 0.84);
      const r = 10 + p * 18;
      ctx.fillStyle = i % 2 === 0 ? `rgba(88, 224, 138, ${((1 - p) * 0.22).toFixed(2)})` : `rgba(182, 255, 114, ${((1 - p) * 0.18).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(218, 255, 174, 0.85)';
      ctx.fillRect(sx - 1, sy - 1, 3, 3);
    }
  } else if (cue === 'falling_snow') {
    for (let i = 0; i < 24; i++) {
      const p = (age * 0.72 * spd + i * 0.042) % 1;
      const sx = (((i * 61 + age * 28 * spd + Math.sin(age * 2.1 + i) * 14) % (w + 24)) + (w + 24)) % (w + 24) - 12;
      const sy = p * h;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(142, 248, 255, 0.85)' : 'rgba(242, 250, 255, 0.88)';
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 2.4 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cue === 'dawn_pollen') {
    for (let i = 0; i < 18; i++) {
      const p = (age * 0.35 * spd + i * 0.056) % 1;
      const px = Math.round(w * (0.05 + ((i * 47) % 90) / 100) + Math.sin(age * 1.4 + i) * 12);
      const py = Math.round(h * 0.86 - p * h * 0.68);
      ctx.fillStyle = 'rgba(255, 240, 168, 0.26)';
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 3 === 0 ? 'rgba(164, 255, 196, 0.92)' : 'rgba(255, 244, 168, 0.95)';
      ctx.beginPath();
      ctx.arc(px, py, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Draw bespoke animated diegetic story props (Vance toast glint, Port Novaya distress/jammed waves,
 * retracting Pen-04 cage bars, T.A.B.S. "BOARDING DENIED // VANCE" stamp, Sato tape reels & Hydra umbilicals).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w @param {number} h
 * @param {import('./comic-data.js').ComicDioramaShot} shot
 * @param {number} age @param {boolean} isFocal
 * @param {number} [relZoom=1] @param {number} [dPanX=0] @param {number} [dPanY=0]
 */
export function paintStoryPropOverlay(ctx, w, h, shot, age, isFocal, relZoom = 1, dPanX = 0, dPanY = 0) {
  const isFreightCage = shot.bgKey === 'ash_railyard' && Boolean(shot.cubLayout) && Boolean(shot.broodLayout);
  const prop = shot.storyProp || (shot.actorGesture === 'toast' ? 'vance_toast' : '');
  if (!prop && !isFreightCage) return;
  const spd = isFocal ? 1.0 : 0.38;
  ctx.save();
  if (isFreightCage) {
    ctx.save();
    ctx.translate(w * 0.5 + dPanX, h * 0.5 + dPanY);
    ctx.scale(relZoom, relZoom);
    ctx.translate(-w * 0.5, -h * 0.5);
    const barTop = Math.round(h * 0.52);
    const barBot = Math.round(h * 0.90);
    ctx.fillStyle = 'rgba(24, 28, 34, 0.88)';
    ctx.fillRect(Math.round(w * 0.53), barTop, Math.round(w * 0.33), 5);
    for (let x = Math.round(w * 0.55); x <= w * 0.85; x += Math.max(16, Math.round(w * 0.032))) {
      ctx.fillStyle = 'rgba(26, 30, 38, 0.82)';
      ctx.fillRect(x, barTop, 4, barBot - barTop);
      ctx.fillStyle = 'rgba(130, 142, 158, 0.48)';
      ctx.fillRect(x + 1, barTop, 1, barBot - barTop);
    }
    ctx.restore();
  }

  if (prop === 'vance_toast') {
    ctx.translate(w * 0.5 + dPanX, h * 0.5 + dPanY);
    ctx.scale(relZoom, relZoom);
    ctx.translate(-w * 0.5, -h * 0.5);
    const gx = Math.round(w * 0.61);
    const gy = Math.round(h * 0.63);
    const pulse = 0.55 + 0.45 * Math.sin(age * 5.2 * spd);
    const r = 7 + pulse * 8;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, r * 1.9);
    g.addColorStop(0, `rgba(255, 252, 210, ${(0.88 * pulse).toFixed(2)})`);
    g.addColorStop(0.5, `rgba(255, 210, 96, ${(0.34 * pulse).toFixed(2)})`);
    g.addColorStop(1, 'rgba(255, 200, 80, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, r * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 250, 212, ${(0.85 * pulse).toFixed(2)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(gx - r, gy); ctx.lineTo(gx + r, gy);
    ctx.moveTo(gx, gy - r); ctx.lineTo(gx, gy + r);
    ctx.stroke();
  } else if (prop === 'distress_wave' || prop === 'jammed_wave') {
    const bw = Math.min(234, Math.round(w * 0.34));
    const bh = 46;
    const jammed = prop === 'jammed_wave';
    // On Panel 2 (`distress_wave`), place cleanly at top-left below caption so `WEE-OOO!!` NEVER covers it!
    const bx = jammed ? w - bw - 16 : 16;
    const by = jammed ? 52 : Math.max(66, Math.round(h * 0.17));
    ctx.fillStyle = 'rgba(10, 14, 20, 0.88)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = jammed ? '#ff6444' : '#ff4c58';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = jammed ? '#ff8b6c' : '#ff9ca4';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(jammed ? 'CH-09 MUTED // COLLAR +18%' : 'CH-09 PEDIATRIC // SOS LIVE', bx + 8, by + 13);
    ctx.strokeStyle = jammed ? 'rgba(255, 118, 86, 0.72)' : '#ff5868';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    const midY = by + 31;
    for (let x = 0; x < bw - 16; x += 3) {
      const u = x / Math.max(1, bw - 16);
      const yOff = jammed
        ? (u < 0.36 ? Math.sin(x * 0.34 - age * 14 * spd) * 7 : ((Math.sin(x * 1.9 + age * 45) * 2.5) * Math.max(0.1, 1 - u)))
        : Math.sin(x * 0.28 - age * 12 * spd) * (7 + Math.sin(x * 0.08 + age * 4) * 3.5);
      if (x === 0) ctx.moveTo(bx + 8 + x, midY + yOff);
      else ctx.lineTo(bx + 8 + x, midY + yOff);
    }
    ctx.stroke();
  } else if (prop === 'pen04_bars') {
    const lift = Math.min(1, age / 1.15);
    const barH = Math.round(h * (0.72 - lift * 0.56));
    if (barH > 12) {
      for (let x = Math.round(w * 0.08); x < w * 0.94; x += Math.max(46, Math.round(w * 0.1))) {
        const rg = ctx.createLinearGradient(x, 0, x + 7, 0);
        rg.addColorStop(0, 'rgba(18, 22, 28, 0.85)');
        rg.addColorStop(0.35, 'rgba(128, 148, 168, 0.82)');
        rg.addColorStop(1, 'rgba(14, 18, 24, 0.88)');
        ctx.fillStyle = rg;
        ctx.fillRect(x, 0, 7, barH);
      }
      ctx.fillStyle = '#181d25';
      ctx.fillRect(0, barH - 7, w, 7);
      ctx.fillStyle = '#ffbe52';
      ctx.fillRect(0, barH - 2, w, 2);
    }
    // Placed cleanly at top-left below the 1-line caption so `CLANK-OPEN!` NEVER covers it!
    const bx = 14;
    const by = Math.max(60, Math.round(h * 0.16));
    ctx.fillStyle = 'rgba(8, 26, 22, 0.92)';
    ctx.fillRect(bx, by, 198, 24);
    ctx.strokeStyle = '#62ffbe';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(bx, by, 198, 24);
    ctx.fillStyle = '#9effd8';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('OVERRIDE: SATO_04 // OPEN', bx + 9, by + 15);
  } else if (prop === 'boarding_denied') {
    const slam = Math.min(1, age * 4.2);
    const sc = 1.26 - 0.26 * slam;
    ctx.translate(w * 0.64, h * 0.36);
    ctx.rotate(-0.14);
    ctx.scale(sc, sc);
    ctx.globalAlpha = 0.88 * slam;
    ctx.fillStyle = 'rgba(34, 6, 8, 0.88)';
    ctx.fillRect(-138, -26, 276, 52);
    ctx.strokeStyle = '#ff4c3b';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-138, -26, 276, 52);
    ctx.strokeStyle = 'rgba(255, 136, 118, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-133, -21, 266, 42);
    ctx.fillStyle = '#ff6854';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BOARDING DENIED // VANCE', 0, -2);
    ctx.fillStyle = '#ffd2b8';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('EXCESS CALORIC LIABILITY — VAULT 01 SEALED', 0, 15);
  } else if (prop === 'sato_tape') {
    // Positioned cleanly below the caption bar so spinning reels & readout are 100% unobstructed!
    const bx = 18;
    const by = Math.max(70, Math.round(h * 0.19));
    ctx.fillStyle = 'rgba(6, 20, 18, 0.92)';
    ctx.fillRect(bx, by, 214, 40);
    ctx.strokeStyle = '#52e8b0';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(bx, by, 214, 40);
    for (const rx of [bx + 18, bx + 42]) {
      const ry = by + 20;
      ctx.strokeStyle = '#8effd2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rx, ry, 8, 0, Math.PI * 2);
      ctx.stroke();
      const ang = age * 2.4 * spd;
      ctx.beginPath();
      ctx.moveTo(rx + Math.cos(ang) * 7, ry + Math.sin(ang) * 7);
      ctx.lineTo(rx - Math.cos(ang) * 7, ry - Math.sin(ang) * 7);
      ctx.stroke();
    }
    ctx.fillStyle = '#8effd2';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText('CONSOLE 04 // LOOP', bx + 58, by + 16);
    ctx.fillStyle = '#ffe878';
    ctx.fillText('NURSERY LATCH: WEDGED', bx + 58, by + 31);
  }
  ctx.restore();
}
