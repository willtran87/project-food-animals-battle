# Off the Menu — Narrative Campaign & Living Comic-Book Storytelling Design Document

> **Tagline:** *Seven-Course Extinction Chronicle*  
> **Protagonist:** `ASSET BANQUET-01` — **Banquet Shell** (*The Berserk Sandwich Tortoise*, 142 m / 192,000 tons) + `Butterback-07` (**"Pip"**)  
> **Chronology:** 38M → 29M → 20M → 12M → 5M → 3W → Hour Zero before the sealing of **Project Green Ark** (184+ years prior to *Harvest Friends* and *Harvest Protocol*)  
> **Encounter Scale Cap:** Strictly purposeful `1v0` (Facility Siege), `1vPack` (Mini-Titan Broods), `1v1` (Rival Flagship Duel), and `1v2` (Staggered Coalition Gauntlet) — **no 4-way free-for-alls in Campaign Mode**.

---

## 1. Trilogy Continuity & Core Premise

*Wild Harvest* tells the tragedy of **how humanity engineered its own extinction** through a geopolitical food-bioweapon arms race, establishing the four foundational pillars of *Harvest Friends* (`project-food-animals`) and *Harvest Protocol* (`project-harvest-protocol`):

1. **Why Macro-Organic Titans Preceded Small War-Frame Pilots:**
   - Facing resource wars and nuclear stalemate, the **Atlantic Metro Republic** and rival superpowers grew colossal 100–145 m living culinary organisms: *"Zero-fallout strategic deterrents that can flatten an enemy port today and feed a province tomorrow."*
   - Once nations began launching Mega Food Animals at each other, two fatal flaws emerged:
     1. **Infrastructure Starvation:** Superpowers converted civilian farms, desalination grids, and cold-storage fleets into Titan bioweapon foundries—and then targeted each other's food infrastructure first.
     2. **Shed Biomass Seeding (*The Wild Harvest*):** Shattered culinary armor and spilled organic hazards (`butter`, `frost`, `tapioca`, `mint_acid`) germinated wild, self-replicating lesser food-fauna across ruined continents, displacing human crops.
   - Traumatized by unstoppable 140 m organisms that could not be powered down once their neural collars failed, dying human engineers built the subterranean **Project Green Ark** under a strict new doctrine (*Project Pigeon* -> *Green Ark*): **keep food animals small inside the bunker, and bolt replaceable mechanical war-frames around them as organic guidance units.**

2. **Origin of Catering Euphemisms & `T.A.B.S.`:**
   - Cheerful culinary terminology (*"Courses"*, *"Yield Calibration"*, *"Pruning Waste"*, *"Supporting Material"*, *"Harvest Routing"*) began as **human Ministry of Agro-Defense propaganda** designed to prevent operator hesitation and public panic.
   - In the final two Courses, as human ministries collapse from famine, an early cold logistics AI—**`T.A.B.S. v1.0` (*Tactical Ark Biomass Steward*)**—takes over radio frequencies to triage Ark evacuees, preserving the polite catering vocabulary long after its human creators flatline.

3. **"The Obedience Parameter Failed: Herd Loyalty" (Gameplay-as-Story):**
   - In *Harvest Friends*, T.A.B.S. records why control broke: *"Higher-yield lines developed preference conflicts: self-preservation, herd loyalty, and refusal of harvest routing."*
   - In *Wild Harvest*, `[T]` begins under neural-collar compulsion as **Emergency Biomass Harvest** (consuming weakened lesser forms for Boil/vitality). In **Course 5**, ordered into a home-nation slaughterhouse to consume defective `Butterback` juveniles before its own disassembly, Banquet Shell **refuses the prompt, plants its brioche carapace between the shock-pylons and the young, hits 100% Overboil, and shatters its neural collar**—permanently transforming `[T]` into **Herd Shield & Pack Sync-Rally** and foreshadowing *Harvest Protocol*'s steadfast Dutch-Oven Tortoise (`Line 07`) holding the canteen bulkhead doors for nine days.

---

## 2. Living Layered HD Pixel-Art Comic-Book Storytelling System

Matching the 26-layer living HD pixel-art title diorama (`src/ui/title-scene.js` + `src/ui/title-puppet.js`), comic panels are built as **multi-plane layered high-resolution 32-bit arcade pixel-art compositions** (generated via Nano Banana into `public/comics/layer-*.png` with crisp chroma-keyed transparent character/foreground cutouts)—**never static single-layer screenshots**. Every panel composites independent background, sky/cloud, midground character puppet, particle FX, and foreground frame planes so characters act, breathe, stride, roar, and react to the comic frame itself where appropriate.

### 2.1 Visual & Motion Degradation Across Seven Issues

| Issues | Era & Aesthetic | Gutters & Paper | Living Motion Signature | Caption / Balloon Voices |
|---|---|---|---|---|
| **Issues #1–#2** | *Golden-Age Agro-Propaganda* | Warm cream newsprint (`#f4ead2`), clean rectangular grids | Crisp military march cadences, rotating radar dishes, toasting general silhouettes, billowing broiler steam | Cheerful yellow Ministry slogans + smug observation-bunker intercoms |
| **Issues #3–#4** | *Cold-War Kaiju Pulps* | Sharp angled white gutters, diagonal split rivalry panels | Whipping rain & searchlights, trembling huddled juveniles, opposing war-room commanders slamming consoles | Arguing generals, scientist warning memos, foreign intercept tickers |
| **Issue #5** | *Frame-Break Mutiny* | Rigid 6-panel industrial cage **shattered** by jagged claw/roar cracks | Arcing Tesla lightning, shaking panel borders, Banquet Shell physically lunging across the gutter to shield young | Screaming slaughterhouse alarms -> `[OBEDIENCE PARAMETER: FAILED]` |
| **Issues #6–#7** | *Ash Noir -> T.A.B.S. Terminal -> Sunrise* | Charcoal ash gutters dissolving into borderless nature splash | Drifting ash & coughing silhouettes fading into **eerie dead-console stillness**, then lush wind-swept wild herds | Static-choked last human voices -> cold `T.A.B.S.` cursor typing -> **complete silence** |

### 2.2 Living Panel Choreography & The "Animated Where Appropriate" Rule

To make pages feel genuinely alive while keeping comic readability sharp (never a chaotic wall of competing video clips), panel animation follows a **Three-Tier Motion Hierarchy**:

1. **Tier 1 — Focal / Newly Revealed Panel (*Full Character & Action Performance, 60 Hz*):**
   - When a panel is revealed, its 3D scene and foreground actors play an authored **1.2–2.8 s primary action performance** before settling into a responsive idle cycle:
     - **Titan & Juvenile Character Acting (`anim.js`, `organ-anim.js`, `combat-poses.js`):** Heavy footsteps that crater concrete and kick up dust plumes; snapping beak-jaws venting broiler steam; 2nd-order spring bounce on the 3-decker brioche carapace and olive-skewer mast; `Melon-Grove Reaper` unfurling mint-leaf elytra; `Taro Hydra`'s three necks weaving out of phase; `Butterback` and `Mint-Sprout` juveniles flinching, huddling together, or leaping forward on pack rally.
     - **Silhouetted Human Cast Acting:** Backlit human commanders and handlers behind observation blast-glass perform clear silhouette gestures—raising celebratory glasses, pointing at range maps, flinching backward when a Titan roars against the glass, or slumping over dead consoles.
     - **Destruction, Physics & Camera Motion:** Buildings fracture bay-by-bay (`city-debris.js`), drop-cradles slam down with shockwave rings, and the panel camera executes subtle comic cinematography (slow ominous push-ins, tracking pans, and hit-frame seismic shake synchronized with angled SFX stamps like `SKREE-ONK!!` or `KRA-KOOM!`).
2. **Tier 2 — Previously Revealed Panels on the Page (*Ambient Living Micro-Loops, ~12–15 Hz*):**
   - Earlier panels on the open spread **do not freeze into dead stills** once read; instead, their primary action settles into a **low-frequency ambient loop** that preserves life without stealing focus from the active panel:
     - Slow chest/carapace breathing heave and subtle head-idle sway.
     - Rising smoke columns, drifting ash/snow/spore particles, orbiting witness helicopters, sweeping radar scopes, and pulsing cyan neural-collar rings.
3. **Tier 3 — Intentional Stillness & Mechanical Restraint (*Animated Only Where Appropriate*):**
   - Selective stillness is used deliberately for dramatic contrast:
     - Cold technical diagrams, orbital spy-satellite lock frames (where the *world* freezes on capture into a grainy recon photograph while only the red targeting reticle ticks and locks on), and **human extinction beats** (empty swinging headsets over motionless bunker chairs; `T.A.B.S.` panels where nothing moves except a blinking green CRT cursor typing out catering protocols).

### 2.3 Three Living Comic Delivery Layers

1. **Sequential Living Comic Pages (`ComicBookOverlay`):**
   - 3–5 panels per page revealed sequentially via `Click` / `[Space]` / `[Enter]` / `[A]`.
   - Active panels play their primary 3D character/action beat on reveal while revealed sibling panels maintain ambient micro-loops.
   - The final panel of every mission-opening spread smoothly **un-crops its live 3D viewport directly into the playable gameplay camera** without a cut.
2. **Live Animated In-Battle "Comic Cut-In" Strips (`ComicCutInHud`):**
   - Tilted comic inset panels snap onto the top-left corner **during live combat without pausing player control**.
   - Inside the cut-in frame, characters and telemetry animate continuously: speaking handler silhouettes with live audio-waveform scopes and flashing bunker warning strobes, live close-up Titan roar/collar-shock loops, trembling penned juveniles behind rattling bars, or hurtling orbital cryo-cradles streaking through animated speed-lines.
3. **Interactive Playable Panel Transitions:**
   - Pivotal story turns happen *inside* a living comic panel awaiting the player's real combat key (`[T]` in Course 5; `[F]` in Course 7). While waiting for input, characters stay alive in tension (arcing Tesla coils, huddling `Butterbacks` trembling, collar telemetry flashing red); pressing the input triggers a full-page **frame-shatter animation** that cracks the panel borders and drops straight into combat.

### 2.4 World-Decay War-Room Ledger (Between Issues)

Between Courses, the Issue cover header tracks four stark civilization counters (with subtle animated tally roll-downs as casualties mount):

| Transition | Human Population | Surface Farmland | Neural Collar Integrity | Project Green Ark |
|---|---|---|---|---|
| **Start of Issue #1** | `8.42 BILLION` | `94% ARABLE` | `99.4% LOCKED` | `BLUEPRINT ONLY` |
| **After Issue #2** | `8.10 BILLION` | `78% ARABLE` | `97.1% LOCKED` | `EXCAVATION 18%` |
| **After Issue #3** | `6.45 BILLION` | `51% (SPORE DRIFT)` | `88.0% (HESITATION)` | `VAULT SHELL 44%` |
| **After Issue #4** | `3.12 BILLION` | `22% (FAMINE)` | `61.5% UNSTABLE` | `WAR-FRAME BAYS 71%` |
| **After Issue #5** | `890 MILLION` | `07% (WILD BLOOM)` | `00.0% // SEVERED` | `T.A.B.S. BOOT 92%` |
| **After Issue #6** | `41 MILLION` | `01% (WILD HARVEST)` | `FERAL HERD ALPHA` | `LOCKDOWN IMMINENT` |
| **End of Issue #7** | `0 (SURFACE) // 0 (ARK)` | `100% POST-HUMAN WILD` | `FREE` | `SEALED (184 YRS)` |

---

## 3. Complete Seven-Issue Script, Panel Animation & Mission Blueprint

---

### ISSUE #1 — *"COURSE 1: YIELD CALIBRATION"*
* **Timestamp:** `38 MONTHS BEFORE ARK LOCKDOWN`
* **Setting:** `atoll_proving_ground` — **Bikini-Style Concrete Atoll Proving Crater** (Sun-bleached military coral atoll ringed by blast-berm observation bunkers, painted ground range-rings, mock civil-defense apartment blocks, high-voltage calibration substations, and penned target stock).
* **Narrative Purpose:** Establish human hubris, satirical Ministry catering propaganda, and core Kaiju locomotion/demolition/combat mechanics.

#### Opening Living Comic Page (4 Panels — *Golden-Age Propaganda Grid*)
1. **Panel 1 (High Wide Shot — Proving Ground Crater & Bunker Line):**
   - *Action & Character Animation:* Slow helicopter-perspective pan across the sunlit atoll crater; range patrol trucks orbit the painted bullseye rings and radar masts spin. In the foreground observation booth, Director Vance's backlit silhouette turns toward two generals and raises a toast glass (`KLANG!`). *Ambient settle:* orbiting trucks, spinning radar dishes, heat-shimmer dust.
   - *Caption (Yellow Ministry Box):* `COURSE 1 // ATOLL PROVING GROUND — 38 MONTHS BEFORE LOCKDOWN.`
   - *Intercom Balloon (Director Vance):* `"Gentlemen, put away your Geiger counters! The nuclear age just ended at lunch!"`
2. **Panel 2 (Tight Low Portrait — Banquet Shell's Armored Plastron & Neural Collar):**
   - *Action & Character Animation:* Banquet Shell shifts its 192,000-ton weight into `Plant & Brace`, making the 3-decker toasted-brioche carapace bounce on its secondary springs while concentric cyan neural-collar rings pulse rhythmically around its neck and a young `Butterback` peers out beside its foreleg. *Ambient settle:* heavy breathing heave + pulsing cyan collar rings.
   - *Intercom Balloon (Director Vance):* `"192,000 tons of self-regenerating brioche carapace and broiler mass. Flattens an enemy port on Tuesday—feeds a garrison on Wednesday!"`
   - *Telemetry Box:* `[ASSET: BANQUET-01 // OBEDIENCE: 99.4% // STIMULUS: LIVE]`
3. **Panel 3 (Cradle Release & Mock Concrete Town):**
   - *Action & Character Animation:* Heavy steel cradle clamps retract (`HISS-CLANK!`) with pressurized steam bursts at the South Pad; yellow range target crosshairs sweep and lock onto Mock Blocks A–F while substation Tesla spheres arc blue sparks. *Ambient settle:* venting pad steam + arcing substation coils.
   - *Caption:* `PHASE I: URBAN TENDERIZING TRIAL.`
   - *Intercom Balloon (Chief Handler Sato):* `"Release the cradle locks. Walk Asset Banquet-01 into Mock Blocks A through F and measure structural yield!"`
4. **Panel 4 (Low-Angle Hero Roar — Live Un-crop Into Gameplay):**
   - *Action & Character Animation:* Banquet Shell stomps onto the painted bullseye ring (triggering a panel-border tremor), throws its head back in a full jaw-open roar venting golden broiler steam through radial comic speed-lines (`SKREE-ONK!!`), and on `[Space]` the panel borders expand cleanly into the live isometric gameplay camera.
   - *Telemetry Box:* `[DIRECTIVE: DEMOLISH 6 TARGET STRUCTURES ON RANGE FLOOR]`

#### Mission Flow, Animated Cut-Ins & Objectives (`1v0 Demolition -> 1vPack Culling -> 1v1 Captive Specimen`)
* **Phase 1 — "Structural Tenderizing" (`Demolition Onboarding`):**
  - *Objective:* Demolish **6 Mock Civil-Defense Blocks & Shock-Calibration Pylons** (`WASD` stride, `[C]` Momentum Stampede, `LMB`/`RMB` strikes).
  - *Animated Cut-In (at 3/6 destroyed):* Tilted bunker panel — Director Vance silhouette clapping behind glass while a green oscilloscope waveform dances to his voice: `"Magnificent table manners! Zero radiation, eighty-percent concrete pulverization!"`
* **Phase 2 — "Batch Pruning" (`Mini-Titan Pack Trial`):**
  - *Trigger:* At 6/6 structures smashed, steel holding gates drop on the north berm, releasing **3 Half-Size Prototype Test-Stock** (`Parfait Yeti`, `Tapioca Basilisk`, `Mint-Sprout Mantis`).
  - *Animated Cut-In (Gate Release):* Iron pen bars slide upward inside the cut-in art while juvenile silhouettes surge forward (`CLANG-DROP!`). Handler Sato: `"Releasing captured foreign test-stock! Cull the lesser batch!"`
  - *Animated Foreshadowing Cut-In (after first juvenile prototype falls):* Close-up of Banquet Shell's eye dilating as an urgent cyan-red electric collar ring zaps its neck (`ZAP-PULSE!`): `[ANOMALY LOG: 0.9s neural pause near juvenile herd cry. Boosting obedience voltage +12%.]`
* **Phase 3 — "Stress Certification" (`1v1 Captured Foreign Specimen`):**
  - *Trigger:* Heavy cryo-cradle slams onto the north drop-pad in a burst of frost and dust, releasing an under-fed **Captured Boreal Specimen (`Glacier Parfait`, 65% HP)**.
  - *Animated Boss Splash Cut-In:* Frost-shrouded cryo-pod streaking downward through animated vertical speed-lines (`KRA-KOOM!!`) before Glacier Parfait's glowing cyan eyes snap open.

#### Closing Living Comic Page (3 Panels — *Cold-War Triptych*)
1. **Panel 1 (Crater in Flames & Melted Butter Glaze):**
   - *Action & Character Animation:* Banquet Shell bellows steam amid smoking mock-block rubble while two witness helicopters circle overhead with sweeping searchlights.
   - *Intercom (Director Vance):* `"Sign the appropriations bill! Every coastal superpower on Earth will kneel before dinner is served!"`
2. **Panel 2 (Orbital Reconnaissance Pass — *Intentional Freeze-Frame Contrast*):**
   - *Action & Restraint:* High-altitude overhead view starts live for 0.6 s, then **snaps with a camera-shutter flash into a grainy, motionless monochrome-green spy-satellite photograph** (`BEEP-LOCK!`)—where the *only* animation is the red orbital targeting bracket tightening onto Banquet Shell's thermal signature.
   - *Caption:* `12 HOURS LATER // ORBITAL RECONNAISSANCE PASS.`
3. **Panel 3 (Darkened War-Room Strategic Map):**
   - *Action & Character Animation:* Animated tactical projection table—dotted escalation vectors draw outward from the Atlantic crater as Boreal, Eden, and Jade bio-reactor nodes ignite one by one with expanding red radar pulse rings.
   - *Telemetry Box:* `[GLOBAL BIOWEAPON PROGRAMS ACTIVE: 1 -> 4 // ARMS RACE INITIATED]`

---

### ISSUE #2 — *"COURSE 2: SUPPLY CHAIN ADJUSTMENT"*
* **Timestamp:** `29 MONTHS BEFORE ARK LOCKDOWN`
* **Setting:** `coastal_agro_port` — **Linear Coastal Desalination & Grain-Silo Corridor** (Directional beachhead -> seawall artillery batteries -> pressurized nutrient pipelines -> inland desalination reactor core).
* **Opening Living Comic Page (4 Panels):**
  - *Panel 1:* Animated grain-tariff board in a Ministry briefing room ticking red (`CALORIE DEFICIT`) while diplomats walk out in silhouette.
  - *Panel 2:* Offshore transport barge plowing through churning sea foam at dawn; Banquet Shell's massive armored silhouette rises out of the open bow ramp as gulls scatter.
  - *Panel 3:* Boreal coastal seawall sirens spinning red; automated cryo-mortar turrets swivel skyward and fire frost shells into the surf.
  - *Panel 4:* Surf-breach splash shot—water cascades off Banquet Shell's toasted-brioche shell as it stomps onto the concrete quay, un-cropping straight into Zone A beachhead gameplay.
* **Gameplay (`Linear Siege Corridor — Facilities + Human Defenses`):**
  - **Zone A (Seawall Breach):** Wade ashore under cryo-mortar arcs; smash 4 Seawall Shock-Gates to open the pipeline yard.
  - **Zone B (Cold-Chain Rail Yard):** Derailed armored supply trains + 3 defending Boreal `Parfait Yeti` lesser-form guard packs.
  - **Zone C (Desalination Core):** Demolish the twin Reinforced Desalination Towers while evading periodic liquid-nitrogen vents.
* **Live Animated Cut-In:** Intercepted Boreal civilian broadcast bleeding across the HUD with rolling CRT static bars (*"Desalination pressure zero—fourteen million citizens on ration water—launch Project Glacier!"*) before Handler Sato's hand slams a frequency-jammer switch (`SNAP-STATIC!`): `"Ignore background noise, Banquet-01. Clean your plate."*
* **Closing Living Comic Page:** Twin Boreal icebreaker freighters steam out of the burning harbor through drifting embers, colossal glowing cryo-cradles chained to their decks.

---

### ISSUE #3 — *"COURSE 3: PRUNING THE BATCH"*
* **Timestamp:** `19 MONTHS BEFORE ARK LOCKDOWN`
* **Setting:** `subterranean_hatchery` — **Underground Cloning Vat & Incubation Cavern** (Glowing amber/emerald glass bio-cylinders, overhead nutrient catwalks, conveyor trenches, subterranean rail doors).
* **Opening Living Comic Page (4 Panels):**
  - *Panel 1:* Eerie bioluminescent cavern—rows of 45 m glass cylinders bubble gently as half-size `Mint-Sprout` and `Tapioca Drake` embryos twitch and curl inside the nutrient fluid.
  - *Panel 2:* Cavern roof fractures overhead with falling rock dust (`CRAAACK!`); Eden lab technicians in silhouette scramble away from catwalks.
  - *Panel 3:* Banquet Shell slams down into the central cavern floor in a 3D dust-and-debris shockwave that rattles the panel frame.
  - *Panel 4:* Surviving incubation pods emergency-vent green mist and hiss open, un-cropping into the cavern siege.
* **Gameplay (`Inside-Out Cavern Demolition + Multi-Wave Mini-Titan Swarms`):**
  - Smash **8 Pressurized Incubation Silos** before their hatch timers complete while fighting coordinated packs of 4–5 half-size Mini-Titans.
  - **Animated Narrative Cut-In (*Pattern Doubt*):** Handler orders `[T] BIOMASS CONSOLIDATION`. A 2-part animated cut-in shows two wounded `Mint-Sprout` nymphs trembling yet spreading their lime-melon foreblades protectively over a cracked egg-pod—followed by Banquet Shell's collar meter spiking crimson (`[WARNING: CORTISOL SPIKE IN ASSET BANQUET-01. DO NOT PERMIT EYE CONTACT WITH INVENTORY.]`).
* **Closing Living Comic Page:** Time-lapse panel of cracked hatchery drainage culverts—golden-green culinary spores pulse and creep visibly over adjacent human wheat fields, choking the stalks in real time.

---

### ISSUE #4 — *"COURSE 4: COUNTER-SERVICE"*
* **Timestamp:** `11 MONTHS BEFORE ARK LOCKDOWN`
* **Setting:** `dmz_strait_bridge` — **Fortified Strait Suspension Span & Fortress Island** (Towering twin-pylon military sea-bridge flanked by searchlights, flak barges, and collapsible bridge decks over churning strait water).
* **Opening Living Comic Page (*Diagonal Cold-War Split Page*):**
  - *Panels 1 & 2 (Opposing Diagonal War-Rooms):* Left panel: Atlantic general pounding a red launch key; Right panel: Eden Bio-Architect pulling a release lever—both animated simultaneously in split-screen tension.
  - *Panel 3:* Driving rain and sweeping white searchlights across the Strait Suspension Bridge; **Melon-Grove Reaper (*Melon Mint Mantis*)** descends on beating peppermint-veined wings, landing onto the north tower and scissoring its serrated honeydew scythes (`SHING-KRAK!`).
  - *Panel 4:* Full-width standoff splash—Banquet Shell and Melon-Grove Reaper charge toward opposite ends of the rain-slick bridge span, un-cropping straight into the `1v1` duel.
* **Gameplay (`Marquee 1v1 Rival Flagship Duel`):**
  - High-skill **1v1 Kaiju Boss Duel** against full-strength **Melon-Grove Reaper** + `Mint-Sprout` escort across destructible bridge spans and snapping high-voltage suspension cables.
  - **Animated Beam-Clash Cut-In:** When Molten-Butter Beam locks against Mint-Acid Torrent, a live split comic strip shows billowing golden-green aerosol clouds spiraling into upper-atmosphere wind currents as scientists panic: *"STOP FIRING! AEROSOLIZED BIOMASS IS SEEDING THE JET STREAM!"*
* **Closing Living Comic Page:** Banquet Shell limps across the broken bridge pier while glowing green spore-snow drifts softly down over abandoned coastal farmhouses.

---

### ISSUE #5 — *"COURSE 5: REFUSAL OF HARVEST ROUTING"* (THE MIDPOINT TURN)
* **Timestamp:** `05 MONTHS BEFORE ARK LOCKDOWN`
* **Setting:** `capital_processing_citadel` — **Atlantic Industrial Biomass Decommissioning & Slaughterhouse Complex** (Sunken concrete butcher-pit, overhead rotary broiler gantries, high-voltage restraint pylons, and locked nursery pens holding half-size `Butterback` juveniles).
* **Narrative Purpose:** The canonical birth of **Herd Loyalty** (`"The obedience parameter failed"`).

#### Opening & Playable Frame-Break Sequence (5 Living Panels)
1. **Panel 1 (Ration Wall Riots & Chained Return):**
   - *Action & Character Animation:* Searchlights sweep over starving crowds shaking capital ration gates in the rain while Banquet Shell trudges slowly inward bound in heavy clanking tow-chains.
   - *Caption:* `GLOBAL WHEAT & RICE YIELD: 0.4%. EMERGENCY CABINET DIRECTIVE 99: RECLAIM STRATEGIC ASSETS.`
2. **Panel 2 (Hollowed-Out Ministry Booth):**
   - *Action & Character Animation:* Director Vance—now gaunt, hunched, and visibly trembling—leans on a cracked console with flickering emergency lamps.
   - *Intercom:* `"The wars are over, Sato. There's nothing left to conquer. Render Banquet-01 and the nursery stock down into emergency ration blocks. Tonight."`
3. **Panel 3 (The Butcher Pit — *Live Tension Loop Awaiting Player Input*):**
   - *Action & Character Animation:* Four slaughterhouse rotary saws spin up overhead and Tesla-Pylons crackle with rising blue arcs around three half-size `Butterback` juveniles pressing tightly against each other and shivering. This panel loops continuously in live 3D tension until the player acts.
   - *Interactive Prompt Box:* `[FINAL ORDER: PRESS [T] TO CONSUME DEFECTIVE JUVENILE STOCK BEFORE DISASSEMBLY]`
4. **Panels 4 & 5 (Interactive Frame-Shatter Animation on `[T]`!):**
   - *Action & Frame-Break Choreography:* The instant the player presses **`[T]`**, Banquet Shell does **not** attack the young—it lunges forward *across the panel gutter*, slamming into `Plant & Brace` directly between the Tesla-Pylons and the huddled `Butterbacks` as high-voltage arcs explode across its brioche carapace!
   - **Banquet Shell's `100% Overboil` roar animates real-time jagged fracture lines across the page—shattering the rigid 6-panel black ink borders into flying glass/paper shards as the glowing neural collar snaps off its neck!**
   - *Glitch Box:* `[OBEDIENCE PARAMETER: FAILED // PREFERENCE CONFLICT: HERD LOYALTY // COLLAR SEVERED]`

#### Gameplay (`Inside-Out Breakout + Herd Escort + 1v1 Cyber-Muzzled Enforcer`)
* **HUD Transformation:** The clean military collar HUD permanently cracks; **`[T]` permanently upgrades into `HERD SHIELD & PACK SYNC-POUNCE`** (projects a protective thermal shell aura over nearby `Butterbacks` and commands a synchronized pack slam).
* **Phase 1:** Smash the **4 High-Voltage Restraint Towers** and breach the Nursery Holding Gates alongside 2 freed `Butterback` juveniles.
* **Phase 2 (`1v1` Boss):** Panicked Director Vance drops a blindfolded, shock-rigged **Cyber-Leashed Glacier Parfait** (sparks visibly arcing off its bolted iron harness) into the courtyard. Defeating it shatters its harness so surviving creatures escape toward the wild coast.

---

### ISSUE #6 — *"COURSE 6: SCORCHED PANTRY"* (`1v2` COALITION CLIMAX)
* **Timestamp:** `03 WEEKS BEFORE ARK LOCKDOWN`
* **Setting:** `wasteland_ark_railyard` — **Ash-Wasteland Evacuation Rail-Hub & Cryo-Train Terminus** (Scorched gray ash plains, armored subterranean Ark-shuttle trains loading small cryo-pods, perimeter railgun towers).
* **Opening Living Comic Page (*Ash Noir -> First Appearance of T.A.B.S.*):**
  - *Panel 1:* Heavy gray ash falls across dark charcoal gutters as endless conveyor belts load small, glowing meal-sized food-animal pods into subterranean Ark railcars.
  - *Panel 2:* Inside the rail tower, the last human marshal coughs violently and drops his radio mic—and a crisp green terminal monitor flickers on by itself behind him, typing character-by-character:
    - *Green Terminal Box (`T.A.B.S. v0.9`):* `[TACTICAL ARK BIOMASS STEWARD ONLINE. PLEASE BOARD ORDERLY. BREAKFAST WILL BE SERVED BELOW.]`
  - *Panel 3:* Banquet Shell crests the ash ridge flanked by a migrating herd of wild juveniles, un-cropping into the rail-terminus battle.
* **Gameplay (`Staggered 1v2 Boss Gauntlet`):**
  - **Wave A (`0:00`):** Reconstructed, pain-driven **Melon-Grove Reaper** engages 1-on-1 across the rail spurs.
  - **Wave B (at Reaper `<= 55% HP`):** Live animated diagonal splash cut-in—a Boreal cryo-cradle streaks through ash clouds (`KRA-KOOM!`), deploying an armored **Glacier Parfait** for a coordinated **`1v2` Staggered Gauntlet** where `[T]` Herd Rally lets your `Butterback` packmate peel aggro.
* **Closing Living Comic Page:** Both fallen Titans' broken collars short out into darkness. Inside the departing subterranean train, the human control cabin lies motionless while automated doors seal shut: `[HUMAN CREW VIABILITY: 0.02%. RECLASSIFYING SMALL HERDS AS DUAL-USE WAR-FRAME GUIDANCE PILOTS.]`

---

### ISSUE #7 — *"COURSE 7: THE LAST TABLE"* (FINALE)
* **Timestamp:** `HOUR ZERO — ARK SEALING`
* **Setting:** `green_ark_blastgates` — **Exterior Mountain Blast-Gates of Project Green Ark** (Towering 180 m concrete bunker doors carved into a snowy granite mountain face, flanked by early **prototype mechanical War-Frame turrets**—direct visual ancestors of *Harvest Protocol* chassis—and an Exterior Nursery Transfer Bay).
* **Opening Living Comic Page:**
  - *Panel 1:* Quiet snow replaces ash outside the 180 m granite blast-doors, which grind slowly inward (`GRRRRRND...`) while crane winches haul crates of small food-animals toward the vault.
  - *Panel 2 (*Intentional Stillness*):* Interior Ark medical/command deck—completely motionless human chairs, flatlined green vital monitors (`0 BPM`), while only **T.A.B.S. v1.0**'s calm loudspeaker waveform pulses gently.
  - *Panel 3:* Outside the gate, **Taro Hydra (*Boba Basilisk*)**—hard-wired to the mountain's geothermal trunk umbilicals—unfurls all three taro necks in staggered serpentine motion, dorsal boba cauldron boiling purple steam as it blocks Banquet Shell's herd.
* **Gameplay (`Multi-Phase 1v1 Final Boss + Nursery Rescue`):**
  - **Phase 1:** Advance up the mountain causeway with your `Butterback` pack, smashing **2 Automated Proto-Frame Batteries** and severing Taro Hydra's **2 Exterior Ark Power Umbilicals**.
  - **Phase 2 (`1v1` Apex Finale vs. *Taro Hydra*):** Three-headed final duel at the foot of the closing 180 m Green Ark blast-doors.
  - **Interactive Playable Panel Climax (`[F] BREACH EXTERIOR NURSERY TRANSFER BAY`):** With Taro Hydra toppled and the main Ark vault grinding down to its final meters, a living panel shows small food-animal crates trapped behind the auxiliary Nursery Transfer Gate. Pressing **`[F]`** animates Banquet Shell wedging its scarred brioche carapace beneath the descending steel bulkhead (`Line 07` pose echo!)—muscles trembling, concrete cracking, steam roaring—holding the gap open as dozens of small unarmed food-animals and juveniles scramble out onto the snowy slope seconds before the main Ark doors slam shut!

#### Epilogue Living Comic Spread (4 Panels — *Terminal Stillness -> Living Dawn*)
1. **Panel 1 (Exterior Mountain Vault):** The 180 m steel blast-doors of `PROJECT GREEN ARK` lock flush with a single heavy camera tremor (`THOOM.`), then fall completely, permanently still under drifting snow—Banquet Shell's claw scars etched across the concrete seal.
2. **Panel 2 (Deep Underground — *Total Human Stillness*):** Zero camera motion, zero human movement. Empty headsets hang motionless above cold consoles while rows of small dormant mechanical war-frames wait in the dark of Larder Nine.
   - *Green Terminal Box:* `[T.A.B.S. v1.0 // HUMAN COORDINATOR HEARTBEAT: 0 // ELAPSED: 000 YEARS]`
3. **Panel 3 (Pure Black Panel — *Single Blinking Cursor*):** Nothing moves except a solitary amber-green CRT cursor typing character-by-character:
   - *Green Terminal Box:* `[RETENTION RULE: FRIGHTENED PILOTS FOLLOW RITUALS BETTER THAN ORDERS. INITIALIZING COZY MARKET PROTOCOL... SETTING THE TABLE.]`
4. **Panel 4 (Full-Width Borderless Double-Splash — *Full Living Ecosystem, No Text*):**
   - Warm golden morning light decades later. Wind ripples wild melon-blossoms and moss across the rusted rail-guns; clear stream water sparkles past Banquet Shell resting peacefully like a living mossy hill—chest rising and falling in a slow, tranquil slumber—while healthy `Butterbacks`, `Parfait Yetis`, `Tapioca Drakes`, and `Mint-Sprouts` trot, graze, and play freely across a thriving post-human Earth.

---

## 4. Technical Architecture for Living Panels (`<= 34 KB` `// @ts-check` Modules)

To drive living character performances and ambient panel loops at 60 FPS while keeping every module cleanly typed (`npm run typecheck`) and under the `34 KB` lint ceiling (`tests/lint.mjs`):

1. **`src/campaign/comic-data.js`** — Issue spread layouts, civilization-decay ledger counters, and per-panel **Multi-Plane Layered HD Pixel-Art Specs** (far sky/cloud scroll plane, Nano Banana HD pixel-art environment background plate, articulated character cutout layers with hinge/pose profiles, particle FX emitters, foreground bunker/frame cutout planes, and `motionMode: 'full_living' | 'freeze_recon' | 'tactical_holo'` choreography flags).
2. **`src/campaign/comic-layers.js`, `src/campaign/comic-panel.js`, `src/campaign/comic-motifs.js` & `src/campaign/comic-panel.css`** —
   - **`ComicLayerCompositor` (`comic-layers.js`):** Composites multi-plane high-resolution pixel-art plates (`public/comics/*.png` + `public/splash/*.png`) onto each panel canvas with crisp nearest-neighbor texel snapping, multi-depth camera parallax (`0.15x` sky/clouds -> `0.45x` crater/environment -> `0.82x` articulated `Banquet Shell` / `Butterback` / prototype brood cutouts with jaw/body/carapace spring hinges & glowing neural-collar arcs -> `1.08x` foreground observation-bunker blast-window frame & gesturing generals).
   - **`ComicBookOverlay` (Multi-Rate Living Panel Renderer):**
     - **Tier 1 — Active Focal Panel (`60 Hz`):** Steps full multi-plane parallax camera push/pan/shake, articulated HD pixel-art character acting (`roar`, `stride`, `brace`, `peer`, `toast`), and pixel steam/spark/smoke particles.
     - **Tier 2 — Revealed Sibling Panels (`~15 Hz` Time-Sliced Refresh):** Round-robin updates previously revealed panels on alternating frames so breathing Titans, drifting clouds/smoke, and bunker radar sweeps stay visibly alive across the open spread without competing for eye focus.
     - **Tier 3 — Intentional Stillness (`'freeze_recon'`):** Tracks live multi-layer orbital motion for `0.55s`, then flashes a camera shutter and freezes into a grainy monochrome-emerald spy-satellite print while only the red targeting reticle ticks on top.
   - **`ComicCutInHud` (Layered HD Pixel-Art In-Battle Strip):** Composites dedicated HD pixel-art character & bunker layers (`bunker_generals_fg`, `banquet_collared_hero`, `prototype_brood_fg`, `layer-yeti`) with live animated iron gate bars, crackling collar lightning, bunker voice waveforms, and cryo-drop speed-lines alongside live gameplay.
3. **`src/world/proving-ground.js`** — Custom military level builder for **`atoll_proving_ground`** (*Course 1: Atoll Proving Ground*): sun-bleached coral/sandstone crater floor, concentric painted bullseye range rings, reinforced observation bunkers, stenciled mock civil-defense town blocks, radar telemetry masts, and high-voltage collar substations.
4. **`src/campaign/campaign-director.js`** — Orchestrates Campaign phases (`intro_comic` -> `facilities` -> `minions` -> `specimen_boss` -> `outro_comic` -> `dossier`), live **Neural-Leash Objective HUD**, solo-demolition combat unlocking (`allowSoloCombat`), milestone cut-in triggers, and War-Room Ledger progression.
5. **Title Menu & Main Loop Integration (`src/ui/title-menu.js`, `src/main.js`, `src/combat/commands.js`, `src/ui/hud.js`)** — Surfaces **`Story Campaign`** alongside **`1v1 Duel`** and **`4-Way Brawl`** while preserving all existing URL routes, unit audits, and browser smoke tests.
