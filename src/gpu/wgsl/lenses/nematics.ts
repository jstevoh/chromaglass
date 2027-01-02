/**
 * Physics Lens 4, Nematics, rebuilt on the solver's liquid crystal (PLAN 34a-22-nematics).
 *
 * What it was. `active-nematics` in wgsl/physicsCartridges.ts (kept there, out
 * of use) did read the solver's rods, and then painted over them: it added the
 * plate's velocity to them as if that were a direction, turned the polariser
 * by the clock, drew a hair-fine weave by `sin` of the pixel's place, chose its
 * colours from the music's harmony and a slope across the dish, lit the
 * defects up in gold and blue, and smoothed it all through its own last frame.
 *
 * What it is now. A dish of rod-shaped particles is clear to the eye. It is
 * seen as it is on a microscope's stage: a white lamp, a polariser, the dish,
 * and a second polariser turned a quarter turn from the first. With nothing in
 * the dish, or plain water, or oil, the two stop all the light. Rods that lie
 * together split the light into two waves, one along them and one across,
 * which cross the dish at slightly different speeds and come out of step; put
 * back together by the second polariser, what passes at a wavelength w is
 *
 *   T(w) = sin^2(2 (t - p)) sin^2(pi R / w)
 *
 * with t the rods' angle, p the first polariser's, and R the retardation: how
 * far the one wave has fallen behind the other. Everything in the picture is
 * that one line. Where the rods lie along either polariser it is dark, so dark
 * brushes run through the dish, and round a half-charge defect, where the rods
 * turn by half a turn, there are exactly two of them (the look's text used to
 * say four, which is a whole-charge defect's, and this liquid has none). The
 * colour is the second factor: R a little over a green wavelength stops the
 * green and leaves magenta, more of it leaves blue, less leaves gold, in the
 * order Michel and Levy charted in 1888.
 *
 *   R = NEMATIC_DN S d     S the order, d the depth the rods fill
 *
 * S is the solver's own (gpu/nematicPlate.ts), so a defect's middle, where the
 * rods have no common direction, is dark by the same law and not by a spot
 * drawn there. d is the plate's real liquid less its oil (wgsl/lensSurface.ts),
 * so a press, which thins the liquid under a palm, runs the colours down their
 * order, and an oil lens is black: oil has no direction in it.
 *
 * NEMATIC_DN is measured. fd virus, the rod this physics is best known from,
 * splits light by 3.8e-5 for each milligram in a millilitre when its rods all
 * lie one way (Purdy and others 2003). At the 7 mg/ml taken here it is
 * 2.66e-4: 532 nm over the dish's 2 mm, just at the first order's end, where a
 * small change of depth or order changes the colour most.
 *
 * The dyes are filters in the same light, by Beer and Lambert's law at the
 * strength the plate itself draws them (shared.ts dyeDepth).
 *
 * The polarisers are fixed to the room, so a turning plate turns its rods past
 * them and the brushes sweep the dish, as they do when a microscope's stage is
 * turned. The lamp is set so that light both factors let through whole comes
 * out at 1: a lamp twice as bright as the plate's, since the first polariser
 * stops half of any unpolarised light.
 *
 * The dial. Parameter 0 multiplies R. The look's Lens Detail scales it
 * (draw.ts: 0.45 to 1.55 times), so its middle is 7 mg/ml and its ends a
 * thinner and a thicker suspension.
 *
 * What it does not read, on purpose: the clock, the sound, its own last frame,
 * a noise texture, or any function of a pixel's position (`npm run lensreal`,
 * and `npm run lensnematics` for the optics by hand).
 *
 * Shortcuts, in the plan (34a-22-nematics-a, -b): light is taken straight down
 * through the dish, so a slanted ray's longer path and the surface's slope do
 * not change R; and NEMATIC_DN is one number, where a real one falls a few per
 * cent from blue to red.
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';
import { LENS_SURFACE_WGSL } from '../lensSurface';

const f = (v: number) => {
  const s = v.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

/** How much faster light goes across fully ordered rods than along them, as a difference of index: 3.8e-5 per mg/ml (Purdy et al. 2003), at 7 mg/ml. */
export const NEMATIC_DN = 3.8e-5 * 7;
/** A dye's absorbance per unit of its density over the rest gap, as the plate draws it (plate/shared.ts, dyeDepth). */
export const NEMATIC_DYE_DEPTH = 2.8;
/** The depth that is over, in metres: the plate's rest gap. */
export const NEMATIC_DYE_GAP = 0.002;

/** The lens's own source, without the modules it is built on: what `npm run lensreal` searches for a clock or a sound. */
export const NEMATICS_BODY_WGSL = /* wgsl */ `
const NEMATIC_DN: f32 = ${f(NEMATIC_DN)};
const NEMATIC_DYE_DEPTH: f32 = ${f(NEMATIC_DYE_DEPTH)};
const NEMATIC_DYE_GAP: f32 = ${f(NEMATIC_DYE_GAP)};
// The dye texture's packing (wgsl/plate/shared.ts, decodeDensity): a value v holds a density of v * v * 8.
const NEMATIC_DENSITY_SCALE: f32 = 8.0;

/*
  The rods at a plate uv, (Qxx, Qxy), smooth across their 128 cells by the
  cubic B-spline's weights. Between four cells a bilinear read has a corner at
  every cell, and sin^2 of it drew the grid as facets along every brush.
*/
fn nematicRods(fuv: vec2f, n: i32) -> vec2f {
  let p = fuv * f32(n) - 0.5;
  let c = vec2i(floor(p));
  let t = p - floor(p);
  let s = 1.0 - t;
  var w = array<vec2f, 4>(s * s * s, 4.0 - 6.0 * t * t + 3.0 * t * t * t, 4.0 - 6.0 * s * s + 3.0 * s * s * s, t * t * t);
  var sum = vec2f(0.0);
  for (var j = 0; j < 4; j++) {
    for (var i = 0; i < 4; i++) {
      sum += w[i].x * w[j].y * textureLoad(nematicQTex, clamp(c + vec2i(i - 1, j - 1), vec2i(0), vec2i(n - 1)), 0).xy;
    }
  }
  return sum / 36.0;
}

fn cartridge(uv: vec2f) -> vec4f {
  let plateCol = textureSampleLevel(plateTex, samp, uv, 0.0).rgb;
  let fuv = lensPlateUv(uv);
  let cell = lensSurfaceAt(fuv);
  let n = i32(textureDimensions(nematicQTex).x);
  // No rods or no surface this frame (one still being built), or a pixel past the plate's edge: the plate as it is.
  if (n < 2 || cell.on < 0.5 || fuv.x < 0.0 || fuv.y < 0.0 || fuv.x > 1.0 || fuv.y > 1.0) { return vec4f(plateCol, 1.0); }

  let q = nematicRods(fuv, n);
  let order = min(2.0 * length(q), 1.0);
  /*
    sin^2(2 (t - p)): Q is S/2 (cos 2t, sin 2t), and the first polariser lies
    along the screen's x, which the plate's turn puts at p on the plate.
  */
  let c2 = U.plateView.x * U.plateView.x - U.plateView.y * U.plateView.y;
  let s2 = 2.0 * U.plateView.x * U.plateView.y;
  let across = (q.y * c2 - q.x * s2) / max(length(q), 1e-6);
  let open = across * across;

  // The retardation, in nanometres, over the depth the rods fill: the liquid that is not oil.
  let depth = max(cell.liquid - cell.oil, 0.0);
  let retard = NEMATIC_DN * order * depth * 1.0e9 * max(param(0u), 0.0);
  var passed = vec3f(0.0);
  for (var i = 0u; i < OPTICS_BANDS; i++) {
    let s = sin(3.14159265 * retard / optBandNm(i));
    passed += optBandRgb(i) * (s * s);
  }

  let raw = textureSampleLevel(fluidDye, samp, fuv, 0.0).rgb;
  let dye = optBeer(raw * raw * (NEMATIC_DENSITY_SCALE * NEMATIC_DYE_DEPTH / NEMATIC_DYE_GAP), cell.liquid);
  let shade = max(passed, vec3f(0.0)) * open * dye;

  // Mixed with the plate as light, as the other rebuilt lenses are (lenses/oobleck.ts): light on Physical, an encoded picture on Classic.
  let amount = clamp(U.mixAmount, 0.0, 1.0);
  if ((u32(U.flags) & 2u) != 0u) { return vec4f(mix(plateCol, shade, amount), 1.0); }
  let under = pow(max(plateCol, vec3f(0.0)), vec3f(2.2));
  return vec4f(pow(mix(under, shade, amount), vec3f(1.0 / 2.2)), 1.0);
}
`;

export const NEMATICS_LENS: BuiltInPhysicsCartridge = {
  id: 'active-nematics',
  name: 'Active Nematic Liquid Crystal',
  description: 'The plate\'s active liquid crystal between crossed polarisers: dark where the rods lie along either one, two dark brushes to every half-charge defect, and the colours of the depth they fill.',
  usesFeedback: false,
  defaultParams: [1],
  palette: ['#4b2dff', '#ffb300', '#ff007f'],
  wgsl: `${LENS_SURFACE_WGSL}\n${NEMATICS_BODY_WGSL}`,
};
