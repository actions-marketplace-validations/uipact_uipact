import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Edits are private to a particular scan. Never trust offsets from a JSON report.
const edits = new WeakMap();

export function rememberEdit(finding, edit) {
  if (finding && edit) edits.set(finding, edit);
}

export function suggestFixes(findings) {
  return findings.map(f => ({
    ...f, fix: { safe: edits.has(f), note: edits.get(f)?.note ?? f.help },
  }));
}

// Only literal class attributes on simple, single-line opening tags are writable.
// Skip comments, strings, template literals, expression attributes and uncertain contexts.
// All offsets are relative to the original line, including leading whitespace.
export function classEdits(text) {
  const result = new Map();
  const syntax = /<!--[\s\S]*?(?:-->|$)|\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\r\n]*|\x60(?:\\[\s\S]|[^\x60\\])*(?:\x60|$)|"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|<[A-Za-z][\w.:-]*(?:\s+[\w:-]+(?:\s*=\s*(?:"[^"\r\n]*"|'[^'\r\n]*'))?)*\s*\/?>/g;
  let line = 1;
  let start = 0;
  for (const { 0: tag, index } of text.matchAll(syntax)) {
    if (!/^<[a-zA-Z]/.test(tag) || /[\r\n]/.test(tag)) continue;
    for (let pos = text.indexOf('\n', start); pos >= 0 && pos < index; pos = text.indexOf('\n', start)) {
      start = pos + 1;
      line++;
    }
    const prefix = text.slice(start, index);
    if (!/^\s*(?:(?:(?:export\s+)?(?:let|const|var)\s+[\w$]+\s*=|return)\s*\(?\s*)?$/.test(prefix)) continue;
    for (const attr of tag.matchAll(/([\w:-]+)\s*=\s*("[^"]*"|'[^']*')/g)) {
      if (attr[1] !== 'class' && attr[1] !== 'className') continue;
      const body = attr[2].slice(1, -1);
      if (/[\\{}]/.test(body)) continue;
      const offset = index - start + attr.index + attr[0].length - attr[2].length + 1;
      for (const token of body.matchAll(/\S+/g)) {
        const from = token[0];
        const column = offset + token.index + 1;
        const ring = /^(?:focus:|focus-visible:)?ring-(?:4|8)$/.test(from);
        if (!ring && from !== 'outline-none' && from !== 'grayscale') continue;
        if (from === 'grayscale' && !/(icon|logo|brand|mark|img|svg)/i.test(tag)) continue;
        const to = ring ? 'focus-visible:ring-2' : '';
        const ruleId = from === 'grayscale' ? 'UP009' : 'UP005';
        const note = to ? `Replace ${from} with ${to}` : `Remove ${from}`;
        result.set(`${line}:${column}:${ruleId}`, { from, to, note });
      }
    }
  }
  return result;
}

export async function writeEdits(base, findings, dryRun) {
  const byFile = new Map();
  for (const f of findings) {
    if (!edits.has(f)) continue;
    if (!byFile.has(f.file)) byFile.set(f.file, []);
    byFile.get(f.file).push(f);
  }
  const changes = [];
  for (const [file, matches] of byFile) {
    const target = path.join(base, file);
    const original = await readFile(target);
    const text = original.toString('utf8');
    if (!Buffer.from(text).equals(original)) throw new Error('Cannot safely edit non-UTF-8 file ' + file);
    const lines = text.split('\n');
    // Work backwards to preserve the original positions of all earlier matches.
    matches.sort((a, b) => b.line - a.line || b.column - a.column);
    for (const f of matches) {
      const { from, to, note } = edits.get(f);
      const start = f.column - 1;
      const row = lines[f.line - 1];
      if (row?.slice(start, start + from.length) !== from) throw new Error('Source changed during scan: ' + file);
      lines[f.line - 1] = row.slice(0, start) + to + row.slice(start + from.length);
      changes.push({ file, line: f.line, column: f.column, ruleId: f.ruleId, note });
    }
    if (!dryRun) await writeFile(target, lines.join('\n'));
  }
  return changes;
}
