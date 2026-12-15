import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(file, 'utf8');
const pkg = JSON.parse(read(join(root, 'package.json')));
const cli = join(root, 'src', 'cli.js');

function tmp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'uipact consumer '));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function run(cwd, command, args, expected = 0, env = {}) {
  const result = spawnSync(command, args, {
    cwd, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 60000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, expected, result.stderr + result.stdout);
  return result.stdout;
}

for (const [stack, entry] of [['react', 'src/App.tsx'], ['vue', 'src/App.vue'], ['nextjs', 'page.tsx']]) {
  test(stack + ' scans its own fixture and detects a regression in the UI file', t => {
    const dir = tmp(t);
    cpSync(join(root, 'examples', stack), dir, { recursive: true });
    const check = [cli, 'check', '.', '--config', 'uipact.config.json', '--format', 'json'];
    assert.equal(JSON.parse(run(dir, process.execPath, check)).summary.files, 2);
    const target = join(dir, entry);
    writeFileSync(target, read(target).replace(/<h1[^>]*>[^<]+/, '<h1>Sample data'));
    const { findings } = JSON.parse(run(dir, process.execPath, check, 1));
    assert.ok(findings.some(f => f.file === entry && f.ruleId === 'UP001'));
  });
}

test('the npm tarball is self-contained and the installed CLI detects and clears UP004', t => {
  const dir = tmp(t);
  const npm = (cwd, args) => {
    const npmCli = process.env.npm_execpath;
    const opts = [...args, '--offline', '--ignore-scripts', '--no-audit', '--no-fund'];
    return npmCli ? run(cwd, process.execPath, [npmCli, ...opts]) : run(cwd, 'npm', opts);
  };
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}), []);
  const [pack] = JSON.parse(npm(root, ['pack', '--json', '--pack-destination', dir]));
  for (const file of ['src/cli.js', 'config-schema.json', 'action.yml', 'docs/adoption.md', 'examples/quickstart/src/Save.tsx']) {
    assert.ok(pack.files.some(f => f.path === file), 'missing ' + file);
  }
  writeFileSync(join(dir, 'package.json'), '{"name":"consumer","version":"1.0.0","private":true}');
  npm(dir, ['install', './' + pack.filename]);
  const installed = join(dir, 'node_modules/uipact/src/cli.js');
  assert.equal(run(dir, process.execPath, [installed, '--version']).trim(), pkg.version);
  const bin = join(dir, 'node_modules/.bin/uipact');
  if (process.platform !== 'win32') assert.equal(run(dir, bin, ['--version']).trim(), pkg.version);
  cpSync(join(dir, 'node_modules/uipact/examples/quickstart'), dir, { recursive: true });
  const check = [installed, 'check', '.', '--config', 'uipact.config.json'];
  const fixed = read(join(dir, 'src/Save.tsx'));
  copyFileSync(join(dir, 'Save.before.txt'), join(dir, 'src/Save.tsx'));
  assert.match(run(dir, process.execPath, check, 1), /src\/Save.tsx:1:8 error UP004/);
  writeFileSync(join(dir, 'src/Save.tsx'), fixed);
  assert.match(run(dir, process.execPath, check), /PASS/);
});

test('composite shell step preserves spaces and reports policy failures separately from setup errors',
  { skip: process.platform === 'win32' }, t => {
    const dir = tmp(t);
    const project = 'my app';
    cpSync(join(root, 'examples/quickstart'), join(dir, project), { recursive: true });
    const action = read(join(root, 'action.yml'));
    const script = action.split('      run: |\n').at(-1);
    assert.ok(script.includes('GITHUB_ACTION_PATH'));
    const result = join(dir, 'step-output');
    const execute = (status, extra = {}) => {
      writeFileSync(result, '');
      const output = run(dir, 'bash', ['-e', '-o', 'pipefail', '-c', script], status, {
        GITHUB_ACTION_PATH: root, GITHUB_OUTPUT: result,
        INPUT_PATH: project, INPUT_FORMAT: 'github', INPUT_CONFIG: '', INPUT_BASELINE: '', ...extra,
      });
      assert.equal(read(result).trim(), 'exit-code=' + status);
      return output;
    };
    execute(0);
    copyFileSync(join(dir, project, 'Save.before.txt'), join(dir, project, 'src/Save.tsx'));
    assert.match(execute(1, { INPUT_CONFIG: project + '/uipact.config.json' }), /file=my app\/src\/Save.tsx,line=1,col=8,title=UP004/);
    execute(2, { INPUT_BASELINE: 'missing.json' });
    execute(2, { INPUT_PATH: '--help' });
  });
