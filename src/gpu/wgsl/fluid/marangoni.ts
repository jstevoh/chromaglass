/**
 * The Marangoni surface flow kernels (`marangoniVel` and `marangoniFlux`),
 * moved out of `oil.ts` unchanged (PLAN 38c-1b) so `oil.ts` stays under the
 * 40 KB warning. `../fluid.ts` spreads `MARANGONI_KERNELS` into `KERNELS`
 * right before `OIL_KERNELS`.
 */

import { WATER_THERMAL_DSIGMA } from '../../../lib/liquidProps';
import { SOAP_DROP } from '../../fluid/soap';
import { HEAD, W } from './shared';

/** Thermal pull in soap units per kelvin (γ / SOAP_DROP, PLAN 18f-2). */
export const HEAT_TO_SOAP = (WATER_THERMAL_DSIGMA / SOAP_DROP).toPrecision(7);

export const MARANGONI_KERNELS: Record<string, string> = {
  /*
    Marangoni flow: what rides the surface is carried away from soap.

    Soap lowers the surface tension, and a surface pulls toward where its
    tension is higher, so it streams away from the soap at a speed that goes
    with the tension's gradient: u = −k ∇Γ. It is a surface flow, and a
    spreading one. Added to the velocity it did not work either way it was
    tried: before the projection it is a pure gradient and was deleted whole
    (a soap drop moved no dye), and after it the dye's backtrace, which has
    no term for a spreading flow, made twice the dye there had been.

    So what rides the surface (the dye, the soap itself, the oil) is moved
    along that flow directly, in flux form: each face's flux the same from
    both sides, so the surface thins where it spreads and piles up at the
    front and nothing is made or lost. The milk-and-soap burst, and the
    fronts a drop of detergent sends across a plate.

    What drives it is the surface's coverage θ = min(soap, 1), not the
    soap: a surface holds one monolayer, and the soap over that is in the
    water as micelles with the tension at its floor (src/gpu/fluid/soap.ts,
    PLAN 38c). So a pool of strong soap pulls only at its edge, and a plate
    soaped all over pulls nowhere. The soap itself is moved as the monolayer
    the surface carries (θ upwind), never the micelles under it, so a strong
    pool feeds its front at the rate the surface draws it off.

    The dye is not the soap: it is dissolved through the liquid's depth,
    and a flow of the liquid it is dissolved in cannot concentrate it.
    Carried at the surface speed whatever the column it landed in already
    held (as it was until 2026-12-10), the dye heaped wherever the surface
    flow converged (in the clean water between two soapy bands, at a
    burst's front) into lines a cell or two thick, three to six times as
    dense as it was poured; and on a tipped plate a line that dense is
    heavy over clear water and drips Rayleigh–Taylor fingers, which were
    the comb on Acid Trip's music film (PLAN 34a-9e, `npm run soapheap`).
    Nothing physical set the line's width, only the carry's own numerical
    diffusion, which is why the teeth's spacing went with the grid. In a
    real layer the liquid a converging surface flow brings goes down and
    back underneath, so a column fills toward the liquid that arrives and
    never past it. So a face carries the share min(1, H/dx · (1 − ρ_into /
    ρ_from)) of the giver's column (ρ the dye's density, .a; the colour in
    the giver's own proportions): all of it onto clear water, as before,
    and between two dyed columns the exchange of the roll the surface stress
    drives, which is as deep as the layer (H, the rest gap, A.b.y in cells):
    a mixing of D = u·H, the same on every grid. It is why soap no longer
    blows a hole in an even pool of colour: the columns either side of the
    hole hold the same, and the return flow brings back what the surface
    takes (the owner chose dissolved colour, 2026-12-10). Monotone only
    while u·H·dt is under a quarter of a cell², so the dye takes its own
    passes per soap substep (soapPlan's [6], SOAP_EXCHANGE_METRES).

    What drives it is bound in .g of `mix`: the mix itself, or with alcohol
    on the plate the tension both pull it down by (tensionDrive in
    alcohol.ts, PLAN 42n-1), which is the same number where there is no
    alcohol. The soap's own spread then carries the soap's monolayer (its
    own .g, upwind, at most 1), never the drive.

    A.a.x = h / dx (s/m, converts m/s face speed to cells a substep);
    A.a.y = 1 when what is moved is the mix itself (the soap's own spread,
    leaving acidity .b for mode 3);
    2 when it is the ouzo's solvent field, whose ethanol is carried as the
    dye is, a column through the layer's depth, its exchange read from the
    ethanol (.g) where the dye's is read from its density (.a);
    3 when what is moved is the mix's dissolved acidity (.b, signed: + acid,
    − base), exchanged symmetrically across the layer's depth H by the
    zero-net-flux Couette–Poiseuille roll (D = |u_s|·H) in sp[6] passes per
    soap substep, leaving .r, .g and .a untouched;
    A.a.z = the face speed's CFL cap, cells a substep (soapPlan);
    A.b.x = the open rim's radius on a thin gap (0 for a closed plate): no
    face across it carries, since the trough beyond holds the same soapy
    overflow and there is no clean surface there to pull toward. The grid's
    own edge cells count as past the rim too, as pastOpenRim
    (./shared.ts) counts them: on a square grid some sixteen cells a side
    at the middle of each edge sit inside the 0.5 circle, and the ouzo's
    solvent pass and the rim's own kernels empty them every step. While
    rimmed() left them out, the real 38c-1 front speed poured ethanol into
    them and the rim drained it at once: a resting pool lost 33% in two
    minutes where Henry's law gives 1.96% (`npm run alcohol` line 3).
    A.b.y = the dissolved exchange reach, H over dx (modes 0, 2 and 3).
  */
  /*
    Marangoni surface velocity (PLAN 38c-1): the shallow water layer's
    surface flow accelerated by the tension gradient against viscous drag.
    Staggered on each cell's east (.x) and north (.y) face, in m/s:
      ρ δ ∂u/∂t = −Δσ ∇θ − (4μ/h) u
    with δ = h/3 the upper outflowing layer of the zero-net-flux
    Couette–Poiseuille profile u(z) = u_s·(z/h)(3z/h − 2), integrated with
    semi-implicit drag so the step stays stable at every grid and frame
    rate without capping the front's real speed.

    A.a.x = Δσ · dial · h / (ρ · δ · dx), m/s per unit Δθ;
    A.a.y = 1 / (1 + h · drag), semi-implicit drag factor;
    A.a.z = explicit CFL limit in m/s (cfl · dx / h);
    A.a.w = open rim radius on a thin gap (0 for a closed plate), the
    grid's edge cells counted past it as in the flux below;
    A.b.x = heat's share of the dial not already carried in A.a.x (1 when
    effDial carries Soap Bursts, max(0, soap) with alcohol where effDial is
    1 and soap's dial lives inside tensionDrive).

    Heat (binding 4, velocity .z in kelvin above room) lowers tension by
    WATER_THERMAL_DSIGMA per kelvin, adding (γ/SOAP_DROP)·A.b.x·T outside
    the [0, 1] clamp on the monolayer film so both share one gradient and
    one pass (PLAN 18f-2).
  */
  marangoniVel: `${HEAD}
@group(0) @binding(2) var vel: texture_2d<f32>;
@group(0) @binding(3) var mix: texture_2d<f32>;
@group(0) @binding(4) var heat: texture_2d<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
fn gm(p: vec2i, n: i32) -> f32 {
  let c = clamp(p, vec2i(0), vec2i(n - 1));
  let md = textureDimensions(mix);
  let film = select(0.0, clamp(textureLoad(mix, clamp(c, vec2i(0), vec2i(md) - 1), 0).g, 0.0, 1.0), md.x > 1u);
  return film + ${HEAT_TO_SOAP} * A.b.x * textureLoad(heat, c, 0).z;
}
fn rimmed(q: vec2i) -> bool { let m = i32(S.n); return A.a.w > 0.0 && (length((vec2f(q) + 0.5) / S.n - vec2f(0.5)) >= A.a.w || q.x <= 0 || q.y <= 0 || q.x >= m - 1 || q.y >= m - 1); }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let v = textureLoad(vel, p, 0);
  let ta = gm(p, n);
  let pR = rimmed(p);
  var vx = 0.0;
  var vy = 0.0;
  if (p.x + 1 < n) {
    let q = p + vec2i(1, 0);
    if (!pR && !rimmed(q)) {
      vx = clamp((v.x - A.a.x * (gm(q, n) - ta)) * A.a.y, -A.a.z, A.a.z);
    }
  }
  if (p.y + 1 < n) {
    let q = p + vec2i(0, 1);
    if (!pR && !rimmed(q)) {
      vy = clamp((v.y - A.a.x * (gm(q, n) - ta)) * A.a.y, -A.a.z, A.a.z);
    }
  }
  let outVal = vec4f(vx, vy, 0.0, 0.0);
  textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
}`,

  marangoniFlux: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<DYE_FORMAT, write>;
fn rimmed(q: vec2i) -> bool { let m = i32(S.n); return A.b.x > 0.0 && (length((vec2f(q) + 0.5) / S.n - vec2f(0.5)) >= A.b.x || q.x <= 0 || q.y <= 0 || q.x >= m - 1 || q.y >= m - 1); }
fn face(a: vec2i, e: vec2i, n: i32) -> vec4f {
  let b = a + e;
  if (b.x < 0 || b.y < 0 || b.x >= n || b.y >= n || a.x < 0 || a.y < 0 || a.x >= n || a.y >= n) { return vec4f(0.0); }
  if (rimmed(a) || rimmed(b)) { return vec4f(0.0); }
  let v = textureLoad(vel, a, 0);
  let c = clamp(select(v.y, v.x, e.x > 0) * A.a.x, -A.a.z, A.a.z);
  let sa = textureLoad(src, a, 0);
  let sb = textureLoad(src, b, 0);
  // The mix's acidity (.b, signed: + acid, − base) is dissolved through the
  // layer's depth H, as the dye and alcohol are. Carried at the raw surface
  // speed in mode 1 it heaped inside a converging soap ring past ±1, where
  // mixUpdate's clamp threw away 70–89% of the acid or base, and blew a hole
  // in an even pool (PLAN 34a-9e-5, npm run acidheaps). In a shallow layer
  // the surface flow u_s is balanced by a return flow underneath, so the two
  // columns exchange dissolved solute at D = |u_s|·H regardless of sign:
  // acid and base cancel symmetrically, and because sp[6] holds |c|·H/dx to
  // at most 0.25 per face (clamped here against float rounding), every cell
  // stays a convex average of itself and its four neighbours.
  if (A.a.y > 2.5) {
    let alpha = min(abs(c) * A.b.y, 0.25);
    return vec4f(0.0, 0.0, alpha * (sa.b - sb.b), 0.0);
  }
  var f = c * select(sb, sa, c >= 0.0);
  // The soap's own spread carries the monolayer θ upwind (never the
  // micelles under it). The wave CFL keeps total outflow per cell under 1.
  // Acidity (.b) rides mode 3 instead, so mode 1 leaves it untouched.
  if (A.a.y > 0.5 && A.a.y < 1.5) {
    let up = clamp(select(sb.g, sa.g, c >= 0.0), 0.0, 1.0);
    f.g = c * up;
    f.b = 0.0;
  } else {
    // The dye's column is its density (.a); the alcohol's, its ethanol (.g, mode 2).
    let ra = max(select(sa.a, sa.g, A.a.y > 1.5), 0.0);
    let rb = max(select(sb.a, sb.g, A.a.y > 1.5), 0.0);
    let giver = select(rb, ra, c >= 0.0);
    let taker = select(ra, rb, c >= 0.0);
    f *= select(1.0, clamp(A.b.y * (1.0 - taker / giver), 0.0, 1.0), giver > 1e-6);
  }
  return f;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  let d = face(p, vec2i(1, 0), n) - face(p - vec2i(1, 0), vec2i(1, 0), n)
        + face(p, vec2i(0, 1), n) - face(p - vec2i(0, 1), vec2i(0, 1), n);
  let outVal = textureLoad(src, p, 0) - d;
  textureStore(dst, p, select(vec4f(0.0), outVal, finite4(outVal)));
}`,
};
