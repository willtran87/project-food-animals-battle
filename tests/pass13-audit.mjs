// @ts-check
/**
 * Pass 13 Master Upgrade Audits (`tests/pass13-audit.mjs`).
 * Invoked by `tests/arena-audit.mjs` after Pass 12 audits to keep every test module <= 34,816 B.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { KEY_CLASS, KEY_TILE } from '../src/gfx/atlas-patterns.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { IsometricKaijuCamera } from '../src/game/camera.js';
import { isArenaWaterZone } from '../src/world/arenas.js';
import { findRipPromptTarget } from '../src/combat/arena-weapon-geo.js';
import { KaijuRivalAI } from '../src/combat/ai.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { buildMelonMintMantisRig } from '../src/titans/mantis-model.js';
import { HudWorldOverlay } from '../src/ui/hud-world.js';
import { classifySfxTheme, playComicPanelRevealAudio, playTapePlaybackSfx } from '../src/core/narrative-audio.js';
import { ISSUE_2_CUTINS, ISSUE_2_OUTRO, ISSUE_4_OUTRO } from '../src/campaign/comic-data.js';
import { ISSUE_4_CUTINS, ISSUE_6_OUTRO, ISSUE_7_CUTINS } from '../src/campaign/comic-data-late.js';

/**
 * Check zero `filter:`/`box-shadow:` properties inside CSS `@keyframes` blocks and zero duplicate `@keyframes` names.
 * @param {string} css
 * @param {string} fileLabel
 */
function assertCssKeyframeHygiene(css, fileLabel) {
  const re = /@keyframes\s+([a-zA-Z0-9_-]+)\s*\{/g;
  const seen = new Set();
  let m;
  while ((m = re.exec(css)) !== null) {
    const name = m[1];
    assert.equal(seen.has(name), false, `${fileLabel} duplicate @keyframes "${name}"`);
    seen.add(name);
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < css.length && depth > 0) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
      i++;
    }
    const body = css.slice(m.index + m[0].length, i - 1);
    assert.equal(/\b(?:filter|box-shadow)\s*:/.test(body), false, `${fileLabel} @keyframes ${name} must not animate filter/box-shadow`);
  }
}

/**
 * Run all 8 Pass 13 Master Upgrade audit suites.
 * @param {{ city: any, arenaEnv: any, hazards: any, fx: any, audio: any, resCity: any, t0: any, y0: any, roster: any }} ctx
 */
export function runPass13Audits({ city, arenaEnv, hazards, fx, audio, resCity, t0, y0, roster }) {
  // 1. Destruction & Debris Pools / Setpiece Damage Telemetry
  assert.ok(city.debris.slabs.length >= 560, `Expected SLAB_POOL >= 560, got ${city.debris.slabs.length}`);
  assert.ok(city.debris.girders.length >= 240, `Expected GIRDER_POOL >= 240, got ${city.debris.girders.length}`);
  city.debris.reset();
  city.debris.slabs[0].active = true;
  city.debris.slabs[0].settled = false;
  city.debris.slabs[0].vy = 9.0;
  city.debris._slabHead = 0;
  city.debris.spawnArchitecturalDebris('brick', 0, 8, 0, 6, 6, 1, 0, 2, 0);
  assert.equal(city.debris.slabs[0].vy, 9.0, 'allocDebrisSlot must prefer settled slots over airborne debris');

  city.setArena('downtown_bayfront');
  arenaEnv.reset();
  const car = city.streetProps.find((/** @type {any} */ p) => !p.crushed);
  assert.ok(car);
  const crush0 = city.crushedPropsCount;
  city.consumeStreetProp(car);
  assert.equal(car.crushed, true, 'consumeStreetProp must mark prop as crushed');
  assert.equal(city.crushedPropsCount, crush0 + 1, 'consumeStreetProp must increment crushedPropsCount once');
  city.consumeStreetProp(car);
  assert.equal(city.crushedPropsCount, crush0 + 1, 'consumeStreetProp must be idempotent when already crushed');
  const dmgBld = city.buildings.find((/** @type {any} */ b) => !b.destroyed);
  assert.ok(dmgBld);
  const dbRes = city.damageBuilding(dmgBld, dmgBld.x, dmgBld.z, 2, 120);
  assert.ok(dbRes === 0 || dbRes === 1 || dbRes === 2, `damageBuilding must return 0|1|2, got ${dbRes}`);
  const spDmg = arenaEnv.setpieces.damageAt(8.2, 8.2, 6, 140, t0);
  assert.ok(spDmg && typeof spDmg.hits === 'number' && typeof spDmg.broke === 'number' && typeof spDmg.matKind === 'string' && typeof spDmg.hpFrac === 'number', 'damageSetpieceAt must return structured result');

  // Regular building strike hitstop === 0
  const reg = city.buildings.find((/** @type {any} */ b) => !b.destroyed && !b.volatileKind);
  if (reg) {
    t0.resetAt(reg.x, reg.z - reg.d * 0.5 - 5.5, 0);
    y0.resetAt(0, -68, 0);
    t0.startMove('light', 0);
    t0.phase = 'active';
    t0.phaseTime = t0.phaseDur * 0.5;
    resCity.update([t0, y0], 1 / 60);
    assert.equal(t0.hitstopTimer, 0, 'Regular building melee strike must keep hitstopTimer === 0');
  }

  // 2. Wall-Splat & Hazard Slam (`melon_mint_mantis` immunity, `_brineShredTimer`, `butter` extra armor damage, shader uKind)
  assert.equal(hazards.butterMat.uniforms.uKind.value, 0);
  assert.equal(hazards.frostMat.uniforms.uKind.value, 1);
  assert.equal(hazards.tapiocaMat.uniforms.uKind.value, 2);
  assert.equal(hazards.mintMat.uniforms.uKind.value, 3);
  assert.ok(hazards.butterMat.uniforms.uPixOff, 'Hazard shader must wire uPixOff uniform');

  hazards.reset();
  const mantisF =
    roster.find((/** @type {any} */ f) => f.spec.id === 'melon_mint_mantis') ||
    new TitanFighter(2, TITAN_SPECS.melon_mint_mantis, buildMelonMintMantisRig());
  mantisF.resetAt(12, 12, 0);
  mantisF.knockVx = 16;
  hazards.spawn('mint_acid', 12, 12, 7.0, 10, t0.slot);
  assert.equal(hazards.tryHazardSlam(mantisF, [t0, mantisF], resCity), false, 'melon_mint_mantis must be immune to own mint_acid hazard slam');

  hazards.reset();
  y0.resetAt(12, 12, 0);
  y0._brineShredTimer = 0;
  y0.knockVx = 16;
  hazards.spawn('mint_acid', 12, 12, 7.0, 10, t0.slot);
  assert.equal(hazards.tryHazardSlam(y0, [t0, y0], resCity), true, 'Non-immune Titan slammed into mint_acid must trigger Hazard Slam');
  assert.ok((y0._brineShredTimer || 0) > 0, 'mint_acid Hazard Slam must apply _brineShredTimer');

  // 3. Arena & Setpiece Geometry / Water Zone Exclusions
  assert.equal(isArenaWaterZone('harbor_pier', -28.5, -34.5), false, 'Harbor Pier lighthouse plinth must be excluded from water zone');
  assert.equal(isArenaWaterZone('lantern_market', 9.2, 34.5), false, 'Lantern Market firework pier must be excluded from water zone');
  city.setArena('downtown_bayfront');
  arenaEnv.reset();
  const pylons = arenaEnv.setpieces.obelisks || [];
  assert.equal(pylons.length, 4);
  for (const py of pylons) {
    assert.ok(Math.abs(Math.abs(py.x) - 8.2) < 0.25 && Math.abs(Math.abs(py.z) - 8.2) < 0.25, `Downtown Tesla Pylon should sit at (±8.2, ±8.2), got (${py.x}, ${py.z})`);
  }

  // 4. Story, Audio & Dossier Checks
  assert.equal(typeof playComicPanelRevealAudio, 'function');
  assert.equal(classifySfxTheme('CHIRP!!'), 'sfx-bio');
  for (const tk of ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'blackbox']) {
    playTapePlaybackSfx(audio, tk);
  }
  const dossierSrc = readFileSync('src/campaign/campaign-dossier.js', 'utf8');
  assert.equal(dossierSrc.includes('Chef Handler'), false, 'campaign-dossier.js must not contain "Chef Handler" typo');
  assert.ok(ISSUE_2_OUTRO.panels[2].ledgerOverrides?.length, 'Issue #2 Outro P3 must define ledgerOverrides');
  assert.ok(ISSUE_4_OUTRO.panels[2].ledgerOverrides?.length, 'Issue #4 Outro P3 must define ledgerOverrides');
  assert.ok(ISSUE_6_OUTRO.panels[1].ledgerOverrides?.length, 'Issue #6 Outro P2 must define ledgerOverrides');
  assert.equal(ISSUE_2_CUTINS.enforcer_surge.text.includes('sidestep'), false, 'enforcer_surge cut-in text must stay diegetic');
  assert.equal(ISSUE_4_CUTINS.reaper_overdrive.text.includes('[F]'), false, 'reaper_overdrive cut-in text must stay diegetic');
  assert.ok(ISSUE_7_CUTINS.umbilical_severed.text.startsWith('ALERT:'), 'umbilical_severed must speak as T.A.B.S. alert');
  assert.ok(ISSUE_7_CUTINS.umbilical_two.text.startsWith('WARNING:'), 'umbilical_two must speak as T.A.B.S. warning');

  // 5. Shaders, Atlas & Titan Rim Priority
  for (const key of ['base', 'core', 'rebar', 'dark', 'iron', 'clasp', 'copper']) {
    assert.notEqual(KEY_TILE[key], undefined, `Atlas must map "${key}"`);
    assert.notEqual(KEY_CLASS[key], undefined, `Atlas must classify "${key}"`);
  }
  const shaderSrc = readFileSync('src/gfx/build-shaders.js', 'utf8');
  const idxBounce = shaderSrc.indexOf('if (uChar >= 0.75 && kbN.y < -0.15)');
  const idxWet = shaderSrc.indexOf('if (uWet > 0.01)');
  assert.ok(idxBounce > 0 && idxWet > idxBounce, 'Dry bounce/frost glint blocks must be hoisted above if (uWet > 0.01)');

  t0.resetAt(0, 0, 0);
  t0._brineShredTimer = 1.5;
  updateTitanAnimation(t0, 1 / 60, () => {}, false);
  const rcBr = t0.rig.mat.userData.rimColor.value;
  assert.ok(rcBr.g > 0.9 && rcBr.r < 0.5, '_brineShredTimer must tint rim green when higher-priority states are inactive');
  t0._brineShredTimer = 0;
  updateTitanAnimation(t0, 1 / 60, () => {}, false);
  const rcDef = t0.rig.mat.userData.rimColor.value;
  assert.ok(Math.abs(rcDef.r - 1.0) < 0.02 && Math.abs(rcDef.g - 0.94) < 0.02, 'Rim color must cleanly reset to default cream');

  // 6. Camera & HUD
  const mockPx = /** @type {any} */ ({ W: 1280, H: 720, camDist: 195, camera: new THREE.OrthographicCamera(-20, 20, 12, -12, 1, 300) });
  const cam = new IsometricKaijuCamera(mockPx);
  cam.addDestructionPulse(1.2, -1);
  assert.ok(cam.rollTilt < 0 && cam.rumbleAmp > 0, 'addDestructionPulse must set rollTilt and rumbleAmp');
  cam.update(t0, [y0], false, 0, 0.5, false);
  assert.ok(Math.abs(cam.rollTilt) < 0.005, 'Camera rollTilt must damp cleanly toward 0');

  city.setArena('downtown_bayfront');
  arenaEnv.reset();
  const monoTarget = city.buildings.find((/** @type {any} */ b) => b.kind === 'monorail_span' || b.kind === 'monorail_long' || b.kind === 'skyrail_span');
  if (monoTarget) {
    t0.resetAt(monoTarget.x, monoTarget.z, 0);
    const rip = findRipPromptTarget(city, t0, 'F');
    assert.ok(rip && rip.label.includes('RIP'), 'findRipPromptTarget must detect rippable structure');
  }

  const mkEl = () => /** @type {any} */ ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, textContent: '' });
  const hud = new HudWorldOverlay({ floats: [], flankEl: mkEl(), flankArrow: mkEl(), flankText: mkEl(), overTags: [], aimReticle: mkEl(), aimReticleLbl: mkEl(), edgeFlash: mkEl() });
  hud.structPopups.push({ active: false, wx: 0, wy: 0, wz: 0, age: 0, dur: 1, el: mkEl() });
  hud.structPopups.push({ active: false, wx: 0, wy: 0, wz: 0, age: 0, dur: 1, el: mkEl() });
  hud.spawnStructPopup(0, 8, 0, 'DEMOLISHED!!', '#ffe066');
  hud.structPopups[0].el.classList.contains = (c) => c === 'struct-major';
  hud.spawnStructPopup(0, 8, 0, 'CRUSHED!', '#ffffff');
  assert.equal(hud.structPopups[0].el.textContent, 'DEMOLISHED!!', 'Minor popup must not evict active major popup while another slot is free');
  hud.recordDemolitionEvent(3);
  assert.equal(hud._demoChain, 3);

  // 7. CSS Guard
  const comicCss = readFileSync('src/campaign/comic-panel.css', 'utf8');
  const styleCss = readFileSync('src/ui/style.css', 'utf8');
  assert.ok(comicCss.includes('.comic-dialogue-row'), 'comic-panel.css must define .comic-dialogue-row');
  assert.ok(styleCss.includes('.boss-card.overclock .boss-epithet'), 'style.css must style .boss-card.overclock .boss-epithet');
  assertCssKeyframeHygiene(comicCss, 'comic-panel.css');
  assertCssKeyframeHygiene(styleCss, 'style.css');

  // 8. Locomotion & AI
  const locoSrc = readFileSync('src/combat/locomotion.js', 'utf8');
  assert.ok(locoSrc.includes('7.2 * TITAN_SCALE'), 'locomotion.js must support active C6 Shuttle obstacle vault height');
  const ai = new KaijuRivalAI(11);
  city.setArena('wasteland_ark_railyard');
  arenaEnv.reset();
  if (arenaEnv.setpieces.campSet) {
    arenaEnv.setpieces.campSet.trainActive = true;
    arenaEnv.setpieces.campSet.trainZ = 10;
  }
  y0.resetAt(0.2, 20, 0);
  t0.resetAt(24, 0, Math.PI);
  const aiRearOut = ai.update(y0, [t0], resCity, 1 / 60, () => false);
  assert.ok(Math.abs(aiRearOut.wishX) > 0.5, 'AI near approaching C6 Shuttle rear/mid cars must dodge laterally');
}
