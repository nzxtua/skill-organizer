import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { claudeDir, type Env, t3Dir } from '../env.ts';
import { isDir, readJson } from '../fsutil.ts';
import type { Item } from '../types.ts';
import { hookItem, type Owner, readMarkdownComponents, readSkills } from './components.ts';

const removeDirCommand = (p: string) => `Remove-Item -Recurse -Confirm -LiteralPath "${p}"`;

function withRemoveCommands(items: Item[]): Item[] {
  for (const i of items) {
    if (i.kind === 'hook' || !i.path) continue;
    i.commands.push({ label: 'Open folder', command: `explorer.exe "${i.kind === 'skill' ? i.path : path.dirname(i.path)}"` });
    i.commands.push({ label: 'Delete', command: removeDirCommand(i.path) });
  }
  return items;
}

/** Skills, agents, commands, output styles and settings hooks under one `.claude` folder. */
function readClaudeFolder(dotClaude: string, owner: Owner, settingsFiles: string[]): Item[] {
  const items = [
    ...readSkills([path.join(dotClaude, 'skills')], owner),
    ...readMarkdownComponents([path.join(dotClaude, 'agents')], 'agent', owner),
    ...readMarkdownComponents([path.join(dotClaude, 'commands')], 'command', owner),
    ...readMarkdownComponents([path.join(dotClaude, 'output-styles')], 'output-style', owner),
  ];
  withRemoveCommands(items);
  for (const file of settingsFiles) {
    const h = hookItem(readJson<any>(path.join(dotClaude, file))?.hooks, file, path.join(dotClaude, file), owner);
    if (h) {
      h.commands.push({ label: 'Edit settings', command: `code "${h.path}"` });
      items.push(h);
    }
  }
  return items;
}

export function readPersonal(env: Env): Item[] {
  const owner: Owner = { idPrefix: 'user:', scope: 'user', tier: 'local', usagePrefix: '', enabled: true };
  return readClaudeFolder(claudeDir(env), owner, ['settings.json']);
}

export function readProject(projectPath: string): Item[] {
  const dot = path.join(projectPath, '.claude');
  if (!isDir(dot)) return [];
  const owner: Owner = { idPrefix: `project:${projectPath}:`, scope: 'project', tier: 'local', projectPath, usagePrefix: '', enabled: true };
  return readClaudeFolder(dot, owner, ['settings.json', 'settings.local.json']);
}

/** Skills pushed from claude.ai into ~/.claude/skills/synced/<account>/. */
export function readSyncedSkills(env: Env): Item[] {
  const root = path.join(claudeDir(env), 'skills', 'synced');
  const items: Item[] = [];
  for (const bucket of isDir(root) ? fs.readdirSync(root).filter((b) => !b.startsWith('.')) : []) {
    const dir = path.join(root, bucket);
    const manifest = readJson<any>(path.join(dir, 'manifest.json'));
    const meta = new Map<string, any>((manifest?.skills ?? []).map((s: any) => [s.name, s]));
    const owner: Owner = { idPrefix: 'synced:', scope: 'synced', tier: 'synced', usagePrefix: 'anthropic-skills:', enabled: true };
    for (const item of readSkills([dir], owner)) {
      const m = meta.get(item.name);
      if (m?.updatedAt) item.updatedAt = m.updatedAt;
      item.description ??= m?.description;
      item.author = m?.source === 'anthropic-example' ? 'Anthropic' : m?.source;
      if (item.author === 'Anthropic') item.tier = 'official';
      item.notes.push('Synced from claude.ai: a local delete comes back on the next sync.');
      item.commands.push({ label: 'Remove on claude.ai', command: 'https://claude.ai/customize' });
      items.push(item);
    }
  }
  return items;
}

export function readConnectors(env: Env): Item[] {
  const cj = readJson<any>(path.join(env.home, '.claude.json')) ?? {};
  return (cj.claudeAiMcpEverConnected ?? []).map((full: string): Item => ({
    id: `connector:${full}`,
    kind: 'connector',
    name: full.replace(/^claude\.ai\s+/, ''),
    description: 'Remote connector, configured on claude.ai',
    scope: 'remote',
    tier: 'unknown',
    enabled: 'unknown',
    notes: ['Only the name is stored locally; manage it on claude.ai.'],
    facts: {},
    commands: [{ label: 'Manage on claude.ai', command: 'https://claude.ai/settings/connectors' }],
  }));
}

export function readT3DisabledMcp(env: Env): Set<string> {
  return new Set(readJson<any>(path.join(t3Dir(env), 'userdata', 'settings.json'))?.disabledAgentMcpServers ?? []);
}

/** Throwaway folders Claude Desktop and T3 create for project-less chats. */
const EPHEMERAL = /[\\/](scratch-workspaces|\.t3[\\/]scratch)([\\/]|$)/i;

/** Folders Claude Code has run in (from ~/.claude.json) plus T3 projects, deduped and existing only. */
export function discoverProjects(env: Env, warnings: string[]): string[] {
  const cj = readJson<any>(path.join(env.home, '.claude.json')) ?? {};
  const candidates = [...Object.keys(cj.projects ?? {}), ...readT3Projects(env, warnings), ...env.extraProjects];
  const seen = new Map<string, string>();
  for (const c of candidates) {
    const p = path.resolve(c);
    const key = p.toLowerCase();
    if (!seen.has(key) && !EPHEMERAL.test(p) && isDir(p)) seen.set(key, p);
  }
  return [...seen.values()].sort();
}

function readT3Projects(env: Env, warnings: string[]): string[] {
  const dbPath = path.join(t3Dir(env), 'userdata', 'statev2.sqlite');
  if (!fs.existsSync(dbPath)) return [];
  try {
    const db = new DatabaseSync(dbPath, { readOnly: true });
    const rows = db.prepare('SELECT workspace_root FROM projection_projects WHERE deleted_at IS NULL').all() as { workspace_root: string }[];
    db.close();
    return rows.map((r) => r.workspace_root);
  } catch (e) {
    warnings.push(`T3 project list unreadable: ${(e as Error).message}`);
    return [];
  }
}
