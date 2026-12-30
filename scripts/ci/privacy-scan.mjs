#!/usr/bin/env node
// Privacy and credential guard. Zero dependencies, deterministic, safe to run before every commit.
// Findings are always redacted before printing so CI logs never become a second leak.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const GENERATED_PATH = /^(?:dist\/|package-lock\.json$|.*\/package-lock\.json$)/;
const SAFE_ENV_TEMPLATE = /^\.env\.(?:example|sample|template)$/;

const RULES = [
  {
    id: 'private-key',
    re: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g,
  },
  {
    id: 'github-token',
    re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,})\b/g,
  },
  {
    id: 'openai-token',
    re: /\bsk-(?!ant-)(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    id: 'anthropic-token',
    re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g,
  },
  {
    id: 'aws-access-key-id',
    re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  },
  {
    id: 'google-api-key',
    re: /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
  {
    id: 'slack-token',
    re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g,
  },
  {
    id: 'stripe-secret',
    re: /\b(?:sk|rk)_live_[0-9a-zA-Z]{16,}\b/g,
  },
  {
    id: 'npm-token',
    re: /\bnpm_[A-Za-z0-9]{30,}\b/g,
  },
  {
    id: 'huggingface-token',
    re: /\bhf_[A-Za-z0-9]{30,}\b/g,
  },
  {
    id: 'jwt',
    re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  },
  {
    id: 'url-credentials',
    re: /\b(?:https?|ftp|postgres(?:ql)?|mysql|redis|mongodb(?:\+srv)?):\/\/[^/\s:@]+:[^/\s@]+@[^\s/]+/gi,
  },
  {
    id: 'generic-secret-assignment',
    re: /\b(?:api[_-]?key|apikey|secret(?:[_-]?key)?|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|password|passwd|pwd|private[_-]?key)\b["']?\s*[:=]\s*["']([^"'\r\n]{12,})["']/gi,
    valueGroup: 1,
    placeholderAware: true,
    skipGenerated: true,
  },
  {
    id: 'env-secret-assignment',
    re: /^(?:export\s+)?[A-Z][A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|ACCESS_KEY|PRIVATE_KEY|AUTH_KEY|CLIENT_SECRET)[A-Z0-9_]*\s*=\s*["']?([^\s"'#]{8,})/g,
    valueGroup: 1,
    placeholderAware: true,
    skipGenerated: true,
  },
  {
    id: 'npmrc-credential',
    re: /^\s*\/\/[^\s=]+:_(?:authToken|password)\s*=\s*(\S{8,})/gim,
    valueGroup: 1,
    placeholderAware: true,
    skipGenerated: true,
  },
  {
    id: 'email-address',
    re: /\b([A-Za-z0-9._%+-]+)@((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,})\b/g,
    placeholderAware: false,
    skipGenerated: true,
    accept: (match) => {
      const domain = match[2].toLowerCase();
      return !(
        domain === 'example.com' ||
        domain === 'example.org' ||
        domain === 'example.net' ||
        domain.endsWith('.example') ||
        domain === 'users.noreply.github.com' ||
        domain === 'noreply.github.com' ||
        domain === 'noreply.github.io'
      );
    },
  },
  {
    id: 'user-home-path',
    re: /[A-Za-z]:[\\]{1,2}Users[\\]{1,2}([^\\\s"'`;]+)|(?:^|[\s"'`(=])\/(?:Users|home)\/([A-Za-z0-9._-]+)\//g,
    placeholderAware: false,
    skipGenerated: true,
    accept: (match) => {
      const user = String(match[1] || match[2] || '').toLowerCase();
      const placeholders = new Set([
        'public',
        'default',
        'default user',
        'all users',
        'user',
        'users',
        'username',
        'runner',
        'ubuntu',
        'shared',
        'node',
        'vscode',
        'codespace',
        'you',
        'yourname',
        'example',
      ]);
      return Boolean(user) && !placeholders.has(user) && !/^[<%$]/.test(user);
    },
  },
  {
    id: 'china-mobile',
    re: /(?<!\d)1[3-9]\d{9}(?!\d)/g,
    placeholderAware: false,
    skipGenerated: true,
  },
  {
    id: 'china-resident-id',
    re: /(?<![0-9A-Za-z])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[0-9Xx](?![0-9A-Za-z])/g,
    placeholderAware: false,
    skipGenerated: true,
    accept: (match) => {
      const id = match[0].toUpperCase();
      const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
      const checks = '10X98765432';
      let sum = 0;
      for (let i = 0; i < 17; i++) sum += Number(id[i]) * weights[i];
      return checks[sum % 11] === id[17];
    },
  },
];

const PLACEHOLDER_VALUE = /(?:example|placeholder|changeme|change[_-]?me|your[_-]|replace[_-]?me|dummy|fake|sample|redacted|\*{3,}|<[^>]+>|\$\{|process\.env|import\.meta\.env|os\.environ|^(?:todo|none|null|undefined|true|false)$)/i;

export function isSensitivePath(filePath) {
  const normalized = String(filePath).replace(/\\/g, '/');
  const base = normalized.split('/').pop() || '';
  if (/^\.env(?:\..+)?$/i.test(base)) return !SAFE_ENV_TEMPLATE.test(base);
  if (/^(?:id_rsa|id_dsa|id_ecdsa|id_ed25519|credentials|secrets?)$/i.test(base)) return true;
  if (/\.(?:pem|key|p12|pfx|jks|keystore|kdbx|ppk)$/i.test(base)) return true;
  if (/^(?:credentials|secrets?)\.(?:json|ya?ml|toml|ini|conf)$/i.test(base)) return true;
  if (/^(?:cookies|auth|session|tokens?|credentials)\.json$/i.test(base)) return true;
  return false;
}

function maskValue(value) {
  const s = String(value || '');
  if (!s) return '[redacted]';
  const visible = s.slice(0, Math.min(3, Math.max(1, s.length - 4)));
  return `${visible}***[redacted]`;
}

function isGenerated(filePath) {
  return GENERATED_PATH.test(filePath.replace(/\\/g, '/'));
}

export function scanContent(content, filePath = '<memory>') {
  const normalized = filePath.replace(/\\/g, '/');
  const findings = [];

  if (isSensitivePath(normalized)) {
    findings.push({
      file: normalized,
      line: 0,
      rule: 'sensitive-file',
      preview: `受控文件不应包含敏感文件类型: ${normalized}`,
    });
  }
  if (!content) return findings;

  const generated = isGenerated(normalized);
  const lines = String(content).split(/\r?\n/);

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];
    if (!line) continue;

    for (const rule of RULES) {
      if (rule.skipGenerated && generated) continue;
      const re = new RegExp(rule.re.source, rule.re.flags);
      for (const match of line.matchAll(re)) {
        if (rule.accept && !rule.accept(match)) continue;
        const value = rule.valueGroup ? match[rule.valueGroup] : match[0];
        if (rule.placeholderAware && PLACEHOLDER_VALUE.test(value)) continue;
        findings.push({
          file: normalized,
          line: lineIndex + 1,
          rule: rule.id,
          preview: maskValue(value),
        });
      }
    }
  }

  return findings;
}

function isBinary(buffer) {
  const sampleLength = Math.min(buffer.length, 8192);
  for (let i = 0; i < sampleLength; i++) {
    if (buffer[i] === 0) return true;
  }
  return false;
}

export function scanRepository(rootDir = ROOT) {
  const listed = execFileSync('git', ['ls-files', '-z'], {
    cwd: rootDir,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  const files = listed.split('\0').filter(Boolean);
  const findings = [];
  let scanned = 0;

  for (const rel of files) {
    const normalized = rel.replace(/\\/g, '/');
    const full = path.join(rootDir, rel);
    let stat;
    try {
      stat = fs.statSync(full);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;

    if (isSensitivePath(normalized)) findings.push(...scanContent('', normalized));
    if (stat.size > MAX_FILE_BYTES) {
      findings.push({
        file: normalized,
        line: 0,
        rule: 'oversized-tracked-file',
        preview: `受控文件超过 ${MAX_FILE_BYTES} 字节，无法完成内容扫描，请拆分或移出版本库`,
      });
      continue;
    }

    const buffer = fs.readFileSync(full);
    scanned++;
    if (isBinary(buffer)) continue;
    findings.push(...scanContent(buffer.toString('utf8'), normalized));
  }

  return { files: scanned, findings };
}

function main() {
  const { files, findings } = scanRepository(ROOT);
  if (findings.length > 0) {
    console.error(`隐私扫描失败：在 ${files} 个受控文件中发现 ${findings.length} 处风险。`);
    for (const finding of findings.slice(0, 80)) {
      const location = finding.line > 0 ? `${finding.file}:${finding.line}` : finding.file;
      console.error(`  - ${location} [${finding.rule}] ${finding.preview}`);
    }
    if (findings.length > 80) console.error(`  ... 其余 ${findings.length - 80} 条已省略`);
    console.error('请移除或脱敏后重试；不要提交真实密钥、个人邮箱、手机号、身份证号或本机用户目录。');
    process.exitCode = 1;
    return;
  }
  console.log(`隐私扫描通过：已检查 ${files} 个受控文件，未发现密钥或隐私数据。`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
