import { useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { VisualizerSettings } from '../types';
import type { LookPhase } from '../sim/frameTypes';
import type { LiquidVisualizerHandle } from '../components/LiquidVisualizer';
import type { PresetExtras } from '../engine/messages';
import { follow, sideOf, CAUGHT_UP, TAKEOVER_STEP } from '../lib/handFade';
import { darkDeck } from '../lib/deckDissolve';
import { isPulled, setHandArmed, setHandDoor, setHandFade } from '../lib/handFadeStore';
import { lookFadeStep, targetLook, type LaterWrites } from '../lib/lookFade';
import { clearLookFadeRing, onClearLookFade, setLookFadeRing, updateLookFadeRing } from '../lib/lookFadeRing';
import { LOOK_LEVEL_KEYS, type RowFades } from '../lib/mixFade';
import { keepWall, wallHasTwo } from '../lib/projectorBank';
import { rideSlot, type SettingRide } from '../lib/ride';
import { clearShowInterval, showInterval, showNow, type ShowIntervalHandle } from '../lib/showClock';
import { keepStack } from '../lib/stackedLook';
import { findPreset } from '../presets';
import { stackBackFor } from '../presetsStacked';
import { applySetItemAddons } from './addonShelf';
import type { ArmedLook } from './shared';

/**
 * Fading the armed look in by hand (PLAN 10-go-t): the settings half, and what
 * a Go does besides settings, moved by a bar instead of by a timer. The dyes
 * are the plate's (`engine/handBlend.ts`), told where the bar is from here.
 *
 * It is `useLookFades`' and called from there. It takes the same timer box
 * (`lookFadeRef`), so the one rule that keeps two fades off one plate holds
 * for this one too, and everything that starts a fade lets go of the bar first
 * (`letGo`). Until a hand moves the bar nothing here runs: no timer, no word
 * to the plate, no settings.
 *
 * The look is not live until it is all the way in. A Go marks its row and
 * clears the cue when it is pressed, because it will arrive. A hand may turn
 * round, so the cue, the live row, the item's strip and add-ons and the look
 * to go Back to all wait for the top; at the bottom the look is still armed
 * and nothing has happened.
 */
interface HandFadeDeps {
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
  setRideKeys: Dispatch<SetStateAction<(keyof VisualizerSettings)[]>>;
  setCued: Dispatch<SetStateAction<ArmedLook | null>>;
  previousLook: RefObject<{ id: string | null; settings: VisualizerSettings } | null>;
  pinnedPresetId: string | null;
  adoptPreset: (presetId: string) => void;
  visualizerRef: RefObject<LiquidVisualizerHandle | null>;
  lookPhase: (s: Partial<VisualizerSettings>) => LookPhase;
  cued: ArmedLook | null;
  backLook: { id: string; name: string; leaving?: boolean | undefined } | null;
  /** A look change is waiting inside a focus dissolve's rack. */
  waiting: () => boolean;
  /** Drops what else is still to come: a Go waiting for the music, a deck Go's glide. */
  clearWay: () => void;
  markLiveItem: (itemId: string | null) => void;
  extrasFor: (id: string) => PresetExtras | undefined;
  /** The back look a stacked Go sent, and that one only (`useLookFades`). */
  stackBack: RefObject<string | null>;
  /** The back plate to this look over `seconds`, or null to follow the front; the cue is left alone. */
  turnBack: (back: { id: string; name: string } | null, over: VisualizerSettings, seconds: number) => void;
}

interface Run {
  look: ArmedLook;
  from: VisualizerSettings; to: VisualizerSettings;
  /** What a Back from the finished look goes to. */
  wasId: string | null; wasSettings: VisualizerSettings;
  timer: ShowIntervalHandle;
  started: number; last: number;
  at: number; target: number; side: 0 | 1;
  /** A Go or a Back finishing it, as travel per ms; 0 while a hand has it. */
  rate: number;
  /** A hand has just taken over and the plate is still on its way to where that hand is. */
  catching: boolean;
  /** The settings object the last tick read, so a bar at rest writes only when something else moved. */
  seen: VisualizerSettings | null; drawn: number;
  /** The back plate's look as the fade began, and the one this look is stacked on. */
  backWas: { id: string; name: string } | null; wasStack: boolean;
  back: { id: string; name: string } | null;
}

/** How long a stacked look's back plate takes to change, seconds: it goes over on its own when the bar crosses the middle. */
const BACK_SECONDS = 2;
const step = lookFadeStep(false, true);
type Loose = Record<string, unknown>;
/**
 * Two projectors with Decks on, and the front plate the darker of the two. A
 * Go there changes the front plate in the dark and then brings its projector
 * up. The bar moves no projector: it would change a dish nobody sees while
 * the room watched the other one. So it is shut and says so, and a Go works.
 */
const frontDark = (s: VisualizerSettings): boolean => (s.projDeck ?? 0) > 0.5 && wallHasTwo(s) && darkDeck(s.projCross) === 0;
const FRONT_DARK = 'Front plate is dark: use Go';

export interface HandFadeHold {
  /**
   * Something else has the plate: stop here, leaving it as it stands. With
   * `laid`, a whole look is being written over this one by the caller, and
   * the plate goes straight to that: nothing of the blend may reach the
   * settings after it. A look picked from the library with the bar half way
   * was laid and then overwritten by the half it replaced, 56 settings of it.
   */
  letGo: (laid?: VisualizerSettings) => void;
  /** Whether a hand, or a Go finishing for it, has a look part way in; not for a bar only brushed (`BRUSHED`). */
  held: () => boolean;
  /** Finish it forward from where it is, at a whole fade's `seconds`. False when nothing is in the hand. */
  go: (seconds: number) => boolean;
  /** The same, back to the look that was playing. */
  back: (seconds: number) => boolean;
  /** The look in the hand, for its own fade time. */
  look: () => ArmedLook | null;
}

export function useHandFade(deps: HandFadeDeps): HandFadeHold {
  const live = useRef(deps);
  live.current = deps;
  const run = useRef<Run | null>(null);
  // A pull that was refused because the last Go had not finished, so the hand is already part way when the bar lets it in.
  const refused = useRef(false);
  const made = useRef<(HandFadeHold & { move: (target: number, took: boolean) => boolean; dropped: () => void }) | null>(null);

  made.current ??= (() => {
    const { lookFadeRef, ride, settingsRef, setSettings, setFading, rowFades, laterWrites } = deps;
    const plate = () => live.current.visualizerRef.current;
    /*
      What the fade leaves where it is: a mixer level taken from its button,
      as in a Go, and anything a hand has written since the fade began. A Go
      is over in seconds and writes over a fader ridden during it. A bar may
      stand half way for a whole song, and a fader that did nothing for that
      long, because thirty times a second the blend put it back, would be a
      broken fader.
    */
    const taken = (r: Run) => [...rowFades.levelsTakenSince(r.started), ...laterWrites.since(r.started)];
    const blend = (r: Run, now: VisualizerSettings, at = r.at) => step(r.from, r.to, at, now, taken(r), r.side === 1);

    /** The record gone and the timer with it. What is on the plate is the caller's. */
    const drop = (r: Run) => {
      run.current = null;
      clearShowInterval(r.timer);
      if (lookFadeRef.current === r.timer) lookFadeRef.current = null;
      setHandFade(null);
    };
    const tell = (r: Run) => setHandFade({
      lookId: r.look.id, itemId: r.look.item ?? null, name: r.look.name, at: r.at, target: r.target, auto: r.rate > 0,
    });

    /** The bar has crossed the middle: the back plate of a stacked look goes over with what else has no halfway. */
    const cross = (r: Run) => {
      const d = live.current;
      const to = r.side === 1 ? (r.back ?? (r.wasStack ? null : r.backWas)) : r.backWas;
      const had = r.side === 1 ? r.backWas : (r.back ?? (r.wasStack ? null : r.backWas));
      if (to?.id === had?.id) return;
      d.turnBack(to, r.side === 1 ? r.to : r.from, BACK_SECONDS);
      d.stackBack.current = to && (r.side === 1 || r.wasStack) ? to.id : null;
    };

    const draw = (r: Run) => {
      const now = settingsRef.current;
      const moved = r.at !== r.drawn;
      // A bar at rest has nothing new to say, unless the room moved under it: the blend carries the room's settings as they are now.
      if (!moved && (now === r.seen || !ride.readsFadeOverlay)) return;
      const side = sideOf(r.side, r.at);
      const crossed = side !== r.side;
      r.side = side;
      // The plate is told first, so its palette is the nearer look's before that look's parts reach it in the settings.
      if (moved) plate()?.handBlend({ at: r.at, side: r.side });
      if (crossed) cross(r);
      r.drawn = r.at;
      r.seen = now;
      if (moved) updateLookFadeRing(r.at);
      if (ride.readsFadeOverlay) {
        const next = blend(r, now);
        ride.setFadeOverlay(next as unknown as Loose);
        // How many plates there are is React's to build, so it is told when that switches, either way.
        if (crossed && next.layerCount !== now.layerCount) setSettings(prev => ({ ...prev, layerCount: next.layerCount }));
      } else {
        setSettings(prev => blend(r, prev));
        setFading(r.at);
      }
      tell(r);
    };

    /** At an end: the fade is over, and at the top the look is live. */
    const land = (r: Run) => {
      const d = live.current;
      const end = r.at >= 1 ? 1 : 0;
      r.at = end;
      draw(r);
      const keep = taken(r);
      const last = (now: VisualizerSettings) => step(r.from, r.to, end, now, keep, end === 1);
      drop(r);
      // The finished look goes up before the ring is cleared, as at the end of a Go (`ride.endFade` says what the other order showed).
      ride.endFade(ride.readsFadeOverlay ? last(settingsRef.current) as unknown as Loose : null, clearLookFadeRing);
      setSettings(last);
      setFading(0);
      if (end === 1) {
        d.previousLook.current = { id: r.wasId, settings: r.wasSettings };
        d.markLiveItem(r.look.item ?? null);
        if (r.look.rides && r.look.rides.length) d.setRideKeys(r.look.rides);
        applySetItemAddons(r.look.addons);
        d.adoptPreset(r.look.id);
        // The cue is spent, unless another look was armed while this one was in the hand.
        d.setCued(c => (c && (c.item ?? c.id) === (r.look.item ?? r.look.id) ? null : c));
      }
      plate()?.handBlend({ at: end, side: end, done: true });
    };

    const tick = () => {
      const r = run.current;
      if (!r) return;
      const now = showNow();
      const dt = Math.max(0, now - r.last);
      r.last = now;
      if (r.rate > 0) {
        const most = r.rate * dt;
        r.at = Math.abs(r.target - r.at) <= most ? r.target : r.at + Math.sign(r.target - r.at) * most;
      } else {
        r.at = follow(r.at, r.target, dt, r.catching ? TAKEOVER_STEP : 1);
        if (Math.abs(r.target - r.at) <= CAUGHT_UP) r.catching = false;
      }
      if (r.at === r.target && (r.at === 0 || r.at === 1)) { land(r); return; }
      draw(r);
    };

    const start = (): Run | null => {
      const d = live.current;
      const look = d.cued;
      // One fade at a time: a Go already running has the plate, and grabbing it is not this bar's (10-go-t says which look the bar is for).
      if (!look || look.sequence || lookFadeRef.current || d.waiting() || frontDark(settingsRef.current)) return null;
      // From where a fader has the plate now, as a Go starts (`fadeSettingsTo` says why each of these).
      d.lookTakesLevels();
      d.flushRide();
      d.evolveLetsGo();
      const now = settingsRef.current;
      const base = (ride.fadeOverlay as VisualizerSettings | null) ?? now;
      const from = ride.lay(base as unknown as Loose, () => true, { ...rideSlot(), desk: true }) as unknown as VisualizerSettings;
      const backId = stackBackFor(look.id, look.settings);
      const back = backId ? findPreset(backId) : undefined;
      const backWas = d.backLook && !d.backLook.leaving ? { id: d.backLook.id, name: d.backLook.name } : null;
      const wasStack = !!d.stackBack.current;
      const to = keepWall(keepStack(targetLook(now, look.settings), now, !back && !wasStack && !!backWas), now);
      const at = showNow();
      const r: Run = {
        look, from, to, wasId: d.pinnedPresetId, wasSettings: now, timer: showInterval(tick, 33, 'hand-fade'),
        started: at, last: at, at: 0, target: 0, side: 0, rate: 0, catching: false, seen: null, drawn: 0,
        backWas, wasStack, back: back ? { id: back.id, name: back.name } : null,
      };
      run.current = r;
      lookFadeRef.current = r.timer;
      setLookFadeRing(look.item ?? null, look.id, 0);
      plate()?.handBlend({ at: 0, side: 0, start: { from: d.lookPhase(from), to: { id: look.id, extras: d.extrasFor(look.id), phase: d.lookPhase(to) } } });
      if (ride.readsFadeOverlay) {
        setFading(1);
        ride.setFadeOverlay(blend(r, now) as unknown as Loose);
        for (const k of LOOK_LEVEL_KEYS) ride.clearKeyOverlay(k);
      }
      return r;
    };

    const finish = (target: 0 | 1, seconds: number): boolean => {
      const r = run.current;
      if (!r) return false;
      r.target = target;
      r.rate = seconds > 0 ? 1 / (seconds * 1000) : Infinity;
      if (seconds > 0) { tell(r); return true; }
      r.at = target;
      land(r);
      return true;
    };

    return {
      move: (target, took) => {
        let r = run.current;
        // Only a real pull calls off a Go waiting for the music: a brush leaves it, and it lands over the brush.
        const pulls = isPulled(0, target) && !(r && isPulled(r.at, r.target));
        if (!r) {
          if (!(target > 0)) { refused.current = false; return false; }
          r = start();
          if (!r) { refused.current = true; return false; }
          // The hand went on moving while the last Go finished. The plate walks after it, and does not jump to it.
          if (refused.current) r.catching = true;
          refused.current = false;
        } else if (r.look !== live.current.cued && live.current.cued && !isPulled(r.at, r.target)) {
          // Brushed, and another look armed since: this one is on its way out (the effect below), and the pull is the armed one's.
          refused.current = true;
          return false;
        }
        if (pulls) live.current.clearWay();
        // A hand on a bar that was finishing by itself has it from where it is, and no faster than a takeover may.
        if (took || r.rate > 0) r.catching = true;
        if (r.rate > 0) { r.rate = 0; r.last = showNow(); }
        r.target = target;
        tell(r);
        return true;
      },
      go: (seconds) => finish(1, seconds),
      back: (seconds) => finish(0, seconds),
      look: () => run.current?.look ?? null,
      held: () => { const r = run.current; return !!r && isPulled(r.at, r.target); },
      letGo: (laid) => {
        const r = run.current;
        if (!r) return;
        const now = settingsRef.current;
        const keep = taken(r);
        const stood = (s: VisualizerSettings) => step(r.from, r.to, r.at, s, keep, r.side === 1);
        drop(r);
        // The plate stays as the hand left it: what comes next starts from there, and until it does React holds the same.
        if (ride.readsFadeOverlay) ride.setFadeOverlay((laid ?? stood(now)) as unknown as Loose, true);
        if (!laid) setSettings(stood);
        setFading(0);
        clearLookFadeRing();
        plate()?.handBlend(null);
      },
      // The timer was taken by something that does not know the bar (a song being rendered takes every look fade's): it has seen to the settings.
      dropped: () => {
        const r = run.current;
        if (!r || lookFadeRef.current === r.timer) return;
        drop(r);
        setFading(0);
        plate()?.handBlend(null);
      },
    };
  })();
  const hold = made.current;

  useEffect(() => {
    setHandDoor(hold.move);
    const off = onClearLookFade(hold.dropped);
    return () => { off(); setHandDoor(null); setHandArmed(null); setHandFade(null); if (run.current) clearShowInterval(run.current.timer); run.current = null; };
  }, [hold]);
  // Another look armed over one the bar was only brushed for: the brushed one goes back out, and the bar is the armed one's.
  const { cued } = deps;
  useEffect(() => { if (cued && hold.look() && hold.look() !== cued && !hold.held()) hold.back(BACK_SECONDS); }, [cued, hold]);
  const armed = cued && !cued.sequence ? cued.name : null;
  const shut = armed && frontDark(deps.settingsRef.current) ? FRONT_DARK : null;
  useEffect(() => { setHandArmed(armed, shut); }, [armed, shut]);
  return hold;
}
