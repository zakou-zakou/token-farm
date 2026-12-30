#!/usr/bin/env node
// Single-command unified build, local sync, and universal release packager
// Edit code ONCE -> run `node scripts/build-all.mjs` -> updates UI + universal bundle + local Antigravity + ONE shareable zip!

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
fs.mkdirSync(distDir, { recursive: true });

// 1. Build single-file zero-emoji UI -> dist/app.html
const uiRes = await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'ui', 'app.mjs')],
  bundle: true,
  format: 'iife',
  target: ['es2022'],
  minify: true,
  write: false,
});
const cssCode = fs.readFileSync(path.join(rootDir, 'src', 'ui', 'styles.css'), 'utf8');
const tpl = fs.readFileSync(path.join(rootDir, 'src', 'ui', 'template.html'), 'utf8');
const html = tpl
  .replace('/*__INLINE_CSS__*/', () => cssCode)
  .replace('/*__INLINE_JS__*/', () => uiRes.outputFiles[0].text);

// Build-time zero-emoji enforcement!
const emojiMatch = html.match(/\p{Extended_Pictographic}/gu);
if (emojiMatch) {
  throw new Error(`Zero-emoji build check failed! Found: ${emojiMatch.slice(0, 5).join(', ')}`);
}
const htmlOut = path.join(distDir, 'app.html');
fs.writeFileSync(htmlOut, html, 'utf8');
console.log(`[1/4] Built ${htmlOut} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, 0 emojis)`);

// 2. Build SINGLE unified zero-dependency runtime -> dist/token-farm.mjs
const runtimeOut = path.join(distDir, 'token-farm.mjs');
await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'core', 'runtime.mjs')],
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'esm',
  minify: true,
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
  outfile: runtimeOut,
});
console.log(`[2/4] Built ${runtimeOut} (${(fs.statSync(runtimeOut).size / 1024).toFixed(1)} KB, 0 runtime deps)`);

// 3. Stage ONE single universal shareable package (works on Antigravity, dsh, Claude Code, Cursor, Codex, Web AI, ANY OS!)
const stageBase = path.join(rootDir, '.release-stage');
const stagePkg = path.join(stageBase, 'token-farm');
fs.rmSync(stageBase, { recursive: true, force: true });
fs.mkdirSync(path.join(stagePkg, 'dist'), { recursive: true });

function copyDir(s, d) {
  fs.mkdirSync(d, { recursive: true });
  for (const ent of fs.readdirSync(s, { withFileTypes: true })) {
    const sp = path.join(s, ent.name);
    const dp = path.join(d, ent.name);
    if (ent.isDirectory()) copyDir(sp, dp);
    else fs.copyFileSync(sp, dp);
  }
}

fs.copyFileSync(htmlOut, path.join(stagePkg, 'dist', 'app.html'));
fs.copyFileSync(runtimeOut, path.join(stagePkg, 'dist', 'token-farm.mjs'));
fs.copyFileSync(path.join(rootDir, 'install.mjs'), path.join(stagePkg, 'install.mjs'));
fs.copyFileSync(path.join(rootDir, 'package.json'), path.join(stagePkg, 'package.json'));
copyDir(path.join(rootDir, 'assets'), path.join(stagePkg, 'assets'));
copyDir(path.join(rootDir, 'skills'), path.join(stagePkg, 'skills'));
copyDir(path.join(rootDir, 'src'), path.join(stagePkg, 'src'));
copyDir(path.join(rootDir, 'scripts'), path.join(stagePkg, 'scripts'));

// Launcher scripts (work directly OR after install)
const startBat = `@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\nwhere node >nul 2>nul\r\nif errorlevel 1 (\r\n  echo [错误] 未检测到 Node.js，请先安装 Node.js ^(推荐 v22+^)：https://nodejs.org/\r\n  pause\r\n  exit /b 1\r\n)\r\nnode "%~dp0dist\\token-farm.mjs"\r\npause\r\n`;
const installBat = `@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\nwhere node >nul 2>nul\r\nif errorlevel 1 (\r\n  echo [错误] 未检测到 Node.js，请先安装 Node.js ^(推荐 v22+^)：https://nodejs.org/\r\n  pause\r\n  exit /b 1\r\n)\r\nnode "%~dp0install.mjs"\r\npause\r\n`;
const startMac = `#!/bin/bash\ncd "$(dirname "$0")"\ncommand -v node >/dev/null 2>&1 || { echo "请先安装 Node.js (v22+)"; read -p "按回车退出..."; exit 1; }\nnode "./dist/token-farm.mjs"\n`;
const installMac = `#!/bin/bash\ncd "$(dirname "$0")"\ncommand -v node >/dev/null 2>&1 || { echo "请先安装 Node.js (v22+)"; read -p "按回车退出..."; exit 1; }\nnode "./install.mjs"\nread -p "按回车退出..."\n`;

fs.writeFileSync(path.join(stagePkg, '启动摸鱼田园_Windows.bat'), startBat, 'utf8');
fs.writeFileSync(path.join(stagePkg, '安装或更新_Windows.bat'), installBat, 'utf8');
fs.writeFileSync(path.join(stagePkg, '启动摸鱼田园_macOS.command'), startMac, 'utf8');
fs.writeFileSync(path.join(stagePkg, '安装或更新_macOS.command'), installMac, 'utf8');

const readme = `# 摸鱼田园 · Token Farm v3.0（全平台统一通用版）

一套统一内核、一个压缩包，**同时适配市面上几乎所有工作 AI 工具**，无需按平台区分版本，以后更新只需覆盖升级一次即可全部同步。

## 为什么这套架构不绑定任何单一 AI？
1. **单内核双宿主自适应（dist/token-farm.mjs）**：
   - 直接启动：内嵌本地网页端（http://127.0.0.1:3846），零依赖，浏览器即开即玩。
   - 以 \`--mcp\` 接入任意 MCP 客户端（DeepSeek Harness \`dsh\`、Antigravity、Claude Code、Cursor、Windsurf、Codex、Cline/Roo、OpenCode、Gemini CLI、Zed 等）：运行时自动识别宿主能力——支持 MCP Apps 的宿主直接内嵌侧边栏，普通 MCP 宿主自动拉起本地网页版。
2. **通用启发式 AI 日志引擎 + 自定义目录挂载**：
   - 零配置自动识别本机已安装的工具（\`dsh\`、Antigravity、Claude Code、Codex、Gemini CLI、OpenCode、Cline/Roo），未安装的静默跳过、绝不创建多余目录。
   - 界面内支持直接填入**任意当前或未来 AI 工具的日志目录**（支持 \`.json\` / \`.jsonl\` / \`.jsonl.zstd\`），免改代码即可自动解析 Token、估算美元花费并触发 **1.50x 思考加速**。
   - 同时提供本地通用 Webhook（\`POST /api/ingest\` 与 \`POST /api/thinking\`）与 \`inbox.jsonl\` 落盘接入。

## 快速使用（无需 npm install）
- **免安装直接玩（任意电脑/任意 AI）**：解压后 Windows 双击 \`启动摸鱼田园_Windows.bat\`（macOS 双击 \`启动摸鱼田园_macOS.command\` 或运行 \`node dist/token-farm.mjs\`）。
- **一键安装 / 原地升级（推荐，统一管理多 AI 接入）**：Windows 双击 \`安装或更新_Windows.bat\`（macOS 双击 \`安装或更新_macOS.command\` 或运行 \`node install.mjs\`）。
  - 会把核心装到中立目录 \`~/.token-farm/app/\`（个人存档独立保存在 \`~/.token-farm/data/\`，更新不丢进度）。
  - 自动检测本机装了哪些工作 AI，生成通用 MCP 接入配置（\`~/.token-farm/adapters/\`），如果装了 Antigravity 也会自动挂载薄壳插件指向同一份核心。

## 开发者单命令构建发布
在源码目录修改代码后，只需执行：
\`\`\`bash
node scripts/build-all.mjs
\`\`\`
即可一次性完成前端构建、零依赖统一内核打包、本机插件热更新和全平台通用压缩包输出。
`;
fs.writeFileSync(path.join(stagePkg, 'README.md'), readme, 'utf8');
fs.writeFileSync(path.join(stageBase, '点我查看使用与安装说明.txt'), readme, 'utf8');

// 4. Zip into ONE universal archive at scratch root
const zipOut = path.resolve(rootDir, '..', 'token-farm-universal-v3.2.zip');
if (process.platform === 'win32') {
  const psCmd = `Add-Type -AssemblyName System.IO.Compression.FileSystem; if (Test-Path '${zipOut}') { Remove-Item '${zipOut}' -Force }; [System.IO.Compression.ZipFile]::CreateFromDirectory('${stageBase}', '${zipOut}', [System.IO.Compression.CompressionLevel]::Optimal, $false)`;
  execFileSync('powershell.exe', ['-NoProfile', '-Command', psCmd], { stdio: 'inherit' });
} else {
  execFileSync('zip', ['-qr', zipOut, '.'], { cwd: stageBase, stdio: 'inherit' });
}
fs.rmSync(stageBase, { recursive: true, force: true });
console.log(`[3/4] Packaged universal zip: ${zipOut} (${(fs.statSync(zipOut).size / 1024).toFixed(1)} KB)`);

// 5. Sync local neutral ~/.token-farm/app/ AND thin Antigravity wrapper if Antigravity exists on this dev machine
const agyPlugins = path.join(os.homedir(), '.gemini', 'config', 'plugins');
if (fs.existsSync(agyPlugins)) {
  const localApp = path.join(os.homedir(), '.token-farm', 'app');
  fs.mkdirSync(path.join(localApp, 'dist'), { recursive: true });
  fs.copyFileSync(htmlOut, path.join(localApp, 'dist', 'app.html'));
  fs.copyFileSync(runtimeOut, path.join(localApp, 'dist', 'token-farm.mjs'));
  copyDir(path.join(rootDir, 'assets'), path.join(localApp, 'assets'));
  copyDir(path.join(rootDir, 'skills'), path.join(localApp, 'skills'));

  // Update local Antigravity plugin to point directly to the single unified dist/token-farm.mjs!
  const agyPlug = path.join(agyPlugins, 'token-farm');
  fs.mkdirSync(agyPlug, { recursive: true });
  fs.writeFileSync(
    path.join(agyPlug, 'plugin.json'),
    JSON.stringify(
      {
        name: 'token-farm',
        displayName: '摸鱼田园 · Token Farm',
        version: '3.0.0',
        description:
          '全平台统一内核的零表情包矢量种田养鱼插件：兼容任意工作 AI（内置主流解析 + 自定义目录挂载），实时显示总 Token 与每 1M 美元花费，AI 思考时 1.50x 加速。',
        logo: 'assets/logo.svg',
        suggestedPrompts: [
          '打开摸鱼田园，看看农田、鱼塘和 AIGC 费用统计',
          '查看总 Token 量、各模型每 1M 美元单价和思考加速状态',
          '帮我看看哪些田地和种子等级偏低，推荐下一轮均衡轮作',
        ],
      },
      null,
      2
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(agyPlug, 'mcp_config.json'),
    JSON.stringify(
      {
        mcpServers: {
          'token-farm': {
            command: 'node',
            args: [path.join(localApp, 'dist', 'token-farm.mjs'), '--mcp', '--data_dir=${PLUGIN_DATA}'],
          },
        },
      },
      null,
      2
    ),
    'utf8'
  );
  copyDir(path.join(rootDir, 'assets'), path.join(agyPlug, 'assets'));
  copyDir(path.join(rootDir, 'skills'), path.join(agyPlug, 'skills'));
  console.log(`[4/4] Synced unified core to ${localApp} & linked Antigravity thin wrapper (${agyPlug})`);
}
