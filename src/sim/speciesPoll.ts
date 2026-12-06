/**
 * Polling the GPU's species field once a second (`speciesShare` and
 * `speciesSnapshot`, sharing one `RimRead`) and handing the latest snapshot
 * to the plate's `BubbleField` on a thin gap (PLAN 33f, 19ai-10).
 *
 * Extracted from `fluidSimulation.ts` (`readPouredShare`) and
 * `LiquidVisualizer.tsx` (the bubble step block) so neither >100 KB file
 * grows.
 */

import type { PlateSolver } from '../gpu/solverTypes';
import { WebGPUFluid } from '../gpu/fluid';
import { trackLanding } from '../gpu/kit';
import { MAX_BUBBLES, type BubbleField } from '../lib/bubbles';
import type { PouredLiquid, SpeciesSnapshot } from '../lib/bubbleLiquid';
import type { LiquidPhase } from '../lib/liquidPhase';
import { DISH_GAP_METRES } from '../lib/turntable';
import type { VisualizerSettings } from '../types';
import { GRID_SCALE, GRID_SIZE, particleFlowScale } from './constants';
import type { FluidSimulation } from './fluidSimulation';
import { bubbleSqueeze } from './pressLay';

export interface SolverSpeciesSnap extends SpeciesSnapshot {
  poured: PouredLiquid;
}

export class SpeciesPoller {
  private steps = 0;
  private reading = false;
  private clears = 0;
  private snap: SolverSpeciesSnap | null = null;

  /**
   * The snapshot the last read brought back, without polling. The bubbles take
   * it from here rather than calling `poll` themselves: the solver's step
   * already polls once a step, and a second caller in the frame advanced the
   * same 60-step counter twice, so the "once a second" read ran twice as often
   * (and a caller passing its own thin-gap test could null what the step's
   * caller had just read). One owner of the counter, any number of readers.
   */
  get latest(): SolverSpeciesSnap | null { return this.snap; }

  /**
   * Drop any cached snapshot and ignore any read started before this clear,
   * and let the next poll start its own read rather than wait for that one.
   * A read still in flight from the live show held `reading` until the GPU
   * finished it, so a render's first poll ran on whichever step that was
   * (PLAN 19ak-35b); its answer is thrown away (`clears`), so nothing is lost
   * by not waiting for it.
   */
  clear(): void {
    this.clears++;
    this.steps = 0;
    this.snap = null;
    this.reading = false;
  }

  /**
   * Poll `speciesShare` and `speciesSnapshot` together once every 60 steps on
   * a thin gap (one shared GPU read in `RimRead`), updating `liquid.gpuShare`
   * and returning the latest snapshot (or `null` off a thin gap or after a
   * clear).
   */
  poll(thinGap: boolean, g: PlateSolver | null, liquid: LiquidPhase): SolverSpeciesSnap | null {
    if (!thinGap || !g?.speciesShare || !g?.speciesSnapshot) {
      liquid.gpuShare = null;
      this.snap = null;
      return null;
    }
    if (!this.reading && ++this.steps >= 60) {
      this.steps = 0;
      this.reading = true;
      const c = this.clears;
      /*
        A render waits for this as it waits for the rings' readbacks (gpu/kit.ts
        trackLanding), the whole chain and not the GPU copy alone, so the share
        and the snapshot are handed over before the frame settles and the next
        frame's steps all see them. Untracked, two renders of one seed took
        the answer on different steps, and from there were two films: since
        a look's own pours lay their liquids on a render's new solver (#1234),
        every render has a species field and so a read (PLAN 19ak-35b). Live,
        nothing is tracked and this lands when it lands, as it always has.
      */
      trackLanding(Promise.all([g.speciesShare(), g.speciesSnapshot()])
        .then(([share, snap]) => {
          if (c !== this.clears) return;
          liquid.gpuShare = share;
          this.snap = snap;
        }, () => { /* a lost device: the next read tries again */ })
        .finally(() => { if (c === this.clears) this.reading = false; }));
    }
    return this.snap;
  }
}

/**
 * Active velocity field and scale handed to `samplePlateVelocity` during a
 * synchronous `stepPlateBubbles` call, so no closure or tuple is allocated
 * per step or per sample (PLAN 46j).
 */
let sampleVx: Float32Array | undefined;
let sampleVy: Float32Array | undefined;
let sampleQk = 0;

function samplePlateVelocity(bx: number, by: number, out: [number, number]): void {
  if (!sampleVx || !sampleVy) { out[0] = 0; out[1] = 0; return; }
  const ix = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(bx)));
  const iy = Math.max(0, Math.min(GRID_SIZE - 1, Math.round(by)));
  const idx = ix + iy * GRID_SIZE;
  out[0] = sampleVx[idx] * sampleQk;
  out[1] = sampleVy[idx] * sampleQk;
}

/**
 * Step the plate's `BubbleField` for one simulation step, handing it the
 * species snapshot on a thin gap (and `null` otherwise), then applying each
 * bubble's footprint squeeze and pop collapse to the lead layer.
 */
export function stepPlateBubbles(
  bubbles: BubbleField,
  lead: FluidSimulation | undefined,
  currentSettings: VisualizerSettings,
  simStepS: number,
  tiltX: number,
  tiltY: number,
): void {
  bubbles.gapMetres = lead?.gpu?.coverMetres ?? DISH_GAP_METRES;
  bubbles.liquid(currentSettings);
  const thinGap = (currentSettings.thinGap ?? 1) > 0 && !!lead?.thinGap;
  const snap = thinGap && lead ? lead.speciesPoll.latest : null;
  bubbles.species(snap, snap ? snap.poured : null);
  sampleVx = lead?.readVx;
  sampleVy = lead?.readVy;
  sampleQk = particleFlowScale(lead, currentSettings);
  try {
    bubbles.step(simStepS, samplePlateVelocity, tiltX, tiltY);
  } finally {
    sampleVx = undefined;
    sampleVy = undefined;
  }
  // A bubble is air between the plates: the dye cannot sit under
  // it. A standing squeeze on each footprint keeps pumping the
  // dye out to the rim, so the field flows round the bubbles
  // instead of sliding underneath them as if they were painted on.
  // The bubble's press, not the hand's (lib/squish.ts Presser): a held Blow's straw bubble is one, and `npm run tools` counts the hand's alone.
  // Held every step, so laid as this step's share of a rate (bubbleSqueeze, PLAN 18a-5).
  if (lead) {
    const squeeze = bubbleSqueeze(simStepS);
    const bs = bubbles.bubbles;
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i];
      if (b.r < 1.2) continue;
      const bx = Math.round(b.x), by = Math.round(b.y);
      if (bx > 2 && by > 2 && bx < GRID_SIZE - 3 && by < GRID_SIZE - 3) lead.applySquish(bx, by, Math.max(1, b.r * 0.85 / GRID_SCALE), squeeze, 0, false, 'press', 'bubble');
    }
  }
  /*
    A pop used to push the liquid in as well (`popBubble`): an inward kick
    over the pocket's disc plus a swirl whose sign came from the parity of
    its cell, "an annular vortex ring". Between two glasses neither is
    there. The pocket's air going is a sink with no curl, and the liquid
    closes in because the squeeze each pocket holds on its footprint (the
    loop above) stops and the gap the solver sees opens back up to the
    liquid; the thin gap's own pressure then fills the hole. A swirl that
    turns one way or the other by which cell the pop fell in is no flow a
    pop makes (PLAN 15g-17). The pop events stay on `bubbles.events` for
    the checks that count them; nothing turns them into velocity.
  */
}

/**
 * Push the lead plate's stepped bubble list to `WebGPUAir` once per solver step
 * (rather than once per frame) so multi-step frames spread bubble rate evenly,
 * doing nothing when there are no bubbles and no air field allocated (H2c-8).
 */
export function syncBubblesGpu(lead: FluidSimulation | undefined, bubbles: BubbleField): void {
  const gpu = lead?.gpu;
  if (!(gpu instanceof WebGPUFluid)) return;
  if (bubbles.bubbles.length <= 0 && !gpu.airLive) return;
  const live = Math.min(bubbles.pack(), MAX_BUBBLES);
  gpu.setBubbles(bubbles.packed, live, 0.25, bubbles.packedFinger);
}
