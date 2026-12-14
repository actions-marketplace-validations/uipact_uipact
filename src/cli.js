#!/usr/bin/env node
import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { RULES, applyBaseline, formatGithub, formatSarif, formatText, loadConfig, scan, writeBaseline } from './index.js';

const args = process.argv.slice(2);
const command = args[0] || 'check';
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const positional = args.slice(1).filter((a, i, arr) => !a.startsWith('--') && !arr[i - 1]?.startsWith('--'));

if (command === '--help' || command === 'help') {
  console.log(`UIPact — stop AI-generated UI regressions before merge

Usage:
  uipact check [path] [--config file] [--format text|json|sarif|github] [--baseline file] [--output file]
  uipact baseline [path] [--config file] [--output .uipact-baseline.json]
  uipact init [path]
  uipact rules
`);
  process.exit(0);
}
if (command === 'rules') {
  for (const [id, r] of Object.entries(RULES)) console.log(`${id} ${r.severity} ${r.title}`);
  process.exit(0);
}
if (command === 'init') {
  const target = path.resolve(args[1] || '.');
  const file = path.join(target, 'uipact.config.json');
  try { await access(file); console.error(`Refusing to overwrite ${file}`); process.exit(2); } catch {}
  await mkdir(target, { recursive: true });
  await writeFile(file, `${JSON.stringify({ $schema: 'https://raw.githubusercontent.com/uipact/uipact/main/config-schema.json', preset: 'recommended', include: ['src/**/*.{tsx,jsx,vue,css}'], tokenFiles: ['src/**/tokens.css'], componentRegistry: {} }, null, 2)}\n`);
  console.log(`Created ${file}`);
  process.exit(0);
}
if (!['check', 'baseline'].includes(command)) { console.error(`Unknown command: ${command}`); process.exit(2); }

const root = positional[0] || '.';
const config = await loadConfig(opt('--config'));
const findings = await scan(root, config);
if (command === 'baseline') {
  const out = opt('--output') || '.uipact-baseline.json';
  await writeBaseline(findings, out);
  console.log(`Wrote ${findings.length} fingerprints to ${out}`);
  process.exit(0);
}
const { active, baselined } = await applyBaseline(findings, opt('--baseline') || config.baseline);
const format = opt('--format') || 'text';
const output = format === 'json' ? JSON.stringify({ findings: active, baselined }, null, 2)
  : format === 'sarif' ? formatSarif(active)
  : format === 'github' ? formatGithub(active)
  : formatText(active, baselined);
if (opt('--output')) await writeFile(opt('--output'), output); else process.stdout.write(output);
const errors = active.filter(f => f.severity === 'error').length;
const warnings = active.filter(f => f.severity === 'warn').length;
process.exit(errors || warnings > (config.maxWarnings ?? 0) ? 1 : 0);
