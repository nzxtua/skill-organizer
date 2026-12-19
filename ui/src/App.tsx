import { useEffect, useMemo, useRef, useState } from 'react';
import type { Snapshot } from '../../src/types.ts';
import { Logo } from './components/Logo.tsx';
import { ReviewView } from './components/ReviewView.tsx';
import { TableView } from './components/TableView.tsx';
import { TreeView } from './components/TreeView.tsx';
import { buildModel, matches, primaryCommand } from './data.ts';
import { ago } from './format.ts';

type Tab = 'review' | 'tree' | 'table';
const TABS: Tab[] = ['review', 'tree', 'table'];

const isTyping = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (/INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable);
};

export function App({ snap }: { snap: Snapshot }) {
  const model = useMemo(() => buildModel(snap), [snap]);
  const [tab, setTab] = useState<Tab>('review');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const list = useMemo(() => model.queue.filter((i) => matches(i, query.toLowerCase())), [model, query]);
  const sel = Math.min(selected, Math.max(0, list.length - 1));

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text);
    setToast('Copied');
  };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1100);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return (document.activeElement as HTMLElement | null)?.blur();
      if (isTyping() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (['1', '2', '3'].includes(e.key)) {
        setTab(TABS[+e.key - 1]);
      } else if (tab === 'review' && (e.key === 'j' || e.key === 'ArrowDown')) {
        e.preventDefault();
        setSelected(Math.min(list.length - 1, sel + 1));
      } else if (tab === 'review' && (e.key === 'k' || e.key === 'ArrowUp')) {
        e.preventDefault();
        setSelected(Math.max(0, sel - 1));
      } else if (tab === 'review' && e.key === 'c') {
        const cmd = list[sel] && primaryCommand(list[sel]);
        if (cmd) copy(cmd.command);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, list, sel]);

  const kindCount = (k: string) => snap.items.filter((i) => i.kind === k).length;
  const ch = snap.changes;
  const changed = ch && ch.added.length + ch.removed.length + ch.updated.length + ch.hashChanged.length > 0;

  return (
    <div className="app">
      <header>
        <div className="logo">
          <Logo />
          <span className="wordmark">Skill Organizer</span>
        </div>
        <nav>
          {(
            [
              ['review', 'Review', model.queue.length],
              ['tree', 'Tree', model.topLevel.length],
              ['table', 'All', snap.items.length],
            ] as const
          ).map(([t, label, n]) => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
              {label}
              <b>{n}</b>
            </button>
          ))}
        </nav>
        <label className="search">
          <span className="dim2">⌕</span>
          <input
            ref={searchRef}
            placeholder="Filter…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(0);
            }}
          />
          <kbd>/</kbd>
        </label>
        <span className="meta">
          {kindCount('plugin')} plugins · {kindCount('skill')} skills · {kindCount('mcp')} MCP · {snap.projects.length} projects · scanned{' '}
          {new Date(snap.createdAt).toLocaleString()}
        </span>
      </header>

      {(changed || snap.warnings.length > 0) && (
        <div className="banner">
          {changed && (
            <>
              <b>Since {ago(ch!.since, snap.createdAt)}</b>
              <span>+{ch!.added.length} added</span>
              <span>−{ch!.removed.length} removed</span>
              <span>{ch!.updated.length} updated</span>
              {ch!.hashChanged.length > 0 && <span className="crit">{ch!.hashChanged.length} changed silently</span>}
            </>
          )}
          {snap.warnings.map((w) => (
            <span key={w} className="warn">
              ⚠ {w}
            </span>
          ))}
        </div>
      )}

      <main>
        {tab === 'review' && <ReviewView model={model} list={list} selected={sel} onSelect={setSelected} onCopy={copy} />}
        {tab === 'tree' && <TreeView model={model} query={query.toLowerCase()} />}
        {tab === 'table' && <TableView model={model} query={query.toLowerCase()} />}
      </main>

      <footer className="keys">
        <span>
          <kbd>j</kbd>
          <kbd>k</kbd> move
        </span>
        <span>
          <kbd>c</kbd> copy action
        </span>
        <span>
          <kbd>/</kbd> filter
        </span>
        <span>
          <kbd>1</kbd>
          <kbd>2</kbd>
          <kbd>3</kbd> tabs
        </span>
      </footer>
      <div className={`toast ${toast ? 'on' : ''}`}>{toast}</div>
    </div>
  );
}
