// @ts-check
/**
 * What a single game step may cost (`tests/step-checks.mjs`), used by the smoke test.
 */
import assert from 'node:assert/strict';
import { waitForFn } from './test-build-helper.mjs';

/** The longest a step may take, in ms */
export const STEP_BUDGET_MS = 50;
export const PLAYS = 3;

/**
 * Switch to a titan, which starts a new fight, throw a heavy blow and time every step. Nothing is drawn meanwhile:
 * without a graphics card one picture keeps every processor core busy for seconds, and the steps would have to wait.
 * @param {import('playwright').Page} page @param {string} id @param {number} steps
 * @returns {Promise<{ ms: number, step: number }>} the slowest step
 */
export function slowestStep(page, id, steps) {
  return page.evaluate(
    ([titan, n]) => {
      const B = /** @type {any} */ (window).__battle;
      B.game.selectPlayerTitan(titan);
      B.game.input.inject({ action: 'heavy' });
      // Reading a pixel back waits until everything asked for so far has been drawn
      const gl = B.game.pixel.renderer.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      const slowest = { ms: 0, step: 0 };
      for (let step = 0; step < Number(n); step++) {
        const t0 = performance.now();
        B.step(1 / 60, 1, false);
        const ms = performance.now() - t0;
        if (ms > slowest.ms) Object.assign(slowest, { ms, step });
      }
      return slowest;
    },
    [id, steps],
  );
}

/**
 * A step that is always too slow goes over the budget in every play. One that only had to wait for a busy computer
 * does not, and a shared test machine makes some step out of hundreds wait nearly every time.
 * @param {string} name @param {{ ms: number, step: number }[]} plays the slowest step of each play
 */
export function assertWithinBudget(name, plays) {
  const list = plays.map((p) => `${p.ms.toFixed(1)} ms (step ${p.step})`).join(', ');
  console.log(`[smoke] ${name}, slowest step of each play: ${list}`);
  assert.equal(plays.length, PLAYS);
  assert.ok(plays.some((p) => p.ms < STEP_BUDGET_MS), `${name}: a step went over the ${STEP_BUDGET_MS} ms budget in every play: ${list}`);
}

/**
 * Asking for the place or size of anything on the page makes the browser lay all of it out again there and then.
 * @param {import('playwright').Browser} browser @param {string} url
 */
export async function assertNoLayoutInStep(browser, url) {
  const duel = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  duel.setDefaultTimeout(120_000);
  await duel.goto(`${url}&autostart=1&coldopen=0`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await waitForFn(duel, () => Boolean(/** @type {any} */ (window).__battle?.game && !document.getElementById('boot-curtain')));
  const asked = await duel.evaluate(async () => {
    const B = /** @type {any} */ (window).__battle;
    B.hold(true);
    let inStep = false;
    let between = 0;
    /** @type {string[]} */
    const during = [];
    const note = (/** @type {string} */ what) => {
      if (inStep) during.push(`${what} ${new Error().stack?.split('\n').slice(3, 5).join(' ').replace(/\s+/g, ' ')}`);
      else between++;
    };
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      note('getBoundingClientRect');
      return rect.call(this);
    };
    for (const name of ['offsetWidth', 'offsetHeight']) {
      const own = /** @type {PropertyDescriptor} */ (Object.getOwnPropertyDescriptor(HTMLElement.prototype, name));
      Object.defineProperty(HTMLElement.prototype, name, {
        ...own,
        get() {
          note(name);
          return own.get?.call(this);
        },
      });
    }
    for (const id of ['yogurt_yeti', 'sandwich_tortoise']) {
      B.selectTitan(id);
      B.game.input.inject({ action: 'heavy' });
      for (let i = 0; i < 12; i++) {
        inStep = true;
        B.step(1 / 60, 4, false);
        inStep = false;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
    }
    return { during, between };
  });
  assert.deepEqual(asked.during, [], 'A step must not ask the browser for the place or size of anything');
  assert.ok(asked.between > 0, 'Panels and labels must still be measured, between the steps');
  await duel.close();
}
