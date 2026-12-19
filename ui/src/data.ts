import type { Item, ItemKind, RiskLevel, Snapshot } from '../../src/types.ts';

export interface Model {
  snap: Snapshot;
  byId: Map<string, Item>;
  children: Map<string, Item[]>;
  topLevel: Item[];
  queue: Item[];
}

export function buildModel(snap: Snapshot): Model {
  const byId = new Map(snap.items.map((i) => [i.id, i]));
  const children = new Map<string, Item[]>();
  for (const i of snap.items) {
    if (!i.parentId) continue;
    const list = children.get(i.parentId) ?? [];
    list.push(i);
    children.set(i.parentId, list);
  }
  const topLevel = snap.items.filter((i) => !i.parentId);
  const queue = topLevel
    .filter((i) => i.kind !== 'connector' && (i.score?.total ?? 0) > 0)
    .sort((a, b) => b.score!.total - a.score!.total || a.name.localeCompare(b.name));
  return { snap, byId, children, topLevel, queue };
}

export const QUEUE_GROUPS: [string, (score: number) => boolean][] = [
  ['Remove or fix', (s) => s >= 30],
  ['Review', (s) => s >= 15 && s < 30],
  ['Minor', (s) => s < 15],
];

export const matches = (i: Item, q: string) =>
  !q ||
  [i.name, i.kind, i.scope, i.marketplace, i.author, i.projectPath, i.description].join(' ').toLowerCase().includes(q);

export interface Filters {
  query: string;
  kinds: Set<ItemKind>;
  risks: Set<RiskLevel>;
}

/** Whether an item passes the filters. `ignore` leaves one facet out, to count that facet's options. */
export const passes = (i: Item, f: Filters, ignore?: 'kind' | 'risk') =>
  matches(i, f.query) &&
  (ignore === 'kind' || !f.kinds.size || f.kinds.has(i.kind)) &&
  (ignore === 'risk' || !f.risks.size || f.risks.has(i.risk?.level ?? 'low'));

/** The action the `c` key copies: the removing one when there is one. */
export const primaryCommand = (i: Item) => i.commands.find((c) => /Uninstall|Remove|Delete/.test(c.label)) ?? i.commands[0];

/** Items the user marked as reviewed: id → the fingerprint they had then. */
export type ReviewedStore = Record<string, string>;

/**
 * What a review decision applies to. A new version, changed files or a new score reason
 * changes the fingerprint, so the item comes back to the queue.
 */
export const fingerprint = (i: Item) =>
  [i.hash ?? i.version ?? i.updatedAt ?? '', ...(i.score?.parts.map((p) => p.label).sort() ?? [])].join('|');

export const isReviewed = (i: Item, store: ReviewedStore) => store[i.id] === fingerprint(i);
