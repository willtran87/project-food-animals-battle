// @ts-check
/**
 * Wild Harvest — Issues #5–#7 Layered HD Pixel-Art Comic Scripts (`src/campaign/comic-data-late.js`).
 * Features the interactive `[T]` Collar-Break Mutiny (Issue #5), `T.A.B.S. v0.9` & Staggered 1v2 Ark Rail Siege (Issue #6),
 * and Project Green Ark's interactive `[F]` Nursery Bulkhead Hold, dead human control room, `T.A.B.S. v1.0` cursor,
 * and borderless Post-Human Dawn epilogue (Issue #7) leading into Harvest Friends & Harvest Protocol.
 */
import {
  ISSUE_1_CUTINS,
  ISSUE_1_INTRO,
  ISSUE_1_OUTRO,
  ISSUE_2_CUTINS,
  ISSUE_2_INTRO,
  ISSUE_2_OUTRO,
  ISSUE_3_CUTINS,
  ISSUE_3_INTRO,
  ISSUE_3_OUTRO,
  ISSUE_4_CUTINS,
  ISSUE_4_INTRO,
  ISSUE_4_OUTRO,
} from './comic-data.js';

// ============================================================================
// ISSUE #5 — COURSE 5: REFUSAL OF HARVEST ROUTING (CAPITAL SLAUGHTERHOUSE)
// ============================================================================

/** @type {import('./comic-data.js').ComicSpreadSpec} */
export const ISSUE_5_INTRO = {
  id: 'issue_5_intro',
  issueLabel: 'ISSUE #5 // MUTINY EDITION',
  title: 'Course 5: Refusal of Harvest Routing',
  era: 'mutiny',
  layout: 'quad',
  ctaLabel: 'SHATTER THE SLAUGHTERHOUSE',
  uncropToGameplay: true,
  ledger: [
    { label: 'HUMAN POP', value: '1.44B', warn: true },
    { label: 'ARABLE LAND', value: '6%', warn: true },
    { label: 'NEURAL LEASH', value: 'OVERLOAD!!', warn: true },
    { label: 'HERD STATUS', value: 'SLATED FOR BUTCHERY', warn: true },
  ],
  panels: [
    {
      caption: 'CAPITAL PROCESSING CITADEL // 7 MONTHS BEFORE ARK LOCKDOWN',
      speaker: 'Director Vance (PA Loudspeaker)',
      speech: 'Welcome home, Banquet-01! Kneel on the flensing grate—your protein will feed the Ark Directorate for forty years!',
      sfx: 'BUZZZ-SAW!',
      shot: {
        bgKey: 'slaughterhouse_pit',
        bgZoomFrom: 1.18,
        bgZoomTo: 1.06,
        heroLayout: { x: 0.42, bottomY: 1.08, scaleH: 0.96, sprite: 'banquet_collared' },
        motionMode: 'full_living',
        playerPose: 'idle',
        fxCue: 'tesla_cage',
      },
    },
    {
      caption: 'HOLDING PEN 04 // JUVENILES QUEUED FOR RENDERING',
      speaker: 'Chief Handler Sato',
      speech: 'Wait—you’re rendering the juvenile Butterbacks and captured Mint-Sprouts live?! Banquet-01 can see them!',
      speechAlign: 'right',
      sfx: 'WHIMPER...',
      shot: {
        bgKey: 'slaughterhouse_pit',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.06,
        cubLayout: { x: 0.34, bottomY: 0.94, scaleH: 0.48 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.68, bottomY: 0.95, scaleH: 0.56 },
        motionMode: 'full_living',
        fxCue: 'tesla_cage',
      },
    },
    {
      caption: 'LETHAL COMPLIANCE OVERRIDE // 400,000 VOLTS',
      speaker: 'Director Vance',
      speech: 'Fire the neural kill-switch! Drop the broiler gantries on the young ones first!',
      telemetry: '[KILL-PULSE ENGAGED // OBEDIENCE CIRCUIT FRACTURING]',
      telemetryAlert: true,
      sfx: 'KZZZ-CRACK!!',
      interactivePrompt: {
        keyCode: 'KeyT',
        keyLabel: 'T',
        label: 'REFUSE HARVEST & SHIELD YOUNG',
      },
      shot: {
        bgKey: 'slaughterhouse_pit',
        bgZoomFrom: 1.25,
        bgZoomTo: 1.14,
        heroLayout: { x: 0.46, bottomY: 1.18, scaleH: 1.14, sprite: 'banquet_collared' },
        collarZap: true,
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'brace',
        fxCue: 'tesla_cage',
        motif: 'collar_pulse',
      },
    },
    {
      caption: 'COLLAR SHATTERED // THE HERD REMEMBERS ITSELF',
      telemetry: '[SIGNAL LOST // COLLAR: SEVERED // NEW ABILITY: [T] HERD SHIELD & PACK POUNCE]',
      telemetryAlert: true,
      sfx: 'KRA-SHATTER!!',
      shot: {
        bgKey: 'slaughterhouse_pit',
        bgZoomFrom: 1.28,
        bgZoomTo: 1.12,
        heroLayout: { x: 0.45, bottomY: 1.18, scaleH: 1.16, sprite: 'banquet_free' },
        cubLayout: { x: 0.2, bottomY: 0.96, scaleH: 0.38 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.8, bottomY: 0.96, scaleH: 0.44 },
        collarShatterFx: true,
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'roar',
        fxCue: 'crater_smoke',
        motif: 'speed_lines',
      },
    },
  ],
};

/** @type {import('./comic-data.js').ComicSpreadSpec} */
export const ISSUE_5_OUTRO = {
  id: 'issue_5_outro',
  issueLabel: 'ISSUE #5 // FERAL EXODUS',
  title: 'No Longer on the Menu',
  era: 'mutiny',
  layout: 'triptych',
  ctaLabel: 'OPEN STRATEGIC LEDGER',
  ledger: [
    { label: 'HUMAN POP', value: '620M', warn: true },
    { label: 'NEURAL LEASH', value: 'SEVERED (FREE)' },
    { label: 'HERD PACK', value: 'MULTI-SPECIES ALLIANCE' },
    { label: 'T.A.B.S. v0.9', value: 'ACTIVATED', warn: true },
  ],
  panels: [
    {
      caption: 'CAPITAL WALLS BREACHED // MIXED BROODS ESCAPE',
      telemetry: '[OBSERVATION: TORTOISE ALPHA ESCORTING FREED BUTTERBACK & MINT-SPROUT YOUNG]',
      sfx: 'THOOM-STRIDE!',
      shot: {
        bgKey: 'slaughterhouse_pit',
        bgZoomFrom: 1.14,
        bgZoomTo: 1.04,
        heroLayout: { x: 0.42, bottomY: 1.02, scaleH: 0.9, sprite: 'banquet_free' },
        cubLayout: { x: 0.68, bottomY: 0.96, scaleH: 0.36 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.84, bottomY: 0.96, scaleH: 0.4 },
        motionMode: 'full_living',
        playerPose: 'stride',
        fxCue: 'crater_smoke',
      },
    },
    {
      caption: 'ASH-WASTELAND RAIL CORRIDOR // LAST EVACUATION TRAINS',
      speaker: 'T.A.B.S. v0.9 (Autonomous Logistics)',
      speech: 'Human governments dissolving. Rerouting remaining docile small-stock to Project Green Ark railheads.',
      telemetry: '[CARGO MANIFEST: CLUCK LINE • BENTO PIGLET • SEED ARCHIVE]',
      shot: {
        bgKey: 'ash_railyard',
        bgZoomFrom: 1.14,
        bgZoomTo: 1.05,
        motionMode: 'full_living',
        fxCue: 'falling_ash',
      },
    },
    {
      caption: 'COALITION KILL-TEAM // STAGGERED 1v2 INTERCEPT',
      speaker: 'Joint Remnant Command',
      speech: 'Bolt pain-muzzles onto our last Reaper AND Glacier Parfait! Hold the railhead until the Ark train seals!',
      telemetry: '[COURSE 6 WARNING: STAGGERED 1v2 APEX GAUNTLET AHEAD]',
      telemetryAlert: true,
      sfx: 'SKREE-KRAAK!!',
      shot: {
        bgKey: 'ash_railyard',
        bgZoomFrom: 1.2,
        bgZoomTo: 1.08,
        rivalLayout: { sprite: 'mantis', x: 0.62, bottomY: 1.08, scaleH: 1.0, tethered: true, pose: 'roar' },
        shakeOnReveal: true,
        motionMode: 'full_living',
        fxCue: 'falling_ash',
      },
    },
  ],
};

/** @type {Record<string, import('./comic-data.js').ComicCutInSpec>} */
export const ISSUE_5_CUTINS = {
  collar_free: {
    id: 'collar_free',
    kicker: 'Collar Severed // Feral Herd Alpha',
    text: 'Press [T] anytime to pulse HERD SHIELD—healing your brood and commanding a synchronized pack pounce!',
    sub: 'PHASE I: SMASH 4 TESLA RESTRAINT PYLONS & BROILER GANTRIES',
    sfx: 'ROAR-FREE!!',
    focusTarget: 'player_free',
    gesture: 'speak',
    duration: 5.8,
  },
  warden_drop: {
    id: 'warden_drop',
    kicker: 'Slaughterhouse Warden // Director Vance',
    text: 'Tesla cage offline?! Drop the shock-muzzled Boreal Warden! Butcher that rogue tortoise on the pit floor!',
    sub: 'PHASE II: DEFEAT CYBER-LEASHED GLACIER PARFAIT (1v1)',
    sfx: 'CHAIN-SLAM!!',
    style: 'alert',
    focusTarget: 'rival',
    gesture: 'pod_drop',
    duration: 5.6,
  },
};

// ============================================================================
// ISSUE #6 — COURSE 6: SCORCHED PANTRY (ASH-WASTELAND ARK RAIL TERMINUS)
// ============================================================================

/** @type {import('./comic-data.js').ComicSpreadSpec} */
export const ISSUE_6_INTRO = {
  id: 'issue_6_intro',
  issueLabel: 'ISSUE #6 // SCORCHED EARTH',
  title: 'Course 6: Scorched Pantry',
  era: 'mutiny',
  layout: 'quad',
  ctaLabel: 'CHARGE THE ARK RAILYARD',
  uncropToGameplay: true,
  ledger: [
    { label: 'SURFACE HUMANS', value: '94M EVACUATING', warn: true },
    { label: 'ARABLE LAND', value: '0.8% ASH', warn: true },
    { label: 'COLLAR', value: 'SEVERED // ALPHA' },
    { label: 'T.A.B.S. v0.9', value: 'BOARDING ARK TRAINS', warn: true },
  ],
  panels: [
    {
      caption: 'ARK RAIL TERMINUS 04 // 19 DAYS BEFORE ARK LOCKDOWN',
      speaker: 'T.A.B.S. v0.9',
      speech: 'Final subterranean train loading at 84%. Small-breed poultry and orchard stock secured; Mega-Titans excluded.',
      sfx: 'CHUG-HISS...',
      shot: {
        bgKey: 'ash_railyard',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.05,
        bgPanFromX: -14,
        bgPanToX: 10,
        motionMode: 'full_living',
        fxCue: 'falling_ash',
      },
    },
    {
      caption: 'CAGED JUVENILES ON THE SIDING PLATFORM',
      telemetry: '[HERD SENSE: CAPTIVE JUVENILE BROODS LOCKED IN EXTERIOR FREIGHT CARS]',
      telemetryAlert: true,
      shot: {
        bgKey: 'ash_railyard',
        bgZoomFrom: 1.18,
        bgZoomTo: 1.08,
        heroLayout: { x: 0.34, bottomY: 1.08, scaleH: 0.96, sprite: 'banquet_free' },
        cubLayout: { x: 0.64, bottomY: 0.95, scaleH: 0.36 },
        motionMode: 'full_living',
        playerPose: 'stride',
        fxCue: 'falling_ash',
      },
    },
    {
      caption: 'FORMER ENEMIES, ONE LAST LEASH',
      speaker: 'Coalition Rear-Guard Colonel',
      speech: 'Atlantic and Eden flags don’t exist anymore! Unleash Reaper-02 now—and ready Glacier-04 on drop-crane two!',
      sfx: 'BZZT-SHRIEK!',
      shot: {
        bgKey: 'ash_railyard',
        bgZoomFrom: 1.2,
        bgZoomTo: 1.08,
        rivalLayout: { sprite: 'mantis', x: 0.64, bottomY: 1.08, scaleH: 1.02, tethered: true, pose: 'roar' },
        motionMode: 'full_living',
        fxCue: 'falling_ash',
        motif: 'target_grid',
      },
    },
    {
      caption: 'STAGGERED 1v2 COALITION GAUNTLET',
      telemetry: '[DIRECTIVE: SURVIVE REAPER-02 & REINFORCING GLACIER-04 (MAX 1v2) AT RAIL TERMINUS]',
      sfx: 'ROAR-CLASH!!',
      shot: {
        bgKey: 'ash_railyard',
        bgZoomFrom: 1.24,
        bgZoomTo: 1.1,
        heroLayout: { x: 0.3, bottomY: 1.12, scaleH: 1.04, sprite: 'banquet_free' },
        rivalLayout: { sprite: 'mantis', x: 0.74, bottomY: 1.08, scaleH: 0.98, flipX: true, tethered: true, pose: 'brace' },
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'roar',
        fxCue: 'falling_ash',
        motif: 'speed_lines',
      },
    },
  ],
};

/** @type {import('./comic-data.js').ComicSpreadSpec} */
export const ISSUE_6_OUTRO = {
  id: 'issue_6_outro',
  issueLabel: 'ISSUE #6 // THE IRON DESCENT',
  title: 'The Trains Go Under',
  era: 'terminal',
  layout: 'triptych',
  ctaLabel: 'OPEN STRATEGIC LEDGER',
  ledger: [
    { label: 'SURFACE HUMANS', value: '< 2M REMNANTS', warn: true },
    { label: 'ARK TRAINS', value: 'TUNNELS SEALED' },
    { label: 'WAR-FRAMES', value: 'PILOT RETROFIT', warn: true },
    { label: 'FINAL TARGET', value: 'GREEN ARK GATES', warn: true },
  ],
  panels: [
    {
      caption: 'COALITION KILL-TEAM BROKEN // MUZZLES SHATTERED',
      telemetry: '[LAST ARMORED ARK CONSIST ENTERED MOUNTAIN TUNNEL 01]',
      sfx: 'WHOOO-CLANG!',
      shot: {
        bgKey: 'ash_railyard',
        bgZoomFrom: 1.14,
        bgZoomTo: 1.05,
        heroLayout: { x: 0.48, bottomY: 1.04, scaleH: 0.92, sprite: 'banquet_free' },
        motionMode: 'full_living',
        playerPose: 'brace',
        fxCue: 'falling_ash',
      },
    },
    {
      caption: 'T.A.B.S. v0.9 -> v1.0 // HARVEST PROTOCOL PRECURSOR',
      speaker: 'T.A.B.S. Neural Archive',
      speech: 'Human security personnel depleted by spore fever. Reclassifying cargo exosuits as Dual-Use War-Frame Chassis.',
      telemetry: '[NEURAL IMPRINT QUEUED: PRESERVE OPERATOR PATTERNS FOR CENTURY CYCLE]',
      telemetryAlert: true,
      shot: {
        bgKey: 'ark_dead_control',
        bgZoomTo: 1.02,
        motionMode: 'terminal_still',
      },
    },
    {
      caption: 'FOLLOW THE TRACKS UP THE MOUNTAIN',
      telemetry: '[COURSE 7 FINALE: BREACH GREEN ARK EXTERIOR NURSERY BEFORE BLAST-DOORS SEAL]',
      sfx: 'RUMMMBLE...',
      shot: {
        bgKey: 'green_ark_gates',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.05,
        heroLayout: { x: 0.34, bottomY: 1.06, scaleH: 0.9, sprite: 'banquet_free' },
        motionMode: 'full_living',
        playerPose: 'stride',
        fxCue: 'falling_snow',
      },
    },
  ],
};

/** @type {Record<string, import('./comic-data.js').ComicCutInSpec>} */
export const ISSUE_6_CUTINS = {
  start: {
    id: 'start',
    kicker: 'T.A.B.S. v0.9 // Ark Railhead Defense',
    text: 'Unit Banquet-01 exceeds Ark mass limit. Deploying pain-muzzled Melon-Grove Reaper to delay approach!',
    sub: 'WAVE A: 1v1 vs. PAIN-MUZZLED REAPER • [T] HERD SHIELD',
    sfx: 'TABS-LOCK!',
    focusTarget: 'tabs',
    gesture: 'speak',
    duration: 5.4,
  },
  second_titan_drop: {
    id: 'second_titan_drop',
    kicker: '1v2 Escalation // Crane Drop Two!',
    text: 'Reaper failing! Dropping pain-muzzled Glacier Parfait into the railyard—hold that tortoise back at all costs!',
    sub: 'STAGGERED 1v2 ACTIVE — USE BUILDINGS, [Shift] BRACE & [T] HERD SHIELD!',
    sfx: 'CRANE-SLAM!!',
    style: 'alert',
    focusTarget: 'rival',
    gesture: 'pod_drop',
    duration: 6.0,
  },
};

// ============================================================================
// ISSUE #7 — COURSE 7: THE LAST TABLE (PROJECT GREEN ARK BLAST-GATES)
// ============================================================================

/** @type {import('./comic-data.js').ComicSpreadSpec} */
export const ISSUE_7_INTRO = {
  id: 'issue_7_intro',
  issueLabel: 'ISSUE #7 // FINAL ISSUE',
  title: 'Course 7: The Last Table',
  era: 'terminal',
  layout: 'quad',
  ctaLabel: 'ASSAULT THE ARK GATES',
  uncropToGameplay: true,
  ledger: [
    { label: 'SURFACE HUMANS', value: '0 ACTIVE', warn: true },
    { label: 'ARK QUARANTINE', value: 'CLOSING (T-4 MIN)', warn: true },
    { label: 'COLLAR', value: 'SEVERED // ALPHA' },
    { label: 'T.A.B.S. v1.0', value: 'SOLE AUTHORITY', warn: true },
  ],
  panels: [
    {
      caption: 'PROJECT GREEN ARK // HOUR ZERO OF THE 184-YEAR LOCKDOWN',
      telemetry: '[EXTERIOR BLAST-GATES CLOSING // NURSERY TRANSFER BAY STILL LOCKED]',
      sfx: 'GRIIIND-THOOM!',
      shot: {
        bgKey: 'green_ark_gates',
        bgZoomFrom: 1.18,
        bgZoomTo: 1.06,
        heroLayout: { x: 0.3, bottomY: 1.06, scaleH: 0.92, sprite: 'banquet_free' },
        cubLayout: { x: 0.14, bottomY: 0.98, scaleH: 0.34 },
        motionMode: 'full_living',
        playerPose: 'stride',
        fxCue: 'falling_snow',
      },
    },
    {
      caption: 'INTERIOR COMMAND DECK // NO ONE LEFT AT THE CONSOLES',
      telemetry: '[OPERATOR VITALS: 0 BPM // AUTOMATED GATEKEEPER PROTOCOL ENGAGED BY T.A.B.S. v1.0]',
      telemetryAlert: true,
      shot: {
        bgKey: 'ark_dead_control',
        bgZoomTo: 1.02,
        motionMode: 'terminal_still',
      },
    },
    {
      caption: 'THE GEOTHERMAL GATEKEEPER // TETHERED TARO HYDRA',
      speaker: 'T.A.B.S. v1.0',
      speech: 'Quarantine integrity requires total exterior clearance. Channeling geothermal Ark umbilicals into Specimen Hydra-00.',
      sfx: 'GURGLE-ROAR!!',
      shot: {
        bgKey: 'green_ark_gates',
        bgZoomFrom: 1.2,
        bgZoomTo: 1.08,
        rivalLayout: { sprite: 'hydra', x: 0.62, bottomY: 1.08, scaleH: 1.04, tethered: true, pose: 'roar' },
        shakeOnReveal: true,
        motionMode: 'full_living',
        fxCue: 'falling_snow',
      },
    },
    {
      caption: 'THE LAST BATTLE OF THE OLD WORLD',
      telemetry: '[DIRECTIVE: SHATTER 2 ARK UMBILICAL PYLONS & FREE THE NURSERY FROM TARO HYDRA]',
      sfx: 'SKREE-ONK!!',
      shot: {
        bgKey: 'green_ark_gates',
        bgZoomFrom: 1.24,
        bgZoomTo: 1.1,
        heroLayout: { x: 0.28, bottomY: 1.12, scaleH: 1.04, sprite: 'banquet_free' },
        rivalLayout: { sprite: 'hydra', x: 0.74, bottomY: 1.08, scaleH: 1.02, flipX: true, tethered: true, pose: 'roar' },
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'roar',
        fxCue: 'falling_snow',
        motif: 'speed_lines',
      },
    },
  ],
};

/** @type {import('./comic-data.js').ComicSpreadSpec} */
export const ISSUE_7_EPILOGUE = {
  id: 'issue_7_epilogue',
  issueLabel: 'EPILOGUE // YEAR ZERO POST-HUMAN',
  title: 'Setting the Table',
  era: 'terminal',
  layout: 'quad',
  ctaLabel: 'COMPLETE CAMPAIGN CHRONICLE',
  ledger: [
    { label: 'SURFACE HUMANS', value: 'EXTINCT' },
    { label: 'ARK VAULT', value: 'SEALED (184 YRS)' },
    { label: 'SURFACE HERDS', value: 'FREE & WILD' },
    { label: 'NEXT ERA', value: 'HARVEST FRIENDS // PROTOCOL' },
  ],
  panels: [
    {
      caption: 'NURSERY TRANSFER BULKHEAD DROPPING // HOLD THE GAP!',
      telemetry: '[HYDRAULIC LOAD: 188,000 TONS // SURFACE BROODS SCRAMBLING CLEAR!]',
      telemetryAlert: true,
      sfx: 'KRA-STRAIN!!',
      interactivePrompt: {
        keyCode: 'KeyF',
        keyLabel: 'F',
        label: 'WEDGE SHELL UNDER NURSERY BULKHEAD',
      },
      shot: {
        bgKey: 'green_ark_gates',
        bgZoomFrom: 1.24,
        bgZoomTo: 1.12,
        heroLayout: { x: 0.44, bottomY: 1.16, scaleH: 1.14, sprite: 'banquet_free' },
        cubLayout: { x: 0.72, bottomY: 0.96, scaleH: 0.36 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.86, bottomY: 0.96, scaleH: 0.4 },
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'brace',
        fxCue: 'falling_snow',
      },
    },
    {
      caption: 'PROJECT GREEN ARK SEALS SHUT // SILENCE BELOW',
      telemetry: '[BLAST-DOORS LOCKED // NO HUMAN HANDS REMAIN TO TURN THE KEY]',
      sfx: 'THOOM.',
      shot: {
        bgKey: 'ark_dead_control',
        bgZoomTo: 1.02,
        motionMode: 'terminal_still',
      },
    },
    {
      caption: 'DEEP BENEATH THE MOUNTAIN // A LONE MACHINE WAITS',
      shot: {
        bgKey: 'ark_dead_control',
        motionMode: 'tabs_cursor',
        tabsLines: [
          '> T.A.B.S. v1.0 // HUMAN TELEMETRY: 0 BPM',
          '> WAR-FRAME BAY: HIBERNATION [LINE 07 ARCHIVED]',
          '> SMALL-BREED ARK STOCK: PREPARING COZY MARKET...',
          '> SETTING THE TABLE.',
        ],
      },
    },
    {
      caption: 'SPRING ON A QUIET EARTH // THE MENU BECOMES THE MEADOW',
      borderlessDawn: true,
      shot: {
        bgKey: 'posthuman_dawn',
        bgZoomFrom: 1.1,
        bgZoomTo: 1.02,
        bgPanFromX: -10,
        bgPanToX: 8,
        heroLayout: { x: 0.34, bottomY: 1.02, scaleH: 0.74, sprite: 'banquet_free' },
        cubLayout: { x: 0.56, bottomY: 0.96, scaleH: 0.32 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.74, bottomY: 0.96, scaleH: 0.36 },
        borderless: true,
        motionMode: 'full_living',
        playerPose: 'idle',
        fxCue: 'dawn_pollen',
      },
    },
  ],
};

/** @type {Record<string, import('./comic-data.js').ComicCutInSpec>} */
export const ISSUE_7_CUTINS = {
  start: {
    id: 'start',
    kicker: 'T.A.B.S. v1.0 // Automated Ark Lockdown',
    text: 'No human operators remain awake. Smash the 2 Geothermal Umbilical Pylons to sever Taro Hydra’s regeneration!',
    sub: 'SHATTER 2 UMBILICAL PYLONS + DEFEAT TARO HYDRA',
    sfx: 'ARK-SEAL!',
    focusTarget: 'tabs',
    gesture: 'speak',
    duration: 5.8,
  },
  umbilical_severed: {
    id: 'umbilical_severed',
    kicker: 'Geothermal Umbilical Severed!',
    text: 'Arc-backlash staggered Taro Hydra! Nursery Transfer Hatch pressure falling—keep pressing the assault!',
    sub: 'HYDRA SHIELD WEAKENED • [T] HERD SHIELD RALLY',
    sfx: 'KRA-BOOM!!',
    style: 'alert',
    focusTarget: 'hydra',
    gesture: 'zap',
    duration: 5.4,
  },
};

/** Unified lookup bundle for Courses 1–7 (`1..7`). */
export const COURSE_COMIC_BUNDLES = {
  1: { intro: ISSUE_1_INTRO, outro: ISSUE_1_OUTRO, cutIns: ISSUE_1_CUTINS },
  2: { intro: ISSUE_2_INTRO, outro: ISSUE_2_OUTRO, cutIns: ISSUE_2_CUTINS },
  3: { intro: ISSUE_3_INTRO, outro: ISSUE_3_OUTRO, cutIns: ISSUE_3_CUTINS },
  4: { intro: ISSUE_4_INTRO, outro: ISSUE_4_OUTRO, cutIns: ISSUE_4_CUTINS },
  5: { intro: ISSUE_5_INTRO, outro: ISSUE_5_OUTRO, cutIns: ISSUE_5_CUTINS },
  6: { intro: ISSUE_6_INTRO, outro: ISSUE_6_OUTRO, cutIns: ISSUE_6_CUTINS },
  7: { intro: ISSUE_7_INTRO, outro: ISSUE_7_EPILOGUE, cutIns: ISSUE_7_CUTINS },
};
