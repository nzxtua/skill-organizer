import type { Item } from '../../../src/types.ts';
import { type Model, matches } from '../data.ts';
import { usageLabel, whereLabel } from '../format.ts';

const sourceOf = (i: Item) =>
  i.kind === 'plugin' ? `Plugins · ${i.marketplace}` : i.kind === 'connector' ? 'claude.ai connectors' : `${i.kind}s · ${whereLabel(i)}`;

export function TreeView({ model, query }: { model: Model; query: string }) {
  const now = model.snap.createdAt;
  const groups = Object.entries(Object.groupBy(model.topLevel.filter((i) => matches(i, query)), sourceOf)).sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="tree">
      {groups.map(([source, list]) => (
        <details key={source} open>
          <summary>
            <b>{source}</b>
            <span className="dim2">{list!.length}</span>
          </summary>
          {list!.map((i) => {
            const kids = model.children.get(i.id) ?? [];
            if (!kids.length) {
              return (
                <div key={i.id} className="leaf top">
                  <span className={`dot rdot r-${i.risk!.level}`} />
                  {i.name} <span className="dim2">{usageLabel(i, now)}</span>
                </div>
              );
            }
            return (
              <details key={i.id} className="nested">
                <summary>
                  <span className={`dot rdot r-${i.risk!.level}`} />
                  {i.name}
                  <span className="dim2">
                    {kids.length} items · {usageLabel(i, now)}
                  </span>
                </summary>
                {kids.map((c) => (
                  <div key={c.id} className="leaf">
                    <span className={`dot rdot r-${c.risk!.level}`} />
                    <span className="chip">{c.kind}</span>
                    {c.name}
                    <span className="dim2 ellipsis">{c.description}</span>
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
