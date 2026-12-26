/**
 * A take on the owner's 120 Hz Retina screen (PLAN 47p-7c-2w-e-5), run from
 * `npm run rungs`.
 *
 * What was measured. On the MacBook Pro, Galaxy held 512² at two pixels with
 * no refresh missed in a quiet window (47p-7c-2w-e), and missed 92.6
 * refreshes a minute while the Record button ran (13.8 at one pixel): a take
 * held the show's gate to every refresh (`holdEveryRefresh`), because
 * `captureStream(60)` would have kept every second image of a plate drawn
 * once an image, so the 4.98 ms two-pixel drawing was paid twice per step.
 * The take now asks its track for one frame per drawn image
 * (lib/takeFrame.ts), and the gate draws once an image through it.
 *
 * The lines, each the feature and not a moment of it:
 *
 *   1. The take's frames through the app's own gate (`imageGate`) and the
 *      app's own tap (`holdTakeFrames`, `tapTakeFrame`), three seconds of
 *      stamps: on 120.5 Hz at sixty steps the gate keeps drawing sixty a
 *      second through the take and every image is kept, evenly (16.6 ms);
 *      at 120 steps (every refresh) every second refresh is kept, sixty a
 *      second; on 60 Hz every refresh; a 30 fps take keeps thirty; and once
 *      the take is let go nothing more is asked for.
 *      The replay prices no recording cost, so the governor half says the
 *      take leaves the gate (and so the governor) as it was, and the cost
 *      half is the gate's draws a second, measured, times the Mac's costs.
 *  1c. A take whose frames are drawn in a worker (PLAN 50c-2m). The frame
 *      task that taps the take then runs in the worker's realm, where the
 *      take module is that realm's own copy and held no take, so the page's
 *      take, the one with the track, was never offered a frame: a
 *      `film --worker` take saved one picture of its two minutes. The seam
 *      that carries it, run here in one realm: the page's take tells its
 *      carrier the rate once when it starts and null once when it stops (and
 *      at once when a plate opens mid-take), a take at that rate where the
 *      frames are drawn runs the rate rule, and each image that one keeps is
 *      asked for on the page with no second rate test: sixty asks a second
 *      from 60 Hz and from 120 Hz, thirty for a thirty-frame take, none once
 *      the take is let go. The wiring in the worker's host and the page's
 *      plate is read from the source, as 1b reads the recorder's. Then the
 *      bars `npm run workertake` holds a real take to (workertake-bars.mjs),
 *      against takes with known answers: six cadences through the real rate
 *      rule, the take the bug saved, and a take each side of every bar.
 *  1d. A take of a plate that misses refreshes unevenly (PLAN 50c-2o): what
 *      the rate rule keeps of the frames such a take could hold, that a 120 Hz
 *      screen a hair off 120 still keeps every second refresh and no other,
 *      and that a stall is not made up in a burst.
 *   2. Galaxy with the Mac's measured costs (rungs-pixels.mjs), opened at 512²
 *      and two pixels (it climbs to 768² at two before the take), records a
 *      minute: asked, the governor draws sixty images
 *      a second through the take at two pixels, keeps every one, and never
 *      leaves the rung; the old way (the gate held to every refresh) draws
 *      120.5 a second. The drawing's GPU time a second, from the Mac's
 *      measured 4.98 ms (two pixels) and 2.75 (one): asked, about 300; held
 *      every refresh at two pixels, about 600; at one pixel, about 330, so
 *      the asked take at two pixels costs the frame less than the other fix
 *      (the governor pricing the take and dropping to one pixel) would. The
 *      replay has no GPU queue (rungs-120.mjs says why), so the missed
 *      refreshes themselves are the Mac's to read (PLAN 47p-7c-2w-e-5a,
 *      the Record-button row at two pixels).
 */
import { readFileSync } from 'node:fs';
import { replayAt } from './rungs-120.mjs';
import { imageGate, holdEveryRefresh } from '../src/lib/drawGate';
import { TakeFrames, holdTakeFrames, tapTakeFrame, takeFramesWanted, takeAskers, carryTakeFrames, keepTakeFrame, TAKE_KEEP_SHARE } from '../src/lib/takeFrame';
import { held, pictureMeasures, TAKE_FPS, TAKE_MOST } from './workertake-bars.mjs';

/** Galaxy on the owner's Mac by rung (ms), as rungs-pixels.mjs has it: the drawing measured at 512², the two layers' step. */
const galaxy = (rung) => ({ draw: rung.dpr === 2 ? 4.98 : 2.75, step: 3.38 * (rung.grid / 512) ** 2 });
const stampsOf = (hz, seconds) => Array.from({ length: Math.floor(seconds * hz) }, (_, i) => Math.round((i * 1000) / hz * 10) / 10);

export function linesTake({ check, ladderAt, QualityGovernor, DrawGate }) {
  const seen = (r) => `${r.grid}²@${r.dpr}`;

  // ── 1. The take's frames ──
  // A take from 1 to 2 s through the gate the app builds, tapped as the frame task taps it; then taps after it ends.
  const takeAt = (hz, rate, fps = 60) => {
    const gate = imageGate({ current: { stepRate: rate } }, null, '');
    const drawn = [], kept = [];
    let after = 0, wantedIn = false, wantedAfter = true, cur = 0;
    for (const t of stampsOf(hz, 3)) {
      cur = t;
      if (t >= 1000 && !wantedIn) { holdTakeFrames(new TakeFrames(fps, () => kept.push(cur))); wantedIn = takeFramesWanted(); }
      if (t >= 2000 && wantedAfter) { holdTakeFrames(null); wantedAfter = takeFramesWanted(); }
      if (!gate.offer('frame', t)) continue;
      const n = kept.length;
      tapTakeFrame(t);
      if (t >= 1000 && t < 2000) drawn.push(t);
      else if (t >= 2000 && kept.length > n) after++;
    }
    holdTakeFrames(null);
    const gaps = [...new Set(kept.slice(1).map((t, i) => Math.round((t - kept[i]) * 10) / 10))];
    return { drawn: drawn.length, kept: kept.length, gaps, after, wanted: wantedIn && !wantedAfter };
  };
  const once = takeAt(120.5, 60), every = takeAt(120.5, 120), sixty = takeAt(60, 60), thirty = takeAt(120.5, 60, 30);
  const near = (x, want) => Math.abs(x - want) <= 1;
  const evenAt = (r, ms) => r.gaps.every((g) => Math.abs(g - ms) <= 0.2);
  check('47p-7c-2w-e-5: a take asked per image (lib/takeFrame.ts) through the app\'s gate: on 120.5 Hz at sixty steps the gate draws once an image through the take and every image is kept, 16.6 ms apart; at 120 steps every second refresh is kept; on 60 Hz every refresh; a 30 fps take every second image; nothing is asked once the take is let go',
    near(once.drawn, 60.25) && once.kept === once.drawn && evenAt(once, 2000 / 120.5)
      && near(every.drawn, 120.5) && near(every.kept, 60.25) && evenAt(every, 2000 / 120.5)
      && near(sixty.drawn, 60) && sixty.kept === sixty.drawn && evenAt(sixty, 1000 / 60)
      && near(thirty.kept, 30.1) && evenAt(thirty, 4000 / 120.5)
      && [once, every, sixty, thirty].every((r) => r.after === 0 && r.wanted),
    [['120.5 Hz, 60 steps', once], ['120.5 Hz, 120 steps', every], ['60 Hz', sixty], ['120.5 Hz, a 30 fps take', thirty]]
      .map(([n, r]) => `${n}: drawn ${r.drawn}, kept ${r.kept} (gaps ${r.gaps.join('/')} ms), ${r.after} after`).join('; '));

  // ── 1b. What the take asks with (19ak-62a) ──
  // useRecorder's own askers (lib/takeFrame.ts `takeAskers`), counted: a track that records each
  // requestFrame, a copy that records each paint. A take of the plate's own canvas (no copy: a
  // landscape paid take) must ask its track at every kept image, or the file has no picture: from
  // 12-12 to 12-15 the one asker returned before asking when there was no copy, and the Mac's
  // `moving` take was 0.1 s of 30. Off the frame task nothing reads the plate's canvas.
  const askedBy = (copy, asked) => {
    const n = { frames: 0, paints: 0, offFrames: 0, offPaints: 0 };
    const track = { requestFrame: () => { n.frames++; } };
    const { inFrame, offFrame } = takeAskers(copy ? () => { n.paints++; } : null, track, asked);
    holdTakeFrames(new TakeFrames(60, inFrame));
    for (const t of stampsOf(60, 1)) tapTakeFrame(1000 + t);
    holdTakeFrames(null);
    const f = n.frames, p = n.paints;
    for (let i = 0; i < 3; i++) offFrame();
    n.offFrames = n.frames - f; n.offPaints = n.paints - p;
    n.frames = f; n.paints = p;
    return n;
  };
  const plateOwn = askedBy(false, true), copied = askedBy(true, true), webkit = askedBy(true, false);
  /*
    And that useRecorder asks with them as they are meant (its hook is not in
    this bundle, so its wiring is read from its source, comments stripped):
    the in-frame asker to TakeFrames, the off-frame one for the first ask and
    the [300, 900] timers, and no requestFrame of its own. Checked against the
    three wrong wirings (TakeFrames given the off-frame asker, the timers given
    the in-frame one, the old single asker put back): each fails here.
  */
  const rec = readFileSync('src/hooks/useRecorder.ts', 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const wired = rec.match(/const \{ inFrame: (\w+), offFrame: (\w+) \} = takeAskers\(paintAgain, track, asked\)/);
  const offCalls = wired ? (rec.match(new RegExp(`\\b${wired[2]}\\(\\)`, 'g')) ?? []).length : 0;
  const recWired = !!wired && new RegExp(`new TakeFrames\\(fps, ${wired[1]}\\)`).test(rec)
    && offCalls === 2 && !/requestFrame\??\.?\(/.test(rec);
  check('19ak-62a: a take asks its track at each kept image whether or not it paints a copy: the plate\'s own canvas (a landscape paid take) 60 frames asked in a second at sixty and none off the frame task; a copy (the free site, a 9:16 clip) 60 painted and asked, and its three off-frame asks paint and ask; askers that cannot ask the track (WebKit\'s) paint the copy and ask nothing; and useRecorder hands TakeFrames the in-frame asker, its first ask and two timers the off-frame one, and asks no frame of its own',
    plateOwn.frames === 60 && plateOwn.offFrames === 0 && plateOwn.paints === 0
      && copied.frames === 60 && copied.paints === 60 && copied.offFrames === 3 && copied.offPaints === 3
      && webkit.frames === 0 && webkit.offFrames === 0 && webkit.paints === 60 && webkit.offPaints === 3
      && recWired,
    [['plate\'s own', plateOwn], ['copy', copied], ['not asked', webkit]]
      .map(([k, r]) => `${k}: ${r.frames} asked, ${r.paints} painted in the frame task; off it ${r.offFrames} asked, ${r.offPaints} painted`).join('; ')
      + `; useRecorder ${wired ? `takeAskers as ${wired[1]}/${wired[2]}, ${offCalls} off-frame asks` : 'not using takeAskers'}`);

  // ── 1c. A take whose frames are drawn in a worker (50c-2m) ──
  // Reported 2026-12-24: every `film --worker` take on the MacBook Pro came out 0.3 s of the 120
  // asked, one picture and no more, for all six looks; on the Air a 30 s take from the worker had
  // its 30.9 s of sound and one picture, where the same take with the engine on the page had 1453.
  // The asked-per-image take of section 1 lives in a module (takeFrame.ts), and a worker is its own
  // realm with its own copy of that module: the Record button held the page's take, the frame task
  // tapped the worker's, which held nothing, so the track was never asked after the one picture a
  // capture takes by itself.
  //
  // The seam: the page's module tells one carrier the take's rate (once when a take starts, null
  // once when it stops, and at once when the carrier arrives mid-take, which is a plate opening
  // while a take runs), the worker holds a take of its own at that rate whose `keep` posts a word
  // to the page, and the page answers each word by asking its track, with no second rate test: the
  // word crosses a thread and its stamp would be the page's clock, not the frame's, so a second
  // test would drop images the rule had already passed.
  //
  // Two lines. The first is the seam, all in this one realm (the post becomes a call, which is the
  // same order of events the two threads have), plus the wiring read from the source as 1b reads
  // the recorder's: the worker's `take` and `close` cases, the page's `takeFrame` case, and the
  // carrier the wall's plate registers on a real worker and undoes on close. The carrier is one
  // slot, so a draft plate's or the Mac door's would take the wall's away: the guard is part of
  // what is read. The Record button's default rate is read too, because the bars below count on it.
  //
  // The second holds the bars of `npm run workertake` (workertake-bars.mjs), which only the Mac's
  // show shard runs on a real GPU and only after a merge, against takes whose answers are known:
  // six cadences through the real rate rule (60 Hz, 120 Hz, 72 Hz, and a 120 Hz screen missing
  // every third refresh, missing two of four, and under an uneven load) must each pass, and the
  // take the bug saved, a worker that asks at every refresh of a 120 Hz screen, one that asks once
  // a second and a take one step each side of every bar must each land on its side. A bar that
  // would have gone red on a healthy Mac fails here, on the pull request, not on main.
  //
  // Seen to fail, 2026-12-24, one change at a time and each put back after; all 48 turned red the
  // line named. The first line: in takeFrame.ts, the carrier not called, told without the
  // dedupe, a carrier not told on arrival, the undo without its guard, a word sent through the
  // rate test, a take held without telling; in workerHost.ts, no `take` case, a `take` that never
  // lets go, a `close` that keeps the take; in plateWorker.ts, no `takeFrame` case, a carrier for
  // every plate, a carrier never undone; in useRecorder.ts, a default rate of 30. The second
  // line: the rule's keep share at 0.9 in takeFrame.ts, and in the bars each number moved (the
  // rate, the floor's share both ways, the ceiling and no ceiling, the kept share, the pictures'
  // floor of 2 on a GPU and on software, the file test, the spread and change a picture must
  // show, both ways and left out, the length's slack, its span and its gap clauses, the sound's
  // length, loudness and no-sound clauses, software's ask share, the frames and the time a take
  // is judged from, the edge), and the pictures' own measure taken against the frame before or
  // from the last picture alone.
  const noAsk = () => {};
  holdTakeFrames(null);
  // The carrier hears nothing while no take is held, the rate once when one starts, null once when
  // it stops (a stop and then an unmount both let go: one word), and nothing once it is undone.
  const heard = [];
  const undoHeard = carryTakeFrames((fps) => { heard.push(fps); });
  holdTakeFrames(new TakeFrames(60, noAsk));
  holdTakeFrames(null);
  holdTakeFrames(null);
  holdTakeFrames(new TakeFrames(30, noAsk));
  undoHeard();
  holdTakeFrames(null);
  // A plate that opens while a take runs is told at once; one that closes after the next one opened
  // (a remount) must leave the next one's carrier where it is.
  holdTakeFrames(new TakeFrames(60, noAsk));
  const first = [], second = [];
  const undoFirst = carryTakeFrames((fps) => { first.push(fps); });
  const undoSecond = carryTakeFrames((fps) => { second.push(fps); });
  undoFirst();
  holdTakeFrames(null);
  undoSecond();
  // Each word from the worker is one ask: none without a take, two for two in one task (a rate test
  // on the page's clock would drop the second), none for a word that crossed the stop.
  let words = 0;
  const pages = new TakeFrames(60, () => { words++; });
  keepTakeFrame();
  holdTakeFrames(pages);
  keepTakeFrame();
  keepTakeFrame();
  holdTakeFrames(null);
  keepTakeFrame();
  // The lane in one realm: a second of frames at `hz` offered where they are drawn, to the take the
  // carrier's word made there, then a second more after the stop.
  const across = (hz, fps = 60) => {
    let asks = 0, workers = null;
    const page = new TakeFrames(fps, () => { asks++; });
    const undo = carryTakeFrames((rate) => { workers = rate ? new TakeFrames(rate, () => keepTakeFrame()) : null; });
    holdTakeFrames(page);
    for (const t of stampsOf(hz, 1)) workers?.offer(1000 + t);
    const during = asks;
    holdTakeFrames(null);
    for (const t of stampsOf(hz, 1)) workers?.offer(2000 + t);
    undo();
    return { asks: during, after: asks - during, offered: page.offered, kept: page.kept, workerLet: workers === null };
  };
  const lane = [['60 Hz', across(60), 60], ['120 Hz', across(120), 60], ['a thirty-frame take at 60 Hz', across(60, 30), 30]];
  const bare = (file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const host = bare('src/engine/workerHost.ts');
  const plate = bare('src/components/plateWorker.ts');
  const carried = plate.match(/(\w+) = draft \|\| mac \? null : carryTakeFrames\(\s*\(fps\) => post\(\{ type: 'take', fps \}\)\s*\)/);
  const rate = rec.match(/const fps = activeOpts\.fps \|\| (\d+);/);
  const seam = [
    ['the carrier hears the rate at a start and null at a stop, once each', JSON.stringify(heard) === '[60,null,30]'],
    ['a plate that opens mid-take is told at once', first[0] === 60 && second[0] === 60],
    ['a plate that closed late leaves the next one\'s carrier', JSON.stringify([first, second]) === '[[60],[60,null]]'],
    ['each word is one ask with no rate test', words === 2 && pages.kept === 2 && pages.offered === 0],
    ['the lane asks for what the worker keeps', lane.every(([, r, want]) => r.asks === want && r.kept === want && r.offered === 0)],
    ['the lane is quiet and the worker\'s take let go after the stop', lane.every(([, r]) => r.after === 0 && r.workerLet)],
    ['workerHost.ts holds a take for `take`', /case 'take':[^;]*holdTakeFrames\([^;]*new TakeFrames\(m\.fps,[^;]*type: 'takeFrame'[^;]*: null\)/.test(host)],
    ['workerHost.ts lets it go on `close`', /case 'close':[\s\S]{0,200}?holdTakeFrames\(null\)/.test(host)],
    ['plateWorker.ts answers `takeFrame`', /case 'takeFrame':\s*keepTakeFrame\(\)/.test(plate)],
    ['plateWorker.ts carries the take for the wall\'s plate on a real worker only', !!carried],
    ['plateWorker.ts undoes its carrier', !!carried && new RegExp(`\\b${carried[1]}\\?\\.\\(\\)`).test(plate)],
    ['the bars\' rate is the Record button\'s', !!rate && Number(rate[1]) === TAKE_FPS],
  ];
  const seamOff = seam.filter(([, ok]) => !ok).map(([name]) => name);
  check('50c-2m: a take whose frames are drawn in a worker is asked for each image the worker keeps: the page\'s take tells its carrier the rate once at the start and null once at the stop, and at once when a plate opens mid-take; a plate that closed after the next opened leaves the next one\'s carrier alone; each word from the worker is one ask with no second rate test (two in one task are two asks, none without a take); through the lane 60 asks a second from 60 Hz and from 120 Hz, 30 for a thirty-frame take, none after the stop; and the worker\'s host and the page\'s plate are wired so (take, close, takeFrame, the wall plate\'s carrier and its undo), with the bars\' rate the Record button\'s default',
    seamOff.length === 0,
    `the carrier heard ${JSON.stringify(heard)}; a plate opening mid-take ${JSON.stringify(first)}, the next ${JSON.stringify(second)}; ${words} asks for 2 words; `
      + lane.map(([n, r]) => `${n}: ${r.asks} asks a second, ${r.after} after the stop`).join('; ')
      + (seamOff.length ? `; OFF: ${seamOff.join('; ')}` : `; wiring read in workerHost.ts and plateWorker.ts, rate ${rate[1]} in useRecorder.ts`));

  // The bars, against takes of twelve seconds (workertake's length on a GPU) whose answers are known.
  // `grid` is the stamps of a take on a screen of `hz` that draws at the refreshes `steps` walks to:
  // [1] is every refresh, [1, 2] misses every third, [1, 3] two of four. `keptOf` runs them through
  // the take's own rate rule, so the asks each cadence is held to are the ones the app would make.
  const TAKE_S = 12;
  const keptOf = (stamps) => { let n = 0; const t = new TakeFrames(TAKE_FPS, () => { n++; }); for (const s of stamps) t.offer(s); return n; };
  const grid = (hz, steps) => { const out = []; for (let r = 0, i = 0; r < TAKE_S * hz; r += steps[i++ % steps.length]) out.push((r * 1000) / hz); return out; };
  // A healthy take in every field but the ones a case names: the engine seen drawing all the way
  // through with no stall past a tenth of a second, and a file whose pictures hold something
  // (spread 30) and change (10 levels from the first).
  const takeOf = (drawn, asks, frames, span = TAKE_S, loud = TAKE_S) => ({
    asked: TAKE_S, seconds: TAKE_S, drawn, drew: TAKE_S, still: 0.1, asks, file: true, frames, span,
    gap: 0.1, detail: 30, moved: 10, lateDetail: 30, lateMoved: 10, sound: { seconds: TAKE_S, whole: TAKE_S, loud },
  });
  const gpu = (t) => held(t, false);
  const soft = (t) => held(t, true);
  const cadences = [
    ['60 Hz', 60, [1], 720, 720],
    ['120 Hz', 120, [1], 1440, 720],
    ['72 Hz', 72, [1], 864, 864],
    ['120 Hz missing every third refresh', 120, [1, 2], 960, 720],
    ['120 Hz missing two of four', 120, [1, 3], 720, 717],
    ['120 Hz under an uneven load', 120, [1, 1, 2, 3, 1, 4], 720, 655],
  ].map(([name, hz, steps, drawn, kept]) => {
    const stamps = grid(hz, steps);
    const got = keptOf(stamps);
    const h = gpu(takeOf(stamps.length, got, got));
    return { name, drawn: stamps.length, kept: got, known: stamps.length === drawn && got === kept, passes: h.asks && h.pictures && h.length && h.sound };
  });
  // The two takes this change measured in cloud, on software WebGPU: the fixed build's and the unfixed one's.
  // Their second halves were not read by themselves then; what stands here is the least detail and the closest pair either take held.
  const fixed = { asked: 40, seconds: 55.9, drawn: 6, drew: 45, still: 12, asks: 6, file: true, frames: 4, span: 33.2, gap: 14, detail: 27.3, moved: 5.78, lateDetail: 27.3, lateMoved: 1.33, sound: { seconds: 55.9, whole: 55, loud: 55 } };
  const unfixed = { asked: 40, seconds: 78.0, drawn: 6, drew: 60, still: 15, asks: 0, file: true, frames: 1, span: 0, gap: 0, detail: 27.3, moved: 0, lateDetail: 27.3, lateMoved: 0, sound: { seconds: 77.9, whole: 77, loud: 73 } };
  const bug = gpu(takeOf(720, 0, 1, 0));
  const none = gpu({ ...takeOf(720, 720, 720), file: false });
  // A healthy GPU take, and that take with one thing wrong with it.
  const whole = takeOf(720, 720, 720);
  const with_ = (changes) => gpu({ ...whole, ...changes });
  // Four cells to a picture: a flat black one, a checked one, and the checked one's other half.
  const dark = [0, 0, 0, 0];
  const checked = [0, 20, 0, 20];
  const other = [20, 0, 20, 0];
  const measured = (...pictures) => pictureMeasures(Uint8Array.from(pictures.flat()), 4);
  const reads = (m, pictures, detail, moved) => m.pictures === pictures && m.detail === detail && m.moved === moved;
  // Films of the plate by the same cells, at the levels the bars read: a checked picture, its other half, and black.
  const shown = [100, 160, 100, 160];
  const turned = [160, 100, 160, 100];
  const flat = [0, 0, 0, 0];
  const reel = (n) => Array.from({ length: n }, (_, i) => (i % 2 ? turned : shown)).flat();
  const filmOf = (start, n, then) => {
    const { detail, moved, lateDetail, lateMoved } = pictureMeasures(Uint8Array.from([...start, ...Array.from({ length: n }, () => then).flat()]), 4);
    return { detail, moved, lateDetail, lateMoved };
  };
  const bars = [
    ['a healthy take passes every bar', with_({}).judged && with_({}).asks && with_({}).pictures && with_({}).length && with_({}).sound],
    ['a black film fails on its pictures alone', !with_({ detail: 2.1 }).pictures && with_({ detail: 2.1 }).length],
    ['detail: 8 passes, 7.9 fails', with_({ detail: 8 }).pictures && !with_({ detail: 7.9 }).pictures],
    ['a film of one picture repeated fails on its pictures alone', !with_({ moved: 0.021 }).pictures && with_({ moved: 0.021 }).length],
    ['moved: 0.25 passes, 0.24 fails', with_({ moved: 0.25 }).pictures && !with_({ moved: 0.24 }).pictures],
    ['pictures measure as known: black has no detail, one picture twice has not moved, its other half has', reads(measured(dark, dark), 2, 0, 0) && reads(measured(checked, checked), 2, 10, 0) && reads(measured(checked, other, checked), 3, 10, 20)],
    ['pictures are held against the first, not the one before, and the fullest one counts', reads(measured(dark, [1, 1, 1, 1], [2, 2, 2, 2]), 3, 0, 2) && reads(measured(checked, dark), 2, 10, 10)],
    // The proxy painted at the start and never again (a review's film, 2026-12-25): its best picture passes every bar on the best picture.
    ['one picture of the plate and then black to the end fails, on a GPU and on software', !with_(filmOf(shown, 719, flat)).pictures && with_(filmOf(shown, 719, flat)).length && !soft({ ...fixed, ...filmOf(shown, 3, flat), frames: 4 }).pictures],
    ['two pictures of the plate and then the second one held to the end fails on a GPU', !with_(filmOf([...shown, ...turned], 718, turned)).pictures],
    ['a film whose second half is half black fails, one with a picture less of black passes', !with_(filmOf(reel(540), 180, flat)).pictures && with_(filmOf(reel(541), 179, flat)).pictures],
    ['a film that plays to its end passes on its measures', with_(filmOf(reel(720), 0, flat)).pictures],
    ['a film with a 6 s hole its engine did not have fails on length', !with_({ gap: 6 }).length && with_({ gap: 6 }).pictures],
    ['a hole the engine had itself passes', with_({ gap: 6, still: 6 }).length],
    ['hole: the stall and 2.5 s passes, a tenth more fails', with_({ gap: 2.6 }).length && !with_({ gap: 2.7 }).length],
    ['a film 3 s long of a 12 s take fails on length', !with_({ span: 3 }).length],
    ['a short film of an engine that drew for as short a time passes on length', with_({ span: 4, drew: 6 }).length],
    ['judged: 60 frames over 6 s of 12, not 59 frames, not 5.9 s', with_({ drawn: 60, drew: 6 }).judged && !with_({ drawn: 59 }).judged && !with_({ drew: 5.9 }).judged],
    ['a take with no sound track fails on sound alone', !with_({ sound: { seconds: 0, whole: 0, loud: 0 } }).sound && with_({ sound: { seconds: 0, whole: 0, loud: 0 } }).pictures],
    ['sound that stops at 9 s of 12 fails', !with_({ sound: { seconds: 9, whole: 9, loud: 9 } }).sound],
    ['a silent sound track fails', !with_({ sound: { seconds: 12, whole: 12, loud: 0 } }).sound],
    ['a sound track with no sound to hold it against fails', !with_({ sound: { seconds: 12, whole: 0, loud: 0 } }).sound],
    ...cadences.map((c) => [`${c.name} keeps what the rule is known to and passes`, c.known && c.passes]),
    ['the most the rule can ask is the rate over its share', TAKE_MOST === TAKE_FPS / TAKE_KEEP_SHARE],
    ['the take the bug saved fails on asks, pictures and length, with its sound whole', !bug.asks && !bug.pictures && !bug.length && bug.sound],
    ['a worker asking at every refresh of 120 Hz fails', !gpu(takeOf(1440, 1440, 1440)).asks],
    ['a worker asking once a second fails', !gpu(takeOf(720, 12, 12)).asks],
    ['the floor: 358 asks of 720 pass, 357 fail', gpu(takeOf(720, 358, 358)).asks && !gpu(takeOf(720, 357, 357)).asks],
    ['the ceiling: 902 asks in 12 s pass, 903 fail', gpu(takeOf(1440, 902, 902)).asks && !gpu(takeOf(1440, 903, 903)).asks],
    ['pictures: 360 of 720 asked pass, 359 fail', gpu(takeOf(720, 720, 360)).pictures && !gpu(takeOf(720, 720, 359)).pictures],
    ['length: 9.5 s of 12 passes, 9.4 fails', gpu(takeOf(720, 720, 720, 9.5)).length && !gpu(takeOf(720, 720, 720, 9.4)).length],
    ['sound: 10 loud seconds of 12 pass, 9 fail', gpu(takeOf(720, 720, 720, TAKE_S, 10)).sound && !gpu(takeOf(720, 720, 720, TAKE_S, 9)).sound],
    ['no file is no picture, no length and no sound', !none.pictures && !none.length && !none.sound],
    ['software: the fixed build\'s cloud take passes', soft(fixed).judged && soft(fixed).asks && soft(fixed).pictures && soft(fixed).sound],
    ['software: the unfixed build\'s cloud take fails on asks and pictures, with its sound whole', !soft(unfixed).asks && !soft(unfixed).pictures && soft(unfixed).sound],
    ['software: a film of one picture fails on its pictures, however much that picture moved', !soft({ ...fixed, frames: 1 }).pictures],
    ['software: 3 asks of 6 pass, 2 fail', soft({ ...fixed, asks: 3 }).asks && !soft({ ...fixed, asks: 2 }).asks],
    ['a take of 5 frames drawn is not judged', !soft({ ...fixed, drawn: 5 }).judged && !gpu(takeOf(5, 5, 5)).judged],
  ];
  const barsOff = bars.filter(([, ok]) => !ok).map(([name]) => name);
  check('50c-2m: the bars workertake holds a worker\'s take to on a GPU pass every cadence the rate rule can be given and fail the takes they are for: 60 Hz, 120 Hz, 72 Hz and a 120 Hz screen missing every third refresh, two of four, and under an uneven load all pass; the take the bug saved, a worker asking at every refresh of 120 Hz, one asking once a second and a take a step under each bar all fail; the software bars pass the fixed build\'s cloud take and fail the unfixed one\'s',
    barsOff.length === 0,
    cadences.map((c) => `${c.name}: ${c.kept} asked of ${c.drawn} drawn`).join('; ')
      + `; in ${TAKE_S} s the bars pass ${gpu(takeOf(720, 0, 0)).least} to ${gpu(takeOf(720, 0, 0)).most} asks of the 720 a take could hold`
      + (barsOff.length ? `; OFF: ${barsOff.join('; ')}` : `; ${bars.length} known answers held`));

  // ── 1d. A take of a plate that misses refreshes unevenly keeps the frames it could hold (50c-2o) ──
  //
  // Counted over a minute at the real rate rule, against what a sixty-a-second take could hold: a
  // picture for every frame drawn, up to sixty a second. Two halves, because the obvious rules each
  // fail one of them. Measuring from the last image kept (the rule until 2026-12-25) has no memory,
  // so frames 8.3 and then 16.7 ms apart keep every other one, forty a second of the sixty that fit.
  // A plain clock of marks a sixtieth apart keeps those, and drops or doubles an image wherever the
  // screen's rate and the take's drift through each other: on a 119.5 Hz screen it keeps images one
  // refresh apart where every one was two refreshes from the next.
  //
  //   uneven   a 120 Hz screen missing every third refresh, two of four and unevenly, a 75 Hz and
  //            a 90 Hz screen, and 60 and 120 Hz stamped up to 4 ms late: at least RULE_SHARE of what fits
  //   even     119.5, 119.88, 120 and 120.5 Hz, every refresh drawn: every gap between two images
  //            kept is two refreshes, none one and none three
  //   a stall  half a second with nothing drawn is not made up for: no hundred milliseconds after
  //            it holds more images than a sixty-a-second take's seven, and the second after it
  //            holds at least 55 of them, so a rule that stops keeping is not a rule with no burst
  //
  // Seen to fail, 2026-12-25, one at a time and put back: the rule this replaced, the marks with no
  // pull toward the frames, a pull all the way (which is the old rule), marks that catch up after a stall.
  const MINUTE = 60;
  const RULE_SHARE = 0.85;
  const LATE_MS = 4;
  // A small fixed sequence of numbers in 0..1, so the late stamps are the same ones on every run.
  const dice = ((n) => () => (n = (n * 16807) % 2147483647) / 2147483647)(1102);
  const minuteOf = (hz, steps, late = 0) => {
    const out = [];
    for (let r = 0, i = 0; r < MINUTE * hz; r += steps[i++ % steps.length]) out.push((r * 1000) / hz + dice() * late);
    return out;
  };
  const keepsOf = (stamps) => { const t = new TakeFrames(TAKE_FPS, noAsk); return stamps.filter((s) => t.offer(s)); };
  const gapsOf = (stamps) => stamps.slice(1).map((s, i) => s - stamps[i]);
  const uneven = [
    ['120 Hz missing every third refresh', minuteOf(120, [1, 2])],
    ['120 Hz missing two of four', minuteOf(120, [1, 3])],
    ['120 Hz under an uneven load', minuteOf(120, [1, 1, 2, 3, 1, 4])],
    ['75 Hz', minuteOf(75, [1])],
    ['90 Hz', minuteOf(90, [1])],
    ['60 Hz up to 4 ms late', minuteOf(60, [1], LATE_MS)],
    ['120 Hz up to 4 ms late', minuteOf(120, [1], LATE_MS)],
  ].map(([name, drawn]) => ({ name, fits: Math.min(drawn.length, TAKE_FPS * MINUTE), kept: keepsOf(drawn).length }));
  const steady = [119.5, 119.88, 120, 120.5].map((hz) => {
    const gaps = gapsOf(keepsOf(minuteOf(hz, [1]))).map((g) => Math.round((g * hz) / 1000));
    return { hz, two: gaps.filter((g) => g === 2).length, one: gaps.filter((g) => g < 2).length, more: gaps.filter((g) => g > 2).length };
  });
  const STALL_MS = [1000, 1500];
  const stalled = keepsOf(minuteOf(120, [1]).filter((s) => s <= STALL_MS[0] || s >= STALL_MS[1]));
  // The images of the second after the stall. Counted too, because a rule that kept nothing after one has no crowd either.
  const after = stalled.filter((s) => s >= STALL_MS[1] && s < STALL_MS[1] + 1000);
  const crowd = Math.max(0, ...after.map((s) => stalled.filter((o) => o >= s && o < s + 99).length));
  check('50c-2o: a take of a plate that misses refreshes unevenly keeps the pictures it has room for, a steady screen still keeps one image every second refresh, and a stall is not made up for in a burst',
    uneven.every((u) => u.kept >= RULE_SHARE * u.fits && u.kept <= TAKE_MOST * MINUTE)
      && steady.every((s) => s.one === 0 && s.more === 0 && s.two > 3500)
      && stalled[0] === 0 && crowd <= 7 && after.length >= 55,
    uneven.map((u) => `${u.name}: ${(u.kept / MINUTE).toFixed(1)} a second of ${(u.fits / MINUTE).toFixed(1)}`).join('; ')
      + `; ${steady.map((s) => `${s.hz} Hz: ${s.two} gaps of two refreshes, ${s.one} of one, ${s.more} of more`).join('; ')}`
      + `; in the second after half a second's stall: ${after.length} images, at most ${crowd} in a tenth of it`);

  // ── 2. Galaxy records a minute at two pixels ──
  const { rungs: retina } = ladderAt('local', 'strong', 2);
  const twoAt512 = retina.findIndex((r) => r.grid === 512 && r.dpr === 2);
  const oneAt512 = retina.findIndex((r) => r.grid === 512 && r.dpr === 1);
  const TAKE = { from: 30, to: 90 };
  const asked = [0, 0.05].map((jitter) => replayAt({ QualityGovernor, DrawGate, ladder: retina, start: twoAt512, machine: galaxy, hz: 120.5, seconds: 120, jitter, images: true, take: { ...TAKE, fps: 60 } }));
  const perS = (r) => r.inTake / (TAKE.to - TAKE.from);
  const keptGaps = (r) => r.kept.slice(1).map((t, i) => t - r.kept[i]);
  const movesIn = (r) => r.moves.filter((m) => m.at >= TAKE.from && m.at < TAKE.to).length;
  /*
    The old way's drawing, from the gate alone: the replay holds its loop for
    a frame's cost and has no GPU queue, so a plate drawn every refresh at a
    cost over the refresh runs at sixty in it, where on the Mac the GPU takes
    every drawing (the 92.6 missed a minute). So the draws a second are the
    app's gate's, held through a take as useRecorder held it, and the
    drawing's GPU time is those draws at the Mac's measured cost.
  */
  const gateDraws = (hold) => {
    const gate = imageGate({ current: { stepRate: 60 } }, null, '');
    let n = 0;
    for (const t of stampsOf(120.5, 2)) {
      holdEveryRefresh('recording', hold && t >= 1000);
      if (gate.offer('frame', t) && t >= 1000) n++;
    }
    holdEveryRefresh('recording', false);
    return n;
  };
  const heldDraws = gateDraws(true), askedDraws = gateDraws(false);
  const cost = { asked: askedDraws * galaxy(retina[twoAt512]).draw, held: heldDraws * galaxy(retina[twoAt512]).draw, onePixel: heldDraws * galaxy(retina[oneAt512]).draw };
  check('47p-7c-2w-e-5: Galaxy with the MacBook Pro\'s costs records a minute on the Retina screen asked per image: the governor makes no move in the take, draws sixty a second at two pixels on one rung through it and keeps every image (no gap over two refreshes); the gate held to every refresh (the old way) draws 120.5, so the asked take\'s drawing at two pixels (about 300 ms of GPU a second) costs less than the old take\'s at two (about 600) and than a take dropped to one pixel (about 330)',
    twoAt512 >= 0 && oneAt512 >= 0
      && asked.every((r) => movesIn(r) === 0 && r.rungsInTake.size === 1 && [...r.rungsInTake][0].endsWith('@2') && near(perS(r), 60.25) && r.kept.length === r.inTake && keptGaps(r).every((g) => g <= 2 * 1000 / 120.5 + 0.2))
      && near(heldDraws, 120.5) && near(askedDraws, 60.25) && cost.asked < cost.onePixel && cost.held > 1.9 * cost.asked,
    `${asked.map((r, i) => `±${[0, 0.05][i]}: ${perS(r).toFixed(1)} draws/s at ${[...r.rungsInTake].join(',')}, ${r.kept.length} kept of ${r.inTake}, longest gap ${Math.max(...keptGaps(r)).toFixed(1)} ms, ${movesIn(r)} moves in the take (${r.moves.length} in all), ends ${seen(r.g.rung)}`).join('; ')}; the gate in a take: asked ${askedDraws}/s, held ${heldDraws}/s; drawing ms a second: asked at two pixels ${cost.asked.toFixed(0)}, held at two ${cost.held.toFixed(0)}, held at one ${cost.onePixel.toFixed(0)}`);
}
