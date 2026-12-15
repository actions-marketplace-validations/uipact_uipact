import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { DEFAULT_CONFIG, RULES, formatGithub, formatPrComment, inferContract, scan } from '../src/index.js';

const pairs = {
  UP001: ['<p>Sample data</p>', '<p>No results yet</p>'],
  UP002: ['.save { color: #f00 }', '.save { color: var(--action) }'],
  UP003: ['.save { --action: red }', '.save { color: var(--action) }'],
  UP004: ['function Button() {}', "import { Button } from '@acme/ui'"],
  UP005: ['<button className="outline-none">', '<button className="focus-visible:ring-2">'],
  UP006: ['<p>Price $42</p>', '<p>Price unavailable</p>'],
  UP007: ['a { color: var(--missing) }', 'a { color: var(--action) }'],
  UP008: ['<p className="text-[15px]">', '<p className="text-sm">'],
  UP009: ['<img className="logo grayscale">', '<img className="logo">'],
  UP010: ['<p className="text-white">x</p>'.repeat(4), '<p className="text-muted">x</p>'],
  UP011: ["import { data } from './fixtures/data'", "import { data } from './service'"],
  UP012: ['<Chip id="a"/><Chip id="a"/>', '<Chip id="a"/><Chip id="b"/>'],
  UP013: ['<Dialog><Account/></Dialog>', '<main><Account/></main>'],
  UP014: ['<p>{item.value}</p>', '<p>{item.type} {item.value}</p>'],
  UP015: ['<Chart data={[1, 2]} />', '<Chart data={series} />'],
  UP016: ['<a className="focus-visible:border focus-visible:ring-2">', '<a className="focus-visible:ring-2">'],
};

async function writeProject(t, files) {
  const dir = await mkdtemp(join(tmpdir(), 'uipact-rules-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    const target = join(dir, name);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, text);
  }
  return dir;
}

test('every rule has a positive and negative control', () => {
  assert.deepEqual(Object.keys(pairs), Object.keys(RULES));
});

for (const [rule, [bad, good]] of Object.entries(pairs)) {
  test(rule + ' reports the intended source and accepts the correction', async t => {
    const ext = ['UP002', 'UP003', 'UP007'].includes(rule) ? '.css' : '.tsx';
    const root = await writeProject(t, {
      'tokens.css': ':root { --action: #f00 }', ['Bad' + ext]: bad, ['Good' + ext]: good,
    });
    const findings = await scan(root, {
      ...DEFAULT_CONFIG, componentRegistry: { Button: '@acme/ui' }, pageSurfaces: ['Account'],
    });
    assert.deepEqual(findings.map(f => [f.ruleId, f.file]), [[rule, 'Bad' + ext]]);
  });
}

test('inferred canonical component definition is allowed while another copy is rejected', async t => {
  const root = await writeProject(t, {
    'src/components/ui/Button.tsx': 'export function Button() {}',
    'src/Elsewhere.tsx': 'export function Button() {}',
    'app/Consumer.tsx': "import { Button } from '@acme/ui'",
  });
  const { config } = await inferContract(root);
  const findings = await scan(root, config);
  assert.deepEqual(findings.map(f => [f.ruleId, f.file]), [['UP004', 'src/Elsewhere.tsx']]);
});

test('excluded tokens cannot silently satisfy references and ./ patterns match root files', async t => {
  const root = await writeProject(t, {
    'tokens.css': ':root { --action: red }', 'node_modules/other/tokens.css': ':root { --ghost: green }',
    'App.css': 'p { color: var(--ghost) }', 'App.test.css': 'span { color: #feed }',
  });
  const findings = await scan(root, { ...DEFAULT_CONFIG, include: ['./**/*.css'] });
  assert.deepEqual(findings.map(f => f.ruleId), ['UP007']);
});

test('reports escape delimiters in filenames and rule messages', () => {
  const finding = {
    ruleId: 'UP001', file: 'ui,2:file|name.tsx', line: 1, column: 1,
    severity: 'error', message: 'data <span> | 5%\nnew', help: 'Fix copy.',
  };
  const github = formatGithub([finding]);
  assert.match(github, /ui%2C2%3Afile/);
  assert.match(github, /5%25%0Anew/);
  const pr = formatPrComment([finding]);
  assert.doesNotMatch(pr, /<span>|file\|name/);
});

test('UP015 distinguishes literal JSX series from indexed data and unrelated metadata', async t => {
  const root = await writeProject(t, {
    'Chart.tsx': '<Chart data={ [ -1, 2 ] } />\n<Chart data={series[0]} />\n<Chart metadata={[0]} />',
    'Series.js': 'const chart = { data: [1, 2] }',
  });
  const findings = await scan(root);
  assert.deepEqual(findings.map(f => [f.ruleId, f.file, f.line]), [['UP015', 'Chart.tsx', 1]]);
});
