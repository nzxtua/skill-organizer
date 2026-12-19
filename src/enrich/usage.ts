import path from 'node:path';
import type { Env } from '../env.ts';
import { readJson } from '../fsutil.ts';
import { STALE_AFTER_DAYS } from '../rules.ts';
import type { Item, UsageInfo, UsageStatus } from '../types.ts';

type UsageMap = Record<string, { usageCount?: number; lastUsedAt?: number }>;

export function loadUsage(env: Env): { skills: UsageMap; plugins: UsageMap } {
  const cj = readJson<any>(path.join(env.home, '.claude.json')) ?? {};
  return { skills: cj.skillUsage ?? {}, plugins: cj.pluginUsage ?? {} };
}

export function usageOf(item: Item, maps: { skills: UsageMap; plugins: UsageMap }): UsageInfo | undefined {
  if (!item.usageKey) return undefined;
  const raw = (item.kind === 'plugin' ? maps.plugins : maps.skills)[item.usageKey];
  if (!raw) return undefined;
  return {
    count: raw.usageCount ?? 0,
    lastUsedAt: raw.lastUsedAt ? new Date(raw.lastUsedAt).toISOString() : undefined,
  };
}

/**
 * Decide whether an item counts as used, stale, never used, or untracked.
 *
 * What the data looks like (observed in ~/.claude.json):
 * - skillUsage: only skills that were invoked at least once appear; usageCount >= 1.
 * - pluginUsage: every plugin that was ever LOADED appears, often with usageCount 0.
 *   Then lastUsedAt is the load time, not a use time.
 * - MCP servers, hooks and connectors have no usage tracking at all.
 *
 * `usage` is undefined when the item has no entry. `childUsages` has one entry per trackable
 * child of a plugin (its skills and commands), undefined where that child was never used.
 */
export function classifyUsage(item: Item, usage: UsageInfo | undefined, childUsages: (UsageInfo | undefined)[], now: Date): UsageStatus {
  if (!TRACKED_KINDS.has(item.kind) || item.scope === 'builtin') return 'untracked';
  // A plugin of only MCP servers or hooks may be in daily use; usage data can't tell.
  if (item.kind === 'plugin' && !childUsages.length && !usage?.count) return 'untracked';

  const lastUses = [usage, ...childUsages].filter((u) => u?.count && u.lastUsedAt).map((u) => Date.parse(u!.lastUsedAt!));
  const staleBefore = now.getTime() - STALE_AFTER_DAYS * 86_400_000;
  if (lastUses.length) return Math.max(...lastUses) >= staleBefore ? 'used' : 'stale';

  const since = item.installedAt ?? item.updatedAt;
  return since && Date.parse(since) >= staleBefore ? 'new' : 'never';
}

const TRACKED_KINDS = new Set<Item['kind']>(['plugin', 'skill', 'command']);
