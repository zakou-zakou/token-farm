// Comprehensive AI Model Pricing Catalog ($ USD per 1M tokens)
// Covers Antigravity / Google Gemini, Anthropic Claude, OpenAI GPT/o-series,
// DeepSeek, Alibaba Qwen, Moonshot Kimi, ByteDance Doubao, Zhipu GLM, xAI Grok.
// All rates are transparent reference API list rates and can be customized by the user.

export const AIGC_PLATFORMS = [
  {
    id: 'dsh',
    name: 'DeepSeek Harness (dsh)',
    category: 'Agent Runtime',
    autoScan: true,
    defaultModel: 'deepseek-r1',
    desc: '自动读取本地 ~/.dsh 会话日志 (.jsonl.zstd) 与投影缓存及实时思考状态',
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    category: 'Agent IDE',
    autoScan: true,
    defaultModel: 'gemini-4-neon-high',
    desc: '自动读取本地 ~/.gemini/antigravity/brain 对话日志与实时思考状态',
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    category: 'CLI Agent',
    autoScan: true,
    defaultModel: 'claude-sonnet-5',
    desc: '自动扫描 ~/.claude/projects/**/*.jsonl 会话用量与活跃状态',
  },
  {
    id: 'codex',
    name: 'OpenAI Codex',
    category: 'CLI Agent',
    autoScan: true,
    defaultModel: 'gpt-5',
    desc: '自动扫描 ~/.codex/sessions/**/*.jsonl 推理与代码生成日志',
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    category: 'CLI Agent',
    autoScan: true,
    defaultModel: 'gemini-3.1-pro',
    desc: '自动扫描 ~/.gemini/tmp/*/chats/session-*.json 会话记录',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    category: 'CLI Agent',
    autoScan: true,
    defaultModel: 'claude-sonnet-5',
    desc: '自动扫描 ~/.local/share/opencode/storage/message 用量数据',
  },
  {
    id: 'cline-roo',
    name: 'Cline / Roo Code',
    category: 'VS Code Agent',
    autoScan: true,
    defaultModel: 'claude-sonnet-5',
    desc: '自动扫描 VS Code globalStorage 任务 Token 记录',
  },
  {
    id: 'cursor',
    name: 'Cursor / Windsurf',
    category: 'AI IDE',
    autoScan: false,
    defaultModel: 'claude-sonnet-5',
    desc: '通过通用桥接日志 external-usage.jsonl 或面板一键录入与思考联机',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    category: 'Web / API',
    autoScan: false,
    defaultModel: 'deepseek-r1',
    desc: '支持 R1 深度思考与 V3/V4 对话录入及思考加速联机',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT / OpenAI',
    category: 'Web / API',
    autoScan: false,
    defaultModel: 'gpt-5',
    desc: '支持 GPT-5 / GPT-6 / o3 / mini 系列用量录入与费用估算',
  },
  {
    id: 'domestic',
    name: '千问 / Kimi / 豆包 / 智谱',
    category: '国产 AIGC',
    autoScan: false,
    defaultModel: 'qwen-max',
    desc: '兼容通义千问、Kimi、豆包、GLM 等国内主流工作 AIGC',
  },
];

// Price per 1,000,000 tokens in USD
// `patterns`: vendor-qualified or specific identifiers (matched first, longest pattern wins)
// `aliases`: short generic fallback tokens (matched only when no vendor-specific pattern hits)
export const MODEL_PRICING_CATALOG = [
  // Google Gemini & Antigravity
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon (AGY)',
    vendor: 'Google',
    patterns: ['gemini-4-neon', 'gemini-neon'],
    aliases: ['neon'],
    inputPer1M: 2.00,
    cachePer1M: 0.20,
    outputPer1M: 12.00,
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen / Helium',
    vendor: 'Google',
    patterns: ['gemini-4-hydrogen', 'gemini-4-helium', 'gemini-hydrogen', 'gemini-helium'],
    aliases: ['hydrogen', 'helium'],
    inputPer1M: 2.50,
    cachePer1M: 0.25,
    outputPer1M: 15.00,
  },
  {
    id: 'gemini-3.1-pro',
    label: 'Gemini 2.5 / 3.1 Pro',
    vendor: 'Google',
    patterns: ['gemini-3.1-pro', 'gemini-3-pro', 'gemini-2.5-pro', 'gemini-pro'],
    aliases: [],
    inputPer1M: 1.25,
    cachePer1M: 0.20,
    outputPer1M: 10.00,
  },
  {
    id: 'gemini-flash',
    label: 'Gemini Flash / Carbon',
    vendor: 'Google',
    patterns: [
      'gemini-3.5-flash',
      'gemini-3-flash',
      'gemini-2.5-flash',
      'gemini-2.0-flash',
      'gemini-flash',
      'gemini-carbon',
    ],
    aliases: ['flash', 'carbon'],
    inputPer1M: 0.75,
    cachePer1M: 0.075,
    outputPer1M: 3.75,
  },

  // Anthropic Claude
  {
    id: 'claude-opus-5',
    label: 'Claude Opus 4 / 5',
    vendor: 'Anthropic',
    patterns: ['claude-opus', 'claude-4-opus', 'claude-5-opus'],
    aliases: ['opus'],
    inputPer1M: 5.00,
    cachePer1M: 0.20,
    outputPer1M: 25.00,
  },
  {
    id: 'claude-sonnet-5',
    label: 'Claude Sonnet 4 / 5',
    vendor: 'Anthropic',
    patterns: ['claude-sonnet', 'claude-4-sonnet', 'claude-5-sonnet', 'claude-3-7', 'claude-3.5'],
    aliases: ['sonnet'],
    inputPer1M: 2.00,
    cachePer1M: 0.10,
    outputPer1M: 10.00,
  },
  {
    id: 'claude-haiku-5',
    label: 'Claude Haiku 4 / 5',
    vendor: 'Anthropic',
    patterns: ['claude-haiku', 'claude-4-haiku', 'claude-5-haiku'],
    aliases: ['haiku'],
    inputPer1M: 0.10,
    cachePer1M: 0.01,
    outputPer1M: 0.50,
  },

  // OpenAI
  {
    id: 'gpt-6-flagship',
    label: 'GPT-6 Astra / o1-pro',
    vendor: 'OpenAI',
    patterns: ['gpt-6-astra', 'gpt-6-pro', 'o1-pro', 'o3-pro'],
    aliases: [],
    inputPer1M: 8.00,
    cachePer1M: 0.40,
    outputPer1M: 40.00,
  },
  {
    id: 'gpt-5',
    label: 'GPT-5 / GPT-4o / o3',
    vendor: 'OpenAI',
    patterns: ['gpt-5', 'gpt-6', 'gpt-4o', 'gpt-4.1', 'codex', 'o3', 'o1'],
    aliases: [],
    inputPer1M: 2.00,
    cachePer1M: 0.12,
    outputPer1M: 10.00,
  },
  {
    id: 'gpt-5-mini',
    label: 'GPT-5 mini / o4-mini',
    vendor: 'OpenAI',
    patterns: [
      'gpt-5-mini',
      'gpt-5-nano',
      'gpt-4o-mini',
      'gpt-4.1-mini',
      'gpt-4.1-nano',
      'o4-mini',
      'o3-mini',
      'o1-mini',
      'codex-mini',
    ],
    aliases: ['mini', 'nano'],
    inputPer1M: 0.25,
    cachePer1M: 0.02,
    outputPer1M: 2.00,
  },

  // DeepSeek
  {
    id: 'deepseek-r1',
    label: 'DeepSeek-R1 (Reasoner)',
    vendor: 'DeepSeek',
    patterns: ['deepseek-r1', 'deepseek-reasoner'],
    aliases: ['r1'],
    inputPer1M: 0.55,
    cachePer1M: 0.14,
    outputPer1M: 2.19,
  },
  {
    id: 'deepseek-v3',
    label: 'DeepSeek-V3 / V4 / Flash',
    vendor: 'DeepSeek',
    patterns: [
      'deepseek-v4-flash',
      'deepseek-flash',
      'deepseek-v4',
      'deepseek-v3',
      'deepseek-chat',
      'deepseek',
      'dsh-model',
    ],
    aliases: [],
    inputPer1M: 0.27,
    cachePer1M: 0.014,
    outputPer1M: 1.10,
  },

  // Qwen / Kimi / Doubao / GLM / Grok
  {
    id: 'qwen-max',
    label: 'Qwen Max / Qwen3-Coder',
    vendor: 'Alibaba',
    patterns: ['qwen'],
    aliases: [],
    inputPer1M: 0.78,
    cachePer1M: 0.12,
    outputPer1M: 3.90,
  },
  {
    id: 'kimi-k2',
    label: 'Kimi K2 / Moonshot',
    vendor: 'Moonshot',
    patterns: ['kimi', 'moonshot'],
    aliases: [],
    inputPer1M: 0.60,
    cachePer1M: 0.15,
    outputPer1M: 2.50,
  },
  {
    id: 'doubao-pro',
    label: 'Doubao Pro / Seed',
    vendor: 'ByteDance',
    patterns: ['doubao'],
    aliases: ['seed'],
    inputPer1M: 0.12,
    cachePer1M: 0.03,
    outputPer1M: 0.30,
  },
  {
    id: 'glm-4-plus',
    label: 'GLM-4 Plus / Zhipu',
    vendor: 'Zhipu',
    patterns: ['glm'],
    aliases: [],
    inputPer1M: 0.70,
    cachePer1M: 0.14,
    outputPer1M: 0.70,
  },
  {
    id: 'grok-4',
    label: 'Grok 3 / 4',
    vendor: 'xAI',
    patterns: ['grok'],
    aliases: [],
    inputPer1M: 3.00,
    cachePer1M: 0.75,
    outputPer1M: 15.00,
  },
];

export const DEFAULT_FALLBACK_PRICING = {
  id: 'generic-ai',
  label: '通用工作 AI 模型',
  vendor: 'Custom',
  inputPer1M: 1.50,
  cachePer1M: 0.15,
  outputPer1M: 6.00,
};

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchPattern(clean, pat, requireBoundary = false) {
  if (!clean || !pat) return false;
  if (requireBoundary || pat.length <= 2) {
    const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(pat)}(?:$|[^a-z0-9])`);
    return re.test(clean);
  }
  return clean.includes(pat);
}

export function resolveModelPricing(rawModelName, customOverrides = {}) {
  const clean = String(rawModelName || '').trim().toLowerCase().replace(/^models\//, '');

  // 1. Exact custom override on raw model name
  if (clean && customOverrides[clean]) {
    return {
      id: clean,
      label: rawModelName,
      vendor: 'Custom',
      ...customOverrides[clean],
      isCustom: true,
    };
  }

  // 2. Exact catalog id match
  let matched = MODEL_PRICING_CATALOG.find((entry) => entry.id === clean) || null;

  // 3. Pass 1: Vendor-qualified / specific patterns — longest pattern wins!
  if (!matched && clean) {
    let bestScore = -1;
    for (const entry of MODEL_PRICING_CATALOG) {
      for (const p of entry.patterns || []) {
        if (!matchPattern(clean, p, false)) continue;
        const boundaryBonus = matchPattern(clean, p, true) ? 0.5 : 0;
        const score = p.length + boundaryBonus;
        if (score > bestScore) {
          bestScore = score;
          matched = entry;
        }
      }
    }
  }

  // 4. Pass 2: Short generic aliases (e.g. bare "flash", "mini", "carbon", "r1")
  //    ONLY evaluated when no vendor-specific pattern matched!
  if (!matched && clean) {
    let bestScore = -1;
    for (const entry of MODEL_PRICING_CATALOG) {
      for (const a of entry.aliases || []) {
        if (!matchPattern(clean, a, true)) continue;
        if (a.length > bestScore) {
          bestScore = a.length;
          matched = entry;
        }
      }
    }
  }

  const base = matched || DEFAULT_FALLBACK_PRICING;
  const override = customOverrides[base.id];
  if (override) {
    return { ...base, ...override, isCustom: true };
  }
  return { ...base, isCustom: false };
}

export function calculateCostUsd(inTok = 0, outTok = 0, cacheTok = 0, pricing = DEFAULT_FALLBACK_PRICING) {
  const i = Math.max(0, Number(inTok) || 0);
  const o = Math.max(0, Number(outTok) || 0);
  const c = Math.max(0, Number(cacheTok) || 0);
  return (
    (i / 1_000_000) * (pricing.inputPer1M || 0) +
    (c / 1_000_000) * (pricing.cachePer1M || 0) +
    (o / 1_000_000) * (pricing.outputPer1M || 0)
  );
}

export function formatFriendlyModelName(raw) {
  const s = String(raw || 'unknown').replace(/^models\//, '');
  if (s === '\\' || s.length < 2) return 'unknown';
  return s;
}
