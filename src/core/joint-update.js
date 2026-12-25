// @ts-check
/**
 * World matrices for the joints of a titan, without the parts that only hang on them (`src/core/joint-update.js`).
 * A titan has over 200 parts and is brought up to date several times a step, for its arms, its legs and what it bumps
 * into. All of that reads joints only. Meshes with nothing attached to them are marked instead, and get their place when
 * the picture is drawn, or when `getWorldPosition` and the like ask for one of them.
 */
import './three-patches.js';

/** @typedef {{ nodes: any[], up: Int16Array, moved: Uint8Array, hangers: any[][] }} Plan */

/** @param {any} root @returns {Plan} parents before their children */
function planFor(root) {
  /** @type {any[]} */
  const nodes = [];
  /** @type {number[]} */
  const up = [];
  /** @type {any[][]} */
  const hangers = [];
  const visit = (/** @type {any} */ o, /** @type {number} */ parent) => {
    if (parent >= 0 && o.isMesh && o.children.length === 0) {
      hangers[parent].push(o);
      return;
    }
    const at = nodes.push(o) - 1;
    up.push(parent);
    hangers.push([]);
    for (const c of o.children) visit(c, at);
  };
  visit(root, -1);
  return { nodes, up: Int16Array.from(up), moved: new Uint8Array(nodes.length), hangers };
}

/**
 * As `root.updateMatrixWorld(false)`, for everything but the hanging meshes.
 * The plan is kept on the root; `three-patches.js` drops it when something is added or removed below it.
 * @param {any} root
 */
export function updateJoints(root) {
  /** @type {Plan} */
  const plan = root._kbPlan || (root._kbPlan = planFor(root));
  const { nodes, up, moved, hangers } = plan;
  for (let i = 0; i < nodes.length; i++) {
    const o = nodes[i];
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (!o.matrixWorldNeedsUpdate && (i === 0 || moved[up[i]] === 0)) {
      moved[i] = 0;
      continue;
    }
    if (o.matrixWorldAutoUpdate) {
      if (o.parent === null) o.matrixWorld.copy(o.matrix);
      else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    }
    o.matrixWorldNeedsUpdate = false;
    moved[i] = 1;
    const h = hangers[i];
    for (let k = 0; k < h.length; k++) h[k].matrixWorldNeedsUpdate = true;
  }
}
