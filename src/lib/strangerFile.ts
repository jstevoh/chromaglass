/**
 * What a file from someone else may hold (PLAN 61b-1; `npm run strangerfile`).
 *
 * Looks, sequences, set lists, liquids and song shows are files people hand to
 * each other. Each reader was written when such a file came from the same
 * person's other machine, and trusted it about everything but its settings. A
 * stranger's file can be a gigabyte, a hundred thousand boxes inside each
 * other, a name of a million letters, or a list where a word should be, and
 * none of that needs malice: a script with one mistake in it writes the same.
 *
 * This is the one place the limits live, with the few helpers every reader
 * uses to keep them, so the five kinds of file cannot drift apart, and so the
 * published description of the formats has one thing to copy. It imports
 * nothing, because `npm run liquidfile` runs its reader in plain Node.
 *
 * Two rules decide every case:
 *
 * - **Text is cut, a list is refused.** A name cut at two hundred letters is
 *   still that name. A show cut at its five hundredth item is a different show,
 *   and nobody would notice until it stopped on the night.
 * - **The owner's own shelf is not a stranger's file.** Some of these readers
 *   also open what the app keeps in the browser. The text limits apply there
 *   too and are set where nobody typing would meet them; the counts and the
 *   room's rule apply only at a file's door, because a shelf that refused to
 *   open would be somebody's work gone.
 */

/**
 * The biggest file opened, in letters. The browser's own shelf holds about five
 * million, so nothing bigger could be kept once it was read, and a set of five
 * hundred looks is about seven: past this it is not one of our files.
 */
export const FILE_MOST = 8_000_000;
/** How many boxes deep a file may go. The deepest the app writes is a cord's band in a look in a set list, eight down. */
const DEPTH_MOST = 24;

/** The most letters in each kind of text. A name on a pad shows about twenty; a note is a page. */
export const NAME_MOST = 200;
export const PROSE_MOST = 4000;
export const ID_MOST = 120;
/** A song's title or artist: the longest real ones pass three hundred only by meaning to. */
export const SONG_MOST = 300;

/** How many of each thing one file may carry. A long night is about sixty items; each of these is several times what a real show uses. */
export const MOST = { stages: 500, looks: 500, sequences: 200, items: 2000, shows: 2000, actions: 500, rides: 64 } as const;
const WARNINGS_MOST = 50, WARNING_LETTERS = 240;

/*
  Letters that are not letters. Control characters do nothing on a screen but
  can break a file name or a log; the ones that turn the reading direction
  round can make a name read as something it is not (one that ends in "exe"
  read as one that ends in "json"); the two odd line breaks end a line in some places and not
  others. The joiner that holds an emoji family together is not one of them,
  nor is anything a person types in any language. Markup is left alone on
  purpose: the app only ever draws a name as text, so `<b>` in one is five
  letters, and taking them out would be changing somebody's name for a danger
  that is not there.
*/
// eslint-disable-next-line no-control-regex
const NOT_LETTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g;
// eslint-disable-next-line no-control-regex
const NOT_LETTERS_NOR_LINES = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g;

/** The first `most` letters, never half of one: a cut in the middle of an emoji leaves a broken character no font can draw. */
function cut(s: string, most: number): string {
  if (s.length <= most) return s;
  const end = s.charCodeAt(most - 1);
  return s.slice(0, end >= 0xd800 && end <= 0xdbff ? most - 1 : most);
}

/** One line of text (a name, a title): cleaned, trimmed and cut; undefined when it is not text or nothing is left. */
export function words(v: unknown, most: number = NAME_MOST): string | undefined {
  if (typeof v !== 'string') return undefined;
  // Cut before cleaning as well: a million letters should cost no more than four hundred to look at.
  return cut(cut(v, most * 2).replace(NOT_LETTERS_NOR_LINES, '').trim(), most).trim() || undefined;
}

/** Text that may have lines of its own (a description, a note): only what no person typed is taken out, so what the app wrote comes back as it was. */
export function prose(v: unknown, most: number = PROSE_MOST): string | undefined {
  return typeof v === 'string' ? cut(cut(v, most * 2).replace(NOT_LETTERS, ''), most) : undefined;
}

/**
 * An id a file gives, or undefined for one that is no id, and the reader makes
 * its own. Never cut: half an id is a different one, and two cut to the same
 * half would be one thing.
 */
export function idIn(v: unknown): string | undefined {
  return typeof v === 'string' && v.length <= ID_MOST && words(v, ID_MOST) === v ? v : undefined;
}

/** A list's texts that are ids, at most `most` of them: a look's liquids, its pour styles. */
export const idsIn = (v: unknown, most: number): string[] | undefined =>
  Array.isArray(v) ? v.filter((s): s is string => idIn(s) !== undefined).slice(0, most) : undefined;

/** `v` as a number between two ends, or undefined when it is not one. `Number(v)` would throw on some blocks and make 1 of `true`. */
export const within = (v: unknown, lo: number, hi: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : undefined;

/** A value as a warning may repeat it: short, on one line, and never by way of the value's own `toString`. */
export const said = (v: unknown): string => {
  if (typeof v === 'string') return words(v, 60) ?? '';
  return Array.isArray(v) ? 'a list' : v !== null && typeof v === 'object' ? 'a block' : String(v);
};

/**
 * A list a file carries, refused whole when it is longer than the app will
 * take, in words that name what there is too much of.
 */
export function listIn(v: unknown, what: keyof typeof MOST, called: string = what): unknown[] {
  if (!Array.isArray(v)) return [];
  if (v.length > MOST[what]) throw new Error(`That file has ${v.length.toLocaleString('en-US')} ${called}, and ChromaGlass takes ${MOST[what].toLocaleString('en-US')} at most.`);
  return v;
}

/**
 * The reasons a reader gives for what it left out, as something a person can
 * read: a file with a hundred thousand misspelt controls gets fifty lines and
 * a count. `add` is what the readers call, so none of them can pass the limit.
 */
export class Warnings {
  readonly lines: string[] = [];
  private more = 0;
  add(line: string): void {
    if (this.lines.length < WARNINGS_MOST) this.lines.push(words(line, WARNING_LETTERS) ?? '');
    else this.more++;
  }
  /** The lines, and one more for those there was no room for. */
  all(): string[] {
    return this.more ? [...this.lines, `and ${this.more.toLocaleString('en-US')} more like these`] : this.lines;
  }
}

const TOO_BIG = 'That file is too big to be one of ChromaGlass\'s.';

/**
 * A file's text, its size asked first: reading a three gigabyte file to find
 * out that it is too big is the thing to avoid, and on a phone it closes the
 * tab. Every place that takes a shared file reads it through here; a whole-show
 * backup passes its own larger `most` because it carries every song's map.
 */
export async function fileText(file: File, most: number = FILE_MOST): Promise<string> {
  // A letter is one to three bytes, so a file inside the limit in letters is never refused here for its bytes.
  if (file.size > most * 3) throw new Error(TOO_BIG);
  return file.text();
}

/**
 * The text of a file, opened. `notJson` is what the reader says of a file that
 * is not JSON, with the parser's own reason for the ones that repeat it.
 *
 * How deep it goes is measured here, once, with a list of what is still to be
 * looked at rather than a function that calls itself: the readers after this
 * walk and rewrite what they are given by calling themselves, and a hundred
 * thousand boxes in boxes ends that with "Maximum call stack size exceeded",
 * which tells nobody anything.
 */
export function openFile(text: string, notJson: (reason: string) => string, most: number = FILE_MOST): unknown {
  if (text.length > most) throw new Error(TOO_BIG);
  let raw: unknown;
  try { raw = JSON.parse(text); } catch (e) {
    if (e instanceof RangeError) throw new Error(TOO_DEEP);
    throw new Error(words(notJson(e instanceof Error ? e.message : ''), WARNING_LETTERS));
  }
  let level: unknown[] = [raw];
  for (let depth = 0; level.length; depth++) {
    if (depth > DEPTH_MOST) throw new Error(TOO_DEEP);
    const next: unknown[] = [];
    for (const v of level) if (v !== null && typeof v === 'object') for (const x of Object.values(v)) if (x !== null && typeof x === 'object') next.push(x);
    level = next;
  }
  refuseLock(raw);
  return raw;
}
const TOO_DEEP = 'That file is nested too deep to be one of ChromaGlass\'s.';

/**
 * Who made a shared look, sequence, set list, liquid or song show (docs/link.md,
 * PLAN 61e-2 / 61b-3). Held as its own block so it never collides with a look's,
 * set list's or liquid's own `id` or `version`. Every field is optional plain text;
 * `by` is only ever what a person typed, never filled from an account.
 */
export interface Made {
  id?: string;
  version?: string;
  by?: string;
  about?: string;
  terms?: string;
  maker?: string;
}

export const MADE_CUT = { by: 80, about: 400, terms: 4000 } as const;
export const MADE_DROP = { id: 80, version: 20, maker: 500 } as const;
export const LOCKED_FILE = 'this file is locked, and this ChromaGlass cannot open locked files';
const MADE_ID_RE = /^[a-z0-9.-]+$/;

/**
 * Refuse any parsed file that carries a `lock` key anywhere inside it (on the
 * file itself, on a carried look or sequence, or on a bare liquid). No lock is
 * defined yet, so whatever the value (`null` and `false` included) the whole
 * file is refused rather than opened without its lock.
 */
export function refuseLock(raw: unknown): void {
  const stack: unknown[] = [raw];
  while (stack.length) {
    const v = stack.pop();
    if (!v || typeof v !== 'object') continue;
    if (!Array.isArray(v) && Object.hasOwn(v, 'lock')) throw new Error(LOCKED_FILE);
    for (const x of Object.values(v)) if (x && typeof x === 'object') stack.push(x);
  }
}

/**
 * Read a `made` block by the contract's rules (docs/link.md): `by`, `about`
 * and `terms` are cut to length; `id`, `version` and `maker` are dropped past
 * their lengths (part of one names something else); non-strings, an `id` with
 * disallowed letters, and unknown fields are dropped. Returns undefined when
 * nothing remains, so an empty or invalid block is never written back out.
 */
export function readMade(v: unknown): Made | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const out: Made = {};
  if (Object.hasOwn(o, 'id') && typeof o.id === 'string' && o.id.length > 0 && o.id.length <= MADE_DROP.id && MADE_ID_RE.test(o.id)) {
    out.id = o.id;
  }
  if (Object.hasOwn(o, 'version') && typeof o.version === 'string' && o.version.length > 0 && o.version.length <= MADE_DROP.version && words(o.version, MADE_DROP.version) === o.version) {
    out.version = o.version;
  }
  if (Object.hasOwn(o, 'by')) {
    const by = words(o.by, MADE_CUT.by);
    if (by) out.by = by;
  }
  if (Object.hasOwn(o, 'about')) {
    const about = prose(o.about, MADE_CUT.about);
    if (about?.trim()) out.about = about;
  }
  if (Object.hasOwn(o, 'terms')) {
    const terms = prose(o.terms, MADE_CUT.terms);
    if (terms?.trim()) out.terms = terms;
  }
  if (Object.hasOwn(o, 'maker') && typeof o.maker === 'string' && o.maker.length > 0 && o.maker.length <= MADE_DROP.maker && words(o.maker, MADE_DROP.maker) === o.maker) {
    out.maker = o.maker;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Whether a `made` block carries any of the three fields shown to a person. */
export const madeHasVisible = (m: Made | undefined): boolean => !!(m?.by || m?.about || m?.terms);

/**
 * Combine the maker's typed `by`, `about` and `terms` with an existing block,
 * keeping `id`, `version` and `maker` untouched.
 */
export function madeFromInput(input: { by?: string; about?: string; terms?: string }, base?: Made): Made | undefined {
  const kept = readMade(base);
  return readMade({
    ...(kept?.id !== undefined ? { id: kept.id } : {}),
    ...(kept?.version !== undefined ? { version: kept.version } : {}),
    ...(input.by !== undefined ? { by: input.by } : {}),
    ...(input.about !== undefined ? { about: input.about } : {}),
    ...(input.terms !== undefined ? { terms: input.terms } : {}),
    ...(kept?.maker !== undefined ? { maker: kept.maker } : {}),
  });
}

/** Attach a cleaned `made` block to a copy of `item`, or omit the key entirely when undefined so plain files stay byte-for-byte identical. */
export function withMade<T extends { made?: Made }>(item: T, made: Made | undefined): T {
  const clean = readMade(made);
  if (!clean) {
    if (!Object.hasOwn(item, 'made')) return item;
    const { made: _m, ...rest } = item;
    void _m;
    return rest as T;
  }
  return { ...item, made: clean };
}

/**
 * What was typed when several things are saved to one file, put on one of them.
 * Only a thing that says nothing about its maker takes it. A shelf holds liquids
 * from other people beside your own, and "Save all" asks one question for the
 * lot: a name written over a block that is already there would send somebody
 * else's liquid out as yours, still carrying their id, their key and their terms.
 * A block with no name in it is left alone too, since its id or its key says
 * that it is somebody's.
 */
export function patchMade<T extends { made?: Made }>(item: T, draft: { by: string; about: string; terms: string }): T {
  return readMade(item.made) ? item : withMade(item, madeFromInput(draft));
}
