import type { ComponentType, PointerEvent as ReactPointerEvent } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ListMusic, Play, Pause, Shuffle, Droplets, Eraser, Waves, Microscope, Monitor, MonitorOff, Grid3x3, Hand, Compass, Clapperboard, SkipBack, SkipForward, Square, Maximize2, PenTool, ChevronLeft, ChevronRight } from 'lucide-react';
import { PRESETS } from '../presets';
import { PALETTE } from '../constants';
import { DEFAULT_LIQUID_TYPES } from '../types';
import { bottleSwatch, isClearLiquid } from '../lib/liquidColour';
import { useRemoteLink } from '../hooks/useRemoteLink';
import { Segmented, LIT, LIVE } from './ui';
import { ToolGlyph } from './ui/ToolGlyph';
import { ROCK_STYLE_OPTIONS, type RockStyle } from '../lib/rockStyles';
import { DROP_MOVES, DROP_MOVE_IDS, type DropMoveId } from '../lib/dropMoves';
import { SPIN_AUTO_NAMES } from '../lib/turntable';
import { LensCap, SlideMount, TapeReels, presetSwatch } from './ui/Playful';
import { foldRemoteState, type HeldRemoteState, type RemoteAction, type RemoteState } from '../lib/remoteProtocol';
import { PAD_PICTURE_RENEW_MS, type PadPictureMessage } from '../lib/padPicture';
import type { PlateScale, VisualizerSettings } from '../types';
import { plateScaleOf, scaleZoomOf, withPlateScale, withScaleZoom } from '../lib/plateScale';
import { useWakeLock } from '../hooks/useWakeLock';
import { MixerPanel } from './MixerPanel';
import { LiveRemoteChip } from './LiveRemoteChip';
import { standbyOffer } from './StandbyPill';
import { NdiRemoteRow } from './NdiRemoteRow';
import { GuestsKill, GuestsRemoteCard } from './GuestsControls';
import { useGuests } from '../lib/guests';
import { RemotePourText } from './RemotePourText';
import { PhoneInkTitle } from './phone/PhoneInkTitle';
import { PhoneCutGels } from './phone/PhoneCutGels';
import { PhoneKaleidoscope } from './phone/PhoneKaleidoscope';
import { PhoneLookBuild } from './phone/PhoneLookBuild';
import { PhoneSlitScan } from './phone/PhoneSlitScan';
import { PhoneVideoLoop } from './phone/PhoneVideoLoop';
import { PhoneVideoSignal } from './phone/PhoneVideoSignal';
import { PhonePads } from './phone/PhonePads';
import type { PadDoor } from '../lib/padDoor';
import { Slider } from './RemoteSlider';
import { isPhoneApp, relayFromUrl } from '../lib/appLink';
import { AppModeBar, LaptopLinkForm } from './LaptopLink';
import { DrawScreen, DRAW_AMOUNT_MAX, DRAW_AMOUNT_MIN } from './DrawScreen';
import { REMOTE_TOOLS, padToolPrompt, toolGlyphId, type PadTool } from './remoteTools';
import { RemoteSongs } from './RemoteSongs';
import { RemoteReady } from './RemoteReady';
import { AppToast } from './ui/AppToast';
import { RemoteLightsCard } from './ui/RemoteLightsCard';
import type { LightsOutState } from '../app/lightsNow';
import { REMOTE_SECTIONS, RemoteLinkBanner, RemoteNav, RemotePlateLost, RemoteSectionJumper, type RemoteSectionId, type RemoteView } from './RemoteChrome';
import { VORTEX_ON_HOLD } from '../lib/vortexHold';
import { isClassicLensType, isPrismLensType } from '../lib/lensUi';
import { lensDialsActive, lensPrismActive } from '../lib/lensFile';
import { LensTypeSelect } from './LensTypeSelect';
import { at } from '../lib/basePath';

/**
 * The phone and the tablet. A control surface for a show running on the
 * laptop — deliberately not a second copy of the settings panel.
 *
 * On a phone it is one column: transport, the dials that change the mood
 * most, the projectionist's pad, the sequencer, presets. On an iPad it is two:
 * the pad fills the left half as a plate you work with your fingers or a pen
 * (pressure sets how much dye, tilt sets which way the air blows), and the
 * dials and presets sit on the right.
 *
 * Both open on Draw (DrawScreen.tsx, PLAN §8-draw): the pad as the whole
 * screen, which is what most hands pick a phone up to do. This page is its
 * Controls.
 */

function ActionButton({ label, icon: Icon, onPress, connected, tone = 'default', testId }: {
  label: string;
  icon: ComponentType<{ size?: number }>;
  onPress: () => void;
  connected: boolean;
  tone?: 'default' | 'warn';
  testId?: string;
}) {
  return (
    <button
      onClick={onPress}
      disabled={!connected}
      data-testid={testId}
      className={`flex flex-1 flex-col items-center gap-1.5 rounded-2xl border py-4 transition-colors active:scale-95 disabled:opacity-65 ${
        tone === 'warn'
          ? 'border-red-400/25 bg-red-500/10 text-red-200 active:bg-red-500/20'
          : 'border-white/10 bg-white/5 text-text active:bg-white/15'
      }`}
    >
      <Icon size={20} />
      <span className="text-[12px] font-bold uppercase tracking-widest">{label}</span>
    </button>
  );
}

/** How hard a pointer presses, 0..1. Fingers on most screens report 0 or 1: treat them as a mouse. */
function pressureOf(e: ReactPointerEvent): number {
  if (e.pointerType === 'pen') return Math.max(0.05, Math.min(1, e.pressure || 0.5));
  if (e.pointerType === 'touch' && e.pressure > 0 && e.pressure < 1) return Math.max(0.05, e.pressure);  // Sensel, 3D Touch
  return 0.5;
}
/** Which way a pen leans, as a plate direction (y up); zero for anything without tilt. */
function tiltOf(e: ReactPointerEvent): { dx: number; dy: number } | null {
  if (e.pointerType !== 'pen') return null;
  const tx = e.tiltX ?? 0, ty = e.tiltY ?? 0;
  if (Math.abs(tx) < 8 && Math.abs(ty) < 8) return null;
  return { dx: tx / 90, dy: -ty / 90 };
}

/**
 * In the iPhone app with no laptop chosen yet, ask for one first: the app's
 * own origin has no relay behind it, so connecting there would only spin on
 * "Finding laptop" (`lib/appLink.ts`).
 */
export default function RemoteRoot() {
  const inApp = isPhoneApp();
  if (inApp && !relayFromUrl()) return <LaptopLinkForm />;
  return <RemoteControl inApp={inApp} />;
}

/** Which screen this device opens on (Draw or Controls), kept on the device. */
const REMOTE_VIEW_KEY = 'chromaglass-remote-view';

/**
 * What a phone says while the show server is refusing it: three wrong keys from
 * its address, or more than thirty a minute from everyone (PLAN 14m), so not
 * "from this phone", which may have typed none. The link tries again by itself
 * when the lock is over, so the words say to wait rather than to reload.
 */
const LOCKED_WORDS = 'The show is refusing new phones after too many wrong keys: trying again in a few minutes';

function RemoteControl({ inApp }: { inApp: boolean }) {
  const [state, setState] = useState<RemoteState | null>(null);
  /**
   * While a finger is on a slider, the phone trusts its own value: state
   * snapshots keep arriving from the laptop, and letting them win would make
   * the thumb jump backwards mid-drag.
   */
  const draggingRef = useRef<Set<keyof VisualizerSettings>>(new Set());
  const [localValues, setLocalValues] = useState<Partial<VisualizerSettings>>({});

  /*
    The state this phone holds and the version it is at, kept in a ref and
    folded here, outside React, rather than inside a `setState` updater. An
    updater must be pure: React calls it twice under StrictMode (main.tsx) and
    may replay it in production, and the first version of 46p wrote the
    version from inside one. The first call moved the version on, the second
    then saw a delta whose base no longer matched and kept the old state, so
    the phone dropped the delta while recording it as applied, and the fields
    it carried stayed stale until they next changed (the 12-06 review of
    #1205). Folding once per message and handing React only the result has no
    such second run. `awaitingFull` is set when a delta does not fit what the
    phone holds; it asks the relay once for a whole snapshot and lays no more
    deltas until one comes.
  */
  const heldRef = useRef<HeldRemoteState>({ state: null, v: null, awaitingFull: false });
  /** Draw's painter for the wall's picture, when Draw is up: handed each one without a render here. */
  const pictureSink = useRef<((m: PadPictureMessage) => void) | null>(null);
  /**
   * Whether the show itself is still talking: true from each state it sends,
   * false once its last page has gone (`displays` count 0) or this phone's own
   * link has dropped. The last `state` is kept on purpose so a slider does not
   * jump across a brief reload or drop, while `connected` folds this in so the
   * header, controls, wake lock and live status cards all agree the show is away
   * (PLAN 54r-6a, 54r-6h).
   */
  const [showTalking, setShowTalking] = useState(false);
  const [lightsOut, setLightsOut] = useState<LightsOutState | null>(null);
  const { status, send, retry } = useRemoteLink({
    role: 'controller',
    onMessage: (message) => {
      if (message.type === 'picture') { pictureSink.current?.(message); return; }
      if (message.type === 'lights-out') { setLightsOut(message); return; }
      if (message.type === 'displays') {
        if (message.count === 0) {
          heldRef.current = { state: heldRef.current.state, v: null, awaitingFull: false };
          setShowTalking(false);
        }
        return;
      }
      if (message.type !== 'state') return;
      // A delta from a version this phone is not at cannot be laid on what
      // is held: the fold asks once for a whole one, and the next full
      // snapshot, asked for or not, puts the phone back in step.
      const folded = foldRemoteState(heldRef.current, message);
      heldRef.current = folded.held;
      if (folded.resync) send({ type: 'resync' });
      if (!folded.applied) return;
      const isFull = message.base === undefined;
      setState(folded.held.state);
      setShowTalking(true);
      // Only clear non-dragged overrides for keys this state update actually covers:
      // an unrelated delta (e.g. tempo or blackout) must not snap back a recently
      // released slider before the laptop's echo arrives. A key the laptop never
      // echoes (it clamped or refused the value) is let go by `releaseLater`.
      const patchedSettings = isFull ? null : message.state.settings;
      setLocalValues((prev) => {
        const next: Partial<VisualizerSettings> = {};
        for (const key of Object.keys(prev) as (keyof VisualizerSettings)[]) {
          if (draggingRef.current.has(key) || (!isFull && !(patchedSettings && key in patchedSettings))) {
            (next as Record<string, unknown>)[key] = prev[key];
          }
        }
        return next;
      });
    },
  });
  useEffect(() => {
    if (status === 'connected') return;
    heldRef.current = { state: heldRef.current.state, v: null, awaitingFull: false };
    setShowTalking(false);
    setLightsOut(null);
  }, [status]);

  const settings = state?.settings;
  const guestsOpen = useGuests()?.open === true;
  /*
    Ben-Day Dots is shown while the plate prints (the Roy look), and kept
    through a thumb taking it to 0, which would otherwise lose the slider it
    was on (the look then matches no preset, so its id reads null). Another
    look picked puts it away, so it stays the one look's control.
  */
  const printed = useRef(false);
  const printedOn = useRef<string | null>(null);
  {
    const pid = state?.activePresetId ?? null;
    if ((settings?.benDay ?? 0) > 0.001) { printed.current = true; if (pid) printedOn.current = pid; }
    else if (pid && pid !== printedOn.current) printed.current = false;
  }
  const value = useCallback(
    <K extends keyof VisualizerSettings>(key: K): VisualizerSettings[K] | undefined =>
      (localValues[key] ?? settings?.[key]) as VisualizerSettings[K] | undefined,
    [localValues, settings],
  );

  const patch = useCallback(
    (partial: Partial<VisualizerSettings>) => send({ type: 'patch', settings: partial }),
    [send],
  );
  // A dragged slider fires many times a frame; the laptop needs about twenty
  // a second, and always the last one.
  const throttleRef = useRef<{ timer: ReturnType<typeof setTimeout> | null; pending: Partial<VisualizerSettings> }>({ timer: null, pending: {} });
  const patchThrottled = useCallback((partial: Partial<VisualizerSettings>) => {
    const t = throttleRef.current;
    t.pending = { ...t.pending, ...partial };
    if (t.timer) return;
    t.timer = setTimeout(() => {
      t.timer = null;
      const p = t.pending;
      t.pending = {};
      patch(p);
    }, 50);
  }, [patch]);
  /*
    A released slider keeps showing the phone's own value until the laptop's
    state carries that key, so the thumb does not jump back before the echo
    arrives. Before 46p every state message was a whole snapshot and cleared
    it; with deltas only one that carries the key does, and if the laptop
    clamps or refuses the value no delta ever will, so the phone would show
    its own number until the next whole snapshot (the 12-06 review of #1205).
    So a released key is let go a second after the finger lifts, if no finger
    is back on it. A second is several of the laptop's 80 ms snapshots and a
    slow Wi-Fi round trip: an echo that is coming has come, and one that has
    not is not coming.
  */
  const releaseTimers = useRef<Map<keyof VisualizerSettings, ReturnType<typeof setTimeout>>>(new Map());
  const releaseLater = useCallback((keys: Iterable<keyof VisualizerSettings>) => {
    for (const key of keys) {
      const timers = releaseTimers.current;
      const old = timers.get(key);
      if (old) clearTimeout(old);
      timers.set(key, setTimeout(() => {
        timers.delete(key);
        if (draggingRef.current.has(key)) return;
        setLocalValues((prev) => {
          if (!(key in prev)) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }, 1000));
    }
  }, []);
  useEffect(() => () => { for (const t of releaseTimers.current.values()) clearTimeout(t); }, []);
  const onSliderDrag = useCallback((field: keyof VisualizerSettings, dragging: boolean) => {
    if (dragging) draggingRef.current.add(field);
    else { draggingRef.current.delete(field); releaseLater([field]); }
  }, [releaseLater]);
  const onSliderChange = useCallback((field: keyof VisualizerSettings, v: number) => {
    setLocalValues((prev) => ({ ...prev, [field]: v }));
    patchThrottled({ [field]: v } as Partial<VisualizerSettings>);
  }, [patchThrottled]);

  /*
    The mixer's own sliders and arrows go through here rather than straight
    to the patch: MixerPanel's sliders are controlled and have no drag
    callback, so without this the laptop's next snapshot would pull a thumb
    back mid-drag, and two taps on an arrow inside one round trip would both
    work from the same old order and send the same string, losing the second.
    So each change is held locally, and trusted over the laptop's snapshots,
    until a moment after the last one, the same way `onSliderDrag` holds a
    slider while a finger is on it.
  */
  const mixerHoldRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mixerHeldRef = useRef<Set<keyof VisualizerSettings>>(new Set());
  const onMixerSetting = useCallback((partial: Partial<VisualizerSettings>) => {
    const keys = Object.keys(partial) as (keyof VisualizerSettings)[];
    for (const k of keys) { draggingRef.current.add(k); mixerHeldRef.current.add(k); }
    setLocalValues((prev) => ({ ...prev, ...partial }));
    patchThrottled(partial);
    if (mixerHoldRef.current) clearTimeout(mixerHoldRef.current);
    mixerHoldRef.current = setTimeout(() => {
      mixerHoldRef.current = null;
      for (const k of mixerHeldRef.current) draggingRef.current.delete(k);
      releaseLater(mixerHeldRef.current);
      mixerHeldRef.current.clear();
    }, 400);
  }, [patchThrottled, releaseLater]);
  useEffect(() => () => { if (mixerHoldRef.current) clearTimeout(mixerHoldRef.current); }, []);

  const [localUndo, setLocalUndo] = useState<{ id: number; title: string } | null>(null);
  const prevServerUndoRef = useRef<RemoteState['undo']>(null);
  useEffect(() => {
    const srv = state?.undo ?? null;
    if (srv) setLocalUndo(null);
    else if (prevServerUndoRef.current && !srv) setLocalUndo(null);
    prevServerUndoRef.current = srv;
  }, [state?.undo]);
  useEffect(() => {
    if (!localUndo) return;
    const t = setTimeout(() => setLocalUndo(null), 8000);
    return () => clearTimeout(t);
  }, [localUndo]);

  const action = useCallback((a: RemoteAction) => {
    send({ type: 'action', action: a });
    if (a === 'lucky' || a === 'drain' || a === 'clear') {
      const title = a === 'lucky' ? 'Look randomised' : a === 'drain' ? 'Plate drained' : 'Plate cleared';
      setLocalUndo({ id: Date.now(), title });
    } else if (a === 'undo-reset') {
      setLocalUndo(null);
    }
  }, [send]);
  const activeUndo = state?.undo ?? localUndo;
  const undoToast = activeUndo
    ? { id: activeUndo.id, title: activeUndo.title, actionLabel: 'Undo', durationMs: 8000 }
    : null;

  // The laptop's own preset list when it sends one (the user's files included); the built-ins until then.
  const presetGroups = useMemo(() => {
    const list = state?.presets ?? PRESETS.map(p => ({ id: p.id, name: p.name, macro: !!p.settings.macroMode, user: false }));
    return [
      { label: 'Light show', presets: list.filter(p => !p.macro && !p.user) },
      { label: 'Closeup', presets: list.filter(p => p.macro && !p.user) },
      { label: 'Yours', presets: list.filter(p => p.user) },
    ].filter(g => g.presets.length > 0);
  }, [state?.presets]);

  const connected = status === 'connected' && state !== null && showTalking;
  const liveBar = connected && !!(state?.live || standbyOffer(state));
  const remotePadDoor = useMemo<PadDoor>(() => ({
    hit: (key, target, squeeze, at) => send({ type: 'pad-hold', do: 'hit', key, target, squeeze }, at),
    press: (key, squeeze) => send({ type: 'pad-hold', do: 'press', key, squeeze }),
    lift: (key) => send({ type: 'pad-hold', do: 'lift', key }),
    pick: (target) => send({ type: 'pad-hold', do: 'pick', target }),
  }), [send]);
  const sliderProps = { onDrag: onSliderDrag, onChange: onSliderChange };

  // ── Keep the screen on while linked ──────────────────────────────
  // A tablet that sleeps mid-song is a dark pad.
  useWakeLock(connected);

  // ── The projectionist's pad ──────────────────────────────────────
  // A finger on the pad is a finger on the plate: dragging blows air along
  // its path, a tap drops dye. Several fingers are several hands. A pen
  // presses (more dye) and leans (which way the air goes). Each device holds
  // one layer, so two tablets are two projectionists on two plates.
  const [padLayer, setPadLayer] = useState(0);
  // Drop first, as Draw shows it: the first thing a hand does on a pad it has just picked up is put colour down.
  const [padTool, setPadTool] = useState<PadTool>('drop');
  const [padColor, setPadColor] = useState<string | null>(null);
  const [padLiquid, setPadLiquid] = useState<string>('water');
  /*
    Which screen: Draw, the default, or these Controls. Remembered on the
    device, so the tablet someone set up as the Gig remote (transport, cues,
    mixer) opens as that again after a reload or a lost link (S15), rather
    than on a pad they then have to leave mid-song.
  */
  const [view, setView] = useState<'draw' | 'controls' | 'songs'>(() => {
    try { const v = localStorage.getItem(REMOTE_VIEW_KEY); return v === 'controls' || v === 'songs' ? v : 'draw'; } catch { return 'draw'; }
  });
  useEffect(() => { try { localStorage.setItem(REMOTE_VIEW_KEY, view); } catch { /* private mode */ } }, [view]);
  const [activeSection, setActiveSection] = useState<RemoteSectionId>('looks');
  const headerRef = useRef<HTMLElement>(null);
  const sectionRefs = useRef<Record<RemoteSectionId, HTMLElement | null>>({
    looks: null,
    sound: null,
    motion: null,
    mix: null,
    more: null,
  });
  const jumpTo = useCallback((id: RemoteSectionId) => {
    setActiveSection(id);
    const el = sectionRefs.current[id];
    if (!el) return;
    const headerH = headerRef.current?.getBoundingClientRect().height ?? 0;
    const stickyParent = el.closest('section');
    const isSticky = stickyParent && getComputedStyle(stickyParent).position === 'sticky';
    if (isSticky && window.scrollY > headerH) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const top = window.scrollY + el.getBoundingClientRect().top - headerH - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
  }, []);
  useEffect(() => {
    if (view !== 'controls') return;
    const onScroll = () => {
      const headerH = headerRef.current?.getBoundingClientRect().height ?? 0;
      const cutoff = headerH + 40;
      let current: RemoteSectionId = 'looks';
      for (const { id } of REMOTE_SECTIONS) {
        const el = sectionRefs.current[id];
        if (!el) continue;
        if (el.getBoundingClientRect().top <= cutoff) current = id;
      }
      setActiveSection(prev => (prev === current ? prev : current));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [view]);
  /*
    Draw's Amount, a multiple of how much a touch lays (1× is today's). The
    display reads a pad's amount as 0.05–1 with 0.5 for a finger, and doubles
    it (performGesture's `amt`), so 0.1×–2× is that whole range for a finger
    and nothing past it: above 2× a finger would only be clamped.
  */
  const [padAmount, setPadAmount] = useState(1);
  const wallRef = useRef<HTMLDivElement>(null);
  const [penSeen, setPenSeen] = useState(false);
  const padRef = useRef<HTMLDivElement>(null);
  const padLastSend = useRef(new Map<number, number>());
  const padTouches = useRef(new Map<number, { x: number; y: number }>());
  /** Where each Rings finger landed: the ring fires from there as it lifts (onPadUp). */
  const ringFrom = useRef(new Map<number, { x: number; y: number }>());
  const [padTouchCount, setPadTouchCount] = useState(0);
  /** Each held press's last pressure, so a finger held still can keep pressing. */
  const padPressAmount = useRef(new Map<number, number>());
  /*
    The wall under the pad (PLAN 8-draw-a, lib/padPicture.ts): while Draw is
    up, linked and on screen, ask the laptop for its picture every second, as
    wide as the frame it fills. A phone that locks or leaves Draw just stops
    asking, and the laptop stops sending three seconds later.
  */
  useEffect(() => {
    if (view !== 'draw' || !connected) return;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      const w = wallRef.current?.getBoundingClientRect().width ?? 0;
      send({ type: 'pad-picture', width: Math.round(w) });
    };
    ask();
    const timer = setInterval(ask, PAD_PICTURE_RENEW_MS);
    document.addEventListener('visibilitychange', ask);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', ask); };
  }, [view, connected, send]);
  const padPoint = (e: ReactPointerEvent) => {
    // Draw maps a touch into the wall's box; Controls' pad is the wall stretched to the pad.
    // Either way the point is the wall's (`wall: true` on the message), which the laptop maps onto the plate.
    const r = (wallRef.current ?? padRef.current)!.getBoundingClientRect();
    // Normalised, y up — the plate's own coordinates.
    return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)) };
  };
  const padSend = (kind: PadTool, e: ReactPointerEvent, p: { x: number; y: number },
                   from?: { x: number; y: number }) => {
    const amount = Math.max(0.05, Math.min(1, pressureOf(e) * padAmount));
    // Pass the event's own timeStamp so a phone slow to run its handler does not add that wait to the light (PLAN 54i-2g).
    const at = e.timeStamp;
    if (kind === 'rings') { if (!from) ringFrom.current.set(e.pointerId, p); return; }
    if (kind === 'drop' || kind === 'spray' || kind === 'splatter') {
      send({ type: kind, x: p.x, y: p.y, wall: true, layer: padLayer, amount, color: padColor ?? undefined }, at);
    } else if (kind === 'pour') {
      send({ type: 'pour', x: p.x, y: p.y, wall: true, layer: padLayer, amount, ...(from ? { dx: p.x - from.x, dy: p.y - from.y } : {}), color: padColor ?? undefined }, at);
    } else if (kind === 'streak') {
      if (!from) return;
      const dx = p.x - from.x, dy = p.y - from.y;
      if (dx === 0 && dy === 0) return;
      send({ type: 'streak', x: p.x, y: p.y, wall: true, layer: padLayer, amount, dx, dy, color: padColor ?? undefined }, at);
    } else if (kind === 'press' || kind === 'magnet') {
      padPressAmount.current.set(e.pointerId, amount);
      send({ type: kind, x: p.x, y: p.y, wall: true, layer: padLayer, amount }, at);
    } else if (kind === 'spin' || kind === 'stirbar') {
      // A finger on the dish (PLAN §22), or a stir bar under it (PLAN 47f): held still keeps sending.
      padPressAmount.current.set(e.pointerId, amount);
      send({ type: kind, x: p.x, y: p.y, wall: true, layer: padLayer, amount, id: e.pointerId }, at);
    } else if (kind === 'finger') {
      if (!from) return;
      const dx = p.x - from.x, dy = p.y - from.y;
      if (dx === 0 && dy === 0) return;
      send({ type: 'finger', x: p.x, y: p.y, wall: true, layer: padLayer, amount, dx, dy }, at);
    } else {
      const t = tiltOf(e);
      padPressAmount.current.set(e.pointerId, amount);
      send({ type: 'blow', x: p.x, y: p.y, wall: true, layer: padLayer, amount, ...(t ?? {}) }, at);
    }
  };
  const onPadDown = (e: ReactPointerEvent) => {
    if (!connected) return;
    e.preventDefault();
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    if (e.pointerType === 'pen' && !penSeen) setPenSeen(true);
    const p = padPoint(e);
    padTouches.current.set(e.pointerId, p);
    setPadTouchCount(padTouches.current.size);
    // A pen's barrel button blows even in drop mode; a second button drops in blow mode.
    const tool = e.button === 5 || e.buttons === 32 ? 'blow' : e.button === 2 ? 'drop' : padTool;
    padSend(tool, e, p);
    padLastSend.current.set(e.pointerId, performance.now());
  };
  const onPadMove = (e: ReactPointerEvent) => {
    if (!connected || !padTouches.current.has(e.pointerId)) return;
    const p = padPoint(e);
    const from = padTouches.current.get(e.pointerId);
    padTouches.current.set(e.pointerId, p);
    const now = performance.now();
    if (now - (padLastSend.current.get(e.pointerId) ?? 0) < (padTool === 'press' || padTool === 'spin' || padTool === 'stirbar' || padTool === 'magnet' ? 16 : 33)) return;   // 30 Hz along a drag, 60 for a held press, magnet, turn or stir bar
    padLastSend.current.set(e.pointerId, now);
    padSend(e.buttons === 32 ? 'blow' : padTool, e, p, from);
  };
  const onPadUp = (e: ReactPointerEvent) => {
    /*
      A Rings finger fires as it lifts (PLAN 56-1a): from where it landed,
      along the flick to where it lifted, or with no way of its own (a tap,
      a flick under a fiftieth of the pad) in toward the middle, which the
      display picks (aimInward). Its pressure is the ring's Amount. A touch
      the browser takes back (pointercancel: a scroll, a system gesture) fires
      nothing.
    */
    const from = ringFrom.current.get(e.pointerId), to = padTouches.current.get(e.pointerId);
    ringFrom.current.delete(e.pointerId);
    if (from && to && connected && e.type !== 'pointercancel') {
      const dx = to.x - from.x, dy = to.y - from.y, flick = Math.hypot(dx, dy) > 0.02;
      send({ type: 'rings', x: from.x, y: from.y, wall: true, layer: padLayer, amount: Math.max(0.05, Math.min(1, pressureOf(e) * padAmount)), ...(flick ? { dx, dy } : {}) }, e.timeStamp);
    }
    padTouches.current.delete(e.pointerId);
    padLastSend.current.delete(e.pointerId);
    padPressAmount.current.delete(e.pointerId);
    setPadTouchCount(padTouches.current.size);
  };
  /*
    A press held still keeps pressing. The pad sends on pointer down and on
    moves, and a finger held still on a tablet moves not at all, so the plate
    heard nothing after the first touch. That was only a press that stopped
    pressing; now that a press lifts into fingers once it has paused for
    150 ms (lib/squish.ts), it was fingers under a finger still down. So
    while a press is held it is sent again every 50 ms, from where it was
    last, at its last pressure.
  */
  useEffect(() => {
    /*
      And a finger held still on the dish keeps holding it (PLAN §22): the
      display lets go of a remote hand a quarter of a second after it last
      heard from it, so a finger that stops would otherwise let the dish
      coast on under it instead of stopping it.
    */
    if ((padTool !== 'press' && padTool !== 'spin' && padTool !== 'stirbar' && padTool !== 'blow' && padTool !== 'magnet') || padTouchCount === 0) return;
    const id = window.setInterval(() => {
      const now = performance.now();
      // Only pointers that pressed: a pen's barrel button or a right-button
      // drop lands in the pad's touches too, and must not start pressing.
      for (const [pid, amount] of padPressAmount.current) {
        const p = padTouches.current.get(pid);
        if (!p || now - (padLastSend.current.get(pid) ?? 0) < 50) continue;
        padLastSend.current.set(pid, now);
        if (padTool === 'spin' || padTool === 'stirbar') send({ type: padTool, x: p.x, y: p.y, wall: true, layer: padLayer, amount, id: pid });
        else send({ type: padTool, x: p.x, y: p.y, wall: true, layer: padLayer, amount });
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [padTool, padTouchCount, padLayer, send]);
  const chooseColor = (hex: string) => { setPadColor(hex); send({ type: 'dye', color: hex }); setPadTool('drop'); };
  /*
    A bottle picked here pours what that bottle holds on the laptop: its own
    colour, or the dye picked for it (lib/liquidColour.ts). The pad's colour
    was kept across bottles, so a drop of Glycerine after a red was picked for
    Water came out red; a bottle picked clears it.
  */
  const chooseLiquid = (id: string) => { setPadLiquid(id); setPadColor(null); send({ type: 'liquid', id }); setPadTool('drop'); };
  const padBottle = DEFAULT_LIQUID_TYPES.find(l => l.id === padLiquid);
  /*
    Into Draw from a tap, which is the one moment a browser lets a page go
    full screen (opening on Draw cannot ask; the fixed layout covers the
    page either way), and out again for Controls.
  */
  /*
    A finger down when the screen changes never sends its pointerup: the pad
    it was on is gone. Left in, a held press kept pressing every 50 ms with
    no end and the count read one touch, so the switch lets go of them all.
  */
  const letGo = () => {
    padTouches.current.clear();
    padPressAmount.current.clear();
    padLastSend.current.clear();
    setPadTouchCount(0);
  };
  const openDraw = async () => {
    letGo();
    setView('draw');
    try {
      const el = document.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> };
      if (el.requestFullscreen && !document.fullscreenElement) await el.requestFullscreen();
    } catch { /* iPhone Safari has no fullscreen; the fixed layout is enough */ }
  };
  const openControls = async () => {
    letGo();
    setView('controls');
    try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* already out */ }
  };
  const openSongs = async () => {
    letGo();
    setView('songs');
    try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* already out */ }
  };
  const selectView = (next: RemoteView) => {
    if (next === 'draw') void openDraw();
    else if (next === 'controls') void openControls();
    else void openSongs();
  };

  // ── Tilt ─────────────────────────────────────────────────────────
  // The phone's orientation rocks the laptop's plate. iOS asks permission
  // from a gesture; everywhere else the sensor just streams.
  const [tiltOn, setTiltOn] = useState(false);
  const tiltLast = useRef(0);
  useEffect(() => {
    if (!tiltOn) return;
    const onOrient = (e: DeviceOrientationEvent) => {
      const now = performance.now();
      if (now - tiltLast.current < 66) return;   // ~15 Hz is plenty for a plate
      tiltLast.current = now;
      const gamma = e.gamma ?? 0;   // left-right, degrees
      const beta = e.beta ?? 0;     // front-back
      send({ type: 'tilt', x: Math.max(-1, Math.min(1, gamma / 30)), y: Math.max(-1, Math.min(1, (beta - 40) / 30)) });
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => {
      window.removeEventListener('deviceorientation', onOrient);
      send({ type: 'tilt', x: 0, y: 0 });
    };
  }, [tiltOn, send]);
  const toggleTilt = async () => {
    if (tiltOn) { setTiltOn(false); return; }
    const req = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
    if (typeof req === 'function') {
      try { if ((await req()) !== 'granted') return; } catch { return; }
    }
    setTiltOn(true);
  };

  const layerCount = Math.max(1, Math.min(5, settings?.layerCount ?? 1));
  /*
    The laptop down to fewer plates than the one this device was on: back to
    the last it has. Clamping only the label showed L1 while every touch went
    on carrying layer 1, which the display drops (no fluid there), so the pad
    drew nothing (`npm run draw`, "back to plate 1").
  */
  useEffect(() => { if (padLayer > layerCount - 1) setPadLayer(layerCount - 1); }, [padLayer, layerCount]);

  /*
    The wall's own 16 : 9 on a phone and on a tablet on its side; 4 : 3 on a tablet upright, where the column is
    tall and narrow. On its side a 4 : 3 pad was 381 px of an 11-inch iPad's 516 px column, so the pad was all
    there was to see of it, and a finger that wanted the tools below painted instead of scrolling.
  */
  const padSurface = (
    <div
      ref={padRef}
      className={`relative w-full select-none rounded-xl border border-dashed aspect-video md:portrait:aspect-[4/3] md:portrait:min-h-[360px] ${connected ? 'border-white/25 bg-black/40' : 'border-white/10 bg-black/20'}`}
      style={{ touchAction: 'none' }}
      onPointerDown={onPadDown}
      onPointerMove={onPadMove}
      onPointerUp={onPadUp}
      onPointerCancel={onPadUp}
      onContextMenu={(e) => e.preventDefault()}
      data-testid="remote-pad"
    >
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-[12px] uppercase tracking-[0.25em] text-dim">
        {padToolPrompt(padTool)}
        {penSeen ? ' · pen: press for more, lean to steer' : ''}
      </span>
      {padTouchCount > 0 && (
        <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-white/10 px-2 py-0.5 text-[12px] text-muted" data-testid="remote-pad-touches">
          {padTouchCount} {padTouchCount === 1 ? 'hand' : 'hands'}
        </span>
      )}
    </div>
  );

  const padControls = (
    <>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {Array.from({ length: layerCount }, (_, i) => (
            <button
              aria-pressed={padLayer === i}
              key={i}
              onClick={() => setPadLayer(i)}
              disabled={!connected}
              className={`h-11 w-11 rounded-full border text-[12px] font-bold disabled:opacity-65 ${padLayer === i ? LIT : 'border-white/10 text-muted'}`}
              title={`This device works plate ${i + 1}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        {/*
          Wrapping: Spin made it five tools and Tilt, wider than a phone's
          row, and the row that did not wrap widened the page past the
          screen, so the transport bar's Blackout could not be tapped
          (`npm run applink`, "linked: ran to the end": 42/43, now 48/48).
        */}
        <div className="flex flex-wrap gap-1.5">
          {REMOTE_TOOLS.map((t) => (
            <button
              aria-pressed={padTool === t.id}
              key={t.id}
              onClick={() => setPadTool(t.id)}
              disabled={!connected}
              className={`flex min-h-11 min-w-11 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12px] font-bold uppercase tracking-widest disabled:opacity-65 ${padTool === t.id ? LIT : 'border-white/10 text-muted'}`}
              data-testid={`remote-tool-${t.id}`}
            >
              <ToolGlyph id={toolGlyphId(t.id)} size={15} />
              {t.label}
            </button>
          ))}
          <button
            aria-pressed={tiltOn}
            onClick={toggleTilt}
            disabled={!connected}
            className={`flex min-h-11 min-w-11 items-center gap-2 rounded-full border px-3.5 py-2 text-[12px] font-bold uppercase tracking-widest disabled:opacity-65 ${tiltOn ? LIT : 'border-white/10 text-text-2'}`}
            title="Tilting the device tilts the plate"
          >
            <Compass size={14} /> {tiltOn ? 'Tilt live' : 'Tilt'}
          </button>
        </div>
      </div>
      {/*
        The bottles. Four of these are not colours: soap, milk, silicone and
        glycerine change what the plate does where they land, and for as long
        as they are there. Without this row the pad could only ever drop dye,
        which meant the most performable gesture in the app — a drop of soap
        on a full plate — was reachable from the laptop and nowhere else.
      */}
      <div className="mt-4" data-testid="remote-liquids">
        <div className="mb-2 text-[12px] font-bold uppercase tracking-widest text-dim">Bottle</div>
        <div className="flex flex-wrap gap-1.5">
          {DEFAULT_LIQUID_TYPES.map((liq) => {
            const on = padLiquid === liq.id;
            return (
              <button
                aria-pressed={on}
                key={liq.id}
                onClick={() => chooseLiquid(liq.id)}
                disabled={!connected}
                className={`flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-2 text-[12px] font-bold uppercase tracking-wider transition-transform active:scale-95 disabled:opacity-65 ${
                  on ? LIT : 'border-white/10 text-muted'
                }`}
                title={liq.description}
              >
                <span className="h-3 w-3 rounded-full border border-white/30" style={bottleSwatch(liq)} />
                {liq.name}
                {/* A dot for the four that do something the dye cannot. */}
                {liq.behaviour && <span className="h-1.5 w-1.5 rounded-full bg-amber-300/80" />}
              </button>
            );
          })}
        </div>
      </div>
      {/* Dye colours: a tap picks the colour this pad drops and the laptop's dropper with it */}
      <div className="mt-4 flex flex-wrap gap-2" data-testid="remote-dyes">
        {/* The bottle as it is, with no dye in it: its own colour, or clear. */}
        {padBottle?.own && (
          <button
            aria-pressed={padColor?.toLowerCase() === padBottle.own.toLowerCase()}
            onClick={() => chooseColor(padBottle.own!)}
            disabled={!connected}
            className={`h-11 w-11 rounded-full border-2 border-dashed transition-transform active:scale-90 disabled:opacity-65 ${padColor?.toLowerCase() === padBottle.own.toLowerCase() ? 'border-white ring-2 ring-white ring-offset-2 ring-offset-black scale-110' : 'border-white/40'}`}
            style={isClearLiquid(padBottle) ? { backgroundColor: 'transparent' } : { backgroundColor: padBottle.own }}
            title={`Natural: ${padBottle.name.toLowerCase()} with no dye`}
            aria-label={`Natural ${padBottle.name}`}
            data-testid="remote-dye-natural"
          />
        )}
        {PALETTE.map((c) => (
          <button
            aria-pressed={padColor?.toLowerCase() === c.hex.toLowerCase() && padColor.toLowerCase() !== padBottle?.own?.toLowerCase()}
            key={c.hex}
            onClick={() => chooseColor(c.hex)}
            disabled={!connected}
            className={`h-11 w-11 rounded-full border-2 transition-transform active:scale-90 disabled:opacity-65 ${padColor?.toLowerCase() === c.hex.toLowerCase() && padColor.toLowerCase() !== padBottle?.own?.toLowerCase() ? 'border-white ring-2 ring-white ring-offset-2 ring-offset-black scale-110' : 'border-white/20'}`}
            style={{ backgroundColor: c.hex }}
            title={c.name}
            aria-label={c.name}
          />
        ))}
      </div>
    </>
  );

  const linkDetail = status === 'denied'
    ? (inApp ? 'Wrong show key: tap Change laptop and enter the key the show server printed' : 'Wrong show key: open the address the show server printed, key included')
    : status === 'locked'
      ? LOCKED_WORDS
      : status === 'connecting'
        ? 'Finding laptop…'
        : 'Waiting for the laptop. Make sure the show is open there and both devices are on the same network.';
  const changeLaptopAction = inApp && !connected ? (
    <a href={at('/?remote=1')} className="inline-flex min-h-11 min-w-11 items-center rounded-full border border-white/20 px-3.5 text-[12px] font-medium text-text" data-testid="app-change-laptop">Change laptop</a>
  ) : null;

  if (view === 'draw') {
    const look = state?.activePresetId ? presetGroups.flatMap(g => g.presets).find(pr => pr.id === state.activePresetId)?.name : null;
    return (
      <DrawScreen
        connected={connected}
        status={status}
        onRetry={retry}
        waiting={linkDetail}
        /*
          In the app the way out of a wrong key or a laptop that is not there
          is Change laptop, which lives in Controls' app bar; a remote that
          opens on Draw would otherwise make the fix two screens away from
          the words that ask for it (`npm run applink`, "wrong key").
        */
        waitingAction={changeLaptopAction}
        state={state}
        lookName={look ?? 'Your look'}
        tool={padTool}
        setTool={setPadTool}
        color={padColor}
        chooseColor={chooseColor}
        liquid={padLiquid}
        chooseLiquid={chooseLiquid}
        layer={Math.min(padLayer, layerCount - 1)}
        setLayer={setPadLayer}
        layerCount={layerCount}
        touchCount={padTouchCount}
        amount={padAmount}
        setAmount={(v) => setPadAmount(Math.max(DRAW_AMOUNT_MIN, Math.min(DRAW_AMOUNT_MAX, v)))}
        wallRef={wallRef}
        pictureSink={pictureSink}
        onPadDown={onPadDown}
        onPadMove={onPadMove}
        onPadUp={onPadUp}
        action={action}
        undoToast={undoToast}
        onUndoToast={() => action('undo-reset')}
        onDraw={openDraw}
        onControls={openControls}
        onSongs={openSongs}
      />
    );
  }

  if (view === 'songs') {
    return (
      <RemoteSongs
        state={state}
        send={send}
        connected={connected}
        status={status}
        onRetry={retry}
        onSelectView={selectView}
        linkDetail={!connected ? linkDetail : null}
        linkAction={changeLaptopAction}
        inApp={inApp}
      />
    );
  }

  return (
    <div
      className="min-h-screen bg-[#0a0a0a] text-white"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: `calc(env(safe-area-inset-bottom) + ${6.5 + (liveBar ? 3.5 : 0) + (guestsOpen ? 3.75 : 0)}rem)`,   // clear of the fixed transport bar, and the live chip and the guests' kill on it
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        touchAction: 'manipulation',
        overscrollBehavior: 'none',
      }}
    >
      {inApp && <AppModeBar />}
      {/* Shared top nav, link banner, and section jumper */}
      <header ref={headerRef} className="sticky top-0 z-20 flex flex-col gap-2 border-b border-white/10 bg-[#0a0a0a]/95 px-4 py-2.5 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <RemoteNav view="controls" onSelect={selectView} compact />
          {connected && state?.trackName && (
            <span className="hidden truncate text-[12px] text-dim md:inline">{state.trackName}</span>
          )}
        </div>
        <RemoteLinkBanner
          connected={connected}
          status={status}
          onRetry={retry}
          detail={!connected ? linkDetail : null}
          action={changeLaptopAction}
        />
        <RemotePlateLost lost={connected ? state?.plateLost : null} />
        <RemoteSectionJumper active={activeSection} onJump={jumpTo} />
      </header>


      <main className="px-5 pt-5 md:grid md:grid-cols-2 md:gap-8 md:px-8" data-testid="remote-main">
        {/*
          Left on a tablet: the pad, kept in view while the right column scrolls. The pad, the tools, the bottles
          and the dyes together are some 1,150 px tall on an iPad and there are 516 to 1,062 between the header and the
          transport bar, so a column that was only pinned kept its lower part behind the bar: at 1366 × 1024
          every bottle and every dye, at 1180 × 820 the tools as well, and no scrolling of the page brought them
          out until the other column had run all the way out, some 10,000 px down. So the column scrolls by itself.
          Its height leaves the header (the 11rem of top-44) and the bar (81 px, plus the 33 px the column sits
          lower before the page has scrolled at all), and its last rows fade, because an iPad shows no scroll bar
          and a list that ends on a clean edge looks finished. A phone on its side is wide enough for the two columns
          and far too short for this (86 px would be left), so it keeps the plain pinned column.
        */}
        <section
          className="md:sticky md:top-44 md:self-start md:[@media(min-height:600px)]:max-h-[calc(100dvh_-_19rem_-_env(safe-area-inset-bottom))] md:[@media(min-height:600px)]:overflow-y-auto md:[@media(min-height:600px)]:overscroll-contain md:[@media(min-height:600px)]:pb-6 md:[@media(min-height:600px)]:[mask-image:linear-gradient(to_bottom,black_calc(100%_-_1.5rem),transparent)]"
          data-testid="remote-pad-column"
        >
          <div className="mb-6 rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="remote-projectionist">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.2em] text-white/70">
                <Hand size={15} /> Projectionist {penSeen && <PenTool size={12} className="text-dim" />}
              </span>
              <button onClick={openDraw} className="flex min-h-11 min-w-11 items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-2 text-[12px] font-bold uppercase tracking-widest text-text-2" title="Draw: the pad as the whole screen" data-testid="remote-pad-fullscreen">
                <Maximize2 size={14} /> Draw
              </button>
            </div>
            {padSurface}
            {padControls}
          </div>
        </section>

        <section data-testid="remote-sliders">
          {/* Looks: presets and optics */}
          <div ref={(el) => { sectionRefs.current.looks = el; }} id="remote-sec-looks" data-testid="remote-sec-looks">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[12px] uppercase tracking-[0.25em] text-dim">Looks — tap to arm, Go sends</h2>
              <div className="flex gap-1.5">
                <button onClick={() => action('preset-prev')} disabled={!connected} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 disabled:opacity-65 active:scale-95" aria-label="Previous look" data-testid="remote-preset-prev"><ChevronLeft size={16} /></button>
                <button onClick={() => action('preset-next')} disabled={!connected} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 disabled:opacity-65 active:scale-95" aria-label="Next look" data-testid="remote-preset-next"><ChevronRight size={16} /></button>
              </div>
            </div>
            {presetGroups.map(({ label, presets }) => (
              <section key={label} className="mb-7" data-testid={`remote-presets-${label.toLowerCase().replace(/\s+/g, '-')}`}>
                <h3 className="mb-3 text-[12px] uppercase tracking-[0.3em] text-dim">{label}</h3>
                <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
                  {presets.map((preset) => {
                    const isActive = state?.activePresetId === preset.id;
                    const isCued = state?.cuedPresetId === preset.id;
                    return (
                      <button
                        aria-pressed={!!isActive}
                        key={preset.id}
                        onClick={() => send({ type: 'cue', presetId: preset.id })}
                        disabled={!connected}
                        className={`flex items-center gap-2.5 rounded-2xl border px-3 py-4 text-left transition-colors active:scale-95 disabled:opacity-65 ${
                          isActive ? LIT
                          : isCued ? 'border-lit bg-elevated'
                          : 'border-white/10 bg-white/5'
                        }`}
                        data-testid={`remote-preset-${preset.id}`}
                      >
                        <SlideMount swatch={presetSwatch(preset.id)} size={24} />
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm font-bold leading-tight ${isActive ? 'text-on-lit' : 'text-text-2'}`}>
                            {preset.name}
                          </span>
                          {(isActive || isCued) && (
                            <span className={`mt-1 block text-[12px] font-bold uppercase tracking-widest ${isActive ? 'text-on-lit' : 'text-violet-300'}`}>
                              {isActive ? 'live' : 'next'}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
            <Slider label="Lamp Ground" field="lampGround" step={0.05} value={value('lampGround') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Two Projectors" field="twoProjectors" step={1} value={(value('twoProjectors') ?? 0) as number} {...sliderProps} connected={connected} />
            <Slider label="Projector Focus" field="projectorFocus" step={0.05} value={value('projectorFocus') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Bubble Glow" field="bubbleGlow" step={0.05} value={value('bubbleGlow') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Bubble Tint" field="bubbleTint" step={0.05} value={value('bubbleTint') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Dye Index Boost" field="dyeIndexBoost" step={1} value={value('dyeIndexBoost') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Heat" field="heat" step={0.05} value={value('heat') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Light" field="lightModel" step={0.05} value={value('lightModel') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.rays ?? 0) >= 0.5 && (<>
              <Slider label="Rays" field="rays" step={1} value={value('rays') as number | undefined} {...sliderProps} connected={connected} />
              <Slider label="Rays Lamp" field="raysLamp" step={1} value={value('raysLamp') as number | undefined} {...sliderProps} connected={connected} />
            </>)}
            <div className="mb-5" data-testid="remote-lens">
              <label className="mb-3 flex flex-col gap-1.5 text-[12px] font-bold uppercase tracking-[0.2em] text-text-2">
                Lens Type
                <LensTypeSelect
                  lensType={value('lensType') as number | undefined}
                  lensOwn={value('lensOwn') as string | undefined}
                  disabled={!connected}
                  onPatch={patch}
                  className="h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-[15px] font-medium normal-case tracking-normal text-text disabled:opacity-65"
                  optionClassName="bg-zinc-900 text-white"
                  testId="remote-lens-type"
                />
              </label>
              <Slider label="Shutter" field="cameraShutter" step={0.001} value={value('cameraShutter') as number | undefined} {...sliderProps} connected={connected} />
              {lensDialsActive({ lensType: value('lensType') as number | undefined, lensOwn: value('lensOwn') as string | undefined }, isClassicLensType) && (
                <>
                  <Slider label="f-number" field="lensFNumber" step={0.1} value={value('lensFNumber') as number | undefined} {...sliderProps} connected={connected} />
                  <Slider label="Distortion" field="lensDistortion" step={0.05} value={value('lensDistortion') as number | undefined} {...sliderProps} connected={connected} />
                  <Slider label="Dispersion" field="lensDispersion" step={0.05} value={value('lensDispersion') as number | undefined} {...sliderProps} connected={connected} />
                </>
              )}
              {lensPrismActive({ lensType: value('lensType') as number | undefined, lensOwn: value('lensOwn') as string | undefined }, isPrismLensType) && (
                <Slider label="Prism Turn" field="prismAngle" step={1} value={value('prismAngle') as number | undefined} {...sliderProps} connected={connected} />
              )}
            </div>
            {((settings?.thinFilm ?? 0) > 0.001 || (settings?.iridescence ?? 0) > 0.001) && (
              <Slider label="Film Physics" field="filmPhysics" step={0.05} value={value('filmPhysics') as number | undefined} {...sliderProps} connected={connected} />
            )}
            <Slider label="Dark Field" field="darkField" step={0.05} value={value('darkField') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.darkField ?? 0) > 0.001 && (
              <>
                <Slider label="Ring Colour" field="rheinberg" step={0.05} value={value('rheinberg') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Inner Hue" field="rheinbergInner" step={5} value={value('rheinbergInner') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Outer Hue" field="rheinbergOuter" step={5} value={value('rheinbergOuter') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Back Depth" field="backDepth" step={0.05} value={value('backDepth') as number | undefined} {...sliderProps} connected={connected} />
              </>
            )}
            <Slider label="UV Lamp" field="uvLamp" step={0.05} value={value('uvLamp') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.uvLamp ?? 0) > 0.001 && (
              <Slider label="Dye Fade" field="uvFade" step={0.01} value={value('uvFade') as number | undefined} {...sliderProps} connected={connected} />
            )}
            <Slider label="Firelight" field="fireLamp" step={0.05} value={value('fireLamp') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.fireLamp ?? 0) > 0.001 && (
              <Slider label="Flicker" field="fireFlicker" step={0.05} value={value('fireFlicker') as number | undefined} {...sliderProps} connected={connected} />
            )}
            <Slider label="Black Water" field="inkWater" step={0.05} value={value('inkWater') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Edge Lamps" field="edgeLamp" step={0.05} value={value('edgeLamp') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Foam Optics" field="foamOptics" step={0.05} value={value('foamOptics') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.foamOptics ?? 0) > 0.001 && (
              <Slider label="Foam Border" field="foamBorder" step={0.05} value={value('foamBorder') as number | undefined} {...sliderProps} connected={connected} />
            )}
            <Slider label="Polarisers" field="polariser" step={0.05} value={value('polariser') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.polariser ?? 0) > 0.001 && (
              <>
                <Slider label="Analyser" field="analyserAngle" step={5} value={value('analyserAngle') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Quarter Wave" field="quarterWave" step={0.05} value={value('quarterWave') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Birefringence" field="birefringence" step={0.05} value={value('birefringence') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Dish Stress" field="dishStress" step={0.05} value={value('dishStress') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Cellophane" field="cellophaneLayers" step={1} value={value('cellophaneLayers') as number | undefined} {...sliderProps} connected={connected} />
                {(settings?.cellophaneLayers ?? 0) > 0 && (
                  <Slider label="Cellophane Angle" field="cellophaneAngle" step={5} value={value('cellophaneAngle') as number | undefined} {...sliderProps} connected={connected} />
                )}
              </>
            )}
            {printed.current && (
              <Slider label="Ben-Day Dots" field="benDay" step={0.05} value={value('benDay') as number | undefined} {...sliderProps} connected={connected} />
            )}
            {((settings?.chemistry ?? 0) > 0.001 || (settings?.turingPrint ?? 0) > 0.001) && (
              <Slider label="Turing Print" field="turingPrint" step={0.05} value={value('turingPrint') as number | undefined} {...sliderProps} connected={connected} />
            )}
            {((settings?.turingPrint ?? 0) > 0.001) && (
              <>
                <Slider label="Print Ink" field="turingInk" step={0.01} value={value('turingInk') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Print Drift" field="turingDrift" step={0.05} value={value('turingDrift') as number | undefined} {...sliderProps} connected={connected} />
              </>
            )}
            {settings && <PhoneLookBuild settings={settings as VisualizerSettings} onSetting={patchThrottled} lookId={state?.plateLookId ?? state?.activePresetId} disabled={!connected} />}
            {settings && <PhoneCutGels settings={settings as VisualizerSettings} onSetting={patchThrottled} all disabled={!connected} />}
            {settings && <PhoneSlitScan settings={settings as VisualizerSettings} onSetting={patchThrottled} all disabled={!connected} />}
            {settings && <PhoneVideoLoop settings={settings as VisualizerSettings} onSetting={patchThrottled} all disabled={!connected} />}
            {settings && <PhoneVideoSignal settings={settings as VisualizerSettings} onSetting={patchThrottled} all disabled={!connected} />}
            {settings && <PhoneKaleidoscope settings={settings as VisualizerSettings} onSetting={patchThrottled} disabled={!connected} />}
            <Slider label="Meniscus" field="meniscus" step={0.05} value={value('meniscus') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Satellites" field="satellites" step={0.05} value={value('satellites') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Sticky Films" field="filmStick" step={0.05} value={value('filmStick') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Film Popping" field="filmPop" step={0.05} value={value('filmPop') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Foam Coarsening" field="foamCoarsen" step={0.05} value={value('foamCoarsen') as number | undefined} {...sliderProps} connected={connected} />
          </div>

          {/* Sound */}
          <div ref={(el) => { sectionRefs.current.sound = el; }} id="remote-sec-sound" data-testid="remote-sec-sound">
            <h2 className="mb-3 text-[12px] uppercase tracking-[0.25em] text-dim">Sound</h2>
            <button
              onClick={openSongs}
              className="mb-6 flex min-h-14 w-full items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 text-left active:scale-[0.99]"
              data-testid="remote-songs-card"
            >
              <span className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.2em] text-white/70">
                <ListMusic size={15} /> Set list &amp; songs
              </span>
              <span className="truncate pl-3 text-[12px] text-dim">
                {state?.songs?.runningId ? state.songs.shows.find(sh => sh.id === state.songs?.runningId)?.title ?? '' : state?.setList?.name ?? ''}
              </span>
            </button>
            <RemotePourText send={send} connected={connected} trackName={state?.trackName} />
            <Slider label="Sound Drive" field="audioImpact" step={0.01} value={value('audioImpact') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Melody Walk" field="melodyWalk" step={0.05} value={value('melodyWalk') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Kick Bloom" field="kickBloom" step={0.01} value={value('kickBloom') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Accent the One" field="beatAccent" step={0.05} value={value('beatAccent') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Shaker" field="faradayHz" step={1} value={value('faradayHz') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.faradayHz ?? 0) > 0 && (
              <>
                <Slider label="Shake" field="faraday" step={0.01} value={value('faraday') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Second Tone" field="faradayHz2" step={1} value={value('faradayHz2') as number | undefined} {...sliderProps} connected={connected} />
                {(settings?.faradayHz2 ?? 0) > 0 && (
                  <Slider label="Second Shake" field="faraday2" step={0.01} value={value('faraday2') as number | undefined} {...sliderProps} connected={connected} />
                )}
                <Slider label="Rock" field="faradayRock" step={0.01} value={value('faradayRock') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Wave Strength" field="faradayGain" step={0.05} value={value('faradayGain') as number | undefined} {...sliderProps} connected={connected} />
              </>
            )}
            <Slider label="Glow" field="glow" step={0.05} value={value('glow') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.glow ?? 0) > 0.001 && (
              <>
                <Slider label="Glow Shear" field="glowShear" step={1} value={value('glowShear') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Glow Recharge" field="glowRecharge" step={0.5} value={value('glowRecharge') as number | undefined} {...sliderProps} connected={connected} />
              </>
            )}
            {!VORTEX_ON_HOLD && (<>
              <Slider label="Vortex Rings" field="vortexRings" step={1} value={value('vortexRings') as number | undefined} {...sliderProps} connected={connected} />
              {(settings?.vortexRings ?? 0) > 0.5 && (
                <>
                  <button onClick={() => action('rings-fire')} disabled={!connected} data-testid="remote-vortex-fire"
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[13px] text-text-2 active:bg-white/10">Fire</button>
                  <Slider label="Hold Rings" field="vortexHold" step={1} value={value('vortexHold') as number | undefined} {...sliderProps} connected={connected} />
                  <Slider label="Edge" field="vortexEdge" step={0.01} value={value('vortexEdge') as number | undefined} {...sliderProps} connected={connected} />
                  <Slider label="Ring Speed" field="vortexSpeed" step={0.05} value={value('vortexSpeed') as number | undefined} {...sliderProps} connected={connected} />
                  <Slider label="Collision Angle" field="vortexAngle" step={1} value={value('vortexAngle') as number | undefined} {...sliderProps} connected={connected} />
                  <Slider label="Spin Light" field="vortexLight" step={0.05} value={value('vortexLight') as number | undefined} {...sliderProps} connected={connected} />
                  <Slider label="Ring Dye A" field="vortexHueA" step={5} value={value('vortexHueA') as number | undefined} {...sliderProps} connected={connected} />
                  <Slider label="Ring Dye B" field="vortexHueB" step={5} value={value('vortexHueB') as number | undefined} {...sliderProps} connected={connected} />
                </>
              )}
            </>)}
          </div>

          {/* Motion: transport, plate actions (Randomise lives here, apart from Blackout), and flow */}
          <div ref={(el) => { sectionRefs.current.motion = el; }} id="remote-sec-motion" data-testid="remote-sec-motion">
            {lightsOut && (
              <RemoteLightsCard
                lights={lightsOut}
                connected={connected}
                onCeiling={(v) => {
                  setLightsOut((o) => (o ? { ...o, ceiling: v } : o));
                  send({ type: 'lights-out-config', ceiling: v });
                }}
                onEnergy={(v) => {
                  setLightsOut((o) => (o ? { ...o, energy: v } : o));
                  send({ type: 'lights-out-config', energy: v });
                }}
                onLocate={(on) => send({ type: 'lights-out-locate', on })}
              />
            )}
            <h2 className="mb-3 text-[12px] uppercase tracking-[0.25em] text-dim">Motion</h2>
            <div className="mb-6 flex gap-3">
              <button
                aria-pressed={!state?.isActive}
                onClick={() => action(state?.isActive ? 'pause' : 'play')}
                disabled={!connected}
                className={`flex flex-[2] items-center justify-center gap-2 rounded-2xl py-5 text-sm font-bold uppercase tracking-widest transition-colors active:scale-95 disabled:opacity-65 ${
                  !state?.isActive ? `border ${LIT}` : 'border border-white/15 bg-white/5 text-text'
                }`}
              >
                {state?.isActive ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
                {state?.isActive ? 'Playing' : 'Paused'}
              </button>
              <button
                aria-pressed={!!state?.isAutomated}
                onClick={() => action(state?.isAutomated ? 'automate-off' : 'automate-on')}
                disabled={!connected}
                className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl border py-5 transition-colors active:scale-95 disabled:opacity-65 ${
                  state?.isAutomated ? LIT : 'border-white/10 bg-white/5 text-text-2'
                }`}
              >
                <Waves size={18} />
                <span className="text-[12px] font-bold uppercase tracking-widest">Evolve</span>
              </button>
              {/* Keep full (PLAN 18a-22): named as on PhonePlay. */}
              <button
                aria-pressed={!!value('keepFull')}
                onClick={() => patch({ keepFull: !value('keepFull') })}
                disabled={!connected}
                data-testid="remote-keepfull"
                className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl border py-5 transition-colors active:scale-95 disabled:opacity-65 ${
                  value('keepFull') ? LIT : 'border-white/10 bg-white/5 text-text-2'
                }`}
              >
                <Droplets size={18} />
                <span className="text-[12px] font-bold uppercase tracking-widest">Keep full</span>
              </button>
            </div>
            <div className="mb-7 flex gap-3">
              <ActionButton label="Seed" icon={Droplets} onPress={() => action('seed')} connected={connected} />
              <ActionButton label="Randomise" icon={Shuffle} onPress={() => action('lucky')} connected={connected} testId="remote-lucky" />
              <ActionButton label="Drain" icon={Waves} onPress={() => action('drain')} connected={connected} />
              <ActionButton label="Clear" icon={Eraser} onPress={() => action('clear')} tone="warn" connected={connected} />
            </div>
            {/* The controller's grid on the remote (PLAN 30c-1): reuses PhonePads over `pad-hold`. */}
            <div className="mb-7 rounded-2xl border border-white/10 bg-white/5 p-3" data-testid="remote-pads-section">
              <div className="mb-2.5 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.2em] text-white/70">
                <Grid3x3 size={15} /> Pads
              </div>
              <PhonePads testId="remote-pads" door={remotePadDoor} disabled={!connected} />
            </div>
            <Slider label="Speed" field="globalSpeed" step={0.005} value={value('globalSpeed') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Evolve Speed" field="automateRate" step={0.01} value={value('automateRate') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Opening Variety" field="openingVariety" step={0.05} value={value('openingVariety') as number | undefined} {...sliderProps} connected={connected} />
            {/* Same Opening (PLAN 59-55): the look opens on one picture every night. */}
            <button
              aria-pressed={!!value('openingSame')}
              onClick={() => patch({ openingSame: !value('openingSame') })}
              disabled={!connected}
              data-testid="remote-opening-same"
              className={`mb-7 w-full rounded-2xl border py-4 text-[12px] font-bold uppercase tracking-widest transition-colors active:scale-95 disabled:opacity-65 ${
                value('openingSame') ? LIT : 'border-white/10 bg-white/5 text-text-2'
              }`}
            >
              Same opening
            </button>
            <Slider label="Glass Roll" field="glassRoll" step={0.05} value={(value('glassRoll') ?? 0) as number} {...sliderProps} connected={connected} />
            <Slider label="Plate Rock" field="plateRock" step={0.01} value={value('plateRock') as number | undefined} {...sliderProps} connected={connected} />
            <div className="mb-5">
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-[12px] font-bold uppercase tracking-[0.2em] text-text-2">Rock Style</span>
              </div>
              <Segmented
                value={(value('rockStyle') as RockStyle | undefined) ?? 'rock'}
                options={ROCK_STYLE_OPTIONS}
                onChange={(v) => patch({ rockStyle: v })}
                disabled={!connected}
                fill
                testId="remote-rock-style"
              />
            </div>
            <Slider label="Rock Depth" field="rockDepth" step={0.01} value={(value('rockDepth') ?? 0) as number} {...sliderProps} connected={connected} />
            {(() => {
              const raw = value('dropMove') as string | undefined;
              const move: DropMoveId = raw && raw in DROP_MOVES ? (raw as DropMoveId) : 'none';
              return (
                <>
                  <label className="mb-5 flex flex-col gap-2">
                    <span className="text-[12px] font-bold uppercase tracking-[0.2em] text-text-2">At the Drop</span>
                    <select
                      value={move}
                      disabled={!connected}
                      onChange={(e) => patch({ dropMove: e.target.value as DropMoveId })}
                      className="h-12 min-w-0 rounded-lg border border-border-strong bg-elevated px-3 text-[16px] text-text disabled:opacity-65"
                      data-testid="remote-drop-move"
                    >
                      {DROP_MOVE_IDS.map((id) => (
                        <option key={id} value={id}>{DROP_MOVES[id].label}</option>
                      ))}
                    </select>
                    <span className="text-[12px] leading-snug text-dim">{DROP_MOVES[move].hint}</span>
                  </label>
                  <div className={move === 'none' ? 'opacity-65' : ''} title={move === 'none' ? 'Pick a move in At the Drop' : undefined}>
                    <Slider label="Drop Amount" field="dropAmount" step={0.05} value={(value('dropAmount') ?? 1) as number} {...sliderProps} connected={connected && move !== 'none'} />
                  </div>
                </>
              );
            })()}
            <Slider label="Slosh" field="slosh" step={0.05} value={value('slosh') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Tilt Left/Right" field="plateTiltX" step={0.01} value={(value('plateTiltX') ?? 0) as number} {...sliderProps} connected={connected} />
            <Slider label="Tilt Up/Down" field="plateTiltY" step={0.01} value={(value('plateTiltY') ?? 0) as number} {...sliderProps} connected={connected} />
            <Slider label="Frame Sway" field="frameSway" step={0.01} value={value('frameSway') as number | undefined} {...sliderProps} connected={connected} />
            <div className="mb-5">
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-[12px] font-bold uppercase tracking-[0.2em] text-text-2">Auto Spin</span>
              </div>
              <Segmented
                value={Math.max(0, Math.min(2, Math.round((value('spinAuto') as number | undefined) ?? 0)))}
                options={[
                  [0, SPIN_AUTO_NAMES[0], undefined, 'Auto Spin is off'],
                  [1, SPIN_AUTO_NAMES[1], undefined, 'Turn at the Spin Rate'],
                  [2, SPIN_AUTO_NAMES[2], undefined, 'Turn once every Beats a Turn'],
                ]}
                onChange={(v) => patch({ spinAuto: v })}
                disabled={!connected}
                fill
                testId="remote-spin-auto"
              />
            </div>
            <Slider label="Spin Rate" field="spinRpm" step={0.5} value={value('spinRpm') as number | undefined} {...sliderProps} connected={connected} />
          </div>

          {/* Mix */}
          <div ref={(el) => { sectionRefs.current.mix = el; }} id="remote-sec-mix" data-testid="remote-sec-mix">
            <h2 className="mb-3 text-[12px] uppercase tracking-[0.25em] text-dim">Mix</h2>
            <Slider label="Dimmer" field="dimmer" step={0.01} value={value('dimmer') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Night" field="night" step={0.05} value={value('night') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Desk brightness" field="deskBrightness" step={0.01} value={value('deskBrightness') as number | undefined} {...sliderProps} connected={connected} />
            {/* Where the room's front row sits: Far, Middle, Close (lib/viewers.ts). */}
            <Slider label="Closest Viewers" field="closestViewers" step={1} value={value('closestViewers') as number | undefined} {...sliderProps} connected={connected} />
            {settings && (
              <details className="mb-7 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2" data-testid="remote-mixer">
                <summary className="flex min-h-11 cursor-pointer items-center py-2 text-[12px] font-bold uppercase tracking-[0.2em] text-text-2">Mixer</summary>
                <div className="pb-2 pt-1">
                  <MixerPanel
                    settings={{ ...settings, ...localValues } as VisualizerSettings}
                    onSetting={onMixerSetting}
                    hasFilm={!!state?.filmLoaded}
                    hasMark={!!state?.markLoaded}
                    touch
                    onFade={(id) => action(`mix-fade-${id}` as RemoteAction)}
                    fading={state?.rowFading}
                    disabled={!connected}
                    testId="remote-mixer-panel"
                  />
                </div>
              </details>
            )}
          </div>

          {/* More */}
          <div ref={(el) => { sectionRefs.current.more = el; }} id="remote-sec-more" data-testid="remote-sec-more">
            <h2 className="mb-3 text-[12px] uppercase tracking-[0.25em] text-dim">More</h2>
            <GuestsRemoteCard plates={state?.desk?.hand?.layers ?? settings?.layerCount} />
            <div className="mb-6 flex gap-3">
              <button
                aria-pressed={state?.recording != null}
                onClick={() => action('record-toggle')}
                disabled={!connected}
                className={`flex flex-1 items-center justify-center gap-2 rounded-2xl border py-4 text-[12px] font-bold uppercase tracking-[0.2em] tabular-nums transition-colors active:scale-95 disabled:opacity-65 ${
                  state?.recording != null ? LIVE : 'border-white/10 bg-white/5 text-text-2'
                }`}
                data-testid="remote-record"
              >
                <TapeReels seconds={state?.recording ?? 0} running={state?.recording != null} height={14} />
                {state?.recording != null ? `${Math.floor(state.recording / 60)}:${String(state.recording % 60).padStart(2, '0')}` : 'Record'}
              </button>
            </div>
            <div className="mb-6">
              <PhoneInkTitle settings={settings} onSetting={patch} disabled={!connected} testId="remote-ink-title" hasMark={!!state?.markLoaded} onReveal={() => action('logo-reveal')} onWarn={() => action('show-warning')} />
            </div>
            <div className="mb-6 rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="remote-macro">
              <span className="mb-3 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.2em] text-white/70">
                <Microscope size={15} /> Macro Zoom
              </span>
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-[12px] font-bold uppercase tracking-[0.2em] text-white/70">Scale</span>
                <Segmented
                  value={plateScaleOf({ plateScale: value('plateScale') as PlateScale | undefined, macroZoom: value('macroZoom') as number | undefined })}
                  options={[['regular', 'Regular'], ['macro', 'Macro']]}
                  onChange={(v) => onMixerSetting(withPlateScale({ plateScale: value('plateScale') as PlateScale | undefined, macroZoom: value('macroZoom') as number | undefined }, v as PlateScale))}
                  disabled={!connected}
                  testId="remote-plate-scale"
                />
              </div>
              <Slider label="Macro Zoom" field="macroZoom" step={0.05}
                value={scaleZoomOf({ plateScale: value('plateScale') as PlateScale | undefined, macroZoom: value('macroZoom') as number | undefined })}
                onDrag={onSliderDrag}
                onChange={(_field, v) => onMixerSetting(withScaleZoom({ plateScale: value('plateScale') as PlateScale | undefined, macroZoom: value('macroZoom') as number | undefined }, v))}
                connected={connected} />
              {(plateScaleOf({ plateScale: value('plateScale') as PlateScale | undefined, macroZoom: value('macroZoom') as number | undefined }) === 'macro' || ((value('macroZoom') as number | undefined) ?? 1) > 1.05) && (
                <div>
                  <Slider label="Chase Speed" field="macroChase" step={0.05} value={value('macroChase') as number | undefined} {...sliderProps} connected={connected} />
                  <Slider label="Music Sync" field="macroSync" step={0.05} value={value('macroSync') as number | undefined} {...sliderProps} connected={connected} />
                  <Slider label="Shot Length" field="macroHold" step={0.5} value={value('macroHold') as number | undefined} {...sliderProps} connected={connected} />
                </div>
              )}
            </div>
            {/* Clean screen on the laptop, and the projector's wall test pattern (PLAN 8e-1) */}
            <div className="mb-6 flex flex-col gap-3">
              <button
                aria-pressed={state?.overlaysVisible === false}
                onClick={() => action(state?.overlaysVisible === false ? 'overlays-on' : 'overlays-off')}
                disabled={!connected}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl border py-4 text-[12px] font-bold uppercase tracking-[0.2em] transition-colors active:scale-95 disabled:opacity-65 ${
                  state?.overlaysVisible === false ? LIT : 'border-white/10 bg-white/5 text-text-2'
                }`}
              >
                {state?.overlaysVisible === false ? <Monitor size={16} /> : <MonitorOff size={16} />}
                {state?.overlaysVisible === false ? 'Show laptop controls' : 'Clean screen on laptop'}
              </button>
              <button
                type="button"
                aria-pressed={!!state?.projector?.wall?.test}
                onClick={() => action('wall-test')}
                disabled={!connected}
                data-testid="remote-wall-test"
                className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border py-4 text-[12px] font-bold uppercase tracking-[0.2em] transition-colors active:scale-95 disabled:opacity-65 ${
                  state?.projector?.wall?.test ? LIT : 'border-white/10 bg-white/5 text-text-2'
                }`}
              >
                <Grid3x3 size={16} />
                Test pattern
              </button>
            </div>
            <RemoteReady report={connected ? state?.ready : null} />
            {state?.sequencer && (
              <div className="mb-6 rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="remote-sequencer">
                <div className="mb-3 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.2em] text-white/70">
                    <Clapperboard size={15} /> Sequencer
                  </span>
                  <span className="max-w-[50%] truncate text-[12px] text-dim">{state.sequencer.name ?? 'Stopped'}</span>
                </div>
                {state.sequencer.name && (
                  <div className="mb-3">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="truncate">{state.sequencer.stageIndex + 1}. {state.sequencer.stageName}</span>
                      <span className="text-dim">{state.sequencer.stageIndex + 1}/{state.sequencer.stages.length}</span>
                    </div>
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-white/70 transition-[width]" style={{ width: `${Math.round(state.sequencer.progress * 100)}%` }} />
                    </div>
                  </div>
                )}
                <div className="flex gap-2">
                  <button onClick={() => action('seq-prev')} disabled={!connected || !state.sequencer.name} className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-white/10 bg-white/5 py-3 disabled:opacity-65 active:scale-95" aria-label="Previous stage" data-testid="remote-seq-prev">
                    <SkipBack size={16} className="mx-auto" />
                  </button>
                  <button
                    aria-pressed={!!state.sequencer.running}
                    onClick={() => action(state.sequencer?.running ? 'seq-pause' : 'seq-play')}
                    disabled={!connected}
                    className={`flex min-h-11 flex-[2] items-center justify-center gap-2 rounded-xl border py-3 text-[12px] font-bold uppercase tracking-[0.2em] disabled:opacity-65 active:scale-95 ${
                      state.sequencer.running ? LIT : 'border-white/10 bg-white/5 text-text'
                    }`}
                    data-testid="remote-seq-toggle"
                  >
                    {state.sequencer.running ? <Pause size={16} /> : <Play size={16} />}
                    {state.sequencer.running ? 'Pause' : state.sequencer.name ? 'Resume' : 'Play'}
                  </button>
                  <button onClick={() => action('seq-next')} disabled={!connected || !state.sequencer.name} className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-white/10 bg-white/5 py-3 disabled:opacity-65 active:scale-95" aria-label="Next stage" data-testid="remote-seq-next">
                    <SkipForward size={16} className="mx-auto" />
                  </button>
                  <button onClick={() => action('seq-stop')} disabled={!connected || !state.sequencer.name} className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-white/10 bg-white/5 py-3 disabled:opacity-65 active:scale-95" aria-label="Stop sequencer" data-testid="remote-seq-stop">
                    <Square size={16} className="mx-auto" />
                  </button>
                </div>
                {state.sequencer.running && (
                  <div className="mt-4">
                    <Slider label="Pacing" field="pacing" step={0.05} format={(v) => `${Math.round(v * 100)}%`} value={value('pacing') as number | undefined} {...sliderProps} connected={connected} />
                    <Slider label="Follow the Song" field="songFollow" step={0.05} format={(v) => `${Math.round(v * 100)}%`} value={value('songFollow') as number | undefined} {...sliderProps} connected={connected} />
                  </div>
                )}
              </div>
            )}
            <Slider label="Dye Budget" field="dyeBudget" step={0.05} value={value('dyeBudget') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.ferroLabyrinth ?? 0) > 0.001 && (
              <Slider label="Maze Detail" field="mazeDetail" step={0.05} value={value('mazeDetail') as number | undefined} {...sliderProps} connected={connected} />
            )}
            <Slider label="Soap Film" field="soapFilm" step={0.05} value={value('soapFilm') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.soapFilm ?? 0) > 0.001 && (
              <>
                <Slider label="Drain Rate" field="soapFilmRate" step={0.25} value={value('soapFilmRate') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Film Angle" field="soapFilmAngle" step={1} value={value('soapFilmAngle') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Frame Tilt" field="soapFilmTilt" step={1} value={value('soapFilmTilt') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Film Lamp" field="soapFilmLamp" step={1} value={value('soapFilmLamp') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Film Stretch" field="soapFilmElastic" step={1} value={value('soapFilmElastic') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Thinner Film" field="soapFilmThin" step={10} value={value('soapFilmThin') as number | undefined} {...sliderProps} connected={connected} />
              </>
            )}
            <Slider label="Water Glass" field="waterGlass" step={0.05} value={value('waterGlass') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Glitter" field="glitter" step={0.05} value={value('glitter') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.glitter ?? 0) > 0.001 && (
              <Slider label="Lens Stop" field="lensStop" step={0.1} value={value('lensStop') as number | undefined} {...sliderProps} connected={connected} />
            )}
            <Slider label="Side Light" field="sideLight" step={0.05} value={value('sideLight') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.sideLight ?? 0) > 0.001 && (
              <>
                <Slider label="Side Colour" field="sideLightHue" step={5} value={value('sideLightHue') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Side Gel" field="sideLightGel" step={0.05} value={value('sideLightGel') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Side Angle" field="sideLightAngle" step={5} value={value('sideLightAngle') as number | undefined} {...sliderProps} connected={connected} />
              </>
            )}
            <Slider label="Tank" field="tank" step={0.05} value={value('tank') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.tank ?? 0) > 0.001 && (
              <>
                <Slider label="Feed" field="tankFeed" step={0.1} value={value('tankFeed') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Dye Weight" field="tankWeight" step={0.05} value={value('tankWeight') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Nozzle" field="tankNozzle" step={0.01} value={value('tankNozzle') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Drain" field="tankDrain" step={0.05} value={value('tankDrain') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Glow Hue" field="tankHue" step={1} value={value('tankHue') as number | undefined} {...sliderProps} connected={connected} />
              </>
            )}
            {(settings?.phaseAmount ?? 0) > 0.001 && (
              <Slider label="Pushes Dye" field="phaseDisplace" step={0.05} value={value('phaseDisplace') as number | undefined} {...sliderProps} connected={connected} />
            )}
            <Slider label="Thin Gap" field="thinGap" step={1} value={(value('thinGap') ?? 1) as number} {...sliderProps} connected={connected} />
            {(settings?.thinGap ?? 1) > 0.5 && (
              <Slider label="Thickness" field="gapThickness" step={0.05} value={value('gapThickness') as number | undefined} {...sliderProps} connected={connected} />
            )}
            {(settings?.thinGap ?? 1) > 0.5 && (
              <Slider label="Shear Thinning" field="shearThinning" step={0.05} value={value('shearThinning') as number | undefined} {...sliderProps} connected={connected} />
            )}
            {(settings?.thinGap ?? 1) > 0.5 && (
              <>
                <Slider label="Wind" field="wind" step={0.05} value={value('wind') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Wind Flutter" field="windFlutter" step={0.05} value={value('windFlutter') as number | undefined} {...sliderProps} connected={connected} />
              </>
            )}
            <Slider label="Brushwork" field="brushwork" step={0.05} value={value('brushwork') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Liquid" field="liquidMl" step={1} value={value('liquidMl') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Cover Weight" field="coverWeight" step={5} value={value('coverWeight') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Dry Time" field="dryTime" step={5} value={value('dryTime') as number | undefined} {...sliderProps} connected={connected} />
            <Slider label="Glass Smear" field="glassSmear" step={0.05} value={value('glassSmear') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.glassSmear ?? 0) > 0.001 && (
              <Slider label="Glass Direction" field="glassSmearAngle" step={5} value={value('glassSmearAngle') as number | undefined} {...sliderProps} connected={connected} />
            )}
            <Slider label="Clear Film" field="clearFilm" step={0.05} value={value('clearFilm') as number | undefined} {...sliderProps} connected={connected} />
            {(settings?.clearFilm ?? 0) > 0.001 && (
              <Slider label="Film Dye" field="clearFilmDye" step={0.05} value={value('clearFilmDye') as number | undefined} {...sliderProps} connected={connected} />
            )}
            {(settings?.clearFilm ?? 0) > 0.001 && (
              <Slider label="Film Arms" field="clearFilmArms" step={0.05} value={value('clearFilmArms') as number | undefined} {...sliderProps} connected={connected} />
            )}
            {(settings?.clearFilm ?? 0) > 0.001 && (settings?.clearFilmArms ?? 0) > 0.001 && (
              <>
                <Slider label="Film Pulse" field="clearFilmPulse" step={0.05} value={value('clearFilmPulse') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Film Stars" field="clearFilmStars" step={0.05} value={value('clearFilmStars') as number | undefined} {...sliderProps} connected={connected} />
              </>
            )}
            {/* A milk or glycerine pour's film: how much of the colour it drags to its rim. */}
            <Slider label="Pour Sweep" field="pourSweep" step={0.05} value={(value('pourSweep') ?? 1) as number} {...sliderProps} connected={connected} />
            {(settings?.oilTension ?? 0) > 0.001 && (
              <>
                <Slider label="Oil Bodies" field="oilBodies" step={0.05} value={value('oilBodies') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Film Hold" field="filmHold" step={0.05} value={value('filmHold') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Oil Weight" field="oilWeight" step={0.05} value={value('oilWeight') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Oil Thickness" field="oilThickness" step={0.05} value={value('oilThickness') as number | undefined} {...sliderProps} connected={connected} />
                <Slider label="Wax Glow" field="waxGlow" step={0.05} value={value('waxGlow') as number | undefined} {...sliderProps} connected={connected} />
              </>
            )}
            {((settings?.surfactantFlow ?? 0) > 0.001 || (settings?.soapBreakdown ?? 0) > 0.001) && (
              <Slider label="Soap Breakdown" field="soapBreakdown" step={0.01} value={value('soapBreakdown') as number | undefined} {...sliderProps} connected={connected} />
            )}
            <Slider label="Alcohol Bursts" field="alcoholBurst" step={0.05} value={value('alcoholBurst') as number | undefined} {...sliderProps} connected={connected} />
          </div>
        </section>
      </main>

      {/*
        The transport, always under the thumb.

        Everything above this bar scrolls; Go and Blackout do not. A phone in
        a dark room is held one-handed and the two things you must be able to
        hit without looking are the look change and the lights, so they live
        at the bottom edge where the thumb already is — and Go names what it
        will send, because a button you press and hope is not a transport.
      */}
      <div
        className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-[#0a0a0a]/95 px-4 pt-3 backdrop-blur"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}
        data-testid="remote-transport"
      >
        {liveBar && (
          <div className="mx-auto mb-3 flex max-w-6xl">
            <LiveRemoteChip state={state} action={action} className="flex-1" />
          </div>
        )}
        {connected && state?.outputs?.ndi && (
          <div className="mx-auto mb-3 max-w-6xl">
            <NdiRemoteRow ndi={state.outputs.ndi} action={action} />
          </div>
        )}
        {guestsOpen && <div className="mx-auto mb-3 flex max-w-6xl"><GuestsKill touch className="flex-1" /></div>}
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <button
            aria-pressed={!!state?.blackout}
            onClick={() => action('blackout-toggle')}
            disabled={!connected}
            className={`flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl border text-[12px] font-bold uppercase tracking-widest transition-colors active:scale-95 disabled:opacity-65 md:w-[140px] md:flex-none ${
              state?.blackout ? LIVE : 'border-white/10 bg-white/5 text-text'
            }`}
            data-testid="remote-blackout"
          >
            <LensCap capped={!!state?.blackout} size={22} />
            {state?.blackout ? 'Blacked out' : 'Blackout'}
          </button>
          {/*
            The cue rail, on a tablet.

            A phone has no room for it and scrolls to the list below; an iPad
            has 1180 points across and nothing to put in the middle of the
            transport. Tapping a card arms the look — the same thing the list
            does — so the whole change of look happens without leaving the
            bar your thumbs are already on: pick, then Go.
          */}
          <div className="hidden min-w-0 flex-1 gap-2 overflow-x-auto scrollbar-hide md:flex" data-testid="remote-cue-rail">
            {(state?.presets ?? []).map((preset) => {
              const live = state?.activePresetId === preset.id;
              const next = state?.cuedPresetId === preset.id;
              return (
                <button
                  aria-pressed={!!live}
                  key={preset.id}
                  onClick={() => send({ type: 'cue', presetId: preset.id })}
                  disabled={!connected}
                  className={`flex h-14 w-[170px] shrink-0 items-center gap-2.5 rounded-xl border px-3 text-left transition-colors active:scale-95 disabled:opacity-65 ${
                    live ? LIT
                    : next ? 'border-lit bg-elevated'
                    : 'border-white/10 bg-white/5'
                  }`}
                  data-testid={`remote-cue-${preset.id}`}
                >
                  <SlideMount swatch={presetSwatch(preset.id)} size={22} />
                  <span className="flex min-w-0 flex-1 flex-col justify-center">
                    <span className="truncate text-[13px] font-semibold text-text">{preset.name}</span>
                    <span className={`text-[12px] font-bold uppercase tracking-widest ${
                      live ? 'text-on-lit' : next ? 'text-violet-300' : 'text-dim'
                    }`}>
                      {live ? 'live' : next ? 'next' : preset.user ? 'yours' : preset.macro ? 'closeup' : 'look'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <button
            onClick={() => action('go')}
            disabled={!connected || !state?.cuedPresetId}
            className="flex h-14 flex-[2] flex-col items-center justify-center rounded-2xl bg-white px-4 text-black transition-transform active:scale-95 disabled:bg-white/15 disabled:text-text-2 md:w-[220px] md:flex-none"
            data-testid="remote-go"
          >
            <span className="text-sm font-bold">
              {state?.cuedName ? `Go to ${state.cuedName}` : 'Nothing armed'}
            </span>
            {state?.cuedName && (
              <span className="text-[12px] font-bold uppercase tracking-widest opacity-80">
                {state.fadeSeconds ? `${state.fadeSeconds}s fade` : 'cut'}
              </span>
            )}
          </button>
          <button
            onClick={() => action('back')}
            disabled={!connected}
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 text-text-2 active:scale-95 disabled:opacity-65"
            aria-label="Back — undo the last look"
            data-testid="remote-back"
          >
            <SkipBack size={18} />
          </button>
        </div>
      </div>
      <AppToast toast={undoToast} onAction={() => action('undo-reset')} phone bottomClass="bottom-24" />
    </div>
  );
}
