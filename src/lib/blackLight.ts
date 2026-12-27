/**
 * The black light (PLAN 62-1, and 53-19b's plate): a 365 nm tube under the
 * dish in place of the white lamp, and dyes that take its light in and give it
 * back as their own colour. This module holds the numbers and the model on the
 * CPU; gpu/wgsl/plateBlackLight.ts says the same thing in the plate's shader.
 *
 * What was asked (the owner, 2026-12-27): looks for a dark club or a living
 * room at night. A white lamp behind colour can never be dark: clear water is
 * the lamp. Under a black light the lamp itself is invisible, so clear water is
 * black and the only light in the room is what the dye makes. That is not a
 * graded picture of ink, it is a different source of light, so it is modelled
 * as one.
 *
 * Where the numbers come from. lib/inkSpectra.ts (53-19a) holds measured
 * absorption and emission curves and works a layer out at 241 wavelengths. The
 * plate has three colour channels a pixel and no wavelengths, so the glow is
 * carried here in six bands (BAND_EDGES), each ink's absorption in a band being
 * its measured curve averaged over the light emitted there. Six and not three:
 * a dye takes back the blue side of its own glow and lets the red side go, and
 * with one number a channel that turning of the colour with depth cannot
 * happen. A fit of three channels was 27% out on deep mixtures; three bands
 * were 39% out, four 9%, six 2.1%, with nothing fitted. `npm run uvlamp` takes
 * the bands from the tables again and fails if they or the glow drift.
 *
 * Which dye glows what colour. The plate's dye is an absorbance in red, green
 * and blue; it does not name its ink, and giving every cell a name would cost
 * a texture for every look. But a dye's visible colour and its glow are tied by
 * the same molecule: a fluorescent dye absorbs just to the blue side of where
 * it emits (the Stokes shift). So the absorbance names the ink:
 *   - what takes out blue (a yellow ink) is fluorescein, and glows green;
 *   - what takes out green (a magenta ink) is rhodamine B, and glows orange,
 *     redder the deeper it is because it takes its own green back;
 *   - what takes out red (a cyan or blue ink) glows blue. No common dye absorbs
 *     red and emits blue, so this one is the brightener that is really mixed
 *     into blue fluorescent paint and paper: quinine's spectra stand for it,
 *     and how much of it is in the bottle (BRIGHTENER_PER_RED) is a recipe, not
 *     a measurement. It is the one number here that is.
 * What a dye takes out of all three alike is soot or a muddy mixture, which
 * absorbs the tube's light too and gives nothing back, so complementary inks
 * stirred together go black here where they went grey under the lamp.
 *
 * Left out, and in the plan as 62-1b: one ink's glow lighting another's (green
 * fluorescein light is absorbed by rhodamine and comes out orange, which is a
 * few per cent at these depths), and the glow bending through a bubble's wall.
 */

/** The tube: a black light's line, nm, and its width at half height. */
export const UV_NM = 365;
export const UV_WIDTH = 12;

/**
 * Glow per watt, over the white lamp's. A black light's picture is a few per
 * cent of the lamp's in true units (the most fluorescein can give is 0.67 of
 * the lamp's green), and it is looked at by eyes that have opened up in the
 * dark: this is the camera's iris, opened two stops.
 */
export const UV_EXPOSURE = 4;

/**
 * How far the tube's own violet leaks past its filter, as a share of the white
 * lamp's blue: what a bare black light looks like, a deep violet that is barely
 * there. 0.005 is the reference's own reading of the 365 nm line in linear
 * sRGB's blue, and it is what keeps clear water from being a hole.
 */
export const UV_LEAK: readonly [number, number, number] = [0.0008, 0, 0.005];

/**
 * Dye Fade at full, one tube: how much of the dye bleaches a second (1/s, a
 * rate). A dye molecule gives out for good after so many flashes, about one in
 * thirty thousand of the times it is lit for fluorescein, so a thread under a
 * black light fades, at one rate all through a thin layer, where every molecule
 * is lit alike, and twice as fast under twice the tubes. The law is that one;
 * the pace is not: under a club's tube a real dish takes days. The dial runs
 * it up until a thread lasts a phrase of music instead, because a dish that
 * only ever gains dye ends as one lit sheet, and a night look is mostly black.
 *
 * The dial is squared, so its low end is long: at 0.1 a thread is down to a
 * third in 50 s, at 0.25 in 8 s, at 1 in half a second. 0, every look's
 * default, is dye that never bleaches.
 *
 * Left out (62-1b): a deep pool shades its own floor, which would bleach later.
 */
export const BLEACH_PER_S = 2;

/** The share of the dye still shining after `seconds` of the wall's time under the tubes. */
export const bleachLeft = (s: { uvFade?: number; uvLamp?: number }, seconds: number): number => {
  const fade = s.uvFade ?? 0, lamp = s.uvLamp ?? 0;
  return fade > 0 && lamp > 0 && seconds > 0 ? Math.exp(-BLEACH_PER_S * Math.min(1, fade) ** 2 * Math.min(UV_LAMP_MAX, lamp) * seconds) : 1;
};

/** Quinine sulphate in the cyan bottle, in inkSpectra's amounts per unit of red absorbance. */
export const BRIGHTENER_PER_RED = 4.2;

/** The UV Lamp dial's end: three tubes under the dish, past what one tray holds. */
export const UV_LAMP_MAX = 3;

/*
  An ink's share of a visible band, as inkSpectra's amounts: fluorescein takes
  0.493 out of blue at an amount of 1, rhodamine B 1.269 out of green, under the
  app's 5500 K lamp.
*/
export const AMOUNT_PER_ABS: readonly [number, number, number] = [1 / 0.4929, 1 / 1.2693, BRIGHTENER_PER_RED];

/** The glow's six bands, nm. Placed where 400 random layers of the three inks came out closest to the reference. */
export const BAND_EDGES: readonly number[] = [380, 466, 500, 526, 560, 576, 780];

/** What a unit of each ink's visible absorbance (blue, green, red) takes from the tube, averaged over its line. */
export const UV_ABS: readonly [number, number, number] = [0.0928, 0.1008, 0.3498];

/** What a unit of each ink takes from the glow in each band on its way out: fluorescein, rhodamine B, the brightener. */
export const BAND_ABS: readonly (readonly number[])[] = [
  [0.3882, 2.2365, 1.9933, 0.0472, 0.0125, 0.0081],
  [0.0183, 0.1789, 0.7455, 1.5506, 0.3826, 0.0098],
  [0.0032, 0.0014, 0.0014, 0.0016, 0.0010, 0.0013],
];

/**
 * The light each ink gives in each band, linear sRGB, for each unit of the
 * tube's power it absorbs: its quantum yield, the photon's lost energy (365 over
 * its own wavelength) and the half that leaves towards the viewer, all in it.
 * Unclamped, since a pure band lies outside sRGB and its negatives cancel in the sum.
 */
export const BAND_LIGHT: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0, 0, 0], [-0.0003, 0.0002, 0.0002], [-0.0537, 0.0744, -0.0017], [-0.2912, 0.9529, -0.0971], [0.1168, 0.1763, -0.0241], [0.4343, 0.0804, -0.0188]],
  [[0, 0, 0], [0, 0, 0], [-0.0022, 0.0032, -0.0001], [-0.0274, 0.2658, -0.0303], [0.1781, 0.2545, -0.0350], [0.6086, 0.1080, -0.0258]],
  [[0.0087, -0.0539, 0.6364], [-0.0709, 0.0422, 0.1881], [-0.0613, 0.0733, 0.0069], [-0.0249, 0.0685, -0.0066], [0.0081, 0.0120, -0.0016], [0.0175, 0.0054, -0.0010]],
];

/**
 * The glow of a slab lit from below and seen from above: the tube falls off as
 * exp(-a x) on the way up, what is made at x is dimmed by exp(-b (1 - x)) on
 * the way out, and this is that product summed over the slab.
 */
export function slabGlow(a: number, b: number): number {
  const d = b - a;
  return Math.abs(d) < 1e-3 ? Math.exp(-0.5 * (a + b)) : (Math.exp(-a) - Math.exp(-b)) / d;
}

/** The three inks and the soot in a visible absorbance (red, green, blue): each the plate's own units. */
export function inksOf(abs: readonly number[]): { inks: [number, number, number]; soot: number } {
  const soot = Math.max(0, Math.min(abs[0], abs[1], abs[2]));
  return { inks: [abs[2] - soot, abs[1] - soot, abs[0] - soot].map((v) => Math.max(0, v)) as [number, number, number], soot };
}

/** A layer's glow under one tube at the reference's exposure, linear sRGB, and the share of the tube left above it. */
export function blackLight(abs: readonly number[]): { glow: [number, number, number]; left: number } {
  const { inks, soot } = inksOf(abs);
  const a = soot + inks[0] * UV_ABS[0] + inks[1] * UV_ABS[1] + inks[2] * UV_ABS[2];
  const glow: [number, number, number] = [0, 0, 0];
  for (let band = 0; band < BAND_EDGES.length - 1; band++) {
    const b = soot + inks[0] * BAND_ABS[0][band] + inks[1] * BAND_ABS[1][band] + inks[2] * BAND_ABS[2][band];
    const k = slabGlow(a, b);
    for (let i = 0; i < 3; i++) for (let c = 0; c < 3; c++) glow[c] += inks[i] * UV_ABS[i] * BAND_LIGHT[i][band][c] * k;
  }
  return { glow: glow.map((v) => Math.max(0, v)) as [number, number, number], left: Math.exp(-a) };
}
