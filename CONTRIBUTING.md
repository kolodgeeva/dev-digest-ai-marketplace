# Contributing

This repo is a Claude Code plugin marketplace: a `.claude-plugin/marketplace.json` catalog plus one directory per plugin under `plugins/`. See `MARKETPLACE-RESEARCH.md` for the background on how Claude Code marketplaces work, and `docs/PLUGIN-GUIDELINES.md` for the plugin layout contract.

## Adding a new plugin

1. Create `plugins/<plugin-name>/` following `docs/PLUGIN-GUIDELINES.md`.
2. Add `plugins/<plugin-name>/.claude-plugin/plugin.json` with `name`, `description`, `version` (start at `0.1.0`), and `author`.
3. Add the plugin's actual content (`skills/`, `agents/`, `commands/`, `hooks/`, `.mcp.json` — whatever it needs).
4. Register it in `.claude-plugin/marketplace.json`'s `plugins` array with a matching `name` and `source: "./plugins/<plugin-name>"`.
5. Add a per-plugin line to `CODEOWNERS` if someone other than the catch-all owner should own reviews for it.
6. Run the checks locally (see below) and open a PR using the template — fill out the checklist honestly, don't just check boxes.

## Changing an existing plugin

- Bump `version` with `node scripts/release.mjs bump <plugin-name> <patch|minor|major>` per `docs/RELEASES.md` — SemVer, and don't skip this even for small fixes.
- If the change adds a new hook, script, or external network call, call it out explicitly in the PR description so review can focus there (see `docs/SECURITY.md`).

## Local checks before opening a PR

```bash
node scripts/validate-marketplace.mjs
claude plugin validate .
claude --plugin-dir ./plugins/<plugin-name>
```

All three should pass. CI (`.github/workflows/validate.yml`) re-runs the structural linter and `claude plugin validate . --strict` on every PR and push to `main`. `--strict` turns warnings (missing description, non-kebab-case names, etc.) into hard failures — the bar for merged code is zero warnings, not just zero errors.

**Bootstrap note:** `--strict` also fails on an empty `plugins` array ("Marketplace has no plugins defined"). That's expected while this repo has no plugins yet — the initial skeleton was pushed straight to `main` rather than through a gated PR for this reason. Once the first plugin is registered, this stops being an issue and every future PR goes through the normal `--strict` gate.

**Required status check:** ask the repo owner to mark "Validate marketplace" as a required status check in the `main` branch protection rule, so a PR literally cannot merge without CI passing — a green check that isn't required to merge is just a suggestion.

## Review bar

Every PR needs one approval from the owner in `CODEOWNERS` for the paths it touches. Plugins that add hooks, MCP servers, or scripts get read line-by-line per `docs/SECURITY.md` — this is not optional, and "it passed CI" is not sufficient on its own for anything that executes code.

## What not to do

- Don't force-push or rewrite history on `main`.
- Don't commit secrets, even temporarily — rotate immediately if it happens.
- Don't set `version` in both `plugin.json` and the marketplace entry (see `docs/RELEASES.md` for why).
- Don't reference files outside a plugin's own directory with `../` paths.
