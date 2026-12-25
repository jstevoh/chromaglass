/*
 * What a helper check's own draws looked like to the engine's draw gate
 * (19ak-77c), shared by `npm run enginehelper`, `enginehop` and `helperfilm`.
 *
 * What was reported. Those three went red on the 120 Hz Mac's nightly shard
 * and stayed green on the 60 Hz Mac and in the cloud, on the same commit:
 * enginehelper's surfaces-of-the-app grab "again after 1 wall frames (bar
 * 4)", enginehop's two bare runs 7.5 levels apart where they should be the
 * same picture, helperfilm's "28 of 30 drawn, 2 dropped (bar 0)". Each reads
 * as draws the helper was asked for and the engine did not make, and under
 * `?lockstep=1` a frame not made is a step not taken, so two runs of the same
 * lines end on different plates.
 *
 * Why the engine would turn a draw down. The checks ask for the next draw
 * the moment the last one is answered, with no stamp of a refresh (they have
 * no display). The gate (src/lib/drawGate.ts) takes each ask's time as a
 * refresh all the same, keeps the median of the last eight gaps, and when
 * that median sits within 0.15 ms of 1000/120 or 1000/240 it reads a 120 or
 * 240 Hz screen showing a sixty-step plate and draws once an image, at most
 * every 13.3 ms. On a Mac whose GPU answers a 256 px frame in four or eight
 * milliseconds that is three asks in four, or one in two, turned down. The
 * gate has two more reasons to hold (two clocks at once; the frames-ahead
 * cap), and neither the checks' red lines nor the helper's report said which
 * one it was, or whether it was the gate at all.
 *
 * So this prints what was only inferred: how far apart the asks were (from
 * the time each `drawn` answer carries, the one the engine was handed), how
 * many came back undrawn, and the gate's own count of what it held and what
 * the cap held, from the helper's lane report (`app.gate`, read off the
 * engine's debug report in scripts/dawnplate-app.ts). It is a line of
 * numbers beside the bars, never a bar: the bars on what was drawn stay
 * where they are, and this says why one of them went.
 */

/** The gaps between the frame times of a run's `drawn` answers (ms), and how many came back undrawn. */
export function drawGaps(got) {
  const frames = got.filter((m) => m && m.drawn !== undefined && typeof m.ts === 'number');
  const gaps = frames.slice(1).map((m, i) => m.ts - frames[i].ts).sort((a, b) => a - b);
  return {
    frames: frames.length,
    undrawn: frames.filter((m) => m.drew === false).length,
    median: gaps.length ? gaps[gaps.length >> 1] : NaN,
    least: gaps.length ? gaps[0] : NaN,
    most: gaps.length ? gaps[gaps.length - 1] : NaN,
  };
}

/**
 * One line for a run: the asks' spacing, what came back undrawn, and the gate's
 * and the frame clock's own counts from the helper's lane report (`lane.app.gate`,
 * `lane.clock`). A helper too old to report its gate prints "no gate report",
 * so a missing count is never read as a zero.
 */
export function drawsLine(got, lane) {
  const g = drawGaps(got), gate = lane?.app?.gate, clock = lane?.clock;
  const f = (v) => (Number.isFinite(v) ? v.toFixed(2) : '?');
  const held = gate
    ? `the gate drew ${gate.drawn ?? '?'} and held ${gate.held ?? '?'} (the frames-ahead cap ${gate.ahead ?? 'none'}) at a refresh of ${f(gate.refreshMs)} ms${gate.twoClocks ? ', two clocks' : ''}`
    : 'no gate report';
  const stamps = clock ? `; ${clock.stamped} stamped, ${clock.unstamped} unstamped` : '';
  return `${g.frames} draws asked ${f(g.median)} ms apart at the median (${f(g.least)} to ${f(g.most)}), ${g.undrawn} came back undrawn; ${held}${stamps}`;
}
