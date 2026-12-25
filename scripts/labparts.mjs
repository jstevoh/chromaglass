/*
  Which lab part a check runs in (PLAN.md 19ak-57d).

  Until 2026-12-25 every lab check in scripts/checks.json named its part by
  hand (`"shard": "lab49"`), and a part of two or more checks past 18 minutes
  failed `npm run checks` on the pull request that overfilled it (19ak-57).
  That guard reads one pull request at a time. On 12-25 it went red on main
  twice in three hours without any pull request having failed it: lab48 came
  to 18.4 minutes, then lab49 to 20.9 (`halves` 9, `bubblelevel` 3 and
  `marangoniburst` 8.9), because two pull requests had each put a check into
  the same free space, each fitted alone, and they merged side by side. From
  then on every open pull request's Measure · logic was red until somebody
  moved a check by hand, and several people raced to do it. Asking authors to
  look harder cannot fix that: the part was full only after both had merged.

  So nobody names a part any more. A new lab check says `"shard": "lab"` and
  its `minutes`, and `parseManifest` (checks.mjs), which every reader of the
  manifest goes through, hands each check its part here, from the minutes,
  each time the file is read. Two pull requests that both add a check to a
  full part now merge into a manifest that packs, whatever each one knew.

  The rules, and why these:

  1. In the manifest's order, a check keeps the part its entry names while it
     fits there. The 130 entries from before still carry their numbers, and
     they stay, so a merge moves the checks that no longer fit and nothing
     else: a check's history is read by the part it ran in, and packing from
     nothing on each read would move half the lab whenever one was added.
  2. What does not fit goes, longest first, into the part it leaves fullest,
     and into a new part, the lowest number not in use, when none has room.
  3. A check longer than the room is alone in its part, as faraday's `break`
     already was: it has nowhere to move, and the job's own bound holds it.
  4. A check that says no minutes stays where it is written and weighs
     nothing. It cannot be placed, and it does not need to be: `npm run
     checks` names it and is red until it says them (`unmeasured`, below).

  The answer depends on the file and nothing else, no clock and no order of
  arrival, because the job that lists the parts (reach.mjs), the job that runs
  one (`checks.mjs --ci lab7`) and a person reading the log later each work it
  out for themselves and have to agree.

  A lab check therefore builds whatever it needs itself: it cannot lean on the
  one before it in its part having built the site, since the part is not its
  own to choose. (Read on 12-25: none of the 131 did. `passtimesapp` and
  `guestpad -- --glass` build the site, each for itself.) The browser and Mac
  parts keep their written places: their checks do lean on their order, and
  they are held by the time they ran, not by minutes written here.
*/

// `lab`, `lab2`, `lab3`…: `lab1` would be a second name for `lab`, so it is
// not a lab part, and parseManifest refuses it like any unknown shard.
export const LAB = /^lab([2-9]|[1-9]\d+)?$/;

/*
  Two lab parts are one place to anything that asks whether a check changed.
  `lane` is that place: `lab` for every lab part, and any other shard itself.
  Without it a merge that adds one check would look, to the selection
  (reach.mjs), like a change to each check the packing moved, and to
  `npm run culprit` like a merge that touched them.
*/
export const lane = (shard) => (LAB.test(shard) ? 'lab' : shard);
export const laneKey = (c) => `${lane(c.shard)}\u0000${c.name}`;
// What an entry says, less its prose and the number of its lab part.
export const laneBody = (c) => JSON.stringify({ ...c, shard: lane(c.shard), why: undefined });
export const laneShards = (shards) => ({ ...shards, measure: [...new Set((shards.measure ?? []).map(lane))] });

/*
  What a lab part's checks take, written beside each check (PLAN 19ak-57).
  The room line in checks.mjs only warns once a part has run past it, and nobody
  reads a warning on a green run: from 12-09 to 12-14 the parts filled again
  after 19ak-40's rebalance, as new checks joined parts that had no room
  (smear in lab8, four bubble checks in lab13, soapheap and mixpace in lab14,
  gardenpump in lab19, backfoam in lab22), and 7 to 10 of them were cut at
  the job's 25 minutes on every main deploy, so their checks (and the reds
  behind them) never reported. So every check in a `lab` part says how long
  it takes in `minutes`, the slowest of main's recent runs on GitHub's
  runners (which draw tiers about 1.6 times apart), and a part of two or
  more checks holds PART_ROOM of them and no more. 18 is the
  job's 25 less a runner's setup (about a minute) and a margin for a runner
  slower than any measured, about a third. A check alone in its part is
  held by the bound itself (it has nowhere to move; a check past the room
  alone is split with its own `--part`, as faraday's, garden's and
  satellites' are, or said in PLAN, as faraday's `break` is in 19ak-40b).
  The minutes are a reading, not a bar: when a check grows, its line there
  is raised with the run that measured it, and the packing does the rest.
*/
export const PART_ROOM = 18;

// 10 + 8 must not come to 18.000000000000004, so sums are kept to a tenth, and
// a check's own minutes are taken up to the next tenth before they are added:
// rounded only in the sum, two of 9.04 pack as 18 here and read as 18.1 there.
const tenth = (x) => Math.round(10 * x) / 10;
const mins = (c) => (c.minutes > 0 ? Math.ceil(10 * c.minutes - 1e-6) / 10 : 0);
const num = (s) => Number(s.slice(3) || 1);
const part = (n) => (n === 1 ? 'lab' : `lab${n}`);

export function partMinutes(manifest) {
  const parts = manifest.shards.measure.filter((s) => LAB.test(s));
  const unmeasured = [], over = [], sums = {};
  for (const s of parts) {
    const here = manifest.checks.filter((c) => c.shard === s);
    for (const c of here) if (!(c.minutes > 0)) unmeasured.push(`${s}: ${c.name}`);
    sums[s] = here.reduce((t, c) => tenth(t + mins(c)), 0);
    if (here.length > 1 && sums[s] > PART_ROOM) over.push(`${s} ${sums[s]} min (${here.map((c) => `${c.run.replace(/^npm run /, '')} ${c.minutes}`).join(', ')})`);
  }
  return { parts, sums, unmeasured, over };
}

// The manifest with every lab check in the part it runs in: `checks` in the
// same order, a moved one copied with its new `shard`, and `shards.measure`
// with the parts in use where the file says `lab` (a file from before, which
// lists each by number, reads the same). A manifest with no lab is untouched.
export function packLab({ shards, checks }) {
  const lab = checks.filter((c) => LAB.test(c.shard));
  if (!lab.length) return { shards, checks };
  const sum = new Map();
  const at = new Map();
  const put = (c, s) => { at.set(c, s); sum.set(s, tenth((sum.get(s) ?? 0) + mins(c))); };
  const fits = (c, s) => !sum.has(s) || tenth(sum.get(s) + mins(c)) <= PART_ROOM;
  for (const c of lab) if (!mins(c) || fits(c, c.shard)) put(c, c.shard);
  // Array.sort is stable, so two of the same length keep the file's order.
  for (const c of lab.filter((x) => !at.has(x)).sort((a, b) => b.minutes - a.minutes)) {
    const open = [...sum.keys()].filter((s) => fits(c, s)).sort((a, b) => sum.get(b) - sum.get(a) || num(a) - num(b));
    let n = 1;
    while (sum.has(part(n))) n++;
    put(c, open[0] ?? part(n));
  }
  const parts = [...sum.keys()].sort((a, b) => num(a) - num(b));
  const i = shards.measure.findIndex((s) => LAB.test(s));
  const rest = shards.measure.filter((s) => !LAB.test(s));
  return {
    shards: { ...shards, measure: [...rest.slice(0, i), ...parts, ...rest.slice(i)] },
    checks: checks.map((c) => (at.has(c) && at.get(c) !== c.shard ? { ...c, shard: at.get(c) } : c)),
  };
}

/*
  Held by `npm run checks`. `raw` is the manifest as written, `parse` is
  parseManifest and `select` runs main's selection on a manifest's diff. The
  faults are the two of 12-25, made again on today's file: each pull request
  passes the old guard alone, the two together fail it (so the line would have
  been red, and the control is not empty), and packed they do not.
*/
export function labpartsSelftest(say, { raw, parse, select }) {
  const text = (m) => JSON.stringify(m);
  const real = parse(text(raw));
  const written = (m) => partMinutes({ shards: { measure: [...new Set(m.checks.map((c) => c.shard))] }, checks: m.checks });
  const check = (name, minutes, shard = 'lab') => ({ name, shard, run: `node scripts/${name}.mjs`, ...(minutes == null ? {} : { minutes }) });
  const add = (m, ...cs) => ({ ...m, checks: [...m.checks, ...cs] });
  const small = (...cs) => ({ shards: { measure: ['logic', 'lab', 'browser'], mac: ['x'] }, checks: [check('l', null, 'logic'), ...cs, check('b', null, 'browser'), check('m', null, 'x')] });
  // Every check on a shard the list names, and no shard listed twice. The sums
  // below cannot see this: a check in a part nobody runs weighs nothing there.
  const homed = (m) => {
    const all = [...m.shards.measure, ...m.shards.mac];
    return new Set(all).size === all.length && m.checks.every((c) => all.includes(c.shard));
  };
  const where = (m) => m.checks.filter((c) => LAB.test(c.shard)).map((c) => `${c.name}:${c.shard}`).join(' ');

  // Nothing here holds today's file to a count of its own: a line that a
  // merge could turn red without its author being wrong is what this replaced.
  const moved = real.checks.filter((c, i) => c.shard !== raw.checks[i].shard);
  const names = (m) => m.checks.map((c) => laneKey(c)).join('\n');
  // Compared whole but for the shard, not through laneBody, which is on trial below.
  const whole = (c) => JSON.stringify({ ...c, shard: lane(c.shard) });
  say(names(real) === names(raw) && real.checks.every((c, i) => whole(c) === whole(raw.checks[i])), `packing changes no check but its lab part: all ${raw.checks.length}, once each, in the file's order (${moved.length} not in the part written: ${moved.slice(0, 6).map((c) => `${c.name.slice(0, 40)} → ${c.shard}`).join('; ') || 'none'})`);
  say(homed(real), `and every one is on a shard the list names, each named once (${real.shards.measure.length + real.shards.mac.length} shards)`);
  say(text(parse(text(real))) === text(real), 'and reading the packed manifest again moves nothing');

  for (const [a, b, had] of [[9, 8.9, 3], [6, 6.4, 6]]) {
    const base = small(check('there', had, 'lab49'));
    const [A, B] = [check('a', a, 'lab49'), check('b1', b, 'lab49')];
    const both = add(base, A, B);
    say(!written(add(base, A)).over.length && !written(add(base, B)).over.length && written(both).over.length === 1 && !partMinutes(parse(text(both))).over.length,
      `two merges side by side, ${a} and ${b} minutes into a part of ${had}: each fits alone, by hand they come to ${written(both).sums.lab49}, packed the fullest is ${Math.max(...Object.values(partMinutes(parse(text(both))).sums))}`);
  }
  // Fifty merges one after another, none knowing of the rest, lengths from
  // half a minute to 24 by a fixed rule: after each the parts hold.
  let m = raw, worst = 0, lost = 0;
  for (let i = 0; i < 50; i++) {
    m = add(m, check(`storm${i}`, [0.5, 9.04, 3.3, 12, 17.9, 6.17, 24, 9.04][i % 8]));
    const p = parse(text(m));
    worst = Math.max(worst, partMinutes(p).over.length);
    if (!homed(p)) lost++;
  }
  const parts = partMinutes(parse(text(m))).parts;
  say(worst === 0 && lost === 0, `fifty more checks merged one by one, every one written "lab", overfill nothing and leave none without a part (${partMinutes(real).parts.length} parts → ${parts.length})`);
  // A check put first in the file, into a part that is nearly full, sends the
  // ones that were there elsewhere: they did not change, so none is selected.
  const after = parse(text({ ...raw, checks: [check('first', 17.9), ...raw.checks] }));
  const pushed = after.checks.slice(1).filter((c, i) => c.shard !== real.checks[i].shard).length;
  const got = select(real, after);
  say(pushed > 0 && got.join() === 'first', `a merge that moves ${pushed} other checks to new parts selects its own alone (${got.join(', ') || 'none'})`);
  const i = raw.checks.findIndex((c) => LAB.test(c.shard) && !c.always);
  const edits = { run: (c) => `${c.run} --more`, env: (c) => ({ ...c.env, MORE: '1' }), minutes: (c) => (c.minutes ?? 0) + 0.1, timeout: (c) => (c.timeout ?? 0) + 1 };
  const missed = Object.keys(edits).filter((k) => {
    const now = parse(text({ ...raw, checks: raw.checks.map((c, j) => (j === i ? { ...c, [k]: edits[k](c) } : c)) }));
    return select(real, now).join() !== raw.checks[i].name;
  });
  say(!missed.length, `control: a lab check whose ${Object.keys(edits).join(', ')} changed is still selected${missed.length ? `; not for ${missed.join(', ')}` : ''}`);
  say(partMinutes(real).parts.every((s, i, l) => !i || num(l[i - 1]) < num(s)) && real.shards.measure.indexOf('lab') > 0, 'the parts are listed in number order, where the file says lab');

  say(where(packLab(small(check('a', 10), check('b1', 8), check('c', 0.1)))) === 'a:lab b1:lab c:lab2', 'control: 10 and 8 minutes share a part, a tenth more opens the next');
  say(where(packLab(small(check('a', 25), check('b1', 1), check('c', 25)))) === 'a:lab b1:lab3 c:lab2', 'control: a check longer than the room is alone in its part');
  say(where(packLab(small(check('a', 9), check('b1', 13, 'lab2'), check('c', 15), check('d', 5)))) === 'a:lab b1:lab2 c:lab3 d:lab', 'control: an entry with a number keeps it, and one that does not fit where it is written fills the gaps');
  const un = parse(text(small(check('a', 10, 'lab3'), check('b1', null, 'lab3'))));
  say(where(un) === 'a:lab3 b1:lab3' && partMinutes(un).unmeasured.length === 1, 'control: a check that says no minutes stays where it is written and is named');
  say(where(packLab(small(check('a', 9.04), check('b1', 9.04)))) === 'a:lab b1:lab2', 'control: minutes finer than a tenth count up, so two of 9.04 do not share a part');
  let one = '';
  try { parse(text(small(check('a', 1), check('b1', 1, 'lab1')))); } catch (e) { one = e.message; }
  say(/shard lab1/.test(one), 'control: lab1, a second name for lab, is refused');
  let twice = '';
  try { parse(text(small(check('a', 1, 'lab2'), check('a', 1, 'lab3')))); } catch (e) { twice = e.message; }
  say(/named twice/.test(twice), 'control: one name on two lab parts is refused, since the packing may put them together');
}
