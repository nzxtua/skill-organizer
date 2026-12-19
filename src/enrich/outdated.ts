import path from 'node:path';
import { type Env, pluginsDir } from '../env.ts';
import { readJson } from '../fsutil.ts';
import { findListing, type PluginContext } from '../sources/plugins.ts';
import type { Item, OutdatedInfo } from '../types.ts';

const short = (sha?: string) => sha?.slice(0, 12);

/** Offline check: installed plugin vs the marketplace data Claude Code already cached. */
export function pluginOutdated(item: Item, env: Env, ctx: PluginContext): OutdatedInfo {
  const rowId = item.id.replace(/^plugin:/, '');
  const rec = ctx.installed[rowId]?.[0];
  const installed = short(rec?.gitCommitSha) ?? item.version;
  if (!rec) return { status: 'unknown', installed: item.version, via: item.scope === 'synced' ? 'managed by claude.ai' : 'no install record' };

  if (item.marketplace === 'anthropic-plugin-directory') {
    const listing = findListing(rec, ctx.directoryListings);
    const latest = listing?.source?.repository?.reviewed_commit;
    if (!latest || !rec.gitCommitSha) return { status: 'unknown', installed, via: 'not in directory cache' };
    return { status: latest === rec.gitCommitSha ? 'current' : 'outdated', installed, latest: short(latest), via: 'directory cache' };
  }

  const mkt = ctx.knownMarketplaces[item.marketplace ?? ''] as any;
  const mktRoot = mkt?.installLocation as string | undefined;
  const entry = mktRoot
    ? readJson<any>(path.join(mktRoot, '.claude-plugin', 'marketplace.json'))?.plugins?.find((p: any) => p.name === rowId.split('@')[0])
    : undefined;
  if (!entry) return { status: 'unknown', installed, via: 'not in marketplace.json' };
  const sha = typeof entry.source === 'object' ? entry.source.sha : undefined;
  if (sha && rec.gitCommitSha) {
    return { status: sha === rec.gitCommitSha ? 'current' : 'outdated', installed, latest: short(sha), via: 'marketplace.json sha' };
  }
  if (entry.version && rec.version) {
    const current = rec.version === entry.version || rec.version.startsWith(`${entry.version}-`);
    return { status: current ? 'current' : 'outdated', installed: rec.version, latest: entry.version, via: 'marketplace.json version' };
  }
  return { status: 'unknown', installed, via: 'marketplace entry has no version or sha' };
}

/** Online check for an MCP server pinned to an npm version (`npx pkg@1.2.3`). Only runs with --online. */
export async function mcpNpmOutdated(item: Item): Promise<OutdatedInfo | undefined> {
  const [cmd, ...args] = item.facts.mcpCommand?.split(' ') ?? [];
  if (!cmd || !/^(npx|bunx|pnpx)(\.cmd)?$/i.test(path.basename(cmd)) || item.facts.unpinnedPackage) return undefined;
  const spec = args.find((a) => !a.startsWith('-'));
  const at = spec?.lastIndexOf('@') ?? -1;
  if (!spec || at <= 0) return undefined;
  const [name, installed] = [spec.slice(0, at), spec.slice(at + 1)];
  try {
    const res = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2f')}/latest`, { signal: AbortSignal.timeout(8000) });
    const latest = res.ok ? ((await res.json()) as any).version : undefined;
    if (!latest) return undefined;
    return { status: latest === installed ? 'current' : 'outdated', installed, latest, via: 'npm registry' };
  } catch {
    return undefined;
  }
}

export function marketplaceFreshness(env: Env): Record<string, string | undefined> {
  const km = readJson<any>(path.join(pluginsDir(env), 'known_marketplaces.json')) ?? {};
  const dc = readJson<any>(path.join(pluginsDir(env), 'plugin-directory-cache-v2.json'));
  return {
    ...Object.fromEntries(Object.entries<any>(km).map(([k, v]) => [k, v.lastUpdated])),
    'anthropic-plugin-directory': dc?.fetchedAt,
  };
}
