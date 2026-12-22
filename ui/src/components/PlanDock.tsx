import type { Item } from '../../../src/types.ts';
import { type Model, planScript, tokensLabel } from '../data.ts';

interface Props {
  items: Item[];
  model: Model;
  onOpen: (id: string) => void;
  onRemove: (i: Item) => void;
  onClear: () => void;
  onCopy: (text: string) => void;
}

/** The cleanup plan: items picked for removal, what that frees, and one script to run. Lives in the status bar so it never covers content. */
export function PlanDock({ items, model, onOpen, onRemove, onClear, onCopy }: Props) {
  if (!items.length) return null;
  const freed = items.reduce((sum, i) => sum + model.tokens.get(i.id)!, 0);
  const share = model.totalTokens ? Math.round((freed / model.totalTokens) * 100) : 0;
  return (
    <aside className="plan" aria-label="Cleanup plan">
      <button className="plan-head" popoverTarget="plan-panel">
        <span className="plan-count">{items.length}</span>
        <span>
          Cleanup plan
          {freed > 0 && (
            <span className="dim">
              {' '}
              · frees ~{tokensLabel(freed)} tokens/session ({share}%)
            </span>
          )}
        </span>
        <span className="plan-caret dim2" aria-hidden="true" />
      </button>
      {/* Native popover: top layer, Esc and click-outside dismissal, aria-expanded on the button. */}
      <div id="plan-panel" className="plan-panel" popover="auto">
        <div className="plan-meter" title={`${share}% of all skill, agent and command listings`}>
          <i style={{ width: `${share}%` }} />
        </div>
        <ul>
          {items.map((i) => (
            <li key={i.id}>
              <button className="plan-name" onClick={() => onOpen(i.id)}>
                {i.name}
                <span className="dim2"> {i.kind}</span>
              </button>
              <span className="mono dim2 small">{model.tokens.get(i.id) ? `~${tokensLabel(model.tokens.get(i.id)!)}` : ''}</span>
              <button className="plan-x" aria-label={`Remove ${i.name} from the plan`} onClick={() => onRemove(i)}>
                ×
              </button>
            </li>
          ))}
        </ul>
        <div className="plan-actions">
          <button className="plan-copy" onClick={() => onCopy(planScript(items))}>
            Copy script
          </button>
          <button className="more" onClick={onClear}>
            Clear plan
          </button>
        </div>
      </div>
    </aside>
  );
}
