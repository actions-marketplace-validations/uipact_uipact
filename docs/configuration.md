# Configuration

See `config-schema.json`. Key fields: `preset` (`recommended|strict|finance`), `include`, `exclude`, `tokenFiles`, `componentRegistry` (name → import source), `engineeringLabels`, `bannedClasses`, `pageSurfaces` (surfaces your project declares page-level, not overlays — UP013), `rules`, `baseline`, `maxWarnings`.

Config is data, never code: UIPact does not execute project configuration.
