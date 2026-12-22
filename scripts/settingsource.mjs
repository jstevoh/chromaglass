/**
 * Reading this repository's TypeScript as text, for `scripts/settingscan.mjs`
 * (PLAN 46h-2b): comments out, strings blanked, brackets matched, a top-level
 * list split, a function or constant found by name in a file or through its
 * relative imports, a union type's literals, and casts peeled off a value. It
 * knows nothing about settings; the scan that does is in settingscan.mjs, and
 * every shape it relies on here has a known-answer line in `npm run deskmemo`.
 * Kept apart from the scan so a session reading how a read is followed does not
 * read the bracket matcher too.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

// Strings are matched first and kept, so a `/*` inside one (`accept="image/*"` in
// the Mark section's logo picker) is not read as a comment's start: the plain
// `/\*[\s\S]*?\*\//` took Mark's four sliders out of the scan up to the next JSX
// comment's end (found by the check-skeptic read of 2026-12-09). A string is held
// to one line, so an apostrophe in JSX text can only keep a comment in, which
// reads more, never less.
export const stripComments = src => src
  .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1|\/\*[\s\S]*?\*\//g, m => (m.startsWith('/*') ? '' : m))
  .replace(/^\s*\/\/.*$/gm, '');

// The same text with the inside of '…' and "…" strings blanked, and the plain
// parts of `…` templates, the same length, so a word in prose (`settings-midi-…`
// in a test id, "the settings nine faders" in a hint) is not taken for a use of a
// name. A template's `${…}` stays: it holds code (`${raysTier(settings)…}` in the
// Lamp section). A quote right after a letter is an apostrophe in JSX text (`Don't`,
// `the plate's`), not a string: blanking from it to the next quote could hide a
// `{settings.x}` between them, which is the one direction this must never err in.
// For the same reason a "string" with a `{` in it is left as it is.
export const blankQuoted = (src) => {
  let out = '';
  for (let i = 0; i < src.length;) {
    const ch = src[i];
    if ((ch === '"' || ch === "'") && !/[A-Za-z0-9]/.test(src[i - 1] ?? '')) {
      let j = i + 1;
      while (j < src.length && src[j] !== ch && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      if (src[j] === ch && !src.slice(i, j).includes('{')) { out += ch + ' '.repeat(j - i - 1) + ch; i = j + 1; continue; }
    } else if (ch === '`') {
      let j = i + 1, t = '`';
      while (j < src.length && src[j] !== '`') {
        if (src[j] === '\\') { t += '  '; j += 2; continue; }
        if (src[j] === '$' && src[j + 1] === '{') {
          const close = closeOf(src, j + 1);
          t += '${' + blankQuoted(src.slice(j + 2, close - 1)) + '}';
          j = close;
          continue;
        }
        t += src[j] === '\n' ? '\n' : ' ';
        j++;
      }
      out += (t + (j < src.length ? '`' : '')).slice(0, Math.min(j + 1, src.length) - i);
      i = j + 1;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
};

export const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const IDENT = '[A-Za-z_$][\\w$]*';
export const OPEN = { '(': ')', '[': ']', '{': '}' };
export const CLOSE = { ')': '(', ']': '[', '}': '{' };

/** The index just past the bracket that closes the one at `at`. */
export const closeOf = (src, at) => {
  let depth = 0;
  for (let i = at; i < src.length; i++) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const end = src.indexOf(ch, i + 1);
      if (ch !== '`' && end > i) { i = end; continue; }
    }
    if (OPEN[ch]) depth++;
    else if (CLOSE[ch] && --depth === 0) return i + 1;
  }
  return src.length;
};

/** Split at commas outside brackets. */
export const splitTop = (src) => {
  const out = [];
  let depth = 0, from = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (OPEN[ch]) depth++;
    else if (CLOSE[ch]) depth--;
    else if (ch === ',' && depth === 0) { out.push(src.slice(from, i)); from = i + 1; }
  }
  out.push(src.slice(from));
  return out.map(s => s.trim()).filter(Boolean);
};

/** `{ a, b: c, d = 1, ...rest }` → [{ key, local, rest }]. */
export const patternEntries = (inner) => splitTop(inner).map((e) => {
  if (e.startsWith('...')) return { rest: true, local: e.slice(3).trim() };
  const key = e.match(new RegExp(`^(${IDENT})`))?.[1];
  const after = e.slice(key?.length ?? 0).trim();
  const value = after.startsWith(':') ? after.slice(1).trim() : null;
  const local = value != null ? value.match(new RegExp(`^(${IDENT})`))?.[1] ?? null : key;
  // `{ settings: { glow, lens: l } }`: the keys of a nested pattern, so a caller
  // that destructures the settings one level down still sees which fields it
  // takes (null for anything that is not one: a default, a nested array).
  const nested = value?.startsWith('{') && closeOf(value, 0) === value.length
    ? patternEntries(value.slice(1, -1)) : null;
  return { key, local, nested };
});

/**
 * How many places `src` defines `name` as a function or a constant. A
 * `const X = memo(function X(` is one. `findDef` takes the first, so a file with
 * two (a helper of the same name in two sections, or one shadowing another)
 * would be followed into whichever comes first: the scan reports it instead.
 */
export const defCount = (src, name) => {
  const n = esc(name);
  const consts = [...src.matchAll(new RegExp(`(?:^|[^\\w$.])(?:const|let)\\s+${n}\\s*(?::[^=]+)?=`, 'gm'))];
  const fns = [...src.matchAll(new RegExp(`(?:^|[^\\w$.])function\\s+${n}\\s*(?:<[^>()]*>)?\\s*\\(`, 'gm'))]
    .filter(m => !new RegExp(`(?:const|let)\\s+${n}\\s*(?::[^=]+)?=\\s*(?:(?:React\\.)?(?:memo|forwardRef)\\(\\s*)?$`).test(src.slice(Math.max(0, m.index - 80), m.index + 1)));
  return consts.length + fns.length;
};

/** A parameter as written: an identifier, or a destructuring pattern. */
const paramOf = (p) => {
  const t = p.replace(/^\.\.\./, '').trim();
  if (t.startsWith('{')) return { pattern: patternEntries(t.slice(1, closeOf(t, 0) - 1)) };
  const name = t.match(new RegExp(`^(${IDENT})`))?.[1];
  if (!name) return {};
  // The type, if written: `k: BankKey` lets a call that passes a variable key be
  // read as every key the type allows.
  const type = t.slice(name.length).match(/^\s*\??\s*:\s*([\s\S]+?)\s*(?:=[^>][\s\S]*)?$/)?.[1] ?? null;
  return { name, type };
};

/**
 * The parameters and body of a function or component named `name` defined in
 * `src`: `function name(`, `const name = (…) =>`, `const name = memo(function
 * name(…) {`, with any return type between the parameters and the body.
 */
export const defIn = (src, name) => {
  const n = esc(name);
  let m = new RegExp(`(?:^|[^\\w$.])function\\s+${n}\\s*(?:<[^>()]*>)?\\s*\\(`, 'm').exec(src);
  let at = m ? m.index + m[0].length - 1 : -1;
  if (at < 0) {
    m = new RegExp(`(?:^|[^\\w$.])(?:const|let)\\s+${n}\\s*(?::[^=]+)?=\\s*(?:(?:React\\.)?(?:memo|forwardRef)\\(\\s*)?(?:function\\s*[\\w$]*\\s*)?(?:async\\s*)?`, 'm').exec(src);
    if (!m) return null;
    at = m.index + m[0].length;
    const single = src.slice(at).match(new RegExp(`^(${IDENT})\\s*=>`));
    if (single) return { params: [{ name: single[1] }], body: bodyAt(src, at + single[0].length) };
    if (src[at] !== '(') return null;
  }
  const pEnd = closeOf(src, at);
  const params = splitTop(src.slice(at + 1, pEnd - 1)).map(paramOf);
  const rest = src.slice(pEnd);
  const arrow = rest.search(/=>|\{/);
  if (arrow < 0) return null;
  const from = pEnd + arrow + (rest.startsWith('=>', arrow) ? 2 : 0);
  return { params, body: bodyAt(src, from) };
};
const bodyAt = (src, from) => {
  let i = from;
  while (/\s/.test(src[i] ?? '')) i++;
  if (src[i] === '{' || src[i] === '(') return src.slice(i, closeOf(src, i));
  const end = src.slice(i).search(/;|\n\s*\n/);
  return src.slice(i, end < 0 ? undefined : i + end);
};

export const diskFs = {
  read: p => readFileSync(p, 'utf8'),
  exists: p => existsSync(p),
};

/** Where `name` is defined, seen from `file`: the file itself or a relative import. */
export const findDef = (name, file, fs, hops = 0) => {
  if (hops > 4 || !fs.exists(file)) return null;
  const src = stripComments(fs.read(file));
  const local = defIn(src, name);
  if (local) return { ...local, file };
  const imp = importOf(name, file, src, fs);
  return imp ? findDef(imp.name, imp.file, fs, hops + 1) : null;
};


const literalList = s => [...s.matchAll(/'([^']*)'|"([^"]*)"/g)].map(m => m[1] ?? m[2]);
export const LIT1 = /^(['"])([^'"\n]*)\1$/;

/** Where an imported `name` comes from, seen from `file` (type imports too). */
const importOf = (name, file, src, fs) => {
  for (const m of src.matchAll(/\bimport\s+(?:type\s+)?(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*['"]([^'"]+)['"]/g)) {
    let imported = null;
    for (const e of (m[2] ?? '').split(',')) {
      const [a, b] = e.replace(/^\s*type\s+/, '').split(/\s+as\s+/).map(s => s.trim());
      if (a && (b ?? a) === name) imported = a;
    }
    if (!imported || !m[3].startsWith('.')) continue;
    const base = normalize(join(dirname(file), m[3]));
    for (const cand of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
      if (/\.tsx?$/.test(cand) && fs.exists(cand)) return { file: cand, name: imported };
    }
  }
  return null;
};

/** The text of a module-level `const name = …` in `file` or what it imports, or null. */
export const findConst = (name, file, fs, hops = 0) => {
  if (hops > 4 || !fs.exists(file)) return null;
  const src = stripComments(fs.read(file));
  const m = new RegExp(`(?:^|[^\\w$.])(?:export\\s+)?const\\s+${esc(name)}\\s*(?::([^=]+))?=\\s*`, 'm').exec(src);
  if (m) return { text: exprAt(src, m.index + m[0].length), type: m[1]?.trim() ?? null, file };
  const imp = importOf(name, file, src, fs);
  return imp ? findConst(imp.name, imp.file, fs, hops + 1) : null;
};

/** The text of `type name = …;` in `file` or what it imports, or null. */
const typeDef = (name, file, fs, hops = 0) => {
  if (hops > 4 || !fs.exists(file)) return null;
  const src = stripComments(fs.read(file));
  const m = new RegExp(`(?:^|[^\\w$.])(?:export\\s+)?type\\s+${esc(name)}\\s*=\\s*`, 'm').exec(src);
  if (m) return { text: exprAt(src, m.index + m[0].length), file };
  const imp = importOf(name, file, src, fs);
  return imp ? typeDef(imp.name, imp.file, fs, hops + 1) : null;
};

/** An expression starting at `from`: to the `;`, `,` or closing bracket that ends it at its own depth. */
export const exprAt = (src, from) => {
  const blank = blankQuoted(src);
  let i = from;
  while (/\s/.test(blank[i] ?? '')) i++;
  const start = i;
  let depth = 0;
  for (; i < blank.length; i++) {
    const ch = blank[i];
    if (OPEN[ch]) depth++;
    else if (CLOSE[ch]) { if (depth === 0) break; depth--; }
    else if (depth === 0 && (ch === ';' || ch === ',')) break;
    else if (depth === 0 && ch === '\n' && /^\n\s*\n/.test(blank.slice(i))) break;
  }
  return src.slice(start, i).trim();
};

/** Split at a top-level `|`. */
const splitBar = (src) => {
  const out = [];
  let depth = 0, from = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (OPEN[ch] || ch === '<') depth++;
    else if (CLOSE[ch] || (ch === '>' && src[i - 1] !== '=')) depth--;
    else if (ch === '|' && depth === 0) { out.push(src.slice(from, i)); from = i + 1; }
  }
  out.push(src.slice(from));
  return out.map(s => s.trim()).filter(Boolean);
};

/**
 * The string literals a type admits: `'a' | 'b'`, or a type alias (local or
 * imported) that comes to that, to any depth. Anything wider (`string`, `keyof
 * VisualizerSettings`) is null: a parameter typed that way can be any key.
 */
export const typeUnion = (text, file, fs, depth = 0) => {
  if (!text || depth > 8) return null;
  const out = [];
  for (const part of splitBar(text.trim())) {
    const lit = part.match(LIT1);
    if (lit) { out.push(lit[2]); continue; }
    if (!new RegExp(`^${IDENT}$`).test(part)) return null;
    const t = typeDef(part, file, fs);
    const sub = t && typeUnion(t.text, t.file, fs, depth + 1);
    if (!sub) return null;
    out.push(...sub);
  }
  return out.length ? [...new Set(out)] : null;
};

/** Where the top-level ` as ` of `s` starts, or -1. */
const topAs = (s) => {
  const b = blankQuoted(s);
  let depth = 0;
  for (let i = 0; i < b.length; i++) {
    const ch = b[i];
    if (OPEN[ch]) depth++;
    else if (CLOSE[ch]) depth--;
    else if (depth === 0 && /^\sas\s/.test(b.slice(i, i + 4))) return i;
  }
  return -1;
};

/** `(x as T)!` → `x`: casts, non-null marks and wrapping parentheses do not change the value. */
export const bare = (e) => {
  let s = e.trim();
  for (;;) {
    const was = s;
    s = s.replace(/!+$/, '').trim();
    const a = topAs(s);
    if (a >= 0) s = s.slice(0, a).trim();
    if (s.startsWith('(') && closeOf(s, 0) === s.length) s = s.slice(1, -1).trim();
    if (s === was) return s;
  }
};
