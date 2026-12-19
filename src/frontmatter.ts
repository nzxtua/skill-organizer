/**
 * Minimal YAML frontmatter reader for SKILL.md / agent / command files.
 * Handles `key: value`, quoted values, `>`/`|` block scalars and `- item` lists,
 * which is all these files use in practice.
 */
export function parseFrontmatter(text: string): Record<string, string | string[]> {
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return {};
  const lines = m[1].split(/\r?\n/);
  const out: Record<string, string | string[]> = {};
  for (let i = 0; i < lines.length; i++) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(lines[i]);
    if (!kv) continue;
    const [, key, raw] = kv;
    const block: string[] = [];
    while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || lines[i + 1].trim() === '')) {
      block.push(lines[++i]);
    }
    if (/^[>|][+-]?$/.test(raw)) {
      const joined = block.map((l) => l.trim());
      out[key] = (raw.startsWith('>') ? joined.join(' ') : joined.join('\n')).trim();
    } else if (raw === '' && block.some((l) => /^\s*-\s/.test(l))) {
      out[key] = block.filter((l) => /^\s*-\s/.test(l)).map((l) => unquote(l.replace(/^\s*-\s*/, '')));
    } else {
      out[key] = unquote([raw, ...block.map((l) => l.trim())].join(' ').trim());
    }
  }
  return out;
}

function unquote(s: string): string {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1);
  return t;
}

export const asString = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(', ') : v);
