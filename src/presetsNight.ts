import type { Preset } from './presets';
import type { SceneMapping } from './types';
import { PRESS_ATTACK_S } from './lib/musicCords';

/**
 * The Night looks (PLAN section 62): looks for a dark room.
 *
 * What was asked (the owner, 2026-12-27): the looks are bright and fun, and
 * he loves them, but a dark club or a living room at night wants something
 * else. A projector in a dark room is the only lamp there is, so a picture
 * that is mostly lit glass lights the walls and everyone in front of them,
 * and a beat that brightens the whole picture is a strobe. So a night look
 * is mostly black, its light is made in small places, its average level is
 * low and steady (3 to 8% of white, and no more than 2% of white between two
 * frames of a 30 Hz link), and the music draws at one place at a time.
 *
 * In a module of its own beside presets.ts because that file is at the size
 * limit. presetsLay.ts sets them among the house looks after Night Sea.
 *
 * Glow Ink (62-1). Club posters and laboratory dyes under a black light: the
 * lamp is a 365 nm tube the eye barely sees, clear water under it is black,
 * and the dye is what shines (lib/blackLight.ts: rhodamine orange where it is
 * thin and red where it is deep, fluorescein green, a brightener blue). A
 * thin thread shows it best, since a thread holds little dye and glows from
 * all of it, where a pool lights only the skin the ultraviolet reaches. So
 * the drums draw with a needle (lib/needleStroke.ts): the kick a long stroke,
 * the snare a short one two bottles along, each somewhere else and another
 * way, about two seconds from one end to the other, and the beats that fall
 * while it is being drawn lean on it. It was a flick a beat at first and was
 * "very fast" (the owner, 2027-01-02), so there is a thread or two a bar now,
 * each lasts longer, and the dish turns at under half the speed. The voice
 * wanders a dropper between them. A third needle is held down and walked round
 * slowly by the look's own slow wave and not by the music, so with the room
 * quiet there is still one thread being drawn. The swirls are the strokes' own
 * drag and nothing else.
 *
 * What the music does not do here: it never presses the glass (a press moves
 * the whole picture), and it pours no bloom and no swell (each fills the dish
 * with colour, and a full dish is a bright one). Kick Bloom is at 0 so its
 * cord is there to be turned up.
 */
export const GLOW_INK: Preset = {
  id: 'glow-ink',
  name: 'Glow Ink',
  description: 'For a dark room: black water under a black light, and dyes that shine by themselves. The drums draw long thin threads with a needle, slowly and one after another, dipped in orange, green and blue by turns; the voice lets drops fall between them, and they curl, spread and fade.',
  settings: {
    uvLamp: 1,
    globalSpeed: 0.009,
    surge: 0,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.2,
    rotationSpeed: 0,
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0.0,
    lampGround: 0,
    dyeBudget: 0.36,
    bubbles: 0,
    beads: 0,
    diffusionRate: 0.00004,
    buoyancy: 0.1,
    advection: 0.18,
    damping: 0.94,
    heatDecay: 0.995,
    automateRate: 0.03,
    platePressure: 0.2,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    gapThickness: 0,
    // Under one tube a thread is down to a third in 14 s, so about seven strokes shine at once. At 0.11
    // (45 s) they piled up: filmed, the light was still climbing at 18% of white after half a minute.
    uvFade: 0.20,
    postBlurRadius: 0.20,
    bloom: 0.08,
    evaporationRate: 0.0015,
    airVelocity: 0.01,
    vibrationFrequency: 0,
    audioImpact: 0.48,
    kickBloom: 0,
    boundaryContrast: 0,
    saturationBoost: 1,
    dishVignette: 0.3,
    sceneMappings: [],
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  },
};

/**
 * Embers (62-2). Asked for as "a fireplace or candle", with "low frequency
 * lighting changes that tracks the music" (the owner, 2026-12-27). So the lamp
 * is a fire under the dish (lib/fireLamp.ts): it rises and sinks with the song
 * over seconds, as a fire that is fed or left, with its own small flicker on
 * top and no beat in it at all.
 *
 * The dish is black ink with syrup and oil poured in it. Clear liquid would
 * show the fire as a lamp shows through a window, a bright disc with nothing
 * in it; ink with a few warm pours aside is folds and bodies of amber lit from
 * below, brightest over a flame and lost a hand away from it. The heat does
 * the moving. A warm patch pulls less at its surface than the cool round it,
 * so the surface creeps away from the flame and carries the colour with it,
 * and the music, by feeding the fire, stirs the dish without touching it.
 *
 * A snare is a breath on the fire (`areaBlow`): the coal under it wakes, the
 * flames near it lean, the liquid slides off. So the beat is light at one
 * place, somewhere else each time, while the fires dip a little. Nothing
 * presses the glass, as in Glow Ink and for the same reason.
 *
 * It was "very fast" too (the owner, 2027-01-02), so the fires are bonfires
 * now (fireLamp.ts says why size is what slows a fire) and the liquid, which
 * was water, is the syrup it was always said to be (`npm run embersflow`).
 */
export const EMBERS: Preset = {
  id: 'embers',
  name: 'Embers',
  description: 'For a dark room: amber syrup and oil in black water over a low fire. The fire burns up and sinks back with the song over several seconds and flickers a little by itself; its heat slides the liquid about, and each snare hit is a breath that wakes one ember.',
  settings: {
    fireLamp: 1,
    fireFlicker: 1,
    inkWater: 1,
    globalSpeed: 0.008,
    surge: 0,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.4,
    rotationSpeed: 0,
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0.0,
    lampGround: 1,             // clear glass is lit, so what the ink leaves is all that is dark
    dyeBudget: 0.4,
    oilBodies: 1,
    oilTension: 0.6,
    // No Soap Flow. At even a twentieth of it the colours ran together into one soft sheet:
    // 13% light and 58% of the dish lit after eight seconds, against 8% and 39% without. The
    // fire still pushes, on the oil's own surface (gpu/fluid/heat.ts) and by the warm water's lift.
    surfactantFlow: 0,
    bubbles: 0,
    beads: 0,
    diffusionRate: 0.00001,
    buoyancy: 0.4,
    advection: 0.45,
    damping: 0.988,
    heatDecay: 0.99,
    automateRate: 0.05,
    platePressure: 0.2,
    beatSqueeze: 0,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    // Amber syrup, 5.6 times as thick as water. What moves this dish is the snare's breath, and a push
    // is so many millimetres whatever Speed is set to: filmed at two thirds of the speed the liquid went
    // as fast as before (62-2m). The glass stops syrup in half a second where water coasts for three.
    gapThickness: 0.25,
    evaporationRate: 0.002,
    airVelocity: 0.01,
    vibrationFrequency: 0,
    audioImpact: 0.6,
    kickBloom: 0,
    boundaryContrast: 0.55,
    saturationBoost: 1.35,
    bloom: 0.25,
    dishVignette: 0.3,
    sceneMappings: [],
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  },
};

/**
 * Edge Light (62-4). Black drops and bubbles lit from the side, so only their
 * rims show. The lamps stand round the dish and none is under it
 * (lib/edgeLamp.ts): level liquid sends their light past the lens and is
 * black, and a rim bends it in. So what is in the dish is chosen for its rims:
 * clear water, a few bodies of nearly clear oil held round by their own
 * tension, small drops of oil between them and air bubbles. The dye is a
 * trace, enough to tell one oil from another where a rim is seen through it;
 * more would take the lamp's colour out of the light it is there to show.
 *
 * The song turns the lamps, slowly, and shares one amount of light between
 * them. A drum swings a torch once round one rim, the kick's and the snare's
 * each at a place of its own. Under the light the liquid has its hands too:
 * the kick lets go a few bubbles, which are new rims, and the snare is a
 * breath that slides the oil. Nothing presses the glass.
 */
export const EDGE_LIGHT: Preset = {
  id: 'edge-light',
  name: 'Edge Light',
  description: 'For a dark room: oil, drops and air bubbles in black water, lit from the sides so only their rims show, in blue, violet and amber. The lamps walk round the dish with the song, and each kick and snare sends one light once round one rim.',
  settings: {
    edgeLamp: 1.38,
    globalSpeed: 0.024,
    surge: 0,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.18,
    postBlurRadius: 0.08,
    crispEdges: 0.40,
    sharpness: 0,
    meniscus: 0.64,
    edgeRelief: 0.50,
    rotationSpeed: 0.18,       // the lamps stand in the room, so a slow turn walks every rim through all three
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0.0,
    lampGround: 0,
    dyeBudget: 0.34,
    oilBodies: 1,
    oilTension: 0.95,
    filmHold: 0.85,
    surfactantFlow: 0,
    bubbles: 0.4,
    satellites: 0,
    beads: 0.45,
    beadDrops: 0.58,
    plateRock: 0.32,
    slosh: 0.28,
    diffusionRate: 0,
    buoyancy: 0.35,
    advection: 0.78,
    vorticityConfinement: 0.74,
    turbulenceScale: 0.26,
    damping: 0.988,
    heatDecay: 0.99,
    automateRate: 0.10,
    platePressure: 0.2,
    beatSqueeze: 0,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    gapThickness: 0,
    evaporationRate: 0.003,
    airVelocity: 0.01,
    vibrationFrequency: 0,
    audioImpact: 0.6,
    kickBloom: 0,
    boundaryContrast: 0.55,
    saturationBoost: 1.60,
    bloom: 0.30,
    dishVignette: 0.12,
    sceneMappings: [],
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  },
};

/**
 * Night Rings (62-5). The chemical clock with the lamp out and luminol in the
 * gel: light comes only from where bromous acid (the activator) is oxidising
 * luminol, a wave front a few cells wide in blue on black. Chemical Clock's
 * broad red and blue catalyst wash is dimmed away completely at Clock Glow 1.
 *
 * The kick and the snare each drop activator at a place of their own, gated
 * and apart in the frame, so a beat starts a ring without pressing the glass
 * or blooming dye over the dish.
 */
export const NIGHT_RINGS: Preset = {
  id: 'night-rings',
  name: 'Night Rings',
  description: 'For a dark room: the Belousov-Zhabotinsky chemical clock with the lamp out and luminol in the gel. Only thin blue wave fronts shine on black; each kick and snare drops activator at its own place to start a new ring.',
  settings: {
    clockGlow: 1,
    bzReaction: 0.78,
    globalSpeed: 0.02679,
    surge: 0,
    layerCount: 1,
    blendMode: 'screen',
    gooeyEffect: 0.4,
    rotationSpeed: 0,
    centerGravity: 0,
    ledPlatform: false,
    ledMode: 'single',
    ledColor: '#000000',
    ledSpeed: 0.0,
    lampGround: 0,
    dyeBudget: 0.36,
    bubbles: 0,
    beads: 0,
    diffusionRate: 0,
    buoyancy: 0.1,
    advection: 0.18,
    damping: 0.985,
    heatDecay: 0.99,
    automateRate: 0,
    platePressure: 0.2,
    beatSqueeze: 0,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thick',
    gapThickness: 0,
    evaporationRate: 0,
    airVelocity: 0.01,
    vibrationFrequency: 0,
    audioImpact: 0.6,
    kickBloom: 0,
    boundaryContrast: 0,
    saturationBoost: 1,
    dishVignette: 0,
    sceneMappings: [],
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  },
};

/** The night looks, in the order they are listed. */
export const NIGHT_LOOKS: readonly Preset[] = [GLOW_INK, EMBERS, EDGE_LIGHT, NIGHT_RINGS];

/** A night look that is another look's liquid in the dark: Night Rings is Chemical Clock's gel, and a random pick counts the two as one dish (lib/lookPick.ts). */
export const NIGHT_BASE: ReadonlyMap<string, string> = new Map([[NIGHT_RINGS.id, 'chemical-clock']]);

/** Set the night looks among the house looks, after Night Sea (or at the end, if that look is gone). */
export function layNightLooks(looks: Preset[]): void {
  const add = NIGHT_LOOKS.filter(p => !looks.some(q => q.id === p.id));
  const at = looks.findIndex(p => p.id === 'night-sea');
  looks.splice(at < 0 ? looks.length : at + 1, 0, ...add);
}

/** A needle on a drum: `depth` at most 0.5, a full hit's whole stroke; `size` the reach of its hand on the dish, `bottle` the first it dips in. */
const needle = (feature: 'kickHit' | 'snareHit', depth: number, size: number, bottle: number): SceneMapping => ({
  source: 'hits', feature, setting: 'areaNeedle', depth, mode: 'gate', threshold: 0.3, attack: 0, release: 0.1,
  size, bottle, masters: ['audioImpact'], role: 'needle',
});

/** A breath on the snare, as on every look that blows (`npm run airbeat`), eased in as a press is (musicCords.ts PRESS_ATTACK_S), from another side each time (lib/areaBreath.ts). */
const breath = (depth: number, release: number, size: number): SceneMapping => ({
  source: 'hits', feature: 'snareHit', setting: 'areaBlow', depth, mode: 'gate', threshold: 0.3, attack: PRESS_ATTACK_S, release,
  size, masters: ['audioImpact'], role: 'blow',
});

/**
 * Each night look's own hands, laid after the music's cords every look carries
 * (lib/musicCords.ts), which it keeps: the voice's dropper is one of them.
 * The energy's swell pours a third of what it does elsewhere: at its full
 * bottle Glow Ink's drops ran together into a sheet and a third of the dish
 * glowed within three seconds, where a night look is a little light in black.
 *
 * Glow Ink. The two drum needles are the music's hands like the others, with
 * Sound Drive over both. The kick also lets soap spread on the water and the
 * snare turns it, so a drum moves the threads that are already there as well
 * as drawing its own. The last is the hand at rest, a needle carried slowly
 * round the dish by an LFO with no sound in it, so the dish is never empty
 * before the first song or between two. Sound Drive is over it as over every
 * hand: at 0 the plate is left alone, and at this look's 0.6 it draws at 0.3.
 *
 * Embers. One soft breath, on the snare, where every look that blows has
 * its own: at the strength the bright looks blow with, the colour covered half
 * the dish in three seconds. The kick has none, since a Go from here to one of
 * them can hand one breath over and not two (`npm run desk`); it lets the warm
 * liquid rise harder instead, and the snare turns it as it blows.
 * The song itself has no cord here: it feeds the fire
 * (engine/frame/firelight.ts), which has its own two seconds of memory.
 *
 * Edge Light. The same soft breath and turn on the snare and lift on the kick; the
 * kick's bubbles are the air cord every look carries. The drums' light has no
 * cord, as the fire has none: the torches hear the drums themselves
 * (engine/frame/edgelight.ts), with Sound Drive over them.
 */
const NIGHT_HANDS: Record<string, readonly SceneMapping[]> = {
  'glow-ink': [
    needle('kickHit', 0.36, 0.54, 0),
    needle('snareHit', 0.32, 0.45, 2),
    { source: 'hits', feature: 'kickHit', setting: 'surfactantFlow', depth: 0.12, mode: 'gate', threshold: 0.3, attack: 0.06, release: 0.65 },
    { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.22, mode: 'gate', threshold: 0.3, attack: 0.06, release: 0.65 },
    { source: 'shape', feature: 'lfo1', setting: 'areaNeedle', depth: 0.5, size: 0.60, masters: ['audioImpact'], role: 'needle' },
  ],
  embers: [
    breath(0.3, 0.3, 0.5),
    { source: 'hits', feature: 'kickHit', setting: 'buoyancy', depth: 0.25 },
    { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.25 },
  ],
  'edge-light': [
    breath(0.3, 0.3, 0.5),
    { source: 'hits', feature: 'kickHit', setting: 'buoyancy', depth: 0.25 },
    { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.25 },
  ],
  'night-rings': [
    { source: 'hits', feature: 'kickHit', setting: 'areaPour', area: 0, depth: 0.25, mode: 'gate', threshold: 0.35, attack: 0.01, release: 0.25 },
    { source: 'hits', feature: 'snareHit', setting: 'areaPour', area: 1, depth: 0.25, mode: 'gate', threshold: 0.35, attack: 0.01, release: 0.25 },
  ],
};

export function finishNightLooks(looks: Preset[]): void {
  for (const p of looks) {
    const own = NIGHT_HANDS[p.id];
    if (!own) continue;
    p.settings.sceneMappings = [
      ...(p.settings.sceneMappings ?? []).map(m => (m.role === 'swell' ? { ...m, volume: (m.volume ?? 1) / 3 } : m)),
      ...own.map(m => ({ ...m })),
    ];
  }
}
