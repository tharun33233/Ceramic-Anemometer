export const TILE_SIZE = 48;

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
    name: "Terrace I: Leeward",
    windDir: { x: 1, y: 0, label: "EAST" },
    gustStrength: 14,
    grid: [
      "############",
      "#P..S..G...#",
      "#...#..#...#",
      "#...#..S.V.#",
      "#..B#......#",
      "#...#..G..E#",
      "#......#...#",
      "############"
    ]
  },
  {
    name: "Terrace II: Crosswind",
    windDir: { x: 0, y: 1, label: "SOUTH" },
    gustStrength: 18,
    grid: [
      "############",
      "#P.S....G..#",
      "#..#..##...#",
      "#.....S..V.#",
      "#..B..#....#",
      "#..S..#..G.#",
      "#.....V...E#",
      "############"
    ]
  },
  {
    name: "Terrace III: Kiln Gale",
    windDir: { x: -1, y: 0, label: "WEST" },
    gustStrength: 22,
    grid: [
      "############",
      "#E..V..#..P#",
      "#...#..S...#",
      "#.G.#..#..B#",
      "#...S..#...#",
      "#.V....S.G.#",
      "#...B..#...#",
      "############"
    ]
  }
];

export class World {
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
    this.shields = [];
    this.shards = [];
    this.braziers = [];
    this.vanes = [];
    this.exit = { x: 0, y: 0 };
    this.player = { x: 1, y: 1, thermal: 100, facing: { x: 1, y: 0 } };

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const ch = def.grid[y][x];
        const key = `${x},${y}`;
        if (ch === "#") this.walls.add(key);
        else if (ch === "P") {
          this.player.x = x;
          this.player.y = y;
        } else if (ch === "S") {
          this.shields.push({ x, y });
        } else if (ch === "G") {
          this.shards.push({ x, y, collected: false });
        } else if (ch === "B") {
          this.braziers.push({ x, y });
        } else if (ch === "V") {
          this.vanes.push({ x, y, spin: 0, active: false });
        } else if (ch === "E") {
          this.exit = { x, y };
        }
      }
    }

    this.windTimer = 0;
    this.gustActive = true;
    this.particles = this.#createParticles(42);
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
      assets?.playTone(180, 0.06, "sine", 0.07);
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

  isGateOpen() {
    const allShards = this.shards.every((s) => s.collected);
    const allVanes = this.vanes.every((v) => v.active);
    return allShards && allVanes;
  }

  update(dt) {
    this.windTimer += dt;
    const cycle = this.windTimer % 7;
    this.gustActive = cycle < 5;

    for (const vane of this.vanes) {
      const exposed = this.isTileExposedToWind(vane.x, vane.y);
      if (exposed) {
        vane.spin += dt * 7;
        vane.active = true;
      } else {
        vane.spin += dt * 1.2;
      }
    }

    const onBrazier = this.braziers.some(
      (b) => b.x === this.player.x && b.y === this.player.y
    );
    if (onBrazier) {
      this.player.thermal = Math.min(100, this.player.thermal + 28 * dt);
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
        }
      }
    }

    for (const b of this.braziers) {
      ctx.drawImage(sprites.brazier, b.x * TILE_SIZE, b.y * TILE_SIZE);
    }

    for (const s of this.shards) {
      if (!s.collected) {
        ctx.drawImage(sprites.shard, s.x * TILE_SIZE, s.y * TILE_SIZE);
      }
    }

    for (const sh of this.shields) {
      ctx.drawImage(sprites.shield, sh.x * TILE_SIZE, sh.y * TILE_SIZE);
    }

    for (const v of this.vanes) {
      const cx = v.x * TILE_SIZE + TILE_SIZE / 2;
      const cy = v.y * TILE_SIZE + TILE_SIZE / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(v.spin);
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

    // Player: go652 ceramic automaton
    const pcx = this.player.x * TILE_SIZE + TILE_SIZE / 2;
    const pcy = this.player.y * TILE_SIZE + TILE_SIZE / 2;
    ctx.fillStyle = "#e9e2d0";
    ctx.beginPath();
    ctx.arc(pcx, pcy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#14171c";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = this.player.thermal > 30 ? "#e89b3c" : "#57c4c9";
    ctx.beginPath();
    ctx.arc(pcx + this.player.facing.x * 5, pcy + this.player.facing.y * 5, 5, 0, Math.PI * 2);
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
  }
}
