/**
 * Single owner of the performer's shelf of cartridges (PLAN 34a-10b).
 *
 * The shelf holds the cartridges the app carries (`lib/cartridgeTunnel.ts`: Fractal
 * Tunnel is the first) and the files the performer has opened this sitting, where
 * each dial stands, how much of the picture each is mixed over, and which one is
 * playing. One cartridge plays at a time: the engine has one slot for it.
 *
 * Nothing here touches the GPU or the engine. Every change is said as an ask to
 * `lib/cartridgeBridge.ts`, which does it wherever the plate is drawn: on the
 * page, in a worker, or in the Mac app's helper. Whether a shader compiled comes
 * back the same way (`onCartridgeReport`), and a cartridge is shown as playing
 * only once the GPU has taken it; until then it is starting, and a shader the GPU
 * refuses is taken off again with the GPU's own words shown on its row.
 *
 * What is kept between sittings is where the built-in cartridges' dials and mix
 * stand, under `CARTRIDGE_SHELF_KEY`. Which cartridge was playing is never kept:
 * like an add-on, a cartridge starts off at every opening, so a show never opens
 * inside somebody's shader. A stranger's file is not kept either, only held until
 * the page closes (34a-10f asks whether it should be): kept text would be run
 * again without the performer having picked it that day.
 *
 * A cartridge's dials are not settings. They are not in a saved look and not on
 * MIDI yet (34a-10e, 34a-10g).
 */
import { useSyncExternalStore } from 'react';
import { readCartridgeFile, type CartridgeDial, type CartridgeFile } from '../lib/cartridgeFile';
import { BUILT_IN_CARTRIDGES, type CartridgeManifest } from '../lib/cartridgeTunnel';
import { askCartridge, onCartridgeReport } from '../lib/cartridgeBridge';

export const CARTRIDGE_SHELF_KEY = 'chromaglass-cartridges';
/** The most opened files the shelf holds at once; each may carry 200,000 letters of shader. */
export const CARTRIDGE_FILES_MOST = 24;

const SAVE_DELAY_MS = 120;

interface ShelfEntry {
  manifest: CartridgeManifest;
  /** A file's own shader; a built-in's stays with the engine. */
  wgsl: string | null;
  values: number[];
  mix: number;
  /** What the GPU said of it the last time it was played: null while nothing has been heard. */
  heard: { ok: boolean; error: string } | null;
}

export type CartridgeState = 'off' | 'starting' | 'playing' | 'failed';

export interface CartridgeShelfRow {
  id: string;
  name: string;
  description: string;
  by: string;
  builtIn: boolean;
  dials: { dial: CartridgeDial; value: number }[];
  looks: string[];
  mix: number;
  state: CartridgeState;
  /** The GPU's words when the shader was refused; null otherwise. */
  words: string | null;
}

export interface CartridgeShelfSnapshot { rows: CartridgeShelfRow[]; error: string | null; warnings: string[] }

const holdDial = (d: CartridgeDial, v: number): number => {
  const held = Math.min(d.max, Math.max(d.min, Number.isFinite(v) ? v : d.value));
  if (!d.step) return held;
  // Rounded to a millionth: min + n * step in floats gives 1.4000000000000001 for a look that says 1.4, and that is what would be sent and kept.
  return Math.min(d.max, Math.round((d.min + Math.round((held - d.min) / d.step) * d.step) * 1e6) / 1e6);
};
const holdMix = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1);

const entryOf = (manifest: CartridgeManifest, wgsl: string | null): ShelfEntry =>
  ({ manifest, wgsl, values: manifest.dials.map((d) => d.value), mix: 1, heard: null });

function loadShelf(): Map<string, ShelfEntry> {
  const map = new Map<string, ShelfEntry>();
  for (const m of BUILT_IN_CARTRIDGES) map.set(m.id, entryOf(m, null));
  if (typeof localStorage === 'undefined') return map;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(CARTRIDGE_SHELF_KEY) ?? 'null');
    const kept = raw && typeof raw === 'object' ? (raw as { kept?: unknown }).kept : undefined;
    if (!Array.isArray(kept)) return map;
    for (const item of kept) {
      if (!Array.isArray(item) || typeof item[0] !== 'string') continue;
      const entry = map.get(item[0]);
      if (!entry) continue;
      // Read by the dial's key, so a build that adds a dial or moves one does not hand an old number to the wrong dial.
      const saved = new Map<unknown, unknown>(Array.isArray(item[1]) ? item[1].filter((p): p is [unknown, unknown] => Array.isArray(p) && p.length === 2) : []);
      entry.values = entry.manifest.dials.map((d) => (typeof saved.get(d.key) === 'number' ? holdDial(d, saved.get(d.key) as number) : d.value));
      if (typeof item[2] === 'number') entry.mix = holdMix(item[2]);
    }
  } catch { /* A shelf that cannot be read is an empty shelf: the built-ins at rest. */ }
  return map;
}

const shelf = loadShelf();
let playing: string | null = null;
let fileError: string | null = null;
let fileWarnings: string[] = [];
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function writeShelf(): void {
  saveTimer = undefined;
  if (typeof localStorage === 'undefined') return;
  const kept = [...shelf.values()].filter((e) => e.wgsl === null)
    .map((e) => [e.manifest.id, e.manifest.dials.map((d, i) => [d.key, e.values[i]]), e.mix]);
  try { localStorage.setItem(CARTRIDGE_SHELF_KEY, JSON.stringify({ version: 1, kept })); } catch { /* A full store loses where the dials stood, nothing more. */ }
}
function scheduleSave(): void {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(writeShelf, SAVE_DELAY_MS);
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { if (saveTimer !== undefined) { clearTimeout(saveTimer); writeShelf(); } });
}

const listeners = new Set<() => void>();
let snapshot: CartridgeShelfSnapshot | null = null;
function emit(): void {
  snapshot = null;
  for (const l of listeners) l();
}

function stateOf(id: string, e: ShelfEntry): CartridgeState {
  if (playing === id) return e.heard?.ok ? 'playing' : 'starting';
  return e.heard && !e.heard.ok ? 'failed' : 'off';
}

function readSnapshot(): CartridgeShelfSnapshot {
  if (snapshot) return snapshot;
  const rows: CartridgeShelfRow[] = [...shelf.entries()].map(([id, e]) => {
    const state = stateOf(id, e);
    return {
      id,
      name: e.manifest.name,
      description: e.manifest.description,
      by: e.manifest.made?.by ?? '',
      builtIn: e.wgsl === null,
      dials: e.manifest.dials.map((dial, i) => ({ dial, value: e.values[i] })),
      looks: e.manifest.looks.map((l) => l.name),
      mix: e.mix,
      state,
      words: state === 'failed' ? e.heard?.error || 'The GPU could not compile this cartridge’s shader.' : null,
    };
  });
  snapshot = { rows, error: fileError, warnings: fileWarnings };
  return snapshot;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The shelf as it stands, for a reader that is not a component (the check, scripts/cartridge-entry.ts). */
export function readCartridgeShelf(): CartridgeShelfSnapshot {
  return readSnapshot();
}

export function useCartridgeShelf(): CartridgeShelfSnapshot {
  return useSyncExternalStore(subscribe, readSnapshot, readSnapshot);
}

/** What the GPU made of a shader. A refusal of the one playing takes it off, so the plate is not left waiting on a picture that will not come. */
onCartridgeReport((report) => {
  const entry = shelf.get(report.id);
  if (!entry || playing !== report.id) return;
  entry.heard = { ok: report.ok, error: report.error };
  if (!report.ok) { playing = null; askCartridge({ stop: true }); }
  emit();
});

// ── Actions ──────────────────────────────────────────────────────────

export function playCartridge(id: string): void {
  const e = shelf.get(id);
  if (!e) return;
  playing = id;
  e.heard = null;
  askCartridge(e.wgsl === null
    ? { builtIn: { id, params: [...e.values], mix: e.mix } }
    : { play: { id, wgsl: e.wgsl, params: [...e.values], palette: e.manifest.palette, mix: e.mix, usesFeedback: e.manifest.usesFeedback } });
  emit();
}

export function stopCartridge(): void {
  if (playing === null) return;
  playing = null;
  askCartridge({ stop: true });
  emit();
}

export function setCartridgeDial(id: string, index: number, value: number): void {
  const e = shelf.get(id);
  const dial = e?.manifest.dials[index];
  if (!e || !dial) return;
  e.values[index] = holdDial(dial, value);
  if (playing === id) askCartridge({ set: { params: [...e.values] } });
  if (e.wgsl === null) scheduleSave();
  emit();
}

/** One of the cartridge's own looks: every dial to where the look puts it. */
export function setCartridgeLook(id: string, lookIndex: number): void {
  const e = shelf.get(id);
  const look = e?.manifest.looks[lookIndex];
  if (!e || !look) return;
  e.values = e.manifest.dials.map((d, i) => holdDial(d, look.values[i] ?? d.value));
  if (playing === id) askCartridge({ set: { params: [...e.values] } });
  if (e.wgsl === null) scheduleSave();
  emit();
}

export function setCartridgeMix(id: string, mix: number): void {
  const e = shelf.get(id);
  if (!e) return;
  e.mix = holdMix(mix);
  if (playing === id) askCartridge({ set: { mix: e.mix } });
  if (e.wgsl === null) scheduleSave();
  emit();
}

export function setCartridgeFileError(message: string | null): void {
  fileError = message;
  fileWarnings = [];
  emit();
}

/** Open a cartridge file's text onto the shelf. It does not start: the performer does that. */
export function addCartridgeFile(text: string): void {
  let file: CartridgeFile;
  let warnings: string[];
  try {
    ({ cartridge: file, warnings } = readCartridgeFile(text));
  } catch (err) {
    setCartridgeFileError(err instanceof Error ? err.message : 'That file could not be read as a cartridge.');
    return;
  }
  const there = shelf.get(file.id);
  if (there && there.wgsl === null) {
    setCartridgeFileError(`ChromaGlass already carries a cartridge with the id "${file.id}". Give the file an id of its own to open it beside that one.`);
    return;
  }
  if (!there && [...shelf.values()].filter((e) => e.wgsl !== null).length >= CARTRIDGE_FILES_MOST) {
    setCartridgeFileError(`The shelf holds at most ${CARTRIDGE_FILES_MOST} opened cartridges. Remove one to open another.`);
    return;
  }
  // A file opened again replaces the copy on the shelf; if that copy was playing it stops, so what plays is always what was last started by hand.
  if (playing === file.id) { playing = null; askCartridge({ stop: true }); }
  const { wgsl, ...manifest } = file;
  shelf.set(file.id, entryOf(manifest, wgsl));
  fileError = null;
  fileWarnings = warnings;
  emit();
}

/** Take an opened file off the shelf. A built-in stays: there is nothing to open it from again. */
export function removeCartridge(id: string): void {
  const e = shelf.get(id);
  if (!e || e.wgsl === null) return;
  if (playing === id) { playing = null; askCartridge({ stop: true }); }
  shelf.delete(id);
  emit();
}
