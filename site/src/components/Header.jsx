import { useNavigate } from "react-router-dom";
import { useTheme } from "../state/ThemeContext.jsx";
import { useCatalogData } from "../state/DataContext.jsx";
import { useSearchQuery } from "../state/SearchContext.jsx";

export default function Header({ onOpenPalette }) {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { data } = useCatalogData();
  const { query, goSearch, headerInputRef } = useSearchQuery();

  return (
    <header className="header">
      <button className="header__brand" onClick={() => navigate("/")}>
        <span className="header__logo">◆</span>
        <span className="header__name">Catalog</span>
        <span className="header__badge mono">{data.marketplaceName || "dev-digest"}</span>
      </button>
      <div className="header__search">
        <span className="header__search-icon">⌕</span>
        <input
          ref={headerInputRef}
          type="text"
          value={query}
          placeholder="Search the catalog…"
          onChange={(e) => goSearch(e.target.value)}
        />
      </div>
      <button className="header__btn mono" onClick={onOpenPalette}>⌘K</button>
      <button className="header__icon-btn" onClick={toggleTheme}>{theme === "dark" ? "☾" : "☀"}</button>
      <a className="header__gh" href={data.repoUrl} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
    </header>
  );
}
