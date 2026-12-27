import { standing } from './tufts';

/**
 * Wind over the plate: gusts that push the open liquid, and planted things
 * that sway in them and stay where they grow (Windblown).
 *
 * The owner's words for it: the wind blows "the surface of the lake and the
 * trees", the trees are "rooted in place and can't move as much as the water",
 * and there is "low and high frequency movement". Each of those is a thing in
 * the air or the plant, and each is here as itself.
 *
 * The gusts. Wind near the ground is not one push. It is a pattern of faster
 * and slower air that the mean wind carries along nearly unchanged (Taylor's
 * frozen turbulence), drawn out along the wind into streaks several times as
 * long as they are wide. So the air here is a sheet of noise that slides past
 * the plate: a broad one for the gusts, seconds long, and a fine one that goes
 * by faster, for the flutter. Both have a mean of nothing, because the dish is
 * closed: a steady even push on a closed dish moves no liquid, it only leans
 * on the far wall, and what does move it is one streak pushing harder than the
 * one beside it.
 *
 * The open liquid takes that as a drag along its face, in pascals, through the
 * texture the hand's Blow writes (lib/breath.ts, the solver's `hsBody`). It
 * flows where it is pushed, and goes on.
 *
 * What is planted takes it as a bent stem does: a weight on a spring, with
 * damping, pushed by the air at that place. It leans, it swings back, and its
 * own frequency decides which wind it answers. A bough is slow and answers the
 * gusts; leaves are light and stiff and answer the flutter; grass is between.
 * Those are the low and the high of it, and they come from the plant and not
 * from a filter on the sound. The liquid held among the stems goes with them,
 * through the texture the hand's fingers write (lib/handSolid.ts): a solid in
 * the cell, moving at the stem's speed, whose drag the liquid cannot outrun.
 * That is flow through a flexible canopy. A swing that comes back brings the
 * colour back with it, which is why a tree's paint is still a tree after ten
 * minutes of wind and the open paint is not where it was.
 *
 * Not real, and said so: the air does not feel the plants (a real canopy slows
 * it and sheds its own eddies), and a stem has its first mode only.
 */

/** What grows where, one entry a cell of the hand tools' grid. */
export type Roots = {
  /** The cells that hold something planted. */
  cells: Int32Array;
  /** How much of the cell the stems fill, 0 to 1. */
  hold: Float32Array;
  /** How far a full gust leans it, and a full flutter shakes it, in plate widths. */
  lean: Float32Array; shake: Float32Array;
  /** Its slow and its quick frequency, hertz. */
  slow: Float32Array; quick: Float32Array;
  /** The open liquid's share of the wind, every cell: 0 where something shelters it. */
  open: Float32Array;
  /** Rows that hold anything planted. */
  y0: number; y1: number;
};

/** The hardest a gust and a flutter drag on open liquid, pascals. A hand's breath is 1.18 (lib/breath.ts). */
export const GUST_STRESS = 0.2;
export const FLUTTER_STRESS = 0.3;
/** How fast each pattern goes by, plate widths a second. */
export const GUST_SPEED = 0.16;
export const FLUTTER_SPEED = 0.62;
/** The share of critical damping: boughs and stems in air ring a little. */
const DAMP_SLOW = 0.22, DAMP_QUICK = 0.12;
/** The noise sheet's side, and how much of the plate it spans along and across the wind. */
const SHEET = 128;
const GUST_SPAN = [2.4, 0.62], FLUTTER_SPAN = [0.62, 0.21];

/** A repeating sheet of smooth noise, mean nothing, one standard deviation about 0.5. */
function sheet(seed: number): Float32Array {
  const out = new Float32Array(SHEET * SHEET);
  let s = seed >>> 0;
  const rand = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (const [cells, gain] of [[8, 1], [16, 0.45]] as const) {
    const g = Float32Array.from({ length: cells * cells }, () => rand() * 2 - 1);
    const step = SHEET / cells;
    for (let y = 0; y < SHEET; y++) for (let x = 0; x < SHEET; x++) {
      const gx = x / step, gy = y / step, x0 = Math.floor(gx), y0 = Math.floor(gy);
      let fx = gx - x0, fy = gy - y0;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
      const a = g[x0 + y0 * cells], b = g[x1 + y0 * cells], c = g[x0 + y1 * cells], d = g[x1 + y1 * cells];
      out[x + y * SHEET] += gain * (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy);
    }
  }
  let mean = 0;
  for (const v of out) mean += v;
  mean /= out.length;
  for (let i = 0; i < out.length; i++) out[i] -= mean;
  return out;
}

/** Read a sheet between its points; `x` and `y` in sheets. */
function read(s: Float32Array, x: number, y: number): number {
  const gx = (x - Math.floor(x)) * SHEET, gy = (y - Math.floor(y)) * SHEET;
  const x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0;
  const xa = x0 & (SHEET - 1), xb = (x0 + 1) & (SHEET - 1), ya = (y0 & (SHEET - 1)) * SHEET, yb = ((y0 + 1) & (SHEET - 1)) * SHEET;
  const a = s[xa + ya], b = s[xb + ya], c = s[xa + yb], d = s[xb + yb];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** What Windblown grows: the clumps of tufts.ts, each a little out of step with the next. */
export function tuftRoots(L: number): Roots {
  const cells: number[] = [], hold: number[] = [], lean: number[] = [], shake: number[] = [], slow: number[] = [], quick: number[] = [];
  const open = new Float32Array(L * L).fill(1);
  let y0 = L, y1 = -1;
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const s = standing((x + 0.5) / L, 1 - (y + 0.5) / L);
    if (!s) continue;
    const { up, tuft, at, deep } = s, i = x + y * L;
    /*
      The stems thin out over the clump's last two and a half cells. Full to the
      edge and then nothing, the paint sheared along the grid's own steps and the
      clump had a staircase for a side after three seconds of wind.
    */
    const thick = Math.min(1, deep * L / 2.5);
    // No two clumps are one size, so no two swing in step.
    const own = 0.5 + 0.5 * Math.sin(at * 2.4 + 1);
    // A stem is held at the foot and free at the tip, so how far it goes grows with height up it.
    cells.push(i);
    hold.push(thick);
    lean.push(tuft.high * (tuft.dark ? 0.10 : 0.16) * up * (0.4 + 0.6 * up));
    shake.push((tuft.dark ? 0.0024 : 0.0016) * (0.25 + 0.75 * up));
    slow.push(tuft.dark ? 0.28 + 0.18 * own : 0.60 + 0.30 * own);
    quick.push(tuft.dark ? 2.4 + 1.2 * own : 1.9 + 0.8 * own);
    open[i] = 1 - thick;
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const f = (a: number[]) => Float32Array.from(a);
  return { cells: Int32Array.from(cells), hold: f(hold), lean: f(lean), shake: f(shake), slow: f(slow), quick: f(quick), open, y0, y1 };
}

/** The looks that have something growing on them, by id. */
const PLANTED: Record<string, (L: number) => Roots> = { 'windblown': tuftRoots };

export class WindField {
  private gust: Float32Array | null = null;
  private flutter: Float32Array | null = null;
  private roots: Roots | null = null;
  /** Each planted cell's lean and speed, slow then quick, in cells and cells a second. */
  private swing = new Float32Array(0);
  /** The dish's own window on the open liquid's push: none at the rim, where it would blow colour out. */
  private window: Float32Array | null = null;
  private look = '';
  /** Seconds of each wind gone by. */
  private tGust = 0; private tFlutter = 0;

  constructor(private readonly L: number, private readonly dish = 0.46) {}

  /** The look now on the plate, which decides what is planted. */
  private plant(look: string): void {
    if (look === this.look) return;
    this.look = look;
    this.roots = PLANTED[look]?.(this.L) ?? null;
    this.swing = new Float32Array((this.roots?.cells.length ?? 0) * 4);
  }

  /** True while a stem is off its rest or moving. Without it the wind dropping to nothing froze every clump mid-lean. */
  swinging = false;

  /** True while a setting asks for wind; `swinging` says whether a stem still has to come back from the last of it. */
  static on(wind: number, flutter: number): boolean { return wind > 0.001 || flutter > 0.001; }

  /**
   * One step of wind. `breath` and `hands` are the solver's textures for air on
   * the liquid and for solids in it, added to. `wind` and `flutter` are the two
   * settings, 0 to 1, and `dt` the step in seconds.
   */
  step(look: string, wind: number, flutter: number, dt: number, breath: Float32Array, hands: Float32Array, rows?: { add(y0: number, y1: number): void }): void {
    this.plant(look);
    this.swinging = false;
    const { L } = this;
    const gust = this.gust ??= sheet(7), fine = this.flutter ??= sheet(91);
    // A harder wind also goes by faster, as it does.
    this.tGust = (this.tGust + dt * GUST_SPEED * (0.6 + 0.8 * wind)) % (GUST_SPAN[0] * 64);
    this.tFlutter = (this.tFlutter + dt * FLUTTER_SPEED * (0.6 + 0.8 * flutter)) % (FLUTTER_SPAN[0] * 64);
    const win = this.window ??= this.makeWindow();
    const roots = this.roots, tg = this.tGust, tf = this.tFlutter;
    // The slow pattern also drifts across itself, so a streak does not run the same line for ever.
    const slip = tg * 0.11;
    const air = (u: number, v: number) => read(gust, (u - tg) / GUST_SPAN[0], (v + slip) / GUST_SPAN[1]);
    const buzz = (u: number, v: number) => read(fine, (u - tf) / FLUTTER_SPAN[0], (v - tf * 0.13) / FLUTTER_SPAN[1]);
    for (let y = 1; y < L - 1; y++) for (let x = 1; x < L - 1; x++) {
      const i = x + y * L, w = win[i] * (roots ? roots.open[i] : 1);
      if (w <= 0) continue;
      const u = x / L, v = y / L;
      breath[i * 4] += w * (GUST_STRESS * wind * air(u, v) + FLUTTER_STRESS * flutter * buzz(u, v));
      breath[i * 4 + 1] += w * 0.35 * FLUTTER_STRESS * flutter * buzz(u + 0.37, v + 0.61);
    }
    rows?.add(1, L - 2);
    if (!roots) return;
    const { cells, hold, lean, shake, slow, quick } = roots, s = this.swing, TAU = Math.PI * 2;
    // The quickest stem's spring goes unstable past a twelfth of a second a step, slower than any rate but a diagnostic's.
    const h = Math.min(dt, 1 / 20);
    let stir = 0;
    for (let q = 0; q < cells.length; q++) {
      const i = cells[q], x = i % L, y = (i - x) / L, u = x / L, v = y / L, k = q * 4;
      // A steady lean with the wind, and the gusts round it.
      const push = wind * (0.35 + 1.5 * air(u, v)), beat = flutter * 1.7 * buzz(u, v);
      const a = TAU * slow[q], b = TAU * quick[q];
      s[k + 1] += h * (a * a * (push * lean[q] * L - s[k]) - 2 * DAMP_SLOW * a * s[k + 1]);
      s[k] += h * s[k + 1];
      s[k + 3] += h * (b * b * (beat * shake[q] * L - s[k + 2]) - 2 * DAMP_QUICK * b * s[k + 3]);
      s[k + 2] += h * s[k + 3];
      stir = Math.max(stir, Math.abs(s[k]) + Math.abs(s[k + 1]) + Math.abs(s[k + 2]) + Math.abs(s[k + 3]));
      const held = hold[q], along = (s[k + 1] + s[k + 3]) * h;
      hands[i * 4] += held * along;
      // The tip of a leaning stem dips as it goes over.
      hands[i * 4 + 1] -= held * 0.25 * along;
      hands[i * 4 + 2] += held;
    }
    // In cells: under a hundredth of one nobody can see, and the last of a damped swing never quite ends.
    this.swinging = stir > 0.01;
    rows?.add(roots.y0, roots.y1);
  }

  /** How far the stems lean now, in plate widths: the most, for the check and the debug readout. */
  swung(): number {
    let m = 0;
    for (let k = 0; k < this.swing.length; k += 4) m = Math.max(m, Math.abs(this.swing[k] + this.swing[k + 2]));
    return m / this.L;
  }

  private makeWindow(): Float32Array {
    const { L, dish } = this, w = new Float32Array(L * L);
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      const r = Math.hypot((x + 0.5) / L - 0.5, (y + 0.5) / L - 0.5); // hypot: once
      const t = Math.min(1, Math.max(0, (dish - r) / 0.09));
      w[x + y * L] = t * t * (3 - 2 * t);
    }
    return w;
  }
}
