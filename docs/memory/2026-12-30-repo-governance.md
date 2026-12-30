# 仓库治理与 CI（2026-12-30）

## 已落地

- 远端 CI：`.github/workflows/ci.yml`，job 为 `branch-policy`、`privacy-scan`、`verify`、`dependency-audit`。
- 本地 CI：`npm run ci:local`，pre-commit 钩子调用同一入口；`npm run hooks:install` 可重装。
- 隐私扫描：`scripts/ci/privacy-scan.mjs`，零依赖，扫描受控文件并脱敏输出。
- 构建：`scripts/lib/build-dist.mjs` 共享实现；CI 在 `tmp/` 重建 `dist/` 并逐字节比较。
- 测试：`tests/core.test.mjs` 与 `tests/ci-scripts.test.mjs`，共 14 项，使用 `node:test`。
- 文档：根目录 `AGENTS.md` 是协作总规范；`.gitattributes` 固定文本 LF，避免 Windows `core.autocrlf` 导致构建误报。

## 关键决策

1. `main` 是稳定主线，`dev` 是集成分支；两者都由仓库 Rulesets 保护。
2. 只能在自己的功能分支提交；流程固定为 `功能分支 -> PR -> dev`，验证通过后再 `dev -> PR -> main`。
3. `branch-policy` 校验合并方向：`main` 只接受本仓库 `dev` 的 PR；`dev` 不接受 `main` 或 `dev` 作为来源。
4. 规则集 `main-protection`（id 30885706）与 `dev-protection`（id 30885711）：禁止删除、禁止 non-fast-forward、合并需 PR、必须解决 review conversation、无 bypass actor，管理员同样受限。
5. 必需检查四项：`branch-policy`、`privacy-scan`、`verify`、`dependency-audit`，绑定 GitHub Actions integration id 15368。
6. `main` 只允许 Merge commit；`dev` 允许 Merge commit 与 Squash merge。`功能分支 -> dev` 推荐 Squash，`dev -> main` 必须 Merge commit。
7. 不配置 Copilot 评审，不把 Copilot 设为必需检查。该自动评审实际来源是 `xrzxrzx` 个人账号的 Copilot 设置，并非仓库规则集；2026-12-30 已在 GitHub 个人设置 `Copilot -> Code review` 关闭 **Automatic Copilot code review**（`Review new pushes` 随父开关禁用），之后该账号新建 PR 不再自动请求 Copilot。
8. Actions 权限设为仅 GitHub-owned actions、必须完整 SHA 固定；工作流中 `actions/checkout` 与 `actions/setup-node` 均按 SHA 固定。
9. 仓库已启用 Secret Scanning、Push Protection 与漏洞警报；`delete_branch_on_merge` 关闭，避免合并 `dev -> main` 时误删集成分支。
10. 本地 `main` 与 `dev` 当前工作区都指向同一内容树；`origin/dev` 是 `origin/main` 的祖先（Merge commit 发布链路）。

## 踩过的坑

- 首次将 `dev` squash 到 `main` 后，两边历史分叉；下一轮 `dev -> main` 对同一新增文件出现 add/add 冲突。已用同步分支合并 `main` 并以 Merge commit 合回 `dev` 修复，之后 `main` 只允许 Merge commit。
- 曾启用 `delete_branch_on_merge=true`，合并 `dev -> main` 时 GitHub 自动删除了 `dev`。已从 `16c8604` 恢复 `dev` 并关闭该设置；禁止对 `dev -> main` 使用 `gh pr merge --delete-branch`。
- Windows `core.autocrlf=true` 会让工作区 `dist/` 变成 CRLF，而重建输出为 LF。已加入 `.gitattributes` 的 `* text=auto eol=lf` 并归一化，切勿删除。
- 个人 Copilot 自动评审曾在每次新建 PR 时触发（包括 PR #1–#7），它不是本仓库 CI；取消运行不能阻止下次触发。已关闭个人账号的 `Automatic Copilot code review`，并确认开关刷新后保持 `false`、新 PR 不再产生 Copilot 检查。若其他贡献者自己开启了同类账号设置，仍需各自关闭。

## 常用核对

```bash
gh ruleset list --repo zakou-zakou/token-farm
gh api repos/zakou-zakou/token-farm/rules/branches/main
gh api repos/zakou-zakou/token-farm/rules/branches/dev
gh api repos/zakou-zakou/token-farm/actions/permissions
npm run ci:local
```
