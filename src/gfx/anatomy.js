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
import { lerpHex, pushCustomSculpt, pushLoftedOrganism, smoother } from './sculpt.js';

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
    // 3-lobe Deltoid hood (anterior, lateral acromial, posterior heads) overhanging humeral head (u = 0.04..0.46)
    const deltLobes = 1 + 0.16 * Math.cos(Math.atan2(ant, Math.max(0.05, lat + 0.3)) * 3);
    const delt = bell(u, 0.2, 0.18) * Math.max(0, lat * 0.76 + 0.42) * 0.46 * deltLobes;
    // Anterior Dual-Headed Biceps Brachii peak (u = 0.36..0.80)
    const bicepSplit = 1 - 0.18 * Math.exp(-lat * lat * 28) * bell(u, 0.56, 0.16);
    const bicep = bell(u, 0.56, 0.21) * Math.pow(Math.max(0, ant), 1.35) * (1 - Math.abs(lat) * 0.22) * bicepSplit * 0.48;
    // Posterior Horseshoe Triceps (lateral & long heads + recessed tendon diamond, u = 0.22..0.76)
    const tricepTendonFlat = bell(u, 0.68, 0.14) * Math.exp(-lat * lat * 10) * 0.46;
    const tricep = bell(u, 0.44, 0.23) * Math.pow(Math.max(0, -ant), 1.3) * (1 - tricepTendonFlat) * 0.44;
    // Deep bicipital sulcus grooves + deltoid V-insertion furrow
    const bicipitalSulcus = bell(u, 0.54, 0.26) * Math.exp(-ant * ant * 8.5) * 0.18;
    const deltInsertion = bell(u, 0.41, 0.065) * Math.max(0, lat * 0.8 + 0.2) * 0.15;
    bulge = delt + bicep + tricep - bicipitalSulcus - deltInsertion;
    groove = clamp((bicipitalSulcus + deltInsertion + tricepTendonFlat * 0.18) * 2.2, 0, 0.42);
    flexW = clamp(bicep * 2.1 + delt * 1.35 + tricep * 1.45, 0, 0.92);
  } else if (kind === 'forearm') {
    // Sweeping outer Brachioradialis crest wrapping elbow + Pronator/Flexor belly + 3 raised wrist tendon cords!
    const brachio = bell(u, 0.26, 0.2) * Math.max(0, lat * 0.62 + ant * 0.62 + 0.28) * 0.44;
    const flexor = bell(u, 0.34, 0.21) * Math.max(0, -ant * 0.72 - lat * 0.28 + 0.24) * 0.36;
    const wristTaper = smoother(clamp((u - 0.54) / 0.38, 0, 1)) * 0.24;
    const tendonCords = smoother(clamp((u - 0.48) / 0.4, 0, 1)) * Math.pow(Math.max(0, Math.cos(Math.atan2(ant, lat) * 4)), 2) * 0.09;
    const extensorFurrow = bell(u, 0.44, 0.28) * Math.exp(-Math.pow(lat - 0.35, 2) * 10) * 0.12;
    bulge = brachio + flexor + tendonCords - wristTaper - extensorFurrow;
    groove = clamp(extensorFurrow * 2.4 + wristTaper * 0.45, 0, 0.38);
    flexW = clamp((brachio + flexor) * 1.85, 0, 0.9);
  } else if (kind === 'thigh') {
    // Bold Vastus Lateralis sweep, low medial Teardrop Vastus Medialis, Rectus Femoris & split Hamstring cords
    const vastLat = bell(u, 0.42, 0.26) * Math.pow(Math.max(0, lat * 0.82 + ant * 0.34), 1.25) * 0.46;
    const vastMed = bell(u, 0.68, 0.17) * Math.pow(Math.max(0, -lat * 0.7 + ant * 0.64), 1.35) * 0.42;
    const rectFem = bell(u, 0.4, 0.24) * Math.pow(Math.max(0, ant), 1.55) * 0.36;
    const hamSplit = 1 - 0.44 * Math.exp(-lat * lat * 13);
    const hamstrings = bell(u, 0.46, 0.26) * Math.pow(Math.max(0, -ant), 1.35) * hamSplit * 0.4;
    const itBandGroove = bell(u, 0.5, 0.28) * Math.exp(-Math.pow(ant + 0.1, 2) * 10) * Math.max(0, lat) * 0.19;
    const sartoriusGroove = bell(u, 0.5, 0.26) * Math.exp(-Math.pow(ant - 0.16, 2) * 10) * Math.max(0, -lat) * 0.15;
    bulge = vastLat + vastMed + rectFem + hamstrings - itBandGroove - sartoriusGroove;
    groove = clamp((itBandGroove + sartoriusGroove + (1 - hamSplit) * Math.max(0, -ant) * 0.22) * 2.1, 0, 0.42);
    flexW = clamp((vastLat + vastMed + rectFem + hamstrings) * 1.45, 0, 0.92);
  } else {
    // Calf ('calf'): High dual-headed Gastrocnemius diamond + recessed cord-like Achilles tendon + Tibialis shin crest
    const gastroSplit = 1 - 0.44 * Math.exp(-lat * lat * 15) * bell(u, 0.34, 0.19);
    const gastroc = bell(u, 0.3, 0.19) * Math.pow(Math.max(0, -ant), 1.3) * gastroSplit * 0.48;
    const tibialis = bell(u, 0.38, 0.24) * Math.pow(Math.max(0, ant * 0.86 + lat * 0.3), 1.65) * 0.28;
    const achillesRecess = smoother(clamp((u - 0.52) / 0.36, 0, 1)) * Math.max(0, -ant) * (0.28 - 0.11 * Math.exp(-lat * lat * 26));
    const shinSulcus = bell(u, 0.46, 0.3) * Math.exp(-Math.pow(ant - 0.12, 2) * 9.5) * 0.14;
    bulge = gastroc + tibialis - achillesRecess - shinSulcus;
    groove = clamp(shinSulcus * 2.3 + (1 - gastroSplit) * Math.max(0, -ant) * 0.38 + achillesRecess * 0.55, 0, 0.4);
    flexW = clamp(gastroc * 1.85 + tibialis * 1.4, 0, 0.9);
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
    rawPts[0] = rawPts[0].clone().addScaledVector(dir0, -opts.r0 * 0.34);
  }
  const curve = new THREE.CatmullRomCurve3(rawPts, false, 'centripetal', 0.5);
  const tSeg = opts.tubularSegs ?? 18;
  const rSeg = opts.radialSegs ?? 22;
  const side = opts.side ?? 1;
  const mAmp = opts.muscleAmp ?? 1.0;
  const sx = opts.sx ?? 1.0;
  const sy = opts.sy ?? 1.0;
  const tile = opts.tile ?? 2;
  const matClass = opts.matClass ?? 1;

  const us = [0, 0.022, 0.055];
  for (let i = 1; i < tSeg; i++) us.push(0.055 + (i / tSeg) * 0.895);
  us.push(0.95, 0.98, 1.0);

  const rows = us.length;
  const cols = rSeg + 1;
  const vCount = rows * cols;
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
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

    // Broad anatomical dome hood at proximal origin (i=1: 0.76, i=2: 0.98 -> zero pinched sausage-waist!)
    let cap = 1;
    if (i === 0) cap = 0.08;
    else if (i === 1) cap = 0.76;
    else if (i === 2) cap = 0.98;
    else if (i === rows - 3) cap = 0.94;
    else if (i === rows - 2) cap = 0.68;
    else if (i === rows - 1) cap = 0.06;

    const baseR = Math.max(0.02, lerp(opts.r0, opts.r1, u));

    for (let j = 0; j < cols; j++) {
      const ang = (j / rSeg) * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const anat = evalLimbAnatomy(opts.kind, u, ca, sa, side);
      // Macro-readable 6-bundle anatomical muscle fascicle fluting (sized ~0.8u wide so it reads crisply at 6-8 px/u!)
      const fascicleWave = Math.cos(ang * 6 + side * u * 1.8);
      const fascicleAmp = Math.max(0, anat.bulge) * 0.16;
      const fascicle = fascicleWave * fascicleAmp;
      const fascicleGroove = Math.max(0, -fascicleWave) * fascicleAmp * 1.4;
      const totGroove = clamp(anat.groove + fascicleGroove, 0, 0.46);
      const r = Math.max(0.02, baseR * (1 + (anat.bulge + fascicle) * mAmp)) * cap;

      const idx = i * cols + j;
      pos[idx * 3] = _pt.x + (_bin.x * ca * sx + _nrm.x * sa * sy) * r;
      pos[idx * 3 + 1] = _pt.y + (_bin.y * ca * sx + _nrm.y * sa * sy) * r;
      pos[idx * 3 + 2] = _pt.z + (_bin.z * ca * sx + _nrm.z * sa * sy) * r;

      flexArr[idx] = anat.flexW > 0.02 && cap > 0.7 ? 1.0 + Math.min(0.92, anat.flexW) : 0;

      let hex = typeof opts.color === 'function' ? opts.color(u, sa, ca) : opts.color;
      if (opts.sulcusColor !== undefined && totGroove > 0.02) {
        hex = lerpHex(hex, opts.sulcusColor, clamp(totGroove * 1.75, 0, 0.74));
      }
      _c.setHex(hex);
      const crownBoost = 1 + Math.max(0, anat.bulge + fascicle) * 0.3;
      const sulcusAo = (1 - totGroove * 0.78) * (1 - 0.12 * clamp(-sa, 0, 1));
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
      indices.push(a, c, bIdx, bIdx, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(indices);
  pushCustomSculpt(b, geo, col, tile, matClass, flexArr, 0);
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

  // 1. Pectoralis Major clavicular & sternal slabs + bold 4-bundle radiating fibers + deep sternal cleavage!
  const sternalCleft = Math.exp(-ca * ca * 24);
  const pecFan = 1 + 0.22 * Math.cos((u - 0.66) * 20 - absX * 7);
  const pecSlab =
    bell(u, 0.66, 0.145) *
    Math.pow(Math.max(0, sa - 0.22), 1.25) *
    (1 - sternalCleft * 0.88) *
    (1 - Math.pow(absX, 3.0)) *
    0.64 *
    pecFan *
    pecK;
  const underPecFold = bell(u, 0.5, 0.048) * Math.max(0, sa - 0.34) * (1 - sternalCleft * 0.45) * 0.24 * pecK;

  // 2. Rectus Abdominis / Plastron blocks + deep central Linea Alba + horizontal tendinous intersections
  const abBand = bell(u, 0.31, 0.19) * Math.pow(Math.max(0, sa - 0.3), 1.35) * Math.max(0, 1 - absX * 1.4);
  const abRows = Math.abs(Math.sin((u - 0.09) * Math.PI * 6.5));
  const lineaAlba = Math.exp(-ca * ca * 30);
  const abs = abBand * (0.22 + 0.36 * abRows) * (1 - lineaAlba * 0.86) * abK;
  const abCrease = abBand * ((1 - abRows) * 0.19 + lineaAlba * 0.22) * abK;

  // 3. Macro-readable 4-tier Serratus Anterior & External Oblique interdigitating rib fingers!
  const serMask = bell(u, 0.48, 0.21) * bell(sa, 0.24, 0.38) * Math.pow(absX, 1.55);
  const serWave = 0.5 + 0.5 * Math.cos((u * 8.5 - sa * 2.8) * Math.PI);
  const serRib = serMask * serWave * 0.42 * serK;
  const serCrease = serMask * (1 - serWave) * 0.18 * serK;

  // 4. Latissimus Dorsi V-wings + Trapezius yoke + Erector Spinae columns + deep central spinal furrow
  const latStriation = 1 + 0.16 * Math.cos((u * 10 + absX * 5) * Math.PI * 0.5);
  const latFlare = bell(u, 0.62, 0.23) * Math.pow(absX, 1.45) * Math.max(0, -sa + 0.22) * 0.52 * latStriation * latK;
  const trapHood = bell(u, 0.86, 0.13) * Math.max(0, -sa + 0.12) * (1 - absX * 0.42) * 0.42 * latK;
  const spineFurrow = Math.exp(-ca * ca * 22) * Math.max(0, -sa - 0.38) * bell(u, 0.5, 0.35) * 0.34 * latK;
  const erector = bell(absX, 0.28, 0.14) * Math.max(0, -sa - 0.34) * bell(u, 0.45, 0.32) * 0.36 * latK;

  const dr = pecSlab + abs + serRib + latFlare + trapHood + erector - underPecFold - abCrease - serCrease - spineFurrow;
  const groove = clamp((underPecFold + abCrease + serCrease + spineFurrow + sternalCleft * pecSlab * 0.7) * 1.9, 0, 0.44);
  const flex = clamp(pecSlab * 1.45 + abs * 1.35 + latFlare * 1.25 + serRib * 1.3 + trapHood, 0, 0.92);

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
  b.sym((s) => {
    pushLoftedOrganism(
      b,
      9,
      14,
      (u, _ang, ca, sa) => {
        const env = Math.sin(clamp(u, 0.03, 0.97) * Math.PI);
        const cleft = Math.exp(-Math.pow(sa - 0.1, 2) * 14) * Math.max(0, ca * s) * 0.16 * env;
        const lx = o.rx * (ca * env - s * cleft);
        const ly = (u - 0.5) * o.ry * 2;
        const lz = sa * o.rz * env;
        const col = cleft > 0.04 ? o.sulcusHex : lerpHex(o.sulcusHex, o.topHex, clamp(0.45 + u * 0.45 + ca * s * 0.25, 0, 1));
        return { x: s * o.x + lx, y: o.y + ly, z: o.z + lz, color: col, flex: 1.86 };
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

  // 1. Arched Metatarsal Dorsum & Fleshy Calcaneal Heel Cushion (flat planted sole at y = -fh!)
  pushLoftedOrganism(
    b,
    10,
    16,
    (u, _ang, ca, sa) => {
      // u = 0 (heel) -> u = 1 (forefoot knuckles)
      const z = -hl * 0.78 + u * o.length * 0.88;
      const spread = 0.72 + 0.36 * smoother(u); // fans wider across forefoot knuckles!
      const archEnv = Math.sin(clamp(u, 0.03, 0.97) * Math.PI);
      const tendonRidge = sa > 0.2 ? 0.07 * Math.cos(ca * Math.PI * nToes) * u : 0;
      const x = ca * hw * spread * Math.pow(archEnv, 0.35);
      // Flatten underside cleanly onto street level (-fh + 0.04) while arching dorsal instep smoothly!
      const topH = fh * (0.98 - u * 0.22) * Math.pow(archEnv, 0.32) + tendonRidge;
      const y = sa < 0 ? -fh + 0.44 + sa * 0.4 : -fh + 0.44 + sa * topH;
      const col = sa < -0.15 ? o.skinPadHex : lerpHex(o.skinPadHex, o.skinTopHex, clamp(sa * 0.7 + 0.4, 0, 1));
      return { x, y, z, color: col, flex: u > 0.55 ? 1.35 : 0 };
    },
    { tile: o.tile ?? 2, matClass: o.matClass ?? 1 }
  );

  // 2. Splayed Multi-Joint Digital Phalanges + Curved Keeled Keratin/Ice/Chitin Talons
  for (let t = 0; t < nToes; t++) {
    const frac = nToes === 1 ? 0 : (t / (nToes - 1)) * 2 - 1;
    const ta = frac * 0.46;
    const kx = Math.sin(ta) * (hw * 0.92);
    const kz = hl * 0.58 + Math.cos(ta) * (hl * 0.24);
    const midScale = 1.08 - Math.abs(frac) * 0.16;

    // Fleshy digital knuckle boss
    b.ball(o.skinTopHex, 0.44 * midScale, 1, kx, -fh + 0.42, kz, 1.05, 0.82, 1.18);

    // Curved hollow-ground talon sweeping down to street contact
    pushCurvedHorn(b, {
      pts: [
        [kx, -fh + 0.44, kz + 0.18],
        [kx * 1.12, -fh + 0.34, kz + 0.78 * midScale],
        [kx * 1.22, -fh + 0.07, kz + 1.38 * midScale],
      ],
      r0: 0.42 * midScale,
      r1: 0.07,
      baseHex: o.clawBaseHex,
      tipHex: o.clawTipHex,
      keel: 0.24,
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
    eb.ball(o.socketHex, o.r * 1.12, 2, 0, 0, -o.r * 0.14, 0.94, 0.86, 0.9);
    eb.gball(o.irisKey, 1.95, o.r, 2, 0, 0, 0, 0.88, 0.84, 0.88);
    if (o.slitPupil) {
      eb.ball(o.pupilHex, o.r * 0.44, 1, 0, 0, o.r * 0.68, 0.34, 1.32, 0.48);
    } else {
      eb.ball(o.pupilHex, o.r * 0.44, 1, 0, 0, o.r * 0.68, 0.72, 0.78, 0.48);
    }
    piv.add(eb.build(mat, { shadow: false, receiveShadow: false }));
    return piv;
  };
  return { eyeL: mkEye(1), eyeR: mkEye(-1) };
}
