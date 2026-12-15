# A second Button in a pull request

This is a source fixture. The shared package name is illustrative. Run from the UIPact checkout on a development revision.

```sh
node src/cli.js check examples/quickstart --config examples/quickstart/uipact.config.json
```

The checked-in file imports Button, so the command passes. To reproduce the problem without modifying the checkout, use a disposable directory.

```sh
demo=$(mktemp -d)
cp -R examples/quickstart/. "$demo/"
cp "$demo/Save.before.txt" "$demo/src/Save.tsx"
node src/cli.js check "$demo" --config "$demo/uipact.config.json"
```

Expect UP004 at `src/Save.tsx:1:8` and exit 1. Restore the import and run the same check.

```sh
cp examples/quickstart/src/Save.tsx "$demo/src/Save.tsx"
node src/cli.js check "$demo" --config "$demo/uipact.config.json"
```

Expect exit 0. [CI](../../.github/workflows/ci.yml) also exercises both outcomes through the composite Action.
