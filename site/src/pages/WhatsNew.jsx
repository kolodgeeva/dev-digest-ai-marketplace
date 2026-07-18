import { useNavigate } from "react-router-dom";
import { useCatalogData } from "../state/DataContext.jsx";

export default function WhatsNew() {
  const { changelog, data } = useCatalogData();
  const navigate = useNavigate();

  return (
    <main style={{ padding: 0 }}>
      <div className="page-narrow">
        <button className="back-btn" onClick={() => navigate("/")}>← Home</button>
        <div className="page-head">
          <h1>What's new</h1>
          <a className="rss-link mono" href={`${data.repoUrl}/commits/main`} target="_blank" rel="noopener noreferrer">
            Subscribe · RSS
          </a>
        </div>
        <div className="feed-list">
          {changelog.length ? (
            changelog.map((r, i) => (
              <div className="feed-row" key={i} onClick={() => navigate(`/plugin/${encodeURIComponent(r.plugin)}`)}>
                <div className="feed-row__when">
                  <div className="feed-row__version mono">v{r.version}</div>
                  <div className="feed-row__date mono">{r.date}</div>
                </div>
                <div className="feed-row__body">
                  <div className="feed-row__name">{r.displayName}</div>
                  <div className="feed-row__summary">{r.type === "added" ? "First added to the catalog." : "Version updated."}</div>
                </div>
              </div>
            ))
          ) : (
            <p className="card__desc">No releases yet.</p>
          )}
        </div>
      </div>
    </main>
  );
}
