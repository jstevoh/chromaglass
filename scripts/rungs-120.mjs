/**
 * The plate on a 120 Hz screen (PLAN.md 46e, 14aa-5), run by `npm run rungs`
 * through `owedLines` and written in a module beside it because rungs.mjs is
 * past 40 KB.
 *
 * What was reported: the governor's lines are drawn in a 60 Hz display's
 * milliseconds (`SLOW_MS` 22, `FAST_MS` 18.5, `MISSED_MS` 25 in
 * src/lib/governor.ts), so on a 120 Hz screen (the owner's laptop, most
 * phones, a ProMotion iPad) a missed refresh is not seen as one. This is the
 * replay that says what that costs, and the bar the fix is built against.
 *
 * What it costs, measured here before anything was changed. With sixty steps
 * a second on a 120 Hz screen a plate's step lands every other refresh; a
 * frame that holds the loop past two refreshes (a step's frame that runs a
 * little long, or a frame of two steps catching up) comes back after three,
 * 25 ms, and the step clock owes a step and a half: the plate holds one image
 * half a step too long and later draws two steps in one frame, the liquid
 * stopping and then jumping, which is exactly the stutter 14aa-3 took out at
 * 60 Hz. At 60 Hz that interval is 33 ms and plainly past `MISSED_MS`; at
 * 120 Hz it is 25.0 ms, *on* the line, and `frameMs > MISSED_MS` does not
 * count it. A display's vsync is regular to microseconds and three refreshes
 * are exactly 25 ms, so Chrome's stamps, rounded to a tenth of a millisecond,
 * read 25.0 every time; only a stamp scattered across a rounding edge reads
 * 25.1 and is counted. (The first version of this comment said "about half"
 * are counted. The check-skeptic measured the replay: with no scatter, 7 of
 * 21,600 three-refresh gaps read over 25, from floating point. Every miss
 * main counted was a 33 ms one.) So the share of missed frames that gives the
 * step rate up (`MISS_SHARE`) builds from the rarer four-refresh frames
 * alone: Poster, 1969's measured costs (the 60 Hz replay in rungs.mjs) at one
 * miss in eight give sixty up after 13.5 s on one seed, 60 s on another, and
 * on the third never, 1135 steps drawn two to a frame in three minutes; at
 * one in five after 6.2 to 12.9 s. With the stamps scattered ±0.05 ms it is
 * 4.3 to 12.1 s at one in eight, 20 steps skipped on one seed. At ±0.1 ms
 * main all but passes, so how red main is on the owner's screen depends on
 * its scatter, which `npm run stutter -- --stamps` records (46e-2); the build
 * is held to both scatters here. At 60 Hz the same machine gives sixty up at
 * 4.0 s every time, with no step skipped after the opening.
 *
 * What the replay is. The real frame loop's three pieces, the real ones:
 * `DrawGate` (offered every refresh's stamp, as `render` in
 * LiquidVisualizer.tsx offers it), `StepClock` (fed the gate's interval, with
 * the visualizer's catch-up cap from `governor.frameMs`), and the governor
 * (fed the interval and the frame's GPU cost, as the visualizer feeds it). A
 * fix in the governor or the step clock is seen here. The gate is offered
 * one clock, the laptop's, so it draws every frame offered: a fix in its
 * two-clock path (the wall up, 14b-120) is not this replay's. The catch-up
 * cap is retyped from the visualizer, so a line reads it from the source and
 * goes red the day the two differ. What is modelled is the machine: a
 * frame costs its drawing plus its steps (the same costs as the 60 Hz replays
 * in rungs.mjs, so the two are the same machine on two screens), and it holds
 * the loop for as many whole refreshes as that takes. Then, for a machine
 * that misses at random (Poster), a frame that ends within 3.7 ms of a
 * refresh's edge (13 ms of a 16.7 ms refresh, the 60 Hz replay's line, kept
 * in milliseconds because a GPU's scatter is in milliseconds, not refreshes)
 * misses it at the given share and takes one more. Stamps are rounded to a
 * tenth of a millisecond, as Chrome's are.
 *
 * Holding the loop for whole refreshes is a shortcut, and a named one: one
 * frame on the GPU at a time (`depth` 1), and the lines here are about that
 * machine. The app keeps the next frame waiting behind this one, so a long
 * frame can show as a late present with the callbacks still on time; the Mac
 * app's cap of two is `depth` 2, replayed in rungs-inflight.mjs with what it
 * changes (46e-2, 46e-6). Whether
 * the app's real frames on the owner's 120 Hz screen look like this replay is
 * the Mac's to say (`npm run stutter`, 46c), not this file's; this is the
 * policy given that model, as the 60 Hz Poster replay is.
 *
 * What is measured is the feature, not the lines. A step is an image; on any
 * screen the plate is even when every image is held for one step's time
 * (16.7 ms at sixty steps, 33.3 at thirty), within 6 %, and no step is drawn
 * in a frame with another (a step the audience never saw). Both are counted
 * after the opening's ten seconds, and a hold that spans a change of the step
 * rate is not judged. So a fix is free to be the lines drawn in refreshes, or
 * a miss judged against the step's own time, or the gate pacing its draws;
 * what it is not free to do is spend the picture. A naive "draw every line in
 * refreshes" asks a 120 Hz screen for 120 drawn frames, and a plate whose
 * steps already land evenly every other refresh (Classic's costs, below)
 * would give up its step rate and then its grid for frames nobody sees as
 * different: the controls hold every machine at 120 Hz to the rung and the
 * step rate it keeps at 60 Hz. The owner's rule is that the look comes first.
 *
 * Owed (`--owed=120hz`, the convention of rungs-owed.mjs): Poster at 120 Hz
 * fails today, so its two lines print as owed while main's governor still
 * has its miss line exactly as it is (`MISSED_MS = 25` and the `missShare`
 * line, read from the source), and are red the day that line changes and
 * they still fail. A fix built in the step clock alone leaves that line as it
 * is, so its PR takes `120hz` out of `--owed` to be judged. The controls are
 * not owed: they pass on main, and they are what keep the fix from buying
 * 120 Hz's evenness with the picture.
 *
 * Proofs that the owed lines can pass, on all 18 Poster runs: a miss judged
 * as an interval past a step and a quarter (`frameMs > 1.25 * 1000 /
 * STEP_RATES[this.steps]`), and the one character `frameMs >= MISSED_MS`.
 * Both keep every other line green. The second is an honest fix for 120 Hz
 * only (three refreshes are 25.0 ms there; at 60 Hz no interval is): at
 * 144 Hz three refreshes are 20.8 ms and still not a miss, which this check
 * does not replay (46e-3). Which line is right is the build's to argue.
 */

import { readFileSync } from 'node:fs';
import { StepClock } from '../src/lib/stepClock';
import { imageGate } from '../src/lib/drawGate';
import { FramesAhead } from '../src/lib/framesAhead';
import { TakeFrames, holdTakeFrames, tapTakeFrame } from '../src/lib/takeFrame';
import { frameLoopSource } from './frameloop-source.mjs';

/** One refresh's worth of milliseconds at a 60 Hz display, the zone a GPU's scatter misses a refresh in (see above). */
const MISS_ZONE_MS = 16.7 - 13;
/** The opening, not judged: the governor settles, the step clock learns the refresh. */
const OPENING_MS = 10_000;
/** Finished on a refresh's edge is in time for it: the slack for floating point, ms. */
const EDGE_EPS_MS = 1e-6;
/** How far an image's hold may sit from one step's time and still be even: 6 %, the step clock's own slack for one interval. */
const HOLD_SLACK = 0.06;

/**
 * Replay `seconds` of a plate on a `hz` screen through the real draw gate,
 * step clock and governor. `machine(rung, stepRate)` gives the drawing's and
 * a step's GPU milliseconds, and for a machine that misses at random its
 * `share` (and is told the frame's time, ms, for a machine that changes).
 * Counts, after the opening, the steps drawn in a frame with
 * another (`skipped`) and the images held off one step's time (`uneven`, of
 * `holds`).
 *
 * `take` ({ from, to } seconds, `fps`) records a take through that window as
 * useRecorder does in Chromium (PLAN 47p-7c-2w-e-5): a `TakeFrames` held and
 * tapped after each drawn frame (lib/takeFrame.ts), its kept stamps returned
 * as `kept`.
 * `inTake` counts the frames drawn in the window and `rungsInTake` the rungs
 * they were drawn on.
 *
 * `depth` is how many frames may be on the GPU at once (`Infinity`: no cap, as
 * on the web, where only this model's governor holds the queue), and `screen` a real
 * screen's recorded refreshes in place of the made ones (`readStamps(…).screen`,
 * screenstamps.mjs; pass its `hz` too). Both are PLAN 46e-2, and rungs-inflight.mjs
 * says what each changes. `seenUneven` of `seenHolds` is `uneven` judged where
 * the audience is: from the refresh an image comes on screen to the next one's,
 * and not from draw to draw, which a queue shifts.
 */
export function replayAt({ QualityGovernor, DrawGate, ladder, start, machine, hz, seconds = 180, seed = 1, jitter = 0, images = false, take = null, depth = 1, screen = null }) {
  const R = 1000 / hz;
  let x = seed >>> 0;
  const next = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32; };
  // The display's refresh, scattered by `jitter` ms either way (its own seeded stream), then rounded to 0.1 ms as Chrome's stamps are.
  let y = (seed * 7919 + 17) >>> 0;
  const wobble = () => { y = (y * 1664525 + 1013904223) >>> 0; return (y / 2 ** 32) * 2 - 1; };
  const stamps = [];
  // When refresh i was, and what the frame is told of it: a recording (`screen`, screenstamps.mjs) has both.
  const edge = screen ? screen.edge : (i) => i * R;
  const stamp = screen ? screen.at : (i) => {
    while (stamps.length <= i) stamps.push(Math.round((stamps.length * R + jitter * wobble()) * 10) / 10);
    return stamps[i];
  };
  const g = new QualityGovernor(ladder, start, 0);
  // `images`: the gate the app builds (imageGate, 47p-7c-2w), on the governor.
  const gate = images ? imageGate({ current: g }, null, '') : new DrawGate();
  const clock = new StepClock();
  let t0 = 0;
  let k = 0, lastDrawn = -Infinity, lastImage = -Infinity, lastImageRate = 0;
  let skipped = 0, uneven = 0, holds = 0;
  const moves = [];
  const frameS = [];
  const kept = [];
  let inTake = 0, taking = false;
  // The GPU: when each frame not yet finished will be, one after another; and the lag probe (gpuLag.ts), one in flight.
  let idleAt = 0, probe = null, lagMs = 0;
  // Past a depth of one the app's own count of them (FramesAhead) turns the gate down, answered in the replay's time.
  const inFlight = [];
  const queue = { onSubmittedWorkDone: () => ({ then: (ok) => inFlight.push({ done: idleAt, ok }) }) };
  const ahead = depth > 1 ? new FramesAhead(depth === Infinity ? 0 : depth) : null;
  if (ahead) gate.ahead = ahead;
  let seenUneven = 0, seenHolds = 0, lastSeen = -Infinity, lastSeenRate = 0;
  const rungsInTake = new Set();
  while (stamp(k) < seconds * 1000) {
    const t = stamp(k);
    const now = take !== null && t >= take.from * 1000 && t < take.to * 1000;
    if (now !== taking) {
      taking = now;
      holdTakeFrames(now ? new TakeFrames(take.fps ?? 60, () => kept.push(t0)) : null);
    }
    while (inFlight.length && inFlight[0].done <= edge(k) + EDGE_EPS_MS) inFlight.shift().ok();
    // A frame the gate turns away costs nothing and the loop asks again next refresh.
    if (!gate.offer('frame', t)) { k += 1; continue; }
    if (taking) { inTake++; rungsInTake.add(`${g.rung.grid}@${g.rung.dpr}`); t0 = t; tapTakeFrame(t); }
    const dtS = Number.isFinite(lastDrawn) ? (t - lastDrawn) / 1000 : R / 1000;
    lastDrawn = t;
    frameS.push(dtS);
    // The frame loop's catch-up cap (the GPU path, where a step's JavaScript is a submission),
    // read from the governor's `paceMs`, which a move does not restart (19ak-66i).
    const catchUp = g.paceMs > 40 ? 1 : g.paceMs > 24 ? 2 : 4;
    const rate = g.stepRate;
    const steps = clock.steps(dtS, 1 / rate, catchUp);
    const m = machine(g.rung, rate, t);
    const cost = m.draw + m.step * steps;
    // The GPU starts this frame when it has finished the one before; at a depth of one it always has.
    let done = Math.max(edge(k), idleAt) + cost;
    let free = k + 1;
    while (edge(free) < done - EDGE_EPS_MS) free += 1;
    if (m.share && edge(free) - done < MISS_ZONE_MS && next() < m.share) { done = edge(free) + 2 * EDGE_EPS_MS; free += 1; }
    idleAt = done;
    // On screen at the first refresh after the GPU has done it, which a queue can put a frame or more after the draw.
    let shown = k + 1;
    while (edge(shown) < done - EDGE_EPS_MS) shown += 1;
    if (ahead) {
      ahead.sent(queue, t);
      // As the renderer asks it: the last answer that has landed, and a new question once it has.
      if (probe && probe.done <= t) { lagMs = probe.done - probe.sent; probe = null; }
      probe ??= { sent: t, done };
      g.hearLag(lagMs);
    }
    if (steps >= 1) {
      if (t > OPENING_MS) {
        skipped += steps - 1;
        if (lastImageRate === rate && Number.isFinite(lastImage)) {
          const period = 1000 / rate;
          holds++;
          if (Math.abs(t - lastImage - period) > HOLD_SLACK * period) uneven++;
        }
      }
      lastImage = t;
      lastImageRate = rate;
      if (t > OPENING_MS && lastSeenRate === rate) {
        const off = edge(shown) - lastSeen - 1000 / rate;
        seenHolds++;
        if (Math.abs(off) > HOLD_SLACK * 1000 / rate) seenUneven++;
      }
      lastSeen = edge(shown);
      lastSeenRate = rate;
    }
    if (g.sample(dtS, 1, t / 1000, false, cost, m.step, steps, clock.late)) moves.push({ at: t / 1000, index: g.rungIndex, stepRate: g.stepRate });
    k = ahead ? k + 1 : free;
  }
  holdTakeFrames(null);
  return { g, skipped, uneven, holds, seenUneven, seenHolds, held: ahead?.held ?? 0, moves, frameS, carried: clock.carried, drawn: gate.drawn.frame, offered: gate.drawn.frame + gate.skipped.frame, kept, inTake, rungsInTake };
}

export function lines120({ line, check, ladderAt, QualityGovernor, DrawGate }) {
  const seen = (r) => `${r.grid}²@${r.dpr.toFixed(2)}`;
  const { rungs: ladder, start } = ladderAt('local', 'strong', 2);
  /*
    The machines, each the 60 Hz replay's in rungs.mjs: Poster, 1969 as
    measured on the owner's Mac (4.0 ms of drawing at one pixel, a step 9.8 ms
    at 512² and sixty, 8.2 at thirty, 25.1 at 768²), missing at random at one
    frame in eight, five and three; the light plate (1.5 ms and 2.5 ms) that
    climbs to 512² at two pixels; Classic's costs (5.8 ms and 7.1 ms), over
    the climb budget with its frames on time; and a plate so light it climbs
    to the top rung, whose every frame fits in one 120 Hz refresh.
  */
  const poster = (share) => (rung, rate) => ({
    draw: 4.0 * rung.dpr ** 2,
    step: rung.grid === 768 ? 25.1 : rung.grid === 512 ? (rate === 60 ? 9.8 : 8.2) : 8.2 * (rung.grid / 512) ** 2,
    share,
  });
  const light = (rung) => ({ draw: 1.5 * rung.dpr ** 2, step: 2.5 * (rung.grid / 512) ** 2 });
  const classic = (rung) => ({ draw: 5.8 * rung.dpr ** 2, step: 7.1 * (rung.grid / 512) ** 2 });
  const feather = (rung) => ({ draw: 0.6 * rung.dpr ** 2, step: 0.8 * (rung.grid / 512) ** 2 });
  const posters = [];
  for (const share of [1 / 8, 1 / 5, 1 / 3]) for (const seed of [1, 2, 3]) posters.push({ name: `Poster 1 in ${Math.round(1 / share)}, seed ${seed}`, machine: poster(share), seed });
  const calm = [{ name: 'light', machine: light, seed: 1 }, { name: 'Classic', machine: classic, seed: 1 }, { name: 'feather', machine: feather, seed: 1 }];
  /*
    Each machine at two stamp scatters: none (a display's vsync is regular to
    microseconds, so a rounded stamp is the refresh grid itself and three
    refreshes read exactly 25.0 ms every time) and ±0.05 ms (a stamp that
    rounds the other way now and then). The check-skeptic found the first
    version ran only the first, and that at ±0.1 ms main's governor all but
    passes, since half the 25.0s then read 25.1: whether main is red depends
    on the screen's own scatter (46e-2, screenstamps.mjs reads it).
    Both are red on main, and a build is held to both.
  */
  const JITTERS = [0, 0.05];
  const machines = [...posters, ...calm];
  const at = (hz) => machines.flatMap((p) => JITTERS.map((jitter) => ({ ...p, name: `${p.name} ±${jitter} ms`, jitter,
    ...replayAt({ QualityGovernor, DrawGate, ladder, start, machine: p.machine, hz, seed: p.seed, jitter }) })));
  const at60 = at(60);
  const at120 = at(120);
  const where = (r) => `${seen(r.g.rung)} ${r.g.stepRate}/s`;
  const evenText = (r) => `${r.name}: ${r.skipped} skipped, ${r.uneven}/${r.holds} uneven`;
  const isPoster = (r) => r.name.startsWith('Poster');
  const undone = (moves) => moves.filter((m, i) => i > 0 && i < moves.length - 1
    && (m.index < moves[i - 1].index || m.stepRate > moves[i - 1].stepRate) && moves[i + 1].at - m.at < 10).length;
  /*
    What the GPU can give a plate on a screen of `hz` (PLAN 47p-7c-2n): the
    drawing every refresh and `rate` steps a second, as a share of the GPU's
    time, held to the share the 60 Hz budget was of a 60 Hz frame (9 ms of
    16.7, 54 %, `FAST_SCREEN_SHARE`), and since 53-5b-3 to the governor's one
    line read twice: the average frame under the refresh's share less 2 ms
    a refresh (11 ms at 60 Hz, 4.47 at 120.5, 3.4 at 144, 2.7 at 165), and
    the frame with the most steps in it under 11 ms. Written out here, not
    read from the governor, so a change to its line has to be made here too
    and say why (`Check changes:`). The controls
    below were first written to the 60 Hz budget in milliseconds, so a calm plate made its 60 Hz moves on every screen:
    light climbed to 512²@2 on a 120 Hz screen, 6 ms of drawing 120 times a
    second and 2.5 ms of step 60 times, 870 ms of GPU a second. This replay
    holds the loop for a frame's cost and no more, a shortcut it names (the
    header), so it never saw that as overload; the owner's new Mac did:
    Lava Lamp, on the 60 Hz budget, climbed to a 1024² that needed 94 % of
    its GPU, and every frame finished five refreshes after its submit
    (`npm run framecost`, 12-07). So the moves a calm plate makes at 60 Hz
    are held on another screen up to the first that would not fit there
    (`upToFit`), and none past it; the picture it keeps is the most the GPU
    can draw at that refresh, which is still the look first.
  */
  const fitsShare = (machine, rung, rate, hz) => {
    const m = machine(rung, rate, 0);
    // The average under (11 + 2) × 60 / hz − 2 ms, the stepping frame under 11 (PLAN 53-5b-3): upToFit is asked only of screens faster than 60 Hz.
    const most = Math.max(1, Math.ceil(rate / hz - 0.05));
    return m.draw + m.step * rate / hz < 13 * 60 / hz - 2 && m.draw + m.step * most < 11;
  };
  const upToFit = (moves, machine, hz) => {
    const i = moves.findIndex((m) => !fitsShare(machine, ladder[m.index], m.stepRate, hz));
    return i < 0 ? moves : moves.slice(0, i);
  };

  /*
    The instrument first, on the screen whose answer is known: at 60 Hz every
    machine is even after the opening (the 60 Hz lines in rungs.mjs count the
    same jumps with their own accumulator, and pass). An instrument that found
    jitter here would be measuring itself.
  */
  check('46e: at 60 Hz, through the real draw gate and step clock, every machine holds each image one step and skips none after the opening',
    at60.every((r) => r.skipped === 0 && r.uneven === 0 && r.holds > 0), at60.map(evenText).join('; '));

  /*
    The controls at 120 Hz: the plates that are even there today stay even,
    and land where they land at 60 Hz, the same rung and the same step rate,
    with no climb undone. Classic is the one that matters: its step frames
    take two refreshes, every frame steps, and the plate is even at sixty
    steps; a governor that counts a two-refresh frame as a miss gives sixty
    up, and one that wants 120 drawn frames gives up the grid next.
  */
  const calm120 = at120.filter((r) => !isPoster(r));
  check('46e: at 120 Hz the light, Classic and feather plates stay even, with no step skipped after the opening',
    calm120.every((r) => r.skipped === 0 && r.uneven === 0 && r.holds > 0), calm120.map(evenText).join('; '));
  /*
    Judged move by move, not at the end: the check-skeptic's 120 Hz-only spike
    on top of the sketch fix took feather's sixty away at 31.6 s and gave it
    back at 122 s, ninety seconds at half rate that an end-state comparison
    never saw. A calm machine makes the same moves at 120 Hz as at 60 Hz, to
    the same rung and step rate within a second; Poster, whose step rate is
    the thing at issue, never goes below the lowest rung it reaches at 60 Hz.
    These are relative to a 60 Hz run of the same build; a governor that
    spends the picture on both screens is the absolute 60 Hz lines' to catch
    in rungs.mjs ("a plate over the climb budget with every frame on time
    keeps sixty", which caught every line halved).
  */
  const movesText = (r) => r.moves.map((m) => `${m.at.toFixed(1)}s ${seen(ladder[m.index])} ${m.stepRate}/s`).join(' → ') || 'no moves';
  const sameMoves = (a, b) => a.length === b.length
    && a.every((m, i) => m.index === b[i].index && m.stepRate === b[i].stepRate && Math.abs(m.at - b[i].at) <= 1);
  const lowest = (r) => Math.max(r.g.rungIndex, ...r.moves.map((m) => m.index));
  /*
    With 46e-4 a calm plate on a 120 Hz screen may make one move more than at
    60 Hz, the last: the climb to 120 steps a second, once every rung it
    climbs at 60 Hz is climbed. Everything before it is the 60 Hz run's,
    move for move.
  */
  const before120 = (moves) => moves.length && moves[moves.length - 1].stepRate === 120 ? moves.slice(0, -1) : moves;
  check('46e: and at 120 Hz each calm plate makes the moves it makes at 60 Hz up to the first its GPU cannot draw 120 times a second (47p-7c-2n; then at most the climb to 120 steps), and Poster never drops below its 60 Hz picture, with no climb undone within 10 s',
    at120.every((r, i) => undone(r.moves) === 0
      && (isPoster(r) ? lowest(r) <= lowest(at60[i]) : sameMoves(before120(r.moves), upToFit(at60[i].moves, r.machine, 120)))),
    at120.map((r, i) => `${r.name}: ${movesText(r)} (60 Hz ${movesText(at60[i])})`).join('; '));

  /*
    And the screens that are not a whole multiple of 60 (46e-3): 90 Hz
    (sixty steps every 1.5 refreshes), 144 Hz (every 2.4) and 165 Hz (every
    2.75). Each has on-time frames longer than one step: 22.2 ms at 90, 20.8
    at 144, 24.2 at 165. The check-skeptic showed the first version of 46e's
    line (a step and a quarter, 20.83 ms, exactly three 144 Hz refreshes)
    giving up sixty on a plate whose every frame was on time. Measured here
    before these lines were written, main's 25 ms line at 165 Hz kept sixty
    for Classic and Poster while drawing 1275 and 535 steps two to a frame in
    three minutes; at 144 Hz Poster kept sixty and drew 44, as it still does
    (46e-5, owed below). So what is judged is the feature, not a move: no
    step skipped after the opening, and no machine on a lower rung than at
    60 Hz (a screen may cost a plate its step rate where it skips, never its
    grid or pixels). And the light and feather plates, which skip nothing on
    any screen, make the moves they make at 60 Hz, and Classic keeps sixty at
    144 Hz with no move, where its two- and three-refresh frames are on time:
    a line that reads a duration as a miss gives it up there. The evenness
    lines are not asked at these rates: with 2.4 refreshes a step no hold is
    one step's time, by construction.
  */
  const src144 = readFileSync('src/lib/governor.ts', 'utf8');
  const odd = [90, 144, 165].map((hz) => ({ hz, runs: at(hz) }));
  /*
    And the check-skeptic's case, which none of the machines above makes:
    on-time frames at 144 Hz of two and three refreshes, 13.9 and 20.8 ms,
    one step each. Classic's frames there are one and two refreshes and never
    meet a 20.8 ms line, so without this the first version of 46e's line (a
    step and a quarter, exactly 20.83) passed every line here. Fed to the
    governor directly, as the skeptic fed it (12 ms of GPU, over the climb
    budget, so only the miss share decides), stamps rounded as Chrome's for
    sixty seconds: it keeps sixty. With the first version it gave sixty up
    at 4.0 s.
  */
  const fed144 = new QualityGovernor(ladder, start, 0);
  {
    const R144 = 1000 / 144, cadence = [2, 3, 2, 3, 2];
    let refresh = 0, last = 0;
    for (let n = 0; refresh * R144 < 60_000; n++) {
      refresh += cadence[n % cadence.length];
      const t = Math.round(refresh * R144 * 10) / 10;
      fed144.sample((t - last) / 1000, 1, t / 1000, false, 12, 8, 1);
      last = t;
    }
  }
  check('46e-3: the governor fed sixty seconds of on-time 144 Hz frames of two and three refreshes, one step each, keeps sixty',
    fed144.stepRate === 60 && fed144.moveLog.every((m) => m.stepRate === 60),
    `${fed144.stepRate}/s, ${fed144.moveLog.length ? fed144.moveLog.map((m) => `${m.at.toFixed(1)} s ${m.why} → ${m.stepRate}/s`).join(', ') : 'no moves'}`);
  /*
    The same frames through the loop (a plate drawing 8 ms and stepping 7 at
    512² and one pixel, the rung it starts on) give sixty up at 4.0 s,
    "dropping", on main's 25 ms line as on this one, because one frame at a
    time this loop makes each wait out three refreshes and the plate falls
    behind for good; with a frame waiting behind it, it keeps sixty (46e-6,
    rungs-inflight.mjs). What is held here is that the screen costs it no
    step and no picture.
  */
  const dense = (rung) => ({ draw: 8.0 * rung.dpr ** 2, step: 7.0 * (rung.grid / 512) ** 2 });
  const denseAt = (hz) => JITTERS.map((jitter) => ({ name: `dense ±${jitter} ms`,
    ...replayAt({ QualityGovernor, DrawGate, ladder, start, machine: dense, hz, seed: 1, jitter }) }));
  const dense60 = denseAt(60), dense144 = denseAt(144);
  check('46e-3: and through the loop that plate skips no step at 144 Hz and ends on no lower rung than at 60 Hz',
    dense144.every((r, i) => r.skipped === 0 && lowest(r) <= lowest(dense60[i])),
    dense144.map((r, i) => `${r.name}: ${movesText(r)}, ${r.skipped} skipped (60 Hz ${movesText(dense60[i])})`).join('; '));
  const named = (runs, name) => runs.filter((r) => r.name.startsWith(name));
  // The 60 Hz run's lowest rung, or where its moves end once cut at the first the GPU cannot draw at `hz` (47p-7c-2n).
  const keptLowest = (r, i, hz) => {
    const kept = upToFit(at60[i].moves, r.machine, hz);
    return kept.length === at60[i].moves.length ? lowest(at60[i]) : Math.max(start, ...kept.map((m) => m.index));
  };
  check('46e-3: at 90, 144 and 165 Hz no plate ends on a lower rung than at 60 Hz, nor light and feather on one other than their 60 Hz moves reach up to the first the GPU cannot draw at that refresh (47p-7c-2n), and Classic keeps sixty at 144 Hz',
    odd.every(({ hz, runs }) => runs.every((r, i) => lowest(r) <= keptLowest(r, i, hz) && undone(r.moves) === 0
      && (!/^(light|feather)/.test(r.name) || sameMoves(r.moves, upToFit(at60[i].moves, r.machine, hz)))))
      && named(odd[1].runs, 'Classic').every((r) => r.moves.length === 0 && r.g.stepRate === 60),
    odd.map(({ hz, runs }) => `${hz} Hz: ` + runs.filter((r) => !isPoster(r)).map((r) => `${r.name}: ${movesText(r)}`).join('; ')).join(' | '));
  check('46e-3: at 90 and 165 Hz no plate skips a step after the opening',
    odd.filter(({ hz }) => hz !== 144).every(({ runs }) => runs.every((r) => r.skipped === 0)),
    odd.filter(({ hz }) => hz !== 144).map(({ hz, runs }) => `${hz} Hz: ` + runs.map((r) => `${r.name.replace(' ms', '')} ${r.skipped}`).join(', ')).join(' | '));
  /*
    Owed (46e-5): Poster at 144 Hz. Its on-time frame is two refreshes and
    its misses are three, 20.8 ms, the same length as an on-time frame of a
    plate one refresh slower, so no duration tells them apart; the step
    clock does, by drawing two steps in a frame, but only 44 times in three
    minutes, too rarely for the miss share to give the rate up. Main's state
    is the share fed by durations and two-step frames alone (no count of
    images held long against the step's own schedule), read from the source.
  */
  const p144 = named(odd[1].runs, 'Poster');
  line('144hz', '46e-5: Poster at 144 Hz skips no step after the opening',
    p144.every((r) => r.skipped === 0),
    p144.map((r) => `${r.name}: ${r.skipped} skipped, ${r.carried} carried, ${movesText(r)}`).join('; '),
    !readFileSync('src/lib/stepClock.ts', 'utf8').includes('this.carried++'));
  /*
    The carry is what fixed it, and only where it belongs (46e-5, the step
    clock): at 60 Hz every frame owes its own step and there is no frame
    without one to carry a step into, so a carry there would run the plate a
    step behind; none may happen on any machine. At 144 Hz Poster's late
    steps are carried (the line above would also pass on a governor that gave
    sixty up at once, which is not this build).
  */
  check('46e-5: no step is carried at 60 Hz on any machine, and at 144 Hz Poster\'s late steps are',
    at60.every((r) => r.carried === 0) && p144.every((r) => r.carried > 0),
    `60 Hz: ${at60.reduce((n, r) => n + r.carried, 0)} carried in all; 144 Hz Poster: ${p144.map((r) => r.carried).join(', ')}`);

  /*
    46e-4: 120 steps a second, and only where it is one step an image. At 60,
    90, 144 and 165 Hz no plate is ever at 120 (two steps an image, or five
    in six refreshes). At 120 Hz feather, the plate whose step and drawing at
    768² and two pixels fit in 4.5 ms (2.4 + 1.8), climbs to it after its
    rungs; light (6.0 + 2.5 at 512²@2) and Classic do not fit and keep sixty,
    and Poster gives sixty up as before. A governor that never offered 120
    fails the first half, one that offered it everywhere the second.
  */
  const at120Rate = (r) => r.g.stepRate === 120 || r.moves.some((m) => m.stepRate === 120);
  const elsewhere = [{ hz: 60, runs: at60 }, ...odd];
  /*
    Which plates fit is the share's (47p-7c-2n): feather after its rungs, and
    light, which at 120 Hz stays on 512²@1 (its 512²@2 is 870 ms of GPU a
    second there) where one step and the drawing are 4.0 ms of the 4.5. A
    plate fits if, on the rung its 60 Hz moves leave it at that screen, a
    frame of one step and the drawing fits the share; Classic and Poster do not.
  */
  const fits120 = (r, i) => {
    const kept = upToFit(at60[i].moves, r.machine, 120);
    const rung = kept.length ? ladder[kept[kept.length - 1].index] : ladder[start];
    return !isPoster(r) && fitsShare(r.machine, rung, 120, 120);
  };
  check('46e-4: 120 steps a second only on a 120 Hz screen, and there for the plates whose step and drawing fit its share (feather, light) and no other',
    at120.every((r, i) => (r.g.stepRate === 120) === fits120(r, i)) && at120.some((r, i) => fits120(r, i))
      && elsewhere.every(({ runs }) => runs.every((r) => !at120Rate(r))),
    `120 Hz: ${at120.filter(at120Rate).map((r) => r.name).join(', ') || 'none'} at 120/s; ` +
    elsewhere.map(({ hz, runs }) => `${hz} Hz: ${runs.filter(at120Rate).length} at 120/s`).join(', '));
  /*
    And let go of at once when the plate stops drawing every refresh: feather
    on 120 Hz, then a load from 60 s that makes each frame three times the
    work (12.6 ms, two refreshes). Within a second it is back at sixty, and in
    the three minutes after, it never climbs to 120 again: the retry clock and
    its doubling hold it off while the load stays.
  */
  const loaded = (rung, rate, t) => { const m = feather(rung); return t > 60_000 ? { draw: m.draw * 3, step: m.step * 3 } : m; };
  const spike = JITTERS.map((jitter) => ({ name: `feather loaded at 60 s ±${jitter} ms`,
    ...replayAt({ QualityGovernor, DrawGate, ladder, start, machine: loaded, hz: 120, seconds: 240, seed: 1, jitter }) }));
  const letGo = (r) => r.moves.find((m) => m.at > 60 && m.stepRate < 120);
  check('46e-4: a plate at 120 steps that stops drawing every refresh is back at sixty within a second, and stays there while the load does',
    spike.every((r) => r.moves.some((m) => m.at < 60 && m.stepRate === 120) && letGo(r) && letGo(r).at <= 61
      && !r.moves.some((m) => m.at > letGo(r).at && m.stepRate === 120) && r.g.stepRate !== 120),
    spike.map((r) => `${r.name}: ${movesText(r)}`).join('; '));

  /*
    The check-skeptic's cases. First the screen, apart from the budget: no
    plate above is light enough that only the screen keeps it off 120 at 144
    and 165 Hz (feather's 4.2 ms is over their shares of the budget anyway).
    wisp is (0.2 ms of drawing at one pixel, 0.25 ms a step at 512²: 1.4 ms
    at 768²@2, under even 240 Hz's 2.25 ms), so at 144 and 165 Hz only
    `fastScreen` holds it at sixty; and at 240 Hz, a whole multiple of 120,
    where 120 steps is one step every second refresh, it climbs. Then the
    budget, apart from the screen: mid (0.75 ms and 1.5 ms, 6.4 ms at
    768²@2) draws every refresh of a 120 Hz screen but is over 4.5 ms there,
    so it never climbs to 120 on that rung; a governor that judged 120
    against the 60 Hz budget's 9 ms passes every line above and fails this
    one. Since 47p-7c-2n the rung itself is held to the share too (768²@2 at
    sixty steps is 4.7 ms of a 120 Hz frame), so what is judged is that every
    mid run ends where its rung and rate fit the GPU's share at its screen.
  */
  const wisp = (rung) => ({ draw: 0.2 * rung.dpr ** 2, step: 0.25 * (rung.grid / 512) ** 2 });
  const mid = (rung) => ({ draw: 0.75 * rung.dpr ** 2, step: 1.5 * (rung.grid / 512) ** 2 });
  const runsOf = (name, machine, hz) => JITTERS.map((jitter) => ({ name: `${name} at ${hz} Hz ±${jitter} ms`, hz,
    ...replayAt({ QualityGovernor, DrawGate, ladder, start, machine, hz, seed: 1, jitter }) }));
  const wispOff = [60, 90, 144, 165].flatMap((hz) => runsOf('wisp', wisp, hz));
  const wispOn = [120, 240].flatMap((hz) => runsOf('wisp', wisp, hz));
  const midAt = [120, 240].flatMap((hz) => runsOf('mid', mid, hz));
  check('46e-4: a plate light enough for any screen is at 120 steps only on a whole multiple of 120 Hz (120, 240), and mid, over 4.5 ms on every rung that fits a 120 Hz frame, never is there, though it draws every refresh; every mid run ends where it fits the GPU\'s share',
    wispOff.every((r) => !at120Rate(r)) && wispOn.every((r) => r.g.stepRate === 120)
      && midAt.every((r) => fitsShare(mid, r.g.rung, r.g.stepRate, r.hz)) && midAt.filter((r) => r.hz === 120).every((r) => !at120Rate(r)),
    [...wispOff, ...wispOn, ...midAt].map((r) => `${r.name.replace(' ms', '')}: ${where(r)}`).join('; '));
  /*
    And a load that misses only now and then: feather from 60 s at 4.9 ms a
    frame, in the miss zone of a 120 Hz refresh, missing one frame in eight.
    The skeptic found the first version waited the 1.5 s of `DOWN_AFTER_S`
    for it and skipped 23 steps on the way, while sixty had the same picture
    at half the work; now a miss at 120 lets it go at once. Back at sixty
    within half a second, at most 4 steps skipped after the load came, and no
    climb back while it stays.
  */
  const nibble = (rung, rate, t) => (t > 60_000 ? { draw: 4.9 - 0.8 * (rung.grid / 512) ** 2, step: 0.8 * (rung.grid / 512) ** 2, share: 1 / 8 } : feather(rung));
  const nibbled = JITTERS.map((jitter) => {
    const whole = replayAt({ QualityGovernor, DrawGate, ladder, start, machine: nibble, hz: 120, seconds: 240, seed: 1, jitter });
    const before = replayAt({ QualityGovernor, DrawGate, ladder, start, machine: nibble, hz: 120, seconds: 60, seed: 1, jitter });
    return { name: `feather missing 1 in 8 from 60 s ±${jitter} ms`, ...whole, since: whole.skipped - before.skipped };
  });
  check('46e-4: a plate at 120 steps that misses one frame in eight is back at sixty within half a second, skipping at most 4 steps',
    nibbled.every((r) => r.moves.some((m) => m.at < 60 && m.stepRate === 120) && letGo(r) && letGo(r).at <= 60.5 && r.since <= 4
      && !r.moves.some((m) => m.at > letGo(r).at && m.stepRate === 120)),
    nibbled.map((r) => `${r.name}: let go ${letGo(r) ? letGo(r).at.toFixed(2) + ' s' : 'never'}, ${r.since} skipped since 60 s`).join('; '));

  /*
    The replay retypes the visualizer's catch-up cap (the GPU path's, where
    the frame interval caps it); if the loop's cap changes, this replay is no
    longer the loop, so the cap is read from the source and the replay must
    be brought along with it. The loop's source wherever it lives: the cap
    moved with the frame's clocks to src/engine/frame/tick.ts (PLAN 50c-7d-4),
    the governor's sample with the frame loop to src/engine/frame/loop.ts
    (PLAN 50c-7d-9), the cap's arithmetic to src/engine/frame/stepsOwed.ts with
    its interval read from the governor's `paceMs` (19ak-66i).
  */
  const viz = frameLoopSource();
  check('46e: the replay\'s catch-up cap is still the visualizer\'s (frame interval past 40 ms one step, past 24 two)',
    /paceMs > 40 \? 1 : paceMs > 24 \? 2 : maxCatchUp/.test(viz)
      && /governorRef\.current\?\.paceMs \?\? 16\.7/.test(viz) && /catchUpCap\(frameMsNow, simMsRef\.current, SIM_MAX_CATCHUP\)/.test(viz),
    'src/engine/frame/stepsOwed.ts: `paceMs > 40 ? 1 : paceMs > 24 ? 2 : maxCatchUp`, called from tick.ts with the governor\'s `paceMs`');
  // And it feeds the governor the step clock's `late` as the replay does (46e-5): without it the
  // live governor would not see a carried frame as late, and the 144 Hz line is red on that replay.
  check('46e-5: the visualizer hands the governor the step clock\'s late, as the replay does',
    /gpuStepMs, stepsThisFrame, stepClockRef\.current\?\.late\)/.test(viz),
    'src/engine/frame/loop.ts: `governorRef.current.sample(…, stepsThisFrame, stepClockRef.current?.late)`');

  /*
    47p-7c-2n: Lava Lamp on the owner's new Mac, 120.5 Hz, one pixel (the
    framecost run's window, 1440×900 at 1x). Measured there (`npm run
    framecost`, 12-07): at 768² a step 5.7 ms (solver 4.8, surface height
    0.9) and the drawing 1.3; at 1024² a step 12.8 (10.9 and 1.9), 2.25×
    the 768² step for 1.78× the cells (the cache cliff `workAt` warns of),
    the drawing 1.5 to 2.3. The governor on the 60 Hz budget took 1024²
    from 768² (predicted 1.3 + 10.2 × ½ = 6.4 ms a frame, under 9) and held
    it with the whole GPU 94% busy, frames done 47.5 ms after their submit
    and 1745 refreshes a minute missed, its average frame 8 to 16 ms. On
    the share it does not climb (6.4 of 4.5 ms), and Chemical Clock's
    1024² (a step 3.5 ms at 768², drawing 1.2: 4.3 ms) still does.
  */
  const { rungs: mac1x } = ladderAt('local', 'strong', 1, { width: 1440, height: 900 });
  const at768 = mac1x.findIndex((r) => r.grid === 768 && r.dpr === 1);
  const has1024 = mac1x.some((r) => r.grid === 1024);
  const onMac = (step768, draw, step1024) => (rung) => ({ draw: draw * rung.dpr ** 2, step: rung.grid === 1024 ? step1024 : step768 * (rung.grid / 768) ** 2 });
  const lavaMac = onMac(5.7, 1.3, 12.8), clockMac = onMac(3.5, 1.2, 6.2);
  const macRun = (machine, seed) => replayAt({ QualityGovernor, DrawGate, ladder: mac1x, start: at768, machine, hz: 120.5, seconds: 120, seed });
  const lavaRuns = [1, 2].map((seed) => macRun(lavaMac, seed)), clockRuns = [1, 2].map((seed) => macRun(clockMac, seed));
  const macText = (r) => r.moves.map((m) => `${m.at.toFixed(1)}s ${seen(mac1x[m.index])} ${m.stepRate}/s`).join(' → ') || 'no moves';
  check('47p-7c-2n: on the owner\'s 120 Hz screen Lava Lamp, opened at 768², never takes the 1024² its GPU cannot draw 120 times a second; Chemical Clock still does',
    at768 >= 0 && has1024 && lavaRuns.every((r) => ![r.g.rung, ...r.moves.map((m) => mac1x[m.index])].some((x) => x.grid === 1024))
      && clockRuns.every((r) => r.g.rung.grid === 1024),
    `ladder ${mac1x.map(seen).join(' ')}; Lava ${lavaRuns.map(macText).join('; ')}; Chemical Clock ${clockRuns.map(macText).join('; ')}`);
  /*
    And the GPU's own word (`lagMs`, `LAG_BEHIND`): fed what the Mac read,
    120 Hz frames on time with the GPU's work done 47.5 ms after their
    submit, the governor gives something up within the settling period and
    a second and a half; fed Chemical Clock's 9.5 ms (1.1 refreshes) for a
    minute it moves nothing; and a plate at 1.6 refreshes, fast and under its
    budget in every other way, never climbs (`LAG_CLIMB`). With no lag (0,
    an engine that cannot say) the same frames climb, so the line is the lag.
  */
  const fedLag = (lagMs, seconds = 60) => {
    const g = new QualityGovernor(mac1x, at768, 0);
    const R = 1000 / 120.5;
    for (let k = 1, last = 0; k * R < seconds * 1000; k++) {
      const t = Math.round(k * R * 10) / 10;
      const steps = k % 2;
      g.hearLag(lagMs);
      g.sample((t - last) / 1000, 0.5, t / 1000, false, 1.0 + 2.0 * steps, 2.0, steps, false);
      last = t;
    }
    return g;
  };
  const behind = fedLag(47.5), onTime = fedLag(9.5), queued = fedLag(13.3), free = fedLag(0);
  const firstMove = (g) => g.moveLog[0];
  const lagText = (name, g) => `${name}: ${g.moveLog.map((m) => `${m.at.toFixed(1)} s ${m.why} ${seen(mac1x[m.rung])} ${m.stepRate}/s`).join(', ') || 'no moves'}`;
  check('47p-7c-2n: a GPU 47.5 ms behind its submits on a 120 Hz screen gives something up within 4.5 s; at Chemical Clock\'s 9.5 ms nothing moves down; at 1.6 refreshes nothing climbs, where with no lag reading it climbs',
    firstMove(behind)?.why === 'dropping' && firstMove(behind).at <= 4.5
      && onTime.moveLog.every((m) => m.why === 'fast') && queued.moveLog.length === 0 && free.moveLog.some((m) => m.why === 'fast'),
    [lagText('47.5 ms', behind), lagText('9.5 ms', onTime), lagText('13.3 ms', queued), lagText('none', free)].join('; '));
  /*
    But a lag the plate does not make is not the plate's to drain (PLAN
    47p-7c-2n-b, `LAG_FOLLOWS`). The owner's show on 12-21, the MacBook Pro
    with the projector's window open, Auto at 256² and thirty steps on every
    look: a lag that stays three refreshes whatever the plate costs (the
    window's, the compositor's) read as the GPU behind its submits on every
    rung, so each move down was followed by another, 16 s from the top to
    the floor, and no climb was ever let through. Fed here as the plate's
    own work plus a constant 25 ms, Chemical Clock's costs: the governor
    walks down the ladder once, the settled lag never follows the work down,
    and at the floor every move of that walk is taken back ('outside'), so
    the plate ends on the rung it opened on or above, at sixty. A lag that is
    the plate's (twelve times its work, a GPU queueing its own frames) falls
    with the work: its drops stand and none is taken back. The 47.5 ms above
    still sinks the plate, and should: its work is fed fixed, the same on
    every rung, so no move lowers the work and the test has nothing to judge.
  */
  const fedWork = (outside, perWork, seconds = 120, g = new QualityGovernor(mac1x, at768, 0), t0 = 0) => {
    const R = 1000 / 120.5;
    let acc = 0;
    for (let k = 1, last = t0 * 1000; k * R < seconds * 1000; k++) {
      const t = t0 * 1000 + Math.round(k * R * 10) / 10;
      acc += g.stepRate / 120.5;
      const steps = Math.floor(acc);
      acc -= steps;
      const { draw, step } = clockMac(g.rung);
      const gpu = draw + step * steps;
      g.hearLag(outside + perWork * gpu);
      g.sample((t - last) / 1000, 0.5, t / 1000, false, gpu, step, steps, false);
      last = t;
    }
    return g;
  };
  /*
    Each half has to be able to fail. The outside walk is read at its first
    'outside' entry, not only at the end: a governor that kept the floor's
    rung and only climbed back by ordinary means would end at 1024² too, so
    the entry itself must put the plate back on the rung it opened on, at
    sixty, within 30 s. The own-lag half needs a lag that is the plate's and
    still walks to the floor, since the floor is the only place 'outside'
    can be said: sixty times the work does (twelve stops at 512²@0.75, where
    a verdict that never believed the lag would pass unseen). And the lag
    found outside is the machine's, so it carries to the next look: a look
    change on the same 25 ms walks down nothing.
  */
  const outsideLag = fedWork(25, 0), ownLag = fedWork(0, 12), ownFloor = fedWork(0, 60);
  const carried = fedWork(25, 0, 60, QualityGovernor.carry(outsideLag, mac1x, at768, 120), 120);
  const firstOutside = outsideLag.moveLog.find((m) => m.why === 'outside');
  const bottom = mac1x.length - 1;
  check('47p-7c-2n-b: a constant 25 ms lag outside the plate does not sink it: the walk down is taken back in one move to the rung it opened on, at sixty, within 30 s, and stays at or above it; the next look does not walk down again; a lag that is the plate\'s own (twelve, sixty times its work) keeps its drops, to the floor if it must, none taken back',
    firstOutside?.rung === at768 && firstOutside.stepRate === 60 && firstOutside.at <= 30
      && outsideLag.rungIndex <= at768 && outsideLag.stepRate >= 60
      && !carried.moveLog.some((m) => m.why === 'dropping' || m.why === 'outside')
      && ownLag.moveLog.some((m) => m.why === 'dropping') && !ownLag.moveLog.some((m) => m.why === 'outside') && (ownLag.rungIndex > at768 || ownLag.stepRate < 60)
      && ownFloor.rungIndex === bottom && !ownFloor.moveLog.some((m) => m.why === 'outside'),
    [lagText('25 ms outside', outsideLag), lagText('next look', carried), lagText('12× work', ownLag), lagText('60× work', ownFloor)].join('; '));

  /*
    The owed lines: Poster at 120 Hz does what it does at 60 Hz. Main's state
    is its miss line in 60 Hz milliseconds, read from the source: while that
    line is there these two are owed; the day it changes they pass or are red.
  */
  const src = readFileSync('src/lib/governor.ts', 'utf8');
  const mainState = src.includes('const MISSED_MS = 25;')
    && src.includes('this.missShare += ((frameMs > MISSED_MS ? 1 : 0) - this.missShare) * MISS_K;');
  const p120 = at120.filter(isPoster);
  line('120hz', '46e: Poster at 120 Hz skips no step after the opening and holds every image one step (at most 1 % uneven), at any share of missed refreshes',
    p120.every((r) => r.skipped === 0 && r.uneven <= 0.01 * r.holds && r.holds > 0), p120.map(evenText).join('; '), mainState);
  line('120hz', '46e: and gives sixty up within 6 s of opening, as it does at 60 Hz',
    p120.every((r) => r.moves.length > 0 && r.moves[0].at <= 6 && r.moves[0].stepRate === 30),
    p120.map((r) => `${r.name}: ${r.moves.length ? `${r.moves[0].at.toFixed(1)} s → ${r.moves[0].stepRate}/s` : 'never'}`).join('; '), mainState);
}
