import { useCallback, useMemo, useRef, useEffect, useState, type RefObject, type Dispatch, type SetStateAction } from 'react';
import { type RemoteState, parsePadHold, parseRemoteGesture, type RemoteMessage } from '../lib/remoteProtocol';
import { padDoor } from '../lib/padDoor';
import type { VisualizerSettings, LiquidType } from '../types';
import { sanitizePatch } from '../lib/sanitizeSettings';
import { PadPictureSender, setPadPictureSender } from '../lib/padPicture';
import { TvFeedSender, setTvFeedSender } from '../lib/tvFeed';
import { canUseHomeFeature } from '../lib/tierGates';
import { useRemoteLink } from '../hooks/useRemoteLink';
import { handAtOf } from '../lib/relayClock';
import { holdInput, makeInputDelay, releaseInputs, trustStamp } from '../lib/inputStamp';
import { rideDelay, rideOfPatch } from '../lib/ride';
import type { MixSource } from '../lib/mixer';
import { unhandled } from '../lib/unhandled';
import { laidColour } from '../lib/liquidColour';
import { usePublishAccountShow } from '../lib/accountShows';
import type { MusicIntelResult } from '../hooks/useMusicIntelligence';
import type { Preset } from '../presets';
import type { Recorder } from '../hooks/useRecorder';
import type { ArmedLook } from './shared';
import type { FadeWay } from '../lib/mixFade';
import type { LiquidVisualizerHandle } from '../components/LiquidVisualizer';
import type { CastState } from '../lib/castProtocol';
import type { MidiAction } from '../lib/midi';
import type { TempoSource } from '../lib/tempo';
import type { useShowSequencer } from '../hooks/useShowSequencer';
import { useLiveShow, stopLive, startSavedLive, setLiveStandby } from '../lib/liveShow';
import { askSound } from './soundNow';
import { askMusic } from './musicNow';
import { askEar } from './earNow';
import { askRecord } from './recordNow';
import { askMedia } from './mediaNow';
import { askOutputs } from './outputsNow';
import { hearLightsOut } from './lightsNow';
import { askProjector, toggleWallTest } from './projectorNow';
import { askDesk, readDesk } from './deskNow';
import { askTempo, askLink } from './tempoNow';
import { askSet, armSetItem } from './setNow';
import { askEdit } from './editNow';
import { askSongs, pinScore, setScoreLaneEnabled, SONG_NUDGE_MAX_S } from './songShowNow';
import { setDawFollowDoor } from './dawNow';
import { asLinkWrite, cancelPendingHandMoved, handMoved, handMovedKey, isHandHeld, setHandMovedDoor, withoutHandHeld } from './handMoved';
export { handMoved, handMovedKey };
import { createRemoteSnapshotBuilder, subscribeRemoteStores, type RemoteSnapshotDeps } from './remoteSnapshot';
import { assistantLook } from '../lib/assistantLook';
import type { DawAudioTap, DawBridgeStatus } from '../lib/dawBridge';
import { parseSongAction } from '../lib/songShows';
import { addSongCue } from './songCue';
import { rowsCaption, takePourText } from '../lib/pourText';
import { useInkTitle } from './useInkTitle';
import { setSongTitleSink } from './songTitle';
import { parseSongCaption, showSongCaption } from '../lib/songCaption';
import { mountSongCaptionLayer } from '../components/songCaptionLayer';
import { useLogoMelt } from './useLogoMelt';
import { useShowWarning } from './useShowWarning';
import { tvAtHome } from '../components/CastNetworkItems';
import { setNdiOut } from '../lib/ndiOut';
import { askRingsFire } from '../lib/ringsFire';
import { askLogoReveal } from '../lib/logoReveal';
import { showShowWarning } from '../lib/showWarning';
import { wantReady } from './readyReport';
import { createGadgetsHeard } from '../lib/gadgetsHeard';
import { putDevices, setDevicesTouch } from '../lib/devices';
import { addonsRunning, hearAddon, setAddonsLink, subscribeAddons } from './addonsNow';
import { PALETTE } from '../constants';

/**
 * The phone remote (`hooks/useRemoteLink.ts`, `lib/remoteProtocol.ts`): the
 * state a phone or iPad shows, sent as it changes, and every gesture one sends
 * back, which lands on the same moves a key or a pad makes. Also the account's
 * published show and the pad's picture.
 */
interface RemoteDeps {
  settings: VisualizerSettings;
  /** The DAW bridge's audio tap, owned by useSoundSource; null unless Source is DAW (PLAN 13.7a). */
  dawTapRef: RefObject<DawAudioTap | null>;
  activePresetId: string | null;
  /** The look on the plate, sent as the state's `plateLookId`. */
  pinnedPresetId: string | null;
  isActive: boolean;
  isAutomated: boolean;
  overlaysVisible: boolean;
  musicIntel: MusicIntelResult;
  sequencer: ReturnType<typeof useShowSequencer>;
  allPresets: Preset[];
  blackout: boolean;
  recorder: Recorder;
  cued: ArmedLook | null;
  fadeSeconds: number;
  filmSource: "camera" | "window" | "none" | "file";
  markLoaded: boolean;
  rowFading: Partial<Record<MixSource, FadeWay>>;
  updateSettings: (patch: Partial<VisualizerSettings>) => void;
  wallRef: RefObject<LiquidVisualizerHandle | null>;
  setMirrorCount: Dispatch<SetStateAction<number>>;
  setPhoneCount: Dispatch<SetStateAction<number>>;
  relaySendRef: RefObject<((m: RemoteMessage) => void) | null>;
  castState: CastState;
  cuePreset: (presetId: string) => void;
  cueLook: (presetId: string) => void;
  setCued: Dispatch<SetStateAction<ArmedLook | null>>;
  updateLiquidColor: (id: string, color: string) => void;
  selectedLiquidId: string;
  liquidTypes: LiquidType[];
  setSelectedLiquidId: Dispatch<SetStateAction<string>>;
  setIsActive: Dispatch<SetStateAction<boolean>>;
  setSeedCount: Dispatch<SetStateAction<number>>;
  setClearTrigger: Dispatch<SetStateAction<number>>;
  setDrainTrigger: Dispatch<SetStateAction<number>>;
  /*
    The fader ride's door (`rideSetting` in App.tsx; PLAN.md 54i-2d). With an
    Input Delay a phone's fader patch goes through it key by key with the
    patch's stamp, so the ride lands a fixed delay after the finger moved
    rather than whenever the patch and its 50 ms batch happened to arrive.
    It is the same door a MIDI fader uses, and it does what `updateSettings`
    does for a level (sanitises the key, marks the hand, tells the cast,
    keeps React told ten times a second).
  */
  rideSetting: (key: keyof VisualizerSettings, value: number, at?: number) => void;
  clearPlate?: () => void;
  drainPlate?: () => void;
  /* Lucky under the Undo toast. Once also passed as `triggerLucky`, the same
     function twice; it is asked for once now. */
  luckyPlate: () => void;
  undoNotice?: RemoteState['undo'];
  restorePlateUndo?: () => void;
  setIsAutomated: Dispatch<SetStateAction<boolean>>;
  hideOverlays: () => void;
  setOverlaysVisible: Dispatch<SetStateAction<boolean>>;
  stepPreset: (dir: 1 | -1) => void;
  toggleBlackout: () => void;
  toggleRecording: () => void;
  togglePerformance: () => void;
  goLook: (seconds?: number | undefined) => void;
  revertLook: () => void;
  fadeRow: (id: MixSource) => void;
  selectedLiquid: LiquidType;
  phone: boolean;
  pinnedLookName: string | null;
  runActionRef: RefObject<((a: MidiAction) => void) | null>;
  runAction: (a: MidiAction) => void;
  /** Where Ableton Link's readings go (PLAN.md 13.5-link): the show server sends them, the beat clock reads them. */
  tempoRef: RefObject<TempoSource | null>;
  /** Where the server's OSC out state goes (PLAN.md 13.5-osc): `useShowFeed` holds the switch. */
  oscOutHearRef: RefObject<OscOutHear | null>;
  midiRef?: RefObject<{ dawNames: string[]; onDawSlot: (slot: number, value: number) => void } | null>;
}

/** The server's word on OSC out, to whoever holds its switch. */
export type OscOutHear = (m: Extract<RemoteMessage, { type: 'osc-out' }>) => void;

export function useRemote({
  settings, activePresetId, pinnedPresetId, isActive, isAutomated, overlaysVisible, musicIntel, sequencer,
  allPresets, blackout, recorder, cued, fadeSeconds, filmSource, markLoaded, rowFading,
  updateSettings, wallRef, setMirrorCount, setPhoneCount, relaySendRef, castState, cuePreset,
  cueLook, setCued, updateLiquidColor, selectedLiquidId, liquidTypes, setSelectedLiquidId, dawTapRef,
  setIsActive, setSeedCount, setClearTrigger, setDrainTrigger, rideSetting, clearPlate, drainPlate, luckyPlate, undoNotice, restorePlateUndo, setIsAutomated,
  hideOverlays, setOverlaysVisible, stepPreset, toggleBlackout, toggleRecording, togglePerformance,
  goLook, revertLook, fadeRow, selectedLiquid, phone, pinnedLookName, runActionRef, runAction,
  tempoRef, oscOutHearRef, midiRef,
}: RemoteDeps) {
  // ── Phone remote ────────────────────────────────────────────────
  // The laptop is authoritative: it publishes a snapshot of the show whenever
  // anything changes, and applies commands the phone sends back. When no relay
  // is running (the Firebase-hosted build, or plain `vite dev`), the link stays
  // dormant and nothing here changes behaviour.
  /*
    The live stream (lib/liveShow.ts, PLAN 37x-4d) as the phone needs it. Read
    whole once a second while on air (its clock), and folded to what the
    phone draws, so a destination's byte counts moving do not resend the
    state between those seconds.
  */
  const liveShow = useLiveShow();
  /*
    The Live Show's titles (PLAN 37x-10): when the identified song changes
    and the Title switch is on (the phone's, beside the controls below, or
    the desk's Logo & Titles), its credit goes up as the corner caption.
    Here beside the remote's `pour-text` and `song-title` messages, the
    other ways a title reaches the show in a set, so they are read in one
    place.
  */
  useInkTitle(wallRef, musicIntel.state.track, settings.inkTitle);
  /*
    How a title goes up, wherever it came from (app/songTitle.ts): the corner
    caption (37x-10j), always. The ink was the other choice until 2026-11-12,
    when the owner shelved it (PLAN 37x-10m: "this poured option never really
    worked"); the `titleCaption` setting that chose went with it, so a show
    saved with the ink chosen still gets the caption.
    The caption's screen layer lives as long as this hook does; the stream
    draws its own copy.
  */
  useEffect(() => {
    setSongTitleSink((card) => showSongCaption(card));
    const unmount = mountSongCaptionLayer();
    return () => { setSongTitleSink(null); unmount(); };
  }, []);
  // The logo poured and melted as a film starts (PLAN 37x-11): the stream on air, or a Record take.
  useLogoMelt(wallRef, { live: liveShow.phase === 'live', recording: recorder.recording }, !!settings.logoMelt);
  // And the photosensitivity warning on the same two edges (PLAN 14r-7): on unless switched off, so a look saved before it keeps the card.
  useShowWarning({ live: liveShow.phase === 'live', recording: recorder.recording }, settings.showWarning !== false);

  // Keep latest props in a ref and build/diff `RemoteState` lazily only while
  // a peer (phone, assistant, or TV) is connected (PLAN 46p). While idle,
  // nothing maps presets or set lists and nothing subscribes to the 13 `*Now`
  // / live stores.
  const snapshotDepsRef = useRef<RemoteSnapshotDeps | null>(null);
  snapshotDepsRef.current = {
    settings,
    activePresetId,
    pinnedPresetId,
    isActive,
    isAutomated,
    overlaysVisible,
    trackName: musicIntel.state.track?.title ?? null,
    seqStatus: sequencer.status,
    seqSequences: sequencer.sequences,
    seqSelectedId: sequencer.selectedId,
    allPresets,
    blackout,
    recording: recorder.recording ? recorder.seconds : null,
    cuedPresetId: cued?.id ?? null,
    cuedName: cued?.name ?? null,
    fadeSeconds,
    undo: undoNotice ?? null,
    filmLoaded: filmSource !== 'none',
    markLoaded,
    rowFading,
    liveShow,
    liquidTypes,
    selectedLiquidId,
  };
  const snapshotBuilderRef = useRef<ReturnType<typeof createRemoteSnapshotBuilder> | null>(null);
  if (!snapshotBuilderRef.current) snapshotBuilderRef.current = createRemoteSnapshotBuilder();

  // Patches from a phone arrive at the rate of a thumb on a slider; apply
  // them in batches so the show isn't re-rendered thirty times a second.
  // Each gathered key keeps the trusted stamp of the patch that set it, and
  // each ridden key remembers the latest trusted stamp that moved it, so a
  // fader and a tile touching one number inside the gathering or Input Delay
  // always leave the one touched last standing (PLAN 54i-2d-order).
  const pendingPatchRef = useRef<Partial<VisualizerSettings> | null>(null);
  const pendingStampsRef = useRef(new Map<string, number>());
  const patchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rideStampsRef = useRef(new Map<string, number>());
  const withoutOlderThanRide = (clean: Partial<VisualizerSettings>, started: number): Partial<VisualizerSettings> => {
    const rideStamps = rideStampsRef.current;
    if (rideStamps.size === 0) return clean;
    let out: Record<string, unknown> | null = null;
    for (const k of Object.keys(clean)) {
      const rideAt = rideStamps.get(k);
      if (rideAt !== undefined && started < rideAt) {
        out ??= { ...(clean as Record<string, unknown>) };
        delete out[k];
      }
    }
    return (out ?? clean) as Partial<VisualizerSettings>;
  };
  const queuePatch = (partial: Partial<VisualizerSettings>, at?: number) => {
    const clean = withoutHandHeld(sanitizePatch(partial));
    if (Object.keys(clean).length === 0) return;
    const started = trustStamp(at, performance.now());
    const kept = withoutOlderThanRide(clean, started);
    if (Object.keys(kept).length === 0) return;
    const pending = (pendingPatchRef.current ??= {});
    const stamps = pendingStampsRef.current;
    for (const [k, v] of Object.entries(kept)) {
      const prev = stamps.get(k);
      if (prev !== undefined && started < prev) continue;
      (pending as Record<string, unknown>)[k] = v;
      stamps.set(k, started);
    }
    if (patchTimerRef.current) return;
    patchTimerRef.current = setTimeout(() => {
      patchTimerRef.current = null;
      const p = pendingPatchRef.current;
      pendingPatchRef.current = null;
      pendingStampsRef.current.clear();
      if (p && Object.keys(p).length > 0) asLinkWrite(() => updateSettings(p));
    }, 50);
  };
  // With Input Delay up, a patch that is not a ride (a toggle, a pick, or a
  // tile mixing numbers with one) must land whole at its own stamp plus the
  // delay rather than after a 50 ms batch counted from arrival (PLAN 54i-2d-mixed).
  // Patches live in the same stamp-ordered ring as gestures and rides, with
  // one timer pointed at the oldest entry so a later tile never pushes an
  // earlier one back; lowering Input Delay lets due entries go at once.
  const heldPatchesRef = useRef(makeInputDelay<Partial<VisualizerSettings>>());
  const heldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const updateSettingsRef = useRef(updateSettings);
  updateSettingsRef.current = updateSettings;
  // When a fader ride arrives, strip only the keys it holds from waiting
  // patches whose stamp is no later than the fader's (in both the 50 ms
  // gathering and the Input Delay ring), leaving each patch's toggles and
  // other keys to land at its own moment. Comparing through trustStamp keeps
  // a slow-hop older change from overwriting a newer one (PLAN 54i-2d-order).
  const stripWaitingPatches = (rides: [string, number][], started: number) => {
    const pending = pendingPatchRef.current;
    if (pending) {
      const stamps = pendingStampsRef.current;
      for (const [k] of rides) {
        const stamp = stamps.get(k);
        if (stamp !== undefined && stamp <= started) {
          delete (pending as Record<string, unknown>)[k];
          stamps.delete(k);
        }
      }
    }
    const line = heldPatchesRef.current;
    const n = line.ats.length;
    for (let i = 0; i < line.count; i++) {
      const idx = (line.head + i) % n;
      if (line.ats[idx] > started) break;
      const item = line.items[idx] as Record<string, unknown> | undefined;
      if (!item) continue;
      for (const [k] of rides) {
        if (Object.prototype.hasOwnProperty.call(item, k)) delete item[k];
      }
    }
  };
  // If a strictly newer patch is already waiting on `key` (because a slow hop
  // delivered the older fader second), skip writing the older fader value so
  // it never briefly flashes ahead of the newer patch.
  const hasNewerWaiting = (key: string, started: number): boolean => {
    const pendingStamp = pendingStampsRef.current.get(key);
    if (pendingStamp !== undefined && pendingStamp > started) return true;
    const line = heldPatchesRef.current;
    const n = line.ats.length;
    for (let i = line.count - 1; i >= 0; i--) {
      const idx = (line.head + i) % n;
      if (line.ats[idx] <= started) break;
      const item = line.items[idx];
      if (item && Object.prototype.hasOwnProperty.call(item, key)) return true;
    }
    return false;
  };
  const stripHandWaiting = useCallback((keys: string[]) => {
    const pending = pendingPatchRef.current;
    if (pending) {
      const stamps = pendingStampsRef.current;
      for (const k of keys) {
        delete (pending as Record<string, unknown>)[k];
        stamps.delete(k);
      }
    }
    const line = heldPatchesRef.current;
    const n = line.ats.length;
    for (let i = 0; i < line.count; i++) {
      const item = line.items[(line.head + i) % n] as Record<string, unknown> | undefined;
      if (!item) continue;
      for (const k of keys) delete item[k];
    }
  }, []);
  const drainHeldPatches = useCallback(() => {
    if (heldTimerRef.current) { clearTimeout(heldTimerRef.current); heldTimerRef.current = null; }
    const line = heldPatchesRef.current;
    if (line.count === 0) return;
    const delay = rideDelay(snapshotDepsRef.current?.settings.inputDelay);
    const now = performance.now();
    const due: Partial<VisualizerSettings> = {};
    releaseInputs(line, now, delay, (patch) => {
      Object.assign(due, patch);
    });
    const kept = withoutHandHeld(due);
    if (Object.keys(kept).length > 0) asLinkWrite(() => updateSettingsRef.current(kept));
    if (line.count > 0 && delay > 0) {
      const wait = Math.ceil(Math.max(0, line.ats[line.head] + delay - performance.now()));
      heldTimerRef.current = setTimeout(drainHeldPatches, wait);
    }
  }, []);
  const holdPatch = (partial: Partial<VisualizerSettings>, at: number | undefined, delay: number) => {
    const clean = withoutHandHeld(sanitizePatch(partial));
    if (Object.keys(clean).length === 0) return;
    const now = performance.now();
    const started = trustStamp(at, now);
    const kept = withoutOlderThanRide(clean, started);
    if (Object.keys(kept).length === 0) return;
    const line = heldPatchesRef.current;
    if (started + delay <= now && line.count === 0) {
      asLinkWrite(() => updateSettingsRef.current(kept));
      return;
    }
    const prevHeadAt = line.count > 0 ? line.ats[line.head] : Infinity;
    if (!holdInput(line, started, kept)) {
      const merged: Partial<VisualizerSettings> = {};
      releaseInputs(line, now, 0, (patch) => {
        Object.assign(merged, patch);
      });
      Object.assign(merged, kept);
      const open = withoutHandHeld(merged);
      if (Object.keys(open).length > 0) asLinkWrite(() => updateSettingsRef.current(open));
      if (heldTimerRef.current) { clearTimeout(heldTimerRef.current); heldTimerRef.current = null; }
      return;
    }
    if (started + delay <= now || started < prevHeadAt || !heldTimerRef.current) {
      drainHeldPatches();
    }
  };
  useEffect(() => {
    if (heldPatchesRef.current.count > 0) drainHeldPatches();
  }, [settings.inputDelay, drainHeldPatches]);
  useEffect(() => () => {
    if (heldTimerRef.current) { clearTimeout(heldTimerRef.current); heldTimerRef.current = null; }
  }, []);

  /*
    A pad's point on the wall, as the plate's (PLAN 8-draw-a): the remote's
    Draw sends where the finger is on the picture it shows, and the plate
    under that is through the camera (`wallToPlate`). A point without `wall`
    is the plate's already (OSC, an older remote). A stroke maps both its
    ends, so it shrinks with the plate as a mouse's does; a lean is only a
    direction in the room, so it is turned and keeps its length and angle.
  */
  const onWall = (wall: unknown, x: number, y: number, layer: number, dx?: number, dy?: number,
                  vec: 'stroke' | 'lean' = 'stroke', turned = true, reach = false) => {
    const v = wallRef.current;
    if (wall !== true || !v) return { x, y, dx, dy };
    const p = v.wallToPlate(x, y, layer, turned, reach);
    if (dx === undefined || dy === undefined) return { x: p.x, y: p.y, dx, dy };
    if (vec === 'stroke') {
      const q = v.wallToPlate(x - dx, y - dy, layer, turned);
      return { x: p.x, y: p.y, dx: p.x - q.x, dy: p.y - q.y };
    }
    /*
      A pen's lean is a direction in the room, not wall units: a 45° lean
      drawn as wall units on a 16:9 wall would come out at 29°. So it is
      only turned, by the angle the camera turns a step to the right through.
    */
    const r = v.wallToPlate(x + 0.01, y, layer, turned);
    const a = Math.atan2(r.y - p.y, r.x - p.x);
    return { x: p.x, y: p.y, dx: dx * Math.cos(a) - dy * Math.sin(a), dy: dx * Math.sin(a) + dy * Math.cos(a) };
  };
  const padPictureRef = useRef<PadPictureSender | null>(null);
  // TVs at home showing the plate (PLAN 12-tv), and how many, for the cast menu.
  const tvFeedRef = useRef<TvFeedSender | null>(null);
  const [tvCount, setTvCount] = useState(0);
  const [peerPhones, setPeerPhones] = useState(0);
  const [assistantCount, setAssistantCount] = useState(0);
  // Whether a gadget is connected, or was a moment ago (PLAN 61a-2). One alone on a show needs the state as a phone does: it is how the show server knows where a dial is, and that a hand has just moved it.
  const [gadgetHeard, setGadgetHeard] = useState(false);
  const [gadgets] = useState(() => createGadgetsHeard(setGadgetHeard));
  // An add-on counts as one (PLAN 61c-1): it goes through the same guard, which knows of the performer's hand the same way.
  const gadgetsInRef = useRef(0);
  useEffect(() => subscribeAddons(() => gadgets.connected(gadgetsInRef.current + addonsRunning())), [gadgets]);
  const fullListening = peerPhones > 0 || assistantCount > 0 || gadgetHeard;
  const peerListening = fullListening || tvCount > 0;
  // TVs asking to pair by four digits, and how many hold a key (PLAN 12-tv-2).
  const [tvPairing, setTvPairing] = useState<{ asks: { id: string; code: string }[]; paired: number }>({ asks: [], paired: 0 });
  const linkAskedRef = useRef(-Infinity);
  /*
    Live's play and stop, when the operator asked for them (PLAN.md
    13.5-link-transport): a stop pauses a running Sequence, and a start
    resumes only a Sequence that Link paused, so Live never starts a show
    nobody started. The newest sequencer is read through a ref, because a
    reading twenty times a second is no reason to rebuild the handler.
  */
  const sequencerRef = useRef(sequencer);
  sequencerRef.current = sequencer;
  const linkPausedRef = useRef(false);
  const linkPausedIdRef = useRef<string | null>(null);
  const remoteLinkRef = useRef<((m: RemoteMessage) => void) | null>(null);
  const remoteHeldPadsRef = useRef(new Set<number>());
  const liftRemotePads = useCallback(() => {
    if (remoteHeldPadsRef.current.size === 0) return;
    const door = padDoor();
    for (const key of remoteHeldPadsRef.current) door?.lift(key);
    remoteHeldPadsRef.current.clear();
  }, []);
  const [dawStatus, setDawStatus] = useState<DawBridgeStatus>({ on: false });
  const lastPourTextRef = useRef(-Infinity);
  /** The display's word on an assistant's call that carries an `answer` number (PLAN 44f-4, 44k-3, 44k-5). */
  const answer = (n: unknown, r: { ok: boolean; reason?: string; data?: unknown }) => {
    if (typeof n === 'number') relaySendRef.current?.({ type: 'assistant-answer', answer: n, ...r });
  };

  /*
    When a phone's or OSC's hand began, on this page's clock (PLAN 54i-2b): its
    `at` is on the show server's clock (lib/relayClock.ts), mapped back
    through this link's own offset to it. Undefined while that offset is not
    known, or for a hand that came unstamped (an older phone, the iPhone app),
    which is then stamped as it arrives, as before. The plate's `trustStamp`
    still turns one in the future or a second old into now.
  */
  const handAt = (message: RemoteMessage): number | undefined => {
    return handAtOf(message, remoteLink.clock);
  };

  const remoteLink = useRemoteLink({
    role: 'display',
    listening: peerListening,
    buildState: (full) => (snapshotDepsRef.current ? snapshotBuilderRef.current!.buildMessage(snapshotDepsRef.current, full) : null),
    onBinary: (data) => {
      if (canUseHomeFeature()) dawTapRef.current?.feed(data);
    },
    onMessage: (message) => {
      switch (message.type) {
        case 'mirrors':
          setMirrorCount(message.count);
          break;
        case 'controllers':
          setPeerPhones(message.count);
          setPhoneCount(message.count);
          break;
        case 'assistants':
          setAssistantCount(message.count);
          break;
        case 'device-list':
          gadgetsInRef.current = message.devices.filter((d) => d.connected).length;
          gadgets.connected(gadgetsInRef.current + addonsRunning());
          putDevices({ on: message.on, asks: message.asks, devices: message.devices }, (m) => remoteLinkRef.current?.(m));
          break;
        case 'addon-in':
        case 'addon-out':
        case 'addon-answer':
        case 'addon-feed':
        case 'addon-beat':
          hearAddon(message);
          break;
        case 'addon-on':
        case 'addon-say':
        case 'addon-off':
        case 'devices-on':
        case 'device-allow':
        case 'device-refuse':
        case 'device-mode':
        case 'device-forget':
          break;
        case 'request-cast':
          relaySendRef.current?.({ type: 'cast', message: { type: 'state', state: castState } });
          break;
        case 'tv-join':
          void tvFeedRef.current?.join(message.id);
          break;
        case 'tv-leave':
          tvFeedRef.current?.leave(message.id);
          break;
        case 'tv-signal':
          if (message.from) void tvFeedRef.current?.signal(message.from, message.signal);
          break;
        case 'tv-pairing':
          setTvPairing({ asks: message.asks, paired: message.paired });
          break;
        case 'tv-show':
        case 'tv-looks':
          break;   // the relay's word to a TV, never a display's
        case 'tv-pick':
          break;   // a TV's to the relay, which hands the display a `preset` (server/tv-remote.js)
        case 'patch': {
          // A patch of finite numbers only (a fader, an xy pad) goes straight
          // to the ride's door on a live clock: at Input Delay 0 it is on the
          // plate the next time it draws rather than waiting out the 50 ms
          // batch (PLAN.md 54i-2d-batch), and with Input Delay up it lands at
          // its stamp plus the delay while React still hears about it every
          // RIDE_VIEW_MS (PLAN.md 54i-2d). A patch that carries anything else
          // (a toggle, a pick, a mixed tile) is never split: with Input Delay
          // up the whole patch waits until its own stamp plus the delay
          // (PLAN.md 54i-2d-mixed), and at 0 or on a fixed clock it keeps the
          // 50 ms batch as before. The delay read here is React's, which can
          // trail a ride of Input Delay itself by a tenth of a second; that
          // only picks the door, the ride's own line reads the newest value.
          const delay = rideDelay(snapshotDepsRef.current?.settings.inputDelay);
          const rides = rideOfPatch(message.settings, delay);
          const at = handAt(message);
          if (rides) {
            const open = rides.filter(([k]) => !isHandHeld(k));
            if (open.length > 0) {
              const started = trustStamp(at, performance.now());
              stripWaitingPatches(open, started);
              for (const [k, v] of open) {
                const prev = rideStampsRef.current.get(k);
                if (prev === undefined || started > prev) rideStampsRef.current.set(k, started);
                if (!hasNewerWaiting(k, started)) asLinkWrite(() => rideSetting(k as keyof VisualizerSettings, v, started));
              }
            }
          }
          else if (delay > 0) holdPatch(message.settings, at, delay);
          else queuePatch(message.settings, at);
          break;
        }
        case 'preset':
          cuePreset(message.presetId);
          break;
        case 'cue':
          // Arm, do not apply: `preset` is the destructive one.
          if (message.presetId) cueLook(message.presetId); else setCued(null);
          break;
        // The owner's assistant (PLAN 44c): a look it made, armed for Go, and
        // in Full mode the live stream. Only the relay's guard sends these.
        case 'cue-look': {
          const look = assistantLook(message, allPresets, activePresetId);
          if (look) setCued(look);
          break;
        }
        case 'assistant-live':
          // Why a start failed comes back in the state's `liveSetup.last`.
          void startSavedLive(message.test === true, Array.isArray(message.names) ? message.names.filter((n): n is string => typeof n === 'string') : undefined).catch(() => { /* the panel and liveSetup say why */ });
          break;
        case 'assistant-sound': {
          // With the microphone's input by name since 44k-12, answered once
          // the source has opened or failed, so an input unplugged since the
          // guard's copy, or one another app holds, comes back as why.
          void askSound(message.source, message.device).then((why) => {
            if (why) console.warn(`The assistant's sound source: ${why}`);
            answer(message.answer, why ? { ok: false, reason: why } : { ok: true });
          });
          break;
        }
        // A still for the assistant to judge detail by (PLAN 44c-4), and a
        // song action it programmed, fired by the show's own clock (44f).
        case 'assistant-still':
          padPictureRef.current?.wantStill(message.width);
          break;
        // The tempo, Link and the Sequence (PLAN 44k-7, 44k-8), through the
        // desk's own callbacks: what a typed bpm, the Link switch or the
        // Sequence panel's picker does, the assistant's call does.
        case 'assistant-tempo': case 'assistant-link': {
          const why = message.type === 'assistant-tempo' ? askTempo(message) : askLink(message);
          if (why) console.warn(`The assistant's tempo: ${why}`);
          break;
        }
        // One or the other in a message: a stage straight after a choice
        // would be read against the choice before it, since the choice lands
        // on the next render. The guard sends them apart. A stage only moves
        // a run: with none, goTo would start the sequence without holding the
        // performer's Pacing (useShowSequencer's holdPacing), and stop would
        // then have nothing to give back.
        case 'assistant-seq':
          if (typeof message.select === 'string') {
            if (sequencer.sequences.some(q => q.id === message.select)) sequencer.setSelectedId(message.select);
            else console.warn(`The assistant's sequence: no sequence ${message.select}`);
          } else if (typeof message.stage === 'number' && Number.isInteger(message.stage) && sequencer.status.sequenceId) sequencer.goTo(message.stage);
          break;
        case 'song-action': {
          let a = parseSongAction(message);
          // A set is clamped as a patch is, and dropped if it names no setting.
          if (a?.what.do === 'set') {
            const v = sanitizePatch({ [a.what.key]: a.what.value })[a.what.key];
            a = typeof v === 'number' ? { ...a, what: { ...a.what, value: v } } : null;
          }
          const why = a ? addSongCue(a.when, a.what) : 'not a song action this build knows';
          if (why) console.info(`[assistant] song action not added: ${why}`);
          answer(message.answer, why ? { ok: false, reason: why } : { ok: true });
          break;
        }
        /*
          The set list and the song shows (PLAN 44k-3, 44k-5), through the
          desk's own callbacks (app/setNow.ts, app/songShowNow.ts). Both
          answer, through the relay to the assistant alone: the guard said the
          call was allowed, this says it was done, or why not (the set changed
          under it, a look gone, no song to nudge), and what a read found.
        */
        case 'assistant-set': {
          const why = askSet(message);
          answer(message.answer, why ? { ok: false, reason: why } : { ok: true });
          break;
        }
        case 'assistant-songs':
          answer(message.answer, askSongs(message));
          break;
        // The set list and the sequences built (PLAN 44k-16a, app/editNow.ts), answered with what a read or a file out found.
        case 'assistant-edit':
          answer(message.answer, askEdit(message));
          break;
        /*
          The phone controller's Songs screen (PLAN 12-ctl-1), through the same
          doors: a set row armed by its id, a song's show run or stopped, and
          the Songs panel's Follow songs switch. The phone gets no answer: it
          reads the result in the next state, as every other control does.
        */
        case 'cue-set-item':
          if (typeof message.id === 'string') armSetItem(message.id);
          break;
        case 'song-run':
          if (typeof message.id === 'string') askSongs({ do: 'start', show: message.id });
          break;
        case 'song-stop':
          askSongs({ do: 'stop' });
          break;
        case 'song-follow':
          if (typeof message.on === 'boolean') askSongs({ do: 'follow', on: message.on });
          break;
        case 'song-hear-again':
          if (typeof message.id === 'string') askSongs({ do: 'hear-again', show: message.id });
          break;
        // The remote phone's Score controls (PLAN 28h-5): nudges, cue pin, cue remove.
        case 'song-score': {
          switch (message.do) {
            case 'nudge':
              if (typeof message.deltaSec === 'number' && Number.isFinite(message.deltaSec) && message.deltaSec !== 0 && Math.abs(message.deltaSec) <= SONG_NUDGE_MAX_S) {
                askSongs({ do: 'nudge', seconds: message.deltaSec });
              }
              break;
            case 'nudge-section':
              if (message.kind === 'section-start' || message.kind === 'next-section') {
                askSongs({ do: 'nudge', to: message.kind });
              }
              break;
            case 'nudge-reset':
              askSongs({ do: 'nudge', to: 'reset' });
              break;
            case 'pin': {
              let a = parseSongAction({ when: message.when, what: message.what });
              if (a?.what.do === 'set') {
                const v = sanitizePatch({ [a.what.key]: a.what.value })[a.what.key];
                a = typeof v === 'number' ? { ...a, what: { ...a.what, value: v } } : null;
              }
              if (a) pinScore(a.when, a.what);
              break;
            }
            case 'remove':
              if (typeof message.actionId === 'string' && message.actionId) {
                askSongs({ do: 'remove', actionId: message.actionId });
              }
              break;
          }
          break;
        }
        case 'song-lane':
          if (message.do === 'toggle' && typeof message.laneId === 'string' && message.laneId && typeof message.enabled === 'boolean') {
            setScoreLaneEnabled(message.laneId, message.enabled);
          }
          break;
        // The music player (PLAN 44k-2, app/musicNow.ts), answered as the set list is.
        case 'assistant-music': {
          const why = askMusic(message);
          answer(message.answer, why ? { ok: false, reason: why } : { ok: true });
          break;
        }
        // Calibrate, the song detector and Listen (PLAN 44k-10, app/earNow.ts), the same way.
        case 'assistant-ear': {
          const why = askEar(message);
          answer(message.answer, why ? { ok: false, reason: why } : { ok: true });
          break;
        }
        // Recording's options and the Takes (PLAN 44k-11, app/recordNow.ts), the same way.
        case 'assistant-record': {
          const why = askRecord(message);
          answer(message.answer, why ? { ok: false, reason: why } : { ok: true });
          break;
        }
        // Film, pours, the room camera and the mark (PLAN 44k-13, app/mediaNow.ts), answered once a camera or window opened.
        case 'assistant-media':
          void askMedia(message).then((why) => answer(message.answer, why ? { ok: false, reason: why } : { ok: true }),
            (err) => answer(message.answer, { ok: false, reason: `the show could not: ${String(err)}` }));
          break;
        // OSC out and MIDI (PLAN 44k-14, app/outputsNow.ts), answered once MIDI has opened or failed.
        case 'assistant-outputs':
          void askOutputs(message).then((why) => answer(message.answer, why ? { ok: false, reason: why } : { ok: true }),
            (err) => answer(message.answer, { ok: false, reason: `the show could not: ${String(err)}` }));
          break;
        // The projector and the wall (PLAN 44k-15, app/projectorNow.ts), answered once the show's window opened or did not.
        case 'assistant-projector':
          void askProjector(message).then((why) => answer(message.answer, why ? { ok: false, reason: why } : { ok: true }),
            (err) => answer(message.answer, { ok: false, reason: `the show could not: ${String(err)}` }));
          break;
        // The desk: its tabs and panels, the pins, the palette lock and what is in the hand (PLAN 44k-16, 44k-17, app/deskNow.ts).
        case 'assistant-desk':
          void askDesk(message).then((why) => answer(message.answer, why ? { ok: false, reason: why } : { ok: true }),
            (err) => answer(message.answer, { ok: false, reason: `the show could not: ${String(err)}` }));
          break;
        /*
          Words from the phone's box, the relay's guard or the assistant's
          `pour_text` (PLAN 37x-10c), shown as the corner caption since the
          ink was shelved (37x-10m, lib/pourText.ts `rowsCaption`): the
          message is kept so a sender one build older still gets its title
          up. Read as untrusted whoever sent it, and one per POUR_TEXT_GAP_MS
          at most (`takePourText`), as before.
        */
        case 'pour-text': {
          const t = performance.now();
          const pour = takePourText(message, t, lastPourTextRef.current);
          if (!pour) break;
          lastPourTextRef.current = t;
          const card = rowsCaption(pour.rows);
          if (card) showSongCaption(card);
          break;
        }
        /*
          A song's credit as the corner caption (PLAN 37x-10j): artist, title,
          album and label from the phone, the show server's conductor or the
          assistant, for a set the ear cannot name (files played on the Mac).
          Read as untrusted (lib/songCaption.ts `parseSongCaption`); a new
          card replaces the last, so a double send shows one card.
        */
        case 'song-title': {
          const card = parseSongCaption(message);
          if (card) showSongCaption(card);
          break;
        }
        case 'dye': {
          const color = typeof message.color === 'string' && message.color.length <= 9 ? message.color : undefined;
          if (color) {
            updateLiquidColor(selectedLiquidId, color);
          }
          break;
        }
        case 'liquid':
          // Only a bottle that is actually on the bench: the pad may be a
          // newer build than the display, or the other way round.
          if (liquidTypes.some(l => l.id === message.id)) {
            setSelectedLiquidId(message.id);
          }
          break;
        case 'pad-hold': {
          const m = parsePadHold(message);
          if (!m) break;
          const door = padDoor();
          if (!door) break;
          switch (m.do) {
            case 'hit':
              remoteHeldPadsRef.current.add(m.key);
              door.hit(m.key, m.target, m.squeeze, handAt(message));
              break;
            case 'press':
              door.press(m.key, m.squeeze);
              break;
            case 'lift':
              remoteHeldPadsRef.current.delete(m.key);
              door.lift(m.key);
              break;
            case 'pick':
              door.pick(m.target);
              break;
          }
          break;
        }
        case 'action':
          switch (message.action) {
            case 'play':          setIsActive(true); break;
            case 'pause':         setIsActive(false); break;
            case 'seed':          setSeedCount(prev => prev + 1); break;
            case 'clear':         (clearPlate ?? (() => setClearTrigger(prev => prev + 1)))(); break;
            case 'drain':         (drainPlate ?? (() => setDrainTrigger(prev => prev + 1)))(); break;
            case 'lucky':         luckyPlate(); break;
            case 'rings-fire':    askRingsFire(); break;
            case 'logo-reveal':   askLogoReveal(); break;
            case 'show-warning':  showShowWarning(); break;
            case 'undo-reset':    restorePlateUndo?.(); break;
            case 'automate-on':   setIsAutomated(true); break;
            case 'automate-off':  setIsAutomated(false); break;
            case 'overlays-off':  hideOverlays(); break;
            case 'overlays-on':   setOverlaysVisible(true); break;
            case 'seq-play':      sequencer.play(); break;
            case 'seq-pause':     sequencer.pause(); break;
            case 'seq-next':      sequencer.next(); break;
            case 'seq-prev':      sequencer.prev(); break;
            case 'seq-stop':      sequencer.stop(); break;
            case 'preset-next':   stepPreset(1); break;
            case 'preset-prev':   stepPreset(-1); break;
            case 'blackout-toggle': toggleBlackout(); break;
            case 'wall-test':       toggleWallTest(); break;
            case 'record-toggle': toggleRecording(); break;
            case 'live-stop':     void stopLive().catch(() => { /* the panel shows why */ }); break;
            case 'standby-on':    void setLiveStandby(true); break;
            case 'standby-off':   void setLiveStandby(false); break;
            case 'ndi-on':        void setNdiOut(true); break;
            case 'ndi-off':       void setNdiOut(false); break;
            case 'performance-toggle': togglePerformance(); break;
            case 'go':            goLook(); break;
            case 'back':          revertLook(); break;
            case 'mix-fade-led': case 'mix-fade-gel': case 'mix-fade-lumia': case 'mix-fade-front':
            case 'mix-fade-back': case 'mix-fade-film': case 'mix-fade-mark':
              fadeRow(message.action.slice('mix-fade-'.length) as MixSource); break;
            // A phone may be a newer build than the display, so an action
            // this one does not know is possible rather than impossible: it
            // is said out loud instead of swallowed. `tsc` still requires a
            // case for every action this build's own protocol declares.
            default: unhandled('an action from the phone', message.action);
          }
          break;
        case 'blow': {
          const g = parseRemoteGesture(message);
          if (!g || g.type !== 'blow') break;
          // A pen's lean is a direction, not a stroke: turned with the dish, its length kept.
          wallRef.current?.applyGesture({ tool: 'blow', layer: g.layer, amount: g.amount, ...onWall(g.wall, g.x, g.y, g.layer, g.dx, g.dy, 'lean') }, handAt(message));
          break;
        }
        case 'drop':
        case 'spray':
        case 'splatter': {
          const g = parseRemoteGesture(message);
          if (!g || (g.type !== 'drop' && g.type !== 'spray' && g.type !== 'splatter')) break;
          // A drop at the pad's edge lands on the dish past the wall, as a finger's on the screen does (PLAN 18a-18).
          wallRef.current?.applyGesture({ tool: g.type, ...onWall(g.wall, g.x, g.y, g.layer, undefined, undefined, 'stroke', true, true), layer: g.layer, amount: g.amount, ...laidColour(selectedLiquid, g.color) }, handAt(message));
          break;
        }
        case 'pour':
        case 'streak': {
          const g = parseRemoteGesture(message);
          if (!g || (g.type !== 'pour' && g.type !== 'streak')) break;
          wallRef.current?.applyGesture({ tool: g.type, layer: g.layer, amount: g.amount, ...onWall(g.wall, g.x, g.y, g.layer, g.dx, g.dy, 'stroke', true, true), ...laidColour(selectedLiquid, g.color) }, handAt(message));
          break;
        }
        case 'magnet': {
          const g = parseRemoteGesture(message);
          if (!g || g.type !== 'magnet') break;
          wallRef.current?.applyGesture({ tool: 'magnet', ...onWall(g.wall, g.x, g.y, g.layer), layer: g.layer, amount: g.amount }, handAt(message));
          break;
        }
        case 'press': {
          const g = parseRemoteGesture(message);
          if (!g || g.type !== 'press') break;
          wallRef.current?.applyGesture({ tool: 'press', ...onWall(g.wall, g.x, g.y, g.layer), layer: g.layer, amount: g.amount }, handAt(message));
          break;
        }
        case 'finger': {
          const g = parseRemoteGesture(message);
          if (!g || g.type !== 'finger') break;
          wallRef.current?.applyGesture({ tool: 'finger', layer: g.layer, amount: g.amount, ...onWall(g.wall, g.x, g.y, g.layer, g.dx, g.dy, 'stroke') }, handAt(message));
          break;
        }
        /*
          A guest's hand (PLAN 14m-guest). The relay wrote this message itself
          from what it checked: one of three tools, an amount already scaled by
          the Guests level, the guest's own plate. What only the display knows
          is left to do here. The plate may have been taken off since the desk
          chose it, and the hand then lands on the topmost there is, rather
          than on none. The plates counted are those on the stage (deskNow's
          hand), since a look sent to the back plate stands over a front look
          that asks for one plate only. The dye is a number in PALETTE and not a colour, so a
          page somebody wrote themselves cannot bring one the show does not
          have; no number, or one past the end, is the bottle the desk holds.
        */
        case 'guest': {
          const { x, y, amount } = message;
          if (![x, y, amount].every(Number.isFinite)) break;
          const layer = Math.min(message.layer, Math.max(1, readDesk().hand?.layers ?? settings.layerCount) - 1);
          const { dx, dy } = message;
          const at = (kind: 'stroke' | 'lean') => (dx || dy)
            ? onWall(true, x, y, layer, dx, dy, kind) : onWall(true, x, y, layer);
          if (message.do === 'drop') {
            const dye = message.dye === undefined ? undefined : PALETTE[message.dye]?.hex;
            wallRef.current?.applyGesture({ tool: 'drop', ...onWall(true, x, y, layer, undefined, undefined, 'stroke', true, true), layer, amount, ...laidColour(selectedLiquid, dye) });
          } else if (message.do === 'blow') {
            wallRef.current?.applyGesture({ tool: 'blow', layer, amount, ...at('lean') });
          } else if (message.do === 'finger') {
            wallRef.current?.applyGesture({ tool: 'finger', layer, amount, ...at('stroke') });
          }
          break;
        }
        // A ring fired from the pad (PLAN 56-1a), along its flick turned onto the plate.
        case 'rings': {
          const g = parseRemoteGesture(message);
          if (!g || g.type !== 'rings') break;
          wallRef.current?.applyGesture({ tool: 'rings', layer: g.layer, amount: g.amount, ...onWall(g.wall, g.x, g.y, g.layer, g.dx, g.dy, 'stroke') }, handAt(message));
          break;
        }
        // The pad's finger on the dish (PLAN §22): the dish turns under it.
        case 'spin': {
          const g = parseRemoteGesture(message);
          if (!g || g.type !== 'spin') break;
          // Untouched by the dish's turn: Spin reads the hand's angle as the room sees it.
          wallRef.current?.applyGesture({ tool: 'spin', ...onWall(g.wall, g.x, g.y, g.layer, undefined, undefined, 'stroke', false), layer: g.layer, amount: g.amount, id: g.id }, handAt(message));
          break;
        }
        // The pad's stir bar (PLAN 47f): a spinning bar held under the finger, one per finger.
        case 'stirbar': {
          const g = parseRemoteGesture(message);
          if (!g || g.type !== 'stirbar') break;
          wallRef.current?.applyGesture({ tool: 'stirbar', ...onWall(g.wall, g.x, g.y, g.layer, undefined, undefined, 'stroke'), layer: g.layer, amount: g.amount, id: g.id }, handAt(message));
          break;
        }
        // A remote on Draw asking for the wall (lib/padPicture.ts).
        case 'pad-picture':
          padPictureRef.current?.want(message.width);
          break;
        case 'tilt': {
          const g = parseRemoteGesture(message);
          if (!g || g.type !== 'tilt') break;
          wallRef.current?.setExternalTilt(g.x, g.y);
          break;
        }
        case 'link': {
          const t = tempoRef.current;
          if (!t) break;
          const edge = t.linkReading(performance.now(), message);
          const seq = sequencerRef.current;
          // A Sequence played, stopped or switched by hand since Link paused
          // it is the operator's again: Live's next play must not start it.
          if (linkPausedRef.current && (seq.status.running || seq.status.sequenceId !== linkPausedIdRef.current)) linkPausedRef.current = false;
          if (edge && t.linkTransport) {
            if (edge === 'stop' && seq.status.running) { linkPausedRef.current = true; linkPausedIdRef.current = seq.status.sequenceId; seq.pause(); }
            else if (edge === 'start' && linkPausedRef.current) { linkPausedRef.current = false; seq.play(); }
          }
          if (edge === 'stop' && !t.linkTransport) linkPausedRef.current = false;
          // The operator wanted Link on and the server says it is off: a server
          // just started (the Mac app relaunches it) or this page just
          // connected. Asked again at most every two seconds, so a server that
          // will not switch it on is not asked twenty times a second.
          const at = performance.now();
          // Below Pro (`locked`) every ten seconds, so a key filed later still opens it.
          if (t.linkWanted && !message.on && at - linkAskedRef.current > (message.locked ? 10000 : 2000)) {
            linkAskedRef.current = at;
            remoteLinkRef.current?.({ type: 'link-enable', on: true });
          }
          break;
        }
        case 'osc-out':
          oscOutHearRef.current?.(message);
          break;
        case 'lights-out':
          hearLightsOut(message);
          break;
        case 'daw':
          if (!canUseHomeFeature()) {
            setDawStatus({ on: false, locked: true });
            break;
          }
          setDawStatus({
            on: message.on,
            locked: message.locked,
            instance: message.instance,
            host: message.host,
            sampleRate: message.sampleRate,
            latency: message.latency,
            error: message.error,
            instances: message.instances,
          });
          if (message.on) {
            remoteLinkRef.current?.({ type: 'daw-names', names: midiRef?.current?.dawNames ?? Array(32).fill('') });
          }
          break;
        case 'daw-slot':
          if (canUseHomeFeature()) midiRef?.current?.onDawSlot(message.slot, message.value);
          break;
        case 'daw-transport':
          if (canUseHomeFeature()) tempoRef.current?.dawReading(performance.now(), message);
          break;
        /*
          Not this display's, and each for its own reason. Naming them is the
          point: without these four the switch below cannot ask the compiler
          for the rest, and "no case" reads the same whether it was decided
          or forgotten.

          `hello` goes the other way — `useRemoteLink` sends it on connect.
          `denied` is taken by that hook too, before `onMessage` ever runs,
          and so is `request-state`, which the hook answers for this role.
          `lights` and `state` this display *sends*: the first a few lines
          down from here, the second from the hook.
          `cast` is the mirror's, and `CastDisplay` has it.
          `tv-code` and `tv-key` are a pairing TV's (TvDisplay); `tv-allow`,
          `tv-refuse` and `tv-forget` this display sends (PLAN 12-tv-2).
          `resync` is a phone's to the relay, which answers it from its own
          copy of this display's state and never passes it on (PLAN 46p).
          `clock-ping` and `clock-pong` are the relay clock's own exchange,
          answered by the relay and read inside useRemoteLink before this
          handler sees anything (PLAN 54i-2b).
        */
        case 'hello':
        case 'denied':
        case 'request-state':
        case 'link-enable':
        case 'osc-out-enable':
        case 'lights-out-config':
        case 'lights-out-locate':
        case 'daw-names':
        case 'daw-follow':
        case 'beat':
        case 'hand-moved':
        case 'state':
        case 'lights':
        case 'cast':
        case 'picture':
        case 'assistant-mode':
        case 'assistant-reply':
        case 'assistant-undo':
        case 'assistant-answer':
        case 'tv-code':
        case 'tv-key':
        case 'tv-allow':
        case 'tv-refuse':
        case 'tv-forget':
        case 'resync':
        case 'displays':
        case 'clock-ping':
        case 'clock-pong':
        // The relay's own talk about guests: read by useRemoteLink (lib/guests.ts).
        case 'guests':
        case 'guests-set':
        case 'guest-plate':
        case 'guest-you':
          break;
        default: unhandled('a message from the phone', message);
      }
    },
  });
  const { notifyStateChanged } = remoteLink;
  // Keep the hand-moved door pointed at this link; send only while reporting settings.
  const reportingRef = useRef(false);
  reportingRef.current = remoteLink.status === 'connected' && fullListening;
  useEffect(() => {
    setHandMovedDoor({
      isReporting: () => reportingRef.current,
      send: (m) => remoteLinkRef.current?.(m),
      stripWaiting: stripHandWaiting,
    });
    return () => setHandMovedDoor(null);
  }, [stripHandWaiting]);
  useEffect(() => {
    if (!fullListening || remoteLink.status !== 'connected') cancelPendingHandMoved();
  }, [fullListening, remoteLink.status]);
  useEffect(() => {
    if (remoteLink.status !== 'connected' || peerPhones === 0) {
      liftRemotePads();
    }
  }, [remoteLink.status, peerPhones, liftRemotePads]);
  useEffect(() => liftRemotePads, [liftRemotePads]);
  // Let the floating gadget card match the phone layout's 44 px targets without growing App.tsx.
  useEffect(() => { setDevicesTouch(phone); }, [phone]);
  useEffect(() => {
    if (remoteLink.status !== 'connected') {
      setPeerPhones(0);
      setAssistantCount(0);
      gadgetsInRef.current = 0;
      setAddonsLink(null);
      gadgets.end();
      putDevices(null);
      snapshotBuilderRef.current?.reset();
    } else setAddonsLink((m) => remoteLinkRef.current?.(m));
  }, [remoteLink.status]);
  useEffect(() => {
    if (!peerListening) snapshotBuilderRef.current?.reset();
  }, [peerListening]);
  // The Ready list is worked out for a remote only while one is there to read it (readyReport.ts, PLAN 54r-6a).
  useEffect(() => {
    wantReady(fullListening);
    return () => wantReady(false);
  }, [fullListening]);
  useEffect(() => {
    if (!fullListening) return;
    return subscribeRemoteStores(() => notifyStateChanged(!snapshotBuilderRef.current?.hasSent()));
  }, [fullListening, notifyStateChanged]);
  useEffect(() => {
    if (fullListening) notifyStateChanged(!snapshotBuilderRef.current?.hasSent());
  });
  useEffect(() => {
    if (peerListening && !fullListening) notifyStateChanged(!snapshotBuilderRef.current?.hasSent());
  }, [peerListening, fullListening, activePresetId, allPresets, notifyStateChanged]);
  usePublishAccountShow(!phone && remoteLink.status === 'connected', pinnedLookName);

  runActionRef.current = runAction;
  remoteLinkRef.current = remoteLink.send;

  // The wall for a remote's Draw: one sender while the link is up, fed by the frame task.
  const remoteSend = remoteLink.send;
  useEffect(() => {
    const sender = new PadPictureSender(remoteSend);
    padPictureRef.current = sender;
    setPadPictureSender(sender);
    return () => { if (padPictureRef.current === sender) padPictureRef.current = null; setPadPictureSender(null); };
  }, [remoteSend]);
  // And the TVs': one sender while the link is up, fed by the same frame task.
  // Home or Pro is asked at each TV's join, not here, so a licence that lands
  // after the page opened lets the next TV in without a reload.
  useEffect(() => {
    const sender = new TvFeedSender(remoteSend, canUseHomeFeature);
    sender.onCount = setTvCount;
    tvFeedRef.current = sender;
    setTvFeedSender(sender);
    return () => {
      sender.close();
      if (tvFeedRef.current === sender) tvFeedRef.current = null;
      setTvFeedSender(null);
      setTvCount(0);
    };
  }, [remoteSend]);
  // The desk's Link switch goes to the show server over this link.
  useEffect(() => {
    const t = tempoRef.current;
    if (!t) return;
    t.onLinkSwitch = (on) => remoteSend({ type: 'link-enable', on });
    return () => { t.onLinkSwitch = null; };
  }, [tempoRef, remoteSend]);
  const sendDawNames = useCallback((names: string[]) => {
    remoteSend({ type: 'daw-names', names });
  }, [remoteSend]);
  // The DAW bridge's slot names go back to the show server whenever a connection comes up.
  useEffect(() => {
    if (remoteLink.status !== 'connected' || peerPhones === 0) {
      liftRemotePads();
    }
  }, [remoteLink.status, peerPhones, liftRemotePads]);
  useEffect(() => liftRemotePads, [liftRemotePads]);
  useEffect(() => {
    if (remoteLink.status !== 'connected') {
      setDawFollowDoor(null);
      setDawStatus({ on: false });
      return;
    }
    setDawFollowDoor((instance) => remoteSend({ type: 'daw-follow', instance }));
    if (midiRef?.current) {
      remoteSend({ type: 'daw-names', names: midiRef.current.dawNames });
    }
    return () => {
      setDawFollowDoor(null);
      setDawStatus({ on: false });
    };
  }, [remoteLink.status, remoteSend, midiRef]);

  // What the cast menu and the pairing card hold: the TVs watching, asking
  // and paired, and the laptop's three answers to them.
  const tv = useMemo(() => tvAtHome(tvCount, tvPairing, remoteSend), [tvCount, tvPairing, remoteSend]);

  return {
    remoteLink,
    tv,
    dawStatus,
    sendDawNames,
  };
}
