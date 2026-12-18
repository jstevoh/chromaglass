import { useEffect, useState, useSyncExternalStore } from 'react';
import { subscribeAllTouches, type TouchEvent } from '../lib/midiTouch';
import { ACTION_LABELS, type MidiAction } from '../lib/midi';
import { PIN_RANGE } from '../lib/deskPins';
import { PALETTE } from '../constants';
import { PRESETS, livePresetId } from '../presets';

/**
 * What the controller is doing, in words, without covering a panel.
 *
 * The last message sits in the desk's footer beside the sound readout, and the
 * running list of recent messages sits inside the MIDI panel. Neither shows
 * anything until a message has arrived — before that, nothing is drawn.
 *
 * ## Why it buffers
 *
 * A fader sweep is a hundred messages a second. Setting React state on each
 * one would re-render at that rate to show a number nobody can read. Events
 * land in a module buffer and flush at `FLUSH_MS` (100 ms), ten times a second.
 */

/** How long the footer's last message stays after the last time it moved. */
const KEEP_MS = 4000;
/** How many lines at once in the MIDI panel's list. */
const LINES = 6;
/** How often the buffer is turned into a render. */
const FLUSH_MS = 100;

interface Line {
  key: string;
  at: number;
  value?: number;
  /** A fader soft takeover is holding back: a hand is on it, nothing moved. */
  pickup?: boolean;
}

const buffer = new Map<string, Line>();
let snapshot: Line[] = [];
let subscribers = 0;
let stopTouch: (() => void) | null = null;
let flushTimer: ReturnType<typeof setInterval> | null = null;
const storeListeners = new Set<() => void>();

function rebuildSnapshot() {
  const next = [...buffer.values()].sort((a, b) => b.at - a.at).slice(0, LINES);
  if (
    snapshot.length === next.length
    && snapshot.every((p, i) => p.key === next[i].key && p.at === next[i].at && p.value === next[i].value && p.pickup === next[i].pickup)
  ) {
    return;
  }
  snapshot = next;
  for (const fn of storeListeners) fn();
}

function startStore() {
  if (stopTouch) return;
  stopTouch = subscribeAllTouches((e: TouchEvent) => {
    // Keyed, so a fader being swept is one line that keeps moving rather
    // than four hundred lines all saying the same control.
    buffer.set(e.key, { key: e.key, at: e.at, value: e.value, pickup: e.kind === 'pickup' });
  });
  flushTimer = setInterval(rebuildSnapshot, FLUSH_MS);
}

function stopStore() {
  if (subscribers > 0) return;
  stopTouch?.();
  stopTouch = null;
  if (flushTimer !== null) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
}

function subscribeLines(fn: () => void): () => void {
  subscribers++;
  startStore();
  storeListeners.add(fn);
  return () => {
    storeListeners.delete(fn);
    subscribers = Math.max(0, subscribers - 1);
    stopStore();
  };
}

const getLines = (): Line[] => snapshot;

function labelFor(key: string, presets: readonly { id: string; name: string }[]): { name: string; swatch?: string } {
  const [kind, ...rest] = key.split(':');
  const id = rest.join(':');
  if (kind === 'setting') return { name: PIN_RANGE.get(id)?.label ?? id };
  if (kind === 'action') return { name: ACTION_LABELS[id as MidiAction] ?? id };
  if (kind === 'preset') {
    const liveId = livePresetId(id);
    const found = presets.find(p => p.id === liveId) ?? PRESETS.find(p => p.id === liveId);
    return { name: found?.name ?? id };
  }
  if (kind === 'setlist') return { name: `Set list #${Number(id) + 1}` };
  if (kind === 'dye') {
    const c = PALETTE[Number(id)];
    return { name: c?.name ?? `Dye ${id}`, swatch: c?.hex };
  }
  if (kind === 'voices') return { name: `Notes as voices (${id || 'dropper'})` };
  return { name: key };
}

/** Where a setting sits in its own travel, as a percentage. */
function readingFor(key: string, value: number | undefined): { pct: number; text: string } | null {
  if (value === undefined) return null;
  const spec = PIN_RANGE.get(key.slice('setting:'.length));
  if (!spec) return null;
  const span = spec.max - spec.min || 1;
  const pct = Math.max(0, Math.min(1, (value - spec.min) / span));
  return { pct, text: `${Math.round(pct * 100)}%` };
}

/**
 * The last controller message, shown in the desk footer beside the sound readout.
 * Renders nothing until a message arrives, and clears after `KEEP_MS` of quiet.
 */
export function MidiFooterReadout({ savedLooks = [] }: {
  savedLooks?: readonly { id: string; name: string }[];
}) {
  const lines = useSyncExternalStore(subscribeLines, getLines, getLines);
  const [now, setNow] = useState(() => performance.now());
  const latest = lines[0];

  useEffect(() => {
    if (!latest) return;
    setNow(performance.now());
    const remain = Math.max(0, latest.at + KEEP_MS - performance.now()) + 20;
    const id = setTimeout(() => setNow(performance.now()), remain);
    return () => clearTimeout(id);
  }, [latest]);

  if (!latest || now - latest.at > KEEP_MS) return null;

  const { name, swatch } = labelFor(latest.key, savedLooks);
  const reading = latest.key.startsWith('setting:') ? readingFor(latest.key, latest.value) : null;

  return (
    <span
      className="inline-flex min-w-0 items-center gap-1.5 truncate font-mono text-[12px] text-text-2"
      data-testid="midi-footer-activity"
    >
      <span className="shrink-0 text-dim">{'Controller · '}</span>
      {swatch && <span className="h-2.5 w-2.5 shrink-0 rounded-xs" style={{ background: swatch }} />}
      <span className="truncate" data-testid={`midi-activity-${latest.key}`}>
        {name}
        {reading ? ` ${latest.pickup ? `pick up at ${reading.text}` : reading.text}` : ''}
      </span>
    </span>
  );
}

/**
 * The running list of recent controller messages, inside the MIDI panel.
 * Renders nothing until a message arrives.
 */
export function MidiActivityList({ presets }: {
  presets: readonly { id: string; name: string }[];
}) {
  const lines = useSyncExternalStore(subscribeLines, getLines, getLines);
  if (lines.length === 0) return null;

  return (
    <div className="mb-4" data-testid="midi-activity-list">
      <h3 className="mb-2 text-[12px] text-muted">Controller</h3>
      <div className="flex flex-col gap-1" data-testid="midi-activity-lines">
        {lines.map(l => {
          const { name, swatch } = labelFor(l.key, presets);
          const reading = l.key.startsWith('setting:') ? readingFor(l.key, l.value) : null;
          return (
            <div
              key={l.key}
              className="rounded-md border border-white/10 bg-white/5 px-2 py-1.5"
              data-testid={`midi-activity-${l.key}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  {swatch && <span className="h-2.5 w-2.5 shrink-0 rounded-xs" style={{ background: swatch }} />}
                  <span className="truncate text-[12px] font-medium text-text">{name}</span>
                </span>
                {/*
                  A held fader says what it is waiting for rather than a
                  value it has not set. Soft takeover is right to hold it —
                  a fader that has been handed a new setting must not slam it
                  to wherever the hardware is standing — but in silence it is
                  indistinguishable from MIDI not working, and the same
                  reaction fixes only one of those.
                */}
                {reading && (
                  <span className={`shrink-0 font-mono text-[11px] ${l.pickup ? 'text-dim' : 'text-text-2'}`}>
                    {l.pickup ? `pick up at ${reading.text}` : reading.text}
                  </span>
                )}
              </div>
              {reading && (
                <div className="mt-1 h-[3px] w-full rounded-full bg-active">
                  <div className={`h-full rounded-full ${l.pickup ? 'bg-dim' : 'bg-text'}`} style={{ width: `${reading.pct * 100}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
