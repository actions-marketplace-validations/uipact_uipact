# Contributing to UIPact

Start with a review comment you had to repeat. A small example that demonstrates a miss, an incorrect warning or a confusing message is valuable on its own.

## Report a problem

Search [existing issues](https://github.com/uipact/uipact/issues) first. Use the [bug or rule form](https://github.com/uipact/uipact/issues/new/choose).
Give the Git tag or commit, Node version, working directory, command, minimal config, expected result and actual exit code.
Use synthetic files that reproduce the problem. Keep private source and credentials out of reports. See [SECURITY.md](SECURITY.md) for sensitive reports.

## Run the checks

Use Git, Node.js 20+ and npm. The project has no runtime dependencies and needs no install step for development.

```sh
git clone https://github.com/uipact/uipact.git
cd uipact
node --test test/rules.test.js
npm run verify
```

`npm run verify` runs the tests, checks this project, scans the Next.js, React and Vue examples and inspects the npm package.
The tests also pack and install the CLI offline in a temporary directory. CI checks the composite Action in a GitHub runner.

## A good first contribution

Take a reproducible false positive from the [issue tracker](https://github.com/uipact/uipact/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22).
If none is open, try a rule on your own code and report a real discrepancy. A useful small patch follows this sequence.

1. Add a minimal triggering example and an ordinary lookalike in [test/rules.test.js](test/rules.test.js). Prove the current behaviour first.
2. Make the narrowest change in [src/scan.js](src/scan.js). Run the focused test again and check the corrected case.
3. Update the [rule reference](docs/rules/README.md). Include any impact on config, warning budgets and existing baselines.
4. Run `npm run verify`. Describe any untested environment in the PR.

For CLI changes, test stdout, stderr and exit status in [test/cli.test.js](test/cli.test.js). For packaging or Action changes, see [test/distribution.test.js](test/distribution.test.js).
Discuss a new dependency or a broad rule change with maintainers before investing in it. Preserve the zero-runtime-dependency design.

## Submit a change

Use a topic branch. Keep changes focused, sign off each commit under the [Developer Certificate of Origin](https://developercertificate.org/)
with `git commit -s`, then open a PR with the before and after results. Only sign off changes you are entitled to contribute.
Follow the [code of conduct](CODE_OF_CONDUCT.md).

## How to triage

Prioritise unexpected file edits and checks that pass without scanning the intended files. Reproduce against the reported revision.
Reply with a reproduction, a precise request for missing information or a reason the rule should stay unchanged.
Mark a task `good first issue` only when its scope, fixture, likely files and pass criteria are clear.
Link fixes to the first release that contains them. See the [release checklist](docs/releasing.md).
