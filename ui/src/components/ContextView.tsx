import { useLayoutEffect, useRef, useState } from 'react';
import type { Item, UsageStatus } from '../../../src/types.ts';
import { type Model, tokensLabel } from '../data.ts';
import { squarify } from '../treemap.ts';

const USAGE: [UsageStatus | 'untracked', string, string][] = [
  ['never', 'never used', 'var(--crit)'],
  ['stale', 'unused 30+ days', 'var(--high)'],
  ['new', 'new', 'var(--accent)'],
  ['used', 'used', 'var(--accent2)'],
  ['untracked', 'not tracked', 'var(--fg3)'],
];
const color = (i: Item) => USAGE.find(([s]) => s === (i.usageStatus ?? 'untracked'))![2];

interface Props {
  model: Model;
  test: (i: Item) => boolean;
  openId: string | null;
  onOpen: (id: string) => void;
  inPlan: (i: Item) => boolean;
  onPlanAll: (items: Item[]) => void;
}

/** Where the session context goes: one tile per top-level item, sized by its estimated tokens. */
export function ContextView({ model, test, openId, onOpen, inPlan, onPlanAll }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = boxRef.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const tok = (i: Item) => model.tokens.get(i.id)!;
  const items = model.topLevel.filter((i) => tok(i) > 0 && test(i)).sort((a, b) => tok(b) - tok(a));
  const tiles = squarify(items.map(tok), { x: 0, y: 0, ...size });
  const total = items.reduce((s, i) => s + tok(i), 0);
  const never = items.filter((i) => i.usageStatus === 'never');
  const neverTokens = never.reduce((s, i) => s + tok(i), 0);
  const plannable = never.filter((i) => i.commands.length && !inPlan(i));

  return (
    <div className="ctx">
      <div className="ctx-summary">
        <span>
          <b>~{tokensLabel(total)}</b> tokens/session across {items.length} items
        </span>
        {neverTokens > 0 && (
          <span>
            <b className="crit">~{tokensLabel(neverTokens)}</b> ({Math.round((neverTokens / total) * 100)}%) from {never.length} never used
          </span>
        )}
        {plannable.length > 0 && (
          <button className="plan-btn" onClick={() => onPlanAll(plannable)}>
            + Plan {plannable.length} never used
          </button>
        )}
        <span className="ctx-legend">
          {USAGE.map(([s, label, c]) => (
            <span key={s}>
              <i style={{ background: c }} />
              {label}
            </span>
          ))}
        </span>
      </div>
      <div className="ctx-map" ref={boxRef}>
        {items.map((i, k) => {
          const t = tiles[k];
          const big = t.w > 74 && t.h > 38;
          return (
            <button
              key={i.id}
              data-id={i.id}
              className={`tile ${big ? '' : 'small'} ${i.id === openId ? 'sel' : ''} ${inPlan(i) ? 'planned' : ''}`}
              style={{ left: t.x, top: t.y, width: t.w, height: t.h, '--c': color(i) } as React.CSSProperties}
              title={`${i.name} · ${i.kind} · ~${tokensLabel(tok(i))} tokens (${Math.round((tok(i) / total) * 100)}%)`}
              onClick={() => onOpen(i.id)}
            >
              {big && (
                <>
                  <span className="tile-name">{i.name}</span>
                  <span className="tile-tok">~{tokensLabel(tok(i))}</span>
                </>
              )}
            </button>
          );
        })}
        {!items.length && <div className="empty">Nothing here costs context with these filters.</div>}
      </div>
    </div>
  );
}
