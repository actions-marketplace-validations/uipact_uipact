import { scanProject } from './scan.js';
import { writeEdits } from './fixes.js';
import { applyBaseline } from './baseline.js';
import { DEFAULT_CONFIG } from './project.js';

export { RULES } from './rules.js';
export { DEFAULT_CONFIG, inferContract, loadConfig, resolveConfig, starterConfig } from './project.js';
export { scan, scanProject } from './scan.js';
export { applyBaseline, writeBaseline, diffBaseline } from './baseline.js';
export { suggestFixes } from './fixes.js';
export { formatText, formatGithub, formatBaselineDiff, formatPrComment, formatSarif, summarize } from './report.js';

export async function applyFixes(root, config = DEFAULT_CONFIG, { dryRun = false, baseline = config.baseline } = {}) {
  const { findings, files, base } = await scanProject(root, config, { edits: true });
  if (!files) throw new Error('No matching files. Check the scan root, include and exclude patterns.');
  const { active } = await applyBaseline(findings, baseline);
  const changes = await writeEdits(base, active, dryRun);
  return { findings: active, changes, dryRun, files };
}
