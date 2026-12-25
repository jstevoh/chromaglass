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
import { AIR_LIFT_GROUPS, VEL } from './constants';
import { FluidAlcohol } from './alcohol';

export class FluidAirCarry extends FluidAlcohol {
  /** Behind the show: nothing runs them until a bubble is on an old plate. */
  static airBuilds(dye: GPUTextureFormat): [string, GPUTextureFormat[], boolean][] {
    return [
      ['airExclude', [dye], false],
      ['airLiftTiles', [dye], false], ['airLiftFold', [dye], false],
      ['macCormackAir', [dye], false],
    ];
  }

  /**
   * The old plate's carry with no oil bodies: the dye, the poured liquids
   * and the chemistry by the flow the dye rides. With air on the plate that
   * is pushing the flow the dye goes by `macCormackAir`; everything else,
   * and the dye with no air, by the plain kernel (the header says why the
   * liquids and the chemistry were not moved over).
   */
  protected carryOpen(pass: GPUComputePassEncoder, disp: number, bubbleClear: number): void {
    if (!!this.air?.any && this.airPush > 0 && bubbleClear > 0.001) this.carryAir(pass, this.dye, disp);
    else this.macCormack(pass, this.dye, this.velForced, disp, 'dye');
    this.carryLiquids(pass, 'mac', null, disp);
    if (this.chemLive) this.macCormack(pass, this.ensureChem(), this.velForced, disp, 'dye');
  }

  /** One field by `macCormackAir` (wgsl/fluid/macCormackAir.ts): the plain scheme's two passes, then the third per unit of liquid. */
  private carryAir(pass: GPUComputePassEncoder, field: PingPong, disp: number): void {
    const air = this.air!;
    const phi0 = field.read;
    this.run(pass, 'advect', this.scratchA, [phi0, this.velForced, this.sampler], this.arg('advect forward', [disp, 0, 0, 0]));
    this.run(pass, 'advect', this.scratchB, [this.scratchA, this.velForced, this.sampler], this.arg('advect back', [-disp, 0, 0, 0]));
    const invDt = 1 / Math.max(this.lastDt, 1e-4);
    // Pass 0 for the CPU cover-rate mean: pressure.ts clamps after subtracting
    // it, which left a non-zero offset everywhere outside the bubble when
    // a fresh pocket clamped at 40; divCentre already zeroed that mean in vel.
    const last = this.arg('advect dye air', [disp, 1, 0, 0, this.airPush, invDt, 0, 0]);
    this.run(pass, 'macCormackAir', field.write, [phi0, this.scratchA, this.scratchB, this.velForced, this.sampler, air.field, air.prev], last);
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
    if (!sum || !fold || !exc) return;
    const buf = this.airLiftBuf ??= this.disposer.track(this.device.createBuffer({
      label: 'air lift', size: (AIR_LIFT_GROUPS * 5 + 3) * 16, usage: GPUBufferUsage.STORAGE,
    }));
    const args = this.arg('air clear', [bubbleClear, dye.format === VEL ? 1 : 0, 0, 0]);
    const count = this.arg('air lift fold', [AIR_LIFT_GROUPS, 0, 0, 0]);
    const sAt = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, sum), args), dye), air.field);
    sAt.group ??= bindGroup(this.device, sum, [this.sim, args, dye, air.field, air.prev, buf]);
    pass.setPipeline(sum);
    pass.setBindGroup(0, sAt.group);
    pass.dispatchWorkgroups(AIR_LIFT_GROUPS);
    const fAt = this.groupAt(this.groupAt(this.groupRoot, fold), count);
    fAt.group ??= bindGroup(this.device, fold, [this.sim, count, buf]);
    pass.setPipeline(fold);
    pass.setBindGroup(0, fAt.group);
    pass.dispatchWorkgroups(1);
    const eAt = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, exc), args), dye), air.field);
    eAt.group ??= bindGroup(this.device, exc, [this.sim, args, dye, air.field, air.prev, this.dye.write, buf]);
    const w = Math.ceil(this.N / 8);
    pass.setPipeline(exc);
    pass.setBindGroup(0, eAt.group);
    pass.dispatchWorkgroups(w, w);
    this.dye.swap();
  }
}
