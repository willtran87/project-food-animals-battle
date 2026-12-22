// @ts-check
/**
 * Pass 18 Comprehensive 4-Pillar Upgrade Verification Audit (`tests/pass18-audit.mjs`).
 * Validates Pass 18 upgrades across debris physics & spatial audio, level & combat integrity,
 * story/comic/audio craft, and shaders/Basilisk cup/KO eyes/weather/title/HUD polish.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { clampWorldSafe, layoutWorldOverTags } from '../src/ui/hud-world-telemetry.js';
import { queueNeighborDominoChain, stepDebrisBounceAndSettle, stepDominoChainQueue } from '../src/world/debris-physics.js';

/**
 * Recursively collect `.js`/`.mjs` files under `dir`.
 * @param {string} dir
 * @returns {string[]}
 */
function listScripts(dir) {
  /** @type {string[]} */
  const out = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...listScripts(p));
    else if (ent.name.endsWith('.js') || ent.name.endsWith('.mjs')) out.push(p);
  }
  return out;
}

/**
 * Validate CSS animation hygiene (no filter/box-shadow in keyframes, no duplicate names).
 * @param {string} css
 * @param {string} label
 */
function assertCssHygiene(css, label) {
  const seen = new Set();
  const re = /@keyframes\s+([a-zA-Z0-9_-]+)\s*\{/g;
  let m;
  while ((m = re.exec(css)) !== null) {
    const name = m[1];
    assert.equal(seen.has(name), false, `${label}: duplicate @keyframes ${name}`);
    seen.add(name);
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < css.length && depth > 0) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
      i++;
    }
    const body = css.slice(m.index + m[0].length, i - 1);
    assert.equal(/\bfilter\s*:/.test(body), false, `${label}: @keyframes ${name} must not animate filter`);
    assert.equal(/\bbox-shadow\s*:/.test(body), false, `${label}: @keyframes ${name} must not animate box-shadow`);
  }
}

/**
 * Run Pass 18 4-pillar upgrade assertions.
 * @param {{ city: any, arenaEnv: any, t0: any }} ctx
 */
export function runPass18Audits(ctx) {
  // ---- Pillar 1: Destruction Feel, Debris Physics & Material Audio ----
  const queued = [];
  const fakeCity = {
    ruinFx: {
      queueChainDetonation: (sx, sz, x, z, rad, dmg, slot, hex, t, chainStep) =>
        queued.push({ srcX: sx, srcZ: sz, x, z, rad, dmg, breakerSlot: slot, hex, t, chainStep }),
    },
    buildings: [
      { x: 0, z: 0, w: 8, d: 8, destroyed: true },
      { x: 14, z: 0, w: 8, d: 8, destroyed: false }, // edge gap = 14 - (4+4) = 6 <= 11.5
      { x: 40, z: 0, w: 8, d: 8, destroyed: false }, // edge gap = 40 - 8 = 32 > 11.5
      { x: -9, z: 0, w: 6, d: 6, destroyed: true }, // already destroyed
    ],
    findNearestIntactBuilding: () => ({ kind: 'glass' }),
    damageArea: () => 0,
  };
  queueNeighborDominoChain(fakeCity, fakeCity.buildings[0], 7, 25, 0, 0xffaa44);
  assert.equal(queued.length, 1, 'Domino chain must queue only nearby intact structures within 11.5u gap');
  assert.equal(queued[0].x, 14, 'Domino target must be nearest intact neighbor');

  let phantomPopups = 0;
  const mockChainCity = {
    ...fakeCity,
    _audio: { playMaterialDestruction: () => phantomPopups++, playDemolitionChain: () => phantomPopups++ },
    _hud: { world: { spawnStructPopup: () => phantomPopups++ }, recordDemolitionEvent: () => phantomPopups++ },
  };
  stepDominoChainQueue(queued, 1.0, null, null, mockChainCity);
  assert.equal(phantomPopups, 0, 'stepDominoChainQueue must gate audio & popups on hitBays > 0');

  let waterSinks = 0;
  const chWater = {
    x: 0, y: 0.1, z: 0, vx: 2, vy: -5, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0,
    restY: 0.4, restTilt: 0.25, drag: 0.08, bounces: 0, active: true, settled: false, mat: 'glass',
  };
  const sank = stepDebrisBounceAndSettle(chWater, false, 0.1, () => true, null, { playWaterSplash: () => waterSinks++ });
  assert.equal(sank, true, 'Debris over water on first ground contact must settle/sink cleanly');
  assert.equal(waterSinks, 1, 'Water sink must trigger splash audio');

  // ---- Pillar 2: Level Integrity & Protected Opaque Buildings ----
  ctx.city.setArena('downtown_bayfront');
  ctx.arenaEnv.reset();
  const tallBld = ctx.city.buildings.find((/** @type {any} */ b) => (b.maxStandingH ?? b.h) >= 10);
  assert.ok(tallBld);
  ctx.city.updateOcclusion(
    { x: -0.5, y: -0.5, z: -0.5 },
    { x: tallBld.x - 4, y: 12, z: tallBld.z - 4 },
    { x: tallBld.x - 4, y: 12, z: tallBld.z - 4 },
    0.1
  );
  assert.equal(tallBld.occluding, 0, 'Buildings must remain 100% opaque when a food animal walks behind them');
  assert.equal(ctx.city.scene.userData.hasOccluding, false);

  // ---- Pillar 4: Shaders, Basilisk Cup, KO Eyes, Weather, Diorama & HUD Clarity ----
  const cupSrc = readFileSync('src/gfx/basilisk-cup.js', 'utf8');
  assert.ok(cupSrc.includes('applyCupCharacterShader') && cupSrc.includes('gl_FragColor.a = uChar;'), 'Basilisk cup must encode uChar alpha ID cleanly');
  assert.ok(cupSrc.includes('THREE.CustomBlending') && cupSrc.includes('uRimColor'), 'Ice cubes must preserve alpha & shade with rigUd rims');
  const basiliskSrc = readFileSync('src/titans/basilisk-model.js', 'utf8');
  assert.ok(basiliskSrc.includes('buildBasiliskBobaCupMeshes(cauldronPivot, buildChar, PAL, mat.userData)'), 'Basilisk model must pass rigUd mat.userData into boba cup builder');

  const weatherSrc = readFileSync('src/gfx/weather.js', 'utf8');
  assert.ok(weatherSrc.includes('cv.height = 64;') && weatherSrc.includes('kb-weather-2row-v1') && weatherSrc.includes('aRow'), 'Weather must use 32x64 2-row alpha sprites & aRow attribute');
  assert.ok(weatherSrc.includes('Math.abs(Math.sin(t * 7.5 + d.ph))'), 'Coastal gull sprites must animate wingbeat scale');

  const organSrc = readFileSync('src/titans/organ-anim.js', 'utf8');
  assert.ok(organSrc.includes('closeEye(O.eyeL, O.eyeR)'), 'Defeated fighters must close KO eyes smoothly');

  const envFxSrc = readFileSync('src/ui/title-env-fx.js', 'utf8');
  assert.ok(envFxSrc.includes('stctx.scale(1, -1);') && envFxSrc.includes('mantisNormX') && envFxSrc.includes('_birdRespawnT'), 'Title reflections must flip vertically, track Mantis X, and respawn birds');
  const sceneSrc = readFileSync('src/ui/title-scene.js', 'utf8');
  assert.ok(sceneSrc.includes('this.els.spotlight.style.transform') && sceneSrc.includes('this.envFx.triggerStompShock()'), 'Title focus must trigger stomp shocks & sync spotlight parallax');

  // Behavioral HUD Telemetry Clamping
  const edgeFlank = clampWorldSafe(1275, 700, 1280, 720, 92, 108, 86, 58, 24, 0.5);
  assert.ok(edgeFlank.x <= 1280 - 92 - 58 && edgeFlank.y <= 720 - 86 - 12, 'Centered anchorY=0.5 flank badge must clamp inside safe AABB');
  const fakeTagEl = /** @type {any} */ ({ style: { transform: '' } });
  layoutWorldOverTags([{ el: fakeTagEl, x: 10, y: 10, halfW: 104, boxH: 22, anchorY: 1, anchor: 'translate(-50%, -100%)' }], 30, 128, 102, 1280, 720);
  assert.ok(fakeTagEl.style.transform.includes('translate(-50%, -100%)'), 'layoutWorldOverTags must apply anchor transform with custom halfW');

  const hudWorldSrc = readFileSync('src/ui/hud-world.js', 'utf8');
  assert.ok(hudWorldSrc.includes("classList.toggle('warn-grab'") && hudWorldSrc.includes("classList.toggle('warn-parry'") && hudWorldSrc.includes("classList.toggle('warn-open'"), 'Reticle must toggle warn-grab, warn-parry, and warn-open classes');
  assert.ok(hudWorldSrc.includes("'ALPHA SPROUT'") && hudWorldSrc.includes("isDimMinion ? '0.60' : '0.88'"), 'Minion tags must shorten Alpha Sprout & dim distant full-HP minions');

  const mainCss = readFileSync('src/ui/style.css', 'utf8');
  const comicCss = readFileSync('src/campaign/comic-panel.css', 'utf8');
  assertCssHygiene(mainCss, 'style.css');
  assertCssHygiene(comicCss, 'comic-panel.css');
  assert.ok(mainCss.includes('#ui-root.ko-concluded .world-ui-layer'), 'KO concluded veil must dismiss world-ui-layer and chain pill');
  assert.ok(/#ui-root\.mode-campaign\s+\.demo-chain-pill\s*\{\s*top:\s*214px;/.test(mainCss), 'Campaign demo-chain-pill must remain at 214px');

  for (const dir of ['src', 'tests']) {
    for (const file of listScripts(dir)) {
      const sz = statSync(file).size;
      assert.ok(sz <= 34816, `${file} exceeds 34,816 B limit (${sz} B)`);
    }
  }
}
