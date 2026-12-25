/**
 * Same Opening: a look that opens on the same picture every time (PLAN 59-55).
 *
 * What was asked. The owner, 2026-12-24, of each look's opening picture: "You
 * should be able to always use the same image but also have it vary at startup
 * so it stays fresh." The second half is Opening Variety (sim/openingPicture.ts).
 * This is the first.
 *
 * Why it needs anything. The show draws one seed each time the page loads
 * (lib/rng.ts, "One seed a night"), and laying a look starts the plate's dice
 * again from (that seed, the stream, the look). So even with no variety a look
 * opens differently each night: the dish at another angle, the small drops
 * scattered elsewhere, other dyes of its set out. A projectionist who has
 * found the opening a song starts on wants that one, every night.
 *
 * What it does. With the switch on, the streams that decide the opening
 * picture, and only those, start from OPENING_SEED instead of tonight's seed
 * when the look is laid: the solver's lay and its variety map (one each per
 * plate), the dish's angle and the liquids poured with the look, which dyes
 * are out, which bottle a dose comes from. What happens after the opening is
 * still tonight's: the automation, the music's pours, the hands and the
 * chemistry keep the show's seed, since a show that plays the same every
 * evening is a screensaver (rng.ts). The streams held here do run on after
 * the lay (a later re-pick of the palette, a Seed button's drops), and those
 * repeat too; that is the price of holding the opening without a second set
 * of streams, and it is small beside what the night's own dice still move.
 *
 * Why one fixed number and not the seed the look was saved on: the switch has
 * to mean the same thing from the sheet, a desk, the phone and a MIDI pad,
 * and only the page that draws the plate knows tonight's seed. Keeping the
 * opening that is on the glass now is PLAN 59-55b.
 */
import { restartStreams } from './rng';

/** The number a kept opening is laid from. Any would do; it must only never change. */
export const OPENING_SEED = 1967;

/** The `plate.` streams that decide what a look opens on (sim/dice.ts names them). */
export const OPENING_STREAMS = ['plate.fluid.', 'plate.opening.', 'plate.lay', 'plate.palette', 'plate.liquids'] as const;

/**
 * Start the opening's streams from the fixed number, on `event` (the look's,
 * as `layPlate` restarts everything else). Called after the plate's own
 * restart, which the next look's restart undoes for these too.
 */
export function holdOpening(event: string): void {
  for (const prefix of OPENING_STREAMS) restartStreams(event, prefix, OPENING_SEED);
}
