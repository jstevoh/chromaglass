import { GAP_FLOOR, plateRest, stampedDepth } from './sheet.ts';
import { KICK_HOLD, KICK_RELEASE } from './squish.ts';
import { GlassRoll, glassRollOf, rollFoot } from './glassRoll.ts';

/*
  The clock glass pressed on the kick as one rigid piece (PLAN 38w-28).

  What was wrong. Bass Drop's kick, and any look whose kick presses the
  glass across the dish (KICK_RADII), pumped the oil outward on every kick:
  in the lab, Lava Pop under that kick at 120 bpm went from 66% of its oil
  in the middle third of the frame to 44% in eight seconds, the gap reading
  its 0.0300 rest before each kick. A press and its release that bring the
  gap back where it was should bring the liquid back with it, and here they
  did not.

  Why. The press laid three nested bowls (squishDisc) and the shader closed
  each cell by Stefan's film on its own, 1/h² growing by 2a/h₀³ (gap.ts),
  so the middle closed slowly and the flank fast; the release
  (KickRelease) then opened the bowls linearly, the middle first. The gap
  went down through one sequence of shapes and came up through another. At
  a gap this thin the liquid's inertia is nothing (Reynolds well under one
  across the film), and a Stokes flow driven through a cycle of shapes
  moves the liquid by the area that cycle encloses in shape space, not by
  the shape it ends on: Purcell's scallop theorem read the other way
  round. A press and release that trace different paths is a pump.

  A real clock glass is rigid. A hand bears on it and the whole glass goes
  down by δ(t) and comes back up by δ(t): one shape, scaled by one depth.
  That path encloses no area, and over a kick the liquid comes back to
  where it was, less what the oil's own shear did with it on the way (which
  is the point: the liquids interact where the water shears, and this
  shear is what Lava Pop was missing, 38w-28's read of the round-five
  film). So the glass lays its gap as a target, depth × shape, eased down
  over KICK_HOLD and up over KICK_RELEASE along the same cosine, and lays
  each step only the change of that target, through the rhythm sheet's
  channel (gap.ts: laid as given, no Stefan closing counted twice, only the
  floor holding).

  The shape is the old discs' sum of clamped bowls, (1 − r²/R²)² over
  KICK_RADII, divided by how many there are, so it is 1 at the middle and
  `depth` is the middle's. A real glass on a film bends little but rocks
  and bears unevenly under a hand: the bowl is how that hand's weight sits
  on it, kept from the old press so the reach of a kick is what it was.
  The depth is what the old stamp closed the middle to (stampedDepth of the
  three discs' amount), so Beat Squeeze's dial means what it did.

  The hand's force, for the record: Stefan's F = 3πμR⁴ḣ / 2h³ for the glass
  coming down 1.2 mm of a 2 mm gap in 0.15 s over a 5 cm radius is 0.1 N on
  water and about 13 N on a 0.1 Pa·s oil: a firm press, not past a hand.

  And the spring. The plate's gap is pulled home each step, and a hand
  holds the glass where it put it. So the plate adds up what is laid here
  and its spring pulls to rest less that (squeezeUpdate, fluid/gap.ts): the
  glass lays its own change of dent, target − held, and the spring takes
  nothing from it that would have to be pressed again. Until PLAN 59-57m
  the spring pulled to rest under the glass too, and this worked out what
  it would take from the film under this press alone and laid that again.
  With the bass's palm on the same film the spring took far less, and the
  difference went in at every step: Lava Pop's kicks shut the plate's
  middle in a second and squeezed it white (`npm run glassload`).

  Off a thin gap (the old plate) there is no film to close, and the old
  discs and KickRelease still press it (FluidSimulation.pressKick).
*/

/** How long the hand takes to bring the glass down on a kick (s), at most KICK_HOLD, where it starts back up. */
export const GLASS_DOWN = KICK_HOLD;

/** The depth share of a kick `age` seconds after it landed: down over `down`, held to KICK_HOLD, back up over KICK_RELEASE, along one cosine. */
export function glassDepthShare(age: number, down = GLASS_DOWN): number {
  if (!(age > 0)) return 0;
  const d = Math.min(KICK_HOLD, Math.max(1e-3, down));
  if (age < d) return 0.5 * (1 - Math.cos(Math.PI * age / d));
  if (age < KICK_HOLD) return 1;
  const up = age - KICK_HOLD;
  return up < KICK_RELEASE ? 0.5 * (1 + Math.cos(Math.PI * up / KICK_RELEASE)) : 0;
}

/** How deep (gap units, at the middle) the glass goes for a kick of `amount` over each of `discs` discs, as the old stamp closed the middle. */
export function glassDepth(amount: number, discs: number): number {
  return stampedDepth(amount * Math.max(1, discs));
}

/*
  Kicks that overlap meet in the film, not in the depth (PLAN 47p-7c-2w-d-3c).

  What was wrong. Where two kicks' bowls bore on the same cell at once (a
  kick landing before the last one had come back up, or the band kicking
  faster than KICK_HOLD + KICK_RELEASE), the glass laid the sum of their
  depths, held only by the floor. Each depth is what one kick closes the
  rest gap to by Stefan's law (glassDepth, stampedDepth), so the sum said
  the second kick closed a film the first had already thinned as easily as
  an open one. It does not: in the lab, Classic kicked every step pinched
  its film to 0.14 of rest (the floor's neighbourhood), and the carry's
  fastest face sat there (PLAN 47p-7c-2w-d-3, Courant 36.8 at a gap 0.133
  of rest).

  The phenomenon. A glass pressed onto a liquid film by a force F has to
  push the liquid out sideways through the gap, and the thinner the gap the
  harder that is: Stefan's squeeze-film law for a disc of radius R through
  a liquid of viscosity μ is F = 3πμR⁴ (−dh/dt) / 2h³, the resistance going
  as one over the gap cubed. Rearranged, d(1/h²)/dt = 4F / 3πμR⁴: what a
  hand's push does, over any time and from any gap, is raise 1/h² by its
  impulse (force × time), not lower h by a fixed amount. So pushes add in
  1/h². A kick's depth was stamped from rest that way (1/h_k² = 1/rest² +
  the kick's share), so its push is 1/h_k² − 1/rest², and two kicks bearing
  at once leave 1/h² = 1/rest² + Σ (1/h_k² − 1/rest²). One kick is exactly
  what it was (the sum is that kick's own term, and the loop takes the
  depth itself where only one bears, so a lone kick lays bit for bit what
  it did). Two equal kicks that each close 0.030 to 0.018 summed to 0.006,
  a fifth of rest; in the film they leave 0.0141, under half: the second
  press meets a film (0.030/0.018)³, nearly five times, stiffer than the
  first did and closes it 0.004 more, not 0.012. The spring, the floor and the release stay as they
  were: they act on the depth this lays, as on one kick's.
*/

/** One kick's push on the film where the rest gap is `rest` and the kick alone would close it `depth`: 1/h² − 1/rest², h no thinner than the floor. */
export function filmPress(rest: number, depth: number): number {
  const h = Math.max(GAP_FLOOR, rest - depth);
  return 1 / (h * h) - 1 / (rest * rest);
}

/** The depth the film closes to under pushes summing `film` (filmPress's units) on a rest gap `rest`: Stefan's 1/h² = 1/rest² + Σ. */
export function filmDepth(rest: number, film: number): number {
  if (!(film > 0)) return 0;
  return rest - Math.max(GAP_FLOOR, 1 / Math.sqrt(1 / (rest * rest) + film));
}

/*
  Each kick's bowl, kept (PLAN 47p-7c-2). What was seen: on the Air at a
  pinned 384² grid, Classic with Beat Squeeze missed 625 and 710 refreshes a
  minute in two runs and the CPU's step went from 1.0 to 4.4 ms, so the
  squeeze's step was suspected. This loop was the obvious part of that cost:
  the glass reaches across the dish (KICK_RADII, 96 cells of a 192 grid), so
  every step visited all 36,864 cells, and at each one, for each live kick,
  worked the kick's depth share again (a cosine that is the same for every
  cell) and its bowl again (three clamped quadratics that never change while
  the kick lives). Both are now worked once: the share once a step, the bowl
  once for each set of radii, about its own middle, in doubles, so each
  cell's sum is the same arithmetic in the same order as before and the gap
  laid is bit for bit what it was (`npm run glassfast` holds that, and times
  it: 1.8 ms a step to 0.85 in node). The physics is untouched: the same
  rigid glass, the same target − held.
  The misses were not this. Five alternated runs on the Air afterwards
  (2026-12-06) missed none with the squeeze on, before and after this, and
  556 a minute with it off: a run misses about none or about 600 a minute
  whatever the squeeze does, with Chromium's GPU thread the busy one, and
  that is PLAN 47p-7c-2f. This stays because it is cheaper and lays the same.
*/
interface GlassKick { x: number; y: number; radii: number[]; reach: number; depth: number; down: number; age: number; bowl: Bowl; share: number }

/**
 * The bowl of a set of discs about its own middle, the sum over them of
 * (1 − r²/R²)² clamped at zero, on a (2R + 1)² square: the same for every
 * kick with those radii, wherever it lands, so it is worked once and kept.
 * Kept as doubles, as the sum was in the loop it replaces, so nothing rounds.
 */
interface Bowl { reach: number; side: number; s: Float64Array }
const bowls = new Map<string, Bowl>();
function bowlFor(radii: readonly number[], reach: number): Bowl {
  const key = radii.join(' ');
  let b = bowls.get(key);
  if (b) return b;
  const side = 2 * reach + 1, out = new Float64Array(side * side);
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const d2 = dx * dx + dy * dy;
      let s = 0;
      for (const r of radii) { const q = 1 - d2 / (r * r); if (q > 0) s += q * q; }
      out[dx + reach + (dy + reach) * side] = s;
    }
  }
  bowls.set(key, b = { reach, side, s: out });
  return b;
}

/** The rolling hand's bowl at (dx, dy) cells from it: the kick's own shape (bowlFor), worked where the hand is, between cells as well as on them. */
function footAt(dx: number, dy: number, radii: readonly number[]): number {
  const d2 = dx * dx + dy * dy;
  let s = 0;
  for (let n = 0; n < radii.length; n++) { const q = 1 - d2 / (radii[n] * radii[n]); if (q > 0) s += q * q; }
  return s / radii.length;
}

export class GlassPress {
  private kicks: GlassKick[] = [];
  /** The hand that stays on the glass and rolls it from kick to kick (Glass Roll, lib/glassRoll.ts, PLAN 38w-36), and the radii it bears on, cells. */
  readonly roll = new GlassRoll(glassDepthShare);
  private foot: number[] = [];
  /** The dent the plate holds now, after its spring (gap units, closed positive), L × L. */
  private held: Float32Array | null = null;
  private heldL = 0;
  /** Where `held` is not zero, inclusive; bi0 > bi1 for nowhere. */
  private bi0 = 1; private bi1 = 0; private bj0 = 1; private bj1 = 0;
  private rest: Float32Array | null = null;
  private restKey = '';
  /** Kicks pressed, steps laid, the gap laid, closed and opened (gap units summed over cells; laid = opened − closed), the deepest the dent went: for the checks. */
  kicksPressed = 0;
  steps = 0;
  laid = 0;
  closed = 0;
  opened = 0;
  /** Steps on which a kick was coming back up: for a check to see the glass let go. */
  releaseSteps = 0;
  deepest = 0;

  /** Kicks still pressing or coming back up. */
  get pressing(): number { return this.kicks.length; }

  /** Whether the glass is down anywhere or still pressing. */
  get live(): boolean { return this.kicks.length > 0 || this.roll.live || this.bi0 <= this.bi1; }

  /**
   * A kick on the glass at cell (x, y) of an L grid, the hand's weight over
   * discs of `radii` cells, `depth` gap units down at the middle. Returns the
   * cells it bears on and their depths summed at the bottom of the press, as
   * a stroke counts what it lays (applySquish), for the plate's counts.
   * With `roll` (Glass Roll) above 0 the kick is the rolling hand's: it bears
   * down where it is and rolls its weight on, and no straight press is laid.
   */
  press(L: number, x: number, y: number, radii: readonly number[], depth: number, down = GLASS_DOWN, roll = 0): { cells: number; depth: number } {
    if (!(depth > 0) || radii.length === 0) return { cells: 0, depth: 0 };
    if (glassRollOf(roll) > 0) {
      this.foot = rollFoot(radii, roll).map((r) => Math.max(1, r));
      this.roll.press(depth, roll, (x + 0.5) / L, (y + 0.5) / L);
      this.kicksPressed++;
      const R = Math.ceil(Math.max(...this.foot)), hx = this.roll.x * L - 0.5, hy = this.roll.y * L - 0.5;
      let cells = 0, sum = 0;
      for (let j = Math.max(0, Math.floor(hy - R)); j <= Math.min(L - 1, Math.ceil(hy + R)); j++) for (let i = Math.max(0, Math.floor(hx - R)); i <= Math.min(L - 1, Math.ceil(hx + R)); i++) {
        const s = footAt(i - hx, j - hy, this.foot);
        if (s > 0) { cells++; sum += depth * s; }
      }
      return { cells, depth: sum };
    }
    const rs = radii.map((r) => Math.max(1, Math.round(r)));
    const k = { x: Math.round(x), y: Math.round(y), radii: rs, reach: Math.max(...rs), depth, down, age: 0, bowl: bowlFor(rs, Math.max(...rs)), share: 0 };
    this.kicks.push(k);
    this.kicksPressed++;
    let cells = 0, sum = 0;
    for (let j = Math.max(0, k.y - k.reach); j <= Math.min(L - 1, k.y + k.reach); j++) {
      for (let i = Math.max(0, k.x - k.reach); i <= Math.min(L - 1, k.x + k.reach); i++) {
        const d2 = (i - k.x) ** 2 + (j - k.y) ** 2;
        let s = 0;
        for (const r of rs) { const q = 1 - d2 / (r * r); if (q > 0) s += q * q; }
        if (s > 0) { cells++; sum += depth * s / rs.length; }
      }
    }
    return { cells, depth: sum };
  }

  private restFor(L: number, curve: number): void {
    const key = `${L} ${curve}`;
    if (key === this.restKey) return;
    this.restKey = key;
    this.rest = new Float32Array(L * L);
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
      const r = plateRest((i + 0.5) / L, (j + 0.5) / L, curve);
      this.rest[i + j * L] = r;
    }
  }

  /**
   * One step of `dtSeconds` on an L grid: the glass's change of gap added to
   * `out` (gap units, negative closes), on Plate Shape `curve`. The look's
   * spring a step is taken and not used: the plate's own update answers for
   * it (the header, PLAN 59-57m). Returns the cells laid.
   */
  step(L: number, dtSeconds: number, _spring: number, out: Float32Array, curve = 0): number {
    if (!this.live) return 0;
    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 1 / 60;
    if (!this.held || this.heldL !== L) { this.held = new Float32Array(L * L); this.heldL = L; this.bi0 = 1; this.bi1 = 0; this.bj0 = 1; this.bj1 = 0; }
    this.restFor(L, curve);
    const held = this.held, rest = this.rest!;
    // The cells to visit: wherever the glass was held last step, and wherever a kick bears now.
    let i0 = this.bi0, i1 = this.bi1, j0 = this.bj0, j1 = this.bj1;
    let rising = false;
    const live: GlassKick[] = [];
    for (const k of this.kicks) {
      k.age += dt;
      k.share = glassDepthShare(k.age, k.down);
      if (k.share > 0) live.push(k);
      if (k.age > KICK_HOLD) rising = true;
      const R = k.reach;
      i0 = Math.min(i0 > i1 ? L : i0, Math.max(0, k.x - R)); i1 = Math.max(i1, Math.min(L - 1, k.x + R));
      j0 = Math.min(j0 > j1 ? L : j0, Math.max(0, k.y - R)); j1 = Math.max(j1, Math.min(L - 1, k.y + R));
    }
    // The rolling hand, where it has come to this step.
    this.roll.step(dt);
    const foot = this.foot, rolled = this.roll.depth, hx = this.roll.x * L - 0.5, hy = this.roll.y * L - 0.5;
    if (rolled > 0) {
      const R = Math.max(...foot);
      i0 = Math.min(i0 > i1 ? L : i0, Math.max(0, Math.floor(hx - R))); i1 = Math.max(i1, Math.min(L - 1, Math.ceil(hx + R)));
      j0 = Math.min(j0 > j1 ? L : j0, Math.max(0, Math.floor(hy - R))); j1 = Math.max(j1, Math.min(L - 1, Math.ceil(hy + R)));
    }
    let cells = 0, laid = 0, closed = 0, opened = 0, most = 0;
    let n0 = L, n1 = -1, m0 = L, m1 = -1;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const idx = i + j * L;
        // Each kick bearing here closes the film to its own depth; where more than one bears, they meet in 1/h² (filmDepths, above).
        let t = 0, pressing = 0, film = 0;
        const r0 = rest[idx];
        for (let n = 0; n < live.length; n++) {
          // Outside a kick's reach its bowl is nothing, and a kick that closes nothing here adds nothing.
          const k = live[n], R = k.reach, dx = i - k.x, dy = j - k.y;
          if (dx < -R || dx > R || dy < -R || dy > R) continue;
          const tk = k.depth * k.share * k.bowl.s[dx + R + (dy + R) * k.bowl.side] / k.radii.length;
          if (!(tk > 0)) continue;
          if (pressing === 0) t = tk;
          else {
            if (pressing === 1) film = filmPress(r0, t);
            film += filmPress(r0, tk);
          }
          pressing++;
        }
        if (rolled > 0) {
          const tk = rolled * footAt(i - hx, j - hy, foot);
          if (tk > 0) {
            if (pressing === 0) t = tk;
            else film = (pressing === 1 ? filmPress(r0, t) : film) + filmPress(r0, tk);
            pressing++;
          }
        }
        if (pressing > 1) t = filmDepth(r0, film);
        // No deeper than the floor allows, so nothing is refused and owed (gap.ts's sheet channel).
        const room = r0 - GAP_FLOOR;
        if (t > room) t = room;
        const change = t - held[idx];
        if (change !== 0) {
          out[idx] -= change;
          laid -= change;
          if (change > 0) closed += change; else opened -= change;
          cells++;
        }
        held[idx] = t;
        if (held[idx] !== 0) {
          if (i < n0) n0 = i; if (i > n1) n1 = i;
          if (j < m0) m0 = j; if (j > m1) m1 = j;
        }
        if (t > most) most = t;
      }
    }
    this.bi0 = n0; this.bi1 = n1; this.bj0 = m0; this.bj1 = m1;
    this.kicks = this.kicks.filter((k) => k.age < KICK_HOLD + KICK_RELEASE);
    this.steps++;
    if (rising) this.releaseSteps++;
    this.laid += laid;
    this.closed += closed;
    this.opened += opened;
    this.deepest = Math.max(this.deepest, most);
    return cells;
  }

  /** Let the glass go at once, nothing laid: a cleared plate. */
  forget(): void {
    this.kicks = [];
    this.roll.forget();
    this.held?.fill(0);
    this.bi0 = 1; this.bi1 = 0; this.bj0 = 1; this.bj1 = 0;
  }
}
