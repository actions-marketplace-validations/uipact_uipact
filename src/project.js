import { createRequire } from 'node:module';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const schema = createRequire(import.meta.url)('../config-schema.json');

export const DEFAULT_CONFIG = {
  preset: 'recommended',
  include: ['**/*.{js,jsx,ts,tsx,css,scss,html,vue,svelte}'],
  exclude: ['**/node_modules/**', '**/.next/**', '**/dist/**', '**/coverage/**', '**/*.test.*', '**/*.spec.*', '**/*.stories.*', '**/__tests__/**', '**/test/**', '**/tests/**', '**/fixtures/**'],
  tokenFiles: ['**/tokens.css', '**/globals.css', '**/theme.css'],
  componentRegistry: {},
  componentFiles: {},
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

// Only the keywords used in the bundled, trusted config schema are supported.
function validate(value, spec, key = 'config') {
  const fail = message => { throw new Error(`${key}: ${message}`); };
  if (spec.enum && !spec.enum.includes(value)) fail('expected ' + spec.enum.join(', '));
  if (spec.pattern && !new RegExp(spec.pattern).test(value)) fail('invalid component name');
  switch (spec.type) {
    case 'object':
      if (!value || typeof value !== 'object' || Array.isArray(value)) fail('expected an object');
      for (const [k, v] of Object.entries(value)) {
        const nested = Object.hasOwn(spec.properties ?? {}, k) ? spec.properties[k] : spec.additionalProperties;
        if (nested === false) fail('unknown property ' + k);
        if (spec.propertyNames) validate(k, spec.propertyNames, key + '.' + k);
        if (nested) validate(v, nested, key + '.' + k);
      }
      break;
    case 'array':
      if (!Array.isArray(value) || value.length < (spec.minItems ?? 0)) fail('expected a valid array');
      value.forEach((v, i) => validate(v, spec.items, `${key}[${i}]`));
      break;
    case 'integer':
      if (!Number.isSafeInteger(value) || value < (spec.minimum ?? 0)) fail('expected a nonnegative integer');
      break;
    case 'string':
      if (typeof value !== 'string' || value.trim().length < (spec.minLength ?? 0)) fail('expected a string');
      break;
    case 'boolean':
      if (typeof value !== 'boolean') fail('expected a boolean');
      break;
  }
}

export function escapePattern(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function compile(glob) {
  const pattern = glob.replaceAll('\\', '/').replace(/^(?:\.\/)+/, '');
  let out = '^';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (pattern.startsWith('**/', i)) {
      out += '(?:.*/)?';
      i += 2;
    } else if (pattern.startsWith('**', i)) {
      out += '.*';
      i++;
    } else if (c === '*') {
      out += '[^/]*';
    } else if (c === '{') {
      const end = pattern.indexOf('}', i);
      const choices = pattern.slice(i + 1, end).split(',');
      if (end < 0 || choices.some(s => !s || s.includes('{'))) throw new Error('Invalid config glob ' + glob);
      out += '(?:' + choices.map(escapePattern).join('|') + ')';
      i = end;
    } else if (c === '}') {
      throw new Error('Invalid config glob ' + glob);
    } else {
      out += escapePattern(c);
    }
  }
  return new RegExp(out + '$');
}

function matcher(globs) {
  const compiled = globs.map(compile);
  return file => compiled.some(pattern => pattern.test(file));
}

export function normalizeConfig(raw) {
  validate(raw, schema);
  const cfg = { ...structuredClone(DEFAULT_CONFIG), ...raw };
  cfg.rules = { ...PRESETS[cfg.preset], ...raw.rules };
  return cfg;
}

export async function loadConfig(configPath) {
  if (!configPath) return structuredClone(DEFAULT_CONFIG);
  try {
    const raw = JSON.parse(await readFile(configPath, 'utf8'));
    return normalizeConfig(raw);
  } catch (error) {
    throw new Error(`Cannot load config ${configPath}: ${error.message}`, { cause: error });
  }
}

export async function resolveConfig(root, explicit) {
  const rootDir = (await stat(root)).isDirectory() ? root : path.dirname(root);
  let file = explicit;
  if (!file) {
    file = path.join(rootDir, 'uipact.config.json');
    try {
      await stat(file);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      file = undefined;
    }
  }
  return { config: await loadConfig(file), file };
}

async function walk(root, skipDirectory, prefix = '') {
  const result = [];
  const entries = await readdir(path.join(root, prefix), { withFileTypes: true });
  for (const entry of entries) {
    const rel = prefix + entry.name;
    if (entry.name === '.git') continue;
    if (entry.isFile()) result.push(rel);
    if (entry.isDirectory() && !skipDirectory(rel + '/')) {
      result.push(...await walk(root, skipDirectory, rel + '/'));
    }
  }
  return result;
}

export async function sources(root, config) {
  const directory = (await stat(root)).isDirectory();
  const include = matcher(config.include);
  const exclude = matcher(config.exclude);
  const token = matcher(config.tokenFiles);
  const prune = matcher(config.exclude.filter(glob => glob.endsWith('/**')));
  const all = directory ? (await walk(root, prune)).sort() : [path.basename(root)];
  const visible = all.filter(f => !exclude(f));
  const base = directory ? root : path.dirname(root);
  return {
    base, files: visible.filter(include), tokens: visible.filter(token),
    read: rel => readFile(path.join(base, rel), 'utf8'),
  };
}

export async function inferContract(root) {
  const { files, read } = await sources(root, DEFAULT_CONFIG);
  const tokenFiles = files.filter(f => /(?:^|\/)(?:tokens|theme|globals|variables)\.(?:css|scss)$/.test(f));
  const tokens = {};
  for (const rel of tokenFiles) {
    for (const m of (await read(rel)).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();
  }
  const registry = {};
  const componentFiles = {};
  const candidates = files.filter(f => /(?:^|\/)(?:ui|design-system)\//.test(f) && /\.(?:tsx|jsx|vue|svelte)$/.test(f));
  for (const rel of candidates) {
    for (const m of (await read(rel)).matchAll(/export\s+(?:default\s+)?(?:function|const|class)\s+([A-Z]\w*)/g)) {
      registry[m[1]] ??= rel;
      componentFiles[m[1]] ??= rel;
    }
  }
  if (Object.keys(registry).length) {
    for (const rel of files.filter(f => /\.[jt]sx?$/.test(f))) {
      for (const m of (await read(rel)).matchAll(/import\s+{([^}]+)}\s+from\s+['"]([^'"]+)['"]/g)) {
        for (const item of m[1].split(',')) {
          const name = item.trim().split(/\s+as\s+/)[0];
          if (Object.hasOwn(registry, name) && !m[2].startsWith('.')) registry[name] = m[2];
        }
      }
    }
  }
  // A single root-level pattern works for flat, src/, app/ and mixed layouts.
  const config = {
    ...starterConfig(),
    componentRegistry: registry,
    componentFiles,
    renderedChecks: structuredClone(DEFAULT_CONFIG.renderedChecks),
  };
  if (tokenFiles.length) config.tokenFiles = [...new Set(tokenFiles.map(f => '**/' + path.basename(f)))];
  return { config, evidence: { tokenFiles, tokenCount: Object.keys(tokens).length, tokens, components: Object.keys(registry) } };
}

export function starterConfig() {
  const { preset, include, tokenFiles, componentRegistry } = structuredClone(DEFAULT_CONFIG);
  return { preset, include, tokenFiles, componentRegistry };
}
