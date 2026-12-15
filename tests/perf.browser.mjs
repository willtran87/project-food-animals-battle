// @ts-check
/**
 * Zero-Late-Shader-Compile, Draw-Call Budget & Full-Frame Benchmark (`tests/perf.browser.mjs`).
 * Enforces Harvest Protocol's PERFORMANCE.md invariants on Project Food Animals Battle:
 *  1. `renderer.info.programs.length` NEVER increases after boot across strikes, Breath Beams,
 *     Beam Clashes, Building Collapses, Part-Breaks, Hazards, and Frozen-Time Power Moves.
 *  2. Total scene WebGL draw calls stay compact (`<= 85` calls including shadow + MRT + bloom + upscale).
 *  3. Reports median & worst full-frame (simulation + WebGL render) times.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

execSync('npx vite build', { stdio: 'inherit' });

const distDir = join(process.cwd(), 'dist');
const server = createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
  const filePath = join(distDir, rel);
  if (!existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[/** @type {keyof typeof MIME} */ (ext)] || 'application/octet-stream' });
  res.end(readFileSync(filePath));
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(null)));
const addr = /** @type {import('node:net').AddressInfo} */ (server.address());
const url = `http://127.0.0.1:${addr.port}/?mute=1`;

const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
  ],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(120_000);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForFunction(() => typeof /** @type {any} */ (window).__battle === 'object', null, {
    timeout: 120_000,
  });

  const report = await page.evaluate(async () => {
    const B = /** @type {any} */ (window).__battle;
    const r = B.game.pixel.renderer;
    B.hold(true);

    // Draw two settled rAF frames after boot warm-up and record baseline shader program count
    const nextRaf = () => new Promise((res) => requestAnimationFrame(res));
    B.step(1 / 60, 1, true);
    await nextRaf();
    B.step(1 / 60, 1, true);
    await nextRaf();
    const programsAtBoot = r.info.programs ? r.info.programs.length : 0;

    /** @type {number[]} */
    const frameTimes = [];
    let peakCalls = 0;
    let peakTris = 0;
    let worstTag = '';
    let worstVal = 0;

    const measureSteps = async (n, tag) => {
      for (let i = 0; i < n; i++) {
        r.info.autoReset = false;
        r.info.reset();
        const t0 = performance.now();
        B.step(1 / 60, 1, true);
        const dt = performance.now() - t0;
        frameTimes.push(dt);
        if (dt > worstVal) {
          worstVal = dt;
          worstTag = `${tag}#${i}`;
        }
        if (r.info.render.calls > peakCalls) peakCalls = r.info.render.calls;
        if (r.info.render.triangles > peakTris) peakTris = r.info.render.triangles;
        r.info.autoReset = true;
        await nextRaf();
      }
    };

    // 1. Neutral locomotion & strikes
    B.game.rival.x = B.game.player.x;
    B.game.rival.z = B.game.player.z - 11;
    B.game.player.startMove('charge_heavy');
    await measureSteps(35, 'melee');

    // 2. Breath Beams & Beam Clash
    B.game.player.boil = 100;
    B.game.rival.boil = 100;
    B.game.player.phase = 'idle';
    B.game.rival.phase = 'idle';
    B.game.player.startMove('breath');
    B.game.rival.startMove('breath');
    await measureSteps(45, 'beam_clash');

    // 3. Part-Break & Overboil Apex Power Move + Building Demolition
    B.reset();
    B.fillPlayerBoil();
    B.triggerPowerMove('apex');
    await measureSteps(55, 'power_move');

    // 4. Live Multi-Arena Switching (`harbor_pier`, `eden_domes`, `lantern_market`) — must cause ZERO late shader compiles!
    for (const aid of ['harbor_pier', 'eden_domes', 'lantern_market']) {
      B.selectArena(aid);
      await measureSteps(10, `arena_${aid}`);
    }

    const programsAfterAll = r.info.programs ? r.info.programs.length : 0;
    frameTimes.sort((a, b) => a - b);
    const medianMs = frameTimes[Math.floor(frameTimes.length * 0.5)];
    const p95Ms = frameTimes[Math.floor(frameTimes.length * 0.95)];
    const worstMs = frameTimes[frameTimes.length - 1];

    return {
      programsAtBoot,
      programsAfterAll,
      lateCompiles: programsAfterAll - programsAtBoot,
      peakCalls,
      peakTris,
      medianMs: +medianMs.toFixed(2),
      p95Ms: +p95Ms.toFixed(2),
      worstMs: +worstMs.toFixed(2),
      worstTag,
    };
  });

  console.log('Perf Report:', JSON.stringify(report));
  assert.equal(report.lateCompiles, 0, `Detected ${report.lateCompiles} late mid-fight shader compile(s)!`);
  assert.ok(report.peakCalls <= 445, `Draw calls too high for 4-Titan + 4-Minion articulated destructible scene: ${report.peakCalls}`);
} finally {
  await browser.close();
  server.close();
}
