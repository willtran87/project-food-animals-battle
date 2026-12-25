// @ts-check
/**
 * Wild Harvest — Multi-Plane Ground-Locked 2.5D Pixel-Art Comic Compositor (`src/campaign/comic-layers.js`).
 * Composites Nano Banana HD pixel-art background plates (`public/comics/bg-*.jpg`), drifting cloud planes,
 * 60 FPS WebGL optical-flow animated Mega-Titans AND Juvenile broods welded 1:1 to the camera ground plane
 * (0.0 px foot-sliding!), live species culinary FX, and intentional stillness modes (`freeze_recon`, `terminal_still`, `tabs_cursor`).
 */
import { clamp, lerp } from '../core/util.js';
import { ComicActorRig } from './comic-actors.js';
import { drawCoverLayer, renderLayeredCutIn } from './comic-cutin-art.js';
import {
  paintEnvFx,
  paintForegroundBokehAndBloom,
  paintMidgroundStoryFx,
  paintStoryPropOverlay,
} from './comic-fx.js';
import { paintAtmosphericBackdrop, paintBeamClashArt } from './comic-motifs.js';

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
  cryo_hangar: './comics/bg-cryo-hangar.jpg',
  spore_breadbasket: './comics/bg-spore-breadbasket.jpg',
  tabs_mainframe: './comics/bg-tabs-mainframe.jpg',
  fg_seawall: './comics/fg-seawall-breakers.webp',
  fg_hatchery: './comics/fg-hatchery-vats.webp',
  fg_bridge: './comics/fg-bridge-cables.webp',
  fg_chains: './comics/fg-slaughterhouse-chains.webp',
  fg_train: './comics/fg-ark-train.webp',
  fg_bulkhead: './comics/fg-ark-bulkhead.webp',
  fg_meadow: './comics/fg-dawn-meadow.webp',
  fg_rubble_l: './splash/layer-fg-left.png',
  fg_rubble_r: './splash/layer-fg-right.png',
  banquet_collared: './comics/char-banquet-collared.webp',
  banquet_free: './splash/layer-tortoise.png',
  butterback_cub: './comics/char-butterback-cub.webp',
  prototype_brood: './comics/char-prototype-brood.webp',
  mint_sprouts: './comics/char-mint-sprouts.webp',
  sheet_cub_butterback: './comics/sheet-cub-butterback.webp',
  flow_cub_butterback: './comics/flow-cub-butterback.png',
  sheet_brood_mint_sprouts: './comics/sheet-brood-mint-sprouts.webp',
  flow_brood_mint_sprouts: './comics/flow-brood-mint-sprouts.png',
  sheet_brood_yeti_cub: './comics/sheet-brood-yeti-cub.webp',
  flow_brood_yeti_cub: './comics/flow-brood-yeti-cub.png',
  sheet_brood_boba_drake: './comics/sheet-brood-boba-drake.webp',
  flow_brood_boba_drake: './comics/flow-brood-boba-drake.png',
  bunker_generals: './comics/fg-bunker-generals.webp',
  clouds: './splash/layer-clouds.png',
  yeti: './splash/layer-yeti.png',
  mantis: './splash/layer-mantis.png',
  hydra: './splash/layer-hydra.png',
  sheet_tortoise: './splash/sheet-tortoise.png',
  sheet_tortoise_collared: './comics/sheet-tortoise-collared.webp',
  flow_tortoise: './splash/flow-tortoise.png',
  sheet_yeti: './splash/sheet-yeti.png',
  sheet_yeti_tethered: './comics/sheet-yeti-tethered.webp',
  flow_yeti: './splash/flow-yeti.png',
  sheet_hydra: './splash/sheet-hydra.png',
  sheet_hydra_tethered: './comics/sheet-hydra-tethered.webp',
  flow_hydra: './splash/flow-hydra.png',
  sheet_mantis: './splash/sheet-mantis.png',
  sheet_mantis_tethered: './comics/sheet-mantis-tethered.webp',
  flow_mantis: './comics/flow-mantis-comic.png',
};

/**
 * Project a ground-locked Food Animal coordinate through the active camera lens relative to the panel's settled framing.
 * Ensures 0.0 px foot-sliding as the camera pushes, pans, breathes, or shakes!
 * @param {number} w
 * @param {number} h
 * @param {number} normX
 * @param {number} normY
 * @param {number} baseScaleH
 * @param {number} relZoom
 * @param {number} dPanX
 * @param {number} dPanY
 * @param {number} [depth=1.0]
 */
function projectGroundPoint(w, h, normX, normY, baseScaleH, relZoom, dPanX, dPanY, depth = 1.0) {
  const z = 1 + (relZoom - 1) * depth;
  return {
    cx: w * 0.5 + (w * normX - w * 0.5) * z + dPanX * depth,
    bottomY: h * 0.5 + (h * normY - h * 0.5) * z + dPanY * depth,
    height: h * baseScaleH * z,
  };
}

export class ComicLayerCompositor {
  /** @param {() => void} [onAssetLoaded] */
  constructor(onAssetLoaded) {
    /** @type {Record<string, HTMLImageElement>} */
    this.imgs = {};
    this.actors = new ComicActorRig();
    this._onAssetLoaded = onAssetLoaded || null;
  }

  /** A `story-*` key is a side story's own background (`cinematics/comic-plates`). @param {string | undefined} key */
  ensureKey(key) {
    const url = key?.startsWith('story-') ? `./comics/bg-${key}.jpg` : LAYER_URLS[key || ''];
    if (!key || this.imgs[key] || !url || typeof Image === 'undefined') return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (this._onAssetLoaded) this._onAssetLoaded();
    };
    img.src = url;
    this.imgs[key] = img;
  }

  /**
   * Static fallback plus the 8-frame optical-flow sprite sheet and flow map for a Titan.
   * @param {string | undefined} spriteKey
   * @param {boolean} [tethered=false]
   * @returns {string[]}
   */
  titanKeys(spriteKey, tethered = false) {
    if (!spriteKey) return [];
    if (spriteKey === 'banquet_collared') return [spriteKey, 'sheet_tortoise_collared', 'flow_tortoise'];
    if (spriteKey === 'banquet_free') return [spriteKey, 'sheet_tortoise', 'flow_tortoise'];
    if (spriteKey === 'yeti' || spriteKey === 'hydra' || spriteKey === 'mantis') {
      return [spriteKey, tethered ? `sheet_${spriteKey}_tethered` : `sheet_${spriteKey}`, `flow_${spriteKey}`];
    }
    return [spriteKey];
  }

  /** @param {'butterback_cub' | 'mint_sprouts' | 'prototype_brood'} kind @returns {string[]} */
  juvenileKeys(kind) {
    if (kind === 'butterback_cub') return [kind, 'sheet_cub_butterback', 'flow_cub_butterback'];
    if (kind === 'mint_sprouts') return [kind, 'sheet_brood_mint_sprouts', 'flow_brood_mint_sprouts'];
    return [kind, 'sheet_brood_yeti_cub', 'flow_brood_yeti_cub', 'sheet_brood_boba_drake', 'flow_brood_boba_drake'];
  }

  /** @param {string | undefined} spriteKey @param {boolean} [tethered=false] */
  ensureTitanAssets(spriteKey, tethered = false) {
    for (const k of this.titanKeys(spriteKey, tethered)) this.ensureKey(k);
  }

  /** @param {'butterback_cub' | 'mint_sprouts' | 'prototype_brood'} kind */
  ensureJuvenileAssets(kind) {
    for (const k of this.juvenileKeys(kind)) this.ensureKey(k);
  }

  ensureCutInsLoaded(courseNum = 0) {
    this.ensureJuvenileAssets('butterback_cub');
    this.ensureJuvenileAssets('mint_sprouts');
    this.ensureJuvenileAssets('prototype_brood');
    if (courseNum === 1 || courseNum === 2 || courseNum >= 5) this.ensureTitanAssets('yeti');
    if (courseNum === 4 || courseNum >= 6) this.ensureTitanAssets('mantis');
    if (courseNum === 7) this.ensureTitanAssets('hydra');
    for (const k of [
      'atoll_crater',
      'bunker_generals',
      'atoll_mocktown',
      'slaughterhouse_pit',
      'cloning_hatchery',
      'cryo_hangar',
      'coastal_port',
      'strait_bridge',
      'ash_railyard',
      'green_ark_gates',
      'tabs_mainframe',
    ]) {
      this.ensureKey(k);
    }
  }

  /** Every image one panel draws. @param {import('./comic-data.js').ComicDioramaShot} s @returns {string[]} */
  shotKeys(s) {
    /** @type {Array<string | undefined>} */
    const keys = [s.plate || s.bgKey];
    if (s.cloudLayer) keys.push('clouds');
    if (s.heroLayout) keys.push(...this.titanKeys(s.heroLayout.sprite || 'banquet_collared'));
    if (s.rivalLayout) keys.push(...this.titanKeys(s.rivalLayout.sprite, Boolean(s.rivalLayout.tethered)));
    if (s.rival2Layout) keys.push(...this.titanKeys(s.rival2Layout.sprite, Boolean(s.rival2Layout.tethered)));
    if (s.dawnExtras) keys.push(...['yeti', 'mantis', 'hydra'].flatMap((k) => this.titanKeys(k)), ...this.juvenileKeys('prototype_brood'));
    if (s.cubLayout || s.hostageInset) keys.push(...this.juvenileKeys('butterback_cub'));
    if (s.hostageInset) keys.push('slaughterhouse_pit');
    if (s.broodLayout) keys.push(...this.juvenileKeys(s.broodLayout.sprite));
    if (s.bunkerForeground) keys.push('bunker_generals');
    if (s.fgKey) keys.push(s.fgKey === 'fg_rubble' ? 'fg_rubble_l' : s.fgKey);
    if (s.motionMode === 'tabs_cursor') keys.push('tabs_mainframe');
    return /** @type {string[]} */ (keys.filter(Boolean));
  }

  /** True when nothing a panel draws is still loading (a failed image counts as done). @param {import('./comic-data.js').ComicDioramaShot} shot */
  isShotReady(shot) {
    return this.shotKeys(shot).every((k) => !this.imgs[k] || this.imgs[k].complete);
  }

  /** @param {import('./comic-data.js').ComicSpreadSpec | undefined} spread */
  ensureSpreadLoaded(spread) {
    for (const p of spread?.panels || []) for (const k of this.shotKeys(p.shot)) this.ensureKey(k);
  }

  /**
   * Wait for a page's pictures. A picture that fails, or a slow connection, never holds the story back for longer than `maxMs`.
   * @param {import('./comic-data.js').ComicSpreadSpec | undefined} spread @param {number} [maxMs]
   * @returns {Promise<any> | null} `null` when they are already here
   */
  whenSpreadReady(spread, maxMs = 3000) {
    this.ensureSpreadLoaded(spread);
    const late = (spread?.panels || [])
      .flatMap((p) => this.shotKeys(p.shot))
      .map((k) => this.imgs[k])
      .filter((img) => img && !img.complete);
    if (!late.length) return null;
    return Promise.race([Promise.allSettled(late.map((img) => img.decode())), new Promise((done) => setTimeout(done, maxMs))]);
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
   * Render a multi-plane HD pixel-art comic panel composition onto `ctx` at arbitrary aspect (`w x h`).
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {import('./comic-data.js').ComicDioramaShot} shot
   * @param {number} age
   * @param {boolean} isFocal
   */
  renderLayeredPanel(ctx, w, h, shot, age, isFocal) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';

    // Tier 3 Intentional Stillness B: T.A.B.S. v1.0 blinking-cursor CRT terminal over subterranean Mainframe Bay
    if (shot.motionMode === 'tabs_cursor') {
      ctx.fillStyle = '#050a08';
      ctx.fillRect(0, 0, w, h);
      this.ensureKey('tabs_mainframe');
      if (this.imgs.tabs_mainframe?.complete && this.imgs.tabs_mainframe.naturalWidth > 4) {
        ctx.save();
        ctx.globalAlpha = 0.56;
        drawCoverLayer(ctx, this.imgs.tabs_mainframe, w, h, 1.04, 0, 0);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(4, 14, 10, 0.44)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(84, 255, 168, 0.05)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      ctx.strokeStyle = 'rgba(78, 232, 152, 0.48)';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      const tearY = ((age * 52) % (h + 24)) - 12;
      ctx.fillStyle = 'rgba(110, 255, 188, 0.09)';
      ctx.fillRect(16, tearY, w - 32, 3);

      const lines = shot.tabsLines || [
        '> T.A.B.S. v1.0 // ARK LOCKDOWN SEALED [184-YR TIMER]',
        '> HUMAN OPERATOR BIOSIGNATURES: 0 BPM',
        '> SURFACE BIOSPHERE: CULINARY FLORA STABILIZING',
        '> INITIALIZING COZY MARKET PROTOCOL... SETTING THE TABLE.',
      ];
      const totalChars = lines.reduce((acc, s) => acc + s.length, 0);
      const speed = 56;
      const bodyChars = Math.max(0, totalChars - (lines[lines.length - 1]?.length || 0));
      const bodyDur = bodyChars / speed;
      const pauseSec = 0.7;
      let budget = age <= bodyDur ? Math.floor(age * speed) : age < bodyDur + pauseSec ? bodyChars : bodyChars + Math.floor((age - bodyDur - pauseSec) * speed);
      let fontPx = Math.max(12, Math.round(Math.min(w * 0.025, h * 0.044)));
      const startX = Math.round(w * 0.055);
      const maxTextW = Math.max(180, w - startX * 2 - 16);
      while (fontPx > 10) {
        ctx.font = `bold ${fontPx}px monospace`;
        if (lines.every((ln) => ctx.measureText(ln).width <= maxTextW)) break;
        fontPx--;
      }
      const lineStep = Math.round(fontPx * 1.65);
      const startY = Math.round(h * 0.36);

      ctx.font = `bold ${Math.max(10, fontPx - 2)}px monospace`;
      ctx.fillStyle = 'rgba(110, 255, 188, 0.65)';
      ctx.fillText('[VAULT 01 CORE // AUTONOMOUS ARCHIVE]', startX, startY - Math.round(lineStep * 0.95));

      ctx.font = `bold ${fontPx}px monospace`;
      let cursorX = startX;
      let cursorY = startY;
      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        const take = Math.max(0, Math.min(ln.length, budget));
        const sub = ln.slice(0, take);
        const y = startY + i * lineStep;
        if (take > 0) {
          ctx.fillStyle = i === lines.length - 1 ? '#ffe884' : '#8effc4';
          ctx.fillText(sub, startX, y);
          cursorX = startX + ctx.measureText(sub).width + 5;
          cursorY = y;
        }
        budget -= ln.length;
        if (budget <= 0) break;
      }
      if (age < bodyDur + pauseSec + (totalChars - bodyChars) / speed || Math.floor(age * 2.4) % 2 === 0) {
        ctx.fillStyle = '#8effc4';
        ctx.fillRect(Math.round(cursorX), cursorY - fontPx + 2, Math.round(fontPx * 0.62), fontPx + 2);
      }
      return;
    }

    ctx.fillStyle = '#121620';
    ctx.fillRect(0, 0, w, h);

    const isStillRoom = shot.motionMode === 'terminal_still';
    const ease = isStillRoom ? 1 : 1 - Math.exp(-age * 1.9);
    const rate = isStillRoom ? 0 : isFocal ? 1.0 : 0.45;
    // Unified subtle handheld camera lens breath (shared 1:1 by background & grounded actors so feet NEVER slide!)
    const driftX = isStillRoom ? 0 : Math.sin(age * 0.64 * rate) * (isFocal ? 2.4 : 0.9);
    const driftY = isStillRoom ? 0 : Math.cos(age * 0.52 * rate) * (isFocal ? 1.1 : 0.45);
    const shakeX =
      !isStillRoom && isFocal && shot.shakeOnReveal && age < 0.52
        ? Math.sin(age * 46) * (1 - age / 0.52) * 6.5
        : 0;
    const shakeY =
      !isStillRoom && isFocal && shot.shakeOnReveal && age < 0.52
        ? Math.cos(age * 39) * (1 - age / 0.52) * 4.2
        : 0;

    const refZoom = shot.bgZoomTo || 1.04;
    const refPanX = shot.bgPanToX || 0;
    const refPanY = shot.bgPanToY || 0;
    const camZoom = isStillRoom ? refZoom : lerp(shot.bgZoomFrom || 1.12, refZoom, ease);
    const camPanX = isStillRoom ? 0 : lerp(shot.bgPanFromX || 0, refPanX, ease) + driftX + shakeX;
    const camPanY = isStillRoom ? 0 : lerp(shot.bgPanFromY || 0, refPanY, ease) + driftY + shakeY;

    const relZoom = camZoom / Math.max(0.5, refZoom);
    const dPanX = camPanX - refPanX;
    const dPanY = camPanY - refPanY;

    const bgKey = shot.bgKey || 'atoll_crater';
    const plate = shot.plate || bgKey;
    this.ensureKey(plate);
    drawCoverLayer(ctx, this.imgs[plate], w, h, camZoom, camPanX, camPanY, shot.plateLow);

    if (isStillRoom && bgKey === 'ark_dead_control') {
      const sealedQuiet = !shot.storyProp;
      if (sealedQuiet) {
        const fade = Math.min(0.42, age * 0.085);
        ctx.fillStyle = `rgba(6, 10, 14, ${fade.toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);
      }
      const crtX = Math.round(w * 0.502);
      const crtY = Math.round(h * 0.715);
      const crtW = Math.round(w * 0.056);
      const crtH = Math.round(h * 0.088);
      const dim = sealedQuiet ? Math.max(0.32, 1 - age * 0.14) : 1;
      const glow = (0.16 + Math.sin(age * 3.1) * 0.06) * dim;
      ctx.fillStyle = `rgba(110, 255, 172, ${glow.toFixed(2)})`;
      ctx.fillRect(crtX, crtY, crtW, crtH);
      const scanY = crtY + Math.round(((age * 18) % 1) * crtH);
      ctx.fillStyle = `rgba(195, 255, 220, ${(0.65 * dim).toFixed(2)})`;
      ctx.fillRect(crtX + 2, scanY, crtW - 4, 2);
      const ecgY = crtY + Math.round(crtH * 0.56);
      ctx.fillStyle = sealedQuiet ? `rgba(126, 255, 184, ${dim.toFixed(2)})` : '#7effb8';
      ctx.fillRect(crtX + 3, ecgY, crtW - 6, 1.5);
      const dotX = crtX + 3 + Math.round(((age * 0.85) % 1) * Math.max(4, crtW - 8));
      ctx.fillStyle = '#e8fff2';
      ctx.fillRect(dotX, ecgY - 1, 3, 3);
      if (sealedQuiet) {
        const shutH = Math.round(h * 0.42 * Math.min(1, age * 0.85));
        if (shutH > 2) {
          ctx.fillStyle = 'rgba(18, 22, 28, 0.90)';
          ctx.fillRect(0, 0, w, shutH);
          for (let ry = 10; ry < shutH - 6; ry += 14) {
            ctx.fillStyle = '#283242';
            ctx.fillRect(0, ry, w, 2);
            ctx.fillStyle = '#12161c';
            ctx.fillRect(0, ry + 2, w, 2);
          }
          ctx.fillStyle = '#4e5f76';
          ctx.fillRect(0, shutH - 5, w, 5);
          ctx.fillStyle = '#7c93b0';
          ctx.fillRect(0, shutH - 5, w, 1);
        }
        ctx.fillStyle = 'rgba(130, 255, 188, 0.72)';
        ctx.font = 'bold 11px monospace';
        const lblY = Math.min(h - 14, Math.max(Math.round(h * 0.28), shutH + 14));
        const rx = Math.round(w * 0.04);
        ctx.fillText('VAULT 01 // SEALED', rx, lblY);
        const ry = Math.min(h - 18, lblY + 18);
        ctx.strokeStyle = 'rgba(255, 198, 110, 0.65)';
        ctx.lineWidth = 1.6;
        for (const ox of [8, 22]) {
          ctx.beginPath();
          ctx.arc(rx + ox, ry, 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255, 208, 128, 0.85)';
        ctx.font = 'bold 10px monospace';
        ctx.fillText('CONSOLE-04 // LATCH 04: HELD', rx + 34, ry + 3);
      }
      paintStoryPropOverlay(ctx, w, h, shot, age, isFocal, 1, 0, 0);
      return;
    }
    if (isStillRoom && bgKey === 'tabs_mainframe') {
      const mx = Math.round(w * 0.574);
      const my = Math.round(h * 0.656);
      const mw = Math.round(w * 0.036);
      const mh = Math.round(h * 0.048);
      ctx.fillStyle = `rgba(92, 255, 174, ${(0.22 + Math.sin(age * 4.2) * 0.08).toFixed(2)})`;
      ctx.fillRect(mx, my, mw, mh);
      ctx.fillStyle = 'rgba(205, 255, 228, 0.75)';
      ctx.fillRect(mx + 1, my + Math.round(((age * 16) % 1) * mh), Math.max(2, mw - 2), 2);
      if (Math.floor(age * 2.5) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 76, 56, 0.88)';
        ctx.fillRect(Math.round(w * 0.556), Math.round(h * 0.528), Math.max(12, Math.round(w * 0.024)), 5);
      }
      paintStoryPropOverlay(ctx, w, h, shot, age, isFocal, 1, 0, 0);
      return;
    }

    if (shot.cloudLayer) {
      this.ensureKey('clouds');
      if (this.imgs.clouds?.complete && this.imgs.clouds.naturalWidth > 4) {
        ctx.save();
        ctx.globalAlpha = shot.cloudAlpha ?? 0.42;
        const cw = Math.round(w * 1.15);
        const ch = Math.round(h * 0.42);
        const scrollX = Math.round((age * (isFocal ? 11 : 5)) % cw);
        ctx.drawImage(this.imgs.clouds, scrollX, -8, cw, ch);
        ctx.drawImage(this.imgs.clouds, scrollX - cw, -8, cw, ch);
        ctx.restore();
      }
    }

    paintAtmosphericBackdrop(ctx, w, h, shot, age, isFocal);
    paintEnvFx(ctx, w, h, shot.fxCue, age, isFocal, bgKey);
    paintMidgroundStoryFx(ctx, w, h, shot, age, isFocal, relZoom, dPanX, dPanY);

    // Ground-locked Secondary Rival Flagship (depth 1.0 = welded 1:1 to ground plane!)
    if (shot.rival2Layout) {
      const r2 = shot.rival2Layout;
      this.ensureTitanAssets(r2.sprite, Boolean(r2.tethered));
      const p = projectGroundPoint(w, h, r2.x, r2.bottomY, r2.scaleH, relZoom, dPanX, dPanY, 1.0);
      this.actors.drawTitanActor(ctx, this.imgs, {
        spriteKey: r2.sprite,
        bgKey,
        cx: p.cx,
        bottomY: p.bottomY,
        height: p.height,
        pose: r2.pose || 'roar',
        age: age + 0.35,
        isFocal,
        flipX: r2.flipX,
        hasCollar: Boolean(r2.tethered),
        collarZap: Boolean(shot.collarZap),
        tethered: Boolean(r2.tethered),
      });
    }

    // Ground-locked Primary Rival Flagship
    if (shot.rivalLayout) {
      const rl = shot.rivalLayout;
      this.ensureTitanAssets(rl.sprite, Boolean(rl.tethered));
      const p = projectGroundPoint(w, h, rl.x, rl.bottomY, rl.scaleH, relZoom, dPanX, dPanY, 1.0);
      this.actors.drawTitanActor(ctx, this.imgs, {
        spriteKey: rl.sprite,
        bgKey,
        cx: p.cx,
        bottomY: p.bottomY,
        height: p.height,
        pose: rl.pose || 'roar',
        age: age + 0.12,
        isFocal,
        flipX: rl.flipX,
        hasCollar: Boolean(rl.tethered),
        collarZap: Boolean(shot.collarZap),
        tethered: Boolean(rl.tethered),
      });
    }

    if (shot.dawnExtras) {
      const extras = [
        { k: 'yeti', x: 0.14, by: 0.8, sh: 0.36, flip: true },
        { k: 'mantis', x: 0.86, by: 0.79, sh: 0.37, flip: false },
        { k: 'hydra', x: 0.59, by: 0.73, sh: 0.31, flip: true },
      ];
      ctx.save();
      for (const ex of extras) {
        this.ensureTitanAssets(ex.k);
        const p = projectGroundPoint(w, h, ex.x, ex.by, ex.sh, relZoom, dPanX, dPanY, 0.96);
        this.actors.drawTitanActor(ctx, this.imgs, {
          spriteKey: ex.k,
          bgKey,
          cx: p.cx,
          bottomY: p.bottomY,
          height: p.height,
          pose: 'idle',
          age: age + ex.x * 3,
          isFocal,
          flipX: ex.flip,
          dawnWarmth: true,
        });
      }
      const mist = ctx.createLinearGradient(0, h * 0.65, 0, h * 0.86);
      mist.addColorStop(0, 'rgba(255, 240, 176, 0)');
      mist.addColorStop(0.5, 'rgba(255, 238, 168, 0.22)');
      mist.addColorStop(1, 'rgba(255, 240, 176, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.65, w, h * 0.21);
      this.ensureJuvenileAssets('prototype_brood');
      const pb = projectGroundPoint(w, h, 0.215, 0.91, 0.26, relZoom, dPanX, dPanY, 0.98);
      this.actors.drawJuvenileActor(ctx, this.imgs, {
        spriteKey: 'prototype_brood',
        bgKey,
        cx: pb.cx,
        bottomY: pb.bottomY,
        height: pb.height,
        age: age + 0.7,
        isFocal,
        dawnWarmth: true,
      });
      ctx.restore();
    }

    // Ground-locked Protagonist Banquet Shell (`banquet_collared` vs uncollared `banquet_free`)
    if (shot.heroLayout) {
      const hl = shot.heroLayout;
      const spKey = hl.sprite || 'banquet_collared';
      this.ensureTitanAssets(spKey);
      const p = projectGroundPoint(w, h, hl.x, hl.bottomY, hl.scaleH, relZoom, dPanX, dPanY, 1.0);
      this.actors.drawTitanActor(ctx, this.imgs, {
        spriteKey: spKey,
        bgKey,
        cx: p.cx,
        bottomY: p.bottomY,
        height: p.height,
        pose: shot.playerPose || 'idle',
        age,
        isFocal,
        flipX: hl.flipX,
        hasCollar: spKey === 'banquet_collared',
        collarZap: Boolean(shot.collarZap),
        collarShatter: Boolean(shot.collarShatterFx),
        dawnWarmth: Boolean(shot.dawnExtras || shot.borderless),
      });
    }

    if (shot.beamClashFx) {
      paintBeamClashArt(ctx, w, h, age, relZoom, dPanX, dPanY);
    }

    // Ground-locked 60 FPS Optical-Flow Juvenile Companion & Brood Layers
    if (shot.cubLayout) {
      this.ensureJuvenileAssets('butterback_cub');
      const cl = shot.cubLayout;
      const p = projectGroundPoint(w, h, cl.x, cl.bottomY, cl.scaleH, relZoom, dPanX, dPanY, 1.0);
      const dawnMode = Boolean(shot.dawnExtras || shot.borderless);
      const mood =
        shot.collarZap ||
        shot.hostageInset ||
        shot.storyProp === 'jammed_wave' ||
        shot.motionMode === 'terminal_still' ||
        (bgKey === 'slaughterhouse_pit' && !shot.collarShatterFx && shot.heroLayout?.sprite !== 'banquet_free')
          ? 'cower'
          : shot.collarShatterFx ||
              shot.borderless ||
              shot.dawnExtras ||
              (bgKey === 'ash_railyard' && Boolean(shot.rivalLayout || shot.rival2Layout) && !shot.rivalLayout?.tethered && !shot.rival2Layout?.tethered)
            ? 'cheer'
            : shot.playerPose === 'stride' || shot.fgKey === 'fg_bulkhead'
              ? 'stride'
              : 'calm';
      this.actors.drawJuvenileActor(ctx, this.imgs, {
        spriteKey: 'butterback_cub',
        bgKey,
        cx: p.cx,
        bottomY: p.bottomY,
        height: p.height,
        age,
        isFocal,
        mood,
        dawnWarmth: dawnMode,
      });
    }

    if (shot.broodLayout) {
      const bl = shot.broodLayout;
      this.ensureJuvenileAssets(bl.sprite);
      const p = projectGroundPoint(w, h, bl.x, bl.bottomY, bl.scaleH, relZoom, dPanX, dPanY, 1.0);
      this.actors.drawJuvenileActor(ctx, this.imgs, {
        spriteKey: bl.sprite,
        bgKey,
        cx: p.cx,
        bottomY: p.bottomY,
        height: p.height,
        age: age + 0.4,
        isFocal,
        dawnWarmth: Boolean(shot.dawnExtras || shot.borderless),
      });
    }

    if (shot.bunkerForeground) {
      this.ensureKey('bunker_generals');
      if (this.imgs.bunker_generals?.complete && this.imgs.bunker_generals.naturalWidth > 4) {
        const fgZoom = shot.bunkerZoom || 1.05;
        const fgPanX = -driftX * 0.45 + shakeX * 0.35;
        const fgPanY = (shot.bunkerOffsetY || 0) - driftY * 0.35 + shakeY * 0.35;
        drawCoverLayer(ctx, this.imgs.bunker_generals, w, h, fgZoom, fgPanX, fgPanY);
        if (bgKey === 'coastal_port') {
          ctx.fillStyle = 'rgba(12, 34, 58, 0.34)';
          ctx.fillRect(0, 0, w, h);
        }

        const sweepAng = age * (isFocal ? 2.8 : 1.0);
        ctx.strokeStyle = 'rgba(120, 255, 170, 0.78)';
        ctx.lineWidth = 1.6;
        for (const [rx, ry] of [
          [w * 0.118 + fgPanX, h * 0.825 + fgPanY],
          [w * 0.88 + fgPanX, h * 0.825 + fgPanY],
        ]) {
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + Math.cos(sweepAng) * 14, ry + Math.sin(sweepAng) * 14);
          ctx.stroke();
          const blipA = 0.45 + 0.5 * Math.sin(age * 6 + rx);
          ctx.fillStyle = `rgba(148, 255, 198, ${blipA.toFixed(2)})`;
          ctx.fillRect(Math.round(rx + 6), Math.round(ry - 5), 3, 3);
        }
        for (let led = 0; led < 4; led++) {
          ctx.fillStyle = Math.floor(age * 4 + led) % 2 === 0 ? '#78ffbc' : '#ffb84a';
          ctx.fillRect(Math.round(w * (0.24 + led * 0.17) + fgPanX), Math.round(h * 0.91 + fgPanY), 3, 2);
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

    // Foreground Parallax Framing Plane (`1.14x` authentic optical lens depth)
    if (shot.fgKey === 'fg_rubble') {
      this.ensureKey('fg_rubble_l');
      const fgShiftX = Math.round(dPanX * 1.14);
      const fgShiftY = Math.round(dPanY * 1.14);
      const rw = Math.round(w * 0.30);
      const rh = Math.round(h * 0.38);
      if (this.imgs.fg_rubble_l?.complete && this.imgs.fg_rubble_l.naturalWidth > 4) {
        ctx.drawImage(this.imgs.fg_rubble_l, -14 + fgShiftX, h - rh + 12 + fgShiftY, rw, rh);
      }
    } else if (shot.fgKey) {
      this.ensureKey(shot.fgKey);
      const fgImg = this.imgs[shot.fgKey];
      if (fgImg?.complete && fgImg.naturalWidth > 4) {
        const fgZoom = (shot.fgZoom || 1.05) * (1 + (relZoom - 1) * 1.14);
        const strainY = shot.fgKey === 'fg_bulkhead' && shot.playerPose === 'brace' ? Math.sin(age * 24) * 1.8 : 0;
        const fgPanX = dPanX * 1.14;
        const fgPanY = (shot.fgOffsetY || 0) + dPanY * 1.14 + strainY;
        drawCoverLayer(ctx, fgImg, w, h, fgZoom, fgPanX, fgPanY);
      }
    }

    if (shot.hostageInset) {
      this.ensureJuvenileAssets('butterback_cub');
      this.ensureKey('slaughterhouse_pit');
      const ix = Math.round(w * 0.39);
      const iy = Math.round(h * 0.19);
      const iw = Math.round(w * 0.24);
      const ih = Math.round(h * 0.31);
      ctx.save();
      ctx.fillStyle = 'rgba(9, 13, 16, 0.94)';
      ctx.fillRect(ix - 5, iy - 5, iw + 10, ih + 10);
      ctx.beginPath();
      ctx.rect(ix, iy, iw, ih);
      ctx.clip();
      ctx.translate(ix, iy);
      drawCoverLayer(ctx, this.imgs.slaughterhouse_pit, iw, ih, 1.38, 0, 8);
      ctx.fillStyle = 'rgba(14, 34, 28, 0.38)';
      ctx.fillRect(0, 0, iw, ih);
      this.actors.drawJuvenileActor(ctx, this.imgs, {
        spriteKey: 'butterback_cub',
        bgKey: 'slaughterhouse_pit',
        cx: iw * 0.5,
        bottomY: ih * 0.94,
        height: ih * 0.68,
        age,
        isFocal,
        mood: 'cower',
      });
      for (let bx = 18; bx < iw; bx += 26) {
        ctx.fillStyle = 'rgba(18, 24, 30, 0.84)';
        ctx.fillRect(bx, 0, 4, ih);
        ctx.fillStyle = 'rgba(130, 154, 172, 0.45)';
        ctx.fillRect(bx + 1, 0, 1, ih);
      }
      ctx.fillStyle = 'rgba(96, 255, 184, 0.08)';
      for (let sy = 0; sy < ih; sy += 3) ctx.fillRect(0, sy, iw, 1);
      ctx.fillStyle = 'rgba(6, 12, 14, 0.86)';
      ctx.fillRect(4, 4, Math.min(iw - 8, 102), 14);
      ctx.fillStyle = Math.floor(age * 3) % 2 === 0 ? '#ff5238' : '#781e14';
      ctx.fillRect(8, 8, 5, 5);
      ctx.fillStyle = '#d4ffe8';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('CAM-04 // PEN 04', 17, 14);
      ctx.restore();
      ctx.strokeStyle = '#38d898';
      ctx.lineWidth = 2.0;
      ctx.strokeRect(ix - 2, iy - 2, iw + 4, ih + 4);
    }

    paintStoryPropOverlay(ctx, w, h, shot, age, isFocal, relZoom, dPanX, dPanY);
    paintForegroundBokehAndBloom(ctx, w, h, shot, age, isFocal, driftX);
  }

  /**
   * Paint live optical-flow animated HD pixel-art cut-in scenes (`168x124`) during live combat!
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {'player' | 'player_free' | 'rival' | 'yeti' | 'mantis' | 'hydra' | 'bunker' | 'minion' | 'mint_sprouts' | 'tabs' | 'pip'} focus
   * @param {'speak' | 'clap' | 'zap' | 'gate_open' | 'pod_drop'} gesture
   * @param {number} t
   * @param {{ bgKey?: string, plate?: string, speaker?: string, tethered?: boolean, coughing?: boolean }} [meta]
   */
  paintLayeredCutIn(ctx, w, h, focus, gesture, t, meta = {}) {
    renderLayeredCutIn(this, ctx, w, h, focus, gesture, t, meta);
  }
}

/** @type {Record<string, KB.ArenaId | 'vault_interior'>} */
export const BG_TO_ARENA_AMBIENCE = {
  atoll_crater: 'atoll_proving_ground',
  atoll_mocktown: 'atoll_proving_ground',
  atoll_ruins: 'atoll_proving_ground',
  atoll_recon: 'atoll_proving_ground',
  coldwar_map: 'vault_interior',
  coastal_port: 'coastal_agro_port',
  cryo_hangar: 'green_ark_blastgates',
  cloning_hatchery: 'subterranean_hatchery',
  spore_breadbasket: 'subterranean_hatchery',
  strait_bridge: 'dmz_strait_bridge',
  slaughterhouse_pit: 'capital_processing_citadel',
  ash_railyard: 'wasteland_ark_railyard',
  green_ark_gates: 'green_ark_blastgates',
  vault_interior: 'vault_interior',
  ark_dead_control: 'vault_interior',
  tabs_mainframe: 'vault_interior',
  posthuman_dawn: 'eden_domes',
};

/**
 * Classify speech balloon styling so off-screen comms/AI never point a tail at ground Titans.
 * @param {import('./comic-data.js').ComicPanelSpec} p
 * @returns {string}
 */
export function classifyBalloonMode(p) {
  const sp = (p.speaker || '').toUpperCase();
  if (sp.includes('T.A.B.S')) return 'balloon-ai';
  if (sp.includes('SATO')) return p.shot.bunkerForeground ? 'balloon-scene balloon-sato' : 'balloon-comms balloon-sato';
  if (sp.includes('VANCE')) return p.shot.bunkerForeground ? 'balloon-scene balloon-vance' : 'balloon-comms balloon-vance';
  if (sp.includes('INTERCEPT') || sp.includes('DISPATCHER') || sp.includes('CABLE') || sp.includes('COMMAND') || sp.includes('PREMIER') || sp.includes('COLONEL')) {
    return 'balloon-comms balloon-intercept';
  }
  return 'balloon-comms';
}

/**
 * Capture a 192x108 monochrome emerald Cold-War spy-satellite recon print for `freeze_recon` panels.
 * @param {HTMLCanvasElement} canvas
 * @returns {HTMLCanvasElement | null}
 */
export function captureFrozenReconSnap(canvas) {
  const lw = 192;
  const lh = Math.max(80, Math.round((canvas.height / Math.max(1, canvas.width)) * lw));
  const low = document.createElement('canvas');
  low.width = lw;
  low.height = lh;
  const lctx = low.getContext('2d');
  if (!lctx) return null;
  lctx.drawImage(canvas, 0, 0, lw, lh);
  const img = lctx.getImageData(0, 0, lw, lh);
  const d = img.data;
  for (let pIdx = 0; pIdx < d.length; pIdx += 4) {
    const lum = d[pIdx] * 0.3 + d[pIdx + 1] * 0.59 + d[pIdx + 2] * 0.11;
    const grain = ((pIdx * 17) % 19) - 9;
    const v = clamp(lum * 1.06 + grain, 0, 255);
    d[pIdx] = Math.round(v * 0.44);
    d[pIdx + 1] = Math.round(v * 0.96);
    d[pIdx + 2] = Math.round(v * 0.68);
  }
  lctx.putImageData(img, 0, 0);
  const snap = document.createElement('canvas');
  snap.width = canvas.width;
  snap.height = canvas.height;
  const sctx = snap.getContext('2d');
  if (!sctx) return null;
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(low, 0, 0, snap.width, snap.height);
  return snap;
}
