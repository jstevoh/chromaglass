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
// summary page (mainchecks.yml, job "Which reds are new"), and so does the
// nightly sweep (sweep.yml, job "Which merge turned it red").
//
// Each Mac has its own reds (19ak-77b). Deploy 2143 (12-24) printed 42 reds
// and this report called nine of them new, each "green on deploy 2139". None
// was new. The Mac shards asked only for the label both of the owner's Macs
// carry, 2139's had run on one Mac and 2143's on the other, and the nine were
// reds that one Mac has and the other does not: three Dawn plate checks that
// were red on the 120 Hz Mac alone (19ak-77c), and timing bars the slower Mac
// alone misses (19ak-77d). Read as one list, a red that belongs to a Mac
// looks new on every swap and gone green on the swap back, and a thread is
// sent to walk merges that did nothing. So a check a Mac shard printed is
// sorted against the earlier runs on that same Mac only, by the job's
// `runner_name` (GitHub's own Macs count as one machine, as in culprit's
// `macOf`), and the lists say which Mac. Two more lists carry what the swap
// used to hide:
//
//   first      red here on a Mac that has not run it before on the runs read.
//              Not new and not standing yet: the line says what the other Mac
//              last made of it, or that no Mac ran it, and the next run on
//              this Mac decides. (A Mac's first night in the sweep is the
//              case: one reading there cannot tell a new red from an old one,
//              and calling each of them new is the fault this item began with.)
//   elsewhere  green here, red on another Mac at its last run there. Not gone
//              green: nothing has been fixed on the Mac that has the red.
//
// The Linux jobs are GitHub's own machines, all alike, and are sorted as one
// place as before.
//
// Since 12-24 (50h-10) no deploy runs the Mac shards: the sweep runs them,
// once a night, on one Mac. Forty runs of main are then a day or so of
// merges and hold one night's Mac reading or none, so every Mac red would
// read "not seen on the runs before it here" every night. So beyond the forty
// the report reads the eight sweeps before them as well (NIGHTS), a week of
// nights with a hand-run sweep or two among them, which is where the earlier
// Mac readings are.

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

export const NIGHTS = 8;

// Where a run's checks ran: a Map of machine → (name → state). The machine is
// a Mac's name for a check a Mac shard printed and null for the Linux jobs. A
// run that carries no `byMac` (the first self-test cases, written before the
// Macs were told apart) is one place.
const placesOf = (r) => r.byMac ?? new Map([[null, r.states]]);
const stateOn = (r, mac, name) => placesOf(r).get(mac)?.get(name);
const READ = ['red', 'green'];
// Each other Mac's latest reading of a check among the older runs, the nearest
// run first. One per Mac, not the nearest of them all: with three places (the
// owner's two and GitHub's) the nearest other reading can be a green on one
// while another's last word is still red, and that red is the one to say.
function otherMacs(older, mac, name) {
  const seen = new Map();
  for (const r of older) for (const [m, states] of placesOf(r)) {
    if (m != null && m !== mac && !seen.has(m) && READ.includes(states.get(name))) seen.set(m, { run: r, mac: m, state: states.get(name) });
  }
  return [...seen.values()];
}

// `runs` newest first, each { id, number, sha, when, kind, states: Map, byMac }.
// The run sorted is `at` (an id), else the newest. For each check red there,
// the nearest older run that printed red or green for it on the same machine
// decides new or standing. Standing reds are counted back to their first red
// (runs that did not run the check there are stepped over). `whole` says the
// streak reached the end of the window, so it is at least that long.
export function sortReds(runs, at = null) {
  const i = at == null ? 0 : runs.findIndex((r) => String(r.id) === String(at));
  if (i < 0 || !runs[i]) return null;
  const run = runs[i];
  const older = runs.slice(i + 1);
  const fresh = [];
  const standing = [];
  const cleared = [];
  const first = [];
  const elsewhere = [];
  for (const [mac, states] of placesOf(run)) for (const [name, state] of states) {
    const on = (r) => stateOn(r, mac, name);
    const before = older.filter((r) => READ.includes(on(r)));
    const others = mac == null ? [] : otherMacs(older, mac, name);
    const other = others[0] ?? null;
    if (state === 'red') {
      if (!before.length && mac !== null) { first.push({ name, mac, other, others }); continue; }
      if (!before.length || on(before[0]) === 'green') { fresh.push({ name, mac, green: before[0] ?? null }); continue; }
      let k = 0;
      while (k < before.length && on(before[k]) === 'red') k++;
      standing.push({ name, mac, streak: k + 1, since: before[k - 1], green: before[k] ?? null, whole: k === before.length });
    } else if (state === 'green') {
      if (before[0] && on(before[0]) === 'red') cleared.push({ name, mac, red: before[0] });
      const reds = others.filter((o) => o.state === 'red');
      if (reds.length) elsewhere.push({ name, mac, other: reds[0], others: reds });
    }
  }
  standing.sort((a, b) => b.streak - a.streak || a.name.localeCompare(b.name));
  const macs = [...placesOf(run).keys()].filter((m) => m != null);
  // Job logs GitHub would not give: on the run sorted, and on all the runs
  // read. A check in one of them is in no list, so the count says so.
  const unread = { here: run.unread ?? 0, all: runs.slice(i).reduce((n, r) => n + (r.unread ?? 0), 0) };
  return { run, fresh, standing, cleared, first, elsewhere, macs, unread, read: runs.length - i };
}

export function printSorted(s, say = console.log) {
  const at = (r) => `${r.kind ?? 'deploy'} ${r.number} ${String(r.sha).slice(0, 7)} ${String(r.when).slice(0, 16).replace('T', ' ')}Z`;
  const on = (x) => (x.mac ? ` [${x.mac}]` : '');
  if (!s) { say('that run is not among the runs of main read'); return; }
  const n = s.fresh.length + s.standing.length + s.first.length;
  say(`${at(s.run)}: ${n} red (${s.fresh.length} new, ${s.standing.length} standing${s.first.length ? `, ${s.first.length} with no earlier reading on its Mac` : ''}), ${s.cleared.length} gone green, from ${s.read} runs of main read${s.macs.length ? `; its Mac shards ran on ${s.macs.join(' and ')}` : ''}`);
  if (s.unread.all) say(`${s.unread.all} job log${s.unread.all === 1 ? '' : 's'} could not be read (${s.unread.here} on this run): a red in one is in no list here, and a streak that crosses one reads short`);
  if (s.fresh.length) {
    say('');
    say('New on this run (walk each: npm run culprit -- --check "<name>"):');
    for (const f of s.fresh) say(`  ✗ ${f.name}${on(f)}${f.green ? ` (green on ${at(f.green)})` : ' (not seen on the runs before it here)'}`);
  }
  if (s.standing.length) {
    say('');
    say('Standing, red on two runs or more that ran it (each needs a thread fixing it, today):');
    for (const t of s.standing) say(`  ✗ ${t.name}${on(t)}: red on ${t.streak} runs running that ran it, since ${at(t.since)}${t.whole ? ' (the oldest read that ran it: longer, maybe)' : t.green ? `; green on ${at(t.green)}` : ''}`);
  }
  if (s.first.length) {
    say('');
    say('Red with no earlier reading on its Mac among the runs read (not new, not standing yet: its next run on that Mac says which):');
    for (const f of s.first) say(`  ✗ ${f.name}${on(f)}: ${f.others.length ? f.others.map((o) => `${o.state} on ${o.mac} at ${at(o.run)}`).join(', ') : 'no Mac ran it on the runs read (it may be new: walk it)'}`);
  }
  if (s.cleared.length) {
    say('');
    say('Gone green on this run:');
    for (const c of s.cleared) say(`  ✓ ${c.name}${on(c)} (red on ${at(c.red)})`);
  }
  if (s.elsewhere.length) {
    say('');
    say('Green here, red on another Mac at its last run there (that Mac\'s own red, not gone green):');
    for (const e of s.elsewhere) say(`  ✗ ${e.name}: ${e.others.map((o) => `red on ${o.mac} at ${at(o.run)}`).join(', ')}`);
  }
}

// The jobs a checks run names: "Checks / Measure · lab12", "Checks / WebGPU
// (macOS) · show". Only those print check lines.
const CHECK_JOB = /^Checks \/ (Measure|WebGPU \(macOS\)) · /;

// A Mac shard's job, whose checks belong to the Mac that ran it.
const MAC_JOB = /^Checks \/ WebGPU \(macOS\) · /;

// One run's job logs as places. `jobs` are [{ name, runner_name, log }], and
// `macOf` is culprit's fold of a runner's name (GitHub's own Macs are one
// machine): it has no default, because a caller that forgot it would count
// every hosted Mac as a Mac of its own and say nothing. A Mac job with no
// runner named (GitHub had not said yet) is a place of that run alone, so it
// is never read as either of the owner's and never as the earlier reading of
// another night's unnamed Mac, which may be a different machine. A log that
// could not be read (null) is counted, not read as a job with nothing red.
export function placesFrom(jobs, macOf, run = '') {
  const states = new Map();
  const byMac = new Map();
  let unread = 0;
  for (const j of jobs) {
    const mac = MAC_JOB.test(j.name) ? (macOf(j.runner_name) ?? `a Mac not named, run ${run}`) : null;
    if (!byMac.has(mac)) byMac.set(mac, new Map());
    if (j.log == null) { unread++; continue; }
    for (const [name, state] of lineStates(j.log)) { states.set(name, state); byMac.get(mac).set(name, state); }
  }
  return { states, byMac, unread };
}

// A job cancelled before its first step (a deploy a newer merge overtook, a
// sweep stopped while its shards still queued) has a start time and no log at
// all: GitHub answers 404 for it for ever. Measured on deploy 2143's window,
// 2026-12-25: 20 of the 21 logs that could not be read were these, and they
// drowned the one that mattered (a failed Mac shard of fourteen steps whose
// log GitHub no longer gives). Such a job did not run, the same as a skipped
// one, so it is no reading and no unread log. A job whose steps GitHub did
// not list is taken to have run: the doubt goes to counting it.
export const ranAStep = (j) => !(j.conclusion === 'cancelled' && Array.isArray(j.steps) && j.steps.length === 0);

// The runs of `list` with their job logs read into places, four runs and six
// logs at a time.
export async function standingRuns(list, lib) {
  return lib.pool(list, 4, async (run) => {
    const jobs = (await lib.jobsOf(run.id)).filter((j) => CHECK_JOB.test(j.name) && j.started_at && j.conclusion !== 'skipped' && ranAStep(j));
    const logs = await lib.pool(jobs, 6, async (j) => {
      try { return await lib.jobLog(j.id); } catch { return null; }
    });
    return { id: run.id, number: run.run_number, kind: run.kind, sha: run.head_sha, when: run.created_at, ...placesFrom(jobs.map((j, k) => ({ name: j.name, runner_name: j.runner_name, log: logs[k] })), lib.macOf, run.id) };
  });
}

// `lib` is culprit's GitHub reading ({ mainRuns, jobsOf, jobLog, pool, macOf }),
// passed in so this module carries no second copy of it.
export async function standingReport({ at = null, back = 40, json = false }, lib) {
  const list = await lib.mainRuns(back, at, { sweeps: NIGHTS });
  const runs = await standingRuns(list, lib);
  const s = sortReds(runs, at);
  const named = (x) => (x.mac ? { name: x.name, mac: x.mac } : { name: x.name });
  if (json) console.log(JSON.stringify(s && { run: { id: s.run.id, number: s.run.number, sha: s.run.sha }, macs: s.macs, unread: s.unread, fresh: s.fresh.map((f) => f.name), standing: s.standing.map(({ name, mac, streak, whole, since }) => ({ ...named({ name, mac }), streak, whole, since: since.number })), cleared: s.cleared.map((c) => c.name), first: s.first.map((f) => ({ ...named(f), other: f.other?.mac ?? null, state: f.other?.state ?? null, at: f.other?.run.number ?? null })), elsewhere: s.elsewhere.map((e) => ({ name: e.name, other: e.other.mac, at: e.other.run.number, others: e.others.map((o) => o.mac) })) }, null, 2));
  else printSorted(s);
  return s;
}

// Run from culprit's selftest, with its `say`.
export async function standingSelftest(say, { macOf, pool, jobsOf: pages }) {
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

  // 19ak-77b: each Mac's reds are its own. Mac shards on b, a, b, a, newest
  // first, as the deploys of 12-24 swapped them; L is a Linux check.
  //   P  red on b both times, green on a between: b's own red, standing 2.
  //   Q  green on b both times, red on a between: a's own red, not gone green.
  //   N  red on b now, green on b before, red on a between: new on b.
  //   G  red on b now, red on b before, green on a: standing.
  //   C  green on b now, red on b before, not run on a: gone green.
  //   L  red on every run, on Linux: standing 4, the Macs beside it or not.
  const M = (id, linux, mac, pairs) => {
    const byMac = new Map([[null, new Map(linux)], [mac, new Map(pairs)]]);
    return { id, number: id, sha: `s${id}`, when: '2026-12-24T00:00:00Z', byMac, states: new Map([...linux, ...pairs]) };
  };
  const L = [['L', 'red']];
  const swap = [
    M(9, L, 'b', [['P', 'red'], ['Q', 'green'], ['N', 'red'], ['G', 'red'], ['C', 'green']]),
    M(8, L, 'a', [['P', 'green'], ['Q', 'red'], ['N', 'red'], ['G', 'green']]),
    M(7, L, 'b', [['P', 'red'], ['Q', 'green'], ['N', 'green'], ['G', 'red'], ['C', 'red']]),
    M(6, L, 'a', [['P', 'green'], ['Q', 'red']]),
  ];
  const m = sortReds(swap);
  const names = (list) => list.map((x) => x.name).sort().join();
  const p = m.standing.find((t) => t.name === 'P');
  say(p && p.mac === 'b' && p.streak === 2 && p.since.id === 7 && names(m.fresh) === 'N', `standing: a red one Mac has and the other does not is standing on its Mac, not new at each swap (19ak-77b): standing ${p?.streak} on ${p?.mac} since run ${p?.since?.id}, new ${names(m.fresh)} (bar 2 on b since 7, new N)`);
  say(m.fresh[0].green?.id === 7 && m.standing.find((t) => t.name === 'G')?.streak === 2, 'standing: a red with a green before it on the same Mac is new and names that green; one red there before is standing, whatever the other Mac printed between');
  say(names(m.cleared) === 'C' && names(m.elsewhere) === 'Q' && m.elsewhere[0].other.mac === 'a' && m.elsewhere[0].other.run.id === 8, `standing: green here after the other Mac's red is not gone green, it is that Mac's red still: gone green ${names(m.cleared)}, elsewhere ${names(m.elsewhere)} (bar C, Q)`);
  say(m.standing.find((t) => t.name === 'L')?.streak === 4 && m.standing.find((t) => t.name === 'L').mac === null && m.macs.join() === 'b', 'standing: a Linux check is sorted as one place, as before, and the run names the Mac its shards ran on');
  // The same four runs read the old way, as one list.
  const one = sortReds(swap.map(({ byMac, ...r }) => r));
  say(names(one.fresh) === 'G,P' && names(one.cleared) === 'C,Q' && !one.elsewhere.length, `standing: control, read as one list (the way before) the same runs call each Mac's own red new and the other Mac's red gone green: new ${names(one.fresh)} (the fault: G and P, standing on b), gone green ${names(one.cleared)} (the fault: Q, red on a still)`);
  // A Mac's first run among the runs read.
  const firstRun = sortReds([M(3, L, 'b', [['S', 'red'], ['T', 'red'], ['U', 'red']]), M(2, L, 'a', [['S', 'green'], ['T', 'red']])]);
  say(names(firstRun.first) === 'S,T,U' && !firstRun.fresh.length && firstRun.first.find((f) => f.name === 'S').other.state === 'green' && firstRun.first.find((f) => f.name === 'T').other.state === 'red' && firstRun.first.find((f) => f.name === 'U').other === null, `standing: a red on a Mac that has not run the check before here is neither new nor standing, and says what the other Mac made of it or that none ran it: ${names(firstRun.first)} of three, ${firstRun.fresh.length} new (bar S,T,U and 0)`);
  const lone = sortReds([{ id: 3, number: 3, sha: 's3', when: '2026-12-24T00:00:00Z', states: new Map([['U', 'red']]) }]);
  say(names(lone.fresh) === 'U' && !lone.first.length, 'standing: control, the same lone red on a Linux job is new, as before: those machines are all alike');
  // Three places: the owner's two and GitHub's. T is green on b now, green on
  // GitHub's last night, red on a the night before: a's red is still a's.
  const three = sortReds([M(5, L, 'b', [['T', 'green'], ['V', 'red']]), M(4, L, 'github-macos', [['T', 'green'], ['V', 'green']]), M(3, L, 'a', [['T', 'red'], ['V', 'red']])]);
  const said3 = [];
  printSorted(three, (t) => said3.push(t));
  say(names(three.elsewhere) === 'T' && three.elsewhere[0].others.map((o) => o.mac).join() === 'a' && said3.some((t) => t.includes('✗ T: red on a at')) && said3.some((t) => t.includes('✗ V [b]: green on github-macos at') && t.includes('red on a at')), `standing: with three places a Mac's red is not hidden behind a nearer green on another: T green here is still said red on a, and V's first red on b names both other Macs' last word (elsewhere ${names(three.elsewhere)}, bar T)`);
  const shownFirst = [];
  printSorted(firstRun, (t) => shownFirst.push(t));
  say(shownFirst[0].includes(': 4 red (0 new, 1 standing, 3 with no earlier reading on its Mac)') && ['✗ S [b]: green on a at', '✗ T [b]: red on a at', '✗ U [b]: no Mac ran it on the runs read (it may be new: walk it)'].every((want) => shownFirst.some((t) => t.includes(want))), `standing: the reds with no earlier reading on their Mac are counted in the first line and each printed: "${shownFirst[0]}"`);
  const shown = [];
  printSorted(m, (t) => shown.push(t));
  say(shown.some((t) => t.includes('✗ P [b]: red on 2 runs')) && shown.some((t) => t.includes('✗ Q: red on a at')) && shown[0].includes('its Mac shards ran on b') && !shown.some((t) => t.includes('✗ L [')), 'standing: the report names the Mac beside each of a Mac\'s checks and none beside a Linux check');
  // The job logs as places: a Mac shard's checks go to its runner, GitHub's
  // own Macs fold to one machine, a Linux job's to no Mac.
  const T2 = '2026-12-24T09:23:00.0000000Z ';
  const jobsOf = (run) => [
    { name: 'Checks / Measure · lab12', runner_name: 'GitHub Actions 7', log: `${T2}✓ The physics, 3 s` },
    { name: 'Checks / WebGPU (macOS) · fifth', runner_name: 'owner-mac-b', log: `${T2}✗ A film reaches the Dawn plate as surfaces, red after 41 s (exit 1)` },
    { name: 'Checks / WebGPU (macOS) · show', runner_name: null, log: `${T2}✓ The show, 9 s` },
    { name: 'Checks / WebGPU (macOS) · app', runner_name: 'GitHub Actions 1000076789', log: `${T2}✓ The app, 9 s` },
    { name: 'Checks / WebGPU (macOS) · tools', runner_name: 'GitHub Actions 1000078234', log: `${T2}✗ The tools, red after 9 s (exit 1)` },
    { name: 'Checks / WebGPU (macOS) · sound', runner_name: 'owner-mac-b', log: run === 12 ? null : `${T2}✗ The ear, red after 9 s (exit 1)` },
  ];
  const pl = placesFrom(jobsOf(11), macOf, 11);
  say(pl.byMac.get(null).get('The physics') === 'green' && pl.byMac.get('owner-mac-b').get('A film reaches the Dawn plate as surfaces') === 'red' && pl.byMac.get('a Mac not named, run 11')?.get('The show') === 'green' && pl.states.size === 6 && !pl.byMac.get(null).has('The show'), 'standing: a Mac shard\'s checks are kept under the Mac that ran it, a Linux job\'s under none, and a Mac job with no runner named under neither of the owner\'s');
  say(pl.byMac.size === 4 && pl.byMac.get('github-macos')?.get('The app') === 'green' && pl.byMac.get('github-macos')?.get('The tools') === 'red', `standing: two of GitHub's own Macs are one place, not a Mac each (places ${pl.byMac.size}, bar 4: Linux, the owner's, the unnamed, GitHub's)`);
  const unnamed = sortReds([11, 10].map((id) => ({ id, number: id, sha: `s${id}`, when: T2, ...placesFrom([{ name: 'Checks / WebGPU (macOS) · show', runner_name: null, log: `${T2}✗ The show, red after 9 s (exit 1)` }], macOf, id) })));
  say(!unnamed.standing.length && names(unnamed.first) === 'The show', 'standing: control, two nights on a Mac GitHub did not name are not one Mac\'s streak: the red has no earlier reading, it is not standing 2');

  // The whole reading, on a made GitHub: three runs with the jobs above, the
  // newest's sound log refused. What it holds: the window asks for a week of
  // sweeps, the runner fold reaches the places, and a refused log is counted.
  let asked = null;
  const lib = {
    mainRuns: async (back, at, opts) => { asked = { back, at, ...opts }; return [12, 11, 10].map((id) => ({ id, run_number: id, kind: 'sweep', head_sha: `s${id}`, created_at: T2 })); },
    // Every made run also holds a shard cancelled before its first step, which
    // has no log to give: it is the last job, so the made `jobLog` throws for it.
    api: async (path) => { const run = path.match(/runs\/(\d+)/)[1]; return { jobs: [...jobsOf(Number(run)), { name: 'Checks / WebGPU (macOS) · stopped', runner_name: 'owner-mac-b', stopped: true }].map((j, k) => ({ ...j, id: `${run}-${k}`, started_at: T2, conclusion: j.stopped ? 'cancelled' : 'failure', steps: j.stopped ? [] : [{ name: 'Run the checks' }] })) }; },
    jobLog: async (id) => { const [run, k] = id.split('-').map(Number); const { log } = jobsOf(run)[k]; if (log == null) throw new Error('410'); return log; },
    pool,
    macOf,
    // culprit's own pager, over the made API above.
    jobsOf: (id) => pages(id, lib.api),
  };
  const out = [];
  const keep = console.log;
  console.log = (t) => out.push(String(t));
  let whole;
  try { whole = await standingReport({ back: 40 }, lib); } finally { console.log = keep; }
  say(asked?.sweeps === NIGHTS && NIGHTS >= 7, `standing: the report asks for its forty runs and a week of sweeps before them (asked ${asked?.sweeps}, bar 7 or more)`);
  say(whole.macs.includes('github-macos') && whole.macs.filter((x) => /GitHub/.test(x)).length === 0 && whole.standing.find((t) => t.name === 'The tools')?.mac === 'github-macos', `standing: read from GitHub's jobs, the hosted Macs reach the report as one place (${whole.macs.join(', ')})`);
  say(whole.unread.here === 1 && whole.unread.all === 1 && !whole.cleared.length && out.some((t) => t.startsWith('1 job log could not be read (1 on this run)')), `standing: a job log GitHub refuses is counted and said, not read as a job with nothing red: "${out[1]}"`);
  say(!ranAStep({ conclusion: 'cancelled', steps: [] }) && ranAStep({ conclusion: 'cancelled', steps: [{}] }) && ranAStep({ conclusion: 'failure', steps: [] }) && ranAStep({ conclusion: 'cancelled' }), 'standing: a job cancelled before its first step did not run (no reading, no unread log); one cancelled part way, one that failed, and one whose steps are not listed did');
  lib.jobLog = async (id) => { const [run, k] = id.split('-').map(Number); return jobsOf(run === 12 ? 11 : run)[k].log; };
  const read = await (async () => { console.log = () => {}; try { return await standingReport({ back: 40 }, lib); } finally { console.log = keep; } })();
  say(read.unread.all === 0 && read.standing.find((t) => t.name === 'The ear')?.streak === 3, 'standing: control, with every log read the same runs count none unread and the ear standing 3');
}
