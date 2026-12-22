/**
 * The square of cells one pour into the mix can reach (PLAN 19ak-66i).
 *
 * What was measured. In the cloud's checks (software WebGPU, SwiftShader on
 * four cores) a plain reload of the app took 45 to 56 s to commit, past the
 * 30 s a recording check waits for it. A trace put the wait on the GPU: the
 * first readback after the solver attaches blocks the GPU process until all
 * the work already submitted has run, and the reload's navigation waits
 * behind that. The work was Classic's opening lay (layCrowd, solverLay.ts):
 * about 200 oil discs, each poured with `addMix`, and each pour was two
 * passes over the whole plate (mixSplat, then the height's seed) and a swap.
 * About 400 whole-plate passes, submitted in a millisecond, ran for 37 s.
 * With the lay skipped, reloads took 14 to 17 s.
 *
 * Why a square and not a batch. A pour changes a cell only within its radius
 * and a cell and a half of edge (mixSplat's `fo`, flat to the edge and sharp
 * at it), so every pass over the rest of the plate rewrote what was already
 * there. Running the pour over its own square, and copying that square back
 * into the read side instead of swapping, gives the same plate cell for cell:
 * the discs still land one after another, each on what the last left, so a
 * compound drop's hole still cuts the oil laid before it. A batched kernel
 * that pours every disc in one pass would have had to order the holes itself
 * and change `addMix`'s shape for every caller.
 *
 * What the square leaves out. The whole-plate pass also clamped every other
 * cell (the oil to 0..1, the soap to 0..64, the acid to −1..1, and the height
 * into 0..4 seeds), so a pour anywhere used to clip the whole plate. Only the
 * pour's own cells are clamped now; elsewhere the plate keeps what the solver
 * left there, which is what a drop landing somewhere else should do.
 */

/** [x0, y0, side, w, h]: the corner, the side the kernels run over (a whole number of 8×8 groups), and the part of it on the grid. */
export type MixBox = Int32Array;

/**
 * Set `out` to the square a pour at (x, y) of `radius` (plate units, 0..1) can
 * reach on an n×n grid, and return it.
 *
 * A cell (i, j) changes when its centre, ((i + 0.5)/n, (j + 0.5)/n), is within
 * radius + 0.75/n of the pour's centre (mixSplat's fo is above zero until
 * d = 1 + 0.75/(radius·n)). The square adds a cell more on every side, so
 * that the GPU's f32 and this f64 never disagree about an edge cell. The side
 * is rounded up to whole 8×8 workgroups, because the kernels run every cell
 * of those groups that is on the grid: the copy back covers exactly what they
 * wrote.
 */
export function mixBox(x: number, y: number, radius: number, n: number, out: MixBox): MixBox {
  const r = Math.max(radius, 1e-4) * n + 0.75 + 1;
  const x0 = Math.min(n - 1, Math.max(0, Math.floor(x * n - 0.5 - r)));
  const y0 = Math.min(n - 1, Math.max(0, Math.floor(y * n - 0.5 - r)));
  const x1 = Math.min(n, Math.max(x0 + 1, Math.ceil(x * n - 0.5 + r) + 1));
  const y1 = Math.min(n, Math.max(y0 + 1, Math.ceil(y * n - 0.5 + r) + 1));
  const side = Math.ceil(Math.max(x1 - x0, y1 - y0) / 8) * 8;
  out[0] = x0;
  out[1] = y0;
  out[2] = side;
  out[3] = Math.min(side, n - x0);
  out[4] = Math.min(side, n - y0);
  return out;
}
