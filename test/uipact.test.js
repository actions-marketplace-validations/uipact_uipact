import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG, formatSarif, scan } from '../src/index.js';

const cfg = { ...DEFAULT_CONFIG, componentRegistry: { Button: '@acme/ui' } };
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
