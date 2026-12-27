/**
 * What this device remembers of the person exporting files (PLAN 61b-10,
 * docs/link.md "What the app remembers of a maker"; `npm run makermemory`).
 *
 * A maker who exports ten looks should not have to type their name and terms
 * ten times, and whoever receives version 2 of a look should be able to tell it
 * from version 1. This keeps three things in `chromaglass-maker` on this
 * device alone (left out of "Back up everything", so a backup opened by
 * somebody else never signs as you):
 *
 * - `by` and `terms` from the last export of a thing of your own (`about` stays
 *   with the thing it describes; an emptied box is remembered as empty; Cancel
 *   remembers nothing; nothing is ever read from an account).
 * - `saved`: a map from each `made.id` minted on this device to a print of the
 *   file last saved for it, with every `made` block and every `createdAt`
 *   omitted at every depth. Being a key in `saved` is also what marks a thing
 *   that already carries a `made` block as yours, so a stranger's work (or a
 *   block with a name and no id) keeps its own words and is never taken for you.
 */
import { askMadeExport } from './madeExport.ts';
import {
  MADE_CUT,
  MADE_DROP,
  madeFromInput,
  madeHasVisible,
  prose,
  readMade,
  withMade,
  words,
  type Made,
} from './strangerFile.ts';

export const MAKER_KEY = 'chromaglass-maker';

/** Upper bounds when reading `chromaglass-maker` back from storage, treated as untrusted. */
const MEMORY_TEXT_MOST = 512_000;
const MEMORY_SAVED_MOST = 5_000;
const PRINT_MOST = 128;

export interface MakerMemory {
  by: string;
  terms: string;
  saved: Record<string, string>;
}

const emptySaved = (): Record<string, string> => Object.create(null) as Record<string, string>;

export const emptyMakerMemory = (): MakerMemory => ({ by: '', terms: '', saved: emptySaved() });

/**
 * Parse stored maker memory defensively, like a stranger's file: bad JSON,
 * wrong types, oversized text, invalid ids, or unknown fields are dropped
 * rather than throwing or poisoning the export sheet.
 */
export function readMakerMemory(text: string | null): MakerMemory {
  const out = emptyMakerMemory();
  if (typeof text !== 'string' || !text || text.length > MEMORY_TEXT_MOST) return out;
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return out; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const o = raw as Record<string, unknown>;
  if (Object.hasOwn(o, 'by')) {
    out.by = words(o.by, MADE_CUT.by) ?? '';
  }
  if (Object.hasOwn(o, 'terms')) {
    const t = prose(o.terms, MADE_CUT.terms);
    out.terms = t?.trim() ? t : '';
  }
  if (Object.hasOwn(o, 'saved') && o.saved && typeof o.saved === 'object' && !Array.isArray(o.saved)) {
    const saved = o.saved as Record<string, unknown>;
    let count = 0;
    for (const k of Object.keys(saved)) {
      if (count >= MEMORY_SAVED_MOST) break;
      // Reuse readMade's exact id validation so stored keys obey the same contract as files.
      if (readMade({ id: k })?.id !== k) continue;
      const v = saved[k];
      if (typeof v === 'string' && v.length > 0 && v.length <= PRINT_MOST) {
        out.saved[k] = v;
        count++;
      }
    }
  }
  return out;
}

export function loadMakerMemory(store?: Pick<Storage, 'getItem'>): MakerMemory {
  try {
    return readMakerMemory((store ?? localStorage).getItem(MAKER_KEY));
  } catch {
    return emptyMakerMemory();
  }
}

export function saveMakerMemory(mem: MakerMemory, store?: Pick<Storage, 'setItem'>): void {
  try {
    (store ?? localStorage).setItem(MAKER_KEY, JSON.stringify(mem));
  } catch {
    /* storage unavailable or full: this export still finishes */
  }
}

/** Whether a thing belongs to this device: it has no `made` block, or its `id` was minted here. */
export function isOwnMade(made: Made | undefined, mem: MakerMemory): boolean {
  const clean = readMade(made);
  if (!clean) return true;
  return !!clean.id && Object.hasOwn(mem.saved, clean.id);
}

function stripIgnored(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(stripIgnored);
  const o = v as Record<string, unknown>;
  const out: Record<string, unknown> = Object.create(null);
  for (const k of Object.keys(o).sort()) {
    // Attribution edits and timestamps (including carried looks inside a set list) never count as a change.
    if (k === 'made' || k === 'createdAt') continue;
    const child = o[k];
    if (child === undefined) continue;
    out[k] = stripIgnored(child);
  }
  return out;
}

function hashText(s: string): string {
  // Four 32-bit lanes mixed synchronously (128 bits) so opening the dialog never awaits SubtleCrypto.
  let h1 = 0xdeadbeef ^ s.length;
  let h2 = 0x41c6ce57 ^ s.length;
  let h3 = 0x9e3779b9 ^ s.length;
  let h4 = 0x85ebca6b ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ (ch + i), 2246822507);
    h4 = Math.imul(h4 ^ (ch ^ (i << 3)), 3266489909);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  h3 = Math.imul(h3 ^ (h3 >>> 16), 2246822507) ^ Math.imul(h4 ^ (h4 >>> 13), 3266489909);
  h4 = Math.imul(h4 ^ (h4 >>> 16), 2246822507) ^ Math.imul(h3 ^ (h3 >>> 13), 3266489909);
  return [h1, h2, h3, h4].map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

/** Print of a serialized file with every `made` block and `createdAt` left out. */
export function filePrint(text: string): string {
  try {
    return hashText(JSON.stringify(stripIgnored(JSON.parse(text))));
  } catch {
    return hashText(text);
  }
}

/**
 * Mint a permanent `made.id` from a thing's name. Always fits `readMade`'s
 * rule (lowercase letters, digits, `.` and `-`, at most 80 characters) even
 * for Japanese or very long names, and carries 48 random bits so two things of
 * the same name on two devices never collide.
 */
export function newMadeId(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56)
    .replace(/-+$/g, '') || 'work';
  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${base}-${suffix}`;
}

/** Increment the last whole number in `version` (`1.9` -> `1.10`, `1.9 live` -> `1.10 live`); leave non-numeric or empty strings untouched. */
export function bumpVersion(version: string): string {
  const next = version.replace(/(\d+)(?!.*\d)/, (n) => (BigInt(n) + 1n).toString());
  return next.length <= MADE_DROP.version ? next : version;
}

function sameMade(a: Made | undefined, b: Made | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const ka = Object.keys(a) as (keyof Made)[];
  const kb = Object.keys(b) as (keyof Made)[];
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
}

function cleanVersionInput(raw: string): string | undefined {
  const trimmed = raw.trim();
  return trimmed.length > 0 && trimmed.length <= MADE_DROP.version && words(trimmed, MADE_DROP.version) === trimmed
    ? trimmed
    : undefined;
}

export interface ItemMadeExportOptions<T extends { made?: Made }> {
  title: string;
  item: T;
  /** Name used to mint `made.id` on the first export that says anything. */
  name: string;
  /** Serializes the item into the exact file downloaded; also hashed (without `made` or `createdAt`) to detect edits. */
  write: (item: T) => string;
  /** Downloads the serialized file. */
  download: (item: T, text: string) => void;
  /** Stores the item back on this device with its updated `made` block. */
  keep?: (item: T) => void;
  /** Built-in items belong to nobody: empty boxes, no version box, nothing remembered or kept. */
  nobody?: boolean;
  note?: string;
}

/**
 * Shared export flow for all five single-item file types (look, sequence, set
 * list, liquid, song show), on both the desk and the phone.
 */
export function askItemMadeExport<T extends { made?: Made }>(opts: ItemMadeExportOptions<T>): void {
  if (opts.nobody) {
    askMadeExport({
      title: opts.title,
      note: opts.note ?? 'Leave blank to export without maker details. Only what you type here is added to the file.',
      multi: true,
      onExport: (draft) => {
        const next = withMade(opts.item, madeFromInput(draft));
        opts.download(next, opts.write(next));
      },
    });
    return;
  }

  const mem = loadMakerMemory();
  const base = readMade(opts.item.made);
  const own = isOwnMade(base, mem);
  // Pre-fill `by` and `terms` from device memory only when your thing has no `made` block yet; `about` stays with the thing.
  const initial: Made | undefined = own && !base
    ? readMade({ by: mem.by, terms: mem.terms })
    : base;

  const currentPrint = filePrint(opts.write(opts.item));
  const lastPrint = base?.id && Object.hasOwn(mem.saved, base.id) ? mem.saved[base.id] : undefined;
  const startVersion = !base
    ? '1'
    : own && lastPrint !== undefined && lastPrint !== currentPrint
      ? bumpVersion(base.version ?? '')
      : (base.version ?? '');

  askMadeExport({
    title: opts.title,
    note: opts.note,
    initial,
    version: startVersion,
    onExport: (draft) => {
      const typed = readMade({ by: draft.by, about: draft.about, terms: draft.terms });
      const typedVersion = draft.version !== undefined ? draft.version.trim() : (base?.version ?? '');
      const versionChanged = draft.version !== undefined && typedVersion !== startVersion;
      const version = cleanVersionInput(typedVersion);

      let nextMade: Made | undefined;
      if (own && !base) {
        // Saved with all three boxes empty (and the default version untouched), a fresh thing gets no block at all.
        if (!madeHasVisible(typed) && !versionChanged) {
          nextMade = undefined;
        } else {
          nextMade = readMade({
            id: newMadeId(opts.name),
            version,
            by: typed?.by,
            about: typed?.about,
            terms: typed?.terms,
          });
        }
      } else {
        // Existing id (yours or a stranger's) and reserved maker key stay intact; a stranger's thing with no id stays without one.
        nextMade = readMade({
          id: base?.id,
          version,
          by: typed?.by,
          about: typed?.about,
          terms: typed?.terms,
          maker: base?.maker,
        });
      }

      const next = withMade(opts.item, nextMade);
      const text = opts.write(next);

      if (own) {
        const latest = loadMakerMemory();
        latest.by = typed?.by ?? '';
        latest.terms = typed?.terms ?? '';
        if (nextMade?.id) latest.saved[nextMade.id] = filePrint(text);
        saveMakerMemory(latest);
      }
      if (opts.keep && !sameMade(base, nextMade)) opts.keep(next);
      opts.download(next, text);
    },
  });
}
