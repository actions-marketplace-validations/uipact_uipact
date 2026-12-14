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
| UP009 | error | Icon/brand colour stripped (greyscale/recolour) | Restore semantic/scene colour or original artwork |
| UP010 | warn | Flattened hierarchy (all primary white) | Two semantic text levels + size/weight |
| UP011 | error | Hardcoded catalogue/fixture in product surface | Registry/data layer; fixtures in tests/stories |
| UP012 | error | Duplicate chip/list identity | Deduplicate by stable identity |
| UP013 | error | Full page surface as modal | Route to a page; modal for confirmations |
| UP014 | warn | Asset identity incomplete | Name + class/variant + connection/venue state |
| UP015 | error | Decorative/fabricated chart series | Real sourced series or hide chart |
| UP016 | error | Stacked focus indicators | Exactly one focus indicator |

Static analysis has limits: UIPact does not run your app, resolve runtime values, or judge taste. Pair it with axe-core for rendered accessibility, Playwright/Chromatic/Percy visual regression for pixel change, and a keyboard walkthrough. Source rules cannot prove rendered contrast, layout, or focus order.
