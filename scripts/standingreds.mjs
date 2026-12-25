// Which of a deploy's reds are new, and which have stood for days.
//
//   npm run culprit -- --standing                  (the newest deploy or sweep of main)
//   npm run culprit -- --standing --run <id> --back 40
//
// Why this exists. On 12-22 the owner saw main "going red like crazy": every
// commit's page showed about 25 red checks. A thread read them as Mac load
// and was wrong. The load guard (scripts/macbusy.sh) had passed on every
// shard. A tally of the last 251 deploys (each deploy's macOS jobs, red or
// green) found every Mac shard red on every deploy since deploy 1863 (12-19
// 09:11Z), on both of the owner's Macs and on GitHub's Mac. Those reds were
// logged as plan items (19ak-66, 19ak-67, 19ak-69a/b) and parked as "needs",
// and no thread fixed them. Mac checks run after the deploy and never hold a
// merge (19ak-20/21), so nothing forced the question. Each new deploy showed
// the same reds again, and a new red looked just like the standing ones.
// `culprit --reds` walks each red back to its merge, but it reads one check
// at a time, at a minute or more each, and it never says "this one has been
// red for three days and nobody owns it".
//
// So this reads the newest few deploys (and sweeps, which carry the same job
// names) once, all of their checks jobs, and sorts the named run's reds into
// three lists:
//
//   new       red here, green on the last deploy that ran it (or not seen
//             in the window): a merge, a runner or a flake, so walk it with
//             `culprit --check`.
//   standing  red here and on the deploy before that ran it. It is red on two
//             deploys running, so the plan run's stop rule gives it a fixing
//             thread that day (workflow/feeder/daily-run-brief.md, step e).
//   cleared   green here, red on the deploy before that ran it.
//
// A check's state on a run is its own ✓/✗/⚠ line in its job's log, as in
// culprit's checkState. A job that was skipped, never started, or whose log
// could not be read says nothing, and is stepped over rather than read as
// green. Main's checks run only the lab and browser checks their merges reach
// (19ak-70), so a check missing from a run is common. A ⚠ line (red only on
// quarantined lines) is neither red nor green: it is the quarantine working.
//
// The window is 40 runs by default because the Mac shards do not run on every
// deploy: on 12-22 the newest 40 runs of main (about a day and a half) held
// seven that ran them, and 8 runs held two. Reading 40 takes about 13 s, its
// job logs cached in culprit's cache.
//
// Main's checks run this on a red `checks` job and write it to the run's
// summary page (mainchecks.yml, job "Which reds are new").

const STAMP = /^\d{4}-\d\d-\d\dT[\d:.]+Z ?/;

// Every check line a job log printed: name → 'green' | 'red' | 'quarantined'.
// A head line is "<mark> <name>, <time>" or "<mark> <name>, red after …". The
// name is cut lazily up to the first ", " followed by the time or "red after",
// so a name that holds ", " itself ("The live stream, with AAC") is kept
// whole. When a name prints twice, the last line wins (as in checkState).
const HEAD = /^([✓✗⚠]) (.+?), (?:red after |\d+ s\s*$|\d+ min \d+ s\s*$)/;
export function lineStates(log) {
  const out = new Map();
  for (const raw of String(log ?? '').split('\n')) {
    const m = raw.replace(STAMP, '').match(HEAD);
    if (!m) continue;
    out.set(m[2], m[1] === '✓' ? 'green' : m[1] === '✗' ? 'red' : 'quarantined');
  }
  return out;
}

// `runs` newest first, each { id, number, sha, when, kind, states: Map }.
// The run sorted is `at` (an id), else the newest. For each check red there,
// the nearest older run that printed red or green for it decides new or
// standing. Standing reds are counted back to their first red (runs that did
// not run the check are stepped over). `whole` says the streak reached the
// end of the window, so it is at least that long.
export function sortReds(runs, at = null) {
  const i = at == null ? 0 : runs.findIndex((r) => String(r.id) === String(at));
  if (i < 0 || !runs[i]) return null;
  const run = runs[i];
  const older = runs.slice(i + 1);
  const ran = (name) => older.filter((r) => ['red', 'green'].includes(r.states.get(name)));
  const fresh = [];
  const standing = [];
  const cleared = [];
  for (const [name, state] of run.states) {
    const before = ran(name);
    if (state === 'red') {
      if (!before.length || before[0].states.get(name) === 'green') { fresh.push({ name, green: before[0] ?? null }); continue; }
      let k = 0;
      while (k < before.length && before[k].states.get(name) === 'red') k++;
      standing.push({ name, streak: k + 1, since: before[k - 1], green: before[k] ?? null, whole: k === before.length });
    } else if (state === 'green' && before[0]?.states.get(name) === 'red') cleared.push({ name, red: before[0] });
  }
  standing.sort((a, b) => b.streak - a.streak || a.name.localeCompare(b.name));
  return { run, fresh, standing, cleared, read: runs.length - i };
}

export function printSorted(s, say = console.log) {
  const at = (r) => `${r.kind ?? 'deploy'} ${r.number} ${String(r.sha).slice(0, 7)} ${String(r.when).slice(0, 16).replace('T', ' ')}Z`;
  if (!s) { say('that run is not among the runs of main read'); return; }
  const n = s.fresh.length + s.standing.length;
  say(`${at(s.run)}: ${n} red (${s.fresh.length} new, ${s.standing.length} standing), ${s.cleared.length} gone green, from ${s.read} runs of main read`);
  if (s.fresh.length) {
    say('');
    say('New on this run (walk each: npm run culprit -- --check "<name>"):');
    for (const f of s.fresh) say(`  ✗ ${f.name}${f.green ? ` (green on ${at(f.green)})` : ' (not seen on the runs before it here)'}`);
  }
  if (s.standing.length) {
    say('');
    say('Standing, red on two runs or more that ran it (each needs a thread fixing it, today):');
    for (const t of s.standing) say(`  ✗ ${t.name}: red on ${t.streak} runs running that ran it, since ${at(t.since)}${t.whole ? ' (the oldest read that ran it: longer, maybe)' : t.green ? `; green on ${at(t.green)}` : ''}`);
  }
  if (s.cleared.length) {
    say('');
    say('Gone green on this run:');
    for (const c of s.cleared) say(`  ✓ ${c.name} (red on ${at(c.red)})`);
  }
}

// The jobs a checks run names: "Checks / Measure · lab12", "Checks / WebGPU
// (macOS) · show". Only those print check lines.
const CHECK_JOB = /^Checks \/ (Measure|WebGPU \(macOS\)) · /;

// `lib` is culprit's GitHub reading ({ mainRuns, api, jobLog, pool }), passed
// in so this module carries no second copy of it.
export async function standingReport({ at = null, back = 40, json = false }, lib) {
  const list = await lib.mainRuns(back, at);
  const runs = await lib.pool(list, 4, async (run) => {
    const jobs = (await lib.api(`actions/runs/${run.id}/jobs?per_page=100`)).jobs ?? [];
    const states = new Map();
    const logs = await lib.pool(jobs.filter((j) => CHECK_JOB.test(j.name) && j.started_at && j.conclusion !== 'skipped'), 6, async (j) => {
      try { return await lib.jobLog(j.id); } catch { return ''; }
    });
    for (const log of logs) for (const [name, state] of lineStates(log)) states.set(name, state);
    return { id: run.id, number: run.run_number, kind: run.kind, sha: run.head_sha, when: run.created_at, states };
  });
  const s = sortReds(runs, at);
  if (json) console.log(JSON.stringify(s && { run: { id: s.run.id, number: s.run.number, sha: s.run.sha }, fresh: s.fresh.map((f) => f.name), standing: s.standing.map(({ name, streak, whole, since }) => ({ name, streak, whole, since: since.number })), cleared: s.cleared.map((c) => c.name) }, null, 2));
  else printSorted(s);
  return s;
}

// Run from culprit's selftest, with its `say`.
export function standingSelftest(say) {
  const T = '2026-12-22T09:11:00.0000000Z ';
  const log = [
    `${T}✓ The physics, 3 s`,
    `${T}✗ The rim holds the oil that touches it, red after 41 s (exit 1)`,
    `${T}    ✗ FAIL 1. oil leaves the rim`,
    `${T}✓ The live stream, with AAC, 1 min 12 s`,
    `${T}⚠ The wax, red after 4 s on quarantined lines only (1 of 1)`,
    `${T}some other output, 3 s`,
  ].join('\n');
  const st = lineStates(log);
  say(st.get('The physics') === 'green' && st.get('The rim holds the oil that touches it') === 'red' && st.get('The wax') === 'quarantined', 'standing: ✓, ✗ and ⚠ lines read green, red and quarantined');
  say(st.get('The live stream, with AAC') === 'green' && !st.has('The live stream'), 'standing: a name holding ", " is read whole, with a minutes time');
  say(st.size === 4, `standing: control, a line that is not a check head is not read (got ${st.size} names)`);
  say(lineStates('').size === 0, 'standing: control, an empty log has no checks');

  const R = (id, pairs) => ({ id, number: id, sha: `s${id}`, when: '2026-12-22T00:00:00Z', states: new Map(pairs) });
  // Newest first. A is red on 6, 5, (4 did not run it), 3, green on 2: standing 3.
  // B is red on 6 only, green on 5: new. C is green on 6, red on 5: cleared.
  // D is red on 6 and every run below: standing, the whole window.
  // E is red on 6, quarantined on 5, red on 4: the ⚠ is stepped over, standing.
  const runs = [
    R(6, [['A', 'red'], ['B', 'red'], ['C', 'green'], ['D', 'red'], ['E', 'red'], ['F', 'green']]),
    R(5, [['A', 'red'], ['B', 'green'], ['C', 'red'], ['D', 'red'], ['E', 'quarantined'], ['F', 'green']]),
    R(4, [['D', 'red'], ['E', 'red']]),
    R(3, [['A', 'red'], ['D', 'red']]),
    R(2, [['A', 'green'], ['D', 'red']]),
  ];
  const s = sortReds(runs);
  const a = s.standing.find((t) => t.name === 'A');
  say(a && a.streak === 3 && a.since.id === 3 && a.green.id === 2 && !a.whole, `standing: a red on three runs that ran it, over one that did not, is standing 3 since run 3 (got ${a?.streak} since ${a?.since?.id})`);
  say(s.fresh.map((f) => f.name).join() === 'B' && s.fresh[0].green.id === 5, 'standing: a red with a green on the run before it is new, and names that green');
  say(s.cleared.map((c) => c.name).join() === 'C', 'standing: green after a red is gone green');
  const d = s.standing.find((t) => t.name === 'D');
  say(d && d.streak === 5 && d.whole && d.green === null, 'standing: red on every run read is said to be at least that long');
  const e = s.standing.find((t) => t.name === 'E');
  say(e && e.streak === 2 && e.since.id === 4, 'standing: a run red only on quarantined lines is stepped over, not read as green');
  say(s.standing[0].name === 'D' && !s.fresh.some((f) => f.name === 'F') && !s.cleared.some((c) => c.name === 'F'), 'standing: control, longest first, and a check green throughout is in no list');
  const only = sortReds([R(2, [['A', 'red']])]);
  say(only.fresh.length === 1 && only.fresh[0].green === null, 'standing: control, a red with nothing before it is new, not standing');
  const atOld = sortReds(runs, 5);
  say(atOld.run.id === 5 && atOld.fresh.map((f) => f.name).join() === 'C' && !atOld.cleared.length && atOld.standing.find((t) => t.name === 'A')?.streak === 2 && atOld.read === 4, 'standing: --run sorts that run against the ones below it only (run 6 is not read)');
  say(sortReds(runs, 99) === null, 'standing: control, a run not read is said, not sorted');
}
