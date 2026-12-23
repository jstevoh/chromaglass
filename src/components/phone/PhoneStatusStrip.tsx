import { memo } from 'react';
import { onAir, useLiveShow } from '../../lib/liveShow';
import { destinationInTrouble } from '../desk/OnAirPill';
import { slotState, type StageStatus } from '../desk/stageMode';
import { LIVE } from '../ui';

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
  const show = useLiveShow();
  const air = onAir(show);
  const trouble = air && show.destinations.some(destinationInTrouble);
  return (
    <div
      className="flex min-w-0 items-center justify-between gap-1.5 rounded-md border border-border bg-surface px-2 py-px text-[12px] leading-tight text-text-2"
      role="region"
      aria-label="Stage status"
      data-testid="phone-status-strip"
    >
      {/*
        On air (55-2), as on the desk's strip: a window that streams and is
        laid out as the phone (a touch screen on the Mac) says so in the one
        strip it keeps. Only while streaming, ahead of the five slots.
      */}
      {air && (
        <span
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xs border px-1 font-mono font-semibold uppercase ${trouble ? LIVE : 'border-live-border bg-live-bg text-live'}`}
          data-testid="phone-slot-air"
          data-live-state={trouble ? 'trouble' : 'live'}
        >
          <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${trouble ? 'bg-bg' : 'bg-live animate-pulse'}`} />
          On air
        </span>
      )}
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
        {/* The state alone (55-2): "Quiet", not "Mic · quiet" cut to "Mic ·". The whole label is the title. */}
        <span className={`truncate ${ear.deaf ? 'text-warn' : ''}`} title={`Ear: ${ear.label}`}>{slotState(ear.label).state}</span>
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
