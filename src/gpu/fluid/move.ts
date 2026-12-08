/**
 * A grid move without a stop (PLAN 47p-7c-2t, `npm run gridmove`).
 *
 * What was reported: on the owner's new Mac the governor's climb from 512²
 * to 768² under Lava Lamp was one 729 ms animation frame, the GPU's work for
 * it done 745 ms after its submit: 87 refreshes at 120 Hz with the plate
 * standing still, and every rung move paid some of it.
 *
 * What it was, first: compiles. A move carries the plate to the new solver
 * (`takeOver` in inputs.ts), resampling each field by area with `carryArea`
 * and then projecting the carried flow so that it conserves liquid on the
 * new grid. That projection is the old plate's (divergence, the plate mean
 * taken off, the multigrid's V-cycle, the gradient), and a thin plate never
 * runs it in a step, which every look is since Thin Gap went on everywhere.
 * So `prepare` stopped building it for a thin opening ("fourteen pipelines
 * for nothing", fluid.ts), and the first move of every show asked for
 * eleven pipelines on its frame, which the GPU process compiles before it
 * presents anything else: in the lab, software WebGPU at 256² to 384², the
 * move built exactly these and `carryArea` (built behind the show already).
 * Now they are built behind the show too, for a thin opening, so a move
 * finds them; the projection itself is the same (physics unchanged).
 *
 * The keys are the old plate's own (`oldPlateBuilds`), so the cache holds
 * one pipeline for each whoever asks for it.
 */
export const TAKE_OVER_KEYS: ReadonlySet<string> = new Set([
  'divergence:r32float', 'divTiles', 'divFold', 'divCentre',
  'pressureRedBlack', 'mgRestrict0', 'mgSmooth', 'mgRestrict', 'mgTail', 'mgProlong',
  'gradientSubtractBuf',
]);

/**
 * How a move is made. Both on in a show; `?swap=0` turns both off, for
 * `npm run gridmove`'s control, which is the move as it was: the move's
 * pipelines left to its frame, and the new solver built in the old one's
 * place on the frame of the move.
 */
export const moveWay = { ahead: true, beside: true };
