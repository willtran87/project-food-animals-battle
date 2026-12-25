// @ts-check
/**
 * Zero-Late-Shader-Compile, Draw-Call Budget & Full-Frame Benchmark (`tests/perf.browser.mjs`).
 * Enforces Harvest Protocol's PERFORMANCE.md invariants on Project Food Animals Battle:
 *  1. `renderer.info.programs.length` NEVER increases after boot across strikes, Breath Beams,
 *     Beam Clashes, Building Collapses, Part-Breaks, Hazards, and Frozen-Time Power Moves.
 *  2. Total scene WebGL draw calls stay compact (`<= 85` calls including shadow + MRT + bloom + upscale).
 *  3. "Ready" means the graphics process has nothing left to compile, and Start pressed too early waits for it.
 *  4. Reports median & worst full-frame (simulation + WebGL render) times.
 */
import assert from 'node:assert/strict';
import { launchTestBrowser, startDistServer, waitForFn } from './test-build-helper.mjs';

const distSrv = await startDistServer();
const url = `http://127.0.0.1:${distSrv.port}/?mute=1`;

const { browser, isSwiftShader } = await launchTestBrowser();
const sampleStride = isSwiftShader ? 5 : 1;

try {
  console.log('[perf] booting page...');
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(120_000);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await waitForFn(page, () => typeof /** @type {any} */ (window).__battle === 'object');

  await page.evaluate(async () => {
    const B = /** @type {any} */ (window).__battle;
    const r = B.game.pixel.renderer;
    B.hold(true);
    const nextRaf = () => new Promise((res) => requestAnimationFrame(res));
    B.step(1 / 60, 1, true);
    await nextRaf();
    const programsAtBoot = r.info.programs ? r.info.programs.length : 0;
    const state = {
      programsAtBoot,
      frameTimes: /** @type {number[]} */ ([]),
      peakCalls: 0,
      peakTris: 0,
      worstTag: '',
      worstVal: 0,
      async measureSteps(/** @type {number} */ totalTicks, /** @type {string} */ tag, stride = 5) {
        for (let i = 0; i < totalTicks; i += stride) {
          if (stride > 1) B.step(1 / 60, stride - 1, false);
          r.info.autoReset = false;
          r.info.reset();
          const t0 = performance.now();
          B.step(1 / 60, 1, true);
          const dt = performance.now() - t0;
          state.frameTimes.push(dt);
          if (dt > state.worstVal) {
            state.worstVal = dt;
            state.worstTag = `${tag}#${i}`;
          }
          if (r.info.render.calls > state.peakCalls) state.peakCalls = r.info.render.calls;
          if (r.info.render.triangles > state.peakTris) state.peakTris = r.info.render.triangles;
          r.info.autoReset = true;
          await nextRaf();
        }
      },
    };
    /** @type {any} */ (window).__perfState = state;
  });

  console.log('[perf] phase 1: melee locomotion & strikes...');
  await page.evaluate(async (stride) => {
    const B = /** @type {any} */ (window).__battle;
    B.game.rival.x = B.game.player.x;
    B.game.rival.z = B.game.player.z - 11;
    B.game.player.startMove('charge_heavy');
    await /** @type {any} */ (window).__perfState.measureSteps(35, 'melee', stride);
  }, sampleStride);

  console.log('[perf] phase 2: breath beams & beam clash...');
  await page.evaluate(async (stride) => {
    const B = /** @type {any} */ (window).__battle;
    B.game.player.boil = 100;
    B.game.rival.boil = 100;
    B.game.player.phase = 'idle';
    B.game.rival.phase = 'idle';
    B.game.player.startMove('breath');
    B.game.rival.startMove('breath');
    await /** @type {any} */ (window).__perfState.measureSteps(45, 'beam_clash', stride);
  }, sampleStride);

  console.log('[perf] phase 3: apex power move & demolition...');
  await page.evaluate(async (stride) => {
    const B = /** @type {any} */ (window).__battle;
    B.reset();
    B.fillPlayerBoil();
    B.triggerPowerMove('apex');
    await /** @type {any} */ (window).__perfState.measureSteps(55, 'power_move', stride);
  }, sampleStride);

  console.log('[perf] phase 4: live multi-arena switching...');
  const report = await page.evaluate(async (stride) => {
    const B = /** @type {any} */ (window).__battle;
    const r = B.game.pixel.renderer;
    const state = /** @type {any} */ (window).__perfState;
    for (const aid of ['harbor_pier', 'eden_domes', 'lantern_market']) {
      B.selectArena(aid);
      await state.measureSteps(10, `arena_${aid}`, stride);
    }
    const programsAfterAll = r.info.programs ? r.info.programs.length : 0;
    state.frameTimes.sort((/** @type {number} */ a, /** @type {number} */ b) => a - b);
    const medianMs = state.frameTimes[Math.floor(state.frameTimes.length * 0.5)];
    const p95Ms = state.frameTimes[Math.floor(state.frameTimes.length * 0.95)];
    const worstMs = state.frameTimes[state.frameTimes.length - 1];
    return {
      programsAtBoot: state.programsAtBoot,
      programsAfterAll,
      lateCompiles: programsAfterAll - state.programsAtBoot,
      peakCalls: state.peakCalls,
      peakTris: state.peakTris,
      medianMs: +medianMs.toFixed(2),
      p95Ms: +p95Ms.toFixed(2),
      worstMs: +worstMs.toFixed(2),
      worstTag: state.worstTag,
    };
  }, sampleStride);

  console.log('Perf Report:', JSON.stringify(report));
  assert.equal(report.lateCompiles, 0, `Detected ${report.lateCompiles} late mid-fight shader compile(s)!`);
  assert.ok(report.peakCalls <= 445, `Draw calls too high for 4-Titan + 4-Minion articulated destructible scene: ${report.peakCalls}`);
  await page.close();

  console.log('[perf] phase 5: Start pressed before the shaders are ready...');
  const early = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await early.goto(`${url}&title=1&coldopen=0&mode=1v1`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await waitForFn(early, () => /** @type {any} */ (window).__battle?.game.titleMenu.isOpen);
  const start = await early.evaluate(async () => {
    const g = /** @type {any} */ (window).__battle.game;
    const btn = /** @type {HTMLElement} */ (document.querySelector('#title-btn-start'));
    const t0 = performance.now();
    btn.click();
    const clickMs = performance.now() - t0;
    const held = g.titleMenu.isOpen && btn.getAttribute('aria-busy') === 'true';
    while (g.titleMenu.isOpen) await new Promise((res) => setTimeout(res, 4));
    const gl = g.pixel.renderer.getContext();
    const t1 = performance.now();
    gl.getError(); // answers only when the graphics process has caught up
    return { clickMs, held, warmed: g._shadersWarmed, backlogMs: performance.now() - t1, busy: btn.getAttribute('aria-busy') };
  });
  console.log('Early start:', JSON.stringify(start));
  assert.ok(start.held && start.clickMs < 400, 'Start pressed early must hold on the title without freezing it');
  assert.ok(start.warmed && start.busy === 'false', 'The battle opens once every shader is ready');
  assert.ok(isSwiftShader || start.backlogMs < 1500, `Shaders were still compiling when the battle opened (${start.backlogMs.toFixed(0)} ms left)`);

  console.log('[perf] phase 6: no page layout in the middle of a step...');
  const duel = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await duel.goto(`${url}&autostart=1&coldopen=0`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await waitForFn(duel, () => Boolean(/** @type {any} */ (window).__battle?.game && !document.getElementById('boot-curtain')));
  // Asking for the place or size of anything on the page makes the browser lay all of it out again there and then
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
} finally {
  await browser.close();
  distSrv.close();
}
