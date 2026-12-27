#!/usr/bin/env node
/**
 * Checks ChromaGlass shared files (looks, sequences, set lists, liquids, and
 * song shows) against the JSON Schemas in `kit/formats/` and the dial step
 * table in `kit/formats/steps.json`.
 *
 * Runs with Node alone and no packages, from any folder (including a copy of
 * `kit/` in an empty directory):
 *
 *   node kit/check.mjs file.json [more.json ...]
 *   node kit/check.mjs --json file.json [more.json ...]
 *
 * Exit status is 0 when every file opens with nothing wrong, and 1 otherwise.
 * Text read out of a file is treated as untrusted: control characters, odd line
 * breaks and bidi overrides are stripped and long snippets are cut short so
 * nothing in a file can write onto a screen.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const FORMATS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'formats');
const SCHEMA_FILES = {
  look: 'look.schema.json',
  sequence: 'sequence.schema.json',
  setlist: 'setlist.schema.json',
  liquid: 'liquids.schema.json',
  songshow: 'songshow.schema.json',
};

const FILE_MOST = 8_000_000;
const DEPTH_MOST = 24;
const PLACE_MOST = 160;
const LOCKED_WORDS = 'this file is locked, and this ChromaGlass cannot open locked files';

// Strip C0/C1 controls, odd line breaks and bidi controls from anything printed.
// eslint-disable-next-line no-control-regex
const UNPRINTABLE_OR_NL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g;
const ONE_LINE_BAD = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;
const PROSE_BAD = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;

const schemasByFile = new Map();
for (const file of Object.values(SCHEMA_FILES)) {
  schemasByFile.set(file, JSON.parse(readFileSync(path.join(FORMATS_DIR, file), 'utf8')));
}
const stepsTable = JSON.parse(readFileSync(path.join(FORMATS_DIR, 'steps.json'), 'utf8'));
const regexCache = new Map();

function getRegex(pattern) {
  let re = regexCache.get(pattern);
  if (!re) { re = new RegExp(pattern); regexCache.set(pattern, re); }
  return re;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const joinAt = (base, seg) => (base === '' ? String(seg) : `${base}.${seg}`);
const fieldOf = (at) => {
  const parts = String(at).split('.').filter((k) => !/^\d+$/.test(k));
  return safeText(parts[parts.length - 1] || 'file', 40);
};

function cutText(s, max) {
  if (s.length <= max) return s;
  const end = s.charCodeAt(max - 1);
  return s.slice(0, end >= 0xd800 && end <= 0xdbff ? max - 1 : max);
}

function safeText(v, max = 36) {
  if (typeof v !== 'string') return describeValue(v);
  const cleaned = v.replace(UNPRINTABLE_OR_NL, ' ').replace(/\s+/g, ' ').trim();
  const short = cutText(cleaned, max);
  return short + (cleaned.length > max ? '...' : '');
}

function safeSentence(s) {
  const cleaned = String(s).replace(UNPRINTABLE_OR_NL, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length <= 240 ? cleaned : `${cutText(cleaned, 237)}...`;
}

function describeValue(v) {
  if (v === null) return 'nothing';
  if (Array.isArray(v)) return 'a list';
  if (typeof v === 'object') return 'a block of fields';
  if (typeof v === 'string') return 'text';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return Number.isFinite(v) ? `the number ${fmtNum(v)}` : 'a number that is too large to store';
  return 'an unexpected value';
}

function wantTypeWord(t) {
  if (t === 'number') return 'a number';
  if (t === 'integer') return 'a whole number';
  if (t === 'string') return 'text';
  if (t === 'boolean') return 'true or false';
  if (t === 'array') return 'a list';
  if (t === 'object') return 'a block of fields';
  return 'a valid value';
}

function fmtNum(n) {
  if (Object.is(n, -0)) return '0';
  if (!Number.isFinite(n)) return 'infinity';
  const s = String(n);
  return s.length > 20 ? n.toPrecision(6) : s;
}

function onStep(spec, value) {
  if (!spec.step) return value;
  const at = spec.min + Math.round((value - spec.min) / spec.step) * spec.step;
  return at < spec.min ? spec.min : at > spec.max ? spec.max : at;
}

function sampleWords(list) {
  const shown = list.slice(0, 4).map((w) => `"${safeText(String(w), 24)}"`);
  return list.length > 4 ? `${shown.join(', ')}, and more` : shown.join(' or ');
}

function patternHint(field, pattern, value) {
  if (value.includes('\u0000') || (pattern.includes('\\u001f') ? ONE_LINE_BAD.test(value) : pattern.includes('\\u0008') && PROSE_BAD.test(value))) {
    return `${field} holds a character that cannot be shown cleanly.`;
  }
  if (/^\S/.test(value) === false || /\S$/.test(value) === false) {
    return `${field} cannot start or end with a space.`;
  }
  if (pattern === '^#[0-9a-f]{6}$') {
    return `${field} must be a lowercase colour like #4da3ff.`;
  }
  if (pattern === '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$') {
    return `${field} must be a hex colour like #4da3ff.`;
  }
  if (pattern.startsWith('^user-')) {
    return `${field} must start with "user-" and contain only plain letters, digits, or punctuation.`;
  }
  if (pattern.startsWith('^seq-')) {
    return `${field} must start with "seq-" and contain only plain letters, digits, or punctuation.`;
  }
  if (pattern.startsWith('^custom-')) {
    return `${field} must start with "custom-" and contain only plain letters, digits, or punctuation.`;
  }
  if (pattern === '^[a-z0-9.-]+$') {
    return `${field} may use only lowercase letters, digits, dots, and dashes.`;
  }
  if (pattern === '^[a-z ]+$') {
    return `${field} may use only lowercase letters and spaces.`;
  }
  if (pattern === '^[a-z0-9][a-z0-9-]{0,47}$') {
    return `${field} must be a look name such as "classic" (lowercase letters, digits, and dashes).`;
  }
  if (pattern.startsWith('^(?!user-)')) {
    return `${field} must name a built-in look, not one starting with "user-".`;
  }
  if (pattern.startsWith('^(?:none|')) {
    return `${field} must be "none" or valid area entries separated by semicolons.`;
  }
  if (field === 'lookPours' || field === 'lookLiquids') {
    const firstAlt = pattern.match(/^\^\(\?:([^)]+)\)/);
    if (firstAlt) {
      const words = firstAlt[1].split('|').filter(Boolean);
      return `${field} does not know "${safeText(value)}"; try ${sampleWords(words)}.`;
    }
  }
  if (field === 'lookDyes') {
    return `${field} must list dye numbers from 0 to 23 separated by commas, like "0,2".`;
  }
  if (pattern === '^\\{') {
    return `${field} must start with "{" as a JSON lens block.`;
  }
  return `${field} is not in the form ChromaGlass expects ("${safeText(value)}").`;
}

function resolveRef(ref, currentFile) {
  const [filePart, fragPart] = ref.split('#');
  const targetFile = filePart || currentFile;
  const root = schemasByFile.get(targetFile);
  if (!root) return { schema: {}, file: targetFile };
  if (!fragPart || fragPart === '/') return { schema: root, file: targetFile };
  const parts = fragPart.replace(/^\//, '').split('/');
  let cur = root;
  for (const p of parts) cur = cur?.[p];
  return { schema: cur ?? {}, file: targetFile };
}

function checkBounds(schema, value, at, wrong, suffix = '') {
  const field = fieldOf(at);
  if (!Number.isFinite(value)) {
    if (schema.minimum !== undefined && schema.maximum !== undefined) {
      wrong.push({ at, says: `${field} is not a finite number; it goes from ${fmtNum(schema.minimum)} to ${fmtNum(schema.maximum)}${suffix}.` });
    } else if (schema.exclusiveMinimum !== undefined && schema.maximum !== undefined) {
      wrong.push({ at, says: `${field} is not a finite number; it goes above ${fmtNum(schema.exclusiveMinimum)} up to ${fmtNum(schema.maximum)}${suffix}.` });
    } else {
      wrong.push({ at, says: `${field} is not a finite number.` });
    }
    return false;
  }
  if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) {
    wrong.push({ at, says: `${field} is ${fmtNum(value)}, outside the range above ${fmtNum(schema.exclusiveMinimum)} to ${fmtNum(schema.maximum)}${suffix}.` });
    return false;
  }
  if (schema.minimum !== undefined && value < schema.minimum) {
    wrong.push({ at, says: `${field} is ${fmtNum(value)}, outside the range ${fmtNum(schema.minimum)} to ${fmtNum(schema.maximum)}${suffix}.` });
    return false;
  }
  if (schema.maximum !== undefined && value > schema.maximum) {
    const low = schema.exclusiveMinimum !== undefined ? `above ${fmtNum(schema.exclusiveMinimum)}` : fmtNum(schema.minimum);
    wrong.push({ at, says: `${field} is ${fmtNum(value)}, outside the range ${low} to ${fmtNum(schema.maximum)}${suffix}.` });
    return false;
  }
  if (schema.type === 'integer' && !Number.isInteger(value)) {
    const range = schema.minimum !== undefined && schema.maximum !== undefined
      ? ` (${fmtNum(schema.minimum)} to ${fmtNum(schema.maximum)})`
      : '';
    wrong.push({ at, says: `${field} is ${fmtNum(value)}, which must be a whole number${range}${suffix}.` });
    return false;
  }
  return true;
}

function validateAnyOf(schema, value, at, file, wrong) {
  const consts = schema.anyOf.filter((b) => Object.hasOwn(b, 'const')).map((b) => b.const);
  const nonConst = schema.anyOf.filter((b) => !Object.hasOwn(b, 'const'));
  if (consts.includes(value)) return;

  // Named alternatives such as `layer: "all" | 0..7` or `simResolution: "auto" | 64..2048`.
  const numBranch = nonConst.find((b) => b.type === 'number' || b.type === 'integer');
  if (numBranch && consts.length === 1 && typeof consts[0] === 'string') {
    const field = fieldOf(at);
    if (typeof value === 'number') {
      checkBounds(numBranch, value, at, wrong, ` (or "${consts[0]}")`);
    } else if (typeof value === 'string') {
      wrong.push({ at, says: `${field} does not know "${safeText(value)}"; try "${consts[0]}" or a number from ${fmtNum(numBranch.minimum)} to ${fmtNum(numBranch.maximum)}.` });
    } else {
      wrong.push({ at, says: `${field} needs "${consts[0]}" or ${wantTypeWord(numBranch.type)}, not ${describeValue(value)}.` });
    }
    return;
  }

  // Empty string or bounded text (`inkTitleColor`, `lensOwn`, `lookDyes`, etc.).
  const strBranch = nonConst.find((b) => b.type === 'string');
  if (strBranch && consts.length === 1 && consts[0] === '') {
    const field = fieldOf(at);
    if (typeof value !== 'string') {
      wrong.push({ at, says: `${field} needs text, not ${describeValue(value)}.` });
      return;
    }
    if (strBranch.maxLength !== undefined && value.length > strBranch.maxLength) {
      wrong.push({ at, says: `${field} is ${value.length} characters, and the most is ${strBranch.maxLength}.` });
      return;
    }
    if (strBranch.pattern && !getRegex(strBranch.pattern).test(value)) {
      wrong.push({ at, says: patternHint(field, strBranch.pattern, value) });
      return;
    }
    return;
  }

  // Fallback for general anyOf: check the first branch.
  if (nonConst[0]) validateNode(nonConst[0], value, at, file, wrong);
}

function validateLookAreasCircle(value, at, wrong) {
  if (typeof value !== 'string' || !value || value === 'none') return;
  for (const part of value.split(';')) {
    const f = part.split(',');
    if (f.length !== 6) return;
    const [x, y, r] = f.slice(0, 3).map(Number);
    if ((x - 0.5) ** 2 + (y - 0.5) ** 2 > 0.25) {
      wrong.push({ at, says: 'lookAreas has a pool whose centre lies outside the round dish.' });
      return;
    }
    if (r < 0.05 || r > 0.3) {
      wrong.push({ at, says: `lookAreas has a radius of ${fmtNum(r)}, outside 0.05 to 0.3.` });
      return;
    }
  }
}

function validateSetAction(branch, value, at, file, wrong) {
  const fieldKey = joinAt(at, 'key');
  const keys = Object.keys(value);
  for (const k of keys) {
    if (!Object.hasOwn(branch.properties, k)) {
      wrong.push({ at: joinAt(at, k), says: `${safeText(k, 40)} is not a field ChromaGlass knows here.` });
    }
  }
  const keyEnum = branch.properties.key.enum;
  let validKey = null;
  if (!Object.hasOwn(value, 'key')) {
    wrong.push({ at: fieldKey, says: 'key is missing and needed here.' });
  } else if (typeof value.key !== 'string') {
    wrong.push({ at: fieldKey, says: `key needs text, not ${describeValue(value.key)}.` });
  } else if (!keyEnum.includes(value.key)) {
    wrong.push({ at: fieldKey, says: `key does not know "${safeText(value.key)}"; try ${sampleWords(keyEnum)}.` });
  } else {
    validKey = value.key;
  }

  const valueAt = joinAt(at, 'value');
  if (!Object.hasOwn(value, 'value')) {
    wrong.push({ at: valueAt, says: 'value is missing and needed here.' });
  } else if (typeof value.value !== 'number') {
    wrong.push({ at: valueAt, says: `value needs a number, not ${describeValue(value.value)}.` });
  } else if (validKey) {
    const rule = (branch.allOf ?? []).find((r) => r.if?.properties?.key?.enum?.includes(validKey));
    const range = rule?.then?.properties?.value;
    if (range) {
      if (checkBounds(range, value.value, valueAt, wrong, ` for ${validKey}`)) {
        checkDialStep(validKey, value.value, valueAt, wrong);
      }
    } else if (!Number.isFinite(value.value)) {
      wrong.push({ at: valueAt, says: 'value is not a finite number.' });
    }
  } else if (!Number.isFinite(value.value)) {
    wrong.push({ at: valueAt, says: 'value is not a finite number.' });
  }

  if (Object.hasOwn(value, 'over')) {
    validateNode(branch.properties.over, value.over, joinAt(at, 'over'), file, wrong);
  }
}

function validatePourAction(branch, value, at, file, wrong) {
  for (const k of Object.keys(value)) {
    if (!Object.hasOwn(branch.properties, k)) {
      wrong.push({ at: joinAt(at, k), says: `${safeText(k, 40)} is not a field ChromaGlass knows here.` });
    }
  }
  for (const req of branch.required ?? []) {
    if (!Object.hasOwn(value, req)) wrong.push({ at: joinAt(at, req), says: `${req} is missing and needed here.` });
    else validateNode(branch.properties[req], value[req], joinAt(at, req), file, wrong);
  }
  for (const k of Object.keys(branch.properties)) {
    if (k === 'do' || (branch.required ?? []).includes(k) || !Object.hasOwn(value, k)) continue;
    validateNode(branch.properties[k], value[k], joinAt(at, k), file, wrong);
  }
  const hasX = Object.hasOwn(value, 'x');
  const hasY = Object.hasOwn(value, 'y');
  const hasWall = Object.hasOwn(value, 'wall');
  if (hasX && !hasY) {
    wrong.push({ at: joinAt(at, 'x'), says: 'x needs y beside it to say where the pour lands.' });
  } else if (hasY && !hasX) {
    wrong.push({ at: joinAt(at, 'y'), says: 'y needs x beside it to say where the pour lands.' });
  } else if (hasWall && (!hasX || !hasY)) {
    wrong.push({ at: joinAt(at, 'wall'), says: 'wall only applies when both x and y say where the pour lands.' });
  }
}

function validateDiscriminated(schema, value, at, file, wrong) {
  const disc = schema.oneOf.every((b) => b.properties?.at?.const) ? 'at'
    : schema.oneOf.every((b) => b.properties?.do?.const) ? 'do'
      : null;
  if (!disc) return false;
  if (!isObj(value)) {
    wrong.push({ at, says: `${fieldOf(at)} needs a block of fields, not ${describeValue(value)}.` });
    return true;
  }
  const known = schema.oneOf.map((b) => b.properties[disc].const);
  const tag = value[disc];
  const tagAt = joinAt(at, disc);
  if (!Object.hasOwn(value, disc)) {
    wrong.push({ at: tagAt, says: `${disc} is missing; try ${sampleWords(known)}.` });
    return true;
  }
  if (typeof tag !== 'string') {
    wrong.push({ at: tagAt, says: `${disc} needs text, not ${describeValue(tag)}; try ${sampleWords(known)}.` });
    return true;
  }
  const branch = schema.oneOf.find((b) => b.properties[disc].const === tag);
  if (!branch) {
    wrong.push({ at: tagAt, says: `${disc} does not know "${safeText(tag)}"; try ${sampleWords(known)}.` });
    return true;
  }
  if (disc === 'do' && tag === 'set') { validateSetAction(branch, value, at, file, wrong); return true; }
  if (disc === 'do' && tag === 'pour') { validatePourAction(branch, value, at, file, wrong); return true; }
  validateObject(branch, value, at, file, wrong, true);
  return true;
}

function checkDialStep(key, value, at, wrong) {
  if (!Object.hasOwn(stepsTable, key)) return;
  const spec = stepsTable[key];
  if (value < spec.min || value > spec.max) return;
  const snapped = onStep(spec, value);
  if (Math.abs(snapped - value) > 1e-6) {
    wrong.push({
      at,
      says: `${key} is ${fmtNum(value)}, between steps of ${fmtNum(spec.step)} (${fmtNum(spec.min)} to ${fmtNum(spec.max)}).`,
    });
  }
}

function validateObject(schema, value, at, file, wrong, skipOneOf = false) {
  if (!isObj(value)) {
    wrong.push({ at, says: `${fieldOf(at)} needs a block of fields, not ${describeValue(value)}.` });
    return;
  }
  if (schema.minProperties !== undefined && Object.keys(value).length < schema.minProperties) {
    wrong.push({ at, says: `${fieldOf(at)} is empty and needs at least ${schema.minProperties} field.` });
    return;
  }

  // Handle set-list item union: look | saved | sequence | (kind + ref).
  const isSetItem = Array.isArray(schema.anyOf) && schema.anyOf.length === 4 && schema.anyOf[0].required?.[0] === 'look';
  const hasRef = Object.hasOwn(value, 'look') || Object.hasOwn(value, 'saved') || Object.hasOwn(value, 'sequence')
    || (Object.hasOwn(value, 'kind') && Object.hasOwn(value, 'ref'));
  if (isSetItem && !hasRef) {
    wrong.push({ at, says: `${fieldOf(at)} must name a look, saved look, or sequence.` });
  }

  const props = schema.properties ?? {};
  const isSettingsBlock = file === 'look.schema.json' && (at === 'settings' || at.endsWith('.settings'))
    || file === 'sequence.schema.json' && at.endsWith('.settings')
    || file === 'setlist.schema.json' && at.endsWith('.controls');

  // Required fields.
  for (const req of schema.required ?? []) {
    if (!Object.hasOwn(value, req)) {
      wrong.push({ at: joinAt(at, req), says: `${req} is missing and needed here.` });
    }
  }

  // Check if a stage wrongly carries advanceSection while not waiting for a section.
  const isStage = file === 'sequence.schema.json' && schema.properties?.advanceSection !== undefined;
  const stageWaitsForSection = isStage && value.advance === 'section';

  // Check cord area vs setting interaction before walking properties.
  const isCord = file === 'look.schema.json' && schema.properties?.area !== undefined && schema.properties?.setting !== undefined;
  const cordHasArea = isCord && Object.hasOwn(value, 'area');
  const cordAreaTargets = cordHasArea && schema.then?.properties?.setting?.enum;

  for (const k of Object.keys(value)) {
    const childAt = joinAt(at, k);
    if (!Object.hasOwn(props, k)) {
      if (schema.additionalProperties === false) {
        wrong.push({ at: childAt, says: `${safeText(k, 40)} is not a field ChromaGlass knows here.` });
      }
      continue;
    }
    if (isStage && k === 'advanceSection' && !stageWaitsForSection) {
      wrong.push({ at: childAt, says: 'advanceSection only applies when advance is "section".' });
      continue;
    }
    if (cordHasArea && k === 'setting' && typeof value.setting === 'string' && cordAreaTargets && !cordAreaTargets.includes(value.setting)) {
      wrong.push({ at: childAt, says: `setting does not know "${safeText(value.setting)}" for an area; try ${sampleWords(cordAreaTargets)}.` });
      continue;
    }
    if (cordHasArea && k === 'area' && typeof value.setting === 'string' && cordAreaTargets && !cordAreaTargets.includes(value.setting)) {
      wrong.push({ at: childAt, says: `area only works when setting is a hand action like ${sampleWords(cordAreaTargets)}.` });
      continue;
    }
    if (isCord && k === 'band' && Array.isArray(value.band) && value.band.length === 2
      && typeof value.band[0] === 'number' && typeof value.band[1] === 'number'
      && Number.isFinite(value.band[0]) && Number.isFinite(value.band[1]) && value.band[0] >= value.band[1]) {
      wrong.push({ at: childAt, says: `band must have its low number (${fmtNum(value.band[0])}) below its high number (${fmtNum(value.band[1])}), between 20 and 20000.` });
      continue;
    }
    const before = wrong.length;
    validateNode(props[k], value[k], childAt, file, wrong);
    if (isSettingsBlock && k === 'lookAreas' && wrong.length === before) {
      validateLookAreasCircle(value[k], childAt, wrong);
    }
    if (isSettingsBlock && typeof value[k] === 'number' && wrong.length === before) {
      checkDialStep(k, value[k], childAt, wrong);
    }
  }

  if (!skipOneOf && Array.isArray(schema.oneOf)) {
    validateDiscriminated(schema, value, at, file, wrong);
  }
}

function validateNode(schema, value, at, file, wrong) {
  if (!schema || typeof schema !== 'object') return;
  if (schema.$ref) {
    const resolved = resolveRef(schema.$ref, file);
    validateNode(resolved.schema, value, at, resolved.file, wrong);
    return;
  }
  if (Array.isArray(schema.anyOf) && !schema.properties) {
    validateAnyOf(schema, value, at, file, wrong);
    return;
  }
  if (Array.isArray(schema.oneOf) && !schema.properties) {
    validateDiscriminated(schema, value, at, file, wrong);
    return;
  }
  if (Array.isArray(schema.oneOf) && schema.properties) {
    validateDiscriminated(schema, value, at, file, wrong);
    return;
  }

  const field = fieldOf(at);
  if (Object.hasOwn(schema, 'const')) {
    if (value !== schema.const) {
      if (typeof schema.const === 'string') {
        wrong.push({ at, says: `${field} must be "${schema.const}", not "${safeText(value)}".` });
      } else {
        wrong.push({ at, says: `${field} must be ${String(schema.const)}, not ${describeValue(value)}.` });
      }
    }
    return;
  }

  if (schema.type === 'number' || schema.type === 'integer') {
    if (typeof value !== 'number') {
      wrong.push({ at, says: `${field} needs ${wantTypeWord(schema.type)}, not ${describeValue(value)}.` });
      return;
    }
    checkBounds(schema, value, at, wrong);
    return;
  }

  if (schema.type === 'boolean') {
    if (typeof value !== 'boolean') {
      wrong.push({ at, says: `${field} needs true or false, not ${describeValue(value)}.` });
    }
    return;
  }

  if (schema.type === 'string') {
    if (typeof value !== 'string') {
      wrong.push({ at, says: `${field} needs text, not ${describeValue(value)}.` });
      return;
    }
    if (Array.isArray(schema.enum)) {
      if (!schema.enum.includes(value)) {
        wrong.push({ at, says: `${field} does not know "${safeText(value)}"; try ${sampleWords(schema.enum)}.` });
      }
      return;
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      wrong.push({ at, says: `${field} is ${value.length} characters, and the most is ${schema.maxLength}.` });
      return;
    }
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      wrong.push({ at, says: `${field} cannot be empty.` });
      return;
    }
    if (schema.pattern && !getRegex(schema.pattern).test(value)) {
      wrong.push({ at, says: patternHint(field, schema.pattern, value) });
      return;
    }
    return;
  }

  if (schema.type === 'array') {
    if (!Array.isArray(value)) {
      wrong.push({ at, says: `${field} needs a list, not ${describeValue(value)}.` });
      return;
    }
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      wrong.push({ at, says: `${field} needs at least ${schema.minItems} ${schema.minItems === 1 ? 'entry' : 'entries'}.` });
    }
    // A pair (`prefixItems`) says its own length just below, and was told twice when both did.
    if (schema.maxItems !== undefined && value.length > schema.maxItems && !Array.isArray(schema.prefixItems)) {
      wrong.push({ at, says: `${field} has ${value.length} entries, and the most is ${schema.maxItems}.` });
    }
    if (Array.isArray(schema.prefixItems)) {
      for (let i = 0; i < schema.prefixItems.length && i < value.length; i++) {
        validateNode(schema.prefixItems[i], value[i], joinAt(at, i), file, wrong);
      }
      if (schema.items === false && value.length > schema.prefixItems.length) {
        wrong.push({ at, says: `${field} has ${value.length} entries, and the most is ${schema.prefixItems.length}.` });
      }
      return;
    }
    if (schema.uniqueItems) {
      const seen = new Set();
      for (let i = 0; i < value.length; i++) {
        const key = JSON.stringify(value[i]);
        if (seen.has(key)) {
          wrong.push({ at: joinAt(at, i), says: `${field} lists "${safeText(value[i])}" more than once.` });
        } else {
          seen.add(key);
        }
      }
    }
    const limit = schema.maxItems !== undefined ? Math.min(value.length, schema.maxItems) : value.length;
    if (schema.items && typeof schema.items === 'object') {
      for (let i = 0; i < limit; i++) {
        validateNode(schema.items, value[i], joinAt(at, i), file, wrong);
      }
    }
    return;
  }

  if (schema.type === 'object') {
    validateObject(schema, value, at, file, wrong);
  }
}

function findLocks(kind, root) {
  const found = [];
  const check = (obj, at) => {
    if (isObj(obj) && Object.hasOwn(obj, 'lock')) found.push({ at: joinAt(at, 'lock'), says: LOCKED_WORDS });
  };
  check(root, '');
  if (kind === 'sequence') {
    check(root.sequence, 'sequence');
    if (Array.isArray(root.presets)) root.presets.forEach((p, i) => check(p, `presets.${i}`));
  } else if (kind === 'setlist') {
    if (Array.isArray(root.presets)) root.presets.forEach((p, i) => check(p, `presets.${i}`));
    if (Array.isArray(root.sequences)) root.sequences.forEach((s, i) => check(s, `sequences.${i}`));
  } else if (kind === 'liquid') {
    if (Array.isArray(root.liquids)) root.liquids.forEach((l, i) => check(l, `liquids.${i}`));
  } else if (kind === 'songshow') {
    if (Array.isArray(root.shows)) root.shows.forEach((s, i) => check(s, `shows.${i}`));
    if (Array.isArray(root.looks)) root.looks.forEach((l, i) => check(l, `looks.${i}`));
  }
  return found;
}

function detectKind(root) {
  if (!isObj(root)) return null;
  if (typeof root.format === 'string') {
    if (root.format === 'chromaglass-preset') return 'look';
    if (root.format === 'chromaglass-sequence') return 'sequence';
    if (root.format === 'chromaglass-setlist') return 'setlist';
    if (root.format === 'chromaglass.liquids') return 'liquid';
  }
  if (typeof root.kind === 'string' && root.kind === 'chromaglass-song-shows') return 'songshow';
  if (Array.isArray(root.items)) return 'setlist';
  if (Array.isArray(root.liquids) && !isObj(root.settings)) return 'liquid';
  return null;
}

function checkDepth(raw) {
  let level = [raw];
  for (let depth = 0; level.length; depth++) {
    if (depth > DEPTH_MOST) return false;
    const next = [];
    for (const v of level) {
      if (v !== null && typeof v === 'object') {
        for (const x of Object.values(v)) {
          if (x !== null && typeof x === 'object') next.push(x);
        }
      }
    }
    level = next;
  }
  return true;
}

function checkOpens(kind, root) {
  if (kind === 'look') return isObj(root.settings);
  if (kind === 'sequence') {
    if (!isObj(root.sequence) || !Array.isArray(root.sequence.stages)) return false;
    if (root.sequence.stages.length > 500) return false;
    if (Array.isArray(root.presets) && root.presets.length > 500) return false;
    return true;
  }
  if (kind === 'setlist') {
    if (!Array.isArray(root.items) || root.items.length === 0 || root.items.length > 2000) return false;
    if (Array.isArray(root.presets) && root.presets.length > 500) return false;
    if (Array.isArray(root.sequences)) {
      if (root.sequences.length > 200) return false;
      for (const s of root.sequences) if (isObj(s) && Array.isArray(s.stages) && s.stages.length > 500) return false;
    }
    let usable = 0;
    for (const it of root.items) {
      if (isObj(it) && Array.isArray(it.rides) && it.rides.length > 64) return false;
      if (!isObj(it)) continue;
      const validRef = (v) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 120 && !ONE_LINE_BAD.test(v.trim());
      if (validRef(it.look) || validRef(it.saved) || validRef(it.sequence)
        || (validRef(it.ref) && (it.kind === 'look' || it.kind === 'saved' || it.kind === 'sequence'))) {
        usable++;
      }
    }
    return usable > 0;
  }
  if (kind === 'liquid') {
    if (!Array.isArray(root.liquids) || root.liquids.length === 0 || root.liquids.length > 64) return false;
    for (const l of root.liquids) {
      if (!isObj(l) || typeof l.name !== 'string') return false;
      if (!l.name.replace(UNPRINTABLE_OR_NL, '').trim()) return false;
    }
    return true;
  }
  if (kind === 'songshow') {
    if (Array.isArray(root.looks) && root.looks.length > 500) return false;
    if (Array.isArray(root.shows)) {
      if (root.shows.length > 2000) return false;
      for (const s of root.shows) if (isObj(s) && Array.isArray(s.actions) && s.actions.length > 500) return false;
    }
    return true;
  }
  return false;
}

function checkFile(filePath) {
  let rawText;
  try {
    rawText = readFileSync(filePath, 'utf8');
  } catch (e) {
    const reason = e && e.code === 'ENOENT' ? 'was not found' : 'could not be read';
    return { file: filePath, kind: null, opens: false, wrong: [{ at: '', says: safeSentence(`That file ${reason}.`) }] };
  }
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
  if (text.length === 0) {
    return { file: filePath, kind: null, opens: false, wrong: [{ at: '', says: 'That file is empty and is not a ChromaGlass file.' }] };
  }
  if (text.length > FILE_MOST) {
    return { file: filePath, kind: null, opens: false, wrong: [{ at: '', says: `That file is over ${FILE_MOST} characters, too big to be a ChromaGlass file.` }] };
  }
  let root;
  try {
    root = JSON.parse(text);
  } catch (e) {
    if (e instanceof RangeError) {
      return { file: filePath, kind: null, opens: false, wrong: [{ at: '', says: 'That file is nested too deep to be a ChromaGlass file.' }] };
    }
    return { file: filePath, kind: null, opens: false, wrong: [{ at: '', says: 'That file is not valid JSON and cannot be opened.' }] };
  }
  if (!checkDepth(root)) {
    return { file: filePath, kind: null, opens: false, wrong: [{ at: '', says: `That file is nested deeper than ${DEPTH_MOST} levels and cannot be opened.` }] };
  }
  if (!isObj(root)) {
    return { file: filePath, kind: null, opens: false, wrong: [{ at: '', says: 'That file is not a ChromaGlass JSON object.' }] };
  }
  const kind = detectKind(root);
  if (!kind) {
    // The likeliest slip in a file made by hand: all of it is there but the line that says what it is.
    // The app refuses it for that alone, and "not a ChromaGlass file" does not say what to add.
    const missing = isObj(root.settings) ? ['look', 'chromaglass-preset'] : isObj(root.sequence) ? ['sequence', 'chromaglass-sequence'] : null;
    if (missing) {
      return { file: filePath, kind: null, opens: false, wrong: [{ at: '', says: `That file needs the line "format": "${missing[1]}" at its top to open as a ${missing[0]}.` }] };
    }
    return { file: filePath, kind: null, opens: false, wrong: [{ at: '', says: 'That file is not a ChromaGlass look, sequence, set list, liquids, or song show file.' }] };
  }
  const locks = findLocks(kind, root);
  if (locks.length > 0) {
    return { file: filePath, kind, opens: false, wrong: locks };
  }
  const schemaFile = SCHEMA_FILES[kind];
  const wrong = [];
  validateNode(schemasByFile.get(schemaFile), root, '', schemaFile, wrong);
  const opens = checkOpens(kind, root);
  // Keep every message safe for screens and short.
  const cleaned = wrong.map((w) => ({ at: w.at, says: safeSentence(w.says) }));
  return { file: filePath, kind, opens, wrong: cleaned };
}

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const files = args.filter((a) => a !== '--json');

if (files.length === 0) {
  process.stderr.write('Please name at least one JSON file to check (for example: node kit/check.mjs look.json).\n');
  process.exit(1);
}

const results = files.map(checkFile);
const allGood = results.every((r) => r.opens && r.wrong.length === 0);

if (asJson) {
  process.stdout.write(`${JSON.stringify(results)}\n`);
} else {
  for (const r of results) {
    const shownName = path.basename(r.file).replace(UNPRINTABLE_OR_NL, '');
    if (r.opens && r.wrong.length === 0) {
      process.stdout.write(`${shownName}: ok (${r.kind})\n`);
    } else {
      process.stdout.write(`${shownName}: ${r.opens ? 'opens with notes' : 'will not open'} (${r.kind ?? 'unknown'})\n`);
      for (const w of r.wrong) {
        // Cut as the sentences are: a place is made of the file's own field names, and one of three
        // million letters filled the screen. `--json` keeps it whole, since a program has to match it.
        const clean = w.at.replace(UNPRINTABLE_OR_NL, '');
        const where = clean === '' ? '(file)' : clean.length <= PLACE_MOST ? clean : `${cutText(clean, PLACE_MOST - 3)}...`;
        process.stdout.write(`  ${where}: ${w.says}\n`);
      }
    }
  }
}

process.exitCode = allGood ? 0 : 1;
