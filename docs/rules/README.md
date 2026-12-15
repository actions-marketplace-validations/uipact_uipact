# Source check reference

These examples describe the development branch with the recommended preset.
Warnings fail when the budget is zero. [Compare presets and the released version](../configuration.md#severity-and-exit-codes).
Each row has a [positive and negative test](../../test/rules.test.js).

| ID | Level | Example that triggers the check | What to do |
|---|---|---|---|
| UP001 | error | `<p>Sample data</p>` | Use clear user-facing copy or isolate an intentional tutorial example. |
| UP002 | error | `color: #f00` outside a token file | Reference a semantic colour variable. |
| UP003 | error | `--action: red` in a component stylesheet | Define it in a configured token file. |
| UP004 | error | `function Button() {}` when Button is registered | Import the shared component, or identify its canonical implementation. |
| UP005 | error | `outline-none` without a replacement indicator | Restore focus visibility and verify with a keyboard. |
| UP006 | warn | `<p>Price $42</p>` with no provenance marker | Show the real source and observation time, or show the unavailable state. |
| UP007 | error | `var(--missing)` when a different token is defined | Correct the reference or configure the right token source. |
| UP008 | warn | `text-[15px]` | Use a named scale step. |
| UP009 | error | `<img className="logo grayscale">` | Check that identity colours are preserved. |
| UP010 | warn | Four `text-white` occurrences with no secondary marker | Restore meaningful text levels. |
| UP011 | error | `import { data } from './fixtures/data'` | Fetch production data and keep fixtures in tests. |
| UP012 | error | Two `<Chip id="a"/>` occurrences | Check identity and use stable distinct keys where required. |
| UP013 | error | `<Dialog><Account/></Dialog>` when Account is declared page-level | Route to the page or review the declared policy. |
| UP014 | warn | `{item.value}` without type or state context | Add enough identifying context for users. |
| UP015 | error | `<Chart data={[1, 2]} />` or a chart with random input | Supply a sourced series or hide the chart. |
| UP016 | error | `focus-visible:border focus-visible:ring-2` | Keep a single clear indicator and test actual focus. |

## Where a human must decide

- **Copy and identity.** Source matching does not resolve the DOM or data flow. Internal variables, repeated IDs in disjoint views and quoted examples may be legitimate.
- **Components.** UP004 compares declaration names with configured names. A renamed clone can escape detection. A matching name can refer to a different component.
- **Tokens.** UP007 needs at least one definition. CSS imports, runtime variables and file exclusions affect coverage.
- **Provenance.** UP006 looks for selected monetary words and literals on the same line and source or timestamp markers in the file. UP015 recognises specific hard-coded patterns. Neither authenticates values.
- **Rendering.** Responsive layouts, actual contrast, accessible names, focus order and keyboard flow need separate checks.

For a false positive, include the version, config and smallest redacted file in a [bug report](https://github.com/uipact/uipact/issues/new/choose).
See [how to document an exception](../adoption.md#2-review-existing-findings).
