import { useEffect, useRef, useState } from 'react';
import type { Item } from '../../../src/types.ts';
import { fuzzyScore } from '../format.ts';

export interface PaletteAction {
  label: string;
  hint?: string;
  run: () => void;
}

interface Props {
  items: Item[];
  actions: PaletteAction[];
  onOpenItem: (id: string) => void;
  onClose: () => void;
}

const SHOWN = 12;

type Entry = { key: string; label: string; sub: string; risk?: string; run: () => void };

/** Ctrl+K: jump to any item or run an action by typing a few letters of its name. */
export function Palette({ items, actions, onOpenItem, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const actionEntries: Entry[] = actions.map((a) => ({ key: `a:${a.label}`, label: a.label, sub: a.hint ?? 'action', run: a.run }));
  const itemEntries: Entry[] = items.map((i) => ({
    key: i.id,
    label: i.name,
    sub: `${i.kind}${i.parentId ? ` · in ${i.parentId.split(':')[1]?.split('@')[0]}` : ''}`,
    risk: i.risk?.level,
    run: () => onOpenItem(i.id),
  }));
  const entries = query
    ? [...actionEntries, ...itemEntries]
        .map((e) => ({ e, s: fuzzyScore(e.label, query) }))
        .filter(({ s }) => s >= 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, SHOWN)
        .map(({ e }) => e)
    : actionEntries;
  const at = Math.min(sel, Math.max(0, entries.length - 1));

  useEffect(() => {
    listRef.current?.children[at]?.scrollIntoView({ block: 'nearest' });
  }, [at]);

  const run = (e: Entry | undefined) => {
    if (!e) return;
    onClose();
    e.run();
  };

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-label="Command palette" onMouseDown={(e) => e.stopPropagation()}>
        <input
          autoFocus
          placeholder="Jump to an extension or run a command…"
          value={query}
          role="combobox"
          aria-expanded
          aria-controls="palette-list"
          aria-activedescendant={entries[at] ? `pal-${at}` : undefined}
          onChange={(e) => {
            setQuery(e.target.value);
            setSel(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setSel(Math.min(entries.length - 1, at + 1));
            else if (e.key === 'ArrowUp') setSel(Math.max(0, at - 1));
            else if (e.key === 'Enter') run(entries[at]);
            else if (e.key === 'Escape') onClose();
            else return;
            e.preventDefault();
            e.stopPropagation();
          }}
        />
        <ul id="palette-list" role="listbox" ref={listRef}>
          {entries.map((e, k) => (
            <li
              key={e.key}
              id={`pal-${k}`}
              role="option"
              aria-selected={k === at}
              className={k === at ? 'sel' : undefined}
              onMouseMove={() => setSel(k)}
              onClick={() => run(e)}
            >
              {e.risk ? <span className={`dot rdot r-${e.risk}`} /> : <span className="pal-icon">›</span>}
              <span className="pal-label">{e.label}</span>
              <span className="pal-sub">{e.sub}</span>
            </li>
          ))}
          {entries.length === 0 && <li className="pal-empty">No matches</li>}
        </ul>
        <div className="pal-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> select
          </span>
          <span>
            <kbd>↵</kbd> open
          </span>
          <span>
            <kbd>esc</kbd> close
          </span>
        </div>
      </div>
    </div>
  );
}
