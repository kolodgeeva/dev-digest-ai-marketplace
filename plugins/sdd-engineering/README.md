# sdd-engineering

Spec-Driven Development (SDD): a pipeline of four agents plus two workflow skills that take a
feature from idea to verified, traceable code. Depends on three other plugins in this
marketplace — [`engineering-paved-path`](../engineering-paved-path/README.md),
[`research-tools`](../research-tools/README.md), and
[`architecture-review`](../architecture-review/README.md) (all `^1.0.0`) — rather than
vendoring their skills/agents.

Extracted and generalized from a production project's `.claude/agents/` and `.claude/skills/`.

## What's in this plugin

| Component | Type | Model | Role |
|---|---|---|---|
| [`spec-creator`](agents/spec-creator.md) | agent | opus | Authors the **specification** — the requirements doc, before any plan or code. Interviews the user, hunts for gaps/edge cases/cross-module seams/UX issues, writes EARS acceptance criteria. Writes only under top-level `specs/`. |
| [`implementation-planner`](agents/implementation-planner.md) | agent | opus | Turns an already-written spec into a structured **Implementation Plan** — module-aware, assigns skills per task, asks multi-agent vs single-agent up front. Writes only `.claude/plans/<slug>.md`. |
| [`implementer`](agents/implementer.md) | agent | sonnet | Implements **one slice** of a plan (backend or UI), in parallel with other implementers. Applies the right skill per file type, makes tests pass, self-reviews only its own diff. |
| [`plan-verifier`](agents/plan-verifier.md) | agent | sonnet | Read-only requirements-traceability: was every task in the plan actually built? Emits a `COVERED`/`PARTIAL`/`MISSING` table with `file:line` evidence, plus spec `AC-N` → code tracing when the plan cites a spec. |
| [`run-plan`](skills/run-plan/SKILL.md) | skill | — | `/run-plan <plan-slug>` — the execution runner: implement plan slices (multi-agent) → architecture-review + fix-iterate → build/runtime smoke gate → plan-verify. Spec and plan creation stay manual. |
| [`workflow-retro`](skills/workflow-retro/SKILL.md) | skill | — | `/workflow-retro` — retrospective of a just-finished run: agents/tokens/rounds, duplication & gaps, spawn-economy audit, trend vs prior runs. Zero LLM calls, writes one file per run. |

Two more agents this pipeline calls are **not** in this plugin — they come from its
dependencies: `research-tools:researcher` (spawned by `spec-creator` when it needs to dig
deeper) and `architecture-review:architecture-reviewer` (spawned by `run-plan` as the
layering gate).

## How the pipeline fits together

```
research-tools:researcher ──(facts, prior art)──┐
                                                 ▼
  spec-creator ──> specs/<date>-<slug>.md ──┐  (you review → Status: approved)
                                            ▼
  implementation-planner ──> .claude/plans/<slug>.md ──> implementer ×N (parallel slices)
                                              │
              architecture-review:architecture-reviewer   ← layering only, read-only
                                              │
                                       plan-verifier   ← FINAL gate: spec→plan→code traceability
```

### Recommended run order

1. **`spec-creator`** → writes `specs/<date>-<slug>.md`; you review and set `Status: approved`.
2. **`implementation-planner`** → writes `.claude/plans/<slug>.md`, consuming the spec (it does
   **not** re-interview settled scope); pick multi-agent vs single-agent when it asks.
3. **`/run-plan <slug>`** (a separate chat, or continue in this one) → drives the rest:
   - **`implementer` ×N** builds the slices (spawned in parallel for multi-agent plans, inline
     for trivial ones).
   - **`architecture-review:architecture-reviewer`** reviews layering; findings route back to
     the owning slice's `implementer`, looped up to 3 rounds.
   - **Build/runtime smoke gate** — a real build (frontend) and/or boot-smoke (backend); this
     is the gate most likely to catch what typecheck and unit tests miss.
   - **`plan-verifier`** runs last, closing the spec→plan→code loop.
4. **Offer `/workflow-retro`** after the run, to log what happened for next time — or pass
   `--retro` to `/run-plan` to have it run automatically as the run's last step (useful for
   unattended/batched runs).

This plugin does not ship a dedicated test-authoring agent — the plan's `[TEST-*]` tasks are
left for you (or your own test-authoring agent/workflow) to implement; `plan-verifier` will
correctly report them as MISSING until then, which `run-plan` calls out as "tests deferred."

## Spawn economy (when to delegate vs do inline)

Each subagent spawn is a cold start — it doesn't share the parent's prompt cache, so every
spawn re-reads the plan + patterns from scratch. Spawning is the expensive path.

- **Inline-first for trivial work.** A slice that's a few mechanical edits (≤~3 small files,
  no new logic) is cheaper done directly by the orchestrator than delegated — don't spawn an
  `implementer` for it.
- **Research fan-out budget = 1 by default** when `spec-creator` delegates to `researcher`.
  Spawn a 2nd only when scope spans unfamiliar, disjoint areas.
- **Don't double-plan.** If exploration already produced a concrete, file-level blueprint,
  write the plan from it directly and skip `implementation-planner` — use it only when the
  design is genuinely non-trivial or contested.
- **One verification pass.** `architecture-reviewer` and `plan-verifier` each re-read the
  whole diff — run each once per `run-plan` invocation, not per round.
- **Fewer, fatter agents** beat many thin ones. Batch a slice's whole job into one
  `implementer`; don't split a feature into more slices than file-ownership requires.

## Conventions for adding/editing agents in this plugin

- **Body in English**; the agent replies in the language of the request.
- **Explicit `tools` allowlist** — don't inherit everything; omit `Agent` unless the agent
  must spawn subagents.
- **`description` is the router** — say when to use AND when not to use.
- **Cross-plugin skill references are namespaced**: `engineering-paved-path:onion-architecture`,
  not a relative path — plugins can't reference files outside their own directory.
- **Skill routing table**: the file-type → skill mapping is duplicated (deliberately, in
  small doses) across `implementation-planner` and `implementer` — change both in lockstep if
  you add or remove a row.
