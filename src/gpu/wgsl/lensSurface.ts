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
 */
import { opticsWgsl } from './optics';
import { SURFACE_TAG, SURFACE_WORDS } from './plateSurface';
import { DISH_METRES } from '../../lib/turntable';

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
`;

/** The shared optics (8 bands) and the reader: what a rebuilt lens prepends to its body. */
export const LENS_SURFACE_WGSL = `${opticsWgsl(8)}\n${LENS_SURFACE_READ_WGSL}`;
