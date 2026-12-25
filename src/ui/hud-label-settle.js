// @ts-check
/**
 * Final placement for the labels that hang in the world: tags, prompts, speech and pop-ups (`src/ui/hud-label-settle.js`).
 * Each label is first aimed at its titan or building with `placeLabel`. `settleLabels` then measures them and moves any
 * that would cover a HUD panel or a more important label, the shortest way that leaves it readable.
 */

/** @typedef {{ left: number, top: number, right: number, bottom: number }} Box */
/** @typedef {{ x: number, y: number, suffix: string, dx: number, dy: number, w: number, h: number, tilt: number, key: string, dropped: boolean, watched: boolean }} Placement `key`: the wording that was left out */

/** Space kept between two labels, in 1600x900 units */
const GAP = 4;
/** Space kept between a label and the edge of the window */
const EDGE = 8;
/** A damage number further than this from its blow points at nothing, so it is left out */
const POPUP_REACH = 170;
const MAX_TRIES = 60;

/** @type {WeakMap<object, Placement>} */
const placements = new WeakMap();

/**
 * Aim a label at a point. `suffix` is the transform that says which part of the label sits on the point.
 * The point goes in `translate`, not `transform`: a pop-up's own tilt and stamp would otherwise swing it off its target.
 * @param {HTMLElement} el @param {number} x @param {number} y @param {string} [suffix]
 */
export function placeLabel(el, x, y, suffix = '') {
  let p = placements.get(el);
  if (!p) placements.set(el, (p = { x, y, suffix, dx: 0, dy: 0, w: 0, h: 0, tilt: 0, key: '', dropped: false, watched: false }));
  p.x = x;
  p.y = y;
  p.suffix = suffix;
  el.style.translate = `${x}px ${y}px`;
  if (el.style.transform !== suffix) el.style.transform = suffix;
}

/** @param {Box} box @param {number} dx @param {number} dy @param {Box[]} taken */
function firstHit(box, dx, dy, taken) {
  for (const t of taken) {
    if (box.left + dx < t.right && box.right + dx > t.left && box.top + dy < t.bottom && box.bottom + dy > t.top) return t;
  }
  return null;
}

/**
 * The shortest move that takes `box` clear of everything in `taken` and keeps it inside the window, or null.
 * Works outwards: whatever blocks the nearest spot offers four ways around itself.
 * @param {Box} box @param {Box[]} taken @param {number} W @param {number} H @param {number} reach
 * @param {{ dx: number, dy: number }} [last] last frame's move, preferred so that a label does not hop between equal spots
 * @returns {{ dx: number, dy: number } | null}
 */
export function findClearSpot(box, taken, W, H, reach, last) {
  const open = [{ dx: 0, dy: 0, cost: 0 }];
  if (last && (last.dx || last.dy)) open.push({ dx: last.dx, dy: last.dy, cost: Math.hypot(last.dx, last.dy) * 0.75 });
  const seen = new Set(['0,0']);
  for (let n = 0; n < MAX_TRIES && open.length; n++) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i].cost < open[k].cost) k = i;
    const { dx, dy } = open.splice(k, 1)[0];
    const inside = box.left + dx >= EDGE && box.right + dx <= W - EDGE && box.top + dy >= EDGE && box.bottom + dy <= H - EDGE;
    if (!inside && (dx || dy)) continue;
    const hit = firstHit(box, dx, dy, taken);
    if (!hit) return { dx, dy };
    const ways = [
      [dx, hit.top - box.bottom],
      [dx, hit.bottom - box.top],
      [hit.left - box.right, dy],
      [hit.right - box.left, dy],
    ];
    for (const [wx, wy] of ways) {
      const cost = Math.hypot(wx, wy);
      const id = `${Math.round(wx)},${Math.round(wy)}`;
      if (cost > reach || seen.has(id)) continue;
      seen.add(id);
      open.push({ dx: wx, dy: wy, cost });
    }
  }
  return null;
}

/** The last call of `settleLabels`, to be done again when a size turns out different. @type {[HTMLElement[], HTMLElement[], Box[], number, number] | null} */
let last = null;

/**
 * Asking for a size in the middle of a step makes the browser lay the page out there and then. So the browser reports
 * sizes instead, after its own layout and before the picture is shown, and the labels are settled again with those.
 */
const sizeWatch =
  typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver((entries) => {
        let shown = false;
        for (const { target } of entries) {
          const el = /** @type {HTMLElement} */ (target);
          const p = placements.get(el);
          // A hidden label has no size; its last one is the best guess for when it comes back
          if (!p || !el.offsetWidth) continue;
          p.w = el.offsetWidth;
          p.h = el.offsetHeight;
          bringBack(el, p);
          shown = true;
        }
        if (shown && last) settleLabels(...last);
      });

/** Give a pop-up that was left out another chance. @param {HTMLElement} el @param {Placement} p */
function bringBack(el, p) {
  if (p.dropped) el.style.visibility = '';
  p.dropped = false;
}

/** @param {HTMLElement} el @param {Placement} p */
function measure(el, p) {
  if (p.dropped && el.textContent !== p.key) bringBack(el, p);
  if (!sizeWatch) {
    p.w = el.offsetWidth || 0;
    p.h = el.offsetHeight || 0;
  } else if (!p.watched) {
    p.watched = true;
    sizeWatch.observe(el);
  }
  // Comic pop-ups sit at a slight tilt, so their corners reach further
  p.tilt = el.classList.contains('pop-comic') ? p.w * 0.03 : 0;
}

/**
 * Give every visible label its own space, most important first. Tags and prompts are always shown;
 * a pop-up with no room near its blow is left out.
 * @param {HTMLElement[]} labels @param {HTMLElement[]} popups @param {Box[]} panels @param {number} W @param {number} H
 */
export function settleLabels(labels, popups, panels, W, H) {
  last = [labels, popups, panels, W, H];
  /** @type {Box[]} */
  const taken = panels.slice();
  for (let i = 0; i < labels.length + popups.length; i++) {
    const isPopup = i >= labels.length;
    const el = isPopup ? popups[i - labels.length] : labels[i];
    const p = placements.get(el);
    if (!p) continue;
    if (el.style.display === 'none') {
      p.dx = p.dy = 0;
      bringBack(el, p);
      continue;
    }
    measure(el, p);
    if (p.dropped || !p.w) continue;

    const rise = p.suffix.includes('-100%') ? 1 : p.suffix.includes('%, 0%)') ? 0 : 0.5;
    const x = Math.max(EDGE + p.w / 2, Math.min(W - EDGE - p.w / 2, p.x));
    const y = Math.max(EDGE + p.h * rise, Math.min(H - EDGE - p.h * (1 - rise), p.y));
    const half = p.w / 2 + GAP / 2;
    const box = { left: x - half, right: x + half, top: y - p.h * rise - p.tilt - GAP / 2, bottom: y + p.h * (1 - rise) + p.tilt + GAP / 2 };

    // Drift back towards the target when the way is free; otherwise look for the nearest gap
    const back = { dx: Math.abs(p.dx) < 2 ? 0 : p.dx * 0.86, dy: Math.abs(p.dy) < 2 ? 0 : p.dy * 0.86 };
    const spot =
      (p.dx || p.dy) && !firstHit(box, back.dx, back.dy, taken) ? back : findClearSpot(box, taken, W, H, isPopup ? POPUP_REACH : W, p);
    if (!spot && isPopup) {
      p.dropped = true;
      p.key = el.textContent || '';
      el.style.visibility = 'hidden';
      continue;
    }
    p.dx = spot?.dx || 0;
    p.dy = spot?.dy || 0;
    taken.push({ left: box.left + p.dx, right: box.right + p.dx, top: box.top + p.dy, bottom: box.bottom + p.dy });
    el.style.translate = `${Math.round(x + p.dx)}px ${Math.round(y + p.dy)}px`;
  }
}

/** @type {ResizeObserver | null} */
let goalWatch = null;

/**
 * Put the title banner just under the story's goal panel, whose height depends on the goal.
 * Without a goal panel the stylesheet places it.
 * @param {HTMLElement} banner
 */
export function placeBanner(banner) {
  const panel = document.getElementById('campaign-obj-hud');
  const at = (/** @type {number} */ top) => {
    banner.style.top = top ? `${top}px` : '';
    banner.style.marginTop = top ? '0' : '';
  };
  at(0);
  if (!panel || typeof ResizeObserver === 'undefined') return;
  // Answers before the next picture, and again whenever the goal changes while the banner is up
  goalWatch ??= new ResizeObserver(() => {
    const goal = panel.getBoundingClientRect();
    at(goal.height ? Math.round(goal.bottom + 6) : 0);
  });
  goalWatch.unobserve(panel);
  goalWatch.observe(panel);
}
