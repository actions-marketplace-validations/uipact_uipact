# UIPact · Catch design system drift in pull requests

Already have a shared Button? UIPact flags a local copy and tells the author what to import.
It also checks UI source for hard-coded colours, internal labels and lost focus styles, whether a person or a coding agent wrote the change.

[![CI](https://github.com/uipact/uipact/actions/workflows/ci.yml/badge.svg)](https://github.com/uipact/uipact/actions/workflows/ci.yml)
[GitHub Action](https://github.com/marketplace/actions/uipact) · [CLI](#try-it-locally) · [16 rules](docs/rules/README.md) · Node.js 20+ · Zero runtime npm dependencies

```diff
- export function Button() { return <button>Save</button> }
+ import { Button } from '@acme/ui'
+ export function Save() { return <Button>Save</Button> }
```

Register `Button` in `uipact.config.json` and the first line gets this diagnostic.

```text
src/Save.tsx:1:8 error UP004 Button is registered from @acme/ui; import it instead of cloning it.
```

The import passes this check. [UP004](docs/rules/README.md) matches local declarations by name.
It cannot establish visual equivalence or verify the origin of every import.

**[Try a failing check](#try-it-locally)** · **[Add to a PR](#add-to-a-pull-request)** · **[Start with existing debt](docs/adoption.md)**

## Try it locally

Run in a fresh directory with Git and Node.js 20+. This example uses [v0.1.0](https://github.com/uipact/uipact/releases/tag/v0.1.0).
The sample package name stands for your component library. No build or package installation is needed.

```sh
git clone --depth 1 --branch v0.1.0 https://github.com/uipact/uipact.git tool
mkdir -p demo/src
cd demo
printf '%s\n' '{"componentRegistry":{"Button":"@acme/ui"}}' > uipact.config.json
printf '%s\n' 'export function Button() { return <button>Save</button> }' > src/Save.tsx
node ../tool/src/cli.js check . --config uipact.config.json
```

Expect UP004 and exit 1. Stay in `demo` and replace the local declaration.

```sh
printf '%s\n' "import { Button } from '@acme/ui'" 'export function Save() { return <Button>Save</Button> }' > src/Save.tsx
node ../tool/src/cli.js check . --config uipact.config.json
```

Expect PASS and exit 0. [Terminal output](assets/terminal-demo.svg) · [The same exercise as files](examples/quickstart) · [React](examples/react) · [Vue](examples/vue) · [Next.js](examples/nextjs)

## Add to a pull request

Commit `uipact.config.json` in your project root. Adapt the paths and library name to your code.

```json
{
  "preset": "recommended",
  "include": ["src/**/*.{tsx,jsx,vue,css}"],
  "tokenFiles": ["src/**/tokens.css"],
  "componentRegistry": { "Button": "@acme/ui" }
}
```

Save as `.github/workflows/uipact.yml`.

```yaml
name: UIPact
on: [pull_request]
permissions:
  contents: read

jobs:
  design-contract:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: uipact/uipact@c3c0b3e5b9789a78e41f9c7cd7ce43d1c96ffa0b # v0.1.0
        with:
          path: .
          config: uipact.config.json
          format: github
```

Check the first run on a known violation before making `design-contract` a required status check.
A failing job blocks a merge only if your branch rules require it. Use static, reviewed inputs with v0.1.0.
Both the CLI and Action scan locally. Installing a tool or setting up Node in Actions may require network access.

## Which version am I running?

| Behaviour | [Released v0.1.0](https://github.com/uipact/uipact/tree/v0.1.0) | Development branch |
|---|---|---|
| Project configuration | Pass `--config` explicitly | Explicit path wins, then scan directory, then defaults |
| Missing matches | Can pass with zero files | Diagnostic and exit 2 |
| Existing debt | Matches fingerprint membership | Counts each occurrence separately |
| UP006 in recommended | Error | Warning, still fails with the default budget of 0 |
| `init` | Can replace a config in the working directory | Refuses overwrite, optional `--infer` |
| Fix preview, baseline diff, PR Markdown | Unavailable | [CLI reference](docs/configuration.md) |

Use the tagged GitHub source or Action for the release. The development branch is unreleased.
For a tested development build, run `npm run verify` in a checkout and record `git rev-parse HEAD`.
See the [changelog](CHANGELOG.md) for migration details.

## Choose what to check

| Repeated review comment | Rules to start with |
|---|---|
| “This label belongs in a fixture.” | UP001, UP011 |
| “Use our tokens, scale and shared component.” | UP002–UP004, UP007–UP008 |
| “Keep a single visible focus indicator and preserve hierarchy.” | UP005, UP009–UP010, UP016 |
| “What is this value, where did it come from, and which item is it for?” | UP006, UP012, UP014–UP015 |
| “This screen belongs on a page.” | UP013 |

[Rule examples and exceptions](docs/rules/README.md) · [Presets, severity and reports](docs/configuration.md) · [How it fits with existing tools](docs/comparison.md)

## Limits and feedback

Source heuristics can miss runtime values and flag valid code. Verify data accuracy, keyboard behaviour,
rendered contrast and layout separately.

[Design review illustration](assets/before-after-v4.svg) shows a manual redesign. UIPact reports source findings.

Have a false positive? [Report a minimal reproduction](https://github.com/uipact/uipact/issues/new/choose)
with your version, the command and a redacted fixture. For sensitive reports, follow the [security policy](SECURITY.md).

[Contributor guide](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Agent instructions](skills/uipact/SKILL.md) · [Apache-2.0](LICENSE)

*Taste chooses. Contract protects.*
