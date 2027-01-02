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
 *        dZ/dt = (m g k tanh kh / rho w) (sin a + i cos a).
 *     How long the dent rings, and that it rings as circles of the Faraday
 *     wavelength, is not written anywhere: the solver's own pump and damping
 *     do it, and it is longer the nearer Shake is to the threshold. That is
 *     the drop's memory.
 *   - **The push** is the slope under the drop at the landing, times its
 *     weight: -m g grad(u cos a - v sin a). The phase enters once in the
 *     wave and once in the push, and the two make sin(2a) / 2. Moláček and
 *     Bush (J. Fluid Mech. 727, 612, 2013) measured sin(2a) between 0.2 and
 *     0.5 for walkers; Oza, Rosales and Bush (J. Fluid Mech. 737, 552, 2013)
 *     take it as a constant, as this does.
 *   - **The drag** is what each landing loses along the surface,
 *     C m g sqrt(rho R / sigma), C = 0.17, and the air's, 6 pi R mu_air
 *     (the same papers). The first is against the surface, so a drop is also
 *     carried by the liquid when the liquid flows; the second is against still air.
 *   - **The size** of a drop that walks. A drop is a spring, and it walks only
 *     where its own ringing keeps time with the shaking: the vibration number
 *     2 pi f / sqrt(sigma / rho R^3) near 0.8 (Moláček and Bush). That is
 *     0.38 mm at the 80 Hz of the experiments and 0.70 mm at 32 Hz.
 *
 * Held against the published numbers: with their oil, 80 Hz and R = 0.4 mm
 * this sum, with no number of ours in it, starts a drop walking at 0.75 of the
 * threshold and gives 9 to 18 mm/s from there to 0.9 of it; they report
 * walking from about 0.75 to 0.85 and 5 to 15 mm/s. (`npm run walkers`, line
 * "book".)
 *
 * The shortcuts, by name. The bounce is averaged over its period, as Oza,
 * Rosales and Bush average it: the drop's rise and fall is not stepped, and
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
/** sin of twice the landing's phase (Moláček and Bush 2013 measured 0.2 to 0.5). */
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

/** What a drop of radius R loses of its speed a second: along the surface at its landings, and to the air. */
export function walkerDrag(R: number): { skid: number; air: number } {
  const m = ((4 * Math.PI) / 3) * R ** 3 * WALKER_RHO;
  return {
    skid: WALKER_SKID * FARADAY_G * Math.sqrt((WALKER_RHO * R) / WALKER_SIGMA),
    air: (6 * Math.PI * WALKER_AIR_MU * R) / m,
  };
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

/** The sine and cosine of the landing's phase. */
export function walkerPhase(sin2 = WALKER_SIN_PHASE): { sin: number; cos: number } {
  const a = Math.asin(sin2) / 2;
  return { sin: Math.sin(a), cos: Math.cos(a) };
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
