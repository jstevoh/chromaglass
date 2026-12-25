/**
 * The solver on WebGPU (docs/webgpu-plan.md, P2): the same scheme as
 * `lib/gpuFluid.ts`, as compute passes over storage textures.
 *
 * It keeps that class's shape — `applyDeltas`, `step`, `readbackAsync`,
 * `drainStep`, `clear` — so the CPU side above it does not know which engine
 * is under it, and so `npm run parity` can run one step through both and
 * compare the fields.
 *
 * What is the same: the physics, pass for pass (see `wgsl/fluid.ts`), the
 * logical 192² grid the CPU writes and reads, and the order of a step.
 *
 * What is different:
 * - Compute dispatches, so a step is one command buffer rather than 88 draws.
 * - The fields WebGL held as 16-bit floats and WebGPU cannot store to
 *   (pressure, divergence, the plate gap) are 32-bit here. That is more
 *   precision, not less.
 * - The deltas are full-resolution fields. The CPU can still fill them from
 *   its 192² arrays (`applyDeltas`, which upsamples on the way in), but a
 *   pour is better given as splats (`applySplats`), which are laid down at
 *   the plate's own resolution and never cross the bus.
 *
 * Where it is (PLAN 19ai-7). This was one class of 290 KB, and a session that changed one pass
 * read all of it. Its members are split by what they do into a chain of classes, each
 * extending the one below, with `WebGPUFluid` at the top, unchanged to every caller:
 *
 *   fluid/constants.ts  the constants, the shapes handed out, the physics helpers
 *   fluid/core.ts       FluidCore: every field, the constructor, `clear` and its helpers
 *   fluid/fields.ts     FluidFields: the fields a look makes on first use, the getters
 *   fluid/passes.ts     FluidPasses: the passes a step runs (projection, thin gap, carries)
 *   fluid/inputs.ts     FluidInputs: deltas, splats, pours, chemistry, hand-over
 *   fluid/reads.ts      FluidReads: readbacks, the stats, the checks' reads
 *   fluid/cover.ts      FluidCover: the cover glass on its liquid, the gap's shape (38r-5)
 *   gpu/fluid.ts        WebGPUFluid: `step`, the pipelines built ahead and the statics
 *
 * The members were moved, not written again; one another file reaches is `protected` where
 * it was `private`.
 */

import { PingPong, PipelineCache, bindGroup, type Prep } from './kit';
import { startLaterPrepare } from './prepare';
import type { Opening } from './opening';
import { kernel } from './wgsl/fluid';
import { MAGNET_RADIUS } from './wgsl/magnetDisc';
import { splatKernel } from './wgsl/splat';
import { STATS_KERNELS } from './wgsl/stats';
import type { GpuStepParams } from './solverTypes';
import { stepDisplacement } from '../lib/detailFlow';
import { hypot } from '../lib/hypot.ts';
import { WebGPUAir } from './air';
import { StandingFilm, filmBuilds } from './standing';
import { COIL_TESLA, mazeAlphaScale, mazeFelt } from './fluid/mazeBond';
import { holdApartPull, HOLD_APART_CELLS, AIR_CAPACITY, AIR_DISP_LEAST, THIN_GAP_THICKNESS, FERRO_NU, THIN_GAP_KERNELS, THIN_GAP_LATER_KERNELS, CARRY_COURANT, PHASE_RELAX, PHASE_COMPRESS, oilTensionOf, OIL_CELLS, SEALED_TENSION, SEALED_CELLS, DYE_WEIGHT, HEAT_LIFT, heatSlots, LAMP_HEAT, lampCoolOf, CONFINE, FILM_MU, FILM_MAX, FILM_RATE, FILM_DT, FILM_SUBSTEPS, FILM_HP, MAZE_FINEST, MAZE_GAIN, MAZE_UNIFORM, SPIKE_PULL, SPIKE_FLOW, HAND_SCREEN, BZ_GRID, BZ_PER_SECOND, LIES_GRID, VISC_ITERS, GRID_DAMP, MAX_SPEED, REST_GAP, REST_GAP_METRES, GAP_METRES, D_MOLECULAR, NU_REF, dripOf, dripWeightOf, AIR_SHEAR, ROCK_FALL, LIFT_SWEEPS, LIFT_KERNELS, SEAL_KERNEL_NAMES, OIL_LIFT, LIQUID_FALL, OIL_EXPAND, oilRhoOf, oilLightnessOf, DYE_LAYER, LIQUID_DENSITY, thinGapViscosity, oilBodyLn, MAGNET_GAIN, MAGNET_CAP, MAGNET_CELLS, DISPLACE_PUSH, BODY_EVEN, BODY_HAND, bodyInside, BODY_PASSES, BODY_DRIFT, BODY_REACH_BLURS, DISPLACE_INSIDE, DISPLACE_ITERS, PHASE_SUBSTEPS, GRAIN_PERIOD, VEL, R32, RG32, RGBA32 } from './fluid/constants';
import { airEdgeBuilds } from './fluid/cover';
import { TAKE_OVER_KEYS, moveWay } from './fluid/move';
import { FluidWet } from './fluid/wet';
import { FluidFilmDrain } from './fluid/filmDrain';
import { FluidAlcohol } from './fluid/alcohol';
import { phaseCHPlan, phaseCapillaryPull, phaseMazeField, phaseSharpForHand, phaseTiltDrive, phaseWellOf, planStandingPatches, magnetStepPlan, writeExtraMagnets } from './fluid/phase';
import { heatViscPlan, mixForceArgs } from './fluid/heat';
import { bottleAt, bottleMost } from './fluid/bottle';
import { soapPlan, soapStrength } from './fluid/soap';
import { CAP_BUILDS, disperseBuilds, HEAT_BUILDS, thinWaits } from './fluid/behind';
import { slumpBuilds, slumpPlan } from './fluid/slump';
import { list0, list1, list2, list3, list4, list5, list6, list7, list8, dsts3, nums4, visc4, ZERO } from './fluid/lists';
import { OPEN_RIM } from '../lib/turntable';

// What this file exported before its constants moved (PLAN 19ai-7); importers still import them from here.
export { THIN_GAP_THICKNESS, FERRO_NU, CARRY_COURANT, CARRY_SUBSTEPS, CARRY_GRID, CARRY_RATE, FILM_GRID, FILM_MAX, FILM_RATE, PLATE_METRES, REST_GAP, REST_GAP_METRES, GAP_METRES, STEFAN_FILM, NU_REF, ROCK_FALL, OIL_LIFT, DYE_LAYER, LIQUID_DENSITY, thinGapViscosity, thinGapDragSeconds, MAGNET_GAIN, MAGNET_CAP, MAGNET_CELLS, DISPLACE_PUSH, BODY_EVEN, BODY_HAND, DISPLACE_INSIDE } from './fluid/constants';
export type { FieldStats } from './fluid/constants';

export class WebGPUFluid extends FluidAlcohol {
  /**
   * For `npm run swirlcost` (PLAN 22k): the same plate with the swirl held
   * off, to read what it costs, and how many steps ran it of how many were
   * taken. Never set by the app. On the class, so a solver the ladder builds
   * mid-measurement is held off too.
   */
  static swirlHeldOff = false;
  /** The step's soap and heat diffusion numbers (`soapPlan`, `heatViscPlan`), kept so a frame makes none. */
  private readonly soapNums = new Float64Array(8);
  /** The step's ferrofluid Cahn-Hilliard, tilt and magnet speed numbers, kept so a frame makes none. */
  private readonly phaseNums = new Float64Array(8);
  /** And the oil's (mixCHPlan, PLAN 53-3). */
  private readonly mixNums = new Float64Array(3);
  private readonly heatNums = new Float64Array(2);

  /**
   * The kernels a step runs, on any look a show can open on, built before
   * the show opens (`gpu/prepare.ts`) in the formats this device's solver
   * will ask for.
   *
   * A list, and so a thing that can fall behind the step. It was taken from
   * what the show actually built: every `computePipeline` call a show at
   * `?gpu=mid&look=classic` made in its first twenty seconds (thirty-seven
   * here, forty-four with the plate, the probe and the air), and then the
   * ones each of the other thirty-seven looks added in its first steps:
   * vorticity for galaxy, the dye's own diffusion for eleven of them, the
   * mix for soap-film, the reaction for chemical-clock, the second phase and
   * the gel for others. The show opens on a
   * look picked at random (`OPENING_LOOK`), so a list for one look left the
   * freeze in place for the nights that opened on another. `npm run startup`
   * holds it to all of them: it fails when an opening, or a change to any
   * look, builds a pipeline on a frame.
   *
   * Past what the looks were seen to ask for, the rest of what a step can
   * run is here too (below), so a setting turned up mid-set does not
   * compile on the frame either.
   *
   * `dye` is the dye's own format, which is a half float on a GPU that cannot
   * filter a full one; the scratch textures the advection writes are the
   * dye's format too, and so is one pass of the velocity's advection.
   */
  static prepare(device: GPUDevice, opts: { float32Filterable: boolean }, open: Opening): Prep[] {
    const cache = PipelineCache.for(device, 'fluid');
    const dye: GPUTextureFormat = opts.float32Filterable ? RGBA32 : VEL;
    /*
      Each with whether the show waits for it (`gpu/opening.ts`): true for
      what every look's first steps ask for, the part of the look that uses
      it, or false for what is built behind the show once it is up. What
      an opening asks for was read off every look's opening;
      `npm run startup` reads them again each run.
    */
    const byFormat: [string, GPUTextureFormat[], boolean][] = [
      ['fill', [dye, RGBA32, VEL, R32], true],
      ['gapRest', [RGBA32], true],
      // A change to the plate's shape: a look changed to mid-show, never an opening.
      ['gapReshape', [RGBA32], false],
      ['deltaFold', [dye], true],
      ['squeezeUpdate', [RGBA32], true],
      // scaleDye:dye only runs on drain fade (behind the show).
      ['scaleDye', [dye], false],
      // The slosh's flow over the dye's (18a-13): waited for when the look tips its dish.
      ['addSlosh', [VEL], open.slosh],
      // The shaken dish's wave streaming onto the plate flow (48f-10).
      ['addFaraday', [VEL], open.faraday],
      // Viscosity diffuses velocity only; no caller diffuses dye via jacobi.
      ['jacobi', [VEL], true],
      ['dyeDisperse', [dye], false],
      ['forcesB', [VEL], true],
      ['currentForces', [VEL], !open.thinGap],
      ['curDivergence', [R32], !open.thinGap],
      ['curPressure', [R32], !open.thinGap],
      ['curGradient', [VEL], !open.thinGap],
      // The spun dish (PLAN §22): waited for when the look's own motor starts
      // its dish ahead of its liquid at opening (PLAN 22j, opening.ts).
      ['spinSwirl', [VEL], open.spin],
      ['decay', [dye], !open.oilBodies],
      ['decayBodies', [dye], open.oilBodies],
      ['packView', ['rgba32uint'], true],
      ['downsample', [RGBA32], false],
      // Pigment coordinates ride along via advect:rgba32float (counted by encode) and reseed via seedGrain.
      ...(opts.float32Filterable ? [
        ['advect', [RGBA32], true] as [string, GPUTextureFormat[], boolean],
        ['seedGrain', [RGBA32], true] as [string, GPUTextureFormat[], boolean],
      ] : []),
      // Vorticity (galaxy): the curl into a single-channel scratch.
      ['curl', [R32], open.vorticity],
      ['confine', [VEL], open.vorticity],
      // The mix (soap-film), always full float, and its surface tension on
      // the dye as well as on itself, plus any oil waiting on the look (Opening.oil).
      ['marangoniFlux', [dye, RGBA32], open.mix],
      ['mixSplat', [RGBA32], open.mix || open.oil],
      // The mix's carry on the old plate; on a thin gap it is carried in
      // substeps (mixAdvectSub, below), so a look opening on one never asks.
      ['mixAdvect', [RGBA32], (open.mix || open.oil) && !open.thinGap],
      ...FluidFilmDrain.mixBuilds(open),
      /*
        Oil Bodies, and the oil's smoothed shape read by reach and mixForce:
        settings alone do not wait (Oil & Water pours nothing at open); a
        look's own oil does (Opening.oilPull, oilBodies), as does a standing
        plate's gravity or thin-gap phase.
      */
      ['mixSmooth', [R32], open.gravity || (open.phase && open.thinGap) || open.oilPull],
      // The oil's pressure along the open rim, which mixForce reads (PLAN 18g-6): with it, as it runs with it.
      ['rimLaplace', [R32], open.gravity || open.oilPull],
      /*
        The poured liquids' species (PLAN 18d): its pour and fade, and its
        carry in substeps, below. Built behind the show: nothing runs them
        until glycerine, syrup, milk or alcohol is poured, which no look's
        opening steps do.
      */
      ['speciesSplat', [RGBA32], false],
      // The ouzo's phase change and its cloud for the plate (PLAN 48s), behind the show as the species' are.
      ['ouzoCloud', [RGBA32], false],
      ['ouzoView', [RGBA32], false],
      // The chemical garden's reaction and its view (PLAN 48t), behind the show too.
      ['gardenSplat', [RGBA32], false],
      ['gardenReact', [RGBA32], false],
      ['gardenView', [RGBA32], false],
      // A title's ink carrier (PLAN 37x-10g), only for a show with titles on.
      ['inkSpecies', [RGBA32], false],
      // The layered seed's oil share (38w-15, `layShare`): waited for when oil waits (Lava Pop).
      ['seedShare', [RGBA32], open.oil],
      ['liquidSplat0', [VEL], false],
      ['liquidSplat1', [VEL], false],
      ['liquidForces', [VEL], false],
      /*
        The dye across faces is also how the dye moves wherever the maze
        flows (the advect dye stage), from the maze's first step, so a look
        that opens with it waits for it as it waits for mazeForce.
      */
      ['bodyAdvect', [dye], open.maze && !open.thinGap],
      ['bodyAdvectThin', [dye], open.maze && open.thinGap],
      // The old plate's faces, kept once a step for its held carries (PLAN 19ak-38d-2f).
      ['pressedFaces', [R32], (open.maze || open.oilBodies) && !open.thinGap],
      ['bodyPartition', [dye], open.oilBodies],
      ['bodyLand', [dye], open.oilBodies],
      // The dye's two shares in one pass (PLAN 38w-33); the split and join for the water's own spreading (12-tv-loops-5u).
      ['bodyAdvectSplit', [dye], open.oilBodies && !open.thinGap],
      ['bodyWater', [dye], false],
      ['bodyJoin', [dye], false],
      ['bodyAdvectSharp', [dye], false],
      ['mixCarry', [RGBA32], false],
      ['dyePress', [dye], !open.thinGap],
      // A hand's carry of the ferrofluid (PLAN.md §9n): no look runs it in
      // its first steps, only a Finger or a Blow does, so like mixCarry it is
      // built behind the show; waited for at the open, `npm run startup`
      // fails it as asked for by none.
      ['phaseCarry', [R32], false],
      // Fields carried across a grid change (takeOver, PLAN 9w, 9z): built behind the show.
      ['carryArea', [R32, RGBA32, VEL], false],
      // And the trough's beads with the mix (wgsl/fluid/bead.ts, PLAN 47p-7c-2w-d-3e).
      ['mixBeadFold', [RGBA32], false],
      ['mixBeadLay', [RGBA32], false],
      // The clear film (§20b), if a look lays one (Opening.film).
      ['filmAdvect', [RGBA32], open.film],
      ['filmAdvectPlan', [RGBA32], open.film],
      ['filmMu', [R32], open.film],
      ['filmUpdate', [RGBA32], open.film],
      ['filmSplat', [RGBA32], false],
      // The reaction (chemical-clock) and the gel, each on its own
      // full-float grid.
      ['rxnStep', [RGBA32], open.reaction],
      ['liesStep', [RGBA32], open.gel],
      ['gridSplat', [RGBA32], open.reaction || open.gel],
      // The second phase, single-channel, and what it does to the flow.
      ['phaseSplat', [R32], open.phase],
      ['phaseAdvect', [R32], open.phase],
      ['phaseGapSeen', [R32], open.phase || open.mix || open.oil || open.thinGap],
      ['phaseSeparate', [R32], open.phase],
      ['phaseBlur', [R32], open.phase],
      ['phaseCompress', [R32], open.phase],
      // The two volume forms (phaseGridPlan, phaseCHVolume) run only on a thin
      // gap. Every look opens on one now (Thin Gap, on in every look), so a
      // ferrofluid look carries its ferrofluid as a volume from its first
      // steps and waits for them; a look opened with Thin Gap off builds them
      // behind, as it did when no look opened on one (`npm run startup`
      // fails a pipeline waited for and asked for by none).
      // And their substeps, as many as the step's flow needs (phasePlan).
      ['phaseAdvectPlan', [R32], open.phase && open.thinGap],
      ['phaseGridPlan', [R32], open.phase && open.thinGap],
      ['phasePlan', [R32], open.phase && open.thinGap],
      ['phaseRelax', [R32], open.phase],
      ['mazePeriod', [RG32], open.phase],
      ['screenJacobi', [R32], open.phase],
      ['phaseMu', [RG32], open.phase],
      ['phaseCH', [R32], open.phase],
      ['phaseCHVolume', [R32], open.phase && open.thinGap],
      ['phaseVelocity', [VEL], open.phase && open.thinGap],
      ['phaseForce', [VEL], open.phase],
      ['phaseCapillary', [VEL], open.phase && open.thinGap],
      ['phaseMomentum', [VEL], open.phase || open.thinGap],
      ['mazeForce', [VEL], open.maze],
      // The ferrofluid pushing the dye (Pushes Dye), on the dye's own grid.
      ['phaseDisplace', [dye], open.displace],
      ['dropHeightRelax', [R32], open.displace],
      ['dropDyeSlip', [dye], open.displace],
      // And the rest of what a step can run: the mix's push on the flow,
      // sharpening, the bubbles clearing dye, the reaction's deposit, the
      // drain. None was seen in a look's first steps, the mix's and the
      // reaction's own looks included, but each is one setting away, and a
      // compile on the frame mid-set is the same stop: built behind.
      ['mixForce', [VEL], open.gravity || open.oilPull],
      // The oil's pull at its faces starts when built (CAP_BUILDS, fluid/behind.ts).
      ...CAP_BUILDS.map(([k]): [string, GPUTextureFormat[], boolean] => [k.split(':')[0], [RGBA32], false]),
      // Film Hold's push, inside the mix force: starts when built, the first behind the show (FILM_BUILDS, filmDrain.ts).
      ['mixFilm', [VEL], false],
      ...FluidFilmDrain.filmDrainBuilds(),
      ...FluidAlcohol.alcoholBuilds(),
      ['sharpenDye', [dye], false],
      ['airExclude', [dye], false],
      ['airLiftTiles', [dye], false], ['airLiftFold', [dye], false],
      ['macCormackAir', [dye], false],
      ['depositChem', [dye], open.chemistry],
      ['grayScott', [dye], open.chemistry],
      ['addReagent', [dye], false],
      ['seedChem', [dye], open.chemistry],
      ['drainVel', [VEL], false],
      ...FluidWet.wetBuilds(dye),
    ];
    const byName: [string, GPUTextureFormat][] = [['mgZero', R32]];
    const keyed = new Map<string, [string, boolean]>();
    const add = (key: string, code: string, now: boolean) => keyed.set(key, [code, now || (keyed.get(key)?.[1] ?? false)]);
    for (const [name, formats, now] of byFormat) for (const f of formats) add(`${name}:${f}`, kernel(name, f), now);
    // mgZero is only dispatched when foldZero is off (npm run foldzero), so build behind the show.
    for (const [name, f] of byName) add(name, kernel(name, f), false);
    /*
      The thin gap's kernels (PLAN §18a): waited for by a look that opens on a
      thin gap, which since the owner's pick (2026-10-03) is every look, so
      its first step is a thin one and asks for every one of them. Left off
      the list for a look that opens with Thin Gap off: they are then built
      when it is first turned on (prepareThinGap), as before, so a show that
      never turns it on does not pay for them behind it either (see there).
      The mix's carry in substeps waits only where the look opens with the
      mix, as the mix's own carry does, and is built behind otherwise.
    */
    if (open.standing) for (const [k, c] of filmBuilds()) add(k, c, true);
    if (open.thinGap) {
      for (const [key, code] of WebGPUFluid.thinBuilds(dye)) add(key, code, !thinWaits(key, dye) && (!WebGPUFluid.thinSpares(key, dye) || (key === 'hsKrylov:thin' ? open.walls : !open.oilBodies || open.chemistry)));
      // The dye's slump starts when built, first behind the show (53-12d-4, `slumpBuilds`).
      for (const [key, code] of slumpBuilds(dye)) add(key, code, false);
      for (const name of THIN_GAP_LATER_KERNELS) add(`${name}:thin`, kernel(name, 'rgba16float'), false);
      if (open.phase) add('phaseFaces:thin', kernel('phaseFaces', 'rgba16float'), true);
      add('mixAdvectSub:rgba32float', kernel('mixAdvectSub', 'rgba32float'), open.mix || open.oil);
      add('bodyAdvectSub:rgba32float', kernel('bodyAdvectSub', 'rgba32float'), false);
      // The colour's carry taking the species along (PLAN 18d-11a), wanted from the first pour, as the species' own.
      add(`bodyAdvectPairSub:${dye}`, kernel('bodyAdvectPairSub', dye), false);
      // The oil's colour carried as the oil is (PLAN 38w-29, the advect dye stage), from the open where the look keeps its bodies.
      for (const k of ['bodyAdvectSplitSub', 'bodyAdvectSplitOnSub', 'splitJoin']) add(`${k}:${dye}`, kernel(k, dye), open.oilBodies);
      add(`bodyAdvectSplitSubAir:${dye}`, kernel('bodyAdvectSplitSubAir', dye), false);
      add(`bodyAdvectSplitOnSubAir:${dye}`, kernel('bodyAdvectSplitOnSubAir', dye), false);
      add(`airShedSplit:${dye}`, kernel('airShedSplit', dye), false);
      // The split carried apart (38w-29's way), built behind: only `npm run splitcarry` runs it.
      add(`bodyAdvectSharpSub:${dye}`, kernel('bodyAdvectSharpSub', dye), false);
      add(`bodyAdvectSharpSubAir:${dye}`, kernel('bodyAdvectSharpSubAir', dye), false);
      // A pour's volume (PLAN 18c): behind the show, as the species' are; nothing pours in an opening's first steps.
      add('pourVolume:thin', kernel('pourVolume', 'rgba16float'), false);
      // The oil's lift up a rocked plate (PLAN 27f-5): waited for where a look's own oil opens on one (Opening.oilLift), else behind the show.
      for (const name of LIFT_KERNELS) add(`${name}:thin`, WebGPUFluid.liftCode(name), open.oilLift && (name === 'hsLiftSource' || name === 'hsLiftRelaxOil'));
      // The sealed bottle's (PLAN 27f-9): waited for where the look opens stood up, whose first step is sealed (opening.ts).
      for (const name of SEAL_KERNEL_NAMES) add(`${name}:thin`, WebGPUFluid.liftCode(name), open.sealed);
      // The glass's drift (driftCells): behind the show; until built, the carries take it in substeps.
      for (const [key, code] of WebGPUFluid.driftBuilds(dye)) add(key, code, false);
      // The air edge (PLAN 38r-16): behind the show; no opening lifts past the bead.
      for (const [key, code] of airEdgeBuilds(dye)) add(key, code, false);
      // The carried flow's projection at a grid move (takeOver, PLAN 47p-7c-2t): behind the show, so the move compiles nothing.
      if (moveWay.ahead) for (const [key, code] of WebGPUFluid.oldPlateBuilds(dye)) if (TAKE_OVER_KEYS.has(key)) add(key, code, false);
    } else {
      /*
        And the other way: the old plate's projections, its velocity's
        self-advection, its squeeze's own solve and its dye's backtrace,
        which a thin step never asks for. Waited for only by a look that
        opens with Thin Gap off; otherwise built when Thin Gap is first
        turned off (prepareOldPlate), with the plate staying thin until they
        are in. Every opening built both solvers otherwise, fourteen
        pipelines for nothing: about 3.4 s of a cold opening at prepare.ts's
        0.23 s each on CI's Mac, which `npm run startup`'s 1b counts as the
        show's own wait, against its 1 s of slack, since nothing asks for them.
      */
      for (const [key, code] of WebGPUFluid.oldPlateBuilds(dye)) add(key, code, true);
    }
    // Dye and velocity deltas brought up to the grid every step; cpuMulTex also upsamples when bodyMul is needed (Oil Bodies).
    add(`upsampleDelta:${RGBA32}`, splatKernel('upsampleDelta', RGBA32), true);
    add(`upsampleDelta:${R32}`, splatKernel('upsampleDelta', R32), false);
    // A tool, a pour: the splats, always into the full-float deltas. And the
    // plate measured (`measure`), keyed by name as `statsRun` asks. Neither
    // was asked for in any look's first forty steps, nor in the classic
    // opening's first twenty seconds on the Mac: built behind, and `npm run
    // startup` gives each look's opening seconds as well as steps to say so.
    for (const name of ['splatDeltas', 'pourImage']) add(`${name}:${RGBA32}`, splatKernel(name, RGBA32), false);
    // A song's title poured as ink (PLAN 37x-10), only for a show with titles on.
    add(`pourInk:${RGBA32}`, splatKernel('pourInk', RGBA32), false);
    // The video pour's (PLAN 14ab-2), only for a show that pours a video.
    add('videoSample:rgba8unorm', splatKernel('videoSample', 'rgba8unorm'), false);
    add(`videoFlow:${RGBA32}`, splatKernel('videoFlow', RGBA32), false);
    add(`upsampleDeltaSum:${RGBA32}`, splatKernel('upsampleDeltaSum', RGBA32), false);
    for (const name of ['statsTiles', 'statsFold'] as const) add(name, STATS_KERNELS[name], false);
    return [...keyed].map(([key, [code, now]]) => cache.computePrep(key, code, !now));
  }

  /**
   * What a thin step needs built before it can run (prepare, prepareThinGap,
   * thinGapOn): its kernels, the velocity's snapshot in the velocity's own
   * format, and the dye's carry in substeps. Not the mix's carry, which only
   * a look with the mix asks for.
   */
  /** The oil lift's kernels' sources, once each: the step asks whether they are built on every rocked step of an oil look. */
  private static liftSources = new Map<string, string>();
  private static liftCode(name: string): string {
    let code = WebGPUFluid.liftSources.get(name);
    if (!code) WebGPUFluid.liftSources.set(name, code = kernel(name, 'rgba16float'));
    return code;
  }

  /** The thin kernels most looks never run (53-12d-4b): walls' first guess, and the unfused colour's carry. `prepare` waits only for looks that do; `thinBuilt` for none. */
  private static thinSpares(key: string, dye: GPUTextureFormat): boolean {
    return key === 'hsKrylov:thin' || (dye !== VEL && key === `bodyAdvectSub:${dye}`);
  }

  private static thinBuilds(dye: GPUTextureFormat): [string, string][] {
    return [
      ...THIN_GAP_KERNELS.map((name): [string, string] => [`${name}:thin`, kernel(name, 'rgba16float')]),
      [`scaleDye:${VEL}`, kernel('scaleDye', VEL)],
      [`bodyAdvectSub:${dye}`, kernel('bodyAdvectSub', dye)],
      [`bodyAdvectSub:${VEL}`, kernel('bodyAdvectSub', VEL)],
      [`dyeDisperse:${dye}`, kernel('dyeDisperse', dye)],
    ];
  }

  /** The old plate's own pipelines, which a thin step never asks for (prepare, prepareOldPlate). */
  private static oldPlateBuilds(dye: GPUTextureFormat): [string, string][] {
    const byName: [string, GPUTextureFormat][] = [
      ['pressureRedBlack', R32],
      ['mgRestrict0', R32], ['mgSmooth', R32], ['mgRestrict', R32], ['mgProlong', R32],
      // The coarse levels in one dispatch (PLAN H2c-1b, wgsl/fluid/mgTail.ts).
      ['mgTail', R32],
      // The projection's right-hand side made zero-mean, every step (divTiles).
      ['divTiles', R32], ['divFold', R32], ['divCentre', R32],
      ['gradientSubtractBuf', VEL],
      ['currentForces', VEL], ['curDivergence', R32], ['curPressure', R32], ['curGradient', VEL],
    ];
    return [
      ...byName.map(([name, f]): [string, string] => [name, kernel(name, f)]),
      [`divergence:${R32}`, kernel('divergence', R32)],
      [`scaleDye:${VEL}`, kernel('scaleDye', VEL)],
      // The dye's backtrace and the velocity's self-advection (one key when the dye is half float).
      ...[...new Set([dye, VEL])].map((f): [string, string] => [`advect:${f}`, kernel('advect', f)]),
      ...[...new Set([dye, VEL])].map((f): [string, string] => [`macCormack:${f}`, kernel('macCormack', f)]),
      // The grid filter's, the old plate's alone (PLAN 18a-8c; dampGrids says why).
      ...WebGPUFluid.gridBuilds(dye),
    ];
  }

  /**
   * Off only for `?prepare=0`, the show opened the old way, every pipeline
   * built on the frame that first asks (`npm run startup`'s control). There
   * the thin gap's are built on the frame too, at its first step, rather than
   * behind it while the plate runs the old way: otherwise the control's first
   * seconds would be the old plate's, and its pipelines the old plate's, and
   * the startup check would price the show's wait for the thin gap's against
   * a control that never waited for them.
   */
  static buildAhead = true;

  private writeSim(p: GpuStepParams, disp: number): void {
    const f = this.simF, i = this.simI;
    const fin = (x: number | undefined, fallback = 0): number => (typeof x === 'number' && Number.isFinite(x) ? x : fallback);
    const thin = this.thinGapOn(p);
    f[0] = this.N; f[1] = this.L; f[2] = fin(p.dt, 1 / 60); f[3] = fin(p.time, 0); f[4] = fin(disp, 0); f[5] = fin(p.visc, 1);
    f[6] = fin(p.turbScale, 0); f[9] = thin ? 1 : 0;
    // Hold Apart (PLAN 18d-6, constants.ts): the stress's coefficient and cap for the step; 0 at the dial's 0.
    const holdSeconds = fin(p.magnetSeconds, 1 / 60) / Math.max(fin(disp, 0), 1e-7);
    f[8] = holdApartPull(fin(p.holdApart, 0), thin ? this.coverH2 : 1, holdSeconds, this.L, this.dishMetres);
    f[7] = HOLD_APART_CELLS / Math.max(fin(disp, 0) * this.N, 1e-9);
    f[10] = fin(p.vibIntensity, 0); f[11] = fin(p.vibFrequency, 0); f[12] = dripOf(p); f[13] = fin(p.air, 0);
    f[14] = fin(p.smearX, 0); f[15] = fin(p.smearY, 0);
    /*
      A thin gap has its drag in the projection (wgsl/thinGap.ts), so decay
      neither damps nor clamps it: only the heat cools (heatSlots, 38f-3).
      PLAN 18g: on a thin gap, colour leaves by flushing over the open rim.
      p.evapFactor is kept as a named safety cap and for evaporation.
    */
    f[16] = thin ? 1 : fin(p.damping, 0.99); f[18] = thin ? 1000 : MAX_SPEED; f[19] = fin(p.evapFactor, 0); f[20] = fin(p.sharpness, 0);
    i[21] = Math.max(1, Math.min(4, Math.round(fin(p.turbDetail, 1))));
    const upright = Math.max(0, Math.min(1, fin(p.plateUpright, 0)));
    // A sealed bottle's heat lift goes round inside the wall (sealWeight), not in the current, whose solve has an open rim (PLAN 27f-9).
    const sealsHeat = thin && upright > 0.001 && !this.boilLive && this.sealReady();
    f[22] = fin(p.currentDamp, 0.98); f[23] = sealsHeat ? 0 : upright * fin(p.currentBuoy, 0); f[24] = fin(p.currentGrav, 0); f[25] = fin(p.cometX, 0);
    f[26] = fin(p.meanDensity, 0); f[27] = fin(p.maxCurrent, 0.002);
    // On a thin gap the rock is the dye's weight down the tilted plate (hsBody, ROCK_FALL), not a stir in the current.
    f[28] = thin ? 0 : fin(p.rockX, 0); f[29] = thin ? 0 : fin(p.rockY, 0);
    f[30] = fin(p.plateCurve, 0); f[31] = fin(p.gapSpring, 0.05); f[32] = fin(p.gapMemory, 0.5); f[33] = fin(p.cometY, 0);
    const gx = fin(p.gravityX, 0), gy = fin(p.gravityY, -1);
    const gl = hypot(gx, gy) || 1;
    // S.up points upward along the plate (opposite to in-plane gravity). In-plane buoyancy is gated on upright.
    f[34] = -gx / gl; f[35] = -gy / gl;
    writeExtraMagnets(f, p);
    f[48] = fin(p.magnetRadius, MAGNET_RADIUS);
    f[49] = p.surfaceClear ? 1 : 0;
    heatSlots(f, p.heatDecay, p.dimmer, this.coverGap * GAP_METRES, p.magnetSeconds);
    if (f[50] > 0) this.heatLive = true;
    f[51] = this.coverGap;
    // The oil's weight and heat swelling (PLAN 27f-9c, OIL_RHO), for mixForce and sealSource; the lamp's glass cooling (27f-9e).
    const oilRho = this.oilRhoEffective(p.oilWeight);
    f[52] = oilRho; f[53] = OIL_EXPAND;
    f[54] = lampCoolOf(this.coverGap * GAP_METRES, p.magnetSeconds);
    f[55] = this.oilBodyLnEffective(1e-6, p.oilThickness, p.oilWeight);
    /*
      Phase Edge's double-well stiffness (phaseWellOf, PLAN QA-33b-3), slot 57.
      #1119 first asked for slot 7, which Hold Apart's cap has since taken
      (PLAN 18d-6), so it rides the padding past the heat's radiation.
    */
    f[57] = phaseWellOf(p.phaseSharp ?? 0.35);
    // The plate's width in metres (FluidCore.dishMetres, PLAN 58-2), slot 58: S.dish, for the kernels that turn a cell into a length.
    f[58] = this.dishMetres;
    f[59] = fin(p.glassGrooves, 0);
    // A lab check's own numbers on top, in the step's one write (PLAN 46r-1, simWrite).
    p.rawSim?.(f);
    this.simWrite();
  }

  /** Whether a thin plate's lift kernel is compiled (the oil's lift and the weight's close, 'thin body'). */
  private liftBuilt(name: string): boolean {
    return this.pipelines.hasCompute(`${name}:thin`, WebGPUFluid.liftCode(name));
  }

  private readonly liftAsked = new Set<string>();
  /**
   * Whether a lift kernel is built, asking for it once off the frame if not
   * (as sealReady and stirReady do), unless the behind-the-show queue is
   * already building it. Checked before hsRun so a thin opening never compiles
   * hsLiftSource or hsLiftRelax synchronously on a frame (53-12d-6).
   */
  private liftKernelReady(name: string): boolean {
    if (this.liftBuilt(name)) return true;
    if (!this.pipelines.isBehind && !this.liftAsked.has(name)) {
      this.liftAsked.add(name);
      void this.pipelines.prepareCompute(`${name}:thin`, WebGPUFluid.liftCode(name));
    }
    return false;
  }

  private liftReady(relax: string): boolean {
    const src = this.liftKernelReady('hsLiftSource');
    const rel = this.liftKernelReady(relax);
    return src && rel;
  }

  /** One solver step. Call applyDeltas first when there is anything to add. */
  step(p: GpuStepParams, deltasApplied: boolean): void {
    const N = this.N;
    // The step's most substeps, a sixtieth's times its share of one (PLAN 46e-7e-3), then the pairs it encodes of them, from what the last steps asked (carryPairsFor, PLAN 47p-7c-2w-d).
    this.stepCap(p.magnetSeconds);
    this.choosePairs();
    // Set by the thin gap's stage, when the glass drifts the film (driftCells).
    this.riding = false;
    this.lastShareCarry = null;
    const disp = stepDisplacement(p.dt, p.advection, N);
    // The hands laid for this step, and for no other (applyDeltas).
    const hands = this.handLive ? this.handTex : null;
    const handCells = this.handLive ? this.handFastest * N / this.L : 0;
    this.handLive = false;
    // And a Blow's breath, the same way (lib/breath.ts).
    const breath = this.breathLive ? this.breathTex : null;
    this.breathLive = false;
    // The ferrofluid maze: how strong the coil's field is, and its constants on this grid.
    const maze = this.phaseLive ? Math.max(0, Math.min(1, p.ferroLabyrinth ?? 0)) : 0;
    /*
      Whether a magnet is close enough under the glass to stand the
      ferrofluid up into spikes (wgsl/spikes.ts, spikeAmp on the magnet's
      axis, where the field is strongest): then the spikes' wells go into μ
      and the maze's flow carries the liquid into them, maze field or not.
      And the magnet's own field is a maze field as strong as its spikes, on
      a look with a Labyrinth (see HAND_SCREEN).
    */
    // Standing patches start on the largest |ΣB_z| across all active magnets (PLAN 9t-11, 38k-3).
    const patchPlan = planStandingPatches(this.phaseLive, this.filmHeld, p);
    const spikeAmt = patchPlan.spikeAmt;
    const spikes = spikeAmt > 0;
    // Substeps for a hand or a magnet in the liquid (PLAN 29c-5): at CARRY_COURANT
    // each up to substepsNow, so resting looks stay at PHASE_SUBSTEPS.
    const magnetOn = this.phaseLive && patchPlan.anyMagnet && (p.magnetSeconds ?? 0) > 0;
    const magnetPull = magnetStepPlan(magnetOn, p, maze, spikeAmt, N, this.substepsNow, this.phaseNums);
    const handSubs = Math.max(PHASE_SUBSTEPS, Math.min(this.substepsNow, Math.ceil(Math.max(handCells, this.phaseNums[7]) / CARRY_COURANT)));
    this.filmHeld = patchPlan.filmHeld;
    const filmMags = patchPlan.filmMags;
    if (filmMags.length && !this.layer) this.layer = new StandingFilm(this.device, this.pipelines, this.disposer, this.N, this.dishMetres);
    const filmOn = filmMags.length > 0 && !!this.layer?.isReady();
    if (filmOn) this.filmSteps++;
    const field = phaseMazeField(maze, spikeAmt);
    // Coil field RMS over MAZE_SETTLE; mazePeriod computes per-cell m² and α (PLAN 38d-2).
    this.mazeMean = maze > 0.001 ? mazeFelt(this.mazeMean, maze, p.magnetSeconds ?? 1 / 60) : 0;
    const mazeDetailScale = Math.pow(MAZE_FINEST, Math.max(0, Math.min(1, p.mazeDetail ?? 0)));
    if (maze <= 0.001 && !spikes) this.mazeReady = false;
    const thin = this.thinGapOn(p);
    if (!thin) this.hsPrimed = false;
    /*
      The thin solve's faces are its flow's state (PLAN 18a-8): a plate coming
      back to Thin Gap starts them from its cells, not from whatever flowed
      when it was last on (the faces' own part, which no cell shows, would
      come back with them).
    */
    const flowStale = thin && !this.thinLive && !!this.hsFlow;
    if (!this.phaseLive) { this.phaseGapPrimed = false; this.dropDye?.cool(); }
    if (!thin || !this.mixLive) this.mixGapPrimed = false;
    this.thinLive = thin;
    this.coverAdvance(p);
    this.writeSim(p, disp);
    const enc = this.device.createCommandEncoder({ label: 'step' });
    if (flowStale) enc.clearBuffer(this.hsFlow!);

    this.stepAhead(enc, p);
    // Air render pass before compute passes: lazy-allocated, cleared on pop, freed after 60s quiet (H2c-8).
    this.stepAir(enc, p, thin, disp);
    // The slosh dish, before the step's pass opens: its own pass, whose flow the thin stage reads (PLAN 18a-13).
    this.stepSloshDish(enc, p);
    this.stepBeside(enc, p);

    // One pass, or one per stage: `stage`, in the core, says which and why.
    this.stageEnc = this.stageTimings ? enc : null;
    this.stagePass = this.stageEnc ? null : enc.beginComputePass({ label: 'step', timestampWrites: this.profiler.pass('solver step') });

    const none = this.arg8('none', 0, 0, 0, 0);

    // 1. Hele-Shaw squeeze-film flow
    // Only open the pass when at least one dispatch runs (47p-7c-2g-2): on a thin
    // gap whose deltas already ran `squeezeUpdate` and whose cover shape is
    // unchanged, opening an empty pass under stageTimings left a stale Metal
    // timestamp (12-17 ms) frozen in the profiler because `seen` kept it from decaying.
    if (!deltasApplied || this.gapNeedsShape(p)) {
      const pass = this.stage('squeeze');
      this.gapShape(pass, p);
      this.primeMixGap(pass, thin);
      if (!deltasApplied) {
        // A.a.y the thin gap, for the glass's suction on its way up (PLAN 38l), as the delta's update has it.
        this.run(pass, 'squeezeUpdate', this.squeeze.write, list3(this.squeeze.read, this.deltaVelTex, this.blank('r')), this.arg8('squeeze no delta', 0, this.thinLive ? 1 : 0, 0, 0));
        this.squeeze.swap();
      }
      /*
        Both the thin gap and the old (open) plate stop here (PLAN 38w-19,
        38w-19c). On a thin gap, the gap is the liquid's mobility and its
        rate is the press, both read by the thin-gap projection. On the old
        plate, the squeeze film's push used a single plate-wide Darcy weight
        at the rest gap (cover² / 12ν) times −∇p so the dome's thickness
        could not inject curl; in a Hele-Shaw cell the squeeze film's
        pressure gradient is curl-free, so the projection removes all of it
        on the same step. What the squeeze lastingly does to the liquid is
        the mass source it lays in the projection's divergence
        (wgsl/fluid/pressure.ts), where Hele-Shaw says it belongs.
        `squeezeUpdate` still runs above because the rest of the step binds
        `squeeze.read` (mixForce, forcesB, phaseRelax, phaseCHVolume).
      */
    }

    // 3. Viscous diffusion of momentum (xy) and heat (z)
    const n2 = (N - 2) * (N - 2);
    const doubleDiff = Math.max(0, Math.min(2, p.doubleDiffusion ?? 0));
    const hp = heatViscPlan(this.boilLive, n2, doubleDiff, p.magnetSeconds, this.heatSeconds, this.heatNums, this.dishMetres);
    this.heatSeconds = hp[0];
    const visc = visc4(p.dt * p.nu * n2, p.dt * p.nu * n2, hp[1], 0);
    if (visc[0] > 0 || visc[2] > 0) {
      const pass = this.stage('viscosity');
      this.jacobi(pass, this.vel, visc, VISC_ITERS, 'vel');
    }

    // The liquid's momentum carried along itself, before the forces' snapshot (carryMomentum, fluid/cover.ts; PLAN 56-1a, 19ak-40c).
    const mom = this.thinMomentum(p, disp);
    if (thin && mom[0] > 0) this.carryMomentum(this.stage('momentum'), p, mom);

    /*
      A thin gap keeps the velocity from before the forces, so it can read
      what they asked for as a speed to drive the liquid to (hsPrep).
    */
    if (thin) {
      const pass = this.stage('thin gap keep');
      this.run(pass, 'scaleDye', this.ensureThinGap(), list1(this.vel.read), this.arg8('scale one', 1, 0, 0, 0));
    }

    // 4. Project, 5. advect velocity by itself, 6. project again
    /*
      The magnet, as a force on the liquid where the ferrofluid is (H7,
      phaseForce): before the projection, which keeps the part that carries a
      drop toward the magnet and the water around it. Real seconds over the
      flow's own displacement is what makes the pull the same on a slow look
      as a fast one. Only with a magnet under a plate that has ferrofluid.
    */
    if (magnetOn) {
      {
        const pass = this.stage('magnet');
        const perStep = (p.magnetSeconds ?? 0) / Math.max(disp, 1e-7);
        const nuRatio = thin ? thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS) / this.ferroNuFor(p) : 1;
        this.run(pass, 'phaseForce', this.vel.write, list3(this.vel.read, this.phase.read, this.ensureStand()),
          this.arg8('magnet force', p.magnetX, p.magnetY, p.magnetHeight, p.magnetStrength, MAGNET_GAIN * perStep * magnetPull,
            Math.min(MAGNET_CAP * perStep, this.phaseNums[6] / Math.max(disp * N, 1e-9)), nuRatio, 0));
        this.vel.swap();
      }
    }
    // The maze's own flow (mazeForce), from last step's chemical potential.
    const mazeFlow = this.mazeReady && !!this.phaseMuT && (p.magnetSeconds ?? 0) > 0;
    if (mazeFlow) {
      {
        const pass = this.stage('maze force');
        const perStep = (p.magnetSeconds ?? 0) / Math.max(disp, 1e-7);
        this.run(pass, 'mazeForce', this.vel.write, list4(this.vel.read, this.phase.read, this.phaseMuT!, this.ensureStand()),
          this.arg8('maze force', MAZE_GAIN * (1 + (SPIKE_FLOW - 1) * spikeAmt) * (N / 256) * perStep, MAGNET_CELLS / Math.max(disp * N, 1e-9), 0, 0));
        this.vel.swap();
      }
    }
    /*
      What the mix does to the flow (see mixForce): surface tension round the
      oil, Marangoni flow away from soap, buoyancy from the dye's weight and
      the heat. Here, before the projection, for the same two reasons as the
      magnet: the projection keeps the part of each that is real flow, and
      the step's flow is built from what is added before it (the velocity
      carried from step to step is capped small in \`decayVel\`; what moves
      the plate is what each step adds and the lasting current).
      In real seconds: each strength is plate widths a second.
    */
    const oil = Math.max(0, Math.min(1, p.oilTension ?? 0));
    const soap = soapStrength(p.surfactantFlow, this.soapPoured);
    /*
      Dye weighs something whether or not a look says how much, so standing
      the plate up (Gravity) pours it downhill on any look; Dye Weight, where
      a look sets it, says how much. Flat on the projector gravity is
      straight through the glass and this is zero either way.
    */
    const upright = Math.max(0, Math.min(1, p.plateUpright ?? 0));
    const buoy = Math.max(Math.max(0, Math.min(2, p.solutalBuoyancy ?? 0)), upright > 0.001 ? 0.5 : 0);
    if (buoy > 0.001) this.ensureMix();
    const mix = this.mix;
    /*
      Oil Bodies (see bodyPartition): only where there is oil for the colour
      to keep to, which takes the oil's own surface tension, since the oil is
      poured into the mix only while that is on.
    */
    const bodies = Math.max(0, Math.min(1, p.oilBodies ?? 0));
    this.bodiesWanted = bodies > 0.001 && oil > 0.001;
    const bodiesOn = this.bodiesWanted && !!mix && this.mixLive;
    if (bodiesOn) this.ensureOilDye();
    const bodiesFresh = bodiesOn && this.oilDyeStale;
    if (bodiesOn) this.oilDyeStale = false;
    else if (this.oilDye) this.oilDyeStale = true;
    const perSecond = (p.magnetSeconds ?? 1 / 60) / Math.max(disp, 1e-7);
    // A standing plate is a sealed bottle (PLAN 27f-9, wgsl/fluid/seal.ts): its weight goes round inside the wall, not out over the rim.
    const sealed = thin && upright > 0.001 && this.sealReady();
    // A sealed plate stood on edge is a bottle (fluid/bottle.ts): its pull at the faces as the open gap's, as much as a step carries.
    const bottle = sealed && bottleAt(upright);
    const whole = oil * oilTensionOf(this.oilSigma, thin, this.dishMetres) * (thin ? this.coverH2 * (sealed ? SEALED_TENSION : 1) : 1) * perSecond * N * N;
    const pull = bottle ? Math.min(whole, bottleMost(p.magnetSeconds) / Math.max(disp * N * this.capPair(p), 1e-20)) : whole;
    // The cap; negative on the open thin gap and in a bottle, a wide body's pull laid at the faces unclipped (capFace).
    const cells = (thin && (!sealed || bottle) ? -1 : 1) * (sealed && !bottle ? SEALED_CELLS : OIL_CELLS) / Math.max(disp * N, 1e-9);
    // Skip phaseCapillary while mazeFlow runs: mazeForce already applies the
    // ferrofluid's capillary term (`local = W f'(c) - ∇²c`) paired with the
    // dipolar repulsion (`repel`). Running both double-counted surface tension
    // (1.86× at 256², 2.30× at 384², 2.73× at 512² because phaseCapillary
    // scales as N² while mazeForce scales as N) with no matching repulsion,
    // coarsening the maze into thick blobs (PLAN 9h).
    const phaseCapOn = thin && this.phaseLive && !mazeFlow && (p.magnetSeconds ?? 1 / 60) > 0;
    if (phaseCapOn) {
      const pass = this.stage('phase capillary');
      const smooth = this.scratch();
      this.run(pass, 'mixSmooth', smooth, list1(this.phase.read), none);
      this.run(pass, 'phaseCapillary', this.vel.write, list3(this.vel.read, smooth, this.ensureStand()),
        this.arg8('phase cap', phaseCapillaryPull(this.coverH2, perSecond, N, this.dishMetres), OIL_CELLS / Math.max(disp * N, 1e-9), 0, 0));
      this.vel.swap();
    }
    const oilCarrier = !!mix && this.mixLive && oil > 0.001;
    const phaseTiltOn = this.phaseLive && phaseTiltDrive(p, thin, this.coverH2, disp, oilCarrier, this.phaseNums, 2, this.dishMetres);
    if (phaseTiltOn) {
      const pass = this.stage('phase tilt');
      const nuRatio = thin ? thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS) / (p.ferroViscosity ?? FERRO_NU) : 1;
      const cap = Math.min(MAGNET_CAP * perSecond, MAGNET_CELLS / Math.max(disp * N, 1e-9));
      this.run(pass, 'phaseForce', this.vel.write, list3(this.vel.read, this.phase.read, oilCarrier ? mix!.read : this.blank('rgba')),
        this.arg8('phase tilt', this.phaseNums[2], this.phaseNums[3], this.phaseNums[4], -1, this.phaseNums[5], cap, nuRatio, 0));
      this.vel.swap();
    }
    if (!!mix && ((this.mixLive && oil > 0.001) || buoy > 0.001)) {
      const pass = this.stage('mix force');
      /*
        Gravity in the plate: how far it stands up, toward the bottom of the
        room. The dish is drawn turned (Rotation, and a flick), and gravity
        does not turn with it: reported, Lava Lamp's wax poured off toward
        whichever corner the dish had started turned to and the plate was
        empty in twenty seconds. (Its rock moves the dye already: the dye's
        weight down the tipped gap, hsBody; the old plate's current.)

        And a lamp at the floor: what sinks there is warmed and rises,
        and the cold glass above cools it till it sinks (27f-9e).
      */
      const smooth = this.scratch();
      this.run(pass, 'mixSmooth', smooth, list1(mix!.read), none);
      const atFaces = cells < 0 && pull > 0, faces = atFaces && this.pipelines.startsBuilt(CAP_BUILDS);
      const raw = mixForceArgs(p, atFaces && !faces ? 0 : pull, cells, upright, sealed, buoy, oil, thin, this.coverH2, perSecond, N, this.dishMetres);
      const args = this.arg('mix force', raw);
      // The rim held at the oil's own pressure (PLAN 18g-6, CAPILLARY): φ round the ring from this step's oil (zero with none),
      // the faces' own pull where last step laid it there (38e-2d), one workgroup.
      const rim = this.rimRing();
      if (thin) this.run(pass, 'rimLaplace', rim, list3(smooth, this.squeeze.read, this.capPrevious()), args, 1);
      const hold = Math.max(0, Math.min(1, p.filmHold ?? 0)), film = hold > 0.001 && oil > 0.001;
      if (faces) this.capFaces(pass, p, list4(smooth, this.squeeze.read, rim, mix!.read), nums4(pull, cells, film ? pull * hold : 0, bottle ? 1 : 0));
      this.run(pass, 'mixForce', this.vel.write, list6(this.vel.read, mix!.read, this.dye.read, smooth, rim, this.squeeze.read), args);
      this.vel.swap();
      if (sealed) this.sealWeight(pass, p, mix!.read, upright, raw[4], raw[5], buoy * DYE_WEIGHT * perSecond, buoy * HEAT_LIFT * perSecond);
      // Film Hold's push between two drops (and post-rupture bridge pull once drained), at the cells only where the
      // oil's pull is too: on the open thin gap and in a bottle (cells < 0) capFaces lays both on the edge itself (filmPush, capFace.ts).
      if (film && !(cells < 0 && pull > 0)) this.stepMixFilm(pass, mix!.read, smooth, pull, cells, hold);
    }
    /*
      Every body force after 'thin gap keep' (magnet, maze, phase capillary,
      mix and hsBody, which carries a bottle's weight in Ψ since PLAN 15e-12)
      keeps hsMid for hsPrep (PLAN 18a-2, 15e-14).
    */
    const mixOn = !!mix && ((this.mixLive && oil > 0.001) || buoy > 0.001);
    const rockOn = thin && hypot(hypot(p.rockX, p.rockY), hypot(p.cometX || 0, p.cometY || 0)) > 1e-5;
    const rockGain = p.rockGain ?? 1;
    const thinBody = thin && (dripOf(p) > 0.01 || p.air > 0.1 || !!breath || rockOn);
    if (thinBody) {
      /*
        The breath is laid as its stress, in pascals (lib/breath.ts), and
        read as every body force here is, as the speed it drives the
        reference liquid to at the rest gap: τh₀/2μ_ref in m/s, then in the
        flow's units, plate widths a step over the step's displacement
        (real seconds over the plate's width and disp, as hsPrep's hand).
      */
      const h0 = this.coverGap * GAP_METRES;
      const seconds = Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
      const breathScale = breath ? (h0 / (2 * LIQUID_DENSITY * NU_REF)) * seconds / (this.dishMetres * Math.max(disp, 1e-9)) : 0;
      const breathTex = breath ?? this.blank('rgba');
      /*
        The oil's lift up the tipped plate (PLAN 27f-5, hsBody): wherever the
        mix holds oil, which it does only while the look's Oil Tension is on.
        Its speed, OIL_LIFT in m/s per unit sinθ, turned into the flow's
        per-step speed as the breath's is, and signed uphill, against the
        colour's pull: the closed dish's circulation, Ψ relaxed a few sweeps a
        step with the oil's drag on its faces (hsLiftRelaxOil), the water's
        colour's weight in it too, κ the lift over that weight per unit.
      */
      const lifting = rockOn && !!mix && this.mixLive && oil > 0.001;
      /*
        With no oil the colour's own weight (Plate Rock's, the comet's,
        Rain Drip's on a standing plate) goes through the same closed
        circulation (18a-17, 18a-25; hsBody says why): laid into the
        open-rim solve, the heavy colour left over the downhill rim
        (\`npm run draught\`). hsBody adds Rain Drip's pull, down S.up, to
        the tilt's as one weight (A.b.w 2). With oil it is laid directly.
      */
      const closing = thin && !(!!mix && this.mixLive && oil > 0.001) && (rockOn || (dripWeightOf(p) > 0 && upright > 0.001));
      const mixTex = lifting ? mix!.read : this.blank('rgba');
      // The oil's own share of the colour, with Oil Bodies (WATER_DYE in wgsl/thinGap.ts).
      const oilDyeTex = lifting && bodiesOn && this.oilDye ? this.oilDye.read : this.blank('rgba');
      {
        const pass = this.stage('thin body');
        this.ensureThinGap();
        const liqOn = this.liquidsLive && hypot(p.rockX, p.rockY) > 1e-5;
        const liqK = liqOn ? LIQUID_FALL * seconds / (this.dishMetres * Math.max(disp, 1e-9) * ROCK_FALL) : 0;
        const liq0 = liqOn ? this.liquids0.read : this.blank('rgba');
        const liq1 = liqOn ? this.liquids1.read : this.blank('rgba');
        const ph = liqOn && this.phaseLive ? this.phase.read : this.blankPhase();
        let closedB = 0, closedK = 0;
        if (lifting) {
          if (this.liftReady('hsLiftRelaxOil')) {
            const m = this.liftN, lnB = this.oilBodyLnEffective(thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS), p.oilThickness, p.oilWeight);
            // Signed by the oil's own weight (Oil Weight, PLAN 27f-9c): a wax heavier than the water falls down the tipped plate.
            const kappa = -OIL_LIFT * oilLightnessOf(p.oilWeight) * seconds / (this.dishMetres * Math.max(disp, 1e-9) * ROCK_FALL);
            this.hsRun(pass, 'hsLiftSource', this.arg8('lift source', m, lnB, this.liftKappaFor(p, kappa, seconds, disp), liqK),
              list8(mixTex, this.hsLiftSrc!, this.hsLiftB!, this.dye.read, oilDyeTex, liq0, liq1, ph), m * m);
            const omega = 2 / (1 + Math.sin(Math.PI / m));
            for (let k = 0; k < LIFT_SWEEPS; k++) {
              for (let parity = 0; parity < 2; parity++) {
                this.hsRun(pass, 'hsLiftRelaxOil', this.arg8(`lift relax ${parity}`, m, parity, omega, 0),
                  list3(this.hsLiftSrc!, this.hsLiftPsi!, this.hsLiftB!), m * (m / 2));
              }
            }
            closedB = lnB; closedK = 1;
          }
        } else if (closing) {
          if (this.liftReady('hsLiftRelax')) {
            const m = this.liftN, blank = this.blank('rgba');
            this.hsRun(pass, 'hsLiftSource', this.arg8('lift source', m, 0, 0, liqK),
              list8(blank, this.hsLiftSrc!, this.hsLiftB!, this.dye.read, blank, liq0, liq1, ph), m * m);
            const omega = 2 / (1 + Math.sin(Math.PI / m));
            for (let k = 0; k < LIFT_SWEEPS; k++) {
              for (let parity = 0; parity < 2; parity++) {
                this.hsRun(pass, 'hsLiftRelax', this.arg8(`weight relax ${parity}`, m, parity, omega, 0), list2(this.hsLiftSrc!, this.hsLiftPsi!), m * (m / 2));
              }
            }
            closedB = 0; closedK = 2;
          }
        }
        this.hsRun(pass, 'hsBody',
          this.arg8('thin body', dripWeightOf(p), AIR_SHEAR, REST_GAP, breathScale,
            rockOn ? ROCK_FALL * this.coverH2 * rockGain * p.rockX : 0, rockOn ? ROCK_FALL * this.coverH2 * rockGain * p.rockY : 0, closedB, closedK),
          list7(this.vel.read, this.dye.read, this.squeeze.read, this.vel.write, breathTex, mixTex, this.hsLiftPsi!));
        this.vel.swap();
      }
    }
    if (thin) {
      const body = magnetOn || mazeFlow || mixOn || thinBody || phaseCapOn || phaseTiltOn;
      const prev = this.ensureThinGap();
      this.hsMidNow = body ? this.hsMid! : prev;
      if (body) {
        const pass = this.stage('thin gap mid');
        this.run(pass, 'scaleDye', this.hsMid!, list1(this.vel.read), this.arg8('scale one', 1, 0, 0, 0));
      }
    }
    // Vorticity confinement, a look option (see `curl` in wgsl/fluid.ts).
    if ((p.vorticity ?? 0) > 0.001) {
      const pass = this.stage('confine');
      const w = this.scratch();
      // The spin of the flow the plate actually moved by last step: the
      // velocity carried between steps is capped small (decayVel).
      this.run(pass, 'curl', w, list1(this.velForced), none);
      this.run(pass, 'confine', this.vel.write, list2(this.vel.read, w), this.arg8('confine', Math.min(2, p.vorticity ?? 0) * CONFINE, 0, 0, 0));
      this.vel.swap();
    }
    /*
      8.8. The spun dish's swirl (PLAN §22): only while something spins.
      Worked out ahead of either solve, because it reads nothing they write
      and a thin gap takes it in before its solve, with the current: the
      swirl is a speed the dish's drag holds the liquid to against the
      glass, which is what the thin solve takes a current to be, and the
      solve then makes it conserve liquid with everything else. There the
      swirl field holds the drive as a speed at the rest gap, a/k0, not the
      integrated swirl: the thin solve brings the liquid to whatever it is
      given at k0 and then drags it with its own 12ν/h², so handed the swirl
      itself it counted the gap twice and a pressed palm went round at 0.045
      of the dish's turn where the old plate gives 0.53 (measured in the lab,
      the press of `npm run dish`, which now runs both plates). On the old
      plate it is laid over the flow after both projections, as the current
      is, and it is divergence-free already (stepSwirl projects it).
    */
    const swirlOn = this.swirlWanted(p) && !WebGPUFluid.swirlHeldOff;
    this.swirlCount.steps++;
    if (swirlOn) this.swirlCount.ran++;
    if (swirlOn || this.swirlLive) {
      const pass = this.stage('swirl');
      if (swirlOn) this.stepSwirl(pass, p, thin);
      else { this.fill(pass, this.swirl.a, ZERO, this.M); this.fill(pass, this.swirl.b, ZERO, this.M); this.fill(pass, this.swirlP.a, ZERO, this.M); this.fill(pass, this.swirlP.b, ZERO, this.M); }
    }
    this.swirlLive = swirlOn;
    const swirlScale = swirlOn ? perSecond : 0;

    /*
      A thin gap takes the stirring in with the other forces, before the
      solve, so it lasts through the drag time like any push and the flow it
      makes conserves liquid; then one projection with the drag in it, and no
      self-advection or second projection (the header of wgsl/thinGap.ts,
      "What the step no longer does", says why they can go and what it costs).
    */
    if (thin) {
      /*
        No current of its own (PLAN 18a-4): forcesB takes what drives it at
        this solver's cells, into the same velocity the solve makes conserve
        liquid with everything else (CURRENT_DRIVE_WGSL, wgsl/fluid/forces.ts).
        On the old plate the current is still laid over the flow after both
        projections, from its own field on the M grid. A.a.x 2 is the boil.
      */
      {
        const pass = this.stage('forces');
        this.run2(pass, 'forcesB', this.vel.write, this.velForced, list6(this.vel.read, this.dye.read, this.cur.read, this.squeeze.read, this.swirl.read, this.holdSoftStep(pass, p)), this.arg8('current grid thin', this.boilLive ? 2 : 1, this.M, 0, swirlScale));
        this.vel.swap();
        this.applyFaradayForce(pass, p, perSecond, true);
        this.stirClosed(pass, p);
      }
      {
        const pass = this.stage('thin gap');
        this.wetPrepareStep(pass);
        this.thinProject(pass, p, disp, hands);
        // What the dye rides is the flow itself: the current is in it now.
        this.applySurfaceFlow(pass, p, perSecond);
        // Less the glass's drift for the carries, when it has one (driftCells).
        const [wx, wy, fx, fy] = this.driftCells;
        this.riding = (wx !== 0 || wy !== 0 || fx !== 0 || fy !== 0) && this.driftIsReady();
        if (this.riding) {
          const toVel = 1 / Math.max(disp * N, 1e-9);
          this.run(pass, 'driftOff', this.velRide, list1(this.velForced), this.arg8('drift off', (wx + fx) * toVel, (wy + fy) * toVel, 0, 0));
        }
      }
      if (this.wetDirty) this.stepWet(this.stage('wet'), disp);
    } else {
      this.project(this.stage('project 1'));
      // Open plate only (H2c-5): first-order semi-Lagrangian carry saves the backward
      // trace and MacCormack correction on velocity, adding small-scale numerical
      // momentum diffusion while leaving dye and liquid carries second-order.
      {
        const pass = this.stage('advect velocity');
        this.run(pass, 'advect', this.vel.write, list3(this.vel.read, this.vel.read, this.sampler), this.arg4('advect forward', disp));
        this.vel.swap();
      }
      this.project(this.stage('project 2'));
    }

    // 8.9. The lasting current, and the flow the dye rides (a thin gap took
    // its current in before the solve, above).
    if (!thin) this.stepCurrent(this.stage('current'));
    if (!thin) {
      {
        const pass = this.stage('forces');
        // The gap rides along: the plate's depth is a mobility on the flow that
        // carries the dye (F), fused into forcesB for velForced.
        this.run2(pass, 'forcesB', this.vel.write, this.velForced, list6(this.vel.read, this.dye.read, this.cur.read, this.squeeze.read, this.swirl.read, this.holdSoftStep(pass, p)),
          this.arg8('add current', 0, this.M, p.depthDrag, swirlScale));
        this.vel.swap();
        this.applyFaradayForce(pass, p, perSecond, false);
      }
    }

    // 9. Dye: dispersion along the flow plus molecular diffusion (PLAN 18h, 18h-2)
    /*
      Molecular diffusion of food dye in water (Dm ≈ 4e-10 m²/s) is negligible
      on show timescales, holding crisp edges across streamlines. Along the flow,
      the Poiseuille parabolic velocity profile across the gap (u(z) = 1.5 ū (1 - 4z²/h²))
      shears dye columns into parabolic sheets with variance σ² ≈ 0.2 |ū|² (Δt)².
      On show timescales (t ≪ h²/Dm ≈ 3 hours at 2 mm), diffusion has not homogenized
      across the gap, so the flow is in the pre-asymptotic, unsteady shear
      dispersion regime rather than the asymptotic Taylor–Aris limit.

      In that pre-asymptotic regime, the parabolic shear is kinematically
      reversible: when the flow stops or reverses, the sheared sheets fold back
      up. A single 2D depth-averaged layer cannot resolve depth z, so modeling
      shear spreading as an anisotropic diffusion tensor (D_L = Dm + κ_T |v|²)
      acted as an irreversible diffusion proxy that smeared dye permanently
      (failing reversibility checks). True reversible shear spreading is not
      modelled here and is deferred to PLAN 18h-2 (e.g. multi-layer or profile
      tracking).

      In the app, shear dispersion is disabled (kappaT = 0.0), preserving sharp
      edges across streamlines and physical reversibility under flow reversals.
      kappaT is retained solely as a lab control for scripts/dispersion.mjs to
      verify that an irreversible diffusion proxy fails the reversibility check.
      Molecular diffusion Dm scales with the Diffusion Rate slider (p.diff).
    */
    const diffScale = p.diff > 0 ? p.diff / 0.0002 : 0;
    const dm = (D_MOLECULAR / (this.dishMetres * this.dishMetres)) * p.dt * n2 * diffScale;
    const dispCells = disp * (N - 2);
    const kappaT = p.kappaT ?? 0.0;
    const dispCap = 0.25;
    // Gated on its own coefficients in passes.ts (disperseDye, PLAN 46k).
    const bodiesDisperse = bodiesOn && !bodiesFresh;
    if (this.disperseWanted(dm, kappaT, dispCells, bodiesDisperse) && this.pipelines.startsBuilt(disperseBuilds(this.dyeFormat))) {
      const pass = this.stage('dye disperse');
      this.disperseDye(pass, dm, kappaT, dispCells, dispCap, bodiesDisperse);
    }
    /*
      The poured liquids' species rides the colour's carry when it can (PLAN
      18d-11a, bodyAdvectPairSub): the same faces in the same substeps, found
      once for both. Where the colour is carried some other way (the maze's
      sixths), the species' stage carries it alone, as it always did.
    */
    const speciesOn = thin && !!this.species && this.speciesLive;
    const rider = speciesOn && this.fuseSpecies ? this.species! : undefined;
    /*
      How much of a cell the air takes from the liquid in the amounts' carries
      on a thin gap (airLiquid in wgsl/fluid.ts, PLAN 15g-8b), and each
      planned substep's arguments with its index: the bubbles' liquid leaves
      across the faces as the air arrives, so the carries, not airExclude,
      empty a bubble on a thin gap.
    */
    // Only while there is air, or its hole the step after the last pop (airPush): with none every carry reads a liquid of 1 and airGive does not run.
    // And only once airGive is built: a carry taking the air reads what it wrote this substep.
    const airRoom = thin && this.air && this.airPush > 0 && this.airGiveReady() ? Math.max(0, Math.min(1, p.bubbleClear ?? 1)) : 0;
    this.airCarry = airRoom > 0;
    const thinAt = this.airCarry ? this.airArgs(airRoom, disp) : undefined;
    let speciesCarried = false;
    // A labelled block, for the ways of carrying the colour that are done early (`break carried`).
    carried: {
      const pass = this.stage('advect dye');
      /*
        Under the maze's flow the dye crosses faces, as the ferrofluid does
        (phaseAdvect), and not by the backtrace (PLAN.md §9f, `npm run
        domes`). Reported: where the Magnet parts a pool into domes, the
        gaps between them showed a dark amber film, not the bright dye the
        references have between their domes. The dye had not been pushed
        out (Pushes Dye is off on Magnet Garden); it was lost. mazeForce's
        flow is strongest at the grid's scale, along every edge of the
        ferrofluid, and the backtrace thins a cell where such a flow spreads
        and caps it where it gathers (bodyAdvect has the account, from the
        oil's surface tension, which does the same): measured in the lab,
        16 dye patches on 256², a pool of ferrofluid under the Magnet for
        240 steps, 6% of the plate's dye gone and the dye within 0.08 of the
        magnet down from 834 to 63; with the maze's flow off, all of it
        kept. Across faces nothing is made or lost: 71874 → 71879, and 1510
        within 0.08 (on 384², `npm run domes`: 6% of the plate's dye gone
        before, 0.1% after).

        In the ferrofluid's substeps (PHASE_SUBSTEPS), each a sixth of the
        step: a face carries at most 0.45 of a cell a pass, and the magnet's
        flow reaches more than two cells a step (MAGNET_CELLS), which is why
        the ferrofluid is substepped. Carried in one pass, the dye would
        stop at 0.45 of a cell while the ferrofluid went on, and a cell
        emptied through all four faces could give more than it held, which
        the floor then makes up: conserved only at low speed (the pre-push
        review's reading). Whenever the maze flows, which is every look with
        a Labyrinth and also Classic while the Magnet stands spikes over its
        ferrofluid (mazeReady); the whole plate's dye then moves this way,
        not only the dye near the magnet. Every other look's dye moves as
        it did.

        In a thin gap, when the maze is not flowing, the dye goes through the
        faces too, as it does with Oil Bodies (bodyAdvect). The dye is colour per unit of plate, h·C, and
        the liquid carries C, so what it obeys is ∂(hC)/∂t + ∇·(hC u) = 0:
        an amount moved across faces by u, which is what the fluxes are. The
        backtrace copies a value and thins it by the flow's spread, held to
        e^±0.5 a step so one bad texel cannot flood a cell, and under a press
        the flow leaving a closing gap spreads past that hold: a disc of dye
        under a press laid in one step went from 332 to 656 (npm run thingap).
        Divided by the depth, carried as C and multiplied back, the disc
        gained 13% and a ring round a press laid over ten steps 12%, since a
        backtrace keeps no sum. Across faces both keep every drop (332.0 and
        336.0, before and after), and the ring lands where the displaced
        volume puts it (100% of the shift, against 85% by backtrace).

        Both at once (a thin gap under a Labyrinth) take the maze's substeps:
        the same face fluxes, in sixths, so the faster flow is carried too.
      */
      /*
        And in substeps on a thin gap, as many as the step's flow needs
        (carryPlan, and why): a hand on the glass moves the liquid many cells
        a step, and a carry that cannot keep up leaves the colour behind.
      */
      if (thin) this.planCarry(pass, disp);
      else this.pressedStale = true;
      if (!bodiesOn && mazeFlow) {
        // The maze's sixths, or as many as a hand in the liquid needs (handSubs), as the ferrofluid takes.
        const flux = this.arg8(`dye flux ${handSubs}`, 0, 0, 0, 0, 0, disp / handSubs, 1, thin ? REST_GAP : 0);
        for (let k = 0; k < handSubs; k++) {
          // With air on a thin gap each sixth knows how much of the step is done before it (airLiquid).
          const sixth = this.airCarry ? this.arg8(`dye flux ${handSubs} @${k}`, k / handSubs, airRoom, 0, 0, 0, disp / handSubs, 1, REST_GAP) : flux;
          if (thin) this.runThinFaced(pass, 'bodyAdvectThin', this.dye.write, this.dye.read, sixth);
          else this.runPressed(pass, 'bodyAdvect', this.dye.write, list2(this.dye.read, this.velForced), flux);
          this.dye.swap();
          /*
            The reaction rides with the colour it lays (stepChemistry, and
            why it is carried here and only here). This branch carried the
            dye alone, so under a Labyrinth the pattern stood still while the
            print it had made moved off.
          */
          if (this.chemLive) {
            const chem = this.ensureChem();
            if (thin) this.runThinFaced(pass, 'bodyAdvectThin', chem.write, chem.read, sixth);
            else this.runPressed(pass, 'bodyAdvect', chem.write, list2(chem.read, this.velForced), flux);
            chem.swap();
          }
        }
        this.shiftCarried(pass, this.dye);
        if (this.chemLive) this.shiftCarried(pass, this.ensureChem());
        break carried;
      }
      if (!bodiesOn && thin) {
        const thinAdv = this.arg8('body advect thin', 0, 0, 0, 0, 0, disp, 1, REST_GAP);
        this.carrySubsteps(pass, 'bodyAdvect', this.dye, thinAdv, rider, thinAt);
        speciesCarried = !!rider;
        this.carryLiquids(pass, 'thin', thinAdv, 0, thinAt);
        if (this.chemLive) this.carrySubsteps(pass, 'bodyAdvect', this.ensureChem(), thinAdv, undefined, thinAt);
        this.carrySolvent(pass, thinAdv, thinAt);
        break carried;
      }
      if (!bodiesOn) { 
        const skipAirDiv = !thin && !!this.air?.any && this.airPush > 0 && (p.bubbleClear ?? 1) > 0.001;
        this.macCormack(pass, this.dye, this.velForced, disp, 'dye', skipAirDiv); 
        this.carryLiquids(pass, 'mac', null, disp);
        if (this.chemLive) this.macCormack(pass, this.ensureChem(), this.velForced, disp, 'dye'); 
        break carried;
      }
      /*
        With Oil Bodies, the dye and the oil's share of it cross the same
        faces as the oil does (bodyAdvect, and why). A share left from an
        earlier stretch with it off is stale, so it starts again from the
        plate as it is: the colour in each cell is the oil's as far as the
        cell is oil (bodyLand, with the whole dye as what lands), which is
        what a dish holds the moment anyone starts telling its two liquids
        apart. It started empty, on the reasoning that whatever was inside a
        body would be handed to it within a few steps; measured, it was not.
        Clock Glass lays its bodies with their colours in them (seedPreset),
        and with an empty start each colour was the water's: it spread out
        of its body as the water's colour spreads and left a dark ring of
        clear oil inside a wide halo (the lab, 300 steps; npm run
        clockglass).
      */
      const od = this.oilDye!;
      if (bodiesFresh) {
        { this.fill(pass, od.a, ZERO, this.N); this.fill(pass, od.b, ZERO, this.N); }
        this.run(pass, 'bodyLand', od.write, list4(od.read, this.dye.read, this.deltaMulTex, mix!.read), this.arg8('body start', 0, 0, 0, 0));
        od.swap();
      }
      if (thin) {
        const thinAdv = this.arg8('body advect thin', 0, 0, 0, 0, 0, disp, 1, REST_GAP);
        /*
          The oil's colour is carried as the oil is (PLAN 38w-29): the dye as
          the water's share and the oil's, each through the faces with its
          own liquid's limiter (bodyAdvectSharp says why), with a bubble on
          the plate too, in the air's room (PLAN 38w-32), both in one pass
          (PLAN 38w-33, wgsl/fluid/split.ts; carryShares).
        */
        speciesCarried = this.carryShares(pass, od, true, thinAdv, rider, thinAt);
        this.carryLiquids(pass, 'thin', thinAdv, 0, thinAt);
        if (this.chemLive) this.carrySubsteps(pass, 'bodyAdvect', this.ensureChem(), thinAdv, undefined, thinAt);
        this.carrySolvent(pass, thinAdv, thinAt);
        break carried;
      }
      const adv = this.arg8('body advect', 0, 0, 0, 0, 0, disp, 1, 0);
      // The old plate's the same way (PLAN 38w-32): its oil rides mixAdvect's superbee too.
      this.carryShares(pass, od, false, adv);
      this.carryLiquids(pass, 'pressed', adv);
      if (this.chemLive) {
        const chem = this.ensureChem();
        this.runPressed(pass, 'bodyAdvect', chem.write, list2(chem.read, this.velForced), adv);
        chem.swap();
      }
    }
    // The lamp's heat, carried with the colour (PLAN 38f, carryHeat).
    if (thin && this.wetDirty) this.shedWetDye(this.stage('wet shed'));
    if (thin && !this.boilLive && this.pipelines.startsBuilt(HEAT_BUILDS)) this.carryHeat(this.stage('carry heat'), disp, thinAt);
    // The grid's checkerboard out of the dye, the old plate's alone (dampGrids, PLAN 18a-8b/8c).
    const gridDiff = (8 * dm) / (1 + 8 * dm);
    const gridTop = ((p.gridDamp ?? (thin ? 0 : GRID_DAMP)) - gridDiff) / (1 - gridDiff);
    if (gridTop > 0.002) this.dampGrids(this.stage('dye grid'), gridTop, bodiesOn);
    /*
      Marangoni flow (see marangoniFlux): the dye, and the mix itself, carried
      away from soap along the surface, conservatively. The mix goes second,
      reading the same soap the dye was moved by. In metres and seconds, in
      as many substeps as the grid and the step need (soapPlan, PLAN 38c).
    */
    // With alcohol on the plate (PLAN 42n-1, fluid/alcohol.ts) it evaporates first, and the flow runs at full with both pulls in its drive.
    const alc = this.alcoholDial(p, thin);
    const sp = soapPlan(alc > 0 ? 1 : soap, p.magnetSeconds, N, this.soapNums, p.soapBreakdown, this.dishMetres);
    if (alc > 0) this.evaporateAlcohol(this.stage('evaporate'), breath, p.magnetSeconds);
    if ((((!!mix && this.mixLive) || this.heatLive) && soap > 0.001) || alc > 0) this.surfaceFlow(this.stage('marangoni'), sp, soap, alc, thin ? OPEN_RIM : 0);

    /*
      Where air is, dye is not (H6 · A).

      After the advection, so the dye that moved this step is the dye the
      hole is cut from; before anything reads the plate, so nothing sees
      liquid where the bubble is. Skipped entirely when no bubble is on the
      plate, which is most looks, so the profiler reads zero there rather
      than the cost of nothing.
      It runs once more on the step the last air leaves (`air.leaving`):
      that is the step the popped bubble's hole fills from the liquid round
      it, and with no air on the plate `any` alone would skip it and leave
      the hole empty (measured: 0.00 against the pool's 2.99).

      Only off a thin gap now (PLAN 15g-8b). On a thin gap the bubble's
      liquid leaves across its cells' faces as the air arrives (the air's
      source in hsDivergence, carried per unit of liquid by airLiquid), so
      the colour goes where the liquid goes and none is deleted here. Off
      it, this stage keeps the displaced dye on the plate itself (the comment
      on `airExclude`, wgsl/fluid/gap.ts); the ring the CPU once painted back
      from a readback mirror is gone.
    */
    if (!thin && !!(this.air?.any || this.air?.leaving) && (p.bubbleClear ?? 1) > 0.001) {
      const pass = this.stage('air exclude');
      this.runAirExclude(pass, p.bubbleClear ?? 1);
    }

    /*
      The second phase, carried and kept sharp (H7).

      After the dye's own advection, on the same velocity, so the two move
      together — and before anything reads the plate, so the compositor sees
      the phase where it actually is this frame.

      The flow carries it, in flux form so none is made or lost, and its own
      pressure keeps it from packing past full. The magnet acts on the flow,
      earlier in the step.

      Skipped entirely on a plate with no phase on it, which is most looks.
    */
    if (this.phaseLive) {
      const pass = this.stage('phase');
      /*
        The window first: the advection's grid filter, the relax and the
        separation below all step aside by it.
      */
      const stand = this.ensureStand();
      if (filmOn) this.layer!.window(pass, filmMags, stand);
      else if (this.standOn) this.run(pass, 'fill', stand, list0(), this.arg8('stand clear', 0, 0, 0, 0, N, N, 0, 0));
      this.standOn = filmOn;
      // With a magnet on, the flow near it can carry the ferrofluid further
      // than one flux step may (0.45 of a cell): so in substeps.
      // And under Thin Gap, where a press moves the liquid as fast as the
      // glass comes down (a cell a step and more round a palm, lab).
      // And as many as a hand in it needs (handSubs).
      const subs = this.phaseLive && (patchPlan.anyMagnet || maze > 0.001 || thin) ? handSubs : 1;
      // A.b.z: the Rhie–Chow correction on (see phaseAdvect), which needs the
      // projection's pressure to still be the one velForced was made with.
      /*
        A.a: under Thin Gap the ferrofluid is carried as a volume, the gap
        going from what the phase last moved in to the gap now across the
        substeps (phaseAdvect), so each substep has its own arguments.
      */
      const volume = thin && this.phaseGapPrimed && p.phaseVolume !== 0 ? 1 : 0;
      /*
        And the grid-scale filter alone after each substep (phaseSeparate
        with no sharpening or tension). The Rhie–Chow correction removes
        most of what a collocated projection leaves at the finest scale;
        this takes what remains, which a maze's sharp forces otherwise drew
        as lines every other cell through the black.
      */
      const grid = this.arg8('phase grid', 0, 0, 0, 0);
      /*
        Two-phase carry on the thin gap (phaseVelocity in wgsl/fluid.ts,
        PLAN 29c-8): reconstructs the coherent drop's ferrofluid velocity
        at the trailing rim so the oil's dipole return flow cannot sweep it
        backward into the wake, while stepping aside when a labyrinth or
        standing-spike field parts the pool into narrow valleys.
      */
      if (thin) {
        if (!this.phaseVelT) {
          this.phaseVelT = this.disposer.track(this.device.createTexture({
            label: 'phase vel', size: [this.N, this.N], format: VEL,
            usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
          }));
        }
        const cohere = !this.filmHeld ? Math.max(0, 1 - 2 * maze) * (1 - spikeAmt) : 0;
        this.run(pass, 'phaseVelocity', this.phaseVelT, list2(this.ride(), this.phase.read), this.arg8('phase vel', cohere, 0, 0, 0));
      }
      /*
        Carried as a volume, in as many substeps as the step's flow needs,
        never fewer than these (phasePlan in wgsl/fluid.ts, and why: a kick's
        press drew the ferrofluid into the middle), the filter moving volume
        too (phaseGrid, and why).
      */
      if (volume) this.runPhasePlanned(pass, subs, disp, stand);
      else for (let k = 0; k < subs; k++) {
        this.runPhaseAdvect(pass, this.arg8(`phase advect ${k}`, volume, k / subs, (k + 1) / subs, REST_GAP, 0, disp / subs, 1, 0));
        this.phase.swap();
        this.run(pass, 'phaseSeparate', this.phase.write, list2(this.phase.read, stand), grid);
        this.phase.swap();
      }
      // The rest of the way with the glass's drift (driftCells), as the colour went.
      this.shiftCarried(pass, this.phase, volume ? 'volume' : 'amount');
      this.runPhaseGapSeen(pass);
      for (let k = 0; k < PHASE_RELAX; k++) {
        this.run(pass, 'phaseRelax', this.phase.write, list3(this.phase.read, stand, this.squeeze.read), none);
        this.phase.swap();
      }
      /*
        What the flux step spread of a moving edge this step, given back
        at each face (phaseCompress, PLAN 29c-1): the second-order flux the
        step's limiter withheld there, nothing where the ferrofluid is at
        rest or its profile smooth, bounded by the cells' share and room.
        The normal is read from the field blurred once here (phaseBlur),
        not blurred face by face. The thin gap's only, where it was
        measured (ferrodrag, ferropress): the deep plate's looks were
        measured with the spreading in them, and the compression at its
        first strength, run there too, broke three (spikes 2/6, maze 3/4,
        fingers 3/4 on the Mac, 2026-10-17); what the limiter's deficit,
        given back, does to them is not measured yet (PLAN 29c-1).
      */
      if (thin) {
        if (!this.phaseBlurT) {
          this.phaseBlurT = this.disposer.track(this.device.createTexture({
            label: 'phase blur', size: [this.N, this.N], format: R32,
            usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
          }));
        }
        this.run(pass, 'phaseBlur', this.phaseBlurT, list1(this.phase.read), none);
        // The faces' Courant numbers are the flux step's: the mixture's velocity,
        // which carries the share, over the substeps the carry ran (runPhaseCompress).
        this.runPhaseCompress(pass, stand, this.arg8('phase compress', PHASE_COMPRESS * (p.phaseCompress ?? 1), disp, volume, subs));
        this.phase.swap();
      }

      /*
        Cahn–Hilliard keeps the two liquids apart, maze or not: it conserves
        and it rounds. The pairwise sharpening that stood in for it without
        a maze (phaseSeparate) exchanged only along the axes, and a plate of
        drops set into blocky squares with holes punched in them. Under a
        maze field (the look's, stronger under the hand's magnet) the
        dipoles' repulsion (phaseMu's ψ term) is added.
      */
      if (!this.psi) this.psi = new PingPong(this.device, this.disposer, [this.N, this.N], R32, 'psi');
      if (!this.phaseMuT) {
        this.phaseMuT = this.disposer.track(this.device.createTexture({
          label: 'phase mu', size: [this.N, this.N], format: RG32,
          usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
        }));
      }
      if (!this.mazeKT) {
        this.mazeKT = this.disposer.track(this.device.createTexture({
          label: 'maze k', size: [this.N, this.N], format: RG32,
          usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
        }));
      }
      const psi = this.psi, mu = this.phaseMuT, mazeKT = this.mazeKT;
      if (field > 0.001) {
        const m2f = 0.16 + (HAND_SCREEN - 0.16) * spikeAmt;
        const mazeArgs = this.arg8('maze period', p.magnetX, p.magnetY, p.magnetHeight, p.magnetStrength,
          maze > 0.001 ? this.mazeMean * COIL_TESLA : 0, mazeDetailScale, m2f, mazeAlphaScale(m2f));
        this.run(pass, 'mazePeriod', mazeKT, list1(this.squeeze.read), mazeArgs);
        for (let k = 0; k < 16; k++) {
          this.run(pass, 'screenJacobi', psi.write, list3(psi.read, this.phase.read, mazeKT), none);
          psi.swap();
        }
      }
      // Paced in real seconds and grid spacing (phaseCHPlan, PLAN 9ae).
      const ch = phaseCHPlan(phaseSharpForHand(p.phaseSharp ?? 0.35, maze, spikeAmt), p.magnetSeconds, N, this.phaseNums);
      const args = this.arg8('phase ch', p.magnetX, p.magnetY, p.magnetHeight, p.magnetStrength,
        ch[1], field > 0.001 ? 0.5 + 0.5 * field : 0, MAZE_UNIFORM * maze / Math.max(field, 1e-6), p.time ?? 0);
      for (let k = 0; k < ch[0]; k++) {
        this.run(pass, 'phaseMu', mu, list3(this.phase.read, psi.read, mazeKT), args);
        // Carried as a volume, Cahn–Hilliard moves volume too (phaseCHVolume, and why).
        if (volume) this.run(pass, 'phaseCHVolume', this.phase.write, list4(this.phase.read, mu, this.squeeze.read, stand), args);
        else this.run(pass, 'phaseCH', this.phase.write, list3(this.phase.read, mu, stand), args);
        this.phase.swap();
      }
      /*
        The layer standing up round each magnet close enough (standing.ts):
        after the separation, which has stepped aside under it, so what the
        film leaves is what the plate draws and the next step carries.
      */
      if (filmOn) {
        const cRho = this.carrierRhoForFilm(p);
        for (let k = 0; k < filmMags.length; k++) {
          this.layer!.step(pass, k, filmMags[k], p.magnetSeconds ?? 1 / 60, this.phase.read, this.phase.write, this.squeeze.read, thin, cRho);
          this.phase.swap();
        }
      }
      if (maze > 0.001 || spikes) {
        // Once more on where the phase ended, for the next step's force.
        this.run(pass, 'phaseMu', mu, list3(this.phase.read, psi.read, mazeKT), args);
        this.mazeReady = true;
      }
    }

    /*
      The dye gets out of the ferrofluid's way (Ferro Pushes Dye).

      After the phase has moved for this step, so the dye is pushed from
      where the ferrofluid now is. The why, and the two exchanges, are at
      phaseDisplace in wgsl/fluid.ts. Twice a step: a finger's tip advances
      under a cell a step, and one exchange moves at most 4·DISPLACE_PUSH of
      a cell's dye, so a single pass let the tip overrun its own colour.
      Off (and not run) at 0, which is every look but the ones that ask.

      Its top, and the other dials' here: PLAN 27h-2, fluid/constants.ts.
    */
    const displace = Math.max(0, Math.min(1.2, p.phaseDisplace ?? 0));
    if (this.phaseLive && displace > 0.001) {
      const pass = this.stage('phase displace');
      const hTex = this.ensureDropDye().solve(pass, this.phase.read, this.squeeze.read);
      const nuRatio = thin ? thinGapViscosity(p.gapThickness ?? THIN_GAP_THICKNESS) / this.ferroNuFor(p) : 1;
      const slipArgs = this.arg8('drop dye slip', disp, Math.min(1, displace), nuRatio, 0);
      this.run(pass, 'dropDyeSlip', this.dye.write, list5(this.dye.read, this.ride(), this.phase.read, hTex, this.squeeze.read), slipArgs);
      this.dye.swap();
      const args = this.arg8('phase displace', DISPLACE_PUSH * displace, DISPLACE_INSIDE * displace, 0, 0);
      for (let k = 0; k < DISPLACE_ITERS; k++) {
        this.run(pass, 'phaseDisplace', this.dye.write, list4(this.dye.read, this.phase.read, hTex, this.squeeze.read), args);
        this.dye.swap();
      }
    }

    /*
      The mix: oil and water, soap, acidity (docs/physics-plan.md).

      Carried by the flow in flux form, then its own evolution: the oil
      separates from the water (Cahn–Hilliard), the soap spreads and breaks
      down, acid and base diffuse and cancel. And then what it does to the
      flow, for the next step's projection to shape: surface tension round
      the oil, Marangoni flow away from the soap, buoyancy from the dye's
      weight and the heat. The buoyancy needs no mix, but it shares the pass,
      so a plate asking for it gets an empty mix to read.
    */
    if (!!mix && this.mixLive) {
      const pass = this.stage('mix');
      if (this.mixLive) this.stepMixStage(pass, p, mix!, disp, thin, sealed, oil, sp, thin ? OPEN_RIM : 0, this.mixNums);
    }

    /*
      The poured liquids' species (PLAN 18d): carried with the colour, in
      its substeps and through the thin solve's own faces, so a pool of
      glycerine and its colour move as one and none of either is made or
      lost; and taken off where it has gone over the rim (stepSpecies). It
      does not fade (18d-2): a poured liquid leaves a dish by being flushed
      out of it as more liquid is poured in (pour, 18c). Only on a thin gap,
      the one plate whose drag a viscosity means anything to: off it, the
      CPU's body drag (lib/liquidPhase.ts) is the thickness, as before. Once
      the plate's poured share has been flushed to a millionth (speciesShare)
      the field is dropped and its stage stops running.
    */
    if (speciesOn) {
      const pass = this.stage('species');
      this.speciesDisp = disp;
      this.stepSpecies(pass, !speciesCarried);
    }
    this.lastSpeciesCarry = !speciesOn ? null : speciesCarried ? 'pair' : 'alone';

    /*
      The clear film (PLAN §20b, wgsl/film.ts).

      Laid the first step Clear Film is up, over the whole plate at its
      thickness, and raised or lowered everywhere by the difference when the
      control moves with a film on (more clear oil poured over the dish, or
      drawn off it). At 0 there is no film and nothing here runs.

      After the mix, on the same velocity the dye was carried by: the film is
      carried first, then evolved in substeps of its own time. The substeps
      share one dt (the same args each), so their uniforms are written once.
    */
    const filmWant = Math.max(0, Math.min(1, Number.isFinite(p.clearFilm) ? p.clearFilm as number : 0));
    if (filmWant <= 0.001) this.filmLaid = 0;
    if (filmWant > 0.001) {
      const pass = this.stage('film');
      const f = this.ensureFilm();
      const n = f.size[0];
      /*
        What is on the plate is what was poured, so `filmLaid` follows the
        pours, not the control: a first lay at the precursor (a fade starting
        from 0 asks for less than a film can be) records the precursor, and a
        change too small to pour this frame is kept for a later one rather
        than counted as poured. Recording the control instead lost every
        step under 1e-4 of a long fade (the film stayed thick to the end,
        then went at once) and ended a fade-in from 0 a precursor thicker
        than the same setting laid at once.
      */
      if (this.filmLaid <= 0) {
        const h = Math.max(FILM_HP, FILM_MAX * filmWant);
        { const laid = nums4(h, 0, 0, 0); this.fill(pass, f.a, laid, n); this.fill(pass, f.b, laid, n); }
        this.filmLaid = h / FILM_MAX;
      } else if (Math.abs(filmWant - this.filmLaid) > 1e-4) {
        this.run(pass, 'filmSplat', f.write, list1(f.read), this.arg8('film level', 0, 0, 0, 1, FILM_MAX * (filmWant - this.filmLaid), 0, 0, 0), n);
        f.swap();
        this.filmLaid = filmWant;
      }
      this.carryFilm(pass, f, disp * n, n);   // in the colour's planned substeps (fluid/filmCarry.ts)
      const span = FILM_RATE * Math.max(0, p.magnetSeconds ?? 1 / 60);
      const subs = Math.max(1, Math.min(FILM_SUBSTEPS, Math.ceil(span / FILM_DT)));
      const dust = this.arg8('film dust', Math.max(0, p.filmDust ?? 1), 0, 0, 0);
      const step = this.arg8('film step', Math.min(FILM_DT, span / subs), 0, 0, 0);
      for (let k = 0; k < subs; k++) {
        this.run(pass, 'filmMu', this.filmP!, list1(f.read), dust, n);
        this.run(pass, 'filmUpdate', f.write, list2(f.read, this.filmP!), step, n);
        f.swap();
      }
    }

    /*
      Oil Bodies: each liquid keeps its own colour (bodyPartition, and why).

      After the mix, so the colour is kept to where the oil is at the end of
      this step, carried and rounded. Two passes, each writing the whole dye
      and then the oil's share from the same inputs before either is
      swapped: an edge moves a fraction of a cell a step and the evening-out
      moves up to a fifth of a cell's colour to each side a pass, which in
      one pass left the water's colour a step behind a fast edge.
    */
    if (bodiesOn) {
      const pass = this.stage('bodies');
      const od = this.oilDye!;
      const reach = this.ensureReach();
      // The oil blurred wide (four 5×5 binomials: a reach of eight cells),
      // for colour astray from its liquid to find the way back.
      this.run(pass, 'mixSmooth', reach.write, list1(mix!.read), none);
      reach.swap();
      for (let k = 1; k < BODY_REACH_BLURS; k++) {
        this.run(pass, 'mixSmooth', reach.write, list1(reach.read), none);
        reach.swap();
      }
      const inside = (p.bodyInside ?? bodyInside(p.dt, n2, this.dishMetres)) * bodies;
      const tint = this.arg8('bodies dye', BODY_EVEN * bodies, BODY_HAND * bodies, inside, 0, BODY_DRIFT * bodies);
      const share = this.arg8('bodies oil', BODY_EVEN * bodies, BODY_HAND * bodies, inside, 1, BODY_DRIFT * bodies);
      for (let k = 0; k < BODY_PASSES; k++) {
        this.run(pass, 'bodyPartition', this.dye.write, list4(this.dye.read, od.read, mix!.read, reach.read), tint);
        this.run(pass, 'bodyPartition', od.write, list4(this.dye.read, od.read, mix!.read, reach.read), share);
        this.dye.swap();
        od.swap();
      }
    }

    /*
      The reactions: BZ's spirals and Liesegang's rings, each in a gel on a
      grid of its own (see gridSplat). Several small steps a frame: the
      Oregonator is stiff, and its step has to stay near a hundredth of its
      own time. A gel does not flow, which is the point of one: the bands
      are laid where the front was, and stay.
    */
    const bz = Math.max(0, Math.min(1, p.bzReaction ?? 0));
    const lies = Math.max(0, Math.min(1, p.liesegang ?? 0));
    const rxn = this.rxn;
    if (!!rxn && this.rxnLive && bz > 0.001) {
      const pass = this.stage('bz');
      const r = rxn!;
      // The reaction's own time this step, in substeps of at most 0.01 (the
      // Oregonator is stiff). BZ Reaction is how strongly it is drawn, not
      // how fast the chemistry runs: it scaled the steps, so the one knob
      // that shows the reaction also sped it up twelvefold.
      const units = BZ_PER_SECOND * Math.max(0, Math.min(0.1, p.magnetSeconds ?? 1 / 60));
      const steps = Math.max(1, Math.ceil(units / 0.01));
      const args = this.arg8('bz step', units / steps, 0, BZ_GRID, 1.0);
      for (let k = 0; k < steps; k++) {
        this.run(pass, 'rxnStep', r.write, list1(r.read), args, BZ_GRID);
        r.swap();
      }
    }
    const gel = this.lies;
    if (!!gel && this.liesLive && lies > 0.001) {
      const pass = this.stage('liesegang');
      const l = gel!;
      const args = this.arg8('lies step', 0.01, 0, LIES_GRID, 0);
      const steps = Math.max(1, Math.round(24 * lies));
      for (let k = 0; k < steps; k++) {
        this.run(pass, 'liesStep', l.write, list1(l.read), args, LIES_GRID);
        l.swap();
      }
    }

    // 9.5. Sharpen what the advection and the diffusion softened
    if (p.sharpness > 0.0001) {
      {
        const pass = this.stage('sharpen');
        this.run(pass, 'sharpenDye', this.dye.write, list1(this.dye.read), none);
        this.dye.swap();
      }
    }

    // 9.6. Pigment coordinates ride along with the dye
    if (this.grain) {
      {
        const pass = this.stage('grain');
        this.run(pass, 'advect', this.grain!.write, list3(this.grain!.read, this.velForced, this.sampler), this.arg8('advect grain', disp, 0, 0, 0));
        this.grain!.swap();
        const before = this.grainAge;
        this.grainAge = (this.grainAge + p.dt) % GRAIN_PERIOD;
        // Crossed nought: the age wrapped (or, were it ever below nought, came up through it).
        const keepA = ((before < 0 && this.grainAge >= 0) || this.grainAge < before) && this.grainAge < GRAIN_PERIOD * 0.5 ? 0 : 1;
        const keepB = before < GRAIN_PERIOD * 0.5 && this.grainAge >= GRAIN_PERIOD * 0.5 ? 0 : 1;
        if (keepA === 0 || keepB === 0) {
          this.run(pass, 'seedGrain', this.grain!.write, list1(this.grain!.read), this.arg8('grain keep', keepA, keepB, 0, 0));
          this.grain!.swap();
        }
      }
    }

    /*
      9b. The dye's weight on a level plate (PLAN 18m, wgsl/slump.ts): a pool
      of ink sinks to the lower glass and runs out along it under the clear
      liquid. Its own pass, apart from 'dye diffuse' (the blur 18h replaces
      with the real rates), so the two can change apart.
    */
    const slump = thin ? slumpPlan({ seconds: p.magnetSeconds, thickness: p.gapThickness, dyeWeight: p.solutalBuoyancy, upright: p.plateUpright, oilSigma: this.mixLive && (p.oilTension ?? 0) > 0.001 ? this.oilSigma : 0 }, this.N, this.coverGap, this.dishMetres) : null;
    if (slump && this.pipelines.startsBuilt(slumpBuilds(this.dyeFormat)) && (!bodiesOn || this.pipelines.startsBuilt(disperseBuilds(this.dyeFormat)))) this.stepSlump(this.stage('slump'), slump, mix && this.mixLive ? mix.read : this.blank('rgba'), bodiesOn);

    // 10. Decay: damping, the speed limit, evaporation, the cap, heat decay
    // Oil Bodies: water's share only (decayKernel).
    {
      const pass = this.stage('decay');
      const od = bodiesOn && this.oilDye && this.pipeline('decayBodies', this.oilDye.read.format) ? this.oilDye : null;
      const air = this.air?.any;
      const a = this.arg8('decay', this.boilLive ? 1 : 0, air ? Math.max(0, Math.min(1, p.bubbleClear ?? 1)) : 0, 0, 0);
      const airField = air ? this.air!.field : this.blank('rgba');
      if (od) this.runTo(pass, 'decayBodies', dsts3(this.dye.write, this.vel.write, od.write), list5(this.dye.read, this.vel.read, this.squeeze.read, airField, od.read), a);
      else this.run2(pass, 'decay', this.dye.write, this.vel.write, list4(this.dye.read, this.vel.read, this.squeeze.read, airField), a);
      this.dye.swap(); this.vel.swap(); od?.swap();
    }

    if (this.carrierWetWanted(p)) this.stepCarrierWet(this.stage('carrier wet'), p, thin);

    // What the plate draws from all of it, once the step has settled it.
    {
      const pass = this.stage('view');
      this.finishWet(pass, thin);
      this.packView(pass, p.meniscus);
    }

    this.stagePass?.end();
    this.stagePass = this.stageEnc = null;

    /*
      And the particles, after everything that moves the field they ride.

      In this encoder, not one of their own: they read `velForced` and the
      dye as the stages above have just left them, and a separate submit
      would put a frame of slack between the flow and what is carried by it.
    */
    this.stepParticles(enc, p);

    // What the carries' plan said, for the governor (reads.ts, PLAN 53-2).
    this.askCarry(enc, p.magnetSeconds);
    this.profiler.resolveInto(enc);
    this.submit(enc);
    this.profiler.afterSubmit();
    this.hearCarry();
    startLaterPrepare(this.device);
  }

  /**
   * Whether this step runs the plate as a Hele-Shaw cell (PLAN §18a). It
   * needs the multigrid's levels, which every grid the ladder builds has.
   */
  private thinGapOn(p: GpuStepParams): boolean {
    const want = (p.thinGap ?? 0) > 0.5 && this.mg.length > 0;
    if (want && !this.hsReady) {
      /*
        Built ahead at the opening (prepare), which is every look's now: the
        first step is a thin one. Asking prepareThinGap here would find them
        built but say so only after an await, and the first steps would run
        the old way meanwhile, asking for the old plate's pipelines. Under
        `?prepare=0` they are built on this frame, as everything there is.
      */
      if (!WebGPUFluid.buildAhead || this.thinBuilt()) { this.hsReady = true; return true; }
      void this.prepareThinGap();
      return false;
    }
    if (!want && !this.oldReady) {
      /*
        Turned off in a show that opened thin: the old plate's pipelines were
        not built (prepare), so the plate stays thin while they build, as it
        stays old while the thin gap's build in the other direction. Built
        already when the look opened with it off; built on this frame under
        `?prepare=0`, and when the plate cannot run thin either (a new
        device's first steps before its thin gap is built: the stop the
        opening's list exists to prevent, which the re-laid opening's own
        list should have spared it).
      */
      if (!WebGPUFluid.buildAhead || this.oldBuilt()) { this.oldReady = true; return false; }
      void this.prepareOldPlate();
      if (this.hsReady && this.mg.length > 0) return true;
      this.oldReady = true;
    }
    return want;
  }

  /**
   * The thin gap's pipelines, built off the frame one at a time, the first
   * time it is asked for in a show that opened with it off; the plate runs
   * the old way until they are in. A look that opens on a thin gap, which is
   * every look since the owner picked every look (2026-10-03), has them
   * built before its first step instead (`prepare`, and thinGapOn).
   *
   * Not behind the show for one that opened with it off. Behind the show a
   * compile costs the frames it takes (gpu/prepare.ts): the page draws
   * between compiles, not during them, so every pipeline there is paid for
   * by every show's first seconds, and on a slow runner the WebGPU smoke's
   * "the stage starts" (thirty frames in thirty seconds) went red with these
   * twelve of them added (run 36367898896: 31 frames drawn by 37 s after load, where
   * another PR's green run that hour had drawn 852; that runner was slow
   * all round, so how much was these twelve is not known). A show that
   * opened with Thin Gap off and never turns it on should not pay for it;
   * one that turns it on runs the old way for as long as its compiles take
   * (fifteen with the carries' substeps and their plan: about three and a
   * half seconds at prepare.ts's 0.23 s each on CI's Mac), rather than
   * stopping on the frame to build them.
   */
  prepareThinGap(): Promise<void> {
    if (!this.hsBuilding) {
      this.hsBuilding = (async () => {
        // The kernels; the snapshot before the forces and the copy the dye
        // rides, both into the velocity's format; the dye's carry in substeps.
        for (const [key, code] of [...WebGPUFluid.thinBuilds(this.dyeFormat), ...slumpBuilds(this.dyeFormat)]) await this.pipelines.prepareCompute(key, code);
        for (const name of THIN_GAP_LATER_KERNELS) await this.pipelines.prepareCompute(`${name}:thin`, kernel(name, 'rgba16float'));
        // And the oil's (carryPlan), which only a look with the mix asks for.
        await this.pipelines.prepareCompute('mixAdvectSub:rgba32float', kernel('mixAdvectSub', 'rgba32float'));
        this.hsReady = true;
        for (const [key, code] of WebGPUFluid.driftBuilds(this.dyeFormat)) await this.pipelines.prepareCompute(key, code);
        for (const [key, code] of airEdgeBuilds(this.dyeFormat)) await this.pipelines.prepareCompute(key, code);
        await this.buildStir();
        await this.pipelines.prepareCompute('hsLiftSource:thin', WebGPUFluid.liftCode('hsLiftSource'));
        await this.pipelines.prepareCompute('hsLiftRelaxOil:thin', WebGPUFluid.liftCode('hsLiftRelaxOil'));
      })();
    }
    return this.hsBuilding;
  }

  /** The old plate's pipelines, built off the frame when Thin Gap is first turned off in a show that opened thin (thinGapOn). */
  prepareOldPlate(): Promise<void> {
    if (!this.oldBuilding) {
      this.oldBuilding = (async () => {
        for (const [key, code] of WebGPUFluid.oldPlateBuilds(this.dyeFormat)) await this.pipelines.prepareCompute(key, code);
        await this.pipelines.prepareCompute('mixAdvect:rgba32float', kernel('mixAdvect', 'rgba32float'));
        this.oldReady = true;
      })();
    }
    return this.oldBuilding;
  }

  private oldBuilt(): boolean {
    return WebGPUFluid.oldPlateBuilds(this.dyeFormat).every(([key, code]) => this.pipelines.hasCompute(key, code));
  }

  /** Whether every pipeline a thin step needs is already built (at the opening, by prepare). */
  private thinBuilt(): boolean {
    return WebGPUFluid.thinBuilds(this.dyeFormat).every(([key, code]) => WebGPUFluid.thinSpares(key, this.dyeFormat) || thinWaits(key, this.dyeFormat) || this.pipelines.hasCompute(key, code));
  }
}
