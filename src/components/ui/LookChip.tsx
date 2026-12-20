import { memo, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useMidiTouch } from '../../hooks/useMidiTouch';
import { useLookFadeRing } from '../../lib/lookFadeRing';
import { useLookThumb } from '../../lib/lookThumbs';
import { MIDI_HIT } from './index';

/**
 * A look as a round chip: a picture of the look on the plate, its name on
 * hover (the desk) or a long press (the phone) (PLAN 34b-6), and, with
 * `labelled`, written under it (PLAN 34b-6c).
 *
 * What was asked (the owner, 2026-11-27): the preset lists took a ton of
 * room, each look a 48 px row of coloured slide mount and name; a round chip
 * showing a sample of the look on the canvas instead. On the owner's screen
 * the Cues panel is 270 px wide and held a set of 44 looks: 44 rows of 48 px,
 * 2,112 px to scroll through. As 40 px chips with 8 px between, five to a row,
 * they are 9 rows of 48 px, 432 px: the whole set on screen at once.
 *
 * The picture is a still, never a live view (lib/lookThumbs.ts says why):
 * a shipped look's `public/looks/<id>.webp`, or a saved look's 96 px thumb
 * taken from the plate once. Until a saved look has one, the chip shows the
 * look's two dyes, the swatch the slide mount used to show.
 *
 * States: `live` is ringed in the live red, `next` in the accent, the way the
 * rows were bordered. A controller's touch rings it as every learned control
 * is ringed (MIDI_HIT).
 *
 * The name: `title` for the desk's hover, a label of our own on a long press
 * for a touch screen (where there is no hover, and a long press is the
 * gesture a phone's own home screen uses to tell you what an icon is). The
 * long press also calls `onLongPress` (the desk opens the item's menu there,
 * as a right-click does), and the click a long press ends in is swallowed,
 * so reading a name never fires the look.
 */
export interface LookChipProps {
  /** The look whose picture to show (a preset id); null for none. */
  lookId: string | null | undefined;
  name: string;
  /** Two of the look's dyes, the fallback picture. */
  swatch: string;
  /** Diameter, px. */
  size?: number;
  state?: 'live' | 'next' | 'idle';
  /** Hover text; defaults to the name. */
  title?: string;
  /** Faded, as for a set item whose look is gone. */
  dim?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  onContextMenu?: (e: MouseEvent) => void;
  onLongPress?: () => void;
  midiKey?: string;
  testId?: string;
  pressed?: boolean;
  /** Radio selection when the chip sits in a pick-one look group (QA-33b-5). */
  checked?: boolean;
  /** Small marks over the chip's edge (a song note, a remove ×), positioned by the caller. */
  children?: ReactNode;
  /**
   * The name written under the chip, two lines at most, centred on it
   * (PLAN 34b-6c). The chip and its name then fill the cell the caller's grid
   * gives them; the marks in `children` stay on the chip's own edge.
   */
  labelled?: boolean;
  /** Set item id to watch for a filling fade ring (PLAN 55-11). */
  fadeItemId?: string | null;
  /** Look id to watch for a filling fade ring when not in a set item (PLAN 55-11). */
  fadeLookId?: string | null;
}

/** How long a touch is held before it reads as asking for the name, ms. */
export const LONG_PRESS_MS = 450;

export const LookChip = memo(function LookChip({ lookId, name, swatch, size = 40, state = 'idle', title, dim, onClick, onDoubleClick, onContextMenu, onLongPress, midiKey, testId, pressed, checked, children, labelled, fadeItemId, fadeLookId }: LookChipProps) {
  const still = useLookThumb(lookId);
  const hit = useMidiTouch(midiKey ?? null);
  const fadeProgress = useLookFadeRing(fadeItemId, fadeLookId);
  const [naming, setNaming] = useState(false);
  const timer = useRef<number | null>(null);
  const longPressed = useRef(false);
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (!naming) return;
    const t = window.setTimeout(() => setNaming(false), 1600);
    return () => window.clearTimeout(t);
  }, [naming]);
  const cancel = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; } };
  const ring = fadeProgress !== null ? 'ring-2 ring-live/25 ring-offset-2 ring-offset-bg'
    : state === 'live' ? 'ring-2 ring-live ring-offset-2 ring-offset-bg'
    : state === 'next' ? ''
    : 'ring-1 ring-white/10 hover:ring-white/40';
  const fadeBox = size + 8;
  const fadeRadius = size / 2 + 3;
  const fadeCirc = 2 * Math.PI * fadeRadius;
  const chip = (
    <span className={`${labelled ? '' : 'group '}relative inline-flex shrink-0`} style={{ width: size, height: size }}>
      <button
        type="button"
        onClick={() => { if (longPressed.current) { longPressed.current = false; return; } onClick?.(); }}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
        onPointerDown={(e) => {
          longPressed.current = false;
          if (e.pointerType === 'mouse') return;
          cancel();
          timer.current = window.setTimeout(() => {
            timer.current = null;
            longPressed.current = true;
            setNaming(true);
            onLongPress?.();
          }, LONG_PRESS_MS);
        }}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        title={title ?? name}
        role={checked !== undefined ? 'radio' : undefined}
        aria-checked={checked}
        aria-pressed={checked !== undefined ? undefined : pressed}
        data-testid={testId}
        data-state={state}
        data-fade-progress={fadeProgress !== null ? fadeProgress.toFixed(2) : undefined}
        data-midi-hit={hit ? 'true' : undefined}
        className={`block h-full w-full overflow-hidden rounded-full transition-shadow duration-[120ms] [-webkit-touch-callout:none] select-none ${ring} ${hit ? MIDI_HIT : ''} ${dim ? 'opacity-40' : ''}`}
        style={state === 'next' && fadeProgress === null
          ? { background: swatch, outline: '2px dashed var(--color-accent)', outlineOffset: '2px' }
          : { background: swatch }}
      >
        {still && <ChipImage src={still} />}
        {/* The name in the chip's own text, for a screen reader and for anything that reads the list (the checks, the remote's DOM): drawn only on hover or a hold. */}
        <span className="sr-only">{name}</span>
      </button>
      {fadeProgress !== null && (
        <svg
          aria-hidden="true"
          width={fadeBox}
          height={fadeBox}
          viewBox={`0 0 ${fadeBox} ${fadeBox}`}
          className="pointer-events-none absolute -inset-1"
        >
          <circle
            cx={fadeBox / 2}
            cy={fadeBox / 2}
            r={fadeRadius}
            fill="none"
            stroke="var(--color-live)"
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray={fadeCirc}
            strokeDashoffset={fadeCirc * (1 - fadeProgress)}
            transform={`rotate(-90 ${fadeBox / 2} ${fadeBox / 2})`}
          />
        </svg>
      )}
      {children}
      {state === 'live' && (
        <span
          aria-hidden
          data-chip-badge="live"
          className="pointer-events-none absolute -left-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-bg bg-live"
        />
      )}
      {state === 'next' && (
        <span
          aria-hidden
          data-chip-badge="next"
          className="pointer-events-none absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-xs border border-accent-border bg-bg font-mono text-[11px] leading-none text-accent-text"
        >▸</span>
      )}
      {naming && (
        <span
          role="status"
          className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md border border-border-strong bg-elevated px-2 py-1 text-[13px] text-text shadow-lg"
          data-testid={testId ? `${testId}-name` : undefined}
        >{name}</span>
      )}
    </span>
  );
  if (!labelled) return chip;
  /*
    The name under the picture (PLAN 34b-6c). The owner, 2026-12-14: the
    chips alone, 40 px and nameless, were too small to pick from and the names
    were missed. A name you have to hover for is one you cannot read across a
    set of 48 looks while a song is playing; a picture is recognised, a name is
    recalled, and with both under the eye a pick needs neither. So the name is
    printed, 12 px (the desk's smallest words, `npm run readable`), centred,
    two lines at most so a long name wraps rather than widening the cell, and
    aria-hidden: the chip's own button already says it to a screen reader, and
    saying it twice would read every look's name twice. The hover group moves
    out to the cell, so the chip's marks show on hovering the name as well.
  */
  return (
    <span className="group flex w-full min-w-0 flex-col items-center gap-1" data-testid={testId ? `${testId}-cell` : undefined}>
      {chip}
      <span aria-hidden className={`line-clamp-2 w-full break-words text-center text-[12px] font-medium leading-[1.2] ${state === 'idle' ? 'text-text-2' : 'text-text'} ${dim ? 'opacity-65' : ''}`} data-testid={testId ? `${testId}-label` : undefined}>{name}</span>
    </span>
  );
});

/** The chip's picture alone, for inside another control (the phone's look button): no button of its own. */
export const LookPicture = memo(function LookPicture({ lookId, swatch, size = 36 }: { lookId: string | null | undefined; swatch: string; size?: number }) {
  const still = useLookThumb(lookId);
  return (
    <span aria-hidden className="inline-block shrink-0 overflow-hidden rounded-full ring-1 ring-white/10" style={{ width: size, height: size, background: swatch }}>
      {still && <ChipImage src={still} />}
    </span>
  );
});

/**
 * The picture itself, gone if it will not load, so the swatch behind it shows
 * instead of a broken-image mark: a look shipped before its still is rendered
 * (`npm run lookstills`), or a build served without `public/looks/`.
 */
function ChipImage({ src }: { src: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (failed === src) return null;
  return <img src={src} loading="lazy" alt="" draggable={false} onError={() => setFailed(src)} className="block h-full w-full object-cover" />;
}
