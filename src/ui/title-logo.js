// @ts-check
/**
 * High-Resolution Static Pixel-Art `OFF THE MENU` Emblem Loader (`src/ui/title-logo.js`).
 * Renders `logo-off-the-menu.png` (seared-gold slab lettering with 3-claw slashes on a dark cast-iron
 * & antique-brass menu plaque gripped by kaiju claws alongside savory & cryo food crests) once at crisp
 * nearest-neighbor `624x147` native pixel-art resolution with zero deformation or per-frame redraws.
 */

export class PixelLogoEmblem {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ready = false;
    this.settled = false;
    this.w = 624;
    this.h = 147;
    this.canvas.width = this.w;
    this.canvas.height = this.h;

    const img = new Image();
    img.decoding = 'async';
    img.onerror = () => {
      this.settled = true;
    };
    img.src = './splash/logo-off-the-menu.png';
    img
      .decode()
      .then(() => this._init(img))
      .catch(() => {
        img.onload = () => this._init(img);
      });
  }

  /** @param {HTMLImageElement} img */
  _init(img) {
    const W = Math.max(64, Math.round(img.naturalWidth * 0.5));
    const H = Math.max(24, Math.round(img.naturalHeight * 0.5));
    this.w = W;
    this.h = H;
    this.canvas.width = W;
    this.canvas.height = H;

    if (!this.ctx) {
      this.settled = true;
      return;
    }
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, W, H);
    this.ctx.drawImage(img, 0, 0, W, H);
    this.ready = true;
    this.settled = true;
  }

  /** @param {number} _t */
  render(_t) {}
}
