/**
 * The chemical garden's two kernels (PLAN 48t): a metal salt and the
 * silicate it meets become a precipitate, and the precipitate's drag, index
 * and scattering join the poured liquids' for the thin solve and the plate.
 *
 * The physics and its numbers are written out in `src/lib/garden.ts`, which
 * holds the constants these are built from and the same rule in TypeScript
 * (`gardenStep`).
 *
 * The garden's field (src/gpu/fluid/core.ts, `garden`) is laid at each pour
 * (`gardenSplat` below) and moved by the species' own carry (`bodyAdvect`),
 * so its numbers are amounts the carry keeps, in moles a litre times the
 * share of the column:
 *
 *   r  the torn membrane: precipitate a rupture broke, carried, no wall (48t-2)
 *   g  the metal ion
 *   b  the silicate
 *   a  the precipitate
 */

import { HEAD, W } from './shared';
import { GARDEN_DN, GARDEN_GRAIN, GARDEN_LN_DRAG, GARDEN_SCATTER, GARDEN_SEAL, SILICATE_MOLAR } from '../../../lib/garden';

/* The seal's grain at a cell (lib/garden.ts gardenGrain, the same hash to the bit): gardenView's and gardenReact's. */
const grainWgsl = `fn grainAt(p: vec2i) -> f32 {
  var h = (u32(p.x) * 73856093u) ^ (u32(p.y) * 19349663u);
  h = (h ^ (h >> 16u)) * 0x45d9f3bu;
  h = (h ^ (h >> 16u)) * 0x45d9f3bu;
  h = h ^ (h >> 16u);
  return 1.0 + ${GARDEN_GRAIN.toFixed(4)} * (f32(h & 0xffffffu) / 16777216.0 * 2.0 - 1.0);
}`;

export const GARDEN_KERNELS: Record<string, string> = {
  /*
    A pour's share of the garden: the column its dome covers takes the
    bottle's metal and silicate in place of what it held (inputs.ts
    layGarden says why in place and not on top), as speciesSplat lays a
    liquid without its volume, and keeps its precipitate and its torn
    membrane: a drop on a wall pushes the gel, it does not dissolve it.
    A.a = (x, y, radius, the share at the middle), A.b.xy = the bottle's
    metal and silicate, mol/L.
  */
  gardenSplat: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let was = textureLoad(src, p, 0);
  let d = length(uvOf(id) - A.a.xy) / max(A.a.z, 1e-6);
  let f = select(0.0, clamp((1.0 - d * d) * A.a.w, 0.0, 1.0), d < 1.0);
  textureStore(dst, p, vec4f(was.r, mix(was.gb, A.b.xy, f), was.a));
}`,

  /*
    The reaction, once a step, after the carry. A.a.x is the step's seconds
    times the rate (k Δt): 1 − e^(−k Δt) of the lesser of the metal and the
    silicate becomes precipitate, one for one, so metal plus precipitate and
    silicate plus precipitate are what the kernel may not change
    (lib/garden.ts gardenStep is the same line). Past the open rim the
    liquid has left the dish, and the field is emptied with it, as the
    species' is (pastOpenRim, speciesSplat's rim).

    And first, the membrane's rupture (PLAN 48t-2, lib/garden.ts
    GARDEN_TEAR_PA says the physics). A sealed column the salt behind it
    pushes on harder than the membrane can hold tears: its precipitate
    stops sealing (moved, all of it, from a to r, the torn membrane, which
    the carry moves on with the salt and nothing reads as a wall), the salt
    breaks through, and where it meets silicate beyond, a new membrane
    forms that same step. The push is the pressure across the column,
    which the thin solve's own Darcy law gives from the flow it let
    through: its leak speed |u| times its drag, times A.a.y, the pascals
    one unit of that makes across a cell (passes.ts stepGarden). A.a.z is
    the membrane's strength, Pa (0 tears nothing), held only on the front
    (a column with silicate beside it) against a flaw drawn fresh each step
    (the grain's hash at the cell moved by A.a.w, the step's count).
    metal + precipitate + torn and silicate + precipitate + torn are what
    the kernel keeps.
  */
  gardenReact: `${HEAD}
${grainWgsl}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var vel: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  if (pastOpenRim(p)) {
    textureStore(dst, p, vec4f(0.0));
    return;
  }
  let was = textureLoad(src, p, 0);
  let grain = grainAt(p);
  let seal = clamp(was.a / (${GARDEN_SEAL.toFixed(4)} * grain), 0.0, 1.0);
  let push = exp(seal * ${GARDEN_LN_DRAG.toFixed(4)}) * length(textureLoad(vel, p, 0).xy) * A.a.y;
  let n = vec2i(textureDimensions(src)) - 1;
  let beyond = max(max(textureLoad(src, clamp(p + vec2i(1, 0), vec2i(0), n), 0).b, textureLoad(src, clamp(p - vec2i(1, 0), vec2i(0), n), 0).b),
                   max(textureLoad(src, clamp(p + vec2i(0, 1), vec2i(0), n), 0).b, textureLoad(src, clamp(p - vec2i(0, 1), vec2i(0), n), 0).b));
  let front = beyond > ${(0.1 * SILICATE_MOLAR).toFixed(4)};
  let flaw = grainAt(p + vec2i(i32(A.a.w) * 7919, i32(A.a.w) * 104729));
  let tear = select(0.0, max(was.a, 0.0), A.a.z > 0.0 && front && seal >= 1.0 && push > A.a.z * flaw);
  let r = min(max(was.g, 0.0), max(was.b, 0.0)) * (1.0 - exp(-max(A.a.x, 0.0)));
  textureStore(dst, p, vec4f(was.r + tear, was.g - r, was.b - r, was.a - tear + r));
}`,

  /*
    What the thin solve and the plate are handed in the species' place while
    there is a garden on the plate: the species as it is, and a sealed
    column's drag added to its ln viscosity (g, which hsPrep reads as the
    column's drag over the clear liquid's), its index rise to the index sum
    (a, which the plate's optical path reads as a − r·n_clear) and its
    scattering to milk's channel (b, μs′ in 1/mm). A texture of its own,
    because every one of those channels is an amount the carry moves: the
    precipitate's drag written into the species' viscosity would be carried
    on and counted again the next step. \`species\` may be the 1×1 blank (no
    liquid poured that the species keeps), so it is read clamped, as hsPrep
    reads it. The seal's threshold is GARDEN_SEAL times the cell's grain
    (lib/garden.ts GARDEN_GRAIN and gardenGrain, which is this hash in
    TypeScript): a membrane's weak places, fixed per cell.
  */
  gardenView: `${HEAD}
${grainWgsl}
@group(0) @binding(2) var species: texture_2d<f32>;
@group(0) @binding(3) var garden: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let sp = textureLoad(species, min(p, vec2i(textureDimensions(species)) - 1), 0);
  let seal = clamp(textureLoad(garden, p, 0).a / (${GARDEN_SEAL.toFixed(4)} * grainAt(p)), 0.0, 1.0);
  textureStore(dst, p, sp + seal * vec4f(0.0, ${GARDEN_LN_DRAG.toFixed(4)}, ${GARDEN_SCATTER.toFixed(4)}, ${GARDEN_DN.toFixed(4)}));
}`,
};
