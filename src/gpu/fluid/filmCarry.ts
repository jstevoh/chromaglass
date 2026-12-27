/**
 * The clear film carried by the flow in the substeps the colour's carry
 * planned (PLAN 19ak-43f, wgsl/film.ts `filmAdvectPlan`).
 *
 * A layer of its own between `FluidFilmArms` and `WebGPUFluid`, as `FluidWet` is,
 * so `gpu/fluid.ts` stays under its 100 KB ceiling (`npm run sizes`).
 *
 * Why planned: the film rode two fixed substeps, each clamped at 0.45 of a
 * cell, on the reasoning that the film's grid is a third of the dye's. On the
 * grids the looks run on it is the dye's own, and since 38s (#1197) the flow
 * under a film runs at the plate's speed (the film drags as mineral oil over
 * the plate's carrier, about twice its viscosity, not fifty times water's),
 * so a kick asked more than two clamped substeps carry and the film fell
 * behind its flow (`npm run lace` 2: a bump on a 0.8 film went 0.60 of the
 * dye's way, where the wave on the film goes 0.96). The colour's plan
 * (carryPlan) already holds every face of the solver's grid under Courant
 * 0.4 (on the flow less the glass's drift: see carryFilm for a drifting
 * glass), and the film's grid is never finer, so its substeps hold the film's
 * faces there too: the first substep as always, the rest in the plan's
 * indirect pairs, so a step that needs one runs no more workgroups.
 */
import { PingPong, bindGroup } from '../kit';
import { FILM_CARRY, RGBA32 } from './constants';
import { FluidFilmArms } from './filmArms';

export class FluidFilmCarry extends FluidFilmArms {
  /**
   * Carry the film `f` (of `n` cells across) by the step's forced velocity:
   * `cells` is the whole step's displacement times the film's grid
   * (velocity × cells = cells moved). The film ends swapped once (planned:
   * the first substep and whole pairs), or once a substep unplanned.
   */
  protected carryFilm(pass: GPUComputePassEncoder, f: PingPong, cells: number, n: number): void {
    /*
      The plan's Courant number is read on the flow the colour rides, which
      under a drifting glass (Glass Smear, a sliding cover: \`riding\`) has the
      glass's drift taken out and given back as whole-cell shifts the film
      never gets. So while the glass drifts the film counts its own: enough
      substeps for the drift's cells on its grid at the plan's 0.4 a
      substep, and never fewer than FILM_CARRY.
    */
    const pipe = this.thinLive && !this.riding && this.carrySub && this.carryInd ? this.pipeline('filmAdvectPlan', RGBA32) : null;
    if (!pipe) {
      const drift = Math.max(Math.abs(this.glassCells[0]), Math.abs(this.glassCells[1])) * n / this.N;
      const subs = this.riding ? Math.max(FILM_CARRY, Math.ceil(drift / 0.4) + 1) : FILM_CARRY;
      const carry = this.arg(subs === FILM_CARRY ? 'film carry' : this.nameOf('film carry ', subs), [cells / subs, 0, 0, 0]);
      for (let k = 0; k < subs; k++) {
        this.run(pass, 'filmAdvect', f.write, [f.read, this.velForced], carry, n);
        f.swap();
      }
      return;
    }
    const args = this.arg('film carry plan', [cells, 0, 0, 0]);
    const group = (src: GPUTexture, dst: GPUTexture) => {
      const at = this.groupAt(this.groupAt(this.groupAt(this.groupAt(this.groupRoot, pipe), args), src), dst);
      at.group ??= bindGroup(this.device, pipe, [this.sim, args, src, this.velForced, dst, this.carrySub!]);
      return at.group;
    };
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group(f.read, f.write));
    const w = Math.ceil(n / 8);
    pass.dispatchWorkgroups(w, w);
    f.swap();
    const there = group(f.read, f.write), back = group(f.write, f.read);
    // The plan's pairs are sized for the solver's grid; the film's is never larger, and its kernel skips cells past its own.
    for (let k = 0; k < this.pairsNow; k++) {
      pass.setBindGroup(0, there);
      pass.dispatchWorkgroupsIndirect(this.carryInd!, 12 * k);
      pass.setBindGroup(0, back);
      pass.dispatchWorkgroupsIndirect(this.carryInd!, 12 * k);
    }
  }
}
