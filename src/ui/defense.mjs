// Bespoke Zero-Emoji Vector 60fps Canvas Lawn Defense Engine (Token PvZ)
// Inspired by classic 5x9 lane defense loops, rebuilt cleanly with:
//   - 100% geometric vector Canvas art (zero external sprites, zero emojis)
//   - Direct Token Energy -> Plant summoning + Sunbloom tactical energy
//   - Strict Token-Budgeted & Lane-Fair Zombie Wave Director (NEVER spawns unbeatable zombies when low/zero tokens)
//   - Batched anti-inflation coin loot collection synced with FarmStore

const W = 760;
const H = 385;
const ROWS = 5;
const COLS = 9;
const LAWN_X = 72;
const LAWN_Y = 26;
const CELL_W = 72;
const CELL_H = 68;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class LawnDefenseEngine {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'pvz-canvas';
    this.ctx = this.canvas.getContext('2d');
    this.canvas.width = W;
    this.canvas.height = H;

    this.mounted = false;
    this.rafId = null;
    this.lastTs = 0;
    this.animClock = 0;

    this.snap = null;
    this.callbacks = null;
    this.hudRefs = null;

    // Interactive tool state
    this.selectedPlantId = 'peashooter';
    this.shovelMode = false;
    this.paused = false;
    this.speedMult = 1; // 1 | 2
    this.hoverCell = null; // { r, c } | null

    // Battle world state (persists seamlessly across tab switches!)
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.zombies = [];
    this.projectiles = [];
    this.coins = [];
    this.suns = [];
    this.particles = [];
    this.popups = [];
    this.mowers = Array.from({ length: ROWS }, (_, r) => ({
      row: r,
      x: 34,
      state: 'ready', // 'ready' | 'running' | 'spent'
    }));

    this.tacticalSun = 0;
    this.cooldowns = {}; // plantId -> remainingSec
    this.spawnTimer = 2.0;
    this.waveKills = 0;
    this.pendingKills = {}; // zombieType -> count
    this.pendingThreatClaimed = 0; // threat already killed locally awaiting server flush
    this.inflightThreatClaimed = 0; // threat currently in-flight to server
    this.flushTimer = 0;
    this.banner = null; // { text, sub, timer, tone }
    this.shakeTimer = 0;
    this.statusLine = '点击上方植物卡牌，消耗 Token 能量部署第 1 株植物后开启守卫战';
    this.plantingBusy = false;

    this.bindCanvasEvents();
  }

  bindCanvasEvents() {
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: -1, y: -1 };
      return {
        x: ((e.clientX - rect.left) * W) / rect.width,
        y: ((e.clientY - rect.top) * H) / rect.height,
      };
    };

    this.canvas.addEventListener('mousemove', (e) => {
      const { x, y } = getPos(e);
      const c = Math.floor((x - LAWN_X) / CELL_W);
      const r = Math.floor((y - LAWN_Y) / CELL_H);
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        this.hoverCell = { r, c };
      } else {
        this.hoverCell = null;
      }
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoverCell = null;
    });

    this.canvas.addEventListener('click', (e) => {
      const { x, y } = getPos(e);
      this.handleCanvasClick(x, y);
    });
  }

  getPlantMap() {
    const map = {};
    for (const p of this.snap?.defense?.plants || []) map[p.id] = p;
    return map;
  }

  getZombieMap() {
    const map = {};
    for (const z of this.snap?.defense?.zombies || []) map[z.id] = z;
    return map;
  }

  syncSnapshot(snap) {
    this.snap = snap;
    if (this.mounted) this.updateHud();
  }

  mount(slotEl, hudRefs, snap, callbacks) {
    this.snap = snap;
    this.callbacks = callbacks;
    this.hudRefs = hudRefs;
    if (slotEl && this.canvas.parentElement !== slotEl) {
      slotEl.innerHTML = '';
      slotEl.appendChild(this.canvas);
    }
    this.resizeHiDpi();
    this.mounted = true;
    this.updateHud();
    this.startLoop();
  }

  unmount() {
    this.mounted = false;
    this.flushKills(false);
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resizeHiDpi() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(W * dpr);
    const targetH = Math.round(H * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  selectPlant(plantId) {
    this.shovelMode = false;
    this.selectedPlantId = plantId;
    this.updateHud();
  }

  toggleShovel() {
    this.shovelMode = !this.shovelMode;
    this.updateHud();
  }

  togglePause() {
    this.paused = !this.paused;
    this.updateHud();
  }

  toggleSpeed() {
    this.speedMult = this.speedMult === 1 ? 2 : 1;
    this.updateHud();
  }

  clearBoard() {
    this.flushKills(false);
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.zombies = [];
    this.projectiles = [];
    this.coins = [];
    this.suns = [];
    this.particles = [];
    this.popups = [];
    this.tacticalSun = 0;
    this.waveKills = 0;
    this.mowers = Array.from({ length: ROWS }, (_, r) => ({ row: r, x: 34, state: 'ready' }));
    this.banner = { text: '草坪已重新整理', sub: '随时可消耗 Token 能量重新布防', timer: 2.2, tone: 'sage' };
    this.updateHud();
  }

  resetMowers() {
    for (const m of this.mowers) {
      m.x = 34;
      m.state = 'ready';
    }
  }

  getDeployedStats() {
    const pMap = this.getPlantMap();
    let deployedPower = 0;
    let offensivePlants = 0;
    let totalPlants = 0;
    const laneDps = Array(ROWS).fill(0);
    const harmBonus = 1 + (this.snap?.defense?.harmonyAttackBonusPct || 0) / 100;
    const thinkBonus = this.snap?.thinking?.active ? 1.3 : 1.0;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const pl = this.grid[r][c];
        if (!pl) continue;
        const def = pMap[pl.type];
        if (!def) continue;
        totalPlants += 1;
        deployedPower += def.dpsScore || 0;
        if (def.dmg > 0 && !def.instantAoe) {
          offensivePlants += 1;
          const baseDps = ((def.dmg * (def.burst || 1)) / Math.max(0.5, def.fireSec || 1.5)) * harmBonus * thinkBonus;
          laneDps[r] += baseDps * (def.slowPct ? 1.25 : 1.0);
        }
      }
    }
    return { deployedPower, offensivePlants, totalPlants, laneDps };
  }

  getActiveBoardThreat() {
    let sum = 0;
    const perRow = Array(ROWS).fill(0);
    for (const z of this.zombies) {
      if (z.dead) continue;
      sum += z.threat;
      if (z.row >= 0 && z.row < ROWS) perRow[z.row] += z.threat;
    }
    return { sum, perRow };
  }

  getRemainingThreat() {
    const serverBudget = this.snap?.defense?.threatBudget || 0;
    const active = this.getActiveBoardThreat().sum;
    return Math.max(0, serverBudget - this.pendingThreatClaimed - this.inflightThreatClaimed - active);
  }

  getEligibleZombieTiers(deployedPower, remainingThreat) {
    const sessionTokens = this.snap?.defense?.sessionTokensSpent || 0;
    const zList = this.snap?.defense?.zombies || [];
    const eligible = zList.filter(
      (z) =>
        z.threat <= remainingThreat &&
        deployedPower >= z.minDeployedPower &&
        sessionTokens >= z.minSessionTokens
    );
    if (eligible.length === 0 && remainingThreat >= 6 && deployedPower >= 6) {
      const walker = zList.find((z) => z.id === 'walker');
      if (walker) return [walker];
    }
    return eligible;
  }

  async handleCanvasClick(x, y) {
    // 1. Collect clicked floating coins first
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];
      if (coin.collected) continue;
      const dx = x - coin.x;
      const dy = y - coin.y;
      if (dx * dx + dy * dy <= 28 * 28) {
        this.collectCoin(coin);
        return;
      }
    }

    // 2. Collect clicked tactical sun orbs
    for (let i = this.suns.length - 1; i >= 0; i--) {
      const orb = this.suns[i];
      if (orb.collected) continue;
      const dx = x - orb.x;
      const dy = y - orb.y;
      if (dx * dx + dy * dy <= 28 * 28) {
        this.collectSun(orb);
        return;
      }
    }

    // 3. Lawn grid cell click
    const c = Math.floor((x - LAWN_X) / CELL_W);
    const r = Math.floor((y - LAWN_Y) / CELL_H);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;

    const existing = this.grid[r][c];
    const pMap = this.getPlantMap();

    if (this.shovelMode) {
      if (!existing) return;
      const def = pMap[existing.type];
      const refund = Math.max(1, Math.floor((def?.costTokens || 4) * 0.5));
      this.grid[r][c] = null;
      this.tacticalSun = Math.min(40, this.tacticalSun + refund);
      this.spawnPopup(LAWN_X + c * CELL_W + CELL_W / 2, LAWN_Y + r * CELL_H + 22, `铲除 +${refund} 战术能`, '#e0a624');
      this.spawnBurst(LAWN_X + c * CELL_W + CELL_W / 2, LAWN_Y + r * CELL_H + CELL_H / 2, '#b58d58', 8);
      this.shovelMode = false;
      this.updateHud();
      return;
    }

    if (existing) {
      this.spawnPopup(LAWN_X + c * CELL_W + CELL_W / 2, LAWN_Y + r * CELL_H + 18, '该格已有植物', '#c94c40');
      return;
    }

    const plantDef = pMap[this.selectedPlantId];
    if (!plantDef || this.plantingBusy) return;

    const cdLeft = this.cooldowns[plantDef.id] || 0;
    if (cdLeft > 0.05) {
      this.spawnPopup(LAWN_X + c * CELL_W + CELL_W / 2, LAWN_Y + r * CELL_H + 18, `冷却中 ${cdLeft.toFixed(1)}s`, '#59655b');
      return;
    }

    const availSun = Math.floor(this.tacticalSun);
    const sunUsed = Math.min(availSun, plantDef.costTokens);
    const tokenNeeded = Math.max(0, plantDef.costTokens - sunUsed);
    const userTokens = this.snap?.resources?.tokenEnergy || 0;

    if (tokenNeeded > userTokens) {
      this.spawnPopup(
        LAWN_X + c * CELL_W + CELL_W / 2,
        LAWN_Y + r * CELL_H + 18,
        `需 ${tokenNeeded} 能量（当前 ${userTokens}）`,
        '#c94c40'
      );
      if (this.callbacks?.onToast) {
        this.callbacks.onToast(`Token 能量不足（还差 ${tokenNeeded - userTokens} 能量），僵尸不会在没 Token 时超模进犯`, false);
      }
      return;
    }

    // Commit plant purchase atomically to backend so Token energy & threat budget stay 100% synced!
    this.plantingBusy = true;
    try {
      const okSnap = await this.callbacks?.onPlant?.(plantDef.id, sunUsed);
      if (!okSnap) return;
      this.snap = okSnap;
      this.tacticalSun = Math.max(0, this.tacticalSun - sunUsed);
      this.cooldowns[plantDef.id] = plantDef.cooldownSec;

      const cellX = LAWN_X + c * CELL_W + CELL_W / 2;
      const cellY = LAWN_Y + r * CELL_H + CELL_H / 2;

      this.grid[r][c] = {
        type: plantDef.id,
        row: r,
        col: c,
        hp: plantDef.hp,
        maxHp: plantDef.hp,
        fireTimer: plantDef.instantAoe ? 0.52 : plantDef.id === 'sunbloom' ? 4.5 : 0.45,
        burstLeft: 0,
        burstDelay: 0,
        recoil: 0,
        pulse: 0,
        hitFlash: 0,
      };

      this.spawnBurst(cellX, cellY + 10, plantDef.accent, 10);
      this.spawnPopup(
        cellX,
        cellY - 16,
        tokenNeeded > 0 ? `-${tokenNeeded} 能量` : `-${sunUsed} 战术能`,
        tokenNeeded > 0 ? '#694cd6' : '#d69918'
      );
      if (this.paused) this.paused = false;
      this.updateHud();
    } finally {
      this.plantingBusy = false;
    }
  }

  collectCoin(coin) {
    if (coin.collected) return;
    coin.collected = true;
    this.pendingKills[coin.zombieType] = (this.pendingKills[coin.zombieType] || 0) + 1;
    this.waveKills += 1;
    this.spawnPopup(coin.x, coin.y - 10, `+${coin.value} 币`, '#bc8214');
    this.spawnBurst(coin.x, coin.y, '#f2c144', 7);
    this.updateHud();
  }

  collectSun(orb) {
    if (orb.collected) return;
    orb.collected = true;
    this.tacticalSun = Math.min(40, this.tacticalSun + orb.value);
    this.spawnPopup(orb.x, orb.y - 10, `+${orb.value} 战术能`, '#d69918');
    this.spawnBurst(orb.x, orb.y, '#f5cc52', 7);
    this.updateHud();
  }

  flushKills(waveCleared = false) {
    const entries = Object.entries(this.pendingKills)
      .filter(([, count]) => count > 0)
      .map(([type, count]) => ({ type, count }));
    if (entries.length === 0 && !waveCleared) return;

    const wk = this.waveKills;
    const batchThreat = this.pendingThreatClaimed;
    this.pendingKills = {};
    this.pendingThreatClaimed = 0;
    this.inflightThreatClaimed += batchThreat;
    if (waveCleared) this.waveKills = 0;

    Promise.resolve(this.callbacks?.onClaimKills?.(entries, waveCleared, wk))
      .catch(() => {})
      .finally(() => {
        this.inflightThreatClaimed = Math.max(0, this.inflightThreatClaimed - batchThreat);
        if (this.mounted) this.updateHud();
      });
  }

  startLoop() {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const tick = (ts) => {
      if (!this.mounted) {
        this.rafId = null;
        return;
      }
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      const shouldSim = !this.paused && document.visibilityState === 'visible';
      if (shouldSim) {
        this.step(rawDt * this.speedMult);
      }
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  step(dt) {
    this.animClock += dt;
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }

    const pMap = this.getPlantMap();
    const harmBonus = 1 + (this.snap?.defense?.harmonyAttackBonusPct || 0) / 100;
    const thinkBoost = this.snap?.thinking?.active ? 1.3 : 1.0;

    // Cooldowns tick faster when AI is thinking!
    let cdChanged = false;
    for (const pid of Object.keys(this.cooldowns)) {
      if (this.cooldowns[pid] > 0) {
        this.cooldowns[pid] = Math.max(0, this.cooldowns[pid] - dt * thinkBoost);
        cdChanged = true;
      }
    }

    // 1. Update Plants
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const pl = this.grid[r][c];
        if (!pl) continue;
        const def = pMap[pl.type];
        if (!def) continue;
        if (pl.recoil > 0) pl.recoil = Math.max(0, pl.recoil - dt * 4.5);
        if (pl.hitFlash > 0) pl.hitFlash = Math.max(0, pl.hitFlash - dt * 5);

        const cx = LAWN_X + c * CELL_W + CELL_W / 2;
        const cy = LAWN_Y + r * CELL_H + CELL_H / 2;

        if (def.instantAoe) {
          pl.pulse += dt * 4.2;
          pl.fireTimer -= dt;
          if (pl.fireTimer <= 0) {
            this.detonateCherry(r, c, def.dmg * harmBonus);
            this.grid[r][c] = null;
          }
          continue;
        }

        if (pl.type === 'sunbloom') {
          pl.fireTimer -= dt * thinkBoost;
          if (pl.fireTimer <= 0) {
            pl.fireTimer = def.fireSec;
            this.suns.push({
              x: cx + (Math.random() - 0.5) * 18,
              y: cy - 10,
              vy: -24,
              targetY: cy + 8,
              value: def.sunYield || 2,
              age: 0,
              collected: false,
            });
            pl.recoil = 0.8;
          }
          continue;
        }

        if (def.dmg > 0) {
          const hasTarget = this.zombies.some((z) => !z.dead && z.row === r && z.x >= cx - 12 && z.x <= W + 16);
          if (pl.burstLeft > 0) {
            pl.burstDelay -= dt;
            if (pl.burstDelay <= 0) {
              this.firePea(r, cx + 18, cy - 6, def, harmBonus);
              pl.recoil = 1.0;
              pl.burstLeft -= 1;
              pl.burstDelay = 0.17;
            }
          } else {
            pl.fireTimer -= dt * thinkBoost;
            if (hasTarget && pl.fireTimer <= 0) {
              this.firePea(r, cx + 18, cy - 6, def, harmBonus);
              pl.recoil = 1.0;
              pl.burstLeft = Math.max(0, (def.burst || 1) - 1);
              pl.burstDelay = 0.17;
              pl.fireTimer = def.fireSec;
            }
          }
        }
      }
    }

    // 2. Update Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      if (pr.x > W + 24) {
        this.projectiles.splice(i, 1);
        continue;
      }
      let hit = null;
      for (const z of this.zombies) {
        if (z.dead || z.row !== pr.row) continue;
        if (Math.abs(z.x - pr.x) <= 22) {
          hit = z;
          break;
        }
      }
      if (hit) {
        this.damageZombie(hit, pr.dmg, pr.slowPct, pr.slowSec);
        this.spawnBurst(pr.x, pr.y, pr.frost ? '#8ce8ff' : '#8ce87c', 5);
        this.projectiles.splice(i, 1);
      }
    }

    // 3. Update Lawnmowers
    for (const m of this.mowers) {
      if (m.state !== 'running') continue;
      m.x += 360 * dt;
      for (const z of this.zombies) {
        if (!z.dead && z.row === m.row && Math.abs(z.x - m.x) < 28) {
          this.damageZombie(z, 9999, 0, 0);
        }
      }
      if (m.x > W + 40) {
        m.state = 'spent';
      }
    }

    // 4. Update Zombies
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (z.dead) {
        this.zombies.splice(i, 1);
        continue;
      }
      if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - dt * 6);
      if (z.slowTimer > 0) z.slowTimer = Math.max(0, z.slowTimer - dt);

      const moveMult = z.slowTimer > 0 ? 1 - (z.slowPct || 0.42) : 1.0;

      // Check if biting a plant in its cell
      const col = Math.floor((z.x - 10 - LAWN_X) / CELL_W);
      let targetPlant = null;
      if (col >= 0 && col < COLS) {
        const pl = this.grid[z.row][col];
        if (pl) {
          const plantX = LAWN_X + col * CELL_W + CELL_W / 2;
          if (z.x >= plantX - 10 && z.x <= plantX + 34) {
            targetPlant = pl;
          }
        }
      }

      if (targetPlant) {
        z.biting = true;
        z.bitePhase += dt * 7 * moveMult;
        targetPlant.hp -= z.dps * moveMult * dt;
        targetPlant.hitFlash = 0.4;
        if (targetPlant.hp <= 0) {
          this.spawnBurst(
            LAWN_X + targetPlant.col * CELL_W + CELL_W / 2,
            LAWN_Y + targetPlant.row * CELL_H + CELL_H / 2,
            '#6ca85a',
            9
          );
          this.grid[targetPlant.row][targetPlant.col] = null;
        }
      } else {
        z.biting = false;
        z.walkPhase += dt * 4.5 * moveMult;
        z.x -= z.speed * moveMult * dt;
      }

      // Check house defense line & Lawnmower safety net
      if (z.x <= LAWN_X - 4) {
        const mower = this.mowers[z.row];
        if (mower && mower.state === 'ready') {
          mower.state = 'running';
          this.spawnPopup(LAWN_X + 24, LAWN_Y + z.row * CELL_H + 24, '割草机出动清路！', '#d64538');
        } else if (z.x <= LAWN_X - 24) {
          // Gentle safety shield: never punishes player harshly at work!
          this.zombies = this.zombies.filter((oz) => oz.row !== z.row);
          this.banner = {
            text: `第 ${z.row + 1} 行触发草坪紧急护盾`,
            sub: '已清退突防僵尸并保护农田安全，调整防线后继续',
            timer: 3.0,
            tone: 'coral',
          };
          this.paused = true;
          this.updateHud();
          break;
        }
      }
    }

    // 5. Update Coins & Tactical Suns (auto-collect after 3.2s so busy users never miss loot!)
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];
      coin.age += dt;
      if (!coin.collected) {
        coin.vy += 120 * dt;
        coin.y = Math.min(coin.groundY, coin.y + coin.vy * dt);
        if (coin.age >= 3.0) {
          this.collectCoin(coin);
        }
      } else {
        coin.x += (30 - coin.x) * Math.min(1, dt * 8);
        coin.y += (14 - coin.y) * Math.min(1, dt * 8);
        if (coin.age >= 3.6 || (coin.x < 45 && coin.y < 28)) {
          this.coins.splice(i, 1);
        }
      }
    }

    for (let i = this.suns.length - 1; i >= 0; i--) {
      const orb = this.suns[i];
      orb.age += dt;
      if (!orb.collected) {
        orb.vy += 55 * dt;
        orb.y = Math.min(orb.targetY, orb.y + orb.vy * dt);
        if (orb.age >= 3.2) {
          this.collectSun(orb);
        }
      } else {
        orb.x += (120 - orb.x) * Math.min(1, dt * 8);
        orb.y += (12 - orb.y) * Math.min(1, dt * 8);
        if (orb.age >= 3.8 || orb.y < 22) {
          this.suns.splice(i, 1);
        }
      }
    }

    // 6. Update Particles & Popups
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.gravity || 90) * dt;
      if (pt.age >= pt.life) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pp = this.popups[i];
      pp.age += dt;
      pp.y -= 22 * dt;
      if (pp.age >= pp.life) this.popups.splice(i, 1);
    }

    // 7. Token-Fair Zombie Wave Director
    this.stepDirector(dt);

    // 8. Periodic batched kill flush to backend
    this.flushTimer += dt;
    if (this.flushTimer >= 2.4) {
      this.flushTimer = 0;
      this.flushKills(false);
    }

    if (cdChanged && Math.floor(this.animClock * 4) !== Math.floor((this.animClock - dt) * 4)) {
      this.updateHud();
    }
  }

  stepDirector(dt) {
    const { deployedPower, offensivePlants, laneDps } = this.getDeployedStats();
    const { sum: activeThreat, perRow } = this.getActiveBoardThreat();
    const remainingThreat = this.getRemainingThreat();
    const availableEnergy = (this.snap?.resources?.tokenEnergy || 0) + Math.floor(this.tacticalSun);

    // Check Wave Clear: funded threat exhausted and all living zombies defeated!
    if (remainingThreat < 6 && this.zombies.length === 0 && (this.waveKills > 0 || Object.keys(this.pendingKills).length > 0)) {
      // Auto-collect any remaining coins on board immediately before wave-clear flush
      for (const coin of this.coins) {
        if (!coin.collected) this.collectCoin(coin);
      }
      this.resetMowers();
      this.banner = {
        text: `第 ${this.snap?.defense?.wave || 1} 波守卫胜利！`,
        sub: '赏金金币已入账，割草机已复位；投入新 Token 即可开启下一波',
        timer: 3.4,
        tone: 'sage',
      };
      this.statusLine = '本波已清空！可继续种植物或点下方“召唤新一波”转化新 Token';
      this.flushKills(true);
      this.updateHud();
      return;
    }

    // Guardrail 1: No funded threat -> peaceful standby (NEVER spawns zombies without Token funding!)
    if (remainingThreat < 6) {
      if (this.zombies.length === 0) {
        if (availableEnergy < 6 && offensivePlants === 0) {
          this.statusLine = '当前 Token 能量不足（需 >= 6）· 僵尸已休战待机，绝不刷出打不过的怪';
        } else if (offensivePlants === 0) {
          this.statusLine = '选一株植物点草坪部署，投入 Token 后才会按预算刷出可击败僵尸';
        } else {
          this.statusLine = '防线已就绪！再种植物或点“召唤新一波”即可用 Token 刷怪赚金币';
        }
      }
      return;
    }

    // Guardrail 2: Must have at least 1 attacking plant before zombies march out
    if (offensivePlants === 0) {
      this.statusLine =
        availableEnergy >= 6
          ? '已备好 Token 预算，先部署 1 株攻击植物（如灵豆射手）僵尸就会开始进犯'
          : '当前无攻击植物且 Token 不足 · 僵尸已暂停进犯保护草坪';
      return;
    }

    // Guardrail 3: Concurrent threat strictly bounded by live plant power
    const maxConcurrentThreat = Math.max(6, Math.min(deployedPower * 0.85, 6 + offensivePlants * 10));
    if (activeThreat >= maxConcurrentThreat) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;

    const eligible = this.getEligibleZombieTiers(deployedPower, remainingThreat);
    if (eligible.length === 0) return;

    // Pick zombie type weighted fairly (never jumps straight to boss on first spawn of wave)
    const maxSafeSingle = Math.max(6, deployedPower * 0.68);
    const fairPool = eligible.filter((z) => z.threat <= maxSafeSingle);
    const pool = fairPool.length > 0 ? fairPool : [eligible[0]];
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    // Guardrail 4: Lane-Aware Fairness
    // If player has < 6 available energy (cannot react with a new plant), ONLY spawn in lanes
    // that ALREADY have attacking DPS and aren't overloaded!
    const defendedRows = [];
    const safeEmptyRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (laneDps[r] > 0 && perRow[r] < Math.max(6, laneDps[r] * 0.95)) {
        defendedRows.push(r);
      } else if (laneDps[r] === 0 && this.mowers[r]?.state === 'ready' && perRow[r] === 0) {
        safeEmptyRows.push(r);
      }
    }

    let spawnRow = -1;
    if (availableEnergy < 6) {
      // Strictly defended lanes only when player has 0/low Token reserve!
      if (defendedRows.length === 0) {
        this.spawnTimer = 1.6;
        return;
      }
      spawnRow = defendedRows[Math.floor(Math.random() * defendedRows.length)];
    } else if (defendedRows.length > 0 && (Math.random() < 0.72 || chosen.id !== 'walker' || safeEmptyRows.length === 0)) {
      spawnRow = defendedRows[Math.floor(Math.random() * defendedRows.length)];
    } else if (safeEmptyRows.length > 0) {
      spawnRow = safeEmptyRows[Math.floor(Math.random() * safeEmptyRows.length)];
    } else if (defendedRows.length > 0) {
      spawnRow = defendedRows[Math.floor(Math.random() * defendedRows.length)];
    } else {
      this.spawnTimer = 1.6;
      return;
    }

    const totalHp = chosen.hp + (chosen.armorHp || 0);
    this.zombies.push({
      type: chosen.id,
      name: chosen.name,
      row: spawnRow,
      x: W - 10,
      y: LAWN_Y + spawnRow * CELL_H + CELL_H / 2,
      hp: chosen.hp,
      maxHp: chosen.hp,
      armorHp: chosen.armorHp || 0,
      maxArmorHp: chosen.armorHp || 0,
      totalMaxHp: totalHp,
      speed: chosen.speed,
      dps: chosen.dps,
      coinDrop: chosen.coinDrop,
      threat: chosen.threat,
      accent: chosen.accent,
      walkPhase: Math.random() * Math.PI * 2,
      bitePhase: 0,
      biting: false,
      hitFlash: 0,
      slowTimer: 0,
      slowPct: 0,
      dead: false,
    });

    const maxTierName = pool[pool.length - 1]?.name || '摸鱼小僵';
    this.statusLine = `第 ${this.snap?.defense?.wave || 1} 波交战中 · 当前战力封顶最高刷怪：${maxTierName}（剩余预算 ${Math.max(0, remainingThreat - chosen.threat)}）`;
    this.spawnTimer = clamp(4.2 - offensivePlants * 0.28, 1.8, 4.2);
    this.updateHud();
  }

  firePea(row, x, y, plantDef, harmBonus) {
    this.projectiles.push({
      row,
      x,
      y,
      vx: 270,
      dmg: plantDef.dmg * harmBonus,
      frost: Boolean(plantDef.slowPct),
      slowPct: plantDef.slowPct || 0,
      slowSec: plantDef.slowSec || 0,
    });
  }

  detonateCherry(row, col, dmg) {
    const cx = LAWN_X + col * CELL_W + CELL_W / 2;
    const cy = LAWN_Y + row * CELL_H + CELL_H / 2;
    const rx = CELL_W * 1.48;
    const ry = CELL_H * 1.48;
    this.shakeTimer = 0.26;
    this.spawnBurst(cx, cy, '#e84a3c', 22);
    this.spawnBurst(cx, cy, '#f7c548', 14);
    this.spawnPopup(cx, cy - 12, '绯红爆裂！', '#d63b3b');

    for (const z of this.zombies) {
      if (z.dead) continue;
      if (Math.abs(z.x - cx) <= rx && Math.abs(z.y - cy) <= ry) {
        this.damageZombie(z, dmg, 0, 0);
      }
    }
  }

  damageZombie(z, dmg, slowPct, slowSec) {
    if (z.dead) return;
    z.hitFlash = 1.0;
    if (slowPct > 0) {
      z.slowPct = slowPct;
      z.slowTimer = Math.max(z.slowTimer, slowSec || 3.2);
    }
    let left = dmg;
    if (z.armorHp > 0) {
      const absorbed = Math.min(z.armorHp, left);
      z.armorHp -= absorbed;
      left -= absorbed;
      if (z.armorHp <= 0) {
        this.spawnBurst(z.x, z.y - 18, z.accent, 8);
      }
    }
    if (left > 0) {
      z.hp -= left;
    }
    if (z.hp <= 0) {
      z.dead = true;
      this.pendingThreatClaimed += z.threat;
      this.spawnBurst(z.x, z.y, '#8aa884', 10);
      this.coins.push({
        x: z.x,
        y: z.y - 8,
        vy: -70,
        groundY: z.y + 14,
        value: z.coinDrop,
        zombieType: z.type,
        age: 0,
        collected: false,
      });
    }
  }

  spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 28 + Math.random() * 75;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 26,
        r: 2 + Math.random() * 2.5,
        color,
        age: 0,
        life: 0.35 + Math.random() * 0.3,
        gravity: 130,
      });
    }
  }

  spawnPopup(x, y, text, color = '#1f2922') {
    this.popups.push({ x, y, text, color, age: 0, life: 1.15 });
  }

  updateHud() {
    if (!this.hudRefs || !this.snap) return;
    const { deployedPower, offensivePlants } = this.getDeployedStats();
    const remainingThreat = this.getRemainingThreat();
    const eligible = this.getEligibleZombieTiers(deployedPower, Math.max(6, remainingThreat));
    const maxTier = offensivePlants > 0 && eligible.length > 0 ? eligible[eligible.length - 1].name : '休战待机';
    const userTokens = this.snap.resources?.tokenEnergy || 0;
    const availSun = Math.floor(this.tacticalSun);
    const totalAvail = userTokens + availSun;

    if (this.hudRefs.statusEl) this.hudRefs.statusEl.textContent = this.statusLine;
    if (this.hudRefs.sunEl) this.hudRefs.sunEl.textContent = `${availSun}`;
    if (this.hudRefs.waveEl) this.hudRefs.waveEl.textContent = `第 ${this.snap.defense?.wave || 1} 波`;
    if (this.hudRefs.budgetEl) this.hudRefs.budgetEl.textContent = `${remainingThreat}`;
    if (this.hudRefs.powerEl) this.hudRefs.powerEl.textContent = `${deployedPower} · 上限:${maxTier}`;
    if (this.hudRefs.killsEl) this.hudRefs.killsEl.textContent = `${(this.snap.defense?.totalKills || 0) + Object.values(this.pendingKills).reduce((a, b) => a + b, 0)}`;
    if (this.hudRefs.coinsEl) this.hudRefs.coinsEl.textContent = `${this.snap.defense?.totalCoinsEarned || 0}`;

    if (this.hudRefs.pauseBtn) {
      this.hudRefs.pauseBtn.dataset.paused = this.paused ? '1' : '0';
      this.hudRefs.pauseBtn.textContent = this.paused ? '继续守卫' : '暂停';
    }
    if (this.hudRefs.speedBtn) {
      this.hudRefs.speedBtn.textContent = `${this.speedMult}x 倍速`;
    }
    if (this.hudRefs.shovelBtn) {
      this.hudRefs.shovelBtn.classList.toggle('active', this.shovelMode);
    }

    // Update plant card selection, cooldown, and real Token affordability smoothly in-place
    if (this.hudRefs.cardEls) {
      const pMap = this.getPlantMap();
      for (const card of this.hudRefs.cardEls) {
        const pid = card.dataset.plant;
        const p = pMap[pid];
        if (!p) continue;
        const cd = this.cooldowns[pid] || 0;
        const canAfford = totalAvail >= p.costTokens && cd <= 0.05;
        card.classList.toggle('selected', !this.shovelMode && this.selectedPlantId === pid);
        card.classList.toggle('unaffordable', !canAfford);
        const cdBar = card.querySelector('.pvz-cd-mask');
        if (cdBar) {
          const pct = cd > 0 ? Math.min(100, (cd / p.cooldownSec) * 100) : 0;
          cdBar.style.height = `${pct.toFixed(0)}%`;
        }
        const costTag = card.querySelector('.pvz-card-cost');
        if (costTag) {
          const sunOff = Math.min(availSun, p.costTokens);
          const tokPay = Math.max(0, p.costTokens - sunOff);
          costTag.textContent = sunOff > 0 && tokPay === 0 ? `${sunOff} 战术能` : `${tokPay} 能量`;
        }
      }
    }
  }

  // ==================== BESPOKE ZERO-EMOJI VECTOR RENDERING ====================
  draw() {
    const ctx = this.ctx;
    const isDark = document.documentElement.dataset.theme === 'dark';
    ctx.save();

    if (this.shakeTimer > 0) {
      const mag = this.shakeTimer * 14;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Garden Background & Sky Trim
    ctx.fillStyle = isDark ? '#1a2c21' : '#dfe9d3';
    ctx.fillRect(0, 0, W, H);

    // Left garden stone patio (House Defense Line)
    ctx.fillStyle = isDark ? '#2a332e' : '#cfc5b0';
    ctx.fillRect(0, LAWN_Y, LAWN_X, ROWS * CELL_H);
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(92,74,52,0.22)';
    ctx.lineWidth = 1;
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, LAWN_Y + r * CELL_H);
      ctx.lineTo(LAWN_X, LAWN_Y + r * CELL_H);
      ctx.stroke();
    }

    // Right hedge border (Zombie entry edge)
    ctx.fillStyle = isDark ? '#1d3826' : '#4a7f47';
    ctx.fillRect(LAWN_X + COLS * CELL_W, LAWN_Y, W - (LAWN_X + COLS * CELL_W), ROWS * CELL_H);
    for (let r = 0; r < ROWS; r++) {
      ctx.fillStyle = isDark ? '#244730' : '#589452';
      ctx.beginPath();
      ctx.arc(LAWN_X + COLS * CELL_W + 22, LAWN_Y + r * CELL_H + CELL_H / 2, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 5x9 Checkerboard Botanical Lawn
    const cLight = isDark ? '#284a33' : '#74b862';
    const cDark = isDark ? '#22402b' : '#65a855';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tx = LAWN_X + c * CELL_W;
        const ty = LAWN_Y + r * CELL_H;
        ctx.fillStyle = (r + c) % 2 === 0 ? cLight : cDark;
        ctx.fillRect(tx, ty, CELL_W, CELL_H);

        // Subtle botanical grass tuft accent
        ctx.strokeStyle = isDark ? 'rgba(130,210,145,0.12)' : 'rgba(255,255,240,0.16)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tx + 12, ty + CELL_H - 10);
        ctx.lineTo(tx + 14, ty + CELL_H - 15);
        ctx.moveTo(tx + 15, ty + CELL_H - 10);
        ctx.lineTo(tx + 18, ty + CELL_H - 14);
        ctx.stroke();
      }
    }

    // AI Thinking Boost gentle glowing border aura on lawn
    if (this.snap?.thinking?.active) {
      const glow = 0.25 + 0.15 * Math.sin(this.animClock * 4);
      ctx.strokeStyle = `rgba(56, 211, 171, ${glow.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(LAWN_X + 1.5, LAWN_Y + 1.5, COLS * CELL_W - 3, ROWS * CELL_H - 3);
    }

    // Top garden fence header bar
    ctx.fillStyle = isDark ? '#18241d' : '#c9d9bb';
    ctx.fillRect(0, 0, W, LAWN_Y);
    ctx.fillStyle = isDark ? '#9fae9f' : '#3a543f';
    ctx.font = '600 11px "Segoe UI", "PingFang SC", system-ui, sans-serif';
    const thinkLabel = this.snap?.thinking?.active ? '  |  AI 思考加速 1.30x 射速生效中' : '';
    const harmPct = this.snap?.defense?.harmonyAttackBonusPct || 0;
    ctx.fillText(
      `农庄防线 · 5x9 矢量草坪${harmPct > 0 ? ` · 农田均衡攻击 +${harmPct}%` : ''}${thinkLabel}`,
      12,
      17
    );

    // 3. Hover Preview Cell
    if (this.hoverCell) {
      const { r, c } = this.hoverCell;
      const hx = LAWN_X + c * CELL_W;
      const hy = LAWN_Y + r * CELL_H;
      const occupied = Boolean(this.grid[r][c]);
      if (this.shovelMode) {
        ctx.fillStyle = occupied ? 'rgba(218, 130, 32, 0.34)' : 'rgba(255,255,255,0.08)';
        ctx.strokeStyle = occupied ? '#f0a630' : 'rgba(255,255,255,0.25)';
      } else {
        ctx.fillStyle = occupied ? 'rgba(214, 69, 56, 0.28)' : 'rgba(255, 255, 255, 0.22)';
        ctx.strokeStyle = occupied ? '#e05246' : '#f4fbe8';
      }
      ctx.lineWidth = 2;
      ctx.fillRect(hx + 2, hy + 2, CELL_W - 4, CELL_H - 4);
      ctx.strokeRect(hx + 2, hy + 2, CELL_W - 4, CELL_H - 4);
      if (!occupied && !this.shovelMode) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        this.drawPlant(ctx, { type: this.selectedPlantId, hp: 100, maxHp: 100, recoil: 0, pulse: 0, hitFlash: 0 }, hx + CELL_W / 2, hy + CELL_H / 2);
        ctx.restore();
      }
    }

    // 4. Lawnmowers
    for (const m of this.mowers) {
      if (m.state === 'spent') continue;
      this.drawMower(ctx, m.x, LAWN_Y + m.row * CELL_H + CELL_H / 2, m.state === 'running');
    }

    // 5. Plants
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const pl = this.grid[r][c];
        if (!pl) continue;
        this.drawPlant(ctx, pl, LAWN_X + c * CELL_W + CELL_W / 2, LAWN_Y + r * CELL_H + CELL_H / 2);
      }
    }

    // 6. Zombies (sorted by row then x for clean overlapping)
    const sortedZ = [...this.zombies].sort((a, b) => a.row - b.row || a.x - b.x);
    for (const z of sortedZ) {
      this.drawZombie(ctx, z);
    }

    // 7. Projectiles
    for (const pr of this.projectiles) {
      ctx.save();
      if (pr.frost) {
        ctx.fillStyle = '#7ee3ff';
        ctx.strokeStyle = '#1f7fa6';
      } else {
        ctx.fillStyle = '#8ef078';
        ctx.strokeStyle = '#2d7a36';
      }
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(pr.x - 2, pr.y - 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Floating Coins & Tactical Sun Orbs
    for (const coin of this.coins) {
      this.drawCoin(ctx, coin);
    }
    for (const orb of this.suns) {
      this.drawSunOrb(ctx, orb);
    }

    // 9. Particles
    for (const pt of this.particles) {
      const alpha = clamp(1 - pt.age / pt.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10. Popups
    for (const pp of this.popups) {
      const alpha = clamp(1 - pp.age / pp.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 12px "Segoe UI", "PingFang SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillText(pp.text, pp.x + 1, pp.y + 1);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }

    // 11. Paused or Victory Overlay Banner
    if (this.banner) {
      const a = clamp(this.banner.timer * 1.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = this.banner.tone === 'coral' ? 'rgba(166, 48, 40, 0.9)' : 'rgba(32, 92, 58, 0.9)';
      const bw = 420;
      const bh = 58;
      const bx = (W - bw) / 2;
      const by = (H - bh) / 2;
      this.roundRect(ctx, bx, by, bw, bh, 12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '700 16px "Segoe UI", "PingFang SC", system-ui, sans-serif';
      ctx.fillText(this.banner.text, W / 2, by + 25);
      ctx.font = '500 12px "Segoe UI", "PingFang SC", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillText(this.banner.sub, W / 2, by + 45);
      ctx.restore();
    } else if (this.paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(18, 28, 22, 0.45)';
      ctx.fillRect(0, LAWN_Y, W, ROWS * CELL_H);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '700 18px "Segoe UI", "PingFang SC", system-ui, sans-serif';
      ctx.fillText('草坪守卫战已暂停（可放心切屏工作）', W / 2, H / 2 - 4);
      ctx.font = '500 12px "Segoe UI", "PingFang SC", system-ui, sans-serif';
      ctx.fillText('点击上方「继续守卫」或直接在草坪放置植物恢复战斗', W / 2, H / 2 + 20);
      ctx.restore();
    }

    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  drawMower(ctx, x, y, running) {
    ctx.save();
    ctx.translate(x, y);
    const vib = running ? Math.sin(this.animClock * 40) * 1.5 : 0;
    ctx.translate(0, vib);
    // Shadow
    ctx.fillStyle = 'rgba(20,25,20,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Handle
    ctx.strokeStyle = '#5a665f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-18, -14);
    ctx.lineTo(-23, -14);
    ctx.stroke();
    // Red body
    ctx.fillStyle = '#d14338';
    ctx.strokeStyle = '#7d2018';
    ctx.lineWidth = 1.4;
    this.roundRect(ctx, -14, -5, 28, 15, 5);
    ctx.fill();
    ctx.stroke();
    // Engine cap
    ctx.fillStyle = '#e8ecea';
    ctx.fillRect(-5, -9, 12, 5);
    // Wheels
    ctx.fillStyle = '#252b27';
    ctx.beginPath();
    ctx.arc(-8, 11, 5, 0, Math.PI * 2);
    ctx.arc(9, 11, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b4c2b8';
    ctx.beginPath();
    ctx.arc(-8, 11, 2, 0, Math.PI * 2);
    ctx.arc(9, 11, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPlant(ctx, pl, cx, cy) {
    ctx.save();
    const bob = Math.sin(this.animClock * 3.4 + (pl.row || 0) + (pl.col || 0)) * 1.8;
    const recoilX = -(pl.recoil || 0) * 4.5;
    ctx.translate(cx, cy);

    // Shadow
    ctx.fillStyle = 'rgba(20, 42, 20, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 21, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (pl.type === 'peashooter' || pl.type === 'snowpea' || pl.type === 'repeater') {
      const isIce = pl.type === 'snowpea';
      const isRep = pl.type === 'repeater';
      const stemColor = isIce ? '#2d7f9e' : isRep ? '#236e36' : '#3a8f49';
      const headColor = isIce ? '#52bce0' : isRep ? '#3ca353' : '#5ec76c';
      const strokeColor = isIce ? '#1e5c75' : isRep ? '#194d26' : '#2a6b34';

      // Base leaves
      ctx.fillStyle = stemColor;
      ctx.beginPath();
      ctx.ellipse(-9, 18, 9, 4.5, -0.25, 0, Math.PI * 2);
      ctx.ellipse(9, 18, 9, 4.5, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Stem
      ctx.strokeStyle = stemColor;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 17);
      ctx.quadraticCurveTo(-2 + recoilX * 0.4, 4, recoilX, -5 + bob);
      ctx.stroke();

      ctx.translate(recoilX, -6 + bob);

      // Crown leaves / ice spikes
      if (isIce) {
        ctx.fillStyle = '#c4f4ff';
        ctx.beginPath();
        ctx.moveTo(-12, -4);
        ctx.lineTo(-19, -12);
        ctx.lineTo(-7, -10);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-6, -11);
        ctx.lineTo(-11, -19);
        ctx.lineTo(0, -13);
        ctx.closePath();
        ctx.fill();
      } else if (isRep) {
        ctx.fillStyle = '#62cf74';
        ctx.beginPath();
        ctx.moveTo(-10, -8);
        ctx.lineTo(-18, -14);
        ctx.lineTo(-6, -12);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-13, -1);
        ctx.lineTo(-20, -4);
        ctx.lineTo(-11, 3);
        ctx.closePath();
        ctx.fill();
      }

      // Head & Muzzle
      ctx.fillStyle = headColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-1, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      this.roundRect(ctx, 8, -6, 13, 12, 4);
      ctx.fill();
      ctx.stroke();

      // Muzzle opening
      ctx.fillStyle = isIce ? '#133d4f' : '#194020';
      ctx.beginPath();
      ctx.ellipse(19.5, 0, 2.4, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eye
      ctx.fillStyle = '#152418';
      ctx.beginPath();
      ctx.arc(3, -3, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(2.3, -3.7, 0.8, 0, Math.PI * 2);
      ctx.fill();
      if (isRep) {
        ctx.strokeStyle = '#132617';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-1, -7);
        ctx.lineTo(6.5, -5.2);
        ctx.stroke();
      }
    } else if (pl.type === 'sunbloom') {
      // Stem
      ctx.strokeStyle = '#47964d';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, 2 + bob);
      ctx.stroke();
      ctx.fillStyle = '#5bb860';
      ctx.beginPath();
      ctx.ellipse(-8, 16, 7, 3.5, -0.3, 0, Math.PI * 2);
      ctx.ellipse(8, 16, 7, 3.5, 0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(0, -6 + bob);
      const rot = this.animClock * 0.4;
      ctx.save();
      ctx.rotate(rot);
      ctx.fillStyle = '#f5c43d';
      ctx.strokeStyle = '#c48610';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 10; i++) {
        ctx.rotate((Math.PI * 2) / 10);
        ctx.beginPath();
        ctx.ellipse(0, -13, 3.8, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#9e6224';
      ctx.strokeStyle = '#6b3f12';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.arc(-3, -1.5, 1.5, 0, Math.PI * 2);
      ctx.arc(3, -1.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff5cf';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 1, 3.5, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (pl.type === 'wallnut') {
      const hpRatio = pl.hp / Math.max(1, pl.maxHp);
      ctx.translate(0, bob * 0.4);
      ctx.fillStyle = pl.hitFlash > 0 ? '#e3aa6b' : '#c98e50';
      ctx.strokeStyle = '#75491f';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 2, 16.5, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Highlight
      ctx.strokeStyle = '#ebd0a4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-4, -5, 8, Math.PI * 1.1, Math.PI * 1.6);
      ctx.stroke();

      // Eyes
      ctx.fillStyle = '#29190c';
      ctx.beginPath();
      ctx.arc(-5, -2, 2.2, 0, Math.PI * 2);
      ctx.arc(5, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c3816';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      if (hpRatio > 0.35) {
        ctx.arc(0, 6, 4.5, 0.15 * Math.PI, 0.85 * Math.PI);
      } else {
        ctx.moveTo(-4, 8);
        ctx.lineTo(4, 8);
      }
      ctx.stroke();

      // Damage cracks
      if (hpRatio < 0.66) {
        ctx.strokeStyle = '#5e3817';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(8, -12);
        ctx.lineTo(4, -5);
        ctx.lineTo(9, 1);
        ctx.stroke();
      }
      if (hpRatio < 0.33) {
        ctx.beginPath();
        ctx.moveTo(-11, -6);
        ctx.lineTo(-5, 3);
        ctx.lineTo(-9, 11);
        ctx.stroke();
      }
    } else if (pl.type === 'cherrybomb') {
      const scale = 1 + Math.sin(pl.pulse * 4) * 0.14 + (0.55 - Math.max(0, pl.fireTimer)) * 0.55;
      ctx.scale(scale, scale);
      ctx.strokeStyle = '#47964d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, 2);
      ctx.quadraticCurveTo(0, -16, 2, -16);
      ctx.quadraticCurveTo(8, -8, 10, 4);
      ctx.stroke();
      ctx.fillStyle = '#e03c3c';
      ctx.strokeStyle = '#7d1616';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-9, 7, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(9, 9, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Angry brows
      ctx.strokeStyle = '#330808';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-13, 4);
      ctx.lineTo(-6, 6.5);
      ctx.moveTo(13, 6);
      ctx.lineTo(6, 8.5);
      ctx.stroke();
    }

    ctx.restore();

    // Plant HP bar when damaged
    if (pl.hp < pl.maxHp && pl.type !== 'cherrybomb') {
      const bw = 34;
      const ratio = clamp(pl.hp / pl.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(cx - bw / 2, cy + 23, bw, 4);
      ctx.fillStyle = ratio > 0.45 ? '#66c96e' : '#e05848';
      ctx.fillRect(cx - bw / 2, cy + 23, bw * ratio, 4);
    }
  }

  drawZombie(ctx, z) {
    ctx.save();
    const sway = z.biting ? Math.sin(z.bitePhase) * 3 : Math.sin(z.walkPhase) * 2.4;
    const isBoss = z.type === 'juggernaut';
    const scale = isBoss ? 1.14 : 1.0;
    ctx.translate(z.x, z.y);
    ctx.scale(scale, scale);

    // Shadow
    ctx.fillStyle = 'rgba(18, 28, 18, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 22, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const chilled = z.slowTimer > 0;
    const skin = z.hitFlash > 0.2 ? '#e8f5e0' : chilled ? '#7bc4db' : '#9eb896';
    const coat = isBoss ? '#9e303c' : z.type === 'runner' ? '#4f5d73' : '#586975';

    // Legs
    const stride = z.biting ? 0 : Math.sin(z.walkPhase) * 5;
    ctx.strokeStyle = '#36414a';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 10);
    ctx.lineTo(-4 + stride, 21);
    ctx.moveTo(4, 10);
    ctx.lineTo(4 - stride, 21);
    ctx.stroke();

    ctx.translate(0, Math.abs(sway) * -0.5);

    // Torso (office shirt + tie)
    ctx.fillStyle = coat;
    ctx.strokeStyle = '#2b343b';
    ctx.lineWidth = 1.4;
    this.roundRect(ctx, -10, -7, 20, 19, 4);
    ctx.fill();
    ctx.stroke();

    // Red office tie
    ctx.fillStyle = '#cf483c';
    ctx.beginPath();
    ctx.moveTo(-2, -5);
    ctx.lineTo(2, -5);
    ctx.lineTo(1, 6);
    ctx.lineTo(-1, 8);
    ctx.lineTo(-3, 6);
    ctx.closePath();
    ctx.fill();

    // Outstretched arms reaching left
    ctx.strokeStyle = coat;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-7, -2);
    ctx.lineTo(-20, -2 + sway * 0.6);
    ctx.moveTo(-4, 3);
    ctx.lineTo(-18, 4 - sway * 0.6);
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(-20, -2 + sway * 0.6, 3, 0, Math.PI * 2);
    ctx.arc(-18, 4 - sway * 0.6, 3, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = skin;
    ctx.strokeStyle = '#4f6349';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-1, -15, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#fff9eb';
    ctx.beginPath();
    ctx.arc(-5.5, -16, 2.5, 0, Math.PI * 2);
    ctx.arc(1.2, -16, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b211c';
    ctx.beginPath();
    ctx.arc(-6.2, -16, 1.1, 0, Math.PI * 2);
    ctx.arc(0.6, -16, 1.0, 0, Math.PI * 2);
    ctx.fill();

    // Headgear / Armor (visually breaks off once armorHp reaches 0!)
    if (z.type === 'conehead' && z.armorHp > 0) {
      ctx.fillStyle = '#eb7c28';
      ctx.strokeStyle = '#99470e';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-10, -21);
      ctx.lineTo(-1, -37);
      ctx.lineTo(8, -21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fff4e8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-6, -26);
      ctx.lineTo(4, -26);
      ctx.stroke();
    } else if (z.type === 'buckethead' && z.armorHp > 0) {
      ctx.fillStyle = '#7e99b0';
      ctx.strokeStyle = '#3b5063';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-11, -19);
      ctx.lineTo(-9, -34);
      ctx.lineTo(7, -34);
      ctx.lineTo(9, -19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#d4e7f5';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7, -28);
      ctx.lineTo(5, -28);
      ctx.stroke();
    } else if (z.type === 'runner') {
      ctx.fillStyle = '#d63e3e';
      ctx.fillRect(-10, -22, 18, 4);
      ctx.beginPath();
      ctx.moveTo(8, -20);
      ctx.lineTo(17, -23);
      ctx.lineTo(15, -17);
      ctx.closePath();
      ctx.fill();
    } else if (z.type === 'juggernaut' && z.armorHp > 0) {
      ctx.fillStyle = '#ab2e3b';
      ctx.strokeStyle = '#5c121a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-1, -18, 12, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f5d46e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-11, -18);
      ctx.lineTo(9, -18);
      ctx.stroke();
    }

    ctx.restore();

    // Zombie HP + Armor bar
    const curTotal = Math.max(0, z.hp + z.armorHp);
    if (curTotal < z.totalMaxHp || isBoss) {
      const bw = isBoss ? 36 : 28;
      const ratio = clamp(curTotal / Math.max(1, z.totalMaxHp), 0, 1);
      const by = z.y - (isBoss ? 40 : 34);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(z.x - bw / 2, by, bw, 4);
      ctx.fillStyle = z.armorHp > 0 ? '#eab340' : '#e05848';
      ctx.fillRect(z.x - bw / 2, by, bw * ratio, 4);
    }
  }

  drawCoin(ctx, coin) {
    ctx.save();
    ctx.translate(coin.x, coin.y);
    const spin = Math.abs(Math.cos(coin.age * 5));
    ctx.scale(Math.max(0.35, spin), 1);
    ctx.fillStyle = '#f5c43d';
    ctx.strokeStyle = '#a8700e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Square center matching Token Farm coin icon
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
    ctx.strokeStyle = '#a8700e';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
    ctx.restore();
  }

  drawSunOrb(ctx, orb) {
    ctx.save();
    ctx.translate(orb.x, orb.y);
    const pulse = 1 + Math.sin(orb.age * 6) * 0.08;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(247, 206, 78, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7c948';
    ctx.strokeStyle = '#c48610';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9df';
    ctx.beginPath();
    ctx.arc(-2.5, -2.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

let singleton = null;
export function getDefenseEngine() {
  if (!singleton) singleton = new LawnDefenseEngine();
  return singleton;
}
