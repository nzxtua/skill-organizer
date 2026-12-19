import { useEffect, useState } from 'react';

type Theme = 'dark' | 'light';
const KEY = 'skill-organizer:theme';
const system = matchMedia('(prefers-color-scheme: light)');

const stored = () => localStorage.getItem(KEY) as Theme | null;
const current = (): Theme => stored() ?? (system.matches ? 'light' : 'dark');
const apply = (t: Theme) => {
  document.documentElement.dataset.theme = t;
};

/** Called before the first render, so the page never flashes the other theme. */
export const initTheme = () => apply(current());

/** Follows the OS theme until the user picks one here; the pick is remembered. */
export function ThemeToggle() {
  const [theme, setTheme] = useState(current);
  useEffect(() => {
    const onSystem = () => {
      if (stored()) return;
      apply(current());
      setTheme(current());
    };
    system.addEventListener('change', onSystem);
    return () => system.removeEventListener('change', onSystem);
  }, []);
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      className="theme-btn"
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => {
        localStorage.setItem(KEY, next);
        apply(next);
        setTheme(next);
      }}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
        {theme === 'dark' ? (
          <path d="M21 13.5A8.5 8.5 0 1 1 10.5 3a7 7 0 0 0 10.5 10.5Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        )}
      </svg>
    </button>
  );
}
