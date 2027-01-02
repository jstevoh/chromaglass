/**
 * Reader for a cartridge file the app can play (`*.cartridge.json`, PLAN 34a-10b).
 *
 * A cartridge is a picture somebody else wrote: a shader, the dials that turn it
 * and a few named settings of those dials. The Cartridge Studio page writes the
 * file (`public/cartridges/schema.mjs`, format `chromaglass-cartridge`) and until
 * now only the Studio could play one. This is the app's own reader, and it is a
 * second reader on purpose, not the Studio's validator imported: that one repairs
 * what it is given so a maker can keep working (a min above a max is swapped, a
 * number written as text is taken), and it has never been asked to hold a
 * stranger's file to anything. The app opens files from people the performer has
 * never met, so this goes through the one door every shared file does
 * (`strangerFile.ts`: size first, depth, any `lock` refused whole, `made` read by
 * its one rule) and refuses what it cannot play in a sentence a performer can act
 * on.
 *
 * What the app plays. WGSL only, as the body the live bridge wraps: one function
 * `fn cartridge(uv: vec2f) -> vec4f`, drawn over the real plate with the solver's
 * fields, the sound and the colours bound for it (`src/gpu/wgsl/cartridge.ts`).
 * The Studio's other three kinds (Canvas code, a GLSL shader, a MilkDrop preset)
 * are named and refused: Canvas code is a stranger's JavaScript, which the app
 * runs only behind the add-on wall, and the other two need a translator that is
 * not written. A body that brings its own `@fragment` stage is refused too. The
 * wrapper would pass it through untouched (its test reads the whole text, comments
 * included), which is a way for a file to replace the stage the plate's bindings
 * were made for; the app's own built-in shaders may, a stranger's file may not.
 *
 * Dials to slots. The shader reads its dials as `param(0u)`, `param(1u)` and so
 * on, and the Studio's file does not say which control is which slot. The rule
 * here is the order they are listed in: the file's knobs and sliders, panel by
 * panel, are slots 0, 1, 2. Other kinds of control (a toggle, a colour, an XY pad)
 * are left out with a warning and take no slot.
 *
 * Errors are plain `Error`s holding one sentence. Warnings are what was repaired.
 */

import { CARTRIDGE_MAX_PARAMS } from './cartridgeBridge.ts';
import { Warnings, openFile, prose, readMade, words, type Made } from './strangerFile.ts';

export const CARTRIDGE_FORMAT = 'chromaglass-cartridge';
/** The newest file version this reader was written against (the Studio's `CARTRIDGE_VERSION`). */
export const CARTRIDGE_FORMAT_VERSION = 2;

export const CARTRIDGE_NAME_MOST = 64;
export const CARTRIDGE_DESC_MOST = 280;
export const CARTRIDGE_DIAL_NAME_MOST = 40;
export const CARTRIDGE_LOOKS_MOST = 32;
/**
 * The most shader text a file may carry. The Studio allows 512 KB across twelve
 * modules; the app plays one, and the text crosses to the engine's thread as one
 * message (on the Mac, one line of JSON), so it is held to what an add-on's script
 * is. The built-in tunnel, the longest shader in the app, is about 12,000.
 */
export const CARTRIDGE_CODE_MOST = 200_000;

const ID_RE = /^[a-z0-9][a-z0-9_-]{1,40}$/;
const KEY_RE = /^[a-z][a-zA-Z0-9_]{0,31}$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_PALETTE: [string, string, string] = ['#f59e0b', '#38bdf8', '#f43f5e'];

export interface CartridgeDial {
  key: string;
  name: string;
  min: number;
  max: number;
  /** Where the dial rests: what the cartridge looks like as its maker left it. */
  value: number;
  step?: number;
}

/** A named setting of every dial, in the dials' own order. */
export interface CartridgeLook { name: string; values: number[] }

export interface CartridgeFile {
  id: string;
  name: string;
  description: string;
  wgsl: string;
  dials: CartridgeDial[];
  looks: CartridgeLook[];
  palette: [string, string, string];
  usesFeedback: boolean;
  made?: Made;
}

export interface CartridgeFileResult { cartridge: CartridgeFile; warnings: string[] }

const isRecord = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o: Record<string, unknown>, k: string): unknown => (Object.hasOwn(o, k) ? o[k] : undefined);
const finiteNumber = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

/** A line a performer can see, or undefined: a name made of nothing but blanks is no name (`addonFile.ts` says why). */
const BLANK = /[\p{Default_Ignorable_Code_Point}\p{White_Space}\p{Cc}\u2800]/gu;
const seen = (v: unknown, most: number): string | undefined => {
  const line = words(v, most);
  return line?.replace(BLANK, '') ? line : undefined;
};

/** What the Studio calls the kinds the app cannot play, in words for the refusal. */
const OTHER_KINDS: Record<string, string> = {
  '2d': 'Canvas code', canvas: 'Canvas code', js: 'Canvas code', javascript: 'Canvas code',
  shader: 'a GLSL shader', glsl: 'a GLSL shader', webgl: 'a GLSL shader', webgl2: 'a GLSL shader',
  milk: 'a MilkDrop preset', milkdrop: 'a MilkDrop preset',
};

function readCode(raw: Record<string, unknown>, warnings: Warnings): string {
  let code = own(raw, 'code');
  let hint = own(raw, 'renderer') ?? own(raw, 'format');
  const modules = own(raw, 'modules');
  if ((typeof code !== 'string' || !code.trim()) && isRecord(modules)) {
    const ids = Object.keys(modules);
    if (ids.length) {
      const first = own(modules, ids[0]);
      code = typeof first === 'string' ? first : isRecord(first) ? own(first, 'code') : undefined;
      if (isRecord(first)) hint = own(first, 'renderer') ?? own(first, 'format') ?? hint;
      if (ids.length > 1) warnings.add(`This cartridge holds ${ids.length} modules; ChromaGlass plays the first.`);
    }
  }
  if (typeof code !== 'string' || !code.trim()) throw new Error('This cartridge has no shader in it.');
  if (code.length > CARTRIDGE_CODE_MOST) throw new Error('This cartridge’s shader is too long: at most 200,000 characters.');
  const said = typeof hint === 'string' ? hint.toLowerCase().trim() : '';
  const other = OTHER_KINDS[said]
    ?? (/#version\s+300\s+es\b|\bvoid\s+mainImage\s*\(/.test(code) ? 'a GLSL shader' : undefined)
    ?? (/\[preset\d+\]/i.test(code) ? 'a MilkDrop preset' : undefined);
  if (other && !(said === 'wgsl' || said === 'webgpu')) {
    throw new Error(`This cartridge is ${other}, which plays in the Cartridge Studio but not in the app yet. The app plays cartridges written in WGSL.`);
  }
  if (/@(fragment|vertex|compute)\b/.test(code)) {
    throw new Error('This cartridge brings its own shader stage. In the app a cartridge is one function, fn cartridge(uv: vec2f) -> vec4f, and must not contain @fragment, @vertex or @compute, even in a comment.');
  }
  if (!/\bfn\s+cartridge\s*\(/.test(code)) {
    throw new Error('This cartridge’s shader needs a function fn cartridge(uv: vec2f) -> vec4f.');
  }
  return code;
}

function readDial(raw: Record<string, unknown>, taken: Set<string>, warnings: Warnings): CartridgeDial {
  const key = own(raw, 'key');
  if (typeof key !== 'string' || !KEY_RE.test(key)) {
    throw new Error('Every dial needs a key starting with a small letter, followed by letters, digits or underscores, at most 32.');
  }
  if (taken.has(key)) throw new Error(`Two dials share the key "${key}".`);
  taken.add(key);
  const name = seen(own(raw, 'label') ?? own(raw, 'name'), CARTRIDGE_DIAL_NAME_MOST) ?? key;
  const min = finiteNumber(own(raw, 'min'));
  const max = finiteNumber(own(raw, 'max'));
  if (min === undefined || max === undefined) throw new Error(`The dial "${key}" needs a number for min and for max.`);
  if (min >= max) throw new Error(`The dial "${key}" must have min smaller than max.`);
  // Two ends that are each a number can be further apart than any number, and a slider between them is Infinity wherever it stands.
  if (!Number.isFinite(max - min)) throw new Error(`The dial "${key}" has its min and max too far apart.`);
  let value = min;
  const start = own(raw, 'value') ?? own(raw, 'default');
  if (start !== undefined) {
    const n = finiteNumber(start);
    if (n === undefined) warnings.add(`The dial "${key}" has a start value that is not a number, so it starts at ${min}.`);
    else if (n < min) { warnings.add(`The dial "${key}" starts below its range, so it starts at ${min}.`); value = min; }
    else if (n > max) { warnings.add(`The dial "${key}" starts above its range, so it starts at ${max}.`); value = max; }
    else value = n;
  }
  const stepNum = finiteNumber(own(raw, 'step'));
  const step = stepNum !== undefined && stepNum > 0 && stepNum <= max - min ? stepNum : undefined;
  return { key, name, min, max, value, ...(step !== undefined ? { step } : {}) };
}

function readDials(raw: Record<string, unknown>, warnings: Warnings): CartridgeDial[] {
  const panels = own(raw, 'panels');
  const flat = own(raw, 'dials');
  const controls: unknown[] = [];
  if (Array.isArray(panels)) {
    for (const p of panels) {
      const list = isRecord(p) ? own(p, 'controls') : undefined;
      if (Array.isArray(list)) for (const c of list) controls.push(c);
      // Counted as they are gathered: a file of a million controls is refused before a list of them is built.
      if (controls.length > 4096) throw new Error('This cartridge has too many controls.');
    }
  } else if (Array.isArray(flat)) {
    if (flat.length > 4096) throw new Error('This cartridge has too many controls.');
    for (const c of flat) controls.push(c);
  } else if (panels !== undefined || flat !== undefined) {
    throw new Error('This cartridge’s panels must be a list.');
  }
  const taken = new Set<string>();
  const dials: CartridgeDial[] = [];
  for (const c of controls) {
    if (!isRecord(c)) throw new Error('Every control in a cartridge must be a block with a key.');
    const type = own(c, 'type');
    const kind = typeof type === 'string' ? type.toLowerCase().trim() : 'knob';
    if (kind !== 'knob' && kind !== 'slider') {
      warnings.add(`The app shows knobs and sliders only, so the ${words(kind, 20) ?? 'other'} control "${words(own(c, 'key'), 32) ?? '?'}" was left out.`);
      continue;
    }
    if (dials.length >= CARTRIDGE_MAX_PARAMS) throw new Error(`A cartridge may have at most ${CARTRIDGE_MAX_PARAMS} dials.`);
    dials.push(readDial(c, taken, warnings));
  }
  return dials;
}

function readLooks(raw: Record<string, unknown>, dials: CartridgeDial[], warnings: Warnings): CartridgeLook[] {
  const first = own(raw, 'looks');
  const list = Array.isArray(first) && first.length ? first : own(raw, 'presets');
  if (!Array.isArray(list)) return [];
  if (list.length > CARTRIDGE_LOOKS_MOST) warnings.add(`This cartridge has ${list.length.toLocaleString('en-US')} looks; the first ${CARTRIDGE_LOOKS_MOST} are kept.`);
  const looks: CartridgeLook[] = [];
  for (let i = 0; i < list.length && looks.length < CARTRIDGE_LOOKS_MOST; i++) {
    const rl = list[i];
    if (!isRecord(rl)) continue;
    const name = seen(own(rl, 'name'), CARTRIDGE_DIAL_NAME_MOST);
    if (!name) continue;
    const given = own(rl, 'values');
    const byKey = isRecord(given) ? given : {};
    let held = false;
    const values = dials.map((d) => {
      const n = finiteNumber(own(byKey, d.key));
      if (n === undefined) return d.value;
      if (n < d.min || n > d.max) held = true;
      return Math.min(d.max, Math.max(d.min, n));
    });
    if (held) warnings.add(`The look "${name}" asks a dial for more than its range, so it is held to the dial’s ends.`);
    looks.push({ name, values });
  }
  return looks;
}

/** An id a file did not give, made from its name the way the Studio does. */
const slug = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 41);

/**
 * Parse and check the text of a cartridge file. Returns `{ cartridge, warnings }`
 * or throws an `Error` whose message is one sentence for the performer.
 */
export function readCartridgeFile(text: string): CartridgeFileResult {
  if (typeof text !== 'string') throw new Error('That file could not be read as a cartridge.');
  if (!text.trim()) throw new Error('That file is empty.');
  // The parser's own message is not passed on: its wording is not for a performer.
  const raw = openFile(text, () => 'That file could not be read as JSON.');
  if (!isRecord(raw) || own(raw, 'schema') !== CARTRIDGE_FORMAT) throw new Error('That file is not a ChromaGlass cartridge.');

  const warnings = new Warnings();
  const version = own(raw, 'version');
  if (version !== undefined) {
    const v = finiteNumber(version);
    if (v === undefined || v < 1) throw new Error('This cartridge’s format version is not supported.');
    if (v > CARTRIDGE_FORMAT_VERSION) warnings.add(`Written for cartridge format version ${v}; ChromaGlass reads version ${CARTRIDGE_FORMAT_VERSION}.`);
  }

  const name = seen(own(raw, 'name'), CARTRIDGE_NAME_MOST);
  if (!name) throw new Error('This cartridge needs a name.');
  const givenId = own(raw, 'id');
  const id = typeof givenId === 'string' && givenId ? givenId : slug(name);
  if (!ID_RE.test(id)) throw new Error('This cartridge’s id must be 2 to 41 small letters, digits, dashes or underscores.');

  const wgsl = readCode(raw, warnings);
  const dials = readDials(raw, warnings);
  const looks = readLooks(raw, dials, warnings);

  const colours = own(raw, 'palette');
  const palette: [string, string, string] = Array.isArray(colours) && colours.length >= 3 && colours.slice(0, 3).every((c) => typeof c === 'string' && HEX_RE.test(c))
    ? [colours[0] as string, colours[1] as string, colours[2] as string]
    : DEFAULT_PALETTE;

  const caps = own(raw, 'capabilities');
  const usesFeedback = (isRecord(caps) && own(caps, 'feedback') === true) || /\bprevFrame\b/.test(wgsl);
  const made = own(raw, 'made') === undefined ? undefined : readMade(own(raw, 'made'));

  return {
    cartridge: {
      id, name,
      description: prose(own(raw, 'description'), CARTRIDGE_DESC_MOST) ?? '',
      wgsl, dials, looks, palette, usesFeedback,
      ...(made ? { made } : {}),
    },
    warnings: warnings.all(),
  };
}
