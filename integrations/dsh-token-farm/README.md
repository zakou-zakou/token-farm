# dsh-token-farm

DeepSeek Harness 原生插件包，将「摸鱼田园 · Token Farm」注册为 DSH 插件：

- 在 DSH 左侧栏增加「摸鱼田园」入口；
- 点击后在 DSH 主区域以内嵌 iframe 加载 Token Farm 完整界面；
- 通过 `@deepseek-ai/dsh-mcp-manager/server` 行提供 `open_farm`、`farm_status`、`record_aigc_usage`、`add_ai_log_watcher` 四个 MCP 工具；
- MCP 进程以 `--mcp --serve-ui` 启动，UI 与工具共用同一进程和存档。

## 动态端口

Token Farm 在 HTTP 桥接启动后会原子写入 `~/.token-farm/runtime.json`：

```json
{
  "schema": 1,
  "pid": 1234,
  "host": "127.0.0.1",
  "port": 3846,
  "url": "http://127.0.0.1:3846",
  "mode": "mcp"
}
```

如果 3846 被占用，实际端口可能是 3847–3866。DSH host 插件通过 `GET /api/dsh-token-farm/runtime` 读取并校验 runtime.json 对应的进程与 `/healthz`，浏览器端只使用该接口返回的真实 URL，不再写死端口。

## 源码安装

先在 Token Farm 仓库根目录执行：

```bash
npm ci
npm run build
node install.mjs
```

再在 DSH 的 Plugins 页面用「Add plugin」选择本目录绝对路径，或通过 `plugin_manager.install_bundle` 安装：

```text
D:/Works/token-farm/integrations/dsh-token-farm
```

安装后插件包应链接到 DSH profile 的 `node_modules/dsh-token-farm`，并出现在「已安装的插件」中。

## 目录

- `cordis.patch.yml`：注册 `token-farm` MCP 行与 `token-farm-ui` 插件行；运行时路径由 `TOKEN_FARM_APP_ENTRY` 或用户目录解析，不含机器硬编码路径。
- `lib/index.js`：DSH host 半边，注册 `/api/dsh-token-farm/runtime` 路由，验证并返回真实端口/PID/URL。
- `lib/client.js`：DSH 浏览器半边，注册 `sidebar.panellist` 入口与 `main` 面板；加载中/失败会显示状态与重试按钮。
- `locale/*.json`：DSH 插件列表的标题与描述。
