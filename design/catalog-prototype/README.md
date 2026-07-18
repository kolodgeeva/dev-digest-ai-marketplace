# Catalog Prototype (Design Reference)

This is the visual/UX design source for the marketplace site described in `docs/MARKETPLACE-SITE-SPEC.md`. It is **not** shipped — the real implementation lives in `site/`.

## What these files are

`Catalog.dc.html` + `support.js` are an export from a design-prototyping tool (`x-dc`/`DCLogic` custom elements). They render a fully interactive preview of every screen — home, search/filters, plugin detail, artifact detail, what's new, getting started, command palette — including the design system (dark/light theme, accent colors, typography, kind-color coding) and a set of demo plugins used only to populate the preview.

`support.js` is the tool's generic runtime (auto-generated, not app-specific — it also expects `window.React`/`window.ReactDOM` to be present). Neither file renders standalone in a plain browser; they require the originating design tool (or React + this runtime) to preview. Treat this directory as a read-only design reference, not working code.

`thumbnail.webp` is the tool's preview thumbnail.

## How this maps to `site/`

`site/` is a from-scratch, dependency-free, vanilla HTML/CSS/JS implementation of the same design — same colors, typography, layout, screens, and copy — built to actually run as a static GitHub Pages site with no framework and no proprietary runtime, wired to real data generated from `plugins/` at CI time (see `docs/MARKETPLACE-SITE-SPEC.md`). It intentionally does not carry over the demo plugin data here; production starts from whatever is actually registered in `.claude-plugin/marketplace.json`.

If the design changes, update this reference first, then port the change into `site/`.
