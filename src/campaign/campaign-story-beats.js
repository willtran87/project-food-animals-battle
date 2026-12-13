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

const OBJ_PAYOFF_KINDS = new Set([
  'mock_block', 'power_substation', 'radar_mast', 'seawall_gate', 'desalination_tower',
  'cloning_vat', 'suspension_pylon', 'nursery_pen', 'ark_train_loader', 'proto_warframe_turret', 'ark_umbilical_pylon',
]);

/** @type {Record<number, { short: string, title: string, detail: string }>} */
export const COURSE_BONUS_OBJECTIVES = {
  1: {
    short: '★ BONUS: TRIGGER CENTRAL RELAY EMP [F]',
    title: 'SATO’S TAPE CRACKED!',
    detail: 'Telemetry Relay EMP jammed Vance’s audit (+20 Boil • +1 Yield Tier)!',
  },
  2: {
    short: '★ BONUS: RUPTURE BOTH CRYO-WAREHOUSES',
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

  const bark = (/** @type {any} */ actor, /** @type {string} */ txt, /** @type {'ally'|'alert'|'hero'|'free'} */ style = 'hero', dur = 2.6) => {
    g.hud?.spawnWorldBark?.(actor, txt, style, dur);
  };
  const pip = g.minions?.pool?.find((/** @type {any} */ m) => m.owner === p && m.isAlive && m.spec.id === 'butterback') || null;
  dir._objNotified ||= new Set();
  for (const bld of g.city?.buildings || []) {
    if (OBJ_PAYOFF_KINDS.has(bld.kind) && !dir._objNotified.has(bld) && isCampBldDown(bld)) {
      dir._objNotified.add(bld);
      const lbl = bld.kind.replace(/_/g, ' ').toUpperCase();
      emitObjectiveDemolishedPayoff(g, bld, `${lbl} SHATTERED!`);
    }
  }

  // 1. Opening & Phase-Milestone 3D World-Space Barks + Collar-Shock VFX + Pip Vocal Cues
  if (!dir._barkStartDone && dir.phaseTimer >= 0.75) {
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
      g.audio?.playCollarShatter?.();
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
    bark(p, '⚡ TELEMETRY MAST DOWN — VANCE LOST RANGE SENSORS!', 'hero', 2.6);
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
    if (dir._halfCutinShown && !dir._barkMidDone) {
      dir._barkMidDone = true;
      shockCollar();
      g.audio?.playDistressSirenSnap?.(true);
      if (pip) {
        bark(pip, '*WHIMPER!* THEY MUTED THE HOSPITAL!', 'alert', 3.0);
        g.audio?.playPipVocal?.('whimper');
      }
    }
    if (!dir._c2RadioJamDone && g.arenaEnv?.setpieces?.campSet?.seawallOpen) {
      dir._c2RadioJamDone = true;
      g.audio?.playDistressSirenSnap?.(false);
      bark(p, '⚡ HARBOR SIRENS WAILING — CRUSH THE CRYO TOWERS!', 'alert', 2.8);
    }
    if (dir.phase === 'siege_core' && !dir._barkBossDone) {
      dir._barkBossDone = true;
      if (g.yeti?.isAlive) bark(g.yeti, '❄ THEY DRINK FROM THESE TOWERS—STAY BACK!', 'alert', 3.0);
      if (pip) {
        bark(pip, '*YIP!* HOSPITAL SIREN—!', 'alert', 2.7);
        g.audio?.playPipVocal?.('whimper');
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
  } else if (num === 3 && !dir._c3SporeCutinDone && countDown(g.city, ['cloning_vat']) >= 6) {
    dir._c3SporeCutinDone = true;
    g.audio?.playSatoComms?.(true);
    bark(p, '⚡ SATO (COUGHING): “SPORES IN THE VENTS—DON’T BREATHE THIS!”', 'alert', 3.2);
  } else if (num === 4) {
    if (dir._halfCutinShown && !dir._barkMidDone) {
      dir._barkMidDone = true;
      bark(p, '★ SATO: “VANCE THREATENED PEN 04 — SURVIVE FOR PIP!”', 'free', 3.2);
      if (g.mantis?.isAlive) bark(g.mantis, '✦ YOUR LEASH CRACKS TOO, ATLANTIC?!', 'alert', 2.9);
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
      bark(p, '⚡ VANCE PA: “SECURITY! SHOOT THAT ROGUE SHELL!”', 'alert', 2.6);
    } else if (c5Down >= 3 && (dir._c5VanceEscalated || 0) < 2) {
      dir._c5VanceEscalated = 2;
      bark(p, '⚡ VANCE PA: “SEAL THE VAULT DOORS—WE LOST THE PIT!”', 'alert', 2.6);
    }
    if (dir.phase === 'specimen_boss' && !dir._barkBossDone && g.yeti?.isAlive) {
      dir._barkBossDone = true;
      bark(g.yeti, '❄ AGAIN... THIS MUZZLE WON’T LET ME YIELD!', 'alert', 3.0);
      if (pip) {
        bark(pip, '★ SATO UNLOCKED THE PENS!', 'ally', 2.9);
        g.audio?.playPipVocal?.('cheer');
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
    if (dir._halfCutinShown && (dir.phaseTimer >= 14.0 || dir._c6FirstFreedShown) && !dir._c6SatoWhisper) {
      dir._c6SatoWhisper = true;
      bark(p, '★ SATO (WHISPER): “NURSERY DECK LOCKED—FOLLOW THE RAILS...”', 'ally', 3.2);
    }
    if (!dir._c6TabsAlert && g.arenaEnv?.setpieces?.campSet?.trainWarned) {
      dir._c6TabsAlert = true;
      bark(p, '⚠ T.A.B.S.: SHUTTLE DISPATCHED ON CENTER TRACK!', 'alert', 2.6);
    }
    if (dir._c6FirstFreedShown && !dir._barkMidDone) {
      dir._barkMidDone = true;
      bark(p, '★ ONE MUZZLE DOWN — FREE THE LAST!', 'free', 3.0);
    }
  } else if (num === 7) {
    if (!dir._c7TurretBark && (g.arenaEnv?.setpieces?.campSet?.turretWarnTimer || 0) > 0) {
      dir._c7TurretBark = true;
      bark(p, '⚠ T.A.B.S. v1.0: WAR-FRAME TURRET LASER LOCK!', 'alert', 2.4);
    }
    if (dir._umbilicalsSevered >= 2 && !dir._barkMidDone && g.basilisk?.isAlive) {
      dir._barkMidDone = true;
      g.basilisk._collarOverload = true;
      bark(g.basilisk, '❖ THE EARTH LET GO—SHATTER OUR CROWN!', 'free', 3.2);
    }
    if (dir.phase === 'bulkhead_hold') {
      g.pixel?.heroLight?.position?.set?.(38.0, 12.0, -56.0);
      g.pixel?.heroLight?.color?.setHex?.(0x5effa8);
      if (!dir._barkBulkheadDone) {
        dir._barkBulkheadDone = true;
        bark(p, '★ GO!! GET TO THE SNOW!', 'free', 3.2);
        g.audio?.playPipVocal?.('cheer');
      }
    }
  }

  // 1b. Dynamic Mid-Combat Emotional Reactivity (Pip cheers parries/evades, whimpers on low HP, Herd Shield echo, liberated bosses!)
  dir._dynBarkCd = Math.max(0, (dir._dynBarkCd || 0) - dt);
  const prevParry = dir._seenParries ?? p.parryCount;
  if (p.parryCount > prevParry) {
    dir._seenParries = p.parryCount;
    if (pip && dir._dynBarkCd <= 0) {
      dir._dynBarkCd = 6.5;
      bark(pip, '*YIP!!* IRON SHELL!', 'ally', 2.2);
      g.audio?.playPipVocal?.('cheer');
    }
  } else {
    dir._seenParries = p.parryCount;
  }
  if (pip && dir._dynBarkCd <= 0 && (p.phase === 'toppled' || p.hp <= p.spec.maxHp * 0.32)) {
    dir._dynBarkCd = 9.0;
    bark(pip, '*WHIMPER!* GET UP, BANQUET!', 'alert', 2.5);
    g.audio?.playPipVocal?.('whimper');
  }
  if (dir.collarSevered && dir.herdShieldCd >= 12.6 && !dir._rallyBarkLatched) {
    dir._rallyBarkLatched = true;
    bark(p, '★ STAY BEHIND MY SHELL!', 'free', 2.4);
    if (pip) bark(pip, '*YIP!* PACK READY!', 'ally', 2.2);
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
    const freedCub = allies[allies.length - 1] || pip;
    if (freedCub) {
      bark(freedCub, '★ OUT OF THE CAGE! THANK YOU!', 'ally', 2.6);
      g.audio?.playPipVocal?.('cheer');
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
        if (num === 5 && !dir._satoFarewellDone) {
          dir._satoFarewellDone = true;
          const satoCut = COURSE_COMIC_BUNDLES[5]?.cutIns?.sato_farewell;
          if (satoCut) dir.cutIn?.trigger?.(satoCut);
          g.audio?.playSatoComms?.(true);
          bark(p, '★ SATO (STATIC): “...I’LL WEDGE THE ARK HATCH... RUN...”', 'ally', 3.6);
        }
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
      if (num === 1 && dir.elLeash) {
        dir._leashBonusNote = ' • SATO AUDIT HIDDEN';
        dir.elLeash.textContent = 'NEURAL LEASH: JAMMED (SATO AUDIT HIDDEN)';
      } else if (num === 3 && dir.elLeash) {
        dir._leashBonusNote = ' • SATO -4% MERCY VENT';
        dir.elLeash.textContent = 'NEURAL LEASH: 85.4% (STEAM COVER -4%)';
      }
      else if (num === 4 && g.mantis?.isAlive) {
        g.mantis._collarOverload = true;
        bark(g.mantis, '⚡ SPAN ARC CRACKED MY MUZZLE!!', 'alert', 2.8);
      }
      g.fx?.ring?.(p.x, p.z, 1.8, 15.0, 0xffe266, 0.55);
      g.pixel?.pulseWorldLight?.(p.x, 8.5, p.z, 0xffe266, 1.35);
      g.audio?.playHerdRallyHorn?.();
      bark(p, `★ ${spec.title}`, 'free', 2.8);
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
