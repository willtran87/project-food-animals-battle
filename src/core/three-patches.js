// @ts-check
/**
 * Lazy local-matrix composition patch for Three.js 0.170.0 (adapted from Harvest Protocol).
 * Stock Three.js recomposes `Object3D.matrix` from position/quaternion/scale on every node in the scene
 * every frame even when nothing moved. Caching the 10 transform components skips redundant matrix math
 * across static buildings, street props, and resting limbs.
 */
import * as THREE from 'three';

{
  const P = /** @type {any} */ (THREE.Object3D.prototype);
  if (!P._kbLazy) {
    P._kbLazy = true;
    /** A plan for `updateJoints` lists what is below a root, so it ends when that changes. @param {any} o */
    const dropPlans = (o) => {
      for (; o; o = o.parent) if (o._kbPlan) o._kbPlan = null;
    };
    const origRemove = P.remove;
    P.remove = function () {
      dropPlans(this);
      return origRemove.apply(this, arguments);
    };
    const origAdd = P.add;
    P.add = function (/** @type {any} */ o) {
      dropPlans(this);
      if (arguments.length === 1 && o && o.isObject3D) {
        o.matrixWorldNeedsUpdate = true;
      } else {
        for (let i = 0; i < arguments.length; i++) {
          if (arguments[i] && arguments[i].isObject3D) arguments[i].matrixWorldNeedsUpdate = true;
        }
      }
      return origAdd.apply(this, arguments);
    };

    /** @this {any} */
    P.updateMatrix = function () {
      const p = this.position;
      const q = this.quaternion;
      const s = this.scale;
      /** @type {Float64Array | undefined} */
      let c = this._kbM;
      if (c === undefined) {
        c = this._kbM = new Float64Array(10);
      } else if (
        c[0] === p.x &&
        c[1] === p.y &&
        c[2] === p.z &&
        c[3] === q.x &&
        c[4] === q.y &&
        c[5] === q.z &&
        c[6] === q.w &&
        c[7] === s.x &&
        c[8] === s.y &&
        c[9] === s.z
      ) {
        return;
      }
      c[0] = p.x;
      c[1] = p.y;
      c[2] = p.z;
      c[3] = q.x;
      c[4] = q.y;
      c[5] = q.z;
      c[6] = q.w;
      c[7] = s.x;
      c[8] = s.y;
      c[9] = s.z;
      this.matrix.compose(p, q, s);
      this.matrixWorldNeedsUpdate = true;
    };
  }
}
