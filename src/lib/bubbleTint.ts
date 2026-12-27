/*
  Bubble Tint: the dyed liquid a bubble leaves on the glass (PLAN 38h-16bk).

  Reported: on a wall at show size the bubbles pull the eye off the liquid.
  Measured in the lab, nine bubbles on pale dye at zoom 1: the loudest part of
  each is its middle, where a bubble that touches both glasses shows the bare
  lamp, about ten times as bright as the dye beside it. The dark ring is a thin
  line; the white disc is most of the bubble.

  The bare lamp there is a simplification. A bubble pushed through a thin gap
  never wipes the glass: it leaves a film of the liquid on each plate, and the
  lamp crosses both films on its way through the middle of the bubble. How thick
  is Bretherton's law (Park and Homsy for a gap): each film is
  1.337 · Ca^(2/3) of half the gap, where Ca is the speed times the viscosity
  over the surface tension. At the speeds of a show that is 3 to 7 percent of
  the gap for both films together, a breath of colour. Faster, the law bends
  over: the finger of air in a gap never gets narrower than about 0.58 of it, so
  the most liquid a real bubble can leave is about 0.42 of the gap.

  So the dial is that share of the gap. At REAL_DIAL the bubble carries as much
  of the liquid as a bubble can; past it, more than any would, up to MOST_FILM.
  Nothing here is mixed in as a colour: the shader sends the lamp through that
  much of the layer standing round the bubble, by the same law of absorption as
  the rest of the plate, so a bubble in deep blue goes deep blue and one in clear
  water stays clear.

  A shortcut, said out loud: the film is drawn and not carried. The solver keeps
  the whole of the displaced dye outside the bubble, so the film's share is
  counted a second time while the dial is up.
*/

/** The most liquid a real bubble leaves on the two glasses, as a share of the gap: one less the narrowest finger of air. */
export const REAL_FILM = 0.42;
/** The share at the top of the dial. */
export const MOST_FILM = 0.6;
/** Where on the dial real ends. */
export const REAL_DIAL = REAL_FILM / MOST_FILM;

/** The film's share of the gap for a setting of the dial, 0 for anything that is not a number. */
export function bubbleWet(dial: number | undefined): number {
  const d = typeof dial === 'number' && Number.isFinite(dial) ? dial : 0;
  return Math.max(0, Math.min(1, d)) * MOST_FILM;
}
