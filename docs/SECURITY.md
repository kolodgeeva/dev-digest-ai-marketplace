# Security Policy

Plugins run **fully trusted code** inside the installing user's Claude Code session — there is no sandboxing. Skills can execute shell commands, MCP servers can install and run arbitrary binaries, and hooks intercept every tool call before it runs. Treat every plugin submission accordingly.

## Permissions

- A plugin must not request or assume any permission it doesn't need for its stated purpose. If a skill only reads files, it should not ship a hook that intercepts `Write`/`Edit`.
- Any `PreToolUse`/`PostToolUse` hook must state in the plugin's README exactly what it intercepts and why.
- MCP servers and scripts that call external services must document which network endpoints they contact.

## Secrets policy

- No API keys, tokens, or credentials committed anywhere in a plugin directory — including sample/test config.
- Configuration must reference environment variables (e.g. `${MY_API_KEY}`), never inline values.
- `scripts/validate-marketplace.mjs` includes a basic secret-pattern scan; a hit blocks CI, but a clean scan is not a substitute for manual review — static analysis will not catch a plugin that generates malicious commands dynamically (e.g. via an LLM call).

## Script review

Before merging a plugin PR, a reviewer must read, not skim, every:
- shell command embedded in `hooks/hooks.json`
- script referenced by a hook or MCP server entry (`${CLAUDE_PLUGIN_ROOT}/scripts/...`)
- `mcpServers` / `lspServers` entry, including its `command`, `args`, and any registry it installs from

Flag anything that: shells out to a remote URL and executes the result, reads files outside its own working directory, writes outside `${CLAUDE_PLUGIN_DATA}`, or requests broad filesystem/network access without a stated reason.

## Versioning as a security control

Pin production-facing plugin sources to a commit `sha`, not a `ref` (branch/tag), wherever determinism matters — tags can move, commits can't. See `RELEASES.md`.

## Reporting

If you find a security issue in a plugin already merged into this marketplace, open a private report to the owner listed in `CODEOWNERS` rather than a public issue, until a fix is available.
