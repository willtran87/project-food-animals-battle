// @ts-check
/**
 * Title screen composition fit (`src/ui/title-fit.js`).
 * City, sky, titans and menus are laid out once, for a 1920x1080 window, and scaled as one picture. Any other window
 * shows that same picture: spare width reveals more city at the sides, spare height more sky above.
 */

/** The stage at 1920x1080. Its lowest `sunk` pixels lie behind the counter; `horizon` is a fraction of its height. */
export const FRAME = { w: 1920, h: 980, sunk: 98, horizon: 0.465 };

/** Scene areas narrower than this (width / height) are upright phones, which get their own arrangement. */
export const TALL_BELOW = 1.05;

/**
 * @param {number} W window width
 * @param {number} H window height
 * @param {number} counterH height of the menu counter, 0 while the menu is hidden
 */
export function fitTitleStage(W, H, counterH) {
  const unit = Math.min(W / 1920, H / 1080);
  if (W < (H - counterH) * TALL_BELOW) {
    const bottom = Math.max(0, (counterH - H * 0.112) / 0.888);
    return { tall: true, unit, w: W, h: H - bottom, bottom, padX: 0, padTop: 0, skyZoom: 1 };
  }
  const sunk = counterH > 0 ? FRAME.sunk : 0;
  const s = Math.min(W / FRAME.w, (H - counterH) / (FRAME.h - sunk));
  const w = FRAME.w * s;
  const h = FRAME.h * s;
  const bottom = counterH - sunk * s;
  const padTop = Math.max(0, H - bottom - h);
  const overHorizon = h * FRAME.horizon;
  return {
    tall: false,
    unit,
    w,
    h,
    bottom,
    padX: Math.max(0, (W - w) / 2),
    padTop,
    // The sky grows from the horizon, so the sunset stays behind the bridge while it fills the window
    skyZoom: Math.max(1, W / w, (overHorizon + padTop) / overHorizon),
  };
}
