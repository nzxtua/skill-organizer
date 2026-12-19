import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { dataDir, type Env } from './env.ts';
import { isDir, walkFiles } from './fsutil.ts';
import type { Item, Snapshot, SnapshotChanges } from './types.ts';

export const KEEP_SNAPSHOTS = 30;

/**
 * Content hash of what the agent actually loads: a whole folder (skills, plugins),
 * one file (agents, commands), or the config itself (MCP entries, hooks).
 */
export function contentHash(item: Item): string | undefined {
  const h = createHash('sha256');
  if (item.kind === 'mcp' || item.kind === 'hook') {
    h.update(JSON.stringify(item.facts));
  } else if (item.path && isDir(item.path)) {
    for (const rel of walkFiles(item.path)) {
      h.update(rel).update('\0').update(fs.readFileSync(path.join(item.path, rel))).update('\0');
    }
  } else if (item.path && fs.existsSync(item.path)) {
    h.update(fs.readFileSync(item.path));
  } else {
    return undefined;
  }
  return h.digest('hex').slice(0, 16);
}

const snapshotsDir = (env: Env) => path.join(dataDir(env), 'snapshots');

export function loadPrevious(env: Env): Snapshot | undefined {
  const dir = snapshotsDir(env);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  const last = files.at(-1);
  return last ? (JSON.parse(fs.readFileSync(path.join(dir, last), 'utf8')) as Snapshot) : undefined;
}

/** What counts as a declared new release: a version, or the update date when there is no version. */
const revision = (i: Item) => i.version ?? i.updatedAt;

/** Marks silent changes on `items` and returns what changed since `prev`. */
export function diffAgainst(items: Item[], prev: Snapshot): SnapshotChanges {
  const before = new Map(prev.items.map((i) => [i.id, i]));
  const now = new Set(items.map((i) => i.id));
  const changes: SnapshotChanges = { since: prev.createdAt, added: [], removed: [], updated: [], hashChanged: [] };
  for (const item of items) {
    const old = before.get(item.id);
    if (!old) {
      changes.added.push(item.id);
    } else if (revision(old) !== revision(item)) {
      changes.updated.push(item.id);
    } else if (old.hash && item.hash && old.hash !== item.hash) {
      item.hashChanged = true;
      changes.hashChanged.push(item.id);
    }
  }
  changes.removed = prev.items.filter((i) => !now.has(i.id)).map((i) => i.id);
  return changes;
}

export function saveSnapshot(env: Env, snap: Snapshot): string {
  const dir = snapshotsDir(env);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${snap.createdAt.replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify(snap, null, 2));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  for (const old of files.slice(0, Math.max(0, files.length - KEEP_SNAPSHOTS))) fs.rmSync(path.join(dir, old));
  return file;
}
