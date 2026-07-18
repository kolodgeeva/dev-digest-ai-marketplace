# Research: How to Properly Set Up a Claude Code Plugin Marketplace

> Collected 2026-07-17. Reference and checklist to re-verify once the `dev-digest-ai-marketplace` repository is set up.

## Sources

- [Create and distribute a plugin marketplace — Claude Code Docs (official)](https://code.claude.com/docs/en/plugin-marketplaces)
- [Your Claude Plugin Marketplace Needs More Than a Git Repo — The Cloud Codex](https://www.mpt.solutions/your-claude-plugin-marketplace-needs-more-than-a-git-repo/)
- [Claude Code Plugins: From Personal Setup to Org Standard — claudefa.st](https://claudefa.st/blog/tools/mcp-extensions/plugins-distribution)
- [Build Your Own Claude Code Marketplace — DEV Community](https://dev.to/nagell/build-your-own-claude-code-marketplace-scaffold-structure-and-auto-updates-4n3f)
- [Claude Code Plugin Marketplace: A Deep Dive](https://ice-ice-bear.github.io/posts/2026-04-03-claude-code-plugin-marketplace/)
- [Publishing a Plugin to the Claude Marketplace — systemprompt.io](https://systemprompt.io/guides/publish-plugin-claude-marketplace)
- [Plugin Marketplaces for Coding Agents: A Practical Guide — fbakkensen](https://fbakkensen.github.io/ai/devtools/development/2026/03/21/plugin-marketplaces-for-coding-agents.html)

---

## 1. Repository Structure

Minimal official structure:

```
my-marketplace/
├── .claude-plugin/
│   └── marketplace.json          # marketplace catalog — REQUIRED at repo root
└── plugins/
    └── my-plugin/
        ├── .claude-plugin/
        │   └── plugin.json       # plugin manifest — ONLY plugin.json goes here
        ├── skills/
        │   └── skill-name/SKILL.md
        ├── agents/
        │   └── agent-name.md
        ├── commands/
        │   └── command-name.md
        ├── hooks/
        │   └── hooks.json
        └── .mcp.json
```

**Critical nuance:** only `plugin.json` belongs inside `.claude-plugin/`. Everything else (skills, agents, hooks, commands) lives at the plugin root. If a component is placed inside `.claude-plugin/`, it silently fails to load — no error is raised.

`marketplace.json` must always live at `.claude-plugin/marketplace.json` at the root of the marketplace repository.

---

## 2. marketplace.json Schema

### Required fields

| Field | Type | Description |
|---|---|---|
| `name` | string | kebab-case, public identifier (`/plugin install x@name`). Each user can register only one marketplace per name — a second one with the same name replaces the first |
| `owner` | object | `{ name: string (required), email?: string }` |
| `plugins` | array | list of plugins |

**Reserved names** (cannot be used by third-party marketplaces): `claude-code-marketplace`, `claude-code-plugins`, `claude-plugins-official`, `claude-plugins-community`, `claude-community`, `anthropic-marketplace`, `anthropic-plugins`, `agent-skills`, `anthropic-agent-skills`, `knowledge-work-plugins`, `life-sciences`, `claude-for-legal`, `claude-for-financial-services`, `financial-services-plugins`, `first-party-plugins`, `healthcare`. Names that impersonate official ones (`official-claude-plugins`, `anthropic-plugins-v2`) are also blocked.

### Optional fields

| Field | Type | Description |
|---|---|---|
| `$schema` | string | JSON Schema URL for editor autocomplete |
| `description` | string | Short marketplace description |
| `version` | string | Marketplace manifest version |
| `metadata.pluginRoot` | string | Base directory for relative plugin paths (e.g. `"./plugins"`, so you can write `"source": "formatter"` instead of the full path) |
| `allowCrossMarketplaceDependenciesOn` | array | Other marketplaces this marketplace's plugins may depend on |
| `renames` | object | Map of old-name → new-name (or `null` if removed) — enables automatic migration for existing users |

### Example

```json
{
  "name": "company-tools",
  "owner": { "name": "DevTools Team", "email": "devtools@example.com" },
  "plugins": [
    {
      "name": "code-formatter",
      "source": "./plugins/formatter",
      "description": "Automatic code formatting on save",
      "version": "2.1.0",
      "author": { "name": "DevTools Team" }
    },
    {
      "name": "deployment-tools",
      "source": { "source": "github", "repo": "company/deploy-plugin" },
      "description": "Deployment automation tools"
    }
  ]
}
```

---

## 3. Plugin Entries in marketplace.json

### Required fields

| Field | Type | Description |
|---|---|---|
| `name` | string | kebab-case, public plugin identifier |
| `source` | string \| object | Where to fetch the plugin from |

### Useful optional fields

`displayName`, `description`, `version`, `author`, `homepage`, `repository`, `license` (SPDX, e.g. MIT, Apache-2.0), `keywords`, `category`, `tags`, `strict`, `relevance`, `defaultEnabled`.

Plus component configuration fields: `skills`, `commands`, `agents`, `hooks`, `mcpServers`, `lspServers` (custom paths, if the layout deviates from the standard structure).

### Minimum viable plugin.json (per claudefa.st)

`name`, `description`, `version`, `author`. `name` becomes the namespace prefix (`/plugin-name:skill-name`).

---

## 4. Plugin Source Types

| Source | Format | Fields | Notes |
|---|---|---|---|
| Relative path | `"./plugins/x"` | — | Must start with `./`, resolved relative to the marketplace root (not `.claude-plugin/`). `..` is not allowed |
| `github` | object | `repo`, `ref?`, `sha?` | `repo` in `owner/repo` format |
| `url` | object | `url`, `ref?`, `sha?` | Any git host (GitLab, Bitbucket, self-hosted) |
| `git-subdir` | object | `url`, `path`, `ref?`, `sha?` | Sparse clone — for monorepos, fetches only the needed subdirectory |
| `npm` | object | `package`, `version?`, `registry?` | Public or private npm registry |

When both `ref` and `sha` are set, `sha` takes priority (exact commit pin).

**Nuance:** relative paths only work when the marketplace is added as a git source or a local directory. If added via a direct URL to `marketplace.json`, only that file is downloaded and relative plugin paths break (`path not found`). For URL-based distribution, use GitHub/npm/git-URL sources instead.

---

## 5. Versioning

Version resolution order (first match wins):
1. `version` in the plugin's `plugin.json`
2. `version` in the marketplace entry
3. Git commit SHA of the plugin's source

### Three approaches (per claudefa.st)

1. **Explicit semver** (recommended for teams) — updates are delivered only when `version` changes.
2. **Commit-SHA versioning** (solo work only) — every commit is a new release; risky with multiple contributors.
3. **Catalog-level pinning** — the marketplace can override the manifest version via `sha`, enabling quick rollback.

**Warning from the official docs:** don't set `version` in both `plugin.json` and the marketplace entry — `plugin.json` always wins without a warning, and a stale manifest version can mask the one set in `marketplace.json`.

**For production, pin to `sha`, not `ref`.** Tags/branches can move, commits can't. This gives deterministic installs across an organization without accidental upgrades during a release freeze.

### Release channels (stable/latest)

Two separate marketplace configurations pointing at different `ref`s of the same plugin repo, distributed to different user groups via `extraKnownMarketplaces` in managed settings. Each channel must resolve to a different version (otherwise Claude Code treats them as identical and skips the update).

---

## 6. Hosting and Distribution

- **GitHub is the officially recommended option**: built-in version control, issue tracking, teams add it with `/plugin marketplace add owner/repo`.
- Any git host works (GitLab, Bitbucket, self-hosted) — added via full URL.
- **Private repositories:** manual installs use existing git credential helpers (HTTPS via `gh auth login` / Keychain, SSH via `ssh-agent`). Background auto-updates disable credential helpers for HTTPS by default, so either:
  - set `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE=1` (don't re-clone on a failed pull), or
  - configure a git URL rewrite with a token, scoped to the specific repo/org (not the whole host — otherwise it overrides credentials for all pushes).
- **Containers/CI:** `CLAUDE_CODE_PLUGIN_SEED_DIR` lets you pre-populate the plugin cache at image build time, without cloning at runtime. Critical for air-gapped environments.
- **Org-level restrictions:** `strictKnownMarketplaces` in managed settings controls which marketplaces users can add (empty array = full lockdown, list = allowlist). Paired with `extraKnownMarketplaces` for automatic registration of approved marketplaces without a manual `/plugin marketplace add`.

---

## 7. Validation and Testing

```bash
claude plugin validate .              # validate the whole marketplace
claude plugin validate ./plugins/x    # validate a specific plugin
claude --plugin-dir ./my-plugin       # run locally without installing
/reload-plugins                       # reload after edits
```

The validator checks: JSON schema, duplicate plugin names, path traversal (`..` in `source`), `plugin.json` consistency, YAML frontmatter of skills/agents/commands, and `hooks/hooks.json` correctness (a malformed `hooks.json` blocks the ENTIRE plugin from loading).

**Non-blocking warnings worth fixing before publishing:**
- `Marketplace has no plugins defined`
- `No marketplace description provided`
- `Plugin name "x" is not kebab-case` — technically accepted, but **the official marketplace sync rejects it**

Test cycle before distribution:
```
/plugin marketplace add ./my-marketplace
/plugin install my-plugin@my-plugins
```

---

## 8. Security and Governance (for a team/public marketplace)

Plugins run **fully trusted code** in the user's session — there is no sandboxing. Skills execute shell commands, MCP servers can install arbitrary binaries, hooks intercept every tool call.

### Key mechanisms

1. **Version pinning via commit SHA**, not tags — determinism at scale.
2. **`strictKnownMarketplaces`** — lock down which sources developers can add.
3. **`PreToolUse` hooks from day one** — even just logging. Retrofitting observability onto 50 already-installed plugins later is much worse than building it in from the start.
4. **Documented review process** before accepting the first submission: who reviews, what the acceptance/rejection criteria are. Otherwise you get "approval by loudest voice."
5. **Don't rely on static analysis alone** — it won't catch a plugin that generates malicious commands on the fly via an LLM call.
6. **Anthropic's official directory is curated, but not "audited for your security posture"**; community plugins have no review at all — don't roll them out org-wide based on install counts.

### Common organizational mistakes

- Skipping the manifest layer — using a private repo as a marketplace without a proper `marketplace.json` structure, which breaks at scale.
- Adopting public directories org-wide without adapting them to your own security context.
- Ignoring air-gapped/CI environments — missing `CLAUDE_CODE_PLUGIN_SEED_DIR` breaks CI pipelines.

---

## 9. Path from Personal Setup to Org Standard (per claudefa.st)

1. Build a personal harness locally in `.claude/`.
2. Package it as a plugin with a manifest and marketplace configuration.
3. Roll out to a single team (5–10 developers) for sprint-length validation.
4. Iterate on feedback — drop unused skills, sharpen vague descriptions, optimize hooks.
5. Standardize as the team baseline with a designated maintainer.

**Most common failure point** when moving from personal to team scale: the author treats their own conventions as universal. Behaviors need to be explicitly scoped to specific directories, with assumptions documented that won't transfer across repos.

### Common implementation mistakes

- **Hardcoded paths** — plugins are copied to `~/.claude/plugins/cache`, so absolute paths break for other users. Use `${CLAUDE_PLUGIN_ROOT}` (for plugin files) or `${CLAUDE_PLUGIN_DATA}` (for persistent data that survives updates).
- **Embedded secrets** — API keys in config files leak credentials. Reference env vars instead.
- **Namespace collisions** — a forgotten plugin prefix breaks skill lookup after install.
- **Silent discovery failures** — component files placed inside `.claude-plugin/` (other than `plugin.json`) don't load, with no error.

---

## 10. Pre-Publish Checklist

- [ ] `.claude-plugin/marketplace.json` at repo root, valid JSON, passes `claude plugin validate .`
- [ ] Marketplace `name` is kebab-case and not on the reserved list
- [ ] Every plugin has a unique `name` (kebab-case) and a valid `source`
- [ ] README.md explaining install/usage (repo root and/or each plugin)
- [ ] Versioning strategy chosen (semver vs commit-SHA) matched to number of contributors
- [ ] Production plugins pinned to `sha`, not `ref`
- [ ] LICENSE (SPDX identifier in `plugin.json`)
- [ ] No secrets/API keys in configs — env vars only
- [ ] No hardcoded absolute paths — `${CLAUDE_PLUGIN_ROOT}` / `${CLAUDE_PLUGIN_DATA}`
- [ ] Documented plugin review process, if team/public marketplace
- [ ] Consider a `PreToolUse` audit hook from the start
- [ ] `CLAUDE_CODE_PLUGIN_SEED_DIR` configured, if an air-gapped/CI scenario is needed
- [ ] Tested locally: `/plugin marketplace add ./path` → `/plugin install x@marketplace`

---

## 11. Setup Plan for This Repository

Concrete steps to scaffold `dev-digest-ai-marketplace` before adding real skills/plugins:

1. **Create the marketplace catalog** — `.claude-plugin/marketplace.json` at repo root with `name`, `owner`, and an empty `plugins: []` to start.
2. **Create the `plugins/` directory** — one subfolder per plugin, e.g. `plugins/<plugin-name>/`.
3. **Decide plugin grouping** — one plugin per skill vs. bundling related skills/agents/hooks into fewer plugins. Only bundle when components share versioning/distribution needs.
4. **Add the first plugin skeleton** as a template: `.claude-plugin/plugin.json` (`name`, `description`, `version`, `author`) + a `skills/` or `agents/` folder to prove the pattern end-to-end.
5. **Register the first plugin** in `marketplace.json` with `source: "./plugins/<name>"`.
6. **Add root `README.md`** — what this marketplace is, how to add it (`/plugin marketplace add <owner>/<repo>`), how to install a plugin.
7. **Pick a versioning strategy up front** (see Section 5) — likely explicit semver in each `plugin.json` given multiple contributors.
8. **Add `LICENSE`** if plugins will be shared beyond the immediate team.
9. **Validate and test locally**: `claude plugin validate .`, then `/plugin marketplace add ./` and `/plugin install <name>@<marketplace-name>`.
10. **Push to GitHub** and confirm `/plugin marketplace add <owner>/<repo>` works from a clean checkout.
11. Once the first plugin works end-to-end, revisit the [Pre-Publish Checklist](#10-pre-publish-checklist) before adding more plugins/skills.
