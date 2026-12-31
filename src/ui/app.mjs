import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
  applyHostFonts,
} from '@modelcontextprotocol/ext-apps';
import {
  uiIcon,
  cropSvg,
  fishSvg,
  fishInnerGroup,
  eventSvg,
  decorSvg,
  skinPreviewSvg,
  defensePlantSvg,
  defenseZombieSvg,
} from './art.mjs';
import { renderFarmSceneSvg } from './farm-scene.mjs';
import { PROP_ART } from './farm-art-data.mjs';
import { getDefenseEngine } from './defense.mjs';

const APP_VERSION = typeof __TOKEN_FARM_VERSION__ === 'string' ? __TOKEN_FARM_VERSION__ : '3.3.0';
const VALID_TABS = new Set(['farm', 'pond', 'defense', 'market', 'mastery']);
const app = new App({ name: 'Token Farm', version: APP_VERSION }, {});
const isStandaloneHttp = Boolean(window.__TOKEN_FARM_HTTP__ || window.parent === window);

function readTabFromLocation() {
  try {
    const params = new URLSearchParams(window.location.search || '');
    const qTab = (params.get('tab') || '').trim().toLowerCase();
    if (VALID_TABS.has(qTab)) return qTab;
    const rawHash = String(window.location.hash || '').replace(/^#/, '').trim();
    if (rawHash) {
      if (VALID_TABS.has(rawHash.toLowerCase())) return rawHash.toLowerCase();
      const hParams = new URLSearchParams(rawHash);
      const hTab = (hParams.get('tab') || '').trim().toLowerCase();
      if (VALID_TABS.has(hTab)) return hTab;
    }
  } catch {}
  return null;
}

const uiState = {
  snap: null,
  tab: 'farm', // 'farm' | 'pond' | 'defense' | 'market' | 'mastery'
  selectedCrop: 'bokchoy',
  selectedFish: 'shrimp',
  selectedPlotId: 1,
  farmTool: 'smart', // 'smart' | 'plant' | 'water' | 'pond_water' | 'tend' | 'harvest'
  decorateMode: false,
  decorateSubTab: 'props', // 'props' | 'skins'
  decorateSkinSlot: 'house',
  selectedDecorId: null,
  showWaterShop: false,
  bossMode: false,
  theme: 'light',
  busy: false,
  toast: null,
  toastTimer: null,
  reelActive: false,
  reelPos: 0.1,
  reelDir: 1,
  reelRaf: null,
  editingPriceId: null,
  extForm: {
    platform: 'deepseek',
    model: 'deepseek-r1',
    inputTokens: '12000',
    outputTokens: '3500',
    cacheTokens: '0',
  },
  watcherForm: {
    name: '',
    path: '',
    defaultModel: 'deepseek-r1',
  },
  relayPlatform: 'dsh',
  relayModel: 'deepseek-r1',
};

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtNum(n) {
  const num = Number(n) || 0;
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 10_000) return `${(num / 1000).toFixed(1)}k`;
  return num.toLocaleString('en-US');
}

function fmtUsd(n) {
  const v = Number(n) || 0;
  if (v === 0) return '$0.00';
  if (v < 0.01) return `$${v.toFixed(4)}`;
  return `$${v.toFixed(2)}`;
}

function fmtRate(n) {
  const v = Number(n) || 0;
  if (v < 0.1 && v > 0) return `$${v.toFixed(3)}`;
  return `$${v.toFixed(2)}`;
}

function fmtSec(sec) {
  const s = Math.max(0, Math.ceil(Number(sec) || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r > 0 ? `${m}m${String(r).padStart(2, '0')}s` : `${m}m`;
}

function showToast(text, ok = true) {
  uiState.toast = { text, ok, at: Date.now() };
  if (uiState.toastTimer) clearTimeout(uiState.toastTimer);
  uiState.toastTimer = setTimeout(() => {
    uiState.toast = null;
    if (!uiState.reelActive && !isInputFocused()) render();
  }, 4400);
}

function isInputFocused() {
  const el = document.activeElement;
  return Boolean(el && ['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName));
}

function applySnapshot(snap, initialTab = null) {
  if (!snap || typeof snap !== 'object') return;
  uiState.snap = snap;
  if (initialTab && ['farm', 'pond', 'defense', 'market', 'mastery'].includes(initialTab)) {
    uiState.tab = initialTab;
  }
  if (snap.lastToast && snap.lastToast.text) {
    showToast(snap.lastToast.text, snap.lastToast.ok !== false);
  }
  if (uiState.tab === 'defense' && !uiState.bossMode && document.getElementById('pvz-canvas-slot')) {
    updateTopbarInPlace(snap);
    getDefenseEngine().syncSnapshot(snap);
    return;
  }
  if (!uiState.reelActive && !isInputFocused()) render();
}

let defenseQueue = Promise.resolve();

function updateTopbarInPlace(snap) {
  if (!snap) return;
  const res = snap.resources || {};
  const tk = snap.tokens || {};
  const tokEl = document.querySelector('[data-top-pill="token"]');
  const coinEl = document.querySelector('[data-top-pill="coin"]');
  const waterEl = document.querySelector('[data-top-pill="water"]');
  const totalTokEl = document.querySelector('[data-top-total-tok="1"]');
  const totalUsdEl = document.querySelector('[data-top-total-usd="1"]');
  if (tokEl) tokEl.innerHTML = `${uiIcon('bolt', 13)} ${res.tokenEnergy} 能量`;
  if (coinEl) coinEl.innerHTML = `${uiIcon('coin', 13)} ${res.coins} 币`;
  if (waterEl) waterEl.innerHTML = `${uiIcon('drop', 13)} ${res.water}/${res.tankCap} 水`;
  if (totalTokEl) totalTokEl.textContent = fmtNum(tk.totalTokensAll);
  if (totalUsdEl) totalUsdEl.textContent = fmtUsd(tk.totalCostUsd);
  const packMap = {};
  for (const pk of snap.defense?.wavePacks || []) packMap[pk.id] = pk.costTokens;
  for (const b of document.querySelectorAll('[data-act="def_summon_wave"]')) {
    const cost = packMap[b.dataset.pack] || 9999;
    b.disabled = (res.tokenEnergy || 0) < cost;
  }
}

async function rawCallServer(toolName, args = {}) {
  if (isStandaloneHttp) {
    const url = toolName === 'app_action' ? '/api/action' : '/api/sync';
    const resp = await fetch(url, {
      method: toolName === 'app_action' ? 'POST' : 'GET',
      headers: toolName === 'app_action' ? { 'Content-Type': 'application/json' } : undefined,
      body: toolName === 'app_action' ? JSON.stringify(args) : undefined,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    return data?.structuredContent || data;
  }
  const res = await app.callServerTool({ name: toolName, arguments: args });
  return res?.structuredContent || null;
}

function callDefenseAction(action, payload = {}, showToastOnDone = false) {
  const task = defenseQueue.then(async () => {
    try {
      const snap = await rawCallServer('app_action', { action, payload });
      if (!snap) return null;
      uiState.snap = snap;
      updateTopbarInPlace(snap);
      getDefenseEngine().syncSnapshot(snap);
      if (showToastOnDone && snap.lastToast?.text) {
        showToast(snap.lastToast.text, snap.lastToast.ok !== false);
        const toastEl = document.getElementById('pvz-inline-toast');
        if (toastEl) {
          toastEl.textContent = snap.lastToast.text;
          toastEl.className = `pvz-inline-toast show ${snap.lastToast.ok === false ? 'err' : 'ok'}`;
        }
      }
      return snap.lastToast?.ok === false ? null : snap;
    } catch (err) {
      showToast(`草坪同步失败：${err?.message || '请重试'}`, false);
      return null;
    }
  });
  defenseQueue = task.catch(() => {});
  return task;
}

async function callServer(toolName, args = {}) {
  if (uiState.busy) return null;
  uiState.busy = true;
  try {
    if (isStandaloneHttp) {
      const url = toolName === 'app_action' ? '/api/action' : '/api/sync';
      const resp = await fetch(url, {
        method: toolName === 'app_action' ? 'POST' : 'GET',
        headers: toolName === 'app_action' ? { 'Content-Type': 'application/json' } : undefined,
        body: toolName === 'app_action' ? JSON.stringify(args) : undefined,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const snap = data?.structuredContent || data;
      applySnapshot(snap);
      return snap;
    }
    const res = await app.callServerTool({ name: toolName, arguments: args });
    if (res?.structuredContent) {
      applySnapshot(res.structuredContent);
      return res.structuredContent;
    }
    return null;
  } catch (err) {
    showToast(`同步失败：${err?.message || '请稍后再试'}`, false);
    if (!uiState.reelActive && !isInputFocused()) render();
    return null;
  } finally {
    uiState.busy = false;
  }
}

async function doAction(action, payload = {}) {
  return callServer('app_action', { action, payload });
}

async function syncNow(silent = false) {
  if (uiState.busy || uiState.reelActive || (silent && isInputFocused())) return;
  const beforeEnergy = uiState.snap?.resources?.tokenEnergy ?? 0;
  const snap = await callServer('app_sync_state', {});
  if (!silent && snap) {
    const diff = (snap.resources?.tokenEnergy ?? 0) - beforeEnergy;
    const thinkMsg = snap.thinking?.active ? '，检测到工作 AI 思考中（1.50x 加速）' : '';
    if (diff > 0) {
      showToast(`多平台 Token 同步完成，新增 +${diff} 能量${thinkMsg}`, true);
    } else {
      showToast(`已同步最新 AIGC 用量记录${thinkMsg}`, true);
    }
    render();
  }
}

function getPlotVisual(plot, cropMap) {
  if (!plot.cropId) {
    return {
      stage: 'empty',
      label: '空田 · 点击播种',
      sub: plot.lastCropId ? `上季：${cropMap[plot.lastCropId]?.name || ''}` : '肥沃待播',
      animCls: '',
    };
  }
  const crop = cropMap[plot.cropId];
  const pct = plot.pct || 0;
  if (plot.ready) {
    return {
      stage: 'mature',
      label: `${crop.name} · 可收获`,
      sub: '点击立即收割',
      animCls: 'ready-bounce',
    };
  }
  if (pct < 25) {
    return {
      stage: 'seed',
      label: `${crop.name} · 萌芽`,
      sub: `${pct}% · 剩 ${fmtSec(plot.growNeedSec - plot.progressSec)}`,
      animCls: '',
    };
  }
  if (pct < 65) {
    return {
      stage: 'sprout',
      label: `${crop.name} · 抽叶`,
      sub: `${pct}% · 剩 ${fmtSec(plot.growNeedSec - plot.progressSec)}`,
      animCls: 'sway',
    };
  }
  return {
    stage: 'growing',
    label: `${crop.name} · 挂果`,
    sub: `${pct}% · 剩 ${fmtSec(plot.growNeedSec - plot.progressSec)}`,
    animCls: 'sway',
  };
}

function renderBossMode(snap) {
  const tk = snap.tokens;
  const models = tk.modelBreakdown || [];
  const recent = (tk.recentFeed || []).slice(0, 10);
  return `
    <div class="boss-screen">
      <div class="boss-header">
        <div>
          <strong>AIGC_MULTI_PROVIDER_TELEMETRY v${esc(APP_VERSION)}</strong>
          &nbsp;|&nbsp; THINKING: <span style="color:var(--think)">${snap.thinking.active ? 'ACTIVE_INFERENCE' : 'IDLE'}</span>
          &nbsp;|&nbsp; DATE: ${esc(tk.todayDate)}
        </div>
        <button class="icon-btn" data-act="toggle_boss">[ESC] Resume Panel</button>
      </div>
      <div class="kpi-grid">
        <div class="kpi-box"><div class="kpi-label">TOTAL_TOKENS_ALL</div><div class="kpi-val">${fmtNum(tk.totalTokensAll)}</div></div>
        <div class="kpi-box"><div class="kpi-label">EST_TOTAL_COST_USD</div><div class="kpi-val">${fmtUsd(tk.totalCostUsd)}</div></div>
        <div class="kpi-box"><div class="kpi-label">TODAY_TOKENS</div><div class="kpi-val">${fmtNum(tk.todayTokensAll)}</div></div>
        <div class="kpi-box"><div class="kpi-label">TODAY_COST_USD</div><div class="kpi-val">${fmtUsd(tk.todayCostUsd)}</div></div>
      </div>
      <div style="margin-bottom:6px;font-weight:700;font-size:11.5px;color:var(--text-muted)">MODEL_BILLING_BREAKDOWN ($/1M TOKENS)</div>
      <div class="data-table-wrap" style="margin-bottom:12px;">
        <table class="data-table">
          <thead>
            <tr><th>Model</th><th>Calls</th><th>Total Tokens</th><th>Rate In/Cache/Out (1M)</th><th>Est. USD</th></tr>
          </thead>
          <tbody>
            ${models.length ? models.map((m) => `
              <tr>
                <td>${esc(m.model)}</td>
                <td class="num">${m.turns}</td>
                <td class="num">${fmtNum(m.totalTokens)}</td>
                <td class="num">${fmtRate(m.inputPer1M)} / ${fmtRate(m.cachePer1M)} / ${fmtRate(m.outputPer1M)}</td>
                <td class="num">${fmtUsd(m.costUsd)}</td>
              </tr>
            `).join('') : '<tr><td colspan="5">No records indexed.</td></tr>'}
          </tbody>
        </table>
      </div>
      <div style="margin-bottom:6px;font-weight:700;font-size:11.5px;color:var(--text-muted)">RECENT_INVOCATION_STREAM</div>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Timestamp</th><th>Platform</th><th>Model</th><th>In / Out / Cache</th><th>USD</th></tr></thead>
          <tbody>
            ${recent.length ? recent.map((r) => `
              <tr>
                <td class="num">${esc(String(r.at || '').replace('T', ' ').slice(0, 19))}</td>
                <td>${esc(r.platform || 'antigravity')}</td>
                <td>${esc(r.model)}</td>
                <td class="num">${fmtNum(r.inTok)} / ${fmtNum(r.outTok)} / ${fmtNum(r.cacheTok)}</td>
                <td class="num">${fmtUsd(r.costUsd || 0)}</td>
              </tr>
            `).join('') : '<tr><td colspan="5">Listening...</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderWaterDrawer(snap) {
  const res = snap.resources;
  return `
    <div class="drawer">
      <div class="drawer-title">
        <span>${uiIcon('drop', 14)} 灵泉买水与蓄水设施（当前 ${res.water}/${res.tankCap} · ${esc(res.tankLabel)}）</span>
        <button class="btn btn-xs" data-act="toggle_water_shop">收起</button>
      </div>
      <div class="shop-grid">
        ${snap.waterPacks.map((p) => `
          <div class="shop-card">
            <div>
              <div class="shop-card-name">${uiIcon(p.rainAll ? 'rain' : 'drop', 15)} ${esc(p.name)}</div>
              <div class="shop-card-desc">${esc(p.desc)}</div>
            </div>
            <button class="btn btn-xs token-btn" data-act="buy_water" data-pack="${esc(p.id)}" ${res.tokenEnergy < p.costTokens ? 'disabled' : ''}>
              ${uiIcon('bolt', 12)} ${p.costTokens} 能量购入 (+${p.water} 水)
            </button>
          </div>
        `).join('')}
        <div class="shop-card">
          <div>
            <div class="shop-card-name">${uiIcon('well', 15)} ${esc(snap.coinWaterPack.name)}</div>
            <div class="shop-card-desc">${esc(snap.coinWaterPack.desc)}</div>
          </div>
          <button class="btn btn-xs gold-btn" data-act="buy_water" data-pack="coin_bucket" ${res.coins < snap.coinWaterPack.costCoins || res.water >= res.tankCap ? 'disabled' : ''}>
            ${uiIcon('coin', 12)} ${snap.coinWaterPack.costCoins} 币挑水 (+${snap.coinWaterPack.water} 水)
          </button>
        </div>
        ${res.nextTank ? `
          <div class="shop-card">
            <div>
              <div class="shop-card-name">${uiIcon('plus', 14)} 升级：${esc(res.nextTank.label)}</div>
              <div class="shop-card-desc">蓄水上限提升至 ${res.nextTank.cap}，并附赠 8 水</div>
            </div>
            <button class="btn btn-xs token-btn" data-act="upgrade_tank" ${res.tokenEnergy < res.nextTank.costTokens ? 'disabled' : ''}>
              ${uiIcon('bolt', 12)} ${res.nextTank.costTokens} 能量升级
            </button>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function isDarkTheme() {
  return (
    uiState.theme === 'dark' ||
    document.documentElement.dataset.theme === 'dark' ||
    document.documentElement.classList.contains('dark')
  );
}

function renderDecorateWorkshop(snap) {
  const res = snap.resources;
  const decors = snap.decorations || [];
  const slots = snap.farmStyle?.slots || [];
  const spotLabelMap = Object.fromEntries((snap.farmStyle?.spots || []).map((s) => [s.id, s.label]));
  const ownedCount = decors.filter((d) => d.owned).length;
  const placedCount = decors.filter((d) => d.placedSpot).length;
  const selectedDecor = uiState.selectedDecorId
    ? decors.find((d) => d.id === uiState.selectedDecorId) || null
    : null;
  const activeSlotObj = slots.find((s) => s.slot === uiState.decorateSkinSlot) || slots[0] || null;

  return `
    <div class="decor-workshop">
      <div class="decor-ws-head">
        <div class="decor-ws-tabs">
          <button class="btn btn-xs ${uiState.decorateSubTab === 'props' ? 'primary' : ''}" data-act="set_decor_subtab" data-sub="props">
            ${uiIcon('decor', 13)} 庭院摆件 (${placedCount}/${ownedCount} 已摆 · 共 ${decors.length} 款)
          </button>
          <button class="btn btn-xs ${uiState.decorateSubTab === 'skins' ? 'primary' : ''}" data-act="set_decor_subtab" data-sub="skins">
            ${uiIcon('palette', 13)} 场景换装 (农舍 / 围栏 / 远景 / 水井)
          </button>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          ${uiState.decorateSubTab === 'props' && ownedCount > 0 ? `
            <button class="btn btn-xs" data-act="auto_arrange_decors" title="按景观层次自动摆放所有已购摆件">${uiIcon('sparkle', 12)} 一键摆景</button>
          ` : ''}
          <button class="btn btn-xs" data-act="toggle_decorate_mode">完成装修</button>
        </div>
      </div>

      ${uiState.decorateSubTab === 'props' ? `
        <div class="decor-ws-hint">
          ${selectedDecor
            ? `已选中「<strong>${esc(selectedDecor.name)}</strong>」${selectedDecor.placedSpot ? `（当前在${esc(spotLabelMap[selectedDecor.placedSpot] || '')}）` : '（在背包中）'} — 点击上方农场中的彩色光圈即可摆放或互换位置`
            : '点选下方任意已购摆件（或直接点上方院子里已摆的摆件），再点闪烁光圈即可自由摆放与移动位置。所有装扮均为纯视觉，零数值膨胀。'}
          ${selectedDecor && selectedDecor.placedSpot ? `
            <button class="btn btn-xs" style="margin-left:8px;" data-act="remove_decor" data-decor="${esc(selectedDecor.id)}">${uiIcon('box', 12)} 收回背包</button>
          ` : ''}
        </div>
        <div class="decor-prop-grid">
          ${decors.map((d) => {
            const isSel = uiState.selectedDecorId === d.id;
            const spotName = d.placedSpot ? spotLabelMap[d.placedSpot] || '已摆放' : '';
            return `
              <div class="decor-prop-card ${d.owned ? 'owned' : ''} ${isSel ? 'selected' : ''}">
                <div class="decor-prop-top">
                  <span class="decor-prop-icon">${decorSvg(d.id, 24)}</span>
                  <div style="flex:1;min-width:0;">
                    <div class="decor-prop-name">${esc(d.name)}</div>
                    <div class="decor-prop-desc">${esc(d.desc)}</div>
                  </div>
                </div>
                <div class="decor-prop-foot">
                  ${d.owned ? `
                    <span class="decor-status-tag ${d.placedSpot ? 'placed' : ''}">${d.placedSpot ? `在${esc(spotName)}` : '在背包'}</span>
                    <div style="display:flex;gap:4px;">
                      <button class="btn btn-xs ${isSel ? 'primary' : ''}" data-act="pick_decor" data-id="${esc(d.id)}">
                        ${isSel ? '点光圈放置' : d.placedSpot ? '移动' : '摆放'}
                      </button>
                      ${d.placedSpot ? `<button class="btn btn-xs" data-act="remove_decor" data-decor="${esc(d.id)}">收纳</button>` : ''}
                    </div>
                  ` : `
                    <span class="decor-status-tag">${d.zone === 'pond' ? '水上专景' : '庭院摆件'}</span>
                    <button class="btn btn-xs gold-btn" data-act="buy_decor" data-id="${esc(d.id)}" ${res.coins < d.costCoins ? 'disabled' : ''}>
                      ${uiIcon('coin', 11)} ${d.costCoins} 币添置
                    </button>
                  `}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="skin-slot-bar">
          ${slots.map((s) => `
            <button class="btn btn-xs ${uiState.decorateSkinSlot === s.slot ? 'primary' : ''}" data-act="select_skin_slot" data-slot="${esc(s.slot)}">
              ${esc(s.label)}
            </button>
          `).join('')}
        </div>
        ${activeSlotObj ? `
          <div class="decor-prop-grid">
            ${activeSlotObj.skins.map((sk) => `
              <div class="decor-prop-card ${sk.owned ? 'owned' : ''} ${sk.equipped ? 'selected' : ''}">
                <div class="decor-prop-top">
                  <span class="decor-prop-icon">${skinPreviewSvg(activeSlotObj.slot, sk.id, 34)}</span>
                  <div style="flex:1;min-width:0;">
                    <div class="decor-prop-name">${esc(sk.name)}</div>
                    <div class="decor-prop-desc">${esc(sk.desc)}</div>
                  </div>
                </div>
                <div class="decor-prop-foot">
                  ${sk.equipped
                    ? `<span class="decor-status-tag placed">使用中</span>`
                    : sk.owned
                      ? `<span class="decor-status-tag">已拥有</span><button class="btn btn-xs primary" data-act="equip_skin" data-slot="${esc(activeSlotObj.slot)}" data-skin="${esc(sk.id)}">立即换装</button>`
                      : `<span class="decor-status-tag">纯视觉换装</span><button class="btn btn-xs gold-btn" data-act="buy_skin" data-slot="${esc(activeSlotObj.slot)}" data-skin="${esc(sk.id)}" ${res.coins < sk.costCoins ? 'disabled' : ''}>${uiIcon('coin', 11)} ${sk.costCoins} 币换装</button>`}
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      `}
    </div>
  `;
}

function renderSelectedPlotHud(snap, cropMap) {
  const res = snap.resources;
  const plots = snap.plots || [];
  let plot = plots.find((p) => p.id === uiState.selectedPlotId) || plots.find((p) => p.unlocked) || plots[0];
  if (!plot) return '';

  if (!plot.unlocked) {
    const isNext = plot.id === snap.nextPlotId;
    return `
      <div class="plot-inspector">
        <div class="plot-insp-main">
          <strong>第 ${plot.id} 块待垦草地</strong>
          <span class="muted-note">${isNext ? `消耗 ${plot.unlockCost} 能量即可开垦为新农田` : '请先按顺序开垦前一块土地'}</span>
        </div>
        <div class="plot-insp-actions">
          ${isNext ? `<button class="btn btn-xs token-btn" data-act="buy_plot" ${res.tokenEnergy < plot.unlockCost ? 'disabled' : ''}>${uiIcon('bolt', 12)} ${plot.unlockCost} 能量开垦</button>` : ''}
        </div>
      </div>
    `;
  }

  const vis = getPlotVisual(plot, cropMap);
  const xpPct = plot.xpReq > 0 ? Math.min(100, Math.round((plot.xp / plot.xpReq) * 100)) : 100;
  const tierName = plot.level >= 10 ? '金边御田' : plot.level >= 7 ? '沃野黑土' : plot.level >= 4 ? '青石肥田' : '经典良田';
  const thinkingOn = Boolean(snap.thinking?.active);
  const isGrowingBoost = thinkingOn && plot.cropId && !plot.ready;

  return `
    <div class="plot-inspector" data-insp-plot="${plot.id}">
      <div class="plot-insp-main">
        <div class="plot-insp-title">
          <strong>#${plot.id} ${tierName}</strong>
          <span class="lv-pill ${plot.isLagging ? 'lag' : ''}" title="加速+${plot.speedBonusPct}% · 精品+${plot.qualityBonusPct}%">Lv.${plot.level}${plot.isLagging ? ' 扶持' : ''}</span>
          <span class="plot-insp-crop" data-insp-sub="${plot.id}">${esc(vis.label)} · ${esc(vis.sub)}${isGrowingBoost ? ' · 1.5x' : ''}</span>
        </div>
        <div class="plot-insp-meta num">
          <span>${uiIcon('drop', 11)} 湿度 ${Math.round(plot.moisture)}%</span>
          <span>地力 ${plot.soilFreshness}%</span>
          <span>地块 XP ${plot.level >= 10 ? 'MAX' : `${xpPct}%`}</span>
          <span>加速 +${plot.speedBonusPct}% · 精品 +${plot.qualityBonusPct}%</span>
        </div>
      </div>
      <div class="plot-insp-actions">
        ${!plot.cropId ? `<button class="btn btn-xs primary" data-act="plant" data-plot="${plot.id}">${uiIcon('leaf', 12)} 播 ${esc(cropMap[uiState.selectedCrop]?.name || '')}</button>` : ''}
        ${plot.ready ? `<button class="btn btn-xs primary" data-act="harvest_plot" data-plot="${plot.id}">${uiIcon('basket', 12)} 收获</button>` : ''}
        <button class="btn btn-xs" data-act="water_plot" data-plot="${plot.id}" ${plot.moisture >= 95 || res.water <= 0 ? 'disabled' : ''}>${uiIcon('drop', 11)} 浇水</button>
        ${res.pondWater > 0 ? `<button class="btn btn-xs" data-act="water_plot" data-plot="${plot.id}" data-pond="1" ${plot.moisture >= 95 ? 'disabled' : ''} title="富氧塘水：补湿 + 7 地块经验">${uiIcon('bubble', 11)} 肥田</button>` : ''}
        ${plot.level < 10 ? `<button class="btn btn-xs" data-act="tend_plot" data-plot="${plot.id}" ${plot.tendCooldownLeft > 0 || res.coins < 18 ? 'disabled' : ''} title="18 币松土：恢复地力 + 16 地块经验">${uiIcon('shovel', 11)} ${plot.tendCooldownLeft > 0 ? `${plot.tendCooldownLeft}s` : '松土'}</button>` : ''}
      </div>
    </div>
  `;
}

function renderFarmTab(snap) {
  const cropMap = Object.fromEntries(snap.crops.map((c) => [c.id, c]));
  const h = snap.harmony;
  const res = snap.resources;
  const readyCount = snap.plots.filter((p) => p.ready).length;
  const dryCount = snap.plots.filter((p) => p.unlocked && p.moisture < 75).length;
  const thinkingOn = Boolean(snap.thinking?.active);
  const placedCount = (snap.decorations || []).filter((d) => d.placedSpot).length;

  const tools = [
    { id: 'smart', icon: 'hand', label: '智能点地' },
    { id: 'plant', icon: 'leaf', label: '播种' },
    { id: 'water', icon: 'drop', label: '浇水' },
    { id: 'pond_water', icon: 'bubble', label: `肥田(${res.pondWater})` },
    { id: 'tend', icon: 'shovel', label: '松土(18币)' },
    { id: 'harvest', icon: 'basket', label: '收获' },
  ];

  return `
    <div class="harmony-bar">
      <div class="harmony-card ${h.plotAuraActive ? 'active' : ''}">
        <div class="harmony-head">
          <span>${uiIcon('land', 13)} 田地均衡度 <span class="num">${h.plotBalancePct}%</span></span>
          <span class="harmony-badge ${h.plotAuraActive ? '' : 'dim'}">${h.plotAuraActive ? '共振 +12%XP' : `最低 Lv.${h.minPlotLv}`}</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${h.plotBalancePct}%"></div></div>
      </div>
      <div class="harmony-card ${h.speciesAuraActive ? 'active' : ''}">
        <div class="harmony-head">
          <span>${uiIcon('leaf', 13)} 百草渔均衡 <span class="num">${h.speciesBalancePct}%</span></span>
          <span class="harmony-badge ${h.speciesAuraActive ? '' : 'dim'}">${h.speciesAuraActive ? '丰茂 +8%币' : `均 Lv.${h.avgSeedLv}`}</span>
        </div>
        <div class="progress-track"><div class="progress-fill gold" style="width:${h.speciesBalancePct}%"></div></div>
      </div>
    </div>

    <div class="farm-stage-shell ${uiState.decorateMode ? 'decorate-ring' : ''}">
      <div class="farm-stage-hud">
        <div class="stage-hud-left">
          <span class="stage-pill">${uiIcon(snap.weather.iconKey || 'sun', 12)} ${esc(snap.weather.name)}</span>
          ${thinkingOn ? `<span class="stage-pill think">${uiIcon('brain', 12)} 1.50x 思考加速中</span>` : ''}
          ${uiState.decorateMode ? `<span class="stage-pill decor">${uiIcon('palette', 12)} 装修模式 · 点光圈摆件</span>` : ''}
        </div>
        <div class="stage-hud-right">
          <button class="stage-btn" data-act="toggle_water_shop">${uiIcon('drop', 12)} 买水 (${res.water}/${res.tankCap})</button>
          <button class="stage-btn" data-act="water_all" ${dryCount === 0 || res.water <= 0 ? 'disabled' : ''}>${uiIcon('drop', 12)} 全浇${dryCount > 0 ? `(${dryCount})` : ''}</button>
          <button class="stage-btn ${readyCount > 0 ? 'primary' : ''}" data-act="harvest_all" ${readyCount === 0 ? 'disabled' : ''}>${uiIcon('basket', 12)} 全收${readyCount > 0 ? `(${readyCount})` : ''}</button>
          <button class="stage-btn ${uiState.decorateMode ? 'decor-on' : ''}" data-act="toggle_decorate_mode">
            ${uiIcon('palette', 12)} ${uiState.decorateMode ? '退出装修' : `装修庭院${placedCount > 0 ? ` (${placedCount})` : ''}`}
          </button>
        </div>
      </div>

      <div class="farm-scene-viewport">
        ${renderFarmSceneSvg(snap, {
          selectedPlotId: uiState.selectedPlotId,
          activeTool: uiState.farmTool,
          decorateMode: uiState.decorateMode,
          selectedDecorId: uiState.selectedDecorId,
          isDark: isDarkTheme(),
        })}
      </div>

      <div class="farm-tool-dock">
        <div class="tool-dock-group">
          ${tools.map((t) => `
            <button class="tool-pill ${!uiState.decorateMode && uiState.farmTool === t.id ? 'active' : ''}"
                    data-act="select_farm_tool" data-tool="${t.id}">
              ${uiIcon(t.icon, 13)} <span>${t.label}</span>
            </button>
          `).join('')}
        </div>
        <div class="tool-dock-right">
          ${snap.nextPlotCost ? `
            <button class="btn btn-xs token-btn" data-act="buy_plot" ${res.tokenEnergy < snap.nextPlotCost ? 'disabled' : ''}>
              ${uiIcon('land', 12)} 开垦 #${snap.nextPlotId} (${snap.nextPlotCost}能)
            </button>
          ` : '<span class="harmony-badge">12 块良田全满</span>'}
        </div>
      </div>
    </div>

    ${uiState.showWaterShop ? renderWaterDrawer(snap) : ''}
    ${uiState.decorateMode ? renderDecorateWorkshop(snap) : renderSelectedPlotHud(snap, cropMap)}

    <div class="picker-section">
      <div class="picker-header">
        <span>${uiIcon('leaf', 13)} 种子袋（选中后直接点上方 2.5D 空地播种；无库存自动扣农庄币）</span>
        <span>全品种净利均等 ~4.5 币/分 · 轮作 +25% XP</span>
      </div>
      <div class="picker-strip">
        ${snap.crops.map((c) => `
          <button class="seed-chip ${uiState.selectedCrop === c.id ? 'selected' : ''} ${c.isLagging ? 'lagging' : ''}"
                  data-act="select_crop" data-id="${esc(c.id)}" title="${esc(c.synergyText)}">
            ${cropSvg(c.id, 'mature', false, 30)}
            <div class="seed-chip-info">
              <div class="seed-chip-top">
                <span>${esc(c.name)}</span>
                <span style="font-size:10px;color:var(--text-muted)">Lv.${c.level}</span>
              </div>
              <div class="seed-chip-meta num">
                <span>${fmtSec(c.growSec)}</span>
                <span>${c.seedsOwned > 0 ? `包 x${c.seedsOwned}` : `${c.seedCost}币`}</span>
              </div>
            </div>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

function renderPondSvg(snap) {
  const activeFish = snap.pond.slots.filter((s) => s.unlocked && s.fishId);
  const hasBridge = snap.decorations.some((d) => d.id === 'bridge' && d.owned);
  const hasLantern = snap.decorations.some((d) => d.id === 'lantern' && d.owned);
  const hasKoinobori = snap.decorations.some((d) => d.id === 'koinobori' && d.owned);
  const rip = snap.pond.wildRipple;
  const thinkingOn = Boolean(snap.thinking?.active);

  const lanes = [62, 98, 134, 78, 118, 152];
  const fishSprites = activeFish.map((slot, idx) => {
    const y = lanes[idx % lanes.length];
    const baseDur = 9.5 + (idx % 3) * 3.2;
    const dur = thinkingOn ? (baseDur * 0.72).toFixed(1) : baseDur.toFixed(1);
    const x1 = 68 + (idx * 60) % 165;
    const x2 = 505 - (idx * 42) % 140;
    return `
      <g>
        <animateTransform attributeName="transform" type="translate"
          values="${x1} ${y}; ${x2} ${y - 6}; ${x1} ${y}" dur="${dur}s" repeatCount="indefinite" />
        <ellipse cx="0" cy="14" rx="16" ry="4.5" fill="rgba(0,0,0,0.18)" />
        ${fishInnerGroup(slot.fishId)}
        ${slot.ready ? '<circle cx="0" cy="0" r="20" fill="none" stroke="#f5cb5c" stroke-width="1.5" stroke-dasharray="3 3"/>' : ''}
      </g>
    `;
  }).join('');

  return `
    <svg class="pond-svg" viewBox="0 0 600 205" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="pondWaterGlow" cx="50%" cy="32%" r="68%">
          <stop offset="0%" stop-color="rgba(162,240,248,0.28)" />
          <stop offset="100%" stop-color="rgba(10,48,64,0.18)" />
        </radialGradient>
      </defs>
      <rect width="600" height="205" fill="url(#pondWaterGlow)" />
      <!-- Submerged riverbed pebbles -->
      <g opacity="0.22" fill="#0c2d38">
        <ellipse cx="110" cy="182" rx="22" ry="7"/><ellipse cx="145" cy="188" rx="14" ry="5"/>
        <ellipse cx="468" cy="184" rx="26" ry="8"/><ellipse cx="320" cy="190" rx="18" ry="5"/>
      </g>
      <!-- Ambient ripples -->
      <ellipse cx="145" cy="84" rx="52" ry="13" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.4">
        <animate attributeName="rx" values="26;66;26" dur="6s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.34;0.05;0.34" dur="6s" repeatCount="indefinite" />
      </ellipse>
      <ellipse cx="450" cy="142" rx="46" ry="12" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1.4">
        <animate attributeName="rx" values="22;58;22" dur="7.5s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.3;0.05;0.3" dur="7.5s" repeatCount="indefinite" />
      </ellipse>
      <!-- Custom vector lily pads & lotus blossom -->
      <g opacity="0.9">
        <circle cx="84" cy="52" r="22" fill="#3f9460" />
        <path d="M84 52 L106 46 L101 60 Z" fill="var(--pond-top)" />
        <circle cx="516" cy="68" r="24" fill="#368555" />
        <path d="M516 68 L493 60 L496 76 Z" fill="var(--pond-top)" />
        <path d="M516 62 C508 58 506 49 512 46 C514 50 515 56 516 62Z" fill="#e07eb0"/>
        <path d="M516 62 C524 58 526 49 520 46 C518 50 517 56 516 62Z" fill="#e07eb0"/>
        <path d="M516 62 C510 54 512 44 516 41 C520 44 522 54 516 62Z" fill="#f7b8d8"/>
      </g>
      ${hasBridge ? `
        <image href="${PROP_ART.bridge}" x="210" y="-8" width="180" height="106" preserveAspectRatio="xMidYMid meet" opacity="0.96"/>
      ` : ''}
      ${hasLantern ? `
        <image href="${PROP_ART.lantern}" x="18" y="8" width="52" height="66" preserveAspectRatio="xMidYMid meet"/>
      ` : ''}
      ${hasKoinobori ? `
        <image href="${PROP_ART.koinobori}" x="528" y="6" width="60" height="72" preserveAspectRatio="xMidYMid meet"/>
      ` : ''}
      <!-- Rising oxygen bubbles -->
      <circle cx="240" cy="180" r="3" fill="rgba(255,255,255,0.48)">
        <animate attributeName="cy" values="188;34" dur="4.8s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.65;0" dur="4.8s" repeatCount="indefinite" />
      </circle>
      <circle cx="372" cy="176" r="2.5" fill="rgba(255,255,255,0.42)">
        <animate attributeName="cy" values="188;42" dur="6.2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.55;0" dur="6.2s" repeatCount="indefinite" />
      </circle>
      ${fishSprites}
      ${rip ? `
        <g>
          <circle cx="300" cy="112" r="10" fill="none" stroke="#ffe47a" stroke-width="2.4">
            <animate attributeName="r" values="8;34" dur="1.35s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.95;0" dur="1.35s" repeatCount="indefinite" />
          </circle>
          <circle cx="300" cy="112" r="5" fill="#ffe47a" opacity="0.85"/>
        </g>
      ` : ''}
    </svg>
  `;
}

function renderPondTab(snap) {
  const fishMap = Object.fromEntries(snap.fish.map((f) => [f.id, f]));
  const res = snap.resources;
  const rip = snap.pond.wildRipple;

  return `
    <div class="pond-scene-wrap">
      ${renderPondSvg(snap)}
      <div class="pond-hud">
        <span class="pond-pill">${uiIcon('bubble', 13)} 水体含氧 <span class="num">${snap.pond.oxygen}%</span></span>
        <span class="pond-pill" data-pond-ripple-label="1">${uiIcon('hook', 13)} ${rip ? '野生鱼冒泡中' : `下一波冒泡 ~${fmtSec(snap.pond.nextRippleInSec)}`}</span>
      </div>
      ${rip && !uiState.reelActive ? `
        <button class="ripple-cta" data-act="start_reel">${uiIcon('hook', 14)} 野生鱼咬钩，点此收竿</button>
      ` : ''}
      ${uiState.reelActive && rip ? `
        <div class="reel-box">
          <div style="font-weight:700;font-size:13px;">瞄准绿色水花区，按「收竿」或空格键</div>
          <div class="reel-track">
            <div class="reel-zone" style="left:${Math.round(rip.zoneStart * 100)}%;width:${Math.round(rip.zoneWidth * 100)}%"></div>
            <div id="reel-cursor" class="reel-cursor" style="left:${Math.round(uiState.reelPos * 100)}%"></div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn primary" data-act="finish_reel">${uiIcon('hook', 14)} 立刻收竿</button>
            <button class="btn" data-act="cancel_reel">放手</button>
          </div>
        </div>
      ` : ''}
    </div>

    <div class="toolbar">
      <button class="btn water-btn" data-act="refresh_pond" ${res.water < 2 ? 'disabled' : ''}>
        ${uiIcon('drop', 14)} 换水增氧 (2 水 -> 100%氧 + 2 塘水)
      </button>
      <button class="btn" data-act="feed_pond" ${res.bugs <= 0 ? 'disabled' : ''}>
        ${uiIcon('bug', 14)} 撒虫饵加速 (剩 ${res.bugs} 份)
      </button>
      ${snap.pond.nextSlotCost ? `
        <button class="btn token-btn" data-act="buy_pond_slot" ${res.tokenEnergy < snap.pond.nextSlotCost ? 'disabled' : ''}>
          ${uiIcon('plus', 13)} 扩建第 ${snap.pond.nextSlotId} 水位 (${snap.pond.nextSlotCost} 能量)
        </button>
      ` : ''}
    </div>

    <div class="picker-section">
      <div class="picker-header">
        <span>${uiIcon('fish', 14)} 选择鱼苗（点空水位放流；收获产出富氧塘泥水肥田）</span>
        <span>全鱼种均产 ~4.5 币/分 · 满级生态特性</span>
      </div>
      <div class="picker-strip">
        ${snap.fish.map((f) => `
          <button class="seed-chip ${uiState.selectedFish === f.id ? 'selected' : ''} ${f.isLagging ? 'lagging' : ''}"
                  data-act="select_fish" data-id="${esc(f.id)}" title="${esc(f.aquaponicsNote)}">
            ${fishSvg(f.id, 32)}
            <div class="seed-chip-info">
              <div class="seed-chip-top">
                <span>${esc(f.name)}</span>
                <span style="font-size:10px;color:var(--text-muted)">Lv.${f.level}</span>
              </div>
              <div class="seed-chip-meta num">
                <span>${fmtSec(f.growSec)}</span>
                <span>${f.fryOwned > 0 ? `苗 x${f.fryOwned}` : `${f.fryCost}币`}</span>
              </div>
            </div>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="pond-grid">
      ${snap.pond.slots.map((s) => {
        if (!s.unlocked) {
          const isNext = s.id === snap.pond.nextSlotId;
          return `
            <div class="pond-slot-card locked">
              <div style="color:var(--text-faint)">${uiIcon(isNext ? 'fish' : 'lock', 22)}</div>
              <div style="font-weight:700;">第 ${s.id} 号深水湾</div>
              ${isNext ? `
                <button class="btn btn-xs token-btn" data-act="buy_pond_slot" ${res.tokenEnergy < s.unlockCost ? 'disabled' : ''}>
                  ${uiIcon('bolt', 12)} ${s.unlockCost} 能量扩建
                </button>
              ` : `<div style="font-size:10.5px;color:var(--text-faint);">需先扩建上一水位</div>`}
            </div>
          `;
        }
        const f = s.fishId ? fishMap[s.fishId] : null;
        return `
          <div class="pond-slot-card ${s.ready ? 'ready' : ''}">
            <div class="plot-head">
              <span>水湾 #${s.id}</span>
              ${s.fedBoostSec > 0 ? `<span class="harmony-badge">饱食 +25% (${Math.ceil(s.fedBoostSec)}s)</span>` : ''}
            </div>
            ${f ? `
              <div style="display:flex;align-items:center;gap:8px;margin:2px 0;">
                ${fishSvg(f.id, 42)}
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:700;">${esc(f.name)} <span style="font-size:11px;color:var(--text-muted)">Lv.${f.level}</span></div>
                  <div style="font-size:11px;color:var(--text-muted);" class="num" data-slot-sub="${s.id}">${s.ready ? '肥美可捞' : `${s.pct}% · 剩 ${fmtSec(s.growNeedSec - s.progressSec)}`}</div>
                </div>
              </div>
              <div class="progress-track"><div class="progress-fill ${s.ready ? 'gold' : 'water'}" data-slot-bar="${s.id}" style="width:${s.pct}%"></div></div>
              ${s.ready ? `<button class="btn btn-xs primary" data-act="harvest_fish" data-slot="${s.id}">${uiIcon('basket', 12)} 起网捞鱼 (+塘水)</button>` : `<div style="font-size:10.5px;color:var(--text-faint);">${esc(f.aquaponicsNote)}</div>`}
            ` : `
              <div style="text-align:center;padding:12px 0;color:var(--text-muted);">
                <button class="btn btn-xs water-btn" data-act="stock_fish" data-slot="${s.id}">
                  ${uiIcon('plus', 12)} 放流 ${esc(fishMap[uiState.selectedFish]?.name || '')}
                </button>
              </div>
            `}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderMarketTab(snap) {
  const cropMap = Object.fromEntries(snap.crops.map((c) => [c.id, c]));
  const fishMap = Object.fromEntries(snap.fish.map((f) => [f.id, f]));

  const haveCount = (kind, id) => {
    const bag = kind === 'fish' ? fishMap[id]?.caught : cropMap[id]?.produce;
    return (bag?.normal || 0) + (bag?.fine || 0) + (bag?.golden || 0);
  };

  const barnRows = [
    ...snap.crops.map((c) => ({ kind: 'crop', id: c.id, name: c.name, bag: c.produce, marketMult: c.marketMult })),
    ...snap.fish.map((f) => ({ kind: 'fish', id: f.id, name: f.name, bag: f.caught, marketMult: f.marketMult })),
  ].filter((r) => (r.bag.normal + r.bag.fine + r.bag.golden) > 0);

  return `
    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('order', 15)} 均衡摸鱼订单（优先点名低等级物种，交单补短板经验）</span>
      </div>
      <div class="order-list">
        ${snap.orders.map((ord) => {
          const allMet = ord.items.every((it) => haveCount(it.kind, it.id) >= it.qty);
          return `
            <div class="order-card">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${esc(ord.title)}</strong>
                <span class="num" style="font-size:11.5px;color:var(--gold);font-weight:700;">+${ord.rewardCoins}币 +${ord.bonusWater}水</span>
              </div>
              <div class="order-req-list">
                ${ord.items.map((it) => {
                  const def = it.kind === 'fish' ? fishMap[it.id] : cropMap[it.id];
                  const have = haveCount(it.kind, it.id);
                  return `<span class="req-chip ${have >= it.qty ? 'met' : ''}">${it.kind === 'fish' ? fishSvg(it.id, 18) : cropSvg(it.id, 'mature', false, 18)} ${esc(def.name)} <span class="num">${have}/${it.qty}</span></span>`;
                }).join('')}
              </div>
              <div style="display:flex;gap:6px;margin-top:auto;">
                <button class="btn btn-xs ${allMet ? 'primary' : ''}" style="flex:1;justify-content:center;" data-act="complete_order" data-id="${esc(ord.id)}" ${!allMet ? 'disabled' : ''}>
                  交付 (+${ord.rewardXp} 均衡XP)
                </button>
                <button class="btn btn-xs" data-act="refresh_order" data-id="${esc(ord.id)}" title="换一张订单">${uiIcon('sync', 12)}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="section-card">
      <div class="section-head">
        <div>
          <span class="section-title">${uiIcon('market', 15)} 仓库与温和行情</span>
          <span style="font-size:11px;color:var(--text-muted);margin-left:6px;">波动锁定 85%~120%，${fmtSec(snap.marketNextShiftSec)}后微调</span>
        </div>
        <button class="btn btn-xs gold-btn" data-act="sell_all_spare" ${barnRows.length === 0 ? 'disabled' : ''}>一键卖多余（保订单）</button>
      </div>
      ${barnRows.length ? `
        <div class="barn-list">
          ${barnRows.map((r) => {
            const pct = Math.round(r.marketMult * 100);
            const cls = pct >= 106 ? 'market-up' : pct <= 94 ? 'market-down' : '';
            const total = r.bag.normal + r.bag.fine + r.bag.golden;
            return `
              <div class="barn-item">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <strong style="display:inline-flex;align-items:center;gap:5px;">
                    ${r.kind === 'fish' ? fishSvg(r.id, 22) : cropSvg(r.id, 'mature', false, 22)}
                    ${esc(r.name)} x${total}
                  </strong>
                  <span class="${cls} num" style="font-size:11px;">${pct}%</span>
                </div>
                <div style="font-size:11px;color:var(--text-muted);" class="num">
                  普通 ${r.bag.normal} · 精品 ${r.bag.fine} · 金品 ${r.bag.golden}
                </div>
                <button class="btn btn-xs" data-act="sell_item" data-kind="${r.kind}" data-id="${esc(r.id)}">全部卖出</button>
              </div>
            `;
          }).join('')}
        </div>
      ` : '<div style="color:var(--text-faint);font-size:12px;padding:6px 0;">仓库暂空，去农田或鱼塘收一批新作物吧。</div>'}
    </div>

    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('decor', 15)} 田园风物摆件与场景装扮（零数值膨胀 · 可直接装进 2.5D 农场）</span>
        <button class="btn btn-xs primary" data-act="open_decorate_studio">${uiIcon('palette', 12)} 去庭院装修摆放</button>
      </div>
      <div class="shop-grid">
        ${snap.decorations.map((d) => `
          <div class="shop-card">
            <div>
              <div class="shop-card-name">${decorSvg(d.id, 18)} ${esc(d.name)}</div>
              <div class="shop-card-desc">${esc(d.desc)}</div>
            </div>
            ${d.owned
              ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                   <span class="harmony-badge">${d.placedSpot ? '已摆入庭院' : '在装修背包'}</span>
                   <button class="btn btn-xs" data-act="open_decorate_studio" data-decor="${esc(d.id)}">调整位置</button>
                 </div>`
              : `<button class="btn btn-xs gold-btn" data-act="buy_decor" data-id="${esc(d.id)}" ${snap.resources.coins < d.costCoins ? 'disabled' : ''}>${uiIcon('coin', 12)} ${d.costCoins} 币添置并摆放</button>`}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderMasteryTab(snap) {
  const tk = snap.tokens;
  const th = snap.thinking;
  const nextCreditPct = Math.min(100, Math.round((tk.remainderEff / tk.perCreditEff) * 100));

  return `
    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('dollar', 15)} 多平台 AIGC 总 Token 量与美元成本总览</span>
        <button class="btn btn-xs token-btn" data-act="sync_now">${uiIcon('sync', 12)} 立即扫描本地 AIGC</button>
      </div>
      <div class="kpi-grid">
        <div class="kpi-box">
          <div class="kpi-label">累计总 Token 量</div>
          <div class="kpi-val">${fmtNum(tk.totalTokensAll)}</div>
          <div class="kpi-sub num">In ${fmtNum(tk.totalInput)} · Out ${fmtNum(tk.totalOutput)} · Cache ${fmtNum(tk.totalCache)}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">累计折算美元花费</div>
          <div class="kpi-val" style="color:var(--gold);">${fmtUsd(tk.totalCostUsd)}</div>
          <div class="kpi-sub">按各模型 $/1M 实时核算</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">今日消耗 / 估算费用</div>
          <div class="kpi-val" style="font-size:14.5px;">${fmtNum(tk.todayTokensAll)} / ${fmtUsd(tk.todayCostUsd)}</div>
          <div class="kpi-sub">今日 ${tk.todayTurns} 轮 · 转化 +${tk.todayCredits} 能量</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">AI 思考加速 / 灵云蓄雨</div>
          <div class="kpi-val" style="color:var(--think);font-size:14.5px;">${fmtSec(th.totalBoostSec)} / ${tk.cloudRainCharge}%</div>
          <div class="kpi-sub">${th.active ? '当前 1.50x 加速生效中' : '检测到思考自动触发 1.50x'}</div>
        </div>
      </div>

      <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">
        下一颗灵露能量进度：<span class="num">${fmtNum(tk.remainderEff)} / ${fmtNum(tk.perCreditEff)}</span> 有效 Token（Input x1 + Output x2 + Cache x0.08；单轮超 ${fmtNum(tk.perTurnSoftCap)} 启用防膨胀软上限并蓄雨）
      </div>
      <div class="progress-track"><div class="progress-fill token" style="width:${nextCreditPct}%"></div></div>
    </div>

    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('plug', 15)} 主流工作 AIGC 兼容接入与「思考加速联机」</span>
      </div>
      <div class="platform-grid" style="margin-bottom:10px;">
        ${(tk.platforms || []).map((pl) => `
          <div class="platform-card ${pl.detected || pl.turns > 0 ? 'connected' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
              <strong style="font-size:12px;">${esc(pl.name)}</strong>
              <span class="status-tag ${pl.detected || pl.turns > 0 ? 'live' : ''}">${pl.detected ? '自动侦测' : pl.turns > 0 ? '已录入' : pl.autoScan ? '待检测' : '支持联机'}</span>
            </div>
            <div style="font-size:10.5px;color:var(--text-muted);">${esc(pl.category)} · ${pl.turns > 0 ? `${fmtNum(pl.totalTokens)} tok / ${fmtUsd(pl.costUsd)}` : '暂无记录'}</div>
          </div>
        `).join('')}
      </div>

      <div style="padding:9px 10px;background:var(--bg-soft);border:1px solid var(--border);border-radius:8px;margin-bottom:9px;">
        <div style="font-weight:700;font-size:12px;margin-bottom:6px;display:flex;align-items:center;gap:6px;">
          ${uiIcon('brain', 14)} 外部工作 AIGC 思考加速联机（Cursor / DeepSeek / ChatGPT / Kimi / 千问等）
        </div>
        <div class="form-grid">
          <label class="field">
            <span>工作 AIGC 平台</span>
            <select id="relay-platform">
              ${(tk.platforms || []).map((p) => `<option value="${esc(p.id)}" ${uiState.relayPlatform === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span>使用模型</span>
            <select id="relay-model">
              ${(tk.pricingCatalog || []).map((m) => `<option value="${esc(m.id)}" ${uiState.relayModel === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
            </select>
          </label>
          <button class="btn ${th.manualRemainingSec > 0 ? 'primary' : 'think-btn'}" data-act="toggle_thinking_relay">
            ${uiIcon('brain', 14)} ${th.manualRemainingSec > 0 ? `联机加速中 (${fmtSec(th.manualRemainingSec)}) · 点此停止` : '开启 3 分钟 1.50x 思考加速'}
          </button>
        </div>
      </div>

      <div style="padding:9px 10px;background:var(--bg-soft);border:1px solid var(--border);border-radius:8px;margin-bottom:9px;">
        <div style="font-weight:700;font-size:12px;margin-bottom:6px;display:flex;align-items:center;gap:6px;">
          ${uiIcon('plug', 14)} 通用挂载任意 AI 日志目录（免改代码适配市面上任何当前或未来 AI 工具）
        </div>
        <div class="form-grid" style="margin-bottom:7px;">
          <label class="field">
            <span>AI 工具名</span>
            <input id="cw-name" type="text" placeholder="如 Trae / Continue / 公司内部AI" value="${esc(uiState.watcherForm.name)}" />
          </label>
          <label class="field">
            <span>本地日志目录或文件路径（支持 .json / .jsonl / .jsonl.zstd）</span>
            <input id="cw-path" type="text" placeholder="如 ~/.trae/sessions 或 D:\\ai-logs" value="${esc(uiState.watcherForm.path)}" />
          </label>
          <label class="field">
            <span>默认计费模型</span>
            <select id="cw-model">
              ${(tk.pricingCatalog || []).map((m) => `<option value="${esc(m.id)}" ${uiState.watcherForm.defaultModel === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
            </select>
          </label>
          <button class="btn primary" data-act="add_custom_watcher">${uiIcon('plus', 13)} 挂载监测</button>
        </div>
        ${(tk.customWatchers || []).length ? `
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:4px;">
            ${tk.customWatchers.map((w) => `
              <span class="decor-badge">
                <span class="status-tag ${w.detected ? 'live' : ''}">${w.detected ? '已连接' : '路径未找到'}</span>
                <strong>${esc(w.name)}</strong> (${esc(w.path)})
                <button class="btn-xs" data-act="remove_custom_watcher" data-id="${esc(w.id)}" title="移除">x</button>
              </span>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <div style="padding:9px 10px;background:var(--bg-soft);border:1px solid var(--border);border-radius:8px;">
        <div style="font-weight:700;font-size:12px;margin-bottom:6px;">手动补录外部 AIGC 消耗（实时折算美元、发灵露能量并触发 90 秒思考加速）</div>
        <div class="form-grid">
          <label class="field">
            <span>平台</span>
            <select id="ext-platform">
              ${(tk.platforms || []).map((p) => `<option value="${esc(p.id)}" ${uiState.extForm.platform === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span>模型（匹配 $/1M 单价）</span>
            <select id="ext-model">
              ${(tk.pricingCatalog || []).map((m) => `<option value="${esc(m.id)}" ${uiState.extForm.model === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
            </select>
          </label>
          <label class="field">
            <span>Input Tokens</span>
            <input id="ext-in" type="number" min="0" value="${esc(uiState.extForm.inputTokens)}" />
          </label>
          <label class="field">
            <span>Output Tokens</span>
            <input id="ext-out" type="number" min="0" value="${esc(uiState.extForm.outputTokens)}" />
          </label>
          <label class="field">
            <span>Cache Read</span>
            <input id="ext-cache" type="number" min="0" value="${esc(uiState.extForm.cacheTokens)}" />
          </label>
          <button class="btn primary" data-act="submit_external_usage">记账并转化能量</button>
        </div>
        ${tk.bridgePath ? `
          <div class="code-snippet">通用本地落盘/Hook 协议（任一方式均可接入任意 AI）：<br/>1) 追加 JSON 行到：${esc(tk.bridgePath)}<br/>2) 本地 HTTP Webhook：POST http://127.0.0.1:3846/api/ingest 或 /api/thinking</div>
        ` : ''}
      </div>
    </div>

    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('chart', 15)} 已追踪模型消耗明细（含每 1M Token 美元单价与小计）</span>
      </div>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>模型</th>
              <th>平台</th>
              <th>轮次</th>
              <th>Input</th>
              <th>Cache</th>
              <th>Output</th>
              <th>总 Token</th>
              <th>单价 (In / Cache / Out per 1M)</th>
              <th>估算花费</th>
            </tr>
          </thead>
          <tbody>
            ${(tk.modelBreakdown || []).length ? tk.modelBreakdown.map((m) => `
              <tr>
                <td><strong>${esc(m.model)}</strong></td>
                <td>${esc(m.platform)}</td>
                <td class="num">${m.turns}</td>
                <td class="num">${fmtNum(m.input)}</td>
                <td class="num">${fmtNum(m.cache)}</td>
                <td class="num">${fmtNum(m.output)}</td>
                <td class="num"><strong>${fmtNum(m.totalTokens)}</strong></td>
                <td class="num">${fmtRate(m.inputPer1M)} / ${fmtRate(m.cachePer1M)} / ${fmtRate(m.outputPer1M)}</td>
                <td class="num" style="color:var(--gold);font-weight:700;">${fmtUsd(m.costUsd)}</td>
              </tr>
            `).join('') : '<tr><td colspan="9" style="color:var(--text-faint);">暂无模型统计记录，任意 AI 对话后自动呈现。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('dollar', 15)} 主流 AI 每 1M Token 美元参考单价表（支持自定义改价）</span>
        <button class="btn btn-xs" data-act="reset_all_pricing">恢复全部默认价</button>
      </div>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>厂商</th>
              <th>模型系列</th>
              <th>Input / 1M</th>
              <th>Cache Read / 1M</th>
              <th>Output / 1M</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            ${(tk.pricingCatalog || []).map((m) => {
              if (uiState.editingPriceId === m.id) {
                return `
                  <tr>
                    <td>${esc(m.vendor)}</td>
                    <td><strong>${esc(m.label)}</strong></td>
                    <td><input id="edit-in" type="number" step="0.01" style="width:72px" value="${m.inputPer1M}" /></td>
                    <td><input id="edit-cache" type="number" step="0.005" style="width:72px" value="${m.cachePer1M}" /></td>
                    <td><input id="edit-out" type="number" step="0.01" style="width:72px" value="${m.outputPer1M}" /></td>
                    <td>
                      <button class="btn btn-xs primary" data-act="save_price" data-id="${esc(m.id)}">保存</button>
                      <button class="btn btn-xs" data-act="cancel_price">取消</button>
                    </td>
                  </tr>
                `;
              }
              return `
                <tr>
                  <td>${esc(m.vendor)}</td>
                  <td><strong>${esc(m.label)}</strong>${m.isCustom ? ' <span class="harmony-badge">自定义</span>' : ''}</td>
                  <td class="num">${fmtRate(m.inputPer1M)}</td>
                  <td class="num">${fmtRate(m.cachePer1M)}</td>
                  <td class="num" style="font-weight:700;">${fmtRate(m.outputPer1M)}</td>
                  <td><button class="btn btn-xs" data-act="edit_price" data-id="${esc(m.id)}">改价</button></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('land', 15)} 农田熟稔度总览（每块田独立 Lv.1 -> Lv.10，速度上限 +30%）</span>
      </div>
      <div class="mastery-grid">
        ${snap.plots.filter((p) => p.unlocked).map((p) => {
          const xpPct = p.xpReq > 0 ? Math.round((p.xp / p.xpReq) * 100) : 100;
          return `
            <div class="mastery-card">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>第 ${p.id} 块田</strong>
                <span class="lv-pill ${p.isLagging ? 'lag' : ''}">Lv.${p.level}/10${p.isLagging ? ' 扶持' : ''}</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${xpPct}%"></div></div>
              <div style="font-size:10.5px;color:var(--text-muted);" class="num">
                加速 +${p.speedBonusPct}% · 精品 +${p.qualityBonusPct}% · 保水 +${p.moistureSavePct}%
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('leaf', 15)} 种子驯化图鉴（每类独立 Lv.1 -> Lv.10，售价上限 x1.45）</span>
      </div>
      <div class="mastery-grid">
        ${snap.crops.map((c) => {
          const xpPct = c.xpReq > 0 ? Math.round((c.xp / c.xpReq) * 100) : 100;
          return `
            <div class="mastery-card">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="display:inline-flex;align-items:center;gap:6px;">${cropSvg(c.id, 'mature', false, 24)} ${esc(c.name)}</strong>
                <span class="lv-pill ${c.isLagging ? 'lag' : ''}">Lv.${c.level} · x${c.valueMult.toFixed(2)}</span>
              </div>
              <div class="progress-track"><div class="progress-fill gold" style="width:${xpPct}%"></div></div>
              <div style="font-size:10.5px;color:var(--text-muted);">累计收获 ${c.harvested} 次</div>
              ${[3, 6, 9].map((lv) => `
                <div class="trait-line ${c.level >= lv ? 'unlocked' : ''}">
                  [${c.level >= lv ? '已解锁' : `Lv.${lv}`}] ${esc(c.traits[lv])}
                </div>
              `).join('')}
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('fish', 15)} 鱼塘养殖与野钓奇遇图鉴（售价上限 x1.45）</span>
      </div>
      <div class="mastery-grid" style="margin-bottom:10px;">
        ${snap.fish.map((f) => {
          const xpPct = f.xpReq > 0 ? Math.round((f.xp / f.xpReq) * 100) : 100;
          return `
            <div class="mastery-card">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="display:inline-flex;align-items:center;gap:6px;">${fishSvg(f.id, 28)} ${esc(f.name)}</strong>
                <span class="lv-pill ${f.isLagging ? 'lag' : ''}">Lv.${f.level} · x${f.valueMult.toFixed(2)}</span>
              </div>
              <div class="progress-track"><div class="progress-fill water" style="width:${xpPct}%"></div></div>
              ${[3, 6, 9].map((lv) => `
                <div class="trait-line ${f.level >= lv ? 'unlocked' : ''}">
                  [${f.level >= lv ? '已解锁' : `Lv.${lv}`}] ${esc(f.traits[lv])}
                </div>
              `).join('')}
            </div>
          `;
        }).join('')}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        ${snap.wildCatchesCatalog.map((w) => `
          <span class="decor-badge" title="${esc(w.flavor)}">${uiIcon('hook', 13)} ${esc(w.name)} x${w.count}</span>
        `).join('')}
      </div>
    </div>

    <div class="section-card">
      <div class="section-head"><span class="section-title">${uiIcon('order', 15)} 田园摸鱼日志</span></div>
      <div class="feed-list">
        ${(snap.log || []).map((item) => `
          <div class="feed-row">
            <span style="display:inline-flex;align-items:center;gap:6px;">${uiIcon(item.tag || 'leaf', 13)} ${esc(item.text)}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderDefenseTab(snap) {
  const def = snap.defense || { plants: [], zombies: [], wavePacks: [] };
  const eng = getDefenseEngine();
  const userTokens = snap.resources?.tokenEnergy || 0;
  const availSun = Math.floor(eng.tacticalSun || 0);
  const { deployedPower } = eng.getDeployedStats();

  return `
    <div class="section-card pvz-shell">
      <div class="section-head">
        <span class="section-title">${uiIcon('shield', 15)} 守卫草坪 · Token 植物大战僵尸</span>
        <div class="pvz-top-controls">
          <button class="btn-soft" id="pvz-btn-speed" data-act="def_toggle_speed">${eng.speedMult}x 倍速</button>
          <button class="btn-soft" id="pvz-btn-pause" data-act="def_toggle_pause">${eng.paused ? '继续守卫' : '暂停'}</button>
          <button class="btn-soft" data-act="def_clear_board" title="清空当前草坪上的植物与僵尸重新排阵">重排草坪</button>
        </div>
      </div>

      <div class="pvz-metrics">
        <span class="pvz-metric"><span>当前波次</span><strong class="num" id="pvz-m-wave">第 ${def.wave || 1} 波</strong></span>
        <span class="pvz-metric"><span>战术灵能</span><strong class="num" id="pvz-m-sun" style="color:var(--gold)">${availSun}</strong></span>
        <span class="pvz-metric"><span>剩余怪潮预算</span><strong class="num" id="pvz-m-budget" style="color:var(--token)">${eng.getRemainingThreat()}</strong></span>
        <span class="pvz-metric"><span>防线战力与上限</span><strong class="num" id="pvz-m-power">${deployedPower}</strong></span>
        <span class="pvz-metric"><span>战绩 / 获币</span><strong class="num"><span id="pvz-m-kills">${def.totalKills || 0}</span> 杀 · <span id="pvz-m-coins">${def.totalCoinsEarned || 0}</span> 币</strong></span>
      </div>

      <div class="pvz-seed-bar">
        ${(def.plants || []).map((p) => `
          <button class="pvz-card ${!eng.shovelMode && eng.selectedPlantId === p.id ? 'selected' : ''}" data-act="def_select_plant" data-plant="${p.id}" title="${esc(p.name)}（${esc(p.role)}）：${esc(p.desc)}">
            <span class="pvz-cd-mask"></span>
            <span class="pvz-card-role">${esc(p.role)}</span>
            ${defensePlantSvg(p.id, 34)}
            <span class="pvz-card-name">${esc(p.name)}</span>
            <span class="pvz-card-cost num">${p.costTokens} 能量</span>
          </button>
        `).join('')}
        <button class="pvz-card pvz-shovel ${eng.shovelMode ? 'active' : ''}" id="pvz-btn-shovel" data-act="def_toggle_shovel" title="铲除已放置植物，返还 50% 战术灵能">
          <span class="pvz-card-role">工具</span>
          ${uiIcon('shovel', 24)}
          <span class="pvz-card-name">铁铲</span>
          <span class="pvz-card-cost">返50%能</span>
        </button>
      </div>

      <div class="pvz-stage-wrap">
        <div id="pvz-canvas-slot" class="pvz-canvas-slot"></div>
      </div>

      <div class="pvz-status-bar">
        <span class="pvz-status-dot"></span>
        <span id="pvz-status-text">${esc(eng.statusLine)}</span>
      </div>
      <div id="pvz-inline-toast" class="pvz-inline-toast"></div>
    </div>

    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('target', 15)} Token 召唤新一波僵尸（已有植物可直接刷怪赚金币）</span>
        <span class="muted-note">严格按当前防线战力动态限强 · 绝不超模</span>
      </div>
      <div class="pvz-pack-grid">
        ${(def.wavePacks || []).map((pk) => `
          <div class="pvz-pack-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong>${esc(pk.name)}</strong>
              <span class="lv-pill num">预算 +${pk.threatBudget}</span>
            </div>
            <div class="muted-note">${esc(pk.desc)}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
              <span class="num" style="font-size:11.5px;color:var(--gold);font-weight:700;">预计掉落 ~${pk.maxCoinYield} 币</span>
              <button class="btn-primary num" data-act="def_summon_wave" data-pack="${pk.id}" ${userTokens < pk.costTokens ? 'disabled' : ''}>
                ${uiIcon('bolt', 13)} ${pk.costTokens} 能量召唤
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="section-card">
      <div class="section-head">
        <span class="section-title">${uiIcon('chart', 15)} 公平动态刷怪规则与僵尸赏金图鉴</span>
        <span class="muted-note">本场已投入 Token 能量：${def.sessionTokensSpent || 0}</span>
      </div>
      <div class="pvz-codex-grid">
        ${(def.zombies || []).map((z) => {
          const unlocked = deployedPower >= z.minDeployedPower && (def.sessionTokensSpent || 0) >= z.minSessionTokens;
          return `
            <div class="pvz-codex-card ${unlocked ? 'unlocked' : 'locked'}">
              <div style="display:flex;align-items:center;gap:8px;">
                ${defenseZombieSvg(z.id, 30)}
                <div style="flex:1;min-width:0;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                    <strong>${esc(z.name)}</strong>
                    <span class="num" style="color:var(--gold);font-weight:700;font-size:11.5px;">+${z.coinDrop} 币</span>
                  </div>
                  <div class="muted-note" style="font-size:10.5px;">血量 ${z.hp + (z.armorHp || 0)} · ${unlocked ? '当前战力可应对' : `需战力 >= ${z.minDeployedPower} 且投入 >= ${z.minSessionTokens} 能`}</div>
                </div>
              </div>
              <div class="muted-note" style="font-size:11px;margin-top:4px;">${esc(z.desc)}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function mountDefenseIfActive(snap) {
  const eng = getDefenseEngine();
  if (uiState.tab !== 'defense' || uiState.bossMode) {
    eng.unmount();
    return;
  }
  const slotEl = document.getElementById('pvz-canvas-slot');
  if (!slotEl) return;
  const hudRefs = {
    statusEl: document.getElementById('pvz-status-text'),
    sunEl: document.getElementById('pvz-m-sun'),
    waveEl: document.getElementById('pvz-m-wave'),
    budgetEl: document.getElementById('pvz-m-budget'),
    powerEl: document.getElementById('pvz-m-power'),
    killsEl: document.getElementById('pvz-m-kills'),
    coinsEl: document.getElementById('pvz-m-coins'),
    pauseBtn: document.getElementById('pvz-btn-pause'),
    speedBtn: document.getElementById('pvz-btn-speed'),
    shovelBtn: document.getElementById('pvz-btn-shovel'),
    cardEls: Array.from(document.querySelectorAll('.pvz-card[data-plant]')),
  };
  eng.mount(slotEl, hudRefs, snap, {
    onPlant: (plantId, sunUsed) => callDefenseAction('defense_plant', { plantId, sunUsed }, false),
    onClaimKills: (kills, waveCleared, waveKills) =>
      callDefenseAction('defense_claim_kills', { kills, waveCleared, waveKills }, waveCleared),
    onToast: (msg, ok) => {
      showToast(msg, ok);
      const toastEl = document.getElementById('pvz-inline-toast');
      if (toastEl) {
        toastEl.textContent = msg;
        toastEl.className = `pvz-inline-toast show ${ok ? 'ok' : 'err'}`;
      }
    },
  });
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;
  const snap = uiState.snap;
  if (!snap) return;

  if (uiState.bossMode) {
    getDefenseEngine().unmount();
    root.innerHTML = renderBossMode(snap);
    return;
  }

  const res = snap.resources;
  const th = snap.thinking || {};
  const tk = snap.tokens || {};
  const farmReady = snap.plots.some((p) => p.ready || p.event);
  const pondReady = snap.pond.slots.some((s) => s.ready) || Boolean(snap.pond.wildRipple);
  const defenseActiveDot = Boolean((snap.defense?.threatBudget || 0) >= 6);
  const orderReady = snap.orders.some((ord) =>
    ord.items.every((it) => {
      const def = it.kind === 'fish'
        ? snap.fish.find((f) => f.id === it.id)?.caught
        : snap.crops.find((c) => c.id === it.id)?.produce;
      return ((def?.normal || 0) + (def?.fine || 0) + (def?.golden || 0)) >= it.qty;
    })
  );

  let bodyHtml = '';
  if (uiState.tab === 'farm') bodyHtml = renderFarmTab(snap);
  else if (uiState.tab === 'pond') bodyHtml = renderPondTab(snap);
  else if (uiState.tab === 'defense') bodyHtml = renderDefenseTab(snap);
  else if (uiState.tab === 'market') bodyHtml = renderMarketTab(snap);
  else bodyHtml = renderMasteryTab(snap);

  root.innerHTML = `
    <div class="topbar">
      <div class="topbar-row">
        <div class="brand">
          <span class="brand-mark">${uiIcon('leaf', 16)}</span>
          <span class="brand-title">摸鱼田园 · Token Farm</span>
          <span class="weather-chip" title="${esc(snap.weather.desc)}">${uiIcon(snap.weather.iconKey || 'sun', 13)} ${esc(snap.weather.name)}</span>
        </div>
        <div class="top-actions">
          <button class="icon-btn ${th.active ? 'think-on' : ''}" data-act="quick_toggle_thinking" title="有工作 AI 正在思考时自动加速 1.50x；也可点此手动联机外部 AI">
            ${uiIcon('brain', 13)} ${th.active ? '思考加速 1.5x' : '思考联机'}
          </button>
          <button class="icon-btn" data-act="sync_now" title="同步所有本地 AIGC Token">${uiIcon('sync', 13)} 同步</button>
          ${isStandaloneHttp ? `<button class="icon-btn" data-act="toggle_theme" title="切换日间/深色主题">${uiIcon(uiState.theme === 'dark' ? 'sun' : 'moon', 13)}</button>` : ''}
          <button class="icon-btn" data-act="toggle_boss" title="一键老板键 (B / Esc)">${uiIcon('glasses', 13)} 老板键</button>
        </div>
      </div>

      <div class="thinking-strip ${th.active ? 'active' : ''}">
        <div class="thinking-left">
          <span class="pulse-dot ${th.active ? 'live' : ''}"></span>
          <span>
            ${th.active
              ? `<strong>AI 思考加速中 1.50x</strong> · ${esc(th.source)} (${esc(th.model)})${th.manualRemainingSec > 0 ? ` · 剩 ${fmtSec(th.manualRemainingSec)}` : ' · 自动侦测'}`
              : '工作 AI 待命中 · 任意本地 AI 开始思考或开启联机即刻 1.50x 加速生长'}
          </span>
        </div>
        <button class="telemetry-mini" data-act="goto_tab" data-tab="mastery" title="查看各模型 $/1M 美元单价与总消耗">
          <span>总 Token <strong data-top-total-tok="1">${fmtNum(tk.totalTokensAll)}</strong></span>
          <span>折算 <strong data-top-total-usd="1">${fmtUsd(tk.totalCostUsd)}</strong></span>
        </button>
      </div>

      <div class="resource-bar">
        <button class="res-pill token num" data-top-pill="token" data-act="goto_tab" data-tab="mastery" title="多平台 AIGC 真实 Token 转化，用于买水、买地、扩塘与召唤植物">
          ${uiIcon('bolt', 13)} ${res.tokenEnergy} 能量
        </button>
        <button class="res-pill water num" data-top-pill="water" data-act="open_water_shop" title="点击打开灵泉买水面板">
          ${uiIcon('drop', 13)} ${res.water}/${res.tankCap} 水
        </button>
        <span class="res-pill coin num" data-top-pill="coin" title="农庄币：买种子、鱼苗、松土、风物摆件">${uiIcon('coin', 13)} ${res.coins} 币</span>
        <span class="res-pill eco num" title="田间虫饵：鱼塘投喂加速 +25%">${uiIcon('bug', 13)} 虫饵 ${res.bugs}</span>
        <span class="res-pill eco num" title="富氧塘泥水：浇田额外 +7 地块经验">${uiIcon('bubble', 13)} 塘水 ${res.pondWater}</span>
      </div>

      <div class="quote-strip">
        <span>${esc(snap.quote)}</span>
        <span class="num">今日 ${fmtNum(tk.todayTokensAll)} tok · ${fmtUsd(tk.todayCostUsd)}</span>
      </div>
    </div>

    ${uiState.toast ? `
      <div class="toast ${uiState.toast.ok ? 'ok' : 'err'}">
        ${uiIcon(uiState.toast.ok ? 'check' : 'alert', 14)}
        <span>${esc(uiState.toast.text)}</span>
      </div>
    ` : ''}

    ${bodyHtml}

    <nav class="bottom-nav">
      <button class="nav-btn ${uiState.tab === 'farm' ? 'active' : ''}" data-act="goto_tab" data-tab="farm">
        ${uiIcon('leaf', 17)}<span>农田</span>
        ${farmReady ? '<span class="nav-dot"></span>' : ''}
      </button>
      <button class="nav-btn ${uiState.tab === 'pond' ? 'active' : ''}" data-act="goto_tab" data-tab="pond">
        ${uiIcon('fish', 17)}<span>鱼塘</span>
        ${pondReady ? '<span class="nav-dot"></span>' : ''}
      </button>
      <button class="nav-btn ${uiState.tab === 'defense' ? 'active' : ''}" data-act="goto_tab" data-tab="defense">
        ${uiIcon('shield', 17)}<span>守卫草坪</span>
        ${defenseActiveDot ? '<span class="nav-dot"></span>' : ''}
      </button>
      <button class="nav-btn ${uiState.tab === 'market' ? 'active' : ''}" data-act="goto_tab" data-tab="market">
        ${uiIcon('market', 17)}<span>集市订单</span>
        ${orderReady ? '<span class="nav-dot"></span>' : ''}
      </button>
      <button class="nav-btn ${uiState.tab === 'mastery' ? 'active' : ''}" data-act="goto_tab" data-tab="mastery">
        ${uiIcon('chart', 17)}<span>AIGC与均衡</span>
      </button>
    </nav>
  `;

  mountDefenseIfActive(snap);
}

// Smooth 60fps fishing mini-game loop
function startReelGame() {
  if (!uiState.snap?.pond?.wildRipple) return;
  uiState.reelActive = true;
  uiState.reelPos = 0.08;
  uiState.reelDir = 1;
  render();

  let prev = performance.now();
  const step = (ts) => {
    if (!uiState.reelActive) return;
    const dt = Math.min(0.05, (ts - prev) / 1000);
    prev = ts;
    uiState.reelPos += uiState.reelDir * dt * 1.18;
    if (uiState.reelPos >= 0.96) {
      uiState.reelPos = 0.96;
      uiState.reelDir = -1;
    } else if (uiState.reelPos <= 0.04) {
      uiState.reelPos = 0.04;
      uiState.reelDir = 1;
    }
    const el = document.getElementById('reel-cursor');
    if (el) el.style.left = `${(uiState.reelPos * 100).toFixed(1)}%`;
    uiState.reelRaf = requestAnimationFrame(step);
  };
  uiState.reelRaf = requestAnimationFrame(step);
}

function stopReelGame(submit = false) {
  if (uiState.reelRaf) cancelAnimationFrame(uiState.reelRaf);
  uiState.reelRaf = null;
  const pos = uiState.reelPos;
  uiState.reelActive = false;
  if (submit) {
    doAction('catch_wild', { pos });
  } else {
    render();
  }
}

document.addEventListener('change', (e) => {
  const id = e.target?.id;
  if (id === 'relay-platform') uiState.relayPlatform = e.target.value;
  if (id === 'relay-model') uiState.relayModel = e.target.value;
  if (id === 'ext-platform') uiState.extForm.platform = e.target.value;
  if (id === 'ext-model') uiState.extForm.model = e.target.value;
  if (id === 'ext-in') uiState.extForm.inputTokens = e.target.value;
  if (id === 'ext-out') uiState.extForm.outputTokens = e.target.value;
  if (id === 'ext-cache') uiState.extForm.cacheTokens = e.target.value;
  if (id === 'cw-name') uiState.watcherForm.name = e.target.value;
  if (id === 'cw-path') uiState.watcherForm.path = e.target.value;
  if (id === 'cw-model') uiState.watcherForm.defaultModel = e.target.value;
});

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const act = btn.dataset.act;

  if (act === 'toggle_boss') {
    if (uiState.reelActive) stopReelGame(false);
    uiState.bossMode = !uiState.bossMode;
    render();
    return;
  }
  if (act === 'toggle_theme') {
    uiState.theme = uiState.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = uiState.theme;
    try { localStorage.setItem('token-farm-theme', uiState.theme); } catch {}
    render();
    return;
  }
  if (act === 'goto_tab') {
    if (uiState.reelActive) stopReelGame(false);
    uiState.tab = btn.dataset.tab || 'farm';
    render();
    return;
  }
  if (act === 'open_water_shop') {
    uiState.tab = 'farm';
    uiState.showWaterShop = true;
    render();
    return;
  }
  if (act === 'toggle_water_shop') {
    uiState.showWaterShop = !uiState.showWaterShop;
    render();
    return;
  }
  if (act === 'toggle_decorate_mode') {
    uiState.decorateMode = !uiState.decorateMode;
    if (!uiState.decorateMode) uiState.selectedDecorId = null;
    render();
    return;
  }
  if (act === 'open_decorate_studio') {
    uiState.tab = 'farm';
    uiState.decorateMode = true;
    uiState.decorateSubTab = 'props';
    uiState.selectedDecorId = btn.dataset.decor || null;
    render();
    return;
  }
  if (act === 'set_decor_subtab') {
    uiState.decorateSubTab = btn.dataset.sub === 'skins' ? 'skins' : 'props';
    if (uiState.decorateSubTab === 'skins') uiState.selectedDecorId = null;
    render();
    return;
  }
  if (act === 'select_skin_slot') {
    uiState.decorateSkinSlot = btn.dataset.slot || 'house';
    render();
    return;
  }
  if (act === 'pick_decor') {
    const id = btn.dataset.id;
    uiState.selectedDecorId = uiState.selectedDecorId === id ? null : id;
    render();
    return;
  }
  if (act === 'scene_decor_click') {
    e.stopPropagation();
    const decorId = btn.dataset.decor;
    const spotId = btn.dataset.spot;
    if (!uiState.decorateMode) return;
    if (uiState.selectedDecorId && uiState.selectedDecorId !== decorId) {
      const targetDecor = uiState.selectedDecorId;
      uiState.selectedDecorId = null;
      doAction('place_decor', { decorId: targetDecor, spotId });
      return;
    }
    uiState.selectedDecorId = uiState.selectedDecorId === decorId ? null : decorId;
    render();
    return;
  }
  if (act === 'scene_spot_click') {
    e.stopPropagation();
    if (!uiState.decorateMode) return;
    const spotId = btn.dataset.spot;
    const spot = (uiState.snap?.farmStyle?.spots || []).find((s) => s.id === spotId);
    if (uiState.selectedDecorId) {
      const decorId = uiState.selectedDecorId;
      uiState.selectedDecorId = null;
      doAction('place_decor', { decorId, spotId });
      return;
    }
    if (spot && spot.decorId) {
      uiState.selectedDecorId = spot.decorId;
      render();
      return;
    }
    showToast('先在下方装修面板点选一件已购摆件，再点院子光圈即可摆放', true);
    render();
    return;
  }
  if (act === 'select_farm_tool') {
    uiState.decorateMode = false;
    uiState.selectedDecorId = null;
    uiState.farmTool = btn.dataset.tool || 'smart';
    render();
    return;
  }
  if (act === 'select_plot') {
    uiState.selectedPlotId = Number(btn.dataset.plot) || 1;
    render();
    return;
  }
  if (act === 'scene_plot_click') {
    const plotId = Number(btn.dataset.plot);
    uiState.selectedPlotId = plotId;
    if (uiState.decorateMode) {
      render();
      return;
    }
    const plot = (uiState.snap?.plots || []).find((p) => p.id === plotId);
    if (!plot || !plot.unlocked) {
      render();
      return;
    }
    const tool = uiState.farmTool || 'smart';
    if (tool === 'plant') {
      if (!plot.cropId) {
        doAction('plant', { plotId, cropId: uiState.selectedCrop });
      } else {
        render();
      }
      return;
    }
    if (tool === 'water') {
      doAction('water_plot', { plotId, usePondWater: false });
      return;
    }
    if (tool === 'pond_water') {
      doAction('water_plot', { plotId, usePondWater: true });
      return;
    }
    if (tool === 'tend') {
      doAction('tend_plot', { plotId });
      return;
    }
    if (tool === 'harvest') {
      if (plot.ready) {
        doAction('harvest_plot', { plotId });
      } else {
        render();
      }
      return;
    }
    // Classic smart one-click mode
    if (plot.ready) {
      doAction('harvest_plot', { plotId });
    } else if (!plot.cropId) {
      doAction('plant', { plotId, cropId: uiState.selectedCrop });
    } else if (plot.moisture < 75 && (uiState.snap?.resources?.water || 0) > 0) {
      doAction('water_plot', { plotId, usePondWater: false });
    } else {
      render();
    }
    return;
  }
  if (act === 'select_crop') {
    uiState.selectedCrop = btn.dataset.id;
    render();
    return;
  }
  if (act === 'select_fish') {
    uiState.selectedFish = btn.dataset.id;
    render();
    return;
  }
  if (act === 'sync_now') {
    syncNow(false);
    return;
  }
  if (act === 'start_reel') {
    startReelGame();
    return;
  }
  if (act === 'finish_reel') {
    stopReelGame(true);
    return;
  }
  if (act === 'cancel_reel') {
    stopReelGame(false);
    return;
  }
  if (act === 'edit_price') {
    uiState.editingPriceId = btn.dataset.id;
    render();
    return;
  }
  if (act === 'cancel_price') {
    uiState.editingPriceId = null;
    render();
    return;
  }
  if (act === 'save_price') {
    const modelId = btn.dataset.id;
    const inputPer1M = Number(document.getElementById('edit-in')?.value);
    const cachePer1M = Number(document.getElementById('edit-cache')?.value);
    const outputPer1M = Number(document.getElementById('edit-out')?.value);
    uiState.editingPriceId = null;
    doAction('update_model_pricing', { modelId, inputPer1M, cachePer1M, outputPer1M });
    return;
  }
  if (act === 'reset_all_pricing') {
    uiState.editingPriceId = null;
    doAction('reset_model_pricing', {});
    return;
  }
  if (act === 'quick_toggle_thinking') {
    const enable = !(uiState.snap?.thinking?.manualRemainingSec > 0);
    doAction('toggle_thinking_relay', {
      enable,
      platform: uiState.relayPlatform,
      model: uiState.relayModel,
      minutes: 3,
    });
    return;
  }
  if (act === 'toggle_thinking_relay') {
    const pEl = document.getElementById('relay-platform');
    const mEl = document.getElementById('relay-model');
    if (pEl) uiState.relayPlatform = pEl.value;
    if (mEl) uiState.relayModel = mEl.value;
    const enable = !(uiState.snap?.thinking?.manualRemainingSec > 0);
    doAction('toggle_thinking_relay', {
      enable,
      platform: uiState.relayPlatform,
      model: uiState.relayModel,
      minutes: 3,
    });
    return;
  }
  if (act === 'submit_external_usage') {
    const platform = document.getElementById('ext-platform')?.value || uiState.extForm.platform;
    const model = document.getElementById('ext-model')?.value || uiState.extForm.model;
    const inputTokens = Number(document.getElementById('ext-in')?.value || 0);
    const outputTokens = Number(document.getElementById('ext-out')?.value || 0);
    const cacheTokens = Number(document.getElementById('ext-cache')?.value || 0);
    uiState.extForm = { platform, model, inputTokens: String(inputTokens), outputTokens: String(outputTokens), cacheTokens: String(cacheTokens) };
    doAction('log_external_usage', { platform, model, inputTokens, outputTokens, cacheTokens });
    return;
  }
  if (act === 'add_custom_watcher') {
    const name = (document.getElementById('cw-name')?.value || uiState.watcherForm.name || '').trim();
    const watchPath = (document.getElementById('cw-path')?.value || uiState.watcherForm.path || '').trim();
    const defaultModel = document.getElementById('cw-model')?.value || uiState.watcherForm.defaultModel;
    uiState.watcherForm = { name: '', path: '', defaultModel };
    doAction('add_custom_watcher', { name, path: watchPath, defaultModel });
    return;
  }
  if (act === 'remove_custom_watcher') {
    doAction('remove_custom_watcher', { id: btn.dataset.id });
    return;
  }
  if (act === 'def_select_plant') {
    getDefenseEngine().selectPlant(btn.dataset.plant);
    return;
  }
  if (act === 'def_toggle_shovel') {
    getDefenseEngine().toggleShovel();
    return;
  }
  if (act === 'def_toggle_pause') {
    getDefenseEngine().togglePause();
    return;
  }
  if (act === 'def_toggle_speed') {
    getDefenseEngine().toggleSpeed();
    return;
  }
  if (act === 'def_clear_board') {
    getDefenseEngine().clearBoard();
    return;
  }
  if (act === 'def_summon_wave') {
    callDefenseAction('defense_summon_wave', { packId: btn.dataset.pack }, true).then((snap) => {
      if (snap && uiState.tab === 'defense') {
        const eng = getDefenseEngine();
        if (eng.paused) eng.paused = false;
        eng.updateHud();
      }
    });
    return;
  }

  switch (act) {
    case 'plant':
      doAction('plant', { plotId: Number(btn.dataset.plot), cropId: uiState.selectedCrop });
      break;
    case 'water_plot':
      doAction('water_plot', { plotId: Number(btn.dataset.plot), usePondWater: btn.dataset.pond === '1' });
      break;
    case 'harvest_plot':
      doAction('harvest_plot', { plotId: Number(btn.dataset.plot) });
      break;
    case 'clear_event':
      e.stopPropagation();
      doAction('clear_event', { plotId: Number(btn.dataset.plot) });
      break;
    case 'tend_plot':
      doAction('tend_plot', { plotId: Number(btn.dataset.plot) });
      break;
    case 'water_all':
    case 'harvest_all':
    case 'pump_well':
    case 'buy_plot':
    case 'buy_pond_slot':
    case 'upgrade_tank':
    case 'feed_pond':
    case 'refresh_pond':
    case 'sell_all_spare':
      doAction(act, {});
      break;
    case 'buy_water':
      doAction('buy_water', { packId: btn.dataset.pack });
      break;
    case 'stock_fish':
      doAction('stock_fish', { slotId: Number(btn.dataset.slot), fishId: uiState.selectedFish });
      break;
    case 'harvest_fish':
      doAction('harvest_fish', { slotId: Number(btn.dataset.slot) });
      break;
    case 'complete_order':
    case 'refresh_order':
      doAction(act, { orderId: btn.dataset.id });
      break;
    case 'sell_item':
      doAction('sell_item', { kind: btn.dataset.kind, id: btn.dataset.id });
      break;
    case 'buy_decor':
      doAction('buy_decor', { decorId: btn.dataset.id });
      break;
    case 'remove_decor':
      uiState.selectedDecorId = null;
      doAction('remove_decor', { decorId: btn.dataset.decor, spotId: btn.dataset.spot });
      break;
    case 'auto_arrange_decors':
      uiState.selectedDecorId = null;
      doAction('auto_arrange_decors', {});
      break;
    case 'buy_skin':
      doAction('buy_skin', { slot: btn.dataset.slot, skinId: btn.dataset.skin });
      break;
    case 'equip_skin':
      doAction('equip_skin', { slot: btn.dataset.slot, skinId: btn.dataset.skin });
      break;
  }
});

document.addEventListener('pointermove', (e) => {
  const vp = e.target?.closest?.('.farm-scene-viewport');
  if (!vp) return;
  const r = vp.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return;
  const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
  const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
  vp.style.setProperty('--px', nx.toFixed(3));
  vp.style.setProperty('--py', ny.toFixed(3));
});

document.addEventListener('pointerleave', (e) => {
  const vp = e.target?.closest?.('.farm-scene-viewport');
  if (!vp) return;
  vp.style.setProperty('--px', '0');
  vp.style.setProperty('--py', '0');
}, true);

document.addEventListener('keydown', (e) => {
  if (isInputFocused()) return;
  if (uiState.reelActive && e.code === 'Space') {
    e.preventDefault();
    stopReelGame(true);
    return;
  }
  if (e.key === 'Escape' || e.key === 'b' || e.key === 'B') {
    if (uiState.reelActive) stopReelGame(false);
    uiState.bossMode = !uiState.bossMode;
    render();
  }
});

// Smooth 1-second in-place DOM ticker (reflects 1.50x thinking boost smoothly without breaking SVG fish!)
setInterval(() => {
  if (!uiState.snap || uiState.reelActive || uiState.bossMode || isInputFocused()) return;
  const snap = uiState.snap;
  let needFullRender = false;
  const thinkingMult = snap.thinking?.active ? (snap.thinking.boostMult || 1.5) : 1.0;

  if (snap.thinking?.manualRemainingSec > 0) {
    snap.thinking.manualRemainingSec = Math.max(0, snap.thinking.manualRemainingSec - 1);
    if (snap.thinking.manualRemainingSec === 0) syncNow(true);
  }

  if (snap.resources.wellCooldownLeft > 0) {
    snap.resources.wellCooldownLeft = Math.max(0, snap.resources.wellCooldownLeft - 1);
    const wellBtn = document.querySelector('[data-well-btn="1"]');
    if (wellBtn) {
      wellBtn.innerHTML = `${uiIcon('well', 14)} 打井${snap.resources.wellCooldownLeft > 0 ? ` (${snap.resources.wellCooldownLeft}s)` : ' +2水'}`;
      if (snap.resources.wellCooldownLeft === 0 && snap.resources.water < snap.resources.tankCap) {
        wellBtn.disabled = false;
      }
    }
    const sceneWellEl = document.querySelector('[data-scene-well-label="1"]');
    if (sceneWellEl) {
      sceneWellEl.textContent = snap.resources.wellCooldownLeft > 0
        ? `井 ${snap.resources.wellCooldownLeft}s`
        : snap.resources.water >= snap.resources.tankCap
          ? '水满'
          : '打井 +2水';
    }
    if (snap.resources.wellCooldownLeft === 0) needFullRender = true;
  }

  for (const p of snap.plots) {
    if (p.tendCooldownLeft > 0) {
      p.tendCooldownLeft = Math.max(0, snap.plots.find((x) => x.id === p.id).tendCooldownLeft - 1);
      if (p.tendCooldownLeft === 0) needFullRender = true;
    }
    if (p.unlocked && p.cropId && !p.ready) {
      const speed =
        (1 + p.speedBonusPct / 100) *
        thinkingMult *
        (p.moisture < 12 ? 0.35 : p.moisture < 35 ? 0.72 : 1.0);
      p.progressSec = Math.min(p.growNeedSec, p.progressSec + speed);
      const oldPct = p.pct;
      p.pct = Math.min(100, Math.round((p.progressSec / p.growNeedSec) * 100));
      if (p.progressSec >= p.growNeedSec) {
        p.ready = true;
        needFullRender = true;
      } else if ((oldPct < 25 && p.pct >= 25) || (oldPct < 65 && p.pct >= 65)) {
        needFullRender = true;
      } else {
        const subEl = document.querySelector(`[data-plot-sub="${p.id}"]`);
        if (subEl) {
          subEl.textContent = `${p.pct}% · 剩 ${fmtSec(p.growNeedSec - p.progressSec)}${thinkingMult > 1 ? ' · 1.5x' : ''}`;
        }
        const sceneSubEl = document.querySelector(`[data-scene-plot-sub="${p.id}"]`);
        if (sceneSubEl) {
          sceneSubEl.textContent = `${p.pct}% · ${fmtSec(p.growNeedSec - p.progressSec)}`;
        }
        const inspSubEl = document.querySelector(`[data-insp-sub="${p.id}"]`);
        if (inspSubEl) {
          const cropName = snap.crops.find((c) => c.id === p.cropId)?.name || '';
          inspSubEl.textContent = `${cropName} · ${p.pct}% · 剩 ${fmtSec(p.growNeedSec - p.progressSec)}${thinkingMult > 1 ? ' · 1.5x' : ''}`;
        }
      }
    }
  }

  for (const s of snap.pond.slots) {
    if (s.unlocked && s.fishId && !s.ready) {
      const speed =
        thinkingMult *
        (snap.pond.oxygen < 35 ? 0.6 : 1.0) *
        (s.fedBoostSec > 0 ? 1.25 : 1.0);
      if (s.fedBoostSec > 0) s.fedBoostSec = Math.max(0, s.fedBoostSec - 1);
      s.progressSec = Math.min(s.growNeedSec, s.progressSec + speed);
      s.pct = Math.min(100, Math.round((s.progressSec / s.growNeedSec) * 100));
      if (s.progressSec >= s.growNeedSec) {
        s.ready = true;
        needFullRender = true;
      } else {
        const subEl = document.querySelector(`[data-slot-sub="${s.id}"]`);
        const barEl = document.querySelector(`[data-slot-bar="${s.id}"]`);
        if (subEl) subEl.textContent = `${s.pct}% · 剩 ${fmtSec(s.growNeedSec - s.progressSec)}`;
        if (barEl) barEl.style.width = `${s.pct}%`;
      }
    }
  }

  if (snap.pond.nextRippleInSec > 0 && !snap.pond.wildRipple) {
    snap.pond.nextRippleInSec = Math.max(0, snap.pond.nextRippleInSec - 1);
    const ripEl = document.querySelector('[data-pond-ripple-label="1"]');
    if (ripEl) ripEl.innerHTML = `${uiIcon('hook', 13)} 下一波冒泡 ~${fmtSec(snap.pond.nextRippleInSec)}`;
    if (snap.pond.nextRippleInSec === 0) syncNow(true);
  }

  if (needFullRender && uiState.tab !== 'defense') render();
}, 1000);

// Frequent 8-second live sync so active AI thinking & fresh tokens appear almost instantaneously
setInterval(() => {
  if (document.visibilityState === 'visible') syncNow(true);
}, 8000);

window.addEventListener('focus', () => {
  syncNow(true);
});

function applyHostContext(ctx) {
  if (!ctx) return;
  if (ctx.theme) {
    uiState.theme = ctx.theme;
    applyDocumentTheme(ctx.theme);
    document.documentElement.dataset.theme = ctx.theme;
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
  if (ctx.styles?.css?.fonts) {
    applyHostFonts(ctx.styles.css.fonts);
  }
}

app.ontoolinput = ({ arguments: args }) => {
  if (args?.tab && ['farm', 'pond', 'defense', 'market', 'mastery'].includes(args.tab)) {
    uiState.tab = args.tab;
  }
};

app.ontoolresult = (result) => {
  if (result?.structuredContent) {
    applySnapshot(result.structuredContent, result.structuredContent._initialTab || null);
  }
};

app.onhostcontextchanged = (ctx) => {
  applyHostContext(ctx);
};

async function init() {
  if (isStandaloneHttp) {
    let savedTheme = null;
    try { savedTheme = localStorage.getItem('token-farm-theme'); } catch {}
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    uiState.theme = savedTheme || (prefersDark ? 'dark' : 'light');
    document.documentElement.dataset.theme = uiState.theme;
    const locTab = readTabFromLocation();
    if (locTab) uiState.tab = locTab;
    window.addEventListener('hashchange', () => {
      const nextTab = readTabFromLocation();
      if (nextTab && nextTab !== uiState.tab) {
        uiState.tab = nextTab;
        render();
      }
    });
    await syncNow(true);
    return;
  }
  try {
    await app.connect();
    applyHostContext(app.getHostContext());
    if (!uiState.snap) {
      await syncNow(true);
    }
  } catch (err) {
    const root = document.getElementById('app');
    if (root) {
      root.innerHTML = `<div class="loading-state"><div>连接 MCP Host 失败：${esc(err?.message || err)}</div></div>`;
    }
  }
}

init();
