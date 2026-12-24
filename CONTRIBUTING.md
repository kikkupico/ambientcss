# Contributing

## Setup

```bash
git clone https://github.com/kikkupico/ambientcss.git
cd ambientcss
pnpm install
```

## Workflow

```bash
pnpm build           # build all packages
pnpm typecheck        # typecheck the workspace
pnpm test             # run the packages' tests
pnpm docs:dev         # run the documentation site locally
pnpm --filter demo dev # run the demo app locally
```

Before opening a PR, run the same checks CI runs:

```bash
pnpm release:check
```

## Changes to a published package

These are `@ambientcss/css`, `@ambientcss/components` and `@ambientcss/traced`. Any user-facing change to one needs
a [changeset](https://github.com/changesets/changesets):

```bash
pnpm changeset
```

Pick the affected package(s) and a bump type (`patch` for fixes, `minor` for
backward-compatible features, `major` for breaking changes), and commit the
generated file under `.changeset/` with your PR.

Changes to `packages/ambient-css/src/ambient.css` are checked against an API
baseline (`pnpm api:check`) — if you intentionally add or rename a public
class or custom property, update the baseline with `pnpm --filter
@ambientcss/css api:write` and include that in your PR.

After a change to a stylesheet, update the sizes the README and the demo quote:

```bash
pnpm build
pnpm sizes
```

`pnpm speed` times the CSS and the ray traced mode in Chrome and updates the
comparison in both places. It takes about a minute. Run it with nothing else going on.

## Publishing

Publishing is maintainer-run via Changesets; see [RELEASING.md](./RELEASING.md).

## License

By contributing, you agree your contributions will be licensed under this
repository's [MIT license](./LICENSE).
