import { useEffect, useMemo, useRef, useState } from 'react';
import type { Item, ItemKind, RiskLevel, Snapshot } from '../../src/types.ts';
import { Logo } from './components/Logo.tsx';
import { ReviewView } from './components/ReviewView.tsx';
import { TableView } from './components/TableView.tsx';
import { TreeView } from './components/TreeView.tsx';
import { Detail } from './components/Detail.tsx';
import { FilterBar } from './components/FilterBar.tsx';
import { ThemeToggle } from './components/ThemeToggle.tsx';
import { PlanDock } from './components/PlanDock.tsx';
import { ContextView } from './components/ContextView.tsx';
import { Palette, type PaletteAction } from './components/Palette.tsx';
import { buildModel, type Filters, fingerprint, isReviewed, passes, planScript, primaryCommand, type ReviewedStore, tokensLabel, toCsv, toMarkdown } from './data.ts';
import { ago } from './format.ts';

type Tab = 'review' | 'tree' | 'table' | 'context';
const TABS: Tab[] = ['review', 'tree', 'table', 'context'];
const TAB_LABELS: Record<Tab, string> = { review: 'Review', tree: 'Tree', table: 'All', context: 'Context' };

const STORE_KEY = 'skill-organizer:reviewed';
const STALE_SCAN_DAYS = 7;
const PLAN_KEY = 'skill-organizer:plan';

const loadReviewed = (): ReviewedStore => {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}');
  } catch {
    return {};
  }
};

/** `#/<tab>/<item id>`: keeps the view across reloads and makes it linkable. */
const readHash = (): { tab: Tab; id: string | null } => {
  const [, t, ...rest] = location.hash.split('/');
  const id = rest.length ? decodeURIComponent(rest.join('/')) : null;
  return { tab: TABS.includes(t as Tab) ? (t as Tab) : 'review', id };
};

const isTyping = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (/INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable);
};

export function App({ snap }: { snap: Snapshot }) {
  const model = useMemo(() => buildModel(snap), [snap]);
  const initial = useMemo(readHash, []);
  const [tab, setTab] = useState<Tab>(initial.tab);
  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState(new Set<ItemKind>());
  const [risks, setRisks] = useState(new Set<RiskLevel>());
  const filters: Filters = { query: query.toLowerCase(), kinds, risks };
  const test = (i: Item) => passes(i, filters);
  const [selected, setSelected] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(initial.tab === 'review' ? null : initial.id);
  const [reviewed, setReviewed] = useState(loadReviewed);
  const [showReviewed, setShowReviewed] = useState(false);
  const [palette, setPalette] = useState(false);
  const [plan, setPlan] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(PLAN_KEY) ?? '[]');
    } catch {
      return [];
    }
  });
  const searchRef = useRef<HTMLInputElement>(null);

  const reviewedCount = useMemo(() => model.queue.filter((i) => isReviewed(i, reviewed)).length, [model, reviewed]);
  const list = useMemo(
    () => model.queue.filter((i) => passes(i, filters) && (showReviewed || !isReviewed(i, reviewed))),
    [model, query, kinds, risks, reviewed, showReviewed],
  );
  const sel = Math.min(selected, Math.max(0, list.length - 1));
  const openItem = openId ? model.byId.get(openId) : undefined;

  useEffect(() => {
    if (initial.tab !== 'review' || !initial.id) return;
    const idx = list.findIndex((i) => i.id === initial.id);
    if (idx >= 0) setSelected(idx);
    // Only on first render: later selection changes come from the user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const hashId = tab === 'review' ? list[sel]?.id : openId;
  useEffect(() => {
    history.replaceState(null, '', `#/${tab}${hashId ? `/${encodeURIComponent(hashId)}` : ''}`);
  }, [tab, hashId]);

  const toggleReviewed = (i: Item) => {
    const next = { ...reviewed };
    if (isReviewed(i, next)) delete next[i.id];
    else next[i.id] = fingerprint(i);
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
    setReviewed(next);
    setToast(next[i.id] ? 'Marked reviewed' : 'Back in queue');
  };
  const savePlan = (next: string[]) => {
    localStorage.setItem(PLAN_KEY, JSON.stringify(next));
    setPlan(next);
  };
  const inPlan = (i: Item) => plan.includes(i.id);
  const togglePlan = (i: Item) => {
    savePlan(inPlan(i) ? plan.filter((id) => id !== i.id) : [...plan, i.id]);
    setToast(inPlan(i) ? 'Removed from plan' : 'Added to plan');
  };
  // Ids from an older scan that no longer exist drop out.
  const planItems = plan.map((id) => model.byId.get(id)).filter((i): i is Item => !!i);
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        return setPalette(!palette);
      }
      if (palette) return;
      if (e.key === 'Escape') {
        // The browser closes an open popover (plan panel) after this handler runs: leave the details pane alone.
        if (document.querySelector(':popover-open')) return;
        if (document.activeElement === searchRef.current && query) return setQuery('');
        if (isTyping()) return (document.activeElement as HTMLElement).blur();
        return setOpenId(null);
      }
      if (isTyping() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (['1', '2', '3', '4'].includes(e.key)) {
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
      } else if (e.key === 'c') {
        const item = tab === 'review' ? list[sel] : openItem;
        const cmd = item && primaryCommand(item);
        if (cmd) copy(cmd.command);
      } else if (e.key === 'e') {
        const item = tab === 'review' ? list[sel] : openItem;
        // Only queue items can be reviewed: Detail shows the button for the same ones.
        if (item?.score && !item.parentId) toggleReviewed(item);
      } else if (e.key === 'p') {
        const item = tab === 'review' ? list[sel] : openItem;
        if (item && !item.parentId && item.commands.length) togglePlan(item);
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
  /** From the palette: show the item wherever it can be seen, filters cleared so it is not hidden. */
  const jump = (id: string) => {
    setKinds(new Set());
    setRisks(new Set());
    setQuery('');
    const idx = model.queue.filter((i) => showReviewed || !isReviewed(i, reviewed)).findIndex((i) => i.id === id);
    if (idx >= 0) {
      setTab('review');
      setSelected(idx);
    } else {
      setOpenId(id);
      if (tab === 'review') setTab('table');
    }
  };
  // What an export holds: the rows the current tab shows.
  const exportItems = tab === 'review' ? list : snap.items.filter(test);
  const copyMarkdown = () => {
    void navigator.clipboard.writeText(toMarkdown(exportItems, model));
    setToast(`Copied ${exportItems.length} rows as Markdown`);
  };
  const downloadCsv = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([toCsv(exportItems, model)], { type: 'text/csv' }));
    a.download = `skill-organizer-${snap.createdAt.slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const paletteActions: PaletteAction[] = [
    ...TABS.map((t, k) => ({ label: `Go to ${TAB_LABELS[t]}`, hint: `${k + 1}`, run: () => setTab(t) })),
    ...(planItems.length ? [{ label: 'Copy cleanup script', hint: `${planItems.length} in plan`, run: () => copy(planScript(planItems)) }] : []),
    ...(kinds.size + risks.size > 0 || query
      ? [{ label: 'Clear filters', run: () => (setKinds(new Set()), setRisks(new Set()), setQuery('')) }]
      : []),
    { label: 'Copy as Markdown table', hint: `${exportItems.length} rows`, run: copyMarkdown },
    { label: 'Download CSV', hint: `${exportItems.length} rows`, run: downloadCsv },
    { label: showReviewed ? 'Hide reviewed items' : 'Show reviewed items', hint: `${reviewedCount} reviewed`, run: () => setShowReviewed(!showReviewed) },
  ];
  const detailProps = { model, onCopy: copy, onOpen: open, reviewed, onToggleReviewed: toggleReviewed, inPlan, onTogglePlan: togglePlan };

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
              ['context', 'Context', `~${tokensLabel(model.totalTokens)}`],
            ] as const
          ).map(([t, label, n]) => (
            <button
              key={t}
              className={tab === t ? 'on' : ''}
              onClick={() => setTab(t)}
              title={t === 'context' ? 'Estimated tokens that skill, agent and command listings add to every session' : undefined}
            >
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
          {query ? (
            <button className="search-clear" aria-label="Clear filter" onClick={() => setQuery('')}>
              ×
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </label>
        <span className="meta">
          {kindCount('plugin')} plugins · {kindCount('skill')} skills · {kindCount('mcp')} MCP · {snap.projects.length} projects
        </span>
        <ThemeToggle />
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
        extra={
          <span className="export" aria-label="Export the rows shown">
            <button onClick={copyMarkdown} title="Copy the rows shown as a Markdown table">
              Copy MD
            </button>
            <button onClick={downloadCsv} title="Download the rows shown as CSV">
              CSV ↓
            </button>
          </span>
        }
      />

      <main>
        {tab === 'review' && (
          <ReviewView
            list={list}
            onCopy={copy}
            selected={sel}
            onSelect={setSelected}
            reviewedCount={reviewedCount}
            queueTotal={model.queue.length}
            showReviewed={showReviewed}
            onShowReviewed={setShowReviewed}
            isReviewed={(i) => isReviewed(i, reviewed)}
            inPlan={inPlan}
            detail={<Detail key={list[sel]?.id} item={list[sel]} {...detailProps} />}
            query={query.toLowerCase()}
            filtered={kinds.size + risks.size > 0 || !!query}
            onClearFilters={() => {
              setKinds(new Set());
              setRisks(new Set());
              setQuery('');
            }}
            now={snap.createdAt}
          />
        )}
        {tab !== 'review' && (
          <div className={openItem ? 'split' : 'full'}>
            {tab === 'tree' && <TreeView model={model} test={test} openId={openId} onOpen={setOpenId} />}
            {tab === 'context' && (
              <ContextView
                model={model}
                test={test}
                openId={openId}
                onOpen={setOpenId}
                inPlan={inPlan}
                onPlanAll={(items) => {
                  savePlan([...plan, ...items.map((i) => i.id)]);
                  setToast(`Added ${items.length} to plan`);
                }}
              />
            )}
            {tab === 'table' && <TableView model={model} test={test} query={query.toLowerCase()} openId={openId} onOpen={setOpenId} />}
            {openItem && <Detail key={openItem.id} item={openItem} {...detailProps} onClose={() => setOpenId(null)} />}
          </div>
        )}
      </main>

      <footer className="statusbar">
        <div className="keys">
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
          <kbd>p</kbd> plan
        </span>
        <span>
          <kbd>/</kbd> filter
        </span>
        <span>
          <kbd>ctrl</kbd>
          <kbd>k</kbd> jump
        </span>
        <span>
          <kbd>1</kbd>
          <kbd>2</kbd>
          <kbd>3</kbd>
          <kbd>4</kbd> tabs
        </span>
          <span>
            <kbd>esc</kbd> close
          </span>
        </div>
        <PlanDock
          items={planItems}
          model={model}
          onOpen={open}
          onRemove={togglePlan}
          onClear={() => savePlan([])}
          onCopy={copy}
        />
        <span className="scanned" title={new Date(snap.createdAt).toLocaleString()}>
          Scanned {ago(snap.createdAt, new Date().toISOString())}
          {snap.host.claudeVersion && ` · Claude Code ${snap.host.claudeVersion}`}
        </span>
      </footer>
      {palette && <Palette items={snap.items} actions={paletteActions} onOpenItem={jump} onClose={() => setPalette(false)} />}
      <div className={`toast ${toast ? 'on' : ''}`}>{toast}</div>
    </div>
  );
}
