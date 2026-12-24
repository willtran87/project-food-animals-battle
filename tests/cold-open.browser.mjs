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
const SEEN = 'wild-harvest-cold-open-v1';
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
  page.evaluate((key) => {
    const g = /** @type {any} */ (window).__battle.game;
    const v = /** @type {HTMLVideoElement | null} */ (document.querySelector('#cold-open video'));
    return {
      phase: g.coldOpen.phase,
      active: g.coldOpen.active,
      titleOpen: g.titleMenu.isOpen,
      campaign: Boolean(g.campaign?.active),
      seen: localStorage.getItem(key),
      time: v?.currentTime ?? -1,
      muted: v?.muted ?? null,
      audio: g.audio.ctx?.state ?? 'none',
      layers: document.querySelectorAll('#cold-open').length,
    };
  }, SEEN);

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

/** @type {Record<string, () => Promise<void>>} */
const playback = {
  'first visit: symbol, film with sound, key skips, not shown again': async () => {
    const { ctx, page, errors } = await visit();
    await phaseIs(page, 'gate');
    await curtainGone(page);
    await shot(page, '1-gate');
    assert.equal((await state(page)).time, 0, 'film waits for a press');
    await page.keyboard.press('Shift');
    assert.equal((await state(page)).phase, 'gate', 'modifier keys do not start it');
    await page.keyboard.press('Enter');
    await playedPast(page, 1.2);
    await shot(page, '2-film');
    const mid = await state(page);
    assert.equal(mid.muted, false, 'plays with sound');
    assert.equal(mid.active, true);
    assert.notEqual(mid.audio, 'running', 'game score is held');
    await page.keyboard.press('Enter');
    await phaseIs(page, 'idle');
    const end = await state(page);
    assert.deepEqual([end.titleOpen, end.campaign, end.seen, end.layers], [true, false, '1', 0], 'skip lands on the title only');
    await page.waitForTimeout(400);
    await shot(page, '3-title');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForFn(page, () => Boolean(/** @type {any} */ (window).__battle?.game?.coldOpen));
    await curtainGone(page);
    assert.equal((await state(page)).phase, 'idle', 'second visit goes straight to the title');
    assert.deepEqual(errors, []);
    await ctx.close();
  },
  'escape at the symbol goes to the title': async () => {
    const { ctx, page } = await visit();
    await phaseIs(page, 'gate');
    await page.keyboard.press('Escape');
    await phaseIs(page, 'idle');
    const s = await state(page);
    assert.deepEqual([s.titleOpen, s.seen], [true, '1']);
    await ctx.close();
  },
  'mouse: double click starts without skipping, a skip never presses the menu beneath': async () => {
    const { ctx, page } = await visit({ query: '?coldopen=1' });
    await phaseIs(page, 'gate');
    await curtainGone(page);
    // Behind the film the button is still sliding up from below the screen; read early, its place would be off the page
    await waitForFn(page, () => {
      const r = document.querySelector('#title-btn-start')?.getBoundingClientRect();
      return Boolean(r?.height && r.bottom <= innerHeight);
    });
    const play = await page.evaluate(() => {
      const r = /** @type {HTMLElement} */ (document.querySelector('#title-btn-start')).getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    await page.mouse.dblclick(play.x, play.y);
    await playedPast(page, 1);
    assert.equal((await state(page)).phase, 'playing');
    await page.mouse.click(play.x, play.y);
    await phaseIs(page, 'idle');
    await page.waitForTimeout(300);
    const s = await state(page);
    assert.deepEqual([s.titleOpen, s.campaign], [true, false]);
    await ctx.close();
  },
  'controller: starts and skips, and the held button does not start a match': async () => {
    const { ctx, page } = await visit({
      init: () => {
        const pad = { index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
        /** @type {any} */ (window).__pad = pad;
        navigator.getGamepads = () => /** @type {any} */ ([pad]);
      },
    });
    /** @param {boolean} down */
    const pressA = (down) => page.evaluate((d) => void (/** @type {any} */ (window).__pad.buttons[0].pressed = d), down);
    await phaseIs(page, 'gate');
    await page.waitForTimeout(150);
    await pressA(true);
    await playedPast(page, 1);
    await pressA(false);
    await page.waitForTimeout(150);
    await pressA(true);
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
  'muted game plays the film muted': async () => {
    const { ctx, page } = await visit({ query: '?coldopen=1&mute=1' });
    await phaseIs(page, 'gate');
    await page.keyboard.press('Space');
    await playedPast(page, 0.3);
    assert.equal((await state(page)).muted, true);
    await ctx.close();
  },
};

/** @type {Record<string, () => Promise<void>>} */
const fallback = {
  'missing film: straight to the title, offered again next time': async () => {
    const { ctx, page, errors } = await visit({ film: 'missing' });
    await curtainGone(page);
    const s = await state(page);
    assert.deepEqual([s.phase, s.titleOpen, s.seen, s.layers], ['idle', true, null, 0]);
    assert.deepEqual(errors, []);
    await ctx.close();
  },
  'unanswered download: title appears within the time limit': async () => {
    const { ctx, page } = await visit({ film: 'stalled' });
    await phaseIs(page, 'loading');
    const t0 = Date.now();
    await phaseIs(page, 'idle', 9000);
    await curtainGone(page);
    const waited = Date.now() - t0;
    assert.ok(waited < 7000, `waited ${waited} ms`);
    assert.equal((await state(page)).titleOpen, true);
    await ctx.close();
  },
  'reduced motion and automation never auto-play or download it': async () => {
    for (const o of [{ reducedMotion: /** @type {const} */ ('reduce') }, { automated: true }]) {
      const { ctx, page, requests } = await visit({ ...o, query: '?title=1' });
      await curtainGone(page);
      await page.waitForTimeout(300);
      assert.deepEqual([(await state(page)).phase, requests()], ['idle', 0]);
      await ctx.close();
    }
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
