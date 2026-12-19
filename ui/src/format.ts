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
export const reasonText = (r: string) => r.replace(/^\[\w+\]\s*/, '');
export const oneLine = (i: Item, now: string) => i.score?.parts.map((p) => p.label).join(' · ') || usageLabel(i, now);
