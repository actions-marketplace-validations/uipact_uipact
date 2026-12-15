# Add UIPact to an existing codebase

Start with one review comment that keeps coming back. Pick a real component registry, copy policy or token file.
Check whether your existing linters already catch it. The [quick start](../README.md#try-it-locally) uses the published v0.1.0 CLI.
For the corrections described below, use a reviewed development revision consistently in both environments.

## 1. Establish scope

Keep the UIPact checkout separate from the product checkout. Run the following in the product root, with the tool in `../tool`.
Create `uipact.config.json` using the [example](../README.md#add-to-a-pull-request). Use a directory you have inspected.
In a monorepo, prefer one config per package and scan that package root.

```sh
node ../tool/src/cli.js check . --config uipact.config.json --format json --output findings.json
```

A policy failure exits 1 even when the report was saved. Review findings locally before sharing.
In development builds, check `summary.files`, `summary.config` and the warning budget. With any version, introduce a known violation in a temporary copy to verify coverage.
The [framework examples](../examples) are source fixtures. They do not need a bundler.

## 2. Review existing findings

Classify each finding as a fix, an intended exception, a false positive or accepted legacy debt.
Prefer a small first scope and resolve what you can before snapshotting. Review any proposed suppression.

```tsx
// uipact-disable-next-line UP001 -- This help article explains the exact “Sample data” menu item.
export const help = <p>Choose Sample data to explore the tutorial.</p>
```

A directive applies to the next line and one rule. Without a reason, a matching violation stays active.
A repeated false positive deserves a [small public fixture](https://github.com/uipact/uipact/issues/new/choose) with private details removed.

## 3. Create and ratchet a reviewed baseline

The snapshot command records every current finding in scope. Use it once after review. It can replace the output file.

```sh
node ../tool/src/cli.js baseline . --config uipact.config.json --output .uipact-baseline.json
node ../tool/src/cli.js check . --config uipact.config.json --baseline .uipact-baseline.json
```

Commit the reviewed baseline. Add `baseline: .uipact-baseline.json` under `with` in the [Action example](../README.md#add-to-a-pull-request).
Keep the same root and tool revision locally and in CI. On v0.1.0 a repeated identical finding can hide behind one fingerprint.
The development version counts occurrences and provides this additional command.

```sh
node ../tool/src/cli.js baseline-diff . --config uipact.config.json --baseline .uipact-baseline.json
```

If one saved line appears twice, expect one remaining and one new occurrence. A moved, unchanged line in the same file can still match.
Review removed fingerprints before committing a smaller baseline. Checking does not rewrite it.
A rename, changed snippet or a rule update can change fingerprints. Avoid regenerating a baseline automatically in CI.

## 4. Decide whether to require the check

Run the job as an optional check first. A policy failure still returns 1, so a reviewer can see it.
Review misses and false positives before requiring the job in your branch rules.
Compare one real change with and without UIPact. If it adds little signal, adjust the policy or remove the redundant check.
Render the UI and inspect keyboard behaviour separately.

## If the result surprises you

| Symptom | First check |
|---|---|
| Local and CI disagree | Compare tool SHA, root, config path, preset, baseline and warning budget. |
| Nothing scanned | Check that include patterns are relative to the scan root. `src/**/*.tsx` will not match `app/page.tsx`. |
| Token reference looks wrong | Check file exclusions and token definitions. UP007 needs at least one discovered token. |
| Unexpected UP004 | Check `componentFiles` for the canonical source on development builds. |
| A warning fails CI | The default budget is zero. See [severity](configuration.md#severity-and-exit-codes). |
| PR comment missing | The CLI emits Markdown. Posting is a separate, permissioned step. |
