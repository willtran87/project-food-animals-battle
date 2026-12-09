// @ts-check
/**
 * High-Resolution Pixel-Art `WILD HARVEST` Emblem Loader & Specular Glint Animator (`src/ui/title-logo.js`).
 * Renders the bespoke `logo-wild-harvest.png` 32-bit arcade emblem (sculpted gold bevels, 3D obsidian
 * extrusion, and flanking wheat & mint-leaf flourishes) at crisp nearest-neighbor resolution and sweeps
 * a periodic pixel-stepped specular highlight across the metallic gold letter faces.
 */

export class PixelLogoEmblem {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ready = false;
    this.w = 616;
    this.h = 134;
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    /** @type {HTMLCanvasElement | null} */
    this.baseCanvas = null;
    /** @type {Uint8Array | null} */
    this.goldMask = null;

    const img = new Image();
    img.decoding = 'async';
    img.src = './splash/logo-wild-harvest.png';
    img
      .decode()
      .then(() => this._init(img))
      .catch(() => {
        img.onload = () => this._init(img);
      });
  }

  /** @param {HTMLImageElement} img */
  _init(img) {
    // 2x downsample from 1232x267 gives razor-sharp 1:1 native pixel-art clusters
    const W = Math.max(64, Math.round(img.naturalWidth * 0.5));
    const H = Math.max(24, Math.round(img.naturalHeight * 0.5));
    this.w = W;
    this.h = H;
    this.canvas.width = W;
    this.canvas.height = H;

    const base = document.createElement('canvas');
    base.width = W;
    base.height = H;
    const bctx = base.getContext('2d');
    if (!bctx) return;
    bctx.imageSmoothingEnabled = false;
    bctx.clearRect(0, 0, W, H);
    bctx.drawImage(img, 0, 0, W, H);

    const data = bctx.getImageData(0, 0, W, H).data;
    const mask = new Uint8Array(W * H);
    for (let i = 0, p = 0; i < W * H; i++, p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const a = data[p + 3];
      // Strictly tag warm metallic gold letter-face pixels (excludes dark extrusion & green mint leaves)
      if (a > 200 && r > 175 && g > 105 && r > b + 55 && g >= b) {
        mask[i] = 1;
      }
    }

    this.baseCanvas = base;
    this.goldMask = mask;
    this.ready = true;
    this.render(0);
  }

  /** @param {number} t */
  render(t) {
    if (!this.ready || !this.ctx || !this.baseCanvas || !this.goldMask) return;
    const ctx = this.ctx;
    const W = this.w;
    const H = this.h;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(this.baseCanvas, 0, 0);

    const cycle = (t % 4.6) / 1.15;
    if (cycle > 1) return;

    const sweepCenter = -40 + cycle * (W + 90);
    const mask = this.goldMask;
    // Step on 2px pixel-art blocks so the specular sheen stays faithful to the pixel grid
    for (let y = 4; y < H - 4; y += 2) {
      const rowOff = y * W;
      for (let x = 8; x < W - 8; x += 2) {
        if (!mask[rowOff + x]) continue;
        const dist = Math.abs(x + y * 0.5 - sweepCenter);
        if (dist < 11) {
          ctx.fillStyle = dist < 4 ? 'rgba(255, 255, 245, 0.72)' : 'rgba(255, 238, 170, 0.34)';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
  }
}
