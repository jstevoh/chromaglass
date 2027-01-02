/**
 * A hand on a fader, between the cable and React.
 *
 * A controller sends a couple of hundred messages a second and the app keeps
 * its settings in React state, and wiring one straight to the other was wrong
 * in two ways that both showed up as the same symptom: a fader that did not
 * track.
 *
 * **The read-back was late.** Soft takeover has to compare where the fader is
 * against where the setting is, and it uses the same comparison to notice
 * somebody *else* moving the setting — a preset loading, a slider on the
 * phone — so that a fader left at 80% does not slam the value back the moment
 * it twitches. Reading that out of React state meant reading a value up to
 * several messages old, so a fader moved at any speed looked like an edit from
 * elsewhere on *every* message. It dropped its pickup and then refused to take
 * it back, because the value it was being asked to cross was the stale one it
 * had just been stranded at. Measured: of sixteen messages in a sweep, two
 * landed, and the dimmer sat at 0.53 with the fader at the top.
 *
 * **Every message was its own React update.** A MIDI callback is its own task,
 * so there is nothing for React to batch it with: two hundred renders of the
 * whole app per second to move one bar by a pixel.
 *
 * So the ride keeps its own value. Writes are answered instantly and truthfully
 * from here. The plate reads them here on every frame (`lay`), and React, whose
 * only job left is the number on the desk, is handed them ten times a second.
 * Once a frame was the first answer, and it still rendered the whole app sixty
 * times a second while a fader moved (PLAN.md §14f).
 *
 * The part that needs care is knowing when to stop believing itself. The
 * shadow must survive a render that has not caught up yet, or the lateness is
 * straight back; and it must be given up the moment something else really did
 * move the setting, or soft takeover stops working. So each key remembers the
 * value that actually reached React, and a rendered value that disagrees with
 * *that* — never with the un-flushed shadow — is somebody else's edit.
 *
 * **The plate may be told later than the fader (PLAN.md 54i-2d).** A message
 * reaches this class whenever the main thread got round to it: in
 * `npm run inputstamp` the positions of a ride were drawn a mean 15 ms after
 * the hand made them, anywhere from 5 to 30. Hits, presses and phone gestures
 * already trade that wander for a constant (Input Delay: each is laid the same
 * number of milliseconds after it was made, whenever it arrived), and a fader
 * that landed on arrival beside them moved the picture a wandering moment
 * before the hits it was played with. A ride cannot join the gestures' line as
 * it is, though, because it is not a list of onsets to perform. It is one
 * value per key, read by parties who must not all wait: soft takeover has to
 * read the newest value at once (the first fault above), React is told as
 * before, and so is the audience's screen. Only the plate is held back. So a
 * write made with the delay above 0 is kept twice: the shadow takes it at
 * once, and the plate's view of that key stays on the value it was drawing
 * until the write's own time comes (`lay`).
 */

import { clockIsFixed } from './showClock';
import { trustStamp, INPUT_DELAY_MAX_MS, makeInputDelay, holdInput, releaseInputs } from './inputStamp';

/** What the app's settings look like from here: names to numbers. */
type Live = Record<string, unknown>;

/**
 * One key as the plate sees it while writes to it are held: the value the
 * plate still draws, and how many of the key's writes are waiting on the line.
 *
 * There is one record per key and every held write of that key carries it, so
 * the record itself says whether a write still belongs. When somebody else
 * takes the key back (`observe`) or everything is forgotten (`reset`) the
 * record is dropped, and a write that comes due carrying a dropped record
 * lands on nothing. A count alone would not do: the writes of the ride that
 * was dropped would count down the ride that followed it on the same key, and
 * land that one early.
 */
interface Hold { late: number; left: number }
interface HeldWrite { key: string; value: number; hold: Hold }

/**
 * One reader's last answer from `lay`, so a frame whose base and ride have not
 * changed is handed the same object again rather than a new copy.
 */
export interface RideSlot { base: Live | null; version: number; out: Live | null; desk?: boolean }
export const rideSlot = (): RideSlot => ({ base: null, version: -1, out: null });
/** A view that takes every key the ride carries (`shown`). */
const everyKey = (): boolean => true;

/**
 * The Input Delay a ride is held by, in ms, from whatever a settings object holds for it:
 * 0 when it is unset or not a positive number, and 0 on a fixed clock, where a film or a
 * check steps time itself and a write must land in the frame it was made (the plate's own
 * line holds nothing there either, engine/heldGestures.ts). One rule, read by the class
 * for what it holds and by `app/useRemote.ts`'s `patch` case for whether a non-ride patch
 * is held, so the two cannot disagree about whether a delay is in force.
 */
export function rideDelay(d: unknown): number {
  if (clockIsFixed()) return 0;
  return typeof d === 'number' && d > 0 ? Math.min(d, INPUT_DELAY_MAX_MS) : 0;
}

/**
 * Is this settings patch a ride, and if so which keys does it ride to which values?
 * (PLAN.md 54i-2d, 54i-2d-batch.) A phone's fader and xy pad reach the display as a
 * `patch` message, the same message its toggles, pickers and tiles send, and the display
 * used to put all of them through one 50 ms batch (app/useRemote.ts `queuePatch`): right
 * for an edit, but it meant a fader ride landed when its packet arrived plus whatever was
 * left of the batch, both the uneven lag Input Delay exists to iron out and 50 ms of delay
 * even when Input Delay is 0. So a patch that is nothing but finite numbers is handed, key
 * by key, to the ride's line with the phone's stamp: at Input Delay 0 it lands on the plate
 * at its next frame, and with Input Delay up it lands at its stamp plus the delay like a
 * controller's fader. This function is only the question; the caller owns the two doors.
 *
 * Null (not a ride) on a fixed clock, where a film or a check steps time itself and
 * nothing may ride; and when the patch is empty, is not a plain object, or carries any
 * value that is not a finite number. A mixed patch is refused whole rather than split:
 * one press that sets a number and a mode is one intention, and landing its halves at
 * two different times would show a state nobody asked for (with Input Delay up,
 * `app/useRemote.ts` holds the whole patch together until its stamp plus the delay,
 * PLAN.md 54i-2d-mixed). The values are returned as sent; the ride's door (App's
 * `rideSetting`) clamps each one as it clamps a controller's. The second parameter is kept
 * for existing callers; `rideDelay` still governs whether a ride or a patch is held.
 */
export function rideOfPatch(patch: unknown, _delay?: unknown): [string, number][] | null {
  if (clockIsFixed() || typeof patch !== 'object' || patch === null || Array.isArray(patch)) return null;
  const rides = Object.entries(patch);
  if (rides.length === 0) return null;
  for (const [, v] of rides) if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return rides as [string, number][];
}

/**
 * Word that the ride changed, for a plate that is not in this thread (50d-5b-1).
 *
 * The page's own plate asks `lay` at the top of every frame it draws, so a
 * write is in the next picture whatever happens in between. An engine in a
 * worker, or in the Mac's helper, cannot ask: it is sent the ride as a
 * message, and until this existed the message left on the page's next
 * animation frame, which is up to a whole frame after the fader moved (mean
 * about 8 ms at 60 Hz) and never, on a page whose frames have stopped (a
 * hidden tab, a window on another Space) while the wall plays on.
 *
 * `at` is when the fader moved, on the page's clock (the write's stamp where
 * it can be trusted, its arrival otherwise). `due` is when the plate is to
 * have it: `at` itself, or `at` plus Input Delay for a write that is held.
 * The listener is called inside `write`, after the shadow has the value, so a
 * `lay` made from it already shows the write (or, held, still shows the value
 * before it, until `due`).
 */
export type RideNews = (at: number, due: number) => void;

/**
 * A ride as a plate is handed it: the function that lays it over a base, and,
 * where the ride can say so, a way to hear that it changed. A plain function
 * is still one of these, heard only by asking again.
 */
export interface RideLay<S> {
  (base: S): S;
  /** Hear every write. Returns the call that stops it. */
  news?: (heard: RideNews) => () => void;
}

export class SettingRide {
  /** Who is told of a write (`news`). Empty on the page's own plate, which asks every frame. */
  private heard = new Set<RideNews>();
  /** What the fader last asked for. The truth, until React catches up. */
  private shadow = new Map<string, number>();
  /** What has actually been handed to React, for spotting other people's edits. */
  private flushed = new Map<string, number>();
  /** Bumped whenever the shadow or what is held changes, for `lay`'s reuse. */
  private version = 0;
  /** The keys the plate is still drawing an earlier value of (54i-2d). */
  private held = new Map<string, Hold>();
  /** Their writes, in the order they were made: the gestures' own ring. */
  private line = makeInputDelay<HeldWrite>();
  /** The settings React last rendered (`observe`): the delay, and what a key held before its first write. */
  private live: Live | null = null;

  /**
   * Input Delay as the ride knows it, in milliseconds. Read from the settings
   * this class is already shown on every render, and from its own shadow first
   * since the delay is a setting a fader may be riding. Under a fixed clock (an
   * export, a check) nothing is held, as with the gestures: those frames are
   * not played in real time, so there is no hand to keep time with.
   */
  private delay(): number {
    return rideDelay(this.shadow.get('inputDelay') ?? this.live?.inputDelay);
  }

  /**
   * The fader moved, at `at` when the message said when: a `performance.now()`
   * time, which is what MIDI's timeStamp is and what a phone's stamp is mapped
   * onto.
   *
   * Takeover, React and the cast have the value at once, as ever. With Input
   * Delay above 0 the plate has it at `at` plus the delay. A write with no
   * stamp is held from its arrival, the most that is known about it. One whose
   * time has already passed (a stalled tab, a delay shorter than the hop) is
   * not held at all: it is late already, and holding it longer helps nobody.
   */
  write(key: string, value: number, at?: number): void {
    if (this.shadow.get(key) === value) return;
    const delay = this.delay();
    // The clock is read only when somebody needs the time: a hold, or a listener.
    const timed = delay > 0 || this.heard.size > 0;
    const now = timed ? performance.now() : 0;
    const started = timed ? trustStamp(at, now) : 0;
    let due = started;
    if (delay > 0 && started + delay > now) {
      // Before the shadow takes the new value: the hold opens on the old one.
      // A hold that was refused (no drawn value, a full line) lands at once.
      if (this.hold(key, value, started)) due = started + delay;
    }
    this.shadow.set(key, value);
    this.version++;
    for (const tell of this.heard) tell(started, due);
  }

  /**
   * Hear every write, as it is made (see `RideNews`). An arrow, so it can be
   * handed over on its own beside `lay`. Returns the call that stops it.
   */
  news = (heard: RideNews): (() => void) => {
    this.heard.add(heard);
    return () => { this.heard.delete(heard); };
  };

  /** True once a live plate view (`useWallLook`) reads `fadeOverlay` without React (53-13-4b). */
  readsFadeOverlay = false;
  /** Active mid-fade settings laid directly over the plate between Go ticks (53-13-4b). */
  fadeOverlay: Live | null = null;
  /** Holds the final faded look across React's commit so worker / Mac helper never flash back a frame. */
  fadePendingClear = false;
  /** Active per-key timer overlays (deckCross, rowFades) bypassing high-Hz React re-renders (53-13-4c). */
  private keyOverlay = new Map<string, number>();
  private keyPendingClear = new Set<string>();
  /** Active wall-only look overlay during Preview Send-to-wall fades (53-13-4c). */
  wallOverlay: Live | null = null;
  wallPendingClear = false;
  wallKeep: ((key: string) => boolean) | null = null;

  /**
   * What the look-fade ring's clearing does to the Go's overlay, for
   * `useWallLook` to hand to `onClearLookFade`: the overlay goes, unless it is
   * the finished look waiting for React to catch up (`fadePendingClear`), which
   * `observe` drops by itself once React holds it. It stands here and not in
   * the hook so the check that holds the end of a Go (`npm run fadeoverlay`)
   * runs this rule and not a copy of it (53-13-4e).
   */
  ringCleared = (): void => { if (!this.fadePendingClear) this.setFadeOverlay(null); };

  /**
   * The end of a Go, a cut or a fade's last tick: the finished look is laid
   * first, to wait for React, and only then is the ring cleared. In the other
   * order the ring's clearing found no overlay waiting and dropped the fade's
   * last frame, so everyone told of the ride (a plate in a worker or in the
   * Mac app's helper, the audience's screens) was told of no overlay at all,
   * which is the look the Go left, at full, for a frame, before the finished
   * look was laid. `final` is null for a ride nobody reads the overlay of
   * (React carries that fade), and then only the ring is cleared. Both ends
   * in `useLookFades` come through here so the order is held in one place,
   * by a check that runs it (53-13-4e).
   */
  endFade(final: Live | null, clearRing: () => void): void {
    if (final) this.setFadeOverlay(final, true);
    clearRing();
  }

  private notifyNow(): void {
    if (this.heard.size === 0) return;
    const now = performance.now();
    for (const tell of this.heard) tell(now, now);
  }

  /** Update the non-React Go fade overlay and wake `news` listeners (53-13-4b). */
  setFadeOverlay(next: Live | null, clearOnObserve = false): void {
    this.fadePendingClear = next !== null && clearOnObserve;
    if (this.fadeOverlay === next) return;
    this.fadeOverlay = next;
    this.version++;
    this.notifyNow();
  }

  /** Update a single key's non-React timer overlay and wake `news` listeners (53-13-4c). */
  setKeyOverlay(key: string, value: number, clearOnObserve = false): void {
    if (clearOnObserve) this.keyPendingClear.add(key);
    else this.keyPendingClear.delete(key);
    if (this.keyOverlay.get(key) === value) return;
    this.keyOverlay.set(key, value);
    this.version++;
    this.notifyNow();
  }

  /** Update multiple keys' non-React timer overlays in one version bump (53-13-4c). */
  setKeyOverlays(patch: Record<string, number>, clearKeys?: Iterable<string>): void {
    let changed = false;
    for (const [k, v] of Object.entries(patch)) {
      this.keyPendingClear.delete(k);
      if (this.keyOverlay.get(k) !== v) {
        this.keyOverlay.set(k, v);
        changed = true;
      }
    }
    if (clearKeys) {
      for (const k of clearKeys) {
        if (this.keyOverlay.has(k)) this.keyPendingClear.add(k);
      }
    }
    if (!changed) return;
    this.version++;
    this.notifyNow();
  }

  /**
   * A timer says what it has just handed React for its keys (a row fade's
   * flush, a few times a second, while the overlay carries every tick).
   *
   * `observe` drops a key's overlay when React's value for it changes to
   * something the overlay does not hold, which is how a slider, a preset or
   * a phone takes the key from a running fade. The fade's own flush is such a
   * change whenever React renders it a tick late (a busy page): the overlay
   * has stepped on, the flushed value matches neither, the overlay was
   * dropped, and the plate stepped back to the flushed value until the next
   * tick laid it again. Remembering what was told lets `observe` know its
   * own echo from somebody else's edit.
   */
  toldReact(patch: Record<string, number>): void {
    for (const k in patch) this.keyTold.set(k, patch[k]);
  }
  private keyTold = new Map<string, number>();

  /** Drop a key's timer overlay immediately (e.g. a hand took over). */
  clearKeyOverlay(key: string): void {
    this.keyTold.delete(key);
    this.keyPendingClear.delete(key);
    if (!this.keyOverlay.delete(key)) return;
    this.version++;
    this.notifyNow();
  }

  /** Read a key's current live timer overlay value, if any. */
  readKeyOverlay(key: string): number | undefined {
    return this.keyOverlay.get(key);
  }

  /** Update the wall-only non-React fade overlay during Preview Send-to-wall (53-13-4c). */
  setWallOverlay(next: Live | null, clearOnObserve = false): void {
    this.wallPendingClear = next !== null && clearOnObserve;
    if (this.wallOverlay === next) return;
    this.wallOverlay = next;
    this.version++;
    this.notifyNow();
  }

  /** Drop a committed wall overlay silently once `wallLook` state has rendered. */
  clearWallOverlaySilently(): void {
    if (!this.wallPendingClear) return;
    this.wallOverlay = null;
    this.wallPendingClear = false;
    this.version++;
  }

  /** Keep `value` from the plate until its time, drawing what was there before. False when it was not held. */
  private hold(key: string, value: number, started: number): boolean {
    let h = this.held.get(key);
    if (!h) {
      // What the plate draws for this key now: the last ridden value, or the
      // rendered one for a key no fader has touched yet. A key with neither has
      // nothing to go on being, so its write lands at once.
      const drawn = this.shadow.get(key) ?? this.live?.[key];
      if (typeof drawn !== 'number' || !Number.isFinite(drawn)) return false;
      h = { late: drawn, left: 0 };
    }
    if (!holdInput(this.line, started, { key, value, hold: h })) {
      // The line is full (256 writes inside 80 ms is a flood, not a hand).
      // Nothing may be lost or land out of order, so everything held goes now,
      // oldest first, and this write with it.
      releaseInputs(this.line, performance.now(), 0, this.land);
      return false;
    }
    h.left++;
    this.held.set(key, h);
    return true;
  }

  /** A held write's time has come. */
  private land = (w: HeldWrite): void => {
    const h = w.hold;
    if (this.held.get(w.key) !== h) return;
    // The key's last held write lets the shadow show, which is the value
    // written last whatever order the stamps came in; an earlier one moves the
    // plate one position along the ride.
    if (--h.left <= 0) this.held.delete(w.key);
    else h.late = w.value;
    this.version++;
  };

  /** Is this setting under a fader the app has not finished hearing from? */
  holds(key: string): boolean {
    return this.shadow.has(key);
  }

  /**
   * What a frame should draw: `base` with every ridden value it has not yet
   * caught up with laid over it (PLAN.md §14f).
   *
   * React is told about a ride ten times a second, so a plate that drew only
   * what React rendered would move in tenth-of-a-second steps under a fader.
   * The plate asks here instead, at the top of every frame. #348 tried the
   * same split and took it back for three faults, and each is answered here:
   *
   * - **It never stopped.** The shadow outlives the flush by design (soft
   *   takeover reads it), so laying the whole shadow over every frame copied
   *   the settings sixty times a second forever after one touch. A key is laid
   *   only while `base` still disagrees with it, and once React has rendered
   *   every ridden value this returns `base` itself: no copy, no allocation.
   * - **It sat over the identified track's overrides.** The fader writes the
   *   look's setting, and a track that overrides the same key wins in what is
   *   drawn (App's `effectiveSettings`); a ride laid over the drawn settings
   *   undid that for good. `keep` is the caller's say over which keys this
   *   reader may take, and App leaves out what the overrides hold.
   * - **Half the loop still read the old object.** The frame loop reads its
   *   settings in more places than the fold; the caller puts what this
   *   returns where all of them read, once, at the top of the frame.
   *
   * The copy, when there is one, is made once per change of the ride or of
   * `base` (kept in `slot`), not once per frame: a new object only when a
   * value in it is new, which is also what anything comparing settings by
   * identity expects.
   *
   * **What is held (54i-2d).** With Input Delay above 0 a write is drawn when
   * its own time comes, not when it arrived, so this first lets go of every
   * held write that is due, and then lays, for a key with writes still
   * waiting, the value the plate had before them. That value is a number kept
   * here and not "whatever `base` says": React is told of a ride within a few
   * milliseconds of its first message, so by the next frame `base` already
   * carries the new value, and a plate that fell back on it would draw the
   * write early by the whole delay. At rest nothing is added to the frame: no
   * clock is read, and `base` itself comes back.
   */
  lay(base: Live, keep: (key: string) => boolean, slot: RideSlot): Live {
    if (this.line.count > 0) releaseInputs(this.line, performance.now(), this.delay(), this.land);
    return this.over(base, keep, slot, this.held.size > 0 ? this.held : null);
  }

  /**
   * The same overlay without the wait: every ridden value as the fader last
   * asked for it. For a reader that is not the plate and is told once per
   * write rather than once per frame (the audience's screen): one that read
   * the held view would be sent the old value with the write, and nothing
   * afterwards to correct it. Its slot is its own, never one `lay` is given.
   */
  ahead(base: Live, keep: (key: string) => boolean, slot: RideSlot): Live {
    return this.over(base, keep, slot, null);
  }

  private over(base: Live, keep: (key: string) => boolean, slot: RideSlot, held: Map<string, Hold> | null): Live {
    const wall = !slot.desk ? this.wallOverlay : null;
    const fade = wall ? null : this.fadeOverlay;
    const hasKeys = this.keyOverlay.size > 0;
    if (wall || fade || hasKeys) {
      if (slot.out && slot.base === base && slot.version === this.version) return slot.out;
      let behind = !!(wall || fade);
      if (!behind) {
        for (const [k, v] of this.keyOverlay) {
          if (base[k] !== v && keep(k)) { behind = true; break; }
        }
        if (!behind) {
          for (const [k, v] of this.shadow) {
            const h = held?.get(k);
            if (base[k] !== (h ? h.late : v) && keep(k)) { behind = true; break; }
          }
        }
        if (!behind) return base;
      }
      const out: Live = { ...base };
      if (wall) {
        const wk = this.wallKeep ?? keep;
        for (const k in wall) if (wk(k)) out[k] = wall[k];
      }
      if (fade) for (const k in fade) if (keep(k)) out[k] = fade[k];
      if (hasKeys) for (const [k, v] of this.keyOverlay) if (keep(k)) out[k] = v;
      for (const [k, v] of this.shadow) {
        if (!keep(k)) continue;
        const h = held?.get(k);
        out[k] = h ? h.late : v;
      }
      slot.base = base;
      slot.version = this.version;
      slot.out = out;
      return out;
    }
    let behind = false;
    for (const [k, v] of this.shadow) {
      const h = held?.get(k);
      if (base[k] !== (h ? h.late : v) && keep(k)) { behind = true; break; }
    }
    if (!behind) return base;
    if (slot.out && slot.base === base && slot.version === this.version) return slot.out;
    const out: Live = { ...base };
    for (const [k, v] of this.shadow) {
      if (!keep(k)) continue;
      const h = held?.get(k);
      out[k] = h ? h.late : v;
    }
    slot.base = base;
    slot.version = this.version;
    slot.out = out;
    return out;
  }

  /**
   * Where the setting is, as the fader should understand it.
   *
   * During a Go the look fade's overlay is where the plate is, and `live`
   * (React's settings) still holds the look the Go left until its last tick
   * (53-13-4b). A fader's soft takeover that compared itself with `live`
   * picked the dial up at the old look's value, so a knob resting where the
   * old look had the setting took hold at once and pulled the plate back to
   * it in the middle of the fade. So the overlay is asked before `live`, in
   * the order `over` lays them: the fader's own write, a key's timer, the
   * look fade, and only then what React last heard.
   */
  read(key: string, live: Live): number | undefined {
    const mine = this.shadow.get(key);
    if (mine !== undefined) return mine;
    const timerVal = this.keyOverlay.get(key);
    if (timerVal !== undefined) return timerVal;
    const fading = this.fadeOverlay?.[key];
    if (typeof fading === 'number') return fading;
    const v = live[key];
    return typeof v === 'number' ? v : undefined;
  }

  /**
   * The look as the desk's plate has it this instant: `live` with the look
   * fade, the keys' timers and the faders' newest writes laid over it, every
   * key, nothing held back.
   *
   * For whoever needs the look itself rather than a plate to draw: Save, and
   * whatever stops a fade where it stands (a film render begun during a Go).
   * Both used to read React's settings, which since the fades left React
   * (53-13-4b, 4c) are the look the fade began from until its last tick: a
   * look saved two seconds into a four-second Go was the old look, and a
   * render begun there snapped the plate back to it. The wall's own overlay
   * is left out, as it is for the desk's plate: it is the wall's look on its
   * way, not the desk's.
   */
  shown<S extends object>(live: S): S {
    return this.over(live as unknown as Live, everyKey, this.shownSlot, null) as unknown as S;
  }
  private shownSlot: RideSlot = { ...rideSlot(), desk: true };

  /** Is anything waiting to be handed over? */
  get waiting(): boolean {
    for (const [k, v] of this.shadow) if (this.flushed.get(k) !== v) return true;
    return false;
  }

  /**
   * The patch to give React, or null when nothing has changed since the last
   * one. Null rather than an empty object so a caller can skip the update
   * entirely: a frame that re-renders the app to set a value to itself is the
   * cost this class exists to avoid.
   */
  drain(): Record<string, number> | null {
    let patch: Record<string, number> | null = null;
    for (const [k, v] of this.shadow) {
      if (this.flushed.get(k) === v) continue;
      this.flushed.set(k, v);
      (patch ??= {})[k] = v;
    }
    return patch;
  }

  /**
   * What React actually rendered.
   *
   * A value that differs from what was last handed over is somebody else's —
   * a preset, the sequencer, a slider — so the fader gives up its shadow and
   * has to pick the new value up. A value that merely has not arrived yet
   * differs from nothing, because it is compared against what was sent rather
   * than against what is pending.
   */
  observe(live: Live): void {
    const prevLive = this.live;
    this.live = live;
    if (this.fadePendingClear) {
      this.fadeOverlay = null;
      this.fadePendingClear = false;
      this.version++;
    }
    if (this.keyPendingClear.size > 0) {
      for (const k of this.keyPendingClear) {
        if (live[k] !== undefined) {
          this.keyOverlay.delete(k);
          this.keyTold.delete(k);
          this.keyPendingClear.delete(k);
          this.version++;
        }
      }
    }
    if (prevLive && this.keyOverlay.size > 0) {
      // A React edit to a key outside the overlay (slider drag, preset, remote) drops its timer overlay.
      // The timer's own word to React is not one (`toldReact`): by the time React has rendered it the
      // timer may have stepped on, and the value arriving is then neither the old one nor the overlay's.
      for (const [k, v] of this.keyOverlay) {
        if (live[k] !== prevLive[k] && live[k] !== v && live[k] !== this.keyTold.get(k)) {
          this.keyOverlay.delete(k);
          this.keyTold.delete(k);
          this.keyPendingClear.delete(k);
          this.version++;
        }
      }
    }
    if (this.flushed.size === 0) return;
    for (const [k, sent] of this.flushed) {
      if (live[k] === sent) continue;
      // Nothing there to have moved. A setting the app does not carry cannot
      // have been changed by a preset or a slider, so there is nothing to
      // give way to.
      if (live[k] === undefined) continue;
      this.flushed.delete(k);
      this.shadow.delete(k);
      // And whatever of the fader's was still on its way to the plate: the
      // key is theirs now, at once (the writes left on the line land on
      // nothing, see `Hold`).
      this.held.delete(k);
      this.version++;
    }
  }

  /** Forget everything: a new map, a new bank, a controller unplugged. */
  reset(): void {
    this.shadow.clear();
    this.flushed.clear();
    this.held.clear();
    this.keyOverlay.clear();
    this.keyTold.clear();
    this.keyPendingClear.clear();
    this.version++;
  }
}

let activeRideRef: SettingRide | null = null;
/** Register the mounted desk's SettingRide so sibling hooks can overlay timer ticks without prop-drilling App.tsx (53-13-4c). */
export function registerActiveRide(ride: SettingRide | null): () => void {
  activeRideRef = ride;
  return () => { if (activeRideRef === ride) activeRideRef = null; };
}
/** Current mounted desk SettingRide, or null outside a live mount. */
export function activePlateRide(): SettingRide | null { return activeRideRef; }
