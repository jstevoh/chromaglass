// The needs queue (PLAN.md 50t): what one lane is waiting on another for, read first by every
// plan run. Format and why: `scripts/planlog.mjs`.
//
//   npm run needs                                  the open needs, Mac readings grouped by Mac, oldest first
//   npm run needs -- batch --mac mbp --out <dir>   one bash script that takes every Mac reading for
//                                                  that Mac in a row (`any` goes to whichever Mac asks)
//
// Why one batch a Mac a day. A reading owed on the Air or the MacBook Pro used to wait for its
// own thread to start a session on that Mac, take the lock, build, run one command and hand
// back: five to fifteen minutes of setup for a reading of one or two, and the thread that owed
// it often closed first, so the reading was owed for days (the "owed Air runs" lines that sit in
// the plan's items). The batch takes them all in one held session: each command's output goes to
// `<dir>/<need file name>.log` with its exit code, and `<dir>/DONE` is written last, so a session
// that was swept away while idle is read back from the folder rather than run again. The script
// exports `CG_FILM_PRIORITY=reading` (PLAN.md 50h-12) so every harness calling `acquireFilmLock()`
// and every `maclock.mjs run` step inside it queues ahead of plain films and nightly Mac shards
// even when the batch itself is not wrapped in `maclock run --priority reading`.
import { ROOT, readNeeds } from './planlog.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const root = opt('--root') ?? ROOT;   // another tree laid out the same way (`npm run planlog` reads a made one)
const needs = readNeeds(root);
const byAge = (a, b) => (a.added ?? '').localeCompare(b.added ?? '');

if (args[0] === 'batch') {
  const mac = opt('--mac'); const out = opt('--out');
  if (!mac || !out) { console.error('needs batch: --mac <air|mbp> --out <dir> are both needed'); process.exit(2); }
  const take = needs.filter((n) => n.kind === 'mac' && (n.mac === mac || n.mac === 'any')).sort(byAge);
  const q = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
  const macLabel = mac.replace(/[^a-z0-9_-]/gi, '') || 'mac';
  const lines = [
    '#!/bin/bash',
    `# ${take.length} Mac reading${take.length === 1 ? '' : 's'} for ${mac}, written by npm run needs`,
    '# To hold one lock across steps that do not call maclock themselves, run:',
    `#   node ~/cg-scratch/bin/maclock.mjs run --label needs-${macLabel} --priority reading -- bash <this-script>`,
    'set -u',
    // Set unconditionally so a caller's shell cannot accidentally downgrade a readings batch to film (PLAN.md 50h-12).
    'export CG_FILM_PRIORITY=reading',
    `cd ${q(root)} || exit 1`,
    `OUT=${q(out)}`,
    'mkdir -p "$OUT"',
    'rm -f "$OUT/DONE"',
  ];
  for (const n of take) {
    const name = n.file.split('/').pop().replace(/\.md$/, '');
    lines.push('', `# ${n.title || n.item}`, `{ echo "== ${name} ($(date -u +%FT%TZ))"`);
    for (const c of n.run) lines.push(`  echo "\\$ ${c.replace(/(["\\$`])/g, '\\$1')}"`, `  ${c}`, '  echo "exit $?"');   // its own line: a command's trailing # comment cannot swallow it
    lines.push(`} > "$OUT/${name}.log" 2>&1`);
  }
  lines.push('', 'date -u +%FT%TZ > "$OUT/DONE"', '');
  process.stdout.write(lines.join('\n'));
} else {
  if (!needs.length) { console.log('no open needs'); process.exit(0); }
  const groups = [['mac air', (n) => n.kind === 'mac' && n.mac === 'air'], ['mac mbp', (n) => n.kind === 'mac' && n.mac === 'mbp'],
    ['mac any', (n) => n.kind === 'mac' && n.mac === 'any'], ['check', (n) => n.kind === 'check'], ['owner', (n) => n.kind === 'owner']];
  for (const [name, f] of groups) {
    const g = needs.filter(f).sort(byAge); if (!g.length) continue;
    console.log(`\n${name} (${g.length})`);
    for (const n of g) console.log(`  ${n.added ?? '????-??-??'}  ${n.item}  ${n.title}  [waits: ${n.waits}]  ${n.file}`);
  }
}
