// Registers (or with --remove, deletes) a weekly Windows Task Scheduler run of the collector.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const TASK = 'skill-organizer weekly scan';
const cli = path.join(import.meta.dirname, '..', 'src', 'cli.ts');
const args = process.argv.includes('--remove')
  ? ['/Delete', '/TN', TASK, '/F']
  : ['/Create', '/SC', 'WEEKLY', '/D', 'MON', '/ST', '10:00', '/TN', TASK, '/TR', `"${process.execPath}" "${cli}"`, '/F'];
execFileSync('schtasks', args, { stdio: 'inherit' });
