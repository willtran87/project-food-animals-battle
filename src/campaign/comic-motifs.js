// @ts-check
/**
 * Wild Harvest — Graphic-Novel Atmospheric Lighting, Kirby-Crackle FX, Hand-Inked Frame Motifs
 * & Layered HD Pixel-Art Cut-In HUD (`src/campaign/comic-motifs.js`).
 */
import { clamp, lerp } from '../core/util.js';
import { RECON_SHUTTER_TIME } from './comic-layers.js';

/**
 * Paint volumetric light shafts, biome color-grading washes, and horizon depth haze between
 * the background plate and foreground characters so cutouts sit inside real atmospheric depth.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {import('./comic-data.js').ComicDioramaShot} shot
 * @param {number} age
 * @param {boolean} isFocal
 */
export function paintAtmosphericBackdrop(ctx, w, h, shot, age, isFocal) {
  const bg = shot.bgKey || 'atoll_crater';
  const rate = isFocal ? 1.0 : 0.35;
  ctx.save();

  // 1. Biome-graded diagonal volumetric light shafts (sunbeams / bunker floods / dawn rays)
  let rayColor = 'rgba(255, 238, 182, 0.085)';
  let hazeTop = 'rgba(255, 224, 156, 0.0)';
  let hazeBot = 'rgba(255, 222, 168, 0.13)';
  let rayTilt = 0.24;

  if (bg === 'posthuman_dawn') {
    rayColor = 'rgba(255, 236, 148, 0.16)';
    hazeBot = 'rgba(255, 228, 152, 0.2)';
    rayTilt = 0.32;
  } else if (bg === 'cloning_hatchery') {
    rayColor = 'rgba(92, 255, 198, 0.11)';
    hazeBot = 'rgba(46, 232, 174, 0.18)';
    rayTilt = 0.06;
  } else if (bg === 'slaughterhouse_pit' || bg === 'ash_railyard') {
    rayColor = 'rgba(255, 126, 58, 0.11)';
    hazeBot = 'rgba(255, 78, 32, 0.2)';
    rayTilt = -0.18;
  } else if (bg === 'coastal_port' || bg === 'strait_bridge') {
    rayColor = 'rgba(176, 226, 255, 0.09)';
    hazeBot = 'rgba(120, 190, 235, 0.15)';
    rayTilt = -0.22;
  } else if (bg === 'green_ark_gates') {
    rayColor = 'rgba(196, 240, 255, 0.12)';
    hazeBot = 'rgba(175, 225, 255, 0.18)';
    rayTilt = 0.15;
  } else if (bg === 'coldwar_map' || bg === 'atoll_recon') {
    rayColor = '';
    hazeBot = 'rgba(40, 220, 170, 0.08)';
  }

  if (rayColor && shot.motionMode !== 'terminal_still') {
    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(age * 0.7 * rate + i * 1.9) * 18;
      const xTop = w * (0.14 + i * 0.31) + sway;
      const bw = w * (0.11 + (i % 2) * 0.045);
      const g = ctx.createLinearGradient(xTop, 0, xTop + h * rayTilt, h * 0.92);
      g.addColorStop(0, rayColor);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(xTop - bw * 0.45, 0);
      ctx.lineTo(xTop + bw * 0.55, 0);
      ctx.lineTo(xTop + h * rayTilt + bw * 1.25, h);
      ctx.lineTo(xTop + h * rayTilt - bw * 0.65, h);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 2. Lower-third atmospheric depth haze separating distant architecture from foreground Titans
  const hg = ctx.createLinearGradient(0, h * 0.38, 0, h);
  hg.addColorStop(0, hazeTop);
  hg.addColorStop(1, hazeBot);
  ctx.fillStyle = hg;
  ctx.fillRect(0, h * 0.38, w, h * 0.62);

  ctx.restore();
}

/**
 * Paint graphic-novel rim-light aura, inked two-tier ground shadow, and roar/footstep dust behind a character cutout.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} bottomY
 * @param {number} dw
 * @param {number} dh
 * @param {{ pose: string, hasCollar?: boolean, collarZap?: boolean, age: number, isFocal: boolean }} opts
 */
export function paintCharacterBacklight(ctx, cx, bottomY, dw, dh, opts) {
  ctx.save();
  const auraY = bottomY - dh * 0.54;
  const auraR = Math.max(dw, dh) * 0.58;
  const rg = ctx.createRadialGradient(cx, auraY, auraR * 0.12, cx, auraY, auraR);
  if (opts.collarZap) {
    rg.addColorStop(0, 'rgba(255, 108, 64, 0.32)');
    rg.addColorStop(0.55, 'rgba(255, 178, 84, 0.12)');
  } else if (opts.pose === 'roar') {
    rg.addColorStop(0, 'rgba(255, 224, 118, 0.30)');
    rg.addColorStop(0.6, 'rgba(255, 148, 56, 0.11)');
  } else if (opts.hasCollar) {
    rg.addColorStop(0, 'rgba(132, 246, 255, 0.20)');
    rg.addColorStop(0.6, 'rgba(255, 232, 170, 0.08)');
  } else {
    rg.addColorStop(0, 'rgba(255, 236, 168, 0.24)');
    rg.addColorStop(0.6, 'rgba(148, 255, 198, 0.08)');
  }
  rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(cx, auraY, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Two-tier inked comic contact shadow (soft outer penumbra + crisp comic-ink core)
  ctx.fillStyle = 'rgba(8, 10, 15, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - 3, dw * 0.44, Math.max(6, dh * 0.055), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(10, 9, 12, 0.54)';
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - 4, dw * 0.31, Math.max(4, dh * 0.036), 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft irregular painterly dust wisps anchored near soles during stride/brace/roar (zero flat circle balls!)
  if (opts.pose === 'stride' || opts.pose === 'roar' || opts.pose === 'brace') {
    const rate = opts.isFocal ? 1.0 : 0.35;
    for (let i = 0; i < 4; i++) {
      const p = (opts.age * 0.78 * rate + i * 0.25) % 1;
      const side = i % 2 === 0 ? -1 : 1;
      const px = cx + side * (dw * 0.16 + p * dw * 0.22);
      const py = bottomY - 4 - p * 12;
      const rx = (0.7 + p * 0.65) * Math.max(9, dw * 0.075);
      const ry = (0.65 + p * 0.45) * Math.max(4, dh * 0.032);
      const alpha = Math.sin(p * Math.PI) * 0.28;
      if (alpha <= 0.015) continue;
      const dg = ctx.createRadialGradient(px, py, 1, px, py, rx);
      dg.addColorStop(0, `rgba(232, 222, 200, ${alpha.toFixed(2)})`);
      dg.addColorStop(1, 'rgba(232, 222, 200, 0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, side * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Paint a painterly flaring conical breath-beam collision with volumetric additive bloom, cross-tinted rim wash,
 * crackling plasma arcs, and crisp directional sparks (zero clipart flat-capped bars!).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {number} age
 * @param {number} [relZoom=1]
 * @param {number} [dPanX=0]
 * @param {number} [dPanY=0]
 */
export function paintBeamClashArt(ctx, w, h, age, relZoom = 1, dPanX = 0, dPanY = 0) {
  ctx.save();
  ctx.translate(w * 0.5 + dPanX, h * 0.5 + dPanY);
  ctx.scale(relZoom, relZoom);
  ctx.translate(-w * 0.5, -h * 0.5);
  const meetX = Math.round(w * (0.515 + Math.sin(age * 8.5) * 0.02));
  const meetY = Math.round(h * 0.505);
  const pulse = Math.sin(age * 20) * 2.5;

  const drawPlume = (
    /** @type {number} */ x0,
    /** @type {number} */ y0,
    /** @type {string} */ glowRgb,
    /** @type {string} */ coreRgb,
    /** @type {number} */ phase
  ) => {
    const dx = meetX - x0;
    const dy = meetY - y0;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const w0 = 4.5 + pulse * 0.2;
    const w1 = 22 + pulse * 0.9;

    // 1. Soft atmospheric beam illumination halo
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const haloGrad = ctx.createLinearGradient(x0, y0, meetX, meetY);
    haloGrad.addColorStop(0, `rgba(${glowRgb}, 0.14)`);
    haloGrad.addColorStop(0.55, `rgba(${glowRgb}, 0.42)`);
    haloGrad.addColorStop(1, `rgba(${coreRgb}, 0.62)`);
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * w0 * 1.9, y0 + ny * w0 * 1.9);
    ctx.lineTo(meetX + nx * w1 * 1.65, meetY + ny * w1 * 1.65);
    ctx.lineTo(meetX - nx * w1 * 1.65, meetY - ny * w1 * 1.65);
    ctx.lineTo(x0 - nx * w0 * 1.9, y0 - ny * w0 * 1.9);
    ctx.closePath();
    ctx.fill();

    // 2. Tapered plasma cone body
    const coneGrad = ctx.createLinearGradient(x0, y0, meetX, meetY);
    coneGrad.addColorStop(0, `rgba(${coreRgb}, 0.92)`);
    coneGrad.addColorStop(0.65, `rgba(${glowRgb}, 0.88)`);
    coneGrad.addColorStop(1, 'rgba(255, 254, 242, 0.96)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
    ctx.lineTo(meetX + nx * w1 * 0.72, meetY + ny * w1 * 0.72);
    ctx.lineTo(meetX - nx * w1 * 0.72, meetY - ny * w1 * 0.72);
    ctx.lineTo(x0 - nx * w0, y0 - ny * w0);
    ctx.closePath();
    ctx.fill();

    // 3. White-hot internal beam spine
    ctx.fillStyle = 'rgba(255, 254, 246, 0.94)';
    ctx.beginPath();
    ctx.moveTo(x0 + nx * 2.1, y0 + ny * 2.1);
    ctx.lineTo(meetX + nx * 5.2, meetY + ny * 5.2);
    ctx.lineTo(meetX - nx * 5.2, meetY - ny * 5.2);
    ctx.lineTo(x0 - nx * 2.1, y0 - ny * 2.1);
    ctx.closePath();
    ctx.fill();

    // 4. Helical energy filaments coiling toward impact
    ctx.strokeStyle = `rgba(${coreRgb}, 0.78)`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let s = 0; s <= 12; s++) {
      const f = s / 12;
      const amp = (3 + f * 11) * Math.sin(f * Math.PI);
      const off = Math.sin(f * 13 - age * 19 + phase) * amp;
      const bx = lerp(x0, meetX, f) + nx * off;
      const by = lerp(y0, meetY, f) + ny * off;
      if (s === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();

    // 5. Jaw emission muzzle bloom
    const mg = ctx.createRadialGradient(x0, y0, 1, x0, y0, 22);
    mg.addColorStop(0, 'rgba(255, 252, 236, 0.85)');
    mg.addColorStop(0.5, `rgba(${glowRgb}, 0.36)`);
    mg.addColorStop(1, `rgba(${glowRgb}, 0)`);
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(x0, y0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawPlume(w * 0.355, h * 0.555, '246, 134, 34', '255, 228, 118', 0);
  drawPlume(w * 0.675, h * 0.45, '38, 214, 140', '142, 255, 210', 2.4);

  // Volumetric plasma collision shock-sphere + radiating crisp spark needles
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bloom = ctx.createRadialGradient(meetX, meetY, 3, meetX, meetY, 74 + pulse * 2);
  bloom.addColorStop(0, 'rgba(255, 255, 248, 0.96)');
  bloom.addColorStop(0.28, 'rgba(255, 234, 146, 0.68)');
  bloom.addColorStop(0.62, 'rgba(116, 255, 206, 0.24)');
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(meetX, meetY, 74 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 14; i++) {
    const p = (age * 1.9 + i * 0.071) % 1;
    const a = (i / 14) * Math.PI * 2 + 0.18 + Math.sin(i * 3.1) * 0.14;
    const r0 = 10 + p * 46;
    const r1 = r0 + (1 - p) * 20;
    ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 232, 128, ${(1 - p).toFixed(2)})` : `rgba(136, 255, 214, ${(1 - p).toFixed(2)})`;
    ctx.lineWidth = (1 - p * 0.5) * 2.2;
    ctx.beginPath();
    ctx.moveTo(meetX + Math.cos(a) * r0, meetY + Math.sin(a) * r0 * 0.85);
    ctx.lineTo(meetX + Math.cos(a) * r1, meetY + Math.sin(a) * r1 * 0.85);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

/**
 * Draw animated comic-book tactical overlays, hand-inked double border matting, and pen-nib corner feathering.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {import('./comic-data.js').ComicDioramaShot} shot
 * @param {number} panelAge
 * @param {boolean} isFocal
 */
export function paintPanelMotif(ctx, w, h, shot, panelAge, isFocal) {
  const motif = shot.motif;
  ctx.save();

  if (motif === 'collar_pulse') {
    // Sleek diegetic perimeter telemetry corner brackets evolving across Locked (cyan) -> Zap (red-orange) -> Shattered (gold)
    const pulseA = 0.28 + 0.24 * (0.5 + 0.5 * Math.sin(panelAge * (isFocal ? 4.4 : 1.5)));
    const isShatter = Boolean(shot.collarShatterFx);
    const isZap = Boolean(shot.collarZap);
    ctx.strokeStyle = isShatter
      ? `rgba(255, 224, 102, ${Math.min(0.85, pulseA + 0.28).toFixed(2)})`
      : isZap
        ? `rgba(255, 102, 62, ${Math.min(0.9, pulseA + 0.3).toFixed(2)})`
        : `rgba(104, 242, 255, ${pulseA.toFixed(2)})`;
    ctx.lineWidth = isZap ? 2.6 : 2.0;
    const expand = isShatter ? clamp(panelAge * 2, 0, 1) * 6 : 0;
    const jx = isZap ? Math.sin(panelAge * 42) * 1.4 : 0;
    const m = Math.max(8, 16 - expand);
    const len = 18;
    if (isShatter) ctx.setLineDash([7, 4]);
    ctx.beginPath();
    for (const [sx, sy, dx, dy] of [
      [m + jx, m, 1, 1],
      [w - m + jx, m, -1, 1],
      [m + jx, h - m, 1, -1],
      [w - m + jx, h - m, -1, -1],
    ]) {
      ctx.moveTo(sx + dx * len, sy);
      ctx.lineTo(sx, sy);
      ctx.lineTo(sx, sy + dy * len);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (motif === 'target_grid') {
    // Subtle optical rangefinder margin ticks (zero circular reticle blocking character silhouettes!)
    const lockP = clamp(panelAge * 1.6, 0, 1);
    const padX = lerp(w * 0.08, w * 0.045, lockP);
    const padY = lerp(h * 0.12, h * 0.07, lockP);
    const brk = 16;
    ctx.strokeStyle = 'rgba(255, 224, 112, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (const [sx, sy, dx, dy] of [
      [padX, padY, 1, 1],
      [w - padX, padY, -1, 1],
      [padX, h - padY, 1, -1],
      [w - padX, h - padY, -1, -1],
    ]) {
      ctx.moveTo(sx + dx * brk, sy);
      ctx.lineTo(sx, sy);
      ctx.lineTo(sx, sy + dy * brk);
    }
    ctx.stroke();
  } else if (motif === 'speed_lines') {
    const focX = shot.rivalLayout && !shot.heroLayout ? shot.rivalLayout.x : shot.heroLayout ? shot.heroLayout.x : 0.5;
    const cx = w * clamp(focX, 0.28, 0.76);
    const cy = h * 0.48;
    const sp = shot.rivalLayout?.sprite;
    const accent =
      sp === 'yeti'
        ? 'rgba(130, 242, 255, 0.54)'
        : sp === 'mantis'
          ? 'rgba(110, 255, 168, 0.52)'
          : sp === 'hydra'
            ? 'rgba(202, 148, 255, 0.54)'
            : 'rgba(255, 224, 112, 0.56)';
    const spin = panelAge * (isFocal ? 2.1 : 0.55);
    const clearR = Math.min(w, h) * 0.55;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + 0.11;
      const pulse = Math.sin(spin * 2.8 + i * 1.7) * 12;
      const r0 = clearR + (i % 4) * 16 + pulse;
      const r1 = Math.max(w, h);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Perimeter-framing manga speed wedges (never slice across characters in the central 55%!)
      const halfAng = i % 3 === 0 ? 0.011 : 0.006;
      ctx.fillStyle = isFocal ? (i % 4 === 0 ? accent : 'rgba(255, 248, 226, 0.34)') : 'rgba(255, 246, 214, 0.16)';
      ctx.beginPath();
      ctx.moveTo(cx + ca * r0, cy + sa * r0);
      ctx.lineTo(cx + Math.cos(a - halfAng) * r1, cy + Math.sin(a - halfAng) * r1);
      ctx.lineTo(cx + Math.cos(a + halfAng) * r1, cy + Math.sin(a + halfAng) * r1);
      ctx.closePath();
      ctx.fill();
    }
  } else if (motif === 'spy_satellite') {
    ctx.fillStyle = 'rgba(120, 255, 200, 0.07)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);

    const lockT = clamp((panelAge - 0.12) / 0.45, 0, 1);
    const padX = lerp(w * 0.16, w * 0.31, lockT);
    const padY = lerp(h * 0.12, h * 0.2, lockT);
    const bw = w - padX * 2;
    const bh = h - padY * 2;
    ctx.strokeStyle = lockT >= 0.98 && Math.floor(panelAge * 5) % 2 === 0 ? '#ffe066' : '#ff5e3a';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(padX, padY, bw, bh);

    const status = panelAge >= RECON_SHUTTER_TIME ? 'RECON STILL // THERMAL LOCKED' : 'ORBITAL TRACKING...';
    ctx.font = 'bold 12px monospace';
    const sw = Math.ceil(ctx.measureText(status).width) + 18;
    const sy = Math.max(70, Math.round(h * 0.19));
    ctx.fillStyle = 'rgba(6, 16, 14, 0.92)';
    ctx.fillRect(14, sy, sw, 22);
    ctx.strokeStyle = 'rgba(92, 240, 184, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(14, sy, sw, 22);
    ctx.fillStyle = '#96ffd8';
    ctx.fillText(status, 23, sy + 15);

    const flashDelta = Math.abs(panelAge - RECON_SHUTTER_TIME);
    if (flashDelta < 0.12) {
      const fAlpha = (1 - flashDelta / 0.12) * 0.72;
      ctx.fillStyle = `rgba(235, 255, 245, ${fAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
  } else if (motif === 'war_map') {
    const stage = shot.warStage || 1;
    const isWide = w / Math.max(1, h) > 2.35;
    const hubs = [
      { x: w * 0.16, y: h * (isWide ? 0.37 : 0.34), label: stage >= 4 ? 'ATLANTIC // RECALLING' : 'ATLANTIC // BANQUET-01', below: false, fallen: false },
      { x: w * (stage === 3 ? 0.40 : isWide ? 0.54 : 0.38), y: h * (isWide ? 0.31 : 0.28), label: stage >= 4 ? 'BOREAL // DARK' : stage >= 2 ? 'BOREAL // PORT STRUCK' : 'BOREAL // PROJECT GLACIER', below: false, fallen: stage >= 4 },
      { x: w * (isWide ? 0.40 : 0.34), y: h * (isWide ? 0.47 : stage >= 4 ? 0.43 : 0.48), label: stage >= 4 ? 'EDEN // SPORE FALLOUT' : stage >= 3 ? 'EDEN // LAUNCHING REAPER' : 'EDEN // PROJECT REAPER', below: stage < 4, fallen: stage >= 4 },
      { x: w * 0.80, y: h * (isWide ? 0.40 : stage >= 4 ? 0.46 : 0.52), label: stage >= 4 ? 'JADE -> ARK // HYDRA-00' : 'JADE // HYDRA-00', below: true, fallen: stage >= 4 },
    ];
    if (stage === 2) {
      // Boreal cryonic retaliation trajectory & underground Hatchery 09 pin below caption bar
      const cryoProg = clamp((panelAge - 0.14) / 0.42, 0, 1);
      if (cryoProg > 0) {
        ctx.strokeStyle = 'rgba(116, 224, 255, 0.88)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(hubs[1].x, hubs[1].y);
        ctx.lineTo(lerp(hubs[1].x, hubs[0].x, cryoProg), lerp(hubs[1].y, hubs[0].y + 18, cryoProg));
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const hx = w * 0.28;
      const hy = h * 0.56;
      const hPulse = 5 + ((panelAge * 20) % 14);
      ctx.strokeStyle = 'rgba(92, 255, 178, 0.86)';
      ctx.beginPath();
      ctx.arc(hx, hy, hPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#68ffc0';
      ctx.beginPath();
      ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 11px monospace';
      const hl = 'HATCHERY 09 // SUBTERRANEAN';
      const hw = Math.ceil(ctx.measureText(hl).width) + 12;
      const hlx = clamp(Math.round(hx - hw * 0.5), 12, w - hw - 12);
      const hly = Math.round(hy + 9);
      ctx.fillStyle = 'rgba(6, 18, 13, 0.94)';
      ctx.fillRect(hlx, hly, hw, 18);
      ctx.strokeStyle = '#52e8a4';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(hlx, hly, hw, 18);
      ctx.fillStyle = '#c4ffe2';
      ctx.fillText(hl, hlx + 6, hly + 13);
    }
    if (stage >= 3) {
      // Spreading emerald-crimson stratospheric spore clouds over collapsing continents!
      ctx.fillStyle = stage >= 4 ? 'rgba(180, 48, 36, 0.24)' : 'rgba(64, 212, 128, 0.22)';
      for (const [cx, cy, rx, ry] of [[0.46, 0.49, 0.24, 0.18], [0.68, 0.44, 0.18, 0.14]]) {
        ctx.beginPath();
        ctx.ellipse(w * cx, h * cy, w * rx, h * ry, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Project Green Ark Vault northern pin placed safely BELOW the top caption bar!
      const arkX = w * (stage >= 4 ? 0.72 : 0.58);
      const arkY = h * (stage >= 4 ? 0.27 : 0.41);
      if (stage >= 4) {
        const j = hubs[3];
        ctx.strokeStyle = 'rgba(136, 255, 206, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(j.x, j.y);
        ctx.quadraticCurveTo(w * 0.84, h * 0.34, arkX, arkY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const arkR = 6 + ((panelAge * 18) % 14);
      ctx.strokeStyle = 'rgba(104, 255, 192, 0.88)';
      ctx.beginPath();
      ctx.arc(arkX, arkY, arkR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#68ffc0';
      ctx.beginPath();
      ctx.arc(arkX, arkY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 11px monospace';
      const al = stage >= 4 ? 'GREEN ARK // HYDRA LOCKED' : 'GREEN ARK // T.A.B.S.';
      const aw = Math.ceil(ctx.measureText(al).width) + 12;
      const alx = clamp(Math.round(arkX - aw * 0.5), 12, w - aw - 12);
      const aly = Math.round(arkY + 9);
      ctx.fillStyle = 'rgba(6, 18, 13, 0.94)';
      ctx.fillRect(alx, aly, aw, 18);
      ctx.strokeStyle = '#52e8a4';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(alx, aly, aw, 18);
      ctx.fillStyle = '#c4ffe2';
      ctx.fillText(al, alx + 6, aly + 13);
    }
    ctx.strokeStyle = stage >= 4 ? 'rgba(255, 72, 54, 0.92)' : 'rgba(255, 106, 72, 0.86)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    for (let i = 1; i < hubs.length; i++) {
      const segProg = clamp((panelAge - (i - 1) * 0.18) / 0.3, 0, 1);
      if (segProg <= 0) continue;
      ctx.moveTo(hubs[0].x, hubs[0].y);
      ctx.lineTo(lerp(hubs[0].x, hubs[i].x, segProg), lerp(hubs[0].y, hubs[i].y, segProg));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = 'bold 13px monospace';
    for (let i = 0; i < hubs.length; i++) {
      const activeAt = i === 0 ? 0 : (i - 1) * 0.18 + 0.16;
      if (panelAge < activeAt) continue;
      const hb = hubs[i];
      const pulse = 7 + (((panelAge - activeAt) * 24) % 20);
      ctx.strokeStyle = hb.fallen ? 'rgba(140, 148, 162, 0.65)' : 'rgba(255, 110, 74, 0.88)';
      ctx.beginPath();
      ctx.arc(hb.x, hb.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = hb.fallen ? '#6b7280' : i === 0 ? '#ffd24c' : '#ff5538';
      ctx.beginPath();
      ctx.arc(hb.x, hb.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      const tw = Math.ceil(ctx.measureText(hb.label).width) + 16;
      const lx = clamp(Math.round(hb.x - tw * 0.48), 12, w - tw - 12);
      const ly = Math.round(hb.below ? hb.y + 10 : hb.y - 28);
      ctx.fillStyle = 'rgba(9, 12, 19, 0.94)';
      ctx.fillRect(lx, ly, tw, 20);
      ctx.strokeStyle = hb.fallen ? '#6b7280' : i === 0 ? '#ffd24c' : '#ff7254';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(lx, ly, tw, 20);
      ctx.fillStyle = hb.fallen ? '#9aa3b2' : '#fff7e2';
      ctx.fillText(hb.label, lx + 8, ly + 14);
    }
  }

  // Hand-Inked Graphic-Novel Double Mat Frame & Corner Pen-Nib Feathering
  if (!shot.borderless) {
    ctx.strokeStyle = 'rgba(14, 11, 8, 0.92)';
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, w - 5, h - 5);

    ctx.strokeStyle = isFocal ? 'rgba(255, 244, 206, 0.62)' : 'rgba(244, 232, 202, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(6.5, 6.5, w - 13, h - 13);

    // Classic comic-inker corner pen hatch ticks (bottom-left & top-right margins)
    ctx.strokeStyle = 'rgba(14, 11, 9, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const d = 12 + k * 5;
      ctx.moveTo(8, h - 8 - d);
      ctx.lineTo(8 + d * 0.65, h - 8);
      ctx.moveTo(w - 8 - d, 8);
      ctx.lineTo(w - 8, 8 + d * 0.65);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Non-blocking tilted Comic-Book Cut-In Strip powered by layered HD pixel-art (`ComicCutInHud`).
 */
export class ComicCutInHud {
  /**
   * @param {HTMLElement} parent
   * @param {import('./comic-layers.js').ComicLayerCompositor} layers
   * @param {import('../core/audio.js').KaijuAudio} [audio]
   */
  constructor(parent, layers, audio) {
    this.parent = parent;
    this.layers = layers;
    this.audio = audio || null;
    this.ttl = 0;
    this._maxTtl = 5.0;
    this.animT = 0;
    this.courseNum = 1;
    this.plate = '';
    /** @type {{ bgKey: string, plate?: string, speaker: string, tethered: boolean, coughing: boolean, courseNum: number }} */
    this._meta = { bgKey: '', speaker: '', tethered: false, coughing: false, courseNum: 1 };
    this._curPriority = false;
    /** @type {import('./comic-data.js').ComicCutInSpec[]} */
    this._queue = [];
    /** @type {'player' | 'player_free' | 'rival' | 'yeti' | 'mantis' | 'hydra' | 'bunker' | 'minion' | 'mint_sprouts' | 'tabs' | 'pip'} */
    this._focus = 'bunker';
    /** @type {'speak' | 'clap' | 'zap' | 'gate_open' | 'pod_drop'} */
    this._gesture = 'speak';

    this.el = document.createElement('div');
    this.el.className = 'comic-cutin';
    this.el.id = 'comic-cutin';
    this.el.innerHTML = `
      <div class="comic-cutin-art">
        <canvas class="comic-cutin-canvas" width="168" height="124"></canvas>
        <span class="comic-cutin-sfx" id="comic-cutin-sfx"></span>
      </div>
      <div class="comic-cutin-body">
        <span class="comic-cutin-kicker" id="comic-cutin-kicker"></span>
        <div class="comic-cutin-text" id="comic-cutin-text"></div>
        <div class="comic-cutin-sub" id="comic-cutin-sub"></div>
      </div>
      <div class="comic-cutin-timer" id="comic-cutin-timer"></div>
    `;
    this.parent.appendChild(this.el);

    this.canvas = /** @type {HTMLCanvasElement} */ (this.el.querySelector('.comic-cutin-canvas'));
    this.elSfx = /** @type {HTMLElement} */ (this.el.querySelector('#comic-cutin-sfx'));
    this.elKicker = /** @type {HTMLElement} */ (this.el.querySelector('#comic-cutin-kicker'));
    this.elText = /** @type {HTMLElement} */ (this.el.querySelector('#comic-cutin-text'));
    this.elSub = /** @type {HTMLElement} */ (this.el.querySelector('#comic-cutin-sub'));
    this.elTimer = /** @type {HTMLElement | null} */ (this.el.querySelector('#comic-cutin-timer'));
  }

  /** @param {import('./comic-data.js').ComicCutInSpec} spec */
  trigger(spec) {
    if (spec.priority && this.ttl > 0 && !this._curPriority) {
      this._showNow(spec);
      return;
    }
    const protectPrio = this._curPriority && !spec.priority;
    // Queue overlapping cut-ins (max 2 buffered) and protect active priority beats from premature preemption.
    if (this.ttl > 0.65 && (this.animT < 2.2 || protectPrio)) {
      if (this._queue.length < 2 && !this._queue.some((q) => q.id === spec.id)) {
        this._queue.push(spec);
      }
      if (!protectPrio) this.ttl = Math.min(this.ttl, Math.max(0.55, 2.8 - this.animT));
      return;
    }
    this._showNow(spec);
  }

  /** @param {number} courseNum @param {string} [plate] a side story's own background */
  setCourse(courseNum, plate = '') {
    this.courseNum = courseNum || 1;
    this.plate = plate;
  }

  /** @param {import('./comic-data.js').ComicCutInSpec} spec */
  _showNow(spec) {
    this.ttl = spec.duration || 5.0;
    this._maxTtl = this.ttl;
    this.animT = 0;
    this._curPriority = Boolean(spec.priority);
    this._focus = spec.focusTarget || 'bunker';
    this._gesture = spec.gesture || 'speak';
    const k = spec.kicker || '';
    const txt = spec.text || '';
    const spk =
      spec.speakerTag ||
      (/sato/i.test(k) || spec.id === 'hesitation_seed'
        ? 'sato'
        : /vance/i.test(k)
          ? 'vance'
          : /t\.a\.b\.s/i.test(k) || this._focus === 'tabs'
            ? 'tabs'
            : this._focus === 'player_free' || this._focus === 'pip'
              ? 'free'
              : '');
    const cNum = this.courseNum || 1;
    const BG_BY_COURSE = /** @type {Record<number, string>} */ ({
      1: this._focus === 'bunker' ? 'atoll_crater' : 'atoll_mocktown',
      2: 'coastal_port',
      3: 'cloning_hatchery',
      4: 'strait_bridge',
      5: 'slaughterhouse_pit',
      6: 'ash_railyard',
      7: 'green_ark_gates',
    });
    this._meta = {
      bgKey: BG_BY_COURSE[cNum] || 'atoll_mocktown',
      plate: this.plate,
      speaker: spk,
      tethered:
        spec.tethered !== undefined
          ? spec.tethered
          : this._focus === 'rival' ||
            this._focus === 'hydra' ||
            (this._focus === 'mantis' && cNum >= 4) ||
            spec.id === 'umbilical_severed',
      coughing: /cough/i.test(txt),
      courseNum: cNum,
    };
    this.el.classList.toggle('style-alert', spec.style === 'alert');
    this.el.classList.toggle('speaker-sato', spk === 'sato');
    this.el.classList.toggle('speaker-vance', spk === 'vance');
    this.el.classList.toggle('speaker-tabs', spk === 'tabs');
    this.el.classList.toggle('speaker-free', spk === 'free');
    this.elKicker.textContent = spec.kicker;
    this.elText.textContent = `“${spec.text}”`;
    this.elSub.textContent = spec.sub || '';
    this.elSfx.textContent = spec.sfx || '';
    if (this.elTimer) this.elTimer.style.transform = 'scaleX(1)';
    this._paintArt();
    this.el.classList.add('visible');
    const aud = /** @type {any} */ (this.audio);
    if (this._gesture === 'zap') aud?.playTeslaArc?.(0.42);
    if (spec.id === 'c4_beam_clash') {
      aud?.playBeamIgnition?.('sandwich_tortoise');
    } else if (spec.id === 'radio_jam') {
      aud?.playRadioSquelch?.(true);
    } else if (spec.id === 'pattern_doubt') {
      aud?.playRadioSquelch?.(true);
    } else if ((this._focus === 'tabs' || spk === 'tabs') && aud?.playTabsVoice) {
      aud.playTabsVoice(spec.style === 'alert');
    } else if (spk === 'sato' && aud?.playSatoComms) {
      aud.playSatoComms(this._meta.coughing);
    } else if (spk === 'vance' && aud?.playVanceChime) {
      aud.playVanceChime(cNum >= 4);
    } else if (spk === 'free') {
      if (this._focus === 'pip') {
        if (cNum === 5) aud?.playHerdRallyHorn?.();
        else aud?.playPipVocal?.('cheer');
      } else {
        const rId =
          this._focus === 'yeti' || this._focus === 'rival'
            ? 'yogurt_yeti'
            : this._focus === 'mantis'
              ? 'melon_mint_mantis'
              : this._focus === 'hydra'
                ? 'boba_basilisk'
                : 'sandwich_tortoise';
        aud?.playRoar?.(rId, 0.72);
      }
    } else if (this._focus === 'pip' && aud?.playPipVocal) {
      aud.playPipVocal('yip');
    } else {
      this.audio?.playRadioSquelch?.(spec.style === 'alert');
    }
  }

  clear() {
    this.ttl = 0;
    this._queue.length = 0;
    this.el.classList.remove('visible');
  }

  _paintArt() {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    this.layers.paintLayeredCutIn(ctx, this.canvas.width, this.canvas.height, this._focus, this._gesture, this.animT, this._meta);
  }

  /** @param {number} dt */
  update(dt) {
    if (this.ttl <= 0) {
      if (this._queue.length > 0) this._showNow(/** @type {any} */ (this._queue.shift()));
      return;
    }
    this.ttl -= dt;
    this.animT += dt;
    if (this.elTimer) {
      this.elTimer.style.transform = `scaleX(${clamp(this.ttl / Math.max(0.1, this._maxTtl), 0, 1).toFixed(3)})`;
    }
    if (this.ttl <= 0) {
      if (this._queue.length > 0) {
        this._showNow(/** @type {any} */ (this._queue.shift()));
        return;
      }
      this.el.classList.remove('visible');
      return;
    }
    this._paintArt();
  }
}
