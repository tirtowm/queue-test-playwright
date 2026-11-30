const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parseEnv } = require('node:util');

function plan(mode, selection = '') {
  const specs = fs.readdirSync('e2e-tests').filter(name => name.endsWith('.spec.ts')).sort();
  if (mode === 'full-per-group') return specs;
  const [spec, title] = selection.split(' | ');
  if (!specs.includes(spec) || !['spec', 'single'].includes(mode) ||
      (mode === 'single' ? !title : Boolean(title))) throw Error('Pilihan workflow tidak valid.');
  return [spec];
}

function run() {
  const { QA_MODE: mode, QA_SELECTION: selection = '', QA_SPEC: spec, QA_ENV, QA_FIXTURES } = process.env;
  if (!plan(mode, selection).includes(spec)) throw Error('File spec di luar pilihan.');
  if (!QA_ENV?.trim()) throw Error('Secret QUEUE_QA_ENV belum diisi.');
  const env = { ...process.env };
  delete env.QA_ENV;
  delete env.QA_FIXTURES;
  for (const [key, value] of Object.entries(parseEnv(QA_ENV))) {
    if (key.startsWith('QUEUE_')) env[key] = value;
  }
  if (QA_FIXTURES?.trim()) {
    JSON.parse(QA_FIXTURES);
    env.QUEUE_CI_FIXTURES = QA_FIXTURES;
  }
  const dir = path.resolve('qa-output', spec);
  fs.mkdirSync(dir, { recursive: true });
  env.PLAYWRIGHT_HTML_OUTPUT_DIR = path.join(dir, 'html');
  env.PLAYWRIGHT_HTML_OPEN = 'never';
  const cli = require.resolve('@playwright/test/cli');
  const args = [cli, 'test', spec.replaceAll('.', '\\.') + '$'];
  if (mode === 'single') {
    const title = selection.split(' | ')[1];
    const list = spawnSync(process.execPath, [...args, '--list', '--reporter=json'], {env, encoding:'utf8'});
    if (list.status !== 0) throw Error('Gagal membaca katalog Playwright.');
    function titles(suite) {
      return [...(suite.specs || []).map(s => s.title), ...(suite.suites || []).flatMap(titles)];
    }
    const matches = titles(JSON.parse(list.stdout)).filter(t => t === title ||
      (['@target','@journey'].includes(title) && t.startsWith(title + ' ')));
    if (matches.length !== 1) throw Error('Selektor skenario harus cocok dengan tepat satu tes: ' + title);
    const escaped = matches[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    args.push('--grep', ' ' + escaped + '$');
  }
  env.PLAYWRIGHT_JSON_OUTPUT_NAME = path.join(dir, 'results.json');
  const result = spawnSync(process.execPath, [...args, '--workers=1', '--reporter=list,json,html',
    '--output', path.join(dir, 'evidence')], {env, stdio:'inherit'});
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
module.exports = {plan};
if (require.main === module) run();
