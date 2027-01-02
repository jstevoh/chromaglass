import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { unhandled } from '../lib/unhandled';
import {
  apcMiniMk2Map, apc40Mk2Map, launchpadMap, launchControlXlMap, eventSource, liveBindings, loadMidiMap, nanoKontrol2Map, padVelocityFor, parseMidi, parseMidiMap, pressedBy, relativeDelta,
  parseMidiRealtime, saveMidiMap, serializeMidiMap, sourceKey, SoftTakeover, sameSoundBinding, withLoadedMap,
  MIDI_BANKS, MIDI_FILE_EXT, MIDI_FORMAT, MIDI_MAP_KEY, settingLed, curveOf, valueAt, travelOf, CHANNEL_PRESSURE,
  type FactoryMapId,
  type MidiAction, type MidiBinding, type MidiEvent, type MidiMap, type MidiRealtime, type MidiSource, type MidiTarget,
  type RigMidiParam, type SoundBinding,
} from '../lib/midi';
import { SurfaceWatcher, buildAutoMap } from '../lib/autoMap';
import { MPE_SLIDE_CC, createMpeTracker } from '../lib/mpe';
import { useCloudSyncReload } from '../lib/cloudSyncApp';
import { PIN_RANGE, onStep } from '../lib/deskPins';
import { PALETTE } from '../constants';
import { touch, touchKey } from '../lib/midiTouch';
import { downloadText } from '../lib/userPresets';
import type { VisualizerSettings } from '../types';
import { livePresetId } from '../presets';
import { dawSlotNames, dawSlotSettings, dawSlotSource } from '../lib/dawBridge';
import { amountOfKnob, knobOfAmount, type AmountTool, type HandTarget, type PadTarget } from '../lib/padTarget';
import { padLayoutOf, steppedLayout, withPadLayout, type PadLayout } from '../lib/padLayouts';
import { darkDeck } from '../lib/deckDissolve';
import { trustStamp } from '../lib/inputStamp';
import { DEFAULT_PORTS, readSavedPorts, settlePorts, withChosenPorts, type SavedPorts } from '../lib/midiPorts';
import { fileText } from '../lib/strangerFile';
import { handByTurns, handForLed, handFromFader } from '../lib/handFadeStore';

// Two distinct palette hues rather than two brightnesses of one, so on/off and
// which deck is dark read apart across a dark room (PLAN 51c-5, 30c-7).
const SWITCH_ON_LED = 21;   // green
const SWITCH_OFF_LED = 9;   // amber / orange
const DARK_DECK_SRC: MidiSource = { kind: 'note', channel: 0, number: 33 };
const DARK_A_LED = 33;      // cyan: Deck A is dark (darkDeck === 0)
const DARK_B_LED = 53;      // magenta: Deck B is dark (darkDeck === 1)

const isToggleSetting = (t: Extract<MidiTarget, { kind: 'setting' }>): boolean =>
  PIN_RANGE.get(String(t.key))?.step === 1 && t.min === 0 && t.max === 1;

const parseSourceKey = (k: string): MidiSource | null => {
  const [kind, ch, num] = k.split(':');
  if (kind !== 'note' && kind !== 'cc') return null;
  const channel = Number(ch), number = Number(num);
  return Number.isInteger(channel) && Number.isInteger(number) ? { kind, channel, number } : null;
};

/**
 * The MIDI controller on the desk.
 *
 * Faders and knobs ride settings, pads cue presets and dyes, buttons fire the
 * one-shots and the sequencer. Bindings come from a factory map or from MIDI
 * learn (pick a target, touch a control) and live in localStorage and in
 * `.chromaglass-midi.json` files, the same way presets do. Pads light up in
 * the dye of the preset they cue.
 *
 * The app it drives is described by `MidiHost`, read through a ref so the
 * message handler never sees a stale closure.
 */
export interface MidiHost {
  getSetting: (key: keyof VisualizerSettings) => number | undefined;
  /**
   * `at` is the message's own time: the MIDI driver's `timeStamp`, on the
   * page's clock (`MidiEvent.at`). A fader's move is a value over time, and
   * without its time each step of a ride is drawn whenever its message
   * happened to be handled, so a busy page turns an even sweep into uneven
   * steps. With it the app holds each write to `at` plus the Input Delay
   * (lib/ride.ts, PLAN.md 54i-2d), as it already holds a pad's hit. A DAW
   * slot's move carries none and is held the delay from when it arrived.
   */
  setSetting: (key: keyof VisualizerSettings, value: number, at?: number) => void;
  action: (action: MidiAction) => void;
  applyPreset: (presetId: string) => void;
  /** Play set-list item `index` (0-based) with the item's own fade, the way Go does. */
  playSetItem?: (index: number) => void;
  selectDye: (paletteIndex: number) => void;
  /**
   * A note was struck, with its velocity.
   *
   * Separate from the bindings on purpose: this fires for *every* note-on,
   * whatever that note is also bound to, because an envelope is not a thing
   * you assign a pad to — it is what the pad being hit feels like. A grid of
   * preset pads therefore also plays the envelopes, which is the behaviour a
   * synth has and the reason the envelopes are worth having at all.
   *
   * `at` is when the note was struck, the driver's stamp again. The strike
   * waits on the same held line as the gesture the pad made (PLAN.md 54i-2d):
   * with an Input Delay the splash was held to its stamp while the envelope it
   * should move with fired on arrival, up to the whole delay ahead of it.
   */
  noteStruck?: (velocity: number, source?: 'note' | 'pad', at?: number) => void;
  /** A note-on or note-off on a channel bound as Notes as voices (PLAN 24.3). */
  noteVoice?: (e: MidiEvent, target: Extract<MidiTarget, { kind: 'voices' }>) => void;
  /**
   * The grid playing the liquid (PLAN 30c): a pad's note-on and note-off,
   * its aftertouch (`note` null for channel pressure, every pad held on the
   * channel), a button picking the tool or the liquid in hand, and a knob
   * on one tool's Amount.
   */
  pad?: (e: MidiEvent, target: PadTarget) => void;
  padPressure?: (channel: number, note: number | null, value01: number) => void;
  /** Let go of the hold on this note, whatever the note is bound to now. */
  padLift?: (channel: number, note: number) => void;
  pickHand?: (target: HandTarget) => void;
  toolAmount?: (tool: AmountTool) => number;
  setToolAmount?: (tool: AmountTool, amount: number) => void;
  /**
   * Read an add-on dial's current value and bounds for MIDI knobs and feedback,
   * or null when that add-on or dial is not on the shelf (PLAN 61c-2).
   */
  getAddonDial?: (addon: string, dial: string) => { value: number; min: number; max: number; step?: number } | null;
  /** Move an add-on dial through the shelf's existing door without starting a stopped add-on. */
  setAddonDial?: (addon: string, dial: string, value: number) => void;
  /** Live Stage Lights Rig Ceiling / Rig Energy (0..1, PLAN 63-3). */
  rigParam?: (param: Exclude<RigMidiParam, 'fade'>) => number;
  setRigParam?: (param: Exclude<RigMidiParam, 'fade'>, value: number) => void;
  /** Let go of every held pad: the grid's layout changed under them. */
  releasePads?: () => void;
}

/** What the LEDs should show. Changes here are pushed to the controller. */
export interface MidiFeedback {
  activePresetId: string | null;
  /** The selected dye's palette index, or -1 when it is not a palette colour. */
  dyeIndex: number;
  /** Lead dye colour (0..1 RGB) of a preset, for its pad. */
  presetColor: (presetId: string) => { r: number; g: number; b: number } | null;
  /** Palette colour (0..1 RGB) by index, for the dye pads. */
  paletteColor: (index: number) => { r: number; g: number; b: number } | null;
  toggles: { play: boolean; automate: boolean; overlays: boolean; sequencer: boolean; blackout: boolean; record: boolean; performance?: boolean; wallTest?: boolean; standby: boolean; plateScaleMacro?: boolean };
  /** A pad's colour (0..1 RGB) as it would lay now, with the hand's picks; null for one that lays none (PLAN 30c). */
  padColor?: (t: PadTarget) => { r: number; g: number; b: number } | null;
  /** Whether a Track Select button's tool or liquid is the one in hand. */
  inHand?: (t: HandTarget) => boolean;
  /** Changes whenever the hand's tool, liquid or a tool's Amount does, so the LEDs are sent again. */
  handKey?: string;
}

export interface MidiDevice { id: string; name: string; }

/**
 * How long after a control last sent something it is considered to still have
 * a hand on it. Longer than the gap between messages in a slow, careful move
 * of a fader; short enough that a ring is right again before anyone looks.
 */
const HANDS_OFF_MS = 400;

const ENABLED_KEY = 'chromaglass-midi-enabled';
const PORTS_KEY = 'chromaglass-midi-ports';
const storePorts = (p: SavedPorts) => { try { localStorage.setItem(PORTS_KEY, JSON.stringify(p)); } catch { /* private */ } };
/** A host's ports as the pickers list them; a port with no name is listed under its id. */
const listPorts = (ports: { values(): Iterable<{ id: string; name?: string | null }> }) => [...ports.values()].map(p => ({ id: p.id, name: p.name ?? p.id }));

type MidiAccessLike = {
  inputs: Map<string, { id: string; name?: string | null; onmidimessage: ((e: { data: Uint8Array; timeStamp?: number }) => void) | null }>;
  outputs: Map<string, { id: string; name?: string | null; send: (data: number[]) => void }>;
  onstatechange: (() => void) | null;
};

const hasWebMidi = () => typeof navigator !== 'undefined' && typeof (navigator as unknown as { requestMIDIAccess?: unknown }).requestMIDIAccess === 'function';

// Unseeded on purpose (`npm run seed` allows it): a binding's name in saved
// MIDI maps, never on the plate, and it must not repeat across sessions that
// share a `?seed=` or two bindings would collide. One helper for controller
// bindings (`b-`) and music bindings (`s-`) alike, so the seed gate's count of
// unseeded draws in this file stays the one it allows and names.
const newId = (prefix: 'b' | 's' = 'b') => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * The tempo, if the desk is sending it.
 *
 * Clock arrives on the same port as everything else and is handed straight
 * out: what it means is the tempo source's business, not this hook's.
 */
export type MidiClockHandler = (kind: MidiRealtime, at: number) => void;

/**
 * MIDI timecode, straight off the same cable.
 *
 * Handed out raw for the same reason as clock: what a position means is the
 * show's business. `quarter` is the data byte of an 0xF1 message, `full` the
 * whole SysEx of a locate.
 */
export type MidiTimecodeHandler = (message: { quarter: number } | { full: Uint8Array }, at: number) => void;

export function useMidi(host: MidiHost, feedback: MidiFeedback, presetIds: string[], onClock?: MidiClockHandler, onTimecode?: MidiTimecodeHandler, dawOn = false, presetName?: (id: string) => string | undefined) {
  const supported = useMemo(hasWebMidi, []);
  const [enabled, setEnabled] = useState<boolean>(() => { try { return localStorage.getItem(ENABLED_KEY) === '1'; } catch { return false; } });
  const [error, setError] = useState<string | null>(null);
  // Web MIDI answered (PLAN 44k-14): what the assistant's switch waits for, since on is only asked until then.
  const [open, setOpen] = useState(false);
  const [inputs, setInputs] = useState<MidiDevice[]>([]);
  const [outputs, setOutputs] = useState<MidiDevice[]>([]);
  const [ports, setPorts] = useState<SavedPorts>(() => {
    try { return readSavedPorts(localStorage.getItem(PORTS_KEY)); } catch { return DEFAULT_PORTS; }
  });
  const [map, setMapState] = useState<MidiMap>(() => loadMidiMap() ?? { format: MIDI_FORMAT, version: 1, name: 'My controller', bindings: [] });
  useCloudSyncReload({ [MIDI_MAP_KEY]: () => setMapState(prev => loadMidiMap() ?? prev) });
  const [learning, setLearning] = useState<{ target: MidiTarget; mode: 'absolute' | 'relative' } | null>(null);
  /*
    The last message heard, for the MIDI panel's activity light and "Last:"
    line and the on-screen controller's highlight: a store those three read
    (`useMidiLastEvent`), not this hook's state. As state it re-rendered the
    whole App twelve times a second while any control moved, a fader under a
    hand included, for a light only an open panel shows (PLAN.md §14f;
    `npm run renders`, the fader's lines).
  */
  const lastEvent = useMemo(() => new LastEventStore(), []);
  const [softTakeover, setSoftTakeoverOn] = useState(true);
  /**
   * The live shift layer.
   *
   * Not persisted: a show starts on bank 1 whatever the last one ended on,
   * because the one thing worse than not reaching a control is reaching a
   * different one than the label says.
   */
  const [bank, setBankState] = useState(0);

  const accessRef = useRef<MidiAccessLike | null>(null);
  const hostRef = useRef(host); hostRef.current = host;
  const mapRef = useRef<MidiMap>(map); mapRef.current = map;
  const learningRef = useRef(learning); learningRef.current = learning;
  /** What each control was last told to show, so nothing is sent twice. */
  const ledRef = useRef(new Map<string, number>());
  /**
   * When each control last sent us something, so feedback never talks back to
   * a control with a hand on it. See `sendFeedback`.
   */
  const heardRef = useRef(new Map<string, number>());
  /** The surface being learned, or null when nothing is listening for one. */
  const watchRef = useRef<SurfaceWatcher | null>(null);
  const tallyTick = useRef(0);
  const [watched, setWatched] = useState<{ continuous: number; encoder: number; button: number } | null>(null);
  const portsRef = useRef(ports); portsRef.current = ports;
  const softRef = useRef(softTakeover); softRef.current = softTakeover;
  const bankRef = useRef(bank); bankRef.current = bank;
  const takeover = useRef(new SoftTakeover()).current;
  const eventTick = useRef(0);
  const clockRef = useRef(onClock); clockRef.current = onClock;
  const timecodeRef = useRef(onTimecode); timecodeRef.current = onTimecode;
  /** Whether clock has been seen on this port lately, for the panel to report. */
  const [clocked, setClocked] = useState(false);
  const clockSeenAt = useRef(-Infinity);

  // Whether clock is arriving, sampled rather than counted: setting React
  // state from the message handler would re-render the app twenty-four times
  // a beat for a lamp.
  useEffect(() => {
    if (!enabled) { setClocked(false); return; }
    /*
      Only when it changes. Handing React the value it already has still
      rendered the App once a second with MIDI on and no clock arriving
      (`npm run renders`, a fader let go: 2.0 a second against the desk
      clock's 1.0): an updater that bails out is not always free.
    */
    let shown = false;
    const timer = setInterval(() => {
      const on = performance.now() - clockSeenAt.current < 1000;
      if (on !== shown) { shown = on; setClocked(on); }
    }, 500);
    return () => clearInterval(timer);
  }, [enabled]);

  const setMap = useCallback((next: MidiMap | ((prev: MidiMap) => MidiMap)) => {
    setMapState(prev => {
      const m = typeof next === 'function' ? next(prev) : next;
      saveMidiMap(m);
      return m;
    });
  }, []);

  // ── Handling a message ─────────────────────────────────────────
  /** Bank ◀ ▶'s layout step, set below once `setPadLayout` exists. */
  const stepPadLayoutRef = useRef((step: 1 | -1) => { void step; });
  const mpeRef = useRef(createMpeTracker());
  const findVoiceBinding = useCallback((channel: number): Extract<MidiTarget, { kind: 'voices' }> | null => {
    const map = mapRef.current;
    const bank = bankRef.current;
    const matchCh = (ch: number) => {
      const inBank = map.bindings.find((b) => b.target.kind === 'voices' && b.source.kind === 'note' && b.source.channel === ch && b.bank === bank);
      if (inBank && inBank.target.kind === 'voices') return inBank.target;
      const base = map.bindings.find((b) => b.target.kind === 'voices' && b.source.kind === 'note' && b.source.channel === ch && b.bank === undefined);
      return base && base.target.kind === 'voices' ? base.target : null;
    };
    const direct = matchCh(channel);
    if (direct) return direct;
    // MPE member channels inherit the voice binding from their zone's master channel (0 or 15).
    const master = mpeRef.current.masterFor(channel);
    return master !== null ? matchCh(master) : null;
  }, []);
  const handle = useCallback((e: MidiEvent) => {
    const mpe = mpeRef.current;
    if (e.kind === 'pitchbend') {
      mpe.pitchBend(e.channel, e.value);
      if (!watchRef.current) {
        const vt = findVoiceBinding(e.channel);
        if (vt) hostRef.current.noteVoice?.(e, vt);
      }
      return;
    }
    // Aftertouch reaches no binding: it presses harder on a hold a note-on began (PLAN 30c)
    // and modulates MPE voice pressure on active voice channels (PLAN 54x-5).
    if (e.kind === 'pressure') {
      mpe.pressure(e.channel, e.value);
      if (!watchRef.current) {
        hostRef.current.padPressure?.(e.channel, e.number === CHANNEL_PRESSURE ? null : e.number, e.value / 127);
        const vt = findVoiceBinding(e.channel);
        if (vt) hostRef.current.noteVoice?.(e, vt);
      }
      return;
    }
    if (e.kind === 'cc') {
      const kind = mpe.cc(e.channel, e.number, e.value);
      if (kind === 'slide' && e.number === MPE_SLIDE_CC && !watchRef.current) {
        const vt = findVoiceBinding(e.channel);
        if (vt) hostRef.current.noteVoice?.(e, vt);
      }
    }
    if (e.kind === 'noteon') mpe.noteOn(e.channel, e.number);
    if (e.kind === 'noteoff') mpe.noteOff(e.channel, e.number);
    /*
      A note-off lets go of its pad's hold ahead of everything else. The
      binding that started the hold may not be the one live now: Shift
      pressed mid-hold changes bank, a learn or a clear changes the map,
      auto-map swallows every message. A hold whose note-off went elsewhere
      would pour at 30 Hz until the page closed.
    */
    if (e.kind === 'noteoff') hostRef.current.padLift?.(e.channel, e.number);
    const src = eventSource(e);
    const now = performance.now();
    heardRef.current.set(sourceKey(src), now);
    // Ahead of the bindings, and regardless of them: see `noteStruck`.
    if (e.kind === 'noteon') {
      const k = sourceKey(src);
      const isPad = e.channel === 9 || mapRef.current.bindings.some(b => sourceKey(b.source) === k && b.target.kind !== 'setting');
      hostRef.current.noteStruck?.(Math.max(0, Math.min(1, e.value / 127)), isPad ? 'pad' : 'note', e.at);
    }
    if (now - eventTick.current > 80) { eventTick.current = now; lastEvent.set({ source: src, value: e.value, at: now }); }

    /*
      Learning the surface swallows everything.

      Auto-map asks you to sweep every fader and press every pad, and if the
      map underneath were still live that would mean dragging the dimmer to
      zero, firing four presets and blacking the room out on the way to
      building a map. So while it is watching, nothing else sees a message.
    */
    if (watchRef.current) {
      watchRef.current.observe(e);
      const t = watchRef.current.tally;
      if (now - tallyTick.current > 120) {
        tallyTick.current = now;
        setWatched({ ...t });
      }
      return;
    }

    const learn = learningRef.current;
    if (learn && e.kind !== 'noteoff') {
      if (learn.target.kind === 'voices' && src.kind !== 'note') return;
      // toolAmount, add-on dials, and rig only handle CC messages below, so ignore accidental notes/pads while learning them.
      if ((learn.target.kind === 'toolAmount' || learn.target.kind === 'addon' || learn.target.kind === 'rig') && src.kind !== 'cc') return;
      const key = sourceKey(src);
      // Learn onto the layer that is live. Bank 1 is the base layer and its
      // bindings are always live (`bank: undefined`), so a map made by
      // someone who never touches banks is exactly the map they would have
      // had before banks existed.
      const onto = bankRef.current === 0 ? undefined : bankRef.current;
      setMap(prev => ({
        ...prev,
        // Replace only what this control already does *on this layer*: the
        // whole point of a shift layer is that one fader means four things,
        // so learning on bank 3 must not wipe what it does on bank 1.
        bindings: [
          ...prev.bindings.filter(b =>
            (sourceKey(b.source) !== key || b.bank !== onto) &&
            !(learn.target.kind === 'voices' && b.target.kind === 'voices' && b.source.channel === src.channel && b.bank === onto)),
          { id: newId(), source: src, target: learn.target, mode: learn.mode, bank: onto },
        ],
      }));
      setLearning(null);
      return;
    }

    const h = hostRef.current;
    // What this control does *on this layer* (`liveBindings` in `midi.ts`).
    //
    // A binding that names a bank answers only on that one; a binding that
    // names none is always live. Where a control has both — which is exactly
    // what happens when someone learns a fader on the base layer and then
    // gives it a second job on bank 3 — the bank-specific one wins and the
    // always-live one stays out of the way. Firing both meant one fader
    // driving two settings at once, which on a stage reads as the app having
    // a mind of its own.
    const live = liveBindings(mapRef.current, src, bankRef.current);
    // MPE member-channel note-on/note-off routes to the zone master's voice binding when unbound directly (PLAN 54x-5).
    if (live.length === 0 && (e.kind === 'noteon' || e.kind === 'noteoff') && mpe.isMemberChannel(e.channel)) {
      const vt = findVoiceBinding(e.channel);
      if (vt) { h.noteVoice?.(e, vt); return; }
    }
    for (const b of live) {
      // Annotated, and that is not decoration: without it `t` is `any` here,
      // so nothing in the switch below was checked at all — not the property
      // names it reads off each kind, not a misspelt case, not a missing one.
      const t: MidiTarget = b.target;

      const pressed = pressedBy(e);
      /**
       * Set when soft takeover held this fader back, so the report below does
       * not go on to claim it moved. `break` inside the switch leaves the
       * switch, not the loop.
       */
      let held = false;
      switch (t.kind) {
        case 'setting': {
          if (e.kind === 'noteoff') break;
          const span = t.max - t.min || 1;
          /*
            The fader's travel, which is not always the value's: Speed's is
            cubed, so the bottom third of a throw covers the slow end where
            almost every look actually sits (`curveOf` in `midi.ts`). The
            curve comes from the setting rather than from the binding, so a
            map learned before it existed gets it too.
          */
          const curve = curveOf(t.key);
          /*
            A control that only takes whole steps — the folds — rides them as
            detents: the sheet offers Off and the even counts to 12, so a fader lands on
            those and nothing between. The step is the registry's; the travel
            is the binding's, which `parseMidiMap` has already brought up to
            the same range.
          */
          const stepped = { min: t.min, max: t.max, step: PIN_RANGE.get(String(t.key))?.step };
          const cur = h.getSetting(t.key);
          // A note press on an on/off stepped setting toggles from the host's
          // current value, past soft takeover: a pad jump to 1 would otherwise
          // wait forever for a pickup that a button cannot make (PLAN 30c-7).
          if (e.kind === 'noteon' && isToggleSetting(t)) {
            h.setSetting(t.key, (cur ?? 0) > 0.5 ? 0 : 1, e.at);
            break;
          }
          const cur01 = cur === undefined ? 0 : travelOf(cur, t.min, t.max, curve);
          if (b.mode === 'relative') {
            const d = relativeDelta(e.value);
            if (d === 0) break;
            // A whole step a click on a stepped control: a hundredth of the
            // travel would round straight back to where it started.
            const by = stepped.step ?? span / 100;
            const v = Math.max(t.min, Math.min(t.max, (cur ?? t.min) + d * by));
            h.setSetting(t.key, onStep(stepped, v), e.at);
            break;
          }
          let in01 = e.value / 127;
          if (e.kind === 'noteon' || e.kind === 'program') in01 = 1;
          // Onto the nearest detent before soft takeover sees it, so the
          // position it compares against the setting is one the setting can
          // actually hold. Snapped afterwards instead, a fader resting between
          // two steps would sit a fraction away from a value it had written
          // itself, and takeover would read its own write as somebody else's.
          if (stepped.step) in01 = travelOf(onStep(stepped, valueAt(in01, t.min, t.max, curve)), t.min, t.max, curve);
          if (softRef.current) {
            const v = takeover.ride(b.id, in01, cur01);
            if (v === null) {
              /*
                Held back until the fader passes through the app's value.

                This is the right thing to do and the wrong thing to do in
                silence: a fader that does nothing is indistinguishable from
                MIDI not working, and the answer to both is to move the fader,
                which only fixes one of them. So say what it is waiting for.
              */
              touch(touchKey(t), cur === undefined ? undefined : cur, now, 'pickup');
              held = true;
              break;
            }
            in01 = v;
          }
          h.setSetting(t.key, onStep(stepped, valueAt(in01, t.min, t.max, curve)), e.at);
          break;
        }
        case 'action':  if (pressed) h.action(t.action); break;
        case 'preset':  if (pressed) h.applyPreset(t.presetId); break;
        case 'setlist': if (pressed) h.playSetItem?.(t.index); break;
        case 'dye':     if (pressed) h.selectDye(t.paletteIndex); break;
        case 'voices':  if (e.kind === 'noteon' || e.kind === 'noteoff') h.noteVoice?.(e, t); break;
        // A pad is a hold: its note-off is its hand let go, not nothing.
        case 'pad':     if (e.kind === 'noteon' || e.kind === 'noteoff') h.pad?.(e, t); break;
        case 'hand':    if (pressed) h.pickHand?.(t); break;
        case 'toolAmount': {
          if (e.kind !== 'cc') break;
          const cur = h.toolAmount?.(t.tool) ?? 1;
          const v01 = b.mode === 'relative' ? knobOfAmount(cur) + relativeDelta(e.value) / 100 : e.value / 127;
          h.setToolAmount?.(t.tool, amountOfKnob(v01));
          break;
        }
        case 'rig': {
          if (e.kind !== 'cc') break;
          /*
            The look fade (PLAN 10-go-t) is a lever and not a level: it takes
            the plate over where the hand fade is, always, whatever the soft
            takeover switch says, because a fader that jumped here would
            throw half a look at the wall (lib/handFadeStore.ts).
          */
          if (t.param === 'fade') {
            const has = b.mode === 'relative' ? handByTurns(relativeDelta(e.value) / 100) : handFromFader(b.id, e.value / 127, takeover);
            if (!has) { touch(touchKey(t), handForLed(), now, 'pickup'); held = true; }
            break;
          }
          const cur = h.rigParam?.(t.param) ?? (t.param === 'ceiling' ? 0.75 : 0.5);
          const v01 = b.mode === 'relative'
            ? Math.max(0, Math.min(1, cur + relativeDelta(e.value) / 100))
            : e.value / 127;
          h.setRigParam?.(t.param, Math.round(v01 * 100) / 100);
          break;
        }
        case 'padLayout': if (pressed) stepPadLayoutRef.current(t.step); break;
        case 'addon': {
          if (e.kind !== 'cc') break;
          const spec = h.getAddonDial?.(t.addon, t.dial);
          if (!spec) break;
          const span = spec.max - spec.min || 1;
          const stepped = { min: spec.min, max: spec.max, step: spec.step };
          const cur01 = travelOf(spec.value, spec.min, spec.max, 1);
          if (b.mode === 'relative') {
            const d = relativeDelta(e.value);
            if (d === 0) break;
            const by = spec.step ?? span / 100;
            const v = Math.max(spec.min, Math.min(spec.max, spec.value + d * by));
            h.setAddonDial?.(t.addon, t.dial, onStep(stepped, v));
            break;
          }
          let in01 = e.value / 127;
          if (spec.step) in01 = travelOf(onStep(stepped, valueAt(in01, spec.min, spec.max, 1)), spec.min, spec.max, 1);
          if (softRef.current) {
            const v = takeover.ride(b.id, in01, cur01);
            if (v === null) {
              touch(touchKey(t), spec.value, now, 'pickup');
              held = true;
              break;
            }
            in01 = v;
          }
          h.setAddonDial?.(t.addon, t.dial, onStep(stepped, valueAt(in01, spec.min, spec.max, 1)));
          break;
        }
        // A binding whose kind has no case here is a control that does
        // nothing when it is touched, and says nothing about why.
        default: unhandled('a MIDI binding', t);
      }
      /*
        Say on screen that this was hit.

        Only for what actually fired: a pad held down past its note-on, or a
        fader the soft takeover is still ignoring, has not done anything and
        should not claim to have. A setting says so on every message because
        that is a fader moving, which is exactly when you want to see which
        one you have hold of.
      */
      if (!held && (t.kind === 'setting' || t.kind === 'toolAmount' || t.kind === 'addon' || t.kind === 'rig' ? e.kind !== 'noteoff' : pressed)) {
        // The value goes with it, so the activity view can say where a fader
        // landed without reading the setting back and racing the update.
        const val = t.kind === 'setting'
          ? hostRef.current.getSetting(t.key)
          : t.kind === 'addon'
            ? hostRef.current.getAddonDial?.(t.addon, t.dial)?.value
            : t.kind === 'rig'
              ? t.param === 'fade' ? handForLed() : hostRef.current.rigParam?.(t.param)
              : undefined;
        touch(touchKey(t), val);
      }
    }
  }, [setMap, takeover]);
  const handleRef = useRef(handle); handleRef.current = handle;

  // ── Devices ────────────────────────────────────────────────────
  const refreshPorts = useCallback(() => {
    const a = accessRef.current;
    if (!a) { setInputs([]); setOutputs([]); return; }
    const ins = listPorts(a.inputs), outs = listPorts(a.outputs);
    setInputs(ins);
    setOutputs(outs);
    // The saved choice against this host's ports (lib/midiPorts.ts, PLAN 13-native-3d): the
    // name is written beside an id that is here, and an id from another app (Chromium's hash
    // in a store the native app was handed, CoreMIDI's in a kit from another Mac) is found by
    // that name, once. The ref is set here, not left to the render, because every caller
    // wires the inputs in the same breath and `wireInputs` reads the ref.
    const settled = settlePorts(portsRef.current, ins, outs);
    if (settled !== portsRef.current) { portsRef.current = settled; setPorts(settled); storePorts(settled); }
  }, []);

  const wireInputs = useCallback(() => {
    const a = accessRef.current;
    if (!a) return;
    const want = portsRef.current.input;
    for (const input of a.inputs.values()) {
      input.onmidimessage = (want === 'all' || input.id === want)
        ? (m) => {
            // Realtime first: a clock byte is one byte and `parseMidi` wants
            // two, so these used to fall on the floor. Twenty-four a beat is a
            // lot of messages, so nothing here allocates or sets state.
            const rt = parseMidiRealtime(m.data);
            if (rt) {
              /*
                The pulse's own time stamp, not the moment this handler ran. A
                browser hands Web MIDI's messages to the page between its other
                work, so on a busy page several pulses can arrive in one go; the
                native Mac app's are carried from CoreMIDI by the app and arrive
                in batches by design (Resources/midi.js stamps each with
                CoreMIDI's own time). Read from delivery, the DAW's 120 BPM was
                105.8 in the native app on the Air, and 200 when the page was
                busy for the whole of it (PLAN 54n-9, `npm run macshell`'s rig
                lines). A stamp that is missing, zero, in the future or more than
                a second old is not trusted and the delivery time stands.
              */
              const at = trustStamp(m.timeStamp, performance.now());
              clockSeenAt.current = at;
              clockRef.current?.(rt, at);
              return;
            }
            // Timecode, before the channel-message parser: a quarter-frame is
            // 0xF1 and one data byte, which is two bytes, so `parseMidi` would
            // read it as a control change on a channel that does not exist.
            // A rolling desk sends a hundred a second, so this allocates
            // nothing and touches no state.
            if (m.data[0] === 0xf1 && m.data.length >= 2) {
              timecodeRef.current?.({ quarter: m.data[1] }, performance.now());
              return;
            }
            if (m.data[0] === 0xf0) {
              timecodeRef.current?.({ full: m.data }, performance.now());
              return;
            }
            // Every channel message carries the driver's stamp too (PLAN 54i-2):
            // a pad struck while the page was busy then lands Input Delay after
            // it was struck, not Input Delay after the page got round to it.
            // Same trust rule as the clock's above (lib/inputStamp.ts).
            const ev = parseMidi(m.data);
            if (ev) { ev.at = trustStamp(m.timeStamp, performance.now()); handleRef.current(ev); }
          }
        : null;
    }
  }, []);

  useEffect(() => {
    if (!enabled || !supported) {
      // MIDI going away takes its note-offs with it: let go of every held pad.
      hostRef.current.releasePads?.();
      if (accessRef.current) {
        for (const input of accessRef.current.inputs.values()) input.onmidimessage = null;
        accessRef.current.onstatechange = null;
        accessRef.current = null;
      }
      setOpen(false);
      refreshPorts();
      return;
    }
    let cancelled = false;
    (navigator as unknown as { requestMIDIAccess: (o?: { sysex?: boolean }) => Promise<MidiAccessLike> })
      .requestMIDIAccess({ sysex: false })
      .then(access => {
        if (cancelled) return;
        accessRef.current = access;
        setError(null);
        setOpen(true);
        // A port coming or going (the APC40 unplugged mid-pour) can strand a hold's note-off.
        access.onstatechange = () => { hostRef.current.releasePads?.(); refreshPorts(); wireInputs(); };
        refreshPorts();
        wireInputs();
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'MIDI access was refused.');
        setEnabled(false);
      });
    return () => { cancelled = true; };
  }, [enabled, supported, refreshPorts, wireInputs]);

  useEffect(() => { wireInputs(); }, [ports.input, wireInputs]);

  /**
   * Change the shift layer.
   *
   * Every fader is dropped out of soft takeover on the way. A fader sitting
   * at 80% that has just been handed a different setting must pass through
   * that setting's value before it does anything — otherwise switching bank
   * slams four parameters to wherever the hardware happens to be standing,
   * which on a stage is the whole look gone in one button press.
   */
  const setBank = useCallback((next: number) => {
    setBankState(prev => {
      const b = ((next % MIDI_BANKS) + MIDI_BANKS) % MIDI_BANKS;
      if (b !== prev) { takeover.reset(); }
      return b;
    });
  }, [takeover]);
  const stepBank = useCallback((dir: 1 | -1) => setBank(bankRef.current + dir), [setBank]);

  const enable = useCallback(() => { setError(null); setEnabled(true); try { localStorage.setItem(ENABLED_KEY, '1'); } catch { /* private */ } }, []);
  const disable = useCallback(() => { setEnabled(false); setLearning(null); try { localStorage.setItem(ENABLED_KEY, '0'); } catch { /* private */ } }, []);
  const choosePorts = useCallback((next: Partial<{ input: string; output: string }>) => {
    // A choice by hand drops the old name of the side it changes, then takes the new port's
    // name from the list, so the choice is one another app can find (lib/midiPorts.ts).
    const a = accessRef.current;
    const chosen = withChosenPorts(portsRef.current, next);
    const p = a ? settlePorts(chosen, listPorts(a.inputs), listPorts(a.outputs)) : chosen;
    portsRef.current = p;
    setPorts(p);
    storePorts(p);
  }, []);

  // ── LED feedback ───────────────────────────────────────────────
  // Every note-bound pad gets a colour: a preset pad the preset's lead dye
  // (dim until it is the active one), a dye pad its colour, a toggle button
  // on or off. CC-bound buttons get 127/0 for controllers whose LEDs listen.
  const outputFor = useCallback(() => {
    const a = accessRef.current;
    if (!a) return null;
    const want = portsRef.current.output;
    if (want === 'off') return null;
    if (want !== 'auto') return a.outputs.get(want) ?? null;
    // Auto: the output that shares a name with the chosen input, else the first.
    const inName = want === 'auto' && portsRef.current.input !== 'all' ? a.inputs.get(portsRef.current.input)?.name : null;
    for (const o of a.outputs.values()) if (inName && o.name === inName) return o;
    return a.outputs.values().next().value ?? null;
  }, []);

  const feedbackRef = useRef(feedback); feedbackRef.current = feedback;
  const sendFeedback = useCallback(() => {
    const out = outputFor();
    if (!out) return;
    const f = feedbackRef.current;
    const sent = ledRef.current;
    /*
      Nothing is sent twice.

      This used to run only when a preset, a dye, a toggle or the bank changed
      — a handful of times a minute — so writing every control each time cost
      nothing. It now also runs on a timer, because a knob's LED ring has to
      follow a setting the *screen* changed, and a setting has no event to hang
      off. Forty controls ten times a second is four hundred messages a second
      down a cable that also carries the clock, so each control is written only
      when what it should show has actually changed. In the steady state that
      is no traffic at all.
    */
    const write = (src: MidiSource, level: number, bypassHandsOff = false) => {
      const k = sourceKey(src);
      /*
        Never talk back to a control with a hand on it.

        A fader's ring is worth setting when a preset moves the setting
        underneath it. While the *fader* is what is moving the setting,
        sending the value back is at best telling the hardware what it just
        told us, ten times a second, on a cable already carrying the clock —
        and on a rig where the output finds its way back to the input, it is
        the app arguing with the operator's hand. The cache entry is dropped
        rather than updated, so the control is brought up to date once the
        hand comes off.
      */
      if (!bypassHandsOff) {
        const heard = heardRef.current.get(k);
        if (heard !== undefined && performance.now() - heard < HANDS_OFF_MS) { sent.delete(k); return; }
      }
      if (src.kind === 'program') return;
      if (sent.get(k) === level) return;
      sent.set(k, level);
      try {
        if (src.kind === 'note') out.send([0x90 | (src.channel & 0x0f), src.number & 0x7f, level & 0x7f]);
        else out.send([0xb0 | (src.channel & 0x0f), src.number & 0x7f, level & 0x7f]);
      } catch { /* the port went away */ }
    };
    // One decision per control, not one per binding.
    //
    // A pad on another layer is not doing anything, so it must not be lit as
    // though it were: an LED that says "this cues Deep Ocean" while the layer
    // says otherwise is worse than an LED that is off. But a control can carry
    // several bindings, and walking them one at a time meant an out-of-bank
    // one could blank a pad that *is* live on this layer through its
    // always-live binding — whichever came last in the list won. So the same
    // rule the message handler uses decides what each control is doing now,
    // and each control is written exactly once.
    const byControl = new Map<string, MidiBinding[]>();
    for (const b of mapRef.current.bindings) {
      if (b.source.kind === 'slot') continue;
      const k = sourceKey(b.source);
      const list = byControl.get(k);
      if (list) list.push(b); else byControl.set(k, [b]);
    }
    const active = new Set<string>(byControl.keys());
    for (const group of byControl.values()) {
      const onThisBank = group.filter(x => x.bank === bankRef.current);
      const b = (onThisBank.length ? onThisBank : group.filter(x => x.bank === undefined))[0];
      if (!b) {
        // Bound, but not on this layer: dark.
        write(group[0].source, 0);
        continue;
      }
      const t = b.target;
      let level: number | null = null;
      if (t.kind === 'preset') {
        const c = f.presetColor(t.presetId);
        // A pad saved before its look was retired lights for the look it now plays (PLAN.md 28a).
        const live = livePresetId(t.presetId);
        level = c ? padVelocityFor(c.r, c.g, c.b, f.activePresetId !== live) : (f.activePresetId === live ? 3 : 1);
      } else if (t.kind === 'setlist') {
        level = b.source.kind === 'cc' ? 127 : 1;
      } else if (t.kind === 'pad') {
        // Lit in what it lays; a hand that lays nothing (Press, Blow, Stir) a dim white.
        const c = f.padColor?.(t) ?? null;
        level = c ? padVelocityFor(c.r, c.g, c.b, true) : padVelocityFor(0.5, 0.5, 0.5, true);
      } else if (t.kind === 'hand') {
        level = f.inHand?.(t) ? 1 : 0;
      } else if (t.kind === 'toolAmount' && b.source.kind === 'cc' && b.mode !== 'relative') {
        level = Math.round(knobOfAmount(hostRef.current.toolAmount?.(t.tool) ?? 1) * 127);
      } else if (t.kind === 'addon' && b.source.kind === 'cc' && b.mode !== 'relative') {
        const spec = hostRef.current.getAddonDial?.(t.addon, t.dial);
        if (spec) level = settingLed(spec.value, spec.min, spec.max, 1);
      } else if (t.kind === 'rig' && b.source.kind === 'cc' && b.mode !== 'relative') {
        const cur = t.param === 'fade' ? handForLed() : hostRef.current.rigParam?.(t.param) ?? (t.param === 'ceiling' ? 0.75 : 0.5);
        level = Math.round(Math.max(0, Math.min(1, cur)) * 127);
      } else if (t.kind === 'dye' && b.source.kind === 'note' && b.source.number === 0x33) {
        // Track Select's LEDs are one colour: lit for the dye in hand, dark for the rest (Liquids × Tools).
        level = f.dyeIndex === t.paletteIndex ? 1 : 0;
      } else if (t.kind === 'dye') {
        const c = f.paletteColor(t.paletteIndex);
        level = c ? padVelocityFor(c.r, c.g, c.b, f.dyeIndex !== t.paletteIndex) : 0;
      } else if (t.kind === 'action') {
        const on = toggleState(t.action, f.toggles);
        const lit = on === null ? true : on;           // one-shots stay lit so they can be found in the dark
        level = b.source.kind === 'cc' ? (lit ? 127 : 0) : (lit ? 1 : 0);
      } else if (t.kind === 'setting' && b.source.kind === 'note' && isToggleSetting(t)) {
        const cur = hostRef.current.getSetting(t.key);
        level = (cur ?? 0) > 0.5 ? SWITCH_ON_LED : SWITCH_OFF_LED;
      } else if (t.kind === 'setting' && b.source.kind === 'cc' && b.mode !== 'relative') {
        /*
          A knob's LED ring, showing where the setting actually is.

          This was the one target kind feedback skipped, so a controller with
          rings round its knobs showed nothing at all — and worse, showed
          nothing *differently* from the truth the moment a preset loaded and
          moved forty settings the hardware knew nothing about. Load Crowd
          Plate and the rings now follow it.

          Only for absolute controls. An endless encoder has no position to
          show, and a motorised fader would be driven to the value — which is
          right, and is what a motorised fader is for.
        */
        const cur = hostRef.current.getSetting(t.key);
        if (cur === undefined) continue;
        level = settingLed(cur, t.min, t.max, curveOf(t.key));
      }
      if (level === null) continue;
      write(b.source, level);
    }
    // On the Projectors layout, pad 2 (note 33) follows `darkDeck` so the
    // board shows which projector will receive the next Go (PLAN 51c-5).
    const darkKey = sourceKey(DARK_DECK_SRC);
    if (padLayoutOf(mapRef.current) === 'projectors' && !byControl.has(darkKey)) {
      active.add(darkKey);
      write(DARK_DECK_SRC, darkDeck(hostRef.current.getSetting('projCross')) === 0 ? DARK_A_LED : DARK_B_LED);
    }
    // Put out any pad or control the last layout left lit that now has no job (PLAN 30c-8).
    for (const [k, prevLevel] of [...sent.entries()]) {
      if (active.has(k) || prevLevel === 0) continue;
      const src = parseSourceKey(k);
      if (src) write(src, 0, true);
    }
  }, [outputFor]);

  const fbKey = `${feedback.activePresetId}|${feedback.dyeIndex}|${Object.values(feedback.toggles).map(Number).join('')}|${bank}|${feedback.handKey ?? ''}`;
  useEffect(() => {
    if (!enabled) return;
    const t = setTimeout(sendFeedback, 60);
    return () => clearTimeout(t);
  }, [enabled, fbKey, map, outputs, ports.output, sendFeedback]);

  /*
    A different port, or MIDI coming back, is a controller that knows nothing.

    The cache above is what it was told last, and a controller that was just
    plugged in was told none of it — so the cache has to be forgotten or every
    LED stays dark until something happens to change it.
  */
  useEffect(() => { ledRef.current.clear(); }, [enabled, ports.output, map.name]);

  /*
    Settings have no event to hang feedback off.

    A preset load moves forty of them at once, a fader on screen moves one, and
    the sequencer moves them over minutes — none of which is a React update
    this hook can watch without re-rendering on every frame of it. So the rings
    are brought up to date on a timer instead. Ten times a second is under the
    eye's threshold for a knob you are not touching, and costs nothing because
    `sendFeedback` only writes what changed.
  */
  useEffect(() => {
    if (!enabled) return;
    const ticking = mapRef.current.bindings.some(b => b.target.kind === 'setting') || padLayoutOf(mapRef.current) === 'projectors';
    if (!ticking) return;
    const id = setInterval(sendFeedback, 100);
    return () => clearInterval(id);
  }, [enabled, map, ports.output, sendFeedback]);

  // ── Learn, edit, files ──────────────────────────────────────────
  const learn = useCallback((target: MidiTarget, mode: 'absolute' | 'relative' = 'absolute') => setLearning({ target, mode }), []);
  const cancelLearn = useCallback(() => setLearning(null), []);
  const removeBinding = useCallback((id: string) => setMap(prev => ({ ...prev, bindings: prev.bindings.filter(b => b.id !== id) })), [setMap]);
  const updateBinding = useCallback((id: string, target: MidiTarget) =>
    setMap(prev => ({ ...prev, bindings: prev.bindings.map(b => b.id === id ? { ...b, target } : b) })), [setMap]);
  const setBindingMode = useCallback((id: string, mode: 'absolute' | 'relative') => setMap(prev => ({ ...prev, bindings: prev.bindings.map(b => b.id === id ? { ...b, mode } : b) })), [setMap]);
  /** Move a binding onto a shift layer, or (undefined) back to always-live. */
  const setBindingBank = useCallback((id: string, bankIndex: number | undefined) =>
    setMap(prev => ({ ...prev, bindings: prev.bindings.map(b => b.id === id ? { ...b, bank: bankIndex } : b) })), [setMap]);
  // Clear is "remove every binding", and says so on its button: the music's and any stashed bindings too.
  const clearMap = useCallback(() => setMap(prev => ({ format: prev.format, version: prev.version, name: prev.name, device: prev.device, bindings: [], sound: [] })), [setMap]);
  const rename = useCallback((name: string) => setMap(prev => ({ ...prev, name })), [setMap]);
  /*
    A factory map, an auto-map and a loaded file each replace the controller's
    bindings, and none of them may take the music's with them: a factory map
    knows the hardware and nothing about the kick, and the rig's sound
    bindings are not the controller's to throw away (`withLoadedMap`).
  */
  const loadFactory = useCallback((which: FactoryMapId) => {
    const next =
      which === 'apc-mini-mk2' ? apcMiniMk2Map(presetIds)
      // The APC40 comes up playing the liquid (PLAN 30c); Bank ◀ ▶ reach its Looks grid.
      : which === 'apc40-mk2' ? withPadLayout(apc40Mk2Map(presetIds), 'tools-colours', presetIds)
      : which === 'launchpad' ? launchpadMap(presetIds)
      : which === 'launch-control-xl' ? launchControlXlMap()
      : nanoKontrol2Map();
    setMap(prev => withLoadedMap(prev, next));
    takeover.reset();
    hostRef.current.releasePads?.();
  }, [presetIds, setMap, takeover]);
  /** The grid laid as `layout` (lib/padLayouts.ts), everything off it kept: the faders, the knobs, what was learned. */
  const setPadLayout = useCallback((layout: PadLayout) => {
    const prev = mapRef.current;
    const next = withPadLayout(prev, layout, presetIds);
    const nextIds = new Set(next.bindings.map(b => b.id));
    for (const b of prev.bindings) if (!nextIds.has(b.id)) takeover.drop(b.id);
    setMap(cur => withPadLayout(cur, layout, presetIds));
    hostRef.current.releasePads?.();
  }, [presetIds, setMap, takeover]);
  stepPadLayoutRef.current = (step) => setPadLayout(steppedLayout(padLayoutOf(mapRef.current), step));
  const padLayout = useMemo(() => padLayoutOf(map), [map]);
  /*
    Auto-map: start listening, stop listening, keep what was heard.

    Three calls rather than one, because the operator decides when they have
    finished touching things. A timer would either cut them off mid-sweep or
    make them wait after the last pad, and both feel like the app is not paying
    attention.
  */
  const startAutoMap = useCallback(() => {
    hostRef.current.releasePads?.();
    watchRef.current = new SurfaceWatcher();
    setWatched({ continuous: 0, encoder: 0, button: 0 });
  }, []);
  const cancelAutoMap = useCallback(() => {
    watchRef.current = null;
    setWatched(null);
  }, []);
  /**
   * Build the map from what was heard, and keep it. Returns what it decided so
   * the panel can say so in words, or null when nothing was touched — which
   * must not wipe a map somebody already had.
   */
  const finishAutoMap = useCallback((deviceName?: string | null) => {
    const watch = watchRef.current;
    watchRef.current = null;
    setWatched(null);
    if (!watch) return null;
    const controls = watch.controls();
    if (controls.length === 0) return null;
    const { map, summary } = buildAutoMap(controls, presetIds, PALETTE.length, deviceName ?? null);
    setMap(prev => withLoadedMap(prev, map));
    takeover.reset();
    return summary;
  }, [presetIds, setMap, takeover]);

  const exportMap = useCallback(() => {
    const m = mapRef.current;
    const slug = m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'midi';
    downloadText(`${slug}${MIDI_FILE_EXT}`, serializeMidiMap(m));
  }, []);
  const importFile = useCallback(async (file: File) => {
    const m = parseMidiMap(await fileText(file));
    setMap(prev => withLoadedMap(prev, m));
    takeover.reset();
  }, [setMap, takeover]);
  /**
   * Bind a control to the music (sound learn, PLAN §5).
   *
   * No "touch it" step, unlike a fader: there is nothing to wait for, the
   * source is picked from a list. The same source onto the same target again
   * replaces the first (a new depth), so a mapping cannot be doubled by
   * learning it twice. Always live, on every bank: a shift layer is for hands
   * that run out of faders, and the music has no faders to run out of.
   */
  const learnSound = useCallback((b: Omit<SoundBinding, 'id'>) => setMap(prev => ({
    ...prev,
    sound: [...(prev.sound ?? []).filter(x => !sameSoundBinding(x, b)), { ...b, id: newId('s') }],
  })), [setMap]);
  const removeSound = useCallback((id: string) => setMap(prev => ({ ...prev, sound: (prev.sound ?? []).filter(b => b.id !== id) })), [setMap]);
  /** A binding written by hand (the panel's "add" without touching the controller). */
  const addBinding = useCallback((b: Omit<MidiBinding, 'id'>) => setMap(prev => ({ ...prev, bindings: [...prev.bindings.filter(x => sourceKey(x.source) !== sourceKey(b.source)), { ...b, id: newId() }] })), [setMap]);
  /** Bind a DAW bridge slot (`0..31`) to a target on the current bank. */
  const bindSlot = useCallback((slot: number, target: MidiTarget) => {
    const src = dawSlotSource(slot);
    const key = sourceKey(src);
    const onto = bankRef.current === 0 ? undefined : bankRef.current;
    setMap(prev => ({
      ...prev,
      bindings: [
        ...prev.bindings.filter(b => sourceKey(b.source) !== key || b.bank !== onto),
        { id: newId(), source: src, target, mode: 'absolute', bank: onto },
      ],
    }));
  }, [setMap]);

  const dawNames = useMemo(() => dawSlotNames(map, presetName, bank), [map, presetName, bank]);

  // DAW bridge slot moves (PLAN 13.7a, docs/dawbridge.md): learned like knobs
  // once moved > 0.05 so quiet automation doesn't steal learn, and applied at
  // full float resolution without soft takeover.
  const slotValueRef = useRef(new Map<number, number>());
  const learnSlotStartRef = useRef(new Map<number, number>());
  useEffect(() => {
    if (!dawOn) slotValueRef.current.clear();
  }, [dawOn]);
  useEffect(() => {
    learnSlotStartRef.current.clear();
  }, [learning]);
  const onDawSlot = useCallback((slot: number, value: number) => {
    const src = dawSlotSource(slot);
    const now = performance.now();
    const prevVal = slotValueRef.current.get(slot);
    slotValueRef.current.set(slot, value);
    if (now - eventTick.current > 80) {
      eventTick.current = now;
      lastEvent.set({ source: src, value: Math.round(value * 1000) / 1000, at: now });
    }
    if (watchRef.current) return;
    const learnTarget = learningRef.current;
    if (learnTarget) {
      let start = learnSlotStartRef.current.get(slot);
      if (start === undefined) {
        start = prevVal !== undefined ? prevVal : value;
        learnSlotStartRef.current.set(slot, start);
      }
      if (Math.abs(value - start) <= 0.05) return;
      const key = sourceKey(src);
      const onto = bankRef.current === 0 ? undefined : bankRef.current;
      setMap(prev => ({
        ...prev,
        bindings: [
          ...prev.bindings.filter(b => sourceKey(b.source) !== key || b.bank !== onto),
          { id: newId(), source: src, target: learnTarget.target, mode: 'absolute', bank: onto },
        ],
      }));
      setLearning(null);
      return;
    }
    const h = hostRef.current;
    const patch = dawSlotSettings(mapRef.current, slot, value, bankRef.current);
    for (const [k, v] of Object.entries(patch)) {
      const sk = k as keyof VisualizerSettings;
      h.setSetting(sk, v as number);
      touch(`setting:${String(sk)}`, v as number);
    }
    if (prevVal !== undefined && prevVal <= 0.5 && value > 0.5) {
      for (const b of liveBindings(mapRef.current, src, bankRef.current)) {
        const t: MidiTarget = b.target;
        if (t.kind === 'action') { h.action(t.action); touch(touchKey(t)); }
        else if (t.kind === 'preset') { h.applyPreset(t.presetId); touch(touchKey(t)); }
        else if (t.kind === 'dye') { h.selectDye(t.paletteIndex); touch(touchKey(t)); }
      }
    }
  }, [setMap, lastEvent]);

  const activeInputName = useMemo(() => {
    if (!enabled || inputs.length === 0) return null;
    if (ports.input === 'all') return inputs.length === 1 ? inputs[0].name : `${inputs.length} devices`;
    return inputs.find(i => i.id === ports.input)?.name ?? null;
  }, [enabled, inputs, ports.input]);

  return {
    supported, enabled, open, enable, disable, error,
    inputs, outputs, ports, choosePorts, activeInputName,
    map, setMap, rename, clearMap, loadFactory, exportMap, importFile,
    learning, learn, cancelLearn, removeBinding, updateBinding, setBindingMode, setBindingBank, addBinding, bindSlot,
    dawNames, onDawSlot,
    learnSound, removeSound,
    softTakeover, setSoftTakeover: setSoftTakeoverOn,
    lastEvent,
    clocked,
    bank, setBank, stepBank, banks: MIDI_BANKS,
    padLayout, setPadLayout,
    startAutoMap, cancelAutoMap, finishAutoMap, watched,
  };
}

function toggleState(a: MidiAction, t: MidiFeedback['toggles']): boolean | null {
  switch (a) {
    case 'play-toggle': return t.play;
    case 'automate-toggle': return t.automate;
    case 'overlays-toggle': return !t.overlays;
    case 'seq-play-pause': return t.sequencer;
    case 'blackout-toggle': return t.blackout;
    case 'record-toggle': return t.record;
    case 'performance-toggle': return !!t.performance;
    case 'wall-test': return !!t.wallTest;
    case 'standby-toggle': return !!t.standby;
    case 'plate-scale-toggle': return !!t.plateScaleMacro;
    default: return null;
  }
}

export type MidiController = ReturnType<typeof useMidi>;

/** What `useMidiLastEvent` reads: the last message heard, and who to tell. */
export interface MidiLastEvent { source: MidiSource; value: number; at: number }
class LastEventStore {
  private value: MidiLastEvent | null = null;
  private listeners = new Set<() => void>();
  readonly get = (): MidiLastEvent | null => this.value;
  readonly subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  set(v: MidiLastEvent): void {
    this.value = v;
    for (const fn of this.listeners) fn();
  }
}

/** The last MIDI message heard, rendering only the component that asks (see `lastEvent` in `useMidi`). */
export function useMidiLastEvent(midi: MidiController): MidiLastEvent | null {
  return useSyncExternalStore(midi.lastEvent.subscribe, midi.lastEvent.get);
}
