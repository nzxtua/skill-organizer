import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/** Everything the collector reads from outside. Tests swap `home` and `runClaude`. */
export interface Env {
  home: string;
  now: Date;
  online: boolean;
  /** Runs the `claude` CLI read-only and returns stdout, or null when it fails. */
  runClaude: (args: string[]) => string | null;
  extraProjects: string[];
}

export function defaultEnv(opts: Partial<Env> = {}): Env {
  return {
    home: os.homedir(),
    now: new Date(),
    online: false,
    extraProjects: [],
    runClaude: (args) => {
      try {
        return execFileSync('claude', args, {
          encoding: 'utf8',
          timeout: 30_000,
          stdio: ['ignore', 'pipe', 'ignore'],
          maxBuffer: 64 * 1024 * 1024,
        });
      } catch {
        return null;
      }
    },
    ...opts,
  };
}

export const claudeDir = (env: Env) => path.join(env.home, '.claude');
export const pluginsDir = (env: Env) => path.join(claudeDir(env), 'plugins');
export const t3Dir = (env: Env) => path.join(env.home, '.t3');
export const dataDir = (env: Env) => path.join(env.home, '.skill-organizer');
