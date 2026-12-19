import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Item } from '../src/types.ts';
import { buildModel, contextTokens, planScript, toCsv, toMarkdown } from '../ui/src/data.ts';

const item = (over: Partial<Item> & Pick<Item, 'id' | 'kind' | 'name'>): Item => ({
  scope: 'user', tier: 'community', enabled: true, notes: [], facts: {}, commands: [], ...over,
});
const model = (items: Item[]) =>
  buildModel({ schema: 1, createdAt: '2026-12-01T00:00:00Z', host: {}, projects: [], items, warnings: [] });

test('a plugin costs what its enabled skills and agents cost; MCP servers and disabled items are free', () => {
  const plugin = item({ id: 'p', kind: 'plugin', name: 'aws' });
  const items = [
    plugin,
    item({ id: 'p/s', kind: 'skill', name: 'abcd', description: 'x'.repeat(36), parentId: 'p' }),
    item({ id: 'p/a', kind: 'agent', name: 'ab', description: 'x'.repeat(6), parentId: 'p' }),
    item({ id: 'p/m', kind: 'mcp', name: 'server', parentId: 'p' }),
    item({ id: 'p/off', kind: 'skill', name: 'off', description: 'x'.repeat(400), parentId: 'p', enabled: false }),
  ];
  assert.equal(contextTokens(plugin, model(items)), 10 + 2);
});

test('the plan script runs shell actions and leaves links as comments', () => {
  const script = planScript([
    item({ id: 'a', kind: 'plugin', name: 'aws', commands: [{ label: 'Disable', command: 'claude plugin disable aws' }, { label: 'Uninstall', command: 'claude plugin uninstall aws' }] }),
    item({ id: 'c', kind: 'plugin', name: 'ctx', commands: [{ label: 'Remove on claude.ai', command: 'https://claude.ai/customize' }] }),
  ]);
  const lines = script.split('\n').filter((l) => !l.startsWith('# Skill'));
  assert.deepEqual(lines, ['claude plugin uninstall aws', '# ctx: Remove on claude.ai at https://claude.ai/customize']);
});

test('CSV export quotes fields with commas or quotes, so a spreadsheet keeps the columns', () => {
  const tricky = item({ id: 'x', kind: 'skill', name: 'say "hi", twice' });
  const [header, row] = toCsv([tricky], model([tricky])).split('\r\n');
  assert.equal(header.split(',').length, row.replace(/"[^"]*(""[^"]*)*"/g, 'Q').split(',').length);
  assert.ok(row.startsWith('"say ""hi"", twice",skill,'));
});

test('Markdown export escapes pipes so a name cannot break the table', () => {
  const piped = item({ id: 'y', kind: 'command', name: 'a|b' });
  const lines = toMarkdown([piped], model([piped])).split('\n');
  assert.equal(lines[2].split(/(?<!\\)\|/).length, lines[0].split('|').length);
});
