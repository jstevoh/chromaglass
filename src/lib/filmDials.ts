/**
 * The dials of what the water films between crowded oil drops do (Film Hold,
 * PLAN 47z; Sticky Films, 47z-6; Film Popping, 47z-7), in a file of their own
 * for `bubbleDials.ts`' reason: `src/types.ts` is at the size a file may be,
 * and the settings are read by scripts that run TypeScript straight through
 * node, so nothing is imported here. What each of the last two does to a film
 * is `filmStickDepth` (`src/gpu/fluid/filmStick.ts`) and `filmPopMobility`
 * (`src/gpu/fluid/filmPop.ts`).
 */
export interface FilmDialSettings {
  /**
   * Film Hold: the water film between two drops of oil pushes back as it
   * thins (the disjoining pressure soap gives a film), so drops crowd edge to
   * edge and sit inside one another without merging, until something presses
   * harder than the film holds. Needs Oil Tension. 0 is the plate as it was:
   * two drops merge the moment their edges meet.
   */
  filmHold: number;
  /** How hard a thinned film pulls its two drops onto each other: 0 not at all, 1 pressed flat. */
  filmStick: number;
  /** How fast a film drains to where a hole can open in it: 0 off, 1 a thousand times the least. */
  filmPop: number;
}

/**
 * Both off: nothing pulls two drops together and no held film ends by itself,
 * as every look had it. Film Hold's own 0 stays written in `DEFAULT_SETTINGS`
 * (`src/types.ts`): the report card names it as a setting to try, and
 * `npm run watchcard` holds every name it gives to a key spelled out there.
 */
export const FILM_DIAL_DEFAULTS: Omit<FilmDialSettings, 'filmHold'> = { filmStick: 0, filmPop: 0 };
