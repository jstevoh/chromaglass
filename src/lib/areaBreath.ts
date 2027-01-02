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
  the speed squared, as it is in `blowWind`: a quarter of full depth is a firm
  breath (14 m/s, BREATH_SPEED) and full depth is 56 m/s, a workshop's air
  line. A cord ridden past full by Sound Drive goes on to a blow gun's 70 m/s
  and stops there. Down at a tenth it is a sigh the eye only just finds.

  Full depth has been raised twice, both times because a film on a real GPU
  said the air was there and could not be seen. At 28 m/s the push was hard to
  find on Comet River and Solar Flare, whose liquid is moving already, so it
  went to 35 (57-20b). Then the puffs were turned to the dish's lean (57-32)
  and the owner, shown before and after, 2026-12-27: "Honestly, I can barely
  tell the difference. Make it a bigger change". Measured on those films'
  song, how far the liquid goes in a beat, as a share of the picture's width,
  for the middle of it and for its fastest tenth: with Comet River's puff at
  full depth, 2.8% and 8.4% through a build and 4.8% and 14.2% at the drop,
  where the river's own run with the dish rocked harder and no more air was
  2.1% and 4.7%, 2.6% and 6.1%. Rocking the dish twice as far moved the liquid
  hardly farther on either look (a lean slides a 2 mm film at 0.4 to 2 mm/s,
  airLean.ts), and Aurora Borealis at nine tenths of that depth went 12% and
  33%, the whole picture streaming. So the air is the lever, a look's own
  depth is how much of it that look can take, and what was missing was the
  top of the dial: a cord may not stand more than three fifths of a depth from
  the others on its role (`npm run desk`), so Comet River could not be given
  full depth while Embers' breath is a third. Full depth is 56 m/s now, and
  each look's row says in its own place what it was given.

  How wide. The footprint is the Blow tool's 6 mm for a breath through a straw
  (a cord patched by hand, a held note's draught). A look's own snare is blown
  from the lips, a little wider (`PUFF_WIDE`); a build's gusts open as it
  climbs, to an open mouth's (`GUST_WIDE`); and the drop's breath is a front,
  a mouth nearly as open carried along the dish's rim (`FRONT_WIDE`, and
  airSong.ts for why it is no wider). Width is what carries the push
  across the picture without digging: in the lab, on Comet River's liquid, a
  jet twice as wide at the same speed had the same speed under it (171 mm/s
  for 160) and two and a half times the mean over the picture (37 for 15),
  because a jet's reach along the surface goes by its own width. Speed alone
  digs: the push into the film goes by its square (airDent.ts, which lays a
  hard jet flatter for that reason).

  Where it lands. Each hit is one puff that stays where it landed and blows
  the one way until it dies, as a breath does; the straw is moved between
  hits. It stands half way out, never twice running on the same side, and blows
  not at the middle but `PUFF_SKEW` to one side of it: a jet through the exact
  middle of a round dish makes two equal rolls that undo each other's work, and
  one that passes to the side leaves the liquid turning. A cord with no gate is
  a held breath: the straw is walked slowly round, blowing along with the walk,
  harder as the level is louder. A cord with its depth below nothing blows the
  other way, out to the rim. Which side, which way round and how hard is the
  song's to say (lib/airSong.ts, 57-31); this is only the air.

  Inside the picture. The wall shows the middle of the dish and not the whole
  of it: two thirds of it across and three eighths of it up on a 16:9 wall, the
  other way round on a phone held upright (pointerPlate.ts, PLATE_SPAN). Half
  way out on the whole dish is a quarter of it from the middle, and a 16:9 wall
  ends at 0.19 above and below, so nine of the first nineteen snares of a song
  blew where nobody could see (57-20d). The person with the straw stands in
  front of the wall, so the straw's places are places on the wall: `fitView`
  squeezes the ring it stands on, along each side of the picture by itself,
  until the farthest of them (`RIM_ORBIT`) has the whole of its footprint in
  sight, and the way it blows is squeezed with it, so a breath that passed one
  side of the middle still does, and one along the rim still runs along the rim.
  And the straw is held in the room: the dish turns under it, as it does under
  a hand. A hand on one of the look's own areas stays in its area, wherever the
  look has put that.

  What it is not. Nothing here moves the picture: only the liquid the jet
  runs over is dragged, and it stops when the air does (2 mm of liquid under
  glass keeps its way for about a thirtieth of a second), which
  `npm run airbeat` holds on the real solver.
*/

import { hypot } from './hypot';

/** The air's speed at a cord's full amount, in firm breaths (BREATH_SPEED, 14 m/s): 56 m/s, a workshop's air line. */
export const PUFF_FULL = 4;
/** The fastest it goes whatever rides the cord, in full amounts: 70 m/s, a blow gun at the bench. */
export const PUFF_MAX = 1.25;
/** The straw's footprint as a share of the cord's reach: the Blow tool's own 6 mm on the whole plate. */
export const PUFF_R = 0.0625;
/** How wide a look's own snare is blown, × the straw: from the lips. */
export const PUFF_WIDE = 1.2;
/** How wide a build's gusts are by its end: an open mouth. */
export const GUST_WIDE = 2;
/** And the drop's breath, which blows one way for a whole bar: as wide as keeps the colour in the dish (airSong.ts, the drop). */
export const FRONT_WIDE = 1.8;
/** And the least it is, in cells: under two the jet falls between them. */
export const PUFF_MIN_CELLS = 2;
/** How far out from the middle the straw stands, as a share of the reach. */
export const PUFF_ORBIT = 0.5;
/** The farthest out it stands, on a fill's walk or a build's, as a share of the reach. */
export const RIM_ORBIT = 0.78;
/** How far to the side of the middle it blows, radians (34 degrees). */
export const PUFF_SKEW = 0.6;
/** A held breath's walk once round the dish, seconds, where the song has no bar to walk it by. */
export const DRAUGHT_TURN_S = 12;
/** The golden angle: places a step of it apart never fall near each other. */
export const GOLDEN = 2.399963;

/** A breath to lay: where the straw stands (cells), its footprint, which way it blows, and its share of a firm breath's drag. */
export interface Puff { x: number; y: number; r: number; dx: number; dy: number; share: number }

/** A cord's amount as a share of a firm breath's drag: the speed squared. */
export const puffShare = (amount: number): number => {
  const v = PUFF_FULL * Math.min(PUFF_MAX, Math.abs(amount));
  return Number.isFinite(v) ? v * v : 0;
};

/** The picture's half sides as shares of the dish, and the dish's turn, radians: the solver's own fields, so the plate itself is handed over. */
export interface PlateView { viewHalfW: number; viewHalfH: number; plateAngle: number }

/** How much of a reach of `R` cells one side of the picture leaves the straw: `half` is that side's half in cells, `r` the footprint. */
export const fitView = (half: number, R: number, r: number): number =>
  (R > 0 && half >= 0 ? Math.max(0.1, Math.min(1, (half - r) / (RIM_ORBIT * R))) : 1);

/**
 * The puff an act lays this step, written into `out` (no object a step). `cx`,
 * `cy`, `R` the hand's middle and reach in cells, `at` where the straw is
 * (lib/airSong.ts) and how wide it is blown, × the straw, and `view` the picture its places are kept inside, on a
 * dish of `size` cells; without one the dish is the picture.
 */
export function puffAt(out: Puff, cx: number, cy: number, R: number, amount: number, at: { angle: number; turn: number; orbit: number; wide?: number; front?: boolean }, size = 0, view: PlateView | null = null): Puff {
  const b = at.angle + at.turn, way = amount < 0 ? -1 : 1, r = Math.max(PUFF_MIN_CELLS, PUFF_R * (at.wide ?? 1) * R);
  let x = Math.cos(at.angle) * at.orbit * R, y = Math.sin(at.angle) * at.orbit * R;
  let dx = way * Math.cos(b), dy = way * Math.sin(b);
  if (view) {
    const sx = fitView(view.viewHalfW * size, R, r), sy = fitView(view.viewHalfH * size, R, r);
    // On the wall, squeezed to it; then back by the dish's turn, as a finger on the wall is (pointerOnPlate).
    const c = Math.cos(view.plateAngle), s = Math.sin(view.plateAngle), long = hypot(sx * dx, sy * dy);
    const ux = sx * dx / long, uy = sy * dy / long;
    let wx = sx * x, wy = sy * y;
    if (at.front) {
      /*
        The drop's front stands upwind of the middle of the picture, not of
        the dish (57-32g). Squeezed like a puff, its place and its way were
        each squeezed by themselves, and on a picture much longer than it is
        high that parts them: the way is turned toward the long side and the
        place is pressed against it. Measured on a 16:9 wall and a phone held
        upright, over three songs, rocked, swayed, swirled and still: in six
        of twenty-four drops the mouth began level with the middle or past it
        (as far as 0.21 of the picture's half downwind), so for the front's
        hardest half second the upwind half of the wall had no air on it. A
        front is told by where it comes from, so it is placed by what the wall
        shows: on the same squeezed ring, at the bearing that is straight
        upwind of the way the air goes there, turned by as much of its carry
        as the straw has been carried. On a round picture it is the same place.
      */
      const carried = at.angle - Math.atan2(dy, dx) - Math.PI, on = Math.atan2(uy, ux) + Math.PI + carried;
      const ex = Math.cos(on), ey = Math.sin(on), reach = at.orbit * R / hypot(ex / sx, ey / sy);
      wx = reach * ex; wy = reach * ey;
    }
    x = c * wx + s * wy; y = c * wy - s * wx;
    dx = c * ux + s * uy; dy = c * uy - s * ux;
  }
  out.x = cx + x;
  out.y = cy + y;
  out.r = r;
  out.dx = dx;
  out.dy = dy;
  out.share = puffShare(amount);
  return out;
}
