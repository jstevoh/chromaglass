/**
 * What some looks lay beside their areas' pools: rings and spots of dye that take no music of
 * their own. Moved out of `FluidSimulation.layLook` whole, to keep that file under its size budget
 * when the galaxy's came (PLAN 59-60).
 */
type Dye = { r: number; g: number; b: number };
type Splat = (x: number, y: number, radius: number, amount: number, r: number, g: number, b: number) => void;

/** `count` spots round the middle at `at` of the plate, from the angle `from`, each in the dye `dye` names. */
function ring(S: number, splat: Splat, col: (i: number) => Dye, at: number, count: number, radius: number, amount: number, from: number, dye: (i: number) => number): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + from, c = col(dye(i));
    splat(S / 2 + Math.cos(a) * S * at, S / 2 + Math.sin(a) * S * at, radius, amount, c.r, c.g, c.b);
  }
}

/** Lay what the look `id` has beside its areas; nothing for a look that has only them. */
export function layBesideAreas(id: string, S: number, col: (i: number) => Dye, splat: Splat): void {
  if (id === 'cell-bloom') {
    ring(S, splat, col, 0.22, 8, 15, 1.4, 0.22, i => i);
    ring(S, splat, col, 0.34, 10, 16, 1.8, 0.34, i => i);
  } else if (id === 'red-cabbage') {
    // Additional anthocyanin pH zones (violet neutral, teal-green and gold
    // base) around the two acid/base wells so the dish holds >=3 hues at luma <=0.50 (PLAN 28i-2).
    for (const [fx, fy, rad, ci] of [[0.32, 0.68, 15, 2], [0.68, 0.32, 15, 3], [0.50, 0.50, 14, 0], [0.22, 0.32, 13, 1], [0.78, 0.68, 13, 2]]) {
      const c = col(ci);
      splat(fx * S, fy * S, rad, 2.3, c.r, c.g, c.b);
    }
  } else if (id === 'spiral-galaxy') {
    /*
      The water under the arms, stained from the gold middle out: magenta, then blue with every
      third spot purple. Dye under the film filters its light, so the blue is laid thin: at 0.5 and
      0.4 the Mac app's films were 86 to 88% near black, at these 66 to 67%.
    */
    ring(S, splat, col, 0.2, 9, 8, 0.4, 0, () => 3);
    ring(S, splat, col, 0.31, 14, 10, 0.28, 0.2, i => (i % 3 === 2 ? 2 : 0));
    ring(S, splat, col, 0.41, 16, 10, 0.2, 0.5, i => (i % 3 === 2 ? 2 : 0));
  }
}
