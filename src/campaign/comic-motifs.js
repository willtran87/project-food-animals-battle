// @ts-check
/**
 * Wild Harvest — Tactical Comic Reticles, War-Map Escalation Vectors & Layered HD Pixel-Art Cut-In HUD (`src/campaign/comic-motifs.js`).
 */
import { clamp, lerp } from '../core/util.js';
import { RECON_SHUTTER_TIME } from './comic-layers.js';

/**
 * Draw animated comic-book tactical overlays (neural-collar telemetry rings, sweeping rangefinder crosshairs,
 * comic speed-lines, spy-satellite shutter reticles, and Cold-War map escalation vectors) over layered HD pixel art.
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
    const cx = w * 0.45;
    const cy = h * 0.44;
    const speed = isFocal ? 36 : 14;
    for (let i = 0; i < 3; i++) {
      const r = 18 + ((panelAge * speed + i * 24) % 72);
      const alpha = Math.max(0, 0.62 - r / 118);
      ctx.strokeStyle = `rgba(92, 248, 255, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  } else if (motif === 'target_grid') {
    const lockP = clamp(panelAge * 1.4, 0, 1);
    const sweepX = isFocal ? Math.sin(panelAge * 2.6) * (1 - lockP * 0.75) * 22 : Math.sin(panelAge * 0.9) * 4;
    const cx = w * 0.64 + sweepX;
    const cy = h * 0.44;
    const boxScale = lerp(1.18, 1.0, lockP);
    ctx.strokeStyle = 'rgba(255, 218, 88, 0.72)';
    ctx.lineWidth = 2;
    ctx.strokeRect(w * (0.64 - 0.24 * boxScale), h * (0.44 - 0.24 * boxScale), w * 0.48 * boxScale, h * 0.48 * boxScale);
    ctx.beginPath();
    ctx.arc(cx, cy, lerp(46, 30, lockP), 0, Math.PI * 2);
    ctx.moveTo(cx - 46, cy);
    ctx.lineTo(cx + 46, cy);
    ctx.moveTo(cx, cy - 46);
    ctx.lineTo(cx, cy + 46);
    ctx.stroke();
  } else if (motif === 'speed_lines') {
    const cx = w * 0.52;
    const cy = h * 0.46;
    const spin = panelAge * (isFocal ? 2.4 : 0.6);
    ctx.strokeStyle = isFocal ? 'rgba(255, 244, 200, 0.66)' : 'rgba(255, 244, 200, 0.28)';
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + 0.13;
      const pulse = Math.sin(spin * 3 + i * 1.7) * 12;
      const r0 = 84 + (i % 4) * 14 + pulse;
      const r1 = Math.max(w, h);
      ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
  } else if (motif === 'spy_satellite') {
    ctx.fillStyle = 'rgba(120, 255, 200, 0.08)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);

    const lockT = clamp((panelAge - 0.12) / 0.45, 0, 1);
    const padX = lerp(w * 0.16, w * 0.31, lockT);
    const padY = lerp(h * 0.12, h * 0.2, lockT);
    const bw = w - padX * 2;
    const bh = h - padY * 2;
    ctx.strokeStyle = lockT >= 0.98 && Math.floor(panelAge * 5) % 2 === 0 ? '#ffe066' : '#ff5e3a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(padX, padY, bw, bh);

    ctx.fillStyle = '#7dffca';
    ctx.font = 'bold 10px monospace';
    const status = panelAge >= RECON_SHUTTER_TIME ? 'RECON STILL // THERMAL LOCKED' : 'ORBITAL TRACKING...';
    ctx.fillText(status, 14, h - 14);

    const flashDelta = Math.abs(panelAge - RECON_SHUTTER_TIME);
    if (flashDelta < 0.12) {
      const fAlpha = (1 - flashDelta / 0.12) * 0.72;
      ctx.fillStyle = `rgba(235, 255, 245, ${fAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
  } else if (motif === 'war_map') {
    const hubs = [
      { x: w * 0.24, y: h * 0.46, label: 'ATLANTIC // BANQUET-01' },
      { x: w * 0.54, y: h * 0.34, label: 'BOREAL // PROJECT GLACIER' },
      { x: w * 0.46, y: h * 0.68, label: 'EDEN // PROJECT REAPER' },
      { x: w * 0.80, y: h * 0.44, label: 'JADE // PROJECT HYDRA' },
    ];
    ctx.strokeStyle = 'rgba(255, 96, 68, 0.82)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    for (let i = 1; i < hubs.length; i++) {
      const segProg = clamp((panelAge - (i - 1) * 0.3) / 0.45, 0, 1);
      if (segProg <= 0) continue;
      ctx.moveTo(hubs[0].x, hubs[0].y);
      ctx.lineTo(lerp(hubs[0].x, hubs[i].x, segProg), lerp(hubs[0].y, hubs[i].y, segProg));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = 'bold 10px monospace';
    for (let i = 0; i < hubs.length; i++) {
      const activeAt = i === 0 ? 0 : (i - 1) * 0.3 + 0.32;
      if (panelAge < activeAt) continue;
      const hb = hubs[i];
      const pulse = 6 + (((panelAge - activeAt) * 24) % 18);
      ctx.strokeStyle = 'rgba(255, 110, 74, 0.85)';
      ctx.beginPath();
      ctx.arc(hb.x, hb.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = i === 0 ? '#ffd24c' : '#ff5538';
      ctx.beginPath();
      ctx.arc(hb.x, hb.y, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c1018';
      ctx.fillRect(hb.x - 46, hb.y - 21, 148, 13);
      ctx.fillStyle = '#fff3d6';
      ctx.fillText(hb.label, hb.x - 43, hb.y - 11);
    }
  }

  if (!shot.borderless) {
    ctx.strokeStyle = 'rgba(12, 10, 8, 0.86)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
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
   */
  constructor(parent, layers) {
    this.parent = parent;
    this.layers = layers;
    this.ttl = 0;
    this.animT = 0;
    /** @type {'player' | 'player_free' | 'rival' | 'mantis' | 'hydra' | 'bunker' | 'minion' | 'mint_sprouts' | 'tabs'} */
    this._focus = 'bunker';
    /** @type {'speak' | 'clap' | 'zap' | 'gate_open' | 'pod_drop'} */
    this._gesture = 'speak';

    this.el = document.createElement('div');
    this.el.className = 'comic-cutin';
    this.el.id = 'comic-cutin';
    this.el.innerHTML = `
      <div class="comic-cutin-art">
        <canvas class="comic-cutin-canvas" width="136" height="100"></canvas>
        <span class="comic-cutin-sfx" id="comic-cutin-sfx"></span>
      </div>
      <div class="comic-cutin-body">
        <span class="comic-cutin-kicker" id="comic-cutin-kicker"></span>
        <div class="comic-cutin-text" id="comic-cutin-text"></div>
        <div class="comic-cutin-sub" id="comic-cutin-sub"></div>
      </div>
    `;
    this.parent.appendChild(this.el);

    this.canvas = /** @type {HTMLCanvasElement} */ (this.el.querySelector('.comic-cutin-canvas'));
    this.elSfx = /** @type {HTMLElement} */ (this.el.querySelector('#comic-cutin-sfx'));
    this.elKicker = /** @type {HTMLElement} */ (this.el.querySelector('#comic-cutin-kicker'));
    this.elText = /** @type {HTMLElement} */ (this.el.querySelector('#comic-cutin-text'));
    this.elSub = /** @type {HTMLElement} */ (this.el.querySelector('#comic-cutin-sub'));
  }

  /** @param {import('./comic-data.js').ComicCutInSpec} spec */
  trigger(spec) {
    this.ttl = spec.duration || 5.0;
    this.animT = 0;
    this._focus = spec.focusTarget || 'bunker';
    this._gesture = spec.gesture || 'speak';
    this.el.classList.toggle('style-alert', spec.style === 'alert');
    this.elKicker.textContent = spec.kicker;
    this.elText.textContent = `“${spec.text}”`;
    this.elSub.textContent = spec.sub || '';
    this.elSfx.textContent = spec.sfx || '';
    this._paintArt();
    this.el.classList.add('visible');
  }

  clear() {
    this.ttl = 0;
    this.el.classList.remove('visible');
  }

  _paintArt() {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    this.layers.paintLayeredCutIn(ctx, this.canvas.width, this.canvas.height, this._focus, this._gesture, this.animT);
  }

  /** @param {number} dt */
  update(dt) {
    if (this.ttl <= 0) return;
    this.ttl -= dt;
    this.animT += dt;
    if (this.ttl <= 0) {
      this.el.classList.remove('visible');
      return;
    }
    this._paintArt();
  }
}
