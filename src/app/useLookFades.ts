import { useCallback, useRef, useEffect, type RefObject, type Dispatch, type SetStateAction } from 'react';
import type { GoOn, VisualizerSettings } from '../types';
import type { LookPhase } from '../sim/frameTypes';
import { clearShowInterval, showNow, showInterval, type ShowIntervalHandle } from '../lib/showClock';
import { rideSlot, type SettingRide } from '../lib/ride';
import { lookFadeStep, targetLook, type LaterWrites } from '../lib/lookFade';
import { extrasOf, isUserPresetId, type UserPreset } from '../lib/userPresets';
import { findPreset } from '../presets';
import { FADE_LEVEL_KEYS, LOOK_LEVEL_KEYS, type RowFades, type FadeWay } from '../lib/mixFade';
import type { ArmedLook } from './shared';
import type { SetItem, SetList } from '../lib/setList';
import type { ShowSequence } from '../lib/sequencer';
import type { LiquidVisualizerHandle } from '../components/LiquidVisualizer';
import type { MixSource } from '../lib/mixer';
import { setGoDoor } from './setNow';
import { keepWall, wallHasTwo } from '../lib/projectorBank';
import { keepStack } from '../lib/stackedLook';
import { stackBackFor } from '../presetsStacked';
import { focusDraws } from '../lib/projectorFocus';
import { crossAt, deckPlan, dishOf, drawingOf } from '../lib/deckDissolve';
import { clearLookFadeRing, setLookFadeRing, updateLookFadeRing } from '../lib/lookFadeRing';
import { applySetItemAddons } from './addonShelf';
import { GoLander, fadeOnTheBar, goAskEvery, type GoHeard } from '../lib/goOnMusic';
import { useHandFade } from './useHandFade';
import { goHeardNow, onGoCallOff, setGoLanded, setGoWait } from '../lib/goWait';

/**
 * Taking a look to the stage over a fade, without a clear: Go on the armed
 * look, Go now from the palette, the back plate's own look, and Revert.
 *
 * The fade walks the settings on the show timer (`lib/showClock.ts`), takes the
 * mixer's levels with it (`lib/lookFade.ts`), and hands the rows a hand is on
 * back to the hand. The state it moves is `useSetListState`'s.
 */
interface LookFadesDeps {
  lookFadeRef: RefObject<ShowIntervalHandle | null>;
  lookTakesLevels: () => void;
  flushRide: () => void;
  evolveLetsGo: () => void;
  ride: SettingRide;
  settingsRef: RefObject<VisualizerSettings>;
  setSettings: Dispatch<SetStateAction<VisualizerSettings>>;
  setFading: Dispatch<SetStateAction<number>>;
  rowFades: RowFades;
  laterWrites: LaterWrites;
  setLiveItemId: Dispatch<SetStateAction<string | null>>;
  setRideKeys: Dispatch<SetStateAction<(keyof VisualizerSettings)[]>>;
  setCued: Dispatch<SetStateAction<ArmedLook | null>>;
  sequencerRef: RefObject<{ startAt: (id: string, positionSec: number) => void; sequences: ShowSequence[]; } | null>;
  previousLook: RefObject<{ id: string | null; settings: VisualizerSettings; } | null>;
  pinnedPresetId: string | null;
  adoptPreset: (presetId: string) => void;
  visualizerRef: RefObject<LiquidVisualizerHandle | null>;
  lookPhase: (s: Partial<VisualizerSettings>) => LookPhase;
  cued: ArmedLook | null;
  fadeSeconds: number;
  userPresetsRef: RefObject<UserPreset[]>;
  backLook: { id: string; name: string; leaving?: boolean | undefined; } | null;
  setBackLook: Dispatch<SetStateAction<{ id: string; name: string; leaving?: boolean | undefined; } | null>>;
  setRowFading: Dispatch<SetStateAction<Partial<Record<MixSource, FadeWay>>>>;
  blackoutRef: RefObject<boolean>;
  setListRef: RefObject<SetList>;
}

export function useLookFades({
  lookFadeRef, lookTakesLevels, flushRide, evolveLetsGo, ride, settingsRef, setSettings, setFading,
  rowFades, laterWrites, setLiveItemId, setRideKeys, setCued, sequencerRef, previousLook,
  pinnedPresetId, adoptPreset, visualizerRef, lookPhase, cued, fadeSeconds, userPresetsRef,
  backLook, setBackLook, setRowFading, blackoutRef, setListRef,
}: LookFadesDeps) {
  /*
    The back plate and a stacked look (presetsStacked.ts). `backHeld` is read
    inside a Go's dissolve, which runs after a rack's delay, so it is a ref,
    not the render's `backLook`. `stackBack` is the back look a stacked Go
    sent, and only that one: the next Go of a one-plate look lets it go back
    to following the front, as the stack came in with the look, while a back
    look the operator sent by hand stays until they move it. `sendBackRef` is
    `sendBack`, declared below `sendLook`.
  */
  const backHeld = useRef(false);
  backHeld.current = !!backLook && !backLook.leaving;
  const stackBack = useRef<string | null>(null);
  const sendBackRef = useRef<(next: ArmedLook | null, seconds: number) => void>(() => {});
  /**
   * Send a look to the stage, over `seconds`. With no fade this is still not
   * a clear: `adoptPreset` takes the new dyes without wiping the plate.
   *
   * Taking the look as an argument rather than reading `cued` is what lets
   * ⇧⏎ in the palette send one that was never armed — arming it first and
   * then calling Go would read a `cued` that this render does not have yet.
   */
  /**
   * Crossfade the settings from where the plate is now to `to`, over
   * `seconds`. The one fade loop — Go, Revert and a new song all run through
   * it, and there were three copies of it before there were three callers.
   *
   * ~30 a second: a crossfade over seconds does not need sixty settings
   * objects a second, and the solver is the expensive part of a settings
   * change rather than React.
   */
  /*
    The room's settings (RIG_KEYS: the mixer, the dimmer, the film's and the
    logo's levels) are the same in `from` and `to`, both taken from the plate
    as the fade began, and each tick used to lay the whole blend down: so a
    film brought in from its take button, or a fader ridden, during a Go was
    put back to where it was when the Go was pressed, thirty times a second,
    for as long as the Go ran. They are the room's, not the look's, so each
    tick keeps them as they are now, and keeps a row taken from its button
    since the Go began as it is too (lib/lookFade's lookStep says why).
  */
  /*
    A Back (`back`) is the one fade that puts the room back too: it is undo,
    and the owner asked for it to go fully back (lib/lookFade's backStep).
    What a hand wrote after the Back began is left where the hand put it,
    and so is whatever `hold` names (the dimmer, while a blackout is on).
  */
  /*
    A Go's look change waiting inside a focus dissolve's rack (PLAN 51c), the
    front plate's and the back's: any later look change on that plate (a Go,
    a Back, a new song's fade) cancels it, so a look pressed later always wins.
    The Go's cue and live row were taken at the press, as a Go's always are;
    a song's fade landing in the first quarter of the rack is later, and its
    look is the one that stays.
  */
  const frontWait = useRef<ShowIntervalHandle | null>(null);
  const backWait = useRef<ShowIntervalHandle | null>(null);
  const fadeRingTargetRef = useRef<{ itemId: string | null; lookId: string | null } | null>(null);
  const liveItemRef = useRef<string | null>(null);
  const prevItemRef = useRef<string | null>(null);
  const startFadeRing = (itemId: string | null, lookId: string | null, seconds: number) => {
    if (seconds > 0) {
      fadeRingTargetRef.current = { itemId, lookId };
      setLookFadeRing(itemId, lookId, 0);
    } else {
      fadeRingTargetRef.current = null;
      clearLookFadeRing();
    }
  };
  const markLiveItem = (itemId: string | null) => {
    prevItemRef.current = liveItemRef.current;
    liveItemRef.current = itemId;
    setLiveItemId(itemId);
  };
  const revertLiveItem = (lookId: string | null, seconds: number) => {
    const prevItem = prevItemRef.current;
    prevItemRef.current = null;
    liveItemRef.current = prevItem;
    setLiveItemId(prevItem);
    startFadeRing(prevItem, lookId, seconds);
  };
  const stopWait = (w: RefObject<ShowIntervalHandle | null>) => { if (w.current) { clearShowInterval(w.current); w.current = null; } };
  /*
    Run a look change of `seconds`: at once, or, with Focus Dissolve up and a
    fade to hide it in, inside a rack of the projectors it changes (the
    visualizer's `rack`, lib/focusDissolve.ts): the rack runs the whole fade
    and the look change its middle half, so the look fade's own middle, where
    what cannot be halfway switches, lands on the widest blur. A cut is a cut,
    and so is a look on either side that the focus pass cannot blur (Glitter,
    the side lamp, the tank: `focusDraws`): there it is the plain fade.
  */
  const twoOnWall = wallHasTwo;
  /** After `delayMs` on the show clock, on wait `w` (at once for none). */
  const after = (w: RefObject<ShowIntervalHandle | null>, delayMs: number, fn: () => void) => {
    stopWait(w);
    if (!(delayMs > 0)) { fn(); return; }
    const at = showNow() + delayMs;
    w.current = showInterval(() => { if (showNow() < at) return; stopWait(w); fn(); }, 33, 'look-dissolve');
  };
  const dissolve = (w: RefObject<ShowIntervalHandle | null>, seconds: number, back: boolean, to: Partial<VisualizerSettings>, change: (seconds: number) => void) => {
    stopWait(w);
    const s = settingsRef.current;
    const two = twoOnWall(s);
    const blurs = focusDraws(s) && focusDraws({ ...s, ...to });
    const plan = (s.projRack ?? 0) > 0.005 && seconds > 0 && blurs ? visualizerRef.current?.rack(seconds, back, two) : null;
    if (!plan) { change(seconds); return; }
    after(w, plan.delayMs, () => change(plan.seconds));
  };

  /*
    The armed look faded in by a hand on a bar (PLAN 10-go-t, useHandFade.ts).
    It holds `lookFadeRef` while it runs, and everything here that starts a
    look change lets go of it first. Until the bar is moved it does nothing.
  */
  const hand = useHandFade({
    lookFadeRef, lookTakesLevels, flushRide, evolveLetsGo, ride, settingsRef, setSettings, setFading, rowFades, laterWrites,
    setRideKeys, setCued, previousLook, pinnedPresetId, adoptPreset, visualizerRef, lookPhase, cued, backLook, markLiveItem, stackBack,
    waiting: () => frontWait.current !== null,
    clearWay: () => { stopLanding(); stopDeck(); },
    extrasFor: (id) => backExtras(id),
    turnBack: (back, over, seconds) => {
      if (!back) { sendBackRef.current(null, seconds); return; }
      stopWait(backWait);
      if (backLeavingTimer.current) { clearShowInterval(backLeavingTimer.current); backLeavingTimer.current = null; }
      const look = userPresetsRef.current.find(p => p.id === back.id)?.settings ?? findPreset(back.id)?.settings ?? {};
      visualizerRef.current?.sendBack(back.id, targetLook(over, look), seconds, back.name, backExtras(back.id));
      setBackLook(back);
    },
  });

  const fadeSettingsTo = useCallback((to: VisualizerSettings, seconds: number, back = false, hold: readonly string[] = [], swapsRing = false) => {
    hand.letGo();
    if (lookFadeRef.current) { clearShowInterval(lookFadeRef.current); lookFadeRef.current = null; }
    stopWait(frontWait);
    lookTakesLevels();
    flushRide();
    evolveLetsGo();
    // From where a fader or an interrupted Go fade has the plate now, not where React last heard it.
    // The slot is the desk's kind: a Send to wall still fading has its own overlay up, which is the
    // wall's look on its way and not this plate's, and a slot that was not the desk's laid it into
    // `from`, so a Go pressed during one began from the wall's half-faded look.
    const liveBase = (ride.fadeOverlay as VisualizerSettings | null) ?? settingsRef.current;
    const from = ride.lay(liveBase as unknown as Record<string, unknown>, () => true, { ...rideSlot(), desk: true }) as unknown as VisualizerSettings;
    /*
      The levels the look also sets (the gel's, the lumia's) may have been in
      a row fade, which `lookTakesLevels` has just stopped. Its timer wrote a
      per-key overlay, and that is laid above the look fade's (lib/ride.ts,
      `over`), so a stopped row fade held its level where it stood for the
      whole Go and let go at the last tick, when React's value changed under
      it: the gel sat still for four seconds and then jumped. `from` has the
      level as it stood, which is where the Go should start it from, so the
      overlay has done its work and is dropped. The Go's own overlay goes up
      first, at its starting point, so there is no tick between the two in
      which the plate would show React's older value for the level. A take
      pressed after this (during the Go) lays its overlay again and is left
      to its button, as before.
    */
    const dropStoppedLevels = () => { for (const k of LOOK_LEVEL_KEYS) ride.clearKeyOverlay(k); };
    // `swapsRing`: the caller ran the visualizer's handoff, which swaps the
    // ferrofluid ring in one frame at the middle; the amount dips to nothing there (lib/lookFade's ringDip).
    // The handoff never runs shorter than a second, so a fade under a second would dip and come
    // back before the swap and then swap the ring at full strength: it keeps its straight line.
    const step = lookFadeStep(back, swapsRing && seconds >= 1);
    if (seconds <= 0) {
      fadeRingTargetRef.current = null;
      // The finished look goes up before the ring is cleared, here and at a fade's last tick below:
      // `ride.endFade` holds that order, and says what the other one showed.
      if (ride.readsFadeOverlay) dropStoppedLevels();
      ride.endFade(ride.readsFadeOverlay ? step(from, to, 1, settingsRef.current, hold) as unknown as Record<string, unknown> : null, clearLookFadeRing);
      setSettings(prev => step(from, to, 1, prev, hold));
      setFading(0);
      return;
    }
    const started = showNow();
    const ms = seconds * 1000;
    const bypassReact = ride.readsFadeOverlay;
    let switchedLayers = from.layerCount === to.layerCount;
    if (bypassReact) {
      setFading(1);
      ride.setFadeOverlay(step(from, to, 0, settingsRef.current, back ? hold : []) as unknown as Record<string, unknown>);
      dropStoppedLevels();
    }
    lookFadeRef.current = showInterval(() => {
      const t = Math.min(1, (showNow() - started) / ms);
      // A take pressed since the Go began (the gel's or the lumia's, whose
      // level the look also sets) is left to its button, to the Go's end;
      // and on a Back, anything else written since it began.
      const taken = back ? [...rowFades.levelsTakenSince(started), ...laterWrites.since(started), ...hold] : rowFades.levelsTakenSince(started);
      if (t >= 1) {
        if (lookFadeRef.current) clearShowInterval(lookFadeRef.current);
        lookFadeRef.current = null;
        fadeRingTargetRef.current = null;
        ride.endFade(bypassReact ? step(from, to, 1, settingsRef.current, taken) as unknown as Record<string, unknown> : null, clearLookFadeRing);
        setSettings(prev => step(from, to, 1, prev, taken));
        setFading(0);
        return;
      }
      if (fadeRingTargetRef.current) updateLookFadeRing(t);
      if (bypassReact) {
        const next = step(from, to, t, settingsRef.current, taken);
        ride.setFadeOverlay(next as unknown as Record<string, unknown>);
        if (!switchedLayers && next.layerCount !== settingsRef.current.layerCount) {
          switchedLayers = true;
          setSettings(prev => ({ ...prev, layerCount: next.layerCount }));
        }
      } else {
        setSettings(prev => step(from, to, t, prev, taken));
        setFading(t);
      }
    }, 33, 'look-fade');
    // lookTakesLevels closes over nothing that changes: the one RowFades and
    // React's own setter, so the callback is still made once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /*
    Stop the look change on its way and leave the plate reading `back`: for an
    Undo, which puts whole settings back at once (usePlateUndo). Without it
    the fade's timer ran on under the restore and its last tick wrote the new
    look over it: Undo pressed 0.3 s after a mash-up put everything back, and
    five seconds later six settings were the mash's again, the dyes among
    them, over a plate restored to the old liquid (PLAN 10-mash; Randomise and
    the phone's random look had the same path). A change still waiting inside
    a rack (`dissolve`) has not begun, and is called off too. `back` stands in
    the fade's overlay only until React has the same settings.
  */
  const cutFade = useCallback((back: VisualizerSettings) => {
    stopWait(frontWait);
    if (!lookFadeRef.current) return;
    clearShowInterval(lookFadeRef.current);
    lookFadeRef.current = null;
    fadeRingTargetRef.current = null;
    ride.endFade(ride.readsFadeOverlay ? { ...back } as unknown as Record<string, unknown> : null, clearLookFadeRing);
    setFading(0);
    // Refs, the one ride and React's own setter: nothing here changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** A user look's dyes, for the back plate to register as the front's Go does. */
  const backExtras = (id: string) => {
    const up = isUserPresetId(id) ? userPresetsRef.current.find(p => p.id === id) : null;
    return up ? extrasOf(up) : undefined;
  };

  /*
    Decks (PLAN 51c-2, lib/deckDissolve.ts): with two projectors on the wall,
    a Go goes to the dark one. Its dish (the solver's settings and the dyes,
    what a plate owns: 16a) changes while it is dark, the crossfade carries
    the light over the fade's middle half, the rest of the look (drawn on both
    plates by one pass) changes on the front over that same middle half, and
    the racks, with Focus Dissolve up, take the leaving projector out and
    bring the arriving one in. A hand on the crossfader takes it back from the
    glide; a later Go to either plate cancels what of this one is still to go in.
  */
  const deckCross = useRef<ShowIntervalHandle | null>(null);
  const deckBack = useRef<ShowIntervalHandle | null>(null);
  const deckCrossLast = useRef<number | null>(null);
  /** What of a deck Go is still to come: its glide and its back plate's dish (a Back, a later Go). */
  const stopDeck = () => {
    stopWait(deckCross);
    stopWait(deckBack);
    if (deckCrossLast.current !== null) {
      const x = deckCrossLast.current;
      deckCrossLast.current = null;
      ride.setKeyOverlay('projCross', x, true);
      setSettings(prev => (prev.projCross === x ? prev : { ...prev, projCross: x }));
    }
  };
  const deckGo = (next: ArmedLook, seconds: number) => {
    const s = settingsRef.current;
    const plan = deckPlan(s.projCross, seconds);
    stopWait(frontWait); stopWait(backWait); stopDeck();
    if ((s.projRack ?? 0) > 0.005 && focusDraws(s) && focusDraws({ ...s, ...next.settings })) visualizerRef.current?.deck(seconds, plan.to);
    const x0 = ride.readKeyOverlay('projCross') ?? s.projCross ?? 0.5, started = showNow(), ms = seconds * 1000;
    const useOverlay = ride.readsFadeOverlay;
    deckCross.current = showInterval(() => {
      if (laterWrites.wroteSince('projCross', started)) {
        deckCrossLast.current = null;
        if (useOverlay) ride.clearKeyOverlay('projCross');
        stopWait(deckCross);
        return;
      }
      const p = Math.min(1, (showNow() - started) / ms);
      const x = crossAt(p, x0, plan.to);
      if (useOverlay && p < 1) {
        deckCrossLast.current = x;
        ride.setKeyOverlay('projCross', x);
      } else {
        deckCrossLast.current = null;
        if (useOverlay) ride.setKeyOverlay('projCross', x, true);
        setSettings(prev => (prev.projCross === x ? prev : { ...prev, projCross: x }));
      }
      if (p >= 1) stopWait(deckCross);
    }, 33, 'deck-cross');
    previousLook.current = { id: pinnedPresetId, settings: s };
    // The rest of the look, on the front once the dish has landed (`deckPlan`).
    const rest = () => fadeSettingsTo(drawingOf(targetLook(settingsRef.current, next.settings), settingsRef.current), plan.lookSeconds);
    if (plan.to === 1) {
      // To the back plate: its own look, the front's dish left where it is.
      after(deckBack, plan.dishDelayMs, () => visualizerRef.current?.sendBack(next.id, targetLook(settingsRef.current, next.settings), plan.dishSeconds, next.name, backExtras(next.id)));
      setBackLook({ id: next.id, name: next.name });
      after(frontWait, plan.lookDelayMs, rest);
      return;
    }
    // To the front: the back plate, lit, keeps what it shows as a look of its own.
    const name = (pinnedPresetId && (userPresetsRef.current.find(p => p.id === pinnedPresetId)?.name ?? findPreset(pinnedPresetId)?.name)) || 'Projector B';
    if (visualizerRef.current?.pinBack(pinnedPresetId ?? 'deck', name)) setBackLook({ id: pinnedPresetId ?? 'deck', name });
    // The dish, then the rest: one fade at a time on the front.
    after(frontWait, plan.dishDelayMs, () => {
      adoptPreset(next.id);
      const target = targetLook(settingsRef.current, next.settings);
      visualizerRef.current?.handoff(Math.max(1, plan.dishSeconds), lookPhase(target));
      fadeSettingsTo(dishOf(target, settingsRef.current), plan.dishSeconds, false, [], true);
      after(frontWait, plan.lookDelayMs - plan.dishDelayMs, rest);
    });
  };
  useEffect(() => () => stopDeck(), []);

  /*
    A Go waiting for the music (PLAN 10-go, lib/goOnMusic.ts): the look, its
    fade, the lander that says when, and the timer that asks it. One at a
    time: a second Go that lands on the music replaces the first, and any Go
    that does not wait (`sendLook`, which every other way of sending a look
    comes through) drops it, so a look sent by hand is never overwritten a
    bar later by one that was still waiting.
  */
  const landing = useRef<{ look: ArmedLook; seconds: number; lander: GoLander; timer: ShowIntervalHandle | null; every: number } | null>(null);
  const stopLanding = (): boolean => {
    const l = landing.current;
    if (!l) return false;
    if (l.timer) clearShowInterval(l.timer);
    landing.current = null;
    setGoWait(null);
    return true;
  };
  /** What is armed now, for a landing to put back a look armed while it waited. */
  const cuedNow = useRef(cued);
  cuedNow.current = cued;

  const sendLook = useCallback((next: ArmedLook, seconds: number) => {
    stopLanding();
    hand.letGo();
    markLiveItem(next.item ?? null);
    // A set item's own strip and add-ons go up with it (and add-ons the previous item started turn off).
    if (next.rides && next.rides.length) setRideKeys(next.rides);
    applySetItemAddons(next.addons);
    if (next.sequence) {
      startFadeRing(null, null, 0);
      setCued(null);
      sequencerRef.current?.startAt(next.sequence, 0);
      return;
    }
    startFadeRing(next.item ?? null, next.id, seconds);
    setCued(null);
    stopDeck();
    if ((settingsRef.current.projDeck ?? 0) > 0.5 && seconds > 0 && twoOnWall(settingsRef.current)) { deckGo(next, seconds); return; }
    const from = settingsRef.current;
    previousLook.current = { id: pinnedPresetId, settings: from };
    // Pressing Go is a decision: the whole look, structure and all — and its
    // colours with it, handed over across the fade rather than left to
    // evaporate for minutes under the new ones. A cut still gets a second.
    // Inside a focus dissolve's rack, from the plate as it is when the change goes in.
    // All but a two-projector wall, which stays as the operator built it (lib/projectorBank's keepWall, PLAN 51c-7).
    // A stacked look sends its back look in the same fade; any other Go lets a
    // stack's back look go, and keeps a hand-sent one's dish (lib/stackedLook).
    const backId = stackBackFor(next.id, next.settings);
    const back = backId ? findPreset(backId) : undefined;
    dissolve(frontWait, seconds, false, next.settings, (fade) => {
      adoptPreset(next.id);
      const now = settingsRef.current;
      const target = keepWall(keepStack(targetLook(now, next.settings), now, !back && !stackBack.current && backHeld.current), now);
      visualizerRef.current?.handoff(Math.max(1, fade), lookPhase(target));
      fadeSettingsTo(target, fade, false, [], true);
      if (back) {
        // Straight to the visualizer, not through `sendBack`: this Go's rack
        // has already run, and a second one for the back would blur twice.
        stopWait(backWait);
        visualizerRef.current?.sendBack(back.id, targetLook(target, back.settings), fade, back.name, backExtras(back.id));
        setBackLook({ id: back.id, name: back.name });
        stackBack.current = back.id;
      } else if (stackBack.current) {
        stackBack.current = null;
        sendBackRef.current(null, fade);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinnedPresetId, adoptPreset, fadeSettingsTo]);

  /**
   * Send a look when the music says (PLAN 10-go): on the next bar line, in
   * four, eight or sixteen bars, or at the next section, by `on` or, left
   * out, by the room's Go On setting. With `now`, and for a sequence (which
   * keeps its own time), this is `sendLook` and nothing else runs.
   *
   * Otherwise the look waits here. The plate is asked where the bar is at the
   * pace `goAskEvery` says (33 ms, and 4 ms over the last tenth of a second),
   * because the answer from a plate in a worker is one ask old and the
   * landing is held to a frame (lib/goOnMusic.ts, "Two clocks"). When
   * the lander says so the look goes through `sendLook`, with its fade moved
   * to whole bars so it ends on the music as well. With no tempo it goes
   * after a third of a second, as it was asked, and leaves no mark.
   */
  /*
    The look that waited goes up, by the music or by a second press. A look
    armed while it waited is still the next one: `sendLook` clears the cue, as
    a Go does, so it is put back, whichever of the two sent the waiting look
    (the second press used to lose it). The send is read from a ref: the wait
    can be sixteen bars long, and the `sendLook` of the render the Go was
    pressed in would write that render's look as the one to go Back to.
  */
  const sendLookRef = useRef(sendLook);
  sendLookRef.current = sendLook;
  const sendWaited = (next: ArmedLook, seconds: number) => {
    const armed = cuedNow.current;
    stopLanding();
    sendLookRef.current(next, seconds);
    if (armed && armed !== next && (armed.item ?? armed.id) !== (next.item ?? next.id)) setCued(armed);
  };

  const landLook = useCallback((next: ArmedLook, seconds: number, on?: GoOn) => {
    const mode: GoOn = on ?? settingsRef.current.goOn ?? 'now';
    if (mode === 'now' || next.sequence) { sendLook(next, seconds); return; }
    stopLanding();
    const armedMs = showNow();
    const l = { look: next, seconds, lander: new GoLander(mode, armedMs), timer: null as ShowIntervalHandle | null, every: 0 };
    landing.current = l;
    const ask = () => {
      if (landing.current !== l) return;
      const nowMs = showNow();
      // The wall's plate is the one asked, since it is the one that hears the
      // show (lib/goWait.ts, `goHeardNow`); the desk's own only where there is no wall.
      let heard: GoHeard | null = null;
      try { heard = ((goHeardNow() ?? visualizerRef.current?.songShape()) as GoHeard | undefined) ?? null; } catch { heard = null; }
      const plan = l.lander.hear(heard, nowMs);
      if (plan.fire) {
        setGoLanded({ name: next.name, how: plan.how });
        sendWaited(next, plan.how === 'none' ? seconds : fadeOnTheBar(seconds, plan.barMs, plan.beatMs));
        return;
      }
      setGoWait({
        lookId: next.id, itemId: next.item ?? null, name: next.name, mode, left: plan.left, how: plan.how,
        progress: plan.dueMs !== null && plan.dueMs > armedMs ? Math.min(1, Math.max(0, (nowMs - armedMs) / (plan.dueMs - armedMs))) : null,
      });
      const every = goAskEvery(plan, nowMs);
      if (every !== l.every) {
        if (l.timer) clearShowInterval(l.timer);
        l.every = every;
        l.timer = showInterval(ask, every, 'look-landing');
      }
    };
    ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendLook]);
  // A look laid some other way calls the wait off (lib/goWait.ts, `callOffGo`).
  useEffect(() => { onGoCallOff(() => { stopLanding(); hand.letGo(); }); return () => { stopLanding(); onGoCallOff(null); }; }, []);

  /**
   * Go: the armed look, at the chosen fade, when the room's Go On says (or
   * `on`, for the phone's long press and the pad that lands on the bar). A Go
   * while a look is already waiting for the music sends that look at once:
   * the second press is the operator saying "now".
   */
  const goLook = useCallback((seconds?: number, on?: GoOn) => {
    const w = landing.current;
    if (w) { sendWaited(w.look, w.seconds); return; }
    // A look part way in by hand: Go finishes it from there. One the bar was only brushed for goes back out, under the look that is armed.
    if (hand.held() && hand.go(seconds ?? hand.look()?.fade ?? fadeSeconds)) return;
    hand.back(fadeSeconds);
    if (cued) landLook(cued, seconds ?? cued.fade ?? fadeSeconds, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cued, fadeSeconds, landLook]);

  const cueLook = useCallback((presetId: string) => {
    const up = isUserPresetId(presetId) ? userPresetsRef.current.find(p => p.id === presetId) : null;
    const built = up ? undefined : findPreset(presetId);
    const settings = up ? up.settings : built?.settings;
    const name = up?.name ?? built?.name ?? presetId;
    if (settings) setCued({ id: built?.id ?? presetId, name, settings });
  }, []);

  /** What a set item will send: its look with its own controls on top, or its sequence. */
  const lookOfItem = useCallback((item: SetItem): ArmedLook | null => {
    const extra = { item: item.id, fade: item.fade, rides: item.rides, addons: item.addons };
    if (item.kind === 'sequence') {
      const seq = sequencerRef.current?.sequences.find(q => q.id === item.ref);
      return seq ? { id: `sequence:${seq.id}`, name: item.name ?? seq.name, settings: {}, sequence: seq.id, ...extra } : null;
    }
    const up = isUserPresetId(item.ref) ? userPresetsRef.current.find(p => p.id === item.ref) : null;
    const built = up ? undefined : findPreset(item.ref);
    const base = up ? up.settings : built?.settings;
    if (!base) return null;
    return { id: built?.id ?? item.ref, name: item.name ?? up?.name ?? built?.name ?? item.ref, settings: { ...base, ...((item.controls ?? {}) as Partial<VisualizerSettings>) }, ...extra };
  }, []);
  const cueItem = useCallback((itemId: string) => {
    const item = setListRef.current.items.find(i => i.id === itemId);
    const look = item ? lookOfItem(item) : null;
    if (look) setCued(look);
  }, [lookOfItem]);
  /** Arm a row of the desk's list, whichever list it is showing. */
  const cueAny = useCallback((id: string) => {
    if (setListRef.current.items.length > 0) cueItem(id); else cueLook(id);
  }, [cueItem, cueLook]);
  /** Play set-list item `index` (0-based) with its own fade, the way Go does. */
  const playSetItem = useCallback((index: number) => {
    const item = setListRef.current.items[index];
    const look = item ? lookOfItem(item) : null;
    if (look) sendLook(look, look.fade ?? fadeSeconds);
  }, [lookOfItem, sendLook, fadeSeconds]);

  /** For the debug hook (`useCheckHooks`), which is installed once and calls through this. */
  const goLookNowRef = useRef<((presetId: string, seconds?: number) => void) | null>(null);
  /**
   * The same, for a look that was never armed — the palette's ⇧⏎. At once,
   * unless `on` asks for a place in the music: Shuffle's timer hands the
   * room's Go On here (lib/shuffle.ts, PLAN 14z-9).
   */
  const goLookNow = useCallback((presetId: string, seconds = fadeSeconds, on: GoOn = 'now') => {
    const up = isUserPresetId(presetId) ? userPresetsRef.current.find(p => p.id === presetId) : null;
    const built = up ? undefined : findPreset(presetId);
    const look = up ? { id: presetId, name: up.name, settings: up.settings }
      : built ? { id: built.id, name: built.name, settings: built.settings } : null;
    if (look) landLook(look, seconds, on);
  }, [fadeSeconds, landLook]);
  goLookNowRef.current = goLookNow;

  /*
    Go to Back Plate (PLAN.md §16a): the cued look to the back plate alone.

    The same look a Go would send, resolved over the live settings the same
    way (`targetLook`), handed to the visualizer, which takes from it only
    what the back plate owns: its solver settings and its dyes. The front
    plate, the picture and the cue list's live row are untouched; the cue is
    spent, as a Go spends it. A cued sequence is a whole show, not a dish, so
    it has no back-plate Go.
  */
  // On the show's clock, not the wall's (13-native-film-1c): a stepped film
  // (a Song film, or the Mac app's `--film-step`) lets the back look go when
  // the show reaches the fade's end, not when the wall does, so the stage's
  // label does not leave seconds of film early. One shot: it clears itself.
  const backLeavingTimer = useRef<ShowIntervalHandle | null>(null);
  const sendBack = useCallback((next: ArmedLook | null, seconds: number) => {
    // A hand on the back plate makes it the operator's, no longer the stack's.
    stackBack.current = null;
    if (backLeavingTimer.current) { clearShowInterval(backLeavingTimer.current); backLeavingTimer.current = null; }
    stopWait(backWait);
    stopDeck();
    if (!next) {
      visualizerRef.current?.sendBack(null, null, seconds);
      // Kept on the stage while it fades back (see `leaving`), then let go.
      setBackLook(b => (b && seconds > 0 ? { ...b, leaving: true } : null));
      if (seconds > 0) {
        const once = showInterval(() => {
          clearShowInterval(once);
          if (backLeavingTimer.current === once) backLeavingTimer.current = null;
          setBackLook(null);
        }, seconds * 1000, 'back-look-leaving');
        backLeavingTimer.current = once;
      }
      return;
    }
    if (next.sequence) return;
    dissolve(backWait, seconds, true, next.settings, (seconds) => visualizerRef.current?.sendBack(next.id, targetLook(settingsRef.current, next.settings), seconds, next.name, backExtras(next.id)));
    setBackLook({ id: next.id, name: next.name });
    setCued(null);
  }, []);
  sendBackRef.current = sendBack;

  /*
    The stack for a look laid at once on clean glass: App's applyPreset, which
    the remote's and the MCP's `preset`, a MIDI pad and a sound cue all reach.
    sendLook above stacks a stacked look's back plate inside its dissolve, but
    that hard load never went through sendLook, so it laid the front and left
    the back as it was. Filmed on the Mac (12-19): play_look_now of Lava Star
    drew the lava alone, the moiré never came, until a hand sent it to the
    back plate. So the same two things happen here, with no fade: a stacked
    look sends its back with its own look over the front's; any other look
    takes back a back plate the last stack put there (stackBack), and leaves
    one the operator sent, as the Go does. The front's settings are passed in
    because settingsRef still holds the last look's until App's setSettings
    renders; the back's handover waits for the second plate to exist.
  */
  const stackOnLay = useCallback((presetId: string, frontSettings: Partial<VisualizerSettings>) => {
    // A look laid this way is the operator's newest word: one still waiting
    // for the bar is dropped, or it would land on top of this one bars later.
    stopLanding();
    hand.letGo(targetLook(settingsRef.current, frontSettings));
    const backId = stackBackFor(presetId, frontSettings);
    const back = backId ? findPreset(backId) : undefined;
    if (back) {
      stopWait(backWait);
      stopDeck();
      const front = targetLook(settingsRef.current, frontSettings);
      visualizerRef.current?.sendBack(back.id, targetLook(front, back.settings), 0, back.name, backExtras(back.id));
      setBackLook({ id: back.id, name: back.name });
      stackBack.current = back.id;
    } else if (stackBack.current) sendBack(null, 0);
  }, [sendBack]);

  const goBackPlate = useCallback((seconds?: number) => {
    if (cued && !cued.sequence) sendBack(cued, seconds ?? cued.fade ?? fadeSeconds);
  }, [cued, fadeSeconds, sendBack]);

  /** The same, for a look picked straight from a list (the phone's looks sheet). */
  const backLookNow = useCallback((presetId: string, seconds = fadeSeconds) => {
    const up = isUserPresetId(presetId) ? userPresetsRef.current.find(p => p.id === presetId) : null;
    const built = up ? undefined : findPreset(presetId);
    const look = up ? { id: presetId, name: up.name, settings: up.settings }
      : built ? { id: built.id, name: built.name, settings: built.settings } : null;
    if (look) sendBack(look, seconds);
  }, [fadeSeconds, sendBack]);

  const backFollowsFront = useCallback(() => sendBack(null, fadeSeconds), [fadeSeconds, sendBack]);
  /** The visualizer let go of the back look on its own (a render began or ended). */
  const backLookCleared = useCallback(() => {
    stackBack.current = null;
    if (backLeavingTimer.current) { clearShowInterval(backLeavingTimer.current); backLeavingTimer.current = null; }
    stopWait(backWait);
    setBackLook(null);
  }, []);
  useEffect(() => () => { if (backLeavingTimer.current) clearShowInterval(backLeavingTimer.current); }, []);

  /** One step back, at the same fade. The fastest fix mid-show is undo. */
  const revertLook = useCallback(() => {
    // Back on a Go that has not landed yet calls it off; there is nothing on the plate to undo.
    if (stopLanding()) return;
    // A look part way in by hand goes back out from there. A brush of the bar goes out too, and is not what this Back was pressed for.
    const held = hand.held();
    if (hand.back(fadeSeconds) && held) return;
    const prev = previousLook.current;
    if (!prev) return;
    previousLook.current = null;
    // A Back puts the crossfade back too (the room, lib/lookFade's backStep): a deck Go's glide stops.
    stopDeck();
    evolveLetsGo();
    revertLiveItem(prev.id, fadeSeconds);
    const backItem = liveItemRef.current ? setListRef.current.items.find(i => i.id === liveItemRef.current) : undefined;
    applySetItemAddons(backItem?.addons);
    if (prev.id) adoptPreset(prev.id);
    visualizerRef.current?.handoff(Math.max(1, fadeSeconds), lookPhase(prev.settings));
    // A take still walking stops where it is: the Back puts every row's level
    // back and was pressed later, and two walks writing one setting would
    // fight a tick at a time. Every row, not only the ones whose level moved
    // since the Go: the Back writes them all, a row at its old level included.
    if (rowFades.handOn(FADE_LEVEL_KEYS)) setRowFading(rowFades.running());
    // A blackout on stays on: a Back that faded the dimmer up would light the
    // wall with the Blackout button still lit.
    fadeSettingsTo(prev.settings, fadeSeconds, true, blackoutRef.current ? ['dimmer'] : [], true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fadeSeconds, adoptPreset, fadeSettingsTo]);

  /*
    The owner's assistant arms and Goes through the desk's own callbacks
    (app/setNow.ts, PLAN 44k-3): an item armed by number is what a click on
    its row arms, a Go now is the palette's, the back plate's three are the
    Mixer's. Each says why not where the desk would do nothing in silence (an
    item whose look has gone, a look not in the library, a sequence armed for
    the back plate), so the assistant hears it rather than reporting a Go
    that never happened.
  */
  useEffect(() => {
    const items = () => setListRef.current.items;
    const gone = (i: number) => `item ${i + 1}'s look or sequence is not here any more`;
    const known = (id: string) => (isUserPresetId(id) ? userPresetsRef.current.some(p => p.id === id) : !!findPreset(id));
    setGoDoor({
      // A fade named with the arm is that Go's own, as an item's own fade is (`sendLook` reads it first).
      arm: (i, seconds) => { const look = items()[i] ? lookOfItem(items()[i]) : null; if (!look) return gone(i); setCued(seconds === undefined ? look : { ...look, fade: seconds }); return null; },
      goItem: (i, seconds) => { const look = items()[i] ? lookOfItem(items()[i]) : null; if (!look) return gone(i); sendLook(look, seconds ?? look.fade ?? fadeSeconds); return null; },
      goLook: (id, seconds) => { if (!known(id)) return `no look ${id} in the library`; goLookNow(id, seconds); return null; },
      backArmed: (seconds) => {
        if (!cued) return 'nothing is armed';
        if (cued.sequence) return 'a sequence is a whole show, not a dish: it has no back plate';
        goBackPlate(seconds);
        return null;
      },
      backLook: (id, seconds) => { if (!known(id)) return `no look ${id} in the library`; backLookNow(id, seconds); return null; },
      backFollow: () => { backFollowsFront(); return null; },
    });
    return () => setGoDoor(null);
  }, [lookOfItem, sendLook, goLookNow, goBackPlate, backLookNow, backFollowsFront, cued, fadeSeconds]);

  useEffect(() => () => { if (lookFadeRef.current) clearShowInterval(lookFadeRef.current); ride.setFadeOverlay(null); stopWait(frontWait); stopWait(backWait); clearLookFadeRing(); }, []);

  return {
    fadeSettingsTo, cutFade, sendLook, landLook, goLook, cueLook, lookOfItem, cueItem, cueAny, playSetItem,
    goLookNowRef, goLookNow, goBackPlate, backLookNow, backFollowsFront, backLookCleared, revertLook, stackOnLay,
  };
}
