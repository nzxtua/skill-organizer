import { useEffect } from 'react';
import type { Item } from '../../../src/types.ts';
import { type Model, tokensLabel } from '../data.ts';
import { usageLabel, whereLabel } from '../format.ts';

const sourceOf = (i: Item) =>
  i.kind === 'plugin' ? `Plugins · ${i.marketplace}` : i.kind === 'connector' ? 'claude.ai connectors' : `${i.kind}s · ${whereLabel(i)}`;

export function TreeView({ model, test, openId, onOpen }: { model: Model; test: (i: Item) => boolean; openId: string | null; onOpen: (id: string) => void }) {
  const cls = (base: string, id: string) => `${base} ${id === openId ? 'sel' : ''}`;
  useEffect(() => {
    document.querySelector('.tree .sel')?.scrollIntoView({ block: 'nearest' });
  }, [openId]);
  const now = model.snap.createdAt;
  const tok = (i: Item) => {
    const n = model.tokens.get(i.id) ?? 0;
    return n > 0 && <span className="tok" title="Estimated tokens added to every session">~{tokensLabel(n)}</span>;
  };
  // A parent stays visible when one of its children matches, so filtered skills keep their plugin.
  const kidsOf = (i: Item) => (model.children.get(i.id) ?? []).filter(test);
  const shown = model.topLevel.filter((i) => test(i) || kidsOf(i).length > 0);
  const groups = Object.entries(Object.groupBy(shown, sourceOf)).sort(([a], [b]) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  return (
    <div className="tree">
      {groups.map(([source, list]) => (
        <details key={source} open>
          <summary>
            <b>{source}</b>
            <span className="dim2">{list!.length}</span>
          </summary>
          {list!.map((i) => {
            const kids = test(i) && !kidsOf(i).length ? (model.children.get(i.id) ?? []) : kidsOf(i);
            if (!kids.length) {
              return (
                <div key={i.id} data-id={i.id} className={cls('leaf top', i.id)} onClick={() => onOpen(i.id)}>
                  <span className={`dot rdot r-${i.risk!.level}`} />
                  {i.name} <span className="dim2">{usageLabel(i, now)}</span>
                  {tok(i)}
                </div>
              );
            }
            return (
              <details key={i.id} className="nested" open={kids.length < (model.children.get(i.id)?.length ?? 0) || undefined}>
                <summary data-id={i.id} className={cls('', i.id)} onClick={() => onOpen(i.id)}>
                  <span className={`dot rdot r-${i.risk!.level}`} />
                  {i.name}
                  <span className="dim2">
                    {kids.length} {kids.length === 1 ? 'item' : 'items'} · {usageLabel(i, now)}
                  </span>
                  {tok(i)}
                </summary>
                {kids.map((c) => (
                  <div key={c.id} data-id={c.id} className={cls('leaf', c.id)} onClick={() => onOpen(c.id)}>
                    <span className={`dot rdot r-${c.risk!.level}`} />
                    <span className="chip">{c.kind}</span>
                    <span className="lname">{c.name}</span>
                    <span className="dim2 ellipsis">{c.description}</span>
                    {tok(c)}
                  </div>
                ))}
              </details>
            );
          })}
        </details>
      ))}
    </div>
  );
}
