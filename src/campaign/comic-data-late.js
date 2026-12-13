// @ts-check
/**
 * Off the Menu — Issues #5–#7 Layered HD Pixel-Art Comic Scripts (`src/campaign/comic-data-late.js`).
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
  layout: 'mutiny',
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
      caption: 'CAPITAL PROCESSING CITADEL // 5 MONTHS BEFORE ARK LOCKDOWN',
      speaker: 'Director Vance (PA Loudspeaker)',
      speech: 'Welcome home, Banquet-01! Step onto the flensing grate—your protein will feed the Ark Directorate for forty years!',
      sfx: 'BUZZZ-SAW!',
      shot: {
        bgKey: 'slaughterhouse_pit',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.05,
        heroLayout: { x: 0.66, bottomY: 0.94, scaleH: 0.88 },
        fgKey: 'fg_chains',
        motionMode: 'full_living',
        playerPose: 'brace',
        fxCue: 'tesla_cage',
      },
    },
    {
      caption: 'PEN 04 // PIP & MINT-SPROUTS QUEUED',
      speaker: 'Chief Handler Sato (Overriding Latches)',
      speech: 'I’m not letting you butcher Butterback-07! Override code entered—pen latches unlocked! Run, Pip! Break the collar, Banquet!',
      speechAlign: 'right',
      sfx: 'CLANK-OPEN!',
      shot: {
        bgKey: 'slaughterhouse_pit',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.06,
        cubLayout: { x: 0.17, bottomY: 0.9, scaleH: 0.4 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.41, bottomY: 0.72, scaleH: 0.4 },
        storyProp: 'pen04_bars',
        motionMode: 'full_living',
        fxCue: 'tesla_cage',
      },
    },
    {
      caption: 'LETHAL COMPLIANCE OVERRIDE // 400,000 VOLTS',
      speaker: 'Director Vance',
      speech: 'Fire the neural kill-switch! Drop the broiler gantries on the young ones first!',
      speechAlign: 'right',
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
        bgZoomFrom: 1.08,
        bgZoomTo: 1.22,
        heroLayout: { x: 0.31, bottomY: 0.96, scaleH: 0.9, sprite: 'banquet_collared' },
        cubLayout: { x: 0.13, bottomY: 0.94, scaleH: 0.3 },
        fgKey: 'fg_chains',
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
        heroLayout: { x: 0.46, bottomY: 1.05, scaleH: 1.04, sprite: 'banquet_free' },
        cubLayout: { x: 0.18, bottomY: 0.87, scaleH: 0.36 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.82, bottomY: 0.87, scaleH: 0.42 },
        fgKey: 'fg_chains',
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
  issueLabel: 'ISSUE #5 // OFF THE MENU',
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
        heroLayout: { x: 0.4, bottomY: 0.98, scaleH: 0.88, sprite: 'banquet_free' },
        cubLayout: { x: 0.68, bottomY: 0.87, scaleH: 0.34 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.84, bottomY: 0.87, scaleH: 0.38 },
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
        fgKey: 'fg_train',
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
        rivalLayout: { sprite: 'mantis', x: 0.55, bottomY: 1.02, scaleH: 0.96, tethered: true, pose: 'roar' },
        shakeOnReveal: true,
        motionMode: 'full_living',
        fxCue: 'falling_ash',
        motif: 'speed_lines',
      },
    },
  ],
};

/** @type {Record<string, import('./comic-data.js').ComicCutInSpec>} */
export const ISSUE_5_CUTINS = {
  collar_free: {
    id: 'collar_free',
    kicker: 'Collar Severed // Feral Herd Alpha',
    text: 'The neural cage is dust—Pip and the young are right at your flanks. Shield them and smash a way out of the pit!',
    sub: '[T] HERD SHIELD & PACK POUNCE • SMASH 4 TESLA PYLONS & PENS',
    sfx: 'ROAR-FREE!!',
    focusTarget: 'pip',
    gesture: 'speak',
    duration: 5.8,
  },
  sato_override: {
    id: 'sato_override',
    kicker: 'Deck 04 Console // Handler Sato',
    text: '*cough* Spore-dust’s in the vents, Banquet—I dropped the outer chute locks! Smash the last two Tesla pylons and run!',
    sub: '2/4 PYLONS DOWN — OUTER BREACH UNLOCKED!',
    sfx: 'CLANK-OPEN!',
    focusTarget: 'bunker',
    gesture: 'speak',
    duration: 5.4,
  },
  warden_drop: {
    id: 'warden_drop',
    kicker: 'Slaughterhouse Warden // Director Vance',
    text: 'Tesla cage offline?! Drop the shock-muzzled Boreal Warden! Render that rogue tortoise on the pit floor!',
    sub: 'PHASE II: SHATTER THE WARDEN’S SHOCK-MUZZLE (1v1)',
    sfx: 'CHAIN-SLAM!!',
    style: 'alert',
    focusTarget: 'rival',
    gesture: 'pod_drop',
    duration: 5.6,
  },
  warden_overclock: {
    id: 'warden_overclock',
    kicker: 'Harness Overload // Free the Warden',
    text: 'Vance spiked the Warden’s shock-muzzle to lethal voltage! Break its restraints—[F] re-ignites the Broiler Surge!',
    sub: 'SHATTER ITS MUZZLE TO LIBERATE IT FROM THE PIT!',
    sfx: 'BZZT-ROAR!!',
    style: 'alert',
    focusTarget: 'rival',
    gesture: 'zap',
    duration: 5.2,
  },
  sato_farewell: {
    id: 'sato_farewell',
    kicker: 'Private Static Channel // Handler Sato',
    text: '*cough* Spore-fever took the upper lifts, Banquet... I wedged the Nursery Hatch on Ark East—run north with Pip!',
    sub: 'SATO’S OVERRIDE LOGGED — FOLLOW THE ARK TRACKS NORTH',
    sfx: 'STATIC-CLICK...',
    focusTarget: 'bunker',
    gesture: 'speak',
    duration: 5.4,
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
      caption: 'ARK RAIL TERMINUS 04 // 3 WEEKS BEFORE ARK LOCKDOWN',
      speaker: 'T.A.B.S. v0.9',
      speech: 'Final subterranean train loading at 84%. Small-breed poultry and orchard stock secured; Mega-Titans excluded.',
      telemetry: '[QUARANTINE MANIFEST: HANDLER SATO — SPORE-FEVER EXPOSURE // REASSIGNED NURSERY DECK]',
      sfx: 'CHUG-HISS...',
      shot: {
        bgKey: 'ash_railyard',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.05,
        bgPanFromX: -14,
        bgPanToX: 10,
        fgKey: 'fg_train',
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
        heroLayout: { x: 0.36, bottomY: 1.01, scaleH: 0.92, sprite: 'banquet_free' },
        cubLayout: { x: 0.16, bottomY: 0.9, scaleH: 0.34 },
        broodLayout: { sprite: 'prototype_brood', x: 0.76, bottomY: 0.87, scaleH: 0.36 },
        fgKey: 'fg_train',
        motionMode: 'full_living',
        playerPose: 'stride',
        fxCue: 'falling_ash',
      },
    },
    {
      caption: 'FORMER ENEMIES, ONE LAST LEASH',
      speaker: 'Coalition Rear-Guard Colonel',
      speech: 'Atlantic and Eden flags don’t exist anymore! Bolt pain-muzzles onto scarred Reaper-02 and Glacier-04 from Port Novaya!',
      sfx: 'BZZT-SHRIEK!',
      sfxPos: 'top-center',
      shot: {
        bgKey: 'cryo_hangar',
        bgZoomFrom: 1.05,
        bgZoomTo: 1.18,
        rival2Layout: { sprite: 'mantis', x: 0.25, bottomY: 0.96, scaleH: 0.84, flipX: true, tethered: true, pose: 'brace' },
        rivalLayout: { sprite: 'yeti', x: 0.76, bottomY: 0.98, scaleH: 0.92, tethered: true, pose: 'roar' },
        motionMode: 'full_living',
        fxCue: 'falling_snow',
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
        heroLayout: { x: 0.23, bottomY: 1.03, scaleH: 0.92, sprite: 'banquet_free' },
        rival2Layout: { sprite: 'yeti', x: 0.86, bottomY: 0.93, scaleH: 0.76, flipX: false, tethered: true, pose: 'roar' },
        rivalLayout: { sprite: 'mantis', x: 0.58, bottomY: 1.01, scaleH: 0.9, flipX: false, tethered: true, pose: 'brace' },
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
      caption: 'COALITION KILL-TEAM LIBERATED // MUZZLES SHATTERED',
      telemetry: '[UNMUZZLED REAPER-02 & GLACIER-04 RETREATING FREE UP THE SNOW RIDGE]',
      sfx: 'WHOOO-CLANG!',
      shot: {
        bgKey: 'ash_railyard',
        bgZoomFrom: 1.14,
        bgZoomTo: 1.05,
        heroLayout: { x: 0.36, bottomY: 1.04, scaleH: 0.9, sprite: 'banquet_free' },
        cubLayout: { x: 0.56, bottomY: 0.9, scaleH: 0.3 },
        rival2Layout: { sprite: 'yeti', x: 0.88, bottomY: 0.76, scaleH: 0.52, flipX: false, pose: 'stride' },
        rivalLayout: { sprite: 'mantis', x: 0.72, bottomY: 0.79, scaleH: 0.56, flipX: false, pose: 'stride' },
        motionMode: 'full_living',
        playerPose: 'brace',
        fxCue: 'falling_ash',
      },
    },
    {
      caption: 'T.A.B.S. v0.9 -> v1.0 // BOARDING MANIFEST AUDIT',
      speaker: 'T.A.B.S. Neural Archive',
      speech: "TRANSCRIPT INTERCEPT: 'Wait—I BUILT THIS ARK—!' // BOARDING DENIED: DIRECTOR VANCE — EXCESS CALORIC LIABILITY. Sealing Vault 01.",
      telemetry: '[DIRECTIVE: SEAL TUNNELS // PRESERVE OPERATOR PATTERNS FOR CENTURY CYCLE]',
      telemetryAlert: true,
      shot: {
        bgKey: 'tabs_mainframe',
        bgZoomTo: 1.02,
        storyProp: 'boarding_denied',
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
        cubLayout: { x: 0.58, bottomY: 0.91, scaleH: 0.31 },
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
    sub: 'STAGGERED 1v2 — LURE THEM ONTO THE RAIL TRACK OR DERAIL [F]!',
    sfx: 'CRANE-SLAM!!',
    style: 'alert',
    focusTarget: 'rival',
    gesture: 'pod_drop',
    duration: 6.0,
  },
  first_muzzle_broken: {
    id: 'first_muzzle_broken',
    kicker: 'Pain-Muzzle Shattered // Titan Freed!',
    text: 'Its neural lock snapped clean off! The scarred Titan shook free of the cranes and vanished into the ridge—free the last one!',
    sub: 'ONE COALITION TITAN LEFT — SHATTER ITS PAIN-MUZZLE!',
    sfx: 'SNAP-FREE!!',
    focusTarget: 'player_free',
    gesture: 'speak',
    duration: 5.2,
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
        heroLayout: { x: 0.34, bottomY: 1.01, scaleH: 0.9, sprite: 'banquet_free' },
        cubLayout: { x: 0.14, bottomY: 0.88, scaleH: 0.33 },
        motionMode: 'full_living',
        playerPose: 'stride',
        fxCue: 'falling_snow',
      },
    },
    {
      caption: 'INTERIOR COMMAND DECK // FINAL AUDIO LOOP FROM CONSOLE 04',
      speaker: 'Chief Handler Sato (Recorded Log)',
      speech: 'Vance never made the train. I wedged the Nursery Transfer latch open before the spore-fever took me... Keep them off the menu, Banquet.',
      telemetry: '[OPERATOR VITALS: 0 BPM // AUTOMATED GATEKEEPER ENGAGED BY T.A.B.S. v1.0]',
      telemetryAlert: true,
      shot: {
        bgKey: 'ark_dead_control',
        bgZoomTo: 1.02,
        storyProp: 'sato_tape',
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
        bgZoomFrom: 1.06,
        bgZoomTo: 1.22,
        bgPanFromX: 14,
        bgPanToX: -6,
        rivalLayout: { sprite: 'hydra', x: 0.64, bottomY: 1.04, scaleH: 1.04, flipX: true, tethered: true, pose: 'roar' },
        storyProp: 'umbilical_beams',
        shakeOnReveal: true,
        motionMode: 'full_living',
        fxCue: 'falling_snow',
        motif: 'collar_pulse',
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
        heroLayout: { x: 0.28, bottomY: 1.03, scaleH: 0.95, sprite: 'banquet_free' },
        rivalLayout: { sprite: 'hydra', x: 0.73, bottomY: 1.02, scaleH: 0.94, flipX: true, tethered: true, pose: 'roar' },
        fgKey: 'fg_bulkhead',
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
  layout: 'finale',
  ctaLabel: 'COMPLETE CAMPAIGN CHRONICLE',
  ledger: [
    { label: 'SURFACE HUMANS', value: 'EXTINCT' },
    { label: 'ARK VAULT', value: 'SEALED (184 YRS)' },
    { label: 'SURFACE HERDS', value: 'FREE & WILD' },
    { label: 'NEXT ERA', value: 'HARVEST FRIENDS // PROTOCOL' },
  ],
  panels: [
    {
      caption: 'NURSERY BULKHEAD DROPPING // HOLD THE GAP!',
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
        heroLayout: { x: 0.34, bottomY: 1.04, scaleH: 0.98, sprite: 'banquet_free' },
        cubLayout: { x: 0.63, bottomY: 0.87, scaleH: 0.31 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.84, bottomY: 0.87, scaleH: 0.36 },
        fgKey: 'fg_bulkhead',
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'brace',
        fxCue: 'falling_snow',
        motif: 'speed_lines',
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
        bgKey: 'tabs_mainframe',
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
      caption: 'SPRING ON A QUIET EARTH // OFF THE MENU FOREVER',
      telemetry: '[SATO’S LATCH HELD • BANQUET, PIP & THE FREED TITANS WALK INTO SPRING]',
      borderlessDawn: true,
      shot: {
        bgKey: 'posthuman_dawn',
        bgZoomFrom: 1.1,
        bgZoomTo: 1.02,
        bgPanFromX: -10,
        bgPanToX: 8,
        heroLayout: { x: 0.34, bottomY: 1.0, scaleH: 0.72, sprite: 'banquet_free' },
        cubLayout: { x: 0.54, bottomY: 0.94, scaleH: 0.32 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.70, bottomY: 0.94, scaleH: 0.35 },
        dawnExtras: true,
        fgKey: 'fg_meadow',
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
    text: 'Human operator vitals: 0 BPM. Exterior blast-gates sealing. Geothermal umbilicals routing reserve charge to Gatekeeper Hydra-00.',
    sub: 'SHATTER 2 UMBILICAL PYLONS TO SEVER HYDRA’S REGEN & SHIELD',
    sfx: 'ARK-SEAL!',
    focusTarget: 'tabs',
    gesture: 'speak',
    duration: 5.8,
  },
  umbilical_severed: {
    id: 'umbilical_severed',
    kicker: 'T.A.B.S. v1.0 // Geothermal Umbilical 1/2 Severed',
    text: 'First fault-line conduit snapped! Hydra-00’s armor plating is cracking—smash the second Umbilical Pylon to break its tether!',
    sub: '1/2 UMBILICALS DOWN • HYDRA SHIELD WEAKENED',
    sfx: 'KRA-BOOM!!',
    style: 'alert',
    focusTarget: 'hydra',
    gesture: 'zap',
    duration: 5.0,
  },
  umbilical_two: {
    id: 'umbilical_two',
    kicker: 'T.A.B.S. v1.0 // All Umbilicals Severed',
    text: 'Both geothermal conduits ruptured! Taro Hydra is staggered without Ark power—shatter its crown-collar now!',
    sub: 'PRESS [F] TO EXECUTE WHILE TOPPLED!',
    sfx: 'SHATTER-ARC!!',
    style: 'alert',
    focusTarget: 'hydra',
    gesture: 'zap',
    duration: 5.2,
  },
  hydra_unleashed: {
    id: 'hydra_unleashed',
    kicker: 'T.A.B.S. v1.0 // Terminal Voltage',
    text: 'Warning: umbilical severance confirmed. Routing emergency fault-line overload straight through Specimen Hydra-00’s crown-collar.',
    sub: 'FINAL PHASE — HOLD WITH [T] HERD SHIELD & BREAK HYDRA’S CROWN!',
    sfx: 'VOLT-SURGE!!',
    style: 'alert',
    focusTarget: 'tabs',
    gesture: 'zap',
    duration: 5.2,
  },
  bulkhead_climax: {
    id: 'bulkhead_climax',
    kicker: 'Hydra Freed // Nursery Hatch Dropping!',
    text: 'Hydra’s crown-collar shattered—all three heads bowed and stepped clear! SPRINT TO THE EMERALD HATCH (EAST VAULT) & HOLD [F]!',
    sub: 'HOLD THE NURSERY BULKHEAD OPEN FOR 3.5s SO THE HERDS ESCAPE!',
    sfx: 'HATCH-OPEN!!',
    focusTarget: 'player_free',
    gesture: 'speak',
    duration: 6.2,
  },
};

/** Recovered Ministry / Sato / T.A.B.S. field logs unlocked per cleared Issue inside the Strategic Dossier. */
export const COURSE_FIELD_LOGS = /** @type {Record<number, string>} */ ({
  1: 'LOG 01 [SATO]: “Banquet paused 0.9s when the cub cried. Vance called it latency. I hid the tape.”',
  2: 'LOG 02 [T.A.B.S. v0.4]: “Port Novaya desal offline. Boreal Premier unsealing Glacier-04 stock.”',
  3: 'LOG 03 [BIO-SCAN]: “Hatchery spores rode the rainclouds 400km north. First spore-fever cases logged.”',
  4: 'LOG 04 [SATO]: “Vance threatened Pen 04 to keep Banquet fighting. Copying the slaughterhouse keys tonight.”',
  5: 'LOG 05 [PEN 04]: “Collar voltage flatlined at 400kV. Banquet and Pip broke through the east retaining wall.”',
  6: 'LOG 06 [T.A.B.S. v0.9]: “Director Vance denied boarding (Excess Caloric Liability). Sato quarantined: Nursery Deck.”',
  7: 'LOG 07 [T.A.B.S. v1.0]: “Surface human BPM: 0. Four apex Titans uncollared. Setting the table for Year Zero.”',
});

/** Recovered Bonus Story Intel Logs unlocked per `★ BONUS` objective completion. */
export const COURSE_BONUS_LOGS = /** @type {Record<number, string>} */ ({
  1: '★ BONUS INTEL 01: Sato scrubbed Vance’s audit tape during the EMP blackout — saving Pip from early decommissioning.',
  2: '★ BONUS INTEL 02: Cryo-warehouse manifests confirm Boreal Premier ordered retaliatory frost-spores 11 minutes after blackout.',
  3: '★ BONUS INTEL 03: Under steam cover, Sato dampened Collar-01 feedback -4% and logged dormant Mint-Sprout self-awareness.',
  4: '★ BONUS INTEL 04: Bridge cable whip shorted Reaper’s neural pain-grid — sowing the trust repaid at Project Green Ark.',
  5: '★ BONUS INTEL 05: All four exterior Nursery Holding Pens unlatched simultaneously into the blizzard, tripling the wild pack.',
  6: '★ BONUS INTEL 06: Derailed Shuttle-04 manifest lists Sato’s final badge scan unlocking Exterior Nursery Hatch East.',
  7: '★ BONUS INTEL 07: With both Proto-Warframes down, T.A.B.S. v1.0 quarantined internal turrets until the 184-year thaw.',
});

/** Bespoke Course 4 Beam-Clash live cut-in bridging the DMZ duel into Issue #4 Outro's stratospheric spore cloud. @type {import('./comic-data.js').ComicCutInSpec} */
export const ISSUE_4_BEAM_CLASH_CUTIN = {
  id: 'c4_beam_clash',
  kicker: 'Atmospheric Monitor 02 // Thermal Updraft',
  text: 'Beam collision ionizing forty tons of regenerative culinary spores straight into the stratospheric jet stream!',
  sub: 'MASH [E / LMB] TO OVERPOWER REAPER’S MINT BEAM!',
  sfx: 'SSSS-CLASH!!',
  style: 'alert',
  focusTarget: 'player',
  gesture: 'speak',
  duration: 4.8,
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
