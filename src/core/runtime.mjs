#!/usr/bin/env node
// Token Farm v3.0 — SINGLE UNIFIED UNIVERSAL RUNTIME
// One codebase, one bundle, zero vendor forks:
//   - Direct launch (`node dist/token-farm.mjs`): Standalone Web UI + Local Webhook API
//   - MCP mode (`node dist/token-farm.mjs --mcp`): Auto-detects host UI capability at runtime!
//       * MCP Apps host (Antigravity, etc.) -> renders native embedded ui:// side pane / sidebar
//       * Standard MCP host (dsh, Claude Code, Cursor, Windsurf, Codex, Cline, Zed, etc.)
//         -> serves standard MCP tools AND launches/opens the local Web UI on demand!

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  registerAppTool,
  registerAppResource,
  getUiCapability,
  RESOURCE_MIME_TYPE,
} from '@modelcontextprotocol/ext-apps/server';
import * as z from 'zod';
import { FarmStore } from './engine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');
const APP_URI = 'ui://token-farm/app.html';

function resolveAppVersion() {
  if (typeof __TOKEN_FARM_VERSION__ === 'string' && __TOKEN_FARM_VERSION__) {
    return __TOKEN_FARM_VERSION__;
  }
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'package.json'), 'utf8'));
    if (pkg?.version) return String(pkg.version);
  } catch {}
  return '3.3.0';
}

const APP_VERSION = resolveAppVersion();

function parseArgs(argv) {
  const opts = {
    mcp: false,
    noOpen: false,
    serveUi: false,
    port: Number(process.env.TOKEN_FARM_PORT || process.env.PORT || 3846),
    dataDir: '',
  };
  for (const arg of argv) {
    if (arg === '--mcp' || arg === '--mcp-app') opts.mcp = true;
    else if (arg === '--no-open') opts.noOpen = true;
    else if (arg === '--serve-ui') opts.serveUi = true;
    else if (arg.startsWith('--port=')) {
      const n = Number(arg.slice('--port='.length));
      if (Number.isInteger(n) && n >= 0 && n <= 65535) opts.port = n;
    }
    else if (arg.startsWith('--data_dir=')) opts.dataDir = arg.slice('--data_dir='.length).trim();
  }
  return opts;
}

// Neutral, vendor-agnostic data directory resolution (NEVER creates ~/.gemini!)
function resolveDataDir(explicit) {
  if (explicit && !explicit.includes('${PLUGIN_DATA}')) return explicit;
  if (process.env.TOKEN_FARM_DATA_DIR) return process.env.TOKEN_FARM_DATA_DIR;
  if (process.env.PLUGIN_DATA) return process.env.PLUGIN_DATA;
  return path.join(os.homedir(), '.token-farm', 'data');
}

function runtimeInfoFile() {
  return process.env.TOKEN_FARM_RUNTIME_FILE || path.join(os.homedir(), '.token-farm', 'runtime.json');
}

function clearRuntimeInfo() {
  try {
    const file = runtimeInfoFile();
    const info = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (info?.pid === process.pid) fs.rmSync(file, { force: true });
  } catch {}
}

let runtimeInfoCleanupInstalled = false;

function writeRuntimeInfo(handle, mode) {
  const file = runtimeInfoFile();
  const payload = {
    schema: 1,
    pid: process.pid,
    host: '127.0.0.1',
    port: handle.port,
    url: handle.url,
    mode,
    dataDir: resolveDataDir(optsForRuntimeInfo.dataDir),
    startedAt: new Date().toISOString(),
  };
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    fs.renameSync(tmp, file);
  } catch {
    try {
      fs.writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    } catch {}
  }
  if (!runtimeInfoCleanupInstalled) {
    runtimeInfoCleanupInstalled = true;
    process.once('exit', clearRuntimeInfo);
    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, () => {
        clearRuntimeInfo();
        process.exit(0);
      });
    }
  }
}

// Set after argument parsing; writeRuntimeInfo only runs once the HTTP bridge starts.
const optsForRuntimeInfo = { dataDir: '' };

function readRawAppHtml() {
  const candidates = [
    process.env.TOKEN_FARM_APP_HTML,
    path.join(APP_ROOT, 'dist', 'app.html'),
    path.join(__dirname, 'app.html'),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  }
  throw new Error('UI bundle dist/app.html not found');
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {}
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function startHttpServer(store, preferredPort) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (req.method === 'GET' && (urlPath === '/' || urlPath === '/index.html')) {
        try {
          const html = readRawAppHtml().replace(
            '<head>',
            '<head><script>window.__TOKEN_FARM_HTTP__=true;</script>'
          );
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(html);
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end(`Failed to load UI: ${err.message}`);
        }
        return;
      }

      if (req.method === 'GET' && (urlPath === '/api/sync' || urlPath === '/api/state')) {
        const snap = store.syncSnapshot();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(snap));
        return;
      }

      if (req.method === 'POST' && urlPath === '/api/action') {
        try {
          const body = await readJsonBody(req);
          const { snapshot } = store.runAction(body.action, body.payload || {});
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(snapshot));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }

      // Universal webhook for ANY external AI tool, hook, IDE extension, or browser script
      if (req.method === 'POST' && urlPath === '/api/ingest') {
        try {
          const body = await readJsonBody(req);
          const { result, snapshot } = store.runAction('log_external_usage', {
            platform: body.provider || body.platform || 'external',
            model: body.model || 'generic-ai',
            inputTokens: Number(body.input_tokens ?? body.inputTokens) || 0,
            outputTokens: Number(body.output_tokens ?? body.outputTokens) || 0,
            cacheTokens: Number(body.cache_read_tokens ?? body.cacheTokens) || 0,
          });
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: result.ok,
              message: result.message,
              totalTokens: snapshot.tokens.totalTokensAll,
              totalCostUsd: snapshot.tokens.totalCostUsd,
            })
          );
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }

      // Universal thinking heartbeat webhook (`POST /api/thinking`)
      if (req.method === 'POST' && urlPath === '/api/thinking') {
        try {
          const body = await readJsonBody(req);
          const { result, snapshot } = store.runAction('heartbeat_thinking', {
            active: body.active !== false,
            platform: body.provider || body.platform || 'external',
            model: body.model || 'generic-ai',
            ttlSec: Number(body.ttlSec ?? body.ttl) || 60,
          });
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: result.ok, thinking: snapshot.thinking }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }

      if (req.method === 'GET' && urlPath === '/healthz') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, version: APP_VERSION }));
        return;
      }

      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
    });

    const tryListen = (port, attemptsLeft) => {
      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
          tryListen(port + 1, attemptsLeft - 1);
        } else {
          reject(err);
        }
      });
      server.listen(port, '127.0.0.1', () => {
        const addr = server.address();
        resolve({ server, port: addr.port, url: `http://127.0.0.1:${addr.port}` });
      });
    };

    tryListen(preferredPort, 20);
  });
}

function fmtCompact(n) {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 10_000) return `${(v / 1000).toFixed(1)}k`;
  return String(v);
}

function summarize(snap, url = null) {
  const readyPlots = snap.plots.filter((p) => p.ready).length;
  const unlockedPlots = snap.plots.filter((p) => p.unlocked).length;
  const readyFish = snap.pond.slots.filter((s) => s.ready).length;
  const laggingPlots = snap.harmony.laggingPlotIds.length
    ? `待扶持田地：#${snap.harmony.laggingPlotIds.join(', #')}`
    : '所有田地等级均衡';
  const laggingCrops = snap.harmony.laggingCropIds.length
    ? `推荐轮作：${snap.harmony.laggingCropIds.slice(0, 3).map((id) => snap.crops.find((c) => c.id === id)?.name || id).join('、')}`
    : '各类种子驯化度均衡';

  const lines = [
    `[摸鱼田园 · Token Farm] 天气：${snap.weather.name}`,
    `- 思考加速：${snap.thinking.active ? `生效中 1.50x（来源：${snap.thinking.source} / ${snap.thinking.model}）` : '待命中（检测到任意工作 AI 思考即自动 1.50x）'}`,
    `- AIGC 总账：累计总 Token ${fmtCompact(snap.tokens.totalTokensAll)}（估算 $${snap.tokens.totalCostUsd.toFixed(2)} USD）| 今日 ${fmtCompact(snap.tokens.todayTokensAll)}（$${snap.tokens.todayCostUsd.toFixed(2)} USD）`,
    `- 农庄资源：${snap.resources.tokenEnergy} Token能 | ${snap.resources.water}/${snap.resources.tankCap} 水 | ${snap.resources.coins} 农庄币 | ${snap.resources.bugs} 虫饵 | ${snap.resources.pondWater} 塘水`,
    `- 农田与鱼塘：已开垦 ${unlockedPlots}/12 块（可收 ${readyPlots} 块），鱼塘含氧 ${snap.pond.oxygen}%（可捞 ${readyFish} 条）`,
    `- 均衡状态：田地均衡 ${snap.harmony.plotBalancePct}% / 百草渔均衡 ${snap.harmony.speciesBalancePct}%（${laggingPlots}；${laggingCrops}）`,
  ];
  if (snap.defense && snap.defense.totalKills > 0) {
    lines.push(
      `- 守卫草坪：累计击退 ${snap.defense.totalKills} 只僵尸 · 掉落 ${snap.defense.totalCoinsEarned} 农庄币（当前第 ${snap.defense.wave} 波）`
    );
  }
  if (url) lines.push(`- 本地互动界面地址：${url}`);
  return lines.join('\n');
}

async function runUnifiedMcpMode(store, opts) {
  let webHandle = null;
  const ensureWeb = async () => {
    if (!webHandle) {
      webHandle = await startHttpServer(store, opts.port);
      writeRuntimeInfo(webHandle, 'mcp');
    }
    return webHandle;
  };

  const server = new McpServer({
    name: 'token-farm',
    version: APP_VERSION,
  });

  function hostSupportsMcpApps() {
    try {
      const caps = server.server.getClientCapabilities();
      return Boolean(getUiCapability(caps));
    } catch {
      return false;
    }
  }

  registerAppResource(
    server,
    '摸鱼田园 UI',
    APP_URI,
    {
      description: '摸鱼田园统一矢量交互界面（零表情包、多平台 AIGC 计费与 AI 思考 1.50x 加速）',
      mimeType: RESOURCE_MIME_TYPE,
      _meta: { ui: { prefersBorder: false } },
    },
    async () => ({
      contents: [
        {
          uri: APP_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: readRawAppHtml(),
          _meta: { ui: { prefersBorder: false } },
        },
      ],
    })
  );

  registerAppTool(
    server,
    'open_farm',
    {
      title: '摸鱼田园',
      description:
        '打开「摸鱼田园 · Token Farm」互动界面：支持 MCP Apps 的宿主（如 Antigravity）直接内嵌侧边栏，其他标准 MCP 客户端（如 dsh、Claude Code、Cursor、Codex、Cline 等）自动拉起本地网页界面。',
      inputSchema: {
        tab: z.enum(['farm', 'pond', 'defense', 'market', 'mastery']).optional().describe('可选初始标签页'),
      },
      _meta: {
        ui: { resourceUri: APP_URI },
        'com.google.antigravity/ui': {
          entrypoints: [
            { type: 'aux_pane', title: '摸鱼田园', hideFloatingComposer: true },
            { type: 'global', title: '摸鱼田园' },
          ],
        },
      },
    },
    async (args = {}) => {
      const snap = store.syncSnapshot();
      const structured = args?.tab ? { ...snap, _initialTab: args.tab } : snap;
      let fallbackUrl = null;
      if (!hostSupportsMcpApps()) {
        const handle = await ensureWeb();
        fallbackUrl = args?.tab ? `${handle.url}/?tab=${encodeURIComponent(args.tab)}` : handle.url;
        if (!opts.noOpen && !opts.serveUi) openBrowser(fallbackUrl);
      }
      return {
        content: [{ type: 'text', text: summarize(snap, fallbackUrl) }],
        structuredContent: structured,
      };
    }
  );

  server.registerTool(
    'farm_status',
    {
      title: '查看摸鱼田园与 AIGC 消耗状态',
      description: '同步所有本地及自定义工作 AI 的 Token 消耗、每 1M 美元估算花费、AI 思考加速状态与均衡建议。',
      inputSchema: {},
    },
    async () => {
      const snap = store.syncSnapshot();
      return {
        content: [{ type: 'text', text: summarize(snap, webHandle?.url || null) }],
        structuredContent: {
          resources: snap.resources,
          thinking: snap.thinking,
          harmony: snap.harmony,
          totals: {
            totalTokens: snap.tokens.totalTokensAll,
            totalCostUsd: snap.tokens.totalCostUsd,
            todayTokens: snap.tokens.todayTokensAll,
            todayCostUsd: snap.tokens.todayCostUsd,
          },
          weather: snap.weather.name,
        },
      };
    }
  );

  server.registerTool(
    'record_aigc_usage',
    {
      title: '录入外部工作 AIGC Token 消耗',
      description: '将任意工作 AI 平台的 Token 消耗记入总账与美元花费，并转化为灵露能量及激活思考加速。',
      inputSchema: {
        platform: z.string().describe('平台名称，如 dsh / cursor / deepseek / chatgpt / claude-code'),
        model: z.string().describe('模型名称，如 deepseek-r1 / gpt-5 / claude-sonnet-5 / qwen-max'),
        inputTokens: z.number().int().min(0),
        outputTokens: z.number().int().min(0),
        cacheTokens: z.number().int().min(0).optional(),
      },
    },
    async ({ platform, model, inputTokens, outputTokens, cacheTokens }) => {
      const { result, snapshot } = store.runAction('log_external_usage', {
        platform,
        model,
        inputTokens,
        outputTokens,
        cacheTokens: cacheTokens || 0,
      });
      return {
        content: [{ type: 'text', text: result.message }],
        structuredContent: {
          ok: result.ok,
          totalTokens: snapshot.tokens.totalTokensAll,
          totalCostUsd: snapshot.tokens.totalCostUsd,
          tokenEnergy: snapshot.resources.tokenEnergy,
        },
      };
    }
  );

  server.registerTool(
    'add_ai_log_watcher',
    {
      title: '挂载自定义工作 AI 日志目录',
      description: '将任意工作 AI 工具的本地日志目录（JSON/JSONL/ZSTD）加入通用解析器，自动同步 Token 与实时思考加速。',
      inputSchema: {
        name: z.string().describe('AI 工具名称'),
        path: z.string().describe('本地日志目录或文件路径'),
        defaultModel: z.string().optional().describe('日志未记录模型名时的默认模型'),
      },
    },
    async ({ name, path: watchPath, defaultModel }) => {
      const { result } = store.runAction('add_custom_watcher', {
        name,
        path: watchPath,
        defaultModel: defaultModel || 'generic-ai',
      });
      return { content: [{ type: 'text', text: result.message }] };
    }
  );

  const syncTool = registerAppTool(
    server,
    'app_sync_state',
    {
      title: 'Sync Farm State',
      description: 'App-only sync tool.',
      inputSchema: {},
      _meta: { ui: { visibility: ['app'] } },
    },
    async () => {
      if (!hostSupportsMcpApps()) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Internal MCP Apps tool app_sync_state is not available for standard MCP hosts.' }],
        };
      }
      const snap = store.syncSnapshot();
      return { content: [{ type: 'text', text: 'synced' }], structuredContent: snap };
    }
  );

  const actionTool = registerAppTool(
    server,
    'app_action',
    {
      title: 'Run Farm Action',
      description: 'App-only action tool.',
      inputSchema: {
        action: z.string(),
        payload: z.record(z.string(), z.any()).optional(),
      },
      _meta: { ui: { visibility: ['app'] } },
    },
    async ({ action, payload }) => {
      if (!hostSupportsMcpApps()) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Internal MCP Apps tool app_action is not available for standard MCP hosts.' }],
        };
      }
      const { result, snapshot } = store.runAction(action, payload || {});
      return { content: [{ type: 'text', text: result.message || 'ok' }], structuredContent: snapshot };
    }
  );

  // Hide internal iframe-only tools from standard MCP hosts (dsh, Claude Code, Cursor, Codex, etc.)
  // while keeping them enabled for MCP Apps hosts (Antigravity)!
  server.server.oninitialized = () => {
    if (!hostSupportsMcpApps()) {
      syncTool.disable();
      actionTool.disable();
    }
  };

  // Native plugin hosts such as DSH can embed the local web UI in their own panel.
  // Start the same-process HTTP bridge up front so the iframe is ready before any tool call.
  if (opts.serveUi) {
    await ensureWeb();
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

const opts = parseArgs(process.argv.slice(2));
optsForRuntimeInfo.dataDir = opts.dataDir;
const dataDir = resolveDataDir(opts.dataDir);
const store = new FarmStore(dataDir);

if (opts.mcp) {
  await runUnifiedMcpMode(store, opts);
} else {
  const handle = await startHttpServer(store, opts.port);
  writeRuntimeInfo(handle, 'standalone');
  const { url } = handle;
  const snap = store.syncSnapshot();
  const detected = snap.tokens.platforms.filter((p) => p.detected).map((p) => p.name);
  console.log('==========================================================');
  console.log(`  摸鱼田园 · Token Farm v${APP_VERSION} (全平台统一内核)`);
  console.log('==========================================================');
  console.log(`  互动界面: ${url}`);
  console.log(`  存档目录: ${dataDir}`);
  console.log(`  本地接入: ${detected.length ? detected.join(', ') : '通用模式（可在页面添加任意 AI 日志目录）'}`);
  console.log(`  Webhook : POST ${url}/api/ingest  |  POST ${url}/api/thinking`);
  console.log(`  累计统计: ${fmtCompact(snap.tokens.totalTokensAll)} tokens · 约 $${snap.tokens.totalCostUsd.toFixed(2)} USD`);
  console.log('  按 Ctrl+C 停止服务');
  console.log('==========================================================');
  if (!opts.noOpen) openBrowser(url);
}
