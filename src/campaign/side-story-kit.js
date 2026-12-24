// @ts-check
/** Side Dishes — small builders that keep the story scripts readable (`src/campaign/side-story-kit.js`). */

/**
 * @typedef {{
 *   type: 'smash' | 'hold' | 'duel' | 'wave' | 'stand',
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
 *   steps?: string[]
 * }} SideStage
 */

/**
 * @typedef {{
 *   cutBg: number,
 *   mood: 1 | 3 | 5 | 7,
 *   spawn: [number, number],
 *   free: boolean,
 *   restraint?: 'muzzle' | 'crown',
 *   wild?: boolean,
 *   guard?: number,
 *   leash: string,
 *   allies?: KB.TitanId[],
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
