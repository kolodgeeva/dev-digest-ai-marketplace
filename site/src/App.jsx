import { useEffect, useState } from "react";
import { HashRouter, Routes, Route, useLocation } from "react-router-dom";
import { DataProvider, useCatalogData } from "./state/DataContext.jsx";
import { ThemeProvider, useTheme } from "./state/ThemeContext.jsx";
import { CopyProvider, useCopy } from "./state/CopyContext.jsx";
import { SearchProvider } from "./state/SearchContext.jsx";
import Header from "./components/Header.jsx";
import CommandPalette from "./components/CommandPalette.jsx";
import Toast from "./components/Toast.jsx";
import Home from "./pages/Home.jsx";
import Search from "./pages/Search.jsx";
import PluginDetail from "./pages/PluginDetail.jsx";
import ArtifactDetail from "./pages/ArtifactDetail.jsx";
import WhatsNew from "./pages/WhatsNew.jsx";
import GettingStarted from "./pages/GettingStarted.jsx";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppShell() {
  const { theme, accent } = useTheme();
  const { showToast } = useCopy();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(ev) {
      const k = (ev.key || "").toLowerCase();
      if ((ev.metaKey || ev.ctrlKey) && k === "k") {
        ev.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (ev.key === "Escape") {
        setPaletteOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="app" data-theme={theme} data-accent={accent}>
      <ScrollToTop />
      <Header onOpenPalette={() => setPaletteOpen(true)} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/plugin/:name" element={<PluginDetail />} />
        <Route path="/artifact/:id" element={<ArtifactDetail />} />
        <Route path="/whats-new" element={<WhatsNew />} />
        <Route path="/getting-started" element={<GettingStarted />} />
        <Route path="*" element={<Home />} />
      </Routes>
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
      {showToast && <Toast />}
    </div>
  );
}

function DataGate() {
  const { status, error } = useCatalogData();
  if (status === "error") {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "#e88" }}>
        Failed to load catalog data: {error?.message}
      </div>
    );
  }
  if (status === "loading") return null;
  return <AppShell />;
}

export default function App() {
  return (
    <DataProvider>
      <ThemeProvider>
        <CopyProvider>
          <HashRouter>
            <SearchProvider>
              <DataGate />
            </SearchProvider>
          </HashRouter>
        </CopyProvider>
      </ThemeProvider>
    </DataProvider>
  );
}
