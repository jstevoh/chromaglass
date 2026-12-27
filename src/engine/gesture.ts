/**
 * The hands' gestures on the plate (PLAN 50d-5d).
 *
 * `performGesture` is the one door every hand comes through that is not the
 * pointer's own drag: the phone pad, the gamepad, OSC, a replayed
 * performance, the room camera, the checks. `performGestureBanked` is the
 * same with the dye it laid banked for the regulator. Beside them, the three
 * small helpers the hands and the steps share: the turntable hand of a layer
 * (`spinHandOf`), a flood (`floodPour`, the paced scene's swell), and what a
 * pour from the Ferrofluid bottle does first (`handPoursFerro`).
 *
 * They were closures in `components/LiquidVisualizer.tsx`, lent to the
 * mount one by one (50d-5c), and read nothing of React's: only boxes of the
 * engine's state and its inbox, and the palette's `harmonyOf`. So they move
 * here word for word, at the component's own indent, in the order the
 * component had them, and are made once per plate (`plate.ts`
 * `makePlate`). `handPoursFerro` sat below the handle in the component; it
 * comes above `performGesture` here, which calls it, because a `const` is
 * read only once it is made.
 *
 * `PlateGesture` moved here from `components/visualizerHandle.ts` (which
 * re-exports it) because the engine may not import from `components/`:
 * the shape is the same, field for field. `messages.ts`'s `WireGesture`
 * becoming this one type is PLAN 50d-6.
 */
import { hexToRgb, harmonyColor } from '../constants';
import { BLOW_LEASH } from '../lib/blowAim';
import { BLOW_STRENGTH, remoteBlowRadius } from '../lib/handCarry';
import { holdRemoteBlow, clearRemoteBlow, holdRemoteFinger, holdRemoteStirBar, remoteStirKey } from '../lib/remoteHands';
import { STIR_BAR } from '../lib/stirBar';
import type { Rng } from '../lib/rng';
import { showNow } from '../lib/showClock';
import { SpinHand } from '../lib/turntable';
import { viewerShare } from '../lib/viewers';
import { GRID_SIZE, GRID_SCALE } from '../sim/constants';
import { DICE } from '../sim/dice';
import { dropBottle } from '../sim/dropSplash';
import type { FluidSimulation } from '../sim/fluidSimulation';
import { layRing } from '../sim/ringsLay';
import { laySpray, laySplatter, layStreak, layPour } from '../sim/spraySplatter';
import { LAYING_TOOLS, bottleDye, recordRemoteHold } from '../sim/tools';
import type { LiquidType } from '../types';
import type { EngineInbox } from './mount';
import type { Palette } from './palette';
import type { EngineState } from './state';
import { hypot } from '../lib/hypot';

/**
 * A gesture from any hand: `amount` (0..1, default 0.5) how hard this hand
 * pressed; `dx`/`dy` a direction (a blow's, a finger's drag); `color` the
 * colour laid and `clear` a clear liquid that laid none.
 *
 * `liquid` and `gain` are a MIDI pad's (PLAN 30c): a pad lays its own
 * liquid, not the bottle in hand, so the grid can pour oil on one row and
 * syrup on the next; and its own tool's size and physics (lib/padHits.ts:
 * a Tate drop, a spout's flow, times that tool's Amount squared, the
 * square the mouse's Amount is used at), not the mouse tool's Amount.
 * Absent, both are the hand's, as they always were.
 *
 * As `performGesture` takes it; was `components/visualizerHandle.ts`'s until 50d-5d.
 */
export interface PlateGesture {
  tool: string; x: number; y: number; dx?: number; dy?: number; color?: string; clear?: boolean; layer?: number; amount?: number; id?: number;
  liquid?: LiquidType; gain?: number;
}

/** Held to 0..1 (a score of the frame loop's dials). */
export const c01 = (v: number) => Math.max(0, Math.min(1, v));

/** The plate's gesture helpers, made once per plate from its state, its inbox and its palette. */
export function makeGestures(state: EngineState, inbox: EngineInbox, palette: Pick<Palette, 'harmonyOf'>) {
  const {
    fluidsRef, drainFrameRef, harmonyRef, bubblesRef, spinHandsRef, remoteHandsRef, magnetHandRef, remoteHoldsRef,
    ferroPouredAtRef, phaseByHandRef,
  } = state;
  const { activeLayerRef, selectedLiquidRef, settingsRef, toolAmountRef } = inbox;
  const { harmonyOf } = palette;
  const spinHandOf = (layer: number): SpinHand => (spinHandsRef.current[layer] ??= new SpinHand());
  /**
   * A flood: a wide, soft pour across a good share of the lead plate in one of
   * the working dyes, pushing the plate out of the way as it lands. `gust`
   * (0..1) is its size and force.
   *
   * Written once for two callers. It was the peak of an evolve gust (off now,
   * `EVOLVE_FLOODS`), and it is the moment a paced scene opens most swells
   * with (`lib/scenePacing.ts`), which is where a pour this big belongs: once
   * or twice a scene, with the light coming up on it, rather than whenever a
   * gust peaked.
   */
  const floodPour = (gust: number, energy: number, bubbles: number, dice: Rng, colourDice?: Rng) => {
    const af = fluidsRef.current[0];
    if (!af) return;
    // Evolve's flood leaves the colour to the palette's stream, as it always
    // did; a paced pour hands its own, so it cannot move the draws the
    // automation's palette picks read.
    const color = harmonyColor(harmonyRef.current, colourDice);
    const cx = GRID_SIZE * (0.25 + dice.float() * 0.5);
    const cy = GRID_SIZE * (0.25 + dice.float() * 0.5);
    // A third of the plate across, falling off to nothing, so it
    // is a pour arriving rather than a rectangle being filled.
    const R = GRID_SIZE * (0.18 + 0.16 * gust);
    const strength = (28 + energy * 40) * (0.5 + gust);
    for (let j = Math.max(1, Math.floor(cy - R)); j < Math.min(GRID_SIZE - 1, cy + R); j++) {
      for (let i = Math.max(1, Math.floor(cx - R)); i < Math.min(GRID_SIZE - 1, cx + R); i++) {
        const d = hypot(i - cx, j - cy) / R;
        if (d >= 1) continue;
        const fall = (1 - d) * (1 - d);
        af.addDensity(i, j, strength * fall * 0.06, color.r, color.g, color.b);
      }
    }
    // And it lands: a pour pushes the plate out of the way.
    af.blowAir(Math.floor(cx), Math.floor(cy), Math.floor(R * 0.45), 0.22 + energy * 0.25, true);
    // A pocket the pour lands on is taken into it (PLAN 38b); the rest move
    // only as far as the blow above moves the liquid round them.
    if (bubbles > 0) bubblesRef.current.engulf(Math.floor(cx), Math.floor(cy), R * 0.6);
  };
  /*
    A hand laying from the Ferrofluid bottle onto `af`, this step.

    A pour that starts while the plate draws no ferrofluid (Ferrofluid at 0)
    clears what is in the solver unseen first. A cut to a look with none
    leaves the last look's ring there, hidden by the amount at 0 (a look that
    asks for no ferrofluid leaves the field alone), and turning the amount up
    for this pour would have brought the whole ring back with one drop.
    Nothing visible goes: at 0 none of it is drawn. Only at the start of a
    pour (nothing laid from the bottle for a second), so the pour's own first
    drops are not cleared while the app's answer is a render away.
  */
  const handPoursFerro = (af: FluidSimulation) => {
    const now = showNow();
    if (now - ferroPouredAtRef.current > 1000 && (settingsRef.current.phaseAmount ?? 0) <= 0.002) af.gpu?.clearPhase?.();
    ferroPouredAtRef.current = now;
    if (af === fluidsRef.current[0]) phaseByHandRef.current = true;
  };
  /**
   * A gesture from any hand, applied to the plate.
   *
   * The mouse, the pen, the phone pad, the gamepad, OSC, a replayed
   * performance and — since the room camera — a person standing in front of
   * the lens all arrive here. Keeping it one function is what lets a new kind
   * of hand be added without teaching it about bubbles, beads or the squeeze
   * film all over again.
   */
  const performGesture = (g: PlateGesture) => {
    // The magnet moves no fluid itself: it is held where the gesture is, and
    // the next solver step pulls the ferrofluid toward it. Ahead of the drain
    // gate, since holding it over an emptying plate is harmless.
    switch (g.tool) {
      case 'magnet':
        magnetHandRef.current = { x: c01(g.x), y: c01(g.y), at: showNow() };
        return;
      /*
        A hand on the dish from anywhere but this screen's pointer: the
        remote's pad, a pen, OSC. Its point is the plate as the audience sees
        it (normalised, y up), so its angle round the middle is the hand's
        own. It moves no liquid: the dish turns under it (the frame's
        flywheel reads the hand), and a hand not heard from for a quarter of
        a second has let go (forgetQuiet there), since a pad's lift is not
        sent. Ahead of the drain gate, as the magnet is: a dish can be
        turned while it empties.
      */
      case 'spin': {
        const layer = Math.max(0, Math.floor(g.layer ?? activeLayerRef.current));
        // Each finger its own hand: two on one pad, or two remotes on one
        // plate, sharing one would read the jump between them as a whirl.
        const id = `gesture:${Number.isFinite(g.id) ? g.id : 0}`;
        if (Number.isFinite(g.x) && Number.isFinite(g.y)) spinHandOf(layer).move(id, g.x - 0.5, g.y - 0.5, showNow());
        return;
      }
    }
    const layer = g.layer ?? activeLayerRef.current;
    const af = fluidsRef.current[layer];
    if (!af || drainFrameRef.current > 0) return;
    recordRemoteHold(remoteHoldsRef.current, layer, g.id, g.x, g.y);
    const S = GRID_SIZE;
    const kToolRaw = toolAmountRef.current;
    // A MIDI pad brings its own tool's size and its own liquid (PlateGesture).
    const kTool = g.gain ?? kToolRaw * kToolRaw;
    const liqH = g.liquid ?? selectedLiquidRef.current;
    const kSoftTool = Math.sqrt(kTool);
    // Liquid laid on a pocket takes it (PLAN 38b). Nothing else here touches
    // the bubbles or the beads: they move because the hand moves the liquid
    // they sit in (PLAN 15g-17), through the forcing each tool does below.
    if (layer === 0 && Math.max(settingsRef.current.bubbles ?? 0, settingsRef.current.bubbleFizz ?? 0) > 0 && LAYING_TOOLS.has(g.tool)) {
      bubblesRef.current.engulf(g.x * GRID_SIZE, g.y * GRID_SIZE, 3 * kSoftTool * GRID_SCALE);
    }
    const x = Math.max(1, Math.min(S - 2, Math.round(g.x * S)));
    const y = Math.max(1, Math.min(S - 2, Math.round(g.y * S)));
    /*
      A colour the gesture carries is the colour that was laid, the bottle's
      own through its dye (laidColour, lib/liquidColour.ts: a take records
      it, the phone's and the remote's Drop send it), so it lands as it
      comes; `clear` is a clear liquid that laid none. With neither it is
      the harmony's.
    */
    const poured = { dose: g.clear ? 0 : 1 };
    const rgb = g.color ? hexToRgb(g.color) : harmonyColor(harmonyOf(layer));
    const dyeOf = (liq: LiquidType | undefined) => bottleDye(liq) * poured.dose;
    // 0.5 is the mouse; a pen pressed hard or a trigger pulled all the way is 1.
    // And the amount set for this tool, on top of how hard this hand pressed.
    const amt = Math.max(0.05, Math.min(1, g.amount ?? 0.5)) * 2 * kTool;
    if (LAYING_TOOLS.has(g.tool) && (liqH?.behaviour?.magnetic ?? 0) > 0) handPoursFerro(af);

    switch (g.tool) {
      case 'rings': layRing(af, x, y, g.dx ?? 0, g.dy ?? 0, kTool, rgb, dyeOf(liqH)); break;
      case 'blow':
        // The wind is the mouse's: air on the film on a thin gap, held
        // between this hand's messages (blowWind, PLAN.md 15g-5), and the
        // carries off one. Held still it is the straw's bubble (holdRemoteBlow), as the mouse's is.
        if (g.dx !== undefined && g.dy !== undefined && (g.dx !== 0 || g.dy !== 0)) {
          clearRemoteBlow(remoteHandsRef.current, layer, g.id);
          af.blowWind(x, y, remoteBlowRadius(amt, true), BLOW_STRENGTH * amt, g.dx, g.dy, true);
          af.blowPhase(x, y, remoteBlowRadius(amt, true), BLOW_STRENGTH * amt, g.dx, g.dy);
        } else {
          holdRemoteBlow(remoteHandsRef.current, layer, g.id, x, y, amt, BLOW_LEASH * GRID_SCALE);
          af.blowWind(x, y, remoteBlowRadius(amt, false), BLOW_STRENGTH * amt, 0, 0);
          af.blowPhase(x, y, remoteBlowRadius(amt, false), BLOW_STRENGTH * amt, 0, 0);
        }
        // It lays no bubbles, as the mouse's wind lays none (lib/breath.ts).
        break;
      case 'drop': {
        const liq = liqH;
        dropBottle(af, x, y, 5 * amt * bottleDye(liq), rgb.r, rgb.g, rgb.b, poured.dose, liq?.behaviour, Math.max(2, (liq?.injectRadius ?? 3) * GRID_SCALE), amt);
        af.addTemp(x, y, 0.6 * amt);
        break;
      }
      case 'streak': {
        const dx = g.dx ?? 1, dy = g.dy ?? 0;
        const liq = liqH;
        layStreak(af, x, y, dx, dy, 8 * GRID_SCALE, 0.6 * kTool, dyeOf(liq), rgb.r, rgb.g, rgb.b, true, liq?.behaviour, 2 * GRID_SCALE, kTool, kTool);
        break;
      }
      case 'press': {
        // Pressed harder, the film thins over a wider palm.
        const a = 0.002 + 0.004 * amt;
        const fg = settingsRef.current.fingering ?? 0;
        /*
          And over a narrower one in a near room (Closest Viewers, PLAN
          59-57b). This is the press a phone, a pad, a room's guest or a
          cue sends, a dent laid once, and like the hand's held press on the
          plate's own screen (sim/pressLay.ts `handPress`, which says why)
          it keeps its depth and takes the room's share of its footprint:
          the same load on a palm that fills the nearest eye as far as it
          did from two picture widths back. At Far the share is 1 and each
          radius is the number it was.
        */
        const room = viewerShare(settingsRef.current.closestViewers);
        af.applySquish(x, y, (20 + 12 * amt) * room, a, fg, true);
        af.applySquish(x, y, (12 + 6 * amt) * room, a, fg);
        af.applySquish(x, y, 6 * room, a, fg);
        af.squeezeOut(x, y, (20 + 12 * amt) * room * GRID_SCALE, a);
        break;
      }
      case 'finger': {
        // Remote finger at mouse strength, smoothed across steps between messages (lib/remoteHands.ts).
        if (g.dx !== undefined && g.dy !== undefined && (g.dx !== 0 || g.dy !== 0)) {
          holdRemoteFinger(remoteHandsRef.current, af, layer, g.id, x, y, S, g.dx, g.dy, amt, af.dtSeconds);
        }
        break;
      }
      /*
        A stir bar held from a pad, a pen, OSC or a replayed take (PLAN 47f):
        each message holds it a little longer under that hand, at the rate the
        tool's Amount sets (kTool is the Amount squared, or a MIDI pad's own
        gain, so its square root is the Amount: one Amount is two turns a
        second, as on the desk), times how hard this hand pressed, as the
        Press reads it: `amount` 0.5 is the mouse and turns at the Amount's
        rate, a pen pressed hard or the remote's own Amount slider at full
        turns at twice it, held to the bar's ten turns a second by holdStirBar. The bar is spun and laid with the other
        remote hands each step (stepRemoteHands); when the messages stop it
        runs down on its own.
      */
      case 'stirbar':
        holdRemoteStirBar(remoteHandsRef.current, layer, remoteStirKey(layer, g.id), Math.max(1, Math.min(S - 2, g.x * S)), Math.max(1, Math.min(S - 2, g.y * S)), STIR_BAR.revS * kSoftTool * Math.max(0.05, Math.min(1, g.amount ?? 0.5)) * 2);
        break;
      /*
        The laying tools from any other hand lay the bottle as the mouse's
        do (layBottle): a replayed take records the tool the hand held
        ('dropper', 'pour', ...), not 'drop', and every one of these fell
        through to colour alone, so a take played back with Oil or
        Ferrofluid in the bottle laid dye where the take had laid liquid.
        The bottle is the one picked now, which is what 'drop' has always
        read too: a take does not record which bottle it poured. So its dye
        follows the bottle as well (bottleDye): a take recorded with Water
        and played back with Ferrofluid picked lays the ferrofluid's whisper
        of dye, not the take's colour at full.
      */
      case 'spray': {
        const liq = liqH;
        laySpray(af, x, y, 10 * GRID_SCALE, 5 * kTool * 0.2, dyeOf(liq), rgb.r, rgb.g, rgb.b, 12, () => DICE.hands.float(), true, liq?.behaviour, 6 * GRID_SCALE, kTool * 0.5, kTool);
        break;
      }
      case 'splatter': {
        const liq = liqH;
        laySplatter(af, x, y, Math.max(2, Math.round(5 * kTool)), 2, 11, 4 * kTool * 0.25, dyeOf(liq), rgb.r, rgb.g, rgb.b, () => DICE.hands.float(), true, liq?.behaviour, 3 * GRID_SCALE, kTool, kTool);
        break;
      }
      case 'pour': {
        const liq = liqH;
        layPour(af, x, y, liq?.injectRadius, liq?.injectAmount, dyeOf(liq) / 0.8, rgb.r, rgb.g, rgb.b, 0, liq?.behaviour, kTool, settingsRef.current.dropHeight ?? 0, g.dx ?? 0, g.dy ?? 0, undefined, false, true);
        break;
      }
      default: { // dropper
        const liq = liqH;
        dropBottle(af, x, y, 4 * kTool * bottleDye(liq), rgb.r, rgb.g, rgb.b, poured.dose, liq?.behaviour, Math.max(2, (liq?.injectRadius ?? 3) * GRID_SCALE), kTool, af.dtSeconds);
      }
    }
  };
  /**
   * `performGesture` with the dye it laid banked for the regulator
   * (`FluidSimulation.bankHand`): the remote's pad, OSC, a replayed
   * performance and the room camera pour as a hand does. A separate function
   * so `npm run panel` still reads `performGesture`'s own switch for the tools
   * the engine acts on.
   */
  const performGestureBanked = (g: Parameters<typeof performGesture>[0]) => {
    for (const f of fluidsRef.current) f?.markHand();
    performGesture(g);
    for (const f of fluidsRef.current) f?.bankHand();
  };

  return { spinHandOf, floodPour, handPoursFerro, performGesture, performGestureBanked };
}
