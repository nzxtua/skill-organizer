import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Item, ItemKind, RiskLevel } from '../src/types.ts';
import { type Filters, passes } from '../ui/src/data.ts';

const item = (name: string, kind: ItemKind, level: RiskLevel): Item => ({
  id: `${kind}:${name}`, kind, name, scope: 'user', tier: 'community', enabled: true, notes: [], facts: {}, commands: [],
  risk: { level, reasons: [] },
});
const items = [item('aws', 'plugin', 'high'), item('grill', 'skill', 'low'), item('ctx', 'mcp', 'high'), item('docs', 'skill', 'medium')];
const filters = (over: Partial<Filters>): Filters => ({ query: '', kinds: new Set(), risks: new Set(), ...over });
const names = (f: Filters, ignore?: 'kind' | 'risk') => items.filter((i) => passes(i, f, ignore)).map((i) => i.name);

test('no chips selected shows everything; chips in one facet widen, across facets narrow', () => {
  assert.deepEqual(names(filters({})), ['aws', 'grill', 'ctx', 'docs']);
  assert.deepEqual(names(filters({ kinds: new Set(['plugin', 'mcp']) })), ['aws', 'ctx']);
  assert.deepEqual(names(filters({ kinds: new Set(['skill']), risks: new Set(['medium']) })), ['docs']);
});

test('chips combine with the search text', () => {
  assert.deepEqual(names(filters({ query: 'g', kinds: new Set(['skill']) })), ['grill']);
});

test('counting a facet ignores its own selection but keeps the other one', () => {
  const f = filters({ kinds: new Set(['skill']), risks: new Set(['medium']) });
  assert.deepEqual(names(f, 'risk'), ['grill', 'docs']);
  assert.deepEqual(names(f, 'kind'), ['docs']);
});
