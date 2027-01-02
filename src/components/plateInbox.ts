/**
 * The plate's component as the engine's host on the page (PLAN 50d-5b): its
 * props posted as the engine's messages, and the engine's status and events
 * turned back into its callbacks.
 *
 * The engine keeps its inputs in boxes only its inbox writes
 * (`engine/inbox.ts`, which says why at length). This hook is the page's
 * side of that: it makes the inbox from the props the component mounted
 * with, and from then on posts each prop that changed as the `settings`,
 * `desk` or `command` message a worker will be sent (50d-5e), at the point
 * the component used to copy it into a box, so the frame sees every input
 * when it did: the tool amount, the sound bindings and the room's output in
 * the render body, the rest after the render, in effects. It remembers what
 * it sent and never reads the engine back, as a page talking to a worker
 * could not.
 *
 * And it is the engine's listener: `emit` takes the `status` and `event`
 * messages the engine sends (the stages used to call the component's
 * callbacks through boxes of their own) and calls the prop each names. A
 * sound trigger comes back by its binding's id and is matched against the
 * bindings this hook last sent.
 *
 * The sound (PLAN 50d-5d-2) goes the same way: at each reading the ear
 * publishes, and at each new `audioData` prop, the page sends an `ear` (the
 * bands and the onsets' reading), where it used to write the reading into a
 * box it lent the engine. On the page the message never leaves the thread,
 * so it carries the ear's own reading by reference: the engine copies the
 * bands and keeps the onsets' reading as sent, as the box did; a worker's
 * host sends `wireReading`'s copy instead (`engine/messages.ts`). The engine, not the page, turns the reading down
 * while a render holds the plate. The ear the frame asks at its top
 * (`liveHeard`: the room's ear, else the prop) is made here too and handed to
 * the mount. And the stage's flag, which the engine set through React's
 * setter, comes back as a `staged` event this hook keeps as `staged`.
 *
 * In `components/` because it is React's half; it holds no state of the
 * plate's, only what it sent.
 */
import { useEffect, useRef, useState } from 'react';
import { makeInbox, settingsChange, type Emit, type OpenCounts } from '../engine/inbox';
import type { Box } from '../engine/types';
import type { DeskState, EarMsg, SettingsMsg, DeskMsg, CommandMsg } from '../engine/messages';
import type { AudioData } from '../lib/audioData';
import type { VisualizerSettings, LiquidType } from '../types';
import type { HandTool } from '../sim/tools';
import type { SoundBinding } from '../lib/midi';
import type { OutputConfig } from '../lib/outputConfig';
import type { EngineStatus } from '../lib/platform';
import { introPlateFrame } from '../lib/intro';
import { hearCartridgeReport } from '../lib/cartridgeBridge';

type Gesture = { tool: string; x: number; y: number; dx?: number; dy?: number; color?: string; clear?: boolean };

interface PlateProps {
  audioData: AudioData | null;
  hear?: () => AudioData | null;
  heardNews?: (fn: () => void, every?: boolean) => () => void;
  /** The plate cannot ask for the sound (its engine is in a worker), so it is told of every reading and not ten a second. */
  everyReading?: boolean;
  settings: VisualizerSettings;
  seedCount: number; clearTrigger: number; drainTrigger: number;
  spinFlick?: { seq: number; layer: number };
  activeLayer: number; selectedLiquid?: LiquidType; activeTool: HandTool; toolAmount: number;
  isActive: boolean; isAutomated: boolean; output: OutputConfig;
  soundBindings?: readonly SoundBinding[];
  onEngineStatus?: (status: EngineStatus) => void;
  onBackLookCleared?: () => void;
  onMagnetInHand?: (ferrofluid: boolean) => void;
  onFerrofluidPoured?: () => void;
  onManualGesture?: (g: Gesture) => void;
  onSoundTrigger?: (binding: SoundBinding) => void;
}

/** The engine's state the inbox reads besides its own boxes, and the flick the page last sent. */
interface HostState {
  spinVelRef: Box<number[]>;
  renderingRef: Box<object | null>;
  handedRef: Box<{ layers: number[]; clears: number[]; total: { layers: number; clears: number } }>;
  lastFlickRef: Box<number>;
}

const now = () => performance.now();

export function usePlateInbox(state: HostState, p: PlateProps, send?: (m: SettingsMsg | DeskMsg | CommandMsg | EarMsg) => boolean) {
  const { settings, seedCount, clearTrigger, drainTrigger, spinFlick, activeLayer, selectedLiquid, activeTool, toolAmount, isActive, isAutomated, output, soundBindings } = p;
  /*
    The props as the engine opens with them. `soundBindings` may be left out
    (the cast receiver's plate): the engine reads none and an empty list
    alike (`SoundLearn.patchesOf`), and it is kept as it came.
  */
  const inbox = useState(() => makeInbox({
    settings,
    desk: { activeLayer, selectedLiquid: selectedLiquid as LiquidType, activeTool, toolAmount, isActive, isAutomated, output, soundBindings: soundBindings as SoundBinding[] },
    counts: { seeds: seedCount, clears: clearTrigger, drains: drainTrigger },
  }, state))[0];
  /*
    Where the messages go: the engine's inbox on this page, or, with the
    engine in a worker (PLAN 50d-5e), the worker's port (`plateWorker.ts`
    turns each into what the wire carries).
  */
  const take = send ?? inbox.take;

  /** The callbacks now: read by `emit` when the engine speaks, never copied into the engine. */
  const callsRef = useRef(p);
  callsRef.current = p;

  /*
    The desk's three that the component copied in its render body, posted
    there when they change, so the frame after this render has them as it did.
  */
  const sentRef = useRef<{ toolAmount: number; soundBindings: readonly SoundBinding[] | undefined; output: OutputConfig } | null>(null);
  const sent = sentRef.current ??= { toolAmount, soundBindings, output };
  if (sent.toolAmount !== toolAmount || sent.soundBindings !== soundBindings || sent.output !== output) {
    const patch: Partial<DeskState> = {};
    if (sent.toolAmount !== toolAmount) patch.toolAmount = toolAmount;
    if (sent.soundBindings !== soundBindings) patch.soundBindings = soundBindings as SoundBinding[];
    if (sent.output !== output) patch.output = output;
    sent.toolAmount = toolAmount; sent.soundBindings = soundBindings; sent.output = output;
    take({ type: 'desk', at: now(), patch });
  }

  /*
    Drain, Clear and Seed: each rise of a counter is that many presses
    (`engine/inbox.ts` says why presses and not the count). These were the
    boxes a Drain once never reached: the loop lives in one long effect no
    prop re-runs, so a counter has to reach it some other way, and every Seed
    used to tear down the whole GPU context only to deliver the news.
  */
  const countsRef = useRef<OpenCounts | null>(null);
  const counts = countsRef.current ??= { seeds: seedCount, clears: clearTrigger, drains: drainTrigger };
  const press = (op: 'seed' | 'clear' | 'drain', key: keyof OpenCounts, to: number) => {
    for (; counts[key] < to; counts[key]++) take({ type: 'command', at: now(), source: 'desk', command: { op } });
  };
  useEffect(() => { press('drain', 'drains', drainTrigger); }, [drainTrigger]);
  useEffect(() => {
    // Every value handed, falls and the first included, as the copy recorded it (`npm run draftwall` reads `handed`).
    state.handedRef.current.clears.push(clearTrigger); state.handedRef.current.total.clears++;
    press('clear', 'clears', clearTrigger);
  }, [clearTrigger]);
  useEffect(() => { press('seed', 'seeds', seedCount); }, [seedCount]);

  /*
    The settings, as a patch of what changed since the last sent (the whole
    object goes once, when the engine opens; a fader would send it sixty
    times a second), after the render that changed them.
  */
  const sentSettingsRef = useRef(settings);
  useEffect(() => {
    // `gone` with the patch: a setting the new look does not have is named, not left `undefined` (50d-5b-2).
    const change = settingsChange(sentSettingsRef.current, settings);
    sentSettingsRef.current = settings;
    take({ type: 'settings', at: now(), source: 'desk', ...change });
  }, [settings]);

  // A flick, once per `seq` (a counter, so two flicks in a row both land).
  useEffect(() => {
    if (!spinFlick || spinFlick.seq === state.lastFlickRef.current) return;
    state.lastFlickRef.current = spinFlick.seq;
    take({ type: 'command', at: now(), source: 'desk', command: { op: 'spinFlick', layer: spinFlick.layer } });
  }, [spinFlick]);

  // The desk's five that the component copied in effects (the mount's run sends what the engine opened with: harmless).
  useEffect(() => { take({ type: 'desk', at: now(), patch: { selectedLiquid: selectedLiquid as LiquidType } }); }, [selectedLiquid]);
  useEffect(() => { take({ type: 'desk', at: now(), patch: { activeLayer } }); }, [activeLayer]);
  useEffect(() => { take({ type: 'desk', at: now(), patch: { activeTool } }); }, [activeTool]);
  useEffect(() => { take({ type: 'desk', at: now(), patch: { isAutomated } }); }, [isAutomated]);
  useEffect(() => { take({ type: 'desk', at: now(), patch: { isActive } }); }, [isActive]);

  /*
    The sound. `liveHeard` is what the frame asks at its top (the room's ear
    asked directly, else the prop: asked there it is this frame's reading,
    copied from the prop by an effect it was a frame late), lent to the mount.
    Between frames (the opening, a covered window, a harness's `pour`) the
    same reading goes as an `ear` at each one the ear publishes, with no
    render (`npm run ears` reads the engine's copy), and at each new prop.
    A worker's plate has no frame here to ask at, so it is sent every reading
    as it is made (PLAN 50d-5e-6b).
  */
  const audioDataPropRef = useRef(p.audioData);
  audioDataPropRef.current = p.audioData;
  const hearRef = useRef(p.hear);
  hearRef.current = p.hear;
  const liveHeard = useState(() => () => (hearRef.current ? hearRef.current() : audioDataPropRef.current))[0];
  useEffect(() => {
    const hearNow = () => {
      const heard = liveHeard();
      // On the page the ear's own reading, by reference: the engine copies the bands (`inbox.ts`); a worker's copy is `plateWorker.ts`'s.
      const ear: EarMsg = { type: 'ear', at: now(), bands: heard, reading: heard?.features ?? null };
      take(ear);
    };
    hearNow();
    return p.heardNews?.(hearNow, p.everyReading);
  }, [p.audioData, p.heardNews, p.everyReading]);

  /** Whether a stage holds the plate (a render's frame, the app's `setStage`): the canvas fits its box while it does. */
  const [staged, setStaged] = useState(false);

  /** The engine's voice, back to the props it names. */
  const emit = useState(() => {
    const toPage: Emit = (out) => {
      const c = callsRef.current;
      if (out.type === 'status') { c.onEngineStatus?.(out.status); return; }
      const e = out.event;
      switch (e.event) {
        case 'backLookCleared': c.onBackLookCleared?.(); return;
        case 'magnetInHand': c.onMagnetInHand?.(e.ferrofluid); return;
        case 'ferrofluidPoured': c.onFerrofluidPoured?.(); return;
        case 'manualGesture': c.onManualGesture?.(e.gesture); return;
        case 'staged': setStaged(e.staged); return;
        // An engine away from the page drew its first frame: the opening picture leaves (`introCarry`).
        case 'plateFrame': introPlateFrame(true); return;
        // What a cartridge's shader compiled to, from the thread that compiled it (34a-10b).
        case 'cartridge': hearCartridgeReport({ id: e.id, ok: e.ok, error: e.error }); return;
        case 'soundTrigger': {
          const binding = sentRef.current?.soundBindings?.find((b) => b.id === e.bindingId);
          if (binding) c.onSoundTrigger?.(binding);
          return;
        }
      }
    };
    return toPage;
  })[0];

  return { inbox, emit, liveHeard, staged };
}
