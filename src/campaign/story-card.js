// @ts-check
/**
 * The card that stops a story: a lost course or chapter, a cleared chapter, and the chapter list
 * (`src/campaign/story-card.js`, styled in `story-card.css` to match the pause menu).
 */
import { titleCase } from '../core/util.js';
import { kbd } from '../ui/key-labels.js';

/**
 * What the radio says when Banquet Shell goes down, and what to try next, for courses 1 to 7.
 * @type {Record<number, { said: string, tip: string }>}
 */
export const COURSE_LOST = {
  1: {
    said: 'VANCE PA: “Range telemetry spiked too high. Re-run the calibration block and keep Asset 01 upright.”',
    tip: 'Smashing buildings fills your boil. Spend it on your breath with {breath}.',
  },
  2: {
    said: 'MINISTRY LOG: “Port Novaya brine-batteries still standing. Amphibian extraction halted off the seawall.”',
    tip: 'Break the seawall gates first. The port’s mortars hit whoever stands in the ring, Glacier Parfait too.',
  },
  3: {
    said: 'VANCE PA: “Hatchery contagion spreading! Seal the lower cavern deck and flush another obedience pulse!”',
    tip: 'Open the center valve with {grapple}. The steam clears the acid and cracks the vats.',
  },
  4: {
    said: 'VANCE PA: “Reaper’s taking the strait! Remember Butterback-07’s cell lock. Get back on that bridge!”',
    tip: 'Snap a bridge cable with {grapple} to whip Melon-Grove Reaper, and dodge when she dashes.',
  },
  5: {
    said: 'SATO (STATIC): “Pip dragged under the conveyor! Hold the grate. You’re not back on their menu tonight!”',
    tip: 'Shield your herd with {assist}. It heals you too. Light the broiler with {grapple} and lure your rival under it.',
  },
  6: {
    said: 'SATO (WEAK): “Railhead snow’s piling over your tracks... Break through the Coalition hounds and follow north!”',
    tip: 'Derail the train with {grapple} when the hunters are near it. It hits them hard and drops food that heals you.',
  },
  7: {
    said: 'T.A.B.S. v1.0: “Exterior quarantine holding. Surface specimen Banquet-01 vitals failing. Sealing Nursery Hatch East.”',
    tip: 'Break both pylons first. While they stand, your hits on Taro Hydra do about half.',
  },
};

/**
 * One button. The first in a card is the thing most people want, so it is the big one.
 * @param {string} act Data attribute, such as `data-fail-act="title"` @param {string} label @param {string} key @param {boolean} [primary]
 */
export const cardButton = (act, label, key, primary = false) =>
  `<button type="button" class="pause-link${primary ? ' primary' : ''}" ${act}>${label}${key ? `<kbd>${key}</kbd>` : ''}</button>`;

/**
 * @param {{ title: string, sub?: string, said?: string, tip?: string, note?: string, body?: string, actions: string }} o
 */
export function storyCardHtml(o) {
  return `
    <div class="cfm-card" role="dialog" aria-label="${o.title}">
      <h2 class="cfm-title">${o.title}</h2>
      ${o.sub ? `<p class="cfm-sub">${o.sub}</p>` : ''}
      ${o.said ? `<p class="cfm-said">${o.said}</p>` : ''}
      ${o.tip ? `<p class="cfm-tip"><b>Tip</b>${o.tip.replace(/\{(\w+)\}/g, (_, id) => kbd(id))}</p>` : ''}
      ${o.note ? `<p class="cfm-note">${o.note}</p>` : ''}
      ${o.body || ''}
      <div class="cfm-actions">${o.actions}</div>
    </div>`;
}

/**
 * A lost fight, in Banquet Shell's campaign or in a side story.
 * @param {{ title: string, sub: string, said: string, tip: string, unit: 'course' | 'chapter', checkpoint: boolean }} o
 */
export function lostCardHtml(o) {
  return storyCardHtml({
    ...o,
    note: o.checkpoint ? 'You reached a checkpoint, so you can carry on from there.' : '',
    actions: [
      cardButton('data-fail-act="checkpoint" id="camp-fail-retry"', o.checkpoint ? 'Carry on' : 'Try again', 'Enter', true),
      o.checkpoint ? cardButton('data-fail-act="restart"', `Start the ${o.unit} over`, 'R') : '',
      cardButton('data-fail-act="title"', 'Title screen', 'Esc'),
    ].join(''),
  });
}

/** @param {number} num @param {string} banner @param {boolean} checkpoint */
export function lostCourseHtml(num, banner, checkpoint) {
  const { said, tip } = COURSE_LOST[num] || COURSE_LOST[1];
  return lostCardHtml({ title: 'Banquet Shell is down', sub: `Course ${num}: ${titleCase(banner)}`, said, tip, unit: 'course', checkpoint });
}
