import type { Preset } from './presets';

/**
 * Soap Film (PLAN 32d), in a module of its own since it was judged into two
 * layers (59-22): presets.ts stands at its size line.
 *
 * What it was: one plate, hardly moving. In blind pairs judged by the owner
 * (docs/amazing.md) that look won none of its pairs in round two, against
 * versions of itself that rocked and sloshed the glass. In round three the sloshing one
 * met four others, and the one with a second glass under it won six of seven
 * and tied the other: "I like the complex layering". It is what ships here,
 * setting for setting as it was filmed.
 *
 * Its colour (59-50). Beside a real light show in round five the owner gave
 * the pair to the show: "A has a lot more contrast and interesting shapes. B
 * is a bit washed out and muddy", and a second judge gave it 2 of 5. Measured
 * (reelreader, the take he judged): two hues, red and rose, over 87% of the
 * picture, between 0.28 and 0.56 of white. What he was looking at was the
 * warm dye of the two glasses, softened by the blur and the gooey edge,
 * with the film a sheen on top of it. Fifty-four takes in
 * the Mac app later, the look is the film: lit by a lamp of its own with the
 * iris closed for it (Film Lamp, lib/soapLamp.ts), drawn 200 nm thinner so it
 * stands in its first orders (Thinner Film, gpu/soapFilmPlate.ts), tilted far
 * enough to drain through them, and the softening off. The same take reads
 * orange, blue, violet and yellow in near equal shares (hue spread 0.09 to
 * 0.14). The owner saw both films side by side and chose this one
 * (2026-12-24), knowing what it does not fix: there is still no black in the
 * frame and its range of light is no wider (1.1 stops before, 0.8 after),
 * which is 59-50b.
 *
 * Its shapes (59-50b). Of that film the owner wrote "soapy and cool - but
 * the original version had more and better shapes/textures as well. This is
 * washed out a little", and of Black Card, which shows this film through its
 * cut-outs, that its shapes blend together. Filmed a frame every three
 * seconds, the film was bold bands and curls for its first second and one
 * colour from edge to edge by the sixth: the music's push on the air over it
 * wound it smooth (lib/soapLamp.ts, soapStir, has the films that say so). So
 * the push is a fifth of what it was (Film Stir), where the bands and curls
 * last the whole film; the film is drawn from its own colour table and not
 * the photograph's grade (Film Colour, lib/soapFilm.ts soapFilmLutPair),
 * whose floor and grey were the "washed out"; and it is drawn 300 nm
 * thinner, not 200, so more of the frame stands in the first order, where
 * white, gold and the dark blue lie side by side.
 */
export const SOAP_FILM: Preset = {
  id: 'soap-film',
  name: 'Soap Film',
  description: 'A real soap film in a frame held nearly flat: it drains through the colours of its thickness, silver to gold, blue and magenta, marbles with the music, goes black from the top, and is drawn again. Two glasses of liquid slosh under it, one below the other.',
  settings: {
    surfactantFlow: 0.6,
    // The frame's film (PLAN 32d) on a dark ground, its colour its thickness
    // in reflection; the faint dye's flow drives its air. Held 30° from
    // flat (32h): hung, its big swirls (32k) sort into bands; at the 12° it
    // was first held at, the thinner film hardly drained and one colour
    // stood over most of the frame. No motor.
    soapFilm: 1,
    soapFilmTilt: 30,
    // 59-50: the film's own lamp at forty times the plate's light (the film
    // drawn ten times brighter, the glasses behind at a quarter), and a
    // thinner film, where the colours are strong (200 nm thinner in 59-50,
    // 300 since 59-50b).
    soapFilmLamp: 40,
    soapFilmThin: 300,
    // 59-50b: a fifth of the push the music had on the film, so its bands
    // last, and the film's own colours in place of the photograph's grade.
    soapFilmStir: 0.2,
    soapFilmColour: 1,
    globalSpeed: 0.03,
    surge: 0.5,
    layerCount: 2,
    /*
      The second glass: liquid of its own under the front one, a filter
      in its light so its shapes read as depth and not as haze (Screen washed
      the pair to white). It was judged with the mixer's back row on Multiply,
      bright 1.4 and colour 1.3; a row is the room's and no look may set it,
      so Filter is that same sum as a Blend Mode. It moves another way, slower: a slow sweep that the
      four-bar LFO swells and rests, seen a little larger.
    */
    backgroundLoop: 0.3,
    cometAngle: 20,
    lfo1Bars: 4,
    blendMode: 'filter',
    gooeyEffect: 0,              // 59-50: at 0.3 it rounded the film's bands into blobs
    rotationSpeed: 0,
    centerGravity: 0.08,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0.0,
    diffusionRate: 0.00009,
    buoyancy: 0.2,
    advection: 0.6,              // the rush has to actually carry the dye
    damping: 0.982,
    heatDecay: 0.99,
    automateRate: 0.2,           // tears often — this is the one preset that wants soap
    platePressure: 0.2,
    glassSmear: 0.35,
    rainDrip: 0.0,
    viscosity: 'thin',
    evaporationRate: 0.004,      // a film that is always thinning is always about to go (0.006 left 78% black, 28i-7)
    airVelocity: 0.05,
    vibrationFrequency: 0.05,
    audioImpact: 0.5,
    turbulenceScale: 0.3,        // some vorticity, so the fronts curl instead of ringing
    turbulenceDetail: 3,
    boundaryContrast: 0.7,       // the rim of a hole is the brightest thing in frame
    saturationBoost: 1.35,
    glossiness: 0.2,
    postBlurRadius: 0,           // 59-50: the film's fringes are a pixel or two wide, and the blur was all of that
    dyeBudget: 0.22,
    edgeRelief: 0.55,
    // The whole glass rocks and the liquid sloshes after it: the movement that won round two.
    plateRock: 1,
    slosh: 1,
    beatSqueeze: 0.5,
    layerScaleVariety: 1,
    hueJourney: 7,
    lightPlay: 0.6,
    lampMotion: 0.2,
    lampHotspot: 0.45,
    iridescence: 0.6,
    thinFilm: 0,
    secondLamp: 0,
    // Steady: a cord here blinks every bead's rim on the beat (59-6, `musiccords` 9).
    beads: 0.28,
    // Soap sheet cords (38v-3): kicks pour soap, level pulls it a little, highs swirl fringes.
    sceneMappings: [
      { source: 'hits', feature: 'kickHit', setting: 'areaPour', liquid: 'soap', depth: 0.45, mode: 'gate', threshold: 0.3, attack: 0.02, release: 0.25, wander: 0.7, role: 'dose', masters: ['audioImpact'] },
      { source: 'bands', feature: 'level', setting: 'surfactantFlow', depth: 0.05 },
      { source: 'bands', feature: 'tonalHigh', setting: 'vorticityConfinement', depth: 0.25 },
    ],
    audioMappings: { velocity: 'mid', density: 'bass', color: 'treble', rotation: 'none' },
  }
};


/**
 * The front glass's own hands, as a multiple of the music's pours. They were
 * two and a half times the dye in pools 1.6 times as wide (the volume and
 * reach the film judged in round three had), and the second glass's pour 6:
 * under the film's own lamp that much dye is a warm fog behind every band, so
 * both glasses pour what the music's hands pour, and the second half of what
 * it did (59-50, the take the owner chose).
 */
const POUR_VOLUME = 1, POUR_SIZE = 1, BACK_VOLUME = 3;

/** After the music's hands are laid (presetsLay.ts): Soap Film's pours made larger, and the second glass's two cords, its own pour on the kick (a Kick Bloom like the front's, so that dial governs both) and its sweep. */
export function finishSoapFilm(looks: Preset[]): void {
  const s = looks.find((p) => p.id === SOAP_FILM.id)?.settings;
  if (!s) return;
  s.sceneMappings = [
    ...(s.sceneMappings ?? []).map((m) => m.setting !== 'areaPour' ? m : {
      ...m, ...(m.volume !== undefined ? { volume: m.volume * POUR_VOLUME } : {}), ...(m.size !== undefined ? { size: m.size * POUR_SIZE } : {}),
    }),
    { source: 'hits', feature: 'kickHit', setting: 'areaPour', depth: 0.6, mode: 'gate', threshold: 0.3, attack: 0.02, release: 0.3, wander: 1, layer: 1, size: 1, volume: BACK_VOLUME, masters: ['audioImpact', 'kickBloom'], role: 'bloom' },
    { source: 'shape', feature: 'lfo1', setting: 'cometSpeed', depth: 0.3, layer: 1 },
  ];
}
