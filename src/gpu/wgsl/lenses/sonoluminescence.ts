/**
 * Physics Lens 9, Sonolum, rebuilt on bubbles a sound field really drives
 * (PLAN 34a-22-sonoluminescence).
 *
 * What it was. `sonoluminescence` in wgsl/physicsCartridges.ts (kept there,
 * out of use) drew branches of light out of noise, moved them by the clock,
 * and flashed the whole with the beat. No sound crossed the liquid and no
 * bubble was ever there: the picture was the same over an empty dish.
 *
 * What it is now. Beside the plate the solver carries a sound in the dish
 * (gpu/sonoPlate.ts; the physics, its numbers and its papers are in
 * lib/sono.ts). A disc in the middle of the glass rings at 26,500 swings a
 * second, the sound stands between it and the rim, and where it is loud
 * enough the gas in the glass's crevices opens into bubbles. The sound
 * pushes each of them about, they gather where its push and its flow leave
 * them, and the ones driven hard fall in so fast once a cycle that the gas
 * in them glows white. This lens only looks at that light. It makes none.
 *
 *   The bubbles' own light. Each is a hundredth of a millimetre across, so
 *   what is seen of it is a point, drawn where it went over the time an eye
 *   keeps (wgsl/sono.ts). On the way up it goes through half the liquid's
 *   depth of dye, by Beer and Lambert's law, so in a red pool the stars are
 *   red. The flash's own colour is the black body its gas is, a blue-white.
 *
 *   The glow round them. What does not come straight up wanders in the liquid
 *   between the glasses, losing to the dye what the dye takes, and comes out
 *   where the dye scatters it: a cloud of the dye's own colour round every
 *   crowd of bubbles, and nothing where the liquid is clear.
 *
 * The room is dark and the plate's lamp is out, as it must be to see this at
 * all: so the lens is the bubbles' light alone and the plate's picture comes
 * through only by the look's Lens dial.
 *
 * What it does not read, on purpose: the clock, the sound in the room, its
 * own last frame, a noise texture, or any function of a pixel's position.
 * What music does to it, it does by moving the liquid the sound stands in,
 * or by turning up the sounder (Lens Detail, as a look may map it).
 * `npm run lensreal` holds that, and `npm run sonofield` holds the sound and
 * the bubbles to the laws they are made from.
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';
import { LENS_SURFACE_WGSL } from '../lensSurface';
import { SONO_FLASH } from '../../../lib/sono';

/** How long the picture is exposed for: what a bubble light of one on a square millimetre comes to on screen. */
export const SONO_EXPOSURE = 3.4;
/** How much of the loose light a unit of dye sends up out of the liquid, each primary. */
export const SONO_SCATTER = 2.4;

/**
 * The loose light against a star's, as the eye gets them. A bubble shines every
 * way: what leaves the liquid straight up is its light over a whole sphere,
 * thinned by the square of the liquid's index as it fans out at the surface
 * (1 / (4 pi n2)). Of the rest, the share outside the two cones that get out,
 * cos(asin(1 / n)) = 0.66, is shut in the sheet by total reflection, and a dye
 * that scatters it sends half of it up, as evenly as paper does (1 / pi). So
 * the glow has 0.66 * 0.5 * 4 * 1.333^2 = 2.35 of a star's brightness for the
 * same light: most of what a dish of these shows is its dye, lit from within.
 */
export const SONO_LOOSE = 4 * 0.5 * Math.sqrt(1 - 1 / 1.333 ** 2) * 1.333 ** 2;

const f = (v: number) => {
  const s = v.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

/** The lens's own source, without the modules it is built on: what `npm run lensreal` searches for a clock or a sound. */
export const SONOLUMINESCENCE_BODY_WGSL = /* wgsl */ `
// The bubbles' own light where it went, and that light loose in the liquid (gpu/sonoPlate.ts): in the places of the two textures a rebuilt lens never reads (ownPlaces, below); one dark cell each when there is none.
@group(0) @binding(7) var cg_sonoLight: texture_2d<f32>;
@group(0) @binding(9) var cg_sonoGlow: texture_2d<f32>;
const SONO_FLASH: vec3f = vec3f(${SONO_FLASH.map(f).join(', ')});
const SONO_EXPOSURE: f32 = ${f(SONO_EXPOSURE)};
const SONO_SCATTER: f32 = ${f(SONO_SCATTER)};
const SONO_LOOSE: f32 = ${f(SONO_LOOSE)};

// The loose light through a cubic B-spline: its cells are two and a half millimetres, and read straight they showed as squares.
fn sonoGlowAt(fuv: vec2f) -> vec3f {
  let size = vec2f(textureDimensions(cg_sonoGlow));
  let p = fuv * size - 0.5;
  let i = floor(p);
  let t = p - i;
  let s = 1.0 - t;
  let w0 = s * s * s / 6.0;
  let w1 = (4.0 + t * t * (3.0 * t - 6.0)) / 6.0;
  let w3 = t * t * t / 6.0;
  let w2 = 1.0 - w0 - w1 - w3;
  // Two cells at a time by the sampler's own mix: four reads for sixteen.
  let g0 = w0 + w1;
  let g1 = w2 + w3;
  let a = (i - 0.5 + w1 / g0) / size;
  let b = (i + 1.5 + w3 / g1) / size;
  return g0.y * (g0.x * textureSampleLevel(cg_sonoGlow, samp, vec2f(a.x, a.y), 0.0).rgb + g1.x * textureSampleLevel(cg_sonoGlow, samp, vec2f(b.x, a.y), 0.0).rgb)
       + g1.y * (g0.x * textureSampleLevel(cg_sonoGlow, samp, vec2f(a.x, b.y), 0.0).rgb + g1.x * textureSampleLevel(cg_sonoGlow, samp, vec2f(b.x, b.y), 0.0).rgb);
}

fn cartridge(uv: vec2f) -> vec4f {
  let plateCol = textureSampleLevel(plateTex, samp, uv, 0.0).rgb;
  let fuv = lensPlateUv(uv);
  let cell = lensSurfaceAt(fuv);
  if (!lensOn(cell, fuv)) { return vec4f(plateCol, 1.0); }
  var light = vec3f(0.0);
  // No sound carried yet (the lens was picked this frame): a dark dish.
  if ((u32(U.flags) & 256u) != 0u) {
    // A bubble stands half way up the liquid, so its light comes through half of the dye.
    let stars = textureSampleLevel(cg_sonoLight, samp, fuv, 0.0).r * lensThrough(fuv, cell, 0.5);
    // A dye sends up what it does not take: the share of each primary that is left of its strongest.
    let dye = lensDye(fuv).rgb;
    let most = max(dye.r, max(dye.g, dye.b));
    let body = 1.0 - exp(-SONO_SCATTER * most * max(cell.liquid, 0.0) / LENS_REST_M);
    let hue = vec3f(1.0) - 0.9 * dye / max(most, 1e-4);
    light = (stars + SONO_LOOSE * sonoGlowAt(fuv) * body * hue) * SONO_FLASH;
  }
  // An eye and a film both close up on a strong light: a crowd of bubbles comes up to white and not past it.
  let shade = vec3f(1.0) - exp(-SONO_EXPOSURE * max(param(0u), 0.0) * max(light, vec3f(0.0)));
  return lensOver(plateCol, shade);
}
`;

export const SONOLUMINESCENCE_LENS: BuiltInPhysicsCartridge = {
  id: 'sonoluminescence',
  name: 'Bubbles in a Standing Sound',
  description: 'Bubbles driven by a 26.5 kHz sound standing in the dish, each falling in once a cycle until the gas in it glows, seen by their own light in a dark room.',
  usesFeedback: false,
  ownPlaces: { 7: 'sonoLight', 9: 'sonoGlow' },
  defaultParams: [1],
  palette: ['#dfe8ff', '#8fb4ff', '#3550a0'],
  wgsl: `${LENS_SURFACE_WGSL}\n${SONOLUMINESCENCE_BODY_WGSL}`,
};
