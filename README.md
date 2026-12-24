# Wild Harvest

[![CI](https://github.com/willtran87/project-food-animals-battle/actions/workflows/ci.yml/badge.svg)](https://github.com/willtran87/project-food-animals-battle/actions/workflows/ci.yml)
[![Pages](https://github.com/willtran87/project-food-animals-battle/actions/workflows/pages.yml/badge.svg)](https://github.com/willtran87/project-food-animals-battle/actions/workflows/pages.yml)

**▶ Play in the browser: https://willtran87.github.io/project-food-animals-battle/** (WebGL2 desktop browser recommended)

A 4-Way Free-For-All (1v1v1v1) Godzilla / kaiju-scale heavy-commitment combat prototype set during modern-to-near-future human rule—before *Harvest Protocol* ([project-harvest-protocol](https://github.com/willtran87/project-harvest-protocol)) and *Harvest Friends*—when living giant food animals snapped and went berserk across human cities.

Built on a **perspective 3D-to-pixel-art** evolution of the *Harvest Protocol* engine: every Titan and downtown skyscraper is a procedural 3D organic/architectural sculpt rendered in one MRT colour + normal + depth pass with depth silhouette outlines, normal-crease highlights, ordered Bayer dithering, bloom, and sharp pixel upscaling.

## Run & Verify

Requires Node 20+ (see `.nvmrc`).

```powershell
npm install
npm run dev          # http://127.0.0.1:5205
npm run build        # static production bundle in dist/
npm run clean        # remove dist/
npm run lint         # syntax, // @ts-check header, and module size checks
npm run typecheck    # TypeScript checkJs pass across src/ and tests/
npm run test:unit    # headless combat, tactics, attachment, gait, contact, minion & arena audits
npm run test:setup   # one-time: install Playwright Chromium for browser tests
npm run test:smoke   # Playwright browser WebGL pixel render, Power Move & frame-budget test
npm run test:perf    # shader-compile & frame-time budget checks
npm test             # everything above, in order
npm run test:coldopen # opening film start, skip, replay & fallback checks (?coldopen=1 always plays it, ?coldopen=0 never)
```

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit audits, build and the smoke test on every push and PR. Pushes to `main` deploy `dist/` to GitHub Pages (`.github/workflows/pages.yml`).

## Vertical-Slice Titans (100% Organic Food + Animal)

1. **Banquet Shell (*Sandwich Tortoise*)** — *The Godzilla / Gamera Juggernaut*: upright armored reptile carrying a towering 3-decker toasted-brioche club sandwich carapace, snapping beak-jaws, 180° club-tail demolition sweep, turned-shell brace, **Molten-Butter Broiler Beam**, *Broiler Jaw-Pry* execution, and *Banquet Crater Press* airborne Overboil finisher.
2. **Glacier Parfait (*Yogurt Yeti*)** — *The King Kong Cryo-Ape*: broad-shouldered silverback frost-beast with breakable **Cryo-Crystal Knuckle Gauntlets** and **Parfait Glacier Chalice**, two-fist overhead glacier hammer, collar-grapple throws, **Sub-Zero Berry Blizzard Torrent**, *Skyscraper Suplex* execution, and *Glacier Avalanche Beatdown* Overboil finisher.
3. **Taro Hydra (*Boba Basilisk*)** — *The King Ghidorah Tri-Dragon*: semi-upright 98m three-headed taro dragon studded with obsidian tapioca pearls and cranial boba-straw horns, carrying a breakable **Dorsal Boba Tea Cauldron**, staggered 3-neck fang combos, pearl-tail sweep + **Boba Mortar Volley**, **Triple Taro Milk-Tea Gravity Torrent**, *Triple-Straw Siphon Slam* execution, and *Taro Tempest Bombardment* Overboil finisher.
4. **Melon-Grove Reaper (*Melon Mint Mantis*)** — *The Gigan Scythe Duelist*: upright 95m praying-mantis predator with a sliced honeydew-melon gaster, giant emerald compound eyes, 5-leaf mint crown, breakable **Serrated Honeydew Scythe Blades** and **Mint-Leaf Dorsal Elytra**, scissor-cross blade parries, **Crescent Mint-Acid Slash Waves**, **Pressurized Mint-Citrus Acid Torrent**, *Honeydew Guillotine Reap* execution, and *Twin-Scythe Skyscraper Bisection* Overboil finisher.

## Half-Size Lesser-Form Minions (`0.5×` Pre-Evolutions)

Each Titan enters the downtown arena flanked by its species-matched, half-size (`~46–48m`) lesser pre-evolution form:

1. **Butterback** (*Sandwich Tortoise* lesser form, ~46m) — Low-slung quadrupedal spotted green tortoise carrying a single-decker open-face toast carapace crowned with a melting square yellow butter pat.
2. **Parfait Yeti** (*Yogurt Yeti* lesser form, ~46m) — Stocky semi-quadrupedal yeti cub with twin blue tasting-spoon ears, whipped-cream crown garnish, red berry chest harness, and a strapped glass yogurt-parfait jar backpack.
3. **Tapioca Basilisk** (*Boba Basilisk* lesser form, ~48m) — Single-headed quadrupedal taro-purple boba drake studded with tapioca pearls, one central boba-straw forehead horn, and a simple clear boba-cup dorsal saddle.
4. **Mint-Sprout Mantis** (*Melon Mint Mantis* lesser form, ~47m) — Wingless 4-legged walking mantis nymph with 2 sprouting mint head leaves, whole uncut netted honeydew-melon rind abdomen, and shorter lime-melon raptorial foreblades.

## Playable Battleground Arenas (`[N]` or Title Menu)

1. **Downtown Bayfront (`downtown_bayfront`)** — *Indigo Twilight*: Neon skyscrapers, Art-Deco towers, elevated monorail viaduct, volatile **Metro Power Substations** (shock-stagger arc blasts), and central Subway Thermal Grate.
2. **Harbor Quarantine Terminal (`harbor_pier`)** — *Golden-Hour Sunset*: Stacked shipping-container canyons, towering port gantry cranes, docked ocean freighters, volatile **Cryo-Storage Warehouses** (frost bursts), periodic steam valve geysers, and flooded cargo slips.
3. **Eden Containment Domes (`eden_domes`)** — *Botanical Daylight*: Faceted geodesic glass bio-conservatory domes, terraced agri-research labs, volatile **Nutrient-Sap Silos** (corrosive mint-acid spills), and a central **Hydroponic Bio-Spring** (`+Boil/s` & `+Stamina/s`).
4. **Lantern Canal Promenade (`lantern_market`)** — *Midnight Festival*: Multi-tiered crimson-and-gold pagodas, timber culinary hawker halls, jade canals spanned by stone bridges, volatile **Wok & Boba Boiler Pavilions** (butter/tapioca spills), and telegraphed broth geysers.

## Controls

| Input | Action |
|---|---|
| `WASD` / Left Stick | Heavy Stride & Pivot (real turn-rate inertia) |
| `C` / `Ctrl` / `L3` | Momentum Charge (plows through mid-rise structures) |
| `LMB` / `J` / `RB` | Light Physical Strike |
| `RMB` / `K` / `RT` | Heavy Physical Strike (Hold during wind-up: Full Quake-Slam) |
| `Shift` / `Q` / `LB` | Plant & Brace (Time on impact: **Perfect Brace** shockwave deflect) |
| `Space` / `A` | Sidestep / Backstep Heave (craters asphalt, no dodge-rolls) |
| `E` / `LT` | Signature Breath Beam (`42%` Core Boil; head-on beams trigger a **Beam Clash**) |
| `F` / `Y` | Kaiju Clinch (counters Hold-Bracing) / **Topple Execution Power Move** on `OPEN` rival |
| `R` / `B` | **Overboil Apex Power Move** (`100%` Core Boil; freezes combat on hit-confirm) |
| `Tab` / `MMB` | Toggle Souls 3rd-Person Lock-On |
| `1` / `2` / `3` / `4` | Play as **Sandwich Tortoise** (`1`), **Yogurt Yeti** (`2`), **Boba Basilisk** (`3`), or **Melon Mint Mantis** (`4`) against all 3 AI rivals |
| `V` | Switch Target Lock between Living Rivals |
| `N` | Cycle Battleground Arena (*Downtown Bayfront* / *Harbor Pier* / *Eden Domes* / *Lantern Market*) |
| `` ` `` (Backquote) | Live Kaiju Feel-Tuning Panel (pacing, wind-ups, inertia, hitstop, camera, pixel rows) |
