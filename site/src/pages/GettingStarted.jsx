import { useNavigate } from "react-router-dom";
import { useCatalogData } from "../state/DataContext.jsx";
import { useCopy } from "../state/CopyContext.jsx";

export default function GettingStarted() {
  const { data, entries } = useCatalogData();
  const { copiedId, copy } = useCopy();
  const navigate = useNavigate();

  const marketplaceName = data.marketplaceName || "dev-digest-ai-marketplace";
  const repoSlug = (data.repoUrl || "").replace(/^https:\/\/github\.com\//, "");
  const exampleInstall = entries.find((e) => e.type === "plugin");
  const steps = [
    { n: "1", title: "Add the marketplace as a source", desc: "Registers the catalog repository in your Claude Code.", cmd: `/plugin marketplace add ${repoSlug}` },
    {
      n: "2",
      title: "Install the plugin you need",
      desc: "Install a specific plugin by name from this marketplace.",
      cmd: exampleInstall ? exampleInstall.installCommand : `/plugin install <plugin-name>@${marketplaceName}`,
    },
    { n: "3", title: "Keep it updated", desc: "Periodically update the source list and the plugins themselves.", cmd: "/plugin marketplace update" },
  ];

  return (
    <main style={{ padding: 0 }}>
      <div className="page-narrower">
        <button className="back-btn" onClick={() => navigate("/")}>← Home</button>
        <h1 className="gs-title">How to connect the marketplace</h1>
        <p className="gs-sub">Three steps. First add the marketplace as a source, then install individual plugins.</p>
        <div className="steps">
          {steps.map((s, i) => {
            const copyId = "s:" + i;
            const isCopied = copiedId === copyId;
            return (
              <div className="step" key={i}>
                <div className="step__num mono">{s.n}</div>
                <div className="step__body">
                  <h3 className="step__title">{s.title}</h3>
                  <p className="step__desc">{s.desc}</p>
                  <div className="step__cmd">
                    <span className="install-bar__prompt">$</span>
                    <span className="step__cmd-text">{s.cmd}</span>
                    <button className={`step__copy-btn${isCopied ? " is-copied" : ""}`} onClick={() => copy(s.cmd, copyId)}>
                      {isCopied ? "✓" : "Copy"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="gs-note">
          <strong>marketplace update vs plugin update.</strong> The former refreshes the list of sources (where to fetch plugins
          from); the latter updates the code of a specific installed plugin.
        </div>
      </div>
    </main>
  );
}
