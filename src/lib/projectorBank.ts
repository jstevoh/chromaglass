/**
 * A bank of projectors on one wall: each one's lamp, its shutter, and the
 * A/B crossfade between them (PLAN 51a).
 *
 * What a show is. Liquid Light Lab's films, the Joshua Light Show's accounts
 * and every operator's how-to describe the same rig: two to four overhead
 * projectors throwing onto one dark wall, each with its own lamp on a variac
 * (a dimmer that also overdrives, to about 160 V on a 120 V lamp), a shutter
 * (a vane, a card, a hand over the lens, because the lamp has to stay lit to
 * stay cool), and one person mixing them. The dynamics are in that mix: one
 * slow, soft layer held while a sharp one comes and goes. Until this file the
 * plate had two plates whose light could add (Two Projectors, PLAN 18b-10),
 * with each lamp halved so clear glass stayed at one lamp's level, and no way
 * to ride either.
 *
 * Three laws, each the real thing rather than a fader curve picked by eye:
 *
 * 1. The lamp. A tungsten-halogen filament on a variac follows its own power
 *    laws in the voltage ratio v = V / V_rated: luminous flux as v^3.4 and
 *    colour temperature as v^0.42 (the lamp makers' design exponents, e.g.
 *    the IES Lighting Handbook's lamp tables: flux 3.3 to 3.6, temperature
 *    0.40 to 0.42). So a fader pulled to 75% does not give 75% of the light
 *    but 38%, and amber: 3200 K at full is 2840 K there, and 2390 K at half,
 *    where the light is 9.5%. Past 100% it overdrives, brighter and cooler,
 *    as a variac at 140 V does (and as the lamp's life would pay for). The
 *    fader is the voltage, as a variac's knob is, not the light.
 *    The picture is white-balanced to the lamp at full, so the colour is the
 *    blackbody at the dimmed temperature against the blackbody at the rated
 *    one, held to unit luminance (the colour shift alone), then times the
 *    flux law. The blackbody is lampKelvin.ts's, Planck's law through the
 *    CIE 1931 matching functions, so Lamp Warmth and these lamps agree on
 *    what a temperature looks like.
 *
 * 2. The shutter. A vane swung in close to the lens, at the pupil, cuts the
 *    light of the whole picture evenly (a blade at the pupil cuts every
 *    point's cone by the same share: the near-pupil end of 51d's hands). So it
 *    dims, it does not wipe, and how much it dims is the share of a round
 *    pupil a straight edge leaves uncovered: the circular segment, not the
 *    edge's travel. A vane closes in about 80 ms (a hand-swung card is about
 *    that; a solenoid shutter faster), so the setting is where the vane is
 *    going and the frame walks it there at that speed: a button snaps it,
 *    a fader held part way holds it part way.
 *
 * 3. The crossfade. Light adds, so a crossfade between two projectors is
 *    linear in light: A times (1 − x) plus B times x. The equal-power curve an
 *    audio crossfader uses (cos, sin) exists because two uncorrelated signals
 *    add in power; two pictures on a wall add in light already, and equal
 *    power would brighten the middle by 41%. At its centre each projector is
 *    at half, which is exactly the exposure the old halving gave, so a look
 *    with Two Projectors keeps its brightness on clear glass. The crossfade is
 *    neutral (an iris or ND in each beam), not the lamps: a crossfade done on
 *    the variacs would turn the middle amber, which is what the lamp faders
 *    are for. At either end it is one projector alone at its full lamp.
 *
 * Everything here is linear light. The plate's picture holds display values
 * (glint.ts's note: "light adds in linear light"), so the gains are handed to
 * the shader as display multipliers, each channel the linear gain to 1/2.2,
 * and the shader adds the two projectors in linear light (`wallAdd`,
 * wgsl/projectors.ts). Every default is today's picture: one projector at
 * 1, 1, 1 multiplies nothing.
 */

import { HALOGEN_KELVIN, blackbodyLinear } from './lampKelvin.ts';
import { mixBlendIndex } from './mixer.ts';

/** The variac's top: 160 V on a 120 V lamp. The fader runs 0 to this; 1 is the lamp's rated voltage. */
export const VARIAC_MAX = 4 / 3;
/** Luminous flux against the voltage ratio: Φ ∝ v^3.4. */
export const LAMP_FLUX_EXPONENT = 3.4;
/** Colour temperature against the voltage ratio: T ∝ v^0.42. */
export const LAMP_CCT_EXPONENT = 0.42;
/** The lamp at its rated voltage: the quartz-halogen of an overhead projector, the picture's white. */
export const LAMP_RATED_KELVIN = HALOGEN_KELVIN;
/** How long the vane takes from open to shut, seconds. */
export const SHUTTER_SECONDS = 0.08;
/**
 * Thermal time constant of a warming tungsten-halogen filament (1/e of luminous
 * flux), seconds. A 250–300 W quartz-halogen coil at ~3200 K has a heat
 * capacity C ~ 0.03 J/K over radiated power P ~ 300 W, so C·ΔT/P sits around
 * 0.1–0.3 s.
 */
export const LAMP_RISE_SECONDS = 0.12;
/**
 * Thermal time constant of a cooling filament at rated temperature (3200 K),
 * seconds. Cooling is faster than heating (and faster still when cooling from
 * an overdriven temperature since Stefan–Boltzmann radiation goes as T⁴).
 */
export const LAMP_FALL_SECONDS = 0.10;
/** The display's transfer the plate's values are in (the shader's toLinear/toDisplay). */
const DISPLAY_GAMMA = 2.2;
/** Below this the filament gives no light worth drawing (and a temperature under ~600 K has no visible colour to compute). */
const LAMP_DARK = 0.04;

const clampVariac = (v: number | undefined) => Math.max(0, Math.min(VARIAC_MAX, Number.isFinite(v) ? v as number : 1));
// A value that is not a number is the vane open and the crossfade centred, never NaN carried into a uniform or a vane's walk.
const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
const luminance = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** The lamp's light at fader v, against its rated light. */
export const lampFlux = (v: number): number => Math.pow(clampVariac(v), LAMP_FLUX_EXPONENT);

/** The filament's colour temperature at fader v, kelvin. */
export const lampKelvinAt = (v: number): number => LAMP_RATED_KELVIN * Math.pow(Math.max(LAMP_DARK, clampVariac(v)), LAMP_CCT_EXPONENT);

const RATED = blackbodyLinear(LAMP_RATED_KELVIN);
const colourMemo = new Map<number, [number, number, number]>();

/**
 * The lamp at fader v as a linear-light gain on a picture balanced to it at
 * full: its colour shift at unit luminance, times its flux. Memoised by the
 * fader's value (a ridden fader visits a few hundred values; MIDI's 128).
 */
export function lampColour(v: number): [number, number, number] {
  const volts = clampVariac(v);
  if (volts === 1) return [1, 1, 1];
  if (volts < LAMP_DARK) return [0, 0, 0];
  const key = Math.round(volts * 1e4);
  const kept = colourMemo.get(key);
  if (kept) return kept;
  const c = blackbodyLinear(lampKelvinAt(volts));
  const shift = [c[0] / RATED[0], c[1] / RATED[1], c[2] / RATED[2]];
  const k = lampFlux(volts) / luminance(shift);
  const out: [number, number, number] = [shift[0] * k, shift[1] * k, shift[2] * k];
  if (colourMemo.size > 4096) colourMemo.clear();
  colourMemo.set(key, out);
  return out;
}

/**
 * The share of a round pupil a straight vane leaves open, the vane `travel`
 * of the way across (0 open, 1 shut): the circular segment on the open side
 * of an edge at e = 2·travel − 1 across a unit circle, (acos e − e√(1−e²))/π.
 */
export function vaneOpen(travel: number): number {
  const e = 2 * clamp01(travel) - 1;
  return (Math.acos(e) - e * Math.sqrt(Math.max(0, 1 - e * e))) / Math.PI;
}

/**
 * Whether the wall has two projectors: Two Projectors on, a back plate, on a
 * lamp ground (`lampGround`, the one the plate is told, which a video in the
 * lamp raises), and the back plate's Mixer row on its own blend. Anywhere
 * else the plate shader stacks the back plate on the one lamp, or lays it by
 * the row's blend, and never adds a second beam, so there is no B to fade to
 * (the pre-push review: a crossfade toward B there blacked the wall out).
 * The plate's uniforms and the Mixer's bank ask this one question.
 */
export function bankHasTwo(s: { twoProjectors?: number; backBlend?: unknown }, plates: number, lampGround: number): boolean {
  return (s.twoProjectors ?? 0) > 0.5 && plates > 1 && lampGround > 0.001 && mixBlendIndex(s.backBlend) === 0;
}

/** The same question of a whole set of settings: its own plate count, and its lamp ground through the render style (a photograph has no lamp). */
export const wallHasTwo = (s: WallSettings): boolean =>
  bankHasTwo(s, Math.round(s.layerCount ?? 1), s.renderStyle === 'photo' ? 0 : s.lampGround ?? 0);

/** What `wallHasTwo` reads that a look also carries. */
export interface WallSettings { twoProjectors?: number; backBlend?: unknown; layerCount?: number; lampGround?: number; renderStyle?: string }

/*
 * What a plain Go leaves alone while two projectors are on the wall (PLAN
 * 51c-7). Every house look carries Two Projectors off, one plate and most a
 * lamp ground of 0 (lookFade's lookOf lays them from the base), so with Decks
 * off a Go faded the second projector out of a two-projector wall: the 51c-2
 * Mac films showed it as a deck Go's bug, and the owner's answer to the plain
 * Go (2026-11-28) was that a look leaves the wall as the operator built it.
 * Holding the switch alone would not do it: under a look whose lamp ground is
 * 0 the wall still drops to one lamp (`bankHasTwo` asks for a lamp), and a
 * look of one plate leaves no B. So the three are held together, and only
 * while the wall has two: a one-projector wall is a look's to change, as
 * before, and a look that adds a second plate still adds it.
 *
 * Not `RIG_KEYS` (lib/lookFade.ts): those are the room's in every show, and
 * the same set reaches preset matching, the Design desk's live edits, the
 * Preview wall and the assistant's looks, where a look's plate count and lamp
 * ground are the look's. Not the render style either: a photograph is a
 * look's way of being drawn, and a look that asks for one gets it. Which is
 * why the hold asks whether the operator built two projectors (the switch,
 * the plates, the lamp ground, the back row's blend) and not `wallHasTwo`:
 * a photograph draws no lamp, so under the owner's one photo look the wall
 * reads one projector, and a Go out of it asking `wallHasTwo` let the next
 * look switch the rig off (the check's first run). Held through the photo,
 * the next show look has the two projectors back.
 */
export const WALL_RIG = ['twoProjectors', 'layerCount', 'lampGround'] as const;

/** `target` with the wall's projectors kept as `now` has them, when `now` is built as two (whatever its render style); `target` itself otherwise. */
export function keepWall<T extends WallSettings>(target: T, now: WallSettings): T {
  if (!bankHasTwo(now, Math.round(now.layerCount ?? 1), now.lampGround ?? 0)) return target;
  const out = { ...target };
  for (const k of WALL_RIG) (out as Record<string, unknown>)[k] = now[k];
  return out;
}

/** The crossfade's two weights, linear in light: A at (1 − x), B at x. */
export const crossfadeWeights = (x: number | undefined): [number, number] => {
  const t = clamp01(Number.isFinite(x) ? x as number : 0.5);
  return [1 - t, t];
};

/** The settings this file reads, by name. */
export interface BankSettings {
  projLampA?: number; projLampB?: number;
  projShutterA?: number; projShutterB?: number;
  projCross?: number;
}

/**
 * Walk each vane (`travel[0]` A's, `travel[1]` B's, 0 open to 1 shut) toward
 * where its setting puts it, at a full travel in SHUTTER_SECONDS, over `dt`
 * real seconds (the stage's clocks, lib/stageClocks.ts: a shutter moves while
 * the plate is paused, as a real one does).
 */
export function walkShutters(travel: Float32Array, s: BankSettings, dt: number): void {
  const reach = Math.max(0, Number.isFinite(dt) ? dt : 0) / SHUTTER_SECONDS;
  const walk = (i: number, want: number) => {
    const d = want - travel[i];
    travel[i] = Math.abs(d) <= reach ? want : travel[i] + Math.sign(d) * reach;
  };
  walk(0, clamp01(s.projShutterA ?? 0));
  walk(1, clamp01(s.projShutterB ?? 0));
}

/**
 * Walk each lamp filament's state (`lamps[0]` A's, `lamps[1]` B's, held as
 * effective variac voltage in [0, VARIAC_MAX]) toward where its fader puts
 * it over `dt` real seconds (the stage's clocks, lib/stageClocks.ts: a
 * filament cools and warms on wall-clock time even when the plate is paused).
 *
 * Why effective voltage as the stored slot, and flux-space first-order lag as
 * the step (PLAN 51a-5):
 *
 * - Keeping effective voltage `u` lets a resting lamp converge and snap to the
 *   exact fader setting (`lampzero` requires a lamp at rest to match today's
 *   plate bit for bit), and lets `lampColour(u)` carry a falling filament
 *   naturally down the Planck blackbody curve (3200 K white → 2400 K amber →
 *   red ember before cutting below `LAMP_DARK`), so a variac yanked to zero
 *   glows down rather than snapping off.
 * - Walking luminous flux Φ = u^3.4 with separate rise and fall time constants
 *   (`LAMP_RISE_SECONDS = 0.12 s`, `LAMP_FALL_SECONDS = 0.10 s`, both inside
 *   0.1–0.3 s) gives 90% rise in ~0.28 s and 90% fall (to 10%) in ~0.23 s at
 *   60 Hz, so rising — including from 100 V to 160 V overdrive — is slower
 *   than falling.
 * - When cooling from above rated temperature (`u > 1`, an overdriven lamp),
 *   radiative power goes as T⁴ so the linearized cooling rate scales as
 *   (T / T_rated)³ = u^(3 * 0.42); dividing `LAMP_FALL_SECONDS` by that factor
 *   cools a hot overdriven filament faster than one at rated voltage.
 *
 * Named shortcut: below rated temperature (u <= 1) the fall time constant stays
 * at `LAMP_FALL_SECONDS` rather than solving the full nonlinear Stefan–Boltzmann
 * dT/dt ODE down to room temperature (where Φ ∝ T^8.1 would make a linear T
 * filter's 90% light rise/fall span ~4.2τ vs ~0.32τ).
 */
export function walkLamps(lamps: Float32Array, s: BankSettings, dt: number): void {
  const stepDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const step = (current: number, want: number): number => {
    const u0 = clampVariac(current);
    const u1 = clampVariac(want);
    if (Math.abs(u1 - u0) <= 1e-6) return u1;
    if (!(stepDt > 0)) return u0;
    const f0 = Math.pow(u0, LAMP_FLUX_EXPONENT);
    const f1 = Math.pow(u1, LAMP_FLUX_EXPONENT);
    let tau = LAMP_RISE_SECONDS;
    if (f1 < f0) {
      const theta = u0 > 1 ? Math.pow(u0, LAMP_CCT_EXPONENT) : 1;
      tau = LAMP_FALL_SECONDS / (theta * theta * theta);
    }
    const f = f1 + (f0 - f1) * Math.exp(-stepDt / tau);
    if (Math.abs(f - f1) <= 1e-7) return u1;
    const u = Math.pow(Math.max(0, f), 1 / LAMP_FLUX_EXPONENT);
    return Math.abs(u - u1) <= 1e-6 ? u1 : u;
  };
  lamps[0] = step(lamps[0], s.projLampA ?? 1);
  lamps[1] = step(lamps[1], s.projLampB ?? 1);
}

/** Snap each lamp filament to its fader's steady state (used when resetting a song render). */
export function setLamps(lamps: Float32Array, s: BankSettings): void {
  lamps[0] = clampVariac(s.projLampA ?? 1);
  lamps[1] = clampVariac(s.projLampB ?? 1);
}

/**
 * Each projector's gain on the wall as the shader takes it: `out[0..2]` A's,
 * `out[4..6]` B's, in display values (each channel the linear gain to 1/2.2),
 * `out[3]` 1 when the two add as projectors, `out[7]` unused. `travel` is the
 * vanes' place (the stage clocks' `shutters`, or the settings' own where
 * nothing walks them: a harness, a still), and `lamps` is each filament's
 * thermal state (the stage clocks' `lamps`, or the faders' own when omitted).
 * Without two projectors there is one, A, and the crossfade has nothing to fade
 * to, so it is not applied.
 */
export function projectorGains(out: Float32Array | number[], s: BankSettings, two: boolean, travel?: ArrayLike<number>, lamps?: ArrayLike<number>): void {
  const t0 = travel ? travel[0] : clamp01(s.projShutterA ?? 0);
  const t1 = travel ? travel[1] : clamp01(s.projShutterB ?? 0);
  const [wA, wB] = two ? crossfadeWeights(s.projCross) : [1, 0];
  const l0 = lamps ? lamps[0] : (s.projLampA ?? 1);
  const l1 = lamps ? lamps[1] : (s.projLampB ?? 1);
  const a = lampColour(l0), b = lampColour(l1);
  const gA = vaneOpen(t0) * wA, gB = vaneOpen(t1) * wB;
  for (let c = 0; c < 3; c++) {
    out[c] = Math.pow(a[c] * gA, 1 / DISPLAY_GAMMA);
    out[4 + c] = two ? Math.pow(b[c] * gB, 1 / DISPLAY_GAMMA) : 1;
  }
  out[3] = two ? 1 : 0;
  out[7] = 0;
}

/** What a lamp fader's readout says: its share of the rated voltage and the filament's colour, to the nearest 50 K. */
export const lampLabel = (v: number): string =>
  clampVariac(v) < LAMP_DARK ? 'Off' : `${Math.round(clampVariac(v) * 100)}% · ${Math.round(lampKelvinAt(v) / 50) * 50} K`;
