import { TILE_SIZE, World } from "./world.js";

export class Game {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.assets = assets;
    this.world = new World(0);

    this.state = "MENU"; // MENU | PLAYING | PAUSED | GAMEOVER | VICTORY
    this.lastTime = 0;
    this.rafId = null;

    this.ui = {
      level: document.getElementById("hud-level"),
      thermalBar: document.getElementById("hud-thermal-bar"),
      thermalText: document.getElementById("hud-thermal-text"),
      shards: document.getElementById("hud-shards"),
      wind: document.getElementById("hud-wind"),
      overlay: document.getElementById("overlay"),
      overlayTitle: document.getElementById("overlay-title"),
      overlayDesc: document.getElementById("overlay-desc"),
      btnStart: document.getElementById("btn-start"),
      btnRestart: document.getElementById("btn-restart"),
      btnPause: document.getElementById("btn-pause")
    };

    this.#bindEvents();
    this.resize();
    this.#syncHud();
  }

  #bindEvents() {
    window.addEventListener("resize", () => this.resize());

    window.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        e.preventDefault();
      }
      if (key === "p") {
        this.togglePause();
        return;
      }
      if (key === "r" && (this.state === "PLAYING" || this.state === "GAMEOVER")) {
        this.restartSector();
        return;
      }
      if (this.state !== "PLAYING") return;

      if (key === "w" || key === "arrowup") this.#move(0, -1);
      else if (key === "s" || key === "arrowdown") this.#move(0, 1);
      else if (key === "a" || key === "arrowleft") this.#move(-1, 0);
      else if (key === "d" || key === "arrowright") this.#move(1, 0);
    });

    this.ui.btnStart.addEventListener("click", () => {
      this.assets.unlockAudio();
      if (this.state === "VICTORY") {
        this.world.loadLevel(0);
      } else if (this.state === "GAMEOVER") {
        this.restartSector();
        return;
      }
      this.state = "PLAYING";
      this.#hideOverlay();
    });

    this.ui.btnRestart.addEventListener("click", () => {
      this.assets.unlockAudio();
      this.restartSector();
    });

    this.ui.btnPause.addEventListener("click", () => this.togglePause());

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
    const moved = this.world.tryMovePlayer(dx, dy, this.assets);
    if (!moved) return;

    if (
      this.world.player.x === this.world.exit.x &&
      this.world.player.y === this.world.exit.y &&
      this.world.isGateOpen()
    ) {
      this.assets.playTone(880, 0.16, "triangle", 0.1);
      if (this.world.levelIndex + 1 < this.world.totalLevels) {
        this.world.loadLevel(this.world.levelIndex + 1);
        this.resize();
      } else {
        this.state = "VICTORY";
        this.#showOverlay(
          "Observatory Calibrated",
          "go652 survived all wind-swept terraces and restored the ceramic anemometer array.",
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

    this.ui.level.textContent = `${this.world.levelIndex + 1} / ${this.world.totalLevels}`;
    this.ui.thermalBar.style.width = `${thermal}%`;
    this.ui.thermalText.textContent = `${thermal}%`;
    this.ui.shards.textContent = `${collected} / ${total}`;
    this.ui.wind.textContent = this.world.gustActive
      ? `${this.world.windDir.label} GUST`
      : "CALM";
  }

  start() {
    this.lastTime = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      if (this.state === "PLAYING") {
        this.world.update(dt);
        if (this.world.player.thermal <= 0) {
          this.state = "GAMEOVER";
          this.assets.playTone(130, 0.25, "sawtooth", 0.08);
          this.#showOverlay(
            "Ceramic Fracture",
            "Your thermal core froze in the gale. Retry the sector and use shields to block the wind.",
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
