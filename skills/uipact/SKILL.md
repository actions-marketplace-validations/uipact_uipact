---
name: uipact
description: Run the UIPact design gate before and after UI changes in a codebase with a design system. Use when creating or editing user-facing UI, copy, tokens, components, focus/hierarchy styles, or displayed numbers, and when interpreting UIPact findings, baselines, or suppressions. Never weaken rules, config, or baselines just to make the gate pass.
---

# UIPact design gate

Check the source before and after an edit. A pass says only that the configured source checks passed.
Verify keyboard navigation, visual hierarchy, layout and real data separately.

## Run the project’s pinned tool

Read the project workflow, `uipact.config.json` and any baseline first. Use the project’s own command if available.
The example below assumes an adjacent source checkout named `tool` at the same revision as CI.
Pass the config explicitly for compatibility with v0.1.0. Add `--baseline .uipact-baseline.json` only if the project already uses that file.

```sh
node ../tool/src/cli.js check . --config uipact.config.json
node ../tool/src/cli.js check . --config uipact.config.json --format json
```

If there is no agreed policy, propose a scope, registry and real token files for review. Keep the command and policy consistent across runs.
Development versions also support `init --infer`, `fix --dry-run`, `baseline-diff` and `--format pr-comment`.
Check the revision before relying on them. Preview fixes, inspect a clean diff and run the check again.
PR Markdown is output only. Run any browser checks independently.

## Interpreting findings

Use the file, line, rule ID, snippet, explanation and fix guidance in a finding to reproduce it. Review each case before editing.

| Rule | Meaning | Correct fix |
|---|---|---|
| `UP001` | Engineering label in user-facing copy (`sample data`, `mock data`, `not live`, …) | Write user language, or hide the element until real data exists. Never relabel a fixture as product. |
| `UP002` | Raw colour literal outside token files | Use the semantic token. If no token fits, add one to the token source — do not inline the colour. |
| `UP003` | Local design-token definition outside configured token files | Move the definition into the token source; components consume tokens, they do not redefine them. |
| `UP004` | Cloned registered component | Import the registered component. If it lacks a needed variant, extend the shared component instead of copying it. |
| `UP005` | Focus/hierarchy violation (removed outline, oversized ring, banned class) | Restore the single specified focus indicator and hierarchy. Mouse and keyboard states must both be checked. |
| `UP006` | Number without source/as-of provenance | Attach source and as-of time from the data layer, or do not show the number. Never fabricate a value, source, or timestamp. |
| `UP007` | Undefined `var(--token)` reference | Fix the reference or define the token in the token source. |
| `UP008` | Arbitrary design value bypassing named scales | Use the named scale step; extend the scale deliberately if it is genuinely missing a step. |
| `UP009` | Icon/brand colour stripped | Restore semantic/scene colour or original artwork. Identity marks are not recoloured monochrome. |
| `UP010` | Flattened hierarchy (all primary white) | Two semantic text levels plus size/weight differences; squint test. |
| `UP011` | Fixture/placeholder data in product code | Load from registry/data layer. Fixtures belong in tests/stories; never present them as product. |
| `UP012` | Duplicate rendered identity | Deduplicate by stable identity before rendering. |
| `UP013` | Declared page-level surface in an overlay | Route config-declared page-level surfaces to pages. Overlays are for short, focused tasks. |
| `UP014` | Ambiguous entity presentation | Show name, type/variant, and state with the identifier. |
| `UP015` | Unsourced data visualisation | Sourced data or hide the visualisation. Never invent values. |
| `UP016` | Stacked focus indicators | Exactly one indicator. Check mouse click and keyboard focus separately. |

Report plausible false positives with a minimal redacted file, config and expected result. Do not silently suppress them.

## Baselines and exceptions

- Reuse the reviewed baseline. Do not regenerate it to absorb a new violation. Check duplicate occurrences manually on v0.1.0.
- Remove resolved entries in a reviewed change. Obtain approval and record a reason before adding accepted legacy debt or reducing coverage.
- A suppression targets one rule on the next line and needs a specific reason. Prefer a correction when the rule applies.

```tsx
// uipact-disable-next-line UP001 -- This tutorial names the “Sample data” menu item.
export const help = <p>Choose Sample data to start the tutorial.</p>
```

## Report results

Record the revision, working directory, command, scope, config and baseline, exit status and counts before and after the change.
Explain any exception. State which checks were run in a browser. Label the gate **NOT VERIFIED** if the tool or required inputs were unavailable.
