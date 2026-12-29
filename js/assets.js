/**
 * Procedural offscreen sprite generator and safe Web Audio SFX manager.
 * Guarantees zero missing-file network errors while providing crisp 2D assets.
 */
export class AssetManager {
  constructor() {
    this.sprites = {};
    this.audioCtx = null;
    this.muted = false;
    this.volume = 0.7;
    this.ambienceNode = null;
    this.ambienceGain = null;
  }

  async loadAll() {
    this.sprites.floor = this.#makeTile(48, (ctx, s) => {
      ctx.fillStyle = "#242933";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "rgba(233, 226, 208, 0.06)";
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, s - 1, s - 1);
      ctx.fillStyle = "rgba(233, 226, 208, 0.03)";
      ctx.fillRect(4, 4, s - 8, s - 8);
    });

    this.sprites.wall = this.#makeTile(48, (ctx, s) => {
      ctx.fillStyle = "#3b3532";
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "#4d433e";
      ctx.fillRect(3, 3, s - 6, s - 10);
      ctx.strokeStyle = "#221e1c";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s - 2, s - 2);
    });

    this.sprites.shield = this.#makeTile(48, (ctx, s) => {
      ctx.fillStyle = "#c86d51";
      ctx.fillRect(4, 4, s - 8, s - 8);
      ctx.fillStyle = "#df8568";
      ctx.fillRect(7, 7, s - 14, s - 18);
      ctx.strokeStyle = "#e9e2d0";
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, s - 8, s - 8);
    });

    this.sprites.brazier = this.#makeTile(48, (ctx, s) => {
      const c = s / 2;
      ctx.fillStyle = "#2d2a28";
      ctx.beginPath();
      ctx.arc(c, c, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e89b3c";
      ctx.beginPath();
      ctx.arc(c, c, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff0b3";
      ctx.beginPath();
      ctx.arc(c, c, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    this.sprites.shard = this.#makeTile(48, (ctx, s) => {
      const c = s / 2;
      ctx.fillStyle = "#57c4c9";
      ctx.beginPath();
      ctx.moveTo(c, 8);
      ctx.lineTo(s - 10, c);
      ctx.lineTo(c, s - 8);
      ctx.lineTo(10, c);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#e9e2d0";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    return this.sprites;
  }

  #makeTile(size, drawFn) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    drawFn(ctx, size);
    return canvas;
  }

  unlockAudio() {
    if (!this.audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    }
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    if (this.ambienceGain && this.audioCtx) {
      this.ambienceGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.025 * this.volume,
        this.audioCtx.currentTime,
        0.05
      );
    }
  }

  startKilnAmbience() {
    if (!this.audioCtx || this.ambienceNode || this.audioCtx.state !== "running") return;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(58, this.audioCtx.currentTime);
    gain.gain.setValueAtTime(this.muted ? 0 : 0.025 * this.volume, this.audioCtx.currentTime);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start();
    this.ambienceNode = osc;
    this.ambienceGain = gain;
  }

  playGaugeConfirm() {
    this.playTone(587.33, 0.09, "triangle", 0.08);
    setTimeout(() => this.playTone(880, 0.14, "triangle", 0.08), 70);
  }

  playTone(freq, duration = 0.08, type = "triangle", volume = 0.08) {
    if (this.muted || this.volume <= 0 || !this.audioCtx || this.audioCtx.state !== "running") return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }
}
