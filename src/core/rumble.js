// @ts-check
/**
 * Controller vibration (`src/core/rumble.js`).
 * The controller buzzes for what happens to the player: blows taken, blows landed and parries. Walking through a city
 * shakes the camera all the time, so of those shakes only the biggest, such as a tower coming down, are felt too.
 */
import { TUNE } from './tune.js';

/** Weaker camera shakes are footsteps and rubble. A constant hum would hide the blows that matter. */
const FEEL_FROM = 1.1;
/** The shake at which the motors run flat out. */
const FULL_AT = 2.4;
/** Less damage than this is a burn or a scratch. */
const SCRATCH = 20;

class Rumble {
  constructor() {
    /** The controller to shake, or null in menus and while the player uses the keyboard. @type {any} */
    this.pad = null;
    /** Strength of the running buzz, and when it ends */
    this._level = 0;
    this._until = 0;
    /** The titan being followed, and what it had been through a frame ago */
    this._titan = /** @type {any} */ (null);
    this._taken = 0;
    this._dealt = 0;
    this._parries = 0;
  }

  /** Once a frame: buzz for whatever happened to the player's titan since the last one. @param {any} titan */
  follow(titan) {
    const same = titan === this._titan;
    const hurt = same ? titan.damageTaken - this._taken : 0;
    const landed = same ? titan.damageDealt - this._dealt : 0;
    const parried = same && titan.parryCount > this._parries;
    this._titan = titan;
    this._taken = titan.damageTaken || 0;
    this._dealt = titan.damageDealt || 0;
    this._parries = titan.parryCount || 0;
    // Being hit is felt more than hitting
    if (hurt >= SCRATCH) this._run(0.4 + hurt / 500);
    else if (parried) this._run(0.6);
    else if (landed >= SCRATCH) this._run(0.25 + landed / 700);
  }

  /** The camera shook. @param {number} amount before the screen shake setting, which does not change the vibration */
  shake(amount) {
    if (amount >= FEEL_FROM) this._run(amount / FULL_AT);
  }

  /** @param {number} strength */
  _run(strength) {
    if (!this.pad) return;
    const level = Math.min(1, strength);
    const now = performance.now();
    // A new buzz replaces the running one, so a small blow must not cut a big one short
    if (now < this._until && level <= this._level) return;
    this._level = level;
    this._until = now + this.buzz(this.pad, level);
  }

  /** @param {any} pad @param {number} level 0 to 1 @returns {number} its length in milliseconds */
  buzz(pad, level) {
    const power = level * TUNE.rumble;
    const ms = Math.round(90 + 210 * level);
    if (!(power > 0)) return ms;
    try {
      const motor = pad.vibrationActuator;
      if (motor?.playEffect) {
        // The heavy motor carries the big blows and the light one the taps
        const effect = { startDelay: 0, duration: ms, strongMagnitude: power * power, weakMagnitude: power * 0.7 };
        motor.playEffect('dual-rumble', effect)?.catch?.(() => {});
      } else {
        pad.hapticActuators?.[0]?.pulse?.(power, ms)?.catch?.(() => {});
      }
    } catch {
      /* a controller without motors */
    }
    return ms;
  }
}

export const rumble = new Rumble();
