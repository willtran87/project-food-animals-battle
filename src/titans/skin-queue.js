// @ts-check
/**
 * Hide Bake Queue (`src/titans/skin-queue.js`).
 * In the browser every titan hide bakes in its own short-lived worker while boot carries on; without workers (Node tests, or a
 * worker that fails to start) it bakes on the spot. Shader warm-up calls `settleSkins` / `flushSkins` before it compiles.
 */
import { bakeSkin } from './skin-bake.js';

/** @typedef {{ finish: (a?: import('./skin-bake.js').SkinArrays) => void, done: Promise<void> }} PendingSkin */
/** @type {Set<PendingSkin>} */
const pending = new Set();

/** @param {import('./skin-bake.js').SkinJob} job @param {(a: import('./skin-bake.js').SkinArrays) => void} apply */
export function queueSkin(job, apply) {
  /** @type {Worker | null} */
  let worker = null;
  try {
    if (typeof Worker !== 'undefined') worker = new Worker(new URL('./skin-worker.js', import.meta.url), { type: 'module' });
  } catch {
    worker = null;
  }
  if (!worker) {
    apply(bakeSkin(job));
    return;
  }
  const w = worker;
  let resolve = () => {};
  /** @type {PendingSkin} */
  const entry = {
    done: new Promise((r) => {
      resolve = () => r();
    }),
    finish: (a) => {
      if (!pending.delete(entry)) return;
      w.terminate();
      apply(a ?? bakeSkin(job));
      resolve();
    },
  };
  pending.add(entry);
  w.onmessage = (e) => entry.finish(e.data);
  w.onerror = () => entry.finish();
  w.postMessage(job);
}

/** Resolves once every queued hide is on its mesh. */
export async function settleSkins() {
  await Promise.all([...pending].map((p) => p.done));
}

/** Finish every outstanding hide right now on this thread (a battle is starting before the workers are done). */
export function flushSkins() {
  for (const p of [...pending]) p.finish();
}
