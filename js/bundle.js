/**
 * Procedural offscreen sprite generator and safe Web Audio SFX manager.
 * Guarantees zero missing-file network errors while providing crisp 2D assets.
 */
class AssetManager {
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


const TILE_SIZE = 48;

/**
 * Legend:
 * # = Wall (blocks movement & wind)
 * . = Floor
 * P = Player (go652)
 * S = Pushable Ceramic Shield (blocks wind)
 * G = Glaze Shard (collectible)
 * B = Thermal Brazier (restores thermal core)
 * V = Anemometer Vane (must be hit by wind to spin up & help unseal gate)
 * E = Exit Gate (opens when all shards collected & all vanes spun)
 */
const LEVELS = [
  {
    name: "Level 1: Pottery Kiln Workshop",
    windDir: { x: 1, y: 0, label: "EAST" },
    gustStrength: 12,
    grid: [
      "##############",
      "#P..S..#..G..#",
      "#..B...#.....#",
      "#..##.....V..#",
      "#......#.....#",
      "#..G...#..V.E#",
      "#..S...#.....#",
      "##############"
    ]
  },
  {
    name: "Level 2: Thermal Crack Kiln",
    windDir: { x: 0, y: 1, label: "SOUTH" },
    gustStrength: 16,
    grid: [
      "################",
      "#P..S..#...C..G#",
      "#..B...#..##...#",
      "#..##..C.....V.#",
      "#.........B....#",
      "#..S...#..##...#",
      "#..C...#...S..E#",
      "#..G...V.......#",
      "################"
    ]
  },
  {
    name: "Level 3: Glaze Cooling Gallery",
    windDir: { x: -1, y: 0, label: "WEST" },
    gustStrength: 20,
    grid: [
      "################",
      "#E..V..#..~..P.#",
      "#..##..#..~..S.#",
      "#.G....#..~....#",
      "#..##.....~..B.#",
      "#.S....#..~..S.#",
      "#..B..V#..~....#",
      "#..V...#..~..G.#",
      "################"
    ]
  },
  {
    name: "Level 4: Master Kiln Control Room",
    windDir: { x: 1, y: 0, label: "EAST" },
    gustStrength: 22,
    grid: [
      "################",
      "#P..S..#..V...E#",
      "#..V...#..##...#",
      "#..##.....B..S.#",
      "#..G...#.......#",
      "#..B...#..##...#",
      "#..S...#..G....#",
      "#..V...#..V..S.#",
      "#..............#",
      "################"
    ]
  }
];

class World {
  constructor(levelIndex = 0) {
    this.levelIndex = levelIndex;
    this.totalLevels = LEVELS.length;
    this.loadLevel(levelIndex);
  }

  loadLevel(index) {
    const def = LEVELS[index % LEVELS.length];
    this.levelIndex = index;
    this.name = def.name;
    this.windDir = { ...def.windDir };
    this.gustStrength = def.gustStrength;
    this.rows = def.grid.length;
    this.cols = def.grid[0].length;

    this.walls = new Set();
    this.cracks = new Set();
    this.glazeChannels = new Set();
    this.movingCracks = [];
    this.crackStepTimer = 0;
    this.shields = [];
    this.sockets = [];
    this.bridges = [];
    this.coolingVents = [];
    this.routeTimer = 60;
    this.selectedBlock = null;
    this.shards = [];
    this.braziers = [];
    this.vanes = [];
    this.exit = { x: 0, y: 0 };
    this.player = {
      x: 1,
      y: 1,
      visualX: 1,
      visualY: 1,
      thermal: 100,
      facing: { x: 1, y: 0 }
    };
    this.selectedVane = null;

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const ch = def.grid[y][x];
        const key = `${x},${y}`;
        if (ch === "#") this.walls.add(key);
        else if (ch === "C") this.cracks.add(key);
        else if (ch === "~") this.glazeChannels.add(key);
        else if (ch === "P") {
          this.player.x = x;
          this.player.y = y;
          this.player.visualX = x;
          this.player.visualY = y;
        } else if (ch === "S") {
          const polarity = this.shields.length % 2 === 0 ? "+" : "-";
          this.shields.push({ x, y, polarity });
        } else if (ch === "G") {
          this.shards.push({ x, y, collected: false });
        } else if (ch === "B") {
          this.braziers.push({ x, y });
        } else if (ch === "V") {
          this.vanes.push({ x, y, spin: 0, angleOffset: 0, active: false });
        } else if (ch === "E") {
          this.exit = { x, y };
        }
      }
    }

    this.windTimer = 0;
    this.gustActive = true;
    this.particles = this.#createParticles(42);

    if (index >= 1) {
      this.movingCracks.push({ x: 3, y: 4, dx: 1, minX: 2, maxX: 6 });
      this.movingCracks.push({ x: 12, y: 4, dx: -1, minX: 9, maxX: 13 });
      this.sockets.push({ x: 4, y: 5, polarity: "+", pairId: 1 });
      this.sockets.push({ x: 10, y: 5, polarity: "-", pairId: 1 });
      this.bridges.push({ x: 7, y: 4, pairId: 1 });
    }
    if (index >= 2) {
      this.coolingVents.push({ x: 5, y: 3 });
      this.coolingVents.push({ x: 12, y: 3 });
      this.routeTimer = 60;
    }
    if (index >= 3) {
      this.sockets.push({ x: 5, y: 7, polarity: "+", pairId: 2 });
      this.sockets.push({ x: 11, y: 7, polarity: "-", pairId: 2 });
      this.bridges.push({ x: 7, y: 8, pairId: 2 });
    }
  }

  isBridgeStable(pairId) {
    const pairSockets = this.sockets.filter((s) => s.pairId === pairId);
    if (pairSockets.length === 0) return true;
    return pairSockets.every((sock) => {
      const blk = this.getShieldAt(sock.x, sock.y);
      return blk && blk.polarity === sock.polarity;
    });
  }

  selectBlockAt(tx, ty, assets) {
    const blk = this.getShieldAt(tx, ty);
    if (!blk) return false;
    this.selectedBlock = blk;
    assets?.playTone(blk.polarity === "+" ? 520 : 400, 0.06, "triangle", 0.06);
    return true;
  }

  #createParticles(count) {
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        x: Math.random() * this.cols * TILE_SIZE,
        y: Math.random() * this.rows * TILE_SIZE,
        speed: 90 + Math.random() * 110,
        len: 8 + Math.random() * 14
      });
    }
    return list;
  }

  isWall(x, y) {
    return this.walls.has(`${x},${y}`);
  }

  getShieldAt(x, y) {
    return this.shields.find((s) => s.x === x && s.y === y);
  }

  isTileExposedToWind(tx, ty) {
    if (!this.gustActive) return false;
    let cx = tx - this.windDir.x;
    let cy = ty - this.windDir.y;
    while (cx >= 0 && cx < this.cols && cy >= 0 && cy < this.rows) {
      if (this.isWall(cx, cy) || this.getShieldAt(cx, cy)) {
        return false;
      }
      cx -= this.windDir.x;
      cy -= this.windDir.y;
    }
    return true;
  }

  tryMovePlayer(dx, dy, assets) {
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    this.player.facing = { x: dx, y: dy };

    if (nx < 0 || nx >= this.cols || ny < 0 || ny >= this.rows) return false;
    if (this.isWall(nx, ny)) return false;

    const unstableBridge = this.bridges.find(
      (br) => br.x === nx && br.y === ny && !this.isBridgeStable(br.pairId)
    );
    if (unstableBridge) {
      assets?.playTone(150, 0.08, "sawtooth", 0.06);
      return false;
    }

    const shield = this.getShieldAt(nx, ny);
    if (shield) {
      const sx = nx + dx;
      const sy = ny + dy;
      const blocked =
        sx < 0 ||
        sx >= this.cols ||
        sy < 0 ||
        sy >= this.rows ||
        this.isWall(sx, sy) ||
        Boolean(this.getShieldAt(sx, sy));
      if (blocked) return false;
      shield.x = sx;
      shield.y = sy;
      const sock = this.sockets.find((s) => s.x === sx && s.y === sy);
      if (sock) {
        if (shield.polarity === sock.polarity) {
          assets?.playTone(720, 0.1, "triangle", 0.09);
        } else {
          assets?.playTone(160, 0.12, "sawtooth", 0.07);
        }
      } else {
        assets?.playTone(180, 0.06, "sine", 0.07);
      }
    }

    this.player.x = nx;
    this.player.y = ny;

    const shard = this.shards.find((s) => !s.collected && s.x === nx && s.y === ny);
    if (shard) {
      shard.collected = true;
      assets?.playTone(660, 0.12, "triangle", 0.09);
    }

    return true;
  }

  getTowerWindSpeeds() {
    const base = this.gustActive ? this.gustStrength : Math.round(this.gustStrength * 0.4);
    const v0 = this.vanes[0];
    const v1 = this.vanes[1] || this.vanes[0];
    const v2 = this.vanes[2];
    const factor = (v) => (v ? 0.5 + 0.5 * Math.abs(Math.cos(v.angleOffset)) : 1);
    const west = Math.round(base * factor(v0));
    const east = Math.round(base * factor(v1));
    const hasThree = this.vanes.length === 3;
    const hasFour = this.vanes.length >= 4;
    const center = hasThree || hasFour ? Math.round(base * factor(v2)) : west;
    const v3 = this.vanes[3];
    const fourth = hasFour ? Math.round(base * factor(v3)) : east;
    const equal = hasFour
      ? west === center && center === east && east === fourth
      : hasThree
        ? west === center && center === east
        : west === east;
    return {
      west,
      center,
      east,
      fourth,
      hasThree,
      hasFour,
      equal,
      minTarget: Math.round(base * 0.5),
      maxTarget: base
    };
  }

  isGateOpen() {
    const allShards = this.shards.every((s) => s.collected);
    const allVanes = this.vanes.every((v) => v.active);
    const gauges = this.getTowerWindSpeeds();
    const allBridgesStable = this.bridges.every((br) => this.isBridgeStable(br.pairId));
    return allShards && allVanes && gauges.equal && allBridgesStable;
  }

  selectOrRotateVaneAt(tx, ty, assets, dir = 1) {
    const vane = this.vanes.find((v) => v.x === tx && v.y === ty);
    if (!vane) return false;
    this.selectedVane = vane;
    this.#stepVaneAngle(vane, dir, assets);
    return true;
  }

  rotateNearestVane(assets, dir = 1) {
    let target = this.selectedVane;
    if (!target) {
      target = this.vanes.find(
        (v) => Math.abs(v.x - this.player.x) + Math.abs(v.y - this.player.y) <= 2
      ) || this.vanes[0];
    }
    if (!target) return false;
    this.selectedVane = target;
    this.#stepVaneAngle(target, dir, assets);
    return true;
  }

  #stepVaneAngle(vane, dir, assets) {
    const step = Math.PI / 4; // 45-degree consistent increment
    const twoPi = Math.PI * 2;
    vane.angleOffset = (((vane.angleOffset + dir * step) % twoPi) + twoPi) % twoPi;
    assets?.playTone(dir > 0 ? 560 : 480, 0.06, "triangle", 0.07);
  }

  update(dt) {
    this.windTimer += dt;
    const cycle = this.windTimer % 7;
    this.gustActive = cycle < 5;
    if (this.levelIndex >= 2 && this.routeTimer > 0) {
      this.routeTimer = Math.max(0, this.routeTimer - dt);
    }

    // Smoothly interpolate player visual marker
    const lerp = Math.min(1, dt * 16);
    this.player.visualX += (this.player.x - this.player.visualX) * lerp;
    this.player.visualY += (this.player.y - this.player.visualY) * lerp;

    for (const vane of this.vanes) {
      const exposed = this.isTileExposedToWind(vane.x, vane.y);
      if (exposed) {
        vane.spin += dt * 7;
        vane.active = true;
      } else {
        vane.spin += dt * 1.2;
      }
    }

    this.crackStepTimer += dt;
    if (this.crackStepTimer >= 2.2) {
      this.crackStepTimer = 0;
      for (const mc of this.movingCracks) {
        let nx = mc.x + mc.dx;
        if (nx > mc.maxX || nx < mc.minX) {
          mc.dx *= -1;
          nx = mc.x + mc.dx;
        }
        mc.x = nx;
      }
    }

    const onCrack = this.cracks.has(`${this.player.x},${this.player.y}`);
    const onMovingCrack = this.movingCracks.some(
      (mc) => mc.x === this.player.x && mc.y === this.player.y
    );
    const onVent =
      this.coolingVents.some((v) => v.x === this.player.x && v.y === this.player.y) &&
      this.windTimer % 8 >= 5;
    if (onBrazier) {
      this.player.thermal = Math.min(100, this.player.thermal + 28 * dt);
    } else if (onMovingCrack || onVent) {
      this.player.thermal = Math.max(0, this.player.thermal - 26 * dt);
    } else if (onCrack && this.gustActive) {
      this.player.thermal = Math.max(0, this.player.thermal - (this.gustStrength + 12) * dt);
    } else if (this.isTileExposedToWind(this.player.x, this.player.y)) {
      this.player.thermal = Math.max(0, this.player.thermal - this.gustStrength * dt);
    } else {
      this.player.thermal = Math.min(100, this.player.thermal + 4 * dt);
    }

    const w = this.cols * TILE_SIZE;
    const h = this.rows * TILE_SIZE;
    const mult = this.gustActive ? 1 : 0.25;
    for (const p of this.particles) {
      p.x += this.windDir.x * p.speed * mult * dt;
      p.y += this.windDir.y * p.speed * mult * dt;
      if (p.x < 0) p.x += w;
      if (p.x >= w) p.x -= w;
      if (p.y < 0) p.y += h;
      if (p.y >= h) p.y -= h;
    }
  }

  render(ctx, sprites) {
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        ctx.drawImage(sprites.floor, px, py);

        if (this.isTileExposedToWind(x, y)) {
          ctx.fillStyle = "rgba(122, 184, 217, 0.11)";
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        }

        if (this.isWall(x, y)) {
          ctx.drawImage(sprites.wall, px, py);
        } else if (this.glazeChannels.has(`${x},${y}`)) {
          ctx.fillStyle = "rgba(87, 196, 201, 0.18)";
          ctx.fillRect(px + 6, py, TILE_SIZE - 12, TILE_SIZE);
          ctx.strokeStyle = "rgba(87, 196, 201, 0.45)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px + 12, py + 4);
          ctx.lineTo(px + 12, py + TILE_SIZE - 4);
          ctx.moveTo(px + TILE_SIZE - 12, py + 4);
          ctx.lineTo(px + TILE_SIZE - 12, py + TILE_SIZE - 4);
          ctx.stroke();
        } else if (this.cracks.has(`${x},${y}`)) {
          ctx.save();
          ctx.strokeStyle = this.gustActive ? "#e89b3c" : "#c86d51";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + 8, py + 10);
          ctx.lineTo(px + 22, py + 24);
          ctx.lineTo(px + 16, py + 36);
          ctx.lineTo(px + 38, py + 40);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    for (const mc of this.movingCracks) {
      // Next-tile warning indicator
      let nextX = mc.x + mc.dx;
      if (nextX > mc.maxX || nextX < mc.minX) nextX = mc.x - mc.dx;
      const wx = nextX * TILE_SIZE;
      const wy = mc.y * TILE_SIZE;
      ctx.save();
      ctx.strokeStyle = "rgba(232, 155, 60, 0.75)";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(wx + 4, wy + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.restore();

      // Active moving crack
      const mx = mc.x * TILE_SIZE;
      const my = mc.y * TILE_SIZE;
      ctx.save();
      ctx.fillStyle = "rgba(200, 109, 81, 0.22)";
      ctx.fillRect(mx + 2, my + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.strokeStyle = "#ffb49e";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(mx + 6, my + 12);
      ctx.lineTo(mx + 20, my + 26);
      ctx.lineTo(mx + 30, my + 18);
      ctx.lineTo(mx + 42, my + 36);
      ctx.stroke();
      ctx.restore();
    }

    for (const v of this.coolingVents) {
      const vx = v.x * TILE_SIZE + TILE_SIZE / 2;
      const vy = v.y * TILE_SIZE + TILE_SIZE / 2;
      const venting = this.windTimer % 8 >= 5;
      ctx.save();
      ctx.strokeStyle = venting ? "#7ab8d9" : "rgba(122, 184, 217, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(vx, vy, 12, 0, Math.PI * 2);
      ctx.stroke();
      if (venting) {
        ctx.fillStyle = "rgba(122, 184, 217, 0.28)";
        ctx.fill();
      }
      ctx.restore();
    }

    for (const b of this.braziers) {
      const bx = b.x * TILE_SIZE;
      const by = b.y * TILE_SIZE;
      const pulse = 0.14 + 0.08 * Math.sin(this.windTimer * 4);
      ctx.save();
      ctx.fillStyle = `rgba(232, 155, 60, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(bx + TILE_SIZE / 2, by + TILE_SIZE / 2, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.drawImage(sprites.brazier, bx, by);
    }

    for (const s of this.shards) {
      if (!s.collected) {
        ctx.drawImage(sprites.shard, s.x * TILE_SIZE, s.y * TILE_SIZE);
      }
    }

    for (const sock of this.sockets) {
      const sx = sock.x * TILE_SIZE;
      const sy = sock.y * TILE_SIZE;
      const occupant = this.getShieldAt(sock.x, sock.y);
      const isValid = occupant && occupant.polarity === sock.polarity;
      const isInvalid = occupant && occupant.polarity !== sock.polarity;

      ctx.save();
      if (isValid) {
        ctx.strokeStyle = "#57c4c9";
        ctx.setLineDash([]);
      } else if (isInvalid) {
        ctx.strokeStyle = "#ff6b6b";
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = sock.polarity === "+" ? "#e89b3c" : "#57c4c9";
        ctx.setLineDash([4, 3]);
      }
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sx + 6, sy + 6, TILE_SIZE - 12, TILE_SIZE - 12);
      ctx.fillStyle = sock.polarity === "+" ? "#e89b3c" : "#57c4c9";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(sock.polarity, sx + TILE_SIZE / 2, sy + TILE_SIZE / 2 + 5);
      ctx.restore();
    }

    for (const br of this.bridges) {
      const stable = this.isBridgeStable(br.pairId);
      const bx = br.x * TILE_SIZE;
      const by = br.y * TILE_SIZE;
      ctx.save();
      ctx.fillStyle = stable ? "rgba(87, 196, 201, 0.35)" : "rgba(200, 109, 81, 0.18)";
      ctx.fillRect(bx + 2, by + 6, TILE_SIZE - 4, TILE_SIZE - 12);
      ctx.strokeStyle = stable ? "#57c4c9" : "#c86d51";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 2, by + 6, TILE_SIZE - 4, TILE_SIZE - 12);
      ctx.fillStyle = stable ? "#57c4c9" : "#ffb49e";
      ctx.font = "bold 8px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(stable ? "LOCKED" : "GAP", bx + TILE_SIZE / 2, by + TILE_SIZE / 2 + 3);
      ctx.restore();
    }

    for (const sh of this.shields) {
      const sx = sh.x * TILE_SIZE;
      const sy = sh.y * TILE_SIZE;
      ctx.drawImage(sprites.shield, sx, sy);
      ctx.save();
      ctx.fillStyle = sh.polarity === "+" ? "#e89b3c" : "#57c4c9";
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(sh.polarity, sx + TILE_SIZE / 2, sy + TILE_SIZE / 2 + 6);
      if (this.selectedBlock === sh) {
        ctx.strokeStyle = "#e9e2d0";
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 2, sy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      }
      ctx.restore();
    }

    for (const v of this.vanes) {
      const cx = v.x * TILE_SIZE + TILE_SIZE / 2;
      const cy = v.y * TILE_SIZE + TILE_SIZE / 2;
      const isSelected = this.selectedVane === v;

      // Visual angle guide ring & pointer
      ctx.strokeStyle = isSelected ? "#e89b3c" : "rgba(233, 226, 208, 0.25)";
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.stroke();

      const ax = cx + Math.cos(v.angleOffset) * 20;
      const ay = cy + Math.sin(v.angleOffset) * 20;
      ctx.fillStyle = isSelected ? "#e89b3c" : "#57c4c9";
      ctx.beginPath();
      ctx.arc(ax, ay, 3, 0, Math.PI * 2);
      ctx.fill();

      if (isSelected) {
        const deg = Math.round(((v.angleOffset * 180) / Math.PI) % 360);
        ctx.fillStyle = "#e89b3c";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${deg}°`, cx, cy - 23);
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(v.spin + v.angleOffset);
      ctx.strokeStyle = v.active ? "#57c4c9" : "#9aa4b2";
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(14, 0, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = v.active ? "#57c4c9" : "#e9e2d0";
        ctx.fill();
      }
      ctx.restore();
    }

    const gateOpen = this.isGateOpen();
    const ex = this.exit.x * TILE_SIZE;
    const ey = this.exit.y * TILE_SIZE;
    ctx.fillStyle = gateOpen ? "rgba(87, 196, 201, 0.28)" : "rgba(200, 109, 81, 0.25)";
    ctx.fillRect(ex + 4, ey + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    ctx.strokeStyle = gateOpen ? "#57c4c9" : "#c86d51";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(ex + 4, ey + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    ctx.fillStyle = gateOpen ? "#57c4c9" : "#ffb49e";
    ctx.font = "bold 8px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(gateOpen ? "EXIT" : "LOCK", ex + TILE_SIZE / 2, ey + TILE_SIZE / 2 + 3);

    // Player: go652 ceramic automaton with clear directional marker
    const pcx = this.player.visualX * TILE_SIZE + TILE_SIZE / 2;
    const pcy = this.player.visualY * TILE_SIZE + TILE_SIZE / 2;

    // Outer thermal ring
    ctx.strokeStyle = this.player.thermal > 30 ? "rgba(232, 155, 60, 0.7)" : "rgba(122, 184, 217, 0.85)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pcx, pcy, 19, 0, Math.PI * 2);
    ctx.stroke();

    // Ceramic body
    ctx.fillStyle = "#e9e2d0";
    ctx.beginPath();
    ctx.arc(pcx, pcy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#14171c";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Facing visor / cup-rotor indicator
    ctx.fillStyle = this.player.thermal > 30 ? "#e89b3c" : "#57c4c9";
    ctx.beginPath();
    ctx.arc(pcx + this.player.facing.x * 6, pcy + this.player.facing.y * 6, 5, 0, Math.PI * 2);
    ctx.fill();

    // Wind streaks
    ctx.strokeStyle = this.gustActive ? "rgba(122, 184, 217, 0.45)" : "rgba(122, 184, 217, 0.16)";
    ctx.lineWidth = 1.5;
    for (const p of this.particles) {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + this.windDir.x * p.len, p.y + this.windDir.y * p.len);
      ctx.stroke();
    }

    // Multi-tower wind-speed gauges
    const gauges = this.getTowerWindSpeeds();
    this.#renderTowerGauge(ctx, 14, 10, "W-TOWER", gauges.west, gauges.equal);
    if (gauges.hasThree) {
      this.#renderTowerGauge(ctx, (this.cols * TILE_SIZE) / 2 - 52, 10, "C-TOWER", gauges.center, gauges.equal);
    }
    this.#renderTowerGauge(ctx, this.cols * TILE_SIZE - 118, 10, "E-TOWER", gauges.east, gauges.equal);

    if (gauges.equal) {
      ctx.save();
      ctx.fillStyle = "rgba(87, 196, 201, 0.9)";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("GAUGES EQUALIZED", (this.cols * TILE_SIZE) / 2, gauges.hasThree ? 50 : 24);
      ctx.restore();
    }
    if (this.levelIndex >= 2) {
      ctx.save();
      ctx.fillStyle = this.routeTimer > 10 ? "#57c4c9" : "#ffb49e";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`COOLING ROUTE: ${Math.ceil(this.routeTimer)}s`, (this.cols * TILE_SIZE) / 2, 66);
      ctx.restore();
    }
  }

  #renderTowerGauge(ctx, x, y, label, speed, equal) {
    ctx.save();
    ctx.fillStyle = "rgba(20, 23, 28, 0.85)";
    ctx.strokeStyle = equal ? "#57c4c9" : "rgba(233, 226, 208, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, 104, 26);
    ctx.strokeRect(x, y, 104, 26);

    ctx.fillStyle = equal ? "#57c4c9" : "#e9e2d0";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`${label}: ${speed} m/s`, x + 7, y + 16);
    ctx.restore();
  }
}




class Game {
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





async function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("Missing #game-canvas element");
  }

  const assets = new AssetManager();
  await assets.loadAll();

  const game = new Game(canvas, assets);
  game.start();
}

bootstrap().catch((err) => {
  console.error("Failed to launch go652: Ceramic Anemometer:", err);
});
