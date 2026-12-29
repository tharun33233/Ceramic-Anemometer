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
