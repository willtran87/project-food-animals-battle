// Takes the side story maps out of the running game, each at the moment a comic panel shows, for `plates.py` to paint.
// Run from the repo root after a build: node cinematics/comic-plates/export-scenes.mjs <outDir> [scene,scene...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getPatternAtlas } from '../../src/gfx/atlas-patterns.js';
import { launchTestBrowser, startDistServer, waitForFn } from '../../tests/test-build-helper.mjs';

const out = process.argv[2];
if (!out) throw new Error('usage: export-scenes.mjs <outDir> [scenes]');
const only = process.argv[3]?.split(',');
mkdirSync(out, { recursive: true });

/**
 * `at` is titan, chapter and stage; `smash` lists building kinds that have already fallen (`kind:count`);
 * `trucks` lie on their sides (x, z, yaw, roll); `convoy` is how far the beds or cubs have come (0 to 1); `open` finishes the first few places to search.
 */
const SCENES = {
  quay: { at: ['yogurt_yeti', 1, 0], convoy: 0.1 },
  ice_road: { at: ['yogurt_yeti', 1, 0], convoy: 0.62 },
  far_shore: { at: ['yogurt_yeti', 1, 1], smash: ['harbor_lighthouse:3'], convoy: 0.86 },
  towers: { at: ['yogurt_yeti', 1, 1], smash: ['harbor_lighthouse:3'] },
  depot: { at: ['yogurt_yeti', 2, 0] },
  wells: { at: ['yogurt_yeti', 2, 1], trucks: [[2, -4, 2.5, 1.45], [-9, -19, 1.1, -1.5], [3, -33, 2.9, 1.5]] },
  ridge: { at: ['yogurt_yeti', 3, 0], cubs: true },
  hatch: { at: ['yogurt_yeti', 3, 1], smash: ['proto_warframe_turret:4'], line: [[34, -72], [26, -82], [8, -96], [0, -104]] },
  gallery: { at: ['melon_mint_mantis', 1, 0] },
  empty_vats: { at: ['melon_mint_mantis', 1, 3], smash: ['hatchery_manifold:4'], open: 2 },
  span: { at: ['melon_mint_mantis', 2, 1], open: 2 },
  cars: { at: ['melon_mint_mantis', 3, 2], line: [[15, 12], [4, -30], [0, -60], [0, -104]] },
  district: { at: ['boba_basilisk', 1, 1], smash: ['pagoda_tower:3'] },
  range: { at: ['boba_basilisk', 2, 0] },
  cut_wire: { at: ['boba_basilisk', 2, 2], smash: ['mock_block:5'], open: 3 },
  inner_gate: { at: ['boba_basilisk', 3, 0] },
};

const srv = await startDistServer('');
const { browser } = await launchTestBrowser();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(60_000);
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto(`http://127.0.0.1:${srv.port}/?mute=1&coldopen=0`);
await waitForFn(page, () => typeof window.render_game_to_text === 'function');

// The surface patterns (windows, planks, plates) are one strip of 16 tiles, 128 pixels each
writeFileSync(join(out, 'patterns.raw'), getPatternAtlas().image.data);

for (const [name, scene] of Object.entries(SCENES)) {
  if (only && !only.includes(name)) continue;
  const res = await page.evaluate((s) => {
    const B = window.__battle;
    const g = B.game;
    const c = g.campaign;
    const f = c.field;
    g.held = true;
    const [id, n, stage] = s.at;
    c._startChapter(id, n, true, stage);
    const run = (secs) => {
      for (let t = 0; t < secs; t += 1 / 30) {
        Object.assign(g.player, { x: g.city.bounds[1] - 4, z: g.city.bounds[3] - 4 });
        g.player.hp = g.player.spec.maxHp;
        B.step(1 / 30, 1, false);
      }
    };
    for (const entry of s.smash || []) {
      const [kind, count] = entry.split(':');
      for (const b of g.city.buildings.filter((q) => q.kind === kind && !q.destroyed).slice(0, Number(count))) g.city.cascadeCollapseBuilding(b, 0, 1, 0.04);
    }
    run(s.smash ? 11 : 0.4);
    if (s.convoy !== undefined && f.convoy) {
      const v = f.convoy;
      v.lead = v.start + (v.goal - v.start) * s.convoy;
      for (const q of f.gapList) if (v.path.cum[q.idx] < v.lead + 20) q.ice = 1;
      f._drawConvoy();
    }
    if (s.open) [...f.spots.keys()].filter((q) => q.live !== false).slice(-s.open - (s.at[0] === 'melon_mint_mantis' && s.at[1] === 1 ? 1 : 0)).slice(0, s.open).forEach((q) => f._finishSpot(q));
    if (s.trucks) s.trucks.forEach(([x, z, yaw, roll], i) => f._flock('truck').put(i, x, z, yaw, 1.15, 2, roll));
    if (s.line) {
      const pts = s.line;
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      for (let i = 0; i < 11; i++) {
        const d = cum[cum.length - 1] * (0.06 + i * 0.08);
        const k = Math.max(1, cum.findIndex((q) => q > d));
        const u = (d - cum[k - 1]) / (cum[k] - cum[k - 1]);
        const [a, b] = [pts[k - 1], pts[k]];
        f._flock('cub', 'cubs').put(i, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[0] - a[0], b[1] - a[1]), 1.5);
      }
    }
    if (s.cubs) for (let i = 0; i < 11; i++) f._flock('cub', 'cubs').put(i, 34 + (i % 4) * 4.4 - (i > 7 ? 2 : 0), 78 - Math.floor(i / 4) * 5, i * 0.8, 1.5);

    // Every solid thing in the world, except the titans, their helpers and the effects
    const skip = new Set([...g.roster.map((q) => q.rig.root), ...g.minions.pool.map((m) => m.rig?.root || m.root)].filter(Boolean));
    const pos = [];
    const col = [];
    const fx = [];
    const tally = {};
    const walk = (o) => {
      if (skip.has(o) || o.visible === false) return;
      const geo = o.geometry;
      if (o.isMesh && geo?.attributes.aFx && geo.attributes.color && o.material?.visible !== false) {
        o.updateWorldMatrix(true, false);
        const { position: P, color: C, aFx: F } = geo.attributes;
        const idx = geo.index;
        const count = idx ? idx.count : P.count;
        const from = Math.max(0, geo.drawRange.start);
        const to = Math.min(count, from + geo.drawRange.count);
        const m = o.matrixWorld.elements;
        const many = o.isInstancedMesh ? o.count : 1;
        tally[o.name || o.type] = (tally[o.name || o.type] || 0) + ((to - from) / 3) * many;
        for (let k = 0; k < many; k++) {
          const e = o.isInstancedMesh ? o.instanceMatrix.array.slice(k * 16, k * 16 + 16) : null;
          const tint = o.instanceColor ? o.instanceColor.array.slice(k * 3, k * 3 + 3) : [1, 1, 1];
          if (e && Math.abs(e[0]) + Math.abs(e[1]) + Math.abs(e[2]) < 1e-5) continue;
          for (let i = from; i < to; i++) {
            const v = idx ? idx.getX(i) : i;
            let [x, y, z] = [P.getX(v), P.getY(v), P.getZ(v)];
            if (e) [x, y, z] = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
            pos.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
            col.push(C.getX(v) * tint[0], C.getY(v) * tint[1], C.getZ(v) * tint[2]);
            fx.push(F.getX(v), F.getY(v), F.getZ(v));
          }
        }
      }
      for (const ch of o.children) walk(ch);
    };
    walk(g.scene);
    const pack = (/** @type {number[]} */ a) => {
      const bytes = new Uint8Array(new Float32Array(a).buffer);
      let str = '';
      for (let i = 0; i < bytes.length; i += 32768) str += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(str);
    };
    return { pos: pack(pos), col: pack(col), fx: pack(fx), tris: pos.length / 9, tally };
  }, scene);
  for (const k of ['pos', 'col', 'fx']) writeFileSync(join(out, `${name}.${k}`), Buffer.from(res[k], 'base64'));
  console.log(name, 'triangles', res.tris, JSON.stringify(res.tally).slice(0, 160));

}
await browser.close();
srv.close();
process.exit(0);
