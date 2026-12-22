// @ts-check
/**
 * Pass 14 Master Upgrade Audits (`tests/pass14-audit.mjs`).
 * Invoked by `tests/arena-audit.mjs` after Pass 13 audits to keep every module <= 34,816 B.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { IsometricKaijuCamera } from '../src/game/camera.js';
import { isArenaWaterZone } from '../src/world/arenas.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { layoutWorldOverTags } from '../src/ui/hud-world-telemetry.js';
import { playTapePlaybackSfx, playTabsVoiceSfx } from '../src/core/narrative-audio.js';
import { ISSUE_6_CUTINS, ISSUE_6_INTRO, ISSUE_7_CUTINS, ISSUE_7_EPILOGUE, COURSE_BONUS_LOGS } from '../src/campaign/comic-data-late.js';

/**
 * Recursively collect all `.js`/`.mjs` files under `dir`.
 * @param {string} dir
 * @param {string[]} [out]
 * @returns {string[]}
 */
function listScripts(dir, out = []) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) listScripts(p, out);
    else if (ent.name.endsWith('.js') || ent.name.endsWith('.mjs')) out.push(p);
  }
  return out;
}

/** @param {string} css @param {string} label */
function assertCssHygiene(css, label) {
  const re = /@keyframes\s+([a-zA-Z0-9_-]+)\s*\{/g;
  const seen = new Set();
  let m;
  while ((m = re.exec(css)) !== null) {
    assert.equal(seen.has(m[1]), false, `${label} duplicate @keyframes "${m[1]}"`);
    seen.add(m[1]);
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < css.length && depth > 0) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
      i++;
    }
    const body = css.slice(m.index + m[0].length, i - 1);
    assert.equal(/\b(?:filter|box-shadow)\s*:/.test(body), false, `${label} @keyframes ${m[1]} forbids filter/box-shadow`);
  }
}

/**
 * Run all 8 Pass 14 Master Upgrade audit suites.
 * @param {{ city: any, arenaEnv: any, fx: any, audio: any, resCity: any, t0: any, y0: any }} ctx
 */
export function runPass14Audits({ city, arenaEnv, resCity, audio, t0, y0 }) {
  // 1. Destruction Camera Distance Attenuation, Crown Rotation Order & Volatile Gate
  const mockPx = /** @type {any} */ ({ W: 1280, H: 720, camDist: 195, camera: new THREE.OrthographicCamera(-20, 20, 12, -12, 1, 300) });
  const camNear = new IsometricKaijuCamera(mockPx);
  const camFar = new IsometricKaijuCamera(mockPx);
  camNear.addDestructionPulse(2, 2, 0.8, 0.8, 1.5, 0.4);
  camFar.addDestructionPulse(140, 140, 0.8, 0.8, 1.5, 0.4);
  assert.ok(camNear.rumbleAmp > camFar.rumbleAmp, 'Closer destruction must produce stronger camera rumble than distant destruction');
  const ruinSrc = readFileSync('src/world/ruin-fx.js', 'utf8');
  assert.ok(ruinSrc.includes("rotation.order = 'YXZ'"), 'Fallen centerpiece crown must use YXZ Euler order');
  const arenasSrc = readFileSync('src/world/arenas.js', 'utf8');
  assert.ok(arenasSrc.includes('getBuildingIntegrity(bld) <= 0.35'), 'Volatile building rupture must require bld.destroyed or <= 35% integrity');
  const citySrc = readFileSync('src/world/city.js', 'utf8');
  assert.ok(citySrc.includes('const recoiled = new Set()'), 'city.js must track per-strike building recoils cleanly');

  // 2. Arena Static Colliders, Water Zones, Setpieces & Campaign C2/C5 Physics
  const campArenasA = readFileSync('src/world/campaign-arenas-a.js', 'utf8');
  assert.ok(campArenasA.includes('hw: 2.0, hd: 7.2') && campArenasA.includes('x: 64, z: 54, hw: 4.5, hd: 4.5'), 'coastal_agro_port must register gantry crane & East lighthouse colliders');
  assert.equal(isArenaWaterZone('harbor_pier', -30.5, -35.5), false, 'Widened NW lighthouse exclusion must keep (-30.5, -35.5) dry');
  const spSrc = readFileSync('src/world/arena-setpieces.js', 'utf8');
  assert.ok(spSrc.includes('trainDerailDur') && spSrc.includes('_splashCd'), 'arena-setpieces.js must track trainDerailDur and reset _splashCd');
  const campSpSrc = readFileSync('src/world/campaign-setpieces.js', 'utf8');
  assert.ok(campSpSrc.includes('const mOwner = -1;'), 'C2 cryo-mortars must pass owner = -1 so Hazard Slam rewards fire');

  // 3. Boss Tactics, Valid Telegraph Kinds, C7 Beam Slot 2, AI Steering & Minions
  const bossTacticsSrc = readFileSync('src/campaign/campaign-boss-tactics.js', 'utf8');
  const bossAiSrc = readFileSync('src/campaign/campaign-boss-ai.js', 'utf8');
  assert.equal(/setTelegraph\??\.\([^)]*'heavy'/.test(bossTacticsSrc), false, 'campaign-boss-tactics.js must not pass unsupported "heavy" telegraph kind');
  assert.equal(/setTelegraph\??\.\([^)]*'heavy'/.test(bossAiSrc), false, 'campaign-boss-ai.js must not pass unsupported "heavy" telegraph kind');
  assert.ok(bossTacticsSrc.includes("setBeam?.(2,") && !bossTacticsSrc.includes("setBeam?.(1,"), 'C7 ally covering beam must use slot 2 (never Hydra slot 1)');
  assert.ok(bossTacticsSrc.includes('export function stepC5WardenNova') && bossTacticsSrc.includes('export function resolveHerdObjectiveTarget'));
  assert.ok(bossAiSrc.includes('first_muzzle_reaper') && bossAiSrc.includes('freedPens?.has?.'));

  const aiSrc = readFileSync('src/combat/ai.js', 'utf8');
  assert.ok(aiSrc.includes('const allowSp = resolver.city?.campaignMode === false;'), 'AI setpiece triggers must be restricted to Skirmish mode');
  assert.ok(aiSrc.includes('let steerGoal = null;'), 'Skirmish setpiece steering must run before hazard/water avoidance without early return');
  const minSrc = readFileSync('src/combat/minions.js', 'utf8');
  assert.ok(minSrc.includes('c2Lock') && minSrc.includes('damageArea(tgt.x, tgt.z, 7.5, 2, 95, owner.slot)'), 'Minion assist must honor C2 seawall lock and pass owner.slot');

  // 4. Story, Comics, Music & Narrative Audio
  assert.equal(ISSUE_6_INTRO.panels[2].shot.collarZap, true, 'Issue #6 Intro P3 must enable collarZap');
  assert.equal(ISSUE_6_CUTINS.first_muzzle_reaper?.focusTarget, 'mantis');
  assert.equal(ISSUE_6_CUTINS.first_muzzle_glacier?.focusTarget, 'yeti');
  assert.ok(ISSUE_7_EPILOGUE.panels[3].telemetry?.includes('HYDRA'), 'Dawn epilogue P4 telemetry must reference quiet Hydra');
  assert.ok(ISSUE_7_CUTINS.start.kicker.includes('Hospitality'), 'Issue #7 start cut-in must use polite T.A.B.S. Hospitality framing');
  assert.equal(COURSE_BONUS_LOGS[5].includes('All four'), false, 'Course 5 bonus log must hold true for >= 1 freed pen');

  const panelSrc = readFileSync('src/campaign/comic-panel.js', 'utf8');
  const layerSrc = readFileSync('src/campaign/comic-layers.js', 'utf8');
  assert.ok((panelSrc + layerSrc).includes('vault_interior') && panelSrc.includes('--auto-frac'), 'comic-panel/layers must map vault_interior ambience and drive --auto-frac');
  const musicSrc = readFileSync('src/core/music.js', 'utf8');
  assert.ok(musicSrc.includes('vault_interior:') && musicSrc.includes('const isAct1') && musicSrc.includes('const isAct3'), 'music.js must define vault_interior and 3-act percussion');
  playTabsVoiceSfx(audio, false);
  playTabsVoiceSfx(audio, true);
  for (const k of ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'blackbox']) playTapePlaybackSfx(audio, k);
  const narSrc = readFileSync('src/core/narrative-audio.js', 'utf8');
  assert.ok(narSrc.includes('dualRoar ? 190 : 0') && narSrc.includes("storyProp === 'umbilical_beams'"));

  // 5. Campaign Director & Anti-Spoiler Dossier
  const dirSrc = readFileSync('src/campaign/campaign-director.js', 'utf8');
  assert.equal(dirSrc.includes('hudWorld'), false, 'campaign-director.js must use hud.world (never hudWorld)');
  assert.ok(dirSrc.includes('61.5% INSULATION CRACKING') && dirSrc.includes('this._outroDelay = this.courseNum === 5 ? 6.6'));
  assert.ok(dirSrc.includes("if (code === 'Enter')") && dirSrc.includes('prevCardScroll'));
  const dosSrc = readFileSync('src/campaign/campaign-dossier.js', 'utf8');
  assert.ok(dosSrc.includes("c === 6\n") || dosSrc.includes('c === 6 ?') || dosSrc.includes("c === 6\r\n"), 'Dossier must branch Course 6 separately from Course 7');
  assert.ok(dosSrc.includes('title="Click to inspect'), 'Dossier cast badges must include hover inspect tooltip');

  // 6. Shaders, Lighting, Weather & Titan/Minion Rim Telemetry
  const pixSrc = readFileSync('src/core/pixel-shaders.js', 'utf8');
  assert.ok(pixSrc.includes('smoothstep(0.52, 0.98, vUv.y)') && pixSrc.includes('1.0 - vUv.y'), 'pixel-shaders.js must anchor ground mist high on ortho UV');
  const bldShSrc = readFileSync('src/gfx/build-shaders.js', 'utf8');
  assert.ok(bldShSrc.includes('uniform float uDark;') && bldShSrc.includes('kbN.y > 0.68') && bldShSrc.includes('kbCls < 8.5'));
  t0.resetAt(0, 0, 0);
  t0.boil = 100;
  /** @type {any} */ (t0)._collarShockT = 0;
  updateTitanAnimation(t0, 1 / 60, () => {}, false);
  assert.ok(t0.rig.mat.userData.rim.value >= 0.65, '100% Overboil must raise rim intensity');
  /** @type {any} */ (t0)._collarShockT = 0.5;
  updateTitanAnimation(t0, 1 / 60, () => {}, false);
  assert.ok(t0.rig.mat.userData.rimColor.value.b > 0.9, 'Collar shock must tint rim electric cyan');
  /** @type {any} */ (t0)._collarShockT = 0;
  t0.boil = 0;
  const wthSrc = readFileSync('src/gfx/weather.js', 'utf8');
  assert.ok((wthSrc.includes('Math.sin(cyc * Math.PI) * 0.35') || wthSrc.includes('dd._cycId !== cycId')) && wthSrc.includes('sx: 0.24'));

  // 7. HUD Overlap Repulsion, Title Env Rain & CSS Guard
  const fakeEl = () => /** @type {any} */ ({ style: { transform: '' } });
  const aTag = { el: fakeEl(), x: 200, y: 240, anchor: 'translate(-50%, -100%)' };
  const bTag = { el: fakeEl(), x: 204, y: 242, anchor: 'translate(-50%, -100%)' };
  layoutWorldOverTags([aTag, bTag], 30, 128, 102);
  assert.notEqual(aTag.y, bTag.y, 'layoutWorldOverTags must vertically separate colliding projected labels');
  const titleFxSrc = readFileSync('src/ui/title-env-fx.js', 'utf8');
  assert.ok(titleFxSrc.includes('p.kind = 4') && titleFxSrc.includes('changed && this.particles'));
  const comicCss = readFileSync('src/campaign/comic-panel.css', 'utf8');
  const styleCss = readFileSync('src/ui/style.css', 'utf8');
  assert.ok(comicCss.includes('.comic-reply-balloon') && comicCss.includes('--auto-frac') && comicCss.includes('.dcs-badge.interactive::after'));
  assert.ok(styleCss.includes('top: 214px;'), 'style.css must clear campaign standoff banner with .demo-chain-pill');
  assertCssHygiene(comicCss, 'comic-panel.css');
  assertCssHygiene(styleCss, 'style.css');

  // 8. Script Byte Budget Ceiling (<= 34,816 B)
  for (const file of listScripts('src').concat(listScripts('tests'))) {
    const sz = statSync(file).size;
    assert.ok(sz <= 34816, `Module byte budget exceeded (<= 34,816 B): ${file} is ${sz} B`);
  }
  assert.ok(resCity && city && arenaEnv && y0);
}
