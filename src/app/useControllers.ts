import { useMidi } from '../hooks/useMidi';
import { isUserPresetId, type UserPreset } from '../lib/userPresets';
import { PRESET_CONTRACTS } from '../presetPlate';
import { PRESETS, livePresetId } from '../presets';
import { PALETTE_RGB } from '../constants';
import { useCallback, useEffect, useRef, type RefObject, type Dispatch, type SetStateAction } from 'react';
import type { SoundBinding, MidiAction, MidiMap } from '../lib/midi';
import { runTrigger } from '../lib/soundLearn';
import { useGamepad } from '../hooks/useGamepad';
import { laidColour } from '../lib/liquidColour';
import { useProjector } from '../hooks/useProjector';
import { midiDoorOf, publishMidi, setMidiDoor } from './outputsNow';
import { publishCast, setCastDoor } from './projectorNow';
import { configureLightsOut, readLightsOut } from './lightsNow';
import type { SettingRide } from '../lib/ride';
import type { VisualizerSettings, LiquidType } from '../types';
import type { LiquidVisualizerHandle } from '../components/LiquidVisualizer';
import type { Recorder } from '../hooks/useRecorder';
import type { MusicIntelResult } from '../hooks/useMusicIntelligence';
import type { TempoSource } from '../lib/tempo';
import type { TimecodeReader } from '../lib/timecode';
import type { ScreenLike } from '../hooks/useCastSession';
import type { useShowSequencer } from '../hooks/useShowSequencer';
import type { useHand } from './useHand';
import { usePadHits } from './usePadHits';
import { useMidiAutoSetup } from './useMidiAutoSetup';
import { useProjectorNow } from './projectorNow';
import { useStandby } from '../hooks/useStandby';
import { macroZoomForScale, plateScaleOf, scaleZoomOf } from '../lib/plateScale.ts';
import { getAddonDial, setAddonDial } from './addonShelf';

/**
 * The controllers: MIDI (`hooks/useMidi.ts`), the gamepad and the projector
 * window, each wired to the same settings, actions and cues the desk uses.
 */
interface ControllersDeps {
  ride: SettingRide;
  settingsRef: RefObject<VisualizerSettings>;
  // `at` is when the fader moved, on the page's clock, when the controller says (a MIDI message's stamp): the ride
  // holds the write to it plus the Input Delay instead of drawing it on arrival (lib/ride.ts, PLAN.md 54i-2d).
  rideSetting: (key: keyof VisualizerSettings, value: number, at?: number) => void;
  runAction: (a: MidiAction) => void;
  cuePreset: (presetId: string) => void;
  playSetItem?: (index: number) => void;
  selectDye: (paletteIndex: number) => void;
  wallRef: RefObject<LiquidVisualizerHandle | null>;
  activePresetId: string | null;
  selectedDyeIndex: number;
  userPresetsRef: RefObject<UserPreset[]>;
  isActive: boolean;
  isAutomated: boolean;
  settings: VisualizerSettings;
  overlaysVisible: boolean;
  sequencer: ReturnType<typeof useShowSequencer>;
  blackout: boolean;
  recorder: Recorder;
  musicIntel: MusicIntelResult;
  allPresetIds: string[];
  tempoRef: RefObject<TempoSource | null>;
  timecodeRef: RefObject<TimecodeReader>;
  midiRef: RefObject<{ map: MidiMap; activeInputName: string | null; stepBank: (dir: 1 | -1) => void; } | null>;
  colourDye: (paletteIndex: number) => void;
  visualizerRef: RefObject<LiquidVisualizerHandle | null>;
  activeLayer: number;
  selectedLiquid: LiquidType;
  setActiveLayer: Dispatch<SetStateAction<number>>;
  stageLayers: number;
  startCast: (mode?: "window" | "device", screen?: ScreenLike | null | undefined) => Promise<void>;
  stopCast: () => void;
  isCasting: boolean;
  /** The hand (useHand) and the bottle picker, for the grid's pads (PLAN 30c). */
  hand: ReturnType<typeof useHand>;
  setSelectedLiquidId: (id: string) => void;
  dawOn?: boolean;
  sendDawNames?: (names: string[]) => void;
}

export function useControllers({
  ride, settingsRef, rideSetting, runAction, cuePreset, playSetItem, selectDye, wallRef, activePresetId,
  selectedDyeIndex, userPresetsRef, isActive, isAutomated, settings, overlaysVisible, sequencer,
  blackout, recorder, musicIntel, allPresetIds, tempoRef, timecodeRef, midiRef, colourDye,
  visualizerRef, activeLayer, selectedLiquid, setActiveLayer, stageLayers, startCast, stopCast, isCasting,
  hand, setSelectedLiquidId, dawOn = false, sendDawNames,
}: ControllersDeps) {
  const pads = usePadHits({ visualizerRef, wallRef, activeLayer, selectedLiquid, hand, setSelectedLiquidId, selectDye });
  const projectorNow = useProjectorNow();
  const standby = useStandby();
  const midi = useMidi(
    {
      getSetting: (key) => {
        const raw = ride.read(String(key), settingsRef.current as unknown as Record<string, unknown>);
        if (key === 'macroZoom') return scaleZoomOf({ plateScale: settingsRef.current.plateScale, macroZoom: raw });
        return raw;
      },
      setSetting: (key, value, at) => {
        if (key === 'macroZoom') {
          rideSetting(key, macroZoomForScale(plateScaleOf(settingsRef.current), value), at);
          return;
        }
        rideSetting(key, value, at);
      },
      action: runAction,
      applyPreset: cuePreset,
      playSetItem,
      selectDye,
      // Every note plays the envelopes, whatever else that pad is for.
      noteStruck: (velocity, source, at) => wallRef.current?.fireEnvelopes?.(velocity, source, at),
      noteVoice: (e, target) => (visualizerRef.current ?? wallRef.current)?.noteVoice?.(e, target),
      pad: pads.pad, padPressure: pads.padPressure, padLift: pads.padLift, releasePads: pads.releasePads, pickHand: pads.pickHand,
      toolAmount: pads.toolAmount, setToolAmount: pads.setToolAmount,
      getAddonDial, setAddonDial,
      rigParam: (p) => (p === 'ceiling' ? (readLightsOut()?.ceiling ?? 0.75) : (readLightsOut()?.energy ?? 0.5)),
      setRigParam: (p, v) => { configureLightsOut(p === 'ceiling' ? { ceiling: v } : { energy: v }); },
    },
    {
      activePresetId,
      dyeIndex: selectedDyeIndex,
      presetColor: (id) => {
        const contract = isUserPresetId(id) ? userPresetsRef.current.find(p => p.id === id)?.contract : PRESET_CONTRACTS[livePresetId(id)];
        const idx = contract?.[0];
        return idx === undefined ? null : PALETTE_RGB[idx] ?? null;
      },
      paletteColor: (i) => PALETTE_RGB[i] ?? null,
      padColor: pads.padColor, inHand: pads.inHand, handKey: pads.handKey,
      toggles: { play: isActive, automate: isAutomated, overlays: overlaysVisible, sequencer: sequencer.status.running, blackout, record: recorder.recording, performance: !!musicIntel.performance.live, wallTest: !!projectorNow.wall?.test, standby: standby.on, plateScaleMacro: plateScaleOf(settings) === 'macro' },
    },
    allPresetIds,
    // The tempo, if the desk is sending it. Straight into the tempo source:
    // twenty-four messages a beat has no business going through React.
    useCallback((kind: 'clock' | 'start' | 'continue' | 'stop', at: number) => {
      const t = tempoRef.current;
      if (!t) return;
      if (kind === 'clock') t.clockPulse(at);
      else if (kind === 'stop') t.clockStop();
      else t.clockStart(at);
    }, []),
    // Timecode, straight into the reader for the same reason: a rolling desk
    // sends a hundred of these a second and none of them is a render.
    useCallback((message: { quarter: number } | { full: Uint8Array }, at: number) => {
      const r = timecodeRef.current;
      if ('quarter' in message) r.quarter(message.quarter, at);
      else r.full(message.full, at);
    }, []),
    dawOn,
    useCallback((id: string) => PRESETS.find(p => p.id === livePresetId(id))?.name, []),
  );
  midiRef.current = midi as unknown as typeof midiRef.current;
  useEffect(() => {
    sendDawNames?.(midi.dawNames);
  }, [midi.dawNames, sendDawNames]);
  /*
    MIDI for the owner's assistant (PLAN 44k-14, app/outputsNow.ts): read as
    the MIDI panel shows it, and switched through the panel's own calls.
  */
  const midiNow = useRef(midi);
  midiNow.current = midi;
  useEffect(() => {
    publishMidi({ supported: midi.supported, enabled: midi.enabled, open: midi.open, error: midi.error, inputs: midi.inputs, outputs: midi.outputs, ports: midi.ports, clocked: midi.clocked, map: midi.map });
  }, [midi.supported, midi.enabled, midi.open, midi.error, midi.inputs, midi.outputs, midi.ports, midi.clocked, midi.map]);
  useEffect(() => { setMidiDoor(midiDoorOf(() => midiNow.current)); return () => setMidiDoor(null); }, []);
  // The native app switches MIDI on and lays out an APC40 when one is plugged in.
  useMidiAutoSetup(midi);
  /*
    A trigger the music fired (sound learn, PLAN §5): the same action and
    preset doors a pad goes through, so a kick on Next Preset and a pad on
    Next Preset cannot come to mean different things. The dye is the one
    difference, and it is deliberate: the colour changes and the tool does not
    (`TriggerHost` in soundLearn.ts says why). `runTrigger` also refuses an
    action a beat must not press, the last door before the show.
  */
  const runSoundTrigger = (b: SoundBinding) => {
    runTrigger(b, { action: runAction, preset: cuePreset, setlist: playSetItem, dye: colourDye });
  };
  const gamepad = useGamepad({
    // `at` is the pad's own timestamp (PLAN 54i-2f): the hold counts from the hand, not the poll.
    gesture: (tool, x, y, amount, dx, dy, at) => visualizerRef.current?.applyGesture({ tool, x, y, amount, dx, dy, layer: activeLayer, ...(tool === 'drop' ? laidColour(selectedLiquid) : {}) }, at),
    action: runAction,
    cycleDye: (dir) => selectDye((selectedDyeIndex < 0 ? 0 : selectedDyeIndex) + dir),
    cycleLayer: (dir) => setActiveLayer(l => Math.max(0, Math.min(stageLayers - 1, l + dir))),
  });
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('debug')) {
      window.chromaglassInputs = () => ({ midi: { enabled: midi.enabled, input: midi.activeInputName, bindings: midi.map.bindings.length, learning: midi.learning }, gamepad: { connected: gamepad.connected, cursor: gamepad.cursor.get() } });
    }
  }, [midi.enabled, midi.activeInputName, midi.map, midi.learning, gamepad.connected, gamepad.cursor]);
  // ── A projector, noticed ──
  // A second screen that is not built in is the projector. Ask (a chip),
  // Automatic (the show goes there on the next click after it appears), or
  // Off; see useProjector. The window opens fullscreen on that screen.
  const projector = useProjector({
    send: (screen) => { void startCast('window', screen); },
    casting: isCasting,
  });
  /*
    The owner's assistant opens and closes the show's window, and sets the
    mode, through the calls the chip and Send to wall make (PLAN 44k-15,
    app/projectorNow.ts). Opened on the screen the chip offers, so the show
    lands where a click on it would put it; with no second screen found, a
    window, as the menu's Send to wall opens.
  */
  useEffect(() => {
    publishCast({ screen: projector.projector?.label ?? null, permission: projector.permission, mode: projector.mode, casting: isCasting });
  }, [projector.projector, projector.permission, projector.mode, isCasting]);
  const castRef = useRef({ startCast, stopCast, screen: projector.projector, setMode: projector.setMode });
  castRef.current = { startCast, stopCast, screen: projector.projector, setMode: projector.setMode };
  useEffect(() => {
    setCastDoor({
      open: () => { void castRef.current.startCast('window', castRef.current.screen); },
      close: () => castRef.current.stopCast(),
      setMode: (m) => castRef.current.setMode(m),
    });
    return () => setCastDoor(null);
  }, []);
  // Where the controller's ring is drawn: the plate's rectangle, or the window before it has one.
  const gamepadRingRect = useCallback(() => {
    const r = visualizerRef.current?.drawnRect?.();
    return r ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  }, []);

  return {
    midi, runSoundTrigger, gamepad, projector, gamepadRingRect,
  };
}
