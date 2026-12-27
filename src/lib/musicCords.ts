/**
 * The music's hands as cords (PLAN 38v-1).
 *
 * What was there. Until 2026-11-21 the frame loop played the music with hands
 * of its own whenever Sound Drive was over 0.01: a pulse of dye and heat at
 * the plate's middle on the Density route, the glass pressed on the Velocity
 * route, a bloom of droplets and a dose of the look's liquid on every kick, a
 * stream of dye wandering on the mids, sparks of heat and white dye on the
 * treble and a swell wandering on the energy, all scaled by the one Sound
 * Drive. It was on 33 of the 35 built-in looks and on no patch bay: with
 * every cord pulled out the plate still answered the music, which the plate's
 * rule (sound reaches it only through cords and preset patches) says cannot
 * happen, and no one could aim, turn or remove one hand of it. The physics
 * audit of 2026-11-21 found it (RS-43) and the owner chose to route it all
 * through cords, as able to hit as hard as the block or harder.
 *
 * What is here. Each hand is a cord on one of the hand's acts
 * (lib/areaCords.ts): the pulse a dropper pouring at the middle (or in the
 * bass's areas), its heat a heat cord there, the press a Press cord, the
 * bloom a gated dropper on the kick that lets go a slug of drops and a dose
 * of the bottle's liquid, the stream and the swell droppers roaming the plate
 * (or their areas), the colour route a Bottle cord. The sparks are gone: a
 * speck of white dye and a kelvin of heat dropped at random is no hand a
 * projectionist has. Every cord rides Sound Drive as its master
 * (`masters: ['audioImpact']`, read with the passage's loudness, as the block
 * was), so the knob does what it always did; the bloom rides Kick Bloom too.
 * Each has its own depth, so a hand can be turned past where the block had
 * it, and the patch bay shows every one of them.
 *
 * The depths are the block's at Sound Drive's 1x: each hand's rate was written
 * per step at sixty a second, and a cord's is per second, so a laid cord at
 * depth 0.5 pours what the hand poured (`npm run musiccords` holds each to the
 * block's own arithmetic within a tenth, and checks that with the cords
 * pulled loud music lays nothing).
 *
 * Laid by presets.ts after the looks are written, as the music's stir is
 * (lib/stir.ts), from each look's own wiring (`audioMappings`), Sound Drive and
 * areas, so a look retuned keeps the right cords without anyone remembering
 * to; a look saved before is given them once as it is read (lib/userPresets.ts).
 */
import { DEFAULT_SETTINGS, type AudioFeature, type CordMaster, type MusicRole, type SceneMapping, type VisualizerSettings } from '../types';
import { areasForBand, PRESET_AREAS, type PlateArea } from './plateAreas.ts';
import { musicHands } from './soundLevels.ts';
import { bassBoostGain } from './squish.ts';
import type { MasterGains } from './areaCords.ts';
import type { HitFeature } from './hitSource.ts';

/** The music's hands' masters: Sound Drive; the bloom rides Kick Bloom as well. */
const DRIVE: CordMaster[] = ['audioImpact'];
const BLOOM: CordMaster[] = ['audioImpact', 'kickBloom'];

/*
  The block's numbers, as cords.

  A dropper at full depth, full reading and a `volume` of 1 pours one drop's
  worth (DROP_AMOUNT, 5) a second (lib/areaCords.ts). The block poured, a step,
  at sixty steps a second, held by the plate's pace and its room as the
  dropper is:
    pulse   reading × 0.025  →  1.5 a second at full, so volume 0.6 at 0.5
    stream  mid01 × 0.06, mid01 the mids over 70 (the cord reads them over
            100, gain 100/70)  →  3.6, volume 1.44 at 0.5 with that gain
    swell   energy × 0.06  →  3.6, volume 1.44 at 0.5
  The bloom laid 5 to 11 droplets a kick, a third to one and a half of
  bass01 each, about 7.3 × the hit in all: a slug of 7.3 at 0.5 is a volume of
  2.9, and 3.2 with the scatter's mean drop at 0.915 of the mean, in about 8 drops. Its ring reached (10 + 14 × bass01) × GRID_SCALE
  cells, 15 to 36 on the 192 plate, a reach of 0.3 of the plate's half-width;
  in an area, a third to most of the area, 0.6 of it.
  The press: lib/squish.ts BASS_PRESS at a full bass, which is PRESS_DEPTH
  at 0.5, the bass over 85 as full (gain 100/85; the energy over 0.85),
  as wide as 40 cells on the 192 plate (0.42 of its half-width) and no wider
  than an area.
  The pulse's heat was 0.018 × the reading a step into one cell, a kelvin a
  second that the solver spread as fast as it came; a heat cord warms a disc,
  so it is laid at 0.05 over a tenth of the plate, which is as much heat a
  second as the cell had over a spot the eye can find.
*/
const PULSE_VOL = 0.6, STREAM_VOL = 1.44, SWELL_VOL = 1.44, BLOOM_VOL = 3.2, BLOOM_DROPS = 8;
const DEPTH = 0.5;

/*
  The hands land on the beat (PLAN 57-1, 2026-12-10).

  What was reported. The reel "Ways the music moves the liquid" (PLAN 34a-9,
  2026-12-09) filmed ten real light-show hands to electronic tracks and read
  how tightly the picture's motion locks to the kicks: over a whole song the
  built-in looks barely tracked the beat (Splodascope as shipped 0.23, Classic
  0.13), and the takes that read best were the ones with the always-on pours
  pulled out and a short, hard hit on the kick or the snare in their place.
  Its first lesson: a hand that follows its reading adds motion that is not on
  the beat, and drowns the hands that are.

  Why, in the liquid's own terms. Three of the music's hands followed a level,
  not a hit. The press held the glass down as deep as the bass was loud; the
  pulse and the stream and swell poured as long as their band sounded. In
  dance music the bass is loud for most of every bar, so the glass sat pressed
  and the droppers ran. But the flow a pressed glass makes is the squeeze-film
  flow, Reynolds' and Stefan's: the liquid under a glass at height h runs out
  from under it at a speed of r/(2h) times dh/dt, the rate the glass comes
  down, and not its depth (lib/squish.ts BassPress lays each step's change of
  depth for exactly that reason). A glass that follows a smoothed envelope
  moves a little every step and the liquid oozes; held down, nothing moves at
  all. A projectionist's palm comes down on the kick in a few hundredths of a
  second and lets up over a quarter, so the whole of the press's flow lands in
  the beat, out on the hit and back on the release. A pipette is the same: a
  squeeze on the hit, a drop that lands and spreads in its own capillary time
  (lib/dropImpact.ts), not a tap left open.

  So the press and the pulse are gates on the route's onset now, the hit the
  ear finds where the band attacks (lib/hitSource.ts): the kick for a bass,
  energy or volume route, the snare for the mids, the timbre or complexity,
  the hats for the treble. The press is the reel's squeeze (down in 0.05 s,
  0.02 until 59-57k below, let up over 0.25), the pulse a squirt at the middle (no attack, a tenth of
  a second's release) of the same drops a second as before at a kick every
  half second. The stream and swell still roam and feed the plate its colour
  between the hits, as a projectionist tops a dish up, but at STREAM_SHARE of
  their old pour, so the dish is fed and does not churn off the beat.

  The pulse lands on the same hit as the drops already there: the kick's
  bloom on every look (lib/kickBloom.ts) and, on a look with a bottle, its
  dose. On the hit it is a second dropper beside them, not the dish's main
  squirt, so it is laid at PULSE_SHARE of the old depth: a drop at the middle
  on each hit, beside the bloom's slug. That also keeps a change of look
  smooth: the desk crosses each patch's depth over in a second
  (lib/lookFade.ts), and the drops on one hit add, so a look with the bloom
  alone beside one with the bloom, a dose and a full pulse (1.45 of a depth)
  turned the kick's pour up 0.07 a tick, past the 0.03 `npm run desk` holds
  a fade to; at a quarter the most is 0.575 apart, 0.029 a tick.

  The press went back to the bass's level (PLAN 57-12, 2026-12-10). The
  reasoning above held for the pours and not for the press, and the films
  said so. On the MacBook Pro (Raving Energy at 122 bpm, 45 s, 768², seed 1;
  two takes of one build differ by 0.01 at most), each of 57-1's changes put
  back alone on the looks that already rode the beat: the press back on the
  level took Galaxy's beat lock from 0.18 to 0.37 (0.33 before 57-1) and
  Night Sea's from 0.20 to 0.24; the pulse, the pours and Night Sea's old
  shake did nothing or worse. In music built on a kick the bass's level is
  not flat: it jumps on each kick and dies with the kick's tail, so a glass
  that follows it comes down on the kick and back up straight after, and the
  squeeze film's flow (dh/dt) lands on the beat by itself. The gate on the
  kick instead stayed open while the kick read over its threshold, 0.35 s,
  and let up over 0.25 s: a 0.6 s stroke against a 0.49 s beat, so the glass
  never got back up and its let-up fell just before the next kick. Letting
  the gate go at once won back only part of it (Galaxy 0.24) and cost
  Classic. So every look's press follows its route's level again, as before
  57-1. The seven looks that were silent (presetsBeat.ts PRESS_ONLY) keep the
  squeeze on the kick, `kickSqueeze` below, because the same films read the
  other way there: Classic 0.18 on the squeeze, 0.15 on the level; Foam Light
  0.19 and 0.05; Lava Lamp's beat SNR 8.0 and 4.8. A look with no pour beside
  the press makes no flow between the kicks for the squeeze's long stroke to
  drown, and the squeeze moves it most.

  The palm took 0.02 s to come down until PLAN 59-57k, and Lava Pop's picture
  jumped for one frame on every kick: over 31 kicks filmed at 60 fps the
  frame of the kick changed 6.15% of the picture against 3.35% the frame
  before and 3.79% the frame after, and with this cord pulled the jump went
  (2.82 to 0.45) where pulling Beat Squeeze or the kick's pours left it. A
  frame is 0.0167 s, so 83% of the stroke landed in one of them, and 86 to 89%
  of the flow it drives (`npm run kickpalm`).

  What the cord lays is a push, not a height. The gap closes under it as
  Stefan's film does, 1/h² = 1/h0² + 6 P/h0³ (lib/sheet.ts stampedDepth), and
  Stefan's law for a disc of radius R under a force F is d(1/h²)/dt =
  4F/(3 pi mu R⁴). So a push that grows in a straight line IS a palm of steady
  force, for as long as the stroke lasts, and a film this thin has no inertia
  to round its corners off. The line was right and the palm was wrong: 0.02 s
  is a blow two and a half times as hard as a hand that takes 0.05, over
  before the eye has a second frame of it. The same stroke over 0.05 s ends at
  the same depth and moves the same liquid the same way, a third of it in each
  of three frames. An ease in and out was worked out and not taken: it puts
  half the stroke in the middle frame, and it is not what a steady force does.
  0.05 is also as slow as it may go: later than that the glass is still
  coming down after the kick is heard (`npm run musiccords` holds it).
*/
/** The squeeze: how fast the palm comes down and lets up, and the hit it waits for. */
export const PRESS_ATTACK_S = 0.05, PRESS_RELEASE_S = 0.25, HIT_THRESHOLD = 0.3;
/** The pipette's squirt: let go at once, the gate shut a tenth of a second later. */
export const PULSE_RELEASE_S = 0.1;
/** The roaming pours' share of their old depth: fed, not churned. */
export const STREAM_SHARE = 0.4;
/** The pulse's share of its old depth, a drop beside the hit's own (above). */
export const PULSE_SHARE = 0.25;

/** The onset a route's hand lands on (see above). */
export function hitOfRoute(f: AudioFeature): HitFeature | 'none' {
  switch (f) {
    case 'none': return 'none';
    case 'mid': case 'timbre': case 'complexity': return 'snareHit';
    case 'treble': return 'hatsHit';
    default: return 'kickHit';
  }
}
/** The route a hit hand reads back as, on the desk's coarse wiring (the hit's own band). */
export function routeOfHit(f: string): AudioFeature {
  return f === 'kickHit' ? 'bass' : f === 'snareHit' ? 'mid' : f === 'hatsHit' ? 'treble' : 'none';
}

/** The look's wiring, read as the block read it (an absent route is the default's). */
function routes(s: Partial<VisualizerSettings>): { density: AudioFeature; velocity: AudioFeature; color: AudioFeature; rotation: AudioFeature } {
  const am = s.audioMappings;
  return {
    density: (am?.density ?? 'bass') as AudioFeature,
    velocity: (am?.velocity ?? 'bass') as AudioFeature,
    color: (am?.color ?? 'treble') as AudioFeature,
    rotation: (am?.rotation ?? 'none') as AudioFeature,
  };
}

/**
 * The music's cords for a look with these settings, on its `areas` (null for
 * a look on the open plate): what the block did on it, hand by hand.
 *
 * Laid whatever Sound Drive is, Lava Lamp's 0 included: every hand rides
 * Sound Drive as a master, so at 0 they are silent as the block was, and
 * turning Sound Drive up later brings them in. Left out at 0 (as this first
 * did), a look stored with Sound Drive off could never get its hands back:
 * the dial moved nothing and "What the sound moves" snapped back to none.
 */
export function musicCordsFor(s: Partial<VisualizerSettings>, areas: readonly PlateArea[] | null): SceneMapping[] {
  const r = routes(s);
  const out: SceneMapping[] = [];
  const idx = (list: readonly PlateArea[]) => list.map(a => areas!.indexOf(a)).filter(i => i >= 0);
  const bass = areas ? idx(areasForBand(areas, 'bass')) : [];
  const mid = areas ? idx(areasForBand(areas, 'mid')) : [];
  /*
    A hand that turned from area to area of a band, a new one each kick or
    each eight seconds, is a cord in each, its depth split between them: the
    same pour in all, and the hand's depths still add to its 0.5, so a look
    change crosses a hand of three areas as it does a hand of one (`npm run
    desk` holds a cord's summed depth to 0.03 a tick; split by volume, three
    areas at 0.5 each stepped 0.05 at the turn from Classic to Jellyfish).
  */
  const spread = (list: number[], c: SceneMapping): void => {
    if (!areas || list.length === 0) { out.push(c); return; }
    for (const i of list) out.push({ ...c, area: i, depth: round(c.depth / list.length) });
  };
  const sound = (feature: AudioFeature, setting: SceneMapping['setting'], role: MusicRole, more: Partial<SceneMapping>): SceneMapping =>
    ({ source: 'sound', feature, setting, depth: DEPTH, mode: 'follow', masters: DRIVE, role, ...more });

  if (r.density !== 'none') {
    spread(bass, pulseCord(r.density, areas !== null));
    const heat = sound(r.density, 'areaHeat', 'heat', { depth: 0.05, size: areas ? 0.3 : 0.1 });
    out.push(areas && bass.length ? { ...heat, area: bass[0] } : heat);
  }
  if (r.velocity !== 'none') {
    const press = levelPress(r.velocity, areas !== null);
    out.push(areas && bass.length ? { ...press, area: bass[0] } : press);
  }
  spread(bass, {
    source: 'hits', feature: 'kickHit', setting: 'areaPour', depth: DEPTH, mode: 'gate', threshold: 0.3, attack: 0, release: 0.1,
    volume: BLOOM_VOL, drops: BLOOM_DROPS, size: areas ? 0.6 : 0.3, bottle: 2, masters: BLOOM, role: 'bloom',
  });
  out.push(airCord());
  spread(mid, sound('mid', 'areaPour', 'stream', { depth: round(DEPTH * STREAM_SHARE), volume: STREAM_VOL, gain: round(100 / 70), size: 0.2, wander: areas ? 0.8 : 0.6, bottle: 1 }));
  spread(mid, sound('energy', 'areaPour', 'swell', { depth: round(DEPTH * STREAM_SHARE), volume: SWELL_VOL, size: 0.2, wander: areas ? 0.6 : 0.56, bottle: 3 }));
  /*
    The Color route: the bottle each hand pours from, one cord on the whole
    plate, which every hand reads wherever its area has no Bottle cord of its
    own (AreaHands.picked), as the block turned every area's colours on the
    one route. Laid first on the plate alone, the treble changed no colour on
    Chemical Clock, Bass Drop or Jellyfish (the review of 38v-1); laid in
    each area, a look change faded one out and four in, a step of 0.05 of a
    depth a tick (`npm run desk`). No Sound Drive master: it picks which
    bottle, not how much is poured, so a hand someone patched in still takes
    its colour on the route.
  */
  if (r.color !== 'none') {
    /*
      The block's colour: timbre picked the bottle outright, its share of the
      family; every other route walked the family a bottle every ten seconds
      and shifted it by the reading × π, about three bottles at full, which
      is a Roam Bottle cord (AreaHands pickOf). The treble's cord is 0.6
      deep, three of five on top of the walk, as the cycle was; timbre's is
      the whole depth, 1, so a full timbre reaches the fifth of five bottles
      as its route did (at 0.6 it stopped at the fourth). A Go between a
      treble look and a timbre look crosses the two as one Bottle hand whose
      reading blends (`lookFade.ts` crossfadePatches, `readingFade`, PLAN
      38x-7), so the 0.4 they differ by walks the fade's smoothstep; a look
      with no Color route beside a timbre look fades the whole cord in, at
      most 1.5/N of a depth a tick, which `npm run desk` holds.
    */
    const timbre = r.color === 'timbre';
    out.push({ source: 'sound', feature: r.color, setting: 'areaHue', depth: timbre ? 1 : 0.6, mode: 'follow', role: 'bottle', ...(timbre ? {} : { wander: 1 }) });
  }
  /*
    Plate Spin's "Driven by" route (PLAN 38x-2): one cord on the motor's speed
    with no Sound Drive master (it never rode Sound Drive) and depth 1 so the
    cord scales the music's push directly (0.5 halves the speed while keeping
    the band's sway direction whole in `frame/house.ts`). `PatchBay.fold` skips
    `role: 'spin'` (`onSetting` in `lib/sceneMap.ts`) so it is not also added
    onto `rotationSpeed`.
  */
  if (r.rotation !== 'none') {
    out.push({ source: 'sound', feature: r.rotation, setting: 'rotationSpeed', depth: 1, mode: 'follow', role: 'spin' });
  }
  return out;
}

const round = (v: number): number => Math.round(v * 1000) / 1000;

/** The press on the route's level, every look's (PLAN 57-12): as deep as the bass at its ceiling, as the block pressed. */
function levelPress(route: AudioFeature, inArea: boolean): SceneMapping {
  return {
    source: 'sound', feature: route, setting: 'areaPress', depth: DEPTH, mode: 'follow',
    masters: DRIVE, role: 'press', gain: round(route === 'energy' ? 1 / 0.85 : 100 / 85), size: inArea ? 1 : 0.42,
  };
}
/** The press on the route's onset, the reel's squeeze (see PRESS_ATTACK_S): the once-silent looks' only hand (presetsBeat.ts). */
export function kickSqueeze(route: AudioFeature, inArea: boolean): SceneMapping {
  return {
    source: 'hits', feature: hitOfRoute(route), setting: 'areaPress', depth: DEPTH, mode: 'gate',
    threshold: HIT_THRESHOLD, attack: PRESS_ATTACK_S, release: PRESS_RELEASE_S, size: inArea ? 1 : 0.42, masters: DRIVE, role: 'press',
  };
}
/** The pulse on the route's onset: a pipette's squirt of PULSE_VOL drops at the middle. */
function pulseCord(route: AudioFeature, inArea: boolean): SceneMapping {
  return {
    source: 'hits', feature: hitOfRoute(route), setting: 'areaPour', depth: round(DEPTH * PULSE_SHARE), mode: 'gate',
    threshold: HIT_THRESHOLD, attack: 0, release: PULSE_RELEASE_S, volume: PULSE_VOL, drops: 1, size: inArea ? 1 : 0.12, masters: DRIVE, role: 'pulse',
  };
}

/** Is this a hand that follows a level where it now lands on a hit (a look laid or saved before PLAN 57-1)? */
const followsLevel = (m: SceneMapping): boolean => m.role === 'pulse' && m.source === 'sound' && m.mode !== 'gate';

/**
 * A look's music cords moved onto the beat (PLAN 57-1, lib/userPresets.ts
 * PRESET_VERSION 5): a pulse that followed its route's level becomes the gate
 * on that route's onset, keeping its area, reach, masters and volume and its
 * depth at PULSE_SHARE, so a hand the owner turned keeps its turn, and a
 * stream or swell is cut to STREAM_SHARE of what it was. The press keeps
 * following its level (PLAN 57-12, above). A look with no level-following
 * pulse is left as it is (the pulse is how a look laid before 57-1 is known),
 * and one read twice changes once.
 */
export function withBeatHandsOnce<T extends Partial<VisualizerSettings>>(settings: T): T {
  const maps = Array.isArray(settings.sceneMappings) ? settings.sceneMappings : [];
  if (!maps.some(followsLevel)) return settings;
  return {
    ...settings,
    sceneMappings: maps.map((m) => {
      if (followsLevel(m)) {
        const route = (m.feature ?? 'none') as AudioFeature;
        const now = pulseCord(route, m.area !== undefined);
        return { ...now, depth: round(m.depth * PULSE_SHARE), ...(m.area !== undefined ? { area: m.area } : {}), ...(m.size !== undefined ? { size: m.size } : {}), ...(m.masters ? { masters: m.masters } : {}), ...(m.role === 'pulse' && m.volume !== undefined ? { volume: m.volume } : {}) };
      }
      if ((m.role === 'stream' || m.role === 'swell') && m.source === 'sound') return { ...m, depth: round(m.depth * STREAM_SHARE) };
      return m;
    }),
  };
}

/**
 * A saved look from before Plate Spin's "Driven by" became a cord (PLAN 38x-2,
 * lib/userPresets.ts PRESET_VERSION 6): if its `audioMappings.rotation` names
 * a feature and it carries no `spin` cord yet, lay one once so the saved look
 * keeps turning to its band. Looks saved at version 6 or later keep what they
 * were saved with, a pulled spin cord included.
 */
export function withSpinCordOnce<T extends Partial<VisualizerSettings>>(settings: T): T {
  const rot = settings.audioMappings?.rotation;
  if (!rot || rot === 'none') return settings;
  const maps = Array.isArray(settings.sceneMappings) ? settings.sceneMappings : [];
  if (maps.some(m => m?.role === 'spin')) return settings;
  const add = musicCordsFor(settings, null).filter(m => m.role === 'spin');
  return add.length ? { ...settings, sceneMappings: [...maps, ...add] } : settings;
}

/** The palm's old stroke, as every look saved before PRESET_VERSION 7 carries it. */
const PRESS_ATTACK_BEFORE_S = 0.02;

/**
 * A saved look from before the palm took three frames to come down (PLAN
 * 59-57k, lib/userPresets.ts PRESET_VERSION 7): a cord keeps its own attack,
 * so a copy of Lava Pop saved with the 0.02 s stroke would go on jumping on
 * every kick after Lava Pop itself had stopped. Each gated press still at
 * exactly the old stroke is read at the new one, whatever its role, since the
 * clap's and Saffron Lace's palms carry none; depth, reach, area and release
 * stay as saved. A press at any other attack is one somebody set, and stays;
 * one set by hand to exactly 0.02 s before version 7 reads the same as the old
 * default, so it moves too, and setting it again after that keeps it.
 */
export function withPalmStrokeOnce<T extends Partial<VisualizerSettings>>(settings: T): T {
  const maps = Array.isArray(settings.sceneMappings) ? settings.sceneMappings : [];
  const old = (m: SceneMapping) => m?.setting === 'areaPress' && m.mode === 'gate' && m.attack === PRESS_ATTACK_BEFORE_S;
  if (!maps.some(old)) return settings;
  return { ...settings, sceneMappings: maps.map(m => (old(m) ? { ...m, attack: PRESS_ATTACK_S } : m)) };
}

/** The kick's air on the beat (PLAN 38x-1): bubbles released where the kick's drops land, riding Sound Drive. */
export function airCord(): SceneMapping {
  return {
    source: 'hits', feature: 'kickHit', setting: 'areaAir', depth: DEPTH, mode: 'gate',
    threshold: 0.3, attack: 0, release: 0.1, masters: DRIVE, role: 'air',
  };
}

/**
 * A look saved before the kick's air became a cord (PLAN 38x-1,
 * lib/userPresets.ts PRESET_VERSION 9): add the air cord once when the look
 * carries a bloom cord and has no air cord yet. A look without a bloom cord
 * (one saved with its music hands removed) is left untouched, and one read
 * twice changes once.
 */
export function withAirCordOnce<T extends Partial<VisualizerSettings>>(settings: T): T {
  const maps = Array.isArray(settings.sceneMappings) ? settings.sceneMappings : [];
  if (maps.some(m => m.role === 'air')) return settings;
  if (!maps.some(m => m.role === 'bloom')) return settings;
  return { ...settings, sceneMappings: [...maps, airCord()] };
}

/** Is this cord one of the music's hands? */
export const isMusicCord = (m: SceneMapping | null | undefined): boolean => !!m && typeof m.role === 'string';

/**
 * What Listen on the phone does to a look's Sound Drive: up to 0.5 where it is
 * off, so a look that would sit still moves to the room; undefined to leave it.
 * A look that is painted with a brush is left at 0. Its wind and its brush hear
 * the music by cords of their own, and Sound Drive there only turns on the
 * music's pours, whose drops fall on the paint as dark balls (PLAN 21q).
 */
export function driveOnListen(s: Partial<VisualizerSettings>): number | undefined {
  return (s.audioImpact ?? 0) >= 0.05 || (s.brushwork ?? 0) > 0 ? undefined : 0.5;
}

/**
 * Give every look its music's cords (presets.ts, after the looks and the
 * pack's are written, beside layStirCords). `areasFor` is a look's areas by
 * id, the built-in looks' own (plateAreas.ts PRESET_AREAS) unless given:
 * presets.ts sits at its size line, so the lookup is made here.
 */
export function layMusicCords(looks: readonly { id: string; settings: Partial<VisualizerSettings> }[], areasFor: (id: string) => readonly PlateArea[] | null = id => PRESET_AREAS[id] ?? null): void {
  for (const p of looks) {
    const add = musicCordsFor(p.settings, areasFor(p.id));
    if (add.length) p.settings.sceneMappings = [...(p.settings.sceneMappings ?? []), ...add];
  }
}

/**
 * A saved look from before the music's hands were cords, read with them once
 * (lib/userPresets.ts PRESET_VERSION): the cords its own wiring and Sound
 * Drive call for, on the open plate. A look already carrying one is left as
 * it is.
 */
export function withMusicCordsOnce<T extends Partial<VisualizerSettings>>(settings: T): T {
  const maps = Array.isArray(settings.sceneMappings) ? settings.sceneMappings : [];
  if (maps.some(isMusicCord)) return settings;
  const add = musicCordsFor(settings, null);
  return add.length ? { ...settings, sceneMappings: [...maps, ...add] } : settings;
}

/*
  The phone's and the desk's handles on them (the phone shares, never forks).

  `musicHandOf` is how deep a look's hand of one role is: its cords' depths
  added, as a hand spread over three areas is a third in each (0 with
  none). `withMusicHand` sets it, scaling each cord so they keep their
  shares, and at 0 they stay plugged in at 0 (pulled out, a look would have
  to be laid again to get them back); from 0 they share it evenly. `withMusicRoute` is the
  desk's coarse wiring, What the sound moves: the Density route is what the
  pulse and its heat read, Velocity the press, Color the bottle, so changing
  one changes those cords' reading, and "none" sets them to nothing.
*/
export function musicHandOf(maps: readonly SceneMapping[] | null | undefined, role: MusicRole): number {
  let sum = 0;
  for (const c of maps ?? []) if (c.role === role && Number.isFinite(c.depth)) sum += c.depth;
  return round(sum);
}

export function withMusicHand(maps: readonly SceneMapping[] | null | undefined, role: MusicRole, depth: number): SceneMapping[] {
  const d = Math.round(Math.max(0, Math.min(1, Number.isFinite(depth) ? depth : 0)) * 100) / 100;
  const list = maps ?? [], now = musicHandOf(list, role), n = list.filter(c => c.role === role).length;
  return list.map(m => (m.role === role ? { ...m, depth: round(now > 0 ? (m.depth || 0) * d / now : d / n) } : m));
}

/** Which roles each coarse route drives. */
export const ROUTE_ROLES: Record<'density' | 'velocity' | 'color' | 'rotation', readonly MusicRole[]> = {
  density: ['pulse', 'heat'], velocity: ['press'], color: ['bottle'], rotation: ['spin'],
};
/** Plate Spin's coarse route name, shared with MotionSections so Sound's wiring never references it. */
export const SPIN_ROUTE = 'rotation' as const;

/** What a coarse route reads now: its first cord's feature, 'none' with none. */
export function musicRouteOf(maps: readonly SceneMapping[] | null | undefined, route: keyof typeof ROUTE_ROLES): AudioFeature {
  const roles = ROUTE_ROLES[route];
  const list = (maps ?? []).filter(c => c.role !== undefined && roles.includes(c.role));
  const m = list.find(c => c.source === 'sound');
  if (m) return m.feature as AudioFeature;
  // A hand on the beat (PLAN 57-1) reads back as its onset's band: the kick's bass, the snare's mids, the hats' treble.
  const h = list.find(c => c.source === 'hits');
  return h ? routeOfHit(h.feature) : 'none';
}

/**
 * The cords with a coarse route moved to `feature`: its cords read it; with
 * "none" they read nothing (kept, so choosing a reading again brings them
 * back). A look with no cord for the route gains the music's ones for it.
 */
export function withMusicRoute(settings: Partial<VisualizerSettings>, route: keyof typeof ROUTE_ROLES, feature: AudioFeature, areas: readonly PlateArea[] | null): SceneMapping[] {
  const roles = ROUTE_ROLES[route];
  const maps = settings.sceneMappings ?? [];
  if (maps.some(m => m.role !== undefined && roles.includes(m.role))) {
    return maps.map(m => (m.role !== undefined && roles.includes(m.role) ? { ...m, feature: m.source === 'hits' ? hitOfRoute(feature) : feature } : m));
  }
  if (feature === 'none') return [...maps];
  const am = { ...(settings.audioMappings ?? { velocity: 'bass', density: 'bass', color: 'treble', rotation: 'none' }), [route]: feature } as VisualizerSettings['audioMappings'];
  const add = musicCordsFor({ ...settings, audioMappings: am }, areas).filter(m => m.role !== undefined && roles.includes(m.role));
  return [...maps, ...add];
}

/**
 * What picking a band in Plate Spin's Driven by writes: the setting, and the
 * spin cord the motor actually reads (38x-2). One function so the select and
 * `npm run musichands` cannot part ways: written in the component only, a
 * select that had stopped rewiring the cord left every check green.
 */
export function drivenBy(settings: VisualizerSettings, feature: AudioFeature): Pick<VisualizerSettings, 'audioMappings' | 'sceneMappings'> {
  return {
    audioMappings: { ...settings.audioMappings, rotation: feature },
    sceneMappings: withMusicRoute(settings, SPIN_ROUTE, feature, null),
  };
}

/**
 * What each master is worth this frame, written into `out` (reused by the
 * caller: one object for the show): Sound Drive as the music's hands always
 * read it (lib/soundLevels.ts musicHands, its 0.45 the 1x, times the
 * passage's loudness), Kick Bloom kept to its 0 to 4. With `hits`, Accent the
 * One's weight for the last kick it heard (areaCords.ts `accentOf`).
 */
export function setMasters(out: MasterGains, s: Partial<VisualizerSettings>, sound: { passage?: number } | null, hits?: { accent: { gain(amount: number): number } }): MasterGains {
  const impact = Number.isFinite(s.audioImpact) ? (s.audioImpact as number) : 0.45;
  out.audioImpact = musicHands(impact, sound?.passage);
  // Unpassaged Sound Drive (impact / 0.45) for areaAir, matching pre-cord kick bubbles (PLAN 38x-1).
  out.airDrive = Math.max(0, impact / 0.45);
  const kb = s.kickBloom;
  out.kickBloom = Number.isFinite(kb) ? Math.max(0, Math.min(4, kb as number)) : 1;
  // Bass Boost as the kick's gain (areaCords.ts kickBoost, PLAN 19ak-48), kept to the slider's travel as the bass's is.
  out.bassBoost = bassBoostGain(s.bassBoost);
  out.accent = hits ? hits.accent.gain(s.beatAccent ?? 0) : 1;
  out.soundImpact = Number.isFinite(s.soundImpact) ? Math.max(0, s.soundImpact as number) : 1;
  return out;
}

/** A new look's settings (New Look, New Palette): the defaults with the music's hands, as a new look answered the music before they were cords. */
export const NEW_LOOK: VisualizerSettings = withMusicCordsOnce(DEFAULT_SETTINGS);
