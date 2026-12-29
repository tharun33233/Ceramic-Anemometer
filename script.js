const TILE_SIZE = 48;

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
    this.sprites.floor = this.#makeTile(TILE_SIZE, (ctx, s) => {
      ctx.fillStyle = "#242933";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "rgba(233, 226, 208, 0.06)";
      ctx.strokeRect(0.5, 0.5, s - 1, s - 1);
    });
    this.sprites.wall = this.#makeTile(TILE_SIZE, (ctx, s) => {
      ctx.fillStyle = "#3b3532";
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "#4d433e";
      ctx.fillRect(3, 3, s - 6, s - 10);
      ctx.strokeStyle = "#221e1c";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s - 2, s - 2);
    });
    this.sprites.shield = this.#makeTile(TILE_SIZE, (ctx, s) => {
      ctx.fillStyle = "#c86d51";
      ctx.fillRect(4, 4, s - 8, s - 8);
      ctx.fillStyle = "#df8568";
      ctx.fillRect(7, 7, s - 14, s - 18);
      ctx.strokeStyle = "#e9e2d0";
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, s - 8, s - 8);
    });
    this.sprites.brazier = this.#makeTile(TILE_SIZE, (ctx, s) => {
      const c = s / 2;
      ctx.fillStyle = "#2d2a28";
      ctx.beginPath();
      ctx.arc(c, c, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e89b3c";
      ctx.beginPath();
      ctx.arc(c, c, 9, 0, Math.PI * 2);
      ctx.fill();
    });
    this.sprites.shard = this.#makeTile(TILE_SIZE, (ctx, s) => {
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
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    drawFn(c.getContext("2d"), size);
    return c;
  }

  unlockAudio() {
    if (!this.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.audioCtx = new AC();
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

const LEVELS = [
  {
    name: "Level 1: Ceramic Training Chamber",
    windDir: { x: 1, y: 0, label: "EAST" },
    gustStrength: 12,
    crackInterval: 0,
    grid: [
      "##############",
      "#P..S..#..G..#",
      "#..B...#.....#",
      "#....V....V..#",
      "#......#.....#",
      "#..G...#....E#",
      "#..S...#.....#",
      "##############"
    ]
  },
  {
    name: "Level 2: Kiln Bridge Workshop",
    windDir: { x: 0, y: 1, label: "SOUTH" },
    gustStrength: 16,
    crackInterval: 2.4,
    grid: [
      "################",
      "#P..S..#...C..G#",
      "#..B...#..##...#",
      "#..##..C.....V.#",
      "#.........B....#",
      "#..S...#..##...#",
      "#..C...#...S..E#",
      "#..G....V......#",
      "################"
    ]
  },
  {
    name: "Level 3: Thermal Crack Corridor",
    windDir: { x: -1, y: 0, label: "WEST" },
    gustStrength: 20,
    crackInterval: 2.0,
    grid: [
      "################",
      "#E.....#.V~..P.#",
      "#..##..#..~..S.#",
      "#.G....#..~....#",
      "#..##.....~..B.#",
      "#.S....#..~..S.#",
      "#..B...#.V~....#",
      "#......#.V~..G.#",
      "################"
    ]
  },
  {
    name: "Level 4: Grand Kiln Challenge",
    windDir: { x: 1, y: 0, label: "EAST" },
    gustStrength: 22,
    crackInterval: 1.5,
    grid: [
      "################",
      "#P..S..#......E#",
      "#..V.V.#..##...#",
      "#..##.....B..S.#",
      "#..G...#.......#",
      "#..B...#..##...#",
      "#..S...#..G....#",
      "#..V.V.#.....S.#",
      "#..............#",
      "################"
    ]
  }
];

class World {
  constructor(levelIndex = 0) {
    this.totalLevels = LEVELS.length;
    this.loadLevel(levelIndex);
  }

  loadLevel(index) {
    const def = LEVELS[index % LEVELS.length];
    this.levelIndex = index;
    this.name = def.name;
    this.windDir = { ...def.windDir };
    this.gustStrength = def.gustStrength;
    this.crackInterval = def.crackInterval;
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
    this.shards = [];
    this.braziers = [];
    this.vanes = [];
    this.exit = { x: 0, y: 0 };
    this.spawn = { x: 1, y: 1 };
    this.player = { x: 1, y: 1, visualX: 1, visualY: 1, thermal: 100, facing: { x: 1, y: 0 } };
    this.respawnProtection = 0;
    this.routeTimer = index >= 2 ? 60 : 0;
    this.selectedVane = null;
    this.selectedBlock = null;

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const ch = def.grid[y][x];
        const key = `${x},${y}`;
        if (ch === "#") this.walls.add(key);
        else if (ch === "C") this.cracks.add(key);
        else if (ch === "~") this.glazeChannels.add(key);
        else if (ch === "P") {
          this.spawn = { x, y };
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
    this.particles = Array.from({ length: 36 }, () => ({
      x: Math.random() * this.cols * TILE_SIZE,
      y: Math.random() * this.rows * TILE_SIZE,
      speed: 90 + Math.random() * 110,
      len: 8 + Math.random() * 14
    }));

    if (index >= 1) {
      this.movingCracks.push({ x: 3, y: 4, dx: 1, minX: 2, maxX: 6 });
      this.movingCracks.push({ x: 12, y: 4, dx: -1, minX: 9, maxX: 13 });
      this.sockets.push({ x: 4, y: 5, polarity: "+", pairId: 1 });
      this.sockets.push({ x: index === 1 || index >= 3 ? 12 : 10, y: 5, polarity: "-", pairId: 1 });
      this.bridges.push({ x: 7, y: index >= 3 ? 3 : 4, pairId: 1 });
    }
    if (index >= 2) {
      this.coolingVents.push({ x: 5, y: 3 });
      this.coolingVents.push({ x: 12, y: 3 });
    }
    if (index >= 3) {
      this.sockets.push({ x: 5, y: 7, polarity: "+", pairId: 2 });
      this.sockets.push({ x: 11, y: 7, polarity: "-", pairId: 2 });
      this.bridges.push({ x: 7, y: 8, pairId: 2 });
    }
  }

  isWall(x, y) { return this.walls.has(`${x},${y}`); }
  getShieldAt(x, y) { return this.shields.find((s) => s.x === x && s.y === y); }

  isBridgeStable(pairId) {
    const pairSockets = this.sockets.filter((s) => s.pairId === pairId);
    if (pairSockets.length === 0) return true;
    return pairSockets.every((sock) => {
      const blk = this.getShieldAt(sock.x, sock.y);
      return blk && blk.polarity === sock.polarity;
    });
  }

  isTileExposedToWind(tx, ty) {
    if (!this.gustActive) return false;
    let cx = tx - this.windDir.x;
    let cy = ty - this.windDir.y;
    while (cx >= 0 && cx < this.cols && cy >= 0 && cy < this.rows) {
      const perimeter = cx === 0 || cx === this.cols - 1 || cy === 0 || cy === this.rows - 1;
      if ((this.isWall(cx, cy) && !perimeter) || this.getShieldAt(cx, cy)) return false;
      cx -= this.windDir.x;
      cy -= this.windDir.y;
    }
    return true;
  }

  selectOrRotateVaneAt(tx, ty, assets, dir = 1) {
    const vane = this.vanes.find((v) => v.x === tx && v.y === ty);
    if (!vane) return false;
    this.selectedVane = vane;
    this.#stepVaneAngle(vane, dir, assets);
    return true;
  }

  rotateNearestVane(assets, dir = 1) {
    const target = this.selectedVane ||
      this.vanes.find((v) => Math.abs(v.x - this.player.x) + Math.abs(v.y - this.player.y) <= 2) ||
      this.vanes[0];
    if (!target) return false;
    this.selectedVane = target;
    this.#stepVaneAngle(target, dir, assets);
    return true;
  }

  #stepVaneAngle(vane, dir, assets) {
    const step = Math.PI / 4;
    const twoPi = Math.PI * 2;
    vane.angleOffset = (((vane.angleOffset + dir * step) % twoPi) + twoPi) % twoPi;
    assets?.playTone(dir > 0 ? 560 : 480, 0.06, "triangle", 0.07);
  }

  selectBlockAt(tx, ty, assets) {
    const blk = this.getShieldAt(tx, ty);
    if (!blk) return false;
    this.selectedBlock = blk;
    assets?.playTone(blk.polarity === "+" ? 520 : 400, 0.06, "triangle", 0.06);
    return true;
  }

  tryMovePlayer(dx, dy, assets) {
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    this.player.facing = { x: dx, y: dy };
    if (nx < 0 || nx >= this.cols || ny < 0 || ny >= this.rows) return false;
    if (this.isWall(nx, ny)) return false;

    const unstable = this.bridges.find((br) => br.x === nx && br.y === ny && !this.isBridgeStable(br.pairId));
    if (unstable) {
      assets?.playTone(150, 0.08, "sawtooth", 0.06);
      return false;
    }

    const shield = this.getShieldAt(nx, ny);
    if (shield) {
      const sx = nx + dx;
      const sy = ny + dy;
      const blocked = sx < 0 || sx >= this.cols || sy < 0 || sy >= this.rows ||
        this.isWall(sx, sy) || Boolean(this.getShieldAt(sx, sy));
      if (blocked) return false;
      shield.x = sx;
      shield.y = sy;
      const sock = this.sockets.find((s) => s.x === sx && s.y === sy);
      if (sock) {
        assets?.playTone(shield.polarity === sock.polarity ? 720 : 160, 0.1, "triangle", 0.08);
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
    const factor = (v) => (v ? 0.5 + 0.5 * Math.abs(Math.cos(v.angleOffset)) : 1);
    const west = Math.round(base * factor(this.vanes[0]));
    const east = Math.round(base * factor(this.vanes[1] || this.vanes[0]));
    const hasThree = this.vanes.length === 3;
    const hasFour = this.vanes.length >= 4;
    const center = hasThree || hasFour ? Math.round(base * factor(this.vanes[2])) : west;
    const fourth = hasFour ? Math.round(base * factor(this.vanes[3])) : east;
    const equal = hasFour
      ? west === center && center === east && east === fourth
      : hasThree ? west === center && center === east : west === east;
    return { west, center, east, fourth, hasThree, hasFour, equal };
  }

  isGateOpen() {
    const allShards = this.shards.every((s) => s.collected);
    const allVanes = this.vanes.every((v) => v.active);
    const gauges = this.getTowerWindSpeeds();
    const allBridgesStable = this.bridges.every((br) => this.isBridgeStable(br.pairId));
    return allShards && allVanes && gauges.equal && allBridgesStable;
  }

  update(dt) {
    this.windTimer += dt;
    this.gustActive = (this.windTimer % 7) < 5;
    this.respawnProtection = Math.max(0, this.respawnProtection - dt);
    if (this.levelIndex >= 2 && !this.isGateOpen()) {
      this.routeTimer = Math.max(0, this.routeTimer - dt);
    }

    const lerp = Math.min(1, dt * 16);
    this.player.visualX += (this.player.x - this.player.visualX) * lerp;
    this.player.visualY += (this.player.y - this.player.visualY) * lerp;

    if (this.crackInterval > 0) {
      this.crackStepTimer += dt;
      if (this.crackStepTimer >= this.crackInterval) {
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
    }

    for (const vane of this.vanes) {
      if (this.isTileExposedToWind(vane.x, vane.y)) {
        vane.spin += dt * 7;
        vane.active = true;
      } else {
        vane.spin += dt * 1.2;
      }
    }

    const onBrazier = this.braziers.some((b) => b.x === this.player.x && b.y === this.player.y);
    const onMovingCrack = this.movingCracks.some((mc) => mc.x === this.player.x && mc.y === this.player.y);
    const onCrack = this.cracks.has(`${this.player.x},${this.player.y}`);
    const onVent = this.coolingVents.some((v) => v.x === this.player.x && v.y === this.player.y) && (this.windTimer % 8 >= 5);

    if (this.respawnProtection > 0) {
      this.player.thermal = Math.min(100, this.player.thermal + 20 * dt);
    } else if (onBrazier) {
      this.player.thermal = Math.min(100, this.player.thermal + 30 * dt);
    } else if (onMovingCrack || onVent) {
      this.player.thermal = Math.max(0, this.player.thermal - 26 * dt);
    } else if (onCrack && this.gustActive) {
      this.player.thermal = Math.max(0, this.player.thermal - (this.gustStrength + 10) * dt);
    } else if (this.isTileExposedToWind(this.player.x, this.player.y)) {
      this.player.thermal = Math.max(0, this.player.thermal - this.gustStrength * dt);
    } else {
      this.player.thermal = Math.min(100, this.player.thermal + 5 * dt);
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

  render(ctx, sprites, charAppearance) {
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        ctx.drawImage(sprites.floor, px, py);
        if (this.isTileExposedToWind(x, y)) {
          ctx.fillStyle = "rgba(122, 184, 217, 0.1)";
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        }
        if (this.isWall(x, y)) ctx.drawImage(sprites.wall, px, py);
        else if (this.glazeChannels.has(`${x},${y}`)) {
          ctx.fillStyle = "rgba(87, 196, 201, 0.18)";
          ctx.fillRect(px + 6, py, TILE_SIZE - 12, TILE_SIZE);
        } else if (this.cracks.has(`${x},${y}`)) {
          ctx.strokeStyle = this.gustActive ? "#e89b3c" : "#c86d51";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + 8, py + 10);
          ctx.lineTo(px + 22, py + 24);
          ctx.lineTo(px + 38, py + 40);
          ctx.stroke();
        }
      }
    }

    for (const mc of this.movingCracks) {
      let nextX = mc.x + mc.dx;
      if (nextX > mc.maxX || nextX < mc.minX) nextX = mc.x - mc.dx;
      ctx.save();
      ctx.strokeStyle = "rgba(232, 155, 60, 0.75)";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(nextX * TILE_SIZE + 4, mc.y * TILE_SIZE + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.restore();

      ctx.fillStyle = "rgba(200, 109, 81, 0.25)";
      ctx.fillRect(mc.x * TILE_SIZE + 2, mc.y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.strokeStyle = "#ffb49e";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(mc.x * TILE_SIZE + 6, mc.y * TILE_SIZE + 12);
      ctx.lineTo(mc.x * TILE_SIZE + 42, mc.y * TILE_SIZE + 36);
      ctx.stroke();
    }

    for (const b of this.braziers) {
      const bx = b.x * TILE_SIZE;
      const by = b.y * TILE_SIZE;
      const pulse = 0.14 + 0.08 * Math.sin(this.windTimer * 4);
      ctx.fillStyle = `rgba(232, 155, 60, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(bx + TILE_SIZE / 2, by + TILE_SIZE / 2, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(sprites.brazier, bx, by);
    }

    for (const s of this.shards) {
      if (!s.collected) ctx.drawImage(sprites.shard, s.x * TILE_SIZE, s.y * TILE_SIZE);
    }

    for (const sock of this.sockets) {
      const sx = sock.x * TILE_SIZE;
      const sy = sock.y * TILE_SIZE;
      const occ = this.getShieldAt(sock.x, sock.y);
      ctx.save();
      ctx.strokeStyle = occ ? (occ.polarity === sock.polarity ? "#57c4c9" : "#ff6b6b") : (sock.polarity === "+" ? "#e89b3c" : "#57c4c9");
      ctx.lineWidth = 2.5;
      if (!occ) ctx.setLineDash([4, 3]);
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
      ctx.fillStyle = stable ? "rgba(87, 196, 201, 0.35)" : "rgba(200, 109, 81, 0.18)";
      ctx.fillRect(bx + 2, by + 6, TILE_SIZE - 4, TILE_SIZE - 12);
      ctx.strokeStyle = stable ? "#57c4c9" : "#c86d51";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 2, by + 6, TILE_SIZE - 4, TILE_SIZE - 12);
    }

    for (const sh of this.shields) {
      const sx = sh.x * TILE_SIZE;
      const sy = sh.y * TILE_SIZE;
      ctx.drawImage(sprites.shield, sx, sy);
      ctx.fillStyle = sh.polarity === "+" ? "#e89b3c" : "#57c4c9";
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(sh.polarity, sx + TILE_SIZE / 2, sy + TILE_SIZE / 2 + 6);
    }

    for (const v of this.vanes) {
      const cx = v.x * TILE_SIZE + TILE_SIZE / 2;
      const cy = v.y * TILE_SIZE + TILE_SIZE / 2;
      const isSel = this.selectedVane === v;
      ctx.strokeStyle = isSel ? "#e89b3c" : "rgba(233, 226, 208, 0.25)";
      ctx.lineWidth = isSel ? 2 : 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.stroke();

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

    const pcx = this.player.visualX * TILE_SIZE + TILE_SIZE / 2;
    const pcy = this.player.visualY * TILE_SIZE + TILE_SIZE / 2;
    this.drawCharacter(ctx, pcx, pcy, charAppearance, this.player.facing, this.player.thermal);

    ctx.strokeStyle = this.gustActive ? "rgba(122, 184, 217, 0.45)" : "rgba(122, 184, 217, 0.16)";
    ctx.lineWidth = 1.5;
    for (const p of this.particles) {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + this.windDir.x * p.len, p.y + this.windDir.y * p.len);
      ctx.stroke();
    }
  }

  drawCharacter(ctx, cx, cy, appearance, facing = { x: 1, y: 0 }, thermal = 100) {
    ctx.save();
    ctx.strokeStyle = thermal > 30 ? "rgba(232, 155, 60, 0.75)" : "rgba(122, 184, 217, 0.85)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 19, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = appearance.color || "#e9e2d0";
    if (appearance.design === "sentinel") {
      ctx.fillRect(cx - 14, cy - 14, 28, 28);
      ctx.strokeStyle = "#14171c";
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 14, cy - 14, 28, 28);
    } else if (appearance.design === "scout") {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 16);
      ctx.lineTo(cx + 15, cy);
      ctx.lineTo(cx, cy + 16);
      ctx.lineTo(cx - 15, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#14171c";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#14171c";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.fillStyle = thermal > 30 ? "#e89b3c" : "#57c4c9";
    ctx.beginPath();
    ctx.arc(cx + facing.x * 6, cy + facing.y * 6, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class Game {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.assets = assets;
    this.world = new World(0);

    const save = this.#loadSave();
    this.unlockedLevel = save.unlockedLevel;
    this.completedLevels = new Set(save.completedLevels);
    this.bestScore = save.bestScore;
    this.character = save.character;
    this.assets.muted = save.muted;
    this.assets.setVolume(save.volume);

    this.state = "MENU";
    this.lives = 3;
    this.score = 0;
    this.equalizedAwarded = false;
    this.lastTime = 0;
    this.lastMoveAt = 0;

    this.ui = {
      level: document.getElementById("hud-level"),
      lives: document.getElementById("hud-lives"),
      score: document.getElementById("hud-score"),
      thermalBar: document.getElementById("hud-thermal-bar"),
      thermalText: document.getElementById("hud-thermal-text"),
      wind: document.getElementById("hud-wind"),
      rotor: document.getElementById("hud-rotor"),
      bridge: document.getElementById("hud-bridge"),
      objective: document.getElementById("hud-objective"),
      btnGuide: document.getElementById("btn-guide"),
      assistant: document.getElementById("playing-assistant"),
      assistantAdvice: document.getElementById("assistant-advice"),
      assistantPlan: document.getElementById("assistant-plan"),
      btnPause: document.getElementById("btn-pause"),
      btnRestart: document.getElementById("btn-restart"),
      mainMenu: document.getElementById("main-menu"),
      menuHome: document.getElementById("menu-home"),
      menuLevelsPanel: document.getElementById("menu-levels-panel"),
      menuCustomPanel: document.getElementById("menu-custom-panel"),
      menuSettingsPanel: document.getElementById("menu-settings-panel"),
      levelList: document.getElementById("level-list"),
      charPreview: document.getElementById("char-preview"),
      customDesign: document.getElementById("custom-design"),
      customColor: document.getElementById("custom-color"),
      settingAudio: document.getElementById("setting-audio"),
      settingVolume: document.getElementById("setting-volume"),
      settingGlow: document.getElementById("setting-glow"),
      overlay: document.getElementById("overlay"),
      overlayTitle: document.getElementById("overlay-title"),
      overlayDesc: document.getElementById("overlay-desc"),
      btnOverlayPrimary: document.getElementById("btn-overlay-primary"),
      btnOverlayReplay: document.getElementById("btn-overlay-replay"),
      btnOverlayMenu: document.getElementById("btn-overlay-menu")
    };

    this.ui.customDesign.value = this.character.design;
    this.ui.customColor.value = this.character.color;
    this.ui.settingAudio.checked = !save.muted;
    this.ui.settingVolume.value = String(Math.round(save.volume * 100));
    this.ui.settingGlow.checked = save.glow;
    this.ui.mainMenu.classList.toggle("no-glow", !save.glow);

    this.#bindEvents();
    this.resize();
    this.#renderCharPreview();
    this.#syncHud();

    if (new URLSearchParams(window.location.search).get("autostart") === "1") {
      this.startLevel(0);
    }
  }

  #bindEvents() {
    window.addEventListener("resize", () => this.resize());

    window.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
      if (key === "g" && !e.repeat) {
        this.#toggleAssistant();
        return;
      }
      if (key === "p" || key === "escape") return this.togglePause();
      if (key === "r" && (this.state === "PLAYING" || this.state === "GAMEOVER" || this.state === "PAUSED")) {
        return this.restartLevel();
      }
      if (this.state !== "PLAYING") return;
      if ((key === "e" || key === " ") && !e.repeat) return this.world.rotateNearestVane(this.assets, 1);
      if (key === "q" && !e.repeat) return this.world.rotateNearestVane(this.assets, -1);
      if (key === "w" || key === "arrowup") this.#move(0, -1);
      else if (key === "s" || key === "arrowdown") this.#move(0, 1);
      else if (key === "a" || key === "arrowleft") this.#move(-1, 0);
      else if (key === "d" || key === "arrowright") this.#move(1, 0);
    });

    this.canvas.addEventListener("click", (e) => {
      if (this.state !== "PLAYING") return;
      this.assets.unlockAudio();
      const rect = this.canvas.getBoundingClientRect();
      const tx = Math.floor((((e.clientX - rect.left) * (this.world.cols * TILE_SIZE)) / rect.width) / TILE_SIZE);
      const ty = Math.floor((((e.clientY - rect.top) * (this.world.rows * TILE_SIZE)) / rect.height) / TILE_SIZE);
      if (tx < 0 || tx >= this.world.cols || ty < 0 || ty >= this.world.rows) return;
      if (this.world.selectOrRotateVaneAt(tx, ty, this.assets, 1)) return;
      if (this.world.selectBlockAt(tx, ty, this.assets)) return;
      const dx = tx - this.world.player.x;
      const dy = ty - this.world.player.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) this.#move(dx, dy);
    });

    document.querySelectorAll(".dpad-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (this.state !== "PLAYING") return;
        const d = btn.dataset.dir;
        if (d === "up") this.#move(0, -1);
        else if (d === "down") this.#move(0, 1);
        else if (d === "left") this.#move(-1, 0);
        else if (d === "right") this.#move(1, 0);
      });
    });

    document.getElementById("menu-play").addEventListener("click", () => this.startLevel(0));
    document.getElementById("menu-tutorial").addEventListener("click", () => { window.location.href = "tutorial.html"; });
    document.getElementById("menu-levels").addEventListener("click", () => {
      this.#renderLevelList();
      this.#showMenuPanel(this.ui.menuLevelsPanel);
    });
    document.getElementById("menu-custom").addEventListener("click", () => {
      this.#renderCharPreview();
      this.#showMenuPanel(this.ui.menuCustomPanel);
    });
    document.getElementById("menu-settings").addEventListener("click", () => this.#showMenuPanel(this.ui.menuSettingsPanel));

    document.getElementById("levels-back").addEventListener("click", () => this.#showMenuPanel(this.ui.menuHome));
    document.getElementById("settings-back").addEventListener("click", () => this.#showMenuPanel(this.ui.menuHome));

    this.ui.customDesign.addEventListener("change", () => {
      this.character.design = this.ui.customDesign.value;
      this.#renderCharPreview();
    });
    this.ui.customColor.addEventListener("input", () => {
      this.character.color = this.ui.customColor.value;
      this.#renderCharPreview();
    });
    document.getElementById("custom-save").addEventListener("click", () => {
      this.#saveState();
      this.#showMenuPanel(this.ui.menuHome);
    });

    this.ui.settingAudio.addEventListener("change", (e) => {
      this.assets.muted = !e.target.checked;
      this.assets.setVolume(this.assets.volume);
      this.#saveState();
    });
    this.ui.settingVolume.addEventListener("input", (e) => {
      this.assets.setVolume(Number(e.target.value) / 100);
      this.#saveState();
    });
    this.ui.settingGlow.addEventListener("change", (e) => {
      this.ui.mainMenu.classList.toggle("no-glow", !e.target.checked);
      this.#saveState();
    });
    document.getElementById("setting-reset").addEventListener("click", () => {
      if (window.confirm("Reset all saved progress, unlocked levels, and best score?")) {
        this.unlockedLevel = 1;
        this.completedLevels.clear();
        this.bestScore = 0;
        this.score = 0;
        try { localStorage.removeItem("go652_save_v1"); } catch {}
        this.#renderLevelList();
      }
    });

    this.ui.btnPause.addEventListener("click", () => this.togglePause());
    this.ui.btnRestart.addEventListener("click", () => this.restartLevel());
    this.ui.btnGuide.addEventListener("click", () => this.#toggleAssistant());
    document.getElementById("btn-guide-close").addEventListener("click", () => this.#toggleAssistant(false));

    this.ui.btnOverlayPrimary.addEventListener("click", () => {
      if (this.state === "PAUSED") {
        this.state = "PLAYING";
        this.ui.overlay.classList.remove("visible");
      } else if (this.state === "LEVEL_COMPLETE") {
        this.startLevel(this.world.levelIndex + 1);
      } else if (this.state === "GAMEOVER") {
        this.restartLevel();
      } else if (this.state === "VICTORY") {
        this.score = 0;
        this.startLevel(0);
      }
    });

    this.ui.btnOverlayReplay.addEventListener("click", () => this.restartLevel());
    this.ui.btnOverlayMenu.addEventListener("click", () => this.returnToMainMenu());
  }

  startLevel(index) {
    this.assets.unlockAudio();
    this.assets.startKilnAmbience();
    if (!Number.isInteger(index) || index < 0 || index >= this.world.totalLevels) return;
    this.world.loadLevel(index);
    this.lives = 3;
    this.equalizedAwarded = false;
    this.resize();
    this.state = "PLAYING";
    this.ui.mainMenu.classList.remove("visible");
    this.ui.overlay.classList.remove("visible");
  }

  restartLevel() {
    this.startLevel(this.world.levelIndex);
  }

  togglePause() {
    if (this.state === "PLAYING") {
      this.state = "PAUSED";
      this.#showOverlay("Paused", "Thermal core stabilization on hold.", "RESUME", true);
    } else if (this.state === "PAUSED") {
      this.state = "PLAYING";
      this.ui.overlay.classList.remove("visible");
    }
  }

  returnToMainMenu() {
    this.state = "MENU";
    this.ui.overlay.classList.remove("visible");
    this.#showMenuPanel(this.ui.menuHome);
    this.ui.mainMenu.classList.add("visible");
  }

  #move(dx, dy) {
    if (this.state !== "PLAYING" || Math.abs(dx) + Math.abs(dy) !== 1) return;
    const now = performance.now();
    if (now - this.lastMoveAt < 95) return;
    this.lastMoveAt = now;

    if (!this.world.tryMovePlayer(dx, dy, this.assets)) return;

    if (this.world.player.x === this.world.exit.x && this.world.player.y === this.world.exit.y && this.world.isGateOpen()) {
      this.assets.playTone(880, 0.16, "triangle", 0.1);
      const bonus = Math.round(this.world.player.thermal) * 10 + this.world.shards.length * 150;
      this.score += bonus;
      this.completedLevels.add(this.world.levelIndex + 1);
      this.unlockedLevel = Math.max(this.unlockedLevel, Math.min(this.world.totalLevels, this.world.levelIndex + 2));
      this.bestScore = Math.max(this.bestScore, this.score);
      this.#saveState();

      if (this.world.levelIndex + 1 < this.world.totalLevels) {
        this.state = "LEVEL_COMPLETE";
        this.#showOverlay(
          `${this.world.name} Complete`,
          `Sector cleared! Bonus: +${bonus} · Total Score: ${this.score}`,
          "NEXT LEVEL",
          true
        );
      } else {
        this.state = "VICTORY";
        this.#showOverlay(
          "Grand Kiln Mastered",
          `All 4 levels completed! Final Score: ${this.score} · Best: ${this.bestScore}`,
          "PLAY AGAIN",
          false
        );
      }
    }
  }

  #renderLevelList() {
    this.ui.levelList.innerHTML = "";
    LEVELS.forEach((lvl, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kiln-btn";
      const unlocked = i + 1 <= this.unlockedLevel;
      const done = this.completedLevels.has(i + 1) ? " ✓" : "";
      btn.textContent = unlocked ? `${lvl.name}${done}` : `🔒 ${lvl.name}`;
      btn.disabled = !unlocked;
      btn.addEventListener("click", () => this.startLevel(i));
      this.ui.levelList.appendChild(btn);
    });
  }

  #renderCharPreview() {
    const ctx = this.ui.charPreview.getContext("2d");
    ctx.clearRect(0, 0, 120, 120);
    this.world.drawCharacter(ctx, 60, 60, this.character, { x: 1, y: 0 }, 100);
  }

  #showMenuPanel(target) {
    [this.ui.menuHome, this.ui.menuLevelsPanel, this.ui.menuCustomPanel, this.ui.menuSettingsPanel].forEach((p) => {
      p.classList.toggle("hidden", p !== target);
    });
  }

  #showOverlay(title, desc, primaryLabel, showReplay) {
    this.ui.overlayTitle.textContent = title;
    this.ui.overlayDesc.textContent = desc;
    this.ui.btnOverlayPrimary.textContent = primaryLabel;
    this.ui.btnOverlayReplay.classList.toggle("hidden", !showReplay);
    this.ui.overlay.classList.add("visible");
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
    const scale = Math.max(0.4, Math.min((wrap.clientWidth - 16) / worldW, (wrap.clientHeight - 16) / worldH, 1.6));
    this.canvas.style.width = `${Math.floor(worldW * scale)}px`;
    this.canvas.style.height = `${Math.floor(worldH * scale)}px`;
  }

  #syncHud() {
    const thermal = Math.round(this.world.player.thermal);
    const gauges = this.world.getTowerWindSpeeds();
    const activeRotor = this.world.selectedVane || this.world.vanes[0];
    const deg = activeRotor ? Math.round(((activeRotor.angleOffset * 180) / Math.PI) % 360) : 0;
    const collected = this.world.shards.filter((s) => s.collected).length;

    this.ui.level.textContent = `${this.world.levelIndex + 1} / ${this.world.totalLevels}`;
    this.ui.lives.textContent = `${this.lives}`;
    this.ui.score.textContent = `${this.score}`;
    this.ui.thermalBar.style.width = `${thermal}%`;
    this.ui.thermalText.textContent = `${thermal}%`;
    this.ui.wind.textContent = gauges.hasFour
      ? `T1:${gauges.west} T2:${gauges.center} T3:${gauges.east} T4:${gauges.fourth}`
      : gauges.hasThree
        ? `W:${gauges.west} C:${gauges.center} E:${gauges.east}`
        : `W:${gauges.west} E:${gauges.east}`;
    this.ui.rotor.textContent = `${deg}°`;
    this.ui.bridge.textContent = this.world.bridges.length === 0
      ? "N/A"
      : this.world.bridges.every((b) => this.world.isBridgeStable(b.pairId)) ? "LOCKED" : "GAP";
    const routeText = this.world.levelIndex >= 2
      ? ` · ROUTE ${Math.ceil(this.world.routeTimer)}s`
      : "";
    this.ui.objective.textContent = `${collected}/${this.world.shards.length} · ${this.world.isGateOpen() ? "OPEN" : "LOCKED"}${routeText}`;
    const advice = this.#getAssistantAdvice();
    if (this.ui.assistantAdvice.textContent !== advice) {
      this.ui.assistantAdvice.textContent = advice;
    }
    const plan = this.#getLevelBriefing();
    if (this.ui.assistantPlan.textContent !== plan) {
      this.ui.assistantPlan.textContent = plan;
    }
  }

  #getLevelBriefing() {
    const briefings = [
      "Training chamber · East wind. Collect both glaze shards on opposite sides of the divider. Use the opening in the middle to reach the far room, then activate both vanes, match the gauge readings, and enter the exit.",
      "Bridge workshop · South wind. Collect both shards, then push the + and − shields onto their matching sockets to stabilize the middle bridge. Watch for moving cracks; activate both vanes and equalize the gauges before exiting.",
      "Cooling corridor · West wind. The 60-second route begins immediately. Collect both shards, set the matching shields on the bridge sockets, and activate all three vanes. Avoid moving cracks and timed cooling vents; use the braziers to recover heat, then reach the upper-left exit.",
      "Grand kiln · East wind. The 60-second route begins immediately. Collect both shards and solve both bridge pairs using matching +/− shields. Activate all four vanes, equalize every gauge, avoid moving cracks and cooling vents, and reach the exit before time runs out."
    ];
    return briefings[this.world.levelIndex] || briefings[0];
  }

  #getAssistantAdvice() {
    if (this.state === "MENU") return "Start a sector and I’ll guide your next objective.";
    if (this.state === "PAUSED") return "The game is paused. Resume when you’re ready to continue.";
    if (this.state === "GAMEOVER") return "This attempt is over. Choose RETRY to restart the sector, or MAIN MENU to take a break.";
    if (this.state === "LEVEL_COMPLETE") return "Sector cleared! Choose NEXT LEVEL to continue.";
    if (this.state === "VICTORY") return "All sectors are complete. Choose PLAY AGAIN for a fresh run.";

    const player = this.world.player;
    const nearest = (items) => items.reduce((best, item) => {
      const distance = Math.abs(item.x - player.x) + Math.abs(item.y - player.y);
      return !best || distance < best.distance ? { item, distance } : best;
    }, null);
    const directionTo = (target) => {
      const dx = target.x - player.x;
      const dy = target.y - player.y;
      if (dx === 0 && dy === 0) return "you’re standing on it";
      const parts = [];
      if (dy < 0) parts.push(`${Math.abs(dy)} tile${Math.abs(dy) === 1 ? "" : "s"} north`);
      if (dy > 0) parts.push(`${dy} tile${dy === 1 ? "" : "s"} south`);
      if (dx < 0) parts.push(`${Math.abs(dx)} tile${Math.abs(dx) === 1 ? "" : "s"} west`);
      if (dx > 0) parts.push(`${dx} tile${dx === 1 ? "" : "s"} east`);
      return parts.join(" and ");
    };

    if (this.world.levelIndex >= 2 && this.world.routeTimer < 15 && !this.world.isGateOpen()) {
      return `Only ${Math.ceil(this.world.routeTimer)} seconds remain on the cooling route. Focus on the remaining gate requirements and avoid detours.`;
    }
    if (player.thermal <= 30) {
      const brazier = nearest(this.world.braziers);
      return brazier
        ? `Thermal is critical (${Math.round(player.thermal)}%). Head for the nearest brazier, ${directionTo(brazier.item)}, and stand on it to reheat.`
        : `Thermal is critical (${Math.round(player.thermal)}%). Get behind a wall or shield to shelter from the wind.`;
    }

    const shard = nearest(this.world.shards.filter((item) => !item.collected));
    if (shard) {
      return `Collect the remaining glaze shards. The nearest is ${directionTo(shard.item)} by map distance; navigate around walls.`;
    }

    const unstableBridge = this.world.bridges.find((bridge) => !this.world.isBridgeStable(bridge.pairId));
    if (unstableBridge) {
      const socket = nearest(this.world.sockets.filter((item) =>
        item.pairId === unstableBridge.pairId &&
        (!this.world.getShieldAt(item.x, item.y) || this.world.getShieldAt(item.x, item.y).polarity !== item.polarity)
      ));
      return socket
        ? `Stabilize the bridge by pushing a ${socket.item.polarity} shield onto its matching marked socket, ${directionTo(socket.item)}.`
        : "The bridge is unstable. Place shields on both matching-polarity sockets to secure it.";
    }

    const inactiveVane = nearest(this.world.vanes.filter((vane) => !vane.active));
    if (inactiveVane) {
      return `Activate the nearest anemometer vane, ${directionTo(inactiveVane.item)}. Clear any wall or shield blocking the incoming wind; click a vane to select and turn it.`;
    }

    const gauges = this.world.getTowerWindSpeeds();
    if (!gauges.equal) {
      return "Equalize the wind gauges: click a vane, then use E/Q (or Space) to turn it. Compare the readings in the HUD until they match.";
    }

    if (player.x !== this.world.exit.x || player.y !== this.world.exit.y) {
      return `The mechanisms are ready. Reach the exit marked LOCK/EXIT, ${directionTo(this.world.exit)}, to finish the sector.`;
    }
    return "The exit is open. Step onto it to complete the sector.";
  }

  #toggleAssistant(forceOpen) {
    const shouldOpen = typeof forceOpen === "boolean"
      ? forceOpen
      : this.ui.assistant.classList.contains("hidden");
    this.ui.assistant.classList.toggle("hidden", !shouldOpen);
    this.ui.btnGuide.setAttribute("aria-expanded", String(shouldOpen));
  }

  #loadSave() {
    const defaults = {
      unlockedLevel: 1,
      completedLevels: [],
      bestScore: 0,
      muted: false,
      volume: 0.7,
      glow: true,
      character: { design: "automaton", color: "#e9e2d0" }
    };
    try {
      const raw = localStorage.getItem("go652_save_v1");
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      const unlockedLevel = Number.isInteger(parsed.unlockedLevel)
        ? Math.max(1, Math.min(LEVELS.length, parsed.unlockedLevel))
        : defaults.unlockedLevel;
      const completedLevels = Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter((level) => Number.isInteger(level) && level >= 1 && level <= LEVELS.length)
        : defaults.completedLevels;
      const volume = Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(1, parsed.volume))
        : defaults.volume;
      return {
        ...defaults,
        ...parsed,
        unlockedLevel,
        completedLevels,
        volume,
        character: { ...defaults.character, ...(parsed.character || {}) }
      };
    } catch {
      return defaults;
    }
  }

  #saveState() {
    try {
      localStorage.setItem("go652_save_v1", JSON.stringify({
        unlockedLevel: this.unlockedLevel,
        completedLevels: Array.from(this.completedLevels),
        bestScore: this.bestScore,
        muted: this.assets.muted,
        volume: this.assets.volume,
        glow: this.ui.settingGlow.checked,
        character: this.character
      }));
    } catch {}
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
          this.lives -= 1;
          this.assets.playTone(130, 0.25, "sawtooth", 0.08);
          if (this.lives > 0) {
            this.world.player.x = this.world.spawn.x;
            this.world.player.y = this.world.spawn.y;
            this.world.player.visualX = this.world.spawn.x;
            this.world.player.visualY = this.world.spawn.y;
            this.world.player.thermal = 100;
            this.world.respawnProtection = 1.5;
          } else {
            this.state = "GAMEOVER";
            this.#showOverlay(
              "Ceramic Fracture",
              "All 3 ceramic lives lost in the freezing gale. Retry the sector!",
              "RETRY",
              false
            );
          }
        }
        if (
          this.state === "PLAYING" &&
          this.world.levelIndex >= 2 &&
          this.world.routeTimer <= 0 &&
          !this.world.isGateOpen()
        ) {
          this.state = "GAMEOVER";
          this.assets.playTone(130, 0.25, "sawtooth", 0.08);
          this.#showOverlay(
            "Cooling Route Closed",
            "The 60-second cooling route expired before the seal was opened. Retry the sector and plan a faster route!",
            "RETRY",
            false
          );
        }
      }
      this.ctx.clearRect(0, 0, this.world.cols * TILE_SIZE, this.world.rows * TILE_SIZE);
      this.world.render(this.ctx, this.assets.sprites, this.character);
      this.#syncHud();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

(async function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) throw new Error("Missing #game-canvas");
  const assets = new AssetManager();
  await assets.loadAll();
  const game = new Game(canvas, assets);
  game.start();
})().catch((err) => console.error("Failed to launch G0652:", err));
