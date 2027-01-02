/**
 * The plate's real surface, for a Physics Lens that is built on it (PLAN 34a-22).
 *
 * What was reported. The owner's rule is that the physics is real at the
 * core, and a review of the ten Physics Lens shaders (2027-01-02) found them
 * painted by formula: relief built from `sin` of a position and the clock,
 * lit by a light that follows the sound, with a ring of the previous frame
 * for smoothness. They looked like a liquid and answered to nothing the
 * liquid did. The owner asked for all of them to be rebuilt on the real thing.
 *
 * What a rebuilt lens reads. The plate already solves each layer's one real
 * surface once a frame (wgsl/plateSurface.ts, PLAN 52-4): the height in
 * metres, its slope, the liquid's depth, a soap film's thickness, the index
 * and the mean curvature, from the gap between the glasses, the pool's own
 * thickness, the shaken dish's standing wave, the ferrofluid's domes and the
 * oil's lenses. Until now only the display under Light = Physical read it.
 * A rebuilt lens reads the same buffer (binding 14 of the lens's group,
 * gpu/cartridgePass.ts), so what it draws is the liquid's surface, and the
 * shared optics (wgsl/optics.ts) light it: the same Fresnel law, the same
 * lamp, the same refraction the plate uses.
 *
 * Why this is a module beside the lens's preamble and not in it. The
 * preamble (wgsl/cartridge.ts) is also what a visitor's own effect is
 * compiled with, and the optics module is some 6 KB of functions with plain
 * names. Laid into the preamble it would be compiled into every effect and
 * could collide with a name an effect already uses. So a rebuilt lens
 * prepends this module to its own body, and the preamble gains only the
 * binding and the plate's view.
 *
 * Where a pixel is on the plate. `fluidUv` in the preamble assumes the plate
 * at rest: no turn, no zoom, centred. The plate's display maps a pixel by
 * `uvToFluid` (wgsl/plate/lighting.ts) with the turntable's angle and the
 * shot, so on a turning or zoomed plate `fluidUv` reads the liquid somewhere
 * else than where it is drawn. `lensPlateUv` is the display's own map, from
 * the turn and the shot the pass is handed (`U.plateView`, `U.plateCentre`),
 * and `npm run lensreal` holds it to the plate's picture. It does not follow
 * the kaleidoscope, the spread dish or a camera lens, which bend the picture
 * after the plate is drawn (PLAN 34a-22e).
 *
 * Absent. With no plate, or a plate that wrote no surface this frame (its
 * pipeline still building), `lensSurfaceN()` is 0 and a cell reads level,
 * clear water of no depth, with `on` at 0, so a lens can draw the plate
 * alone rather than a relief of nothing.
 *
 * What five of the lenses share (34a-22l). Schlieren, mica, pearls, odd
 * viscosity and opal read only what the solver already has, and the same few
 * readings serve several of them, so they are written once here: how the
 * liquid bends a ray going straight through it (`lensBend`), how the flow
 * stretches and turns (`lensFlow`), what the dye lets through (`lensThrough`),
 * a plate direction as the room sees it (`lensRoom`) and back
 * (`lensPlateWard`), the pixel over a plate place (`lensScreenUv`), and the
 * finished light laid over the plate (`lensOver`). `npm run lensreal` group 9
 * works each lens by hand from the laws these state, so a mistake in one of
 * them is a red line there.
 *
 *   The bend is the eikonal's first order: a ray that crosses a thin layer
 *   leaves it tilted by the gradient of the optical path the layer adds over
 *   air, (n - 1) times its depth, summed over the water and the oil. It is
 *   what a schlieren bench measures and what makes a cap of oil a lens of
 *   focal length R / (n - 1). Exact Snell differs from it by the cube of the
 *   slope: 2% at a slope of a quarter. The rise of the index across the plate
 *   (a warm patch, a poured liquid, a boosted dye) is in the same sum, because
 *   the surface's index already holds them. Left out: the wall of an air
 *   bubble, where the liquid's depth falls and the top's slope does not say so.
 *
 *   The flow is the packed velocity's gradient, in stretches per second of the
 *   plate's clock: a velocity of 1 carries the dye LENS_FLOW_UV plate widths a
 *   second at the default Advection (lib/detailFlow.ts, CELL_TRAVEL).
 */
import { opticsWgsl } from './optics';
import { SURFACE_TAG, SURFACE_WORDS } from './plateSurface';
import { DISH_GAP_METRES, DISH_METRES } from '../../lib/turntable';
import { CELL_TRAVEL } from '../../lib/detailFlow';

/** The oil's index as the plate's own surface pass takes it (wgsl/plateSurface.ts, OIL_N). */
export const LENS_OIL_N = 1.47;
/** What one unit of a dye takes from a light crossing the dish at rest, in nats (wgsl/plate/shared.ts: 2.8 times the density). */
export const LENS_DYE_NAT = 2.8;
/** Plate widths a second that a velocity of 1 carries the liquid. */
export const LENS_FLOW_UV = CELL_TRAVEL;
/** The liquid's depth at rest, metres. */
export const LENS_REST_M = DISH_GAP_METRES;

const f = (v: number) => {
  const s = v.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

/** The reader alone, for a lens that brings its own optics. */
export const LENS_SURFACE_READ_WGSL = /* wgsl */ `
// The dish's width in metres (lib/turntable.ts): a plate uv of 1 is this far.
const LENS_DISH_M: f32 = ${f(DISH_METRES)};

// One cell of the plate's surface, layer 0 (wgsl/plateSurface.ts packs it): lengths in metres, the film in nm.
struct LensCell { slope: vec2f, height: f32, liquid: f32, film: f32, ior: f32, kappa: f32, oil: f32, on: f32 }

// The surface grid's side, or 0 when the buffer bound is not a surface (the 16-byte stand-in, or one still being built).
fn lensSurfaceN() -> u32 {
  let words = arrayLength(&cg_plateSurface);
  if (words < 8u || cg_plateSurface[0] != bitcast<u32>(${SURFACE_TAG.toExponential()})) { return 0u; }
  let n = cg_plateSurface[1];
  if (n < 2u || words < ${SURFACE_WORDS}u * (1u + n * n)) { return 0u; }
  return n;
}

fn lensCellAt(n: u32, c: vec2i) -> LensCell {
  let q = vec2u(clamp(c, vec2i(0), vec2i(i32(n) - 1)));
  let i = ${SURFACE_WORDS}u * (1u + q.y * n + q.x);
  let s = unpack2x16float(cg_plateSurface[i]);
  let h = unpack2x16float(cg_plateSurface[i + 1u]);
  let m = unpack2x16float(cg_plateSurface[i + 2u]);
  let k = unpack2x16float(cg_plateSurface[i + 3u]);
  return LensCell(s, h.x, h.y, m.x, m.y + 1.333, k.x, k.y, 1.0);
}

// The surface at a plate uv, between the four cells round it (a cell's centre is at (c + 0.5) / n, as the display reads it).
fn lensSurfaceAt(fuv: vec2f) -> LensCell {
  let n = lensSurfaceN();
  if (n == 0u) { return LensCell(vec2f(0.0), 0.0, 0.0, 0.0, 1.333, 0.0, 0.0, 0.0); }
  let p = fuv * f32(n) - 0.5;
  let c = vec2i(floor(p));
  let t = p - floor(p);
  let a = lensCellAt(n, c);
  let b = lensCellAt(n, c + vec2i(1, 0));
  let d = lensCellAt(n, c + vec2i(0, 1));
  let e = lensCellAt(n, c + vec2i(1, 1));
  return LensCell(
    mix(mix(a.slope, b.slope, t.x), mix(d.slope, e.slope, t.x), t.y),
    mix(mix(a.height, b.height, t.x), mix(d.height, e.height, t.x), t.y),
    mix(mix(a.liquid, b.liquid, t.x), mix(d.liquid, e.liquid, t.x), t.y),
    mix(mix(a.film, b.film, t.x), mix(d.film, e.film, t.x), t.y),
    mix(mix(a.ior, b.ior, t.x), mix(d.ior, e.ior, t.x), t.y),
    mix(mix(a.kappa, b.kappa, t.x), mix(d.kappa, e.kappa, t.x), t.y),
    mix(mix(a.oil, b.oil, t.x), mix(d.oil, e.oil, t.x), t.y),
    1.0,
  );
}

// Where a pixel is on the plate: the display's own map (uvToFluid in wgsl/plate/lighting.ts), by the turn and shot the pass was handed.
fn lensPlateUv(uv: vec2f) -> vec2f {
  let p = (uv - 0.5) * U.res;
  let q = vec2f(U.plateView.x * p.x - U.plateView.y * p.y, U.plateView.y * p.x + U.plateView.x * p.y);
  return q / (max(max(U.res.x, U.res.y), 64.0) * 1.5 * max(U.plateView.z, 1e-3)) + U.plateCentre.xy;
}

// A cell as the shared optics' surface, its relief drawn 'lift' times its real height (1 is the liquid as it is).
fn lensOptics(c: LensCell, lift: f32) -> OpticsSurface {
  return OpticsSurface(normalize(vec3f(-c.slope * lift, 1.0)), c.height * lift, c.liquid, c.film, c.ior, 1.333);
}

const LENS_OIL_N: f32 = ${f(LENS_OIL_N)};
const LENS_DYE_NAT: f32 = ${f(LENS_DYE_NAT)};
const LENS_FLOW_UV: f32 = ${f(LENS_FLOW_UV)};
const LENS_REST_M: f32 = ${f(LENS_REST_M)};

// Whether a pixel is over the plate, with a surface to read: a lens that is not draws the plate as it is.
fn lensOn(c: LensCell, fuv: vec2f) -> bool {
  return c.on > 0.5 && all(fuv >= vec2f(0.0)) && all(fuv <= vec2f(1.0));
}

// The tilt, in the air below and in radians (small), of a ray that came straight down on the plate here: toward where the optical path is longer.
fn lensBend(fuv: vec2f) -> vec2f {
  let n = lensSurfaceN();
  if (n == 0u) { return vec2f(0.0); }
  let e = vec2f(1.0 / f32(n), 0.0);
  let c = lensSurfaceAt(fuv);
  let w = lensSurfaceAt(fuv - e.xy);
  let r = lensSurfaceAt(fuv + e.xy);
  let u = lensSurfaceAt(fuv - e.yx);
  let d = lensSurfaceAt(fuv + e.yx);
  let per = f32(n) / (2.0 * LENS_DISH_M);
  let oil = vec2f(r.oil - w.oil, d.oil - u.oil) * per;
  let index = vec2f(r.ior - w.ior, d.ior - u.ior) * per;
  return (c.ior - 1.0) * c.slope + (LENS_OIL_N - c.ior) * oil + max(c.liquid - c.oil, 0.0) * index;
}

// The flow's gradient, per second of the plate's clock: (du/dx, du/dy, dv/dx, dv/dy).
fn lensFlow(fuv: vec2f) -> vec4f {
  let size = vec2f(textureDimensions(fluidVel));
  if (size.x < 3.0) { return vec4f(0.0); }
  let e = vec2f(1.0 / size.x, 0.0);
  let x = textureSampleLevel(fluidVel, samp, fuv + e.xy, 0.0).xy - textureSampleLevel(fluidVel, samp, fuv - e.xy, 0.0).xy;
  let y = textureSampleLevel(fluidVel, samp, fuv + e.yx, 0.0).xy - textureSampleLevel(fluidVel, samp, fuv - e.yx, 0.0).xy;
  return vec4f(x.x, y.x, x.y, y.y) * (0.5 * size.x * LENS_FLOW_UV);
}

// The dye's density here (the texture holds its square root over 8: wgsl/pack.ts), rgb what it takes of each channel and a how much there is.
fn lensDye(fuv: vec2f) -> vec4f {
  let t = textureSampleLevel(fluidDye, samp, fuv, 0.0);
  return t * t * 8.0;
}

// Beer and Lambert: what the dye lets through to a light that crosses the liquid's depth 'passes' times.
fn lensThrough(fuv: vec2f, c: LensCell, passes: f32) -> vec3f {
  return exp(-LENS_DYE_NAT * passes * lensDye(fuv).rgb * max(c.liquid, 0.0) / LENS_REST_M);
}

// A direction on the plate as the room sees it, and a room direction as the plate does: a lamp or a knife edge stays put while the plate turns.
fn lensRoom(v: vec2f) -> vec2f { return vec2f(U.plateView.x * v.x + U.plateView.y * v.y, U.plateView.x * v.y - U.plateView.y * v.x); }
fn lensPlateWard(v: vec2f) -> vec2f { return vec2f(U.plateView.x * v.x - U.plateView.y * v.y, U.plateView.y * v.x + U.plateView.x * v.y); }

// The pixel over a place on the plate: lensPlateUv turned round.
fn lensScreenUv(fuv: vec2f) -> vec2f {
  return lensRoom(fuv - U.plateCentre.xy) * (max(max(U.res.x, U.res.y), 64.0) * 1.5 * max(U.plateView.z, 1e-3)) / U.res + 0.5;
}

// The plate's picture as light: on Physical the chain carries light, on Classic a picture (encoded as plateLight.ts encodes).
fn lensPlateLight(plateCol: vec3f) -> vec3f {
  if ((u32(U.flags) & 2u) != 0u) { return plateCol; }
  return pow(max(plateCol, vec3f(0.0)), vec3f(2.2));
}

// A lens's light mixed over the plate by the look's Lens dial, as light, in the chain's own encoding.
fn lensOver(plateCol: vec3f, shade: vec3f) -> vec4f {
  let mixed = mix(lensPlateLight(plateCol), shade, clamp(U.mixAmount, 0.0, 1.0));
  if ((u32(U.flags) & 2u) != 0u) { return vec4f(mixed, 1.0); }
  return vec4f(pow(max(mixed, vec3f(0.0)), vec3f(1.0 / 2.2)), 1.0);
}
`;

/** The shared optics (8 bands) and the reader: what a rebuilt lens prepends to its body. */
export const LENS_SURFACE_WGSL = `${opticsWgsl(8)}\n${LENS_SURFACE_READ_WGSL}`;
