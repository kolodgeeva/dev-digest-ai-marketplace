import { useNavigate } from "react-router-dom";
import { useCopy } from "../state/CopyContext.jsx";

function kindTagStyle(kind) {
  return { color: `var(--kind-${kind})`, background: `color-mix(in oklab, var(--kind-${kind}) 15%, transparent)` };
}

export default function Card({ entry }) {
  const navigate = useNavigate();
  const { copiedId, copy } = useCopy();
  const isPlugin = entry.type === "plugin";
  const meta = isPlugin ? entry.author : `${entry.plugin} · ${entry.author}`;
  const copyId = "c:" + entry.id;
  const isCopied = copiedId === copyId;

  const openEntry = () =>
    navigate(isPlugin ? `/plugin/${encodeURIComponent(entry.name)}` : `/artifact/${encodeURIComponent(entry.id)}`);

  return (
    <div className="card">
      <div className="card__body">
        <div className="card__top-row">
          <span className="kind-tag mono" style={kindTagStyle(entry.type)}>{entry.type}</span>
          <span className="card__version mono">{entry.version ? "v" + entry.version : ""}</span>
        </div>
        <button className="card__title" onClick={openEntry}>{entry.displayName}</button>
        <p className="card__desc">{entry.description}</p>
        <div className="card__keywords">
          {(entry.keywords || []).slice(0, 3).map((kw) => (
            <span className="card__keyword mono" key={kw}>#{kw}</span>
          ))}
        </div>
      </div>
      <div className="card__footer">
        <span className="card__meta">{meta}</span>
        <div className="card__actions">
          <button
            className={`card__copy-btn${isCopied ? " is-copied" : ""}`}
            onClick={() => copy(entry.installCommand, copyId)}
          >
            {isCopied ? "Copied ✓" : "Copy install"}
          </button>
          <button className="card__open-btn" onClick={openEntry}>Open</button>
        </div>
      </div>
    </div>
  );
}
