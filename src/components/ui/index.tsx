import { memo, useContext, useEffect, useRef, useState, type ReactNode, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Info as InfoIcon } from 'lucide-react';
import { useMidiTouch } from '../../hooks/useMidiTouch';
import { useEscape } from '../../hooks/useEscape';
import { PortalBody } from '../portalBody';
import { curveOf, handValueAt, travelOf } from '../../lib/midi';
import { KNOB_PX, onRing, ringTravel } from '../../lib/knobDrag';
import { helpFor } from '../../lib/controlHelp';
import { useControlTip } from './ControlTip';
import { groupOfSetting, paceOf } from '../../lib/settingsMap';
import { Hare, PaceTrack, Snail } from './Pace';
import { SlideMount } from './Playful';
import type { VisualizerSettings } from '../../types';

/**
 * The desk's vocabulary.
 *
 * Every screen is composed from these, so a size or a colour is decided once
 * here rather than re-typed into each panel. The values come from
 * `tokens.css`; this file is only how they are put together.
 *
 * Three rules from the design system that the code has to keep, because they
 * are the difference between a web app and something played in a dark room:
 *
 *   1. Only three chromatic colours, and each means one thing — violet is
 *      cued/next/selected, red is live-now/destructive, green is connected.
 *      Everything else is grey. A violet used for decoration makes the one
 *      that means "this is next" stop reading.
 *   2. Hairlines, not fills. Panels separate with a 1px border at 8% white;
 *      background steps are reserved for interactive state.
 *   3. Nothing clickable under 32px on a desk or 48px under a thumb.
 *
 * And one look for on (PLAN 35a, 2026-10-24). The owner, with the Video
 * panel open and a loop playing: "I really can't tell what buttons are
 * turned on/off." Load loop, Camera, Window and Off were four identical
 * grey buttons, and across the app a chosen or switched-on control was
 * drawn nine ways: a white fill, a white tint at 5 to 15%, a brighter
 * border, an amber, a raw purple, the accent, the active grey (1.19:1
 * against the panel, the shared Segmented's own), a text colour alone, or
 * nothing. Each panel's way was legible to whoever drew it and to nobody
 * reading the next panel. So on is `lit`, a solid violet with white text,
 * everywhere: the chosen segment, the pressed button (`pressed` below and
 * `LIT` for a button that cannot be a Button). The switch's track keeps the
 * accent, the same violet a step brighter: no text sits on a track, and
 * against the off track the accent is 3.5:1 where lit would be 2.9. White
 * stays the one primary action on a surface, red is only live-now
 * (recording, blacked out), green only connected. `npm run switches` holds
 * every control that says a state to 3:1 between on and off, and `npm run
 * states` fails a button drawn by a state it does not say.
 */

/**
 * A hand-built button that is on: for a row whose shape a Button cannot take
 * (a tile with a swatch, a loop row, a chip in a grid). Put it in the on
 * branch with `aria-pressed` (or `aria-selected` in a tablist) beside it,
 * and leave the off branch quiet. 3.47:1 against elevated.
 */
export const LIT = 'border-lit bg-lit text-on-lit';

/**
 * On, where on means live now: blacked out, recording. A solid red with dark
 * text, never a red tint (a 20% red over the panel is 1.0:1 against the grey
 * beside it in light, the same button to a glance).
 */
export const LIVE = 'border-live bg-live text-bg';

// ── Keyboard chip ────────────────────────────────────────────────────

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-xs bg-active px-1.5 py-0.5 font-mono text-[12px] font-medium text-muted">
      {children}
    </kbd>
  );
}

// ── Button ───────────────────────────────────────────────────────────

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
/** Lit, for a button that is on: what `pressed` draws in place of the variant. */
const BUTTON_PRESSED = 'border border-lit bg-lit text-on-lit hover:opacity-90';
/** And for one whose on is live now (Blackout, recording): solid red. */
const BUTTON_LIVE = 'border border-live bg-live text-bg hover:opacity-90';

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary:   'bg-primary text-on-primary hover:opacity-90',
  secondary: 'border border-border-strong text-text-2 hover:bg-hover',
  danger:    'border border-live-border text-live hover:bg-live-bg',
  ghost:     'text-muted hover:bg-hover hover:text-text',
};

export const Button = memo(function Button({
  children, onClick, variant = 'secondary', kbd, height = 40, full, title, disabled, testId, icon, midiKey, pressed, live = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  /**
   * The shortcut. Every key action says its key, in the hover title and to a
   * screen reader (aria-keyshortcuts), not on the button: as a chip inside it
   * the key crowded the label, and on Save sat on the dirty dot (the owner,
   * 2026-10-24: "hover over is probably better for descriptions and shortcut
   * hints").
   */
  kbd?: string;
  height?: number;
  full?: boolean;
  title?: string;
  disabled?: boolean;
  testId?: string;
  icon?: ReactNode;
  /** What a controller hits to press this, so the button lights when it does. */
  midiKey?: string | null;
  /**
   * A button that stays on (a mode, a hold): lit while true, the variant
   * while false, and it says so to a screen reader and to `npm run switches`.
   * Leave it undefined for a button that only does something once.
   */
  pressed?: boolean;
  /** Pressed means live now (blacked out, recording): red rather than lit. */
  live?: boolean;
}) {
  const hit = useMidiTouch(midiKey ?? null);
  return (
    <button
      onClick={onClick}
      title={kbd ? `${title ?? (typeof children === 'string' ? children : 'Shortcut')} (${kbd})` : title}
      aria-keyshortcuts={kbd}
      disabled={disabled}
      aria-pressed={pressed}
      data-testid={testId}
      data-midi-hit={hit ? 'true' : undefined}
      style={{ height }}
      className={`inline-flex items-center justify-center gap-2 rounded-md px-4 transition-colors duration-[120ms] disabled:opacity-65 ${
        full ? 'w-full' : ''
      } ${pressed ? (live ? BUTTON_LIVE : BUTTON_PRESSED) : BUTTON_VARIANT[variant]} ${hit ? MIDI_HIT : ''}`}
    >
      {icon}
      <span className={`${variant === 'primary' ? 'text-[14px]' : 'text-[13px]'} font-medium`}>{children}</span>
    </button>
  );
});

// ── Segmented control ────────────────────────────────────────────────

function SegmentedInner<T extends string | number>({
  value, options, onChange, height = 36, testId, compact = false, divideBefore, tight = false, fill = false, settingKey, disabled = false, label, chips,
}: {
  value: T;
  /** [id, text], [id, text, kbd], or [id, text, kbd or undefined, title]: the title is the hover text for a segment whose text is short (a stop of Auto Spin, PLAN 35a-2). */
  options: readonly (readonly [T, string] | readonly [T, string, string] | readonly [T, string, string | undefined, string])[];
  onChange: (v: T) => void;
  height?: number;
  testId?: string;
  /**
   * Tighter, for a row that has to share its line: below 1536 the padding
   * narrows and the key letters step back into the tooltip, and below 1280
   * the labels drop to 12px. Perform's nine tools next to the dye tray pushed
   * Freeze and Drain off a 1024 screen without it; and once the middle column
   * stopped growing to fit, the full-size row ran 70px past it at 1280 and
   * the rides column was painted over the Amount chip.
   *
   * And a compact row wraps inside its own box rather than run past the
   * column it is in. Spin (PLAN.md §22) made the desks' tools ten, and at
   * 1024 the row measured 454 px in a middle column of 408: the rides column
   * was painted over Magnet and Spin. Two lines of tools cost the preview
   * one button's height at that width and nothing at 1280 and up, where the
   * ten fit on one (481 px in 664).
   */
  compact?: boolean;
  /**
   * A hairline before this option, for a switch whose options are two kinds
   * of thing kept in one row with a rule between (the desk's layouts and its
   * Sequence screen were, before the tabs were the owner's).
   */
  divideBefore?: T;
  /** Narrower items, for a header that has to fit at 1024. */
  tight?: boolean;
  /**
   * Across the whole of its row, the options sharing it evenly and narrowing
   * with it: the cue list's Fade, which at 15px a side per option ran its 8s
   * past a 272px column.
   */
  fill?: boolean;
  settingKey?: keyof VisualizerSettings;
  disabled?: boolean;
  label?: string;
  chips?: ReactNode;
}) {
  const hit = useMidiTouch(settingKey ? `setting:${String(settingKey)}` : null);
  const bar = (
    <div
      className={`${fill ? 'flex w-full min-w-0' : 'inline-flex'} items-center rounded-md border border-border bg-elevated p-0.5 ${compact ? 'max-w-full flex-wrap' : ''} ${hit ? MIDI_HIT : ''}`}
      role="tablist"
      data-testid={testId}
      data-midi-hit={hit ? 'true' : undefined}
      data-group={groupOfSetting(settingKey ? String(settingKey) : null)}
    >
      {options.map(([id, text, kbd, title]) => (
        <span key={id} className="contents">
        {divideBefore === id && <span className="mx-1 h-5 w-px shrink-0 bg-white/10" aria-hidden />}
        <button
          key={id}
          role="tab"
          aria-selected={value === id}
          disabled={disabled}
          onClick={() => onChange(id)}
          style={{ height: height - 4 }}
          data-testid={testId ? `${testId}-${id}` : undefined}
          // The key in the hover title, never on the segment (see Button's kbd).
          title={kbd ? `${title ?? text} (${kbd})` : title}
          aria-keyshortcuts={kbd}
          className={`inline-flex items-center gap-1.5 rounded-sm ${fill ? 'min-w-0 flex-1 justify-center px-1 text-[12px]' : compact ? 'px-1.5 text-[12px] xl:text-[13px] 2xl:px-4' : tight ? 'px-2.5 text-[13px] xl:px-3.5' : 'px-4 text-[13px]'} font-medium transition-colors duration-[120ms] disabled:opacity-60 ${
            value === id ? 'bg-lit text-on-lit' : 'text-muted hover:bg-hover hover:text-text-2'
          }`}
        >
          {text}
        </button>
        </span>
      ))}
    </div>
  );
  if (!label) return bar;
  return (
    <div className="mb-3 flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[13px] font-medium text-text-2">{label}</div>
        {chips}
      </div>
      {bar}
    </div>
  );
}
export const Segmented = memo(SegmentedInner) as typeof SegmentedInner;

// ── Tag ──────────────────────────────────────────────────────────────

export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'live' | 'next' | 'neutral' }) {
  const cls = tone === 'live' ? 'bg-live-bg text-live'
    : tone === 'next' ? 'bg-accent-bg text-accent-text'
    : 'bg-active text-muted';
  return <span className={`rounded-xs px-1.5 py-0.5 text-[12px] font-medium ${cls}`}>{children}</span>;
}

// ── Touched by the controller ────────────────────────────────────────

/*
  What a control looks like the moment a pad fires it.

  White, not a colour. The design system gives each of its three chromatic
  colours exactly one meaning — violet is cued, red is live, green is connected
  — and a fourth meaning painted in one of them would make that one stop
  reading. White is the system's "this is the thing", and a ring is the one
  decoration that does not move anything: a row that grew or shifted on every
  pad press would make a cue list jump around under a hand reaching for it.

  Sized to be seen across a room rather than admired up close. It is on for
  about a quarter of a second, which is long enough to catch out of the corner
  of an eye and short enough that four pads in a bar do not smear into one.
*/
export const MIDI_HIT = 'ring-2 ring-text ring-offset-1 ring-offset-bg';

/**
 * A dye, as a square you can press — and that lights when a pad presses it.
 *
 * One component for the desk's tray and the bench's grid, which draw the same
 * thing at different sizes, because the flash has to be identical in both: an
 * operator learning which pad is which should not have to learn it twice.
 */
export interface SwatchProps extends Keyed {
  hex: string;
  selected: boolean;
  onClick: () => void;
  midiKey?: string | null;
  className?: string;
  /** The colour of the ring's inner gap, so the selection reads on either background. */
  gap?: string;
  title?: string;
  testId?: string;
}

export const Swatch = memo(function Swatch({ hex, selected, onClick, midiKey, className = '', gap = 'var(--color-bg)', title, testId }: SwatchProps) {
  const hit = useMidiTouch(midiKey ?? null);
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title ?? hex}
      role="radio"
      aria-checked={selected}
      data-testid={testId}
      data-midi-hit={hit ? 'true' : undefined}
      className={`rounded-md transition-transform active:scale-95 ${className} ${hit ? MIDI_HIT : ''}`}
      style={{
        background: hex,
        boxShadow: selected ? `0 0 0 2px ${gap}, 0 0 0 3px #FAFAFA` : undefined,
      }}
    />
  );
});

// ── Status pill ──────────────────────────────────────────────────────

/** Exclamation triangle glyph shared by `StatusDot` and the phone's `No sound` chip (PLAN 55-15, 55-15b). */
export function AttentionGlyph() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden>
      <path d="M6 1.5L10.8 10H1.2L6 1.5Z" />
      <path d="M6 5v2.2" />
      <circle cx="6" cy="8.7" r="0.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export const StatusDot = memo(function StatusDot({
  on, label, short, tone = 'ok', level, testId, labelTestId, onClick, title, tight = false,
}: {
  on: boolean;
  label: string;
  /** What it says where there is little room; the label when absent. */
  short?: string;
  /** `ok` = connected, `live` = recording/on-air, `attention` = needs setup. */
  tone?: 'ok' | 'live' | 'attention';
  /** Optional 0..1 level shown as a bar inside an active pill. */
  level?: number;
  testId?: string;
  /** Optional `data-testid` placed on a single label span (e.g. `no-sound-chip`). */
  labelTestId?: string;
  /** Little room: the header has measured that full labels/padding do not fit (DeskHeader). */
  tight?: boolean;
  /**
   * What clicking it opens. A status indicator that reports a thing you cannot
   * reach is half a control: the MIDI pill said "no controller" all evening
   * with no way from there to the screen that would connect one.
   */
  onClick?: () => void;
  title?: string;
}) {
  /*
    Pills that carry their state in shape, surface, and words (PLAN 55-15).

    6 px dots over 11 px labels fell below the small-field colour threshold in
    a dark room and left on vs off to hue alone. Off pills now sit in a dashed
    hollow outline with no fill; active pills carry a solid border, tinted
    fill, a bar/recording shape (or live level bar when provided), and state
    words ("Wall on", "Video on", the MIDI board's name); "No sound" /
    attention pills use the warn tone and an exclamation glyph. Every pill
    stays at 12 px text and 24 px height in a horizontal row, even when tight.
  */
  const attention = tone === 'attention' || (!on && /^no sound/i.test(label));
  const fullLabel = on && (label === 'Wall' || label === 'Video') ? `${label} on` : label;
  const smallLabel = short ?? fullLabel;
  const pillTone = attention
    ? 'border-warn/60 bg-warn/15 text-warn hover:bg-warn/25'
    : on
      ? (tone === 'live'
          ? 'border-live-border bg-live-bg text-live hover:bg-live-bg'
          : 'border-ok/45 bg-ok/15 text-text hover:bg-ok/25')
      : 'border-dashed border-border-strong bg-transparent text-dim hover:bg-hover hover:text-text-2';
  const indicator = attention ? (
    <AttentionGlyph />
  ) : on ? (
    tone === 'live' ? (
      <span className="h-2 w-2 shrink-0 rounded-[2px] bg-live" aria-hidden />
    ) : level !== undefined ? (
      <span
        className="inline-flex h-2 w-4 shrink-0 overflow-hidden rounded-full bg-bg/60"
        data-level={Math.max(0, Math.min(1, level)).toFixed(2)}
        aria-hidden
      >
        <span
          className="h-full rounded-full bg-ok"
          style={{ width: `${Math.round(Math.max(0.1, Math.min(1, level)) * 100)}%` }}
        />
      </span>
    ) : (
      <span className="h-2.5 w-1 shrink-0 rounded-full bg-ok" aria-hidden />
    )
  ) : null;
  const body = (
    <>
      {indicator}
      {tight ? (
        <span className="text-[12px] font-medium leading-none" data-testid={labelTestId}>{smallLabel}</span>
      ) : labelTestId && smallLabel === fullLabel ? (
        <span className="text-[12px] font-medium leading-none" data-testid={labelTestId}>{fullLabel}</span>
      ) : (
        <>
          <span className="text-[12px] font-medium leading-none min-[1100px]:hidden">{smallLabel}</span>
          <span className="hidden text-[12px] font-medium leading-none min-[1100px]:inline" data-testid={labelTestId}>{fullLabel}</span>
        </>
      )}
    </>
  );
  const shape = `inline-flex h-6 min-w-6 shrink-0 flex-row items-center justify-center whitespace-nowrap rounded-full border transition-colors ${tight ? 'gap-1 px-1' : 'gap-1.5 px-2.5'} ${pillTone}`;
  const tip = title ?? `${fullLabel}: ${on ? 'yes' : 'no'}`;
  if (!onClick) {
    return (
      <span className={shape} data-testid={testId} title={tip}>{body}</span>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      title={tip}
      className={shape}
    >
      {body}
    </button>
  );
});

// ── Ride slider ──────────────────────────────────────────────────────

export interface SliderProps extends Keyed {
  label: string;
  value: number; min: number; max: number; step?: number;
  onChange: (v: number) => void;
  /** What the value chip reads — a percentage, a multiplier, whatever suits. */
  display: string;
  /** The MIDI CC it is learned to, if any. */
  cc?: number | null;
  /** The Dimmer fills white; every other ride fills violet. */
  white?: boolean;
  touch?: boolean;
  testId?: string;
  /** The setting a controller moves to reach this, so its CC lights when one does. */
  midiKey?: string | null;
  /** Where a double-click puts it back to: the look's own value (PLAN.md 8c), as a knob does. */
  resetTo?: number;
  /** What it does, one line. A setting's own line is found by `midiKey`. */
  help?: string;
  /**
   * The name, the travel and the value on one line, for a strip that has to
   * show all of itself in a short column (the desk's Rides). Ignored on touch,
   * where the 48 px rule needs the full row.
   */
  dense?: boolean;
  /** Disable the slider when a parent mode is off (e.g. phone's Show, Evolve, Spin, or a string reason). */
  disabled?: boolean | string;
  /** Visually grey the ride while keeping its value visible and adjustable (e.g. Dimmer during Blackout, PLAN 55-25). */
  muted?: boolean | string;
}

export const Slider = memo(function Slider({ label, value, min, max, step, onChange, display, cc, white, touch, testId, midiKey, resetTo, help, dense, disabled = false, muted = false }: SliderProps) {
  /*
    The travel is not always the value.

    Speed's range is 0–0.3 and thirty of the thirty-two looks are at or below
    0.08, so on a linear throw the whole of the plate's usable tempo was the
    bottom quarter and the median look sat at 10% of the way along. `curveOf`
    (`lib/midi.ts`) gives the control an exponent — the stored value is
    untouched, so a look means what it always meant — and the desk, the phone
    and a MIDI fader all bend the same way. `midiKey` is the setting's name
    here, which is what the curve is looked up by.
  */
  /*
    The desk names a ride `setting:globalSpeed`, not `globalSpeed`.

    `midiKey` is what a controller reaches this by, and its settings are
    prefixed to keep them apart from `preset:`, `action:` and `dye:`. Looked
    up unprefixed it matched nothing, so `curveOf` returned 1 and the Speed
    ride on the Perform desk was the one control that did *not* get the
    curved travel — handle hard against the left stop at a value the curve
    would put a third of the way along. The panel and the phone were right
    and the desk was wrong, which is the hardest kind of wrong to notice.
  */
  const bareSettingKey = midiKey?.startsWith('setting:') ? midiKey.slice('setting:'.length) : midiKey;
  /*
    The curve by the bare name, not `settingKey`, which is only a setting MIDI
    can learn: a panel dial with a curve of its own (`PANEL_CURVES`, such as
    Gel Speed's, widened to 30 rpm) pinned to a desk would otherwise ride a
    straight throw with the look's value hard against the left stop.
  */
  const curve = bareSettingKey ? curveOf(bareSettingKey as keyof VisualizerSettings) : 1;
  const at = curve === 1 ? (value - min) / (max - min) : travelOf(value, min, max, curve);
  const pct = at * 100;
  /*
    A fader already moves this bar — both go through the same number. What it
    does not show is *which* of ten rides the hand is on, which is the question
    when a strip is full and a knob is unlabelled. So the CC chip lights while
    the control is being moved, and the bar is left alone: a strip where every
    ride jumped on every message would be unreadable.
  */
  const hit = useMidiTouch(midiKey ?? null);
  /*
    The name is whole on a fader, so the card is only what the name cannot
    say. On a phone there is no hover: the name is the button, and a tap on
    it (or a hold, which a touch browser sends as the same click) opens it.
  */
  const line = help ?? helpFor(midiKey);
  const reason = typeof disabled === 'string' ? disabled : undefined;
  const mutedReason = typeof muted === 'string' ? muted : undefined;
  const greyed = !!(disabled || muted);
  const labelDisplay = disabled ? 'Off' : display;
  const tip = useControlTip({
    name: label, help: line, value: disabled ? (reason ? 'Off' : undefined) : display,
    disabled: disabled === true,
    hint: mutedReason ?? reason ?? (!touch && !disabled && resetTo !== undefined ? 'Double-click for the look\'s value' : undefined),
  });
  const track = (
    <PaceTrack settingKey={bareSettingKey} at={Math.max(0, Math.min(1, at))}>
      <input
        type="range"
        disabled={!!disabled}
        title={mutedReason ?? reason}
        min={curve === 1 ? min : 0} max={curve === 1 ? max : 1}
        step={curve === 1 ? (step ?? (max - min) / 200) : 0.001}
        value={curve === 1 ? value : at}
        onChange={e => {
          const raw = Number(e.target.value);
          if (curve === 1) { onChange(raw); return; }
          onChange(handValueAt(raw, min, max, curve));
        }}
        aria-label={label}
        onDoubleClick={disabled || resetTo === undefined ? undefined : () => onChange(resetTo)}
        className={`ride-slider w-full ${touch ? 'is-touch' : ''} ${white && !muted ? 'is-white' : ''} ${muted ? 'is-muted' : ''} ${dense && !touch ? 'is-dense' : ''} ${disabled ? 'cursor-not-allowed' : ''}`}
        style={{ '--fill': `${pct}%` } as CSSProperties}
      />
    </PaceTrack>
  );
  /*
    One line, for the Rides (the owner, 2026-11-07: "where is the macro zoom
    control?"). On the Perform tab the Rides sit under the Bottles, and at
    1440×900 the column left them room for three of their eight 88 px rows:
    Macro Zoom, the seventh, was below the fold with the scrollbar hidden. The
    owner chose denser faders over moving it. The name keeps the left, the
    travel takes the middle and the value the right, so a row is 25 px and the
    strip shows whole (`npm run layout`). The hand still gets the full width of
    travel left after the name, the same curve, the CC chip and the card.
  */
  if (dense && !touch) {
    return (
      <div className={`mb-px flex h-6 items-center gap-2 ${greyed ? 'opacity-65' : ''}`} ref={el => { tip.anchor.current = el; }} title={mutedReason ?? reason} data-testid={testId} data-midi-hit={hit ? 'true' : undefined} data-slider data-group={groupOfSetting(bareSettingKey)} data-dense="true" data-disabled={disabled ? 'true' : undefined} data-muted={muted ? 'true' : undefined} {...tip.bind}>
        {tip.card}
        <span className={`w-[84px] shrink-0 truncate text-[12px] font-medium ${greyed ? 'text-dim' : 'text-text'}`}>{label}</span>
        <div className="min-w-0 flex-1">{track}</div>
        {cc != null && (
          <span className={`shrink-0 rounded-xs px-1 font-mono text-[12px] transition-colors duration-[120ms] ${
            hit ? 'bg-text text-bg' : 'text-faint'
          }`}>{cc}</span>
        )}
        <span className={`min-w-[46px] shrink-0 rounded-xs bg-elevated px-1 text-right leading-[18px] font-mono text-[12px] font-medium ${greyed ? 'text-dim' : 'text-text-2'}`}>{labelDisplay}</span>
      </div>
    );
  }
  return (
    <div className={`mb-5 ${greyed ? 'opacity-65' : ''}`} ref={el => { tip.anchor.current = el; }} title={mutedReason ?? reason} data-testid={testId} data-midi-hit={hit ? 'true' : undefined} data-slider data-group={groupOfSetting(bareSettingKey)} data-disabled={disabled ? 'true' : undefined} data-muted={muted ? 'true' : undefined} {...tip.bind}>
      {tip.card}
      <div className="mb-2 flex items-baseline justify-between gap-2">
        {touch && line ? (
          <button
            type="button"
            onClick={tip.toggle}
            onContextMenu={e => e.preventDefault()}
            aria-expanded={tip.open}
            aria-describedby={tip.open ? tip.id : undefined}
            data-info="name"
            /*
              48 px each way, the touch rule (the remote's Mixer holds every
              button to it, `npm run remotemix`), taken from the margins so the
              row keeps its height; the slider below sits over the overlap.
              49h (#971) set 44 px here with its info icon, and every name on
              the remote's Mixer measured 44 px tall from then on.
            */
            className={`-mx-3 -my-3.5 inline-flex min-h-12 select-none items-center gap-1.5 px-3 py-3.5 text-left text-[13px] font-medium [-webkit-touch-callout:none] ${greyed ? 'text-dim' : 'text-text'}`}
          >
            <span>{label}</span>
            <InfoIcon size={13} className="shrink-0 text-dim" aria-hidden />
          </button>
        ) : (
          <span className={`text-[13px] font-medium ${greyed ? 'text-dim' : 'text-text'}`}>{label}</span>
        )}
        <span className="flex items-center gap-2">
          {cc != null && (
            <span className={`rounded-xs px-1 font-mono text-[12px] transition-colors duration-[120ms] ${
              hit ? 'bg-text text-bg' : 'text-faint'
            }`}>CC {cc}</span>
          )}
          <span className={`rounded-xs bg-elevated px-1.5 py-0.5 font-mono text-[12px] font-medium ${greyed ? 'text-dim' : 'text-text-2'}`}>{labelDisplay}</span>
        </span>
      </div>
      {track}
    </div>
  );
});

// ── Toggle ───────────────────────────────────────────────────────────

/**
 * The switch itself, a track with a knob at one end or the other, drawn
 * once here for every switch in the app. Toggle is the row (a label and
 * this); the Record panel's Include Audio Track, Settings' Song Detection
 * and the remote's Macro Closeup sit the pill in rows of their own and
 * take it from here, so its colours live in one place. On is the accent
 * track under a white knob, off the track grey under a muted knob: 4.2:1
 * and 5.8:1 knob against track, ΔE 94 between the states (`npm run
 * switches`). Before this (QA-30, 2026-10) a switch was drawn eight
 * ways, one of them the design's; the one the owner reported was a white
 * track under a white knob, 1.0:1, which said nothing about which end
 * the knob was at. A switch drawn by hand somewhere else is how that
 * happens again, so none should be.
 */
export function SwitchPill({ on }: { on: boolean }) {
  return (
    <span
      className="relative inline-block h-5 w-9 shrink-0 rounded-[10px] transition-colors duration-[120ms]"
      style={{ background: on ? 'var(--color-accent)' : 'var(--color-track)' }}
    >
      <span
        className="absolute top-0.5 h-4 w-4 rounded-full transition-all duration-[120ms]"
        style={{ left: on ? 18 : 2, background: on ? '#fff' : 'var(--color-muted)' }}
      />
    </span>
  );
}

export const Toggle = memo(function Toggle({ label, on, onChange, testId, title, disabled }: {
  label: string; on: boolean; onChange: (v: boolean) => void; testId?: string; title?: string; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!on)}
      role="switch"
      aria-checked={on}
      data-testid={testId}
      title={title}
      className={`flex min-h-[36px] pointer-coarse:min-h-[44px] w-full items-center justify-between rounded-md px-1 text-left transition-colors hover:bg-hover ${
        disabled ? 'opacity-65 cursor-not-allowed' : ''
      }`}
    >
      <span className="text-[13px] text-text-2">{label}</span>
      <SwitchPill on={on} />
    </button>
  );
});

// ── Knob ─────────────────────────────────────────────────────────────

/*
  A control drawn as the hardware it is ridden on (Desk v2, the owner's
  design, 2026-10-10).

  The desk drew every control as a slider, and a deck of panels under the
  plate is four sliders wide at most: a section like Fluid Physics, thirty-odd
  controls, was a column you scrolled. A knob is a quarter of the width, so
  four sit in a row and a section reads at a glance. Which one a control gets
  is the controller's call, not the desk's: one learned to a fader is a
  slider, because that is what the hand on it is moving, and an encoder or
  nothing at all is a knob (`DeskControl` in the desk's panels).

  It is a real range input under the drawing, not a picture of one. That is
  what the keyboard, a screen reader and the checks drive (`npm run saves`
  fills the recipe's inputs), and it means the knob takes the value the same
  way the slider does: the same curved travel (`curveOf`), so Speed sits at
  the same place on a knob, a slider, the phone and a fader. A mouse does not
  drag the input sideways, though, which is how a range input moves: the
  pointer is taken over and the knob turns with the hand going up and down,
  half a percent of its travel a pixel, a tenth of that with ⌥ held.
*/
export interface KnobProps extends Keyed {
  label: string;
  value: number;
  min: number;
  max: number;
  /** A control that takes whole steps (folds, octaves): ticks on the ring, and it lands on one. */
  step?: number;
  onChange: (v: number) => void;
  /** The value as it reads ("42%", "1.30×"). */
  display: string;
  /** What it is learned to ("K1"), shown faint after the value. */
  mapping?: string | null;
  /** Double-click goes back to this: the look's own value. */
  resetTo?: number;
  disabled?: boolean | string;
  midiKey?: string | null;
  testId?: string;
  /** 40 on the desk; 56 in Load-in and the Stage sheet. */
  size?: number;
  /** What it does, one line, for the hover card. A setting's own line is found by `midiKey`. */
  help?: string;
}

/** The ring's geometry, from the design (`tokens.css`): 270° of a radius-16 circle. */
const RING = 2 * Math.PI * 16;          // 100.53
const SWEEP = RING * 0.75;              // 75.4

export function Knob(props: KnobProps) {
  return <KnobBody {...props} />;
}

const KnobBody = memo(function KnobBody({ label, value, min, max, step, onChange, display, mapping, resetTo, disabled, midiKey, testId, size = 40, help }: KnobProps) {
  // The setting's own name even where no controller can learn it (Gel Speed): its group and its pace are by name.
  const bareKey = midiKey?.startsWith('setting:') ? midiKey.slice('setting:'.length) : midiKey;
  const pace = paceOf(bareKey);
  // By the bare name too, as the Slider's: a panel dial's own curve (`PANEL_CURVES`).
  const curve = bareKey ? curveOf(bareKey as keyof VisualizerSettings) : 1;
  const travel = (v: number) => Math.max(0, Math.min(1, curve === 1 ? (v - min) / (max - min || 1) : travelOf(v, min, max, curve)));
  const valueAt = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    const v = curve === 1 ? min + c * (max - min) : handValueAt(c, min, max, curve);
    return step ? Math.max(min, Math.min(max, min + Math.round((v - min) / step) * step)) : v;
  };
  const at = travel(value);
  const [drag, setDrag] = useState<{ fine: boolean } | null>(null);
  /*
    A drag is relative to where it began: `t` is the travel then. On the cap
    it is a vertical drag from `y`; on the ring (`ring`) it follows the hand
    round from `at`, the hand's last place from the centre (lib/knobDrag.ts).
  */
  const grab = useRef<{ y: number; t: number; id: number; ring: boolean; at: [number, number]; cx: number; cy: number } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hit = useMidiTouch(midiKey ?? null);
  /*
    The name is cut to the knob's width, so the card carries the whole of it
    and stays up through a drag: the value used to replace the name while a
    hand was on the knob, and a chip over the row above hid the next one, so
    a hand could not tell which knob it had.
  */
  const reason = typeof disabled === 'string' ? disabled : undefined;
  const knobHelp = help ?? helpFor(midiKey);
  const tip = useControlTip({
    name: label,
    help: knobHelp,
    value: disabled ? 'off' : display,
    held: !!drag,
    disabled: disabled === true,
    hint: reason ?? (drag
      ? (drag.fine ? 'Fine adjust: a tenth of the travel' : '⌥ held while dragging goes fine')
      : `Drag up or down, or round the ring. ⌥ for fine${resetTo !== undefined ? '. Double-click for the look\'s value' : ''}`),
  });

  // A wheel turns it a notch. Not passive, so the deck does not scroll as well.
  useEffect(() => {
    const el = inputRef.current;
    if (!el || disabled) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const notch = step ? step / (max - min || 1) : 0.01;
      onChange(valueAt(travel(value) + (e.deltaY < 0 ? notch : -notch) * (e.altKey ? 0.25 : 1)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  /*
    A drag ends however the hand lets go, not only by a pointerup on the
    input. The owner found two knobs' cards up at once and neither going,
    both reading "⌥ held while dragging goes fine": each knob had missed its
    release and thought a hand was still on it, and a held card stays up
    whatever the pointer does. When the button comes up somewhere the page
    never hears it (the system took the mouse-up), Chromium sends no
    pointerup at all: on the next move, with no button down, it quietly drops
    the capture and fires only lostpointercapture, which nothing here heard.
    Two knobs turned that way drew the owner's picture exactly (`npm run
    layout` does it). Which gesture on the owner's Mac swallowed the release
    is not known, so every way it can go ends the drag: the capture going,
    the button coming up or the pointer cancelled anywhere in the window, a
    move with no button down, and the window losing focus.
  */
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const view = inputRef.current?.ownerDocument.defaultView ?? window;
    const end = () => { grab.current = null; setDrag(null); };
    const up = (e: PointerEvent) => { if (!grab.current || grab.current.id === e.pointerId) end(); };
    const move = (e: PointerEvent) => { if (grab.current?.id === e.pointerId && (e.buttons & 1) === 0) end(); };
    view.addEventListener('pointerup', up, true);
    view.addEventListener('pointercancel', up, true);
    view.addEventListener('pointermove', move, true);
    view.addEventListener('blur', end);
    return () => {
      view.removeEventListener('pointerup', up, true);
      view.removeEventListener('pointercancel', up, true);
      view.removeEventListener('pointermove', move, true);
      view.removeEventListener('blur', end);
    };
  }, [dragging]);

  const steps = step ? Math.round((max - min) / step) : 0;
  return (
    <div
      ref={el => { tip.anchor.current = el; }}
      className={`relative flex w-full max-w-[84px] flex-col items-center ${disabled ? 'opacity-65' : ''}`}
      title={reason}
      data-disabled={disabled ? 'true' : undefined}
      data-testid={testId}
      data-midi-hit={hit ? 'true' : undefined}
      data-knob
      data-group={groupOfSetting(bareKey)}
      {...tip.bind}
    >
      {tip.card}
      <span className={`group relative block ${hit ? `rounded-full ${MIDI_HIT}` : ''}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className="block">
          <circle cx="20" cy="20" r="16" fill="none" strokeWidth="3" strokeLinecap="round"
            className="transition-colors group-hover:[stroke:var(--color-ring-hover)]"
            style={{ stroke: 'var(--color-ring)' }}
            strokeDasharray={`${SWEEP} ${RING}`} transform="rotate(135 20 20)" />
          {steps > 1 && steps <= 24 && (
            <circle cx="20" cy="20" r="16" fill="none" strokeWidth="3.2" style={{ stroke: 'var(--color-bg)' }}
              strokeDasharray={`1.2 ${SWEEP / steps - 1.2}`} strokeDashoffset={-SWEEP / steps + 0.6} transform="rotate(135 20 20)" />
          )}
          <circle cx="20" cy="20" r="16" fill="none" strokeWidth="3" strokeLinecap="round"
            style={{ stroke: drag ? 'var(--color-accent-text)' : 'var(--color-accent)' }}
            strokeDasharray={`${Math.max(0.01, SWEEP * at)} ${RING}`} transform="rotate(135 20 20)" />
          {/* The cap wears its group's colour (index.css `--cap`): where the control lives, never whether it is on. */}
          <circle cx="20" cy="20" r="11" className="transition-colors group-hover:[fill:var(--cap-hover,var(--color-knob-off))]" style={{ fill: 'var(--cap, var(--color-active))' }} />
          <line x1="20" y1="15" x2="20" y2="10" strokeWidth="2" strokeLinecap="round" style={{ stroke: 'var(--cap-mark, #fff)' }}
            transform={`rotate(${-135 + 270 * at} 20 20)`} />
        </svg>
        {pace && (
          // At the two ends of the ring, in the margin the 58 px cell leaves either side of the 40 px knob.
          <>
            <span className={`pointer-events-none absolute transition-colors duration-[120ms] ${at < 0.06 ? 'text-text-2' : 'text-faint'}`} style={{ left: '-24%', top: '66%' }} data-pace-end={pace.bipolar ? 'hare' : 'snail'}>
              {pace.bipolar ? <Hare size={size * 0.28} flip /> : <Snail size={size * 0.28} />}
            </span>
            <span className={`pointer-events-none absolute transition-colors duration-[120ms] ${at > 0.94 ? 'text-text-2' : 'text-faint'}`} style={{ right: '-24%', top: '66%' }} data-pace-end="hare">
              <Hare size={size * 0.28} />
            </span>
          </>
        )}
        {/*
          touch-none: on an iPad the browser would take a finger's drag as a
          page pan and cancel the pointer, so neither the ring nor the cap
          would turn (Gain and Gamma are knobs in the Settings sheet's Wall
          section, which a tablet opens).
        */}
        <input
          ref={inputRef}
          type="range"
          aria-label={label}
          aria-describedby={tip.open ? tip.id : undefined}
          disabled={!!disabled}
          title={reason}
          min={curve === 1 ? min : 0}
          max={curve === 1 ? max : 1}
          step={curve === 1 ? (step ?? (max - min) / 200) : 0.001}
          value={curve === 1 ? value : at}
          onChange={e => {
            const raw = Number(e.target.value);
            onChange(curve === 1 ? raw : handValueAt(raw, min, max, curve));
          }}
          onPointerDown={e => {
            if (disabled || e.button !== 0) return;
            // Taken over: the input would move with the pointer sideways.
            e.preventDefault();
            e.currentTarget.focus();
            e.currentTarget.setPointerCapture(e.pointerId);
            const r = e.currentTarget.getBoundingClientRect();
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            const from: [number, number] = [e.clientX - cx, e.clientY - cy];
            grab.current = { y: e.clientY, t: at, id: e.pointerId, ring: onRing(from[0], from[1], r.width / 2), at: from, cx, cy };
            setDrag({ fine: e.altKey });
          }}
          onPointerMove={e => {
            const g = grab.current;
            if (!g || g.id !== e.pointerId) return;
            const fine = e.altKey;
            const here: [number, number] = [e.clientX - g.cx, e.clientY - g.cy];
            // Re-anchored when ⌥ changes, so going fine does not jump the knob.
            if (fine !== drag?.fine) { grab.current = { ...g, y: e.clientY, t: travel(value), at: here }; setDrag({ fine }); return; }
            const scale = fine ? 0.1 : 1;
            if (g.ring) {
              // Round the ring: each step's turn added to the travel, held in
              // range so a hand that goes past the stop and comes back finds
              // the knob where it left it rather than a turn behind.
              const t = Math.max(0, Math.min(1, g.t + ringTravel(g.at, here) * scale));
              grab.current = { ...g, t, at: here };
              onChange(valueAt(t));
              return;
            }
            onChange(valueAt(g.t + (g.y - e.clientY) * KNOB_PX * scale));
          }}
          onPointerUp={e => { if (grab.current?.id === e.pointerId) { grab.current = null; setDrag(null); } }}
          onPointerCancel={() => { grab.current = null; setDrag(null); }}
          onLostPointerCapture={e => { if (grab.current?.id === e.pointerId) { grab.current = null; setDrag(null); } }}
          onDoubleClick={() => { if (resetTo !== undefined && !disabled) onChange(resetTo); }}
          className="absolute inset-0 h-full w-full cursor-ns-resize touch-none appearance-none rounded-full opacity-0"
        />
      </span>
      {/* A finger has no hover: the name is the button there, with an info mark on touch. */}
      <span
        onClick={tip.toggle}
        className={`mt-0.5 inline-flex w-full items-center justify-center gap-0.5 text-center text-[12px] font-medium leading-[1.15] ${drag ? 'text-text' : 'text-text-2'}`}
      >
        <span>{label}</span>
        {knobHelp && <InfoIcon size={12} className="hidden shrink-0 text-dim pointer-coarse:inline" aria-hidden />}
      </span>
      <span className="max-w-full truncate font-mono text-[12px] leading-[1.15]">
        <span className={drag ? 'text-text-2' : 'text-dim'}>{disabled ? 'off' : display}</span>
        {mapping && <span className="text-faint"> {mapping}</span>}
      </span>
    </div>
  );
});

// ── Panel ────────────────────────────────────────────────────────────

/*
  The chrome every desk panel shares (Desk v2): a 32 px header with a grip,
  the title, the hardware it rides, and three buttons (float or dock, fold,
  close), over the section's own body.

  The buttons are 24 px, the smallest anything clickable on a desk is allowed
  to be (`npm run layout` measures it): the design's 12 px glyphs sit in a
  24 px target.

  A fourth, when the desk offers it, opens the panel in a window of its own
  for a second display (PLAN.md 8g, desk/PanelWindow.tsx). In that window the
  panel has nowhere to be dragged, floated or docked, so its header carries
  only Bring it back (which closes the window and puts it where it was) and
  the fold.
*/
export const PanelFrame = memo(function PanelFrame({
  id, title, group, meta, floating = false, collapsed = false, editing = false, children, onFloat, onDock, onCollapse, onClose,
  onPopOut, popped = false, onPopIn,
  onGripDown, onHeaderDown, onResizeDown, onTitleMenu, style, className = '', bodyClassName = '',
}: {
  id: string;
  title: string;
  /** The Settings group the panel belongs to (`SETTINGS_CATEGORIES`): its colour is the tick before the title and the cap of every knob inside. */
  group?: string;
  meta?: ReactNode;
  floating?: boolean;
  collapsed?: boolean;
  /** Show the panel's full header chrome (menu, window, float, close) alongside grip and fold. */
  editing?: boolean;
  children?: ReactNode;
  onFloat?: () => void;
  onDock?: () => void;
  /** Open it in its own window. */
  onPopOut?: () => void;
  /** Drawn in its own window: Bring it back instead of the desk's buttons. */
  popped?: boolean;
  onPopIn?: () => void;
  onCollapse?: () => void;
  onClose?: () => void;
  /** Start dragging the panel by its grip (docked: to reorder, re-dock or float it). */
  onGripDown?: (e: ReactPointerEvent) => void;
  /** Start moving a floating panel by its header. */
  onHeaderDown?: (e: ReactPointerEvent) => void;
  onResizeDown?: (e: ReactPointerEvent) => void;
  onTitleMenu?: (e: ReactMouseEvent) => void;
  style?: CSSProperties;
  className?: string;
  bodyClassName?: string;
}) {
  /*
    Grip and fold stay visible at rest; menu, window, float/dock, and close
    appear on hover, keyboard focus, or while the tab pencil's edit mode is
    open (PLAN 55-41). Keeping them `display: none` when idle removes ~48
    window-chrome targets from the first-visit desk at 1440x900 and frees
    header width for panel titles.
  */
  const baseIcon = 'h-6 w-6 shrink-0 items-center justify-center rounded-sm text-faint transition-colors hover:bg-hover hover:text-muted';
  const icon = `inline-flex ${baseIcon}`;
  const extraIcon = `${editing ? 'inline-flex' : 'hidden group-hover/panel:inline-flex group-focus-within/panel:inline-flex group-active/panel:inline-flex [html:has([data-testid=tabs-edit][aria-expanded=true])_&]:inline-flex'} ${baseIcon}`;
  return (
    <section
      className={`group/panel relative flex min-h-0 flex-col overflow-hidden rounded-lg border bg-surface ${floating ? 'border-[var(--color-float-border)] shadow-[0_20px_60px_rgba(0,0,0,.65)]' : 'border-border'} ${className}`}
      style={style}
      data-testid={`panel-${id}`}
      data-panel={id}
      data-group={group}
      data-floating={floating ? 'true' : undefined}
      data-popped={popped ? 'true' : undefined}
      data-collapsed={collapsed ? 'true' : undefined}
    >
      <header
        className={`flex h-8 shrink-0 items-center gap-1 pl-0.5 pr-1 ${floating ? 'cursor-move border-b border-border bg-elevated' : ''}`}
        onPointerDown={floating ? onHeaderDown : undefined}
        onContextMenu={onTitleMenu}
        data-panel-head
      >
        {!popped && (
          <span
            role="button"
            aria-label={`Move ${title}`}
            title="Drag to move"
            onPointerDown={e => { e.stopPropagation(); onGripDown?.(e); }}
            className="inline-flex h-8 w-6 shrink-0 cursor-grab touch-none items-center justify-center text-faint hover:text-muted"
          >
            <svg width="8" height="12" viewBox="0 0 8 12" fill="currentColor" aria-hidden>
              {[0, 1, 2].map(r => [0, 1].map(c => <circle key={`${r}${c}`} cx={1.5 + c * 5} cy={1.5 + r * 4.5} r="1.2" />))}
            </svg>
          </span>
        )}
        {group && <span className="h-3 w-[3px] shrink-0 rounded-full" style={{ background: 'var(--cap)' }} data-group-tick aria-hidden />}
        <span className={`min-w-0 flex-1 line-clamp-2 leading-[1.1] text-[13px] font-medium ${collapsed ? 'text-muted' : 'text-text'}`}>{title}</span>
        {floating && <span className="shrink-0 rounded-xs bg-accent-bg px-1.5 py-0.5 text-[12px] font-medium text-accent-text">floating</span>}
        {meta && <span className="min-w-0 shrink truncate font-mono text-[12px] text-faint">{meta}</span>}
        {!popped && onTitleMenu && (
          <button
            className={extraIcon}
            onClick={(e) => onTitleMenu(e)}
            title="Panel placement and layout options (or right-click title)"
            aria-label={`${title} panel options`}
            data-testid={`panel-${id}-menu`}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
              <circle cx="2.5" cy="6" r="1" /><circle cx="6" cy="6" r="1" /><circle cx="9.5" cy="6" r="1" />
            </svg>
          </button>
        )}
        {!popped && onPopOut && (
          <button className={extraIcon} onClick={onPopOut} title="Open it in its own window, for a second display" aria-label={`Open ${title} in its own window`} data-testid={`panel-${id}-popout`}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="1.5" y="3.5" width="7" height="6" rx="0.5" /><path d="M4 1.5h6.5V7" /></svg>
          </button>
        )}
        {popped ? (
          <button className={icon} onClick={onPopIn} title="Bring it back to the desk (closes this window)" aria-label={`Bring ${title} back`} data-testid={`panel-${id}-popin`}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden><path d="M7 1.5h3.5V11h-9V5" /><path d="M1.5 1.5L6 6M6 2.8V6H2.8" /></svg>
          </button>
        ) : floating ? (
          <button className={extraIcon} onClick={onDock} title="Dock it back" aria-label={`Dock ${title}`} data-testid={`panel-${id}-dock`}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden><path d="M7 1.5h3.5V11h-9V5" /><path d="M1.5 1.5L6 6M6 2.8V6H2.8" /></svg>
          </button>
        ) : (
          <button className={extraIcon} onClick={onFloat} title="Float it over the plate" aria-label={`Float ${title}`} data-testid={`panel-${id}-float`}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden><path d="M5 1.5H1.5V11h9V7" /><path d="M10.5 1.5L6 6M7 1.5h3.5V5" /></svg>
          </button>
        )}
{onCollapse && (
        <button className={icon} onClick={onCollapse} title={collapsed ? 'Open it' : 'Fold it to its header'} aria-label={collapsed ? `Open ${title}` : `Fold ${title}`} aria-expanded={!collapsed} data-testid={`panel-${id}-collapse`}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={collapsed ? 'M3 4.5l3 3 3-3' : 'M3 7.5l3-3 3 3'} />
          </svg>
        </button>
        )}
        {!popped && (
          <button className={extraIcon} onClick={onClose} title="Close it (the + Panel browser opens it again)" aria-label={`Close ${title}`} data-testid={`panel-${id}-close`}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden><path d="M3 3l6 6M9 3l-6 6" /></svg>
          </button>
        )}
      </header>
      {/*
        The body scrolls when what is in it is taller than the room it was
        given. It did not, and the frame clips (`overflow-hidden`, for its
        rounded corners), so on Gig's deck, 236px tall, the Dyes panel's
        Palette, Image and Video were under the deck's edge with no way to
        reach them (the owner, 2026-10-10). The bodies that keep their own
        scroller inside (the cue list, the knobs) still do: this one only
        moves when theirs cannot. Never sideways: a body is laid out to its
        panel's width, and `npm run layout` holds every control to it.
      */}
      {!collapsed && <div className={`flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden cg-scroll px-3 pb-2.5 ${bodyClassName}`} data-panel-body>{children}</div>}
      {floating && !collapsed && onResizeDown && (
        <span
          onPointerDown={onResizeDown}
          className="absolute bottom-0 right-0 h-3 w-3 cursor-nwse-resize touch-none"
          aria-hidden
          style={{ background: 'linear-gradient(135deg, transparent 50%, var(--color-border-strong) 50%)' }}
        />
      )}
    </section>
  );
});

// ── Cue row ──────────────────────────────────────────────────────────

/**
 * This project has no `@types/react`, so JSX does not add React's own
 * `key` to a component's props the way it would otherwise — every `key` in
 * the codebase before now sat on a DOM element, where the DOM typings supply
 * it. Declaring it here is what lets these be rendered from a list. React
 * consumes `key` itself and never passes it down, so no component ever reads
 * the value; it is here for the type checker alone.
 */
export interface Keyed { key?: string | number }

export interface CueRowProps extends Keyed {
  index: number;
  name: string;
  /** Optional performer note ("What it is for" from saving a look). */
  note?: string;
  /** A two-colour smear standing in for the look, from its palette contract. */
  swatch: string;
  state: 'live' | 'next' | 'idle';
  trailing?: ReactNode;
  onClick?: () => void;
  /** Double-click sends it now, the way a cue list has always worked. */
  onDoubleClick?: () => void;
  onContextMenu?: (e: ReactMouseEvent) => void;
  testId?: string;
  /** The preset a controller fires to reach this row, so it lights when one does. */
  midiKey?: string | null;
}

export const CueRow = memo(function CueRow({ index, name, note, swatch, state, trailing, onClick, onDoubleClick, onContextMenu, testId, midiKey }: CueRowProps) {
  const hit = useMidiTouch(midiKey ?? null);
  const shell = state === 'live' ? 'bg-live-bg border-live-border'
    : state === 'next' ? 'bg-elevated border-dashed border-accent-border'
    : 'border-transparent hover:bg-hover';
  return (
    <button
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
      title={note || undefined}
      data-testid={testId}
      data-state={state}
      data-midi-hit={hit ? 'true' : undefined}
      className={`group flex h-12 w-full items-center gap-3 rounded-md border px-2.5 text-left transition-colors duration-[120ms] ${shell} ${hit ? MIDI_HIT : ''}`}
    >
      <span className="flex w-7 shrink-0 items-center gap-1 font-mono text-[12px] text-faint">
        {state === 'live' && <span aria-hidden data-cue-shape="solid" className="h-2 w-2 shrink-0 rounded-full bg-live" />}
        {state === 'next' && <span aria-hidden data-cue-shape="chevron" className="shrink-0 text-accent-text">▸</span>}
        <span>{String(index).padStart(2, '0')}</span>
      </span>
      <SlideMount swatch={swatch} size={28} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[13px] font-medium leading-tight ${state === 'idle' ? 'text-text-2' : 'text-text'}`}>{name}</span>
        {note && <span className="block truncate text-[11px] leading-tight text-muted">{note}</span>}
      </span>
      {trailing}
    </button>
  );
});

// ── Sheet ────────────────────────────────────────────────────────────

const NOOP = () => {};

export function Sheet({ title, onClose, children, width = 720, height = 640, testId, docked = false, dockSide = 'right', embed = false, zIndex = 'z-50' }: {
  title: ReactNode; onClose: () => void; children: ReactNode; width?: number; height?: number; testId?: string;
  /**
   * Drawn inside a desk panel rather than over the window: no scrim, no
   * title bar (the panel has its own), the body filling the panel. For the
   * screens a tab can hold (Songs, Sequences). A container
   * for `@container` queries, so a body laid out in columns for the sheet's
   * width can stack them in a column a third as wide. Its test id is the
   * sheet's with `-box`, so a panel and the sheet open over it are never
   * one control under two hands.
   */
  embed?: boolean;
  /** Which edge a docked sheet lies against: the side of the panel that opened it. */
  dockSide?: 'left' | 'right';
  /**
   * Beside the plate rather than over it: no dimmed, blurred scrim, the panel
   * against the right edge, and the rest of the window still live. For a
   * sheet whose controls are judged by eye on the plate itself (the Mixer's
   * brightness and hue, judged through half-black glass, read wrong), and
   * which is ridden while the desk around it is still being played.
   */
  docked?: boolean;
  /** Override the modal backdrop z-index when a sheet opens above PhoneSheet (`z-[55]`). */
  zIndex?: string;
}) {
  // Listened for once: an effect keyed on onClose could drop the key (useEscape).
  // An embedded one is a panel, which Escape does not close.
  // In a panel's own window it listens on that window, so Esc there closes
  // it and goes no further (hooks/useEscape.ts, PLAN.md 8g-1).
  const view = useContext(PortalBody)?.ownerDocument.defaultView ?? null;
  useEscape(embed ? NOOP : onClose, view);
  if (embed) {
    return (
      <div className="@container flex h-full min-h-0 w-full min-w-0 flex-1 overflow-hidden" data-testid={testId ? `${testId}-box` : undefined}>
        {children}
      </div>
    );
  }
  return (
    <div
      className={docked
        // Between the desk's 48 px header and its 28 px status bar, so the
        // header's buttons and lights stay in reach and in view beside it.
        ? `pointer-events-none fixed bottom-7 top-12 z-50 flex items-stretch p-2 ${dockSide === 'left' ? 'left-0 justify-start' : 'right-0 justify-end'}`
        : `fixed inset-0 ${zIndex} flex items-center justify-center bg-black/50 p-0 backdrop-blur-[4px] sm:p-6`}
      onClick={docked ? undefined : onClose}
      data-testid={testId ? `${testId}-scrim` : undefined}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: docked ? 'calc(100vw - 16px)' : width, maxHeight: height, width: docked ? width : undefined }}
        className={`pointer-events-auto flex h-full w-full flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-[0_20px_60px_rgba(0,0,0,.6)]`}
        data-testid={testId}
      >
        <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-border px-5">
          <div className="flex items-center gap-2 text-[16px] font-medium text-text">{title}</div>
          <button onClick={onClose} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-text" aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
          </button>
        </div>
        <div className="@container flex min-h-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

// ── Toast ────────────────────────────────────────────────────────────

export function Toast({ title, meta, action, onAction, onDone, tone = 'ok' }: {
  title: string; meta?: string; action?: string; onAction?: () => void; onDone: () => void; tone?: 'ok' | 'live';
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    timer.current = setTimeout(onDone, 4000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [onDone]);
  return (
    <div
      className="fixed bottom-6 left-1/2 z-50 flex h-12 -translate-x-1/2 items-center gap-3 rounded-lg border border-border bg-elevated px-4 shadow-[0_12px_40px_rgba(0,0,0,.6)]"
      data-testid="toast"
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: tone === 'live' ? 'var(--color-live)' : 'var(--color-ok)' }} />
      <span className="text-[13px] font-medium text-text">{title}</span>
      {meta && <span className="text-[12px] text-dim">{meta}</span>}
      {action && (
        <button onClick={onAction} className="text-[13px] font-medium text-accent-text hover:underline">{action}</button>
      )}
    </div>
  );
}
