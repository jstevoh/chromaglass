import type { Preset } from './presets';
import { LIGHT_PHYSICAL } from './lib/lightModel';

/*
  The built-in looks that rest on the Light dial's Physical end (PLAN 52-2a).

  What Light is (lib/lightModel.ts, PLAN 52-2): at 0, Classic, the picture
  every look was made with, display values clamped flat at the lamp's white;
  above 0, Physical, unclipped light to one filmic finish that keeps a
  highlight's shape and colour as it goes to white. The default is 0 and
  stays 0, so a look that does not appear here is exactly the picture it
  was.

  Who decided (2026-11-28): the owner watched six looks filmed in the app at
  Light 0, 0.5 and 1 and left the resting point to the project. The rule
  taken: a look whose highlights burn out in the app rests at 1, and only
  such a look. At 1 the curve's knee is at half the lamp and the lamp's own
  white is shown at 224 of 255, so a look that is mostly bare lamp and never
  clips would only go greyer for it (Classic, Roy and Home Movie lose about
  twenty levels of their ground for nothing). That is why this is a list and
  not a new default.

  How each was measured: in the app, on the Mac's GPU, not in the lab. The
  lab's survey (`npm run lightlooks`, 47 looks) ranked Home Movie, Chemical
  Clock and Mushy Mushy first for light past the lamp, and in the app none
  of the three clipped at all; the lab's plate and the app's opening differ
  (PLAN 52-2d), so the lab's order is not evidence for the app. The share
  of the frame clipped (brightest channel at 254 or 255) is read in the app,
  each look in its own page load, at Light 0 and 1 alternated A, B, B, A so
  the plate settling is not credited to the dial:
  `LOOKS_AB=lightModel npm run looks` (scripts/looks.mjs).

  Milk Marble: 34.8% of the frame clipped at Light 0, none at 1 (0.2% at
  0.5). It is drawn on the lamp, and the milk between its four food
  colourings is the lamp's white seen through a white liquid: on Classic a
  third of the dish was one flat 255, and the soft edges where a colour
  thins toward the milk were cut off with it.

  Cyberpunk: 4.05% clipped at 0, none at 1 (0.15% at 0.5). Its two
  layers are added (Blend Mode 'lighter'), so where two neon dyes cross the
  sum passes the lamp's white, and Classic cut it to a flat magenta; on
  Physical the sum rolls off to white and keeps its hue on the way.

  What a look here may change: its Light, nothing else. Light is a look's
  setting (a Go to a saved look sets it back to that look's own); a look
  laid from one of these (presetsMoire.ts's Quasicrystal Garden starts from
  Milk Marble) is laid before this runs and keeps Light 0 until it is
  measured itself.
*/
const RESTS_ON_LIGHT: readonly string[] = ['milk-marble', 'cyberpunk'];

/** Lay Light 1 on the looks that clip at Classic (PLAN 52-2a). */
export function layLightLooks(looks: Preset[]): void {
  for (const look of looks) {
    if (RESTS_ON_LIGHT.includes(look.id)) look.settings = { ...look.settings, lightModel: LIGHT_PHYSICAL };
  }
}

/** The looks laid at Light 1, for the checks. */
export const LIGHT_LOOKS = RESTS_ON_LIGHT;
