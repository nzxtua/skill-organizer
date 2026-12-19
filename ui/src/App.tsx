import { useEffect, useMemo, useRef, useState } from 'react';
import type { Item, ItemKind, RiskLevel, Snapshot } from '../../src/types.ts';
import { Logo } from './components/Logo.tsx';
import { ReviewView } from './components/ReviewView.tsx';
import { TableView } from './components/TableView.tsx';
import { TreeView } from './components/TreeView.tsx';
import { Detail } from './components/Detail.tsx';
import { FilterBar } from './components/FilterBar.tsx';
import { buildModel, type Filters, fingerprint, isReviewed, passes, primaryCommand, type ReviewedStore } from './data.ts';
import { ago } from './format.ts';

type Tab = 'review' | 'tree' | 'table';
const TABS: Tab[] = ['review', 'tree', 'table'];

const STORE_KEY = 'skill-organizer:reviewed';
const STALE_SCAN_DAYS = 7;

const loadReviewed = (): ReviewedStore => {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}');
  } catch {
    return {};
  }
};

const isTyping = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (/INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable);
};

export function App({ snap }: { snap: Snapshot }) {
  const model = useMemo(() => buildModel(snap), [snap]);
  const [tab, setTab] = useState<Tab>('review');
  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState(new Set<ItemKind>());
  const [risks, setRisks] = useState(new Set<RiskLevel>());
  const filters: Filters = { query: query.toLowerCase(), kinds, risks };
  const test = (i: Item) => passes(i, filters);
  const [selected, setSelected] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState(loadReviewed);
  const [showReviewed, setShowReviewed] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const reviewedCount = useMemo(() => model.queue.filter((i) => isReviewed(i, reviewed)).length, [model, reviewed]);
  const list = useMemo(
    () => model.queue.filter((i) => passes(i, filters) && (showReviewed || !isReviewed(i, reviewed))),
    [model, query, kinds, risks, reviewed, showReviewed],
  );
  const sel = Math.min(selected, Math.max(0, list.length - 1));

  const toggleReviewed = (i: Item) => {
    const next = { ...reviewed };
    if (isReviewed(i, next)) delete next[i.id];
    else next[i.id] = fingerprint(i);
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
    setReviewed(next);
    setToast(next[i.id] ? 'Marked reviewed' : 'Back in queue');
  };
  const open = (id: string) => {
    const idx = list.findIndex((i) => i.id === id);
    if (tab === 'review' && idx >= 0) setSelected(idx);
    else {
      setOpenId(id);
      if (tab === 'review') setTab('table');
    }
  };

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
      if (e.key === 'Escape') {
        if (isTyping()) return (document.activeElement as HTMLElement).blur();
        return setOpenId(null);
      }
      if (isTyping() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (['1', '2', '3'].includes(e.key)) {
        setTab(TABS[+e.key - 1]);
      } else if (tab !== 'review' && (e.key === 'j' || e.key === 'k' || e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        // Tree and All: walk the rows on screen, in screen order (sorting and folding included).
        e.preventDefault();
        const ids = [...document.querySelectorAll<HTMLElement>('main [data-id]')].filter((el) => el.checkVisibility()).map((el) => el.dataset.id!);
        const at = openId ? ids.indexOf(openId) : -1;
        const step = e.key === 'j' || e.key === 'ArrowDown' ? 1 : -1;
        const next = ids[Math.min(ids.length - 1, Math.max(0, at + step))];
        if (next) setOpenId(next);
      } else if (tab === 'review' && (e.key === 'j' || e.key === 'ArrowDown')) {
        e.preventDefault();
        setSelected(Math.min(list.length - 1, sel + 1));
      } else if (tab === 'review' && (e.key === 'k' || e.key === 'ArrowUp')) {
        e.preventDefault();
        setSelected(Math.max(0, sel - 1));
      } else if (tab === 'review' && e.key === 'c') {
        const cmd = list[sel] && primaryCommand(list[sel]);
        if (cmd) copy(cmd.command);
      } else if (tab === 'review' && e.key === 'e' && list[sel]) {
        toggleReviewed(list[sel]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const kindCount = (k: string) => snap.items.filter((i) => i.kind === k).length;
  const ch = snap.changes;
  const changed = ch && ch.added.length + ch.removed.length + ch.updated.length + ch.hashChanged.length > 0;
  const scanAgeDays = Math.floor((Date.now() - Date.parse(snap.createdAt)) / 86_400_000);
  const scanStale = scanAgeDays >= STALE_SCAN_DAYS;
  const openItem = openId ? model.byId.get(openId) : undefined;
  const detailProps = { model, onCopy: copy, onOpen: open, reviewed, onToggleReviewed: toggleReviewed };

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

      {(changed || scanStale || snap.warnings.length > 0) && (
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
          {scanStale && (
            <span className="warn">
              ⚠ This scan is {scanAgeDays} days old. Run <code>/inventory</code> for fresh data.
            </span>
          )}
          {snap.warnings.map((w) => (
            <span key={w} className="warn">
              ⚠ {w}
            </span>
          ))}
        </div>
      )}

      <FilterBar
        items={tab === 'review' ? model.queue : snap.items}
        filters={filters}
        onChange={(f) => {
          setKinds(f.kinds);
          setRisks(f.risks);
          setSelected(0);
        }}
      />

      <main>
        {tab === 'review' && (
          <ReviewView
            list={list}
            onCopy={copy}
            selected={sel}
            onSelect={setSelected}
            reviewedCount={reviewedCount}
            showReviewed={showReviewed}
            onShowReviewed={setShowReviewed}
            isReviewed={(i) => isReviewed(i, reviewed)}
            detail={<Detail item={list[sel]} {...detailProps} />}
            now={snap.createdAt}
          />
        )}
        {tab !== 'review' && (
          <div className={openItem ? 'split' : 'full'}>
            {tab === 'tree' && <TreeView model={model} test={test} openId={openId} onOpen={setOpenId} />}
            {tab === 'table' && <TableView model={model} test={test} openId={openId} onOpen={setOpenId} />}
            {openItem && <Detail item={openItem} {...detailProps} onClose={() => setOpenId(null)} />}
          </div>
        )}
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
          <kbd>e</kbd> mark reviewed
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
