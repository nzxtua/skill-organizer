import { useEffect, useRef } from 'react';
import type { Item } from '../../../src/types.ts';
import { type Model, QUEUE_GROUPS } from '../data.ts';
import { oneLine, whereLabel } from '../format.ts';
import { Detail } from './Detail.tsx';

interface Props {
  model: Model;
  list: Item[];
  selected: number;
  onSelect: (n: number) => void;
  onCopy: (text: string) => void;
}

export function ReviewView({ model, list, selected, onSelect, onCopy }: Props) {
  const selRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    selRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);
  let n = -1;
  return (
    <div className="review">
      <div className="list">
        {QUEUE_GROUPS.map(([group, inGroup]) => {
          const rows = list.filter((i) => inGroup(i.score!.total));
          if (!rows.length) return null;
          return (
            <section key={group}>
              <div className="group">
                <span>{group}</span>
                <span>{rows.length}</span>
              </div>
              {rows.map((i) => {
                const idx = ++n;
                const isSel = idx === selected;
                return (
                  <div key={i.id} ref={isSel ? selRef : undefined} className={`row ${isSel ? 'sel' : ''}`} onClick={() => onSelect(idx)}>
                    <span className="score">{i.score!.total}</span>
                    <span className={`dot rdot r-${i.risk!.level}`} />
                    <div className="min0">
                      <div className="name">
                        {i.name} <span className="dim2 normal">· {whereLabel(i)}</span>
                      </div>
                      <div className="why">{oneLine(i, model.snap.createdAt)}</div>
                    </div>
                    <span className="chip">{i.kind}</span>
                  </div>
                );
              })}
            </section>
          );
        })}
        {list.length === 0 && <div className="dim pad">Nothing matches.</div>}
      </div>
      <Detail item={list[selected]} model={model} onCopy={onCopy} />
    </div>
  );
}
