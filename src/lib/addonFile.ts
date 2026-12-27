/**
 * Reader for a shared add-on file (`*.chromaglass-addon.json`, docs/addons.md
 * "The file", PLAN 61c-2).
 *
 * An add-on file carries a stranger's script and metadata, so every field is
 * read defensively through `strangerFile.ts`. `openFile` runs first and rejects
 * oversize input, invalid JSON, excessive nesting, and any object carrying an
 * own `lock` key before anything else about the file is inspected — telling a
 * maker that a locked file has no name would send them editing a file they
 * cannot open. `readMade` enforces the shared `made` rules (`docs/link.md`,
 * "Who made it"); unlike the other five shared formats, an add-on requires
 * both `made.id` and `made.by` because a performer is about to run somebody's
 * code.
 *
 * Errors are plain `Error` instances holding one sentence a performer can read.
 * Warnings report values that were repaired (a dial's start value clamped to an
 * end or reset after a non-number, or a newer format version) rather than
 * refused.
 */

import { MADE_CUT, Warnings, openFile, prose, readMade, words, type Made } from './strangerFile.ts';

export const ADDON_FORMAT = 'chromaglass-addon';
export const ADDON_FORMAT_VERSION = 1;

export const ADDON_NAME_MOST = 80;
export const ADDON_DESC_MOST = 400;
export const ADDON_DIAL_NAME_MOST = 40;
export const ADDON_DIAL_KEY_MOST = 32;
export const ADDON_DIALS_MOST = 8;
/** Same cap as `SOURCE_CHARS` in `src/addons/limits.ts`, kept local so `src/lib` does not import `src/addons`. */
export const ADDON_SCRIPT_MOST = 200_000;

const DIAL_KEY_RE = /^[a-z][a-zA-Z0-9]{0,31}$/;

/** The `made` block on an add-on, narrowed to require `id` and `by`. */
export interface AddonMade extends Made {
  id: string;
  by: string;
}

export interface AddonDial {
  key: string;
  name: string;
  min: number;
  max: number;
  value: number;
  step?: number;
}

export interface AddonFile {
  format: typeof ADDON_FORMAT;
  version: number;
  name: string;
  description: string;
  dials: AddonDial[];
  script: string;
  made: AddonMade;
}

export interface AddonFileResult {
  addon: AddonFile;
  warnings: string[];
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

const finiteNumber = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

/**
 * A line of text a performer can see, or undefined. `words` takes out the letters that do nothing or
 * turn a line round, and keeps the ones that join letters in real languages and in emoji families, so
 * a `by` of one zero-width space came through it as a name. Found in review, before anything opened an
 * add-on: whose program this is was an empty space on the row, and the file had passed for signed. So
 * here a text made of nothing but blanks counts as no text. Asked of the add-on alone and not put in
 * `words`: on a look a blank name is untidy, and here it hides who wrote what is about to run.
 * U+2800 is the braille cell with no dots, which Unicode counts as a picture.
 */
const BLANK = /[\p{Default_Ignorable_Code_Point}\p{White_Space}\p{Cc}\u2800]/gu;
const seen = (v: unknown, most: number): string | undefined => {
  const line = words(v, most);
  return line?.replace(BLANK, '') ? line : undefined;
};

/** Read and validate a single dial entry, using `taken` (a Set, not a plain object) so keys like `constructor` never collide with `Object.prototype`. */
function readDial(raw: unknown, index: number, taken: Set<string>, warnings: Warnings): AddonDial {
  const num = index + 1;
  if (!isRecord(raw)) {
    throw new Error(`Dial ${num} must be a block with a key, min and max.`);
  }
  const key = Object.hasOwn(raw, 'key') && typeof raw.key === 'string' ? raw.key : undefined;
  if (key === undefined || !DIAL_KEY_RE.test(key)) {
    throw new Error(`Dial ${num} needs a key starting with a small letter, followed by letters or digits, at most ${ADDON_DIAL_KEY_MOST}.`);
  }
  if (taken.has(key)) {
    throw new Error(`Two dials share the key "${key}".`);
  }
  taken.add(key);

  const name = Object.hasOwn(raw, 'name') ? seen(raw.name, ADDON_DIAL_NAME_MOST) ?? key : key;
  const label = name === key ? key : `${name} (${key})`;

  const min = Object.hasOwn(raw, 'min') ? finiteNumber(raw.min) : undefined;
  if (min === undefined) {
    throw new Error(`Dial ${num} (${label}) needs a number for min.`);
  }
  const max = Object.hasOwn(raw, 'max') ? finiteNumber(raw.max) : undefined;
  if (max === undefined) {
    throw new Error(`Dial ${num} (${label}) needs a number for max.`);
  }
  if (min >= max) {
    throw new Error(`Dial ${num} (${label}) must have min smaller than max.`);
  }
  // Two ends that are each a number can be further apart than any number: a slider or a knob works out
  // `min + turn * (max - min)`, and from -1.7e308 to 1.7e308 that is Infinity wherever it is turned.
  if (!Number.isFinite(max - min)) {
    throw new Error(`Dial ${num} (${label}) has its min and max too far apart.`);
  }

  let value = min;
  if (Object.hasOwn(raw, 'value') && raw.value !== undefined) {
    const start = finiteNumber(raw.value);
    if (start === undefined) {
      warnings.add(`Dial ${label} has a start value that is not a number, so it starts at ${min}.`);
    } else if (start < min) {
      warnings.add(`Dial ${label} starts below its range, so it starts at ${min}.`);
      value = min;
    } else if (start > max) {
      warnings.add(`Dial ${label} starts above its range, so it starts at ${max}.`);
      value = max;
    } else {
      value = start;
    }
  }

  const rawStep = Object.hasOwn(raw, 'step') ? raw.step : undefined;
  const stepNum = finiteNumber(rawStep);
  const step = stepNum !== undefined && stepNum > 0 ? stepNum : undefined;

  return {
    key,
    name,
    min,
    max,
    value,
    ...(step !== undefined ? { step } : {}),
  };
}

function readScript(raw: unknown): string {
  if (raw === undefined) {
    throw new Error('This add-on needs a script.');
  }
  let script: string;
  if (typeof raw === 'string') {
    script = raw;
  } else if (Array.isArray(raw)) {
    // Check length before joining so a huge list of lines fails without building an oversized string.
    let total = raw.length > 0 ? raw.length - 1 : 0;
    for (let i = 0; i < raw.length; i++) {
      const line = raw[i];
      if (typeof line !== 'string') {
        throw new Error('This add-on’s script lines must all be text.');
      }
      total += line.length;
      if (total > ADDON_SCRIPT_MOST) {
        throw new Error('This add-on’s script is too long: at most 200,000 characters.');
      }
    }
    script = raw.join('\n');
  } else {
    throw new Error('This add-on’s script must be text or a list of lines.');
  }
  if (script.length > ADDON_SCRIPT_MOST) {
    throw new Error('This add-on’s script is too long: at most 200,000 characters.');
  }
  if (!script.trim()) {
    throw new Error('This add-on’s script is empty.');
  }
  return script;
}

function readAddonMade(raw: unknown): AddonMade {
  if (!isRecord(raw)) {
    throw new Error('This add-on needs a made block saying who made it.');
  }
  const made = readMade(raw);
  const id = made?.id;
  if (!id) {
    const rawId = Object.hasOwn(raw, 'id') ? raw.id : undefined;
    if (rawId === undefined || rawId === '') {
      throw new Error('This add-on’s made block needs an id.');
    }
    throw new Error('This add-on’s made id must be 1 to 80 small letters, digits, dots or dashes.');
  }
  const by = seen(made.by, MADE_CUT.by);
  if (!by) {
    throw new Error('This add-on’s made block needs to say who made it (by).');
  }
  return { ...made, id, by };
}

/**
 * Parse and validate the text of a `*.chromaglass-addon.json` file.
 * Returns `{ addon, warnings }` or throws a plain `Error` sentence.
 */
export function readAddonFile(text: string): AddonFileResult {
  if (typeof text !== 'string') {
    throw new Error('That file could not be read as an add-on.');
  }
  if (!text.trim()) {
    throw new Error('That file is empty.');
  }
  // Ignore the parser's own message so SyntaxError wording never reaches the performer.
  const raw = openFile(text, () => 'That file could not be read as JSON.');
  if (!isRecord(raw) || !Object.hasOwn(raw, 'format') || raw.format !== ADDON_FORMAT) {
    throw new Error('That file is not a ChromaGlass add-on.');
  }

  const warnings = new Warnings();
  let version = ADDON_FORMAT_VERSION;
  if (Object.hasOwn(raw, 'version') && raw.version !== undefined && raw.version !== ADDON_FORMAT_VERSION) {
    const v = finiteNumber(raw.version);
    if (v !== undefined && v > ADDON_FORMAT_VERSION) {
      version = v;
      warnings.add(`Written for add-on format version ${v}; ChromaGlass reads version ${ADDON_FORMAT_VERSION}.`);
    } else {
      throw new Error('This add-on’s format version is not supported.');
    }
  }

  const name = Object.hasOwn(raw, 'name') ? seen(raw.name, ADDON_NAME_MOST) : undefined;
  if (!name) {
    throw new Error('This add-on needs a name.');
  }

  const description = Object.hasOwn(raw, 'description') ? prose(raw.description, ADDON_DESC_MOST) ?? '' : '';

  const dials: AddonDial[] = [];
  if (Object.hasOwn(raw, 'dials') && raw.dials !== undefined) {
    if (!Array.isArray(raw.dials)) {
      throw new Error('This add-on’s dials must be a list.');
    }
    if (raw.dials.length > ADDON_DIALS_MOST) {
      throw new Error('This add-on may have at most eight dials.');
    }
    const taken = new Set<string>();
    for (let i = 0; i < raw.dials.length; i++) {
      dials.push(readDial(raw.dials[i], i, taken, warnings));
    }
  }

  const script = readScript(Object.hasOwn(raw, 'script') ? raw.script : undefined);
  const made = readAddonMade(Object.hasOwn(raw, 'made') ? raw.made : undefined);

  return {
    addon: {
      format: ADDON_FORMAT,
      version,
      name,
      description,
      dials,
      script,
      made,
    },
    warnings: warnings.all(),
  };
}
