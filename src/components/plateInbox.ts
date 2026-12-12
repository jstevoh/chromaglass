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
 * In `components/` because it is React's half; it holds no state of the
 * plate's, only what it sent.
 */
import { useEffect, useRef, useState } from 'react';
import { makeInbox, settingsPatch, type Emit, type OpenCounts } from '../engine/inbox';
import type { Box } from '../engine/types';
import type { DeskState } from '../engine/messages';
import type { VisualizerSettings, LiquidType } from '../types';
import type { HandTool } from '../sim/tools';
import type { SoundBinding } from '../lib/midi';
import type { OutputConfig } from '../lib/outputConfig';
import type { EngineStatus } from '../lib/platform';

type Gesture = { tool: string; x: number; y: number; dx?: number; dy?: number; color?: string; clear?: boolean };

interface PlateProps {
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
  handedRef: Box<{ layers: number[]; clears: number[]; total: { layers: number; clears: number } }>;
  lastFlickRef: Box<number>;
}

const now = () => performance.now();

export function usePlateInbox(state: HostState, p: PlateProps) {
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
    inbox.take({ type: 'desk', at: now(), patch });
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
    for (; counts[key] < to; counts[key]++) inbox.take({ type: 'command', at: now(), source: 'desk', command: { op } });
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
    const patch = settingsPatch(sentSettingsRef.current, settings);
    sentSettingsRef.current = settings;
    inbox.take({ type: 'settings', at: now(), source: 'desk', patch });
  }, [settings]);

  // A flick, once per `seq` (a counter, so two flicks in a row both land).
  useEffect(() => {
    if (!spinFlick || spinFlick.seq === state.lastFlickRef.current) return;
    state.lastFlickRef.current = spinFlick.seq;
    inbox.take({ type: 'command', at: now(), source: 'desk', command: { op: 'spinFlick', layer: spinFlick.layer } });
  }, [spinFlick]);

  // The desk's five that the component copied in effects (the mount's run sends what the engine opened with: harmless).
  useEffect(() => { inbox.take({ type: 'desk', at: now(), patch: { selectedLiquid: selectedLiquid as LiquidType } }); }, [selectedLiquid]);
  useEffect(() => { inbox.take({ type: 'desk', at: now(), patch: { activeLayer } }); }, [activeLayer]);
  useEffect(() => { inbox.take({ type: 'desk', at: now(), patch: { activeTool } }); }, [activeTool]);
  useEffect(() => { inbox.take({ type: 'desk', at: now(), patch: { isAutomated } }); }, [isAutomated]);
  useEffect(() => { inbox.take({ type: 'desk', at: now(), patch: { isActive } }); }, [isActive]);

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
        case 'soundTrigger': {
          const binding = sentRef.current?.soundBindings?.find((b) => b.id === e.bindingId);
          if (binding) c.onSoundTrigger?.(binding);
          return;
        }
      }
    };
    return toPage;
  })[0];

  return { inbox, emit };
}
