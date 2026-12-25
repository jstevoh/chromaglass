/**
 * The native soak's watch for memory probes on the app it is soaking
 * (PLAN 54r-1n-e), and the sums that keep a probe's own pause out of the
 * soak's marks.
 *
 * What was reported: the three hour MacBook Pro soak of 2026-12-23 FAILed its
 * frame and gap marks at minutes 75, 90 and 178, and nothing was wrong with
 * the app in any of them. Another session was hunting a leak in the same run
 * and ran `heap` and `vmmap` on the WebContent process at those minutes. Both
 * tools suspend the process they read while they walk its memory, for three
 * to six seconds on a WebContent of several hundred megabytes; the page draws
 * nothing while it is suspended, the stream gets no frames, and the soak
 * counted a short minute and a gap over two seconds exactly as it would have
 * for an app that froze by itself. The soak never runs a probe: the pause is
 * always somebody else's, in another terminal, and the soak could not tell.
 *
 * What this does about it. Once a second the soak lists the Mac's processes
 * and looks for a probe tool whose command line is aimed at one of the soak's
 * own processes (the app, anything the app started, and the WebKit processes
 * launchd lists as the app's). The time a probe was seen is kept as
 * a span; each minute's row is stamped with how many of its seconds lay
 * inside a span, and the four marks a suspended page can fail (frames a
 * minute, the gap in the picture, the page plate's frames a minute, and show
 * mode's stall) are judged on the seconds outside. A minute with no stamp is
 * judged exactly as before, to the same number.
 *
 * Why not the obvious things. Dropping a probed minute from the verdict
 * would let a real freeze hide behind a probe a minute long, and a probe
 * costs seconds, not minutes. Excusing a fixed six seconds would be a guess
 * at a pause nobody has measured twice. What the soak can observe is how
 * long the probe's process was alive, and the pause is inside that time (the
 * tool starts, suspends, reads, resumes, then prints), so the allowance is
 * the lifetime: wider than the pause, and never something the soak made up.
 * That width is the cost, and it is said plainly in the soak's help: a real
 * stall inside a probe's lifetime is not seen. So the allowance is capped,
 * twice. A run whose probes held more than PROBE_MAX_SHARE of its judged
 * minutes FAILs on a mark of its own, because past that the run was a
 * measurement of the probes and not of the app; and so does a run in which
 * any one hold was longer than PROBE_MAX_HOLD, because a hold that long is
 * no longer a probe's pause but room for a freeze.
 *
 * A look that fails (ps did not answer, or timed out) excuses nothing: it
 * closes any span at the last moment a probe was really seen. Not being able
 * to look must never widen what is forgiven.
 *
 * Everything here but `probeWatcher` is a pure function of rows and times,
 * because nativesoak.mjs runs only on a Mac and for hours; these are run in
 * Node by `npm run nativesoakprobe` (scripts/nativesoakprobetest.mjs), each
 * with the fault it must still fail.
 */
import { execFile } from 'node:child_process';
import { basename } from 'node:path';
import { domainAnswer, webKitOwner } from './nativesoakOwn.mjs';

/*
  The tools counted as probes. `heap` and `vmmap` are the two measured on
  2026-12-23. `leaks`, `stringdups` and `malloc_history` are listed with them
  because they are the same family (each reads another process's malloc zones
  through the same suspend-and-walk), not because their pause was measured
  here. `footprint`, `sample`, `spindump` and a debugger are left out on
  purpose: nothing here has measured them holding a page for seconds, and a
  tool on this list forgives time. Add one when a soak shows it pausing.
*/
export const PROBE_TOOLS = ['heap', 'vmmap', 'leaks', 'stringdups', 'malloc_history'];

/*
  The most of the judged minutes that probes may hold: a twentieth. It is not
  calibrated on a Mac. The three probes of 2026-12-23 would have come to well
  under one percent of that run; a twentieth is room for a leak hunt that
  probes every ten minutes, and far below a run that is mostly probe.
*/
export const PROBE_MAX_SHARE = 0.05;

/*
  The longest one hold may be, in seconds, wherever in the run it fell (the
  warm-up minute too). The share alone bounds the sum and not any one probe:
  a single `heap` alive for 510 s of a three hour soak is 4.7% of it, and a
  500 s freeze under it passed every mark (the review of this file's own
  check found that). A probe's pause was measured at 3 to 6 s on 2026-12-23,
  and a `heap` then a `vmmap` run back to back are one hold of perhaps
  fifteen, so twenty is room for the probes that were really run and nothing
  like a freeze that a show would notice being forgiven whole. Not calibrated
  on a Mac: the reading that would move it is in the needs file.
*/
export const PROBE_MAX_HOLD = 20;

/*
  How far apart two looks may be and still bound a span between them, in ms.
  The soak looks once a second, but a look is not awaited and a slow `ps`
  (or a Mac that is itself held up) can leave tens of seconds between two
  answers. A clean look that old says only that the probe began some time
  after it, and reaching back to it forgave the whole wait (two looks 41 s
  apart made a 42 s span from a probe seen once). Past this slack the span's
  edge is the look that really saw the probe.
*/
const LOOK_SLACK_MS = 3000;

// Only the two WebKit processes that draw: the page and its GPU process. A probe on the
// Networking process pauses no frame, so it is not a reason to forgive one.
const WEBKIT = /com\.apple\.WebKit\.(WebContent|GPU)/;
const words = (args) => String(args ?? '').split(/\s+/).filter(Boolean);
const tenth = (seconds) => Math.round(seconds * 10) / 10;

/** `ps -axwwo pid=,ppid=,args=` as rows. A line that is not two numbers and a command is left out. */
export function psRows(text) {
  const rows = [];
  for (const line of String(text ?? '').split('\n')) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\S.*?)\s*$/.exec(line);
    if (m) rows.push({ pid: Number(m[1]), ppid: Number(m[2]), args: m[3] });
  }
  return rows;
}

/*
  Which processes are the soak's, for this purpose: the ones a probe can
  pause a frame in. Everything under `appPid` (the caffeinate the soak
  started, whose child is the app), and the WebKit page and GPU processes
  that are the app's, `ownWebKit` (webKitOwner in nativesoakOwn.mjs, which
  asks launchd). Until 54r-1n-s13 it was every WebKit process that was not
  there before the soak, and a browser tab opened during a run was counted
  as the app's: a `heap` on it forgave the soak a pause it had no part in.

  The caffeinate itself is not one: it only holds the Mac awake, a `heap` on
  it suspends nothing that draws, and counting it forgave the page a pause
  no probe caused. It is left out by what its row says it is, so a soak that
  one day starts the app with nothing in front of it still counts the app.

  The names are for a probe aimed by name (`heap ChromaGlassNative`): the
  app's own, passed in because its path may hold a space that a command line
  cannot be split on, and the first word's last part for the rest. A probe's
  own row is never one of ours, whatever its arguments name.
*/
export function ourProcesses(rows, appPid, ownWebKit, appName) {
  const pids = new Set([appPid]);
  for (let grew = true; grew;) {
    grew = false;
    for (const r of rows) if (pids.has(r.ppid) && !pids.has(r.pid)) { pids.add(r.pid); grew = true; }
  }
  const names = new Set(appName ? [appName] : []);
  for (const r of rows) {
    const first = words(r.args)[0] ?? '';
    const tool = basename(first);
    if (PROBE_TOOLS.includes(tool)) { if (r.pid !== appPid) pids.delete(r.pid); continue; }
    if (WEBKIT.test(first) && ownWebKit.has(r.pid)) pids.add(r.pid);
    if (r.pid === appPid && tool === 'caffeinate') { pids.delete(r.pid); continue; }
    if (pids.has(r.pid) && r.pid !== appPid && tool.length >= 3) names.add(tool);
  }
  return { pids, names: [...names] };
}

/*
  Is this word of a probe's command line one of our processes? A number is a
  pid and must be one of ours. Anything else is a name, which the tools match
  as part of an executable's name, so it counts when one of our names holds
  it; three letters at least, or `heap -s a` would be a probe on anything
  with an a in it. A flag is no target, and neither is a path: `heap
  run.memgraph` and `heap /tmp/x.memgraph` read a file and pause nobody.
*/
function aimedAtUs(word, ours) {
  if (word.startsWith('-') || word.includes('/') || /\.memgraph$/i.test(word)) return false;
  if (/^\d+$/.test(word)) return ours.pids.has(Number(word));
  const low = word.toLowerCase();
  return word.length >= 3 && ours.names.some((n) => n.toLowerCase().includes(low));
}

/**
 * The probes running now that are aimed at us. `sudo heap 123` is two rows,
 * sudo's and heap's; only heap's is a probe, so it is counted once. A probe
 * aimed at any other process pauses that process, not the page, and is not
 * counted.
 *
 * A command line that holds a bare number is aimed by pid, and then only its
 * numbers are looked at: `heap 90 -addresses WebKit` is a probe on process
 * 90, and the word after the flag is that flag's value, not a second target
 * (it was first read as one, and a probe on somebody else's process excused
 * the page). The cost is the other way round and errs against forgiving: a
 * probe aimed by name with a numeric flag value (`heap -depth 3 WebContent`,
 * if there is such a flag) is not seen, and its pause FAILs as before.
 */
export function probesSeen(rows, ours) {
  const seen = [];
  for (const r of rows) {
    const w = words(r.args);
    const tool = basename(w[0] ?? '');
    if (!PROBE_TOOLS.includes(tool)) continue;
    const rest = w.slice(1);
    const numbers = rest.filter((x) => /^\d+$/.test(x));
    const target = (numbers.length ? numbers : rest).find((x) => aimedAtUs(x, ours));
    if (target !== undefined) seen.push({ pid: r.pid, tool, target });
  }
  return seen;
}

/*
  The spans, built one look at a time. A look takes a moment (ps runs for
  tens of milliseconds), so it has a start and an end, and the process list
  is from somewhere between the two.

  A span must cover the whole time the probe may have been alive, because
  the pause can come in its first second, before any look saw it. So a span
  opens at the START of the last look that saw no probe (the probe was not
  there then, so it began after), and closes at the END of the first look
  that sees none again (it had gone by then). That is at most one look's
  interval wider than the truth at each end, and a look's interval is held
  to LOOK_SLACK_MS: when the clean look before or after is further than that
  from the look that saw the probe, the span's edge is the seeing look's own.

  `clean` is that last clean look's start. It is forgotten when a look fails:
  after a blind second the last clean look says nothing about when the next
  probe began, and the span then opens only where the probe was first seen.
*/
export const probeState = () => ({ spans: [], open: null, clean: null, polls: 0, blind: 0 });

export function probePoll(state, started, ended, seen) {
  state.polls++;
  if (!seen.length) {
    if (state.open) {
      if (started - state.open.to <= LOOK_SLACK_MS) state.open.to = ended;
      state.spans.push(state.open); state.open = null;
    }
    state.clean = started;
    return state;
  }
  const tools = [...new Set(seen.map((p) => p.tool))];
  const near = state.clean !== null && started - state.clean <= LOOK_SLACK_MS;
  if (!state.open) state.open = { from: near ? state.clean : started, to: ended, tools };
  else {
    state.open.to = ended;
    for (const t of tools) if (!state.open.tools.includes(t)) state.open.tools.push(t);
  }
  return state;
}

/** A look that could not be made. An open span ends where a probe was last really seen. */
export function probeBlind(state) {
  state.blind++;
  if (state.open) { state.spans.push(state.open); state.open = null; }
  state.clean = null;
  return state;
}

/** Every span so far; one still open (a probe seen at the last look) runs to `now`. */
export function probeSpans(state, now) {
  const open = state.open ? [{ ...state.open, to: Math.max(state.open.to, now) }] : [];
  return [...state.spans, ...open];
}

/*
  How much of [a, b] (epoch ms) lay inside a span: the seconds in all, the
  longest single hold, and the tools. Spans that overlap (two probes at once)
  are one hold, counted once.
*/
export function probeHold(spans, a, b) {
  const none = { seconds: 0, longest: 0, tools: [] };
  if (!(Number.isFinite(a) && Number.isFinite(b) && b > a)) return none;
  const cut = (spans ?? [])
    .filter((s) => Number.isFinite(s?.from) && Number.isFinite(s?.to))
    .map((s) => ({ from: Math.max(s.from, a), to: Math.min(s.to, b), tools: s.tools ?? [] }))
    .filter((s) => s.to > s.from)
    .sort((x, y) => x.from - y.from);
  if (!cut.length) return none;
  const holds = [];
  for (const s of cut) {
    const last = holds[holds.length - 1];
    if (last && s.from <= last.to) { last.to = Math.max(last.to, s.to); last.tools.push(...s.tools); } else holds.push({ from: s.from, to: s.to, tools: [...s.tools] });
  }
  const lengths = holds.map((h) => (h.to - h.from) / 1000);
  return { seconds: lengths.reduce((x, y) => x + y, 0), longest: Math.max(...lengths), tools: [...new Set(holds.flatMap((h) => h.tools))] };
}

const stampOf = (hold) => ({ seconds: tenth(hold.seconds), longest: tenth(hold.longest), tools: hold.tools });

/*
  The soak's own minute rows. A row's frames were counted from the row before
  it (or from `start`, the stream's first moment) to its own `at`, so that is
  the window its probe seconds are taken over. Called as each row is written,
  for the note on the minute's line, and again at the verdict with every span
  closed: the look that was in flight when a row was written may have found a
  probe in that row's last second.
*/
export function stampMinutes(minutes, spans, start) {
  let from = start;
  for (const m of minutes) {
    const to = Date.parse(m.at);
    const hold = probeHold(spans, from, to);
    if (hold.seconds > 0) m.probe = stampOf(hold); else delete m.probe;
    if (Number.isFinite(to)) from = to;
  }
  return minutes;
}

/*
  The page's rows. The page answers once, at the end, so its rows are stamped
  then, by the wall clock each row carries (`at`, the page's Date.now() as it
  wrote the row; the page and the soak are on one Mac and one clock). A row
  with no `at` is not stamped: without knowing when it was written there is
  no saying a probe was in it, and the doubt goes against the allowance.

  The seconds are over the row's own minute, and the plate's pace is judged
  on the rest. The stall is placed separately. A minute's stall is one
  number, its longest, and a first version allowed it the longest hold seen in
  the minute, which let a real stall off whenever a probe ran anywhere in the
  same minute and was as long (this file's own test caught it: an eight
  second pause twenty seconds after a six second probe passed). So the page
  now says when the look that measured its longest stall was (`stallAt`, its
  wall clock), the stall is taken to be the `stall` seconds before that, and
  what is stamped is the seconds of that stretch in which a probe was alive.
  The page's watch keeps a stall's start across the turn of a minute, so the
  stretch may begin before the row's window; it is placed by its own time,
  not the window's. The look that measured it was in the row's own minute,
  though (the watch starts each minute's stall from nothing), so a row with
  no `stallAt`, or one from after the row was written or before its minute
  began, gets no stall allowance.

  A `probe` a row arrives with is thrown away first. What the page says about
  probes is not evidence; only what the soak saw is.
*/
export function stampPageRows(rows, spans) {
  let prev = null;
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || typeof r !== 'object') continue;
    delete r.probe;
    if (Number.isFinite(r.at)) {
      const from = Number.isFinite(prev?.at) && prev.at < r.at ? prev.at : r.at - 60_000;
      const hold = probeHold(spans, from, r.at);
      const placed = Number.isFinite(r.stall) && r.stall > 0 && Number.isFinite(r.stallAt) && r.stallAt <= r.at && r.stallAt >= from - 1000;
      const inStall = placed ? probeHold(spans, r.stallAt - r.stall * 1000, r.stallAt) : probeHold([], 0, 0);
      if (hold.seconds > 0 || inStall.seconds > 0) r.probe = { seconds: tenth(hold.seconds), longest: tenth(hold.longest), stall: tenth(inStall.seconds), tools: [...new Set([...hold.tools, ...inStall.tools])].sort() };
    }
    prev = r;
  }
  return rows;
}

const held = (row) => (Number.isFinite(row?.probe?.seconds) && row.probe.seconds > 0 ? Math.min(60, row.probe.seconds) : 0);

/*
  The two frames-a-minute marks. A row with no probe is held to the number it
  always was (nine tenths of the frame rate, a whole minute); a probed row
  owes that pace only for the seconds no probe held. An unread count is short
  in either case.
*/
export function framesShort(minute, fps) {
  const h = held(minute);
  return h > 0 ? !(minute.video >= 0.9 * fps * (60 - h)) : minute.video < 0.9 * fps * 60;
}
export function plateSlow(row, fps) {
  const h = held(row);
  return h > 0 ? !(row.plateFps * 60 >= 0.9 * fps * (60 - h)) : !(row.plateFps >= 0.9 * fps);
}

/*
  The gaps over two seconds in the picture, each with when its next frame
  arrived and how long it was. A gap is the probe's when what is left of it
  outside the spans is no more than the two seconds the mark allows anyway:
  a four second pause wholly inside a probe leaves nothing, and a thirty
  second freeze with a four second probe in it leaves twenty-six and FAILs.
  `over2s` is the listener's count of every such gap; the list is capped, and
  a gap that was counted but not listed is not forgiven.
*/
export function gapsRead(gaps, spans, over2s) {
  const excused = [];
  for (const g of gaps ?? []) {
    const hold = probeHold(spans, g.at - g.ms, g.at);
    if (g.ms / 1000 - hold.seconds <= 2) excused.push({ at: new Date(g.at).toISOString(), ms: g.ms, held: tenth(hold.seconds), tools: hold.tools });
  }
  return { over2s, excused, left: Math.max(0, over2s - excused.length) };
}

/*
  The mark that bounds all of the above, two ways. Of the judged minutes,
  the share a probe held; and the longest single hold anywhere in the run,
  the warm-up and the time after the last minute included, because a freeze
  under one long probe is inside the share and a probe in the warm-up is
  outside the judged minutes altogether (a 35 s freeze under a 40 s probe in
  minute one passed with "none seen"). It is a real pass or a real FAIL in
  every mode (a probe pauses the page with or without the stream). When no
  look ever got an answer the soak excused nothing, so there is nothing to
  bound and the mark passes, saying that it could not look.
*/
export function probeMark(judged, state, gaps, spans) {
  const what = `probes on the app held no more than ${Math.round(PROBE_MAX_SHARE * 100)}% of the judged minutes, and no one hold was over ${PROBE_MAX_HOLD} s`;
  const probed = judged.filter((m) => held(m) > 0);
  const seconds = tenth(probed.reduce((x, m) => x + held(m), 0));
  const share = judged.length ? seconds / (60 * judged.length) : 0;
  const tools = [...new Set(probed.flatMap((m) => m.probe.tools ?? []))];
  const looks = `${state.polls} looks${state.blind ? `, ${state.blind} could not be made` : ''}`;
  if (!state.polls) return [what, true, `no look for a probe got an answer (${state.blind} tried), so none was allowed for and every mark was judged in full`];
  const all = probeHold(spans, -8.64e15, 8.64e15);
  const tooLong = all.longest > PROBE_MAX_HOLD;
  const longest = all.seconds > 0 ? `the longest hold was ${tenth(all.longest)} s${tooLong ? `, over the ${PROBE_MAX_HOLD} s one probe may hold` : ''}` : '';
  if (!probed.length && !(all.seconds > 0)) return [what, true, `none seen in ${looks}`];
  if (!probed.length) return [what, !tooLong, `none in the judged minutes, but ${all.tools.join(', ')} ran outside them (the warm-up, or after the last minute); ${longest}; ${looks}`];
  const why = `${tools.join(', ')} held ${seconds} s of ${judged.length} judged minutes (${(share * 100).toFixed(1)}%), in minute${probed.length === 1 ? '' : 's'} ${probed.slice(0, 12).map((m) => m.minute).join(', ')}${probed.length > 12 ? '…' : ''}; ${longest}; those minutes were judged on the time no probe held${gaps?.excused?.length ? `, and ${gaps.excused.length} gap${gaps.excused.length === 1 ? '' : 's'} in the picture lay inside a hold` : ''}; ${looks}`;
  return [what, share <= PROBE_MAX_SHARE && !tooLong, why];
}

/** What probes.json holds: the spans as times, the stamped minutes, the gaps let off, and how well the soak could look. */
export function probeReport(state, spans, minutes, pageRows, gaps) {
  return {
    tools: PROBE_TOOLS, maxShare: PROBE_MAX_SHARE, maxHoldSeconds: PROBE_MAX_HOLD, looks: state.polls, blind: state.blind,
    spans: spans.map((s) => ({ from: new Date(s.from).toISOString(), to: new Date(s.to).toISOString(), seconds: tenth((s.to - s.from) / 1000), tools: s.tools })),
    minutes: minutes.filter((m) => m.probe).map((m) => ({ minute: m.minute, ...m.probe })),
    pageRows: (Array.isArray(pageRows) ? pageRows : []).filter((r) => r?.probe).map((r) => ({ t: r.t, stall: r.stall ?? null, seconds: r.probe.seconds, longest: r.probe.longest, stallHeld: r.probe.stall, tools: r.probe.tools })),
    gaps: gaps ?? null,
  };
}

/*
  The one part that touches the Mac. `look()` is called once a second from
  the soak's loop and never awaited: ps is run without holding Node's loop
  (the soak's listener is counting frames on it), and a look still out when
  the next second comes is left to finish, not doubled. A ps that fails or
  runs past five seconds is a blind look. Nothing here can throw into the
  soak: a three hour run must not die of its own probe watch.

  `-ww` because the target of a probe is the last word of a long line, and
  ps cuts a line at the terminal's width without it.
*/
export const listProcesses = () => new Promise((resolvePs, rejectPs) => {
  execFile('ps', ['-axwwo', 'pid=,ppid=,args='], { timeout: 5000, maxBuffer: 32 * 1024 * 1024 }, (err, out) => (err ? rejectPs(err) : resolvePs(out)));
});

const listDomain = (pid) => new Promise((resolveList) => {
  execFile('launchctl', ['print', `pid/${pid}`], { timeout: 5000, maxBuffer: 8 * 1024 * 1024 }, (err, out) => resolveList(domainAnswer(err, String(out))));
});

export function probeWatcher({ appPid, appBin = '', ps = listProcesses, domainText = listDomain, clock = Date.now }) {
  const state = probeState();
  const appName = appBin ? basename(appBin) : '';
  const owner = webKitOwner(appPid, domainText);
  let flying = null;
  const look = () => {
    if (flying) return flying;
    const started = clock();
    flying = Promise.resolve()
      .then(ps)
      .then((text) => {
        const rows = psRows(text);
        if (!rows.length) return probeBlind(state);
        // The list is from before launchd is asked whose the pages are, so the look ends here.
        const ended = clock();
        return owner(rows).then((webkit) => {
          const seenWith = (set) => probesSeen(rows, ourProcesses(rows, appPid, set, appName));
          const seen = seenWith(webkit);
          // A probe on a page launchd could not be asked about is a look that
          // could not see, never a clean one.
          if (!seen.length && webkit.unsure.size && seenWith(new Set([...webkit, ...webkit.unsure])).length) return probeBlind(state);
          return probePoll(state, started, ended, seen);
        });
      })
      .catch(() => probeBlind(state))
      .finally(() => { flying = null; });
    return flying;
  };
  return { state, look, settled: () => flying ?? Promise.resolve(), spans: (now = clock()) => probeSpans(state, now) };
}
