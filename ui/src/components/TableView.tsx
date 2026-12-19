import { Highlight } from './Highlight.tsx';
import { useEffect, useRef, useState } from 'react';
import type { Item } from '../../../src/types.ts';
import { type Model, QUEUE_GROUPS, tokensLabel } from '../data.ts';
import { ago, usageLabel, whereLabel } from '../format.ts';

const LEVELS = ['low', 'medium', 'high', 'critical'];
/** Columns hidden while the detail pane is open. */
const OPTIONAL = new Set(['scope', 'tier', 'fresh', 'updated']);
const COLUMNS: [string, string, (i: Item, m: Model) => string | number][] = [
  ['name', 'Name', (i) => i.name.toLowerCase()],
  ['kind', 'Kind', (i) => i.kind],
  ['scope', 'Scope', whereLabel],
  ['tier', 'Tier', (i) => i.tier],
  ['risk', 'Risk', (i) => LEVELS.indexOf(i.risk!.level)],
  ['usage', 'Usage', (i) => i.usageStatus ?? ''],
  ['fresh', 'Fresh', (i) => i.outdated?.status ?? ''],
  ['updated', 'Updated', (i) => i.updatedAt ?? ''],
  ['ctx', 'Context', (i, m) => m.tokens.get(i.id)!],
  ['score', 'Score', (i) => i.score!.total],
];

export function TableView({ model, test, query, openId, onOpen }: { model: Model; test: (i: Item) => boolean; query: string; openId: string | null; onOpen: (id: string) => void }) {
  const [sort, setSort] = useState({ key: 'score', dir: -1 });
  const selRef = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    selRef.current?.scrollIntoView({ block: 'nearest' });
  }, [openId]);
  const opt = (key: string) => (OPTIONAL.has(key) ? 'opt' : undefined);
  const now = model.snap.createdAt;
  const value = COLUMNS.find(([k]) => k === sort.key)![2];
  const rows = model.snap.items.filter(test).sort((a, b) => {
    const [x, y] = [value(a, model), value(b, model)];
    return (x > y ? 1 : x < y ? -1 : 0) * sort.dir;
  });
  return (
    <div className="table">
      <table>
        <thead>
          <tr>
            {COLUMNS.map(([key, label]) => (
              <th key={key} className={opt(key)} aria-sort={sort.key === key ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
                <button onClick={() => setSort({ key, dir: sort.key === key ? -sort.dir : -1 })}>
                  {label}
                  {sort.key === key && (sort.dir > 0 ? ' ↑' : ' ↓')}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.id} data-id={i.id} title={i.id} ref={i.id === openId ? selRef : undefined} aria-selected={i.id === openId} className={i.id === openId ? 'sel' : ''} onClick={() => onOpen(i.id)}>
              <td>
                {i.parentId && <span className="dim2">↳ </span>}
                <Highlight text={i.name} query={query} />
              </td>
              <td>{i.kind}</td>
              <td className="dim opt">{whereLabel(i)}</td>
              <td className="dim opt">{i.tier}</td>
              <td>
                <span className={`chip risk r-${i.risk!.level}`}>{i.risk!.level}</span>
              </td>
              <td className="dim">{usageLabel(i, now)}</td>
              <td className="opt">{i.outdated?.status === 'outdated' ? <span className="accent2">update</span> : <span className="dim2">{i.outdated?.status ?? '—'}</span>}</td>
              <td className="dim opt">{ago(i.updatedAt, now)}</td>
              <td className="mono dim" title="Estimated tokens added to every session">
                {model.tokens.get(i.id) ? `~${tokensLabel(model.tokens.get(i.id)!)}` : <span className="dim2">—</span>}
              </td>
              <td className={`mono g${QUEUE_GROUPS.findIndex(([, inGroup]) => inGroup(i.score!.total))}`}>{i.score!.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
