import path from 'node:path';
import { classifyUsage, loadUsage, usageOf } from './enrich/usage.ts';
import { marketplaceFreshness, mcpNpmOutdated, pluginOutdated } from './enrich/outdated.ts';
import type { Env } from './env.ts';
import { assessRisk, maxLevel, reviewScore } from './rules.ts';
import { contentHash, diffAgainst, loadPrevious } from './snapshot.ts';
import { discoverProjects, readConnectors, readPersonal, readProject, readSyncedSkills, readT3DisabledMcp } from './sources/local.ts';
import { readConfiguredMcp } from './sources/mcp.ts';
import { loadPluginContext, readPluginRows, readPlugins } from './sources/plugins.ts';
import type { Item, Snapshot } from './types.ts';

const STALE_CACHE_DAYS = 7;

export async function collect(env: Env): Promise<Snapshot> {
  const warnings: string[] = [];
  const projects = discoverProjects(env, warnings).filter((p) => path.resolve(p).toLowerCase() !== path.resolve(env.home).toLowerCase());
  const ctx = loadPluginContext(env, readT3DisabledMcp(env));

  const items: Item[] = [
    ...readPlugins(readPluginRows(env, ctx, warnings), ctx),
    ...readPersonal(env),
    ...readSyncedSkills(env),
    ...projects.flatMap(readProject),
    ...readConfiguredMcp(path.join(env.home, '.claude.json'), projects),
    ...readConnectors(env),
  ];
  const byId = new Map(items.map((i) => [i.id, i]));
  const children = (id: string) => items.filter((i) => i.parentId === id);

  const usage = loadUsage(env);
  for (const item of items) {
    const parent = item.parentId ? byId.get(item.parentId) : undefined;
    if (parent) item.version ??= parent.version;
    item.usage = usageOf(item, usage);
    item.hash = contentHash(item);
    if (item.kind === 'plugin') item.outdated = pluginOutdated(item, env, ctx);
    if (env.online && item.kind === 'mcp') item.outdated = (await mcpNpmOutdated(item)) ?? item.outdated;
  }
  for (const item of items) {
    const childUsages = item.kind === 'plugin' ? children(item.id).filter((c) => c.usageKey).map((c) => c.usage) : [];
    item.usageStatus = classifyUsage(item, item.usage, childUsages, env.now);
  }

  const prev = loadPrevious(env);
  const changes = prev ? diffAgainst(items, prev) : undefined;

  for (const item of items) item.risk = assessRisk(item);
  // A plugin is as risky as the worst thing it brings in.
  for (const plugin of items.filter((i) => i.kind === 'plugin')) {
    for (const c of children(plugin.id)) {
      if (!c.risk || c.risk.level === 'low') continue;
      plugin.risk!.level = maxLevel(plugin.risk!.level, c.risk.level);
      plugin.risk!.reasons.push(...c.risk.reasons.map((r) => `${r} — ${c.kind} ${c.name}`));
    }
  }
  for (const item of items) item.score = reviewScore(item);

  for (const [mkt, at] of Object.entries(marketplaceFreshness(env))) {
    if (at && env.now.getTime() - Date.parse(at) > STALE_CACHE_DAYS * 86_400_000) {
      warnings.push(`Marketplace data for ${mkt} is from ${at.slice(0, 10)}; outdated checks may lag. Run \`claude plugin marketplace update\`.`);
    }
  }

  const version = env.runClaude(['--version'])?.trim().split(/\s/)[0];
  return { schema: 1, createdAt: env.now.toISOString(), host: { claudeVersion: version }, projects, items, warnings, changes };
}
