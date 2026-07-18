import { useNavigate, useParams } from "react-router-dom";
import { useCatalogData } from "../state/DataContext.jsx";
import { useCopy } from "../state/CopyContext.jsx";
import { useSearchQuery } from "../state/SearchContext.jsx";

function kindTagStyle(kind) {
  return { color: `var(--kind-${kind})`, background: `color-mix(in oklab, var(--kind-${kind}) 15%, transparent)` };
}

export default function ArtifactDetail() {
  const { id } = useParams();
  const artifactId = decodeURIComponent(id);
  const { entries, plugins } = useCatalogData();
  const { copiedId, copy } = useCopy();
  const { query, goSearch } = useSearchQuery();
  const navigate = useNavigate();

  const e = entries.find((x) => x.id === artifactId);

  function backToSearch() {
    if (query) goSearch(query);
    else navigate("/");
  }

  if (!e) {
    return (
      <main style={{ padding: 0 }}>
        <div className="detail-main detail-main--artifact">
          <button className="back-btn" onClick={backToSearch}>← Back</button>
          <p>Not found.</p>
        </div>
      </main>
    );
  }

  const parent = plugins[e.plugin];
  const copyId = "a:" + e.id;
  const isCopied = copiedId === copyId;
  const bodyParagraphs = (e.content || "").split(/\n{2,}/).filter(Boolean);

  return (
    <main style={{ padding: 0 }}>
      <div className="detail-main detail-main--artifact">
        <div className="breadcrumb">
          <a onClick={backToSearch}>Catalog</a>
          <span className="breadcrumb__sep"> / </span>
          <a onClick={() => navigate(`/plugin/${encodeURIComponent(e.plugin)}`)}>{parent ? parent.displayName : e.plugin}</a>
          <span className="breadcrumb__sep"> / {e.name}</span>
        </div>
        <div className="artifact-titlebar">
          <span className="kind-tag mono" style={kindTagStyle(e.type)}>{e.type}</span>
          <h1>{e.displayName}</h1>
          {e.invocation && <span className="invocation-badge mono">{e.invocation}</span>}
        </div>
        <p className="detail-desc">{e.description}</p>
        {(e.tools || []).length > 0 && (
          <div className="tools-block">
            <div className="tools-block__title">Tools / permissions</div>
            <div className="tools-list">
              {e.tools.map((t) => (
                <span className="tool-chip mono" key={t}>{t}</span>
              ))}
            </div>
          </div>
        )}
        <div className="install-bar">
          <div className="install-bar__cmd mono">
            <span className="install-bar__prompt">$</span>
            <span className="install-bar__text">{e.installCommand}</span>
          </div>
          <button className="btn-accent" onClick={() => copy(e.installCommand, copyId)}>
            {isCopied ? "Copied ✓" : "Copy install"}
          </button>
        </div>
        <section>
          <h2 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 12px" }}>Documentation</h2>
          <div className="prose-box">
            {bodyParagraphs.length ? bodyParagraphs.map((para, i) => <p key={i}>{para}</p>) : <p>No documentation yet.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
