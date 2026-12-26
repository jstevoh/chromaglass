/**
 * The props the plate's component mirrored, as the engine's own messages
 * (PLAN 50d-5b).
 *
 * Until this move the component kept a box for each prop the frame loop
 * reads (`settingsRef`, `activeToolRef`, `selectedLiquidRef`, the three
 * trigger counters, the room's `output`, the sound bindings and the rest)
 * and copied the prop into it, some in its render body and some in an
 * effect. Those boxes were the engine's inputs, written by React. Now the
 * engine makes them here, from the first `settings` and `desk` it is given,
 * and nothing writes them but `take`, which applies one `settings`, `desk`
 * or `command` message (`messages.ts`, the shape the owner OK'd on
 * 2026-12-12). The component's copies became posts: a changed prop is a
 * message, sent where the copy was made, so the plate sees every input at
 * the moment it saw it before. A worker (50d-5e) will call the same `take`
 * from its `onmessage`, and the Mac app's helper from its JSON lines.
 *
 * Applied when they arrive, not queued for the top of the next frame. On
 * the page "arrive" is the call; in a worker it is the message's turn of the
 * worker's event loop; both fall between frames, where the effects that
 * copied these props ran. A queue drained at the top of the frame would hand
 * the frame the same values, but leave the pointer and the handle's acts,
 * which also run between frames and read the tool, the layer and the
 * settings, a frame behind what the desk shows: a tap that picked the
 * Magnet and a finger already on the plate would lay one drop of dye. Where
 * a queue earns its place is the fixed delay behind each input's own stamp
 * (54i-2, the `at` every message carries); that is the frame's job once
 * stamps are read, and it is not this slice.
 *
 * What stays out, and why.
 * - The fader's ride (`rideRef`) is a function the frame calls at its top
 *   (`fold.ts`). On the page it is App's own, which lays the riding faders
 *   over the settings without a copy when nothing rides. In a worker or the
 *   Mac helper it is the host's: the page sends the ride's overlay as
 *   `settings` messages with `source: 'ride'` from the fader's own write
 *   (`components/plateRide.ts`, 50d-5b-1), and the host lays the last one.
 * - The desk's preview hole (`frame`) and the closeup's hands (`onAim`,
 *   `onPinchZoom`) are the page's: only the pointer reads them, and the
 *   pointer stays on the page in a worker (it sends `hands`).
 * - The ear asked at the top of each frame (`liveHeard`, `fold.ts`) is the
 *   host's (`EngineHost.hear`, 50d-5d-3): the page asks the ear directly; a
 *   host with no ear of its own (the worker, 50d-5e) leaves it out and the
 *   frame reads the last `ear` that arrived (`heard`, below).
 * - The pointer's lent tool (Spin under a held key, `pointer.ts`) is not
 *   out: since PLAN 50d-5b-4 it comes in by `take` as a `desk` patch, on the
 *   page (the pointer's `desk` door, `mount.ts`) as in a worker (the page's
 *   half posts the same patch, `components/plateWorker.ts`), where it used to
 *   write `activeToolRef` past the inbox.
 *
 * The trigger counters. Seed, Clear and Drain were counters the frame
 * compared with the last it acted on; on the wire they are presses (`seed`,
 * `clear`, `drain` commands, no count). The engine keeps its counter, counts
 * one per press, and the frame acts on it as before; the page sends one
 * press for each step its prop rose past the last it sent, so a counter that
 * only rises (every one App keeps) reaches the same value it reached as a
 * prop, and the debug hook's `clears` reads as it did. A counter that fell
 * sends nothing (a fall never cleared anything), and the engine's count stays
 * at the highest it reached. What the page handed (`handed` on the debug
 * hook: every value, falls and the first included, for `npm run draftwall`)
 * the page records as it hands it (`components/plateInbox.ts`).
 *
 * The sound handed over (PLAN 50d-5d-2). Between frames (the opening, a
 * covered window, a harness's `pour`) the page used to write the ear's
 * reading into a box it lent the engine, `audioDataRef`, at every reading
 * the ear published, unless a render held the plate. The box is the
 * inbox's now and an `ear` message fills it: the bands, and the onsets'
 * reading. The engine makes its own `AudioData` from them, so a worker's
 * reading (which carries no spectrum or wave, `messages.ts` says why) and the
 * page's are read the same way; nothing the engine reads from this box
 * reads the spectrum, the wave or the calibration (checked 2026-12-13: the
 * pour's energy, the debug hook's volume and energy, the beat clock's
 * `features`, the frame's bands, which the frame's own `liveHeard` replaces at
 * its top anyway). And the render's guard is the engine's: an `ear` that
 * arrives while a render holds the plate is taken and dropped, since the
 * render hands each frame its own song's reading, as the page's check was.
 */
import type { Box } from './types';
import type { VisualizerSettings, LiquidType } from '../types';
import type { HandTool } from '../sim/tools';
import type { SoundBinding } from '../lib/midi';
import { viewerShare } from '../lib/viewers';
import { DEFAULT_OUTPUT, type OutputConfig } from '../lib/outputConfig';
import type { AudioData } from '../lib/audioData';
import type { SettingsMsg, DeskMsg, CommandMsg, DeskState, StatusMsg, EventMsg, EarMsg, OpenCounts } from './messages';

/**
 * What the engine says back on the page: the status ten times a second, and
 * the events that were the component's callbacks (`EngineEvent`). The host
 * turns each into whatever it calls; a worker posts them.
 */
export type Emit = (out: StatusMsg | EventMsg) => void;

/** The counters as they stood when the engine opened (defined with the open, in `messages.ts`, and named here as the inbox's own). */
export type { OpenCounts };

/** What `take` reads and writes besides its own boxes: the plates' spin, and whether a render holds the plate, from the engine's state. */
interface InboxState { spinVelRef: Box<number[]>; renderingRef: Box<object | null> }

/** The spectrum and wave an `ear` does not carry: nothing the engine reads reads them (the header says so). */
const NO_BYTES = new Uint8Array(0);

/**
 * The reading the plate reads, from an `ear` message: `null` for no ear. The
 * bands are copied, not kept: on the page they are the ear's own reading,
 * which it may refill. The onsets' reading is kept as sent, as the page's box
 * kept it (a worker's arrives as its own copy).
 *
 * Exported for a song render's `step` (`renderLane.ts`, PLAN 50d-5c-2),
 * which carries one frame's sound as the same two fields: a rendered frame
 * is to hear through what a live one hears through, not a copy of this that
 * drifts from it.
 */
export function heardOf(m: Pick<EarMsg, 'bands' | 'reading'>): AudioData | null {
  const b = m.bands;
  if (!b) return null;
  return {
    frequencyData: NO_BYTES, timeDomainData: NO_BYTES, volume: b.volume, bass: b.bass, mid: b.mid, treble: b.treble,
    energy: b.energy, spectralCentroid: b.spectralCentroid, timbre: b.timbre, complexity: b.complexity, passage: b.passage,
    calibration: null, features: m.reading,
  };
}

/** A tool amount the hands can use: 1 is what each tool always did, held to 0.1..3 (lib/toolAmount.ts). */
const amountOf = (v: number | undefined) => Math.max(0.1, Math.min(3, typeof v === 'number' && Number.isFinite(v) ? v : 1));

/**
 * The difference that turns `prev` into `next`: the keys whose values differ,
 * and, as `undefined`, a key `next` no longer has (a look laid without one of
 * the optional settings). The comparison two overlays of the fader's ride are
 * told apart by (`components/plateRide.ts`); a `settings` message is made from
 * it by `settingsChange`, which says the keys taken away by name.
 */
export function settingsPatch(prev: VisualizerSettings, next: VisualizerSettings): Partial<VisualizerSettings> {
  const patch: Record<string, unknown> = {};
  if (prev === next) return patch as Partial<VisualizerSettings>;
  const p = prev as unknown as Record<string, unknown>, n = next as unknown as Record<string, unknown>;
  for (const k in n) if (n[k] !== p[k]) patch[k] = n[k];
  for (const k in p) if (!(k in n)) patch[k] = undefined;
  return patch as Partial<VisualizerSettings>;
}

/**
 * The page's half of a `settings` message: what changed from `prev` to `next`
 * as the message carries it (PLAN 50d-5b-2). `patch` holds the keys with a
 * new value, and `gone` names the keys `next` no longer has a value for,
 * whether the key was left out or left `undefined`: both read as the
 * setting's default wherever the engine reads it, and neither survives as an
 * `undefined` in a patch once the message is JSON (the Mac helper's lines).
 * `gone` is absent when nothing was taken away, which is nearly every
 * message, so the common message is the bytes it was.
 */
export function settingsChange(prev: VisualizerSettings, next: VisualizerSettings): Pick<SettingsMsg, 'patch' | 'gone'> {
  const diff = settingsPatch(prev, next) as Record<string, unknown>;
  let gone: (keyof VisualizerSettings)[] | undefined;
  for (const k in diff) {
    if (diff[k] !== undefined) continue;
    (gone ??= []).push(k as keyof VisualizerSettings);
    delete diff[k];
  }
  return gone ? { patch: diff as Partial<VisualizerSettings>, gone } : { patch: diff as Partial<VisualizerSettings> };
}

/**
 * The engine's settings after a `settings` message: a new object, so the
 * fader's ride (which keeps its last overlay by the base's identity) sees
 * a new base, and the old one is left as whoever holds it saw it. No `delete`
 * on the common path: a key taken away (rare, see `settingsChange`) makes the
 * object again without it, rather than turning the one the frame reads
 * several hundred times a frame into a slow dictionary.
 *
 * A key is taken away by the message's `gone` list, and by an `undefined`
 * left in the patch, which is how a sender on the same thread or across a
 * structured clone may still say it. Exported for the Mac helper's lane
 * (`scripts/dawnplate-engine.ts`), which merged the patch and so kept a key
 * the look had dropped: one copy of the rule for both engines.
 */
export function settingsAfter(prev: VisualizerSettings, patch: Partial<VisualizerSettings>, gone?: readonly (keyof VisualizerSettings)[]): VisualizerSettings {
  let less = !!gone && gone.length > 0;
  if (!less) for (const k in patch) if ((patch as Record<string, unknown>)[k] === undefined) { less = true; break; }
  const next = { ...prev, ...patch } as Record<string, unknown>;
  if (!less) return next as unknown as VisualizerSettings;
  const kept: Record<string, unknown> = {};
  for (const k in next) if (next[k] !== undefined && !(gone && gone.includes(k as keyof VisualizerSettings))) kept[k] = next[k];
  return kept as unknown as VisualizerSettings;
}

/**
 * The inbox: the boxes the frame reads its inputs from, made from what the
 * engine opened with, and `take`, the one way in. Field names are the
 * component's old refs', so every stage's refs object reads as before.
 */
export function makeInbox(open: { settings: VisualizerSettings; desk: DeskState; counts: OpenCounts }, state: InboxState) {
  const { spinVelRef, renderingRef } = state;
  const d = open.desk;
  /** What React last rendered, before a fader's ride is laid over it (`ride`). */
  const settingsPropRef: Box<VisualizerSettings> = { current: open.settings };
  /** What the plate draws: `settingsPropRef` as of this frame's ride. Every reader in the loop reads this one. */
  const settingsRef: Box<VisualizerSettings> = { current: open.settings };
  /** The fader's ride, laid at the top of the frame (`fold.ts`): the page's own function on the page, the host's over the last `source: 'ride'` overlay in a worker (see the top of this file). */
  const rideRef: Box<((base: VisualizerSettings) => VisualizerSettings) | undefined> = { current: undefined };
  const selectedLiquidRef: Box<LiquidType | undefined> = { current: d.selectedLiquid };
  const activeLayerRef: Box<number> = { current: d.activeLayer };
  const activeToolRef: Box<HandTool> = { current: d.activeTool };
  const toolAmountRef: Box<number> = { current: amountOf(d.toolAmount) };
  const isAutomatedRef: Box<boolean> = { current: d.isAutomated };
  const isActiveRef: Box<boolean> = { current: d.isActive };
  const outputCfgRef: Box<OutputConfig> = { current: d.output ?? DEFAULT_OUTPUT };
  const soundBindingsRef: Box<readonly SoundBinding[] | undefined> = { current: d.soundBindings };
  /** Presses of Seed, Clear and Drain counted, and the last of each the frame acted on (`stepHandover.ts`, `drain.ts`). */
  const seedCountRef: Box<number> = { current: open.counts.seeds };
  const clearTriggerRef: Box<number> = { current: open.counts.clears };
  const drainTriggerRef: Box<number> = { current: open.counts.drains };
  const lastSeedCount: Box<number> = { current: open.counts.seeds };
  const lastClearTrigger: Box<number> = { current: open.counts.clears };
  const lastDrainTrigger: Box<number> = { current: open.counts.drains };
  /** The sound the app last handed over, as an `ear` (the header says why it is here); `null` until the first. */
  const audioDataRef: Box<AudioData | null> = { current: null };
  /*
    The last `ear` that arrived, render or not (PLAN 50d-5d-3): what the frame
    asks at its top when its host has no ear of its own to ask (a worker, the
    Mac helper). On the page the host asks the ear directly (`EngineHost.hear`),
    which is this frame's reading; in a worker the ear's readings arrive as
    messages at the ear's own rate, and the newest one is the same reading the
    page would have asked for, one message's trip later. Kept apart from
    `audioDataRef` because that box is the frame's (a render writes its own
    song's reading into it), and the ear's newest reading is wanted again the
    moment the render lets the plate go.
  */
  const heardRef: Box<AudioData | null> = { current: null };
  const heard = (): AudioData | null => heardRef.current;

  /**
   * Spin a plate up, in radians a second added to whatever it is already doing.
   *
   * The `spinFlick` command's act, and on the debug hook as well, so a
   * harness can flick a plate without a pad or a pointer. A second flick adds
   * to the first, which is what a hand does to a turntable.
   */
  const flickSpin = (layer: number, strength = 1): void => {
    const l = Math.max(0, Math.min(spinVelRef.current.length - 1, Math.floor(layer)));
    if (!(l >= 0) || spinVelRef.current.length === 0) return;
    // Layers alternate direction, as they do for the motor, so a flick on the
    // back plate turns the other way and the two shear against each other.
    const dir = l % 2 === 0 ? 1 : -1;
    // Up to about six-tenths of a turn a second at full strength, about the
    // speed the rotationSpeed slider asks for at its top (lookMotorRate) and
    // twelve times the fastest look's motor: a flick is meant to be seen.
    const top = 2 * Math.PI * 0.6;
    /*
      Times the room's share (Closest Viewers, PLAN 59-57b). A flick turns
      the whole picture as one, which is the motion a near seat feels most,
      and until now only the motor was asked for less (frame/house.ts): at
      Close a flick threw the dish at the speed it has at Far, four times
      the angular speed across the nearest eye. It is the push that is
      smaller, so the flywheel coasts and the drag stops it by the same
      physics from a lower speed, and a second flick still adds to the
      first. At Far the share is exactly 1 and the product is the number it
      was. A hand holding the dish on the Spin tool is not scaled: the dish
      under a finger goes where the finger goes.
    */
    const room = viewerShare(settingsRef.current.closestViewers);
    const add = dir * Math.max(0, Math.min(2, strength)) * (settingsRef.current.spinImpulse ?? 0.5) * top * room;
    if (Number.isFinite(add)) spinVelRef.current[l] = (spinVelRef.current[l] ?? 0) + add;
  };

  /**
   * Apply one message. Returns false for a command this slice does not take
   * yet (the handle's acts move in 50d-5d), so a host can tell it went
   * nowhere rather than lose it.
   */
  const take = (msg: SettingsMsg | DeskMsg | CommandMsg | EarMsg): boolean => {
    switch (msg.type) {
      case 'settings': {
        const p = msg.patch;
        let any = false;
        for (const _ in p) { any = true; break; }
        if (any || (msg.gone && msg.gone.length > 0)) settingsPropRef.current = settingsAfter(settingsPropRef.current, p, msg.gone);
        // Laid at once as well as at the top of the frame, as the copy was:
        // the handle's acts and the pointer read `settingsRef` between frames.
        const lay = rideRef.current;
        settingsRef.current = lay ? lay(settingsPropRef.current) : settingsPropRef.current;
        return true;
      }
      case 'desk': {
        const p = msg.patch;
        if ('selectedLiquid' in p) selectedLiquidRef.current = p.selectedLiquid;
        if ('activeLayer' in p) activeLayerRef.current = p.activeLayer as number;
        if ('activeTool' in p) activeToolRef.current = p.activeTool as HandTool;
        if ('toolAmount' in p) toolAmountRef.current = amountOf(p.toolAmount);
        if ('isAutomated' in p) isAutomatedRef.current = p.isAutomated as boolean;
        if ('isActive' in p) isActiveRef.current = p.isActive as boolean;
        if ('output' in p) outputCfgRef.current = p.output ?? DEFAULT_OUTPUT;
        if ('soundBindings' in p) soundBindingsRef.current = p.soundBindings;
        return true;
      }
      case 'command': {
        const c = msg.command;
        switch (c.op) {
          case 'seed': seedCountRef.current++; return true;
          case 'drain': drainTriggerRef.current++; return true;
          case 'clear': clearTriggerRef.current++; return true;
          case 'spinFlick': flickSpin(c.layer); return true;
          default: return false;
        }
      }
      case 'ear': {
        const h = heardOf(msg);
        heardRef.current = h;
        if (!renderingRef.current) audioDataRef.current = h;
        return true;
      }
    }
  };

  return {
    settingsPropRef, settingsRef, rideRef, selectedLiquidRef, activeLayerRef, activeToolRef, toolAmountRef,
    isAutomatedRef, isActiveRef, outputCfgRef, soundBindingsRef, seedCountRef, clearTriggerRef, drainTriggerRef,
    lastSeedCount, lastClearTrigger, lastDrainTrigger, audioDataRef, heard, flickSpin, take,
  };
}
