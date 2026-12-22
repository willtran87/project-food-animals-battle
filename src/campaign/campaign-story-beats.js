// @ts-check
/**
 * Off the Menu — Live 3D World-Space Story Barks & Per-Course Optional Bonus Directives (`src/campaign/campaign-story-beats.js`).
 * Makes every Campaign Course feel emotionally alive in 3D space and rewards story-aligned environmental play with
 * a Yield Mastery boost (+1 grade tier) and persistent gold star (`★`) in the Strategic Escalation Dossier.
 */
import { clamp } from '../core/util.js';
import { TUNE } from '../core/tune.js';
import { COURSE_COMIC_BUNDLES, ISSUE_4_BEAM_CLASH_CUTIN } from './comic-data-late.js';
import { isCampBldDown } from '../world/campaign-setpieces-geo.js';
import { emitObjectiveDemolishedPayoff } from '../world/destruction-fx.js';
import { scheduleNarAudio } from '../core/narrative-audio.js';

const OBJ_PAYOFF_KINDS = new Set([
  'mock_block', 'test_bunker', 'power_substation', 'radar_mast', 'seawall_gate', 'desalination_tower', 'cryo_warehouse',
  'container_stack', 'cloning_vat', 'suspension_pylon', 'broiler_gantry', 'nursery_pen',
  'ark_train_loader', 'proto_warframe_turret', 'ark_umbilical_pylon',
]);

export function resetCampaignStoryFlags(dir) {
  if (!dir) return;
  const g = dir.game;
  for (const r of [g?.yeti, g?.basilisk, g?.mantis]) {
    if (!r) continue;
    r._restraintMode = null; r._libBarkDone = false; r._campPhase2 = false; r._collarOverload = false;
    r._tetherShockT = 0; r._c5NovaWarnT = 0; r._armorBarkDone = false; r._toppleBarkDone = false; r._c7LowCrownBark = false;
    r._c6LowPleaBark = false;
  }
  dir.herdShieldCd = 0;
  const da = /** @type {any} */ (dir);
  const flagKeys = [
    '_c6FirstFreedShown', 'bonusDone', '_bossPhase2Active', '_barkStartDone', '_barkMidDone', '_barkBossDone',
    '_barkBulkheadDone', '_c1RadarBarkDone', '_c2RadioJamDone', '_c3SporeCutinDone', '_c4OverdriveAtmos',
    '_c4BeamCutinDone', '_allPensAnnounced', '_satoFarewellDone', '_c6SatoWhisper', '_c6TabsAlert',
    '_c6DerailCutinDone', '_c6RationBarkDone', '_c7TurretBark', '_c7ReaperCameo', '_c7YetiCameo',
    '_c7PipHoldBark', '_c7TabsHoldWarn', '_c1LowHpBark', '_c1KoPipBark', '_c2ValveBarkDone', '_c2TowerNudge',
    '_c4LowHpBark', '_c4FlareBarkDone', '_c5LowHpBark', '_c5SurgeVanceDone', '_c3AlphaPhase2',
    '_rallyBarkLatched', '_beamClashBarkDone',
    '_c2LowHpBark', '_c7FirstUmbBark', '_c7ValveBarkDone', '_c7PenBarkDone',
    '_c2PipIntro', '_c3AlphaKoBark', '_c7HydraBlessBark', '_escapeWaveCheerDone',
    '_c1AllRadarsDone', '_c2BothTowersBark', '_c4ParryBarkDone', '_c6ShuttleHitBark',
  ];
  for (const k of flagKeys) da[k] = false;
  da._leashBonusNote = '';
  da._c5VanceEscalated = 0; da._seenPens = 0; da._c6WaveBElapsed = 0; da._c7CameoT = 0; da._c2SirenTimer = 0;
  da._c3AlphaLeapCd = 3.2; da._c3AlphaTeleT = 0;
  da._objNotified = new Set();
  da._seenAllyIds = new Set(['sandwich_tortoise', 'melon_mint_mantis']);
  for (const m of g?.minions?.pool || []) /** @type {any} */ (m)._lowHpWarned = false;
}

/** @type {Record<number, { short: string, title: string, detail: string }>} */
export const COURSE_BONUS_OBJECTIVES = {
  1: {
    short: '★ BONUS: TRIGGER CENTRAL RELAY EMP [F]',
    title: 'SATO’S TAPE CRACKED!',
    detail: 'Telemetry Relay EMP jammed Vance’s audit (+20 Boil • +1 Yield Tier)!',
  },
  2: {
    short: '★ BONUS: RUPTURE 2 CRYO-WAREHOUSES',
    title: 'CRYO-CHAIN SHATTERED!',
    detail: 'Both Port Cryo-Warehouses ruptured (+20 Boil • +1 Yield Tier)!',
  },
  3: {
    short: '★ BONUS: VENT BIO-SUMP VALVE [F]',
    title: 'STEAM COVER HELD!',
    detail: 'Sato dropped collar gain -4% under steam cover (+25 Boil • +1 Yield Tier)!',
  },
  4: {
    short: '★ BONUS: SNAP HIGH-VOLTAGE BRIDGE CABLE [F]',
    title: 'SPAN CABLE SNAPPED!',
    detail: 'Arc whip cracked Reaper’s pain-muzzle early (+20 Boil • +1 Yield Tier)!',
  },
  5: {
    short: '★ BONUS: SMASH A NURSERY HOLDING PEN',
    title: 'NURSERY PENS BREACHED!',
    detail: 'Freed Juvenile joined your Herd Pack (+25 Boil • +1 Yield Tier)!',
  },
  6: {
    short: '★ BONUS: DERAIL ARMORED ARK SHUTTLE [F]',
    title: 'SEED-TRAIN DERAILED!',
    detail: 'Shuttle wreckage stunned Kill-Team & spilled Bio-Rations (+1 Yield Tier)!',
  },
  7: {
    short: '★ BONUS: SILENCE 2 PROTO-WARFRAME TURRETS',
    title: 'WAR-FRAME GRID SILENCED!',
    detail: 'T.A.B.S. exterior laser battery crippled (+25 Boil • +1 Yield Tier)!',
  },
};

/**
 * Count demolished OR volatile-ruptured buildings of `kinds` so bonus targets match player-visible `"RUPTURED!"` events.
 * @param {any} city
 * @param {string[]} kinds
 * @param {boolean} [countVolatile=false]
 */
function countDown(city, kinds, countVolatile = false) {
  let c = 0;
  for (const b of city?.buildings || []) {
    if (!kinds.includes(b.kind)) continue;
    if (b.destroyed || (countVolatile && b.volatileTriggered)) {
      c++;
      continue;
    }
    const cells = b.cells || [];
    if (cells.length > 0) {
      let br = 0;
      for (let i = 0; i < cells.length; i++) if (cells[i].stage >= 2) br++;
      if (br >= Math.max(1, Math.ceil(cells.length * 0.55))) c++;
    }
  }
  return c;
}

/**
 * Step live 3D world-space story speech bubbles and optional per-course Bonus Story Directives.
 * @param {any} dir
 * @param {number} dt
 */
export function stepCampaignStoryBeats(dir, dt) {
  const g = dir.game;
  const p = g.player;
  const num = dir.courseNum;
  if (!p?.isAlive) return;

  const bark = (/** @type {any} */ actor, /** @type {string} */ txt, /** @type {'ally'|'alert'|'hero'|'free'|'comms'|'tabs'} */ style = 'hero', dur = 2.6) => {
    g.hud?.spawnWorldBark?.(actor, txt, style, dur);
  };
  const pip = g.minions?.pool?.find((/** @type {any} */ m) => m.owner === p && m.isAlive && m.spec.id === 'butterback') || null;
  dir._objNotified ||= new Set();
  for (const bld of g.city?.buildings || []) {
    if (OBJ_PAYOFF_KINDS.has(bld.kind) && !dir._objNotified.has(bld) && isCampBldDown(bld)) {
      dir._objNotified.add(bld);
      const lbl = bld.kind.replace(/_/g, ' ').toUpperCase();
      emitObjectiveDemolishedPayoff(g, bld, bld.kind === 'nursery_pen' ? 'NURSERY PEN FREED!' : `${lbl} SHATTERED!`);
    }
  }

  // 1. Opening & Phase-Milestone 3D World-Space Barks + Collar-Shock VFX + Pip Vocal Cues
  if (!dir._barkStartDone && dir.phaseTimer >= 0.95) {
    dir._barkStartDone = true;
    if (num === 1 && pip) {
      bark(pip, '*YIP!* RIGHT BEHIND YOU!', 'ally', 2.8);
      g.audio?.playPipVocal?.('yip');
    } else if (num === 2) {
      bark(p, '⚡ LEASH 97.8% — PUSH NORTH', 'alert', 2.5);
    } else if (num === 3 && pip) {
      bark(pip, '*CHIRP...* STRANGE SMELL...', 'ally', 2.6);
      g.audio?.playPipVocal?.('chirp');
    } else if (num === 4) {
      bark(p, '⚡ PIP HELD IN PEN 04 — END THIS!', 'alert', 2.9);
      if (g.mantis?.isAlive) bark(g.mantis, '✦ YOU BURNED OUR HATCHERY—CROSS THIS SPAN!', 'alert', 2.9);
    } else if (num === 5) {
      bark(p, '★ OFF THE MENU!!', 'free', 3.0);
      g.fx?.burst?.(p.x, 14.5, p.z, { count: 24, colors: [0xffe466, 0x72f8ff, 0xffffff], speed: 24, size: 0.78, life: 0.72, upBias: 1.05 });
      if (dir._introSkipped) g.audio?.playCollarShatter?.();
      if (pip) {
        bark(pip, '★ FREE!! RUN!', 'ally', 2.8);
        g.audio?.playPipVocal?.('cheer');
      }
    } else if (num === 6 && g.mantis?.isAlive) {
      bark(g.mantis, '✦ NO FLAGS LEFT—ONLY IRON ON OUR JAWS!', 'alert', 2.9);
    } else if (num === 7 && g.basilisk?.isAlive) {
      bark(g.basilisk, '❖ THREE HEADS... ONE CHAIN... SEVER THE PYLONS...', 'alert', 3.2);
    }
  }

  const shockCollar = () => {
    p._collarShockT = 0.85;
    g.fx?.ring?.(p.x, p.z, 1.4, 9.5, 0x72eeff, 0.34);
    g.fx?.burst?.(p.x, 14.5, p.z, { count: 16, colors: [0x72eeff, 0xffffff, 0xff7248], speed: 18, size: 0.7, life: 0.55 });
    g.soulsCam?.addShake?.(0.55);
    g.audio?.playTeslaArc?.(0.65);
  };

  if (num === 1 && !dir._c1RadarBarkDone && countDown(g.city, ['radar_mast']) >= 1) {
    dir._c1RadarBarkDone = true;
    bark(p, '⚡ TELEMETRY MAST DOWN — ONE EYE OFF MY SHELL!', 'hero', 2.6);
  }
  if (num === 1 && !dir._c1AllRadarsDone && g.city.buildings.some((/** @type {any} */ b) => b.kind === 'radar_mast') && g.city.buildings.every((/** @type {any} */ b) => b.kind !== 'radar_mast' || isCampBldDown(b))) {
    dir._c1AllRadarsDone = true;
    bark(p, '⚡ VANCE PA: “SPOTTER MASTS BLINDED! HOLD CRUISER SALVOS!”', 'comms', 2.8);
    g.audio?.playVanceChime?.(false);
  }
  if (num === 1 && dir.phase === 'specimen_boss') {
    const yMax = g.yeti?._campaignMaxHp || g.yeti?.spec?.maxHp || 1;
    if (g.yeti?.isAlive && !dir._c1LowHpBark && g.yeti.hp <= yMax * 0.22) {
      dir._c1LowHpBark = true;
      bark(g.yeti, '❄ ...NO... COLLAR AT MAX—END IT!', 'alert', 2.8);
    } else if (g.yeti && !g.yeti.isAlive && !dir._c1KoPipBark && pip) {
      dir._c1KoPipBark = true;
      bark(pip, '*WHIMPER...* BANQUET, HIS TEETH WERE SHAKING...', 'ally', 2.9);
      scheduleNarAudio(() => g.audio?.playPipVocal?.('whimper'), 450);
    }
  }
  if (num === 1 && dir._hesitationShown && !dir._barkMidDone) {
    dir._barkMidDone = true;
    shockCollar();
    if (pip) {
      /** @type {any} */ (pip)._hesitateTimer = 4.0;
      bark(pip, '*WHIMPER...* THEY’RE CUBS!', 'alert', 3.1);
      g.audio?.playPipVocal?.('whimper');
    }
    bark(p, '⚡ LEASH +12% SHOCK!', 'alert', 2.6);
  } else if (num === 2) {
    if (dir._halfCutinShown) {
      dir._c2SirenTimer = (dir._c2SirenTimer || 0) + dt;
      if (dir._c2SirenTimer >= 1.4 && !dir._barkMidDone) {
        dir._barkMidDone = true;
        shockCollar();
        g.audio?.playDistressSirenSnap?.(true);
        if (pip) {
          bark(pip, '*WHIMPER!* THEY MUTED THE HOSPITAL!', 'alert', 3.0);
          g.audio?.playPipVocal?.('whimper');
        }
      }
    }
    if (num === 2 && !dir._c2PipIntro && (dir.courseElapsed || 0) > 1.0 && pip) {
      dir._c2PipIntro = true;
      bark(pip, '*YIP!* FREEZING WIND—STAY CLOSE!', 'ally', 2.4);
      g.audio?.playPipVocal?.('yip');
    }
    if (!dir._c2RadioJamDone && g.arenaEnv?.setpieces?.campSet?.seawallOpen) {
      dir._c2RadioJamDone = true;
      g.audio?.playDistressSirenSnap?.(false);
      bark(p, '⚡ HARBOR SIRENS WAILING — CRUSH THE CRYO TOWERS!', 'alert', 2.8);
    }
    if (!dir._c2ValveBarkDone && g.arenaEnv?.setpieces?.campSet?.valveUsed) {
      dir._c2ValveBarkDone = true;
      bark(p, '❄ CRYO-MANIFOLD RUPTURED — CHILL THE PORT GUARD!', 'hero', 2.6);
    }
    if (dir.phase === 'siege_core') {
      if (!dir._barkBossDone) {
        dir._barkBossDone = true;
        if (g.yeti?.isAlive) bark(g.yeti, '❄ THEY DRINK FROM THESE TOWERS—STAY BACK!', 'alert', 3.0);
        if (pip) {
          bark(pip, '*YIP!* HOSPITAL SIREN—!', 'alert', 2.7);
          g.audio?.playPipVocal?.('whimper');
        }
      }
      const towersDown = countDown(g.city, ['desalination_tower']);
      if (towersDown === 1 && !dir._c2TowerNudge && g.yeti?.isAlive) {
        dir._c2TowerNudge = true;
        bark(p, '⚡ ONE TOWER DOWN — TOPPLE THE TWIN PILLAR!', 'hero', 2.6);
      } else if (towersDown >= 2 && !dir._c2BothTowersBark && g.yeti?.isAlive) {
        dir._c2BothTowersBark = true;
        bark(g.yeti, '❄ BOTH TOWERS GONE... FOUR MILLION DRY...', 'alert', 3.1);
        g.audio?.playPipVocal?.('whimper');
      }
      if (!dir._c2LowHpBark && g.yeti?.isAlive && g.yeti.hp <= (g.yeti._campaignMaxHp || g.yeti.spec.maxHp) * 0.22) {
        dir._c2LowHpBark = true;
        bark(g.yeti, '❄ COLLAR’S SMOKING... JUST DROP ME...', 'alert', 2.8);
      }
    }
  } else if (num === 3 && dir._hesitationShown && !dir._barkMidDone) {
    dir._barkMidDone = true;
    g.fx?.ring?.(p.x, p.z, 1.8, 14.5, 0x6effb0, 0.52);
    shockCollar();
    const sprout = dir._waveMinions?.find((/** @type {any} */ m) => m.isAlive);
    if (sprout) bark(sprout, '*CHEEP!* DON’T CRUSH!', 'ally', 3.1);
    if (pip) {
      /** @type {any} */ (pip)._hesitateTimer = 4.0;
      bark(pip, '*CHIRP...* THEY’RE LIKE US?', 'ally', 3.0);
      g.audio?.playPipVocal?.('chirp');
    }
  } else if (num === 3 && !dir._c3AlphaKoBark && dir._waveMinions?.some((/** @type {any} */ m) => m._isEliteAlpha && !m.isAlive)) {
    dir._c3AlphaKoBark = true;
    if (pip) bark(pip, '*CHIRP...* EVEN THEIR ELDER WAS STILL GROWING.', 'ally', 2.9);
  } else if (num === 3 && !dir._c3SporeCutinDone && countDown(g.city, ['cloning_vat']) >= 6) {
    dir._c3SporeCutinDone = true;
    const sporeCut = COURSE_COMIC_BUNDLES[3]?.cutIns?.spore_cough;
    if (sporeCut) dir.cutIn?.trigger?.(sporeCut);
    bark(p, '⚡ SATO (COUGHING): “SPORES IN THE VENTS—DON’T BREATHE THIS!”', 'comms', 3.2);
  } else if (num === 4) {
    if (dir._halfCutinShown && !dir._barkMidDone) {
      dir._barkMidDone = true;
      bark(p, '★ SATO: “VANCE THREATENED PEN 04 — SURVIVE FOR PIP!”', 'comms', 3.2);
      if (g.mantis?.isAlive) bark(g.mantis, '✦ YOUR LEASH CRACKS TOO, ATLANTIC?!', 'alert', 2.9);
    }
    if (!dir._c4LowHpBark && g.mantis?.isAlive && g.mantis.hp <= (g.mantis._campaignMaxHp || g.mantis.spec.maxHp) * 0.22) {
      dir._c4LowHpBark = true;
      bark(g.mantis, '✦ YOUR EYES AREN’T MINE—BUT THE COLLAR’S THE SAME!', 'free', 3.0);
    }
    if (!dir._c4FlareBarkDone && g.arenaEnv?.setpieces?.campSet?.flareUsed) {
      dir._c4FlareBarkDone = true;
      bark(p, '⚡ NAVAL BARRAGE DROPPED ON THE SPAN!', 'hero', 2.6);
    }
    if (dir._bossPhase2Active && !dir._c4OverdriveAtmos) {
      dir._c4OverdriveAtmos = true;
      g.pixel?.pulseWorldLight?.(0, 14.0, 0, 0x56f598, 1.55);
      bark(p, '★ EMERALD SPORE CLOUD — HOLD THE SPAN!', 'free', 2.9);
    }
  } else if (num === 5) {
    const c5Down = countDown(g.city, ['power_substation']);
    if (c5Down >= 1 && (dir._c5VanceEscalated || 0) < 1) {
      dir._c5VanceEscalated = 1;
      bark(p, '⚡ VANCE PA: “SECURITY! SHOOT THAT ROGUE SHELL!”', 'comms', 2.6);
    } else if (c5Down >= 3 && (dir._c5VanceEscalated || 0) < 2) {
      dir._c5VanceEscalated = 2;
      bark(p, '⚡ VANCE PA: “SEAL THE VAULT DOORS—WE LOST THE PIT!”', 'comms', 2.6);
    }
    if (!dir._c5SurgeVanceDone && g.arenaEnv?.setpieces?.campSet?.broilerSurged) {
      dir._c5SurgeVanceDone = true;
      bark(p, '⚡ VANCE PA: “WHO OPENED THE BROILER MANIFOLD?! GET OUT!”', 'comms', 2.8);
    }
    if (dir.phase === 'specimen_boss' && g.yeti?.isAlive) {
      if (!dir._barkBossDone) {
        dir._barkBossDone = true;
        bark(g.yeti, '❄ AT PORT NOVAYA YOU HAD NO CHOICE—THIS COLLAR DRIVES US BOTH!', 'alert', 3.1);
        if (pip) {
          bark(pip, '*YIP!* IT’S THE ICE GIANT FROM THE PORT—BREAK HIS MUZZLE!', 'ally', 2.9);
          g.audio?.playPipVocal?.('yip');
        }
      }
      if (!dir._c5LowHpBark && g.yeti.hp <= (g.yeti._campaignMaxHp || g.yeti.spec.maxHp) * 0.22) {
        dir._c5LowHpBark = true;
        bark(g.yeti, '❄ LEFT CLASP’S CRACKED—ONE MORE IMPACT!!', 'free', 2.8);
      }
    }
  } else if (num === 6) {
    if (dir._halfCutinShown && !dir._barkBossDone && g.yeti?.isAlive) {
      dir._barkBossDone = true;
      bark(g.yeti, '❄ THEY BOLTED ME AGAIN—END IT!!', 'alert', 3.0);
      if (pip) {
        bark(pip, '*YIP!* WATCH THE FLANK!', 'ally', 2.7);
        g.audio?.playPipVocal?.('yip');
      }
    }
    const justWhispered = dir._halfCutinShown && ((dir._c6WaveBElapsed || 0) >= 9.0 || (dir._c6FirstFreedShown && dir._barkMidDone)) && !dir._c6SatoWhisper;
    if (justWhispered) {
      dir._c6SatoWhisper = true;
      bark(p, '★ SATO (STATIC): “EAST NURSERY HATCH WEDGED OPEN—FOLLOW THE RAILS...”', 'comms', 3.2);
      g.audio?.playSatoComms?.(true);
    }
    if (!dir._c6TabsAlert && g.arenaEnv?.setpieces?.campSet?.trainWarned) {
      dir._c6TabsAlert = true;
      bark(p, '⚠ T.A.B.S.: SHUTTLE DISPATCHED ON CENTER TRACK!', 'tabs', 2.6);
    }
    if (!dir._c6ShuttleHitBark && (g.arenaEnv?.setpieces?.campSet?.passHitBosses || 0) > 0) {
      dir._c6ShuttleHitBark = true;
      bark(p, '⚠ T.A.B.S.: COALITION UNIT STRUCK BY SHUTTLE-04!', 'tabs', 2.6);
    }
    if (!dir._c6DerailCutinDone && g.arenaEnv?.setpieces?.campSet?.trainDerailed) {
      dir._c6DerailCutinDone = true;
      const derailCut = COURSE_COMIC_BUNDLES[6]?.cutIns?.tabs_derail;
      if (derailCut) dir.cutIn?.trigger?.(derailCut);
      if (pip) bark(pip, '★ KEEP BACK FROM THE RAILS, BANQUET!', 'ally', 2.6);
    }
    if (!dir._c6RationBarkDone && (g.arenaEnv?.setpieces?.campSet?.rationHealFlash || 0) > 0 && pip) {
      dir._c6RationBarkDone = true;
      bark(pip, '*CHOMP!* CLEAN SEAWEED—NO SALT IN THESE!', 'ally', 2.6);
      g.audio?.playPipVocal?.('cheer');
    }
    for (const r of g.rivals || []) {
      if (!r?.isAlive || r._c6LowPleaBark) continue;
      const rMax = r._campaignMaxHp || r.spec.maxHp;
      if (r.hp <= rMax * 0.24) {
        r._c6LowPleaBark = true;
        r._collarOverload = true;
        bark(r, r.spec.id === 'yogurt_yeti' ? '❄ THIS IRON’S CRACKING—FINISH THE CLASP!!' : '✦ ONE CLEAN BLOW ON THE JAW-BOLT—SHATTER IT!!', 'free', 3.0);
      }
    }
    if (dir._c6FirstFreedShown && !dir._barkMidDone) {
      dir._barkMidDone = true;
      if (!justWhispered) bark(p, '★ ONE MUZZLE DOWN — FREE THE LAST!', 'free', 3.0);
      const remBoss = g.rivals?.find((/** @type {any} */ r) => r?.isAlive);
      if (remBoss) {
        bark(remBoss, remBoss.spec.id === 'yogurt_yeti' ? '❄ ONE OF US GOT CLEAR—NOW BREAK MINE!!' : '✦ HE’S FREE—SHATTER THIS MUZZLE TOO!!', 'free', 3.0);
      }
    }
  } else if (num === 7) {
    if (!dir._c7TurretBark && (g.arenaEnv?.setpieces?.campSet?.turretWarnTimer || 0) > 0) {
      dir._c7TurretBark = true;
      bark(p, '⚠ T.A.B.S. v1.0: WAR-FRAME TURRET LASER LOCK!', 'tabs', 2.4);
    }
    if (dir._umbilicalsSevered === 1 && !dir._c7FirstUmbBark && g.basilisk?.isAlive) {
      dir._c7FirstUmbBark = true;
      bark(g.basilisk, '❖ FIRST VOICE FREE—CUT THE SECOND CONDUIT!!', 'free', 2.9);
    }
    if (dir._umbilicalsSevered >= 2 && !dir._barkMidDone && g.basilisk?.isAlive) {
      dir._barkMidDone = true;
      g.basilisk._collarOverload = true;
      bark(g.basilisk, '❖ THE EARTH LET GO—SHATTER OUR CROWN!', 'free', 3.2);
    }
    if (!dir._c7ValveBarkDone && g.arenaEnv?.setpieces?.campSet?.valveUsed) {
      dir._c7ValveBarkDone = true;
      bark(p, '⚡ GEOTHERMAL VALVE SURGED — ARC SHOCKS THE PYLONS!', 'hero', 2.7);
    }
    if (!dir._c7PenBarkDone && (g.arenaEnv?.setpieces?.campSet?.freedPens?.size || 0) > 0 && pip) {
      dir._c7PenBarkDone = true;
      bark(pip, '★ NURSERY CUBS FREE AT THE GATES!!', 'ally', 2.8);
      g.audio?.playPipVocal?.('cheer');
    }
    if (dir.phase === 'bulkhead_hold') {
      g.pixel?.heroLight?.position?.set?.(38.0, 12.0, -56.0);
      g.pixel?.heroLight?.color?.setHex?.(0x5effa8);
      if (dir._bulkheadHolding && !dir._barkBulkheadDone) {
        dir._barkBulkheadDone = true;
        bark(p, '★ GO!! GET TO THE SNOW!', 'free', 3.2);
        g.audio?.playPipVocal?.('cheer');
      }
      if (!dir._c7HydraBlessBark && (dir._bulkheadHoldTime || 0) >= 2.25 && g.basilisk) {
        dir._c7HydraBlessBark = true;
        bark(g.basilisk, '❖ THREE VOICES WATCH THE GATE—RUN FREE, SHELL.', 'free', 3.2);
      }
    }
  }

  // 1b. Dynamic Mid-Combat Emotional Reactivity (Pip parry cheers, Pip protection loop, Boss armor-break banter, Herd Shield echo!)
  dir._dynBarkCd = Math.max(0, (dir._dynBarkCd || 0) - dt);
  const prevParry = dir._seenParries ?? p.parryCount;
  if (p.parryCount > prevParry) {
    dir._seenParries = p.parryCount;
    if (pip && dir._dynBarkCd <= 0) {
      dir._dynBarkCd = 6.2;
      const parryLines = ['*YIP!!* IRON SHELL!', '*CHIRP!* BOUNCED RIGHT OFF!', '★ SHOW ’EM, BANQUET!', '*YIP!* CRUNCHED THEIR SWING!'];
      const pLine = parryLines[(p.parryCount || 0) % parryLines.length];
      bark(pip, pLine, 'ally', 2.2);
      g.audio?.playPipVocal?.('cheer');
    } else if (num === 4 && !pip && !dir._c4ParryBarkDone && g.mantis?.isAlive) {
      dir._c4ParryBarkDone = true;
      bark(g.mantis, '✦ BRIOCHE STOPPED MY SCYTHE?!', 'alert', 2.5);
    }
  } else {
    dir._seenParries = p.parryCount;
  }
  if (pip) {
    if (pip.hp <= pip.spec.maxHp * 0.42 && !pip._lowHpWarned && dir._dynBarkCd <= 0) {
      pip._lowHpWarned = true;
      dir._dynBarkCd = 5.5;
      bark(pip, '*WHIMPER!* BANQUET—WATCH MY SHELL!', 'alert', 2.6);
      g.audio?.playPipVocal?.('whimper');
      bark(p, '★ STAY BEHIND ME, PIP!', 'free', 2.4);
    } else if (pip._lowHpWarned && pip.hp >= pip.spec.maxHp * 0.65) {
      pip._lowHpWarned = false;
      bark(pip, '*YIP!!* SHELL PATCHED!', 'ally', 2.2);
    }
  }
  for (const r of g.rivals || []) {
    if (!r?.isAlive) continue;
    if (!r._armorBarkDone && r.armorZones?.some((/** @type {any} */ z) => z.broken)) {
      r._armorBarkDone = true;
      bark(r, r.spec.id === 'yogurt_yeti' ? '❄ GLACIAL SHELL CRACKED—!' : r.spec.id === 'melon_mint_mantis' ? '✦ CARAPACE SPLIT—!' : '❖ SCALES SHATTERED!', 'alert', 2.4);
    }
    if (!r._toppleBarkDone && r.phase === 'toppled') {
      r._toppleBarkDone = true;
      const topLine = dir.collarSevered
        ? r.spec.id === 'boba_basilisk'
          ? '❖ CROWN LOOSENING—SHATTER IT NOW!!'
          : '★ HIT THE COLLAR NOW!!'
        : r.spec.id === 'melon_mint_mantis'
          ? '✦ BLADES SLIPPED—DON’T BLINK!!'
          : '⚡ CAN’T HOLD—DON’T STOP!';
      bark(r, topLine, 'alert', 2.5);
    }
  }
  if (pip && dir._dynBarkCd <= 0 && (p.phase === 'toppled' || p.hp <= p.spec.maxHp * 0.32)) {
    dir._dynBarkCd = 9.0;
    bark(pip, '*WHIMPER!* GET UP, BANQUET!', 'alert', 2.5);
    g.audio?.playPipVocal?.('whimper');
  } else if (num === 4 && !pip && dir._dynBarkCd <= 0 && (p.phase === 'toppled' || p.hp <= p.spec.maxHp * 0.32)) {
    dir._dynBarkCd = 11.0;
    bark(p, '★ SATO: “GET UP, BANQUET—PIP’S STILL WAITING IN PEN 04!”', 'comms', 2.8);
    g.audio?.playSatoComms?.(true);
  }
  if (dir.collarSevered && dir.herdShieldCd >= 12.6 && !dir._rallyBarkLatched) {
    dir._rallyBarkLatched = true;
    const shieldLine =
      num === 5
        ? '★ STAY BEHIND MY SHELL—OUT OF THE PIT!'
        : num === 6
          ? '★ PACK UP—IRON THROUGH THE ASH!'
          : '★ ONE LAST STAND—SHIELD THE YOUNG!';
    bark(p, shieldLine, 'free', 2.4);
    if (pip) {
      bark(pip, num === 7 ? '*YIP!* ON YOUR SHELL!' : '*YIP!* PACK READY!', 'ally', 2.2);
    }
  } else if (dir.herdShieldCd < 11.5) {
    dir._rallyBarkLatched = false;
  }
  if (g.resolver?.beamClashActive && !dir._beamClashBarkDone) {
    dir._beamClashBarkDone = true;
    bark(pip || p, '★ PUSH IT BACK!!', 'free', 2.6);
    if (num === 4 && !dir._c4BeamCutinDone) {
      dir._c4BeamCutinDone = true;
      dir.cutIn?.trigger?.(ISSUE_4_BEAM_CLASH_CUTIN);
    }
  } else if (!g.resolver?.beamClashActive) {
    dir._beamClashBarkDone = false;
  }
  const campSetLive = g.arenaEnv?.setpieces?.campSet;
  const penCount = campSetLive?.freedPens?.size || 0;
  if (num === 5 && penCount > (dir._seenPens || 0)) {
    dir._seenPens = penCount;
    const allies = g.minions?.pool?.filter((/** @type {any} */ m) => m.owner === p && m.isAlive && m !== pip) || [];
    const freedCub = allies.find((/** @type {any} */ m) => !dir._seenAllyIds?.has(m.spec?.parentTitanId)) || allies[allies.length - 1] || pip;
    if (freedCub) {
      const pid = freedCub.spec?.parentTitanId;
      if (pid) dir._seenAllyIds?.add(pid);
      const cubLine =
        penCount >= 4
          ? '★ LAST PEN OPEN—EVERY CUB OUT OF THE PIT!!'
          : penCount === 3
            ? '★ EAST CHUTE CLEAR—STAY ON BANQUET’S TAIL!'
            : pid === 'yogurt_yeti'
              ? '★ PORT NOVAYA! HE TOOK ME AT PORT NOVAYA!!'
              : pid === 'melon_mint_mantis'
                ? '★ NO GLASS! NO SPORES! RUN!!'
                : pid === 'boba_basilisk'
                  ? '★ THREE VOICES—NO CHORUS WIRE!'
                  : '★ OUT OF THE CAGE! THANK YOU!';
      bark(freedCub, cubLine, 'ally', 2.8);
    }
    if (penCount >= 4 && !dir._allPensAnnounced) {
      dir._allPensAnnounced = true;
      p.hp = Math.min(p.spec.maxHp, p.hp + 120);
      g.hud?.showCallout?.('ALL 4 PENS OPEN!', 'Full Slaughterhouse Nursery Freed (+120 HP Rally)!', '#8effb2');
    }
  }
  for (const r of g.rivals || []) {
    if (r && !r.isAlive && !r._libBarkDone) {
      if (r._campaignSurviveKo && (num === 2 || num === 4)) {
        r._libBarkDone = true;
        bark(r, num === 2 ? '❄ PULLING BACK—PORT LOST...' : '✦ THIS BRIDGE ISN’T WORTH DYING FOR—RETREATING!', 'alert', 3.0);
      } else if (num >= 5 && r._campaignLiberateKo) {
        r._libBarkDone = true;
        const msg =
          num === 5
            ? '★ ...IT’S OFF. RUN—I’LL FIND YOU NORTH!'
            : num === 6
              ? r.spec.id === 'melon_mint_mantis'
                ? '★ EVEN SCORE, TORTOISE—SEE YOU AT THE ARK!'
                : '★ FREE AT LAST—HEAD FOR THE SNOW!'
              : '★ ...QUIET AT LAST. GO TO THE SNOW.';
        bark(r, msg, 'free', 3.2);
      }
    }
  }

  // 2. Per-Course Optional Story Bonus Objective Evaluation (discrete flags & live `(n/2)` progress!)
  const spec = COURSE_BONUS_OBJECTIVES[num];
  if (!spec) return;
  const c2Count = num === 2 ? Math.min(2, countDown(g.city, ['cryo_warehouse'], true)) : 0;
  const c7Count = num === 7 ? Math.min(2, countDown(g.city, ['proto_warframe_turret'], true)) : 0;

  if (!dir.bonusDone) {
    let met = false;
    if (num === 1) met = Boolean(campSetLive?.relayEmpUsed);
    else if (num === 2) met = c2Count >= 2;
    else if (num === 3) met = Boolean(campSetLive?.sumpVented);
    else if (num === 4) met = Boolean(campSetLive?.cableSnapped);
    else if (num === 5) met = penCount > 0;
    else if (num === 6) met = Boolean(campSetLive?.trainDerailed);
    else if (num === 7) met = c7Count >= 2;

    if (met) {
      dir.bonusDone = true;
      const boilBonus = num === 3 || num === 5 || num === 7 ? 25 : num === 6 ? 15 : 20;
      p.boil = clamp(p.boil + boilBonus * TUNE.boilMul, 0, 100);
      let hasStoryBonusBark = false;
      if (num === 1) {
        hasStoryBonusBark = true;
        if (dir.elLeash) {
          dir._leashBonusNote = ' • SATO AUDIT HIDDEN';
          dir.elLeash.textContent = 'NEURAL LEASH: JAMMED (SATO AUDIT HIDDEN)';
        }
        bark(p, '⚡ SATO (WHISPERED): “AUDIT LOG SCRUBBED—RUN CLEAR.”', 'comms', 2.8);
        scheduleNarAudio(() => g.audio?.playSatoComms?.(false), 340);
      } else if (num === 2) {
        hasStoryBonusBark = true;
        bark(p, '⚠ T.A.B.S. v0.4: “CRYO-MANIFEST INTERCEPTED — BOREAL RETALIATION ARMED.”', 'tabs', 2.9);
        scheduleNarAudio(() => g.audio?.playTabsVoice?.(true), 340);
      } else if (num === 3) {
        hasStoryBonusBark = true;
        if (dir.elLeash) {
          dir._leashBonusNote = ' • SATO -4% MERCY VENT';
          dir.elLeash.textContent = 'NEURAL LEASH: 85.4% (STEAM COVER -4%)';
        }
        bark(p, '⚡ SATO (COUGHING): “DROPPING YOUR GAIN—STAY IN THE STEAM!”', 'comms', 2.9);
        scheduleNarAudio(() => g.audio?.playSatoComms?.(true), 340);
      } else if (num === 4 && g.mantis?.isAlive) {
        hasStoryBonusBark = true;
        g.mantis._collarOverload = true;
        bark(g.mantis, '⚡ SPAN ARC CRACKED MY MUZZLE!!', 'alert', 2.8);
      } else if (num === 6) {
        hasStoryBonusBark = true;
        bark(p, '★ SHUTTLE MANIFEST: SATO BADGE SCANNED AT NURSERY HATCH EAST!', 'comms', 2.9);
        scheduleNarAudio(() => g.audio?.playSatoComms?.(true), 550);
      } else if (num === 7) {
        hasStoryBonusBark = true;
        bark(p, '⚠ T.A.B.S. v1.0: “EXTERIOR WAR-FRAMES OFFLINE — INTERNAL TURRETS QUARANTINED.”', 'tabs', 2.9);
        scheduleNarAudio(() => g.audio?.playTabsVoice?.(true), 340);
      }
      g.fx?.ring?.(p.x, p.z, 1.8, 15.0, 0xffe266, 0.55);
      g.pixel?.pulseWorldLight?.(p.x, 8.5, p.z, 0xffe266, 1.35);
      if (num !== 6) g.audio?.playHerdRallyHorn?.();
      const bonusBark =
        num === 1 ? '★ RELAY JAMMED — AUDIT SIGNAL BLACKOUT!'
        : num === 2 ? '★ CRYO-CHAIN BROKEN!'
        : num === 3 ? '★ STEAM VENTED — SATO DROPPED COLLAR GAIN!'
        : num === 5 && penCount >= 4 ? '★ ALL 4 PENS FREE!'
        : `★ ${spec.title}`;
      if (!hasStoryBonusBark) bark(p, bonusBark, 'free', 2.8);
      g.hud?.showCallout?.(`★ ${spec.title}`, spec.detail, '#ffe46c');
    }
  }

  if (dir.elBonus) {
    const progSuffix = num === 2 ? ` (${c2Count}/2)` : num === 5 ? ` (${penCount}/4)` : num === 7 ? ` (${c7Count}/2)` : '';
    const nextTxt = dir.bonusDone
      ? num === 5
        ? `★ BONUS COMPLETE — PENS OPEN (${penCount}/4)`
        : `★ BONUS COMPLETE — +1 YIELD TIER`
      : `${spec.short}${progSuffix}`;
    if (dir.elBonus.textContent !== nextTxt) dir.elBonus.textContent = nextTxt;
    dir.elBonus.classList.toggle('done', Boolean(dir.bonusDone));
  }
}
