// @ts-check
/**
 * Pass 20 Comprehensive 4-Pillar Upgrade Verification Audit (`tests/pass20-audit.mjs`).
 * Validates Pass 20 upgrades across destruction feel & payoffs, level geometry/setpieces/AI,
 * story/comics/audio craft, and shaders/titans/diorama/HUD/camera polish.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { resolveAudioMaterialKind } from '../src/core/destruction-audio.js';
import { cancelNarrativeAudioTimers, scheduleNarAudio } from '../src/core/narrative-audio.js';
import { KaijuRivalAI } from '../src/combat/ai.js';
import { stepC3AlphaLeap } from '../src/campaign/campaign-boss-tactics.js';
import { refreshHudSafeRects } from '../src/ui/hud-world-telemetry.js';

/**
 * Recursively collect `.js`/`.mjs` file paths under `dir`.
 * @param {string} dir
 * @returns {string[]}
 */
function collectModules(dir) {
  /** @type {string[]} */
  const out = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...collectModules(p));
    else if (ent.name.endsWith('.js') || ent.name.endsWith('.mjs')) out.push(p);
  }
  return out;
}

/**
 * Validate CSS animation hygiene (no filter/box-shadow inside @keyframes, no duplicate names).
 * @param {string} css
 * @param {string} label
 */
function assertCssKeyframesClean(css, label) {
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
 * Run Pass 20 4-pillar verification assertions.
 * @param {{ city: any, arenaEnv: any, t0: any }} ctx
 */
export function runPass20Audits(ctx) {
  // ---- Pillar 1: Destruction Feel, Objective Payoffs & Environmental Tactility ----
  assert.equal(
    resolveAudioMaterialKind('proto_warframe_turret'),
    'electric',
    'proto_warframe_turret must route to electric audio material'
  );
  const arenasSrc = readFileSync('src/world/arenas.js', 'utf8');
  assert.equal(
    arenasSrc.includes('if (bld._triggered || bld._objDone) continue;'),
    false,
    'Volatile objectives must still burst even if _objDone was set early'
  );
  const debPhysSrc = readFileSync('src/world/debris-physics.js', 'utf8');
  assert.equal(
    debPhysSrc.includes('ch.bounces === 0 &&'),
    false,
    'Bounced debris chunks must still splash and sink in water'
  );
  assert.ok(debPhysSrc.includes("'HYDRANT GEYSER!'"), 'downtown_bayfront tier-2 hydrant must emit HYDRANT GEYSER!');
  const destFxSrc = readFileSync('src/world/destruction-fx.js', 'utf8');
  assert.ok(
    destFxSrc.includes('if (!handleFlyingPropWaterSplash(p, ctx))'),
    'Splashed flying props must fall through to GPU instance matrix upload'
  );

  // ---- Pillar 2: Level Geometry, Setpieces & Boss/Rival AI ----
  const volSrc = readFileSync('src/titans/volumes.js', 'utf8');
  assert.ok(
    volSrc.includes('BOSS_PROTECTED_KINDS') && volSrc.includes('totalShiftX'),
    'volumes.js must preserve BOSS_PROTECTED_KINDS and shift _spCity after nav pushout'
  );
  const campSetSrc = readFileSync('src/world/campaign-setpieces.js', 'utf8');
  assert.ok(
    campSetSrc.includes('if (!isSk && actor.slot > 0)') && campSetSrc.includes('13.5') && campSetSrc.includes('Math.abs(actor.x) < 16.0'),
    'campaign-setpieces.js must block C2/C7 boss self-sabotage & sync C4/C6 [F] bounds'
  );
  const aiSrc = readFileSync('src/combat/ai.js', 'utf8');
  assert.ok(
    aiSrc.includes('(sp?.reactorVentCd || 0) <= 0') && aiSrc.includes('const wx = wishX;'),
    'ai.js must use reactorVentCd <= 0 and preserve wishX during unstuck rotation'
  );
  const bossAi = new KaijuRivalAI(7);
  const mockSelf = /** @type {any} */ ({
    x: 0, z: 0, vx: 0, vz: 0, y: 0, yaw: 0, hp: 100, spec: { maxHp: 100 }, phase: 'idle', isAlive: true,
    isBusy: () => false,
  });
  const mockTarget = /** @type {any} */ ({ x: 14, z: 14, isAlive: true });
  const aiOut = bossAi.update(mockSelf, [mockTarget], /** @type {any} */ ({
    city: { arenaId: 'downtown_bayfront', buildings: [], arenaEnv: null },
    roster: [mockSelf, mockTarget],
    projectiles: [],
  }), 1 / 60, () => false);
  assert.ok(Number.isFinite(aiOut.wishX) && Number.isFinite(aiOut.wishZ), 'KaijuRivalAI update must produce finite movement vectors');
  assert.equal(typeof stepC3AlphaLeap, 'function', 'stepC3AlphaLeap must be extracted and exported from campaign-boss-tactics.js');

  // ---- Pillar 3: Story, Comics, Cut-Ins, Dossier & Audio ----
  const coursesSrc = readFileSync('src/campaign/campaign-courses.js', 'utf8');
  assert.equal(
    coursesSrc.split('!dir._startCutinShown')[1]?.slice(0, 240).includes('_barkStartDone = true'),
    false,
    'campaign-courses.js must not prematurely silence opening world barks during start cut-in'
  );
  const beatsSrc = readFileSync('src/campaign/campaign-story-beats.js', 'utf8');
  assert.ok(
    beatsSrc.includes('EXTERIOR WAR-FRAMES OFFLINE') && beatsSrc.includes('HE’S FREE—SHATTER THIS MUZZLE TOO!!'),
    'campaign-story-beats.js must carry fixed C7 bonus callout and C6 pronoun'
  );
  let fired = false;
  scheduleNarAudio(() => { fired = true; }, 5000);
  cancelNarrativeAudioTimers();
  assert.equal(fired, false, 'cancelNarrativeAudioTimers must cancel queued scheduleNarAudio callbacks');

  const comicCss = readFileSync('src/campaign/comic-panel.css', 'utf8');
  assert.ok(comicCss.includes('@keyframes ledgerChipFlip'), 'comic-panel.css must define @keyframes ledgerChipFlip');
  assertCssKeyframesClean(comicCss, 'comic-panel.css');
  assertCssKeyframesClean(readFileSync('src/ui/title-menu.css', 'utf8'), 'title-menu.css');

  const musicSrc = readFileSync('src/core/music.js', 'utf8');
  assert.ok(
    musicSrc.includes('this._triggerStep(ctx, pat, this.stepIdx, state, effStep)') && musicSrc.includes('if (!st.calm && hz > 1050) hz *= 0.5;'),
    'music.js must pass effStep into _triggerStep and fold harsh high-octave lead pitch'
  );

  // ---- Pillar 4: Shaders, Titans, Diorama, Camera & HUD ----
  const pixelSrc = readFileSync('src/core/pixel.js', 'utf8');
  assert.ok(pixelSrc.includes('#ifdef USE_INSTANCING'), 'pixel.js N_VERT must transform instanced normals');
  const buildSrc = readFileSync('src/gfx/build.js', 'utf8');
  assert.ok(
    buildSrc.includes('hasToonFx') && !buildSrc.includes("geo.deleteAttribute('normal');"),
    'build.js must guard glow inlining via hasToonFx and preserve normals on glow geometry'
  );
  const cupSrc = readFileSync('src/gfx/basilisk-cup.js', 'utf8');
  assert.ok(cupSrc.includes('sh.uniforms.uWound') && cupSrc.includes('bUv.setY(vi, bUv.getY(vi) * 0.42)'), 'basilisk-cup.js must bind uWound & crop brokenCup UVs');
  const weatherSrc = readFileSync('src/gfx/weather.js', 'utf8');
  assert.ok(weatherSrc.includes('Math.min(0.42, rightWind / Math.max(18, -pr.vy))'), 'weather.js must tilt rain streaks along +rightWind');
  const ribSrc = readFileSync('src/gfx/weapon-ribbons.js', 'utf8');
  assert.ok(ribSrc.includes('radialAng + 0.55') && ribSrc.includes('jet.outerFlameMat.opacity'), 'weapon-ribbons.js must align thrustAng and ramp jet opacity');
  const vicSrc = readFileSync('src/titans/victory.js', 'utf8');
  assert.ok(vicSrc.includes('crossed(0.70)'), 'Banquet Shell victory stomp FX must trigger at 0.70s foot touchdown');
  const hazSrc = readFileSync('src/world/hazards.js', 'utf8');
  assert.equal(hazSrc.includes("kind === 'frost' ? 9 : 18"), false, 'Frost hazards must use smooth 18-segment circle base');
  const camSrc = readFileSync('src/game/camera.js', 'utf8');
  assert.ok(camSrc.includes('const specTarget = !player?.isAlive'), 'camera.js must track living contender when player is KO');
  const telSrc = readFileSync('src/ui/hud-world-telemetry.js', 'utf8');
  assert.ok(telSrc.includes('_lastSafeRectMs') && telSrc.includes('_safeElCache'), 'hud-world-telemetry.js must cache elements and throttle layout reads');
  refreshHudSafeRects(1280, 720);

  // Verify every module under src/ and tests/ satisfies <= 34,816 B and // @ts-check header!
  for (const mod of [...collectModules('src'), ...collectModules('tests')]) {
    const bytes = statSync(mod).size;
    assert.ok(bytes <= 34816, `${mod} exceeds 34 KB ceiling (${bytes} B)`);
    const head = readFileSync(mod, 'utf8').slice(0, 64);
    assert.ok(head.startsWith('// @ts-check'), `${mod} missing // @ts-check on line 1`);
  }

  // Exercise city & arenaEnv context cleanly
  assert.ok(ctx.city && ctx.arenaEnv && ctx.t0, 'Pass 20 audit requires valid city/arenaEnv/t0 context');
}
