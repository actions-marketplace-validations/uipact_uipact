import { readFile, writeFile } from 'node:fs/promises';

async function readBaseline(file) {
  try {
    const data = JSON.parse(await readFile(file, 'utf8'));
    if (data?.version !== 1 || !Array.isArray(data.fingerprints) ||
        data.fingerprints.some(fp => typeof fp !== 'string' || !/^[a-f0-9]{16}$/.test(fp))) {
      throw new Error('expected a version 1 array of UIPact fingerprints');
    }
    return data.fingerprints;
  } catch (error) {
    throw new Error(`Cannot read baseline ${file}: ${error.message}`, { cause: error });
  }
}

// Keep the v1 file format. One saved occurrence excuses one current occurrence.
// Line numbers deliberately stay out of the fingerprint so moving a line is safe.
export async function diffBaseline(findings, baselinePath) {
  const counts = new Map();
  for (const fp of await readBaseline(baselinePath)) {
    counts.set(fp, (counts.get(fp) ?? 0) + 1);
  }
  const added = [];
  const remaining = [];
  for (const finding of findings) {
    const count = counts.get(finding.fingerprint) ?? 0;
    if (count > 0) {
      remaining.push(finding);
      counts.set(finding.fingerprint, count - 1);
    } else {
      added.push(finding);
    }
  }
  const fixed = [];
  for (const [fp, count] of counts) {
    for (let i = 0; i < count; i++) fixed.push(fp);
  }
  return { added, fixed, remaining };
}

export async function applyBaseline(findings, baselinePath) {
  if (!baselinePath) return { active: findings, baselined: [] };
  const { added, remaining } = await diffBaseline(findings, baselinePath);
  return { active: added, baselined: remaining };
}

export async function writeBaseline(findings, baselinePath) {
  const fingerprints = findings.map(finding => finding.fingerprint).sort();
  const baseline = { version: 1, generatedBy: 'uipact', fingerprints };
  await writeFile(baselinePath, JSON.stringify(baseline, null, 2) + '\n');
}
