/**
 * The old plate's carry on a step with air on it (Thin Gap off, bubbles on),
 * and the stage after it that takes the dye to the air as it now stands
 * (PLAN 38h-16w; what is still wrong with both is 38h-16z, 38h-16ab and
 * 38h-16ag, below).
 *
 * A layer of its own between `FluidAlcohol` and `WebGPUFluid`, as
 * `FluidFilmCarry` is, because `gpu/fluid.ts` and `fluid/passes.ts` are both
 * held at their ceilings (`npm run sizes`) and neither can take the next
 * change to this carry. This is a move and nothing more: the carry's lines
 * left the step, and `runAirExclude` and `macCormack`'s air branch left
 * passes.ts, to come here as they were, so both files shrank and the plate
 * steps exactly as before (`npm run bubblecarry` prints the same lines, to
 * the thousandth of a per cent, on main's two files and on these).
 *
 * What the code here does. The dye is stored as an amount in a cell: the
 * dye per unit of liquid times the liquid's share of the cell, which air
 * lowers. `macCormackAir` carries the first and multiplies by the second,
 * and applies the flow's divergence nowhere within two cells of where the
 * air's share changed this step; `airExclude` then lifts what the air now
 * stands on and levels it over the wet plate. The poured liquids and the
 * chemistry stay on the plain kernel and never meet the exclusion.
 *
 * What was measured, and why none of it was changed here (`npm run
 * bubblecarry`, the lab, 128 cells, a pool of dye, of one poured liquid and
 * of reagent; each number is the change in the field's plate total, against
 * the 0.1% the dye's drift is held to in `npm run bubbleair`).
 *
 *   A bubble 0.04 of the plate across drifting 0.2 of it in sixty steps,
 *   from after its put-down: the dye -0.019%; the poured liquid -0.60%; the
 *   chemistry -0.38%, -4.28% and -0.43%. With no bubble every one of them
 *   keeps its total to 0.003%.
 *
 *   A bubble growing from 0.005 to 0.05 across in sixty steps where it
 *   stands: the dye +0.57%; the poured liquid -0.40%; the chemistry -0.34%,
 *   -0.13% and -0.18%.
 *
 *   A bubble 0.05 across put down, standing and popped: the dye +0.055% on
 *   the step it is put down (38h-16aa) and nothing after; the poured liquid
 *   +0.006%; the chemistry within 0.04%.
 *
 * 38h-16z asked for the poured liquids and the chemistry to take the dye's
 * carry and exclusion, and that was built and measured. It mends the drift
 * (the poured liquid to -0.018% after its put-down, the chemistry to within
 * 0.04%) and makes the rest worse: the put-down adds 0.13% to 0.23% to the
 * poured liquid and 2.0% to the chemistry's second channel, and the growing
 * bubble adds 1.43% and 20.6%. Their edges are steeper than the dye's, and
 * the fault below grows with the step across a bubble's edge. So it did not
 * ship, and they stay as they were until the carry underneath is right.
 * (These and the four trials below were read one merge earlier, before the
 * air field took each pocket's own volume, when main's own lines read
 * +0.50% for the growing dye and -0.53% for the drifting liquid.)
 *
 * The fault under all of it (38h-16ag). The projection gives the flow a
 * source where air arrives and a sink, spread over the whole plate, that is
 * the liquid's level rising to make room. Both are the air's displacement.
 * The exclusion is that same displacement done exactly: it lifts the dye
 * off the cells the air took and levels it. The carry must then add
 * nothing of its own for the air's divergence. Holding the divergence term
 * near the bubble does that for the term, but carrying the dye per unit of
 * liquid along a flow that spreads still copies what the source cells held
 * outwards, a cell's worth for every cell's worth of liquid the air pushed.
 * A drifting bubble has a source ahead and a sink behind and the two nearly
 * cancel, which is why the drift reads well; a growing one has only the
 * source, so the dye is counted once by the carry and again by the lift.
 *
 * Four ways to take the double count out inside this kernel were tried and
 * each fails one case by more than it mends another: the whole divergence
 * with the source as a flux term (drift -0.155%), the same with the liquid
 * share's own divergence taken off (-0.067%, put-down -0.075%), the hold
 * with the air's own clamped source taken at the cell (drift +0.186%), and
 * the hold with the plate-wide sink given back (growth +0.41%, put-down
 * -0.255%). The amount steps by its whole size across one cell exactly
 * where the divergence sits, and the projection's clamps (the source at
 * forty a second, the kernel's own half an e-fold) break any balance worked
 * out cell by cell. What keeps a total by construction is a carry that
 * moves amounts across faces with the flow the projection made on those
 * faces, as the thin gap's does; the old plate's projection is at cell
 * centres. That is 38h-16ab's second reading and it is the size of its own
 * piece of work.
 *
 * Not here: the old plate with Oil Bodies on. There the dye, the oil's
 * share of it, the liquids and the chemistry cross faces (`bodyAdvect`,
 * `carryShares`), and only the dye meets `airExclude` afterwards.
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
      ['airExclude', [dye], false], ['airLevels', [R32], false],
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
   * alone: with the fraction, how many have already crossed), and a one that `pressedFaces` multiplies
   * its pressure term by. The kept faces are made by the first substep's
   * `pressSlot` and reused by the rest: the flow is the step's, only the
   * liquid's share under the air moves on between substeps.
   */
  private carryFlux(pass: GPUComputePassEncoder, disp: number, bubbleClear: number, handSubs: number): boolean {
    const give = this.pipeline('airGiveKept', R32);
    const carryDye = this.fluxPipe(this.dye.format);
    const carryLiq = this.liquidsLive ? this.fluxPipe(VEL) : carryDye;
    if (!give || !carryDye || !carryLiq) return false;
    const subs = this.airSubsteps(disp, handSubs);
    const air = this.airPair();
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

  /** One field, one substep, across the kept faces; the group is kept by what it reads and writes. */
  private fluxOne(pass: GPUComputePassEncoder, pipe: GPUComputePipeline, field: PingPong, args: GPUBuffer, kept: GPUBuffer, air: GPUTexture[], w: number): void {
    const at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, 'air flux'), pipe), args), field.read), air[0]);
    at.group ??= bindGroup(this.device, pipe, [this.sim, args, field.read, this.velForced, field.write, kept, air[0], air[1], air[2], air[3]]);
    pass.setPipeline(pipe);
    pass.setBindGroup(0, at.group);
    pass.dispatchWorkgroups(w, w);
    field.swap();
  }

  /** Off the thin gap, the dye air displaces: summed over the plate, then put back (gap.ts `airLiftTiles`). */
  protected runAirExclude(pass: GPUComputePassEncoder, bubbleClear: number): void {
    const air = this.air;
    if (!air) return;
    const dye = this.dye.read;
    const sum = this.pipeline('airLiftTiles', dye.format);
    const fold = this.pipeline('airLiftFold', dye.format);
    const exc = this.pipeline('airExclude', dye.format);
    const levels = this.pipeline('airLevels', R32);
    if (!sum || !fold || !exc || !levels) return;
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
    const sAt = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, sum), args), dye);
    sAt.group ??= bindGroup(this.device, sum, [this.sim, args, dye, wet, buf]);
    pass.setPipeline(sum);
    pass.setBindGroup(0, sAt.group);
    pass.dispatchWorkgroups(AIR_LIFT_GROUPS);
    const fAt = this.groupAt(this.groupAt(this.groupRoot, fold), count);
    fAt.group ??= bindGroup(this.device, fold, [this.sim, count, buf]);
    pass.setPipeline(fold);
    pass.setBindGroup(0, fAt.group);
    pass.dispatchWorkgroups(1);
    const eAt = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, exc), args), dye);
    eAt.group ??= bindGroup(this.device, exc, [this.sim, args, dye, wet, this.dye.write, buf]);
    pass.setPipeline(exc);
    pass.setBindGroup(0, eAt.group);
    pass.dispatchWorkgroups(w, w);
    this.dye.swap();
  }
}
