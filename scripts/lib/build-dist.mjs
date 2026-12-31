import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

// Build the two distributable artifacts without packaging or syncing anything to the host.
// Keeping this side-effect free lets CI rebuild into a temporary directory and compare bytes.
export async function buildDist({ rootDir, outDir = path.join(rootDir, 'dist'), logger = console.log }) {
  if (!rootDir) throw new Error('buildDist requires rootDir');
  fs.mkdirSync(outDir, { recursive: true });

  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const appVersion = String(pkg.version || '3.3.0');
  const buildDefines = {
    __TOKEN_FARM_VERSION__: JSON.stringify(appVersion),
  };

  const uiRes = await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'ui', 'app.mjs')],
    bundle: true,
    format: 'iife',
    target: ['es2022'],
    minify: true,
    loader: { '.webp': 'dataurl' },
    define: buildDefines,
    write: false,
  });
  const cssCode = fs.readFileSync(path.join(rootDir, 'src', 'ui', 'styles.css'), 'utf8');
  const tpl = fs.readFileSync(path.join(rootDir, 'src', 'ui', 'template.html'), 'utf8');
  const html = tpl
    .replace('/*__INLINE_CSS__*/', () => cssCode)
    .replace('/*__INLINE_JS__*/', () => uiRes.outputFiles[0].text);

  // Build-time zero-emoji enforcement.
  const emojiMatch = html.match(/\p{Extended_Pictographic}/gu);
  if (emojiMatch) {
    throw new Error(`Zero-emoji build check failed! Found: ${emojiMatch.slice(0, 5).join(', ')}`);
  }
  const htmlOut = path.join(outDir, 'app.html');
  fs.writeFileSync(htmlOut, html, 'utf8');
  logger(`[build] UI: ${htmlOut} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, v${appVersion}, 0 emojis)`);

  const runtimeOut = path.join(outDir, 'token-farm.mjs');
  await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'core', 'runtime.mjs')],
    bundle: true,
    platform: 'node',
    target: 'node18',
    format: 'esm',
    minify: true,
    define: buildDefines,
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
    },
    outfile: runtimeOut,
  });
  logger(`[build] runtime: ${runtimeOut} (${(fs.statSync(runtimeOut).size / 1024).toFixed(1)} KB, v${appVersion}, 0 runtime deps)`);

  return { htmlOut, runtimeOut, appVersion };
}
