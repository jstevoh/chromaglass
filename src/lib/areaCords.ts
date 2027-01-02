/**
 * Areas that listen for themselves (PLAN 25h): a patch cord aimed at one area
 * of the dish, so a kick works one pool and the mids another.
 *
 * Why this exists. The owner, 2026-10-24: the presets want more complexity,
 * more varied palettes, and parts of the canvas answering the music. Areas
 * (lib/plateAreas.ts) already took the music's hands by band, a kick's ring in
 * the bass well and the mid's stream round the mid pool, but every patch cord
 * moved one number for the whole plate: a kick on Turbulence stirred all of it
 * at once. Imaginando's VS gives each of its layers its own modulation, so a
 * kick drives one and the melody another; the plate's layers are its areas.
 *
 * ## What a cord can do in one place
 *
 * What a projectionist does to one place on a dish, and nothing else:
 *
 *   - **Heat** (`areaHeat`): a heat source held under the spot, a candle or a
 *     hot-air gun. It is heat put into the liquid, in kelvin (the plate's
 *     temperature is in kelvin since PLAN 18f), which the solver then carries,
 *     spreads and cools like the lamp's own (Newton cooling, about 12 s).
 *     What warm liquid does on the plate is what 18f gave it: on an upright
 *     plate it rises (Boussinesq), and in the thin gap it is runnier (water's
 *     viscosity falls about 2% a kelvin; 18f-4 names that this is put on the
 *     whole mobility rather than on the water layer, a shortcut). The surface
 *     pulled away from a warm spot, which is most of what a projectionist's
 *     heat is for, is thermal Marangoni, reverted with 18f and open as 18f-2:
 *     until it lands a heat cord on a level plate warms the pool and thins it,
 *     and opens no hole. Named in the PR, and in PLAN 25h-1.
 *   - **Stir** (`areaStir`): a paddle drawn round in the pool. It is a solid
 *     in the layer (lib/handSolid.ts, the Finger's own Brinkman penalisation),
 *     moving round a circle inside the area at a speed the cord sets, so the
 *     flow is whatever a paddle there makes: the pool is folded and what is
 *     outside it is pushed only as far as a real paddle's wake reaches. Not a
 *     force painted on the cells (a radial push the thin gap's projection
 *     takes out whole, measured in the lab: lib/squish.ts BassPress has the
 *     story) and never a swirl of the whole plate. A gated cord turns the
 *     paddle the other way on each hit, as a hand folds back and forth.
 *   - **Pour** (`areaPour`): dye released into the area from
 *     one of its bottles, its own colour family (`PlateArea.dyes`), as much
 *     as the cord is open. Real dye, laid as every pour is, so it mixes and is
 *     carried as the plate's dye is. It is held under the look's fill as
 *     every music pour is (the regulator, PLAN 28d-A), but a gated pour, a
 *     bottle tipped on a hit, still lands on a full plate, which turns over
 *     (`lay`, and `hitRoomOf` in lib/dyeTarget.ts).
 *   - **Bottle** (`areaHue`): which of the area's bottles its pours come from
 *     next. A pigment does not change colour where it lies, so this changes
 *     nothing on the plate by itself: it picks the bottle the next pour, kick
 *     ring or drop in that area is drawn from (`picked`, which the
 *     visualizer's areaCycle reads for the music's own hands there). On the
 *     lead's note (`noteClass`, PLAN 25i) the note picks it, the colour
 *     organ's way: each of the twelve has its bottle.
 *
 * ## An area of a reagent (PLAN 25i)
 *
 * Where an area's liquid is a reagent (Acid, Base, BZ Activator: what changes
 * the colour by its chemistry, not by being coloured), its pour is a drop of
 * that liquid, one a hit, as a pipette lets one go, and no dye at all: on Red
 * Cabbage the snare's acid turns the indicator pink in its well and the kick's
 * base turns it green in the other, and where they meet they cancel; a
 * drop of activator in a BZ gel (Chemical Clock's places, which the kick's
 * own hand touches in turn) fires it and a wave runs out. The colour is the chemistry's, and no hue is turned. It was the area's
 * dye before, so Red Cabbage's snare poured pink cabbage juice into its acid
 * well, a painted pink and not the indicator answering.
 *
 * A setting the solver reads (Turbulence, Viscosity, the Dimmer) is one number
 * per plate, a uniform in the shaders, and making each of them a field over
 * the plate would be a texture per setting in every pass that reads it. These
 * four are what the plate already takes per cell, the deltas every hand and
 * pour lays, so an area cord is a hand in that place rather than a field of a
 * setting. Nothing here moves the frame: each act stays inside its area.
 *
 * ## The gate
 *
 * A cord follows its reading, so on a live room it fires on every boom. The
 * least of PLAN 30a a cord needs to fire on the instrument: a threshold, an
 * attack and a release. The gate opens when the reading crosses the threshold
 * (once: it closes again only `GATE_HYSTERESIS` below, so a reading dithering
 * on the line is one hit, not twenty), rises to the hit's height over the
 * attack and falls from it over the release once closed. With none of the
 * three set the cord follows its reading exactly as every cord before it did.
 *
 * Arithmetic only, no DOM or GPU, so `npm run areacords` drives it with
 * readings it made up, and the lab lays what it returns on the real solver.
 */
import type { AreaTarget, CordMaster, SceneMapping } from '../types';
import { areaFamily, type PlateArea } from './plateAreas.ts';
import { BandRange } from './audioFeatures.ts';
import { isClassFeature } from './hitSource.ts';
import { DEFAULT_LIQUID_TYPES } from '../bottles.ts';
import { hitRoomOf, pourRoomOf } from './dyeTarget.ts';
import { DROP_AMOUNT } from './dropImpact.ts';
import { scatterBloom } from './kickBloom.ts';
import { discHeat, discDye, type Disc } from './areaDisc.ts';
import { puffAt, type PlateView, type Puff } from './areaBreath.ts';
import { AirSong, Straw } from './airSong.ts';
import { stoneAt, STONE_FLOW, STONE_HIT, STONE_STEP } from './airStone.ts';
import { drum, layThread, newNeedle, strokeOn, threadCells, walkOn, NEEDLE_DRAG, type Needle } from './needleStroke.ts';
import { BLOW_STRENGTH } from './handCarry.ts';
import { hypot } from './hypot.ts';

/*
  The hands (PLAN 25h; the whole plate and the press, 38v-1).

  What a projectionist does to the liquid, and the one list a cord's
  destination is drawn from when it acts on the liquid rather than turning a
  dial: a new actuator is one more entry here, one more case in `lay`, and
  one more method on the sink, and every source the patch bay has (the
  sound, the bands, the hits, the room, a film, an LFO) can drive it at once.
  Aimed at an area a hand works there; aimed at no area it works the whole
  plate, whose bottles are the look's dyes (`plateArea`). So the music's own
  hands, which until 38v-1 were a block in the frame loop that no one could
  see or pull out, are cords on these, laid on every look (lib/musicCords.ts).
*/
/** The things a hand does, in the order the patch bay lists them. `label` in an area, `plate` on the whole plate. */
export const AREA_TARGETS: readonly { key: AreaTarget; label: string; plate: string; hint: string }[] = [
  { key: 'areaHeat', label: 'Heat here', plate: 'Heat', hint: 'a heat source under the liquid' },
  { key: 'areaStir', label: 'Stir here', plate: 'Stir', hint: 'a paddle drawn round in the liquid' },
  { key: 'areaPour', label: 'Pour here', plate: 'Pour', hint: 'dye, or liquid from a dropper, from the bottles' },
  { key: 'areaHue', label: 'Bottle here', plate: 'Bottle', hint: 'which bottle pours next' },
  { key: 'areaPress', label: 'Press here', plate: 'Press', hint: 'a palm pressing the glass down on the liquid' },
  { key: 'areaBlow', label: 'Blow here', plate: 'Blow', hint: 'a puff of air blown across the liquid through a straw' },
  { key: 'areaAir', label: 'Air here', plate: 'Air', hint: 'bubbles released into the liquid on a hit' },
  { key: 'areaStone', label: 'Air stone here', plate: 'Air stone', hint: 'a stream of small bubbles from one place, that go back into the liquid' },
  { key: 'areaNeedle', label: 'Needle here', plate: 'Needle', hint: 'a needle dipped in dye and drawn across, leaving a thread' },
];
const AREA_TARGET_KEYS: ReadonlySet<string> = new Set(AREA_TARGETS.map(t => t.key));
export const isAreaTarget = (s: unknown): s is AreaTarget => typeof s === 'string' && AREA_TARGET_KEYS.has(s);
/** A cord aimed at an area: an area index and one of the hand's acts. Neither alone is one. */
export const isAreaCord = (m: SceneMapping): boolean =>
  typeof m.area === 'number' && Number.isInteger(m.area) && m.area >= 0 && isAreaTarget(m.setting);
/** A hand on the whole plate: one of the hand's acts and no area (PLAN 38v-1). */
export const isPlateHand = (m: SceneMapping): boolean => m.area === undefined && isAreaTarget(m.setting);
/** Any cord that is a hand, in an area or on the whole plate. */
export const isHandCord = (m: SceneMapping): boolean => isAreaCord(m) || isPlateHand(m);

/*
  Which plate each hand cord works (PLAN 25h-3), filled into `out[li]`, one
  list a plate, cleared first. A cord pinned to a plate (`layer` a number)
  works that plate, in that plate's own areas, even when a back plate has a
  look of its own. An unpinned cord (`layer` unset or 'all') works the plate
  being played (`active`); but when that is a back plate (active 1 or more)
  and the back plates have a look of their own (`backOwnLook`, the frame
  loop's backDyesRef set), an unpinned area cord is skipped, because its area index was
  written against the front look's areas and would land in a different place
  in the back look's. A whole-plate hand has no index, so it still goes.

  Lifted out of the frame loop (stepMusic) unchanged so `npm run areacords`
  reads the routing the plate runs, not a copy of it; the loop still calls it
  only when the cords, the active plate, `backOwnLook` or the plate count
  change. The "is the played plate a back plate" decision is made here, not
  by the caller, so the check reads that decision too (a caller that passed
  its own answer could get it wrong where no check looks).
*/
export function routeHandCords(
  cords: readonly (SceneMapping | null | undefined)[], active: number, backOwnLook: boolean, plates: number, out: SceneMapping[][],
): void {
  const own = active >= 1 && backOwnLook;
  for (let li = 0; li < plates; li++) (out[li] ??= []).length = 0;
  for (let i = 0; i < cords.length; i++) {
    const m = cords[i];
    if (!m || !isHandCord(m)) continue;
    if (typeof m.layer === 'number') {
      const li = Math.round(m.layer);
      if (li >= 0 && li < plates) out[li].push(m);
    } else if (active >= 0 && active < plates) {
      if (own && isAreaCord(m)) continue;
      out[active].push(m);
    }
  }
}

/**
 * The whole plate as an area: its middle, out to its rim, its bottles the
 * look's `dyes` dyes (indices 0 to dyes − 1 into the look's working set, which
 * the caller's colour turns into a palette entry). The liquid is the look's
 * own (`liquid`), which a slug's dose pours from the look's bench.
 */
export function plateArea(dyes: number, liquid = 'water'): PlateArea {
  const n = Math.max(1, Math.floor(Number.isFinite(dyes) ? dyes : 1));
  return { x: 0.5, y: 0.5, r: 0.5, liquid, dye: 0, dyes: Array.from({ length: n }, (_, k) => k), band: 'any' };
}
/** The index a whole-plate hand's acts carry in place of an area's. */
export const PLATE_INDEX = -1;

/*
  The masters (PLAN 38v-1): dials a cord can ride, each a gain on its
  reading. Sound Drive is the music's hands' master as it always was, over its
  0.45 "1x" and times the passage's loudness (lib/soundLevels.ts musicHands:
  a breakdown pours less than the groove); Kick Bloom is the kick's pour's,
  0 to 4 with 1 the bloom every look threw. A cord riding none reads as it
  always did.
*/
export const CORD_MASTERS: readonly { key: CordMaster; label: string }[] = [
  { key: 'audioImpact', label: 'Sound Drive' },
  { key: 'kickBloom', label: 'Kick Bloom' },
];
/**
 * What the masters are worth this step, by key (the caller's: the visualizer
 * reads the settings and the passage), and Bass Boost as the kick's gain
 * (`kickBoost` below; not a master a cord names, so not in CORD_MASTERS).
 * Sound Impact is in every reading already; it is here for the one hand that
 * blows without a reading, a build's swell and a drop's breath (57-31).
 */
export type MasterGains = Partial<Record<CordMaster, number>> & { bassBoost?: number; airDrive?: number; soundImpact?: number; accent?: number };
/*
  Bass Boost on the kick (PLAN 19ak-48). The slider is a gain on every hand
  that reads the bass (PLAN 27g, `npm run bassboost`): the reading taken back
  off it and the boost laid on the force, so turning it up presses harder and
  never pins the hand. Since PLAN 57-1 the seven silent looks' press (Classic
  among them) is a squeeze on the kick's onset (`kickSqueeze`), a 'hits' cord,
  and the boost reached only 'sound' cords on the bass, so on those looks the
  slider did nothing to the press at all. The kick is the bass's own onset,
  so a hand on it takes the boost as a bass hand does: as a gain on what
  passes its gate, as the masters are (never on the reading the gate opens
  on, which would lower its threshold and hear more kicks: the slider is a
  gain on the hand, not a retune of the ear, bassboost line 4). 1, and so
  today's hands to the bit, at the slider's 1x.
*/
export function kickBoost(m: SceneMapping, gains: MasterGains | undefined): number {
  if (m.feature !== 'kickHit' || m.source !== 'hits') return 1;
  const b = gains?.bassBoost;
  return Number.isFinite(b) ? Math.max(0, b as number) : 1;
}
/*
  Accent the One on the kick's press (PLAN 57-34). The setting weighs each kick
  by where it falls in the song's bar (lib/barGrid.ts) and scaled the plate's
  own two answers, Beat Squeeze and Plate Rock. On the looks whose palm is a
  cord on the kick (`kickSqueeze`: Classic, the foams, the moiré looks) that
  palm is the bigger press of the two, and it came down alike on every kick
  whatever the setting said: the dial looked broken on Classic. So it scales
  what passes this gate as well, as Bass Boost does and for the same reason:
  the kick is heard as it was, and the hand is what changes. Only the press:
  the drops a kick pours are the song's colour, and a bar with three of its
  four kicks unpoured is a duller plate, not a better phrased one. Exactly 1
  with the setting at 0, and while the bar is not known.
*/
export function accentOf(m: SceneMapping, gains: MasterGains | undefined): number {
  if (m.setting !== 'areaPress' || m.feature !== 'kickHit' || m.source !== 'hits') return 1;
  const a = gains?.accent;
  return Number.isFinite(a) ? Math.max(0, a as number) : 1;
}
/** A cord's masters multiplied, 1 with none. */
export function masterGain(m: SceneMapping, gains: MasterGains | undefined): number {
  if (!m.masters || m.masters.length === 0) return 1;
  let g = 1;
  for (const k of m.masters) {
    const v = gains?.[k];
    g *= Number.isFinite(v) ? Math.max(0, v as number) : 1;
  }
  return g;
}

/**
 * Sound Drive for an `areaAir` cord without `sound.passage` (PLAN 38x-1).
 * Pre-cord kick bubbles read `Math.min(1, audioImpact / 0.45)` directly, not
 * the passage-scaled `musicHands`, so during `simulatedMusic`'s verse/break
 * after a chorus (where `passage` dips to ~0.46) using `audioImpact` dropped
 * `drive` from 1 to 0.565 and cut Classic's release share from ~45% to 20% in
 * `npm run kickbubbles`.
 */
function airMasterGain(m: SceneMapping, gains: MasterGains | undefined): number {
  if (!m.masters || !m.masters.includes('audioImpact')) return masterGain(m, gains);
  const raw = gains?.airDrive;
  if (!Number.isFinite(raw)) return masterGain(m, gains);
  let g = Math.max(0, raw as number);
  for (const k of m.masters) {
    if (k === 'audioImpact') continue;
    const v = gains?.[k];
    g *= Number.isFinite(v) ? Math.max(0, v as number) : 1;
  }
  return g;
}

/*
  The hand's numbers, at a cord at full depth and full reading.

  Heat: 1.5 K/s. The lamp heats dark dye at 0.06 K/s (PLAN 38f-3, heatSlots:
  a kilowatt a square metre into the 2 mm sandwich of water and two glasses);
  a hot-air gun a hand holds under a dish puts many times that into a spot.
  The plate loses it to the air at Heat Decay's time constant (38f-3: about
  a minute and a half at 0.99, under a minute at 0.98), so a held full cord
  climbs toward 1.5 K/s times that, past the 50 K the heat's readers clamp at
  (18f's mobility is 36% runnier water at 18 K), and a kick's envelope of a
  few tenths of a second adds a few tenths of a kelvin that a run of kicks
  builds on.

  Stir: one turn of the paddle in 1.2 s, round a circle 0.45 of the area's
  radius, the paddle 0.3 of it: a hand folding a pool, not whisking it. On
  Velvet's soap well (0.14 of a 192-cell plate) that is 12 cells round a
  circle in 1.2 s, about 60 cells a second, a dish of 30 cm stirred at
  10 cm/s.

  Pour: 1.5 of density a second over the area, eased to nothing over its rim
  as every act is. An area's laid pool is 3.2 deep at its middle (layAreas),
  so a second of a cord held open pours about half a pool's depth. It was
  laid over the middle 0.6 of the area first, and a Jellyfish bell (0.085 of
  the plate) then poured a disc under 1% of the plate, too small to count as a
  place in 25e's measure whatever was poured into it: the cord's value is the
  area's, so it is laid over the area.
*/
export const AREA_HEAT_RATE = 1.5;
export const AREA_STIR_TURN_S = 1.2;
export const AREA_PADDLE_ORBIT = 0.45;
export const AREA_PADDLE_R = 0.3;
export const AREA_POUR_RATE = 1.5;
export const AREA_POUR_SPREAD = 1;
/** How far inside its radius an area's act is whole; it eases to nothing over the rest. */
export const AREA_CORE = 0.7;
/** How far under the threshold a reading must fall to close the gate (0..1 of the reading). */
export const GATE_HYSTERESIS = 0.05;

/*
  A reagent's drop, at a cord at full depth on a full hit: two of the
  automation's doses (presetPlate.ts AUTO_DOSE, pourLiquid), a pipette
  squeezed hard. Laid at the area's middle and then round it a little
  further each hit (golden-angle steps out to half its radius), so a run of
  hits works the well and does not stack every drop on one cell.
*/
export const AREA_DROP = 2;
/**
 * A one-drop slug's walk over the hand's reach, one step a hit: the two fractions (the plane's own
 * golden ratio, 1/p and 1/p^2 for p^3 = p + 1) turn it and carry it out, and never come back to a
 * spot. Golden-angle rings that start over every eight hits, as the reagents' do, were tried first
 * and came back to the middle: 11 of 40 hits over one cell, where this lays 10 and spreads further the longer it runs.
 */
const LONE_DROP_TURN = 0.5698402910, LONE_DROP_OUT = 0.7548776662;
/** The liquids whose colour is their chemistry's: they pour as themselves, never as dye. */
const REAGENTS: ReadonlySet<string> = new Set(DEFAULT_LIQUID_TYPES
  .filter(l => (l.behaviour?.acid ?? 0) !== 0 || (l.behaviour?.bz ?? 0) > 0).map(l => l.id));
/** Whether an area's pour is a drop of its reagent rather than its dye. */
export const reagentArea = (a: PlateArea): boolean => REAGENTS.has(a.liquid);
/*
  The share of the music's own colour that lands in an area: none in an area
  of a reagent, all of it anywhere else (PLAN 25i-10). The cords above were
  made reagent-only in 25i; the visualizer's own hands on the music were not.
  On an area look every band's pour lands in an area in that area's dye: the
  kick's bloom (5 to 11 droplets a kick, lib/kickBloom.ts), the bass's pulse
  in its middle, the mid's stream, the treble's sparks, the energy's swell,
  and the automation's drops. Chemical Clock's three places are all activator
  and all on the bass, so every kick threw a cluster of droplets of a pool's
  dye onto the gel at one of them; a gel stands still (Global Speed 0.024,
  Thick), so nothing carried them off, and kick after kick they piled into
  dark green and teal clusters at the places (the owner, on the live stream,
  2026-11-10: "flower like bubble things", in the upper right where the
  second place is). A projectionist touching a BZ dish with a wire or a drop
  of bromous acid adds no colour: the ring that runs out is the ferroin
  turning blue. Red Cabbage's wells had the same fault, painted pink and
  green over the indicator's. So the hands still land where they did, with
  the same splash and push and the same drop of the reagent (`doseArea`),
  and only the colour they carried is taken off.
*/
export const musicDyeIn = (a: PlateArea | null): number => (a && reagentArea(a) ? 0 : 1);

/** How much of an act lands at distance `d` from an area's middle, of radius `r`: whole inside AREA_CORE, eased to 0 at the rim. */
export function areaWeight(d: number, r: number): number {
  const inner = AREA_CORE * r;
  if (d <= inner) return 1;
  if (d >= r) return 0;
  const t = (r - d) / (r - inner);
  return t * t * (3 - 2 * t);
}

/**
 * Has this cord a gate, or does it follow its reading?
 *
 * Explicit `mode: 'gate'` always gates and `mode: 'follow'` always follows
 * (PLAN 30a). When `mode` is absent on an area cord (or in `CordGate.step`
 * directly), any of `threshold`, `attack` or `release` turns the gate on, as
 * PLAN 25h shipped it.
 */
export const gated = (m: SceneMapping): boolean =>
  m.mode === 'gate' || (m.mode !== 'follow' && (m.threshold !== undefined || m.attack !== undefined || m.release !== undefined));

/** A gated cord's threshold as its gate reads it: 0..1, 0 when it has none. */
const gateThreshold = (m: SceneMapping): number => Math.max(0, Math.min(1, m.threshold ?? 0));

/**
 * One cord's gate and envelope (the least of PLAN 30a).
 *
 * Linear in each direction, a synth's AR envelope: open, it climbs at the
 * hit's height over `attack` seconds, so it reaches the height in exactly the
 * attack; closed, it falls from that height to nothing over `release`. The
 * height is the most the reading reached while the gate was open, so a hard
 * kick opens it further than a soft one. An attack or release of 0 is a step.
 *
 * A softer hit that opens it again while a harder one is still falling lets
 * that fall go on, at the harder hit's own pace, until it meets the softer
 * hit's height. The envelope took the softer height as its ceiling at once
 * before, a step down of up to the whole difference: on the projector
 * (2026-12-24) Lava Lamp's bulb dropped 6.2% between two readings there, and
 * 1.3 to 1.5% a picture since.
 */
export class CordGate {
  env = 0;
  open = false;
  /** Times the gate opened. */
  fires = 0;
  private height = 0;
  /** The height the envelope last stood at or climbed to: what its fall is paced by. */
  private from = 0;
  /*
    `stepIn`'s inputs (PLAN 50c-7c-8): the reading, and the cord's threshold
    held to 0..1 and attack and release at 0 or more, written here by the
    caller and read by the step, not passed. A fraction handed to a call V8
    does not inline is a new boxed number, and the area hands step every
    gate on every solver step, up to 120 a second: the reading alone was a
    box a cord a step. The patch bay writes them too, from the numbers it
    holds a cord (sceneMap.ts `BAY_NUMS`, PLAN 50c-7d-3); `step` reads them
    off the cord, as it always did, for a one-off read and the checks. They
    start as fractions so each field is held as a number from the first.
  */
  x = 0.5;
  th = 0.5;
  attack = 0.5;
  release = 0.5;

  step(reading: number, dt: number, m: SceneMapping): number {
    this.x = reading;
    if (!gated(m)) { this.stepIn(dt, false); return this.env; }
    this.th = gateThreshold(m);
    this.attack = Math.max(0, m.attack ?? 0);
    this.release = Math.max(0, m.release ?? 0);
    this.stepIn(dt, true);
    return this.env;
  }

  /** The step on `x`, `th`, `attack` and `release` as written; it answers in `env`, as a returned fraction would be boxed too. */
  stepIn(dt: number, isGated: boolean): void {
    const x = Number.isFinite(this.x) ? this.x : 0;
    if (!isGated) { this.env = x; return; }
    const th = this.th, attack = this.attack, release = this.release;
    if (!this.open && x > th) { this.open = true; this.fires++; this.height = x; }
    else if (this.open && x < th - GATE_HYSTERESIS) this.open = false;
    if (this.open) this.height = Math.max(this.height, x);
    const floor = this.open ? this.height : 0;
    if (this.env > floor || !this.open) {
      this.env = release > 0 ? Math.max(floor, this.env - this.from * dt / release) : floor;
    } else {
      this.env = attack > 0 ? Math.min(this.height, this.env + this.height * dt / attack) : this.height;
      this.from = this.height;
    }
  }
}

/** What a cord did this step, in one area. */
export interface AreaAct {
  cord: SceneMapping;
  area: PlateArea;
  index: number;
  /** The cord's place in the list the step was handed: where `lay` finds its numbers (PLAN 50c-7c-8). */
  slot: number;
  target: AreaTarget;
  /** The envelope times the cord's depth: −1..1 at full. */
  amount: number;
  /** Its state's key: what the cord is, and its turn among cords alike. */
  key: string;
  /** A pour cord whose gate opened this step: how big a drop (depth × the hit), else 0. */
  drop: number;
  /** The same hit, not held under 1: how big a slug a gated pour with a `volume` lays (38v-1). */
  hit?: number;
}

/** Where an area's acts are laid: grid cells of a `size`-cell plate. */
export interface AreaSink {
  /** Heat into the cell, in kelvin. */
  heat(x: number, y: number, kelvin: number): void;
  /** Dye into the cell: `amount` of density in colour `rgb` (0..1, as the palette has it). */
  dye(x: number, y: number, amount: number, rgb: { r: number; g: number; b: number }): void;
  /** A paddle `r` cells in radius at (x, y), that moved (mx, my) cells this step. */
  paddle(x: number, y: number, r: number, mx: number, my: number): void;
  /** A thin solid `r` cells in radius drawn along `(x0, y0) → (x1, y1)` in unrounded plate cells (PLAN 62-1h). */
  along?(x0: number, y0: number, x1: number, y1: number, r: number): void;
  /** A drop of a liquid (a bottle's id) at (x, y): `strength` of the automation's doses. */
  liquid?(x: number, y: number, id: string, strength: number): void;
  /**
   * Liquid from a dropper (38v-1): `amount` of a drop's dye (lib/dropImpact.ts
   * units, `DROP_AMOUNT` a whole drop) in colour `rgb` at (x, y), brought in
   * with its volume as every drop is on a thin gap (sim/dropSplash.ts); a
   * trickle under half a drop is held at the tip until a drop falls (Tate's
   * law). `slug` is a drop let go on a hit, laid as a drop whatever the
   * look's pour style; otherwise the look's own style (its dropper, spray).
   */
  drop?(x: number, y: number, amount: number, rgb: { r: number; g: number; b: number }, slug: boolean): void;
  /** A dose of the bottle's own liquid at (x, y), `strength` of the automation's doses: an area's, or the look's bench with `area` null. */
  dose?(x: number, y: number, strength: number, area: PlateArea | null): void;
  /** A step of breath from a straw at (x, y), `r` cells across its footprint, blowing along (dx, dy) at `share` of a firm breath's drag (57-20). */
  blow?(x: number, y: number, r: number, dx: number, dy: number, share: number): void;
  /** `gas` hits' worth of gas into the air stone lying at (x, y) (57-25, lib/airStone.ts). */
  stone?(x: number, y: number, gas: number): void;
}

/** How a hand's acts are laid this step, beyond what every act takes (38v-1). */
export interface LayOptions {
  /**
   * The plate's pace, which a dropper's pour is held by: how far the liquid
   * moves in a step against the fastest a step may move it, at sixty steps a
   * second (the visualizer's `dt / 0.05`). A slow look, a gel, pours slower,
   * as the music's hands always did (PLAN 28d-A names it a regulator, not a
   * hand's law). 1 by default.
   */
  pace?: number;
  /** The dice a slug's drops are scattered with, 0..1 (the plate's music stream); a fixed walk without. */
  dice?: () => number;
  /** Which of `PlateArea`s the acts' `area` is the whole plate, for the caller's colour and dose. */
  plate?: PlateArea | null;
  /** What of the plate the picture shows, for the hands that stay in sight (57-20d): the plate itself (`viewHalfW`, `viewHalfH`, `plateAngle`). */
  view?: PlateView | null;
}

/** Where the press of this step's strongest Press act is (38v-1), or null with none on. */
export interface PressAt { x: number; y: number; r: number; depth: number }

/**
 * The strongest Air act that opened this step (PLAN 38x-1), handed from
 * `stepMusic` to `stepDish` so the bubbles read the cord's hit, Sound Drive
 * and reach without reading the sound outside the patch bay.
 */
export interface AirAt { drive: number; fired: boolean; x: number; y: number; r: number }

/** What of a plate an area's acts are laid through: the visualizer's FluidSimulation has all three. */
export interface AreaFluid {
  addTemp(x: number, y: number, kelvin: number): void;
  addDensity(x: number, y: number, amount: number, r: number, g: number, b: number): void;
  fingerDrag(x: number, y: number, radius: number, strength: number, dx: number, dy: number, phase?: boolean, moved?: { x: number; y: number }): void;
  /** A thin solid drawn along `(x0, y0) → (x1, y1)` in unrounded plate cells, radius in `fingerDrag`'s units (PLAN 62-1h). */
  fingerAlong?(x0: number, y0: number, x1: number, y1: number, radius: number): void;
  /** The Blow tool's air on the film, and its hand on a ferrofluid where there is no film (57-20). */
  blowWind?(x: number, y: number, radius: number, strength: number, dx: number, dy: number): number;
  blowPhase?(x: number, y: number, radius: number, strength: number, dx: number, dy: number): void;
}

/**
 * The sink the app lays through, and the lab too (`npm run areacords` hands it
 * a stand-in with the same three methods), so what the check measures is laid
 * by the same code the plate's loop runs. A paddle is the Finger's solid
 * (fingerDrag; its radius in the 128-cell units the tools take, `gridScale`
 * cells each), and like the automation's stroke it leaves a ferrofluid where
 * it is (`phase` false). `pour` is how a bottle is poured on that plate
 * (sim/tools.ts pourLiquid, which needs the window this file must not), for
 * an area of a reagent.
 */
export function fluidSink<F extends AreaFluid>(f: F, gridScale: number, pour?: (f: F, id: string, x: number, y: number, strength: number) => void): AreaSink {
  return {
    liquid: pour && ((x, y, id, s) => pour(f, id, x, y, s)),
    heat: (x, y, k) => f.addTemp(x, y, k),
    dye: (x, y, amount, c) => f.addDensity(x, y, amount, c.r, c.g, c.b),
    paddle: (x, y, r, mx, my) => f.fingerDrag(Math.round(x), Math.round(y), r / gridScale, 0.1, mx, my, false, { x: mx, y: my }),
    along: f.fingerAlong && ((x0, y0, x1, y1, r) => f.fingerAlong!(x0, y0, x1, y1, r / gridScale)),
    // Whole cells: off the thin gap the breath falls back to a push laid cell by cell.
    blow: f.blowWind && ((x, y, r, dx, dy, share) => {
      const u = Math.round(x), v = Math.round(y), radius = r / gridScale, strength = BLOW_STRENGTH * share;
      f.blowPhase?.(u, v, radius, strength, dx, dy);
      f.blowWind!(u, v, radius, strength, dx, dy);
    }),
  };
}

interface CordState {
  key: string; seenGen: number;
  gate: CordGate; band: BandRange; bandTo: BandRange | null; angle: number; dir: number;
  /** Where this hand's roam starts on its path (38v-1): its key's own, so two hands roam apart. */
  phase: number;
  /** How far open an air stone's valve last was, so a hat on top of a hat is heard (57-25). */
  heard: number;
  /** The bottle a gated pour took up when its gate opened, which it pours from until the next opening. */
  held: number | null;
  /** When a gated roaming palm came down, on the roam's clock: it stays where it landed until it lifts. Null while it is up. */
  landed: number | null;
  /** A Blow cord's straw (57-31), made when it first blows. */
  straw: Straw | null;
  /** The needle this hand draws (62-1), made on its first stroke. */
  needle: Needle | null;
}
/*
  Music role cords are keyed by their role, act, area and liquid rather than
  by their reading (PLAN 38x-7), so crossing a route during a look fade (or
  landing on the arriving look's cord at k = 1) keeps the same CordState
  (gate, envelope, held bottle, phase, paddle angle, BandRange).
*/
const keyOf = (m: SceneMapping): string =>
  m.role
    ? `role:${m.role}|${m.setting}|${m.area}|${m.liquid ?? ''}`
    : `${m.source ?? 'room'}|${m.source === 'bands' && m.band ? `${m.band[0]}-${m.band[1]}` : m.feature}|${m.setting}|${m.area}|${m.liquid ?? ''}`;

/**
 * Every area cord of a look, stepped and laid.
 *
 * Held across frames because a gate and a paddle have a state: its envelope,
 * where the paddle is round its circle and which way it is turning. Keyed by
 * what the cord is, not where it sits in the list, so a cord added or removed
 * leaves the others' envelopes alone; a cord gone from the list is forgotten.
 */
/*
  A cord's numbers, read once a cord list into a Float64Array the hands own
  (PLAN 50c-7c-8). Every look writes its cords as object literals with the
  keys each needs (a pour's volume and wander, a gate's threshold and
  release), so the step's reads of them meet a dozen shapes and V8 reads
  them through its generic path, which hands back a field holding a
  fraction as a new boxed number on every read: `m.depth`, `reachOf`'s size,
  `dropperOf`'s volume (read four times a step on each dropper), the wander,
  a gate's threshold, attack and release. On Poster's five following cords
  that was most of the 649 B a step `eargc` read after 50c-7c-6, and more on
  the gated hands. Read here when `keysFor` keys a new list (a look change,
  an edit, or each frame of a look fade, which builds its cords again), and
  by slot on every step and lay.
*/
const N_DEPTH = 0, N_REACH = 1, N_WANDER = 2, N_ROAM = 3, N_VOLUME = 4, N_DROPS = 5, N_BOTTLE = 6, N_GATED = 7, N_THRESH = 8, N_ATTACK = 9, N_RELEASE = 10, N_FADE_K = 11, N_AT_X = 12, N_AT_Y = 13;
const CORD_NUMS = 14;
/** How many places `lay` keeps apart in a step; palms past that are one hand, the deepest, as all were. */
export const PRESS_SPOTS = 4;
const SPOT_NUMS = 4;

type ReadingFadeEnd = NonNullable<SceneMapping['readingFade']>['from'];
function writeFadeEnd(dst: SceneMapping, base: SceneMapping, end: ReadingFadeEnd): void {
  dst.source = end.source;
  dst.feature = end.feature;
  dst.band = end.band;
  dst.gain = end.gain;
  dst.setting = base.setting;
  dst.depth = base.depth;
  dst.layer = base.layer;
  dst.area = base.area;
  dst.mode = base.mode;
  dst.masters = base.masters;
  dst.role = base.role;
  dst.liquid = base.liquid;
}

function readCordNums(m: SceneMapping, out: Float64Array, o: number): void {
  out[o + N_DEPTH] = m.depth;
  out[o + N_REACH] = reachOf(m);
  out[o + N_WANDER] = Math.max(0, Math.min(1, Number.isFinite(m.wander) ? m.wander as number : 0));
  out[o + N_ROAM] = (m.wander ?? 0) > 0 ? 1 : 0;
  out[o + N_VOLUME] = dropperOf(m);
  out[o + N_DROPS] = Math.max(1, Math.min(16, Math.round(Number.isFinite(m.drops) ? m.drops as number : 1)));
  const off = m.bottle;
  out[o + N_BOTTLE] = Number.isFinite(off) && off ? Math.round(off as number) : 0;
  const g = gated(m);
  out[o + N_GATED] = g ? 1 : 0;
  out[o + N_THRESH] = g ? gateThreshold(m) : 0;
  out[o + N_ATTACK] = g ? Math.max(0, m.attack ?? 0) : 0;
  out[o + N_RELEASE] = g ? Math.max(0, m.release ?? 0) : 0;
  const rf = m.readingFade;
  out[o + N_FADE_K] = rf && Number.isFinite(rf.k) ? Math.max(0, Math.min(1, rf.k)) : -1;
  /*
    The place only of a hand that has one (`hasSpot`, the rule the desk and the
    phone show the Spot by). A straw goes round the dish as the song puts it,
    and a cord keeps its `at` when its control is changed, so a Press at the
    snare's corner turned into a Blow carried the whole breath 0.35 of the
    radius to the left with no slider left on its row to say so (PLAN 57-24b).
  */
  const at = hasSpot(m) ? cleanPlace(m.at) : undefined;
  out[o + N_AT_X] = at ? at[0] : 0;
  out[o + N_AT_Y] = at ? at[1] : 0;
}

export class AreaHands {
  private readonly state = new Map<string, CordState>();
  // Dense array + generation stamp avoid per-step MapIterator and [k, s] tuple allocations (PLAN 50c-7c-4).
  private readonly entries: CordState[] = [];
  private readonly twins = new Map<string, number>();
  private layers: Map<number, AreaHands> | null = null;
  private stepGen = 0;
  /** This step's acts, for `lay` and for a check to read. */
  acts: AreaAct[] = [];
  /** Seconds the hands have stepped, the clock a roaming hand's path and the plate's bottle walk are read on. */
  t = 0;
  /** The press the last `lay` asked for (the strongest Press act), or null: the caller lays it on the glass. */
  pressAt: PressAt | null = null;
  /** The air release the last `lay` asked for (the strongest Air act that opened), or null (PLAN 38x-1). */
  airAt: AirAt | null = null;
  /** The one AirAt `lay` writes in place (no object a step), `airAt` pointing at it or null. */
  private readonly air: AirAt = { drive: 0.5, fired: false, x: 0.5, y: 0.5, r: 0.5 };
  /** Every distinct spot pressed by the last `lay` (up to `PRESS_SPOTS`, palms on one spot summed), written in place (PLAN 38x-3). */
  readonly presses: PressAt[] = [];
  /** The one PressAt `lay` writes in place (no object a step), `pressAt` pointing at it or null. */
  private readonly press: PressAt = { x: 0, y: 0, r: 0, depth: 0 };
  /** Fixed pool of PressAt records backing `presses`, written in place with no per-step allocation. */
  private readonly pressPool: PressAt[] = Array.from({ length: PRESS_SPOTS }, () => ({ x: 0, y: 0, r: 0, depth: 0 }));
  /** The places pressed this step, `SPOT_NUMS` a place (x, y, reach, the depths summed): where palms on one spot add. Written in place, no object a step. */
  private readonly spot = new Float64Array(PRESS_SPOTS * SPOT_NUMS);
  /*
    Each cord's state key, built once for the list the settings hand over
    and not again every step (PLAN 50c-7c-6). `keyOf` is a template string
    of five fields and a twin's turn another, and the step built both for
    every cord on every solver step, up to 120 a second: with the act each
    cord pushed, about 500 B a cord a step, most of what the music's step
    made on Poster's cords. The settings hand the same array every step
    until something in them changes, and a cord is never written in place
    (sanitizeSettings and the look fade build new objects), so the list's
    identity and its elements' say the keys still hold.

    One list held, not a `WeakMap` of lists as the plan item first said: a
    look fade builds the cords again every frame, and a map would keep an
    entry and two arrays a frame for the collector to find; here a new list
    writes its keys over the old ones in arrays the hands already own, and
    makes only the key strings the step made before.
  */
  private keyedCords: readonly SceneMapping[] | null = null;
  private readonly keyedRefs: (SceneMapping | undefined)[] = [];
  /** `keyedCords`' keys by position, a twin's turn included, or null where the cord is no hand. */
  private readonly keys: (string | null)[] = [];
  /** `keyedCords`' numbers, `CORD_NUMS` a cord by position (`readCordNums`); grown, never shrunk. */
  private nums = new Float64Array(8 * CORD_NUMS);
  /** Reused reading descriptors for cords carrying `readingFade` (PLAN 38x-7), populated in `keysFor`. */
  private readonly fadeFrom: SceneMapping[] = [];
  private readonly fadeTo: SceneMapping[] = [];
  /*
    The acts' objects, kept and written in place (PLAN 50c-7c-6): a step
    hands out the first of them, so a step makes none once a look's hands
    have acted once. Every field is written every time, `hit` included (0
    where the act has none, which `lay` reads as `a.hit ?? a.drop` did with
    `drop` 0): a field that is sometimes undefined is held as a pointer, and
    every number then written to it is a new boxed number.
  */
  private readonly pool: AreaAct[] = [];
  /** The breath `lay` hands the sink, written in place as `disc` is (57-20). */
  private readonly puff: Puff = { x: 0.5, y: 0.5, r: 0.5, dx: 0.5, dy: 0.5, share: 0.5 };
  /** The song as every plate's straws hear it (57-31): the loop tells it once a step, before the hands. */
  song = new AirSong();
  private readonly stonePut = { x: 0.5, y: 0.5 };
  /** The disc `lay` hands discHeat and discDye, written in place (PLAN 50c-7c-8); its fields start as fractions, so each is held as a number. */
  private readonly disc: Disc = { cx: 0.5, cy: 0.5, R: 0.5, size: 0.5, k: 0.5 };
  /**
   * Where a gated dropper's slug lands this hit, read by `bloomAt` (PLAN 50c-7c-7), and in `x`, `y`
   * the place its last drop landed, which is where the bottle's own liquid is dosed. The two
   * start as fractions for the same reason `disc`'s do: so each is held as a number.
   */
  private readonly bloom: { sink: AreaSink | null; size: number; x: number; y: number; rgb: { r: number; g: number; b: number } } = { sink: null, size: 0, x: 0.5, y: 0.5, rgb: { r: 0, g: 0, b: 0 } };
  /** One drop of a slug, laid as a drop into `bloom`'s sink: one closure the hands own, not one a hit. */
  private readonly bloomAt = (x: number, y: number, amt: number): void => {
    const b = this.bloom;
    b.x = clampCell(x, b.size); b.y = clampCell(y, b.size);
    b.sink?.drop?.(b.x, b.y, amt, b.rgb, true);
  };
  /** The golden-ratio walk a gated dropper's slug is scattered by with no dice given (`walkDice` was a closure a hit). */
  private walkU = 0;
  private readonly walk = (): number => (this.walkU = (this.walkU + 0.618034) % 1);

  /**
   * Step every area cord by `dt` seconds. `read` is the cord's reading this
   * step times its source's master (the patch bay's own, sceneMap.ts
   * `cordReading`), or null when the source has nothing to say, which a gate
   * hears as silence; it is handed the cord's own `BandRange`, held here with
   * its gate so a dragged band's auto-range survives a look fade that builds
   * the cord's object again every frame. A cord aimed at an area the look does not have does
   * nothing, as a cord aimed at a plate not on the stage does nothing.
   *
   * `masters` are what a gated cord's masters are worth this step (38v-1):
   * `read` leaves them out of a gated cord's reading (sceneMap.ts liveValue)
   * and they scale what passes the gate here, so turning Kick Bloom or Sound
   * Drive down makes every kick's bloom smaller rather than lifting the
   * threshold over the kicks. The block this replaced threw a bloom on every
   * kick and scaled only its size; the review of this item found that with
   * the masters inside the reading, Kick Bloom under about 0.3 let no kick
   * through at all.
   */
  step(cords: readonly SceneMapping[] | undefined, areas: readonly PlateArea[] | null, read: (m: SceneMapping, band: BandRange) => number | null, dt: number, plate: PlateArea | null = null, masters?: MasterGains): AreaAct[] {
    const acts = this.acts, pool = this.pool;
    let n = 0;
    this.t += Number.isFinite(dt) && dt > 0 ? dt : 0;
    const gen = ++this.stepGen;
    /*
      `plate` is the whole plate as an area (plateArea), which a hand with no
      area works (38v-1); with none given those hands do nothing, as an area
      cord does on a look without areas.
    */
    if (cords && cords.length > 0 && (areas || plate)) {
      const keys = this.keysFor(cords);
      const nums = this.nums;
      for (let i = 0; i < cords.length; i++) {
        const k = keys[i];
        if (k === null) continue;
        const m = cords[i];
        const onPlate = isPlateHand(m);
        const area = onPlate ? plate : areas?.[m.area!];
        if (!area) continue;
        const index = onPlate ? PLATE_INDEX : m.area!;
        let s = this.state.get(k);
        if (!s) {
          s = { key: k, seenGen: gen, gate: new CordGate(), band: new BandRange(), bandTo: null, angle: 0, dir: 1, held: null, landed: null, phase: phaseOf(k), heard: 0.5, straw: null, needle: null };
          this.state.set(k, s);
          this.entries.push(s);
        } else {
          s.seenGen = gen;
        }
        const o = i * CORD_NUMS, fadeK = nums[o + N_FADE_K];
        let reading: number | null;
        if (fadeK >= 0) {
          // Crossfaded route (PLAN 38x-7): blend departing (1 - k) and arriving (k) readings into the one act.
          const rf = read(this.fadeFrom[i], s.band);
          const rt = read(this.fadeTo[i], s.bandTo ??= new BandRange());
          reading = rf === null && rt === null ? null : (rf ?? 0) * (1 - fadeK) + (rt ?? 0) * fadeK;
        } else {
          reading = read(m, s.band);
        }
        let amount: number, drop = 0, hit = 0;
        /*
          A note's name is not a level (hitSource.ts noteClass): no gate, and
          the class itself is the act, whatever the depth (which only says the
          cord is on). With nothing heard, nothing: the area's hands go back
          to turning through its family.
        */
        if (isClassFeature(m.feature)) {
          if (reading === null) continue;
          amount = Math.max(0, Math.min(1, reading));
        } else {
          const isGated = nums[o + N_GATED] === 1, depth = nums[o + N_DEPTH];
          const gate = s.gate, before = gate.fires;
          gate.x = reading ?? 0; gate.th = nums[o + N_THRESH]; gate.attack = nums[o + N_ATTACK]; gate.release = nums[o + N_RELEASE];
          gate.stepIn(dt, isGated);
          const v = gate.env;
          const opened = gate.fires > before;
          // A gated paddle turns back on each hit: a hand folding, not a motor.
          if (m.setting === 'areaStir' && isGated && opened && before > 0) s.dir = -s.dir;
          const g = isGated ? (m.setting === 'areaAir' ? airMasterGain(m, masters) : masterGain(m, masters)) * kickBoost(m, masters) * accentOf(m, masters) : 1;
          /*
            A pour scales its slug by the hit's strength, while air scales only
            by the cord's depth and masters (PLAN 38x-1): real kick onsets from
            HitSource cross threshold 0.3 at ~0.5–0.9, so multiplying air by
            reading dropped drive at Audio Impact 0.55 to 0.625 in kickbubbles
            and cut Classic's kick-bubble share from ~45% to 18%.
          */
          hit = opened
            ? (m.setting === 'areaAir' ? Math.abs(depth) * g : m.setting === 'areaPour' || m.setting === 'areaStone' || m.setting === 'areaNeedle' ? Math.abs(depth) * Math.max(0, reading ?? 0) * g : 0)
            : 0;
          /*
            Hats come faster than a gate lets go. A hit falls away over a
            quarter of a second, so on eighths at 120 the reading never drops
            back under the threshold and the gate opens once for the whole
            run: a minute of them was one bubble. So an air stone's valve is
            read as a valve: a hat that finds it still partly open gives as
            much gas as it opens it further (57-25), once that is `STONE_STEP`:
            a cord on a level, which trembles, is not a string of hats.
          */
          let struck = opened;
          if ((m.setting === 'areaStone' || m.setting === 'areaBlow') && isGated) {
            const wider = gate.x - s.heard;
            if (!opened && gate.open && wider >= STONE_STEP) { struck = true; if (m.setting === 'areaStone') hit = Math.abs(depth) * wider * g; }
            if (opened || wider < 0 || wider >= STONE_STEP) s.heard = gate.x;
          }
          drop = Math.min(1, hit);
          amount = v * depth * g;
          // Where the straw goes, and how hard this part of the song is blown (57-31). A fill's snares find the gate open as fast hats do.
          if (m.setting === 'areaBlow') {
            const straw = s.straw ??= new Straw();
            straw.amount = amount; straw.full = reading === null ? 0 : depth * masterGain(m, masters) * (masters?.soundImpact ?? 1); straw.at = this.t; straw.dt = dt;
            straw.step(this.song, isGated, struck, m.role === 'blow');
            amount = straw.amount;
          }
        }
        const a = pool[n] ??= { cord: m, area, index, slot: i, target: m.setting as AreaTarget, amount: 0.5, key: k, drop: 0.5, hit: 0.5 };
        a.cord = m; a.area = area; a.index = index; a.slot = i; a.target = m.setting as AreaTarget;
        a.amount = amount; a.key = k; a.drop = drop; a.hit = hit;
        acts[n++] = a;
      }
    }
    // Cut to this step's acts only where the count changed: a length set to 0 lets the array's room go, and the next push makes it again.
    if (acts.length !== n) acts.length = n;
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const e = this.entries[i];
      if (e.seenGen !== gen) {
        this.state.delete(e.key);
        const last = this.entries.pop()!;
        if (i < this.entries.length) this.entries[i] = last;
      }
    }
    return acts;
  }

  /*
    The keys of `cords`, from the last list's when it is the same list
    holding the same cords (PLAN 50c-7c-6). Two cords alike (same source,
    reading, act and area, which only a hand-made patch has) each keep a
    gate of their own: the second is keyed by its turn among its twins.
    Shared, the one gate was stepped twice a step and rose twice as fast
    (the review of #454). A cord's turn counts only cords that are hands
    with a depth, as the step's own loop counted them; whether its area is
    on the plate cannot split twins, since the area is in the key.
  */
  private keysFor(cords: readonly SceneMapping[]): (string | null)[] {
    const refs = this.keyedRefs, keys = this.keys;
    if (this.keyedCords === cords && refs.length === cords.length) {
      let same = true;
      for (let i = 0; i < cords.length; i++) if (refs[i] !== cords[i]) { same = false; break; }
      if (same) return keys;
    }
    const twins = this.twins;
    twins.clear();
    refs.length = cords.length;
    keys.length = cords.length;
    if (this.nums.length < cords.length * CORD_NUMS) this.nums = new Float64Array(2 * cords.length * CORD_NUMS);
    const nums = this.nums;
    for (let i = 0; i < cords.length; i++) {
      const m = cords[i];
      refs[i] = m;
      if (!m || !m.depth || !isHandCord(m)) { keys[i] = null; continue; }
      readCordNums(m, nums, i * CORD_NUMS);
      if (m.readingFade) {
        const f = this.fadeFrom[i] ??= { source: m.readingFade.from.source, feature: m.readingFade.from.feature, setting: m.setting, depth: m.depth };
        writeFadeEnd(f, m, m.readingFade.from);
        const t = this.fadeTo[i] ??= { source: m.readingFade.to.source, feature: m.readingFade.to.feature, setting: m.setting, depth: m.depth };
        writeFadeEnd(t, m, m.readingFade.to);
      }
      const base = keyOf(m), turn = twins.get(base) ?? 0;
      twins.set(base, turn + 1);
      keys[i] = turn ? `${base}#${turn}` : base;
    }
    twins.clear();
    this.keyedCords = cords;
    return keys;
  }

  /**
   * The `AreaHands` for plate `layer` (`this` for layer 0, lazily made for
   * back plates when `create` is true; PLAN 25h-3). Each plate keeps its own
   * gates, paddles, bottle holds and press without mixing indices.
   */
  forLayer(layer: number, create = false): AreaHands | null {
    if (layer <= 0) return this;
    let h = this.layers?.get(layer) ?? null;
    if (!h && create) {
      if (!this.layers) this.layers = new Map();
      h = new AreaHands();
      h.song = this.song;
      this.layers.set(layer, h);
    }
    return h;
  }

  /** How many times a cord's gate has opened (for the check). */
  /**
   * Forget every hand's state and the hands' clock, as a fresh AreaHands:
   * the gates' envelopes, where each paddle is round its circle, the bottle a
   * pour took up and the walk the plate's bottle is on (`t`).
   *
   * A render calls it as it lays its plate (LiquidVisualizer resetPlateClocks).
   * Since 38v-1 every look carries the music's hands, so these gates are
   * open on every look the live show plays; left as the show had them, two
   * renders of the same seed began with the gates in two places and drew
   * different frames from the first (`npm run render-app` on the Mac: 239 of
   * 240 frames differed, against 0 on main).
   */
  forget(): void {
    this.song.forget();
    this.state.clear();
    this.entries.length = 0;
    this.twins.clear();
    this.keyedCords = null;
    this.keyedRefs.length = 0;
    this.keys.length = 0;
    this.stepGen = 0;
    this.acts.length = 0;
    this.t = 0;
    this.pressAt = null;
    this.airAt = null;
    this.presses.length = 0;
    if (this.layers) for (const h of this.layers.values()) h.forget();
  }

  fires(m: SceneMapping): number { return this.state.get(keyOf(m))?.gate.fires ?? 0; }

  /**
   * The bottle an area's Bottle cord holds it to, or null with none on it.
   * Read by this area's pours (`bottle`) and by the music's own hands in the
   * area (the visualizer's areaCycle: the kick's ring, the treble's drops,
   * the swell), which otherwise turn through the whole family: so a Bottle
   * cord on an area with no pour cord of its own still says what colour the
   * music lays there. Without that it did nothing at all (the review of
   * #454: Jellyfish's band 7 on its treble bell), since a pigment does not
   * change colour where it already lies.
   */
  picked(index: number, area: PlateArea): number | null {
    const n = areaFamily(area).length;
    /*
      The area's own Bottle cord, else the whole plate's (38v-1): a Bottle
      cord with no area holds every hand's bottle, each on its own family,
      wherever the area has none of its own (Poster's note keeps area 0's).
      So the music's Color route is one cord on every look, as it was one
      route turning every area's colours, and a look change crosses it over
      as one cord rather than fading one out and four in.
    */
    let plate: AreaAct | null = null;
    const acts = this.acts;
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      if (a.target !== 'areaHue') continue;
      if (a.index === index) return this.pickOf(a, n);
      if (a.index === PLATE_INDEX && !plate) plate = a;
    }
    return plate ? this.pickOf(plate, n) : null;
  }

  /*
    A Bottle cord's pick among `n` bottles: its amount's share of them. With
    Roam (`wander` over 0) the pick rides on the family's walk, a bottle every
    PLATE_BOTTLE_WALK_S, as the music's colour cycle did: the treble route
    turned `time × 0.1 + treble × π` through the look's dyes (a bottle every
    ten seconds, and three more at full treble), so its cord walks and adds
    up to 0.6 of the family on top, three of five. Without Roam it is the
    bottle itself (the timbre route, a look's own Bottle cords).
  */
  private pickOf(a: AreaAct, n: number): number {
    const own = Math.min(n - 1, Math.floor(Math.min(1, Math.abs(a.amount)) * n));
    if (this.nums[a.slot * CORD_NUMS + N_ROAM] !== 1) return own;
    return (Math.floor(this.t / PLATE_BOTTLE_WALK_S) + own) % n;
  }

  /**
   * Which of an area's bottles (an index into its family) pours next: what
   * its Bottle cord says, else the next in turn on each opening of its pour
   * cord, so a kick pours one bottle and the next kick the other.
   */
  bottle(index: number, area: PlateArea): number {
    const n = areaFamily(area).length;
    const held = this.picked(index, area);
    if (held !== null) return held;
    const acts = this.acts;
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      if (a.index !== index || a.target !== 'areaPour') continue;
      const fires = this.state.get(a.key)?.gate.fires ?? 0;
      return this.nums[a.slot * CORD_NUMS + N_GATED] === 1 ? Math.max(0, fires - 1) % n : 0;
    }
    return 0;
  }

  /** The bottle one act pours from: the area's (`bottle`), moved on by the cord's own `bottle` (38v-1). */
  private bottleFor(a: AreaAct, b: number): number {
    const off = this.nums[a.slot * CORD_NUMS + N_BOTTLE];
    if (!off) return b;
    const n = areaFamily(a.area).length;
    return (((b + off) % n) + n) % n;
  }

  /**
   * Lay this step's acts into `sink` on a `size`-cell plate, `dt` seconds of
   * them. `colour` turns an area and a bottle of its family into the dye's
   * colour (the look's dyes, a palette lock, the hue journey: the caller's).
   * `fill` is how full the plate is against the look's target (its mean dye
   * over `lookTarget`; 0, an empty plate, by default), which the regulator
   * holds the dye pours under: a held pour by `pourRoomOf`, a gated one, a
   * bottle tipped on a hit, by `hitRoomOf` (lib/dyeTarget.ts has why the two
   * differ). Read here, not by the caller, so `npm run areacords` runs the
   * app's own regulator: its lab set the room to 1 and missed that Poster's
   * kicks poured 2 to 10% of themselves.
   */
  lay(sink: AreaSink, size: number, dt: number, colour: (area: PlateArea, k: number) => { r: number; g: number; b: number }, fill = 0, opts: LayOptions = {}): void {
    const held = pourRoomOf(fill), hit = hitRoomOf(fill);
    let press: PressAt | null = null;
    let air: AirAt | null = null;
    const pressOut = this.press, airOut = this.air, acts = this.acts, nums = this.nums;
    const spot = this.spot;
    let spots = 0;
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i], area = a.area, o = a.slot * CORD_NUMS, isGated = nums[o + N_GATED] === 1;
      /*
        Where the hand is and how far it reaches (38v-1): its area's middle,
        or a point roaming the area (`wander`, on a path of its own, a hand
        moving a dropper round the dish), and the area's radius times the
        cord's `size`. Absent, the middle and the whole area, as before.
      */
      const R0 = area.r * size;
      const R = R0 * nums[o + N_REACH];
      const st = this.state.get(a.key);
      const w = nums[o + N_WANDER];
      let cx = area.x * size, cy = area.y * size;
      // A whole-plate hand's place on the dish (PLAN 57-24); absent, (0, 0) adds nothing.
      if (a.index === PLATE_INDEX) {
        cx += R0 * nums[o + N_AT_X];
        cy += R0 * nums[o + N_AT_Y];
      }
      if (w > 0) {
        /*
          A palm on a drum lands and leans (PLAN 38h-16al): it is where its
          roam had come to when it touched the glass, and it stays there until
          it lifts. Read on the running clock it slid while it was down, so
          every frame let go of one place and pushed down in full on the next
          (`npm run kickpalm`: 100% of the stroke in one frame, and never at
          the bottom of it), a smear and not a press. A palm that follows a
          level, and every other hand, goes on roaming as it holds.
        */
        let at = this.t;
        if (st && isGated && a.target === 'areaPress') {
          if (!(a.amount > 0)) st.landed = null;
          else at = st.landed ??= this.t;
        }
        const t = at * WANDER_PACE, ph = st?.phase ?? 0;
        cx += R0 * w * (0.7 * Math.sin(t * 0.25 + ph) + 0.3 * Math.cos(t * 0.45 + 2 * ph));
        cy += R0 * w * (0.7 * Math.sin(t * 0.31 + 3.1 + ph) + 0.3 * Math.sin(t * 0.55 + ph));
      }
      if (a.target === 'areaPress') {
        const depth = Math.min(PRESS_MAX, PRESS_DEPTH * Math.max(0, a.amount));
        if (depth > 0) {
          /*
            Palms on one spot add (PLAN 59-38). The glass has one hand on it
            a step (BassPress), and until now that was the deepest cord's and
            the others did nothing: a look whose bass holds the glass down,
            given a second palm on the clap at the same place, moved on a
            clap only as far as the clap's depth passed the bass's, which in
            a loud bar is not at all. Two palms on the same place are two
            pushes on the same glass, and what a cord lays here is the push,
            not the gap it leaves: the hand stamps it and the gap closes it
            as Stefan's squeeze film does, 1/h² growing by 6 × depth / h₀³
            (lib/sheet.ts `stampedDepth`, wgsl/fluid/gap.ts). Pushes add in
            1/h², so the two depths are summed here and the film's law, which
            makes the second push close less than the first did, is left to
            the gap, where it is counted once. (The first version of this
            summed them in 1/h² here as well, and so counted the film twice:
            two palms at 0.004 and 0.0048 closed 0.0109 of the 0.03 gap where
            the stamps of both close 0.0119.) The sum stops at `PRESS_MAX`,
            as one palm does. A lone palm lays its own depth, bit for bit as
            before, and palms in different places are still one hand: the
            place pressed deepest.
          */
          let k = 0;
          while (k < spots && !(spot[k * SPOT_NUMS] === cx && spot[k * SPOT_NUMS + 1] === cy && spot[k * SPOT_NUMS + 2] === R)) k++;
          if (k < PRESS_SPOTS) {
            const q = k * SPOT_NUMS;
            if (k === spots) { spots++; spot[q] = cx; spot[q + 1] = cy; spot[q + 2] = R; spot[q + 3] = depth; }
            else spot[q + 3] = Math.min(PRESS_MAX, spot[q + 3] + depth);
            if (!press || spot[q + 3] > press.depth) { pressOut.x = cx; pressOut.y = cy; pressOut.r = R; pressOut.depth = spot[q + 3]; press = pressOut; }
          } else if (!press || depth > press.depth) { pressOut.x = cx; pressOut.y = cy; pressOut.r = R; pressOut.depth = depth; press = pressOut; }
        }
        continue;
      }
      if (a.target === 'areaAir') {
        const h = a.hit ?? a.drop;
        if (h > 0) {
          /*
            The music's air cord is laid at depth 0.5 (like every music cord
            at 1x), and Sound Drive's master is already audioImpact / 0.45.
            Multiplying by 2 and capping at 1 keeps 1x at drive 1, 0.2 at
            0.2 / 0.45, and half depth at 0.5, matching today's bubble odds.
          */
          const d = Math.min(1, h * 2);
          if (!air || d > air.drive) {
            airOut.drive = d; airOut.fired = true; airOut.x = cx; airOut.y = cy; airOut.r = R; air = airOut;
          }
        }
        continue;
      }
      if (a.target === 'areaHeat') {
        const k = AREA_HEAT_RATE * a.amount * dt;
        if (k === 0) continue;
        const dk = this.disc;
        dk.cx = cx; dk.cy = cy; dk.R = R; dk.size = size; dk.k = k;
        discHeat(sink, dk);
      } else if (a.target === 'areaPour' && (a.cord.liquid || reagentArea(area))) {
        if (!(a.drop > 0) || !sink.liquid) continue;
        const n = this.state.get(a.key)?.gate.fires ?? 1;
        const ang = n * 2.399963, d = R * 0.5 * Math.sqrt(((n - 1) % 6) / 6);
        // Not under the dye's regulator: a reagent or liquid dose is not dye, and pourLiquid keeps its own headroom (38v-3).
        sink.liquid(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, a.cord.liquid ?? area.liquid, AREA_DROP * a.drop);
      } else if (a.target === 'areaPour' && nums[o + N_VOLUME] > 0 && sink.drop) {
        /*
          A dropper (38v-1): liquid, brought in as drops are, not dye washed
          over the reach. Gated, each hit lets go a slug of `volume` drops'
          worth split into `drops` drops scattered over the reach (the kick's
          bloom was this: lib/kickBloom.ts's lobes, now real drops whose
          volume pushes the liquid aside rather than a painted push the gap
          takes out) and doses the bottle's own liquid where it lands;
          following, it pours `volume` drops' worth a second at full.
        */
        const vol = nums[o + N_VOLUME];
        const s = st;
        /*
          Its bottle: the Bottle cord's, else on a gated dropper the next in
          turn each hit, else, held open, the family walked a bottle every
          PLATE_BOTTLE_WALK_S as the music's old colour cycle turned.
        */
        const n = areaFamily(area).length;
        let b = this.picked(a.index, area)
          ?? (isGated ? Math.max(0, (s?.gate.fires ?? 1) - 1) % n : Math.floor(this.t / PLATE_BOTTLE_WALK_S) % n);
        if (s && isGated) { if ((a.hit ?? a.drop) > 0 || s.held === null) s.held = b; else b = s.held; }
        const rgb = colour(area, this.bottleFor(a, b));
        if (isGated) {
          const h = a.hit ?? a.drop;
          if (!(h > 0)) continue;
          const total = DROP_AMOUNT * vol * h * hit;
          if (!(total > 0)) continue;
          const n = nums[o + N_DROPS];
          /*
            The slug's drops through the hands' one `bloomAt`, aimed at this
            sink and colour through fields (PLAN 50c-7c-7), and the walk's
            dice the hands' one `walk`: an arrow written here was a new
            closure on every hit, and its call site in scatterBloom saw a new
            one each time.
          */
          const bl = this.bloom;
          bl.sink = sink; bl.size = size; bl.rgb = rgb;
          let dice = opts.dice;
          if (!dice) { this.walkU = ((st?.gate.fires ?? 0) * 0.618034) % 1; dice = this.walk; }
          /*
            A slug of one drop has no lobes to scatter it, so it went down on
            the hand's exact middle on every hit, and so did the bottle's own
            liquid that every slug doses, however many drops it had. That
            liquid carries no dye of its own, so the kicks of Lava Pop stacked it
            into one round hole of clear liquid at the plate's centre (the least
            dye in the middle fell to 0.11 of absorbance where the same plate
            without the dose kept 0.58, read before the glass fix of 59-57m).
            A dropper shaken over a dish does not hit one spot
            for a whole song. So the liquid lands where the slug's last drop
            did, being that drop, and a lone drop walks the hand's whole reach
            (LONE_DROP_TURN: even over the disc, and the same on every replay),
            its first one in the middle.
          */
          let sx = cx, sy = cy;
          if (Math.round(n) <= 1) {
            const hits = Math.max(0, (st?.gate.fires ?? 1) - 1);
            const ang = 2 * Math.PI * ((hits * LONE_DROP_TURN) % 1), d = R * Math.sqrt((hits * LONE_DROP_OUT) % 1);
            sx += Math.cos(ang) * d; sy += Math.sin(ang) * d;
          }
          bl.x = sx; bl.y = sy;
          scatterBloom(this.bloomAt, dice, sx, sy, R, total, n);
          bl.sink = null;
          sink.dose?.(bl.x, bl.y, Math.min(1, 2 * h), area === opts.plate ? null : area);
        } else {
          const k = DROP_AMOUNT * vol * Math.max(0, a.amount) * dt * held;
          if (!(k > 0)) continue;
          sink.drop(cx, cy, k, rgb, false);
        }
      } else if (a.target === 'areaPour') {
        const k = AREA_POUR_RATE * Math.max(0, a.amount) * dt * (isGated ? hit : held);
        if (!(k > 0)) continue;
        /*
          A gated pour is a bottle picked up on the hit and poured until the
          next: the note may change during its release (PLAN 25i), and the
          next note picks the next pour's bottle, not the colour of the one
          already pouring. A cord with no gate pours what is picked now.
        */
        const s = this.state.get(a.key);
        let b = this.bottle(a.index, area);
        if (s && isGated) { if (a.drop > 0 || s.held === null) s.held = b; else b = s.held; }
        const rgb = colour(area, this.bottleFor(a, b));
        const dk = this.disc;
        dk.cx = cx; dk.cy = cy; dk.R = R * AREA_POUR_SPREAD; dk.size = size; dk.k = k;
        discDye(sink, dk, rgb);
      } else if (a.target === 'areaStir') {
        const s = this.state.get(a.key);
        if (!s || a.amount === 0) continue;
        const orbit = AREA_PADDLE_ORBIT * R;
        const turn = (2 * Math.PI / AREA_STIR_TURN_S) * a.amount * s.dir * dt;
        const x0 = cx + Math.cos(s.angle) * orbit, y0 = cy + Math.sin(s.angle) * orbit;
        s.angle += turn;
        const x1 = cx + Math.cos(s.angle) * orbit, y1 = cy + Math.sin(s.angle) * orbit;
        sink.paddle(x1, y1, AREA_PADDLE_R * R, x1 - x0, y1 - y0);
      } else if (a.target === 'areaBlow') {
        // One puff a hit, held where it landed until it dies; with no gate, a breath whose straw walks round. `step` has put the straw where the song wants it.
        if (!st?.straw || a.amount === 0 || !sink.blow) continue;
        const p = puffAt(this.puff, cx, cy, R, a.amount, st.straw, size, area === opts.plate ? opts.view ?? null : null);
        sink.blow(p.x, p.y, p.r, p.dx, p.dy, p.share);
      } else if (a.target === 'areaStone') {
        /*
          Gas by the hit, as a pour's slug is, so a harder hat is more bubbles;
          with no gate the level holds the valve open. The laid depth, 0.5, at
          Sound Drive's 1x is one hit's worth, as `areaAir` has it. The stone
          lies where it was put, so a hand's `wander` does not move it.
        */
        if (!st || !sink.stone) continue;
        const gas = isGated ? 2 * (a.hit ?? a.drop) : 2 * Math.abs(a.amount) * (STONE_FLOW / STONE_HIT) * dt;
        if (!(gas > 0)) continue;
        stoneAt(this.stonePut, area.x * size, area.y * size, R, st.phase);
        sink.stone(this.stonePut.x, this.stonePut.y, gas);
      } else if (a.target === 'areaNeedle') {
        /*
          One stroke a hit that finds the hand free (a drum while it draws leans
          on the needle instead), its colour the bottle it was dipped in (the next
          in turn, or the Bottle cord's), with the dish's room at the hit; with no
          gate a needle held down and walked round (lib/needleStroke.ts). A dish
          already full of dye is still drawn through: the needle is dry then,
          and moves the liquid all the same. The stroke bends, so its thread is
          laid in pieces of a 120th of a second: at thirty steps a second whole
          steps left it a row of straight chords, 22% of its dye in other cells.
          When the sink offers `along` (fluidSink over FluidSimulation, PLAN
          62-1h), the needle's solid is laid piece by piece along the same
          120th-second segments instead of one disc at the step's end; a sink
          without it falls back to `paddle` as before.
        */
        if (!st) continue;
        const nd = st.needle ??= newNeedle(), h = a.hit ?? a.drop;
        const begun = isGated && h > 0 && drum(nd, 2 * h, cx, cy, R, (cx - area.x * size) / R0, (cy - area.y * size) / R0);
        const n = areaFamily(area).length;
        let b = this.picked(a.index, area) ?? (isGated ? Math.max(0, nd.n - 1) % n : Math.floor(this.t / PLATE_BOTTLE_WALK_S) % n);
        if (isGated) { if (begun || st.held === null) st.held = b; else b = st.held; }
        const rgb = colour(area, this.bottleFor(a, b)), fromX = nd.x, fromY = nd.y, bits = Math.max(1, Math.ceil(dt * 120 - 1e-6));
        const needleR = NEEDLE_DRAG * threadCells(R), along = sink.along;
        let moved = false;
        for (let q = 0; q < bits; q++) {
          if (!(isGated ? strokeOn(nd, dt / bits, cx, cy, R) : walkOn(nd, a.amount, dt / bits, st.phase, cx, cy, R))) continue;
          moved = true;
          layThread(sink, nd, R, size, isGated ? hit : held, rgb);
          if (along) along(nd.x0, nd.y0, nd.x, nd.y, needleR);
        }
        if (moved && !along) sink.paddle(nd.x, nd.y, needleR, nd.x - fromX, nd.y - fromY);
      }
    }
    for (let k = 0; k < spots; k++) {
      const q = k * SPOT_NUMS, p = this.pressPool[k];
      p.x = spot[q]; p.y = spot[q + 1]; p.r = spot[q + 2]; p.depth = spot[q + 3];
      this.presses[k] = p;
    }
    if (this.presses.length !== spots) this.presses.length = spots;
    this.pressAt = press;
    this.airAt = air;
  }
}

/*
  The new acts' numbers (38v-1).

  Press: the glass held down `PRESS_DEPTH` (in the gap's units, as
  lib/squish.ts BassPress takes it) at a cord's full reach. Twice the bass's
  old BASS_PRESS, so the music's press cord at its laid depth of 0.5 and Sound
  Drive's 1x presses as deep as the bass did at its ceiling, and a cord turned
  past it goes deeper than the old block ever could.

  `PRESS_MAX` is as deep as it goes, whatever rides the cord: four times
  `PRESS_DEPTH`. The old press stopped at BASS_PRESS × 1.5 (Sound Drive's
  cap) × 5 (Bass Boost's top), 0.03; the cord's reading has no such cap, so
  Bass Boost 5 at Sound Drive 1 asked 0.044, and a press that deep shuts the
  thin gap over the whole hand. 0.032 keeps the old top and a little more,
  as hard as the block hit or harder. The old press also did nothing under a
  quarter of the bass's ceiling; the cord follows the bass from nothing, as a
  palm does, so a quiet bar holds the glass a little down (at the laid depth
  and a quarter of the ceiling, about 0.001, an eighth of `PRESS_DEPTH`).

  The roam: a hand's path round its area, two slow sines a side as the mid's
  stream and the swell drew theirs with the plate's noise, at `WANDER_PACE`
  (1 is their clock: a loop every half a minute or so).

  The bottles: a dropper held open with no Bottle cord walks its family
  (on the whole plate, the look's dyes) one every `PLATE_BOTTLE_WALK_S`, the pace the music's old
  colour cycle turned at (a dye every ten seconds), so a look whose colour
  follows nothing still changes colour.
*/
export const PRESS_DEPTH = 0.008;
export const PRESS_MAX = 4 * PRESS_DEPTH;
export const WANDER_PACE = 1;
export const PLATE_BOTTLE_WALK_S = 10;

/** A cord's reach as a share of its area's radius: `size`, kept to 0.02..1, the whole area without one. */
export function reachOf(m: SceneMapping): number {
  return Number.isFinite(m.size) ? Math.max(0.02, Math.min(1, m.size as number)) : 1;
}
/**
 * A whole-plate hand's place on the dish (`SceneMapping.at`), cleaned: two
 * finite numbers in radii from the middle, pulled back radially to the dish's
 * rim (`hypot <= 1`) when past it. Undefined when absent, half missing, not
 * numbers or not finite, so bad input from a file falls back to the middle
 * and never reaches the solver.
 */
export function cleanPlace(raw: unknown): [number, number] | undefined {
  if (!Array.isArray(raw) || raw.length !== 2) return undefined;
  const x = raw[0], y = raw[1];
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  const d = hypot(x, y);
  const nx = d > 1 ? x / d : x;
  const ny = d > 1 ? y / d : y;
  return [nx === 0 ? 0 : nx, ny === 0 ? 0 : ny];
}
/** Where a whole-plate hand works, in dish radii from the middle: `(0, 0)` when absent or invalid. */
export function placeOf(m: SceneMapping): [number, number] {
  return cleanPlace(m.at) ?? [0, 0];
}
/** Whether a cord's `at` place moves it: a whole-plate hand other than Bottle, Blow and Air stone. */
export const hasSpot = (m: SceneMapping): boolean =>
  isPlateHand(m) && m.setting !== 'areaHue' && m.setting !== 'areaBlow' && m.setting !== 'areaStone';
/** The patch for setting one axis of a hand's place, kept on the dish and cleared at the middle. */
export function spotPatch(m: SceneMapping, axis: 0 | 1, value: number): Partial<SceneMapping> {
  const [cx, cy] = placeOf(m);
  const next = cleanPlace(axis === 0 ? [value, cy] : [cx, value]);
  return !next || (next[0] === 0 && next[1] === 0) ? { at: undefined } : { at: next };
}
/** A pour's dropper: its `volume`, drops' worth (0 without one: a wash of dye, as before 38v-1). */
/** The most a dropper holds, in drops: the desk's Volume slider, the file reader and the pour all stop here. */
export const HAND_VOLUME_MAX = 40;
export function dropperOf(m: SceneMapping): number {
  return Number.isFinite(m.volume) ? Math.max(0, Math.min(HAND_VOLUME_MAX, m.volume as number)) : 0;
}

/** A start on the roam's path from a cord's key, so hands alike roam apart. */
function phaseOf(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return ((h >>> 0) % 6283) / 1000;
}

const clampCell = (v: number, size: number): number => Math.max(2, Math.min(size - 3, Math.floor(v)));
