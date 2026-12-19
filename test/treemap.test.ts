import assert from 'node:assert/strict';
import { test } from 'node:test';
import { squarify } from '../ui/src/treemap.ts';

const box = { x: 0, y: 0, w: 600, h: 400 };
const values = [500, 300, 120, 50, 20, 10];
const tiles = squarify(values, box);

test('each tile area is proportional to its value and the tiles fill the box', () => {
  const total = values.reduce((a, b) => a + b, 0);
  tiles.forEach((t, i) => assert.ok(Math.abs(t.w * t.h - (values[i] / total) * box.w * box.h) < 1e-6));
});

test('tiles stay inside the box and do not overlap', () => {
  for (const t of tiles) assert.ok(t.x >= -1e-9 && t.y >= -1e-9 && t.x + t.w <= box.w + 1e-9 && t.y + t.h <= box.h + 1e-9);
  for (let i = 0; i < tiles.length; i++)
    for (let j = i + 1; j < tiles.length; j++) {
      const [a, b] = [tiles[i], tiles[j]];
      const overlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-6 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-6;
      assert.ok(!overlap, `tiles ${i} and ${j} overlap`);
    }
});

test('the largest tile is not a sliver', () => {
  const t = tiles[0];
  assert.ok(Math.max(t.w / t.h, t.h / t.w) < 3);
});
