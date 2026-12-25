// @ts-check
/**
 * Pass 16 Comprehensive 4-Pillar Upgrade Verification Audit (`tests/pass16-audit.mjs`).
 * Validates Pass 16 upgrades across destruction feel/audio/payoffs, arena layouts & tactics,
 * campaign story/comics/music/dossier polish, shaders/VFX/ribbons/shadows/HUD, and CSS/size budgets.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { resolveDebrisClatterMat } from '../src/core/destruction-audio.js';
import { checkMortarBuildingHit, pulseBeamClashEnvironment } from '../src/combat/hydra-beams.js';
import { emitEnvImpactFx } from '../src/world/campaign-setpieces-geo.js';
import { applyDefeatMaterialState } from '../src/titans/defeat.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { clampWorldSafe, layoutDamageAndStructPopups, refreshHudSafeRects } from '../src/ui/hud-world-telemetry.js';
import { PEOPLE } from '../src/campaign/campaign-dossier-text.js';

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
 * Validate zero `filter:`/`box-shadow:` inside `@keyframes` and zero duplicate `@keyframes` names.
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
 * Run Pass 16 4-pillar upgrade assertions.
 * @param {{ city: any, arenaEnv: any, t0: any }} ctx
 */
export function runPass16Audits(ctx) {
  // ---- Pillar 1: Destruction Feel, Material Audio & Objective Payoffs ----
  assert.equal(resolveDebrisClatterMat('glass_tower', true), 'glass', 'Glass shards must resolve to glass clatter');
  assert.equal(resolveDebrisClatterMat('desalination_tower', false), 'cryo', 'Cryo structures must resolve to cryo clatter');
  assert.equal(resolveDebrisClatterMat('gantry_crane', false), 'steel', 'Steel structures must resolve to steel clatter');
  assert.equal(typeof checkMortarBuildingHit, 'function');
  assert.equal(typeof pulseBeamClashEnvironment, 'function');
  assert.equal(typeof emitEnvImpactFx, 'function');

  const destFxSrc = readFileSync('src/world/destruction-fx.js', 'utf8');
  assert.ok(destFxSrc.includes('_volTime') && destFxSrc.includes("'test_bunker'"));
  const wpGeoSrc = readFileSync('src/combat/arena-weapon-geo.js', 'utf8');
  const debPhysSrc = readFileSync('src/world/debris-physics.js', 'utf8');
  assert.ok((wpGeoSrc.includes('chainDepth < 3') || debPhysSrc.includes('chainDepth < 3')) && wpGeoSrc.includes('stepStructureMilestones'));
  const citySrc = readFileSync('src/world/city.js', 'utf8');
  assert.ok(citySrc.includes("typeof punter === 'number'"), 'crushStreetPropsAt must resolve numeric punter indices cleanly');
  const setpSrc = readFileSync('src/world/campaign-setpieces.js', 'utf8');
  assert.ok(setpSrc.includes('st.beamAcc'), 'damageCampaignSetpieceAt must keep spatial check before beamAcc increment');

  // ---- Pillar 2: Arena Spatial Integrity, Spawns & Boss Tactics ----
  ctx.city.setArena('harbor_pier');
  ctx.arenaEnv.reset();
  /** @type {any[]} */
  const harborOccs = ctx.city.setpieceOccluders || [];
  assert.ok(harborOccs.some((c) => Math.abs(c.x - 32.0) < 0.2 && Math.abs(c.z + 35.0) < 0.2), 'Harbor NE freighter occluder synced to -35.0');
  assert.ok(harborOccs.some((c) => Math.abs(c.x - 31.0) < 0.2 && Math.abs(c.z - 34.5) < 0.2), 'Harbor SE tanker occluder synced to 34.5');

  const archSrc = readFileSync('src/world/city-arch.js', 'utf8');
  assert.ok(archSrc.includes('hw: 1.4, hd: 1.5'), 'Downtown sky-rail pier staticColliders must stay tight');
  const campASrc = readFileSync('src/world/campaign-arenas-a.js', 'utf8');
  assert.ok(campASrc.includes('54.5') && campASrc.includes('{ x: gx, z: gz, hw: 2.0, hd: 7.2 }'));
  const campBSrc = readFileSync('src/world/campaign-arenas-b.js', 'utf8');
  assert.ok(campBSrc.includes('[-62, -6, 0.35]'), 'Ash Railyard wrecked freight cars must stay clear of shuttle tracks');
  const tacSrc = readFileSync('src/campaign/campaign-boss-tactics.js', 'utf8');
  assert.ok(tacSrc.includes('Tri-Siphon Slag Burst') && tacSrc.includes('Permafrost Shell-Drop'));

  // ---- Pillar 3: Story, Comics, Music & Dossier Polish ----
  const bossAiSrc = readFileSync('src/campaign/campaign-boss-ai.js', 'utf8');
  assert.ok(bossAiSrc.includes('m.spec.parentTitanId || m.spec.id') && bossAiSrc.includes("spId === 'sandwich_tortoise'"));
  const setpBSrc = readFileSync('src/world/campaign-setpieces-b.js', 'utf8');
  assert.ok(setpBSrc.includes("['yogurt_yeti', 'melon_mint_mantis', 'boba_basilisk']"));
  const coursesSrc = readFileSync('src/campaign/campaign-courses.js', 'utf8');
  assert.ok(
    coursesSrc.includes('_leashBonusNote') &&
      coursesSrc.includes('Guards left: ') &&
      coursesSrc.includes('You held the bridge') &&
      coursesSrc.includes('_toppleBarkDone = true') &&
      coursesSrc.includes('Break Taro Hydra’s crown-collar')
  );
  const musicSrc = readFileSync('src/core/music.js', 'utf8');
  assert.ok(musicSrc.includes('const isAct3') && musicSrc.includes('!st.bulkheadHold && !st.bossPhase2 && !st.beamClash'));
  const cmdSrc = readFileSync('src/combat/commands.js', 'utf8');
  assert.ok(cmdSrc.includes("isFailed ? 'vault_interior'") && cmdSrc.includes('baseEra'));
  const dirSrc = readFileSync('src/campaign/campaign-director.js', 'utf8');
  assert.ok(dirSrc.includes('_stopDossierTape()') && dirSrc.includes('dossierCourse'));
  const cutArtSrc = readFileSync('src/campaign/comic-cutin-art.js', 'utf8');
  assert.ok(cutArtSrc.includes("'v0.6'") && cutArtSrc.includes("'v0.2'"));
  const satoC6 = PEOPLE.sato(6);
  assert.ok(satoC6.status === 'On the nursery deck' && !/vault/i.test(satoC6.bio), 'Sato must be on the nursery deck after course 6, without giving away the vault');

  // ---- Pillar 4: Shaders, Weapon Ribbons, Shadows, Weather, Title Diorama & Live-Rect HUD ----
  const bldSrc = readFileSync('src/gfx/build-shaders.js', 'utf8');
  assert.ok(
    bldSrc.includes('float isBio') &&
      bldSrc.includes('if (uChar >= 0.75 && kbCls >= 5.5 && kbCls < 6.5)') &&
      bldSrc.includes('!(kbCls < 10.5 && vFx.w >= 6.5)'),
    'build-shaders.js must gate world frost glint to uChar >= 0.75 and exempt HDR magma/bio pools from wKnee'
  );
  const pixShSrc = readFileSync('src/core/pixel-shaders.js', 'utf8');
  assert.ok(pixShSrc.includes('smoothstep(0.28, 0.86, wRib)'));
  const ribSrc = readFileSync('src/gfx/weapon-ribbons.js', 'utf8');
  assert.ok(ribSrc.includes("mv.id === 'heavy'"));
  const minAnimSrc = readFileSync('src/titans/minion-anim.js', 'utf8');
  assert.ok(minAnimSrc.includes('rig.shadowMesh.position.y = 0.05 - m.y;'));
  const propsSrc = readFileSync('src/world/arena-props.js', 'utf8');
  assert.ok(propsSrc.includes("aid === 'capital_processing_citadel' ? 'craneRed' : 'cryoCyan'"));
  const pixSrc = readFileSync('src/core/pixel.js', 'utf8');
  assert.ok(pixSrc.includes("arenaId === 'eden_domes'"));

  // Behavioral rim checks: toppled Titan gets golden telegraph rim; KO resets rim cleanly
  ctx.t0.resetAt(0, 0, 0);
  ctx.t0.phase = 'toppled';
  ctx.t0.phaseTime = 0.25;
  updateTitanAnimation(ctx.t0, 1 / 60, () => {}, false);
  assert.equal(ctx.t0.rig.mat.userData.rimColor.value.getHex(), 0xffd258, 'Toppled Titan must show golden execution rim');
  ctx.t0.koTime = 0.5;
  applyDefeatMaterialState(ctx.t0);
  assert.ok(Math.abs(ctx.t0.rig.mat.userData.rim.value - 0.24) < 0.01, 'KO state must reset rim glow cleanly');
  ctx.t0.resetAt(0, 0, 0);

  // Title diorama shadow + searchlight mood parity
  const titleFxSrc = readFileSync('src/ui/title-env-fx.js', 'utf8');
  assert.ok(titleFxSrc.includes('beamsMul') && titleFxSrc.includes('mood.beamsMul ?? 1.0'));
  const titleMenuSrc = readFileSync('src/ui/title-menu.js', 'utf8');
  assert.ok(titleMenuSrc.includes('shadow-mantis'));
  const titleSceneSrc = readFileSync('src/ui/title-scene.js', 'utf8');
  assert.ok(titleSceneSrc.includes('this.shadowMantis'));

  // Node-safe telemetry helpers
  refreshHudSafeRects(1280, 720);
  const clamped = clampWorldSafe(200, 60, 1280, 720);
  assert.ok(clamped.y >= 112, 'clampWorldSafe must push tags out of top HUD band in Node and browser');
  const mockEl = () => /** @type {any} */ ({ style: { display: '', opacity: '', transform: '' }, classList: { contains: () => false } });
  const fakeHud = {
    pool: [],
    structPopups: [{ active: true, wx: 0, wy: 8, wz: 0, age: 0, dur: 1.0, el: mockEl() }],
    _pt: { x: 0, y: 0 },
    _demoChainT: 0.5,
    demoChainFill: mockEl(),
    _demoChain: 2,
    demoChainPill: mockEl(),
  };
  const fakePix = { W: 1280, H: 720, worldToScreen: (/** @type {any} */ _x, /** @type {any} */ _y, /** @type {any} */ _z, /** @type {any} */ out) => ((out.x = 640), (out.y = 320), true) };
  layoutDamageAndStructPopups(fakeHud, fakePix, 0.016);
  assert.equal(fakeHud.structPopups[0].el.style.display, 'block');

  // CSS hygiene & module byte budget
  assertCssHygiene(readFileSync('src/ui/title-menu.css', 'utf8'), 'title-menu.css');
  assertCssHygiene(readFileSync('src/campaign/comic-panel.css', 'utf8'), 'comic-panel.css');
  assertCssHygiene(readFileSync('src/ui/style.css', 'utf8'), 'style.css');
  for (const file of listScripts('src').concat(listScripts('tests'))) {
    const sz = statSync(file).size;
    assert.ok(sz <= 34816, `Module byte budget exceeded (<= 34,816 B): ${file} is ${sz} B`);
  }
}
