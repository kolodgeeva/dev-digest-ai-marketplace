import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCatalogData } from "../state/DataContext.jsx";
import { filteredEntries } from "../lib/search.js";

export default function CommandPalette({ onClose }) {
  const { entries } = useCatalogData();
  const [q, setQ] = useState("");
  const navigate = useNavigate();

  const results = (q ? filteredEntries(entries, { query: q }) : entries).slice(0, 8);

  const openEntry = (e) => {
    onClose();
    navigate(e.type === "plugin" ? `/plugin/${encodeURIComponent(e.name)}` : `/artifact/${encodeURIComponent(e.id)}`);
  };

  return (
    <div className="palette-overlay" onClick={onClose}>
      <div className="palette" onClick={(ev) => ev.stopPropagation()}>
        <div className="palette__head">
          <span className="palette__icon">⌕</span>
          <input
            className="palette__input"
            type="text"
            value={q}
            placeholder="Jump to an artifact…"
            autoFocus
            onChange={(e) => setQ(e.target.value)}
          />
          <span className="palette__esc mono">ESC</span>
        </div>
        <div className="palette__list">
          {results.map((e) => (
            <button key={e.id} className="palette__item" onClick={() => openEntry(e)}>
              <span className="kind-dot" style={{ background: `var(--kind-${e.type})` }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="palette__item-name">{e.displayName}</span>{" "}
                <span className="palette__item-meta">· {e.type === "plugin" ? "plugin" : e.plugin}</span>
              </span>
              <span className="palette__item-kind mono">{e.type}</span>
            </button>
          ))}
          {results.length === 0 && <div className="palette__empty">Nothing found</div>}
        </div>
      </div>
    </div>
  );
}
