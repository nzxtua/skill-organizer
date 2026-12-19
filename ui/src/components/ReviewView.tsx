import { Highlight } from './Highlight.tsx';
import { type ReactNode, useEffect, useRef } from 'react';
import type { Item } from '../../../src/types.ts';
import { primaryCommand, QUEUE_GROUPS } from '../data.ts';
import { oneLine, whereLabel } from '../format.ts';

interface Props {
  list: Item[];
  selected: number;
  onSelect: (n: number) => void;
  reviewedCount: number;
  queueTotal: number;
  showReviewed: boolean;
  onShowReviewed: (show: boolean) => void;
  isReviewed: (i: Item) => boolean;
  inPlan: (i: Item) => boolean;
  detail: ReactNode;
  now: string;
  onCopy: (text: string) => void;
  filtered: boolean;
  query: string;
  onClearFilters: () => void;
}

/** Shell commands that remove these items; links (claude.ai settings) are left out. */
const removeCommands = (rows: Item[]) =>
  rows
    .map(primaryCommand)
    .filter((c) => c && /Uninstall|Remove|Delete/.test(c.label) && !/^https?:\/\//.test(c.command))
    .map((c) => c!.command);

export function ReviewView({ list, selected, onSelect, reviewedCount, queueTotal, showReviewed, onShowReviewed, isReviewed, inPlan, detail, now, onCopy, filtered, onClearFilters, query }: Props) {
  const selRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    selRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);
  let n = -1;
  return (
    <div className="review">
      <div className="list" role="listbox" aria-label="Review queue">
        {queueTotal > 0 && (
          <div className="progress" title="Reviewed items stay hidden until they change">
            <span>
              <b>{reviewedCount}</b> of {queueTotal} reviewed
            </span>
            <span className="progress-bar">
              <i style={{ width: `${(reviewedCount / queueTotal) * 100}%` }} />
            </span>
            {reviewedCount === queueTotal && <span className="accent2">All done ✓</span>}
          </div>
        )}
        {QUEUE_GROUPS.map(([group, inGroup]) => {
          const rows = list.filter((i) => inGroup(i.score!.total));
          if (!rows.length) return null;
          const cmds = group === QUEUE_GROUPS[0][0] ? removeCommands(rows.filter((i) => !isReviewed(i))) : [];
          return (
            <section key={group}>
              <div className="group">
                <span>{group}</span>
                <span className="group-end">
                  {cmds.length > 0 && (
                    <button className="group-copy" onClick={() => onCopy(cmds.join('\n'))} title={cmds.join('\n')}>
                      Copy {cmds.length} remove command{cmds.length > 1 ? 's' : ''}
                    </button>
                  )}
                  {rows.length}
                </span>
              </div>
              {rows.map((i) => {
                const idx = ++n;
                const isSel = idx === selected;
                const done = isReviewed(i);
                return (
                  <div
                    key={i.id}
                    ref={isSel ? selRef : undefined}
                    role="option"
                    aria-selected={isSel}
                    className={`row ${isSel ? 'sel' : ''} ${done ? 'done' : ''}`}
                    onClick={() => onSelect(idx)}
                  >
                    <span className="score">{done ? '✓' : i.score!.total}</span>
                    <span className={`dot rdot r-${i.risk!.level}`} />
                    <div className="min0">
                      <div className="name">
                        <Highlight text={i.name} query={query} /> <span className="dim2 normal">· {whereLabel(i)}</span>
                      </div>
                      <div className="why">{oneLine(i, now)}</div>
                    </div>
                    <span className="row-end">
                      {inPlan(i) && <span className="chip planned">in plan</span>}
                      <span className="chip">{i.kind}</span>
                    </span>
                  </div>
                );
              })}
            </section>
          );
        })}
        {list.length === 0 && (
          <div className="empty">
            {filtered ? (
              <>
                <p>Nothing matches these filters.</p>
                <button className="fclear" onClick={onClearFilters}>
                  Clear filters
                </button>
              </>
            ) : (
              <p>{reviewedCount > 0 ? 'All caught up. Nothing left to review.' : 'Nothing to review.'}</p>
            )}
          </div>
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
