import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Dev only: fill the snapshot placeholder with the newest local snapshot. */
const devSnapshot = (): Plugin => ({
  name: 'dev-snapshot',
  apply: 'serve',
  transformIndexHtml(html) {
    const dir = path.join(os.homedir(), '.skill-organizer', 'snapshots');
    const latest = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().at(-1) : undefined;
    if (!latest) return html;
    return html.replace('__SNAPSHOT__', fs.readFileSync(path.join(dir, latest), 'utf8').replace(/</g, '\\u003c'));
  },
});

export default defineConfig({
  root: 'ui',
  plugins: [react(), viteSingleFile({ removeViteModuleLoader: true }), devSnapshot()],
  build: { outDir: '../dist', emptyOutDir: true },
});
