# Releasing `@ambientcss/*` to npm

## Recommended Versioning Flow (Changesets)

This repo uses Changesets for semantic versioning in a monorepo.

- Add a changeset for every user-facing change.
- GitHub Action creates/updates a "version packages" PR.
- Merging that PR triggers publish to npm automatically.

### Create a changeset

```bash
pnpm changeset
```

Select affected package(s) and bump type:

- `patch` = fixes
- `minor` = backward-compatible features
- `major` = breaking changes

## One-time setup

```bash
npm login
npm whoami
```

For GitHub Actions publishing, configure npm Trusted Publishing for each package:

- `@ambientcss/css`
- `@ambientcss/components`
- `@ambientcss/traced`

Trusted Publisher settings:

- Provider: GitHub Actions
- Repository: `kikkupico/ambientcss`
- Workflow file: `.github/workflows/changesets.yml`

Ensure GitHub Actions workflows are enabled:

- `.github/workflows/changesets.yml`
- `.github/workflows/publish-npm.yml`

## Preflight checks

```bash
pnpm release:check
pnpm release:pack
```

This validates build/typecheck/docs and produces tarballs in `.artifacts/`.

## Versioning from local machine (manual fallback)

Apply queued changesets into package versions/changelogs:

```bash
pnpm version-packages
```

Then commit those version changes.

## Publish from local machine (manual fallback)

Publish with `latest` tag:

```bash
pnpm release:publish
```

Publish with `next` tag:

```bash
pnpm release:publish:next
```

## Publish from GitHub Actions

Primary automated flow:

1. Merge PRs that include `.changeset/*.md`
2. Action `changesets.yml` creates/updates a version PR
3. Merge version PR
4. Action publishes packages with `latest` tag

Implementation detail: CI publish uses `npm publish` (via `scripts/publish-trusted.mjs`, invoked by `pnpm release:changeset:publish`, which first runs `pnpm release:publish:preflight`) to be compatible with npm Trusted Publishing. Release preflight validates publishable packages only (`@ambientcss/css`, `@ambientcss/components` and `@ambientcss/traced`) and does not build docs/demo.

Manual workflow (still available):

- `.github/workflows/publish-npm.yml`
- Run manually (`workflow_dispatch`)
- `dry_run=true` to verify without publishing
- `dry_run=false` to publish
- `tag` can be `latest`, `next`, `beta`, etc.
- Publishes with `pnpm publish` rather than `npm publish`, and the npm Trusted Publisher above is registered against `changesets.yml` only — a non-dry-run run of this workflow may not authenticate as-is. Extend the Trusted Publisher config to this workflow file (or add an `NPM_TOKEN` secret) before relying on it for a real publish.

No `NPM_TOKEN` secret is required when Trusted Publishing is configured correctly for the primary `changesets.yml` flow.

## Verify on npm

```bash
npm view @ambientcss/css version
npm view @ambientcss/components version
npm view @ambientcss/traced version
```
