/*
  Where a cord blows (PLAN 57-20): a straw over the dish, and a puff of air
  from it on the beat.

  Why it is here. The owner, 2026-12-26: the looks should answer the music in
  "a wide variety of types of reactivity to the music. Not just plate
  presses". Counted over the 56 looks that day, every look had the same block
  of hands: about eighty cords that press the glass and three hundred that
  pour, and nothing that moves the liquid sideways from one place but the
  paddles of eight looks. A projectionist blows on the dish, through a straw
  or from the lips, and the hand tools have had that breath as real air on
  the film since PLAN 15g (lib/breath.ts): a jet that lands on the liquid and
  runs on along it, whose drag, a pascal or so, carries the colour, the oil
  and the ferrofluid with it. No cord could reach it. This is that breath
  with the music's hand on the straw.

  What a puff is. The cord's amount is how fast the air goes, and the drag is
  the speed squared, as it is in `blowWind`: two fifths of full depth is a firm
  breath (14 m/s, BREATH_SPEED) and full depth is 35 m/s, a rubber bulb
  squeezed hard. A cord ridden past full by Sound Drive goes on to an air
  line's 56 m/s and stops there. Down at a tenth it is a sigh the eye only
  just finds. Full depth was 28 m/s until 2026-12-27: filmed on a real GPU,
  the push was hard to find on Comet River and Solar Flare, whose liquid is
  moving already, and a cord may not go past three fifths of its depth beside
  the others on the same role (`npm run desk`), so the reach was at the top of
  the dial and not in the looks. Aurora Borealis, which read as air at
  11.2 m/s, was turned down by as much and blows as it did.

  Where it lands. Each hit is one puff that stays where it landed and blows
  the one way until it dies, as a breath does; the straw is moved between
  hits. It goes round half way out by the golden angle, so two puffs in a row
  are never from the same side and a bar of them is spread round the dish.
  And it blows not at the middle but `PUFF_SKEW` to one side of it, the other
  side on the next: a jet through the exact middle of a round dish makes two
  equal rolls that undo each other's work, and one that passes to the side
  leaves the liquid turning, one way and then the other. A cord with no gate
  is a held breath: the straw is walked slowly round, once in `DRAUGHT_TURN_S`,
  blowing along with the walk, harder as the level is louder. A cord with its
  depth below nothing blows the other way, out to the rim.

  What it is not. Nothing here moves the picture: only the liquid the jet
  runs over is dragged, and it stops when the air does (2 mm of liquid under
  glass keeps its way for about a thirtieth of a second), which
  `npm run airbeat` holds on the real solver.
*/

/** The air's speed at a cord's full amount, in firm breaths (BREATH_SPEED, 14 m/s). */
export const PUFF_FULL = 2.5;
/** The fastest it goes whatever rides the cord, in full amounts: 56 m/s, a workshop's air line. */
export const PUFF_MAX = 1.6;
/** The straw's footprint as a share of the cord's reach: the Blow tool's own 6 mm on the whole plate. */
export const PUFF_R = 0.0625;
/** And the least it is, in cells: under two the jet falls between them. */
export const PUFF_MIN_CELLS = 2;
/** How far out from the middle the straw stands, as a share of the reach. */
export const PUFF_ORBIT = 0.5;
/** How far to the side of the middle it blows, radians (34 degrees). */
export const PUFF_SKEW = 0.6;
/** A held breath's walk once round the dish, seconds. */
export const DRAUGHT_TURN_S = 12;
/** The golden angle: no two puffs near in time land near in place. */
const GOLDEN = 2.399963;

/** A breath to lay: where the straw stands (cells), its footprint, which way it blows, and its share of a firm breath's drag. */
export interface Puff { x: number; y: number; r: number; dx: number; dy: number; share: number }

/** A cord's amount as a share of a firm breath's drag: the speed squared. */
export const puffShare = (amount: number): number => {
  const v = PUFF_FULL * Math.min(PUFF_MAX, Math.abs(amount));
  return Number.isFinite(v) ? v * v : 0;
};

/**
 * The puff an act lays this step, written into `out` (no object a step). `cx`,
 * `cy`, `R` the hand's middle and reach in cells. `n` is which hit it is,
 * from 1, or 0 for a held breath, whose straw is at `walk` radians.
 */
export function puffAt(out: Puff, cx: number, cy: number, R: number, amount: number, n: number, walk: number): Puff {
  const a = n > 0 ? n * GOLDEN : walk;
  const ux = Math.cos(a), uy = Math.sin(a);
  // Inward and to one side for a puff; along the walk (a quarter turn on from outward) for a held breath.
  const turn = n > 0 ? Math.PI + (n % 2 ? PUFF_SKEW : -PUFF_SKEW) : Math.PI / 2;
  const b = a + turn, way = amount < 0 ? -1 : 1;
  out.x = cx + ux * PUFF_ORBIT * R;
  out.y = cy + uy * PUFF_ORBIT * R;
  out.r = Math.max(PUFF_MIN_CELLS, PUFF_R * R);
  out.dx = way * Math.cos(b);
  out.dy = way * Math.sin(b);
  out.share = puffShare(amount);
  return out;
}
