import type { Preset } from './presets';
import type { SceneMapping } from './types';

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
 * way, and the voice wanders a dropper between them. A third needle is held
 * down and walked round slowly by the look's own slow wave and not by the
 * music, so with the room quiet there is still one thread being drawn. The swirls are the strokes' own drag and nothing else.
 *
 * What the music does not do here: it never presses the glass (a press moves
 * the whole picture), and it pours no bloom and no swell (each fills the dish
 * with colour, and a full dish is a bright one). Kick Bloom is at 0 so its
 * cord is there to be turned up.
 */
export const GLOW_INK: Preset = {
  id: 'glow-ink',
  name: 'Glow Ink',
  description: 'For a dark room: black water under a black light, and dyes that shine by themselves. Each kick draws one long thin thread with a needle, each snare a short one, dipped in orange, green and blue by turns; the voice lets drops fall between them, and they curl, spread and fade.',
  settings: {
    uvLamp: 1,
    globalSpeed: 0.01321,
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
    dyeBudget: 0.12,
    bubbles: 0,
    beads: 0,
    diffusionRate: 0.00002,
    buoyancy: 0.1,
    advection: 0.4,
    damping: 0.99,
    heatDecay: 0.995,
    automateRate: 0.03,
    platePressure: 0.2,
    glassSmear: 0,
    rainDrip: 0,
    viscosity: 'thin',
    gapThickness: 0,
    // A thread is down to a third in about four seconds: a phrase of the music
    // is on the dish and no more, so an hour of it is as dark as the first bar.
    uvFade: 0.35,
    evaporationRate: 0.0015,
    airVelocity: 0.01,
    vibrationFrequency: 0,
    audioImpact: 0.6,
    kickBloom: 0,
    boundaryContrast: 0,
    saturationBoost: 1,
    dishVignette: 0.3,
    sceneMappings: [],
    audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
  },
};

/** The night looks, in the order they are listed. */
export const NIGHT_LOOKS: readonly Preset[] = [GLOW_INK];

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

/**
 * Glow Ink's own hands, laid after the music's cords every look carries
 * (lib/musicCords.ts), which it keeps: the voice's dropper is one of them.
 * The energy's swell pours a third of what it does elsewhere: at its full
 * bottle the drops ran together into a sheet and a third of the dish glowed
 * within three seconds, where this look is threads in black.
 *
 * The two drum needles are the music's hands like the others, with Sound
 * Drive over both. The kick also lets soap spread on the water and the snare
 * turns it, so a drum moves the threads that are already there as well as
 * drawing its own. The last is the hand at rest, a needle carried slowly round
 * the dish by an LFO with no sound in it, so the dish is never empty before
 * the first song or between two. Sound Drive is over it as over every hand:
 * at 0 the plate is left alone, and at this look's 0.6 it draws at 0.3.
 */
export function finishNightLooks(looks: Preset[]): void {
  const p = looks.find(q => q.id === GLOW_INK.id);
  if (!p) return;
  p.settings.sceneMappings = [
    ...(p.settings.sceneMappings ?? []).map(m => (m.role === 'swell' ? { ...m, volume: (m.volume ?? 1) / 3 } : m)),
    needle('kickHit', 0.5, 0.8, 0),
    needle('snareHit', 0.4, 0.5, 2),
    { source: 'hits', feature: 'kickHit', setting: 'surfactantFlow', depth: 0.25 },
    { source: 'hits', feature: 'snareHit', setting: 'vorticityConfinement', depth: 0.25 },
    { source: 'shape', feature: 'lfo1', setting: 'areaNeedle', depth: 0.5, size: 0.75, masters: ['audioImpact'], role: 'needle' },
  ];
}
