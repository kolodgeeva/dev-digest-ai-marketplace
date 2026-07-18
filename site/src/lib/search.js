// Client-side search over the build-time catalog JSON (site/data/index.json).
// Ported from the vanilla-JS implementation — token-based scoring, no Fuse.js.
// See docs/MARKETPLACE-SITE-SPEC.md §4.

export const KIND_ORDER = ["plugin", "skill", "agent", "command", "hook", "mcp"];
export const KIND_LABEL = { plugin: "plugins", skill: "skills", agent: "agents", command: "commands", hook: "hooks", mcp: "MCP" };

export function score(e, q) {
  if (!q) return 1;
  const tokens = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const name = (e.name + " " + e.displayName).toLowerCase();
  const kw = (e.keywords || []).join(" ").toLowerCase();
  const desc = (e.description || "").toLowerCase();
  const body = (e.content || "").toLowerCase();
  let total = 0;
  for (const tok of tokens) {
    let hit = 0;
    if (name.includes(tok)) hit += 5;
    if (name.startsWith(tok)) hit += 3;
    if (kw.includes(tok)) hit += 3;
    if (desc.includes(tok)) hit += 2;
    if (body.includes(tok)) hit += 1;
    if (hit === 0) return 0; // every token must match somewhere
    total += hit;
  }
  return total;
}

export function filteredEntries(entries, { query, facetKinds = [], facetKeywords = [], facetAuthor = null, sort = "relevance", useFacets = false } = {}) {
  let list = entries.map((e) => ({ e, s: score(e, query) })).filter((x) => x.s > 0);
  if (useFacets) {
    if (facetKinds.length) list = list.filter((x) => facetKinds.includes(x.e.type));
    if (facetKeywords.length) list = list.filter((x) => facetKeywords.some((k) => (x.e.keywords || []).includes(k)));
    if (facetAuthor) list = list.filter((x) => x.e.author === facetAuthor);
  }
  list.sort((a, b) => {
    if (sort === "name") return a.e.displayName.localeCompare(b.e.displayName);
    if (sort === "updated") return (b.e.updated || "").localeCompare(a.e.updated || "");
    return b.s - a.s || a.e.displayName.localeCompare(b.e.displayName);
  });
  return list.map((x) => x.e);
}

export function countBy(entries, kind) {
  return entries.filter((e) => e.type === kind).length;
}
