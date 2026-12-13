// @ts-check
/**
 * Wild Harvest — Live In-Combat Comic Cut-In Portrait Renderer (`src/campaign/comic-cutin-art.js`).
 * Extracted from `comic-layers.js` to keep all comic modules compact while matching full-page print quality.
 */

/**
 * Draw an image scaled to cover `(0, 0, w, h)` with camera zoom & pan offset `(panX, panY)`.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLImageElement | undefined} img
 * @param {number} w
 * @param {number} h
 * @param {number} zoom
 * @param {number} panX
 * @param {number} panY
 */
export function drawCoverLayer(ctx, img, w, h, zoom = 1.0, panX = 0, panY = 0) {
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
 * Paint live 60 FPS optical-flow animated HD pixel-art cut-in scenes (`168x124`) during combat!
 * @param {import('./comic-layers.js').ComicLayerCompositor} comp
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w
 * @param {number} h
 * @param {'player' | 'player_free' | 'rival' | 'mantis' | 'hydra' | 'bunker' | 'minion' | 'mint_sprouts' | 'tabs' | 'pip'} focus
 * @param {'speak' | 'clap' | 'zap' | 'gate_open' | 'pod_drop'} gesture
 * @param {number} t
 * @param {{ bgKey?: string, speaker?: string, tethered?: boolean, coughing?: boolean }} [meta]
 */
export function renderLayeredCutIn(comp, ctx, w, h, focus, gesture, t, meta = {}) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'low';
  ctx.fillStyle = '#141822';
  ctx.fillRect(0, 0, w, h);

  const drawCutInEnv = (/** @type {string} */ bk) => {
    if (bk === 'coastal_port' || bk === 'strait_bridge') {
      ctx.strokeStyle = 'rgba(176, 224, 255, 0.45)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 12; i++) {
        const p = (t * 2.6 + i * 0.083) % 1;
        const rx = ((i * 23) % w) - p * 18;
        const ry = p * h;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 11);
        ctx.stroke();
      }
    } else if (bk === 'slaughterhouse_pit' || bk === 'ash_railyard') {
      for (let i = 0; i < 9; i++) {
        const p = (t * 0.7 + i * 0.11) % 1;
        const ex = (i * 27 + Math.sin(t * 2 + i) * 7) % w;
        const ey = bk === 'ash_railyard' ? p * h : h * (1 - p);
        ctx.fillStyle = i % 2 === 0 ? '#ff9644' : '#ffe278';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (bk === 'green_ark_gates') {
      ctx.fillStyle = 'rgba(232, 247, 255, 0.85)';
      for (let i = 0; i < 11; i++) {
        const p = (t * 0.8 + i * 0.09) % 1;
        ctx.beginPath();
        ctx.arc((i * 31 + t * 18) % w, p * h, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (bk === 'cloning_hatchery') {
      ctx.strokeStyle = 'rgba(104, 255, 184, 0.65)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 8; i++) {
        const p = (t * 0.6 + i * 0.125) % 1;
        ctx.beginPath();
        ctx.arc((i * 29) % w, h * (1 - p), 2.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  };

  if (focus === 'tabs') {
    ctx.fillStyle = '#06120d';
    ctx.fillRect(0, 0, w, h);
    comp.ensureKey('tabs_mainframe');
    if (comp.imgs.tabs_mainframe?.complete && comp.imgs.tabs_mainframe.naturalWidth > 4) {
      ctx.save();
      ctx.globalAlpha = 0.54;
      drawCoverLayer(ctx, comp.imgs.tabs_mainframe, w, h, 1.12, Math.sin(t * 0.8) * 4, 0);
      ctx.restore();
    }
    ctx.strokeStyle = '#48e89a';
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#8effc8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('T.A.B.S.', 14, 26);
    if (Math.floor(t * 3) % 2 === 0) ctx.fillRect(92, 14, 8, 13);
    for (let i = 0; i < 16; i++) {
      const bh = Math.round(5 + Math.abs(Math.sin(t * 9 + i * 0.6)) * (h * 0.36));
      ctx.fillStyle = i % 3 === 0 ? '#ffe270' : '#58f0a4';
      ctx.fillRect(14 + i * 9, h - 14 - bh, 6, bh);
    }
    return;
  }

  if (focus === 'bunker') {
    const bgK = meta.bgKey || 'atoll_crater';
    const isSato = meta.speaker === 'sato';
    comp.ensureKey(bgK);
    comp.ensureKey('bunker_generals');
    drawCoverLayer(ctx, comp.imgs[bgK], w, h, 1.15, Math.sin(t * 0.9) * 5, -6);
    drawCutInEnv(bgK);
    const bImg = comp.imgs.bunker_generals;
    if (bImg?.complete && bImg.naturalWidth > 4) {
      const coughWin = meta.coughing && t % 1.8 < 0.34;
      const cxOff = coughWin ? Math.round(Math.sin(t * 42) * 2.5) : 0;
      const bob = Math.round(Math.sin(t * (gesture === 'clap' ? 7.5 : 3.2)) * 1.5) + (coughWin ? 3 : 0);
      const u0 = isSato ? 0.04 : 0.34;
      const uw = isSato ? 0.4 : 0.38;
      ctx.drawImage(
        bImg,
        Math.round(bImg.naturalWidth * u0),
        Math.round(bImg.naturalHeight * 0.44),
        Math.round(bImg.naturalWidth * uw),
        Math.round(bImg.naturalHeight * 0.54),
        cxOff,
        Math.max(0, bob),
        w,
        h
      );
    }
    if (isSato) {
      ctx.fillStyle = meta.coughing ? 'rgba(92, 210, 128, 0.16)' : 'rgba(42, 186, 152, 0.14)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = meta.coughing ? '#ff9658' : '#72ffd0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 8; x < 72; x += 4) {
        const spike = Math.abs(((x + Math.floor(t * 36)) % 24) - 12) < 3 ? (meta.coughing ? -11 : -7) : 0;
        const ey = h - 12 + spike;
        if (x === 8) ctx.moveTo(x, ey);
        else ctx.lineTo(x, ey);
      }
      ctx.stroke();
      if (meta.coughing) {
        ctx.fillStyle = 'rgba(130, 255, 174, 0.62)';
        for (let i = 0; i < 6; i++) {
          const sx = (w * 0.38 + i * 19 + Math.sin(t * 4.5 + i) * 9) % w;
          const sy = (h * 0.8 - ((t * 22 + i * 15) % (h * 0.72))) | 0;
          ctx.fillRect(sx | 0, sy, 2, 2);
        }
      }
    } else {
      ctx.fillStyle = Math.floor(t * 5) % 2 === 0 ? '#ff5c38' : '#5e1d14';
      ctx.fillRect(w - 13, 7, 6, 6);
      ctx.fillStyle = '#ffd266';
      for (let i = 0; i < 9; i++) {
        const bh = Math.round(3 + Math.abs(Math.sin(t * 11 + i * 0.85)) * 13);
        ctx.fillRect(8 + i * 5, h - 6 - bh, 3, bh);
      }
    }
    return;
  }

  if (focus === 'player' || focus === 'player_free') {
    const free = focus === 'player_free';
    const bgK = meta.bgKey || (free ? 'slaughterhouse_pit' : 'atoll_mocktown');
    comp.ensureKey(bgK);
    comp.ensureTitanAssets(free ? 'banquet_free' : 'banquet_collared');
    drawCoverLayer(ctx, comp.imgs[bgK], w, h, 1.18, Math.sin(t * 0.7) * 4, 6);
    drawCutInEnv(bgK);
    comp.actors.drawCutInTitanPortrait(ctx, w, h, free ? 'tortoise_free' : 'tortoise_collared', gesture, bgK, t, comp.imgs);
    const barCol = free ? '#ffd95e' : Math.sin(t * 9) >= 0 ? '#6af4ff' : '#ff6844';
    ctx.fillStyle = 'rgba(10, 14, 20, 0.84)';
    ctx.fillRect(6, 6, 42, 8);
    ctx.fillStyle = barCol;
    ctx.fillRect(8, 8, Math.round(18 + Math.abs(Math.sin(t * 7)) * 20), 4);
    return;
  }

  if (focus === 'pip') {
    const bgK = meta.bgKey || 'atoll_mocktown';
    comp.ensureKey(bgK);
    comp.ensureJuvenileAssets('butterback_cub');
    drawCoverLayer(ctx, comp.imgs[bgK], w, h, 1.18, Math.sin(t * 0.8) * 3, 6);
    drawCutInEnv(bgK);
    comp.actors.drawJuvenileActor(ctx, comp.imgs, {
      spriteKey: 'butterback_cub',
      bgKey: bgK,
      cx: w * 0.5,
      bottomY: h * 0.96,
      height: h * 0.84,
      age: t,
      isFocal: true,
      isStriding: true,
    });
    return;
  }

  if (focus === 'mint_sprouts') {
    comp.ensureKey('cloning_hatchery');
    comp.ensureJuvenileAssets('mint_sprouts');
    drawCoverLayer(ctx, comp.imgs.cloning_hatchery, w, h, 1.16, Math.sin(t * 0.8) * 3, 4);
    drawCutInEnv('cloning_hatchery');
    comp.actors.drawJuvenileActor(ctx, comp.imgs, {
      spriteKey: 'mint_sprouts',
      bgKey: 'cloning_hatchery',
      cx: w * 0.5,
      bottomY: h * 0.95,
      height: h * 0.82,
      age: t,
      isFocal: true,
    });
    return;
  }

  if (focus === 'minion') {
    const bgK = meta.bgKey || 'atoll_mocktown';
    comp.ensureKey(bgK);
    comp.ensureJuvenileAssets('prototype_brood');
    drawCoverLayer(ctx, comp.imgs[bgK], w, h, 1.15, Math.sin(t * 0.8) * 3, 8);
    drawCutInEnv(bgK);
    comp.actors.drawJuvenileActor(ctx, comp.imgs, {
      spriteKey: 'prototype_brood',
      bgKey: bgK,
      cx: w * 0.5,
      bottomY: h * 0.95,
      height: h * 0.76,
      age: t,
      isFocal: true,
    });
    if (bgK === 'cloning_hatchery') {
      ctx.fillStyle = 'rgba(144, 255, 224, 0.72)';
      for (let i = 0; i < 8; i++) {
        const sx = (i * 23 + Math.sin(t * 6 + i) * 10) % w;
        const sy = (t * 48 + i * 19) % h;
        ctx.fillRect(sx | 0, sy | 0, 4, 3);
      }
    } else {
      const barH = Math.max(8, Math.round(82 - t * 56));
      for (let x = 12; x < w; x += 22) {
        ctx.fillStyle = '#14171f';
        ctx.fillRect(x, 0, 5, barH);
        ctx.fillStyle = '#505c72';
        ctx.fillRect(x + 1, 0, 1.5, barH);
      }
      ctx.fillStyle = '#14171f';
      ctx.fillRect(0, barH - 5, w, 5);
    }
    return;
  }

  const baseSp = focus === 'mantis' ? 'mantis' : focus === 'hydra' ? 'hydra' : 'yeti';
  /** @type {'yeti'|'mantis'|'hydra'|'yeti_tethered'|'mantis_tethered'|'hydra_tethered'} */
  const spKey = meta.tethered
    ? baseSp === 'mantis'
      ? 'mantis_tethered'
      : baseSp === 'hydra'
        ? 'hydra_tethered'
        : 'yeti_tethered'
    : baseSp;
  const bgKey = meta.bgKey || (focus === 'mantis' ? 'strait_bridge' : focus === 'hydra' ? 'green_ark_gates' : 'cryo_hangar');
  comp.ensureKey(bgKey);
  comp.ensureTitanAssets(baseSp, Boolean(meta.tethered));
  drawCoverLayer(ctx, comp.imgs[bgKey], w, h, 1.16, Math.sin(t * 0.85) * 4, 0);
  drawCutInEnv(bgKey);
  comp.actors.drawCutInTitanPortrait(ctx, w, h, spKey, gesture, bgKey, t, comp.imgs);
}
