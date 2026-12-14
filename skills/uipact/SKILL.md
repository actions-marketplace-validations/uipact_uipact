---
name: uipact
description: Run the UIPact design gate before and after UI changes in a codebase with a design system. Use when creating or editing user-facing UI, copy, tokens, components, focus/hierarchy styles, or displayed numbers, and when interpreting UIPact findings, baselines, or suppressions. Never weaken rules, config, or baselines just to make the gate pass.
---

# UIPact design gate

UIPact exists because agent-generated UI drifts in the same ways, repeatedly:
hierarchy collapses to one weight and colour, raw values bypass tokens, shared
components get cloned locally, engineering labels leak into user copy, numbers
and charts appear without source or time, and focus states stack into thick
frames or vanish. Fixing these once in review does not stop the next edit from
reintroducing them — UIPact is the deterministic CI gate that prevents
recurrence. It is a floor, not a designer: passing does not prove the UI is
good, and failing is a defect to fix, not an obstacle to route around.

## When to run it

- Before UI work: establish the current state so pre-existing findings are not
  blamed on, or hidden by, your change.
- After UI work: before declaring done, opening a PR, or recommending merge.
- Whenever you touch user-facing copy, design tokens, shared components,
  focus/selected states, or displayed numbers.

## How to run it

Use the project's own setup first. Look for `uipact.config.json`, a baseline
file, and a CI step or GitHub Action using `uipact/uipact`. Then:

```bash
npx uipact check . --config uipact.config.json
# with a legacy baseline, if the project has one:
npx uipact check . --config uipact.config.json --baseline .uipact-baseline.json
```

If the project has no config yet, do not invent one silently to make findings
disappear. Propose `npx uipact init`, choose the preset that matches the product
(`recommended`, `strict`, or `finance`), point `tokenFiles` at the real token
source, and register the real shared components in `componentRegistry`.

Use `init --infer` to draft config from real tokens/components (review it),
`fix --dry-run` before `fix` for safe mechanical fixes only, `baseline-diff`
to prove the ratchet shrank, and `--format pr-comment` for PR evidence.
Declare axe/visual companions in `renderedChecks` config and run them in CI;
the source gate never substitutes for rendered checks.

For machine-readable evidence use `--format json` (tooling) or `--format sarif`
(GitHub code scanning). `uipact rules` lists the rule set.

## Interpreting findings

Each finding carries rule ID, file, line, snippet, explanation, fix guidance,
and a stable fingerprint. Fix the cause, in this order of preference:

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

A finding you believe is a false positive is reported as a false positive with
evidence (file, line, why the rule misfires). It is not silently suppressed.

## Pairing with other skills and rendered checks

UIPact enforces the contract; it does not choose taste or teach components.
Use taste/direction skills to decide the look and component skills (e.g.
shadcn) for correct component use, then UIPact to stop drift. Always pair
with rendered checks the source gate cannot do: axe-core (WCAG in state),
visual regression (Playwright/Chromatic/Percy), and a keyboard walkthrough
(focus visible, not obscured, drawer/modal focus return, draft preserved).

## Baseline and suppression discipline

- The baseline is a ratchet for legacy code: snapshot today, fail on new drift,
  shrink over time. Regenerating a baseline to absorb your own new findings is
  forbidden. Baseline changes must only remove entries, unless a human reviewer
  explicitly approves adding legacy entries with a reason.
- Suppressions require a specific reason on the line:

  ```tsx
  // uipact-disable-next-line UP001 -- Legal requires the word "sample" in this disclosure.
  ```

  A suppression without a reason is itself a finding. Prefer fixing over
  suppressing; suppress only where the rule genuinely does not apply, and keep
  the scope to one line and one rule.
- Never weaken the gate to pass: do not set rules to `off`/`warn`, narrow
  `include`, remove registry entries, edit token-file lists, or add broad
  suppressions as a way to make your change green. Config changes that reduce
  coverage need explicit human approval and a stated reason in the PR.

## Reporting evidence

Report the gate result as evidence, not as a claim:

- Exact command run, config and baseline used, and the commit or working-tree
  state it ran against.
- Finding counts before and after your change, by rule, for the files you
  touched and for the whole checked scope.
- Any new suppression or baseline change, with its reason and approver.
- What the gate cannot prove: visual quality, layout, contrast in rendered
  states, keyboard flow, and data correctness still need rendered preview and
  interaction checks. Say so instead of implying full verification.

If UIPact cannot run (no Node 20+, package unavailable, config missing), say
exactly that and mark the gate NOT VERIFIED. Do not substitute a grep, a
screenshot, or your own reading and call it the gate.

## Philosophy

Taste chooses, contract protects. Design decisions are explicit; drift is a defect. Hierarchy, colour, and focus carry semantics — never flatten, stack, or strip them for convenience. No template slop: if a choice was not made deliberately, make it deliberately or flag it. Evidence over vibes: report rule, file, and line for every claim.
