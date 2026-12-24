// @ts-check
/**
 * Shared wording for the event cards.
 *
 * How the cards are written:
 * - Sentence case, plain words, no exclamation marks. The first line says what happened, the second
 *   says what it means for the player, or is left empty.
 * - The player is "you". Everyone else goes by name.
 * - A control is written as `{grapple}`, `{light}` and so on. The HUD fills in the key or button.
 * - Capitals are kept for the sound effects stamped on the city, such as KA-ZAP!!
 */

/** @param {any} f */
const isYou = (f) => f?.slot === 0;

/** Subject: "You", or the titan's name. @param {any} f @returns {string} */
export const who = (f) => (isYou(f) ? 'You' : f?.spec?.name || 'A rival');

/** Object: "you", or the titan's name. @param {any} f @returns {string} */
export const whom = (f) => (isYou(f) ? 'you' : f?.spec?.name || 'a rival');

/** Owner: "Your", or the titan's name with an apostrophe. @param {any} f @returns {string} */
export const whose = (f) => (isYou(f) ? 'Your' : `${who(f)}’s`);

/**
 * A tip only helps the one who can act on it, so rivals get the plain line instead.
 * @param {any} f @param {string} tip @param {string} plain
 */
export const tipFor = (f, tip, plain) => (isYou(f) ? tip : plain);

/** "a city bus", "an army truck". @param {string} label */
export const oneOf = (label) => `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label.toLowerCase()}`;
