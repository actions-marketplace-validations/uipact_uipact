# Configuration and CLI reference

This page describes the development branch. The [release comparison](../README.md#which-version-am-i-running) lists v0.1.0 differences.
Run examples from your product directory with the UIPact source checkout at `../tool`. No project config code is executed.

## Configuration lookup

1. An explicit `--config file` takes precedence. Relative CLI paths are resolved from the working directory.
2. Otherwise UIPact looks for `uipact.config.json` in the scan directory, or next to a single file. It does not search parents.
3. Otherwise it uses built-in defaults. An invalid config produces an error. The config source and file count are printed to stderr.

Patterns are relative to the scan root. To use project-wide tokens and path globs, scan the directory instead of a single file.
For v0.1.0 always provide `--config` explicitly.

```json
{
  "preset": "recommended",
  "include": ["src/**/*.{tsx,jsx,css,vue}", "app/**/*.tsx"],
  "tokenFiles": ["src/styles/tokens.css"],
  "componentRegistry": { "Button": "@acme/ui" },
  "componentFiles": { "Button": "src/ui/Button.tsx" },
  "pageSurfaces": ["Account"],
  "rules": { "UP002": "error", "UP006": "warn" },
  "maxWarnings": 1
}
```

The [JSON schema](../config-schema.json) is bundled with the CLI. Unknown config fields, unknown rule IDs,
invalid types and malformed brace groups are rejected.

| Field | Behaviour |
|---|---|
| `include` | Select source paths. Defaults cover js, jsx, ts, tsx, css, scss, html, vue and svelte. |
| `exclude` | Overrides the default list. Defaults skip node_modules, .next, dist, coverage, test directories, tests, fixtures, `*.test.*`, `*.spec.*` and `*.stories.*`. Keep dependency exclusions if customising. |
| `tokenFiles` | Patterns for token definitions. Defaults match tokens.css, theme.css and globals.css. Excluded files cannot supply tokens. |
| `componentRegistry` | Maps each component name to the suggested import source. Empty by default. |
| `componentFiles` | Optional map of names to exact canonical definition paths. UP004 permits that component in its own source file. |
| `engineeringLabels` | Case-insensitive substrings for UP001. Defaults include sample data, mock data, not live, TODO and FIXME. |
| `bannedClasses` | Tokens for UP005. Defaults include outline-none and oversized focus rings. |
| `pageSurfaces` | Names of full pages for UP013. Empty by default. |
| `baseline` | Path relative to the config file. A CLI `--baseline` overrides this and is relative to the working directory. |
| `renderedChecks` | Optional settings for external axe or visual checks. No browser is launched. |

Arrays replace defaults. Use `*` for one path segment, `**/` for zero or more directories, and `{tsx,jsx}` for literal alternatives.
A leading `./` is accepted. Use separate `exclude` patterns instead of negation. For exact defaults see [project.js](../src/project.js).

## Severity and exit codes

Rules accept `off`, `warn` or `error`. Presets apply before individual overrides. `maxWarnings` defaults to 0.
The gate fails if any active error remains or if active warnings exceed the budget.
The severity label alone does not determine the result.

| Preset | UP006 | UP008, UP010, UP014 | All remaining rules |
|---|---|---|---|
| recommended | warn | warn | error |
| strict | warn | error | error |
| finance | error | error | error |

Given only `<p>Price $42</p>`, the source heuristic reports UP006.

| Revision | Preset | Severity | Budget 0 | Budget 1 |
|---|---|---|---|---|
| v0.1.0 | recommended or finance | error | exit 1 | exit 1 |
| Development | recommended | warn | exit 1 | exit 0 |
| Development | finance | error | exit 1 | exit 1 |

`check` and `baseline-diff` use exit 0 for a pass, 1 for a policy failure and 2 for invalid input or operational errors.
Examples of exit 2 include an explicit missing config, a broken baseline, an unknown output format or zero files matched.
A successful `fix` command indicates that editing or previewing completed. Run `check` to decide whether the gate passes.

## Commands

```sh
node ../tool/src/cli.js --version
node ../tool/src/cli.js rules
node ../tool/src/cli.js init . --infer
node ../tool/src/cli.js check . --config uipact.config.json
node ../tool/src/cli.js fix . --config uipact.config.json --dry-run
```

`init` creates a config without replacing an existing file. With `--infer` it inspects common token files, shared UI folders and named imports.
Review the suggested registry, paths and ambiguous matches before committing. `rules` lists unconfigured rule defaults.
Use [the adoption guide](adoption.md) for `baseline` and `baseline-diff`.

## Reports

```sh
node ../tool/src/cli.js check . --format json --output findings.json
node ../tool/src/cli.js check . --format sarif --output findings.sarif
node ../tool/src/cli.js check . --format github
node ../tool/src/cli.js check . --format pr-comment --output review.md
```

Text is the default. JSON includes `findings`, `baselined` and `summary` with file count, config source, error count,
warning count, budget, baseline count and `passed`. JSON paths and fingerprints use the scan root.
GitHub annotations and SARIF 2.1.0 paths use the working directory. A file report preserves the gate exit code.
Posting a comment or uploading SARIF requires an additional integration. Review snippets for sensitive content before sharing.

## Fix preview

Run `fix . --dry-run` first. Only matched literal class tokens on simple, single-line tags are candidates for a write.
Use `fix .` on a clean working tree, review `git diff` and rerun `check`. Verify focus visibility and brand colours in the rendered UI.
Suppressed and baselined occurrences are skipped. Dynamic expressions and complex markup may require manual edits.
A change in a class can still change behaviour. The source check cannot guarantee an accessible result.
