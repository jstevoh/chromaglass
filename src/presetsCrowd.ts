import type { Preset } from './presets';
import type { SceneMapping, VisualizerSettings } from './types';
import { HIT_THRESHOLD, PRESS_ATTACK_S, PRESS_RELEASE_S } from './lib/musicCords';

/*
  Lava Pop's crowd of drops, kept (PLAN 38h-16al).

  A real dish of 1969 stays about 38% covered by drops and pools standing
  apart, minutes into a show. Lava Pop is laid that way, 133 drops over 35% of
  the dish at the 384² grid it plays at, and half a minute later the middle was
  one slab. Two things did it, and each hides the other: with either left in,
  the slab still forms.

  **The dish.** The default pair of clock glasses is 3 mm deep in the middle
  and 1 mm at the rim (types.ts `plateCurve`, 0.5). Oil the glass does not wet
  is drawn to where the gap is deepest (domeCurve, gpu/wgsl/fluid/capillary.ts),
  and Center Gravity drew whatever carries the most dye the same way, which
  nothing in a level dish does. Pressed together there, the water films between
  the drops give way. In the lab, three minutes of the look's own kick left 42
  of 133 drops, the widest 29% of the dish; at 0.2 (about 2.4 mm and 1.6) with
  no pull to the middle, 101 and 15% (`npm run crowdlife`). Dead flat kept 115
  but opened a bare white patch in the middle, under the kick.

  **The music's hands.** In the app the flatter dish alone still ended as a
  slab, because every kick let go a slug of drops and a dose of the bottle's
  own oil within a third of the middle, and nothing takes oil out of a dish;
  and the snare's paddle drove the drops there into each other. Two minutes
  with the band, drops left of 140 and the widest, on this dish: every hand
  in, 41 and 56% of the dish; without the pours, 44 and 47%; without the pours
  and the paddle, 117 and 12%. A paddle at a third of its depth only took
  longer about it (46 and 31%). The mids' stir turns the whole dish and not a
  spot in it, and pulling it as well kept no more (107 to 115 and 13 to 17%), so
  it stays, with the presses, the mids on Oil Tension and the lamp's heat. One
  small drop a kick, anywhere on the plate, kept the count and not the size
  (110 and 29%): the oil has nowhere to go (PLAN 38h-16ct). Pop Mandala had the
  same pours taken out for its own reasons (presetsBeat.ts finishKindLooks).

  **The crowd's movement.** Left at that, the picture was too calm: its own
  motion, what is left once the whole picture's slide is taken out, was 0.62 %/s
  with a turnover of 5.05 s, where the slab had 0.94 and 2.43 and a real show
  1.96 to 8.02 and 1.51 to 2.43. So the snare's hand moves drops without driving
  one into another. The snare that paddled now leans on the cover glass,
  a little further round the dish each time, as a hand does: a press squeezes the
  film out from under it and lets it back, so neighbours part and return where a
  paddle drives one through the next.
  Five hands were read, a minute in: that palm, the mids' stir at a depth of 1,
  the kick's palm deeper and roaming as well, and a stronger lamp heat, together
  gave 0.74 %/s and 3.35 s, with 125 of 140 drops left. The
  heat alone moved nothing (0.58) and the kick's palm next to nothing (0.64 at
  either depth), so those two stay as they were. Two thirds of what still moves
  is the whole picture sliding, which no cord here touches (38w-36).

  **The mids' stir is the rule's own.** It shipped here at 1, then at 0.6, for
  that movement. But how hard the music stirs a look is one rule for every look
  (lib/stir.ts stirCordDepth: 0.38 here, from this look's Turbulence and Sound
  Drive), kept so that a song stirs a dish as much as it did before the stir had
  a cord. `npm run musicstir` read this look at 4.7 times that over a song at 1,
  and at 1.7 times, 2.0 in the loudest twentieth, at 0.6, where the rule allows
  a quarter either way. At 0.38 it is 0.94 and 1.02. So this pass leaves that
  cord alone, and more movement has to come from another hand. The crowd held at
  0.38 before the snare had its palm; the two together have not been filmed.

  The owner's pick of 2026-12-22 curved every dish; on 2026-12-26 the owner
  chose to flatten this look's, and only this one's. So it is a pass at the
  very end of presetsLay.ts, after the looks made from Lava Pop (the moiré
  pack, the mandala, the gels) have been copied from it, and
  they keep the dish they had.
*/
export const CROWD_LOOK = 'classic';
export const CROWD_DISH: Partial<VisualizerSettings> = { plateCurve: 0.2, centerGravity: 0 };

/** The snare's paddle: the hand that drives one drop into another. */
export const paddlesCrowd = (m: { setting: string }): boolean => m.setting === 'areaStir';

/** The snare's hand now: a palm leaning on the glass, somewhere else each time. */
const SNARE_LEAN: SceneMapping = {
  source: 'hits', feature: 'snareHit', setting: 'areaPress', depth: 0.6, mode: 'gate', threshold: HIT_THRESHOLD,
  attack: PRESS_ATTACK_S, release: PRESS_RELEASE_S, size: 0.42, wander: 1, masters: ['audioImpact'],
};

/** A cord of the look's own, as the crowd needs it: see the top of the file for each. */
const forCrowd = (m: SceneMapping): SceneMapping => {
  if (m.role === 'pulse' && !m.masters?.includes('kickBloom')) return { ...m, masters: [...(m.masters ?? []), 'kickBloom'] };
  return m;
};

/**
 * The look as it stood before this pass, which is what the looks made from it
 * were copied from. Pop Mandala is "its house look but for what its row names"
 * (`npm run kindlooks`), and its house is this one, not the one on the shelf.
 */
export const BEFORE_CROWD: { settings: Preset['settings'] | null } = { settings: null };

/**
 * The dish, the paddle swapped for a palm, and the kick's two pours closed at their dial:
 * Kick Bloom at 0, with the pulse put on that dial too, as the mandalas have
 * it. Closed and not pulled, so a person who wants the kick to pour again
 * turns one dial up and has both back.
 */
export function layCrowd(looks: Preset[]): void {
  const look = looks.find(p => p.id === CROWD_LOOK);
  if (!look) return;
  BEFORE_CROWD.settings = look.settings;
  look.settings = {
    ...look.settings,
    ...CROWD_DISH,
    kickBloom: 0,
    sceneMappings: [...(look.settings.sceneMappings ?? []).filter(m => !paddlesCrowd(m)).map(forCrowd), SNARE_LEAN],
  };
}
