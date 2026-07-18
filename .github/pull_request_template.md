## What does this PR change?

<!-- New plugin, update to an existing plugin, docs/tooling change, etc. -->

## Checklist

- [ ] Plugin directory follows `docs/PLUGIN-GUIDELINES.md` (only `plugin.json` inside `.claude-plugin/`)
- [ ] `name` is kebab-case and matches across `plugin.json` and the marketplace entry
- [ ] `version` bumped following `docs/RELEASES.md` (SemVer) if plugin files changed
- [ ] No secrets, API keys, or tokens committed — config uses env vars
- [ ] Every hook / script / MCP server command reviewed against `docs/SECURITY.md`
- [ ] `node scripts/validate-marketplace.mjs` passes locally
- [ ] `claude plugin validate .` passes locally
- [ ] Tested locally with `claude --plugin-dir ./plugins/<plugin-name>`
- [ ] README added/updated for the plugin, if applicable

## Notes for reviewers

<!-- Anything a reviewer should specifically look at, e.g. new permissions requested, new external endpoints contacted. -->
