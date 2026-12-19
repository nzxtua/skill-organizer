import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { dataDir, type Env } from './env.ts';
import type { Snapshot } from './types.ts';

const TEMPLATE = path.join(import.meta.dirname, '..', 'dist', 'index.html');

/** Writes the dashboard with the snapshot embedded. Returns its path, or undefined when the UI is not built. */
export function writeReport(env: Env, snap: Snapshot): string | undefined {
  if (!fs.existsSync(TEMPLATE)) return undefined;
  const json = JSON.stringify(snap).replace(/</g, '\\u003c');
  const html = fs.readFileSync(TEMPLATE, 'utf8').replace('__SNAPSHOT__', () => json);
  const file = path.join(dataDir(env), 'report.html');
  fs.writeFileSync(file, html);
  return file;
}

export function openFile(file: string) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', file]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [file]];
  spawn(cmd, args, { detached: true, stdio: 'ignore', windowsVerbatimArguments: process.platform === 'win32' }).unref();
}
