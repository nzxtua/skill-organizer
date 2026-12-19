---
name: inventory
description: Scan installed Claude Code / T3 Code extensions (plugins, skills, MCP servers, hooks, agents, commands, connectors) and open the skill-organizer review dashboard. Use when the user asks to review, audit, clean up or list their extensions, skills, plugins or MCP servers, or asks what is outdated, unused or risky.
---

# inventory

Run the read-only collector and open the dashboard. When you install this skill, replace the placeholder path with your clone's folder:

```bash
npm --prefix "<path to your skill-organizer clone>" run inventory
```

- Add `-- --online` to also check npm for MCP server updates.
- Add `-- --project "<path>"` to include a folder Claude Code has not run in yet.

After it finishes, report in two or three lines: the snapshot's top review candidates printed by the command, any `!` warnings, and the `Since …` change line if present. Do not remove or change anything yourself: the dashboard gives the user the exact commands to copy.
