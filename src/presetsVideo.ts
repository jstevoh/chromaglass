import type { Preset } from './presets';
import type { VisualizerSettings } from './types';
import { stirForDials } from './lib/stir';

/**
 * The video looks (PLAN 59-19): house looks with a camera on the wall
 * (gpu/videoLoop.ts), or put through the old video machines (gpu/videoSignal.ts). 23 of the 359 collected light show films are video
 * feedback and none of our looks was.
 *
 * Each is a finished house look, copied after every other pass as the stacked
 * looks are (presetsStacked.ts), so the liquid, its pours and its music are
 * the house look's and retuning that retunes this; and on top of it the loop.
 * Every table that reads a look by its id reads the house look's entry
 * (VIDEO_BASE).
 *
 * The house looks are ones whose liquid is light on black. The plate covers
 * the loop where it is bright, so the dark between the dyes is where the loop
 * is seen; over a lamp-lit look there is no dark and nothing to see it in.
 *
 * The music never moves the camera. The owner, 2026-10-11: the picture moving
 * with the beat made him feel sick, and a kick on the loop's zoom or turn is
 * every copy in it jumping at once. What the sound plays is what the screen
 * does with the picture: its colour, its peaking, how much is kept.
 */
export const VIDEO_LOOKS: readonly {
  id: string; name: string; description: string; from: string; settings: Partial<VisualizerSettings>;
  /**
   * The house look's cords this look's own stand in for, by what they move: a look carries three fast ones at most
   * (`npm run soundpatch`). Only the house look's own: the music's hands, laid on every look, are never left out.
   */
  without?: readonly string[];
}[] = [
  {
    id: 'howlround',
    name: 'Howlround',
    description: 'A camera films the wall and its picture goes back on it: every arm of the dye trails a spiral of its own copies, smaller and further round the colour wheel each time. The bass turns the colours.',
    from: 'galaxy',
    settings: {
      feedback: 1, rockDepth: 0, feedbackZoom: 0.9, feedbackTurn: 9, feedbackDelay: 0.08, feedbackGain: 1.03, feedbackHue: 7, feedbackKey: 0.75,
      sceneMappings: [{ source: 'bands', feature: 'bass', setting: 'feedbackHue', depth: 0.12 }],
    },
    /*
      Galaxy's palm on the clap (presetsBeat.ts `CLAP_PRESS`, PLAN 59-38) would be this look's fourth
      fast cord, and the bass on the screen's colour is the one it was made for. So the palm is the
      one left out, and Howlround answers the music as it did when it was filmed for the rating
      rounds. Whether a loop wants the palm (every copy down the spiral shows the push again, a
      twelfth of a second later each) is for a film to say, not for a look to inherit.
    */
    without: ['areaPress'],
  },
  {
    id: 'screen-maze',
    name: 'Screen Maze',
    description: 'The camera a little out of focus and the screen a little too sharp: the loop grows a maze of its own, glowing as a tube glows, out of whatever the liquid leaves in it, and the liquid ploughs through. A kick sharpens the screen.',
    from: 'neon-coral-reef',
    settings: {
      // The camera hardly moves, and what it does is zoom. A tube that lags (LOOP_LAG, PLAN 59-19h) blends each
      // picture with the one before it, so whatever the camera carries along is smeared along the way it is
      // carried, and a maze's lines across that way are rubbed out: with the camera this look first had (zoom
      // 1.012 a trip, turned 0.7°) the app's film of it was stripes streaming out of the middle and no maze at
      // all. Measured over forty dots, as how far the lines in a patch all run one way (0 every way, 1 one way,
      // `npm run videoloop`): 0.19 with the camera still, 0.75 with that one, 0.34 with this (at the gain and
      // key the look had then; 0.29 at today's). Turning combs it
      // more than zooming does, which stretches the maze and has it grow new lines: 0.43 turned 0.25° and not
      // zoomed, with an eighth of the wall bare, 0.33 zoomed 1.005 and not turned. Past zoom 1.007 it leaves the
      // wall faster than it grows back. The turn is a tenth of a degree, a fifth of a step of its dial, and is
      // what keeps the maze slowly wheeling: touch Loop Turn and the look is the way back to it.
      // The screen's gain is at the top of its dial, and that is what makes it a maze over a liquid. The camera
      // has an automatic gain: past a mean of 0.34 of white over the whole wall it closes down, on all of the
      // wall at once (wgsl/videoLoop.ts), and the liquid keyed into the loop is metered with the loop. Over this
      // look the liquid alone, keyed at 0.65, is 0.16 to 0.39 (eight frames of Neon Coral Reef's app film), so
      // the camera was closed down before the maze had grown at all, and at a gain of 1.05 what a loop keeps
      // then is spots and short pieces: the app's film of 2026-12-24 was dots and dashes, the black parts empty
      // until 11 s. With the liquid taken off the wall, or the camera's gain held open, the same dials made a
      // maze. Over those frames at the app's 720 lines, read where the loop shows at 4, 8 and 12 s: 59, 50 and
      // 68% of the light in pieces three stripes long with 14, 25 and 8% in spots; at this gain and key 86, 92
      // and 96% with 2, 1 and 1%, and lines in 98% of the blocks where the loop shows at 2 s.
      // The key is back at 0.75, where it was before the tube lagged. At 0.65 more of the liquid was let in to
      // start the maze everywhere, which the gain now does, and what it let in was all the camera allows
      // (0.08 to 0.23 at 0.75). The colour knob is up, since a line now stays where it grew and its age is all
      // that colours it (1° a trip, the wheel round in 12 s: the maze runs through the rainbow from the liquid
      // outwards; at 0.6° most of it stayed the liquid's red).
      feedback: 1, rockDepth: 0, feedbackZoom: 1.005, feedbackTurn: 0.1, feedbackDelay: 0.033, feedbackGain: 1.5, feedbackPeaking: 1.2,
      feedbackContrast: 0.3, feedbackFocus: 4, feedbackHue: 1, feedbackKey: 0.75,
      // Seen on the tube the camera films, or the maze's edges are drawn with a pen: a set's bandwidth, its lines and the colour running off them.
      tape: 1, tapeTear: 0, tapeSmear: 0.8, tapeSnow: 0.2, tapeLines: 0.6,
      sceneMappings: [{ source: 'hits', feature: 'kickHit', setting: 'feedbackPeaking', depth: 0.2 }],
    },
  },
  {
    id: 'mirror-loop',
    name: 'Mirror Loop',
    description: 'A half-silvered glass in front of the camera folds a mirrored view into every trip: each drop of dye becomes six, then thirty-six, down to a snowflake in the middle. The bass turns the colours.',
    from: 'neon-coral-reef',
    settings: {
      feedback: 1, rockDepth: 0, feedbackZoom: 0.78, feedbackTurn: 60, feedbackDelay: 0.13, feedbackGain: 1.05, feedbackContrast: 0.2, feedbackHue: 25,
      feedbackKey: 0.6, feedbackGlass: 0.5, feedbackShiftX: 0.1,
      // The screen the camera films is seen smaller on every trip (zoom 0.78), so with a hard edge the look's films
      // showed the screen itself, copy inside copy: straight top, left and bottom edges, corners and slanted sides
      // among the folded dye (59-19i). Loop Edge lets the filmed screen fall away round and soft, as a tube's
      // picture does toward its rim. At 0.6 the Mac app's film of the look has no straight edge left and its
      // inner copies, colour and liquid are as they were; the cost, read off the same frames with and without, is
      // a picture 9% darker on average (117 to 107 of 255) and fainter outer copies. At 1 the cloud run over the
      // house look's film kept less of the loop's light for no further gain in the edges, so 0.6 it is.
      feedbackEdge: 0.6,
      sceneMappings: [{ source: 'bands', feature: 'bass', setting: 'feedbackHue', depth: 0.12 }],
    },
  },
  {
    id: 'worn-tape',
    name: 'Worn Tape',
    description: 'Acid Trip off a cassette that has been played too often: the colours run, the top of the picture leans, a band of lost tracking crawls through it. The bass makes the colours run further.',
    from: 'acid-trip',
    settings: {
      tape: 1, tapeTear: 0.45, tapeSmear: 0.7, tapeSnow: 0.3, tapeLines: 0.45,
      sceneMappings: [{ source: 'bands', feature: 'bass', setting: 'tapeSmear', depth: 0.3 }],
    },
    without: ['hueJourney'],
  },
  {
    id: 'scan-relief',
    name: 'Scan Relief',
    description: 'The beam of a television set lifted by the light it draws: the liquid stands up as a landscape of glowing lines. The music plays the liquid and never the beam, which would shake the whole wall.',
    from: 'galaxy',
    settings: {
      // Relief Smooth at the top of its dial: each of a line's 320 segments was lifted by one point sample of the
      // liquid, and where Galaxy is fine-grained that drew a zigzag, a tooth a segment (59-19i). In the Mac app's
      // films the zigzag is gone at 1 and the lines still follow the liquid's shapes, with sharp peaks a little
      // rounder; at a half a few small kinks were left, so the look takes the whole of it.
      raster: 1, rasterLines: 96, rasterHeight: 0.18, rasterSmooth: 1,
    },
    /*
      Galaxy's palm on the clap is left out here as it is in Howlround, for the one reason that
      holds for any look: a look takes the palm where its own film shows the clap and the look is
      still itself, and Scan Relief has no such film yet. It was rated without it (round five, a
      wow, and picked for the gallery, before Relief Smooth), and its beam is lifted by the light it draws, so what a
      push of a pixel in the liquid does to its lines cannot be read off Galaxy's film.
    */
    without: ['areaPress'],
  },
  {
    id: 'false-colour',
    name: 'False Colour',
    description: 'A video synthesizer throws the dye\'s colours away and paints each depth of it a colour of its own, from night blue through magenta to flame. The bass turns the wheel.',
    from: 'neon-coral-reef',
    settings: {
      colorizer: 1, colorizerBands: 8, colorizerTurn: 0,
      // On the set the synthesizer was watched on, as Screen Maze's.
      tape: 0.6, tapeTear: 0, tapeSmear: 0.35, tapeSnow: 0.15, tapeLines: 0.5,
      // Smooth attack/release keeps quantized colouriser bands gliding cleanly instead of strobing on sharp bass transients.
      sceneMappings: [{ source: 'bands', feature: 'bass', setting: 'colorizerTurn', depth: 0.055 }],
    },
  },
  {
    id: 'broken-signal',
    name: 'Broken Signal',
    description: 'A clean plate on an old set with a bad aerial: on every kick stretches of the picture lean away in a curve, ghosted, their colours running, and between kicks it nearly holds.',
    from: 'splodascope',
    settings: {
      // A clean plate: the Splodascope's few bubbles are its own (`npm run lookair` names the looks made for air).
      bubbles: 0,
      filmHold: 0.32, oilTension: 0.62, advection: 0.72, vorticityConfinement: 0.68, turbulenceScale: 0.36,
      plateRock: 0.42, slosh: 0.38, globalSpeed: 0.026, surge: 0.62,
      crispEdges: 0.75, meniscus: 0.45, edgeRelief: 0.32, saturationBoost: 1.25,
      glitch: 0.05, tape: 0.48, tapeTear: 0.18, tapeSmear: 0.55, tapeSnow: 0.12, tapeLines: 0.32,
      sceneMappings: [{ source: 'hits', feature: 'kickHit', setting: 'glitch', depth: 0.24, attack: 0.07, release: 0.48 }],
    },
    without: ['vorticityConfinement'],
  },
];

/** A video look's house look, the one every per-look table reads for it. */
export const VIDEO_BASE: ReadonlyMap<string, string> = new Map(VIDEO_LOOKS.map(v => [v.id, v.from]));

/**
 * Lay the video looks, each over its finished house look, that look's cords
 * kept and the loop's added. All but the glass's slide: that cord is what the
 * older looks kept of a constant slide they were built around, and a new look's
 * glass moves when someone moves it (`npm run glassstill`). And an air stone,
 * on a look whose own Bubbles is put to nothing: Broken Signal is a clean plate
 * made from Splodascope, and would have had a stream of them on its hats (57-25).
 */
export function layVideoLooks(looks: Preset[]): void {
  for (const v of VIDEO_LOOKS) {
    const from = looks.find(p => p.id === v.from);
    if (!from) continue;
    const settings = { ...from.settings, ...v.settings };
    const kept = (from.settings.sceneMappings ?? []).filter(m => m.setting !== 'glassSmear' && !(m.role === 'stone' && v.settings.bubbles === 0) && !(!m.role && v.without?.includes(m.setting)));
    looks.push({
      id: v.id, name: v.name, description: v.description,
      // The house look's stir cord, at the depth this look's own Turbulence and Sound Drive call for (lib/stir.ts `stirForDials`).
      settings: { ...settings, sceneMappings: [...stirForDials(kept, settings), ...(v.settings.sceneMappings ?? [])] },
    });
  }
}
