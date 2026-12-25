// Ambient type definitions for Off the Menu (checked via checkJs)
declare namespace KB {
  type TitanId = 'sandwich_tortoise' | 'yogurt_yeti' | 'boba_basilisk' | 'melon_mint_mantis';
  type ArenaId =
    | 'downtown_bayfront'
    | 'harbor_pier'
    | 'eden_domes'
    | 'lantern_market'
    | 'atoll_proving_ground'
    | 'coastal_agro_port'
    | 'subterranean_hatchery'
    | 'dmz_strait_bridge'
    | 'capital_processing_citadel'
    | 'wasteland_ark_railyard'
    | 'green_ark_blastgates'
    | `story_${string}`;
  type BattleMode = 'duel_1v1' | 'four_way_ffa' | 'practice' | 'campaign';
  type ActionPhase =
    | 'idle'
    | 'tell'
    | 'commit'
    | 'active'
    | 'recovery'
    | 'heave'
    | 'brace'
    | 'clinch'
    | 'grapple'
    | 'toppled'
    | 'power_victim';
  type ArmorAngle = 'front' | 'back' | 'flank' | 'all';
  type HazardKind = 'butter' | 'frost' | 'tapioca' | 'mint_acid';

  interface ArmorZoneSpec {
    id: string;
    name: string;
    angle: ArmorAngle;
    maxHp: number;
    mitigation: number;
    breakHazard: HazardKind;
  }

  interface ArmorZoneState extends ArmorZoneSpec {
    hp: number;
    broken: boolean;
  }

  interface MoveSpec {
    id: string;
    name: string;
    kind: 'light' | 'heavy' | 'charge_heavy' | 'breath' | 'clinch_attempt' | 'apex_starter';
    tell: number;
    commit: number;
    active: number;
    recovery: number;
    staminaCost: number;
    boilCost?: number;
    boilGain: number;
    damage: number;
    armorDamage: number;
    balanceDamage: number;
    poise: number;
    range: number;
    arc: number;
    lungeSpeed: number;
    knockback: number;
    hitstop: number;
    buildingTier: 1 | 2 | 3;
    hazard?: HazardKind;
    isPowerStarter?: string;
    nextCombo?: string;
    leapHeight?: number;
    runUpSpeed?: number;
    projectile?: 'mortar' | 'fissure' | 'boba_volley' | 'mint_wave';
    slashColor?: number;
  }

  interface PowerMoveSpec {
    id: string;
    name: string;
    subtitle: string;
    trigger: 'execution' | 'apex' | 'landmark' | 'beam_win';
    duration: number;
    damage: number;
    armorDamage: number;
    hazard: HazardKind;
    shots: Array<{
      t0: number;
      t1: number;
      camOffset: [number, number, number];
      lookOffset: [number, number, number];
      fov: number;
      isoYawOffset?: number;
      isoElevDeg?: number;
      isoViewHeight?: number;
      shake?: number;
      flash?: number;
    }>;
  }

  interface TitanSpec {
    id: TitanId;
    name: string;
    epithet: string;
    archetype: string;
    heightMeters: number;
    weightTons: number;
    radius: number;
    maxHp: number;
    maxStamina: number;
    staminaRegen: number;
    maxBalance: number;
    balanceDecay: number;
    walkSpeed: number;
    chargeSpeed: number;
    turnSpeed: number;
    chargeTurnSpeed: number;
    heaveSpeed: number;
    heaveTime: number;
    heaveRecovery: number;
    heaveCost: number;
    braceAngleCos: number;
    braceMitigation: number;
    themeColor: number;
    accentColor: number;
    armorZones: ArmorZoneSpec[];
    moves: Record<string, MoveSpec>;
    powerMoves: Record<string, PowerMoveSpec>;
  }

  interface BuildingStoryTier {
    falling: boolean;
    delay: number;
    p: number;
    emitStep: number;
  }

  interface BuildingCompartment {
    idx: number;
    x: number;
    z: number;
    lx: number;
    lz: number;
    hw: number;
    hd: number;
    hp: number;
    maxHp: number;
    stage: 0 | 1 | 2 | 3;
    cooldown: number;
    leanX: number;
    leanZ: number;
    tiers: BuildingStoryTier[];
  }

  interface Building {
    id: number;
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    tier: 1 | 2 | 3;
    hp: number;
    maxHp: number;
    destroyed: boolean;
    collapseT: number;
    occluding: number;
    kind: string;
    mesh: import('three').Object3D;
    rubbleMesh?: import('three').Object3D;
    occludeMat?: import('three').Material;
    occGlowMat?: import('three').Material;
    cells?: BuildingCompartment[];
    nx?: number;
    nz?: number;
    damaged?: boolean;
    activeCollapse?: boolean;
    maxStandingH?: number;
    volatileKind?: HazardKind | 'shock';
    volatileTriggered?: boolean;
    _fracture?: {
      origPos: Float32Array;
      origCol: Float32Array;
      origFxW?: Float32Array | null;
      triCell: Uint8Array;
      triStory: Uint8Array;
      triEmissive: Uint8Array;
      triHash: Float32Array;
      tiers?: any;
    };
  }

  interface GroundHazard {
    id: number;
    kind: HazardKind;
    x: number;
    z: number;
    radius: number;
    ttl: number;
    maxTtl: number;
    ownerId: number;
    mesh: import('three').Mesh;
    decorMesh?: import('three').Object3D;
  }
}
