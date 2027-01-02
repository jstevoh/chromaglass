/**
 * What the TV's remote picks (PLAN 12-tv-remote): the next or previous
 * preset, a random one, or one from the list, out of the presets the laptop
 * sent the TV (`tv-looks`, server/tv-remote.js), in the laptop's order.
 *
 * Plain functions over that list, so the TV page and its check agree on what
 * a press means, and so the step wraps the way the desk's own preset step
 * does (App.tsx `stepPreset`): past the last is the first, and with nothing
 * live (a look the person made by hand) next is the first and previous the last.
 */

import { stream } from './rng.ts';

export interface TvLook { id: string; name: string }

/**
 * The fewest milliseconds between two picks, the page's half of the relay's
 * floor (server/tv-remote.js `TV_PICK_MS`, which the check holds equal): a
 * preset cuts the plate to clean glass, and a held button must not strobe it.
 */
export const TV_PICK_MS = 400;

/** The preset `dir` along from the live one, wrapping; null with an empty list. */
export function stepLook(presets: readonly TvLook[], active: string | null, dir: 1 | -1): TvLook | null {
  if (presets.length === 0) return null;
  const i = presets.findIndex(p => p.id === active);
  if (i < 0) return dir === 1 ? presets[0] : presets[presets.length - 1];
  return presets[(i + dir + presets.length) % presets.length];
}

/**
 * A random preset that is not the live one, so OK always changes what is on
 * the wall (a random pick that lands on the same look reads as a dead button).
 * `rand` is the TV page's own `tv-remote` stream (lib/rng.ts, as every draw
 * in src is, so `npm run seed` can hold that nothing draws unseeded) unless
 * a check hands it a fixed one. The page's seed is its own, not the show's:
 * which look a sofa's OK lands on is no part of the show a seed replays.
 */
export function randomLook(presets: readonly TvLook[], active: string | null, rand: () => number = stream('tv-remote').float): TvLook | null {
  const others = presets.filter(p => p.id !== active);
  if (others.length === 0) return presets[0] ?? null;
  return others[Math.min(others.length - 1, Math.floor(rand() * others.length))];
}

/** A live picture under this mean luma (0..1) is dark; at or over `TV_LIT_LUMA` it is lit; between, it is left as it was. */
export const TV_DARK_LUMA = 0.03;
export const TV_LIT_LUMA = 0.05;
/** How long a live picture is dark before the ember comes up over it. */
export const TV_EMBER_AFTER_MS = 4500;

/** The idle ember's count: how long the live picture has been dark, and whether the ember is up. */
export interface TvEmber { darkMs: number; on: boolean }
export const TV_EMBER_OFF: TvEmber = { darkMs: 0, on: false };

/**
 * One reading of the live picture, every `dtMs`: is the idle ember up?
 *
 * The ember is for a dark nobody asked for (a record's side ended, a
 * playlist paused): after `TV_EMBER_AFTER_MS` of it a dim warm glow comes up
 * rather than a dead black screen, and it goes the moment the picture is lit
 * again. The picture alone cannot tell that dark from a Blackout, and it used
 * to be all the TV went by, so a performer's Blackout became an orange glow
 * on every TV in the room four and a half seconds later. `meant` is the
 * laptop's word on it (`tv-looks`' `dark`, server/tv-remote.js):
 *
 * - `true`, dark on purpose: no ember, and the count starts again, so the
 *   ember does not flash up in the moment between Blackout being lifted and
 *   the picture coming back.
 * - `false`, not on purpose: the ember as before.
 * - `undefined`, a relay from before this that does not say: no ember. A TV
 *   that stays black over a paused playlist is the smaller fault than one
 *   that glows through a Blackout.
 *
 * `luma` is the picture's mean luma, or null when there is no frame to read.
 */
export function tvEmberStep(prev: TvEmber, luma: number | null, meant: boolean | undefined, dtMs = 500): TvEmber {
  if (luma === null || meant !== false) return TV_EMBER_OFF;
  if (luma >= TV_LIT_LUMA) return TV_EMBER_OFF;
  if (luma >= TV_DARK_LUMA) return prev;
  const darkMs = Math.min(30_000, prev.darkMs + dtMs);
  return { darkMs, on: prev.on || darkMs >= TV_EMBER_AFTER_MS };
}
