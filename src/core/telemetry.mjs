// Universal Pluggable Multi-AIGC Telemetry & Live Thinking Core
// Architecture:
//   1. Declarative auto-discovery adapters for mainstream local AI runtimes (zero crash if absent).
//   2. User-configurable Custom Log Directory Watchers powered by a generic recursive JSON/JSONL/ZSTD
//      heuristic token extractor — supports ANY current or future AI tool without code changes!
//   3. Universal local inbox.jsonl drop file + HTTP /api/ingest & /api/thinking webhook hooks.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  AIGC_PLATFORMS,
  MODEL_PRICING_CATALOG,
  resolveModelPricing,
  calculateCostUsd,
  formatFriendlyModelName,
} from './pricing.mjs';

export const EFFECTIVE_TOKENS_PER_CREDIT = 2500;
export const PER_TURN_SOFT_CAP = 40000;
export const INITIAL_WELCOME_CAP = 120;
export const THINKING_ACTIVE_WINDOW_MS = 50 * 1000;
export const THINKING_BOOST_MULT = 1.50;

function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeTurnEffectiveTokens(inTok = 0, outTok = 0, cacheTok = 0) {
  const safeIn = Math.max(0, Number(inTok) || 0);
  const safeOut = Math.max(0, Number(outTok) || 0);
  const safeCache = Math.max(0, Number(cacheTok) || 0);
  const rawEff = safeIn + safeOut * 2 + Math.floor(safeCache * 0.08);
  let cappedEff = rawEff;
  let overflowEff = 0;
  if (rawEff > PER_TURN_SOFT_CAP) {
    cappedEff = PER_TURN_SOFT_CAP + Math.round(Math.sqrt(rawEff - PER_TURN_SOFT_CAP) * 50);
    overflowEff = Math.max(0, rawEff - cappedEff);
  }
  return { rawEff, cappedEff, overflowEff, safeIn, safeOut, safeCache };
}

// Generic heuristic extractor: works on ANY AI tool's JSON usage object regardless of vendor naming
export function extractUsageFields(u) {
  if (!u || typeof u !== 'object' || Array.isArray(u)) return null;

  const hasExplicitUncached =
    u.uncachedInputTokens !== undefined || u.uncached_input_tokens !== undefined;

  const rawIn =
    Number(
      u.uncachedInputTokens ??
        u.uncached_input_tokens ??
        u.input_tokens ??
        u.inputTokens ??
        u.prompt_tokens ??
        u.promptTokens ??
        u.tokensIn ??
        u.input
    ) || 0;

  const cacheWrite =
    Number(
      u.cacheWriteTokens ??
        u.cache_write_tokens ??
        u.cache_creation_input_tokens ??
        u.cacheCreationInputTokens ??
        u.cacheWrites ??
        u.cache?.write
    ) || 0;

  // Distinguish OpenAI/Codex/DeepSeek inclusive-input cache keys from Anthropic/DSH/AGY exclusive keys
  const inclusiveCacheVal =
    u.cached_input_tokens ??
    u.prompt_cache_hit_tokens ??
    u.prompt_tokens_details?.cached_tokens ??
    u.input_tokens_details?.cached_tokens;
  const exclusiveCacheVal =
    u.cacheReadTokens ??
    u.cache_read_tokens ??
    u.cache_read_input_tokens ??
    u.cachedTokens ??
    u.cacheReads ??
    u.cached ??
    u.cache?.read;

  const hasInclusiveCache = inclusiveCacheVal !== undefined && !hasExplicitUncached;
  const cacheRead = Number(inclusiveCacheVal ?? exclusiveCacheVal) || 0;

  // For OpenAI / Codex / DeepSeek OpenAI-compatible usage, input_tokens/prompt_tokens ALREADY includes cached tokens!
  const uncachedIn = hasInclusiveCache ? Math.max(0, rawIn - cacheRead) : rawIn;

  // Note: in DSH & OpenAI/Codex, outputTokens/output_tokens ALREADY includes reasoningTokens.
  // Only Gemini CLI's `thoughts` (paired with `output`) is separate from output.
  const baseOut =
    Number(
      u.outputTokens ??
        u.output_tokens ??
        u.completion_tokens ??
        u.completionTokens ??
        u.tokensOut ??
        u.output
    ) || 0;
  const separateThoughts = u.output !== undefined && u.thoughts !== undefined ? Number(u.thoughts) || 0 : 0;
  const outTok = baseOut + separateThoughts;

  const inTok = uncachedIn + cacheWrite;
  if (inTok === 0 && outTok === 0 && cacheRead === 0) return null;
  return { inTok, outTok, cacheTok: cacheRead };
}

export function extractModelFromObj(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 6) return null;
  const direct =
    obj.model ||
    obj.modelID ||
    obj.modelId ||
    obj.model_name ||
    obj.providerModel ||
    obj.lastModel;
  if (typeof direct === 'string' && direct.trim().length > 1) {
    return formatFriendlyModelName(direct);
  }
  if (direct && typeof direct === 'object') {
    const nested = extractModelFromObj(direct, depth + 1);
    if (nested) return nested;
  }
  const childKeys = [
    'modelSelection',
    'lastUsed',
    'pending',
    'source',
    'header',
    'config',
    'val',
    'record',
    'rows',
    'meta',
    'sessionMeta',
    'message',
    'data',
    'response',
    'request',
    'payload',
    'info',
    'turn_context',
  ];
  for (const k of childKeys) {
    if (obj[k] && typeof obj[k] === 'object') {
      const found = extractModelFromObj(obj[k], depth + 1);
      if (found) return found;
    }
  }
  return null;
}

// Extract usage from DSH v3/v4 compact assistant stream records:
// Real DSH wraps chunks as `{ type: 'chunk', time, chunk: { type: 'usage', usage: {...} } }`
function extractDshStreamUsage(stream) {
  if (!Array.isArray(stream)) return null;
  for (let i = stream.length - 1; i >= 0; i--) {
    const rec = stream[i];
    if (!rec || typeof rec !== 'object') continue;
    if (rec.type === 'chunk' && rec.chunk?.type === 'usage' && rec.chunk.usage) {
      return extractUsageFields(rec.chunk.usage);
    }
    if (rec.type === 'usage' && rec.usage) {
      return extractUsageFields(rec.usage);
    }
  }
  return null;
}

function dshStreamHasFinish(stream) {
  if (!Array.isArray(stream)) return false;
  for (let i = stream.length - 1; i >= 0; i--) {
    const rec = stream[i];
    if (!rec || typeof rec !== 'object') continue;
    if (rec.type === 'chunk' && rec.chunk?.type === 'finish') return true;
    if (rec.type === 'finish') return true;
  }
  return false;
}

export function extractUsageHeuristic(obj, depth = 0, allowCumulative = false) {
  if (!obj || typeof obj !== 'object' || depth > 5) return null;
  const direct = extractUsageFields(obj);
  if (direct) return direct;
  const preferredKeys = [
    'last_token_usage',
    'usage',
    'tokens',
    'tokenUsage',
    'totals',
    'val',
    'record',
    'rows',
    'message',
    'data',
    'chunk',
    'payload',
    'info',
    'response',
  ];
  if (allowCumulative) preferredKeys.push('total_token_usage');
  for (const k of preferredKeys) {
    if (obj[k] && typeof obj[k] === 'object') {
      const found = extractUsageHeuristic(obj[k], depth + 1, allowCumulative);
      if (found) return found;
    }
  }
  return null;
}

// RFC 8878 exact multi-frame Zstandard decoder (Node's zstdDecompressSync stops after frame 1;
// looping with { info: true } + engine.bytesWritten decodes EVERY concatenated frame accurately!)
export function decompressMultiFrameZstd(buf, startByteOffset = 0) {
  if (typeof zlib.zstdDecompressSync !== 'function') return null;
  const chunks = [];
  let offset = Math.max(0, startByteOffset);
  let lastGoodOffset = offset;

  while (offset < buf.length) {
    // Handle optional RFC 8878 skippable frames (0x184D2A50..0x184D2A5F + 4-byte LE size)
    if (offset + 8 <= buf.length) {
      const magic = buf.readUInt32LE(offset);
      if ((magic & 0xfffffff0) === 0x184d2a50) {
        const skipLen = buf.readUInt32LE(offset + 4);
        if (offset + 8 + skipLen > buf.length) break;
        offset += 8 + skipLen;
        lastGoodOffset = offset;
        continue;
      }
    }
    try {
      const { buffer, engine } = zlib.zstdDecompressSync(buf.subarray(offset), { info: true });
      const consumed = Number(engine?.bytesWritten) || 0;
      if (consumed <= 0) break;
      if (buffer && buffer.length > 0) chunks.push(buffer);
      offset += consumed;
      lastGoodOffset = offset;
    } catch {
      // Stop cleanly if trailing frame is still mid-flush on disk
      break;
    }
  }

  return {
    buffer: Buffer.concat(chunks),
    consumedOffset: lastGoodOffset,
  };
}

function readNewLinesIncremental(filePath, prevOffset = 0) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return null;
  }
  const size = stat.size;
  const mtimeMs = stat.mtimeMs;
  const startOffset = prevOffset > size ? 0 : prevOffset;
  if (startOffset >= size) {
    return { lines: [], newOffset: size, mtimeMs };
  }

  const len = size - startOffset;
  const buf = Buffer.allocUnsafe(len);
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    fs.readSync(fd, buf, 0, len, startOffset);
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch {}
    }
  }

  const text = buf.toString('utf8');
  const lastNl = text.lastIndexOf('\n');
  if (lastNl === -1) return { lines: [], newOffset: startOffset, mtimeMs };
  const chunk = text.slice(0, lastNl + 1);
  const consumed = Buffer.byteLength(chunk, 'utf8');
  const lines = chunk.split('\n').filter((l) => l.trim().length > 0);
  return { lines, newOffset: startOffset + consumed, mtimeMs };
}

function walkFiles(dir, maxDepth, predicate, depth = 0, out = []) {
  if (depth > maxDepth || out.length >= 5000) return out;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of entries) {
    if (ent.name === 'node_modules' || ent.name === '.git') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkFiles(full, maxDepth, predicate, depth + 1, out);
    } else if (ent.isFile() && predicate(ent.name, full)) {
      out.push(full);
    }
  }
  return out;
}

function discoverDshRoots() {
  const home = os.homedir();
  const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const candidates = [
    process.env.DSH_HOME,
    process.env.DSH_DATA_DIR,
    path.join(home, '.dsh'),
    path.join(appData, 'dsh'),
    path.join(localAppData, 'dsh'),
    path.join(home, 'Library', 'Application Support', 'dsh'),
  ].filter(Boolean);
  const seen = new Set();
  return candidates.filter((d) => {
    const norm = path.resolve(d);
    if (seen.has(norm)) return false;
    seen.add(norm);
    try {
      return fs.existsSync(norm) && fs.statSync(norm).isDirectory();
    } catch {
      return false;
    }
  });
}

function discoverAllSources(dataDir, customWatchers = []) {
  const home = os.homedir();
  const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const sources = [];
  const disableHostLogs = process.env.TOKEN_FARM_DISABLE_HOST_LOGS === '1';

  // Tests and fixture runners can isolate themselves from live host logs while still allowing
  // isolated dataDir inbox.jsonl & explicit customWatchers inside their temporary directory.
  if (!disableHostLogs) {
    // 1. DeepSeek Harness (dsh)
  const dshRoots = discoverDshRoots();
  const dshProjFiles = [];
  const dshSessionFiles = [];
  for (const r of dshRoots) {
    const projDir = path.join(r, 'storages', 'session_projcache', 'sessions');
    if (fs.existsSync(projDir)) walkFiles(projDir, 2, (n) => n.endsWith('.json'), 0, dshProjFiles);
    const sessDir = path.join(r, 'sessions');
    if (fs.existsSync(sessDir)) {
      walkFiles(sessDir, 4, (n) => n.endsWith('.jsonl') || n.endsWith('.jsonl.zstd'), 0, dshSessionFiles);
    }
  }
  sources.push({
    platformId: 'dsh',
    detected: dshRoots.length > 0,
    files: dshProjFiles,
    parser: 'dsh-projcache',
    sessionFiles: dshSessionFiles,
  });

  // 2. Antigravity (optional — completely skipped when not present)
  const agyRoots = [
    path.join(home, '.gemini', 'antigravity', 'brain'),
    path.join(home, '.gemini', 'antigravity-ide', 'brain'),
    path.join(home, '.gemini', 'antigravity-cli', 'brain'),
  ].filter((d) => fs.existsSync(d));
  const agyFiles = [];
  for (const r of agyRoots) {
    try {
      for (const ent of fs.readdirSync(r, { withFileTypes: true })) {
        if (!ent.isDirectory()) continue;
        const f = path.join(r, ent.name, '.system_generated', 'logs', 'transcript.jsonl');
        if (fs.existsSync(f)) agyFiles.push(f);
      }
    } catch {}
  }
  sources.push({
    platformId: 'antigravity',
    detected: agyRoots.length > 0,
    files: agyFiles,
    parser: 'antigravity',
  });

  // 3. Claude Code
  const claudeRoot = path.join(home, '.claude', 'projects');
  const claudeOk = fs.existsSync(claudeRoot);
  sources.push({
    platformId: 'claude-code',
    detected: claudeOk,
    files: claudeOk ? walkFiles(claudeRoot, 3, (n) => n.endsWith('.jsonl')) : [],
    parser: 'generic-jsonl',
    defaultModel: 'claude-sonnet-5',
  });

  // 4. OpenAI Codex CLI (dedicated parser tracks turn_context.model & deduplicates dual usage events)
  const codexRoot = path.join(home, '.codex', 'sessions');
  const codexOk = fs.existsSync(codexRoot);
  sources.push({
    platformId: 'codex',
    detected: codexOk,
    files: codexOk ? walkFiles(codexRoot, 4, (n) => n.endsWith('.jsonl')) : [],
    parser: 'codex-jsonl',
    defaultModel: 'gpt-5',
  });

  // 5. Gemini CLI
  const geminiCliRoot = path.join(home, '.gemini', 'tmp');
  const geminiCliOk = fs.existsSync(geminiCliRoot);
  sources.push({
    platformId: 'gemini-cli',
    detected: geminiCliOk,
    files: geminiCliOk ? walkFiles(geminiCliRoot, 3, (n) => n.startsWith('session-') && n.endsWith('.json')) : [],
    parser: 'gemini-cli',
    defaultModel: 'gemini-3.1-pro',
  });

  // 6. OpenCode
  const opencodeRoot = path.join(home, '.local', 'share', 'opencode', 'storage', 'message');
  const opencodeOk = fs.existsSync(opencodeRoot);
  sources.push({
    platformId: 'opencode',
    detected: opencodeOk,
    files: opencodeOk ? walkFiles(opencodeRoot, 3, (n) => n.endsWith('.json')) : [],
    parser: 'opencode',
    defaultModel: 'claude-sonnet-5',
  });

  // 7. Cline / Roo Code
  const clineRoots = [
    path.join(appData, 'Code', 'User', 'globalStorage', 'saoudrizwan.claude-dev', 'tasks'),
    path.join(appData, 'Code', 'User', 'globalStorage', 'rooveterinaryinc.roo-cline', 'tasks'),
  ].filter((d) => fs.existsSync(d));
  const clineFiles = [];
  for (const r of clineRoots) walkFiles(r, 2, (n) => n === 'ui_messages.json', 0, clineFiles);
  sources.push({
    platformId: 'cline-roo',
    detected: clineRoots.length > 0,
    files: clineFiles,
    parser: 'cline',
    defaultModel: 'claude-sonnet-5',
  });
  }

  // 8. Universal Inbox Drop File (<dataDir>/inbox.jsonl + legacy external-usage.jsonl)
  const inboxFile = path.join(dataDir, 'inbox.jsonl');
  const legacyFile = path.join(dataDir, 'external-usage.jsonl');
  const inboxFiles = [inboxFile, legacyFile].filter((f) => fs.existsSync(f));
  sources.push({
    platformId: 'inbox',
    detected: inboxFiles.length > 0,
    files: inboxFiles,
    parser: 'generic-jsonl',
    defaultModel: 'generic-ai',
  });

  // 9. User-Defined Custom Watchers (supports ANY future or proprietary AI tool!)
  for (const cw of customWatchers || []) {
    if (!cw || !cw.path) continue;
    const resolved = cw.path.startsWith('~') ? path.join(home, cw.path.slice(1)) : path.resolve(cw.path);
    const exists = fs.existsSync(resolved);
    let files = [];
    if (exists) {
      try {
        const st = fs.statSync(resolved);
        if (st.isFile()) {
          files = [resolved];
        } else if (st.isDirectory()) {
          files = walkFiles(
            resolved,
            4,
            (n) => n.endsWith('.jsonl') || n.endsWith('.jsonl.zstd') || n.endsWith('.json')
          );
        }
      } catch {}
    }
    sources.push({
      platformId: cw.name || cw.id || 'custom',
      detected: exists,
      files,
      parser: 'custom-generic',
      defaultModel: cw.defaultModel || 'generic-ai',
      customWatcherId: cw.id,
    });
  }

  return { sources, inboxFile };
}

function scanDshProjCacheFile(filePath, prevMap) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return null;
  }
  const prev = prevMap[filePath];
  if (prev && prev.mtimeMs === stat.mtimeMs && prev.size === stat.size) {
    return {
      records: [],
      mtimeMs: stat.mtimeMs,
      coveredIds: prev.coveredIds || [],
      hasUsage: Boolean(prev.hasUsage),
      detectedModel: prev.detectedModel || null,
    };
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }

  const baseId = path.basename(filePath, '.json');
  const coveredIds = [
    baseId,
    data?.record?.sessionId,
    data?.record?.id,
    data?.sessionId,
    data?.id,
  ]
    .filter((x) => typeof x === 'string' && x.length > 0);

  // Support ALL DSH projection cache layouts including real `data.record.rows.tokenUsage.val.totals`
  // and `data.record.rows.modelSelection.val.lastUsed.model` & `data.record.rows.sessionStats.val.turns`
  const rows = data?.record?.rows || data?.rows || data;
  const tuNode =
    rows?.tokenUsage?.val ||
    rows?.tokenUsage ||
    data?.record?.tokenUsage?.val ||
    data?.record?.tokenUsage ||
    data?.tokenUsage?.val ||
    data?.tokenUsage ||
    data;

  const detectedModel =
    extractModelFromObj(rows?.modelSelection) ||
    extractModelFromObj(rows?.meta) ||
    extractModelFromObj(rows?.model) ||
    extractModelFromObj(rows?.sessionMeta) ||
    extractModelFromObj(rows?.config) ||
    extractModelFromObj(tuNode) ||
    extractModelFromObj(data) ||
    null;

  const curTurns = Math.max(
    1,
    Number(rows?.sessionStats?.val?.turns ?? rows?.sessionStats?.val?.steps ?? 0) || 1
  );
  const prevTurns = Number(prev?.sessionTurns || 0);
  const deltaTurns = Math.max(1, curTurns - prevTurns);

  const curByModel = {};
  const byModelRaw = tuNode?.byModel?.val || tuNode?.byModel || tuNode?.models?.val || tuNode?.models;
  if (byModelRaw && typeof byModelRaw === 'object' && !Array.isArray(byModelRaw)) {
    for (const [mKey, mUsage] of Object.entries(byModelRaw)) {
      const target = mUsage?.val || mUsage?.totals || mUsage;
      const parsed = extractUsageFields(target);
      if (parsed) curByModel[formatFriendlyModelName(mKey)] = parsed;
    }
  }
  if (Object.keys(curByModel).length === 0) {
    const totalsNode = tuNode?.totals?.val || tuNode?.totals || tuNode;
    const totals = extractUsageFields(totalsNode) || extractUsageHeuristic(tuNode, 0, true);
    if (totals) {
      curByModel[detectedModel || 'dsh-model'] = totals;
    }
  }

  const hasUsage = Object.keys(curByModel).length > 0;
  const prevByModel = prev?.byModel || {};
  const records = [];
  const createdIso =
    typeof data?.record?.identity?.createdAt === 'number'
      ? new Date(Math.max(data.record.identity.createdAt, stat.mtimeMs)).toISOString()
      : new Date(stat.mtimeMs).toISOString();

  for (const [mName, cur] of Object.entries(curByModel)) {
    const old = prevByModel[mName] || { inTok: 0, outTok: 0, cacheTok: 0 };
    const dIn = Math.max(0, cur.inTok - old.inTok);
    const dOut = Math.max(0, cur.outTok - old.outTok);
    const dCache = Math.max(0, cur.cacheTok - old.cacheTok);
    if (dIn + dOut + dCache > 0) {
      records.push({
        platform: 'dsh',
        model: mName,
        inTok: dIn,
        outTok: dOut,
        cacheTok: dCache,
        turnsDelta: deltaTurns,
        at: createdIso,
        session: baseId.slice(0, 8),
        thinkingSignal: true,
      });
    }
  }

  prevMap[filePath] = {
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    coveredIds,
    hasUsage,
    detectedModel,
    sessionTurns: curTurns,
    byModel: curByModel,
  };
  return { records, mtimeMs: stat.mtimeMs, coveredIds, hasUsage, detectedModel };
}

function scanZstdOrJsonlFile(filePath, prevMetaMap, platformId, defaultModel) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return null;
  }
  const prev = prevMetaMap[filePath];
  if (prev && prev.mtimeMs === stat.mtimeMs && prev.size === stat.size) {
    return { records: [], mtimeMs: stat.mtimeMs, detectedModel: prev.lastModel || null };
  }

  let text = '';
  let newZstdOffset = 0;
  let incrementalZstd = false;

  try {
    if (filePath.endsWith('.zstd')) {
      const raw = fs.readFileSync(filePath);
      const startByte = prev && prev.zstdOffset > 0 && prev.zstdOffset <= raw.length ? prev.zstdOffset : 0;
      const dec = decompressMultiFrameZstd(raw, startByte);
      if (!dec) return { records: [], mtimeMs: stat.mtimeMs, detectedModel: prev?.lastModel || null };
      text = dec.buffer.toString('utf8');
      newZstdOffset = dec.consumedOffset;
      incrementalZstd = startByte > 0;
    } else {
      text = fs.readFileSync(filePath, 'utf8');
    }
  } catch {
    return { records: [], mtimeMs: stat.mtimeMs, detectedModel: prev?.lastModel || null };
  }

  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  const linesToScan = incrementalZstd
    ? lines
    : lines.slice(prev && prev.lineCount <= lines.length ? prev.lineCount : 0);

  const records = [];
  const sessionTag = path.basename(path.dirname(filePath)).slice(0, 8);
  let lastModel = prev?.lastModel || null;
  // Replicate DSH tokenUsageProjectionDefinition's exact (turn, step) replacement semantics
  let lastStepSlot = prev?.lastStepSlot || null;

  for (const line of linesToScan) {
    let ev;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }
    const m = extractModelFromObj(ev);
    if (m) lastModel = m;

    // DSH lifecycle events
    if (ev.type === 'llm/retry-started') {
      if (lastStepSlot && lastStepSlot.turn === ev.data?.turn && lastStepSlot.step === ev.data?.step) {
        lastStepSlot = null;
      }
      continue;
    }

    let parsed = null;
    let turnsDelta = 1;
    if (ev.type === 'assistant/message' || ev.type === 'assistant/attempt') {
      parsed =
        (ev.type === 'assistant/message' && ev.data?.usage ? extractUsageFields(ev.data.usage) : null) ||
        extractDshStreamUsage(ev.data?.stream) ||
        extractUsageHeuristic(ev, 0, false);

      if (parsed && typeof ev.data?.turn === 'number' && typeof ev.data?.step === 'number') {
        const sameSlot =
          lastStepSlot && lastStepSlot.turn === ev.data.turn && lastStepSlot.step === ev.data.step;
        if (sameSlot) turnsDelta = 0;
        const prevB = sameSlot ? lastStepSlot.buckets : { inTok: 0, outTok: 0, cacheTok: 0 };
        const dIn = Math.max(0, parsed.inTok - prevB.inTok);
        const dOut = Math.max(0, parsed.outTok - prevB.outTok);
        const dCache = Math.max(0, parsed.cacheTok - prevB.cacheTok);
        const closesSlot = ev.type === 'assistant/attempt' && dshStreamHasFinish(ev.data?.stream);
        lastStepSlot = closesSlot ? null : { turn: ev.data.turn, step: ev.data.step, buckets: parsed };
        if (dIn + dOut + dCache === 0) continue;
        parsed = { inTok: dIn, outTok: dOut, cacheTok: dCache };
      }
    } else {
      parsed = extractUsageHeuristic(ev, 0, false);
    }

    if (!parsed) continue;
    const evTime =
      typeof ev.time === 'number'
        ? new Date(ev.time).toISOString()
        : ev.timestamp || ev.created_at || ev.at || new Date(stat.mtimeMs).toISOString();

    records.push({
      platform: String(ev.provider || ev.platform || platformId),
      model: lastModel || defaultModel || 'unknown',
      inTok: parsed.inTok,
      outTok: parsed.outTok,
      cacheTok: parsed.cacheTok,
      turnsDelta,
      at: evTime,
      session: sessionTag,
      thinkingSignal: ev.thinking !== false,
    });
  }

  prevMetaMap[filePath] = {
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    zstdOffset: newZstdOffset,
    lineCount: incrementalZstd ? (prev?.lineCount || 0) + lines.length : lines.length,
    lastModel,
    lastStepSlot,
  };
  return { records, mtimeMs: stat.mtimeMs, detectedModel: lastModel };
}

function scanGenericJsonSnapshot(filePath, prevMetaMap, platformId, defaultModel) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return null;
  }
  const prev = prevMetaMap[filePath];
  if (prev && prev.mtimeMs === stat.mtimeMs && prev.size === stat.size) {
    return { records: [], mtimeMs: stat.mtimeMs };
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }

  const records = [];
  const sessionTag = path.basename(filePath, '.json').slice(0, 8);
  const topModel = extractModelFromObj(data) || defaultModel || 'generic-ai';

  // Array of messages or object with .messages
  const arr = Array.isArray(data) ? data : Array.isArray(data?.messages) ? data.messages : null;
  if (arr) {
    const startIdx = prev && prev.itemCount <= arr.length ? prev.itemCount : 0;
    for (const item of arr.slice(startIdx)) {
      const parsed = extractUsageHeuristic(item);
      if (!parsed) continue;
      records.push({
        platform: platformId,
        model: extractModelFromObj(item) || topModel,
        inTok: parsed.inTok,
        outTok: parsed.outTok,
        cacheTok: parsed.cacheTok,
        at: item.timestamp || item.created_at || new Date(stat.mtimeMs).toISOString(),
        session: sessionTag,
        thinkingSignal: true,
      });
    }
    prevMetaMap[filePath] = { mtimeMs: stat.mtimeMs, size: stat.size, itemCount: arr.length };
  } else {
    // Cumulative single JSON object (compute positive delta from previous snapshot!)
    const cur = extractUsageHeuristic(data, 0, true);
    if (cur) {
      const old = prev?.totals || { inTok: 0, outTok: 0, cacheTok: 0 };
      const dIn = Math.max(0, cur.inTok - old.inTok);
      const dOut = Math.max(0, cur.outTok - old.outTok);
      const dCache = Math.max(0, cur.cacheTok - old.cacheTok);
      if (dIn + dOut + dCache > 0) {
        records.push({
          platform: platformId,
          model: topModel,
          inTok: dIn,
          outTok: dOut,
          cacheTok: dCache,
          at: new Date(stat.mtimeMs).toISOString(),
          session: sessionTag,
          thinkingSignal: true,
        });
      }
      prevMetaMap[filePath] = { mtimeMs: stat.mtimeMs, size: stat.size, totals: cur };
    }
  }
  return { records, mtimeMs: stat.mtimeMs };
}

function parseJsonlLine(parser, line, filePath, platformId, defaultModel) {
  let obj;
  try {
    obj = JSON.parse(line);
  } catch {
    return null;
  }

  if (parser === 'antigravity') {
    if (obj.type === 'USER_INPUT') {
      return { thinkingSignal: true, platform: 'antigravity', model: null, inTok: 0, outTok: 0, cacheTok: 0 };
    }
    if (obj.type !== 'PLANNER_RESPONSE') return null;
    const inTok = Number(obj.input_tokens) || 0;
    const outTok = Number(obj.output_tokens) || 0;
    const cacheTok = Number(obj.cache_read_tokens) || 0;
    const hasTool = Array.isArray(obj.tool_calls) && obj.tool_calls.length > 0;
    return {
      platform: 'antigravity',
      model: formatFriendlyModelName(obj.model || 'gemini-4-neon-high'),
      inTok,
      outTok,
      cacheTok,
      at: obj.created_at || new Date().toISOString(),
      session: path.basename(path.dirname(path.dirname(path.dirname(filePath)))).slice(0, 8),
      thinkingSignal: Boolean(obj.thinking || hasTool || obj.status !== 'COMPLETED'),
    };
  }

  // Generic heuristic JSONL parser (handles Claude Code, Codex, Inbox, & arbitrary custom JSONL!)
  const parsed = extractUsageHeuristic(obj);
  if (!parsed) {
    if (obj.thinking === true) {
      return {
        thinkingSignal: true,
        platform: String(obj.provider || obj.platform || platformId),
        model: extractModelFromObj(obj) || defaultModel,
        inTok: 0,
        outTok: 0,
        cacheTok: 0,
      };
    }
    return null;
  }
  return {
    platform: String(obj.provider || obj.platform || platformId),
    model: extractModelFromObj(obj) || defaultModel || 'generic-ai',
    inTok: parsed.inTok,
    outTok: parsed.outTok,
    cacheTok: parsed.cacheTok,
    at: obj.timestamp || obj.created_at || obj.at || new Date().toISOString(),
    session: path.basename(filePath, '.jsonl').slice(0, 8),
    thinkingSignal: obj.thinking !== false,
  };
}

// Dedicated Codex rollout JSONL parser:
// - Persists `lastModel` from `turn_context` / `session_meta` across incremental reads
// - Deduplicates repeated `event_msg/token_count` heartbeats using `total_token_usage` deltas
// - Avoids double-counting when a session emits both `token_usage_record` and `event_msg/token_count`
export function parseCodexJsonlLines(lines, prevState = null, defaultModel = 'gpt-5', fallbackAt = null, sessionTag = 'codex') {
  const nextState = {
    lastModel: prevState?.lastModel || null,
    lastTotals: prevState?.lastTotals ? { ...prevState.lastTotals } : null,
    sawUsageRecord: Boolean(prevState?.sawUsageRecord),
    turnUsageRecordCount: Number(prevState?.turnUsageRecordCount) || 0,
    turnTokenCountCount: Number(prevState?.turnTokenCountCount) || 0,
  };
  const records = [];
  let sawThinking = false;

  for (const line of lines || []) {
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (!obj || typeof obj !== 'object') continue;

    const topType = String(obj.type || '');
    const payload = obj.payload && typeof obj.payload === 'object' ? obj.payload : null;
    const payloadType = String(payload?.type || '');
    const at = obj.timestamp || obj.created_at || obj.at || fallbackAt || new Date().toISOString();

    if (topType === 'turn_context') {
      const m =
        (typeof payload?.model === 'string' && payload.model.trim() ? formatFriendlyModelName(payload.model.trim()) : null) ||
        extractModelFromObj(obj);
      if (m) nextState.lastModel = m;
      nextState.turnUsageRecordCount = 0;
      nextState.turnTokenCountCount = 0;
      sawThinking = true;
      continue;
    }

    if (topType === 'session_meta') {
      const m = extractModelFromObj(obj);
      if (m && !nextState.lastModel) nextState.lastModel = m;
      continue;
    }

    const isUsageRecord = topType === 'token_usage_record' || payloadType === 'token_usage_record';
    if (isUsageRecord) {
      const m = extractModelFromObj(obj);
      if (m) nextState.lastModel = m;
      const parsed = extractUsageHeuristic(obj, 0, false);
      if (!parsed) continue;
      nextState.sawUsageRecord = true;
      // If an earlier event_msg/token_count already counted this exact turn before the new record appeared,
      // skip duplicating it; otherwise emit authoritative record and keep totals aligned.
      if (nextState.turnTokenCountCount > nextState.turnUsageRecordCount) {
        nextState.turnUsageRecordCount += 1;
        continue;
      }
      nextState.turnUsageRecordCount += 1;
      if (nextState.lastTotals) {
        nextState.lastTotals.inTok += parsed.inTok;
        nextState.lastTotals.outTok += parsed.outTok;
        nextState.lastTotals.cacheTok += parsed.cacheTok;
      }
      sawThinking = true;
      records.push({
        platform: 'codex',
        model: nextState.lastModel || defaultModel || 'gpt-5',
        inTok: parsed.inTok,
        outTok: parsed.outTok,
        cacheTok: parsed.cacheTok,
        at,
        session: sessionTag,
        thinkingSignal: true,
      });
      continue;
    }

    const isTokenCount = topType === 'event_msg' && payloadType === 'token_count';
    if (isTokenCount) {
      const info = payload?.info && typeof payload.info === 'object' ? payload.info : payload;
      const m = extractModelFromObj(payload);
      if (m) nextState.lastModel = m;

      // Always track cumulative totals if present so duplicate heartbeats are ignored accurately
      const rawTotals = info?.total_token_usage ? extractUsageFields(info.total_token_usage) : null;
      const rawLast = info?.last_token_usage ? extractUsageFields(info.last_token_usage) : null;

      if (nextState.sawUsageRecord) {
        if (rawTotals) nextState.lastTotals = rawTotals;
        continue;
      }

      let delta = null;
      if (rawTotals) {
        const prevT = nextState.lastTotals || { inTok: 0, outTok: 0, cacheTok: 0 };
        const dIn = Math.max(0, rawTotals.inTok - prevT.inTok);
        const dOut = Math.max(0, rawTotals.outTok - prevT.outTok);
        const dCache = Math.max(0, rawTotals.cacheTok - prevT.cacheTok);
        nextState.lastTotals = rawTotals;
        if (dIn + dOut + dCache === 0) continue; // Duplicate rate-limit / status heartbeat
        delta = { inTok: dIn, outTok: dOut, cacheTok: dCache };
      } else if (rawLast) {
        delta = rawLast;
      } else {
        delta = extractUsageHeuristic(payload, 0, false);
      }

      if (!delta || delta.inTok + delta.outTok + delta.cacheTok === 0) continue;
      nextState.turnTokenCountCount += 1;
      sawThinking = true;
      records.push({
        platform: 'codex',
        model: nextState.lastModel || defaultModel || 'gpt-5',
        inTok: delta.inTok,
        outTok: delta.outTok,
        cacheTok: delta.cacheTok,
        at,
        session: sessionTag,
        thinkingSignal: true,
      });
      continue;
    }

    // Ignore non-usage structural events cleanly; capture model hints if present
    if (topType === 'response_item' || topType === 'event_msg' || topType === 'compacted') {
      const m = extractModelFromObj(obj);
      if (m) nextState.lastModel = m;
      continue;
    }

    // Fallback for custom/legacy single-line Codex usage records
    const m = extractModelFromObj(obj);
    if (m) nextState.lastModel = m;
    const fallbackParsed = extractUsageHeuristic(obj, 0, false);
    if (fallbackParsed) {
      sawThinking = true;
      records.push({
        platform: 'codex',
        model: nextState.lastModel || defaultModel || 'gpt-5',
        inTok: fallbackParsed.inTok,
        outTok: fallbackParsed.outTok,
        cacheTok: fallbackParsed.cacheTok,
        at,
        session: sessionTag,
        thinkingSignal: true,
      });
    }
  }

  return { records, nextState, sawThinking };
}

function scanSpecialJsonFile(parser, filePath, prevCount, defaultModel) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return null;
  }
  const records = [];
  let newCount = prevCount;
  try {
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (parser === 'gemini-cli' && Array.isArray(data.messages)) {
      const msgs = data.messages.filter((m) => m && m.tokens);
      if (msgs.length > prevCount) {
        for (const m of msgs.slice(prevCount)) {
          const parsed = extractUsageFields(m.tokens);
          if (!parsed) continue;
          records.push({
            platform: 'gemini-cli',
            model: formatFriendlyModelName(m.model || data.model || defaultModel),
            ...parsed,
            at: m.timestamp || new Date(stat.mtimeMs).toISOString(),
            session: path.basename(filePath, '.json').slice(0, 8),
            thinkingSignal: true,
          });
        }
        newCount = msgs.length;
      }
    } else if (parser === 'opencode' && data && data.tokens && prevCount === 0) {
      const parsed = extractUsageFields(data.tokens);
      if (parsed) {
        records.push({
          platform: 'opencode',
          model: formatFriendlyModelName(data.modelID || data.model || defaultModel),
          ...parsed,
          at: data.time?.created ? new Date(data.time.created).toISOString() : new Date(stat.mtimeMs).toISOString(),
          session: path.basename(filePath, '.json').slice(0, 8),
          thinkingSignal: true,
        });
      }
      newCount = 1;
    } else if (parser === 'cline' && Array.isArray(data)) {
      const apiMsgs = data.filter((m) => m && m.say === 'api_req_started' && m.text);
      if (apiMsgs.length > prevCount) {
        for (const m of apiMsgs.slice(prevCount)) {
          try {
            const info = JSON.parse(m.text);
            const parsed = extractUsageFields(info);
            if (parsed) {
              records.push({
                platform: 'cline-roo',
                model: formatFriendlyModelName(info.model || defaultModel),
                ...parsed,
                at: m.ts ? new Date(m.ts).toISOString() : new Date(stat.mtimeMs).toISOString(),
                session: path.basename(path.dirname(filePath)).slice(0, 8),
                thinkingSignal: true,
              });
            }
          } catch {}
        }
        newCount = apiMsgs.length;
      }
    }
  } catch {
    return null;
  }
  return { records, newCount, mtimeMs: stat.mtimeMs };
}

export function ensureTokenState(state) {
  if (!state.tokens) {
    state.tokens = {
      initialized: false,
      offsets: {},
      jsonCounts: {},
      dshProjState: {},
      genericLogState: {},
      codexFileState: {},
      customWatchers: [],
      remainderEff: 0,
      totalInput: 0,
      totalOutput: 0,
      totalCache: 0,
      totalRawEff: 0,
      totalCreditsEarned: 0,
      totalCostUsd: 0,
      todayDate: getTodayKey(),
      todayInput: 0,
      todayOutput: 0,
      todayCache: 0,
      todayCredits: 0,
      todayTurns: 0,
      todayCostUsd: 0,
      modelBreakdown: {},
      platformBreakdown: {},
      customPricing: {},
      recentFeed: [],
      lastSyncAt: Date.now(),
      cloudRainCharge: 0,
      thinking: {
        active: false,
        source: null,
        model: null,
        lastActiveAt: 0,
        manualUntil: 0,
        manualPlatform: null,
        manualModel: null,
        totalBoostSec: 0,
      },
      detectedPlatforms: [],
      bridgePath: '',
    };
  }
  const tk = state.tokens;
  if (!tk.jsonCounts) tk.jsonCounts = {};
  if (!tk.dshProjState) tk.dshProjState = {};
  if (!tk.genericLogState) tk.genericLogState = tk.dshLogState || {};
  if (!tk.codexFileState) tk.codexFileState = {};
  if (!Array.isArray(tk.customWatchers)) tk.customWatchers = [];
  if (!tk.platformBreakdown) tk.platformBreakdown = {};
  if (!tk.customPricing) tk.customPricing = {};
  if (typeof tk.totalCostUsd !== 'number') tk.totalCostUsd = 0;
  if (typeof tk.todayCostUsd !== 'number') tk.todayCostUsd = 0;
  if (!tk.thinking) {
    tk.thinking = {
      active: false,
      source: null,
      model: null,
      lastActiveAt: 0,
      manualUntil: 0,
      manualPlatform: null,
      manualModel: null,
      totalBoostSec: 0,
    };
  }
  if (!Array.isArray(tk.detectedPlatforms)) tk.detectedPlatforms = [];

  if (!tk.costMigratedV2) {
    tk.costMigratedV2 = true;
    const entries = Object.entries(tk.modelBreakdown || {});
    if (entries.length > 0) {
      let totalUsd = 0;
      let totalTurns = 0;
      for (const [modelName, stats] of entries) {
        const pricing = resolveModelPricing(modelName, tk.customPricing);
        const cost = calculateCostUsd(stats.input, stats.output, stats.cache, pricing);
        stats.costUsd = Number(cost.toFixed(6));
        stats.pricingId = pricing.id;
        if (!stats.platform) stats.platform = 'antigravity';
        totalUsd += cost;
        totalTurns += stats.turns || 0;
      }
      tk.totalCostUsd = Number(totalUsd.toFixed(6));
      if (Object.keys(tk.platformBreakdown || {}).length === 0) {
        tk.platformBreakdown.antigravity = {
          turns: totalTurns,
          input: tk.totalInput || 0,
          output: tk.totalOutput || 0,
          cache: tk.totalCache || 0,
          costUsd: tk.totalCostUsd,
        };
      }
    }
    if (Array.isArray(state.log)) {
      for (const item of state.log) {
        if (item && !item.tag) {
          item.tag = 'leaf';
          delete item.icon;
        }
        if (item && typeof item.text === 'string') {
          item.text = item.text.replace(/\p{Extended_Pictographic}/gu, '').trim();
        }
      }
    }
  }
  if (!tk.todayCostReconciledV2) {
    tk.todayCostReconciledV2 = true;
    const todayTotal = (tk.todayInput || 0) + (tk.todayOutput || 0) + (tk.todayCache || 0);
    if (todayTotal > 0) {
      const topModel = Object.keys(tk.modelBreakdown || {})[0] || 'gemini-4-neon-high';
      const p = resolveModelPricing(topModel, tk.customPricing);
      const est = calculateCostUsd(tk.todayInput, tk.todayOutput, tk.todayCache, p);
      if (est > (tk.todayCostUsd || 0) * 1.5) tk.todayCostUsd = Number(est.toFixed(6));
    }
  }
  // Reset old v3.0 dsh caches once so previously missed record.rows.tokenUsage.val & multi-frame zstd files re-scan cleanly!
  if (!tk.dshParserFixedV31) {
    tk.dshParserFixedV31 = true;
    tk.dshProjState = {};
    for (const k of Object.keys(tk.genericLogState || {})) {
      if (k.endsWith('.zstd') || k.includes('.dsh')) delete tk.genericLogState[k];
    }
  }
  // H1 migration: recompute stored USD costs with vendor-specific pricing (fixes deepseek-flash / dsh-model over-billing)
  if (!tk.costMigratedV3) {
    tk.costMigratedV3 = true;
    recomputeAllModelCosts(state);
  }
  return tk;
}

export function recomputeAllModelCosts(state) {
  const tk = ensureTokenState(state);
  let totalUsd = 0;
  const platformCosts = {};
  for (const [modelName, stats] of Object.entries(tk.modelBreakdown || {})) {
    const pricing = resolveModelPricing(modelName, tk.customPricing);
    const cost = calculateCostUsd(stats.input, stats.output, stats.cache, pricing);
    stats.costUsd = Number(cost.toFixed(6));
    stats.pricingId = pricing.id;
    totalUsd += cost;
    const plat = stats.platform || 'antigravity';
    platformCosts[plat] = (platformCosts[plat] || 0) + cost;
  }
  tk.totalCostUsd = Number(totalUsd.toFixed(6));

  for (const [plat, pStats] of Object.entries(tk.platformBreakdown || {})) {
    if (Object.prototype.hasOwnProperty.call(platformCosts, plat)) {
      pStats.costUsd = Number(platformCosts[plat].toFixed(6));
    }
  }

  for (const item of tk.recentFeed || []) {
    if (!item || !item.model) continue;
    const pricing = resolveModelPricing(item.model, tk.customPricing);
    const cost = calculateCostUsd(item.inTok || 0, item.outTok || 0, item.cacheTok || 0, pricing);
    item.costUsd = Number(cost.toFixed(5));
  }

  if (tk.todayCostUsd > tk.totalCostUsd) {
    tk.todayCostUsd = tk.totalCostUsd;
  }
}

export function ingestManualUsage(
  state,
  { platform, model, inputTokens, outputTokens, cacheTokens = 0, activateThinking = true },
  now = Date.now()
) {
  const tk = ensureTokenState(state);
  const todayKey = getTodayKey(new Date(now));
  if (tk.todayDate !== todayKey) {
    tk.todayDate = todayKey;
    tk.todayInput = 0;
    tk.todayOutput = 0;
    tk.todayCache = 0;
    tk.todayCredits = 0;
    tk.todayTurns = 0;
    tk.todayCostUsd = 0;
  }

  const cleanModel = formatFriendlyModelName(model || 'gpt-5');
  const cleanPlatform = String(platform || 'external');
  const { rawEff, cappedEff, overflowEff, safeIn, safeOut, safeCache } = computeTurnEffectiveTokens(
    inputTokens,
    outputTokens,
    cacheTokens
  );

  const pricing = resolveModelPricing(cleanModel, tk.customPricing);
  const costUsd = calculateCostUsd(safeIn, safeOut, safeCache, pricing);

  tk.totalInput += safeIn;
  tk.totalOutput += safeOut;
  tk.totalCache += safeCache;
  tk.totalRawEff += rawEff;
  tk.totalCostUsd = Number(((tk.totalCostUsd || 0) + costUsd).toFixed(6));

  tk.todayInput += safeIn;
  tk.todayOutput += safeOut;
  tk.todayCache += safeCache;
  tk.todayTurns += 1;
  tk.todayCostUsd = Number(((tk.todayCostUsd || 0) + costUsd).toFixed(6));

  if (!tk.modelBreakdown[cleanModel]) {
    tk.modelBreakdown[cleanModel] = { turns: 0, input: 0, output: 0, cache: 0, costUsd: 0, platform: cleanPlatform };
  }
  tk.modelBreakdown[cleanModel].turns += 1;
  tk.modelBreakdown[cleanModel].input += safeIn;
  tk.modelBreakdown[cleanModel].output += safeOut;
  tk.modelBreakdown[cleanModel].cache += safeCache;
  tk.modelBreakdown[cleanModel].costUsd = Number(((tk.modelBreakdown[cleanModel].costUsd || 0) + costUsd).toFixed(6));

  if (!tk.platformBreakdown[cleanPlatform]) {
    tk.platformBreakdown[cleanPlatform] = { turns: 0, input: 0, output: 0, cache: 0, costUsd: 0 };
  }
  tk.platformBreakdown[cleanPlatform].turns += 1;
  tk.platformBreakdown[cleanPlatform].input += safeIn;
  tk.platformBreakdown[cleanPlatform].output += safeOut;
  tk.platformBreakdown[cleanPlatform].cache += safeCache;
  tk.platformBreakdown[cleanPlatform].costUsd = Number(
    ((tk.platformBreakdown[cleanPlatform].costUsd || 0) + costUsd).toFixed(6)
  );

  const totalPool = (tk.remainderEff || 0) + cappedEff;
  const creditsGained = Math.floor(totalPool / EFFECTIVE_TOKENS_PER_CREDIT);
  tk.remainderEff = totalPool % EFFECTIVE_TOKENS_PER_CREDIT;

  if (creditsGained > 0) {
    state.resources.tokenEnergy += creditsGained;
    tk.totalCreditsEarned += creditsGained;
    tk.todayCredits += creditsGained;
  }

  let rainTriggered = false;
  if (overflowEff > 0) {
    const chargeAdd = Math.min(35, Math.round(overflowEff / 1800));
    tk.cloudRainCharge = (tk.cloudRainCharge || 0) + chargeAdd;
    if (tk.cloudRainCharge >= 100) {
      tk.cloudRainCharge -= 100;
      rainTriggered = true;
    }
  }

  tk.recentFeed = [
    {
      at: new Date(now).toISOString(),
      platform: cleanPlatform,
      conv: 'api',
      model: cleanModel,
      inTok: safeIn,
      outTok: safeOut,
      cacheTok: safeCache,
      eff: cappedEff,
      credits: creditsGained,
      costUsd: Number(costUsd.toFixed(5)),
    },
    ...(tk.recentFeed || []),
  ].slice(0, 18);

  if (activateThinking) {
    tk.thinking.manualPlatform = cleanPlatform;
    tk.thinking.manualModel = cleanModel;
    tk.thinking.manualUntil = Math.max(tk.thinking.manualUntil || 0, now + 90 * 1000);
    tk.thinking.active = true;
    tk.thinking.source = cleanPlatform;
    tk.thinking.model = cleanModel;
    tk.thinking.lastActiveAt = now;
  }

  return { creditsGained, costUsd, rainTriggered };
}

export function syncAllAigcTokens(state, dataDir, now = Date.now()) {
  const tk = ensureTokenState(state);
  const todayKey = getTodayKey(new Date(now));
  if (tk.todayDate !== todayKey) {
    tk.todayDate = todayKey;
    tk.todayInput = 0;
    tk.todayOutput = 0;
    tk.todayCache = 0;
    tk.todayCredits = 0;
    tk.todayTurns = 0;
    tk.todayCostUsd = 0;
  }

  const isFirstInit = !tk.initialized;
  const { sources, inboxFile } = discoverAllSources(dataDir, tk.customWatchers);
  tk.bridgePath = inboxFile;
  tk.detectedPlatforms = sources.filter((s) => s.detected).map((s) => s.platformId);

  let newTurns = 0;
  let newEffCapped = 0;
  let newOverflow = 0;
  let newCostUsd = 0;
  const freshEntries = [];

  let latestActivityMs = tk.thinking.lastActiveAt || 0;
  let latestPlatform = tk.thinking.source || null;
  let latestModel = tk.thinking.model || null;

  function noteActive(mtimeMs, platform, model) {
    if (now - mtimeMs <= THINKING_ACTIVE_WINDOW_MS && mtimeMs >= latestActivityMs) {
      latestActivityMs = mtimeMs;
      latestPlatform = platform;
      if (model) latestModel = model;
    }
  }

  function processRecord(rec) {
    const { rawEff, cappedEff, overflowEff, safeIn, safeOut, safeCache } =
      computeTurnEffectiveTokens(rec.inTok, rec.outTok, rec.cacheTok);
    const pricing = resolveModelPricing(rec.model, tk.customPricing);
    const costUsd = calculateCostUsd(safeIn, safeOut, safeCache, pricing);
    const createdDate = rec.at ? getTodayKey(new Date(rec.at)) : todayKey;

    tk.totalInput += safeIn;
    tk.totalOutput += safeOut;
    tk.totalCache += safeCache;
    tk.totalRawEff += rawEff;
    tk.totalCostUsd = Number(((tk.totalCostUsd || 0) + costUsd).toFixed(6));

    const turnsAdd = rec.turnsDelta !== undefined ? Math.max(0, Number(rec.turnsDelta) || 0) : 1;
    if (!tk.modelBreakdown[rec.model]) {
      tk.modelBreakdown[rec.model] = { turns: 0, input: 0, output: 0, cache: 0, costUsd: 0, platform: rec.platform };
    }
    tk.modelBreakdown[rec.model].turns += turnsAdd;
    tk.modelBreakdown[rec.model].input += safeIn;
    tk.modelBreakdown[rec.model].output += safeOut;
    tk.modelBreakdown[rec.model].cache += safeCache;
    tk.modelBreakdown[rec.model].costUsd = Number(((tk.modelBreakdown[rec.model].costUsd || 0) + costUsd).toFixed(6));

    if (!tk.platformBreakdown[rec.platform]) {
      tk.platformBreakdown[rec.platform] = { turns: 0, input: 0, output: 0, cache: 0, costUsd: 0 };
    }
    tk.platformBreakdown[rec.platform].turns += turnsAdd;
    tk.platformBreakdown[rec.platform].input += safeIn;
    tk.platformBreakdown[rec.platform].output += safeOut;
    tk.platformBreakdown[rec.platform].cache += safeCache;
    tk.platformBreakdown[rec.platform].costUsd = Number(
      ((tk.platformBreakdown[rec.platform].costUsd || 0) + costUsd).toFixed(6)
    );

    if (createdDate === todayKey) {
      tk.todayInput += safeIn;
      tk.todayOutput += safeOut;
      tk.todayCache += safeCache;
      tk.todayTurns += turnsAdd;
      tk.todayCostUsd = Number(((tk.todayCostUsd || 0) + costUsd).toFixed(6));
    }

    newTurns += turnsAdd;
    newEffCapped += cappedEff;
    newOverflow += overflowEff;
    newCostUsd += costUsd;

    freshEntries.push({
      at: rec.at || new Date(now).toISOString(),
      platform: rec.platform,
      conv: rec.session || 'auto',
      model: rec.model,
      inTok: safeIn,
      outTok: safeOut,
      cacheTok: safeCache,
      eff: cappedEff,
      credits: Math.floor(cappedEff / EFFECTIVE_TOKENS_PER_CREDIT),
      costUsd: Number(costUsd.toFixed(5)),
    });
  }

  for (const src of sources) {
    if (src.parser === 'dsh-projcache') {
      const covered = new Set();
      for (const f of src.files) {
        const res = scanDshProjCacheFile(f, tk.dshProjState);
        if (!res) continue;
        // Only mark session covered if projcache actually contained usage totals!
        if (res.hasUsage) {
          for (const cid of res.coveredIds || []) covered.add(cid);
        }
        noteActive(res.mtimeMs, 'dsh', res.records[res.records.length - 1]?.model || res.detectedModel);
        for (const rec of res.records) processRecord(rec);
      }
      for (const lf of src.sessionFiles || []) {
        let st;
        try { st = fs.statSync(lf); } catch { continue; }
        const parentName = path.basename(path.dirname(lf));
        const grandParent = path.basename(path.dirname(path.dirname(lf)));
        if (covered.has(parentName) || covered.has(grandParent)) {
          noteActive(st.mtimeMs, 'dsh', null);
          continue;
        }
        const res = scanZstdOrJsonlFile(lf, tk.genericLogState, 'dsh', null);
        if (!res) continue;
        noteActive(res.mtimeMs, 'dsh', res.records[res.records.length - 1]?.model || res.detectedModel);
        for (const rec of res.records) processRecord(rec);
      }
      continue;
    }

    if (src.parser === 'custom-generic') {
      for (const f of src.files) {
        let res = null;
        if (f.endsWith('.json')) {
          res = scanGenericJsonSnapshot(f, tk.genericLogState, src.platformId, src.defaultModel);
        } else {
          res = scanZstdOrJsonlFile(f, tk.genericLogState, src.platformId, src.defaultModel);
        }
        if (!res) continue;
        noteActive(res.mtimeMs, src.platformId, res.records[res.records.length - 1]?.model || src.defaultModel);
        for (const rec of res.records) processRecord(rec);
      }
      continue;
    }

    for (const filePath of src.files) {
      if (src.parser === 'codex-jsonl') {
        const prevOffset = tk.offsets[filePath] || 0;
        const res = readNewLinesIncremental(filePath, prevOffset);
        if (!res) continue;
        tk.offsets[filePath] = res.newOffset;
        const prevCodex = prevOffset > res.newOffset ? null : tk.codexFileState[filePath] || null;
        const parsed = parseCodexJsonlLines(
          res.lines,
          prevCodex,
          src.defaultModel,
          new Date(res.mtimeMs).toISOString(),
          path.basename(filePath, '.jsonl').slice(0, 8)
        );
        tk.codexFileState[filePath] = parsed.nextState;
        noteActive(res.mtimeMs, 'codex', parsed.nextState.lastModel);
        for (const rec of parsed.records) {
          if (rec.inTok === 0 && rec.outTok === 0 && rec.cacheTok === 0) continue;
          processRecord(rec);
        }
      } else if (src.parser === 'antigravity' || src.parser === 'generic-jsonl') {
        const prevOffset = tk.offsets[filePath] || 0;
        const res = readNewLinesIncremental(filePath, prevOffset);
        if (!res) continue;
        tk.offsets[filePath] = res.newOffset;
        noteActive(res.mtimeMs, src.platformId, null);

        for (const line of res.lines) {
          const rec = parseJsonlLine(src.parser, line, filePath, src.platformId, src.defaultModel);
          if (!rec) continue;
          if (rec.thinkingSignal) noteActive(res.mtimeMs, rec.platform, rec.model);
          if (rec.inTok === 0 && rec.outTok === 0 && rec.cacheTok === 0) continue;
          processRecord(rec);
        }
      } else {
        const prevCount = tk.jsonCounts[filePath] || 0;
        const res = scanSpecialJsonFile(src.parser, filePath, prevCount, src.defaultModel);
        if (!res) continue;
        tk.jsonCounts[filePath] = res.newCount;
        noteActive(res.mtimeMs, src.platformId, res.records[res.records.length - 1]?.model);
        for (const rec of res.records) processRecord(rec);
      }
    }
  }

  const autoActive = latestActivityMs > 0 && now - latestActivityMs <= THINKING_ACTIVE_WINDOW_MS;
  const manualActive = (tk.thinking.manualUntil || 0) > now;
  tk.thinking.lastActiveAt = latestActivityMs;

  if (autoActive) {
    tk.thinking.active = true;
    tk.thinking.source = latestPlatform || 'ai';
    tk.thinking.model = latestModel || '活跃会话';
  } else if (manualActive) {
    tk.thinking.active = true;
    tk.thinking.source = tk.thinking.manualPlatform || 'external';
    tk.thinking.model = tk.thinking.manualModel || 'deepseek-r1';
  } else {
    tk.thinking.active = false;
  }

  let creditsGained = 0;
  let rainTriggered = false;

  if (isFirstInit) {
    tk.initialized = true;
    const rawWelcome = Math.floor(newEffCapped / EFFECTIVE_TOKENS_PER_CREDIT);
    creditsGained = Math.max(45, Math.min(INITIAL_WELCOME_CAP, rawWelcome > 0 ? Math.max(65, rawWelcome) : 65));
    state.resources.tokenEnergy += creditsGained;
    tk.totalCreditsEarned += creditsGained;
    tk.todayCredits += creditsGained;
    tk.remainderEff = 0;
    freshEntries.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    tk.recentFeed = freshEntries.slice(0, 16);
  } else if (newEffCapped > 0) {
    const totalPool = (tk.remainderEff || 0) + newEffCapped;
    creditsGained = Math.floor(totalPool / EFFECTIVE_TOKENS_PER_CREDIT);
    tk.remainderEff = totalPool % EFFECTIVE_TOKENS_PER_CREDIT;

    if (creditsGained > 0) {
      state.resources.tokenEnergy += creditsGained;
      tk.totalCreditsEarned += creditsGained;
      tk.todayCredits += creditsGained;
    }

    if (newOverflow > 0) {
      const chargeAdd = Math.min(35, Math.round(newOverflow / 1800));
      tk.cloudRainCharge = (tk.cloudRainCharge || 0) + chargeAdd;
      if (tk.cloudRainCharge >= 100) {
        tk.cloudRainCharge -= 100;
        rainTriggered = true;
      }
    }

    freshEntries.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    tk.recentFeed = [...freshEntries, ...(tk.recentFeed || [])].slice(0, 18);
  }

  tk.lastSyncAt = now;
  return {
    isFirstInit,
    newTurns,
    creditsGained,
    newCostUsd,
    rainTriggered,
    thinkingActive: tk.thinking.active,
  };
}

export function buildPricingTableView(customOverrides = {}) {
  return MODEL_PRICING_CATALOG.map((m) => {
    const ov = customOverrides[m.id];
    return {
      id: m.id,
      label: m.label,
      vendor: m.vendor,
      inputPer1M: ov ? ov.inputPer1M : m.inputPer1M,
      cachePer1M: ov ? ov.cachePer1M : m.cachePer1M,
      outputPer1M: ov ? ov.outputPer1M : m.outputPer1M,
      isCustom: Boolean(ov),
    };
  });
}

export { AIGC_PLATFORMS };
