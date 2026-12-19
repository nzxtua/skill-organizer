import type { Item, ItemKind, RiskLevel, Snapshot } from '../../src/types.ts';

export interface Model {
  snap: Snapshot;
  byId: Map<string, Item>;
  children: Map<string, Item[]>;
  topLevel: Item[];
  queue: Item[];
  /** Estimated session tokens per item id, see contextTokens. */
  tokens: Map<string, number>;
  /** All items' session tokens together. */
  totalTokens: number;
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
  const model: Model = { snap, byId, children, topLevel, queue, tokens: new Map(), totalTokens: 0 };
  for (const i of snap.items) model.tokens.set(i.id, contextTokens(i, model));
  model.totalTokens = topLevel.reduce((sum, i) => sum + model.tokens.get(i.id)!, 0);
  return model;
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

/** Kinds whose name and description sit in the system prompt of every session. */
const LISTED = new Set<Item['kind']>(['skill', 'agent', 'command']);
/** Rough tokens per character for English prose. */
const CHARS_PER_TOKEN = 4;

/**
 * Estimated tokens an item adds to every session: its listing line, or for a plugin the sum of
 * what it brings in. Disabled items cost nothing. MCP tool schemas are not scanned, so they count 0.
 */
export function contextTokens(i: Item, model: Model): number {
  if (i.enabled === false) return 0;
  if (LISTED.has(i.kind)) return Math.ceil((i.name.length + (i.description?.length ?? 0)) / CHARS_PER_TOKEN);
  return (model.children.get(i.id) ?? []).reduce((sum, c) => sum + contextTokens(c, model), 0);
}

/** A shell script that removes the planned items. Actions that are links become comments. */
export function planScript(items: Item[]): string {
  const lines = items.map((i) => {
    const cmd = primaryCommand(i);
    if (!cmd) return `# ${i.name}: no remove action`;
    return /^https?:\/\//.test(cmd.command) ? `# ${i.name}: ${cmd.label} at ${cmd.command}` : cmd.command;
  });
  return ['# Skill Organizer cleanup plan', ...lines].join('\n');
}

export const tokensLabel = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

const EXPORT_COLUMNS: [string, (i: Item, m: Model) => string | number][] = [
  ['Name', (i) => i.name],
  ['Kind', (i) => i.kind],
  ['Scope', (i) => i.scope],
  ['Parent', (i, m) => (i.parentId ? (m.byId.get(i.parentId)?.name ?? '') : '')],
  ['Risk', (i) => i.risk?.level ?? ''],
  ['Usage', (i) => i.usageStatus ?? ''],
  ['Score', (i) => i.score?.total ?? 0],
  ['Tokens', (i, m) => m.tokens.get(i.id) ?? 0],
  ['Version', (i) => i.version ?? ''],
  ['Path', (i) => i.path ?? ''],
];

/** RFC 4180 CSV: fields with commas, quotes or line breaks are quoted, inner quotes doubled. */
export function toCsv(items: Item[], model: Model): string {
  const cell = (v: string | number) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [EXPORT_COLUMNS.map(([h]) => h), ...items.map((i) => EXPORT_COLUMNS.map(([, get]) => get(i, model)))].map((r) => r.map(cell).join(',')).join('\r\n');
}

/** A GitHub-flavored Markdown table, without the path column, for pasting into notes or issues. */
export function toMarkdown(items: Item[], model: Model): string {
  const cols = EXPORT_COLUMNS.filter(([h]) => h !== 'Path');
  const cell = (v: string | number) => String(v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  return [
    `| ${cols.map(([h]) => h).join(' | ')} |`,
    `|${cols.map(() => ' --- ').join('|')}|`,
    ...items.map((i) => `| ${cols.map(([, get]) => cell(get(i, model))).join(' | ')} |`),
  ].join('\n');
}
