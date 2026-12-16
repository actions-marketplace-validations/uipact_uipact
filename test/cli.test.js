import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const config = 'uipact.config.json';
const base = '.uipact-baseline.json';
const registry = { componentRegistry: { Button: '@acme/ui' } };
const localButton = 'export function Button() { return <button>Save</button> }\n';

function project(t, files) {
  const cwd = mkdtempSync(join(tmpdir(), 'uipact cli '));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  function put(name, content) {
    const dest = join(cwd, name);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, typeof content === 'string' ? content : JSON.stringify(content));
  }
  for (const [name, content] of Object.entries(files)) put(name, content);
  function run(status, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], {
      cwd, encoding: 'utf8', timeout: 15000, maxBuffer: 4 * 1024 * 1024,
    });
    assert.ifError(result.error);
    assert.equal(result.status, status, args.join(' ') + '\n' + result.stderr + result.stdout.slice(0, 500));
    return result;
  }
  return { put, run, read: name => readFileSync(join(cwd, name), 'utf8') };
}

test('project config is discovered at the scan root and explicit CLI paths take precedence', t => {
  const { run, put } = project(t, { ['app/' + config]: registry, 'app/src/Save.tsx': localButton, 'custom.json': {} });
  assert.match(run(1, 'check', 'app').stdout, /UP004/);
  assert.match(run(1, 'check', 'app', '--config', 'app/' + config).stdout, /UP004/);
  assert.match(run(0, 'check', 'app', '--config', 'custom.json').stdout, /PASS/);
  assert.match(run(1, 'check', 'app', '--format', 'github').stdout, /file=app\/src\/Save.tsx,line=1,col=8,title=UP004/);
  put('app/src/Save.tsx', "import { Button } from '@acme/ui'\nexport const save = <Button>Save</Button>");
  const result = JSON.parse(run(0, 'check', 'app', '--format', 'json').stdout);
  assert.equal(result.summary.files, 1);
  assert.deepEqual(result.findings, []);
});

test('inferred config includes root, app and src files and refuses overwrite', t => {
  const { run, read } = project(t, {
    'App.tsx': '<p>Sample data</p>', 'app/A.tsx': '<p>OK</p>', 'src/B.tsx': '<p>OK</p>',
    'node_modules/bad/src/components/ui/Junk.tsx': 'export function Junk(){}',
  });
  run(0, 'init', '--infer');
  const first = read(config);
  assert.doesNotMatch(first, /Junk/);
  run(2, 'init', '.');
  assert.equal(read(config), first);
  const result = JSON.parse(run(1, 'check', '.', '--format', 'json').stdout);
  assert.equal(result.summary.files, 3);
  assert.equal(result.findings[0].ruleId, 'UP001');
});

test('empty scopes, invalid patterns, bad options and unreadable config fail visibly', t => {
  const { run, put } = project(t, { 'App.tsx': 'export const a = 1', [config]: { include: ['src/**/*.tsx'] } });
  assert.match(run(2, 'check', '.').stderr, /no (matching )?files|0 files/i);
  run(2, 'baseline', '.');
  run(2, 'fix', '.', '--dry-run');
  for (const value of ['{', { preset: 'recomended' }, { rules: { UP888: 'warn' } },
    { maxWarnings: -1 }, { include: ['**/*.{tsx'] }, { rule: {} }, { rules: { UP001: 'warning' } }]) {
    put(config, value);
    assert.match(run(2, 'check').stderr, /config|include|preset|warning/i);
  }
  put(config, {});
  for (const args of [['--config', 'missing'], ['--config'], ['--format', 'jso'], ['--conf', config], ['.', 'other']]) {
    assert.ok(run(2, 'check', ...args).stderr);
  }
});

test('check and baseline-diff consume equal fingerprints once and keep counts in both directions', t => {
  const line = '.save { color: #ff0000 }\n';
  const { run, put, read } = project(t, { 'A.css': line });
  run(0, 'baseline', '.');
  const original = read(base);
  const check = (...args) => run(...args, '--baseline', base, '--format', 'json');
  put('A.css', '\n' + line);
  assert.equal(JSON.parse(check(0, 'check').stdout).baselined.length, 1);
  put('A.css', line + line);
  const { findings, baselined } = JSON.parse(check(1, 'check').stdout);
  assert.deepEqual([findings.length, baselined.length, findings[0].line], [1, 1, 2]);
  assert.match(run(1, 'baseline-diff', '.').stdout, /\+1 new, -0 fixed, 1 remaining/);
  assert.equal(read(base), original);
  run(0, 'baseline', '.');
  put('A.css', line);
  assert.match(run(0, 'baseline-diff', '.').stdout, /\+0 new, -1 fixed, 1 remaining/);
  put('A.css', '');
  put('B.css', line);
  assert.match(run(1, 'baseline-diff', '.').stdout, /\+1 new, -2 fixed, 0 remaining/);
});

test('a missing or invalid requested baseline is a configuration error', t => {
  const { run, put } = project(t, { 'A.css': '.ok {}' });
  run(2, 'check', '--baseline', base);
  for (const value of ['{', {}, { version: 2, fingerprints: [] }, { version: 1, fingerprints: 'oops' }]) {
    put(base, value);
    run(2, 'check', '--baseline', base);
    run(2, 'baseline-diff');
  }
});

test('the same warning budget governs text, Markdown, JSON and exit code', t => {
  const warn = '<p className="text-[17px]">Save</p>\n';
  const { run, put } = project(t, { 'Title.tsx': warn });
  run(1, 'check');
  put(config, { maxWarnings: 1 });
  for (const format of ['text', 'pr-comment']) {
    const output = run(0, 'check', '--format', format).stdout;
    assert.match(output, /PASS/);
    assert.doesNotMatch(output, /FAIL/);
    assert.match(output, /UP008/);
  }
  const summary = JSON.parse(run(0, 'check', '--format', 'json').stdout).summary;
  assert.equal(summary.warnings, 1);
  assert.equal(summary.passed, true);
  put('Title.tsx', warn.repeat(2));
  assert.match(run(1, 'check').stdout, /FAIL/);
  put('Title.tsx', '<p>Sample data</p>');
  assert.match(run(1, 'check', '--format', 'pr-comment').stdout, /FAIL/);
});

test('UP006 uses the selected preset and the budget, with SARIF reporting its effective level', t => {
  const { run, put } = project(t, { 'Price.tsx': '<p>Price $42</p>' });
  for (const [preset, budget, status, level] of [
    ['recommended', 0, 1, 'warning'], ['recommended', 1, 0, 'warning'], ['finance', 1, 1, 'error'],
  ]) {
    put(config, { preset, maxWarnings: budget });
    const sarif = JSON.parse(run(status, 'check', '--format', 'sarif').stdout).runs[0];
    assert.equal(sarif.results[0].level, level);
    assert.equal(sarif.tool.driver.rules[0].defaultConfiguration.level, level);
  }
});

test('fix edits only the reported class and preserves unrelated bytes, suppression and line endings', t => {
  const source = [
    'const label = "Save  now"',
    'const example = \'<button className="outline-none">sample</button>\'',
    '// <button className="outline-none"> Save  now </button>',
    '// uipact-disable-next-line UP005 -- separate visible focus treatment',
    'const legal = <button className="outline-none">Legal</button>',
    'export const ui = <button className="outline-none">{label}</button>', '',
  ].join('\r\n');
  const { run, read, put } = project(t, { 'Save.tsx': source });
  assert.match(run(0, 'fix', '.', '--dry-run').stdout, /1 safe fix/);
  assert.equal(read('Save.tsx'), source);
  run(0, 'fix', '.');
  const expected = source.replace('outline-none">{label}', '">{label}');
  assert.equal(read('Save.tsx'), expected);
  assert.match(run(0, 'fix', '.').stdout, /0 safe fix/);
  assert.equal(read('Save.tsx'), expected);
  put(config, { rules: { UP005: 'off' } });
  put('Save.tsx', source);
  run(0, 'fix', '.');
  assert.equal(read('Save.tsx'), source);
});

test('single-file fixes work and do not alter adjacent props, strings or the rest of the file', t => {
  const first = '<img alt="grayscale" className="icon grayscale" />\n';
  const { run, read } = project(t, { 'Icon.tsx': first, 'Other.tsx': first });
  run(0, 'fix', 'Icon.tsx');
  assert.equal(read('Icon.tsx'), first.replace('icon grayscale', 'icon '));
  assert.equal(read('Other.tsx'), first);
});

test('long JSON writes are complete and --output leaves stdout clean', t => {
  const { run, read } = project(t, { 'Page.tsx': '<p>Sample data</p>\n'.repeat(500) });
  const raw = run(1, 'check', '--format', 'json').stdout;
  assert.equal(JSON.parse(raw).findings.length, 500);
  assert.equal(run(1, 'check', '--format', 'json', '--output', 'report.json').stdout, '');
  assert.deepEqual(JSON.parse(read('report.json')), JSON.parse(raw));
});
