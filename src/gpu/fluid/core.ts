/**
 * The bottom of the WebGPU solver's class chain (PLAN 19ai-7; the map is at the top of
 * `gpu/fluid.ts`): every field, in the order it was declared, so the fields are made in the
 * order they always were; the constructor; and `clear`, which it calls, with its helpers.
 */

import { Disposer, GpuProfiler, PingPong, PipelineCache, ReadbackRing, bindGroup } from '../kit';
import { KERNEL_SLOTS, KernelPass } from './kernelPass';
import { kernel } from '../wgsl/fluid';
import { STATS_GROUPS } from '../wgsl/stats';
import { ONE_PASS_N } from '../wgsl/thinCoarse';
import type { SloshDrive } from '../../lib/slosh';
import { WebGPUSlosh } from '../slosh';
import type { SoapFilmPlate } from '../soapFilmPlate';
import type { TankPlate } from '../tankPlate';
import type { FaradayPlate } from '../faraday';
import { SurfaceHeight } from '../surfaceHeight';
import type { GlowPlate } from '../glow';
import type { NematicPlate } from '../nematicPlate';
import type { PolymerPlate } from '../polymerPlate';
import type { SonoPlate } from '../sonoPlate';
import type { CornstarchPlate } from '../cornstarchPlate';
import { RimRead } from '../rimRead';
import { ReadGate } from '../readGate';
import { WebGPUParticles } from '../particles';
import { WebGPUAir } from '../air';
import { StandingFilm } from '../standing';
import { DropDye } from './dropDye';
import { RowUploads } from '../../lib/deltaRows';
import { carrySubstepsAt, carryShareOf, CARRY_SHARE_MOST, CARRY_PAIRS, OIL_TENSION_SIGMA, REST_GAP, MG_CYCLES, DIV_GROUPS, LIES_B0, BZ_GRID, LIES_GRID, VEL, R32, RGBA32, SIM_FLOATS, dishMetresOf, type GroupNode, type FieldStats } from './constants';
import { armsAtRest } from './filmArmsState';

export class FluidCore {
  readonly N: number;
  readonly L: number;
  /**
   * How wide the plate this solver simulates is, in metres, set when the
   * solver is made and fixed for its life (PLAN 58-2). Every quantity the
   * solver holds in real units (a surface tension, a viscosity, a
   * diffusivity, the capillary length, a film's thickness) reaches its
   * cells through this one number: a cell is `dishMetres / N` across.
   *
   * It was the compile-time PLATE_METRES (0.2 m, the clock glass on the
   * overhead projector's stage) read straight from every pass. That made the
   * whole solver one scale: on a 192 grid a cell is about a millimetre, so
   * water's capillary length (2.7 mm) spans under three cells, and no zoom
   * of the picture can show a meniscus, a bead's neck or a thin film's edge
   * that the grid never resolved. Macro (PLAN 58-3) is a second solver over
   * a field about 25 mm across, where the same 2.7 mm spans about twenty
   * cells and those things are simulated rather than magnified. Both run
   * the same kernels, so the width is a field, not a second build.
   *
   * It reaches WGSL as `S.dish` (Sim slot 58) and never as text spliced
   * into a kernel: the pipeline cache is one per device (PipelineCache.for),
   * shared by every solver on it, so a width baked into the source would
   * make two solvers of different sizes share whichever compiled first.
   * The default is PLATE_METRES, so a solver made without it is the plate
   * every look was tuned on, number for number.
   */
  readonly dishMetres: number;
  /** The most substeps the thin gap's carries take on this grid in a sixtieth of a second (carrySubstepsAt, PLAN 47p-7c-2w-d): the cap the governor hears. */
  readonly substepCap: number;
  /**
   * The most any step takes on this grid, a step at thirty's (twice a
   * sixtieth's, PLAN 46e-7e-3), and its pairs after the first: what the
   * carries' buffers, the pairs' indirect slots and the kernels' names are
   * made for, once a solver.
   */
  readonly substepMost: number;
  readonly substepPairs: number;
  /** This step's most (`substepCap` times the step's share of a sixtieth, `stepCap`), what carryPlan counts a capped step against. */
  protected capNow: number;
  /** The pairs this step encodes, of `capNow`'s (carryPairsFor; chosen at the head of each step from what the carries last asked, reads.ts). */
  protected pairsNow = CARRY_PAIRS;
  /** The substeps this step's carries can take at the most: the first, and the pairs encoded. */
  get substepsNow(): number { return 1 + 2 * this.pairsNow; }
  /** The step's most substeps from its real seconds (PLAN 46e-7e-3): a sixtieth's cap times its share of one, twice at thirty, sixty's above it. */
  protected stepCap(seconds: number | undefined): void {
    this.capNow = carrySubstepsAt(this.N, carryShareOf(seconds));
  }
  protected readonly M: number;
  protected readonly disposer = new Disposer();
  protected readonly pipelines: PipelineCache;
  protected readonly groups = new Map<string, GPUBindGroup>();
  protected readonly dyeFormat: GPUTextureFormat;

  protected readonly dye: PingPong;
  public chem: PingPong | null = null;
  public chemLive = false;
  /**
   * The plate's dye while a print is drawn: the dye in the solver with the
   * print laid over it (depositChem). Separate from the dye so the print is a
   * picture of the reaction as it stands, never a thing the flow carries or
   * the dye accumulates, and so liquid poured on the plate stays in the
   * solver as poured (PLAN 26d-3). Null until the first print.
   */
  protected printDye: GPUTexture | null = null;
  protected printLive = false;
  /** Turing Reagent has been poured since the chemistry was last cleared: the reaction runs on it even on a look without Chemistry. */
  public reagentLive = false;
  protected readonly liquids0: PingPong;
  protected readonly liquids1: PingPong;
  protected readonly vel: PingPong;
  protected readonly squeeze: PingPong;
  /** The plate shape the gap was last laid at; a change re-seeds it. */
  protected lastCurve: number | null = null;
  /** Grooved Glass as the gap last had it laid (gapShape). */
  protected lastGroove = 0;
  /** The cover glass's gap on its liquid, in gap units (0.03 is 2 mm): the uniform S.cover, stepped by fluid/cover.ts (PLAN 38r-5). */
  protected coverGap = REST_GAP;
  protected readonly phase: PingPong;
  /**
   * The pressure, in a storage buffer rather than a texture (H2).
   *
   * Red-black Gauss-Seidel updates a cell in place, and a shader cannot
   * write a texture it is also reading — read-write storage textures need a
   * language extension that is not broadly available. A storage buffer can,
   * everywhere, and the pressure is a single scalar per cell, so nothing is
   * lost by keeping it as one.
   */
  protected readonly press: GPUBuffer;
  /** The multigrid's coarse levels (level 0 is `press` itself): each half the size of the one above. */
  protected readonly mg: { n: number; p: GPUBuffer; b: GPUBuffer }[] = [];
  /** The index in `mg` of the first level both solves run in one pass (wgsl/thinCoarse.ts, PLAN H2c-1; wgsl/fluid/mgTail.ts, H2c-1b), or -1. */
  protected tailLevel = -1;
  /** Both solves' coarse levels in one pass; false runs them level by level, for `npm run onepass` only. */
  onePass = true;
  /** Each level's first sweep reads a zero guess in place of an `mgZero` dispatch (H2c-3); false zeroes first, for `npm run foldzero` only. */
  foldZero = true;
  /** Treat every 8x8 tile as holding air and turn off `airDonor`'s empty-film return; read each step for `npm run airoffair` only. */
  airAllTiles = false;
  /** How the projection solves: multigrid V-cycles (the show), or the sweeps alone (kept for A/B checks). */
  pressureSolver: 'multigrid' | 'sweeps' = 'multigrid';
  protected readonly cur: PingPong;
  protected readonly curP: PingPong;
  /** The spun dish's swirl, on the current's grid, and its projection's pressure and divergence (spinSwirl). */
  protected readonly swirl: PingPong;
  protected readonly swirlP: PingPong;
  protected readonly swirlDiv: GPUTexture;
  /** Whether the swirl holds anything: it is added to the flow only while it does. */
  protected swirlLive = false;
  /** Seconds the swirl runs on after its forcing stops, so what it made can die away. */
  protected swirlTail = 0;
  readonly swirlCount = { steps: 0, ran: 0 };
  protected readonly grain: PingPong | null;
  protected readonly div: GPUTexture;
  /*
    What divergence writes, before its plate mean is taken off into `div`
    (divTiles, divFold, divCentre in wgsl/fluid.ts): the partial sums, and
    the mean itself.
  */
  protected readonly divRaw: GPUTexture;
  protected readonly divPartials: GPUBuffer;
  protected readonly divMean: GPUBuffer;
  protected readonly curDiv: GPUTexture;
  protected readonly velForced: GPUTexture;
  /**
    The slosh dish (PLAN 18a-13, 18a-13a, 18a-13d): two-layer shallow water on
    the GPU (gpu/slosh.ts), made the first time the visualizer drives it and
    stepped on this solver's encoder before the solve while it is driven
    (`setSlosh`). `sloshTex` is its flow while it is, and null otherwise, and
    the thin stage then copies the gap's velocity exactly as it always did.
  */
  protected slosh: WebGPUSlosh | null = null;
  protected sloshDrive: SloshDrive | null = null;
  /** The dish is to be laid level before its next step: it was driven by nothing for a while, or has just been made. */
  protected sloshLevel = true;
  protected sloshTex: GPUTexture | null = null;
  /** The frame's soap film (PLAN 32d, gpu/soapFilmPlate.ts): made when Soap Film is first up, null on every other look. */
  protected soapPlate: SoapFilmPlate | null = null;
  /** The tank's side view (PLAN 47n), made while Tank is up. */
  protected tankPlate: TankPlate | null = null;
  /** The shaken dish's standing waves (PLAN 48f), made while Shaker is up. */
  protected faradayPlate: FaradayPlate | null = null;
  /** The same dish with cornstarch in it (PLAN 34a-22d, gpu/cornstarchPlate.ts), made in the water's place while Shear Thickening is up too. */
  protected cornPlate: CornstarchPlate | null = null;
  /** What the shaker shakes: one liquid or the other. */
  protected get shaken(): FaradayPlate | CornstarchPlate | null { return this.cornPlate ?? this.faradayPlate; }
  /** Free-surface and oil-layer height field `h` in metres (PLAN 31s-1). */
  protected surfaceHeight: SurfaceHeight | null = null;
  /** The water's glow (PLAN 48c, gpu/glow.ts), made while Glow is up. */
  protected glowPlate: GlowPlate | null = null;
  /** Lazy 2D Q-tensor active nematics pass (PLAN 34a-18, gpu/nematicPlate.ts), made only while Active Nematic is up. */
  protected nematicPlate: NematicPlate | null = null;
  /** The elastic liquid's stress (PLAN 34a-22-polymer, gpu/polymerPlate.ts), made only while Physics Lens 2 shows. */
  protected polymerPlate: PolymerPlate | null = null;
  /** The sound in the dish and its glowing bubbles (PLAN 34a-22-sonoluminescence, gpu/sonoPlate.ts), made only while Physics Lens 9 shows. */
  protected sonoPlate: SonoPlate | null = null;
  /** Plankton pours laid before GlowPlate is created, drained onto it on its first step (PLAN 48c-1). */
  protected pendingPlankton: { x: number; y: number; r: number; take: number; plankton: number; push: boolean }[] = [];
  /** The plate's boiling vapour fraction (.r) and float32 temperature (.g, °C above T_AMBIENT) field (`rg32float`, PLAN §36e-2), per-cell nucleation superheat, and uniform buffer. */
  protected boilAlpha: PingPong | null = null;
  protected boilSites: GPUBuffer | null = null;
  protected boilUni: GPUBuffer | null = null;
  protected readonly boilUniData = new ArrayBuffer(112);
  protected readonly boilUniF = new Float32Array(this.boilUniData);
  protected readonly boilUniU = new Uint32Array(this.boilUniData);
  protected boilLive = false;
  /**
   * A bottle's liquid has been poured since the last clear (addLiquidDrop),
   * so `liquids0` and `liquids1` hold something for a step to act on
   * (stepLiquids, PLAN 15e-1). False on a plate of plain dye, which then
   * runs neither of that pass's two dispatches, and does not carry the two
   * fields either (carryLiquids, PLAN 46g): addLiquidDrop is their one
   * writer, and it is cleared where both halves of each pair are zeroed.
   */
  protected liquidsLive = false;
  protected boilFresh = false;
  protected boilTail = 0;
  /** Rolling counter seeding stochastic temperature rounding in `deltaFold` (PLAN 38f-3c). */
  protected heatFoldSeq = 0;
  /** velForced less the glass's drift this step, when there is one (driftCells): what the thin carries ride. */
  protected readonly velRide: GPUTexture;
  protected readonly scratchA: GPUTexture;
  protected readonly scratchB: GPUTexture;
  protected readonly readTarget: GPUTexture;
  protected readonly deltaDyeTex: GPUTexture;
  protected readonly deltaVelTex: GPUTexture;
  protected readonly deltaMulTex: GPUTexture;
  protected readonly cpuDyeTex: GPUTexture;
  protected readonly cpuVelTex: GPUTexture;
  protected readonly cpuMulTex: GPUTexture;
  protected splatBuf: GPUBuffer | null = null;
  protected readonly splatArgs: GPUBuffer;
  protected readonly statsArgs: GPUBuffer;
  protected readonly statsPartials: GPUBuffer;
  protected readonly statsResult: GPUBuffer;
  protected readonly statsRing: ReadbackRing;
  protected statsFresh = false;
  protected statsLatest: FieldStats = { meanDensity: 0, meanColor: [0, 0, 0], maxDensity: 0, maxSpeed: 0, maxVx: 0, maxVy: 0, at: -1 };

  protected readonly sim: GPUBuffer;
  protected readonly simData = new ArrayBuffer(SIM_FLOATS * 4);
  protected readonly simF = new Float32Array(this.simData);
  protected readonly simI = new Int32Array(this.simData);
  /** What the `sim` buffer was last given, as bits (`simWrite`), and whether it has been given anything. */
  private readonly simBits = new Uint32Array(this.simData);
  private readonly simHeld = new Uint32Array(SIM_FLOATS);
  private simWritten = false;
  /** One small uniform for each call site that needs its own numbers within a step. */
  private readonly args = new Map<string, { buf: GPUBuffer; last: Float32Array; bits: Uint32Array; written: boolean }>();
  protected readonly sampler: GPUSampler;

  protected readonly rbRow: number;
  protected readonly rbRings: { dye: ReadbackRing; vel: ReadbackRing };
  protected readonly rbDye: Float32Array;
  /** The reading `rbDye` holds: the ring's sequence when it was copied in, not when the next one landed. */
  protected rbDyeSeq = -1;
  protected readonly rbVel: Float32Array;

  protected grainAge = 0;
  protected heatSeconds = 0;
  protected disposed = false;
  /** Per-pass GPU times under ?debug. */
  readonly profiler: GpuProfiler;
  /**
   * Time a step stage by stage instead of as one number (H0).
   *
   * A step is one compute pass carrying one timestamp pair, so what comes
   * back is 9 ms for about a hundred dispatches and no way to tell which of
   * them it is. `timestampWrites` is per pass, so the only way to ask is to
   * open a pass per stage — which costs a little, and is why this is off
   * unless something asks for it (`?stages`, or
   * `chromaglassDebug().webgpu.stageTimings(true)`).
   *
   * Splitting is safe: WebGPU orders dispatches within a pass and between
   * passes alike, so the same work happens in the same order either way.
   * What changes is about a dozen pass boundaries per step, which is what
   * makes the total under this flag a little higher than the real one — read
   * the shares, not the sum.
   */
  stageTimings = false;
  /** The step's encoder while each stage has its own pass (`stageTimings`), and the pass the stages encode into; null between steps. */
  protected stageEnc: GPUCommandEncoder | null = null;
  protected stagePass: GPUComputePassEncoder | null = null;
  /** Each kernel of a stage in a pass of its own while `stageTimings` is on (`?stages=kernels`, `kernelPass.ts`); null unless the solver was built for it. */
  readonly kernels: KernelPass | null;

  /**
   * The pass a named stage of `step` encodes into: one pass, or one per stage.
   *
   * Off (the show), every stage goes into a single compute pass with one
   * timestamp pair around it, the cheapest thing to submit, and this hands
   * that pass back. On (`stageTimings`), each named stage gets its own pass
   * and its own pair, so the profiler can say which of the hundred-odd
   * dispatches the time is in: this ends the stage before and opens the
   * next. The same dispatches in the same order either way; nothing but
   * stages is encoded between the first and the step's close of the last,
   * so a stage's pass can stay open until the next stage asks.
   *
   * A stage with nothing to do must not ask (the `if` round it in `step`).
   * A pass that dispatches nothing still takes a timestamp pair, which gives
   * no usable interval: the profiler's sanity check rejects it and leaves
   * the label at whatever it last read. So turning dye diffusion off skipped
   * four Jacobi passes, the solver took 14% more steps a second, and the
   * profiler went on reporting the stage at 1.31 ms. Not opening the pass
   * lets the entry decay to zero, which is the truth.
   *
   * A method and not an arrow in `step` (PLAN 46v-2): the stages were
   * forty-three `stage('…', (pass) => …)` arrows, a new function object each
   * every step, over a heap context holding the locals they shared.
   * `npm run encode` holds `step` to no function made at all.
   */
  protected stage(label: string): GPUComputePassEncoder {
    const enc = this.stageEnc;
    if (!enc) return this.stagePass!;
    this.stagePass?.end();
    if (this.kernels) return (this.stagePass = this.kernels.begin(enc, label));
    return (this.stagePass = enc.beginComputePass({ label, timestampWrites: this.profiler.pass(label) }));
  }
  /**
   * Dye carried by particles (H1, `gpu/particles.ts`), or null until a step
   * asks for some. Built on demand and released when the amount goes back to
   * 0: a population at this grid is several megabytes, and every look made
   * before H1 wants none of it.
   */
  protected particles: WebGPUParticles | null = null;
  /** The air field (H6): where the bubbles are, so the dye can be taken out of it. */
  protected air: WebGPUAir | null = null;
  /** The plate's sums of displaced dye and `airExclude`'s rise and fill from them (PLAN 38h-16f). */
  protected airLiftBuf: GPUBuffer | null = null;
  /** For each cell, the liquid that stands in it before the levelling and the liquid that should (wgsl/fluid/airLevels.ts). */
  protected airWet: GPUBuffer | null = null;
  /** How hard the arriving air pushes the liquid aside (H6); 0 switches it off. */
  protected airPush = 0;
  /** Whether any of the second phase is on the plate; nothing runs without it. */
  protected phaseLive = false;
  /** Incremented whenever `clearPhase` runs so coarse async phase reads drop stale landings. */
  protected phaseClears = 0;
  /*
    The liquids' own physics and chemistry (docs/physics-plan.md), made only
    when a look uses them: the mix (oil, surfactant, acidity, and the oil's
    chemical potential) and the reactions (BZ's two species, the Liesegang
    reagent and its precipitate). 16 bytes a texel each, so a plate that
    never pours any pays nothing.
  */
  protected mix: PingPong | null = null;
  /** Contact water-film drainage progress u in [0, 1] (PLAN 47z-3 / 28k-2), lazy on first active Film Hold. */
  protected filmDrain: PingPong | null = null;
  protected filmDrainLive = false;
  /*
    The clear film (PLAN §20b): thickness and solvent, on its own grid
    (FILM_GRID, at most the solver's), and its pressure, made the first step
    a plate asks for a film. filmLaid is the Clear Film it was laid at, 0
    while there is none on the plate (and nothing of it is run).
  */
  protected film: PingPong | null = null;
  protected filmP: GPUTexture | null = null;
  protected filmLaid = 0;
  /** The film's galaxy: its clock and the music's strikes on it (fluid/filmArms.ts). */
  protected armsLive = armsAtRest();
  /*
    The thin-gap solver's own storage (PLAN §18a), made the first time a
    plate is stepped with Thin Gap on: the velocity before the step's forces,
    the mobility a cell (row-major, negative past the rim), and the mobility
    on each coarse level of the multigrid.
  */
  protected hsPrev: GPUTexture | null = null;
  /** The velocity after the step's body forces (hsPrep reads them apart from the stirring), made with hsPrev. */
  protected hsMid: GPUTexture | null = null;
  /** What the step's hsPrep reads as the velocity after the body forces: hsMid, or hsPrev when no body force ran. */
  protected hsMidNow: GPUTexture | null = null;
  protected hsMob: GPUBuffer | null = null;
  /** The share of each cell's viscosity the shear has taken (PLAN 53-17, wgsl/thinShear.ts): N² floats, 0 at rest. */
  protected hsShear: GPUBuffer | null = null;
  /** Separate per-cell thinned share for poured shear-thinning liquids (PLAN 37x-12a): N² floats, allocated on first such pour. */
  protected hsShearPoured: GPUBuffer | null = null;
  /** 16-byte zero storage stand-in bound when no shear-thinning liquid is poured. */
  protected blankShearBuf: GPUBuffer | null = null;
  protected hsLiftSrc: GPUBuffer | null = null;
  protected hsLiftPsi: GPUBuffer | null = null;
  protected hsLiftB: GPUBuffer | null = null;
  /** The sealed bottle's (PLAN 27f-9): the weight's right-hand side and its Ψ, on the lift's grid. */
  protected hsSealSrc: GPUBuffer | null = null;
  protected hsSealPsi: GPUBuffer | null = null;
  /** Turbulence's closed stir on the thin gap (PLAN 18a-25): its right-hand side and Φ, on the lift's grid. */
  protected hsStirSrc: GPUBuffer | null = null;
  protected hsStirPsi: GPUBuffer | null = null;
  protected liftN = 2;
  protected hsP: GPUBuffer | null = null;
  /**
   * The thin solve's faces as the flow's state (PLAN 18a-8, wgsl/thinFlow.ts): each cell's east and
   * north face velocity as hsGradient left them, and what the step's u* would carry through each.
   */
  protected hsFlow: GPUBuffer | null = null;
  protected hsFlowStar: GPUBuffer | null = null;
  /** The warm start's sums and fit, and the step before last's P (wgsl/thinWarm.ts, PLAN 38r-12). */
  protected hsWarm: GPUBuffer | null = null;
  protected hsP2: GPUBuffer | null = null;
  /** The Krylov step's start, last direction and sums (wgsl/thinKrylov.ts, PLAN 48t-9). */
  protected hsKrylovX: GPUBuffer | null = null;
  protected hsKrylovD: GPUBuffer | null = null;
  protected hsKrylovK: GPUBuffer | null = null;
  /** Whether the thin gap's pipelines are built (prepareThinGap), and the build under way. */
  protected hsReady = false;
  protected hsBuilding: Promise<void> | null = null;
  /** And the old plate's (prepareOldPlate), which a show that opens on a thin gap builds only when Thin Gap is turned off. */
  protected oldReady = false;
  protected oldBuilding: Promise<void> | null = null;
  protected hsMobC: GPUBuffer[] = [];
  protected hsFaceC: GPUBuffer[] = [];
  /** The gap as the last thin step left it, a cell at a time: its change is the press (hsDivergence). */
  protected hsGap: GPUBuffer | null = null;
  /** The carries' plan on a thin gap (carryPlan): the step's largest Courant number, the pairs' indirect dispatches, and 1/n, n and that number. */
  protected carryMost: GPUBuffer | null = null;
  protected carryInd: GPUBuffer | null = null;
  protected carrySub: GPUBuffer | null = null;
  /** Each cell's east and north face as the carries cross them, and the solve's P, kept by carryCourant for the step's planned carries (PREBUILT_FACE, PLAN 52-13a-1). */
  protected carryFaces: GPUBuffer | null = null;
  /*
    The glass's drift (PLAN 27a-1, 27a-4). A glass sliding over the film
    (Plate Rock's cover, Glass Smear) drags the whole of it toward half its
    speed, so the liquid goes across the plate together, a few cells a step:
    1.3, 2.8 and 5.0 on a 384² solver at Plate Rock 0.2, 0.45 and full with
    the band playing. The carries take as many substeps as their fastest
    face needs (carryPlan, CARRY_COURANT), so that drift alone asked for
    four, eight and thirteen of every carry where a rock without the glass
    asked for one, and with the band on the Mac the plate drew 10 to 21
    frames a second against 26 to 32 (`npm run renders` on main's deploy of
    10-10, which is why #340 took the glass out).

    A drift the whole plate shares is no reason to cut the step up: the
    substeps are there for flow that varies from cell to cell, where a carry
    that oversteps a face piles or tears what it carries. So the carries
    ride the flow less the drift (velRide, driftOff in wgsl/fluid.ts), the
    flow as seen from a frame going with the film, and take only the
    substeps what is left asks for; then each carried field is moved with
    the drift (driftShift): its whole cells by a shift, which is exact, and
    the fraction left, under half a cell, by one step of the carries' own
    limited flux. The two make one carry split in two, with the splitting's
    error the change across the flow's own variations over the drift's few
    cells: none on an even drift, and small beside the carry's own limiter
    where the flow round a press or a finger varies.

    The drift is the liquid's own speed under the glass, not the glass's:
    in the film the liquid comes up to the glass's pull in the drag time
    ρh²/12μ (hsPrep's implicit drag), so glassFlow follows the pull the same
    way, at the rest gap. Read against the lab's plate in the middle of the
    dish it is within 0.03 of a cell a step. It only decides which frame
    the carries work in: whatever it misses (the flow round a press, a
    thicker poured liquid, the tilt's own flow of heavy colour) is in the
    residual, which the plan carries in as many substeps as it needs, so a
    wrong guess costs substeps and never accuracy.

    Measured in the lab (an uneven plate of forty pools, the app's rock and
    kicks, 60 steps on the app's 384²): the carries took 1.00, 1.03 and
    2.17 substeps a step at Plate Rock 0.2, 0.45 and full with the glass,
    where in the frame they rode before they took 4.1, 8.0 and 12.2, and a
    plate held still 1.00. What is left at full is the colour the drift
    piles against the grid's wall where the rim meets it (carryCourant,
    PLAN 27a-6).
  */
  /** The film's speed under the sliding glass, in the flow's units (the drag time's lag on hsPrep's glass pull). */
  protected glassFlow: [number, number] = [0, 0];
  /** This step's drift in cells, whole and the fraction left (driftShift), and whether the carries ride velRide this step. */
  protected driftCells: [number, number, number, number] = [0, 0, 0, 0];
  /** The same before it is rounded, cells a step: for a check. */
  protected glassCells: [number, number] = [0, 0];
  protected riding = false;
  /** The ferrofluid's substeps on a thin gap (phasePlan): one indirect dispatch each, and the share 1/m and m. */
  protected phaseInd: GPUBuffer | null = null;
  protected phaseSub: GPUBuffer | null = null;
  /** Each cell's east and north face for the ferrofluid's carry, kept once a step by phaseFaces (PLAN 52-13a-6). */
  protected phaseFaces: GPUBuffer | null = null;
  /** False until a thin step has recorded the gap, and again whenever the glasses are re-laid rather than pressed. */
  protected hsPrimed = false;
  /** V-cycles a thin solve takes: the old solver's count, which leaves under 2% of the flow's divergence (`npm run thingap`). */
  protected readonly hsCycles = MG_CYCLES;
  /** Whether the last step ran as a thin gap: the next frame's deltas are imposed, not added. */
  protected thinLive = false;
  /**
   * Whether the glass's dent the gap carries (squeezeUpdate's third number on
   * a thin gap, PLAN 59-57m) is to be read as none by the next update: the
   * number there is the old plate's rate, another picture's, or a dent whose
   * holder has let go.
   */
  protected dentStale = true;
  /**
   * The glass's change of dent waiting for the next flush (gap units, negative
   * closes), on the CPU's grid. Its own lay and not the rhythm sheet's: what
   * comes through here is held (squeezeUpdate's dent), and the spring pulls
   * the film to rest less it; the sheet's change is not, and springs to rest
   * as it always has.
   */
  protected glassGap: Float32Array | null = null;
  protected glassLaid = false;
  /** Lay the glass's change of dent: `add` adds it to the grid handed to it and says how many cells it laid, 0 for none (sim/gapLays.ts). */
  layGlass(add: (out: Float32Array) => number): number {
    const cells = add(this.glassGap ??= new Float32Array(this.L * this.L));
    if (cells > 0) this.glassLaid = true;
    return cells;
  }
  /** Drop a lay that has not landed, and the dent with it: another plate's. */
  protected dropGlass(): void {
    if (this.glassLaid) { this.glassGap!.fill(0); this.glassLaid = false; }
    this.dentStale = true;
  }
  /** Nothing holds the glass down: the next update starts its dent from none (sim/gapLays.ts). Not while a lay waits, which would then land on a dent already forgotten. */
  dentsAtRest(): void { if (!this.glassLaid) this.dentStale = true; }
  /** squeezeUpdate's A.a.y: 0 the old plate, 1 a thin gap, 2 a thin gap whose dent starts from none. */
  protected thinArg(): number {
    if (!this.thinLive) return 0;
    const stale = this.dentStale;
    this.dentStale = false;
    return stale ? 2 : 1;
  }
  /*
    Oil Bodies: the oil's own share of the dye (see bodyPartition), in the
    dye's format, made the first step a plate has oil on it with Oil Bodies
    up. The water's share is the dye less this, so nothing else that reads
    the dye needs to know it exists.
  */
  protected oilDye: PingPong | null = null;
  /** The water's share of the dye between its carry's substeps (ensureWaterShare). */
  protected waterShare: PingPong | null = null;
  /** The slump's solve (PLAN 18m-1a, wgsl/slump.ts): the amount the sweeps reach and each cell's east and north face rates, rewritten every substep; made on the first step that slumps (fields.ts ensureSlump). */
  protected slumpBufs: { x: GPUBuffer; faces: GPUBuffer } | null = null;
  /** The oil blurred wide, for colour astray from its liquid to find the way back (bodyPartition). */
  protected oilReach: PingPong | null = null;
  /** Whether the last step asked for Oil Bodies (the setting, and oil's tension to have oil at all). */
  protected bodiesWanted = false;
  /** The oil's share went unkept for a step: stale, to be emptied before it is used again. */
  protected oilDyeStale = false;
  protected rxn: PingPong | null = null;
  /** Liesegang's four species (A, B, their product C, the precipitate P). */
  protected lies: PingPong | null = null;
  protected liesLive = false;
  protected mixLive = false;
  /** Whether heat has been laid or generated (vel.z) since the last clear, tracked on the CPU without readback (PLAN 18f-2). */
  protected heatLive = false;
  /*
    The poured liquids that mix with the clear one (PLAN 18d,
    src/lib/liquidProps.ts): share, Σ share·ln(ν/ν_water), Σ share·ρ,
    Σ share·n, carried with the colour on a thin gap and read by hsPrep as
    each column's own viscosity. Made at the first such pour; live until
    the last has been flushed out (speciesShare).
  */
  protected species: PingPong | null = null;
  protected speciesLive = false;
  /**
   * Sidecar for poured shear-thinning liquids (PLAN 37x-12a, wgsl/thinShear.ts):
   * share, Σ share·ln(ν_0/ν_water), Σ share·(n−1)/2. All four channels of
   * `species` are already taken (share, lnNu, scatter, index).
   */
  protected pouredShear: PingPong | null = null;
  protected pouredShearLive = false;
  /** Pours since the last read of the plate's poured share, so a read made before a pour cannot drop the field it landed in. */
  protected speciesQuiet = 0;
  /** Plate clears since the solver was made, so an in-flight species read started before a clear is dropped. */
  protected speciesClears = 0;
  /** The last poured species' surface tension and density (`pouredOf`, PLAN 33f), or null when cleared. */
  protected speciesPoured: { sigma: number; rho: number } | null = null;
  /** The last completed species snapshot (`speciesSnapshot`, PLAN 33f), or null when cleared or empty. */
  protected speciesSnap: { L: number; data: Float32Array; poured: { sigma: number; rho: number } } | null = null;
  /*
    The ouzo effect's solvent (PLAN 48s; src/lib/ouzo.ts for the physics,
    wgsl/fluid/ouzo.ts for its four numbers): the ethanol and the anise oil
    a column holds, laid by the species' pour and moved by the species'
    carry. Made at the first pour of a bottle with anise oil in it, and live
    for as long as the species is: every look that pours none carries
    nothing new. `cloudView` is the species with the droplets' scattering
    added, which the plate is handed in the species' place (fields.species)
    once a step has written it (`cloudFresh`).
  */
  protected solvent: PingPong | null = null;
  protected solventLive = false;
  /**
   * Whether the last step had Alcohol Bursts up (PLAN 42n-1, fluid/alcohol.ts):
   * then a pour of a bottle with ethanol in it lays the ethanol in the solvent
   * field even with no anise oil on the plate, so it can lower the tension
   * and evaporate. Off, alcohol is laid only where an ouzo needs it, as before.
   */
  protected alcoholOn = false;
  protected cloudView: GPUTexture | null = null;
  protected cloudFresh = false;
  /** Clear carrier wetness mask (`0` = bare dry glass, `1` = clear wet carrier; PLAN RM-F). */
  protected carrierWet: PingPong | null = null;
  protected carrierWetLive = false;
  /** Marangoni pool layer thickness H = h / h₀ (`r32float`, PLAN 47g, 47g-4) and its resting depth h₀ in metres. */
  protected dropLayer: PingPong | null = null;
  protected layerLive = false;
  protected layerDepthM = 0;
  /*
    The chemical garden (PLAN 48t; src/lib/garden.ts for the physics,
    wgsl/fluid/garden.ts for its kernels): `garden` the metal ion, the
    silicate and the precipitate they made a column holds, laid at each
    pour (gardenSplat) and moved by the species' carry. Made at the first pour that brings either
    (a dish whose own water holds silicate, Water Glass, is filled with it
    then), live until the plate is cleared. `gardenView` is the species with
    the precipitate's drag, index and scattering added, which the thin solve and
    the plate are handed in the species' place once a step has written it
    (`gardenFresh`). `gardenWater` and `gardenSeconds` are the last
    step's Water Glass and seconds (stepBeside).
  */
  protected garden: PingPong | null = null;
  protected gardenLive = false;
  protected gardenView: GPUTexture | null = null;
  protected gardenFresh = false;
  protected gardenWater = 0;
  protected gardenSeconds = 1 / 60;
  /** The step's clear liquid's ν, m²/s, for the membrane's rupture (stepGarden). */
  protected gardenNu = 1e-6;
  /** The thin solve's volume source (PLAN 18c): the share of each column poured since the last step, which hsDivergence takes and empties. */
  protected hsPour: GPUBuffer | null = null;
  /** The last thin step's displacement scale, which the species' carry was given (benchSpecies repeats it). */
  protected speciesDisp = 0;
  /**
   * Whether the thin gap's drag reads the species (PLAN 18d). Only `npm run
   * thick` turns it off, to measure the plate as it was before 18d with the
   * same pour on it: a "before" that is read, not remembered.
   */
  readsSpecies = true;
  /**
   * Whether the species rides the colour's carry (PLAN 18d-11a). Only `npm
   * run thick` turns it off, to carry the same plate the way 18d-1 did, in a
   * stage of its own, and ask that both ways give the same fields.
   */
  fuseSpecies = true;
  /**
   * Whether the dye's two liquids' shares go through the faces in one pass
   * (PLAN 38w-33, wgsl/fluid/split.ts). Only `npm run splitcarry` turns it
   * off, to carry the same plate the way 38w-29 did (split, two carries,
   * join) and ask that both ways give the same fields, and time them.
   */
  fuseSplit = true;
  /** How the last step carried the dye's two shares (carryShares): in one pass, apart, or whole (the split's kernels not built yet); null with no Oil Bodies. For `npm run splitcarry`. */
  lastShareCarry: 'one pass' | 'apart' | 'whole' | null = null;
  /** How many drifts of the glass moved both shares together (driftShiftSplit). For `npm run splitcarry`. */
  sharesDrifted = 0;
  /** The last share carry's plate and arguments, which benchShares repeats. */
  protected sharesThin = false;
  protected sharesArgs: GPUBuffer | null = null;
  /** The thin gap's first substep of it off the air: the same arguments but for A.a.z, 1, which has bodyAdvectSplitSub split the water's share from the dye (PLAN 53-12d-4f). A buffer of its own, because both are read in one submission. */
  protected sharesFirst: GPUBuffer | null = null;
  protected sharesAt: GPUBuffer[] | undefined = undefined;
  /** How the last step carried the species: with the colour ('pair'), in its own stage ('alone'), or not at all (null). For `npm run thick`. */
  lastSpeciesCarry: 'pair' | 'alone' | null = null;
  /*
    How much of the plate the oil poured since it was last cleared covers,
    as a share of its area. Cahn–Hilliard and the flux transport both keep
    the oil exactly (npm run physics), so what went in is what is there,
    and a tally is the whole measurement: Oil Bodies stops pouring bodies
    when the plate is full of them.
  */
  protected oilPoured = 0;
  /*
    Whether a bottle has poured soap into the mix since it was last cleared
    (PLAN 38c-2, the owner's answer "Soap always spreads"): with it the
    Marangoni stage runs at soapStrength's floor even at Surfactant Flow 0.
  */
  protected soapPoured = false;
  /*
    The oil's tension against the water, N/m (PLAN 38e): each pour's own
    (lib/liquidProps.ts interfacialTension), averaged by the plate it
    covers, so a dish of sunflower oil is at 27 mN/m and one with silicone
    poured into it goes toward 37 as the silicone's share grows. One number
    for the plate's oil, not one a cell: the oil is one field, and two oils
    on one plate share it.

    Oil a look lays with no bottle (its own bodies, a lava lamp's wax,
    oilLay.ts) is at OIL_TENSION_SIGMA, the tension the looks were tuned
    at, and not the shelf's sunflower 27 mN/m. Measured on the owner's Mac
    with sunflower's number for it: lavacycle's no-cool-glass control fell
    0.88 to 0.71 by 40 s (bar 0.05), where main's 0.0239 holds it; that
    control's window in the wax's weight and tension is narrow and not yet
    understood (PLAN 19ak-25b), and a lamp's paraffin is not sunflower oil
    either, so 27 mN/m would be no more real. The wax gets a measured σ
    of its own once 19ak-25b says why the window is narrow (PLAN 38e-3).
  */
  protected oilSigma = OIL_TENSION_SIGMA;
  /** Bottle-poured oil kinematic viscosity (m²/s) and density (g/cm³), or null when oil was laid with no bottle (PLAN 38s). */
  protected oilNuPoured: number | null = null;
  protected oilRhoPoured: number | null = null;
  protected rxnLive = false;
  /** What the plate draws from the liquids' own physics, packed (see packView). */
  protected viewTex: GPUTexture | null = null;
  /** The oil's column share at its wall (oilMeniscus, PLAN 47b-7), made the first time the Meniscus dial is up. */
  protected meniscusTex: GPUTexture | null = null;
  protected blankR: GPUTexture | null = null;
  protected blankPhaseTex: GPUTexture | null = null;
  /** Uploads by rows (lib/deltaRows.ts). */
  readonly uploads = new RowUploads();
  /** The hands in the liquid (applyDeltas' \`hands\`), on the CPU's grid and on the solver's, made when a hand first touches a thin gap. */
  protected cpuHandTex: GPUTexture | null = null;
  protected handTex: GPUTexture | null = null;
  /** Whether the next step has a hand in it: the hands are laid each step they move, and gone the step after. */
  protected handLive = false;
  /** The fastest hand laid for the next step, in the hands' cells a step (the ferrofluid's substeps follow it). */
  protected handFastest = 0;
  /** A Blow's breath on the liquid (applyDeltas' `breath`, lib/breath.ts), on the CPU's grid and on the solver's, made at the first breath on a thin gap. */
  protected cpuBreathTex: GPUTexture | null = null;
  /*
    A look's lay saying which of the dye it lays is the oil's (Oil Bodies,
    PLAN 47z-1): the CPU's L² share and the solver's N² one, made the first
    time a lay sends one (applyDeltas' oilAdd), and whether the fold still
    owes the share to the oil (bodyLay).
  */
  protected cpuOilTex: GPUTexture | null = null;
  protected deltaOilTex: GPUTexture | null = null;
  protected oilLayPending = false;
  protected breathTex: GPUTexture | null = null;
  /** Whether the next step has a breath on it: laid each step the wind blows, gone the step after, as the hands are. */
  protected breathLive = false;
  /** The gap changes laid this step, on the CPU's grid and on the solver's, each made at the first lay: the rhythm sheet's (applyDeltas' `sheet`, lib/sheet.ts) and the glass's (layGlass). */
  protected readonly gapLay: Record<'sheet' | 'glass', { cpu: GPUTexture; full: GPUTexture } | null> = { sheet: null, glass: null };
  /** One of them up to the card. */
  protected uploadGapLay(kind: 'sheet' | 'glass', change: Float32Array): void {
    let t = this.gapLay[kind];
    if (!t) {
      const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST;
      const make = (label: string, size: number) => this.disposer.track(this.device.createTexture({ label, size: [size, size], format: R32, usage }));
      t = this.gapLay[kind] = { cpu: make(`${kind} (cpu)`, this.L), full: make(kind, this.N) };
    }
    this.uploads.write(this.device.queue, t.cpu, change, 4, null, this.L);
  }
  protected blankRGBA: GPUTexture | null = null;
  /** Scratch for the vorticity and the ferrofluid's chemical potential. */
  protected scratchR: GPUTexture | null = null;
  protected velScratch: GPUTexture | null = null;
  protected rimPhi: GPUTexture | null = null;
  /** The ferrofluid's long-range repulsion ψ (see screenJacobi), kept between steps. */
  protected psi: PingPong | null = null;
  /** Its chemical potential (phaseMu), kept for the next step's maze force. */
  protected phaseMuT: GPUTexture | null = null;
  /** Per-cell Ohta–Kawasaki screening m² (.r) and repulsion α (.g) from local field and gap (PLAN 38d-2). */
  protected mazeKT: GPUTexture | null = null;
  /** The ferrofluid blurred once a step (phaseBlur), for phaseCompress's edge normal. */
  protected phaseBlurT: GPUTexture | null = null;
  /** The ferrofluid's own phase velocity (phaseVelocity), for phaseAdvect and phaseCompress on a thin gap. */
  protected phaseVelT: GPUTexture | null = null;
  /** Sessile drop height solver for dye over a ferrofluid drop (PLAN §29b). */
  protected dropDye: DropDye | null = null;
  /*
    The ferrofluid standing up under a close magnet (standing.ts, PLAN §9t):
    the film, made the first time a magnet is that close, and the window the
    plate's own passes step aside by (zero wherever no film runs; standOn
    says whether the last step wrote one, to clear it once when it stops).
  */
  protected layer: StandingFilm | null = null;
  protected stand: GPUTexture | null = null;
  /** Hold Apart's blurred dye on its own grid (PLAN 18d-6, fields.ts ensureHoldApart), made the first time the dial is up. */
  protected holdSoft: GPUTexture | null = null;
  /** Hold Apart's stress's divergence on the same grid, which forcesB adds (holdStress writes it); the blur's passes go between the two. */
  protected holdForce: GPUTexture | null = null;
  protected standOn = false;
  protected filmHeld = false;
  /**
    The steps the film has run in, for checks (`npm run standing`): a check
    that a layer stays flat, or lies back down, passes as well with the film
    never running, because the plate's own cap at full holds a pool flat.
  */
  filmSteps = 0;
  /**
   * The gap the ferrofluid last moved in, a cell at a time, so a step can
   * tell how far the glass closed on it (phaseAdvect, Thin Gap). Not primed
   * until a step has written it: a fresh plate, new glasses (Plate Shape)
   * and a pour onto an empty plate each start it again, so the first step
   * after one does not read the whole gap as the glass arriving.
   */
  protected phaseGap: GPUBuffer | null = null;
  protected phaseGapPrimed = false;
  protected mixGap: GPUBuffer | null = null;
  protected mixGapPrimed = false;
  protected mazeReady = false;
  /** The air edge's wet fraction (PLAN 38r-16): 1 liquid, 0 air, lazy until air enters under the cover. */
  protected wet: PingPong | null = null;
  protected wetSoft: GPUTexture | null = null;
  protected wetDiv: GPUTexture | null = null;
  protected wetGapSeen: GPUBuffer | null = null;
  protected wetJump: GPUBuffer | null = null;
  protected wetMost: GPUBuffer | null = null;
  protected wetInd: GPUBuffer | null = null;
  protected wetSub: GPUBuffer | null = null;
  protected readonly wetJumpZero: GPUBuffer;
  protected airOutTex: GPUTexture | null = null;
  protected airOutLive = false;
  protected wetStarted = false;
  protected wetDirty = false;
  protected wetInitRadius = 0.5;
  protected rimIsAir = false;
  protected rimBeadShare = 0;
  protected wetSeed = 1;
  protected wetParity = 0;
  /** The coil's field as the maze feels it, its square averaged over MAZE_SETTLE (fluid/mazeBond.ts, mazeFelt). */
  protected mazeMean = 0;
  protected airCover = 0;
  /*
    Last frame's coverage, so the rate term can be made zero-mean.

    A Neumann problem whose source does not average to zero has no solution
    for the projection to find, the condition pressureSelfTest exists to
    protect. The air's rate (a bubble arriving or leaving) is the only air
    source left: the standing one, which poured liquid out of every still
    bubble for as long as it lasted, is gone (see divergence in
    wgsl/fluid.ts), and the coverage it was balanced with is passed on but
    no longer read there.
  */
  protected airCoverPrev = 0;
  /*
    True from a move onto a new grid until the first step after it, when bubbles
    were standing on the plate that was left (FieldCarry's `airStood`).

    The air is not among the fields a move carries: the bubbles live on the
    CPU, which hands them to whichever solver is there, and the first step
    draws them again. But a step reads what the air has done SINCE THE STEP
    BEFORE, and a new solver's step before was an empty plate. So all of a
    crowd's air read as arriving within one step, and the liquid it had long
    ago pushed aside was pushed aside a second time. Measured on a crowd of 128
    covering 6.6% of the dish, going from 128 to 192 cells: a mean outward speed
    of 8.35 on the step after the move, where laying the same crowd on an empty
    plate gives 8.08 and leaving the plate alone gives 0.00. On the wall it is
    every bubble jumping outward together within a tenth of a second and leaving
    white gaps, whenever the quality governor changes the grid in mid-show
    (PLAN 38h-22).

    So the first step draws the standing bubbles into last step's air too
    (`stepAir`), and they have not arrived, which is the truth of it. A flag
    and not the carried texture, because the bubbles are known exactly and a
    texture stretched onto the new grid would differ from the fresh drawing
    along every rim, a thin ring of false push round each bubble.
  */
  protected airStands = false;
  /** How many quiet seconds the air field has gone with neither bubbles nor boil. */
  protected airQuietSeconds = 0;
  /** How much of a press reaches the flow, from the look's plate pressure. */
  protected squeezeGain = 0;
  protected lastDt = 1 / 60;
  /** The last step's advection displacement and real seconds, so `measureMotion` converts velocity to plate widths a second without guessing (PLAN 61a-4). */
  protected lastDisp = 0;
  protected lastMagnetSeconds = 1 / 60;

  /** True once `clear()` or all `clearSlice()` passes finished and nothing wrote to the solver since. */
  protected plateClean = false;
  /*
    True from the moment a regrid's last `clearSlice` finishes until the next
    submit or clear: the one clear it may skip is the very next, which is
    `attachGpu`'s on the swap frame (PLAN 47p-7c-2t-c). Only that one. The
    PR that brought the slices (#1389) skipped every clear while
    `plateClean` was set, and that flag is not dropped by every writer
    (`surfaceHeight.setFromHost` submits on its own), so a Clear or a look's
    load after such a write could have left it on the plate. A solver just
    sliced clean and attached has had nothing between.
  */
  protected slicedFresh = false;

  constructor(protected readonly device: GPUDevice, physicalSize: number, logicalSize: number, opts: { float32Filterable: boolean; timestamps?: boolean; kernelTimings?: boolean; skipClear?: boolean; dishMetres?: number }) {
    this.N = physicalSize;
    this.L = logicalSize;
    this.dishMetres = dishMetresOf(opts.dishMetres);
    this.substepCap = carrySubstepsAt(physicalSize);
    this.substepMost = carrySubstepsAt(physicalSize, CARRY_SHARE_MOST);
    this.substepPairs = (this.substepMost - 1) / 2;
    this.capNow = this.substepCap;
    this.M = Math.max(32, Math.round(physicalSize / 2));
    this.pipelines = PipelineCache.for(device, 'fluid');
    // A step timed kernel by kernel opens a few hundred passes where the profiler's usual 32 slots hold a step's forty stages (kernelPass.ts).
    this.profiler = new GpuProfiler(device, this.disposer, !!opts.timestamps, opts.kernelTimings ? KERNEL_SLOTS : undefined);
    this.kernels = opts.kernelTimings ? new KernelPass(this.profiler) : null;
    // As WebGL: the dye is a 32-bit float where one can be filtered, because
    // it is written several times a step and a half float loses a part in a
    // thousand each time. Velocity stays half.
    this.dyeFormat = opts.float32Filterable ? RGBA32 : VEL;

    const pp = (size: number, format: GPUTextureFormat, label: string) => new PingPong(device, this.disposer, [size, size], format, label);
    const tex = (size: number, format: GPUTextureFormat, label: string) => this.disposer.track(device.createTexture({
      label, size: [size, size], format,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
    }));

    this.dye = pp(this.N, this.dyeFormat, 'dye');
    this.liquids0 = pp(this.N, 'rgba16float', 'liquids 0');
    this.liquids1 = pp(this.N, 'rgba16float', 'liquids 1');
    this.vel = pp(this.N, VEL, 'vel');
    this.squeeze = pp(this.N, RGBA32, 'squeeze');
    /*
      The second phase (H7): one number a cell, how much of the dark liquid is
      there.

      R32 and not R16, because a compute pass writes it — single-channel
      16-bit float is not in WebGPU's core storage formats, and asking for one
      rejects the whole command buffer and freezes the plate. The air field
      next door is r16float for the opposite reason: it blends, and 32-bit
      floats do not.
    */
    this.phase = pp(this.N, R32, 'phase');
    this.press = this.disposer.track(device.createBuffer({
      label: 'pressure',
      size: this.N * this.N * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    }));
    /*
      The multigrid's levels, each about half the one above, down to a few
      cells a side, for both projections (vcycle, hsCycle in passes.ts).

      An odd level is halved too, rounding up: 130 goes 65, 33, 17, 9, 5,
      and its last row and column of coarse cells cover one fine cell
      instead of two (the restrictions and hsCoarsen skip the cell that is
      not there, the prolongations clamp to the coarse edge). The halving
      used to stop at the first odd level, so 130² had one coarse level,
      65², and sixteen sweeps on 65² cannot solve a pressure field the size
      of the plate: a press's pressure is a log r out to the open rim, a
      mode the sweeps move one cell a step. Warm-started, that solve
      converges across steps instead of within one, and a pressure a few
      steps stale is applied to a mobility, h³, that has moved on: while
      the glass closes the stale pressure is the open plate's and the flux
      falls short of the volume displaced, while it lifts it is the pressed
      film's and the flux overshoots, both inward. Measured in the 2 mm gap
      (\`npm run thingap\`, the press on 130²): the flux out of a box round
      the press read 4.5% of the gap's volume rate on the press's first
      step and caught up only on its seventh, the ring went out 92% of the
      displaced volume's shift, and the release took the ring 18% of that
      shift past where it began, where 128², halved to 4², read 100% and
      1%. The 6 mm gap hid it: the pressed film's mobility against the open
      plate's was four times nearer one there (the drag kΔt under the press
      40 against 4.5), so the stale pressure was nearer the right one. With
      every grid halved to the bottom, 130² reads as 128² does.
    */
    /*
      The first level of ONE_PASS_N or fewer cells a side holds every level
      below it too, each after the one above (PLAN H2c-1): the thin solve
      runs those levels in one dispatch (wgsl/thinCoarse.ts), which can bind
      four buffers and not four a level, and so does the old projection's
      vcycle since PLAN H2c-1b (wgsl/fluid/mgTail.ts, two of them).
      Everything else binds the buffer whole and reads its first n² as
      before. The levels below keep their own buffers for both solves run
      level by level (`onePass` off, `npm run onepass`).
    */
    const sizes: number[] = [];
    for (let n = this.N; Math.ceil(n / 2) >= 4;) sizes.push(n = Math.ceil(n / 2));
    this.tailLevel = sizes.findIndex((n) => n <= ONE_PASS_N);
    const tailCells = this.tailLevel < 0 ? 0 : sizes.slice(this.tailLevel).reduce((a, n) => a + n * n, 0);
    sizes.forEach((n, l) => {
      const cells = l === this.tailLevel ? tailCells : n * n;
      const make = (label: string) => this.disposer.track(device.createBuffer({ label, size: Math.max(16, cells * 4), usage: GPUBufferUsage.STORAGE }));
      this.mg.push({ n, p: make(`mg p ${n}`), b: make(`mg b ${n}`) });
    });
    this.cur = pp(this.M, VEL, 'current');
    this.curP = pp(this.M, R32, 'current pressure');
    this.swirl = pp(this.M, VEL, 'swirl');
    this.swirlP = pp(this.M, R32, 'swirl pressure');
    this.swirlDiv = tex(this.M, R32, 'swirl divergence');
    this.grain = opts.float32Filterable ? pp(this.N, RGBA32, 'grain') : null;
    this.div = tex(this.N, R32, 'divergence');
    this.divRaw = tex(this.N, R32, 'divergence raw');
    this.divPartials = this.disposer.track(device.createBuffer({ label: 'divergence partials', size: DIV_GROUPS * 16, usage: GPUBufferUsage.STORAGE }));
    this.divMean = this.disposer.track(device.createBuffer({ label: 'divergence mean', size: 16, usage: GPUBufferUsage.STORAGE }));
    this.curDiv = tex(this.M, R32, 'current divergence');
    this.velForced = tex(this.N, VEL, 'forced velocity');
    this.velRide = tex(this.N, VEL, 'velocity ridden');
    this.scratchA = tex(this.N, this.dyeFormat, 'scratch a');
    this.scratchB = tex(this.N, this.dyeFormat, 'scratch b');
    this.readTarget = tex(this.L, RGBA32, 'readback');
    this.deltaDyeTex = tex(this.N, RGBA32, 'dye delta');
    this.deltaVelTex = tex(this.N, RGBA32, 'velocity delta');
    this.deltaMulTex = tex(this.N, R32, 'dye multiplier');
    this.cpuDyeTex = tex(this.L, RGBA32, 'dye delta (cpu)');
    this.cpuVelTex = tex(this.L, RGBA32, 'velocity delta (cpu)');
    this.cpuMulTex = tex(this.L, R32, 'dye multiplier (cpu)');

    this.sim = this.disposer.track(device.createBuffer({ label: 'sim', size: SIM_FLOATS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.wetJumpZero = this.disposer.track(device.createBuffer({ label: 'wet jump zero', size: 16, usage: GPUBufferUsage.STORAGE }));
    this.splatArgs = this.disposer.track(device.createBuffer({ label: 'splat args', size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.statsArgs = this.disposer.track(device.createBuffer({ label: 'stats args', size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
    this.statsPartials = this.disposer.track(device.createBuffer({ label: 'stats partials', size: STATS_GROUPS * 2 * 16, usage: GPUBufferUsage.STORAGE }));
    this.statsResult = this.disposer.track(device.createBuffer({ label: 'stats result', size: 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }));
    this.statsRing = new ReadbackRing(device, this.disposer, 32, 2, 'stats');
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });

    this.rbDye = new Float32Array(this.L * this.L * 4);
    this.rbVel = new Float32Array(this.L * this.L * 4);
    this.rbRow = Math.ceil((this.L * 16) / 256) * 256;
    const bytes = this.rbRow * this.L;
    this.rbRings = { dye: new ReadbackRing(device, this.disposer, bytes, 2, 'dye readback'), vel: new ReadbackRing(device, this.disposer, bytes, 2, 'vel readback') };

    if (!opts.skipClear) this.clear();
  }

  // ── Plumbing ──────────────────────────────────────────────────────

  /**
   * A dispatch's eight numbers, in a buffer of their own under `name`, written
   * only when they differ from what that buffer was last given (H2c-4).
   *
   * It made a `Float32Array` and a slice and wrote the buffer on every call:
   * a write a dispatch, about 250 a step at 512², when most of those numbers
   * (a sweep's parity, a level's size, `none`) are the same every step of a
   * show. Skipping the write when the numbers match changes nothing the GPU
   * sees. A `writeBuffer` lands on the queue in call order, ahead of the next
   * submit, so what a buffer holds when a step's commands run is whatever was
   * written to it last, and that is exactly what `last` remembers. (Which is
   * also why one name must not carry two values in one step: both dispatches
   * read the second. That was so before, and this keeps it so, no worse.)
   */
  protected arg(name: string, values: number[]): GPUBuffer {
    const v = this.argScratch;
    const n = Math.min(8, values.length);
    for (let i = 0; i < 8; i++) v[i] = i < n ? values[i] : 0;
    return this.argWrite(name);
  }

  /** `argScratch` into the buffer under `name`, if it differs from what that buffer holds. */
  protected argWrite(name: string): GPUBuffer {
    let a = this.args.get(name);
    if (!a) {
      const buf = this.disposer.track(this.device.createBuffer({ label: `args ${name}`, size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }));
      const last = new Float32Array(8);
      a = { buf, last, bits: new Uint32Array(last.buffer), written: false };
      this.args.set(name, a);
    }
    /*
      Compared as bits, not as numbers. Object.is(v[i], a.last[i]) read each
      float out of its array as a number, and a number that is not a small
      integer is a heap object in V8 until the function is optimised: the
      check's own heap sampler (`npm run encode`) put 2.4 KB a step of
      them on this line (PLAN H2c-1, 2026-11-29). The bits say what
      Object.is said (-0 and 0 apart, a NaN the same as itself), and two
      NaNs of different payloads read as a change, one write more, never
      one fewer.
    */
    const v = this.argScratch;
    const vb = this.argScratchBits;
    let same = a.written;
    for (let i = 0; same && i < 8; i++) same = vb[i] === a.bits[i];
    if (!same) {
      a.last.set(v);
      a.written = true;
      this.device.queue.writeBuffer(a.buf, 0, a.last);
    }
    return a.buf;
  }

  /**
   * The step's shared uniform (`sim`) as `simF` holds it now, written only
   * when it differs from what the buffer was last given (PLAN 46r-1).
   *
   * Every dispatch of the solver binds the one `sim` buffer, and a
   * `writeBuffer` lands ahead of the next submit, so a submit's passes all
   * read whatever was written to it last: the same last-write-wins as an
   * args name given two values (`arg` above, PLAN 46r). Thirty-one places
   * wrote it, each the whole of `simF`: the step's own write (`writeSim`), a
   * lab check's `rawSim` written again on top of it, and every pour, fill
   * and read, which set the grid's sizes (and a pour its `dt`) and wrote it
   * all again. Watched in the lab (`npm run argnames`, its `sim` lines) no
   * submit on main ever saw two different values: each of those writes
   * leaves the step's numbers where they were, or is submitted with its own
   * passes before the next one. So nothing read a stale value, and the
   * hazard was only waiting for one write to change a slot another submit's
   * passes were encoded for. Now the step writes once (`rawSim` folded in
   * before the write) and the rest write nothing when they change nothing:
   * on the watch's plates (ten steps with two pours, a liquid drop, the oil,
   * a species read, a field read, a gel and a chemistry step) 19 writes
   * became 12, one a step and one for each pour whose `dt` was not the
   * buffer's: `rawSim`'s second write on two steps, and five that changed
   * nothing (the drop's, the oil's, the reads' and the fills', which set the sizes the buffer
   * already held) gone. Each was
   * 240 bytes through the queue's staging, so the saving is the calls, not
   * the bandwidth: small, and the point is the one write. Compared as bits, as `argWrite` does, so a
   * NaN or a -0 written by a check is still written.
   */
  protected simWrite(): void {
    const v = this.simBits, held = this.simHeld;
    let same = this.simWritten;
    for (let i = 0; same && i < SIM_FLOATS; i++) same = v[i] === held[i];
    if (same) return;
    held.set(v);
    this.simWritten = true;
    this.device.queue.writeBuffer(this.sim, 0, this.simData);
  }

  protected readonly argScratch = new Float32Array(8);
  private readonly argScratchBits = new Uint32Array(this.argScratch.buffer);

  /**
   * The pipeline for a kernel and the format it writes, asked on every
   * dispatch: the `name:format` it is cached under made once, not a new
   * string each time (`npm run encode`).
   */
  protected pipeline(name: string, format: GPUTextureFormat): GPUComputePipeline | null {
    return this.pipelines.computePipeline(this.pipelineKey(name, format), kernel(name, format));
  }

  /**
   * `pipeline`'s, for work that can wait for it: null until it is built, and
   * never compiled on the frame (`PipelineCache.builtCompute`; the liquid
   * ring's keep, keep.ts).
   */
  protected builtPipeline(name: string, format: GPUTextureFormat): GPUComputePipeline | null {
    return this.pipelines.builtCompute(this.pipelineKey(name, format), kernel(name, format));
  }

  /** `name:suffix`, made once (a format, or `hsRun`'s `:thin`, fields.ts). */
  protected pipelineKey(name: string, suffix: string): string {
    let bySuffix = this.pipelineKeys.get(name);
    if (!bySuffix) { bySuffix = new Map(); this.pipelineKeys.set(name, bySuffix); }
    let key = bySuffix.get(suffix);
    if (key === undefined) { key = `${name}:${suffix}`; bySuffix.set(suffix, key); }
    return key;
  }

  protected readonly pipelineKeys = new Map<string, Map<string, string>>();

  protected readonly names = new Map<string, Map<number, Map<number, string>>>();

  /**
   * The dispatches' bind groups, found by the very objects they bind rather
   * than by a key string spelled out from their labels on every dispatch
   * (`run`, `runPressed`, `runThinFaced`): a walk down maps keyed by the
   * pipeline, the target, the args and each texture read, which makes nothing
   * once the step has been seen. By object, too, where the labels only stood
   * for the objects: a texture made again under the same label could never be
   * served a group that binds the one it replaced. Cleared with `groups`.
   */
  protected groupRoot: GroupNode = { kids: new Map() };

  protected groupAt(node: GroupNode, k: unknown): GroupNode {
    let n = node.kids.get(k);
    if (!n) { n = { kids: new Map() }; node.kids.set(k, n); }
    return n;
  }

  /** A dispatch: the kernel, its args, the textures it reads, the one it writes, and a sampler if it wants one. */
  protected run(
    pass: GPUComputePassEncoder,
    name: string,
    dst: GPUTexture,
    reads: (GPUTexture | GPUSampler)[],
    args: GPUBuffer,
    size = this.N,
  ): void {
    const pipe = this.pipeline(name, dst.format);
    if (!pipe) return;
    let at = this.groupAt(this.groupAt(this.groupAt(this.groupRoot, pipe), dst), args);
    for (let i = 0; i < reads.length; i++) at = this.groupAt(at, reads[i]);
    let group = at.group;
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, ...reads.filter((r) => r instanceof GPUTexture) as GPUTexture[], dst, ...reads.filter((r) => !(r instanceof GPUTexture)) as GPUSampler[]]);
      at.group = group;
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(size / 8);
    pass.dispatchWorkgroups(w, w);
  }

  /** A two-destination compute dispatch (for fused dye+velocity passes). */
  protected run2(
    pass: GPUComputePassEncoder,
    name: string,
    dst0: GPUTexture,
    dst1: GPUTexture,
    reads: (GPUTexture | GPUSampler)[],
    args: GPUBuffer,
    size = this.N,
  ): void {
    this.runTo(pass, name, [dst0, dst1], reads, args, size);
  }

  /** A dispatch writing every texture of dsts, bound in order after its reads (run2's two; capSpread's four). */
  protected runTo(
    pass: GPUComputePassEncoder,
    name: string,
    dsts: GPUTexture[],
    reads: (GPUTexture | GPUSampler)[],
    args: GPUBuffer,
    size = this.N,
  ): void {
    const pipe = this.pipeline(name, dsts[0].format);
    if (!pipe) return;
    let at = this.groupAt(this.groupRoot, pipe);
    for (const d of dsts) at = this.groupAt(at, d);
    at = this.groupAt(at, args);
    for (let i = 0; i < reads.length; i++) at = this.groupAt(at, reads[i]);
    let group = at.group;
    if (!group) {
      group = bindGroup(this.device, pipe, [
        this.sim, args,
        ...reads.filter((r) => r instanceof GPUTexture) as GPUTexture[],
        ...dsts,
        ...reads.filter((r) => !(r instanceof GPUTexture)) as GPUSampler[],
      ]);
      at.group = group;
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    const w = Math.ceil(size / 8);
    pass.dispatchWorkgroups(w, w);
  }

  /**
   * The trough's beads and their oil emptied (mixVolumed in wgsl/fluid.ts,
   * PLAN 47p-7c-2w-d-3e), wherever the mix is: a bead's oil left behind a
   * cleared or relaid mix would come back into the share at the next carry.
   * Written on the queue, so after every step already submitted.
   */
  protected clearMixBead(): void {
    const n = this.N;
    if (this.mixGap && this.mixGap.size >= 3 * n * n * 4) this.device.queue.writeBuffer(this.mixGap, n * n * 4, new Float32Array(2 * n * n));
  }

  protected fill(pass: GPUComputePassEncoder, dst: GPUTexture, value: [number, number, number, number], size: number): void {
    this.run(pass, 'fill', dst, [], this.arg(`fill ${dst.label}`, [...value, size, size, 0, 0]), size);
  }

  /**
   * Build the sessile drop height solver once, outside `step` (PLAN 46v-2).
   * PR #2223 built it lazily inside `step` with three closure arrows over the
   * protected `run`/`arg`/`fill` helpers, which broke `npm run encode`'s
   * zero-function rule on `step`'s source. Putting the lazy init here keeps
   * `step` closure-free without changing `DropDyeRunner` or `scripts/lab-entry.ts`.
   */
  protected ensureDropDye(): DropDye {
    this.dropDye ??= new DropDye(this.device, this.disposer, this.N, {
      run: (cp, name, dst, reads, a, sz) => this.run(cp, name, dst, reads, a, sz),
      arg: (name, v) => this.arg(name, v),
      fill: (cp, dst, v, sz) => this.fill(cp, dst, v, sz),
    });
    return this.dropDye;
  }

  // ── The plate ─────────────────────────────────────────────────────

  /** Reset JS-side per-plate flags and sub-plates to a clean state (shared by `clear` and `clearSlice`). */
  protected resetClearFlags(): void {
    this.heatSeconds = 0;
    this.dropGlass();
    // A wiped plate has no print: it is rebuilt from the dye and the reaction
    // on the next deposit, and until then the plate shows the (empty) dye.
    this.printLive = false;
    this.resetFilm();
    // And the tank's water clear again (PLAN 47n): the performer's wipe is the tank emptied and refilled.
    this.tankPlate?.reset();
    // And the shaken dish's water still again (PLAN 48f).
    this.shaken?.reset();
    this.glassFlow = [0, 0];
    this.filmDrainLive = false;
    this.liquidsLive = false;
    this.hsPrimed = false;
    // The gap the ferrofluid last saw is from before the clear: the next
    // step must carry it by area until phaseGapSeen has read the new one.
    this.phaseGapPrimed = false;
    this.dropDye?.cool();
    this.mixGapPrimed = false;
    this.wetStarted = false;
    this.wetDirty = false;
    this.airOutLive = false;
    this.rimIsAir = false;
    this.swirlLive = false;
    this.swirlTail = 0;
    this.boilLive = false;
    this.boilFresh = true;
    this.boilTail = 0;
    this.heatFoldSeq = 0;
    this.airPush = 0;
    this.airCover = 0;
    this.airCoverPrev = 0;
    this.airStands = false;
    this.airQuietSeconds = 0;
    this.air?.setBoilAlpha(null);
    this.speciesLive = false;
    this.pouredShearLive = false;
    this.solventLive = this.cloudFresh = false;
    this.gardenLive = this.gardenFresh = false;
    this.carrierWetLive = false;
    this.speciesClears++;
    this.speciesPoured = null;
    this.speciesSnap = null;
    this.pendingPlankton.length = 0;
    this.glowPlate?.reset();
    this.nematicPlate?.reset();
    this.polymerPlate?.reset();
    this.sonoPlate?.reset();
    this.oilPoured = 0;
    this.oilSigma = OIL_TENSION_SIGMA;
    this.oilNuPoured = null;
    this.oilRhoPoured = null;
    this.soapPoured = false;
    this.mixLive = false;
    this.heatLive = false;
    this.rxnLive = false;
    this.liesLive = false;
    // The clear film goes with the plate, and is laid fresh on the next step a look asks for one.
    this.filmLaid = 0;
    this.grainAge = 0;
  }

  /**
   * Both gaps laid at the dome's own rest: squeezeUpdate's A.a.w. Each reads the
   * other of the pair, since a dispatch may not sample what it writes; nothing
   * of what it reads is used.
   */
  protected layGapRest(pass: GPUComputePassEncoder): void {
    const rest = this.arg('gap rest', [0, 0, 0, 1]);
    this.run(pass, 'squeezeUpdate', this.squeeze.a, [this.squeeze.b, this.deltaVelTex, this.deltaVelTex, this.deltaVelTex, this.deltaVelTex], rest);
    this.run(pass, 'squeezeUpdate', this.squeeze.b, [this.squeeze.a, this.deltaVelTex, this.deltaVelTex, this.deltaVelTex, this.deltaVelTex], rest);
  }

  /** Wipe the plate: no dye, no motion, the gap at rest. */
  clear(): void {
    this.resetClearFlags();
    const enc = this.device.createCommandEncoder({ label: 'clear' });
    const pass = enc.beginComputePass({ label: 'clear' });
    // The sim buffer only needs its grid sizes for a fill, and the cover's gap
    // for the gap's rest below (squeezeUpdate reads S.cover, PLAN 38r-5): a solver's
    // first clear runs before any step has written it, and laid the gap at
    // the floor, which npm run ferrorest read as the drop's Σc·h growing 650%.
    // And its dish (S.dish, PLAN 58-2): a zero there would make a cell's
    // width in metres zero for any kernel a clear's fill reaches.
    this.simF[0] = this.N; this.simF[1] = this.L; this.simF[51] = this.coverGap; this.simF[58] = this.dishMetres;
    this.simWrite();
    for (const t of [this.dye.a, this.dye.b, this.scratchA, this.scratchB]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    for (const t of [this.vel.a, this.vel.b, this.velForced]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.velScratch) this.fill(pass, this.velScratch, [0, 0, 0, 0], this.N);
    for (const t of [this.div, this.divRaw]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    // At the dome's own shape, not flat: a plate filled flat then sprung
    // toward the dome pumps its liquid inward until the two agree.
    this.layGapRest(pass);
    for (const t of [this.cur.a, this.cur.b]) this.fill(pass, t, [0, 0, 0, 0], this.M);
    for (const t of [this.curP.a, this.curP.b, this.curDiv]) this.fill(pass, t, [0, 0, 0, 0], this.M);
    for (const t of [this.swirl.a, this.swirl.b, this.swirlP.a, this.swirlP.b, this.swirlDiv]) this.fill(pass, t, [0, 0, 0, 0], this.M);
    if (this.boilAlpha) for (const t of [this.boilAlpha.a, this.boilAlpha.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.grain) {
      // Identity coordinates: seedGrain with both phases reseeded. It reads the
      // other texture of the pair — a dispatch may not sample what it writes.
      const identity = this.arg('grain identity', [0, 0, 0, 0]);
      this.run(pass, 'seedGrain', this.grain.a, [this.grain.b], identity);
      this.run(pass, 'seedGrain', this.grain.b, [this.grain.a], identity);
    }
    // The mix and the reactions go with the plate they were poured on.
    if (this.mix) for (const t of [this.mix.a, this.mix.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    this.clearMixBead();
    if (this.filmDrain) for (const t of [this.filmDrain.a, this.filmDrain.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.liquids0) for (const t of [this.liquids0.a, this.liquids0.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.liquids1) for (const t of [this.liquids1.a, this.liquids1.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.surfaceHeight) this.surfaceHeight.clear(pass);
    if (this.species) for (const t of [this.species.a, this.species.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.pouredShear) for (const t of [this.pouredShear.a, this.pouredShear.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.carrierWet) for (const t of [this.carrierWet.a, this.carrierWet.b]) this.fill(pass, t, [1, 0, 0, 1], this.N);
    if (this.oilDye) for (const t of [this.oilDye.a, this.oilDye.b]) this.fill(pass, t, [0, 0, 0, 0], this.N);
    if (this.rxn) for (const t of [this.rxn.a, this.rxn.b]) this.fill(pass, t, [0, 0, 0, 0], BZ_GRID);
    if (this.lies) for (const t of [this.lies.a, this.lies.b]) this.fill(pass, t, [0, LIES_B0, 0, 0], LIES_GRID);
    pass.end();
    enc.clearBuffer(this.press);
    // A pour laid since the last step is poured onto the plate that was cleared, not the new one.
    if (this.hsPour) enc.clearBuffer(this.hsPour);
    // The oil lift's Ψ is the last oil's shape; the next plate's starts from still.
    if (this.hsLiftPsi) enc.clearBuffer(this.hsLiftPsi);
    // And the sealed bottle's, the last wax's.
    if (this.hsSealPsi) enc.clearBuffer(this.hsSealPsi);
    // And the stir's, the last noise's.
    if (this.hsStirPsi) enc.clearBuffer(this.hsStirPsi);
    // And poured shear-thinning liquids' eased share.
    if (this.hsShearPoured) enc.clearBuffer(this.hsShearPoured);
    // And the thin solve's faces, the flow's state (PLAN 18a-8): a wiped plate is still.
    if (this.hsFlow) enc.clearBuffer(this.hsFlow);
    this.submit(enc);
    this.plateClean = true;
  }

  /** Where the share is read into, kept (PLAN 14ab-9). */
  protected shareRead: RimRead | null = null;

  /**
   * Zero one of the packed pressure buffers, as the Jacobi's `fill` did, with
   * the multigrid's own zeroing (`mgZero` in `wgsl/fluid.ts` on why not a
   * kernel of its own).
   */
  protected clearBuffer(pass: GPUComputePassEncoder, buf: GPUBuffer, key: string): void {
    const pipe = this.pipelines.computePipeline('mgZero', kernel('mgZero', 'r32float'));
    if (!pipe) return;
    let group = this.groups.get(key);
    if (!group) {
      // The Sim, then the Args, then the buffer: every kernel here takes
      // bindings 0 and 1 from HEAD whether it reads them or not, and a group
      // that skips the Args puts the pressure on a uniform slot. The Args
      // under a name of their own and written once: a buffer is written
      // before the command buffer runs, so two values under one name in a
      // step would both read the last.
      group = bindGroup(this.device, pipe, [this.sim, this.arg('clear pressure', [this.N * this.N, 0, 0, 0]), buf]);
      this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil((this.N * this.N) / 64));
  }

  /** A one-dimensional dispatch over buffers, its bind group cached under `key`. */
  protected dispatchBuf(pass: GPUComputePassEncoder, name: string, key: string, args: GPUBuffer, resources: (GPUBuffer | GPUTexture)[], count: number): void {
    const pipe = this.pipelines.computePipeline(name, kernel(name, 'r32float'));
    if (!pipe) return;
    let group = this.groups.get(key);
    if (!group) {
      group = bindGroup(this.device, pipe, [this.sim, args, ...resources]);
      this.groups.set(key, group);
    }
    pass.setPipeline(pipe);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil(count / 64));
  }

  /**
   * A cleared plate starts the standing layer afresh: no magnet holding it
   * on, and the noise drawn from its first step again, so a plate cleared
   * and run again is the same run (the seeded renders, `npm run seed`).
   */
  protected resetFilm(): void {
    this.filmHeld = false;
    this.layer?.reset();
  }
  protected driftReady = false;

  protected readonly reads = new ReadGate();

  /** A submit that may change a field: counted, so the next readback reads it. */
  protected submit(enc: GPUCommandEncoder): void {
    this.plateClean = false;
    this.slicedFresh = false;
    this.device.queue.submit([enc.finish()]);
    this.reads.wroteOne();
  }

  /** A submit that only reads, which nothing need read again. */
  protected submitRead(enc: GPUCommandEncoder): void {
    this.device.queue.submit([enc.finish()]);
  }
}
