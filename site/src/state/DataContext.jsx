import { createContext, useContext, useEffect, useMemo, useState } from "react";

const DataContext = createContext(null);

const EMPTY_DATA = { marketplaceName: "", repoUrl: "", stats: {}, items: [] };

export function DataProvider({ children }) {
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [error, setError] = useState(null);
  const [data, setData] = useState(EMPTY_DATA);
  const [changelog, setChangelog] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const base = import.meta.env.BASE_URL;
    (async () => {
      try {
        const [indexRes, changelogRes] = await Promise.all([
          fetch(`${base}data/index.json`),
          fetch(`${base}data/changelog.json`),
        ]);
        if (!indexRes.ok) throw new Error(`index.json: HTTP ${indexRes.status}`);
        if (!changelogRes.ok) throw new Error(`changelog.json: HTTP ${changelogRes.status}`);
        const [indexJson, changelogJson] = await Promise.all([indexRes.json(), changelogRes.json()]);
        if (cancelled) return;
        setData(indexJson);
        setChangelog(changelogJson);
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        setError(err);
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(() => {
    const entries = data.items || [];
    const plugins = {};
    for (const e of entries) if (e.type === "plugin") plugins[e.name] = e;
    return { status, error, data, entries, plugins, changelog };
  }, [status, error, data, changelog]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useCatalogData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useCatalogData must be used within a DataProvider");
  return ctx;
}
