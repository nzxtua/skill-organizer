import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Item } from '../src/types.ts';
import { fingerprint, isReviewed } from '../ui/src/data.ts';

const plugin = (over: Partial<Item> = {}): Item => ({
  id: 'plugin:x@m',
  kind: 'plugin',
  name: 'x',
  scope: 'user',
  tier: 'community',
  enabled: true,
  notes: [],
  facts: {},
  commands: [],
  version: '1.0.0',
  hash: 'aaa',
  score: { total: 35, parts: [{ label: 'never used', points: 25 }, { label: 'medium risk', points: 10 }] },
  ...over,
});

test('a reviewed item stays reviewed in the next scan when nothing about it changed', () => {
  const store = { [plugin().id]: fingerprint(plugin()) };
  const rescanned = plugin({ score: { total: 35, parts: [{ label: 'medium risk', points: 10 }, { label: 'never used', points: 25 }] } });
  assert.ok(isReviewed(rescanned, store));
});

test('a reviewed item comes back when its files change or it gets a new reason', () => {
  const store = { [plugin().id]: fingerprint(plugin()) };
  assert.ok(!isReviewed(plugin({ hash: 'bbb' }), store));
  const worse = plugin({ score: { total: 60, parts: [...plugin().score!.parts, { label: 'shadowed duplicate', points: 30 }] } });
  assert.ok(!isReviewed(worse, store));
});

test('an item without a hash falls back to its version', () => {
  const noHash = plugin({ hash: undefined });
  const store = { [noHash.id]: fingerprint(noHash) };
  assert.ok(isReviewed(plugin({ hash: undefined }), store));
  assert.ok(!isReviewed(plugin({ hash: undefined, version: '1.1.0' }), store));
});
