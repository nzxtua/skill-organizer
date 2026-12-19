import type { ReactNode } from 'react';
import type { Item, ItemKind, RiskLevel } from '../../../src/types.ts';
import { type Filters, passes } from '../data.ts';

const RISKS: RiskLevel[] = ['critical', 'high', 'medium', 'low'];
const KINDS: ItemKind[] = ['plugin', 'skill', 'mcp', 'hook', 'agent', 'command', 'output-style', 'connector'];

const toggle = <T,>(set: Set<T>, v: T) => {
  const next = new Set(set);
  if (!next.delete(v)) next.add(v);
  return next;
};

/** Risk and kind chips. Each count shows how many items the chip would add with the other filters kept. */
export function FilterBar({ items, filters, onChange, extra }: { items: Item[]; filters: Filters; onChange: (f: Filters) => void; extra?: ReactNode }) {
  const count = <T,>(facet: 'kind' | 'risk', key: (i: Item) => T) => {
    const m = new Map<T, number>();
    for (const i of items) if (passes(i, filters, facet)) m.set(key(i), (m.get(key(i)) ?? 0) + 1);
    return m;
  };
  const riskCounts = count('risk', (i) => i.risk?.level ?? 'low');
  const kindCounts = count('kind', (i) => i.kind);
  const active = filters.kinds.size + filters.risks.size > 0;
  const shown = items.filter((i) => passes(i, filters)).length;

  return (
    <div className="filters">
      <span className="facet-label">Risk</span>
      {RISKS.map((r) => (
        <button
          key={r}
          className={`fchip r-${r} ${filters.risks.has(r) ? 'on' : ''}`}
          disabled={!riskCounts.get(r) && !filters.risks.has(r)}
          onClick={() => onChange({ ...filters, risks: toggle(filters.risks, r) })}
        >
          <span className="dot rdot" />
          {r}
          <b>{riskCounts.get(r) ?? 0}</b>
        </button>
      ))}
      <span className="facet-sep" />
      <span className="facet-label">Kind</span>
      {KINDS.filter((k) => kindCounts.has(k) || filters.kinds.has(k)).map((k) => (
        <button key={k} className={`fchip ${filters.kinds.has(k) ? 'on' : ''}`} onClick={() => onChange({ ...filters, kinds: toggle(filters.kinds, k) })}>
          {k}
          <b>{kindCounts.get(k) ?? 0}</b>
        </button>
      ))}
      {active && (
        <button className="fclear" onClick={() => onChange({ ...filters, kinds: new Set(), risks: new Set() })}>
          Clear
        </button>
      )}
      <span className="filters-end">
        {(active || filters.query) && (
          <span className="shown">
            {shown} of {items.length}
          </span>
        )}
        {extra}
      </span>
    </div>
  );
}
