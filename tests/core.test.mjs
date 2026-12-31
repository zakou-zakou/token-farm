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
  ensureFarmDecorState,
  performAction,
  syncAndTick,
} from '../src/core/engine.mjs';
import {
  DEFAULT_FALLBACK_PRICING,
  calculateCostUsd,
  resolveModelPricing,
} from '../src/core/pricing.mjs';
import {
  computeTurnEffectiveTokens,
  ensureTokenState,
  parseCodexJsonlLines,
} from '../src/core/telemetry.mjs';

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

test('H1: 厂商特异性模型匹配优先于泛化关键词，DeepSeek Flash 与 dsh-model 不再误判', () => {
  assert.equal(resolveModelPricing('deepseek-flash').id, 'deepseek-v3');
  assert.equal(resolveModelPricing('deepseek-v4-flash').id, 'deepseek-v3');
  assert.equal(resolveModelPricing('dsh-model').id, 'deepseek-v3');
  assert.equal(resolveModelPricing('deepseek-reasoner').id, 'deepseek-r1');
  assert.equal(resolveModelPricing('deepseek-r1').id, 'deepseek-r1');
  assert.equal(resolveModelPricing('deepseek-mini').id, 'deepseek-v3');
  assert.equal(resolveModelPricing('qwen3-flash').id, 'qwen-max');
  assert.equal(resolveModelPricing('glm-4-flash').id, 'glm-4-plus');

  assert.equal(resolveModelPricing('gemini-2.5-flash').id, 'gemini-flash');
  assert.equal(resolveModelPricing('flash').id, 'gemini-flash');
  assert.equal(resolveModelPricing('carbon').id, 'gemini-flash');
  assert.equal(resolveModelPricing('gpt-4o-mini').id, 'gpt-5-mini');
  assert.equal(resolveModelPricing('o4-mini').id, 'gpt-5-mini');
  assert.equal(resolveModelPricing('o3-pro').id, 'gpt-6-flagship');
  assert.equal(resolveModelPricing('claude-sonnet-5').id, 'claude-sonnet-5');
});

test('H1: 旧存档升级时自动按修正后的 DeepSeek 单价重算总费用与平台费用', () => {
  const state = createInitialState(1_700_000_000_000);
  state.tokens = {
    initialized: true,
    costMigratedV2: true,
    todayCostReconciledV2: true,
    dshParserFixedV31: true,
    totalInput: 100_000_000,
    totalOutput: 10_000_000,
    totalCache: 200_000_000,
    totalCostUsd: 1101.9,
    todayCostUsd: 1101.9,
    modelBreakdown: {
      'deepseek-flash': {
        platform: 'dsh',
        turns: 120,
        input: 80_000_000,
        output: 8_000_000,
        cache: 150_000_000,
        costUsd: 1066.2,
      },
      'dsh-model': {
        platform: 'dsh',
        turns: 30,
        input: 20_000_000,
        output: 2_000_000,
        cache: 50_000_000,
        costUsd: 35.7,
      },
    },
    platformBreakdown: {
      dsh: {
        turns: 150,
        input: 100_000_000,
        output: 10_000_000,
        cache: 200_000_000,
        costUsd: 1101.9,
      },
    },
    recentFeed: [
      { model: 'deepseek-flash', inTok: 1_000_000, outTok: 1_000_000, cacheTok: 0, costUsd: 4.5 },
    ],
  };

  const tk = ensureTokenState(state);
  assert.equal(tk.costMigratedV3, true);
  // DeepSeek-V3/V4/Flash rate: 0.27/1M in + 0.014/1M cache + 1.10/1M out
  // Total = 100*0.27 + 200*0.014 + 10*1.10 = 27 + 2.8 + 11 = 40.8 USD
  assert.equal(Number(tk.totalCostUsd.toFixed(2)), 40.8);
  assert.equal(Number(tk.platformBreakdown.dsh.costUsd.toFixed(2)), 40.8);
  assert.equal(tk.modelBreakdown['deepseek-flash'].pricingId, 'deepseek-v3');
  assert.equal(tk.modelBreakdown['dsh-model'].pricingId, 'deepseek-v3');
  assert.equal(Number(tk.recentFeed[0].costUsd.toFixed(2)), 1.37);
});

test('M2: Codex 专用解析器跟踪 turn_context.model，并防旧格式心跳重复与新旧双事件双算', () => {
  // 1. Old Codex rollout format: turn_context + duplicate event_msg/token_count heartbeats
  const oldLines = [
    JSON.stringify({ type: 'session_meta', payload: { id: 'sess-old-1' } }),
    JSON.stringify({ type: 'turn_context', payload: { model: 'deepseek-v4-flash' } }),
    JSON.stringify({
      type: 'event_msg',
      timestamp: '2026-12-30T10:00:01Z',
      payload: {
        type: 'token_count',
        info: {
          last_token_usage: { input_tokens: 1000, cached_input_tokens: 600, output_tokens: 200, reasoning_output_tokens: 80 },
          total_token_usage: { input_tokens: 1000, cached_input_tokens: 600, output_tokens: 200, reasoning_output_tokens: 80 },
        },
      },
    }),
    // Duplicate heartbeat with identical total_token_usage — must NOT double-count!
    JSON.stringify({
      type: 'event_msg',
      timestamp: '2026-12-30T10:00:02Z',
      payload: {
        type: 'token_count',
        info: {
          last_token_usage: { input_tokens: 1000, cached_input_tokens: 600, output_tokens: 200, reasoning_output_tokens: 80 },
          total_token_usage: { input_tokens: 1000, cached_input_tokens: 600, output_tokens: 200, reasoning_output_tokens: 80 },
        },
      },
    }),
  ];
  const r1 = parseCodexJsonlLines(oldLines, null, 'gpt-5', '2026-12-30T10:00:02Z', 'rollout1');
  assert.equal(r1.records.length, 1);
  assert.equal(r1.records[0].model, 'deepseek-v4-flash');
  assert.deepEqual(
    { inTok: r1.records[0].inTok, outTok: r1.records[0].outTok, cacheTok: r1.records[0].cacheTok },
    { inTok: 400, outTok: 200, cacheTok: 600 }
  );

  // Incremental second turn preserves lastModel across reads even before a new turn_context
  const nextTurn = [
    JSON.stringify({
      type: 'event_msg',
      timestamp: '2026-12-30T10:00:10Z',
      payload: {
        type: 'token_count',
        info: {
          last_token_usage: { input_tokens: 500, cached_input_tokens: 100, output_tokens: 150 },
          total_token_usage: { input_tokens: 1500, cached_input_tokens: 700, output_tokens: 350 },
        },
      },
    }),
  ];
  const r2 = parseCodexJsonlLines(nextTurn, r1.nextState, 'gpt-5', '2026-12-30T10:00:10Z', 'rollout1');
  assert.equal(r2.records.length, 1);
  assert.equal(r2.records[0].model, 'deepseek-v4-flash');
  assert.deepEqual(
    { inTok: r2.records[0].inTok, outTok: r2.records[0].outTok, cacheTok: r2.records[0].cacheTok },
    { inTok: 400, outTok: 150, cacheTok: 100 }
  );

  // 2. New Codex rollout format emitting BOTH token_usage_record and event_msg/token_count for one turn
  const dualLines = [
    JSON.stringify({ type: 'turn_context', payload: { model: 'deepseek-v4-flash' } }),
    JSON.stringify({
      type: 'token_usage_record',
      timestamp: '2026-12-30T10:05:00Z',
      payload: {
        usage: { input_tokens: 2000, cached_input_tokens: 1200, output_tokens: 300 },
      },
    }),
    JSON.stringify({
      type: 'event_msg',
      timestamp: '2026-12-30T10:05:01Z',
      payload: {
        type: 'token_count',
        info: {
          last_token_usage: { input_tokens: 2000, cached_input_tokens: 1200, output_tokens: 300 },
          total_token_usage: { input_tokens: 2000, cached_input_tokens: 1200, output_tokens: 300 },
        },
      },
    }),
  ];
  const rDual = parseCodexJsonlLines(dualLines, null, 'gpt-5', '2026-12-30T10:05:01Z', 'rollout2');
  assert.equal(rDual.records.length, 1, 'Dual token_usage_record + token_count must not double-count');
  assert.equal(rDual.records[0].model, 'deepseek-v4-flash');
  assert.deepEqual(
    { inTok: rDual.records[0].inTok, outTok: rDual.records[0].outTok, cacheTok: rDual.records[0].cacheTok },
    { inTok: 800, outTok: 300, cacheTok: 1200 }
  );
});

test('2.5D 农场双轨装扮：兼容旧存档自动摆景，支持买摆件、自由移动互换、收纳与场景换装', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-decor-25d-'));
  try {
    const now = 1_700_000_000_000;
    const state = createInitialState(now);
    // Simulate legacy pre-2.5D save with owned decorations but no farmStyle
    delete state.farmStyle;
    state.decorations = ['scarecrow', 'bridge'];
    state.resources.coins = 800;

    const migrated = ensureFarmDecorState(state);
    assert.equal(migrated.equipped.house, 'cottage');
    assert.equal(migrated.equipped.fence, 'wood');
    assert.equal(migrated.equipped.backdrop, 'meadow');
    assert.equal(migrated.equipped.well, 'wooden');
    assert.equal(migrated.placedDecors.field_left, 'scarecrow');
    assert.equal(migrated.placedDecors.pond_bridge, 'bridge');

    // Buy a new courtyard prop -> auto-placed into its default spot
    const buyDog = performAction(state, 'buy_decor', { decorId: 'doghouse' }, now + 1000, tmpDir);
    assert.equal(buyDog.ok, true);
    assert.equal(state.farmStyle.placedDecors.yard_mid_l, 'doghouse');
    assert.equal(state.resources.coins, 800 - 155);

    // Move doghouse to field_left -> swaps cleanly with scarecrow
    const swapRes = performAction(
      state,
      'place_decor',
      { decorId: 'doghouse', spotId: 'field_left' },
      now + 2000,
      tmpDir
    );
    assert.equal(swapRes.ok, true);
    assert.equal(state.farmStyle.placedDecors.field_left, 'doghouse');
    assert.equal(state.farmStyle.placedDecors.yard_mid_l, 'scarecrow');

    // Zone guard: yard prop cannot go onto pond_bridge, and bridge cannot move onto yard spot
    const badYardOnPond = performAction(
      state,
      'place_decor',
      { decorId: 'doghouse', spotId: 'pond_bridge' },
      now + 2500,
      tmpDir
    );
    assert.equal(badYardOnPond.ok, false);
    const badBridgeOnYard = performAction(
      state,
      'place_decor',
      { decorId: 'bridge', spotId: 'gate_left' },
      now + 2600,
      tmpDir
    );
    assert.equal(badBridgeOnYard.ok, false);

    // Stow scarecrow back into inventory, then auto-arrange restores all owned props
    const stowRes = performAction(state, 'remove_decor', { decorId: 'scarecrow' }, now + 3000, tmpDir);
    assert.equal(stowRes.ok, true);
    assert.equal(state.farmStyle.placedDecors.yard_mid_l, undefined);

    const arrangeRes = performAction(state, 'auto_arrange_decors', {}, now + 3500, tmpDir);
    assert.equal(arrangeRes.ok, true);
    const placedIds = new Set(Object.values(state.farmStyle.placedDecors));
    assert.deepEqual(placedIds, new Set(['scarecrow', 'bridge', 'doghouse']));

    // Track 1: Whole-scene skins purchase & equip
    const equipUnowned = performAction(
      state,
      'equip_skin',
      { slot: 'house', skinId: 'redbrick' },
      now + 4000,
      tmpDir
    );
    assert.equal(equipUnowned.ok, false);

    const buyHouse = performAction(
      state,
      'buy_skin',
      { slot: 'house', skinId: 'redbrick' },
      now + 4500,
      tmpDir
    );
    assert.equal(buyHouse.ok, true);
    assert.equal(state.farmStyle.equipped.house, 'redbrick');
    assert.equal(state.resources.coins, 800 - 155 - 150);

    const switchBack = performAction(
      state,
      'equip_skin',
      { slot: 'house', skinId: 'cottage' },
      now + 5000,
      tmpDir
    );
    assert.equal(switchBack.ok, true);
    assert.equal(state.farmStyle.equipped.house, 'cottage');

    const snap = buildViewSnapshot(state, now + 5500);
    assert.equal(snap.decorations.length, 12);
    assert.equal(snap.farmStyle.slots.length, 4);
    assert.equal(snap.farmStyle.spots.length, 15);
    assert.equal(snap.farmStyle.equipped.house, 'cottage');
    assert.equal(snap.decorations.find((d) => d.id === 'doghouse')?.placedSpot, 'yard_mid_l');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
