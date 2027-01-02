/**
 * Walking drops (PLAN 34a-22-pilotwave), for Physics Lens 6: the measured
 * numbers of a drop that bounces on a shaken bath and is steered by the waves
 * it makes, which the GPU's step (src/gpu/walkers.ts, wgsl/walkers.ts) and its
 * check (`npm run walkers`) both read. No GPU, no DOM.
 *
 * What happens in a real dish (Couder, Protière, Fort and Boudaoud, Nature
 * 437, 208, 2005). Shake a dish of silicone oil up and down a little less
 * hard than makes its surface stand up in Faraday waves. A drop of the same
 * oil set on it does not sink in: a film of air is trapped under it at each
 * landing, and it bounces. Each landing dents the surface, and because the
 * shaking is nearly strong enough to hold a wave up by itself, the dent rings
 * on for many bounces as a standing wave of circles, all of one wavelength,
 * the Faraday wave's. The drop lands on the waves of its own last landings. At
 * rest on the top of its own hill it is balanced but not steady: the least
 * step aside and every landing is on a slope, which pushes it on, and it
 * walks, at about a centimetre a second, with its wave under it. It feels the
 * other drops' waves the same way, so drops turn round each other, pair up and
 * bounce off each other without touching.
 *
 * The laws, and nothing fitted here:
 *
 *   - **The wave** is the shaken dish's own (src/lib/faraday.ts): a landing is
 *     an impulse on it. An impulse P pressing at one point sets the surface
 *     moving at -(k tanh kh / rho) P in every wave k (linear surface waves,
 *     Lamb §228). Over one bounce a drop that neither rises nor falls in the
 *     mean gives P = m g T, T the bounce, which is two cycles of the shaking.
 *     So in the slow amplitude Z = u + i v that the solver steps
 *     (eta = u cos(wt) - v sin(wt)), landings at the phase a feed
 *        dZ/dt = (m g k tanh kh / rho w) (su + i sv),
 *     where su and sv are near sin a and cos a (`walkerLanding`, below).
 *     How long the dent rings, and that it rings as circles of the Faraday
 *     wavelength, is not written anywhere: the solver's own pump and damping
 *     do it, and it is longer the nearer Shake is to the threshold. That is
 *     the drop's memory.
 *   - **The push** is the slope under the drop at the landing, times its
 *     weight: -m g grad(u ru - v rv), ru and rv near cos a and sin a. The
 *     phase enters once in the wave and once in the push, and the two make
 *     about sin(2a) / 2. Moláček and Bush (J. Fluid Mech. 727, 612, 2013)
 *     put sin(2a) between 0.25 and 0.65 for walkers and take 0.5 when they
 *     take one number, as Oza, Rosales and Bush (J. Fluid Mech. 737, 552,
 *     2013) do and as this does.
 *   - **The drag** is what each landing loses along the surface,
 *     C m g sqrt(rho R / sigma), C = 0.17, and the air's, 6 pi R mu_air
 *     (the same papers). The first is against the surface, so a drop is also
 *     carried by the liquid when the liquid flows; the second is against still air.
 *   - **The size** of a drop that walks. A drop is a spring, and it walks only
 *     where its own ringing keeps time with the shaking: the vibration number
 *     2 pi f / sqrt(sigma / rho R^3) near 0.8 (Moláček and Bush). That is
 *     0.38 mm at the 80 Hz of the experiments and 0.70 mm at 32 Hz.
 *
 * Held against the experiment (Moláček and Bush's figure 5a: the same oil, 80
 * Hz, R = 0.4 mm, which first walks at 0.81 of the threshold). Worked out
 * landing by landing with the exact equation of each wave and no number of
 * ours, a drop first walks between 0.82 and 0.84 of it, and goes 13.6 mm/s at
 * 0.94 where they measured 14.2. In between it is slow, 11.2 at 0.90 where
 * they have about 13.8. The app's sum, averaged over the bounce, is a tenth
 * slower again. (`npm run walkers`, "book".)
 *
 * The first version here walked 1.6 times too fast and passed a check that
 * asked only for "5 to 20 mm/s". Three things were missing, and all three are
 * about how little of a landing pushes. At 15 degrees of phase the push is
 * the small difference between what a landing leaves in step with the shaking
 * and what it leaves a quarter turn from it, so a correction of a few
 * hundredths to either is a quarter of the push. They are in `walkerLanding`
 * (the wave's own third harmonic, and its damping and pumping inside one
 * cycle), in the wave's tuning (wgsl/faraday.ts, `rings.w`), and in when a
 * dent is laid (wgsl/walkers.ts, "half a bounce old").
 *
 * The shortcuts, by name. The bounce is averaged over its period, as Oza,
 * Rosales and Bush average it, which costs the tenth above: the drop's rise and fall is not stepped, and
 * the strobe that holds the wave still for the eye (src/gpu/faraday.ts) makes
 * a real drop seem to glide in the same way (PLAN 34a-22-pilotwave-a for the
 * bounce itself). The phase a is one number, where it drifts a little with
 * Shake. Shaking too weak to lift a drop would let it sink in; here it stays,
 * and only stands still. And the drops' size follows the shaking's pitch at
 * once, as if a hand had laid new ones in the same places.
 */
import { FARADAY_G, type FaradayBath } from './faraday';

/** The Lens Type that draws them (lib/physicsLens.ts, PHYSICS_LENS_TYPES). */
export const WALKER_LENS_TYPE = 6;
/** The bath and the drops: 20 cSt silicone oil as the experiments' own (Moláček and Bush 2013): surface tension N/m, density kg/m³, viscosity m²/s. */
export const WALKER_SIGMA = 0.0206;
export const WALKER_RHO = 949;
export const WALKER_NU = 20.9e-6;
/** Silicone oil's refractive index. */
export const WALKER_INDEX = 1.4;
export const WALKER_BATH: FaradayBath = Object.freeze({ nu: WALKER_NU, surface: WALKER_SIGMA / WALKER_RHO });
/** The share of its speed along the surface a drop loses at a landing, over sqrt(sigma / rho R) (Moláček and Bush 2013). */
export const WALKER_SKID = 0.17;
/** sin of twice the landing's phase (Moláček and Bush 2013: 0.25 to 0.65, and 0.5 where they take one number). */
export const WALKER_SIN_PHASE = 0.5;
/** The vibration number of a drop that walks. */
export const WALKER_VIBRATION = 0.8;
/** Air's viscosity, Pa s. */
export const WALKER_AIR_MU = 1.84e-5;
/** How many drops are laid: a little under two wavelengths apart at 32 Hz, so each has room to walk and all feel each other. */
export const WALKERS = 48;
/** How far from the middle a drop may go, over the dish's width: the rim, where the bath is too shallow to hold the wave up and a walker turns back. */
export const WALKER_RIM = 0.46;

/** The radius, metres, of a drop that walks on a bath shaken at `hz`. */
export function walkerRadius(hz: number, surface = WALKER_BATH.surface): number {
  return Math.cbrt(surface / ((2 * Math.PI * hz) / WALKER_VIBRATION) ** 2);
}

/** What a drop of radius R loses of its speed a second: along the surface at its landings (`walkerSkid`), and to the air (`walkerAir`). */
export function walkerSkid(R: number): number {
  return WALKER_SKID * FARADAY_G * Math.sqrt((WALKER_RHO * R) / WALKER_SIGMA);
}
export function walkerAir(R: number): number {
  return (6 * Math.PI * WALKER_AIR_MU * R) / (((4 * Math.PI) / 3) * R ** 3 * WALKER_RHO);
}

/**
 * How hard two drops of radius R that meet push each other apart, 1/s² (a
 * force over the distance they are pressed together, over the mass): each is a
 * ball held round by its surface, so sigma over its mass. At a sixteenth of
 * this, the first try, two laid side by side sat a fifth of their width into
 * each other, pulled together by their own dents.
 */
export function walkerSpring(R: number): number {
  return WALKER_SIGMA / (((4 * Math.PI) / 3) * R ** 3 * WALKER_RHO);
}

/** How large the pump may be, over half the shaking's angular rate, before the corrections below stop growing with it: they are the first terms of a series in it. */
export const WALKER_PUMP_TOP = 0.3;

/**
 * What a landing at the phase a puts into the wave's slow amplitude, and what
 * it reads from it: writes (su, sv, ru, rv) at `to` in `out`. `k` is the
 * shaken wave, `c` its damping (1/s), `accel` the shaking (m/s²).
 *
 * The solver writes the surface as u cos(wt) - v sin(wt) with u and v slow.
 * A surface that is pumped at 2w is not quite that. The pump beats with the
 * wave and adds its third harmonic, e (u sin 3wt + v cos 3wt) with e = f / 4w,
 * f the pump's strength; and u and v change inside one cycle, which is part
 * of how fast the surface moves. A landing is a kick: it leaves the surface's
 * height as it was and changes its speed. So u and v just after it solve
 *    height:  u (cos a + e sin 3a) - v (sin a - e cos 3a) = 0
 *    speed:   u pu + v pv = -(the kick)
 * and the next landing reads the height, the same first line. With no pump
 * and no damping this is (sin a, cos a) and (cos a, sin a). Near the
 * threshold of the experiments (20 cSt, 80 Hz) it takes the in-step part from
 * 0.26 to 0.22, and the drop's speed down by a third with it.
 */
export function walkerLanding(out: Float32Array, to: number, hz: number, accel: number, k: number, c: number, depth: number, sin2 = WALKER_SIN_PHASE): void {
  const w = Math.PI * hz, a = Math.asin(sin2) / 2, s = Math.sin(a), q = Math.cos(a);
  const f = Math.min((accel * k * Math.tanh(k * depth)) / (4 * w), WALKER_PUMP_TOP * w), e = f / (4 * w);
  const d = (0.75 * f * f - 0.5 * c * c) / w;
  const ru = q + e * Math.sin(3 * a), rv = s - e * Math.cos(3 * a);
  const pu = -w * s + (f - c) * q - d * s + 3 * w * e * Math.cos(3 * a);
  const pv = -w * q + (f + c) * s - d * q - 3 * w * e * Math.sin(3 * a);
  const g = -w / (rv * pu + ru * pv);
  out[to] = g * rv; out[to + 1] = g * ru; out[to + 2] = ru; out[to + 3] = rv;
}

/**
 * Where the drops are laid, metres from the field's corner: a sunflower's
 * spiral (each turned the golden angle from the last, so none lines up with
 * another), each nudged up to a fifth of the way to its neighbour so the
 * waves do not pull evenly on it. At rest: what sets them walking is the
 * waves, as it is when a hand lays them.
 */
export function walkerPlaces(dish: number, count = WALKERS): Float32Array {
  const out = new Float32Array(count * 2);
  const reach = WALKER_RIM * 0.94 * dish;
  let seed = 7;
  const nudge = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed / 0x7fffffff - 0.5) * 0.4 * (reach / Math.sqrt(count)); };
  for (let i = 0; i < count; i++) {
    const r = reach * Math.sqrt((i + 0.5) / count), a = i * Math.PI * (3 - Math.sqrt(5));
    out[2 * i] = 0.5 * dish + r * Math.cos(a) + nudge();
    out[2 * i + 1] = 0.5 * dish + r * Math.sin(a) + nudge();
  }
  return out;
}
