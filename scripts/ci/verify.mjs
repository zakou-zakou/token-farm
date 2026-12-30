#!/usr/bin/env node
// Offline verification: syntax check every tracked JS/MJS file, rebuild in a temp dir,
// compare dist byte-for-byte, then run the test suite.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildDist } from '../lib/build-dist.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function trackedFiles() {
  const listed = execFileSync('git', ['ls-files', '-z'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  return listed.split('\0').filter(Boolean);
}

function checkSyntax(files) {
  const scripts = files.filter((file) => /\.(?:mjs|cjs|js)$/i.test(file));
  const failures = [];
  for (const file of scripts) {
    const result = spawnSync(process.execPath, ['--check', file], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    if (result.status !== 0) {
      failures.push(`${file}\n${(result.stderr || result.stdout || '').trim()}`);
    }
  }
  if (failures.length > 0) {
    throw new Error(`语法检查失败（${failures.length}/${scripts.length}）：\n${failures.join('\n')}`);
  }
  console.log(`语法检查通过：${scripts.length} 个 JavaScript/MJS 文件。`);
}

async function checkBuildIsCurrent() {
  const tempRoot = path.join(ROOT, 'tmp', `verify-${process.pid}-${Date.now()}`);
  const tempDist = path.join(tempRoot, 'dist');
  try {
    await buildDist({ rootDir: ROOT, outDir: tempDist, logger: () => {} });
    const mismatches = [];
    for (const name of ['app.html', 'token-farm.mjs']) {
      const committed = path.join(ROOT, 'dist', name);
      const rebuilt = path.join(tempDist, name);
      if (!fs.existsSync(committed)) {
        mismatches.push(`dist/${name} 不存在`);
        continue;
      }
      const expected = fs.readFileSync(committed);
      const actual = fs.readFileSync(rebuilt);
      if (!expected.equals(actual)) mismatches.push(`dist/${name} 与源码重新构建结果不一致`);
    }
    if (mismatches.length > 0) {
      throw new Error(
        `构建产物不一致：\n- ${mismatches.join('\n- ')}\n请运行 npm run build，并将更新后的 dist/ 一并提交。`
      );
    }
    console.log('构建一致性通过：dist/app.html 与 dist/token-farm.mjs 均与源码重建结果逐字节一致。');
    const runtime = path.join(tempDist, 'token-farm.mjs');
    if (!fs.existsSync(runtime) || fs.statSync(runtime).size === 0) {
      throw new Error('构建产物 dist/token-farm.mjs 为空。');
    }
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

function runTests(files) {
  const tests = files.filter((file) => /^tests\/.+\.test\.m?js$/i.test(file));
  if (tests.length === 0) throw new Error('未找到 tests/*.test.mjs 测试文件。');
  console.log(`运行测试：${tests.length} 个测试文件。`);
  const result = spawnSync(process.execPath, ['--test', ...tests], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error(`测试失败（exit ${result.status}）。`);
  }
}

async function main() {
  const files = trackedFiles();
  checkSyntax(files);
  await checkBuildIsCurrent();
  runTests(files);
  console.log('本地验证全部通过。');
}

main().catch((error) => {
  console.error(error.message || String(error));
  process.exitCode = 1;
});
