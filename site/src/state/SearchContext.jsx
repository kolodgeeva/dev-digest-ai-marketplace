import { createContext, useContext, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const SearchContext = createContext(null);

// Query text shown in the header search box and the home hero search box —
// shared across screens like the vanilla-JS version's single `state.query`.
export function SearchProvider({ children }) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  // The hero search box (Home only) unmounts as soon as it navigates away from
  // "/" — without shifting focus to the header box (which persists across
  // every route), keystrokes typed right after the first one are dropped.
  const headerInputRef = useRef(null);

  function goSearch(q, routeState) {
    setQuery(q);
    const search = q ? `?q=${encodeURIComponent(q)}` : "";
    const alreadyOnSearch = location.pathname === "/search";
    navigate(`/search${search}`, { replace: alreadyOnSearch, state: routeState });
    if (!alreadyOnSearch) {
      requestAnimationFrame(() => {
        const el = headerInputRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      });
    }
  }

  const value = { query, setQuery, goSearch, headerInputRef };
  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearchQuery() {
  const ctx = useContext(SearchContext);
  if (!ctx) throw new Error("useSearchQuery must be used within a SearchProvider");
  return ctx;
}
