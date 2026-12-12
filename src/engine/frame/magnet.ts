/**
 * Where the magnet is (PLAN 50c-7d): `magnetFor`, the function the solver's
 * steps call on each plate's look to place its magnet, moved here from
 * `renderFrame` in `components/LiquidVisualizer.tsx` as it was written.
 *
 * It was a closure the frame made afresh on every frame, but it closes over
 * nothing of the frame's: every name it reads is a ref, a constant or an
 * import, and its clock is `showNow()`, asked when it is called. So it is
 * made once per effect run here and the frame hands the same function to
 * `stepPlate` where it handed the new one, which reads and writes exactly
 * what it did and is one closure fewer a frame for the collector.
 *
 * Why it goes with the fold. It is the last of the stage before the steps:
 * the comment that explains it (kept with it, below) is the owner's report
 * of a magnet that walked back to the centre on its own, and the session
 * that next reads "the magnet does not stay where I put it" should find it
 * in one small file, not at line 2,200 of the component.
 *
 * The lines are the frame's, four spaces to the left: the arrow was six in
 * under `renderFrame` and is two in here, inside `makeMagnetFor`. Nothing was
 * renamed, copied or reordered; `return magnetFor;` is the only new line.
 */
import type { StepRefs } from './stepRefs';
import type { Box } from '../types';
import type { Emit } from '../inbox';
import { MAGNET_RADIUS } from '../../gpu/wgsl/magnetDisc';
import { magnetRadiusAt } from '../../lib/magnetSize';
import { showNow } from '../../lib/showClock';
import { GRID_SIZE } from '../../sim/constants';
import type { VisualizerSettings } from '../../types';

/** What the magnet reads and writes of the component, each under its own name there (the steps' refs by their type there). */
export type MagnetRefs = Pick<StepRefs, 'fluidsRef' | 'settingsRef' | 'toolAmountRef' | 'isAutomatedRef' | 'isActiveRef' | 'extraHandsRef' | 'magnetHandRef'> & {
  magnetLookRef: Box<{ x: number; y: number } | null>;
  magnetWalkRef: Box<number>;
  magnetWalkAtRef: Box<number>;
  magnetStepRef: Box<Record<string, unknown>>;
  lastMagnetRef: Box<{ x: number; y: number; strength: number; height: number; radius: number; held: boolean; field: number } | null>;
  /** The engine's voice back to its host (`inbox.ts`): asking for the magnet's settings is a `magnetInHand` event. */
  emit: Emit;
  magnetToldRef: Box<number>;
};

/** The magnet: made once per effect run, handed to the steps (`stepPlate`) each frame. */
export function makeMagnetFor(refs: MagnetRefs) {
  const {
    fluidsRef, settingsRef, toolAmountRef, isAutomatedRef, isActiveRef, extraHandsRef, magnetHandRef,
    magnetLookRef, magnetWalkRef, magnetWalkAtRef, magnetStepRef, lastMagnetRef, emit, magnetToldRef,
  } = refs;
  /*
    Where the magnet is this frame.

    A hand on it wins: the Magnet tool (or the phone pad, or a replay)
    puts it where the pointer is, at no less than a firm pull, for as long
    as the hand keeps touching it (a quarter of a second of grace).

    And where the hand lets go of it, it stays. It used to go back to the
    look's own place a quarter of a second after the last touch, which on
    almost every look is the middle of the plate (magnetX and magnetY are
    0.5 unless a look says otherwise, and none does), so the ferrofluid
    the hand had just dragged to a corner flowed back to the centre on its
    own. Reported by the owner: "I don't like how the magnet draws the
    ferrofluid back to the center automatically. I want to just control
    it with the mouse." A magnet set down under a dish stays where it was
    put, so this one does too: at the look's own strength and height once
    released (the firm, low pull is the hand pressing it up to the glass),
    and not walking, since a walk is the magnet moving on its own.

    What takes it back from the hand is the look placing its magnet
    somewhere: Magnet Across or Up moved (the slider, a MIDI fader, a
    patch), seen as the lead plate's magnetX or magnetY changing from one
    frame to the next. Evolve no longer drifts those two (lib/drift.ts),
    so the automation cannot do it behind the performer's back. A new look
    that keeps the magnet where the last one had it leaves the hand's
    placement alone.

    With no hand ever on it and the automation on, a look with ferrofluid
    on it gets a magnet that walks: a slow figure around where the look
    put it, faster when the music is. A magnet that sits still under a
    still plate is a photograph of ferrofluid, not ferrofluid. Every other
    look is handed its settings untouched.
  */
  const magnetFor = <T extends Partial<VisualizerSettings>>(look: T): T => {
    const now = showNow();
    const lead = fluidsRef.current[0];
    if (lead) { lead.extraMagnets = []; lead.magnetRadius = MAGNET_RADIUS; }
    const hand = magnetHandRef.current;
    const held = hand !== null && now - hand.at < 250;
    const lookX = look.magnetX ?? 0.5, lookY = look.magnetY ?? 0.5;
    const seen = magnetLookRef.current;
    magnetLookRef.current = { x: lookX, y: lookY };
    if (!held && hand && seen && (Math.abs(lookX - seen.x) > 1e-4 || Math.abs(lookY - seen.y) > 1e-4)) {
      magnetHandRef.current = null;
    }
    // Let go of, and left where the hand put it.
    const placed = !held && magnetHandRef.current !== null;
    const strength = look.magnetStrength ?? 0;
    // The walk is a look setting, so a look (or a test) that places its
    // magnet keeps it there. Random Evolve walks it on any ferrofluid
    // look: at once, gently, and from then on its drift wanders the
    // setting itself (lib/drift.ts), which is what the slider shows.
    const walk = Math.max(look.magnetWalk ?? 0, isAutomatedRef.current ? 0.35 : 0);
    const walks = !held && !placed && walk > 0 && isActiveRef.current
      && strength > 0 && (look.phaseAmount ?? 0) > 0.002;
    // Ferrofluid field strength follows the look or its cords (9j, 9af); never amplified by audio outside cords.
    const field = look.ferroLabyrinth ?? 0;
    /*
      A hand bringing a magnet to a look that has none: the look takes
      it, at the strength the Magnet tool has always given such a look,
      so that let go it is set down under the glass where the hand left
      it (placed, below) rather than taken away with the hand.

      Read from the settings as the app holds them, not the folded look:
      the app answers from its own Magnet Strength, and a sound-learn
      patch riding the folded one must not decide whether the look has
      a magnet. And asked again a few times a second for as long as the
      hand holds it, rather than once a hold: a look fade that lands
      during the hold sets the strength back to the target look's, and
      a hold told only once would then set down a magnet with none. The
      app ignores a call when the look already has its magnet.
    */
    /*
      And no ferrofluid of its own. From 9x the first touch on a plate
      with none laid a pool under the hand, as big as Magnet Size, so a
      magnet over a bare plate did something; the owner, 2026-10-04: "Why
      does the magnet add ferrofluid? It should only work on ferrofluid
      that is already there." A magnet is a field. It moves the
      ferrofluid that was poured, and over a dish with none it moves
      nothing, which is what a real one does. The ferrofluid comes from
      the bottle (the Ferrofluid liquid with a laying tool) or the look.

      What the hold still tells the app is whether there is any in the
      solver to draw (phaseIsLive: something laid it and nothing has
      cleared it since), so Ferrofluid is turned up only over ferrofluid
      that is there. Turned up over none, the frame loop's "turned up on
      a bare plate" pour would lay the look's ring, which is the magnet
      adding ferrofluid again by the back door.
    */
    const ferroThere = !!(lead?.gpu as { phaseIsLive?: boolean } | undefined)?.phaseIsLive;
    const told = settingsRef.current;
    if (held && ((told.magnetStrength ?? 0) <= 0 || (ferroThere && (told.phaseAmount ?? 0) <= 0.002)) && now - magnetToldRef.current > 250) {
      magnetToldRef.current = now;
      emit({ type: 'event', at: performance.now(), event: { event: 'magnetInHand', ferrofluid: ferroThere } });
    }
    if (!held && !placed && !walks) {
      // Said as it is, so the harness does not read the last held magnet
      // as still held once the hand has gone stale.
      lastMagnetRef.current = { x: lookX, y: lookY, strength, height: look.magnetHeight ?? 0.25, radius: MAGNET_RADIUS, held: false, field };
      return look;
    }
    let mx: number, my: number, ms = strength, mh = look.magnetHeight ?? 0.25;
    if (held) {
      // A magnet in the hand is pressed up under the glass: low and
      // strong, so it grabs what is near it and drags it along, where a
      // look's own magnet is held further off and gathers broadly.
      mx = hand.x; my = hand.y; ms = Math.max(strength, 0.9) * toolAmountRef.current; mh = Math.min(mh, 0.15);
    } else if (placed) {
      mx = hand?.x ?? lookX; my = hand?.y ?? lookY;
    } else {
      const last = magnetWalkAtRef.current || now;
      magnetWalkAtRef.current = now;
      magnetWalkRef.current += Math.min(0.1, (now - last) / 1000) * 0.35 * (0.6 + 0.6 * walk);
      const t = magnetWalkRef.current;
      mx = (look.magnetX ?? 0.5) + 0.34 * walk * Math.sin(t * 0.9);
      my = (look.magnetY ?? 0.5) + 0.28 * walk * Math.sin(t * 1.3 + 1.1);
    }
    /*
      The magnet's size (Magnet Size, lib/magnetSize.ts): held or set
      down it is the same magnet, k times as wide with its face
      where it was, its height and strength as they were (PLAN.md 9v).
      Not the walk's: that is the look's own magnet, which nobody's hand
      chose. Read from the folded look, so a patch (a fader's LFO, the
      room, the sound) aimed at Magnet Size moves it as it moves any
      other setting.
    */
    const radius = held || placed ? magnetRadiusAt(look.magnetSize ?? settingsRef.current.magnetSize) : MAGNET_RADIUS;
    if (lead) lead.magnetRadius = radius;
    lastMagnetRef.current = { x: Math.max(0.05, Math.min(0.95, mx)), y: Math.max(0.05, Math.min(0.95, my)), strength: ms, height: mh, radius, held, field };
    // The other fingers' magnets, while the first is held (see the hands
    // loop): each finger that held one within the same quarter second.
    if (lead) {
      const extras: { x: number; y: number }[] = [];
      if (held) {
        for (const h of extraHandsRef.current.values()) {
          if (extras.length < 3 && h.magnetAt !== undefined && now - h.magnetAt < 250) {
            extras.push({ x: Math.max(0.05, Math.min(0.95, h.x / GRID_SIZE)), y: Math.max(0.05, Math.min(0.95, h.y / GRID_SIZE)) });
          }
        }
      }
      lead.extraMagnets = extras;
    }
    return Object.assign(magnetStepRef.current, look, {
      magnetX: Math.max(0.05, Math.min(0.95, mx)),
      magnetY: Math.max(0.05, Math.min(0.95, my)),
      magnetStrength: ms,
      magnetHeight: mh,
      ferroLabyrinth: field,
    }) as T;
  };
  return magnetFor;
}
