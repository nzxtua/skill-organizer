import { useState } from 'react';
import type { Item } from '../../../src/types.ts';
import { type Model, matches } from '../data.ts';
import { ago, usageLabel, whereLabel } from '../format.ts';

const LEVELS = ['low', 'medium', 'high', 'critical'];
const COLUMNS: [string, string, (i: Item) => string | number][] = [
  ['name', 'Name', (i) => i.name.toLowerCase()],
  ['kind', 'Kind', (i) => i.kind],
  ['scope', 'Scope', whereLabel],
  ['tier', 'Tier', (i) => i.tier],
  ['risk', 'Risk', (i) => LEVELS.indexOf(i.risk!.level)],
  ['usage', 'Usage', (i) => i.usageStatus ?? ''],
  ['fresh', 'Fresh', (i) => i.outdated?.status ?? ''],
  ['updated', 'Updated', (i) => i.updatedAt ?? ''],
  ['score', 'Score', (i) => i.score!.total],
];

export function TableView({ model, query }: { model: Model; query: string }) {
  const [sort, setSort] = useState({ key: 'score', dir: -1 });
  const now = model.snap.createdAt;
  const value = COLUMNS.find(([k]) => k === sort.key)![2];
  const rows = model.snap.items.filter((i) => matches(i, query)).sort((a, b) => (value(a) > value(b) ? 1 : value(a) < value(b) ? -1 : 0) * sort.dir);
  return (
    <div className="table">
      <table>
        <thead>
          <tr>
            {COLUMNS.map(([key, label]) => (
              <th key={key} onClick={() => setSort({ key, dir: sort.key === key ? -sort.dir : -1 })}>
                {label}
                {sort.key === key && (sort.dir > 0 ? ' ↑' : ' ↓')}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.id} title={i.id}>
              <td>
                {i.parentId && <span className="dim2">↳ </span>}
                {i.name}
              </td>
              <td>{i.kind}</td>
              <td className="dim">{whereLabel(i)}</td>
              <td className="dim">{i.tier}</td>
              <td>
                <span className={`chip risk r-${i.risk!.level}`}>{i.risk!.level}</span>
              </td>
              <td className="dim">{usageLabel(i, now)}</td>
              <td>{i.outdated?.status === 'outdated' ? <span className="accent2">update</span> : <span className="dim2">{i.outdated?.status ?? '—'}</span>}</td>
              <td className="dim">{ago(i.updatedAt, now)}</td>
              <td className="mono">{i.score!.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
