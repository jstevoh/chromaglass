// Which checks a pull request waits for (PLAN.md 19ak-20b).
//
// Until 2026-12-26 a push to a pull request started up to nine jobs: `reach`,
// the typecheck, the check-change guard, three Measure parts (`logic`, `sound`,
// `sound2`) and three that only gathered the rest. In the four days before
// that, pull requests took about two thirds of the repository's Linux time, and
// a private repository pays for that time. The minutes were not where the
// catches were. Of `logic`'s 197 checks, 174 take three minutes between them.
// `sound` and `sound2` took two fifths of it for ten red runs in 1,609.
//
// So a pull request is one job now, `Measure` in checks.yml, and it runs the
// quick checks of `logic` and the slow ones that hold the rest (the typecheck,
// the build, the manifest, that every script parses, the Mac's guard). The
// other slow ones wait for main, where `Main checks` (mainchecks.yml) runs
// `logic`, `sound` and `sound2` whole, once for each batch of merges. A check
// that goes red there is live for as long as the batch took, which is the
// trade the owner made for main's lab and browser checks in 19ak-20.
//
// Two kinds wait: a check whose entry in checks.json says `"pr": "own"`, and
// every check on a `sound` part. The second needs no mark, because a mark
// could be forgotten: a sound check added by a pull request that was open when
// this landed would otherwise go back on every push.
//
// "own" because such a check still runs on the pull request that is about it.
// A slow check is worth its minute there, and nowhere else is as good a place
// to find that it broke. Three things make a diff its own:
//
//   1. The check itself moved: its entry in the manifest (beyond the mark), the
//      npm scripts it runs, or a script it starts.
//   2. The diff changes a file that few checks read, this one among them. A
//      file read by FEW checks or fewer is about those checks; one that forty
//      read (`src/types.ts`, `scripts/frame.mjs`) says nothing about any of
//      them, and running what it reaches would be running everything again.
//   3. For a check on a sound part, the diff changes the app's sound code. The
//      ear and the music's analyser are read by many sound checks at once, so
//      the second rule never picks them, and they are what those checks are for.
//
// FEW is 4. Replayed over the 250 merges to 2026-12-26 with every check's
// median time, the checks these rules add cost nothing for half, nine seconds or less for
// three merges in four, 67 s at the ninetieth percentile and 80 s at the ninety-fifth; three merges
// passed four minutes. At 2, 6 and 10 the figures are nearly the same: files
// are read by a couple of checks or by dozens, so the line sits in a gap.
//
// What this never does is change a check. No bar, input or timeout differs
// between the pull request and main, and what waited is named in a notice.

import fs from 'node:fs';
import path from 'node:path';
import { entryFiles, npmScriptsOf, reads, trace } from './checks.mjs';
import { laneKey } from './labparts.mjs';

export const FEW = 4;
// The app's own sound code: what listens, what finds the beat, the bar, the
// pitch and the song's shape in it, and what writes sound into a file.
export const SOUND_CODE = /^src\/lib\/(analyserEmulator|audio\w*|barGrid|beatClock|chroma|ear[A-Z]\w*|fft|harmony|hearAhead\w*|hitSource|kickBloom|liveAudio\w*|music\w*|mux\w+|pitchFine|plateKick|pulseEar|simulatedMusic|slidingMedian|song\w*|sound\w*|tempo\w*)\.ts$/;
const onSound = (c) => /^sound\d*$/.test(c.shard);
export const waitsForMain = (c) => c.pr === 'own' || onSound(c);

// An entry less the mark and its prose: where a check runs is not the check.
const said = (c) => JSON.stringify({ ...c, pr: undefined, why: undefined, shard: undefined });

/*
  Of `checks` (what reach.mjs selected on a pull request), those that run there
  and those that wait. `before` and `after` are each { manifest, pkg } as
  reach.mjs reads them from the merge commit's two sides; `readsOf` is
  `checkReads`' answer, which follows what a check's scripts import into src/.
  Without it (esbuild did not load) the text trace stands in: it finds every
  path a script names or imports, only not what those files import in turn.
*/
export function prSplit(checks, files, { before, after, root, readsOf = null }) {
  const waiting = checks.filter(waitsForMain);
  if (!waiting.length) return { run: checks, wait: [], own: [] };
  const scriptsNow = after.pkg?.scripts ?? {}, scriptsWas = before.pkg?.scripts ?? {};
  const was = new Map((before.manifest?.checks ?? []).map((c) => [c.name, c]));
  const readBy = new Map(after.manifest.checks.map((c) => [laneKey(c), readsOf?.get(c)?.reads ?? trace(entryFiles(c.run, scriptsNow), root)]));
  const changed = files.filter((f) => f !== 'scripts/checks.json' && f !== 'package.json');
  const few = changed.filter((f) => after.manifest.checks.filter((c) => reads(readBy.get(laneKey(c)), f)).length <= FEW);
  const sound = changed.filter((f) => SOUND_CODE.test(f));
  const isOwn = (c) => {
    const old = was.get(c.name);
    if (!old || said(old) !== said(c)) return true;
    if ([...npmScriptsOf(c.run, scriptsNow)].some((n) => scriptsNow[n] !== scriptsWas[n])) return true;
    const entry = entryFiles(c.run, scriptsNow);
    if (changed.some((f) => entry.has(f))) return true;
    const r = readBy.get(laneKey(c));
    return few.some((f) => reads(r, f)) || (onSound(c) && sound.some((f) => reads(r, f)));
  };
  const own = waiting.filter(isOwn);
  const wait = waiting.filter((c) => !own.includes(c));
  return { run: checks.filter((c) => !wait.includes(c)), wait, own };
}

/*
  The pull request's room. `logic` grew from about four minutes to thirty-five
  before anybody moved anything, because no one check was the one that filled
  it. The checks above take 300 s on the four cores of a public repository's
  Linux machine (medians of 2026-12-22 to 26) and 434 on two, which is what a
  private repository gets. Past eight minutes the run warns
  and names the longest checks that have no mark: one of them has outgrown the
  pull request. A warning and not a red, because GitHub's machines come in
  speeds up to 1.7 times apart (checks.yml's notes on Measure's bound).
*/
export const PR_ROOM = 8;
export function prRoomWarning(results) {
  const secs = results.reduce((s, x) => s + x.secs, 0);
  if (secs <= PR_ROOM * 60) return null;
  const long = results.filter((x) => !waitsForMain(x.c) && !x.c.always).sort((a, b) => b.secs - a.secs).slice(0, 5);
  return { title: `The pull request's checks took ${Math.round(secs / 60)} minutes`, text: `They are held to about ${PR_ROOM} (PLAN.md 19ak-20b). The longest that run on every pull request: ${long.map((x) => `${x.c.name} ${Math.round(x.secs)} s`).join('; ')}. One that takes over ten seconds and is not about every change can wait for main with "pr": "own" in scripts/checks.json.` };
}

// checks.yml's jobs, by id: each one's own text, from its line to the next's.
const jobsOf = (yml) => {
  const body = yml.slice(yml.search(/^jobs:$/m));
  const at = [...body.matchAll(/^  ([a-z][\w-]*):$/gm)];
  return at.map((m, i) => ({ id: m[1], text: body.slice(m.index, at[i + 1]?.index ?? body.length) }));
};
const NOT_PR = /^    if: \$\{\{ github\.event_name != 'pull_request'(?: && [^\n]*)? \}\}$/m;
// The jobs a pull request starts: those without the guard above. There is one.
export const prJobs = (yml) => jobsOf(yml).filter((j) => !NOT_PR.test(j.text)).map((j) => j.id);

export function prchecksSelftest(say, { man, wf, root }) {
  // The workflow: one job on a pull request, under the name the branch rule
  // requires, holding every step the jobs it replaced had.
  const on = prJobs(wf);
  const job = jobsOf(wf).find((j) => j.id === 'measure')?.text ?? '';
  say(on.join() === 'measure' && /^    name: Measure$/m.test(job), `a pull request starts one job of checks.yml, Measure (${on.join(', ') || 'none'})`);
  const loose = wf.replace("    if: ${{ github.event_name != 'pull_request' }}\n", '');
  say(loose !== wf && prJobs(loose).length === 2, `control: with one job's guard taken out it reads ${prJobs(loose).join(', ')}`);
  const needs = [[/run: node scripts\/checkguard\.mjs --diff$/m, 'the check-change guard'], [/run: node scripts\/reach\.mjs --diff$/m, 'the selection'], [/run: node scripts\/checks\.mjs --ci "\$PARTS"$/m, 'the checks'], [/CHECKS_ONLY: \$\{\{ steps\.reach\.outputs\.only \}\}/, 'the names selected']];
  const lacks = needs.filter(([re]) => !re.test(job)).map(([, what]) => what);
  say(!lacks.length, `and it runs ${needs.map(([, w]) => w).join(', ')}${lacks.length ? `; not ${lacks.join(', ')}` : ''}`);

  // The marks: only where they mean something, and never on what a pull
  // request's run is held up by.
  const prParts = man.shards.pr ?? [];
  const astray = man.checks.filter((c) => c.pr && !prParts.includes(c.shard));
  say(!astray.length, `every check marked "own" is on a part pull requests run${astray.length ? `; not ${astray.map((c) => c.name).join('; ')}` : ` (${man.checks.filter((c) => c.pr).length} of them, and ${man.checks.filter(onSound).length} on the sound parts)`}`);

  // The rules, on a made-up tree: what each file is read by is given, so the
  // case is the rule and not the trace.
  const entry = (name, over = {}) => ({ name, shard: 'logic', run: `node scripts/${name}.mjs`, ...over });
  const checks = [entry('quick'), entry('slow', { pr: 'own' }), entry('slow2', { pr: 'own' }), entry('ear', { shard: 'sound' }), entry('song', { shard: 'sound2' }), ...[1, 2, 3].map((i) => entry(`q${i}`))];
  const tree = (cs, scripts = {}) => ({ manifest: { shards: { measure: ['logic', 'sound', 'sound2'], mac: ['x'], pr: ['logic', 'sound', 'sound2'] }, checks: cs }, pkg: { scripts } });
  const READS = { quick: ['src/types.ts'], slow: ['src/types.ts', 'src/sim/soap.ts'], slow2: ['src/types.ts'], ear: ['src/types.ts', 'src/lib/pulseEar.ts'], song: ['src/lib/songMap.ts'], q1: ['src/types.ts', 'src/lib/pulseEar.ts'], q2: ['src/types.ts', 'src/lib/pulseEar.ts'], q3: ['src/lib/pulseEar.ts', 'src/lib/songMap.ts'] };
  const split = (files, { was = checks, now = checks, a = {}, b = {}, bare = false } = {}) => {
    const readsOf = bare ? null : new Map(now.map((c) => [c, { reads: new Set([`scripts/${c.name}.mjs`, ...(READS[c.name] ?? [])]) }]));
    const s = prSplit(now, files, { before: tree(was, a), after: tree(now, b), root, readsOf });
    return s.run.filter(waitsForMain).map((c) => c.name).join() || 'none';
  };
  const swap = (name, over) => checks.map((c) => (c.name === name ? { ...c, ...over } : c));
  const cases = [
    [split(['docs/guide.md']), 'none', 'a file no slow check reads leaves them all to main'],
    [split(['src/types.ts']), 'none', `a file ${FEW + 2} checks read leaves them all to main`],
    [split(['src/sim/soap.ts']), 'slow', 'a file one slow check reads runs that one'],
    [split(['scripts/slow2.mjs']), 'slow2', "a slow check's own script runs it"],
    [split(['src/lib/pulseEar.ts']), 'ear', 'sound code runs the sound check that reads it'],
    [split(['src/lib/songMap.ts']), 'song', 'and only that one'],
    [split(['scripts/checks.json'], { was: swap('slow', { run: 'node scripts/slow.mjs --old' }) }), 'slow', "a slow check's changed entry runs it"],
    [split(['scripts/checks.json'], { was: swap('slow', { pr: undefined, why: ['moved'] }) }), 'none', 'but the mark itself, or its prose, is no change to it'],
    [split(['scripts/checks.json'], { was: checks.filter((c) => c.name !== 'slow') }), 'slow', 'a new slow check runs on the pull request that brings it'],
    [split(['package.json'], { now: swap('slow', { run: ['npm', 'run', 'slow'].join(' ') }), was: swap('slow', { run: ['npm', 'run', 'slow'].join(' ') }), a: { slow: 'node scripts/slow.mjs' }, b: { slow: 'node scripts/slow.mjs --more' } }), 'slow', 'a changed npm script runs the slow check behind it'],
    [split(['scripts/slow.mjs'], { bare: true }), 'slow', 'without esbuild a slow check still runs for its own script'],
  ];
  for (const [got, want, what] of cases) say(got === want, `${what}${got === want ? '' : ` — got ${got}`}`);
  // Main never asks: every entry of the three parts is in its run.
  const r = prSplit(checks, ['docs/guide.md'], { before: tree(checks), after: tree(checks), root, readsOf: new Map() });
  say(r.run.length + r.wait.length === checks.length && r.run.filter((c) => waitsForMain(c)).length === 0, `what does not run is named: ${r.wait.length} of ${checks.length} wait`);

  const took = (n, secs, over) => ({ c: entry(n, over), secs });
  const w = prRoomWarning([took('a', 300), took('b', 200, { pr: 'own' }), took('Typecheck', 40, { always: true })]);
  say(prRoomWarning([took('a', PR_ROOM * 60)]) === null && /a 300 s/.test(w?.text) && !/b 200|Typecheck/.test(w?.text), `past ${PR_ROOM} minutes the run warns and names the unmarked checks that took longest, and at ${PR_ROOM} it does not`);

  // The names SOUND_CODE is for exist: a rename would empty it in silence.
  const lib = fs.readdirSync(path.join(root, 'src/lib')).filter((f) => SOUND_CODE.test(`src/lib/${f}`));
  const stems = SOUND_CODE.source.match(/\((.*)\)/)[1].split('|');
  const dead = stems.filter((s) => !lib.some((f) => new RegExp(`^${s}\\.ts$`).test(f)));
  say(!dead.length, `every name in the sound code's list has a file under src/lib (${lib.length} files)${dead.length ? `; none for ${dead.join(', ')}` : ''}`);
}
