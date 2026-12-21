import { VORTEX_ON_HOLD } from '../../lib/vortexHold';
/**
 * The plate's tools, with the letter that picks each one — one list, for both
 * desks.
 *
 * Perform used to carry four of them (Drop, Blow, Press, Finger) and Design
 * all eight, so a look built with a pour or a spray could not be touched up
 * the same way once it was live, and the keys for the other four worked in
 * Perform with nothing on screen saying so. Drop, Spray, Splat, Pour and
 * Streak lay liquid, Blow moves it, Press squeezes it, and Finger mixes it —
 * the only one that changes what the liquid *is* rather than where. Magnet
 * holds the magnet under the glass where the pointer is, which is how the
 * ferrofluid is moved by hand; on a look with no ferrofluid it has nothing to
 * pull. Spin turns the dish under the hand (PLAN §22): drag round the middle
 * and the glass goes round with the pointer, let go and it coasts, hold still
 * and it stops; the liquid follows the glass as a real liquid does. Rings
 * fires a vortex pair, the slice of a smoke ring, into the liquid (PLAN
 * 56-1a): a tap fires one in toward the middle, a held hand one every third
 * of a second along the way it moves. Stir bar (PLAN 47f, 53-15) holds a
 * spinning magnetic bar under the hand, the lab stirrer: a 25 mm solid that
 * turns at two turns a second for each step of the tool's Amount (ten at
 * Amount 5), ramps up and runs
 * down as a real bar does, and folds the dye round it into fine threads.
 */
const ALL_TOOLS = [
  ['dropper', 'Drop', 'D'], ['spray', 'Spray', 'S'], ['splatter', 'Splat', 'X'],
  ['pour', 'Pour', 'O'], ['streak', 'Streak', 'K'], ['blow', 'Blow', 'W'], ['press', 'Press', 'P'],
  ['finger', 'Finger', 'G'], ['magnet', 'Magnet', 'M'], ['spin', 'Spin', 'N'], ['rings', 'Rings', 'R'], ['stirbar', 'Stir bar', 'V'],
] as const;
/** The desk's tools: Rings is left out while Vortex Rings is on hold (lib/vortexHold.ts, PLAN 56-1k). */
export const DESK_TOOLS = VORTEX_ON_HOLD ? ALL_TOOLS.filter(t => t[0] !== 'rings') : ALL_TOOLS;
