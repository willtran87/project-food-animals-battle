// @ts-check
/**
 * Side Dishes: the nine story maps (`src/world/story-arenas.js`).
 * They can be looked up in `ARENA_SPECS` like any other place, but are left out of its lists, so skirmish menus never offer them.
 */
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { ARENA_PAL } from './arena-arch.js';
import { ARENA_SPECS } from './arenas.js';
import { ICE_ROAD_MAP, RIDGE_ROAD_MAP, WATERWORKS_MAP } from './story-maps-yeti.js';
import { HATCHERY_NINE_MAP, LONG_BRIDGE_MAP, TERMINUS_MAP } from './story-maps-mantis.js';
import { ARK_GATE_MAP, CALIBRATION_MAP, LANTERN_NIGHT_MAP } from './story-maps-hydra.js';

/** @typedef {import('./story-terrain.js').StoryArena} StoryArena */

/** @type {StoryArena[]} */
export const STORY_ARENAS = [
  ICE_ROAD_MAP, WATERWORKS_MAP, RIDGE_ROAD_MAP,
  HATCHERY_NINE_MAP, LONG_BRIDGE_MAP, TERMINUS_MAP,
  LANTERN_NIGHT_MAP, CALIBRATION_MAP, ARK_GATE_MAP,
];
for (const s of STORY_ARENAS) Object.defineProperty(ARENA_SPECS, s.id, { value: s, enumerable: false, configurable: true });

/** The existing place whose weather, sound and light this map uses; any other arena is its own. @param {string} id @returns {KB.ArenaId} */
export function themeOf(id) {
  return /** @type {any} */ (ARENA_SPECS)[id]?.theme || id;
}

/**
 * @param {StoryArena} spec @param {import('three').Group} root
 * @param {Array<{ x: number, z: number, hw: number, hd: number }>} staticColliders
 */
export function buildStoryTerrain(spec, root, staticColliders) {
  const b = new Builder(ARENA_PAL);
  b.inlineGlow = true;
  spec.terrain(b, staticColliders);
  const ground = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
  ground.updateMatrixWorld(true);
  ground.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(ground);
}
