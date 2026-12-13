// @ts-check
/**
 * Static DOM Markup Template & Cached Element Query for `BattleHud` (`src/ui/hud-template.js`).
 */
import { FLOAT_POOL_SIZE } from './hud-world.js';

const FLOAT_ITEMS_HTML = Array.from(
  { length: FLOAT_POOL_SIZE },
  (_, i) => `<div class="dmg-float" id="dmg-float-${i}" style="display:none"></div>`
).join('');

export const HUD_MARKUP = `
  <div class="letterbox-top"></div>
  <div class="letterbox-bottom"></div>
  <div class="hit-edge-flash" id="hit-edge-flash" data-side="top" style="opacity:0"></div>

  <div class="world-ui-layer" id="world-ui-layer">
    ${FLOAT_ITEMS_HTML}
    <div class="rival-over-tag" id="over-tag-0" style="display:none">
      <div class="over-tag-lbl" id="over-lbl-0">[V] RIVAL</div>
      <div class="over-tag-bar"><div class="over-tag-fill" id="over-fill-0"></div></div>
    </div>
    <div class="rival-over-tag" id="over-tag-1" style="display:none">
      <div class="over-tag-lbl" id="over-lbl-1">[V] RIVAL</div>
      <div class="over-tag-bar"><div class="over-tag-fill" id="over-fill-1"></div></div>
    </div>
    <div class="rival-over-tag" id="over-tag-2" style="display:none">
      <div class="over-tag-lbl" id="over-lbl-2">[V] RIVAL</div>
      <div class="over-tag-bar"><div class="over-tag-fill" id="over-fill-2"></div></div>
    </div>
    <div class="flank-warning" id="flank-warning" style="display:none">
      <span class="flank-arrow" id="flank-arrow">➤</span>
      <span class="flank-text" id="flank-text">FLANK!</span>
    </div>
    <div class="aim-reticle" id="aim-reticle" style="display:none">
      <div class="reticle-ring"></div>
      <div class="reticle-label" id="aim-reticle-label">LOCK</div>
    </div>
  </div>

  <div class="standoff-banner" id="standoff-banner" style="display:none">
    <div class="standoff-title" id="standoff-title">FOUR-WAY CONTAINMENT BREACH</div>
    <div class="standoff-sub" id="standoff-sub"></div>
  </div>

  <div class="hud-left-top">
    <div class="boss-hud">
      <div class="boss-card targeted" id="boss-card-0" data-rival-idx="0" title="Click or press [V] to target">
        <div class="boss-header">
          <div class="boss-id-wrap">
            <span class="crest-slot" id="rival-crest"></span>
            <div class="boss-title-col">
              <div class="boss-name-row">
                <span class="boss-name" id="rival-name">GLACIER PARFAIT</span>
                <span class="boss-hp-num" id="rival-hp-num">1120/1120</span>
              </div>
              <div class="boss-meta" id="rival-meta">92m &bull; 58kt</div>
            </div>
          </div>
          <span class="boss-epithet" id="rival-epithet">TARGET [V]</span>
        </div>
        <div class="bar-frame hp-bar">
          <div class="bar-ghost" id="rival-hp-ghost"></div>
          <div class="bar-fill hp-fill-rival" id="rival-hp"></div>
        </div>
        <div class="boss-sub-bars">
          <div class="bar-frame posture-bar" title="Rival Posture / Topple Meter">
            <div class="bar-ghost posture-ghost" id="rival-bal-ghost"></div>
            <div class="bar-fill posture-fill" id="rival-balance"></div>
          </div>
          <div class="bar-frame rival-boil-bar" title="Rival Boil Threat (42% Breath / 100% Overboil)">
            <div class="bar-fill boil-fill-player" id="rival-boil"></div>
            <div class="meter-notch" style="left:42%"></div>
          </div>
        </div>
        <div class="status-row" id="rival-status"></div>
        <div class="armor-row" id="rival-armor"></div>
      </div>

      <div class="boss-card compact" id="boss-card-1" data-rival-idx="1" title="Click or press [V] to target">
        <div class="boss-header">
          <div class="boss-id-wrap">
            <span class="crest-slot" id="rival2-crest"></span>
            <div class="boss-title-col">
              <div class="boss-name-row">
                <span class="boss-name" id="rival2-name">TARO HYDRA</span>
                <span class="boss-hp-num" id="rival2-hp-num">1150/1150</span>
              </div>
              <div class="boss-meta" id="rival2-meta">98m &bull; 62kt</div>
            </div>
          </div>
          <span class="boss-epithet" id="rival2-epithet">RIVAL</span>
        </div>
        <div class="bar-frame hp-bar">
          <div class="bar-ghost" id="rival2-hp-ghost"></div>
          <div class="bar-fill hp-fill-rival" id="rival2-hp"></div>
        </div>
        <div class="boss-sub-bars">
          <div class="bar-frame posture-bar" title="Rival Posture / Topple Meter">
            <div class="bar-ghost posture-ghost" id="rival2-bal-ghost"></div>
            <div class="bar-fill posture-fill" id="rival2-balance"></div>
          </div>
          <div class="bar-frame rival-boil-bar" title="Rival Boil Threat (42% Breath / 100% Overboil)">
            <div class="bar-fill boil-fill-player" id="rival2-boil"></div>
            <div class="meter-notch" style="left:42%"></div>
          </div>
        </div>
        <div class="status-row" id="rival2-status"></div>
        <div class="armor-row" id="rival2-armor"></div>
      </div>

      <div class="boss-card compact" id="boss-card-2" data-rival-idx="2" title="Click or press [V] to target">
        <div class="boss-header">
          <div class="boss-id-wrap">
            <span class="crest-slot" id="rival3-crest"></span>
            <div class="boss-title-col">
              <div class="boss-name-row">
                <span class="boss-name" id="rival3-name">MELON-GROVE REAPER</span>
                <span class="boss-hp-num" id="rival3-hp-num">1090/1090</span>
              </div>
              <div class="boss-meta" id="rival3-meta">95m &bull; 54kt</div>
            </div>
          </div>
          <span class="boss-epithet" id="rival3-epithet">RIVAL</span>
        </div>
        <div class="bar-frame hp-bar">
          <div class="bar-ghost" id="rival3-hp-ghost"></div>
          <div class="bar-fill hp-fill-rival" id="rival3-hp"></div>
        </div>
        <div class="boss-sub-bars">
          <div class="bar-frame posture-bar" title="Rival Posture / Topple Meter">
            <div class="bar-ghost posture-ghost" id="rival3-bal-ghost"></div>
            <div class="bar-fill posture-fill" id="rival3-balance"></div>
          </div>
          <div class="bar-frame rival-boil-bar" title="Rival Boil Threat (42% Breath / 100% Overboil)">
            <div class="bar-fill boil-fill-player" id="rival3-boil"></div>
            <div class="meter-notch" style="left:42%"></div>
          </div>
        </div>
        <div class="status-row" id="rival3-status"></div>
        <div class="armor-row" id="rival3-armor"></div>
      </div>

      <div class="open-prompt" id="open-prompt">
        <div class="open-prompt-head">
          <span id="open-prompt-text">RIVAL TOPPLED — PRESS [F] FOR EXECUTION!</span>
          <span class="open-range-tag" id="open-range-tag">IN RANGE</span>
        </div>
        <div class="open-timer-track"><div class="open-timer-fill" id="open-timer-fill"></div></div>
      </div>
    </div>

    <div class="callout-stack">
      <div class="callout-box" id="callout-box" style="display:none">
        <div class="callout-row">
          <span class="crest-slot callout-crest" id="callout-crest-0"></span>
          <div>
            <div class="callout-main" id="callout-main"></div>
            <div class="callout-sub" id="callout-sub"></div>
          </div>
        </div>
      </div>
      <div class="callout-box callout-secondary" id="callout-box-1" style="display:none">
        <div class="callout-row">
          <span class="crest-slot callout-crest" id="callout-crest-1"></span>
          <div>
            <div class="callout-main" id="callout-main-1"></div>
            <div class="callout-sub" id="callout-sub-1"></div>
          </div>
        </div>
      </div>
      <div class="callout-box callout-tertiary" id="callout-box-2" style="display:none">
        <div class="callout-row">
          <span class="crest-slot callout-crest" id="callout-crest-2"></span>
          <div>
            <div class="callout-main" id="callout-main-2"></div>
            <div class="callout-sub" id="callout-sub-2"></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="arena-bar" id="arena-bar">
    <div class="arena-chip">
      <span class="arena-lbl">CLOCK</span>
      <strong id="arena-clock">00:00</strong>
    </div>
    <div class="arena-chip skyline-chip" title="Standing Downtown Skyline Integrity">
      <span class="arena-lbl" id="skyline-lbl">SKYLINE 100%</span>
      <div class="skyline-track"><div class="skyline-fill" id="skyline-fill"></div></div>
    </div>
    <button class="arena-btn compass-btn" data-act="cam-left" title="Rotate Isometric Quadrant [Z] / [X]">
      <span class="compass-diamond" id="compass-diamond">◆</span>
      <span id="compass-lbl">CAM NE</span>
    </button>
    <button class="arena-btn aim-btn unlocked" data-act="lockon" id="btn-aim-mode" title="Toggle Mouse Cursor Ground Guide vs Rival Lock-On [Tab]">
      CURSOR [TAB]
    </button>
  </div>

  <div class="top-bar-actions" id="top-bar-actions">
    <div class="btn-group">
      <button class="ui-btn" data-titan="sandwich_tortoise" title="Play as Banquet Shell">[1] Tortoise</button>
      <button class="ui-btn" data-titan="yogurt_yeti" title="Play as Glacier Parfait">[2] Yeti</button>
      <button class="ui-btn" data-titan="boba_basilisk" title="Play as Taro Hydra">[3] Basilisk</button>
      <button class="ui-btn" data-titan="melon_mint_mantis" title="Play as Melon-Grove Reaper">[4] Mantis</button>
      <button class="ui-btn" data-act="rival" title="Switch Target Lock Between Living Rivals">[V] Target</button>
      <button class="ui-btn" data-act="drawer" id="btn-drawer" title="Expand System & Feel Controls">⚙ System</button>
    </div>
    <div class="btn-group system-drawer" id="system-drawer" style="display:none">
      <button class="ui-btn" data-act="mode" id="btn-mode" title="Toggle 1v1 Duel vs. 4-Way Brawl [B]">[B] 4-Way</button>
      <button class="ui-btn" data-act="arena" id="btn-arena" title="Cycle Battleground Arena [N]">[N] Stage</button>
      <button class="ui-btn" data-act="mute" id="btn-mute" title="Toggle Audio Mute [M]">[M] Audio</button>
      <button class="ui-btn" data-act="pause" id="btn-pause" title="Pause & View Moveset [P]">[P] Pause</button>
      <button class="ui-btn" data-act="fps" id="btn-fps" title="Toggle Live FPS Readout [G]">[G] FPS</button>
      <button class="ui-btn" data-act="hud-mode" id="btn-hud-mode" title="Cycle HUD Mode [F10]">[F10] Tactical</button>
      <button class="ui-btn" data-act="tune" title="Live Feel, Scale & Colorblind Sliders [\`]">[\`] Tune</button>
      <button class="ui-btn" data-act="help" id="btn-help" title="Toggle Controls Manual [H]">[H] Manual</button>
      <button class="ui-btn" data-act="title" title="Return to Main Title Screen">Title</button>
    </div>
  </div>

  <div class="clash-dock">
    <div class="beam-clash-hud" id="beam-clash-hud" style="display:none">
      <div class="clash-header">
        <span class="clash-side" id="beam-left-name">PLAYER</span>
        <span class="clash-center-title" id="beam-title">BREATH BEAM CLASH!</span>
        <span class="clash-side" id="beam-right-name">RIVAL</span>
      </div>
      <div class="beam-track">
        <div class="beam-fill" id="beam-fill"></div>
        <div class="beam-spark" id="beam-spark" style="left:50%"></div>
      </div>
      <div class="clinch-hint" id="beam-hint"></div>
    </div>

    <div class="clinch-hud" id="clinch-hud" style="display:none">
      <div class="clinch-header-row">
        <span class="clinch-title" id="clinch-title">KAIJU GRAPPLE TUG-OF-WAR</span>
        <span class="pummel-pips" id="clinch-pummels">MAUL ○○○</span>
      </div>
      <div class="clinch-track">
        <div class="clinch-fill" id="clinch-fill"></div>
        <div class="clinch-midline"></div>
      </div>
      <div class="clinch-timer-track"><div class="clinch-timer-fill" id="clinch-timer-fill"></div></div>
      <div class="clinch-hint" id="clinch-hint"></div>
    </div>
  </div>

  <div class="timing-prompt" id="timing-prompt" style="display:none">
    <div class="timing-label" id="timing-label">PARRY RIPOSTE READY!</div>
    <div class="timing-track"><div class="timing-fill" id="timing-fill"></div></div>
  </div>

  <div class="spectator-bar" id="spectator-bar" style="display:none">
    <div class="spec-left">
      <span class="spec-badge">FALLEN &bull; SPECTATING</span>
      <span class="spec-matchup" id="spec-matchup">Remaining Titans Clashing</span>
    </div>
    <div class="spec-actions">
      <button class="spec-btn" data-act="cam-left" title="Rotate 90° Isometric Camera"><kbd>Z</kbd><kbd>X</kbd><span>Orbit</span></button>
      <button class="spec-btn" data-act="rival" title="Cycle Spotlight Between Living Titans"><kbd>V</kbd><span>Spotlight</span></button>
      <button class="spec-btn" data-act="spec-ff" id="btn-spec-ff" title="Fast-Forward Remaining AI Clash (2x Speed)"><kbd>F</kbd><span id="lbl-spec-ff">2x Speed</span></button>
      <button class="spec-btn spec-btn-primary" data-act="rematch"><kbd>Enter</kbd><span>Rematch</span></button>
    </div>
  </div>

  <div class="power-banner">
    <div class="power-banner-title" id="pm-title"></div>
    <div class="power-banner-sub" id="pm-sub"></div>
  </div>

  <div class="hud-bottom-left">
    <div class="player-hud" id="player-hud-panel">
      <div class="player-title-row">
        <div class="player-id-wrap">
          <span class="crest-slot crest-lg" id="player-crest"></span>
          <div class="player-title-col">
            <div class="player-name" id="player-name">BANQUET SHELL</div>
            <div class="player-archetype" id="player-archetype">92m &bull; 64kt &bull; Armored Juggernaut</div>
          </div>
        </div>
        <span class="player-state-tag" id="player-phase">READY</span>
      </div>

      <div class="player-move-row" id="player-move-row" style="display:none">
        <span class="player-move-name" id="player-move-name"></span>
        <span class="combo-pips" id="player-combo-pips"></span>
      </div>

      <div class="phase-strip" id="phase-strip">
        <div class="phase-seg" data-ph="tell"><span>TELL</span><i id="ph-fill-0"></i></div>
        <div class="phase-seg" data-ph="commit"><span>COMMIT</span><i id="ph-fill-1"></i></div>
        <div class="phase-seg" data-ph="active">
          <span>ACTIVE</span><i id="ph-fill-2"></i><b class="cancel-zone cz-active" title="Chain Window (40%+)"></b>
        </div>
        <div class="phase-seg" data-ph="recovery">
          <span>RECOV</span><i id="ph-fill-3"></i><b class="cancel-zone cz-recov" title="Early Recovery Chain/Dash Cancel"></b>
        </div>
      </div>

      <div class="meter-row" id="row-player-hp">
        <span class="meter-label">VITALITY</span>
        <div class="meter-track hp-track">
          <div class="bar-ghost" id="player-hp-ghost"></div>
          <div class="bar-fill hp-fill-player" id="player-hp"></div>
        </div>
        <span class="meter-val" id="player-hp-val">1180</span>
      </div>

      <div class="meter-row" id="row-player-stam">
        <span class="meter-label">STAMINA</span>
        <div class="meter-track">
          <div class="bar-ghost" id="player-stam-ghost"></div>
          <div class="bar-fill stam-fill-player" id="player-stam"></div>
        </div>
        <span class="meter-val" id="player-stam-val">105</span>
      </div>

      <div class="meter-row" id="row-player-bal">
        <span class="meter-label">POSTURE</span>
        <div class="meter-track">
          <div class="bar-ghost posture-ghost" id="player-bal-ghost"></div>
          <div class="bar-fill posture-fill" id="player-balance"></div>
        </div>
        <span class="meter-val" id="player-bal-val">0%</span>
      </div>

      <div class="meter-row" id="row-player-boil">
        <span class="meter-label">BOIL</span>
        <div class="meter-track boil-track">
          <div class="bar-fill boil-fill-player" id="player-boil"></div>
          <div class="meter-notch" style="left:42%" title="42% Breath Beam Threshold"></div>
        </div>
        <span class="meter-val" id="player-boil-val">24%</span>
      </div>

      <div class="meter-row momentum-row" id="row-player-mom" style="display:none">
        <span class="meter-label">RUN-UP</span>
        <div class="meter-track">
          <div class="bar-fill mom-fill-player" id="player-mom"></div>
          <div class="meter-notch" style="left:35%" title="35% Fast Grapple Tackle"></div>
          <div class="meter-notch notch-gold" style="left:55%" title="55% Momentum Stampede"></div>
        </div>
        <span class="meter-val" id="player-mom-val">0%</span>
      </div>

      <div class="status-row" id="player-status"></div>
      <div class="armor-row" id="player-armor"></div>
    </div>

    <div class="ability-dock" id="ability-dock">
      <button class="ability-btn" data-act="dash" id="btn-dash" title="Block-Crossing Surge Dash">
        <span class="ability-content"><kbd id="kbd-dash">Space</kbd><span>Dash</span></span>
      </button>
      <button class="ability-btn" data-act="brace" id="btn-brace" title="Parry / Brace (Tap just-frame to Deflect + Riposte)">
        <span class="ability-content"><kbd id="kbd-brace">Shift</kbd><span>Parry</span></span>
      </button>
      <button class="ability-btn" data-act="breath" id="btn-breath" title="Signature Breath Beam (42% Boil)">
        <i class="ability-fill" id="fill-breath"></i>
        <span class="ability-content"><kbd id="kbd-breath">E</kbd><span>Breath</span></span>
      </button>
      <button class="ability-btn" data-act="grapple" id="btn-grapple" title="Kaiju Clinch Tackle / Topple Execution">
        <span class="ability-content"><kbd id="kbd-grapple">F</kbd><span id="lbl-grapple">Grapple</span></span>
      </button>
      <button class="ability-btn" data-act="power" id="btn-power-move" title="Overboil Apex (100% Boil) / Topple Execution">
        <i class="ability-fill fill-apex" id="fill-power"></i>
        <span class="ability-content"><kbd id="kbd-power">R</kbd><span id="lbl-power">Apex</span></span>
      </button>
      <button class="ability-btn" data-act="assist" id="btn-herd" title="Companion Sync-Pounce / [T] Herd Shield Rally">
        <i class="ability-fill" id="fill-herd"></i>
        <span class="ability-content"><kbd>T</kbd><span id="lbl-herd">Herd</span></span>
      </button>
    </div>
  </div>

  <div class="controls-card" id="controls-card"></div>
  <button class="manual-pill-btn" data-act="help" id="btn-manual-pill" style="display:none" title="Show Combat Manual [H]">
    [H] Manual
  </button>

  <div class="pause-overlay" id="pause-overlay">
    <div class="pause-box">
      <div class="pause-title">CONTAINMENT PAUSED</div>
      <div class="pause-sub" id="pause-sub">Off the Menu &bull; Combat Suspended</div>
      <div class="pause-moveset" id="pause-moveset"></div>
      <div class="ko-actions">
        <button class="ui-btn active" data-act="pause">[P] Resume Fight</button>
        <button class="ui-btn" data-act="rematch">Restart Brawl</button>
        <button class="ui-btn" data-act="dossier" id="btn-pause-dossier">Comic Archive / Chapters</button>
        <button class="ui-btn" data-act="full-reset" id="btn-pause-reset">Reset Progress &amp; Restart Game</button>
        <button class="ui-btn" data-act="mute">Toggle Audio</button>
        <button class="ui-btn" data-act="tune">[\`] Feel &amp; HUD Scale</button>
        <button class="ui-btn" data-act="title">Title Screen</button>
      </div>
    </div>
  </div>

  <div class="ko-overlay" id="ko-overlay">
    <div class="ko-top-card" id="ko-top-card">
      <div class="ko-portrait-frame">
        <span class="ko-crest-fallback" id="ko-crest-fallback"></span>
        <canvas class="ko-portrait-canvas" id="ko-portrait-canvas" width="48" height="48"></canvas>
      </div>
      <div class="ko-headline-col">
        <div class="ko-kicker" id="ko-kicker">VICTORY &bull; APEX CHAMPION</div>
        <div class="ko-title" id="ko-title">APEX TITAN VICTORIOUS</div>
        <div class="ko-sub" id="ko-sub"></div>
      </div>
      <div class="ko-top-tools">
        <button class="ko-tool-btn" data-act="cam-left" title="Orbit 90° Isometric Camera Around Battlefield"><kbd>Z</kbd><kbd>X</kbd><span>Orbit Cam</span></button>
        <button class="ko-tool-btn" data-act="ko-inspect" id="btn-ko-inspect" title="Hide Standings Dock to Inspect Unveiled Battlefield"><kbd>Tab</kbd><span id="lbl-ko-inspect">Inspect Arena</span></button>
      </div>
    </div>

    <div class="ko-bottom-dock" id="ko-bottom-dock">
      <div class="ko-dock-bar">
        <div class="ko-stats-grid" id="ko-stats-grid">
          <div class="ko-stat"><span class="ko-stat-lbl">MATCH TIME</span><strong id="st-time">00:00</strong></div>
          <div class="ko-stat"><span class="ko-stat-lbl">YOUR VITALITY</span><strong id="st-hp">0%</strong></div>
          <div class="ko-stat"><span class="ko-stat-lbl">SKYLINE LEVELED</span><strong id="st-city">0</strong></div>
          <div class="ko-stat"><span class="ko-stat-lbl">ARMOR SHATTERED</span><strong id="st-armor">0</strong></div>
          <div class="ko-stat"><span class="ko-stat-lbl">PARRY / GRAB / FIN</span><strong id="st-tech">0P &bull; 0G &bull; 0F</strong></div>
        </div>
        <button class="ko-collapse-btn" data-act="ko-collapse" id="btn-ko-collapse" title="Collapse or Expand Full Standings Table">&#9660; Compact Dock</button>
      </div>

      <div class="ko-scoreboard" id="ko-scoreboard"></div>

      <div class="ko-actions">
        <button class="ko-cta-btn" data-act="rematch"><kbd>Enter</kbd><span>Rematch Now</span></button>
        <div class="ko-swap-group" aria-label="Swap Champion and Fight">
          <span class="ko-swap-lbl">Swap &amp; Fight:</span>
          <button class="ko-swap-pill" data-ko-titan="sandwich_tortoise"><kbd>1</kbd><span>Tortoise</span></button>
          <button class="ko-swap-pill" data-ko-titan="yogurt_yeti"><kbd>2</kbd><span>Yeti</span></button>
          <button class="ko-swap-pill" data-ko-titan="boba_basilisk"><kbd>3</kbd><span>Hydra</span></button>
          <button class="ko-swap-pill" data-ko-titan="melon_mint_mantis"><kbd>4</kbd><span>Mantis</span></button>
        </div>
        <div class="ko-sec-group">
          <button class="ko-sec-btn" data-act="ko-next-arena"><kbd>N</kbd><span>Next Stage</span></button>
          <button class="ko-sec-btn" data-act="title"><kbd>Esc</kbd><span>Title Screen</span></button>
        </div>
      </div>
    </div>
  </div>
`;

/**
 * Bind and return all cached DOM element references inside `root`.
 * @param {HTMLElement} root
 */
export function queryHudElements(root) {
  /** @param {string} id */
  const byId = (id) => /** @type {HTMLElement} */ (root.querySelector(`#${id}`));
  const phaseStrip = byId('phase-strip');
  const floats = Array.from({ length: FLOAT_POOL_SIZE }, (_, i) => byId(`dmg-float-${i}`));
  return {
    edgeFlash: byId('hit-edge-flash'),
    floats,
    flankEl: byId('flank-warning'),
    flankArrow: byId('flank-arrow'),
    flankText: byId('flank-text'),
    overTags: [
      { root: byId('over-tag-0'), lbl: byId('over-lbl-0'), fill: byId('over-fill-0') },
      { root: byId('over-tag-1'), lbl: byId('over-lbl-1'), fill: byId('over-fill-1') },
      { root: byId('over-tag-2'), lbl: byId('over-lbl-2'), fill: byId('over-fill-2') },
    ],
    aimReticle: byId('aim-reticle'),
    aimReticleLbl: byId('aim-reticle-label'),
    standoffBanner: byId('standoff-banner'),
    standoffTitle: byId('standoff-title'),
    standoffSub: byId('standoff-sub'),
    bossCards: [
      {
        key: 'r0',
        card: byId('boss-card-0'),
        crest: byId('rival-crest'),
        name: byId('rival-name'),
        hpNum: byId('rival-hp-num'),
        meta: byId('rival-meta'),
        badge: byId('rival-epithet'),
        hp: byId('rival-hp'),
        hpGhost: byId('rival-hp-ghost'),
        bal: byId('rival-balance'),
        balGhost: byId('rival-bal-ghost'),
        boil: byId('rival-boil'),
        status: byId('rival-status'),
        armor: byId('rival-armor'),
      },
      {
        key: 'r1',
        card: byId('boss-card-1'),
        crest: byId('rival2-crest'),
        name: byId('rival2-name'),
        hpNum: byId('rival2-hp-num'),
        meta: byId('rival2-meta'),
        badge: byId('rival2-epithet'),
        hp: byId('rival2-hp'),
        hpGhost: byId('rival2-hp-ghost'),
        bal: byId('rival2-balance'),
        balGhost: byId('rival2-bal-ghost'),
        boil: byId('rival2-boil'),
        status: byId('rival2-status'),
        armor: byId('rival2-armor'),
      },
      {
        key: 'r2',
        card: byId('boss-card-2'),
        crest: byId('rival3-crest'),
        name: byId('rival3-name'),
        hpNum: byId('rival3-hp-num'),
        meta: byId('rival3-meta'),
        badge: byId('rival3-epithet'),
        hp: byId('rival3-hp'),
        hpGhost: byId('rival3-hp-ghost'),
        bal: byId('rival3-balance'),
        balGhost: byId('rival3-bal-ghost'),
        boil: byId('rival3-boil'),
        status: byId('rival3-status'),
        armor: byId('rival3-armor'),
      },
    ],
    openPrompt: byId('open-prompt'),
    openText: byId('open-prompt-text'),
    openRange: byId('open-range-tag'),
    openFill: byId('open-timer-fill'),
    calloutSlots: [
      { box: byId('callout-box'), crest: byId('callout-crest-0'), main: byId('callout-main'), sub: byId('callout-sub') },
      { box: byId('callout-box-1'), crest: byId('callout-crest-1'), main: byId('callout-main-1'), sub: byId('callout-sub-1') },
      { box: byId('callout-box-2'), crest: byId('callout-crest-2'), main: byId('callout-main-2'), sub: byId('callout-sub-2') },
    ],
    arenaClock: byId('arena-clock'),
    skylineLbl: byId('skyline-lbl'),
    skylineFill: byId('skyline-fill'),
    compassDiamond: byId('compass-diamond'),
    compassLbl: byId('compass-lbl'),
    btnAimMode: byId('btn-aim-mode'),
    btnDrawer: byId('btn-drawer'),
    systemDrawer: byId('system-drawer'),
    btnMode: byId('btn-mode'),
    btnMute: byId('btn-mute'),
    btnPause: byId('btn-pause'),
    btnFps: byId('btn-fps'),
    btnHudMode: byId('btn-hud-mode'),
    btnHelp: byId('btn-help'),
    beamHud: byId('beam-clash-hud'),
    beamLeft: byId('beam-left-name'),
    beamTitle: byId('beam-title'),
    beamRight: byId('beam-right-name'),
    beamFill: byId('beam-fill'),
    beamSpark: byId('beam-spark'),
    beamHint: byId('beam-hint'),
    clinchHud: byId('clinch-hud'),
    clinchTitle: byId('clinch-title'),
    clinchPummels: byId('clinch-pummels'),
    clinchFill: byId('clinch-fill'),
    clinchTimer: byId('clinch-timer-fill'),
    clinchHint: byId('clinch-hint'),
    timingPrompt: byId('timing-prompt'),
    timingLabel: byId('timing-label'),
    timingFill: byId('timing-fill'),
    spectatorBar: byId('spectator-bar'),
    specMatchup: byId('spec-matchup'),
    btnSpecFf: byId('btn-spec-ff'),
    lblSpecFf: byId('lbl-spec-ff'),
    pmTitle: byId('pm-title'),
    pmSub: byId('pm-sub'),
    playerPanel: byId('player-hud-panel'),
    playerCrest: byId('player-crest'),
    playerName: byId('player-name'),
    playerArch: byId('player-archetype'),
    playerPhase: byId('player-phase'),
    playerMoveRow: byId('player-move-row'),
    playerMoveName: byId('player-move-name'),
    playerComboPips: byId('player-combo-pips'),
    phaseStrip,
    phaseSegs: /** @type {HTMLElement[]} */ (Array.from(phaseStrip.querySelectorAll('.phase-seg'))),
    phaseFills: [byId('ph-fill-0'), byId('ph-fill-1'), byId('ph-fill-2'), byId('ph-fill-3')],
    rowHp: byId('row-player-hp'),
    playerHp: byId('player-hp'),
    playerHpGhost: byId('player-hp-ghost'),
    playerHpVal: byId('player-hp-val'),
    rowStam: byId('row-player-stam'),
    playerStam: byId('player-stam'),
    playerStamGhost: byId('player-stam-ghost'),
    playerStamVal: byId('player-stam-val'),
    rowBal: byId('row-player-bal'),
    playerBal: byId('player-balance'),
    playerBalGhost: byId('player-bal-ghost'),
    playerBalVal: byId('player-bal-val'),
    rowBoil: byId('row-player-boil'),
    playerBoil: byId('player-boil'),
    playerBoilVal: byId('player-boil-val'),
    rowMom: byId('row-player-mom'),
    playerMom: byId('player-mom'),
    playerMomVal: byId('player-mom-val'),
    playerStatus: byId('player-status'),
    playerArmor: byId('player-armor'),
    btnDash: byId('btn-dash'),
    btnBrace: byId('btn-brace'),
    btnBreath: byId('btn-breath'),
    btnGrapple: byId('btn-grapple'),
    btnPower: byId('btn-power-move'),
    btnHerd: byId('btn-herd'),
    fillBreath: byId('fill-breath'),
    fillPower: byId('fill-power'),
    fillHerd: byId('fill-herd'),
    kbdDash: byId('kbd-dash'),
    kbdBrace: byId('kbd-brace'),
    kbdBreath: byId('kbd-breath'),
    kbdGrapple: byId('kbd-grapple'),
    kbdPower: byId('kbd-power'),
    lblGrapple: byId('lbl-grapple'),
    lblPower: byId('lbl-power'),
    lblHerd: byId('lbl-herd'),
    controls: byId('controls-card'),
    btnManualPill: byId('btn-manual-pill'),
    pauseOverlay: byId('pause-overlay'),
    pauseMoveset: byId('pause-moveset'),
    koOverlay: byId('ko-overlay'),
    koKicker: byId('ko-kicker'),
    koTitle: byId('ko-title'),
    koSub: byId('ko-sub'),
    koCrestFallback: byId('ko-crest-fallback'),
    koPortraitCanvas: byId('ko-portrait-canvas'),
    btnKoInspect: byId('btn-ko-inspect'),
    lblKoInspect: byId('lbl-ko-inspect'),
    btnKoCollapse: byId('btn-ko-collapse'),
    koScoreboard: byId('ko-scoreboard'),
    stTime: byId('st-time'),
    stHp: byId('st-hp'),
    stCity: byId('st-city'),
    stArmor: byId('st-armor'),
    stTech: byId('st-tech'),
    koSwapButtons: /** @type {HTMLElement[]} */ (Array.from(root.querySelectorAll('button[data-ko-titan]'))),
    titanButtons: /** @type {HTMLElement[]} */ (Array.from(root.querySelectorAll('button[data-titan]'))),
  };
}
