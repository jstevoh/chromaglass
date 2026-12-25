import type { Preset } from './presets';

/**
 * Bass Drop's second plate (PLAN 59-40), following Soap Film (PLAN 59-22,
 * presetsSoap.ts).
 *
 * What was wrong: Bass Drop already set `layerCount: 2`, yet no cord targeted
 * `layer: 1` and the back plate was never seeded, so the second plate stayed
 * empty and never answered a kick or swept independently. The owner asked for
 * "another plate" after round four (docs/amazing.md).
 *
 * Why these cords differ from Soap Film's in two small ways:
 * - `kickBloom` is left out of `masters` (using `role: 'dose'` instead of
 *   `'bloom'`) because Bass Drop sets `kickBloom: 0.06` to keep its front verse
 *   quiet for the 2.5x chorus swell (PLAN 28i-2). With `kickBloom` in `masters`
 *   the back plate poured only 2.05 dye units per kick (0.0044 mean density
 *   after 6 kicks, about a ninth of Soap Film's 0.0386); governed by
 *   `audioImpact` alone at `volume: 3` (since Bass Drop's Sound Drive is
 *   0.95 against Soap Film's 0.5), it pours 17.1 per kick (0.0367 mean
 *   density after 6 kicks before stepping, 0.0164 after the step in
 *   `npm run bassdrop2`), matching Soap Film's back plate while Sound
 *   Drive still mutes it and the front plate's Kick Bloom stays untouched.
 *   `role: 'dose'` marks it as one of the music's hands so pulling the
 *   music's cords silences the plate (`npm run musiccords`).
 * - `blendMode` stays `'lighter'` (not Soap Film's `'filter'`), because
 *   Bass Drop sits on a dark ground with black space between its three
 *   wells: `filter` multiplies `outColor * fluid1.rgb`, hiding back-plate
 *   splashes in the dark gaps, while `lighter` (`max`) keeps the ground
 *   black and lets the back plate shine through without washing to white.
 */
export function finishBassDrop(looks: Preset[]): void {
  const s = looks.find((p) => p.id === 'bass-drop')?.settings;
  if (!s) return;
  s.sceneMappings = [
    ...(s.sceneMappings ?? []),
    { source: 'hits', feature: 'kickHit', setting: 'areaPour', depth: 0.6, mode: 'gate', threshold: 0.3, attack: 0.02, release: 0.3, wander: 1, layer: 1, size: 1, volume: 3, masters: ['audioImpact'], role: 'dose' },
    { source: 'shape', feature: 'lfo1', setting: 'cometSpeed', depth: 0.3, layer: 1 },
  ];
}
