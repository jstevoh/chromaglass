/**
 * Looks made again from nothing, and the look that took each one's name (PLAN 59-60).
 *
 * The owner, 2026-12-24: "I really hate the galaxy look generally. Can we improve this
 * drastically"; and on 2026-12-26, of the spiral lace filmed in the Mac app, picked it as the new
 * Galaxy (presetsSpiral.ts). It has an id of its own because the old look is still the dish two
 * others are made from: Howlround and Scan Relief (presetsVideo.ts) run a camera and a scanned
 * beam over it, were rated as they stand, and would both have become other looks had its settings,
 * dyes, areas or seed been written over.
 *
 * So the old one stays where it is written, every pass still lays it, and it leaves the list at the
 * end with the looks on hold (lib/lavaHold.ts `holdLooks`, which says every door this covers): no
 * picker offers two Galaxies, and a saved reference to the old id plays the new one. A look a
 * person saved from the old Galaxy keeps its own settings and its own dish.
 */
export const REMADE_LOOKS: Readonly<Record<string, string>> = {
  'galaxy': 'spiral-galaxy',
};
