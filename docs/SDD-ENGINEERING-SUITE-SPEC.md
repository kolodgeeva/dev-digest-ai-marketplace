# SDD Engineering Suite — Spec

Four plugins extracted from [`kolodgeeva/dev-digest`](https://github.com/kolodgeeva/dev-digest)'s
`.claude/` directory: one reusable dependency for shared engineering skills, two reusable
dependencies for single agents, and one umbrella plugin — **SDD Engineering** — that composes all
three into the Spec-Driven Development pipeline (spec → plan → implement → review → verify).

This is a spec for what gets built, not the build itself — see "Open questions" (§7) for the few
decisions still needing a call, and `docs/PLUGIN-GUIDELINES.md` / `docs/RELEASES.md` for the
marketplace conventions this plugs into.

## 1. The four plugins

| Plugin | Kind | Ships | Depends on |
|---|---|---|---|
| `engineering-paved-path` | dependency | React, Next.js, Fastify, architecture, and security skills | — |
| `research-tools` | dependency | `researcher` agent | — |
| `architecture-review` | dependency | `architecture-reviewer` agent | `engineering-paved-path` |
| `sdd-engineering` | umbrella | 4 agents, `run-plan` skill, `workflow-retro` skill, README, CHANGELOG | `engineering-paved-path`, `research-tools`, `architecture-review` |

```
engineering-paved-path ◄──────────┐
        ▲                         │
        │ (architecture skills)   │
        │                         │
architecture-review          research-tools
        ▲                         ▲
        └──────────┬──────────────┘
                    │
             sdd-engineering
```

`architecture-review`'s dependency on `engineering-paved-path` isn't in the original slide's
dependency-graph box, but it falls out of `architecture-reviewer`'s frontmatter (`skills:
onion-architecture, frontend-architecture`) — those two skills live in `engineering-paved-path`,
so the agent can't resolve them without it. **Confirmed** (§7, item 2) — declared in
`architecture-review`'s `plugin.json`.

All in-repo dependency ranges are `^1.0.0` — see §5.

## 2. `engineering-paved-path`

Pure skills dependency, no agents/commands/hooks. Ports 7 skills, unchanged in content, from
`dev-digest/.claude/skills/`:

| Skill | Source |
|---|---|
| `react-best-practices` | `skills/react-best-practices/` |
| `next-best-practices` | `skills/next-best-practices/` |
| `fastify-best-practices` | `skills/fastify-best-practices/` (incl. `rules/*.md`) |
| `onion-architecture` | `skills/onion-architecture/` |
| `frontend-architecture` | `skills/frontend-architecture/` |
| `react-testing-library` | `skills/react-testing-library/` |
| `security` | `skills/security/` |

Explicitly **out of scope** for this migration (stays DevDigest-only, per the source material's
"not portable" list): `drizzle-orm-patterns`, `postgresql-table-design`, `zod`,
`typescript-expert`, `mermaid-diagram`, `dependency-checker`, `engineering-insights`,
`pr-self-review`. These are either DB/stack-specific to DevDigest or reference DevDigest paths
directly. Consuming agents (§4) have their `skills:` frontmatter trimmed accordingly.

```
plugins/engineering-paved-path/
├── .claude-plugin/plugin.json
├── skills/
│   ├── react-best-practices/SKILL.md, examples.md
│   ├── next-best-practices/SKILL.md, *.md (13 reference files, ported as-is)
│   ├── fastify-best-practices/SKILL.md, rules/*.md (14 files)
│   ├── onion-architecture/SKILL.md, structure.md
│   ├── frontend-architecture/SKILL.md, structure.md, README.md
│   ├── react-testing-library/SKILL.md, README.md
│   └── security/SKILL.md, examples.md, checklists.md, references.md
└── README.md
```

## 3. `research-tools`

Single read-only agent, zero skill dependencies (`researcher.md` has no `skills:` frontmatter
today — it only uses `Read, Grep, Glob, Bash, WebSearch, WebFetch`).

```
plugins/research-tools/
├── .claude-plugin/plugin.json
├── agents/researcher.md      # ported verbatim; generalize "DevDigest" wording only
└── README.md
```

## 4. `architecture-review`

Single read-only agent. Ports `architecture-reviewer.md`, **not** `architecture-reviewer-lite.md`
(that variant exists solely for DevDigest's internal eval A/B and stays behind).

"Generalized" means two things change relative to the source file:

1. **Skill references become namespaced**: `skills: [onion-architecture, frontend-architecture]`
   in the frontmatter resolves to `engineering-paved-path:onion-architecture` and
   `engineering-paved-path:frontend-architecture`.
2. **The `reviewer-core/` purity section (§5 in the source file) is dropped** — that's a DevDigest
   package that won't exist in a consumer's repo. The onion-architecture and frontend-architecture
   sections (§4, §6) are stack-shaped but generic enough to travel (any Fastify-style
   routes→service→repository backend, any Next.js-style `lib→components→app` frontend); flag in
   §7 if that's not general enough.

```
plugins/architecture-review/
├── .claude-plugin/plugin.json
├── agents/architecture-reviewer.md
└── README.md
```

## 5. `sdd-engineering`

The umbrella plugin. Ports 4 agents, renames the `sdd` skill to `run-plan` (clearer name once it
sits next to `spec-creator`/`implementation-planner` rather than a repo where "SDD" already means
the whole methodology), and ports `workflow-retro` as-is.

| Component | Type | Source | Notes |
|---|---|---|---|
| `spec-creator` | agent | `agents/spec-creator.md` | skills trimmed to `security`, `onion-architecture`, `frontend-architecture` (drops `mermaid-diagram`, `zod` — out of scope, §2) |
| `implementation-planner` | agent | `agents/implementation-planner.md` | preload skills trimmed to `onion-architecture`, `frontend-architecture` (drops `mermaid-diagram`) |
| `implementer` | agent | `agents/implementer.md` | skills trimmed to `onion-architecture`, `fastify-best-practices`, `frontend-architecture`, `next-best-practices`, `react-best-practices`, `react-testing-library`, `security` (drops `drizzle-orm-patterns`, `postgresql-table-design`, `typescript-expert`, `zod`) |
| `plan-verifier` | agent | `agents/plan-verifier.md` | no skills; ported verbatim |
| `run-plan` | skill | `skills/sdd/SKILL.md` | renamed `sdd` → `run-plan`; drops the `test-writer` re-enable note (test-writer isn't part of this suite) |
| `workflow-retro` | skill | `skills/workflow-retro/SKILL.md` | ported as-is; still zero-LLM-call, still writes only under its own run-log directory |

All four agents' `skills:` frontmatter entries that point at `engineering-paved-path` skills use
the namespaced form, e.g.:

```yaml
skills:
  - engineering-paved-path:onion-architecture
  - engineering-paved-path:fastify-best-practices
  - engineering-paved-path:security
```

`architecture-reviewer` and `plan-verifier` aren't shipped inside `sdd-engineering` — they're
consumed from their own plugins (§3, §4) via the `dependencies` declared in `plugin.json` (below),
the same way `run-plan`'s workflow diagram calls out `architecture-reviewer` as an external step.

**Generalization pass** (applies to all 4 agents + `run-plan`): every hardcoded DevDigest path or
noun — `server/`, `client/`, `reviewer-core/`, `pnpm`, "DevDigest" — is replaced with either a
generic term ("the backend package", "the frontend package") or an explicit input the caller
supplies (e.g. `run-plan` asks for the branch/package-manager instead of assuming `pnpm`). Any
skill that ships a supporting script is invoked through `${CLAUDE_SKILL_DIR}`, not a hardcoded
`.claude/skills/<name>/scripts/...` path — moot for the 7 skills in `engineering-paved-path` today
(none carry scripts) but stated up front so a future skill addition doesn't regress it.

```
plugins/sdd-engineering/
├── .claude-plugin/plugin.json
├── agents/
│   ├── spec-creator.md
│   ├── implementation-planner.md
│   ├── implementer.md
│   └── plan-verifier.md
├── skills/
│   ├── run-plan/SKILL.md
│   └── workflow-retro/SKILL.md
├── README.md                   # how the pipeline fits together — required (§6)
└── CHANGELOG.md                # per-plugin version/release history — required (§6)
```

### README.md — required content

Walks the full loop as one picture, adapting `dev-digest/.claude/agents/README.md`'s pipeline
diagram and "Recommended run order" section to reference the external plugins by namespace:

```
research-tools:researcher ──(facts, prior art)──┐
                                                 ▼
  spec-creator ──> specs/<date>-<slug>.md ──┐  (user reviews → Status: approved)
                                            ▼
  implementation-planner ──> plans/<slug>.md ──> implementer ×N (parallel slices)
                                              │
              architecture-review:architecture-reviewer   ← layering only, read-only
                                              │
                                       plan-verifier   ← FINAL gate: spec→plan→code traceability
```

Plus: what `run-plan` automates of that loop (implement → review/fix-iterate → verify; spec and
plan creation stay manual, matching the source `sdd` skill's design), and when to run
`workflow-retro` (right after a `run-plan` run, to log agents/tokens/rounds for next time).

### CHANGELOG.md — required content

Keep-a-Changelog-style, scoped to this plugin only (distinct from the repo-wide
`docs/RELEASES.md`, which documents the marketplace's *process*, not any one plugin's history):

```markdown
# Changelog — sdd-engineering

## [1.0.0] - 2026-07-18
### Added
- Initial extraction from kolodgeeva/dev-digest: spec-creator, implementation-planner,
  implementer, plan-verifier agents; run-plan and workflow-retro skills.
- Depends on engineering-paved-path, research-tools, architecture-review (all ^1.0.0).
```

## 6. Registration

Four entries added to `.claude-plugin/marketplace.json`, each with its own `name`, `version`,
`owner`, `source` (`./plugins/<name>`), matching `docs/PLUGIN-GUIDELINES.md`. Example for the
umbrella plugin's `plugin.json`:

```json
{
  "name": "sdd-engineering",
  "description": "Spec-Driven Development pipeline: spec, plan, implement, verify.",
  "version": "1.0.0",
  "author": { "name": "Mariana Kolodzheieva", "email": "kolodgeeva@gmail.com" },
  "license": "MIT",
  "dependencies": [
    "engineering-paved-path@^1.0.0",
    "research-tools@^1.0.0",
    "architecture-review@^1.0.0"
  ]
}
```

`dependencies` is a **real, native `plugin.json` field** — confirmed empirically (`claude plugin
validate . --strict` against a scratch plugin), not documented in this repo's
`PLUGIN-GUIDELINES.md` yet. Two things differ from the first draft of this spec:

- It's an **array of strings**, not an object map — `claude plugin validate` rejects an object
  (`"expected array, received object"`).
- Both a bare name (`"engineering-paved-path"`) and a `name@range` form
  (`"engineering-paved-path@^1.0.0"`) pass validation, even under `--strict`. The CLI also ships
  `claude plugin prune|autoremove` ("Remove auto-installed dependencies that are no longer
  needed"), implying real dependency resolution/auto-install exists at the platform level —
  this is a native mechanism, not a marketplace-invented convention. `PLUGIN-GUIDELINES.md` should
  be updated to document it once this ships. Since all three dependencies live in this same
  marketplace, `allowCrossMarketplaceDependenciesOn` doesn't apply here.

Versioning: the three dependency plugins ship at `1.0.0`, not the usual `0.1.0` new-plugin start
(`CONTRIBUTING.md`) — they're extracted from code already running in production in `dev-digest`,
not new/experimental. Recommend `sdd-engineering` also starts at `1.0.0` for the same reason,
rather than `0.1.0`.

A commit (or tag, per `docs/RELEASES.md`) after registration fixes the catalog state that
`sdd-engineering`'s `^1.0.0` ranges pin against.

## 7. Open questions

1. ~~`plugin.json` `dependencies` field~~ — **resolved**: it's native, array-of-strings, both
   `"name"` and `"name@range"` validate (§6). Remaining follow-up (not blocking): extend
   `scripts/validate-marketplace.mjs` to cross-check each declared dependency resolves to a
   registered marketplace plugin whose version satisfies the range, and add the field to
   `docs/PLUGIN-GUIDELINES.md`.
2. ~~`architecture-review` → `engineering-paved-path` dependency~~ — **resolved: yes.**
   `architecture-reviewer.md` references `onion-architecture` and `frontend-architecture`, both
   of which live in `engineering-paved-path`. `architecture-review`'s `plugin.json` declares
   `"dependencies": ["engineering-paved-path@^1.0.0"]`, and the agent's skill references are
   namespaced (`engineering-paved-path:onion-architecture`, `engineering-paved-path:frontend-architecture`).
3. ~~Trimmed skill lists~~ — **resolved: keep the narrow scope.** `engineering-paved-path` ships
   exactly the 6 categories from §2 (React, Next.js, Fastify, architecture ×2, testing, security).
   `mermaid-diagram`, `zod`, `typescript-expert`, `drizzle-orm-patterns`, `postgresql-table-design`
   stay out of this suite entirely (DevDigest-only) — `spec-creator`, `implementation-planner`,
   and `implementer` have those entries removed from their `skills:` frontmatter, not just
   re-pointed.
4. ~~`evals/` subset~~ — **resolved: defer.** `sdd-engineering` v1 ships with no `evals/`
   directory. Agents/skills validate via `claude plugin validate` and manual
   `claude --plugin-dir` smoke-testing (§8) only; porting eval cases (or the harness) is future
   work once the suite is in use.
5. ~~READMEs for the 3 dependency plugins~~ — **resolved: yes, all four.** Every plugin
   (`engineering-paved-path`, `research-tools`, `architecture-review`, `sdd-engineering`) ships a
   README describing its capabilities and how to use it, adapted from the corresponding sections
   of `dev-digest/.claude/agents/README.md` and `dev-digest/.claude/skills/README.md` where that
   source material already exists. Only `sdd-engineering` requires a `CHANGELOG.md` (§5).
6. **Generalization now also covers agent bodies, not just skills**: every agent `.md` (not only
   skill `.md`) must be scrubbed of DevDigest-specific paths (`server/`, `client/`,
   `reviewer-core/`, `pnpm`, "DevDigest" as a proper noun) since agents are just as public/reusable
   as skills. Tracked per-file in the implementation pass — see the repo's `plugins/` tree once
   scaffolded.
