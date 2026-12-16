import { createHash } from 'node:crypto';
import { RULES } from './rules.js';
import { DEFAULT_CONFIG, escapePattern, normalizeConfig, sources } from './project.js';
import { classEdits, rememberEdit } from './fixes.js';

function fingerprint(f) {
  return createHash('sha256').update(`${f.ruleId}|${f.file}|${f.snippet.trim()}`).digest('hex').slice(0, 16);
}

function suppressions(lines) {
  const map = new Map();
  lines.forEach((line, i) => {
    const m = line.match(/^\s*(?:\/\/|\{?\/\*|<!--)\s*uipact-disable-next-line\s+(UP\d{3})(?:\s+--\s+(.+))?/);
    if (m) map.set(i + 2, { ruleId: m[1], reason: m[2]?.replace(/(?:\*\/\}?|-->)\s*$/, '').trim() || '' });
  });
  return map;
}

function order(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export async function scanProject(root, config = DEFAULT_CONFIG, { edits = false } = {}) {
  config = normalizeConfig(config);
  const { files, tokens, read, base } = await sources(root, config);
  const tokenNames = new Set();
  for (const rel of tokens) {
    const text = await read(rel);
    for (const m of text.matchAll(/(--[\w-]+)\s*:/g)) tokenNames.add(m[1]);
  }

  const registry = Object.entries(config.componentRegistry).map(([name, source]) => ({
    name, source, declaration: new RegExp(`(?:function|const|class)\\s+${escapePattern(name)}(?![\\w$])`),
  }));
  const surfaces = config.pageSurfaces.map(name => {
    const literal = escapePattern(name);
    const overlay = new RegExp(`<(?:Dialog|Modal|AlertDialog)[^>]*>.*${literal}|${literal}.*<(?:Dialog|Modal)`, 'i');
    const trigger = new RegExp(`(?:open|show)${literal}(?:Dialog|Modal|Popup)`, 'i');
    return { name, overlay, trigger };
  });
  const findings = [];
  const add = (ruleId, file, line, column, snippet, message) => {
    const severity = config.rules[ruleId] || RULES[ruleId].severity;
    if (severity === 'off') return;
    const f = { ruleId, severity, file, line, column, snippet: snippet.trim().slice(0, 160), message, help: RULES[ruleId].help };
    f.fingerprint = fingerprint(f);
    findings.push(f);
    return f;
  };

  const tokenPaths = new Set(tokens);
  for (const rel of files) {
    const text = await read(rel);
    const writable = edits && /\.[jt]sx?$|\.html$|\.vue$|\.svelte$/.test(rel) ? classEdits(text) : null;
    const lines = text.split(/\r?\n/);
    const suppressed = suppressions(lines);
    const isTokenFile = tokenPaths.has(rel);
    const hasProvenance = /\b(?:source|asOf|as-of|updatedAt|timestamp)\b/i.test(text);
    lines.forEach((line, idx) => {
      const n = idx + 1;
      const emit = (ruleId, col, msg) => {
        const s = suppressed.get(n);
        if (s?.ruleId === ruleId && s.reason) return;
        if (s?.ruleId === ruleId && !s.reason) add(ruleId, rel, n, col, line, 'Suppression requires a reason after --.');
        else {
          const finding = add(ruleId, rel, n, col, line, msg);
          rememberEdit(finding, writable?.get(`${n}:${col}:${ruleId}`));
        }
      };
      if (/^\s*(?:\/\/|\/\*|\* |{\s*\/\*|<!--)/.test(line)) return;
      const lower = line.toLowerCase();
      for (const label of config.engineeringLabels) {
        const at = lower.indexOf(label.toLowerCase());
        if (at >= 0 && !/^\s*(\/\/|\/\*|\*|{\/\*|import\b)/.test(line)) emit('UP001', at + 1, `User-facing copy contains “${label}”.`);
      }
      if (!isTokenFile) {
        for (const m of line.matchAll(/#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b|\b(?:rgba?|hsla?|oklch)\(/gi)) {
          const prefix = line.slice(0, m.index);
          if (m[0].startsWith('#') && /(?:href|id|url\()\s*=?\s*["'(]?$/.test(prefix)) continue;
          if (/(?:fill|stroke|stop-color)\s*=\s*["']?$/.test(prefix)) continue;
          emit('UP002', m.index + 1, `Raw colour “${m[0]}” bypasses semantic tokens.`);
        }
        for (const m of line.matchAll(/(--[\w-]+)\s*:/g)) emit('UP003', m.index + 1, `Token ${m[1]} is defined outside configured token files.`);
      }
      for (const { name, source, declaration } of registry) {
        if (config.componentFiles?.[name] === rel || source === rel) continue;
        const def = declaration.exec(line);
        if (def) emit('UP004', def.index + 1, `${name} is registered from ${source}; import it instead of cloning it.`);
      }
      for (const match of line.matchAll(/[\w:-]+/g)) {
        const cls = match[0];
        if (!config.bannedClasses.includes(cls) && !config.bannedClasses.includes(cls.split(':').at(-1))) continue;
        if (cls === 'outline-none' && /focus-visible:(?:ring-[12]\b|outline-[12]\b)/.test(line)) continue;
        emit('UP005', match.index + 1, `Class “${cls}” violates the focus/hierarchy contract.`);
      }
      if (/\b(?:price|balance|pnl|profit|loss|yield|apr|apy)\b/i.test(line) && /[$€£¥]\s?\d|\d+(?:\.\d+)?%/.test(line) && !hasProvenance) {
        emit('UP006', 1, 'Displayed number is rendered without source/period/as-of provenance in this component.');
      }
      for (const m of line.matchAll(/var\((--[\w-]+)/g)) {
        if (tokenNames.size && !tokenNames.has(m[1])) emit('UP007', m.index + 1, `Token ${m[1]} is not defined in configured token files.`);
      }
      for (const m of line.matchAll(/\b(?:bg|text|border|fill|stroke|ring|outline|from|via|to)-\[(?:#|rgb|hsl|oklch)[^\]]+\]|\btext-\[\d+(?:\.\d+)?(?:px|rem|em)\]/g)) emit('UP008', m.index + 1, `Arbitrary value “${m[0]}” bypasses the named scale.`);
      // UP009 icon/brand colour stripped
      if (/(icon|logo|brand|mark|img|svg)/i.test(line)) {
        for (const m of line.matchAll(/\b(?:grayscale|saturate-0)\b|fill:\s*currentColor/gi)) {
          emit('UP009', m.index + 1, 'Icon/brand mark may have lost its original colour.');
        }
      }
      // UP011 fixture data in product code
      if (/\bsample\s*:\s*true\b|\b(?:mockData|sampleData|fixtureData|placeholderData)\b/.test(line)) emit('UP011', 1, 'Fixture/placeholder data in product code; use the data layer.');
      if (/from\s+['"][^'"]*(?:fixtures?|mocks?|sample-data)[^'"]*['"]/.test(line) && !/(test|spec|stories|__)/i.test(rel)) emit('UP011', 1, 'Product surface imports fixture/mock data.');
      // UP013 declared page-level surface in overlay
      for (const { name, overlay, trigger } of surfaces) {
        if (overlay.test(line) || trigger.test(line)) emit('UP013', 1, `${name} is declared page-level in config, not an overlay.`);
      }
      // UP015 unsourced visualisation
      if (/(sparkline|chart|polyline)/i.test(line) && /(Math\.random|points\s*=\s*["'][0-9,\s]+["']|(?:^|\s)data\s*=\s*(?:\{\s*)?\[\s*[-+]?\d)/i.test(line)) emit('UP015', 1, 'Visualisation uses unsourced data instead of a sourced series.');
      // UP016 stacked focus indicators on one element/line
      const focusLayers = [/focus-visible:border/, /focus-visible:ring/, /focus-visible:outline/, /:focus-visible\s*{[^}]*outline/].filter(r => r.test(line)).length;
      if (focusLayers >= 2) emit('UP016', 1, 'Stacked focus indicators (border + ring/outline) read as a thick frame; keep one.');
    });
    const emitFile = (ruleId, lineNo, msg) => {
      const skip = suppressed.get(lineNo);
      if (skip?.ruleId === ruleId && skip.reason) return;
      const reasonMissing = skip?.ruleId === ruleId && !skip.reason;
      add(ruleId, rel, lineNo, 1, lines[lineNo - 1] || '', reasonMissing ? 'Suppression requires a reason after --.' : msg);
    };
    // UP010 flattened hierarchy: many primary-white texts, no secondary level
    const whiteCount = (text.match(/text-white\b/g) || []).length;
    if (whiteCount >= 4 && !/(text-muted|text-secondary|--color-text-secondary|text-neutral|text-zinc|text-slate|text-gray)/.test(text)) emitFile('UP010', lines.findIndex(l => l.includes('text-white')) + 1, 'Hierarchy flattened: repeated primary-white text with no secondary/muted level.');
    // UP012 duplicate rendered identity literals
    const seen = new Set();
    for (const match of text.matchAll(/<[A-Z][A-Za-z0-9]*[^>]*?\s(?:id|value|key)=["']([^"']+)["']/g)) {
      const id = match[1];
      if (seen.has(id)) {
        const line = text.slice(0, match.index).split('\n').length;
        emitFile('UP012', line, `Duplicate rendered identity “${id}” rendered more than once.`);
      }
      seen.add(id);
    }
    // UP014 ambiguous entity: identifier + value, no type/state context
    if (/(entity|item|symbol|ticker|code)/i.test(text) && /(price|value|amount)/i.test(text) && !/(type|variant|state|status|fullName|displayName)/i.test(text)) emitFile('UP014', 1, 'Entity shown with a value but no type/variant or state to disambiguate it.');
  }
  findings.sort((a, b) => order(a.file, b.file) || a.line - b.line ||
    order(a.ruleId, b.ruleId) || a.column - b.column);
  return { findings, files: files.length, base };
}

export async function scan(root, config = DEFAULT_CONFIG) {
  return (await scanProject(root, config, { edits: true })).findings;
}
