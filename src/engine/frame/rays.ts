/**
 * The fields to the native Mac app's ray tracer, once a frame at most (PLAN 52-13d).
 *
 * With Rays above Off, in the native Mac app, with the projector drawn by
 * Metal open, the app draws that projector by rays from the solver's own
 * state (src/lib/rays.ts says what and why). This is the page's half: it
 * tells the app which tier and lamp (through the bridge, on the frames they
 * change), and while the app answers that it is drawing, reads the solver's
 * fields back and POSTs them to `cgframe://frame/fields`.
 *
 * One read and one send in flight, never more. The app answers a POST only
 * once it has drawn the frame those fields make (FrameDoor.swift), so a
 * request still out is the app's tier still tracing, and the page does not
 * queue fields behind it: the next frame after the answer sends the newest
 * state. So the projector runs at the tier's own rate, and the show's frame
 * pays for none of it but the read's copy on the GPU.
 *
 * The reads are the solver's own (`readField`, `readSurfaceHeight`): each
 * waits for the GPU off the frame's task and allocates its buffer. That is
 * fine for an opt-in on a Mac and is not how the show's own readbacks are
 * done; a pooled read like the Metal projector's is PLAN 52-13k.
 *
 * Elsewhere (the website, the Electron app, the phone), and with Rays off,
 * this returns at its first line.
 */
import type { FrameView } from '../../sim/frameTypes';
import type { FluidSimulation } from '../../sim/fluidSimulation';
import { WebGPUFluid } from '../../gpu/fluid';
import { CELL_CLOCK_WRAP, CELL_TRAVEL } from '../../lib/detailFlow';
import { RAY_FIELDS_ROUTE, computeFoamCells, encodeRayFields, packRaySpheres, raysDyeStrength, raysLamp, raysTier, type RayView } from '../../lib/rays';
import { DISH_GAP_METRES, DISH_METRES } from '../../lib/turntable';
import { askMetalRays, metalProjectorState, metalRaysDrawing } from '../../lib/metalProjector';
import { lightAmount, physicalLight } from '../../lib/lightModel';
import { toneKnee } from '../../gpu/wgsl/physicalLight';

let busy = false;
let frame = 0;
let lastClock: number | null = null;
/**
 * What this side counts. `sent` is bodies answered: a no-cors answer hides its
 * status, so a body the app turned away counts too; the app's own count is
 * the bridge's `rays-stats`, which is what a check should read.
 */
export const rayStats = { sent: 0, errors: 0, bytes: 0, readMs: 0 };

/** How far the dye moved per unit of velocity since the last fields, in plate uv: the cells' clock's travel (lib/detailFlow.ts), as the glitter's specks read it. */
function travel(clock: number): number {
  const last = lastClock;
  lastClock = clock;
  if (last === null || !Number.isFinite(clock)) return 0;
  let d = clock - last;
  if (d < 0) d += CELL_CLOCK_WRAP;
  return d < 0 || d > CELL_CLOCK_WRAP * 0.25 ? 0 : d * CELL_TRAVEL;
}

/**
 * `dimmer` is the plate's own, read from the uniforms it was just given (the
 * Brightness with the flash guard's gain in it), so the wall drawn by rays is
 * dimmed by the one number the plate is, never a second working-out of it
 * (PLAN 52-13q). The knee is the Light dial's, as the plate's finish takes it:
 * at the lamp under Classic, toward half of it on Physical.
 *
 * `framing` is the plate's view of its lead layer, read the same way from the
 * same uniforms (`rayView` in lib/rays.ts, PLAN 52-13l): its centre, Macro
 * Zoom and closeup, its turn on the turntable and a spread dish, so the rays
 * frame what the plate frames. A function, asked only on the frames fields
 * are sent, so a show with Rays off reads nothing more from the uniforms.
 *
 * `specks` reads the glint pass's satellite buffer back whole (PLAN 52-13j),
 * asked only on the frames fields are sent.
 */
export function raysFrame(
  view: FrameView,
  fluids: readonly FluidSimulation[],
  dimmer: number,
  framing?: () => RayView,
  specks?: () => Promise<Float32Array | null>,
): void {
  if (!metalProjectorState().open) { lastClock = null; return; }
  const s = view.settings;
  askMetalRays(raysTier(s), raysLamp(s));
  // Not drawing: the next fields start the liquid's travel afresh, not from the clock of the last ones sent.
  if (!metalRaysDrawing()) { lastClock = null; return; }
  if (busy) return;
  const solver = fluids[0]?.gpu;
  if (!(solver instanceof WebGPUFluid)) return;
  busy = true;
  const t0 = performance.now();
  const lamp = raysLamp(s), dyeStrength = raysDyeStrength(s), k = travel(view.cellClock);
  const finish = { dimmer, knee: physicalLight(s) ? toneKnee(lightAmount(s)) : 1 };
  const plateView = framing?.();
  const count = Math.max(0, Math.min(view.bubbles.count, Math.floor(view.bubblePack.packed.length / 4)));
  const packed = view.bubblePack.packed.slice(0, count * 4);
  void Promise.all([
    solver.readField('dye'),
    solver.readField('vel'),
    solver.readSurfaceHeight(),
    specks ? specks() : null,
  ])
    .then(([dye, vel, sh, satellites]) => {
      rayStats.readMs = performance.now() - t0;
      const side = (d: Float32Array, ch: number) => Math.round(Math.sqrt(d.length / ch));
      // A solver with no surface field hands back zeros: that is level liquid, not liquid at the glass.
      const live = sh && sh.data.some((h) => h > 0);
      // Compute pressed bubbles' radical planes and Plateau borders once here where the spheres are gathered (PLAN 52-13g).
      const spheres = packRaySpheres({ packed, count }, satellites, DISH_METRES, DISH_GAP_METRES);
      const cells = computeFoamCells(spheres, spheres.length / 8);
      const body = encodeRayFields({
        frame: ++frame, lamp, dyeStrength, travel: k, finish, view: plateView,
        // The solver's SurfaceHeight is the oil's own thickness (PLAN 31s-1, what plateSurface.ts reads it as), not
      // the liquid's top. It used to go out as the top, so a dish with a 0.4 mm drop on it reached the tracer as
      // 0.4 mm of water where the drop was and bare glass round it (PLAN 52-13n, `npm run raycontract` line 4).
      // The solver carries no height for the water under the oil, so the top is the level liquid at the dish's
      // depth, and the oil is sent as what it is: the reader hangs its underside that far under the top.
      heights: null,
      oil: live ? { side: sh.n, data: sh.data } : null,
        dye: { side: side(dye, 4), data: dye },
        vel: { side: side(vel, 4), data: vel },
        bubbles: { packed, count },
        satellites,
        cells,
        dish: DISH_METRES,
        depth: DISH_GAP_METRES,
        sentAt: performance.timeOrigin + performance.now(),
      });
      rayStats.bytes = body.byteLength;
      return fetch(RAY_FIELDS_ROUTE, { method: 'POST', body: body as unknown as BodyInit, mode: 'no-cors', cache: 'no-store' });
    })
    .then(() => { rayStats.sent += 1; })
    .catch(() => { rayStats.errors += 1; })
    .finally(() => { busy = false; });
}
