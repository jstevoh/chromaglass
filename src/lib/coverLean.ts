/**
 * The pool deepening on the low side of a rocked dish (Rock Depth, PLAN 57-30f).
 *
 * What was missing: the owner liked the plate rocking with the song and could
 * see it on few looks. Between two glasses a millimetre or two apart a tilt
 * moves almost nothing by itself: the pressure in the film balances the
 * liquid's weight, so only the colour heavier than the rest runs downhill
 * (ROCK_FALL), and where the colour is spread evenly there is none heavier.
 * That is right for a film whose two glasses are held a fixed distance apart,
 * and a real light show's are not. The top glass lies on the liquid. Tip the
 * dish and the pool runs to the low side until its surface is level again, the
 * glass going with it, so the film is a wedge: deep on the low side, shallow
 * on the high one. By Beer and Lambert the light through it goes as
 * exp(−colour × depth), so an evenly coloured plate gathers dark and rich on
 * the low side and pales on the high side, and swaps as the hand tips it back.
 *
 * The numbers. A dish of radius a and rest depth h₀, tipped to a slope s, is
 * level again when the depth at the low rim is h₀ + a s. On the 20 cm dish and
 * its 2 mm film that is half as deep again at a third of a degree, and by 1.15°
 * the high rim is dry. Plate Rock's ordinary lean is 3°, so a glass quite free
 * would lie on the bottom one at every tip. No show runs like that: the top
 * glass sits in the bottom one's rim, which pushes back, and the dial is how
 * loosely it sits. With the rim's push as a spring beside the liquid's weight,
 *
 *     c dw/dt = (w_free − w) − (1/k − 1) w     so   dw/dt = (k w_free − w)/(k τ)
 *
 * w the lean as a share of h₀ at the rim, w_free = a s/h₀, and k the share of
 * the free lean the rim allows, 0 clamped to 1 loose. τ is how fast a free
 * glass levels: the liquid under it has to run from one side to the other
 * through the film, which is Darcy's law (12ν/h² of drag), and for a rigid disc
 * on a film closed at its rim, from the first moment of its pressure,
 *
 *     τ = (7/24) · 12 ν a² / (g h₀³).
 *
 * Half a second for water on the rest gap, 3.5 s at Thickness 0.3 and 10 at the
 * looks' usual 0.45. So thin liquid keeps up with the hand and thick liquid trails it and never
 * gets there, which is the difference between two such dishes on a real table.
 *
 * The dial (0 to 1). To the half it is only how loose the glass sits, k rising
 * as the square so its low end is gentle. Past the half the glass is loose and
 * the liquid runs faster than it can through 2 mm, up to the 6 mm film's pace,
 * nine times, the same step past nature Plate Rock takes at its own top
 * (ROCK_PAST). Two thirds of the dial is a film of two and a half.
 *
 * What is held out, on purpose. The liquid that fills the low side has to come
 * from the high one: for a lean of a fifth, about a centimetre in the middle
 * of the dish and none at the rim. That is the whole picture sliding with the
 * music, which made the owner sick (Frame Sway, lib/plateRock.ts), so the
 * dye is not carried and only the depth is drawn. Nothing on the picture moves
 * from where it is; `npm run rockdepth` holds that. The dish's own slosh
 * (lib/slosh.ts) is the liquid's run, and only the looks named there have it.
 */
import { DISH_GAP_METRES, DISH_METRES } from './turntable.ts';
import { ROCK_PAST, type CoverGlass } from './plateRock.ts';

const G = 9.81;
/** The share of the film's rest depth left where the top glass comes down on the bottom one: what wets both. */
export const LEAN_FLOOR = 0.05;
/** The dial at which the glass is quite loose; past it the liquid runs faster than nature's. */
export const LEAN_REAL_TO = 0.5;

/** The dial, clamped, a NaN read as off. */
export function rockDepth(v: number | undefined): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v as number)) : 0;
}
/** k: the share of the free lean the rim lets the glass take. */
export function leanLoose(dial: number): number {
  const d = Math.min(1, dial / LEAN_REAL_TO);
  return d * d;
}
/** How much faster than the real film's the liquid runs: 1 to the half, ROCK_PAST at full. */
export function leanPast(dial: number): number {
  return dial > LEAN_REAL_TO ? ROCK_PAST ** ((dial - LEAN_REAL_TO) / (1 - LEAN_REAL_TO)) : 1;
}
/** τ: how long a free glass takes to level on its film, seconds, for the liquid's ν (m²/s) and the gap (m). */
export function leanSeconds(nu: number, gap: number = DISH_GAP_METRES): number {
  const a = DISH_METRES / 2;
  return (7 / 24) * 12 * nu * a * a / (G * gap ** 3);
}
/**
 * One step of the lean: the dish tipped by `tiltX`, `tiltY` (sinθ, plateSin),
 * the dial, the liquid's ν and the film's gap. Exact in time, so sixty steps a
 * second and thirty lean alike. Written on the cover glass, which is what leans.
 *
 * The high rim coming down on the bottom glass is a stop, and only a stop.
 * It was first taken as the lean the glass makes for, eased toward the floor,
 * and that made the dial run backward: a loose glass and a stiff one made for
 * the same floor, and the loose one, which is slower to settle, leaned less
 * (0.04 of the depth at 0.5 where 0.15 gave 0.13, over a made song).
 */
export function stepLean(c: CoverGlass, tiltX: number, tiltY: number, dial: number, nu: number, gap: number, dt: number): void {
  if (!(dial > 0)) { c.leanX = 0; c.leanY = 0; return; }
  const h = gap > 1e-5 ? gap : DISH_GAP_METRES;
  const free = leanLoose(dial) * (DISH_METRES / 2) / h;
  // A reading gone bad is level, and a lean that has become one starts again: it is integrated, so a NaN would stay.
  const x = Number.isFinite(tiltX) ? tiltX * free : 0, y = Number.isFinite(tiltY) ? tiltY * free : 0;
  const share = 1 - Math.exp(-dt * leanPast(dial) / Math.max(1e-4, leanLoose(dial) * leanSeconds(nu, h)));
  const lx = Number.isFinite(c.leanX) ? c.leanX as number : 0, ly = Number.isFinite(c.leanY) ? c.leanY as number : 0;
  const nx = lx + (x - lx) * share, ny = ly + (y - ly) * share;
  const stop = Math.min(1, (1 - LEAN_FLOOR) / Math.max(1e-9, Math.sqrt(nx * nx + ny * ny)));
  c.leanX = nx * stop;
  c.leanY = ny * stop;
}
