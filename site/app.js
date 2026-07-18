// Vanilla JS implementation of the design in design/catalog-prototype/Catalog.dc.html.
// No framework, no build step — reads site/data/index.json + changelog.json,
// built by scripts/build-site-data.mjs. See docs/MARKETPLACE-SITE-SPEC.md.

const KIND_ORDER = ["plugin", "skill", "agent", "command", "hook", "mcp"];
const KIND_LABEL = { plugin: "plugins", skill: "skills", agent: "agents", command: "commands", hook: "hooks", mcp: "MCP" };

const root = document.getElementById("app");

const state = {
  theme: localStorage.getItem("theme") || "dark",
  accent: localStorage.getItem("accent") || "blue",
  screen: "home",
  pluginName: null,
  artifactId: null,
  query: "",
  facetKinds: [],
  facetKeywords: [],
  facetAuthor: null,
  sort: "relevance",
  paletteOpen: false,
  paletteQuery: "",
  copied: null,
  showToast: false,
};

let DATA = { marketplaceName: "", repoUrl: "", stats: {}, items: [] };
let CHANGELOG = [];
let ENTRIES = [];
let PLUGINS = {};
let toastTimer = null;
let copiedTimer = null;

// ---- data loading ----

async function loadData() {
  const [indexRes, changelogRes] = await Promise.all([fetch("./data/index.json"), fetch("./data/changelog.json")]);
  DATA = await indexRes.json();
  CHANGELOG = await changelogRes.json();
  ENTRIES = DATA.items || [];
  PLUGINS = {};
  for (const e of ENTRIES) {
    if (e.type === "plugin") PLUGINS[e.name] = e;
  }
}

// ---- search ----

function score(e, q) {
  if (!q) return 1;
  const tokens = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const name = (e.name + " " + e.displayName).toLowerCase();
  const kw = (e.keywords || []).join(" ").toLowerCase();
  const desc = (e.description || "").toLowerCase();
  const body = (e.content || "").toLowerCase();
  let total = 0;
  for (const tok of tokens) {
    let hit = 0;
    if (name.includes(tok)) hit += 5;
    if (name.startsWith(tok)) hit += 3;
    if (kw.includes(tok)) hit += 3;
    if (desc.includes(tok)) hit += 2;
    if (body.includes(tok)) hit += 1;
    if (hit === 0) return 0; // every token must match somewhere
    total += hit;
  }
  return total;
}

function filteredEntries(q, useFacets) {
  let list = ENTRIES.map((e) => ({ e, s: score(e, q) })).filter((x) => x.s > 0);
  if (useFacets) {
    if (state.facetKinds.length) list = list.filter((x) => state.facetKinds.includes(x.e.type));
    if (state.facetKeywords.length) list = list.filter((x) => state.facetKeywords.some((k) => (x.e.keywords || []).includes(k)));
    if (state.facetAuthor) list = list.filter((x) => x.e.author === state.facetAuthor);
  }
  list.sort((a, b) => {
    if (state.sort === "name") return a.e.displayName.localeCompare(b.e.displayName);
    if (state.sort === "updated") return (b.e.updated || "").localeCompare(a.e.updated || "");
    return b.s - a.s || a.e.displayName.localeCompare(b.e.displayName);
  });
  return list.map((x) => x.e);
}

function countBy(kind) {
  return ENTRIES.filter((e) => e.type === kind).length;
}

// ---- routing ----

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [pathPart, queryPart] = raw.split("?");
  const params = new URLSearchParams(queryPart || "");
  const segments = pathPart.split("/").filter(Boolean);

  if (segments[0] === "search") return { screen: "search", query: params.get("q") || "" };
  if (segments[0] === "plugin" && segments[1]) return { screen: "plugin", pluginName: decodeURIComponent(segments[1]) };
  if (segments[0] === "artifact" && segments[1]) return { screen: "artifact", artifactId: decodeURIComponent(segments[1]) };
  if (segments[0] === "whats-new") return { screen: "whats-new" };
  if (segments[0] === "getting-started") return { screen: "getting-started" };
  return { screen: "home" };
}

function syncFromHash() {
  const r = parseHash();
  state.screen = r.screen;
  state.pluginName = r.pluginName || null;
  state.artifactId = r.artifactId || null;
  if (r.screen === "search") state.query = r.query;
  state.paletteOpen = false;
}

function navigate(hash) {
  if (location.hash === hash) {
    syncFromHash();
    render();
  } else {
    location.hash = hash;
  }
}

function goHome() { navigate("#/"); }
function goWhatsNew() { navigate("#/whats-new"); }
function goGettingStarted() { navigate("#/getting-started"); }
function goSearch(q) { navigate("#/search" + (q ? "?q=" + encodeURIComponent(q) : "")); }
function backToSearch() { (state.query ? goSearch(state.query) : goHome()); }
function openEntry(e) {
  if (e.type === "plugin") navigate("#/plugin/" + encodeURIComponent(e.name));
  else navigate("#/artifact/" + encodeURIComponent(e.id));
}

window.addEventListener("hashchange", () => {
  syncFromHash();
  render();
  window.scrollTo(0, 0);
});

// ---- copy to clipboard ----

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); } catch { /* best effort */ }
  document.body.removeChild(ta);
}

function copyText(text, id) {
  const done = () => {
    state.copied = id;
    state.showToast = true;
    clearTimeout(copiedTimer);
    clearTimeout(toastTimer);
    copiedTimer = setTimeout(() => { state.copied = null; render(); }, 2000);
    toastTimer = setTimeout(() => { state.showToast = false; render(); }, 1800);
    render();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, () => { fallbackCopy(text); done(); });
  } else {
    fallbackCopy(text);
    done();
  }
}

// ---- helpers ----

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function kindTagStyle(kind) {
  return `color:var(--kind-${kind});background:color-mix(in oklab, var(--kind-${kind}) 15%, transparent)`;
}

// ---- render: shared bits ----

function renderHeader() {
  return `
  <header class="header">
    <button class="header__brand" data-action="go-home">
      <span class="header__logo">◆</span>
      <span class="header__name">Catalog</span>
      <span class="header__badge mono">${esc(DATA.marketplaceName || "dev-digest")}</span>
    </button>
    <div class="header__search">
      <span class="header__search-icon">⌕</span>
      <input type="text" value="${esc(state.query)}" placeholder="Search the catalog…" data-input="global-search" data-keydown="global-search" />
    </div>
    <button class="header__btn mono" data-action="open-palette">⌘K</button>
    <button class="header__icon-btn" data-action="toggle-theme">${state.theme === "dark" ? "☾" : "☀"}</button>
    <a class="header__gh" href="${esc(DATA.repoUrl)}" target="_blank" rel="noopener">GitHub ↗</a>
  </header>`;
}

function renderCard(e) {
  const isPlugin = e.type === "plugin";
  const meta = isPlugin ? e.author : `${e.plugin} · ${e.author}`;
  const copyId = "c:" + e.id;
  const isCopied = state.copied === copyId;
  return `
  <div class="card">
    <div class="card__body">
      <div class="card__top-row">
        <span class="kind-tag mono" style="${kindTagStyle(e.type)}">${esc(e.type)}</span>
        <span class="card__version mono">${esc(e.version ? "v" + e.version : "")}</span>
      </div>
      <button class="card__title" data-action="open-entry" data-id="${esc(e.id)}">${esc(e.displayName)}</button>
      <p class="card__desc">${esc(e.description)}</p>
      <div class="card__keywords">
        ${(e.keywords || []).slice(0, 3).map((kw) => `<span class="card__keyword mono">#${esc(kw)}</span>`).join("")}
      </div>
    </div>
    <div class="card__footer">
      <span class="card__meta">${esc(meta)}</span>
      <div class="card__actions">
        <button class="card__copy-btn${isCopied ? " is-copied" : ""}" data-action="copy" data-text="${esc(e.installCommand)}" data-copy-id="${esc(copyId)}">${isCopied ? "Copied ✓" : "Copy install"}</button>
        <button class="card__open-btn" data-action="open-entry" data-id="${esc(e.id)}">Open</button>
      </div>
    </div>
  </div>`;
}

// ---- render: home ----

function renderHome() {
  const hasCatalog = ENTRIES.length > 0;
  const kwCount = {};
  ENTRIES.forEach((e) => (e.keywords || []).forEach((k) => { kwCount[k] = (kwCount[k] || 0) + 1; }));
  const topKw = Object.keys(kwCount).sort((a, b) => kwCount[b] - kwCount[a]).slice(0, 7);

  const hero = `
  <section class="hero">
    <div class="hero__eyebrow">Marketplace of plugins · skills · agents</div>
    <h1 class="hero__title">Find the artifact you need<br>and install it with one copy-paste</h1>
    <p class="hero__sub">Client-side fuzzy search over descriptions, frontmatter, and markdown body. No backend — everything is static, built in CI.</p>
    <div class="hero__search-wrap">
      <span class="hero__search-icon">⌕</span>
      <input type="text" value="${esc(state.query)}" placeholder='Describe what you need — e.g. "a skill for refactoring React"' data-input="global-search" data-keydown="global-search" />
    </div>
    <div class="hero__chips">
      ${topKw.map((k) => `<button class="chip mono" data-action="search-keyword" data-keyword="${esc(k)}">#${esc(k)}</button>`).join("")}
    </div>
  </section>`;

  if (!hasCatalog) {
    return hero + `
    <section class="empty-state">
      <div class="empty-state__icon">📦</div>
      <h2>Catalog is empty</h2>
      <p>There are no plugins yet. Add the first one — it will show up here as soon as the CI index build runs.</p>
      <div class="empty-state__actions">
        <button class="btn-accent" data-action="go-getting-started">Getting started</button>
        <a class="btn-outline" href="${esc(DATA.repoUrl)}/blob/main/CONTRIBUTING.md" target="_blank" rel="noopener">CONTRIBUTING.md</a>
      </div>
    </section>`;
  }

  const stats = [
    { kind: "plugin", label: "plugins" },
    { kind: "skill", label: "skills" },
    { kind: "agent", label: "agents" },
    { kind: "command", label: "commands" },
    { kind: "mcp", label: "MCP" },
  ];
  const statsHtml = `
  <section class="stats-grid">
    ${stats.map((s) => `<button class="stat-card" data-action="search-kind" data-kind="${esc(s.kind)}">
      <div class="stat-card__count mono">${countBy(s.kind)}</div>
      <div class="stat-card__label">${esc(s.label)}</div>
    </button>`).join("")}
  </section>`;

  const whatsNew = CHANGELOG.slice(0, 4);
  const whatsNewHtml = `
  <section class="whats-new-section">
    <div class="section-head">
      <h2>What's new</h2>
      <button class="link-more" data-action="go-whats-new">Full feed →</button>
    </div>
    <div class="whats-new-list">
      ${whatsNew.map((r) => `<div class="whats-new-row" data-action="open-plugin" data-name="${esc(r.plugin)}">
        <span class="version-badge mono">v${esc(r.version)}</span>
        <div class="whats-new-row__body">
          <div class="whats-new-row__name">${esc(r.displayName)}</div>
          <div class="whats-new-row__summary">${esc(r.type === "added" ? "First added to the catalog." : "Version updated.")}</div>
        </div>
        <span class="whats-new-row__date mono">${esc(r.date)}</span>
      </div>`).join("") || `<div class="card__desc">No releases yet.</div>`}
    </div>
  </section>`;

  const browseHtml = `
  <section>
    <h2 style="font-size:16px;font-weight:600;margin:0 0 14px">Browse by type</h2>
    <div class="kind-pills">
      ${KIND_ORDER.map((k) => `<button class="kind-pill" data-action="search-kind" data-kind="${esc(k)}">
        <span class="kind-dot" style="background:var(--kind-${esc(k)})"></span>
        <span class="kind-pill__label">${esc(KIND_LABEL[k])}</span>
        <span class="kind-pill__count mono">${countBy(k)}</span>
      </button>`).join("")}
    </div>
  </section>`;

  return hero + statsHtml + whatsNewHtml + browseHtml;
}

// ---- render: search ----

function renderSearch() {
  const results = filteredEntries(state.query, true);
  const kwCount = {};
  ENTRIES.forEach((e) => (e.keywords || []).forEach((k) => { kwCount[k] = (kwCount[k] || 0) + 1; }));
  const authors = [...new Set(ENTRIES.map((e) => e.author).filter(Boolean))];

  const kindFacets = KIND_ORDER.map((k) => {
    const on = state.facetKinds.includes(k);
    return `<button class="facet-btn${on ? " is-active" : ""}" data-action="toggle-kind-facet" data-kind="${esc(k)}">
      <span class="kind-dot" style="background:var(--kind-${esc(k)})"></span>
      <span class="facet-btn__label">${esc(KIND_LABEL[k])}</span>
      <span class="facet-btn__count mono">${countBy(k)}</span>
    </button>`;
  }).join("");

  const keywordFacets = Object.keys(kwCount).sort().map((k) => {
    const on = state.facetKeywords.includes(k);
    return `<button class="keyword-chip mono${on ? " is-active" : ""}" data-action="toggle-keyword-facet" data-keyword="${esc(k)}">${esc(k)}</button>`;
  }).join("");

  const authorFacets = authors.map((a) => {
    const on = state.facetAuthor === a;
    const count = ENTRIES.filter((e) => e.author === a).length;
    return `<button class="author-btn${on ? " is-active" : ""}" data-action="toggle-author-facet" data-author="${esc(a)}">
      <span class="author-btn__label">${esc(a)}</span>
      <span class="author-btn__count mono">${count}</span>
    </button>`;
  }).join("");

  const heading = state.query ? `Results for "${esc(state.query)}"` : "Browsing catalog";
  const countLabel = `${results.length} ${results.length === 1 ? "artifact" : "artifacts"}`;

  const resultsHtml = results.length
    ? `<div class="results-grid">${results.map(renderCard).join("")}</div>`
    : `<div class="no-results">
        <div class="no-results__icon">🔍</div>
        <h3>No results found</h3>
        <p>Try resetting the filters or changing your search.</p>
        <button class="btn-elev" data-action="clear-facets" style="height:34px;padding:0 16px">Reset filters</button>
      </div>`;

  return `
  <div class="search-layout">
    <aside class="facets">
      <div class="facets__head">
        <span class="facets__title">Filters</span>
        <button class="facets__reset" data-action="clear-facets">Reset</button>
      </div>
      <div class="facet-group-title">Type</div>
      <div class="facet-list">${kindFacets}</div>
      <div class="facet-group-title">Keywords</div>
      <div class="keyword-chips">${keywordFacets}</div>
      <div class="facet-group-title">Author</div>
      <div class="facet-list">${authorFacets}</div>
    </aside>
    <section>
      <div class="results-head">
        <div>
          <h1>${heading}</h1>
          <div class="results-count">${countLabel}</div>
        </div>
        <label class="sort-label">Sort by
          <select class="sort-select" data-change="sort">
            <option value="relevance"${state.sort === "relevance" ? " selected" : ""}>Relevance</option>
            <option value="name"${state.sort === "name" ? " selected" : ""}>Name</option>
            <option value="updated"${state.sort === "updated" ? " selected" : ""}>Recently updated</option>
          </select>
        </label>
      </div>
      ${resultsHtml}
    </section>
  </div>`;
}

// ---- render: plugin detail ----

function renderPlugin() {
  const p = PLUGINS[state.pluginName];
  if (!p) return `<div class="detail-main"><button class="back-btn" data-action="back-to-search">← Back</button><p>Plugin not found.</p></div>`;

  const subItems = ENTRIES.filter((e) => e.plugin === p.name && e.type !== "plugin");
  const groups = KIND_ORDER.filter((k) => k !== "plugin")
    .map((k) => ({ kind: k, items: subItems.filter((e) => e.type === k) }))
    .filter((g) => g.items.length > 0);

  const copyId = "p:" + p.name;
  const isCopied = state.copied === copyId;

  const compsHtml = groups.map((g) => `
    <div>
      <div class="comp-group-head">
        <span class="kind-dot" style="background:var(--kind-${esc(g.kind)})"></span>
        <span class="comp-group-title">${esc(KIND_LABEL[g.kind])}</span>
        <span class="comp-group-count mono">${g.items.length}</span>
      </div>
      <div class="comp-items">
        ${g.items.map((it) => `<button class="comp-item" data-action="open-entry" data-id="${esc(it.id)}">
          <div class="comp-item__row">
            <span class="comp-item__name">${esc(it.displayName)}</span>
            <span class="comp-item__invocation mono">${esc(it.invocation)}</span>
          </div>
          <div class="comp-item__desc">${esc(it.description)}</div>
        </button>`).join("")}
      </div>
    </div>`).join("");

  const readmeParagraphs = (p.content || "").split(/\n{2,}/).filter(Boolean);
  const readmeHtml = readmeParagraphs.length
    ? readmeParagraphs.map((para) => `<p>${esc(para)}</p>`).join("")
    : `<p>No README yet.</p>`;

  const pluginChangelog = CHANGELOG.filter((c) => c.plugin === p.name);
  const changelogHtml = pluginChangelog.length
    ? pluginChangelog.map((c) => `<div class="changelog-item">
        <div class="changelog-item__top">
          <span class="changelog-item__version mono">v${esc(c.version)}</span>
          <span class="changelog-item__date">${esc(c.date)}</span>
        </div>
        <div class="changelog-item__summary">${c.type === "added" ? "First added to the catalog." : "Version updated."}</div>
      </div>`).join("")
    : `<div class="card__desc">No release history yet.</div>`;

  return `
  <div class="detail-main">
    <button class="back-btn" data-action="back-to-search">← Back</button>
    <div class="detail-head">
      <div class="detail-icon" style="background:color-mix(in oklab, var(--kind-plugin) 16%, var(--bg-elev))">◆</div>
      <div style="flex:1">
        <div class="detail-titlebar">
          <h1>${esc(p.displayName)}</h1>
          <span class="version-badge mono">v${esc(p.version)}</span>
          ${p.compatibility ? `<span class="compat-badge mono">✓ ${esc(p.compatibility)}</span>` : ""}
        </div>
        <p class="detail-desc">${esc(p.description)}</p>
        <div class="detail-meta mono">${esc(p.author)}${p.updated ? " · updated " + esc(p.updated) : ""}</div>
      </div>
    </div>

    <div class="install-bar">
      <div class="install-bar__cmd mono">
        <span class="install-bar__prompt">$</span>
        <span class="install-bar__text">${esc(p.installCommand)}</span>
      </div>
      <button class="btn-accent" data-action="copy" data-text="${esc(p.installCommand)}" data-copy-id="${esc(copyId)}">${isCopied ? "Copied ✓" : "Copy install"}</button>
      <a class="btn-outline" href="${esc(p.githubUrl)}" target="_blank" rel="noopener">View on GitHub ↗</a>
    </div>

    <section style="margin-bottom:30px">
      <h2 style="font-size:15px;font-weight:600;margin:0 0 12px">Plugin contents</h2>
      <div class="comp-groups">${compsHtml || `<p class="card__desc">This plugin has no skills, agents, commands, hooks, or MCP servers yet.</p>`}</div>
    </section>

    <section style="margin-bottom:30px">
      <h2 style="font-size:15px;font-weight:600;margin:0 0 12px">README</h2>
      <div class="prose-box">${readmeHtml}</div>
    </section>

    <section>
      <h2 style="font-size:15px;font-weight:600;margin:0 0 12px">Changelog</h2>
      <div class="changelog-list">${changelogHtml}</div>
    </section>
  </div>`;
}

// ---- render: artifact detail ----

function renderArtifact() {
  const e = ENTRIES.find((x) => x.id === state.artifactId);
  if (!e) return `<div class="detail-main detail-main--artifact"><button class="back-btn" data-action="back-to-search">← Back</button><p>Not found.</p></div>`;
  const parent = PLUGINS[e.plugin];
  const copyId = "a:" + e.id;
  const isCopied = state.copied === copyId;

  const bodyParagraphs = (e.content || "").split(/\n{2,}/).filter(Boolean);
  const bodyHtml = bodyParagraphs.length
    ? bodyParagraphs.map((para) => `<p>${esc(para)}</p>`).join("")
    : `<p>No documentation yet.</p>`;

  const toolsHtml = (e.tools || []).length
    ? `<div class="tools-block">
        <div class="tools-block__title">Tools / permissions</div>
        <div class="tools-list">${(e.tools || []).map((t) => `<span class="tool-chip mono">${esc(t)}</span>`).join("")}</div>
      </div>`
    : "";

  return `
  <div class="detail-main detail-main--artifact">
    <div class="breadcrumb">
      <a data-action="back-to-search">Catalog</a>
      <span class="breadcrumb__sep"> / </span>
      <a data-action="open-plugin" data-name="${esc(e.plugin)}">${esc(parent ? parent.displayName : e.plugin)}</a>
      <span class="breadcrumb__sep"> / ${esc(e.name)}</span>
    </div>
    <div class="artifact-titlebar">
      <span class="kind-tag mono" style="${kindTagStyle(e.type)}">${esc(e.type)}</span>
      <h1>${esc(e.displayName)}</h1>
      ${e.invocation ? `<span class="invocation-badge mono">${esc(e.invocation)}</span>` : ""}
    </div>
    <p class="detail-desc">${esc(e.description)}</p>
    ${toolsHtml}
    <div class="install-bar">
      <div class="install-bar__cmd mono">
        <span class="install-bar__prompt">$</span>
        <span class="install-bar__text">${esc(e.installCommand)}</span>
      </div>
      <button class="btn-accent" data-action="copy" data-text="${esc(e.installCommand)}" data-copy-id="${esc(copyId)}">${isCopied ? "Copied ✓" : "Copy install"}</button>
    </div>
    <section>
      <h2 style="font-size:15px;font-weight:600;margin:0 0 12px">Documentation</h2>
      <div class="prose-box">${bodyHtml}</div>
    </section>
  </div>`;
}

// ---- render: what's new ----

function renderWhatsNew() {
  const rows = CHANGELOG.map((r) => `<div class="feed-row" data-action="open-plugin" data-name="${esc(r.plugin)}">
    <div class="feed-row__when">
      <div class="feed-row__version mono">v${esc(r.version)}</div>
      <div class="feed-row__date mono">${esc(r.date)}</div>
    </div>
    <div class="feed-row__body">
      <div class="feed-row__name">${esc(r.displayName)}</div>
      <div class="feed-row__summary">${r.type === "added" ? "First added to the catalog." : "Version updated."}</div>
    </div>
  </div>`).join("");

  return `
  <div class="page-narrow">
    <button class="back-btn" data-action="go-home">← Home</button>
    <div class="page-head">
      <h1>What's new</h1>
      <a class="rss-link mono" href="${esc(DATA.repoUrl)}/commits/main" target="_blank" rel="noopener">Subscribe · RSS</a>
    </div>
    <div class="feed-list">${rows || `<p class="card__desc">No releases yet.</p>`}</div>
  </div>`;
}

// ---- render: getting started ----

function renderGettingStarted() {
  const marketplaceName = DATA.marketplaceName || "dev-digest-ai-marketplace";
  const repoSlug = (DATA.repoUrl || "").replace(/^https:\/\/github\.com\//, "");
  const exampleInstall = ENTRIES.find((e) => e.type === "plugin");
  const steps = [
    { n: "1", title: "Add the marketplace as a source", desc: "Registers the catalog repository in your Claude Code.", cmd: `/plugin marketplace add ${repoSlug}` },
    { n: "2", title: "Install the plugin you need", desc: "Install a specific plugin by name from this marketplace.", cmd: exampleInstall ? exampleInstall.installCommand : `/plugin install <plugin-name>@${marketplaceName}` },
    { n: "3", title: "Keep it updated", desc: "Periodically update the source list and the plugins themselves.", cmd: "/plugin marketplace update" },
  ];

  const stepsHtml = steps.map((s, i) => {
    const copyId = "s:" + i;
    const isCopied = state.copied === copyId;
    return `<div class="step">
      <div class="step__num mono">${s.n}</div>
      <div class="step__body">
        <h3 class="step__title">${esc(s.title)}</h3>
        <p class="step__desc">${esc(s.desc)}</p>
        <div class="step__cmd">
          <span class="install-bar__prompt">$</span>
          <span class="step__cmd-text">${esc(s.cmd)}</span>
          <button class="step__copy-btn${isCopied ? " is-copied" : ""}" data-action="copy" data-text="${esc(s.cmd)}" data-copy-id="${esc(copyId)}">${isCopied ? "✓" : "Copy"}</button>
        </div>
      </div>
    </div>`;
  }).join("");

  return `
  <div class="page-narrower">
    <button class="back-btn" data-action="go-home">← Home</button>
    <h1 class="gs-title">How to connect the marketplace</h1>
    <p class="gs-sub">Three steps. First add the marketplace as a source, then install individual plugins.</p>
    <div class="steps">${stepsHtml}</div>
    <div class="gs-note"><strong>marketplace update vs plugin update.</strong> The former refreshes the list of sources (where to fetch plugins from); the latter updates the code of a specific installed plugin.</div>
  </div>`;
}

// ---- render: command palette + toast ----

function renderPalette() {
  if (!state.paletteOpen) return "";
  const q = state.paletteQuery;
  let results = q ? filteredEntries(q, false) : ENTRIES.slice();
  results = results.slice(0, 8);
  const itemsHtml = results.map((e) => `<button class="palette__item" data-action="open-entry" data-id="${esc(e.id)}">
      <span class="kind-dot" style="background:var(--kind-${esc(e.type)})"></span>
      <span style="flex:1;min-width:0"><span class="palette__item-name">${esc(e.displayName)}</span> <span class="palette__item-meta">· ${esc(e.type === "plugin" ? "plugin" : e.plugin)}</span></span>
      <span class="palette__item-kind mono">${esc(e.type)}</span>
    </button>`).join("");

  return `
  <div class="palette-overlay" data-action="close-palette">
    <div class="palette" data-stop-propagation="true">
      <div class="palette__head">
        <span class="palette__icon">⌕</span>
        <input class="palette__input" type="text" value="${esc(state.paletteQuery)}" placeholder="Jump to an artifact…" data-input="palette-search" autofocus />
        <span class="palette__esc mono">ESC</span>
      </div>
      <div class="palette__list">
        ${itemsHtml}
        ${results.length === 0 ? `<div class="palette__empty">Nothing found</div>` : ""}
      </div>
    </div>
  </div>`;
}

function renderToast() {
  if (!state.showToast) return "";
  return `<div class="toast"><span class="toast__check">✓</span> Copied to clipboard</div>`;
}

// ---- main render ----

function render() {
  root.setAttribute("data-theme", state.theme);
  root.setAttribute("data-accent", state.accent);

  let body;
  if (state.screen === "search") body = `<main style="padding:0">${renderSearch()}</main>`;
  else if (state.screen === "plugin") body = `<main style="padding:0">${renderPlugin()}</main>`;
  else if (state.screen === "artifact") body = `<main style="padding:0">${renderArtifact()}</main>`;
  else if (state.screen === "whats-new") body = `<main style="padding:0">${renderWhatsNew()}</main>`;
  else if (state.screen === "getting-started") body = `<main style="padding:0">${renderGettingStarted()}</main>`;
  else body = `<main>${renderHome()}</main>`;

  root.innerHTML = renderHeader() + body + renderPalette() + renderToast();

  const paletteInput = root.querySelector('[data-input="palette-search"]');
  if (paletteInput) {
    paletteInput.focus();
    const v = paletteInput.value;
    paletteInput.value = "";
    paletteInput.value = v; // put cursor at end
  }
}

// ---- event delegation ----

root.addEventListener("click", (ev) => {
  const stopEl = ev.target.closest('[data-stop-propagation="true"]');
  if (stopEl && stopEl === ev.target.closest(".palette-overlay") == null) {
    // the inner palette panel — stop the overlay's close handler
  }
  if (ev.target.closest('[data-stop-propagation="true"]') && !ev.target.closest('[data-action]')) {
    ev.stopPropagation();
    return;
  }

  const el = ev.target.closest("[data-action]");
  if (!el) return;

  // Clicks inside the palette panel itself shouldn't close it via the overlay handler,
  // unless they're an explicit action (e.g. opening a result).
  if (el.closest(".palette") && el.dataset.action !== "open-entry" && el.dataset.action !== "close-palette") {
    ev.stopPropagation();
  }

  const action = el.dataset.action;
  switch (action) {
    case "go-home": goHome(); break;
    case "go-whats-new": goWhatsNew(); break;
    case "go-getting-started": goGettingStarted(); break;
    case "back-to-search": backToSearch(); break;
    case "open-plugin": navigate("#/plugin/" + encodeURIComponent(el.dataset.name)); break;
    case "open-entry": {
      const entry = ENTRIES.find((e) => e.id === el.dataset.id);
      if (entry) openEntry(entry);
      break;
    }
    case "search-kind":
      state.facetKinds = [el.dataset.kind];
      state.facetKeywords = [];
      navigate("#/search");
      break;
    case "search-keyword":
      state.facetKeywords = [el.dataset.keyword];
      state.facetKinds = [];
      navigate("#/search");
      break;
    case "toggle-kind-facet": {
      const k = el.dataset.kind;
      state.facetKinds = state.facetKinds.includes(k) ? state.facetKinds.filter((x) => x !== k) : [...state.facetKinds, k];
      render();
      break;
    }
    case "toggle-keyword-facet": {
      const k = el.dataset.keyword;
      state.facetKeywords = state.facetKeywords.includes(k) ? state.facetKeywords.filter((x) => x !== k) : [...state.facetKeywords, k];
      render();
      break;
    }
    case "toggle-author-facet": {
      const a = el.dataset.author;
      state.facetAuthor = state.facetAuthor === a ? null : a;
      render();
      break;
    }
    case "clear-facets":
      state.facetKinds = [];
      state.facetKeywords = [];
      state.facetAuthor = null;
      state.query = "";
      render();
      break;
    case "toggle-theme":
      state.theme = state.theme === "dark" ? "light" : "dark";
      localStorage.setItem("theme", state.theme);
      render();
      break;
    case "open-palette":
      state.paletteOpen = true;
      state.paletteQuery = "";
      render();
      break;
    case "close-palette":
      state.paletteOpen = false;
      render();
      break;
    case "copy":
      copyText(el.dataset.text, el.dataset.copyId);
      break;
  }
});

root.addEventListener("input", (ev) => {
  const target = ev.target;
  if (target.dataset.input === "global-search") {
    state.query = target.value;
    if (state.screen !== "search") {
      state.screen = "search";
      root.innerHTML = renderHeader() + `<main style="padding:0">${renderSearch()}</main>` + renderPalette() + renderToast();
      const input = root.querySelector('[data-input="global-search"]');
      if (input) { input.focus(); input.value = state.query; input.setSelectionRange(input.value.length, input.value.length); }
    } else {
      const resultsSection = root.querySelector(".search-layout");
      if (resultsSection) resultsSection.outerHTML = renderSearch();
    }
  } else if (target.dataset.input === "palette-search") {
    state.paletteQuery = target.value;
    const list = root.querySelector(".palette__list");
    if (list) {
      let results = state.paletteQuery ? filteredEntries(state.paletteQuery, false) : ENTRIES.slice();
      results = results.slice(0, 8);
      list.innerHTML = results.map((e) => `<button class="palette__item" data-action="open-entry" data-id="${esc(e.id)}">
          <span class="kind-dot" style="background:var(--kind-${esc(e.type)})"></span>
          <span style="flex:1;min-width:0"><span class="palette__item-name">${esc(e.displayName)}</span> <span class="palette__item-meta">· ${esc(e.type === "plugin" ? "plugin" : e.plugin)}</span></span>
          <span class="palette__item-kind mono">${esc(e.type)}</span>
        </button>`).join("") + (results.length === 0 ? `<div class="palette__empty">Nothing found</div>` : "");
    }
  }
});

root.addEventListener("keydown", (ev) => {
  if (ev.target.dataset.keydown === "global-search" && ev.key === "Enter") {
    goSearch(ev.target.value);
  }
});

root.addEventListener("change", (ev) => {
  if (ev.target.dataset.change === "sort") {
    state.sort = ev.target.value;
    render();
  }
});

window.addEventListener("keydown", (ev) => {
  const k = (ev.key || "").toLowerCase();
  if ((ev.metaKey || ev.ctrlKey) && k === "k") {
    ev.preventDefault();
    state.paletteOpen = !state.paletteOpen;
    state.paletteQuery = "";
    render();
  } else if (ev.key === "Escape" && state.paletteOpen) {
    state.paletteOpen = false;
    render();
  }
});

// ---- init ----

(async function init() {
  try {
    await loadData();
  } catch (err) {
    root.innerHTML = `<div style="padding:40px;text-align:center;color:#e88">Failed to load catalog data: ${esc(err.message)}</div>`;
    return;
  }
  syncFromHash();
  render();
})();
