#!/usr/bin/env node
// Builds the static JSON the site (site/, a Vite+React app) reads at runtime.
// No dependencies — Node built-ins only, same style as
// scripts/validate-marketplace.mjs. Runs in CI before the site is built;
// safe to run locally too.
//
// Usage: node scripts/build-site-data.mjs
//
// Emits (into site/public/data/ so `vite build` copies them into site/dist/data/):
//   index.json     — every plugin + skill/agent/command/hook/mcp item
//   changelog.json — version history derived from git log
//
// See docs/MARKETPLACE-SITE-SPEC.md for the schema this implements.

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SITE_DATA_DIR = join(ROOT, "site", "public", "data");

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function readFrontmatterDescription(path) {
  // Minimal YAML frontmatter reader: only pulls a top-level `description:` line.
  // Full YAML parsing is out of scope for a dependency-free script — every
  // skill/agent/command file in this repo uses a flat `key: value` frontmatter.
  if (!existsSync(path)) return "";
  const raw = readFileSync(path, "utf8");
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
  if (!m) return "";
  const line = m[1].split(/\r?\n/).find((l) => /^description:/.test(l.trim()));
  if (!line) return "";
  return line
    .replace(/^\s*description:\s*/, "")
    .trim()
    .replace(/^["']|["']$/g, "");
}

function readBody(path) {
  if (!existsSync(path)) return "";
  const raw = readFileSync(path, "utf8");
  return raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "").trim();
}

function listMarkdownFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => join(dir, f));
}

function listSkillDirs(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((name) => join(dir, name))
    .filter((p) => statSync(p).isDirectory() && existsSync(join(p, "SKILL.md")));
}

function baseName(path) {
  const parts = path.split("/");
  return parts[parts.length - 1].replace(/\.md$/, "");
}

function git(args) {
  try {
    return execFileSync("git", args, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString();
  } catch {
    return "";
  }
}

function latestCommitDate(relDir) {
  const out = git(["log", "-1", "--format=%aI", "--", relDir]);
  return out.trim() ? out.trim().slice(0, 10) : "";
}

function buildPluginItems(pluginName, pluginDir, installCommand, repoUrl) {
  const pluginJsonPath = join(pluginDir, ".claude-plugin", "plugin.json");
  if (!existsSync(pluginJsonPath)) return [];
  const pluginJson = readJson(pluginJsonPath);

  const readmePath = join(pluginDir, "README.md");
  const content = existsSync(readmePath) ? readBody(readmePath) : pluginJson.description || "";
  const updated = latestCommitDate(relative(ROOT, pluginDir));

  const items = [];
  items.push({
    type: "plugin",
    id: `plugin:${pluginName}`,
    plugin: pluginName,
    name: pluginName,
    displayName: pluginJson.displayName || pluginJson.name || pluginName,
    description: pluginJson.description || "",
    version: pluginJson.version || "",
    author: pluginJson.author && pluginJson.author.name ? pluginJson.author.name : "",
    keywords: pluginJson.keywords || [],
    invocation: "",
    tools: [],
    installCommand,
    githubUrl: `${repoUrl}/tree/main/plugins/${pluginName}`,
    content,
    updated,
    compatibility: pluginJson.compatibility || "",
  });

  for (const skillDir of listSkillDirs(join(pluginDir, "skills"))) {
    const name = skillDir.split("/").pop();
    const skillMdPath = join(skillDir, "SKILL.md");
    items.push({
      type: "skill",
      id: `skill:${pluginName}/${name}`,
      plugin: pluginName,
      name,
      displayName: name,
      description: readFrontmatterDescription(skillMdPath),
      version: pluginJson.version || "",
      author: items[0].author,
      keywords: pluginJson.keywords || [],
      invocation: `/${pluginName}:${name}`,
      tools: [],
      installCommand,
      githubUrl: `${repoUrl}/tree/main/plugins/${pluginName}/skills/${name}`,
      content: readBody(skillMdPath),
      updated,
    });
  }

  for (const [dirName, type] of [
    ["agents", "agent"],
    ["commands", "command"],
  ]) {
    for (const file of listMarkdownFiles(join(pluginDir, dirName))) {
      const name = baseName(file);
      items.push({
        type,
        id: `${type}:${pluginName}/${name}`,
        plugin: pluginName,
        name,
        displayName: name,
        description: readFrontmatterDescription(file),
        version: pluginJson.version || "",
        author: items[0].author,
        keywords: pluginJson.keywords || [],
        invocation: type === "command" ? `/${name}` : `@${name}`,
        tools: [],
        installCommand,
        githubUrl: `${repoUrl}/tree/main/plugins/${pluginName}/${dirName}/${name}.md`,
        content: readBody(file),
        updated,
      });
    }
  }

  // Hooks and MCP servers don't carry per-item markdown docs in the standard
  // plugin layout (docs/PLUGIN-GUIDELINES.md), so they get one catalog entry
  // each rather than fabricated per-hook/per-tool descriptions.
  const hooksJsonPath = join(pluginDir, "hooks", "hooks.json");
  if (existsSync(hooksJsonPath)) {
    items.push({
      type: "hook",
      id: `hook:${pluginName}/hooks`,
      plugin: pluginName,
      name: "hooks",
      displayName: "Hooks",
      description: "Automation hooks shipped with this plugin — see hooks.json for exact triggers.",
      version: pluginJson.version || "",
      author: items[0].author,
      keywords: pluginJson.keywords || [],
      invocation: "",
      tools: [],
      installCommand,
      githubUrl: `${repoUrl}/tree/main/plugins/${pluginName}/hooks/hooks.json`,
      content: "",
      updated,
    });
  }

  // mcpServers can be declared inline in plugin.json or in a sibling .mcp.json
  // file (docs/PLUGIN-GUIDELINES.md) — check both.
  let mcpConfig = pluginJson.mcpServers && typeof pluginJson.mcpServers === "object" ? pluginJson.mcpServers : null;
  if (!mcpConfig) {
    const mcpJsonPath = join(pluginDir, ".mcp.json");
    if (existsSync(mcpJsonPath)) {
      const mcpJson = readJson(mcpJsonPath);
      mcpConfig = mcpJson.mcpServers && typeof mcpJson.mcpServers === "object" ? mcpJson.mcpServers : mcpJson;
    }
  }
  if (mcpConfig) {
    for (const serverName of Object.keys(mcpConfig)) {
      items.push({
        type: "mcp",
        id: `mcp:${pluginName}/${serverName}`,
        plugin: pluginName,
        name: serverName,
        displayName: serverName,
        description: "MCP server shipped with this plugin.",
        version: pluginJson.version || "",
        author: items[0].author,
        keywords: pluginJson.keywords || [],
        invocation: "",
        tools: [],
        installCommand,
        githubUrl: `${repoUrl}/tree/main/plugins/${pluginName}`,
        content: "",
        updated,
      });
    }
  }

  return items;
}

function buildChangelog(pluginNames) {
  const entries = [];
  for (const pluginName of pluginNames) {
    const relPath = `plugins/${pluginName}/.claude-plugin/plugin.json`;
    const log = git(["log", "--format=%H|%aI", "--follow", "--", relPath]);
    if (!log.trim()) continue;
    // Oldest first, so we can detect "added" vs "updated" in chronological order.
    const commits = log
      .trim()
      .split("\n")
      .map((l) => {
        const [sha, date] = l.split("|");
        return { sha, date };
      })
      .reverse();

    let prevVersion = null;
    let displayName = pluginName;
    for (const { sha, date } of commits) {
      const raw = git(["show", `${sha}:${relPath}`]);
      if (!raw.trim()) continue;
      let json;
      try {
        json = JSON.parse(raw);
      } catch {
        continue;
      }
      displayName = json.displayName || json.name || displayName;
      if (json.version && json.version !== prevVersion) {
        entries.push({
          date: date ? date.slice(0, 10) : "",
          plugin: pluginName,
          displayName,
          version: json.version,
          type: prevVersion === null ? "added" : "updated",
        });
        prevVersion = json.version;
      }
    }
  }
  entries.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return entries;
}

function main() {
  const marketplace = readJson(join(ROOT, ".claude-plugin", "marketplace.json"));
  const repoUrl = "https://github.com/kolodgeeva/dev-digest-ai-marketplace";
  const marketplaceName = marketplace.name;

  const items = [];
  const localPluginNames = [];

  for (const entry of marketplace.plugins || []) {
    if (typeof entry.source !== "string") {
      console.warn(`WARN  skipping "${entry.name}" — externally-sourced plugins aren't introspected by this build step`);
      continue;
    }
    const pluginDir = join(ROOT, entry.source);
    if (!existsSync(pluginDir)) {
      console.warn(`WARN  skipping "${entry.name}" — ${entry.source} does not exist`);
      continue;
    }
    const installCommand = `/plugin install ${entry.name}@${marketplaceName}`;
    items.push(...buildPluginItems(entry.name, pluginDir, installCommand, repoUrl));
    localPluginNames.push(entry.name);
  }

  const stats = { plugins: 0, skills: 0, agents: 0, commands: 0, hooks: 0, mcp: 0 };
  for (const item of items) {
    const key = item.type === "hook" ? "hooks" : item.type === "mcp" ? "mcp" : `${item.type}s`;
    if (key in stats) stats[key] += 1;
  }

  const index = {
    generatedAt: new Date().toISOString(),
    marketplaceName,
    repoUrl,
    stats,
    items,
  };

  const changelog = buildChangelog(localPluginNames);

  mkdirSync(SITE_DATA_DIR, { recursive: true });
  writeFileSync(join(SITE_DATA_DIR, "index.json"), JSON.stringify(index, null, 2) + "\n");
  writeFileSync(join(SITE_DATA_DIR, "changelog.json"), JSON.stringify(changelog, null, 2) + "\n");

  console.log(
    `OK — wrote site/public/data/index.json (${items.length} item(s) across ${localPluginNames.length} plugin(s)) and site/public/data/changelog.json (${changelog.length} entr${changelog.length === 1 ? "y" : "ies"}).`
  );
}

main();
