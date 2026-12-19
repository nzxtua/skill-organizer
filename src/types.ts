export type ItemKind =
  | 'plugin'
  | 'skill'
  | 'mcp'
  | 'hook'
  | 'agent'
  | 'command'
  | 'output-style'
  | 'connector';

export type Scope = 'user' | 'project' | 'local' | 'synced' | 'plugin' | 'builtin' | 'remote';

/** How much the source of an item is vetted. */
export type Tier =
  | 'official' // authored by Anthropic
  | 'reviewed' // third-party, listed in an Anthropic-run marketplace (reviewed or SHA-pinned)
  | 'community' // any other marketplace
  | 'local' // the user's own files or a local directory marketplace
  | 'synced' // pushed from claude.ai
  | 'builtin'
  | 'unknown';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface RiskFacts {
  hookCommands?: string[];
  hasMonitors?: boolean;
  hasBin?: boolean;
  mcpTransport?: 'stdio' | 'http' | 'sse' | 'ws';
  mcpCommand?: string;
  unpinnedPackage?: string;
  literalSecretEnvKeys?: string[];
  scriptFiles?: string[];
  allowsBash?: boolean;
  pinnedSha?: boolean;
}

export interface UsageInfo {
  count: number;
  lastUsedAt?: string;
}

/** `new`: never used, but installed less than STALE_AFTER_DAYS ago. */
export type UsageStatus = 'used' | 'stale' | 'never' | 'new' | 'untracked';

export interface OutdatedInfo {
  status: 'current' | 'outdated' | 'unknown';
  installed?: string;
  latest?: string;
  via?: string;
}

export interface CopyCommand {
  label: string;
  command: string;
}

export interface Item {
  /** Stable across scans; used to diff snapshots. */
  id: string;
  kind: ItemKind;
  name: string;
  description?: string;
  scope: Scope;
  projectPath?: string;
  parentId?: string;
  tier: Tier;
  marketplace?: string;
  author?: string;
  repository?: string;
  version?: string;
  path?: string;
  installedAt?: string;
  updatedAt?: string;
  enabled: boolean | 'unknown';
  usageKey?: string;
  usage?: UsageInfo;
  usageStatus?: UsageStatus;
  outdated?: OutdatedInfo;
  shadowedBy?: string;
  notes: string[];
  facts: RiskFacts;
  risk?: { level: RiskLevel; reasons: string[] };
  hash?: string;
  hashChanged?: boolean;
  commands: CopyCommand[];
  score?: { total: number; parts: { label: string; points: number }[] };
}

export interface Snapshot {
  schema: 1;
  createdAt: string;
  host: { claudeVersion?: string };
  projects: string[];
  items: Item[];
  warnings: string[];
  changes?: SnapshotChanges;
}

export interface SnapshotChanges {
  since: string;
  added: string[];
  removed: string[];
  updated: string[];
  hashChanged: string[];
}
