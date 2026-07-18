import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useCatalogData } from "../state/DataContext.jsx";
import { useSearchQuery } from "../state/SearchContext.jsx";
import { KIND_ORDER, KIND_LABEL, countBy, filteredEntries } from "../lib/search.js";
import Card from "../components/Card.jsx";

export default function Search() {
  const { entries } = useCatalogData();
  const { query, setQuery, goSearch } = useSearchQuery();
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const [facetKinds, setFacetKinds] = useState(() => (location.state?.presetKind ? [location.state.presetKind] : []));
  const [facetKeywords, setFacetKeywords] = useState(() =>
    location.state?.presetKeyword ? [location.state.presetKeyword] : []
  );
  const [facetAuthor, setFacetAuthor] = useState(null);
  const [sort, setSort] = useState("relevance");

  // Keeps the query text in sync with the URL on direct links and browser back/forward.
  useEffect(() => {
    const q = searchParams.get("q") || "";
    if (q !== query) setQuery(q);
  }, [searchParams]);

  const results = filteredEntries(entries, { query, facetKinds, facetKeywords, facetAuthor, sort, useFacets: true });

  const kwCount = {};
  entries.forEach((e) => (e.keywords || []).forEach((k) => { kwCount[k] = (kwCount[k] || 0) + 1; }));
  const authors = [...new Set(entries.map((e) => e.author).filter(Boolean))];

  function toggleKind(k) {
    setFacetKinds((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  }
  function toggleKeyword(k) {
    setFacetKeywords((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  }
  function toggleAuthor(a) {
    setFacetAuthor((prev) => (prev === a ? null : a));
  }
  function clearFacets() {
    setFacetKinds([]);
    setFacetKeywords([]);
    setFacetAuthor(null);
    goSearch("");
  }

  const heading = query ? `Results for "${query}"` : "Browsing catalog";
  const countLabel = `${results.length} ${results.length === 1 ? "artifact" : "artifacts"}`;

  return (
    <main style={{ padding: 0 }}>
      <div className="search-layout">
        <aside className="facets">
          <div className="facets__head">
            <span className="facets__title">Filters</span>
            <button className="facets__reset" onClick={clearFacets}>Reset</button>
          </div>
          <div className="facet-group-title">Type</div>
          <div className="facet-list">
            {KIND_ORDER.map((k) => (
              <button key={k} className={`facet-btn${facetKinds.includes(k) ? " is-active" : ""}`} onClick={() => toggleKind(k)}>
                <span className="kind-dot" style={{ background: `var(--kind-${k})` }} />
                <span className="facet-btn__label">{KIND_LABEL[k]}</span>
                <span className="facet-btn__count mono">{countBy(entries, k)}</span>
              </button>
            ))}
          </div>
          <div className="facet-group-title">Keywords</div>
          <div className="keyword-chips">
            {Object.keys(kwCount).sort().map((k) => (
              <button
                key={k}
                className={`keyword-chip mono${facetKeywords.includes(k) ? " is-active" : ""}`}
                onClick={() => toggleKeyword(k)}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="facet-group-title">Author</div>
          <div className="facet-list">
            {authors.map((a) => (
              <button key={a} className={`author-btn${facetAuthor === a ? " is-active" : ""}`} onClick={() => toggleAuthor(a)}>
                <span className="author-btn__label">{a}</span>
                <span className="author-btn__count mono">{entries.filter((e) => e.author === a).length}</span>
              </button>
            ))}
          </div>
        </aside>
        <section>
          <div className="results-head">
            <div>
              <h1>{heading}</h1>
              <div className="results-count">{countLabel}</div>
            </div>
            <label className="sort-label">
              Sort by
              <select className="sort-select" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="relevance">Relevance</option>
                <option value="name">Name</option>
                <option value="updated">Recently updated</option>
              </select>
            </label>
          </div>
          {results.length ? (
            <div className="results-grid">
              {results.map((e) => (
                <Card key={e.id} entry={e} />
              ))}
            </div>
          ) : (
            <div className="no-results">
              <div className="no-results__icon">🔍</div>
              <h3>No results found</h3>
              <p>Try resetting the filters or changing your search.</p>
              <button className="btn-elev" style={{ height: 34, padding: "0 16px" }} onClick={clearFacets}>
                Reset filters
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
