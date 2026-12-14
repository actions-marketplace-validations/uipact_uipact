# Comparison and standards

UIPact is not a design-taste skill. It is the enforcement layer that runs after
a design direction exists: a deterministic source gate (CLI + GitHub Action +
agent skill) that fails CI when agent-generated UI drifts from the project's
own design contract.

## Agent skill landscape (checked 2026-12-14)

| Skill | Purpose | Trigger | Advice or enforcement | CI/Action | Traction (public, dated) |
|---|---|---|---|---|---|
| Anthropic `frontend-design` | Aesthetic direction for new/reshaped UI; avoid templated defaults | Building/reshaping UI | Advice only (single SKILL.md, no code) | No | ~1.22M skills.sh installs (2026-12-07) |
| Impeccable (`pbakaus/impeccable`) | Design vocabulary: 24 commands (critique/audit/polish/…), anti-slop | Named command + target; edit hook | Advice + deterministic detector (63 rules, `npx impeccable detect`, JSON/GitHub output) | Detector runs headless in CI; no baseline ratchet or SARIF documented | ~465k installs (2026-12-07); ~105–126k stars |
| UI/UX Pro Max | Searchable design database: styles, palettes, font pairings, UX rules, stacks | Designing/building/reviewing interfaces | Advice via local search script; generates design system | No gate | ~496–503k installs; ~163k stars |
| shadcn skill (official) | Correct shadcn/ui component use with project context | shadcn projects (`components.json`) | Advice + allowed shadcn CLI commands | No gate | ~446k installs (2026-12-07); repo ~130k stars |
| Vercel `web-design-guidelines` | Review UI code vs Web Interface Guidelines (100+ rules) | Asked to review/audit UI | Advice: agent reads rules, reports `file:line` | No deterministic runner; findings depend on the model | ~667k installs reported 2026-09 |
| Awesome lists (awesome-frontend-skills, awesome-claude-design-skills, Claude Code Frontend Design Toolkit) | Curation/discovery | — | Index only | — | 64–227 entries |

Install/star figures are third-party snapshots (skills.sh via comparison
articles, GitHub API via trackers) and measure attention, not quality.

## Where UIPact differs

- **Contract, not taste.** Frontend-design, Impeccable, and UI/UX Pro Max help
  an agent choose a look. UIPact checks the result against *your* tokens,
  component registry, copy rules, focus/hierarchy rules, and financial-number
  provenance. It complements those skills; it does not replace them.
- **Deterministic enforcement.** Findings come from code, not a model review:
  same input, same result, exit code for CI, SARIF 2.1.0 for GitHub code
  scanning, baseline ratchet so legacy code can adopt without a big-bang fix.
- **Registry-aware.** Cloned registered components (UP004), local token
  redefinition (UP003), and undefined token references (UP007) are checked
  against the project's configured registry and token files — the drift class
  advice-only skills cannot block.
- **Copy- and provenance-aware.** Engineering labels in user copy (UP001) and
  financial numbers without source/as-of (UP006) have no equivalent in the
  skills above.
- **Skill discipline.** The bundled agent skill forbids weakening rules,
  config, or baselines to pass, and requires evidence reporting — the gate
  cannot be talked out of a finding.

## Honest gaps

- Rule count is small (16) next to Impeccable's detector (63) and Vercel's
  100+ guidelines. UIPact trades breadth for project-contract depth. Rules cover copy, tokens, registry clones, focus/hierarchy, identity, and provenance contracts.
- Source-level only: no rendered-page checks (contrast in state, layout,
  keyboard flow). Pair with axe-core, Playwright/Chromatic/Percy visual
  regression, and keyboard walkthroughs — the skill requires stating this
  limit in evidence reports.
- No design generation, palettes, or component knowledge. Pair with a taste
  skill and the shadcn skill.
- New project: no public traction yet. Claims above are about mechanism, not
  adoption.

## Adjacent tooling

- Atlaskit/MetaMask/Evil Martians design-token lint: strong token enforcement
  inside one ecosystem/stack. UIPact is stack-light and adds copy,
  registry-clone, focus, and financial-provenance rules.
- Stylelint: CSS correctness and architecture. UIPact scans component source
  and copy too.
- axe-core: rendered WCAG checks. UIPact is source-level and complements it.
- Chromatic/Percy/Playwright screenshots: pixel change with baselines. UIPact
  explains contract violations without a browser and ratchets legacy findings.
- SARIF 2.1.0 output integrates GitHub code scanning. WCAG 2.2 informs
  focus/contrast guidance. OpenSSF Scorecard/Best Practices inform repository
  governance. npm trusted publishing + provenance for releases.

Differentiation claim is narrow and testable: registry-aware + copy-aware +
provenance-aware source gate with baseline ratchet and SARIF, zero dependencies.
