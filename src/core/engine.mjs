// Core simulation engine & action processor for Token Farm & Pond
// Zero numerical inflation, balanced plot/seed/fish growth, live multi-AIGC thinking boost,
// USD 1M-token pricing telemetry, and zero Unicode emojis.

import fs from 'node:fs';
import path from 'node:path';
import {
  MAX_LEVEL,
  MAX_PLOTS,
  MAX_POND_SLOTS,
  PLOT_SPEED_BONUS,
  PLOT_QUALITY_BONUS,
  PLOT_MOISTURE_SAVE,
  SPECIES_VALUE_MULT,
  PLOT_UNLOCK_COSTS,
  POND_UNLOCK_COSTS,
  TANK_LEVELS,
  WATER_PACKS,
  COIN_WATER_PACK,
  CROPS,
  CROP_IDS,
  FISH,
  FISH_IDS,
  WEATHERS,
  WEATHER_IDS,
  DECORATIONS,
  FARM_SKIN_SLOTS,
  FARM_SKIN_SLOT_LABELS,
  FARM_SKINS,
  DEFAULT_FARM_EQUIPPED,
  DEFAULT_OWNED_SKINS,
  FARM_DECOR_SPOTS,
  isDecorCompatibleWithSpot,
  WILD_CATCHES,
  SLACK_QUOTES,
  DEFENSE_PLANTS,
  DEFENSE_PLANT_IDS,
  DEFENSE_ZOMBIES,
  DEFENSE_ZOMBIE_IDS,
  DEFENSE_WAVE_PACKS,
  clamp,
  getXpReq,
  addBoundedXp,
} from './catalog.mjs';
import {
  syncAllAigcTokens,
  ingestManualUsage,
  recomputeAllModelCosts,
  ensureTokenState,
  buildPricingTableView,
  AIGC_PLATFORMS,
  EFFECTIVE_TOKENS_PER_CREDIT,
  PER_TURN_SOFT_CAP,
  THINKING_BOOST_MULT,
} from './telemetry.mjs';
import { resolveModelPricing } from './pricing.mjs';

const WEATHER_INTERVAL_MS = 8 * 60 * 1000;
const MARKET_INTERVAL_MS = 10 * 60 * 1000;
const PUMP_COOLDOWN_MS = 25 * 1000;
const TEND_COOLDOWN_MS = 90 * 1000;
const RIPPLE_DURATION_MS = 45 * 1000;

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function createInitialState(now = Date.now()) {
  const plots = [];
  for (let i = 1; i <= MAX_PLOTS; i++) {
    plots.push({
      id: i,
      unlocked: i <= 3,
      level: 1,
      xp: 0,
      moisture: i <= 3 ? 80 : 0,
      cropId: null,
      progressSec: 0,
      growNeedSec: 0,
      lastCropId: null,
      streakSame: 0,
      soilFreshness: 100,
      event: null,
      lastTendAt: 0,
    });
  }

  const pondSlots = [];
  for (let i = 1; i <= MAX_POND_SLOTS; i++) {
    pondSlots.push({
      id: i,
      unlocked: i <= 2,
      fishId: null,
      progressSec: 0,
      growNeedSec: 0,
      fedBoostSec: 0,
    });
  }

  const seedMastery = {};
  const seedsInv = {};
  const produceInv = {};
  for (const id of CROP_IDS) {
    seedMastery[id] = { level: 1, xp: 0, harvested: 0 };
    seedsInv[id] = 0;
    produceInv[id] = { normal: 0, fine: 0, golden: 0 };
  }
  seedsInv.bokchoy = 2;
  seedsInv.radish = 2;
  seedsInv.rice = 1;
  seedsInv.strawberry = 1;

  const fishMastery = {};
  const fryInv = {};
  const fishInv = {};
  for (const id of FISH_IDS) {
    fishMastery[id] = { level: 1, xp: 0, harvested: 0 };
    fryInv[id] = 0;
    fishInv[id] = { normal: 0, fine: 0, golden: 0 };
  }
  fryInv.shrimp = 1;
  fryInv.crucian = 1;

  const marketPrices = {};
  const soldRecent = {};
  for (const id of [...CROP_IDS, ...FISH_IDS]) {
    marketPrices[id] = Number((0.96 + Math.random() * 0.14).toFixed(2));
    soldRecent[id] = 0;
  }

  const state = {
    version: 1,
    createdAt: now,
    lastTickAt: now,
    resources: {
      tokenEnergy: 0,
      water: 14,
      tankLevel: 1,
      coins: 55,
      bugs: 2,
      pondWater: 2,
    },
    plots,
    pond: {
      oxygen: 90,
      slots: pondSlots,
      wildRipple: {
        id: `rip_${now}`,
        spawnedAt: now,
        expiresAt: now + RIPPLE_DURATION_MS,
        zoneStart: 0.35,
        zoneWidth: 0.24,
      },
      nextRippleAt: now + 60 * 1000,
    },
    seedMastery,
    fishMastery,
    inventory: {
      seeds: seedsInv,
      fry: fryInv,
      produce: produceInv,
      fishCaught: fishInv,
      wildCollection: {},
    },
    market: {
      prices: marketPrices,
      soldRecent,
      nextShiftAt: now + MARKET_INTERVAL_MS,
    },
    weather: {
      current: 'sunny',
      nextChangeAt: now + WEATHER_INTERVAL_MS,
    },
    orders: [],
    decorations: [],
    farmStyle: {
      ownedSkins: [...DEFAULT_OWNED_SKINS],
      equipped: { ...DEFAULT_FARM_EQUIPPED },
      placedDecors: {},
      migratedV34: true,
    },
    well: {
      lastPumpAt: 0,
    },
    stats: {
      totalHarvests: 0,
      totalFishHarvests: 0,
      totalOrders: 0,
      totalWildCatches: 0,
      totalRotations: 0,
    },
    defense: {
      wave: 1,
      bestWave: 0,
      threatBudget: 0,
      sessionTokensSpent: 0,
      coinAllowance: 0,
      totalKills: 0,
      totalWavesCleared: 0,
      totalCoinsEarned: 0,
      totalTokensSpent: 0,
      killsByType: {},
      plantCounts: {},
    },
    tokens: null,
    log: [
      {
        at: now,
        tag: 'leaf',
        text: '欢迎来到摸鱼田园！AI 思考加速与多平台 Token 监测已就绪。',
      },
    ],
  };

  state.orders = [
    generateBalancedOrder(state, now, 1),
    generateBalancedOrder(state, now, 2),
    generateBalancedOrder(state, now, 3),
  ];

  return state;
}

function pushLog(state, tag, text, now = Date.now()) {
  if (!Array.isArray(state.log)) state.log = [];
  state.log.unshift({ at: now, tag, text });
  if (state.log.length > 24) state.log.length = 24;
}

export function ensureFarmDecorState(state) {
  if (!Array.isArray(state.decorations)) state.decorations = [];
  const validDecorIds = new Set(DECORATIONS.map((d) => d.id));
  state.decorations = [...new Set(state.decorations.filter((id) => validDecorIds.has(id)))];

  const isFirstMigration = !state.farmStyle || typeof state.farmStyle !== 'object';
  if (isFirstMigration) {
    state.farmStyle = {
      ownedSkins: [...DEFAULT_OWNED_SKINS],
      equipped: { ...DEFAULT_FARM_EQUIPPED },
      placedDecors: {},
      migratedV34: false,
    };
  }
  const fsState = state.farmStyle;
  if (!Array.isArray(fsState.ownedSkins)) fsState.ownedSkins = [...DEFAULT_OWNED_SKINS];
  const ownedSet = new Set(fsState.ownedSkins);
  for (const defKey of DEFAULT_OWNED_SKINS) ownedSet.add(defKey);
  fsState.ownedSkins = [...ownedSet];

  if (!fsState.equipped || typeof fsState.equipped !== 'object') {
    fsState.equipped = { ...DEFAULT_FARM_EQUIPPED };
  }
  for (const slot of FARM_SKIN_SLOTS) {
    const cur = fsState.equipped[slot];
    const valid = (FARM_SKINS[slot] || []).some((s) => s.id === cur);
    if (!valid || !ownedSet.has(`${slot}:${cur}`)) {
      fsState.equipped[slot] = DEFAULT_FARM_EQUIPPED[slot];
    }
  }

  if (!fsState.placedDecors || typeof fsState.placedDecors !== 'object') {
    fsState.placedDecors = {};
  }

  // Clean invalid or duplicate placements
  const spotMap = new Map(FARM_DECOR_SPOTS.map((s) => [s.id, s]));
  const decorMap = new Map(DECORATIONS.map((d) => [d.id, d]));
  const seenDecors = new Set();
  for (const [spotId, decorId] of Object.entries(fsState.placedDecors)) {
    const spot = spotMap.get(spotId);
    const decor = decorMap.get(decorId);
    if (
      !spot ||
      !decor ||
      !state.decorations.includes(decorId) ||
      !isDecorCompatibleWithSpot(decor, spot) ||
      seenDecors.has(decorId)
    ) {
      delete fsState.placedDecors[spotId];
    } else {
      seenDecors.add(decorId);
    }
  }

  // Seamless one-time migration: place already-owned legacy decorations into scenic spots
  if (!fsState.migratedV34) {
    for (const decorId of state.decorations) {
      if (seenDecors.has(decorId)) continue;
      const decor = decorMap.get(decorId);
      if (!decor) continue;
      const targetSpot = findAvailableSpotForDecor(fsState.placedDecors, decor);
      if (targetSpot) {
        fsState.placedDecors[targetSpot.id] = decorId;
        seenDecors.add(decorId);
      }
    }
    fsState.migratedV34 = true;
  }

  return fsState;
}

function findAvailableSpotForDecor(placedDecors, decor) {
  if (!decor) return null;
  if (decor.defaultSpot) {
    const preferred = FARM_DECOR_SPOTS.find((s) => s.id === decor.defaultSpot);
    if (preferred && !placedDecors[preferred.id] && isDecorCompatibleWithSpot(decor, preferred)) {
      return preferred;
    }
  }
  return FARM_DECOR_SPOTS.find(
    (s) => !placedDecors[s.id] && isDecorCompatibleWithSpot(decor, s)
  ) || null;
}

export function ensureDefenseState(state) {
  if (!state.defense || typeof state.defense !== 'object') {
    state.defense = {};
  }
  const d = state.defense;
  if (!Number.isFinite(d.wave) || d.wave < 1) d.wave = 1;
  if (!Number.isFinite(d.bestWave) || d.bestWave < 0) d.bestWave = 0;
  if (!Number.isFinite(d.threatBudget) || d.threatBudget < 0) d.threatBudget = 0;
  if (!Number.isFinite(d.sessionTokensSpent) || d.sessionTokensSpent < 0) d.sessionTokensSpent = 0;
  if (!Number.isFinite(d.coinAllowance) || d.coinAllowance < 0) d.coinAllowance = 0;
  if (!Number.isFinite(d.totalKills) || d.totalKills < 0) d.totalKills = 0;
  if (!Number.isFinite(d.totalWavesCleared) || d.totalWavesCleared < 0) d.totalWavesCleared = 0;
  if (!Number.isFinite(d.totalCoinsEarned) || d.totalCoinsEarned < 0) d.totalCoinsEarned = 0;
  if (!Number.isFinite(d.totalTokensSpent) || d.totalTokensSpent < 0) d.totalTokensSpent = 0;
  if (!d.killsByType || typeof d.killsByType !== 'object') d.killsByType = {};
  if (!d.plantCounts || typeof d.plantCounts !== 'object') d.plantCounts = {};
  return d;
}

export function getTankCap(state) {
  const lv = clamp(state.resources.tankLevel || 1, 1, TANK_LEVELS.length);
  return TANK_LEVELS[lv - 1].cap;
}

export function computeHarmony(state) {
  const unlockedPlots = state.plots.filter((p) => p.unlocked);
  const plotLvs = unlockedPlots.map((p) => p.level);
  const avgPlotLv = plotLvs.reduce((a, b) => a + b, 0) / Math.max(1, plotLvs.length);
  const minPlotLv = Math.min(...plotLvs);
  const maxPlotLv = Math.max(...plotLvs);
  const plotSpread = maxPlotLv - minPlotLv;
  const plotBalancePct = clamp(Math.round(100 - Math.max(0, plotSpread - 0.5) * 18), 35, 100);
  const plotAuraActive = plotBalancePct >= 80;

  const seedLvs = CROP_IDS.map((id) => state.seedMastery[id]?.level || 1);
  const avgSeedLv = seedLvs.reduce((a, b) => a + b, 0) / seedLvs.length;
  const minSeedLv = Math.min(...seedLvs);
  const maxSeedLv = Math.max(...seedLvs);
  const seedSpread = maxSeedLv - minSeedLv;
  const seedBalancePct = clamp(Math.round(100 - Math.max(0, seedSpread - 0.5) * 15), 35, 100);

  const fishLvs = FISH_IDS.map((id) => state.fishMastery[id]?.level || 1);
  const avgFishLv = fishLvs.reduce((a, b) => a + b, 0) / fishLvs.length;
  const minFishLv = Math.min(...fishLvs);
  const maxFishLv = Math.max(...fishLvs);
  const fishSpread = maxFishLv - minFishLv;
  const fishBalancePct = clamp(Math.round(100 - Math.max(0, fishSpread - 0.5) * 15), 35, 100);

  const speciesBalancePct = Math.round(seedBalancePct * 0.6 + fishBalancePct * 0.4);
  const speciesAuraActive = speciesBalancePct >= 75;

  const plotXpMult = plotAuraActive ? 1.12 : 1.0;
  const speciesXpMult = speciesAuraActive ? 1.12 : 1.0;
  const sellCoinMult = speciesAuraActive ? 1.08 : 1.0;
  const minPlotGoldenBonus = Math.min(0.15, (minPlotLv - 1) * 0.015);
  const harmonyQualityBonus = (plotAuraActive ? 0.08 : 0) + minPlotGoldenBonus;

  const laggingPlotIds = unlockedPlots
    .filter((p) => p.level < avgPlotLv - 0.15)
    .map((p) => p.id);
  const laggingCropIds = CROP_IDS.filter(
    (id) => (state.seedMastery[id]?.level || 1) < avgSeedLv - 0.15
  );
  const laggingFishIds = FISH_IDS.filter(
    (id) => (state.fishMastery[id]?.level || 1) < avgFishLv - 0.15
  );

  return {
    avgPlotLv: Number(avgPlotLv.toFixed(2)),
    minPlotLv,
    maxPlotLv,
    plotBalancePct,
    plotAuraActive,
    avgSeedLv: Number(avgSeedLv.toFixed(2)),
    minSeedLv,
    maxSeedLv,
    seedBalancePct,
    avgFishLv: Number(avgFishLv.toFixed(2)),
    minFishLv,
    maxFishLv,
    fishBalancePct,
    speciesBalancePct,
    speciesAuraActive,
    plotXpMult,
    speciesXpMult,
    sellCoinMult,
    harmonyQualityBonus,
    laggingPlotIds,
    laggingCropIds,
    laggingFishIds,
  };
}

function generateBalancedOrder(state, now = Date.now(), slotNum = 1) {
  const sortedCrops = [...CROP_IDS].sort((a, b) => {
    const la = (state.seedMastery[a]?.level || 1) + Math.random() * 1.4;
    const lb = (state.seedMastery[b]?.level || 1) + Math.random() * 1.4;
    return la - lb;
  });
  const sortedFish = [...FISH_IDS].sort((a, b) => {
    const la = (state.fishMastery[a]?.level || 1) + Math.random() * 1.4;
    const lb = (state.fishMastery[b]?.level || 1) + Math.random() * 1.4;
    return la - lb;
  });

  const titles = [
    '茶水间小食篮',
    '午休鲜蔬盒',
    '鱼米小馆采购',
    '邻居顺手拼单',
    '周末农夫市集',
    '工位养生补给',
  ];

  const items = [];
  if (slotNum === 1) {
    items.push({ kind: 'crop', id: sortedCrops[0], qty: 2 });
    items.push({ kind: 'crop', id: sortedCrops[1], qty: 1 });
  } else if (slotNum === 2) {
    items.push({ kind: 'crop', id: sortedCrops[0], qty: 1 });
    items.push({ kind: 'fish', id: sortedFish[0], qty: 1 });
  } else {
    items.push({ kind: 'crop', id: sortedCrops[1], qty: 1 });
    items.push({ kind: 'crop', id: sortedCrops[2], qty: 1 });
    items.push({ kind: 'fish', id: sortedFish[1], qty: 1 });
  }

  let baseTotal = 0;
  for (const it of items) {
    const def = it.kind === 'crop' ? CROPS[it.id] : FISH[it.id];
    baseTotal += def.baseSell * it.qty;
  }

  const rewardCoins = Math.round(baseTotal * 1.22);
  const rewardXp = Math.round(10 + items.length * 4);
  const bonusWater = slotNum === 3 ? 2 : 1;

  return {
    id: `ord_${now}_${slotNum}_${Math.floor(Math.random() * 1000)}`,
    title: pickRandom(titles),
    items,
    rewardCoins,
    rewardXp,
    bonusWater,
  };
}

function shiftMarket(state, now) {
  for (const id of [...CROP_IDS, ...FISH_IDS]) {
    const cur = state.market.prices[id] || 1.0;
    const recent = state.market.soldRecent[id] || 0;
    const drift = recent >= 3 ? -0.09 : recent === 0 ? +0.06 : -0.01;
    const jitter = (Math.random() - 0.5) * 0.1;
    const next = clamp(Number((cur + drift + jitter).toFixed(2)), 0.85, 1.20);
    state.market.prices[id] = next;
    state.market.soldRecent[id] = Math.max(0, Math.floor(recent * 0.4));
  }
  state.market.nextShiftAt = now + MARKET_INTERVAL_MS;
}

function triggerCloudRain(state, now) {
  const cap = getTankCap(state);
  for (const p of state.plots) {
    if (p.unlocked) p.moisture = 100;
  }
  state.pond.oxygen = clamp((state.pond.oxygen || 80) + 25, 0, 100);
  state.resources.water = Math.min(cap, state.resources.water + 6);
  state.weather.current = 'rainbow';
  state.weather.nextChangeAt = now + WEATHER_INTERVAL_MS;
  pushLog(state, 'rain', '高消耗对话蓄满灵云，一场甘露雨洒满农田并挂起彩虹（+6 水）', now);
}

export function advanceSimulation(state, now = Date.now()) {
  const prev = state.lastTickAt || now;
  const elapsedSec = clamp((now - prev) / 1000, 0, 12 * 3600);
  state.lastTickAt = now;

  const tk = ensureTokenState(state);
  const thinkingActive = Boolean(tk.thinking?.active);
  const thinkingMult = thinkingActive ? THINKING_BOOST_MULT : 1.0;
  if (thinkingActive && elapsedSec > 0) {
    tk.thinking.totalBoostSec = Math.round((tk.thinking.totalBoostSec || 0) + Math.min(elapsedSec, 60));
  }

  // 1. Weather cycle
  if (now >= (state.weather.nextChangeAt || 0)) {
    const weights = ['sunny', 'sunny', 'cloudy', 'cloudy', 'rainy', 'rainy', 'rainbow'];
    let nextW = pickRandom(weights);
    if (nextW === state.weather.current) nextW = pickRandom(WEATHER_IDS);
    state.weather.current = nextW;
    state.weather.nextChangeAt = now + WEATHER_INTERVAL_MS;
  }
  const weatherDef = WEATHERS[state.weather.current] || WEATHERS.sunny;

  // 2. Market breeze
  if (now >= (state.market.nextShiftAt || 0)) {
    shiftMarket(state, now);
  }

  // 3. Active pond ecological perks
  const activeFishIds = new Set(
    state.pond.slots.filter((s) => s.unlocked && s.fishId).map((s) => s.fishId)
  );
  const hasShrimp = activeFishIds.has('shrimp');
  const hasPuffer = activeFishIds.has('puffer');
  const hasTurtle = activeFishIds.has('turtle');

  // 4. Advance plots
  const elapsedMin = elapsedSec / 60;
  for (const plot of state.plots) {
    if (!plot.unlocked) continue;

    const moistureSave = PLOT_MOISTURE_SAVE[plot.level] || 0;
    const turtleSave = hasTurtle ? 0.15 : 0;
    const cropDef = plot.cropId ? CROPS[plot.cropId] : null;
    const cornSave =
      cropDef && cropDef.id === 'corn' && (state.seedMastery.corn?.level || 1) >= 6 ? 0.15 : 0;

    const baseEvapPerMin = cropDef ? 2.6 + cropDef.waterUse * 0.9 : 1.0;
    const evapPerMin =
      baseEvapPerMin *
      weatherDef.evapMult *
      Math.max(0.45, 1 - moistureSave - turtleSave - cornSave);

    const netMoistureDelta = (weatherDef.autoWaterPerMin - evapPerMin) * elapsedMin;
    plot.moisture = clamp(Number((plot.moisture + netMoistureDelta).toFixed(1)), 0, 100);

    if (cropDef && plot.progressSec < plot.growNeedSec) {
      const seedLv = state.seedMastery[cropDef.id]?.level || 1;
      let speedMult = (1 + (PLOT_SPEED_BONUS[plot.level] || 0)) * thinkingMult;

      if (plot.moisture < 12) {
        const dryFloor = cropDef.id === 'bokchoy' && seedLv >= 3 ? 0.55 : 0.35;
        speedMult *= dryFloor;
      } else if (plot.moisture < 35) {
        speedMult *= 0.72;
      }

      if (weatherDef.id === 'sunny' && (cropDef.id === 'tomato' || cropDef.id === 'corn')) {
        speedMult *= 1.15;
      } else if (weatherDef.id === 'rainy' && (cropDef.id === 'rice' || cropDef.id === 'lotus')) {
        speedMult *= cropDef.id === 'rice' && seedLv >= 6 ? 1.27 : 1.15;
      } else if (weatherDef.id === 'cloudy' && (cropDef.id === 'bokchoy' || cropDef.id === 'tea')) {
        speedMult *= 1.12;
      }
      if (cropDef.id === 'tea' && seedLv >= 3 && (weatherDef.id === 'cloudy' || weatherDef.id === 'rainy')) {
        speedMult *= 1.15;
      }

      if (plot.event && plot.event.type === 'weed') {
        speedMult *= 0.88;
      }

      plot.progressSec = Math.min(plot.growNeedSec, plot.progressSec + elapsedSec * speedMult);
    }

    const activeEvents = state.plots.filter((p) => p.unlocked && p.event).length;
    if (!plot.event && activeEvents < 2 && elapsedSec >= 4) {
      const chance = Math.min(0.18, elapsedSec * 0.0022);
      if (Math.random() < chance) {
        const evType = pickRandom(['ladybug', 'weed', 'dew']);
        plot.event = { type: evType, spawnedAt: now };
      }
    }
  }

  // 5. Advance pond oxygen & fish
  const turtleNoDrain = (state.fishMastery.turtle?.level || 1) >= 6;
  const oxyDrainingCount = state.pond.slots.filter(
    (s) => s.unlocked && s.fishId && !(s.fishId === 'turtle' && turtleNoDrain)
  ).length;
  const oxyDecayPerMin =
    oxyDrainingCount === 0 ? 0.4 : (1.1 + oxyDrainingCount * 0.55) * (hasShrimp ? 0.8 : 1.0);
  const rainOxyRegen = weatherDef.id === 'rainy' ? 2.0 : 0;
  state.pond.oxygen = clamp(
    Number((state.pond.oxygen + (rainOxyRegen - oxyDecayPerMin) * elapsedMin).toFixed(1)),
    15,
    100
  );

  for (const slot of state.pond.slots) {
    if (!slot.unlocked || !slot.fishId) continue;
    const fDef = FISH[slot.fishId];
    if (!fDef) continue;
    const fLv = state.fishMastery[slot.fishId]?.level || 1;
    if (slot.progressSec < slot.growNeedSec) {
      let speed = thinkingMult;
      if (state.pond.oxygen < 35) {
        speed *= slot.fishId === 'crucian' && fLv >= 3 ? 0.78 : 0.55;
      } else if (state.pond.oxygen >= 75) {
        speed *= 1.08;
      }
      if (weatherDef.id === 'rainbow' && slot.fishId === 'koi' && fLv >= 6) {
        speed *= 1.2;
      }
      if (slot.fedBoostSec > 0) {
        const boostedPart = Math.min(elapsedSec, slot.fedBoostSec);
        slot.fedBoostSec = Math.max(0, slot.fedBoostSec - elapsedSec);
        const normalPart = elapsedSec - boostedPart;
        slot.progressSec = Math.min(
          slot.growNeedSec,
          slot.progressSec + boostedPart * speed * 1.25 + normalPart * speed
        );
      } else {
        slot.progressSec = Math.min(slot.growNeedSec, slot.progressSec + elapsedSec * speed);
      }
    }
  }

  // 6. Wild fishing ripple timer
  if (state.pond.wildRipple && now > state.pond.wildRipple.expiresAt) {
    state.pond.wildRipple = null;
  }
  if (!state.pond.wildRipple && now >= (state.pond.nextRippleAt || 0)) {
    const zoneWidth = weatherDef.id === 'rainbow' ? 0.28 : 0.22;
    const zoneStart = Number((0.18 + Math.random() * (0.64 - zoneWidth)).toFixed(2));
    state.pond.wildRipple = {
      id: `rip_${now}`,
      spawnedAt: now,
      expiresAt: now + RIPPLE_DURATION_MS,
      zoneStart,
      zoneWidth,
    };
    const nextDelaySec = hasPuffer ? 48 : 62;
    state.pond.nextRippleAt = now + (nextDelaySec + Math.floor(Math.random() * 25)) * 1000;
  }
}

export function syncAndTick(state, dataDir = '', now = Date.now()) {
  const tokenSync = syncAllAigcTokens(state, dataDir, now);
  if (tokenSync.rainTriggered) {
    triggerCloudRain(state, now);
  } else if (tokenSync.isFirstInit && tokenSync.creditsGained > 0) {
    pushLog(
      state,
      'bolt',
      `已关联本地 AIGC 日志，初始启动能量 +${tokenSync.creditsGained} 能量。`,
      now
    );
  } else if (!tokenSync.isFirstInit && tokenSync.creditsGained > 0) {
    pushLog(
      state,
      'bolt',
      `同步 ${tokenSync.newTurns} 轮新 AI 消耗，获得 +${tokenSync.creditsGained} 灵露能量。`,
      now
    );
  }
  advanceSimulation(state, now);
  return tokenSync;
}

function rollQuality(baseChance, goldenShare = 0.25) {
  const totalSpecial = clamp(baseChance, 0.05, 0.62);
  const r = Math.random();
  if (r < totalSpecial * goldenShare) return 'golden';
  if (r < totalSpecial) return 'fine';
  return 'normal';
}

export function qualityMultiplier(q) {
  if (q === 'golden') return 1.45;
  if (q === 'fine') return 1.20;
  return 1.0;
}

export function computeUnitSellPrice(state, kind, id, quality, harmony) {
  const def = kind === 'fish' ? FISH[id] : CROPS[id];
  const mastery = kind === 'fish' ? state.fishMastery[id] : state.seedMastery[id];
  const lv = mastery?.level || 1;
  const speciesMult = SPECIES_VALUE_MULT[lv] || 1.0;
  const marketMult = state.market.prices[id] || 1.0;
  let traitMult = 1.0;
  if (
    kind === 'crop' &&
    id === 'strawberry' &&
    lv >= 6 &&
    (state.weather.current === 'sunny' || state.weather.current === 'rainbow')
  ) {
    traitMult += 0.10;
  }
  if (kind === 'crop' && id === 'tomato' && lv >= 9) {
    traitMult += 0.08;
  }
  if (kind === 'fish' && id === 'crab' && lv >= 6 && (quality === 'fine' || quality === 'golden')) {
    traitMult += 0.06;
  }
  return Math.max(
    1,
    Math.round(def.baseSell * speciesMult * qualityMultiplier(quality) * marketMult * harmony.sellCoinMult * traitMult)
  );
}

function computeCropQualityChance(state, plot, cropDef, harmony) {
  const seedLv = state.seedMastery[cropDef.id]?.level || 1;
  const weatherDef = WEATHERS[state.weather.current] || WEATHERS.sunny;
  const hasKoi = state.pond.slots.some((s) => s.unlocked && s.fishId === 'koi');

  let chance = 0.12 + (PLOT_QUALITY_BONUS[plot.level] || 0) + weatherDef.qualityBonus + harmony.harmonyQualityBonus;
  if (cropDef.id === 'strawberry') chance += 0.08;
  if (cropDef.id === 'bokchoy' && seedLv >= 9) chance += 0.10;
  if (cropDef.id === 'corn' && seedLv >= 9) chance += 0.12;
  if (cropDef.id === 'tea' && seedLv >= 9) chance += 0.12;
  if (hasKoi) chance += 0.05;
  if (plot.soilFreshness < 100) chance -= 0.05;
  return clamp(chance, 0.08, 0.62);
}

export function performAction(state, action, payload = {}, now = Date.now(), dataDir = '') {
  syncAndTick(state, dataDir, now);
  const harmony = computeHarmony(state);
  const tankCap = getTankCap(state);

  const fail = (msg) => ({ ok: false, message: msg });
  const ok = (msg, extra = {}) => ({ ok: true, message: msg, ...extra });

  switch (action) {
    case 'toggle_thinking_relay': {
      const tk = ensureTokenState(state);
      const enable = payload.enable !== undefined ? Boolean(payload.enable) : (tk.thinking.manualUntil || 0) <= now;
      if (enable) {
        const durMin = clamp(Number(payload.minutes) || 3, 1, 15);
        tk.thinking.manualPlatform = String(payload.platform || 'cursor');
        tk.thinking.manualModel = String(payload.model || 'claude-sonnet-5');
        tk.thinking.manualUntil = now + durMin * 60 * 1000;
        tk.thinking.active = true;
        tk.thinking.source = tk.thinking.manualPlatform;
        tk.thinking.model = tk.thinking.manualModel;
        pushLog(state, 'brain', `已开启外部工作 AI 思考联机（${tk.thinking.manualPlatform} · ${durMin} 分钟 1.50x 加速）`, now);
        return ok(`思考加速已启动：作物与鱼苗进入 1.50x 生长共振（持续 ${durMin} 分钟）`);
      }
      tk.thinking.manualUntil = 0;
      const autoActive = tk.thinking.lastActiveAt > 0 && now - tk.thinking.lastActiveAt <= 50000;
      tk.thinking.active = autoActive;
      return ok('已关闭手动外部思考联机（本地日志仍保持自动侦测）');
    }

    case 'log_external_usage': {
      const inputTokens = clamp(Math.floor(Number(payload.inputTokens) || 0), 0, 5_000_000);
      const outputTokens = clamp(Math.floor(Number(payload.outputTokens) || 0), 0, 2_000_000);
      const cacheTokens = clamp(Math.floor(Number(payload.cacheTokens) || 0), 0, 10_000_000);
      if (inputTokens + outputTokens + cacheTokens <= 0) {
        return fail('请填写至少一项大于 0 的 Token 数量');
      }
      const platform = String(payload.platform || 'deepseek');
      const model = String(payload.model || 'deepseek-r1');
      const res = ingestManualUsage(
        state,
        { platform, model, inputTokens, outputTokens, cacheTokens, activateThinking: true },
        now
      );
      if (res.rainTriggered) triggerCloudRain(state, now);
      pushLog(
        state,
        'plug',
        `录入 ${platform} (${model}) ${inputTokens + outputTokens + cacheTokens} tok，折算 $${res.costUsd.toFixed(4)}，获得 +${res.creditsGained} 能量`,
        now
      );
      return ok(`已记账 ${platform} 用量：+$${res.costUsd.toFixed(4)} 估算成本，转化 +${res.creditsGained} 能量，并激活 90 秒 1.50x 思考加速`);
    }

    case 'update_model_pricing': {
      const tk = ensureTokenState(state);
      const modelId = String(payload.modelId || '').trim();
      if (!modelId) return fail('缺少模型标识');
      const inputPer1M = clamp(Number(payload.inputPer1M), 0, 500);
      const cachePer1M = clamp(Number(payload.cachePer1M), 0, 500);
      const outputPer1M = clamp(Number(payload.outputPer1M), 0, 500);
      if ([inputPer1M, cachePer1M, outputPer1M].some((v) => Number.isNaN(v))) {
        return fail('单价请输入有效数字');
      }
      tk.customPricing[modelId] = { inputPer1M, cachePer1M, outputPer1M };
      recomputeAllModelCosts(state);
      return ok(`已更新 ${modelId} 单价（输入 $${inputPer1M} / 缓存 $${cachePer1M} / 输出 $${outputPer1M} 每 1M）并重算总费用`);
    }

    case 'reset_model_pricing': {
      const tk = ensureTokenState(state);
      const modelId = String(payload.modelId || '').trim();
      if (modelId) {
        delete tk.customPricing[modelId];
      } else {
        tk.customPricing = {};
      }
      recomputeAllModelCosts(state);
      return ok('已恢复默认参考单价并重算总费用');
    }

    case 'add_custom_watcher': {
      const tk = ensureTokenState(state);
      const name = String(payload.name || '').trim();
      const watchPath = String(payload.path || '').trim();
      const defaultModel = String(payload.defaultModel || 'generic-ai').trim();
      if (!name || !watchPath) return fail('请填写 AI 名称和日志目录（或文件路径）');
      if (tk.customWatchers.length >= 16) return fail('自定义日志监测最多支持 16 个');
      const id = `cw_${now}_${Math.floor(Math.random() * 1000)}`;
      tk.customWatchers.push({ id, name, path: watchPath, defaultModel });
      syncAllAigcTokens(state, dataDir, now);
      pushLog(state, 'plug', `已接入自定义 AI 日志源「${name}」（${watchPath}）`, now);
      return ok(`已接入自定义 AI「${name}」，通用解析器将自动提取 Token 并监测实时思考状态`);
    }

    case 'remove_custom_watcher': {
      const tk = ensureTokenState(state);
      const id = String(payload.id || '').trim();
      const before = tk.customWatchers.length;
      tk.customWatchers = tk.customWatchers.filter((w) => w.id !== id);
      if (tk.customWatchers.length === before) return fail('未找到该自定义日志源');
      return ok('已移除自定义 AI 日志源');
    }

    case 'heartbeat_thinking': {
      const tk = ensureTokenState(state);
      const active = payload.active !== false;
      const ttlSec = clamp(Number(payload.ttlSec) || 60, 10, 900);
      if (active) {
        tk.thinking.manualPlatform = String(payload.platform || payload.provider || 'external');
        tk.thinking.manualModel = String(payload.model || 'generic-ai');
        tk.thinking.manualUntil = Math.max(tk.thinking.manualUntil || 0, now + ttlSec * 1000);
        tk.thinking.active = true;
        tk.thinking.source = tk.thinking.manualPlatform;
        tk.thinking.model = tk.thinking.manualModel;
        return ok(`已收到 ${tk.thinking.source} 思考脉冲，1.50x 加速持续 ${ttlSec} 秒`);
      }
      tk.thinking.manualUntil = 0;
      return ok('已结束外部思考脉冲');
    }

    case 'buy_water': {
      const packId = payload.packId || 'scoop';
      if (packId === 'coin_bucket') {
        if (state.resources.coins < COIN_WATER_PACK.costCoins) {
          return fail(`农庄币不足（需要 ${COIN_WATER_PACK.costCoins} 币）`);
        }
        if (state.resources.water >= tankCap) {
          return fail('蓄水池已满，先浇地或升级水缸');
        }
        state.resources.coins -= COIN_WATER_PACK.costCoins;
        const added = Math.min(COIN_WATER_PACK.water, tankCap - state.resources.water);
        state.resources.water += added;
        pushLog(state, 'drop', `花费 ${COIN_WATER_PACK.costCoins} 币挑回 ${added} 单位清水`, now);
        return ok(`挑水成功，水量 +${added}`);
      }

      const pack = WATER_PACKS.find((p) => p.id === packId);
      if (!pack) return fail('未知的水源规格');
      if (state.resources.tokenEnergy < pack.costTokens) {
        return fail(`Token 能量不足（需要 ${pack.costTokens} 能量）`);
      }
      if (!pack.rainAll && state.resources.water >= tankCap) {
        return fail('蓄水池已满，请先浇地或扩建水缸');
      }
      state.resources.tokenEnergy -= pack.costTokens;
      const before = state.resources.water;
      state.resources.water = Math.min(tankCap, state.resources.water + pack.water);
      const added = state.resources.water - before;
      if (pack.rainAll) {
        for (const p of state.plots) {
          if (p.unlocked) p.moisture = 100;
        }
        state.pond.oxygen = 100;
        pushLog(state, 'rain', `消耗 ${pack.costTokens} 能量唤来灵泉甘露雨，全田浇满并入库 +${added} 水`, now);
        return ok(`灵泉甘露雨落下：全田浇满、鱼塘满氧，入库 +${added} 水`);
      }
      pushLog(state, 'drop', `消耗 ${pack.costTokens} 能量购入「${pack.name}」+${added} 水`, now);
      return ok(`买水成功，水量 +${added}`);
    }

    case 'pump_well': {
      const elapsed = now - (state.well.lastPumpAt || 0);
      if (elapsed < PUMP_COOLDOWN_MS) {
        const left = Math.ceil((PUMP_COOLDOWN_MS - elapsed) / 1000);
        return fail(`压水井休息中，${left} 秒后再打水`);
      }
      if (state.resources.water >= tankCap) {
        return fail('蓄水池已满');
      }
      state.well.lastPumpAt = now;
      const gain = Math.min(2, tankCap - state.resources.water);
      state.resources.water += gain;
      return ok(`手摇压井成功，获得 +${gain} 单位井水`);
    }

    case 'upgrade_tank': {
      const curLv = state.resources.tankLevel || 1;
      if (curLv >= TANK_LEVELS.length) return fail('蓄水设施已满级');
      const next = TANK_LEVELS[curLv];
      if (state.resources.tokenEnergy < next.costTokens) {
        return fail(`需要 ${next.costTokens} 能量升级「${next.label}」`);
      }
      state.resources.tokenEnergy -= next.costTokens;
      state.resources.tankLevel = next.level;
      state.resources.water = Math.min(next.cap, state.resources.water + 8);
      pushLog(state, 'drop', `升级为「${next.label}」（蓄水上限 ${next.cap}，附赠 8 水）`, now);
      return ok(`蓄水设施升级为「${next.label}」，上限 ${next.cap}`);
    }

    case 'buy_plot': {
      const nextPlot = state.plots.find((p) => !p.unlocked);
      if (!nextPlot) return fail('12 块良田已全部开垦完毕');
      const cost = PLOT_UNLOCK_COSTS[nextPlot.id];
      if (state.resources.tokenEnergy < cost) {
        return fail(`开垦第 ${nextPlot.id} 块地需要 ${cost} Token 能量`);
      }
      state.resources.tokenEnergy -= cost;
      nextPlot.unlocked = true;
      nextPlot.moisture = 80;
      nextPlot.soilFreshness = 100;
      pushLog(state, 'leaf', `消耗 ${cost} 能量开垦了第 ${nextPlot.id} 块新田`, now);
      return ok(`已开垦第 ${nextPlot.id} 块新田，建议与其他地块轮作保持均衡`);
    }

    case 'buy_pond_slot': {
      const nextSlot = state.pond.slots.find((s) => !s.unlocked);
      if (!nextSlot) return fail('鱼塘 6 个水位已全部扩建完毕');
      const cost = POND_UNLOCK_COSTS[nextSlot.id];
      if (state.resources.tokenEnergy < cost) {
        return fail(`扩建第 ${nextSlot.id} 个鱼塘位需要 ${cost} Token 能量`);
      }
      state.resources.tokenEnergy -= cost;
      nextSlot.unlocked = true;
      state.pond.oxygen = clamp(state.pond.oxygen + 15, 0, 100);
      pushLog(state, 'fish', `消耗 ${cost} 能量扩建了第 ${nextSlot.id} 号深水湾`, now);
      return ok(`鱼塘扩建成功，已解锁第 ${nextSlot.id} 个养鱼位`);
    }

    case 'buy_seed': {
      const cropId = payload.cropId;
      const qty = clamp(Math.floor(Number(payload.qty) || 1), 1, 10);
      const cropDef = CROPS[cropId];
      if (!cropDef) return fail('未知的种子');
      const cost = cropDef.seedCost * qty;
      if (state.resources.coins < cost) return fail(`农庄币不足（需要 ${cost} 币）`);
      state.resources.coins -= cost;
      state.inventory.seeds[cropId] = (state.inventory.seeds[cropId] || 0) + qty;
      return ok(`购入 ${cropDef.name} 种子 x${qty}`);
    }

    case 'buy_fry': {
      const fishId = payload.fishId;
      const qty = clamp(Math.floor(Number(payload.qty) || 1), 1, 10);
      const fishDef = FISH[fishId];
      if (!fishDef) return fail('未知的鱼苗');
      const cost = fishDef.fryCost * qty;
      if (state.resources.coins < cost) return fail(`农庄币不足（需要 ${cost} 币）`);
      state.resources.coins -= cost;
      state.inventory.fry[fishId] = (state.inventory.fry[fishId] || 0) + qty;
      return ok(`购入 ${fishDef.name} 鱼苗 x${qty}`);
    }

    case 'plant': {
      const plot = state.plots.find((p) => p.id === Number(payload.plotId));
      const cropDef = CROPS[payload.cropId];
      if (!plot || !plot.unlocked) return fail('该地块尚未解锁');
      if (plot.cropId) return fail('这块地已种有作物');
      if (!cropDef) return fail('请选择要播种的种子');

      let boughtAuto = false;
      if ((state.inventory.seeds[cropDef.id] || 0) <= 0) {
        if (state.resources.coins >= cropDef.seedCost) {
          state.resources.coins -= cropDef.seedCost;
          boughtAuto = true;
        } else {
          return fail(`背包没有${cropDef.name}种子，且农庄币不足 ${cropDef.seedCost} 币`);
        }
      } else {
        state.inventory.seeds[cropDef.id] -= 1;
      }

      let rotated = false;
      if (plot.lastCropId && plot.lastCropId === cropDef.id && plot.lastCropId !== 'bokchoy') {
        plot.streakSame = (plot.streakSame || 0) + 1;
        plot.soilFreshness = plot.streakSame === 1 ? 85 : 72;
      } else {
        if (plot.lastCropId && plot.lastCropId !== cropDef.id) {
          rotated = true;
          state.stats.totalRotations += 1;
        }
        plot.streakSame = 0;
        plot.soilFreshness = 100;
      }

      plot.cropId = cropDef.id;
      plot.progressSec = 0;
      plot.growNeedSec = cropDef.growSec;

      const rotNote = rotated
        ? '（轮作成功，收获经验 +25%）'
        : plot.soilFreshness < 100
          ? `（连作地力 ${plot.soilFreshness}%，下轮换种恢复）`
          : '';
      return ok(
        `第 ${plot.id} 块地播下${cropDef.name}${boughtAuto ? `（自动购种 -${cropDef.seedCost} 币）` : ''}${rotNote}`
      );
    }

    case 'water_plot': {
      const plot = state.plots.find((p) => p.id === Number(payload.plotId));
      if (!plot || !plot.unlocked) return fail('该地块尚未解锁');
      if (plot.moisture >= 95) return fail('这块地湿度已充足');
      const usePond = Boolean(payload.usePondWater);
      if (usePond) {
        if (state.resources.pondWater <= 0) return fail('没有富氧塘泥水，去鱼塘收鱼或换水可得');
        state.resources.pondWater -= 1;
        plot.moisture = Math.min(100, plot.moisture + 55);
        const xpAdd = Math.round(7 * harmony.plotXpMult);
        const lvRes = addBoundedXp(plot, xpAdd);
        const lvMsg = lvRes.leveledUp ? `，地块升至 Lv.${lvRes.newLevel}` : '';
        return ok(`浇下富氧塘水，第 ${plot.id} 块地补湿并获 +${xpAdd} 经验${lvMsg}`);
      }

      if (state.resources.water < 1) return fail('蓄水池无水，请用 Token 能量买水或手摇打井');
      state.resources.water -= 1;
      plot.moisture = Math.min(100, plot.moisture + 52);
      const xpRes = addBoundedXp(plot, 2);
      const lvMsg = xpRes.leveledUp ? `，第 ${plot.id} 块地升至 Lv.${xpRes.newLevel}` : '';
      return ok(`浇水完成，第 ${plot.id} 块地湿度 ${Math.round(plot.moisture)}%${lvMsg}`);
    }

    case 'water_all': {
      const targets = state.plots.filter((p) => p.unlocked && p.moisture < 75);
      if (targets.length === 0) return fail('所有农田均较湿润');
      if (state.resources.water <= 0) return fail('蓄水池无水，请先买水');
      let watered = 0;
      let levelUps = 0;
      for (const p of targets) {
        if (state.resources.water <= 0) break;
        state.resources.water -= 1;
        p.moisture = Math.min(100, p.moisture + 52);
        const r = addBoundedXp(p, 2);
        if (r.leveledUp) levelUps += 1;
        watered += 1;
      }
      return ok(`一键浇灌 ${watered} 块偏干农田${levelUps > 0 ? `（${levelUps} 块地升级）` : ''}`);
    }

    case 'tend_plot': {
      const plot = state.plots.find((p) => p.id === Number(payload.plotId));
      if (!plot || !plot.unlocked) return fail('地块未解锁');
      if (plot.level >= MAX_LEVEL) return fail('这块田已达到满级 Lv.10 肥沃黑土');
      const since = now - (plot.lastTendAt || 0);
      if (since < TEND_COOLDOWN_MS) {
        return fail(`松土养护冷却中，还需 ${Math.ceil((TEND_COOLDOWN_MS - since) / 1000)} 秒`);
      }
      const cost = 18;
      if (state.resources.coins < cost) return fail(`精细松土需要 ${cost} 币`);
      state.resources.coins -= cost;
      plot.lastTendAt = now;
      plot.soilFreshness = 100;
      plot.streakSame = 0;
      const isLagging = harmony.laggingPlotIds.includes(plot.id);
      const gain = Math.round(16 * harmony.plotXpMult * (isLagging ? 1.4 : 1.0));
      const lvRes = addBoundedXp(plot, gain);
      return ok(
        `第 ${plot.id} 块地松土完成，地力回满，经验 +${gain}${isLagging ? '（均衡扶持 x1.4）' : ''}${lvRes.leveledUp ? `，升至 Lv.${lvRes.newLevel}` : ''}`
      );
    }

    case 'clear_event': {
      const plot = state.plots.find((p) => p.id === Number(payload.plotId));
      if (!plot || !plot.event) return fail('当前地块没有随机事件');
      const ev = plot.event;
      plot.event = null;
      if (ev.type === 'ladybug') {
        state.resources.bugs += 2;
        return ok('捕捉田间瓢虫入盒，虫饵 +2（可前往鱼塘喂鱼）');
      }
      if (ev.type === 'weed') {
        state.resources.coins += 3;
        const lvRes = addBoundedXp(plot, 8);
        return ok(`清除田间杂草，获得 +3 币与 +8 地块经验${lvRes.leveledUp ? `（升至 Lv.${lvRes.newLevel}）` : ''}`);
      }
      const added = Math.min(2, tankCap - state.resources.water);
      state.resources.water += added;
      plot.moisture = Math.min(100, plot.moisture + 25);
      return ok(`收集晨露，地块补湿 +25%${added > 0 ? `，蓄水 +${added}` : ''}`);
    }

    case 'harvest_plot': {
      const plot = state.plots.find((p) => p.id === Number(payload.plotId));
      if (!plot || !plot.unlocked || !plot.cropId) return fail('这块地没有作物可收');
      if (plot.progressSec < plot.growNeedSec) return fail('作物尚未成熟');
      return harvestSinglePlot(state, plot, harmony, now);
    }

    case 'harvest_all': {
      const ready = state.plots.filter((p) => p.unlocked && p.cropId && p.progressSec >= p.growNeedSec);
      if (ready.length === 0) return fail('当前没有成熟的作物');
      let count = 0;
      let goldCount = 0;
      const levelNotes = [];
      for (const p of ready) {
        const res = harvestSinglePlot(state, p, harmony, now, true);
        if (res.ok) {
          count += 1;
          if (res.quality === 'golden') goldCount += 1;
          if (res.levelUpNote) levelNotes.push(res.levelUpNote);
        }
      }
      const extra = levelNotes.length > 0 ? `；${levelNotes.slice(0, 2).join('、')}` : '';
      return ok(`一键收获 ${count} 块农田${goldCount > 0 ? `（含 ${goldCount} 份金穗）` : ''}${extra}`);
    }

    case 'stock_fish': {
      const slot = state.pond.slots.find((s) => s.id === Number(payload.slotId));
      const fishDef = FISH[payload.fishId];
      if (!slot || !slot.unlocked) return fail('该鱼塘位尚未扩建');
      if (slot.fishId) return fail('该水湾已放流鱼苗');
      if (!fishDef) return fail('请选择要投放的鱼苗');

      let autoBought = false;
      if ((state.inventory.fry[fishDef.id] || 0) <= 0) {
        if (state.resources.coins >= fishDef.fryCost) {
          state.resources.coins -= fishDef.fryCost;
          autoBought = true;
        } else {
          return fail(`背包没有${fishDef.name}鱼苗，且农庄币不足 ${fishDef.fryCost} 币`);
        }
      } else {
        state.inventory.fry[fishDef.id] -= 1;
      }

      slot.fishId = fishDef.id;
      slot.progressSec = 0;
      slot.growNeedSec = fishDef.growSec;
      slot.fedBoostSec = 0;
      return ok(`放流 ${fishDef.name}${autoBought ? `（自动购苗 -${fishDef.fryCost} 币）` : ''}`);
    }

    case 'feed_pond': {
      const activeSlots = state.pond.slots.filter((s) => s.unlocked && s.fishId && s.progressSec < s.growNeedSec);
      if (activeSlots.length === 0) return fail('鱼塘内暂无成长中的鱼儿');
      if (state.resources.bugs <= 0) return fail('虫饵盒为空，收割作物或捉瓢虫可得虫饵');
      state.resources.bugs -= 1;
      for (const s of activeSlots) {
        s.fedBoostSec = Math.min(240, (s.fedBoostSec || 0) + 90);
      }
      return ok(`已撒入虫饵，${activeSlots.length} 个水湾的鱼苗获得 +25% 成长加速`);
    }

    case 'refresh_pond': {
      if (state.resources.water < 2) return fail('换水增氧需要 2 单位灵泉水');
      state.resources.water -= 2;
      state.pond.oxygen = 100;
      state.resources.pondWater += 2;
      pushLog(state, 'bubble', '鱼塘注入 2 水，含氧回满并舀出 2 份富氧塘泥水', now);
      return ok('鱼塘换水成功，含氧 100%，并收集 2 份富氧塘泥水');
    }

    case 'harvest_fish': {
      const slot = state.pond.slots.find((s) => s.id === Number(payload.slotId));
      if (!slot || !slot.unlocked || !slot.fishId) return fail('此处没有鱼可捞');
      if (slot.progressSec < slot.growNeedSec) return fail('鱼儿仍在成长中');
      return harvestSingleFish(state, slot, harmony, now);
    }

    case 'catch_wild': {
      const rip = state.pond.wildRipple;
      if (!rip || now > rip.expiresAt) {
        state.pond.wildRipple = null;
        return fail('水花已散去，请等待下一阵冒泡');
      }
      const pos = clamp(Number(payload.pos ?? 0.5), 0, 1);
      const hit = pos >= rip.zoneStart - 0.03 && pos <= rip.zoneStart + rip.zoneWidth + 0.03;
      state.pond.wildRipple = null;
      const hasPuffer = state.pond.slots.some((s) => s.unlocked && s.fishId === 'puffer');
      state.pond.nextRippleAt = now + (hasPuffer ? 42 : 55) * 1000;

      if (!hit) {
        return ok('差之毫厘，鱼儿摆尾溜走了，等待下一阵水花', { caught: null, hit: false });
      }

      const item = pickRandom(WILD_CATCHES);
      state.stats.totalWildCatches += 1;
      state.inventory.wildCollection[item.id] = (state.inventory.wildCollection[item.id] || 0) + 1;

      const pufferLv = state.fishMastery.puffer?.level || 1;
      const extraCoins = hasPuffer && pufferLv >= 6 ? 2 : 0;
      const coinsWon = item.coins + extraCoins;
      state.resources.coins += coinsWon;

      let extraText = '';
      if (item.bonusWater) {
        const added = Math.min(item.bonusWater, tankCap - state.resources.water);
        state.resources.water += added;
        extraText += ` +${added} 水`;
      }
      if (item.bonusPondWater) {
        state.resources.pondWater += item.bonusPondWater;
        extraText += ` +${item.bonusPondWater} 塘水`;
      }
      if (item.randomSeed) {
        const lowestCrop = [...CROP_IDS].sort(
          (a, b) => (state.seedMastery[a]?.level || 1) - (state.seedMastery[b]?.level || 1)
        )[0];
        state.inventory.seeds[lowestCrop] = (state.inventory.seeds[lowestCrop] || 0) + 1;
        extraText += ` +1 ${CROPS[lowestCrop].name}种子`;
      }

      const lowestFish = [...FISH_IDS].sort(
        (a, b) => (state.fishMastery[a]?.level || 1) - (state.fishMastery[b]?.level || 1)
      )[0];
      addBoundedXp(state.fishMastery[lowestFish], item.xpBonus);

      pushLog(state, 'hook', `手钓起获「${item.name}」（+${coinsWon} 币${extraText}）`, now);
      return ok(`成功收竿：${item.name}（+${coinsWon} 币${extraText}）— ${item.flavor}`, {
        caught: item,
        hit: true,
      });
    }

    case 'sell_item': {
      const { kind, id, quality } = payload;
      const bag = kind === 'fish' ? state.inventory.fishCaught[id] : state.inventory.produce[id];
      const def = kind === 'fish' ? FISH[id] : CROPS[id];
      if (!bag || !def) return fail('物品不存在');

      const qualities = quality ? [quality] : ['normal', 'fine', 'golden'];
      let totalQty = 0;
      let totalCoins = 0;
      const marketMult = state.market.prices[id] || 1.0;

      for (const q of qualities) {
        const count = bag[q] || 0;
        if (count <= 0) continue;
        const unit = computeUnitSellPrice(state, kind, id, q, harmony);
        totalCoins += unit * count;
        totalQty += count;
        bag[q] = 0;
      }

      if (totalQty === 0) return fail('仓库内暂无此类库存');
      state.resources.coins += totalCoins;
      state.market.soldRecent[id] = (state.market.soldRecent[id] || 0) + totalQty;
      return ok(`售出 ${def.name} x${totalQty}，获得 +${totalCoins} 币（当前行情 ${Math.round(marketMult * 100)}%）`);
    }

    case 'sell_all_spare': {
      const reserved = {};
      for (const ord of state.orders) {
        for (const it of ord.items) {
          const key = `${it.kind}:${it.id}`;
          reserved[key] = (reserved[key] || 0) + it.qty;
        }
      }
      let soldItems = 0;
      let earned = 0;

      const processGroup = (kind, ids, bagMap) => {
        for (const id of ids) {
          const bag = bagMap[id];
          const totalHave = (bag.normal || 0) + (bag.fine || 0) + (bag.golden || 0);
          const keep = reserved[`${kind}:${id}`] || 0;
          let canSell = Math.max(0, totalHave - keep);
          if (canSell <= 0) continue;
          for (const q of ['golden', 'fine', 'normal']) {
            if (canSell <= 0) break;
            const take = Math.min(canSell, bag[q] || 0);
            if (take <= 0) continue;
            const unit = computeUnitSellPrice(state, kind, id, q, harmony);
            earned += unit * take;
            soldItems += take;
            bag[q] -= take;
            canSell -= take;
            state.market.soldRecent[id] = (state.market.soldRecent[id] || 0) + take;
          }
        }
      };

      processGroup('crop', CROP_IDS, state.inventory.produce);
      processGroup('fish', FISH_IDS, state.inventory.fishCaught);

      if (soldItems === 0) return fail('暂无多余库存（已自动保留订单所需）');
      state.resources.coins += earned;
      return ok(`一键出货 ${soldItems} 件多余收获，赚得 +${earned} 币（已保留订单所需）`);
    }

    case 'complete_order': {
      const idx = state.orders.findIndex((o) => o.id === payload.orderId);
      if (idx === -1) return fail('订单不存在');
      const ord = state.orders[idx];

      for (const it of ord.items) {
        const bag = it.kind === 'fish' ? state.inventory.fishCaught[it.id] : state.inventory.produce[it.id];
        const total = (bag?.normal || 0) + (bag?.fine || 0) + (bag?.golden || 0);
        if (total < it.qty) {
          const def = it.kind === 'fish' ? FISH[it.id] : CROPS[it.id];
          return fail(`缺少 ${def.name}（还差 ${it.qty - total} 份）`);
        }
      }

      let qualityBonusCoins = 0;
      for (const it of ord.items) {
        const bag = it.kind === 'fish' ? state.inventory.fishCaught[it.id] : state.inventory.produce[it.id];
        let need = it.qty;
        for (const q of ['normal', 'fine', 'golden']) {
          if (need <= 0) break;
          const take = Math.min(need, bag[q] || 0);
          bag[q] -= take;
          need -= take;
          if (q === 'fine') qualityBonusCoins += take * 3;
          if (q === 'golden') qualityBonusCoins += take * 7;
        }
        const m = it.kind === 'fish' ? state.fishMastery[it.id] : state.seedMastery[it.id];
        if (it.kind === 'crop' && it.id === 'radish' && (m?.level || 1) >= 6) {
          qualityBonusCoins += 3 * it.qty;
        }
        if (it.kind === 'fish' && it.id === 'crab' && (m?.level || 1) >= 9) {
          qualityBonusCoins += 4 * it.qty;
        }
        addBoundedXp(m, Math.round(ord.rewardXp * 0.6));
      }

      const lowestPlot = state.plots
        .filter((p) => p.unlocked)
        .sort((a, b) => a.level - b.level || a.xp - b.xp)[0];
      if (lowestPlot) addBoundedXp(lowestPlot, ord.rewardXp);

      const totalCoins = Math.round(ord.rewardCoins * harmony.sellCoinMult) + qualityBonusCoins;
      state.resources.coins += totalCoins;
      const waterGain = Math.min(ord.bonusWater || 1, tankCap - state.resources.water);
      state.resources.water += waterGain;
      state.stats.totalOrders += 1;

      state.orders[idx] = generateBalancedOrder(state, now, idx + 1);
      pushLog(
        state,
        'order',
        `交付「${ord.title}」得 +${totalCoins} 币${waterGain > 0 ? ` +${waterGain} 水` : ''}，并为最弱地块补 +${ord.rewardXp} 经验`,
        now
      );
      return ok(`订单交付成功：+${totalCoins} 币${waterGain > 0 ? ` +${waterGain} 水` : ''}，均衡经验已注入最低级地块`);
    }

    case 'refresh_order': {
      const idx = state.orders.findIndex((o) => o.id === payload.orderId);
      if (idx === -1) return fail('订单不存在');
      state.orders[idx] = generateBalancedOrder(state, now, idx + 1);
      return ok('已更换一张新的均衡集市订单');
    }

    case 'buy_decor': {
      const fsState = ensureFarmDecorState(state);
      const dec = DECORATIONS.find((d) => d.id === payload.decorId);
      if (!dec) return fail('装饰不存在');
      if (state.decorations.includes(dec.id)) return fail('已拥有这件风物摆件');
      if (state.resources.coins < dec.costCoins) return fail(`需要 ${dec.costCoins} 币`);
      state.resources.coins -= dec.costCoins;
      state.decorations.push(dec.id);

      let placedSpot = null;
      const requestedSpot = payload.spotId
        ? FARM_DECOR_SPOTS.find((s) => s.id === payload.spotId)
        : null;
      if (
        requestedSpot &&
        !fsState.placedDecors[requestedSpot.id] &&
        isDecorCompatibleWithSpot(dec, requestedSpot)
      ) {
        placedSpot = requestedSpot;
      } else {
        placedSpot = findAvailableSpotForDecor(fsState.placedDecors, dec);
      }

      if (placedSpot) {
        fsState.placedDecors[placedSpot.id] = dec.id;
        pushLog(state, 'decor', `购置并将「${dec.name}」摆放在${placedSpot.label}`, now);
        return ok(`已购置并摆放在「${placedSpot.label}」，可在装修模式自由移动位置`);
      }
      pushLog(state, 'decor', `购置风物「${dec.name}」并收入装修背包`, now);
      return ok(`已购置「${dec.name}」放入装修背包（庭院点位已满，可在装修模式替换）`);
    }

    case 'place_decor': {
      const fsState = ensureFarmDecorState(state);
      const dec = DECORATIONS.find((d) => d.id === payload.decorId);
      const targetSpot = FARM_DECOR_SPOTS.find((s) => s.id === payload.spotId);
      if (!dec) return fail('摆件不存在');
      if (!state.decorations.includes(dec.id)) return fail(`尚未购置「${dec.name}」`);
      if (!targetSpot) return fail('无效的庭院点位');
      if (!isDecorCompatibleWithSpot(dec, targetSpot)) {
        return fail(
          dec.zone === 'pond'
            ? `「${dec.name}」仅可摆放在荷塘水心点位`
            : `荷塘水心点位专供水上景观（如荷塘小木桥），请选择草地或池畔点位`
        );
      }

      const prevSpotId = Object.keys(fsState.placedDecors).find(
        (sid) => fsState.placedDecors[sid] === dec.id
      );
      if (prevSpotId === targetSpot.id) {
        return ok(`「${dec.name}」已在${targetSpot.label}`);
      }

      const occupantId = fsState.placedDecors[targetSpot.id] || null;
      if (prevSpotId) delete fsState.placedDecors[prevSpotId];
      fsState.placedDecors[targetSpot.id] = dec.id;

      let note = '';
      if (occupantId && occupantId !== dec.id) {
        const occDec = DECORATIONS.find((d) => d.id === occupantId);
        const prevSpot = prevSpotId ? FARM_DECOR_SPOTS.find((s) => s.id === prevSpotId) : null;
        if (prevSpot && occDec && isDecorCompatibleWithSpot(occDec, prevSpot)) {
          fsState.placedDecors[prevSpot.id] = occupantId;
          note = `（并与「${occDec.name}」互换位置）`;
        } else if (occDec) {
          note = `（原「${occDec.name}」已收入背包）`;
        }
      }
      return ok(`已将「${dec.name}」摆放在${targetSpot.label}${note}`);
    }

    case 'remove_decor': {
      const fsState = ensureFarmDecorState(state);
      let spotId = payload.spotId ? String(payload.spotId) : '';
      if (!spotId && payload.decorId) {
        spotId = Object.keys(fsState.placedDecors).find(
          (sid) => fsState.placedDecors[sid] === payload.decorId
        ) || '';
      }
      if (!spotId || !fsState.placedDecors[spotId]) {
        return fail('该位置当前没有摆放装饰');
      }
      const removedId = fsState.placedDecors[spotId];
      delete fsState.placedDecors[spotId];
      const dec = DECORATIONS.find((d) => d.id === removedId);
      return ok(`已将「${dec ? dec.name : removedId}」收回装修背包`);
    }

    case 'auto_arrange_decors': {
      const fsState = ensureFarmDecorState(state);
      if (state.decorations.length === 0) {
        return fail('还没有购置任何摆件，先去添置几件庭院风物吧');
      }
      const nextPlaced = {};
      const decorMap = new Map(DECORATIONS.map((d) => [d.id, d]));
      let count = 0;
      for (const decorId of state.decorations) {
        const dec = decorMap.get(decorId);
        if (!dec) continue;
        const spot = findAvailableSpotForDecor(nextPlaced, dec);
        if (spot) {
          nextPlaced[spot.id] = decorId;
          count += 1;
        }
      }
      fsState.placedDecors = nextPlaced;
      return ok(`已自动将 ${count} 件庭院摆件按景观层次摆入农场`);
    }

    case 'buy_skin': {
      const fsState = ensureFarmDecorState(state);
      const slot = String(payload.slot || '');
      const skinId = String(payload.skinId || '');
      if (!FARM_SKIN_SLOTS.includes(slot)) return fail('未知的装扮部位');
      const skin = (FARM_SKINS[slot] || []).find((s) => s.id === skinId);
      if (!skin) return fail('未知的场景装扮');
      const key = `${slot}:${skinId}`;
      if (fsState.ownedSkins.includes(key)) {
        fsState.equipped[slot] = skinId;
        return ok(`已换上${FARM_SKIN_SLOT_LABELS[slot]}「${skin.name}」`);
      }
      if (state.resources.coins < skin.costCoins) {
        return fail(`农庄币不足（需要 ${skin.costCoins} 币）`);
      }
      state.resources.coins -= skin.costCoins;
      fsState.ownedSkins.push(key);
      fsState.equipped[slot] = skinId;
      pushLog(state, 'decor', `购置并换装${FARM_SKIN_SLOT_LABELS[slot]}「${skin.name}」`, now);
      return ok(`已购置并立即换上「${skin.name}」`);
    }

    case 'equip_skin': {
      const fsState = ensureFarmDecorState(state);
      const slot = String(payload.slot || '');
      const skinId = String(payload.skinId || '');
      if (!FARM_SKIN_SLOTS.includes(slot)) return fail('未知的装扮部位');
      const skin = (FARM_SKINS[slot] || []).find((s) => s.id === skinId);
      if (!skin) return fail('未知的场景装扮');
      const key = `${slot}:${skinId}`;
      if (!fsState.ownedSkins.includes(key)) {
        return fail(`尚未解锁「${skin.name}」，请先购置`);
      }
      fsState.equipped[slot] = skinId;
      return ok(`已切换${FARM_SKIN_SLOT_LABELS[slot]}为「${skin.name}」`);
    }

    case 'defense_plant': {
      const def = ensureDefenseState(state);
      const plant = DEFENSE_PLANTS[payload.plantId];
      if (!plant) return fail('未知的守卫植物');
      // Tactical sun energy generated by Sunbloom inside the round can offset cost,
      // but ONLY real Token Energy spent increases zombie threat budget & coin allowance (anti-inflation).
      const rawSunUsed = Math.max(0, Math.floor(Number(payload.sunUsed) || 0));
      const sunUsed = Math.min(rawSunUsed, plant.costTokens);
      const tokenPaid = Math.max(0, plant.costTokens - sunUsed);
      if (tokenPaid > 0 && state.resources.tokenEnergy < tokenPaid) {
        return fail(`Token 能量不足（需要 ${tokenPaid} 能量；没有 Token 时不会刷出超模僵尸）`);
      }
      if (tokenPaid > 0) {
        state.resources.tokenEnergy -= tokenPaid;
        def.sessionTokensSpent += tokenPaid;
        def.totalTokensSpent += tokenPaid;
        def.threatBudget += Math.max(6, Math.round(tokenPaid * 1.65));
        def.coinAllowance += Math.round(tokenPaid * 2.4);
      }
      def.plantCounts[plant.id] = (def.plantCounts[plant.id] || 0) + 1;
      return ok(
        tokenPaid > 0
          ? `消耗 ${tokenPaid} 能量${sunUsed > 0 ? ` + ${sunUsed} 战术能` : ''} 部署「${plant.name}」`
          : `消耗 ${sunUsed} 战术灵能部署「${plant.name}」`
      );
    }

    case 'defense_summon_wave': {
      const def = ensureDefenseState(state);
      const pack = DEFENSE_WAVE_PACKS.find((p) => p.id === payload.packId);
      if (!pack) return fail('未知的尸潮规模');
      if (state.resources.tokenEnergy < pack.costTokens) {
        return fail(`Token 能量不足（需要 ${pack.costTokens} 能量）`);
      }
      state.resources.tokenEnergy -= pack.costTokens;
      def.sessionTokensSpent += pack.costTokens;
      def.totalTokensSpent += pack.costTokens;
      def.threatBudget += pack.threatBudget;
      def.coinAllowance += pack.maxCoinYield;
      pushLog(
        state,
        'shield',
        `消耗 ${pack.costTokens} 能量唤来「${pack.name}」，僵尸将严格按当前防线战力动态匹配`,
        now
      );
      return ok(`已投入 ${pack.costTokens} 能量开启「${pack.name}」，击败僵尸将掉落农庄币`);
    }

    case 'defense_claim_kills': {
      const def = ensureDefenseState(state);
      const kills = Array.isArray(payload.kills) ? payload.kills : [];
      const waveCleared = Boolean(payload.waveCleared);
      let killCount = 0;
      let rawCoins = 0;
      let threatSpent = 0;
      for (const item of kills) {
        const z = DEFENSE_ZOMBIES[item?.type];
        const cnt = clamp(Math.floor(Number(item?.count) || 0), 0, 60);
        if (!z || cnt <= 0) continue;
        killCount += cnt;
        rawCoins += z.coinDrop * cnt;
        threatSpent += z.threat * cnt;
        def.killsByType[z.id] = (def.killsByType[z.id] || 0) + cnt;
      }

      // Strict anti-inflation server ceiling: coin drops never exceed funded Token allowance
      const creditedKillCoins = Math.min(rawCoins, Math.max(0, Math.floor(def.coinAllowance)));
      def.coinAllowance = Math.max(0, def.coinAllowance - creditedKillCoins);
      def.threatBudget = Math.max(0, def.threatBudget - threatSpent);
      def.totalKills += killCount;

      let clearBonus = 0;
      let xpNote = '';
      if (waveCleared && (killCount > 0 || Number(payload.waveKills) > 0)) {
        const wk = Math.max(killCount, Math.floor(Number(payload.waveKills) || 0));
        // Gentle bounded wave-clear bonus (4-12 coins) + balanced XP for weakest plot
        clearBonus = clamp(Math.round(3 + wk * 1.1), 4, 12);
        def.totalWavesCleared += 1;
        def.bestWave = Math.max(def.bestWave, def.wave);
        def.wave += 1;
        // If threatBudget was left tiny (<6, below cheapest walker), flush it cleanly so wave ends peacefully
        if (def.threatBudget < 6) def.threatBudget = 0;

        const unlockedPlots = state.plots.filter((p) => p.unlocked);
        if (unlockedPlots.length > 0) {
          unlockedPlots.sort((a, b) => a.level - b.level || a.xp - b.xp);
          const weakest = unlockedPlots[0];
          const xpBonus = 4;
          const lvRes = addBoundedXp(weakest, xpBonus);
          xpNote = `，护田有功为第 ${weakest.id} 田补 +${xpBonus}XP${lvRes.leveledUp ? `（升至 Lv.${lvRes.newLevel}）` : ''}`;
        }
      }

      const totalCoinGain = creditedKillCoins + clearBonus;
      if (totalCoinGain > 0) {
        state.resources.coins += totalCoinGain;
        def.totalCoinsEarned += totalCoinGain;
      }

      if (waveCleared && totalCoinGain > 0) {
        pushLog(
          state,
          'shield',
          `守卫草坪清波成功：击退僵尸获 +${totalCoinGain} 币${xpNote}`,
          now
        );
        return ok(`本波守卫胜利！共入账 +${totalCoinGain} 币${xpNote}`);
      }
      if (killCount > 0) {
        return ok(`击退 ${killCount} 只僵尸，拾取 +${totalCoinGain} 农庄币`);
      }
      return ok('草坪战况已同步');
    }

    case 'defense_reset_campaign': {
      const def = ensureDefenseState(state);
      def.wave = 1;
      def.sessionTokensSpent = 0;
      return ok('已重置草坪战役波次（历史战绩与未消耗的威胁预算已保留）');
    }

    default:
      return fail(`未知操作: ${action}`);
  }
}

function harvestSinglePlot(state, plot, harmony, now, quiet = false) {
  const cropDef = CROPS[plot.cropId];
  const mastery = state.seedMastery[cropDef.id];
  const seedLv = mastery.level;

  const qChance = computeCropQualityChance(state, plot, cropDef, harmony);
  const goldenShare =
    (cropDef.id === 'rice' && seedLv >= 9) || (cropDef.id === 'lotus' && seedLv >= 9) ? 0.34 : 0.25;
  const quality = rollQuality(qChance, goldenShare);

  state.inventory.produce[cropDef.id][quality] += 1;
  mastery.harvested += 1;
  state.stats.totalHarvests += 1;

  const rotated = plot.lastCropId && plot.lastCropId !== cropDef.id;
  const rotMult = rotated ? 1.25 : plot.soilFreshness < 100 ? 0.85 : 1.0;

  const isPlotLagging = harmony.laggingPlotIds.includes(plot.id);
  const isSeedLagging = harmony.laggingCropIds.includes(cropDef.id);

  let plotXp = cropDef.xpBase * rotMult * harmony.plotXpMult * (isPlotLagging ? 1.4 : 1.0);
  if (cropDef.id === 'radish') plotXp = seedLv >= 3 ? plotXp * 1.25 : plotXp + 3;
  if (cropDef.id === 'bokchoy' && seedLv >= 6) plotXp += 4;
  if (cropDef.id === 'tea' && seedLv >= 6) plotXp += 5;
  plotXp = Math.round(plotXp);

  const seedXp = Math.round(
    cropDef.xpBase * rotMult * harmony.speciesXpMult * (isSeedLagging ? 1.4 : 1.0)
  );

  const plotLvRes = addBoundedXp(plot, plotXp);
  const seedLvRes = addBoundedXp(mastery, seedXp);

  const extras = [];
  if (cropDef.id === 'rice') {
    state.resources.bugs += 1;
    extras.push('+1 虫饵');
  } else if (cropDef.id === 'corn') {
    const bugAdd = seedLv >= 3 ? (Math.random() < 0.6 ? 2 : 1) : 1;
    state.resources.bugs += bugAdd;
    extras.push(`+${bugAdd} 虫饵`);
  } else if (cropDef.id === 'tomato' && seedLv >= 6 && Math.random() < 0.35) {
    state.resources.bugs += 1;
    extras.push('+1 虫饵');
  } else if (Math.random() < 0.28) {
    state.resources.bugs += 1;
    extras.push('+1 虫饵');
  }

  if (cropDef.id === 'lotus') {
    state.pond.oxygen = clamp(state.pond.oxygen + 15, 0, 100);
    extras.push('鱼塘含氧 +15%');
    if (seedLv >= 6) {
      state.resources.pondWater += 1;
      extras.push('+1 塘水');
    }
  }

  if (
    (cropDef.id === 'radish' && seedLv >= 9 && Math.random() < 0.2) ||
    (cropDef.id === 'strawberry' && seedLv >= 9 && Math.random() < 0.25)
  ) {
    state.inventory.seeds[cropDef.id] += 1;
    extras.push('返还 1 颗种子');
  }

  plot.lastCropId = cropDef.id;
  plot.cropId = null;
  plot.progressSec = 0;
  plot.growNeedSec = 0;

  const qLabel = quality === 'golden' ? '[金穗] ' : quality === 'fine' ? '[精品] ' : '';
  const levelParts = [];
  if (plotLvRes.leveledUp) levelParts.push(`第 ${plot.id} 田升至 Lv.${plotLvRes.newLevel}`);
  if (seedLvRes.leveledUp) levelParts.push(`${cropDef.name}升至 Lv.${seedLvRes.newLevel}`);
  const levelUpNote = levelParts.join('，');

  if (!quiet || levelUpNote || quality === 'golden') {
    pushLog(
      state,
      'leaf',
      `收获 ${qLabel}${cropDef.name}（田 +${plotXp}XP / 种 +${seedXp}XP${extras.length ? ' / ' + extras.join(' ') : ''}）${levelUpNote ? '；' + levelUpNote : ''}`,
      now
    );
  }

  return {
    ok: true,
    quality,
    levelUpNote,
    message: `收获 ${qLabel}${cropDef.name}：田 +${plotXp}XP、种 +${seedXp}XP${extras.length ? '，' + extras.join(' ') : ''}${levelUpNote ? `；${levelUpNote}` : ''}`,
  };
}

function harvestSingleFish(state, slot, harmony, now) {
  const fDef = FISH[slot.fishId];
  const mastery = state.fishMastery[fDef.id];
  const fLv = mastery.level;
  const weatherDef = WEATHERS[state.weather.current] || WEATHERS.sunny;

  let qChance = 0.14 + weatherDef.qualityBonus + harmony.harmonyQualityBonus * 0.8;
  if (fLv >= 9) qChance += 0.10;
  const goldenShare =
    (fDef.id === 'puffer' && fLv >= 9) || (fDef.id === 'turtle' && fLv >= 9) ? 0.38 : 0.28;
  const quality = rollQuality(qChance, goldenShare);

  state.inventory.fishCaught[fDef.id][quality] += 1;
  mastery.harvested += 1;
  state.stats.totalFishHarvests += 1;

  const isFishLagging = harmony.laggingFishIds.includes(fDef.id);
  let fishXp = Math.round(fDef.xpBase * harmony.speciesXpMult * (isFishLagging ? 1.4 : 1.0));
  if (fDef.id === 'crucian' && fLv >= 6) fishXp += 3;
  const lvRes = addBoundedXp(mastery, fishXp);

  const pondWaterGain = fDef.id === 'crab' || (fDef.id === 'turtle' && fLv >= 6) ? 2 : 1;
  state.resources.pondWater += pondWaterGain;

  let extra = `+${pondWaterGain} 富氧塘水`;
  if (fDef.id === 'crucian' && fLv >= 9 && Math.random() < 0.2) {
    state.inventory.fry.crucian += 1;
    extra += ' +1 尾鱼苗';
  }

  slot.fishId = null;
  slot.progressSec = 0;
  slot.growNeedSec = 0;
  slot.fedBoostSec = 0;

  const qLabel = quality === 'golden' ? '[金品] ' : quality === 'fine' ? '[鲜美] ' : '';
  const lvNote = lvRes.leveledUp ? `；${fDef.name}升至 Lv.${lvRes.newLevel}` : '';
  pushLog(state, 'fish', `起网捞起 ${qLabel}${fDef.name}（+${fishXp}XP，${extra}）${lvNote}`, now);

  return {
    ok: true,
    quality,
    message: `起网收获 ${qLabel}${fDef.name}（+${fishXp}XP，${extra}）${lvNote}`,
  };
}

export function buildViewSnapshot(state, now = Date.now(), lastToast = null) {
  const tk = ensureTokenState(state);
  const def = ensureDefenseState(state);
  const fsState = ensureFarmDecorState(state);
  const harmony = computeHarmony(state);
  const tankCap = getTankCap(state);
  const nextPlot = state.plots.find((p) => !p.unlocked);
  const nextPondSlot = state.pond.slots.find((s) => !s.unlocked);
  const nextTank = TANK_LEVELS[state.resources.tankLevel] || null;
  const wellCooldownLeft = Math.max(
    0,
    Math.ceil((PUMP_COOLDOWN_MS - (now - (state.well.lastPumpAt || 0))) / 1000)
  );

  const plotsView = state.plots.map((p) => ({
    ...p,
    xpReq: getXpReq(p.level),
    speedBonusPct: Math.round((PLOT_SPEED_BONUS[p.level] || 0) * 100),
    qualityBonusPct: Math.round((PLOT_QUALITY_BONUS[p.level] || 0) * 100),
    moistureSavePct: Math.round((PLOT_MOISTURE_SAVE[p.level] || 0) * 100),
    isLagging: harmony.laggingPlotIds.includes(p.id),
    tendCooldownLeft: Math.max(0, Math.ceil((TEND_COOLDOWN_MS - (now - (p.lastTendAt || 0))) / 1000)),
    ready: Boolean(p.cropId && p.progressSec >= p.growNeedSec),
    pct: p.cropId && p.growNeedSec > 0 ? Math.min(100, Math.round((p.progressSec / p.growNeedSec) * 100)) : 0,
    unlockCost: p.unlocked ? 0 : PLOT_UNLOCK_COSTS[p.id] || 0,
  }));

  const pondSlotsView = state.pond.slots.map((s) => ({
    ...s,
    ready: Boolean(s.fishId && s.progressSec >= s.growNeedSec),
    pct: s.fishId && s.growNeedSec > 0 ? Math.min(100, Math.round((s.progressSec / s.growNeedSec) * 100)) : 0,
    unlockCost: s.unlocked ? 0 : POND_UNLOCK_COSTS[s.id] || 0,
  }));

  const seedMasteryView = CROP_IDS.map((id) => {
    const m = state.seedMastery[id];
    return {
      ...CROPS[id],
      level: m.level,
      xp: m.xp,
      xpReq: getXpReq(m.level),
      harvested: m.harvested,
      valueMult: SPECIES_VALUE_MULT[m.level] || 1.0,
      marketMult: state.market.prices[id] || 1.0,
      seedsOwned: state.inventory.seeds[id] || 0,
      produce: state.inventory.produce[id],
      isLagging: harmony.laggingCropIds.includes(id),
    };
  });

  const fishMasteryView = FISH_IDS.map((id) => {
    const m = state.fishMastery[id];
    return {
      ...FISH[id],
      level: m.level,
      xp: m.xp,
      xpReq: getXpReq(m.level),
      harvested: m.harvested,
      valueMult: SPECIES_VALUE_MULT[m.level] || 1.0,
      marketMult: state.market.prices[id] || 1.0,
      fryOwned: state.inventory.fry[id] || 0,
      caught: state.inventory.fishCaught[id],
      isLagging: harmony.laggingFishIds.includes(id),
    };
  });

  // Enrich model breakdown with $/1M pricing and computed USD spend
  const modelBreakdownView = Object.entries(tk.modelBreakdown || {})
    .filter(([k]) => k && k !== '\\')
    .map(([modelName, d]) => {
      const pricing = resolveModelPricing(modelName, tk.customPricing);
      const totalTok = (d.input || 0) + (d.output || 0) + (d.cache || 0);
      return {
        model: modelName,
        platform: d.platform || 'antigravity',
        turns: d.turns || 0,
        input: d.input || 0,
        output: d.output || 0,
        cache: d.cache || 0,
        totalTokens: totalTok,
        costUsd: Number((d.costUsd || 0).toFixed(4)),
        pricingId: pricing.id,
        pricingLabel: pricing.label,
        vendor: pricing.vendor,
        inputPer1M: pricing.inputPer1M,
        cachePer1M: pricing.cachePer1M,
        outputPer1M: pricing.outputPer1M,
      };
    })
    .sort((a, b) => b.totalTokens - a.totalTokens);

  const platformsView = AIGC_PLATFORMS.map((p) => {
    const stats = tk.platformBreakdown?.[p.id] || { turns: 0, input: 0, output: 0, cache: 0, costUsd: 0 };
    const detected = (tk.detectedPlatforms || []).includes(p.id);
    return {
      ...p,
      detected,
      turns: stats.turns || 0,
      totalTokens: (stats.input || 0) + (stats.output || 0) + (stats.cache || 0),
      costUsd: Number((stats.costUsd || 0).toFixed(4)),
    };
  });

  const totalTokensAll = (tk.totalInput || 0) + (tk.totalOutput || 0) + (tk.totalCache || 0);
  const todayTokensAll = (tk.todayInput || 0) + (tk.todayOutput || 0) + (tk.todayCache || 0);
  const manualRemainingSec = Math.max(0, Math.ceil(((tk.thinking.manualUntil || 0) - now) / 1000));

  return {
    now,
    quote: SLACK_QUOTES[Math.floor(now / 120000) % SLACK_QUOTES.length],
    lastToast,
    resources: {
      ...state.resources,
      tankCap,
      tankLabel: TANK_LEVELS[(state.resources.tankLevel || 1) - 1]?.label || '陶土水缸',
      nextTank,
      wellCooldownLeft,
    },
    weather: {
      ...WEATHERS[state.weather.current],
      nextChangeInSec: Math.max(0, Math.ceil(((state.weather.nextChangeAt || now) - now) / 1000)),
    },
    thinking: {
      active: Boolean(tk.thinking.active),
      boostMult: THINKING_BOOST_MULT,
      source: tk.thinking.source || 'ai',
      model: tk.thinking.model || '活跃会话',
      manualRemainingSec,
      totalBoostSec: tk.thinking.totalBoostSec || 0,
    },
    harmony,
    plots: plotsView,
    nextPlotCost: nextPlot ? PLOT_UNLOCK_COSTS[nextPlot.id] : null,
    nextPlotId: nextPlot ? nextPlot.id : null,
    pond: {
      oxygen: Math.round(state.pond.oxygen),
      slots: pondSlotsView,
      nextSlotCost: nextPondSlot ? POND_UNLOCK_COSTS[nextPondSlot.id] : null,
      nextSlotId: nextPondSlot ? nextPondSlot.id : null,
      wildRipple: state.pond.wildRipple,
      nextRippleInSec: Math.max(0, Math.ceil(((state.pond.nextRippleAt || now) - now) / 1000)),
    },
    crops: seedMasteryView,
    fish: fishMasteryView,
    orders: state.orders,
    waterPacks: WATER_PACKS,
    coinWaterPack: COIN_WATER_PACK,
    decorations: DECORATIONS.map((d) => {
      const placedSpot = Object.keys(fsState.placedDecors).find(
        (sid) => fsState.placedDecors[sid] === d.id
      ) || null;
      return {
        ...d,
        owned: state.decorations.includes(d.id),
        placedSpot,
      };
    }),
    farmStyle: {
      equipped: { ...fsState.equipped },
      placedDecors: { ...fsState.placedDecors },
      spots: FARM_DECOR_SPOTS.map((s) => ({
        ...s,
        decorId: fsState.placedDecors[s.id] || null,
      })),
      slots: FARM_SKIN_SLOTS.map((slot) => ({
        slot,
        label: FARM_SKIN_SLOT_LABELS[slot],
        equippedId: fsState.equipped[slot],
        skins: (FARM_SKINS[slot] || []).map((sk) => ({
          ...sk,
          owned: fsState.ownedSkins.includes(`${slot}:${sk.id}`),
          equipped: fsState.equipped[slot] === sk.id,
        })),
      })),
    },
    wildCatchesCatalog: WILD_CATCHES.map((w) => ({
      ...w,
      count: state.inventory.wildCollection[w.id] || 0,
    })),
    marketNextShiftSec: Math.max(0, Math.ceil(((state.market.nextShiftAt || now) - now) / 1000)),
    stats: state.stats,
    defense: {
      ...def,
      harmonyAttackBonusPct: Math.min(18, Math.round(Math.max(0, harmony.avgPlotLv - 1) * 2)),
      plants: DEFENSE_PLANT_IDS.map((id) => DEFENSE_PLANTS[id]),
      zombies: DEFENSE_ZOMBIE_IDS.map((id) => DEFENSE_ZOMBIES[id]),
      wavePacks: DEFENSE_WAVE_PACKS,
    },
    tokens: {
      todayDate: tk.todayDate || '',
      todayInput: tk.todayInput || 0,
      todayOutput: tk.todayOutput || 0,
      todayCache: tk.todayCache || 0,
      todayTokensAll,
      todayCredits: tk.todayCredits || 0,
      todayTurns: tk.todayTurns || 0,
      todayCostUsd: Number((tk.todayCostUsd || 0).toFixed(4)),
      totalInput: tk.totalInput || 0,
      totalOutput: tk.totalOutput || 0,
      totalCache: tk.totalCache || 0,
      totalTokensAll,
      totalCreditsEarned: tk.totalCreditsEarned || 0,
      totalCostUsd: Number((tk.totalCostUsd || 0).toFixed(4)),
      remainderEff: tk.remainderEff || 0,
      perCreditEff: EFFECTIVE_TOKENS_PER_CREDIT,
      perTurnSoftCap: PER_TURN_SOFT_CAP,
      cloudRainCharge: tk.cloudRainCharge || 0,
      modelBreakdown: modelBreakdownView,
      platforms: platformsView,
      pricingCatalog: buildPricingTableView(tk.customPricing),
      recentFeed: tk.recentFeed || [],
      bridgePath: tk.bridgePath || '',
      customWatchers: (tk.customWatchers || []).map((w) => ({
        ...w,
        detected: (tk.detectedPlatforms || []).includes(w.name || w.id),
      })),
    },
    log: (state.log || []).slice(0, 14),
  };
}

const LOCK_SLEEP_BUF = typeof SharedArrayBuffer === 'function'
  ? new Int32Array(new SharedArrayBuffer(4))
  : null;

function syncSleepMs(ms) {
  const wait = Math.max(1, Math.floor(ms));
  if (LOCK_SLEEP_BUF) {
    try {
      Atomics.wait(LOCK_SLEEP_BUF, 0, 0, wait);
      return;
    } catch {}
  }
  const end = Date.now() + wait;
  while (Date.now() < end) {
    // fallback only when SharedArrayBuffer is unavailable
  }
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

function tryClearStaleLock(lockPath, staleMs = 15_000) {
  try {
    const stat = fs.statSync(lockPath);
    let ownerPid = 0;
    try {
      const parsed = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
      ownerPid = Number(parsed?.pid) || 0;
    } catch {}
    const expired = Date.now() - stat.mtimeMs > staleMs;
    const deadOwner = ownerPid > 0 && ownerPid !== process.pid && !isPidAlive(ownerPid);
    if (expired || deadOwner) {
      fs.unlinkSync(lockPath);
      return true;
    }
  } catch {}
  return false;
}

function withStateLock(lockPath, fn, timeoutMs = 4000) {
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });
  const deadline = Date.now() + timeoutMs;
  let acquired = false;

  while (Date.now() < deadline) {
    try {
      const fd = fs.openSync(lockPath, 'wx');
      try {
        fs.writeSync(fd, `${JSON.stringify({ pid: process.pid, at: Date.now() })}\n`);
      } finally {
        fs.closeSync(fd);
      }
      acquired = true;
      break;
    } catch (err) {
      if (err?.code !== 'EEXIST') break;
      if (tryClearStaleLock(lockPath)) continue;
      syncSleepMs(12 + Math.floor(Math.random() * 18));
    }
  }

  try {
    return fn();
  } finally {
    if (acquired) {
      try {
        const cur = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
        if (cur?.pid === process.pid) fs.unlinkSync(lockPath);
      } catch {
        try { fs.unlinkSync(lockPath); } catch {}
      }
    }
  }
}

export class FarmStore {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.filePath = path.join(dataDir, 'state.json');
    this.lockPath = path.join(dataDir, 'state.lock');
    this.lastDiskMtimeMs = -1;
    this.lastDiskSize = -1;
    this.saveSeq = 0;
    fs.mkdirSync(dataDir, { recursive: true });
    withStateLock(this.lockPath, () => {
      this.state = this.load();
      syncAndTick(this.state, this.dataDir);
      this.save();
    });
  }

  recordDiskSig() {
    try {
      const st = fs.statSync(this.filePath);
      this.lastDiskMtimeMs = st.mtimeMs;
      this.lastDiskSize = st.size;
    } catch {
      this.lastDiskMtimeMs = -1;
      this.lastDiskSize = -1;
    }
  }

  reloadIfChangedOnDisk() {
    try {
      const st = fs.statSync(this.filePath);
      if (st.mtimeMs !== this.lastDiskMtimeMs || st.size !== this.lastDiskSize) {
        this.state = this.load();
      }
    } catch {
      if (!this.state) this.state = createInitialState();
    }
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const st = fs.statSync(this.filePath);
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && Array.isArray(parsed.plots)) {
          this.lastDiskMtimeMs = st.mtimeMs;
          this.lastDiskSize = st.size;
          return parsed;
        }
      }
    } catch {}
    this.lastDiskMtimeMs = -1;
    this.lastDiskSize = -1;
    return createInitialState();
  }

  save() {
    const tmp = `${this.filePath}.${process.pid}.${++this.saveSeq}.tmp`;
    const serialized = JSON.stringify(this.state);
    try {
      fs.mkdirSync(this.dataDir, { recursive: true });
      fs.writeFileSync(tmp, serialized, 'utf8');
      let renamed = false;
      for (let attempt = 0; attempt < 6; attempt++) {
        try {
          fs.renameSync(tmp, this.filePath);
          renamed = true;
          break;
        } catch (err) {
          if (attempt < 5 && (err?.code === 'EPERM' || err?.code === 'EBUSY' || err?.code === 'EACCES')) {
            syncSleepMs(15);
            continue;
          }
          throw err;
        }
      }
      if (!renamed) fs.writeFileSync(this.filePath, serialized, 'utf8');
    } catch {
      try {
        fs.writeFileSync(this.filePath, serialized, 'utf8');
      } catch {}
    } finally {
      try {
        if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      } catch {}
      this.recordDiskSig();
    }
  }

  syncSnapshot(toast = null) {
    return withStateLock(this.lockPath, () => {
      const now = Date.now();
      this.reloadIfChangedOnDisk();
      syncAndTick(this.state, this.dataDir, now);
      this.save();
      return buildViewSnapshot(this.state, now, toast);
    });
  }

  runAction(action, payload = {}) {
    return withStateLock(this.lockPath, () => {
      const now = Date.now();
      this.reloadIfChangedOnDisk();
      const res = performAction(this.state, action, payload, now, this.dataDir);
      this.save();
      const snapshot = buildViewSnapshot(this.state, now, {
        ok: res.ok,
        text: res.message,
        at: now,
      });
      return { result: res, snapshot };
    });
  }
}
