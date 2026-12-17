// Carry the plan's log into its section files, then sweep what closed into the archive
// (PLAN.md 50s). The plan run does this once a day, in one PR of its own, so that the PRs that
// ship work never edit a line of the plan another PR is editing (why: `scripts/planlog.mjs`).
//
//   npm run planfold             fold every entry in docs/plan/log/, then `node scripts/planarchive.mjs`
//   npm run planfold -- --dry    say what it would do, write nothing
//
// The entries stay where they are after the fold: they are the plan's record of what shipped,
// in the PR's own words, one file each, and running the fold again finds nothing to do. An
// entry the fold cannot place (a found item with no family and no section file, a shipped item
// that stands in a table, a note on an item that already closed) is printed for the run to
// place by hand.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ROOT, fold, lint } from './planlog.mjs';

const dry = process.argv.includes('--dry');
const rootAt = process.argv.indexOf('--root');   // a made tree (`npm run planlog`)
const root = rootAt > 0 ? path.resolve(process.argv[rootAt + 1]) : ROOT;
const bad = lint(root);
if (bad.length) { console.error(`planfold: the log does not read; fix these first:\n  ${bad.join('\n  ')}`); process.exit(1); }
const did = fold(root, { write: !dry });
for (const d of did) console.log(d);
console.log(`${did.length} change${did.length === 1 ? '' : 's'}${dry ? ' (dry: nothing written)' : ''}`);
if (!dry) execFileSync(process.execPath, [path.join(ROOT, 'scripts/planarchive.mjs'), '--root', root], { stdio: 'inherit' });
