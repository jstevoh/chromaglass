/**
 * The clear film fed as a spiral galaxy (PLAN 59-60).
 *
 * What was asked. The owner on Galaxy, 2026-12-24: "I really hate the galaxy look generally. Can
 * we improve this drastically"; of the film's lace under dark field, the direction liked best, that
 * it did not read as a galaxy and answered the music in nothing beyond the kick.
 *
 * What a film laid once does. The clear film (wgsl/film.ts) is lit under dark field only where its
 * thickness slopes, so a lace of it is lines of light on black. Laid flat it is dark until it has
 * torn, about ten seconds. Laid as two arms it opens lit, and then loses them: with a pool of soap
 * or oil off to one side the music pushed the whole spiral to the dish's edge in the Mac app's
 * films (75 to 96% of the picture near black by ten seconds), and with nothing pushing it the film
 * did what a thin film does, ran together into a few fat beads.
 *
 * So the arms are fed. A film on a real dish is kept fresh the same way, from a dropper going round:
 * each step brings every part of the film a little nearer the thickness the arms ask for there
 * (3.15 of the way a second at the top of Film Arms, 2.2 where the look has it), and the film's own
 * physics goes on tearing what is laid. The grain it is laid with changes slowly, so it is never the same lace
 * twice. The arms turn once in about 105 seconds on top of the dish.
 *
 * The music, in two places that move no liquid sideways:
 *
 *   - Film Pulse, a cord's (a kick): a front leaves the middle at half a plate a second and lays
 *     the arms again under it as fine hard beads, which is where this light is brightest. Behind it
 *     they run together. And for the first tenth of a second it is laid over both arms whole. The
 *     front alone lit the picture late: its light grew with its ring and was greatest 0.67 s after
 *     the kick (1.01 times the light before at 0.07 s, 1.52 at 0.67), between one beat and the next,
 *     and in the app's film a kick was 1.07 times its surroundings. So the strike is on the beat, and
 *     the front fades as it goes.
 *   - Film Stars, a cord's (a clap): the sky between the arms is laid again with a new set of
 *     single beads. They are 3.2 cells across at the least: at 2.6 the film's five-point grid drew
 *     them as squares.
 *
 * Everything is in the plate's own share of itself but the grain, which is in the film's cells as
 * the film's lengths are (film.ts F_SIGMA), so the arms are the same at every rung.
 *
 * A.a = (thickness, seconds, dt, Film Arms); A.b = (radius of the newest front, radius of the one
 * before, Film Stars, star seed + the front's strength as
 * its fraction, + 64 where the newest front has no flash, fluid/filmArmsState.ts FLASH_REST). A radius under 0 is no front.
 */
import { FILM_PRECURSOR } from './film';

/** How far of the way to the arms the film is brought in a second, at Film Arms 1. */
export const ARMS_FEED = 3.15;
/** Plate a second: how fast a pulse's front leaves the middle. */
export const ARMS_FRONT = 0.5;

export function filmArmsKernels(HEAD: string, W: string): Record<string, string> {
  const arms = (feed: boolean) => /* wgsl */ `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
fn hv(q: vec2i, s: u32) -> f32 {
  var v = (u32(q.x + 4096) * 1664525u) ^ (u32(q.y + 4096) * 1013904223u) ^ (s * 2654435761u);
  v = v ^ (v >> 16u); v = v * 0x7feb352du; v = v ^ (v >> 15u); v = v * 0x846ca68bu; v = v ^ (v >> 16u);
  return f32(v) / 4294967296.0;
}
fn vn(x: vec2f, s: u32) -> f32 {
  let i = vec2i(floor(x)); let f = fract(x); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hv(i, s), hv(i + vec2i(1, 0), s), u.x), mix(hv(i + vec2i(0, 1), s), hv(i + vec2i(1, 1), s), u.x), u.y);
}
// Noise that changes slowly, so the lace fed is never the same lace twice.
fn tn(x: vec2f, s: u32, t: f32) -> f32 {
  let k = u32(floor(t)); let f = fract(t);
  return mix(vn(x, s + 97u * k), vn(x, s + 97u * (k + 1u)), f * f * (3.0 - 2.0 * f));
}
fn front(r: f32, w: f32) -> f32 {
  if (w < 0.0) { return 0.0; }
  let d = (r - w) / 0.045;
  return exp(-d * d) * smoothstep(0.55, 0.15, w);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = i32(textureDimensions(src).x);
  let p = vec2i(id.xy);
  if (p.x >= n || p.y >= n) { return; }
  let turned = A.a.y * 0.06;
  let t = A.a.y * 0.45;
  let x0 = (vec2f(p) + 0.5) / f32(n) - 0.5;
  let x = vec2f(cos(turned) * x0.x + sin(turned) * x0.y, cos(turned) * x0.y - sin(turned) * x0.x);
  let q = (x + 0.5) * f32(n);
  let r = length(x) + 1e-4;
  // Two arms of a logarithmic spiral, ragged at two sizes: long wisps wound with them, and grain near the spacing the film tears at.
  let warp = vn(x * 9.0 + 20.0, 11u) - 0.5;
  let turn = atan2(x.y, x.x) + 2.7 * log(r / 0.06) + warp * 1.1;
  let arm = pow(0.5 + 0.5 * cos(2.0 * turn), 1.6) * smoothstep(0.5, 0.2, r);
  let core = exp(-r * r / (0.085 * 0.085));
  let body = clamp(core + arm, 0.0, 1.0);
  let grain = tn(q / 4.5, 12u, t);
  let wisp = vn(vec2f(turn * 7.0, r * 40.0) + 50.0, 13u);
  // The core thinner and rougher than the arms, so it breaks into fine cells: whole film is level, and level film is dark in this light.
  let bead = tn(q / 3.2 + 90.0, 14u, t * 1.7);
  let laid = A.a.x * mix(body * (0.35 + 0.9 * grain + 0.5 * wisp), 1.5 * bead * bead + 0.25 * grain, smoothstep(0.35, 0.8, core));
  // Stars: single beads on the black, more of them small than large.
  var star = 0.0;
  let word = u32(floor(A.b.w));
  let seed = (word & 63u) * 31u;
  let g = vec2i(floor(q / 22.0));
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) {
    let c = g + vec2i(i, j);
    if (hv(c, 21u + seed) < 0.55) {
      let at = (vec2f(c) + vec2f(hv(c, 22u + seed), hv(c, 23u + seed))) * 22.0;
      let o = q - at;
      let rr = 3.2 + 2.2 * pow(hv(c, 24u + seed), 3.0);
      star = max(star, 0.85 * smoothstep(1.0, 0.2, dot(o, o) / (rr * rr)));
    }
  } }
  let calm = max(laid, star * (1.0 - body));
${feed ? `  // The strike itself, over every arm at once and gone in a tenth of a second; the front is what is left of it, running out.
  let flash = select(0.0, exp(-A.b.x / 0.05), A.b.x >= 0.0 && word < 64u);
  let wave = max(flash, max(front(r, A.b.x), front(r, A.b.y))) * fract(A.b.w);
  let spark = smoothstep(0.45, 0.6, vn(q / 2.6 + 30.0, 15u + 7u * seed)) * 0.8 * smoothstep(0.12, 0.6, body);
  let h = clamp(mix(calm, spark, wave), ${FILM_PRECURSOR}, 0.85);
  // Slowly everywhere, fast under a front, and the open sky all at once on Film Stars.
  let k = ${ARMS_FEED} * A.a.w + 30.0 * wave + 14.0 * A.b.z * (1.0 - body);
  let here = textureLoad(src, p, 0);
  textureStore(dst, p, vec4f(mix(here.r, h, 1.0 - exp(-k * A.a.z)), here.gba));` : `  textureStore(dst, p, vec4f(clamp(calm, ${FILM_PRECURSOR}, 0.85), 0.0, 0.0, 0.0));`}
}`;
  return {
    /** The film laid as the arms, in place of a flat one. */
    filmArms: arms(false),
    /** One step's feed. */
    filmFeed: arms(true),
  };
}
