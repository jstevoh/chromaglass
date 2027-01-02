/**
 * What the look a show opens on turns on, as far as its pipelines go.
 *
 * The show builds its pipelines before it opens (`gpu/prepare.ts`), and
 * building all eighty-seven one at a time on a cold Mac took 19.7 s, against
 * the 9.8 s the old way stopped for (`npm run startup`, run 36255595521): the
 * plate sat on its starting frame for twenty-three seconds. Most of that was
 * for looks it was not opening on. Every one of the thirty-eight looks opens
 * on the same forty-three, and each adds at most ten of its own; the
 * union of all their openings is seventy-three, so waiting for every look's
 * opening would have saved almost nothing. The opening waits for the
 * forty-three and for what its own look adds, and the rest is built behind
 * the show once it is up.
 *
 * What a look adds follows from a handful of settings, each of which switches
 * on a part of the solver or the picture that has pipelines of its own. They
 * are read here, next to nothing else, so each owner's list can say which of
 * its pipelines wait on which part (`WebGPUFluid.prepare` and its
 * neighbours). The thresholds are looser than the ones the show switches on
 * at, so a dial just above zero still counts: a pipeline built ahead that the
 * look never asks for costs a fifth of a second; one it asks for that was not
 * built costs the same, on the frame, as a stop.
 *
 * `npm run startup` opens every look and fails if any asks, in its first
 * steps, for a pipeline that was left for later.
 */

import { gelsOn } from '../lib/cutGels';
import { slitOn } from '../lib/slitScan';
import { livingMatterOn } from '../lib/livingMatter';
import { opticsFxOn } from '../lib/opticFX';
import { physicsLensOn } from '../lib/physicsLens';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types';
import { cornOn } from '../lib/cornstarch';
import { macroAmountOf } from '../sim/constants';
import { closeupEdge, closeupFine } from './closeupWindow';
import { WHOLE_DISPLAY, displayMayMask } from './displayLean';
import { COVER_FULL_ML, coverNew } from '../lib/cover';
import { DISH_GAP_FIELD_METRES, carrierViscosity, dishFollow, dragSeconds, liquidFollow, lookMotorRate } from '../lib/turntable';
import { magnetDepth, magnetRadiusAt } from '../lib/magnetSize';
import { SPIKE_ONSET, fieldOnAxis } from './wgsl/spikes';
import { glintWanted } from '../lib/glint';
import { focusDraws } from '../lib/projectorFocus';
import { physicalLight } from '../lib/lightModel';

/**
 * `?lean=0` opens on the whole display, as before `displayLean.ts`: the
 * other way for `npm run openingtime -- --variants ",lean=0"` to time
 * against, on one build and interleaved.
 */
const LEAN_OFF = (() => { try { return new URLSearchParams(window.location.search).get('lean') === '0'; } catch { return false; } })();

export interface Opening {
  /** Vorticity confinement (galaxy): the curl and the push it gives. */
  vorticity: boolean;
  /** The mix and its surface tension (soap-film, milk-marble). */
  mix: boolean;
  /** The reaction (chemical-clock). */
  reaction: boolean;
  /** The gel (agate). */
  gel: boolean;
  /** The second phase (the ferrofluid). */
  phase: boolean;
  /** The magnet's maze on the second phase (magnet-garden). */
  maze: boolean;
  /**
   * The second phase pushing the dye it moves through (Pushes Dye; Ferro
   * Paint). Added with that setting, after the rest of this list: the
   * startup check found Ferro Paint asking for it in its first steps with
   * no list naming it, which is how a new kernel brings the freeze back.
   */
  displace: boolean;
  /** The particles (stardust-collapse). */
  particles: boolean;
  /** The plate filmed by a camera (oil-on-water and its kind). */
  camera: boolean;
  /** The film stock (home-movie). */
  stock: boolean;
  /** Gels or card on the glass (Cut Gels, PLAN 59-20), which also open on the chain's finish. */
  gels: boolean;
  /** The slit-scan camera, the same (slitScan.ts, PLAN 59-20). */
  slit: boolean;
  /** Video feedback's loop, which opens the chain as the stock does (videoLoop.ts, PLAN 59-19). */
  videoLoop: boolean;
  /** Analogue video's passes, which open it the same way (videoSignal.ts, PLAN 59-19b). */
  videoSignal: boolean;
  /**
   * Living Matter's tracers, slime and crystals, and the optics' droplets
   * and caustics (livingMatterPass.ts, opticsPass.ts, PLAN 34a-21 and
   * 34a-20): each opens the chain and draws with pipelines of its own,
   * which the look that opens on them waits for.
   */
  living: boolean;
  optics: boolean;
  /**
   * The Physics Lens the look opens on, as its `physicsLensType` rounded,
   * or -1 with the lens down (cartridgePass.ts, PLAN 19ak-30h). A number
   * and not a yes or no: each lens type is a shader of its own, and the
   * opening waits for the one it draws, not for all eleven. It opens the
   * chain as the two above do.
   */
  physicsLens: number;
  /**
   * The plate as a Hele-Shaw cell (Thin Gap, PLAN §18a): its own solve, the
   * carries' substeps and their plan, in place of the old projection. On in
   * every look since the owner picked every look (2026-10-03), so every
   * opening asks for them from its first step. Read as the step reads it (a
   * switch at one half), and from the default when a look does not say,
   * since no preset does.
   */
  thinGap: boolean;
  /**
   * The spun dish's swirl (spinSwirl, PLAN §22), when the look's own motor
   * sets its dish turning faster than its liquid in the opening's first
   * seconds (lookOpensSpinning). Added with PLAN 22j, which put the motor's
   * old stir onto the dish: `npm run startup` then found galaxy, cyberpunk,
   * acid-trip, timbre-shifter, boiling-point and solar-flare asking for it
   * at their first steps, with no list naming it.
   */
  spin: boolean;
  /** The chemistry (Turing patterns). */
  chemistry: boolean;
  /**
   * The standing film (wgsl/standing.ts), when the look's own magnet is past
   * the spikes' onset on its axis. Added with PLAN 38k, whose real onset
   * (4 mT, where it was 22) put Magnet Garden's and Ferro Paint's own
   * magnets past it: `npm run startup` on Metal found Magnet Garden asking
   * for the film's pipelines in its first steps with no list naming them.
   * Named apart from `film` below, the clear film (§20b), a different layer.
   */
  standing: boolean;
  /**
   * The plate stood up (Plate Upright), or the dye given weight (Dye
   * Weight): the mix's push on the flow (mixSmooth, mixForce) runs from the
   * first step, where on every other look it waits for oil or soap to be
   * poured. Added with Lava Lamp (PLAN.md 28a), the first look to stand
   * the plate up: `npm run startup` on Metal found it asking for both in
   * its first steps with no list naming them.
   */
  gravity: boolean;
  /**
   * The slosh dish (PLAN 18a-13, 18a-13a): its four kernels and the solver's
   * `addSlosh`, when the look's own settings tip the dish from its first step.
   * Added 2026-10-29 after the first deploy run on the owner's Mac: `npm run
   * startup` found Bass Drop asking for all five in its first steps with no
   * list naming them, where GitHub's Macs had passed the same code for a week.
   * The dish is driven by Plate Rock's swing where Frame Sway lets the frame
   * move (`rockAccel`), and the swing is never nought: a resting hand sways
   * (`swayAt`, lib/plateRock.ts), so a look with both dials up tips the dish
   * on its first frame. Its kernels were all built behind the show, and the
   * dish waits for them (`WebGPUSlosh.ready`), so nothing was built on a
   * frame; but on the owner's Mac the rest was built within the look's first
   * three seconds, the dish started and asked, and on GitHub's slower Macs
   * it had not started by the time the window closed. The Slosh dial itself is a
   * hand's and 0 on every look; it tips the dish at opening only with the
   * plate stood up (`sloshAccel`), so that pair is read too. A kick's press
   * and a held phone's tilt arrive later, and the dish waits for its kernels
   * then as before. Off the thin gap the dish is never stepped (`stepSlosh`).
   */
  slosh: boolean;
  /**
   * The clear film (PLAN §20b): carried, its pressure and its update, from
   * the first step, when the look lays a film (Clear Film above nought).
   * Added with Saffron Lace (PLAN 28l), the first look to lay one: `npm run
   * startup` on the Mac found it asking for all three in its first steps
   * with no list naming them. The film's level change (filmSplat) is a hand
   * on the control mid-show, never an opening, so it stays behind the show.
   */
  film: boolean;
  /** The film fed as a spiral galaxy (Film Arms, wgsl/filmArms.ts): its two kernels, from the first step. */
  filmArms: boolean;
  /**
   * The sealed bottle (PLAN 27f-9): a thin gap stood up (Plate Upright above
   * nought) takes its weight as the closed cell's circulation from the first
   * step (sealSource, hsLiftRelax, sealFlow), where every other look builds
   * them behind the show with the oil's lift. Added with the seal: `npm run
   * startup` on the Mac found Lava Lamp asking for all three in its first
   * steps with no list naming them. Until they are built the plate takes its
   * weight on the open rim, so nothing was compiled on a frame, but the look
   * opened on the leak the seal is there to stop.
   */
  sealed: boolean;
  /**
   * The frame's soap film (PLAN 32d): its solver's five kernels and the
   * plate's three that drive it (the air, the re-dip's state and its lay),
   * from the first step, when the look hangs a frame (Soap Film above
   * nought). Added with the film: `npm run startup` on the Mac found Soap
   * Film asking for all eight in its first steps with no list naming them.
   * Every other look builds them behind the show, for the hand that turns
   * Soap Film up mid-set.
   */
  soap: boolean;
  /**
   * The closeup's fine dye (PLAN 47a-1): its three kernels from the first
   * step, when the look opens zoomed into the plate with Fine Detail up
   * (macro-bead, cell-bloom, lace-run). Added with the fine dye's first
   * kernels: the open check found those three looks asking for all three in
   * their first steps with no list naming them. A look that opens at the
   * plate builds them behind the show, for the hand that zooms in mid-set.
   */
  closeup: boolean;
  /**
   * Fine Edges up in a closeup the look opens on (PLAN 47a-3, `sharpRead`):
   * the fine dye's edge maps, its healing and its wider means, asked
   * for in the first steps. Macro Bead ships so (47a-3d) and would otherwise
   * compile them on the frame.
   */
  closeupEdges: boolean;
  /**
   * Faraday waves (PLAN 48f, gpu/faraday.ts): the shaken dish's four
   * kernels, from the first step when the look opens with its shaker on
   * (Shaker above nought Hz); every other look builds them behind the show.
   */
  faraday: boolean;
  /** And with cornstarch in it, which stands in the water's place (PLAN 34a-22d, gpu/cornstarchPlate.ts). */
  cornstarch: boolean;
  /** The lumia (PLAN 59-36, gpu/lumia.ts): its one kernel ahead when the look opens with the row up, behind the show otherwise. */
  lumia: boolean;
  /** The water's glow (PLAN 48c, gpu/glow.ts): its one pipeline ahead when the look opens glowing, behind the show otherwise. */
  glow: boolean;
  /**
   * Glitter, Side Light or Satellites up (the lens pass, PLAN 47e, 47b-8,
   * gpu/glint.ts): the lens pass's display is built lean too, first behind the
   * show. Added with PLAN 19ak-26b (Mushy Mushy, Soapy Mess) and extended to
   * Satellites (Foam Light) in PLAN 50e-2: the lens pass stays behind the show
   * (a look's glitter arrives a few seconds in, never a held frame), and
   * queuing its lean display ahead of the other behind-the-show variants lets
   * it come up without waiting behind unused whole compiles.
   */
  lens: boolean;
  /**
   * A projector soft at opening (PLAN 51b, gpu/focus.ts): only then is the
   * focus pass's lean display built behind the show (PLAN 50e-2). Looks that
   * open sharp skip that compile and fall back to the whole focus display if
   * focus is softened mid-show.
   */
  focus: boolean;
  /** Physical light path at opening (PLAN 52-2): a camera opening draws into `picture` instead of `format`. */
  physical: boolean;
  /**
   * The display's effects this look can reach (`displayLean.ts`): the
   * opening compiles a display with only these, and the whole one behind it.
   */
  display: number;
  /**
   * The look's own oil, laid with the look and waiting for the solver (Clock
   * Glass, Splodascope, Lava Lamp, Lava Pop).
   *
   * Not a setting: it is what is on the plate. The mix's kernels run only
   * once something has been poured into the mix (`mixLive`), and on every
   * other opening nothing has, so they were built behind the show. Until
   * PLAN 27f-9m these looks' oil was laid before the solver existed and let
   * go, so their openings never ran the mix either, and the lists were right
   * about a show that was wrong. With the oil kept for the solver (`mixWait` /
   * `OwedLay`) it is laid on the solver's first step, and `npm run startup`
   * on Metal read each asking on the frame for the mix's carry, relax,
   * potential and update, the oil's force, and the bodies' and lift's kernels.
   * The simulation says whether oil is waiting (`FluidSimulation.oilPending`),
   * and the four below follow from it and the settings the step reads.
   */
  oil: boolean;
  /** That oil's surface tension: smoothed shape, rim pressure and force (Oil Tension on, over oil that is there). */
  oilPull: boolean;
  /** Oil Bodies: each body's colour kept to it (partition, unspread, land, lay), which runs only over oil that pulls. */
  oilBodies: boolean;
  /**
   * Walls inside the thin gap from the start: grooved glass, or a dish of
   * water glass, where a garden grows them. Only they run the thin solve's
   * better first guess (`hsKrylov`, fluid/thinSolve.ts); every other thin look
   * was waiting for a kernel it never asked for (53-12d-4b).
   */
  walls: boolean;
  /** Trapped-air bubbles on the plate at the start, which alone splat the air's field (air.ts, 53-12d-4b). */
  bubbles: boolean;
  /**
   * Oil beads on the plate at the start, and which of the two masks draws them
   * (gpu/beadMask.ts): the rings take one kernel, the drops three others. The
   * plate asked for the rings on every opening and left the drops' three for
   * later, which was right while Drops was 0 in nearly every look. Since
   * 2026-12-26 (38h-16bq) beads are dyed drops by default, so every look with
   * beads asked for a kernel it never ran and built the three it did run on
   * its first frames: `npm run startup` read them there in all 32 looks.
   */
  beadRings: boolean;
  beadDrops: boolean;
  /** The oil's lift up a rocked plate (PLAN 27f-5): a thin gap, Plate Rock above zero and oil that pulls. */
  oilLift: boolean;
  /**
   * The oil drawn with its wall across the gap (the Meniscus dial, PLAN
   * 47b-7) from the first frame: oil waiting on the look and the dial up,
   * the two `oilMeniscus` in fluid/passes.ts asks before it runs its kernel.
   * The kernel was on no list at all, so each of the ten looks with the dial
   * up compiled it on the first frame that drew their oil (`npm run startup`
   * on the Mac, 2027-01-01: `fluid/oilMeniscus:r32float` among the seventeen
   * built on a frame across the 32 looks).
   */
  oilMeniscus: boolean;
}

/**
 * Whether a look's dish runs ahead of its liquid in its first three seconds
 * by enough to start the swirl, on the frame's own flywheel: the dish comes
 * up to the motor on its bed (dishFollow, at the frame's drag rate, the
 * `bed` and `dragRate` lines where the frame turns each plate) and the
 * liquid follows it with its drag time (liquidFollow). The swirl starts at
 * 1e-3 rad/s between them (SWIRL_DISH_MIN in fluid.ts) or 0.05 rad/s of
 * the liquid's own (SWIRL_SPIN_MIN); this asks for four fifths of either,
 * looser as the rest of this file is. The dish takes its motor's speed within
 * a few frames (the bed's dry friction), so for a moment any liquid lags it
 * by most of that speed: water for seconds, the thick liquid for a tenth of
 * one, by 0.8 of it at the frame's step. So a look starts the swirl at
 * opening when its motor is over about 1.25e-3 rad/s, thin or thick; Classic's
 * 0.0007 lags by 0.00056 and never does, galaxy's 0.004 lags by all of it.
 */
export function lookOpensSpinning(s: Partial<VisualizerSettings>): boolean {
  const motor = lookMotorRate(s.rotationSpeed ?? 0);
  if (!(motor > 0)) return false;
  const viscosity = s.viscosity ?? DEFAULT_SETTINGS.viscosity;
  const bed = (viscosity === 'thin' ? 0.8 : 1.7) * (1 + (s.platePressure ?? DEFAULT_SETTINGS.platePressure ?? 0) * 0.8);
  const dragRate = (0.04 + (s.spinDrag ?? DEFAULT_SETTINGS.spinDrag ?? 0.25) * 1.2) * bed;
  const ml = Number.isFinite(s.liquidMl) ? s.liquidMl! : COVER_FULL_ML;
  const coverUnits = coverNew(ml).h / DISH_GAP_FIELD_METRES;
  const tau = dragSeconds(carrierViscosity(viscosity), coverUnits);
  let dish = 0, liquid = 0;
  for (let k = 0; k < 180; k++) {
    dish = dishFollow(dish, motor, dragRate, 1 / 60);
    liquid = liquidFollow(liquid, dish, 1 / 60, tau);
    if (Math.abs(dish - liquid) > 8e-4 || Math.abs(liquid) > 0.04) return true;
  }
  return false;
}

export function openingOf(s: Partial<VisualizerSettings>, oilWaiting = false): Opening {
  const on = (v: number | undefined) => (v ?? 0) > 0;
  const thin = (s.thinGap ?? DEFAULT_SETTINGS.thinGap) > 0.5;
  const gravity = on(s.plateUpright) || on(s.solutalBuoyancy);
  const oilPull = oilWaiting && on(s.oilTension);
  return {
    vorticity: on(s.vorticityConfinement),
    mix: on(s.surfactantFlow),
    reaction: on(s.bzReaction),
    gel: on(s.liesegang),
    phase: on(s.phaseAmount),
    maze: on(s.phaseAmount) && on(s.magnetStrength),
    displace: on(s.phaseAmount) && on(s.phaseDisplace),
    particles: on(s.particles),
    camera: on(s.camera),
    stock: on(s.stock),
    gels: gelsOn(s),
    slit: slitOn(s),
    videoLoop: on(s.feedback),
    videoSignal: on(s.tape) || on(s.glitch) || on(s.colorizer) || on(s.raster),
    living: livingMatterOn(s),
    optics: opticsFxOn(s),
    physicsLens: physicsLensOn(s) ? Math.round(Number(s.physicsLensType) || 0) : -1,
    thinGap: thin,
    spin: lookOpensSpinning(s),
    chemistry: on(s.chemistry),
    standing: on(s.phaseAmount) && on(s.magnetStrength)
      && fieldOnAxis(s.magnetStrength!, magnetDepth(s.magnetHeight, s.phaseScale), magnetRadiusAt(s.magnetSize)) > SPIKE_ONSET,
    gravity,
    slosh: thin
      && ((on(s.plateRock ?? DEFAULT_SETTINGS.plateRock) && on(s.frameSway))
        // The Tilt knobs tip it too, either way (lib/handTilt.ts).
        || (on(s.slosh) && (on(s.plateUpright) || on(Math.abs(s.plateTiltX ?? 0)) || on(Math.abs(s.plateTiltY ?? 0))))),
    film: (s.clearFilm ?? 0) > 0.001,
    filmArms: (s.clearFilm ?? 0) > 0.001 && (s.clearFilmArms ?? 0) > 0.001,
    sealed: thin && on(s.plateUpright),
    soap: (s.soapFilm ?? 0) > 0.001,
    closeup: closeupFine(s, macroAmountOf({ ...DEFAULT_SETTINGS, ...s })) > 0.001
      && Math.round(s.kaleidoscope ?? 0) < 2 && !((s.dishSpread ?? 0) > 0.001),
    closeupEdges: closeupEdge(s) > 0.001 && closeupFine(s, macroAmountOf({ ...DEFAULT_SETTINGS, ...s })) > 0.001
      && Math.round(s.kaleidoscope ?? 0) < 2 && !((s.dishSpread ?? 0) > 0.001),
    faraday: (s.faradayHz ?? 0) > 0 && !((s.shearThickening ?? 0) > 0),
    cornstarch: cornOn(s.shearThickening, s.faradayHz),
    lumia: (s.lumia ?? 0) > 0.001,
    glow: (s.glow ?? 0) > 0.001,
    lens: glintWanted(s.glitter ?? 0, s.sideLight ?? 0, s.satellites ?? 0),
    focus: focusDraws(s) && (Math.abs(s.projFocusA ?? 0) > 0 || ((s.twoProjectors ?? 0) > 0.5 && Math.abs(s.projFocusB ?? 0) > 0)),
    physical: physicalLight(s),
    display: LEAN_OFF ? WHOLE_DISPLAY : displayMayMask(s),
    oil: oilWaiting,
    oilPull,
    oilBodies: oilPull && on(s.oilBodies),
    walls: on(s.glassGrooves) || on(s.waterGlass),
    bubbles: on(s.bubbles),
    beadRings: on(s.beads) && !on(s.beadDrops),
    beadDrops: on(s.beads) && on(s.beadDrops),
    oilLift: oilPull && thin && on(s.plateRock ?? DEFAULT_SETTINGS.plateRock),
    oilMeniscus: oilWaiting && (s.meniscus ?? 0) > 0.001,
  };
}
