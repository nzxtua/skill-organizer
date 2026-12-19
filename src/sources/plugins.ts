import fs from 'node:fs';
import path from 'node:path';
import { type Env, pluginsDir } from '../env.ts';
import { exists, isDir, readJson, toArray } from '../fsutil.ts';
import type { Item, Tier } from '../types.ts';
import { hookItem, type Owner, readMarkdownComponents, readSkills } from './components.ts';
import { type McpConfig, mcpItem } from './mcp.ts';

/** Row shape of `claude plugin list --json` (only the fields used here). */
export interface PluginRow {
  id: string;
  version?: string;
  scope?: string;
  enabled?: boolean;
  installPath?: string;
  installedAt?: string;
  lastUpdated?: string;
  mcpServers?: Record<string, McpConfig>;
  displayName?: string;
  summary?: string;
  noteDetails?: { type: string; related?: string }[];
  notes?: string[];
}

interface InstallRecord {
  scope: string;
  installPath: string;
  version: string;
  installedAt?: string;
  lastUpdated?: string;
  gitCommitSha?: string;
  directoryRepositoryKey?: string;
}

export interface PluginContext {
  installed: Record<string, InstallRecord[]>;
  knownMarketplaces: Record<string, { source?: { source?: string } }>;
  directoryListings: any[];
  t3DisabledMcp: Set<string>;
  /** Synced plugin name → its page on claude.ai. */
  syncedPages: Map<string, string>;
}

export function loadPluginContext(env: Env, t3DisabledMcp: Set<string>): PluginContext {
  const dir = pluginsDir(env);
  return {
    installed: readJson<any>(path.join(dir, 'installed_plugins.json'))?.plugins ?? {},
    knownMarketplaces: readJson<any>(path.join(dir, 'known_marketplaces.json')) ?? {},
    directoryListings: readJson<any>(path.join(dir, 'plugin-directory-cache-v2.json'))?.listings ?? [],
    t3DisabledMcp,
    syncedPages: syncedPages(path.join(dir, 'synced')),
  };
}

/** Plugin rows from the CLI, or rebuilt from installed_plugins.json + synced dirs when the CLI is unavailable. */
export function readPluginRows(env: Env, ctx: PluginContext, warnings: string[]): PluginRow[] {
  const out = env.runClaude(['plugin', 'list', '--json']);
  if (out) {
    try {
      const parsed = JSON.parse(out);
      return Array.isArray(parsed) ? parsed : parsed.installed;
    } catch {
      /* fall through */
    }
  }
  warnings.push('`claude plugin list --json` failed; plugin list rebuilt from files (builtin plugins and enabled state may be missing).');
  const rows: PluginRow[] = [];
  for (const [id, recs] of Object.entries(ctx.installed)) {
    for (const r of recs) rows.push({ id, version: r.version, scope: r.scope, enabled: true, installPath: r.installPath, installedAt: r.installedAt, lastUpdated: r.lastUpdated });
  }
  const syncedRoot = path.join(pluginsDir(env), 'synced');
  for (const bucket of fs.existsSync(syncedRoot) ? fs.readdirSync(syncedRoot).filter((b) => !b.startsWith('.')) : []) {
    for (const entry of fs.readdirSync(path.join(syncedRoot, bucket))) {
      const p = path.join(syncedRoot, bucket, entry);
      const manifest = readJson<any>(path.join(p, '.claude-plugin', 'plugin.json'));
      if (isDir(p) && manifest?.name) rows.push({ id: `${manifest.name}@synced`, version: manifest.version, scope: 'synced', enabled: true, installPath: p });
    }
  }
  return rows;
}

function tierOf(marketplace: string, author: string | undefined, listing: any, ctx: PluginContext): Tier {
  if (marketplace === 'builtin') return 'builtin';
  if (marketplace === 'synced') return 'synced';
  if (ctx.knownMarketplaces[marketplace]?.source?.source === 'directory') return 'local';
  const anthropic = /^anthropic\b/i.test(author ?? '') || listing?.checks?.review?.by?.type === 'anthropic';
  if (marketplace === 'anthropic-plugin-directory' || marketplace === 'claude-plugins-official') return anthropic ? 'official' : 'reviewed';
  return 'community';
}

export function findListing(rec: InstallRecord | undefined, listings: any[]): any {
  if (!rec?.directoryRepositoryKey) return undefined;
  return listings.find((l) => {
    const repo = l?.source?.repository;
    if (!repo?.url) return false;
    const key = `${repo.url.replace(/^https?:\/\//, '').replace(/\.git$/, '')}#${repo.path ?? ''}`;
    return key === rec.directoryRepositoryKey;
  });
}

export function readPlugins(rows: PluginRow[], ctx: PluginContext): Item[] {
  const items: Item[] = [];
  for (const row of rows) {
    const at = row.id.lastIndexOf('@');
    const pluginName = at > 0 ? row.id.slice(0, at) : row.id;
    const marketplace = at > 0 ? row.id.slice(at + 1) : 'unknown';
    const rec = ctx.installed[row.id]?.find((r) => r.installPath === row.installPath) ?? ctx.installed[row.id]?.[0];
    const root = row.installPath;
    const manifest = root ? (readJson<any>(path.join(root, '.claude-plugin', 'plugin.json')) ?? {}) : {};
    const author = typeof manifest.author === 'string' ? manifest.author : manifest.author?.name;
    const listing = findListing(rec, ctx.directoryListings);
    const tier = tierOf(marketplace, author ?? (marketplace === 'builtin' ? 'Anthropic' : undefined), listing, ctx);
    const scope = marketplace === 'builtin' ? 'builtin' : row.scope === 'synced' ? 'synced' : (row.scope as Item['scope']) ?? 'user';

    const plugin: Item = {
      id: `plugin:${row.id}`,
      kind: 'plugin',
      name: row.displayName ?? pluginName,
      description: manifest.description ?? row.summary ?? listing?.summary,
      scope,
      tier,
      marketplace,
      author,
      repository: typeof manifest.repository === 'string' ? manifest.repository : manifest.repository?.url ?? listing?.source?.repository?.url,
      version: row.version,
      path: root,
      installedAt: row.installedAt ?? rec?.installedAt,
      updatedAt: row.lastUpdated ?? rec?.lastUpdated,
      enabled: row.enabled ?? 'unknown',
      usageKey: row.id,
      notes: [...(row.notes ?? [])],
      facts: {},
      commands: [],
    };
    const shadow = row.noteDetails?.find((n) => n.type === 'synced-plugin-shadowed');
    if (shadow?.related) plugin.shadowedBy = `plugin:${shadow.related}`;
    if (rec?.gitCommitSha) plugin.facts.pinnedSha = true;
    if (root && exists(path.join(root, 'monitors', 'monitors.json'))) plugin.facts.hasMonitors = true;
    if (root && isDir(path.join(root, 'bin'))) plugin.facts.hasBin = true;

    if (scope === 'synced') {
      plugin.commands.push({ label: 'Remove on claude.ai', command: ctx.syncedPages.get(pluginName) ?? 'https://claude.ai/customize' });
      plugin.notes.push('Synced from claude.ai: a local delete comes back on the next sync.');
    } else {
      const s = scope === 'builtin' ? '' : ` -s ${scope}`;
      plugin.commands.push({ label: 'Disable', command: `claude plugin disable ${row.id}${s}` });
      if (scope !== 'builtin') {
        plugin.commands.push({ label: 'Uninstall', command: `claude plugin uninstall ${row.id}${s}` });
        plugin.commands.push({ label: 'Update', command: `claude plugin update ${row.id}${s}` });
      }
    }
    items.push(plugin);

    if (!root || shadow) continue;
    const owner: Owner = { idPrefix: `${plugin.id}/`, scope: 'plugin', tier, parentId: plugin.id, usagePrefix: `${pluginName}:`, enabled: plugin.enabled, author };
    // Manifests often name the default folder again ("./skills/"): resolve to drop the duplicate.
    const dirs = (key: string, def: string) => [
      ...new Set([def, ...toArray<string>(manifest[key]).filter((v) => typeof v === 'string')].map((v) => path.resolve(root, v))),
    ];
    items.push(...readSkills(dirs('skills', 'skills'), owner));
    items.push(...readMarkdownComponents(dirs('commands', 'commands'), 'command', owner));
    items.push(...readMarkdownComponents(dirs('agents', 'agents'), 'agent', owner));
    items.push(...readMarkdownComponents(dirs('outputStyles', 'output-styles'), 'output-style', owner));

    const hookFiles = [path.join(root, 'hooks', 'hooks.json'), ...toArray<any>(manifest.hooks).filter((h) => typeof h === 'string').map((h: string) => path.join(root, h))];
    const seen = new Set<string>();
    for (const f of hookFiles) {
      const norm = path.normalize(f);
      if (seen.has(norm) || !exists(norm)) continue;
      seen.add(norm);
      const h = hookItem(readJson<any>(norm)?.hooks, path.relative(root, norm).split(path.sep).join('/'), norm, owner);
      if (h) items.push(h);
    }
    for (const inline of toArray<any>(manifest.hooks).filter((h) => h && typeof h === 'object')) {
      const h = hookItem(inline.hooks ?? inline, 'plugin.json hooks', path.join(root, '.claude-plugin', 'plugin.json'), owner);
      if (h) items.push(h);
    }

    for (const [name, cfg] of Object.entries(row.mcpServers ?? {})) {
      const m = mcpItem(name, cfg, owner, path.join(root, '.mcp.json'));
      if (ctx.t3DisabledMcp.has(`plugin:${pluginName}:${name}`)) {
        m.enabled = false;
        m.notes.push('Disabled in T3 Code (disabledAgentMcpServers)');
      }
      items.push(m);
    }
  }
  return items;
}

/**
 * Each synced plugin's own claude.ai page. A synced folder is named by the plugin's claude.ai id
 * (a `~gN` suffix marks the sync generation) and `<folder>.meta.json` beside it names its
 * marketplace. Keyed by plugin name: the CLI gives no install path for a shadowed synced plugin.
 */
function syncedPages(syncedRoot: string): Map<string, string> {
  const pages = new Map<string, string>();
  for (const bucket of isDir(syncedRoot) ? fs.readdirSync(syncedRoot).filter((b) => !b.startsWith('.')) : []) {
    const dir = path.join(syncedRoot, bucket);
    if (!isDir(dir)) continue;
    for (const metaFile of fs.readdirSync(dir).filter((f) => f.endsWith('.meta.json'))) {
      const folder = metaFile.slice(0, -'.meta.json'.length);
      const name = readJson<{ name?: string }>(path.join(dir, folder, '.claude-plugin', 'plugin.json'))?.name;
      const marketplace = readJson<{ marketplace_name?: string }>(path.join(dir, metaFile))?.marketplace_name;
      if (!name || !marketplace) continue;
      const id = folder.replace(/~g\d+$/, '');
      pages.set(name, `https://claude.ai/plugins/id/${encodeURIComponent(`${id}@${marketplace}`)}`);
    }
  }
  return pages;
}
