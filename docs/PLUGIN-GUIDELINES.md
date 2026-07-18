# Plugin Guidelines

Rules for any plugin submitted to this marketplace. See `MARKETPLACE-RESEARCH.md` at the repo root for the full background research this is distilled from.

## Directory layout

```
plugins/<plugin-name>/
├── .claude-plugin/
│   └── plugin.json       # ONLY plugin.json goes here — anything else silently fails to load
├── skills/                # optional
│   └── <skill-name>/SKILL.md
├── agents/                 # optional
├── commands/                # optional
├── hooks/
│   └── hooks.json          # optional
└── .mcp.json                # optional
```

`<plugin-name>` must be kebab-case (lowercase letters, digits, hyphens only) and match the `name` field in both `plugin.json` and the marketplace entry. Non-kebab-case names are rejected by the official marketplace sync even though Claude Code itself tolerates them.

## plugin.json — required fields

| Field | Type | Notes |
|---|---|---|
| `name` | string | kebab-case, matches directory name and marketplace entry |
| `description` | string | One sentence, shown in marketplace listings |
| `version` | string | SemVer (`MAJOR.MINOR.PATCH`) — see `RELEASES.md` |
| `author` | object | `{ name, email? }` |

## plugin.json — recommended fields

`license` (SPDX identifier, e.g. `MIT`), `homepage`, `repository`, `keywords`, `dependencies` (see below).

## Dependency requirements

- Plugins must not reference files outside their own directory (no `../`). Installed plugins are copied to a cache location; anything outside the plugin root won't be copied and will fail at runtime.
- Use `${CLAUDE_PLUGIN_ROOT}` in hook commands and MCP server configs to reference files within the plugin's own installation directory.
- Use `${CLAUDE_PLUGIN_DATA}` for state that must survive plugin updates.
- No embedded secrets or API keys in any config file. Reference environment variables instead.

### Declaring a dependency on another plugin

`dependencies` is a native `plugin.json` field — an **array of strings**, not an object map. Each entry is either a bare plugin name or `name@range` (SemVer range, e.g. `^1.0.0`):

```json
{
  "dependencies": ["engineering-paved-path@^1.0.0", "research-tools"]
}
```

`claude plugin validate` (including `--strict`) accepts both forms; prefer pinning a range so an incompatible major bump of the dependency doesn't silently break you. Use this whenever your plugin's agents/skills reference another plugin's skill by its namespaced name (`<plugin-name>:<skill-name>`) — see `sdd-engineering` and `architecture-review` for real examples, both of which depend on `engineering-paved-path` this way.

Cross-marketplace dependencies (a plugin whose `source` points outside this marketplace) must additionally be listed in `allowCrossMarketplaceDependenciesOn` in `marketplace.json`; an in-marketplace dependency (another `plugins/<name>` in this same repo) does not need that extra entry. Either way, call out the dependency explicitly in the PR description so review can check the target plugin actually ships what you're relying on.

## Before opening a PR

1. Run `node scripts/validate-marketplace.mjs` locally — it must pass.
2. Run `claude plugin validate ./plugins/<plugin-name>`.
3. Test the plugin locally: `claude --plugin-dir ./plugins/<plugin-name>`.
4. Fill out the PR template checklist.

See `SECURITY.md` for the permissions and review bar, and `RELEASES.md` for how versions and updates are handled after merge.

## How your plugin shows up on the catalog site

`scripts/build-site-data.mjs` builds the catalog for `site/` (see `docs/MARKETPLACE-SITE-SPEC.md`) from this directory layout:

- The plugin itself, each `skills/<name>/SKILL.md`, and each `agents/*.md` / `commands/*.md` file become their own catalog entry, using that file's frontmatter `description:` line and the body as the entry's documentation.
- `hooks/hooks.json`, if present, becomes a single `hook` entry per plugin (not one per matcher/hook) — there's no per-hook documentation convention, so keep the important behavior explained in the plugin's README.
- `mcpServers`, whether declared inline in `plugin.json` or in a sibling `.mcp.json` file, becomes one `mcp` entry per server key — again with no per-field description, so document server behavior in the README.
