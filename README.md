# Off the Menu

[![CI](https://github.com/willtran87/project-food-animals-battle/actions/workflows/ci.yml/badge.svg)](https://github.com/willtran87/project-food-animals-battle/actions/workflows/ci.yml)
[![Pages](https://github.com/willtran87/project-food-animals-battle/actions/workflows/pages.yml/badge.svg)](https://github.com/willtran87/project-food-animals-battle/actions/workflows/pages.yml)

**▶ Play in the browser: https://willtran87.github.io/project-food-animals-battle/** (WebGL2 desktop browser recommended)

Giant food animals fight across human cities. Play a seven-course story told in comic pages, nine side-story chapters for the other three titans, or a quick fight: a 1v1 duel or a 4-way brawl. Practice mode lets you try things out against a rival who does as you ask.

The game is set during modern-to-near-future human rule, before *Harvest Protocol* ([project-harvest-protocol](https://github.com/willtran87/project-harvest-protocol)) and *Harvest Friends*, when living giant food animals snapped and went berserk across human cities.

Built on a **perspective 3D-to-pixel-art** evolution of the *Harvest Protocol* engine: every Titan and downtown skyscraper is a procedural 3D organic/architectural sculpt rendered in one MRT colour + normal + depth pass with depth silhouette outlines, normal-crease highlights, ordered Bayer dithering, bloom, and sharp pixel upscaling.

## Screenshots

![Off the Menu title screen featuring Banquet Shell, Taro Hydra, Melon-Grove Reaper, and Glacier Parfait over the city skyline](docs/screenshots/title.jpg)

| Downtown Bayfront | Lantern Canal Promenade |
| :---: | :---: |
| ![Banquet Shell clashing with Taro Hydra and Melon-Grove Reaper among collapsing neon skyscrapers in Downtown Bayfront](docs/screenshots/downtown-brawl.jpg) | ![Taro Hydra, Glacier Parfait, and Melon-Grove Reaper brawling across Lantern Canal Promenade with torii gates and fireworks](docs/screenshots/lantern-canal.jpg) |
| *4-way kaiju brawl in Downtown Bayfront with destructible skyscrapers and monorail* | *Taro Hydra and Glacier Parfait trading blows in Lantern Canal Promenade* |

## Run & Verify

Requires Node 20+ (see `.nvmrc`).

```powershell
npm install
npm run dev          # http://127.0.0.1:5205
npm run build        # static production bundle in dist/
npm run clean        # remove dist/
npm run lint         # syntax, // @ts-check header, and module size checks
npm run typecheck    # TypeScript checkJs pass across src/ and tests/
npm run test:unit    # headless combat, movement, arena, label, wording & side-story checks
npm run test:setup   # one-time: install Playwright Chromium for browser tests
npm run test:smoke   # Playwright browser WebGL pixel render, Power Move & frame-budget test
npm run test:perf    # shader-compile & frame-time budget checks
npm test             # lint, typecheck, unit, smoke & perf, in order
npm run test:campaign # the seven-course story
npm run test:side    # the side stories
npm run test:comic   # comic pages
npm run test:controls # changing keys and buttons
npm run test:between # starting a fight, a lost picture, the result screen and story cards
npm run test:coldopen # opening film start, skip, replay & fallback checks (?coldopen=1 always offers it, ?coldopen=0 never)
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

Change any key, mouse button or controller button under Settings, Controls. These are the originals:

| Keyboard and mouse | Gamepad | Action |
|---|---|---|
| `WASD` or arrows | Left stick | Move |
| `C` | `L3` | Sprint |
| `LMB` or `J` | `RB` | Attack |
| `RMB` or `K` | `RT` | Heavy attack. Hold it to charge |
| `Shift` or `Q` | `LB` | Block. Time it to the hit for a perfect parry |
| `Space` | `A` | Dash |
| `E` | `LT` | Breath (costs 42% boil) |
| `F` | `Y` | Grapple, throw, pick things up, or finish a rival who is down |
| `R` | `B` | Finisher (needs full boil) |
| `T` | `X` | Call your companion, or shield the herd in the later courses |
| `Tab` or `MMB` | `R3` | Switch between locking on and free aim |
| `V` | D-pad right | Switch target |
| `Z` / `X` | Right stick | Turn the camera |
| `P` or `Esc` | `Start` | Pause. The fight also pauses when you leave the window |
| `M` | | Sound on or off |
| `H` | | Show or hide the controls |
| `1` to `4` | | Play as Banquet Shell, Glacier Parfait, Taro Hydra or Melon-Grove Reaper |
| `B` | | Switch between a duel and a 4-way brawl |
| `Y` | D-pad up | In practice, change what the rival does |
| `N` | | Next arena |
| `` ` `` | | Settings: difficulty, volume, vibration, HUD size and feel tuning |

Every menu also works with a controller. Move with the D-pad or left stick, choose with `A`, go back with `B`, and move a slider with left and right. On the title, `Y` changes the mode, `LB` and `RB` change the stage, and `Start` begins the fight.

**Practice** is a mode on the title. Choose what your rival does: stand still, block, repeat a quick attack, a heavy attack, a breath or a grab, or fight back. A panel lists the damage of every hit and what changed it, such as armor or a block, and adds up hits in a row. Health comes back by itself and nobody can lose. You can also keep your boil full. `Enter` starts over, which repairs the city and everyone's armor.

**Difficulty** is on the title and in Settings, and can be changed in the middle of a fight. On Easy, rivals act later and block less, and you take 35% less damage. On Hard, they attack more, react faster and block more, but don't hit harder.
