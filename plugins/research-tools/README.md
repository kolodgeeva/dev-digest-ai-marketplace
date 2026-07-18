# research-tools

A single read-only research agent: `researcher`. No skills, no commands, no hooks — just an
agent you can spawn (directly, or from another agent via the `Agent` tool) whenever a task
needs facts gathered before anything gets written.

Extracted and generalized from a production project's `.claude/agents/researcher.md` — see
that file's own description for its exact contract.

## What's in this plugin

| Agent | Model | Tools | Role |
|---|---|---|---|
| [`researcher`](agents/researcher.md) | sonnet | Read, Grep, Glob, Bash, WebSearch, WebFetch | Read-only investigator — finds facts in the codebase **and** on the web, returns a structured, source-cited report. Never edits. |

## How to use it

Spawn `researcher` (via the `Agent`/Task tool, or by asking directly) for "find out…",
"research…", "where in the code…", "is there prior art for…" — anything that needs an answer
grounded in what's actually in the repo or on the web, not a guess. From another plugin's
agent, spawn it by its namespaced name, `research-tools:researcher`.

Key behaviors to expect:

- **Interviews first when the ask is vague.** A broad or ambiguous request gets 2–4 scoping
  questions back before any searching starts — it won't quietly guess what you meant.
- **Says so when it finds nothing.** The report always has a "Gaps" section, even on a full
  match, and every claim is either backed by a citation (`path/file.ts:line` or a fetched URL)
  or it isn't in the report at all.
- **One bounded pass, no delegation.** It doesn't spawn its own sub-agents or run a long
  multi-stage research loop — it's a fast, single investigator, not a project.
- **Never edits, runs, or changes anything.** No Edit/Write/Agent tools by design; Bash is
  read-only inspection only.

This is exactly why `sdd-engineering`'s `spec-creator` depends on this plugin: when a spec
needs prior art or an unclear codebase corner explained, it delegates here rather than
guessing, and stays the sole author of the spec itself.

## Why this is its own plugin

Read-only research is useful far beyond SDD — code review, incident triage, "what does this
even do" onboarding questions. Shipping it standalone means any plugin (or you, directly) can
depend on it without pulling in the rest of the SDD pipeline.
