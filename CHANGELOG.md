# Changelog

## Unreleased · 0.2.0 development

### Migration

- A project config in the scan directory is now discovered automatically. Explicit `--config` still wins. Check the source and file count on stderr.
- Zero matches, unknown rules, invalid options and missing or malformed requested baselines now exit 2. Check any scripts that assumed an empty scan passed.
- v1 baseline files remain readable. A single saved fingerprint now excuses only one occurrence. Review newly exposed duplicates before rollout.
- UP006 defaults to warn in recommended and strict, and error in finance. The warning budget remains zero by default. Reports and exit status use the same budget.
- Tests, stories and fixtures are excluded by default. Review custom exclusions and check the actual count. New token, icon and arbitrary-value matching can change findings.
- Development commands include `init --infer`, `fix --dry-run`, `baseline-diff` and `--format pr-comment`. No npm release is implied.

### Changes

- Detect hard-coded numeric chart series in JSX such as `<Chart data={[1, 2]} />` (UP015).
- Preserve unrelated source bytes during targeted fixes. Respect suppressions, baselines and disabled rules. Refuse to overwrite existing configs.
- Report scan scope, preserve long output and locate GitHub annotations relative to the workspace.
- Add framework controls, all-rule fixture pairs, an offline packed CLI check and a composite Action integration test.
- Add an onboarding example and guidance for rendered checks. The source scanner does not run a browser.

## [0.1.0](https://github.com/uipact/uipact/releases/tag/v0.1.0) · 2026-12-14

The first CLI and GitHub Action include 16 rules, three presets, baseline filtering and text, GitHub, JSON and SARIF output.

**Correction, 2026-12-15.** The original notes listed eight rules. The [tagged source](https://github.com/uipact/uipact/blob/v0.1.0/src/index.js)
contains UP001–UP016. The original tag is unchanged. Pass `--config` explicitly, use `init` only in a fresh directory, and review repeated identical findings manually.
