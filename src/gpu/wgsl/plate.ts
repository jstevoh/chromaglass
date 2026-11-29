/**
 * The composite in WGSL (docs/webgpu-plan.md, P3), twin of the GLSL in
 * `src/lib/plateShader.ts`.
 *
 * The two have to draw the same picture: `npm run composite` runs both over
 * the same textures and the same uniforms and compares the frames. Read the
 * GLSL for why a line is the way it is — the comments here cover only what the
 * port changes.
 *
 * What the port changes, everywhere:
 * - Sampling is always `textureSampleLevel(t, samp, uv, 0.0)`. The composite
 *   samples inside per-pixel branches, where WGSL forbids the implicit
 *   derivatives `textureSample` needs, and none of these textures carry mips,
 *   so nothing is lost by saying so.
 * - The uniforms are one buffer, `U`, with the `u_` prefix dropped:
 *   `u_camZoom` is `U.camZoom`. The struct is generated from the table in
 *   `plateFields.ts`, so there is no second list to keep in step.
 * - GLSL's `a ? b : c` is `select(c, b, a)`, whose arguments are the other way
 *   round. Read those twice.
 * - `mod(a, b)` is not WGSL's `%`, which truncates towards zero for negatives;
 *   `modf2` below is GLSL's.
 *
 * Split by pass and shared includes under `./plate/` (PLAN 50e; see
 * `./plate/README.md` for the file map). This module joins them into
 * `plateWgsl` and re-exports every pass string unchanged.
 */

import { FERRO_DROP_WGSL } from './ferroDrop';
import { FINE_WINDOW_WGSL } from './fineWindow';
import { DECODE, HEAD, SAMPLING, VERT } from './plate/shared';
import { GEOMETRY, LIGHTING } from './plate/lighting';
import { CELLS, MACRO, NOISE } from './plate/detail';
import { DERIVE_WGSL } from './plate/derive';
import { FINISH_WGSL } from './plate/finish';
import { DISPLAY_BINDINGS, PARTICLE_FOLD, VIEW } from './plate/view';
import { DISPLAY_MAIN } from './plate/display';

export { DERIVE_WGSL, DISPLAY_BINDINGS, DISPLAY_MAIN, FINISH_WGSL, PARTICLE_FOLD, VIEW };

/**
 * The whole composite, in the order a WGSL module wants it: the bindings and
 * the helpers, then the pass's own main.
 */
export function plateWgsl(main: string, bindings = DISPLAY_BINDINGS): string {
  // `PARTICLE_FOLD` only where the bindings carry the splat: a slice that
  // binds its own shorter list has no `parts0` for it to read. It goes after
  // MACRO because WGSL wants a function declared before it is called and
  // `decodeFluidDof`, which it falls back to, is declared in there.
  const particles = bindings === DISPLAY_BINDINGS ? FINE_WINDOW_WGSL + PARTICLE_FOLD : '';
  // The closeup's ferrofluid drop reads the packed flow and the dye, so it comes with the display's own bindings.
  const view = bindings === DISPLAY_BINDINGS ? VIEW + FERRO_DROP_WGSL : '';
  return `${HEAD}${bindings}${SAMPLING}${DECODE}${NOISE}${CELLS}${GEOMETRY}${LIGHTING}${MACRO}${particles}${view}${FINISH_WGSL}${VERT}${main}`;
}

/** The pieces, for the slices still being ported to build on. */
export const PLATE_PARTS = { HEAD, SAMPLING, DECODE, NOISE, CELLS, GEOMETRY, LIGHTING, MACRO, VERT };
