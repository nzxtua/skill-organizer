import path from 'node:path';
import { readJson } from '../fsutil.ts';
import type { Item, RiskFacts } from '../types.ts';
import { baseItem, type Owner } from './components.ts';

export interface McpConfig {
  type?: string;
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  headers?: Record<string, string>;
}

const SECRET_NAME = /(key|token|secret|passw|pat\b|credential|auth)/i;
const ENV_REF = /^\$\{?[A-Za-z_][A-Za-z0-9_]*(:-[^}]*)?\}?$/;
const RUNNERS = new Set(['npx', 'uvx', 'bunx', 'pnpx']);
/** Runner flags that take a value, so the value is not mistaken for the package. */
const VALUE_FLAGS = new Set(['--python', '-p', '--with', '--index', '--index-url', '--extra-index-url', '--package', '--registry', '--cache']);

export function mcpFacts(cfg: McpConfig): RiskFacts {
  const facts: RiskFacts = {};
  const transport = cfg.type ?? (cfg.command ? 'stdio' : cfg.url ? 'http' : undefined);
  if (transport) facts.mcpTransport = transport as RiskFacts['mcpTransport'];
  if (cfg.command) facts.mcpCommand = [cfg.command, ...(cfg.args ?? [])].join(' ');
  const unpinned = unpinnedPackage(cfg.command, cfg.args ?? []);
  if (unpinned) facts.unpinnedPackage = unpinned;
  const literal = [...Object.entries(cfg.env ?? {}), ...Object.entries(cfg.headers ?? {})]
    .filter(([k, v]) => SECRET_NAME.test(k) && typeof v === 'string' && v.trim() !== '' && !ENV_REF.test(v.trim().replace(/^Bearer\s+/i, '')))
    .map(([k]) => k);
  if (literal.length) facts.literalSecretEnvKeys = literal;
  return facts;
}

/** The package a runner (npx/uvx/…) fetches without a fixed version, or undefined when pinned or not a runner. */
export function unpinnedPackage(command: string | undefined, args: string[]): string | undefined {
  if (!command) return undefined;
  const bin = path.basename(command).replace(/\.(cmd|exe)$/i, '').toLowerCase();
  if (!RUNNERS.has(bin)) return undefined;
  const fromIdx = args.indexOf('--from');
  const pkg = fromIdx >= 0 ? args[fromIdx + 1] : args.find((a, i) => !a.startsWith('-') && !VALUE_FLAGS.has(args[i - 1]));
  if (!pkg) return undefined;
  if (bin === 'uvx') {
    if (/==|@[0-9a-f]{7,}$|@v?\d/.test(pkg)) return undefined;
    return pkg;
  }
  const at = pkg.lastIndexOf('@');
  const version = at > 0 ? pkg.slice(at + 1) : '';
  if (version && version !== 'latest' && !/^[\^~*]/.test(version)) return undefined;
  return pkg;
}

export function mcpItem(name: string, cfg: McpConfig, owner: Owner, configPath: string): Item {
  const item = baseItem(owner, 'mcp', name, configPath);
  item.facts = mcpFacts(cfg);
  item.description = cfg.url ?? item.facts.mcpCommand;
  return item;
}

/** User-scope and local-scope servers from ~/.claude.json, project-scope servers from <project>/.mcp.json. */
export function readConfiguredMcp(claudeJsonPath: string, projects: string[]): Item[] {
  const cj = readJson<any>(claudeJsonPath) ?? {};
  const items: Item[] = [];
  const user: Owner = { idPrefix: 'user:', scope: 'user', tier: 'local', usagePrefix: '', enabled: true };
  for (const [name, cfg] of Object.entries<McpConfig>(cj.mcpServers ?? {})) {
    const item = mcpItem(name, cfg, user, claudeJsonPath);
    item.commands.push({ label: 'Remove', command: `claude mcp remove "${name}" -s user` });
    items.push(item);
  }
  for (const [projectPath, p] of Object.entries<any>(cj.projects ?? {})) {
    const disabled = new Set<string>(p.disabledMcpServers ?? []);
    const local: Owner = { idPrefix: `local:${projectPath}:`, scope: 'local', tier: 'local', projectPath, usagePrefix: '', enabled: true };
    for (const [name, cfg] of Object.entries<McpConfig>(p.mcpServers ?? {})) {
      const item = mcpItem(name, cfg, local, claudeJsonPath);
      item.enabled = !disabled.has(name);
      item.commands.push({ label: 'Remove', command: `cd "${projectPath}"; claude mcp remove "${name}" -s local` });
      items.push(item);
    }
  }
  for (const projectPath of projects) {
    const file = path.join(projectPath, '.mcp.json');
    const servers = readJson<any>(file)?.mcpServers;
    if (!servers) continue;
    const state = findProjectState(cj, projectPath);
    const owner: Owner = { idPrefix: `project:${projectPath}:`, scope: 'project', tier: 'local', projectPath, usagePrefix: '', enabled: 'unknown' };
    for (const [name, cfg] of Object.entries<McpConfig>(servers)) {
      const item = mcpItem(name, cfg, owner, file);
      item.enabled = state.disabledMcpjsonServers?.includes(name)
        ? false
        : state.enableAllProjectMcpServers || state.enabledMcpjsonServers?.includes(name)
          ? true
          : 'unknown';
      if (item.enabled === 'unknown') item.notes.push('Not approved yet: Claude Code asks before starting it');
      item.commands.push({ label: 'Remove', command: `cd "${projectPath}"; claude mcp remove "${name}" -s project` });
      items.push(item);
    }
  }
  return items;
}

function findProjectState(cj: any, projectPath: string): any {
  const norm = (s: string) => s.replace(/\\/g, '/').toLowerCase();
  const key = Object.keys(cj.projects ?? {}).find((k) => norm(k) === norm(projectPath));
  return key ? cj.projects[key] : {};
}
