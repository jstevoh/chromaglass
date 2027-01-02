/**
 * The old plate's carry on a step with air on it (Thin Gap off, bubbles on),
 * and the stage after it that levels what the carry could not finish
 * (PLAN 38h-16ag, 38h-16z, 38h-16ab; before them 38h-16w).
 *
 * A layer of its own between `FluidAlcohol` and `WebGPUFluid`, as
 * `FluidFilmCarry` is, because `gpu/fluid.ts` and `fluid/passes.ts` are both
 * held at their ceilings (`npm run sizes`) and neither can take the next
 * change to this carry.
 *
 * What was wrong. A bubble pushes liquid out of the column it stands in, and
 * that one displacement was made twice. The projection gives the flow a
 * source where air arrives and a sink over the whole plate, which is the
 * liquid's level rising to make room; the exclusion then lifted all of the
 * same liquid's dye again and levelled it. The carry between the two moved
 * the dye along the spreading flow at cell centres, where nothing holds a
 * total, so a growing bubble added 0.57% to the plate's dye. The poured
 * liquids and the chemistry had no carry of their own under air at all: a
 * drifting bubble took 0.60% of a poured liquid and 4.5% of a reagent.
 *
 * What it does now. On a step where air pushes the flow, the dye, the poured
 * liquids and the chemistry all cross the cells' faces at the velocities the
 * projection made on those faces, in substeps: whatever leaves one cell
 * enters its neighbour, so a total is kept by construction and not by a
 * balance worked out cell by cell. A cell shared with air hands its amount
 * out per unit of the liquid really standing in it (`airGiveKept`), so what
 * crosses a bubble's edge has the liquid's own concentration. Then the
 * exclusion only tops up: `airLevels` works out from the same faces how much
 * liquid the flow left where, and how much should stand there, and the dye
 * in the difference is what is lifted and levelled (gap.ts).
 *
 * What `npm run bubblecarry` reads of it (the lab, 128 cells, each number
 * the change in a field's plate total against its 0.1% bar): a growing
 * bubble's dye +0.573% before and 0.000% now, a drifting one's poured liquid
 * -0.785% and 0.007%, its chemistry -4.534% and 0.000%.
 *
 * The topping up is a shortcut, said plainly (PLAN 38h-16ap). A flow whose
 * source was exact would leave nothing to level. This one's is clamped
 * (`AIR_RATE_MOST`, forty a second, so a bubble put down whole in one step
 * is pushed out only in part), its sink is spread over every cell and not
 * over the liquid, and on the step the last bubble pops there is no push at
 * all. The levelling does the remainder in the quasi-static limit, for the
 * dye, the poured liquids and the chemistry alike (`runAirExclude`,
 * PLAN 38h-16aq, 38h-16aj), reusing the one `airLevels` pass so none of
 * them stays under the air or leaves a hole when it pops.
 *
 * What failed, so nobody builds it again. The dye's old carry and exclusion
 * given to the liquids and the chemistry (the growing bubble then added
 * 20.6% to a reagent). Four ways of cancelling the double count inside the
 * cell-centred kernel, each of which mended one case and broke another. A
 * donor that divides by the liquid scheduled to stand at that substep and
 * not the liquid really there (the rim of a fresh bubble piled to 1.33 of
 * the pool, bar 1.25).
 *
 * With Oil Bodies on, the dye, the oil's share of it, the liquids and the
 * chemistry cross faces already (`bodyAdvect`, `carryShares`) without
 * `airFlowed`, and `runAirExclude` levels the dye, the poured liquids and
 * the chemistry on `air.prev` and `air.field` afterwards (Oil Bodies keeps
 * its own carry; `oilDye` itself is not levelled here yet).
 */
import { PingPong, bindGroup } from '../kit';
import { AIR_LIFT_GROUPS, CARRY_COURANT, CARRY_SUBSTEPS, R32, VEL } from './constants';
import { AIR_RATE_MOST } from '../wgsl/fluid/pressure';
import { FluidAlcohol } from './alcohol';

export class FluidAirCarry extends FluidAlcohol {
  /**
   * Behind the show: nothing runs them until a bubble is on an old plate.
   * The carry is built twice: `bodyAdvectAirHalf` for a field kept in half
   * floats (the poured liquids always, the dye and the chemistry on an
   * adapter without float32-filterable), whose store rounds at random so
   * the plate-wide rise is not rounded away (wgsl/fluid/airCarry.ts
   * `airHalfStored`), and `bodyAdvectAir` for a 32-bit dye, whose store
   * loses nothing. `pressedFaces` is named again here because the table
   * only builds it for a look that opens with the maze or oil bodies, which
   * a plate with a bubble need not have.
   */
  static airBuilds(dye: GPUTextureFormat): [string, GPUTextureFormat[], boolean][] {
    return [
      // Half-float `airExclude` is also built when dye is 32-bit, for the poured liquids (`liquids0`/`liquids1` are always `VEL`).
      ['airExclude', dye === VEL ? [dye] : [dye, VEL], false], ['airLevels', [R32], false],
      ['airLiftTiles', [dye], false], ['airLiftFold', [dye], false],
      ['bodyAdvectAir', dye === VEL ? [] : [dye], false], ['bodyAdvectAirHalf', [VEL], false],
      ['airGiveKept', [R32], false], ['pressedFaces', [R32], false],
    ];
  }

  /**
   * The old plate's carry with no oil bodies: the dye, the poured liquids
   * and the chemistry by the flow the dye rides. With air on the plate that
   * is pushing the flow, all of them cross the step's kept faces (`carryFlux`);
   * with none, or on a frame before those kernels are built, the plain
   * scheme, which is exact enough where nothing is being displaced.
   */
  protected carryOpen(pass: GPUComputePassEncoder, disp: number, bubbleClear: number, handSubs: number): void {
    this.airFlowed = null;
    if (!!this.air?.any && this.airPush > 0 && bubbleClear > 0.001 && this.carryFlux(pass, disp, bubbleClear, handSubs)) return;
    this.macCormack(pass, this.dye, this.velForced, disp, 'dye');
    this.carryLiquids(pass, 'mac', null, disp);
    if (this.chemLive) this.macCormack(pass, this.ensureChem(), this.velForced, disp, 'dye');
  }

  /**
   * How many substeps the flux carry takes this step. The hand's count
   * (fluid.ts `handSubs`) knows the stirring and the magnets but not the
   * flow a bubble drives, which is fastest on the step it is put down or
   * grows: all the liquid its new cover displaces leaves through its rim.
   * The CPU has the plate's cover and its change, so the rim's speed is
   * the source over the perimeter: a source of `|dC|/dt` (the projection
   * clamps the rate at AIR_RATE_MOST per second, so no more than that
   * times the cover) through a rim of `2 sqrt(pi C)`, in cells per step.
   * Several bubbles make the one disc this assumes too large, so its rim
   * too slow by at most the root of their number; the carry clamps each
   * face's Courant number and stays conservative, and what it then leaves
   * under the air is `airExclude`'s to move.
   */
  private airSubsteps(disp: number, handSubs: number): number {
    const cover = Math.max(this.airCover, this.airCoverPrev);
    if (!(cover > 0)) return handSubs;
    const source = Math.min(Math.abs(this.airCover - this.airCoverPrev) / Math.max(this.lastDt, 1e-4), AIR_RATE_MOST * cover) * this.airPush;
    const cells = source / (2 * Math.sqrt(Math.PI * cover)) * disp * this.N;
    return Math.max(handSubs, Math.min(CARRY_SUBSTEPS, Math.ceil(cells / CARRY_COURANT)));
  }

  /**
   * The carry with air pushing: in substeps, the give kernel on the step's
   * kept faces (wgsl/fluid/airGiveKept.ts), then each field across those
   * faces by `bodyAdvectAir`. False, having written nothing, on a frame
   * where a kernel is still being built; the caller then carries plainly.
   *
   * The args are the thin gap's (wgsl/fluid.ts `airLiquid`): the fraction
   * of the step done before this substep, the room the air takes, the
   * displacement of one substep, how many substeps there are (the give's
   * alone: with the fraction, how many have already crossed), and a one that
   * `pressedFaces` multiplies its pressure term by. The kept faces are made
   * by the first substep's `pressSlot` and reused by the rest: the flow is
   * the step's, only the liquid's share under the air moves on between
   * substeps.
   */
  private carryFlux(pass: GPUComputePassEncoder, disp: number, bubbleClear: number, handSubs: number): boolean {
    const give = this.pipeline('airGiveKept', R32);
    const carryDye = this.fluxPipe(this.dye.format);
    const carryLiq = this.liquidsLive ? this.fluxPipe(VEL) : carryDye;
    const solved = this.donorReady(FluidAirCarry.KEPT_DONOR);
    if (!give || !carryDye || !carryLiq || !solved) return false;
    const subs = this.airSubsteps(disp, handSubs);
    const air = this.airPair();
    this.ensureAirTiles(pass, air);
    const chem = this.chemLive ? this.ensureChem() : null;
    const w = Math.ceil(this.N / 8);
    for (let k = 0; k < subs; k++) {
      const args = this.arg8(`air flux ${subs} @${k}`, k / subs, bubbleClear, subs, 0, 0, disp / subs, 1, 0);
      const kept = this.pressSlot(pass, 'bodyAdvect', this.velForced, args);
      // Null only before pressedFaces is built, so on the first substep or never: nothing is written yet.
      if (!kept) return false;
      const gAt = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'air give kept'), give), args), air[0]);
      gAt.group ??= bindGroup(this.device, give, [this.sim, args, kept, air[2], air[0], air[1], air[3]]);
      pass.setPipeline(give);
      pass.setBindGroup(0, gAt.group);
      pass.dispatchWorkgroups(w, w);
      this.fluxOne(pass, carryDye, this.dye, args, kept, air, w);
      if (this.liquidsLive) {
        this.fluxOne(pass, carryLiq, this.liquids0, args, kept, air, w);
        this.fluxOne(pass, carryLiq, this.liquids1, args, kept, air, w);
      }
      if (chem) this.fluxOne(pass, carryDye, chem, args, kept, air, w);
      this.airFlowed = { kept, subs, disp: disp / subs };
    }
    return true;
  }

  /**
   * What this step's flux carry moved the liquid through, for the levelling
   * that follows it: the kept faces, how many substeps crossed them and one
   * substep's displacement. Null when the carry was another one (a plate
   * with Oil Bodies on, the step a last bubble pops, a kernel still being
   * built), and then the levelling moves the whole of the air's
   * displacement itself. Taken once: a step that never reaches `carryOpen`
   * must not read an earlier step's flow.
   */
  private airFlowed: { kept: GPUBuffer; subs: number; disp: number } | null = null;
  /** Bound for the kept faces when no carry crossed them; never read. */
  private airNoFaces: GPUBuffer | null = null;

  /** The carry for a field of this format: the half float's store rounds at random, the 32-bit one's does not need to. */
  private fluxPipe(format: GPUTextureFormat): GPUComputePipeline | null {
    return this.pipeline(format === VEL ? 'bodyAdvectAirHalf' : 'bodyAdvectAir', format);
  }

  /**
   * One field, one substep, across the kept faces; the group is kept by what
   * it reads and writes. What each cell with air hands on of this field is
   * solved first (airDonor.ts), from the shares the give kernel just wrote:
   * this plate crosses the same several cells of a bubble within a substep
   * as the thin gap does, so it needs the colour followed as far in.
   */
  private fluxOne(pass: GPUComputePassEncoder, pipe: GPUComputePipeline, field: PingPong, args: GPUBuffer, kept: GPUBuffer, air: GPUTexture[], w: number): void {
    this.solveDonor(pass, false, args, air, field.read, 0);
    const at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'air flux'), pipe), args), field.read), air[0]);
    at.group ??= bindGroup(this.device, pipe, [this.sim, args, field.read, this.velForced, field.write, kept, ...this.airOn(air, false)]);
    pass.setPipeline(pipe);
    pass.setBindGroup(0, at.group);
    pass.dispatchWorkgroups(w, w);
    field.swap();
  }

  /**
   * Off the thin gap, what air displaces: `airLevels` once for the plate's
   * liquid share before and after this step, then `airLiftTiles`,
   * `airLiftFold` and `airExclude` for the dye, the poured liquids and the
   * chemistry (gap.ts `airLiftTiles`, PLAN 38h-16aq, 38h-16aj). Half-float
   * fields (`liquids0`/`liquids1` always, and `dye`/`chem` without
   * float32-filterable) pass `A.a.y = 1` so `airExclude` rounds stochastically
   * instead of dropping the plate-wide rise to zero.
   */
  protected runAirExclude(pass: GPUComputePassEncoder, bubbleClear: number): void {
    const air = this.air;
    if (!air) return;
    const dye = this.dye.read;
    const sum = this.pipeline('airLiftTiles', dye.format);
    const fold = this.pipeline('airLiftFold', dye.format);
    const excDye = this.pipeline('airExclude', dye.format);
    const excLiq = this.liquidsLive ? this.pipeline('airExclude', VEL) : null;
    const levels = this.pipeline('airLevels', R32);
    // Keep dye, poured liquids and chemistry in step: skipping only the liquids would leave them under the air for airGiveKept to sweep against the rim.
    if (!sum || !fold || !excDye || !levels || (this.liquidsLive && !excLiq)) return;
    const buf = this.airLiftBuf ??= this.disposer.track(this.device.createBuffer({
      label: 'air lift', size: (AIR_LIFT_GROUPS * 5 + 3) * 16, usage: GPUBufferUsage.STORAGE,
    }));
    const wet = this.airWet ??= this.disposer.track(this.device.createBuffer({
      label: 'air levels', size: this.N * this.N * 8, usage: GPUBufferUsage.STORAGE,
    }));
    const flowed = this.airFlowed;
    this.airFlowed = null;
    const kept = flowed?.kept ?? (this.airNoFaces ??= this.disposer.track(this.device.createBuffer({
      label: 'air no faces', size: 16, usage: GPUBufferUsage.STORAGE,
    })));
    // How far the projection's plate-wide sink raised the level this step, as a factor on a cell's liquid.
    const level = flowed ? (1 - bubbleClear * this.airCoverPrev) / Math.max(1 - bubbleClear * this.airCover, 1e-3) : 1;
    const args = this.arg8('air clear', bubbleClear, dye.format === VEL ? 1 : 0, 0, 0, flowed?.subs ?? 0, flowed?.disp ?? 0, level, 0);
    const count = this.arg('air lift fold', [AIR_LIFT_GROUPS, 0, 0, 0]);
    const w = Math.ceil(this.N / 8);
    const lAt = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, levels), args), air.field), kept);
    lAt.group ??= bindGroup(this.device, levels, [this.sim, args, kept, air.field, air.prev, wet]);
    pass.setPipeline(levels);
    pass.setBindGroup(0, lAt.group);
    pass.dispatchWorkgroups(w, w);
    this.excludeField(pass, this.dye, sum, fold, excDye, args, count, wet, buf, w);
    if (this.liquidsLive) {
      const liqArgs = dye.format === VEL
        ? args
        : this.arg8('air clear half', bubbleClear, 1, 0, 0, flowed?.subs ?? 0, flowed?.disp ?? 0, level, 0);
      this.excludeField(pass, this.liquids0, sum, fold, excLiq!, liqArgs, count, wet, buf, w);
      this.excludeField(pass, this.liquids1, sum, fold, excLiq!, liqArgs, count, wet, buf, w);
    }
    if (this.chemLive) this.excludeField(pass, this.ensureChem(), sum, fold, excDye, args, count, wet, buf, w);
  }

  /** Sum, fold and apply `airExclude` for one carried field using this step's `airLevels` buffer. */
  private excludeField(
    pass: GPUComputePassEncoder, field: PingPong,
    sum: GPUComputePipeline, fold: GPUComputePipeline, exc: GPUComputePipeline,
    args: GPUBuffer, count: GPUBuffer, wet: GPUBuffer, buf: GPUBuffer, w: number,
  ): void {
    const tex = field.read;
    const sAt = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, sum), args), tex);
    sAt.group ??= bindGroup(this.device, sum, [this.sim, args, tex, wet, buf]);
    pass.setPipeline(sum);
    pass.setBindGroup(0, sAt.group);
    pass.dispatchWorkgroups(AIR_LIFT_GROUPS);
    const fAt = this.groupAt(this.groupAt(this.groupRoot, fold), count);
    fAt.group ??= bindGroup(this.device, fold, [this.sim, count, buf]);
    pass.setPipeline(fold);
    pass.setBindGroup(0, fAt.group);
    pass.dispatchWorkgroups(1);
    const eAt = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, exc), args), tex);
    eAt.group ??= bindGroup(this.device, exc, [this.sim, args, tex, wet, field.write, buf]);
    pass.setPipeline(exc);
    pass.setBindGroup(0, eAt.group);
    pass.dispatchWorkgroups(w, w);
    field.swap();
  }
}
