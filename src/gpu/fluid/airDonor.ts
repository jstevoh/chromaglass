/**
 * What a cell with air in it hands on, solved before each carry (PLAN 15g-8f, 38h-16b).
 *
 * The kernels and the reasoning are in wgsl/fluid/airDonor.ts: the liquid a
 * bubble lets back in crosses several cells within one substep, so the colour
 * it brings has to be followed through all of them, not through the last two.
 * This layer owns the textures that solve writes and encodes its passes. It
 * sits between the fields and the passes so that the hand's sixths
 * (runThinFaced), the planned substeps (carrySubsteps) and the old plate's
 * kept faces (airCarry.ts, carryFlux) can all ask for it.
 */

import { bindGroup } from '../kit';
import { kernel } from '../wgsl/fluid';
import { HEAD, W } from '../wgsl/fluid/shared';
import { RGBA32 } from './constants';
import { FluidFields } from './fields';

/** Cells across the tile one pass of the solve follows incoming colour through. */
const TILE = 8;
/** Passes for air that comes as a texture with no radii to go by (the boil's vapour): enough for bubbles up to five cells in radius. */
const PASSES_NO_LIST = 2;

/*
  Once-per-step mark of which 8x8 tiles hold air or sit orthogonally adjacent
  to a cell with air in `airWas` or `airNow`. Lives here rather than in
  `wgsl/fluid/airDonor.ts` so `scripts/airoffair.mjs`'s source audit keeps
  counting only the eight air kernels that do per-cell air work.
  Slot 0 holds `airAllTiles` (1 forces every tile on and disables `airDonor`'s
  empty-film early return); slot `1 + tx + ty * tw` holds that tile's mark.
  Each workgroup reads its own 8x8 cells plus its four 1-cell border edges and
  writes only its own slot, so no clear and no cross-workgroup atomic exist.
*/
const AIR_TILE_MARK = `${HEAD}
@group(0) @binding(2) var airWas: texture_2d<f32>;
@group(0) @binding(3) var airNow: texture_2d<f32>;
@group(0) @binding(4) var<storage, read_write> airTiles: array<u32>;
var<workgroup> tileHit: atomic<u32>;
fn cellHasAir(q: vec2i, n: i32) -> bool {
  if (q.x < 0 || q.y < 0 || q.x >= n || q.y >= n) { return false; }
  return textureLoad(airWas, q, 0).r > 0.0 || textureLoad(airNow, q, 0).r > 0.0;
}
${W} fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_id) l: vec3u, @builtin(workgroup_id) wg: vec3u) {
  let n = i32(S.n);
  let tw = (u32(n) + 7u) >> 3u;
  let forceAll = A.a.x > 0.5;
  if (wg.x == 0u && wg.y == 0u && l.x == 0u && l.y == 0u) {
    airTiles[0] = select(0u, 1u, forceAll);
  }
  if (forceAll) {
    if (l.x == 0u && l.y == 0u) { airTiles[1u + wg.x + wg.y * tw] = 1u; }
    return;
  }
  let p = vec2i(id.xy);
  var hit = cellHasAir(p, n);
  if (!hit && l.x == 0u) { hit = cellHasAir(p - vec2i(1, 0), n); }
  if (!hit && l.x == 7u) { hit = cellHasAir(p + vec2i(1, 0), n); }
  if (!hit && l.y == 0u) { hit = cellHasAir(p - vec2i(0, 1), n); }
  if (!hit && l.y == 7u) { hit = cellHasAir(p + vec2i(0, 1), n); }
  if (hit) { atomicOr(&tileHit, 1u); }
  workgroupBarrier();
  if (l.x == 0u && l.y == 0u) {
    airTiles[1u + wg.x + wg.y * tw] = atomicLoad(&tileHit);
  }
}`;

/**
 * Passes that take colour from a bubble's rim to its middle: the tiles its
 * radius crosses, and one for where the tiles' edges happen to fall. Colour
 * crosses cells' edges and never their corners, so along a diagonal it walks
 * the two sides of the square, root two times the radius, and that is the
 * distance to count. By the radius alone a bubble of 38 cells stopped short on
 * its diagonals: one step after it popped 292 cells were more than 0.01 from
 * the finished answer, the worst by 0.19 of the pool; counted this way, with
 * the turns a tile needs (wgsl/fluid/airDonor.ts), the worst is 0.0003.
 * Always even, so the answer ends in the first texture of the pair whatever
 * the count is, and the carries' bind groups need not know it.
 */
export function donorPasses(widest: number, grid: number): number {
  const passes = widest > 0 ? Math.ceil((widest * grid * Math.SQRT2) / TILE) + 1 : PASSES_NO_LIST;
  return 2 * Math.ceil(passes / 2);
}

export class FluidAirDonor extends FluidFields {
  /** Two carried fields' answers, a ping-pong each: [0, 1] the first field's, [2, 3] its pair's. */
  private donorTex: GPUTexture[] = [];
  /** Once-per-step 8x8 tile mark (`[airAllTiles, tile0, ...]`); never read back. */
  private airTilesBuf: GPUBuffer | null = null;
  /** Reset in `stepAir` so the first air kernel on each step refreshes `airTilesBuf` (including `airAllTiles`). */
  protected airTilesDirty = true;

  private tileMarkPipe(): GPUComputePipeline | null {
    return this.pipelines.computePipeline(this.pipelineKey('airTileMark', 'thin'), AIR_TILE_MARK);
  }

  protected airTilesOf(): GPUBuffer {
    if (!this.airTilesBuf) {
      const tw = Math.ceil(this.N / TILE);
      this.airTilesBuf = this.disposer.track(this.device.createBuffer({
        label: 'air tiles',
        size: (1 + tw * tw) * 4,
        usage: GPUBufferUsage.STORAGE,
      }));
    }
    return this.airTilesBuf;
  }

  /** Run `airTileMark` once per step before the first air kernel reads `airTilesBuf`. */
  protected ensureAirTiles(pass: GPUComputePassEncoder, air: GPUTexture[]): void {
    if (!this.airTilesDirty || !this.air) return;
    const pipe = this.tileMarkPipe();
    if (!pipe) return;
    const args = this.arg4('air tile mark', this.airAllTiles ? 1 : 0, 0, 0, 0);
    const buf = this.airTilesOf();
    const node = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'air tile mark'), pipe), args), air[0]);
    node.group ??= bindGroup(this.device, pipe, [this.sim, args, air[0], air[1], buf]);
    pass.setPipeline(pipe);
    pass.setBindGroup(0, node.group);
    const w = Math.ceil(this.N / TILE);
    pass.dispatchWorkgroups(w, w);
    this.airTilesDirty = false;
  }

  private donorPipe(name: string): GPUComputePipeline | null {
    // Prebuilt behind the show under the same key: with the thin gap's kernels (THIN_GAP_LATER_KERNELS), or for the old plate by KEPT_DONOR.
    return this.pipelines.computePipeline(this.pipelineKey(name, 'thin'), kernel(name, 'rgba16float'));
  }

  /** The two kernels the old plate's carry solves with: whole fields, and a fraction its args already hold. */
  static readonly KEPT_DONOR = ['airDonorStart', 'airDonorThin'];
  /** Every kernel of the solve: the thin gap's carries use them all. */
  static readonly ALL_DONOR = ['airDonorStart', 'airDonorStartSplit', 'airDonorSub', 'airDonorSubSplit', 'airDonorThin'];

  /** Whether the tile mark and kernels of the solve are built (asking builds them): a carry takes the air only then. */
  protected donorReady(names = FluidAirDonor.ALL_DONOR): boolean {
    let all = !!this.tileMarkPipe();
    for (const n of names) all = !!this.donorPipe(n) && all;
    return all;
  }

  protected dropDonor(): void {
    for (const t of this.donorTex) this.disposer.release(t);
    this.donorTex.length = 0;
    if (this.airTilesBuf) { this.disposer.release(this.airTilesBuf); this.airTilesBuf = null; }
    this.airTilesDirty = true;
  }

  /**
   * The air's textures and tile mark a carry binds: the air before and after the step,
   * what each cell hands on of the first field and (for a carry of two) of the second,
   * then the tile mark buffer. Blanks while the plate has no air, where carries skip them.
   */
  protected airOn(air: GPUTexture[], two: boolean): (GPUTexture | GPUBuffer)[] {
    const a = this.air ? this.donorOf(0) : air[3];
    const t = this.airTilesOf();
    if (!two) return [air[0], air[1], a, t];
    return [air[0], air[1], a, this.air ? this.donorOf(1) : air[3], t];
  }

  private donorOf(which: 0 | 1): GPUTexture {
    if (!this.donorTex.length) {
      const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING;
      for (let i = 0; i < 4; i++) this.donorTex.push(this.disposer.track(this.device.createTexture({ label: `air donor ${i}`, size: [this.N, this.N], format: RGBA32, usage })));
    }
    return this.donorTex[2 * which];
  }

  /**
   * Solve what each cell with air hands on of `src` in the carry about to run
   * with `args`, after airGive has said how each such cell divides its liquid.
   * `oil` is taken off `src` where the carry's first field is the dye less the
   * oil's share of it. Planned substeps go through the carry's own indirect
   * dispatch (`indirect` its offset); the hand's sixths go whole.
   */
  protected solveDonor(pass: GPUComputePassEncoder, planned: boolean, args: GPUBuffer, air: GPUTexture[], src: GPUTexture, which: 0 | 1, indirect?: number, oil?: GPUTexture): void {
    if (!this.air) return;
    const start = this.donorPipe(oil ? 'airDonorStartSplit' : 'airDonorStart');
    const step = this.donorPipe(oil ? 'airDonorSubSplit' : planned ? 'airDonorSub' : 'airDonorThin');
    if (!start || !step) return;
    this.donorOf(which);
    const tex = this.donorTex;
    const own = 2 * which;
    let at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'air donor'), args), src), tex[own]);
    at = this.groupAt(this.groupAt(at, air[0]), oil ?? 'whole');
    // The lists of what a pass binds are made only while its group is: this runs for every field of every substep, and from the second frame on it makes nothing.
    const first = this.groupAt(at, 0);
    const tiles = this.airTilesOf();
    first.group ??= bindGroup(this.device, start, oil ? [this.sim, args, src, air[2], tex[own], tex[own + 1], oil, tiles] : [this.sim, args, src, air[2], tex[own], tex[own + 1], tiles]);
    this.donorPass(pass, start, first.group, indirect);
    const passes = donorPasses(this.air.widest, this.N);
    for (let s = 0; s < passes; s++) {
      // Every other pass reads and writes the same pair, so two groups serve any depth.
      const node = this.groupAt(at, 1 + s % 2);
      if (!node.group) {
        const list: (GPUTexture | GPUBuffer)[] = [this.sim, args, src, air[0], air[1], air[2], air[3], tex[own + s % 2], tex[own + 1 - s % 2]];
        if (planned) list.push(this.carrySub!);
        if (oil) list.push(oil);
        list.push(tiles);
        node.group = bindGroup(this.device, step, list);
      }
      this.donorPass(pass, step, node.group, indirect);
    }
  }

  private donorPass(pass: GPUComputePassEncoder, pipe: GPUComputePipeline, group: GPUBindGroup, indirect?: number): void {
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    if (indirect === undefined) {
      const w = Math.ceil(this.N / TILE);
      pass.dispatchWorkgroups(w, w);
    } else {
      pass.dispatchWorkgroupsIndirect(this.carryInd!, indirect);
    }
  }
}
