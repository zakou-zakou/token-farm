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
