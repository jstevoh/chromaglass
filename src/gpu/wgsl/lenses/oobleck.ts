/**
 * Physics Lens 3, Oobleck, rebuilt on the plate's real surface (PLAN 34a-22a).
 *
 * What it was. `oobleck-fingers` in wgsl/physicsCartridges.ts (kept there,
 * out of use, in case the formula effects come back as an effects pack)
 * built its relief in the shader: cones laid on a hexagonal grid of screen
 * positions, raised by the bass and the kick's envelope and rippled by `sin`
 * of the clock, then lit by three lights it invented and smoothed through a
 * ring of its own last frame. None of it was the liquid. A pour, a stir or a
 * breath moved the plate under it and the fingers stayed where the formula
 * put them; the sound brightened the whole picture, which the owner's rules
 * forbid (drums are hands at one place).
 *
 * What it is now. A dish of cornstarch and water is opaque: what the eye
 * sees is its surface, lit. So this lens draws exactly that, from three
 * things the solver already has.
 *
 *   The shape is the plate's own surface (wgsl/lensSurface.ts): where
 *   the dish is shaken with Shear Thickening up, the height of the
 *   cornstarch in it, holes and all (gpu/cornstarchPlate.ts, which is where
 *   this look's kicks and bass go); over water the gap the kick presses and
 *   the standing waves (gpu/faraday.ts); the oil's lenses. Its
 *   normal is that surface's slope and nothing else.
 *
 *   The body's colour is the dye in it, by Kubelka and Munk's law for a
 *   thick layer that both absorbs and scatters (1931): with K the
 *   absorption and S the scattering per unit depth, the light that comes
 *   back out is R = 1 + K/S - sqrt((K/S)^2 + 2 K/S). Pigments mix by adding
 *   their K and their S (Duncan 1940), which is why paint mixes the way it
 *   does and light does not. The pool itself is dark (K/S of OOBLECK_POOL_KS
 *   gives back 4% of the light, this look's "midnight pool"); each dye adds
 *   absorption in the bands it absorbs and scattering in all of them, so
 *   dyed liquid comes up bright and coloured out of the dark and two dyes
 *   that meet make the colour their pigments would. At the liquid's top the
 *   light crosses water to air, and some of what comes up is turned back
 *   down: Saunderson's correction (1942), with Fresnel's law for the light
 *   going in (the shared optics) and the water's inner reflectance for
 *   diffuse light coming out.
 *
 *   The light is one lamp, a disc held still beside the dish. The body is
 *   lit by Lambert's cosine law on the real normal, so a wave's near slope
 *   is brighter than its far one; the wet gloss is the lamp's mirror image
 *   in the surface by Fresnel's law (optSpecular), which appears only where
 *   a slope is steep enough to throw the lamp at the eye. One radiance
 *   serves both, so the gloss is as bright against the body as it would be.
 *   The lamp is a soft box half a metre across, not a bulb, and that was
 *   measured, not chosen by taste: the pool is dark, so nearly all that
 *   shows of a wave is the lamp's image in it, and under a 0.2 m disc the
 *   lab's shaken dish (slopes of 0.15 rms) showed a handful of burnt-out
 *   specks and no relief, where the soft box lays a sheen on every slope
 *   between about 0.1 and 0.55 that faces it, which is the wave's shape.
 *   The lamp is fixed to the room: on a turning plate it stays put while
 *   the liquid turns under it.
 *
 * What it does not read, on purpose: the clock, the sound, its own last
 * frame, a noise texture, or any function of a pixel's position. `npm run
 * lensreal` holds that two ways: the source names none of them, and on a
 * plate held still the picture does not change by one level when the clock
 * and every sound value are changed.
 *
 * The dial. Parameter 0 is the relief's lift: the surface's slopes and
 * heights drawn this many times their real size. The look's Lens Detail
 * dial scales it (draw.ts: 0.45 to 1.55 times), so its middle is the liquid
 * as it is and its top is past real, as the owner's rule allows a dial to go.
 *
 * Shortcuts, each named in the plan to be replaced (PLAN 34a-22b, c):
 * a slope does not shade the liquid behind it (no cast shadow; that needs a
 * march along the height field toward the lamp); and a jammed patch is as
 * glossy as a flowing one (real cornstarch turns matt where it jams, as the
 * grains poke through the water film). The holes that stay open while the
 * dish is shaken (Merkt 2004) are the liquid's own since 34a-22d; the
 * fingers that stand up out of it are not in a height field's reach
 * (PLAN 34a-22d-2).
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';
import { LENS_SURFACE_WGSL } from '../lensSurface';

const f = (v: number) => {
  const s = v.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

/** K/S of the undyed pool: gives back 4% of the light, (1 - R)^2 / (2 R) at R = 0.04. */
export const OOBLECK_POOL_KS = 11.52;
/** Scattering a dye adds, per unit of its density, against the pool's own (taken as 1). */
export const OOBLECK_PIGMENT_SCATTER = 40;
/** Absorption a dye adds, per unit of its absorbance, on the same scale. */
export const OOBLECK_PIGMENT_ABSORB = 120;
/** Share of diffuse light from air that a flat water surface turns back (n = 1.333; Egan and Hilgeman 1979). */
export const OOBLECK_AIR_DIFFUSE = 0.066;
/** The spread, in radians, of the lamp's image in the wet surface (the grains under the film roughen it). */
export const OOBLECK_GLOSS_ROUGH = 0.04;
/** The lamp: a disc of this radius, this far from the dish's centre, this high above the horizon, at this bearing on the screen (radians from +x toward +y). */
export const OOBLECK_LAMP = { radius: 0.25, distance: 0.6, elevation: 55 * Math.PI / 180, bearing: -2.2 };
/**
 * The lamp's radiance, set so that a level, perfectly white, matt surface at
 * the dish's centre reads 1 under a lamp at full: R E / pi with E the disc's
 * irradiance L pi r^2 cos(i) / (d^2 + r^2), exact on the disc's axis.
 */
export const OOBLECK_LAMP_RADIANCE = (OOBLECK_LAMP.distance ** 2 + OOBLECK_LAMP.radius ** 2)
  / (OOBLECK_LAMP.radius ** 2 * Math.sin(OOBLECK_LAMP.elevation));

const L = OOBLECK_LAMP;
const LAMP_OFFSET = [
  L.distance * Math.cos(L.elevation) * Math.cos(L.bearing),
  L.distance * Math.cos(L.elevation) * Math.sin(L.bearing),
  L.distance * Math.sin(L.elevation),
];

/** The lens's own source, without the modules it is built on: what `npm run lensreal` searches for a clock or a sound. */
export const OOBLECK_BODY_WGSL = /* wgsl */ `
const OOBLECK_POOL_KS: f32 = ${f(OOBLECK_POOL_KS)};
const OOBLECK_PIGMENT_SCATTER: f32 = ${f(OOBLECK_PIGMENT_SCATTER)};
const OOBLECK_PIGMENT_ABSORB: f32 = ${f(OOBLECK_PIGMENT_ABSORB)};
const OOBLECK_AIR_DIFFUSE: f32 = ${f(OOBLECK_AIR_DIFFUSE)};
const OOBLECK_LAMP_R: f32 = ${f(L.radius)};
const OOBLECK_LAMP_RADIANCE: f32 = ${f(OOBLECK_LAMP_RADIANCE)};
// The lamp from the dish's centre, in metres, in the room's frame (x right, y down the screen, z up).
const OOBLECK_LAMP_OFFSET = vec3f(${f(LAMP_OFFSET[0])}, ${f(LAMP_OFFSET[1])}, ${f(LAMP_OFFSET[2])});
// The dye texture's packing (wgsl/plate/shared.ts, decodeDensity): a value v holds a density of v * v * 8.
const OOBLECK_DENSITY_SCALE: f32 = 8.0;
// Oil thicker than this (a wavelength or two) is the surface the light meets, with the oil's index.
const OOBLECK_OIL_SKIN_M: f32 = 1.0e-6;
// How far (radians) the wet grains at the surface scatter the lamp's image: a slurry's film is not a mirror.
const OOBLECK_GLOSS_ROUGH: f32 = ${f(OOBLECK_GLOSS_ROUGH)};

// Kubelka and Munk: what a thick layer of the pool and its dyes gives back, per band.
fn oobleckBody(raw: vec4f) -> vec3f {
  let d = raw * raw * OOBLECK_DENSITY_SCALE;
  let ks = (vec3f(OOBLECK_POOL_KS) + OOBLECK_PIGMENT_ABSORB * d.rgb) / (1.0 + OOBLECK_PIGMENT_SCATTER * d.a);
  return 1.0 + ks - sqrt(ks * ks + 2.0 * ks);
}

fn cartridge(uv: vec2f) -> vec4f {
  let plateCol = textureSampleLevel(plateTex, samp, uv, 0.0).rgb;
  let fuv = lensPlateUv(uv);
  let cell = lensSurfaceAt(fuv);
  // No surface this frame (the plate's pass still building), or a pixel past the plate's edge: the plate as it is.
  if (cell.on < 0.5 || fuv.x < 0.0 || fuv.y < 0.0 || fuv.x > 1.0 || fuv.y > 1.0) { return vec4f(plateCol, 1.0); }

  let lift = max(param(0u), 0.0);
  var S = lensOptics(cell, lift);
  S.ior = mix(cell.ior, optCauchy(CAUCHY_OIL.x, CAUCHY_OIL.y, 550.0), clamp(cell.oil / OOBLECK_OIL_SKIN_M, 0.0, 1.0));
  S.film = 0.0;
  let at = vec3f(fuv * LENS_DISH_M, S.height);

  // The lamp stands still in the room, so in the plate's frame it is carried round by the plate's turn.
  let off = OOBLECK_LAMP_OFFSET;
  let centre = vec3f(0.5 * LENS_DISH_M, 0.5 * LENS_DISH_M, 0.0);
  let lampAt = centre + vec3f(U.plateView.x * off.x - U.plateView.y * off.y, U.plateView.y * off.x + U.plateView.x * off.y, off.z);
  let axis = normalize(centre - lampAt);
  // The room's dimmer is not read here: the chain's finish dims the whole picture once, and a lamp dimmed here too showed the pool at the dimmer squared.
  let lamp = OpticsLight(lampAt, 0.0, axis, 0.0, vec3f(OOBLECK_LAMP_RADIANCE), OOBLECK_LAMP_R);

  // Lambert: the disc's irradiance on this patch of the real surface.
  let toLamp = lampAt - at;
  let d2 = dot(toLamp, toLamp);
  let l = toLamp / sqrt(d2);
  let cosI = max(dot(S.normal, l), 0.0);
  let cosL = max(dot(-l, axis), 0.0);
  let light = lamp.radiance * (OOBLECK_LAMP_R * OOBLECK_LAMP_R * cosL * cosI / (d2 + OOBLECK_LAMP_R * OOBLECK_LAMP_R));

  // Saunderson: into the liquid by Fresnel at the lamp's angle, back out past the water's inner reflectance.
  let inner = 1.0 - (1.0 - OOBLECK_AIR_DIFFUSE) / (S.ior * S.ior);
  let deep = oobleckBody(textureSampleLevel(fluidDye, samp, fuv, 0.0));
  let body = (1.0 - optFresnel(cosI, 1.0, S.ior)) * (1.0 - inner) * deep / (1.0 - inner * deep);

  // The gloss: the lamp's image in the surface, its edge softened by how far the normal turns across this pixel.
  let pixelM = LENS_DISH_M / (max(max(U.res.x, U.res.y), 64.0) * 1.5 * max(U.plateView.z, 1e-3));
  let gloss = optSpecular(S, vec3f(0.0, 0.0, -1.0), at, lamp, OOBLECK_GLOSS_ROUGH + 2.0 * lift * abs(cell.kappa) * pixelM);

  // The chain carries light on Physical and a picture on Classic (wgsl/physicalLight.ts): the two are mixed as light,
  // and on Classic the sum is encoded as the plate's own display encodes (plateLight.ts, displayOf).
  let shade = body * light + gloss;
  let amount = clamp(U.mixAmount, 0.0, 1.0);
  if ((u32(U.flags) & 2u) != 0u) { return vec4f(mix(plateCol, shade, amount), 1.0); }
  let under = pow(max(plateCol, vec3f(0.0)), vec3f(2.2));
  return vec4f(pow(mix(under, shade, amount), vec3f(1.0 / 2.2)), 1.0);
}
`;

export const OOBLECK_LENS: BuiltInPhysicsCartridge = {
  id: 'oobleck-fingers',
  name: 'Shear-Thickening Pool',
  description: 'The opaque pool of a shear-thickening suspension, drawn from the plate\'s real surface: pigment mixing by Kubelka and Munk, lit by one lamp through Lambert\'s and Fresnel\'s laws.',
  usesFeedback: false,
  defaultParams: [1],
  palette: ['#ffb300', '#ff3d81', '#00d4c8'],
  wgsl: `${LENS_SURFACE_WGSL}\n${OOBLECK_BODY_WGSL}`,
};
