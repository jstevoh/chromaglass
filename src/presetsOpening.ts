import type { Preset } from './presets';

/*
  Every built-in look opens a little differently each time (PLAN 59-55).

  The owner, 2026-12-24: "can we add some randomness and range into each of
  the intro images for each look on the presets ... have it vary at startup so
  it stays fresh." The dial is Opening Variety (sim/openingPicture.ts), and its
  own default is 0, the lay as it was, so a look a person saved before the
  dial existed opens as it did. The house looks are given a middle amount
  here: at 0.5 the picture slides up to 4% of the plate, is laid up to 7%
  larger or smaller, bends by up to 2.5% and its pools swell by up to 11%;
  a look with areas only bends, by a share of its smallest area, and swells. `npm run opening`
  measures what that moves on every look and holds the dye each keeps.

  A pass over the finished looks, last, so a look made from another (the
  moiré pack, the kinds, the stacks) takes it too, and a look that sets its
  own amount, or Same Opening, keeps it.
*/
export const OPENING_VARIETY = 0.5;

/** Give every look that has not set one the house Opening Variety. */
export function layOpenings(looks: Preset[]): void {
  for (const look of looks) {
    if (look.settings.openingVariety === undefined) look.settings = { ...look.settings, openingVariety: OPENING_VARIETY };
  }
}
