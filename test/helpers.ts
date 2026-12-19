import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Env } from '../src/env.ts';

const FIXTURES = path.join(import.meta.dirname, 'fixtures');

/** Copies the fixture home to a temp dir and fills in its absolute path. */
export function fixtureEnv(opts: { cli?: boolean } = {}): Env & { root: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'so-home-'));
  fs.cpSync(path.join(FIXTURES, 'home'), root, { recursive: true });
  const home = root.split(path.sep).join('/');
  const fill = (text: string) => text.replaceAll('{{HOME}}', home);
  for (const file of walk(root)) {
    if (file.endsWith('.json')) fs.writeFileSync(file, fill(fs.readFileSync(file, 'utf8')));
  }
  const pluginList = fill(fs.readFileSync(path.join(FIXTURES, 'plugin-list.json'), 'utf8'));
  return {
    root,
    home: root,
    now: new Date('2026-12-19T12:00:00Z'),
    online: false,
    extraProjects: [],
    runClaude: (args) => {
      if (opts.cli === false) return null;
      if (args.join(' ') === 'plugin list --json') return pluginList;
      if (args[0] === '--version') return '2.1.352 (Claude Code)';
      return null;
    },
  };
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
