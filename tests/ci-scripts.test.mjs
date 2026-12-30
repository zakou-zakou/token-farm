import test from 'node:test';
import assert from 'node:assert/strict';

import { checkLocalBranch, checkPullRequestPolicy } from '../scripts/ci/branch-policy.mjs';
import { isSensitivePath, scanContent } from '../scripts/ci/privacy-scan.mjs';

const REPO = 'zakou-zakou/token-farm';
const pr = (baseRef, headRef, options = {}) =>
  checkPullRequestPolicy({
    baseRef,
    headRef,
    baseRepo: REPO,
    headRepo: options.fork ? 'someone-else/token-farm' : REPO,
  });

test('本地只允许在功能分支提交', () => {
  assert.equal(checkLocalBranch('feat/farm-ui').ok, true);
  assert.equal(checkLocalBranch('fix/pond-water').ok, true);
  assert.equal(checkLocalBranch('main').ok, false);
  assert.equal(checkLocalBranch('dev').ok, false);
  assert.equal(checkLocalBranch('').ok, false);
});

test('合并方向遵循 功能分支 -> dev -> main', () => {
  assert.equal(pr('dev', 'feat/farm-ui').ok, true);
  assert.equal(pr('dev', 'fix/pond-water', { fork: true }).ok, true);
  assert.equal(pr('main', 'dev').ok, true);

  assert.equal(pr('main', 'feat/farm-ui').ok, false);
  assert.equal(pr('main', 'dev', { fork: true }).ok, false);
  assert.equal(pr('dev', 'main').ok, false);
  assert.equal(pr('dev', 'dev').ok, false);
  assert.equal(pr('release', 'feat/farm-ui').ok, false);
  assert.equal(checkPullRequestPolicy({ baseRef: 'main', headRef: 'dev' }).ok, false);
});

test('敏感文件名规则区分真实密钥文件与安全模板', () => {
  assert.equal(isSensitivePath('.env'), true);
  assert.equal(isSensitivePath('config/.env.local'), true);
  assert.equal(isSensitivePath('.env.example'), false);
  assert.equal(isSensitivePath('deploy/.env.sample'), false);
  assert.equal(isSensitivePath('certs/server.pem'), true);
  assert.equal(isSensitivePath('ssh/id_rsa'), true);
  assert.equal(isSensitivePath('data/credentials.json'), true);
  assert.equal(isSensitivePath('src/keyboard.mjs'), false);
});

test('能发现 GitHub Token，且报告和预览不泄露原文', () => {
  const classicToken = ['ghp', '_', 'Ab12'.repeat(9)].join('');
  const content = ['const ', 'tok', 'en = "', classicToken, '";'].join('');
  const findings = scanContent(content, 'src/demo.mjs');
  const hit = findings.find((finding) => finding.rule === 'github-token');

  assert.ok(hit);
  assert.equal(hit.line, 1);
  assert.match(hit.preview, /\*\*\*\[redacted\]/);
  assert.equal(hit.preview.includes(classicToken), false);
});

test('能发现私钥头、通用口令赋值与带凭据的连接串', () => {
  const privateKey = ['-----BEGIN ', 'RSA PRIVATE KEY-----'].join('');
  const passwordLine = ['pass', 'word = "', 'S3cure-', 'Value-', '987654', '"'].join('');
  const connection = ['postgres://', 'dbuser:', 'Sup3rSecretPass', '@db.internal/app'].join('');
  const content = [privateKey, passwordLine, connection].join('\n');
  const rules = new Set(scanContent(content, 'src/demo.mjs').map((finding) => finding.rule));

  assert.ok(rules.has('private-key'));
  assert.ok(rules.has('generic-secret-assignment'));
  assert.ok(rules.has('url-credentials'));
});

test('能发现个人邮箱、本机用户目录、手机号与校验合法的身份证号', () => {
  const email = ['alice', '@', 'foxmail.com'].join('');
  const winPath = ['C:', '\\Users', '\\Alice', '\\notes.txt'].join('');
  const phone = ['138', '0013', '8000'].join('');
  const id = makeSyntheticResidentId('99000019900101001');
  const content = [email, winPath, phone, id].join('\n');
  const rules = new Set(scanContent(content, 'docs/notes.md').map((finding) => finding.rule));

  assert.ok(rules.has('email-address'));
  assert.ok(rules.has('user-home-path'));
  assert.ok(rules.has('china-mobile'));
  assert.ok(rules.has('china-resident-id'));
});

test('示例邮箱与占位符赋值不会误报', () => {
  const exampleMail = ['bob', '@', 'example.com'].join('');
  const placeholder = ['api_key = "', 'your_api_key_', 'placeholder', '"'].join('');
  const content = [exampleMail, placeholder].join('\n');
  const findings = scanContent(content, 'docs/example.md');

  assert.deepEqual(findings, []);
});

test('生成产物仍扫描高置信度凭据，但不因压缩文本触发泛化隐私规则', () => {
  const classicToken = ['ghp', '_', 'Zz99'.repeat(9)].join('');
  const email = ['alice', '@', 'foxmail.com'].join('');
  const findings = scanContent(`${email}\n${classicToken}`, 'dist/app.html');

  assert.equal(findings.some((finding) => finding.rule === 'github-token'), true);
  assert.equal(findings.some((finding) => finding.rule === 'email-address'), false);
});

test('敏感文件路径即使内容为空也会被拦截', () => {
  const findings = scanContent('', 'config/.env.production');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, 'sensitive-file');
});

function makeSyntheticResidentId(prefix17) {
  const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const checks = '10X98765432';
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += Number(prefix17[i]) * weights[i];
  return prefix17 + checks[sum % 11];
}
