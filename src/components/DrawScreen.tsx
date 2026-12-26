import type { CSSProperties, MutableRefObject, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PALETTE } from '../constants';
import { DEFAULT_LIQUID_TYPES, type VisualizerSettings } from '../types';
import { bottleSwatch, isClearLiquid } from '../lib/liquidColour';
import { PROJECTOR_LENS_SPECS, PROJECTOR_STAGE_MM } from '../lib/lens';
import { decodeOwnLens } from '../lib/lensFile';
import { projectorLensIdAt } from '../lib/lensUi';
import type { RemoteAction, RemoteState } from '../lib/remoteProtocol';
import type { RemoteStatus } from '../hooks/useRemoteLink';
import { isPadPicture, type PadPictureMessage } from '../lib/padPicture';
import { MARK_URL } from '../brand';
import { LIT } from './ui';
import { ToolGlyph } from './ui/ToolGlyph';
import { LensCap } from './ui/Playful';
import { LiveRemoteChip } from './LiveRemoteChip';
import { GuestsKill } from './GuestsControls';
import { AppToast } from './ui/AppToast';
import type { ToastItem } from '../app/useToast';
import { RemoteLinkBanner, RemoteNav, type RemoteView } from './RemoteChrome';
import { REMOTE_TOOLS, isLayingPadTool, toolGlyphId, type PadTool, type RemoteToolDef } from './remoteTools';

/**
 * Draw (PLAN §8-draw, the Desk v2 design's #3c phone and #3d iPad): the
 * remote's whole screen is the wall's pad.
 *
 * The remote had this already, as the Projectionist pad's Full button: a pad
 * the size of the screen with the tools and dyes as rows of chips under it.
 * The owner's design makes it the screen the remote opens on, with the dyes
 * down one edge and the tools down the other where the thumbs already are,
 * and the four buttons a performer reaches for without looking (Amount,
 * Lucky, Freeze, Blackout) along the bottom. The transport, the sequencer,
 * the mixer and the looks are still one tap away under Controls: the design
 * calls that the "Gig" remote, still valid, and not this screen's job.
 *
 * Nothing on the wire changed. Every touch is the pad message it always was
 * (`drop`, `blow`, `press`, `finger` at 30 Hz along a drag, 60 for a held
 * press), sent by RemoteControl's own pad handlers, which this screen is
 * handed rather than copying: two pads with two sets of throttles and press
 * repeats would drift apart the first time one of them was fixed.
 */

export type { PadTool };

/** The Amount slider's travel, as a multiple of a finger's own amount (see RemoteControl's padSend). */
export const DRAW_AMOUNT_MIN = 0.1;
export const DRAW_AMOUNT_MAX = 2;

/**
 * Phone or iPad, by the short side, the same test the phone layout uses
 * (`lib/phone.ts`: under 600 is a phone). Not the width: a phone held on its
 * side is 844 wide and still has a phone's 390 of height, which the iPad's
 * three-row grid would leave a 200 px plate in.
 *
 * `large` is the 13-inch iPad (1024 × 1366), either way up. Its short side is
 * 1024 with the page on its own and about 900 once Safari has taken its two
 * bars off the height, while the next size down is 834 at best, so the line is
 * drawn between them at 880.
 */
const LARGE_SHORT_SIDE = 880;
function useScreen(): { tablet: boolean; large: boolean; side: boolean } {
  const read = () => ({
    tablet: Math.min(window.innerWidth, window.innerHeight) >= 600,
    large: Math.min(window.innerWidth, window.innerHeight) >= LARGE_SHORT_SIDE,
    side: window.innerWidth > window.innerHeight,
  });
  const [screen, setScreen] = useState(read);
  useEffect(() => {
    const on = () => setScreen(read());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return screen;
}

/** A wall's shape as people say it: 16:9, 4:3; otherwise to two places. */
export function ratioName(aspect: number): string {
  const known: [number, number][] = [[16, 9], [16, 10], [4, 3], [3, 2], [5, 4], [1, 1], [21, 9], [9, 16], [10, 16], [3, 4]];
  for (const [w, h] of known) if (Math.abs(aspect - w / h) <= 0.01 * (w / h)) return `${w}:${h}`;
  return `${aspect.toFixed(2)}:1`;
}

/**
 * Whether the laptop's active projector lens is an equidistant fisheye dome
 * (matching `engine/pointer.ts` and `gpu/plate.ts`: off in photo mode, when
 * the camera pass runs, or in the tank's side view).
 */
function domeLensFocalMm(settings: Partial<VisualizerSettings> | undefined): number | null {
  if (!settings) return null;
  if (settings.renderStyle === 'photo' || (settings.camera ?? 0) > 0.001 || (settings.tank ?? 0) > 0.001) return null;
  const own = decodeOwnLens(settings.lensOwn);
  if (own) return own.actsOn === 'projector' && own.mapping === 'equidistant' ? Math.max(1, own.focalLengthMm) : null;
  return projectorLensIdAt(settings.lensType) === 'dome_fisheye' ? PROJECTOR_LENS_SPECS.dome_fisheye.focalLengthMm : null;
}

/** A picture older than this is a laptop that stopped drawing (a hidden window, an older build): the frame dims. */
const STALE_MS = 2000;

/**
 * The wall in Draw's frame: the laptop's picture, painted as it lands.
 *
 * By hand on a canvas, not through React: fifteen pictures a second through
 * state would re-render Draw, and through Draw all of RemoteControl, under
 * every finger. Decoding is latest-wins: while one picture decodes, only the
 * newest that arrived meanwhile waits, so a slow phone shows the wall late
 * by one picture rather than by a queue of them. The frame takes the
 * picture's shape (`onAspect`), which is the wall's, so a circle drawn on the
 * pad is a circle on a 4:3 wall too.
 */
function useWallPicture(sink: DrawScreenProps['pictureSink'], onAspect: (a: number) => void) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const aspectRef = useRef(onAspect);
  aspectRef.current = onAspect;
  useEffect(() => {
    let busy = false;
    let next: PadPictureMessage | null = null;
    let frames = 0;
    let at = 0;
    const decode = (m: PadPictureMessage) => {
      busy = true;
      const img = new Image();
      const done = (ok: boolean) => {
        const canvas = canvasRef.current;
        if (ok && canvas) {
          if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
          }
          canvas.getContext('2d')?.drawImage(img, 0, 0);
          frames++;
          at = performance.now();
          canvas.dataset.frames = String(frames);
          canvas.style.opacity = '1';
          aspectRef.current(m.aspect);
        }
        busy = false;
        if (next) { const n = next; next = null; decode(n); }
      };
      img.onload = () => done(true);
      img.onerror = () => done(false);
      img.src = m.src;
    };
    sink.current = (m) => {
      if (!isPadPicture(m)) return;
      if (busy) { next = m; return; }
      decode(m);
    };
    // A picture that stops coming is said, not passed off as the wall now.
    const stale = setInterval(() => {
      const canvas = canvasRef.current;
      if (canvas && frames > 0 && performance.now() - at > STALE_MS) canvas.style.opacity = '0.35';
    }, 500);
    return () => { sink.current = null; clearInterval(stale); };
  }, [sink]);
  return canvasRef;
}

export interface DrawScreenProps {
  connected: boolean;
  status: RemoteStatus;
  onRetry: () => void;
  /** The link's own words for why it is not linked yet (finding the laptop, a refused key). */
  waiting: string;
  /** What to do about it, under the words: in the iPhone app, Change laptop. */
  waitingAction?: ReactNode;
  state: RemoteState | null;
  lookName: string;
  tool: PadTool;
  setTool: (t: PadTool) => void;
  color: string | null;
  chooseColor: (hex: string) => void;
  liquid: string;
  chooseLiquid: (id: string) => void;
  layer: number;
  setLayer: (n: number) => void;
  layerCount: number;
  touchCount: number;
  amount: number;
  setAmount: (v: number) => void;
  /** Where the wall is: the pad handlers map a touch into this box. */
  wallRef: RefObject<HTMLDivElement | null>;
  /** Where RemoteControl hands the laptop's pictures (lib/padPicture.ts); Draw sets it while it is up. */
  pictureSink: MutableRefObject<((m: PadPictureMessage) => void) | null>;
  onPadDown: (e: ReactPointerEvent) => void;
  onPadMove: (e: ReactPointerEvent) => void;
  onPadUp: (e: ReactPointerEvent) => void;
  action: (a: RemoteAction) => void;
  undoToast?: ToastItem | null;
  onUndoToast?: () => void;
  onDraw?: () => void;
  onControls: () => void;
  /** The Songs screen: the Mac's set list and song shows (PLAN 12-ctl-1). */
  onSongs: () => void;
}

/** Glass over the plate (DESIGN-SYSTEM "Glass"): full-opacity type on a dark blur. */
const GLASS = 'border border-white/10 bg-[rgba(17,17,19,.78)] backdrop-blur-[16px]';

export function DrawScreen(p: DrawScreenProps) {
  const { tablet, large, side } = useScreen();
  /*
    A phone on its side has 390 of height. With the portrait bottom bar
    (Amount over the three buttons) the wall's frame was 316×178 on an
    844-wide screen (`npm run draw`); in one row it is a third larger.
    Upright, the bottom bar is 128 (Amount, the two 52 buttons, a 12 fade
    on top) and the pad and rails stop 8 above it.
  */
  const foot = side ? 76 : 136;
  // The wall's shape: 16:9 (the design's) until the laptop's first picture says otherwise.
  const [aspect, setAspect] = useState(16 / 9);
  const domeFocalMm = domeLensFocalMm(p.state?.settings);
  const isDome = domeFocalMm !== null;
  // On a square domemaster frame, round the border only when the equidistant
  // fisheye puts the entire plate inside the inscribed circle (r <= 0.5).
  const squareDome = isDome && Math.abs(aspect - 1) <= 0.02
    && (Math.atan((Math.SQRT1_2 * PROJECTOR_STAGE_MM) / domeFocalMm) * domeFocalMm) / PROJECTOR_STAGE_MM <= 0.5;
  const pictureRef = useWallPicture(p.pictureSink, (a) => {
    setAspect(prev => (Math.abs(prev - a) > 0.002 * prev ? a : prev));
  });
  const bottle = DEFAULT_LIQUID_TYPES.find(l => l.id === p.liquid);
  /*
    The ring a touch draws, in the dye it drops. Drawn by hand on the DOM, not
    from React state: a ring follows the finger at the pointer's own rate,
    120 Hz on an iPad, and a state change per move would re-render all of
    RemoteControl, sequencer and mixer included, under every finger.
  */
  const ringsRef = useRef<HTMLDivElement>(null);
  const rings = useRef(new Map<number, HTMLDivElement>());
  const [offlineTap, setOfflineTap] = useState(false);
  const offlineTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (offlineTimer.current) clearTimeout(offlineTimer.current); }, []);
  useEffect(() => { if (p.connected) setOfflineTap(false); }, [p.connected]);
  const dyesRef = useRef<HTMLDivElement>(null);
  const [dyeFade, setDyeFade] = useState<{ top: boolean; bottom: boolean }>({ top: false, bottom: false });
  const updateDyeFade = useCallback(() => {
    const el = dyesRef.current;
    if (!el) return;
    const top = el.scrollTop > 4;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setDyeFade(prev => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
  }, []);
  useEffect(() => {
    updateDyeFade();
    window.addEventListener('resize', updateDyeFade);
    return () => window.removeEventListener('resize', updateDyeFade);
  }, [updateDyeFade, tablet, side]);
  const dyeMask = dyeFade.top && dyeFade.bottom
    ? 'linear-gradient(to bottom, transparent, black 18px, black calc(100% - 26px), transparent)'
    : dyeFade.bottom
      ? 'linear-gradient(to bottom, black 0, black calc(100% - 26px), transparent)'
      : dyeFade.top
        ? 'linear-gradient(to bottom, transparent, black 18px, black 100%)'
        : undefined;
  const size = tablet ? 56 : 44;
  const ringFill = isLayingPadTool(p.tool) ? (p.color ?? bottle?.own ?? bottle?.color ?? '#ffffff') : null;
  const placeRing = (e: ReactPointerEvent, el: HTMLDivElement) => {
    const box = ringsRef.current!.getBoundingClientRect();
    el.style.transform = `translate(${e.clientX - box.left - size / 2}px, ${e.clientY - box.top - size / 2}px)`;
  };
  const down = (e: ReactPointerEvent) => {
    p.onPadDown(e);
    if (!p.connected) {
      setOfflineTap(true);
      if (offlineTimer.current) clearTimeout(offlineTimer.current);
      offlineTimer.current = setTimeout(() => setOfflineTap(false), 1500);
      return;
    }
    if (!ringsRef.current) return;
    const el = document.createElement('div');
    el.className = 'pointer-events-none absolute left-0 top-0 rounded-full border-2 border-white/90';
    el.style.width = el.style.height = `${size}px`;
    if (ringFill) el.style.background = `${ringFill}99`;
    el.dataset.testid = 'draw-ring';
    ringsRef.current.appendChild(el);
    rings.current.get(e.pointerId)?.remove();
    rings.current.set(e.pointerId, el);
    placeRing(e, el);
  };
  const move = (e: ReactPointerEvent) => {
    p.onPadMove(e);
    const el = rings.current.get(e.pointerId);
    if (el) placeRing(e, el);
  };
  const up = (e: ReactPointerEvent) => {
    p.onPadUp(e);
    rings.current.get(e.pointerId)?.remove();
    rings.current.delete(e.pointerId);
  };

  /*
    Blackout on touch is hold-to-snap, tap-to-fade (the design). The display
    has one blackout, a toggle that fades the dimmer over 1.1 s (App's
    toggleBlackout), and the protocol was to stay as it is, so a hold is the
    lighting desk's flash button: dark while the thumb is down, back when it
    lifts; a tap latches. It is a fade both ways, not a snap: a snap needs a
    message the display does not have yet (PLAN 8-draw-c).
  */
  const blackHeld = useRef<{ at: number; fromLit: boolean } | null>(null);
  const blackDown = (e: ReactPointerEvent) => {
    if (!p.connected) return;
    // A mouse let go off the button still lets go of the blackout.
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    const fromLit = !p.state?.blackout;
    blackHeld.current = { at: performance.now(), fromLit };
    if (fromLit) p.action('blackout-toggle');
  };
  const blackUp = () => {
    const held = blackHeld.current;
    blackHeld.current = null;
    if (!held || !p.connected) return;
    if (!held.fromLit) p.action('blackout-toggle');            // a tap on a dark wall brings it up
    else if (performance.now() - held.at >= 400) p.action('blackout-toggle');  // a hold lets go
  };
  const dark = !!p.state?.blackout;
  const frozen = p.state ? !p.state.isActive : false;

  const pad = (
    <div
      className="absolute inset-0 select-none"
      style={{ touchAction: 'none' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
      data-testid="remote-pad"
    >
      {/*
        The wall's box: the largest frame of the wall's shape (16:9 until the
        laptop's picture says) that fits, from the container's own
        size (cqw/cqh), because a phone's pad is tall and the wall is wide and
        neither the width nor the height alone gives the frame. A touch is
        mapped into this box, not the screen: on a portrait phone the old full
        pad squeezed the wall's width into 390 px and stretched its height over
        800, so a circle drawn came out on the wall as a flat ellipse.
      */}
      <div className={`pointer-events-none absolute flex items-center justify-center ${tablet ? 'inset-3' : 'inset-x-4 inset-y-0'}`} style={{ containerType: 'size' }}>
        <div
          ref={p.wallRef}
          className={`relative overflow-hidden border border-dashed ${squareDome ? 'rounded-full' : tablet ? 'rounded-lg' : ''} ${p.connected ? 'border-white/30' : 'border-white/10'}`}
          style={{ width: `min(100cqw, calc(100cqh * ${aspect}))`, aspectRatio: String(aspect) }}
          data-testid="draw-wall"
          data-aspect={aspect.toFixed(4)}
          data-shape={isDome ? 'dome' : 'rect'}
        >
          {/*
            The wall itself, stretched to the frame: the picture is the canvas
            the laptop drew, so where a finger is on it is the point the
            laptop maps onto the plate (`wall: true`). Gone while unlinked, so
            a last picture never stands in for a laptop that is not there.
          */}
          <canvas
            ref={pictureRef}
            className="absolute inset-0 h-full w-full transition-opacity duration-300"
            style={{ opacity: 0, visibility: p.connected ? 'visible' : 'hidden' }}
            data-testid="draw-picture"
            data-frames="0"
          />
          {isDome && !squareDome && (
            <div
              className="pointer-events-none absolute inset-0 rounded-full border border-dashed border-white/25"
              aria-hidden
              data-testid="draw-dome-guide"
            />
          )}
          {/* On the phone the dye rail lies over the frame's left edge, so the label starts past it; on a circular dome frame it centres at the top. */}
          <span className={`absolute font-mono text-[12px] text-muted [text-shadow:0_1px_2px_#000] ${
            squareDome ? 'left-1/2 top-3 -translate-x-1/2 whitespace-nowrap' : `top-2 ${tablet ? 'left-2.5' : 'left-11'}`
          }`}>
            {tablet ? `wall ${ratioName(aspect)}${isDome ? ' · dome' : ''} · every touch lands on the wall` : `wall ${ratioName(aspect)}${isDome ? ' · dome' : ''}`}
          </span>
          {!p.connected && (
            <span className={`pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-3 text-center transition-colors ${tablet ? 'px-6' : 'px-16'} text-[13px] ${offlineTap ? 'font-semibold text-warn' : 'text-text-2'}`}>
              <span data-testid="draw-waiting">{p.waiting}</span>
              {p.waitingAction}
            </span>
          )}
        </div>
      </div>
      <div ref={ringsRef} className="pointer-events-none absolute inset-0 overflow-hidden" />
    </div>
  );

  // `h` is '100%' on the large iPad, where the grid row sets the height.
  const dyes = (dye: number, h: number | string = dye) => (
    <>
      {PALETTE.map((c) => {
        const on = p.color?.toLowerCase() === c.hex.toLowerCase();
        return (
          <button
            key={c.hex}
            onClick={() => p.chooseColor(c.hex)}
            disabled={!p.connected}
            className="shrink-0 transition-transform active:scale-95 disabled:opacity-65"
            style={{ width: dye, height: h, borderRadius: 14, backgroundColor: c.hex, boxShadow: on ? '0 0 0 2px var(--color-bg), 0 0 0 4px var(--color-text)' : undefined }}
            title={c.name}
            aria-label={c.name}
            aria-pressed={on}
            data-testid="draw-dye"
          />
        );
      })}
      {/* The bottle with no dye in it: its own colour, or clear (the dashed tile, where the design's "+" sits). */}
      {bottle?.own && (
        <button
          type="button"
          onClick={() => p.chooseColor(bottle.own!)}
          disabled={!p.connected}
          aria-pressed={p.color?.toLowerCase() === bottle.own.toLowerCase()}
          className={`shrink-0 border-2 border-dashed disabled:opacity-65 ${p.color?.toLowerCase() === bottle.own.toLowerCase() ? 'border-text' : 'border-white/30'}`}
          style={{ width: dye, height: h, borderRadius: 14, backgroundColor: isClearLiquid(bottle) ? 'transparent' : bottle.own }}
          title={`Natural: ${bottle.name.toLowerCase()} with no dye`}
          aria-label={`Natural ${bottle.name}`}
          data-testid="draw-dye-natural"
        />
      )}
    </>
  );

  const tile = (t: RemoteToolDef, h: number | string, w?: number) => {
    const on = p.tool === t.id;
    const compact = w !== undefined;
    return (
      <button
        key={t.id}
        onClick={() => p.setTool(t.id)}
        disabled={!p.connected}
        title={t.hint}
        className={`flex shrink-0 flex-col items-center justify-center rounded-2xl disabled:opacity-65 ${compact ? 'gap-0.5' : ''} ${on ? LIT : `${GLASS} text-text`}`}
        style={{ height: h, width: w }}
        aria-pressed={on}
        data-testid={`draw-tool-${t.id}`}
      >
        <ToolGlyph id={toolGlyphId(t.id)} size={18} />
        <span className={compact ? 'text-[12px] font-medium leading-none' : 'mt-0.5 text-[13px] font-semibold leading-none'}>{t.label}</span>
        {!compact && <span className={`mt-0.5 text-[12px] ${on ? 'text-on-lit' : 'text-muted'}`}>{t.hint}</span>}
      </button>
    );
  };

  const amountRow = (w?: number) => (
    <label className="flex h-11 items-center gap-3" style={{ width: w }} data-testid="draw-amount">
      <span className="w-[64px] shrink-0 text-[14px] font-medium text-text-2">Amount</span>
      <input
        type="range"
        min={DRAW_AMOUNT_MIN}
        max={DRAW_AMOUNT_MAX}
        step={0.05}
        value={p.amount}
        onChange={(e) => p.setAmount(Number(e.target.value))}
        aria-label="Amount"
        className="ride-slider is-touch min-w-0 flex-1"
        style={{ '--fill': `${((p.amount - DRAW_AMOUNT_MIN) / (DRAW_AMOUNT_MAX - DRAW_AMOUNT_MIN)) * 100}%` } as CSSProperties}
      />
      <span className="w-11 shrink-0 rounded-xs bg-black/60 px-1 py-0.5 text-right font-mono text-[12px] text-text">{p.amount.toFixed(1)}×</span>
    </label>
  );

  const button = (label: string, onClick: () => void, id: string, opts: { h: number; on?: boolean; flex?: boolean } = { h: 52 }) => (
    <button
      onClick={onClick}
      disabled={!p.connected}
      className={`rounded-2xl px-5 text-[15px] font-semibold disabled:opacity-65 ${opts.flex ? 'flex-1' : ''} ${opts.on ? LIT : `${GLASS} text-text`}`}
      style={{ height: opts.h }}
      aria-pressed={opts.on}
      data-testid={id}
    >
      {label}
    </button>
  );
  const blackout = (h: number, flex: boolean) => (
    <button
      onPointerDown={blackDown}
      onPointerUp={blackUp}
      onPointerCancel={blackUp}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.action('blackout-toggle'); } }}
      disabled={!p.connected}
      className={`flex items-center justify-center gap-2 rounded-2xl border px-5 text-[15px] font-semibold disabled:opacity-65 ${flex ? 'flex-[2]' : 'min-w-[176px]'} ${
        dark ? 'border-live bg-live text-on-primary' : 'border-border-strong bg-[rgba(17,17,19,.78)] text-text'
      }`}
      style={{ height: h, touchAction: 'none' }}
      aria-pressed={dark}
      data-testid="draw-blackout"
    >
      <LensCap capped={dark} size={20} />
      {dark ? 'Dark' : 'Blackout'}
      {tablet && <span className={`text-[12px] font-normal ${dark ? 'text-on-primary' : 'text-live'}`}>hold</span>}
    </button>
  );
  const selectView = (next: RemoteView) => {
    if (next === 'controls') p.onControls();
    else if (next === 'songs') p.onSongs();
    else p.onDraw?.();
  };
  const touches = (
    <span className={`flex h-11 shrink-0 items-center rounded-full px-2.5 font-mono text-[12px] text-text-2 ${tablet ? '' : GLASS}`} data-testid="draw-touches">
      {p.touchCount} {p.touchCount === 1 ? 'touch' : 'touches'}
    </span>
  );
  const show = p.state?.sequencer?.name ?? null;
  const lookLabel = p.connected ? `${show ? `${show} · ` : ''}${p.lookName}` : null;
  const live = p.connected && <span className={`shrink-0 font-mono text-[12px] ${dark ? 'text-muted' : 'text-live'}`}>{dark ? 'dark' : 'live'}</span>;
  const safe = {
    paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)',
    paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)',
  };

  if (tablet) {
    /*
      #3d: the grid 104 | 1fr | 88 by 58 | 1fr | 92. Tools and the bottle on
      the left, the plate at the wall's proportions in the middle, the dyes on
      the right, Amount and the buttons along the bottom. The layer is a
      segmented control in the header because an iPad has the width for it.
    */
    const bottles = DEFAULT_LIQUID_TYPES.map((liq) => {
      const on = p.liquid === liq.id;
      return (
        <button
          key={liq.id}
          onClick={() => p.chooseLiquid(liq.id)}
          disabled={!p.connected}
          className={`flex h-11 shrink-0 items-center gap-1.5 rounded-[10px] border px-2 text-left text-[12px] font-medium disabled:opacity-65 ${on ? LIT : 'border-border bg-surface text-text-2'}`}
          title={liq.description}
          aria-pressed={on}
          data-testid={`draw-bottle-${liq.id}`}
        >
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/30" style={bottleSwatch(liq)} />
          <span className={large ? 'min-w-0 leading-[1.15]' : 'truncate'}>{liq.name}</span>
        </button>
      );
    });
    /*
      The 13-inch iPad, the one the owner runs a show from. The grid above was
      drawn for 1180 × 820, where the wall fills the middle. At 1366 × 1024 the
      same grid left 115 px empty above and below a 16:9 wall, while the last
      tool was cut in half, all eighteen bottles sat under it with nothing to
      say so, and eleven of the twenty-four dyes were off the bottom. In a dark
      room a control you must scroll to is a control you do not have. So here
      nothing scrolls: the bottles go in the empty band under the wall, the dyes
      go two across, and the rows stretch or give a little (never under 44, a
      fingertip) so the same page fits with Safari's bars on and off. The second
      column of dyes costs the wall 58 px of its 1150, the one thing given up.
    */
    return (
      <div
        className="fixed inset-0 z-50 grid bg-bg text-text"
        data-large={large ? 'true' : 'false'}
        style={{ ...safe, gridTemplateColumns: large ? '104px minmax(0, 1fr) 146px' : '104px 1fr 88px', gridTemplateRows: '58px 1fr 92px', overscrollBehavior: 'none' }}
        data-testid="remote-draw"
        data-linked={p.connected ? 'true' : 'false'}
        data-layout="tablet"
      >
        {/* On air from the Mac app (PLAN 37x-4d): over the plate's top edge, where a glance finds it. */}
        <div className="absolute left-1/2 top-[68px] z-10 flex -translate-x-1/2 flex-col items-center gap-2"><LiveRemoteChip state={p.connected ? p.state : null} action={p.action} /><GuestsKill touch className="bg-elevated" /></div>
        <header className="col-span-3 flex items-center gap-3 border-b border-border px-4">
          <img src={MARK_URL} alt="" className="h-5 w-5 shrink-0" draggable={false} />
          <RemoteNav view="draw" onSelect={selectView} compact />
          <RemoteLinkBanner
            connected={p.connected}
            status={p.status}
            onRetry={p.onRetry}
            lookText={lookLabel}
            lookTestId="draw-linked"
            compact
          />
          {live}
          {p.layerCount > 1 && (
            <div className="flex rounded-[10px] border border-border bg-surface p-0.5" role="group" aria-label="Layer" data-testid="draw-layers">
              {Array.from({ length: p.layerCount }, (_, i) => (
                <button
                  key={i}
                  onClick={() => p.setLayer(i)}
                  disabled={!p.connected}
                  className={`h-11 min-w-[44px] rounded-lg px-3.5 text-[12px] font-medium disabled:opacity-65 ${p.layer === i ? 'bg-active text-text' : 'text-muted'}`}
                  aria-pressed={p.layer === i}
                  data-testid={`draw-layer-${i}`}
                >
                  Layer {i + 1}
                </button>
              ))}
            </div>
          )}
          {p.connected && touches}
        </header>
        {large ? (
          <aside
            className="grid min-h-0 content-start gap-2 overflow-y-auto border-r border-border p-3"
            style={{ gridAutoRows: 'minmax(56px, 84px)' }}
            data-testid="draw-tools"
          >
            {REMOTE_TOOLS.map(t => tile(t, '100%'))}
          </aside>
        ) : (
          <aside className="flex min-h-0 flex-col gap-2 overflow-y-auto border-r border-border p-3" data-testid="draw-tools">
            {REMOTE_TOOLS.map(t => tile(t, 72))}
            <div className="mt-3 px-1 text-[12px] font-medium uppercase tracking-wider text-dim">Bottle</div>
            <div className="flex flex-col gap-2" data-testid="draw-bottles">{bottles}</div>
          </aside>
        )}
        {large ? (
          <main className="flex min-h-0 flex-col">
            <div className="relative min-h-0 flex-1">{pad}</div>
            <div
              className="grid shrink-0 gap-2 px-3 pb-3"
              style={{ gridTemplateColumns: `repeat(${side ? 9 : 6}, minmax(0, 1fr))` }}
              role="group"
              aria-label="Bottle"
              data-testid="draw-bottles"
            >
              {bottles}
            </div>
          </main>
        ) : (
          <main className="relative min-h-0">{pad}</main>
        )}
        {large ? (
          <aside
            className="grid min-h-0 grid-cols-2 content-start justify-center gap-2 overflow-y-auto border-l border-border p-3"
            style={{ gridAutoRows: 'minmax(44px, 56px)' }}
            data-testid="draw-dyes"
          >
            {dyes(56, '100%')}
          </aside>
        ) : (
          <aside className="flex min-h-0 flex-col items-center gap-2 overflow-y-auto border-l border-border py-3" data-testid="draw-dyes">
            {dyes(56)}
          </aside>
        )}
        <footer data-testid="draw-footer" className="col-span-3 flex items-center gap-4 border-t border-border px-6">
          {amountRow(420)}
          <div className="ml-auto flex gap-3">
            {button('Clear', () => p.action('clear'), 'draw-clear', { h: 56 })}
            {button(frozen ? 'Frozen' : 'Freeze', () => p.action(frozen ? 'play' : 'pause'), 'draw-freeze', { h: 56, on: frozen })}
            {blackout(56, false)}
          </div>
        </footer>
        <AppToast toast={p.undoToast ?? null} onAction={() => p.onUndoToast?.()} phone bottomClass="bottom-24" />
      </div>
    );
  }

  /*
    The layer tile lives in the header, beside the link, not at the foot of the
    tool rail. The Stir bar made the phone's tools eleven, and eleven tools and
    the layer at 48 tall with 4 between need 628 of rail; a 390 × 844 phone has
    564 between its two header rows and the bottom bar (`npm run draw` measured
    the layer 52 under the bar, 2 of 90 failing). Nothing honest finds 64 more:
    the tiles are already at the design system's 48 floor, two columns would
    take 68 off the wall's width, and trimming every pad and gap still leaves
    the column 30 short. The layer is not a tool either: it says which plate the
    strokes go to, as the iPad's layer row does in its header, so it sits with
    the link that names the look on that plate. In the rail the eleven tools
    then fit with the bottom bar's top fade 12 shorter (pt-3, the bar 128).
  */
  const layerTile = (
    <button
      onClick={() => p.setLayer((p.layer + 1) % p.layerCount)}
      disabled={!p.connected || p.layerCount < 2}
      className={`flex h-12 w-16 shrink-0 flex-col items-center justify-center rounded-2xl text-text disabled:opacity-65 ${GLASS}`}
      title={p.layerCount > 1 ? 'Step to the next plate' : 'The laptop has one plate'}
      data-testid="draw-layer"
    >
      <span className="text-[13px] font-semibold leading-none">L{p.layer + 1}</span>
      <span className="mt-0.5 text-[12px] leading-none text-muted">layer</span>
    </button>
  );

  /*
    #3c: the pad fills the area below the header, and the rails float on it as
    glass, out of the way of the wall's box in the middle. Keeping the header
    in a flex column above the pad container ensures the symmetric nav and link
    banner never overlap the dye rail, tool rail, or wall.
  */
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black text-text"
      style={{ ...safe, overscrollBehavior: 'none' }}
      data-testid="remote-draw"
      data-linked={p.connected ? 'true' : 'false'}
      data-layout="phone"
    >
      <header className={side ? 'flex shrink-0 items-center gap-2 px-3 py-1.5' : 'flex shrink-0 flex-col gap-1.5 px-3 pb-1.5 pt-2'}>
        {side ? (
          <>
            <RemoteNav view="draw" onSelect={selectView} compact />
            <RemoteLinkBanner
              connected={p.connected}
              status={p.status}
              onRetry={p.onRetry}
              lookText={lookLabel}
              lookTestId="draw-linked"
              compact
            />
            {live}
            {p.connected && touches}
            {layerTile}
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <RemoteNav view="draw" onSelect={selectView} compact />
              <span className="ml-auto" />
              {p.connected && touches}
            </div>
            <div className="flex items-center gap-2">
              <RemoteLinkBanner
                connected={p.connected}
                status={p.status}
                onRetry={p.onRetry}
                lookText={lookLabel}
                lookTestId="draw-linked"
              />
              {live}
              {layerTile}
            </div>
          </>
        )}
      </header>
      <div className="relative min-h-0 flex-1">
        {/* The wall's box sits between the header and the bottom bar. */}
        <div className="absolute inset-x-0 top-0" style={{ bottom: foot }}>{pad}</div>
        <div className="absolute left-1/2 top-2 z-10 flex -translate-x-1/2 flex-col items-center gap-2"><LiveRemoteChip state={p.connected ? p.state : null} action={p.action} /><GuestsKill touch className="bg-elevated" /></div>
        <div
          ref={dyesRef}
          onScroll={updateDyeFade}
          className="absolute left-3 top-1 flex w-11 flex-col gap-2 overflow-y-auto py-1"
          style={{ bottom: foot, scrollbarWidth: 'none', maskImage: dyeMask, WebkitMaskImage: dyeMask }}
          data-testid="draw-dyes"
        >
          {dyes(44)}
        </div>
        {/*
          47f-9: upright, the tools sit in a 4-column grid anchored above the
          bottom bar rather than one vertical column down the right edge. Once
          Vortex Rings returns there are twelve tools, and twelve 64 × 48 tiles
          with 4 px gaps need 620 px of rail where a 390 × 844 phone has 576
          below its header. A 4 × 3 grid is 268 × 152: the same height for
          eleven or twelve tools, 8 px above the footer (bottom: foot 136 vs
          the 128 px bar), 54 px clear of the left dye rail (x 110–378 vs 12–56), and
          below both a 16:9 wall (bottom ~519) and a 4:3 wall (~552), leaving
          the right edge of the wall uncovered. Sideways, the phone keeps the
          narrow vertical rail so the wall keeps its width.
        */}
        <div
          className={side
            ? 'absolute right-3 top-1 flex w-16 flex-col gap-1 overflow-y-auto py-1'
            : 'absolute right-3 grid grid-cols-[repeat(4,64px)] gap-1 overflow-y-auto'}
          style={side
            ? { bottom: foot, scrollbarWidth: 'none' }
            : { bottom: foot, maxHeight: `calc(100% - ${foot + 4}px)`, scrollbarWidth: 'none' }}
          data-testid="draw-tools"
        >
          {REMOTE_TOOLS.map(t => tile(t, 48, 64))}
        </div>
        <footer data-testid="draw-footer" className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent px-4 pb-3 ${side ? 'flex items-center gap-4 pt-3' : 'pt-3'}`}>
          {side ? <div className="min-w-0 flex-1">{amountRow()}</div> : amountRow()}
          <div className={side ? 'flex w-[320px] shrink-0 gap-2.5' : 'mt-2 flex gap-2.5'}>
            {button(frozen ? 'Frozen' : 'Freeze', () => p.action(frozen ? 'play' : 'pause'), 'draw-freeze', { h: 52, on: frozen, flex: true })}
            {blackout(52, true)}
          </div>
        </footer>
        <AppToast toast={p.undoToast ?? null} onAction={() => p.onUndoToast?.()} phone bottomClass={side ? 'bottom-24' : 'bottom-40'} />
      </div>
    </div>
  );
}
