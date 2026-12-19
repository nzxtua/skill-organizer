import type { Item } from '../../../src/types.ts';
import type { Model } from '../data.ts';
import { ago, reasonLevel, reasonText, usageLabel, whereLabel } from '../format.ts';

const PART_COLOR: Record<string, string> = {
  'critical risk': 'var(--crit)',
  'high risk': 'var(--high)',
  'medium risk': 'var(--med)',
  'shadowed duplicate': 'var(--accent)',
  'never used': 'var(--fg3)',
  outdated: 'var(--accent2)',
  'changed silently': 'var(--crit)',
};

export function Detail({ item, model, onCopy }: { item: Item | undefined; model: Model; onCopy: (text: string) => void }) {
  if (!item) return <div className="detail dim">Nothing to review.</div>;
  const now = model.snap.createdAt;
  const kids = model.children.get(item.id) ?? [];
  const kidCounts = Object.entries(Object.groupBy(kids, (k) => k.kind)).map(([k, l]) => [k, l!.length] as const);
  const score = item.score ?? { total: 0, parts: [] };
  const risk = item.risk ?? { level: 'low', reasons: [] };

  const meta: [string, React.ReactNode, number?][] = [
    ['Scope', whereLabel(item)],
    ['Source', item.marketplace ?? item.tier],
    ['Trust tier', item.tier],
    ['Author', item.author ?? '—'],
    ['Version', <span className="mono">{item.version ?? '—'}</span>],
    ['Installed', ago(item.installedAt, now)],
    ['Updated', ago(item.updatedAt, now)],
    ['Usage', `${usageLabel(item, now)}${item.usage?.count ? ` · ${item.usage.count}×` : ''}`],
    ['Status', item.enabled === true ? 'enabled' : item.enabled === false ? 'disabled' : 'unknown'],
    [
      'Freshness',
      item.outdated?.status === 'outdated' ? (
        <b className="accent2">
          {item.outdated.installed} → {item.outdated.latest}
        </b>
      ) : (
        (item.outdated?.status ?? '—')
      ),
    ],
    ['Path', <span className="mono dim small">{item.path ?? '—'}</span>, 2],
  ];

  return (
    <div className="detail">
      <h1>
        <span className={`dot rdot r-${risk.level}`} />
        {item.name}
        <span className="chip">{item.kind}</span>
        {item.shadowedBy && <span className="chip accent">duplicate</span>}
      </h1>
      <div className="mono dim2 small">{item.id}</div>
      <p className="desc">{item.description ?? 'No description.'}</p>

      <div className="meta-grid">
        {meta.map(([label, value, span]) => (
          <div key={label} style={span ? { gridColumn: `span ${span}` } : undefined}>
            <label>{label}</label>
            <span title={typeof value === 'string' ? value : undefined}>{value}</span>
          </div>
        ))}
      </div>

      <h3>Why it's here · score {score.total}</h3>
      <div className="bar">
        {score.parts.map((p) => (
          <i key={p.label} style={{ width: `${p.points}%`, background: PART_COLOR[p.label] ?? 'var(--fg3)' }} />
        ))}
      </div>
      <div className="parts">
        {score.parts.map((p) => (
          <span key={p.label} className="chip">
            +{p.points} {p.label}
          </span>
        ))}
      </div>
      {item.shadowedBy && (
        <p className="dim">
          Not loaded: <b>{item.shadowedBy.replace('plugin:', '')}</b> on this machine has the same name and wins.
        </p>
      )}

      {risk.reasons.length > 0 && (
        <>
          <h3>Risk signals</h3>
          {risk.reasons.map((r) => (
            <div key={r} className="reason">
              <span className={`chip risk r-${reasonLevel(r)}`}>{reasonLevel(r)}</span>
              <span>{reasonText(r)}</span>
            </div>
          ))}
        </>
      )}

      {kidCounts.length > 0 && (
        <>
          <h3>Brings in</h3>
          <div className="parts">
            {kidCounts.map(([kind, n]) => (
              <span key={kind} className="chip">
                {n} {kind}
                {n > 1 ? 's' : ''}
              </span>
            ))}
          </div>
        </>
      )}

      {item.notes.length > 0 && (
        <>
          <h3>Notes</h3>
          {item.notes.map((n) => (
            <div key={n} className="dim">
              {n}
            </div>
          ))}
        </>
      )}

      <h3>Actions</h3>
      {item.commands.map((c, n) => {
        const isLink = /^https?:\/\//.test(c.command);
        return (
          <div key={c.label} className="cmd">
            <span className="dim label">{c.label}</span>
            <code>{c.command}</code>
            {isLink ? (
              <a href={c.command} target="_blank" rel="noreferrer">
                Open
              </a>
            ) : (
              <button onClick={() => onCopy(c.command)}>
                Copy {n === 0 && <kbd>c</kbd>}
              </button>
            )}
          </div>
        );
      })}
      {item.commands.length === 0 && <div className="dim2">No actions.</div>}
    </div>
  );
}
