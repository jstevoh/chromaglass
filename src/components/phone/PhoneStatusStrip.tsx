import { memo } from 'react';
import type { StageStatus } from '../desk/stageMode';

export interface PhoneStatusStripProps {
  status: StageStatus;
}

/**
 * Compact phone counterpart to the desk's fixed status strip (PLAN 54i-11).
 * Keeps all five fixed slots (live, armed, ear, wall, lost) visible without
 * shrinking the plate below its layout share floor.
 */
export const PhoneStatusStrip = memo(function PhoneStatusStrip({ status }: PhoneStatusStripProps) {
  const { live, armed, ear, wall, lost } = status;
  return (
    <div
      className="flex min-w-0 items-center justify-between gap-1.5 rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] leading-tight text-text-2"
      role="region"
      aria-label="Stage status"
      data-testid="phone-status-strip"
    >
      <span
        className={`inline-flex min-w-0 max-w-[24%] shrink items-center gap-1 rounded-xs border px-1 ${
          live.blackout ? 'border-dashed border-border-strong' : 'border-live/60'
        }`}
        data-testid="phone-slot-live"
        data-slot-shape={live.blackout ? 'hollow' : 'solid'}
      >
        <span
          aria-hidden
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            live.blackout ? 'border border-dashed border-text-2 bg-transparent' : 'bg-live'
          }`}
        />
        <span className="truncate font-medium text-text">{live.name}</span>
      </span>

      <span
        className="inline-flex min-w-0 max-w-[22%] shrink items-center gap-0.5 rounded-xs border border-dashed border-accent-border px-1"
        data-testid="phone-slot-armed"
        data-slot-shape="dashed"
      >
        <span aria-hidden className="shrink-0 font-mono text-accent-text">▸</span>
        <span className="truncate">{armed.name ?? 'None'}</span>
      </span>

      <span className="inline-flex min-w-0 max-w-[20%] shrink items-center gap-1" data-testid="phone-slot-ear">
        <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${!ear.listening ? 'bg-dim' : ear.deaf ? 'bg-warn' : 'bg-ok'}`} />
        <span className={`truncate ${ear.deaf ? 'text-warn' : ''}`}>{ear.label}</span>
      </span>

      <span className="inline-flex min-w-0 max-w-[18%] shrink items-center gap-1" data-testid="phone-slot-wall">
        <span aria-hidden className={`h-1.5 w-2 shrink-0 rounded-[1px] border ${wall.connected ? 'border-ok bg-ok/25' : 'border-dim'}`} />
        <span className="truncate">{wall.connected ? 'Wall' : 'Desk'}</span>
      </span>

      <span className="inline-flex min-w-0 shrink items-center gap-0.5" data-testid="phone-slot-lost" data-lost-count={lost.count}>
        <span className={`truncate ${lost.count > 0 ? 'font-medium text-warn' : 'text-muted'}`}>
          {lost.count > 0 ? `${lost.count} lost` : 'OK'}
        </span>
      </span>
    </div>
  );
});
