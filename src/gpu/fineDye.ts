/**
 * The closeup's fine dye (PLAN 47a-1, 47a): the dye finer than the solver's
 * grid, carried over the camera's window and added to the plate as detail.
 *
 * **What it is for.** At 6x a solver cell covers tens of screen pixels, and
 * the grid's dye is smooth below a cell, so the closeup was one magnified
 * blur: 1.2 on the "fine over coarse" measure where a macro artist's films
 * of real dye in a dish read 2.2 to 3.1 (closeupWindow.ts has the numbers).
 * A real dye diffuses a thousand times more slowly than momentum (Schmidt
 * number about 10³), so a stirred dish folds it into threads far finer than
 * the flow's smallest eddy, the Batchelor scale. The flow itself is smooth
 * at the cell, and that is why a coarse velocity can carry a fine dye: it is
 * exactly the regime the real liquid is in.
 *
 * **How.** Two fields over the window (`closeupWindow.ts`), each a copy of
 * the grid's dye at about two screen pixels a texel, carried about once a
 * frame through the solver's own velocity, read back by a clamped Catmull-Rom
 * that neither blurs nor rings, then diffused by Fick's law at the dye's real
 * molecular diffusivity (`D_MOLECULAR`, PLAN 47a-2) so filaments blur by
 * sqrt(2 D t) instead of staying razor-sharp forever. Where the
 * flow stretches and folds, an edge the grid had a cell wide becomes a
 * thread a texel wide, as in the dish. Each field is born again from the
 * grid every `FINE_LIFE` seconds, the two half a life apart, and they are
 * crossfaded by a triangle on their age (their weights always sum to one),
 * because a field carried for ever drifts away from the grid's dye: the grid
 * has its pours, its diffusion, its reactions and its walls, and the fine
 * field knows only the flow.
 *
 * What the plate shows is each fine field scaled so its mean round each
 * solver cell has the grid's thickness there, in the colour the field
 * carried, and the grid's own dye where the field holds less than the grid
 * (a pour since it was born). Where the plate's dye has
 * changed or moved without the flow, the field itself is put right each step
 * (`FINE_HEAL_WGSL`). So how much dye there is at every scale the
 * grid holds stays the grid's: a pour shows at once, the 1x view and the
 * closeup agree, and only what lies below a cell comes from here.
 * (`FINE_DETAIL_WGSL` has the two forms the lab dropped on the way.)
 *
 * **What was tried first and dropped** (PLAN 47a-1, the handoff of
 * 2026-11-13): a fine grid nudged to the coarse every step lost the detail
 * (the coarse dye has lost the folded filaments, so nudging to it erases
 * them; fine over coarse 1.03 in a CPU toy), and the dye's particles born in
 * the window and splatted at screen scale made 2.8 on the measure but drew
 * Poisson grain and a speckled spray at every edge, because neighbouring
 * particles carry colours born at different times from a diffusing grid.
 * The CPU toy of this route drew sharp threads where the flow folds and
 * smooth dye elsewhere.
 *
 * A camera that pans, turns or zooms between steps is handled by the same
 * remap as the flow: a texel of the new window is traced back to where its
 * dye was and read from the old window there (`FINE_ADVECT_WGSL`). Dye that
 * comes in past the window's edge is the grid's.
 */

import { FINE_LAYOUT, FINE_NOW_WGSL, FINE_RANGE_WGSL, FINE_ADVECT_WGSL, FINE_DIFFUSE_WGSL, FINE_EDGE_ROW_WGSL, FINE_EDGE_COL_WGSL, FINE_REDUCE_WGSL, FINE_HEAL_WGSL, FINE_WIDEN_WGSL, FINE_DETAIL_WGSL, edgeDial } from './wgsl/fineDye';
import { FINE_ADVECT_PLAIN_WGSL, FINE_DETAIL_PLAIN_WGSL, FINE_REDUCE_PLAIN_WGSL } from './wgsl/fineDyePlain';
import { D_MOLECULAR, PLATE_METRES } from './fluid/constants';
import { UniformPack } from './uniforms';
import { PipelineCache, type Prep } from './kit';
import { groupOf } from './groupCache';
import type { Opening } from './opening';
import { type CloseupWindow, WINDOW_MARGIN, WINDOW_MIN_CELL } from './closeupWindow';

/**
 * Seconds a fine field is carried before it is born again from the grid.
 * Long enough for a stir to fold a cell-wide edge into threads (a shear of
 * a cell a second stretches an edge to a tenth of a cell in about ten
 * seconds, and the stirring of a show is faster than that); short enough
 * that the grid's own changes (a pour's spread, a reaction's front) are
 * never more than a couple of seconds stale in the detail, which is all the
 * fine field contributes anyway. The CPU toy settled on four.
 */
export const FINE_LIFE = 3;

/**
 * The least time, in the step's own units, between two steps of the fine
 * dye. The solver may run several steps a frame and only the last is seen;
 * stepping the fine dye at every one cost the owner's Mac a third of its
 * frame rate on a held closeup (Acid Trip 28 to 16 fps, Classic 27 to 17,
 * filmed 2026-11-13). So the steps' displacements and times are summed and
 * the fine dye takes them in one: about one step a frame at the app's pace
 * (a frame of a plate-second is about 0.01 of `dt`, lib/detailFlow.ts), every
 * third in the lab (dt 0.004). A semi-Lagrangian step is stable at any
 * length; the cost is that the velocity of the last step carries the whole
 * sum, which over a hundredth of a plate-second is the flow it already was.
 */
export const FINE_TICK = 0.01;

/**
 * Largest explicit 5-point diffusion number `D * dt / dx²` per substep
 * (inside the 2D stability limit 0.25 so the centre weight stays >= 0.2 and
 * every update is strictly positive and variance-exact). On a 0.2 m dish at
 * 6x a normal tick is ~0.006 (one pass); small dishes substep automatically.
 */
export const FINE_DIFF_LIMIT = 0.2;
/** Cap on diffusion substeps per fine-dye tick so extreme zooms on tiny dishes cannot stall the GPU. */
export const FINE_DIFF_MAX_SUBS = 64;
/** How many times finer the window asked for must be than the held one before a zoom counts as a cut (`FineDye.cut`). */
export const CUT_FINER = 1.25;

/*
  The seed is the grid's dye as it is. A version born with the grid's
  numerical diffusion undone (one backward heat step, clamped to its
  neighbours) made a still edge crisp, and on the owner's Mac it drew a
  poured column's edge as a row of regular teeth that held all fifteen
  seconds: the grid's own edge is a staircase at its cells, softened by the
  Catmull-Rom read, and sharpening a softened staircase gives back the
  stairs. With Fine Edges at 0 only the flow sharpens, as it does in the
  dish. With it up a field is born through `sharpRead` (wgsl/fineDye.ts,
  PLAN 47a-3), which puts the edge on the grid's half-way contour read
  through a smoothing spline, so the stairs are not in it.
*/

const WG = 8;

function tex(device: GPUDevice, label: string, w: number, h: number, format: GPUTextureFormat = 'rgba16float'): GPUTexture {
  return device.createTexture({
    label,
    size: [w, h],
    format,
    usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC,
  });
}

export class FineDye {
  private readonly pipelines: PipelineCache;
  private readonly pack = new UniformPack(FINE_LAYOUT);
  private readonly uniform: GPUBuffer;
  /** The two fields, each a read and a write. */
  private f0: [GPUTexture, GPUTexture] | null = null;
  private f1: [GPUTexture, GPUTexture] | null = null;
  /** Each field's block means; sized for the smallest block (`WINDOW_MIN_CELL`). */
  private l0: GPUTexture | null = null;
  private l1: GPUTexture | null = null;
  private lc: GPUTexture | null = null;
  /** The plate's dye read as a birth would read it now, and the least and most of it round each block. */
  private now: GPUTexture | null = null;
  private least: GPUTexture | null = null;
  private most: GPUTexture | null = null;
  /** The same means over three blocks each way, which the detail reads when the fields are born sharp (`FINE_WIDEN_WGSL`). */
  private w0: GPUTexture | null = null;
  private w1: GPUTexture | null = null;
  private wc: GPUTexture | null = null;
  /** What the plate multiplies the grid's dye by: the fine dye over the grid's, channel by channel. */
  private detailTex: GPUTexture | null = null;
  /** Which of each pair holds the fields now. */
  private read = 0;
  /** Where the camera looks and how much it wants (`setWindow`), for the next step. */
  private want: CloseupWindow | null = null;
  private amount = 0;
  /** Fine Edges, 0 to 1: how far a field is born with its edges sharp (`sharpRead`, PLAN 47a-3). */
  private edge = 0;
  /** The edge maps (the least, the most and the steepest step within the reach): the rows' three, then the three a born texel reads. Made when Fine Edges first asks. */
  private edgeRows: GPUTexture[] | null = null;
  private edgeMaps: GPUTexture[] | null = null;
  /** The window the fields and the detail are in now: the last step's. Null while there is none. */
  private held: CloseupWindow | null = null;
  /** Each field's age, seconds. */
  private a0 = 0;
  private a1 = FINE_LIFE / 2;
  /** The steps' displacement, solver time and real seconds not yet taken (FINE_TICK, PLAN 47a-2). */
  private sumDisp = 0;
  private sumDt = 0;
  private sumSeconds = 0;
  private disposed = false;

  /**
   * Built before the show opens when the look opens in the closeup with
   * Fine Detail up (`open.closeup`), and behind the show otherwise: the
   * closeup is then reached by zooming in, after they are built.
   */
  static prepare(device: GPUDevice, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'fineDye');
    return [
      cache.computePrep('fine plain advect', FINE_ADVECT_PLAIN_WGSL, !open.closeup),
      cache.computePrep('fine diffuse', FINE_DIFFUSE_WGSL, !open.closeup),
      cache.computePrep('fine plain reduce', FINE_REDUCE_PLAIN_WGSL, !open.closeup),
      cache.computePrep('fine plain detail', FINE_DETAIL_PLAIN_WGSL, !open.closeup),
      // Fine Edges' own: before the show only for a look that opens in the closeup with the dial up, behind it for every other.
      cache.computePrep('fine now', FINE_NOW_WGSL, !open.closeupEdges),
      cache.computePrep('fine range', FINE_RANGE_WGSL, !open.closeupEdges),
      cache.computePrep('fine advect', FINE_ADVECT_WGSL, !open.closeupEdges),
      cache.computePrep('fine reduce', FINE_REDUCE_WGSL, !open.closeupEdges),
      cache.computePrep('fine heal', FINE_HEAL_WGSL, !open.closeupEdges),
      cache.computePrep('fine widen', FINE_WIDEN_WGSL, !open.closeupEdges),
      cache.computePrep('fine edge rows', FINE_EDGE_ROW_WGSL, !open.closeupEdges),
      cache.computePrep('fine edge columns', FINE_EDGE_COL_WGSL, !open.closeupEdges),
      cache.computePrep('fine detail', FINE_DETAIL_WGSL, !open.closeupEdges),
    ];
  }

  constructor(private readonly device: GPUDevice) {
    this.pipelines = PipelineCache.for(device, 'fineDye');
    this.uniform = device.createBuffer({ label: 'fine dye', size: this.pack.bytes.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  }

  /**
   * Where the closeup looks and how much fine dye it shows (closeupWindow.ts); null or 0 stops it.
   * `edge` is Fine Edges: 0 is a field born as the grid's dye is, 1 with its edges sharp. Taken by the next step.
   */
  setWindow(w: CloseupWindow | null, amount: number, edge = 0): void {
    this.want = w;
    this.amount = amount;
    this.edge = Math.max(0, Math.min(1, edge || 0));
  }

  /**
   * Whether the camera has cut since the last step: the window it asks for
   * holds a part of the frame the held one does not, or holds it at a plainly
   * finer texel (PLAN 47a-3h). The caller then steps the fine dye at once,
   * before the frame is drawn.
   *
   * What was reported, from Macro Bead's films: with Fine Edges up the first
   * frame of every shot was soft and the edges snapped in on the next (mean
   * Sobel 3.98, then 6.95; 4.21 and 4.24 with the dial at 0). The window is
   * set as the frame's uniforms are filled and was only taken by the next
   * solver step, so on the frame of a cut the plate read the detail through
   * the last shot's window, found itself outside it, and drew the bare grid.
   * A camera that glides never shows this, because the window reaches a
   * tenth past the frame (`WINDOW_MARGIN`) and a frame's glide is less than
   * that: the four corners of the picture itself, not of the window, are what
   * is asked about.
   *
   * Only with Fine Edges up. With it at 0 a field is born as the grid's own
   * dye, whose detail is 1 everywhere, so the bare grid is the same picture
   * and a step would buy nothing. And only onto textures that are already
   * this size: the frame has taken the detail's texture before the uniforms
   * are filled, so a new one could not be drawn from until the next frame.
   *
   * A shot too wide for a window (`closeupWindowOf` gives none) lets go of the
   * held one, and a cut in from there is a cut with nothing held. The first
   * form asked for a held window to have left, so in the lab such a cut's
   * first frame was the bare grid (`fineedge`, line 8). The textures outlive the window, and `spare` is how the frame has the
   * detail's in its slot before there is a window to read it through.
   */
  get cut(): boolean {
    const w = this.want, h = this.held, t = this.detailTex;
    if (this.disposed || !w || !t || !(this.edge > 0.001) || !(this.amount > 0.001)) return false;
    if (t.width !== w.texX || t.height !== w.texY) return false;
    return !h || this.jumped(w, h);
  }

  /**
   * Whether the picture of window `w` is another shot than the held one's, and
   * not the same one a glide later.
   *
   * It is also when both fields are born again, with Fine Edges up (`step`;
   * at 0 the closeup is left as it was, wgsl/fineDyePlain.ts). They were carried
   * over a cut wherever the new window overlapped the old, and read from the
   * grid where it did not, so the old window's edge stood across the new shot
   * as a straight seam, the dye three seconds folded on one side and the
   * grid's on the other. The films of 2026-12-26
   * showed it after three of fourteen cuts, once the window kept its size
   * (closeupWindow.ts): until then most cuts there made the textures again
   * and were born whole by accident (`fineedge`, line 12).
   */
  private jumped(w: CloseupWindow, h: CloseupWindow): boolean {
    if (w.hx * CUT_FINER < h.hx) return true;
    for (let k = 0; k < 4; k++) {
      const x = (k & 1 ? 1 : -1) * w.hx / WINDOW_MARGIN, y = (k & 2 ? 1 : -1) * w.hy / WINDOW_MARGIN;
      const dx = w.cx + w.c * x - w.s * y - h.cx, dy = w.cy + w.s * x + w.c * y - h.cy;
      if (Math.abs(h.c * dx + h.s * dy) > h.hx || Math.abs(-h.s * dx + h.c * dy) > h.hy) return true;
    }
    return false;
  }

  /** The window the detail is in, which the plate reads it through; null when there is none. */
  get window(): CloseupWindow | null { return this.held; }

  /** How much of the detail the plate adds (Fine Detail times the closeup), with the window it was set with. */
  get strength(): number { return this.held ? this.amount : 0; }

  /** The detail texture, or null when there is none. */
  get detail(): GPUTexture | null { return this.held ? this.detailTex : null; }

  /** The detail's texture while no window is held, for a frame that may turn out to be a cut's; nothing reads it until then (the strength is 0). Only with Fine Edges up, as `cut`. */
  get spare(): GPUTexture | null { return !this.held && this.edge > 0.001 ? this.detailTex : null; }

  /** The textures for a window of this size, made again only when it changes; true when they are new. */
  private ensure(w: CloseupWindow): boolean {
    const t = this.detailTex;
    if (t && t.width === w.texX && t.height === w.texY) return false;
    this.release();
    const d = this.device;
    // The two fields are 32-bit. They are read back and written again every
    // step for three seconds, and at 16 bits the rounding of each store was
    // the texture: a still pool's smooth slope changes by less than one
    // 16-bit step across a texel, so each store snapped runs of texels to the
    // same value, and three hundred stores later the slope was a stair of
    // flat blocks about a solver cell across, which the plate drew as a grid
    // of squares and toothed rims (finedye's still rise 0.236 and still
    // texture 0.025 at 16 bits, 0.000 and 0.004 at 32). The means and the
    // detail are made fresh from the fields every step and stay 16-bit.
    this.f0 = [tex(d, 'fine dye 0a', w.texX, w.texY, 'rgba32float'), tex(d, 'fine dye 0b', w.texX, w.texY, 'rgba32float')];
    this.f1 = [tex(d, 'fine dye 1a', w.texX, w.texY, 'rgba32float'), tex(d, 'fine dye 1b', w.texX, w.texY, 'rgba32float')];
    const lx = Math.ceil(w.texX / WINDOW_MIN_CELL), ly = Math.ceil(w.texY / WINDOW_MIN_CELL);
    this.l0 = tex(d, 'fine dye means 0', lx, ly);
    this.l1 = tex(d, 'fine dye means 1', lx, ly);
    this.lc = tex(d, 'fine dye grid means', lx, ly);
    this.now = tex(d, 'fine dye now', w.texX, w.texY, 'rgba32float');
    this.least = tex(d, 'fine dye least', lx, ly);
    this.most = tex(d, 'fine dye most', lx, ly);
    this.w0 = tex(d, 'fine dye wide means 0', lx, ly);
    this.w1 = tex(d, 'fine dye wide means 1', lx, ly);
    this.wc = tex(d, 'fine dye wide grid means', lx, ly);
    this.detailTex = tex(d, 'fine dye detail', w.texX, w.texY);
    this.read = 0;
    return true;
  }

  /** The edge maps at `map` cells across, made again only when the grid's size changes them. */
  private ensureEdgeMaps(map: number): GPUTexture[] {
    if (this.edgeMaps && this.edgeMaps[0].width === map) return this.edgeMaps;
    for (const t of [...(this.edgeRows ?? []), ...(this.edgeMaps ?? [])]) t.destroy();
    const three = (name: string) => ['least', 'most', 'steepest'].map((what) => tex(this.device, `fine dye ${name} ${what}`, map, map));
    this.edgeRows = three('edge rows');
    this.edgeMaps = three('edge map');
    return this.edgeMaps;
  }

  private release(): void {
    for (const t of [...(this.f0 ?? []), ...(this.f1 ?? []), this.l0, this.l1, this.lc, this.now, this.least, this.most, this.w0, this.w1, this.wc, this.detailTex]) t?.destroy();
    this.f0 = this.f1 = null;
    this.l0 = this.l1 = this.lc = this.now = this.least = this.most = this.w0 = this.w1 = this.wc = this.detailTex = null;
  }

  /**
   * One step, after the solver's dye has been carried by it: `dye` is the
   * grid's dye now and `vel` the velocity it rode, `disp` the uv a unit of
   * that velocity moved it, `dt` the step's solver time, `stepSeconds` the
   * real seconds elapsed (for molecular diffusion at `D_MOLECULAR`), and
   * `dishMetres` the plate's physical width in metres. `now` steps whatever
   * the gathered time (a camera cut, `cut` above).
   */
  step(
    enc: GPUCommandEncoder,
    dye: GPUTexture,
    vel: GPUTexture,
    grid: number,
    stepDisp: number,
    stepDt: number,
    stepSeconds = 0,
    dishMetres = PLATE_METRES,
    now = false,
  ): void {
    const w = this.want;
    if (this.disposed || !w || !(this.amount > 0.001)) { this.held = null; this.sumDisp = this.sumDt = this.sumSeconds = 0; return; }
    // Gathered to about one step a frame (FINE_TICK); a window that is new or
    // moved to a new size steps at once, so it never shows a stale texture.
    this.sumDisp += stepDisp;
    this.sumDt += Math.max(0, stepDt);
    this.sumSeconds += Math.max(0, stepSeconds);
    const sized = this.detailTex && this.detailTex.width === w.texX && this.detailTex.height === w.texY;
    if (this.held && sized && !now && this.sumDt < FINE_TICK) return;
    const disp = this.sumDisp, dt = this.sumDt, seconds = this.sumSeconds;
    this.sumDisp = this.sumDt = this.sumSeconds = 0;
    const plainAdvect = this.pipelines.computePipeline('fine plain advect', FINE_ADVECT_PLAIN_WGSL);
    const diffuse = this.pipelines.computePipeline('fine diffuse', FINE_DIFFUSE_WGSL);
    const plainReduce = this.pipelines.computePipeline('fine plain reduce', FINE_REDUCE_PLAIN_WGSL);
    const plainDetail = this.pipelines.computePipeline('fine plain detail', FINE_DETAIL_PLAIN_WGSL);
    if (!plainAdvect || !diffuse || !plainReduce || !plainDetail) { this.held = null; return; }
    // Asked for only with Fine Edges up, so a look without it never waits for these (they are built behind the
    // show) and draws as it did before the dial (wgsl/fineDyePlain.ts says why). Should one of them fail to build,
    // the dial does nothing and Fine Detail carries on as at 0: taking the fine dye away for as long as the dial is
    // up would turn a missing extra into a missing closeup.
    const own = this.edge > 0.001 ? this.edgeKernels() : null;
    const sharp = own !== null;
    const dial = edgeDial(sharp ? this.edge : 0, grid);
    const maps = sharp ? this.ensureEdgeMaps(dial.map) : null;
    // Fresh when there was no window, its textures were made again, or the camera has cut with Fine Edges up: both
    // fields are born from the grid now, half a life apart in age.
    const fresh = this.ensure(w) || !this.held || (sharp && this.jumped(w, this.held));
    let re0 = fresh, re1 = fresh;
    if (fresh) { this.a0 = 0; this.a1 = FINE_LIFE / 2; } else {
      const step = Math.max(0, dt);
      this.a0 += step; this.a1 += step;
      if (this.a0 >= FINE_LIFE) { this.a0 %= FINE_LIFE; re0 = true; }
      if (this.a1 >= FINE_LIFE) { this.a1 %= FINE_LIFE; re1 = true; }
    }
    // A triangle on age: 0 at birth and at death, 1 halfway, and the two
    // fields' weights sum to one at every moment.
    const tri = (a: number) => 1 - Math.abs(2 * a / FINE_LIFE - 1);
    const old = fresh ? w : this.held!;
    const texel = 2 * w.hx / w.texX;
    const block = Math.max(WINDOW_MIN_CELL, Math.round(1 / grid / texel));
    const lx = Math.ceil(w.texX / block), ly = Math.ceil(w.texY / block);
    // Real molecular diffusion number D*t/dx² over this tick in fine texels²
    // (PLAN 47a-2). Fresh or reseeded fields keep diff = 0 on their birth step.
    const dxMetres = texel * (dishMetres > 0 ? dishMetres : PLATE_METRES);
    const alpha = (!fresh && seconds > 0 && dxMetres > 0)
      ? (D_MOLECULAR * seconds) / (dxMetres * dxMetres)
      : 0;
    const subs = alpha > 0 ? Math.min(FINE_DIFF_MAX_SUBS, Math.max(1, Math.ceil(alpha / FINE_DIFF_LIMIT))) : 0;
    const subAlpha = subs > 0 ? Math.min(FINE_DIFF_LIMIT, alpha / subs) : 0;
    const diff0 = re0 ? 0 : subAlpha;
    const diff1 = re1 ? 0 : subAlpha;
    const runDiffuse = subs > 0 && (diff0 > 0 || diff1 > 0);
    this.pack
      .set('newWin', w.cx, w.cy, w.hx, w.hy)
      .set('newTurn', w.c, w.s, w.texX, w.texY)
      .set('oldWin', old.cx, old.cy, old.hx, old.hy)
      .set('oldTurn', old.c, old.s, 0, 0)
      .set('grid', grid)
      .set('disp', disp)
      .set('reseed0', re0 ? 1 : 0)
      .set('reseed1', re1 ? 1 : 0)
      .set('block', block)
      .set('lx', lx)
      .set('ly', ly)
      .set('w0', tri(this.a0))
      .set('w1', tri(this.a1))
      .set('diff0', diff0)
      .set('diff1', diff1)
      .set('edge', dial.edge)
      .set('edgeMap', dial.map)
      .set('edgeBlock', dial.block)
      .set('edgeReach', dial.reach);
    this.device.queue.writeBuffer(this.uniform, 0, this.pack.bytes);

    const r = this.read;
    let cur = 1 - r;
    const f0 = this.f0!, f1 = this.f1!;
    const gx = Math.ceil(w.texX / WG), gy = Math.ceil(w.texY / WG);
    const pass = enc.beginComputePass({ label: 'fine dye' });
    // The edge maps of the grid's dye as it is now, for the texels born this step and for what the fields are held to (sharpRead).
    if (maps && own) {
      const mg = Math.ceil(dial.map / WG);
      pass.setPipeline(own.edgeRow);
      pass.setBindGroup(0, groupOf(this.device, own.edgeRow, [this.uniform, dye, ...this.edgeRows!]));
      pass.dispatchWorkgroups(mg, mg);
      pass.setPipeline(own.edgeCol);
      pass.setBindGroup(0, groupOf(this.device, own.edgeCol, [this.uniform, ...this.edgeRows!, ...maps]));
      pass.dispatchWorkgroups(mg, mg);
    }
    if (own && maps) {
      // The plate's dye as it is now, read once for everything below.
      pass.setPipeline(own.read);
      pass.setBindGroup(0, groupOf(this.device, own.read, [this.uniform, dye, ...maps, this.now!]));
      pass.dispatchWorkgroups(gx, gy);
      pass.setPipeline(own.advect);
      pass.setBindGroup(0, groupOf(this.device, own.advect, [this.uniform, f0[r], f1[r], dye, vel, f0[cur], f1[cur], ...maps, this.now!]));
    } else {
      pass.setPipeline(plainAdvect);
      pass.setBindGroup(0, groupOf(this.device, plainAdvect, [this.uniform, f0[r], f1[r], dye, vel, f0[cur], f1[cur]]));
    }
    pass.dispatchWorkgroups(gx, gy);
    if (runDiffuse) {
      pass.setPipeline(diffuse);
      for (let k = 0; k < subs; k++) {
        const nxt = 1 - cur;
        pass.setBindGroup(0, groupOf(this.device, diffuse, [this.uniform, f0[cur], f1[cur], f0[nxt], f1[nxt]]));
        pass.dispatchWorkgroups(gx, gy);
        cur = nxt;
      }
    }
    const lgx = Math.ceil(lx / WG), lgy = Math.ceil(ly / WG);
    if (own) {
      pass.setPipeline(own.range);
      pass.setBindGroup(0, groupOf(this.device, own.range, [this.uniform, this.now!, this.least!, this.most!, this.lc!]));
      pass.dispatchWorkgroups(lgx, lgy);
      const means = () => {
        pass.setPipeline(own.reduce);
        pass.setBindGroup(0, groupOf(this.device, own.reduce, [this.uniform, f0[cur], f1[cur], this.l0!, this.l1!]));
        pass.dispatchWorkgroups(lgx, lgy);
      };
      // The fields' means, the fields put right by them, and the means of what they are now.
      means();
      pass.setPipeline(own.heal);
      pass.setBindGroup(0, groupOf(this.device, own.heal, [this.uniform, f0[cur], f1[cur], f0[1 - cur], f1[1 - cur], this.l0!, this.l1!, this.lc!, this.now!, this.least!, this.most!]));
      pass.dispatchWorkgroups(gx, gy);
      cur = 1 - cur;
      means();
      // Born sharp, a field is held to the grid's dye over three cells and not one (FINE_WIDEN_WGSL says why).
      pass.setPipeline(own.widen);
      pass.setBindGroup(0, groupOf(this.device, own.widen, [this.uniform, this.l0!, this.l1!, this.w0!, this.w1!, this.lc!, this.wc!]));
      pass.dispatchWorkgroups(lgx, lgy);
      pass.setPipeline(own.detail);
      pass.setBindGroup(0, groupOf(this.device, own.detail, [this.uniform, f0[cur], f1[cur], this.w0!, this.w1!, dye, this.detailTex!, this.now!, this.wc!]));
      pass.dispatchWorkgroups(gx, gy);
    } else {
      pass.setPipeline(plainReduce);
      pass.setBindGroup(0, groupOf(this.device, plainReduce, [this.uniform, f0[cur], f1[cur], this.l0!, this.l1!, dye]));
      pass.dispatchWorkgroups(lgx, lgy);
      pass.setPipeline(plainDetail);
      pass.setBindGroup(0, groupOf(this.device, plainDetail, [this.uniform, f0[cur], f1[cur], this.l0!, this.l1!, dye, this.detailTex!]));
      pass.dispatchWorkgroups(gx, gy);
    }
    pass.end();
    this.read = cur;
    this.held = w;
  }

  /** Fine Edges' own kernels, or null while one of them is not built. */
  private edgeKernels() {
    const edgeRow = this.pipelines.computePipeline('fine edge rows', FINE_EDGE_ROW_WGSL);
    const edgeCol = this.pipelines.computePipeline('fine edge columns', FINE_EDGE_COL_WGSL);
    const read = this.pipelines.computePipeline('fine now', FINE_NOW_WGSL);
    const advect = this.pipelines.computePipeline('fine advect', FINE_ADVECT_WGSL);
    const range = this.pipelines.computePipeline('fine range', FINE_RANGE_WGSL);
    const reduce = this.pipelines.computePipeline('fine reduce', FINE_REDUCE_WGSL);
    const heal = this.pipelines.computePipeline('fine heal', FINE_HEAL_WGSL);
    const widen = this.pipelines.computePipeline('fine widen', FINE_WIDEN_WGSL);
    const detail = this.pipelines.computePipeline('fine detail', FINE_DETAIL_WGSL);
    return edgeRow && edgeCol && read && advect && range && reduce && heal && widen && detail ? { edgeRow, edgeCol, read, advect, range, reduce, heal, widen, detail } : null;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.held = null;
    this.release();
    for (const t of [...(this.edgeRows ?? []), ...(this.edgeMaps ?? [])]) t?.destroy();
    this.edgeRows = this.edgeMaps = null;
    this.uniform.destroy();
  }
}
