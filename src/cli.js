#!/usr/bin/env node
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import {
  RULES, applyBaseline, applyFixes, diffBaseline, formatBaselineDiff, formatGithub, formatPrComment,
  formatSarif, formatText, inferContract, resolveConfig, scanProject, starterConfig, summarize, writeBaseline,
} from './index.js';

const version = createRequire(import.meta.url)('../package.json').version;
const help = `UIPact ${version} — Check your UI source against a design contract.

  uipact check [path] [--config file] [--format text|json|sarif|github|pr-comment] [--baseline file] [--output file]
  uipact baseline [path] [--config file] [--output .uipact-baseline.json]
  uipact baseline-diff [path] [--config file] [--baseline file]
  uipact fix [path] [--config file] [--baseline file] [--dry-run]
  uipact init [path] [--infer]
  uipact rules

Configuration: --config, then uipact.config.json in the scan directory, then defaults.
Exit codes: 0 passed or command completed, 1 policy failed, 2 invalid input or operational error.`;

const commands = {
  check: ['config', 'baseline', 'format', 'output'],
  baseline: ['config', 'output'],
  'baseline-diff': ['config', 'baseline'],
  fix: ['config', 'baseline', 'dry-run'],
  init: ['infer'],
  rules: [],
};
const formats = ['text', 'json', 'sarif', 'github', 'pr-comment'];
const defaultBaseline = '.uipact-baseline.json';

function parse(argv) {
  const command = argv.shift() ?? 'check';
  if (!Object.hasOwn(commands, command)) throw new Error('Unknown command: ' + command);
  const options = Object.fromEntries(commands[command].map(key => [
    key, { type: ['infer', 'dry-run'].includes(key) ? 'boolean' : 'string' },
  ]));
  const { values, positionals, tokens } = parseArgs({ args: argv, options, allowPositionals: true, tokens: true });
  if (positionals.length > (command === 'rules' ? 0 : 1)) throw new Error('Too many paths');
  const seen = new Set();
  for (const token of tokens) {
    if (token.kind !== 'option') continue;
    if (seen.has(token.name)) throw new Error('Repeated option --' + token.name);
    if (token.value === '') throw new Error('Empty value for --' + token.name);
    seen.add(token.name);
  }
  if (values.format && !formats.includes(values.format)) throw new Error('Unknown format: ' + values.format);
  const root = positionals[0] ?? '.';
  if (!root.trim()) throw new Error('Empty scan path');
  return { command, root, options: values };
}

async function init(root, infer) {
  const file = path.join(root, 'uipact.config.json');
  await mkdir(root, { recursive: true });
  const { config, evidence } = infer ? await inferContract(root) : { config: starterConfig() };
  try {
    await writeFile(file, JSON.stringify(config, null, 2) + '\n', { flag: 'wx' });
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('Refusing to overwrite ' + file);
    throw error;
  }
  console.log('Created ' + file);
  if (evidence) console.log(`Inferred ${evidence.tokenCount} tokens and ${evidence.components.length} components. Review before committing.`);
}

function render(format, active, baselined, summary, base) {
  if (format === 'json') return JSON.stringify({ findings: active, baselined, summary }, null, 2) + '\n';
  if (format === 'pr-comment') return formatPrComment(active, baselined, summary);
  if (format === 'github' || format === 'sarif') {
    // Annotations are relative to the workflow workspace, fingerprints to the scan root.
    const located = active.map(f => ({
      ...f, file: path.relative(process.cwd(), path.join(base, f.file)).split(path.sep).join('/'),
    }));
    return format === 'github' ? formatGithub(located) : formatSarif(located);
  }
  return formatText(active, baselined, summary);
}

async function main(argv) {
  if (argv[0] === '--help' || (argv.length === 2 && argv[1] === '--help') || argv[0] === 'help' || argv[0] === '-h') {
    console.log(help);
    return 0;
  }
  if (argv[0] === '--version') {
    console.log(version);
    return 0;
  }
  const { root, command, options } = parse(argv);
  if (command === 'rules') {
    for (const [id, r] of Object.entries(RULES)) console.log(`${id} ${r.severity} ${r.title}`);
    return 0;
  }
  if (command === 'init') {
    await init(root, options.infer);
    return 0;
  }
  const { config, file } = await resolveConfig(root, options.config);
  const baseline = options.baseline ?? (config.baseline && path.resolve(path.dirname(file), config.baseline));
  const source = file ?? 'built-in defaults';
  if (command === 'fix') {
    const { findings, changes, dryRun, files } = await applyFixes(root, config, {
      dryRun: options['dry-run'], baseline,
    });
    console.error(`Scanned ${files} files with ${source}`);
    for (const c of changes) {
      console.log(`${dryRun ? 'would fix' : 'fixed'} ${c.ruleId} ${c.file}:${c.line}:${c.column} ${c.note}`);
    }
    console.log(`UIPact fix: ${changes.length} safe fix(es)${dryRun ? ' (dry run)' : ''}, ${findings.length - changes.length} manual. Run check to verify.`);
    return 0;
  }
  const { findings, files, base } = await scanProject(root, config);
  if (!files) throw new Error(`No matching files in ${root} with ${source}. Check include and exclude patterns.`);
  console.error(`Scanned ${files} files with ${source}`);
  if (command === 'baseline') {
    const dest = options.output ?? defaultBaseline;
    await writeBaseline(findings, dest);
    console.log(`Wrote ${findings.length} fingerprints to ${dest}`);
    return 0;
  }
  if (command === 'baseline-diff') {
    const diff = await diffBaseline(findings, baseline ?? defaultBaseline);
    process.stdout.write(formatBaselineDiff(diff));
    return summarize(diff.added, diff.remaining, config.maxWarnings).passed ? 0 : 1;
  }
  const { active, baselined } = await applyBaseline(findings, baseline);
  const summary = { ...summarize(active, baselined, config.maxWarnings), files, config: source };
  const output = render(options.format, active, baselined, summary, base);
  if (options.output) await writeFile(options.output, output);
  else process.stdout.write(output);
  return summary.passed ? 0 : 1;
}

// Allow streams to drain even when a large JSON/SARIF report fails the gate.
try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error('UIPact: ' + error.message.replace(/[\r\n]+/g, ' '));
  process.exitCode = 2;
}
