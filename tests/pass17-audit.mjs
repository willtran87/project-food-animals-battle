// @ts-check
/**
 * Pass 17 Comprehensive 4-Pillar Upgrade Verification Audit (`tests/pass17-audit.mjs`).
 * Validates Pass 17 fixes across destruction feel/spatial audio, level/boss/setpiece mechanics,
 * campaign story/comics/music/dossier polish, and shaders/ribbons/weather/title/AABB World HUD.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { clampWorldSafe, createWorldTelemetryNodes, dedupeStructPopup } from '../src/ui/hud-world-telemetry.js';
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
 * Run Pass 17 4-pillar upgrade assertions.
 * @param {{ city: any, arenaEnv: any, t0: any }} ctx
 */
export function runPass17Audits(ctx) {
  // ---- Pillar 1: Destruction Feel, Spatial Audio & Debris/Beam Payoffs ----
  const mainSrc = readFileSync('src/main.js', 'utf8');
  assert.ok(mainSrc.includes('this.audio?.setListener?.('), 'Spatial audio listener must update from camera look & yaw');
  const pixelSrc = readFileSync('src/core/pixel.js', 'utf8');
  assert.ok(pixelSrc.includes('this.shockT < 0.06 && strength < this.shockStrength'), 'Stronger shockwaves must not be clobbered same-frame');
  assert.ok(pixelSrc.includes('if (amt >= this.flash)'), 'Flash trigger must keep strongest active flash');
  const beamsSrc = readFileSync('src/combat/hydra-beams.js', 'utf8');
  assert.ok(beamsSrc.includes('_hitPt') && beamsSrc.includes('checkMortarBuildingHit'), 'Hydra beams must isolate right-head hit vectors & mortar live compartments');
  const wpGeoSrc = readFileSync('src/combat/arena-weapon-geo.js', 'utf8');
  assert.ok(wpGeoSrc.includes('checkHurledPropSetpieceHit') && wpGeoSrc.includes('emitProjectileGlanceFx'), 'Hurled weapons & chip hits need setpiece hit & glance FX');
  const debrisSrc = readFileSync('src/world/city-debris.js', 'utf8');
  assert.ok(debrisSrc.includes('gd.mat = resolveDebrisClatterMat(kind, false)'), 'Steel girders must resolve metallic debris clatter');

  // ---- Pillar 2: Levels, Setpieces & Boss Tactics ----
  const campGeoSrc = readFileSync('src/world/campaign-setpieces-geo.js', 'utf8');
  assert.ok(campGeoSrc.includes('stepC4CableCheck') && campGeoSrc.includes('stepC6TrainDerailFall'), 'C4/C6 extracted helpers must live in campaign-setpieces-geo');
  const campSetSrc = readFileSync('src/world/campaign-setpieces.js', 'utf8');
  assert.ok(campSetSrc.includes('st.vatWarnT') && campSetSrc.includes('st.trainZ > -58'), 'C3 vat steam burst & C6 shuttle derail window must be gated cleanly');
  const campArenasB = readFileSync('src/world/campaign-arenas-b.js', 'utf8');
  assert.ok(campArenasB.includes('[[-64, -28, -0.22], [64, 26, 0.22]]'), 'Railyard overpasses must clear center tracks and bridges');
  const dmgSetSrc = readFileSync('src/world/arena-setpieces-dmg.js', 'utf8');
  const setBSrc = readFileSync('src/world/arena-setpieces-b.js', 'utf8');
  assert.ok(dmgSetSrc.includes('dCore < 9.5') && dmgSetSrc.includes('regrowT = 16.0') && setBSrc.includes('fla.regrowT -= dt'), 'Downtown Reactor [F] & Eden lilypad regrowth must be wired');
  const bossTacSrc = readFileSync('src/campaign/campaign-boss-tactics.js', 'utf8');
  assert.ok(bossTacSrc.includes('setTelegraph?.(2,'), 'C1 Shell-Drop must use non-conflicting telegraph slot 2');
  ctx.city.setArena('downtown_bayfront');
  ctx.arenaEnv.reset();
  assert.ok(
    ctx.city.setpieceOccluders?.some((/** @type {any} */ o) => o.x === 8.2 && o.z === 8.2 && o.h === 22.4),
    'Downtown SE tesla pylon occluder must be registered'
  );
  const tallBld = ctx.city.buildings.find((/** @type {any} */ b) => (b.maxStandingH ?? b.h) >= 10);
  assert.ok(tallBld, 'Downtown must have a tall building for opacity regression test');
  ctx.city.updateOcclusion(
    { x: -0.5, y: -0.5, z: -0.5 },
    { x: tallBld.x - 4, y: 12, z: tallBld.z - 4 },
    { x: tallBld.x - 4, y: 12, z: tallBld.z - 4 },
    0.1
  );
  assert.equal(tallBld.occluding, 0, 'Buildings must remain solid opaque when fighters walk behind them');
  assert.equal(ctx.city.scene.userData.hasOccluding, false, 'Scene occlusion pass must remain disabled');

  // ---- Pillar 3: Story, Comics, Adaptive Music, Narrative Audio & Dossier ----
  const musicSrc = readFileSync('src/core/music.js', 'utf8');
  assert.ok(musicSrc.includes("st.era !== 'skirmish'") && musicSrc.includes('st.comicClimax') && musicSrc.includes('_playBunkerHum'), 'Music must gate motif by era, lift climax brass, and hum in vaults');
  const beatsSrc = readFileSync('src/campaign/campaign-story-beats.js', 'utf8');
  assert.ok(beatsSrc.includes('_seenAllyIds') && beatsSrc.includes("'Pen open'") && beatsSrc.includes('playTabsVoice?.(true)'), 'Story beats must handle freed-cub variety, nursery pen callout, and bonus voices');
  const comicFxSrc = readFileSync('src/campaign/comic-fx.js', 'utf8');
  const cutinArtSrc = readFileSync('src/campaign/comic-cutin-art.js', 'utf8');
  assert.ok(comicFxSrc.includes("cue === 'tesla_cage'") && cutinArtSrc.includes('drawCutInZapArcs'), 'Tesla cage & zap cut-in FX must be active');
  const dirSrc = readFileSync('src/campaign/campaign-director.js', 'utf8');
  assert.ok(dirSrc.includes('this.courseNum === 7 ? 4.0') && dirSrc.includes('playVanceChime?.(this.courseNum >= 4)'), 'Course 7 outro hold & fail voices must match story arc');
  const lateComicSrc = readFileSync('src/campaign/comic-data-late.js', 'utf8');
  assert.ok(lateComicSrc.includes('rival2Layout:') && lateComicSrc.includes('duration: 3.6'), 'Issue #5 outro Yeti continuity & concise C7 bulkhead cut-in must be set');
  const motifsSrc = readFileSync('src/campaign/comic-motifs.js', 'utf8');
  assert.equal(motifsSrc.includes("spec.id === 'radio_jam' || spec.id === 'hesitation_seed'"), false, 'radio_jam must not wear Sato comms badge');
  const narSrc = readFileSync('src/core/narrative-audio.js', 'utf8');
  assert.ok(narSrc.includes("u.includes('GLUB')) return 'sfx-bio'") && narSrc.includes('playThunderRoll'), 'Narrative audio must classify GLUB as bio & trigger thunder roll');
  const panelSrc = readFileSync('src/campaign/comic-panel.js', 'utf8');
  const markupSrc = readFileSync('src/campaign/comic-markup.js', 'utf8');
  assert.ok(markupSrc.includes('dir-reverse') && panelSrc.includes('i <= this.revealedIdx'), 'Comic panel must flip reversed dialogue rows & update active ledger');
  const dossierSrc = readFileSync('src/campaign/campaign-dossier.js', 'utf8');
  assert.ok(PEOPLE.glacier(3).status === 'Retreated' && dossierSrc.includes("'nobody knows'"), 'The chapter screen must follow the characters and hide how course 7 ends');

  // ---- Pillar 4: Shaders, Ribbons, Weather, Title Diorama & Full-AABB World HUD ----
  const buildShadSrc = readFileSync('src/gfx/build-shaders.js', 'utf8');
  assert.ok(buildShadSrc.includes('float isBio = step(diffuseColor.r * 1.15 + 0.04, diffuseColor.g) * step(7.5, vFx.w);'), 'isBio must gate on flex >= 7.5 so Dragon Wok broth stays gold');
  assert.ok(buildShadSrc.includes('vFx.xy * 8.0') && buildShadSrc.includes('if (kbWy <= 0.68)'), 'Office mullions must align 8x8 & frostGlint must gate below roofs');
  const campArenasA = readFileSync('src/world/campaign-arenas-a.js', 'utf8');
  assert.ok(campArenasA.includes('b.flex(8.0);'), 'Hatchery jadeWater trenches must opt into flex(8.0) bio shader');
  const pixShadSrc = readFileSync('src/core/pixel-shaders.js', 'utf8');
  assert.ok(pixShadSrc.includes('outlineHue * outlineHue') && pixShadSrc.includes('(sp * screenTexels + 1.0 + frac) / compSize'), 'Linear outlineHue & aligned bloom UVs required');
  assert.ok(pixelSrc.includes('this.composeMat.uniforms.shaftDir.value.set('), 'Sun shaft dir must update from rotating camera basis');
  const ribbonSrc = readFileSync('src/gfx/weapon-ribbons.js', 'utf8');
  assert.ok(ribbonSrc.includes('tex.flipY = false;') && ribbonSrc.includes('ADD_RGB_BLEND') && ribbonSrc.includes('makeRimAlphaMap'), 'Ribbons must preserve alpha & rim alphaMap');
  const weatherSrc = readFileSync('src/gfx/weather.js', 'utf8');
  assert.ok(weatherSrc.includes('THREE.CustomBlending') && weatherSrc.includes('rightWind'), 'Weather must preserve destination alpha and tilt relative to camera yaw');
  const hazSrc = readFileSync('src/world/hazards.js', 'utf8');
  assert.ok(hazSrc.includes('transpose(inverse(mat3(modelMatrix)))'), 'Hazards vertex shader must use inverse-transpose normal matrix');
  const envFxSrc = readFileSync('src/ui/title-env-fx.js', 'utf8');
  assert.ok(envFxSrc.includes('baseKind: i % 4') && envFxSrc.includes('this.particles[i].baseKind'), 'Title particles must restore baseKind when leaving rain biomes');

  // Behavioral checks for AABB World HUD clamping & dedupe/cap
  const clEdge = clampWorldSafe(1275, 5, 1280, 720, 76, 112, 86, 84, 30, 1);
  assert.ok(clEdge.x <= 1280 - 76 - 84, `AABB right clamp failed: x=${clEdge.x}`);
  assert.ok(clEdge.y >= 112 + 30, `AABB top clamp with anchorY=1 failed: y=${clEdge.y}`);
  const clBot = clampWorldSafe(500, 718, 1280, 720, 76, 112, 86, 40, 24, 0);
  assert.ok(clBot.y <= 720 - 86 - 24, `AABB bottom clamp with anchorY=0 failed: y=${clBot.y}`);
  const fakePop = [{ active: true, wx: 0, wy: 8, wz: 0, age: 0.65, dur: 1.05, el: /** @type {any} */ ({ textContent: 'WALL!' }), _baseTxt: 'WALL!', _dupeCnt: 1 }];
  assert.equal(dedupeStructPopup(fakePop, 'WALL!', 60, 0), true, 'dedupeStructPopup must merge duplicates within 0.85s and 78u');
  assert.equal(createWorldTelemetryNodes(null).structPopups.length, 0);

  // CSS Hygiene & File Size Enforcement (<= 34,816 B)
  const mainCss = readFileSync('src/ui/style.css', 'utf8');
  const comicCss = readFileSync('src/campaign/comic-panel.css', 'utf8');
  assertCssHygiene(mainCss, 'style.css');
  assertCssHygiene(comicCss, 'comic-panel.css');
  assert.ok(/#ui-root\.mode-campaign\s+\.demo-chain-pill\s*\{\s*top:\s*214px;/.test(mainCss), 'Campaign demo-chain-pill must remain at 214px');
  for (const dir of ['src', 'tests']) {
    for (const file of listScripts(dir)) {
      const sz = statSync(file).size;
      assert.ok(sz <= 34816, `${file} exceeds 34,816 B limit (${sz} B)`);
    }
  }
}
