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
 *   r  the share of the column poured from a bottle that carries either
 *   g  the metal ion
 *   b  the silicate
 *   a  the precipitate
 */

import { HEAD, W } from './shared';
import { GARDEN_DN, GARDEN_GRAIN, GARDEN_LN_DRAG, GARDEN_SCATTER, GARDEN_SEAL } from '../../../lib/garden';

export const GARDEN_KERNELS: Record<string, string> = {
  /*
    A pour's share of the garden: the column its dome covers takes the
    bottle's metal and silicate in place of what it held (inputs.ts
    layGarden says why in place and not on top), as speciesSplat lays a
    liquid without its volume, and keeps its precipitate: a drop on a wall
    pushes the gel, it does not dissolve it. A.a = (x, y, radius, the share
    at the middle), A.b.xy = the bottle's metal and silicate, mol/L.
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
  textureStore(dst, p, vec4f(mix(was.rgb, vec3f(1.0, A.b.xy), f), was.a));
}`,

  /*
    The reaction, once a step, after the carry. A.a.x is the step's seconds
    times the rate (k Δt): 1 − e^(−k Δt) of the lesser of the metal and the
    silicate becomes precipitate, one for one, so metal plus precipitate and
    silicate plus precipitate are what the kernel may not change
    (lib/garden.ts gardenStep is the same line). Past the open rim the
    liquid has left the dish, and the field is emptied with it, as the
    species' is (pastOpenRim, speciesSplat's rim).
  */
  gardenReact: `${HEAD}
@group(0) @binding(2) var src: texture_2d<f32>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  if (pastOpenRim(p)) {
    textureStore(dst, p, vec4f(0.0));
    return;
  }
  let was = textureLoad(src, p, 0);
  let r = min(max(was.g, 0.0), max(was.b, 0.0)) * (1.0 - exp(-max(A.a.x, 0.0)));
  textureStore(dst, p, vec4f(was.r, was.g - r, was.b - r, was.a + r));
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
@group(0) @binding(2) var species: texture_2d<f32>;
@group(0) @binding(3) var garden: texture_2d<f32>;
@group(0) @binding(4) var dst: texture_storage_2d<rgba32float, write>;
${W} fn main(@builtin(global_invocation_id) id: vec3u) {
  if (!inGrid(id)) { return; }
  let p = vec2i(id.xy);
  let sp = textureLoad(species, min(p, vec2i(textureDimensions(species)) - 1), 0);
  var h = (u32(p.x) * 73856093u) ^ (u32(p.y) * 19349663u);
  h = (h ^ (h >> 16u)) * 0x45d9f3bu;
  h = (h ^ (h >> 16u)) * 0x45d9f3bu;
  h = h ^ (h >> 16u);
  let grain = 1.0 + ${GARDEN_GRAIN.toFixed(4)} * (f32(h & 0xffffffu) / 16777216.0 * 2.0 - 1.0);
  let seal = clamp(textureLoad(garden, p, 0).a / (${GARDEN_SEAL.toFixed(4)} * grain), 0.0, 1.0);
  textureStore(dst, p, sp + seal * vec4f(0.0, ${GARDEN_LN_DRAG.toFixed(4)}, ${GARDEN_SCATTER.toFixed(4)}, ${GARDEN_DN.toFixed(4)}));
}`,
};
