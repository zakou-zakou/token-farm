import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  ROUTE,
  createRuntimeHandler,
  readRuntimeInfo,
} from '../integrations/dsh-token-farm/lib/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLUGIN_DIR = path.join(ROOT, 'integrations', 'dsh-token-farm');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
}

// Windows can reserve large blocks of ephemeral ports. Find a deliberately blocked port
// whose immediate successor is bindable so the fallback path itself is deterministic.
async function listenOnBlockedPortWithFreeSuccessor() {
  for (let port = 39000; port < 45000; port++) {
    const blocked = net.createServer();
    try {
      await listen(blocked, port);
    } catch {
      continue;
    }
    const probe = net.createServer();
    try {
      await listen(probe, port + 1);
      await closeServer(probe);
      return blocked;
    } catch {
      await closeServer(probe);
      await closeServer(blocked);
    }
  }
  throw new Error('no usable consecutive loopback ports found for runtime test');
}

function closeServer(server) {
  return new Promise((resolve) => server.close(() => resolve()));
}

test('MCP --serve-ui 在首选端口被占用时写出真实端口与 PID 的 runtime.json', async () => {
  const occupied = await listenOnBlockedPortWithFreeSuccessor();
  const blockedPort = occupied.address().port;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-runtime-info-'));
  const runtimeFile = path.join(tmp, 'runtime.json');
  const dataDir = path.join(tmp, 'data');
  let child;
  try {
    child = spawn(
      process.execPath,
      [
        path.join(ROOT, 'dist', 'token-farm.mjs'),
        '--mcp',
        '--serve-ui',
        '--no-open',
        `--port=${blockedPort}`,
        `--data_dir=${dataDir}`,
      ],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          TOKEN_FARM_RUNTIME_FILE: runtimeFile,
          TOKEN_FARM_DISABLE_HOST_LOGS: '1',
        },
        stdio: ['pipe', 'pipe', 'pipe'],
      }
    );
    let exited = false;
    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.once('exit', () => {
      exited = true;
    });

    let raw = '';
    for (let i = 0; i < 80; i++) {
      if (fs.existsSync(runtimeFile)) {
        raw = fs.readFileSync(runtimeFile, 'utf8');
        if (raw.trim()) break;
      }
      if (exited) {
        throw new Error(`runtime exited before writing runtime.json (exit ${child.exitCode}): ${stderr.slice(-500)}`);
      }
      await sleep(100);
    }
    assert.ok(raw.trim(), 'runtime.json was not written in time');
    const info = JSON.parse(raw);
    assert.equal(info.schema, 1);
    assert.equal(info.pid, child.pid);
    assert.equal(info.host, '127.0.0.1');
    assert.ok(info.port > blockedPort && info.port <= blockedPort + 20, `unexpected fallback port ${info.port}`);
    assert.equal(info.url, `http://127.0.0.1:${info.port}`);
    assert.equal(info.mode, 'mcp');

    const health = await fetch(`${info.url}/healthz`).then((res) => res.json());
    assert.equal(health.ok, true);
  } finally {
    if (child && child.exitCode === null) {
      child.kill('SIGTERM');
      await Promise.race([
        new Promise((resolve) => child.once('exit', resolve)),
        sleep(2000),
      ]);
      if (child.exitCode === null) child.kill();
    }
    await closeServer(occupied);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('DSH host 路由读取 runtime.json 并返回校验后的真实 URL', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-dsh-route-'));
  const runtimeFile = path.join(tmp, 'runtime.json');
  const payload = {
    schema: 1,
    pid: process.pid,
    host: '127.0.0.1',
    port: 49876,
    url: 'http://127.0.0.1:49876',
    mode: 'mcp',
  };
  fs.writeFileSync(runtimeFile, JSON.stringify(payload), 'utf8');

  const call = (handler, method = 'GET') =>
    new Promise((resolve) => {
      const res = {
        status: 0,
        body: '',
        writeHead(status) {
          this.status = status;
        },
        end(body) {
          this.body = body;
          resolve({ status: this.status, body: JSON.parse(body) });
        },
      };
      Promise.resolve(handler({ method }, res)).then(resolve);
    });

  try {
    assert.deepEqual(readRuntimeInfo(runtimeFile), {
      pid: process.pid,
      port: 49876,
      url: 'http://127.0.0.1:49876',
    });

    const healthy = createRuntimeHandler({
      runtimeFile,
      fetchImpl: async () => ({ ok: true, json: async () => ({ ok: true }) }),
      isProcessAlive: () => true,
    });
    const ok = await call(healthy);
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.body, {
      ok: true,
      url: 'http://127.0.0.1:49876',
      pid: process.pid,
      port: 49876,
    });

    const unhealthy = createRuntimeHandler({
      runtimeFile,
      fetchImpl: async () => {
        throw new Error('connection refused');
      },
      isProcessAlive: () => true,
    });
    const failedHealth = await call(unhealthy);
    assert.equal(failedHealth.status, 503);
    assert.equal(failedHealth.body.ok, false);

    const deadProcess = createRuntimeHandler({
      runtimeFile,
      fetchImpl: async () => ({ ok: true, json: async () => ({ ok: true }) }),
      isProcessAlive: () => false,
    });
    assert.equal((await call(deadProcess)).status, 503);
    assert.equal((await call(healthy, 'POST')).status, 405);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('DSH 插件包声明完整且客户端不写死端口', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'dsh-token-farm');
  assert.equal(pkg.exports['./client'].default, './lib/client.js');
  assert.ok(pkg.files.includes('lib/'));
  assert.ok(pkg.files.includes('locale/'));
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-slots'));
  assert.equal(ROUTE, '/api/dsh-token-farm/runtime');

  for (const rel of ['cordis.patch.yml', 'lib/client.js', 'lib/index.js', 'icon.svg', 'locale/zh.json', 'locale/en.json']) {
    assert.equal(fs.existsSync(path.join(PLUGIN_DIR, rel)), true, `missing ${rel}`);
  }
  const patch = fs.readFileSync(path.join(PLUGIN_DIR, 'cordis.patch.yml'), 'utf8');
  assert.match(patch, /--serve-ui/);
  assert.match(patch, /TOKEN_FARM_APP_ENTRY/);
  assert.equal(patch.includes('xrzxr'), false, 'portable bundle must not contain a local username');
  const client = fs.readFileSync(path.join(PLUGIN_DIR, 'lib', 'client.js'), 'utf8');
  assert.match(client, /api\/dsh-token-farm\/runtime/);
  assert.equal(client.includes('127.0.0.1:3846'), false, 'client must not hard-code the UI port');
  assert.equal(client.includes('http://127.0.0.1'), false, 'client must derive the UI URL from the host route');
});

test('H2: 多进程并发访问同一存档目录不会重复计数 inbox 用量', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-lock-race-'));
  const dataDir = path.join(tmp, 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const inboxPath = path.join(dataDir, 'inbox.jsonl');
  const lines = [
    JSON.stringify({ platform: 'codex', model: 'deepseek-v4-flash', input_tokens: 1500, cached_input_tokens: 500, output_tokens: 300, at: '2026-12-30T10:00:00Z' }),
    JSON.stringify({ platform: 'codex', model: 'deepseek-v4-flash', input_tokens: 2000, cached_input_tokens: 800, output_tokens: 400, at: '2026-12-30T10:01:00Z' }),
    JSON.stringify({ platform: 'codex', model: 'deepseek-v4-flash', input_tokens: 1000, cached_input_tokens: 200, output_tokens: 250, at: '2026-12-30T10:02:00Z' }),
  ];
  fs.writeFileSync(inboxPath, `${lines.join('\n')}\n`, 'utf8');

  const engineUrl = new URL('../src/core/engine.mjs', import.meta.url).href;
  const workerScript = `
    import { FarmStore } from ${JSON.stringify(engineUrl)};
    const store = new FarmStore(${JSON.stringify(dataDir)});
    store.syncSnapshot();
    store.syncSnapshot();
  `;

  const runWorker = () =>
    new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ['--input-type=module', '-e', workerScript], {
        cwd: ROOT,
        env: { ...process.env, TOKEN_FARM_DISABLE_HOST_LOGS: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stderr = '';
      child.stderr.on('data', (c) => { stderr += c.toString(); });
      child.once('exit', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`worker exit ${code}: ${stderr}`));
      });
    });

  try {
    await Promise.all([runWorker(), runWorker(), runWorker()]);
    const saved = JSON.parse(fs.readFileSync(path.join(dataDir, 'state.json'), 'utf8'));
    // Expected exact 1x totals:
    // uncached input = (1500-500)+(2000-800)+(1000-200) = 1000+1200+800 = 3000
    // cache = 500+800+200 = 1500
    // output = 300+400+250 = 950
    assert.equal(saved.tokens.totalInput, 3000);
    assert.equal(saved.tokens.totalCache, 1500);
    assert.equal(saved.tokens.totalOutput, 950);
    assert.equal(saved.tokens.platformBreakdown.codex.turns, 3);
    assert.equal(fs.existsSync(path.join(dataDir, 'state.lock')), false, 'state.lock must be cleaned up');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('M1/L1/L2: 标准 MCP 宿主返回统一版本、?tab= 回退地址，且强拒绝直接调用内部 UI 工具', async () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-mcp-guard-'));
  const runtimeFile = path.join(tmp, 'runtime.json');
  const dataDir = path.join(tmp, 'data');
  let child;

  try {
    child = spawn(
      process.execPath,
      [
        path.join(ROOT, 'dist', 'token-farm.mjs'),
        '--mcp',
        '--serve-ui',
        '--no-open',
        '--port=0',
        `--data_dir=${dataDir}`,
      ],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          TOKEN_FARM_RUNTIME_FILE: runtimeFile,
          TOKEN_FARM_DISABLE_HOST_LOGS: '1',
        },
        stdio: ['pipe', 'pipe', 'pipe'],
      }
    );

    let buf = '';
    const waiters = new Map();
    child.stdout.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      let nl;
      while ((nl = buf.indexOf('\n')) !== -1) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          if (msg.id !== undefined && waiters.has(msg.id)) {
            const resolve = waiters.get(msg.id);
            waiters.delete(msg.id);
            resolve(msg);
          }
        } catch {}
      }
    });

    const rpc = (id, method, params = {}) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`RPC timeout: ${method}`)), 8000);
        waiters.set(id, (msg) => {
          clearTimeout(timer);
          resolve(msg);
        });
        child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
      });

    // 1. Standard MCP client (NO MCP Apps UI capability)
    const initRes = await rpc(1, 'initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'std-test-host', version: '1.0.0' },
    });
    assert.equal(initRes.result.serverInfo.version, pkg.version);
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
    await sleep(80);

    // 2. L1: tools/list must NOT expose app_action / app_sync_state
    const listRes = await rpc(2, 'tools/list', {});
    const toolNames = (listRes.result.tools || []).map((t) => t.name);
    assert.equal(toolNames.includes('open_farm'), true);
    assert.equal(toolNames.includes('app_action'), false);
    assert.equal(toolNames.includes('app_sync_state'), false);

    // 3. M1: open_farm(tab="defense") fallback URL includes ?tab=defense
    const openRes = await rpc(3, 'tools/call', { name: 'open_farm', arguments: { tab: 'defense' } });
    const text = openRes.result?.content?.[0]?.text || '';
    assert.match(text, /http:\/\/127\.0\.0\.1:\d+\/\?tab=defense/);

    // 4. L2: /healthz reports unified package.json version
    const rt = JSON.parse(fs.readFileSync(runtimeFile, 'utf8'));
    const health = await fetch(`${rt.url}/healthz`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.version, pkg.version);

    // 5. L1: direct call to hidden internal tools must fail and NOT mutate state
    const beforeCoins = JSON.parse(fs.readFileSync(path.join(dataDir, 'state.json'), 'utf8')).resources.coins;
    const actRes = await rpc(4, 'tools/call', {
      name: 'app_action',
      arguments: { action: 'buy_decor', payload: { decorId: 'scarecrow' } },
    });
    const rejected = Boolean(actRes.error) || Boolean(actRes.result?.isError);
    assert.equal(rejected, true, 'Direct call to app_action from standard MCP host must be rejected');

    const syncRes = await rpc(5, 'tools/call', { name: 'app_sync_state', arguments: {} });
    const syncRejected = Boolean(syncRes.error) || Boolean(syncRes.result?.isError);
    assert.equal(syncRejected, true, 'Direct call to app_sync_state from standard MCP host must be rejected');

    const afterCoins = JSON.parse(fs.readFileSync(path.join(dataDir, 'state.json'), 'utf8')).resources.coins;
    assert.equal(afterCoins, beforeCoins);
  } finally {
    if (child && child.exitCode === null) {
      child.kill('SIGTERM');
      await Promise.race([
        new Promise((resolve) => child.once('exit', resolve)),
        sleep(2000),
      ]);
      if (child.exitCode === null) child.kill();
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
