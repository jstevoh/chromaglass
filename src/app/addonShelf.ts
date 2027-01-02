/**
 * Single owner of the performer's shelf of add-on files (PLAN 61c-2, docs/addons.md).
 *
 * The shelf keeps the validated files and each dial's resting value in `localStorage`
 * under `ADDON_SHELF_KEY`, and never stores which add-ons were running, so every show
 * opens with every add-on off. Made ids may be up to 80 characters with dots, and may
 * legally be `constructor` or `..`: the shelf is always a `Map` and is serialized as
 * an array, never as object keys, paths or file names.
 *
 * `server/addons.js` accepts names matching `/^[a-z0-9][a-z0-9-]{0,39}$/` (40 chars,
 * no dots). `serverIdFor` maps each made id deterministically onto that alphabet with
 * disjoint prefixes (`a-` for short dot-free ids, `h-` plus 152 bits of SHA-256 for
 * everything else), while passing `seedOf(made.id)` explicitly so `Math.random` always
 * starts from the file's own id.
 */
import { useSyncExternalStore } from 'react';
import { readAddonFile, type AddonDial, type AddonFile } from '../lib/addonFile';
import { cleanSetItemAddons } from '../lib/addonMidi';
import { seedOf } from '../addons/words';
import { getAddonsDoor, type AddonDoorNow } from './addonsDoor';

export const ADDON_SHELF_KEY = 'chromaglass-addons';

const SAVE_DELAY_MS = 120;
const SHORT_ID_RE = /^[a-z0-9-]{1,38}$/;

interface StoredAddonEntry {
  addon: AddonFile;
  dials: [string, number][];
}
interface StoredAddonShelf {
  version: 1;
  addons: StoredAddonEntry[];
}

interface ShelfEntry {
  addon: AddonFile;
  serverId: string;
  dials: Map<string, number>;
  /** Status object present when this entry was replaced or re-added, so old fault words never leak onto the new copy. */
  clearedNow: AddonDoorNow | undefined;
}

export interface AddonShelfRow {
  id: string;
  name: string;
  description: string;
  by: string;
  version?: string;
  dials: { dial: AddonDial; value: number }[];
  running: boolean;
  /** Why it ended when it was not the performer; null otherwise. */
  words: string | null;
  /** Shown while running when the show guard is holding a dial for the performer's hand (PLAN 61c-7). */
  waiting: string | null;
}

export interface AddonShelfSnapshot {
  rows: AddonShelfRow[];
  error: string | null;
  /** Plain-word notice when a set item skipped an add-on that is no longer installed. */
  notice: string | null;
}

// ── FIPS 180-4 SHA-256 (synchronous, zero dependencies) ──────────────

const SHA_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

function sha256Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((x) => x.toString(16).padStart(8, '0')).join('');
}

/** Deterministic server id matching `/^[a-z0-9][a-z0-9-]{0,39}$/` with disjoint prefixes so `dye.works` and `dye-works` never share one. */
export function serverIdFor(madeId: string): string {
  return SHORT_ID_RE.test(madeId) ? `a-${madeId}` : `h-${sha256Hex(madeId).slice(0, 38)}`;
}

// ── Persistence (never stores running state) ─────────────────────────

function defaultDials(addon: AddonFile): Map<string, number> {
  return new Map(addon.dials.map((d) => [d.key, d.value]));
}

function clampDial(d: AddonDial, v: number): number {
  return Math.min(d.max, Math.max(d.min, v));
}

function loadShelf(): Map<string, ShelfEntry> {
  const map = new Map<string, ShelfEntry>();
  if (typeof localStorage === 'undefined') return map;
  let raw: unknown;
  try {
    const text = localStorage.getItem(ADDON_SHELF_KEY);
    if (!text) return map;
    raw = JSON.parse(text);
  } catch {
    return map;
  }
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as StoredAddonShelf).addons)) return map;
  for (const item of (raw as StoredAddonShelf).addons) {
    if (!item || typeof item !== 'object') continue;
    const rawAddon = (item as StoredAddonEntry).addon;
    if (!rawAddon || typeof rawAddon !== 'object') continue;
    try {
      const { addon } = readAddonFile(JSON.stringify(rawAddon));
      const dials = defaultDials(addon);
      const saved = (item as StoredAddonEntry).dials;
      if (Array.isArray(saved)) {
        const spec = new Map(addon.dials.map((d) => [d.key, d]));
        for (const pair of saved) {
          if (!Array.isArray(pair) || pair.length !== 2) continue;
          const [k, v] = pair;
          const d = typeof k === 'string' ? spec.get(k) : undefined;
          if (d && typeof v === 'number' && Number.isFinite(v)) dials.set(k, clampDial(d, v));
        }
      }
      map.set(addon.made.id, { addon, serverId: serverIdFor(addon.made.id), dials, clearedNow: undefined });
    } catch {
      // Ignore any corrupted entry; valid ones still load.
    }
  }
  return map;
}

const shelf = loadShelf();
/** Made ids turned on by the current set item (never saved; leaving the item turns only these off). */
const setOwned = new Set<string>();
const skippedIds = new Set<string>();
let fileError: string | null = null;
let skippedNotice: string | null = null;
let shelfRev = 0;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function writeShelf(): void {
  if (typeof localStorage === 'undefined') return;
  const payload: StoredAddonShelf = {
    version: 1,
    addons: [...shelf.values()].map((e) => ({ addon: e.addon, dials: [...e.dials.entries()] })),
  };
  try {
    localStorage.setItem(ADDON_SHELF_KEY, JSON.stringify(payload));
  } catch {
    // Full or blocked storage leaves the in-memory shelf working for this session.
  }
}

function flushSave(): void {
  if (saveTimer === undefined) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  writeShelf();
}

function scheduleSave(): void {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = undefined; writeShelf(); }, SAVE_DELAY_MS);
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSave);
  window.addEventListener('beforeunload', flushSave);
}

// ── Subscription & snapshot ──────────────────────────────────────────

const listeners = new Set<() => void>();
let lastRev = -1;
let lastNow: AddonDoorNow[] | null = null;
let snapshot: AddonShelfSnapshot = { rows: [], error: null, notice: null };

function emit(): void {
  shelfRev++;
  for (const l of listeners) l();
}

function statusMapOf(nowList: AddonDoorNow[]): Map<string, AddonDoorNow> {
  const m = new Map<string, AddonDoorNow>();
  for (const n of nowList) m.set(n.id, n);
  return m;
}

function readSnapshot(): AddonShelfSnapshot {
  const nowList = getAddonsDoor().now();
  if (lastRev === shelfRev && lastNow === nowList) return snapshot;
  lastRev = shelfRev;
  lastNow = nowList;
  const byServer = statusMapOf(nowList);
  const rows: AddonShelfRow[] = [...shelf.values()].map((entry) => {
    const now = byServer.get(entry.serverId);
    const running = !!now && now.state !== 'ended';
    const showWords = !!now && now !== entry.clearedNow && now.state === 'ended' && !!now.reason && now.reason !== 'off' && !!now.words;
    return {
      id: entry.addon.made.id,
      name: entry.addon.name,
      description: entry.addon.description,
      by: entry.addon.made.by,
      version: entry.addon.made.version,
      dials: entry.addon.dials.map((dial) => ({ dial, value: entry.dials.get(dial.key) ?? dial.value })),
      running,
      words: showWords ? now.words ?? null : null,
      waiting: running && now?.waiting ? now.waiting : null,
    };
  });
  snapshot = { rows, error: fileError, notice: skippedNotice };
  return snapshot;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const unsubAddons = getAddonsDoor().subscribe(listener);
  return () => { listeners.delete(listener); unsubAddons(); };
}

export function useAddonShelf(): AddonShelfSnapshot {
  return useSyncExternalStore(subscribe, readSnapshot, readSnapshot);
}

export function useAddonsRunning(): number {
  const door = getAddonsDoor();
  return useSyncExternalStore(door.subscribe, door.running, door.running);
}

export function stopAllAddons(): void {
  setOwned.clear();
  getAddonsDoor().allOff();
}

function isEntryRunning(entry: ShelfEntry, byServer = statusMapOf(getAddonsDoor().now())): boolean {
  const now = byServer.get(entry.serverId);
  return !!now && now.state !== 'ended';
}

/** Read an add-on dial's current value and bounds for MIDI knobs and feedback, or null when missing. */
export function getAddonDial(madeId: string, key: string): { value: number; min: number; max: number; step?: number } | null {
  const entry = shelf.get(madeId);
  if (!entry) return null;
  const spec = entry.addon.dials.find((d) => d.key === key);
  if (!spec) return null;
  return {
    value: entry.dials.get(key) ?? spec.value,
    min: spec.min,
    max: spec.max,
    ...(spec.step !== undefined ? { step: spec.step } : {}),
  };
}

/** Human-readable name for an add-on dial (`<add-on> · <dial>`), when that add-on and dial are on the shelf. */
export function addonDialLabel(madeId: string, key: string): string | undefined {
  const entry = shelf.get(madeId);
  if (!entry) return undefined;
  const spec = entry.addon.dials.find((d) => d.key === key);
  if (!spec) return undefined;
  return `${entry.addon.name} · ${spec.name}`;
}

/** Permanent made ids of the add-ons running now, capped at the set item's four-add-on limit. */
export function runningAddonIds(): string[] {
  const byServer = statusMapOf(getAddonsDoor().now());
  const ids: string[] = [];
  for (const [id, entry] of shelf.entries()) {
    if (!isEntryRunning(entry, byServer)) continue;
    ids.push(id);
    if (ids.length >= 4) break;
  }
  return ids;
}

/**
 * Hand over to a set item's add-ons: stop any add-on the previous set item
 * turned on that this item does not want, then start any wanted add-on that
 * is not already running. Add-ons the performer turned on by hand are never
 * recorded in `setOwned`, so leaving the item leaves them alone. Missing
 * add-ons are skipped with a plain-word notice so the show goes on.
 */
export function applySetItemAddons(wantIds: readonly string[] | undefined): string[] {
  const { addons } = cleanSetItemAddons(wantIds ?? []);
  const want = new Set(addons);
  for (const id of [...setOwned]) {
    if (want.has(id)) continue;
    setOwned.delete(id);
    setAddonOn(id, false);
  }
  const skipped: string[] = [];
  skippedIds.clear();
  for (const id of want) {
    const entry = shelf.get(id);
    if (!entry) {
      skippedIds.add(id);
      skipped.push(`Add-on “${id}” is not installed, so it was skipped.`);
      continue;
    }
    if (isEntryRunning(entry)) continue;
    setAddonOn(id, true);
    // Record ownership only if starting was not refused synchronously (e.g. four already or unsealed).
    if (isEntryRunning(entry)) setOwned.add(id);
  }
  const nextNotice = skipped.length ? skipped.join(' ') : null;
  if (nextNotice !== skippedNotice) {
    skippedNotice = nextNotice;
    emit();
  }
  if (skipped.length) console.info(`ChromaGlass: ${nextNotice}`);
  return skipped;
}

// ── Actions ──────────────────────────────────────────────────────────

function boundsOf(addon: AddonFile): Record<string, readonly [number, number]> {
  return Object.fromEntries(new Map(addon.dials.map((d) => [d.key, [d.min, d.max] as const])));
}

/** Record a file-read error (such as an oversize file rejected before JSON parsing) without touching the shelf. */
export function setAddonFileError(message: string): void {
  fileError = message;
  emit();
}

/** Validate and add (or replace in place) an add-on file without starting it. */
export function addAddonFile(text: string): { ok: true; id: string } | { ok: false; error: string } {
  let addon: AddonFile;
  try {
    ({ addon } = readAddonFile(text));
  } catch (err) {
    fileError = err instanceof Error ? err.message : 'That file could not be read as an add-on.';
    emit();
    return { ok: false, error: fileError };
  }
  const id = addon.made.id;
  const serverId = serverIdFor(id);
  const prev = shelf.get(id);
  if (prev) getAddonsDoor().off(prev.serverId);
  setOwned.delete(id);
  if (skippedIds.delete(id)) {
    skippedNotice = skippedIds.size ? [...skippedIds].map((x) => `Add-on “${x}” is not installed, so it was skipped.`).join(' ') : null;
  }
  const clearedNow = statusMapOf(getAddonsDoor().now()).get(serverId);
  shelf.set(id, { addon, serverId, dials: defaultDials(addon), clearedNow });
  fileError = null;
  flushSave();
  writeShelf();
  emit();
  return { ok: true, id };
}

export function removeAddon(madeId: string): void {
  const entry = shelf.get(madeId);
  if (!entry) return;
  setOwned.delete(madeId);
  getAddonsDoor().off(entry.serverId);
  shelf.delete(madeId);
  flushSave();
  writeShelf();
  emit();
}

export function setAddonOn(madeId: string, on: boolean): void {
  const entry = shelf.get(madeId);
  if (!entry) return;
  if (!on) {
    setOwned.delete(madeId);
    getAddonsDoor().off(entry.serverId);
    return;
  }
  getAddonsDoor().on({
    id: entry.serverId,
    name: entry.addon.name,
    source: entry.addon.script,
    dials: Object.fromEntries(entry.dials),
    seed: seedOf(madeId),
    dialBounds: boundsOf(entry.addon),
  });
}

export function setAddonDial(madeId: string, key: string, value: number): void {
  const entry = shelf.get(madeId);
  if (!entry || typeof value !== 'number' || !Number.isFinite(value)) return;
  const spec = entry.addon.dials.find((d) => d.key === key);
  if (!spec) return;
  const clamped = clampDial(spec, value);
  if (entry.dials.get(key) === clamped) return;
  entry.dials.set(key, clamped);
  scheduleSave();
  const patch = Object.fromEntries([[key, clamped]]);
  getAddonsDoor().setDials(entry.serverId, patch);
  emit();
}
