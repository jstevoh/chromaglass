/**
 * Physics Lens 2, Polymer, rebuilt on a stress the liquid really carries
 * (PLAN 34a-22-polymer).
 *
 * What it was. `elastic-turbulence` in wgsl/physicsCartridges.ts (kept there,
 * out of use) ran lines along the flow's stretch and lit them with `sin` of
 * the clock, made them recoil on the beat, and smeared the whole into its own
 * last frame. Nothing in the liquid was elastic: the threads were drawn on it,
 * and when the sound stopped they went on moving over a still plate.
 *
 * What it is now. The liquid is one that laboratories use to see stress: soap
 * in water whose molecules have joined into long threads (lib/polymer.ts has
 * the liquid, its measured numbers and the papers). The solver carries the
 * stretch of those threads (gpu/polymerPlate.ts): the flow carries it along
 * and pulls it out, it lets go over two seconds, and while it is stretched it
 * pulls back on the flow. This lens only looks at it, the way it is looked at
 * in a laboratory, between crossed polarizers.
 *
 *   A liquid of threads at rest is the same in every direction and light goes
 *   through it as through water, so between crossed polarizers it is black.
 *   Where the threads are pulled out they line up, and light that swings
 *   along them runs at another speed from light that swings across them. The
 *   lag between the two is the stress-optical law: the stress-optical
 *   coefficient, times the difference of the two principal stresses in the
 *   plane of the dish, times the depth of the liquid, and the light crosses
 *   it twice (POLYMER_PASSES below).
 *
 *   The sheets each have a quarter-wave plate (a circular polariscope), so
 *   what comes through is sin^2(pi lag / wavelength) whichever way the
 *   threads lie. With plain sheets every thread lying along either sheet is
 *   black too, which lays a broad dark cross over every swirl and says more
 *   about the sheets than about the liquid.
 *
 *   Colour comes of that law alone. Each wavelength comes round at its own
 *   lag, so a growing stress runs through grey, white, straw, orange, purple,
 *   blue and green, Newton's order, and a colour is a reading of the stress.
 *   The table is the plate's own (lib/polar.ts: 31 wavelengths under the
 *   lamp, weighed by the eye). The dye then takes its share of the light as
 *   it does on the plate, by Beer and Lambert's law.
 *
 * What it does not read, on purpose: the clock, the sound, its own last
 * frame, a noise texture, or any function of a pixel's position. Its motion
 * is the liquid's. `npm run lensreal` holds that, and `npm run polymerstress`
 * holds the field it reads to the model's own solution.
 *
 * The field is a millimetre a cell and a projector's pixel is a tenth of
 * that, so it is read through a cubic B-spline: smooth to its second
 * derivative, so no cell shows in a colour band, and never outside the
 * values it is given, so it cannot make a stress that is not there.
 *
 * The dial. Parameter 0 multiplies the lag, which is what a deeper dish would
 * do. The look's Lens Detail scales it (draw.ts: 0.45 to 1.55 times), so its
 * middle is the liquid as it is and its top is past real.
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';
import { LENS_SURFACE_WGSL } from '../lensSurface';
import { polarTableWgsl } from '../../../lib/polar';
import { POLYMER_MODULUS, POLYMER_STRESS_OPTIC } from '../../../lib/polymer';

const f = (v: number) => {
  const s = v.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

/**
 * How many times the light crosses the liquid. The sheets are laid out as in
 * a reflection polariscope, with a mirror under the dish: the lamp's light
 * goes down through the liquid and comes back up through it, which doubles
 * the lag and is why laboratories do it to a liquid that shows little. Going
 * through once, this one is grey up to a flow of a centimetre a second and
 * only a hard stir reached a colour.
 */
export const POLYMER_PASSES = 2;
/**
 * How much of a dye's colour the liquid takes each time the light crosses
 * it, against the same dye on the plain plate. Less than all of it: the
 * colours here are the light's own, and at the plate's full strength a
 * poured dye left only its own band of them.
 */
export const POLYMER_DYE_SHARE = 0.2;
/** Nanometres of lag, one way, for each unit of stretch difference in each metre of depth. */
export const POLYMER_LAG_NM = POLYMER_STRESS_OPTIC * POLYMER_MODULUS * 1e9;

/** The lens's own source, without the modules it is built on: what `npm run lensreal` searches for a clock or a sound. */
export const POLYMER_BODY_WGSL = /* wgsl */ `
const POLYMER_LAG_NM: f32 = ${f(POLYMER_LAG_NM)};
const POLYMER_DYE_SHARE: f32 = ${f(POLYMER_DYE_SHARE)};
const POLYMER_PASSES: f32 = ${f(POLYMER_PASSES)};
// The dye texture's packing (wgsl/plate/shared.ts, decodeDensity): a value v holds a density of v * v * 8.
const POLYMER_DENSITY_SCALE: f32 = 8.0;

/*
  The threads' stretch in the dish's plane, (Cxx, Cxy, Cyy), through a cubic B-spline, and how much of this place is
  ferrofluid or oil. Those hold no threads, and a cell of them says so by being at rest. Spread over its neighbours that
  rest was a pale seam, stepped like the cells, round every drop: so only the water's cells are asked, and where the
  water ends is the share's own half way, between cells.
*/
// nematicQTex is the stretch here: this lens's own field stands in that place while it is drawn (ownField).
fn polymerStretch(fuv: vec2f) -> vec4f {
  let size = vec2i(textureDimensions(nematicQTex));
  let p = fuv * vec2f(size) - 0.5;
  let i = vec2i(floor(p));
  let t = p - floor(p);
  let s = 1.0 - t;
  let w0 = s * s * s / 6.0;
  let w1 = (4.0 + t * t * (3.0 * t - 6.0)) / 6.0;
  let w2 = (4.0 + s * s * (3.0 * s - 6.0)) / 6.0;
  let w3 = t * t * t / 6.0;
  let wx = vec4f(w0.x, w1.x, w2.x, w3.x);
  let wy = vec4f(w0.y, w1.y, w2.y, w3.y);
  var sum = vec4f(0.0);
  var other = 0.0;
  for (var y = 0; y < 4; y++) {
    for (var x = 0; x < 4; x++) {
      let q = clamp(i + vec2i(x - 1, y - 1), vec2i(0), size - 1);
      let c = textureLoad(nematicQTex, q, 0);
      if (c.w <= 0.5) { sum += wx[x] * wy[y] * vec4f(c.xyz, 1.0); }
      if ((x == 1 || x == 2) && (y == 1 || y == 2)) { other += select(s.x, t.x, x == 2) * select(s.y, t.y, y == 2) * c.w; }
    }
  }
  if (sum.w < 1e-4) { return vec4f(1.0, 0.0, 1.0, 1.0); }
  return vec4f(sum.xyz / sum.w, other);
}

/*
  Between circular polarizers: the lamp's colour after a lag of g nanometres,
  1 where all of it comes through. 'across' is how far the lag runs over this
  pixel. At a hand's edge a dozen colours can pass in one, and a pixel that
  took the colour at its middle sparkled; a camera's takes them all in. The
  mean of sin^2(pi g / lambda) over a width w swings about a half by
  sin(pi w / lambda) / (pi w / lambda) of its whole swing, taken here at the
  eye's own wavelength.
*/
fn polymerLight(g: f32, across: f32) -> vec3f {
  let t = clamp(g / POLAR_STEP_NM, 0.0, f32(POLAR_STEPS - 1u));
  let i = min(u32(t), POLAR_STEPS - 2u);
  let s = mix(POLAR_S[i], POLAR_S[i + 1u], t - f32(i));
  let w = clamp(across / 555.0, 1e-3, 1.0) * 3.14159265;
  let swing = (sin(w) / w) * (1.0 - smoothstep(POLAR_MAX_NM, POLAR_MAX_NM + POLAR_FADE_NM, g));
  // The deepest of these colours are purer than a screen has: they come out with a little less than none of one primary, and a power of that is not a number.
  return max(mix(vec3f(0.5), s, swing), vec3f(0.0));
}

fn cartridge(uv: vec2f) -> vec4f {
  let plateCol = textureSampleLevel(plateTex, samp, uv, 0.0).rgb;
  let fuv = lensPlateUv(uv);
  let cell = lensSurfaceAt(fuv);
  // No stress carried yet (the lens was picked this frame): a liquid at rest, which is dark.
  var apart = 0.0;
  var other = 0.0;
  if ((u32(U.flags) & 128u) != 0u) {
    let c = polymerStretch(fuv);
    apart = length(vec2f(c.x - c.z, 2.0 * c.y));
    other = c.w;
  }
  let lag = POLYMER_PASSES * POLYMER_LAG_NM * apart * max(cell.liquid, 0.0) * max(param(0u), 0.0);
  // Asked for ahead of the returns below: a pixel's neighbours must all ask, or the answer means nothing.
  let across = fwidth(lag);
  // Ferrofluid is black and oil at rest in the dark between the sheets: no light, from an edge one pixel wide.
  let water = clamp(0.5 + (0.5 - other) / max(fwidth(other), 1e-3), 0.0, 1.0);
  // No surface this frame (the plate's pass still building), or a pixel past the plate's edge: the plate as it is.
  if (cell.on < 0.5 || fuv.x < 0.0 || fuv.y < 0.0 || fuv.x > 1.0 || fuv.y > 1.0) { return vec4f(plateCol, 1.0); }

  let raw = textureSampleLevel(fluidDye, samp, fuv, 0.0).rgb;
  let through = exp(-POLYMER_PASSES * POLYMER_DYE_SHARE * POLYMER_DENSITY_SCALE * raw * raw);
  let shade = polymerLight(lag, across) * through * water;

  // The chain carries light on Physical and a picture on Classic: mixed as light, and encoded back as the plate's display encodes (lenses/oobleck.ts).
  let amount = clamp(U.mixAmount, 0.0, 1.0);
  if ((u32(U.flags) & 2u) != 0u) { return vec4f(mix(plateCol, shade, amount), 1.0); }
  let under = pow(max(plateCol, vec3f(0.0)), vec3f(2.2));
  return vec4f(pow(mix(under, shade, amount), vec3f(1.0 / 2.2)), 1.0);
}
`;

export const POLYMER_LENS: BuiltInPhysicsCartridge = {
  id: 'elastic-turbulence',
  name: 'Elastic Liquid, Crossed Polarizers',
  description: 'A liquid of long soap threads that the flow stretches and that pulls back, its stress carried by the solver and seen by its birefringence in a circular polariscope.',
  usesFeedback: false,
  defaultParams: [1],
  ownField: 'polymerC',
  palette: ['#ffe9a8', '#d2459b', '#2f7fe0'],
  wgsl: `${LENS_SURFACE_WGSL}\n${polarTableWgsl()}\n${POLYMER_BODY_WGSL}`,
};
