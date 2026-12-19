export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Worst aspect ratio of a row of areas laid along a side of length `side`. */
const worst = (row: number[], side: number) => {
  const sum = row.reduce((a, b) => a + b, 0);
  const max = Math.max(...row);
  const min = Math.min(...row);
  return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
};

/**
 * Squarified treemap (Bruls, Huizing, van Wijk): tiles with areas proportional to `values`,
 * kept close to square. `values` must be sorted from largest to smallest; zeros get no tile.
 */
export function squarify(values: number[], box: Rect): Rect[] {
  const total = values.reduce((a, b) => a + b, 0);
  const out: Rect[] = values.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
  if (!total) return out;
  const scale = (box.w * box.h) / total;
  const areas = values.map((v) => v * scale);
  let free = { ...box };
  let start = 0;
  while (start < areas.length && areas[start] > 0) {
    const side = Math.min(free.w, free.h);
    let end = start + 1;
    while (end < areas.length && areas[end] > 0 && worst(areas.slice(start, end + 1), side) <= worst(areas.slice(start, end), side)) end++;
    const row = areas.slice(start, end);
    const sum = row.reduce((a, b) => a + b, 0);
    // Lay the row along the short side, then cut it off the free space.
    const thick = sum / side;
    let offset = 0;
    row.forEach((a, k) => {
      const len = a / thick;
      out[start + k] =
        free.w >= free.h
          ? { x: free.x, y: free.y + offset, w: thick, h: len }
          : { x: free.x + offset, y: free.y, w: len, h: thick };
      offset += len;
    });
    free = free.w >= free.h ? { x: free.x + thick, y: free.y, w: free.w - thick, h: free.h } : { x: free.x, y: free.y + thick, w: free.w, h: free.h - thick };
    start = end;
  }
  return out;
}
