import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const WIDTH = 300;

/** A field's meaning, and what each of its values means. */
export interface Help {
  about: string;
  values?: [term: string, meaning: string][];
}

/** The value the field shows now, matched by its leading word(s): "unused since 3 mo" → "unused since". */
const currentTerm = (help: Help, current?: string) => {
  const v = current?.toLowerCase();
  if (!v) return undefined;
  return help.values?.filter(([t]) => v === t || v.startsWith(`${t} `) || v.startsWith(`${t},`)).sort(([a], [b]) => b.length - a.length)[0]?.[0];
};

/** Info icon with a tooltip. Rendered in a portal so parents with `overflow: hidden` cannot clip it. */
export function InfoTip({ help, current }: { help: Help; current?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const active = currentTerm(help, current);

  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - WIDTH / 2), window.innerWidth - WIDTH - 8);
    // Near the bottom edge, open upwards: the value list makes the tooltip tall.
    setPos(r.bottom > window.innerHeight * 0.6 ? { left, bottom: window.innerHeight - r.top + 6 } : { left, top: r.bottom + 6 });
  };

  const label = [help.about, ...(help.values ?? []).map(([t, m]) => `${t}: ${m}.`)].join(' ');
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="info"
        aria-label={label}
        onMouseEnter={show}
        onMouseLeave={() => setPos(null)}
        onFocus={show}
        onBlur={() => setPos(null)}
      >
        i
      </button>
      {pos &&
        createPortal(
          <div className="tip" role="tooltip" style={{ ...pos, width: WIDTH }}>
            <p>{help.about}</p>
            {help.values && (
              <dl>
                {help.values.map(([term, meaning]) => (
                  <div key={term} className={term === active ? 'now' : undefined}>
                    <dt>{term}</dt>
                    <dd>{meaning}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
