import assert from 'node:assert/strict';
import { cp, copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { RULES, loadConfig, scan, formatText } from '../src/index.js';
import { normalizeConfig } from '../src/project.js';

const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8');

test('the documented rules and severities match the recommended preset', async () => {
  const reference = await read('docs/rules/README.md');
  const rows = [...reference.matchAll(/^\| (UP\d{3}) \| (\w+) \|/gm)].map(([, id, level]) => [id, level]);
  const { rules } = normalizeConfig({ preset: 'recommended' });
  assert.deepEqual(rows, Object.entries(RULES).map(([id, rule]) => [id, rules[id] ?? rule.severity]));
});

test('published configuration examples validate against the bundled schema', async () => {
  for (const file of ['README.md', 'docs/configuration.md']) {
    const blocks = [...(await read(file)).matchAll(/\x60{3}json\n([\s\S]*?)\n\x60{3}/g)];
    assert.ok(blocks.length > 0, file);
    for (const [, json] of blocks) normalizeConfig(JSON.parse(json));
  }
});

test('the first README diagnostic matches the quick start fixture', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'uipact-readme-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await cp(new URL('../examples/quickstart', import.meta.url), dir, { recursive: true });
  const config = await loadConfig(join(dir, 'uipact.config.json'));
  assert.deepEqual(await scan(dir, config), []);
  await copyFile(join(dir, 'Save.before.txt'), join(dir, 'src/Save.tsx'));
  const findings = await scan(dir, config);
  assert.equal(findings.length, 1);
  const [, example] = (await read('README.md')).match(/\x60{3}text\n(.+)\n\x60{3}/);
  assert.equal(formatText(findings).split('\n')[0], example);
});
