/**
 * The pacing replay with the GPU working behind the loop, and on a screen's
 * own recorded refreshes (PLAN.md 46e-2, 46e-6), run by `npm run rungs`
 * through `owedLines` and written in a module beside rungs-120.mjs because
 * that one is past 40 KB.
 *
 * What was reported (46e-6). A plate that draws 8 ms and steps 7, on a 144 Hz
 * screen, gives sixty steps a second up at 4.0 s through `replayAt`, though a
 * governor fed the very same frames keeps it; the plan called it "a miss
 * counted in the opening", costing nothing.
 *
 * What it was. Not one frame, and not the governor. `replayAt` let the loop
 * have one frame on the GPU at a time and made it wait out whole refreshes: a
 * frame of 15 ms on a 6.94 ms refresh takes three, 20.8 ms, and a step is due
 * every 16.7. So that machine draws at most 48 frames a second for sixty steps
 * (44, with the longer frames that catch up) and falls behind for good, and the
 * governor is right to give sixty up on it. (No step was counted as skipped
 * because the count opens at ten seconds, six after the move.) The machine is
 * what was wrong: 8 ms and 7 ms, sixty times a second, is nine tenths of a
 * GPU, and a GPU with another frame waiting starts it the moment it has
 * finished this one. The holding was the replay's.
 *
 * What the app does. The loop hands over a frame and is asked for another
 * at the next refresh, with the last still on the GPU; the frames are done one
 * after another, and each comes on screen at the first refresh after it is
 * done. In the Mac app, which is what plays a show, `FramesAhead` caps them at
 * two, so `depth` 2 here drives the gate through that same class. On the web
 * and in Electron nothing of ours caps them (Chromium answers too late to
 * count on, framesAhead.ts) and what the browser itself does about a queue is
 * not modelled: these lines are about the Mac app. The governor hears the wait as the renderer
 * tells it (`hearLag`), since a lag is how it learns of a queue that grows.
 * Nothing about the waiting is measured: on time is on time in this model, and
 * a compositor's own frame of delay is the same for every image and moves no
 * hold.
 *
 * And the screen (46e-2). The refreshes the replay ran on were made up.
 * `npm run stutter -- --stamps FILE` records a real screen's, and
 *
 *   npm run rungs -- --stamps=FILE
 *
 * reads them (screenstamps.mjs) and replays every machine here on them, one
 * and two frames deep, beside the same machine on the made grid. For each look
 * the recording holds it also replays the costs the governor measured there,
 * one deep, two deep and with no cap, and prints the frames a second and steps
 * drawn in pairs beside what the app itself did. The recording is of the page
 * in Chromium, which has no cap, so the last is the one to compare it with; it
 * says how near this model comes to a real loop at all. That is a report
 * and not a bar. The bars below need no recording: the reader is held to
 * stamps made with known answers.
 */

import { readFileSync } from 'node:fs';
import { replayAt } from './rungs-120.mjs';
import { apart, readStamps, readingText } from './screenstamps.mjs';

/** Stamps with a known answer: `parts` of { hz, seconds }, `jitter` ms either way, one refresh in `drop` missing, rounded to 0.1 ms as Chrome's are. */
function madeStamps(parts, { jitter = 0, drop = 0, seed = 5 } = {}) {
  let x = seed;
  const next = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32; };
  const out = [];
  let at = 1000, dropped = 0, n = 0;
  for (const { hz, seconds } of parts) {
    const count = Math.round(hz * seconds);
    for (let i = 0; i < count; i++, n++) {
      // Never the first few of a part, so the count wanted is the count made.
      if (drop && i > 20 && i < count - 20 && n % drop === 0) dropped++;
      else out.push(Math.round((at + jitter * (next() * 2 - 1)) * 10) / 10);
      at += 1000 / hz;
    }
  }
  return { stamps: out, dropped };
}

export function linesInFlight({ check, ladderAt, QualityGovernor, DrawGate }) {
  const { rungs: ladder, start } = ladderAt('local', 'strong', 2);
  // The machines of rungs-120.mjs at the same costs: dense is 46e-6's plate, Poster the one that misses at random.
  const of = (draw, step, share) => (rung) => ({ draw: draw * rung.dpr ** 2, step: step * (rung.grid / 512) ** 2, share });
  const poster = (rung, rate) => ({
    draw: 4.0 * rung.dpr ** 2, share: 1 / 8,
    step: rung.grid === 768 ? 25.1 : rung.grid === 512 ? (rate === 60 ? 9.8 : 8.2) : 8.2 * (rung.grid / 512) ** 2,
  });
  const dense = of(8, 7), classic = of(5.8, 7.1), light = of(1.5, 2.5), feather = of(0.6, 0.8);
  const machines = { dense, Poster: poster, Classic: classic, light, feather };
  const run = (machine, hz, depth, more = {}) => replayAt({ QualityGovernor, DrawGate, ladder, start, machine, hz, depth, ...more });
  const perS = (r, seconds = 180) => (r.drawn / seconds).toFixed(0);
  const moves = (r) => r.moves.map((m) => `${m.at.toFixed(1)}s ${ladder[m.index].grid}²@${ladder[m.index].dpr} ${m.stepRate}/s`).join(' → ') || 'no moves';
  const text = (r) => `${moves(r)}, ${perS(r)} frames/s, ${r.skipped} skipped, ${r.seenUneven}/${r.seenHolds} held unevenly on screen, lag ${r.g.lagMs.toFixed(1)} ms`;
  const gaveUp = (r) => r.moves.some((m) => m.stepRate < 60);

  /*
    46e-6, both halves. One frame at a time first, so that what was reported
    stays reproduced and its cause stays written down: the plate cannot draw
    sixty frames a second there, and does lose sixty. Then the same plate with
    the next frame waiting behind this one: sixty kept, nothing skipped, and
    more than sixty frames drawn. If the first ever stops giving sixty up the
    second has nothing to show, and this should be read again.
  */
  const one = [0, 0.05].map((jitter) => run(dense, 144, 1, { jitter, seconds: 4 }));
  const alone = [0, 0.05].map((jitter) => run(dense, 144, 1, { jitter }));
  check('46e-6: one frame on the GPU at a time, a plate of 8 ms and 7 cannot draw sixty frames a second at 144 Hz, and gives sixty steps up for it',
    one.every((r) => r.drawn / 4 < 55) && alone.every(gaveUp),
    `${one.map((r) => `${perS(r, 4)} frames/s in the first 4 s`).join(', ')}; ${alone.map(moves).join('; ')}`);
  const two = [0, 0.05].map((jitter) => run(dense, 144, 2, { jitter }));
  check('46e-6: with the Mac app’s cap of two frames, the next waiting behind this one, the same plate keeps sixty at 144 Hz, makes no move, skips no step, and the governor hears the wait',
    two.every((r) => r.moves.length === 0 && r.g.stepRate === 60 && r.skipped === 0 && r.drawn / 180 > 60 && r.g.lagMs > 15),
    `${two.map(text).join('; ')} (no hold is even there: a step’s 16.7 ms is no whole number of 6.94 ms refreshes)`);

  /*
    The lag above is the frame's own 15 ms and what it waited: 0 would be a
    governor that is never told of the queue.

    A queue that hid an overload would pass the line above for the wrong
    reason. 13 ms and 11 is 1,440 ms of GPU for sixty of each: no depth makes
    that fit, and the governor has to give it up, at two deep as at one.
  */
  const over = [60, 120, 144].map((hz) => ({ hz, r: run(of(13, 11), hz, 2) }));
  check('46e-2: two frames deep, a plate the GPU cannot give sixty (13 ms and 11) still gives it up within ten seconds on every screen',
    over.every(({ r }) => r.moves.some((m) => m.stepRate < 60 && m.at < 10)), over.map(({ hz, r }) => `${hz} Hz ${text(r)}`).join('; '));

  /*
    And the calm plates at 60 and 120 Hz, where one deep was already right:
    two deep they make the same moves, skip nothing, and every image is on
    screen for one step's time. Classic at 120 Hz is why the last is judged on
    screen: two deep it draws ninety frames a second, so no two of its steps
    are drawn 16.7 ms apart and every one of them is seen for 16.7 ms.
  */
  const calm = [60, 120].flatMap((hz) => ['Classic', 'light', 'feather'].map((name) => ({ name: `${name} ${hz} Hz`, a: run(machines[name], hz, 1), b: run(machines[name], hz, 2) })));
  check('46e-2: two frames deep, Classic, light and feather move as they do one deep at 60 and 120 Hz, skip no step, and hold every image on screen for one step',
    calm.every(({ a, b }) => moves(a) === moves(b) && b.skipped === 0 && b.seenUneven === 0 && b.seenHolds > 5000), calm.map(({ name, b }) => `${name}: ${text(b)}`).join('; '));

  /* The reader, against stamps whose answer is known: a rate that is not the nominal one, the scatter it was given, the refreshes taken out. */
  const known = [
    { hz: 120.5, jitter: 0, drop: 0 }, { hz: 120, jitter: 0.05, drop: 0 }, { hz: 120, jitter: 0.1, drop: 97 }, { hz: 59.94, jitter: 0.3, drop: 211 }, { hz: 143.86, jitter: 0.02, drop: 500 },
  ].map((k) => { const made = madeStamps([{ hz: k.hz, seconds: 60 }], k); return { ...k, dropped: made.dropped, r: readStamps(made.stamps) }; });
  check('46e-2: a screen’s stamps read back at the rate, the scatter and the missed refreshes they were made with',
    known.every(({ hz, jitter, dropped, drop, r }) => r && r.stretches.length === 1 && Math.abs(r.hz - hz) < 0.01 && Math.abs(r.scatterMs - jitter) < 0.01
      && r.missed === dropped && r.strays === 0 && (drop === 0) === (dropped === 0)),
    known.map(({ hz, jitter, dropped, r }) => `made ${hz} Hz ±${jitter}, ${dropped} missed: ${readingText(r)}`).join('; '));

  /* A panel that changes its rate, and not a page missing every other refresh: three stretches, at the times they were made. */
  const parts = [{ hz: 120, seconds: 20 }, { hz: 60, seconds: 5 }, { hz: 80, seconds: 5 }, { hz: 120, seconds: 10 }];
  const changed = madeStamps(parts, { jitter: 0.05, drop: 97 });
  const changing = readStamps(changed.stamps);
  check('46e-2: a panel that goes from 120 Hz to 60, 80 and back is read as four rates, and only the refreshes taken out are missed',
    changing.stretches.length === 4 && changing.stretches.every((s, i) => Math.abs(s.hz - parts[i].hz) < 0.1 && Math.abs(s.seconds - parts[i].seconds) < 0.1)
      && Math.abs(changing.hz - 120) < 0.01 && changed.dropped > 0 && changing.missed === changed.dropped, `${changed.dropped} taken out: ${readingText(changing)}`);
  /*
    One interval of 12 ms in a grid of 8 moves the grid under it. It is said
    once, as one, and is not smeared over the stamps on either side as a
    scatter they do not have (1.7 ms, before the line was started afresh there).
  */
  const slipped = readStamps(Array.from({ length: 200 }, (_, i) => i * 8 + (i > 100 ? 4 : 0)));
  check('46e-2: one interval off the grid is counted as one, and put on no other stamp as scatter',
    slipped.strays === 1 && slipped.missed === 0 && slipped.scatterMs < 0.01, readingText(slipped));
  check('46e-2: too few stamps, stamps that go back, and intervals that never repeat are refused, not read',
    [null, [], [0, 8, 16], [...Array.from({ length: 12 }, (_, i) => i * 8), ...Array.from({ length: 10 }, (_, i) => 84 + i * 8)], Array.from({ length: 200 }, (_, i) => i * 14 + (i % 2) * 6)].every((s) => readStamps(s) === null), 'five runs, all null');

  /*
    And the replay on a recording is the replay: twenty seconds of a made
    120 Hz screen, its missed refreshes put back (a stamp the empty page did
    not get is still a refresh of the panel), looped for the three minutes,
    gives Classic, light and feather what the made grid gives them.
  */
  const recorded = readStamps(madeStamps([{ hz: 120, seconds: 20 }], { jitter: 0.05, drop: 97 }).stamps).screen;
  // The stamps the loop is told, against the refreshes they stand for: made ±0.05 ms, so a third each early, late and within a sixtieth of a millisecond.
  const offs = Array.from({ length: 2000 }, (_, i) => recorded.at(i) - recorded.edge(i));
  const heard = [offs.filter((d) => d < -1 / 60), offs.filter((d) => Math.abs(d) <= 1 / 60), offs.filter((d) => d > 1 / 60)].map((l) => l.length / offs.length);
  const on = ['Classic', 'light', 'feather'].flatMap((name) => [1, 2].map((depth) => ({
    name: `${name} ${depth} deep`, a: run(machines[name], 120, depth, { jitter: 0.05 }), b: run(machines[name], recorded.hz, depth, { screen: recorded }),
  })));
  check('46e-2: twenty recorded seconds of a 120 Hz screen, looped, replay as the made 120 Hz grid does, scatter and all',
    heard.every((n) => n > 0.2) && on.every(({ a, b }) => moves(a) === moves(b) && b.skipped === 0 && b.seenUneven === 0 && Math.abs(a.drawn - b.drawn) <= 5), on.map(({ name, a, b }) => `${name}: ${moves(b)}, ${b.drawn} drawn (made ${a.drawn})`).join('; ') + `; stamps told early, on time and late: ${heard.map((n) => `${(n * 100).toFixed(0)} %`).join(', ')}`);

  // `--stamps=FILE`, or `--stamps FILE` as stutter takes it.
  const argv = process.argv, i = argv.indexOf('--stamps');
  const file = argv.find((a) => a.startsWith('--stamps='))?.slice('--stamps='.length) ?? (i > 0 ? argv[i + 1] : undefined);
  if (i > 0 && !file) throw new Error('--stamps needs the file `npm run stutter -- --stamps FILE` wrote');
  if (file) report(file, { ladder, machines, run, text });
}

/** `--stamps=FILE`: what a real screen's refreshes do to every machine, and how near each depth comes to what the app did. */
function report(file, { ladder, machines, run, text }) {
  const { screen: stamps, looks = {}, headed } = JSON.parse(readFileSync(file, 'utf8'));
  if (!headed) throw new Error(`${file}: not recorded in a window, so its refreshes are a clock headless Chromium keeps for itself`);
  const reading = readStamps(stamps);
  console.log(`\n${file}: ${readingText(reading)}`);
  if (!reading) throw new Error(`${file}: no screen in it to replay on`);
  const { screen } = reading;
  for (const [name, machine] of Object.entries(machines)) for (const depth of [1, 2]) {
    console.log(`  ${name}, ${depth} deep\n    recorded  ${text(run(machine, screen.hz, depth, { screen }))}\n    made      ${text(run(machine, screen.hz, depth, { jitter: 0.05 }))}`);
  }
  for (const [look, { stamps: own, ticks }] of Object.entries(looks)) {
    // The seconds the governor spent on the rung and rate it held longest: its costs there, and what the app drew on them.
    const settled = ticks.slice(10).filter((t) => t.drawMs > 0 && t.stepMs > 0);
    const state = (t) => `${t.rung} ${t.stepRate}`;
    const tally = new Map();
    for (const t of settled) tally.set(state(t), (tally.get(state(t)) ?? 0) + 1);
    const held = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0];
    const here = settled.filter((t) => state(t) === held);
    if (here.length < 10) { console.log(`  ${look}: under ten settled seconds with both costs measured, nothing to replay`); continue; }
    const mid = (key) => here.map((t) => t[key]).sort((a, b) => a - b)[here.length >> 1];
    const rung = { grid: here[0].grid, dpr: here[0].dpr };
    const draw = mid('drawMs'), step = mid('stepMs'), a = ticks[10], b = ticks.at(-1);
    // From the eleventh second, as the ticks are: the page's stamps start while it is still loading.
    const kept = own.filter((t) => t >= a.at * 1000 && t <= b.at * 1000);
    const count = (t, from) => t.frames.slice(from).reduce((x, y) => x + y, 0);
    const spread = apart(kept, screen.hz).map((s) => `${(s * 100).toFixed(1)} %`).join(', ');
    console.log(`  ${look}: ${held}/s held longest, ${draw.toFixed(1)} ms of drawing and ${step.toFixed(1)} a step\n    the app   ${((count(b, 0) - count(a, 0)) / (b.at - a.at)).toFixed(0)} frames/s, `
      + `${count(b, 2) - count(a, 2)} frames of two steps in ${(b.at - a.at).toFixed(0)} s; its page's stamps one, two, three and more refreshes apart: ${spread}`);
    const machine = (r) => ({ draw: draw * (r.dpr / rung.dpr) ** 2, step: step * (r.grid / rung.grid) ** 2 });
    for (const depth of [1, 2, Infinity]) console.log(`    ${depth === Infinity ? 'no cap, as the page ran' : `${depth} deep`}    ${text(run(machine, screen.hz, depth, { screen }))}`);
  }
  console.log(`  (ladder ${ladder.map((r) => `${r.grid}²@${r.dpr}`).join(', ')}; a look that ran on a rung this one lacks is replayed from its opening rung)`);
}
