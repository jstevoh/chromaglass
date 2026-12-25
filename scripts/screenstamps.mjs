/**
 * A screen's own clock, read off a run of its requestAnimationFrame stamps
 * (PLAN.md 46e-2). `npm run stutter -- --stamps FILE` records them on a real
 * screen, `npm run rungs -- --stamps=FILE` replays the governor on them.
 *
 * Why it exists. The pacing replay (`replayAt`, rungs-120.mjs) made its
 * refreshes up: a perfect grid, scattered by a figure nobody had measured
 * (±0.05 ms, because at ±0.1 ms the fault it was written for all but hid).
 * How far a real panel's stamps sit off their grid, how often a refresh goes
 * missing on a page that does nothing, and whether the panel changes its rate
 * under it (a ProMotion one may) are facts about a screen, and
 * this reads the three of them apart.
 *
 * How they are told apart. A lone long interval is a missed refresh; eight or
 * more equal ones in a row (`RUN`) are the panel at another rate. On a page
 * that does work the second could also be a page missing every other refresh,
 * which is why the recording is of an empty one (`recordScreen`, stutter.mjs).
 * The scatter is what is left of each stamp after a straight line through its
 * stretch, so a refresh of 8.299 ms against a nominal 8.333 is a rate and not
 * a scatter; and what Chrome's own rounding puts there (a tenth of a
 * millisecond, spread evenly, is 0.029 ms rms) is taken out, because the
 * replay rounds for itself.
 *
 * Plain JavaScript with no imports: stutter.mjs runs it in node as it stands.
 */

/** Equal intervals in a row that make a rate and not an accident: 67 ms at 120 Hz. Eight misses in a row on an empty page are not chance. */
const RUN = 8;
/** Two intervals are equal within this share of the longer or this many ms, whichever is more: a rounded pair can differ by 0.2 with no scatter at all. */
const SAME = 0.06, SAME_MS = 0.5;
/** An interval this far (in refreshes) from a whole number of them is off the grid, and the line starts again after it. */
const OFF_GRID = 0.2;

const same = (a, b) => Math.abs(a - b) <= Math.max(SAME_MS, SAME * Math.max(a, b));
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];

/** What the stamps are rounded to, ms: 0.1 where every one is a whole tenth (Chrome on a page that is not isolated), otherwise 0. */
function tickOf(stamps) {
  return stamps.every((t) => Math.abs(t * 10 - Math.round(t * 10)) < 1e-3) ? 0.1 : 0;
}

/** The least-squares line through (index, stamp): where refresh 0 fell, and the ms between refreshes. */
function lineThrough(points) {
  const n = points.length;
  const mi = points.reduce((s, p) => s + p.i, 0) / n, mt = points.reduce((s, p) => s + p.t, 0) / n;
  let up = 0, down = 0;
  for (const p of points) { up += (p.i - mi) * (p.t - mt); down += (p.i - mi) ** 2; }
  const ms = up / down;
  return { ms, at0: mt - ms * mi };
}

/**
 * Read a run of stamps (ms). Returns
 *   stretches  each run at one rate: { hz, ms, from, seconds, refreshes, missed }, `from` in ms from the first stamp;
 *   hz         the rate held longest;
 *   scatterMs  the half-width of an even spread as wide as the stamps' own, their rounding taken out: `replayAt`'s `jitter`;
 *   worstMs    the furthest any stamp sits from its line, rounding and all;
 *   missed     refreshes with no stamp, inside the stretches;
 *   strays     intervals that are no whole number of refreshes;
 *   tickMs     what the stamps are rounded to;
 *   screen     for `replayAt`: `at(i)` the stamp the loop is told for refresh i and `edge(i)` when it was, looped past the end.
 * Null where there is no stretch to read.
 */
export function readStamps(stamps) {
  if (!Array.isArray(stamps) || stamps.length <= RUN || !stamps.every(Number.isFinite)) return null;
  const gaps = stamps.slice(1).map((t, i) => t - stamps[i]);
  if (gaps.some((d) => !(d > 0))) return null;

  // The runs of equal intervals long enough to be a rate, each with the gap it starts at.
  const runs = [];
  for (let i = 0; i < gaps.length;) {
    let j = i + 1;
    while (j < gaps.length && same(gaps[j], gaps[i])) j++;
    if (j - i >= RUN) runs.push({ from: i, ms: median(gaps.slice(i, j)) });
    i = j;
  }
  if (!runs.length) return null;

  // Runs at one rate with only misses between them are one stretch; the stamps before the first run belong to it.
  const spans = [];
  for (const r of runs) if (!spans.length || !same(spans.at(-1).ms, r.ms)) spans.push({ from: spans.length ? r.from : 0, ms: r.ms });
  spans.forEach((s, n) => { s.to = spans[n + 1]?.from ?? gaps.length; });

  const tickMs = tickOf(stamps);
  const stretches = [], edges = [], told = [];
  let strays = 0, squares = 0, count = 0, worstMs = 0;
  for (const s of spans) {
    // Numbered by refresh, in pieces: an interval off the grid moves the phase, so the line is drawn afresh after it.
    const pieces = [[{ i: 0, t: stamps[s.from] }]];
    for (let g = s.from; g < s.to; g++) {
      const n = gaps[g] / s.ms, whole = Math.max(1, Math.round(n));
      const t = stamps[g + 1];
      if (Math.abs(n - whole) > OFF_GRID) { strays++; pieces.push([{ i: 0, t }]); } else pieces.at(-1).push({ i: pieces.at(-1).at(-1).i + whole, t });
    }
    let refreshes = 0, missed = 0, longest = null;
    for (const piece of pieces) {
      const line = piece.length > 2 ? lineThrough(piece) : { ms: s.ms, at0: piece[0].t };
      if (!longest || piece.length > longest.n) longest = { n: piece.length, ms: line.ms };
      const byIndex = new Map(piece.map((p) => [p.i, p.t]));
      const last = piece.at(-1).i;
      for (let i = 0; i <= last; i++) {
        const edge = line.at0 + line.ms * i;
        // The refresh a stretch starts on is the one the last stretch ended on: once is enough.
        if (edges.length && edge - edges.at(-1) < s.ms / 2) continue;
        edges.push(edge);
        told.push(byIndex.get(i) ?? edge);
      }
      missed += last + 1 - piece.length;
      refreshes += last;
      if (piece.length > 2) for (const p of piece) {
        const off = p.t - line.at0 - line.ms * p.i;
        squares += off * off; count++;
        worstMs = Math.max(worstMs, Math.abs(off));
      }
    }
    stretches.push({ hz: 1000 / longest.ms, ms: longest.ms, from: stamps[s.from] - stamps[0], seconds: (stamps[s.to] - stamps[s.from]) / 1000, refreshes, missed });
  }
  const held = stretches.reduce((a, b) => (b.seconds > a.seconds ? b : a));
  // An even spread ±w has a mean square of w²/3; a rounding of `tick` adds tick²/12 of its own.
  const scatterMs = count ? Math.sqrt(3 * Math.max(0, squares / count - tickMs ** 2 / 12)) : 0;
  const lap = edges.at(-1) - edges[0] + stretches.at(-1).ms;
  const looped = (list) => (i) => list[i % list.length] - edges[0] + Math.floor(i / list.length) * lap;
  return {
    stretches, hz: held.hz, scatterMs, worstMs, strays, tickMs, missed: stretches.reduce((s, r) => s + r.missed, 0),
    screen: { hz: held.hz, at: looped(told), edge: looped(edges) },
  };
}

/** That reading in a sentence, for a person. */
export function readingText(r) {
  if (!r) return 'too few stamps to read';
  const rates = r.stretches.map((s) => `${s.hz.toFixed(2)} Hz for ${s.seconds.toFixed(1)} s`);
  return `${rates.slice(0, 6).join(', ')}${rates.length > 6 ? ` and ${rates.length - 6} changes more` : ''}; stamps ±${r.scatterMs.toFixed(3)} ms of the grid (worst ${r.worstMs.toFixed(2)}, rounded to ${r.tickMs || 'nothing'}), `
    + `${r.missed} refreshes missed, ${r.strays} intervals off the grid`;
}

/**
 * How many refreshes apart a page's frames came: shares of one, two, three
 * and four or more, `hz` being the screen's. For a look's own stamps beside
 * the empty page's.
 */
export function apart(stamps, hz) {
  const shares = [0, 0, 0, 0];
  for (let i = 1; i < stamps.length; i++) shares[Math.min(3, Math.max(0, Math.round((stamps[i] - stamps[i - 1]) * hz / 1000) - 1))]++;
  return shares.map((n) => n / Math.max(1, stamps.length - 1));
}
