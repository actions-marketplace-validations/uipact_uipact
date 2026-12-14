<p align="center"><img src="assets/banner.svg" alt="UIPact — stop AI-generated UI regressions before merge" width="100%"></p>

<p align="center">
  <a href="https://github.com/uipact/uipact/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/uipact/uipact/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="Apache-2.0 licence" src="https://img.shields.io/badge/licence-Apache--2.0-blue.svg"></a>
  <img alt="Node 20 or newer" src="https://img.shields.io/badge/node-%3E%3D20-339933.svg">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-success.svg">
  <img alt="SARIF 2.1.0" src="https://img.shields.io/badge/SARIF-2.1.0-purple.svg">
</p>

<p align="center"><strong>Copy · tokens · components · focus · provenance — checked in source, before review.</strong></p>

![UIPact terminal demo: three design-contract violations fail the CI gate](assets/terminal-demo.svg)

## Contents

- [Why UIPact](#why-uipact) · [Before → after](#before--after) · [How it works](#how-it-works) · [Rules](#rules) · [Quick start](#quick-start) · [Comparison](#why-not-just-eslint-stylelint-axe-or-chromatic) · [Documentation](#documentation)

## Philosophy

**Taste chooses. Contract protects.**

Design decisions should be explicit — hierarchy, colour, focus, and provenance mean something, or they mean nothing. Once a team has chosen, drift from that choice is a defect, not a variation. UIPact does not generate taste and does not accept template slop as a substitute for it: taste skills choose the look, component skills teach the library, and UIPact enforces the contract in CI. Evidence over vibes — every finding names the rule, the file, and the line.

## Why UIPact

Coding agents ship screens fast — and drift from your design system just as fast. A review catches it once; the next agent edit brings it back. UIPact turns the problems teams keep re-fixing by hand into a CI gate, so they stop recurring:

| Problem you keep seeing | What UIPact does about it |
|---|---|
| Hierarchy collapses — everything the same weight and colour | Fails flattened text hierarchy and stacked focus indicators |
| Raw colours and arbitrary values bypass your tokens | Fails colour literals, local token definitions, undefined tokens, off-scale values |
| Shared components get cloned instead of imported | Registry-aware: local lookalikes of registered components fail |
| Engineering labels leak into user copy (`sample data`, `mock`, `not live`) | Fails internal language in user-facing strings |
| Numbers and charts appear with no source, period, or update time | Fails unsourced numbers and visualisations — missing stays visibly missing |
| Focus states grow thick frames or disappear entirely | Fails removed outlines and oversized/stacked rings |

Zero dependencies, deterministic, source-level: the pull request fails before review, with rule, file, line, and fix guidance — not after merge, when a user screenshots it.

```bash
npx --yes github:uipact/uipact check .
```

> npm package not published yet — the command above installs directly from GitHub. Or use the Action:

```yaml
- uses: uipact/uipact@v0.1.0
  with:
    path: .
    config: uipact.config.json
```

## Before → after

![Before and after: the same product screen, drifted by an agent versus held to the design contract](assets/before-after-v4.svg)

Same screen, same data — an ordinary SaaS workspace dashboard. Without a gate, agent edits flatten hierarchy, leak engineering labels (`sample data · mock · not live`), hard-code raw colours, clone cards, mix radii and button styles, and show metrics with no period or update time. With UIPact in CI, that pull request fails before review — the merged screen keeps plain copy, token colours, registered components, and provenance on every number.

## How it works

![UIPact architecture: source and contract flow through sixteen rules to a CI gate](assets/architecture.svg)

## Why not just ESLint, Stylelint, axe, or Chromatic?

Use them too. They solve different layers:

| Tool | Layer | What it cannot decide |
|---|---|---|
| ESLint / Stylelint plugins | Syntax and token usage in one language | Whether copy is user language, a component is a clone of your registry, or a number has provenance |
| axe-core | Rendered accessibility | Design-system drift that is still technically accessible |
| Chromatic / visual regression | Pixel change | Whether the change violates your system, and it needs baselines and a browser |
| **UIPact** | **Design-system contract in source** | Taste. It is a floor, not a designer |

UIPact complements those tools with registry-aware, copy-aware, provenance-aware rules, a baseline ratchet for legacy code, and SARIF output for GitHub code scanning.

## Rules

| Rule | Catches |
|---|---|
| `UP001` | Engineering labels in user-facing copy (`sample data`, `mock data`, `not live`, …) |
| `UP002` | Raw colour literals outside token files |
| `UP003` | Local design-token definitions outside configured token files |
| `UP004` | Cloned registered components instead of imports |
| `UP005` | Focus/hierarchy violations (removed outline, oversized rings, banned classes) |
| `UP006` | Displayed numbers without source/period/as-of provenance |
| `UP007` | Undefined `var(--token)` references |
| `UP008` | Arbitrary Tailwind values that bypass named scales |
| `UP009` | Icon/brand marks greyscaled or recoloured, losing semantic colour |
| `UP010` | Flattened hierarchy: repeated primary-white text, no secondary level |
| `UP011` | Fixture/placeholder data in product code |
| `UP012` | Duplicate rendered identities |
| `UP013` | Declared page-level surfaces rendered in overlays |
| `UP014` | Ambiguous entity presentation: identifier/value without type or state |
| `UP015` | Unsourced data visualisation |
| `UP016` | Stacked focus indicators reading as a thick frame |

Every finding includes file, line, snippet, explanation, fix guidance, and a stable fingerprint.

## Install

GitHub Action (available now):

```yaml
- uses: uipact/uipact@v0.1.0
  with:
    path: .
    config: uipact.config.json
```

Agent skill: copy [`skills/uipact/SKILL.md`](skills/uipact/SKILL.md) to `.claude/skills/uipact/SKILL.md` (Claude Code) or `$CODEX_HOME/skills/uipact/SKILL.md` (Codex). Examples: [Next.js](examples/nextjs) · [React](examples/react) · [Vue](examples/vue). Full guide: [Adoption](docs/adoption.md). The skill tells the agent to run the gate before and after UI work and never weaken rules to pass.

CLI from GitHub until the npm release is published:

```bash
git clone https://github.com/uipact/uipact && cd uipact
npx --yes github:uipact/uipact check . --config /path/to/uipact.config.json
```

## Quick start

```bash
npx --yes github:uipact/uipact init . --infer   # infer tokens + component registry from your codebase
npx --yes github:uipact/uipact check .
npx --yes github:uipact/uipact fix . --dry-run  # preview safe autofixes
```

`uipact.config.json`:

```json
{
  "preset": "recommended",
  "include": ["src/**/*.{tsx,jsx,css}"],
  "tokenFiles": ["src/**/tokens.css"],
  "componentRegistry": { "Button": "@acme/ui", "Card": "@acme/ui" }
}
```

Presets: `recommended`, `strict`, and `finance` (stricter provenance for money/risk numbers). Rules can be set to `off`, `warn`, or `error`.

## Adopting on a legacy codebase: baseline ratchet

Do not fix ten thousand findings before the gate can help. Snapshot today, fail only on new drift, and shrink the baseline over time:

```bash
npx --yes github:uipact/uipact baseline . --output .uipact-baseline.json
npx --yes github:uipact/uipact check . --baseline .uipact-baseline.json
```

## Suppressions require a reason

```tsx
// uipact-disable-next-line UP001 -- Legal requires the word “sample” in this disclosure.
<p>Sample disclosure</p>
```

A suppression without a reason is itself a finding.

## Output formats

```bash
npx --yes github:uipact/uipact check . --format text    # humans
npx --yes github:uipact/uipact check . --format json    # tooling
npx --yes github:uipact/uipact check . --format sarif   # GitHub code scanning
npx --yes github:uipact/uipact check . --format github     # Actions annotations
npx --yes github:uipact/uipact check . --format pr-comment # Markdown PR comment
npx --yes github:uipact/uipact baseline-diff . --baseline .uipact-baseline.json  # +new / -fixed / remaining
```

## Advanced

- **Contract inference** — `init --infer` reads your token files and shared-component folders/imports and drafts `uipact.config.json` with the real registry. Review it; inference is evidence, not authority.
- **Safe autofix** — `fix` applies only mechanical, reversible fixes (removed outlines, oversized rings, greyscaled marks). Everything else is reported with guidance, never guessed. `--dry-run` previews.
- **Baseline diff** — `baseline-diff` shows new, fixed, and remaining findings so the ratchet visibly shrinks in review.
- **PR comment** — `--format pr-comment` emits grouped Markdown for a sticky PR comment.
- **Rendered-check companion** — `renderedChecks` config declares axe (WCAG standard, URLs) and visual (tool, URLs, viewports) checks to run alongside the source gate, so the pairing is config, not folklore.

## Pair it: taste, components, rendered checks

UIPact is the enforcement floor, not the whole stack:

- **Taste/direction skills** (frontend-design, Impeccable, UI/UX Pro Max) choose the look. UIPact then stops that look drifting in later agent edits.
- **Component skills** (official shadcn skill) teach correct component use. UIPact's registry rule (UP004) blocks local clones of those components.
- **Rendered checks** — axe-core for WCAG in real states, Playwright/Chromatic/Percy for pixels, keyboard walkthroughs for focus order. UIPact is source-level: it cannot prove contrast in a rendered state, layout, or keyboard flow, and says so.
- **Guideline review** (Vercel web-design-guidelines) reads 100+ rules with a model. UIPact is deterministic and narrower: same input, same findings, exit code, SARIF, baseline ratchet.

See [Comparison](docs/comparison.md) for the honest table, including where UIPact loses (rule breadth, no rendered checks, no traction yet).

## Principles

- **Deterministic.** No model, no network, no telemetry. Same input, same findings.
- **Zero dependencies.** Node 20+. Auditable in minutes.
- **Honest states.** Missing data must look missing; numbers need provenance.
- **Registry-aware.** Your component registry is the authority, not a lookalike.
- **Ratchet, don't big-bang.** Baselines make adoption possible on real codebases.

## Dogfooding and limits

This repository runs UIPact's own test suite and example check in CI on every push, and the Action above is the same code path. That is early dogfooding, not adoption proof: there is no public usage traction yet, and this README does not claim any.

Known limits: source-level heuristics can false-positive (suppress with a reason, or tune config) and cannot judge rendered contrast, layout, or taste. Pair with axe/visual regression for rendered states.

## Documentation

- [Rules](docs/rules/README.md)
- [Configuration](docs/configuration.md)
- [Comparison](docs/comparison.md)
- [Adoption guide](docs/adoption.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security reports: [SECURITY.md](SECURITY.md).

## Licence

Apache-2.0.
