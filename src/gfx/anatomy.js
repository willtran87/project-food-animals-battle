// @ts-check
/**
 * High-Definition Biological Musculature, Curved Osteoderms, Multi-Digit Paws,
 * Hollow-Ground Fangs, Glacial Crystal Clusters & Articulated Organ Helpers (`src/gfx/anatomy.js`).
 *  - Eliminates blocky `rbox` armor slabs, rectangular foot blocks, 5-sided cones, and uniform sausage limbs.
 *  - Encodes `aFx.w` GPU channels:
 *      • `1.0 + w` (`0..0.92`): Muscle-belly normal swell & flex highlight (`uMuscleFlex`)
 *      • `2.0 + w` (`0..0.92`): Visceral organ / throat-sac / heart / simmer pulse (`uOrganPulse`)
 *      • `3.0 + u` (`0..0.92`): Traveling peristaltic throat / spine / gaster wave (`uPeristalsis`)
 */
import * as THREE from 'three';
import { clamp, lerp, TAU } from '../core/util.js';
import { Builder } from './build.js';
import { lerpHex, markHull, pushCustomSculpt, pushLoftedOrganism, pushSweptTube, smoother } from './sculpt.js';

const _c = new THREE.Color();
const _up = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _nrm = new THREE.Vector3();
const _bin = new THREE.Vector3();
const _pt = new THREE.Vector3();
const _v = new THREE.Vector3();
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();

/** Gaussian bell lobe centered at `mu` with width `sigma`. @param {number} x @param {number} mu @param {number} sigma */
function bell(x, mu, sigma) {
  const d = (x - mu) / sigma;
  return Math.exp(-d * d);
}

/**
 * Evaluate anatomical muscle-group displacement, inter-muscular sulcus cavity AO, and flex channel weight
 * around a limb cross-section (`u = 0..1` proximal->distal, `ca` = medial/lateral X, `sa` = anterior/posterior Z).
 * @param {'upperArm' | 'forearm' | 'thigh' | 'calf'} kind
 * @param {number} u
 * @param {number} ca
 * @param {number} sa
 * @param {1 | -1} side
 */
function evalLimbAnatomy(kind, u, ca, sa, side) {
  const lat = ca * side; // +1 = outer lateral, -1 = inner medial
  const ant = sa; // +1 = front anterior, -1 = rear posterior
  let bulge = 0;
  let groove = 0;
  let flexW = 0;

  if (kind === 'upperArm') {
    // Cohesive, powerful creature upper arm (harmonized with smooth weighty legs — no Popeye balloon biceps or pinched elbows!)
    const delt = bell(u, 0.22, 0.22) * Math.max(0, lat * 0.78 + 0.38) * 0.28;
    const bicep = bell(u, 0.5, 0.24) * Math.pow(Math.max(0, ant), 1.25) * (1 - Math.abs(lat) * 0.24) * 0.26;
    const tricep = bell(u, 0.42, 0.24) * Math.pow(Math.max(0, -ant), 1.25) * 0.25;
    const bicipitalSulcus = bell(u, 0.52, 0.28) * Math.exp(-ant * ant * 8.5) * 0.11;
    const elbowNeckPinch = smoother(clamp((u - 0.72) / 0.25, 0, 1)) * 0.09;
    bulge = delt + bicep + tricep - bicipitalSulcus - elbowNeckPinch;
    groove = clamp((bicipitalSulcus + elbowNeckPinch * 0.35) * 1.45, 0, 0.26);
    flexW = clamp(bicep * 1.85 + delt * 1.35 + tricep * 1.4, 0, 0.86);
  } else if (kind === 'forearm') {
    // Sturdy, powerful creature forearm tapering cleanly into the wrist without lumpy proximal balloons!
    const brachio = bell(u, 0.26, 0.22) * Math.max(0, lat * 0.62 + ant * 0.62 + 0.22) * 0.26;
    const flexor = bell(u, 0.32, 0.22) * Math.max(0, -ant * 0.72 - lat * 0.24 + 0.2) * 0.22;
    const wristTaper = smoother(clamp((u - 0.5) / 0.44, 0, 1)) * 0.13;
    const extensorFurrow = bell(u, 0.44, 0.3) * Math.exp(-Math.pow(lat - 0.35, 2) * 10) * 0.09;
    bulge = brachio + flexor - wristTaper - extensorFurrow;
    groove = clamp(extensorFurrow * 1.6 + wristTaper * 0.4, 0, 0.24);
    flexW = clamp((brachio + flexor) * 1.75, 0, 0.84);
  } else if (kind === 'thigh') {
    // Smooth, weighty organic creature thigh: cohesive columnar fullness without shredded bodybuilder teardrops or deep IT-band trenches!
    const vastLat = bell(u, 0.4, 0.28) * Math.pow(Math.max(0, lat * 0.8 + ant * 0.32), 1.15) * 0.28;
    const vastMed = bell(u, 0.58, 0.22) * Math.pow(Math.max(0, -lat * 0.68 + ant * 0.62), 1.2) * 0.2;
    const rectFem = bell(u, 0.38, 0.26) * Math.pow(Math.max(0, ant), 1.3) * 0.22;
    const hamstrings = bell(u, 0.44, 0.28) * Math.pow(Math.max(0, -ant), 1.2) * 0.26;
    const itBandGroove = bell(u, 0.48, 0.3) * Math.exp(-Math.pow(ant + 0.08, 2) * 10) * Math.max(0, lat) * 0.09;
    const kneeTendonPinch = smoother(clamp((u - 0.74) / 0.24, 0, 1)) * 0.09;
    bulge = vastLat + vastMed + rectFem + hamstrings - itBandGroove - kneeTendonPinch;
    groove = clamp((itBandGroove + kneeTendonPinch * 0.35) * 1.4, 0, 0.24);
    flexW = clamp((vastLat + vastMed + rectFem + hamstrings) * 1.35, 0, 0.82);
  } else {
    // Sturdy columnar lower leg / shin: gentle natural calf taper without protruding diamond gastrocnemius shelves!
    const gastroc = bell(u, 0.32, 0.24) * Math.pow(Math.max(0, -ant), 1.2) * 0.26;
    const tibialis = bell(u, 0.38, 0.26) * Math.pow(Math.max(0, ant * 0.76 + lat * 0.38), 1.35) * 0.18;
    const achillesCord = smoother(clamp((u - 0.5) / 0.44, 0, 1)) * Math.exp(-lat * lat * 22) * Math.max(0, -ant) * 0.1;
    const anklePinch = smoother(clamp((u - 0.54) / 0.42, 0, 1)) * 0.13;
    const shinSulcus = bell(u, 0.46, 0.32) * Math.exp(-Math.pow(ant - 0.12, 2) * 9.5) * 0.08;
    bulge = gastroc + tibialis + achillesCord - anklePinch - shinSulcus;
    groove = clamp((shinSulcus * 1.5 + Math.max(0, anklePinch - achillesCord) * 0.4), 0, 0.22);
    flexW = clamp((gastroc + tibialis) * 1.5, 0, 0.8);
  }

  return { bulge, groove, flexW };
}

/**
 * Sculpt a seamless, multi-bellied anatomical limb (`upperArm`, `forearm`, `thigh`, or `calf`)
 * with muscle-sulcus cavity AO, tendon taper, and GPU `uMuscleFlex` vertex channel encoding!
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   kind: 'upperArm' | 'forearm' | 'thigh' | 'calf',
 *   pts: Array<[number, number, number]>,
 *   r0: number,
 *   r1: number,
 *   side?: 1 | -1,
 *   muscleAmp?: number,
 *   sx?: number,
 *   sy?: number,
 *   tubularSegs?: number,
 *   radialSegs?: number,
 *   color: number | ((u: number, sa: number, ca: number) => number),
 *   sulcusColor?: number,
 *   tile?: number,
 *   matClass?: number
 * }} opts
 */
export function pushMuscularLimb(b, opts) {
  // Extend proximal origin slightly upstream over the joint pivot so the muscle insertion hoods seamlessly
  // around the joint instead of pinching like a sausage link next to a separate exposed ball!
  const rawPts = opts.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  if (rawPts.length >= 2) {
    const dir0 = _v.subVectors(rawPts[1], rawPts[0]).normalize();
    rawPts[0] = rawPts[0].clone().addScaledVector(dir0, -opts.r0 * 0.46);
  }
  const curve = new THREE.CatmullRomCurve3(rawPts, false, 'centripetal', 0.5);
  const curveLen = Math.max(1.0, curve.getLength());
  const midCircum = Math.max(2.0, Math.round(lerp(opts.r0, opts.r1, 0.5) * TAU * 0.5) * 2);
  const tSeg = opts.tubularSegs ?? 18;
  const rSeg = opts.radialSegs ?? 22;
  const side = opts.side ?? 1;
  const mAmp = opts.muscleAmp ?? 1.0;
  const isLeg = opts.kind === 'thigh' || opts.kind === 'calf';
  const sx = (opts.sx ?? 1.0) * (isLeg ? 1.0 : 1.02);
  const sy = (opts.sy ?? 1.0) * (isLeg ? 1.02 : 1.1);
  const tile = opts.tile ?? 2;
  const matClass = opts.matClass ?? 1;

  // True C1 hemispherical proximal dome seated inside the joint condyle (eliminates flat horizontal pancake shelves!)
  const us = [0, 0.035, 0.088, 0.148];
  for (let i = 1; i < tSeg; i++) us.push(0.148 + (i / tSeg) * 0.782);
  us.push(0.93, 0.972, 1.0);

  const rows = us.length;
  const cols = rSeg + 1;
  const vCount = rows * cols;
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const flexArr = new Float32Array(vCount);
  const indices = [];

  _up.set(0, 0, 1);

  for (let i = 0; i < rows; i++) {
    const u = us[i];
    curve.getPoint(u, _pt);
    curve.getTangent(clamp(u, 0.002, 0.998), _tan);

    _bin.crossVectors(_up, _tan);
    if (_bin.lengthSq() < 1e-5) {
      _up.set(1, 0, 0);
      _bin.crossVectors(_up, _tan);
    }
    _bin.normalize();
    _nrm.crossVectors(_tan, _bin).normalize();
    _up.copy(_nrm);

    // Smooth hemispherical proximal/distal condyle domes (zero abrupt radial shelf at knee/elbow/hip pivots!)
    let cap = 1;
    if (i === 0) cap = 0.06;
    else if (i === 1) cap = 0.42;
    else if (i === 2) cap = 0.68;
    else if (i === 3) cap = 0.86;
    else if (u < 0.22) cap = lerp(0.86, 1.0, smoother((u - 0.148) / 0.072));
    else if (i === rows - 3) cap = 0.88;
    else if (i === rows - 2) cap = 0.56;
    else if (i === rows - 1) cap = 0.06;

    const baseR = Math.max(0.02, lerp(opts.r0, opts.r1, u));

    for (let j = 0; j < cols; j++) {
      const ang = (j / rSeg) * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const anat = evalLimbAnatomy(opts.kind, u, ca, sa, side);
      // Subtle anatomical fascicle contour on upper body; smooth leathery/furry pillar hide on legs!
      const fascicleWave = Math.cos(ang * 6 + side * u * 1.8);
      const fascicleAmp = Math.max(0, anat.bulge) * (isLeg ? 0.035 : 0.055);
      const fascicle = fascicleWave * fascicleAmp;
      const fascicleGroove = Math.max(0, -fascicleWave) * fascicleAmp * 1.65;
      const totGroove = clamp(anat.groove + fascicleGroove, 0, 0.54);
      const r = Math.max(0.02, baseR * 0.92 * (1 + (anat.bulge + fascicle) * mAmp * 0.82)) * cap;

      const idx = i * cols + j;
      pos[idx * 3] = _pt.x + (_bin.x * ca * sx + _nrm.x * sa * sy) * r;
      pos[idx * 3 + 1] = _pt.y + (_bin.y * ca * sx + _nrm.y * sa * sy) * r;
      pos[idx * 3 + 2] = _pt.z + (_bin.z * ca * sx + _nrm.z * sa * sy) * r;
      uvs[idx * 2] = (j / rSeg) * midCircum;
      uvs[idx * 2 + 1] = u * curveLen;

      flexArr[idx] = anat.flexW > 0.02 && cap > 0.7 ? 1.0 + Math.min(0.92, anat.flexW) : 0;

      let hex = typeof opts.color === 'function' ? opts.color(u, sa, ca) : opts.color;
      if (opts.sulcusColor !== undefined && totGroove > 0.02) {
        hex = lerpHex(hex, opts.sulcusColor, clamp(totGroove * 1.95, 0, 0.8));
      }
      _c.setHex(hex);
      // Balanced painterly anatomical shading: gentle top-crown lift (never washes white fur into bloom!) + soft sulcus AO
      const crownBoost = 1 + Math.max(0, anat.bulge + fascicle) * 0.14;
      const sulcusAo = (1 - totGroove * 0.58) * (1 - 0.12 * clamp(-sa, 0, 1));
      const shade = crownBoost * sulcusAo;
      col[idx * 3] = Math.min(1, _c.r * shade);
      col[idx * 3 + 1] = Math.min(1, _c.g * shade);
      col[idx * 3 + 2] = Math.min(1, _c.b * shade);
    }
  }

  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < rSeg; j++) {
      const a = i * cols + j;
      const bIdx = a + 1;
      const c = a + cols;
      const d = c + 1;
      // Right-handed (_bin = _up x _tan, _nrm = _tan x _bin) frame requires CCW (a, bIdx, c) for outward normals!
      indices.push(a, bIdx, c, bIdx, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(indices);
  markHull(b, true, { pos, col, flex: flexArr, rows, cols, tile, matClass });
  pushCustomSculpt(b, geo, col, tile, matClass, flexArr, 0, false, uvs);
}

/**
 * Evaluate high-definition anatomical torso musculature (`pectoralis`, `rectus abdominis`, `serratus anterior`,
 * `latissimus dorsi`, `trapezius`, `erector spinae` spinal furrow) for `pushLoftedOrganism` torsos!
 * @param {number} u `0..1` bottom-to-top
 * @param {number} _ang
 * @param {number} ca `cos(ang)` lateral X (`-1..+1`)
 * @param {number} sa `sin(ang)` front/back Z (`+1` = chest/belly, `-1` = dorsal back)
 * @param {{ pecAmp?: number, abAmp?: number, serratusAmp?: number, latAmp?: number }} [cfg]
 */
export function evalTorsoMuscles(u, _ang, ca, sa, cfg = {}) {
  const absX = Math.abs(ca);
  const pecK = cfg.pecAmp ?? 1.0;
  const abK = cfg.abAmp ?? 1.0;
  const serK = cfg.serratusAmp ?? 1.0;
  const latK = cfg.latAmp ?? 1.0;

  // 1. Pectoralis Major clavicular & sternal armor slabs + bold 4-bundle radiating fibers + deep sternal cleavage!
  const sternalCleft = Math.exp(-ca * ca * 26);
  const pecFan = 1 + 0.28 * Math.cos((u - 0.66) * 22 - absX * 8);
  const pecSlab =
    bell(u, 0.67, 0.15) *
    Math.pow(Math.max(0, sa - 0.18), 1.2) *
    (1 - sternalCleft * 0.92) *
    (1 - Math.pow(absX, 3.0)) *
    0.86 *
    pecFan *
    pecK;
  const underPecFold = bell(u, 0.5, 0.048) * Math.max(0, sa - 0.3) * (1 - sternalCleft * 0.45) * 0.34 * pecK;

  // 2. 8-Pack Rectus Abdominis / Plastron blocks + deep central Linea Alba + horizontal tendinous intersections
  const abBand = bell(u, 0.31, 0.2) * Math.pow(Math.max(0, sa - 0.26), 1.28) * Math.max(0, 1 - absX * 1.32);
  const abRows = Math.abs(Math.sin((u - 0.08) * Math.PI * 7.5));
  const lineaAlba = Math.exp(-ca * ca * 34);
  const abs = abBand * (0.28 + 0.52 * abRows) * (1 - lineaAlba * 0.9) * abK;
  const abCrease = abBand * ((1 - abRows) * 0.28 + lineaAlba * 0.3) * abK;

  // 3. Macro-readable 5-tier Serratus Anterior, Costal Rib Arch & Muscular Oblique Flanks!
  const serMask = bell(u, 0.5, 0.22) * bell(sa, 0.22, 0.42) * Math.pow(absX, 1.35);
  const serWave = 0.5 + 0.5 * Math.cos((u * 11.0 - sa * 3.0) * Math.PI);
  const serRib = serMask * serWave * 0.64 * serK;
  const serCrease = serMask * (1 - serWave) * 0.3 * serK;
  const costalArch = bell(u, 0.47, 0.058) * Math.max(0, sa - 0.12) * bell(absX, 0.46, 0.22) * 0.24 * pecK;
  const waistCut = bell(u, 0.2, 0.14) * (0.12 + 0.11 * Math.pow(absX, 1.5)) * (1 - Math.max(0, -sa) * 0.35);

  // 4. Godzilla Latissimus Dorsi V-wings + Trapezius Yoke + Spinous-Process Vertebral Knobs & Erector Columns
  const latStriation = 1 + 0.22 * Math.cos((u * 11 + absX * 5) * Math.PI * 0.5);
  const latFlare = bell(u, 0.66, 0.22) * Math.pow(absX, 1.35) * Math.max(0, -sa + 0.26) * 0.74 * latStriation * latK;
  const scapulaRidge = bell(u, 0.72, 0.13) * bell(absX, 0.46, 0.12) * Math.max(0, -sa - 0.2) * 0.32 * latK;
  const trapHood = bell(u, 0.88, 0.13) * Math.max(0, -sa + 0.14) * (1 - absX * 0.4) * 0.56 * latK;
  const spineFurrow = Math.exp(-ca * ca * 24) * Math.max(0, -sa - 0.34) * bell(u, 0.5, 0.36) * 0.44 * latK;
  const spinousKnobs =
    Math.exp(-ca * ca * 70) * Math.max(0, -sa - 0.56) * bell(u, 0.52, 0.34) * Math.pow(Math.max(0, Math.cos(u * Math.PI * 14)), 2) * 0.26 * latK;
  const erector = bell(absX, 0.26, 0.13) * Math.max(0, -sa - 0.32) * bell(u, 0.46, 0.33) * 0.48 * latK;

  const dr =
    pecSlab +
    abs +
    serRib +
    costalArch +
    latFlare +
    scapulaRidge +
    trapHood +
    erector +
    spinousKnobs -
    underPecFold -
    abCrease -
    serCrease -
    spineFurrow -
    waistCut;
  const groove = clamp((underPecFold + abCrease + serCrease + spineFurrow + waistCut * 0.45 + sternalCleft * pecSlab * 0.75) * 1.95, 0, 0.48);
  const flex = clamp(pecSlab * 1.45 + abs * 1.35 + latFlare * 1.25 + serRib * 1.3 + trapHood + scapulaRidge, 0, 0.92);

  return { dr, groove, flex: flex > 0.03 ? 1.0 + flex : 0 };
}

/**
 * Sculpt bulging Masseter & Temporalis jaw-closing muscle jowls on the rear cheeks of a skull (`flex = 1.86`)
 * so jaws visibly swell and tense during bites, roars, and grapples!
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   x: number, y: number, z: number,
 *   rx: number, ry: number, rz: number,
 *   topHex: number, sulcusHex: number,
 *   tile?: number, matClass?: number
 * }} o
 */
export function pushJawMasseter(b, o) {
  // Streamlined temporal jaw contour seated flush inside skull cheeks (eliminates protruding rear cheek spheres!)
  b.sym((s) => {
    pushLoftedOrganism(
      b,
      8,
      12,
      (u, _ang, ca, sa) => {
        const env = Math.sin(clamp(u, 0.04, 0.96) * Math.PI);
        const lx = o.rx * 0.54 * ca * env;
        const ly = (u - 0.5) * o.ry * 1.55;
        const lz = sa * o.rz * 0.78 * env;
        const col = lerpHex(o.sulcusHex, o.topHex, clamp(0.5 + u * 0.4 + ca * s * 0.2, 0, 1));
        return { x: s * o.x * 0.82 + lx, y: o.y + ly, z: o.z + 0.25 + lz, color: col, flex: 1.72 };
      },
      { tile: o.tile ?? 2, matClass: o.matClass ?? 1 }
    );
  });
}

/**
 * Sculpt a double-curved, keeled biological keratin/chitin/brioche osteoderm scute plate
 * (replaces all blocky `b.rbox` shoulder pauldrons, marginal turtle scutes, and shin plates!).
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   x: number, y: number, z: number,
 *   w: number, h: number, d: number,
 *   rx?: number, ry?: number, rz?: number,
 *   keel?: number,
 *   baseHex: number,
 *   ridgeHex: number,
 *   rimHex?: number,
 *   tile?: number,
 *   matClass?: number
 * }} o
 */
export function pushOrganicScute(b, o) {
  _e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'XYZ');
  _q.setFromEuler(_e);
  const keel = o.keel ?? 0.32;
  const rimCol = o.rimHex ?? lerpHex(o.baseHex, 0x1a120c, 0.35);

  pushLoftedOrganism(
    b,
    9,
    14,
    (u, _ang, ca, sa) => {
      const env = Math.sin(clamp(u, 0.02, 0.98) * Math.PI);
      // Subtly hexagonal/shield-shaped biological osteoderm silhouette
      const shield = 1 - 0.16 * Math.pow(u, 1.6);
      const lx = ca * o.w * 0.5 * Math.pow(env, 0.72) * shield;
      const ly = (u - 0.5) * o.h;
      const ridge = sa > 0 ? Math.exp(-ca * ca * 7.5) * o.d * keel * env : 0;
      const growthRing = 1 + 0.05 * Math.cos(env * Math.PI * 5);
      const lz = (sa * o.d * 0.45 * Math.pow(env, 0.75) + ridge) * growthRing;
      _v.set(lx, ly, lz).applyQuaternion(_q);

      const isKeel = sa > 0.25 && Math.abs(ca) < 0.35;
      const col = isKeel ? o.ridgeHex : env < 0.38 ? rimCol : lerpHex(o.baseHex, o.ridgeHex, clamp(sa * 0.45 + 0.25, 0, 1));
      return { x: o.x + _v.x, y: o.y + _v.y, z: o.z + _v.z, color: col };
    },
    { tile: o.tile ?? 3, matClass: o.matClass ?? 1 }
  );
}

/**
 * Sculpt an arched, multi-digit anatomical paw / reptile foot / raptor talon foot with heel pad,
 * metatarsal bridge, digital knuckle bosses, and curved keeled claws (replaces rectangular `rbox` slab feet!).
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   footH: number,
 *   width: number,
 *   length: number,
 *   toes?: number,
 *   skinTopHex: number,
 *   skinPadHex: number,
 *   clawBaseHex: number,
 *   clawTipHex: number,
 *   tile?: number,
 *   matClass?: number,
 *   clawTile?: number,
 *   clawClass?: number
 * }} o
 */
export function pushAnatomicalFoot(b, o) {
  const fh = o.footH;
  const hw = o.width * 0.5;
  const hl = o.length * 0.5;
  const nToes = o.toes ?? 4;

  // 1. Arched Metatarsal Dorsum & Sculpted Plantar Heel/Metatarsal Cushion Pads (eliminates smooth slipper underside!)
  const padDarkHex = lerpHex(o.skinPadHex, 0x161214, 0.28);
  pushLoftedOrganism(
    b,
    11,
    18,
    (u, _ang, ca, sa) => {
      // u = 0 (heel) -> u = 1 (forefoot knuckles)
      const z = -hl * 0.78 + u * o.length * 0.86;
      const spread = 0.7 + 0.38 * smoother(u);
      const archEnv = Math.sin(clamp(u, 0.03, 0.97) * Math.PI);
      const toeCleft = u > 0.52 ? 0.065 * Math.cos(ca * Math.PI * nToes) * ((u - 0.52) / 0.48) : 0;
      const tendonRidge = sa > 0.2 ? 0.08 * Math.cos(ca * Math.PI * nToes) * u : 0;
      const x = ca * hw * spread * Math.pow(archEnv, 0.35);
      // Sculpted plantar arch cavity between heel cushion (u < 0.32) and forefoot metatarsal pad (u > 0.62)
      const plantarArch = sa < -0.2 ? Math.sin(clamp((u - 0.22) / 0.52, 0, 1) * Math.PI) * 0.14 * (1 - Math.abs(ca) * 0.4) : 0;
      const topH = fh * (0.98 - u * 0.22) * Math.pow(archEnv, 0.32) + tendonRidge + toeCleft;
      const y = sa < 0 ? -fh + 0.44 + sa * 0.4 + plantarArch : -fh + 0.44 + sa * topH;
      const isPad = sa < -0.34 && (u < 0.36 || u > 0.58) && Math.abs(ca) < 0.78;
      const col = isPad
        ? padDarkHex
        : sa < -0.15
          ? o.skinPadHex
          : lerpHex(o.skinPadHex, o.skinTopHex, clamp(sa * 0.72 + 0.42, 0, 1));
      return { x, y, z, color: col, flex: u > 0.55 ? 1.35 : 0 };
    },
    { tile: o.tile ?? 2, matClass: o.matClass ?? 1, hull: 'digits' }
  );

  // Dorsal tarsal ankle-guard scute overlapping the ankle-to-foot bridge
  pushOrganicScute(b, {
    x: 0,
    y: -fh + 0.94,
    z: -hl * 0.12,
    w: o.width * 0.66,
    h: o.length * 0.38,
    d: fh * 0.32,
    rx: -0.62,
    keel: 0.24,
    baseHex: o.skinTopHex,
    ridgeHex: lerpHex(o.skinTopHex, o.clawTipHex, 0.22),
    rimHex: o.skinPadHex,
    tile: o.tile ?? 2,
    matClass: o.matClass ?? 1,
  });

  // 2. Splayed Multi-Joint Digital Phalanges + Extensor Tendons + Plantar Toe Cushions + Curved Keeled Talons
  for (let t = 0; t < nToes; t++) {
    const frac = nToes === 1 ? 0 : (t / (nToes - 1)) * 2 - 1;
    const ta = frac * 0.48;
    const kx = Math.sin(ta) * (hw * 0.94);
    const kz = hl * 0.58 + Math.cos(ta) * (hl * 0.26);
    const midScale = 1.08 - Math.abs(frac) * 0.15;

    pushSweptTube(
      b,
      [
        [kx * 0.38, -fh + 0.88, -hl * 0.08],
        [kx * 0.76, -fh + 0.68, kz * 0.52],
        [kx * 0.96, -fh + 0.5, kz],
      ],
      (u) => (0.18 - u * 0.05) * midScale,
      {
        tubularSegs: 5,
        radialSegs: 6,
        sx: 1.15,
        sy: 0.72,
        color: lerpHex(o.skinTopHex, o.clawTipHex, 0.16),
        tile: o.tile ?? 2,
        matClass: o.matClass ?? 1,
      }
    );

    // Fleshy digital knuckle boss + dark plantar digital toe cushion + ungual claw sheath
    b.ball(o.skinTopHex, 0.45 * midScale, 1, kx, -fh + 0.44, kz, 1.04, 0.84, 1.22);
    b.ball(padDarkHex, 0.38 * midScale, 1, kx * 1.04, -fh + 0.16, kz + 0.16, 0.95, 0.42, 1.15);
    b.ball(o.skinPadHex, 0.34 * midScale, 1, kx * 1.08, -fh + 0.38, kz + 0.32, 0.92, 0.78, 0.95);

    // Curved hollow-ground talon sweeping out cleanly from the ungual sheath to street contact
    pushCurvedHorn(b, {
      pts: [
        [kx * 1.08, -fh + 0.42, kz + 0.28],
        [kx * 1.18, -fh + 0.32, kz + 0.92 * midScale],
        [kx * 1.28, -fh + 0.06, kz + 1.56 * midScale],
      ],
      r0: 0.42 * midScale,
      r1: 0.065,
      baseHex: o.clawBaseHex,
      tipHex: o.clawTipHex,
      keel: 0.28,
      tile: o.clawTile ?? 3,
      matClass: o.clawClass ?? 1,
    });
  }
}

/**
 * Sculpt a curved, keeled biological fang, tusk, horn, spine, or raptorial thorn
 * (replaces faceted 4- and 5-sided straight `ConeGeometry` spikes!).
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   pts: Array<[number, number, number]>,
 *   r0: number,
 *   r1?: number,
 *   baseHex: number,
 *   tipHex: number,
 *   keel?: number,
 *   sx?: number,
 *   sy?: number,
 *   tile?: number,
 *   matClass?: number,
 *   glow?: number
 * }} o
 */
export function pushCurvedHorn(b, o) {
  const curve = new THREE.CatmullRomCurve3(
    o.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'centripetal',
    0.5
  );
  const tSeg = 10;
  const rSeg = 10;
  const rEnd = o.r1 ?? 0.04;
  const keel = o.keel ?? 0.18;
  const sx = o.sx ?? 0.88;
  const sy = o.sy ?? 1.12;

  const rows = tSeg + 1;
  const cols = rSeg + 1;
  const vCount = rows * cols;
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const indices = [];

  _up.set(0, 1, 0);
  for (let i = 0; i < rows; i++) {
    const u = i / tSeg;
    curve.getPoint(u, _pt);
    curve.getTangent(clamp(u, 0.002, 0.998), _tan);
    _bin.crossVectors(_tan, _up);
    if (_bin.lengthSq() < 1e-5) {
      _up.set(1, 0, 0);
      _bin.crossVectors(_tan, _up);
    }
    _bin.normalize();
    _nrm.crossVectors(_bin, _tan).normalize();
    _up.copy(_nrm);

    const r = i === 0 ? o.r0 * 0.65 : lerp(o.r0, rEnd, Math.pow(u, 1.22));
    const hex = lerpHex(o.baseHex, o.tipHex, smoother(u));
    _c.setHex(hex);

    for (let j = 0; j < cols; j++) {
      const ang = (j / rSeg) * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const kBoost = sa > 0 ? 1 + keel * Math.pow(sa, 2) : 1 - keel * 0.25 * Math.pow(-sa, 2);
      const idx = i * cols + j;
      pos[idx * 3] = _pt.x + (_bin.x * ca * sx + _nrm.x * sa * sy * kBoost) * r;
      pos[idx * 3 + 1] = _pt.y + (_bin.y * ca * sx + _nrm.y * sa * sy * kBoost) * r;
      pos[idx * 3 + 2] = _pt.z + (_bin.z * ca * sx + _nrm.z * sa * sy * kBoost) * r;
      const ao = 0.86 + 0.18 * u + 0.08 * sa;
      col[idx * 3] = Math.min(1, _c.r * ao);
      col[idx * 3 + 1] = Math.min(1, _c.g * ao);
      col[idx * 3 + 2] = Math.min(1, _c.b * ao);
    }
  }

  for (let i = 0; i < tSeg; i++) {
    for (let j = 0; j < rSeg; j++) {
      const a = i * cols + j;
      const bIdx = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, bIdx, bIdx, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(indices);
  pushCustomSculpt(b, geo, col, o.tile ?? 3, o.matClass ?? 1, 0, o.glow ?? 0);
}

/**
 * Sculpt a hexagonal chiseled glacial-quartz crystal prism (replaces Yeti's giant boxy `rbox` gauntlet cubes!).
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   x: number, y: number, z: number,
 *   r: number, len: number,
 *   rx?: number, ry?: number, rz?: number,
 *   baseHex: number, tipHex: number,
 *   glow?: number
 * }} o
 */
export function pushHexCrystal(b, o) {
  _e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'XYZ');
  _q.setFromEuler(_e);

  pushLoftedOrganism(
    b,
    6,
    6,
    (u, _ang, ca, sa) => {
      const taper = u < 0.14 ? u / 0.14 : u < 0.72 ? 1.0 - (u - 0.14) * 0.14 : Math.max(0.03, (1 - u) / 0.28);
      const lx = ca * o.r * taper;
      const ly = (u - 0.35) * o.len;
      const lz = sa * o.r * 0.88 * taper;
      _v.set(lx, ly, lz).applyQuaternion(_q);
      return {
        x: o.x + _v.x,
        y: o.y + _v.y,
        z: o.z + _v.z,
        color: lerpHex(o.baseHex, o.tipHex, clamp(u * 1.15, 0, 1)),
      };
    },
    { tile: 14, matClass: 8, glow: o.glow ?? 0 }
  );
}

/**
 * Build a pair of articulated, target-tracking biological eyeballs (`eyeL`, `eyeR`) with sclera/socket rim,
 * glowing iris, and slit or round pupil so Titans visibly track rivals and dilate on Overboil!
 *
 * @param {THREE.Material} mat
 * @param {Record<string, number>} pal
 * @param {{
 *   x: number, y: number, z: number,
 *   r: number,
 *   socketHex: number,
 *   irisKey: string,
 *   pupilHex: number,
 *   slitPupil?: boolean,
 *   yawOut?: number
 * }} o
 */
export function buildTrackingEyes(mat, pal, o) {
  /** @param {1 | -1} s */
  const mkEye = (s) => {
    const piv = new THREE.Group();
    piv.position.set(s * o.x, o.y, o.z);
    piv.rotation.y = s * (o.yawOut ?? 0.22);
    piv.userData.restYaw = piv.rotation.y;

    const eb = new Builder(pal);
    eb.ball(o.socketHex, o.r * 1.04, 2, 0, 0, -o.r * 0.24, 0.98, 0.9, 0.86);
    eb.gball(o.irisKey, 1.56, o.r, 2, 0, 0, 0.04 * o.r, 0.88, 0.86, 0.88);
    if (o.slitPupil) {
      eb.ball(o.pupilHex, o.r * 0.44, 1, 0, 0, o.r * 0.72, 0.32, 1.32, 0.46);
    } else {
      eb.ball(o.pupilHex, o.r * 0.44, 1, 0, 0, o.r * 0.72, 0.68, 0.76, 0.46);
    }
    // Crisp off-center white pixel-art specular catchlight glint (brings creature eyes to life instantly!)
    eb.gball(0xffffff, 1.38, o.r * 0.2, 0, s * o.r * 0.22, o.r * 0.25, o.r * 0.86, 0.9, 0.9, 0.52);
    piv.add(eb.build(mat, { shadow: false, receiveShadow: false }));
    return piv;
  };
  return { eyeL: mkEye(1), eyeR: mkEye(-1) };
}
