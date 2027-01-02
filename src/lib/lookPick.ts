import type { Preset } from '../presets';
import { gelsOn } from './cutGels.ts';
import { slitOn } from './slitScan.ts';
import { MOIRE_LOOKS } from '../presetsMoire';
import { CUT_BASE } from '../presetsCut';
import { STACK_BASE } from '../presetsStacked';
import { KIND_BASE } from '../presetsKinds';
import { VIDEO_BASE } from '../presetsVideo';

/**
 * Which shipped look a random pick lands on: the phone's Surprise me, a new
 * song in "New preset" mode, and the look the app opens on.
 *
 * The owner reported (2026-11-11) that the random looks came up moiré "way too
 * frequently". Each of those pickers was `pick(PRESETS.filter(not macro))`,
 * and when the moiré pack (PLAN 45a) shipped it added its seven looks to that
 * list as seven more entries: 7 of the 38 a pick could land on, so one pick in
 * 5.4 put sheets on the stage. But the seven are one idea, two printed sheets
 * over a liquid, laid over seven of the house looks; the liquid under Moiré
 * Star *is* Classic's. Counted as seven separate looks the pack took a fifth
 * of every pick for something that is, on the plate, one choice. And none of
 * the three asked whether the pack was on this copy at all, so a copy without
 * it opened on, or shuffled to, a look it could not play.
 *
 * So a pick is weighted, not counted:
 *
 *  - a house look weighs 1;
 *  - an art pack takes `PACK_SHARE` of the picks *in all*, shared among its
 *    looks, so the moiré pack comes up about once in sixteen picks however many
 *    looks it or the house grows to, and it is still there to be found. It was
 *    a weight, two looks' worth, until 62-2: right beside the thirty or so house looks it
 *    was set against (5.8%), and thinner with each one added since, 3.9% of
 *    20,000 picks at 61. A share holds where a count drifts;
 *  - looks that share a liquid weigh 1 between them, for the pack's reason:
 *    Pop Mandala (presetsKinds.ts) is Lava Pop's dish in a mirror and Howlround
 *    (presetsVideo.ts) is Galaxy with a camera on it. At 1 each such a liquid
 *    came up twice as often as any other, and pushed the pack down to one pick
 *    in twenty-five (59-18);
 *  - a pack this copy does not have weighs nothing (`locked`, which the
 *    callers answer from `isPackLocked` in tierGates: this lib does not read
 *    the licence).
 *
 * And it does not come back to what was just on the plate. A look counts as
 * its *liquid*: a pack look is its house look's liquid with sheets on it, so
 * Moiré Star after Classic is the same dish twice. The look now on the plate
 * and the last `RECENT` picks are left out by that liquid, which is what makes
 * a run of presses read as a tour of the looks rather than a coin with seven
 * faces landing on the same one. When a pool has no more liquids than `RECENT`,
 * remembering all `RECENT` empties the pool and drops straight to anything but
 * the plate — bouncing between two looks — so the filter gives way from the
 * oldest end to half the pool's liquids (`floor(n / 2)`), keeping the pick
 * random while touring the pool. Pools larger than `RECENT` (the shipped set
 * among them) keep the full `RECENT` memory. When everything is still excluded
 * (a pool of one liquid, or a `currentId` outside a tiny pool), the memory
 * gives way before the pick does.
 *
 * Every pick is a whole shipped look, tuned by hand, so a random pick is as
 * physically plausible as choosing one from the menu: nothing here mixes them.
 */
export const PACK_SHARE = 1 / 16;
export const RECENT = 53;

/**
 * The looks a visit may open on. A first impression is the liquid, so none of
 * the ones with gels or card laid over it (lib/cutGels.ts) or shown as a
 * slit-scan camera's film (lib/slitScan.ts). They stay in every later random pick.
 */
export const openingPool = (looks: readonly Preset[]): Preset[] => looks.filter(p => !gelsOn(p.settings) && !slitOn(p.settings));

/**
 * The liquid a look is: a pack look is the house look it is laid over, a stacked look its front look, a video look the one its camera films, a kind look its house look,
 * a look with card or gels on the glass or filmed through a slit the one under it (loose gels on clean glass are a look of their own).
 */
const BASE: ReadonlyMap<string, string> = new Map([...MOIRE_LOOKS.map(m => [m.id, m.from] as const), ...STACK_BASE, ...VIDEO_BASE, ...KIND_BASE, ...CUT_BASE]);
export const liquidOf = (id: string): string => BASE.get(id) ?? id;

/**
 * The looks a pick has landed on lately, newest last, by liquid.
 *
 * Module state, as the show's random streams are (lib/rng.ts): it is the
 * memory of one show, shared by every picker in it, so a song boundary does
 * not bring back the look the phone's Surprise me just played.
 */
const recent: string[] = [];

export function pickLook(
  pool: readonly Preset[],
  rand: () => number,
  { currentId = null, locked = () => false }: { currentId?: string | null; locked?: (pack: Preset['pack']) => boolean } = {},
): Preset | undefined {
  const playable: Preset[] = [];
  const liquids = new Set<string>();
  for (const p of pool) {
    if (p.settings.macroMode || locked(p.pack)) continue;
    liquids.add(liquidOf(p.id));
    if (p.id !== currentId) playable.push(p);
  }
  const dishSize = new Map<string, number>();
  for (const p of playable) if (!p.pack) dishSize.set(liquidOf(p.id), (dishSize.get(liquidOf(p.id)) ?? 0) + 1);
  const houseWeight = (p: Preset): number => 1 / (dishSize.get(liquidOf(p.id)) ?? 1);

  // Only pools up to RECENT need a smaller window; larger pools keep the full
  // RECENT memory (not floor(n / 2), which would cut a 70-liquid pool to 35).
  const memory = liquids.size > RECENT ? RECENT : Math.floor(liquids.size / 2);
  const away = new Set(memory > 0 ? recent.slice(-memory) : []);
  if (currentId) away.add(liquidOf(currentId));
  let fresh = playable.filter(p => !away.has(liquidOf(p.id)));
  if (!fresh.length && currentId) fresh = playable.filter(p => liquidOf(p.id) !== liquidOf(currentId));
  if (!fresh.length) fresh = playable;
  if (!fresh.length) return undefined;

  // A pack's share is taken of what this pick can land on, so the packs are counted here, after the looks just
  // played are out. With no house look left to share with, the packs' looks are even.
  const packSize = new Map<string, number>();
  for (const p of fresh) if (p.pack) packSize.set(p.pack, (packSize.get(p.pack) ?? 0) + 1);
  const house = fresh.reduce((sum, p) => sum + (p.pack ? 0 : houseWeight(p)), 0);
  const packWeight = house > 0 ? (house * PACK_SHARE) / (1 - PACK_SHARE * packSize.size) : 1;
  const weight = (p: Preset): number => (p.pack ? packWeight / (packSize.get(p.pack) ?? 1) : houseWeight(p));

  const total = fresh.reduce((sum, p) => sum + weight(p), 0);
  let r = rand() * total;
  let chosen = fresh[fresh.length - 1];
  for (const p of fresh) { r -= weight(p); if (r < 0) { chosen = p; break; } }

  // Keep one entry per liquid, newest last, without shrinking the shared show
  // memory when one pick comes from a smaller pool.
  const picked = liquidOf(chosen.id);
  const prior = recent.indexOf(picked);
  if (prior !== -1) recent.splice(prior, 1);
  recent.push(picked);
  if (recent.length > RECENT) recent.shift();
  return chosen;
}

/** For the checks: start a show's memory clean. */
export function forgetPicks(): void { recent.length = 0; }
