// @ts-check
/**
 * Easy, Normal and Hard (`src/combat/difficulty.js`).
 * Rivals follow the same rules as the player on every level: a harder rival thinks faster, it never hits harder.
 * Only Easy bends a rule, and in the player's favor: blows take less of their health.
 */
import { TUNE } from '../core/tune.js';

/**
 * @typedef {{
 *   name: string,
 *   hint: string,
 *   tempo: number,
 *   react: number,
 *   guard: number,
 *   combo: number,
 *   linger: number,
 *   punish: number,
 *   mash: number,
 *   square: number,
 *   hurt: number,
 * }} Difficulty
 *   tempo: how fast a rival gets to its next decision
 *   react: seconds before it can answer an attack it sees coming
 *   guard: how often it then dodges or blocks
 *   combo: how often it follows a hit with another
 *   linger: how often it just circles instead of attacking
 *   punish: how often it goes for a player who missed
 *   mash: how hard it pushes in a beam struggle
 *   square: how often it stops circling to face its foe before a decision; it cannot strike sideways
 *   hurt: how much of each blow the player feels
 */

/** In the order of the setting: 0, 1, 2. `tests/difficulty-audit.mjs` measures them against each other. @type {Difficulty[]} */
export const LEVELS = [
  {
    name: 'Easy',
    hint: 'Rivals are slower to act and block less, and you take less damage.',
    tempo: 0.9,
    react: 0.5,
    guard: 0.6,
    combo: 0.5,
    linger: 0.22,
    punish: 0.6,
    mash: 0.75,
    square: 0,
    hurt: 0.65,
  },
  {
    name: 'Normal',
    hint: 'The fight as it was designed.',
    tempo: 1,
    react: 0.32,
    guard: 1,
    combo: 1,
    linger: 0.22,
    punish: 1,
    mash: 1,
    square: 0,
    hurt: 1,
  },
  {
    name: 'Hard',
    hint: 'Rivals attack more, react faster and block more. They don’t hit harder.',
    tempo: 1.8,
    react: 0.2,
    guard: 1.2,
    combo: 1.5,
    linger: 0.08,
    punish: 1,
    mash: 1.2,
    square: 0.7,
    hurt: 1,
  },
];

export const difficulty = () => LEVELS[TUNE.difficulty] || LEVELS[1];

/**
 * Soften blows against the player on Easy, and let nobody fall in practice. Asked every step, so changing the setting
 * mid-fight works at once. @param {any} game
 */
export function softenBlows(game) {
  const { hurt } = difficulty();
  for (const f of game.activeRoster) {
    f.hurtMul = f === game.player ? hurt : 1;
    f.hpFloor = game.battleMode === 'practice' ? 1 : 0;
  }
}
