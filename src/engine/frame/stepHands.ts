/**
 * The tools in the hand, for one solver step (PLAN 50c-7c): the section of
 * the step loop headed "Manual injection", moved here from `step.ts` as it
 * was written.
 *
 * Each step it lets go of the dropper's clock, the stroke and the straw's
 * aim while the pointer is up; gathers every hand on the glass (the pointer,
 * then each other finger on a touch screen); syncs the boil each hand holds;
 * and then plays the picked tool for every hand at its own place: the magnet
 * (held through a drain, when nothing else is laid), the press, the straw,
 * the finger, the spray, the splatter, the pour, the streak, and the dropper
 * with its height or without. A hand's clock counts up after the step it was
 * read on, and the pointer's stroke, aim and clock go back to their refs.
 * Last, the remote hands are stepped on every plate and each plate banks
 * what the hands did.
 *
 * Why here. It is the part 46e-7 edits most (what each tool lays is owed per
 * second, not per step) and the part a session comes to when the owner says
 * a tool feels wrong, and in the whole loop it was 14 KB behind 56 KB of
 * things that are not tools. It reads three of the frame's values (which
 * step of the frame this is, the step's length, the frame's settings); the
 * rest are refs.
 *
 * The lines are the loop's, two spaces to the left: they were six in under
 * the `for` and are four in as this arrow's body. Nothing was renamed,
 * copied or reordered; the `continue`s are the hands' own loop's.
 */
import type { StepRefs } from './stepRefs';
import { type BlowDir, blowStep, BLOW_LEASH, blowAim, blowGoing, blowHeld } from '../../lib/blowAim';
import { strawFlow } from '../../lib/breath';
import { BLOW_RADIUS, BLOW_STRENGTH } from '../../lib/handCarry';
import { pourTint, laidColour } from '../../lib/liquidColour';
import { smoothPointerFinger, stepRemoteHands, holdRemoteStirBar } from '../../lib/remoteHands';
import { STIR_BAR } from '../../lib/stirBar';
import { showNow } from '../../lib/showClock';
import { viewerShare } from '../../lib/viewers';
import { GRID_SIZE, GRID_SCALE } from '../../sim/constants';
import { DICE } from '../../sim/dice';
import { dropBottle, layStream } from '../../sim/dropSplash';
import { laySpray, laySplatter, layStreak, layPour } from '../../sim/spraySplatter';
import { toolPourFactor } from '../../lib/liquidProps';
import { handPress } from '../../sim/pressLay';
import { layRing, ringDue } from '../../sim/ringsLay';
import { freshLaid, type DropLaid, syncBoilHolds, LAYING_TOOLS, bottleDye, bottleReach, DROP_EVERY } from '../../sim/tools';
import { SIM_STEP, stepShare, everyDue, dueCount } from '../../sim/stepping';
import type { VisualizerSettings } from '../../types';
import { hypot } from '../../lib/hypot';

/** The hands' step: made once in `makeStep`, called once a solver step, first of the parts. */
export function makeStepHands(refs: StepRefs) {
  const {
    fluidsRef, drainFrameRef, bubblesRef, selectedLiquidRef, activeLayerRef, activeToolRef,
    toolAmountRef, isMouseDownRef, mousePosRef, lastMousePosRef, strokeLastRef, blowDirRef,
    blowStepsRef, remoteHandsRef, extraHandsRef, emit, gestureFrameRef, dropClockRef,
    dropLaidRef, magnetHandRef, remoteHoldsRef, handPoursFerro
  } = refs;
  return (simStep: number, simStepS: number, currentSettings: VisualizerSettings): void => {
    /*
      What a step lays, a second (PLAN 46e-7). The tools were tuned at sixty
      steps a second and laid a fixed amount a step, so on a 120 Hz screen,
      which steps at 120, every hand poured twice as much a second. Their
      liquid on a thin gap was already a volume a second (pourShare over the
      step's seconds) and so was the dropper's stream (layStream); what was
      not: the colour, heat and push off a thin gap, the streak's and the
      pour's push on one, the spray's and splatter's drops (a dozen and five
      a step), the streak's brush, the held dropper's drop every ten steps
      and the readout's every fourth. Now:

        - a throw (the spray's and splatter's drops, the streak's brush
          along the stroke) is thrown once a sixtieth of a second, standing
          for that sixtieth (its `seconds`): on every step at sixty, every
          other one at 120, and twice a step at thirty, the first where the
          hand was half the step before (46e-7b). So the drops a second,
          each drop's size, the streak's length and the colour, liquid and
          push a second are sixty's at every rate the governor steps at;
        - a push laid with a held stream every step (the pour's throw along
          the hand) is a step's share of a sixtieth's (`share`, stepShare):
          half at 120, twice at thirty: momentum the thin gap carries and
          lets go of in real seconds, an impulse (stepShare says how that
          was measured on the solver);
        - a clock (the held dropper's drop, the readout) counts seconds.

      Thirty laid half a second what sixty did until 46e-7b: the share was
      held at one there, for fear that a larger push a step was a stability
      question. It is not one the solver has: why is at stepShare.
    */
    const share = stepShare(simStepS);
    /*
      A sixtieth's throw, `i` of the `n` due this step: where the hand was
      that sixtieth, back along the step's stroke, so thirty's two throws
      lay the path sixty's two steps did, not one spot twice.
    */
    const throwAt = (n: number, i: number, x: number, y: number, dx: number, dy: number) => {
      const back = n > 1 ? (n - 1 - i) / n : 0;
      return { tx: x - dx * back, ty: y - dy * back };
    };
    // ── Manual injection ───────────────────────────────────
    /*
      The dropper's clock: the steps a hand has held it, 0 on the step
      it lands (so every press lets go of a drop at once) and counted up
      after each step it is held, below.

      It was counted up here, before the hands, and only "if this is not
      a frame's first step, or the clock has already started", so that
      a press's first step read 0. But a frame that runs one step has no
      other step, so a clock still at 0 stayed at 0 for as long as the
      frames ran one step each, which is every frame of a plate stepping
      at the display's own rate: a held Drop with Drop Height up let go
      of a splashing drop on every step instead of every tenth, until the
      first frame that happened to owe two. Counted after use, the first
      step is 0 and the next is 1 whatever the frames do.
    */
    if (!isMouseDownRef.current) {
      dropClockRef.current = 0; strokeLastRef.current = null; blowDirRef.current = undefined;
      if (dropLaidRef.current.steps > 0) dropLaidRef.current = freshLaid();
    }
    /*
      Every hand on the glass: the pointer, then each other finger on a
      touch screen (extraHandsRef). The same tool at the same Amount for
      all of them, each at its own place with its own stroke and its own
      drop clock, which is what three fingers on a real dish do. The
      pointer's stroke is written back to its ref for the next step; the
      other fingers' live in their own entries.
    */
    type Hand = { x: number; y: number; stroke: { x: number; y: number } | null; clock: number; laid: DropLaid; magnetAt?: number; blowDir?: BlowDir };
    const hands: { hand: Hand; primary: boolean }[] = [];
    if (isMouseDownRef.current) hands.push({ hand: { ...mousePosRef.current, stroke: strokeLastRef.current, clock: dropClockRef.current, laid: dropLaidRef.current, blowDir: blowDirRef.current }, primary: true });
    for (const h of extraHandsRef.current.values()) hands.push({ hand: h, primary: false });
    syncBoilHolds(fluidsRef.current, activeLayerRef.current, drainFrameRef.current, hands, remoteHoldsRef.current);
    for (const f of fluidsRef.current) f?.markHand();
    for (const { hand, primary } of hands) {
      /*
        Nothing is laid while the plate drains. But a magnet lays
        nothing: it is where the hand holds it, and the drain does not
        take it out of the hand. Breaking before it, a hold during the
        drain never reached magnetFor (below), so the look was never
        given its magnet and let go of there was none (PLAN.md 9s, left
        open by #227).
      */
      if (drainFrameRef.current !== 0) {
        // On the plate only, as below, and each finger as below too.
        const on = hand.x > 0 && hand.x < GRID_SIZE - 1 && hand.y > 0 && hand.y < GRID_SIZE - 1;
        if (!on || activeToolRef.current !== 'magnet' || !fluidsRef.current[activeLayerRef.current]) continue;
        if (primary) magnetHandRef.current = { x: hand.x / GRID_SIZE, y: hand.y / GRID_SIZE, at: showNow() };
        else hand.magnetAt = showNow();
        continue;
      }
      const { x, y } = hand;
      const af = fluidsRef.current[activeLayerRef.current];
      if (af && x > 0 && x < GRID_SIZE - 1 && y > 0 && y < GRID_SIZE - 1) {
        const tool = activeToolRef.current;
        // The Spin tool turns the dish (the pointer handlers and the
        // frame's flywheel); it lays, presses and stirs nothing.
        if (tool === 'spin') continue;
        const liq = selectedLiquidRef.current;
        if (LAYING_TOOLS.has(tool) && (liq?.behaviour?.magnetic ?? 0) > 0) handPoursFerro(af);
        const strokeFrom = hand.stroke ?? { x, y };
        const strokeDx = x - strokeFrom.x, strokeDy = y - strokeFrom.y;
        hand.stroke = { x, y };
        // The liquid's own colour through any dye in it; a clear liquid with none lays no colour (lib/liquidColour.ts).
        const poured = pourTint(liq);
        const rgb = poured.rgb;
        const heat = liq?.heatAmount ?? 0.05;
        // The Amount set for this tool (1 is what it always did).
        const kRaw = toolAmountRef.current;
        const k = kRaw * kRaw;
        // Its square root for a push and a reach: twice the dye is not twice the shove, and a drop with twice the dye in it covers twice the area.
        const kSoft = Math.sqrt(k);
        /*
          Liquid laid on the lead plate takes the pocket it lands on
          (PLAN 38b): a drop falling on a bubble fills it. That is all
          the hand does to the bubbles and the beads directly.

          It used to shove them as well: every bubble within a few cells
          of the pointer got a kick of velocity of its own (40 for a blow
          or a press, 22 for dye), and the beads under any tool were
          pushed out from the pointer every third frame, whatever the
          liquid round them was doing. On a real plate nothing touches a
          bead but the liquid it sits in, so a bead that moved while the
          liquid stood still was the hand reaching through the glass.
          Now each tool forces the liquid (the press closes the gap, the
          finger drags the film, the blow is wind on the surface, a pour
          brings volume) and the bubbles and beads ride that flow in
          their own `step`, at the speed a drop or a pocket really moves
          in a Hele-Shaw cell (PLAN 15g-17).
        */
        if (activeLayerRef.current === 0 && Math.max(currentSettings.bubbles ?? 0, currentSettings.bubbleFizz ?? 0) > 0 && LAYING_TOOLS.has(tool)) {
          bubblesRef.current.engulf(x, y, (tool === 'spray' ? 6 : 3) * kSoft * GRID_SCALE);
        }

        // Feed the performance recorder (~15 Hz while painting)
        // Four sixtieths, at any step rate (everyDue; it was every fourth step, ~30 Hz at 120).
        // Sent whether or not the host records it: the engine cannot see a listener across a worker's port.
        if (primary && everyDue(gestureFrameRef.current++, 4 * SIM_STEP, simStepS)) {
          const gmx = mousePosRef.current.x - (lastMousePosRef.current?.x ?? x);
          const gmy = mousePosRef.current.y - (lastMousePosRef.current?.y ?? y);
          const gLen = Math.sqrt(gmx * gmx + gmy * gmy) || 1;
          emit({ type: 'event', at: performance.now(), event: { event: 'manualGesture', gesture: {
            tool,
            x: x / GRID_SIZE,
            y: y / GRID_SIZE,
            dx: gmx / gLen,
            dy: gmy / gLen,
            // What was laid, not the bottle's dye (laidColour), so a take plays back as performed.
            ...(tool === 'blow' || tool === 'press' || tool === 'stirbar' ? {} : laidColour(liq)),
          } } });
        }

        if (tool === 'magnet') {
          /*
            Nothing is laid: the magnet goes where the hand is. On a
            touch screen every finger holds one (up to four), which is
            what a hand does with a few small magnets under a dish:
            each stands its own hedgehog of spikes and the pool between
            them is pulled apart into fingers. The first finger's is the
            magnet the rest of the show knows (magnetFor, the harness);
            the others are noted on their own hands and go to the solver
            with it.
          */
          if (primary) magnetHandRef.current = { x: x / GRID_SIZE, y: y / GRID_SIZE, at: showNow() };
          else hand.magnetAt = showNow();
        } else if (tool === 'press') {
          // A hand on the top glass, its rate laid as this step's share (PLAN 18a-5).
          handPress(af, x, y, k, currentSettings.fingering ?? 0, simStepS, GRID_SCALE, viewerShare(currentSettings.closestViewers));

          /*
            That is the whole press. It used to add a twist on top: a
            ring of rotational velocity across the 30-cell disc, 40 x
            the press a cell at its middle, "the Photoscope's slides
            turned against each other". But a palm pressed straight down
            does not turn the glass, and on a thin gap a press closing
            the gap can only drive the liquid outward (the squish above
            and the solver's own pressure): the swirl was most of what a
            press did to the plate, and it made a squeeze look like a
            stir (PLAN 15g-18). A turned slide is a gesture of its own,
            and if it comes back it comes back as a tool that turns.
          */
        } else if (tool === 'blow') {
          /*
            A press held and never moved, on the lead plate, is a
            straw: one round bubble on the end of it, growing while
            the breath goes on (bubbles.ts, blow). A hand that has
            moved is the wind, a jet along the surface the way the
            hand has come (lib/blowAim.ts; lib/breath.ts),
            for as long as it is down. One straw (bubbles.ts keeps a
            single straw bubble), so the first finger blows it.
          */
          const now = performance.now();
          const dir = hand.blowDir = blowStep(hand.blowDir, x, y, strokeDx, strokeDy, now, simStep === 0, BLOW_LEASH * GRID_SCALE, share);
          const aim = blowAim(dir, now, af.thinGap);
          // The ferrofluid, straw or wind (PLAN.md §9n): along the hand's way while the wind has one (and for the hold's moment after, off a thin gap), a hole under a breath with none.
          const way = aim || blowGoing(dir, now);
          af.blowPhase(x, y, BLOW_RADIUS, BLOW_STRENGTH * k, way ? dir.x : 0, way ? dir.y : 0);
          if (activeLayerRef.current === 0 && primary && blowHeld(dir, now)) {
            // A volume a second through the straw, as the breath's speed (lib/breath.ts, strawFlow), not its stress.
            bubblesRef.current.blow(x, y, simStepS, strawFlow(k));
            blowStepsRef.current.straw++;
            // Before the hand's first move: a press held (tools.mjs).
            blowStepsRef.current.strawFirst++;
          } else {
            /*
              The wind. On a thin gap it is the breath's air on the
              film, whose flow takes the colour, the oil and the
              ferrofluid (PLAN.md §15g), and it lays no bubbles: air
              over a film this thin pushes it aside and folds none in
              (lib/breath.ts). With no way to blow (a press not yet
              the straw, a second finger held still) it is a puff,
              which on a thin gap waits on the jet's dimple (15g-2).
            */
            const carried = aim || !af.thinGap ? af.blowWind(x, y, BLOW_RADIUS, BLOW_STRENGTH * k, aim ? dir.x : 0, aim ? dir.y : 0) : 0;
            blowStepsRef.current.carried += carried;
            blowStepsRef.current.wind++;
            if (aim) blowStepsRef.current.directed++;
            if (carried > 0) blowStepsRef.current.carries++;
            if (af.lastBlowAired) blowStepsRef.current.aired++;
          }

        } else if (tool === 'finger') {
          // Moving pointer finger carried smoothly between events (lib/remoteHands.ts).
          smoothPointerFinger(remoteHandsRef.current, af, primary ? mousePosRef : hand, x, y, k, strokeDx, strokeDy, simStepS);

        } else if (tool === 'stirbar') {
          /*
            A stir bar under this hand (PLAN 47f, 53-15's S step): held, it
            spins up toward its rate and trails the hand; the bar itself is
            laid and spun with the other remote hands at the end of the step
            (stepRemoteHands), so a bar let go keeps turning while it runs
            down. Its rate is the Amount itself, not squared as a push is:
            Amount 1 is two turns a second and Amount 2 is four, the way a
            stirrer's dial reads (lib/stirBar.ts).
          */
          holdRemoteStirBar(remoteHandsRef.current, activeLayerRef.current, primary ? mousePosRef : hand, x, y, STIR_BAR.revS * kRaw);

        } else if (tool === 'spray') {
          // A sixtieth's throw, once a sixtieth (see `share` above): the drops a second, their size and their colour are sixty's at any rate.
          for (let n = dueCount(hand.clock, SIM_STEP, simStepS), i = 0; i < n; i++) {
            const { tx, ty } = throwAt(n, i, x, y, strokeDx, strokeDy);
            laySpray(af, tx, ty, 10 * GRID_SCALE * kSoft, 0.4 * k, bottleDye(liq) * poured.dose, rgb.r, rgb.g, rgb.b, 12, () => DICE.hands.float(), true, liq?.behaviour, bottleReach(liq, 1.5 * GRID_SCALE), k, k, heat, SIM_STEP);
          }

        } else if (tool === 'splatter') {
          for (let n = dueCount(hand.clock, SIM_STEP, simStepS), i = 0; i < n; i++) {
            const { tx, ty } = throwAt(n, i, x, y, strokeDx, strokeDy);
            laySplatter(af, tx, ty, Math.max(1, Math.round(5 * k)), 3, 15, 1.5 * k, bottleDye(liq) * poured.dose, rgb.r, rgb.g, rgb.b, () => DICE.hands.float(), true, liq?.behaviour, bottleReach(liq, 3 * GRID_SCALE), k, k, SIM_STEP);
          }

        } else if (tool === 'pour') {
          const conc = poured.dose * (bottleDye(liq) / 0.8);
          layPour(af, x, y, liq?.injectRadius, liq?.injectAmount, conc, rgb.r, rgb.g, rgb.b, heat, liq?.behaviour, k, currentSettings.dropHeight ?? 0, strokeDx, strokeDy, hand, simStep === 0, false, share);

        } else if (tool === 'rings') {
          /*
            The Rings tool (PLAN 56-1a, sim/ringsLay.ts): a ring as the hand
            lands and one every RINGS_EVERY seconds it is held, along the
            way the hand is moving, or in toward the middle from a hand
            held still. The bottle's dye rides in it as the slug a nozzle
            pushes out.
          */
          if (ringDue(hand.clock, simStepS)) {
            const going = hypot(strokeDx, strokeDy) > 0.15;
            layRing(af, x, y, going ? strokeDx : 0, going ? strokeDy : 0, k, rgb, bottleDye(liq) * poured.dose * kSoft);
          }

        } else if (tool === 'streak') {
          // A sixtieth's streak once a sixtieth, as the spray's throw, over the stroke a sixtieth makes (this step's over its sixtieths: half at 120, two at thirty).
          for (let n = dueCount(hand.clock, SIM_STEP, simStepS), i = 0; i < n; i++) {
            const { tx, ty } = throwAt(n, i, x, y, strokeDx, strokeDy);
            const mvLen = hypot(strokeDx, strokeDy) / (simStepS / SIM_STEP);
            const streakLen = Math.min(12 * GRID_SCALE, Math.max(3, mvLen * 2));
            layStreak(af, tx, ty, mvLen > 0 ? strokeDx : 1, mvLen > 0 ? strokeDy : 0, streakLen, 0.6 * k, bottleDye(liq) * poured.dose, rgb.r, rgb.g, rgb.b, true, liq?.behaviour, bottleReach(liq, 2 * GRID_SCALE), k, k, kSoft, SIM_STEP);
          }

        } else if ((currentSettings.dropHeight ?? 0) > 0.02) {
          // Held above the plate the dropper lets go of drops, not a
          // stream: one as the press lands, then one every DROP_EVERY
          // sixtieths of a second (six a second at any step rate, 46e-7),
          // each with the dye the stream would have laid, landing from the
          // height (sim/dropSplash.ts), and the bottle's liquid of those
          // seconds with it.
          hand.laid.steps++;
          if (everyDue(hand.clock, DROP_EVERY * SIM_STEP, simStepS)) {
            const amt = (liq?.injectAmount ?? 0.8) * DROP_EVERY * k;
            hand.laid.drops++;
            hand.laid.dye += amt * poured.dose;
            dropBottle(af, x, y, amt, rgb.r, rgb.g, rgb.b, poured.dose, liq?.behaviour, Math.round((liq?.injectRadius ?? 3) * GRID_SCALE), k, DROP_EVERY * SIM_STEP);
            if (heat > 0) af.addTemp(x, y, heat * 2);
          }
        } else {
          // dropper (default): physical tip width, rate set by Amount (`k`, 18c-5, 18c-11).
          const r = Math.max(1.5, Math.round((liq?.injectRadius ?? 3) * GRID_SCALE));
          const rate = k * toolPourFactor('dropper');
          const amt = (liq?.injectAmount ?? 0.8) * rate * poured.dose;
          hand.laid.steps++;
          hand.laid.dye += layStream(af, x, y, r, amt, poured.dose * (liq?.injectAmount ?? 0.8) / 0.8, rgb.r, rgb.g, rgb.b, heat, liq?.behaviour, rate);
        }
      }
      // Counted after the step it was read on (see the clock above).
      hand.clock++;
      if (primary) { strokeLastRef.current = hand.stroke; blowDirRef.current = hand.blowDir; dropClockRef.current = hand.clock; }
    }
    fluidsRef.current.forEach((f, li) => {
      if (!f) return;
      stepRemoteHands(remoteHandsRef.current, li, simStepS, f, li === 0 ? bubblesRef.current : null, simStep === 0, GRID_SCALE, f.gpu?.dishMetres);
      f.bankHand();
    });
  };
}
