# Marketplace Site — Specification

A GitHub Pages site for this marketplace: search across every plugin/skill/agent/command in the repo, per-item detail pages, a changelog feed, catalog stats, and an onboarding page with copy-paste install commands. English only.

Status: **built** — implemented in `site/` following the visual/UX design in `design/catalog-prototype/` (see that directory's README for how the two relate). Originally shipped as dependency-free vanilla JS; rewritten as a React + Vite app (still zero runtime backend calls) with the build step wired into CI — see §10a. Sections below are updated to match what actually shipped; see §10 for how the earlier open decisions were resolved.

## 1. Constraint: no backend

GitHub Pages serves static files only — no server-side code, no database, no session state. Every feature below is built one of two ways:

- **Build-time generation.** A GitHub Actions workflow scans the repo content and emits static JSON. The browser only ever reads pre-built files.
- **Client-side only.** Search, filtering, and routing run in the browser against the build-time JSON — no runtime calls to any API.

Nothing in this spec calls a live backend or third-party API at runtime. If a future feature needs live data (e.g. GitHub star counts), that's a separate decision with its own rate-limit/caching tradeoffs — out of scope here.

## 2. Where it lives

- Site source: top-level `site/` directory — a React + Vite app (`site/src/`). The catalog-data build step (below) stays dependency-free, matching the style of `scripts/validate-marketplace.mjs`; only the UI layer uses a framework.
- **Do not** reuse `docs/` for the site output — that directory already holds contributor-facing markdown (`PLUGIN-GUIDELINES.md` etc.) and GitHub Pages' "serve `/docs` on `main`" convention would conflict with it.
- Local development: `cd site && npm install && npm run dev` — Vite's dev server with hot reload, reading whatever is currently in `site/public/data/` (run `node scripts/build-site-data.mjs` first, or against demo data).
- Deployment: GitHub Actions workflow builds the catalog JSON, then runs `npm ci && npm run build` in `site/` (Vite production build, output `site/dist/`), then uses `actions/upload-pages-artifact` + `actions/deploy-pages` on that `dist/` directory, triggered on push to `main` (after `scripts/validate-marketplace.mjs` passes). Pages project settings source = "GitHub Actions", not a branch. The same `npm run build` step also runs on every PR via `validate.yml`, so a broken build fails CI before merge.

## 3. Build step: `scripts/build-site-data.mjs`

New script, sibling to `scripts/validate-marketplace.mjs`, same style (Node built-ins only, no dependencies). Runs in CI before the site is built. Walks `plugins/*/` per the layout in `docs/PLUGIN-GUIDELINES.md` and emits two files into `site/public/data/` (Vite copies `public/` as-is into `dist/`, so these end up at `dist/data/*.json`, fetched at runtime via `import.meta.env.BASE_URL`):

### 3.1 `index.json` — the catalog

One entry per artifact (plugin itself, plus every skill/agent/command inside it):

```json
{
  "generatedAt": "2026-07-17T00:00:00Z",
  "stats": {
    "plugins": 12,
    "skills": 34,
    "agents": 9,
    "commands": 21
  },
  "items": [
    {
      "type": "plugin",
      "id": "my-plugin",
      "plugin": "my-plugin",
      "name": "my-plugin",
      "description": "One sentence from plugin.json",
      "version": "1.2.0",
      "author": "Jane Doe",
      "installCommand": "/plugin install my-plugin@dev-digest-ai-marketplace"
    },
    {
      "type": "skill",
      "id": "my-plugin/my-skill",
      "plugin": "my-plugin",
      "name": "my-skill",
      "description": "First line / frontmatter description of SKILL.md",
      "installCommand": "/plugin install my-plugin@dev-digest-ai-marketplace"
    }
  ]
}
```

- `type` ∈ `plugin | skill | agent | command | hook | mcp`. The design (`design/catalog-prototype/`) treats hooks and MCP servers as first-class kinds with their own color coding, so the shipped schema has six types, not the four originally listed here. Hooks and MCP servers don't have per-item markdown docs in the standard plugin layout, so each plugin gets at most one `hook` entry (summarizing `hooks/hooks.json`) and one `mcp` entry per server key in `mcpServers` — see `docs/PLUGIN-GUIDELINES.md`.
- Every item also carries `updated` (the plugin's last-commit date, via `git log`) and `displayName`; plugin items additionally carry `compatibility` and `githubUrl`. Omitted from the example above for brevity — see `scripts/build-site-data.mjs` for the exact shape.
- `stats` is the source for the counts shown on the homepage (§5.4) — computed once at build time, not recomputed in the browser.
- `installCommand` is always the parent plugin's install command (skills/agents/commands aren't installed independently).
- Full README/SKILL.md body text is embedded here too (a `content` field, omitted above for brevity) so detail pages (§5.2) and the search index (§5.1) don't need any runtime fetch.

### 3.2 `changelog.json` — for the "What's New" feed

Derived from `git log` over `plugins/**` since the last build (or full history on first run): for every commit that changed a `plugin.json` version, record `{ date, plugin, version, type: "added" | "updated" }`. `added` = plugin's first appearance in `marketplace.json`; `updated` = version bump on an existing plugin.

## 4. Feature: search & cards (home page)

- Single search box, client-side search over `index.json`. **No Fuse.js** — the design prototype's own scoring function (token-based: exact/prefix match against name, keywords, description, body, each weighted differently) turned out to be sufficient and is what shipped in `site/src/lib/search.js`. See §10 and §10a.
- Results render as cards: type badge (plugin/skill/agent/command/hook/mcp), name, description, parent plugin name if the item isn't a plugin itself.
- Type, keyword, and author facets in a sidebar on the search screen (richer than the original "type filter" — matches the design).
- Empty query = show all cards (browse mode), so the page is useful before anyone types anything.
- Card click → detail page (§5).

## 5. Feature: per-item detail pages

- Hash-based routing (`#/plugin/my-plugin`, `#/artifact/my-plugin%2Fmy-skill`, etc., via `react-router-dom`'s `HashRouter`) — works on GitHub Pages with zero server config, no 404-redirect trick needed.
- Detail page shows: full description, rendered markdown body (SKILL.md/README content already embedded in `index.json`, rendered client-side), version, author, and an install command block with a copy button (§7).
- Directly linkable and shareable — the URL alone reproduces the view.

## 6. Feature: "What's New" feed

- Separate page/section reading `changelog.json`, reverse-chronological.
- Each entry: date, plugin name, version, added/updated tag, link to that plugin's detail page.
- No pagination needed at current/expected scale; if the feed grows long, cap to the most recent N entries with a link to the full git history.

## 7. Feature: stats bar

- Homepage header strip showing the four counts from `index.json`'s `stats` block: plugins / skills / agents / commands.
- Pure display, no computation in the browser — already aggregated at build time.

## 8. Feature: onboarding page

Static "Get started" page, three steps, each with a code block and a "Copy" button (`navigator.clipboard.writeText`, no dependency needed):

1. Add the marketplace:
   ```
   /plugin marketplace add <owner>/dev-digest-ai-marketplace
   ```
2. Install a plugin (generic form; each detail page also shows the exact command for that specific plugin):
   ```
   /plugin install <plugin-name>@dev-digest-ai-marketplace
   ```
3. Keep it up to date:
   ```
   /plugin marketplace update
   ```

Every install-command block anywhere on the site (onboarding page, detail pages) uses the same copy-button component.

## 9. Explicitly out of scope for v1

Raised during discussion, deliberately deferred — flagging so scope doesn't creep back in silently:

- Live GitHub API calls (star counts, open issues, last-commit freshness) — adds runtime rate-limit/caching concerns.
- `localStorage`-based favorites/personal bundles.
- "Suggest a plugin" issue-form integration.
- Per-plugin CI/health badges.
- Sort controls (newest/alphabetical/popularity) beyond the changelog's inherent date order.
- Tag cloud / category browsing.
- Bilingual (UA/EN) content — English only per this spec.

## 10. Open decisions — resolved

- **Repo/org name**: `kolodgeeva/dev-digest-ai-marketplace` — hardcoded in `scripts/build-site-data.mjs` (`repoUrl`) and used to render the getting-started commands.
- **Workflow structure**: separate `.github/workflows/deploy-pages.yml`, not a job appended to `validate.yml`. Keeps the fast per-PR structural gate (`validate.yml`) independent from the Pages deploy, which only needs to run on `main` and re-validates the marketplace as its own first step anyway.
- **Fuse.js**: not used. The design prototype's built-in token-scoring search (see §4) was ported as-is, first into `site/app.js`, then into `site/src/lib/search.js` after the React rewrite — no external search dependency, no vendoring decision needed.

## 10a. React + Vite rewrite

The site was originally built as dependency-free vanilla JS (single `site/app.js`, manual hash-router and DOM diffing). It was later rewritten as a React + Vite app for maintainability, without changing the constraint in §1 (still a pure static build, zero runtime backend calls):

- **Structure**: `site/src/` — `state/` (React Context for catalog data, theme, copy-to-clipboard, and the shared search-query text), `components/` (Header, Card, CommandPalette, Toast), `pages/` (Home, Search, PluginDetail, ArtifactDetail, WhatsNew, GettingStarted), `lib/search.js` (the token-scoring function, unchanged from the vanilla version).
- **Routing**: `react-router-dom`'s `HashRouter`, preserving the exact hash-URL shape the vanilla version used (`#/search?q=...`, `#/plugin/:name`, `#/artifact/:id`, `#/whats-new`, `#/getting-started`) so existing bookmarks/links keep working.
- **Data loading**: `scripts/build-site-data.mjs` now writes into `site/public/data/` instead of `site/data/`, so `vite build` copies `index.json`/`changelog.json` into `site/dist/data/` unchanged; the app fetches them via `import.meta.env.BASE_URL` so it works both in local dev and once deployed under the `/dev-digest-ai-marketplace/` Pages subpath (`site/vite.config.js`'s `base`).
- **Local dev server**: `cd site && npm install && npm run dev` — Vite dev server with hot module reload, the direct replacement for "just open `site/index.html`" from the vanilla-JS era.
- **CI**: both `validate.yml` (per-PR) and `deploy-pages.yml` (on `main`) now run `node scripts/build-site-data.mjs` then `npm ci && npm run build` inside `site/` before anything is deployed, so a broken build fails the PR check rather than only surfacing after merge.

## 11. What isn't built yet

- The site (both the original vanilla-JS version and the React rewrite) has been verified against an empty catalog and a manually-constructed demo plugin (browser click-through: home, search, facets, plugin detail, artifact detail, command palette, theme toggle, copy-to-clipboard). It has **not** been exercised against a real, merged plugin — do a pass once the first real plugin lands.
- `docs/PLUGIN-GUIDELINES.md` doesn't yet document the `hook`/`mcp` catalog entry convention used by `build-site-data.mjs` (one entry per `mcpServers` key, one entry per plugin for `hooks.json`) — worth cross-referencing there so plugin authors know how their hooks/MCP servers will be represented on the site.
