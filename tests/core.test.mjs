import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { MAX_LEVEL, MAX_PLOTS, MAX_POND_SLOTS, addBoundedXp, getXpReq } from '../src/core/catalog.mjs';
import {
  buildViewSnapshot,
  createInitialState,
  ensureDefenseState,
  performAction,
  syncAndTick,
} from '../src/core/engine.mjs';
import {
  DEFAULT_FALLBACK_PRICING,
  calculateCostUsd,
  resolveModelPricing,
} from '../src/core/pricing.mjs';
import { computeTurnEffectiveTokens } from '../src/core/telemetry.mjs';

// Keep unit tests deterministic even while DSH/Codex/Claude are actively writing local logs.
process.env.TOKEN_FARM_DISABLE_HOST_LOGS = '1';

test('初始存档包含正确的农田、鱼塘与资源结构', () => {
  const now = 1_700_000_000_000;
  const state = createInitialState(now);

  assert.equal(state.version, 1);
  assert.equal(state.createdAt, now);
  assert.equal(state.plots.length, MAX_PLOTS);
  assert.equal(state.plots.filter((plot) => plot.unlocked).length, 3);
  assert.equal(state.pond.slots.length, MAX_POND_SLOTS);
  assert.equal(state.pond.slots.filter((slot) => slot.unlocked).length, 2);
  assert.deepEqual(
    {
      water: state.resources.water,
      tankLevel: state.resources.tankLevel,
      coins: state.resources.coins,
      bugs: state.resources.bugs,
      pondWater: state.resources.pondWater,
    },
    { water: 14, tankLevel: 1, coins: 55, bugs: 2, pondWater: 2 }
  );
  assert.equal(state.inventory.seeds.bokchoy, 2);
  assert.equal(state.inventory.fry.crucian, 1);
  assert.equal(state.orders.length, 3);
});

test('熟练度经验在升级阈值处正确进位，并在满级后封顶', () => {
  const entity = { level: 1, xp: 0 };
  assert.equal(getXpReq(1), 35);

  const below = addBoundedXp(entity, 34);
  assert.deepEqual(below, { leveledUp: false, prevLevel: 1, newLevel: 1 });
  assert.equal(entity.xp, 34);

  const up = addBoundedXp(entity, 1);
  assert.deepEqual(up, { leveledUp: true, prevLevel: 1, newLevel: 2 });
  assert.equal(entity.xp, 0);

  const capped = { level: MAX_LEVEL, xp: 999 };
  const result = addBoundedXp(capped, 100);
  assert.equal(result.newLevel, MAX_LEVEL);
  assert.equal(result.leveledUp, false);
  assert.equal(capped.xp, 0);
});

test('模型费用按输入、缓存、输出各自的每百万 Token 单价计算', () => {
  const pricing = { inputPer1M: 2, cachePer1M: 0.5, outputPer1M: 8 };
  assert.equal(calculateCostUsd(1_000_000, 500_000, 2_000_000, pricing), 7);
  assert.equal(calculateCostUsd(-100, null, undefined, pricing), 0);
});

test('模型定价支持默认回退与自定义覆盖', () => {
  const fallback = resolveModelPricing('unknown-local-model-xyz');
  assert.equal(fallback.id, DEFAULT_FALLBACK_PRICING.id);
  assert.equal(fallback.isCustom, false);
  assert.equal(fallback.inputPer1M, DEFAULT_FALLBACK_PRICING.inputPer1M);

  const custom = resolveModelPricing('My-Local-Model', {
    'my-local-model': { inputPer1M: 1, cachePer1M: 0.1, outputPer1M: 2 },
  });
  assert.equal(custom.isCustom, true);
  assert.equal(custom.label, 'My-Local-Model');
  assert.equal(custom.outputPer1M, 2);
});

test('单轮有效 Token 换算与输入清洗符合既定公式', () => {
  assert.deepEqual(computeTurnEffectiveTokens(1000, 500, 100), {
    rawEff: 2008,
    cappedEff: 2008,
    overflowEff: 0,
    safeIn: 1000,
    safeOut: 500,
    safeCache: 100,
  });

  const overflow = computeTurnEffectiveTokens(50_000, 0, 0);
  assert.ok(overflow.rawEff > 40_000);
  assert.ok(overflow.cappedEff > 40_000);
  assert.equal(overflow.overflowEff, overflow.rawEff - overflow.cappedEff);

  const cleaned = computeTurnEffectiveTokens(-5, 'not-a-number', 0);
  assert.equal(cleaned.rawEff, 0);
});

test('守卫草坪兼容旧存档迁移，且零 Token 时不会产生威胁预算', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-def-zero-'));
  try {
    const state = createInitialState(1_700_000_000_000);
    delete state.defense;
    const def = ensureDefenseState(state);
    assert.equal(def.wave, 1);
    assert.equal(def.threatBudget, 0);

    // Drain any host logs first so the assertion stays deterministic across local & CI environments
    syncAndTick(state, tmpDir);
    state.resources.tokenEnergy = 0;

    const failPlant = performAction(
      state,
      'defense_plant',
      { plantId: 'peashooter', sunUsed: 0 },
      Date.now(),
      tmpDir
    );
    assert.equal(failPlant.ok, false);
    assert.equal(state.defense.threatBudget, 0);
    assert.equal(state.defense.coinAllowance, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('守卫草坪 Token 换植物、向阳花防通胀与服务端赏金上限严格生效', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-def-fair-'));
  try {
    const state = createInitialState(1_700_000_000_000);
    syncAndTick(state, tmpDir);
    state.resources.tokenEnergy = 40;

    // 真实 Token 消耗部署灵豆射手（6 能量）-> 增加受控威胁预算与赏金上限
    const r1 = performAction(
      state,
      'defense_plant',
      { plantId: 'peashooter', sunUsed: 0 },
      Date.now(),
      tmpDir
    );
    assert.equal(r1.ok, true);
    assert.equal(state.resources.tokenEnergy, 34);
    assert.equal(state.defense.threatBudget, 10);
    assert.equal(state.defense.coinAllowance, 14);

    // 纯局内向阳花战术灵能部署坚果墙 -> 不增加威胁预算与赏金上限，杜绝无限刷币
    const r2 = performAction(
      state,
      'defense_plant',
      { plantId: 'wallnut', sunUsed: 4 },
      Date.now(),
      tmpDir
    );
    assert.equal(r2.ok, true);
    assert.equal(state.resources.tokenEnergy, 34);
    assert.equal(state.defense.threatBudget, 10);
    assert.equal(state.defense.coinAllowance, 14);

    // 即使上报极端击杀数，入账金币严格封顶在 coinAllowance + 有界清波奖 (<=12)
    const coinsBefore = state.resources.coins;
    const r3 = performAction(
      state,
      'defense_claim_kills',
      { kills: [{ type: 'juggernaut', count: 50 }], waveCleared: true, waveKills: 50 },
      Date.now(),
      tmpDir
    );
    assert.equal(r3.ok, true);
    const gained = state.resources.coins - coinsBefore;
    assert.ok(gained > 0 && gained <= 26, `unexpected coin gain: ${gained}`);
    assert.equal(state.defense.coinAllowance, 0);
    assert.equal(state.defense.wave, 2);

    // 召唤巡逻波次消耗真实能量并按档位补充预算
    const r4 = performAction(
      state,
      'defense_summon_wave',
      { packId: 'patrol' },
      Date.now(),
      tmpDir
    );
    assert.equal(r4.ok, true);
    assert.equal(state.resources.tokenEnergy, 26);
    assert.equal(state.defense.threatBudget, 15);
    assert.equal(state.defense.coinAllowance, 19);

    const snap = buildViewSnapshot(state);
    assert.equal(snap.defense.plants.length, 6);
    assert.equal(snap.defense.zombies.length, 5);
    assert.equal(snap.defense.wavePacks.length, 3);
    assert.ok(snap.defense.harmonyAttackBonusPct >= 0 && snap.defense.harmonyAttackBonusPct <= 18);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
