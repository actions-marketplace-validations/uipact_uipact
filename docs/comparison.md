# When to use UIPact

Choose one repeated review problem. If an existing check already handles it well, keep that check.

| Need | Starting point |
|---|---|
| Disallow hex colours in CSS | [Stylelint color-no-hex](https://stylelint.io/user-guide/rules/color-no-hex/) |
| Resolve JavaScript declarations, scopes or import paths precisely | [ESLint custom rules](https://eslint.org/docs/latest/extend/custom-rules) using a parser appropriate to the source |
| Apply a custom stylesheet policy | [Stylelint plugins](https://stylelint.io/developer-guide/plugins/) |
| Check component names, internal copy, tokens and UI conventions together | UIPact with a small reviewed JSON config |
| Inspect accessibility on a running page | [axe-core](https://github.com/dequelabs/axe-core) and manual keyboard checks |
| Compare pixels and states | [Playwright screenshot assertions](https://playwright.dev/docs/test-snapshots) or a visual regression service |

## Where UIPact earns its place

A coding agent creates a second Button in a view and pastes a placeholder label. Register the component, set the copy policy and check the PR.
The reviewer can see file, line and rule ID together. A reviewed baseline lets a team introduce checks while it still has legacy findings.

UIPact scans text with heuristics. It works without a project build, browser or model call. It does not know which branches execute,
which element actually renders, or whether data is true. Parser-aware custom rules can be more precise. Design skills can guide
an agent on visual choices. Use rendered checks for actual layout, contrast and interactions.

[Run the example](../examples/quickstart) · [Adopt incrementally](adoption.md) · [Review rule limitations](rules/README.md)
