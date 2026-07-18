# dev-digest-ai-marketplace

A [Claude Code](https://code.claude.com) plugin marketplace: a catalog of plugins (skills, agents, commands, hooks, MCP servers) distributed through a single `marketplace.json`.

## Add this marketplace

```
/plugin marketplace add kolodgeeva/dev-digest-ai-marketplace
```

(or, for local testing before this is pushed: `/plugin marketplace add ./`)

## Install a plugin

```
/plugin install <plugin-name>@dev-digest-ai-marketplace
```

See what's available by browsing `plugins/` in this repo or via `/plugin marketplace list` after adding it.

## Repository layout

```
.claude-plugin/marketplace.json   # the catalog — lists every plugin and where to find it
plugins/<plugin-name>/            # one directory per plugin
docs/                             # contributor-facing guidelines
  PLUGIN-GUIDELINES.md              # plugin structure, manifest, dependency rules
  SECURITY.md                       # permissions, secrets policy, script review bar
  RELEASES.md                       # SemVer, tagging, update/rollback flow
scripts/
  validate-marketplace.mjs          # dependency-free structural linter, also run in CI
  release.mjs                       # bump/tag/rollback tooling — see docs/RELEASES.md
.github/workflows/validate.yml    # CI: linter + `claude plugin validate` on every PR
CONTRIBUTING.md                   # how to add or change a plugin
CODEOWNERS                        # review ownership
MARKETPLACE-RESEARCH.md           # background research this setup is based on
```

## Contributing

See `CONTRIBUTING.md`. Short version: read `docs/PLUGIN-GUIDELINES.md`, add your plugin under `plugins/`, register it in `marketplace.json`, run `node scripts/validate-marketplace.mjs` and `claude plugin validate .`, open a PR.
