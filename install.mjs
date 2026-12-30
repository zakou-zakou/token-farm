#!/usr/bin/env node
// Universal Installer & Upgrader for Token Farm v3.0
// Installs ONE neutral runtime into ~/.token-farm/app/ (never overwrites saves, never touches
// ~/.gemini unless Antigravity is actually installed on this machine).
// Any future update replaces ~/.token-farm/app/ in place — every wired AI updates simultaneously!

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const home = os.homedir();
const pkgVersion = (() => {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
    if (pkg?.version) return String(pkg.version);
  } catch {}
  return '3.3.0';
})();
const installRoot = path.join(home, '.token-farm');
const appDir = path.join(installRoot, 'app');
const dataDir = path.join(installRoot, 'data');
const adaptersDir = path.join(installRoot, 'adapters');

function copyRecursive(src, dst) {
  if (!fs.existsSync(src)) return;
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const ent of fs.readdirSync(src)) {
      copyRecursive(path.join(src, ent), path.join(dst, ent));
    }
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

console.log('================================================================');
console.log(`  摸鱼田园 · Token Farm v${pkgVersion} — 通用安装 / 原地更新程序`);
console.log('================================================================');

fs.mkdirSync(appDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(adaptersDir, { recursive: true });

// 1. Copy unified zero-dependency runtime into neutral ~/.token-farm/app/
for (const rel of [
  'dist',
  'assets',
  'skills',
  'package.json',
  'README.md',
  '启动摸鱼田园_Windows.bat',
  '启动摸鱼田园_macOS.command',
]) {
  const srcPath = path.join(__dirname, rel);
  if (fs.existsSync(srcPath)) copyRecursive(srcPath, path.join(appDir, rel));
}

const runtimeEntry = path.join(appDir, 'dist', 'token-farm.mjs');
const runtimePosix = runtimeEntry.replace(/\\/g, '/');
console.log(`[1/3] 统一核心已安装/更新至: ${appDir}`);
console.log(`      个人存档目录(更新保留): ${dataDir}`);

// 2. Generate standard universal adapter snippets (usable in ANY MCP client!)
const stdMcpJson = {
  mcpServers: {
    'token-farm': {
      command: 'node',
      args: [runtimeEntry, '--mcp'],
    },
  },
};
fs.writeFileSync(
  path.join(adaptersDir, 'mcp-standard.json'),
  JSON.stringify(stdMcpJson, null, 2),
  'utf8'
);

const dshYml = [
  '# DeepSeek Harness (dsh) 官方 Cordis 补丁片段 (@deepseek-ai/dsh-mcp-manager/server)',
  '# 用法 1（推荐）：启动 dsh 时附带 --patch 参数，或把下面内容追加到 ~/.dsh/cordis.patch.yml',
  '#   dsh --profile web --patch "' + path.join(adaptersDir, 'dsh-cordis.patch.yml').replace(/\\/g, '/') + '"',
  '- insert:',
  '    - id: mcp-server-token-farm',
  "      name: '@deepseek-ai/dsh-mcp-manager/server'",
  '      config:',
  '        serverName: token-farm',
  '        transport: stdio',
  '        command: node',
  '        args:',
  `          - "${runtimePosix}"`,
  '          - "--mcp"',
  '',
].join('\n');
fs.writeFileSync(path.join(adaptersDir, 'dsh-cordis.patch.yml'), dshYml, 'utf8');

// 3. Auto-detect installed work AI hosts on THIS machine (never creates directories for unowned AIs!)
const detected = [];

// Antigravity: ONLY wire thin plugin shim if ~/.gemini/config/plugins already exists!
const agyPluginsDir = path.join(home, '.gemini', 'config', 'plugins');
if (fs.existsSync(agyPluginsDir)) {
  const agyTarget = path.join(agyPluginsDir, 'token-farm');
  fs.mkdirSync(agyTarget, { recursive: true });
  copyRecursive(path.join(appDir, 'assets'), path.join(agyTarget, 'assets'));
  copyRecursive(path.join(appDir, 'skills'), path.join(agyTarget, 'skills'));
  fs.writeFileSync(
    path.join(agyTarget, 'plugin.json'),
    JSON.stringify(
      {
        name: 'token-farm',
        displayName: '摸鱼田园 · Token Farm',
        version: pkgVersion,
        description:
          '全平台统一内核的零表情包矢量种田养鱼插件：兼容任意工作 AI，实时显示总 Token 与每 1M 美元花费，AI 思考时 1.50x 加速植物生长。',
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
  // Thin wrapper pointing to the SINGLE unified runtime in ~/.token-farm/app/!
  fs.writeFileSync(
    path.join(agyTarget, 'mcp_config.json'),
    JSON.stringify(
      {
        mcpServers: {
          'token-farm': {
            command: 'node',
            args: [runtimeEntry, '--mcp', '--data_dir=${PLUGIN_DATA}'],
          },
        },
      },
      null,
      2
    ),
    'utf8'
  );
  detected.push('Antigravity (已自动挂载薄壳插件 -> 指向统一内核，后续原地更新即可)');
}

const checks = [
  { name: 'DeepSeek Harness (dsh)', dir: process.env.DSH_HOME || path.join(home, '.dsh'), tip: `自动读取 ~/.dsh 消耗；官方 Cordis 补丁已生成在 ${path.join(adaptersDir, 'dsh-cordis.patch.yml')}` },
  { name: 'Claude Code', dir: path.join(home, '.claude'), tip: `一行接入 MCP: claude mcp add token-farm -- node "${runtimePosix}" --mcp` },
  { name: 'OpenAI Codex CLI', dir: path.join(home, '.codex'), tip: `自动读取 ~/.codex/sessions；标准 MCP 配置在 ${path.join(adaptersDir, 'mcp-standard.json')}` },
  { name: 'Cursor', dir: path.join(home, '.cursor'), tip: `将 ${path.join(adaptersDir, 'mcp-standard.json')} 中的 token-farm 复制到 Cursor MCP 设置` },
  { name: 'OpenCode', dir: path.join(home, '.local', 'share', 'opencode'), tip: `自动读取 OpenCode 用量；标准 MCP 配置在 ${path.join(adaptersDir, 'mcp-standard.json')}` },
  { name: 'Gemini CLI', dir: path.join(home, '.gemini', 'tmp'), tip: `自动读取 Gemini CLI 会话；标准 MCP 配置在 ${path.join(adaptersDir, 'mcp-standard.json')}` },
];

for (const c of checks) {
  if (fs.existsSync(c.dir)) detected.push(`${c.name} -> ${c.tip}`);
}

console.log('\n[2/3] 本机已侦测到的工作 AI 环境：');
if (detected.length === 0) {
  console.log('      未检测到特定本地 CLI 目录，已开启通用独立模式（支持网页 AI 与页面内自定义添加任意 AI 日志目录）。');
} else {
  for (const line of detected) console.log(`      - ${line}`);
}

console.log('\n[3/3] 启动方式（所有平台通用）：');
console.log(`      方式 A（独立网页版，兼容任意工作 AI）：运行 node "${runtimeEntry}"`);
console.log(`             或直接双击 ${path.join(appDir, process.platform === 'win32' ? '启动摸鱼田园_Windows.bat' : '启动摸鱼田园_macOS.command')}`);
console.log(`      方式 B（任意 MCP 客户端通用接入）：查看 ${path.join(adaptersDir, 'mcp-standard.json')}`);
console.log('      以后有新版本，只需再跑一次本安装脚本，所有已接入的 AI 工具自动同步升级！');
console.log('================================================================');
