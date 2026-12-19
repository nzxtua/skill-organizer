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

/**
 * How well `query` matches `text` as an in-order subsequence; higher is better, -1 is no match.
 * Prefers a prefix, then a whole substring (at a word start first), then scattered letters.
 */
export function fuzzyScore(text: string, query: string): number {
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  if (!q) return 0;
  if (t.startsWith(q)) return 1000 - t.length;
  const sub = t.indexOf(q);
  if (sub > 0) return (/[\s\-_:/@.]/.test(t[sub - 1]) ? 600 : 500) - t.length;
  let score = 0;
  let at = -1;
  for (const ch of q) {
    const next = t.indexOf(ch, at + 1);
    if (next < 0) return -1;
    if (next === at + 1) score += 5;
    if (next === 0 || /[\s\-_:/@.]/.test(t[next - 1])) score += 10;
    score -= next - at - 1;
    at = next;
  }
  return score + 100 - t.length / 10;
}
