# Release checklist

Ship a release when there is a user-visible improvement or correction to deliver. Keep unreleased changes in the [changelog](../CHANGELOG.md).

## Before tagging

1. Pick a reviewed commit. Compare it with the last release and identify changes to defaults, exit codes, fingerprints, supported runtimes or fixes. Include migration steps.
2. Set the intended version in `package.json` in a reviewed change. Keep the CLI version and release notes consistent. Run the checks below in a clean checkout.
3. Inspect the packed file list for the CLI entrypoint, source modules, schema, examples, docs and licence. Exclude credentials, local reports and generated baselines.
4. Check the GitHub Actions results on that exact commit. Require the Node matrix and the composite Action to pass, including the expected UP004 failure. Review CodeQL results.
5. Reproduce the [quick start](../examples/quickstart) from a separate consumer directory. Verify the error, line, status 1 and a pass after correction. Also verify an invalid config returns 2.

```sh
git status --short
git rev-parse HEAD
node src/cli.js --version
npm run verify
npm pack --dry-run --json
```

## Publish and verify

- Create a new immutable version tag on the tested commit. Preserve earlier tags. List supported commands, behaviour changes, migration risks and a link to the comparison in the release notes.
- Check the Marketplace listing against the tag. Test an external workflow pinned to the full release SHA, then update the README pins and version comparison.
- Treat npm publication as a separate decision. Verify package ownership, access, the release environment and provenance first. After publication, install the exact registry version in a fresh directory and repeat the consumer check before recommending an npm command.
- Record the commit, CI links, release URL and distribution channels actually tested. If a release has a regression, advise users how to pin the previous version, document the issue and prepare a new patch release.
