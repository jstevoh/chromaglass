import { readFileSync } from 'node:fs';

/**
 * Whether a grid is printed through the solid ferrofluid, for `npm run
 * physics` and `npm run maze`.
 *
 * The projection cannot see a pressure that alternates over a few cells, and
 * where the maze's force is sharp that pressure drew a net of dark lines
 * through the black, four cells apart (seen by taking phaseAdvect's
 * Rhie–Chow correction and phaseSeparate's grid filter out again: GRID_BACK,
 * below). Nothing in a real pool does that, so it is a fault however faint.
 *
 * What is measured is the share of the ferrofluid, cell by cell, less the
 * same field blurred by the binomial [1 2 1]². Until 2026-12-26 that was all
 * of it, and it read the wrong thing. A blur also lowers the top of anything
 * rounded, by its curvature, and when the ferrofluid's walls took their real,
 * thinner width (PLAN 9h) and then kept their edges (9aa) a wall came to be
 * seven cells across, nearly all rounded top. The line went from 0.0041 to
 * 0.0242 with no grid on the plate: what it counted was all of one sign, and
 * alike from each cell to the next, where a grid alternates.
 *
 * So the same difference is taken twice. A smooth top has a curvature that
 * itself changes slowly, so the second blur leaves it nearly as it was and it
 * cancels; a grid is as rough after the first pass as before it and stays.
 * What passes is sin⁴(π/λ) of a set of lines λ cells apart, where one pass
 * gave sin²(π/λ): of lines two cells apart all of it, of lines four apart
 * half of what one pass gave, of a wall twelve cells across a fifteenth.
 *
 * And it is doubled, for that half. With the 2, lines two to four cells apart
 * along either axis, which is how the solver prints them, read at least what
 * they read before. So the bar of 0.01 is the old bar or a tighter one for
 * every grid it was set for, where halving the bar would have said the same
 * thing less plainly.
 *
 * Only a cell whose whole five by five (all that the two passes read) is
 * ferrofluid is counted, since an edge is as sharp as a grid and is meant to
 * be there. Cracks up to two cells wide are closed before that is asked: a
 * grid so deep that its lines fell under half full would otherwise count as
 * edges, take every cell near it out of the reading and pass. (Lines of 0.55
 * laid on seven tenths of a clean maze read 0.0066 without the closing.)
 * `inner` is how many cells that was: a check asks for some, or a plate with
 * no solid black on it would pass by having nowhere to look. A wall under
 * five cells across is never read, and at 480 steps that is about a fifth of
 * the ferrofluid.
 *
 * It takes no imports and closes over nothing, because the checks hand its
 * text to the lab's page.
 */
export function gridInside({ n, data }) {
  const at = (f, x, y) => f[Math.min(n - 1, Math.max(0, x)) + Math.min(n - 1, Math.max(0, y)) * n];
  const rough = (f) => {
    const out = new Float64Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let t = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) t += (2 - Math.abs(i)) * (2 - Math.abs(j)) * at(f, x + i, y + j);
      out[x + y * n] = f[x + y * n] - t / 16;
    }
    return out;
  };
  const twice = rough(rough(data));
  // The ferrofluid with its cracks closed: grown by a cell, then taken back in by one.
  const reach = (m, r, all) => {
    const out = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let k = 0;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) k += at(m, x + i, y + j);
      out[x + y * n] = k >= (all ? (2 * r + 1) ** 2 : 1) ? 1 : 0;
    }
    return out;
  };
  const black = reach(reach(Uint8Array.from(data, (v) => (v > 0.5 ? 1 : 0)), 1, false), 1, true);
  const deep = reach(black, 2, true);
  let sum = 0, inner = 0;
  for (let i = 0; i < n * n; i++) if (deep[i]) { sum += Math.abs(twice[i]); inner++; }
  return { grid: 2 * sum / Math.max(1, inner), inner };
}

/**
 * The control: a lab with the grid put back, by taking out both of the things
 * that keep it away. phaseAdvect's Rhie–Chow correction stops the flow
 * printing it, and phaseSeparate's grid filter takes out what is printed all
 * the same. On a Mac's GPU, 256² after 480 steps, against the bar of 0.01:
 *
 *   as it ships              0.0063
 *   without both             0.0228
 *   without the filter       0.0464
 *   without the correction   0.0043
 *
 * The last is why the control takes out both: at 256² the filter alone mops
 * up what the flow prints, so `npm run physics` stays green without the
 * correction. At 512² it does not quite: `npm run maze`'s plate (Detail 0.5,
 * 240 steps) reads 0.0103 without it and 0.0040 with it, which is past the
 * bar by very little. Losing the correction alone is only just caught.
 *
 * An esbuild plugin for openLab's `plugins`; it throws if a line it cuts is
 * not there once, or the control would quietly be the plain solver.
 */
const CUTS = {
  'phase.ts': ['(wide - (pb - pa)) * f32(n) * A.b.z;', '(wide - (pb - pa)) * f32(n) * 0.0;'],
  'phaseForces.ts': ['(b - a) + grid);', '(b - a) + 0.0 * grid);'],
};
export const GRID_BACK = {
  name: 'grid-back',
  setup(b) {
    const cut = new Set();
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/](phase|phaseForces)\.ts$/ }, ({ path }) => {
      const file = path.split(/[\\/]/).pop(), [is, was] = CUTS[file];
      const parts = readFileSync(path, 'utf8').split(is);
      if (parts.length !== 2) throw new Error(`grid-back: "${is}" is in ${file} ${parts.length - 1} times, not once`);
      cut.add(file);
      return { contents: parts.join(was), loader: 'ts' };
    });
    b.onEnd(() => { if (cut.size !== 2) throw new Error(`grid-back: cut ${cut.size} of the 2 files`); });
  },
};
