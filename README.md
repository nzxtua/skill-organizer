<h1 align="center">Skill Organizer</h1>

<p align="center">
  <b>See every Claude Code extension you have installed. Find out which ones are risky, unused, outdated or costing you context, and get the commands to clean them up.</b>
</p>

<p align="center">
  <img alt="Node 24+" src="https://img.shields.io/badge/node-%E2%89%A524-5ee1c6">
  <img alt="Read-only" src="https://img.shields.io/badge/mode-read--only-8b7cff">
  <img alt="No runtime dependencies" src="https://img.shields.io/badge/runtime%20deps-0-5ee1c6">
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%20first-8b7cff">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-5ee1c6"></a>
</p>

<p align="center">
  <img src="docs/screenshots/review.png" alt="Review queue: removal candidates ranked by score, with the selected plugin's details, risk signals and context cost" width="900">
</p>

## Contents

- [Why](#why)
- [Features](#features)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Usage](#usage)
- [How it works](#how-it-works)
- [Safety](#safety)
- [Development](#development)
- [Roadmap](#roadmap)
- [License](#license)

## Why

Plugins, skills, MCP servers, hooks and agents build up quickly. After a few months, nobody can answer these questions from memory:

- **What is actually installed?** Plugins bring in skills, agents, hooks and MCP servers. Your claude.ai account syncs more. Each project adds its own.
- **What runs code on my machine?** Hooks and stdio MCP servers run shell commands. An unpinned `npx` server can change its code at any time.
- **What do I never use?** Claude Code counts how often you use each skill and plugin, but it does not show you those numbers.
- **What does it cost me?** The name and description of every skill, agent and command go into the system prompt of **every session**. Fifty unused skills can take thousands of tokens that you pay for each time.

Skill Organizer answers all four questions in one local page. It never changes anything itself: it shows you the exact command to run, and you decide.

## Features

### Triage
- **Review queue.** It ranks removal candidates by score and groups them into *Remove or fix*, *Review* and *Minor*. Each candidate shows the reasons behind its score.
- **Risk levels with reasons.** There are four levels: low, medium, high and critical. The reasons include shell hooks, unpinned `npx`/`uvx` MCP servers, plain-text secrets in `env`, skills that bundle scripts and allow `Bash`, and community sources.
- **Silent-change detection.** It hashes every extension folder. A plugin whose files changed while its version stayed the same is flagged as a possible rug pull.
- **Usage.** It reads the Claude Code usage counters and marks each item as used, unused for 30+ days, never used or new.
- **Duplicates.** It flags a synced plugin that an installed plugin with the same name hides.
- **Freshness.** It compares installed versions with the local marketplace caches, offline. Add `--online` to also check npm.

### Context budget
- **Context cost per item.** It estimates how many tokens each skill, agent, command and plugin adds to every session.
- **Context tab.** A treemap shows where your context goes. Tile size is the token cost and tile color is usage, so large red tiles are the expensive ones that you never use.
- **Plan everything never used** with one click from the treemap.

### Cleanup
- **Cleanup plan.** Press `p` on any item to collect it. The plan shows how many tokens per session the removals free, and **Copy script** gives you one shell script with all the remove commands.
- **Copy actions.** Every item has ready commands such as `claude plugin uninstall …` and `claude mcp remove …`. For synced items, it links to the plugin's own page on claude.ai, because a local delete comes back on the next sync.
- **Mark reviewed.** Press `e` to hide an item from the queue. The item returns if its version, its files or its risk reasons change.

### Browsing
- **Four views.** *Review* (the queue), *Tree* (source → plugin → contents), *All* (a sortable table) and *Context* (the treemap).
- **Filters.** Risk and kind chips show live counts. Search matches name, author, scope, project and description, and highlights the match.
- **Export.** Copy the rows on screen as a Markdown table, or download them as CSV. Both keep the current filters.
- **Command palette.** `Ctrl+K` jumps to any extension by a few letters of its name, or runs an action.
- **Keyboard first.** `j`/`k` move, `c` copies the main action, `e` marks reviewed, `p` adds to the plan, `/` searches, `1`–`4` switch tabs and `Esc` closes.
- **Linkable state.** The URL hash keeps the current tab and item, so a reload returns you to the same place.
- **Change banner.** It shows what was added, removed, updated or changed silently since the last scan.
- **Dark and light themes.** The page follows your OS theme until you pick one.

## Screenshots

| Context: where your tokens go | All: sortable inventory with details |
| :---: | :---: |
| <img src="docs/screenshots/context.png" alt="Treemap of per-session token cost, colored by usage" width="440"> | <img src="docs/screenshots/table.png" alt="Table sorted by context cost with the detail pane open" width="440"> |
| **Cleanup plan: one script, tokens freed** | **Light theme and field help** |
| <img src="docs/screenshots/plan.png" alt="Cleanup plan panel listing planned removals and the tokens they free" width="440"> | <img src="docs/screenshots/light.png" alt="Light theme with a tooltip that explains each usage value and highlights the current one" width="440"> |

> The screenshots come from a real scan. Home paths and project names are anonymized.

## Quick start

**You need** Node.js 24 or later, and Claude Code installed (`claude` on your `PATH`).

```bash
git clone https://github.com/nzxtua/skill-organizer.git
cd skill-organizer
npm install
npm run build        # bundles the dashboard into dist/index.html
npm run inventory    # scans, writes the report and opens it in your browser
```

The report is one self-contained HTML file at `~/.skill-organizer/report.html`. It works offline, and you can open it again at any time.

### Use it from Claude Code

Copy `skill/inventory` to `~/.claude/skills/inventory`. Then replace the placeholder path in its `SKILL.md` with the folder of your clone. After that, ask Claude to *"review my extensions"* or run `/inventory`.

## Usage

```bash
npm run inventory                          # scan + open the dashboard
npm run collect                            # scan + write the report, do not open it
npm run inventory -- --online              # also check npm for MCP server updates
npm run inventory -- --project "D:/code/x" # include a folder Claude Code has not run in yet
npm run schedule                           # Windows: add a weekly scan in Task Scheduler
npm run unschedule                         # remove that scan
```

The terminal also prints the top review candidates and any warnings.

## How it works

```
 ~/.claude, ~/.claude.json,        ┌───────────┐   snapshot.json   ┌──────────────────────┐
 plugin caches, project folders ──▶│ collector │──────────────────▶│ report.html (React)  │
 `claude plugin list --json`       │  (Node)   │  ~/.skill-organizer│ one file, data inside│
 T3 Code settings                  └───────────┘   keeps last 30   └──────────────────────┘
                                         │
                            rules.ts: risk + score weights
```

- **Collector** (`src/`). Reads the installed plugins, skills, MCP servers, hooks, agents, commands, output styles and claude.ai connectors in user, project, local, plugin and synced scope. It also adds usage counters, freshness and directory hashes.
- **Rules** (`src/rules.ts`). All risk and score weights live in this one file.
- **Snapshots.** The collector stores each scan in `~/.skill-organizer/snapshots/` and keeps the last 30. It compares two scans to build the change banner and to detect silent changes.
- **Dashboard** (`ui/`). React 19, bundled into one HTML file with Vite and `vite-plugin-singlefile`. It needs no server, opens no ports and runs no background process.

The design decisions and the reasons for them are in [DECISIONS.md](DECISIONS.md).

## Safety

- **Read-only.** It never writes to `~/.claude` or `~/.t3`. Every change is a command that you copy and run yourself.
- **Never executes extensions.** It does not start MCP servers and does not call `claude mcp list`, because that command starts every server.
- **Local only.** Nothing is uploaded. `--online` makes only version lookups to the npm registry.
- **Your data stays out of the repo.** Snapshots and the report live under `~/.skill-organizer/`.

## Development

```bash
npm run dev        # dashboard with hot reload, fed by your newest snapshot
npm test           # node:test, behavioral tests against a fixture home folder
npm run typecheck  # tsc --noEmit
```

Node runs the TypeScript sources directly, so there is no build step for the collector. Tests run against a fake home folder in `test/fixtures/home` and never touch your real configuration.

## Roadmap

- [ ] Optional offline Cisco `skill-scanner` run that can only raise a risk level
- [ ] `--online` checks for GitHub-hosted skills and marketplaces, and for PyPI (`uvx`) servers
- [ ] Context cost of MCP tool schemas
- [ ] macOS and Linux scheduling

## License

[MIT](LICENSE)
