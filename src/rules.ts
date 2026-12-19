/**
 * All tunable judgement lives here: risk rules, review-queue weights, usage thresholds.
 */
import type { Item, RiskLevel } from './types.ts';

export const STALE_AFTER_DAYS = 30;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const LEVELS: RiskLevel[] = ['low', 'medium', 'high', 'critical'];
export const maxLevel = (a: RiskLevel, b: RiskLevel) => (LEVELS.indexOf(a) >= LEVELS.indexOf(b) ? a : b);

/** How risky an automatic shell hook is, by who wrote it. Your own files are only high when they change silently. */
const HOOK_LEVEL: Record<Item['tier'], RiskLevel> = {
  community: 'critical',
  unknown: 'critical',
  reviewed: 'high',
  synced: 'high',
  official: 'medium',
  builtin: 'medium',
  local: 'medium',
};

interface Rule {
  level: RiskLevel;
  when: (i: Item) => string | undefined;
}

/** Each rule returns a human reason when it fires. The item's level is the highest that fired. */
export const RISK_RULES: Rule[] = [
  {
    level: 'critical',
    when: (i) => (i.facts.literalSecretEnvKeys?.length ? `Secret stored in plain text: ${i.facts.literalSecretEnvKeys.join(', ')}` : undefined),
  },
  {
    level: 'high',
    when: (i) => (i.facts.unpinnedPackage ? `Fetches ${i.facts.unpinnedPackage} fresh on every start, with no version pin` : undefined),
  },
  { level: 'high', when: (i) => (i.facts.hasMonitors ? 'Runs background monitors' : undefined) },
  {
    level: 'high',
    when: (i) => (i.facts.scriptFiles?.length && i.facts.allowsBash ? 'Bundled scripts + allowed to run Bash without asking' : undefined),
  },
  { level: 'high', when: (i) => (i.hashChanged ? 'Files changed since last scan but the version did not' : undefined) },
  { level: 'medium', when: (i) => (i.tier === 'community' ? 'From a community marketplace' : undefined) },
  { level: 'medium', when: (i) => (i.facts.scriptFiles?.length ? `Bundles ${plural(i.facts.scriptFiles.length, 'script file')}` : undefined) },
  { level: 'medium', when: (i) => (i.facts.hasBin ? 'Adds executables to PATH (bin/)' : undefined) },
  { level: 'medium', when: (i) => (i.facts.mcpTransport === 'stdio' && !i.facts.unpinnedPackage ? 'Starts a local process (stdio MCP)' : undefined) },
  {
    level: 'medium',
    when: (i) => (i.kind === 'plugin' && i.tier === 'community' && !i.facts.pinnedSha ? 'Not pinned to a commit' : undefined),
  },
];

export function assessRisk(item: Item): { level: RiskLevel; reasons: string[] } {
  let level: RiskLevel = 'low';
  const reasons: string[] = [];
  const hooks = item.facts.hookCommands;
  if (hooks?.length) {
    level = HOOK_LEVEL[item.tier];
    reasons.push(`[${level}] Runs ${plural(hooks.length, 'shell hook')} automatically from ${/^[aeiou]/.test(item.tier) ? 'an' : 'a'} ${item.tier} source: ${hooks[0]}`);
  }
  for (const rule of RISK_RULES) {
    const reason = rule.when(item);
    if (reason) {
      level = maxLevel(level, rule.level);
      reasons.push(`[${rule.level}] ${reason}`);
    }
  }
  return { level, reasons };
}

export const SCORE_WEIGHTS = {
  risk: { critical: 40, high: 25, medium: 10, low: 0 } as Record<RiskLevel, number>,
  stale: 20,
  never: 25,
  shadowed: 30,
  outdated: 10,
  hashChanged: 15,
};

export function reviewScore(i: Item): NonNullable<Item['score']> {
  const parts: { label: string; points: number }[] = [];
  const add = (label: string, points: number) => points && parts.push({ label, points });
  if (i.risk) add(`${i.risk.level} risk`, SCORE_WEIGHTS.risk[i.risk.level]);
  if (i.usageStatus === 'stale') add(`unused > ${STALE_AFTER_DAYS}d`, SCORE_WEIGHTS.stale);
  if (i.usageStatus === 'never') add('never used', SCORE_WEIGHTS.never);
  if (i.shadowedBy) add('shadowed duplicate', SCORE_WEIGHTS.shadowed);
  if (i.outdated?.status === 'outdated') add('outdated', SCORE_WEIGHTS.outdated);
  if (i.hashChanged) add('changed silently', SCORE_WEIGHTS.hashChanged);
  return { total: parts.reduce((s, p) => s + p.points, 0), parts };
}
