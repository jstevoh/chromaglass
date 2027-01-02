/**
 * Night: a warm gel and a grey glass over the projector's lens (PLAN 62-3).
 *
 * The looks are made for a bright wall, and in a dark club or a living room at
 * night the same picture is a lamp in the face: the eye has opened, white
 * paper by a candle is a hundredth as bright as a projector's white or less,
 * and next to a warm lamp a screen's white is a cold blue. The owner
 * asked for one dial that makes any look a night look without rebuilding it.
 *
 * What a projectionist does about it is lay glass over the lens, so that is
 * what this is. Two pieces, both in the beam's way after the dish:
 *
 *  - A grey glass, which takes the same share of every colour. The dial is
 *    even in stops, because the eye reads equal shares as equal steps: white
 *    goes to a third at 1 and to a ninth at 2 (`NIGHT_STEP`).
 *  - An amber gel, which moves the lamp's colour toward a flame's. Gels are
 *    sold by how many mireds they move a lamp (a million over the kelvin, the
 *    unit equal steps of which look equal; `lampKelvin.ts`), so the dial is
 *    even in those: from the look's own lamp to a flame (2200 K) at 1, and on
 *    to an ember (1650 K) at 2, the two ends the fire under the dish burns
 *    between (`fireLamp.ts`). It starts at the look's own lamp so that a look
 *    already on a halogen is moved only what is left of the way.
 *
 * **Half a gel.** A blackbody at 2200 K beside a screen's white is a hard
 * orange, blue down to a thirtieth of red, and every blue dye under it is
 * black. Nobody in the room sees a candle that way, because the eye settles
 * to a lamp and gives back part of its colour: all of it in daylight, some of
 * it in the dark. Taken here as half. So the gel is laid half as thick as the
 * full shift: by Beer's law half the thickness passes the square root of what the
 * whole passes, which is also what half an adaptation does to each cone's
 * gain. On white at Night 1 that is .52, .30, .09 of red, green and blue in
 * light: a warm room, with the blues dim and still blue. Past about 1.5 there is
 * no blue left in the lamp, and a pure blue dye is black, as it is by an ember.
 *
 * **Why glass and not a dimmed filament**, as the plan's first words had it.
 * Running a halogen down to 2200 K does warm it, but it takes the light with
 * it, to about a twentieth, and the heat too: the liquid under it would slow
 * and stop, so Night would change how every look moves. Glass over the lens is
 * after the dish. The liquid is the same liquid to the bit; only the light on
 * the wall is less.
 *
 * It is worked out here once, as a gain on the display's own values, which the
 * app takes as light to the power 1/2.2 (`physDisplay`, physicalLight.ts): a
 * share g of the light is a share g^(1/2.2) of the value, at every brightness,
 * so the shader multiplies and nothing is approximated.
 */

import { COAL_K, FLAME_K } from './fireLamp';
import { NEUTRAL_KELVIN, blackbodyShift, lampTint, warmthKelvin } from './lampKelvin';

/** The dial's top. 1 is a night's setting, a third of the light; 2 is an ember in a black room. */
export const NIGHT_MAX = 2;

/** What each whole step of the dial leaves of the light on white. */
export const NIGHT_STEP = 1 / 3;

/** The power the app's display values are to light (physDisplay in gpu/wgsl/physicalLight.ts). */
const DISPLAY_POWER = 1 / 2.2;

const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const held = (night: number | undefined) => Math.max(0, Math.min(NIGHT_MAX, Number.isFinite(night) ? night as number : 0));

/** The lamp's colour with Night's whole gel on it, in kelvin: even mireds from `from` to a flame at 1 and an ember at 2. */
export function nightKelvin(night: number, from = NEUTRAL_KELVIN): number {
  const n = held(night), flame = 1e6 / FLAME_K;
  const mired = n <= 1 ? 1e6 / from + (flame - 1e6 / from) * n : flame + (1e6 / COAL_K - flame) * (n - 1);
  return 1e6 / mired;
}

/**
 * What the two glasses pass of red, green and blue, in light, over a look
 * whose Lamp Warmth is `warmth`. Its luminance on that look's own white is
 * exactly `NIGHT_STEP` to the power of the dial, whatever the gel's colour:
 * the grey glass makes up the difference, so the dial's brightness is one
 * thing and its colour another.
 */
export function nightGlass(night: number, warmth = 0): [number, number, number] {
  const n = held(night);
  if (n <= 0) return [1, 1, 1];
  const from = warmthKelvin(warmth), a = blackbodyShift(from), b = blackbodyShift(nightKelvin(n, from));
  // Below about 1900 K a blackbody is redder than the screen's red can say, and its blue comes out under none: no light, not less than none.
  const pass = (c: 0 | 1 | 2) => Math.sqrt(Math.max(0, b[c] / a[c]));
  const r = pass(0), g = pass(1), bl = pass(2), white = lampTint(warmth);
  const grey = NIGHT_STEP ** n * luminance(white[0], white[1], white[2]) / luminance(white[0] * r, white[1] * g, white[2] * bl);
  return [r * grey, g * grey, bl * grey];
}

/**
 * How much of the dial reaches a look: all of it, unless the look is lit by a
 * light of its own that is already a night's. Glow Ink's dyes shine by
 * themselves in the dark, Embers burns at a flame's colour at a night's
 * brightness, and Edge Light is rims on black, and Night Rings is luminol on
 * black; the glass over those would take a third of a picture that is nearly
 * black. A room left on Night all evening shows them as they are made.
 */
export function nightOn(s: { night?: number; uvLamp?: number; fireLamp?: number; edgeLamp?: number; clockGlow?: number }): number {
  const own = (v: number | undefined) => 1 - Math.max(0, Math.min(1, Number.isFinite(v) ? v as number : 0));
  return held(s.night) * own(s.uvLamp) * own(s.fireLamp) * own(s.edgeLamp) * own(s.clockGlow);
}

const memo = { n: 0, w: 0, gain: [1, 1, 1] as [number, number, number] };
/** What the finish multiplies the picture by (`U.nightLamp`), as display values: 1, 1, 1 with Night off. The same array until the dial or the lamp moves. */
export function nightGain(s: { night?: number; uvLamp?: number; fireLamp?: number; edgeLamp?: number; clockGlow?: number; lampWarmth?: number }): readonly [number, number, number] {
  const n = nightOn(s), w = Number.isFinite(s.lampWarmth) ? s.lampWarmth as number : 0;
  if (memo.n === n && memo.w === w) return memo.gain;
  const g = nightGlass(n, w);
  memo.n = n; memo.w = w;
  memo.gain = [g[0] ** DISPLAY_POWER, g[1] ** DISPLAY_POWER, g[2] ** DISPLAY_POWER];
  return memo.gain;
}

/**
 * The grey glass alone, as one gain on display values, for the Mac app's ray
 * tracer (engine/frame/rays.ts), whose finish takes a dimmer and no colour: its
 * picture is as dark as the plate's and keeps the lamp's own colour (62-3b).
 */
export const nightDim = (s: { night?: number; uvLamp?: number; fireLamp?: number; edgeLamp?: number; clockGlow?: number }): number => NIGHT_STEP ** (nightOn(s) * DISPLAY_POWER);

/** What the readout says: the lamp the room is taken to be lit by, from a plain one (half its shift is what the wall gets, above), and the light left of white. */
export const nightReadout = (v: number): string =>
  held(v) <= 0 ? 'Off' : `${Math.round(nightKelvin(v) / 50) * 50} K · ${Math.round(100 * NIGHT_STEP ** held(v))}%`;
