import type { Item, Snapshot } from '../../src/types.ts';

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
  !q || `${i.name} ${i.kind} ${i.marketplace ?? ''} ${i.description ?? ''}`.toLowerCase().includes(q);

/** The action the `c` key copies: the removing one when there is one. */
export const primaryCommand = (i: Item) => i.commands.find((c) => /Uninstall|Remove|Delete/.test(c.label)) ?? i.commands[0];
