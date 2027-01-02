/**
 * Changing the look without cutting the audience to black.
 *
 * `applyPreset` clears every layer and reseeds. That is the right thing when
 * you are *building* a look: you want the new preset on clean glass, not on
 * whatever the last one left behind. It is the wrong thing at 11pm with the
 * plate on a wall behind you, because the clear is a hard cut through
 * near-black in front of a room.
 *
 * The non-destructive path already existed — `adoptPreset` takes on the new
 * preset's dyes, injection styles and liquids and leaves the plate alone, and
 * the sequencer has used it to change stage all along. What was missing is the
 * settings: adopting alone snaps all eighty of them at once, so the dye
 * survives but the look still jumps.
 *
 * This is the missing half. Two settings objects and a number from 0 to 1,
 * and no state of its own, so `npm run desk` can drive a whole fade and check
 * what came out rather than watching a plate and forming an impression.
 *
 * ## What cannot be faded
 *
 * A number can be halfway. A blend mode cannot: there is no state between
 * `screen` and `multiply`, and nothing this module can do will invent one.
 * Booleans and strings therefore switch at a single point rather than
 * travelling, and the point is the middle of the fade —
 * where every number is already half-way to somewhere else, so the switch has
 * the least settled picture to disturb. Switching at the start pops before
 * anything has moved; switching at the end pops once the eye has settled.
 */

import { DEFAULT_SETTINGS, type AudioMappings, type SceneMapping, type VisualizerSettings } from '../types';
import { cleanPlace } from './areaCords.ts';
import { PIN_RANGE } from './deskPins';
import { blendGels } from './cutGels.ts';
import { blendSlit } from './slitScan.ts';
import { MIX_KEYS, MIX_FADE_KEYS } from './mixer';
import { keepWall } from './projectorBank';
import { physicsLensOn } from './physicsLens.ts';
import { migrateLegacyScale, plateScaleOf } from './plateScale.ts';

/**
 * What belongs to the room rather than to a look.
 *
 * A look is everything about how the plate looks and moves, and how the music,
 * the room and the film drive it. What the room *is* stays put when the look
 * changes: the microphone's calibration and latency, whether a new song changes
 * the look at all, the house dimmer, the logo, the film that is loaded and how
 * it is keyed, how the room camera's picture is read, and the grid this machine
 * can hold. A look that set any of these would carry it on into every look after
 * it, which is the thing this file exists to stop.
 */
export const RIG_KEYS: ReadonlySet<keyof VisualizerSettings> = new Set<keyof VisualizerSettings>([
  'sensitivity', 'bassBoost', 'autoCalibrate', 'beatPrediction', 'beatLead', 'inputDelay', 'onNewSong',
  // Shuffle is how the show is run (lib/shuffle.ts): a look that carried it would switch it on or off for every look after.
  'lookShuffle', 'lookShuffleEvery',
  'dimmer', 'stageMode',
  // When a Go lands (PLAN 10-go, lib/goOnMusic.ts): how the operator plays
  // the room, like the fade's length. A look that carried it would make the
  // next Go wait for a bar nobody asked it to.
  'goOn',
  // Desk brightness belongs to the performer's room/rig, never overwritten by a look.
  'deskBrightness',
  // The set's shape, not a look's: a pad laying a new look mid-set must not
  // flatten the scenes the sequence is playing.
  'pacing', 'songFollow',
  // How near the nearest person sits (lib/viewers.ts): the room's, measured
  // once when the chairs are out; a look that carried it would soften or
  // sharpen every look after it.
  'closestViewers',
  // How dark the room is (lib/nightLamp.ts): on for the evening, whatever look comes next.
  'night',
  'markMix', 'markX', 'markY', 'markScale',
  // The song's title, as ink (PLAN 37x-10) or the corner caption (37x-10j): the show's, like the logo; no look sets it.
  'inkTitle', 'inkTitleColor', 'inkTitleSize', 'inkTitleY', 'inkTitleSweep',
  // The logo melted at the start of a film (PLAN 37x-11): the show's too.
  'logoMelt',
  // The Logo Reveal's hold (PLAN 37x-12): the show's, like the logo it reveals.
  'logoRevealBeats', 'logoRevealKeep',
  // The photosensitivity warning at a show's start (PLAN 14r-7): the show's, and a look that switched it off would take it off every show after.
  'showWarning',
  // Keep full (PLAN 18a-22): the operator's hand on the dropper, left running, not a look's.
  'keepFull',
  // The projector bank (PLAN 51a): the operator's hands on the lamps, shutters and crossfade.
  'projLampA', 'projLampB', 'projShutterA', 'projShutterB', 'projCross', 'projFocusA', 'projFocusB', 'projRack', 'projDeck',
  'filmMix', 'filmKey',
  // How the video is framed for this wall (PLAN 14ag): the operator's, as the logo's place is.
  'filmZoom', 'filmX', 'filmY',
  // Whether the video is the LED ring (PLAN 14ag-9): where the operator put it, as the mixer's order is.
  'filmRing',
  // The mixer (lib/mixer.ts) is the operator's desk, like the logo and the
  // film's own mix: the order of the stack and each source's grade stay put
  // when the look changes, or a look would reset a film graded for this room.
  ...MIX_KEYS,
  'sceneDeadzone', 'sceneSmooth', 'scenePeople', 'sceneMirror',
  'simResolution',
  // The magnet in the performer's hand, as the tool's Amount is (kept in the
  // browser, lib/toolAmount.ts): a look change must not swap the magnet they
  // are holding for another size.
  'magnetSize',
]);

/**
 * Every look setting, at the value a look gets when it does not mention it.
 *
 * A look is complete: it never inherits from the look before it. Looks used
 * to be written as a handful of changes over whatever was already on the
 * plate, so a look's lacing, dye budget, exposure, Lumia or bubbles were
 * whatever the last look had left there, and the same look came out
 * differently depending on what had been played before it. (The app now opens
 * on a random look, which made that visible: Acid Trip after Lumia ran its
 * plate nearly dry and drew a bare LED wheel.)
 *
 * So every look setting has a value here, the app's defaults, with the
 * framing, beads, cells and fingering off. The macro camera, the Fillmore's
 * projectors and its beads should only appear when a look asks for them. A look
 * lists what it wants different from this, and everything it does not list is
 * this, whatever came before. A fade still travels from where the plate is to
 * the complete look; it is the destination that no longer depends on the
 * route.
 */
export const LOOK_BASE: Readonly<Partial<VisualizerSettings>> = (() => {
  const base: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    if (!RIG_KEYS.has(key as keyof VisualizerSettings)) base[key] = value;
  }
  Object.assign(base, {
    plateScale: 'regular',
    macroMode: false,
    macroZoom: 1,
    renderStyle: 'show',
    camera: 0,
    dishSpread: 0,
    beads: 0,
    cells: 0,
    fingering: 0,
  });
  return base as Partial<VisualizerSettings>;
})();

/**
 * A look, complete: every look setting, from the look where it says and from
 * the base where it does not. Anything the look says about the room is left
 * out, so the room stays as it is.
 */
export function lookOf(look: Partial<VisualizerSettings>): Partial<VisualizerSettings> {
  // The base's tables (the sound mappings, the patches) are copied, so a look
  // that is edited in place cannot write through into every look after it.
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(LOOK_BASE)) {
    out[key] = typeof value === 'object' && value !== null ? structuredClone(value) : value;
  }
  for (const [key, value] of Object.entries(look)) {
    if (!RIG_KEYS.has(key as keyof VisualizerSettings)) out[key] = value;
  }
  if (look.plateScale !== undefined || look.macroZoom !== undefined) {
    Object.assign(out, migrateLegacyScale(look));
  }
  return out as Partial<VisualizerSettings>;
}

/**
 * A step of a look change laid over the settings as they are now: the look's
 * part from the step, the room's (RIG_KEYS) as it is. A look fade's `from`
 * and `to` both carry the room as it was when the fade began, and a step laid
 * down whole put back anything the room did since, every step: a film taken
 * out from its Mixer button, a fader ridden, while a Go ran.
 */
export function keepRoom(step: VisualizerSettings, now: VisualizerSettings): VisualizerSettings {
  const out = { ...step } as Record<string, unknown>;
  const live = now as unknown as Record<string, unknown>;
  for (const key of RIG_KEYS) if (key in live) out[key] = live[key];
  return out as unknown as VisualizerSettings;
}

/**
 * One tick of a look fade (a Go, a new song's look; a Back is `backStep`), as the App's
 * timer lays it down: the blend `t` of the way from `from` to `to`, over the
 * room as it is now (`keepRoom`), and over whatever `held` names as it is now.
 *
 * `held` is the Mixer rows whose take button was pressed after the Go began.
 * The room's levels are kept anyway; the gel wheel's and the lumia's are the
 * look's, so a gel taken out from its button while a Go ran had two timers
 * writing one setting, the take's walking it down and the Go's walking it to
 * the new look, and the Go won: 63 steps back up in the check, then the new
 * look's 0.55. The take was pressed later than the Go, and a later hand wins
 * everywhere else on the desk, so it wins here too, to the end of the Go.
 *
 * Kept out of the App so the check (`npm run rowfade`) drives the same
 * composition the timer does rather than a copy of it: the first version was
 * checked by counting the calls in the source, and handing the step its two
 * arguments the wrong way round (a Go that fades to nothing) passed.
 */
export function lookStep(
  from: VisualizerSettings, to: VisualizerSettings, t: number, now: VisualizerSettings, held: Iterable<string> = [], past?: boolean,
): VisualizerSettings {
  // A hand that brings a look back out ends on the old look itself: a blend none of the way along is not it, letter for letter (a colour comes out of one rewritten).
  const out = keepRoom(t >= 1 ? to : t <= 0 && past === false ? from : blendLooks(from, to, t, past), now) as unknown as Record<string, unknown>;
  const live = now as unknown as Record<string, unknown>;
  for (const key of held) if (key in live) out[key] = live[key];
  return out as unknown as VisualizerSettings;
}

/**
 * The room's settings a Back leaves where they are: how this machine is set up
 * (the grid it can hold, the microphone's latency and prediction, the hands' input delay, whether a new
 * song changes the look, how the room camera's picture is read, the set's
 * pacing), as against what is on the wall (the dimmer, the film, the logo, the
 * Mixer, the microphone's gain). A Back that put the grid back would rebuild
 * the solver mid-show; one that put back a latency measured since would undo a
 * calibration nobody meant to undo. Kept separate from `RIG_KEYS` because a Go
 * leaves all of the room alone and a Back only these.
 */
export const SETUP_KEYS: ReadonlySet<keyof VisualizerSettings> = new Set<keyof VisualizerSettings>([
  'autoCalibrate', 'beatPrediction', 'beatLead', 'inputDelay', 'onNewSong',
  'lookShuffle', 'lookShuffleEvery',
  'pacing', 'songFollow',
  // Where the chairs are (lib/viewers.ts): a Back to the last look must not
  // move the front row.
  'closestViewers',
  // And a Back must not put the lights up in a dark room (lib/nightLamp.ts).
  'night',
  'sceneDeadzone', 'sceneSmooth', 'scenePeople', 'sceneMirror',
  'simResolution',
  // Where the logo sits and how big it is: placed once for the room, like a
  // projector, not ridden in a show.
  'markX', 'markY', 'markScale',
  // Each row's take time: the desk's own setting, never seen on the wall.
  ...MIX_FADE_KEYS,
]);

/**
 * Whether a setting is the room's: its brightness, its projector, its sound,
 * its machine. What a file from outside may not move (PLAN 61b-1), asked of
 * both lists so a key added to either is covered the day it is added.
 */
export const isRoomKey = (key: string): boolean =>
  (RIG_KEYS as ReadonlySet<string>).has(key) || (SETUP_KEYS as ReadonlySet<string>).has(key);

/**
 * One tick of a Back: the blend `t` of the way from the plate as it was when
 * Back was pressed to the plate as it was before the change, the room's levels
 * with it, over the machine's setup as it is now (`SETUP_KEYS`) and whatever
 * `held` names as it is now.
 *
 * Back used to run through the Go's own step (`lookStep`), which keeps the
 * room as it is: right for a Go, which must not flatten a film brought in
 * while it runs, and wrong for Back, whose job is undo. A film brought up, the
 * dimmer pulled or the Mixer regraded after the Go stayed where it was on
 * Back, and the owner asked for Back to go fully back (2026-09-27). So a Back
 * fades the wall's part of the room too, from where it is to where it was.
 *
 * `held` is what a hand (or a take button, or a song's glide) wrote after the
 * Back began: a later hand wins everywhere else on the desk, so it wins here,
 * to the end of the Back, as a take pressed during a Go does (`lookStep`).
 */
export function backStep(
  from: VisualizerSettings, to: VisualizerSettings, t: number, now: VisualizerSettings, held: Iterable<string> = [],
): VisualizerSettings {
  const out = { ...(t >= 1 ? to : blendLooks(from, to, t)) } as unknown as Record<string, unknown>;
  const live = now as unknown as Record<string, unknown>;
  for (const key of SETUP_KEYS) if (key in live) out[key] = live[key];
  for (const key of held) if (key in live) out[key] = live[key];
  return out as unknown as VisualizerSettings;
}

/**
 * When each setting was last written by something other than a look fade (a
 * hand on a slider or a fader, the remote, a take, a song's glide, a sequence
 * stage), for a Back to leave what was written after it began. A clock of the
 * App's own (`showNow`), so a render's clock that runs faster than the wall's
 * counts the same way the fades do.
 */
export class LaterWrites {
  private at = new Map<string, number>();
  mark(keys: Iterable<string>, now: number): void { for (const k of keys) this.at.set(k, now); }
  /** The settings written strictly after `since`: a write in the same instant as the press is the press's own. */
  since(since: number): string[] { return [...this.at].filter(([, t]) => t > since).map(([k]) => k); }
  /** Whether `key` was written strictly after `since`, with nothing made (the deck dissolve's crossfade asks it thirty times a second). */
  wroteSince(key: string, since: number): boolean { return (this.at.get(key) ?? -Infinity) > since; }
  /** A render runs on a clock of its own, from far ahead (lib/showClock.ts); its stamps are dropped on its way in and out. */
  clear(): void { this.at.clear(); }
}

/** How far either side of the eased fade's middle the ring's amount stays at nothing. */
const RING_FLOOR = 0.1;

/**
 * The ferrofluid's amount on its way across a look change that swaps the ring.
 *
 * What was reported (the owner, 2026-10-19): changes between looks are "a little
 * jumpy here and there". Part of that is here. The handoff
 * (`LiquidVisualizer.handoff`) lays the new look's ferrofluid ring, or takes the
 * old one away, in one frame at the middle of the change, because a ring is a
 * shape in the fluid and has no halfway: there is no ring between one pattern
 * and another to fade through. Meanwhile the amount the plate draws it with
 * (`phaseAmount`) was travelling in a straight line from the old look's value to
 * the new one's, so at that frame the picture held a ring at 0.3 to 0.5 of its
 * strength and the whole pattern changed under it, which reads as a flick.
 *
 * So the amount goes down to nothing before the middle, stays there, and comes
 * back up after it, the way a dissolve through black hides a cut. At the swap
 * the ring is drawn with no strength, so the frame it changes in is the same as
 * the one before it, and the new ring grows in from there. The bottom is flat
 * (`RING_FLOOR` either side of the middle of the eased fade) because the swap
 * is not at the instant ease(t) = 0.5: the fade's value is set on a 33 ms timer
 * and holds until the next tick, the handoff swaps on the first render frame
 * after its own clock passes half, and that clock started a moment before the
 * fade's, with React's frame of lag on top. Measured over the tick before the
 * middle, a pointed V still drew 0.090 of the amount at the swap (Magnet Garden
 * to Classic); a flat bottom draws nothing wherever in that span the swap lands.
 * Eased with the same curve as the rest of the fade (`ease`). A look that has
 * no ferrofluid on either side is untouched: 0 stays 0.
 *
 * Only a Go, a Back and Send to wall ask for it (`swapsRing`), the changes that
 * run the handoff. An unattended change (a new song, Lucky) has no handoff and
 * keeps the ring it has, so its amount still travels straight.
 *
 * Measured by `npm run desk`: the drawn amount at the swap, on 992 pairs of looks.
 */
export function ringDip(
  step: VisualizerSettings, from: VisualizerSettings, to: VisualizerSettings, t: number,
): VisualizerSettings {
  if (t >= 1) return step;
  const k = ease(t);
  const a = from.phaseAmount ?? 0;
  const b = to.phaseAmount ?? 0;
  const run = SWITCH_AT - RING_FLOOR;
  const amount = k < SWITCH_AT - RING_FLOOR ? a * (1 - k / run)
    : k > SWITCH_AT + RING_FLOOR ? b * ((k - SWITCH_AT - RING_FLOOR) / run)
    : 0;
  return { ...step, phaseAmount: amount };
}

/**
 * Which step a look fade lays down: a Back's, which puts the room back too, or a Go's, which keeps it.
 *
 * `swapsRing` is for the changes that run the visualizer's handoff, which swaps
 * the ferrofluid ring in a single frame (`ringDip` says why that wants the
 * amount to be nothing at that frame). A setting a hand wrote after the fade
 * began (`held`) is never dipped over.
 */
export const lookFadeStep = (back: boolean, swapsRing = false): typeof lookStep => {
  const base = back ? backStep : lookStep;
  if (!swapsRing) return base;
  return (from, to, t, now, held = [], past) => {
    const taken = [...held];
    const out = base(from, to, t, now, taken, past);
    return taken.includes('phaseAmount') ? out : ringDip(out, from, to, t);
  };
};

/** Where a look change is aiming: the room as it is, with the look complete over it. */
export function targetLook(current: VisualizerSettings, look: Partial<VisualizerSettings>): VisualizerSettings {
  return { ...current, ...lookOf(look) } as VisualizerSettings;
}

/**
 * What an *unattended* look change leaves alone.
 *
 * A look change nobody asked for is a different thing from one somebody
 * pressed. Pressing Go is a decision — you meant that look, all of it. A new
 * song arriving is not: the plate in front of the room is the one you set up,
 * and it should still be that plate afterwards.
 *
 * These are the settings with no halfway. A number can drift and nobody
 * notices the moment it moved; a second layer cannot arrive gradually, and
 * `blendLooks` has to switch them at a single point in the fade — so an
 * unattended change that carried them would put an LED wheel on the plate
 * mid-song, or take one off, or fold the whole picture into a kaleidoscope.
 * That is what "it makes giant jarring changes" means, and it is not fixed by
 * fading, because there is nothing between `false` and `true` to fade through.
 *
 * So structure is held and character drifts. Speed, turbulence, dye budget,
 * saturation, the lamps, the camera, the palette — all of those travel, and a
 * look does genuinely become another look over the fade. What it does not do
 * is change shape.
 *
 * Pressing Go, arming a look, opening one, the sequencer and the randomiser
 * all still take the whole thing. This is only for the automatic path.
 */
export const STRUCTURE: ReadonlySet<keyof VisualizerSettings> = new Set<keyof VisualizerSettings>([
  'ledPlatform', 'ledMode',
  'layerCount',
  'blendMode',
  'twoProjectors',
  /*
    Both halves of the closeup, and holding only one of them is what put a
    spinning square over the plate three times.

    `luckyLook` rolls these two together on purpose — either closeup at four to
    twelve times, or not closeup at one — with a note that the flag follows the
    zoom "rather than the two disagreeing". Holding `macroMode` here and
    letting `macroZoom` through produced exactly that disagreement: the flag
    stayed false and the zoom arrived at eight. Magnified eight times, the
    plate's own square edge and its slow turn become a large spinning square,
    the dye reads flat, and the bubbles — drawn at their own scale — are all
    that is left of the picture. Which is the report, three times.

    A control split across two settings has to be held as one thing or not at
    all.
  */
  'plateScale', 'macroMode', 'macroZoom',
  'renderStyle',
  'viscosity',
  'kaleidoscope',
]);

/**
 * Where an unattended look change is aiming: the look, with this plate's own
 * structure kept over the top of it, and a two-projector wall's lamp ground
 * with it (lib/projectorBank's `keepWall`, PLAN 51c-7): structure holds the
 * switch and the plates, but a song's look with a lamp ground of 0 still faded
 * the wall down to one lamp, and what a pressed Go leaves alone a song's must too.
 */
export function evolvedLook(current: VisualizerSettings, look: Partial<VisualizerSettings>): VisualizerSettings {
  const held: Partial<VisualizerSettings> = {};
  for (const key of STRUCTURE) Object.assign(held, { [key]: current[key] });
  return keepWall({ ...targetLook(current, look), ...held }, current);
}

/** Ease in and out: a fade that starts and stops gently reads as a hand, not a switch. */
export const ease = (t: number): number => {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
};

/** The point in a fade where anything that cannot travel changes over. */
const SWITCH_AT = 0.5;

/**
 * `from` and `to`, mixed.
 *
 * `past` is which side of the middle the things with no halfway are on. Left
 * out, it is read off `t`, which is right for a fade on a timer: it goes
 * through the middle once. A fade in a hand can rest on the middle, where a
 * finger's tremble would switch the layer count and the kaleidoscope back and
 * forth thirty times a second, so it says which side it is on itself
 * (lib/handFade.ts, `sideOf`).
 *
 * Every key of the settings is visited, so a setting added later is faded
 * without this file being told about it: numbers travel, everything else
 * switches. The one exception is `simResolution`, which is a property of the
 * machine rather than of the look and never travels at all.
 */
export function blendLooks(from: VisualizerSettings, to: VisualizerSettings, t: number, past = ease(t) >= SWITCH_AT): VisualizerSettings {
  const k = ease(t);
  const out = {} as Record<string, unknown>;

  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof VisualizerSettings)[]) {
    const a = from[key];
    const b = to[key];
    if (key === 'simResolution') { out[key] = a; continue; }
    if (typeof a === 'number' && typeof b === 'number') {
      // A control that only takes whole steps — layers, the kaleidoscope's
      // folds, turbulence octaves — switches at the midpoint the way a choice
      // does: in between is not a value it has. Faded, a Go from one layer to
      // two passed the layer count through 1.05, 1.1, … and the visualizer
      // built a whole second solver on one frame and threw it away on the next,
      // for every frame of the fade.
      // Which Physics Lens, where only one of the two looks has one on: that look's, all the way. The lens's strength
      // travels, so switched at the midpoint a look with no lens faded in Living Silk as half a Mica Silk, its own type
      // while off, and a look with drops walking on oil became a dish of water half-way out, shaken eleven times past
      // what water holds (PLAN 34a-22-pilotwave). Two lenses on still change over at the midpoint.
      if (key === 'physicsLensType' && k > 0 && k < 1 && physicsLensOn(from) !== physicsLensOn(to)) { out[key] = physicsLensOn(from) ? a : b; continue; }
      if (PIN_RANGE.get(key)?.step || WHOLE_STEPS.has(key)) { out[key] = past ? b : a; continue; }
      // The closeup's zoom in proportion, not in steps of one: 1 → 4.5 by
      // halves reads as a lurch at the start and a crawl at the end, where
      // the same ratio each moment reads as one steady push.
      if (key === 'macroZoom' && a > 0 && b > 0) {
        if (a === b) { out[key] = b; continue; }
        if (plateScaleOf(from) !== plateScaleOf(to)) { out[key] = past ? b : a; continue; }
        out[key] = k >= 1 ? b : Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * k);
        continue;
      }
      // `a + (b - a) * 1` is not `b` in floating point: fading 0.5 to 0.05
      // lands on 0.04999999999999999. A hundredth of a millionth does not
      // show on a wall, but it means the look you cued is not the look you
      // got, so two fades back and forth would drift rather than return.
      out[key] = k >= 1 ? b : a + (b - a) * k;
    } else if (typeof a === 'string' && typeof b === 'string' && HEX.test(a) && HEX.test(b)) {
      // A colour is a number in three parts, so it travels too: the LED
      // backlight and the paper behind a photograph used to change colour in
      // one frame at the midpoint, the one thing on the wall that visibly cut.
      out[key] = k >= 1 ? b : mixHex(a, b, k);
    } else if (key === 'sceneMappings' && Array.isArray(a) && Array.isArray(b)) {
      out[key] = k <= 0 ? a : k >= 1 ? b : crossfadePatches(a as SceneMapping[], b as SceneMapping[], k);
    } else if (key === 'audioMappings' && a && b && typeof a === 'object' && typeof b === 'object') {
      out[key] = k <= 0 ? a : k >= 1 ? b : crossfadeAudioMappings(a as AudioMappings, b as AudioMappings, k, past);
    } else {
      out[key] = past ? b : a;
    }
  }
  // Anything the settings carry that the defaults do not name (a key added to
  // a saved preset by a newer build) still has to arrive, or a fade would
  // quietly drop it.
  const fromAny = from as unknown as Record<string, unknown>;
  const toAny = to as unknown as Record<string, unknown>;
  for (const key of Object.keys(toAny)) {
    if (!(key in out)) out[key] = past ? toAny[key] : fromAny[key];
  }
  blendGels(out as Partial<VisualizerSettings>, from, to, k);
  blendSlit(out as Partial<VisualizerSettings>, from, to, k);
  return out as unknown as VisualizerSettings;
}

/**
 * Numbers that are really choices: the kaleidoscope's number of folds and
 * the film stock's type are rounded where they are used, so faded they
 * stepped through every value between — 2, 3, 4, 5, 6 folds, or slide film,
 * faded negative and Super 8 on the way to the stock asked for.
 *
 * `turingInk` is a hue where 0 means "starch indigo" rather than "red": faded
 * from 0 to a third it passed 0.01 to 0.1, which is saturated red then orange,
 * a jump away from the indigo at the first frame, and a fade between two hues
 * would sweep the whole wheel on its way. A print's colour does not have an
 * in-between that reads as a blend of the two, so it switches at the midpoint
 * as a choice does.
 */
const WHOLE_STEPS: ReadonlySet<string> = new Set(['kaleidoscope', 'stockType', 'physicsLensType', 'falloffMode', 'turingInk']);

/**
 * The room-patch list (`sceneMappings`) crossed over rather than switched.
 *
 * Each patch is a depth on a setting (the plate's speed riding the room's
 * motion, say) and the list used to change over in one tick at the middle of a
 * fade: every patch of the old look gone and every patch of the new one on at
 * full depth, in one frame. A patch moves a number the picture shows, so that
 * was a step in the plate's motion at the middle of an otherwise smooth change
 * (572 of 992 pairs of looks have different lists). Now a patch the old look
 * has fades its depth out, a patch the new one has fades in, and one both have
 * (the same source, feature, setting and plate) walks from one depth to the
 * other. The depth is the only thing that travels; a patch at depth 0 is
 * skipped by the reader (`sceneMap.ts`), so the end of the fade is the new
 * list exactly (the `k >= 1` case hands back `to`'s own array, not a copy).
 *
 * The other three routes of `audioMappings` (`velocity`, `density`, `color`)
 * became `sceneMappings` cords (`lib/musicCords.ts`, PLAN 38v-1), so
 * `crossfadePatches` already walks their depths. The remaining slot,
 * `rotation` (`src/engine/frame/house.ts`), crossfades its departing and
 * arriving feature weights via `crossfadeAudioMappings` below (`rotationFade`).
 */
function crossfadeAudioMappings(a: AudioMappings, b: AudioMappings, k: number, past: boolean): AudioMappings {
  const base = past ? b : a;
  const clean = base.rotationFade
    ? { velocity: base.velocity, density: base.density, color: base.color, rotation: base.rotation }
    : base;
  if (a.rotation === b.rotation) return clean;
  return { ...clean, rotationFade: { from: a.rotation, to: b.rotation, k } };
}

function crossfadePatches(a: SceneMapping[], b: SceneMapping[], k: number): SceneMapping[] {
  // The area (PLAN 25h), any dragged band / gate mode (PLAN 30a), and any music role / poured liquid (PLAN 38x-7):
  // without role and liquid, a reagent dose on kickHit claimed the arriving look's bloom on kickHit.
  const id = (m: SceneMapping) =>
    `${m.source ?? 'room'}|${m.source === 'bands' && m.band ? `${m.band[0]}-${m.band[1]}` : m.feature}|${String(m.setting)}|${m.layer ?? 'all'}|${m.area ?? ''}|${m.mode ?? 'follow'}|${m.role ?? ''}|${m.liquid ?? ''}`;
  /*
    A hand with a music role, aimed at the same act and place, is one hand on
    the plate whatever it reads (`keyOf` in areaCords.ts keys it `role:`): the
    treble look's Bottle cord and the timbre look's are the same hand reading
    another thing. Faded as two patches, one dying and one born, the plate held
    two hands of one key for the length of the Go (the second a twin, `#1`,
    with a gate and a walk of its own from nothing), and the arriving one could
    not be laid deeper than the departing one could fall in a tick. So a role
    cord with no exact partner is paired with the arriving look's unclaimed
    cord of the same role and aim, and carried as one: its depth walks, and its
    reading blends departing (1 - k) and arriving (k) through `readingFade`,
    which AreaHands reads into the one act on the one CordState. Its other
    fields (Roam, a gate's shape) are a switch, not a number, so they turn at
    the middle with the rest of the look's switches. Exact matches are claimed
    first, so a role cord that is on both looks unchanged is never paired off.
  */
  const aim = (m: SceneMapping) =>
    `${m.role}|${String(m.setting)}|${m.layer ?? 'all'}|${m.area ?? ''}|${m.mode ?? 'follow'}|${m.liquid ?? ''}`;
  const reading = (m: SceneMapping) => ({ source: m.source, feature: m.feature, band: m.band, gain: m.gain });
  // Each patch of the new list claims at most one patch of the old, so a list
  // that names the same aim twice keeps both rather than losing one.
  const unclaimed = b.filter(Boolean);
  const olds = a.filter(Boolean);
  const partner: (SceneMapping | null)[] = olds.map(m => {
    const at = unclaimed.findIndex(n => id(n) === id(m));
    return at < 0 ? null : unclaimed.splice(at, 1)[0];
  });
  const handed: (SceneMapping | null)[] = olds.map((m, i) => {
    if (partner[i] || !m.role) return null;
    const at = unclaimed.findIndex(n => n.role === m.role && aim(n) === aim(m));
    return at < 0 ? null : unclaimed.splice(at, 1)[0];
  });
  const out: SceneMapping[] = [];
  const mixPlace = (p: SceneMapping['at'], q: SceneMapping['at']): [number, number] | undefined => {
    if (p === undefined && q === undefined) return undefined;
    const pa = cleanPlace(p), pb = cleanPlace(q);
    const ax = pa ? pa[0] : 0, ay = pa ? pa[1] : 0;
    const bx = pb ? pb[0] : 0, by = pb ? pb[1] : 0;
    return [ax + (bx - ax) * k, ay + (by - ay) * k];
  };
  olds.forEach((m, i) => {
    const n = handed[i];
    if (n) {
      const { readingFade: _from, ...was } = m, { readingFade: _to, ...will } = n;
      const base = k < 0.5 ? was : will;
      const at = mixPlace(m.at, n.at);
      const depth = (m.depth || 0) + ((n.depth || 0) - (m.depth || 0)) * k;
      out.push(at ? { ...base, at, depth, readingFade: { from: reading(m), to: reading(n), k } } : { ...base, depth, readingFade: { from: reading(m), to: reading(n), k } });
      return;
    }
    const then = partner[i] ? (partner[i]!.depth || 0) : 0;
    const at = partner[i] ? mixPlace(m.at, partner[i]!.at) : m.at;
    const depth = (m.depth || 0) + (then - (m.depth || 0)) * k;
    out.push(at ? { ...m, at, depth } : { ...m, depth });
  });
  for (const m of unclaimed) out.push({ ...m, depth: (m.depth || 0) * k });
  return out;
}

const HEX = /^#[0-9a-f]{6}$/i;
function mixHex(a: string, b: string, k: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  let out = '#';
  for (let i = 0; i < 3; i++) out += Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * k).toString(16).padStart(2, '0');
  return out;
}

/** How long a Go takes, in seconds, and what the desk offers. */
/**
 * The look a phone names and lights: where a fade is going while one runs,
 * and otherwise the look the settings add up to.
 *
 * A thumb picks a tile and the tile has to answer at once. It used to, by an
 * accident of how a fade was run: every tick set the in-between settings in
 * React, they matched no look, and the phone fell back on the pinned look,
 * the one just picked. Since a Go's fade is laid on the ride and React hears
 * only its end (PLAN 53-13-4b), the settings React holds stay the old look's
 * for the whole fade, so the old tile stayed lit and the old name stayed up
 * until the fade finished: two seconds at the default fade, eight at the
 * longest (`npm run switches` read 2037 ms from the tap to the tile). So the
 * rule is said outright instead of left to what the settings happen to match:
 * during a fade, the pinned look.
 */
export const lookGoingTo = (active: string | null, pinned: string | null, fading: number): string | null =>
  (fading > 0 ? pinned : active);

export const FADE_CHOICES = [0, 1, 2, 4, 8] as const;
export const DEFAULT_FADE_SECONDS = 2;
