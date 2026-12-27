import { useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  addAutomationLane, clearAutomationLane, drawLaneSegment, formatLaneValue,
  lanePolylinePoints, MAX_AUTOMATION_LANES, removeAutomationLane, replaceAutomationLane,
  sampleLane, settingSpecOf, toggleAutomationLane, valueFromUnit,
  type AutomationLane, type AutomationPoint,
} from '../lib/automationLanes';
import { LEARNABLE_SETTINGS } from '../lib/midi';
import type { VisualizerSettings } from '../types';

/**
 * Automation lanes beneath the song score (PLAN 34e).
 *
 * One component for both surfaces:
 * - On the desk (`touch` false): pick any MIDI-learnable setting (§5), draw a
 *   freehand curve directly across the song's `0..1` timeline, clear or remove
 *   it, and switch it on or off.
 * - On the phone (`touch` true): read-only curve previews with current values
 *   and 44 px switches to turn each lane on or off.
 */

export interface AutomationLanesProps {
  lanes: readonly AutomationLane[];
  /** Playhead position across the song (`0..1`). */
  playheadX: number;
  /** Section dividers as normalised `0..1` start offsets. */
  sectionStarts?: readonly number[];
  /** Desk callback to persist the updated lane list on the song map. */
  onSaveLanes?: (next: AutomationLane[]) => void;
  /** Phone/desk callback to switch a single lane on or off. */
  onToggleLane?: (laneId: string, enabled: boolean) => void;
  touch?: boolean;
  /** Grey and switch off lane edits and switches when the remote has no live show. */
  disabled?: boolean;
}

function pointFromEvent(
  e: PointerEvent<HTMLDivElement>,
  key: keyof VisualizerSettings,
): AutomationPoint | null {
  const r = e.currentTarget.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  const x = (e.clientX - r.left) / r.width;
  const unitY = 1 - (e.clientY - r.top) / r.height;
  const v = valueFromUnit(key, unitY);
  return v === null ? null : { x, v };
}

export function AutomationLanes({
  lanes, playheadX, sectionStarts = [], onSaveLanes, onToggleLane, touch = false, disabled = false,
}: AutomationLanesProps) {
  const [pickKey, setPickKey] = useState<string>(String(LEARNABLE_SETTINGS[0]?.key ?? 'audioImpact'));
  const drawRef = useRef<{ laneId: string; last: AutomationPoint; lanes: AutomationLane[] } | null>(null);
  const canDraw = !touch && !!onSaveLanes;

  const availableSettings = useMemo(() => {
    const used = new Set(lanes.map((l) => String(l.key)));
    return LEARNABLE_SETTINGS.filter((s) => !used.has(String(s.key)));
  }, [lanes]);

  const effectivePick = availableSettings.some((s) => String(s.key) === pickKey)
    ? pickKey
    : String(availableSettings[0]?.key ?? '');

  const btnH = touch ? 'h-11 text-[14px]' : 'h-7 text-[12px]';
  const btn = `${btnH} rounded-md border border-border bg-elevated px-2 text-text-2 hover:bg-hover active:bg-active disabled:opacity-65`;

  const handleAdd = () => {
    if (disabled || !onSaveLanes || !effectivePick) return;
    const spec = LEARNABLE_SETTINGS.find((s) => String(s.key) === effectivePick);
    if (!spec) return;
    onSaveLanes(addAutomationLane(lanes, spec.key));
  };

  const handleToggle = (lane: AutomationLane) => {
    if (disabled) return;
    const nextEnabled = !lane.enabled;
    if (onToggleLane) onToggleLane(lane.id, nextEnabled);
    else if (onSaveLanes) onSaveLanes(toggleAutomationLane(lanes, lane.id, nextEnabled));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>, lane: AutomationLane) => {
    if (disabled || !canDraw || !onSaveLanes) return;
    const pt = pointFromEvent(e, lane.key);
    if (!pt) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const updated = drawLaneSegment(lane, pt, pt);
    const nextLanes = replaceAutomationLane(lanes, updated);
    drawRef.current = { laneId: lane.id, last: pt, lanes: nextLanes };
    onSaveLanes(nextLanes);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>, lane: AutomationLane) => {
    if (disabled || !canDraw || !onSaveLanes) return;
    const active = drawRef.current;
    if (!active || active.laneId !== lane.id) return;
    const pt = pointFromEvent(e, lane.key);
    if (!pt) return;
    const current = active.lanes.find((l) => l.id === lane.id) ?? lane;
    const updated = drawLaneSegment(current, active.last, pt);
    const nextLanes = replaceAutomationLane(active.lanes, updated);
    drawRef.current = { laneId: lane.id, last: pt, lanes: nextLanes };
    onSaveLanes(nextLanes);
  };

  const onPointerEnd = () => { drawRef.current = null; };

  if (touch && lanes.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-2" data-testid="score-automation">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[12px] font-medium text-text-2">Automation lanes</span>
        {canDraw && availableSettings.length > 0 && lanes.length < MAX_AUTOMATION_LANES && (
          <div className="ml-auto flex items-center gap-1.5">
            <select
              aria-label="Setting for new automation lane"
              data-testid="automation-setting-picker"
              disabled={disabled}
              value={effectivePick}
              onChange={(e) => setPickKey(e.target.value)}
              className="h-7 max-w-[160px] rounded-md border border-border bg-elevated px-1.5 text-[12px] text-text disabled:opacity-65"
            >
              {availableSettings.map((s) => (
                <option key={String(s.key)} value={String(s.key)}>{s.label}</option>
              ))}
            </select>
            <button
              type="button"
              className={btn}
              disabled={disabled}
              onClick={handleAdd}
              data-testid="automation-add"
            >
              + Lane
            </button>
          </div>
        )}
      </div>

      {lanes.length === 0 && canDraw && (
        <p className="text-[12px] text-dim" data-testid="automation-empty">
          Pick a setting to draw a curve that plays with this song.
        </p>
      )}

      {lanes.map((lane) => {
        const spec = settingSpecOf(lane.key);
        const label = spec?.label ?? String(lane.key);
        const nowVal = sampleLane(lane, playheadX);
        const pointsStr = lanePolylinePoints(lane);
        const laneHeight = touch ? 40 : 48;
        return (
          <div key={lane.id} className="flex flex-col gap-1" data-testid={`automation-lane-${lane.id}`} data-key={String(lane.key)}>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={lane.enabled}
                disabled={disabled}
                onClick={() => handleToggle(lane)}
                data-testid={`automation-toggle-${lane.id}`}
                className={`${btnH} rounded-md border px-2 font-medium disabled:opacity-65 ${lane.enabled
                  ? 'border-accent-border bg-accent-bg text-accent-text'
                  : 'border-border bg-elevated text-text-2'}`}
              >
                {lane.enabled ? 'On' : 'Off'}
              </button>
              <span className="min-w-0 flex-1 truncate text-[12px] text-text">
                {label}
                {nowVal !== null && (
                  <span className="ml-1.5 font-mono text-dim" data-testid={`automation-value-${lane.id}`}>
                    {formatLaneValue(lane.key, nowVal)}
                  </span>
                )}
              </span>
              {canDraw && onSaveLanes && (
                <>
                  <button
                    type="button"
                    className={btn}
                    onClick={() => onSaveLanes(clearAutomationLane(lanes, lane.id))}
                    disabled={disabled || lane.points.length === 0}
                    aria-label={`Clear ${label} curve`}
                    data-testid={`automation-clear-${lane.id}`}
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    className={btn}
                    disabled={disabled}
                    onClick={() => onSaveLanes(removeAutomationLane(lanes, lane.id))}
                    aria-label={`Remove ${label} lane`}
                    data-testid={`automation-remove-${lane.id}`}
                  >
                    ×
                  </button>
                </>
              )}
            </div>
            <div
              role={canDraw ? 'application' : 'img'}
              aria-disabled={disabled || undefined}
              aria-label={canDraw ? `Draw ${label} automation curve` : `${label} automation curve`}
              data-testid={`automation-canvas-${lane.id}`}
              onPointerDown={canDraw ? (e) => onPointerDown(e, lane) : undefined}
              onPointerMove={canDraw ? (e) => onPointerMove(e, lane) : undefined}
              onPointerUp={canDraw ? onPointerEnd : undefined}
              onPointerCancel={canDraw ? onPointerEnd : undefined}
              className={`relative w-full overflow-hidden rounded-md border border-border bg-bg select-none ${canDraw ? (disabled ? 'cursor-not-allowed' : 'cursor-crosshair touch-none') : ''}`}
              style={{ height: laneHeight, opacity: lane.enabled ? 1 : 0.45 }}
            >
              {sectionStarts.map((sx, i) => (
                <span
                  key={i}
                  className="pointer-events-none absolute bottom-0 top-0 border-l border-border/50"
                  style={{ left: `${sx * 100}%` }}
                />
              ))}
              {pointsStr ? (
                <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                  <polyline
                    fill="none"
                    stroke={lane.enabled ? 'var(--color-accent-text)' : 'var(--color-text-2)'}
                    strokeWidth={1.6}
                    vectorEffect="non-scaling-stroke"
                    points={pointsStr}
                  />
                </svg>
              ) : (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] text-dim">
                  {canDraw ? 'Drag to draw' : 'Empty lane'}
                </span>
              )}
              <span
                className="pointer-events-none absolute bottom-0 top-0 w-0.5 -translate-x-1/2 bg-text/75"
                style={{ left: `${playheadX * 100}%` }}
              />
              {spec && !touch && (
                <>
                  <span className="pointer-events-none absolute left-1 top-0.5 font-mono text-[11px] text-dim">{spec.max}</span>
                  <span className="pointer-events-none absolute bottom-0.5 left-1 font-mono text-[11px] text-dim">{spec.min}</span>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
