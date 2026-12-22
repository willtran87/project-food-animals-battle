// @ts-check
/**
 * Pass 19 Comprehensive 4-Pillar Upgrade Verification Audit (`tests/pass19-audit.mjs`).
 * Validates Pass 19 upgrades across destruction feel & structural payoffs, level geometry & boss tactics,
 * story/comics/audio craft, and shaders/titans/weather/diorama/HUD/CSS hygiene.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  handleFlyingPropWaterSplash,
  resolveStaticColliderPush,
} from '../src/world/debris-physics.js';
import {
  applyHerdObjectiveDemolition,
  resolveC7EscapeWaypoint,
} from '../src/campaign/campaign-boss-tactics.js';
import { getArenaSkirmishSpawns } from '../src/world/arenas.js';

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
 * Run Pass 19 4-pillar upgrade assertions.
 * @param {{ city: any, arenaEnv: any, t0: any }} ctx
 */
export function runPass19Audits(ctx) {
  // ---- Pillar 1: Destruction Feel, Prop Splash & Static Collider Pushout ----
  const gateSc = { x: 0, z: 14.5, hw: 86, hd: 1.8 };
  const insidePush = resolveStaticColliderPush(4.0, 14.5, 4.2, gateSc);
  assert.ok(insidePush && Math.abs(insidePush.pz) >= 5.9, 'resolveStaticColliderPush must eject bodies centered inside Seawall gate');
  const outsidePush = resolveStaticColliderPush(4.0, 30.0, 4.2, gateSc);
  assert.equal(outsidePush, null, 'resolveStaticColliderPush must return null outside collider bounds');

  let propSplashes = 0;
  const mockProp = { x: 0, _y: 1.2, z: 42, _vx: 10, _vy: -2, _vz: 8, _fly: true, _landed: false };
  const splashed = handleFlyingPropWaterSplash(mockProp, {
    city: { arenaEnv: { isWaterAt: () => true } },
    fx: { burst: () => {} },
    audio: { playWaterSplash: () => propSplashes++ },
  });
  assert.equal(splashed, true, 'handleFlyingPropWaterSplash must sink flying props hitting water');
  assert.equal(propSplashes, 1, 'Water prop impact must trigger splash audio');
  assert.equal(mockProp._fly, false);

  const debPhysSrc = readFileSync('src/world/debris-physics.js', 'utf8');
  assert.ok(
    debPhysSrc.includes("'BEACON ZAP!!'") &&
      debPhysSrc.includes("'CRYO BLAST!!'") &&
      debPhysSrc.includes("'FUEL BLAST!!'") &&
      debPhysSrc.includes('emitBespokeObjectiveBurst') &&
      debPhysSrc.includes('stepSecondarySetpieceDistress'),
    'debris-physics.js must carry accurate prop tier tags, bespoke objective bursts & secondary distress'
  );
  const campGeoSrc = readFileSync('src/world/campaign-setpieces-geo.js', 'utf8');
  assert.ok(campGeoSrc.includes('onC2SeawallBreach') && campGeoSrc.includes('emitMinionFacilityRamFx'), 'Unified Seawall breach & minion ram FX required');
  assert.equal(ctx.t0.hitstopTimer, 0, 'Melee building strikes must preserve hitstopTimer === 0');

  // ---- Pillar 2: Level Geometry, Setpieces, AI & Boss Tactics ----
  const c2Spawns = getArenaSkirmishSpawns('coastal_agro_port', 'ffa_4way');
  for (const [sx, sz] of c2Spawns) {
    assert.ok(Math.abs(sz - 14.5) > 6.5, `coastal_agro_port spawn (${sx}, ${sz}) must clear Seawall gate at z=14.5`);
  }

  const mEsc = { x: 37, z: -51.5, flankSign: 1, index: 0 };
  const maEsc = { _escWp1: false, _escWp2: false };
  const wp1 = resolveC7EscapeWaypoint(mEsc, maEsc, 0.2);
  assert.ok(wp1.dx < -30 && Math.abs(wp1.dz) < 3, 'C7 escape WP1 must steer straight into central alpine corridor (0, -50)');
  mEsc.x = 0; mEsc.z = -50;
  resolveC7EscapeWaypoint(mEsc, maEsc, 0.4);
  assert.equal(maEsc._escWp1, true, 'C7 escape must latch _escWp1 upon reaching (0, -50)');
  const wp2 = resolveC7EscapeWaypoint(mEsc, maEsc, 0.4);
  assert.ok(wp2.dz > 70, 'C7 escape WP2 must run south down corridor toward (0, 26)');

  let herdDamaged = 0;
  const mockHerdTarget = { x: 10, z: 10, bld: { kind: 'cloning_tank' } };
  const rallyState = { demolished: false };
  applyHerdObjectiveDemolition(
    { city: { damageArea: () => { herdDamaged++; } }, fx: { burst: () => {}, ring: () => {} }, audio: {} },
    { slot: 0 },
    { yaw: 0, _pounceDemolish: false },
    mockHerdTarget,
    10.0,
    rallyState
  );
  assert.equal(herdDamaged, 1, 'Herd rally close to objective structure must deal facility demolition burst');

  const coursesSrc = readFileSync('src/campaign/campaign-courses.js', 'utf8');
  assert.ok(coursesSrc.includes('overpressurePhase = true') && coursesSrc.includes('lockdownFlashed = true'), 'C3 & C7 checkpoints must sync phase hazard flags');
  const aiSrc = readFileSync('src/combat/ai.js', 'utf8');
  assert.ok(aiSrc.includes('reactorVentCd || 0) <= 0'), 'AI must flee Reactor when overcharged & armed (reactorVentCd <= 0)');
  const spbSrc = readFileSync('src/world/arena-setpieces-b.js', 'utf8');
  assert.ok(spbSrc.includes('orb.y > 7.5'), 'Eden Nectar pickup must allow mid-bounce snatch while blocking canopy auto-pickup');

  // ---- Pillar 3: Story Engagement, Cut-Ins, Music, Comics & Dossier ----
  const storySrc = readFileSync('src/campaign/campaign-story-beats.js', 'utf8');
  assert.ok(storySrc.includes('hasStoryBonusBark') && !storySrc.includes("'hatchery_manifold',"), 'Story beats must guard bespoke barks and exclude hatchery_manifold from generic payoff');
  const motifSrc = readFileSync('src/campaign/comic-motifs.js', 'utf8');
  assert.ok(motifSrc.includes('protectPrio'), 'Cut-in priority guard protectPrio required');
  const musicSrc = readFileSync('src/core/music.js', 'utf8');
  assert.ok(musicSrc.includes('1.782'), 'Liberated dawn bar-4 bass must use clash-free [1.0, 1.5, 1.782, 2.0]');
  const dirSrc = readFileSync('src/campaign/campaign-director.js', 'utf8');
  assert.ok(dirSrc.includes('_stopDossierTape') && dirSrc.includes('ensureShadersWarmed'), 'Director must dedupe tape stop & warm shaders before courses');
  const comicDataA = readFileSync('src/campaign/comic-data.js', 'utf8');
  const comicDataB = readFileSync('src/campaign/comic-data-late.js', 'utf8');
  assert.ok(comicDataA.includes('ledgerOverrides') && comicDataB.includes('ledgerOverrides'), 'Mid-issue comic panels must include dynamic ledgerOverrides');

  // ---- Pillar 4: Shaders, Titans, Weather, Diorama, HUD, Hygiene & File Limits ----
  const buildShadSrc = readFileSync('src/gfx/build-shaders.js', 'utf8');
  assert.ok(buildShadSrc.includes('sunDir:') && buildShadSrc.includes('vFx.xy * 8.0'), 'build-shaders must expose SHADE.sunDir and align Tile 9 mullions 8x8');
  const hazSrc = readFileSync('src/world/hazards.js', 'utf8');
  assert.ok(hazSrc.includes('uSunDir') && hazSrc.includes('smoothstep(0.022, 0.055, pos.y)') && hazSrc.includes('vec3(0.014, 0.004, 0.024)'), 'Hazards must track dynamic uSunDir, smooth meniscus & true obsidian pearls');
  const pixelSrc = readFileSync('src/core/pixel.js', 'utf8');
  assert.ok(pixelSrc.includes('Math.hypot(sr, su)') && pixelSrc.includes('SHADE.sunDir.value.set('), 'Sun shafts must rotate 90deg along sun angle and update SHADE.sunDir');
  const pixShadSrc = readFileSync('src/core/pixel-shaders.js', 'utf8');
  assert.ok(pixShadSrc.includes('(shaftColor * shaftColor)'), 'Sun shafts must convert sRGB shaftColor to linear');
  const cupSrc = readFileSync('src/gfx/basilisk-cup.js', 'utf8');
  assert.ok(cupSrc.includes('ConstantAlphaFactor') && !cupSrc.includes('if (!isGlass)') && cupSrc.includes('gl_FragColor.a = uChar;'), 'Ice cubes must blend at ConstantAlpha while stamping uChar');
  const mantisSrc = readFileSync('src/titans/mantis-model.js', 'utf8');
  const ribbonSrc = readFileSync('src/gfx/weapon-ribbons.js', 'utf8');
  assert.ok(mantisSrc.includes('scytheTipL:') && ribbonSrc.includes('A?.scytheTipL') && ribbonSrc.includes('seg / 24'), 'Mantis ribbons must trace scytheTipL/R and saw-rim UVs must wrap seamlessly');
  const organSrc = readFileSync('src/titans/organ-anim.js', 'utf8');
  assert.ok(organSrc.includes('seg.userData._gOff') && organSrc.includes('J.neckL1'), 'Organ anim must stabilize gaster wave delta & compute per-head Hydra lookYaw');
  const yetiSrc = readFileSync('src/titans/yeti-model.js', 'utf8');
  assert.ok(!yetiSrc.includes('flex: 2.24'), 'Yeti strawberry crown must keep flex: 0 so seeds never submerge');
  const weatherSrc = readFileSync('src/gfx/weather.js', 'utf8');
  assert.ok(weatherSrc.includes('dd._cycId !== cycId') && weatherSrc.includes('Math.abs(Math.hypot(x - 15.5, y - 15.5) - 10.5)'), 'Weather ripples must use circular ring and deterministic cycle lock');
  const titleSceneSrc = readFileSync('src/ui/title-scene.js', 'utf8');
  assert.ok(titleSceneSrc.includes('hoverX - groundX'), 'Title diorama must compute Mantis reflection relative to boulevard groundX');
  const hudWorldSrc = readFileSync('src/ui/hud-world.js', 'utf8');
  const hudTelSrc = readFileSync('src/ui/hud-world-telemetry.js', 'utf8');
  assert.ok(hudWorldSrc.includes('dataset.c') && hudTelSrc.includes('dataset.c'), 'World HUD tags must cache last applied hex color in dataset.c');

  const mainCss = readFileSync('src/ui/style.css', 'utf8');
  const comicCss = readFileSync('src/campaign/comic-panel.css', 'utf8');
  assertCssHygiene(mainCss, 'style.css');
  assertCssHygiene(comicCss, 'comic-panel.css');
  assert.ok(!mainCss.includes('.boss-card.overclock .boss-badge'), 'Dead overclock badge CSS rule must be removed');
  assert.ok(/#ui-root\.mode-campaign\s+\.demo-chain-pill\s*\{\s*top:\s*214px;/.test(mainCss), 'Campaign demo-chain-pill must remain at 214px');

  ctx.city.setArena('downtown_bayfront');
  ctx.arenaEnv.reset();
  assert.equal(ctx.city.scene.userData.hasOccluding, false, 'Buildings must stay 100% opaque');

  for (const dir of ['src', 'tests']) {
    for (const file of listScripts(dir)) {
      const sz = statSync(file).size;
      assert.ok(sz <= 34816, `${file} exceeds 34,816 B limit (${sz} B)`);
    }
  }
}
