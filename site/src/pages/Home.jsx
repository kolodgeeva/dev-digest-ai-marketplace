import { useNavigate } from "react-router-dom";
import { useCatalogData } from "../state/DataContext.jsx";
import { useSearchQuery } from "../state/SearchContext.jsx";
import { KIND_ORDER, KIND_LABEL, countBy } from "../lib/search.js";

export default function Home() {
  const { entries, changelog, data } = useCatalogData();
  const { query, goSearch } = useSearchQuery();
  const navigate = useNavigate();

  const hasCatalog = entries.length > 0;
  const kwCount = {};
  entries.forEach((e) => (e.keywords || []).forEach((k) => { kwCount[k] = (kwCount[k] || 0) + 1; }));
  const topKw = Object.keys(kwCount).sort((a, b) => kwCount[b] - kwCount[a]).slice(0, 7);

  const stats = [
    { kind: "plugin", label: "plugins" },
    { kind: "skill", label: "skills" },
    { kind: "agent", label: "agents" },
    { kind: "command", label: "commands" },
    { kind: "mcp", label: "MCP" },
  ];
  const whatsNew = changelog.slice(0, 4);

  return (
    <main>
      <section className="hero">
        <div className="hero__eyebrow">Marketplace of plugins · skills · agents</div>
        <h1 className="hero__title">
          Find the artifact you need
          <br />
          and install it with one copy-paste
        </h1>
        <p className="hero__sub">
          Client-side fuzzy search over descriptions, frontmatter, and markdown body. No backend — everything is static, built in CI.
        </p>
        <div className="hero__search-wrap">
          <span className="hero__search-icon">⌕</span>
          <input
            type="text"
            value={query}
            placeholder='Describe what you need — e.g. "a skill for refactoring React"'
            onChange={(e) => goSearch(e.target.value)}
          />
        </div>
        <div className="hero__chips">
          {topKw.map((k) => (
            <button className="chip mono" key={k} onClick={() => goSearch("", { presetKeyword: k })}>
              #{k}
            </button>
          ))}
        </div>
      </section>

      {!hasCatalog ? (
        <section className="empty-state">
          <div className="empty-state__icon">📦</div>
          <h2>Catalog is empty</h2>
          <p>There are no plugins yet. Add the first one — it will show up here as soon as the CI index build runs.</p>
          <div className="empty-state__actions">
            <button className="btn-accent" onClick={() => navigate("/getting-started")}>Getting started</button>
            <a className="btn-outline" href={`${data.repoUrl}/blob/main/CONTRIBUTING.md`} target="_blank" rel="noopener noreferrer">
              CONTRIBUTING.md
            </a>
          </div>
        </section>
      ) : (
        <>
          <section className="stats-grid">
            {stats.map((s) => (
              <button className="stat-card" key={s.kind} onClick={() => goSearch("", { presetKind: s.kind })}>
                <div className="stat-card__count mono">{countBy(entries, s.kind)}</div>
                <div className="stat-card__label">{s.label}</div>
              </button>
            ))}
          </section>

          <section className="whats-new-section">
            <div className="section-head">
              <h2>What's new</h2>
              <button className="link-more" onClick={() => navigate("/whats-new")}>Full feed →</button>
            </div>
            <div className="whats-new-list">
              {whatsNew.length ? (
                whatsNew.map((r, i) => (
                  <div className="whats-new-row" key={i} onClick={() => navigate(`/plugin/${encodeURIComponent(r.plugin)}`)}>
                    <span className="version-badge mono">v{r.version}</span>
                    <div className="whats-new-row__body">
                      <div className="whats-new-row__name">{r.displayName}</div>
                      <div className="whats-new-row__summary">
                        {r.type === "added" ? "First added to the catalog." : "Version updated."}
                      </div>
                    </div>
                    <span className="whats-new-row__date mono">{r.date}</span>
                  </div>
                ))
              ) : (
                <div className="card__desc">No releases yet.</div>
              )}
            </div>
          </section>

          <section>
            <h2 style={{ fontSize: 16, fontWeight: 600, margin: "0 0 14px" }}>Browse by type</h2>
            <div className="kind-pills">
              {KIND_ORDER.map((k) => (
                <button className="kind-pill" key={k} onClick={() => goSearch("", { presetKind: k })}>
                  <span className="kind-dot" style={{ background: `var(--kind-${k})` }} />
                  <span className="kind-pill__label">{KIND_LABEL[k]}</span>
                  <span className="kind-pill__count mono">{countBy(entries, k)}</span>
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
