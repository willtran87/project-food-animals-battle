// @ts-check
/**
 * 4-Tier Lived-In Biome Props, Live Moving Traffic/Boats/Rovers & Bespoke Crush Bursts (`src/world/arena-props.js`).
 */
import * as THREE from 'three';
import { Builder, WORLD_TOON, withBuilderLod } from '../gfx/build.js';
import { mulberry32 } from '../core/util.js';
import { ARENA_PAL } from './arena-arch.js';
import { populateProvingGroundProps } from './proving-ground.js';
import { isArenaWaterZone } from './arenas.js';
import { getPropDestructColors, launchCrushedPropPhysics, stepFlyingProps } from './destruction-fx.js';

const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();

/**
 * @typedef {{
 *   x: number, z: number, baseX: number, baseZ: number,
 *   r: number, yaw: number, scale: number,
 *   tier: 0 | 1 | 2 | 3, idx: number,
 *   kind: 'car' | 'tree',
 *   crushed: boolean,
 *   motion?: 'lineX' | 'lineZ' | 'orbit',
 *   spd?: number, span?: number, phase?: number, orbitR?: number
 * }} LivedInProp
 */

/**
 * Build 4 distinct biome-sculpted `InstancedMesh` tiers + 2 orbiting perimeter helicopters/drones.
 * @param {{ id?: KB.ArenaId, propCarHexes: number[], propTreeHex: number, heliBodyKey: string, buildings?: Array<{x:number,z:number,w:number,d:number}> }} arenaSpec
 * @param {THREE.Group} arenaGroup
 * @param {LivedInProp[]} streetProps
 * @param {Array<{group:THREE.Group, rotor:THREE.Object3D, angle:number, radius:number, height:number, speed:number}>} helicopters
 */
export function buildLivedInPropsAndHelis(arenaSpec, arenaGroup, streetProps, helicopters) {
  const story = /** @type {any} */ (arenaSpec);
  const aid = story.theme || arenaSpec.id || 'downtown_bayfront';
  const rnd = mulberry32(20261210);
  const carHexes = arenaSpec.propCarHexes;

  /** @type {Array<Array<{x:number, z:number, yaw:number, hex:number, scale?:number, motion?:'lineX'|'lineZ'|'orbit', spd?:number, span?:number, phase?:number, orbitR?:number}>>} */
  const buckets = [[], [], [], []];

  const isCampMilitary = aid === 'atoll_proving_ground' || aid === 'capital_processing_citadel';
  if (story.props) for (const p of story.props) buckets[p.t].push(p);
  else if (aid === 'wasteland_ark_railyard') {
    // Course 6 Linear Flanking Rail-Corridor Convoy & Barricades (keeps central `|X| < 9` kill-track crystal clear!)
    for (const sx of [-1, 1]) {
      for (const tz of [-20, 20]) {
        buckets[0].push({ x: sx * 9.8, z: tz, yaw: 0, hex: carHexes[Math.abs(tz) % 4], motion: 'lineZ', spd: 5.4, span: 18, phase: tz * 0.1 });
        buckets[0].push({ x: sx * 31.2, z: tz * 0.95, yaw: 0, hex: carHexes[(Math.abs(tz) + 1) % 4], motion: 'lineZ', spd: 4.8, span: 12, phase: tz * 0.14 });
      }
      for (const mx of [12, 32]) buckets[0].push({ x: sx * mx, z: 48, yaw: Math.PI, hex: carHexes[mx % 4] });
      for (const sz of [-32, -4, 4, 32]) buckets[1].push({ x: sx * 14.8, z: sz, yaw: 0, hex: carHexes[Math.abs(sz) % 4], scale: 0.92 });
      for (const sz of [-42, -16, 16, 42]) buckets[1].push({ x: sx * 31.5, z: sz, yaw: 0, hex: carHexes[(Math.abs(sz) + 2) % 4], scale: 0.9 });
      for (const bz of [-46, -34, -14, -6.5, 6.5, 14, 34, 46]) buckets[2].push({ x: sx * 12.8, z: bz, yaw: sx > 0 ? Math.PI : 0, hex: 0xffffff });
      for (const jz of [-38, -8, 8, 38]) buckets[3].push({ x: sx * 13.6, z: jz, yaw: Math.PI * 0.5, hex: 0xffffff });
      buckets[3].push({ x: sx * 31.0, z: -26, yaw: 0, hex: 0xffffff }, { x: sx * 31.0, z: 26, yaw: 0, hex: 0xffffff });
      buckets[3].push({ x: sx * 14, z: 46, yaw: 0, hex: 0xffffff }, { x: sx * 28, z: 46, yaw: 0, hex: 0xffffff });
    }
  } else if (aid === 'green_ark_blastgates') {
    // Course 7 Linear Alpine Causeway Convoy & Layered Blast-Barricades (clear of bunkers, umbilicals & Nursery Hatch!)
    for (const sx of [-1, 1]) {
      for (const cz of [-12, 12, 34]) {
        buckets[0].push({ x: sx * 9.2, z: cz, yaw: 0, hex: carHexes[Math.abs(cz) % 4], motion: 'lineZ', spd: 5.0, span: 7.5, phase: cz * 0.12 });
      }
      buckets[0].push({ x: sx * 12, z: -52.5, yaw: 1.57, hex: carHexes[0], motion: 'lineX', spd: 4.5, span: 10, phase: sx });
      buckets[0].push({ x: sx * 12, z: 34.0, yaw: 1.57, hex: carHexes[1], motion: 'lineX', spd: 4.5, span: 5.5, phase: -sx });
      for (const sz of [12, -16]) buckets[1].push({ x: sx * 32.5, z: sz, yaw: 0, hex: carHexes[Math.abs(sz) % 4], scale: 0.94 });
      for (const sz of [-4, 20, -40]) buckets[1].push({ x: sx * 44.5, z: sz, yaw: 0, hex: carHexes[(Math.abs(sz) + 1) % 4], scale: 0.9 });
      for (const bz of [-48, -36, -14, 6, 28, 46]) buckets[2].push({ x: sx * 21.2, z: bz, yaw: sx > 0 ? Math.PI : 0, hex: 0xffffff });
      buckets[3].push({ x: sx * 6.5, z: 24, yaw: 0.15 * sx, hex: 0xffffff }, { x: sx * 13.5, z: 24, yaw: -0.15 * sx, hex: 0xffffff });
      buckets[3].push({ x: sx * 11.5, z: 4, yaw: 0, hex: 0xffffff }, { x: sx * 19.5, z: 4, yaw: 0, hex: 0xffffff });
      buckets[3].push({ x: sx * 9.5, z: -15, yaw: 0, hex: 0xffffff }, { x: sx * 8.5, z: -35, yaw: 0, hex: 0xffffff });
      for (const pz of [-28, 16, 38]) buckets[3].push({ x: sx * 28.8, z: pz, yaw: Math.PI * 0.5, hex: 0xffffff });
    }
    buckets[2].push({ x: 28, z: -50, yaw: 0, hex: 0xffffff }, { x: 46, z: -50, yaw: 0, hex: 0xffffff });
  } else if (aid === 'dmz_strait_bridge') {
    // Strictly deck-clamped bridge military convoy (`|X| <= 19.5` — zero floating props over strait water!)
    for (let z = -52; z <= 52; z += 13) {
      buckets[0].push({ x: z % 26 === 0 ? -5.5 : 5.5, z, yaw: 0, hex: carHexes[Math.abs(z) % 4], motion: 'lineZ', spd: 5.8, span: 18, phase: z * 0.1 });
      buckets[1].push({ x: -11.5, z: z + 4, yaw: 0, hex: carHexes[(Math.abs(z) + 1) % 4], scale: 0.9 });
      buckets[1].push({ x: 11.5, z: z - 4, yaw: Math.PI, hex: carHexes[(Math.abs(z) + 2) % 4], scale: 0.9 });
      buckets[2].push({ x: -19.2, z, yaw: 0, hex: 0xffffff });
      buckets[2].push({ x: 19.2, z, yaw: Math.PI, hex: 0xffffff });
      buckets[3].push({ x: -8.5, z: z + 6.5, yaw: 0.2, hex: 0xffffff });
      buckets[3].push({ x: 8.5, z: z - 6.5, yaw: -0.2, hex: 0xffffff });
    }
  } else if (aid === 'coastal_agro_port') {
    // Concrete-quay Zone A/B/C convoy & perimeter crates (`Z <= 32`)
    for (let x = -48; x <= 48; x += 12.0) {
      if (Math.abs(x) <= 24) buckets[0].push({ x, z: 32.0, yaw: 1.57, hex: carHexes[Math.abs(x | 0) % 4], motion: 'lineX', spd: 4.8, span: 8, phase: x * 0.2 });
      buckets[0].push({ x: x * 0.9, z: -26.0, yaw: 0, hex: carHexes[(Math.abs(x | 0) + 2) % 4] });
      buckets[1].push({ x, z: -8.5, yaw: 0, hex: carHexes[(Math.abs(x | 0) + 1) % 4], scale: 0.92 });
      buckets[1].push({ x: x * 0.92, z: 28.0, yaw: 1.57, hex: carHexes[(Math.abs(x | 0) + 3) % 4], scale: 0.9 });
      buckets[2].push({ x: x + 3.2, z: 31.5, yaw: 0, hex: 0xffffff });
      buckets[2].push({ x: x - 3.2, z: -24.5, yaw: 0, hex: 0xffffff });
      buckets[3].push({ x, z: 27.5, yaw: 1.57, hex: 0xffffff });
      buckets[3].push({ x: x * 0.85, z: -18.0, yaw: 0, hex: 0xffffff });
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-22, -4, 6]) {
        buckets[2].push({ x: sx * 52.0, z: sz, yaw: 0, hex: 0xffffff });
        buckets[3].push({ x: sx * 48.0, z: sz + 5, yaw: 1.57, hex: 0xffffff });
      }
    }
  } else if (aid === 'subterranean_hatchery') {
    // Subterranean basalt cavern props: industrial carts, bio-drums, warning beacons & steel crates (zero Eden solar benches!)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.19;
      buckets[0].push({ x: Math.cos(a) * 13.5, z: Math.sin(a) * 13.5, yaw: -a, hex: carHexes[i % 4], motion: 'orbit', orbitR: 13.5, spd: (i % 2 ? 1 : -1) * 0.14, phase: a });
      buckets[1].push({ x: Math.cos(a) * 31.0, z: Math.sin(a) * 31.0, yaw: -a + 1.57, hex: carHexes[(i + 1) % 4], scale: 0.9 });
      buckets[2].push({ x: Math.cos(a) * 44.5, z: Math.sin(a) * 44.5, yaw: a, hex: 0xffffff });
      buckets[3].push({ x: Math.cos(a) * 53.0, z: Math.sin(a) * 53.0, yaw: a + 0.4, hex: 0xffffff });
    }
  } else if (aid === 'capital_processing_citadel') {
    // Bespoke Slaughterhouse ring around the central flensing pit (r = 16.5, 29.5, 45.5 — clear of pylons & pens!)
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.22;
      buckets[0].push({ x: Math.cos(a) * 16.2, z: Math.sin(a) * 16.2, yaw: -a, hex: carHexes[i % 4], motion: 'orbit', orbitR: 16.2, spd: (i % 2 ? 1 : -1) * 0.15, phase: a });
      buckets[1].push({ x: Math.cos(a) * 28.5, z: Math.sin(a) * 28.5, yaw: -a + 1.57, hex: carHexes[(i + 1) % 4], scale: 0.9 });
      buckets[2].push({ x: Math.cos(a) * 46.5, z: Math.sin(a) * 46.5, yaw: a, hex: 0xffffff });
      buckets[3].push({ x: Math.cos(a) * 54.0, z: Math.sin(a) * 54.0, yaw: a + 0.3, hex: 0xffffff });
    }
  } else if (isCampMilitary) {
    populateProvingGroundProps(buckets, carHexes);
  } else if (aid === 'harbor_pier') {
    // Tier 0: Working Mast Forklifts on open quay lanes
    const hZ = [[-12.5, 4, 12], [14.5, 0, 12], [-27.5, 6.5, 6.0]];
    for (let i = 0; i < hZ.length; i++) {
      const [lx, lz, spn] = hZ[i];
      buckets[0].push({ x: lx, z: lz, yaw: 0, hex: carHexes[i % 4], motion: 'lineZ', spd: 5.2 + i, span: spn, phase: i * 1.3 });
    }
    const hX = [[-2.0, 14.0, 10], [-2.0, 46.0, 8], [-4.0, -28.0, 10]];
    for (let i = 0; i < hX.length; i++) {
      const [lx, lz, spn] = hX[i];
      buckets[0].push({ x: lx, z: lz, yaw: 1.57, hex: carHexes[(i + 1) % 4], motion: 'lineX', spd: 5.0 + i, span: spn, phase: i * 0.9 });
    }
    for (let z = -22; z <= 58; z += 9.5) {
      if (Math.abs(z) < 10.5) continue;
      buckets[0].push({ x: -6.8, z, yaw: rnd() * 0.5, hex: carHexes[(rnd() * 4) | 0] });
      if (z > 15) buckets[0].push({ x: 15.6, z, yaw: 1.57, hex: carHexes[(rnd() * 4) | 0] });
      // Tier 1: 18-Wheeler Flatbed Cargo Trailers & Customs Booths
      buckets[1].push({ x: -28.5, z: z * 0.9, yaw: 0, hex: carHexes[(rnd() * 4) | 0], scale: 0.92 });
      if (z > 16) buckets[1].push({ x: 6.5, z: z + 3.0, yaw: 1.57, hex: carHexes[(rnd() * 4) | 0], scale: 0.9 });
      // Tier 2: Hazmat/Cryo Drum Pallets & Floodlight Masts
      buckets[2].push({ x: 19.8, z: Math.max(16.5, z), yaw: rnd() * 6.28, hex: 0xffffff });
      buckets[2].push({ x: -16.5, z, yaw: rnd() * 6.28, hex: 0xffffff });
      buckets[2].push({ x: -44.0, z, yaw: rnd() * 6.28, hex: 0xffffff });
      // Tier 3: Quayside Safety Barriers, Mooring Rigging & Netted Export Crates
      buckets[3].push({ x: 20.6, z: z > 0 ? Math.max(16, z - 3) : Math.min(-16, z), yaw: 0, hex: 0xffffff });
      buckets[3].push({ x: -11.5, z: z + 2.5, yaw: rnd() * 3.14, hex: 0xffffff });
    }
    for (let x = -48; x <= 48; x += 9.5) {
      if (Math.abs(x) < 11) continue;
      buckets[3].push({ x, z: x > 22 ? -12.8 : -23.4, yaw: 1.57, hex: 0xffffff });
      if (x <= 21) buckets[1].push({ x: x * 0.9, z: 46.5, yaw: 1.57, hex: carHexes[Math.abs(x | 0) % 4], scale: 0.9 });
      if (x > 22) {
        buckets[2].push({ x, z: 12.2, yaw: 0.4, hex: 0xffffff });
        buckets[0].push({ x, z: -9.5, yaw: 1.57, hex: carHexes[(x | 0) % 4] });
      }
    }
    for (const nz of [-30, -34, -38, -46, -56]) {
      buckets[0].push({ x: -5.5, z: nz, yaw: 0, hex: carHexes[Math.abs(nz) % 4] });
      buckets[1].push({ x: 6.5, z: nz, yaw: 0, hex: carHexes[(Math.abs(nz) + 1) % 4], scale: 0.9 });
      buckets[2].push({ x: -12.8, z: nz, yaw: 0.8, hex: 0xffffff });
      buckets[3].push({ x: 13.0, z: nz, yaw: 0, hex: 0xffffff });
    }
  } else if (aid === 'eden_domes') {
    for (let i = 0; i < 14; i++) {
      const orbitR = 10.6;
      const a = (i / 14) * Math.PI * 2;
      buckets[0].push({ x: Math.cos(a) * orbitR, z: Math.sin(a) * orbitR, yaw: -a, hex: carHexes[i % 4], motion: 'orbit', orbitR, spd: (i % 2 === 0 ? 1 : -1) * (0.16 + (i % 3) * 0.04), phase: a });
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + 0.13;
      const onBridgeAxis = Math.abs(Math.sin(a * 2)) < 0.22;
      if (!onBridgeAxis) {
        buckets[1].push({ x: Math.cos(a) * 32.5, z: Math.sin(a) * 32.5, yaw: -a + 1.57, hex: carHexes[i % 4], scale: 0.94 });
        if (i % 2 === 0) buckets[1].push({ x: Math.cos(a) * 44.5, z: Math.sin(a) * 44.5, yaw: -a, hex: carHexes[(i + 1) % 4], scale: 0.92 });
      }
      buckets[2].push({ x: Math.cos(a) * 12.6, z: Math.sin(a) * 12.6, yaw: -a, hex: 0xffffff });
      buckets[2].push({ x: Math.cos(a) * 38.2, z: Math.sin(a) * 38.2, yaw: -a, hex: 0xffffff });
      if (Math.abs(Math.cos(a * 2)) >= 0.25) buckets[3].push({ x: Math.cos(a) * 25.6, z: Math.sin(a) * 25.6, yaw: a, hex: 0xffffff });
      buckets[3].push({ x: Math.cos(a) * 55.5, z: Math.sin(a) * 55.5, yaw: a, hex: 0xffffff });
    }
  } else if (aid === 'lantern_market') {
    const lagoonLanes = [
      [8.4, -31.8, 'lineZ', 2.4, 3.6],
      [-8.4, 31.8, 'lineZ', -2.4, 3.6],
      [26.5, 7.6, 'lineX', 2.4, 3.4],
      [-26.5, -7.6, 'lineX', -2.4, 3.4],
    ];
    for (let i = 0; i < lagoonLanes.length; i++) {
      const [lx, lz, mKind, spd, span] = /** @type {[number, number, 'lineX'|'lineZ', number, number]} */ (lagoonLanes[i]);
      buckets[0].push({ x: lx, z: lz, yaw: mKind === 'lineX' ? 1.57 : 0, hex: carHexes[i % 4], motion: mKind, spd, span, phase: i * 1.1 });
    }
    for (const ave of [-1, 1]) {
      for (const d of [16, 22, 29, 36, 44, 54]) {
        buckets[0].push({ x: ave * 4.3, z: ave * d, yaw: 0, hex: carHexes[d % 4] });
        buckets[0].push({ x: ave * d, z: -ave * 4.3, yaw: 1.57, hex: carHexes[(d + 1) % 4] });
        buckets[1].push({ x: ave * (20 + (d % 3) * 4.5), z: ave * 44.5, yaw: 0, hex: carHexes[(d + 2) % 4], scale: 0.95 });
        buckets[1].push({ x: -ave * 44.5, z: ave * (20 + (d % 3) * 4.5), yaw: 1.57, hex: carHexes[(d + 3) % 4], scale: 0.95 });
        buckets[2].push({ x: ave * (24.0 + ((d % 2) * 6 - 3)), z: ave * (24.0 + (((d + 1) % 2) * 6 - 3)), yaw: d, hex: 0xffffff });
        buckets[2].push({ x: ave * 45.5, z: -ave * (d * 0.75), yaw: d, hex: 0xffffff });
        buckets[3].push({ x: ave * 5.0, z: d * 0.72, yaw: 0, hex: 0xffffff });
        buckets[3].push({ x: -ave * 5.0, z: -d * 0.72, yaw: 0, hex: 0xffffff });
        buckets[3].push({ x: d * 0.72, z: ave * 5.0, yaw: 1.57, hex: 0xffffff });
      }
    }
  } else {
    for (let i = 0; i < 8; i++) {
      const lane = i % 2 === 0 ? -3.4 : 3.4;
      const arm = i < 4 ? -34 : 34;
      buckets[0].push({ x: lane, z: arm, yaw: lane > 0 ? 0 : Math.PI, hex: carHexes[i % 4], motion: 'lineZ', spd: (lane > 0 ? 1 : -1) * (8.5 + (i % 3) * 1.8), span: 20, phase: i * 1.4 });
      buckets[0].push({ x: arm, z: lane, yaw: lane > 0 ? 1.57 : -1.57, hex: carHexes[(i + 2) % 4], motion: 'lineX', spd: (lane > 0 ? 1 : -1) * (8.2 + (i % 3) * 1.6), span: 20, phase: i * 1.1 });
    }
    const clear = (/** @type {number} */ t) => Math.abs(t) > 8.5 && Math.abs(Math.abs(t) - 38) > 4.5;
    for (let t = -58; t <= 58; t += 8.5) {
      if (!clear(t)) continue;
      buckets[0].push({ x: rnd() < 0.5 ? -4.4 : 4.4, z: t, yaw: 0, hex: carHexes[(rnd() * 4) | 0] });
      buckets[0].push({ x: t, z: rnd() < 0.5 ? -4.4 : 4.4, yaw: 1.57, hex: carHexes[(rnd() * 4) | 0] });
      // Tier 1: Glass Bus-Stop Shelters & Striped Sidewalk Cafe Patio Umbrellas
      buckets[1].push({ x: -6.5, z: t, yaw: 1.57, hex: carHexes[(rnd() * 4) | 0], scale: 0.92 });
      buckets[1].push({ x: t, z: 6.5, yaw: 0, hex: carHexes[(rnd() * 4) | 0], scale: 0.92 });
      // Tier 2: Twin-Arm Glowing Amber Streetlights & Red Fire Hydrants
      buckets[2].push({ x: 6.2, z: t + 1.8, yaw: 0, hex: 0xffffff });
      buckets[2].push({ x: t + 1.8, z: -6.2, yaw: 1.57, hex: 0xffffff });
      buckets[2].push({ x: 35.8, z: t, yaw: 0, hex: 0xffffff });
      // Tier 3: Planter-Box Boulevard Trees & Illuminated Metro Kiosk Signs
      buckets[3].push({ x: -6.4, z: t + 3.6, yaw: rnd() * 6.28, hex: 0xffffff });
      buckets[3].push({ x: 6.4, z: -t - 3.6, yaw: rnd() * 6.28, hex: 0xffffff });
      buckets[3].push({ x: -35.8, z: t, yaw: rnd() * 6.28, hex: 0xffffff });
    }
  }

  for (let pass = 0; pass < 2; pass++) {
    for (let tier = 0; tier < 4; tier++) {
      for (const item of buckets[tier]) {
        if (item.motion) continue;
        for (const b of arenaSpec.buildings || []) {
          const dx = item.x - b.x;
          const dz = item.z - b.z;
          const ex = b.w * 0.5 + 2.2;
          const ez = b.d * 0.5 + 2.2;
          if (Math.abs(dx) < ex && Math.abs(dz) < ez) {
            if (aid === 'dmz_strait_bridge') {
              item.z += (dz >= 0 ? 1 : -1) * (ez - Math.abs(dz) + 0.6);
            } else if (ex - Math.abs(dx) < ez - Math.abs(dz)) {
              item.x += (dx >= 0 ? 1 : -1) * (ex - Math.abs(dx) + 0.6);
            } else {
              item.z += (dz >= 0 ? 1 : -1) * (ez - Math.abs(dz) + 0.6);
            }
            if (aid === 'harbor_pier') {
              if (item.x > 20.5 && Math.abs(item.z) > 13.5) item.x = b.x - ex - 0.8;
              if (item.z < -25.4 && Math.abs(item.x) > 18.2) item.x = Math.sign(item.x) * 16.5;
            }
          }
        }
      }
    }
  }
  for (let tier = 0; tier < 4; tier++) {
    buckets[tier] = buckets[tier].filter((it) =>
      it.motion || (!isArenaWaterZone(arenaSpec.id || aid, it.x, it.z) && !(arenaSpec.buildings || []).some((b) => Math.abs(it.x - b.x) < b.w * 0.5 + 1.4 && Math.abs(it.z - b.z) < b.d * 0.5 + 1.4))
    );
  }

  const geos = withBuilderLod(0.68, () => _buildBiomePropGeometries(aid));
  /** @type {THREE.InstancedMesh[]} */
  const propInsts = [];

  for (let tier = 0; tier < 4; tier++) {
    const list = buckets[tier];
    const inst = new THREE.InstancedMesh(geos[tier], WORLD_TOON, Math.max(1, list.length));
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    inst.matrixAutoUpdate = false;

    const useTint = tier === 0 || (tier === 1 && aid !== 'eden_domes' && aid !== 'subterranean_hatchery');
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const sc = item.scale || (tier === 0 ? 0.84 : tier === 1 ? 0.9 : 0.86);
      _euler.set(0, item.yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(sc);
      _mat.compose(_pos.set(item.x, 0, item.z), _quat, _scale);
      inst.setMatrixAt(i, _mat);
      inst.setColorAt(i, _color.setHex(useTint ? item.hex : 0xffffff));

      streetProps.push({
        x: item.x,
        z: item.z,
        baseX: item.x,
        baseZ: item.z,
        r: tier === 1 ? 1.45 : 1.15,
        yaw: item.yaw,
        scale: sc,
        tier: /** @type {0|1|2|3} */ (tier),
        idx: i,
        kind: tier <= 1 ? 'car' : 'tree',
        crushed: false,
        motion: item.motion,
        spd: item.spd,
        span: item.span,
        phase: item.phase,
        orbitR: item.orbitR,
      });
    }
    if (list.length === 0) {
      inst.setColorAt(0, _color.setHex(0xffffff));
      inst.count = 0;
      inst.visible = false;
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    arenaGroup.add(inst);
    propInsts.push(inst);
  }

  // Build 2 Orbiting Aerial Witness Helicopters / Patrol Quad-Drones (suppressed underground & at Hour Zero Ark!)
  const heliCount =
    aid === 'subterranean_hatchery' || aid === 'green_ark_blastgates' || aid === 'capital_processing_citadel'
      ? 0
      : 2;
  for (let i = 0; i < heliCount; i++) {
    const group = new THREE.Group();
    const hb = new Builder(ARENA_PAL);
    hb.inlineGlow = true;
    hb.rbox(arenaSpec.heliBodyKey, 0.95, 0.78, 2.3, 0, 0, 0, 0.2);
    hb.tbox('glassLit', 0.92, 0.44, 1.05, 0.72, 0.76, 0, 0.14, 0.78);
    hb.cyl('steel', 0.14, 0.22, 0.28, 6, 0, 0.42, 0);
    hb.box('steel', 0.26, 0.28, 1.85, 0, 0.1, -1.75);
    hb.tbox(arenaSpec.heliBodyKey, 0.14, 0.68, 0.54, 0.45, 0.62, 0, 0.36, -2.52);
    hb.box('steel', 0.06, 0.58, 0.1, 0.14, 0.42, -2.58);
    for (const sx of [-0.54, 0.54]) {
      hb.box('steel', 0.08, 0.08, 2.15, sx, -0.58, 0.08);
      hb.box('steel', 0.08, 0.28, 0.08, sx, -0.44, 0.48);
      hb.box('steel', 0.08, 0.28, 0.08, sx, -0.44, -0.36);
    }
    hb.flex(5.0);
    hb.gball('carRed', 2.0, 0.18, 0, 0, 0.45, -2.55);
    hb.flex(0);
    hb.gball('neonCyan', 2.1, 0.24, 0, 0, -0.38, 0.95);
    group.add(hb.build(WORLD_TOON, { shadow: false, receiveShadow: true }));

    const rb = new Builder(ARENA_PAL);
    rb.box('steel', 3.5, 0.05, 0.2, 0, 0.52, 0);
    rb.box('steel', 0.2, 0.05, 3.5, 0, 0.52, 0);
    const rotor = rb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    group.add(rotor);

    arenaGroup.add(group);
    helicopters.push({
      group,
      rotor,
      angle: i * Math.PI,
      radius: 54 + i * 14,
      height: 33 + i * 4.5,
      speed: 0.19 + i * 0.05,
    });
  }

  return propInsts;
}

/**
 * @param {LivedInProp[]} streetProps
 * @param {THREE.InstancedMesh[]} propInsts
 * @param {number} clock
 * @param {number} [dt=0.016]
 * @param {any} [fxCtx=null]
 */
export function stepLivedInProps(streetProps, propInsts, clock, dt = 0.016, fxCtx = null) {
  stepFlyingProps(streetProps, propInsts, dt, fxCtx);
  const inst0 = propInsts[0];
  if (!inst0) return;
  let dirty = false;
  for (let i = 0; i < streetProps.length; i++) {
    const p = streetProps[i];
    if (p.crushed || p.tier !== 0 || !p.motion) continue;
    dirty = true;
    const spd = p.spd || 4;
    const ph = p.phase || 0;
    if (p.motion === 'orbit') {
      const a = ph + clock * spd;
      const r = p.orbitR || 32;
      p.x = Math.cos(a) * r;
      p.z = Math.sin(a) * r;
      p.yaw = -a + (spd >= 0 ? 0 : Math.PI);
    } else if (p.motion === 'lineZ') {
      const span = p.span || 30;
      const wave = Math.sin(clock * (spd / span) + ph);
      p.z = p.baseZ + wave * span;
      p.yaw = Math.cos(clock * (spd / span) + ph) * spd >= 0 ? 0 : Math.PI;
    } else if (p.motion === 'lineX') {
      const span = p.span || 30;
      const wave = Math.sin(clock * (spd / span) + ph);
      p.x = p.baseX + wave * span;
      p.yaw = Math.cos(clock * (spd / span) + ph) * spd >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    }
    _euler.set(0, p.yaw, 0);
    _quat.setFromEuler(_euler);
    _scale.setScalar(p.scale);
    _mat.compose(_pos.set(p.x, 0, p.z), _quat, _scale);
    inst0.setMatrixAt(p.idx, _mat);
  }
  if (dirty) inst0.instanceMatrix.needsUpdate = true;
}

/**
 * @param {KB.ArenaId} arenaId @param {LivedInProp[]} streetProps @param {THREE.InstancedMesh[]} propInsts
 * @param {any} fx @param {any} debris @param {number} x @param {number} z @param {number} radius
 * @param {any} [audio=null] @param {any} [punter=null] @param {number} [dirX=0] @param {number} [dirZ=0]
 */
export function crushLivedInPropsAt(arenaId, streetProps, propInsts, fx, debris, x, z, radius, audio = null, punter = null, dirX = 0, dirZ = 0) {
  let crushedNow = 0;
  for (let i = 0; i < streetProps.length; i++) {
    const p = streetProps[i];
    if (p.crushed) continue;
    const dx = p.x - x;
    const dz = p.z - z;
    const rr = radius + p.r;
    if (dx * dx + dz * dz >= rr * rr) continue;

    p.crushed = true;
    crushedNow++;
    launchCrushedPropPhysics(p, x, z, punter, dirX, dirZ);
    audio?.playStreetPropCrunch?.(arenaId, p.tier, p.x, p.z);

    const dLen = Math.hypot(dx, dz) || 1;
    const { debKind, cols } = getPropDestructColors(arenaId, p.tier);
    if (crushedNow <= 4) {
      debris.spawnArchitecturalDebris(debKind, p.x, 0.9, p.z, 1.2, 1.2, dx / dLen, dz / dLen, 1, p.tier <= 1 ? 1 : 0);
    }
    if (p.tier === 0 && crushedNow <= 2) {
      fx.burst(p.x, 1.4, p.z, { count: 7, colors: [0xffe066, 0xff7c28, 0xffffff], speed: 15, size: 0.48, life: 0.36 });
      if (punter?.slot === 0) punter._cityRef?._camera?.addShake?.(0.1);
    } else {
      fx.burst(p.x, 1.0, p.z, { count: crushedNow <= 3 ? 8 : 5, colors: cols, speed: 14, size: 0.46, life: 0.48 });
    }
  }
  return crushedNow;
}

/** @param {KB.ArenaId} aid @returns {[THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry]} */
function _buildBiomePropGeometries(aid) {
  const b0 = new Builder(ARENA_PAL);
  const b1 = new Builder(ARENA_PAL);
  const b2 = new Builder(ARENA_PAL);
  const b3 = new Builder(ARENA_PAL);
  b0.inlineGlow = true;
  b1.inlineGlow = true;
  b2.inlineGlow = true;
  b3.inlineGlow = true;

  if (aid === 'subterranean_hatchery') {
    // 0: Autonomous Bio-Sample Cart
    b0.rbox(0xffffff, 1.25, 0.55, 1.9, 0, 0.36, 0, 0.14);
    b0.cyl('domeGlass', 0.42, 0.42, 1.05, 8, 0, 1.08, -0.2);
    b0.gball('sapGreen', 1.65, 0.32, 0, 0, 1.08, -0.2);
    // 1: Pressurized Mutagen Canister Skid
    b1.box('ironBlack', 1.85, 0.36, 2.75, 0, 0.18, 0);
    for (const cz of [-0.7, 0.7]) {
      b1.cyl('domeGlass', 0.48, 0.48, 1.45, 8, -0.42, 1.05, cz);
      b1.gcyl('sapGreen', 1.6, 0.34, 0.34, 1.1, 8, 0.42, 0.95, cz);
    }
    // 2: Bioluminescent Spore-Vent Lamp Tripod
    b2.cyl('ironBlack', 0.14, 0.24, 2.9, 6, 0, 1.45, 0);
    b2.flex(6.0);
    b2.gball('domeGlow', 1.9, 0.52, 0, 0, 2.95, 0);
    b2.flex(0);
    b2.box('steel', 1.1, 0.18, 1.1, 0, 0.1, 0);
    // 3: Cracked Incubation Egg-Pod Cluster
    b3.cyl('concreteDark', 0.85, 1.05, 0.48, 8, 0, 0.24, 0);
    b3.ball('sapGreen', 0.72, 1, -0.25, 0.95, 0.1, 0.9, 1.35, 0.9);
    b3.flex(6.0);
    b3.gball('domeGlow', 1.75, 0.52, 1, 0.48, 0.75, -0.2, 0.9, 1.25, 0.9);
    b3.flex(0);
  } else if (
    aid === 'capital_processing_citadel' ||
    aid === 'wasteland_ark_railyard' ||
    aid === 'green_ark_blastgates'
  ) {
    // 0: Armored Ministry/Ark APC Half-Track
    b0.rbox(0xffffff, 1.45, 0.82, 2.45, 0, 0.56, 0, 0.16);
    b0.box('hullDark', 1.62, 0.42, 2.2, 0, 0.24, 0);
    b0.box('steel', 0.75, 0.45, 0.85, 0, 1.12, -0.15);
    // 1: Armored Cryo-Ration Supply Skid & Canopy
    b1.box('hullDark', 1.65, 0.42, 3.4, 0, 0.26, 0);
    b1.rbox(0xffffff, 1.5, 1.25, 2.4, 0, 1.08, -0.2, 0.12);
    b1.box('craneYellow', 1.56, 0.2, 2.46, 0, 1.1, -0.2);
    // 2: Tripod Floodlight & Perimeter Sentry Beacon (strobing HDR cyan!)
    b2.box('concreteDark', 1.25, 0.48, 1.25, 0, 0.24, 0);
    b2.cyl('steel', 0.12, 0.18, 2.8, 6, 0, 1.65, 0);
    b2.flex(5.0);
    b2.gbox(aid === 'capital_processing_citadel' ? 'craneRed' : 'cryoCyan', 2.0, 0.62, 0.36, 0.36, 0, 3.05, 0);
    b2.flex(0);
    // 3: Heavy Concrete Jersey Blast-Barrier & Hazard Stanchion
    b3.tbox('dockConcrete', 2.4, 1.15, 0.95, 0.5, 0.5, 0, 0.58, 0);
    b3.box('craneYellow', 2.44, 0.22, 0.65, 0, 0.96, 0);
    b3.cyl('rustRed', 0.28, 0.32, 0.95, 8, -0.95, 0.48, 0.72);
  } else if (
    aid === 'atoll_proving_ground' ||
    aid === 'coastal_agro_port' ||
    aid === 'dmz_strait_bridge'
  ) {
    // 0: 6x6 Armored Military Convoy Truck (replaces Harbor forklift on military campaign theaters!)
    b0.box('hullDark', 1.38, 0.34, 2.78, 0, 0.44, 0);
    b0.rbox(0xffffff, 1.32, 0.72, 0.96, 0, 0.92, 0.84, 0.12);
    b0.box('glassLit', 1.16, 0.24, 0.22, 0, 1.02, 1.24);
    b0.gbox('neonAmber', 1.85, 0.34, 0.14, 0.22, 0, 1.34, 0.82);
    b0.rbox(0xffffff, 1.44, 0.94, 1.62, 0, 1.04, -0.52, 0.14);
    b0.box('craneYellow', 1.48, 0.16, 1.66, 0, 0.72, -0.52);
    for (const wz of [-0.96, -0.18, 0.88]) {
      b0.cyl('ironBlack', 0.32, 0.32, 0.26, 8, -0.72, 0.32, wz, 0, 0, Math.PI * 0.5);
      b0.cyl('ironBlack', 0.32, 0.32, 0.26, 8, 0.72, 0.32, wz, 0, 0, Math.PI * 0.5);
    }
    // 1: Armored Field Supply Skid & Canopy
    b1.box('hullDark', 1.65, 0.42, 3.4, 0, 0.26, 0);
    b1.rbox(0xffffff, 1.5, 1.25, 2.4, 0, 1.08, -0.2, 0.12);
    b1.box('craneYellow', 1.56, 0.2, 2.46, 0, 1.1, -0.2);
    // 2: Military Tripod Floodlight & Perimeter Beacon (strobing HDR amber!)
    b2.box('concreteDark', 1.25, 0.48, 1.25, 0, 0.24, 0);
    b2.cyl('steel', 0.12, 0.18, 2.8, 6, 0, 1.65, 0);
    b2.flex(5.0);
    b2.gbox('neonAmber', 2.0, 0.62, 0.36, 0.36, 0, 3.05, 0);
    b2.flex(0);
    // 3: Heavy Concrete Jersey Blast-Barrier & Hazard Stanchion
    b3.tbox('dockConcrete', 2.4, 1.15, 0.95, 0.5, 0.5, 0, 0.58, 0);
    b3.box('craneYellow', 2.44, 0.22, 0.65, 0, 0.96, 0);
    b3.cyl('rustRed', 0.28, 0.32, 0.95, 8, -0.95, 0.48, 0.72);
  } else if (aid === 'harbor_pier') {
    // 0: Port Mast Forklift
    b0.rbox(0xffffff, 1.15, 0.75, 1.75, 0, 0.44, -0.15, 0.14);
    b0.box('steel', 0.96, 0.88, 0.96, 0, 1.1, -0.15);
    b0.box('steel', 0.9, 1.65, 0.16, 0, 0.88, 0.85);
    b0.box('steel', 0.18, 0.09, 0.98, -0.28, 0.12, 1.28);
    b0.box('steel', 0.18, 0.09, 0.98, 0.28, 0.12, 1.28);
    // 1: 18-Wheeler Flatbed Cargo Trailer + Guard Cabin
    b1.box('hullDark', 1.55, 0.42, 3.8, 0, 0.35, 0);
    b1.rbox(0xffffff, 1.48, 1.35, 2.4, 0, 1.22, -0.5, 0.12);
    b1.box('glassLit', 1.32, 0.95, 1.05, 0, 1.05, 1.28);
    // 2: Hazmat/Cryo Drum Pallet + Portable Floodlight Mast
    b2.box('wood', 1.55, 0.16, 1.55, 0, 0.08, 0);
    b2.cyl('craneYellow', 0.36, 0.36, 1.18, 8, -0.38, 0.74, -0.28);
    b2.cyl('contRed', 0.36, 0.36, 1.18, 8, 0.38, 0.74, -0.22);
    b2.cyl('cryoCyan', 0.36, 0.36, 1.18, 8, 0.0, 0.74, 0.38);
    b2.cyl('steel', 0.08, 0.1, 2.8, 6, 0.55, 1.45, 0.55);
    b2.gbox('neonAmber', 1.9, 0.55, 0.32, 0.22, 0.55, 2.9, 0.55);
    // 3: Netted Wooden Export Crate + Yellow Quay Safety Barrier & Iron Bollard
    b3.box('wood', 1.35, 1.25, 1.35, -0.35, 0.63, 0);
    b3.box('craneYellow', 1.85, 0.72, 0.28, 0.25, 0.45, 0.85);
    b3.cyl('hullDark', 0.28, 0.36, 0.95, 8, 0.85, 0.48, -0.35);
  } else if (aid === 'eden_domes') {
    // 0: 6-Wheel Autonomous Bio-Rover
    b0.rbox(0xffffff, 1.4, 0.5, 2.1, 0, 0.44, 0, 0.16);
    b0.ball('domeGlass', 0.66, 1, 0, 0.86, 0.1, 1, 0.78, 1.28);
    b0.box('hullDark', 1.62, 0.36, 1.7, 0, 0.2, 0);
    // 1: Mini Glass Hydroponic Seedling Greenhouse & Solar Bench
    b1.box('whiteSteel', 2.0, 0.48, 2.6, 0, 0.24, 0);
    b1.tbox('domeGlass', 1.88, 1.45, 2.45, 0.62, 0.94, 0, 1.2, 0);
    b1.box('sapGreen', 1.45, 0.35, 2.0, 0, 0.65, 0);
    // 2: Curved Solar-Petal Bioluminescent Lamp Post & Holo-Pedestal
    b2.cyl('whiteSteel', 0.12, 0.2, 3.2, 7, 0, 1.6, 0);
    b2.gball('domeGlow', 1.85, 0.52, 1, 0, 3.3, 0.25, 1.3, 0.45, 1.3);
    b2.cyl('marbleWarm', 0.42, 0.5, 0.95, 8, 0.75, 0.48, 0);
    b2.gbox('cryoCyan', 1.7, 0.55, 0.45, 0.12, 0.75, 1.18, 0);
    // 3: Giant Glowing Bio-Melon Planter Pod & Topiary
    b3.cyl('whiteSteel', 0.92, 1.05, 0.5, 10, 0, 0.25, 0);
    b3.ball('sapGreen', 0.95, 1, 0, 1.15, 0, 1, 1.3, 1);
    b3.flex(6.0);
    b3.gball('domeGlow', 1.85, 0.38, 0, 0, 2.2, 0);
    b3.flex(0);
  } else if (aid === 'lantern_market') {
    // 0: Lantern-Lit Hawker Rickshaw / Gliding Wooden Vendor Boat
    b0.rbox('timberDark', 1.45, 0.78, 2.45, 0, 0.45, 0, 0.22);
    b0.tbox(0xffffff, 1.72, 0.62, 2.5, 0.68, 0.86, 0, 1.58, 0);
    b0.flex(6.0);
    b0.gball('lanternGold', 2.0, 0.3, 0, 0, 1.22, 1.25);
    b0.flex(0);
    // 1: Red-and-Gold Canopy Night-Market Noodle Cooking Stall
    b1.box('timberDark', 2.1, 1.1, 2.5, 0, 0.55, 0);
    b1.tbox(0xffffff, 2.45, 0.75, 2.85, 0.65, 0.85, 0, 2.15, 0);
    b1.cyl('pagodaRed', 0.1, 0.1, 1.15, 6, -0.92, 1.45, 1.05);
    b1.cyl('pagodaRed', 0.1, 0.1, 1.15, 6, 0.92, 1.45, 1.05);
    b1.cyl('copperVat', 0.48, 0.42, 0.55, 10, 0, 1.32, 0.35);
    b1.flex(6.0);
    b1.gball('lanternRed', 1.95, 0.32, 0, -0.75, 1.68, 1.25);
    b1.gball('lanternGold', 1.95, 0.32, 0, 0.75, 1.68, 1.25);
    b1.flex(0);
    // 2: Round Red Festival Banquet Table with Stools & Towering Dim-Sum Steamer Stack
    b2.cyl('pagodaRed', 0.98, 0.98, 0.16, 12, 0, 0.82, 0);
    b2.cyl('timberDark', 0.22, 0.35, 0.8, 8, 0, 0.4, 0);
    b2.cyl('marbleWarm', 0.44, 0.44, 1.35, 10, 0, 1.55, 0);
    b2.cone('pagodaGold', 0.5, 0.38, 10, 0, 2.38, 0);
    for (const [sx, sz] of [[1.25, 0], [-1.25, 0], [0, 1.25], [0, -1.25]]) {
      b2.cyl('pagodaRed', 0.26, 0.24, 0.48, 8, sx, 0.24, sz);
    }
    // 3: Carved Stone Pagoda Lantern Pillar & Crimson Silk Festival Banner Pole
    b3.cyl('sandstone', 0.48, 0.62, 1.35, 8, -0.35, 0.68, 0);
    b3.flex(6.0);
    b3.gbox('lanternGold', 2.05, 0.58, 0.58, 0.58, -0.35, 1.62, 0);
    b3.flex(0);
    b3.tbox('roofJade', 1.05, 0.42, 1.05, 0.45, 0.45, -0.35, 2.08, 0);
    b3.cyl('timberDark', 0.08, 0.1, 3.6, 6, 0.55, 1.8, 0);
    b3.flex(0.28);
    b3.box('pagodaRed', 0.62, 2.1, 0.08, 0.88, 2.45, 0);
    b3.flex(0);
  } else {
    // Downtown Bayfront:
    // 0: Detailed Commuter Sedan / Taxi with Windshield & Headlights
    b0.rbox(0xffffff, 1.02, 0.5, 1.98, 0, 0.3, 0, 0.13);
    b0.rbox('glassLit', 0.84, 0.34, 1.02, 0, 0.62, -0.06, 0.09);
    b0.gbox('neonAmber', 1.75, 0.32, 0.14, 0.22, 0, 0.84, -0.05);
    for (const wz of [-0.62, 0.62]) {
      b0.cyl('ironBlack', 0.22, 0.22, 0.16, 8, -0.52, 0.22, wz, 0, 0, Math.PI * 0.5);
      b0.cyl('ironBlack', 0.22, 0.22, 0.16, 8, 0.52, 0.22, wz, 0, 0, Math.PI * 0.5);
    }
    b0.gbox('neonAmber', 1.85, 0.22, 0.12, 0.08, -0.34, 0.34, 0.99);
    b0.gbox('neonAmber', 1.85, 0.22, 0.12, 0.08, 0.34, 0.34, 0.99);
    // 1: Illuminated Glass Bus-Stop Transit Shelter + Striped Sidewalk Bistro Cafe Umbrella!
    b1.box('steel', 1.55, 1.75, 0.14, -0.3, 0.88, -0.65);
    b1.gbox('neonCyan', 1.65, 0.72, 1.25, 0.18, -0.55, 0.92, -0.62);
    b1.box('glassLit', 1.75, 0.14, 1.15, -0.3, 1.8, -0.2);
    b1.cyl('steel', 0.07, 0.07, 1.7, 6, 0.85, 0.85, 0.55);
    b1.cone(0xffffff, 1.05, 0.52, 10, 0.85, 1.82, 0.55);
    b1.cyl('marbleWarm', 0.52, 0.52, 0.1, 10, 0.85, 0.68, 0.55);
    // 2: Twin-Arm Glowing Amber Boulevard Streetlight + Red Fire Hydrant!
    b2.cyl('steel', 0.1, 0.16, 3.6, 7, 0, 1.8, 0);
    b2.box('steel', 1.45, 0.1, 0.1, 0, 3.55, 0);
    b2.gball('neonAmber', 1.95, 0.24, 0, -0.68, 3.42, 0);
    b2.gball('neonAmber', 1.95, 0.24, 0, 0.68, 3.42, 0);
    b2.cyl('carRed', 0.22, 0.26, 0.78, 8, 0.58, 0.39, 0.28);
    b2.ball('carRed', 0.24, 0, 0.58, 0.82, 0.28);
    // 3: Brick Planter Boulevard Tree + Illuminated Metro Directory Pillar!
    b3.box('brick', 1.15, 0.42, 1.15, -0.25, 0.21, 0);
    b3.cyl('wood', 0.16, 0.22, 1.55, 6, -0.25, 0.95, 0);
    b3.ball('lettuce', 1.05, 1, -0.25, 2.15, 0, 1, 1.28, 1);
    b3.box('hullDark', 0.48, 1.65, 0.28, 0.75, 0.82, 0.35);
    b3.gbox('neonCyan', 1.75, 0.38, 0.95, 0.32, 0.75, 1.02, 0.35);
  }

  return [
    /** @type {THREE.Mesh} */ (b0.build(WORLD_TOON, { shadow: false, receiveShadow: true }).userData.solid).geometry,
    /** @type {THREE.Mesh} */ (b1.build(WORLD_TOON, { shadow: false, receiveShadow: true }).userData.solid).geometry,
    /** @type {THREE.Mesh} */ (b2.build(WORLD_TOON, { shadow: false, receiveShadow: true }).userData.solid).geometry,
    /** @type {THREE.Mesh} */ (b3.build(WORLD_TOON, { shadow: false, receiveShadow: true }).userData.solid).geometry,
  ];
}
