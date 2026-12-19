import path from 'node:path';
import { asString, parseFrontmatter } from '../frontmatter.ts';
import { isDir, listDirs, listFiles, mtimeIso, readText, toArray, walkFiles } from '../fsutil.ts';
import type { Item, ItemKind, Scope, Tier } from '../types.ts';

/** Shared context for items found inside one owner (a plugin, ~/.claude, or a project's .claude). */
export interface Owner {
  idPrefix: string;
  scope: Scope;
  tier: Tier;
  parentId?: string;
  projectPath?: string;
  /** Prefix of keys in ~/.claude.json skillUsage, e.g. "mattpocock-skills:" for plugin skills. */
  usagePrefix: string;
  enabled: boolean | 'unknown';
  author?: string;
}

const SCRIPT_EXT = /\.(py|sh|bash|js|mjs|cjs|ts|ps1|psm1|bat|cmd|exe|dll|rb|pl)$/i;

export function baseItem(owner: Owner, kind: ItemKind, name: string, p: string): Item {
  return {
    id: `${owner.idPrefix}${kind}:${name}`,
    kind,
    name,
    scope: owner.scope,
    projectPath: owner.projectPath,
    parentId: owner.parentId,
    tier: owner.tier,
    author: owner.author,
    path: p,
    updatedAt: mtimeIso(p),
    enabled: owner.enabled,
    notes: [],
    facts: {},
    commands: [],
  };
}

export function readSkills(dirs: string[], owner: Owner): Item[] {
  const items: Item[] = [];
  for (const dir of dirs) {
    for (const name of listDirs(dir)) {
      const skillDir = path.join(dir, name);
      const text = readText(path.join(skillDir, 'SKILL.md'));
      if (text === undefined) continue;
      const fm = parseFrontmatter(text);
      const skillName = asString(fm.name) || name;
      const item = baseItem(owner, 'skill', skillName, skillDir);
      item.description = asString(fm.description);
      item.usageKey = owner.usagePrefix + skillName;
      const tools = toArray(fm['allowed-tools']).join(',');
      const scripts = walkFiles(skillDir).filter((f) => SCRIPT_EXT.test(f));
      if (scripts.length) item.facts.scriptFiles = scripts;
      if (/\bBash\b/.test(tools)) item.facts.allowsBash = true;
      items.push(item);
    }
  }
  return items;
}

/** Agents, commands and output styles are single markdown files. */
export function readMarkdownComponents(dirs: string[], kind: ItemKind, owner: Owner): Item[] {
  const items: Item[] = [];
  for (const dir of dirs) {
    if (!isDir(dir)) continue;
    for (const file of listFiles(dir, '.md')) {
      const p = path.join(dir, file);
      const fm = parseFrontmatter(readText(p) ?? '');
      const name = asString(fm.name) || file.replace(/\.md$/, '');
      const item = baseItem(owner, kind, name, p);
      item.description = asString(fm.description);
      if (kind === 'command') item.usageKey = owner.usagePrefix + name;
      if (/\bBash\b/.test(toArray(fm['allowed-tools'] ?? fm.tools).join(','))) item.facts.allowsBash = true;
      items.push(item);
    }
  }
  return items;
}

type HookConfig = Record<string, { matcher?: string; hooks?: { type?: string; command?: string }[] }[]>;

/** One item per hooks source, listing every shell command it runs. */
export function hookItem(config: HookConfig | undefined, name: string, p: string, owner: Owner): Item | undefined {
  if (!config || typeof config !== 'object') return undefined;
  const commands: string[] = [];
  for (const [event, groups] of Object.entries(config)) {
    for (const g of toArray(groups)) {
      for (const h of toArray(g?.hooks)) {
        if (h?.type === 'command' && h.command) commands.push(`${event}${g.matcher ? `(${g.matcher})` : ''}: ${h.command}`);
      }
    }
  }
  if (!Object.keys(config).length) return undefined;
  const item = baseItem(owner, 'hook', name, p);
  item.description = `Hooks on ${Object.keys(config).join(', ')}`;
  if (commands.length) item.facts.hookCommands = commands;
  return item;
}
