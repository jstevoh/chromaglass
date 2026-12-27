import type { Preset } from './presets';
import type { SceneMapping, VisualizerSettings } from './types';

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
  1.96 to 8.02 and 1.51 to 2.43. So the hands that move drops without driving
  one into another do more. The snare that paddled now leans on the cover glass,
  a little further round the dish each time, as a hand does: a press squeezes the
  film out from under it and lets it back, so neighbours part and return where a
  paddle drives one through the next. And the mids stir the whole dish deeper
  than before (0.38 to 1, then 0.6), which carries the drops round to new places.
  Five hands were read, a minute in, with the mids at 1: those two with the
  kick's palm deeper and roaming as well and a stronger lamp heat gave 0.74 %/s and 3.35 s, with 125 of 140 drops left. The
  heat alone moved nothing (0.58) and the kick's palm next to nothing (0.64 at
  either depth), so those two stayed as they were. Two thirds of what still moved
  was the whole picture sliding, which no cord touched.

  **The glass rolled, and the snare given to the lamp (PLAN 38w-36).** That slide
  was the kick's own press: a clock glass pressed straight down over the whole
  dish and let straight up zooms the picture and then undoes itself
  (lib/glassRoll.ts has the physics). So the hand stays on the glass and rolls
  its weight to a new place with each kick, Glass Roll at full. Filmed on the
  owner's Mac a minute in, with everything else as it was: the liquid's own
  motion 0.6 to 1.4 %/s, a form carried across its own size in 2.4 s where it
  took 4.4 (the real shows, 1.5 to 2.4), and the crowd no worse (118 to 119 of
  140 drops, the widest 16.9 to 12.8% of the dish). Plate Rock, the other lead,
  at 0.8: 0.7 %/s, and 75% of what moved was the whole picture.

  And every drum used to answer with a press: the kick three ways (the glass,
  Press, a palm in the middle) and the snare with its lean. Under a hand that is
  already rolling the glass the others move next to nothing (1.3 to 1.4 %/s with
  them and without), so Press and the lean are gone. The kick's palm stays: it is
  the hand Sound Drive and Bass Boost turn, on this look as on every other. The
  rest of the music is answered in other kinds. The mids turn the liquid and
  tighten its drops, the bass warms it, and the snare and the hats are light: a
  lamp stood low beside the dish catches the curved wall of every drop, so each
  snare draws a glint round all of them at once and the hats shiver it, and
  light moves no oil.

  With the glass rolled the deeper stir is gone again: it was put in for movement
  before there was a rolling hand, and it turned the dish over with the song
  1.7 times as much as the stir's own rule allows (`npm run musicstir`). The
  mids are back at the 0.38 the look had.

  **The dish, flatter again.** A hand that keeps the drops moving past each
  other also has them meet, and over three minutes the ones that met in the
  deep middle joined: on the dish at 0.2 the rolled glass left 67 to 80 of 133
  where the straight press had left 101, and by the third minute in the app one
  muddy slab stood in the middle of the picture. A gentler roll was no way out
  (0.4 left 78 to 89 and gave most of the movement away), and nor was a
  stiffer film between the drops (74 and 77). What gathers them is still the
  dish, so it is nearly flat now, about 2.1 mm in the middle and 1.9 at the
  rim: 102 to 104 drops from three starts, the widest at most 14% of the dish,
  and a little more movement than at 0.2 (`npm run crowdlife`, `npm run
  classichand`). Not dead flat: that opened a bare patch under the old press.
  Filmed in the app with the band to nearly four minutes, as it ships: 106 of
  140 drops left where the old press had 92, the widest 12% of the dish against
  19, the liquid's own motion 1.5 %/s against 0.8, a form carried across its
  own size in 2.3 s against 6.4.

  Two other snares were filmed. A drop of alcohol on each one gave the most
  motion of any (1.7 %/s, 2.0 s) and left 9 drops of 140: it takes the tension
  that holds a drop together, and between two glasses there is no open surface
  for it to stream over in the first place. A drop of clear water kept the
  crowd (117) and could not be seen.

  **The oil, thinner (PLAN 38h-16av).** Two drops whose film gives way run into
  one, and how fast is the liquids' business: tension times the gap squared, over
  the thickness of the oil and the water added. This look poured both as thick as
  a mineral oil (50 mm²/s and 22), so a pair kept a waist between them for 1.9 s
  where the dish of 1969 loses it in about 0.13, and drops that met read as stuck
  to each other. The oil is a light lamp oil now, 9 mm²/s, as real shows used,
  and the waist is gone in 1.0 s (`npm run joinround`). Not thinner, and the water
  as it was: joining quicker is also how a crowd becomes a slab, and with oil at 4
  the count after three minutes fell under six in ten, with thin water as well to
  a third. At 9 it keeps 65 and 64% of its drops with the widest 12 and 16% of the
  dish. The rest of the way to the real dish is 38h-16dk.

  The owner's pick of 2026-12-22 curved every dish; on 2026-12-26 the owner
  chose to flatten this look's, and only this one's. So it is a pass at the
  very end of presetsLay.ts, after the looks made from Lava Pop (the moiré
  pack, the mandala, the gels) have been copied from it, and
  they keep the dish they had.
*/
export const CROWD_LOOK = 'classic';
export const CROWD_DISH: Partial<VisualizerSettings> = { plateCurve: 0.05, centerGravity: 0, oilThickness: 0.32 };

/** The snare's paddle: the hand that drives one drop into another. */
export const paddlesCrowd = (m: { setting: string }): boolean => m.setting === 'areaStir';

/** The cord that pressed the plate on the kick a second way: gone, now one hand rolls the glass (see the top of the file). */
export const pressesAgain = (m: { setting: string }): boolean => m.setting === 'platePressure';

/**
 * The light's answers: a lamp low beside the dish (Side Light), flashed on the
 * snare and shivered by the hats. Half on is a glint on every drop's edge with
 * the dye's own colours still the picture's.
 */
export const LAMP_CORDS: readonly SceneMapping[] = [
  { source: 'hits', feature: 'snareHit', setting: 'sideLight', depth: 0.5 },
  { source: 'hits', feature: 'hatsHit', setting: 'sideLight', depth: 0.15 },
];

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
 * The dish, the hand that rolls the glass and the lamp's answers in place of the paddle, and the kick's two pours closed at their dial:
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
    glassRoll: 1,
    sceneMappings: [...(look.settings.sceneMappings ?? []).filter(m => !paddlesCrowd(m) && !pressesAgain(m)).map(forCrowd), ...LAMP_CORDS],
  };
}
