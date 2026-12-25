// @ts-check
/**
 * Cold Open film boot, skip, replay & fallback checks (`tests/cold-open.browser.mjs`).
 * Prefers installed Chrome, because Playwright's own Chromium may lack the H.264 decoder. Without a decoder the
 * playback cases are reported as skipped and only the "straight to the Title Menu" fallbacks are verified.
 */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { launchTestBrowser, startDistServer, waitForFn } from './test-build-helper.mjs';

const shotDir = process.env.KB_SHOT_DIR || '';
const srv = await startDistServer(shotDir);
const base = `http://127.0.0.1:${srv.port}/`;
const FILM = '**/*.mp4';

const args = ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist'];
const browser =
  process.platform === 'win32' && !process.env.CI
    ? await chromium.launch({ headless: true, channel: 'chrome', args }).catch(async () => (await launchTestBrowser()).browser)
    : (await launchTestBrowser()).browser;

/**
 * Open the game the way a person's browser would (not flagged as automated).
 * @param {{ query?: string, automated?: boolean, reducedMotion?: 'reduce', film?: 'ok' | 'missing' | 'stalled', init?: () => void }} [o]
 */
async function visit(o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: o.reducedMotion });
  if (!o.automated) await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  if (o.init) await ctx.addInitScript(o.init);
  const page = await ctx.newPage();
  /** @type {string[]} */
  const errors = [];
  let filmRequests = 0;
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route(FILM, (route) => {
    filmRequests++;
    if (o.film === 'missing') return route.fulfill({ status: 404, body: '' });
    if (o.film === 'stalled') return undefined; // never answered
    return route.continue();
  });
  await page.goto(base + (o.query || ''), { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await waitForFn(page, () => Boolean(/** @type {any} */ (window).__battle?.game?.coldOpen));
  return { ctx, page, errors, requests: () => filmRequests };
}

/** @param {import('playwright').Page} page */
const state = (page) =>
  page.evaluate(() => {
    const g = /** @type {any} */ (window).__battle.game;
    const v = /** @type {HTMLVideoElement | null} */ (document.querySelector('#cold-open video'));
    return {
      phase: g.coldOpen.phase,
      active: g.coldOpen.active,
      titleOpen: g.titleMenu.isOpen,
      campaign: Boolean(g.campaign?.active),
      on: document.activeElement?.closest('#cold-open button')?.className ?? '',
      time: v?.currentTime ?? -1,
      muted: v?.muted ?? null,
      audio: g.audio.ctx?.state ?? 'none',
      layers: document.querySelectorAll('#cold-open').length,
    };
  });

/** @param {import('playwright').Page} page @param {string} phase @param {number} [ms] */
const phaseIs = (page, phase, ms = 60_000) =>
  waitForFn(page, (p) => /** @type {any} */ (window).__battle.game.coldOpen.phase === p, phase, ms);
/** @param {import('playwright').Page} page */
const curtainGone = (page) => waitForFn(page, () => !document.getElementById('boot-curtain'));
/** @param {import('playwright').Page} page @param {number} t */
const playedPast = (page, t) =>
  waitForFn(page, (s) => (/** @type {any} */ (document.querySelector('#cold-open video'))?.currentTime ?? 0) > s, t, 20_000);
/** @param {import('playwright').Page} page @param {string} name */
const shot = (page, name) => (shotDir ? page.screenshot({ path: join(shotDir, `cold-open-${name}.png`) }) : null);

const probe = await browser.newPage();
const canDecode = await probe.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"') !== '');
await probe.close();

/** The film is still running after what was just done. @param {import('playwright').Page} page @param {string} why */
async function stillPlaying(page, why) {
  const t = (await state(page)).time;
  await playedPast(page, t + 0.3);
  assert.equal((await state(page)).phase, 'playing', why);
}
/** The middle of something on the page, once it holds still inside the window. @param {import('playwright').Page} page @param {string} sel */
async function middle(page, sel) {
  await waitForFn(
    page,
    (q) => {
      const r = document.querySelector(q)?.getBoundingClientRect();
      return Boolean(r?.height && r.bottom <= innerHeight);
    },
    sel,
  );
  return page.evaluate((q) => {
    const r = /** @type {HTMLElement} */ (document.querySelector(q)).getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, sel);
}

/** @type {Record<string, () => Promise<void>>} */
const playback = {
  'every load: start or skip, and only skip ends the film': async () => {
    const { ctx, page, errors } = await visit();
    await phaseIs(page, 'gate');
    await curtainGone(page);
    await shot(page, '1-gate');
    assert.deepEqual([await page.locator('.cold-open-start').isVisible(), await page.locator('.cold-open-skip').isVisible()], [true, true]);
    for (const key of ['Shift', 'KeyX']) await page.keyboard.press(key);
    await page.mouse.click(60, 60);
    const gate = await state(page);
    assert.deepEqual([gate.phase, gate.time, gate.on], ['gate', 0, 'cold-open-start'], 'only the two buttons do something');
    await page.keyboard.press('Enter');
    await playedPast(page, 1.2);
    await shot(page, '2-film');
    const mid = await state(page);
    assert.equal(mid.muted, false, 'plays with sound');
    assert.equal(mid.active, true);
    assert.notEqual(mid.audio, 'running', 'game score is held');
    assert.equal(await page.locator('.cold-open-start').isVisible(), false);
    assert.equal(await page.locator('.cold-open-skip').isVisible(), true, 'skip stays on screen');
    for (const key of ['Enter', 'Space', 'KeyX', 'KeyR']) await page.keyboard.press(key);
    await page.mouse.dblclick(640, 360);
    await page.mouse.click(200, 650);
    await stillPlaying(page, 'keys and clicks on the picture must not skip');
    await page.click('.cold-open-skip');
    await phaseIs(page, 'idle');
    const end = await state(page);
    assert.deepEqual([end.titleOpen, end.campaign, end.layers], [true, false, 0], 'skip lands on the title only');
    await page.waitForTimeout(400);
    await shot(page, '3-title');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForFn(page, () => Boolean(/** @type {any} */ (window).__battle?.game?.coldOpen));
    await phaseIs(page, 'gate');
    await curtainGone(page);
    await page.click('.cold-open-skip');
    await phaseIs(page, 'idle');
    assert.deepEqual([(await state(page)).titleOpen, errors], [true, []], 'the choice comes back on the next load');
    await ctx.close();
  },
  'keyboard: arrows choose, Escape skips, a picked skip button lets go again': async () => {
    const { ctx, page } = await visit();
    await phaseIs(page, 'gate');
    await page.keyboard.press('ArrowRight');
    assert.equal((await state(page)).on, 'cold-open-skip');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Space');
    await playedPast(page, 0.5);
    await page.keyboard.press('Tab');
    assert.equal((await state(page)).on, 'cold-open-skip');
    await waitForFn(page, () => !document.activeElement?.closest('button'), undefined, 9000);
    await page.keyboard.press('Enter');
    await stillPlaying(page, 'Enter must not skip once the button has dimmed');
    await page.keyboard.press('Escape');
    await phaseIs(page, 'idle');
    await page.keyboard.press('KeyF');
    await phaseIs(page, 'playing');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await phaseIs(page, 'idle');
    assert.equal((await state(page)).titleOpen, true);
    await ctx.close();
  },
  'mouse: double clicks on start and on skip never press what lies beneath': async () => {
    const { ctx, page } = await visit({ query: '?coldopen=1' });
    await phaseIs(page, 'gate');
    await curtainGone(page);
    const story = await middle(page, '#title-btn-start');
    const start = await middle(page, '.cold-open-start');
    await page.mouse.dblclick(start.x, start.y);
    await playedPast(page, 1);
    await page.mouse.click(story.x - 60, story.y);
    await stillPlaying(page, 'a click where the title has its start button must not skip');
    const skip = await middle(page, '.cold-open-skip');
    await page.mouse.dblclick(skip.x, skip.y, { delay: 60 });
    await phaseIs(page, 'idle');
    await page.waitForTimeout(300);
    const s = await state(page);
    assert.deepEqual([s.titleOpen, s.campaign], [true, false]);
    await ctx.close();
  },
  'controller: A starts, only B or the picked skip button skips, and a held button does not start a match': async () => {
    const { ctx, page } = await visit({
      init: () => {
        const pad = { index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
        /** @type {any} */ (window).__pad = pad;
        navigator.getGamepads = () => /** @type {any} */ ([pad]);
      },
    });
    /** Hold or let go, for long enough to be seen. @param {number} button @param {boolean} down */
    const hold = (button, down) =>
      page.evaluate(
        async ([b, d]) => {
          /** @type {any} */ (window).__pad.buttons[Number(b)].pressed = d;
          for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        },
        [button, down],
      );
    /** @param {number} button */
    const tap = async (button) => {
      await hold(button, true);
      await hold(button, false);
    };
    await phaseIs(page, 'gate');
    await hold(2, false);
    await tap(2);
    assert.equal((await state(page)).phase, 'gate');
    await tap(0);
    await playedPast(page, 0.5);
    for (const button of [0, 2, 3, 9]) await tap(button);
    await stillPlaying(page, 'other buttons must not skip');
    await tap(1);
    await phaseIs(page, 'idle');
    assert.equal((await state(page)).titleOpen, true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForFn(page, () => Boolean(/** @type {any} */ (window).__battle?.game?.coldOpen));
    await phaseIs(page, 'gate');
    await hold(15, false);
    await tap(15);
    await hold(0, true);
    await phaseIs(page, 'idle');
    await page.waitForTimeout(400);
    assert.deepEqual([(await state(page)).titleOpen, (await state(page)).campaign], [true, false], 'held button is ignored');
    await ctx.close();
  },
  'replay button plays again and the ending hands over to the title': async () => {
    const { ctx, page, errors } = await visit({ query: '?coldopen=0' });
    await curtainGone(page);
    await page.click('[data-tact="film"]');
    await playedPast(page, 0.6);
    const mid = await state(page);
    assert.deepEqual([mid.phase, mid.muted], ['playing', false]);
    await page.evaluate(() => {
      const v = /** @type {HTMLVideoElement} */ (document.querySelector('#cold-open video'));
      v.currentTime = v.duration - 1.5;
    });
    await phaseIs(page, 'leaving', 20_000);
    await page.waitForTimeout(450);
    await shot(page, '4-handover');
    await phaseIs(page, 'idle');
    assert.equal((await state(page)).titleOpen, true);
    await page.keyboard.press('KeyF');
    await phaseIs(page, 'playing');
    assert.deepEqual(errors, []);
    await ctx.close();
  },
  'muted game plays the film muted, and reduced motion still gets the choice': async () => {
    const { ctx, page } = await visit({ query: '?mute=1', reducedMotion: 'reduce' });
    await phaseIs(page, 'gate');
    await page.keyboard.press('Space');
    await playedPast(page, 0.3);
    assert.equal((await state(page)).muted, true);
    await ctx.close();
  },
};

/** @type {Record<string, () => Promise<void>>} */
const fallback = {
  'missing film: straight to the title': async () => {
    const { ctx, page, errors } = await visit({ film: 'missing' });
    await curtainGone(page);
    const s = await state(page);
    assert.deepEqual([s.phase, s.titleOpen, s.layers], ['idle', true, 0]);
    assert.deepEqual(errors, []);
    await ctx.close();
  },
  'unanswered download: the choice appears all the same, and the title follows a start that leads nowhere': async () => {
    const { ctx, page } = await visit({ film: 'stalled' });
    await phaseIs(page, 'loading');
    const t0 = Date.now();
    await phaseIs(page, 'gate');
    const waited = Date.now() - t0;
    assert.ok(waited < 5000, `waited ${waited} ms`);
    await curtainGone(page);
    await page.click('.cold-open-start');
    assert.deepEqual([(await state(page)).phase, await page.locator('.cold-open-skip').isVisible()], ['playing', true]);
    await phaseIs(page, 'idle', 25_000);
    assert.equal((await state(page)).titleOpen, true);
    await ctx.close();
  },
  'automation is never offered the film and does not download it': async () => {
    const { ctx, page, requests } = await visit({ automated: true, query: '?title=1' });
    await curtainGone(page);
    await page.waitForTimeout(300);
    assert.deepEqual([(await state(page)).phase, requests()], ['idle', 0]);
    await ctx.close();
  },
};

/** @type {string[]} */
const failures = [];
/** @param {[string, () => Promise<void>][]} cases @param {number} width */
async function run(cases, width) {
  const queue = [...cases];
  const lane = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      const t0 = Date.now();
      try {
        await c[1]();
        console.log(`[cold-open] ok    ${c[0]} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
      } catch (err) {
        failures.push(c[0]);
        console.error(`[cold-open] FAIL  ${c[0]}\n${err instanceof Error ? err.message : err}`);
      }
    }
  };
  await Promise.all(Array.from({ length: width }, lane));
}

if (!canDecode) console.log(`[cold-open] SKIPPED ${Object.keys(playback).length} playback cases: this browser cannot decode H.264`);
await run([...(canDecode ? Object.entries(playback) : []), ...Object.entries(fallback)], 3);
await browser.close();
srv.close();
if (failures.length) {
  console.error(`Cold Open checks failed: ${failures.length}`);
  process.exit(1);
}
console.log('PASS: Cold Open film boot, skip, replay & fallback checks');
