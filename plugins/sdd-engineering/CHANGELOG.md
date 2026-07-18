# Changelog — sdd-engineering

All notable changes to this plugin are documented here. Versions follow SemVer — see the
marketplace's `docs/RELEASES.md` for the bump/tag/rollback process.

## [1.1.0] - 2026-07-18

### Added
- `run-plan` gains an optional `--retro` flag: runs `workflow-retro` itself as the run's last
  step instead of merely offering it. Backward compatible — omitting the flag keeps the old
  offer-only behavior.

## [1.0.0] - 2026-07-18

### Added
- Initial extraction from `kolodgeeva/dev-digest`'s `.claude/`: `spec-creator`,
  `implementation-planner`, `implementer`, `plan-verifier` agents; `run-plan` (renamed from
  `sdd`) and `workflow-retro` skills.
- Depends on `engineering-paved-path`, `research-tools`, `architecture-review` (all `^1.0.0`).

### Changed
- Generalized every agent/skill body: removed DevDigest-specific paths (`server/`, `client/`,
  `reviewer-core/`, `@devdigest/shared`), project name references, and hardcoded tooling
  assumptions (`pnpm` scripts, specific test/build commands) in favor of project-agnostic
  language.
- Trimmed each agent's `skills:` frontmatter to only what `engineering-paved-path` actually
  ships (React, Next.js, Fastify, onion-architecture, frontend-architecture,
  react-testing-library, security) — dropped `mermaid-diagram`, `zod`, `typescript-expert`,
  `drizzle-orm-patterns`, `postgresql-table-design`, which stay behind in the source project.
- `implementer`'s DevDigest-specific "UI wiring pre-flight" example (nav.ts, shell.json,
  editor tabs) generalized to the underlying lesson: registration-only frontend wiring is
  invisible to typecheck/unit tests and needs an explicit trace-and-mirror step.

### Not carried over
- Product specs, secrets, eval-result caches, and any other DevDigest-specific instructions
  or state.
- `evals/` (the eval harness and its cases) — deferred; this suite validates via
  `claude plugin validate` and manual `claude --plugin-dir` smoke-testing for now.
- A dedicated test-authoring agent (`test-writer` in the source project) — out of scope for
  this suite; `run-plan` calls out `[TEST-*]` plan tasks as "tests deferred" rather than
  silently completing them.
