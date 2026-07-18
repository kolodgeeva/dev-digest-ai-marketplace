# Releases, Versioning, and Rollback

## SemVer

Every plugin sets an explicit `version` in `plugin.json` using SemVer (`MAJOR.MINOR.PATCH`):

- **MAJOR** — breaking change to a skill, command, agent, or hook's behavior/interface.
- **MINOR** — new functionality, backward compatible.
- **PATCH** — bug fix, no behavior change to existing interfaces.

Do not omit `version`. Omitting it makes every commit a new release, which is only safe for solo, actively-developed plugins — this marketplace expects multiple contributors, so pin explicitly.

Do not set `version` in both `plugin.json` and the marketplace entry in `marketplace.json`. `plugin.json` always wins silently, so a stale marketplace-level version can mask a real bump.

## Tags vs. commits

When a plugin `source` in `marketplace.json` needs to be pinned (e.g. a `github` or `url` source), pin to a commit `sha`, not a `ref` (branch/tag). Tags can be moved or deleted; commits can't. This is what gives deterministic installs across every contributor and CI run.

```json
{
  "name": "example-plugin",
  "source": {
    "source": "github",
    "repo": "acme-corp/example-plugin",
    "ref": "v1.2.0",
    "sha": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0"
  }
}
```

For plugins that live inside this repo (`source: "./plugins/<name>"`), the marketplace commit itself is the version boundary — a merge to `main` is the release.

## Tooling: `scripts/release.mjs`

Dependency-free Node CLI implementing this workflow. Don't hand-edit `version` fields or tags — use this so the "don't set version in two places" and "never reuse an old version string" rules above are enforced, not just documented.

```
node scripts/release.mjs bump <plugin-name> <patch|minor|major|X.Y.Z>
node scripts/release.mjs tag <plugin-name>
node scripts/release.mjs rollback <plugin-name> <target-version>
node scripts/release.mjs rollback-external <plugin-name> <commit-sha>
```

## Update flow

1. `node scripts/release.mjs bump <plugin-name> <patch|minor|major>` as part of the PR. This also warns if `marketplace.json` redundantly sets a `version` for the same plugin.
2. `scripts/validate-marketplace.mjs` (run in CI) flags a PR that changes plugin files without a version bump.
3. After merging to `main`, run `node scripts/release.mjs tag <plugin-name>` to create a local `<plugin-name>--v<version>` tag at the merge commit, then `git push origin <tag-name>` — this is the tag other plugins pin as a dependency. Pushing is a separate, explicit step; the script never pushes on its own.
4. The new version becomes available to anyone who runs `/plugin marketplace update`.

## Rollback

- **In-repo plugins** (`source: "./plugins/<name>"`): `node scripts/release.mjs rollback <plugin-name> <last-good-version>`. It requires that version's `<plugin-name>--v<version>` tag to exist, restores the plugin directory to exactly that tagged state (including removing files added since, which a plain `git checkout <tag> -- <path>` would silently leave behind), and bumps to a fresh PATCH version — it stages the change but does not commit, so it goes through review like any other change. This is a forward-going fix, not a history rewrite; never force-push or rewrite `main`.
- **Externally-sourced plugins** pinned by `sha`: `node scripts/release.mjs rollback-external <plugin-name> <known-good-sha>` points the marketplace entry's `sha` back to that commit. Also stages only — commit and PR as usual.

## Release channels (future)

If this marketplace ever needs a stable/latest split, use two marketplace manifests pointing at different `ref`s of the same plugin source, distributed to different groups via `extraKnownMarketplaces`. Not needed while everything lives in a single `plugins/` tree in this repo.
