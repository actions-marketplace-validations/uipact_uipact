# Rules

| Rule | Severity | What it reports | Fix |
|---|---|---|---|
| UP001 | error | Engineering labels in user copy | Use user language or remove internal state |
| UP002 | error | Raw colour literals | Use semantic tokens |
| UP003 | error | Local token definitions | Move to configured token files |
| UP004 | error | Cloned registered components | Import from registry |
| UP005 | error | Focus/hierarchy violations | One visible focus indicator; semantic hierarchy |
| UP006 | error | Financial numbers without provenance | Add source + as-of, or honest unavailable state |
| UP007 | error | Undefined tokens | Define or correct token |
| UP008 | warn | Arbitrary values | Use named scale steps |

Static analysis has limits: UIPact does not run your app, resolve runtime values, or judge taste. Pair it with axe-core for rendered accessibility and visual regression for pixel change.
