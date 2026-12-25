/**
 * "Ready for the show" (PLAN 54r-6): the readings the Ready list is made
 * from, gathered in one place, and `useShowReady()`, which the desk's Ready
 * panel and the phone's Ready card both call. The rules and the sentences
 * are lib/show/showReady.ts's; nothing here decides what is ready.
 *
 * Why a holder, as inputLostNow.ts and projectorNow.ts are: the panel is
 * drawn with no props (`PanelBody`'s own panels are, and a panel that took
 * the engine's status as a prop would redraw the desk's whole tab with it),
 * and three of the readings live only in App(): the engine's status, the
 * ear's `deaf`, and the wake lock. App() is over its size ceiling and may not
 * grow (`npm run sizes`), so they are published from an effect in
 * useDeskHandlers.ts, which App() already calls on every layout, the phone's
 * included. Everything else the list needs is already in a holder of its own
 * (projectorNow, outputsNow, soundNow, inputLostNow, lib/show/wallFill) and is
 * read from there, so no state has two owners.
 *
 * What costs something runs only while a Ready list is on screen: the
 * sound's level is sampled four times a second and the kept files are
 * counted every few seconds, both inside `useShowReady()`'s effects. A show
 * with the panel shut pays for one small publish when the engine's status
 * changes and nothing else.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { BASE } from '../lib/basePath';
import { isPhoneApp } from '../lib/appLink';
import { isDesktopApp, type EngineStatus } from '../lib/platform';
import { readyCache, showReady, soundMoving, type ReadyCache, type ReadyReport, type ReadySignals } from '../lib/show/showReady';
import { readWallFill, subscribeWallFill } from '../lib/show/wallFill';
import { readLiveAudio } from './earNow';
import { useInputLost } from './inputLostNow';
import { midiChosenGone, useOutputsNow } from './outputsNow';
import { useProjectorNow } from './projectorNow';
import { soundSourceWords, useSoundNow } from './soundNow';

/** The three readings only App() holds. */
export interface ReadyFeed {
  engine: ReadySignals['engine'];
  deaf: boolean;
  wake: ReadySignals['wake'];
}

let now: ReadyFeed | null = null;
const listeners = new Set<() => void>();

/**
 * App()'s readings, from useDeskHandlers. The engine's status arrives with a
 * smoothed frame time that is never the same number twice, so what is kept
 * is what the list prints and judges by: whole frames a second (as the frame
 * time that gives them) and the solver's steps to a tenth. Without that the
 * list would be told of a change on every status and redraw to print the
 * same sentence.
 */
export function publishReadyFeed(f: { engine: EngineStatus | null; deaf: boolean; wake: { supported: boolean; held: boolean } | null }): void {
  const e = f.engine;
  const fps = e && e.frameMs > 0 ? Math.round(1000 / e.frameMs) : 0;
  const next: ReadyFeed = {
    engine: e ? {
      engine: e.engine, grid: e.grid, steppedDown: e.steppedDown, gpuUnavailable: e.gpuUnavailable,
      frameMs: fps > 0 ? 1000 / fps : 0,
      stepsPerSec: Math.round((e.stepsPerSec || 0) * 10) / 10,
      stepRate: e.stepRate,
    } : null,
    deaf: f.deaf,
    wake: f.wake ? { supported: f.wake.supported, held: f.wake.held } : null,
  };
  if (JSON.stringify(next) === JSON.stringify(now)) return;
  now = next;
  for (const l of listeners) l();
}

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const readReadyFeed = (): ReadyFeed | null => now;

/** How often the sound's level is read while a Ready list is open, and how many readings are kept (three seconds). */
const SOUND_EVERY_MS = 250;
const SOUND_KEEP = 12;

/**
 * Whether sound is arriving and moving, over the last three seconds. Three,
 * because the line is watched while someone claps or the band checks a
 * channel: long enough that one clap holds the line green while the eye
 * gets to it, short enough that an input pulled out goes amber before the
 * operator has looked away. No ear attached yet reads as zero, which is what
 * the plate hears.
 */
function useSoundMoving(): boolean | null {
  const [moving, setMoving] = useState<boolean | null>(null);
  useEffect(() => {
    const reads: number[] = [];
    const t = setInterval(() => {
      reads.push(readLiveAudio()?.volume ?? 0);
      if (reads.length > SOUND_KEEP) reads.shift();
      setMoving(soundMoving(reads));
    }, SOUND_EVERY_MS);
    return () => clearInterval(t);
  }, []);
  return moving;
}

/** This channel's caches, by the worker's own rule (public/sw.js `ownCache`, main.tsx's copy of it). */
const ownCache = (key: string): boolean => {
  const tag = BASE.replace(/^\/|\/$/g, '').replace(/\//g, '-');
  return tag ? key.startsWith(`chromaglass@${tag}-`) : !key.includes('@');
};

/**
 * The offline copy, read the way the worker made it (public/sw.js's
 * install): the host's `precache-manifest.json` names the version and the
 * files, and the cache of that name holds the ones that arrived. The
 * manifest is fetched fresh because the worker never keeps it; so with the
 * network already down there is no list, and the kept files can only be
 * counted. The cache is looked for by name with `has` first: `open` would
 * make an empty one, and the worker's activate would then have a cache it
 * never filled to tidy away.
 */
async function readOfflineCopy(): Promise<ReadyCache> {
  const own = isDesktopApp() || isPhoneApp();
  const built = !!import.meta.env.PROD;
  const able = typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof caches !== 'undefined';
  if (own || !built || !able) return readyCache({ own, built, able, manifest: null, kept: null, entries: 0 });
  let manifest: { version: string; files: string[] } | null = null;
  try {
    const res = await fetch(`${BASE}precache-manifest.json`, { cache: 'no-store' });
    const html = (res.headers.get('content-type') || '').toLowerCase().includes('text/html');
    if (res.ok && !html) {
      const m = await res.json() as { version?: unknown; files?: unknown };
      if (typeof m.version === 'string' && m.version && Array.isArray(m.files)) {
        manifest = { version: m.version, files: m.files.filter((f): f is string => typeof f === 'string') };
      }
    }
  } catch { /* the network is down, or the host answered with something that is not the list */ }
  let kept: string[] | null = null;
  let entries = 0;
  try {
    if (manifest && await caches.has(manifest.version)) {
      kept = (await (await caches.open(manifest.version)).keys()).map((r) => r.url);
    }
    if (!manifest) {
      for (const key of await caches.keys()) {
        if (!ownCache(key)) continue;
        entries = Math.max(entries, (await (await caches.open(key)).keys()).length);
      }
    }
  } catch { /* storage refused (a private window): nothing is kept, which is what the facts then say */ }
  return readyCache({ own, built, able, manifest, kept, entries });
}

/** How long between counts while the copy is not whole. A first visit's install takes a few seconds on a good line. */
const CACHE_EVERY_MS = 5000;

function useOfflineCopy(): ReadyCache | null {
  const [cache, setCache] = useState<ReadyCache | null>(null);
  useEffect(() => {
    let alive = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      void readOfflineCopy().then((c) => {
        if (!alive) return;
        setCache((prev) => (JSON.stringify(prev) === JSON.stringify(c) ? prev : c));
        // An app's own copy and a whole kept copy do not change under an open page; the rest can, so look again.
        const settled = c.kind === 'own' || (c.kind === 'kept' && c.of > 0 && c.have >= c.of);
        if (!settled) t = setTimeout(look, CACHE_EVERY_MS);
      });
    };
    look();
    return () => { alive = false; if (t) clearTimeout(t); };
  }, []);
  return cache;
}

/**
 * The Ready list, live. Call it from a component that is only mounted while
 * the list is on screen: its effects are the sampling described at the top.
 * On the server (`npm run panelkinds` renders every panel to a string) it
 * reads nothing and returns the list with every line not yet read.
 */
export function useShowReady(): ReadyReport {
  const feed = useSyncExternalStore(subscribe, readReadyFeed, () => null);
  const projector = useProjectorNow();
  const outputs = useOutputsNow();
  const sound = useSoundNow();
  const lost = useInputLost();
  const fills = useSyncExternalStore(subscribeWallFill, readWallFill, () => null);
  const moving = useSoundMoving();
  const cache = useOfflineCopy();
  const midi = outputs.midi;
  // Read during render, beside the store it belongs to: publishMidi sets it in the same call that changes
  // `midi.inputs`, so a controller coming or going has already asked for this render.
  const chosenGone = midiChosenGone();
  return useMemo(() => {
    const app = typeof window !== 'undefined' && isDesktopApp();
    return showReady({
      app,
      sound: { source: sound.source, words: soundSourceWords(sound, app), deaf: !!feed?.deaf, lost: lost ? (lost.label || 'The sound input') : null, moving },
      cast: projector.cast,
      fills,
      wall: projector.wall ? { test: projector.wall.test, identifying: projector.wall.identifying } : null,
      wake: feed?.wake ?? null,
      cache,
      midi: midi ? { supported: midi.supported, on: midi.on, open: midi.open, error: midi.error, inputs: midi.inputs, input: midi.input, chosenGone } : null,
      engine: feed?.engine ?? null,
    });
  }, [feed, projector.cast, projector.wall, sound, lost, fills, moving, cache, midi, chosenGone]);
}
