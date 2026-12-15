import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_CONFIG, applyFixes, diffBaseline, formatBaselineDiff, formatPrComment, formatSarif, inferContract, scan, suggestFixes, writeBaseline } from '../src/index.js';

const cfg = { ...DEFAULT_CONFIG, componentRegistry: { Button: '@acme/ui' }, pageSurfaces: ['Account'] };
test('bad fixture triggers core rules', async () => {
  const findings = await scan(fileURLToPath(new URL('./fixtures/bad', import.meta.url)), cfg);
  const ids = new Set(findings.map(f => f.ruleId));
  for (const id of ['UP001','UP002','UP004','UP005','UP006','UP008']) assert.ok(ids.has(id), id);
});
test('good fixture passes', async () => {
  assert.deepEqual(await scan(fileURLToPath(new URL('./fixtures/good', import.meta.url)), cfg), []);
});
test('sarif is valid shape', async () => {
  const findings = await scan(fileURLToPath(new URL('./fixtures/bad', import.meta.url)), cfg);
  const sarif = JSON.parse(formatSarif(findings));
  assert.equal(sarif.version, '2.1.0');
  assert.ok(sarif.runs[0].results.length > 0);
});

test('contract fixture triggers UP009-UP016', async () => {
  const findings = await scan(fileURLToPath(new URL('./fixtures/contract', import.meta.url)), cfg);
  const ids = new Set(findings.map(f => f.ruleId));
  for (const id of ['UP009','UP010','UP011','UP012','UP013','UP014','UP015','UP016']) assert.ok(ids.has(id), id + ' in ' + [...ids].join(','));
});
test('suppression with reason works, without reason fails', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'uipact-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(dir + '/A.tsx', '// uipact-disable-next-line UP001 -- legal disclosure wording\nexport const a = <p>Sample data</p>;\n');
  assert.deepEqual(await scan(dir, cfg), []);
  await writeFile(dir + '/A.tsx', '// uipact-disable-next-line UP001\nexport const a = <p>Sample data</p>;\n');
  assert.ok((await scan(dir, cfg)).some(f => f.ruleId === 'UP001'));
});
test('real-world fixture has no false positives', async () => {
  assert.deepEqual(await scan(fileURLToPath(new URL('./fixtures/realworld', import.meta.url)), cfg), []);
});
test('react and vue examples pass', async () => {
  for (const ex of ['react','vue']) {
    const root = fileURLToPath(new URL(`../examples/${ex}`, import.meta.url));
    const { loadConfig } = await import('../src/index.js');
    assert.deepEqual(await scan(root, await loadConfig(root + '/uipact.config.json')), [], ex);
  }
});

test('infer contract from tokens and components', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'uipact-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(dir + '/src/components/ui', { recursive: true });
  await writeFile(dir + '/src/tokens.css', ':root{--color-text:#111;--color-muted:#666;}');
  await writeFile(dir + '/src/components/ui/Button.tsx', 'export function Button(){return null}');
  await writeFile(dir + '/src/App.tsx', "import { Button } from '@acme/ui';\nexport const a = <Button/>;\n");
  const { config, evidence } = await inferContract(dir);
  assert.equal(evidence.tokenCount, 2);
  assert.equal(config.componentRegistry.Button, '@acme/ui');
  assert.ok(config.tokenFiles.includes('**/tokens.css'));
  assert.equal(config.renderedChecks.axe.standard, 'wcag2aa');
});
test('autofix safe rules, dry-run does not write', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'uipact-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(dir + '/A.tsx', 'export const a = <button className="outline-none focus-visible:ring-8">Go</button>;\n');
  const dry = await applyFixes(dir, cfg, { dryRun: true });
  assert.ok(dry.changes.length >= 1);
  assert.match(await readFile(dir + '/A.tsx', 'utf8'), /outline-none/);
  await applyFixes(dir, cfg);
  const after = await readFile(dir + '/A.tsx', 'utf8');
  assert.doesNotMatch(after, /outline-none|ring-8/);
  assert.match(after, /ring-2/);
  assert.ok(suggestFixes(dry.findings).every(f => f.fix.note));
});
test('baseline diff and pr comment', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'uipact-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const findings = await scan(fileURLToPath(new URL('./fixtures/bad', import.meta.url)), cfg);
  await writeBaseline(findings.slice(1), dir + '/base.json');
  const diff = await diffBaseline(findings, dir + '/base.json');
  assert.equal(diff.added.length, 1);
  assert.match(formatBaselineDiff(diff), /\+1 new/);
  const comment = formatPrComment(findings);
  assert.match(comment, /UIPact design gate — FAIL/);
  assert.match(comment, /UP001/);
  assert.match(formatPrComment([]), /PASS/);
});
