# Configuration

See `config-schema.json`. Key fields: `preset` (`recommended|strict|finance`), `include`, `exclude`, `tokenFiles`, `componentRegistry` (name → import source), `engineeringLabels`, `bannedClasses`, `pageSurfaces` (surfaces your project declares page-level, not overlays — UP013), `rules`, `baseline`, `maxWarnings`.

`renderedChecks.axe` (`enabled`, `urls`, `standard`) and `renderedChecks.visual` (`enabled`, `tool`, `urls`, `viewports`) declare the rendered companions to run beside the source gate. UIPact does not run a browser; your CI runs axe/Playwright/Chromatic with these settings, and the config keeps the pairing explicit and reviewable.

`uipact init --infer` drafts this config from existing token files and shared components. Review inferred values before committing.

Config is data, never code: UIPact does not execute project configuration.
