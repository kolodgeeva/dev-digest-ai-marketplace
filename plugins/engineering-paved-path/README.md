# engineering-paved-path

Shared engineering skills for a React + Next.js + Fastify stack: architecture/placement rules,
framework best practices, testing conventions, and security guidance. Pure skills — no agents,
no commands, no hooks. This is the "paved path" that other plugins in this marketplace build on
(see `sdd-engineering` and `architecture-review`, which both depend on it).

Extracted and generalized from a production codebase's `.claude/skills/` — see each skill's own
`README.md` for its full sourcing and rationale. Stack-specific choices (Drizzle, Postgres, Zod,
TypeScript-level tooling) stayed behind in that source project rather than shipping here; add a
project-specific skill alongside these if you need that coverage.

## What's in this plugin

| Skill | Scope | What it's for |
|---|---|---|
| [react-best-practices](skills/react-best-practices/SKILL.md) | Frontend | React anti-patterns, state management, hooks rules |
| [next-best-practices](skills/next-best-practices/SKILL.md) | Frontend | Next.js App Router, RSC boundaries, data fetching, optimization |
| [fastify-best-practices](skills/fastify-best-practices/SKILL.md) | Backend | Fastify routes, plugins, JSON-schema validation, error handling |
| [onion-architecture](skills/onion-architecture/SKILL.md) | Backend | Onion/clean layering for backend modules — routes/service/repository, ports & adapters, dependency direction |
| [frontend-architecture](skills/frontend-architecture/SKILL.md) | Frontend | Code placement & folder structure — where components/constants/utils/logic live |
| [react-testing-library](skills/react-testing-library/SKILL.md) | Frontend | General-purpose React Testing Library guide with Vitest |
| [security](skills/security/SKILL.md) | Full-stack | OWASP Top 10, auth, injection, uploads, secrets |

## How to use it

Skills load on-demand — Claude reaches for one when the task matches its description, or you
invoke it explicitly. Once this plugin is installed, invoke a skill from another plugin (or from
your own project) with its namespaced name, e.g. `engineering-paved-path:onion-architecture`.
That's exactly how `sdd-engineering`'s agents and `architecture-review`'s agent consume these
skills — they don't vendor copies, they depend on this plugin and reference skills by name.

Each skill's own `SKILL.md` is the rules an agent applies; most also have a `README.md`
(overview, sources, related skills) and one or more reference files (`structure.md`,
`examples.md`, `checklists.md`, …) — read those when you want the full reasoning, not just
the rules.

## Adding to this plugin

If your project needs a skill this plugin doesn't ship (an ORM, a contracts library,
type-level conventions, diagramming), add it as its own plugin or keep it project-local rather
than bolting it onto this one — this plugin intentionally stays scoped to the six areas above so
every consumer gets the same, predictable surface.
