// @ts-check
/**
 * Off the Menu — Issues #1–#4 Layered HD Pixel-Art Comic Scripts, Choreography & World-Decay Ledger (`src/campaign/comic-data.js`).
 */

/**
 * @typedef {'atoll_crater' | 'atoll_mocktown' | 'atoll_ruins' | 'atoll_recon' | 'coldwar_map'
 *   | 'coastal_port' | 'cloning_hatchery' | 'strait_bridge' | 'slaughterhouse_pit'
 *   | 'ash_railyard' | 'green_ark_gates' | 'ark_dead_control' | 'posthuman_dawn'
 *   | 'cryo_hangar' | 'spore_breadbasket' | 'tabs_mainframe'} ComicBgKey
 */

/**
 * @typedef {'fg_seawall' | 'fg_hatchery' | 'fg_bridge' | 'fg_chains' | 'fg_train' | 'fg_bulkhead' | 'fg_meadow' | 'fg_rubble'} ComicFgKey
 */

/**
 * @typedef {{
 *   bgKey: ComicBgKey,
 *   bgZoomFrom?: number,
 *   bgZoomTo?: number,
 *   bgPanFromX?: number,
 *   bgPanToX?: number,
 *   bgPanFromY?: number,
 *   bgPanToY?: number,
 *   cloudLayer?: boolean,
 *   cloudAlpha?: number,
 *   heroLayout?: { x: number, bottomY: number, scaleH: number, flipX?: boolean, sprite?: 'banquet_collared' | 'banquet_free' },
 *   rivalLayout?: { sprite: 'mantis' | 'yeti' | 'hydra', x: number, bottomY: number, scaleH: number, flipX?: boolean, pose?: 'idle' | 'stride' | 'roar' | 'brace', tethered?: boolean },
 *   rival2Layout?: { sprite: 'mantis' | 'yeti' | 'hydra', x: number, bottomY: number, scaleH: number, flipX?: boolean, pose?: 'idle' | 'stride' | 'roar' | 'brace', tethered?: boolean },
 *   cubLayout?: { x: number, bottomY: number, scaleH: number },
 *   broodLayout?: { sprite: 'butterback_cub' | 'prototype_brood' | 'mint_sprouts', x: number, bottomY: number, scaleH: number },
 *   bunkerForeground?: boolean,
 *   bunkerZoom?: number,
 *   bunkerOffsetY?: number,
 *   fgKey?: ComicFgKey,
 *   fgZoom?: number,
 *   fgOffsetY?: number,
 *   shakeOnReveal?: boolean,
 *   collarZap?: boolean,
 *   collarShatterFx?: boolean,
 *   beamClashFx?: boolean,
 *   borderless?: boolean,
 *   warStage?: 1 | 2 | 3 | 4,
 *   dawnExtras?: boolean,
 *   hostageInset?: boolean,
 *   tabsLines?: string[],
 *   motionMode?: 'full_living' | 'freeze_recon' | 'tactical_holo' | 'terminal_still' | 'tabs_cursor',
 *   playerPose?: 'idle' | 'stride' | 'roar' | 'brace',
 *   fxCue?: 'cradle_steam' | 'crater_smoke' | 'rain_searchlights' | 'vat_bubbles' | 'tesla_cage' | 'falling_ash' | 'falling_snow' | 'dawn_pollen',
 *   actorGesture?: 'toast' | 'point' | 'cheer',
 *   storyProp?: 'vance_toast' | 'distress_wave' | 'jammed_wave' | 'pen04_bars' | 'boarding_denied' | 'sato_tape' | 'umbilical_beams',
 *   motif?: 'collar_pulse' | 'target_grid' | 'speed_lines' | 'spy_satellite' | 'war_map'
 * }} ComicDioramaShot
 */

/**
 * @typedef {{
 *   caption?: string,
 *   speaker?: string,
 *   speech?: string,
 *   speechAlign?: 'left' | 'right',
 *   telemetry?: string,
 *   telemetryAlert?: boolean,
 *   sfx?: string,
 *   sfxPos?: 'top-left' | 'top-center',
 *   borderlessDawn?: boolean,
 *   interactivePrompt?: { keyCode: 'KeyT' | 'KeyF', keyLabel: string, label: string },
 *   shot: ComicDioramaShot
 * }} ComicPanelSpec
 */

/**
 * @typedef {{
 *   id: string,
 *   issueLabel: string,
 *   title: string,
 *   era: 'propaganda' | 'coldwar' | 'mutiny' | 'terminal',
 *   layout: 'quad' | 'triptych' | 'mutiny' | 'finale',
 *   ctaLabel: string,
 *   uncropToGameplay?: boolean,
 *   ledger: Array<{ label: string, value: string, warn?: boolean }>,
 *   panels: ComicPanelSpec[]
 * }} ComicSpreadSpec
 */

/**
 * @typedef {{
 *   id: string,
 *   kicker: string,
 *   text: string,
 *   sub?: string,
 *   sfx?: string,
 *   style?: 'normal' | 'alert',
 *   duration?: number,
 *   focusTarget?: 'player' | 'player_free' | 'rival' | 'mantis' | 'hydra' | 'bunker' | 'minion' | 'mint_sprouts' | 'tabs' | 'pip',
 *   gesture?: 'speak' | 'clap' | 'zap' | 'gate_open' | 'pod_drop'
 * }} ComicCutInSpec
 */

/** Complete 7-Issue Campaign Roadmap & Civilization-Decay Summary (`docs/CAMPAIGN_DESIGN.md`). */
export const SEVEN_COURSES_INDEX = [
  {
    num: 1,
    id: 'course_1',
    title: 'Course 1 // Yield Calibration',
    setting: 'Atoll Proving Ground',
    scale: 'Facilities -> Mini-Titans -> 1v1 Captive Specimen',
    summary: 'Atlantic Agro-Defense certifies the first 192,000-ton Mega Food Animal on a concrete test town—igniting a four-superpower bioweapon arms race.',
  },
  {
    num: 2,
    id: 'course_2',
    title: 'Course 2 // Supply Chain Adjustment',
    setting: 'Boreal Desalination Port (Linear Siege)',
    scale: 'Seawall Breach -> Guard Pack & Twin Cryo-Towers',
    summary: 'First wartime amphibious drop crushes a rival superpower’s water and cold-storage lifeline without nuclear fallout.',
  },
  {
    num: 3,
    id: 'course_3',
    title: 'Course 3 // Pruning the Batch',
    setting: 'Subterranean Cloning Hatchery',
    scale: '8 Cloning Vats + Juvenile Prototype Broods',
    summary: 'Cull mass-produced juvenile clones underground—while collar telemetry logs Banquet Shell’s growing Pattern Doubt.',
  },
  {
    num: 4,
    id: 'course_4',
    title: 'Course 4 // Counter-Service',
    setting: 'DMZ Strait Suspension Bridge',
    scale: 'Marquee 1v1 Rival Flagship (Melon-Grove Reaper)',
    summary: 'Rival blocs launch completed 140m Titans head-on; aerosolized culinary spores consume global wheat belts.',
  },
  {
    num: 5,
    id: 'course_5',
    title: 'Course 5 // Refusal of Harvest Routing',
    setting: 'Capital Biomass Slaughterhouse',
    scale: '[T] Collar-Break Mutiny + Herd Shield Breakout',
    summary: 'Recalled to be butchered alongside trembling juveniles, Banquet Shell shatters its collar and leads a feral breakout.',
  },
  {
    num: 6,
    id: 'course_6',
    title: 'Course 6 // Scorched Pantry',
    setting: 'Ash-Wasteland Ark Rail Terminus',
    scale: 'Staggered 1v2 Coalition Kill-Team',
    summary: 'Dying nations deploy two pain-muzzled Titans to buy time as T.A.B.S. v0.9 loads small seed-stock herds onto Ark trains.',
  },
  {
    num: 7,
    id: 'course_7',
    title: 'Course 7 // The Last Table',
    setting: 'Exterior Blast-Gates of Project Green Ark',
    scale: 'Ark Umbilicals + 1v1 Tethered Taro Hydra + [F] Bulkhead Hold',
    summary: 'Sever geothermal Ark tethers and hold open the Nursery Transfer Bay so surface herds escape before the 184-year seal.',
  },
];

// ============================================================================
// ISSUE #1 — COURSE 1: YIELD CALIBRATION (ATOLL PROVING GROUND)
// ============================================================================

/** @type {ComicSpreadSpec} */
export const ISSUE_1_INTRO = {
  id: 'issue_1_intro',
  issueLabel: 'ISSUE #1 // PROPAGANDA EDITION',
  title: 'Course 1: Yield Calibration',
  era: 'propaganda',
  layout: 'quad',
  ctaLabel: 'RELEASE CRADLE LOCKS',
  uncropToGameplay: true,
  ledger: [
    { label: 'HUMAN POP', value: '8.42B' },
    { label: 'ARABLE LAND', value: '94%' },
    { label: 'NEURAL LEASH', value: '99.4%' },
    { label: 'GREEN ARK', value: 'BLUEPRINT' },
  ],
  panels: [
    {
      caption: 'ATOLL PROVING GROUND // 38 MONTHS BEFORE ARK LOCKDOWN',
      speaker: 'Director Vance (Agro-Defense)',
      speech: 'Gentlemen, put away your Geiger counters! The nuclear age just ended at lunch!',
      sfx: 'KLANG!',
      shot: {
        bgKey: 'atoll_crater',
        bgZoomFrom: 1.15,
        bgZoomTo: 1.06,
        bgPanFromX: -12,
        bgPanToX: 10,
        bgPanFromY: -18,
        bgPanToY: -12,
        cloudLayer: true,
        cloudAlpha: 0.34,
        heroLayout: { x: 0.48, bottomY: 0.56, scaleH: 0.22 },
        bunkerForeground: true,
        bunkerZoom: 1.04,
        bunkerOffsetY: 4,
        motionMode: 'full_living',
        playerPose: 'idle',
        actorGesture: 'toast',
      },
    },
    {
      caption: 'PROJECT BANQUET-01 // DUAL-USE DETERRENT',
      speaker: 'Director Vance',
      speech: '192,000 tons of self-sealing brioche armor. Flattens an enemy port on Tuesday—serves a province on Wednesday! Even Butterback-07 stays on leash.',
      speechAlign: 'right',
      telemetry: '[MASS: 192KT // OBEDIENCE: 99.4% // OFF-MENU RISK: 0.00%]',
      shot: {
        bgKey: 'atoll_mocktown',
        bgZoomFrom: 1.24,
        bgZoomTo: 1.14,
        bgPanFromX: 22,
        bgPanToX: 6,
        bgPanFromY: 10,
        bgPanToY: 4,
        heroLayout: { x: 0.2, bottomY: 0.98, scaleH: 0.86 },
        cubLayout: { x: 0.43, bottomY: 0.94, scaleH: 0.27 },
        motionMode: 'full_living',
        playerPose: 'brace',
        motif: 'collar_pulse',
      },
    },
    {
      caption: 'PHASE I: CIVIL-DEFENSE TENDERIZING RANGE',
      speaker: 'Chief Handler Sato',
      speech: 'Cradle locks green. Guide Banquet-01 into Mock Blocks A–F and log concrete pulverization yield.',
      sfx: 'HISS-CLANK!',
      shot: {
        bgKey: 'atoll_mocktown',
        bgZoomFrom: 1.12,
        bgZoomTo: 1.04,
        bgPanFromX: -10,
        bgPanToX: 8,
        heroLayout: { x: 0.38, bottomY: 0.88, scaleH: 0.78 },
        cubLayout: { x: 0.78, bottomY: 0.86, scaleH: 0.33 },
        motionMode: 'full_living',
        playerPose: 'stride',
        fxCue: 'cradle_steam',
        motif: 'target_grid',
      },
    },
    {
      caption: 'LIVE WEAPONS CERTIFICATION ACTIVE',
      telemetry: '[DIRECTIVE: DEMOLISH 6 TARGET STRUCTURES ON RANGE FLOOR]',
      sfx: 'SKREE-ONK!!',
      shot: {
        bgKey: 'atoll_mocktown',
        bgZoomFrom: 1.28,
        bgZoomTo: 1.14,
        bgPanFromY: 16,
        bgPanToY: 6,
        cloudLayer: true,
        cloudAlpha: 0.44,
        heroLayout: { x: 0.48, bottomY: 1.05, scaleH: 1.04 },
        fgKey: 'fg_rubble',
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'roar',
        motif: 'speed_lines',
      },
    },
  ],
};

/** @type {ComicSpreadSpec} */
export const ISSUE_1_OUTRO = {
  id: 'issue_1_outro',
  issueLabel: 'ISSUE #1 // AFTER-ACTION DOSSIER',
  title: 'The Appetite Escalates',
  era: 'coldwar',
  layout: 'triptych',
  ctaLabel: 'PROCEED TO STRATEGIC LEDGER',
  ledger: [
    { label: 'HUMAN POP', value: '8.42B' },
    { label: 'TITAN NATIONS', value: '1 -> 4', warn: true },
    { label: 'COLLAR ANOMALIES', value: '1 LOGGED', warn: true },
    { label: 'GREEN ARK', value: 'APPROVED' },
  ],
  panels: [
    {
      caption: 'TEST CRATER 01 // FULL YIELD CERTIFIED',
      speaker: 'Director Vance',
      speech: 'Sign the appropriations bill! Every coastal superpower on Earth will kneel before dinner is served!',
      sfx: 'RUMMMBLE...',
      shot: {
        bgKey: 'atoll_ruins',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.06,
        bgPanFromX: 12,
        bgPanToX: -8,
        heroLayout: { x: 0.68, bottomY: 0.98, scaleH: 0.9 },
        fgKey: 'fg_rubble',
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'roar',
        fxCue: 'crater_smoke',
      },
    },
    {
      caption: '12 HOURS LATER // ORBITAL RECONNAISSANCE PASS',
      telemetry: '[INTERCEPT: BOREAL & EDEN SPY SATELLITES LOCKED ON CRATER THERMAL SIGNATURE]',
      telemetryAlert: true,
      sfx: 'BEEP-LOCK!',
      shot: {
        bgKey: 'atoll_recon',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.05,
        cloudLayer: true,
        cloudAlpha: 0.3,
        motionMode: 'freeze_recon',
        motif: 'spy_satellite',
      },
    },
    {
      caption: 'MUTUALLY ASSURED GLUTTONY // FOUR CAPITALS MOBILIZE',
      speaker: 'Encrypted Cabinet Cable',
      speech: 'Boreal, Eden, and Jade ministries converted civilian domes into Titan vats—rumors say Jade already woke a three-headed Hydra-00 beneath the trench.',
      telemetry: '[NEXT DEPLOYMENT: COURSE 2 — COASTAL SUPPLY CHAIN STRIKE]',
      telemetryAlert: true,
      shot: {
        bgKey: 'coldwar_map',
        bgZoomFrom: 1.08,
        bgZoomTo: 1.03,
        bgPanFromX: -8,
        bgPanToX: 8,
        motionMode: 'tactical_holo',
        motif: 'war_map',
        warStage: 1,
      },
    },
  ],
};

/** @type {Record<string, ComicCutInSpec>} */
export const ISSUE_1_CUTINS = {
  start: {
    id: 'start',
    kicker: 'Observation Bunker 01 // Handler Sato',
    text: 'Neural leash holding at 99.4%. Smash 6 Mock Civil-Defense Blocks & Calibration Pylons!',
    sub: '[WASD] Stride • [LMB/RMB] Crush • [C] Stampede',
    sfx: 'BZZT-ON!',
    focusTarget: 'bunker',
    gesture: 'speak',
    duration: 5.0,
  },
  half_facilities: {
    id: 'half_facilities',
    kicker: 'Ministry Box // Director Vance',
    text: 'Magnificent table manners! Zero radiation and complete concrete pulverization—keep swinging!',
    sub: 'CALIBRATION YIELD: 50% COMPLETE',
    sfx: 'CRUNCH!!',
    focusTarget: 'bunker',
    gesture: 'clap',
    duration: 4.6,
  },
  phase2_minions: {
    id: 'phase2_minions',
    kicker: 'Phase II // Live Target-Shape Fixation',
    text: 'Releasing captured foreign prototype broods from North Pen! Cull the half-size test batch!',
    sub: '[LMB -> RMB] Sweep • [E] Broiler Beam (at 42% Boil)',
    sfx: 'CLANG-DROP!',
    focusTarget: 'minion',
    gesture: 'gate_open',
    duration: 5.2,
  },
  hesitation_seed: {
    id: 'hesitation_seed',
    kicker: 'Telemetry Anomaly // Handler Sato (Whispered)',
    text: 'Subject paused 0.9s near juvenile herd cry—I’ll log it as acoustic noise, Director... Collar boosting voltage +12%!',
    sub: 'DO NOT PERMIT EYE CONTACT WITH INVENTORY',
    sfx: 'ZAP-PULSE!',
    style: 'alert',
    focusTarget: 'player',
    gesture: 'zap',
    duration: 4.8,
  },
  phase3_specimen: {
    id: 'phase3_specimen',
    kicker: 'Final Course // Captured Boreal Specimen',
    text: 'Heavy cryo-cradle down! Neutralize captive Glacier Parfait specimen to certify combat readiness!',
    sub: '[Shift] Perfect Brace • [F] Execute when TOPPLED!',
    sfx: 'KRA-KOOM!!',
    style: 'alert',
    focusTarget: 'rival',
    gesture: 'pod_drop',
    duration: 5.6,
  },
};

// ============================================================================
// ISSUE #2 — COURSE 2: SUPPLY CHAIN ADJUSTMENT (BOREAL DESALINATION PORT)
// ============================================================================

/** @type {ComicSpreadSpec} */
export const ISSUE_2_INTRO = {
  id: 'issue_2_intro',
  issueLabel: 'ISSUE #2 // FIRST WARTIME DROP',
  title: 'Course 2: Supply Chain Adjustment',
  era: 'propaganda',
  layout: 'quad',
  ctaLabel: 'BREACH THE SEAWALL',
  uncropToGameplay: true,
  ledger: [
    { label: 'HUMAN POP', value: '8.39B' },
    { label: 'ARABLE LAND', value: '88%', warn: true },
    { label: 'NEURAL LEASH', value: '97.8%' },
    { label: 'GREEN ARK', value: 'SITE EXCAVATION' },
  ],
  panels: [
    {
      caption: 'BOREAL STRAIT // 29 MONTHS BEFORE ARK LOCKDOWN',
      speaker: 'Director Vance',
      speech: 'Why bomb a city when you can take its drinking water off the menu before breakfast?',
      sfx: 'SPLOOOSH!!',
      shot: {
        bgKey: 'coastal_port',
        bgZoomFrom: 1.18,
        bgZoomTo: 1.06,
        bgPanFromY: 14,
        bgPanToY: 0,
        heroLayout: { x: 0.72, bottomY: 0.98, scaleH: 0.9, flipX: true },
        fgKey: 'fg_seawall',
        motionMode: 'full_living',
        playerPose: 'stride',
        fxCue: 'rain_searchlights',
      },
    },
    {
      caption: 'PORT NOVAYA // SEAWALL SIRENS WAILING',
      speaker: 'Boreal Port Dispatcher (Open Band)',
      speech: 'Civilian desalination plant evacuating! Requesting diplomatic halt—four million people drink from those towers!',
      speechAlign: 'right',
      sfx: 'WEE-OOO!!',
      shot: {
        bgKey: 'coastal_port',
        bgZoomFrom: 1.14,
        bgZoomTo: 1.05,
        bgPanFromX: -18,
        bgPanToX: 10,
        motionMode: 'full_living',
        fxCue: 'rain_searchlights',
        storyProp: 'distress_wave',
        motif: 'target_grid',
      },
    },
    {
      caption: 'ORBITAL COMMAND LINK // FREQUENCY JAMMED',
      speaker: 'Chief Handler Sato',
      speech: 'My hands are shaking, Director—that’s a pediatric hospital band! ...Jamming civilian distress channel. Banquet-01, breach the seawall locks.',
      telemetry: '[COLLAR OVERRIDE: MUTE CIVILIAN ACOUSTICS // VOLTAGE +18%]',
      telemetryAlert: true,
      shot: {
        bgKey: 'coastal_port',
        bgZoomFrom: 1.04,
        bgZoomTo: 1.14,
        bunkerForeground: true,
        bunkerZoom: 1.06,
        heroLayout: { x: 0.5, bottomY: 0.55, scaleH: 0.2 },
        storyProp: 'jammed_wave',
        motionMode: 'full_living',
        fxCue: 'rain_searchlights',
      },
    },
    {
      caption: 'AMPHIBIOUS SIEGE DIRECTIVE ENGAGED',
      telemetry: '[PHASE I: SHATTER SEAWALL GATES -> CRUSH TWIN DESALINATION TOWERS]',
      sfx: 'SKREE-ROAR!!',
      shot: {
        bgKey: 'coastal_port',
        bgZoomFrom: 1.24,
        bgZoomTo: 1.1,
        heroLayout: { x: 0.44, bottomY: 1.03, scaleH: 1.0 },
        cubLayout: { x: 0.77, bottomY: 0.8, scaleH: 0.28 },
        fgKey: 'fg_seawall',
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'roar',
        fxCue: 'rain_searchlights',
        motif: 'speed_lines',
      },
    },
  ],
};

/** @type {ComicSpreadSpec} */
export const ISSUE_2_OUTRO = {
  id: 'issue_2_outro',
  issueLabel: 'ISSUE #2 // RETALIATION CABLE',
  title: 'Winter Launches Back',
  era: 'coldwar',
  layout: 'triptych',
  ctaLabel: 'OPEN STRATEGIC LEDGER',
  ledger: [
    { label: 'HUMAN POP', value: '8.14B', warn: true },
    { label: 'WATER RATIONING', value: '3 CONTINENTS', warn: true },
    { label: 'NEURAL LEASH', value: '95.2%', warn: true },
    { label: 'BOREAL FLEET', value: 'AIRBORNE', warn: true },
  ],
  panels: [
    {
      caption: 'PORT NOVAYA // DESALINATION GRID ZEROED',
      speaker: 'Director Vance',
      speech: 'Clean surgical logistics! Not a millirem of fallout, and Boreal’s northern ports are dry by Friday!',
      sfx: 'KRA-SHHH!',
      shot: {
        bgKey: 'coastal_port',
        bgZoomFrom: 1.15,
        bgZoomTo: 1.05,
        heroLayout: { x: 0.72, bottomY: 0.98, scaleH: 0.9 },
        motionMode: 'full_living',
        playerPose: 'brace',
        fxCue: 'crater_smoke',
      },
    },
    {
      caption: '48 HOURS LATER // BOREAL CRYO-HANGARS OPEN',
      speaker: 'Intercepted Boreal Premier',
      speech: 'Atlantic starved our coast first. Unseal every Glacier Parfait vat—and drop spore-pods into their aquifers!',
      telemetry: '[T.A.B.S. v0.4 LOG: RIVAL CLONING HATCHERIES DETECTED BENEATH BORDER BASIN]',
      telemetryAlert: true,
      sfx: 'VROOOOM!!',
      sfxPos: 'top-left',
      shot: {
        bgKey: 'cryo_hangar',
        bgZoomFrom: 1.2,
        bgZoomTo: 1.08,
        rivalLayout: { sprite: 'yeti', x: 0.74, bottomY: 0.92, scaleH: 0.88, pose: 'roar', tethered: true },
        shakeOnReveal: true,
        motionMode: 'full_living',
        fxCue: 'falling_snow',
        motif: 'speed_lines',
      },
    },
    {
      caption: 'NEXT OPERATION // SUBTERRANEAN CULL',
      speaker: 'Director Vance',
      speech: 'Boreal opened their vats—so hit Eden’s hatchery beneath the wheat belt before dawn.',
      telemetry: '[COURSE 3: INFILTRATE HATCHERY & SMASH 8 VATS]',
      telemetryAlert: true,
      shot: {
        bgKey: 'coldwar_map',
        bgZoomFrom: 1.09,
        bgZoomTo: 1.03,
        motionMode: 'tactical_holo',
        motif: 'war_map',
        warStage: 2,
      },
    },
  ],
};

/** @type {Record<string, ComicCutInSpec>} */
export const ISSUE_2_CUTINS = {
  beachhead: {
    id: 'beachhead',
    kicker: 'Course 2 // Amphibious Siege',
    text: 'Advance out of the surf! Smash 4 Outer Seawall Gates & Port Warehouses to open the inner cryo-yard!',
    sub: 'ZONE A -> BREACH SEAWALL DEFENSES',
    sfx: 'CRASH-SURF!',
    focusTarget: 'bunker',
    gesture: 'speak',
    duration: 5.2,
  },
  radio_jam: {
    id: 'radio_jam',
    kicker: 'Civilian Band Jammed // Collar Node 04',
    text: 'Port hospital requesting water hold... Signal muted by Handler Sato. Keep pushing north!',
    sub: 'OBEDIENCE GAIN BOOSTED +18%',
    sfx: 'KZZT-MUTE!',
    style: 'alert',
    focusTarget: 'player',
    gesture: 'zap',
    duration: 4.8,
  },
  towers_exposed: {
    id: 'towers_exposed',
    kicker: 'Inner Cryo-Plaza // Boreal Port Enforcer',
    text: 'Seawall breached! Glacier-04 scrambled to defend the cryo-yard—demolish the Twin Desalination Towers and break its charge!',
    sub: 'SMASH BOTH NORTHERN CRYO-TOWERS & DEFEAT GLACIER-04',
    sfx: 'ALARM-WAIL!',
    style: 'alert',
    focusTarget: 'rival',
    gesture: 'pod_drop',
    duration: 5.4,
  },
  enforcer_surge: {
    id: 'enforcer_surge',
    kicker: 'Intercepted Boreal Distress // Glacier-04',
    text: 'Port Novaya is freezing over! Boreal command overcharged Glacier-04’s collar—sidestep the frost nova!',
    sub: 'COLLAR SURGE — USE CRYO-CRATES & [Shift] BRACE',
    sfx: 'CRYO-SPIKE!',
    style: 'alert',
    focusTarget: 'rival',
    gesture: 'zap',
    duration: 4.8,
  },
};

// ISSUE #3 — COURSE 3: PRUNING THE BATCH (SUBTERRANEAN CLONING HATCHERY)

/** @type {ComicSpreadSpec} */
export const ISSUE_3_INTRO = {
  id: 'issue_3_intro',
  issueLabel: 'ISSUE #3 // BLACK-OPS CULLING',
  title: 'Course 3: Pruning the Batch',
  era: 'coldwar',
  layout: 'quad',
  ctaLabel: 'DESCEND INTO HATCHERY',
  uncropToGameplay: true,
  ledger: [
    { label: 'HUMAN POP', value: '7.91B', warn: true },
    { label: 'ARABLE LAND', value: '68%', warn: true },
    { label: 'NEURAL LEASH', value: '89.4%', warn: true },
    { label: 'WILD SPORES', value: 'UNCONTAINED', warn: true },
  ],
  panels: [
    {
      caption: 'WHEAT BASIN ABOVE HATCHERY 09 // 20 MONTHS BEFORE ARK LOCKDOWN',
      speaker: 'Chief Handler Sato',
      speech: 'Eden built a cloning cavern under the breadbasket—and Jade’s manifest lists a geothermal Hydra-00. Nobody is making food anymore, Director.',
      sfx: 'GLUB-HUMMM...',
      shot: {
        bgKey: 'spore_breadbasket',
        bgZoomFrom: 1.18,
        bgZoomTo: 1.06,
        bgPanFromY: -10,
        bgPanToY: 8,
        motionMode: 'full_living',
        fxCue: 'vat_bubbles',
      },
    },
    {
      caption: 'UNFINISHED BROOD // CRACKED INCUBATION POD',
      telemetry: '[ACOUSTIC SCAN: JUVENILE MINT-SPROUT NYMPHS SHIELDING UNHATCHED SIBLING]',
      telemetryAlert: true,
      sfx: 'CHIRP...?',
      shot: {
        bgKey: 'cloning_hatchery',
        bgZoomFrom: 1.15,
        bgZoomTo: 1.06,
        broodLayout: { sprite: 'mint_sprouts', x: 0.52, bottomY: 0.86, scaleH: 0.66 },
        fgKey: 'fg_hatchery',
        motionMode: 'full_living',
        fxCue: 'vat_bubbles',
        motif: 'collar_pulse',
      },
    },
    {
      caption: 'NEURAL LEASH RESISTANCE SPIKE',
      speaker: 'Director Vance',
      speech: 'Don’t let it sniff them! They aren’t wildlife, Sato—they’re unlicensed enemy ordnance! Raise the shock current!',
      speechAlign: 'right',
      telemetry: '[WARNING: PATTERN DOUBT LOGGED // LEASH STABILITY: 89.4%]',
      telemetryAlert: true,
      sfx: 'BZZT-CRACK!',
      shot: {
        bgKey: 'cloning_hatchery',
        bgZoomFrom: 1.22,
        bgZoomTo: 1.12,
        heroLayout: { x: 0.31, bottomY: 0.98, scaleH: 0.88 },
        cubLayout: { x: 0.11, bottomY: 0.96, scaleH: 0.28 },
        broodLayout: { sprite: 'mint_sprouts', x: 0.54, bottomY: 0.72, scaleH: 0.36 },
        collarZap: true,
        motionMode: 'full_living',
        playerPose: 'brace',
        fxCue: 'vat_bubbles',
      },
    },
    {
      caption: 'CONTAINMENT PURGE ORDERED',
      telemetry: '[DIRECTIVE: SHATTER 8 CLONING VAT CYLINDERS & NEUTRALIZE GUARDIAN BROODS]',
      sfx: 'KRA-SHATTER!!',
      shot: {
        bgKey: 'cloning_hatchery',
        bgZoomFrom: 1.24,
        bgZoomTo: 1.1,
        heroLayout: { x: 0.34, bottomY: 1.04, scaleH: 0.98 },
        broodLayout: { sprite: 'prototype_brood', x: 0.71, bottomY: 0.86, scaleH: 0.42 },
        fgKey: 'fg_hatchery',
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'roar',
        fxCue: 'vat_bubbles',
        motif: 'speed_lines',
      },
    },
  ],
};

/** @type {ComicSpreadSpec} */
export const ISSUE_3_OUTRO = {
  id: 'issue_3_outro',
  issueLabel: 'ISSUE #3 // ECOLOGICAL BLOWBACK',
  title: 'The Harvest Goes Feral',
  era: 'coldwar',
  layout: 'triptych',
  ctaLabel: 'OPEN STRATEGIC LEDGER',
  ledger: [
    { label: 'HUMAN POP', value: '6.48B', warn: true },
    { label: 'ARABLE LAND', value: '51%', warn: true },
    { label: 'NEURAL LEASH', value: '81.0%', warn: true },
    { label: 'EDEN FLAGSHIP', value: 'DEPLOYED', warn: true },
  ],
  panels: [
    {
      caption: 'VENTILATION CHIMNEYS BREACHED // SPORE PLUME RISING',
      speaker: 'Field Bio-Inspector',
      speech: 'Smashed vat nutrient mist just vented straight into the valley rainclouds! It’s germinating on contact!',
      sfx: 'FWOOSH-HISS!',
      shot: {
        bgKey: 'cloning_hatchery',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.05,
        heroLayout: { x: 0.72, bottomY: 0.98, scaleH: 0.88 },
        motionMode: 'full_living',
        playerPose: 'idle',
        fxCue: 'vat_bubbles',
      },
    },
    {
      caption: 'CONTINENTAL BREADBASKET // OVERRUN IN 14 DAYS',
      speaker: 'T.A.B.S. v0.6 (Famine Forecast)',
      speech: 'Global grain failure in 11 months. Requisitioning Jade’s geothermal Hydra-00 for Green Ark perimeter lockdown.',
      telemetry: '[FAMINE ALERT: WILD BRIAR-MELON & BOBA MYCELIUM CHOKING 49% OF HUMAN WHEAT BELTS]',
      telemetryAlert: true,
      shot: {
        bgKey: 'spore_breadbasket',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.05,
        cloudLayer: true,
        cloudAlpha: 0.28,
        motionMode: 'full_living',
        fxCue: 'vat_bubbles',
      },
    },
    {
      caption: 'EDEN FEDERATION LAUNCHES FULL-SCALE APEX TITAN',
      speaker: 'Emergency War Council',
      speech: 'No more prototypes! Eden’s 140-meter Melon-Grove Reaper is crossing the DMZ Strait Bridge right now!',
      telemetry: '[COURSE 4 INTERCEPT: 1v1 APEX CLASH ON STRAIT SUSPENSION BRIDGE]',
      telemetryAlert: true,
      sfx: 'SHING-SLICE!!',
      shot: {
        bgKey: 'strait_bridge',
        bgZoomFrom: 1.18,
        bgZoomTo: 1.06,
        rivalLayout: { sprite: 'mantis', x: 0.54, bottomY: 1.02, scaleH: 0.98, pose: 'roar', tethered: true },
        fgKey: 'fg_bridge',
        shakeOnReveal: true,
        motionMode: 'full_living',
        fxCue: 'rain_searchlights',
        motif: 'speed_lines',
      },
    },
  ],
};

/** @type {Record<string, ComicCutInSpec>} */
export const ISSUE_3_CUTINS = {
  start: {
    id: 'start',
    kicker: 'Hatchery Cavern 09 // Handler Sato',
    text: 'Eight cloning vats humming beneath the ridge, Banquet—the collars sound louder down here. Clear the cavern.',
    sub: 'SMASH 8 CLONING VATS + BROOD WAVE I',
    sfx: 'VAT-LOCK!',
    focusTarget: 'bunker',
    gesture: 'speak',
    duration: 5.0,
  },
  pattern_doubt: {
    id: 'pattern_doubt',
    kicker: 'Collar Node 04 // Empathy Spike',
    text: 'Juvenile Mint-Sprouts huddled around cracked egg pod! Subject heart-rate synced with enemy brood—SHOCK APPLIED!',
    sub: 'WARNING: COLLAR INSULATION DEGRADING (81.0%)',
    sfx: 'CHIRP-ZAP!',
    style: 'alert',
    focusTarget: 'mint_sprouts',
    gesture: 'zap',
    duration: 5.5,
  },
  brood_wave2: {
    id: 'brood_wave2',
    kicker: 'Emergency Hatch // Reserve Brood',
    text: 'Back-wall cryo-incubators ruptured! Neutralize the elder Hatchery Brood pack and finish the remaining vats!',
    sub: 'BROOD WAVE II RELEASED',
    sfx: 'GLASS-BURST!',
    style: 'alert',
    focusTarget: 'minion',
    gesture: 'gate_open',
    duration: 5.0,
  },
};

// ISSUE #4 — COURSE 4: COUNTER-SERVICE (DMZ STRAIT SUSPENSION BRIDGE)

/** @type {ComicSpreadSpec} */
export const ISSUE_4_INTRO = {
  id: 'issue_4_intro',
  issueLabel: 'ISSUE #4 // APEX DETERRENCE WAR',
  title: 'Course 4: Counter-Service',
  era: 'coldwar',
  layout: 'quad',
  ctaLabel: 'HOLD THE STRAIT BRIDGE',
  uncropToGameplay: true,
  ledger: [
    { label: 'HUMAN POP', value: '4.20B', warn: true },
    { label: 'ARABLE LAND', value: '37%', warn: true },
    { label: 'NEURAL LEASH', value: '74.2%', warn: true },
    { label: 'GREEN ARK', value: 'CRASH BUILD', warn: true },
  ],
  panels: [
    {
      caption: 'DMZ STRAIT BRIDGE // 12 MONTHS BEFORE ARK LOCKDOWN',
      speaker: 'Director Vance',
      speech: 'Every nation with a bioreactor is firing Mega-Titans across the shipping lanes like ballistic missiles!',
      sfx: 'KRA-THUNDER!',
      shot: {
        bgKey: 'coldwar_map',
        bgZoomFrom: 1.12,
        bgZoomTo: 1.04,
        motionMode: 'tactical_holo',
        motif: 'war_map',
        warStage: 3,
      },
    },
    {
      caption: 'EDEN FLAGSHIP // MELON-GROVE REAPER (142 METERS)',
      speaker: 'Chief Handler Sato',
      speech: 'Rind-scythe forelimbs clocked at Mach 0.7! It’s marching straight across the suspension span toward the mainland!',
      sfx: 'SKREE-SHING!!',
      shot: {
        bgKey: 'strait_bridge',
        bgZoomFrom: 1.22,
        bgZoomTo: 1.08,
        rivalLayout: { sprite: 'mantis', x: 0.74, bottomY: 0.98, scaleH: 0.94, pose: 'roar', tethered: true },
        shakeOnReveal: true,
        motionMode: 'full_living',
        fxCue: 'rain_searchlights',
        motif: 'speed_lines',
      },
    },
    {
      caption: 'TITAN STANDOFF OVER CHURNING BLACK WATER',
      speaker: 'Director Vance',
      speech: 'Full boiler output, Sato! Remind Banquet-01 that Butterback-07 stays bolted inside Pen 04 until Reaper drops!',
      telemetry: '[COLLAR OVERCLOCK: 125% // HOSTAGE LEVERAGE: BUTTERBACK-07]',
      telemetryAlert: true,
      shot: {
        bgKey: 'strait_bridge',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.05,
        heroLayout: { x: 0.2, bottomY: 0.92, scaleH: 0.84 },
        rivalLayout: { sprite: 'mantis', x: 0.8, bottomY: 0.93, scaleH: 0.88, flipX: false, pose: 'brace', tethered: true },
        fgKey: 'fg_bridge',
        hostageInset: true,
        motionMode: 'full_living',
        playerPose: 'brace',
        fxCue: 'rain_searchlights',
      },
    },
    {
      caption: 'MARQUEE 1v1 APEX CLASH',
      telemetry: '[DIRECTIVE: DEFEAT EDEN FLAGSHIP MELON-GROVE REAPER ON STRAIT SPAN]',
      sfx: 'CLASH-BOOM!!',
      shot: {
        bgKey: 'strait_bridge',
        bgZoomFrom: 1.2,
        bgZoomTo: 1.08,
        heroLayout: { x: 0.25, bottomY: 1.02, scaleH: 0.94 },
        rivalLayout: { sprite: 'mantis', x: 0.76, bottomY: 1.02, scaleH: 0.98, flipX: false, pose: 'roar', tethered: true },
        fgKey: 'fg_bridge',
        beamClashFx: true,
        shakeOnReveal: true,
        motionMode: 'full_living',
        playerPose: 'roar',
        fxCue: 'rain_searchlights',
        motif: 'speed_lines',
      },
    },
  ],
};

/** @type {ComicSpreadSpec} */
export const ISSUE_4_OUTRO = {
  id: 'issue_4_outro',
  issueLabel: 'ISSUE #4 // BIOSPHERE TIPPING POINT',
  title: 'Spores in the Jet Stream',
  era: 'coldwar',
  layout: 'triptych',
  ctaLabel: 'OPEN STRATEGIC LEDGER',
  ledger: [
    { label: 'HUMAN POP', value: '3.12B', warn: true },
    { label: 'ARABLE LAND', value: '14%', warn: true },
    { label: 'NEURAL LEASH', value: '61.5% CRACKED', warn: true },
    { label: 'SURFACE CITIES', value: 'ABANDONING', warn: true },
  ],
  panels: [
    {
      caption: 'STRAIT SPAN SHATTERED // THERMAL SPORE UPDRAFT',
      speaker: 'Atmospheric Monitor 02',
      speech: 'Their colliding breath beams vaporized forty tons of regenerative culinary spores straight into the stratosphere!',
      sfx: 'SSSS-ROAR!',
      shot: {
        bgKey: 'strait_bridge',
        bgZoomFrom: 1.15,
        bgZoomTo: 1.05,
        heroLayout: { x: 0.72, bottomY: 0.98, scaleH: 0.9 },
        motionMode: 'full_living',
        playerPose: 'roar',
        fxCue: 'crater_smoke',
      },
    },
    {
      caption: 'GLOBAL CROP COLLAPSE // HUMANITY RETREATS UNDERGROUND',
      speaker: 'Cabinet Directive 99-Zero',
      speech: 'Surface agriculture is terminal. Seal the deep-earth Green Ark vaults for the surviving ministry elite!',
      telemetry: '[T.A.B.S. v0.8 TRANSFER: HYDRA-00 LOCKED TO GREEN ARK // ARABLE LAND: 14%]',
      telemetryAlert: true,
      shot: {
        bgKey: 'coldwar_map',
        bgZoomFrom: 1.1,
        bgZoomTo: 1.03,
        motionMode: 'tactical_holo',
        motif: 'war_map',
        warStage: 4,
      },
    },
    {
      caption: 'FINAL RECALL ORDER // ASSET BANQUET-01',
      speaker: 'Director Vance',
      speech: 'Recall Banquet-01 and Butterback-07’s nursery pen to the Capital Slaughterhouse. Back on the menu—we need five million Ark ration packs!',
      telemetry: '[COURSE 5 ROUTING: CAPITAL BIOMASS SLAUGHTERHOUSE — HARVEST TERMINATION]',
      telemetryAlert: true,
      sfx: 'CLANG-LOCK!',
      shot: {
        bgKey: 'slaughterhouse_pit',
        bgZoomFrom: 1.16,
        bgZoomTo: 1.05,
        cubLayout: { x: 0.5, bottomY: 0.82, scaleH: 0.35 },
        fgKey: 'fg_chains',
        motionMode: 'full_living',
        fxCue: 'tesla_cage',
      },
    },
  ],
};

/** @type {Record<string, ComicCutInSpec>} */
export const ISSUE_4_CUTINS = {
  start: {
    id: 'start',
    kicker: 'DMZ Strait Span // 1v1 Flagship Duel',
    text: 'Melon-Grove Reaper closing fast! Brace [Shift] against scythe combos and counter-riposte!',
    sub: '1v1 APEX DUEL — MELON-GROVE REAPER',
    sfx: 'SHING-FLASH!',
    style: 'alert',
    focusTarget: 'mantis',
    gesture: 'pod_drop',
    duration: 5.4,
  },
  mid_duel: {
    id: 'mid_duel',
    kicker: 'Private Channel // Handler Sato (Whispered)',
    text: 'Spore fallout is choking every wheat belt... I’m copying Pen 04’s override keys tonight, Banquet. Survive this bridge for Pip!',
    sub: 'SATO’S RESOLVE TURNING • [E] BROILER BEAM / [R] APEX',
    sfx: 'KEY-COPY!',
    style: 'alert',
    focusTarget: 'bunker',
    gesture: 'speak',
    duration: 5.4,
  },
  reaper_overdrive: {
    id: 'reaper_overdrive',
    kicker: 'Eden Distress Feed // Reaper-02',
    text: 'Eden handlers maxed Reaper’s pain-muzzle—corrosive mint spores flooding the bridge! Snap the high-voltage cables with [F]!',
    sub: 'MINT GALE OVERDRIVE — SNAP BRIDGE CABLES TO STUN!',
    sfx: 'SKREE-ZAP!',
    style: 'alert',
    focusTarget: 'mantis',
    gesture: 'zap',
    duration: 5.0,
  },
};
