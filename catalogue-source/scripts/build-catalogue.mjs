#!/usr/bin/env node
/**
 * One command for a catalogue change (a new design, a design on hold):
 *
 *   1. static-export the flipbook at basePath /catalogue      (out/)
 *   2. replace the site's public/catalogue/ with that export
 *   3. build public/woodlark-hybrid-veneer-catalogue.pdf from the same SHEETS
 *
 * Edit src/lib/sheets.ts, run `npm run build:catalogue`, commit the changes it
 * makes under ../public, open a PR. Never hand-edit files in public/catalogue/.
 *
 * Next 16.4.x sometimes stops the first export with a SecurityFatalError
 * "upgrade" notice and exits non-zero; the same build run again succeeds, so
 * the export is retried once.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = resolve(root, '..');
const target = join(site, 'public', 'catalogue');

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit' });
  return r.status === 0;
}

rmSync(join(root, 'out'), { recursive: true, force: true });
if (!run('npm', ['run', 'build:embed']) && !run('npm', ['run', 'build:embed'])) {
  console.error('flipbook export failed twice');
  process.exit(1);
}
if (!existsSync(join(root, 'out', 'index.html'))) {
  console.error('export finished but out/index.html is missing');
  process.exit(1);
}

rmSync(target, { recursive: true, force: true });
cpSync(join(root, 'out'), target, { recursive: true });
console.log(`copied out/ -> ${target}`);

if (!run('npm', ['run', 'build:pdf'])) process.exit(1);
