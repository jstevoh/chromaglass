/**
 * The lumia: lamps thrown off bent metal (PLAN 59-36).
 *
 * The owner, 2026-12-23: only physical objects, and camera effects as analogue
 * as possible. The Lumia row was named for Thomas Wilfred's light art but was
 * drawn: the sine of a noise field, sharpened into bands that looked like his
 * folded sheets. His were made. A lamp shone through coloured glass on to
 * sheets of polished metal bent by hand, turning a few times an hour, and what
 * reached the screen was the metal's reflection of the lamp.
 *
 * This is that machine, small angles throughout. A sheet's height over its own
 * flat is a sum of a few long bends. A ray that lands on the sheet at (u, v)
 * leaves turned by twice the slope there and, a throw away, lands on the wall at
 *
 *   X = u + D h_u(u, v),    Y = v + D h_v(u, v)
 *
 * with D the throw's factor, taken into the bends' sizes here so every length is
 * in picture heights. Where the sheet curves away the light thins out; where it
 * curves in, neighbouring rays cross, the wall is lit two and three times over,
 * and the edge of that is a fold: the bright curved line with a soft inside and
 * a hard outside that a wedding ring throws on a table. Nothing draws a line.
 *
 * How bright the wall is at (x, y) is all the metal that lands there. Holding Y
 * at y leaves one integral, across the sheet:
 *
 *   E(x, y) = ∫ L(x − X(u, v(u))) / |1 + D h_vv| du,    v + D h_v(u, v) = y
 *
 * L is the lamp's own width on the wall: no lamp is a point, and a point's folds
 * would be infinitely bright. The bends run mostly across the sheet, so
 * 1 + D h_vv never nears zero and Newton's step finds v in two. The shader
 * (gpu/wgsl/plate/lumia.ts, built from these numbers) walks u in SEGMENTS
 * straight pieces and gives each piece's light to the stretch of wall it lands
 * on, so no light is made or lost by the walking. `npm run lumia` holds both to
 * rays thrown one at a time.
 *
 * Not modelled: the metal's own colour, the lamp's fall-off with angle, and the
 * light a second bounce carries.
 */
export interface LumiaBend {
  /** Turns of phase across the sheet, radians a picture height. */
  k: number;
  /** The same along it: what curves the folds. */
  q: number;
  /** How far this bend throws the light at its steepest, picture heights. */
  a: number;
  /** Where it starts, and how fast it creeps as the metal flexes on its turning mount (radians, radians a second of lumia time). */
  p: number;
  w: number;
}
export interface LumiaSheet {
  /** The sheet's turn: where it starts and its rate (radians, radians a second of lumia time). */
  turn: number;
  rate: number;
  /** Where its light would fall if it were flat, off the picture's middle across the sheet, and half its width. */
  at: number;
  half: number;
  /** Which of the two coloured glasses its lamp shines through. */
  glass: 0 | 1;
  bends: readonly [LumiaBend, LumiaBend, LumiaBend];
}

/** Two sheets for one glass and one for the other, so the colours cross without either washing the picture. */
export const LUMIA_SHEETS: readonly LumiaSheet[] = [
  {
    turn: 0.5, rate: 0.31, at: -0.15, half: 0.42, glass: 0,
    bends: [{ k: 4.6, q: 1.7, a: 0.36, p: 0.4, w: 0.9 }, { k: 2.1, q: -1.3, a: 0.3, p: 2.2, w: -0.6 }, { k: 8.7, q: 2.9, a: 0.07, p: 1.1, w: 1.3 }],
  },
  {
    turn: 2.3, rate: -0.23, at: 0.1, half: 0.44, glass: 1,
    bends: [{ k: 3.9, q: -1.9, a: 0.4, p: 3.1, w: -0.8 }, { k: 1.7, q: 1.1, a: 0.32, p: 0.7, w: 0.5 }, { k: 7.9, q: -2.4, a: 0.08, p: 4.4, w: -1.1 }],
  },
  {
    turn: 3.9, rate: 0.17, at: 0.2, half: 0.3, glass: 0,
    bends: [{ k: 5.3, q: 2.2, a: 0.27, p: 5.2, w: 0.7 }, { k: 2.6, q: -1.5, a: 0.26, p: 1.6, w: -0.9 }, { k: 9.4, q: 1.8, a: 0.05, p: 3.7, w: 1.6 }],
  },
];
/** The lamp's half-width on the wall, picture heights: a filament and a lens, not a star. */
export const LUMIA_LAMP = 0.035;
/** Straight pieces a sheet is walked in. */
export const LUMIA_SEGMENTS = 24;
/** Lumia seconds a second of the look's clock: the metal turns once in minutes. */
export const LUMIA_RATE = 0.035;
/** The picture's level where a flat sheet would light the wall evenly. */
export const LUMIA_LEVEL = 0.34;

/** Where the ray that lands on sheet `s` at (u, v) falls on the wall, in the sheet's own axes, at lumia time `t`; and 1 + D h_vv there. */
export function lumiaRay(s: LumiaSheet, u: number, v: number, t: number): [x: number, y: number, along: number] {
  let x = u, y = v, along = 1;
  for (const b of s.bends) {
    const f = b.k * u + b.q * v + b.p + b.w * t;
    x += b.a * Math.sin(f);
    y += (b.a * b.q / b.k) * Math.sin(f);
    along += (b.a * b.q * b.q / b.k) * Math.cos(f);
  }
  return [x, y, along];
}
