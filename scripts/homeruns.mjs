#!/usr/bin/env node
// Where every job runs: GitHub's machines while the repository is public, our
// own Macs once it is private, and nowhere that bills. `npm run homeruns`.
//
// What this is for. While the repository is public GitHub's machines are free
// and our Macs must not run a stranger's code. Once it is private both turn
// over: every minute on GitHub's machines is counted (and rounded up to a whole
// one a job), and a pull request can only come from someone the owner let in.
// So each job's `runs-on:` names both homes and picks by the repository's own
// state, and closing the repository moves them all with no commit
// (docs/mac-runner.md, "When the repository is private").
//
// Nothing else would notice a mistake in one of those lines. A job left behind
// runs, green, and sends a bill; one that goes to a Mac too early runs a fork's
// code on the owner's machine, or waits a day for a runner that refuses it. So
// this reads every workflow and works each `runs-on:` out the way GitHub does,
// for every event the workflow hears, in four worlds:
//
//   public              hosted, but for the few jobs that are main's own and
//                       already came to a Mac; on a pull request, always
//   private             a Mac, but for the jobs in STAYS, each with its reason
//   private, by either  GitHub says "private" in two places and one was missing
//   of its two flags    from the log of a scheduled run, so either is enough
//   private, HOME_OFF   as public: the way back when the Macs are away (the
//                       repository variable HOME_OFF set to `yes`)
//
// A job that stays and asks for GitHub's Mac has one rule more: once private it
// starts by hand and no other way. That Mac bills about ten times what the Linux
// does by the minute, so one app's build on pull requests that only move the
// lockfile could empty the plan's minutes alone (PLAN.md 19ak-96g). Its `if:` is
// worked out like the lines above: it runs in every world but that one.
//
// And, for a job that goes to a Mac's drawing runner, that it takes its turn
// there behind the films and readings; and for one that goes to a `home`
// runner, that it installs no browser, since that runner takes no turn.
//
// The lines are worked out and not matched against a pattern because the
// mistake to catch is one of meaning. `a && b || c` with the `||` misplaced
// reads much like the right line and sends a pull request to a Mac.
//
// The mutants at the end are faults put into the real files, each of which must
// be refused; the run is red if one is let through.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = new URL('../.github/workflows/', import.meta.url);

/** The jobs that stay on GitHub's machines when private, inside the plan's own minutes. */
export const STAYS = {
  'android.yml': "needs the Android SDK, which neither Mac has; runs only when the phone app's own files change",
  'androidtv.yml': 'the same, for the TV app',
  'ios.yml': 'needs Xcode, and the Macs carry only its command line tools; by hand only when private',
  'tvos.yml': 'the same, for the TV app',
};
/**
 * Jobs that exist to run on a Mac, public or not, each with what its `if:` must
 * hold. The lab's share for a Mac (PLAN.md 50h-25): main's code only, and only
 * on a night the sweep's probe found that Mac and gave it a part, so with none
 * there is no job at all.
 */
const MAINS = { 'checks.yml/lab-mac': /^\$\{\{ github\.event_name != 'pull_request' && needs\.reach\.outputs\.macs != '\[\]' \}\}$/ };
/** The drawing jobs' turn in the Mac's lock. */
const TURN = /homelock\.sh|maclock\.mjs run|macbusy\.sh/;
/** Every machine a line may name: GitHub's images, and the labels our runners carry. */
const HOSTED = ['ubuntu-latest', 'macos-15', 'macos-26', 'macos-latest'];
const OURS = ['owner-mac', 'owner-mac-b', 'owner-mac-c', 'home'];

// ── GitHub's expressions, as much of them as a `runs-on:` uses ──
const TOKEN = /\s*(?:('(?:[^']|'')*')|(\d+(?:\.\d+)?)|(\|\||&&|==|!=|[!()[\],.*])|([A-Za-z_][\w-]*))/y;
function tokens(text) {
  const out = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.trimEnd().length) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(text);
    if (!m) throw new Error(`cannot read "${text.slice(at, at + 30)}"`);
    out.push(m[1] != null ? { str: m[1].slice(1, -1).replaceAll("''", "'") } : m[2] != null ? { num: Number(m[2]) } : m[3] ? { op: m[3] } : { id: m[4] });
  }
  return out;
}
const FN = {
  fromjson: (s) => JSON.parse(s),
  format: (f, ...a) => f.replace(/\{(\d+)\}/g, (_, i) => a[i] ?? ''),
  contains: (hay, x) => (Array.isArray(hay) ? hay.includes(x) : String(hay ?? '').toLowerCase().includes(String(x).toLowerCase())),
  startswith: (s, x) => String(s ?? '').toLowerCase().startsWith(String(x).toLowerCase()),
};
const truthy = (v) => !(v == null || v === false || v === 0 || v === '');
const same = (a, b) => (typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : (a ?? '') === (b ?? ''));

/** The value of one expression, with `ctx` the contexts it may name. */
export function evaluate(text, ctx) {
  const t = tokens(text);
  let i = 0;
  const is = (op) => t[i]?.op === op;
  const take = (op) => { if (!is(op)) throw new Error(`expected ${op} in ${text}`); i++; };
  const value = parseOr();
  // What is left over would be a part of the line this did not read.
  if (i < t.length) throw new Error(`"${text}" goes on after it should have ended`);
  return value();

  // Each reader answers a thunk, so `x && fromJSON(y)` reads y only when x
  // holds: fromJSON of an empty string is an error GitHub never reaches.
  function parseOr() { const parts = [parseAnd()]; while (is('||')) { i++; parts.push(parseAnd()); } return () => { let v; for (const p of parts) { v = p(); if (truthy(v)) return v; } return v; }; }
  function parseAnd() { const parts = [parseEq()]; while (is('&&')) { i++; parts.push(parseEq()); } return () => { let v; for (const p of parts) { v = p(); if (!truthy(v)) return v; } return v; }; }
  function parseEq() { const a = parseNot(); if (is('==') || is('!=')) { const eq = t[i++].op === '=='; const b = parseNot(); return () => same(a(), b()) === eq; } return a; }
  function parseNot() { if (is('!')) { i++; const v = parseNot(); return () => !truthy(v()); } return parsePath(); }
  function parsePath() {
    let v = parseOne();
    for (;;) {
      if (is('.')) { i++; const k = t[i++].id; const w = v; v = () => w()?.[k]; } else if (is('[')) { i++; const k = parseOr(); take(']'); const w = v; v = () => w()?.[k()]; } else return v;
    }
  }
  function parseOne() {
    const x = t[i++];
    if (!x) throw new Error(`"${text}" ends early`);
    if (x.op === '(') { const v = parseOr(); take(')'); return v; }
    if (x.str != null) return () => x.str;
    if (x.num != null) return () => x.num;
    if (x.id == null) throw new Error(`"${x.op}" out of place in ${text}`);
    if (['true', 'false', 'null'].includes(x.id)) return () => ({ true: true, false: false, null: null })[x.id];
    if (is('(')) {
      const f = FN[x.id.toLowerCase()];
      if (!f) throw new Error(`${x.id}() is not one this knows; teach it before using it in a runs-on`);
      i++;
      const args = [];
      while (!is(')')) { args.push(parseOr()); if (is(',')) i++; }
      take(')');
      return () => f(...args.map((a) => a()));
    }
    if (!(x.id in ctx)) throw new Error(`${x.id} is not a context a runs-on has here`);
    return () => ctx[x.id];
  }
}

/** A `runs-on:` value as the list of labels asked for. */
export function labels(value, ctx) {
  const whole = /^\$\{\{((?:(?!\}\}).)*)\}\}$/.exec(value);
  let v = whole ? evaluate(whole[1], ctx) : value.replace(/\$\{\{(.*?)\}\}/g, (_, e) => evaluate(e, ctx));
  if (typeof v === 'string' && v.startsWith('[')) v = JSON.parse(v);
  return [v].flat();
}
const onMac = (l) => l.includes('self-hosted');

// ── The workflows ──
// Hand-written and two-space indented, so a line reader is enough, as in
// closedruns.mjs.
function read(text) {
  const on = text.slice(text.search(/^on:/m)).split(/\n(?=[a-z])/)[0];
  const events = [...on.matchAll(/^ {2}([a-z_]+):/gm)].map((m) => m[1]);
  const jobs = {};
  for (const part of text.slice(text.search(/^jobs:/m)).split(/^(?= {2}[A-Za-z0-9_-]+:\s*(?:#.*)?$)/m).slice(1)) {
    const id = /^ {2}([\w-]+):/.exec(part)[1];
    const body = part.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
    jobs[id] = { body, runsOn: /^ {4}runs-on:\s*(.+?)\s*$/m.exec(body)?.[1], cond: /^ {4}if:\s*(.+)$/m.exec(body)?.[1] ?? '', uses: /^ {4}uses:/m.test(body) };
  }
  return { events, jobs, lines: (text.match(/^ {4}runs-on:/gm) ?? []).length };
}

const PARTS = ['logic', 'sound2', 'browser3', 'lab', 'lab17', 'show', 1];
function worlds(events) {
  const evs = events.flatMap((e) => (e === 'workflow_call' ? ['schedule', 'workflow_dispatch', 'pull_request'] : [e]));
  return [...new Set(evs)].flatMap((event) => PARTS.map((p) => ({ event, p })));
}
const ctxOf = ({ event, p }, { priv = false, vis = priv, off = '', inputs = {} } = {}) => ({
  github: { event_name: event, ref: event === 'pull_request' ? 'refs/pull/9/merge' : 'refs/heads/main', repository_visibility: vis ? 'private' : 'public', event: { repository: { private: priv } } },
  vars: { HOME_OFF: off },
  inputs,
  matrix: { part: p, shard: p, label: 'owner-mac-c' },
  needs: {},
});

/** Every fault in a set of workflows ({ file: text }), one line each; [] when there is none. */
export function faults(files) {
  const out = [];
  const seen = { hosted: 0, home: 0, draws: 0, stays: 0, byHand: new Set() };
  for (const [file, text] of Object.entries(files)) {
    const { events, jobs, lines } = read(text);
    if (!events.length || !Object.keys(jobs).length) { out.push(`${file}: no event or no job could be read`); continue; }
    if (Object.values(jobs).filter((j) => j.runsOn).length !== lines) out.push(`${file}: ${lines} runs-on lines and ${Object.values(jobs).filter((j) => j.runsOn).length} jobs read with one`);
    for (const [id, job] of Object.entries(jobs)) {
      const at = `${file}/${id}`;
      if (job.uses) continue;
      // The publish action leaves the key's file where it wrote it, which on our
      // own Mac is somewhere the next job can read.
      const publishes = job.body.split(/^ {6}- /m).filter((s) => s.includes('action-hosting-deploy@'));
      if (publishes.some((s) => !s.includes('TMPDIR: ${{ runner.temp }}')) || (publishes.length && !/if: always\(\)\n\s*run: rm -f "\$RUNNER_TEMP"\/tmp-\*/.test(job.body))) out.push(`${at}: leaves the publishing key on the machine's disk`);
      if (!job.runsOn) { out.push(`${at}: no runs-on on one line`); continue; }
      const notPr = /github\.event_name != 'pull_request'/.test(job.cond) && !job.cond.includes('||');
      const said = new Set();
      const say = (l) => { if (!said.has(l)) { said.add(l); out.push(`${at}: ${l}`); } };
      const ask = (w, o) => {
        const l = labels(job.runsOn, ctxOf(w, o));
        if (onMac(l) ? l.length !== 2 || !OURS.includes(l[1]) : l.length !== 1 || !HOSTED.includes(l[0])) say(`asks for ${l.join('+') || 'nothing'}, which is no machine of GitHub's or ours`);
        return l;
      };
      try {
        for (const w of worlds(events)) {
          if (w.event === 'pull_request' && notPr) continue;
          const pub = ask(w);
          // Whatever a pull request says of its inputs, while public.
          if (w.event === 'pull_request') {
            for (const inputs of [{}, { home: JSON.stringify({ [w.p]: 'owner-mac-c' }), local: JSON.stringify([w.p]) }]) {
              if (onMac(ask(w, { inputs }))) say(`a pull request goes to ${ask(w, { inputs }).join('+')} while the repository is public`);
            }
          } else if (onMac(pub) && !MAINS[at]?.test(job.cond) && !(at === 'desktop.yml/native' && w.event === 'workflow_dispatch')) say(`${w.event} goes to ${pub.join('+')} while the repository is public`);
          if (String(ask(w, { priv: true, off: 'yes' })) !== String(pub)) say(`with HOME_OFF, ${w.event} goes to ${ask(w, { priv: true, off: 'yes' }).join('+')}, not back to ${pub.join('+')}`);
          for (const [how, o] of [['private', { priv: true }], ['private by the event alone', { priv: true, vis: false }], ['private by the visibility alone', { priv: false, vis: true }]]) {
            const l = ask(w, o);
            if (STAYS[file]) { if (onMac(l)) say(`goes to ${l.join('+')} but is listed as staying on GitHub's`); continue; }
            if (!onMac(l)) { say(`${w.event} is left on ${l.join('+')} when ${how}, which bills`); continue; }
            if (l.includes('home') && !job.runsOn.includes('matrix.part') && /playwright install/.test(job.body)) say('installs a browser on a `home` runner, which takes no turn in the Mac\'s lock');
            if (!l.includes('home')) {
              seen.draws++;
              if (!TURN.test(job.body)) say(`draws on ${l.join('+')} without taking its turn in the Mac's lock (scripts/homelock.sh)`);
            } else seen.home++;
          }
          if (!onMac(pub)) seen.hosted++;
          if (STAYS[file] && pub[0].startsWith('macos')) {
            const runs = (o) => !job.cond || truthy(evaluate(job.cond.replace(/^\$\{\{(.*)\}\}$/, '$1'), ctxOf(w, o)));
            const hand = w.event === 'workflow_dispatch';
            if (!runs()) say(`${w.event} does not start it while the repository is public`);
            for (const o of [{ priv: true }, { priv: true, vis: false }, { priv: false, vis: true }]) {
              if (runs(o) === hand) continue;
              say(hand ? 'cannot be run by hand when private' : `${w.event} starts GitHub's Mac when private, at about ten times the price of its Linux`);
            }
            seen.byHand.add(at);
          }
        }
      } catch (e) { say(`its runs-on could not be worked out: ${e.message}`); }
      if (STAYS[file]) seen.stays++;
    }
  }
  return Object.assign(out, { seen });
}

const files = Object.fromEntries(readdirSync(DIR).filter((f) => f.endsWith('.yml')).map((f) => [f, readFileSync(new URL(f, DIR), 'utf8')]));
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

const E = (t, c) => { try { return evaluate(t, c); } catch (e) { return `error: ${e.message}`; } };
check(E("a == 'X' && 'yes' || 'no'", { a: 'x' }) === 'yes' && E("a.b[c] && fromJSON('') || 'no'", { a: {}, c: 1 }) === 'no' && E("!(a || '') && (1 == 1)", { a: null }) === true && E("contains(fromJSON('[\"a\"]'), 'a')", {}) === true && E("format('{0}-{1}', 'a', 'b')", {}) === 'a-b',
  'the expressions read as GitHub reads them: case, a missing key, the side not taken, a call in a call');
check(/not one this knows/.test(E("hashFiles('x')", {})) && /not a context/.test(E('secrets.X', {})), 'and one it does not know is an error, never a guess');

const real = faults(files);
for (const f of real) console.log(`FAIL ${f}`);
failed += real.length;
const jobs = Object.values(files).reduce((n, t) => n + Object.values(read(t).jobs).filter((j) => j.runsOn).length, 0);
check(!real.length && real.seen.hosted > 0 && real.seen.home > 0 && real.seen.draws > 0,
  `${jobs} jobs in ${Object.keys(files).length} workflows: hosted while public, on our Macs when private, back again with HOME_OFF; ${real.seen.stays} stay on GitHub's by the list`);
check(real.seen.byHand.size > 0, `of those, the ones on GitHub's Mac start only by hand when private, and as before while public: ${[...real.seen.byHand].join(', ')}`);
for (const [f, why] of Object.entries(STAYS)) { check(!!files[f], `${f} stays on GitHub's: ${why}`); }

// The one way in by hand while public: a publish from a named Mac, started from
// main. deploy.yml hears no pull request, so nobody else can ask for it.
{
  const { events, jobs: d } = read(files['deploy.yml']);
  const at = (machine, event = 'workflow_dispatch') => labels(d.deploy.runsOn, ctxOf({ event, p: 1 }, { inputs: machine ? { machine } : {} })).join('+');
  check(!events.includes('pull_request') && at('owner-mac-b') === 'self-hosted+owner-mac-b' && at('home') === 'self-hosted+home' && at('usual') === 'ubuntu-latest' && at('', 'push') === 'ubuntu-latest',
    `a publish can be sent to a Mac by hand and only so (owner-mac-b → ${at('owner-mac-b')}, home → ${at('home')}, usual → ${at('usual')}, a merge → ${at('', 'push')})`);
}

// homelock.sh itself: the command as it is on GitHub's machine; on ours inside
// the real lock, with its words, its exit code and no lock name left for the
// harness to wait on.
{
  const dir = mkdtempSync(join(tmpdir(), 'homelock-'));
  const lock = join(dir, 'film.lock');
  const probe = "const fs=require('fs');console.log('SAW '+JSON.stringify({args:process.argv.slice(1),lock:fs.existsSync(process.env.PROBE_LOCK),named:process.env.CG_FILM_LOCK??null}));process.exit(7)";
  const run = (env) => {
    const r = spawnSync('bash', [fileURLToPath(new URL('homelock.sh', import.meta.url)), 'the check', '1', process.execPath, '-e', probe, 'two words', '*'],
      { encoding: 'utf8', timeout: 60_000, env: { ...process.env, GITHUB_ACTIONS: 'true', PROBE_LOCK: lock, ...env } });
    return { code: r.status, saw: JSON.parse(/^SAW (.*)$/m.exec(r.stdout ?? '')?.[1] ?? '{}'), err: r.stderr };
  };
  const theirs = run({ RUNNER_ENVIRONMENT: 'github-hosted' });
  const ours = run({ RUNNER_ENVIRONMENT: 'self-hosted', CG_FILM_LOCK: lock });
  const kept = (r) => r.code === 7 && String(r.saw.args) === 'two words,*';
  check(kept(theirs) && theirs.saw.lock === false, `on GitHub's machine a drawing step runs as it is (exit ${theirs.code}, no lock taken)`);
  check(kept(ours) && ours.saw.lock === true && ours.saw.named === null, `on ours it runs inside the Mac's lock (exit ${ours.code}, lock held ${ours.saw.lock}, the harness told of it: ${ours.saw.named !== null})`);
  rmSync(dir, { recursive: true, force: true });
}

const PRIV = "(github.event.repository.private || github.repository_visibility == 'private')";
const swap = (file, from, to) => {
  const was = files[file];
  const now = was.replace(from, to);
  return { [file]: now, changed: now !== was };
};
for (const [what, made, want] of [
  ['a job left on GitHub\'s when private', swap('sweep.yml', /runs-on: .*/, 'runs-on: ubuntu-latest'), /which bills/],
  ['the escape hatch taken off a line', swap('film.yml', " && vars.HOME_OFF != 'yes'", ''), /with HOME_OFF/],
  ['only the event\'s flag read', swap('status.yml', `runs-on: \${{ ${PRIV}`, 'runs-on: ${{ github.event.repository.private'), /visibility alone/],
  ['the brackets dropped, so either flag skips the hatch', swap('deploy.yml', `runs-on: \${{ ${PRIV}`, `runs-on: \${{ ${PRIV.slice(1, -1)}`), /with HOME_OFF|error|not back/],
  ['a job sent to a Mac whatever the repository is', swap('checks.yml', new RegExp(`(  measure:\\n[^]*?runs-on: \\$\\{\\{ )[^\\n]*?(fromJSON\\('\\["self-hosted","home"\\]'\\))`), '$1$2'), /a pull request goes to self-hosted\+home/],
  ['the lab\'s Mac job started with no Mac found', { 'checks.yml': files['checks.yml'].replace(" && needs.reach.outputs.macs != '[]' }}", ' }}'), changed: true }, /lab-mac: schedule goes to self-hosted\+owner-mac-c while the repository is public/],
  ['the lab\'s Mac job open to a pull request', { 'checks.yml': files['checks.yml'].replace("github.event_name != 'pull_request' && needs.reach.outputs.macs", 'needs.reach.outputs.macs'), changed: true }, /lab-mac: a pull request goes to self-hosted\+owner-mac-c/],
  ['the pull request test taken off the parts\' line', { 'checks.yml': files['checks.yml'].replace("    if: ${{ github.event_name != 'pull_request' }}\n    # GitHub's Linux", "    # GitHub's Linux").replace("runs-on: ${{ github.event_name != 'pull_request' && fromJSON(inputs.home", 'runs-on: ${{ fromJSON(inputs.home'), changed: true }, /a pull request goes to self-hosted\+owner-mac-c/],
  ['a film that takes no turn', swap('film.yml', /bash scripts\/homelock\.sh "[^"]*" \d+ /, ''), /without taking its turn/],
  ['a browser on a light runner', swap('pixels.yml', '"self-hosted","owner-mac"', '"self-hosted","home"'), /installs a browser/],
  ['a hosted image that does not exist', swap('film.yml', "|| 'macos-15' }}", "|| 'macos-51' }}"), /macos-51, which is no machine/],
  ['a line with more on its end than was read', swap('film.yml', "|| 'macos-15' }}", "|| 'macos-15' == 'x' == 'y' }}"), /goes on after/],
  ['a label none of our runners has', swap('film.yml', '"self-hosted","owner-mac"', '"self-hosted","owner-mcc"'), /owner-mcc, which is no machine/],
  ['a job hidden by a comment on its first line', swap('sweep.yml', /^( {2}fresh:)$([^]*?^ {4}runs-on: ).*/m, '$1 # a word$2ubuntu-latest'), /sweep\.yml\/fresh: .*which bills/],
  ['a publish that leaves its key behind', swap('deploy.yml', 'if: always()\n        run: rm -f "$RUNNER_TEMP"/tmp-*', 'run: "true"'), /leaves the publishing key/],
  ['the Mac app opened outside the lock', swap('desktop.yml', 'bash scripts/homelock.sh "desktop app check" 40 ', ''), /desktop\.yml\/build: .*without taking its turn/],
  ['a job that stays sent to a Mac', swap('ios.yml', /runs-on: .*/, 'runs-on: ["self-hosted","owner-mac"]'), /listed as staying|while the repository is public/],
  ['the iPhone build started by a private pull request', swap('ios.yml', /^ {4}if: .*\n/m, ''), /ios\.yml\/build: pull_request starts GitHub's Mac when private/],
  ['the same, held back by only one of the two flags', swap('tvos.yml', "github.event.repository.private || github.repository_visibility == 'private'", 'github.event.repository.private'), /tvos\.yml\/video: pull_request starts GitHub's Mac when private/],
  ['the iPhone build off for everyone', swap('ios.yml', "github.event_name != 'pull_request' || !(", "github.event_name != 'pull_request' && !("), /does not start it while|cannot be run by hand/],
]) {
  const { changed, ...only } = made;
  const got = faults(only);
  check(changed && got.some((g) => want.test(g)), `refused: ${what}${changed ? got.length ? ` (${got.find((g) => want.test(g)) ?? got[0]})` : ' (nothing said)' : ' (the mutant changed nothing)'}`);
}
console.log(failed ? `\n${failed} failed` : '\nall ok');
process.exit(failed ? 1 : 0);
