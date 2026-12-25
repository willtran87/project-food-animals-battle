// @ts-check
/** Off the Menu — Main Entry Point (`src/main.js`). */
import './ui/style.css';
import * as THREE from 'three';
import { TUNE } from './core/tune.js';
import { InputManager } from './core/input.js';
import { PixelRenderer } from './core/pixel.js';
import { KaijuAudio } from './core/audio.js';
import { FxManager } from './gfx/fx.js';
import { flashLightning } from './gfx/weather.js';
import { setWindSway } from './gfx/build.js';
import { ensureTortoiseShellJetMeshes } from './gfx/weapon-ribbons.js';
import { CityArena } from './world/city.js';
import { ARENA_ORDER, ARENA_SPECS, ArenaEnvironmentController, getArenaSkirmishSpawns } from './world/arenas.js';
import { HazardManager } from './world/hazards.js';
import { IsometricKaijuCamera } from './game/camera.js';
import { TITAN_SPECS } from './titans/specs.js';
import { buildSandwichTortoiseRig } from './titans/tortoise-model.js';
import { buildYogurtYetiRig } from './titans/yeti-model.js';
import { buildBobaBasiliskRig } from './titans/basilisk-model.js';
import { buildMelonMintMantisRig } from './titans/mantis-model.js';
import { createPlayerGroundCompassMesh } from './titans/sockets.js';
import { updateTitanAnimation } from './titans/anim.js';
import { enforce3DCityClearance, enforce3DPairClearance } from './titans/volumes.js';
import { TitanFighter } from './combat/fighter.js';
import { CombatResolver } from './combat/clash.js';
import {
  handleGameSpecialKey,
  installDebugBattleHook,
  processPlayerCombatCommands,
  resolvePlayerAimYaw,
  serializeBattleState,
  stepEndgameAndAttribution,
  syncMainMusicScore,
} from './combat/commands.js';
import { MinionManager } from './combat/minions.js';
import { PowerMoveDirector } from './combat/powermoves.js';
import { KaijuRivalAI } from './combat/ai.js';
import { softenBlows } from './combat/difficulty.js';
import { Practice, isDuel } from './combat/practice.js';
import { BattleHud } from './ui/hud.js';
import { TitleMenu } from './ui/title-menu.js';
import { parseInitialBootParams, runInitialBootSequence } from './ui/boot-loader.js';
import { PadMenu } from './ui/pad-menu.js';
import { PracticePanel } from './ui/practice-panel.js';
import { TunePanel } from './ui/tunepanel.js';
import { ColdOpen } from './ui/cold-open.js';
import { StoryDirector } from './campaign/story-director.js';
import { getUnlockedSkirmishArenas } from './campaign/campaign-boss-ai.js';

class KaijuBattleGame {
  constructor() {
    const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('game-canvas'));
    const uiRoot = /** @type {HTMLElement} */ (document.getElementById('ui-root'));
    this._uiRoot = uiRoot;
    this.coldOpen = new ColdOpen(this);

    this.scene = new THREE.Scene();
    this.pixel = new PixelRenderer(canvas);
    this.pixel.attachLights(this.scene);

    this.audio = new KaijuAudio();
    this.fx = new FxManager(this.scene);
    this.city = new CityArena(this.scene, this.fx);
    this.hazards = new HazardManager(this.scene, this.fx);
    this.soulsCam = new IsometricKaijuCamera(this.pixel);
    this.input = new InputManager(canvas);

    const tortoiseRig = buildSandwichTortoiseRig();
    const yetiRig = buildYogurtYetiRig();
    const basiliskRig = buildBobaBasiliskRig();
    const mantisRig = buildMelonMintMantisRig();
    this.scene.add(tortoiseRig.root, yetiRig.root, basiliskRig.root, mantisRig.root);
    this.playerCompass = createPlayerGroundCompassMesh();
    this.scene.add(this.playerCompass);

    this.tortoise = new TitanFighter(0, TITAN_SPECS.sandwich_tortoise, tortoiseRig);
    this.yeti = new TitanFighter(1, TITAN_SPECS.yogurt_yeti, yetiRig);
    this.basilisk = new TitanFighter(2, TITAN_SPECS.boba_basilisk, basiliskRig);
    this.mantis = new TitanFighter(3, TITAN_SPECS.melon_mint_mantis, mantisRig);
    /** @type {TitanFighter[]} */
    this.roster = [this.tortoise, this.yeti, this.basilisk, this.mantis];

    /** @type {TitanFighter} */
    this.player = this.tortoise;
    for (const f of this.roster) {
      /** @type {any} */ (f)._cityRef = this.city;
    }
    /** @type {TitanFighter[]} */
    this.rivals = [this.yeti, this.basilisk, this.mantis];
    this.rival = this.yeti;
    /** @type {KB.BattleMode} */
    this.battleMode = 'four_way_ffa';
    /** @type {KB.TitanId | null} */
    this.preferredDuelRivalId = null;
    /** @type {TitanFighter[]} */
    this.activeRoster = [this.player, ...this.rivals];

    this.minions = new MinionManager({
      scene: this.scene,
      city: this.city,
      hazards: this.hazards,
      fx: this.fx,
      audio: this.audio,
    });

    this.aiA = new KaijuRivalAI(2026);
    this.aiB = new KaijuRivalAI(2099);
    this.aiC = new KaijuRivalAI(2147);
    this._occA = new THREE.Vector3();
    this._occB = new THREE.Vector3();
    this._occC = new THREE.Vector3();
    this._occD = new THREE.Vector3();
    this._cursorWorld = new THREE.Vector3();

    this.tunePanel = new TunePanel(uiRoot);
    this.userPaused = false;
    this.fpsVisible = false;
    this.spectatorFastForward = false;
    this._endgameCuePlayed = false;
    /** @type {boolean[]} */
    this._prevAlive = [];
    this._hudCtx = {
      input: this.input,
      camera: this.soulsCam,
      pixel: this.pixel,
      city: this.city,
      audio: this.audio,
      cursorWorld: this._cursorWorld,
      minions: this.minions.pool,
      paused: false,
      fpsVisible: false,
      fastForward: false,
      campaignHoldKo: false,
      campaignBeacons: /** @type {any[]} */ ([]),
      allowSoloCombat: false,
    };

    this.hud = new BattleHud(uiRoot, {
      onSelectTitan: (id) => this.selectPlayerTitan(id),
      onCycleRival: () => this.cycleRivalTitan(),
      onToggleMode: () => this.toggleBattleMode(),
      onCycleArena: () => this.cycleArena(),
      onSelectRivalIndex: (idx) => {
        const picked = this.rivals[idx];
        if (picked && picked.isAlive && picked !== this.rival) {
          this.rival = picked;
          this.player._preferredTarget = picked;
          this.hud.showCallout('New target', picked.spec.name, '#ffd36e');
        }
      },
      onRematch: () => (this.campaign?.active ? this.campaign.retryCurrentCourse() : this.resetMatch()),
      onCampaignAct: (/** @type {string} */ act, /** @type {HTMLElement} */ btn) => {
        if (act === 'dossier') {
          this.campaign.openArchiveModal('pause');
        } else if (act === 'full-reset') {
          if (btn.dataset.armed !== '1') {
            btn.dataset.armed = '1';
            btn.textContent = 'Click again to erase everything';
          } else {
            btn.dataset.armed = '0';
            btn.textContent = 'Erase all story progress';
            this.campaign.clearProgressAndRestart(false, true);
          }
        }
      },
      onOpenTitle: () => this.openTitleMenu(),
      onToggleTune: () => this.tunePanel.toggle(),
      onToggleMute: () => {
        const muted = this.audio.toggleMute();
        this.hud.showCallout(
          muted ? 'Sound off' : 'Sound on',
          muted ? 'Press {mute} to turn it back on' : '',
          '#c8dcff'
        );
      },
      onTogglePause: () => this.toggleUserPause(),
      onToggleFps: () => {
        this.fpsVisible = !this.fpsVisible;
      },
      onToggleFastForward: () => {
        this.spectatorFastForward = !this.spectatorFastForward;
      },
      onToggleLockOn: () => {
        this.input.lockedOn = !this.input.lockedOn;
        this._announceAimMode();
      },
      onRotateCam: (dir) => {
        if (!this.powerDirector.active) this.soulsCam.rotateQuadrant(dir);
      },
      onBreath: () => {
        this.input.buffer('breath');
      },
      onBrace: () => {
        this.input.buffer('brace_press');
      },
      onDash: () => {
        this.input.buffer('heave');
      },
      onGrapple: () => {
        this.input.buffer('clinch');
        this.input.buffer('power_exec');
      },
      onPowerMove: () => {
        if (this.rivals.some((r) => r.isAlive && r.phase === 'toppled')) {
          this.input.buffer('power_exec');
          this.input.buffer('clinch');
        } else {
          this.input.buffer('apex');
        }
      },
      onAssist: () => this.input.buffer('assist'),
    });

    this.powerDirector = new PowerMoveDirector({
      camera: this.soulsCam,
      city: this.city,
      hazards: this.hazards,
      fx: this.fx,
      pixel: this.pixel,
      audio: this.audio,
      hud: this.hud,
      onBanner: (title, sub, active) => this.hud.setPowerBanner(title, sub, active),
    });

    this.resolver = new CombatResolver({
      scene: this.scene,
      minions: this.minions,
      city: this.city,
      hazards: this.hazards,
      fx: this.fx,
      pixel: this.pixel,
      camera: this.soulsCam,
      audio: this.audio,
      hud: this.hud,
      onPowerMoveTrigger: (atk, vic, key, bld) => {
        atk.powerMoveCount = (atk.powerMoveCount || 0) + 1;
        this.powerDirector.start(atk, vic, key, bld || null);
      },
      onCombatCallout: (main, sub, color) => this.hud.showCallout(main, sub, color),
    });

    this.arenaEnv = new ArenaEnvironmentController({
      city: this.city,
      hazards: this.hazards,
      fx: this.fx,
      pixel: this.pixel,
      camera: this.soulsCam,
      audio: this.audio,
      hud: this.hud,
      onCallout: (main, sub, color) => this.hud.showCallout(main, sub, color),
    });

    this.input.onSpecialKey = (code) => handleGameSpecialKey(this, code);

    const boot = parseInitialBootParams(window.location.search, TITAN_SPECS, ARENA_SPECS);
    if (boot.muted) this.audio.muted = true;
    const { initialTitan, initialArena, initialMode, initialRival, skipTitle, menuMode } = boot;
    this.battleMode = initialMode === 'campaign' ? 'four_way_ffa' : initialMode;
    this.preferredDuelRivalId = initialRival;
    this.campaign = new StoryDirector(this, uiRoot);
    this.practice = new Practice(this, new PracticePanel(uiRoot));

    this.held = false;
    this._shadersWarmed = false;
    this._lastRaf = performance.now();

    this.city.setArena(initialArena);
    this.pixel.applyArenaLighting(ARENA_SPECS[initialArena].lighting, initialArena);
    this.selectPlayerTitan(initialTitan, initialRival || undefined);

    this.titleMenu = new TitleMenu(uiRoot, {
      initialTitan,
      initialArena,
      initialMode: skipTitle ? initialMode : menuMode,
      initialRival,
      startOpen: !skipTitle,
      isMuted: () => this.audio.muted,
      onPreviewTitan: (id) => {
        if (!this.titleMenu?.isOpen) {
          this.selectPlayerTitan(id);
          this.pixel.render(this.scene, 1 / 60);
        }
      },
      onPreviewArena: (arenaId) => {
        if (!this.titleMenu?.isOpen) {
          this.selectArena(arenaId);
          this.pixel.render(this.scene, 1 / 60);
        }
      },
      prepareBattle: () => {
        const menu = this.titleMenu;
        const art = menu.selectedMode === 'campaign' ? this.campaign.preloadStory(menu.selectedId) : null;
        const warm = this._shadersWarmed ? null : this.warmShadersAsync((k) => menu.showProgress(k));
        return art || warm ? Promise.all([art, warm]) : null;
      },
      onStartBrawl: (id, arenaId, mode, rivalId) => {
        this.ensureShadersWarmed();
        if (mode === 'campaign') {
          this.campaign.startStory(id);
          this.pixel.render(this.scene, 1 / 60);
          return;
        }
        this.campaign.stopCampaign();
        if (mode) this.battleMode = mode;
        const targetArena = arenaId && ARENA_SPECS[arenaId] ? arenaId : 'downtown_bayfront';
        if (targetArena !== this.city.arenaId) {
          const ar = ARENA_SPECS[targetArena] || ARENA_SPECS.downtown_bayfront;
          this.city.setArena(ar.id);
          this.pixel.applyArenaLighting(ar.lighting, ar.id);
        }
        if (rivalId) this.preferredDuelRivalId = rivalId;
        this.selectPlayerTitan(id, rivalId);
        this.audio.playRoar(id, 1.0);
        this.pixel.render(this.scene, 1 / 60);
      },
      onToggleMute: () => this.audio.toggleMute(),
      onUiBlip: (f0, f1, dur) => this.audio.playUiBlip(f0, f1, dur),
      onToggleTune: () => this.tunePanel.toggle(),
      isOverlayBlocked: () => this.campaign.isModalOverlayOpen(),
      onOpenArchive: () => this.campaign.openArchiveModal('title'),
      onPlayFilm: () => this.coldOpen.replay(),
      onResetCampaign: () => {
        this.campaign.clearProgressAndRestart(false, false);
      },
    });

    this.padMenu = new PadMenu(this);
    runInitialBootSequence(this, boot);

    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  ensureShadersWarmed() {
    if (this._shadersWarmed) return;
    this._shadersWarmed = true;
    const h = this._getWarmHooks();
    this.pixel.warmUp(this.scene, h.show, h.restore, h.extraTextures);
  }

  /** @param {(ratio: number) => void} [onProgress] */
  warmShadersAsync(onProgress) {
    if (this._shadersWarmed) {
      if (onProgress) onProgress(1);
      return Promise.resolve(true);
    }
    if (this._warmPromise) return this._warmPromise;
    const h = this._getWarmHooks();
    this._warmPromise = this.pixel
      .warmUpAsync(this.scene, h.show, h.restore, { extraTextures: h.extraTextures, onProgress })
      .then((done) => {
        if (done) this._shadersWarmed = true;
        this._warmPromise = null;
        return done;
      })
      .catch(() => {
        this._warmPromise = null;
        return false;
      });
    return this._warmPromise;
  }

  _getWarmHooks() {
    const rigs = this.roster.map((f) => f.rig);
    const jetRig = ensureTortoiseShellJetMeshes(this.tortoise.rig, this.tortoise.rig.joints);
    return {
      extraTextures: this.fx.weather?.getAllAlphaTextures?.() || [],
      show: () => {
        this.fx.setWarmVisibility(true);
        this.city.setWarmVisibility(true);
        this.hazards.setWarmVisibility(true);
        this.minions.setWarmVisibility(true);
        if (jetRig) jetRig.group.visible = true;
        for (const r of rigs) {
          if (!r) continue;
          r.root.visible = true;
          for (const g of r.deckGlows || []) if (g?.parent) g.parent.visible = true;
          for (const k of Object.keys(r.armorMeshes || {})) {
            r.armorMeshes[k].intact.visible = true;
            if (r.armorMeshes[k].damaged) r.armorMeshes[k].damaged.visible = true;
            r.armorMeshes[k].broken.visible = true;
          }
        }
      },
      restore: () => {
        this.fx.setWarmVisibility(false);
        this.city.setWarmVisibility(false);
        this.hazards.setWarmVisibility(false);
        this.minions.setWarmVisibility(true);
        if (jetRig) jetRig.group.visible = false;
        for (const f of this.roster) {
          f.rig.root.visible = true;
          for (const z of f.armorZones) f._syncArmorMesh(z);
          for (const g of f.rig?.deckGlows || []) if (g?.parent) g.parent.visible = false;
        }
        this._syncActiveRoster();
      },
    };
  }

  /** @param {KB.ArenaId} arenaId */
  selectArena(arenaId) {
    if (this.campaign?.active && ARENA_ORDER.includes(arenaId)) {
      this.campaign.stopCampaign();
      this.battleMode = 'four_way_ffa';
    }
    const ar = ARENA_SPECS[arenaId] || ARENA_SPECS.downtown_bayfront;
    this.city.setArena(ar.id);
    this.pixel.applyArenaLighting(ar.lighting, ar.id);
    this.resetMatch();
  }

  cycleArena() {
    const pool = getUnlockedSkirmishArenas(this.campaign?.progress?.clearedCourses || []);
    const nextIdx = (pool.indexOf(this.city.arenaId) + 1) % pool.length;
    this.selectArena(pool[nextIdx]);
  }

  /** @param {KB.TitanId} id @param {KB.TitanId} [rivalId] */
  selectPlayerTitan(id, rivalId) {
    const picked = this.roster.find((f) => f.spec.id === id) || this.tortoise;
    this.player = picked;
    const allOthers = this.roster.filter((f) => f !== picked);
    const wantRivalId = rivalId || this.preferredDuelRivalId;
    const explicit = wantRivalId ? allOthers.find((r) => r.spec.id === wantRivalId) : null;
    const primary = explicit || allOthers[0];
    if (isDuel(this.battleMode)) {
      this.rivals = [primary];
      this.rival = primary;
      this.preferredDuelRivalId = primary.spec.id;
    } else {
      this.rivals = [primary, ...allOthers.filter((r) => r !== primary)];
      this.rival = primary;
    }
    this._syncActiveRoster();
    this.resetMatch();
  }

  /** @param {KB.BattleMode} mode @param {KB.TitanId} [rivalId] */
  setBattleMode(mode, rivalId) {
    if (mode === 'campaign') {
      this.campaign.startCourse(0, false);
      return;
    }
    if (this.campaign?.active) {
      this.campaign.stopCampaign();
      if (!ARENA_ORDER.includes(this.city.arenaId)) {
        this.city.setArena('downtown_bayfront');
        this.pixel.applyArenaLighting(ARENA_SPECS.downtown_bayfront.lighting, 'downtown_bayfront');
      }
    }
    this.battleMode = isDuel(mode) ? mode : 'four_way_ffa';
    if (rivalId) this.preferredDuelRivalId = rivalId;
    this.selectPlayerTitan(this.player.spec.id, rivalId || this.rival?.spec.id);
    this.hud.showCallout(
      { duel_1v1: '1v1 duel', practice: 'Practice' }[this.battleMode] || '4-way brawl',
      isDuel(this.battleMode)
        ? `${this.player.spec.name} vs. ${this.rival.spec.name}`
        : 'Last one standing wins',
      '#ffd86e'
    );
  }

  toggleBattleMode() {
    this.setBattleMode(isDuel(this.battleMode) ? 'four_way_ffa' : 'duel_1v1');
  }

  cycleRivalTitan() {
    if (isDuel(this.battleMode)) {
      const others = this.roster.filter((f) => f !== this.player);
      const curIdx = others.indexOf(this.rival);
      const nextRival = others[(curIdx + 1) % others.length];
      this.selectPlayerTitan(this.player.spec.id, nextRival.spec.id);
      this.hud.showCallout('New rival', `${this.player.spec.name} vs. ${nextRival.spec.name}`, '#ffd36e');
      return;
    }
    const living = this.rivals.filter((r) => r.isAlive);
    if (living.length === 0) return;
    if (living.length === 1) {
      this.rival = living[0];
    } else {
      const curIdx = living.indexOf(this.rival);
      this.rival = living[(curIdx + 1) % living.length];
    }
    this.player._preferredTarget = this.rival;
    this.hud.showCallout('New target', this.rival.spec.name, '#ffd36e');
  }

  _syncActiveRoster() {
    this.activeRoster = [this.player, ...this.rivals];
    this.player.slot = 0;
    for (let i = 0; i < this.rivals.length; i++) {
      this.rivals[i].slot = i + 1;
    }
    let inactiveSlot = this.rivals.length + 1;
    for (const f of this.roster) {
      if (this.activeRoster.includes(f)) {
        f.rig.root.visible = true;
      } else {
        f.slot = inactiveSlot++;
        f.hp = 0;
        f.phase = 'idle';
        f.currentMove = null;
        f.rig.root.visible = false;
        f.x = 999;
        f.z = 999;
      }
    }
    this._uiRoot?.classList.toggle('mode-campaign', Boolean(this.campaign?.active));
  }

  openTitleMenu() {
    this.userPaused = false;
    const wasCamp = Boolean(this.campaign?.active);
    if (wasCamp) this.campaign.stopCampaign();
    this._syncHud(0);
    this.titleMenu.open(
      this.player.spec.id,
      ARENA_ORDER.includes(this.city.arenaId) ? this.city.arenaId : 'downtown_bayfront',
      wasCamp ? 'campaign' : this.battleMode,
      this.rival?.spec.id || null
    );
  }

  toggleUserPause() {
    const livingTotal = (this.player.isAlive ? 1 : 0) + this.rivals.filter((r) => r.isAlive).length;
    if (livingTotal < 2 && !(this.campaign?.active && this.player.isAlive)) return;
    this.userPaused = !this.userPaused;
    this._syncHud(0);
  }

  _announceAimMode() {
    const livingTotal = (this.player.isAlive ? 1 : 0) + this.rivals.filter((r) => r.isAlive).length;
    if (livingTotal <= 1) return;
    this.hud.showCallout(
      this.input.lockedOn ? 'Locked on' : 'Free aim',
      this.input.lockedOn
        ? `You face ${this.rival.spec.name}. {lock} for free aim`
        : 'Aim with the mouse. {lock} to lock on',
      '#9ef4ff'
    );
  }

  /** @param {number} dt */
  _syncHud(dt) {
    if (!this.input.lockedOn && this.input.hasMouse) {
      this.pixel.screenToRivalOrGround(this.input.mouseNdcX, this.input.mouseNdcY, this.rivals, this._cursorWorld);
    }
    const showCompass = this.player.isAlive && !this.powerDirector.active && this.hud.hudMode !== 'cinema';
    this.playerCompass.visible = showCompass;
    if (showCompass) {
      const cr = (this.player.spec.radius || 5.4) * 1.14;
      this.playerCompass.position.set(this.player.x, 0.09 + Math.max(0, this.player.y || 0) * 0.15, this.player.z);
      this.playerCompass.rotation.y = this.player.yaw;
      this.playerCompass.scale.set(cr, 1, cr);
    }
    this._hudCtx.paused = this.userPaused;
    this._hudCtx.fpsVisible = this.fpsVisible;
    this._hudCtx.fastForward = this.spectatorFastForward;
    this._hudCtx.campaignHoldKo = Boolean(this.campaign?.holdKoModal);
    this._hudCtx.campaignActive = Boolean(this.campaign?.active);
    this._hudCtx.collarSevered = Boolean(this.campaign?.collarSevered);
    this._hudCtx.herdShieldCd = this.campaign?.herdShieldCd || 0;
    this._hudCtx.campaignBeacons = this.campaign?.active ? this.campaign.getObjectiveBeacons() : [];
    this._hudCtx.allowSoloCombat = Boolean(this.campaign?.allowSoloCombat);
    this.pixel.setOverboilAura(
      this.player.isAlive && !this.titleMenu.isOpen && this.player.boil >= 99 ? 1.0 : 0,
      this.player.spec.themeColor || 0xffb838
    );
    this.practice.step(dt);
    this.hud.update(this.player, this.rivals, this.resolver, dt, this.rival, this._hudCtx);
  }

  resetMatch() {
    this.userPaused = false;
    this.spectatorFastForward = false;
    this._endgameCuePlayed = false;
    this.hud.koInspectArena = false;
    this.hud._koRevealTimer = 0;
    this.powerDirector.reset();
    this.resolver.reset();
    /** @type {any} */ (this.city).campaignMode = this.battleMode === 'campaign';
    this.city.reset();
    this.arenaEnv.reset();
    this.hazards.reset();
    this.fx.clearArenaScars();
    this.aiA.reset();
    this.aiB.reset();
    this.aiC.reset();
    this.pixel.resetEffects();

    this._syncActiveRoster();
    this.rival = this.rivals[0];
    const sp = getArenaSkirmishSpawns(this.city.arenaId, this.battleMode);
    this.player.resetAt(sp[0][0], sp[0][1], sp[0][2]);
    for (let i = 0; i < this.rivals.length; i++) {
      const t = sp[i + 1] || sp[sp.length - 1];
      if (this.rivals[i]) this.rivals[i].resetAt(t[0], t[1], t[2]);
    }
    this.player._preferredTarget = this.rival;

    for (const f of this.activeRoster) {
      updateTitanAnimation(f, 1 / 60, null);
    }
    this._prevAlive = this.activeRoster.map((f) => f.isAlive);
    this.minions.reset(this.battleMode === 'practice' ? [this.player] : this.activeRoster);
    this.soulsCam.snapTo(this.player, this.rivals);
    this.pixel.syncOrthoFrustumAndSnap();
    this.input.combatInputCount = 0;
    if (this.input.hasMouse) {
      this.pixel.screenToGround(this.input.mouseNdcX, this.input.mouseNdcY, this._cursorWorld, 0);
    } else {
      this._cursorWorld.set(
        this.player.x + Math.sin(this.player.yaw) * 18.0,
        0,
        this.player.z + Math.cos(this.player.yaw) * 18.0
      );
    }
    this.hud.clearCallouts();
    const ar = ARENA_SPECS[this.city.arenaId] || ARENA_SPECS.downtown_bayfront;
    const modeSub = isDuel(this.battleMode) ? `${this.player.spec.name} vs. ${this.rival.spec.name}` : ar.timeLabel;
    this.hud.showStandoffBanner(ar.name.toUpperCase(), modeSub);
  }

  tryExecution(actor, target) {
    const canExec = actor.canAct || actor.phase === 'recovery' || actor.phase === 'heave';
    if (this.powerDirector.active || !canExec) return false;
    if (!target || !target.isAlive || target.phase !== 'toppled') return false;
    const dist = Math.hypot(target.x - actor.x, target.z - actor.z);
    if (dist > 34.5) return false;
    const ok = this.powerDirector.start(actor, target, 'execution', null);
    if (ok) actor.powerMoveCount = (actor.powerMoveCount || 0) + 1;
    return ok;
  }

  /** @param {boolean} [forAttack=false] */
  _getPlayerAimYaw(forAttack = false) {
    return resolvePlayerAimYaw(this, forAttack);
  }

  _getPlayerWishXZ() {
    const moveHeld = Math.hypot(this.input.moveX, this.input.moveZ) > 0.15;
    const basis = this.soulsCam.getScreenBasisXZ(moveHeld);
    return {
      wishX: basis.rightX * this.input.moveX + basis.upX * this.input.moveZ,
      wishZ: basis.rightZ * this.input.moveX + basis.upZ * this.input.moveZ,
    };
  }

  _updateThreeWayOcclusion(dt) {
    this._occA.set(this.player.x, 12, this.player.z);
    const alpha = !this.rivals[0] ? this.minions?.pool?.find((m) => m.isAlive && m._isEliteAlpha) : null;
    if (this.rivals[0]) this._occB.set(this.rivals[0].x, 12, this.rivals[0].z);
    else if (alpha) this._occB.set(alpha.x, 9, alpha.z);
    else this._occB.copy(this._occA);
    const r1 = this.rivals[1];
    const r2 = this.rivals[2];
    if (r1) this._occC.set(r1.x, 12, r1.z);
    if (r2) this._occD.set(r2.x, 12, r2.z);
    this.city.updateOcclusion(this.pixel.fwd, this._occA, this._occB, dt, r1 ? this._occC : null, r2 ? this._occD : null);
  }

  /** @param {number} rawDt */
  stepSimulation(rawDt) {
    const unscaledDt = Math.min(0.05, Math.max(0.001, rawDt));
    this.input.update(unscaledDt, this.player.hitstopTimer > 0);

    if (this.rival && !this.rival.isAlive) {
      const aliveRival = this.rivals.find((r) => r.isAlive);
      if (aliveRival) this.rival = aliveRival;
    }

    const qTurn = this.input.consumeQuadrantTurn();
    if (qTurn !== 0 && !this.powerDirector.active) {
      this.soulsCam.rotateQuadrant(qTurn);
    }

    if (this.powerDirector.active) {
      const pmAtk = this.powerDirector.attacker;
      const pmVic = this.powerDirector.victim;
      this.powerDirector.update(unscaledDt);

      for (const f of this.activeRoster) {
        const isActor = f === pmAtk || f === pmVic;
        if (!isActor && pmAtk && pmVic) {
          for (const actor of [pmAtk, pmVic]) {
            const dx = f.x - actor.x;
            const dz = f.z - actor.z;
            const d = Math.hypot(dx, dz) || 0.01;
            const minSep = f.spec.radius + actor.spec.radius + 1.6;
            if (d < minSep) {
              f.x += (dx / d) * (minSep - d);
              f.z += (dz / d) * (minSep - d);
            }
          }
        }
        updateTitanAnimation(f, unscaledDt, null, !isActor);
        if (!isActor && f.isAlive) {
          enforce3DCityClearance(f, this.city, { forceTier: 2, structDamage: 75 });
        }
      }
      if (pmAtk && pmVic) enforce3DPairClearance(pmAtk, pmVic);
      this.minions.updateDuringPowerMove(unscaledDt, pmAtk, pmVic);
      this.powerDirector.resolve3DCityImpact();
      const wDt = this.powerDirector.worldDt(unscaledDt);
      this.city.update(wDt);
      this.hazards.update(wDt);
      this.fx.update(wDt);
      this.powerDirector.syncBeams(this.activeRoster);
      this.soulsCam.update(this.player, this.rivals, true, 0, unscaledDt);
      this.audio?.setListener?.(this.soulsCam.look.x, this.soulsCam.look.z, Math.cos(this.soulsCam.yaw), -Math.sin(this.soulsCam.yaw));
      this.pixel.updateShadowFocus(this.soulsCam.look.x, this.soulsCam.look.z);
      this.fx.setWeatherFocus(this.soulsCam.look.x, this.soulsCam.look.z, this.soulsCam.yaw);
      flashLightning(this);
      this._updateThreeWayOcclusion(unscaledDt);
      this._syncHud(unscaledDt);
      return;
    }

    const baseDt = unscaledDt * TUNE.timeScale;
    const dt = baseDt * this.resolver.timeDilation;
    const { wishX, wishZ } = this._getPlayerWishXZ();
    this.player.clinchWishX = wishX;
    this.player.clinchWishZ = wishZ;
    this.player._preferredTarget = this.rival;

    const r0 = this.rivals[0];
    const r1 = this.rivals[1];
    const r2 = this.rivals[2];

    softenBlows(this);
    processPlayerCombatCommands(this);
    const campTeam = this.battleMode === 'campaign';
    this.resolver.campaignMode = campTeam;
    const aiCmdA = r0
      ? this.aiA.update(r0, campTeam ? [this.player] : [this.player, r1, r2].filter(Boolean), this.resolver, dt, (vic) => this.tryExecution(r0, vic), campTeam ? [r1].filter(Boolean) : undefined)
      : null;
    if (r0 && aiCmdA) {
      r0.clinchWishX = aiCmdA.wishX;
      r0.clinchWishZ = aiCmdA.wishZ;
    }

    const aiCmdB = r1
      ? this.aiB.update(r1, campTeam ? [this.player] : [this.player, r0, r2].filter(Boolean), this.resolver, dt, (vic) => this.tryExecution(r1, vic), campTeam ? [r0].filter(Boolean) : undefined)
      : null;
    if (r1 && aiCmdB) {
      r1.clinchWishX = aiCmdB.wishX;
      r1.clinchWishZ = aiCmdB.wishZ;
    }

    const aiCmdC = r2
      ? this.aiC.update(r2, [this.player, r0, r1].filter(Boolean), this.resolver, dt, (vic) => this.tryExecution(r2, vic))
      : null;
    if (r2 && aiCmdC) {
      r2.clinchWishX = aiCmdC.wishX;
      r2.clinchWishZ = aiCmdC.wishZ;
    }

    this.resolver.hasPlayerContext = true;
    this.resolver.playerSlot = this.player.slot;
    const allFrozen = this.resolver.update(this.activeRoster, dt);

    if (!this.powerDirector.active) {
      if (!allFrozen) {
        const aimYaw = this._getPlayerAimYaw(false);
        const wishMoving = Math.hypot(wishX, wishZ) > 0.15;
        const mouseActivelyAiming = this.input.hasMouse && this.input.mouseMoveAge < 0.32;
        const guideYaw = this.input.lockedOn
          ? aimYaw
          : this.input.hasMouse && (this.player.phase !== 'idle' || (!wishMoving && mouseActivelyAiming))
            ? aimYaw
            : null;

        this.player.update({
          dt,
          wishX,
          wishZ,
          targetYaw: guideYaw,
          charge: this.input.chargeHeld,
        });

        if (r0 && aiCmdA) {
          r0.update({
            dt,
            wishX: aiCmdA.wishX,
            wishZ: aiCmdA.wishZ,
            targetYaw: aiCmdA.targetYaw,
            charge: aiCmdA.charge,
          });
        }

        if (r1 && aiCmdB) {
          r1.update({
            dt,
            wishX: aiCmdB.wishX,
            wishZ: aiCmdB.wishZ,
            targetYaw: aiCmdB.targetYaw,
            charge: aiCmdB.charge,
          });
        }

        if (r2 && aiCmdC) {
          r2.update({
            dt,
            wishX: aiCmdC.wishX,
            wishZ: aiCmdC.wishZ,
            targetYaw: aiCmdC.targetYaw,
            charge: aiCmdC.charge,
          });
        }

        for (const f of this.activeRoster) {
          if (f._justBraked) {
            f._justBraked = false;
            this.fx.spawnScar(f.x, f.z, f.yaw, 5.2, 'skid');
            this.fx.dustPlume(f.x, f.z, 7, 8.8);
            this.soulsCam.addShake(f === this.player ? 0.36 : 0.12);
            if (f === this.player) this.soulsCam.addKick(Math.sin(f.yaw) * 0.4, Math.cos(f.yaw) * 0.4, -0.32, 0);
            this.audio.playFootstep(1.25 * TUNE.strideWeight);
          }
        }
      }

      const onFoot = (fx, fz, weight) => this.arenaEnv.handleFootstep(fx, fz, weight, this.soulsCam);

      for (const f of this.activeRoster) {
        const fFrozen = (f.hitstopTimer || 0) > 0;
        updateTitanAnimation(f, dt, fFrozen ? null : onFoot, fFrozen);
      }

      for (let i = 0; i < this.activeRoster.length; i++) {
        for (let j = i + 1; j < this.activeRoster.length; j++) {
          enforce3DPairClearance(this.activeRoster[i], this.activeRoster[j]);
        }
      }
      this.resolver.resolvePostPoseCityCollisions(this.activeRoster);
      for (let i = 0; i < this.activeRoster.length; i++) {
        for (let j = i + 1; j < this.activeRoster.length; j++) {
          if (enforce3DPairClearance(this.activeRoster[i], this.activeRoster[j]) > 0.05) {
            enforce3DCityClearance(this.activeRoster[i], this.city, { forceTier: 2, structDamage: 95 });
            enforce3DCityClearance(this.activeRoster[j], this.city, { forceTier: 2, structDamage: 95 });
          }
        }
      }
      this.resolver.syncPostAnimBeams(this.activeRoster);
      this.minions.update(dt, this.activeRoster, this.resolver, allFrozen);
      if (!allFrozen) {
        this.arenaEnv.update(dt, this.activeRoster, this.minions.pool, this.resolver.clockTime);
      }
    }

    this.city.update(dt);
    this.hazards.update(dt);
    this.fx.update(dt);
    stepEndgameAndAttribution(this, unscaledDt);

    const yawDelta = this.input.camYawDelta;
    this.input.camYawDelta = 0;
    const inHitstop = this.resolver.hitstopTimer > 0 || (this.player.hitstopTimer || 0) > 0;
    this.soulsCam.update(this.player, this.rivals, this.input.lockedOn, yawDelta, unscaledDt, inHitstop);
    this.audio?.setListener?.(this.soulsCam.look.x, this.soulsCam.look.z, Math.cos(this.soulsCam.yaw), -Math.sin(this.soulsCam.yaw));
    this.pixel.updateShadowFocus(this.soulsCam.look.x, this.soulsCam.look.z);
    this.fx.setWeatherFocus(this.soulsCam.look.x, this.soulsCam.look.z, this.soulsCam.yaw);
    if (this.fx.weather) setWindSway(this.fx.weather.windX * 0.035, this.fx.weather.windZ * 0.035);
    flashLightning(this);

    this._updateThreeWayOcclusion(unscaledDt);
    this._syncHud(unscaledDt);
  }

  /** @param {number} now */
  _loop(now) {
    requestAnimationFrame(this._loop);
    // The first frame can be stamped before a slow start ends
    const dt = Math.max(0, Math.min(0.05, (now - this._lastRaf) / 1000));
    this._lastRaf = now;
    this.padMenu.frame();
    if (this.held || this.coldOpen.active) return;
    if (this.campaign.isModalOverlayOpen()) {
      this.campaign.update(dt);
      this.tunePanel.tickFps(dt);
      return;
    }
    if (this.titleMenu.isOpen) {
      this.titleMenu.update(dt);
      syncMainMusicScore(this, dt, true);
      this.tunePanel.tickFps(dt);
      return;
    }
    if (this.campaign.update(dt)) {
      this.tunePanel.tickFps(dt);
      return;
    }
    if (this.userPaused) {
      if (this.audio.ambientGain && this.audio.ctx) {
        this.audio.ambientGain.gain.setTargetAtTime(0.012, this.audio.ctx.currentTime, 0.25);
      }
      this.input.update(0);
      this._syncHud(dt);
      this.tunePanel.tickFps(dt);
      return;
    }

    const specFf =
      !this.player.isAlive &&
      this.spectatorFastForward &&
      this.rivals.filter((r) => r.isAlive).length > 1 &&
      !this.powerDirector.active;
    this.stepSimulation(dt);
    if (specFf) this.stepSimulation(dt);
    syncMainMusicScore(this, dt, false);
    this.pixel.render(this.scene, dt);
    this.tunePanel.tickFps(dt);
  }

  /** Deterministic JSON state snapshot for automated verification. */
  toStateObject() {
    return serializeBattleState(this);
  }
}

const game = new KaijuBattleGame();
installDebugBattleHook(game);
