import { RULES } from './rules.js';

export function summarize(findings, baselined = [], maxWarnings = 0) {
  const errors = findings.filter(f => f.severity === 'error').length;
  const warnings = findings.filter(f => f.severity === 'warn').length;
  return {
    passed: errors === 0 && warnings <= maxWarnings,
    errors, warnings, maxWarnings, baselined: baselined.length,
  };
}

function verdict(summary) {
  const { passed, errors, warnings, maxWarnings, baselined } = summary;
  return `${passed ? 'PASS' : 'FAIL'} (${errors} errors, ${warnings}/${maxWarnings} warnings, ${baselined} baselined)`;
}

export function formatText(findings, baselined = [], summary = summarize(findings, baselined)) {
  const lines = findings.map(f =>
    `${f.file}:${f.line}:${f.column} ${f.severity} ${f.ruleId} ${f.message}\n  ${f.snippet}\n  Fix: ${f.help}`);
  lines.push('UIPact: ' + verdict(summary));
  return lines.join('\n') + '\n';
}

const level = f => f.severity === 'error' ? 'error' : 'warning';
export function formatSarif(findings) {
  const rules = new Map();
  const results = findings.map(f => {
    const rule = RULES[f.ruleId];
    rules.set(f.ruleId, {
      id: f.ruleId, name: f.ruleId,
      shortDescription: { text: rule.title }, fullDescription: { text: rule.help },
      defaultConfiguration: { level: level(f) },
    });
    return {
      ruleId: f.ruleId, level: level(f), message: { text: f.message },
      partialFingerprints: { uipact: f.fingerprint },
      locations: [{ physicalLocation: {
        artifactLocation: { uri: f.file.split('/').map(encodeURIComponent).join('/') },
        region: { startLine: f.line, startColumn: f.column, snippet: { text: f.snippet } },
      } }],
    };
  });
  const driver = { name: 'UIPact', informationUri: 'https://github.com/uipact/uipact', rules: [...rules.values()] };
  return JSON.stringify({
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json', version: '2.1.0',
    runs: [{ tool: { driver }, results }],
  }, null, 2) + '\n';
}

function escapeData(text) {
  return text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
}

export function formatGithub(findings) {
  return findings.map(f => {
    const file = escapeData(f.file).replaceAll(',', '%2C').replaceAll(':', '%3A');
    const message = escapeData(f.message + ' ' + f.help);
    return `::${level(f)} file=${file},line=${f.line},col=${f.column},title=${f.ruleId}::${message}\n`;
  }).join('');
}

export function formatBaselineDiff(diff) {
  const lines = [`Baseline diff: +${diff.added.length} new, -${diff.fixed.length} fixed, ${diff.remaining.length} remaining`];
  for (const f of diff.added) lines.push(`  + ${f.ruleId} ${f.file}:${f.line} ${f.message}`);
  for (const fp of diff.fixed) lines.push('  - fixed ' + fp);
  return lines.join('\n') + '\n';
}

function cell(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('|', '&#124;').replaceAll('\x60', '&#96;').replace(/[\r\n]/g, ' ');
}

export function formatPrComment(findings, baselined = [], summary = summarize(findings, baselined)) {
  const lines = ['## UIPact design gate — ' + verdict(summary)];
  for (const [id, rule] of Object.entries(RULES)) {
    const group = findings.filter(f => f.ruleId === id);
    if (!group.length) continue;
    lines.push('', `### ${id} ${rule.title}`, '', '| File | Line | Finding |', '|---|---:|---|');
    for (const f of group.slice(0, 20)) {
      lines.push(`| <code>${cell(f.file)}</code> | ${f.line} | ${cell(f.message)} |`);
    }
    if (group.length > 20) lines.push('', `${group.length - 20} more in the full report.`);
    lines.push('', rule.help);
  }
  return lines.join('\n') + '\n';
}
