# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Claude Code and T3 Code users who have installed many extensions (plugins, skills, MCP servers, hooks, agents, commands, connectors) and can no longer say from memory what they have. The audience is broad: it starts with power users who clone the repo, and it must also work for less technical users who cannot read a hook definition or an MCP config. Each user opens the dashboard occasionally (by hand, from `/inventory`, or after a weekly scheduled scan) to answer: what is installed, what is risky, what is unused, and what it costs per session.

## Product Purpose
Skill Organizer scans the local Claude Code / T3 Code setup and produces one self-contained HTML dashboard. It ranks removal candidates, explains the risk of each extension, shows usage and freshness, estimates per-session context cost, and gives the exact commands to clean up.

Success has three equal parts. The user leaves with:
1. a cleanup plan and the copied script that removes what they decided to remove;
2. a clear view of risky extensions (shell hooks, unpinned `npx`/`uvx` servers, plain-text secrets, silent file changes);
3. an understanding of where their per-session context tokens go.

## Positioning
- One local page covers outdated, risk, usage and context cost together, for both Claude Code and T3 Code. No other tool combines these.
- Strictly read-only: it never changes `~/.claude` or `~/.t3`, never starts MCP servers, and uploads nothing. Every change is a command the user copies and runs.
- Every risk level and every review score shows the reasons that produced it.

## Operating Context
- Opened from the browser or inside the T3 Code preview panel (a narrow pane is a real usage scene).
- Data comes from a Node collector (`npm run inventory`); the report lives at `~/.skill-organizer/report.html` and works offline.
- Optional weekly scan via Windows Task Scheduler; the next open shows a "changes since last scan" banner.
- Cleanup commands are pasted into a terminal (`claude plugin uninstall …`, `claude mcp remove …`, PowerShell `Remove-Item`). Synced items link to claude.ai, because a local delete returns on the next sync.

## Capabilities and Constraints
- Views: Review (ranked queue grouped as Remove or fix / Review / Minor), Tree (source → plugin → contents), All (sortable table), Context (treemap of token cost colored by usage).
- Cleanup plan (`p`), mark reviewed (`e`, returns when version, files or risk reasons change), copy actions, Markdown/CSV export, `Ctrl+K` command palette, URL-hash state, change banner.
- Risk levels: low, medium, high, critical. Weights live in `src/rules.ts`.
- One self-contained HTML file (React 19 + Vite single-file). No server, no ports, no background process.
- Windows first; macOS/Linux scheduling is on the roadmap.
- Terminology: extension, plugin, skill, MCP server, hook, agent, command, connector, scope (user / project / local / plugin / synced), review queue, cleanup plan, context cost, silent change (rug pull).

## Brand Commitments
- Name: Skill Organizer.
- Voice: plain, factual, short sentences (README style). Explains reasons; never alarmist. The tool advises, the user decides.

## Evidence on Hand
- Real-scan screenshots (anonymized): `docs/screenshots/review.png`, `table.png`, `context.png`, `plan.png`, `light.png`.
- Product decisions and rationale: `DECISIONS.md`.
- No user count, testimonials or benchmarks exist; do not invent them.

## Product Principles
1. **Advise, never act.** Show the exact command; the user runs it.
2. **Every verdict shows its reasons.** No bare scores or unexplained risk levels.
3. **Understandable without expertise.** A non-technical user must grasp why an item is flagged and what removing it does.
4. **Fast triage.** Keyboard-first flow from queue to plan to copied script.
5. **Local and private.** Nothing leaves the machine unless the user asks (`--online` version lookups only).

## Accessibility & Inclusion
- WCAG 2.2 AA: contrast, focus visibility, screen-reader labels.
- Keyboard-first: every action reachable by keyboard; shortcuts must not be the only path.
- Dark and light themes are both first-class; default follows the OS.
- Must stay usable in the narrow T3 Code preview pane.
