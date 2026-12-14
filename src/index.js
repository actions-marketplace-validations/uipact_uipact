import { createHash } from 'node:crypto';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const RULES = {
  UP001: { title: 'Engineering label in user-facing copy', severity: 'error', help: 'Replace internal state words with user language, or move the state out of the UI.' },
  UP002: { title: 'Raw colour literal outside token files', severity: 'error', help: 'Name a semantic design token instead of a colour value.' },
  UP003: { title: 'Local design-token definition', severity: 'error', help: 'Define tokens only in configured token files.' },
  UP004: { title: 'Cloned registered component', severity: 'error', help: 'Import the registered component instead of redefining it locally.' },
  UP005: { title: 'Focus or hierarchy violation', severity: 'error', help: 'Keep one visible focus indicator and use semantic hierarchy tokens.' },
  UP006: { title: 'Displayed number without provenance', severity: 'warn', help: 'Attach source and as-of time, or render an honest unavailable state.' },
  UP007: { title: 'Undefined design token', severity: 'error', help: 'Define the token in a configured token file or correct the name.' },
  UP008: { title: 'Arbitrary design value', severity: 'warn', help: 'Use a named scale step instead of an arbitrary value.' },
  UP009: { title: 'Icon or brand mark stripped of colour', severity: 'error', help: 'Restore the semantic/scene colour or original brand artwork; do not greyscale identity marks.' },
  UP010: { title: 'Flattened text hierarchy', severity: 'warn', help: 'Use at least two semantic text levels (primary + secondary/muted) with size/weight differences.' },
  UP011: { title: 'Fixture or placeholder data in product code', severity: 'error', help: 'Load real data through the data layer; fixtures belong in tests and stories.' },
  UP012: { title: 'Duplicate rendered identity', severity: 'error', help: 'Deduplicate by stable identity before rendering repeated items.' },
  UP013: { title: 'Declared page-level surface in an overlay', severity: 'error', help: 'Route surfaces declared page-level in config to a page; overlays are for short, focused tasks.' },
  UP014: { title: 'Ambiguous entity presentation', severity: 'warn', help: 'Show enough name, type/variant, and state to uniquely identify the entity; values need provenance (UP006).' },
  UP015: { title: 'Unsourced data visualisation', severity: 'error', help: 'Render visualisations only from sourced data; hide them when no data exists.' },
  UP016: { title: 'Stacked focus indicators', severity: 'error', help: 'Keep exactly one focus indicator (border, ring, or outline), not stacked layers that read as a thick frame.' },
};

export const DEFAULT_CONFIG = {
  preset: 'recommended',
  include: ['**/*.{js,jsx,ts,tsx,css,scss,html,vue,svelte}'],
  exclude: ['**/node_modules/**', '**/.next/**', '**/dist/**', '**/coverage/**', '**/*.test.*', '**/*.spec.*', '**/*.stories.*', '**/__tests__/**', '**/test/**', '**/tests/**', '**/fixtures/**'],
  tokenFiles: ['**/tokens.css', '**/globals.css', '**/theme.css'],
  componentRegistry: {},
  engineeringLabels: ['sample data', 'mock data', 'synthetic data', 'not live', 'placeholder data', 'lorem ipsum', 'TODO', 'FIXME'],
  bannedClasses: ['outline-none', 'ring-4', 'ring-8', 'focus:ring-4', 'focus-visible:ring-4'],
  rules: {},
  maxWarnings: 0,
  pageSurfaces: [],
  renderedChecks: { axe: { enabled: false, urls: [], standard: 'wcag2aa' }, visual: { enabled: false, tool: 'playwright', urls: [], viewports: [{ width: 1440, height: 900 }, { width: 390, height: 844 }] } },
};

const PRESETS = {
  recommended: {},
  strict: { UP008: 'error', UP010: 'error', UP014: 'error' },
  finance: { UP006: 'error', UP008: 'error', UP010: 'error', UP014: 'error' },
};

function globToRegExp(glob) {
  let out = '^';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') { out += '.*'; i++; if (glob[i + 1] === '/') i++; }
      else out += '[^/]*';
    } else if (c === '{') {
      const end = glob.indexOf('}', i);
      out += `(?:${glob.slice(i + 1, end).split(',').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`;
      i = end;
    } else out += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`${out}$`);
}
const matches = (file, globs) => globs.some(g => globToRegExp(g).test(file));

async function walk(root, base = root) {
  const entries = await readdir(root, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    if (e.name.startsWith('.git')) continue;
    const full = path.join(root, e.name);
    if (e.isDirectory()) files.push(...await walk(full, base));
    else if (e.isFile()) files.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return files;
}

function fingerprint(f) {
  return createHash('sha256').update(`${f.ruleId}|${f.file}|${f.snippet.trim()}`).digest('hex').slice(0, 16);
}

function suppressions(lines) {
  const map = new Map();
  lines.forEach((line, i) => {
    const m = line.match(/uipact-disable-next-line\s+(UP\d{3})(?:\s+--\s+(.+))?/);
    if (m) map.set(i + 2, { ruleId: m[1], reason: m[2]?.trim() || '' });
  });
  return map;
}

export async function loadConfig(configPath) {
  if (!configPath) return structuredClone(DEFAULT_CONFIG);
  const raw = JSON.parse(await readFile(configPath, 'utf8'));
  const cfg = { ...structuredClone(DEFAULT_CONFIG), ...raw };
  cfg.rules = { ...(PRESETS[cfg.preset] || {}), ...(raw.rules || {}) };
  return cfg;
}

export async function scan(root, config = DEFAULT_CONFIG) {
  const rootStat = await stat(root);
  const all = rootStat.isDirectory() ? await walk(root) : [path.basename(root)];
  const read = async rel => readFile(rootStat.isDirectory() ? path.join(root, rel) : root, 'utf8');
  const tokenNames = new Set();
  for (const rel of all.filter(f => matches(f, config.tokenFiles))) {
    const text = await read(rel);
    for (const m of text.matchAll(/(--[a-zA-Z0-9-_]+)\s*:/g)) tokenNames.add(m[1]);
  }
  const findings = [];
  const add = (ruleId, file, line, column, snippet, message) => {
    const severity = config.rules[ruleId] || RULES[ruleId].severity;
    if (severity === 'off') return;
    const f = { ruleId, severity, file, line, column, snippet: snippet.trim().slice(0, 160), message, help: RULES[ruleId].help };
    f.fingerprint = fingerprint(f);
    findings.push(f);
  };

  for (const rel of all) {
    if (!matches(rel, config.include) || matches(rel, config.exclude)) continue;
    const text = await read(rel);
    const lines = text.split(/\r?\n/);
    const suppressed = suppressions(lines);
    const isTokenFile = matches(rel, config.tokenFiles);
    const imported = new Set([...text.matchAll(/import\s+{([^}]+)}/g)].flatMap(m => m[1].split(',').map(s => s.trim().split(/\s+as\s+/).pop())));
    lines.forEach((line, idx) => {
      const n = idx + 1;
      const emit = (ruleId, col, msg) => {
        const s = suppressed.get(n);
        if (s?.ruleId === ruleId && s.reason) return;
        if (s?.ruleId === ruleId && !s.reason) add(ruleId, rel, n, col, line, 'Suppression requires a reason after --.');
        else add(ruleId, rel, n, col, line, msg);
      };
      const lower = line.toLowerCase();
      for (const label of config.engineeringLabels) {
        const at = lower.indexOf(label.toLowerCase());
        if (at >= 0 && !/^\s*(\/\/|\/\*|\*|{\/\*|import\b)/.test(line)) emit('UP001', at + 1, `User-facing copy contains “${label}”.`);
      }
      if (!isTokenFile) {
        for (const m of line.matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch)\(/g)) { if (m[0].startsWith('#') && /(?:href|id|url\()\s*=?\s*["'(]?$/.test(line.slice(0, m.index))) continue; if (/(?:fill|stroke|stop-color)=/.test(line.slice(Math.max(0,m.index-24), m.index))) continue; emit('UP002', m.index + 1, `Raw colour “${m[0]}” bypasses semantic tokens.`); }
        for (const m of line.matchAll(/(--[a-zA-Z0-9-_]+)\s*:/g)) emit('UP003', m.index + 1, `Token ${m[1]} is defined outside configured token files.`);
      }
      for (const [name, source] of Object.entries(config.componentRegistry || {})) {
        const def = new RegExp(`(?:function|const|class)\\s+${name}\\b`).exec(line);
        if (def && !imported.has(name)) emit('UP004', def.index + 1, `${name} is registered from ${source}; import it instead of cloning it.`);
      }
      for (const cls of config.bannedClasses) {
        const at = line.indexOf(cls);
        if (at >= 0 && !(cls === 'outline-none' && /focus-visible:/.test(text))) emit('UP005', at + 1, `Class “${cls}” violates the focus/hierarchy contract.`);
      }
      if (/\b(?:price|balance|pnl|profit|loss|yield|apr|apy)\b/i.test(line) && /[$€£¥]\s?\d|\d+(?:\.\d+)?%/.test(line) && !/(source|asOf|as-of|updatedAt|timestamp)/i.test(text)) {
        emit('UP006', 1, 'Displayed number is rendered without source/period/as-of provenance in this component.');
      }
      for (const m of line.matchAll(/var\((--[a-zA-Z0-9-_]+)/g)) {
        if (tokenNames.size && !tokenNames.has(m[1])) emit('UP007', m.index + 1, `Token ${m[1]} is not defined in configured token files.`);
      }
      for (const m of line.matchAll(/\b(?:bg|text|border|fill|stroke|ring|outline|from|via|to)-\[(?:#|rgb|hsl|oklch)[^\]]+\]|\btext-\[\d+(?:\.\d+)?(?:px|rem|em)\]/g)) emit('UP008', m.index + 1, `Arbitrary value “${m[0]}” bypasses the named scale.`);
      // UP009 icon/brand colour stripped
      if (/\b(?:grayscale|saturate-0)\b|filter:\s*grayscale|fill:\s*currentColor[^\n]*(?:logo|brand|icon)/i.test(line) && /(icon|logo|brand|mark|img|svg)/i.test(line)) emit('UP009', 1, 'Icon/brand mark is greyscaled or recoloured, losing semantic/brand colour.');
      // UP011 fixture data in product code
      if (/\bsample\s*:\s*true\b|\b(?:mockData|sampleData|fixtureData|placeholderData)\b/.test(line)) emit('UP011', 1, 'Fixture/placeholder data in product code; use the data layer.');
      if (/from\s+['"][^'"]*(?:fixtures?|mocks?|sample-data)[^'"]*['"]/.test(line) && !/(test|spec|stories|__)/i.test(rel)) emit('UP011', 1, 'Product surface imports fixture/mock data.');
      // UP013 declared page-level surface in overlay
      for (const surface of config.pageSurfaces || []) {
        if (new RegExp(`<(?:Dialog|Modal|AlertDialog)[^>]*>[^\\n]*${surface}|${surface}[^\\n]*<(?:Dialog|Modal)`, 'i').test(line) || new RegExp(`(?:open|show)${surface}(?:Dialog|Modal|Popup)`, 'i').test(line)) emit('UP013', 1, `${surface} is declared page-level in config, not an overlay.`);
      }
      // UP015 unsourced visualisation
      if (/(sparkline|chart|polyline)/i.test(line) && /(Math\.random|points\s*=\s*["'][0-9,\s]+["']|data\s*=\s*\[\s*\d)/i.test(line)) emit('UP015', 1, 'Visualisation uses unsourced data instead of a sourced series.');
      // UP016 stacked focus indicators on one element/line
      const focusLayers = [/focus-visible:border/, /focus-visible:ring/, /focus-visible:outline/, /:focus-visible\s*{[^}]*outline/].filter(r => r.test(line)).length;
      if (focusLayers >= 2) emit('UP016', 1, 'Stacked focus indicators (border + ring/outline) read as a thick frame; keep one.');
    });
    const emitFile = (ruleId, lineNo, msg) => { const s2 = suppressed.get(lineNo); if (!(s2?.ruleId === ruleId && s2.reason)) add(ruleId, rel, lineNo, 1, lines[lineNo - 1] || '', msg); };
    // UP010 flattened hierarchy: many primary-white texts, no secondary level
    const whiteCount = (text.match(/text-white\b/g) || []).length;
    if (whiteCount >= 4 && !/(text-muted|text-secondary|--color-text-secondary|text-neutral|text-zinc|text-slate|text-gray)/.test(text)) emitFile('UP010', lines.findIndex(l => l.includes('text-white')) + 1, 'Hierarchy flattened: repeated primary-white text with no secondary/muted level.');
    // UP012 duplicate rendered identity literals
    const chipIds = [...text.matchAll(/<[A-Z][A-Za-z0-9]*[^>]*(?:id|value|key)=["']([^"']+)["']/g)].map(m => m[1]);
    const dup = chipIds.find((v, i) => chipIds.indexOf(v) !== i);
    if (dup) emitFile('UP012', lines.findIndex(l => l.includes(dup)) + 1, `Duplicate rendered identity “${dup}” rendered more than once.`);
    // UP014 ambiguous entity: identifier + value, no type/state context
    if (/(entity|item|symbol|ticker|code)/i.test(text) && /(price|value|amount)/i.test(text) && !/(type|variant|state|status|fullName|displayName)/i.test(text)) emitFile('UP014', 1, 'Entity shown with a value but no type/variant or state to disambiguate it.');
  }
  return findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.ruleId.localeCompare(b.ruleId));
}

export async function applyBaseline(findings, baselinePath) {
  if (!baselinePath) return { active: findings, baselined: [] };
  let known = new Set();
  try { known = new Set(JSON.parse(await readFile(baselinePath, 'utf8')).fingerprints || []); } catch {}
  return { active: findings.filter(f => !known.has(f.fingerprint)), baselined: findings.filter(f => known.has(f.fingerprint)) };
}

export async function writeBaseline(findings, baselinePath) {
  await writeFile(baselinePath, `${JSON.stringify({ version: 1, generatedBy: 'uipact', fingerprints: findings.map(f => f.fingerprint).sort() }, null, 2)}\n`);
}

export function formatText(findings, baselined = []) {
  if (!findings.length) return `UIPact: PASS (${baselined.length} baselined finding${baselined.length === 1 ? '' : 's'})\n`;
  return findings.map(f => `${f.file}:${f.line}:${f.column} ${f.severity} ${f.ruleId} ${f.message}\n  ${f.snippet}\n  Fix: ${f.help}`).join('\n') + `\nUIPact: FAIL (${findings.length} active, ${baselined.length} baselined)\n`;
}

export function formatSarif(findings) {
  const used = [...new Set(findings.map(f => f.ruleId))];
  return JSON.stringify({ $schema: 'https://json.schemastore.org/sarif-2.1.0.json', version: '2.1.0', runs: [{ tool: { driver: { name: 'UIPact', informationUri: 'https://github.com/uipact/uipact', rules: used.map(id => ({ id, name: id, shortDescription: { text: RULES[id].title }, fullDescription: { text: RULES[id].help }, defaultConfiguration: { level: RULES[id].severity === 'error' ? 'error' : 'warning' } })) } }, results: findings.map(f => ({ ruleId: f.ruleId, level: f.severity === 'error' ? 'error' : 'warning', message: { text: f.message }, partialFingerprints: { uipact: f.fingerprint }, locations: [{ physicalLocation: { artifactLocation: { uri: f.file }, region: { startLine: f.line, startColumn: f.column, snippet: { text: f.snippet } } } }] })) }] }, null, 2);
}

export function formatGithub(findings) {
  return findings.map(f => `::${f.severity === 'error' ? 'error' : 'warning'} file=${f.file},line=${f.line},col=${f.column},title=${f.ruleId}::${f.message}`).join('\n') + (findings.length ? '\n' : '');
}

// --- Advanced: contract inference ---
export async function inferContract(root) {
  const rootStat = await stat(root);
  const all = rootStat.isDirectory() ? await walk(root) : [path.basename(root)];
  const read = async rel => readFile(rootStat.isDirectory() ? path.join(root, rel) : root, 'utf8');
  const tokenFiles = all.filter(f => /(?:tokens|theme|globals|variables)\.(?:css|scss)$/.test(f));
  const tokens = {};
  for (const rel of tokenFiles) {
    const text = await read(rel);
    for (const m of text.matchAll(/(--[a-zA-Z0-9-_]+)\s*:\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();
  }
  const registry = {};
  const componentFiles = all.filter(f => /(?:components\/ui|ui\/|design-system)/.test(f) && /\.(?:tsx|jsx|vue|svelte)$/.test(f));
  for (const rel of componentFiles) {
    const text = await read(rel);
    for (const m of text.matchAll(/export\s+(?:default\s+)?(?:function|const|class)\s+([A-Z][A-Za-z0-9]*)/g)) registry[m[1]] ??= rel;
  }
  // Import sources reveal the shared package behind registered components.
  for (const rel of all.filter(f => /\.(?:tsx|jsx|ts|js)$/.test(f))) {
    const text = await read(rel);
    for (const m of text.matchAll(/import\s+{([^}]+)}\s+from\s+['"]([^'"]+)['"]/g)) {
      for (const name of m[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0])) if (registry[name]) registry[name] = m[2];
    }
  }
  const exts = [...new Set(all.map(f => f.split('.').pop()).filter(e => ['tsx','jsx','vue','svelte','css','scss','html'].includes(e)))];
  const srcDir = all.some(f => f.startsWith('src/')) ? 'src' : all.some(f => f.startsWith('app/')) ? 'app' : '.';
  const config = {
    $schema: 'https://raw.githubusercontent.com/uipact/uipact/main/config-schema.json',
    preset: 'recommended',
    include: [`${srcDir}/**/*.{${exts.join(',') || 'tsx,css'}}`],
    tokenFiles: tokenFiles.map(f => `**/${path.basename(f)}`),
    componentRegistry: registry,
    renderedChecks: structuredClone(DEFAULT_CONFIG.renderedChecks),
  };
  return { config, evidence: { tokenFiles, tokenCount: Object.keys(tokens).length, tokens, components: Object.keys(registry) } };
}

// --- Advanced: safe autofix ---
const SAFE_FIXES = [
  { ruleId: 'UP005', pattern: /\boutline-none\b/g, replace: () => '', note: 'Remove outline-none; the design system focus indicator applies.' },
  { ruleId: 'UP005', pattern: /\b(?:focus:|focus-visible:)?ring-(?:4|8)\b/g, replace: () => 'focus-visible:ring-2', note: 'Oversized ring reduced to the standard 2px focus ring.' },
  { ruleId: 'UP009', pattern: /\bgrayscale\b/g, replace: () => '', note: 'Remove greyscale so semantic/brand colour shows.' },
];
export function suggestFixes(findings) {
  return findings.map(f => {
    const fix = SAFE_FIXES.find(s => s.ruleId === f.ruleId && s.pattern.test(f.snippet));
    SAFE_FIXES.forEach(s => { s.pattern.lastIndex = 0; });
    return { ...f, fix: fix ? { safe: true, note: fix.note } : { safe: false, note: f.help } };
  });
}
export async function applyFixes(root, config = DEFAULT_CONFIG, { dryRun = false } = {}) {
  const findings = await scan(root, config);
  const byFile = new Map();
  for (const f of findings) { if (!byFile.has(f.file)) byFile.set(f.file, []); byFile.get(f.file).push(f); }
  const changes = [];
  for (const [file, fileFindings] of byFile) {
    const full = path.join(root, file);
    let text = await readFile(full, 'utf8');
    const before = text;
    for (const fix of SAFE_FIXES) {
      if (!fileFindings.some(f => f.ruleId === fix.ruleId)) continue;
      text = text.replace(fix.pattern, fix.replace).replace(/ {2,}/g, ' ').replace(/className=" /g, 'className="').replace(/ "/g, '"');
      changes.push({ file, ruleId: fix.ruleId, note: fix.note });
    }
    if (text !== before && !dryRun) await writeFile(full, text);
    if (text === before) changes.splice(changes.findIndex(c => c.file === file), changes.filter(c => c.file === file).length);
  }
  return { findings, changes, dryRun };
}

// --- Advanced: baseline diff ---
export async function diffBaseline(findings, baselinePath) {
  let known = new Set();
  try { known = new Set(JSON.parse(await readFile(baselinePath, 'utf8')).fingerprints || []); } catch {}
  const current = new Set(findings.map(f => f.fingerprint));
  return {
    added: findings.filter(f => !known.has(f.fingerprint)),
    fixed: [...known].filter(fp => !current.has(fp)),
    remaining: findings.filter(f => known.has(f.fingerprint)),
  };
}
export function formatBaselineDiff(diff) {
  const lines = [`Baseline diff: +${diff.added.length} new, -${diff.fixed.length} fixed, ${diff.remaining.length} remaining`];
  for (const f of diff.added) lines.push(`  + ${f.ruleId} ${f.file}:${f.line} ${f.message}`);
  for (const fp of diff.fixed) lines.push(`  - fixed ${fp}`);
  if (diff.added.length) lines.push('New findings must be fixed, not baselined, unless a reviewer approves legacy entries with a reason.');
  return lines.join('\n') + '\n';
}

// --- Advanced: PR comment output ---
export function formatPrComment(findings, baselined = []) {
  if (!findings.length) return `## UIPact design gate — PASS\n\nNo new design-contract drift. ${baselined.length} baselined finding(s) remain on the ratchet.\n`;
  const byRule = {};
  for (const f of findings) (byRule[f.ruleId] ??= []).push(f);
  let out = `## UIPact design gate — FAIL (${findings.length} finding${findings.length === 1 ? '' : 's'})\n\nTaste chooses. Contract protects. Fix the cause — do not weaken rules or regenerate the baseline to pass.\n`;
  for (const [id, list] of Object.entries(byRule)) {
    out += `\n### ${id} ${RULES[id].title} (${list.length})\n\n| File | Line | Finding |\n|---|---|---|\n`;
    for (const f of list.slice(0, 20)) out += `| \`${f.file}\` | ${f.line} | ${f.message} |\n`;
    if (list.length > 20) out += `\n…and ${list.length - 20} more.\n`;
    out += `\nFix: ${RULES[id].help}\n`;
  }
  if (baselined.length) out += `\n_${baselined.length} baselined finding(s) not shown (ratchet)._\n`;
  return out;
}
