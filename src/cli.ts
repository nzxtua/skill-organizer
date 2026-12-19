import { collect } from './collect.ts';
import { defaultEnv } from './env.ts';
import { openFile, writeReport } from './report.ts';
import { saveSnapshot } from './snapshot.ts';

const args = process.argv.slice(2);
const extraProjects = args.flatMap((a, i) => (a === '--project' && args[i + 1] ? [args[i + 1]] : []));

const env = defaultEnv({ online: args.includes('--online'), extraProjects });
const snap = await collect(env);
const file = saveSnapshot(env, snap);
const report = writeReport(env, snap);

const count = (k: string) => snap.items.filter((i) => i.kind === k).length;
const queue = snap.items
  .filter((i) => i.kind !== 'connector' && !i.parentId && (i.score?.total ?? 0) > 0)
  .sort((a, b) => b.score!.total - a.score!.total);

console.log(`Snapshot: ${file}`);
console.log(report ? `Report:   ${report}` : 'Report:   skipped, UI not built (run `npm run build`)');
if (report && args.includes('--open')) openFile(report);
console.log(
  `plugins ${count('plugin')} · skills ${count('skill')} · mcp ${count('mcp')} · hooks ${count('hook')} · agents ${count('agent')} · commands ${count('command')} · connectors ${count('connector')} · projects ${snap.projects.length}`,
);
for (const w of snap.warnings) console.log(`! ${w}`);
if (snap.changes) {
  const c = snap.changes;
  console.log(`Since ${c.since}: +${c.added.length} −${c.removed.length} ~${c.updated.length} silent ${c.hashChanged.length}`);
}
console.log('\nTop review candidates:');
for (const i of queue.slice(0, 10)) {
  console.log(`  ${String(i.score!.total).padStart(3)}  ${i.kind.padEnd(7)} ${i.name}  (${i.score!.parts.map((p) => p.label).join(', ')})`);
}
