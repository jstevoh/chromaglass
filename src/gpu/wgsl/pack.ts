/**
 * The solver's fields, in the form the composite reads them
 * (docs/webgpu-plan.md, P3).
 *
 * The composite samples a packed 8-bit plate: density square-rooted over a
 * scale of eight in alpha, the log-space absorptions the same way in rgb. It
 * has always done that, because on WebGL the fields arrive as an RGBA8
 * texture the solver renders into (`packInto` in `lib/gpuFluid.ts`).
 *
 * The WebGPU solver holds those fields as 32-bit floats (`rgba32float` or
 * `rgba16float`), and the packed plate uses `rgba16float` (`PACKED_DYE_FORMAT`,
 * storing `sqrt(d / DENSITY_SCALE)` without clamping at 8): eight bits of
 * `rgba8unorm` clamped every channel at 8, so a dye blocking a band (absorbance
 * 3.2 per unit) saturated at density 2.5 and `decodeFluid` let that band back
 * in as total density kept rising (PLAN 18l-2). Packing `sqrt(d / DENSITY_SCALE)`
 * into `rgba16float` keeps the exact same interpolation curve (`blurAlpha`,
 * `textureBicubic`, `bsplineAlpha`, `fineRaw`, `foldRaw`) across every existing
 * look while lifting the absorbance cap past 60,000 and removing 8-bit banding.
 */

import { AIR_FILL_WGSL } from './airFill.ts';
import { OIL_TRACE_WGSL } from './oilTrace.ts';

export const PACKED_DYE_FORMAT = 'rgba16float' as const;

/**
 * The solver's velocity, and the packed flow, which is the same half float
 * rather than eight bits like the dye.
 *
 * The flow is only read by the closeup's detail, which slides its cells by it
 * times their whole life so far (`cellField`), so its precision is multiplied
 * by that too. It used to be eight bits against the frame's peak speed,
 * which made one step of the encoding 1/127 of the fastest paint wherever the
 * paint was, slow or fast; and the peak was read again every frame, so every
 * pixel was re-rounded against a new one whether its own flow had changed or
 * not. At the default Speed that moved the cells by 9 to 100 times as far in
 * one step as the paint under them goes in a frame, and turned the lacing,
 * which is drawn along the flow, by up to 27 degrees a step where the paint
 * was nearly still (the old packing through the model in `npm run cellride`;
 * the numbers are in the commit).
 *
 * A float needs no range, so it is packed raw and a steady flow packs to the
 * same number every step. It is half float because the solver's field is
 * (SOLVER_VEL_FORMAT): this adds no rounding of its own. What the solver's
 * half float still does is round a *changing* flow to one part in a
 * thousand or two, and each of those steps, crossed, hops the cells: at the default
 * Speed by up to 1.3 times the fastest paint's travel in a frame, three times
 * at a slow one. That is the solver's own format, which every one of its
 * passes reads and writes, so it is left here, and the check prints it
 * rather than passing over it.
 *
 * Nothing else samples it, so the picture is otherwise the same.
 */
export const SOLVER_VEL_FORMAT = 'rgba16float' as const;
export const PACKED_VEL_FORMAT = 'rgba16float' as const;

const HEAD = /* wgsl */ `
struct PackArgs {
  n: f32,              // the grid
  pad0: f32,
  pad: vec2f,
};
@group(0) @binding(0) var<uniform> A: PackArgs;

const DENSITY_SCALE = 8.0;
`;

const W = '@compute @workgroup_size(8, 8)';

/*
  The dye's path through the gap at rest, in the composite's units: what
  decodeFluid multiplies the plate's density by for the light the lamp ground
  passes (totalDensity × 2.8, wgsl/plate.ts). packDyeBodies averages light, which is not
  linear in the dye, so it needs the path the composite will use.
*/
export const DYE_PATH = 2.8;

/*
  Words a texel in the display's oil pack (packOil, oilDyeBuf): two half-float
  pairs for the oil's dye, two for the water's dye, and one unorm16 word for the
  oil's share (PLAN 53-3f says why the water's has its own; PLAN 18l-2 packs
  half floats via pack2x16float so oil and water dyes do not cap at 8).
  plate.ts sizes the buffer by it and plateInterface.ts reads by it.
*/
export const OIL_PACK_WORDS = 5;

export const PACK_KERNELS: Record<string, string> = {
  /**
   * The dye where Oil Bodies keeps each liquid's colour apart (PLAN 47z-1,
   * 28i-7b, 28k-5): the light through a cell that is part oil and part
   * water, averaged over the cell rather than multiplied through it.
   *
   * What was reported: a Splodascope with the photograph's cobalt water
   * turned every drop green and ringed each with a black band four or five
   * cells wide, so the look was given a pale water instead (28i-7), and a
   * crowd pressed together read murky, being mostly edge (28k-5). Measured
   * in the lab (scratch, 192², the look's own settings, four seconds): the
   * solver had already kept the colours apart, the water's dye inside the
   * drops 16.5 against the oil's 8496 (0.2%), so the drops were not green
   * from water in them. The black was the edge: 3438 cells between a tenth
   * and nine tenths oil against 7374 deep in the drops, and there the
   * plate summed both liquids' absorbance, exp(−k(w + o)), which for red oil
   * beside cobalt water takes out every channel.
   *
   * That sum is right for light that goes through both liquids, one above
   * the other, and wrong here. In the gap a drop spans the glass to glass
   * (Hele-Shaw), so a column of light is either through the oil or through
   * the water; the cell between is part oil only because Cahn–Hilliard
   * holds the boundary a few cells wide whatever a cell's size, a smear of
   * a sharp edge and not a layer of mixed liquid. So a cell that is c oil
   * has c of its area under the oil's whole column, at the oil's colour per
   * unit of oil (o/c), and the rest under the water's (w/(1 − c)), and what
   * comes through is the area-weighted sum of the two:
   *
   *   T = c·exp(−k·o/c) + (1 − c)·exp(−k·w/(1 − c))
   *
   * which lies between the two liquids' own colours and never under the
   * darker of them. Written back as the absorbance that lets T through,
   * −ln T / k, so everything that decodes the plate (the lamp ground, the
   * black ground's paint, the spectral path) reads it as it always read the
   * dye, and the total in alpha is the dye's own, unchanged, so the relief,
   * the gooey blur and the optical path see the same amount of dye.
   *
   * k is the composite's path at the rest gap, DYE_PATH (decodeFluid's
   * totalDensity × 2.8 on the lamp ground): the averaging is not linear, so
   * it needs a path, and the gap's own (gapScale, 0.3 to 3 times) is the
   * composite's to know, not the pack's. The real meniscus's dark line is
   * the light bent out of the lens at the rim, which is 47z-4's, and the
   * plate keeps drawing it there (the rim term in plateWgsl).
   *
   * **A trace is not that cell** (PLAN 38h-16aw). The rule above rests on the
   * cell being the smear of a sharp edge. Out in the open there is another
   * kind: water with a few per cent of oil through it, no edge near. That
   * oil is not a column from glass to glass with the lamp shining up it, it
   * is spread through the depth, and every ray crosses all of the water's
   * dye still there. Drawn by the edge's rule it was a hole: clear oil at 5%
   * let 5% of the bare lamp through, and in display light on a deep blue
   * that is 61 levels of 255 on a channel the water holds at 5. In the films
   * of a dish left still (Classic, 40 s) such haze lay over 8.7% of the
   * water, wide, pale and with a front where the share crossed 1.2%, which is
   * where the display begins to call oil oil (OIL_PURE, plateInterface.ts,
   * the same mistake met before at traces under a hundredth and cut there).
   * So where no edge stands (oilTrace.ts says how that is told) the light
   * goes through both dyes one after the other, exp(-k(w + o)): 5% of clear
   * oil thins the water's colour by a twentieth and does no more. The trace's
   * own dye goes with it, into the liquid it is mixed in, so none is lost and
   * an edge keeps its own two colours; packOil below does the same.
   *
   * Where the oil carries no colour of its own (Oil Bodies off, a print)
   * there is nothing to tell the two liquids' dyes apart by, and packVel
   * packs dye as it always did.
   */
  packDyeBodies: `${HEAD}
@group(0) @binding(1) var dye: texture_2d<f32>;
@group(0) @binding(2) var oilDye: texture_2d<f32>;
@group(0) @binding(3) var mixT: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<${PACKED_DYE_FORMAT}, write>;
const K = ${DYE_PATH};
// A thousandth, as bodyPartition's E: a liquid with none of its area holds
// its colour at a concentration so high the light through it is nothing,
// times an area of nothing.
const E = 0.001;
${OIL_TRACE_WGSL}
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(A.n) || id.y >= u32(A.n)) { return; }
  let p = vec2i(id.xy);
  let t = max(textureLoad(dye, p, 0), vec4f(0.0));
  let oilHere = clamp(textureLoad(oilDye, p, 0), vec4f(0.0), t);
  let share = clamp(textureLoad(mixT, p, 0).r, 0.0, 1.0);
  let liquids = sideBySide(oilHere, t - oilHere, share, oilEdgeAt(mixT, p, share));
  let o = liquids.oil;
  let w = liquids.water;
  let c = liquids.share;
  let T = c * exp(-K * o.rgb / max(c, E)) + (1.0 - c) * exp(-K * w.rgb / max(1.0 - c, E));
  let a = -log(clamp(T, vec3f(1e-6), vec3f(1.0))) / K;
  // Never more than the sum: where c rounds to an end, the plain product.
  let d = vec4f(min(a, t.rgb), t.a);
  textureStore(dst, p, sqrt(clamp(d, vec4f(0.0), vec4f(60000.0)) / DENSITY_SCALE));
}`,

  /**
   * Packs each active layer's oil dye and water dye (each half-float
   * square-rooted over DENSITY_SCALE as the plate's dye is, PLAN 18l-2) and
   * oil share (`unorm16` mix.r) into the shared `oilDyeBuf` storage buffer for
   * display (PLAN 47z-1b, 53-3f): header words `[off0, n0, off1, n1]` at
   * `[0..3]`, then OIL_PACK_WORDS `u32` words per texel starting at `A.off`.
   *
   * The water's dye has a word of its own (PLAN 53-3f). What was reported:
   * `npm run dropcolour`'s 128² edge went red (0.138 off the line between the
   * two liquids' colours, bar 0.1) with 53-3, which paced the oil's
   * Cahn–Hilliard in real seconds. Measured cell by cell: the solver's edge
   * was the same to a few thousandths with and without 53-3 (c 0.249 against
   * 0.250 and 0.738 against 0.727 in the two edge cells), and no cell of the
   * solver's own fields was off the line by even 0.05. The check read 0.055
   * at 56, 64 and 70 steps and 0.138 at 59 to 61. The display found the
   * water's colour as the whole dye less the oil's, each rounded to eight
   * bits on its own, and in an edge cell a quarter oil the two are about 2.0
   * in the blue (the red oil's) and their difference, the water's cobalt,
   * 0.051: one step of the 8-bit square-root code there is 0.031, so the
   * water's blue read 0.061 or 0.030 by which way two roundings fell, and at
   * 0.030 the cell's water was half as blue as the water beside it. 53-3
   * moved those floats a thousandth and the rounding fell the other way.
   * Each liquid's own dye, packed on its own, is at its own scale: the
   * water's 0.051 is 20 steps of the code with 0.003 between them. So the
   * picture of an edge no longer flickers with the rounding of a number it
   * does not show, at any grid; the whole dye in the plate's texture stays
   * what everything else reads.
   */
  packOil: /* wgsl */ `
struct OilPackArgs {
  n: u32,
  off: u32,
  pad0: u32,
  pad1: u32,
};
@group(0) @binding(0) var<uniform> A: OilPackArgs;
@group(0) @binding(1) var dye: texture_2d<f32>;
@group(0) @binding(2) var oilDye: texture_2d<f32>;
@group(0) @binding(3) var mixT: texture_2d<f32>;
@group(0) @binding(4) var<storage, read_write> outBuf: array<u32>;
@group(0) @binding(5) var air: texture_2d<f32>;
${AIR_FILL_WGSL}
${OIL_TRACE_WGSL}
const DENSITY_SCALE = 8.0;
const OIL_PACK_WORDS = ${OIL_PACK_WORDS}u;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= A.n || id.y >= A.n) { return; }
  let p = vec2i(id.xy);
  var dyeP = textureLoad(dye, p, 0);
  var oilP = textureLoad(oilDye, p, 0);
  var mixP = textureLoad(mixT, p, 0);
  // Beside a bubble each is its amount in the liquid, not in the cell (38h-16ck).
  if (airFillAt(air, p)) { dyeP = airFilled(dye, p); oilP = airFilled(oilDye, p); mixP = airFilled(mixT, p); }
  let t = max(dyeP, vec4f(0.0));
  let oilHere = clamp(oilP, vec4f(0.0), t);
  let share = clamp(mixP.r, 0.0, 1.0);
  let liquids = sideBySide(oilHere, t - oilHere, share, oilEdgeAt(mixT, p, share));
  let o = liquids.oil;
  let w = liquids.water;
  let c = liquids.share;
  let k = A.off + OIL_PACK_WORDS * (id.y * A.n + id.x);
  let os = sqrt(clamp(o, vec4f(0.0), vec4f(60000.0)) / DENSITY_SCALE);
  let ws = sqrt(clamp(w, vec4f(0.0), vec4f(60000.0)) / DENSITY_SCALE);
  outBuf[k] = pack2x16float(os.rg);
  outBuf[k + 1u] = pack2x16float(os.ba);
  outBuf[k + 2u] = pack2x16float(ws.rg);
  outBuf[k + 3u] = pack2x16float(ws.ba);
  outBuf[k + 4u] = pack2x16unorm(vec2f(c, 0.0));
}`,

  /**
   * Packs dye (rgba16float, square-rooted over DENSITY_SCALE without capping at 8),
   * velocity (.xy raw), temperature ΔT (.z for derive shadowgraph, PLAN 18e-3 / 18f-3),
   * and species scatter (.w = sp.b, PLAN 18j) into the composite layers in one pass.
   * The flow is in the solver's own units, signed, in half float; `u_flowRate`
   * turns it into plate-uv per unit of the cell clock in the shader.
   *
   * Binding 1: dye, 2: dstDye, 3: vel, 4: dstVel, 5: species (carry scatter in b, PLAN 18j).
   */
  packVel: `${HEAD}
@group(0) @binding(1) var dye: texture_2d<f32>;
@group(0) @binding(2) var dstDye: texture_storage_2d<${PACKED_DYE_FORMAT}, write>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<${PACKED_VEL_FORMAT}, write>;
@group(0) @binding(5) var species: texture_2d<f32>;
@group(0) @binding(6) var air: texture_2d<f32>;
${AIR_FILL_WGSL}
fn finite1(x: f32) -> bool { return (bitcast<u32>(x) & 0x7f800000u) != 0x7f800000u; }
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= u32(A.n) || id.y >= u32(A.n)) { return; }
  let p = vec2i(id.xy);
  var d = textureLoad(dye, p, 0);
  var sp = textureLoad(species, min(p, vec2i(textureDimensions(species)) - 1), 0);
  // Beside a bubble, the dye and milk scatter in the liquid, not in the cell (38h-16ck, 38h-16cm).
  if (airFillAt(air, p)) {
    d = airFilled(dye, p);
    if (textureDimensions(species).x > 1u) { sp = airFilled(species, p); }
  }
  let dSafe = vec4f(
    select(0.0, clamp(d.r, 0.0, 60000.0), finite1(d.r)),
    select(0.0, clamp(d.g, 0.0, 60000.0), finite1(d.g)),
    select(0.0, clamp(d.b, 0.0, 60000.0), finite1(d.b)),
    select(0.0, clamp(d.a, 0.0, 60000.0), finite1(d.a)),
  );
  textureStore(dstDye, p, sqrt(dSafe / DENSITY_SCALE));
  let v = textureLoad(vel, vec2i(id.xy), 0).xy;
  let temp = textureLoad(vel, p, 0).z;
  let tempZ = select(0.0, clamp(temp, -60000.0, 60000.0), finite1(temp));
  textureStore(dst, p, vec4f(clamp(v, vec2f(-60000.0), vec2f(60000.0)), tempZ, max(0.0, sp.b)));
}`,
};
