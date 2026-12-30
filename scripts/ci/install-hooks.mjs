#!/usr/bin/env node
// Installs a local pre-commit hook that runs the same local CI gate before every commit.
// The hook is local-only (never committed); AGENTS.md documents how to reinstall it after cloning.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MARKER = '# token-farm-local-ci';

function main() {
  const force = process.argv.includes('--force');
  if (process.env.CI === 'true' && !force) {
    console.log('检测到 CI 环境，跳过本地 git 钩子安装。');
    return;
  }

  let gitPath;
  try {
    gitPath = execFileSync('git', ['rev-parse', '--git-path', 'hooks'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch {
    console.log('当前目录不是 git 仓库，跳过本地 git 钩子安装。');
    return;
  }

  const hooksDir = path.resolve(ROOT, gitPath);
  const target = path.join(hooksDir, 'pre-commit');
  fs.mkdirSync(hooksDir, { recursive: true });

  if (fs.existsSync(target)) {
    const existing = fs.readFileSync(target, 'utf8');
    if (!existing.includes(MARKER)) {
      if (!force) {
        console.warn(
          `检测到已有自定义 pre-commit 钩子（${target}），为避免覆盖未安装。` +
            '请手动将 `npm run ci:local` 接入，或备份后执行 `npm run hooks:install -- --force`。'
        );
        return;
      }
      const backup = `${target}.backup-${Date.now()}`;
      fs.copyFileSync(target, backup);
      console.warn(`已备份原有 pre-commit 钩子到 ${backup}`);
    }
  }

  const nodePath = process.execPath.replace(/\\/g, '/');
  const quotedNode = `'${nodePath.replace(/'/g, `'\\''`)}'`;
  const hook = [
    '#!/bin/sh',
    MARKER,
    'cd "$(git rev-parse --show-toplevel)" || exit 1',
    `${quotedNode} scripts/ci/local.mjs --hook`,
    '',
  ].join('\n');

  fs.writeFileSync(target, hook, 'utf8');
  try {
    fs.chmodSync(target, 0o755);
  } catch {
    // Windows does not rely on POSIX execute bits.
  }
  console.log(`已安装本地 pre-commit 钩子：${target}`);
}

main();
