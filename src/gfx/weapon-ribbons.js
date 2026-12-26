// @ts-check
/**
 * Bone-Tracked 3D Weapon Trail Ribbons & Banquet Shell 3D Carapace Port Nozzles,
 * Additive Rocket Thruster Cones, and Spinning Molten-Butter Saw-Rim Disc (`src/gfx/weapon-ribbons.js`).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp } from '../core/util.js';

const RIBBON_POOL_SIZE = 8;
const RIBBON_SAMPLES = 18;

/** @type {THREE.Texture | null} */
let RIBBON_ALPHA_TEX = null;
/** @type {THREE.Texture | null} */
let RIM_ALPHA_TEX = null;
const ADD_RGB_BLEND = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
};

function makeRibbonAlphaMap() {
  if (RIBBON_ALPHA_TEX) return RIBBON_ALPHA_TEX;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 16;
  const ctx = cv.getContext('2d');
  if (ctx) {
    for (let x = 0; x < 64; x++) {
      const u = x / 63;
      const tail = u < 0.72 ? 1.0 : Math.max(0, 1 - (u - 0.72) / 0.28);
      for (let y = 0; y < 16; y++) {
        const v = y / 15;
        const streak = v > 0.78 ? 1.0 : ((y * 7 + x) % 5 === 0 ? 0.45 : 0.78) * (0.28 + 0.72 * v);
        const a = Math.round(255 * Math.min(1, tail * streak));
        ctx.fillStyle = `rgb(${a},${a},${a})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  RIBBON_ALPHA_TEX = tex;
  return tex;
}

function makeRimAlphaMap() {
  if (RIM_ALPHA_TEX) return RIM_ALPHA_TEX;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 16;
  const ctx = cv.getContext('2d');
  if (ctx) {
    for (let x = 0; x < 64; x++) {
      const s = 0.55 + 0.45 * Math.sin((x / 64) * Math.PI * 16);
      for (let y = 0; y < 16; y++) {
        const v = y / 15;
        const a = Math.round(255 * Math.min(1, s * (0.35 + 0.65 * Math.sin(v * Math.PI))));
        ctx.fillStyle = `rgb(${a},${a},${a})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.flipY = false;
  tex.needsUpdate = true;
  RIM_ALPHA_TEX = tex;
  return tex;
}

const _tipW = new THREE.Vector3();
const _baseW = new THREE.Vector3();
const _midTip = new THREE.Vector3();
const _midBase = new THREE.Vector3();
const _colHot = new THREE.Color();
const _colTheme = new THREE.Color();

/**
 * @typedef {{
 *   mesh: THREE.Mesh,
 *   geo: THREE.BufferGeometry,
 *   mat: THREE.MeshBasicMaterial,
 *   posAttr: THREE.BufferAttribute,
 *   colAttr: THREE.BufferAttribute,
 *   uvAttr: THREE.BufferAttribute,
 *   tips: Float32Array,
 *   bases: Float32Array,
 *   count: number,
 *   activeKey: string,
 *   ownerSlot: number,
 *   channel: string,
 *   hex: number,
 *   fadeLife: number,
 *   maxFade: number,
 *   tracking: boolean,
 *   lastTip: THREE.Vector3,
 *   lastBase: THREE.Vector3,
 * }} WeaponRibbon
 */

/**
 * Build a pooled set of dynamic 3D triangle-strip weapon trail ribbons locked to real swinging limb bones.
 * @param {THREE.Scene} scene
 * @returns {WeaponRibbon[]}
 */
export function createWeaponRibbonPool(scene) {
  /** @type {WeaponRibbon[]} */
  const pool = [];
  const vertCount = RIBBON_SAMPLES * 2;

  for (let p = 0; p < RIBBON_POOL_SIZE; p++) {
    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(vertCount * 3);
    const colArr = new Float32Array(vertCount * 3);
    const normArr = new Float32Array(vertCount * 3);
    for (let v = 0; v < vertCount; v++) {
      normArr[v * 3 + 1] = 1;
    }
    /** @type {number[]} */
    const indices = [];
    for (let i = 0; i < RIBBON_SAMPLES - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    const posAttr = new THREE.BufferAttribute(posArr, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(colArr, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    const uvAttr = new THREE.BufferAttribute(new Float32Array(vertCount * 2), 2);
    uvAttr.setUsage(THREE.DynamicDrawUsage);

    geo.setAttribute('position', posAttr);
    geo.setAttribute('color', colAttr);
    geo.setAttribute('uv', uvAttr);
    geo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    geo.setIndex(indices);

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      alphaMap: makeRibbonAlphaMap(),
      transparent: true,
      opacity: 0.92,
      ...ADD_RGB_BLEND,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      toneMapped: false,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 6;
    scene.add(mesh);

    pool.push({
      mesh,
      geo,
      mat,
      posAttr,
      colAttr,
      uvAttr,
      tips: new Float32Array(RIBBON_SAMPLES * 3),
      bases: new Float32Array(RIBBON_SAMPLES * 3),
      count: 0,
      activeKey: '',
      ownerSlot: -1,
      channel: '',
      hex: 0xffffff,
      fadeLife: 0,
      maxFade: 0.24,
      tracking: false,
      lastTip: new THREE.Vector3(),
      lastBase: new THREE.Vector3(),
    });
  }
  return pool;
}

/**
 * Push a world-space `(tip, base)` sample pair onto the head (`idx = 0`) of a ribbon ring buffer.
 * @param {WeaponRibbon} rb
 * @param {THREE.Vector3} tip
 * @param {THREE.Vector3} base
 */
function pushRibbonSample(rb, tip, base) {
  const limit = Math.min(rb.count, RIBBON_SAMPLES - 1);
  for (let i = limit; i > 0; i--) {
    const dst = i * 3;
    const src = (i - 1) * 3;
    rb.tips[dst] = rb.tips[src];
    rb.tips[dst + 1] = rb.tips[src + 1];
    rb.tips[dst + 2] = rb.tips[src + 2];
    rb.bases[dst] = rb.bases[src];
    rb.bases[dst + 1] = rb.bases[src + 1];
    rb.bases[dst + 2] = rb.bases[src + 2];
  }
  rb.tips[0] = tip.x;
  rb.tips[1] = tip.y;
  rb.tips[2] = tip.z;
  rb.bases[0] = base.x;
  rb.bases[1] = base.y;
  rb.bases[2] = base.z;
  rb.count = Math.min(RIBBON_SAMPLES, rb.count + 1);
}

/**
 * Rebuild ribbon vertex positions & HDR edge-to-wake gradient colors from its sample history.
 * @param {WeaponRibbon} rb
 */
function syncRibbonGeometry(rb) {
  if (rb.count < 2) {
    rb.mesh.visible = false;
    return;
  }
  _colTheme.setHex(rb.hex);
  _colHot.setRGB(
    Math.min(1.85, _colTheme.r * 0.58 + 1.15),
    Math.min(1.85, _colTheme.g * 0.58 + 1.15),
    Math.min(1.85, _colTheme.b * 0.58 + 1.15)
  );

  const pos = /** @type {Float32Array} */ (rb.posAttr.array);
  const col = /** @type {Float32Array} */ (rb.colAttr.array);
  const uvArr = /** @type {Float32Array} */ (rb.uvAttr.array);

  for (let i = 0; i < RIBBON_SAMPLES; i++) {
    const sIdx = Math.min(i, rb.count - 1) * 3;
    const tx = rb.tips[sIdx];
    const ty = rb.tips[sIdx + 1];
    const tz = rb.tips[sIdx + 2];
    let bx = rb.bases[sIdx];
    let by = rb.bases[sIdx + 1];
    let bz = rb.bases[sIdx + 2];

    const u = rb.count > 1 ? Math.min(1, i / (rb.count - 1)) : 0;
    // Taper ribbon width crisply toward the trailing tail (`widthFrac: 1.0 -> 0.12`)
    const widthFrac = 0.12 + 0.88 * Math.pow(1 - u, 1.35);
    bx = lerp(tx, bx, widthFrac);
    by = lerp(ty, by, widthFrac);
    bz = lerp(tz, bz, widthFrac);

    const vOut = i * 6;
    const vIn = vOut + 3;
    pos[vOut] = tx;
    pos[vOut + 1] = ty;
    pos[vOut + 2] = tz;
    pos[vIn] = bx;
    pos[vIn + 1] = by;
    pos[vIn + 2] = bz;
    const uvOut = i * 4;
    uvArr[uvOut] = u;
    uvArr[uvOut + 1] = 1;
    uvArr[uvOut + 2] = u;
    uvArr[uvOut + 3] = 0;

    // 2-tone HDR anime sakuga intensity bands along the arc (`head = incandescent razor -> tail = vivid saturated wake`)
    const fade = Math.max(0, 1 - u * 0.94);
    const hotMix = u < 0.26 ? 1.0 : u < 0.58 ? 0.48 : 0.08;
    const boost = u < 0.26 ? 1.28 : 1.08;
    col[vOut] = lerp(_colTheme.r * 1.15, _colHot.r, hotMix) * fade * boost;
    col[vOut + 1] = lerp(_colTheme.g * 1.15, _colHot.g, hotMix) * fade * boost;
    col[vOut + 2] = lerp(_colTheme.b * 1.15, _colHot.b, hotMix) * fade * boost;

    col[vIn] = _colTheme.r * 0.58 * fade;
    col[vIn + 1] = _colTheme.g * 0.58 * fade;
    col[vIn + 2] = _colTheme.b * 0.58 * fade;
  }

  rb.posAttr.needsUpdate = true;
  rb.colAttr.needsUpdate = true;
  rb.uvAttr.needsUpdate = true;
  rb.mesh.visible = true;
}

/**
 * Resolve world-space outer weapon tip & inner base joint for a fighter's active weapon channel.
 * @param {any} fighter
 * @param {'L' | 'R' | 'TAIL' | 'JAW' | 'HYDRA_L' | 'HYDRA_R'} channel
 * @param {THREE.Vector3} outTip
 * @param {THREE.Vector3} outBase
 * @returns {boolean}
 */
function sampleWeaponChannelWorld(fighter, channel, outTip, outBase) {
  const rig = fighter.rig;
  const J = rig?.joints;
  const A = rig?.anchors;
  if (!J) return false;

  if (channel === 'TAIL') {
    const tipNode = A?.tailTip || J.tail5 || J.tail4;
    const baseNode = J.tail3 || J.tail2;
    if (!tipNode || !baseNode) return false;
    tipNode.getWorldPosition(outTip);
    baseNode.getWorldPosition(outBase);
    return true;
  }
  if (channel === 'JAW') {
    const tipNode = A?.jawTip || rig.muzzleAnchor || J.jaw;
    const baseNode = J.neck || J.neck1 || J.head;
    if (!tipNode || !baseNode) return false;
    tipNode.getWorldPosition(outTip);
    baseNode.getWorldPosition(outBase);
    return true;
  }
  if (channel === 'HYDRA_L') {
    const tipNode = rig.muzzleAnchorL || J.jawL || J.headL;
    const baseNode = J.neckL1 || J.headL;
    if (!tipNode || !baseNode) return false;
    tipNode.getWorldPosition(outTip);
    baseNode.getWorldPosition(outBase);
    return true;
  }
  if (channel === 'HYDRA_R') {
    const tipNode = rig.muzzleAnchorR || J.jawR || J.headR;
    const baseNode = J.neckR1 || J.headR;
    if (!tipNode || !baseNode) return false;
    tipNode.getWorldPosition(outTip);
    baseNode.getWorldPosition(outBase);
    return true;
  }
  if (channel === 'L') {
    const tipNode = A?.scytheTipL || A?.clawTipL || J.clawL || J.handL;
    const baseNode = J.forearmL || J.armL;
    if (!tipNode || !baseNode) return false;
    tipNode.getWorldPosition(outTip);
    baseNode.getWorldPosition(outBase);
    return true;
  }
  const tipNode = A?.scytheTipR || A?.clawTipR || J.clawR || J.handR;
  const baseNode = J.forearmR || J.armR;
  if (!tipNode || !baseNode) return false;
  tipNode.getWorldPosition(outTip);
  baseNode.getWorldPosition(outBase);
  return true;
}

/**
 * Determine which 3D bone ribbon channels should trace during `fighter`'s current active melee move.
 * @param {any} fighter
 * @param {any} mv
 * @returns {Array<'L' | 'R' | 'TAIL' | 'JAW' | 'HYDRA_L' | 'HYDRA_R'>}
 */
function getMoveRibbonChannels(fighter, mv) {
  const id = fighter.spec?.id;
  if (mv.id === 'heavy' && (id === 'sandwich_tortoise' || id === 'boba_basilisk')) {
    return ['TAIL'];
  }
  if (id === 'boba_basilisk') {
    if (mv.id === 'light') return ['HYDRA_L'];
    if (mv.id === 'light_2') return ['HYDRA_R'];
    if (mv.kind === 'apex_starter' || mv.kind === 'charge_heavy') return ['JAW', 'HYDRA_L', 'HYDRA_R'];
  }
  if (id === 'sandwich_tortoise' && mv.id === 'combo_finisher') {
    return ['JAW', 'R'];
  }
  if (
    mv.id === 'combo_finisher' ||
    mv.id === 'riposte' ||
    mv.id === 'dash_attack' ||
    mv.kind === 'heavy' ||
    mv.kind === 'charge_heavy' ||
    mv.kind === 'apex_starter'
  ) {
    return ['R', 'L'];
  }
  if (mv.id === 'light_2') return ['L'];
  return ['R'];
}

/**
 * Sample post-pose, post-IK 3D weapon bones across all fighters to build exact bone-tracked slash ribbons!
 * @param {WeaponRibbon[]} pool
 * @param {any[]} fighters
 */
export function stepWeaponRibbonPool(pool, fighters) {
  if (!pool || !fighters) return;

  for (const rb of pool) {
    rb.tracking = false;
  }

  for (const f of fighters) {
    if (!f?.isAlive || !f.rig) continue;
    if ((f.hitstopTimer || 0) > 0) {
      for (const rb of pool) {
        if (rb.ownerSlot === f.slot && rb.fadeLife > 0) rb.tracking = true;
      }
      continue;
    }
    const mv = f.currentMove;
    const pNorm = f.phaseDur > 0.001 ? f.phaseTime / f.phaseDur : 0;
    const isTortoiseSaucer = f.spec?.id === 'sandwich_tortoise' && mv?.kind === 'charge_heavy';
    const inLateCommit = f.phase === 'commit' && pNorm > 0.72;
    const inActiveArc = f.phase === 'active' && pNorm <= 0.80;
    if (
      (!inLateCommit && !inActiveArc) ||
      !mv ||
      !mv.slashColor ||
      mv.kind === 'breath' ||
      mv.kind === 'clinch_attempt' ||
      isTortoiseSaucer
    ) {
      continue;
    }

    f.rig.root.updateMatrixWorld(false);
    const channels = getMoveRibbonChannels(f, mv);
    const swingKey = `${f.slot}:${mv.id}`;

    for (const ch of channels) {
      if (!sampleWeaponChannelWorld(f, ch, _tipW, _baseW)) continue;

      let rb = pool.find(
        (r) => r.ownerSlot === f.slot && r.channel === ch && r.activeKey === swingKey && r.fadeLife > r.maxFade * 0.62
      );
      if (!rb) {
        rb =
          pool.find((r) => r.fadeLife <= 0 && !r.tracking) ||
          pool.reduce((oldest, cur) => (cur.fadeLife < oldest.fadeLife ? cur : oldest), pool[0]);
        rb.ownerSlot = f.slot;
        rb.channel = ch;
        rb.activeKey = swingKey;
        rb.hex = mv.slashColor || f.spec.themeColor || 0xffd24c;
        rb.count = 0;
        rb.maxFade = 0.24;
        rb.lastTip.copy(_tipW);
        rb.lastBase.copy(_baseW);
      }

      // Sub-step fast 2-frame ballistic snaps so crescent arcs stay crisp and facet-free!
      const tipDist = rb.count > 0 ? _tipW.distanceTo(rb.lastTip) : 0;
      if (rb.count > 0 && tipDist > 2.2) {
        const subSteps = Math.min(3, Math.ceil(tipDist / 2.2));
        for (let s = 1; s < subSteps; s++) {
          const a = s / subSteps;
          _midTip.lerpVectors(rb.lastTip, _tipW, a);
          _midBase.lerpVectors(rb.lastBase, _baseW, a);
          pushRibbonSample(rb, _midTip, _midBase);
        }
      }
      if (rb.count === 0 || tipDist > 0.22) {
        pushRibbonSample(rb, _tipW, _baseW);
        rb.lastTip.copy(_tipW);
        rb.lastBase.copy(_baseW);
      }
      rb.fadeLife = rb.maxFade;
      rb.mat.opacity = 0.94;
      rb.tracking = true;
      syncRibbonGeometry(rb);
    }
  }
}

/**
 * Step fade-out dissipation on completed 3D weapon ribbons using stepped pixel-art opacity quantization.
 * @param {WeaponRibbon[]} pool
 * @param {number} dt
 */
export function updateWeaponRibbonPool(pool, dt) {
  if (!pool) return;
  for (const rb of pool) {
    if (rb.fadeLife <= 0) continue;
    if (!rb.tracking) {
      rb.fadeLife -= dt;
      if (rb.fadeLife <= 0) {
        rb.fadeLife = 0;
        rb.count = 0;
        rb.activeKey = '';
        rb.mesh.visible = false;
        continue;
      }
      const ratio = clamp(rb.fadeLife / rb.maxFade, 0, 1);
      // 6-step pixel-art opacity quantization!
      const stepped = Math.ceil(ratio * 6) / 6;
      rb.mat.opacity = stepped * 0.92;
    }
  }
}

/**
 * Lazily construct Banquet Shell's parented 3D Carapace Port Nozzle Rings,
 * 4 Dual-Layer Additive Molten-Butter Rocket Flame Cones, and Spinning Equatorial Saw-Rim Disc
 * inside a child `THREE.Group` on `J.torso` (invisible during normal play; zero effect on direct-mesh AABB checks).
 *
 * @param {any} rig
 * @param {any} J
 */
export function ensureTortoiseShellJetMeshes(rig, J) {
  if (rig._shellJetRig) return rig._shellJetRig;
  if (!J?.torso) return null;

  const group = new THREE.Group();
  group.name = 'banquetShellJetFx';
  group.visible = false;
  J.torso.add(group);

  const collarGeo = new THREE.TorusGeometry(0.92, 0.24, 7, 14);
  const collarMat = rig.mat || new THREE.MeshBasicMaterial({ color: 0x2c160a });

  // Cone points along `+Y` by default in Three.js; shift geometry so base sits at `(0, 0, 0)` and tip blasts toward `+Y`!
  const outerConeGeo = new THREE.ConeGeometry(0.96, 5.4, 9, 1, true);
  outerConeGeo.translate(0, 2.7, 0);
  const coreConeGeo = new THREE.ConeGeometry(0.54, 3.6, 8, 1, false);
  coreConeGeo.translate(0, 1.8, 0);

  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff7818).multiplyScalar(1.35),
    transparent: true,
    opacity: 0.88,
    ...ADD_RGB_BLEND,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    depthWrite: false,
    toneMapped: false,
  });
  const coreFlameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfff4b8).multiplyScalar(1.55),
    transparent: true,
    opacity: 0.95,
    ...ADD_RGB_BLEND,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    depthWrite: false,
    toneMapped: false,
  });

  // 4 limb openings around Banquet Shell's `X-Y` sandwich perimeter in `J.torso` local space (`center = (0, 3.65, -1.65)`)
  const portCoords = [
    [2.78, 5.65, -1.45],
    [-2.78, 5.65, -1.45],
    [2.68, 1.55, -1.45],
    [-2.68, 1.55, -1.45],
  ];

  // Merge all 4 port collars, 4 outer flames, and 4 core flames into 3 batched meshes (`-9` peak draw calls!)
  /** @type {THREE.BufferGeometry[]} */
  const collarGeos = [];
  /** @type {THREE.BufferGeometry[]} */
  const outerGeos = [];
  /** @type {THREE.BufferGeometry[]} */
  const coreGeos = [];
  const cx = 0, cy = 3.65, cz = -1.45;
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < 4; i++) {
    const [px, py, pz] = portCoords[i];
    const radialAng = Math.atan2(py - cy, px);
    const thrustAng = radialAng + 0.55;

    const cg = collarGeo.clone();
    _e.set(0.22, radialAng * 0.35, radialAng);
    _q.setFromEuler(_e);
    _p.set(px * 0.94 - cx, lerp(cy, py, 0.92) - cy, pz + 0.15 - cz);
    cg.applyMatrix4(_m.compose(_p, _q, _s));
    collarGeos.push(cg);

    _e.set(-0.08, 0, thrustAng - Math.PI * 0.5);
    _q.setFromEuler(_e);
    _p.set(px - cx, py - cy, pz - cz);
    _m.compose(_p, _q, _s);

    const og = outerConeGeo.clone();
    og.applyMatrix4(_m);
    outerGeos.push(og);

    const kg = coreConeGeo.clone();
    kg.applyMatrix4(_m);
    coreGeos.push(kg);
  }
  collarGeo.dispose();
  outerConeGeo.dispose();
  coreConeGeo.dispose();

  const mergedCollarGeo = mergeGeometries(collarGeos, false);
  const colPosCnt = mergedCollarGeo.attributes.position.count;
  const cc = new THREE.Color(0x2c160a);
  const cArr = new Float32Array(colPosCnt * 3);
  for (let vi = 0; vi < colPosCnt; vi++) {
    cArr[vi * 3] = cc.r;
    cArr[vi * 3 + 1] = cc.g;
    cArr[vi * 3 + 2] = cc.b;
  }
  mergedCollarGeo.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
  mergedCollarGeo.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(colPosCnt * 4), 4));
  const collarMesh = new THREE.Mesh(mergedCollarGeo, collarMat);
  const outerMesh = new THREE.Mesh(mergeGeometries(outerGeos, false), outerFlameMat);
  const coreMesh = new THREE.Mesh(mergeGeometries(coreGeos, false), coreFlameMat);
  for (const g of [...collarGeos, ...outerGeos, ...coreGeos]) g.dispose();
  for (const m of [collarMesh, outerMesh, coreMesh]) {
    m.position.set(cx, cy, cz);
    m.frustumCulled = false;
  }
  outerMesh.renderOrder = 7;
  coreMesh.renderOrder = 8;
  group.add(collarMesh, outerMesh, coreMesh);

  // Spinning Equatorial Molten-Butter Circular-Saw Rim Disc encircling the 3-decker sandwich (`X-Y` plane of `J.torso`)!
  const sawPivot = new THREE.Group();
  sawPivot.position.set(0, 3.85, -2.35);
  group.add(sawPivot);

  const rimMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffc838).multiplyScalar(1.35),
    alphaMap: makeRimAlphaMap(),
    transparent: true,
    opacity: 0.72,
    ...ADD_RGB_BLEND,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    depthWrite: false,
    toneMapped: false,
  });
  const rimOuterGeo = new THREE.RingGeometry(4.45, 6.25, 24);
  const ruv = rimOuterGeo.attributes.uv;
  for (let i = 0; i < ruv.count; i++) {
    const seg = i % 25;
    const ring = Math.floor(i / 25);
    ruv.setXY(i, seg / 24, ring);
  }
  ruv.needsUpdate = true;
  const rimOuter = new THREE.Mesh(rimOuterGeo, rimMat);
  rimOuter.scale.set(1.0, 1.14, 1.0);
  rimOuter.frustumCulled = false;
  rimOuter.renderOrder = 6;
  sawPivot.add(rimOuter);

  /** @type {THREE.BufferGeometry[]} */
  const toothGeos = [];
  for (let t = 0; t < 8; t++) {
    const a = (t / 8) * Math.PI * 2;
    const tg = new THREE.ConeGeometry(0.55, 2.25, 4);
    tg.translate(0, 1.12, 0);
    tg.rotateZ(a - Math.PI * 0.82);
    tg.translate(Math.cos(a) * 5.25, Math.sin(a) * 5.95, 0);
    toothGeos.push(tg);
  }
  const teethMesh = new THREE.Mesh(mergeGeometries(toothGeos, false), coreFlameMat);
  for (const tg of toothGeos) tg.dispose();
  teethMesh.frustumCulled = false;
  teethMesh.renderOrder = 7;
  sawPivot.add(teethMesh);

  rig._shellJetRig = { group, collarMesh, outerMesh, coreMesh, sawPivot, outerFlameMat, coreFlameMat, rimMat, spinClock: 0 };
  return rig._shellJetRig;
}

/**
 * Update Banquet Shell's 3D Carapace Port Collars, 4-Port Rocket Flame Cones, and Spinning Saw-Rim Disc
 * during live `[R]` Shell-Jet Rush, airborne Charged `[E]` Meteor Slam, and `banquet_crater_press` cutscenes.
 *
 * @param {any} fighter
 * @param {any} J
 * @param {number} tuck
 * @param {number} dt
 */
export function updateTortoiseShellJetMeshes(fighter, J, tuck, dt) {
  const rig = fighter?.rig;
  if (!rig || fighter.spec?.id !== 'sandwich_tortoise') return;

  if (tuck <= 0.05 && !fighter.cinePose?.overboilGlow) {
    if (rig._shellJetRig) rig._shellJetRig.group.visible = false;
    return;
  }

  const jet = ensureTortoiseShellJetMeshes(rig, J);
  if (!jet) return;

  jet.group.visible = true;
  jet.spinClock += dt;

  const isThrusting =
    Boolean(fighter.cinePose?.overboilGlow) ||
    (tuck > 0.38 &&
      (fighter.phase === 'commit' ||
        fighter.phase === 'active' ||
        fighter.phase === 'power_attacker'));

  const thrustW = isThrusting ? clamp((tuck - 0.3) / 0.65, 0, 1) : 0;
  const collarScale = clamp(tuck * 1.25, 0.25, 1.0);

  jet.collarMesh.visible = tuck > 0.08;
  jet.collarMesh.scale.setScalar(collarScale);

  const firing = thrustW > 0.02;
  jet.outerMesh.visible = firing;
  jet.coreMesh.visible = firing;
  if (firing) {
    const qClock = Math.floor(jet.spinClock * 30) / 30;
    const pulse = 0.92 + 0.26 * Math.sin(qClock * 58);
    const radial = Math.min(1.22, thrustW * (0.86 + thrustW * 0.34) * pulse);
    jet.outerMesh.scale.set(radial, radial, 0.85 + 0.15 * pulse);
    jet.coreMesh.scale.set(radial * 0.96, radial * 0.96, 0.85 + 0.15 * pulse);
    jet.outerFlameMat.opacity = 0.28 + 0.62 * thrustW;
    jet.coreFlameMat.opacity = 0.32 + 0.66 * thrustW;
  }

  jet.sawPivot.visible = thrustW > 0.22;
  if (jet.sawPivot.visible) {
    jet.sawPivot.rotation.z = (jet.sawPivot.rotation.z - dt * 24.0) % (Math.PI * 2);
    const rimPulse = 0.96 + 0.07 * Math.sin(Math.floor(jet.spinClock * 30) * 1.9);
    jet.sawPivot.scale.set(rimPulse * thrustW, rimPulse * thrustW, 1);
    jet.rimMat.opacity = 0.44 + 0.34 * thrustW;
  }
}
