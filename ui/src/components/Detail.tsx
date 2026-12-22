import { useState } from 'react';
import type { Item } from '../../../src/types.ts';
import { isReviewed, type Model, primaryCommand, type ReviewedStore, tokensLabel } from '../data.ts';
import { ago, bySeverity, reasonLevel, reasonParts, usageLabel, whereLabel } from '../format.ts';
import { type Help, InfoTip } from './InfoTip.tsx';

const PART_COLOR: Record<string, string> = {
  'critical risk': 'var(--crit)',
  'high risk': 'var(--high)',
  'medium risk': 'var(--med)',
  'shadowed duplicate': 'var(--accent)',
  'never used': 'var(--fg3)',
  outdated: 'var(--accent2)',
  'changed silently': 'var(--crit)',
};

const FIELD_HELP: Record<string, Help> = {
  Scope: {
    about: 'Where it applies.',
    values: [
      ['user', 'every project'],
      ['project', 'one repo, committed'],
      ['local', 'one repo, only for you'],
      ['plugin', 'comes from an installed plugin'],
      ['synced', 'pushed from your claude.ai account'],
      ['builtin', 'ships with the app'],
    ],
  },
  Source: { about: 'The marketplace it was installed from. Falls back to the trust tier when there is none (e.g. your own files).' },
  'Trust tier': {
    about: 'How vetted the source is.',
    values: [
      ['official', 'Anthropic'],
      ['reviewed', 'third-party, listed in an Anthropic-run marketplace'],
      ['community', 'any other marketplace'],
      ['local', 'your own files'],
      ['synced', 'from claude.ai'],
      ['unknown', 'could not be determined'],
    ],
  },
  Author: { about: 'Author declared in the plugin or marketplace manifest. Not verified.' },
  Version: { about: 'Version from the manifest. "unknown" means the author did not publish one, so updates are tracked by content hash only.' },
  Installed: { about: 'When it was first installed or added on this machine.' },
  Updated: { about: 'When it was last updated, as recorded by the plugin manager when available.' },
  Usage: {
    about: 'From Claude Code usage counters.',
    values: [
      ['used', 'within 30 days'],
      ['unused since', 'last use was over 30 days ago'],
      ['never used', 'no recorded use'],
      ['new', 'installed recently, not used yet'],
      ['usage not tracked', 'this type has no counters (e.g. MCP servers, hooks)'],
    ],
  },
  Status: { about: 'Whether it is enabled. For MCP servers this also reflects the T3 Code "disabled" list.' },
  Freshness: {
    about: 'Installed version vs the latest known one, compared offline against marketplace data.',
    values: [
      ['outdated', 'a newer version exists'],
      ['current', 'up to date'],
      ['unknown', 'no reliable data to compare'],
    ],
  },
  Path: { about: 'Where the files live on disk.' },
};

interface Props {
  item: Item | undefined;
  model: Model;
  onCopy: (text: string) => void;
  onOpen: (id: string) => void;
  reviewed: ReviewedStore;
  onToggleReviewed: (i: Item) => void;
  inPlan: (i: Item) => boolean;
  onTogglePlan: (i: Item) => void;
  onClose?: () => void;
}

/** Long plugin descriptions are clamped to a few lines so the facts stay above the fold. */
function Description({ text }: { text?: string }) {
  const [more, setMore] = useState(false);
  if (!text) return <p className="desc dim2">No description.</p>;
  const long = text.length > 260;
  return (
    <div className="desc-wrap">
      <p className={`desc ${long && !more ? 'clamp' : ''}`}>{text}</p>
      {long && (
        <button className="more" onClick={() => setMore(!more)}>
          {more ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
}

const REASONS_SHOWN = 5;

function RiskSignals({ reasons }: { reasons: string[] }) {
  const [all, setAll] = useState(false);
  const sorted = bySeverity(reasons);
  const counts = Object.entries(Object.groupBy(sorted, reasonLevel)).map(([level, l]) => `${l!.length} ${level}`);
  return (
    <>
      <h3>Risk signals · {counts.join(' · ')}</h3>
      {(all ? sorted : sorted.slice(0, REASONS_SHOWN)).map((r) => {
        const { text, code, from } = reasonParts(r);
        return (
          <div key={r} className="reason">
            <span className={`chip risk r-${reasonLevel(r)}`}>{reasonLevel(r)}</span>
            <div className="min0">
              <div>
                {text}
                {from && <span className="dim2"> · {from}</span>}
              </div>
              {code && (
                <code className="hookcmd" title={code}>
                  {code}
                </code>
              )}
            </div>
          </div>
        );
      })}
      {sorted.length > REASONS_SHOWN && (
        <button className="more" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${sorted.length}`}
        </button>
      )}
    </>
  );
}

export function Detail({ item, model, onCopy, onOpen, reviewed, onToggleReviewed, inPlan, onTogglePlan, onClose }: Props) {
  if (!item) return <div className="detail dim pad">Nothing to review.</div>;
  const now = model.snap.createdAt;
  const kids = model.children.get(item.id) ?? [];
  const kidGroups = Object.entries(Object.groupBy(kids, (k) => k.kind));
  const parent = item.parentId ? model.byId.get(item.parentId) : undefined;
  const done = isReviewed(item, reviewed);
  const primary = primaryCommand(item);
  // The shadowing note repeats the "Not loaded" line shown above it.
  const notes = item.shadowedBy ? item.notes.filter((n) => !n.includes('not loaded')) : item.notes;
  const score = item.score ?? { total: 0, parts: [] };
  const risk = item.risk ?? { level: 'low', reasons: [] };
  const tokens = model.tokens.get(item.id) ?? 0;
  const share = model.totalTokens ? Math.round((tokens / model.totalTokens) * 100) : 0;
  const sorted = bySeverity(risk.reasons);
  const headline = item.shadowedBy
    ? `Not loaded: ${item.shadowedBy.replace('plugin:', '')} has the same name and wins.`
    : sorted.length
      ? reasonParts(sorted[0]).text
      : score.parts.length
        ? score.parts.map((p) => p.label).join(' · ').replace(/^./, (c) => c.toUpperCase())
        : 'Nothing flagged.';
  const facts = [usageLabel(item, now), tokens > 0 && `~${tokensLabel(tokens)} tokens per session`, sorted.length > 1 && `${sorted.length - 1} more risk signals`].filter(Boolean);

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
    [
      'Path',
      item.path ? (
        <span className="pathrow">
          <span className="mono dim small">{item.path}</span>
          <button type="button" className="copy-icon" aria-label="Copy path" title="Copy path" onClick={() => onCopy(item.path!)}>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15V6a2 2 0 0 1 2-2h9" />
            </svg>
          </button>
        </span>
      ) : (
        '—'
      ),
      2,
    ],
  ];

  return (
    <div className="detail">
      <h1>
        <span className={`dot rdot r-${risk.level}`} />
        {item.name}
        <span className="chip">{item.kind}</span>
        {item.shadowedBy && <span className="chip accent">duplicate</span>}
        {!item.parentId && item.commands.length > 0 && (
          <button className={`plan-btn ${inPlan(item) ? 'on' : ''}`} onClick={() => onTogglePlan(item)} title="Collect removals into one script (p)">
            {inPlan(item) ? '✓ In plan' : '+ Plan'}
          </button>
        )}
        {(item.score?.total ?? 0) > 0 && !item.parentId && (
          <button className={`review-btn ${done ? 'on' : ''}`} onClick={() => onToggleReviewed(item)} title="Hide from the queue until it changes (e)">
            {done ? '✓ Reviewed' : 'Mark reviewed'}
          </button>
        )}
        {onClose && (
          <button className="close-btn" onClick={onClose} title="Close (Esc)" aria-label="Close details">
            ×
          </button>
        )}
      </h1>
      <div className="mono dim2 small">{item.id}</div>
      {parent && (
        <div className="small dim">
          Part of{' '}
          <button className="link" onClick={() => onOpen(parent.id)}>
            {parent.name}
          </button>
        </div>
      )}
      <section className={`verdict r-${risk.level}`}>
        <p className="verdict-head">{headline}</p>
        <p className="verdict-facts">{facts.join(' · ')}</p>
        {item.commands.map((c) => {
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
                  Copy {c === primary && <kbd>c</kbd>}
                </button>
              )}
            </div>
          );
        })}
        {item.commands.length === 0 && <div className="dim2">No actions.</div>}
      </section>
      <Description text={item.description} />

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

      {risk.reasons.length > 0 && <RiskSignals reasons={risk.reasons} />}

      {kidGroups.length > 0 && (
        <>
          <h3>Brings in · {kids.length}</h3>
          {kidGroups.map(([kind, list]) => (
            <details key={kind} className="kids">
              <summary>
                <span className="chip">
                  {list!.length} {kind}
                  {list!.length > 1 ? 's' : ''}
                </span>
                <span className="dim2 small ellipsis">{list!.map((k) => k.name).join(', ')}</span>
              </summary>
              {list!.map((k) => (
                <button key={k.id} className="kid" onClick={() => onOpen(k.id)}>
                  <span className={`dot rdot r-${k.risk!.level}`} />
                  <span>{k.name}</span>
                  <span className="dim2 small ellipsis">{usageLabel(k, now)}</span>
                </button>
              ))}
            </details>
          ))}
        </>
      )}

      {notes.length > 0 && (
        <>
          <h3>Notes</h3>
          {notes.map((n) => (
            <div key={n} className="dim">
              {n}
            </div>
          ))}
        </>
      )}

      <h3>Details</h3>
      <div className="meta-grid">
        {meta.map(([label, value, span]) => (
          <div key={label} style={span ? { gridColumn: `span ${span}` } : undefined}>
            <label>
              {label}
              {FIELD_HELP[label] && <InfoTip help={FIELD_HELP[label]} current={typeof value === 'string' ? value : undefined} />}
            </label>
            <span title={typeof value === 'string' ? value : undefined}>{value}</span>
          </div>
        ))}
      </div>

      {tokens > 0 && (
        <div className="ctx-cost">
          <span>
            <b>~{tokensLabel(tokens)} tokens</b> in every session
            <InfoTip
              help={{
                about:
                  'Estimated from the names and descriptions of the skills, agents and commands it lists in the system prompt (about 4 characters per token). MCP tool schemas are not scanned, so their cost is not included.',
              }}
            />
          </span>
          <span className="ctx-bar" title={`${share}% of all listings`}>
            <i style={{ width: `${Math.max(share, 1)}%` }} />
          </span>
          <span className="dim2">{share}% of all</span>
        </div>
      )}
    </div>
  );
}
