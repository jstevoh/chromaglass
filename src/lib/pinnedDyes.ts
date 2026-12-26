import { PALETTE_RGB, pickHarmony } from '../constants';
import { PRESET_CONTRACTS } from '../presetPlate';
import { lookOpening } from './lookOrigin';

/**
 * The dyes a look's opening picture is laid in (FluidSimulation.seedPreset).
 * `dyes`, when given, is the palette the performer has pinned (a palette
 * lock, or a picture's four dyes, PLAN 43d): the look's composition is laid
 * with those bottles instead of its own.
 *
 * The seed took the look's own contract always, and every re-lay of a look
 * went through it: the opening, a pressed Go's handover, a rebuild after a
 * lost device. So with the picture palette set, a Go laid the incoming look in
 * its own magenta and violet and only the drips after it were the picture's
 * (43d-6). The few dyes a composition names by colour rather than by its
 * palette (Galaxy's and Solar Flare's cores) take the pinned palette's too,
 * through `named`: they are dye in a bottle like the rest. The milk ground is
 * not; it stays.
 */
/*
  The dyes a look was given by hand (`lookDyes`, lib/lookBuild.ts, PLAN 59-54),
  by id as the contracts are, because the seed asks by id and may be asked
  again long after (a lost device). Never written into PRESET_CONTRACTS: a
  built-in with its dyes turned on the sheet would then keep them the next
  time it was picked.
*/
const BUILT_DYES = new Map<string, number[]>();

/** Record (or clear with null) the dyes a look was given by hand. */
export function registerBuiltDyes(look: string, dyes: number[] | null | undefined): void {
  if (dyes && dyes.length) BUILT_DYES.set(look, dyes);
  else BUILT_DYES.delete(look);
}

export function seedDyes(look: string, dyes: readonly number[] | null) {
  /*
    Hand-picked dyes count as pinned, so the colours a composition names take
    them too: a person who chose red and blue wants Galaxy's picture in red
    and blue, core and all. Unless they are exactly the dyes of the picture
    being laid: then this is that look rebuilt, and it is laid as that look
    is, named colours and all (`npm run lookbuild`, every built-in rebuilt
    from a blank look opens on its own plate).
  */
  const built = BUILT_DYES.get(look);
  const own = PRESET_CONTRACTS[lookOpening(look)];
  const rebuilt = !!built && !!own && built.length === own.length && built.every((d, i) => d === own[i]);
  const pinned = dyes && dyes.length ? [...dyes] : built && !rebuilt ? built : null;
  const harmony = pinned ?? built ?? (PRESET_CONTRACTS[look] || pickHarmony());
  const col = (i: number) => PALETTE_RGB[harmony[i % harmony.length]];
  /** A dye the composition names by colour: the pinned palette's `i`th when one is pinned. */
  const named = (r: number, g: number, b: number, i: number): [number, number, number] => {
    const c = pinned ? col(i) : { r, g, b };
    return [c.r, c.g, c.b];
  };
  return { harmony, col, named };
}
