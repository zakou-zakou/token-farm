import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const name = 'dsh-token-farm';
export const inject = ['webServer'];
export const ROUTE = '/api/dsh-token-farm/runtime';

function runtimeInfoFile() {
  return process.env.TOKEN_FARM_RUNTIME_FILE || path.join(os.homedir(), '.token-farm', 'runtime.json');
}

function writeJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
  });
  res.end(payload);
}

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === 'EPERM';
  }
}

export function readRuntimeInfo(file = runtimeInfoFile()) {
  try {
    const info = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!info || typeof info !== 'object') return null;
    if (!Number.isInteger(info.pid) || info.pid <= 0) return null;
    if (!Number.isInteger(info.port) || info.port <= 0 || info.port > 65535) return null;
    if (typeof info.url !== 'string') return null;
    const url = new URL(info.url);
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1') return null;
    return { pid: info.pid, port: info.port, url: url.origin };
  } catch {
    return null;
  }
}

export function createRuntimeHandler(options = {}) {
  const file = options.runtimeFile || runtimeInfoFile();
  const fetchImpl = options.fetchImpl === undefined ? globalThis.fetch : options.fetchImpl;
  const alive = options.isProcessAlive || isProcessAlive;

  return async (req, res) => {
    if (req.method !== 'GET') {
      writeJson(res, 405, { ok: false, reason: `method not allowed: ${req.method}` });
      return;
    }
    const info = readRuntimeInfo(file);
    if (!info) {
      writeJson(res, 503, { ok: false, reason: 'token-farm runtime.json is missing or invalid' });
      return;
    }
    if (!alive(info.pid)) {
      writeJson(res, 503, { ok: false, reason: 'token-farm process is not running', pid: info.pid });
      return;
    }
    try {
      const response = await fetchImpl(new URL('/healthz', info.url), {
        cache: 'no-store',
        signal: AbortSignal.timeout(1500),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const health = await response.json();
      if (health?.ok !== true) throw new Error('health response is not ok');
    } catch {
      writeJson(res, 503, { ok: false, reason: 'token-farm UI is not healthy yet', pid: info.pid, port: info.port });
      return;
    }
    writeJson(res, 200, { ok: true, url: info.url, pid: info.pid, port: info.port });
  };
}

export function apply(ctx) {
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: ROUTE,
        handler: createRuntimeHandler(),
      }),
    'dsh-token-farm: runtime status route'
  );
}
