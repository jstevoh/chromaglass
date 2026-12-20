#!/usr/bin/env node
/**
 * Refuses a new `Math.hypot` under `src/` (PLAN 46j-2a), run by `npm run lint`.
 *
 *   node scripts/linthypot.mjs
 *
 * V8 gathers `Math.hypot`'s arguments into a fresh array on the heap on every
 * call, even in optimized code: 79.7 bytes a call on node 22, against nothing
 * for `Math.sqrt(x*x + y*y)` (the long reason is at the top of
 * `src/lib/hypot.ts`). In the frame that is garbage the collector has to come
 * back for, and a collection in the middle of a show is a dropped frame. 46j
 * swapped the frame's and the step's lengths to `hypot` from `src/lib/hypot.ts`
 * (#1710, #1713 and the beads line in 46j-2b), and `npm run eargc` holds the
 * bytes that swap won. What no check held was the next line someone writes:
 * `Math.hypot` is the obvious way to take a length, it reads well, and it is
 * what a model or a person reaches for first. This is that check.
 *
 * Why a count per file and not a flat ban. On 2026-12-18 there were still 100
 * calls in 56 files, most of them code that runs once (a pointer handler, a
 * preset's set-up, a layout), where 80 bytes is nothing and `Math.hypot`'s
 * guard against overflow costs no one anything. Telling frame code from
 * set-up code by reading the source is a guess (a pointer handler runs sixty
 * times a second while a finger is down), and a lint that guesses gets turned
 * off. So the line drawn is the one that can be held exactly: no file may
 * have more calls than it has today, and a file not in the table may have
 * none. Swapping one away is always welcome and never turns this red; it
 * prints a note so the allowance can be lowered in the same PR, which keeps
 * the ratchet from growing back.
 *
 * Code that truly runs once and wants the guard can say so on the line, in a
 * comment, `hypot: once`, and is not counted. Comments are stripped before
 * counting, so prose that names `Math.hypot` (this file, `src/lib/hypot.ts`)
 * is never counted either.
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

/* Calls per file on 2026-12-18 (main at f231d0f plus 46j-2b), lowered on
   2026-12-19 by 46j-2d, which swapped the calls that run every frame, every
   pointer move, every cell of a loop, every bin of a spectrum or every probe
   of the magnets' field each step (35 files, 59 calls: 100 to 41). What is
   left runs once (a layout, a preset's set-up), runs only in a check (the
   lamp's JS mirror), takes three arguments, or is in a file an open PR is
   rewriting (PhonePlay, gpu/fluid/inputs, vortexFilaments). Lower a number
   when a PR swaps calls away; never raise one. */
const ALLOWED = {
  'src/components/RemoteControl.tsx': 1,
  'src/components/phone/PhonePlay.tsx': 3,
  'src/gpu/fluid/inputs.ts': 2,
  'src/gpu/fluid/reads.ts': 1,
  'src/gpu/lampBoil.ts': 1,
  'src/gpu/output.ts': 1,
  'src/gpu/wgsl/lampField.ts': 3,
  'src/lib/lampBoil.ts': 2,
  'src/lib/lens.ts': 6,
  'src/lib/lucky.ts': 1,
  'src/lib/macroLanding.ts': 1,
  'src/lib/melodyWalk.ts': 1,
  'src/lib/miscibility.ts': 1,
  'src/lib/oilLay.ts': 5,
  'src/lib/optics.ts': 1,
  'src/lib/phone.ts': 1,
  'src/lib/picturePalette.ts': 2,
  'src/lib/polar.ts': 1,
  'src/lib/rimMask.ts': 1,
  'src/lib/vortexFilaments.ts': 5,
  'src/sim/ringsLay.ts': 1,
};

// Tracked files and new ones not yet added (a lint run before the commit
// must see the file being written), less what .gitignore leaves out.
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src'], { encoding: 'utf8' })
  .split('\n').filter((f) => /\.(ts|tsx|js|mjs)$/.test(f) && f !== 'src/lib/hypot.ts');
// A run that finds no source (run from the wrong folder, a git that lists
// nothing) would find no calls and pass; refuse it instead.
const listed = Object.keys(ALLOWED).filter((f) => files.includes(f)).length;
if (files.length < 100 || listed < Object.keys(ALLOWED).length / 2) {
  console.error(`linthypot: read ${files.length} source files and ${listed} of the table's; run it from the repository's root`);
  process.exit(1);
}

// Blank out comments but keep line numbers, so a hit can name its line. A
// string holding "//" (a URL) would cut its line short, which can only hide a
// call written after it on that line, never invent one.
const strip = (t) => t
  .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
  .split('\n').map((l) => (/hypot: once/.test(l) ? '' : l.replace(/\/\/.*$/, '')));

// Any use, not only a call: Math.hypot handed on (a reduce, a map) makes the
// same array each time it is called, and so does a name destructured from
// Math. The table was counted with the first pattern and has no destructures.
const CALL = /\bMath\s*\.\s*hypot\b|\bhypot\b[^}]*\}\s*=\s*Math\b/g;
let bad = 0;
const fell = [];
for (const f of files) {
  const lines = strip(readFileSync(f, 'utf8'));
  const hits = [];
  lines.forEach((l, i) => { for (const _ of l.matchAll(CALL)) hits.push(i + 1); });
  const allowed = ALLOWED[f] ?? 0;
  if (hits.length > allowed) {
    bad++;
    console.error(`${f}: ${hits.length} Math.hypot call(s), ${allowed} allowed (lines ${hits.join(', ')})`);
  } else if (hits.length < allowed) fell.push(`${f} ${allowed} → ${hits.length}`);
}
for (const f of Object.keys(ALLOWED)) if (!files.includes(f)) fell.push(`${f} (gone)`);

if (fell.length) console.log(`linthypot: fewer Math.hypot calls than allowed; lower ALLOWED in scripts/linthypot.mjs:\n  ${fell.join('\n  ')}`);
if (bad) {
  console.error(
    `\n  Math.hypot gathers its arguments into a new array on every call (about 80 B),\n` +
    `  even optimized. Use hypot(x, y) from src/lib/hypot.ts. Code that runs once\n` +
    `  and wants Math.hypot's overflow guard can mark its line with a comment,\n` +
    `  "hypot: once". (PLAN 46j-2a; the reason at length is at the top of this file.)\n`);
  process.exit(1);
}
console.log(`linthypot: ok (no file has more Math.hypot calls than it had on 2026-12-18)`);
