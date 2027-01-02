/**
 * A dish with a sounder under it, and the bubbles that shine in it: the
 * numbers of Physics Lens 9, Sonolum (PLAN 34a-22-sonoluminescence).
 *
 * A piezo disc under the middle of the dish drives the water at 26.5 kHz.
 * The liquid is a few millimetres deep and the sound's wavelength 54 mm, so
 * the sound is a wave in the plane of the dish, standing between its middle
 * and its rim. Where its pressure swings past about an atmosphere the water
 * is pulled apart on one half of each cycle: a bubble five thousandths of a
 * millimetre across swells to ten times that and, as the pressure comes
 * back, falls in on itself faster than the gas in it can lose its heat. For
 * a tenth of a billionth of a second that gas is hotter than the face of the
 * sun and it shines, once a cycle, 26,500 times a second, which an eye sees
 * as a steady blue-white star. That is sonoluminescence (Gaitan and others,
 * J. Acoust. Soc. Am. 91, 3166, 1992).
 *
 * The same swelling is what moves the bubble. Its volume times the slope of
 * the pressure is a push (Bjerknes, 1906), up the slope while the drive is
 * mild and back down it past 1.7 atmospheres, where the bubble has grown so
 * large that it is out of step; the energy it takes from the wave pushes it
 * away from the sounder (Louisnard, Ultrason. Sonochem. 19, 66, 2012); and
 * two bubbles that swell together pull on each other. So the bubbles stream
 * out of the middle and gather in threads and clusters, the figures
 * physicists named after Lichtenberg's.
 *
 * `SONO_ROWS` is one bubble, solved once for each drive. It is the output of
 * `node scripts/sonobubble.mjs --table`, which integrates the
 * Keller-Miksis equation for an argon bubble in water at 5 C, and
 * `npm run sonofield` solves rows of it again to hold this copy to it.
 * The solver beside the plate (gpu/sonoPlate.ts) keeps the sound and where
 * the bubbles are; what a bubble does inside a cycle it reads here.
 */

/** Which Physics Lens Type carries the sound and its bubbles (lib/physicsLens.ts). */
export const SONO_LENS_TYPE = 9;

// ── The water and the sound ─────────────────────────────────────────
/** The drive, cycles a second. */
export const SONO_HZ = 26500;
/** Water at 5 C: density, sound speed, viscosity. Cold, because a cold bubble holds less vapour and shines brighter. */
export const SONO_RHO = 1000;
export const SONO_C = 1426;
export const SONO_ETA = 1.52e-3;
/** Mineral oil at the same temperature: sound runs a little faster in it and it weighs less, so a drop of it bends the sound. */
export const SONO_OIL_RHO = 880;
export const SONO_OIL_C = 1490;
/** One atmosphere, the unit of the sounder's push. */
export const SONO_ATM = 1e5;

// ── The dish and its sounder ────────────────────────────────────────
/** Cells a side of the sound, over the whole plate: 2.1 mm each, 26 to a wavelength. */
export const SONO_N = 96;
/** The wave's steps in one cycle. Few enough to be cheap and enough that no cell's sound crosses more than half a cell in one, whatever the liquid's depth does beside it (wgsl/sono.ts). */
export const SONO_STEPS = 56;
/** The sounder: a disc this wide (radius, metres) under the middle, soft at its edge. */
export const SONO_DISC_M = 0.020;
export const SONO_DISC_EDGE_M = 0.0015;
/** Where the liquid ends and the sound turns back with its pressure at nothing, as at any free edge. */
export const SONO_RIM_M = 0.096;
/** What the glass and the rim take of the sound, a share of its angular frequency. */
export const SONO_BASE_LOSS = 0.03;

// ── The bubbles ─────────────────────────────────────────────────────
/** How many are followed. */
export const SONO_BUBBLES = 2000;
/** How many real ones each stands for in what the cloud takes out of the sound and how hard it drags the liquid (a cavitation cloud holds tens to a cubic millimetre). */
export const SONO_WEIGHT = 80;
/** Places on the glass where a crevice holds gas and bubbles start. */
export const SONO_SITES = 900;
/** The pressure a crevice lets a bubble go at, and the one it dissolves below, pascals. */
export const SONO_BIRTH_PA = 1.02e5;
export const SONO_DEATH_PA = 0.95e5;
/** A followed bubble lasts this long at most, seconds of the plate's clock, and its place waits up to the other before the next. */
export const SONO_LIFE_S = 6;
export const SONO_WAIT_S = 0.5;
/** Two nearer than this are one. */
export const SONO_MERGE_M = 6e-4;
/** How far a bubble feels another: past this the pulls of the rest are lost in the sound. */
export const SONO_REACH_M = 8.6e-3;
/**
 * The bubbles' clock against the plate's. At their own speed, tens of
 * centimetres a second, they cross the dish between two frames and the eye
 * sees only the figure they leave; an eighth of it is a slow-motion film.
 */
export const SONO_SLOW = 8;
/** Cycles of sound the wave is stepped in one sixtieth of a second, where the real dish has 442: it settles in about a fifth of a second and not at once. */
export const SONO_CYCLES = 1;
/** The eye's memory of a light, seconds of the plate's clock. */
export const SONO_EYE_S = 0.3;
/** The fastest the bubbles' drag may stir the liquid, metres a second. */
export const SONO_STIR_MS = 0.02;

/** What the sounder is turned up to, in atmospheres of push, by the look's Lens Detail. */
export const sonoDrive = (detail: number): number => 0.6 + 1.8 * Math.max(0, Math.min(1, Number.isFinite(detail) ? detail : 0));

// ── One bubble, by how hard the sound drives it ─────────────────────
/** Pascals between rows; the first is silence. */
export const SONO_ROW_PA = 5e3;
/** The flash's colour, linear, its green 1: the same to a few hundredths at every drive that shines, so the table keeps one number for the light. */
export const SONO_FLASH: readonly [number, number, number] = [0.99, 1, 1.35];
/**
 * [push up the slope of the pressure, m3; push along its phase, m3; mean
 * radius, m; how fast its volume changes, root mean square, m3/s, which is what
 * a neighbour feels; what it takes from the sound, W; light, 1 at the
 * brightest drive].
 */
export const SONO_ROWS: readonly (readonly [number, number, number, number, number, number])[] = [
  [-1.366e-26, -9.32e-24, 0.000005003, 8.147e-25, 1.069e-19, 0],
  [1.09e-17, -1.706e-19, 0.000005004, 2.57e-12, 1.42e-10, 0],
  [2.19e-17, -3.426e-19, 0.000005007, 5.176e-12, 5.704e-10, 0],
  [3.308e-17, -5.178e-19, 0.000005012, 7.856e-12, 1.293e-9, 0],
  [4.455e-17, -6.976e-19, 0.000005019, 1.065e-11, 2.323e-9, 0],
  [5.642e-17, -8.841e-19, 0.000005029, 1.361e-11, 3.679e-9, 0],
  [6.881e-17, -1.079e-18, 0.00000504, 1.678e-11, 5.39e-9, 0],
  [8.189e-17, -1.286e-18, 0.000005055, 2.024e-11, 7.492e-9, 0],
  [9.581e-17, -1.507e-18, 0.000005072, 2.407e-11, 1.003e-8, 0],
  [1.108e-16, -1.747e-18, 0.000005091, 2.837e-11, 1.308e-8, 0],
  [1.271e-16, -2.01e-18, 0.000005114, 3.331e-11, 1.673e-8, 0],
  [1.452e-16, -2.304e-18, 0.000005141, 3.907e-11, 2.11e-8, 0],
  [1.654e-16, -2.639e-18, 0.000005172, 4.596e-11, 2.636e-8, 0],
  [1.884e-16, -3.03e-18, 0.000005208, 5.442e-11, 3.278e-8, 0],
  [2.152e-16, -3.501e-18, 0.00000525, 6.519e-11, 4.079e-8, 0],
  [2.473e-16, -4.098e-18, 0.0000053, 7.964e-11, 5.113e-8, 0],
  [2.871e-16, -4.935e-18, 0.00000536, 1.009e-10, 6.562e-8, 0],
  [3.396e-16, -6.481e-18, 0.000005435, 1.375e-10, 9.124e-8, 0],
  [4.162e-16, -1.115e-17, 0.000005533, 2.14e-10, 1.641e-7, 0],
  [5.489e-16, -3.104e-17, 0.000005684, 3.859e-10, 4.746e-7, 0],
  [8.248e-16, -1.161e-16, 0.000005957, 7.461e-10, 0.000001837, 0],
  [1.451e-15, -4.385e-16, 0.000006496, 1.492e-9, 0.000007074, 0],
  [2.796e-15, -1.503e-15, 0.000007477, 3.124e-9, 0.00002215, 0],
  [5.253e-15, -4.136e-15, 0.000008816, 6.052e-9, 0.00004526, 0],
  [9.105e-15, -9.392e-15, 0.00001033, 1.065e-8, 0.00006676, 1.328e-8],
  [1.434e-14, -1.859e-14, 0.00001199, 1.741e-8, 0.00008661, 0.00006466],
  [2.06e-14, -3.297e-14, 0.0000138, 2.66e-8, 0.0001076, 0.00414],
  [2.734e-14, -5.356e-14, 0.00001574, 3.832e-8, 0.0001306, 0.0422],
  [3.385e-14, -8.117e-14, 0.00001776, 5.264e-8, 0.0001556, 0.1712],
  [3.939e-14, -1.164e-13, 0.00001986, 6.957e-8, 0.0001826, 0.4061],
  [4.32e-14, -1.597e-13, 0.00002202, 8.912e-8, 0.0002117, 0.6829],
  [4.45e-14, -2.113e-13, 0.00002421, 1.113e-7, 0.0002428, 0.9038],
  [4.257e-14, -2.713e-13, 0.00002643, 1.36e-7, 0.000276, 1],
  [3.671e-14, -3.399e-13, 0.00002868, 1.633e-7, 0.0003115, 0.9584],
  [2.629e-14, -4.17e-13, 0.00003094, 1.931e-7, 0.0003491, 0.8106],
  [1.072e-14, -5.025e-13, 0.00003322, 2.254e-7, 0.0003892, 0.6114],
  [-1.054e-14, -5.962e-13, 0.0000355, 2.601e-7, 0.0004316, 0.4127],
  [-3.797e-14, -6.979e-13, 0.00003778, 2.972e-7, 0.0004765, 0.2495],
  [-7.198e-14, -8.073e-13, 0.00004007, 3.367e-7, 0.0005241, 0.1352],
  [-1.13e-13, -9.242e-13, 0.00004236, 3.784e-7, 0.0005745, 0.0656],
  [-1.613e-13, -1.048e-12, 0.00004464, 4.224e-7, 0.0006279, 0.0286],
];
