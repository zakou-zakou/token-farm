# AGENTS.md - Token Farm 协作与工程规范

本文件适用于整个仓库，是人类开发者与自动化编码代理进入本项目时必须遵守的最高优先级本地规范。
若它与个人习惯、外部模板或历史做法冲突，以本文件为准；需要调整规则时，必须走功能分支和 PR，不得在受保护分支上直接修改。

## 1. 项目速览

- 项目：摸鱼田园 · Token Farm，工作 AI Token 驱动的种田养鱼插件，同时支持独立网页与自适应 MCP 宿主。
- 技术栈：Node.js ESM（`.mjs`）、esbuild 前端与运行时打包、`node:test` 自动化测试；运行时产物零第三方依赖。
- 源码目录：`src/core/` 为模拟引擎、定价、遥测与运行时；`src/ui/` 为界面；`dist/` 为提交到仓库的生成产物。
- Node.js 要求：README 声明 v18+，推荐 v22+；远端 CI 使用 Node.js 22。

## 2. 分支模型与提交铁律

`main` 是稳定主线，`dev` 是集成分支。`main` 与 `dev` 都受仓库规则集保护。

### 2.1 不可绕过的规则

1. **禁止直接向 `main` 或 `dev` 提交、推送、强推、删除或改写历史。**
2. **所有改动必须先落到开发者自己的功能分支**，包括代码、CI、脚本、文档与配置。
3. **合并方向只有两条**：
   - 功能分支（非 `main`、非 `dev`） -> PR -> `dev`
   - 本仓库 `dev` -> PR -> `main`
4. **禁止**从功能分支直接向 `main` 开 PR；**禁止**从 `main` 向 `dev` 开 PR；**禁止** fork 或其他仓库的同名 `dev` 合入 `main`。
5. 不得使用 `git commit --no-verify`、管理员绕过、改写保护规则等方式规避检查。CI 红灯时不得合并。
6. 不使用 `rebase` / `force-push` 改写已经推送的历史。需要修正时新增提交。
7. **`dev -> main` 必须有用户的当次明确指令。** 默认开发流程到功能分支合入 `dev`、`dev` 的 CI 全绿并完成验证就结束；**不得**在未获指令时自动创建 `dev -> main` PR、自动合并 `main` 或主动推送 `main`。即使 `dev` 已验证通过，也必须停下等待用户明确说“推 main / 合并到 main / 发布到 main”等指令。一次授权只对当次指定的改动有效，不能类推为后续改动或长期授权。

### 2.2 标准工作流

```bash
# 1. 从最新 dev 切出自己的功能分支
git switch dev
git pull --ff-only
git switch -c feat/<主题>        # 也可用 fix/ chore/ docs/ refactor/ test/ 前缀

# 2. 首次克隆后安装依赖与本地提交钩子
npm ci
npm run hooks:install

# 3. 开发并保持生成产物同步
npm run build                    # 修改 src/ 后必须执行，并把 dist/ 一并提交
npm run ci:local                 # 每次提交前必须全绿（已装钩子时会自动执行）
git add <改动文件>
git commit -m "feat: <摘要>"

# 4. 推送功能分支，向 dev 开 PR；等待四项 CI 检查全部通过后合并（推荐 Squash merge）
git push -u origin feat/<主题>
gh pr create --base dev --head feat/<主题> --fill
gh pr merge <PR编号> --squash

# 5. 【默认到此为止】dev 验证通过后先停下汇报；只有收到用户当次明确要求推 main 时才执行：
#    从 dev 向 main 开 PR，检查全绿后必须用 Merge commit 合并
gh pr create --base main --head dev --fill --title "<发布或集成摘要>"
gh pr merge <PR编号> --merge
```

合并到 `dev` 后，先确认 `dev` 分支上的 CI 全绿，并在本地或预发环境做必要的冒烟验证。**验证通过不等于获准发布到 `main`**：`dev` 是默认交付终点，此时应停下汇报结果；只有用户针对这次改动明确下达“推 main / 合并 main / 发布 main”的指令后，才允许创建 `dev -> main` PR 并合并。用户只让你“推到 dev / 合并这个 PR / 修复并测试”，都不包含 `main` 授权。

合并 PR 后，本地及时同步：

```bash
git switch dev && git pull --ff-only
git switch main && git pull --ff-only
```

### 2.3 分支保护与合并门槛

`main` 与 `dev` 的规则集（GitHub Rulesets）启用：

- 禁止删除分支；
- 禁止非快进推送（force push）；
- 合并前必须有 Pull Request；
- 必须解决所有 review conversation；
- 合并前必须通过以下四项状态检查（GitHub 会在 PR 的合并结果上运行 CI）：
  - `branch-policy`
  - `privacy-scan`
  - `verify`
  - `dependency-audit`

分支保护对仓库管理员同样生效。`branch-policy` 负责校验 PR 的合并方向；规则集负责在服务端阻止直推。

合并方式有硬性区别：

- `功能分支 -> dev`：推荐 Squash merge，保持 `dev` 历史整洁；也允许普通 Merge commit。
- `dev -> main`：**必须使用 Merge commit（Create a merge commit）**，禁止 Squash merge 与 Rebase merge。`main` 的规则集只允许 `merge`。这样 `dev` 的提交历史会真实进入 `main`，下一轮开发不会因为两边各自产生独立提交而出现 add/add 冲突。
- 若误操作导致历史分叉：从 `dev` 切出非受保护分支，合并 `main` 解决冲突后，用 Merge commit 合回 `dev`，再继续 `dev -> main`；不得强推改写历史。

规则集不启用“要求分支与目标分支保持最新”的严格模式：若有冲突，开发者在自己分支或同步分支解决即可；四项必需检查仍然必须在 PR 合并结果上通过。

仓库不配置 Copilot 评审规则，也不把 Copilot 设为必需检查。CI 中的四项检查都是确定性的工程门禁；人工评审可按需要自行添加。若 GitHub 账号级别开启了“自动评审本人创建的 PR”，该行为属于个人 Copilot 设置，不是本仓库 CI 或分支保护的一部分。

## 3. 本地 CI：提交前必须通过

### 3.1 强制要求

每次 `git commit` 前都必须通过 `npm run ci:local`。`npm run hooks:install` 会安装本地 `pre-commit` 钩子，自动执行同一个入口；即使钩子被误删，也必须手动运行，不得跳过。

`npm run ci:local` 依次执行：

1. **分支检查**：当前必须是功能分支；`main`、`dev` 或 detached HEAD 直接失败。
2. **隐私与密钥扫描**：扫描所有受版本控制的文件。
3. **语法、构建一致性与自动化测试**：
   - 对所有受控 `.js` / `.cjs` / `.mjs` 执行 `node --check`；
   - 用 `scripts/lib/build-dist.mjs` 在 `tmp/` 下重新构建 `app.html` 与 `token-farm.mjs`，并与仓库中的 `dist/` 逐字节比较；不一致直接失败，不会改动工作区；
   - 运行 `tests/*.test.mjs`。
4. **依赖漏洞审计**：`npm audit --audit-level=high`，发现 high / critical 漏洞直接失败。

注意：

- 钩子安装在当前克隆的实际 git hooks 目录（由 `git rev-parse --git-path hooks` 决定），不会提交到仓库。新克隆或换机器后要重新执行 `npm run hooks:install`；`npm ci` 的 `prepare` 也会尝试自动安装。
- 如果已有自定义 `pre-commit` 钩子，安装脚本不会静默覆盖，会提示手动接入，或先备份再用 `npm run hooks:install -- --force`。
- `tmp/` 只用于本地验证临时目录，已在 `.gitignore` 中忽略，不得提交。

### 3.2 常用命令

| 命令 | 用途 |
|---|---|
| `npm ci` | 按锁文件安装依赖；CI 与本地首次准备使用 |
| `npm run hooks:install` | 安装或刷新本地 `pre-commit` 钩子 |
| `npm run ci:local` | 本地 CI 总入口，提交前必须全绿 |
| `npm run ci:privacy` | 只跑隐私/密钥扫描 |
| `npm run ci:verify` | 只跑语法、构建一致性、测试 |
| `npm test` | 只跑自动化测试 |
| `npm run build` | 由 `src/` 生成 `dist/app.html` 与 `dist/token-farm.mjs`，不打包、不同步本机 |
| `npm run build:release` | 完整发布打包，会生成压缩包并可能同步本机插件；不得在 CI 中运行 |

### 3.3 远端 CI

`.github/workflows/ci.yml` 在以下时机运行：

- 向 `main` 或 `dev` 发起 Pull Request；
- 推送到 `main` 或 `dev`（即 PR 合并后）；
- 手动 `workflow_dispatch`。

四个 job 与规则集必需检查同名：

- `branch-policy`：只在 PR 运行，校验 `功能分支 -> dev -> main`。
- `privacy-scan`：运行 `npm run ci:privacy`。
- `verify`：`npm ci` 后运行 `npm run ci:verify`。
- `dependency-audit`：运行 `npm audit --audit-level=high`。

工作流只申请 `contents: read` 权限，不使用仓库写权限令牌，不接入 Copilot 评审。

## 4. 隐私与敏感信息红线

以下内容一律不得提交到本仓库，包括测试、示例、文档、脚本和构建产物：

- API Key、访问令牌、GitHub Token、私钥、证书、数据库口令、Cookie、Session 等真实凭据；
- `.env` / `.env.local` 等环境文件（只有占位符的 `.env.example`、`.env.sample`、`.env.template` 允许）；
- `id_rsa`、`*.pem`、`*.key`、`*.p12`、`credentials.json`、`secrets.*`、`cookies.json`、`auth.json` 等敏感文件；
- 真实个人邮箱、手机号、身份证号、银行卡号、住址等个人隐私；
- 带真实用户名的主机绝对路径（如 `C:\Users\<真实用户名>\...`）、个人日志、用户存档和本机 AI 会话内容。

要求：

1. 示例统一用占位符，例如 `YOUR_API_KEY`、`example@example.com`、`<user>`。
2. 测试中需要构造假令牌时，必须使用明显的合成值，且不得是任何真实凭据；不要依赖“Secret Scanning 不会管测试目录”的想法。
3. `scripts/ci/privacy-scan.mjs` 覆盖私钥、主流厂商令牌、JWT、带凭据 URL、通用秘密赋值、`.env` 赋值、npmrc 凭据、个人邮箱、本机用户目录、中国大陆手机号与校验合法的身份证号，以及敏感文件名与超大受控文件。
4. 扫描结果中的值会被脱敏，禁止为了排查而把真实密钥打印到日志或 Issue。
5. 一旦真实凭据进入提交或历史：立即吊销/轮换该凭据，再按团队流程清理历史。只删除当前文件不等于消除泄露。
6. 仓库已启用 GitHub Secret Scanning 与 Push Protection；这是服务端兜底，不替代本地扫描。

## 5. 编码、构建与测试约定

- 使用 ESM `.mjs`；保持现有模块风格，不引入不必要的运行时依赖。
- 只改 `src/` 等源码，不手改 `dist/`。修改源码后运行 `npm run build`，把更新后的 `dist/app.html` 与 `dist/token-farm.mjs` 一并提交。
- `scripts/lib/build-dist.mjs` 是唯一的产物构建实现。`scripts/build.mjs`（开发构建）与 `scripts/build-all.mjs`（发布打包）共用它，不要在别处复制构建逻辑。
- 构建期会强制检查界面 HTML 与内联代码零 Unicode Emoji（Extended_Pictographic）；不要在 UI 产物里加入表情符号。
- 新增或修复逻辑须在 `tests/*.test.mjs` 中补回归测试；测试使用 Node 内置 `node:test` 与 `node:assert/strict`，不新增测试框架依赖。
- 依赖变更必须同步更新 `package.json` 与 `package-lock.json`，并保证 `npm ci` 可复现。
- `dist/`、`package-lock.json` 是生成/锁定产物，但仍参与隐私扫描中的高置信度凭据检查。
- 新增脚本必须保证在 Windows PowerShell、Git Bash 与 GitHub Actions Ubuntu 环境下都能运行。

## 6. 常见失败与处理

| 失败项 | 处理 |
|---|---|
| `分支检查失败` | 你正在 `main` / `dev` 或 detached HEAD；从 `dev` 切功能分支后再提交 |
| `branch-policy` 拒绝 | 检查 PR 目标：功能分支只能合 `dev`，`main` 只能由本仓库 `dev` 合入 |
| `privacy-scan` 失败 | 按报告位置移除或脱敏；不要加入“永久忽略真实密钥”的后门 |
| `构建产物不一致` | 运行 `npm run build`，把 `dist/` 的变化与源码一起提交 |
| `dependency-audit` 失败 | 升级有漏洞的依赖并更新锁文件；不要用降低审计阈值来绕过 |
| 合并按钮被规则集阻止 | 确认 PR 目标正确、检查全绿、无合并冲突、对话已解决；不要请求管理员绕过 |

## 7. 给自动化编码代理的补充要求

- 开始修改前先读本文件，并检查 `git status`、当前分支与目标 PR 方向。
- 绝不在 `main` 或 `dev` 上落提交；如果当前在受保护分支，先切出功能分支。
- **默认任务是交付到 `dev` 为止。** 功能分支合入 `dev` 且 CI、验证全绿后即视为本轮默认目标完成，不得“顺手”自动继续合并 `dev -> main`。只有用户当次消息明确要求推 `main` 才可继续；不要把之前的授权沿用到下一个任务。
- 不得修改或关闭分支保护、必需检查、隐私扫描规则来让某个改动“通过”。如确需调整治理规则，应作为独立改动在功能分支提出并走完整 PR 流程。
- 不要启用 Copilot 自动评审，不要添加自动批准、自动合并的旁路。
- 交付前必须给出真实证据：`npm run ci:local` 输出、测试结果、实际 diff；不能只写“应该没问题”。

## 8. 项目本地记忆

- 本仓库的治理决策、踩坑与运维核对命令记录在 `docs/memory/`，入口是 `docs/memory/README.md`。
- 开始新会话或接手任务时先粗读记忆索引；涉及仓库配置的事实，先用 `gh` 或 git 核对远端现状，不单凭记忆下结论。
- 新的长期决策或踩坑在阶段收尾时追加到对应主题文件，不要把所有内容堆进入口索引。
