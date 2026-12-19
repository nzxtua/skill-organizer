import { type ReactNode, useEffect, useRef } from 'react';
import type { Item } from '../../../src/types.ts';
import { QUEUE_GROUPS } from '../data.ts';
import { oneLine, whereLabel } from '../format.ts';

interface Props {
  list: Item[];
  selected: number;
  onSelect: (n: number) => void;
  reviewedCount: number;
  showReviewed: boolean;
  onShowReviewed: (show: boolean) => void;
  isReviewed: (i: Item) => boolean;
  detail: ReactNode;
  now: string;
}

export function ReviewView({ list, selected, onSelect, reviewedCount, showReviewed, onShowReviewed, isReviewed, detail, now }: Props) {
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
                const done = isReviewed(i);
                return (
                  <div
                    key={i.id}
                    ref={isSel ? selRef : undefined}
                    className={`row ${isSel ? 'sel' : ''} ${done ? 'done' : ''}`}
                    onClick={() => onSelect(idx)}
                  >
                    <span className="score">{done ? '✓' : i.score!.total}</span>
                    <span className={`dot rdot r-${i.risk!.level}`} />
                    <div className="min0">
                      <div className="name">
                        {i.name} <span className="dim2 normal">· {whereLabel(i)}</span>
                      </div>
                      <div className="why">{oneLine(i, now)}</div>
                    </div>
                    <span className="chip">{i.kind}</span>
                  </div>
                );
              })}
            </section>
          );
        })}
        {list.length === 0 && (
          <div className="dim pad">{reviewedCount > 0 && !showReviewed ? 'All caught up. Nothing left to review.' : 'Nothing matches.'}</div>
        )}
        {reviewedCount > 0 && (
          <button className="show-reviewed" onClick={() => onShowReviewed(!showReviewed)}>
            {showReviewed ? 'Hide' : 'Show'} {reviewedCount} reviewed
          </button>
        )}
      </div>
      {detail}
    </div>
  );
}
