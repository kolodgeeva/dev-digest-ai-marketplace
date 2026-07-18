#!/usr/bin/env node
// Release/rollback tooling for plugins in this marketplace. No dependencies —
// Node built-ins only, same style as scripts/validate-marketplace.mjs.
//
// Usage:
//   node scripts/release.mjs bump <plugin-name> <patch|minor|major|X.Y.Z>
//   node scripts/release.mjs tag <plugin-name>
//   node scripts/release.mjs rollback <plugin-name> <target-version>
//   node scripts/release.mjs rollback-external <plugin-name> <commit-sha>
//
// See docs/RELEASES.md for the workflow these commands implement.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const MARKETPLACE_PATH = join(ROOT, ".claude-plugin", "marketplace.json");

function die(msg) {
  console.error(`ERROR ${msg}`);
  process.exit(1);
}

function usage() {
  console.error(`Usage:
  node scripts/release.mjs bump <plugin-name> <patch|minor|major|X.Y.Z>
  node scripts/release.mjs tag <plugin-name>
  node scripts/release.mjs rollback <plugin-name> <target-version>
  node scripts/release.mjs rollback-external <plugin-name> <commit-sha>`);
  process.exit(1);
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function writeJson(path, obj) {
  writeFileSync(path, JSON.stringify(obj, null, 2) + "\n");
}

function pluginJsonPath(pluginName) {
  return join(ROOT, "plugins", pluginName, ".claude-plugin", "plugin.json");
}

function readMarketplaceEntry(pluginName) {
  const marketplace = readJson(MARKETPLACE_PATH);
  const entry = marketplace.plugins.find((p) => p.name === pluginName);
  if (!entry) die(`"${pluginName}" is not listed in .claude-plugin/marketplace.json`);
  return { marketplace, entry };
}

function git(args) {
  return execFileSync("git", args, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] }).toString();
}

function gitOrDie(args, onError) {
  try {
    return git(args);
  } catch (e) {
    die(onError || (e.stderr ? e.stderr.toString().trim() : e.message));
  }
}

function parseSemver(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v || "");
  if (!m) return null;
  return { major: +m[1], minor: +m[2], patch: +m[3] };
}

function bumpVersion(current, spec) {
  if (parseSemver(spec)) return spec; // explicit X.Y.Z override
  const cur = parseSemver(current);
  if (!cur) die(`current version "${current}" is not valid semver (X.Y.Z)`);
  if (spec === "patch") return `${cur.major}.${cur.minor}.${cur.patch + 1}`;
  if (spec === "minor") return `${cur.major}.${cur.minor + 1}.0`;
  if (spec === "major") return `${cur.major + 1}.0.0`;
  die(`unknown bump type "${spec}" — use patch, minor, major, or an explicit X.Y.Z`);
}

// --- commands ---------------------------------------------------------

function cmdBump(pluginName, spec) {
  if (!pluginName || !spec) usage();
  const path = pluginJsonPath(pluginName);
  if (!existsSync(path)) die(`no such plugin: plugins/${pluginName}/.claude-plugin/plugin.json not found`);

  const pluginJson = readJson(path);
  if (!pluginJson.version) die(`${path}: missing 'version' field — nothing to bump`);

  const newVersion = bumpVersion(pluginJson.version, spec);
  if (newVersion === pluginJson.version) die(`new version equals current version (${newVersion}) — nothing to do`);

  const { entry } = readMarketplaceEntry(pluginName);
  if (entry.version) {
    console.warn(
      `WARN  marketplace.json also sets 'version' for "${pluginName}" (${entry.version}). ` +
        `plugin.json always wins silently — remove the marketplace.json one to avoid confusion (see docs/RELEASES.md).`
    );
  }

  const oldVersion = pluginJson.version;
  pluginJson.version = newVersion;
  writeJson(path, pluginJson);
  console.log(`${pluginName}: ${oldVersion} -> ${newVersion}`);
  console.log(`Next: commit this change as part of your PR (see docs/RELEASES.md).`);
}

function cmdTag(pluginName) {
  if (!pluginName) usage();
  const path = pluginJsonPath(pluginName);
  if (!existsSync(path)) die(`no such plugin: plugins/${pluginName}/.claude-plugin/plugin.json not found`);

  const pluginJson = readJson(path);
  if (!pluginJson.version) die(`${path}: missing 'version' field`);

  const tagName = `${pluginName}--v${pluginJson.version}`;
  const existingTag = git(["tag", "-l", tagName]).trim();
  if (existingTag) die(`tag ${tagName} already exists`);

  const dirty = git(["status", "--porcelain", "--", `plugins/${pluginName}`]).trim();
  if (dirty) die(`plugins/${pluginName} has uncommitted changes — commit first, then tag`);

  gitOrDie(["tag", "-a", tagName, "-m", `Release ${pluginName} ${pluginJson.version}`]);
  console.log(`Created local tag ${tagName} at HEAD.`);
  console.log(`This is the tag other plugins can pin as a dependency (see the Claude Code docs on plugin dependencies).`);
  console.log(`Push it explicitly when ready: git push origin ${tagName}`);
}

function cmdRollback(pluginName, targetVersion) {
  if (!pluginName || !targetVersion) usage();
  const { entry } = readMarketplaceEntry(pluginName);

  if (typeof entry.source !== "string") {
    die(
      `"${pluginName}" is sourced externally (${entry.source.source}), not from this repo. Use:\n` +
        `  node scripts/release.mjs rollback-external ${pluginName} <known-good-commit-sha>`
    );
  }

  const tagName = `${pluginName}--v${targetVersion}`;
  const tagExists = git(["tag", "-l", tagName]).trim();
  if (!tagExists) die(`tag ${tagName} not found. List available tags: git tag -l "${pluginName}--v*"`);

  const pluginRelDir = `plugins/${pluginName}`;
  const dirty = git(["status", "--porcelain", "--", pluginRelDir]).trim();
  if (dirty) die(`${pluginRelDir} has uncommitted changes — commit or stash first`);

  const headJsonRaw = gitOrDie(
    ["show", `HEAD:${pluginRelDir}/.claude-plugin/plugin.json`],
    `could not read ${pluginRelDir}/.claude-plugin/plugin.json at HEAD`
  );
  const headVersion = JSON.parse(headJsonRaw).version;

  // Restore the plugin's tree from the tag into the working directory + index.
  // This is a forward-going change (staged, not committed) — never rewrite main's history.
  // `git checkout <tag> -- <path>` alone only updates/adds files present in the tag's
  // tree — it does NOT delete files added after that tag, which would silently leave
  // a broken release's extra files in place. Remove the current tree first so the
  // checkout below reproduces the tag exactly, deletions included.
  gitOrDie(["rm", "-r", "--quiet", "--", pluginRelDir]);
  gitOrDie(["checkout", tagName, "--", pluginRelDir]);

  const path = pluginJsonPath(pluginName);
  const restored = readJson(path);
  const freshVersion = bumpVersion(headVersion, "patch");
  restored.version = freshVersion;
  writeJson(path, restored);

  console.log(`Restored ${pluginRelDir} to the content of ${tagName}.`);
  console.log(`Set version to ${freshVersion} — a fresh release, never reuse an old version string (see docs/RELEASES.md).`);
  console.log(`Review the staged changes: git diff --staged`);
  console.log(`Then commit and open a PR as usual — this is a rollback via a new commit, not a history rewrite.`);
}

function cmdRollbackExternal(pluginName, sha) {
  if (!pluginName || !sha) usage();
  if (!/^[0-9a-f]{40}$/i.test(sha)) die(`"${sha}" doesn't look like a full 40-character commit SHA`);

  const { marketplace, entry } = readMarketplaceEntry(pluginName);
  if (typeof entry.source !== "object" || !["github", "url", "git-subdir"].includes(entry.source.source)) {
    die(`"${pluginName}" is not pinned via a github/url/git-subdir source — nothing to do here`);
  }

  const previousSha = entry.source.sha;
  entry.source.sha = sha;
  writeJson(MARKETPLACE_PATH, marketplace);

  console.log(`${pluginName}: source.sha ${previousSha ? `${previousSha} -> ` : "set to "}${sha}`);
  console.log(`Review: git diff -- .claude-plugin/marketplace.json`);
  console.log(`Then commit and open a PR as usual.`);
}

// --- entry point --------------------------------------------------------

const [, , command, ...args] = process.argv;

switch (command) {
  case "bump":
    cmdBump(args[0], args[1]);
    break;
  case "tag":
    cmdTag(args[0]);
    break;
  case "rollback":
    cmdRollback(args[0], args[1]);
    break;
  case "rollback-external":
    cmdRollbackExternal(args[0], args[1]);
    break;
  default:
    usage();
}
