// @ts-check
/** Side Dishes — small builders that keep the story scripts readable (`src/campaign/side-story-kit.js`). */

/** A place to visit: a vat, a mast, a freight car, or somewhere one of the Hydra's heads wants to go. @typedef {{ kind: string, x: number, z: number, yaw?: number, id?: string, live?: boolean, say?: string, label?: string, leaves?: boolean, told?: [string, string] }} StorySpot */

/**
 * `escort`, `gather`, `intercept`, `search` and `vote` are run by `story-field.js`.
 * @typedef {{
 *   type: 'smash' | 'hold' | 'duel' | 'wave' | 'stand' | 'escort' | 'gather' | 'intercept' | 'search' | 'vote',
 *   goal: string,
 *   beacon?: string,
 *   kinds?: string[],
 *   count?: number,
 *   seconds?: number,
 *   at?: [number, number] | 'rival',
 *   radius?: number,
 *   shown?: number,
 *   rival?: { id: KB.TitanId, x: number, z: number, hp: number, overload?: boolean },
 *   spareAt?: number,
 *   frees?: boolean,
 *   keepRival?: boolean,
 *   calm?: boolean,
 *   wave?: Array<{ id: KB.TitanId, x: number, z: number, hpScale?: number }>,
 *   banner?: [string, string],
 *   leash?: string,
 *   unleash?: boolean,
 *   cut?: import('./comic-data.js').ComicCutInSpec,
 *   half?: import('./comic-data.js').ComicCutInSpec,
 *   steps?: string[],
 *   limit?: number,
 *   limitWord?: string,
 *   prints?: Array<[number, number]>,
 *   path?: Array<[number, number]>,
 *   from?: number,
 *   to?: number,
 *   gaps?: number[],
 *   who?: 'sled' | 'cub',
 *   speed?: number,
 *   space?: number,
 *   scare?: number,
 *   shy?: number,
 *   frozen?: string,
 *   huddle?: string,
 *   words?: [string, string],
 *   dens?: Array<{ x: number, z: number, n: number, say?: string }>,
 *   shelter?: string,
 *   trucks?: Array<{ path: Array<[number, number]>, delay: number }>,
 *   unload?: number,
 *   spots?: StorySpot[],
 *   inOrder?: boolean,
 *   quiet?: boolean,
 *   cut2open?: boolean,
 *   options?: StorySpot[],
 *   need?: number,
 *   shock?: number
 * }} SideStage
 */

/**
 * @typedef {{
 *   cutBg: number,
 *   plate: StoryPlate,
 *   mood: 1 | 3 | 5 | 7,
 *   spawn: [number, number],
 *   free: boolean,
 *   restraint?: 'muzzle' | 'crown',
 *   wild?: boolean,
 *   guard?: number,
 *   leash: string,
 *   allies?: KB.TitanId[],
 *   scenery?: StorySpot[],
 *   stages: SideStage[],
 *   win: [string, string],
 *   fail: [string, string],
 *   intro: import('./comic-data.js').ComicSpreadSpec,
 *   outro: import('./comic-data.js').ComicSpreadSpec
 * }} SideChapter
 */

/** Titan placement in a comic panel. */
const place = (/** @type {'yeti' | 'mantis' | 'hydra'} */ sprite) => (/** @type {number} */ x, /** @type {number} */ scaleH = 0.9, /** @type {any} */ o = {}) =>
  /** @type {any} */ ({ sprite, x, bottomY: 0.98, scaleH, pose: 'idle', ...o });
export const yeti = place('yeti');
export const mantis = place('mantis');
export const hydra = place('hydra');

/** @param {number} x @param {number} [scaleH] @param {any} [o] */
export const banquet = (x, scaleH = 0.88, o = {}) => ({ x, bottomY: 0.98, scaleH, ...o });

/** @param {string} bgKey @param {any} [o] */
export const shot = (bgKey, o = {}) => /** @type {any} */ ({ bgKey, bgZoomFrom: 1.12, bgZoomTo: 1.03, motionMode: 'full_living', ...o });

/**
 * The stories' own backgrounds (`public/comics/bg-story-*.jpg`, painted from the level maps by `cinematics/comic-plates`),
 * each with the older place whose light, weather and sound it shares.
 */
export const STORY_PLATES = /** @type {const} */ ({
  quay: 'cryo_hangar',
  'ice-road': 'cryo_hangar',
  'fallen-towers': 'cryo_hangar',
  'far-shore': 'cryo_hangar',
  'spore-depot': 'cryo_hangar',
  'kettle-wells': 'cryo_hangar',
  'ridge-road': 'green_ark_gates',
  'ark-hatch': 'green_ark_gates',
  'vat-gallery': 'cloning_hatchery',
  'empty-vats': 'cloning_hatchery',
  'radio-span': 'strait_bridge',
  'freight-cars': 'ash_railyard',
  'lantern-district': 'atoll_ruins',
  'calibration-range': 'atoll_mocktown',
  'cut-wire': 'atoll_ruins',
  'inner-gate': 'green_ark_gates',
});
/** @typedef {keyof typeof STORY_PLATES} StoryPlate */

/** A panel in one of the stories' own places. `plateLow` (0 to 1) lets a wide panel show the ground, not the middle. @param {StoryPlate} plate @param {any} [o] */
export const scene = (plate, o = {}) => shot(STORY_PLATES[plate], { plate: `story-${plate}`, ...o });

/** @param {string[]} tabsLines */
export const terminal = (tabsLines) => /** @type {any} */ ({ bgKey: 'tabs_mainframe', motionMode: 'tabs_cursor', tabsLines });

/**
 * One comic page. Ledger rows are `[label, value, warn?]`.
 * @param {string} id @param {string} issueLabel @param {string} title
 * @param {{ era: 'propaganda' | 'coldwar' | 'mutiny' | 'terminal', cta: string, ledger: Array<[string, string, boolean?]>, layout?: 'triptych' | 'finale' }} opts
 * @param {any[]} panels
 * @returns {import('./comic-data.js').ComicSpreadSpec}
 */
export function page(id, issueLabel, title, opts, panels) {
  return {
    id,
    issueLabel,
    title,
    era: opts.era,
    layout: opts.layout || 'triptych',
    ctaLabel: opts.cta,
    ledger: opts.ledger.map(([label, value, warn]) => ({ label, value, warn: Boolean(warn) })),
    panels,
  };
}
