#!/usr/bin/env node
// Enforces the collaboration flow:
//   feature/fix/chore branch --PR--> dev --PR--> main
// Direct pushes are blocked by repository rulesets; this check blocks invalid PR source branches.

import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROTECTED_BRANCHES = Object.freeze(['main', 'dev']);

export function checkLocalBranch(branch) {
  const name = String(branch || '').trim();
  if (!name) {
    return { ok: false, reason: '当前处于 detached HEAD；请先切到自己的功能分支再提交。' };
  }
  if (PROTECTED_BRANCHES.includes(name)) {
    return {
      ok: false,
      reason: `禁止直接在 ${name} 上提交。请从 dev 切出功能分支（如 feat/<主题> 或 fix/<主题>）后再提交。`,
    };
  }
  return { ok: true, reason: `当前分支 ${name} 允许提交。` };
}

export function checkPullRequestPolicy({ baseRef, headRef, baseRepo, headRepo }) {
  const base = String(baseRef || '').trim();
  const head = String(headRef || '').trim();
  const baseName = String(baseRepo || '').trim().toLowerCase();
  const headName = String(headRepo || '').trim().toLowerCase();

  if (!base || !head || !baseName || !headName) {
    return { ok: false, reason: '缺少 base/head 分支或仓库信息，无法校验合并方向。' };
  }

  if (base === 'main') {
    if (!['main', 'dev'].includes(head)) {
      return { ok: false, reason: `main 只接受来自 dev 的 PR，当前来源是 ${head}。请先合入 dev，再由 dev 合入 main。` };
    }
    if (head === 'main') {
      return { ok: false, reason: 'main 只接受来自 dev 的 PR，不能从 main 合并到自身。' };
    }
    if (headName !== baseName) {
      return { ok: false, reason: 'main 只接受本仓库 dev 分支发起的 PR，不接受 fork 或其他仓库的同名分支。' };
    }
    return { ok: true, reason: '允许：本仓库 dev -> main。' };
  }

  if (base === 'dev') {
    if (PROTECTED_BRANCHES.includes(head)) {
      return { ok: false, reason: `dev 只接受来自功能分支的 PR；${head} 不能作为来源分支。` };
    }
    return { ok: true, reason: `允许：${head} -> dev。` };
  }

  return { ok: false, reason: `仅允许向 dev 或 main 发起 PR，当前目标是 ${base}。` };
}

function main() {
  const [mode, ...args] = process.argv.slice(2);
  if (mode === '--pr') {
    const [baseRef, headRef, headRepo, baseRepo] = args;
    const result = checkPullRequestPolicy({ baseRef, headRef, headRepo, baseRepo });
    const log = result.ok ? console.log : console.error;
    log(`[branch-policy] ${result.ok ? '通过' : '拒绝'}：${result.reason}`);
    if (!result.ok) process.exitCode = 1;
    return;
  }

  console.error('用法：node scripts/ci/branch-policy.mjs --pr <baseRef> <headRef> <headRepo> <baseRepo>');
  process.exitCode = 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
