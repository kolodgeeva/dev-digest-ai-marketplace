#!/usr/bin/env node
// Structural linter for this marketplace. No dependencies — Node built-ins only.
// Run: node scripts/validate-marketplace.mjs

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const KEBAB_CASE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /AKIA[0-9A-Z]{16}/, // AWS access key id
  /xox[baprs]-[0-9A-Za-z-]{10,}/, // Slack token
  /gh[pousr]_[0-9A-Za-z]{20,}/, // GitHub token
  /sk-[A-Za-z0-9]{20,}/, // generic "sk-" style API key
  /"?(api[_-]?key|secret|token|password)"?\s*[:=]\s*"[^"$][^"]{7,}"/i,
];

let errors = [];
let warnings = [];

function fail(msg) {
  errors.push(msg);
}
function warn(msg) {
  warnings.push(msg);
}

function readJson(path) {
  const raw = readFileSync(path, "utf8");
  try {
    return JSON.parse(raw);
  } catch (e) {
    fail(`${relative(ROOT, path)}: invalid JSON — ${e.message}`);
    return null;
  }
}

function walkFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "node_modules" || entry === ".git") continue;
      out.push(...walkFiles(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

function scanForSecrets(dir) {
  if (!existsSync(dir)) return;
  for (const file of walkFiles(dir)) {
    let content;
    try {
      content = readFileSync(file, "utf8");
    } catch {
      continue; // binary or unreadable, skip
    }
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.test(content)) {
        fail(`${relative(ROOT, file)}: matches secret-like pattern (${pattern}) — remove and use an env var instead`);
        break;
      }
    }
  }
}

function checkVersionBump(pluginDir, pluginJsonPath) {
  // Best-effort: only runs when we can find a merge-base against main. Never fails
  // the whole run if git history/context is unavailable (e.g. first commit, shallow clone).
  try {
    const base = execFileSync("git", ["merge-base", "HEAD", "origin/main"], {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    const relPath = relative(ROOT, pluginJsonPath);
    const changed = execFileSync("git", ["diff", "--name-only", base, "--", relative(ROOT, pluginDir)], {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    if (!changed) return; // plugin untouched in this PR
    let oldJson;
    try {
      const oldRaw = execFileSync("git", ["show", `${base}:${relPath}`], {
        cwd: ROOT,
        stdio: ["ignore", "pipe", "ignore"],
      }).toString();
      oldJson = JSON.parse(oldRaw);
    } catch {
      return; // plugin.json is new in this PR — no prior version to compare
    }
    const newJson = readJson(pluginJsonPath);
    if (oldJson && newJson && oldJson.version === newJson.version) {
      warn(`${relPath}: plugin files changed but version (${newJson.version}) was not bumped`);
    }
  } catch {
    // No git context (e.g. local run without origin/main) — skip silently.
  }
}

function main() {
  const marketplacePath = join(ROOT, ".claude-plugin", "marketplace.json");
  if (!existsSync(marketplacePath)) {
    fail(".claude-plugin/marketplace.json is missing");
    report();
    return;
  }

  const marketplace = readJson(marketplacePath);
  if (!marketplace) {
    report();
    return;
  }

  if (!marketplace.name) fail("marketplace.json: missing required field 'name'");
  else if (!KEBAB_CASE.test(marketplace.name)) fail(`marketplace.json: 'name' ("${marketplace.name}") must be kebab-case`);

  if (!marketplace.owner || !marketplace.owner.name) fail("marketplace.json: missing required field 'owner.name'");
  if (!Array.isArray(marketplace.plugins)) fail("marketplace.json: 'plugins' must be an array");
  if (!marketplace.description) warn("marketplace.json: no top-level 'description' set");

  const plugins = Array.isArray(marketplace.plugins) ? marketplace.plugins : [];
  if (plugins.length === 0) {
    warn("marketplace.json: no plugins defined yet");
  }

  const seenNames = new Set();
  for (const [i, entry] of plugins.entries()) {
    const label = `plugins[${i}]`;
    if (!entry.name) {
      fail(`${label}: missing required field 'name'`);
    } else {
      if (!KEBAB_CASE.test(entry.name)) fail(`${label}: name "${entry.name}" must be kebab-case`);
      if (seenNames.has(entry.name)) fail(`${label}: duplicate plugin name "${entry.name}"`);
      seenNames.add(entry.name);
    }
    if (!entry.source) {
      fail(`${label}: missing required field 'source'`);
      continue;
    }

    if (typeof entry.source === "string") {
      if (!entry.source.startsWith("./")) {
        fail(`${label}: relative source "${entry.source}" must start with "./"`);
        continue;
      }
      if (entry.source.includes("..")) {
        fail(`${label}: source "${entry.source}" must not contain ".."`);
        continue;
      }
      const pluginDir = join(ROOT, entry.source);
      if (!existsSync(pluginDir)) {
        fail(`${label}: source directory "${entry.source}" does not exist`);
        continue;
      }
      const pluginJsonPath = join(pluginDir, ".claude-plugin", "plugin.json");
      if (!existsSync(pluginJsonPath)) {
        fail(`${label}: missing ${entry.source}/.claude-plugin/plugin.json`);
        continue;
      }
      const pluginJson = readJson(pluginJsonPath);
      if (pluginJson) {
        if (!pluginJson.name) fail(`${pluginJsonPath}: missing required field 'name'`);
        else if (entry.name && pluginJson.name !== entry.name)
          fail(`${label}: plugin.json name "${pluginJson.name}" does not match marketplace entry name "${entry.name}"`);
        if (!pluginJson.description) fail(`${pluginJsonPath}: missing required field 'description'`);
        if (!pluginJson.version) fail(`${pluginJsonPath}: missing required field 'version'`);
        if (!pluginJson.author || !pluginJson.author.name) fail(`${pluginJsonPath}: missing required field 'author.name'`);
        if (entry.version && pluginJson.version && entry.version !== pluginJson.version) {
          warn(`${label}: version set in both marketplace entry and plugin.json and they differ — plugin.json wins`);
        }
        checkVersionBump(pluginDir, pluginJsonPath);
      }
      scanForSecrets(pluginDir);
    } else if (typeof entry.source === "object") {
      const known = ["github", "url", "git-subdir", "npm"];
      if (!known.includes(entry.source.source)) {
        fail(`${label}: unknown source type "${entry.source.source}"`);
      }
    } else {
      fail(`${label}: 'source' must be a string or an object`);
    }
  }

  report();
}

function report() {
  for (const w of warnings) console.warn(`WARN  ${w}`);
  for (const e of errors) console.error(`ERROR ${e}`);
  if (errors.length > 0) {
    console.error(`\n${errors.length} error(s), ${warnings.length} warning(s).`);
    process.exit(1);
  }
  console.log(`OK — ${warnings.length} warning(s), 0 errors.`);
}

main();
