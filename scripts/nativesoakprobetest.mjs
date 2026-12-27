/**
 * `npm run nativesoakprobe`: the native soak's watch for memory probes
 * (scripts/nativesoakProbe.mjs, PLAN 54r-1n-e), with known answers.
 *
 * nativesoak.mjs runs on a Mac for hours, so what it does about a `heap` or
 * a `vmmap` on the app is written as functions of rows and times and run
 * here, in Node, against runs made up to hold one known thing each.
 *
 * The danger in an allowance is that it forgives too much, so every case
 * that passes has a twin that must still FAIL: the same pause with no probe
 * seen, a freeze far longer than the probe, a pause in a minute no probe
 * touched, a page row whose time is unknown, a page that stamps itself, a
 * run that is mostly probe, a soak that could not look at all. A watch that
 * forgave everything would fail all of those; one that forgave nothing
 * fails the first half.
 *
 * Parts 1 to 5 run on made-up rows. Part 6 runs the real `ps` on this
 * machine against real processes: a stand-in app and a stand-in `heap` that
 * differ from the real ones only in what they do (nothing), started under
 * those names so that the process list reads as it does on the Mac. It is
 * the one part that proves the look itself (the ps call, the parsing, the
 * aim) and not only the sums. Part 7 reads nativesoak.mjs's source for the
 * calls, which is weaker than running it and says so: the soak's verdict
 * cannot run off a Mac, and the Mac reading is owed in
 * docs/plan/needs/54r-1n-e-mbp.md.
 */
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stallMark, STALL_SECONDS } from './nativesoakPage.mjs';
import { domainAnswer } from './nativesoakOwn.mjs';
import {
  framesShort, gapsRead, listProcesses, ourProcesses, plateSlow, PROBE_MAX_HOLD, PROBE_MAX_SHARE, PROBE_TOOLS, probeBlind, probeHold, probeMark,
  probePoll, probeReport, probesSeen, probeSpans, probeState, probeWatcher, psRows, stampMinutes, stampPageRows,
} from './nativesoakProbe.mjs';

let fails = 0, count = 0;
const check = (what, ok, why) => { count++; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${why ? `: ${why}` : ''}`); if (!ok) fails++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ── 1. Which rows of the process list are a probe on us ────────────────────────────────────────────
/*
  A process list as the Mac prints it. 100 is the caffeinate the soak starts
  and 101 the app under it; 150 and 151 are the WebKit processes the app's
  page brought up (under launchd, pid 1, not under the app); 90 is a browser's
  WebContent that was there before the soak began. The rest are the probes
  and the look-alikes, one row each.
*/
const WK = '/System/Library/Frameworks/WebKit.framework/Versions/A/XPCServices';
const base = [
  '    1     0 /sbin/launchd',
  '   90     1 ' + WK + '/com.apple.WebKit.WebContent.xpc/Contents/MacOS/com.apple.WebKit.WebContent',
  '  100    50 caffeinate -dimsu /opt/cg/mac/.build/release/ChromaGlassNative --check-eval /tmp/q.js',
  '  101   100 /opt/cg/mac/.build/release/ChromaGlassNative --check-eval /tmp/q.js',
  '  150     1 ' + WK + '/com.apple.WebKit.WebContent.xpc/Contents/MacOS/com.apple.WebKit.WebContent',
  '  151     1 ' + WK + '/com.apple.WebKit.GPU.xpc/Contents/MacOS/com.apple.WebKit.GPU',
  '  200    50 node scripts/nativesoak.mjs --minutes 180',
];
const NET = '  152     1 ' + WK + '/com.apple.WebKit.Networking.xpc/Contents/MacOS/com.apple.WebKit.Networking';
// `launchctl print pid/N`'s services block, naming these processes.
const domain = (...pids) => `pid/101 = {\n\tservices = {\n${pids.map((p) => `\t\t ${p}      -  \tcom.apple.WebKit.x\n`).join('')}\t}\n}\n`;
const seenIn = (extra) => {
  const rows = psRows([...base, ...extra].join('\n'));
  return probesSeen(rows, ourProcesses(rows, 100, new Set([150, 151, 152]), 'ChromaGlassNative'));
};
{
  const rows = psRows(base.join('\n') + '\n\nnot a row\n  12 x y\n');
  check('ps: seven rows read, and a line that is not two numbers and a command is left out', rows.length === 7 && rows[3].pid === 101 && rows[3].ppid === 100 && rows[3].args.endsWith('/tmp/q.js'), `${rows.length} rows`);
  const ours = ourProcesses(rows, 100, new Set([150, 151, 152]), 'ChromaGlassNative');
  check('ours: the app under the caffeinate, and its page and GPU processes; not the caffeinate, which draws nothing', same([...ours.pids].sort((a, b) => a - b), [101, 150, 151]), [...ours.pids].join(' '));
  // A soak that starts the app with nothing in front of it: the pid it was given is the app, and stays.
  const bare = psRows(base.filter((l) => !/caffeinate/.test(l)).join('\n'));
  check('ours: an app started with no caffeinate in front is still ours', ourProcesses(bare, 101, new Set([150, 151, 152]), 'ChromaGlassNative').pids.has(101));
  // The Networking process began after the soak too, but it draws no frame.
  const net = psRows([...base, NET].join('\n'));
  check('ours: a WebKit process that does not draw (Networking) is not', !ourProcesses(net, 100, new Set([150, 151, 152]), 'ChromaGlassNative').pids.has(152) && ourProcesses(net, 100, new Set([150, 151, 152]), 'ChromaGlassNative').pids.has(151));
  check('ours: a WebKit process launchd does not list as the app\'s is not', !ours.pids.has(90));

  const aimed = [
    ['heap on the WebContent by pid', ['  300   250 heap 150']],
    ['vmmap with a flag, on the app by pid', ['  300   250 vmmap -summary 101']],
    ['heap by its full path, on the app by name', ['  300   250 /usr/bin/heap ChromaGlassNative']],
    ['heap on the page by part of its name', ['  300   250 heap WebContent']],
    ['heap on the page by its whole name', ['  300   250 heap com.apple.WebKit.WebContent']],
    ['leaks on the GPU process', ['  300   250 leaks 151']],
    ['malloc_history, the pid before its flags', ['  300   250 malloc_history 150 -allBySize']],
    ['heap with a flag that takes a word, then the pid', ['  300   250 heap -addresses all 150']],
    ['heap by pid, with one of our names after a flag', ['  300   250 heap 150 -addresses WebKit']],
  ];
  for (const [what, extra] of aimed) { const seen = seenIn(extra); check(`seen: ${what}`, seen.length === 1 && seen[0].pid === 300, JSON.stringify(seen)); }
  const sudo = seenIn(['  299   250 sudo heap 150', '  300   299 heap 150']);
  check('seen: sudo heap is one probe, heap\'s own row', sudo.length === 1 && sudo[0].pid === 300 && sudo[0].tool === 'heap', JSON.stringify(sudo));
  const two = seenIn(['  300   250 heap 150', '  301   250 vmmap 150']);
  check('seen: a heap and a vmmap at once are two', two.length === 2 && same(two.map((p) => p.tool), ['heap', 'vmmap']));

  const notAimed = [
    ['heap on a browser\'s WebContent that was there before', ['  300   250 heap 90']],
    ['heap on some other pid', ['  300   250 heap 4242']],
    ['heap on the caffeinate the soak started, which draws nothing', ['  300   250 heap 100']],
    ['heap on the Networking process by pid', [NET, '  300   250 heap 152']],
    ['heap on the Networking process by name', [NET, '  300   250 heap com.apple.WebKit.Networking']],
    ['heap on somebody else\'s pid, with one of our names as a flag\'s value', ['  300   250 heap 90 -addresses WebKit']],
    ['heap on somebody else\'s pid, then our app\'s name', ['  300   250 heap 4242 ChromaGlassNative']],
    ['heap on another app by name', ['  300   250 heap Safari']],
    ['heap reading a memgraph file by path', ['  300   250 heap /tmp/soak/webcontent.memgraph']],
    ['heap reading a memgraph file in this folder', ['  300   250 heap WebContent.memgraph']],
    ['heap with only a flag and a short word', ['  300   250 heap -s a']],
    ['a tool that is not a probe, on the page', ['  300   250 footprint 150']],
    ['a name that only begins like a probe', ['  300   250 heapq 150']],
    ['a script named after a probe', ['  300   250 node scratch/heap.mjs 150']],
    ['a probe\'s name as an argument to something else', ['  300   250 grep heap 150']],
    ['no probe at all', []],
  ];
  for (const [what, extra] of notAimed) { const seen = seenIn(extra); check(`not seen: ${what}`, seen.length === 0, JSON.stringify(seen)); }

  // A probe row names WebKit in its arguments; if it were taken for a WebKit process it would become one of ours, and then a second probe aimed at the first probe's pid would count.
  const r2 = psRows([...base, '  300   250 heap com.apple.WebKit.WebContent', '  301   250 vmmap 300'].join('\n'));
  const o2 = ourProcesses(r2, 100, new Set([150, 151, 152]), 'ChromaGlassNative');
  check('ours: a probe that names the page is not itself one of our processes', !o2.pids.has(300) && same(probesSeen(r2, o2).map((p) => p.pid), [300]));
  const gone = psRows(['    1     0 /sbin/launchd', '  300   250 heap 4242'].join('\n'));
  check('ours: with the app gone from the list, nothing else becomes ours', probesSeen(gone, ourProcesses(gone, 100, new Set(), 'ChromaGlassNative')).length === 0);
}

// ── 1b. Whose page a probe is on (54r-1n-s13) ────────────────────────────────────────────────────
/*
  The watcher end to end with a made list: a browser's page process (400)
  that began after the soak, beside the app's (150). Before, "began after the
  soak" made 400 the soak's, and a heap on it forgave the soak its seconds.
*/
{
  const theirs = '  400     1 /System/Library/Frameworks/WebKit.framework/Versions/A/XPCServices/com.apple.WebKit.WebContent.xpc/Contents/MacOS/com.apple.WebKit.WebContent';
  const look = async (probeRow) => {
    const w = probeWatcher({ appPid: 100, appBin: '/opt/cg/mac/.build/release/ChromaGlassNative', ps: async () => [...base, theirs, probeRow].join('\n'), domainText: async (pid) => (pid === 101 ? domain(150, 151) : domain()), clock: () => 1000 });
    await w.look();
    return w.state.open;
  };
  const other = await look('  300   250 heap 400'), mine = await look('  300   250 heap 150');
  check('watcher: a heap on another app\'s page process is not seen', !other, JSON.stringify(other));
  check('watcher: a heap on the app\'s own page process is', !!mine && same(mine.tools, ['heap']), JSON.stringify(mine));
  // launchd could not be asked: a probe on a page nobody can place is a look that could not see.
  const w = probeWatcher({ appPid: 100, appBin: '/opt/cg/mac/.build/release/ChromaGlassNative', ps: async () => [...base, '  300   250 heap 150'].join('\n'), domainText: async () => null, clock: () => 1000 });
  await w.look();
  check('watcher: a heap on a page launchd could not be asked about is a blind look, not a clean one', w.state.blind === 1 && w.state.polls === 0, `${w.state.blind} blind, ${w.state.polls} clean or seen`);
  check('launchctl: a process with no domain of its own (exit 125) has answered; any other failure has not', domainAnswer({ code: 125 }, '') === '' && domainAnswer({ code: 1 }, '') === null && domainAnswer({ killed: true }, '') === null && domainAnswer(null, 'x') === 'x');
}

// ── 2. Looks into spans ──────────────────────────────────────────────────────────────────────────
{
  const heap = [{ pid: 300, tool: 'heap', target: '150' }], vmmap = [{ pid: 301, tool: 'vmmap', target: '150' }];
  // Clean at 0, seen at 1 s and 2 s, clean at 3 s; each look takes 50 ms. The probe may have begun any time after the clean look began and ended any time before the next clean look ended.
  let st = probeState();
  probePoll(st, 0, 50, []); probePoll(st, 1000, 1050, heap); probePoll(st, 2000, 2050, vmmap); probePoll(st, 3000, 3050, []);
  check('spans: one span, from the start of the last clean look to the end of the next clean one', st.spans.length === 1 && st.spans[0].from === 0 && st.spans[0].to === 3050 && !st.open, JSON.stringify(st.spans));
  check('spans: it names both tools seen in it', same(st.spans[0].tools, ['heap', 'vmmap']));
  check('spans: clean looks alone make none', (() => { const s = probeState(); for (let t = 0; t < 10_000; t += 1000) probePoll(s, t, t + 50, []); return s.spans.length === 0 && !s.open && s.polls === 10; })());

  // A probe seen at the very first look: nothing says when it began, so the span opens where it was seen.
  st = probeState(); probePoll(st, 5000, 5050, heap);
  check('spans: a probe seen at the first look opens the span there, and it runs to now while open', same(probeSpans(st, 9000).map((s) => [s.from, s.to]), [[5000, 9000]]) && st.spans.length === 0);

  // A look that fails closes the span where a probe was last seen, and the next span does not reach back over the blind time.
  st = probeState();
  probePoll(st, 0, 50, []); probePoll(st, 1000, 1050, heap); probeBlind(st); probeBlind(st); probePoll(st, 4000, 4050, heap); probePoll(st, 5000, 5050, []);
  const total = probeHold(st.spans, -1e6, 1e6).seconds;
  check('spans: a blind look never widens one', same(st.spans.map((s) => [s.from, s.to]), [[0, 1050], [4000, 5050]]) && Math.abs(total - 2.1) < 1e-9 && st.blind === 2, `${JSON.stringify(st.spans.map((s) => [s.from, s.to]))}, ${total} s`);
  // Looks that came late. The clean look before was 41 s earlier: it says nothing about these 41 s, and the span opens where the probe was seen. The clean look after is 30 s later: the span ends where the probe was last seen.
  st = probeState();
  probePoll(st, 0, 50, []); probePoll(st, 41_000, 41_050, heap); probePoll(st, 71_000, 71_050, []);
  check('spans: a look 41 s after the last clean one opens the span at itself, and a clean look 30 s later does not stretch it', same(st.spans.map((s) => [s.from, s.to]), [[41_000, 41_050]]), JSON.stringify(st.spans.map((s) => [s.from, s.to])));
  // The edge of the slack: three seconds between looks still bounds the span both ways, a millisecond more does not.
  st = probeState(); probePoll(st, 0, 50, []); probePoll(st, 3000, 3050, heap); probePoll(st, 6050, 6100, []);
  const wide = probeState(); probePoll(wide, 0, 50, []); probePoll(wide, 3001, 3051, heap); probePoll(wide, 6052, 6102, []);
  check('spans: looks three seconds apart bound a span, a millisecond more and its edges are the look that saw it', same(st.spans.map((s) => [s.from, s.to]), [[0, 6100]]) && same(wide.spans.map((s) => [s.from, s.to]), [[3001, 3051]]), `${JSON.stringify(st.spans.map((s) => [s.from, s.to]))} ${JSON.stringify(wide.spans.map((s) => [s.from, s.to]))}`);
  // A probe seen at every look stays one span however long, and a late look in the middle of it does not cut it.
  st = probeState(); probePoll(st, 0, 50, []); probePoll(st, 1000, 1050, heap); probePoll(st, 9000, 9050, heap); probePoll(st, 10_000, 10_050, []);
  check('spans: a probe seen on both sides of a late look is one span', same(st.spans.map((s) => [s.from, s.to]), [[0, 10_050]]), JSON.stringify(st.spans.map((s) => [s.from, s.to])));
  st = probeState(); probeBlind(st); probeBlind(st); probeBlind(st);
  check('spans: a soak that could never look has none', st.spans.length === 0 && probeSpans(st, 1e9).length === 0 && st.polls === 0 && st.blind === 3);

  const spans = [{ from: 1000, to: 5000, tools: ['heap'] }, { from: 3000, to: 7000, tools: ['vmmap'] }, { from: 20_000, to: 21_000, tools: ['heap'] }];
  const h = probeHold(spans, 0, 60_000);
  check('hold: two probes at once are one hold, counted once', h.seconds === 7 && h.longest === 6 && same(h.tools, ['heap', 'vmmap']), JSON.stringify(h));
  const cut = probeHold(spans, 4000, 20_500);
  check('hold: only the part inside the window counts', cut.seconds === 3.5 && cut.longest === 3, JSON.stringify(cut));
  check('hold: no window, no hold', probeHold(spans, NaN, 5000).seconds === 0 && probeHold(spans, 5000, 5000).seconds === 0 && probeHold(spans, 9000, 2000).seconds === 0 && probeHold(null, 0, 1e6).seconds === 0);
}

// ── 3. A soak with a probe in it ───────────────────────────────────────────────────────────────────
/*
  A made-up soak at 30 frames a second, twenty minutes, the first a warm-up.
  The host's minute m ends at T0 + m minutes; the page's rows are written five
  seconds later than the host's (the page starts its clock at its own
  moment). `lost[m]` is the seconds of minute m in which the page drew
  nothing: the host got no frames for them, the plate's count stood still,
  the page's watch reports the stall, and the stream's clock has a gap that
  long. `judge` then reads the run exactly as nativesoak.mjs's verdict does,
  with the same calls (part 7 holds the soak to those calls).
*/
const T0 = Date.UTC(2026, 11, 23, 22, 10, 0), FPS = 30, WARMUP = 1, MIN = 60_000, PAGE_LATE = 5000;
function soak({ minutes = 20, lost = {}, pauseAt = {} } = {}) {
  const host = [], page = [], gaps = [];
  for (let m = 1; m <= minutes; m++) {
    const l = lost[m] ?? 0;
    host.push({ minute: m, at: new Date(T0 + m * MIN).toISOString(), video: FPS * (60 - l) });
    // The pause began `pauseAt[m]` seconds into the minute (thirty by default). The frame that ends the gap lands when the pause ends, and the page's watch measures its stall at its first look after, a tenth of a second on.
    const end = T0 + (m - 1) * MIN + ((pauseAt[m] ?? 30) + l) * 1000;
    page.push({ t: m * 60, at: T0 + PAGE_LATE + m * MIN, stallAt: l ? end + 100 : T0 + PAGE_LATE + m * MIN - 20_000, plateFps: Math.round((FPS * (60 - l)) / 6) / 10, stall: l || 0.034, heard: { reads: 120, moved: 110, peak: 0.4, deaf: 0 } });
    if (l > 2) gaps.push({ at: end, ms: l * 1000 });
  }
  return { host, page, gaps };
}
const pauseSpan = (m, startS, lifeS, tools = ['heap']) => ({ from: T0 + (m - 1) * MIN + startS * 1000, to: T0 + (m - 1) * MIN + (startS + lifeS) * 1000, tools });
function judge(run, spans, state = { ...probeState(), polls: 1200 }) {
  stampMinutes(run.host, spans, T0);
  stampPageRows(run.page, spans);
  const judged = run.host.filter((m) => m.minute > WARMUP);
  const short = judged.filter((m) => framesShort(m, FPS));
  const pageRows = run.page.filter((r) => r.t > WARMUP * 60);
  const slow = pageRows.filter((r) => plateSlow(r, FPS));
  const gap = gapsRead(run.gaps, spans, run.gaps.length);
  const stall = stallMark(run.page, WARMUP);
  const mark = probeMark(judged, state, gap, spans);
  return { short: short.map((m) => m.minute), slow: slow.map((r) => r.t / 60), gapsLeft: gap.left, stall: stall.ok, mark, gap, stallWhy: stall.why, pass: !short.length && !slow.length && gap.left === 0 && stall.ok && mark[1] === true };
}
const says = (v) => `short ${JSON.stringify(v.short)}, slow ${JSON.stringify(v.slow)}, gaps left ${v.gapsLeft}, stall ${v.stall}, probes ${v.mark[1]} (${v.mark[2]})`;

{
  let run = soak(), v = judge(run, []);
  check('soak: a clean run passes, no row is stamped, and the mark says none was seen', v.pass && run.host.every((m) => !('probe' in m)) && run.page.every((r) => !('probe' in r)) && /none seen in 1200 looks/.test(v.mark[2]), says(v));

  // The fault: an eight second hold in minute 5 (the probe's pause and the stream finding its feet again). The control first: nobody saw a probe.
  run = soak({ lost: { 5: 8 } }); v = judge(run, []);
  check('control: an 8 s pause with no probe seen FAILs frames, plate, gap and stall, as it always did', same(v.short, [5]) && same(v.slow, [5]) && v.gapsLeft === 1 && v.stall === false && v.mark[1] === true && !v.pass, says(v));

  // The same pause, and the soak saw a heap alive from two seconds before it to two after (twelve seconds).
  run = soak({ lost: { 5: 8 } }); v = judge(run, [pauseSpan(5, 28, 12)]);
  check('probe: the same pause inside a heap the soak saw passes all four', v.pass && v.gap.excused.length === 1, says(v));
  check('probe: minute 5 is stamped with its seconds and tool, and no other minute is', same(run.host.filter((m) => m.probe).map((m) => [m.minute, m.probe.seconds, m.probe.longest, m.probe.tools]), [[5, 12, 12, ['heap']]]) && same(run.page.filter((r) => r.probe).map((r) => [r.t, r.probe.seconds]), [[300, 12]]), JSON.stringify(run.host.filter((m) => m.probe)));
  check('probe: the mark names the minute and the share, and the stall mark says a minute was allowed', /heap held 12 s of 19 judged minutes \(1\.1%\), in minute 5;/.test(v.mark[2]) && /1 gap in the picture lay inside a hold/.test(v.mark[2]) && /1 minute over 2 s lay inside a memory probe's hold/.test(v.stallWhy), `${v.mark[2]} | ${v.stallWhy}`);

  // The readings of 2026-12-23: probes at minutes 75, 90 and 178 of 180.
  run = soak({ minutes: 180, lost: { 75: 8, 90: 7, 178: 9 } });
  const before = judge(soak({ minutes: 180, lost: { 75: 8, 90: 7, 178: 9 } }), []);
  v = judge(run, [pauseSpan(75, 27, 13, ['heap']), pauseSpan(90, 28, 11, ['vmmap']), pauseSpan(178, 26, 14, ['heap'])]);
  check('probe: the three probed minutes of the 2026-12-23 soak FAIL unseen and pass seen', same(before.short, [75, 90, 178]) && before.gapsLeft === 3 && !before.pass && v.pass && /heap, vmmap held 38 s of 179 judged minutes \(0\.4%\), in minutes 75, 90, 178;/.test(v.mark[2]), `${says(before)} | ${says(v)}`);

  // A freeze of thirty seconds with a four second probe in it is the app's.
  run = soak({ lost: { 5: 30 }, pauseAt: { 5: 20 } }); v = judge(run, [pauseSpan(5, 30, 4)]);
  check('still FAILs: a 30 s freeze with a 4 s probe in it, on all four', same(v.short, [5]) && same(v.slow, [5]) && v.gapsLeft === 1 && v.stall === false && !v.pass, says(v));

  // A probe in minute 5 does nothing for a pause in minute 9.
  run = soak({ lost: { 5: 8, 9: 8 } }); v = judge(run, [pauseSpan(5, 28, 12)]);
  check('still FAILs: a pause in a minute no probe touched', same(v.short, [9]) && same(v.slow, [9]) && v.gapsLeft === 1 && v.stall === false && !v.pass, says(v));

  // A probe that ended fourteen seconds before the pause began. The minute's frames owe a little less (six seconds of it were the probe's), but the pause was not the probe's: the gap and the stall stand. This is the case that showed a stall cannot be allowed by the minute's longest hold alone: it has to be placed.
  run = soak({ lost: { 5: 8 } }); v = judge(run, [pauseSpan(5, 10, 6)]);
  check('still FAILs: a pause in the same minute as a probe but after it, on the gap and the stall', v.gapsLeft === 1 && v.stall === false && !v.pass && run.page[4].probe.seconds === 6 && run.page[4].probe.stall === 0, `${says(v)}; row ${JSON.stringify(run.page[4].probe)}`);
  // The same with a probe longer than the pause, elsewhere in the minute.
  run = soak({ lost: { 5: 8 } }); v = judge(run, [pauseSpan(5, 2, 20)]);
  check('still FAILs: and a longer probe elsewhere in the minute lends the pause nothing', v.gapsLeft === 1 && v.stall === false && !v.pass, says(v));

  // A probed minute still owes its pace for the seconds that were its own: a probe twelve seconds long and twenty seconds lost.
  run = soak({ lost: { 5: 20 } }); v = judge(run, [pauseSpan(5, 28, 12)]);
  check('still FAILs: a minute that lost 20 s with a 12 s probe in it', same(v.short, [5]) && same(v.slow, [5]) && v.gapsLeft === 1 && v.stall === false, says(v));

  // The bar itself, un-probed: 0.9 x 30 x 60 = 1620 frames, 27 fps, 2 s.
  check('unchanged: an un-probed minute is held to the old numbers exactly', !framesShort({ video: 1620 }, 30) && framesShort({ video: 1619 }, 30) && !plateSlow({ plateFps: 27 }, 30) && plateSlow({ plateFps: 26.9 }, 30) && plateSlow({}, 30) && !framesShort({ video: 1620, probe: { seconds: 0 } }, 30) && framesShort({ video: 1619, probe: { seconds: 0 } }, 30) && framesShort({ video: 1619, probe: {} }, 30));
  check('probed: 12 s held leaves 48 s owed (1296 frames, 21.6 fps), and an unread count is short', !framesShort({ video: 1296, probe: { seconds: 12 } }, 30) && framesShort({ video: 1295, probe: { seconds: 12 } }, 30) && !plateSlow({ plateFps: 21.6, probe: { seconds: 12 } }, 30) && plateSlow({ plateFps: 21.5, probe: { seconds: 12 } }, 30) && framesShort({ probe: { seconds: 12 } }, 30) && plateSlow({ probe: { seconds: 12 } }, 30));
}

// ── 4. The cap, and a soak that could not look ───────────────────────────────────────────────────────
{
  // Nineteen judged minutes are 1140 s; a twentieth is 57 s. Probes in five minutes, eleven seconds each (55 s), then twelve each (60 s).
  const five = (life) => [3, 6, 9, 12, 15].map((m) => pauseSpan(m, 28, life));
  let v = judge(soak({ lost: { 3: 8, 6: 8, 9: 8, 12: 8, 15: 8 } }), five(11));
  check(`cap: probes holding 55 s of 1140 (4.8%) pass`, v.pass && v.mark[1] === true && /\(4\.8%\)/.test(v.mark[2]), says(v));
  v = judge(soak({ lost: { 3: 8, 6: 8, 9: 8, 12: 8, 15: 8 } }), five(12));
  check(`cap: probes holding 60 s of 1140 (5.3%) FAIL the run on the probe mark alone`, v.mark[1] === false && !v.pass && !v.short.length && !v.slow.length && v.gapsLeft === 0 && v.stall, says(v));
  check('cap: the bar is a twentieth, and the mark is a real false, never a null', PROBE_MAX_SHARE === 0.05 && v.mark[1] === false && /no more than 5%/.test(v.mark[0]));
  // A probe that never ends: every minute passes its own marks (nothing is owed), and the cap is all that stands.
  v = judge(soak({ lost: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, 60])) }), [{ from: T0, to: T0 + 20 * MIN, tools: ['heap'] }]);
  check('cap: a run that was all probe FAILs', v.mark[1] === false && !v.pass && /\(100\.0%\)/.test(v.mark[2]), says(v));
  // A probe in the warm-up minute is outside the judged minutes and is not counted against the cap.
  v = judge(soak(), [pauseSpan(1, 10, 20)]);
  check('cap: a probe in the warm-up is not held against the judged minutes, and the mark says it ran', v.pass && /none in the judged minutes, but heap ran outside them .*the longest hold was 20 s; 1200 looks/.test(v.mark[2]), says(v));

  // One hold. The share bounds the sum, not any one probe: a single heap alive 510 s of 180 minutes is 4.7%, and a freeze of 500 s under it passed every other mark.
  const long = { from: T0 + 99 * MIN + 5000, to: T0 + 99 * MIN + 515_000, tools: ['heap'] };
  const lostLong = { 100: 50, 101: 60, 102: 60, 103: 60, 104: 60, 105: 60, 106: 60, 107: 60, 108: 30 };
  v = judge(soak({ minutes: 180, lost: lostLong, pauseAt: { 100: 10, 101: 0, 102: 0, 103: 0, 104: 0, 105: 0, 106: 0, 107: 0, 108: 0 } }), [long]);
  check('hold: one heap alive 510 s of 180 minutes (4.7%) FAILs on the probe mark, the only mark left to see the freeze under it', v.mark[1] === false && !v.pass && /\(4\.7%\)/.test(v.mark[2]) && /the longest hold was 510 s, over the 20 s one probe may hold/.test(v.mark[2]), says(v));
  v = judge(soak({ lost: { 5: 8 } }), [pauseSpan(5, 25, 20)]);
  const over = judge(soak({ lost: { 5: 8 } }), [pauseSpan(5, 25, 20.1)]);
  check('hold: the bar is twenty seconds: a hold of 20 s passes and one of 20.1 s FAILs', PROBE_MAX_HOLD === 20 && v.pass && over.mark[1] === false && !over.pass && /no one hold was over 20 s/.test(over.mark[0]), `${says(v)} | ${says(over)}`);
  // Two probes back to back are one hold: eleven seconds each, touching, is twenty-two.
  v = judge(soak({ lost: { 5: 8 } }), [pauseSpan(5, 20, 11, ['heap']), pauseSpan(5, 31, 11, ['vmmap'])]);
  check('hold: two probes that touch are one hold, and 22 s of it FAILs', v.mark[1] === false && /the longest hold was 22 s/.test(v.mark[2]), says(v));
  // The warm-up is outside the judged minutes and so outside the share: a 35 s freeze under a 40 s probe in minute one passed with "none seen".
  v = judge(soak({ lost: { 1: 35 }, pauseAt: { 1: 12 } }), [pauseSpan(1, 10, 40)]);
  check('hold: a 40 s probe in the warm-up FAILs the probe mark though no judged minute was touched', v.mark[1] === false && !v.pass && !v.short.length && /none in the judged minutes, but heap ran outside them/.test(v.mark[2]) && /the longest hold was 40 s, over the 20 s/.test(v.mark[2]), says(v));
  // And one after the last judged minute.
  v = judge(soak(), [{ from: T0 + 20 * MIN + 1000, to: T0 + 20 * MIN + 31_000, tools: ['vmmap'] }]);
  check('hold: nor may one after the last minute be long', v.mark[1] === false && /vmmap ran outside them/.test(v.mark[2]), says(v));
  // A soak that never looked has nothing to bound, whatever spans it is handed.
  check('hold: with no look answered there is no span to be long', probeMark([], { ...probeState(), blind: 9 }, null, [])[1] === true && probeMark([], { ...probeState(), polls: 9 }, null, undefined)[1] === true);

  // The soak that could not look: every ps failed. It has no spans, so the pause FAILs as before, and the mark says why it has nothing to bound.
  const st = probeState(); for (let i = 0; i < 1200; i++) probeBlind(st);
  v = judge(soak({ lost: { 5: 8 } }), probeSpans(st, T0 + 20 * MIN), st);
  check('blind: a soak whose every look failed excuses nothing and says so', same(v.short, [5]) && v.gapsLeft === 1 && v.stall === false && v.mark[1] === true && /no look for a probe got an answer \(1200 tried\)/.test(v.mark[2]), says(v));
  const some = { ...probeState(), polls: 900, blind: 300 };
  check('blind: looks that failed are counted in the mark', /900 looks, 300 could not be made/.test(judge(soak(), [], some).mark[2]));
}

// ── 5. The page's rows and the gap list cannot talk their way in ─────────────────────────────────────
{
  // A page row that does not say when it was written.
  let run = soak({ lost: { 5: 8 } }); delete run.page[4].at;
  let v = judge(run, [pauseSpan(5, 28, 12)]);
  check('page: a row with no time is not stamped, and FAILs plate and stall though the host\'s minute passes', !run.page[4].probe && !v.short.length && same(v.slow, [5]) && v.stall === false, says(v));
  // A row that does not say when its stall was measured: the minute's pace is allowed for, the stall is not. And one that says a time outside its own minute.
  run = soak({ lost: { 5: 8 } }); delete run.page[4].stallAt; v = judge(run, [pauseSpan(5, 28, 12)]);
  check('page: a row that does not say when its stall was gets no stall allowance', !v.slow.length && v.stall === false && run.page[4].probe.stall === 0, says(v));
  for (const [what, shift] of [['after the row was written', 60_000], ['before the row\'s minute', -60_000]]) {
    run = soak({ lost: { 5: 8 } }); run.page[4].stallAt += shift; v = judge(run, [{ from: T0, to: T0 + 20 * MIN, tools: ['heap'] }], { ...probeState(), polls: 1200 });
    check(`page: nor does one whose stall is timed ${what}, even under a probe that never ended`, v.stall === false && run.page[4].probe.stall === 0, says(v));
  }
  run = soak({ lost: { 5: 8 } }); run.page[4].probe = { seconds: 0, longest: 0, stall: 60, tools: [] }; v = judge(run, []);
  check('page: a stall allowance the page wrote itself is thrown away', !('probe' in run.page[4]) && v.stall === false, says(v));
  // The host's minute is stamped as it is written, with a span still open and running to now, and again at the verdict with every span closed. A stamp from the first pass must not outlive the span that made it: here the open span ran 12 s into minute 5 as the row was written, and the look after closed it where the probe was last seen, before the minute began.
  run = soak({ lost: { 5: 8 } });
  stampMinutes(run.host, [{ from: T0 + 4 * MIN + 28_000, to: T0 + 4 * MIN + 40_000, tools: ['heap'] }], T0);
  const first = run.host[4].probe?.seconds;
  stampMinutes(run.host, [{ from: T0 + 3 * MIN + 50_000, to: T0 + 3 * MIN + 51_000, tools: ['heap'] }], T0);
  v = judge(run, [{ from: T0 + 3 * MIN + 50_000, to: T0 + 3 * MIN + 51_000, tools: ['heap'] }]);
  check('stamp: a minute stamped while a span was open loses the stamp when the span turns out to have ended before it', first === 12 && !('probe' in run.host[4]) && run.host[3].probe.seconds === 1 && same(v.short, [5]) && v.gapsLeft === 1, `first ${first}, then ${JSON.stringify(run.host[4].probe)}; ${says(v)}`);
  // A page that stamps itself.
  run = soak({ lost: { 5: 8 } }); run.page[4].probe = { seconds: 60, longest: 60, tools: ['heap'] };
  v = judge(run, []);
  check('page: a probe stamp the page wrote itself is thrown away', !('probe' in run.page[4]) && same(v.slow, [5]) && v.stall === false, says(v));
  run = soak({ lost: { 5: 8 } }); run.page[4].at = 'soon'; run.page[4].probe = { seconds: 60, longest: 60 };
  v = judge(run, [pauseSpan(5, 28, 12)]);
  check('page: so is one on a row whose time is not a number', !('probe' in run.page[4]) && same(v.slow, [5]) && v.stall === false, says(v));
  check('page: no rows, or rows that are not a list, are left alone', stampPageRows(undefined, []) === undefined && stampPageRows(7, []) === 7 && same(stampPageRows([null, 3], [pauseSpan(1, 0, 60)]), [null, 3]));

  /*
    A stall across the turn of a minute. The page's watch keeps the stall's
    start, so a hold from 4:53 to 5:00.5 by the page's clock is seven seconds
    in row 5 and seven and a half, whole, in row 6, though only half a second
    of it lay in row 6's minute. The probe was alive from 4:51 to 5:02.
  */
  const rowAt = (m) => T0 + PAGE_LATE + m * MIN;
  const cross = () => { const r = soak(); r.page[4].stall = 7; r.page[4].stallAt = rowAt(5) - 100; r.page[5].stall = 7.5; r.page[5].stallAt = rowAt(5) + 500; return r; };
  const life = [{ from: rowAt(5) - 9000, to: rowAt(5) + 2000, tools: ['vmmap'] }];
  run = cross(); stampPageRows(run.page, life);
  check('page: a stall that began in the minute before is placed by its own time, and allowed in both rows', stallMark(run.page, WARMUP).ok && run.page[4].probe.stall === 7 && run.page[5].probe.seconds === 2 && run.page[5].probe.stall === 7.5, `${stallMark(run.page, WARMUP).why}; row 5 ${JSON.stringify(run.page[4].probe)}, row 6 ${JSON.stringify(run.page[5].probe)}`);
  run = cross(); stampPageRows(run.page, []);
  check('control: the same stall with no probe FAILs both rows', !stallMark(run.page, WARMUP).ok && /2 of 19 minutes/.test(stallMark(run.page, WARMUP).why), stallMark(run.page, WARMUP).why);
  // A probe that ended twenty seconds before the minute began lends a stall in it nothing.
  run = soak(); run.page[5].stall = 5; run.page[5].stallAt = rowAt(5) + 10_000; stampPageRows(run.page, [{ from: rowAt(5) - 30_000, to: rowAt(5) - 20_000, tools: ['heap'] }]);
  check('still FAILs: a 5 s stall in the minute after a probe that had already ended', !stallMark(run.page, WARMUP).ok && !run.page[5].probe, stallMark(run.page, WARMUP).why);
  check(`the stall bar itself is still ${STALL_SECONDS} s`, STALL_SECONDS === 2);

  // The gaps. Three over two seconds were counted; the list holds two of them (it is capped); one of the two lay inside a probe.
  const at = T0 + 5 * MIN;
  const g = gapsRead([{ at, ms: 8000 }, { at: at + 5 * MIN, ms: 8000 }], [{ from: at - 10_000, to: at + 1000, tools: ['heap'] }], 3);
  check('gaps: only a gap that is listed and lies inside a hold is let off', g.left === 2 && g.excused.length === 1 && g.excused[0].ms === 8000 && g.excused[0].held === 8, JSON.stringify(g));
  const part = gapsRead([{ at, ms: 8000 }], [{ from: at - 5000, to: at - 1000, tools: ['heap'] }], 1);
  check('gaps: an 8 s gap with 4 s of probe in it leaves 4 s, and stands', part.left === 1 && part.excused.length === 0);
  const edge = gapsRead([{ at, ms: 8000 }], [{ from: at - 7000, to: at - 1000, tools: ['heap'] }], 1);
  check('gaps: with 6 s of probe in it, the 2 s left is what the mark allows anyway', edge.left === 0 && edge.excused.length === 1);
  check('gaps: none listed, none let off, whatever the spans', gapsRead([], [{ from: 0, to: 1e15, tools: ['heap'] }], 4).left === 4 && gapsRead(undefined, undefined, 2).left === 2);

  // What probes.json holds.
  run = soak({ lost: { 5: 8 } }); const spans = [pauseSpan(5, 28, 12)]; v = judge(run, spans);
  const rep = probeReport({ ...probeState(), polls: 1200 }, spans, run.host, run.page, v.gap);
  check('probes.json: the span as times, the stamped minute, the page row and the gap let off', rep.spans.length === 1 && rep.spans[0].seconds === 12 && rep.spans[0].from === new Date(spans[0].from).toISOString() && same(rep.minutes.map((m) => m.minute), [5]) && same(rep.pageRows.map((r) => [r.t, r.stall, r.stallHeld]), [[300, 8, 8]]) && rep.gaps.excused.length === 1 && rep.looks === 1200 && same(rep.tools, PROBE_TOOLS), JSON.stringify(rep).slice(0, 200));
}

// ── 6. The real ps, real processes ────────────────────────────────────────────────────────────────
/*
  Node can start a process under any name (argv0), and the name is what the
  process list shows. So: a stand-in app that does nothing for a minute, and
  three more that do the same, one named `heap` with the app's pid as its
  argument (the probe), one named `heap` with this test's own pid (a probe on
  somebody else), and one named `heapq` with the app's pid (not a probe).
  The watcher is the soak's own, with the real `ps`; the only thing passed in
  is a wrapper that keeps the last list, so that "not seen" can be told from
  "not there yet". Only processes started here are stopped, by their handles.

  The stand-in's name carries this process's number. `ps` lists the whole
  machine, and a probe aimed by name is aimed at every app of that name, so two
  copies of this test on one Mac each saw the other's `vmmap soak-standin` as a
  probe on their own app (4 lines red in one copy and 1 in the other, once;
  PLAN.md 50h-30). The rule was right and the test was not alone. A word after
  the number ends it, or 123's probe would also be aimed at 1234's app. The
  other copy is now played here, from the start: its probe must not be seen.
*/
{
  const appIs = (pid) => `cg-soak-played-${pid}-app`, partOf = (pid) => `soak-played-${pid}-`;
  const APP = appIs(process.pid);
  const idle = ['-e', 'setTimeout(()=>{},60000)'];
  const started = [];
  const start = (argv0, ...args) => { const p = spawn(process.execPath, [...idle, ...args], { argv0, stdio: 'ignore' }); started.push(p); return p; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let last = '';
  const ps = async () => (last = await listProcesses());
  const listed = (p, name) => psRows(last).some((r) => r.pid === p.pid && r.args.split(/\s+/)[0] === name);
  try {
    const app = start(APP);
    const child = start('cg-soak-child');
    // Another copy's app and its probe by name; its number starts with ours.
    const other = Number(`${process.pid}7`);
    const theirApp = start(appIs(other)), theirProbe = start('vmmap', partOf(other));
    const w = probeWatcher({ appPid: app.pid, appBin: `/opt/cg/${APP}`, ps });
    for (let i = 0; i < 50 && !(listed(app, APP) && listed(child, 'cg-soak-child') && listed(theirApp, appIs(other)) && listed(theirProbe, 'vmmap')); i++) { await w.look(); await sleep(100); }
    check('live: ps answers here and lists the stand-in app under its name', listed(app, APP) && w.state.polls > 0 && w.state.blind === 0, `${w.state.polls} looks, ${w.state.blind} blind, ${psRows(last).length} rows`);
    check('live: with no probe on it, none is seen, though another copy of this test has one on its own app', listed(theirApp, appIs(other)) && listed(theirProbe, 'vmmap') && w.state.spans.length === 0 && !w.state.open, JSON.stringify(w.spans()));

    const tClean = Date.now();
    await w.look();
    const elsewhere = start('heap', String(process.pid));
    const notProbe = start('heapq', String(app.pid));
    for (let i = 0; i < 50 && !(listed(elsewhere, 'heap') && listed(notProbe, 'heapq')); i++) { await w.look(); await sleep(100); }
    check('live: a heap aimed at another process, and a heapq aimed at the app, are both listed and neither is seen as a probe', listed(elsewhere, 'heap') && listed(notProbe, 'heapq') && w.state.spans.length === 0 && !w.state.open, JSON.stringify(w.spans()));

    const probe = start('heap', String(app.pid));
    const tProbe = Date.now();
    for (let i = 0; i < 50 && !w.state.open; i++) { await w.look(); await sleep(100); }
    check('live: a heap aimed at the app\'s pid is seen', !!w.state.open && same(w.state.open.tools, ['heap']) && listed(probe, 'heap'), JSON.stringify(w.state.open));
    check('live: its span opens at a look made before it started', !!w.state.open && w.state.open.from >= tClean && w.state.open.from <= tProbe, w.state.open ? `${w.state.open.from - tClean} ms after the clean look, ${tProbe - w.state.open.from} ms before the probe` : 'no span');
    const byName = start('vmmap', partOf(process.pid));
    for (let i = 0; i < 50 && !(w.state.open?.tools.includes('vmmap')); i++) { await w.look(); await sleep(100); }
    check('live: a vmmap aimed at the app by part of its name joins the same span', !!w.state.open && same(w.state.open.tools, ['heap', 'vmmap']) && w.state.spans.length === 0, JSON.stringify(w.state.open));

    probe.kill(); byName.kill();
    const tGone = Date.now();
    for (let i = 0; i < 50 && w.state.open; i++) { await sleep(100); await w.look(); }
    const span = w.state.spans[0];
    check('live: when the probes are gone the span closes, after they went, and the two controls still running open no other', w.state.spans.length === 1 && !w.state.open && span.to >= tGone && span.to - span.from >= tGone - tProbe, span ? `${span.to - span.from} ms, probes alive ${tGone - tProbe} ms` : 'no span');

    // The app's own child, started under a probe's name with no target, is the app's process and not a probe on it; a probe aimed at the child is.
    const onChild = start('leaks', String(child.pid));
    for (let i = 0; i < 50 && !w.state.open; i++) { await w.look(); await sleep(100); }
    check('live: a probe aimed at a process the test did not put under the app is not ours (the child here is this test\'s, not the app\'s)', !w.state.open && listed(onChild, 'leaks'), JSON.stringify(w.state.open));
  } finally {
    for (const p of started) p.kill();
  }

  // The watcher's own promises, with a ps that is made to fail.
  let calls = 0, answer = () => Promise.reject(new Error('no ps'));
  let now = 1000;
  const w = probeWatcher({ appPid: 100, appBin: '/opt/cg/mac/.build/release/ChromaGlassNative', ps: () => { calls++; return answer(); }, domainText: async (pid) => (pid === 101 ? domain(150, 151) : domain()), clock: () => now });
  await w.look(); answer = () => { throw new Error('thrown, not rejected'); }; await w.look(); answer = async () => ''; await w.look();
  check('watcher: a ps that rejects, throws or prints nothing is a blind look, and nothing is thrown', w.state.blind === 3 && w.state.polls === 0 && w.spans().length === 0 && calls === 3);
  let release; answer = () => new Promise((r) => { release = r; });
  const a = w.look(), b = w.look(), c = w.look();
  await new Promise((r) => setTimeout(r, 20));
  check('watcher: a look still out is not doubled', calls === 4 && a === b && b === c && w.settled() === a);
  now = 2000; release([...base, '  300   250 heap 150'].join('\n')); await w.settled();
  check('watcher: its answer is read with the soak\'s own rule for what is ours', w.state.polls === 1 && !!w.state.open && w.state.open.from === 1000 && w.state.open.to === 2000 && same(w.spans(5000).map((s) => s.to), [5000]), JSON.stringify(w.state.open));
  check('watcher: with nothing out, settled() answers at once', (await Promise.race([w.settled().then(() => 'settled'), new Promise((r) => setTimeout(() => r('hung'), 500))])) === 'settled');
}

// ── 7. The soak uses them ──────────────────────────────────────────────────────────────────────────
/*
  This part reads source, which proves less than running it: it says that the
  calls are there, not that the Mac's ps prints what part 1 assumes or that a
  real heap is seen. It is here because parts 3 to 5 judge runs with `judge`
  above, and a soak that kept its old lines would pass them all while never
  calling any of this. The Mac reading (docs/plan/needs/54r-1n-e-mbp.md) is
  the proof this cannot give.
*/
{
  const src = readFileSync(new URL('./nativesoak.mjs', import.meta.url), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const has = (re) => re.test(code);
  check('wiring: the soak looks every second, in its minute loop', has(/await sleep\(1000\);\s*\n\s*probes\.look\(\);/) && has(/const probes = probeWatcher\(\{ appPid: child\.pid, appBin \}\)/));
  check('wiring: the frames, plate and gap marks are judged through the probe sums, and the old lines are gone', has(/const short = judged\.filter\(\(m\) => framesShort\(m, FPS\)\);/) && has(/const slowPlate = pageRows\.filter\(\(r\) => plateSlow\(r, FPS\)\);/) && has(/stream\(gapRead\.left === 0\)/) && !has(/m\.video < need/) && !has(/stream\(s\.gapsOver2s === 0\)/) && !has(/r\.plateFps >= 0\.9 \* FPS/));
  const iStamp = code.indexOf('stampPageRows(page?.rows, probeSpans);'), iPage = code.indexOf("writeFileSync(join(OUT, 'page.json')"), iWatch = code.indexOf('watchMarks(page?.rows');
  check('wiring: the page\'s rows are stamped before page.json is written and before the stall mark reads them', iStamp > 0 && iStamp < iPage && iStamp < iWatch && has(/await probes\.settled\(\);\s*\n\s*const probeSpans = probes\.spans\(\);\s*\n\s*stampMinutes\(minutes, probeSpans, tStream\);/));
  check('wiring: the probe mark is in the verdict and probes.json is written', has(/\n\s*probeMark\(judged, probes\.state, gapRead, probeSpans\),\n/) && has(/writeFileSync\(join\(OUT, 'probes\.json'\)/) && has(/gaps\.push\(\{ at: kept\.at, ms: g \}\)/));
  // The help is run, not read: `--help` must print the header and start nothing, on any machine (before 54r-1n-e the flag was not looked for, and on a Mac it began the soak).
  const help = spawnSync(process.execPath, [fileURLToPath(new URL('./nativesoak.mjs', import.meta.url)), '--help'], { encoding: 'utf8', timeout: 20_000 });
  const said = (re) => re.test(help.stdout ?? '');
  check(`wiring: --help prints the help and starts nothing, says what a probe does to the page, what it costs, and that the Metal arm is not let off: exit ${help.status}, ${(help.stdout ?? '').split('\n').length} lines`,
    help.status === 0 && said(/^The native app's soak/) && !said(/^\s*\*/m) && said(/\nMemory probes \(PLAN 54r-1n-e\)\. `heap` and `vmmap` suspend the process they\nread/) && said(/still do not probe a soak that is meant to pass/) && said(/one hold longer than twenty seconds/) && said(/the Metal arm's marks take no allowance yet/) && said(/npm run nativesoak -- --help/));
  const pageSrc = readFileSync(new URL('./nativesoakPage.mjs', import.meta.url), 'utf8');
  check('wiring: the page stamps each row with the wall clock, and with the time its longest stall was measured', /\n\s*at: Date\.now\(\), stallAt: watch\.stallAt,\n/.test(pageSrc) && /if \(t - watch\.at > watch\.stall\) \{ watch\.stall = t - watch\.at; watch\.stallAt = Date\.now\(\); \}/.test(pageSrc));
}

console.log(fails ? `FAIL  ${fails} of ${count} native soak probe checks` : `ok  ${count} native soak probe checks: a heap or a vmmap the soak saw no longer fails the minute it held, and nothing else is let off`);
process.exit(fails ? 1 : 0);
