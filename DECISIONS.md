# skill-organizer — Decisions

A read-only inventory of Claude Code / T3 Code extensions. It helps decide what to keep and what to remove.
Background research: `reports/Claude extension inventory tools.md`.

## Decisions

### Scope
- **Build, not adopt.** No existing tool covers outdated + risk + usage + T3 Code together.
- **Hosts:** Claude Code and T3 Code. Both read `~/.claude`. T3 adds only `disabledAgentMcpServers` (`~/.t3/userdata/settings.json`). Each host is behind its own adapter interface, so more hosts can be added later.
- **Extension types:** plugins, skills (personal, project, synced, plugin-provided), MCP servers (user, local, project, plugin), claude.ai connectors, standalone hooks in `settings.json`, subagents, slash commands, output styles.
- **Projects:** discovered automatically from `~/.claude.json` `projects` keys plus T3's project list. Extra roots can be added by hand.
- **Personal tool, Windows first.** Use `os.homedir()` for paths and keep host adapters isolated, so the code can be open-sourced later.

### Safety
- **Read-only.** The tool never writes to `~/.claude` or `~/.t3`. Instead it shows commands for the user to copy.
- **Never executes extensions.** It does not run MCP health checks. `claude mcp list` is not used, because it starts every server.
- MCP status comes from config only: enabled, disabled (including T3's disabled list), or plugin-provided.

### Form factor
- A TypeScript/Node CLI collector, `/inventory`, generates **one self-contained HTML file** with the data embedded.
- UI: React, bundled into one file with Vite + `vite-plugin-singlefile`. It opens in a browser or in the T3 preview.
- No server, no open ports, no background process. To refresh the data, run the collector again.
- Optional weekly run through Windows Task Scheduler. When you next open the page, a "Changes since last scan" banner shows what changed. No toast notifications.

### Data sources
- **Plugins:** `claude plugin list --json` is the source of truth for what is installed and enabled. `installed_plugins.json` adds `installedAt`, `lastUpdated`, `gitCommitSha` and `version`. If the CLI fails, fall back to reading the files and show a warning.
- **Usage:** `~/.claude.json` `skillUsage` / `pluginUsage` (`usageCount`, `lastUsedAt`).
- **Connectors:** only names are available (`claudeAiMcpEverConnected`). They appear in their own section as "remote, managed on claude.ai", with a link to the settings page and no risk score.
- **Dates for items that have none** (personal skills, agents, MCP entries): file mtime.

### Outdated
- **Offline by default.** Compare the installed SHA/version with the local marketplace caches. One of them, `plugin-directory-cache-v2.json`, is undocumented.
- **`--online` flag:** also check the GitHub API (skills, marketplaces) and npm/PyPI (`npx`/`uvx` MCP servers).
- If a cache format is unknown, show `unknown` instead of failing.

### Risk
- Four levels: low, medium, high, critical. Every level shows the reasons that produced it.
- **critical:** a plugin hook or monitor runs a shell **and** comes from a non-official marketplace; or a literal secret appears in an MCP `env`.
- **high:** a stdio MCP server started with an unpinned `npx`/`uvx`; any hook; a skill with bundled scripts **and** `allowed-tools` that include `Bash`; a hash that changed while the version did not (a likely rug pull).
- **medium:** a community or third-party marketplace; a skill with scripts; no SHA pin.
- **low:** everything else (markdown only, official source).
- An optional Cisco `skill-scanner` run (offline, through `uvx`) can only **raise** the level. Snyk is not used, because it uploads skill content and spawns MCP servers.
- All weights live in one file, `rules.ts`.

### Rug-pull detection
- Hash each extension's whole directory, without `node_modules` and `.git`.
- Snapshots go in `~/.skill-organizer/snapshots/<timestamp>.json`. Keep the last 30. Machine data never goes into the repo.

### Review queue (home screen)
- Removal candidates, sorted by score. Each shows a one-line reason and the parts that make up its score.
- Score: risk (critical 40, high 25, medium 10) + unused for more than 30 days 20 + never used 25 + duplicate or shadowed 30 + outdated 10 + hash changed 15.
- Duplicate or shadowed items are flagged. Example: a synced plugin hidden behind an installed plugin with the same name.
- Other tabs: a tree view (source → plugin → children) and a flat table with filters (type, scope, risk, unused).

### Copy commands
- **Plugin:** `claude plugin uninstall|disable <name>@<mkt> --scope <s>`
- **MCP:** `claude mcp remove <name> -s <scope>`
- **Skill:** "Open folder" + `Remove-Item -Recurse -Confirm <path>`
- **Synced item:** a link to claude.ai settings, because a local delete is undone by the next sync.
- Check the exact syntax against `--help` during implementation.

### UI
- Base style: Linear/Raycast. Dark theme, dense, keyboard first (`/` to search, `j`/`k` to move, `c` to copy a command). A risk heatmap is included as one widget.
- Before building the UI, make 2–3 quick prototypes with live data and pick one.

### Tests
- Behavioral only: input files → inventory, risk and outdated results.
- Fixtures are redacted copies of the real schemas on this machine. They break when an undocumented format changes.
