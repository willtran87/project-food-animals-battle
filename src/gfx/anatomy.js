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
    // 3-headed Deltoid cap wrapping outer/front/rear shoulder (u = 0.06..0.42)
    const delt = bell(u, 0.22, 0.17) * Math.max(0, lat * 0.72 + 0.36) * 0.34;
    // Anterior Biceps Brachii belly peak (u = 0.34..0.78)
    const bicep = bell(u, 0.55, 0.21) * Math.pow(Math.max(0, ant), 1.45) * (1 - Math.abs(lat) * 0.25) * 0.36;
    // Posterior Horseshoe Triceps (lateral & long heads, u = 0.24..0.72)
    const tricepSplit = 1 - 0.38 * Math.exp(-lat * lat * 12) * bell(u, 0.58, 0.18);
    const tricep = bell(u, 0.44, 0.22) * Math.pow(Math.max(0, -ant), 1.35) * tricepSplit * 0.32;
    // Medial & lateral bicipital sulcus grooves separating bicep from tricep + deltoid insertion V-groove
    const bicipitalSulcus = bell(u, 0.54, 0.26) * Math.exp(-ant * ant * 9.5) * 0.13;
    const deltInsertion = bell(u, 0.4, 0.07) * Math.max(0, lat) * 0.09;
    bulge = delt + bicep + tricep - bicipitalSulcus - deltInsertion;
    groove = clamp((bicipitalSulcus + deltInsertion) * 2.1, 0, 0.34);
    flexW = clamp((bicep * 2.2 + delt * 1.4 + tricep * 1.5), 0, 0.9);
  } else if (kind === 'forearm') {
    // Proximal Brachioradialis & Extensor Carpi swell tapering into a sinewy flexor-tendon wrist!
    const brachio = bell(u, 0.28, 0.19) * Math.max(0, lat * 0.55 + ant * 0.65 + 0.25) * 0.33;
    const flexor = bell(u, 0.34, 0.21) * Math.max(0, -ant * 0.7 - lat * 0.3 + 0.2) * 0.26;
    const wristTendonTaper = smoother(clamp((u - 0.56) / 0.38, 0, 1)) * 0.22;
    const extensorFurrow = bell(u, 0.45, 0.28) * Math.abs(Math.sin(Math.atan2(ant, lat) * 3)) * 0.055;
    bulge = brachio + flexor - wristTendonTaper - extensorFurrow;
    groove = clamp(extensorFurrow * 2.6 + wristTendonTaper * 0.35, 0, 0.3);
    flexW = clamp((brachio + flexor) * 1.9, 0, 0.86);
  } else if (kind === 'thigh') {
    // Sweeping outer Vastus Lateralis, inner Teardrop Vastus Medialis, front Rectus Femoris & rear Hamstring cords
    const vastLat = bell(u, 0.44, 0.25) * Math.pow(Math.max(0, lat * 0.8 + ant * 0.35), 1.3) * 0.36;
    const vastMed = bell(u, 0.66, 0.18) * Math.pow(Math.max(0, -lat * 0.68 + ant * 0.62), 1.4) * 0.32;
    const rectFem = bell(u, 0.42, 0.24) * Math.pow(Math.max(0, ant), 1.7) * 0.28;
    const hamSplit = 1 - 0.35 * Math.exp(-lat * lat * 14);
    const hamstrings = bell(u, 0.46, 0.25) * Math.pow(Math.max(0, -ant), 1.4) * hamSplit * 0.31;
    const itBandGroove = bell(u, 0.5, 0.28) * Math.exp(-Math.pow(ant + 0.12, 2) * 12) * Math.max(0, lat) * 0.14;
    const sartoriusGroove = bell(u, 0.52, 0.26) * Math.exp(-Math.pow(ant - 0.15, 2) * 11) * Math.max(0, -lat) * 0.11;
    bulge = vastLat + vastMed + rectFem + hamstrings - itBandGroove - sartoriusGroove;
    groove = clamp((itBandGroove + sartoriusGroove) * 2.1, 0, 0.34);
    flexW = clamp((vastLat + vastMed + rectFem + hamstrings) * 1.5, 0, 0.9);
  } else {
    // Calf ('calf'): High dual-headed Gastrocnemius diamond + taut Achilles tendon + sharp anterior Tibialis/Shin crest
    const gastroSplit = 1 - 0.36 * Math.exp(-lat * lat * 15) * bell(u, 0.34, 0.18);
    const gastroc = bell(u, 0.31, 0.19) * Math.pow(Math.max(0, -ant), 1.35) * gastroSplit * 0.38;
    const tibialis = bell(u, 0.38, 0.24) * Math.pow(Math.max(0, ant * 0.85 + lat * 0.32), 1.8) * 0.22;
    const achillesTaper = smoother(clamp((u - 0.56) / 0.36, 0, 1)) * Math.max(0, -ant) * 0.22;
    const shinSulcus = bell(u, 0.46, 0.3) * Math.exp(-Math.pow(ant - 0.1, 2) * 10) * 0.1;
    bulge = gastroc + tibialis - achillesTaper - shinSulcus;
    groove = clamp(shinSulcus * 2.2 + (1 - gastroSplit) * 0.35, 0, 0.32);
    flexW = clamp((gastroc * 1.9 + tibialis * 1.4), 0, 0.86);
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
  const curve = new THREE.CatmullRomCurve3(
    opts.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'centripetal',
    0.5
  );
  const tSeg = opts.tubularSegs ?? 18;
  const rSeg = opts.radialSegs ?? 22;
  const side = opts.side ?? 1;
  const mAmp = opts.muscleAmp ?? 1.0;
  const sx = opts.sx ?? 1.0;
  const sy = opts.sy ?? 1.0;
  const tile = opts.tile ?? 2;
  const matClass = opts.matClass ?? 1;

  const us = [0, 0.018, 0.045];
  for (let i = 1; i < tSeg; i++) us.push(0.045 + (i / tSeg) * 0.91);
  us.push(0.955, 0.982, 1.0);

  const rows = us.length;
  const cols = rSeg + 1;
  const vCount = rows * cols;
  const pos = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const flexArr = new Float32Array(vCount);
  const indices = [];

  // Reference frame: `_bin` ~ local +X (medial/lateral), `_nrm` ~ local +Z (anterior/posterior) for vertical limbs!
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

    let cap = 1;
    if (i === 0 || i === rows - 1) cap = 0.04;
    else if (i === 1 || i === rows - 2) cap = 0.56;
    else if (i === 2 || i === rows - 3) cap = 0.88;

    const baseR = Math.max(0.02, lerp(opts.r0, opts.r1, u));
    // Subtle dermal compression skin-folds near proximal & distal joint flexion creases
    const jointFold = (bell(u, 0.09, 0.05) + bell(u, 0.91, 0.05)) * Math.cos(u * Math.PI * 28) * 0.028;

    for (let j = 0; j < cols; j++) {
      const ang = (j / rSeg) * TAU;
      const ca = Math.cos(ang); // medial/lateral
      const sa = Math.sin(ang); // anterior/posterior
      const anat = evalLimbAnatomy(opts.kind, u, ca, sa, side);
      // Longitudinal muscle-fascicle fiber striations across active muscle bellies!
      const fascicleWave = Math.cos(ang * 14 + side * u * 2.2);
      const fascicleAmp = Math.max(0, anat.bulge) * 0.135;
      const fascicle = fascicleWave * fascicleAmp;
      const fascicleGroove = Math.max(0, -fascicleWave) * fascicleAmp * 1.45;
      const totGroove = clamp(anat.groove + fascicleGroove, 0, 0.42);
      const r = Math.max(0.02, baseR * (1 + (anat.bulge + fascicle) * mAmp + jointFold)) * cap;

      const idx = i * cols + j;
      pos[idx * 3] = _pt.x + (_bin.x * ca * sx + _nrm.x * sa * sy) * r;
      pos[idx * 3 + 1] = _pt.y + (_bin.y * ca * sx + _nrm.y * sa * sy) * r;
      pos[idx * 3 + 2] = _pt.z + (_bin.z * ca * sx + _nrm.z * sa * sy) * r;

      flexArr[idx] = anat.flexW > 0.02 && cap > 0.8 ? 1.0 + Math.min(0.92, anat.flexW) : 0;

      let hex = typeof opts.color === 'function' ? opts.color(u, sa, ca) : opts.color;
      if (opts.sulcusColor !== undefined && totGroove > 0.02) {
        hex = lerpHex(hex, opts.sulcusColor, clamp(totGroove * 1.65, 0, 0.68));
      }
      _c.setHex(hex);
      const crownBoost = 1 + Math.max(0, anat.bulge + fascicle) * 0.25;
      const sulcusAo = (1 - totGroove * 0.74) * (1 - 0.12 * clamp(-sa, 0, 1));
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

  // 1. Pectoralis Major slabs + radiating fan fiber striations + deep sternal cleavage (`ca ≈ 0, sa > 0.45, u = 0.50..0.82`)
  const sternalCleft = Math.exp(-ca * ca * 26);
  const pecFan = 1 + 0.14 * Math.cos((u - 0.66) * 34 - absX * 12);
  const pecSlab =
    bell(u, 0.66, 0.14) *
    Math.pow(Math.max(0, sa - 0.25), 1.3) *
    (1 - sternalCleft * 0.85) *
    (1 - Math.pow(absX, 3.2)) *
    0.48 *
    pecFan *
    pecK;
  const underPecFold = bell(u, 0.51, 0.045) * Math.max(0, sa - 0.38) * (1 - sternalCleft * 0.5) * 0.15 * pecK;

  // 2. Rectus Abdominis 6-pack / plastron plates + central Linea Alba + lateral Oblique bands (`u = 0.12..0.50`)
  const abBand = bell(u, 0.31, 0.19) * Math.pow(Math.max(0, sa - 0.32), 1.4) * Math.max(0, 1 - absX * 1.45);
  const abRows = Math.abs(Math.sin((u - 0.1) * Math.PI * 7.5));
  const lineaAlba = Math.exp(-ca * ca * 34);
  const abs = abBand * (0.18 + 0.26 * abRows) * (1 - lineaAlba * 0.82) * abK;
  const abCrease = abBand * ((1 - abRows) * 0.13 + lineaAlba * 0.15) * abK;

  // 3. Serratus Anterior & External Oblique interdigitating rib fingers (`absX > 0.52, sa ∈ [-0.1..0.68], u = 0.22..0.70`)
  const serMask = bell(u, 0.48, 0.2) * bell(sa, 0.26, 0.36) * Math.pow(absX, 1.65);
  const serWave = 0.5 + 0.5 * Math.cos((u * 13 - sa * 3.8) * Math.PI);
  const serRib = serMask * serWave * 0.28 * serK;
  const serCrease = serMask * (1 - serWave) * 0.09 * serK;

  // 4. Latissimus Dorsi V-flare + Trapezius hood + Erector Spinae columns + central spinal furrow (`sa < -0.25`)
  const latStriation = 1 + 0.11 * Math.cos((u * 18 + absX * 8) * Math.PI * 0.5);
  const latFlare = bell(u, 0.62, 0.22) * Math.pow(absX, 1.5) * Math.max(0, -sa + 0.2) * 0.4 * latStriation * latK;
  const trapHood = bell(u, 0.86, 0.12) * Math.max(0, -sa + 0.1) * (1 - absX * 0.45) * 0.32 * latK;
  const spineFurrow = Math.exp(-ca * ca * 24) * Math.max(0, -sa - 0.42) * bell(u, 0.5, 0.34) * 0.24 * latK;
  const erector = bell(absX, 0.28, 0.14) * Math.max(0, -sa - 0.38) * bell(u, 0.45, 0.3) * 0.26 * latK;

  const dr = pecSlab + abs + serRib + latFlare + trapHood + erector - underPecFold - abCrease - serCrease - spineFurrow;
  const groove = clamp((underPecFold + abCrease + serCrease + spineFurrow + sternalCleft * pecSlab * 0.6) * 1.85, 0, 0.38);
  const flex = clamp((pecSlab * 1.5 + abs * 1.4 + latFlare * 1.2 + serRib * 1.35 + trapHood), 0, 0.9);

  return { dr, groove, flex: flex > 0.03 ? 1.0 + flex : 0 };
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
