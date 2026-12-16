# Security policy

The latest stable release is supported for security fixes. Include the exact tag or commit if the behaviour affects a development revision.

## Report privately

Use [GitHub private vulnerability reporting](https://github.com/uipact/uipact/security/advisories/new) if the **Report a vulnerability** button is available on the [Security page](https://github.com/uipact/uipact/security).
If it is unavailable, open a public issue with only the title **Private reporting channel requested** and ask a maintainer to enable a private route.
Keep the vulnerability, its impact and any reproduction private until a channel is available.

Include the revision, Node and runner versions, an isolated example using synthetic data, expected behaviour and observed impact.
Do not send tokens, private repositories, production data or full CI logs. Coordinate disclosure with the maintainer handling the report.

## Scope and safe use

- The scanner reads local files and JSON configuration. Unintended edits, data exposure through reports, package integrity and Action behaviour are in scope.
- Use reviewed revisions and read-only workflow permissions for checks. Review changes to config, exclusions and baselines alongside source changes.
- Run `fix --dry-run` on a development checkout before any write. Inspect the diff and keep a recoverable copy of the original files.
- Treat source snippets, paths, reports and baselines as project data. Check who can read build logs and artifacts before publishing them.

Ordinary rule false positives and documentation problems belong in the [issue tracker](https://github.com/uipact/uipact/issues/new/choose).
