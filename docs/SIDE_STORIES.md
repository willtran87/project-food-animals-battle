# Side Dishes

Three short playable stories that tell the tortoise's campaign from the other side of each fight. Pick a titan on the title screen while Story is selected. Each has three chapters, and each chapter opens and closes with a comic page.

| | The Water Keeper | Last of the Orchard | Three Voices |
|---|---|---|---|
| Titan | Glacier Parfait (Glacier-04) | Melon-Grove Reaper | Taro Hydra |
| About | A guardian learning that refusing is also guarding | Grief that was handed a target | Three minds told that three is too many |
| Voice | Plain and patient, counting children | Dry and sharp, counting siblings | Taro remembers, Pearl obeys, Straw asks. Goals are votes |
| Plays by | Protecting: small ones cross the map and need cover | Searching: listen, follow, open the right door | Deciding: three heads pull three ways |
| 1 | Lead eleven hospital beds over an ice road, refreezing the breaks, while the tortoise attacks | Cut the burn lines, visit six vats, then follow buttery footprints from the empty two | Break the humming towers, then pick two of three wishes. The pick changes the last fight |
| 2 | Break the spore stores, then stop every truck before it reaches a well | Fight the tortoise, then follow the radio masts down the bridge and hear the sprouts alive | Obey the chorus wire until it asks for too much, then tear it out while it shocks you |
| 3 | Silence the ridge guns, then lead eleven cubs up the mountain in your footprints | Free Glacier, open the four freight cars that chirp, and lead the cubs to the grass | Be the final boss, try not to win, and step aside to let the young in |

## Where they meet the campaign

| Chapter | When (before the Ark seals) | Campaign link |
|---|---|---|
| Yeti 1 | 29 months | Course 2. The hospital band Sato jams is Ward 6, whose children call him Snowman |
| Yeti 2 | 28 months | The Premier's spore-pod order, from the end of Course 2 |
| Yeti 3 | Hour Zero | Course 7, on the slope |
| Mantis 1 | 20 months | Just after the Course 3 raid. The two mint-sprouts in Pen 04 are Seven and Eight |
| Mantis 2 | 12 months | Course 4. She lets Eden believe she lost |
| Mantis 3 | 3 weeks | Course 6, after her own muzzle breaks. She helps with Glacier's |
| Hydra 1 | 38 months, then 20 | Course 1's rumor that Jade woke a Hydra, then T.A.B.S. v0.6 requisitioning it in Course 3 |
| Hydra 2 | 13 months | Ends with the move to the Green Ark that Course 4 reports |
| Hydra 3 | Hour Zero | Course 7, from the gate |

## Canon

Checked on 2026-12-24 against `TIMELINE.md` in the Harvest Friends continuum folder. `tests/side-stories.test.mjs` guards the dates, the T.A.B.S. versions and the first two rules.

- No people are alive after the Ark seals. Ward 6 crosses the ice; what became of them later is not told.
- Wren belongs to *Food Animals: Revolt*. Check the other games before naming anyone.
- T.A.B.S. is v0.4 at 29 months, v0.6 at 20, v0.8 at 12, v0.9 at 5 and v1.0 at Hour Zero.
- Glacier-04 wears a Boreal collar from the start. The tortoise breaks his muzzle in Course 5 and again in Course 6.
- Reaper-02 already wears a pain-muzzle on the bridge.
- In Course 7 all three Hydra heads are on the chorus wire, so the side story routes them through Pearl instead of switching two off.
- The tortoise breaks the two pylons in Course 7. In the Hydra's telling she broke them too, and lets him take the credit.
- The Ark's main gates close. What stays open is the nursery hatch.

## Rules for new chapters

- Nobody dies. Rivals are spared, freed or outlasted.
- A page in one of the story maps shows that map: `scene('ice-road')` in the kit. Anywhere else, use the campaign's art with `shot`.
- Page and cut-in ids must be unique, and a balloon holds 125 characters at most.
- A goal has to fit on one line (48 characters).
- Convoys and cubs are never hurt. They stop, or hide in the snow, until the danger is gone.

## Maps

Every chapter has its own map. Each borrows the weather, light and sound of an existing arena (`theme`) and brings its own ground, buildings and edges (`bounds`). Skirmish menus do not list them. The camera sits further back than in a normal fight.

| Chapter | Map | Size in units |
|---|---|---|
| Yeti 1 | Ice road from a hospital quay to the far shore | 92 × 264 |
| Yeti 2 | Valley with a depot and three wells | 188 × 178 |
| Yeti 3 | Three terraces up to the Ark's nursery hatch | 128 × 228 |
| Mantis 1 | Hatchery hub with four galleries cut into rock | 188 × 188 |
| Mantis 2 | Suspension bridge | 46 × 292 |
| Mantis 3 | Freight terminus with a gap in the fence | 136 × 220 |
| Hydra 1 | Lantern district: tea garden, firework yard, laboratory | 180 × 174 |
| Hydra 2 | Calibration range | 120 × 232 |
| Hydra 3 | The Ark gate, seen from inside | 168 × 164 |

`tests/side-stories.test.mjs` checks each map: every goal has a clear road around the buildings, convoys never cross a house, no scenery can be walked through, and every colour exists.

## Files

| File | Holds |
|---|---|
| `src/campaign/side-story-yeti.js`, `-mantis.js`, `-hydra.js` | Pages, cut-ins and goals |
| `src/campaign/side-story-kit.js` | Chapter format and page helpers |
| `src/campaign/story-director.js` | Plays the chapters. Extends `CampaignDirector` |
| `src/campaign/story-field.js` | Convoys, cubs, trucks, places to search and votes |
| `src/campaign/story-actors.js` | The shapes of the small things on the map |
| `src/world/story-maps-yeti.js`, `-mantis.js`, `-hydra.js` | The nine maps |
| `src/world/story-terrain.js`, `story-arenas.js` | Map building pieces, and the list of maps |
| `public/comics/bg-story-*.jpg` | Sixteen page backgrounds, painted from the maps by `cinematics/comic-plates` |
| `src/campaign/side-save.js` | Chapter names and saved progress, kept apart from the campaign's |
| `src/ui/title-story.js` | What the title screen shows for the picked titan |

Goal types: `smash` (break buildings), `wave` (clear small prototypes), `duel` (optionally stop at `spareAt`, or `frees` the rival), `hold` (last for a time) and `stand` (stay in a marked spot).

Goal types run by `story-field.js`:

| Type | What the player does |
|---|---|
| `escort` | Keep a convoy moving along `path`. Stand by a break (`gaps`) to refreeze it. The convoy stops when a fight comes close. With `shy`, it stops when the player does |
| `gather` | Find cubs at `dens` and walk them to `at`. They follow the player's footprints and hide from enemies |
| `intercept` | Break `trucks` before they unload |
| `search` | Visit `spots`. With `quiet`, only live ones make rings; with `cut2open`, the player has to strike them |
| `vote` | Visit `need` of the `options`. The Hydra's picks heal, weaken the next wave, or remove one enemy |

Any stage can have a time limit (`limit`, `limitWord`).

Run `npm run test:side` to play every chapter.
