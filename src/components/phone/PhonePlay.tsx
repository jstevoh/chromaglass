import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, CirclePlus, LogIn, Shuffle, User } from 'lucide-react';
import { ACCOUNTS_ON, useSignedIn } from '../../lib/useSignedIn';
import { TouchSlider } from '../ui/TouchSlider';
import { PhoneSaveForm, type ExistingLook } from './PhoneSaveForm';
import { useEscape } from '../../hooks/useEscape';
import type { PlateScale, VisualizerSettings } from '../../types';
import { plateScaleOf, scaleZoomOf, withPlateScale } from '../../lib/plateScale';
import type { PhoneLook, PhoneTool } from './PhoneStage';
import { playHand, HOLD_MS, DRAG_PX, type PlayHand, type PlayTool } from '../../lib/playGesture';
import { eventTime } from '../../lib/relayClock';
import { PHONE_SHORT_SIDE } from '../../lib/phone';
import { hypot } from '../../lib/hypot';
import { PIN_RANGE } from '../../lib/deskPins';
import { readSetting } from '../../lib/readout';
import { findPreset } from '../../presets';
import { isPackLocked } from '../../lib/tierGates';
import { TierLockBadge, openTierLock } from '../TierLock';

const rangeOf = (k: keyof VisualizerSettings) => { const r = PIN_RANGE.get(k); return { min: r?.min ?? 0, max: r?.max ?? 1 }; };
import { useAccountShows, joinAccountShow } from '../../lib/accountShows';
import { LIT, LIVE } from '../ui';
import { shareClip } from '../../lib/shareClip';
import type { ClipShape } from '../../lib/clipFrame';
import { TurnPhoneNote } from './TurnPhoneNote';
import { SlideTray, TapeReels } from '../ui/Playful';
import { LookPicture } from '../ui/LookChip';
import { PhoneStatusStrip } from './PhoneStatusStrip';
import { buildStageStatus, stageStatusEqual, type StageStatus } from '../desk/stageMode';

/**
 * Play: ChromaGlass on a phone for someone listening, not performing.
 *
 * The owner's Desk v2 design (2026-10-10, screens 3a and 3b), built for the
 * buyers the owner wants beside the VJs: people who put a record on at home
 * and want the plate going with it. The phone layout before this
 * (PhoneStage) is a performer's: ten tools, six sheets, a mixer, a
 * sequencer. Here the plate is the whole screen and the instrument, with
 * what a hand needs at the bottom and nothing in a performer's words:
 *
 *   the top      the look's name (the looks are a tap away), Shuffle, Record
 *   the tray     eight dyes, then Drop, Blow and Press; "All controls" is
 *                the full phone layout, for anyone who wants every tool
 *   the sheet    pulled up from the tray's handle: six sliders (Speed,
 *                Turbulence, Swirl, Soap, Zoom, Evolve), the looks as tiles
 *                to swipe through, Follow the music and Evolve,
 *                and Shuffle, Clear plate and Share clip; Save at the top
 *
 * With Drop on the tray a touch picks its own hand, the way a hand reads a
 * dish (lib/playGesture.ts): a tap drops, a drag streaks, a still hold
 * presses, two fingers are fingertips in the liquid (or pinch the cover glass
 * once their span changes past PINCH_SPAN), three blow, four press the glass
 * and five turn and tip the dish (the touch Mac's chords, PLAN
 * 13-native-touch-d). The hint over the tray says so on the first visits.
 *
 * It is the same app underneath, as PhoneStage is: every control here calls
 * the handler the desks and the full phone layout call, so a look picked or
 * a dye chosen here is the same look or dye everywhere. Nothing is added to
 * the settings.
 *
 * Sizes and glass from the design system's v2 additions: chrome over a live
 * plate is near-black at 72–92% with a blur and a 10% white edge, pills 36
 * tall, the tray's tools 52, the dyes 40, sliders in 44 rows. A pill drawn
 * 36 tall sits in a 48 px button, so the thumb's target is the touch rule's
 * and the picture is the design's.
 */

const GLASS_PILL = 'border border-white/10 bg-[rgba(17,17,19,0.72)] backdrop-blur-[16px]';
const GLASS_TRAY = 'border border-b-0 border-white/10 bg-[rgba(17,17,19,0.84)] backdrop-blur-[20px]';
const GLASS_SHEET = 'border border-b-0 border-white/10 bg-[rgba(17,17,19,0.92)] backdrop-blur-[20px]';

/** How many visits show the gesture hint before the hand is trusted to know it. */
const HINT_VISITS = 3;
const HINT_KEY = 'chromaglass-play-hints';
/*
  Visits, not mounts: counted once a page load. Counted where Play mounts, two
  trips to All controls and back used up all three showings in one visit.
*/
let hintVisitsThisLoad: number | null = null;
const hintVisits = () => {
  if (hintVisitsThisLoad !== null) return hintVisitsThisLoad;
  let n = 0;
  try { n = Number(localStorage.getItem(HINT_KEY) ?? 0) || 0; localStorage.setItem(HINT_KEY, String(n + 1)); } catch { /* private: every visit is a first */ }
  hintVisitsThisLoad = n;
  return n;
};

const TRAY_TOOLS: { id: PlayTool; label: string }[] = [
  { id: 'dropper', label: 'Drop' },
  { id: 'blow', label: 'Blow' },
  { id: 'press', label: 'Press' },
];

export interface PhonePlayProps {
  lookName: string;
  /** The look has been moved since it came in: "edited" by its name. */
  edited: boolean;
  looks: PhoneLook[];
  activeLookId: string | null;
  /** The look on stage's place in `looks`, which way the slide tray clicks (PLAN 35g). */
  lookSlot?: number | null;
  onLook: (id: string) => void;
  onShuffle: () => void;
  /** Save the plate as a new look under a name, asked for every time (QA-18), as the desks' Save. */
  onSave?: (name: string, description?: string, forSong?: boolean) => void;
  /** The name the field starts with. */
  saveSuggestion?: string;
  /** Currently open user look, when saving can overwrite it directly (H4-16). */
  replaceName?: string | null;
  onReplace?: () => void;
  /** Track playing now, so the saved look can bind to it. */
  songName?: string | null;
  /** User-saved looks checked for duplicate-name collisions. */
  existingLooks?: ExistingLook[];
  onReplaceExisting?: (id: string) => void;
  dyes: readonly string[];
  dye: string;
  onDye: (hex: string) => void;
  /** The app's hand: Play sets it from the tray and from the touch itself. */
  onTool: (t: PhoneTool) => void;
  settings: Pick<VisualizerSettings, 'globalSpeed' | 'turbulenceScale' | 'vorticityConfinement' | 'surfactantFlow' | 'automateRate' | 'macroZoom'> & Partial<Pick<VisualizerSettings, 'plateScale' | 'keepFull' | 'stageMode' | 'deskBrightness'>>;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  stageStatus?: StageStatus;
  /** The look's own value of a setting, where a double tap on its slider puts it back (8c). */
  lookValueOf?: (key: keyof VisualizerSettings) => number | undefined;
  onZoom: (z: number) => void;
  listening: boolean;
  deaf: boolean;
  onListen: (on: boolean) => void;
  wandering: boolean;
  onWander: (on: boolean) => void;
  onClear: () => void;
  recording: { supported: boolean; on: boolean; seconds: number; onToggle: () => void; shape?: ClipShape; take: { blob: Blob; filename: string; url: string } | null };
  onAllControls: () => void;
  onOpenAccount?: () => void;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** The 1×..2× zoom inside the active scale (PLAN 58-1). */
const zoomOf = (s: PhonePlayProps['settings']) => scaleZoomOf(s);

/** A 36-tall glass pill in a 48 px target: lit while pressed, or solid red when what it holds is live (recording). */
function Pill({ onPress, label, testId, children, pressed, live = false }: { onPress: () => void; label: string; testId: string; children: ReactNode; pressed?: boolean; live?: boolean }) {
  return (
    <button onClick={onPress} aria-label={label} aria-pressed={pressed} data-testid={testId}
      className="pointer-events-auto flex h-12 min-w-12 items-center justify-center">
      <span className={`flex h-9 min-w-11 items-center justify-center gap-1.5 rounded-[18px] px-3 text-[14px] font-medium ${
        pressed ? `border ${live ? LIVE : LIT} backdrop-blur-[16px]` : `text-text ${GLASS_PILL}`
      }`}>
        {children}
      </span>
    </button>
  );
}

const PLAY_SETTING_KEYS: readonly (keyof PhonePlayProps['settings'])[] = [
  'globalSpeed', 'turbulenceScale', 'vorticityConfinement', 'surfactantFlow', 'automateRate', 'plateScale', 'macroZoom', 'keepFull', 'stageMode', 'deskBrightness',
];

function phonePlayEqual(a: PhonePlayProps, b: PhonePlayProps): boolean {
  if (
    a.lookName !== b.lookName || a.edited !== b.edited || a.looks !== b.looks ||
    a.activeLookId !== b.activeLookId || a.lookSlot !== b.lookSlot ||
    a.onLook !== b.onLook || a.onShuffle !== b.onShuffle || a.onSave !== b.onSave ||
    a.saveSuggestion !== b.saveSuggestion || a.replaceName !== b.replaceName ||
    a.onReplace !== b.onReplace || a.songName !== b.songName ||
    a.existingLooks !== b.existingLooks || a.onReplaceExisting !== b.onReplaceExisting ||
    a.dyes !== b.dyes || a.dye !== b.dye || a.onDye !== b.onDye || a.onTool !== b.onTool ||
    a.onSetting !== b.onSetting || a.lookValueOf !== b.lookValueOf || a.onZoom !== b.onZoom ||
    a.listening !== b.listening || a.deaf !== b.deaf || a.onListen !== b.onListen ||
    a.wandering !== b.wandering || a.onWander !== b.onWander || a.onClear !== b.onClear ||
    a.recording !== b.recording || a.onAllControls !== b.onAllControls ||
    a.onOpenAccount !== b.onOpenAccount || !stageStatusEqual(a.stageStatus, b.stageStatus)
  ) return false;
  if (a.settings === b.settings) return true;
  for (let i = 0; i < PLAY_SETTING_KEYS.length; i++) {
    const k = PLAY_SETTING_KEYS[i];
    if (!Object.is(a.settings[k], b.settings[k])) return false;
  }
  return true;
}

export const PhonePlay = memo(function PhonePlay(p: PhonePlayProps) {
  const [sheet, setSheet] = useState(false);
  const onSettingRef = useRef(p.onSetting);
  onSettingRef.current = p.onSetting;
  const onSpeed = useCallback((v: number) => onSettingRef.current({ globalSpeed: v }), []);
  const onTurbulence = useCallback((v: number) => onSettingRef.current({ turbulenceScale: v }), []);
  const onSwirl = useCallback((v: number) => onSettingRef.current({ vorticityConfinement: v }), []);
  const onSoap = useCallback((v: number) => onSettingRef.current({ surfactantFlow: v }), []);
  const onEvolve = useCallback((v: number) => onSettingRef.current({ automateRate: v }), []);
  useEscape(() => { if (sheet) setSheet(false); });
  const signedIn = useSignedIn();
  const signedOut = ACCOUNTS_ON && !signedIn;
  const [picked, setPicked] = useState<PlayTool>('dropper');
  const [touched, setTouched] = useState(false);
  const [saved, setSaved] = useState(false);
  /** The name field, while a save is being named; null when it is not. */
  const [saveName, setSaveName] = useState<string | null>(null);
  const [visits] = useState(hintVisits);

  /*
    The tray's pick is the app's hand as Play opens and whenever it changes:
    coming from the full layout with the Magnet in hand, a tap on Play's
    plate should drop, as its tray says.
  */
  const onToolRef = useRef(p.onTool);
  onToolRef.current = p.onTool;
  const pickedRef = useRef(picked);
  /*
    On a closeup two fingers are the camera (LiquidVisualizer's pinch, from
    the zoom the look asks for), not a breath: the plate drops both hands and
    pinches, so handing it Blow there blew nothing.
  */
  const pinchesRef = useRef(false);
  pinchesRef.current = zoomOf(p.settings) > 1.05;
  useEffect(() => { pickedRef.current = picked; onToolRef.current(picked); }, [picked]);

  /*
    The touch picks the hand (lib/playGesture.ts). Read from the window, not
    the canvas, and only for touches that began on the plate's canvas: the
    plate's own listeners are on the canvas and stay as they are, so a
    finger is the same hand in the solver whichever screen is up, and this
    only says which tool that hand holds. The hold is read by a timer as
    well as on moves, since a finger held still sends no moves.
  */
  useEffect(() => {
    const down = new Map<number, { x0: number; y0: number; x: number; y: number; t0: number; travel: number; dragAt?: number }>();
    let hand: PlayHand = pickedRef.current;
    /*
      Times are the events' own stamps (`Event.timeStamp`, the same clock as
      `performance.now()`), not when the handler ran: a page late drawing a
      frame runs the hold's timer before the moves queued behind it, and the
      stamps are what say the finger went first (`Finger.dragMs`). A stamp
      off that clock (none, or ahead of now) falls back to now.
    */
    const stamp = (e: Event) => eventTime(e.timeStamp, performance.now());
    let d0 = 0;
    let timer = 0;
    let firstFrame = 0;
    /*
      A finger that has just landed is a dropper, however late the page took
      it. What was measured (the Mac's `show` shard on GitHub's VM, deploys
      48d71d1 and f92d853, "press → press → dropper"; then here, a page
      blocked 300 to 600 ms a frame): the touchstart is handled 600 to 1300 ms
      after its own stamp, `now - t0` is past `HOLD_MS` on the very first
      read, and the hand went straight to the Press. The plate never drew a
      frame with the dropper, so a tap on a stalled phone (a shader compiling
      on the first touch) pressed instead of dropping, and a quick tap whose
      touchend sat queued behind it pressed and let go. So the landing is
      read as a landing (`landing`, below: no time down yet), and the hold is
      judged only after the plate's next frame has drawn the dropper (a
      frame callback asked for now runs after the plate's own, which it
      asked for a frame earlier), at `HOLD_MS` by the finger's clock or at
      once if that is already past. A touchend already queued is handled
      before that, so the tap drops and lifts.
    */
    let landing = false;
    // How many fingers this touch landed with: two Finger, three Blow, four Press (lib/playGesture.ts).
    let most = 0;
    const apply = () => {
      const now = performance.now();
      let span = 1;
      if (down.size >= 2) {
        const [a, b] = down.values();
        if (d0 === 0) d0 = Math.max(10, hypot(a.x - b.x, a.y - b.y));
        span = hypot(a.x - b.x, a.y - b.y) / d0;
      }
      const next = playHand(pickedRef.current, hand, [...down.values()].map(f => ({ travel: f.travel, ms: landing ? 0 : now - f.t0, dragMs: f.dragAt === undefined ? undefined : f.dragAt - f.t0 })), pinchesRef.current, span, most);
      if (next !== hand) { hand = next; onToolRef.current(next === 'pinch' ? pickedRef.current : next); }
    };
    const onStart = (e: TouchEvent) => {
      if (!(e.target instanceof Element) || e.target.id !== 'liquid-canvas') return;
      const now = stamp(e);
      // A new touch starts from the tray's hand, which is the app's at rest.
      // The count is the first touchstart's: the plate plays a chord's fingers as one (engine/nativeFingers.ts).
      if (down.size === 0) { hand = pickedRef.current; most = e.changedTouches.length; }
      for (const t of Array.from(e.changedTouches)) down.set(t.identifier, { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, t0: now, travel: 0 });
      setTouched(true);
      landing = true;
      apply();
      window.clearTimeout(timer);
      cancelAnimationFrame(firstFrame);
      firstFrame = requestAnimationFrame(() => {
        landing = false;
        if (down.size === 0) return;
        const t0 = Math.min(...[...down.values()].map(f => f.t0));
        const left = HOLD_MS + 10 - (performance.now() - t0);
        // Already due: now, in this frame callback, since a page late with
        // every frame can run its next frame before a timer.
        if (left <= 0) apply();
        else timer = window.setTimeout(apply, left);
      });
    };
    const onMove = (e: TouchEvent) => {
      let any = false;
      for (const t of Array.from(e.changedTouches)) {
        const f = down.get(t.identifier);
        if (!f) continue;
        f.x = t.clientX;
        f.y = t.clientY;
        f.travel = Math.max(f.travel, hypot(t.clientX - f.x0, t.clientY - f.y0));
        if (f.dragAt === undefined && f.travel >= DRAG_PX) f.dragAt = stamp(e);
        any = true;
      }
      if (any) apply();
    };
    const onEnd = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) down.delete(t.identifier);
      if (down.size < 2) d0 = 0;
      if (down.size === 0) { window.clearTimeout(timer); cancelAnimationFrame(firstFrame); landing = false; }
      apply();
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(firstFrame);
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  useEffect(() => {
    if (!saved) return;
    const t = window.setTimeout(() => setSaved(false), 1600);
    return () => window.clearTimeout(t);
  }, [saved]);

  // The looks strip opens on the look that is up, not at the start of forty.
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sheet) return;
    /*
      By hand, not scrollIntoView: that scrolled the sheet itself as well, and
      in landscape opened it with the sliders scrolled away above the looks.
    */
    const strip = stripRef.current;
    const tile = strip?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (strip && tile) strip.scrollLeft = tile.offsetLeft - strip.offsetLeft - (strip.clientWidth - tile.offsetWidth) / 2;
  }, [sheet]);

  /*
    The handle: a tap toggles the sheet, and a swipe on it goes the way the
    thumb went, as a sheet's handle does on every phone.
  */
  const swipe = useRef<number | null>(null);
  const swiped = useRef(false);
  const handle = (
    <button
      aria-label={sheet ? 'Close the controls' : 'More controls'}
      aria-expanded={sheet}
      data-testid="play-handle"
      onClick={() => { if (swiped.current) { swiped.current = false; return; } setSaveName(null); setSheet(v => !v); }}
      // A swipe sends no click to clear the flag, so each touch starts it clear.
      onPointerDown={(e) => { swipe.current = e.clientY; swiped.current = false; }}
      onPointerUp={(e) => {
        const from = swipe.current; swipe.current = null;
        if (from == null || Math.abs(e.clientY - from) < 24) return;
        // The click that follows the lift is the same thumb: not a second toggle.
        swiped.current = true;
        setSheet(e.clientY < from);
      }}
      className="mx-auto flex h-11 w-28 touch-none items-center justify-center"
    >
      <span className="h-1 w-9 rounded-full bg-white/30" />
    </button>
  );

  const take = p.recording.take;
  const onClip = async () => {
    if (p.recording.on) { p.recording.onToggle(); return; }
    if (!take) { p.recording.onToggle(); return; }
    await shareClip(take);
  };
  const clipLabel = p.recording.on ? `Stop · ${clock(p.recording.seconds)}` : take ? 'Share clip' : 'Record a clip';

  /*
    A tablet (its short side past a phone's, lib/phone.ts PHONE_SHORT_SIDE)
    gets the design system's iPad sizes for the same tray, dyes 56 and the
    hands 72, in a wider tray: Play on an iPad at a phone's sizes was a strip
    of small buttons along the bottom of a large plate.
  */
  const [tablet, setTablet] = useState(() => Math.min(window.innerWidth, window.innerHeight) >= PHONE_SHORT_SIDE);
  useEffect(() => {
    const onResize = () => setTablet(Math.min(window.innerWidth, window.innerHeight) >= PHONE_SHORT_SIDE);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const accountShows = useAccountShows();
  const s = p.settings;
  const zoom = zoomOf(s);
  const stageStatus = p.stageStatus ?? buildStageStatus({
    liveName: p.lookName ?? null,
    blackout: false,
    armedName: null,
    audioSource: p.listening ? 'microphone' : 'none',
    earDeaf: p.deaf,
    musicTrackTitle: p.songName ?? null,
    musicPlaying: false,
    bpm: 0,
    projectorMode: 'off',
    projectorLabel: null,
    wallPreviewHeld: false,
    filmCameraLost: false,
    missingCues: 0,
    engineStatus: null,
    flashRule: null,
  });
  const deskBrightness = Math.max(0.25, Math.min(1, s.deskBrightness ?? 1));
  const chromeFilter = deskBrightness < 0.999 ? `brightness(${deskBrightness})` : undefined;
  const showHint = !sheet && !touched && picked === 'dropper' && visits < HINT_VISITS && accountShows.length === 0;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between"
      style={chromeFilter ? { filter: chromeFilter } : undefined}
      data-testid="play-screen"
    >
      {/* ── The top: the look, and Shuffle and Record (Save while the sheet is up) ── */}
      <div className="pointer-events-none flex items-start justify-between gap-2 px-3" style={{ paddingTop: 'max(8px, env(safe-area-inset-top))' }}>
        <button
          onClick={() => setSheet(true)}
          aria-label="Choose a look"
          data-testid="play-look"
          className="pointer-events-auto flex h-12 min-w-0 max-w-[65%] items-center"
        >
          <span className={`flex h-9 min-w-0 items-center gap-2 rounded-[18px] pl-3.5 pr-2.5 ${GLASS_PILL}`}>
            <span className="truncate text-[14px] font-medium text-text">{p.lookName}</span>
            {p.edited && <span className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 text-[12px] font-medium text-text-2" data-testid="play-edited">edited</span>}
            {!sheet && <ChevronDown size={14} className="shrink-0 text-text-2" />}
          </span>
        </button>
        <div className="pointer-events-none flex shrink-0 items-center gap-1">
          {p.onOpenAccount && (
            <button
              type="button"
              onClick={p.onOpenAccount}
              aria-label={signedOut ? 'Sign in' : 'Account'}
              data-cg-account-open=""
              data-cg-account-signin={signedOut ? '' : undefined}
              className="pointer-events-auto flex h-12 min-w-12 items-center justify-center"
            >
              {/* Signed out, lit: the way back in (the owner, 2026-10-24). */}
              <span className={`flex h-9 min-w-11 items-center justify-center gap-1.5 rounded-[18px] px-3 text-[13px] font-medium ${signedOut ? 'bg-primary text-on-primary' : `text-text ${GLASS_PILL}`}`}>
                {signedOut ? <LogIn size={15} className="shrink-0" /> : <User size={15} className="shrink-0 text-muted" />}
                <span>{signedOut ? 'Sign in' : 'Account'}</span>
              </span>
            </button>
          )}
          {sheet ? (
            p.onSave && (
              <Pill onPress={() => setSaveName(n => (n === null ? (p.saveSuggestion ?? 'My look') : null))} label="Save this look" testId="play-save" pressed={saveName !== null}>
                {saved ? 'Saved' : 'Save'}
              </Pill>
            )
          ) : (
            <>
              <Pill onPress={p.onShuffle} label="Randomise the look" testId="play-shuffle"><Shuffle size={18} /></Pill>
              {p.recording.supported && (
                <Pill onPress={p.recording.onToggle} label={p.recording.on ? 'Stop recording' : 'Record a clip'} testId="play-record" pressed={p.recording.on} live>
                  {/*
                    Two tape reels, still while it waits and turning while it records,
                    the clock under them. A fixed box so starting a clip never widens
                    the pill (PLAN 19v-4); the reels are the same picture as the
                    desk's Record, and the pill is red while it runs (Pill live).
                  */}
                  <span className="relative flex h-7 w-7 flex-col items-center justify-center gap-px" data-testid="play-record-box">
                    <TapeReels seconds={p.recording.seconds} running={p.recording.on} height={p.recording.on ? 11 : 13} />
                    {p.recording.on && (
                      <span data-testid="play-record-timer" className="whitespace-nowrap font-mono text-[12px] leading-none tabular-nums">
                        {clock(p.recording.seconds)}
                      </span>
                    )}
                  </span>
                </Pill>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── The bottom: the hint, then the tray or the sheet ── */}
      <div className="pointer-events-none flex flex-col items-center">
        {accountShows.length > 0 && (
          <div className="pointer-events-auto mb-2 flex w-full max-w-[560px] flex-col gap-1.5 px-3" data-testid="account-shows">
            {accountShows.map((show) => (
              <button
                key={show.id}
                type="button"
                onClick={() => joinAccountShow(show)}
                data-testid="account-show-join"
                data-cg-account-show={show.id}
                className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl px-4 py-2 text-left text-[14px] font-medium text-text ${GLASS_PILL}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                  <span className="truncate">{show.name}</span>
                </span>
                <span className="shrink-0 text-[13px] font-medium text-accent-text">Join show</span>
              </button>
            ))}
          </div>
        )}
        {/* py-0.5, not py-1: the hint counts against the 70% plate floor (phone.mjs). At py-1 portrait
            Play read 70.15% here and under 70% on the deploy's Linux runner, whose wider glyphs widen
            the hint and the look pill (19ak-67f). */}
        {showHint && (
          <div className={`mb-2 rounded-2xl px-3 py-0.5 text-center text-[12px] leading-snug text-text-2 ${GLASS_PILL}`} data-testid="play-hint">
            {zoom > 1.05 ? 'tap drops · drag streaks · pinch zooms · hold presses' : 'tap drops · drag streaks · pinch squeezes · hold presses'}
            {/* The chords, the same on every glass (lib/playGesture.ts, PLAN 13-native-touch-d): a line of their own. */}
            <br />{zoom > 1.05 ? 'fingers: 3 blow · 4 press · 5 turn the dish' : 'fingers: 2 stir · 3 blow · 4 press · 5 turn the dish'}
          </div>
        )}
        {!sheet ? (
          <div className={`pointer-events-auto w-full ${tablet ? 'max-w-[720px]' : 'max-w-[560px]'} rounded-t-[24px] px-4 pt-1.5 ${GLASS_TRAY}`}
            style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }} data-testid="play-tray">
            {handle}
            {/* The strip sits flush between the handle and the dyes, the dye buttons' own 2px
                padding its only gap. The tray counts against the 70% plate floor (phone.mjs), and
                with a margin on each side of the strip (they collapse into one 4px gap) and its
                0.5 padding, portrait Play read 69.4% (19ak-67); the 44px handle stays a full target. */}
            <PhoneStatusStrip status={stageStatus} />
            <div className="-mx-2 flex gap-0.5" role="radiogroup" aria-label="Dye">
              {p.dyes.map(hex => {
                const on = hex.toLowerCase() === p.dye.toLowerCase();
                return (
                  <button key={hex} role="radio" aria-checked={on} aria-label={`Dye ${hex}`} data-testid="play-dye"
                    onClick={() => p.onDye(hex)}
                    className={`${tablet ? 'h-14' : 'h-11'} min-w-0 flex-1 p-[2px]`}
                  >
                    <span
                      className={`block h-full w-full ${tablet ? 'rounded-[14px]' : 'rounded-[11px]'}`}
                      style={{ background: hex, boxShadow: on ? '0 0 0 2px var(--color-bg), 0 0 0 4px var(--color-text)' : undefined }}
                    />
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              <div className="contents" role="radiogroup" aria-label="Hand">
                {TRAY_TOOLS.map(t => {
                  const on = picked === t.id;
                  return (
                    <button key={t.id} onClick={() => setPicked(t.id)} role="radio" aria-checked={on} data-testid={`play-tool-${t.id}`}
                      className={`${tablet ? 'h-[72px] rounded-[16px] text-[16px]' : 'h-[52px] rounded-[14px] text-[15px]'} min-w-0 flex-1 font-medium transition-colors ${
                        on ? `border ${LIT}` : 'border border-white/10 bg-white/[0.04] text-text active:bg-white/10'
                      }`}>
                      {t.label}
                    </button>
                  );
                })}
              </div>
              <button onClick={p.onAllControls} aria-label="All controls" data-testid="play-all-controls"
                className={`flex flex-col ${tablet ? 'h-[72px] w-[72px] rounded-[16px]' : 'h-[52px] w-[52px] rounded-[14px]'} shrink-0 items-center justify-center gap-0.5 border border-white/10 bg-white/[0.04] text-text active:bg-white/10`}>
                <CirclePlus size={18} />
                <span className="text-[12px] font-medium leading-none">All</span>
              </button>
            </div>
          </div>
        ) : (
          <div className={`pointer-events-auto flex max-h-[80dvh] w-full max-w-[560px] flex-col rounded-t-[24px] pt-1.5 landscape:max-h-[90dvh] landscape:max-w-[880px] ${GLASS_SHEET}`}
            style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }} data-testid="play-sheet">
            {handle}
            {/*
              In landscape two columns, the sliders beside the looks and the
              buttons: stacked, a phone on its side had the sheet over all of
              the plate and the buttons a scroll below it.
            */}
            {saveName !== null && p.onSave && (
              <div className="px-4 pb-2">
                <PhoneSaveForm
                  value={saveName}
                  onValueChange={setSaveName}
                  replaceName={p.replaceName}
                  onReplace={p.onReplace}
                  songName={p.songName}
                  existingLooks={p.existingLooks}
                  onReplaceExisting={p.onReplaceExisting}
                  onSave={(name, desc, forSong) => { p.onSave?.(name, desc, forSong); setSaved(true); }}
                  onDone={() => setSaveName(null)}
                  prefix="play"
                  ariaLabel="Name for the new look"
                  glass
                />
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 landscape:grid landscape:grid-cols-2 landscape:content-start landscape:gap-x-6">
              <div>
              <TouchSlider glass label="Speed" setting="globalSpeed" {...rangeOf('globalSpeed')} value={s.globalSpeed ?? 0}
                display={readSetting('globalSpeed', s.globalSpeed ?? 0, rangeOf('globalSpeed').min, rangeOf('globalSpeed').max)} resetTo={p.lookValueOf?.('globalSpeed')} onChange={onSpeed} testId="play-slider-speed" />
              <TouchSlider glass label="Turbulence" setting="turbulenceScale" {...rangeOf('turbulenceScale')} value={s.turbulenceScale ?? 0}
                display={readSetting('turbulenceScale', s.turbulenceScale ?? 0, rangeOf('turbulenceScale').min, rangeOf('turbulenceScale').max)} resetTo={p.lookValueOf?.('turbulenceScale')} onChange={onTurbulence} testId="play-slider-turbulence" />
              <TouchSlider glass label="Swirl" setting="vorticityConfinement" {...rangeOf('vorticityConfinement')} value={s.vorticityConfinement ?? 0}
                display={readSetting('vorticityConfinement', s.vorticityConfinement ?? 0, rangeOf('vorticityConfinement').min, rangeOf('vorticityConfinement').max)} resetTo={p.lookValueOf?.('vorticityConfinement')} onChange={onSwirl} testId="play-slider-swirl" />
              <TouchSlider glass label="Soap" setting="surfactantFlow" {...rangeOf('surfactantFlow')} value={s.surfactantFlow ?? 0}
                display={readSetting('surfactantFlow', s.surfactantFlow ?? 0, rangeOf('surfactantFlow').min, rangeOf('surfactantFlow').max)} resetTo={p.lookValueOf?.('surfactantFlow')} onChange={onSoap} testId="play-slider-soap" />
              <div className="mb-1 flex items-center justify-between gap-2" data-testid="play-plate-scale">
                <span className="text-[13px] font-medium text-text-2">Scale</span>
                <div className="flex rounded-full border border-border-strong bg-black/45 p-0.5" role="radiogroup" aria-label="Scale">
                  {(['regular', 'macro'] as const).map(sc => {
                    const on = plateScaleOf(s) === sc;
                    return (
                      <button
                        key={sc}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        data-testid={`play-scale-${sc}`}
                        onClick={() => p.onSetting(withPlateScale(s, sc as PlateScale))}
                        className={`min-h-8 rounded-full px-3 text-[12px] font-medium ${on ? LIT : 'text-text-2'}`}
                      >
                        {sc === 'regular' ? 'Regular' : 'Macro'}
                      </button>
                    );
                  })}
                </div>
              </div>
              <TouchSlider glass label="Macro Zoom" setting="macroZoom" help="Zoom inside the current scale, 1× to 2×." {...rangeOf('macroZoom')} value={zoom}
                display={readSetting('macroZoom', zoom, rangeOf('macroZoom').min, rangeOf('macroZoom').max)} onChange={p.onZoom} testId="play-slider-zoom" />
              <TouchSlider glass label="Evolve Speed" setting="automateRate" {...rangeOf('automateRate')} value={s.automateRate ?? 0}
                display={readSetting('automateRate', s.automateRate ?? 0, rangeOf('automateRate').min, rangeOf('automateRate').max)} resetTo={p.lookValueOf?.('automateRate')} onChange={onEvolve} testId="play-slider-evolve" />
              </div>
              <div className="min-w-0">

              <div className="mb-1.5 mt-2.5 flex items-baseline justify-between landscape:mt-1">
                <span className="flex items-center gap-2 text-[14px] font-medium text-text">Looks <span className="text-muted"><SlideTray at={p.lookSlot ?? null} size={22} /></span></span>
                <span className="text-[12px] text-muted">swipe</span>
              </div>
              <div ref={stripRef} className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain px-4 pb-1" role="radiogroup" aria-label="Looks" data-testid="play-looks">
                {p.looks.map(l => {
                  const on = l.id === p.activeLookId;
                  const locked = isPackLocked(findPreset(l.id)?.pack);
                  return (
                    <button key={l.id} onClick={() => (locked ? openTierLock('moire', { itemName: l.name }) : p.onLook(l.id))} role="radio" aria-checked={on} data-testid="play-look-tile"
                      className="flex w-[84px] shrink-0 snap-start snap-always flex-col gap-1.5 text-left">
                      {/* Lit like every other chosen thing (PLAN 35a): the picture takes a lit ring and its name the lit chip. The picture is the look on the plate (PLAN 34b-6, lib/lookThumbs.ts), round as the desk's and the Looks sheet's chips are; a slide a flick, snapping one at a time (35g). */}
                      <span className="flex w-full justify-center py-1"><span className={`rounded-full ${on ? 'ring-2 ring-lit ring-offset-2 ring-offset-bg' : ''}`}><LookPicture lookId={l.id} swatch={l.swatch} size={60} /></span></span>
                      <span className={`w-full truncate rounded-[6px] px-1.5 text-[12px] ${on ? `${LIT} font-medium` : 'text-text-2'}`}>{l.name}</span>
                      {locked && <TierLockBadge label="Pro · Pack" className="self-start whitespace-nowrap" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex gap-2">
                <button onClick={() => p.onListen(!p.listening)} aria-pressed={p.listening} data-testid="play-follow"
                  className={`flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-[14px] border text-[14px] font-medium ${
                    p.listening ? LIT : 'border-white/10 text-text-2'
                  }`}>
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${p.listening ? (p.deaf ? 'bg-[#FBBF24]' : 'bg-accent') : 'bg-muted'}`} />
                  <span className="truncate">{p.listening && p.deaf ? 'Hearing nothing' : 'Follow the music'}</span>
                </button>
                <button onClick={() => p.onWander(!p.wandering)} aria-pressed={p.wandering} data-testid="play-wander"
                  className={`flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-[14px] border text-[14px] font-medium ${
                    p.wandering ? LIT : 'border-white/10 text-text-2'
                  }`}>
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${p.wandering ? 'bg-accent' : 'bg-muted'}`} />
                  <span className="truncate">Evolve</span>
                </button>
                {/* Keep full (PLAN 18a-22), the desk's switch beside Evolve: the dropper tops up a dish left running. */}
                <button onClick={() => p.onSetting({ keepFull: !s.keepFull })} aria-pressed={!!s.keepFull} data-testid="play-keepfull"
                  className={`flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-[14px] border text-[14px] font-medium ${
                    s.keepFull ? LIT : 'border-white/10 text-text-2'
                  }`}>
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${s.keepFull ? 'bg-accent' : 'bg-muted'}`} />
                  <span className="truncate">Keep full</span>
                </button>
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  onClick={() => p.onSetting({ stageMode: (s.stageMode ?? 0) > 0.5 ? 0 : 1 })}
                  aria-pressed={(s.stageMode ?? 0) > 0.5}
                  data-testid="play-stage-mode"
                  data-stage-keep=""
                  className={`flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-[14px] border text-[14px] font-medium ${
                    (s.stageMode ?? 0) > 0.5 ? LIT : 'border-white/10 text-text-2'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${(s.stageMode ?? 0) > 0.5 ? 'bg-accent' : 'bg-muted'}`} />
                  <span className="truncate">Stage mode</span>
                </button>
              </div>
              <div className="mt-2 flex gap-2">
                <button onClick={p.onShuffle} data-testid="play-sheet-shuffle"
                  className="h-12 min-w-0 flex-1 rounded-[14px] border border-white/10 text-[15px] font-medium text-text active:bg-white/10">Randomise</button>
                <button onClick={p.onClear} data-testid="play-clear"
                  className="h-12 min-w-0 flex-1 rounded-[14px] border border-white/10 text-[15px] font-medium text-text active:bg-white/10">Clear plate</button>
                {p.recording.supported && (
                  <button onClick={() => { void onClip(); }} data-testid="play-share"
                    className="h-12 min-w-0 flex-1 truncate rounded-[14px] bg-primary px-2 text-[15px] font-medium tabular-nums text-on-primary">{clipLabel}</button>
                )}
              </div>
              {p.recording.supported && <TurnPhoneNote shape={p.recording.shape ?? 'portrait'} testId="play-record-turn" className="mt-2" />}
              <div className="mt-2 flex gap-2 pb-1">
                <button
                  onClick={() => { setSheet(false); p.onAllControls(); }}
                  data-testid="play-sheet-all-controls"
                  className="flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-[14px] border border-white/15 bg-white/[0.04] px-3 text-[14px] font-medium text-text active:bg-white/10"
                >
                  <CirclePlus size={16} /> All controls
                </button>
                {p.onOpenAccount && (
                  <button onClick={() => { setSheet(false); p.onOpenAccount?.(); }} data-testid="play-sheet-account"
                    className="h-11 min-w-0 flex-1 rounded-[14px] border border-white/10 text-[14px] font-medium text-text active:bg-white/10">{signedOut ? 'Sign in' : 'Account'}</button>
                )}
              </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}, phonePlayEqual);
