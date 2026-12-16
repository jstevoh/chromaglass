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
import { TakeFrames, holdTakeFrames, tapTakeFrame, takeFramesWanted, takeAskers } from '../src/lib/takeFrame';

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
