# architecture-review

A single read-only agent, `architecture-reviewer`, that checks **layering**, not bugs: onion
architecture on the backend, `lib → components → app` dependency direction on the frontend —
scoped strictly to the current diff. Depends on [`engineering-paved-path`](../engineering-paved-path/README.md)
(`^1.0.0`) for its `onion-architecture` and `frontend-architecture` rule sets.

Extracted and generalized from a production project's `.claude/agents/architecture-reviewer.md`.
The companion `architecture-reviewer-lite` A/B variant (used there for internal eval work) did
not come along — this plugin ships only the full agent.

## What's in this plugin

| Agent | Model | Tools | Role |
|---|---|---|---|
| [`architecture-reviewer`](agents/architecture-reviewer.md) | sonnet | Read, Grep, Glob, Bash, Skill | Read-only review of layering — onion (backend) and frontend dependency direction — scoped strictly to the current diff. Flags `CRITICAL`/`WARNING`/`SUGGESTION`; cites and recommends, never edits. |

## How to use it

Spawn `architecture-reviewer` after a change is made — "review the architecture", "is this in
the right layer?", "check the dependency direction" — or let `sdd-engineering`'s `run-plan`
skill spawn it automatically as part of its implement → review → verify loop.

Key behaviors to expect:

- **Diff-scoped only.** It flags lines in the current change (staged + unstaged + untracked
  vs `HEAD`) — never pre-existing debt outside the diff. A messy file you didn't touch stays
  out of scope.
- **Three-tier severity** — `CRITICAL` (blocks: inverted import direction, cross-module/route
  coupling, impure domain), `WARNING` (real issue, doesn't invert the layer graph),
  `SUGGESTION` (nice-to-have). Every finding cites a rule name and a verbatim `file:line` quote
  — never a paraphrase standing in for evidence.
- **Read-only, always.** No Edit/Write/Agent tools; it recommends a fix in prose, an
  implementer applies it.
- **Explicit gate verdict.** Every response ends with `Gate: PASS` or `Gate: FAIL` (FAIL only
  when at least one `CRITICAL` was found) — never left implicit from the finding count.

It checks bugs and correctness, and does not review UX or product behavior — pair it with
whatever general code-review tooling your project already has for those.

## Why this depends on engineering-paved-path

The actual layering *rules* — what counts as a violation, the folder conventions, the
severity thresholds — live in `engineering-paved-path`'s `onion-architecture` and
`frontend-architecture` skills, not duplicated here. This agent is the enforcement mechanism;
that plugin is the rulebook. Installing `architecture-review` without
`engineering-paved-path` leaves the agent unable to resolve its own skill references, so the
dependency is declared in `plugin.json` and pulled automatically.
