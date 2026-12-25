// @ts-check
/**
 * Shared Vite production build freshness check & static server for browser tests (`tests/test-build-helper.mjs`).
 * Skips redundant `npx vite build` runs when `dist/index.html` is newer than `src/`, `public/`, and root config files.
 */
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
};

/**
 * Recursively find the maximum `mtimeMs` under `dir` (returns 0 if missing).
 * @param {string} dir
 * @returns {number}
 */
function newestMtimeUnder(dir) {
  if (!existsSync(dir)) return 0;
  let maxMtime = 0;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) {
      const child = newestMtimeUnder(p);
      if (child > maxMtime) maxMtime = child;
    } else {
      const mt = statSync(p).mtimeMs;
      if (mt > maxMtime) maxMtime = mt;
    }
  }
  return maxMtime;
}

/** Build `dist/` only if stale/missing or forced via `KB_FORCE_BUILD=1`. */
export function ensureDistBuilt() {
  const distIndex = join(process.cwd(), 'dist', 'index.html');
  if (process.env.KB_SKIP_BUILD === '1' && existsSync(distIndex)) {
    console.log('[build] KB_SKIP_BUILD=1 -> skipping vite build');
    return;
  }
  if (process.env.KB_FORCE_BUILD !== '1' && existsSync(distIndex)) {
    let newest = 0;
    for (const f of ['index.html', 'package.json', 'vite.config.js', 'vite.config.ts', 'cinematics/cold-open/cold-open.mp4']) {
      if (existsSync(f)) newest = Math.max(newest, statSync(f).mtimeMs);
    }
    newest = Math.max(newest, newestMtimeUnder('src'), newestMtimeUnder('public'));
    if (statSync(distIndex).mtimeMs >= newest) {
      console.log('[build] dist/ is up to date (skipping vite build)');
      return;
    }
  }
  execSync('npx vite build', { stdio: 'inherit' });
}

/**
 * Ensure `dist/` is built and start a local HTTP server for Playwright tests.
 * @param {string} [shotDir='']
 * @returns {Promise<{ server: import('node:http').Server, port: number, close: () => void }>}
 */
export async function startDistServer(shotDir = '') {
  ensureDistBuilt();
  if (shotDir && !existsSync(shotDir)) mkdirSync(shotDir, { recursive: true });
  const distDir = join(process.cwd(), 'dist');
  const server = createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
    if (rel === 'favicon.ico' || rel.startsWith('favicon.')) {
      res.writeHead(204);
      res.end();
      return;
    }
    let filePath = join(distDir, rel);
    if (!existsSync(filePath) && rel === 'splash/layer-bg.jpg') {
      filePath = join(distDir, 'splash/layer-sky.jpg');
    }
    if (!existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = extname(filePath);
    const type = MIME[/** @type {keyof typeof MIME} */ (ext)] || 'application/octet-stream';
    const body = readFileSync(filePath);
    // Browsers seek in video with byte ranges, as GitHub Pages supports
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range && Number(range[1]) < body.length) {
      const from = Number(range[1]);
      const to = Math.min(range[2] ? Number(range[2]) : Infinity, body.length - 1);
      res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${from}-${to}/${body.length}` });
      res.end(body.subarray(from, to + 1));
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes' });
    res.end(body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(null)));
  const addr = /** @type {import('node:net').AddressInfo} */ (server.address());
  return {
    server,
    port: addr.port,
    close() {
      server.closeAllConnections?.();
      server.close();
    },
  };
}

/**
 * Timer-polled wait helper (`polling: 50`) to avoid Playwright's default `rAF` polling,
 * which stalls ~0.6-2.3s per tick under headless SwiftShader after WebGL renders.
 * @param {import('playwright').Page} page
 * @param {any} fn
 * @param {any} [arg=null]
 * @param {number} [timeout=120000]
 */
export async function waitForFn(page, fn, arg = null, timeout = 120_000) {
  return page.waitForFunction(fn, arg, { polling: 50, timeout });
}

/**
 * Wait on a 50ms timer until `selector` is attached, visible, interactive, and `#boot-curtain` is dismissed,
 * then dispatch a genuine DOM `.click()` without triggering Playwright's 2-rAF stability stall.
 * @param {import('playwright').Page} page
 * @param {string} selector
 * @param {number} [timeout=30000]
 */
export async function clickVisible(page, selector, timeout = 30_000) {
  await waitForFn(
    page,
    (sel) => {
      const curtain = document.getElementById('boot-curtain');
      if (curtain && !curtain.classList.contains('boot-curtain-out')) return false;
      const el = /** @type {HTMLElement | null} */ (document.querySelector(sel));
      if (!el || /** @type {HTMLButtonElement} */ (el).disabled) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none') return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    },
    selector,
    timeout
  );
  await page.evaluate((sel) => {
    const el = /** @type {HTMLElement | null} */ (document.querySelector(sel));
    if (!el) throw new Error(`clickVisible target missing: ${sel}`);
    el.click();
  }, selector);
}

/**
 * Launch headless Chromium preferring hardware ANGLE D3D11 on Windows when available,
 * falling back to SwiftShader software WebGL on CI / non-Windows / `KB_SWIFTSHADER=1`.
 * @returns {Promise<{ browser: import('playwright').Browser, isSwiftShader: boolean }>}
 */
export async function launchTestBrowser() {
  const useHardwareD3D11 = process.platform === 'win32' && process.env.KB_SWIFTSHADER !== '1' && !process.env.CI;
  const args = useHardwareD3D11
    ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist']
    : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({ headless: true, args });
  return { browser, isSwiftShader: !useHardwareD3D11 };
}
