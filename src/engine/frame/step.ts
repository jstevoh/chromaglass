/**
 * The steps: everything the frame does to the fields between reading the
 * frame's inputs and drawing what the solver left (PLAN 50c-7b, the frame's
 * second stage into the engine, and the first out of React).
 *
 * Moved verbatim from `components/LiquidVisualizer.tsx`, where it was the
 * `for (let simStep = 0; simStep < simSteps; simStep++)` loop in the middle
 * of `renderFrame`: a thousand lines run once per solver step, so one to
 * three times a frame at sixty steps a second and more at a hundred and
 * twenty. Each pass is the ink title's wash, the room's and the film's stirs,
 * the tools in the hand (the dropper and its drops, the straw, the spray, the
 * press, the magnet, the spin) with the remote and extra hands, Evolve's
 * slow hand and its floods, the hue journey and the regulator that keeps the
 * plate full, a look's handover, the music's hands (the kick's area, the
 * area cords, the melody and the voices), the rock and the cover glass, the
 * beads and the bubbles, and then each layer's own `step`. It went before
 * the rest of the frame because the per-step amounts the loop owes (46e-7:
 * what a tool lays and what the dice draw, per second and not per step, now
 * that a step can be a hundred-and-twentieth) are written here, and that
 * change should be made to modules that hold the loop and nothing else, not
 * to a 300 KB component.
 *
 * What changed in that move, and only this: the loop is eight spaces in from
 * `renderFrame`'s body there and four here, so each line moved four to the
 * left; it is the body of the arrow `makeStep` returns. Nothing inside it
 * was renamed, copied or reordered. What it read from the component comes in
 * `refs` under the component's own names (89 refs and helpers, and `c01`);
 * what it read from `renderFrame` (the frame's settings, sound, patch bay,
 * the room's and the film's readings, the magnet's walk and the
 * clocks) comes in as the arrow's fifteen arguments, in the order they are
 * listed. (`stepRate` was dropped because it is `1 / simStepS` and every
 * per-second step scales from `simStepS`, PLAN 50c-7c-1.) The loop wrote none
 * of `renderFrame`'s own `let`s and has no
 * `return`, `break` or `continue` that leaves it, which is what let it
 * move as a function with nothing handed back.
 *
 * Split by part (PLAN 50c-7c). The loop arrived as one arrow in a 75 KB file
 * (71,326 bytes on the day it was split): over the 40 KB line, where a
 * session that came to change what the straw does pays to read Evolve, the
 * handover and the bubbles first, and 46e-7 is about to edit every part that
 * lays an amount. Five of its sections are now a module each beside this
 * one, made once in `makeStep` and called from the loop where the section
 * stood, in the loop's order: `stepHands.ts` (the tools in the hand),
 * `stepEvolve.ts` (Evolve's slow hand), `stepHandover.ts` (a look handing
 * over, front and back, and the seed trigger), `stepMusic.ts` (the music's
 * hands) and `stepDish.ts` (the rock, the squeeze, the tilt, the cover
 * glass, the beads and the bubbles). What stays is the loop and what belongs
 * to no part: the kick a frame owes its first step, taken from the beat
 * clock before the loop (PLAN 30a-3), the ink title, the room's and the
 * film's stirs, the hue journey, Keep Full and a look's syringe pump, and the
 * solver's own advance with its clock.
 *
 * The cuts are where the loop's own top-level statements end, and that is
 * the whole reason it could be a move and not a rewrite: the type checker
 * was asked, for every name in each section, where it is declared, and no
 * section reads a local another declares. Each reads refs, imports and the
 * frame's values and nothing else (the arrow's arguments and, for the music
 * and the dish, the kick the frame took before the loop: `kickNow` and the
 * clock's `plateKick`); none assigns to a frame value, and none
 * has a `return`, `break` or `continue` that leaves it. A part's lines are
 * the loop's with two spaces off the left (six in under the `for` here,
 * four in as the body of the part's arrow there); the lines that stay were
 * not touched. `StepRefs` went to `stepRefs.ts` as it was, so the loop and
 * its parts can both read it without importing each other, and is still
 * exported from here.
 *
 * Frame-path cost: one call a frame with fifteen arguments, and five calls a
 * step, each handed the frame values that part reads (none to seven of
 * them) as positional arguments. No object, nothing allocated. The refs are
 * destructured once when a step or a part is made, once per effect run, so
 * inside the loop each is the same closure local it was in the effect. A
 * per-frame object of the arguments was the obvious shape and is what was
 * not done: it would be sixty allocations a second for a show that runs for
 * hours (`.claude/rules/gpu.md`, no ceremony in the frame).
 */
import { pickHarmony } from '../../constants';
import { stepInkTitle } from '../../lib/inkTitleRun';
import { LOGO_REVEAL_BEATS, LOGO_REVEAL_WIDTH, newLogoRevealRun, queueLogoReveal, takeLogoReveal } from '../../lib/logoReveal';
import { seedPourLogo, setPourLogoHolding } from '../../lib/pourMapBridge';
import type { PatchBay, PatchContext } from '../../lib/sceneMap';
import type { SceneReading } from '../../lib/sceneSense';
import { showNow } from '../../lib/showClock';
import { GRID_SIZE } from '../../sim/constants';
import { hueJourneyTurns } from '../../sim/hueJourney';
import { stepKeepFull } from '../../sim/keepFull';
import { stepPump } from '../../sim/pump';
import { syncBubblesGpu } from '../../sim/speciesPoll';
import type { VisualizerSettings } from '../../types';
import type { StepRefs } from './stepRefs';
import { makeStepHands } from './stepHands';
import { makeStepEvolve } from './stepEvolve';
import { makeStepRest } from './stepRest';
import { makeStepHandFade } from './stepHandFade';
import { makeStepHandover } from './stepHandover';
import { makeStepMusic } from './stepMusic';
import { makeStepDish } from './stepDish';
import { stepRings } from './stepRings';
import { makeFireHeat } from './firelight';
import { makeDropMove } from './dropMove';

// The refs' shape lives beside the loop (stepRefs.ts) and is still this module's export.
export type { StepRefs } from './stepRefs';

/**
 * The solver's steps for one frame: made once per effect run, called every
 * frame where the loop was, with the frame's own values as its arguments.
 */
export function makeStep(refs: StepRefs) {
  const {
    fluidsRef, noise2D, drainFrameRef, harmonyRef, harmonyLockRef, presetContractRef, journeyRef,
    harmonyOf, keepFullRef, harmonyFromContract, bubblesRef, roomStirRef, filmStirRef, inkTitleRef, markRef,
    rotationAnglesRef, livePresetRef, handoffRef, isActiveRef, kickRef, beatClockRef, songClockRef,
    autoEventsRef, simMsRef, magnetHandRef,
    activeToolRef, activeLayerRef, isMouseDownRef, mousePosRef, extraHandsRef
  } = refs;
  // The loop's parts, made once here with the same refs and called below where each stood (PLAN 50c-7c).
  const handsStep = makeStepHands(refs);
  const evolveStep = makeStepEvolve(refs);
  const restStep = makeStepRest(refs);
  const handoverStep = makeStepHandover(refs);
  const handFadeStep = makeStepHandFade(refs);
  const musicStep = makeStepMusic(refs);
  const dishStep = makeStepDish(refs);
  const fireHeat = makeFireHeat(refs.clocks.fire);
  const dropMove = makeDropMove(refs);
  return (
    simSteps: number, simStepS: number, time: number, now: number,
    currentSettings: VisualizerSettings,
    // The audio hook's `AudioData`, by the part the steps read (the engine may not import from hooks/).
    currentAudioData: { bass: number } | null,
    patch: PatchBay, patchCtx: PatchContext, patchNow: number,
    magnetFor: <T extends Partial<VisualizerSettings>>(look: T) => T,
    roomDrive: number, roomReading: SceneReading | null, filmDrive: number, filmReading: SceneReading | null,
    realDt: number,
  ): void => {
    /*
      The kick this frame's first step lays, if it has one (lib/plateKick.ts,
      PLAN 30a-3). The clock decided this frame's beat before the steps (in
      LiquidVisualizer.tsx, with the song clock read just after it), and every
      kick reaction below is laid on a frame's first step. A frame with no step
      has no first step, so until this its kick was dropped: 16 of 41 kicks
      pressed in the squeeze check's window on the Mac runner. Held here with
      the song time and lead it was decided at, it lands on the next frame that
      steps, or is let go after KICK_OWED_MS on a stalled plate. Asked once a
      frame, here, whether the frame steps or not, since the hold also counts
      the stalls a kick can be let go in.
    */
    const plateKick = beatClockRef.current.plate;
    if (kickRef.current.kick) plateKick.decide(songClockRef.current, kickRef.current.predicted, showNow());
    const kickNow = plateKick.take(simSteps > 0, showNow());
    // A Logo Reveal asked for (PLAN 37x-12): the loaded logo, held for the song show's beats or the Logo hold setting's. No logo loaded, nothing.
    // With Logo keep on, a press (no beats named) holds it until the next look starts instead (lib/logoReveal.ts, "held until the next look").
    const reveal = takeLogoReveal();
    if (reveal && markRef.current) {
      queueLogoReveal(inkTitleRef.current.reveal ??= newLogoRevealRun(), markRef.current, reveal.beats ?? currentSettings.logoRevealBeats ?? LOGO_REVEAL_BEATS, reveal.beats === undefined && !!currentSettings.logoRevealKeep);
      seedPourLogo(markRef.current, LOGO_REVEAL_WIDTH, rotationAnglesRef.current[0] ?? 0);
    }
    const beatPeriod = beatClockRef.current.period;
    // The look playing, for a kept reveal: made only while one is on the plate or asked for, so a show without one allocates nothing here.
    const revealRun = inkTitleRef.current.reveal;
    const look = revealRun && (revealRun.pending || revealRun.kept) ? { id: livePresetRef.current, turn: handoffRef.current?.start ?? null } : undefined;
    // Once per frame, never per solver step, so a two-step frame does not advance the drop move twice (PLAN 57-70).
    if (isActiveRef.current && drainFrameRef.current === 0) {
      dropMove.step(fluidsRef.current.length, patch, realDt);
    }
    for (let simStep = 0; simStep < simSteps; simStep++) {
      // A title poured as ink, then its wash, on the lead plate (PLAN 37x-10); the Logo Reveal's hold lets go on the frame's kick.
      stepInkTitle(inkTitleRef.current, fluidsRef.current[0], currentSettings, simStepS, presetContractRef.current ?? harmonyRef.current, rotationAnglesRef.current[0] ?? 0, { periodMs: beatPeriod, kick: kickNow && simStep === 0 }, look);
      if (inkTitleRef.current.reveal) setPourLogoHolding(inkTitleRef.current.reveal.phase === 'hold');
      // The room stirs the lead plate: it is ambient, not a tool, so it
      // goes where the show is rather than onto whichever layer happens to
      // be selected.
      if (roomReading || filmReading) {
        const lead = fluidsRef.current[0];
        if (lead) {
          // Both, if both are asked for. They are separate fields with
          // separate baselines and the per-cell cap is per stir, so two
          // sources can add more than one — which is the point of turning
          // the second one up.
          if (roomReading) roomStirRef.current.apply(lead.vx, lead.vy, GRID_SIZE, roomReading, roomDrive, simStepS);
          if (filmReading) filmStirRef.current.apply(lead.vx, lead.vy, GRID_SIZE, filmReading, filmDrive, simStepS);
          lead.markDirty();
        }
      }

      // The tools in the hand: every finger on the glass with its tool, then the remote hands (`stepHands.ts`).
      handsStep(simStep, simStepS, currentSettings);

      // Evolve, the slow hand: its drops and breaths, floods, thinning and strokes (`stepEvolve.ts`).
      evolveStep(now, currentSettings, simStepS);
      // And its hand on a dish resting with nothing heard: minding it, a feed, a reagent, a heat gun, a tip (`stepRest.ts`, PLAN 12-tv-loops-5g).
      restStep(now, currentSettings, simStepS);

      // The hue journey: a set drifts its colours over minutes (sim/hueJourney.ts). And Keep Full (sim/keepFull.ts, PLAN 18a-22).
      if (isActiveRef.current && drainFrameRef.current === 0) {
        if (!harmonyLockRef.current && hueJourneyTurns(journeyRef.current, currentSettings.hueJourney ?? 0, showNow() * 0.001)) {
          const contract = presetContractRef.current;
          harmonyRef.current = contract ? harmonyFromContract(contract, true) : pickHarmony();
        }
        if (currentSettings.keepFull) autoEventsRef.current.kept += stepKeepFull(keepFullRef.current, fluidsRef.current, now, currentSettings);
        // A look grown by a syringe pump pumps on its lead plate whether or not Evolve is on: the pump is the look's apparatus, as its lamp is (sim/pump.ts, PLAN 48t-5).
        if (fluidsRef.current[0]) stepPump(fluidsRef.current[0], livePresetRef.current, harmonyOf(0), simStepS);
      }

      // A look handing over on the front plate and on the back one, and the seed trigger (`stepHandover.ts`).
      handoverStep();
      handFadeStep();

      // The music's hands: the kick's area, the area cords, the melody and the voices (`stepMusic.ts`).
      musicStep(simStep, simStepS, currentSettings, currentAudioData, patchCtx, patchNow, kickNow);


      // The dish itself: the rock, the squeeze, the tilt, the cover glass, the beads and the bubbles (`stepDish.ts`).
      dishStep(simStep, simStepS, time, currentSettings, currentAudioData, kickNow, plateKick);

      // The Vortex Rings look's rings, once a frame, painting their slice into the lead plate (`stepRings.ts`, PLAN 56-1b).
      stepRings(fluidsRef.current[0], simStep, simSteps, simStepS, currentSettings, currentAudioData, kickNow);

      // The fire under the dish warms the liquid over each flame (`firelight.ts`, PLAN 62-2).
      fireHeat(fluidsRef.current[0], simStepS, currentSettings);

      // ── Advance the solver ───────────────────────────────
      // Keep the held magnet synced to the latest pointer/touch positions even
      // on frames with 0 steps or while frozen/draining (PLAN 9x).
      const syncMagnetHands = () => {
        if (activeToolRef.current !== 'magnet' || !fluidsRef.current[activeLayerRef.current]) return;
        const tNow = showNow();
        if (isMouseDownRef.current) {
          const mp = mousePosRef.current;
          if (mp.x > 0 && mp.x < GRID_SIZE - 1 && mp.y > 0 && mp.y < GRID_SIZE - 1) {
            magnetHandRef.current = { x: mp.x / GRID_SIZE, y: mp.y / GRID_SIZE, at: tNow };
          }
        }
        for (const h of extraHandsRef.current.values()) {
          if (h.x > 0 && h.x < GRID_SIZE - 1 && h.y > 0 && h.y < GRID_SIZE - 1) h.magnetAt = tNow;
        }
      };
      if (isActiveRef.current && drainFrameRef.current === 0) {
        const t0 = performance.now();
        // What liquid is where acts first, so the forces it adds are in
        // the deltas the step is about to take. Costs nothing on a plate
        // with none of the four liquids on it, which is every preset that
        // does not ask for them.
        // At the dye's own rate: the solver's dt, not the wall-clock step,
        // which is five or six times larger. With the phase riding the flow
        // the dye rides (see readVx), the wall-clock rate carried the soap
        // across the plate ahead of the dye it is meant to be thinning.
        const adv = currentSettings.advection ?? 0.45;
        for (const fluid of fluidsRef.current) fluid.stepLiquid(simStepS, fluid.dt * adv * (GRID_SIZE - 2));
        syncBubblesGpu(fluidsRef.current[0], bubblesRef.current);
        syncMagnetHands();
        // Each plate takes its own fold: a patch aimed at layer 1 changes
        // how layer 1 moves and leaves the others exactly as they were.
        const stepPatch = dropMove.wrap(patch);
        for (let li = 0; li < fluidsRef.current.length; li++) {
          const fluid = fluidsRef.current[li];
          const hand = dropMove.hand(li);
          const savedHand = fluid.coverHand;
          if (hand !== 0) fluid.coverHand = Math.max(-1, Math.min(1, savedHand + hand));
          try {
            // Kept under the name `patch` because scripts/backplate.mjs matches this call textually.
            const patch = stepPatch;
            fluidsRef.current[li].step(li === 0 ? magnetFor(patch.layer(li)) : patch.layer(li), time, noise2D);
          } finally {
            if (hand !== 0) fluid.coverHand = savedHand;
          }
        }
        const ms = performance.now() - t0;
        simMsRef.current += (ms - simMsRef.current) * 0.3;
      } else {
        /*
          Frozen or draining, the solver is not stepped, and magnetFor was
          only ever asked from the step. But it is also where a hold is
          read: where it tells the app the hand brought a magnet
          (onMagnetInHand) and where a let-go is noted as set down. So a
          hold while the show was frozen or draining gave the look no
          magnet, and a hold after Start did (PLAN.md 9s). Asked here for
          that alone, with the step's settings thrown away: a frozen plate
          does not move, so a magnet under it pulls nothing until it is
          thawed, as a real dish set down would not flow either, and then
          the magnet is where the hand left it with the strength it was
          given. Only with a hand on it, so a look's own magnet is left as it
          was through a drain (but for the one call that finds the look
          has moved its magnet since the hand let go, which forgets the
          hand and walks one step, as the solver's step would).
        */
        syncMagnetHands();
        if (magnetHandRef.current) magnetFor(patch.layer(0));
      }
    }
  };
}
