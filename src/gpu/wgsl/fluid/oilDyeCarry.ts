/**
 * An oil's dye goes where the oil goes (PLAN 47z-1d-carry).
 *
 * A dye dissolved in oil has no way to move except with the oil it is in (and
 * by its own slow diffusion through it), so what of it crosses a face is what
 * oil crosses that face times how much dye a unit of that oil holds. The
 * carry by the flow has done that since 38w-33: the dye's oil share goes
 * through the same faces, with the same Courant numbers, as the oil
 * (wgsl/fluid/split.ts). But the flow is not all that moves oil. After it,
 * every step, `mixUpdate` shares out oil packed past full and relaxes the
 * edge's curvature (Cahn-Hilliard), and `mixPhase` sharpens the edge back to
 * its width (Jain) and holds two drops' film open. Each of those is a flux of
 * oil through faces, and each moved the oil and left its dye standing.
 *
 * So the carry smeared an edge a fraction of a cell into the water, oil and
 * dye together; the sharpening then fetched the oil home and not the dye; and
 * the plate was left with an oil's dye in water, which is a thing that does
 * not happen. `bodyPartition` had to find it and sort it, by guessing which
 * body it had come from. The guess is what PLAN 47z-1d was about: 24% of a
 * compound drop's inner dye was handed to the host round it in ten seconds.
 *
 * Here the two kernels keep the volume of oil they put through each cell's
 * east and north faces, summed over all of a step's substeps (`flux`), and
 * `dyeWithOil` moves the dye through the same faces after them. Once for the
 * whole step rather than beside each substep, because the sharpening's dozen
 * passes mostly pass the same oil to and fro: the net is what moved, and it is
 * one dye pass a step instead of a dozen.
 *
 * And a dye that dissolves in oil and not in water stays where the oil is
 * oil. A body's edge on a grid has a tail, a few thousandths to a few
 * hundredths of oil in cells that are water, and the substeps pass that trace
 * about all the time: across a film between two drops it is a slow trickle of
 * oil from the one's tail to the other's. Sent along with it, the dye went
 * too (measured on the compound drop at 192², `npm run compounddrop`: 0.21%
 * of the inner drop's colour in the host at 3 s and 0.49% at 5 s, a tenth of
 * a percent more every second). Real oil does dissolve in water a little, and
 * what dissolves is the oil's own small molecules one by one, not the dye,
 * which has no more to do with water for a trace of oil in it. So oil passing
 * between two cells that are both water (DISSOLVED) passes without colour,
 * and none of the inner drop's colour is in the host at 3 s (0.00004).
 *
 * That holds the door, and leaves what is already outside it. The flow's own
 * carry spreads an edge by a sliver of a cell every step, as every carry on a
 * grid does; the oil's sliver is fetched home by the sharpening, and the
 * dye's, once in a cell that counts as water, had no flux left to ride. It
 * crept over the water a cell at a time: 0.9% of the drop's colour in water
 * at 4 s and rising, first across the ring at 5 s, 0.2% in the host at 9 s
 * and that doubling every second or two. The oil has a term for this, its
 * sharpening, and so must whatever is dissolved in it. That is the model of
 * Jain and Mani for a scalar that lives in one of two liquids and cannot
 * enter the other ("A computational model for transport of immiscible scalars
 * in two-phase flows", J. Comput. Phys. 2023): beside the scalar's carry, a
 * flux up the phase field's own normal, back into its liquid, so that what
 * the numerics leak is returned as fast as it leaks. `homeward` is that flux.
 * It reads the oil's own slope at the cell and nothing about colour: between
 * two drops the slope turns over midway, so each drop's dye goes back to the
 * drop it is nearest, which is the one it came out of. (The blurred oil that
 * bodyPartition's drift followed leans to the bigger drop, which is how it
 * took the small one's colour across; hence the guess by colour that this
 * replaces.) It acts only in cells that are water by DISSOLVED: in the body
 * the dye is moved by the oil and by its own diffusion, and nothing else.
 * Jain and Mani's stops at the dye standing in proportion to the oil, and in
 * a cell that is an edge and no longer water this one does too: the cell
 * keeps what its oil holds at the strength next door, and only what is over
 * that is astray (`astray`). In a cell that is water it stops at none. Kept
 * in proportion all the way down the tail, the dye of the compound drop's two
 * thin edges came to 5.6% of the inner drop's, in cells under a tenth oil,
 * where the plate draws water: 1.3% this way. The price is that a tail's dye
 * sits in the edge beside it, which is by that much too strong: 2.4% at the
 * root mean square and 6.8% at the worst in a haze whose tail is most of it
 * (`npm run oildyecarry`'s plate), about 1% round the compound drop. That is
 * the partition's sharpness, not the flow's; a tail as thin as the real
 * edge's, a few molecules, would hold neither.
 *
 * And home is a body, not merely up (PLAN 38h-16aw). The slope of a trace out
 * in the open points at the middle of the trace, where there is no body and
 * nothing for the dye to go home to, and `homeward` followed any slope over
 * one in ten thousand: it raked the dye of the whole trace into the cell or two
 * at its top. In the lab (`npm run oiltrace`) a trace laid at 0.09 of a drop's
 * dye stood at 0.72 two seconds later, and in Classic's dish left still such
 * spots showed as small dark squares in the water. So a cell looks three cells
 * up its own slope first (`bodyUp`), and its dye moves only if there is an
 * edge's share of oil there, by the two numbers the oil's own edge step goes by
 * (oilTrace.ts). Three reaches the middle of the widest film whose tails meet
 * (four cells, above) and past the tail of any rim. Jain and Mani's flux is a
 * model of an interface too, and has no meaning where there is none. A trace's
 * dye then lies where it was left, as faint as it was, until the oil round it
 * is gone and bodyPartition counts it the water's.
 *
 * The kernels with a book are the plain ones with the summing written in
 * (`booked`, which refuses to build if the text it hangs on has moved), so a
 * look without Oil Bodies runs what it ran, byte for byte.
 */
import { HEAD, W } from './shared';
import { OIL_KERNELS } from './oil';
import { OIL_TRACE } from '../oilTrace';

/** `from` in `src` as `to`, once and only once: a kernel edited elsewhere fails the build here, not on the plate. */
function booked(src: string, from: string, to: string): string {
  if (src.split(from).length !== 2) throw new Error(`oilDyeCarry: the oil's kernel no longer reads as expected at: ${from.slice(0, 60)}`);
  return src.replace(from, () => to);
}

const BOOK = (binding: number) => `@group(0) @binding(${binding}) var<storage, read_write> flux: array<vec2f>;
fn book(p: vec2i, n: i32, gain: vec2f) { flux[p.y * n + p.x] += gain; }
`;

const phaseCall = (e: string, a: string, b: string) =>
  `faceFlux(p, vec2i(${e}), ni, sc, ${a}, ic, ${b}, mEff, hasSq, hasFilm)`;

/*
  Every gain below is the volume of oil the cell takes through that face,
  share times gap: a share's change times the cell's own gap. The kernels
  weight a face by min(h_p, h_q) / h_p, so this is the same number, sign
  turned, seen from the other side, and one cell can keep a face for both.
*/
function bookedUpdate(): string {
  let s = booked(OIL_KERNELS.mixUpdate, '\nfn mm4(', `\n${BOOK(5)}fn mm4(`);
  s = booked(s, '    let outVal = vec4f(m.r - out, m.gba);',
    `    book(p, ni, -hp * vec2f(wE * pairN(e, p, vec2i(1, 0), ni, k), wN * pairN(e, p, vec2i(0, 1), ni, k)));
    let outVal = vec4f(m.r - out, m.gba);`);
  // Hung on the guard's name and not its numbers: lavaround's control puts the old -0.25..1.25 back in oil.ts to see
  // oil destroyed, and while this asked for the numbers that control threw here before the lamp was laid (from
  // #2300, 2026-12-25, so the whole check read nothing). Only one line of mixUpdate starts this way, and `booked` holds it to one.
  return booked(s, '  let g = vec2f(',
    `  if (A.a.x > 0.0) {
    book(p, i32(n), A.a.x * hp * vec2f(wE * cMob(m.r, nE.r) * (nE.a - m.a), wN * cMob(m.r, nN.r) * (nN.a - m.a)));
  }
  let g = vec2f(`);
}

function bookedPhase(): string {
  const east = phaseCall('1, 0', '1, 12', '1'), north = phaseCall('0, 1', '12, 1', '10');
  let s = booked(OIL_KERNELS.mixPhase, '\nfn mm4(', `\n${BOOK(8)}fn mm4(`);
  s = booked(s, `    let divJ = ${east}`, `    let fE = ${east};\n    let fN = ${north};\n    book(p, ni, tH[ic] * vec2f(fE, fN));\n    let divJ = fE`);
  return booked(s, `             + ${north}`, '             + fN');
}

export const OIL_DYE_CARRY_KERNELS: Record<string, string> = {
  mixUpdateBooked: bookedUpdate(),
  mixPhaseBooked: bookedPhase(),
  /*
    The dye's turn. A cell gave the volume `out` through its faces in all, and
    held h·c of oil before it did; the share out/(h·c) of its oil dye goes
    with it, face by face, and never more than all of it (a cell that passed
    on more oil than it held was only a way through). What it held before is
    what it holds now less what the faces brought, so nothing has to be kept
    from before the substeps.

    The dye is an amount a cell holds, not a share of its gap (split.ts), so
    amounts are what cross, and what leaves one cell is what enters the next.
    The whole dye changes by exactly what the oil's share does: the water's
    share, which is the difference, is not touched.

    A.a.y is the share of a water cell's oil dye that goes home in the step
    (`homeward`), split over its faces by the oil's slope there: DYE_HOME a
    second (fluid/oilDyeCarry.ts), so a second returns as much at 30 steps as
    at 120.

    A.a.x at 1 empties the book for the next step, as its own dispatch of the
    same pipeline: a cell cannot clear its own faces while its neighbours are
    still reading them.
  */
  dyeWithOil: `${HEAD}
@group(0) @binding(2) var dye: texture_2d<f32>;
@group(0) @binding(3) var oil: texture_2d<f32>;
@group(0) @binding(4) var mixT: texture_2d<f32>;
@group(0) @binding(5) var sq: texture_2d<f32>;
@group(0) @binding(6) var dst: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(7) var dst2: texture_storage_2d<DYE_FORMAT, write>;
@group(0) @binding(8) var<storage, read_write> flux: array<vec2f>;
// Under this share of oil in both of a face's cells, what crosses is a trace
// dissolved in water and brings no colour; from twice it up, it is oil. Between
// a film's own trace (0.004 to 0.03 with two drops four cells apart) and a rim.
const DISSOLVED = 0.05;
// The least step in the oil's share across a cell that says which way its body is; under it there is no body near, and the dye stays put.
const NO_OIL = 1e-4;
// What share of oil is an edge's and not a trace's (oilTrace.ts).
const TRACE = vec2f(${OIL_TRACE.none}, ${OIL_TRACE.full});
fn at(p: vec2i, n: i32) -> vec2f {
  if (p.x < 0 || p.y < 0 || p.x >= n || p.y >= n) { return vec2f(0.0); }
  return flux[p.y * n + p.x];
}
// What a cell gains through its faces: east, north, west, south.
fn gains(p: vec2i, n: i32) -> vec4f {
  return vec4f(at(p, n), -at(p - vec2i(1, 0), n).x, -at(p - vec2i(0, 1), n).y);
}
fn gapAt(p: vec2i) -> f32 {
  if (S.thinGap < 0.5 || textureDimensions(sq).x <= 1u) { return 1.0; }
  return max(textureLoad(sq, p, 0).r, 0.004);
}
fn share(p: vec2i) -> vec4f {
  return clamp(textureLoad(oil, p, 0), vec4f(0.0), max(textureLoad(dye, p, 0), vec4f(0.0)));
}
// The oil dye a cell gives with each unit of oil that leaves it.
fn rich(p: vec2i, g: vec4f) -> vec4f {
  let out = dot(max(-g, vec4f(0.0)), vec4f(1.0));
  let held = gapAt(p) * textureLoad(mixT, p, 0).r - dot(g, vec4f(1.0));
  return share(p) / max(max(held, out), 1e-6);
}
// How far the oil crossing between two cells is oil: 0 where both are water, and what passes is only oil dissolved in it.
fn liquid(p: vec2i, q: vec2i) -> f32 {
  return smoothstep(DISSOLVED, 2.0 * DISSOLVED, max(textureLoad(mixT, p, 0).r, textureLoad(mixT, q, 0).r));
}
// What crosses between p and its neighbour q, with the giver's dye in it: more than 0 into p.
fn crossing(p: vec2i, q: vec2i, gain: f32, n: i32) -> vec4f {
  if (gain == 0.0) { return vec4f(0.0); }
  let giver = select(p, q, gain > 0.0);
  return gain * liquid(p, q) * rich(giver, gains(giver, n));
}
fn oilAt(p: vec2i, n: i32) -> f32 { return textureLoad(mixT, clamp(p, vec2i(0), vec2i(n - 1)), 0).r; }
// Whether a body stands within three cells up the slope from p: 0 in a trace, whose slope leads only to its own middle.
fn bodyUp(p: vec2i, way: vec2f, c: f32, n: i32) -> f32 {
  var most = c;
  for (var k = 1; k <= 3; k++) { most = max(most, oilAt(p + vec2i(round(way * f32(k))), n)); }
  return smoothstep(TRACE.x, TRACE.y, most);
}
// The share of a cell's oil dye that goes home over each face this step: east, north, west, south.
fn homeward(p: vec2i, n: i32) -> vec4f {
  let c = oilAt(p, n);
  let up = vec2f(oilAt(p + vec2i(1, 0), n) - oilAt(p - vec2i(1, 0), n), oilAt(p + vec2i(0, 1), n) - oilAt(p - vec2i(0, 1), n));
  let steep = length(up);
  if (steep < NO_OIL) { return vec4f(0.0); }
  let way = up / steep;
  let near = bodyUp(p, way, c, n);
  if (near <= 0.0) { return vec4f(0.0); }
  let open = vec4f(f32(p.x + 1 < n), f32(p.y + 1 < n), f32(p.x > 0), f32(p.y > 0)); // nothing leaves the plate's edge
  return A.a.y * near * (1.0 - smoothstep(DISSOLVED, 2.0 * DISSOLVED, c)) * max(vec4f(way, -way), vec4f(0.0)) * open;
}
// What of the oil dye in p is astray, seen from its neighbour q up the slope. A cell that is water by DISSOLVED holds no oil to have a
// dye, so all of it; as the cell comes to be an oil's edge it keeps what its own oil holds at q's strength, and only the rest is astray.
fn astray(p: vec2i, q: vec2i) -> vec4f {
  let cp = max(textureLoad(mixT, p, 0).r, 0.0);
  let cq = textureLoad(mixT, q, 0).r;
  let own = smoothstep(DISSOLVED, 2.0 * DISSOLVED, cp) * share(q) * (gapAt(p) * cp) / (gapAt(q) * max(cq, NO_OIL));
  return max(share(p) - own, vec4f(0.0));
}
// What goes from p up into its neighbour q, part the share of p's stray that this face takes.
fn home(p: vec2i, q: vec2i, part: f32) -> vec4f {
  if (part <= 0.0) { return vec4f(0.0); }
  return part * astray(p, q);
}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let n = i32(S.n);
  if (A.a.x > 0.5) { flux[p.y * n + p.x] = vec2f(0.0); return; }
  let g = gains(p, n);
  let t = textureLoad(dye, p, 0);
  let o = share(p);
  let E = p + vec2i(1, 0); let N = p + vec2i(0, 1); let O = p - vec2i(1, 0); let U = p - vec2i(0, 1);
  let mine = homeward(p, n);
  let homes = home(E, p, homeward(E, n).z) + home(N, p, homeward(N, n).w) + home(O, p, homeward(O, n).x) + home(U, p, homeward(U, n).y)
            - home(p, E, mine.x) - home(p, N, mine.y) - home(p, O, mine.z) - home(p, U, mine.w);
  let d = homes + crossing(p, E, g.x, n) + crossing(p, N, g.y, n) + crossing(p, O, g.z, n) + crossing(p, U, g.w, n);
  let no = max(o + d, vec4f(0.0));
  let nt = max(t + d, no);
  let ok = finite4(d);
  textureStore(dst, p, select(t, nt, ok));
  textureStore(dst2, p, select(o, no, ok));
}`,
};
