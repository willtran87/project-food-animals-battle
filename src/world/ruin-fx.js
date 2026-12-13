// @ts-check
/**
 * 0-Draw-Call Living Smoldering Ruins Manager (`src/world/ruin-fx.js`).
 * Tracks up to 14 recently collapsed buildings & bays so destroyed cities breathe with rising soot plumes,
 * HDR blooming embers, crackling electrical arcs (substations/umbilicals/glass towers), and emerald bio-vapor (vats/domes).
 */

const MAX_RUINS = 14;

/** @param {string} kind @returns {'elec'|'bio'|'cryo'|'steam'|'furnace'|'fire'} */
function classifyRuin(kind) {
  if (
    kind === 'power_substation' ||
    kind === 'glass_tower' ||
    kind === 'teal_skyscraper' ||
    kind === 'skyrail_span' ||
    kind === 'ark_umbilical_pylon' ||
    kind === 'proto_warframe_turret' ||
    kind === 'suspension_pylon' ||
    kind === 'radar_mast'
  ) {
    return 'elec';
  }
  if (
    kind === 'cryo_warehouse' ||
    kind === 'desalination_tower' ||
    kind === 'ark_train_loader' ||
    kind === 'seawall_gate' ||
    kind === 'cryo_tanker'
  ) {
    return 'cryo';
  }
  if (
    kind === 'cloning_vat' ||
    kind === 'nutrient_silo' ||
    kind === 'agri_lab' ||
    kind === 'geodesic_dome' ||
    kind === 'seed_greenhouse' ||
    kind === 'conservatory_rib' ||
    kind === 'nursery_pen' ||
    kind === 'world_tree'
  ) {
    return 'bio';
  }
  if (kind === 'tea_vat_pavilion' || kind === 'floating_teahouse' || kind === 'market_hall' || kind === 'dragon_wok') {
    return 'steam';
  }
  if (kind === 'broiler_gantry' || kind === 'flensing_pit') {
    return 'furnace';
  }
  return 'fire';
}

export class RuinFxManager {
  constructor() {
    /** @type {Array<{ active: boolean, x: number, z: number, r: number, mode: 'elec'|'bio'|'cryo'|'steam'|'furnace'|'fire', life: number, cd: number }>} */
    this.slots = [];
    for (let i = 0; i < MAX_RUINS; i++) {
      this.slots.push({ active: false, x: 0, z: 0, r: 4, mode: 'fire', life: 0, cd: 0 });
    }
    this._head = 0;
  }

  reset() {
    for (const s of this.slots) {
      s.active = false;
      s.life = 0;
    }
    this._head = 0;
  }

  /** @param {number} x @param {number} z @param {string} kind @param {number} [radius=4.5] */
  register(x, z, kind, radius = 4.5) {
    const s = this.slots[this._head];
    this._head = (this._head + 1) % MAX_RUINS;
    s.active = true;
    s.x = x;
    s.z = z;
    s.r = Math.max(2.5, Math.min(8.5, radius));
    s.mode = classifyRuin(kind);
    s.life = 28.0;
    s.cd = 0.08 + Math.random() * 0.25;
  }

  /** @param {number} dt @param {import('../gfx/fx.js').FxManager} fx */
  update(dt, fx) {
    if (!fx) return;
    for (let i = 0; i < MAX_RUINS; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      s.cd -= dt;
      if (s.cd > 0) continue;
      s.cd = 0.28 + Math.random() * 0.36;

      const ox = s.x + (Math.random() - 0.5) * s.r * 1.15;
      const oz = s.z + (Math.random() - 0.5) * s.r * 1.15;
      // Dual-layer smoke puff paired with signature ember/spark/spore emission
      fx._spawnSingleParticle?.(
        ox,
        0.9 + Math.random() * 1.1,
        oz,
        (Math.random() - 0.5) * 2.1,
        2.6 + Math.random() * 1.8,
        (Math.random() - 0.5) * 2.1,
        0.65 + Math.random() * 0.35,
        s.mode === 'furnace' ? 1.55 : 1.32,
        -1.8,
        0.48,
        1.45,
        s.mode === 'cryo' ? 0xbceeff : s.mode === 'bio' ? 0x2e6446 : 0x2b2930
      );
      if (s.mode === 'elec') {
        fx._spawnSingleParticle?.(
          ox,
          1.4 + Math.random() * 2.2,
          oz,
          (Math.random() - 0.5) * 6.5,
          4.5 + Math.random() * 6.0,
          (Math.random() - 0.5) * 6.5,
          0.32 + Math.random() * 0.2,
          0.52,
          12,
          0.8,
          -0.1,
          Math.random() < 0.55 ? 0x72f8ff : 0xffffff
        );
      } else if (s.mode === 'bio') {
        fx._spawnSingleParticle?.(
          ox,
          1.1 + Math.random() * 1.5,
          oz,
          (Math.random() - 0.5) * 2.6,
          3.4 + Math.random() * 3.0,
          (Math.random() - 0.5) * 2.6,
          0.44 + Math.random() * 0.28,
          1.15,
          -1.2,
          0.5,
          0.8,
          Math.random() < 0.6 ? 0x58ff9e : 0xc8ff88
        );
      } else if (s.mode === 'cryo') {
        fx._spawnSingleParticle?.(
          ox,
          1.2 + Math.random() * 1.8,
          oz,
          (Math.random() - 0.5) * 3.4,
          4.2 + Math.random() * 3.2,
          (Math.random() - 0.5) * 3.4,
          0.28 + Math.random() * 0.16,
          0.72,
          8.0,
          0.55,
          -0.1,
          Math.random() < 0.5 ? 0xffffff : 0x7ef6ff
        );
      } else if (s.mode === 'steam') {
        fx._spawnSingleParticle?.(
          ox,
          1.1 + Math.random() * 1.6,
          oz,
          (Math.random() - 0.5) * 2.8,
          5.4 + Math.random() * 3.5,
          (Math.random() - 0.5) * 2.8,
          0.28 + Math.random() * 0.14,
          0.8,
          -1.6,
          0.48,
          -0.12,
          0xffc84a
        );
      } else {
        fx._spawnSingleParticle?.(
          ox,
          1.0 + Math.random() * 1.4,
          oz,
          (Math.random() - 0.5) * 4.2,
          (s.mode === 'furnace' ? 6.8 : 5.2) + Math.random() * 4.5,
          (Math.random() - 0.5) * 4.2,
          0.32 + Math.random() * 0.18,
          s.mode === 'furnace' ? 1.0 : 0.85,
          -0.4,
          0.45,
          -0.15,
          Math.random() < 0.5 ? 0xff7828 : 0xffe066
        );
      }
    }
  }
}
