# 摸鱼田园 · Token Farm

一款由真实工作 AI Token 消耗驱动的**零表情包纯矢量种田养鱼小插件**（统一单核全平台版）。

用你平时写代码、问问题、跑 Agent 消耗掉的真实 Token 买水、开垦农田、扩建鱼塘、升级水箱；每一块田、每一种作物、每一种鱼都有独立熟练度并缓慢成长，严格反数值膨胀且全品类收益均衡；当你的工作 AI 正在思考或输出时，农田与鱼塘自动获得 **1.50x 生长加速**。

---

## 核心特性

### 1. 真实多平台 AIGC Token 消耗与每 1M Token 美元定价
- 顶部实时展示**累计总 Token、今日 Token 与估算美元花费（USD）**。
- 内置 17 档主流模型 `$/1M Tokens`（Input / Cache / Output）参考价目表，覆盖 Google Gemini、Anthropic Claude、OpenAI GPT、DeepSeek、Qwen、Kimi、Doubao、GLM、Grok 等，并支持在界面内直接自定义修改单价。
- 自动兼容各厂商不同的 Token 计费口径（如 OpenAI/Codex/DeepSeek 含缓存输入扣减、Anthropic/Antigravity/DSH 互斥输入统计、`reasoningTokens` 防重复计费等）。

### 2. 工作 AI 实时思考加速（1.50x）
- 自动监听本机已安装工作 AI 的会话日志活跃写入状态（50 秒窗口），检测到工作 AI 正在思考时自动激活 **1.50x 生长加速**，加速过程不影响金币单位价值，避免数值崩坏。
- 网页端或其他外部工具也可通过界面一键手动开启，或调用本地 Webhook `POST /api/thinking` 实时联动。

### 3. 反膨胀、全均衡慢养成设计
- **12 块独立农田**（`Lv.1 -> Lv.10`）、**8 种作物**（`Lv.1 -> Lv.10`）、**6 种鱼类**（`Lv.1 -> Lv.10`），全部采用有界凹函数成长曲线，综合收益倍率硬封顶（约 `2.7x`），杜绝后期指数膨胀。
- 8 种作物与 6 种鱼类基础净收益严格拉齐（约 `4.33–4.67` 金币/分钟），靠差异化生长周期与 **Lv.3 / Lv.6 / Lv.9 特性词条** 形成玩法差异，没有废种子。
- 内置**轮作加成（+25% XP）**、**和谐共鸣光环**与**落后地块/物种 +40% 追赶经验加成**，鼓励均衡培养每一块田与每一种作物。
- 鱼菜共生闭环：鱼塘产出有机肥反哺农田，田间事件与野钓小游戏带来节奏变化。
- **守卫草坪 · Token 植物大战僵尸（v3.3 新增）**：纯代码 60fps 矢量 5x9 塔防标签页。直接消耗工作 AI 的 Token 能量部署 6 种植物（灵豆射手、聚能向阳花、硬壳坚果、霜露寒冰豆、双发连珠藤、绯红爆裂果），击败 5 阶僵尸掉落农庄币；内置严格 **Token 预算与防线战力动态限强导演系统**，无 Token 或无攻击植物时自动休战待机，绝不刷出打不过的超模僵尸，同时服务端硬封顶赏金防通胀。

### 4. 零表情包定制矢量 UI + 一键老板键
- 全项目严格 **0 Unicode Emoji**（构建期自动正则校验），所有作物生长阶段、游动鱼类、天气图标、田间装饰与 UI 图标均由纯代码几何 SVG（`src/ui/art.mjs`）绘制。
- 支持一键 **老板键（`B` 或 `Esc`）**，瞬间伪装为专业 AIGC Token 遥测监控控制台。

### 5. 单一核心、全 AI 宿主自适应架构
一套代码、一个零运行时依赖的统一产物（`dist/token-farm.mjs` + `dist/app.html`），无需为不同 AI 维护多份分支：
- **独立网页模式**：`node dist/token-farm.mjs` 启动本地服务（默认 `http://127.0.0.1:3846`），任何电脑、任何浏览器、搭配网页版或客户端 AI 都能直接玩。
- **自适应 MCP 模式**：`node dist/token-farm.mjs --mcp` 接入任意 MCP 宿主：
  - 支持 **MCP Apps** 的宿主（如 Antigravity）：自动渲染侧边栏/内嵌 `ui://` 视图。
  - 标准 MCP 宿主（如 DeepSeek Harness `dsh`、Claude Code、Cursor、Windsurf、Codex、Cline/Roo、Zed 等）：自动隐藏内部 UI 同步工具，只暴露干净的 4 个标准工具（`open_farm`、`farm_status`、`record_aigc_usage`、`add_ai_log_watcher`），并在调用 `open_farm` 时自动拉起本地网页版。
- **开箱自动识别 + 任意未来 AI 扩展**：
  - 自动探测本机已安装的 `dsh`（含多帧 `.jsonl.zstd` 与投影缓存）、Antigravity、Claude Code、Codex CLI、Gemini CLI、OpenCode、Cline/Roo 日志；未安装的工具静默跳过，绝不创建多余目录。
  - 界面内置「添加自定义 AI 日志目录」，支持任意 `.json` / `.jsonl` / `.jsonl.zstd` 目录启发式解析；同时提供 `POST /api/ingest`、`POST /api/thinking` 与 `inbox.jsonl` 通用接入协议。

---

## 快速开始

环境要求：**Node.js v18+**（推荐 **v22+**，原生支持多帧 Zstd 日志解压）。

### 方式 A：免安装直接运行（推荐尝鲜 / 网页 AI）
仓库已包含预构建的零依赖运行文件，克隆或下载后无需 `npm install` 即可直接启动：

```bash
node dist/token-farm.mjs
```

启动后自动打开 `http://127.0.0.1:3846`。

### 方式 B：一键安装到 `~/.token-farm` 并自动生成多 AI 接入配置
```bash
node install.mjs
```

安装程序会：
1. 将统一核心安装或原地更新到中立目录 `~/.token-farm/app/`（存档独立保存在 `~/.token-farm/data/`，更新不丢进度）。
2. 在 `~/.token-farm/adapters/` 下生成：
   - `mcp-standard.json`：适用于 Claude Code、Cursor、Windsurf、Codex、Cline/Roo 等标准 MCP 客户端。
   - `dsh-cordis.patch.yml`：适用于 DeepSeek Harness（`dsh`）的官方 Cordis 补丁配置。
3. 若本机已安装 Antigravity（检测到 `~/.gemini/config/plugins` 存在），自动挂载薄壳插件指向同一份核心；未安装则不触碰 `~/.gemini`。

### 各主流 AI 接入示例

- **DeepSeek Harness (`dsh`)**：
  - 推荐：安装原生插件包 `integrations/dsh-token-farm/`，在 DSH 左侧栏获得「摸鱼田园」入口与内嵌 UI；详见 [DSH 插件说明](./integrations/dsh-token-farm/README.md)。插件启动的运行时写入 `~/.token-farm/runtime.json`，界面自动跟随实际端口/PID。
  - 仅需 MCP 工具时，也可用传统补丁：
  ```bash
  dsh --profile web --patch "~/.token-farm/adapters/dsh-cordis.patch.yml"
  ```
- **Claude Code**：
  ```bash
  claude mcp add token-farm -- node "~/.token-farm/app/dist/token-farm.mjs" --mcp
  ```
- **Cursor / Windsurf / 其他标准 MCP 客户端**：
  将 `~/.token-farm/adapters/mcp-standard.json` 中的 `token-farm` 片段合并到你的 MCP 配置文件即可。
- **自定义 HTTP 接入（任意外部脚本 / 浏览器扩展）**：
  - 上报 Token 用量：`POST http://127.0.0.1:3846/api/ingest`
  - 触发思考加速：`POST http://127.0.0.1:3846/api/thinking`

---

## 目录结构

```text
token-farm/
├── src/
│   ├── core/
│   │   ├── catalog.mjs     # 作物/鱼类/词条/反膨胀平衡曲线与事件目录
│   │   ├── pricing.mjs     # 10 平台描述 + 17 档每 1M Token 美元价目表
│   │   ├── telemetry.mjs   # 多 AI 日志自动发现、多帧 Zstd 解压、启发式解析与思考检测
│   │   ├── engine.mjs      # 确定性模拟引擎、和谐共鸣/追赶加成、原子存档持久化
│   │   └── runtime.mjs     # 统一入口（本地 HTTP 服务 + 自适应 MCP Server）
│   └── ui/
│       ├── art.mjs         # 零表情包纯代码几何 SVG 图形库
│       ├── styles.css      # 主题与界面样式（含老板键伪装样式）
│       ├── template.html   # 单文件前端模板
│       ├── defense.mjs     # 60fps 纯矢量 Canvas 5x9 守卫草坪（Token PvZ）引擎
│       └── app.mjs         # 前端交互、双通道传输（MCP Apps / HTTP）与 60fps 垂钓条
├── dist/
│   ├── app.html            # 预构建单文件前端（0 Emoji 校验通过）
│   └── token-farm.mjs      # 预构建零依赖统一后端核心
├── assets/logo.svg         # 矢量图标
├── skills/token-farm/      # Agent Skill 说明
├── integrations/dsh-token-farm/ # DSH 原生插件：左侧入口、内嵌 UI、runtime.json 动态端口
├── scripts/build-all.mjs   # 一键构建、零表情校验与通用压缩包打包脚本
├── install.mjs             # 跨平台中立安装与原地升级脚本
└── package.json
```

---

## 二次开发与构建

```bash
npm install
node scripts/build-all.mjs
```

执行后会自动完成：
1. 打包单文件前端至 `dist/app.html` 并执行零 Unicode Emoji 强制校验；
2. 打包零运行时依赖核心至 `dist/token-farm.mjs`；
3. 生成跨平台通用压缩包（附带 Windows `.bat` 与 macOS `.command` 启动脚本）；
4. 若本机装有 Antigravity，同步热更新本地薄壳插件。

---

## License

[MIT](./LICENSE)
