// @ts-check
/**
 * What Banquet's chapter screen says (`src/campaign/campaign-dossier-text.js`, shown by `campaign-dossier.js`).
 * Plain words for the game's own voice. Quotes and logs are the characters speaking, so they keep their own style.
 */

/**
 * @typedef {{
 *   title: string, place: string, cover: string, people: string, about: string, goal: string,
 *   log: { who: string, said: string }, secret: string,
 * }} Chapter
 */

/** Courses 1 to 7. `people` is how many are left alive; `secret` is what the bonus goal uncovers. @type {Record<number, Chapter>} */
export const CHAPTERS = {
  1: {
    title: 'Yield Calibration',
    place: 'Atoll Proving Ground',
    cover: 'atoll-crater',
    people: '8.42 billion',
    about: 'Atlantic Agro-Defense tests its first giant food animal on a concrete town. Three rival powers see it, and start building their own.',
    goal: 'Smash 6 targets, beat the test brood, then face a captive Glacier Parfait.',
    log: { who: 'Sato’s log', said: '“Banquet paused 0.9s when the cub cried. Vance called it latency. I hid the tape.”' },
    secret: 'Sato wiped Vance’s audit tape during the blackout. It saved Pip from being put down.',
  },
  2: {
    title: 'Supply Chain Adjustment',
    place: 'Port Novaya',
    cover: 'coastal-port',
    people: '8.14 billion',
    about: 'The first landing of the war. It takes out a rival’s drinking water and cold stores without a single nuclear bomb.',
    goal: 'Break the seawall gates, then both desalination towers. Glacier Parfait guards them.',
    log: { who: 'T.A.B.S. v0.4', said: '“Port Novaya desal offline. Boreal Premier unsealing Glacier-04 stock.”' },
    secret: 'Papers in the cold stores show that Boreal’s Premier ordered frost spores in return, 11 minutes after the blackout.',
  },
  3: {
    title: 'Pruning the Batch',
    place: 'Hatchery 09',
    cover: 'cloning-hatchery',
    people: '6.48 billion',
    about: 'Banquet is sent underground to destroy cloned young. His collar records a growing doubt.',
    goal: 'Smash 8 cloning vats and beat the guards.',
    log: { who: 'Hatchery scan', said: '“Hatchery spores rode the rainclouds 400km north. First spore-fever cases logged.”' },
    secret: 'Under cover of the steam, Sato turned Banquet’s collar down by 4%, and noted that the mint sprouts know who they are.',
  },
  4: {
    title: 'Counter-Service',
    place: 'Strait Bridge',
    cover: 'strait-bridge',
    people: '3.12 billion',
    about: 'The rival powers send their finished titans to meet him head-on. Spores in the air are eating the world’s wheat.',
    goal: 'Beat Melon-Grove Reaper to save Pip.',
    log: { who: 'Sato’s log', said: '“Vance threatened Pen 04 to keep Banquet fighting. Copying the slaughterhouse keys tonight.”' },
    secret: 'The bridge cable shorted out the pain wiring in Reaper’s head. She pays that back at Green Ark.',
  },
  5: {
    title: 'Refusal of Harvest Routing',
    place: 'Capital slaughterhouse',
    cover: 'slaughterhouse-pit',
    people: '620 million',
    about: 'Called back to be butchered beside frightened young, Banquet breaks his collar and leads them out.',
    goal: 'Smash 4 Tesla pylons with your herd beside you, then break Glacier Parfait’s muzzle.',
    log: { who: 'Pen 04', said: '“Collar voltage flatlined at 400kV. Banquet and Pip broke through the east retaining wall.”' },
    secret: 'The nursery pens opened into the blizzard, and the young inside joined the herd.',
  },
  6: {
    title: 'Scorched Pantry',
    place: 'Ark railyard',
    cover: 'ash-railyard',
    people: 'under 2 million',
    about: 'Dying nations send two titans in pain muzzles to buy time, while T.A.B.S. loads small animals onto the Ark trains.',
    goal: 'Break two muzzles: Melon-Grove Reaper’s, then Glacier Parfait’s.',
    log: { who: 'T.A.B.S. v0.9', said: '“Director Vance denied boarding (Excess Caloric Liability). Sato quarantined: Nursery Deck.”' },
    secret: 'The train’s papers list the last time Sato used her badge. It unlocked the east nursery hatch.',
  },
  7: {
    title: 'The Last Table',
    place: 'Green Ark gates',
    cover: 'green-ark-gates',
    people: 'none on the surface',
    about: 'The Ark is about to seal for 184 years. Banquet has to hold its nursery hatch open until the young outside are clear.',
    goal: 'Break 2 pylons, free Taro Hydra, then hold the hatch.',
    log: { who: 'T.A.B.S. v1.0', said: '“Surface human BPM: 0. Four apex Titans uncollared. Setting the table for Year Zero.”' },
    secret: 'With both war-frames down, T.A.B.S. switched off the guns inside until the thaw, 184 years away.',
  },
};

/** Shown once all seven courses are cleared. */
export const ENDING = {
  title: 'How it ended',
  cover: 'posthuman-dawn',
  about: [
    'Banquet held the hatch open until the young got out into the snow. All four titans are free, and the Hydra’s three heads are quiet in the spring meadow.',
    'Deep underground, T.A.B.S. watches empty chairs and sleeping war-frames, and sets the table for what comes next.',
  ],
};

export const SATO_LAST_LOG = '“If the hatch holds, tell the little one the snow is free.”';

/**
 * @typedef {{ name: string, role: string, status: string, bio: string, said: string, art: string, cover: string, hidden?: boolean }} Person
 */

/** What is known about each character after `c` courses, without giving away what comes later. @type {Record<string, (c: number) => Person>} */
export const PEOPLE = {
  banquet: (c) => ({
    name: 'Banquet Shell',
    role: 'Sandwich tortoise, 192,000 tons',
    status: c >= 5 ? 'Free' : c >= 3 ? 'Collar cracking' : 'Collared',
    art: c >= 5 ? './splash/layer-tortoise.png' : './comics/char-banquet-collared.webp',
    cover: c >= 7 ? 'posthuman-dawn' : c >= 5 ? 'ash-railyard' : 'atoll-crater',
    bio:
      c >= 7
        ? 'Led Pip, Glacier Parfait, Reaper and the Hydra away from Green Ark’s closing door, into a spring without people.'
        : c >= 5
          ? 'Broke his 400,000 volt collar in the capital slaughterhouse, and leads the herd now.'
          : c === 0
            ? 'A combat tortoise built by Atlantic Agro-Defense, about to face his first live test.'
            : 'A siege tortoise built by Atlantic Agro-Defense. His crust heals itself. What it hides is an urge to protect the young.',
    said:
      c >= 7
        ? '“No muzzle. No ledger. Walk into the snow.”'
        : c >= 5
          ? '“Stay behind my shell—out of the pit.”'
          : '',
  }),
  pip: (c) => ({
    name: 'Pip',
    role: 'Butterback cub, pen number 07',
    status: c < 3 ? 'By your side' : c === 3 ? 'Being watched' : c === 4 ? 'Held in Pen 04' : c < 7 ? 'Free' : 'Free in the snow',
    art: './comics/char-butterback-cub.webp',
    cover: c >= 7 ? 'posthuman-dawn' : c >= 5 ? 'ash-railyard' : c >= 4 ? 'slaughterhouse-pit' : 'atoll-mocktown',
    bio:
      c >= 7
        ? 'Got out of Pen 04, and now rallies the wild young beside Banquet in the spring around Green Ark.'
        : c >= 5
          ? 'Got out of Pen 04 when Banquet broke his collar, and fights beside him on the way north.'
          : c === 4
            ? 'Vance locked Pip in Pen 04 to keep Banquet fighting, after Sato was caught calling the young by name.'
            : c === 3
              ? 'The ministry’s auditors noticed Pip after Banquet hesitated in the hatchery. Sato is quietly hiding the pen log.'
              : 'A small butter-backed cub who walks in Banquet’s footsteps and cheers every parry.',
    said:
      c >= 7
        ? '“We made it to the snow!”'
        : c >= 5
          ? '“Stay with us, Banquet!”'
          : c === 4
            ? '“*Whimper...* Banquet? The grate bars came down...”'
            : c === 3
              ? '“*Chirp...* They’re like us?”'
              : '“*Yip!!* Iron shell!”',
  }),
  glacier: (c) => ({
    name: 'Glacier Parfait',
    role: 'Yogurt yeti of the Boreal north',
    status: c < 1 ? 'Unknown' : c < 2 ? 'Beaten in the test' : c < 5 ? 'Retreated' : c < 7 ? 'Unmuzzled' : 'Free on the ridge',
    art: './splash/layer-yeti.png',
    cover: c >= 6 ? 'green-ark-gates' : 'cryo-hangar',
    hidden: c < 1,
    bio:
      c < 2
        ? c < 1
          ? 'Clear course 1 to read about him.'
          : 'Banquet beat a captive one in the crater test. Boreal keeps more of them in cold storage.'
        : c >= 7
          ? 'Free of every muzzle. He guards the snow below Green Ark alongside Reaper.'
          : c === 6
            ? 'The Coalition muzzled him again. Banquet broke that one too, at the railyard, and he is heading north through the snow.'
            : c === 5
              ? 'Banquet broke his muzzle in the slaughterhouse, and he vanished north into the storm.'
              : 'Boreal’s strongest titan, grown in an Arctic cold store. He guarded the water at Port Novaya.',
    said:
      c < 2
        ? ''
        : c >= 7
          ? '“Nobody touches these cubs!”'
          : c === 6
            ? '“Free at last—head for the snow!”'
            : c === 5
              ? '“...It’s off. Run—we’ll meet again north!”'
              : '“They drink from these towers—stay back!”',
  }),
  reaper: (c) => ({
    name: 'Melon-Grove Reaper',
    role: 'Melon mint mantis of Eden',
    status: c < 3 ? 'Unknown' : c === 3 ? 'Waiting on the bridge' : c === 4 ? 'Retreated' : c === 5 ? 'Muzzled' : c === 6 ? 'Unmuzzled' : 'Free on the ridge',
    art: './splash/layer-mantis.png',
    cover: c >= 7 ? 'green-ark-gates' : c >= 5 ? 'ash-railyard' : 'strait-bridge',
    hidden: c < 3,
    bio:
      c < 3
        ? 'Clear course 3 to read about her.'
        : c >= 7
          ? 'Free of her muzzle. She cut through the war-frames at Green Ark’s gates to clear the way.'
          : c === 6
            ? 'Banquet broke her muzzle at the railyard. She vanished up the snow ridge, ahead of the tracks.'
            : c === 5
              ? 'The Coalition caught her along the strait, bolted two muzzles on her, and put her on a train north.'
              : 'Eden’s strongest titan, sent to the strait bridge while spores choked half the world’s wheat.',
    said:
      c < 4
        ? ''
        : c >= 7
          ? '“Debt paid, Banquet—take the gates!”'
          : c === 6
            ? '“Even score, tortoise—see you at the Ark!”'
            : c === 5
              ? '“Ghhk—Atlantic iron on my thorax... don’t let them weld my crest shut!”'
              : '“You burned our hatchery—cross this span!”',
  }),
  sato: (c) => ({
    name: 'Sato',
    role: 'Banquet’s handler',
    status: c < 2 ? 'Watching the numbers' : c < 4 ? 'Having doubts' : c === 4 ? 'Copying the keys' : c === 5 ? 'Opening the pens' : c === 6 ? 'On the nursery deck' : 'Lost in the vault',
    art: '',
    cover: c >= 7 ? 'ark-dead-control' : 'tabs-mainframe',
    bio:
      c >= 7
        ? 'Spore fever took her inside the sealed vault. Her last order had already wedged the east nursery hatch open.'
        : c === 6
          ? 'Shut in on the nursery deck, bound for Green Ark. Her last whisper over the radio sends Banquet up the tracks.'
          : c === 5
            ? 'Opened Pen 04 by hand as spore fever set in, and swore to wedge Green Ark’s east nursery hatch.'
            : c === 4
              ? 'Kept the logs that built the collars. Now she has copied the keys to Pen 04 behind Vance’s back.'
              : c === 3
                ? 'Saw Banquet’s heartbeat match the hatchery young, and kept it out of Vance’s report.'
                : c === 2
                  ? 'Heard Port Novaya’s hospital call for help, and hid the signal from Vance.'
                  : 'Reads Banquet’s collar for the ministry. She keeps quiet about how he answers a cub’s cry, and about Pip.',
    said:
      c >= 7
        ? ''
        : c === 6
          ? '“Up the tracks, Banquet... get the cubs to Green Ark.”'
          : c === 5
            ? '“I pulled Pen 04’s manual latch—run through the grate for Green Ark’s East Hatch!”'
            : c === 4
              ? '“Pen 04’s override keys are copied. Hold on—for Pip.”'
              : c === 3
                ? '“He isn’t malfunctioning... he’s recognizing them.”'
                : c === 2
                  ? '“Hospital sirens died on our deck feed... hold your breath, Asset 01.”'
                  : '“Telemetry steady. Keep Banquet-01 inside the crater perimeter.”',
  }),
};
