import type { Preset } from './presets';
import type { VisualizerSettings } from './types';
import { stirForDials } from './lib/stir';

/**
 * Looks for the kinds of visual a real light show has and our list was thin on
 * (PLAN 59-18, 59-16; the kinds are the table in docs/amazing.md).
 *
 * What was asked (the owner, 2026-12-23): sort the collected shows and our own
 * looks into kinds, and have a look for every kind, because the aim is the
 * building blocks for different visuals that fit different music and rooms and
 * not one winner climbed for ever. Sorting 359 collected films found kinds the
 * app can already draw and no look asks for: the mirror rig works over any
 * liquid and one look in fifty turned it on; the lumia is a whole projector of
 * its own and only Soapy Mess lit it, behind a soap film.
 *
 * So nothing here is a new effect. Each look is a house look's dish, copied
 * once every other pass has laid it (its cords, its pace and its Light are the
 * house look's, and retuning Clock Glass retunes its mandala), with the one
 * machine put in front of it or behind it, as the moiré pack's looks are. The
 * plate itself (dyes, pours, areas, liquids, the seed) is the house look's
 * too, read under this look's id through `KIND_BASE`, as the stacked looks'
 * is through `STACK_BASE`.
 *
 * The mirrors, what was chosen and why:
 *
 *   - Never in time with the music. Frame Sway stays 0 (the owner,
 *     2026-10-11: a frame moving on the beat is nauseating). The music plays
 *     the liquid, and the mirror makes one press into eight, which is the
 *     whole charm of a real one: the hand is seen everywhere at once.
 *   - The rig turns once in a minute and a half to three minutes, two of the
 *     four backwards, so two of them in one set do not read as one wheel.
 *   - The pool under them stays level (Rock Depth 0, PLAN 57-30f): every arm
 *     is the same side of the dish, so one side deepening with the rock would
 *     be the whole mandala dimming on the beat.
 *   - Zoom near 1, not the 0.6 to 0.7 first tried. Stills of the real solver
 *     and plate shader (2026-12-23): at 0.6 only the middle of the dish feeds
 *     the wedge, and Clock Glass, Milk Marbling and Lava Pop each came out as
 *     one star or one ring with nothing round it. From 0.9 there are two or
 *     three rings of different shapes, which is what reads as a mandala.
 *   - Four liquids that differ in kind: black against fire (ferrofluid), packed
 *     drops, flat cells, soft lace. Milk Marbling was tried and dropped: its
 *     white spots became thick white spokes, a blown-out snowflake.
 */
export const KIND_LOOKS: readonly {
  id: string; name: string; description: string; from: string; settings: Partial<VisualizerSettings>;
  /** The music presses this one and pours nothing on it (presetsBeat.ts finishKindLooks). */
  still?: boolean;
  /** The house look's own cords this one does without, by what they move. The music's hands are never left out (as presetsVideo.ts). */
  without?: readonly string[];
}[] = [
  {
    id: 'iron-mandala',
    name: 'Iron Mandala',
    description: 'Ferro Paint through a six-way mirror: black magnetic liquid and hot paint folded into a stained-glass star whose lead lines crawl. Each kick is felt in all six arms at once.',
    from: 'ferro-paint',
    settings: { kaleidoscope: 6, rockDepth: 0, kaleidoSpin: 0.01, kaleidoZoom: 0.9, dishVignette: 0 },
  },
  {
    id: 'bead-mandala',
    name: 'Bead Mandala',
    description: 'Splodascope through an eight-way mirror: packed oil drops become the rings of a rose window, red in blue in gold, and every drop that slides past another slides eight times over.',
    from: 'splodascope',
    settings: { kaleidoscope: 8, rockDepth: 0, kaleidoSpin: -0.008, kaleidoZoom: 1, dishVignette: 0 },
    still: true,
  },
  {
    id: 'pop-mandala',
    name: 'Pop Mandala',
    description: 'Lava Pop through a six-way mirror: flat round cells of orange and blue oil in magenta water, dealt out like a poster and pressed together on the kick.',
    from: 'classic',
    settings: { kaleidoscope: 6, rockDepth: 0, kaleidoSpin: 0.012, kaleidoZoom: 1.1 },
    still: true,
  },
  {
    id: 'lace-mandala',
    name: 'Lace Mandala',
    description: 'An eight-way mirror over amber-coral filigree lace tearing open across ultramarine, magenta, teal, gold and cyan pools.',
    from: 'saffron-lace',
    settings: {
      kaleidoscope: 8, rockDepth: 0, kaleidoSpin: -0.015, kaleidoZoom: 1.05, dishVignette: 0,
      clearFilm: 0.34, clearFilmDye: 0.30, clearFilmDyeColor: '#fb923c',
      automateRate: 0.10, hueJourney: 4, dyeBudget: 0.85,
      saturationBoost: 1.55, lampGround: 0.85, exposure: 0.0, crispEdges: 0.55, boundaryContrast: 0.58, postBlurRadius: 0.03,
    },
    still: true,
    /*
      Saffron Lace's own palm on the kick (presetsBeat.ts, PLAN 59-38c) is left out. This look's
      music press is already a palm on the kick in the same area (finishKindLooks), which here lies
      under the mirror's middle (plateAreas.ts, 59-47), so the two would push 0.6 and 0.5
      together, and the mirror shows one push eight times over. A look takes a
      palm where its own film shows it, and there is no film of this one with it.
    */
    without: ['areaPress'],
  },
  {
    /*
      Loose bubbles (59-18): 7 of the collected films are bubbles, and ours
      were a packed foam (Foam Light). Trapped air is off in every look but
      the clock-glass ones since 2026-11-27 ("too many bubbles in the looks");
      this is the look made of it, asked for on 2026-12-23, so it is the one
      place Bubbles is at the top. Oil & Water's dish, whose own air is 0.2:
      the big pockets are lenses that show the colours behind them upside
      down, and Satellites are the small beads of air round them. Tipped a
      little under half way, so air, the lightest thing in the dish, climbs.
      Sea colours of its own (presetPlate.ts): over Oil & Water's amber the
      small bubbles read as dirt, over pale teal as fizz.
      Melody Walk is off: it drops dye along a line drawn for Oil & Water's own
      dish, and a trail of drops is one more thing between the eye and the air.
    */
    id: 'fizz',
    name: 'Fizz',
    description: 'Air loose in a tipped dish of sea-coloured oil and water: big pockets climb and bend the colours behind them, small beads of air stream round them, and a kick traps some more.',
    from: 'oil-and-water',
    settings: { bubbles: 1, satellites: 0.35, plateUpright: 0.4, dishVignette: 0, melodyWalk: 0 },
  },
];

/**
 * Drifting Light: the lumia on its own (PLAN 59-18), 33 of the 359 collected
 * films being soft light with nothing in it, after Thomas Wilfred's.
 *
 * There was a look called Lumia. It was retired on the Mac film of 2026-11-11
 * (PLAN 28i-5) as "a muddy teal fog under a red disc, its three veils rarely
 * reading as pools": the light came through three areas of dye, and the dye
 * was the mud. So this one is the light first and the dish second. The glass
 * is black and bare: no dye laid (plainSeed; two wide faint veils were tried
 * first and drew as a grey disc in front of the light) and no hand of the
 * music's that pours (Sound Drive 0, Kick Bloom 0). A hand can still drop
 * colour on it, and the light shines round it.
 *
 * The light itself is off bent metal since PLAN 59-36 (lib/lumia.ts): until then
 * the row was drawn, bands cut from a noise field, and the owner wants physical
 * objects only (2026-12-23).
 *
 * The lumia's own
 * Brightness and Contrast stay where the room has them: they are the Mixer's,
 * and a look says nothing about the room (`npm run desk`).
 *
 * It is the quiet end of the list, for slow music, a gallery, a room where
 * people sit down. The music does not beat in it: the mids bring the light
 * up the last tenth, and the low notes lean on the glass, which moves whatever
 * a hand has dropped there.
 */
export const DRIFTING_LIGHT: Preset = {
  id: 'drifting-light',
  name: 'Drifting Light',
  description: 'Coloured lamplight thrown off slowly turning bent metal, its folds crossing in the dark, with no beat and nothing on the glass: slow music, a gallery, the end of the night.',
  settings: {
    lumia: 0.9,
    /*
      Three times the metal's own pace (PLAN 59-48). The owner in round five: "It doesn't change
      much", and it "needs to be a little more dynamic and have a little more drift". At the
      metal's own pace a 20 s film is one arrangement of folds, slid a little (63% of the light
      moved from the frame at 2 s by 17 s); at three times it is a new arrangement by about 12 s
      (88%), and at five by 8 s, which hurries. The owner picked three on films of 1, 2, 3 and 5
      in the Mac app (2026-12-25, the round's quiet song).
    */
    lumiaSpeed: 4,
    exposure: 0,
    globalSpeed: 0.008,
    surge: 0.2,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.4,
    rotationSpeed: 0,
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0,
    lampGround: 0,
    dyeBudget: 0.1,
    bubbles: 0,
    beads: 0,
    diffusionRate: 0.0002,
    buoyancy: 0.1,
    advection: 0.4,
    damping: 0.99,
    heatDecay: 0.995,
    automateRate: 0,
    platePressure: 0.2,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thin',
    evaporationRate: 0.002,
    airVelocity: 0.02,
    vibrationFrequency: 0,
    audioImpact: 0,
    kickBloom: 0,
    hueJourney: 2,
    boundaryContrast: 0.1,
    saturationBoost: 1.65,
    transmission: 0.4,
    dishVignette: 0,
    sceneMappings: [
      { source: 'bands', feature: 'tonalMid', setting: 'lumia', depth: 0.1 },
      { source: 'bands', feature: 'tonalLow', setting: 'platePressure', depth: 0.25 },
    ],
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  },
};

/**
 * Spark Field: sparks as real points (PLAN 59-18). The two looks we had for
 * stars, Stardust Collapse and Galaxy, are sprays of dye, and dye is a cloud:
 * beside the collected films they read as liquid. A point of light in a dish
 * is glitter under a raking lamp (lib/glint.ts), a flake that flashes as the
 * flow turns it, and no look had ever turned Glitter on over clear black glass.
 *
 * So: every flake the dish holds, the side lamp up and amber, the lens stopped
 * down so the brightest are stars and not discs, no dye, and a trace of the
 * lumia behind them for depth. The liquid is water (Thickness 0, the thinnest
 * the gap takes), because a flake only flashes when the flow turns it, and
 * flow in a thin gap goes as one over the viscosity.
 *
 * The music moves the water and so the sparks: the kick presses the whole
 * glass and they rush out from under it and back, the snare curls them, and
 * the hats lift the lamp they catch.
 */
export const SPARK_FIELD: Preset = {
  id: 'spark-field',
  name: 'Spark Field',
  description: 'Thousands of gold sparks in black water with a faint violet light far behind them: each flashes as the flow turns it, and the whole field rushes out and back when the kick presses the glass.',
  settings: {
    ...DRIFTING_LIGHT.settings,
    lumia: 0.4,
    glitter: 1,
    sideLight: 0.95,
    sideLightHue: 38,
    lensStop: 4,
    bloom: 0.65,
    exposure: 0,
    gapThickness: 0,
    globalSpeed: 0.024,
    surge: 0.55,
    audioImpact: 0,
    turbulenceScale: 0.22,
    vorticityConfinement: 0.45,
    rotationSpeed: 0.18,
    advection: 0.75,
    particleTracers: 0.62,
    tracerShimmer: 0.85,
    beatSqueeze: 1,
    kickGlass: true,
    platePressure: 0.4,
    hueJourney: 0,
    sceneMappings: [
      { source: 'hits', feature: 'kickHit', setting: 'platePressure', depth: 0.3, attack: 0.03, release: 0.22 },
      { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.32, attack: 0.03, release: 0.22 },
      { source: 'hits', feature: 'hatsHit', setting: 'sideLight', depth: 0.25, attack: 0.04, release: 0.32 },
    ],
  },
};

/** Set the two looks of light on bare glass among the house looks, after Night Sea, before the music's cords are laid on every look. */
export function layLightOnGlass(looks: Preset[]): void {
  for (const look of [SPARK_FIELD, DRIFTING_LIGHT]) {
    if (looks.some(p => p.id === look.id)) continue;
    const at = looks.findIndex(p => p.id === 'night-sea');
    looks.splice(at < 0 ? looks.length : at + 1, 0, look);
  }
}

/** A kind look's house look, the one every per-look table reads for it. */
export const KIND_BASE: ReadonlyMap<string, string> = new Map(KIND_LOOKS.map(k => [k.id, k.from]));

/** Lay the kind looks, each after its house look, from that look as laid. */
export function layKindLooks(looks: Preset[]): void {
  for (const k of KIND_LOOKS) {
    if (looks.some(p => p.id === k.id)) continue;
    const at = looks.findIndex(p => p.id === k.from);
    if (at < 0) continue;
    const from = looks[at];
    const settings = k.without
      ? { ...from.settings, ...k.settings, sceneMappings: (from.settings.sceneMappings ?? []).filter(m => m.role || !k.without?.includes(m.setting)) }
      : { ...from.settings, ...k.settings };
    // The house look's stir cord was sized for the house look's dials; a kind that names its own Turbulence or Sound Drive owes its own depth (lib/stir.ts `stirForDials`, PLAN 50l-4g).
    looks.splice(at + 1, 0, {
      id: k.id, name: k.name, description: k.description,
      ...(from.pack ? { pack: from.pack } : {}),
      settings: { ...settings, sceneMappings: stirForDials(settings.sceneMappings, settings) },
    });
  }
}
