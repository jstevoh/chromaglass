import { sheetReach, STEFAN_FILM } from './sheet.ts';
import { DISH_GAP_METRES } from './turntable.ts';
import { hypot } from './hypot.ts';
/**
 * A hand on the top glass, and the glass coming back up (PLAN.md §10 step 4,
 * roadmap G in docs/bubbles-plan.md).
 *
 * What was reported: "a squeeze gives a smooth ring and a lift breaks into
 * fingers; today both finger". Squeezing a Hele-Shaw cell drives the liquid
 * outward, the viscous film pushing the thinner one ahead of it, and that is
 * the *stable* direction of Saffman–Taylor: the front stays round and the
 * dye piles into a clean ring. Lifting is the unstable one. The gap opens,
 * the film is sucked back in, and whatever is thinner (air, or the clear
 * liquid round the ring) invades the viscous film as fingers. Anyone who has
 * pressed two plates of glass together with a drop of paint between them and
 * pulled them apart has seen it: the paint comes away as a fern, never as a
 * ring.
 *
 * The plate had the two strokes the wrong way round. Its fingers were drawn
 * on the way down (`applySquish` thinning the film along a ring of spokes
 * and shoving the outflow along them) and the lift, which the solver does
 * run (the gap's spring, `squeezeUpdate` in wgsl/fluid.ts), had nothing in
 * it but a smooth inflow: the unstable stroke with no instability at all.
 *
 * So the press is now smooth: the film thins evenly under the palm, the
 * centre clears and the dye piles into a round rim. And a press remembers
 * itself. When it lets go (no press for 150 ms, the same pause that already
 * told one press from the next), the glass comes up over the next second,
 * and while it does the spokes come in from the rim: the gap opens fastest
 * along them and the liquid runs inward down them, so the rim the press
 * piled up is drawn back into the cleared centre as fingers. How hard the
 * lift fingers follows how deep the press went, so a long hard press lifts
 * into long fingers and a tap into short ones.
 *
 * The spokes are the same ones the press used to draw: their count, phase
 * and ragged widths come from where the press is and from Fingering. With
 * Fingering at 0 there are no spokes, the lift adds nothing, and the plate
 * is the plate it was (the gap's own spring still lifts it, smoothly).
 *
 * A drop's splash keeps its fingers on the way down: a falling drop's crown
 * spreading over the film is a different instability (the rim of a spreading
 * sheet, Rayleigh–Plateau), and a splash that went round would be a
 * regression nobody asked for. It is the `splash` stroke, drawn exactly as
 * every press was before.
 *
 * Pure, so the lab (`npm run lift`) lays the very same strokes on its plate
 * as the app does, and measures them there.
 */

/**
 * The glass's spring back toward rest, a fraction a step, from Press Lift
 * (`plateSpring`, 0..1) and how long a step is (`seconds`). The half-life
 * is 2.2 × (1 − Press Lift) + 0.12 of whatever `seconds` is counted in:
 * the app hands the old solver its look's step (Speed × 0.2, not seconds)
 * and a thin gap the show's real seconds (LiquidVisualizer, deriveStep).
 * Shared so `npm run presslift` springs the lab's glass as the app does.
 */
export function glassSpring(plateSpring: number, seconds: number): number {
  return 1 - Math.pow(0.5, seconds / Math.max(0.02, 2.2 * (1 - plateSpring) + 0.12));
}

/** A pause this long between presses is a release (ms): the same mark that told one press from the next. */
export const RELEASE_MS = 150;
/** How long the glass takes to come back up far enough to finger, in seconds of show. */
export const LIFT_SECONDS = 1.2;
/**
 * The lift's envelope time constant (s). The fingers form in the first
 * moments of the lift, while the gap opens fastest, and are then carried by
 * the flow: an exponential rather than a flat second, so they grow out of
 * the rim rather than switching on and off.
 */
export const LIFT_TAU = 0.3;
/**
 * The deepest press the lift remembers: the gap delta the outermost disc of
 * a press lays per step, summed over its steps. The film cannot go thinner
 * than the shader's floor, so past about 0.026 (the rest gap of 0.03 down to
 * 0.004) a longer press is not a deeper one: the Press tool held at 1× gets
 * there in about a tenth of a second, and a kick's squeeze at full is about
 * a tenth of the way.
 */
export const DEPTH_CAP = 0.026;
/**
 * The lift's per-step strength at the envelope's start, for a press that
 * went all the way down. Twice the Press tool's own per-step press at 1×
 * (0.004), measured in the lab (`npm run lift`, the rim's angular contrast
 * in the dye, at the default look's glass): at 0.004 the lift drew 0.037
 * and one finger; at 0.008, 0.073 and fifteen at the spokes, the
 * Fillmore's sunburst (at the fastest look's glass, 0.061 and seven against
 * 0.078 and ten). A shallower
 * press lifts by the square root of its share of the way down, so a tap (a
 * tenth of the way) lifts a third as hard a step rather than a tenth; with
 * the cap on the gap it can open no more than it pressed, and on the plate
 * that is a faint ripple at the spokes (0.004), too faint to count fingers.
 *
 * A kick (Beat Squeeze) lifts through the same memory as a hand, as its own
 * presser; it never did until its centre was rounded (PLAN §10 step 4),
 * since a stroke at a fraction of a cell laid nothing. Its gap is given back
 * alongside by `KickRelease`, which the cap keeps from opening past rest
 * however the two add.
 */
export const LIFT_GAIN = 0.008;

export type Stroke = 'press' | 'lift' | 'splash';

/**
 * What one cell of a stroke does: the gap delta (negative thins the film),
 * the velocity kick, and a multiplier on the dye (1 leaves it).
 */
export type SquishCell = (idx: number, gap: number, vx: number, vy: number, mul: number) => void;
/**
 * A press's bowl laid by the solver at its own cells (PLAN 18a-14, 18a-15):
 * centre and radius in logical cells, unrounded, the bowl −3·amount·(1 − d²/R²)²
 * squishDisc lays on a thin gap. The 192² grid's bowl, carried up by the
 * bilinear, reached the solver as facets with creases between them.
 */
export type BowlLay = (x: number, y: number, radius: number, amount: number) => void;

export interface Spokes { count: number; phase: number; seed: number }

const NO_SPOKES: Spokes = { count: 0, phase: 0, seed: 0 };
const discSpokes: Spokes = { count: 0, phase: 0, seed: 0 };
const spokePropScratch = { w: 0, len: 0, k: 0 };
const onSpokeScratch = { ang: 0, prop: spokePropScratch };

/**
 * Each press gets its own spoke count and phase (from where it is, so a held
 * press keeps them), and each spoke its own width, length and strength, with
 * a second harmonic shifting the spacing: a ragged sunburst with dye
 * surviving between the fingers, not a turbine.
 */
export function spokesAt(x: number, y: number, fingering: number, out?: Spokes): Spokes {
  if (!(fingering > 0)) {
    if (out) { out.count = 0; out.phase = 0; out.seed = 0; return out; }
    return NO_SPOKES;
  }
  const seed = (((x * 73856093) ^ (y * 19349663)) >>> 0);
  const count = 8 + (seed % 9) + Math.round(8 * fingering);
  const phase = ((seed >>> 8) % 1000) / 1000 * Math.PI * 2;
  if (out) { out.count = count; out.phase = phase; out.seed = seed; return out; }
  return { count, phase, seed };
}

function spokeProp(s: number, seed: number) {
  const h = ((s + 1) * 2654435761 + seed) >>> 0;
  spokePropScratch.w = 0.5 + ((h & 255) / 255) * 0.9;
  spokePropScratch.len = 0.45 + (((h >>> 8) & 255) / 255) * 0.6;
  spokePropScratch.k = 0.25 + (((h >>> 16) & 255) / 255) * 0.75;
  return spokePropScratch;
}

const TAU = Math.PI * 2;

/**
 * Where a direction falls on the spokes: how far onto one (−1..1) and which.
 *
 * Two seams were taken out of it when the lift came to be laid at the
 * solver's own cells (PLAN 18a-15, `spokeLift` in gpu/wgsl/splat.ts, which
 * is this function in WGSL). The spoke's index changed where n·warped +
 * phase crossed a whole turn, which is where the cosine is 1: the crest of
 * a spoke, so every spoke was two halves with two widths, lengths and
 * strengths, and the gap it opened stepped along its middle. Counted from
 * half a turn on, the index changes at a trough, where nothing is laid. And
 * the spacing's wobble ran at (n/2 + 1) turns a turn, a half-integer for an
 * odd count, so warped jumped where atan2 wraps (the −x axis). A whole
 * number of turns closes it. On the 192² grid both were a cell's step the
 * bilinear smeared; at 768² each is a cliff a solver cell wide.
 */
function onSpoke(theta: number, sp: Spokes, seamless = true) {
  const n = sp.count;
  // A drop's splash keeps the spokes it was drawn with (`npm run lift` holds it cell for cell): it is laid on the 192² grid, pushes and all.
  const warped = theta + 0.35 * Math.cos((seamless ? Math.floor(n / 2) + 1 : n * 0.5 + 1) * theta + sp.phase * 1.7) / n * TAU;
  const sIdx = seamless ? Math.floor(((n * warped + sp.phase) / TAU + 0.5) % n + n) % n : Math.floor(((warped + sp.phase / n) / TAU * n) % n + n) % n;
  const prop = spokeProp(sIdx, sp.seed);
  const raw = Math.cos(n * warped + sp.phase);
  // Narrow spokes: the cosine sharpened by this spoke's width.
  onSpokeScratch.ang = Math.max(-1, Math.min(1, (raw - (1 - prop.w * 0.85)) / (prop.w * 0.85)));
  return onSpokeScratch;
}

/** Hermite's smoothstep of t in 0..1: 0 and 1 met with no slope. */
const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * How much a lift opens the glass at (dx, dy) cells from its press's middle,
 * 0 to 1 before Fingering: along the spokes, from the rim inward, as far as
 * this spoke reaches. The invading front starts at the edge of the pressed
 * disc and runs toward the centre, strongest at the rim where the gap opens
 * first. A function of a point, not of a cell, so the solver lays the same
 * glass at its own cells (`spokeLift` in gpu/wgsl/splat.ts is this in WGSL,
 * and `npm run gridlay` holds the two against each other, PLAN 18a-15).
 *
 * Each of its edges is met with no slope (`smooth`): a spoke's sides, where
 * the sharpened cosine leaves 0 and reaches 1; its inner tip, where the CPU
 * once started a spoke at 0.35 of its strength in one step (eased over
 * the cell outward from where it started, so no spoke reaches further in
 * than it did: `npm run lift` reads the share of a ring opened near the
 * centre against near the rim, and easing it inward raised it); the reach,
 * where it was cut at a whole cell; and the rim, where the strength stops
 * growing. On the 192² grid each was a step or a kink the bilinear smeared
 * over a cell. At the solver's cells a kink is a crease a solver cell wide,
 * and a crease in the gap is a jump in its rate (squeezeUpdate's dh/dt, the
 * flow's source), which 18a-14 found drawing a press's polygon. Eased, a
 * spoke's glass has the total curvature of its width, not of its edges.
 */
export function liftShare(dx: number, dy: number, radius: number, reach: number, sp: Spokes): number {
  const dist = hypot(dx, dy);
  if (sp.count === 0 || dist >= reach || dist === 0) return 0;
  const { ang, prop } = onSpoke(Math.atan2(dy, dx), sp);
  if (ang <= 0) return 0;
  const inner = radius * (1 - prop.len);
  const along = Math.max(0, Math.min(1, (dist - inner) / Math.max(1, radius - inner)));
  const ends = smooth(Math.max(0, Math.min(1, dist - inner))) * smooth(Math.max(0, Math.min(1, reach - dist)));
  return smooth(ang) * prop.k * (0.35 + 0.65 * smooth(along)) * ends;
}

/**
 * One stroke over a disc of `radius` cells at (x, y) on an S × S grid,
 * reported cell by cell to `cell`.
 *
 * - `press`: the film thins evenly by `amount`, and that is all: the dye
 *   leaves the palm by the flow on a thin gap and by squeezeOut's carry on
 *   the old plate, never by a multiply (PLAN 19ak-38e). No spokes: the
 *   stable stroke.
 * - `lift`: `amount` is the lift's strength this step. Along the spokes,
 *   from the rim inward, the gap opens and the liquid is drawn toward the
 *   centre; between them nothing. The disc is a little wider than the
 *   press, so the fingers start from the rim the press piled, not inside it.
 * - `splash`: the press as it was drawn before, fingers on the way down, for
 *   a drop's impact.
 *
 * `thin` is a plate run as a thin gap (Thin Gap, PLAN §18a), where the
 * glass is all a hand lays and the flow does the rest. There the gap the
 * press closes carries the liquid out and the gap the lift opens draws it
 * back, so the strokes' own pushes and their dye multiplies (the cleared
 * centre, the piled rim, the lift's inward push along its spokes) would
 * move the colour a second time: a press lays only its dent, a lift only
 * its opening. Only those two so far: the other strokes (a drop's splash)
 * still lay their pushes and multiplies on a thin gap, a PLAN 18a item.
 * And the press's dent is a bowl, not a disc:
 *
 * A palm on a sheet of glass bends it. The glass is a plate clamped where
 * the liquid round the press holds it, under a load over the palm, and a
 * clamped circular plate under an even load deflects as (1 − r²/R²)²: as
 * deep in the middle as its stiffness lets it, sloping to nothing at the
 * edge with no kink (Timoshenko, a clamped plate's uniform load). The same
 * volume as a flat disc of the same depth is laid with a middle three times
 * as deep (the bowl holds a third of its cylinder), and the shader then
 * closes it as a film under a load closes (squeezeUpdate, h³). The flat
 * discs were a drawing, and on a thin gap their edges are steps in the gap,
 * which the collocated grid carries colour across badly (PLAN 18a-8): in the
 * lab, before the film closed as h³, the colour under the palm's middle
 * piled against the inner disc's step until the dye's ceiling clipped it.
 */
export function squishDisc(
  S: number, x: number, y: number, radius: number, amount: number, fingering: number,
  stroke: Stroke, pile: number, cell: SquishCell, thin = false,
): void {
  // A whole cell: a fractional centre makes every index fractional, and a
  // typed array drops those writes silently (Beat Squeeze, PLAN §10 step 4).
  x = Math.round(x);
  y = Math.round(y);
  const sp = fingering > 0 ? spokesAt(x, y, fingering, discSpokes) : NO_SPOKES;
  const spokeGain = fingering * 0.9;
  const smoothEdge = !thin && stroke === 'press' && radius > 0;
  const reach = stroke === 'lift' ? Math.round(radius * 1.15) : smoothEdge ? radius + 1 : radius;
  const r2 = reach * reach;
  const flat2 = smoothEdge && radius > 1 ? (radius - 1) * (radius - 1) : -1;
  for (let i = -reach; i <= reach; i++) {
    for (let j = -reach; j <= reach; j++) {
      const d2 = i * i + j * j;
      if (d2 >= r2) continue;
      const nx = x + i;
      const ny = y + j;
      if (!(nx > 0 && nx < S - 1 && ny > 0 && ny < S - 1)) continue;
      const idx = nx + ny * S;
      if (stroke === 'lift') {
        if (sp.count === 0 || d2 === 0) continue;
        const dist = Math.sqrt(d2);
        const w = liftShare(i, j, radius, reach, sp) * fingering;
        if (w <= 0) continue;
        const push = amount * 8 * w;
        /*
          The gap opens along the spoke ahead of the spring, back toward
          where the glass rests: half the lift's strength, and the shader's
          squeezeUpdate never lets an opening pass rest. Uncapped it did: at
          the default look's spring (the glass half way back in about 24 s)
          this opened the film to 0.081 against a rest of 0.030 (a quarter:
          0.055; check-skeptic), and the lab's own spring, forty times the
          app's, had hidden it. Capped, the fingers are the gap's more than
          the inward flow's (doubling the flow changed nothing; it takes 25
          times to matter): at a quarter the default look's rim read 0.038
          and two fingers, at half 0.073 and fifteen, and at the fastest
          look's spring 0.078 and ten.
          `npm run lift` holds all of it.
        */
        if (thin) cell(idx, amount * 0.5 * w, 0, 0, 1);
        else cell(idx, amount * 0.5 * w, -(i / dist) * push, -(j / dist) * push, 1);
        continue;
      }
      if (thin && stroke === 'press') {
        const q = 1 - d2 / r2;
        cell(idx, -3 * amount * q * q, 0, 0, 1);
        continue;
      }
      /*
        A press on the old plate lays its dent and nothing else (PLAN 19ak-38e,
        the owner's call, 2026-12-06: make it conserve). It used to clear the
        palm and pile a rim by multiplying the dye there, ×0.95 under the palm
        and ×1.01 on the rim every step it was held, which is dye unmade under
        the hand and made at the rim, in no proportion to each other: `npm run
        tools`' "keeps it" read the plate's total 303 → 253 in the hold on the
        Air, then 415 three seconds after the hand had gone. Liquid under a
        closing glass leaves with its colour; it is not bleached. The old
        plate's move is squeezeOut's carry (squeezeStep, lib/pressRing.ts), which lifts the
        colour under the palm and lays the same amount on the ring, read from
        one mirror, so the palm still clears and the rim still piles, once,
        with the dye it had. A thin gap's press already lays only its bowl
        (above), and the splash below keeps its multiplies (PLAN 19ak-38i).
      */
      /*
        The old plate's flat disc keeps a 2-cell centered smoothstep rim
        (PLAN 38w-19f) rather than a binary d² < r² step. Under Stefan's
        squeeze-film law (dh/dt ∝ h³, PLAN 38w-19e) the floor clamp no
        longer hides the 192² lattice staircase of overlapping discs: at
        the Press tool's middle disc (r = 27 = 0.6 R on lift's [45, 27, 12],
        r = 18 = 0.6 R on handPress's [30, 18, 8]), dg jumped from −2·amount
        to −amount along 4-fold grid steps (m = 4, 8, 12, 20, 24), settling
        to a steady non-round gap (contrast 0.029, 5 fingers, 0.19 at the
        spokes in `npm run lift`) and a stepped outer rim (0.097 at 1.0 R).
        The 2-cell ramp is exact −amount inside r − 1, 0 past r + 1, keeps
        the disc's area/volume, and drops the staircase below the check's
        bars (0.0013 and 0.05 at the spokes; outer rim 0.0047).
      */
      if (stroke === 'press') {
        if (!smoothEdge || d2 <= flat2) { cell(idx, -amount, 0, 0, 1); continue; }
        const edge = smooth(Math.max(0, Math.min(1, (radius + 1 - Math.sqrt(d2)) * 0.5)));
        if (edge > 0) cell(idx, -amount * edge, 0, 0, 1);
        continue;
      }
      let a = amount, vx = 0, vy = 0, mul = 1;
      if (fingering > 0 && d2 > 0) {
        const dist = Math.sqrt(d2);
        // Under the impact the glass clears: the dye is pushed out and the
        // centre reads as near-black glass.
        if (dist < radius * 0.3) mul *= 1 - Math.min(0.05, amount * 1.4) * fingering * (1 - dist / (radius * 0.3));
        const { ang, prop } = onSpoke(Math.atan2(j, i), sp, false);
        a *= Math.max(0.05, 1 + spokeGain * ang * prop.k);
        // The rim at the finger's end: a band hugging this spoke's own
        // tip, where the dye pushed along the channel piles up.
        const tipW = pile > 0 && ang > 0.1 ? Math.max(0, 1 - Math.abs(dist - radius * prop.len) / (radius * 0.2)) : 0;
        if (ang > 0 && dist < radius * prop.len) {
          const push = amount * 8 * ang * fingering * prop.k;
          vx = (i / dist) * push;
          vy = (j / dist) * push;
          if (ang > 0.25 && tipW === 0) {
            mul *= 1 - Math.min(0.08, amount * 2.2) * fingering * prop.k * (ang - 0.25) / 0.75 * (0.25 + 0.75 * dist / (radius * prop.len));
          }
        }
        if (tipW > 0) mul *= 1 + pile * prop.k * ang * tipW;
      }
      cell(idx, -a, vx, vy, mul);
    }
  }
}

/**
 * The press's memory: where it was, how deep it went, and when it let go.
 * `press` is told of every press as it happens (the outermost of a tool's
 * nested discs); `step` is asked once a solver step and returns the lift to
 * lay this step, or null.
 */
export class PressLift {
  private at: { x: number; y: number; radius: number; fingering: number } | null = null;
  private depth = 0;
  private lastAt = -Infinity;
  /** Lift steps laid since the last press let go: for a check to see the lift run. */
  steps = 0;

  press(x: number, y: number, radius: number, amount: number, fingering: number, nowMs: number): void {
    // A pause starts a new press, whose depth starts again.
    if (nowMs - this.lastAt > RELEASE_MS) this.depth = 0;
    this.lastAt = nowMs;
    this.steps = 0;
    if (!(fingering > 0)) { this.at = null; return; }
    this.at = { x, y, radius, fingering };
    this.depth = Math.min(DEPTH_CAP, this.depth + Math.max(0, amount));
  }

  /** Whether a press is being held now (pressed within the release pause). */
  held(nowMs: number): boolean { return nowMs - this.lastAt <= RELEASE_MS; }

  step(nowMs: number, dtSeconds: number): { x: number; y: number; radius: number; amount: number; fingering: number } | null {
    if (!this.at || this.held(nowMs)) return null;
    const age = (nowMs - this.lastAt - RELEASE_MS) / 1000;
    if (age > LIFT_SECONDS) { this.at = null; return null; }
    this.steps++;
    // Per second of show, not per step: a slower loop takes bigger steps.
    const amount = LIFT_GAIN * Math.sqrt(this.depth / DEPTH_CAP) * Math.exp(-age / LIFT_TAU) * (dtSeconds * 60);
    return { ...this.at, amount };
  }

  forget(): void { this.at = null; this.depth = 0; this.lastAt = -Infinity; this.steps = 0; }

  /** Whether (x, y) is this press's place: within its radius of where it was. */
  near(x: number, y: number, radius: number): boolean {
    return !!this.at && hypot(x - this.at.x, y - this.at.y) < Math.max(radius, this.at.radius);
  }

  /** Whether there is anything left to remember: a press held, or a lift still to run. */
  get live(): boolean { return this.at !== null; }
}

/** Who pressed: a hand (the Press tool, a finger, the pad, a person standing still), the beat squeeze's kick, or a bubble's standing squeeze on its footprint (a held Blow's straw bubble is one), so a count of the hand's cells is the hand's alone. */
export type Presser = 'hand' | 'kick' | 'bubble';

/**
 * Every press on one plate, each remembered where it is. One memory for the
 * whole plate (the first draft) let every presser overwrite it: two fingers
 * on the Press, lifting one gave nothing while the other held, and a kick
 * within a second of a hand letting go moved the hand's lift to the kick's
 * place and started it again (the pre-push review). So a press is matched
 * to the memory of the same presser at the same place, and a press anywhere
 * else is a memory of its own. At most eight, the oldest let go first.
 */
const EMPTY_LIFTS: { x: number; y: number; radius: number; amount: number; fingering: number }[] = Object.freeze([]) as unknown as { x: number; y: number; radius: number; amount: number; fingering: number }[];

export class PressLifts {
  private list: { who: Presser; m: PressLift }[] = [];

  press(who: Presser, x: number, y: number, radius: number, amount: number, fingering: number, nowMs: number): void {
    let e = this.list.find((q) => q.who === who && q.m.near(x, y, radius));
    if (!e) {
      // Nothing to lift into fingers, and nothing here to stop.
      if (!(fingering > 0)) return;
      e = { who, m: new PressLift() };
      this.list.push(e);
      if (this.list.length > 8) this.list.shift();
    }
    e.m.press(x, y, radius, amount, fingering, nowMs);
  }

  /** The lifts to lay this step, one for each press that has let go and not yet finished lifting. */
  step(nowMs: number, dtSeconds: number): { x: number; y: number; radius: number; amount: number; fingering: number }[] {
    if (this.list.length === 0) return EMPTY_LIFTS;
    const out = [];
    for (const { m } of this.list) {
      const l = m.step(nowMs, dtSeconds);
      if (l) out.push(l);
    }
    this.list = this.list.filter((q) => q.m.live);
    return out;
  }

  /** Whether any press is held now. */
  held(nowMs: number): boolean { return this.list.some((q) => q.m.held(nowMs)); }

  /** Lift steps laid, over every press remembered. */
  get steps(): number { return this.list.reduce((n, q) => n + q.m.steps, 0); }

  /** How many presses are remembered. */
  get size(): number { return this.list.length; }

  forget(): void { this.list = []; }
}

/*
  Beat Squeeze's press, as nested discs in cells of a 128-cell plate (the
  app scales them by GRID_SCALE): a rough dome, deepest in the middle.

  They were 40, 27 and 15, a palm's press in the middle of the plate, and a
  palm is not what presses on the beat: the projectionist pushes the top
  glass, and a glass is rigid, so the gap closes over most of the dish at
  once and the liquid under all of it goes out toward the rim, the picture
  blooming outward and drawn back as the glass lifts. Measured in the lab on
  a thin gap (forty pools of colour, a kick every half second held and let
  go as the app does, the dye's L1 change against the same plate unpressed):
  the palm-sized press moved the picture 0.15 at most at the default
  squeeze, the dish-wide one 0.43; at full, 0.37 against 0.76. The volume a
  kick moves is the press's depth times its area, and the palm had a
  seventh of the dish's area (PLAN 27b).
*/
export const KICK_RADII = [64, 44, 24];
/**
 * How deep Beat Squeeze presses each of KICK_RADII on a kick, for the slider,
 * the bass the analyser reads (0–1, /70) and the bar's accent.
 *
 * Squeeze is shaped quadratically (`squeeze²`): a linear slider slammed the
 * plate at low-to-mid values (at 10% it was already a tenth of full, moving
 * colour by whole cells in a single frame), so only down at 1% did it feel
 * comfortable to watch. The square opens the bottom half of the dial into an
 * organic breathing range (at 10% it presses what 1% did before, at 30% a
 * tenth, and at 90% still 81% of full). The accent and bass scaling remain
 * linear.
 */
export function kickDepth(squeeze: number, bass01: number, accent: number): number {
  const s = squeeze * (0.38 + 0.62 * squeeze);
  return 0.005 * s * (0.6 + 0.4 * bass01) * accent;
}
/** How long a kick's press stays down before the glass lets go (s): the same pause that tells a hand's press from its lift. */
export const KICK_HOLD = RELEASE_MS / 1000;

/*
  Where the kick presses, and how far its press reaches (PLAN 27f-3).

  KICK_RADII above is a rigid glass pressed: a glass bends so little over a
  dish that the gap closes across most of it at once, and the liquid under
  all of it goes out toward the rim and back, which is the whole picture
  breathing in and out on every kick. That is a frame move (PLAN 27a-8),
  which is why Beat Squeeze sat at 0 on every look but Bass Drop.

  A press that stays where it is pressed needs a cover that bends: a thin
  sheet laid on the liquid (the rhythm sheet, 0.1 mm of polyester film, an
  overhead projector's transparency) under a fingertip. How far a pressed
  sheet's dent spreads is elastohydrodynamics: the sheet's bending against
  the film's lubrication flow, w_t = (h³/12μ)∇²(D∇⁴w − F), a sixth-order
  diffusion whose only length after a press held for T is the bending length

      ℓ = (D h³ T / 12 μ)^(1/6)

  (Hosoi and Mahadevan 2004; Lister, Peng and Neufeld 2013), D the sheet's
  bending stiffness E t³/12(1 − ν²). The dent a held point force leaves is,
  in Fourier, (F/D)(1 − e^(−(kℓ)⁶))/k⁴: it crosses zero at 2.28ℓ (DENT_REACH,
  integrated numerically), and inside that it is within a tenth of the
  clamped bowl (1 − r²/R²)² that squishDisc already lays on a thin gap, with
  0.29 of its cylinder's volume against the bowl's third. So the kick lays one
  such bowl of radius 2.28ℓ.

  The liquid sets the reach. On the default oil (Thickness 0.45) the dent is
  28 cells of a 128 plate across its radius, a fifth of the dish; in water 47,
  most of the middle; in glycerine 15, a fingertip's dimple. A thin liquid
  runs out from under the sheet fast enough for the bend to spread before the
  kick lets go, a thick one holds the sheet up round the finger. (As the
  lubrication equation has it, which is the liquid's own pace only in
  glycerine: in 2 mm of the default oil the layer's viscous time h²/ν is
  0.18 s (1.6 s in the 6 mm gap before PLAN 38r), still many times the dent's, and the liquid's inertia rings the
  sheet; PLAN 27f-8(f).)

  That was 27f-3, and its reach left out the liquid's weight. A sheet
  floating on a layer is held up where it is pushed down by Archimedes as
  well as by its stiffness, and at a dent's size the weight is the larger
  (they balance at (D/ρg)^(1/4), 14 mm). The sheet is now solved
  (lib/sheet.ts, PLAN 27f-4) with its weight and the dish's rim, and the
  dent's reach is the solved one's (sheetReach, the same equation by
  quadrature): 35 cells of 128 in water, 27 on the default oil, 15 in
  glycerine. The weight makes the thin liquids' dents narrower than the
  bending length alone did (water's 47 was most of the dish) and leaves
  the thick ones' as they were, where the kick's hold is too short for the
  weight to matter. The bending-length stamp, DENT_REACH and SHEET_D are
  kept for the record and for the frame-moving looks' glass, which is not
  a sheet.
*/
/** The rhythm sheet's bending stiffness, N·m: 0.1 mm of polyester (E 4 GPa, ν 0.4). */
export const SHEET_D = (4e9 * 1e-4 ** 3) / (12 * (1 - 0.4 * 0.4));
/** Where the dent of a held point force on an elastic sheet over a thin film crosses zero, in bending lengths, its weight left out (27f-3). */
export const DENT_REACH = 2.28;
/**
 * The sheet's dent radius, in plate widths, for a liquid of kinematic
 * viscosity `nu` (m²/s; lib/turntable.ts thicknessViscosity) under a press
 * held `hold` seconds, at a gap `gapMetres` deep, on a plate `plateMetres`
 * across: where the solved sheet's held dent crosses zero (lib/sheet.ts sheetReach).
 */
export function dentRadius(nu: number, hold = KICK_HOLD, gapMetres = DISH_GAP_METRES, plateMetres = 0.2, density = 1000): number {
  return sheetReach(nu, hold, gapMetres, density, SHEET_D) / plateMetres;
}
/**
 * The discs a kick presses, in cells of a 128-cell plate, and each one's
 * share of the press: the glass's three across the dish where the look may
 * move the frame (Frame Sway above 0, the cover loose; lib/plateRock.ts
 * FRAME_MOVING_LOOKS) or where the look presses the whole glass (`glass`,
 * Press the Whole Glass), and otherwise the sheet's one dent, as deep in the
 * middle as the glass's three stacked (each bowl's middle is three times its
 * amount, so the one dent carries all three's).
 */
export function kickPress(nu: number, sway: number, gapMetres?: number, glass?: boolean): { radii: number[]; share: number } {
  // And the glass wherever the look asks the kick to press it whole (Press the Whole Glass, PLAN 38w-28).
  if (glass || (Number.isFinite(sway) && sway > 0)) return { radii: KICK_RADII, share: 1 };
  const h = Number.isFinite(gapMetres) ? gapMetres! : DISH_GAP_METRES;
  return { radii: [Math.max(4, Math.round(dentRadius(nu, KICK_HOLD, h) * 128))], share: KICK_RADII.length };
}
/** How long the glass takes to give a kick's press back (s): a third of a second, done before the next kick at 120 bpm. */
export const KICK_RELEASE = 1 / 3;

/**
 * A kick's press, given back.
 *
 * The rhythm plate is meant to be a pulse: "on a kick the projectionist
 * presses the top glass and the dye spreads out in a ring, then relaxes
 * back". The press half was always there; nothing laid the relaxing half,
 * because the press itself never landed (its fractional centre, PLAN §10
 * step 4), so nobody saw it was missing. With the press landing, the only
 * thing left to bring the glass back up was the gap's spring, and the
 * app's spring is slow: at the default look the glass comes half way back
 * in about 24 s, at the Fillmore's in about 50, and a band kicks twice a
 * second. Pressed again and again, never let go, the lead plate's middle
 * went to the floor and stayed there. `npm run lift` lays the kick's own
 * three discs on a plate with the shader's clamps, at the Fillmore's
 * squeeze and glass, kicks at 140 bpm and the bass at 0.7: without a
 * release 100 % of the pressed disc is on the floor after 40 s (its mean
 * 0.0045 against a rest of 0.030). A one-off run of the same at 120 bpm
 * put the default look at 93 % after 40 s and the Soap Film at 76 %: the
 * middle of the show a dead black disc a few seconds into a song. A hand on the
 * Press tool does not have this: a person lets go, and the lift is the glass
 * coming up.
 *
 * So a kick lets go too. It is held for `KICK_HOLD` (the rim stands up and
 * the ring spreads while it is down, and the lift's spokes, laid after the
 * same pause, find the film still thin), then the gap it took is given back
 * over `KICK_RELEASE`, disc for disc, no more than it pressed.
 *
 * The release uses a cosine ease (`0.5 * (1 - cos(π · p))`): a linear ramp
 * created abrupt velocity steps at the hold and at the end of the release
 * (constant rate of opening, then an instant stop). The cosine starts with
 * zero upward velocity, accelerates smoothly to peak recoil, and eases
 * smoothly back into rest as a chest breathing out does. What is given back
 * still sums to the press exactly, finishing within the same third of a
 * second.
 *
 * Held, it holds (PLAN 38l). On a thin gap the glass comes back up against
 * the film's suction at k(h₀ − h)(h/h_s)³ (squeezeUpdate), which for a
 * kick's shallow dent is (1/STEFAN_FILM)³ times Press Lift's own rate near
 * rest (37 at 0.30; 64 at the first 0.25, when this was measured): let alone
 * through its hold the kick's dent across the dish lost
 * a tenth of its depth, and the ring 30 cells out went 3.6 cells against the
 * 4.2 it goes held (npm run rides). A hand holding the glass down balances
 * the glass's restoring force, K(h₀ − h), through the same film: the press
 * closes at a(h/h₀)³ for its rate a at rest, the lift opens at
 * k(h₀ − h)(h/h_s)³, so the hold that keeps the dent where it is lays
 * k·amount/STEFAN_FILM³ a step in each disc, the same at any depth. On the
 * old plate the spring is the plain one and the hold is nothing.
 *
 * Counted in seconds of plate time, not steps: the governor halves the
 * step rate on a slow machine and doubles each step's `dtSeconds`, and the
 * release should take the same third of a second either way. What is given
 * back always sums to what was laid, whatever the steps.
 *
 * `npm run lift` drives this on that plate (`npm run squeeze` in the app).
 */
export class KickRelease {
  private list: { x: number; y: number; radii: number[]; amount: number; age: number; given: number; thin: boolean }[] = [];
  /** Release steps laid, over every kick: for a check to see the release run. */
  steps = 0;
  /** Kicks pressed, each owed a release: for the same check. */
  kicks = 0;
  /** The gap given back, summed over every cell written: the plate's check sets it against the depth its kicks pressed. */
  given = 0;

  /** A kick pressed `amount` into each disc of `radii` (cells) about (x, y), on a thin gap (`thin`, a bowl: squishDisc) or not. */
  kick(x: number, y: number, radii: number[], amount: number, thin = false): void {
    if (!(amount > 0) || radii.length === 0) return;
    this.list.push({ x: Math.round(x), y: Math.round(y), radii: radii.slice(), amount, age: 0, given: 0, thin });
    this.kicks++;
  }

  /**
   * One step of `dtSeconds`: each kick still held holds the glass against
   * the gap's spring `spring` this step (squeezeUpdate's gapSpring), and each
   * past its hold gives back its share of the gap, through `cell`.
   */
  step(S: number, dtSeconds: number, cell: SquishCell, spring = 0): void {
    if (this.list.length === 0) return;
    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 1 / 60;
    const hold = Number.isFinite(spring) && spring > 0 ? spring / STEFAN_FILM ** 3 : 0;
    for (const k of this.list) {
      k.age += dt;
      if (k.age <= KICK_HOLD + 1e-9) {
        if (k.thin && hold > 0 && k.age > dt + 1e-9) for (const r of k.radii) squishDisc(S, k.x, k.y, r, k.amount * hold, 0, 'press', 0, cell, true);
        continue;
      }
      // Smooth cosine ease: zero initial velocity, gentle swell and recoil.
      const p = Math.min(1, (k.age - KICK_HOLD) / KICK_RELEASE);
      const ease = 0.5 * (1 - Math.cos(Math.PI * p));
      const owed = k.amount * ease - k.given;
      if (!(owed > 0)) continue;
      k.given += owed;
      // In the shape it was pressed in, so what comes back is what went.
      for (const r of k.radii) squishDisc(S, k.x, k.y, r, -owed, 0, 'press', 0, (idx, g, vx, vy, m) => { this.given += g; cell(idx, g, vx, vy, m); }, k.thin);
      this.steps++;
    }
    this.list = this.list.filter((k) => k.given < k.amount * (1 - 1e-9));
  }

  /** Kicks still to give back. */
  get size(): number { return this.list.length; }

  forget(): void { this.list = []; }
}

/*
  Sound Drive's bass, as the glass (PLAN 27e).

  What was reported: "Generally I don't feel like music is having as much
  impact on the visuals as I would like." Sound Drive's two pushes were the
  bass burst (a radial velocity laid every step while the bass is up, a
  ring of pushes 36 cells across) and the kick ring's outward kick (14
  cells pushed out along the ring). On a thin gap, every look since #248,
  both do nothing: a push straight out from a point is a gradient, and in a
  liquid that cannot be squeezed into less room a gradient is what the
  projection takes out, the seventh time this codebase has found that
  (LiquidVisualizer's finger, "every tool leaves the plate at an idle
  plate's speed"). Measured in the lab on forty pools of colour, the dye's
  change against the same plate left alone over two seconds (`npm run
  musicforce`): the burst held through it at a bass of 0.8 and the default
  Sound Drive moved 0.006 of the plate's colour, the kick ring four times
  0.008, a look's own stir (Turbulence 0.3 with the band) 0.86, one Beat
  Squeeze kick 0.65.

  Liquid can only be pushed out from a point under a cover glass by giving
  it somewhere to go: more liquid poured in there (a source, which a drop
  is, PLAN 18c) or less room there (the glass pressed). A source adds
  volume that never leaves except over the rim, so with the band playing a
  burst's worth every step it would flush the plate out over the rim in a
  minute, Classic's ferrofluid ring with it. The glass pressed and let up
  is what a projectionist's hand does with the bass line (the kick's quick
  press is Beat Squeeze's), and it gives back what it took. So the bass is
  the hand on the glass: pressed as deep as the bass is loud, over a palm
  where the burst was, followed step by step, let up as the bass falls and
  all the way when the music stops. The glass moves the liquid only while
  it is moving (squeezeUpdate: the flow is the gap's rate), so the plate
  breathes out as the bass comes in and back as it goes, and holds still
  under a steady one, as a plate under a still hand does.

  `bassPressDepth` is the depth for the route's level (0–1, the burst's
  reading: it pushed above 0.25) and Sound Drive: BASS_PRESS at a full
  bass and Sound Drive 0.45, the burst's "1×", up to half again at 0.68
  and over. In the lab at the default Sound Drive (0.6), a bass going
  between 0.8 and 0.3 each second moves 0.25 of the plate's colour as it
  comes in and gives back all but 0.04 as it goes (`npm run musicforce`).
*/
/*
  The route's level as the hand reads it: the band's own ceiling is full
  depth. The routes read bands over 70 (levels01), and a calibrated band runs
  to 85 at the default Sensitivity, so a loud groove's bass sat at full more
  than half the time: measured on the showreel's minute, 0.55 of every second
  of the groove pinned at 1. Pinned, the glass is held down flat (the flow is
  the gap's rate, above) and the groove's kicks moved nothing, while a
  breakdown's bass, under the line, rose and fell with every note and moved
  the plate more than the band at full (the showreel's busier breakdowns, PLAN
  28d; `npm run breakdown`). Over 85 the band's loudest is the hand's deepest,
  and the kicks of a loud groove press and let go. Energy is already 0 to 1,
  held under 0.85 calibrated, so it is read over 0.85.

  The burst on a thick gap keeps its old scale: it pushes on the level, not
  on the level's change, so a pinned bass is a full push there, as it was.
*/
/** The velocity route's reading (`getAudioValue`, 0–1) as the depth's level: 85, a band's ceiling, is full. */
export function bassPressLevel(routeValue: number, energyRoute: boolean): number {
  const v = Number.isFinite(routeValue) ? routeValue : 0;
  return Math.max(0, Math.min(1, energyRoute ? v / 0.85 : v * (100 / 85)));
}
/**
 * The press the show asks for this step: the route's reading over its ceiling,
 * Sound Drive, and the passage's loudness (lib/soundLevels.ts, `Passage`; an
 * absent one is 1). One function so the plate and `npm run breakdown` press
 * the same glass.
 */
export function bassPressFor(routeValue: number, energyRoute: boolean, impact: number, passage: number | undefined, boost = 1): number {
  const g = Number.isFinite(passage) ? Math.max(0, Math.min(1, passage as number)) : 1;
  return bassPressDepth(bassPressLevel(routeValue, energyRoute), impact) * g * bassBoostGain(boost);
}
/*
  Bass Boost, as the hand takes it (PLAN 27g). What was reported: "I don't feel
  like it actually does anything". The slider multiplied the ranged bass
  reading, 0 to 85 at the default Sensitivity, and everything that reads the
  bass takes it over 70 or 85 and stops: at 2× the reading sat over the
  hand's ceiling 0.57 of the time on the band's chorus (0.00 at 1×), at 3×
  0.70, and the press's change a second fell from 3.06 to 1.83 and 0.90 while
  its deepest rose only 8% (`npm run bassboost`). So turning Bass Boost up
  held the glass flat and the kicks moved less. The kick detector reads the
  spectrum and never saw it (29 kicks at every setting).

  A bass boost on a rig is a gain: more cone excursion for the same line, the
  line's shape kept. So the hand follows the reading with the boost taken back
  off (`routeValue` here is that, the dynamics the kicks ride kept in range:
  the caller divides the boost out of the bass before `getAudioValue` clips
  it at 100, or a boosted bass would lose its shape there) and lays the boost
  as a gain on the force: the press's depth, the burst's push, the kick's dye. At 1× it
  is exactly the hand it was. Only the velocity route when it is the bass
  takes this; a route the owner sent to the mids or the energy has no bass to
  boost.
*/
/** The bass route's value (`getAudioValue`'s 'bass', 0–1) with the boost taken back off the reading first. */
export function bassRouteValue(bass: number, boost: number | undefined): number {
  return Math.max(0, Math.min(1, (Number.isFinite(bass) ? bass : 0) / bassBoostGain(boost) / 100));
}
/** The boost as a gain, kept to the slider's travel, 0.25 (the bass cut to a quarter) to 5 (and away from a zero or a NaN a bad save could leave). */
export function bassBoostGain(boost: number | undefined): number {
  return Number.isFinite(boost) ? Math.max(0.25, Math.min(5, boost as number)) : 1;
}
export const BASS_PRESS = 0.004;
/** The bass's depth for the velocity route's level (0–1) and Sound Drive (`impact`): see above. */
export function bassPressDepth(level01: number, impact: number): number {
  const over = Math.max(0, Math.min(1, ((Number.isFinite(level01) ? level01 : 0) - 0.25) / 0.75));
  return BASS_PRESS * over * Math.min(1.5, Math.max(0, Number.isFinite(impact) ? impact : 0) / 0.45);
}

/**
 * The hand on the glass that follows the bass: `follow` each solver step
 * with where, how wide and how deep, and it presses or lets up by the
 * difference, so what is down is always the depth asked. Moved (an area
 * look's bass going to its next area) it gives everything back where it was
 * before pressing the new place, so nothing is left pressed behind it.
 * Changes under `BASS_STEP` of BASS_PRESS wait for a larger one (the
 * analyser's smoothing makes most steps' change tiny, and each write is a
 * palm's worth of cells), so the glass is never more than that from the
 * depth asked. In the press's bowl, no Fingering: a hand riding a bass line
 * is not opening fingers.
 */
export const BASS_STEP = 0.03;
export class BassPress {
  private hasAt = false;
  private atX = 0;
  private atY = 0;
  private atR = 0;
  private atThin = false;
  private atFine = false;
  /** The depth the glass is down now, each disc's amount as `squishDisc` takes it. */
  depth = 0;

  /**
   * `bowl` (a thin gap whose solver lays a press's bowl at its own cells,
   * PLAN 18a-15): the hand's bowl laid there, not on the 192² grid, whose
   * bilinear carried it up as facets. Each change of depth is a bowl, so
   * the glass was creased afresh every time the bass moved it.
   */
  follow(S: number, x: number, y: number, radius: number, depth: number, thin: boolean, cell: SquishCell, bowl?: BowlLay): void {
    const want = Number.isFinite(depth) && depth > 0 ? depth : 0;
    x = Math.round(x); y = Math.round(y); radius = Math.max(1, Math.round(radius));
    const moved = this.hasAt && (this.atX !== x || this.atY !== y || this.atR !== radius);
    if (moved || (want === 0 && this.depth > 0)) this.letGo(S, thin, cell, bowl);
    const d = want - this.depth;
    if (d === 0 || Math.abs(d) < BASS_STEP * BASS_PRESS) return;
    const fine = thin && !!bowl && !(this.hasAt && !this.atFine);
    if (fine) bowl!(x + 0.5, y + 0.5, radius, d);
    else squishDisc(S, x, y, radius, d, 0, 'press', 0, cell, thin);
    this.depth = want;
    if (want > 0) {
      this.hasAt = true;
      this.atX = x;
      this.atY = y;
      this.atR = radius;
      this.atThin = thin;
      this.atFine = fine;
    } else {
      this.hasAt = false;
    }
  }

  /**
   * Give back everything pressed, where it was pressed and in the shape it
   * was pressed in (a bowl on a thin gap), whatever `thin` says now: a look
   * that turns Thin Gap off mid-show would otherwise give a flat disc back
   * for a bowl, leaving the middle pressed and lifting the rim.
   */
  letGo(S: number, _thin: boolean, cell: SquishCell, bowl?: BowlLay): void {
    if (this.hasAt && this.depth > 0) {
      if (this.atFine && bowl) bowl(this.atX + 0.5, this.atY + 0.5, this.atR, -this.depth);
      else squishDisc(S, this.atX, this.atY, this.atR, -this.depth, 0, 'press', 0, cell, this.atThin);
    }
    this.depth = 0;
    this.hasAt = false;
  }

  /** Drop it without laying anything: the plate it pressed was cleared. */
  forget(): void { this.depth = 0; this.hasAt = false; }
}
