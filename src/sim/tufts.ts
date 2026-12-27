/**
 * Where Windblown's anchored paint stands, in plate widths, 0 at the top left.
 * Read by the paint (paintLay.ts) and by the wind (windField.ts), so what is
 * painted as rooted is what is rooted.
 *
 * They are clumps of short upright strokes, not drawn trees: the owner asked
 * for the wind and the water of two oil paintings, and then that it need not
 * "be literal with lakes and trees". What the picture keeps of a tree is what
 * the wind knows about it: it is held at its foot and free at its tip.
 *
 * Spread over the whole dish and not in a row, because a wide screen shows the
 * plate from about 0.31 to 0.69 down it and a phone held upright from 0.35 to
 * 0.65 across, and each should have some to see and open paint between them.
 */
export type Tuft = {
  /** Its foot, and how far it reaches up and to each side. */
  u: number; v: number; high: number; wide: number;
  /** Dark leaf paint, or light grass. */
  dark: boolean;
};

export const TUFTS: readonly Tuft[] = [
  { u: 0.30, v: 0.47, high: 0.150, wide: 0.050, dark: true },
  { u: 0.375, v: 0.485, high: 0.085, wide: 0.040, dark: true },
  { u: 0.60, v: 0.415, high: 0.075, wide: 0.045, dark: true },
  { u: 0.73, v: 0.545, high: 0.130, wide: 0.048, dark: true },
  { u: 0.80, v: 0.555, high: 0.080, wide: 0.036, dark: true },
  { u: 0.47, v: 0.69, high: 0.105, wide: 0.075, dark: false },
  { u: 0.22, v: 0.67, high: 0.090, wide: 0.070, dark: false },
  { u: 0.645, v: 0.70, high: 0.080, wide: 0.060, dark: false },
  { u: 0.55, v: 0.83, high: 0.120, wide: 0.080, dark: false },
  { u: 0.36, v: 0.86, high: 0.110, wide: 0.070, dark: false },
  { u: 0.47, v: 0.275, high: 0.095, wide: 0.045, dark: true },
  { u: 0.70, v: 0.25, high: 0.070, wide: 0.050, dark: true },
  { u: 0.14, v: 0.44, high: 0.080, wide: 0.050, dark: true },
  { u: 0.76, v: 0.76, high: 0.080, wide: 0.060, dark: false },
];

/** How far a tuft leans over at its tip, in its own heights: the wind has a side it comes from. */
const LEAN = 0.35;

/** What stands at a place: how far up its tuft it is, 0 to 1, which tuft, and how far inside its edge, in plate widths; null in open paint. */
export function standing(u: number, v: number): { up: number; tuft: Tuft; at: number; deep: number } | null {
  for (let at = 0; at < TUFTS.length; at++) {
    const t = TUFTS[at], up = (t.v - v) / t.high;
    if (up < -0.06 || up > 1) continue;
    const off = (u - t.u - LEAN * t.high * up * up) / t.wide;
    // Full at the foot, ragged and narrower to the tip.
    const wide = Math.sqrt(Math.max(0, 1 - up * up * 0.92)) * (0.88 + 0.12 * Math.sin(up * 17 + t.u * 90));
    if (Math.abs(off) < wide) return { up: Math.max(0, up), tuft: t, at, deep: Math.min((wide - Math.abs(off)) * t.wide, (up + 0.06) * t.high) };
  }
  return null;
}
