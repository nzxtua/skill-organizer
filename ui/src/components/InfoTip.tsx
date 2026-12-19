import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const WIDTH = 260;

/** Info icon with a tooltip. Rendered in a portal so parents with `overflow: hidden` cannot clip it. */
export function InfoTip({ text }: { text: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - WIDTH / 2), window.innerWidth - WIDTH - 8);
    setPos({ left, top: r.bottom + 6 });
  };

  return (
    <>
      <button
        ref={ref}
        type="button"
        className="info"
        aria-label={text}
        onMouseEnter={show}
        onMouseLeave={() => setPos(null)}
        onFocus={show}
        onBlur={() => setPos(null)}
      >
        i
      </button>
      {pos &&
        createPortal(
          <div className="tip" role="tooltip" style={{ left: pos.left, top: pos.top, width: WIDTH }}>
            {text}
          </div>,
          document.body,
        )}
    </>
  );
}
