import { TILE_SIZE, World } from "./world.js";

export class Game {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.assets = assets;
    this.world = new World(0);

    this.state = "MENU"; // MENU | PLAYING | PAUSED | LEVEL_COMPLETE | GAMEOVER | VICTORY
    this.score = 0;
    const save = this.#loadSave();
    this.unlockedLevel = save.unlockedLevel;
    this.completedLevels = new Set(save.completedLevels);
    this.bestScore = save.bestScore;
    this.assets.muted = save.muted;
    this.assets.setVolume(save.volume);
    this.equalizedAwarded = false;
    this.lastTime = 0;
    this.lastMoveAt = 0;
    this.rafId = null;

    this.ui = {
      level: document.getElementById("hud-level"),
      score: document.getElementById("hud-score"),
      thermalBar: document.getElementById("hud-thermal-bar"),
      thermalText: document.getElementById("hud-thermal-text"),
      shards: document.getElementById("hud-shards"),
      wind: document.getElementById("hud-wind"),
      windBar: document.getElementById("hud-wind-bar"),
      rotor: document.getElementById("hud-rotor"),
      polarity: document.getElementById("hud-polarity"),
      crack: document.getElementById("hud-crack"),
      overlay: document.getElementById("overlay"),
      overlayTitle: document.getElementById("overlay-title"),
      overlayDesc: document.getElementById("overlay-desc"),
      btnStart: document.getElementById("btn-start"),
      btnRestart: document.getElementById("btn-restart"),
      btnPause: document.getElementById("btn-pause"),
      btnMenu: document.getElementById("btn-menu"),
      mainMenu: document.getElementById("main-menu"),
      menuHome: document.getElementById("menu-home"),
      menuTutorialPanel: document.getElementById("menu-tutorial-panel"),
      menuSettingsPanel: document.getElementById("menu-settings-panel"),
      menuExitPanel: document.getElementById("menu-exit-panel"),
      menuPlay: document.getElementById("menu-play"),
      menuTutorial: document.getElementById("menu-tutorial"),
      menuSettings: document.getElementById("menu-settings"),
      menuExit: document.getElementById("menu-exit"),
      tutorialBack: document.getElementById("tutorial-back"),
      settingsBack: document.getElementById("settings-back"),
      exitReturn: document.getElementById("exit-return"),
      settingAudio: document.getElementById("setting-audio"),
      settingVolume: document.getElementById("setting-volume"),
      settingGlow: document.getElementById("setting-glow"),
      settingReset: document.getElementById("setting-reset")
    };

    if (this.ui.settingAudio) this.ui.settingAudio.checked = !save.muted;
    if (this.ui.settingVolume) this.ui.settingVolume.value = String(Math.round(save.volume * 100));
    if (this.ui.settingGlow) {
      this.ui.settingGlow.checked = save.glow;
      this.ui.mainMenu.classList.toggle("no-glow", !save.glow);
    }

    this.#bindEvents();
    this.resize();
    this.#syncHud();

    const params = new URLSearchParams(window.location.search);
    if (params.get("autostart") === "1") {
      this.world.loadLevel(0);
      this.resize();
      this.state = "PLAYING";
      this.ui.mainMenu.classList.remove("visible");
      this.#hideOverlay();
    }
  }

  #bindEvents() {
    window.addEventListener("resize", () => this.resize());

    window.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        e.preventDefault();
      }
      if (key === "p" || key === "escape") {
        this.togglePause();
        return;
      }
      if (key === "r" && (this.state === "PLAYING" || this.state === "GAMEOVER" || this.state === "PAUSED")) {
        this.restartSector();
        return;
      }
      if (this.state !== "PLAYING") return;

      if (key === "e" || key === " ") {
        if (!e.repeat) this.world.rotateNearestVane(this.assets, 1);
        return;
      }
      if (key === "q") {
        if (!e.repeat) this.world.rotateNearestVane(this.assets, -1);
        return;
      }

      if (key === "w" || key === "arrowup") this.#move(0, -1);
      else if (key === "s" || key === "arrowdown") this.#move(0, 1);
      else if (key === "a" || key === "arrowleft") this.#move(-1, 0);
      else if (key === "d" || key === "arrowright") this.#move(1, 0);
    });

    this.canvas.addEventListener("click", (e) => {
      if (this.state !== "PLAYING") return;
      this.assets.unlockAudio();
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = (this.world.cols * TILE_SIZE) / rect.width;
      const scaleY = (this.world.rows * TILE_SIZE) / rect.height;
      const tx = Math.floor(((e.clientX - rect.left) * scaleX) / TILE_SIZE);
      const ty = Math.floor(((e.clientY - rect.top) * scaleY) / TILE_SIZE);

      if (tx < 0 || tx >= this.world.cols || ty < 0 || ty >= this.world.rows) return;
      if (this.world.selectOrRotateVaneAt(tx, ty, this.assets)) return;
      if (this.world.selectBlockAt(tx, ty, this.assets)) return;

      const dx = tx - this.world.player.x;
      const dy = ty - this.world.player.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        this.#move(dx, dy);
      }
    });

    this.ui.btnStart.addEventListener("click", () => {
      this.assets.unlockAudio();
      if (this.state === "VICTORY") {
        this.world.loadLevel(0);
      } else if (this.state === "GAMEOVER") {
        this.restartSector();
        return;
      } else if (this.state === "LEVEL_COMPLETE") {
        this.world.loadLevel(this.world.levelIndex + 1);
        this.equalizedAwarded = false;
        this.resize();
      }
      this.state = "PLAYING";
      this.#hideOverlay();
    });

    this.ui.btnRestart.addEventListener("click", () => {
      this.assets.unlockAudio();
      this.restartSector();
    });

    this.ui.btnPause.addEventListener("click", () => this.togglePause());

    this.ui.btnMenu.addEventListener("click", () => {
      this.returnToMainMenu();
    });

    this.ui.menuPlay.addEventListener("click", () => {
      this.assets.unlockAudio();
      this.assets.startKilnAmbience();
      this.assets.playTone(520, 0.09, "triangle", 0.08);
      this.world.loadLevel(0);
      this.resize();
      this.state = "PLAYING";
      this.ui.mainMenu.classList.remove("visible");
      this.#hideOverlay();
    });

    this.ui.menuTutorial.addEventListener("click", () => {
      window.location.href = "tutorial.html";
    });

    this.ui.menuSettings.addEventListener("click", () => {
      this.assets.unlockAudio();
      this.assets.playTone(420, 0.06, "triangle", 0.06);
      this.#showMenuPanel(this.ui.menuSettingsPanel);
    });

    this.ui.menuExit.addEventListener("click", () => {
      this.assets.playTone(220, 0.1, "sine", 0.06);
      window.close();
      this.#showMenuPanel(this.ui.menuExitPanel);
    });

    this.ui.tutorialBack.addEventListener("click", () => {
      this.#showMenuPanel(this.ui.menuHome);
    });

    this.ui.settingsBack.addEventListener("click", () => {
      this.#showMenuPanel(this.ui.menuHome);
    });

    this.ui.exitReturn.addEventListener("click", () => {
      this.#showMenuPanel(this.ui.menuHome);
    });

    this.ui.settingAudio.addEventListener("change", (e) => {
      this.assets.muted = !e.target.checked;
      this.assets.setVolume(this.assets.volume);
      this.#saveState();
    });

    if (this.ui.settingVolume) {
      this.ui.settingVolume.addEventListener("input", (e) => {
        this.assets.setVolume(Number(e.target.value) / 100);
        this.#saveState();
      });
    }

    this.ui.settingGlow.addEventListener("change", (e) => {
      this.ui.mainMenu.classList.toggle("no-glow", !e.target.checked);
      this.#saveState();
    });

    if (this.ui.settingReset) {
      this.ui.settingReset.addEventListener("click", () => {
        if (window.confirm("Reset all saved progress, unlocked sectors, and best score?")) {
          this.unlockedLevel = 1;
          this.completedLevels.clear();
          this.bestScore = 0;
          this.score = 0;
          try {
            localStorage.removeItem("go652_save_v1");
            localStorage.removeItem("go652_unlocked_level");
          } catch {
            // ignore storage errors
          }
          this.world.loadLevel(0);
          this.#syncHud();
        }
      });
    }

    document.querySelectorAll(".dpad-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (this.state !== "PLAYING") return;
        const dir = btn.dataset.dir;
        if (dir === "up") this.#move(0, -1);
        else if (dir === "down") this.#move(0, 1);
        else if (dir === "left") this.#move(-1, 0);
        else if (dir === "right") this.#move(1, 0);
      });
    });
  }

  #move(dx, dy) {
    if (this.state !== "PLAYING") return;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    const now = performance.now();
    if (now - this.lastMoveAt < 95) return;
    this.lastMoveAt = now;

    const moved = this.world.tryMovePlayer(dx, dy, this.assets);
    if (!moved) return;

    if (
      this.world.player.x === this.world.exit.x &&
      this.world.player.y === this.world.exit.y &&
      this.world.isGateOpen()
    ) {
      this.assets.playTone(880, 0.16, "triangle", 0.1);
      if (this.world.levelIndex + 1 < this.world.totalLevels) {
        const thermalBonus = Math.round(this.world.player.thermal) * 10;
        const shardBonus = this.world.shards.length * 150;
        this.score += thermalBonus + shardBonus;
        this.completedLevels.add(this.world.levelIndex + 1);
        this.unlockedLevel = Math.max(this.unlockedLevel, this.world.levelIndex + 2);
        this.bestScore = Math.max(this.bestScore, this.score);
        this.#saveState();
        this.state = "LEVEL_COMPLETE";
        this.#showOverlay(
          `${this.world.name} Complete`,
          `Gauges Equalized! Thermal Core: ${Math.round(this.world.player.thermal)}% (+${thermalBonus}) · Shards: ${this.world.shards.length} (+${shardBonus}) · Total Score: ${this.score}`,
          "NEXT LEVEL",
          true
        );
      } else {
        const thermalBonus = Math.round(this.world.player.thermal) * 15;
        const shardBonus = this.world.shards.length * 200;
        this.score += thermalBonus + shardBonus;
        this.completedLevels.add(this.world.levelIndex + 1);
        this.bestScore = Math.max(this.bestScore, this.score);
        this.#saveState();
        this.state = "VICTORY";
        this.#showOverlay(
          "Master Kiln Calibrated",
          `go652 mastered all 4 sectors! Final Thermal: ${Math.round(this.world.player.thermal)}% (+${thermalBonus}) · Shards: ${this.world.shards.length} (+${shardBonus}) · Total Score: ${this.score}`,
          "PLAY AGAIN",
          false
        );
      }
    }
  }

  resize() {
    const wrap = this.canvas.parentElement;
    if (!wrap) return;

    const worldW = this.world.cols * TILE_SIZE;
    const worldH = this.world.rows * TILE_SIZE;
    const dpr = window.devicePixelRatio || 1;

    this.canvas.width = worldW * dpr;
    this.canvas.height = worldH * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scale = Math.min(
      (wrap.clientWidth - 16) / worldW,
      (wrap.clientHeight - 16) / worldH,
      1.6
    );
    const safeScale = Math.max(0.4, scale);
    this.canvas.style.width = `${Math.floor(worldW * safeScale)}px`;
    this.canvas.style.height = `${Math.floor(worldH * safeScale)}px`;
  }

  togglePause() {
    if (this.state === "PLAYING") {
      this.state = "PAUSED";
      this.#showOverlay("Paused", "Thermal core stabilization on hold.", "RESUME", true);
    } else if (this.state === "PAUSED") {
      this.state = "PLAYING";
      this.#hideOverlay();
    }
  }

  restartSector() {
    this.world.loadLevel(this.world.levelIndex);
    this.state = "PLAYING";
    this.#hideOverlay();
  }

  returnToMainMenu() {
    this.state = "MENU";
    this.#hideOverlay();
    this.#showMenuPanel(this.ui.menuHome);
    this.ui.mainMenu.classList.add("visible");
  }

  #showMenuPanel(targetPanel) {
    [
      this.ui.menuHome,
      this.ui.menuTutorialPanel,
      this.ui.menuSettingsPanel,
      this.ui.menuExitPanel
    ].forEach((panel) => {
      panel.classList.toggle("hidden", panel !== targetPanel);
    });
  }

  #showOverlay(title, desc, startLabel, showRestart) {
    this.ui.overlayTitle.textContent = title;
    this.ui.overlayDesc.textContent = desc;
    this.ui.btnStart.textContent = startLabel;
    this.ui.btnRestart.classList.toggle("hidden", !showRestart);
    this.ui.overlay.classList.add("visible");
  }

  #hideOverlay() {
    this.ui.overlay.classList.remove("visible");
  }

  #syncHud() {
    const thermal = Math.round(this.world.player.thermal);
    const collected = this.world.shards.filter((s) => s.collected).length;
    const total = this.world.shards.length;
    const activeVanes = this.world.vanes.filter((v) => v.active).length;
    const totalVanes = this.world.vanes.length;
    const gateText = this.world.isGateOpen() ? "OPEN" : "SEALED";

    this.ui.level.textContent = `${this.world.levelIndex + 1} / ${this.world.totalLevels}`;
    if (this.ui.score) this.ui.score.textContent = `${this.score}`;
    this.ui.thermalBar.style.width = `${thermal}%`;
    this.ui.thermalText.textContent = `${thermal}%`;
    this.ui.shards.textContent = `${collected}/${total} · ${activeVanes}/${totalVanes}V · ${gateText}`;

    const gauges = this.world.getTowerWindSpeeds();
    const windPct = Math.min(100, Math.round((gauges.west / 25) * 100));
    this.ui.windBar.style.width = `${windPct}%`;
    const eqLabel = gauges.equal ? "EQUAL" : "UNEQUAL";
    const towerText = gauges.hasFour
      ? `T1:${gauges.west} T2:${gauges.center} T3:${gauges.east} T4:${gauges.fourth}`
      : gauges.hasThree
        ? `W:${gauges.west} C:${gauges.center} E:${gauges.east}`
        : `W:${gauges.west} E:${gauges.east}`;
    this.ui.wind.textContent = `${towerText} m/s (${eqLabel} · ${gauges.minTarget}-${gauges.maxTarget})`;

    const activeRotor = this.world.selectedVane || this.world.vanes[0];
    const rotorDeg = activeRotor ? Math.round(((activeRotor.angleOffset * 180) / Math.PI) % 360) : 0;
    this.ui.rotor.textContent = `${rotorDeg}°`;

    if (this.world.selectedBlock) {
      this.ui.polarity.textContent = this.world.selectedBlock.polarity === "+" ? "+ KILN" : "- GLAZE";
    } else {
      const polarityIdx = (this.world.levelIndex + (activeRotor ? Math.round(rotorDeg / 90) : 0)) % 2;
      this.ui.polarity.textContent = polarityIdx === 0 ? "+ KILN" : "- GLAZE";
    }

    this.ui.crack.classList.remove("safe", "warn", "danger");
    if (thermal <= 30) {
      this.ui.crack.textContent = "CRACK RISK";
      this.ui.crack.classList.add("danger");
    } else if (thermal <= 60) {
      this.ui.crack.textContent = "STRAIN";
      this.ui.crack.classList.add("warn");
    } else {
      this.ui.crack.textContent = "SAFE";
      this.ui.crack.classList.add("safe");
    }
  }

  #loadSave() {
    const defaults = {
      unlockedLevel: 1,
      completedLevels: [],
      bestScore: 0,
      muted: false,
      volume: 0.7,
      glow: true
    };
    try {
      const raw = localStorage.getItem("go652_save_v1");
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return { ...defaults, ...parsed };
    } catch {
      return defaults;
    }
  }

  #saveState() {
    try {
      localStorage.setItem(
        "go652_save_v1",
        JSON.stringify({
          unlockedLevel: this.unlockedLevel,
          completedLevels: Array.from(this.completedLevels),
          bestScore: this.bestScore,
          muted: this.assets.muted,
          volume: this.assets.volume,
          glow: this.ui.settingGlow ? this.ui.settingGlow.checked : true
        })
      );
    } catch {
      // ignore storage errors
    }
  }

  start() {
    this.lastTime = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      if (this.state === "PLAYING") {
        this.world.update(dt);
        if (!this.equalizedAwarded && this.world.getTowerWindSpeeds().equal) {
          this.equalizedAwarded = true;
          this.score += 150;
          this.assets.playGaugeConfirm();
        }
        if (this.world.player.thermal <= 0) {
          this.state = "GAMEOVER";
          this.assets.playTone(130, 0.25, "sawtooth", 0.08);
          this.#showOverlay(
            "Ceramic Fracture",
            "Thermal Crack Failure: Your thermal core froze in the gale. Shelter behind shields and reheat at braziers.",
            "RETRY",
            false
          );
        } else if (this.world.levelIndex >= 2 && this.world.routeTimer <= 0) {
          this.state = "GAMEOVER";
          this.assets.playTone(130, 0.25, "sawtooth", 0.08);
          this.#showOverlay(
            "Cooling Route Closed",
            "Passage Sealed: The cooling route timer expired before go652 reached the exit. Equalize gauges and lock bridges sooner.",
            "RETRY",
            false
          );
        }
      }

      this.ctx.clearRect(0, 0, this.world.cols * TILE_SIZE, this.world.rows * TILE_SIZE);
      this.world.render(this.ctx, this.assets.sprites);
      this.#syncHud();

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }
}
