# Side Dishes

Three short playable stories that tell the tortoise's campaign from the other side of each fight. Pick a titan on the title screen while Story is selected. Each has three chapters, and each chapter opens and closes with a comic page.

| | The Water Keeper | Last of the Orchard | Three Voices |
|---|---|---|---|
| Titan | Glacier Parfait (Glacier-04) | Melon-Grove Reaper | Taro Hydra |
| About | A guardian learning that refusing is also guarding | Grief that was handed a target | Three minds told that three is too many |
| Voice | Plain and patient, counting children | Dry and sharp, counting siblings | Taro remembers, Pearl obeys, Straw asks. Goals are votes |
| 1 | Hold the harbor until a hospital ward crosses the ice | Search the raided hatchery; two seedlings are missing | Break out into the Lantern Market |
| 2 | Refuse to ship the spore-pods | Fight the tortoise, then hear the sprouts alive over the collar radio | Obey the chorus wire until it asks for too much |
| 3 | Hold the ridge road for eleven cubs | Free Glacier, then open the freight cars | Be the final boss and try not to win |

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
- Use existing art. Page and cut-in ids must be unique, and a balloon holds 125 characters at most.
- A goal has to fit on one line (48 characters).

## Files

| File | Holds |
|---|---|
| `src/campaign/side-story-yeti.js`, `-mantis.js`, `-hydra.js` | Pages, cut-ins and goals |
| `src/campaign/side-story-kit.js` | Chapter format and page helpers |
| `src/campaign/story-director.js` | Plays the chapters. Extends `CampaignDirector` |
| `src/campaign/side-save.js` | Chapter names and saved progress, kept apart from the campaign's |
| `src/ui/title-story.js` | What the title screen shows for the picked titan |

Goal types: `smash` (break buildings), `wave` (clear small prototypes), `duel` (optionally stop at `spareAt`, or `frees` the rival), `hold` (last for a time) and `stand` (stay in a marked spot).

Run `npm run test:side` to play every chapter.
