import { dyeAbsorbances } from '../lib/dye';
import type { PlateSolver } from '../gpu/solverTypes';
import { loadBrush, sweep, windStroke, type Load, type Loaded, type Rgb } from './paintLay';

/**
 * Fresh strokes, laid while the plate plays (the Brushwork setting).
 *
 * Paint that is stirred goes on looking like the same colours and stops looking
 * like paint: the ridges a brush cuts are the finest thing on the plate, and
 * the first thing a moving liquid smooths away. On Windblown they were gone in
 * ten seconds of wind on a 256-cell plate and the colours had not changed at
 * all. A painter's answer is to go back over it, so that is what this does: a
 * stroke at a time, loaded with the paint that belongs where it lands, it goes
 * over what is there and leaves new ridges.
 *
 * And it is a hand, so it is a thing the music can move that is not a press, a
 * puff or a drop. The setting is how often a stroke is laid, so a cord to it
 * plays the rate: a busy passage is painted fast, and a hit lays a few at once.
 *
 * Each stroke is drawn from one end to the other over two or three seconds, off
 * slowly and in to rest slowly. The first version crossed in a third of a
 * second, a wrist's flick, and the owner's word on its film was that "some of
 * the quick streaks are distracting": in the film's frame-to-frame difference
 * the brightest thing on the whole plate was the heads of those strokes, small
 * and darting, which is what pulls an eye most. At this pace the head goes no
 * faster than the wind carries the paint beside it, so it is one more thing
 * moving in the picture and not the thing in front of it.
 *
 * It covers and does not add. The plate's light is what the dye leaves of the
 * lamp's, so a plate painted over and over by adding goes to black; a cell a
 * stroke crosses gives up what it held and takes the brush's own instead, so
 * the plate can be painted for an hour and hold as much dye as when it began.
 *
 * Not real, and said so: the paint a stroke buries is gone, where on a canvas
 * it is underneath, and the brush does not drag the liquid it crosses.
 */

/** Strokes a second with the setting full. The rate goes as the setting to 1.5, so its low half is gentle. */
export const STROKES = 5;
/** How long the brush takes to cross one, seconds. */
const CROSS = [1.8, 3.2];
/** The most brushes down at once: the full rate keeps about twelve. */
const HANDS = 16;
/** Strokes land inside this far from the middle, plate widths: paint laid on the rim goes over it. */
const REACH = 0.43;

/** A part of the plate to be painted over: `keep` is the share of each cell that stays, `add` the paint that comes. */
export type Patch = { x: number; y: number; w: number; h: number; keep: Float32Array; add: Float32Array };

export class Brushwork {
  private down: { brush: Loaded; time: number; done: number; rate: number }[] = [];
  private due = 0;
  /** Strokes begun since the plate was made, for the check. */
  laid = 0;

  constructor(private readonly rand: () => number) {}

  get busy(): boolean { return this.down.length > 0; }

  /** One step of painting. `amount` is the setting, `look` whose paint it is, `col` and `count` the plate's own dyes. */
  step(look: string, amount: number, dt: number, col: (i: number) => Rgb, count: number, solver: PlateSolver): void {
    if (!solver.layOver) return;
    this.due += STROKES * Math.pow(Math.min(1, Math.max(0, amount)), 1.5) * dt;
    while (this.due >= 1) {
      this.due--;
      if (this.down.length >= HANDS) continue;
      const r = REACH * Math.sqrt(this.rand()), a = this.rand() * Math.PI * 2, u = 0.5 + r * Math.cos(a), v = 0.5 + r * Math.sin(a);
      this.down.push({
        brush: look === 'windblown' ? windStroke(this.rand, col, u, v) : this.own(col, count, u, v),
        time: 0, done: 0, rate: 1 / (CROSS[0] + (CROSS[1] - CROSS[0]) * this.rand()),
      });
      this.laid++;
    }
    if (!this.down.length) return;
    const n = solver.N, laid: Patch[] = [];
    for (const s of this.down) {
      const time = Math.min(1, s.time + s.rate * dt), to = time * time * (3 - 2 * time), p = patch(s.brush, n, s.done, to);
      // Two brushes on one cell take turns: this one goes on from here next step.
      if (p && laid.some(q => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h)) continue;
      s.time = time; s.done = to;
      if (p) laid.push(p);
    }
    this.down = this.down.filter(s => s.time < 1);
    if (laid.length) solver.layOver(laid);
  }

  /** A stroke of the plate's own dyes, two to a brush, for a look that has no paints of its own. */
  private own(col: (i: number) => Rgb, count: number, u: number, v: number): Loaded {
    const { rand } = this, one = (i: number): Load => { const { r, g, b } = col(i); return [...dyeAbsorbances(r, g, b), 1] as unknown as Load; };
    const i = Math.floor(rand() * count) % count;
    return loadBrush(one(i), one((i + 1) % count), rand, {
      u, v, angle: sweep(u, v) + (rand() - 0.5) * 0.3, length: 0.07 + 0.13 * rand(), width: 0.008 + 0.014 * rand(),
      amount: 0.35 + 0.4 * rand(), bow: (rand() - 0.5) * 0.1, bunches: 5,
    });
  }
}

/** The part of a stroke between `from` and `to`, as the smallest box of cells that holds it; null when it touches none. */
function patch(brush: Loaded, n: number, from: number, to: number): Patch | null {
  const cells: number[] = [];
  let x0 = n, x1 = -1, y0 = n, y1 = -1;
  brush(n, from, to, (x, up, k, r, g, b, a) => {
    const y = n - 1 - up;      // the solver's rows count up from the foot of the picture
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    cells.push(x, y, k, r, g, b, a);
  });
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, keep = new Float32Array(w * h).fill(1), add = new Float32Array(w * h * 4);
  for (let q = 0; q < cells.length; q += 7) {
    const i = cells[q] - x0 + (cells[q + 1] - y0) * w, k = cells[q + 2];
    keep[i] = 1 - k;
    for (let c = 0; c < 4; c++) add[i * 4 + c] = k * cells[q + 3 + c];
  }
  return { x: x0, y: y0, w, h, keep, add };
}
