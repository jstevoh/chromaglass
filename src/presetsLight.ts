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
  clips would only go greyer for it (Classic and Home Movie, mostly bare lamp,
  lose about twenty levels of their ground for nothing). That is why this is a list and
  not a new default.

  How each was measured: in the app, on the Mac's GPU, not in the lab. The
  lab's survey (`npm run lightlooks`, 47 looks) ranked Home Movie, Chemical
  Clock and Mushy Mushy first for light past the lamp, and in the app none
  of the three clipped (0.00%, 0.00%, 0.03%); the lab's plate and the
  app's opening differ (PLAN 52-2d), so the lab's order is not evidence for
  the app. The share of the frame clipped (brightest channel at 254 or 255)
  is read in the app, each look in its own page load, at Light 0 and 1
  alternated A, B, B, A so the plate settling is not credited to the dial:
  `LOOKS_AB=lightModel npm run looks` (scripts/looks.mjs), every look,
  2026-11-29. At Light 1 every look read 0.00% but Foam Light (0.04%).

  The line: a look joins when more than 4% of its frame clips at Light 0,
  which is what Cyberpunk showed in the films the owner judged (4.05%), the
  least the project has yet called burning out, and its white is a
  highlight cut flat rather than a ground meant to be white.

  Milk Marbling: 63.9% clipped at 0, 0.00% at 1 (34.8% and 0 in the films).
  It is drawn on the lamp, and the milk between its four food colourings
  is the lamp's white seen through a white liquid: on Classic most of the
  dish was one flat 255 (74% of the frame one colour, 39% at Light 1), and
  the soft edges where a colour thins toward the milk were cut off with it.

  Cyberpunk Neon: 4.05% in the films at 0, none at 1; the sweep caught it at
  0.00% both ways, so its clipping comes and goes with the plate. Its two
  layers are added (Blend Mode 'lighter'): where two neon dyes cross, the
  sum passes the lamp's white, and Classic cut it to a flat magenta.

  Soapy Mess (the owner's look): 4.34% at 0, 0.00% at 1. Its soap film's
  colours swim over a lumia's folds of light, and where the folds are
  brightest Classic cut them flat. Crowd Plate: 4.27% at 0, 0.00% at 1. It
  is drawn on the lamp (Lamp Ground 1), and where the dancing hands thin the
  dye the lamp came through at a flat 255.

  Measured and left at 0, and why:
  - Roy, 1963: 37.6% at 0. It is printed as a comic panel and its white is
    the panel's paper; at Light 1 the paper would be shown at 224, grey.
  - Foam Light: 17.4% at 0, 0.04% at 1 (colours 81% to 87%), the ring
    light's reflections in the bubbles. It is worked against the owner's
    macro foam film by its own checks (`npm run foamlight`, `npm run
    foamoptics`, `npm run satellites`, `npm run backfoam`), which draw
    its settings, so its Light moves with that work (PLAN 52-2f).
  - Under the line: Ferro Paint 2.14%, Magnet Garden 1.11%, Galaxy 0.99%,
    Turing Print 0.78%, Solar Flare 0.70%, Stardust Collapse 0.67%,
    Saffron Lace 0.57%, Comet 0.37%, and eight more at 0.15% or less.

  What a look here may change: its Light, nothing else. Light is a look's
  setting (a Go to a saved look sets it back to that look's own); a look
  laid from one of these (presetsMoire.ts's Quasicrystal Garden starts from
  Milk Marbling) is laid before this runs and keeps Light 0 (it read 0.00%).

  Backlit oil-and-water dishes with forward ray-traced caustics (PLAN 34a-14,
  presetsOptics.ts): once PlateCaustics focuses light through curved oil lenses,
  focal arcs exceed 1.0 linear light and clip flat at Light 0; Physical Light
  feeds the 3D PlateSurface ray mesh (`causticRaysSurface`) and preserves
  incandescent caustic highlights cleanly.
*/
const RESTS_ON_LIGHT: readonly string[] = [
  'milk-marble',
  'cyberpunk',
  'soapy-mess',
  'crowd-plate',
  'clock-glass',
  'splodascope',
  'bead-mandala',
  'broken-signal',
  'foam-cells',
  'ferro-drop',
  'opal-lava',
];

/** Lay Light 1 on the looks that clip at Classic (PLAN 52-2a, 34a-14). */
export function layLightLooks(looks: Preset[]): void {
  for (const look of looks) {
    if (RESTS_ON_LIGHT.includes(look.id)) look.settings = { ...look.settings, lightModel: LIGHT_PHYSICAL };
  }
}

/** The looks laid at Light 1, for the checks. */
export const LIGHT_LOOKS = RESTS_ON_LIGHT;
