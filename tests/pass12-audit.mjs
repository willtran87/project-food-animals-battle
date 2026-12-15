// @ts-check
/**
 * Pass 12 Extended Destruction, Setpiece Clearance, Visual/Audio & CSS Hygiene Audits (`tests/pass12-audit.mjs`).
 * Invoked directly by `tests/arena-audit.mjs` to keep both modules cleanly below the 34 KB hygiene ceiling.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { DISTRESS_KINDS, RuinFxManager } from '../src/world/ruin-fx.js';
import { KEY_CLASS, KEY_TILE } from '../src/gfx/atlas-patterns.js';
import { WORLD_TOON, setWindSway } from '../src/gfx/build.js';
import { BiomeWeather } from '../src/gfx/weather.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { IsometricKaijuCamera } from '../src/game/camera.js';
import { ProceduralScoreEngine } from '../src/core/music.js';
import { C4_FLARE_POSITIONS } from '../src/world/campaign-setpieces-b.js';

/**
 * Measure local-space X/Z bounding center of a mesh or group around its own pivot.
 * @param {THREE.Object3D} obj
 */
function measureLocalXZCenter(obj) {
  const saved = obj.position.clone();
  obj.position.set(0, 0, 0);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  obj.position.copy(saved);
  obj.updateMatrixWorld(true);
  const c = new THREE.Vector3();
  box.getCenter(c);
  return c;
}

/**
 * @param {{
 *   city: import('../src/world/city.js').CityArena,
 *   arenaEnv: import('../src/world/arenas.js').ArenaEnvironmentController,
 *   hazards: import('../src/world/hazards.js').HazardManager,
 *   fx: import('../src/gfx/fx.js').FxManager,
 *   minions: import('../src/combat/minions.js').MinionManager,
 *   resCity: import('../src/combat/clash.js').CombatResolver,
 *   t0: import('../src/combat/fighter.js').TitanFighter,
 *   y0: import('../src/combat/fighter.js').TitanFighter,
 *   roster: import('../src/combat/fighter.js').TitanFighter[],
 * }} ctx
 */
export function runPass12Audits(ctx) {
  const { city, arenaEnv, fx, minions, t0, y0, roster } = ctx;

  // 1. C2 valveMeshes centered at origin & valveUsed trigger
  city.setArena('coastal_agro_port');
  arenaEnv.reset();
  const c2Set = arenaEnv.setpieces.campSet;
  assert.ok(c2Set?.valveMeshes?.length >= 1, 'C2 must create valveMeshes');
  for (const vm of c2Set.valveMeshes) {
    const c = measureLocalXZCenter(vm);
    assert.ok(Math.abs(c.x) < 1.5 && Math.abs(c.z) < 1.5, `C2 valveMesh must be centered near local origin (got ${c.x.toFixed(2)}, ${c.z.toFixed(2)})`);
  }
  c2Set.seawallOpen = true;
  t0.resetAt(-16.5, 3.5, 0);
  arenaEnv.tryInteractSetpiece(t0, roster, minions.pool, 2.5);
  assert.equal(c2Set.valveUsed, true, 'C2 [F] cryo valve trigger must set campSet.valveUsed');

  // 2. C6 switchMeshes centered at origin
  city.setArena('wasteland_ark_railyard');
  arenaEnv.reset();
  const c6Set = arenaEnv.setpieces.campSet;
  assert.ok(c6Set?.switchMeshes?.length >= 1, 'C6 must create switchMeshes');
  for (const sm of c6Set.switchMeshes) {
    const c = measureLocalXZCenter(sm);
    assert.ok(Math.abs(c.x) < 1.5 && Math.abs(c.z) < 1.5, `C6 switchMesh must be centered near local origin (got ${c.x.toFixed(2)}, ${c.z.toFixed(2)})`);
  }

  // 3. C4 symmetric bridge flares (>= 2.0u clear of all C4 structures)
  city.setArena('dmz_strait_bridge');
  arenaEnv.reset();
  assert.equal(C4_FLARE_POSITIONS.length, 4, 'C4 must define 4 flare positions');
  for (const [fxCoordX, fxCoordZ] of C4_FLARE_POSITIONS) {
    for (const b of city.buildings) {
      const clearX = Math.abs(fxCoordX - b.x) - b.w * 0.5;
      const clearZ = Math.abs(fxCoordZ - b.z) - b.d * 0.5;
      assert.ok(
        Math.max(clearX, clearZ) >= 2.0,
        `C4 flare (${fxCoordX}, ${fxCoordZ}) too close to ${b.kind} at (${b.x}, ${b.z})`
      );
    }
  }

  // 4. DISTRESS_KINDS & stepObjectiveDistress telemetry
  assert.ok(DISTRESS_KINDS instanceof Set && DISTRESS_KINDS.size >= 8, 'DISTRESS_KINDS must include at least 8 objective/prop kinds');
  city.setArena('atoll_proving_ground');
  arenaEnv.reset();
  const mb = city.buildings.find((b) => b.kind === 'mock_block' && Boolean(b.cells?.length));
  assert.ok(mb && mb.cells);
  mb.cells[0].stage = 1;
  mb.cells[0].hp *= 0.4;
  const rfx = new RuinFxManager();
  rfx.stepObjectiveDistress(city.buildings, fx, 0.5);

  // 5. Atlas Pattern coverage for all 8 Titan palette keys
  for (const key of ['bobaGlint', 'strawBore', 'syrup', 'rindNet', 'tomatoGel', 'flagRed', 'leaf', 'goldTrim']) {
    assert.notEqual(KEY_TILE[key], undefined, `KEY_TILE must map Titan key "${key}"`);
    assert.notEqual(KEY_CLASS[key], undefined, `KEY_CLASS must map Titan key "${key}"`);
  }

  // 6. Wind sway & BiomeWeather dynamic gusts
  setWindSway(1.25, -0.75);
  assert.equal(WORLD_TOON.userData.sway.value.x, 1.25);
  assert.equal(WORLD_TOON.userData.sway.value.z, -0.75);
  setWindSway(0, 0);
  const weather = new BiomeWeather(new THREE.Scene());
  weather.setArena('green_ark_blastgates');
  weather.pulseGust(1, 0, 10);
  weather.update(0.1, 0, 0, 0);
  assert.ok(Math.abs(weather.windX) > 0.1, 'BiomeWeather must compute live windX vector');

  // 7. Titan status rim auras & clean reset
  const ta = /** @type {any} */ (t0);
  t0.resetAt(0, 0, 0);
  t0.parryFlashTimer = 0;
  t0.wakeupArmorTimer = 0;
  t0.cryoSlowTimer = 0;
  t0.rootGlazeTimer = 0;
  ta._collarOverload = true;
  updateTitanAnimation(t0, 1 / 60, null);
  const rimCol = t0.rig.mat.userData.rimColor.value;
  assert.ok(rimCol.r > 0.9 && rimCol.g < 0.5, '_collarOverload must tint rimColor orange-red');

  ta._collarOverload = false;
  t0.cryoSlowTimer = 1.5;
  updateTitanAnimation(t0, 1 / 60, null);
  assert.ok(rimCol.b > 0.9 && rimCol.r < 0.6, 'cryoSlowTimer must tint rimColor cyan');

  t0.cryoSlowTimer = 0;
  t0.rootGlazeTimer = 1.5;
  updateTitanAnimation(t0, 1 / 60, null);
  assert.ok(rimCol.r > 0.5 && rimCol.g < 0.3 && rimCol.b > 0.9, 'rootGlazeTimer must tint rimColor violet');

  t0.rootGlazeTimer = 0;
  updateTitanAnimation(t0, 1 / 60, null);
  assert.ok(
    Math.abs(rimCol.r - 1.0) < 0.02 && Math.abs(rimCol.g - 0.94) < 0.02 && Math.abs(rimCol.b - 0.84) < 0.02,
    `updateTitanAnimation must reset rimColor after status clears (got ${rimCol.r.toFixed(2)}, ${rimCol.g.toFixed(2)}, ${rimCol.b.toFixed(2)})`
  );

  // 8. Camera seismic rumble decay
  const cam = new IsometricKaijuCamera(
    /** @type {any} */ ({
      camera: new THREE.OrthographicCamera(-20, 20, 20, -20, 0.1, 500),
      W: 1280,
      H: 720,
      camDist: 195,
      setOrthoFrame() {},
    })
  );
  cam.addRumble(1.1);
  assert.ok(cam.rumbleAmp >= 1.0, 'addRumble(1.1) must ramp rumbleAmp >= 1.0');
  cam.update(t0, [y0], false, 0, 0.25, false);
  assert.ok(cam.rumbleAmp < 1.0 && cam.rumbleAmp > 0, 'Camera update must smoothly decay rumbleAmp');

  // 9. Music engine bulkheadHold priority over biome score
  const noopParam = { value: 0, setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} };
  const mockAudio = /** @type {any} */ ({
    muted: false,
    _noiseBuf: {},
    musicGain: { gain: noopParam },
    ambientGain: { gain: noopParam },
    ctx: {
      state: 'running',
      currentTime: 0,
      createOscillator: () => ({ type: 'sine', frequency: noopParam, connect() {}, start() {}, stop() {} }),
      createBiquadFilter: () => ({ type: 'lowpass', frequency: noopParam, Q: noopParam, connect() {} }),
      createGain: () => ({ gain: noopParam, connect() {} }),
      createBufferSource: () => ({ buffer: null, loop: false, connect() {}, start() {}, stop() {} }),
    },
  });
  const score = new ProceduralScoreEngine(mockAudio);
  score.update(0.05, { arenaId: 'green_ark_blastgates', era: 'terminal', intensity: 0.7, calm: false, bulkheadHold: true });
  assert.equal(score._lastPatKey, 'mutiny', 'bulkheadHold must override green_ark_blastgates biome score with mutiny');

  // 10. Static CSS Hygiene: zero duplicate @keyframes and zero filter/box-shadow inside @keyframes
  for (const cssPath of ['src/ui/style.css', 'src/campaign/comic-panel.css']) {
    const css = readFileSync(cssPath, 'utf8');
    const seen = new Set();
    const re = /@keyframes\s+([a-zA-Z0-9_-]+)\s*\{/g;
    let m;
    while ((m = re.exec(css)) !== null) {
      const name = m[1];
      assert.equal(seen.has(name), false, `${cssPath} has duplicate @keyframes "${name}"`);
      seen.add(name);
      let depth = 1;
      let i = m.index + m[0].length;
      const bodyStart = i;
      while (i < css.length && depth > 0) {
        if (css[i] === '{') depth++;
        else if (css[i] === '}') depth--;
        i++;
      }
      const body = css.slice(bodyStart, i - 1);
      assert.equal(/filter\s*:|box-shadow\s*:/i.test(body), false, `${cssPath} @keyframes "${name}" must never animate filter or box-shadow`);
    }
  }
}
