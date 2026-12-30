#!/usr/bin/env node
// Local CI entrypoint. Run manually via `npm run ci:local` or automatically from the pre-commit hook.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkLocalBranch } from './branch-policy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function run(command, args) {
  console.log(`\n$ ${command} ${args.join(' ')}`);
  try {
    execFileSync(command, args, { cwd: ROOT, stdio: 'inherit', env: process.env });
  } catch (error) {
    if (typeof error.status === 'number' && error.status !== 0) {
      console.error(`\n命令失败（exit ${error.status}）：${command} ${args.join(' ')}`);
      process.exit(error.status);
    }
    throw error;
  }
}

function currentBranch() {
  try {
    return execFileSync('git', ['symbolic-ref', '--quiet', '--short', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function runNpm(args) {
  const candidates = [
    process.env.npm_execpath,
    path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    path.join(path.dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ];
  const cli = candidates.find((candidate) => candidate && fs.existsSync(candidate) && /npm-cli\.js$/i.test(candidate));
  if (cli) {
    run(process.execPath, [cli, ...args]);
    return;
  }
  run(process.platform === 'win32' ? 'npm.cmd' : 'npm', args);
}

function main() {
  console.log('=== Token Farm 本地 CI ===');
  const branch = currentBranch();
  const branchResult = checkLocalBranch(branch);
  if (!branchResult.ok) {
    console.error(`[1/4] 分支检查失败：${branchResult.reason}`);
    process.exit(1);
  }
  console.log(`[1/4] 分支检查通过：${branchResult.reason}`);

  console.log('\n[2/4] 隐私与密钥扫描');
  run(process.execPath, ['scripts/ci/privacy-scan.mjs']);

  console.log('\n[3/4] 语法、构建一致性与自动化测试');
  run(process.execPath, ['scripts/ci/verify.mjs']);

  console.log('\n[4/4] 依赖漏洞审计（high 及以上）');
  runNpm(['audit', '--audit-level=high']);

  console.log(`\n本地 CI 全部通过，分支 ${branch} 可以继续提交。请勿使用 --no-verify 跳过提交前检查。`);
}

main();
