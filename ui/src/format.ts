import type { Item } from '../../src/types.ts';

export function ago(iso: string | undefined, now: string): string {
  if (!iso) return '—';
  const d = (Date.parse(now) - Date.parse(iso)) / 86_400_000;
  if (d < 1) return 'today';
  if (d < 2) return 'yesterday';
  if (d < 45) return `${Math.round(d)}d ago`;
  if (d < 400) return `${Math.round(d / 30)}mo ago`;
  return `${(d / 365).toFixed(1)}y ago`;
}

export function usageLabel(i: Item, now: string): string {
  switch (i.usageStatus) {
    case 'used':
      return `used ${ago(i.usage?.lastUsedAt, now)}`;
    case 'stale':
      return `unused since ${ago(i.usage?.lastUsedAt, now)}`;
    case 'never':
      return 'never used';
    case 'new':
      return 'new, not used yet';
    default:
      return 'usage not tracked';
  }
}

export const whereLabel = (i: Item) =>
  i.scope === 'project' || i.scope === 'local' ? `${i.scope} · ${i.projectPath?.split(/[\\/]/).pop()}` : i.scope;

export const reasonLevel = (r: string) => /^\[(\w+)\]/.exec(r)?.[1] ?? 'low';
const SEVERITY = ['critical', 'high', 'medium', 'low'];
/** Risk reasons, most severe first. */
export const bySeverity = (reasons: string[]) => [...reasons].sort((a, b) => SEVERITY.indexOf(reasonLevel(a)) - SEVERITY.indexOf(reasonLevel(b)));

/**
 * Splits a reason into prose, the hook command it quotes (if any) and the child it came from
 * (`… — skill name`, added when a plugin inherits its children's reasons).
 */
export function reasonParts(r: string): { text: string; code?: string; from?: string } {
  let text = reasonText(r);
  let from: string | undefined;
  const dash = text.lastIndexOf(' — ');
  if (dash > 0 && /^(skill|mcp|hook|agent|command|output-style) /.test(text.slice(dash + 3))) {
    from = text.slice(dash + 3);
    text = text.slice(0, dash);
  }
  const hook = /^(Runs .+? source): (.+)$/.exec(text);
  return hook ? { text: hook[1], code: hook[2], from } : { text, from };
}

export const reasonText = (r: string) => r.replace(/^\[\w+\]\s*/, '');
export const oneLine = (i: Item, now: string) => i.score?.parts.map((p) => p.label).join(' · ') || usageLabel(i, now);
