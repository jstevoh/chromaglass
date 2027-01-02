import type { Preset } from './presets';
import { isHandCord } from './lib/areaCords';
import { PRESET_AREAS } from './lib/plateAreas';

/*
  Where each drum's hands work on a look with no areas (PLAN 57-24).

  Until now every whole-plate hand worked the middle of the dish whichever drum
  it answered, so the kick's drop and the snare's or the hats' fell on one
  spot and only colour and size told them apart. Where a thing happens is read
  sooner than what it is, so each drum takes one corner of a triangle a third
  of a turn apart, about 0.36 of the dish's radius out:

    - pairwise distance between any two drums is 0.61–0.62 of the radius (well
      past the 0.5 `npm run drumplaces` asks for),
    - every corner sits well inside the 9/16 (0.5625) picture circle visible on
      both a 16:9 wall and an upright phone as the dish turns, and
    - the kick's corner `(0.12, 0.34)` is turned slightly away from the three
      air stones' bearing (`clock-glass`, `splodascope`, `foam-cells`), keeping
      at least 0.57 between the kick and the nearest stone without moving the
      stones from where they lie.

  Putting all three drums on the same triangle also leaves room for a third
  drum hand added later (for example, a snare soap drop on `mushy-mushy`, 57-21)
  without crowding the kick or the hats.

  In a module beside presets.ts because that file is near its 100 KB limit.
  Called in presetsLay.ts after every house look is finished and just before
  stacked, kind and video looks copy from them, so derived looks (`worn-tape`,
  `screen-maze`, `mirror-loop`, `false-colour`, `fizz`, `stack-ferro-garden`)
  inherit their house look's places and `kindlooks` sees no drift. Looks in
  `drumplaces.mjs`'s `AS_THEY_ARE`, looks with areas, Blow hands (57-20) and Air
  stone hands (57-25) are never touched.
*/

const DRUMS: Readonly<Record<string, 'kick' | 'snare' | 'hats'>> = {
  kickHit: 'kick',
  snareHit: 'snare',
  hatsHit: 'hats',
};

/** Each drum's corner on the dish, in radii from the middle (`[across, down]`). */
export const DRUM_PLACES: Readonly<Record<'kick' | 'snare' | 'hats', readonly [number, number]>> = {
  kick: [0.12, 0.34],
  snare: [-0.35, -0.07],
  hats: [0.23, -0.27],
};

/**
 * The base looks whose drum hands receive places here. The remaining six
 * looks `npm run drumplaces` asks about (`worn-tape`, `screen-maze`,
 * `mirror-loop`, `false-colour`, `fizz`, `stack-ferro-garden`) are copied from
 * these in `presetsLay.ts`.
 */
export const DRUM_PLACE_LOOKS: ReadonlySet<string> = new Set([
  'acid-trip',
  'neon-coral-reef',
  'oil-and-water',
  'magnet-garden',
  'clock-glass',
  'splodascope',
  'foam-cells',
  'foam-light',
  'night-sea',
  'louche',
  'chemical-garden',
  'glow-ink',
  'ferro-paint',
  'mushy-mushy',
  'soapy-mess',
  'mica-silk',
  'schlieren-plume',
  'polymer-whip',
  'oobleck-drop',
  'living-silk',
  'black-opal',
  'opal-lava',
  'mica-tide',
  'schlieren-cinema',
  'velvet-whip',
  'quantum-walkers',
  'chiral-edge',
  'glass-pearls',
  'star-in-a-jar',
  'ebru-marble',
  'glass-slip',
  'magnetic-lattice',
  'mercury-dew',
  'xenon-caustics',
  'opal-milk',
  'slime-veins',
  'frost-garden',
  'fractal-tunnel',
]);

/** Set `at` on each eligible drum hand of the listed looks with no areas. */
export function layDrumPlaces(looks: Preset[]): void {
  for (const p of looks) {
    if (!DRUM_PLACE_LOOKS.has(p.id) || PRESET_AREAS[p.id]) continue;
    const cords = p.settings.sceneMappings;
    if (!cords || cords.length === 0) continue;
    p.settings.sceneMappings = cords.map((m) => {
      if (m.at !== undefined || !m.depth || m.area !== undefined || !isHandCord(m)) return m;
      if (m.setting === 'areaBlow' || m.setting === 'areaHue' || m.setting === 'areaStone') return m;
      const drum = DRUMS[m.feature];
      if (!drum) return m;
      const [x, y] = DRUM_PLACES[drum];
      return { ...m, at: [x, y] };
    });
  }
}
