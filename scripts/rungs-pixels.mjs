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
 *   3. And not where the plate draws faster than its images: the same
 *      Galaxy drawn every refresh of the 120 Hz screen (`?draws=every`, a
 *      take recording) and at 90 Hz never tries two pixels, as before.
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

export function linesPixels({ check, ladderAt, QualityGovernor, DrawGate }) {
  const seen = (r) => `${r.grid}²@${r.dpr}`;
  const { rungs: retina, start } = ladderAt('local', 'strong', 2);
  const twoAt512 = retina.findIndex((r) => r.grid === 512 && r.dpr === 2);
  const run = (machine, opts) => [0, 0.05].map((jitter) => replayAt({ QualityGovernor, DrawGate, ladder: retina, start, machine, hz: 120.5, seconds: SECONDS, jitter, images: true, ...opts }));
  const moveText = (r) => r.moves.map((m) => `${m.at.toFixed(1)}s ${seen(retina[m.index])} ${m.stepRate}/s`).join(' → ') || 'no moves';
  const ups = (r) => r.moves.filter((m) => m.index === twoAt512).length;

  // ── 1. Galaxy ──
  const g = run(galaxy);
  const mainPrice = galaxy({ grid: 512, dpr: 1 }).draw * 4 + galaxy({ grid: 512, dpr: 1 }).step;
  check('47p-7c-2w-e: Galaxy with the MacBook Pro\'s measured costs (a drawing 2.75 ms at one pixel, 4.98 at two) climbs from the rung it opens on to 512² at two pixels once, within 20 s, and holds it for ten minutes at sixty steps, no step skipped after the opening',
    start === twoAt512 + 1 && g.every((r) => r.g.rung.grid === 512 && r.g.rung.dpr === 2 && r.g.stepRate === 60 && r.moves.length === 1 && r.moves[0].index === twoAt512 && r.moves[0].at <= 20 && r.skipped === 0),
    `opens ${seen(retina[start])}; main priced 512²@2 by its pixels at ${mainPrice.toFixed(1)} of 11 ms; ${g.map((r) => `${moveText(r)}, ends ${seen(r.g.rung)} ${r.g.stepRate}/s, ${r.skipped} skipped`).join('; ')}`);

  // ── 2. A drawing that really is four times ──
  const c = run(allPixels);
  const back = (r) => {
    const up = r.moves.findIndex((m) => m.index === twoAt512);
    return up >= 0 && r.moves[up + 1]?.index === start ? r.moves[up + 1].at - r.moves[up].at : Infinity;
  };
  check('47p-7c-2w-e: and a look whose drawing at two pixels is four times its one-pixel drawing (2.8 → 11.2 ms) tries 512² at two pixels once, goes back to one pixel within 5 s, never tries it again in ten minutes, and its grid is not counted left',
    c.every((r) => ups(r) === 1 && back(r) <= 5 && r.g.rung.grid === 512 && r.g.rung.dpr === 1 && !('512' in r.g.memo().leftAt)),
    c.map((r) => `${moveText(r)}; back after ${back(r).toFixed(1)} s; leftAt ${JSON.stringify(r.g.memo().leftAt)}`).join(' | '));

  // ── 3. Not where the plate draws faster than its images ──
  const every = run(galaxy, { images: false });
  const ninety = run(galaxy, { hz: 90, images: false });
  check('47p-7c-2w-e: and the same Galaxy drawn every refresh of the 120 Hz screen, or on a 90 Hz one, never tries two pixels',
    [...every, ...ninety].every((r) => ups(r) === 0),
    `120.5 Hz every refresh: ${every.map(moveText).join('; ')} | 90 Hz: ${ninety.map(moveText).join('; ')}`);
}
