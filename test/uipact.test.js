import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG, formatSarif, scan } from '../src/index.js';

const cfg = { ...DEFAULT_CONFIG, componentRegistry: { Button: '@acme/ui' }, pageSurfaces: ['Account'] };
test('bad fixture triggers core rules', async () => {
  const findings = await scan(new URL('./fixtures/bad', import.meta.url).pathname, cfg);
  const ids = new Set(findings.map(f => f.ruleId));
  for (const id of ['UP001','UP002','UP004','UP005','UP006','UP008']) assert.ok(ids.has(id), id);
});
test('good fixture passes', async () => {
  assert.deepEqual(await scan(new URL('./fixtures/good', import.meta.url).pathname, cfg), []);
});
test('sarif is valid shape', async () => {
  const findings = await scan(new URL('./fixtures/bad', import.meta.url).pathname, cfg);
  const sarif = JSON.parse(formatSarif(findings));
  assert.equal(sarif.version, '2.1.0');
  assert.ok(sarif.runs[0].results.length > 0);
});

test('contract fixture triggers UP009-UP016', async () => {
  const findings = await scan(new URL('./fixtures/contract', import.meta.url).pathname, cfg);
  const ids = new Set(findings.map(f => f.ruleId));
  for (const id of ['UP009','UP010','UP011','UP012','UP013','UP014','UP015','UP016']) assert.ok(ids.has(id), id + ' in ' + [...ids].join(','));
});
test('suppression with reason works, without reason fails', async () => {
  const { mkdtemp, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const dir = await mkdtemp(tmpdir() + '/uipact-');
  await writeFile(dir + '/A.tsx', '// uipact-disable-next-line UP001 -- legal disclosure wording\nexport const a = <p>Sample data</p>;\n');
  assert.deepEqual(await scan(dir, cfg), []);
  await writeFile(dir + '/A.tsx', '// uipact-disable-next-line UP001\nexport const a = <p>Sample data</p>;\n');
  assert.ok((await scan(dir, cfg)).some(f => f.ruleId === 'UP001'));
});
test('real-world fixture has no false positives', async () => {
  assert.deepEqual(await scan(new URL('./fixtures/realworld', import.meta.url).pathname, cfg), []);
});
test('react and vue examples pass', async () => {
  for (const ex of ['react','vue']) {
    const root = new URL(`../examples/${ex}`, import.meta.url).pathname;
    const { loadConfig } = await import('../src/index.js');
    assert.deepEqual(await scan(root, await loadConfig(root + '/uipact.config.json')), [], ex);
  }
});
