import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { subscribeAllTouches, type TouchEvent } from '../lib/midiTouch';
import { ACTION_LABELS, type MidiAction } from '../lib/midi';
import { PIN_RANGE } from '../lib/deskPins';
import { PALETTE } from '../constants';
import { PRESETS, livePresetId } from '../presets';
import { addonDialLabel } from '../app/addonShelf';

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
  if (kind === 'addon') {
    const [addon = '', dial = ''] = rest;
    return { name: addonDialLabel(addon, dial) ?? `Add-on: ${addon} · ${dial}` };
  }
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
 *
 * ## Why the words are painted, not rendered
 *
 * The first version rendered the line from the store, so a fader sweep (a new
 * value every flush, ten a second) committed the footer ten times a second,
 * and its "now" state, reset on each message, committed it again. `npm run
 * renders` measured the laptop's fader at 31 commits a second against the 11
 * the desk's own value costs (10 renders and the clock), and 11 with the line
 * taken out: the readout alone was twenty a second, for a line that is read
 * a few times a second at most. Here React is asked only two things, whether
 * the line is up (a boolean, so a sweep flips it once, not ten times a second)
 * and, by a timer, whether it has been quiet for `KEEP_MS`; the name and the
 * percentage are written into the line's own text nodes as the store flushes.
 */
export function MidiFooterReadout({ savedLooks = [] }: {
  savedLooks?: readonly { id: string; name: string }[];
}) {
  const [up, setUp] = useState(false);
  const looks = useRef(savedLooks);
  looks.current = savedLooks;
  const swatchRef = useRef<HTMLSpanElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const lastRef = useRef<Line | undefined>(undefined);

  const paint = () => {
    const latest = lastRef.current;
    const name = nameRef.current;
    const swatchEl = swatchRef.current;
    if (!latest || !name || !swatchEl) return;
    const { name: label, swatch } = labelFor(latest.key, looks.current);
    const reading = latest.key.startsWith('setting:') ? readingFor(latest.key, latest.value) : null;
    const text = `${label}${reading ? ` ${latest.pickup ? `pick up at ${reading.text}` : reading.text}` : ''}`;
    if (name.textContent !== text) name.textContent = text;
    const testId = `midi-activity-${latest.key}`;
    if (name.getAttribute('data-testid') !== testId) name.setAttribute('data-testid', testId);
    swatchEl.style.display = swatch ? '' : 'none';
    if (swatch) swatchEl.style.background = swatch;
  };

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const see = () => {
      const latest = snapshot[0];
      lastRef.current = latest;
      if (timer !== null) clearTimeout(timer);
      timer = null;
      const fresh = !!latest && performance.now() - latest.at <= KEEP_MS;
      // The same value again is no commit, so a sweep costs nothing here.
      setUp(fresh);
      if (!latest || !fresh) return;
      paint();
      timer = setTimeout(see, Math.max(0, latest.at + KEEP_MS - performance.now()) + 20);
    };
    const unsubscribe = subscribeLines(see);
    see();
    return () => {
      unsubscribe();
      if (timer !== null) clearTimeout(timer);
    };
    // `paint` reads refs only; it is not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The line has just come up: its text nodes exist now, so write them.
  useLayoutEffect(() => { if (up) paint(); });

  if (!up) return null;

  return (
    <span
      className="inline-flex min-w-0 items-center gap-1.5 truncate font-mono text-[12px] text-text-2"
      data-testid="midi-footer-activity"
    >
      <span className="shrink-0 text-dim">{'Controller · '}</span>
      <span ref={swatchRef} className="h-2.5 w-2.5 shrink-0 rounded-xs" style={{ display: 'none' }} />
      <span ref={nameRef} className="truncate" />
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
