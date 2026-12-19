import { createRoot } from 'react-dom/client';
import type { Snapshot } from '../../src/types.ts';
import { App } from './App.tsx';
import '@fontsource/instrument-serif/latin-400-italic.css';
import './styles.css';

const raw = document.getElementById('snapshot')?.textContent ?? '';
const root = createRoot(document.getElementById('root')!);
if (!raw.trim().startsWith('{')) {
  root.render(<p style={{ padding: 40 }}>No snapshot yet. Run <code>npm run collect</code>.</p>);
} else {
  root.render(<App snap={JSON.parse(raw) as Snapshot} />);
}
