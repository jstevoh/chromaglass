import { memo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Lock, LockOpen } from 'lucide-react';
import type { VisualizerSettings } from '../../types';
import {
  isLoopTrapped,
  tillerDot,
  tillerKeyPatch,
  tillerMoved,
  TILLER_NEUTRAL,
  tillerRead,
  tillerReadout,
  trapPatch,
} from '../../lib/videoLoopPlay';
import { LIT } from './index';

/*
  Video feedback's two live controls (PLAN 59-19c, docs/filters-plan.md E1),
  shared by the desk section, the phone's Looks sheet, the phone's Motion sheet
  and the remote so every surface plays the camera the same way.

  `TrapButton` cuts the live plate out by moving Loop Key to 1 (leaving what is
  in the loop to live on by itself) and puts the previous key back on Release.

  `CameraTiller` is the rod in the video: drag right or left to turn the
  camera, up or down to slide it in or out. Unlike the Tip pad it stays where
  you leave it; double-tap (or press Home / 0) returns to a still camera
  (100% zoom, 0° turn).
*/
type LoopPlaySettings = Partial<Pick<VisualizerSettings, 'feedbackKey' | 'feedbackZoom' | 'feedbackTurn'>>;

export const TrapButton = memo(function TrapButton({ settings, onSetting, disabled = false, testId = 'videoloop-trap', className = '' }: {
  settings: LoopPlaySettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  disabled?: boolean;
  testId?: string;
  className?: string;
}) {
  const savedKey = useRef<number | null>(null);
  const trapped = isLoopTrapped(settings);
  const onClick = () => {
    if (disabled) return;
    const next = trapPatch(settings.feedbackKey, savedKey.current);
    savedKey.current = next.nextSaved;
    onSetting(next.patch);
  };
  return (
    <button
      type="button"
      aria-pressed={trapped}
      disabled={disabled}
      onClick={onClick}
      data-testid={testId}
      title={trapped
        ? 'Release: fade the live plate back into the feedback loop by restoring Loop Key.'
        : 'Trap: cut the live plate out (Loop Key 100%) so what is in the loop lives on by itself.'}
      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors active:scale-[0.98] disabled:opacity-45 ${
        trapped ? LIT : 'border-border bg-elevated text-text-2 active:bg-active'
      } ${className}`}
    >
      {trapped ? <Lock size={15} /> : <LockOpen size={15} />}
      <span>{trapped ? 'Release' : 'Trap'}</span>
    </button>
  );
}, (a, b) =>
  a.disabled === b.disabled
  && a.testId === b.testId
  && a.className === b.className
  && a.onSetting === b.onSetting
  && a.settings.feedbackKey === b.settings.feedbackKey,
);

export const CameraTiller = memo(function CameraTiller({ settings, onSetting, size = 96, disabled = false, testId = 'videoloop-tiller' }: {
  settings: LoopPlaySettings;
  onSetting: (patch: Partial<VisualizerSettings>) => void;
  size?: number;
  disabled?: boolean;
  testId?: string;
}) {
  const half = size / 2;
  const held = useRef(false);
  const sent = useRef({ feedbackZoom: -1, feedbackTurn: 999 });
  const [dragging, setDragging] = useState(false);

  const send = (next: { feedbackZoom: number; feedbackTurn: number }) => {
    if (!tillerMoved(sent.current, next)) return;
    sent.current = next;
    onSetting(next);
  };
  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    send(tillerRead(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2), half));
  };
  const stop = () => {
    held.current = false;
    setDragging(false);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const next = tillerKeyPatch(e.key, e.shiftKey, settings.feedbackZoom, settings.feedbackTurn);
    if (!next) return;
    e.preventDefault();
    sent.current = next;
    onSetting(next);
  };
  const onReset = () => {
    if (disabled) return;
    sent.current = { ...TILLER_NEUTRAL };
    onSetting({ ...TILLER_NEUTRAL });
  };

  const at = tillerDot(settings.feedbackZoom, settings.feedbackTurn, half);
  const label = tillerReadout(settings.feedbackZoom, settings.feedbackTurn);
  const dotSize = Math.max(12, Math.round(size * 0.16));
  const fx = Math.max(0, Math.min(100, 50 + (at.x / half) * 40));
  const fy = Math.max(0, Math.min(100, 50 + (at.y / half) * 40));

  return (
    <div
      role="group"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      aria-label={`Camera tiller: drag left or right to turn, up or down to zoom, double-tap to centre (${label})`}
      data-testid={testId}
      data-held={dragging ? '1' : '0'}
      onPointerDown={(e) => {
        if (disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = true;
        sent.current = { feedbackZoom: -1, feedbackTurn: 999 };
        setDragging(true);
        fromPointer(e);
      }}
      onPointerMove={(e) => {
        if (!disabled && held.current && e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
      title={`Drag to turn (left/right) and zoom (up/down); double-tap or press 0 to centre. ${label}`}
      className={`relative flex-none touch-none select-none rounded-xl border border-white/15 outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        disabled ? 'cursor-not-allowed opacity-45' : 'cursor-grab active:cursor-grabbing'
      }`}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at ${fx}% ${fy}%, rgba(139,92,246,.30), rgba(255,255,255,.03) 72%)`,
      }}
    >
      <span className="pointer-events-none absolute left-1/2 top-1/2 h-px w-[82%] -translate-x-1/2 bg-white/10" />
      <span className="pointer-events-none absolute left-1/2 top-1/2 h-[82%] w-px -translate-y-1/2 bg-white/10" />
      <span
        className="pointer-events-none absolute left-1/2 top-1/2 rounded-full border-2 border-white/80 bg-lit shadow-[0_0_10px_rgba(139,92,246,.8)]"
        style={{
          width: dotSize,
          height: dotSize,
          transform: `translate(calc(-50% + ${at.x}px), calc(-50% + ${at.y}px))`,
        }}
      />
    </div>
  );
}, (a, b) =>
  a.size === b.size
  && a.disabled === b.disabled
  && a.testId === b.testId
  && a.onSetting === b.onSetting
  && a.settings.feedbackZoom === b.settings.feedbackZoom
  && a.settings.feedbackTurn === b.settings.feedbackTurn,
);
