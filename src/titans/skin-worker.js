// @ts-check
/** Off-thread hide baking (`src/titans/skin-worker.js`): one job in, one set of transferable arrays out. */
import { bakeSkin } from './skin-bake.js';

const scope = /** @type {any} */ (globalThis);
scope.onmessage = (/** @type {MessageEvent<import('./skin-bake.js').SkinJob>} */ e) => {
  const out = bakeSkin(e.data);
  scope.postMessage(out, Object.values(out).map((a) => a.buffer));
};
