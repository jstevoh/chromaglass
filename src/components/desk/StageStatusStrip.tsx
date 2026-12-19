import { memo } from 'react';
import { Moon } from 'lucide-react';
import type { StageStatus } from './stageMode';

export interface StageStatusStripProps {
  status: StageStatus;
  stageMode: boolean;
  onToggleStageMode?: () => void;
  /** Spacing from the parent: the desk places the strip at the top of the plate's column. */
  className?: string;
}

/**
 * One fixed status strip across every desk tab (PLAN 54i-11).
 *
 * Five slots sit in a single unscrolling row: Live, Armed, Ear, Wall, Lost.
 * Live (slot 1, solid circle + solid border) is told apart from Armed
 * (slot 2, right chevron + dashed border) by both place and shape, never by
 * red against violet alone.
 */
export const StageStatusStrip = memo(function StageStatusStrip({
  status,
  stageMode,
  onToggleStageMode,
  className = '',
}: StageStatusStripProps) {
  const { live, armed, ear, wall, lost } = status;
  const lostText = lost.count > 0 ? lost.items.join(' · ') : 'None';

  return (
    <div
      className={`flex h-7 min-w-0 shrink-0 items-center justify-between gap-2 rounded-md border border-border bg-surface px-2 text-[12px] leading-none ${className}`}
      role="region"
      aria-label="Stage status"
      data-testid="stage-status-strip"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
        {/* Slot 1 — Live: solid glyph + solid border */}
        <span
          className={`inline-flex min-w-0 max-w-[22%] shrink items-center gap-1.5 rounded-sm border px-1.5 py-0.5 ${
            live.blackout
              ? 'border-dashed border-border-strong bg-elevated text-text-2'
              : 'border-live/60 bg-elevated text-text'
          }`}
          data-testid="stage-slot-live"
          data-slot-shape={live.blackout ? 'hollow' : 'solid'}
          title={`Live on plate: ${live.name}`}
        >
          <span
            aria-hidden
            className={`h-2 w-2 shrink-0 rounded-full ${
              live.blackout ? 'border border-dashed border-text-2 bg-transparent' : 'bg-live'
            }`}
          />
          <span className="shrink-0 font-mono text-[12px] font-semibold uppercase tracking-wide text-text-2">Live</span>
          <span className="truncate font-medium text-text">{live.name}</span>
        </span>

        {/* Slot 2 — Armed (Next): dashed frame + chevron arrow */}
        <span
          className="inline-flex min-w-0 max-w-[22%] shrink items-center gap-1.5 rounded-sm border border-dashed border-accent-border bg-bg px-1.5 py-0.5 text-text-2"
          data-testid="stage-slot-armed"
          data-slot-shape="dashed"
          title={armed.name ? `Armed next: ${armed.name}` : 'Nothing armed next'}
        >
          <span aria-hidden className="shrink-0 font-mono text-[12px] leading-none text-accent-text">▸</span>
          <span className="shrink-0 font-mono text-[12px] uppercase tracking-wide text-muted">Armed</span>
          <span className="truncate font-medium text-text-2">{armed.name ?? 'None'}</span>
        </span>

        {/* Slot 3 — What the ear hears */}
        <span
          className="inline-flex min-w-0 max-w-[20%] shrink items-center gap-1.5 border-l border-border pl-2 text-text-2"
          data-testid="stage-slot-ear"
          title={`Ear: ${ear.label}`}
        >
          <span
            aria-hidden
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              !ear.listening ? 'bg-dim' : ear.deaf ? 'bg-warn' : 'bg-ok'
            }`}
          />
          <span className="shrink-0 font-mono text-[12px] uppercase tracking-wide text-muted">Ear</span>
          <span className={`truncate ${ear.deaf ? 'text-warn' : 'text-text-2'}`}>{ear.label}</span>
        </span>

        {/* Slot 4 — What the wall shows */}
        <span
          className="inline-flex min-w-0 max-w-[20%] shrink items-center gap-1.5 border-l border-border pl-2 text-text-2"
          data-testid="stage-slot-wall"
          title={`Wall: ${wall.label}`}
        >
          <span
            aria-hidden
            className={`h-2 w-2.5 shrink-0 rounded-[2px] border ${
              wall.connected ? 'border-ok bg-ok/25' : 'border-dim bg-transparent'
            }`}
          />
          <span className="shrink-0 font-mono text-[12px] uppercase tracking-wide text-muted">Wall</span>
          <span className="truncate text-text-2">{wall.label}</span>
        </span>

        {/* Slot 5 — Anything lost */}
        <span
          className="inline-flex min-w-0 flex-1 items-center gap-1.5 border-l border-border pl-2"
          data-testid="stage-slot-lost"
          data-lost-count={lost.count}
          title={lost.count > 0 ? `Lost: ${lostText}` : 'Nothing lost'}
        >
          <span className="shrink-0 font-mono text-[12px] uppercase tracking-wide text-muted">Lost</span>
          <span className={`truncate ${lost.count > 0 ? 'font-medium text-warn' : 'text-muted'}`}>
            {lostText}
          </span>
        </span>
      </div>

      {onToggleStageMode && (
        <button
          type="button"
          role="switch"
          aria-checked={stageMode}
          aria-label="Stage mode"
          onClick={onToggleStageMode}
          data-testid="desk-stage-mode"
          title="Stage mode: darken the desk and phone around the plate"
          data-stage-keep=""
          className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-sm border px-2 font-sans text-[12px] font-medium transition-colors ${
            stageMode
              ? 'border-lit bg-lit text-on-lit'
              : 'border-border-strong bg-elevated text-text-2 hover:bg-hover hover:text-text'
          }`}
        >
          <Moon size={12} className="shrink-0" aria-hidden />
          <span>{stageMode ? 'Stage mode on' : 'Stage mode'}</span>
        </button>
      )}
    </div>
  );
});
