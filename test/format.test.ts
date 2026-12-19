import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bySeverity, reasonParts } from '../ui/src/format.ts';

test('a hook reason inherited from a child splits into prose, command and source', () => {
  const r = '[high] Runs 2 shell hooks automatically from a reviewed source: PreToolUse(Bash): sh -c "x — y" — hook hooks/hooks.json';
  assert.deepEqual(reasonParts(r), {
    text: 'Runs 2 shell hooks automatically from a reviewed source',
    code: 'PreToolUse(Bash): sh -c "x — y"',
    from: 'hook hooks/hooks.json',
  });
});

test('a plain reason stays whole, and a dash inside the prose is not taken for a source', () => {
  assert.deepEqual(reasonParts('[medium] Bundles 3 script files'), { text: 'Bundles 3 script files', from: undefined });
  assert.equal(reasonParts('[high] Fetches pkg@latest — fresh on every start').from, undefined);
});

test('reasons sort most severe first', () => {
  assert.deepEqual(bySeverity(['[low] a', '[critical] b', '[medium] c', '[high] d']), ['[critical] b', '[high] d', '[medium] c', '[low] a']);
});
