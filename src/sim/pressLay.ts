/**
 * A press's disc laid and counted (moved out of `FluidSimulation.applySquish`
 * to keep that file under its size budget; the logic is unchanged but for
 * `fine`).
 */
import { PRESS_SPOTS, type PressAt } from '../lib/areaCords';
import { BassPress, spokesAt, squishDisc, type BowlLay, type Presser, type SquishCell, type Stroke } from '../lib/squish';

/**
 * Lay one press's disc through `cell`, and count what it laid by who pressed.
 *
 * Counted by who pressed, whole cells that close the gap only (a fractional
 * one is dropped by the arrays, and a cell pressed by nothing is no press),
 * with the depth laid there, so `npm run squeeze` can ask whether a kick's
 * press reached the plate at all, and whether the kick's release gave back
 * what it took.
 *
 * `fine`: the solver has the bowl already, at its own cells and unrounded
 * (`pressBowl`, PLAN 18a-14), so the disc here is only counted, never laid:
 * laying it on the 192² grid as well is what drew the facets a light press
 * showed through the bilinear upsample.
 */
export function layPress(
  size: number, x: number, y: number, radius: number, amount: number, fingering: number,
  stroke: Exclude<Stroke, 'lift'>, pile: number, thinGap: boolean, fine: boolean, who: Presser,
  cell: SquishCell, cells: Record<Presser, number>, depths: Record<Presser, number>,
): void {
  let laid = 0, depth = 0;
  // On a thin gap a press lays only the glass, as a bowl, and the flow moves the liquid (squishDisc).
  squishDisc(size, x, y, radius, amount, fingering, stroke, pile, (idx, g, vx, vy, m) => {
    if (Number.isInteger(idx) && g < 0) { laid++; depth -= g; }
    if (!fine) cell(idx, g, vx, vy, m);
  }, thinGap);
  cells[who] += laid;
  depths[who] += depth;
}

/** The step the hand's press was set on (s): the show's own, sixty a second (SIM_STEP in sim/stepping.ts). */
export const PRESS_STEP_S = 1 / 60;

/**
 * A press held over one step of `dtSeconds`: `amount` is what it lays in a
 * sixtieth of a second, the step it was set on (PLAN 18a-5).
 *
 * What was wrong. A hand held on the glass laid the same dent every solver
 * step, and the step is not a fixed time: the governor lowers the step rate
 * before it gives up a rung (QualityGovernor.stepRate) and doubles each
 * step's `dtSeconds`, and `?steps=` sets it by hand. At thirty steps a
 * second the Press closed the film half as fast in the show's seconds as at
 * sixty, and at a hundred and twenty twice as fast: the glass went down over
 * the steps it was given, not over the press's own time. Everything round it
 * was already counted in seconds: the glass's spring (glassSpring, on a thin
 * gap the show's seconds), the lift that follows the press (PressLift, its
 * amount times dtSeconds · 60), the kick's hold and release (KickRelease),
 * the clock glass (GlassPress).
 *
 * The physics. A hand is a load on the glass, and the film under it closes
 * at Stefan's rate, dh/dt = −a(h/h₀)³, a rate in seconds, whatever the
 * solver's step. The shader integrates that exactly over the step it is
 * handed (squeezeUpdate: 1/h² grows by 2a/h₀³, which is linear in a), so a
 * rate laid as its share of the step closes the glass to the same depth in
 * the same time at any step rate: two steps of half the rate are one step of
 * the whole, up to the spring taken between them. `npm run pressclock`.
 *
 * At sixty steps a second the share is exactly 1 and the plate presses bit
 * for bit as it did. Only a held press goes through this (the Press tool's
 * hands each step): a dent laid once,
 * a drop's impact or a pad's hit, is a dent, not a rate.
 */
export function pressOverStep(amount: number, dtSeconds: number): number {
  return Number.isFinite(dtSeconds) && dtSeconds > 0 ? amount * (dtSeconds / PRESS_STEP_S) : amount;
}

/** What the Press tool's hand needs of a plate: FluidSimulation's two press calls. */
export interface PressHand {
  applySquish(x: number, y: number, radius: number, amount: number, fingering?: number, pileTips?: boolean): void;
  squeezeOut(cx: number, cy: number, radius: number, amount: number): void;
}

/** The palm's three bowls, cells of the 128 grid, widest first: what `handPress` lays at Far. */
export const PALM_RADII: readonly [number, number, number] = [30, 18, 8];

/**
 * The Press tool's hand on the glass for one step of `dtSeconds`, at Amount
 * `k` (squared already) and Fingering `fingering`: three bowls, 30, 18 and 8
 * cells of the 128 grid, and the old plate's carry. Moved out of the
 * frame loop (LiquidVisualizer) so `npm run pressclock` and `npm run
 * heldpress` press with the very lay the hand does.
 *
 * `share` is the room's (Closest Viewers, lib/viewers.ts `viewerShare`: 1 at
 * Far, a half at Middle, a quarter at Close), and it is the palm's width
 * that takes it, not its weight. What was found (PLAN 59-57b): the beat's
 * whole-glass press came down to the room's share of its footprint and the
 * hand's did not, so at Close a held Press ran the liquid outward over a
 * palm 60 cells across, which from half a picture width away fills more of
 * the eye than the whole-glass kick does from two widths back. The rule is
 * the kick's and for the kick's reason: under a closing glass the film runs
 * outward at u(R) = R·(dh/dt)/(2h), so the same load on a palm of `share`
 * the width, seen from `share` the distance, is the same flow on the eye.
 * The rate laid (`pa`) is untouched, so the film closes to the same depth
 * in the same time (pressclock, heldpress), under a smaller palm; nothing
 * is faded or painted over. At a share of 1 every radius is the number it
 * was (30 × 1 is 30 to the bit), which is how the two checks above, which
 * hand in no share, press as they always have.
 */
export function handPress(af: PressHand, x: number, y: number, k: number, fingering: number, dtSeconds: number, gridScale: number, share = 1): void {
  const pa = pressOverStep(0.004 * k, dtSeconds);
  af.applySquish(x, y, PALM_RADII[0] * share, pa, fingering, true);
  af.applySquish(x, y, PALM_RADII[1] * share, pa, fingering);
  af.applySquish(x, y, PALM_RADII[2] * share, pa, fingering);
  af.squeezeOut(x, y, PALM_RADII[0] * share * gridScale, pa);
}

/** The standing squeeze the app laid under a bubble each step until 15g-8g, a rate as the hand's is. No plate lays it now; `npm run pressclock` reads it. */
export const bubbleSqueeze = (dtSeconds: number): number => pressOverStep(0.0035, dtSeconds);

/** The solver's own lay of a lift's spokes (`liftSpokes` in gpu/solverTypes.ts). */
export type SpokesLay = (x: number, y: number, radius: number, reach: number, gap: number, count: number, phase: number, seed: number) => void;

/**
 * One step of the glass coming back up after a press (lib/squish.ts), laid
 * through `cell`, and the whole cells it lands on: an index that is not a
 * whole number is a write a typed array drops without a word (the beat
 * squeeze's fractional centre, PLAN §10 step 4), and counting those called a
 * lift that laid nothing a lift.
 *
 * `spokes` (a thin gap whose solver lays them, PLAN 18a-15): the opening is
 * the solver's, at its own cells, and the 192² disc is only counted, as a
 * press's is with `fine`. The spokes' gap is squishDisc's on a thin gap,
 * amount · ½ · fingering at a spoke's full strength, out to the same reach.
 */
export function layLift(
  size: number, lift: { x: number; y: number; radius: number; amount: number; fingering: number },
  thin: boolean, cell: SquishCell, spokes?: SpokesLay,
): number {
  let cells = 0;
  const fine = thin && !!spokes;
  if (fine) {
    const x = Math.round(lift.x), y = Math.round(lift.y), sp = spokesAt(x, y, lift.fingering);
    if (sp.count > 0) spokes!(x + 0.5, y + 0.5, lift.radius, Math.round(lift.radius * 1.15), lift.amount * 0.5 * lift.fingering, sp.count, sp.phase, sp.seed);
  }
  squishDisc(size, lift.x, lift.y, lift.radius, lift.amount, lift.fingering, 'lift', 0, (idx, gap, vx, vy, m) => {
    if (Number.isInteger(idx)) cells++;
    if (!fine) cell(idx, gap, vx, vy, m);
  }, thin);
  return cells;
}

/**
 * A plate's fixed list of bass hands (PLAN 38x-3): one `BassPress` slot per
 * distinct spot (`PRESS_SPOTS`), matching active palms by rounded cell and
 * radius before picking free slots so a palm staying down while another lifts
 * never churns its bowl. Every follow and let-go passes `bowl` (`gpu.pressBowl`)
 * so the gap comes back through the same solver bowl that pressed it rather
 * than falling back to CPU cells.
 */
export class BassPresses {
  private static readonly EMPTY: readonly PressAt[] = [];
  readonly slots: readonly BassPress[] = Array.from({ length: PRESS_SPOTS }, () => new BassPress());
  private readonly matched = new Uint8Array(PRESS_SPOTS);
  private readonly used = new Uint8Array(PRESS_SPOTS);
  private readonly one: PressAt[] = [{ x: 0, y: 0, r: 1, depth: 0 }];

  forget(): void {
    for (let i = 0; i < this.slots.length; i++) this.slots[i].forget();
  }

  private letGoAll(size: number, cell: SquishCell, bowl?: BowlLay): void {
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].depth > 0) this.slots[i].letGo(size, false, cell, bowl);
    }
  }

  followOne(size: number, x: number, y: number, radius: number, depth: number, thin: boolean, cell: SquishCell, bowl?: BowlLay): void {
    const p = this.one[0];
    p.x = x; p.y = y; p.r = radius; p.depth = depth;
    this.follow(size, depth > 0 ? this.one : BassPresses.EMPTY, 1, thin, cell, bowl);
  }

  follow(size: number, list: readonly PressAt[], scale: number, thin: boolean, cell: SquishCell, bowl?: BowlLay): void {
    if (!thin) { this.letGoAll(size, cell, bowl); return; }
    const slots = this.slots, n = Math.min(list.length, slots.length);
    this.matched.fill(0);
    this.used.fill(0);
    // Match active palms that stayed on the same cell and radius first so
    // another spot turning on or off does not lift and re-press them.
    for (let j = 0; j < n; j++) {
      const p = list[j];
      if (!(p.depth > 0)) continue;
      const rx = Math.round(p.x), ry = Math.round(p.y), rr = Math.max(1, Math.round(p.r * scale));
      for (let i = 0; i < slots.length; i++) {
        if (this.used[i]) continue;
        if (slots[i].atSame(rx, ry, rr)) {
          this.matched[j] = 1;
          this.used[i] = 1;
          slots[i].follow(size, p.x, p.y, p.r * scale, p.depth, true, cell, bowl);
          break;
        }
      }
    }
    for (let j = 0; j < n; j++) {
      if (this.matched[j]) continue;
      const p = list[j];
      if (!(p.depth > 0)) continue;
      let pick = -1;
      for (let i = 0; i < slots.length; i++) {
        if (!this.used[i] && slots[i].depth === 0) { pick = i; break; }
      }
      if (pick < 0) {
        for (let i = 0; i < slots.length; i++) {
          if (!this.used[i]) { pick = i; break; }
        }
      }
      if (pick < 0) break;
      this.used[pick] = 1;
      slots[pick].follow(size, p.x, p.y, p.r * scale, p.depth, true, cell, bowl);
    }
    for (let i = 0; i < slots.length; i++) {
      if (!this.used[i] && slots[i].depth > 0) slots[i].letGo(size, true, cell, bowl);
    }
  }
}
