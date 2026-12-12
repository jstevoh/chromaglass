/**
 * Galaxy at two pixels on the owner's Retina screen (PLAN 47p-7c-2w-e), run
 * by `npm run rungs` through `owedLines`, in a module of its own because
 * rungs.mjs and rungs-120.mjs are past 40 KB.
 *
 * What was reported: the owner, on the 120 Hz MacBook Pro (12-12), "a lot of
 * switching to lower performance ... it looks pixelated and shitty", and the
 * highest resolution "is where the magic happens visually". After the draw
 * gate (47p-7c-2w) six of ten looks drew at two pixels to the point; Galaxy
 * drew at one for every second of `npm run toprung`, both ways.
 *
 * What was measured, on that Mac (`npm run framecost -- --display native
 * --looks galaxy --query rung=1` and `rung=2`, 12-12, origin/main 31c021e,
 * ~/cg-scratch/galaxy-2we/r1 and r2): pinned at 512² and two pixels, the GPU
 * did 8.36 ms of work a frame (the plate 4.16, the particle splat 0.82, the
 * two layers' steps 2.04 and 1.34), and not one of 120.5 refreshes a second
 * was missed in 24 s; at one pixel, 6.19 (the plate 1.96). So the drawing
 * was 2.75 ms at one pixel and 4.98 at two: 1.8 times, for four times the
 * pixels. The governor priced the two-pixel rung by its pixels, 2.75 × 4 +
 * 3.38 = 14.4 ms against 11, and never tried it.
 *
 * The lines, each the feature and not a moment of it, all through the app's
 * own draw gate (`imageGate`) on a 120.5 Hz screen, ten minutes, two stamp
 * scatters (rungs-120.mjs says why):
 *
 *   1. Galaxy with the Mac's costs climbs from the rung it opens on to two
 *      pixels once, inside its first climb's wait, and holds it: never back,
 *      no step skipped after the opening, sixty steps. Main's price for that
 *      rung is printed beside it.
 *   2. The control: a look whose drawing at two pixels really is four times
 *      its one-pixel drawing (2.8 → 11.2 ms, the same step) tries it once,
 *      goes back within five seconds of arriving, and never tries it again
 *      in the ten minutes; and its grid is not counted left (`leftAt` holds
 *      no 512, the grid held, only pixels went).
 *   3. And not where the plate draws faster than its images: Galaxy at
 *      90 Hz, and a lighter plate (a 1.5 ms drawing, a 2 ms step) drawn
 *      every refresh of the 120 Hz screen (`?draws=every`, a take
 *      recording), never try two pixels and end on the rung they opened on
 *      (the lighter one at 120 steps, as before). Both try them with the
 *      one-drawing-an-image guard taken out.
 *   4. The price is what the drawing measured: Galaxy at two pixels, a
 *      press capping one carry at 60 s, goes down a grid (384² at one
 *      pixel), climbs back to 512² at one, and when the two-pixel rung's
 *      retry clock runs out is back at two by its measured drawing (8.4 ms,
 *      under `RETAKE`), where its pixels' guess (14.4) never would be; then
 *      holds to ten minutes. And a drawing read 25 ms for two seconds (from
 *      60 to 62 s: a recorder starting), well over twice the budget
 *      (`SUSPECT_OVER`), is a reading not trusted: it goes back, and is back
 *      at two pixels when the clock runs out, though what it measured on
 *      leaving would price it out.
 *   And the memory is the look's: `loadMemo` (a new look) forgets every
 *   rung's drawing.
 */
import { replayAt } from './rungs-120.mjs';

const SECONDS = 600;
/** Galaxy on the owner's Mac by rung (ms): the drawing as measured at 512², the two layers' step; other grids by their cells. */
const galaxy = (rung) => ({
  draw: rung.dpr === 2 ? 4.98 : 2.75,
  step: 3.38 * (rung.grid / 512) ** 2,
});
/** A plate whose drawing is all pixels: four times at two. */
const allPixels = (rung) => ({ draw: 2.8 * rung.dpr ** 2, step: 3.4 * (rung.grid / 512) ** 2 });
/** A light plate: a 1.5 ms drawing at one pixel (2.7 at two), a 2 ms step. */
const light = (rung) => ({ draw: rung.dpr === 2 ? 2.7 : 1.5, step: 2.0 * (rung.grid / 512) ** 2 });
/**
 * Galaxy fed frame by frame as the image gate hands the governor its frames
 * (one an image, 60 a second), with one carry at the substeps' cap at 60 s
 * (a press: `hearCarry`, PLAN 53-2), which takes the grid down at once. Not
 * a GPU taken by another app, nor a take: a burst that leaves a rung on its
 * step poisons that grid's kept step, the step on the rung it lands on then
 * drifts from it (`MEMO_DRIFT`), every memory is let go, and the climb back
 * is an untried one, which never asks what the drawing measured; and a take
 * in the replay holds two pixels throughout (its stepping frames take two
 * refreshes, which the cadence hears as a 60 Hz screen).
 */
function pressed({ QualityGovernor, ladder, start }) {
  const g = new QualityGovernor(ladder, start, 0);
  const moves = [];
  for (let i = 0; i < SECONDS * 60; i++) {
    const now = i / 60;
    g.hearCarry({ speed: 1, capped: i >= 60 * 60 ? 1 : 0, clamped: 0, cap: 13.2 });
    const m = galaxy(g.rung);
    if (g.sample(1 / 60, 1, now, false, m.draw + m.step, m.step, 1, false)) moves.push({ at: now, index: g.rungIndex, stepRate: g.stepRate });
  }
  return { g, moves };
}
/** Galaxy with its drawing read 25 ms from 60 to 62 s. */
const startled = (rung, rate, t) => ({ ...galaxy(rung), ...(t >= 60000 && t < 62000 ? { draw: 25 } : {}) });

export function linesPixels({ check, ladderAt, QualityGovernor, DrawGate }) {
  const seen = (r) => `${r.grid}²@${r.dpr}`;
  const { rungs: retina, start } = ladderAt('local', 'strong', 2);
  const twoAt512 = retina.findIndex((r) => r.grid === 512 && r.dpr === 2);
  const run = (machine, opts) => [0, 0.05].map((jitter) => replayAt({ QualityGovernor, DrawGate, ladder: retina, start, machine, hz: 120.5, seconds: SECONDS, jitter, images: true, ...opts }));
  const moveText = (r) => r.moves.map((m) => `${m.at.toFixed(1)}s ${seen(retina[m.index])} ${m.stepRate}/s`).join(' → ') || 'no moves';
  const ups = (r) => r.moves.filter((m) => m.index === twoAt512).length;

  // ── 1. Galaxy ──
  const g = run(galaxy);
  // Main's formula, computed here (not read from a governor): the one-pixel drawing times four, and the step.
  const mainPrice = galaxy({ grid: 512, dpr: 1 }).draw * 4 + galaxy({ grid: 512, dpr: 1 }).step;
  check('47p-7c-2w-e: Galaxy with the MacBook Pro\'s measured costs (a drawing 2.75 ms at one pixel, 4.98 at two) climbs from the rung it opens on to 512² at two pixels once, within 20 s, and holds it for ten minutes at sixty steps, no step skipped after the opening',
    start === twoAt512 + 1 && g.every((r) => r.g.rung.grid === 512 && r.g.rung.dpr === 2 && r.g.stepRate === 60 && r.moves.length === 1 && r.moves[0].index === twoAt512 && r.moves[0].at <= 20 && r.skipped === 0),
    `opens ${seen(retina[start])}; main's formula prices 512²@2 by its pixels at ${mainPrice.toFixed(1)} of 11 ms; ${g.map((r) => `${moveText(r)}, ends ${seen(r.g.rung)} ${r.g.stepRate}/s, ${r.skipped} skipped`).join('; ')}`);

  // ── 2. A drawing that really is four times ──
  const c = run(allPixels);
  const back = (r) => {
    const up = r.moves.findIndex((m) => m.index === twoAt512);
    return up >= 0 && r.moves[up + 1]?.index === start ? r.moves[up + 1].at - r.moves[up].at : Infinity;
  };
  // The governor's own memory of drawings (private in TypeScript, read here as the harness reads the replay's), before and after a new look's memo.
  const drawn = c.map((r) => { const before = r.g.drawAt.size; r.g.loadMemo(null); return { before, after: r.g.drawAt.size }; });
  check('47p-7c-2w-e: and a look whose drawing at two pixels is four times its one-pixel drawing (2.8 → 11.2 ms) tries 512² at two pixels once, goes back to one pixel within 5 s, never tries it again in ten minutes, and its grid is not counted left; a new look\'s memo forgets the drawings',
    c.every((r) => ups(r) === 1 && back(r) <= 5 && r.g.rung.grid === 512 && r.g.rung.dpr === 1 && !('512' in r.g.memo().leftAt))
      && drawn.every((d) => d.before >= 2 && d.after === 0),
    c.map((r, i) => `${moveText(r)}; back after ${back(r).toFixed(1)} s; leftAt ${JSON.stringify(r.g.memo().leftAt)}; drawings kept ${drawn[i].before} → ${drawn[i].after} after loadMemo`).join(' | '));

  // ── 3. Not where the plate draws faster than its images ──
  const every = run(light, { images: false });
  const ninety = run(galaxy, { hz: 90, images: false });
  check('47p-7c-2w-e: and not where the plate draws faster than its images: a light plate drawn every refresh of the 120 Hz screen and Galaxy on a 90 Hz one never try two pixels and end on 512² at one pixel (the light plate at 120 steps)',
    twoAt512 >= 0 && start === twoAt512 + 1
      && [...every, ...ninety].every((r) => ups(r) === 0 && r.g.rungIndex === start)
      && every.every((r) => r.g.stepRate === 120) && ninety.every((r) => r.moves.length === 0),
    `120.5 Hz every refresh, light: ${every.map(moveText).join('; ')} | 90 Hz, Galaxy: ${ninety.map(moveText).join('; ')}`);

  // ── 4. The price is what the drawing measured ──
  const path = (r) => {
    const down = r.moves.find((m) => m.at >= 60 && m.at < 75 && m.index >= start);
    const upAgain = r.moves.find((m) => down && m.at > down.at && m.index === twoAt512);
    return { down: down?.at ?? NaN, up: upAgain?.at ?? NaN };
  };
  const b10 = [pressed({ QualityGovernor, ladder: retina, start })];
  const b25 = run(startled);
  check('47p-7c-2w-e: and the price is what the drawing measured: Galaxy at two pixels with a press capping a carry (down a grid), or its drawing read 25 ms for two, goes back to one pixel, is back at two pixels within 200 s, and ends there at sixty steps (three moves after the 25 ms drawing, four after the press)',
    [...b10, ...b25].every((r) => { const p = path(r); return p.down < 75 && p.up <= 200 && r.g.rung.grid === 512 && r.g.rung.dpr === 2 && r.g.stepRate === 60; })
      && b25.every((r) => r.moves.length === 3) && b10.every((r) => r.moves.length === 4 && r.moves[1].index === retina.findIndex((x) => x.grid === 384)),
    [...b10.map((r) => ['a press', r]), ...b25.map((r) => ['drawing 25 ms', r])].map(([n, r]) => `${n}: ${moveText(r)}`).join(' | '));
}
