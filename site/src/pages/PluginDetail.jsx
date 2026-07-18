import { useNavigate, useParams } from "react-router-dom";
import { useCatalogData } from "../state/DataContext.jsx";
import { useCopy } from "../state/CopyContext.jsx";
import { useSearchQuery } from "../state/SearchContext.jsx";
import { KIND_ORDER, KIND_LABEL } from "../lib/search.js";

export default function PluginDetail() {
  const { name } = useParams();
  const pluginName = decodeURIComponent(name);
  const { entries, plugins, changelog } = useCatalogData();
  const { copiedId, copy } = useCopy();
  const { query, goSearch } = useSearchQuery();
  const navigate = useNavigate();

  const p = plugins[pluginName];

  function backToSearch() {
    if (query) goSearch(query);
    else navigate("/");
  }

  if (!p) {
    return (
      <main style={{ padding: 0 }}>
        <div className="detail-main">
          <button className="back-btn" onClick={backToSearch}>← Back</button>
          <p>Plugin not found.</p>
        </div>
      </main>
    );
  }

  const subItems = entries.filter((e) => e.plugin === p.name && e.type !== "plugin");
  const groups = KIND_ORDER.filter((k) => k !== "plugin")
    .map((k) => ({ kind: k, items: subItems.filter((e) => e.type === k) }))
    .filter((g) => g.items.length > 0);

  const copyId = "p:" + p.name;
  const isCopied = copiedId === copyId;
  const readmeParagraphs = (p.content || "").split(/\n{2,}/).filter(Boolean);
  const pluginChangelog = changelog.filter((c) => c.plugin === p.name);

  return (
    <main style={{ padding: 0 }}>
      <div className="detail-main">
        <button className="back-btn" onClick={backToSearch}>← Back</button>
        <div className="detail-head">
          <div className="detail-icon" style={{ background: "color-mix(in oklab, var(--kind-plugin) 16%, var(--bg-elev))" }}>
            ◆
          </div>
          <div style={{ flex: 1 }}>
            <div className="detail-titlebar">
              <h1>{p.displayName}</h1>
              <span className="version-badge mono">v{p.version}</span>
              {p.compatibility && <span className="compat-badge mono">✓ {p.compatibility}</span>}
            </div>
            <p className="detail-desc">{p.description}</p>
            <div className="detail-meta mono">
              {p.author}
              {p.updated ? " · updated " + p.updated : ""}
            </div>
          </div>
        </div>

        <div className="install-bar">
          <div className="install-bar__cmd mono">
            <span className="install-bar__prompt">$</span>
            <span className="install-bar__text">{p.installCommand}</span>
          </div>
          <button className="btn-accent" onClick={() => copy(p.installCommand, copyId)}>
            {isCopied ? "Copied ✓" : "Copy install"}
          </button>
          <a className="btn-outline" href={p.githubUrl} target="_blank" rel="noopener noreferrer">
            View on GitHub ↗
          </a>
        </div>

        <section style={{ marginBottom: 30 }}>
          <h2 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 12px" }}>Plugin contents</h2>
          <div className="comp-groups">
            {groups.length ? (
              groups.map((g) => (
                <div key={g.kind}>
                  <div className="comp-group-head">
                    <span className="kind-dot" style={{ background: `var(--kind-${g.kind})` }} />
                    <span className="comp-group-title">{KIND_LABEL[g.kind]}</span>
                    <span className="comp-group-count mono">{g.items.length}</span>
                  </div>
                  <div className="comp-items">
                    {g.items.map((it) => (
                      <button key={it.id} className="comp-item" onClick={() => navigate(`/artifact/${encodeURIComponent(it.id)}`)}>
                        <div className="comp-item__row">
                          <span className="comp-item__name">{it.displayName}</span>
                          <span className="comp-item__invocation mono">{it.invocation}</span>
                        </div>
                        <div className="comp-item__desc">{it.description}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <p className="card__desc">This plugin has no skills, agents, commands, hooks, or MCP servers yet.</p>
            )}
          </div>
        </section>

        <section style={{ marginBottom: 30 }}>
          <h2 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 12px" }}>README</h2>
          <div className="prose-box">
            {readmeParagraphs.length ? readmeParagraphs.map((para, i) => <p key={i}>{para}</p>) : <p>No README yet.</p>}
          </div>
        </section>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 12px" }}>Changelog</h2>
          <div className="changelog-list">
            {pluginChangelog.length ? (
              pluginChangelog.map((c, i) => (
                <div className="changelog-item" key={i}>
                  <div className="changelog-item__top">
                    <span className="changelog-item__version mono">v{c.version}</span>
                    <span className="changelog-item__date">{c.date}</span>
                  </div>
                  <div className="changelog-item__summary">{c.type === "added" ? "First added to the catalog." : "Version updated."}</div>
                </div>
              ))
            ) : (
              <div className="card__desc">No release history yet.</div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
