/**
 * Which settings a piece of source reads: the parser behind `npm run deskmemo`'s
 * Settings section scan (PLAN 46h-2, widened in 46h-2b).
 *
 * `sameSettingsBut` lets a section body skip a render for a setting another panel
 * claims, so a section that shows or greys a control on someone else's knob draws
 * an old state unless that knob is in its `SECTION_EMBED_KEYS` list. deskmemo finds
 * those reads by reading the sections as text. The first version saw two shapes:
 * `settings.x` in the section's own markup, and `settingDisabledReason('k',
 * settings` through a regex over `settingGate.ts`'s switch, with its two locals
 * (`twoLayers`, `camera`) mapped by hand and three helpers (`physicalLight`,
 * `raysTier`, `raysLamp`) named one by one. The check-skeptic read of 2026-12-09
 * listed what it could not see, none of it a miss on that day's tree but each a
 * way the next change could be: a read inside a child component or a helper in
 * another file (`TipPad`, `LensDesigner`, `MixerPanel`, `featuresFor`, and the
 * gate's own `lensDialsActive`/`lensPrismActive` in `lensFile.ts`, which read
 * `lensType` and `lensOwn` where the regex saw nothing), a destructured or
 * aliased `settings`, `settings['x']` and `settings[key]`, a gate key passed as a
 * variable, and a gate key the parser does not know, which yielded no reads and
 * said nothing.
 *
 * So this follows the value rather than the spelling. Every place a name bound to
 * the settings object appears is accounted for, one of:
 *   - a field read: `s.x`, `s?.x`, `s['x']`, or `s[k]` where `k` is pinned to
 *     string literals (a `.map` over a literal array, a union-typed parameter or
 *     type alias, a `for (const k of [...])`, a template `grade${i}` over such an
 *     `i`, a row's field from a literal table, `ROWS[i].key` or `ROWS.find(…)`,
 *     or a literal the caller passed for that parameter);
 *   - a new name for it: `const t = s`, `s as X` (casts are see-through),
 *     `useRef(s)` whose `.current` is then the settings, or `const { x, y: z } = s`
 *     (reads x and y), nested too (`const { settings: { x } } = c`, a child's
 *     `({ settings: { x } })`);
 *   - a test of the object itself (`!s`, `s && …`, `s ? … : …`), which reads no
 *     field;
 *   - handed on: an argument to a function, or a prop of a component, that this
 *     can find (same file, or a relative import), followed into its body under the
 *     parameter's own name (a name defined twice in its file is reported, since
 *     which one runs is scope this does not read), with string literals the call passes bound to their
 *     parameters (so `live(settings, 'glow', …)` reads `glow` through `live`'s own
 *     `settings[key]`, and the gate's `live`/`corded` need no special case);
 *   - spread into an object literal that is itself an argument, `f({ ...s, a })`:
 *     followed into `f` as if handed `s`, so a field set over the spread counts
 *     as read too (more, never less);
 *   - `settingDisabledReason(k, s)`: the gate's reads for `k`, from `gateReadsOf`,
 *     which follows each case the same way (its lazy locals `twoLayers()` and
 *     `camera()` are functions like any other);
 *   - a hook's dependency list (`[settings]`), which reads no field.
 * Anything else (a spread into a copy, `JSON.stringify(s)`, a package function, a rest
 * pattern, an index this cannot pin, a gate key the gate does not have, a section
 * head other than `({ c })` bare or inside `memo`/`forwardRef`, a gate statement
 * before the switch other than a `const`, a `default:` that reads) goes in
 * `unresolved`, and deskmemo fails on any: a shape this cannot read is said out
 * loud, never read as "reads nothing".
 *
 * It reads TypeScript as text, not as a syntax tree: the source is this
 * repository's own, the shapes above are the ones it uses, and each has a
 * known-answer line in deskmemo on made-up source. A shape outside them lands in
 * `unresolved` and fails the check, which is the cue to teach this one more.
 */
import {
  CLOSE, IDENT, LIT1, OPEN, bare, blankQuoted, closeOf, defCount, defIn, diskFs, esc, exprAt,
  findConst, findDef, patternEntries, splitTop, stripComments, typeUnion,
} from './settingsource.mjs';

export { defIn, diskFs, findDef, stripComments };

/**
 * Every place `code` binds a name, with the stretch of text where that binding
 * holds: function and arrow parameters (with their type, the function's name if
 * it is `const F = (…) =>`, and the array it walks if it is a `.map(x =>`
 * callback), `const`/`let`, `for (const x of …)`, and names a destructuring binds
 * (opaque: their value is not followed). `declOf` takes the innermost one that
 * holds where a name is used, so the `id` of `blendOf(id: MixMover)` and the `id`
 * of `rows.map(id =>` in the same component are kept apart.
 */
const DECLS = new Map();
const declsOf = (code) => {
  if (DECLS.has(code)) return DECLS.get(code);
  const blank = blankQuoted(code);
  const out = [];
  const enclosingEnd = (at) => {
    let depth = 0;
    for (let i = at - 1; i >= 0; i--) {
      const ch = blank[i];
      if (CLOSE[ch]) depth++;
      else if (OPEN[ch]) { if (depth === 0) return closeOf(blank, i); depth--; }
    }
    return blank.length;
  };
  const ITER = /(?:([A-Za-z_$][\w$]*)|([\])]))\s*(?:\?\.|\.)\s*(?:map|forEach|filter|flatMap|some|every|find|findIndex|reduce)\s*\(\s*$/;
  const callbackOf = (before) => {
    const it = before.match(ITER);
    if (!it) return null;
    if (it[1]) return { iterName: it[1] };
    // A literal array, or one in parentheses with a cast: `(['a', 'b'] as const).map(`.
    const close = before.length - it[0].length;
    const shut = before[close], openCh = shut === ']' ? '[' : '(';
    let depth = 0;
    for (let i = close; i >= 0; i--) {
      if (before[i] === shut) depth++;
      else if (before[i] === openCh && --depth === 0) {
        const list = bare(code.slice(i, close + 1));
        return list.startsWith('[') ? { iterList: list } : null;
      }
    }
    return null;
  };
  const bodyEnd = (from) => {
    let i = from;
    while (/\s/.test(blank[i] ?? '')) i++;
    if (blank[i] === '{') return closeOf(blank, i);
    // An expression body ends where the expression does, not at the enclosing
    // block's end: `const show = (k) => settings[k];` followed by `show('a')` once
    // read the calls as inside `show`, skipped them as its own, and found no call
    // site to pin `k` (the known-answer line for local call sites caught it). Too
    // short an end (a comma in unparenthesised JSX text) loses the name past it,
    // which is reported, never read as nothing.
    let depth = 0;
    for (; i < blank.length; i++) {
      const ch = blank[i];
      if (OPEN[ch]) depth++;
      else if (CLOSE[ch]) { if (depth === 0) return i; depth--; }
      else if (depth === 0 && (ch === ';' || ch === ',')) return i;
    }
    return i;
  };
  // Parenthesised parameter lists: `(…) =>`, `(…): T =>`, `function f(…) {`.
  for (let p = blank.indexOf('('); p >= 0; p = blank.indexOf('(', p + 1)) {
    const c = closeOf(blank, p);
    let i = c;
    while (/\s/.test(blank[i] ?? '')) i++;
    let arrow = -1;
    if (blank.startsWith('=>', i)) arrow = i;
    else if (blank[i] === ':') {
      let depth = 0;
      for (let j = i + 1; j < blank.length; j++) {
        if (depth === 0 && blank.startsWith('=>', j)) { arrow = j; break; }
        const ch = blank[j];
        if (OPEN[ch] || ch === '<') depth++;
        else if (CLOSE[ch] || ch === '>') { if (--depth < 0) break; }
        else if (depth === 0 && (ch === ';' || ch === ',' || ch === '=')) break;
      }
    }
    const before = blank.slice(0, p);
    const fnWord = /\bfunction\s*[\w$]*\s*(?:<[^>()]*>)?\s*$/.test(before);
    if (arrow < 0 && !fnWord) continue;
    const start = arrow >= 0 ? arrow + 2 : blank.indexOf('{', c);
    if (start < 0) continue;
    const end = bodyEnd(start);
    const fn = before.match(new RegExp(`(?:const|let)\\s+(${IDENT})\\s*(?::[^=]+)?=\\s*(?:async\\s*)?(?:<[^>()]*>\\s*)?$`))?.[1]
      ?? before.match(new RegExp(`\\bfunction\\s+(${IDENT})\\s*(?:<[^>()]*>)?\\s*$`))?.[1] ?? null;
    const cb = callbackOf(before);
    splitTop(code.slice(p + 1, c - 1)).forEach((raw, index) => {
      const t = raw.replace(/^\.\.\./, '').trim();
      if (t.startsWith('{') || t.startsWith('[')) {
        for (const n of t.match(new RegExp(IDENT, 'g')) ?? []) out.push({ name: n, kind: 'opaque', start: p, end });
        return;
      }
      const name = t.match(new RegExp(`^(${IDENT})`))?.[1];
      if (!name) return;
      const ty = t.slice(name.length).match(/^\s*\??\s*:\s*([\s\S]+?)\s*(?:=[^>][\s\S]*)?$/)?.[1] ?? null;
      out.push({ name, kind: 'param', start: p, end, index, type: ty, fn, ...(index === 0 ? cb : null) });
    });
  }
  // `x =>`: a single bare parameter.
  for (const m of blank.matchAll(new RegExp(`(?<![\\w$.])(${IDENT})\\s*=>`, 'g'))) {
    out.push({ name: m[1], kind: 'param', start: m.index, end: bodyEnd(m.index + m[0].length), index: 0, type: null, fn: null, ...callbackOf(blank.slice(0, m.index)) });
  }
  for (const m of blank.matchAll(new RegExp(`\\b(?:const|let|var)\\s+(${IDENT})\\s*(?::([^=]+))?=(?![=>])`, 'g'))) {
    out.push({ name: m[1], kind: 'const', start: m.index, end: enclosingEnd(m.index), type: m[2]?.trim() ?? null, init: exprAt(code, m.index + m[0].length) });
  }
  for (const m of blank.matchAll(new RegExp(`\\b(?:const|let|var)\\s*[{[]`, 'g'))) {
    const close = closeOf(blank, m.index + m[0].length - 1);
    for (const e of splitTop(code.slice(m.index + m[0].length, close - 1))) {
      const local = e.includes(':') ? e.split(':')[1] : e;
      const n = local.replace(/^\.\.\./, '').trim().match(new RegExp(`^(${IDENT})`))?.[1];
      if (n) out.push({ name: n, kind: 'opaque', start: m.index, end: enclosingEnd(m.index) });
    }
  }
  for (const m of blank.matchAll(new RegExp(`\\bfor\\s*\\(\\s*(?:const|let|var)\\s+(${IDENT})\\s+of\\s+`, 'g'))) {
    const open = blank.indexOf('(', m.index);
    const close = closeOf(blank, open);
    out.push({ name: m[1], kind: 'param', start: m.index, end: bodyEnd(close), index: 0, type: null, fn: null, iterExpr: code.slice(m.index + m[0].length, close - 1).trim() });
  }
  DECLS.set(code, out);
  return out;
};
const declOf = (name, code, at) => {
  let best = null;
  for (const d of declsOf(code)) {
    if (d.name === name && d.start <= at && at < d.end && (!best || d.start >= best.start)) best = d;
  }
  return best;
};

/** The string elements of an array: a literal list, a const holding one, or a typed `T[]`. */
const arrayKeys = (expr, code, at, kctx) => {
  const e = bare(expr);
  if (e.startsWith('[')) {
    const items = splitTop(e.slice(1, closeOf(e, 0) - 1));
    return items.length && items.every(x => LIT1.test(x)) ? items.map(x => x.match(LIT1)[2]) : null;
  }
  const spread = e.match(/^\[\s*\.\.\.([\s\S]+)\]$/);
  if (spread) return arrayKeys(spread[1], code, at, kctx);
  if (!new RegExp(`^${IDENT}$`).test(e)) return null;
  const d = declOf(e, code, at);
  if (d?.kind === 'const') return arrayKeys(d.init, code, d.start, kctx) ?? (d.type?.endsWith('[]') ? typeUnion(d.type.slice(0, -2).replace(/^\(|\)$/g, ''), kctx.file, kctx.fs) : null);
  if (d) return null;
  const c = findConst(e, kctx.file, kctx.fs);
  if (!c) return null;
  const inFile = { ...kctx, file: c.file };
  return arrayKeys(c.text, c.text, 0, inFile)
    ?? (c.type && /\[\]$/.test(c.type) ? typeUnion(c.type.slice(0, -2).replace(/^\(|\)$/g, '').replace(/^readonly\s+/, ''), c.file, kctx.fs) : null);
};

/**
 * Every value `prop:` takes in the table `T` (a module-level array of objects or
 * record of objects, here or imported), each read by `keyOf` in the table's own
 * file. `MIX_SOURCE_INFO[id].level` can be any row's `level`, so all of them are
 * read: wider than the one row, never narrower. A row this cannot see into (an
 * entry that is a name, not `{ … }`; a spread of something that is not a table)
 * makes the whole answer null.
 */
const tableValues = (T, prop, kctx, depth) => {
  if (depth > 12) return null;
  const c = findConst(T, kctx.file, kctx.fs);
  if (!c || !/^[[{]/.test(c.text)) return null;
  const inner = c.text.slice(1, closeOf(c.text, 0) - 1);
  const tctx = { ...kctx, file: c.file };
  const out = [];
  for (const entry of splitTop(inner)) {
    if (entry.startsWith('...')) {
      const name = entry.slice(3).trim();
      if (new RegExp(`^${IDENT}$`).test(name)) {
        const sub = tableValues(name, prop, tctx, depth + 1);
        if (!sub) return null;
        out.push(...sub);
        continue;
      }
    } else {
      const val = c.text.startsWith('{') ? entry.replace(new RegExp(`^(?:${IDENT}|'[^']*'|"[^"]*")\\s*:`), '').trim() : entry;
      if (!/^\{/.test(val) && !/^\(\s*\{/.test(val)) return null;
    }
    const blank = blankQuoted(entry);
    for (const m of blank.matchAll(new RegExp(`(?<![\\w$.?])${esc(prop)}\\s*:(?!:)`, 'g'))) {
      const v = exprAt(entry, m.index + m[0].length);
      const ks = keyOf(v, entry, m.index, new Map(), tctx, depth + 1);
      if (!ks) return null;
      out.push(...ks);
    }
  }
  return out.length ? [...new Set(out)] : null;
};

/**
 * The string keys an expression can be, or null if this cannot say. A string
 * literal; `String(x)`; a template, every combination of its parts; a name, by
 * the binding that holds where it is used (what a followed call passed for it, a
 * `const`'s value, the literal array a `.map` walks, every call of the local
 * arrow whose parameter it is, else its type when that is a union of literals);
 * a call of a function with an expression body, with its parameters bound to what
 * the call passes or else to their own types (`gradeKey(id, g)` is
 * `${MixSource}${MixGrade}`); a table row's property (`T[i].key`, a row found by
 * `T.find(m => m.key === k)`, a row a `.map` over the table walks).
 */
export const keyOf = (expr, code, at, bindings, kctx, depth = 0) => {
  if (depth > 12 || expr == null) return null;
  const e = bare(expr);
  const lit = e.match(LIT1);
  if (lit) return [lit[2]];
  const str = e.match(/^String\s*\(/);
  if (str && closeOf(e, str[0].length - 1) === e.length) return keyOf(e.slice(str[0].length, -1), code, at, bindings, kctx, depth + 1);
  if (e.startsWith('`') && e.endsWith('`')) {
    let combos = [''];
    for (let i = 1; i < e.length - 1;) {
      if (e[i] === '$' && e[i + 1] === '{') {
        const close = closeOf(e, i + 1);
        const ks = keyOf(e.slice(i + 2, close - 1), code, at, bindings, kctx, depth + 1);
        if (!ks || combos.length * ks.length > 5000) return null;
        combos = combos.flatMap(a => ks.map(k => a + k));
        i = close;
      } else {
        if (e[i] === '\\') return null;
        const ch = e[i++];
        combos = combos.map(a => a + ch);
      }
    }
    return combos;
  }
  if (new RegExp(`^${IDENT}$`).test(e)) return identKeys(e, code, at, bindings, kctx, depth);
  const call = e.match(new RegExp(`^(${IDENT})\\s*\\(`));
  if (call && closeOf(e, call[0].length - 1) === e.length) {
    const args = splitTop(e.slice(call[0].length, -1));
    const def = findDef(call[1], kctx.file, kctx.fs);
    if (!def || /^[{]/.test(def.body.trim())) return null;
    const bind = new Map();
    def.params.forEach((q, j) => {
      if (!q.name) return;
      const ks = (args[j] != null ? keyOf(args[j], code, at, bindings, kctx, depth + 1) : null)
        ?? typeUnion(q.type, def.file, kctx.fs);
      if (ks) bind.set(q.name, ks);
    });
    return keyOf(def.body, def.body, 0, bind, { ...kctx, file: def.file }, depth + 1);
  }
  const row = e.match(new RegExp(`^(${IDENT})\\s*\\[`));
  if (row) {
    const close = closeOf(e, row[0].length - 1);
    const prop = e.slice(close).match(new RegExp(`^\\s*(?:\\?\\.|\\.)\\s*(${IDENT})$`));
    if (prop) return tableValues(row[1], prop[1], kctx, depth + 1);
    return null;
  }
  const mem = e.match(new RegExp(`^(${IDENT})\\s*(?:\\?\\.|\\.)\\s*(${IDENT})$`));
  if (mem) {
    const d = declOf(mem[1], code, at);
    if (d?.kind === 'const') {
      const init = bare(d.init);
      const r = init.match(new RegExp(`^(${IDENT})\\s*\\[`));
      if (r && closeOf(init, r[0].length - 1) === init.length) return tableValues(r[1], mem[2], kctx, depth + 1);
      const find = init.match(new RegExp(`^(${IDENT})\\s*\\.\\s*find\\s*\\(\\s*\\(?\\s*(${IDENT})\\s*\\)?\\s*=>\\s*([\\s\\S]+)\\)$`));
      if (find) {
        const eq = find[3].match(new RegExp(`^${esc(find[2])}\\s*\\.\\s*(${IDENT})\\s*===\\s*([\\s\\S]+)$`));
        if (eq && eq[1] === mem[2]) return keyOf(eq[2], code, d.start, bindings, kctx, depth + 1);
        return tableValues(find[1], mem[2], kctx, depth + 1);
      }
      return null;
    }
    if (d?.kind === 'param' && d.index === 0 && d.iterName) return tableValues(d.iterName, mem[2], kctx, depth + 1);
    return null;
  }
  return null;
};

const identKeys = (name, code, at, bindings, kctx, depth) => {
  if (bindings.has(name)) return bindings.get(name);
  const d = declOf(name, code, at);
  if (!d) {
    const c = findConst(name, kctx.file, kctx.fs);
    return c ? keyOf(c.text, c.text, 0, new Map(), { ...kctx, file: c.file }, depth + 1) : null;
  }
  if (d.kind === 'opaque') return null;
  if (d.kind === 'const') return keyOf(d.init, code, d.start, bindings, kctx, depth + 1) ?? typeUnion(d.type, kctx.file, kctx.fs);
  // A parameter.
  if (d.iterList) return arrayKeys(d.iterList, code, d.start, kctx);
  if (d.iterName) return arrayKeys(d.iterName, code, d.start, kctx) ?? typeUnion(d.type, kctx.file, kctx.fs);
  if (d.iterExpr) return arrayKeys(d.iterExpr, code, d.start, kctx);
  if (d.fn) {
    // Every call of the local function `F`, each argument at this parameter's place.
    const blank = blankQuoted(code);
    const found = [];
    let ok = true, sites = 0;
    for (const m of blank.matchAll(new RegExp(`(?<![\\w$.])${esc(d.fn)}\\s*\\(`, 'g'))) {
      if (m.index >= d.start && m.index < d.end) continue;
      const open = m.index + m[0].length - 1;
      if (blank.slice(0, m.index).match(/(?:const|let|function)\s+$/)) continue;
      const args = splitTop(code.slice(open + 1, closeOf(blank, open) - 1));
      sites++;
      const ks = keyOf(args[d.index], code, m.index, bindings, kctx, depth + 1);
      if (!ks) { ok = false; break; }
      found.push(...ks);
    }
    if (ok && sites) return [...new Set(found)];
  }
  return typeUnion(d.type, kctx.file, kctx.fs);
};

const HOOKS = /^(?:React\.)?use(?:Memo|Effect|LayoutEffect|Callback|InsertionEffect)$/;

/**
 * Every settings field `code` reads through any of `names`.
 * ctx: { file, fs, gate: Map | null, unresolved: string[], memo: Map, depth }.
 * `bindings` pins a parameter of a followed function to the keys its call passed.
 */
export const scanReads = (code, names, ctx, bindings = new Map()) => {
  const reads = new Set();
  const blank = blankQuoted(code);
  const all = new Set(names);
  const bound = [];   // [from, to) ranges that bind a name, not use it
  const note = (what, at) => {
    const line = code.slice(0, at).split('\n').length;
    ctx.unresolved.push(`${ctx.file}: ${what} (line ${line} of the scanned text)`);
  };
  const keys = (expr, at) => keyOf(expr, code, at, bindings, ctx);
  // Every destructuring from anything binds names, not reads them: the section's
  // own `const { settings, onUpdate } = c` is how `settings` arrives.
  for (const m of blank.matchAll(new RegExp(`\\b(?:const|let|var)\\s*\\{`, 'g'))) {
    const open = m.index + m[0].length - 1;
    const close = closeOf(blank, open);
    const tail = blank.slice(close).match(new RegExp(`^\\s*(?::[^=]+)?=\\s*(${IDENT}(?:\\.${IDENT})*)`));
    if (!tail) continue;
    bound.push([open, close + tail[0].length]);
    if (all.has(tail[1])) {
      for (const e of patternEntries(code.slice(open + 1, close - 1))) {
        if (e.rest) note(`a rest pattern takes every field of \`${tail[1]}\``, open);
        else if (e.key) reads.add(e.key);
      }
    }
  }
  // Aliases, to a fixed point (an alias of an alias): `const t = s`, `const t = s
  // as unknown as Record<string, number>` (a cast is the same object), and a ref
  // that holds it, `const r = useRef(s)`, after which `r.current` is the settings.
  for (let grew = true; grew;) {
    grew = false;
    for (const m of blank.matchAll(new RegExp(`\\b(?:const|let|var)\\s+(${IDENT})\\s*(?::[^=;]+)?=\\s*(?:((?:React\\.)?useRef)\\s*(?:<[^>()]*>)?\\s*\\(\\s*(${IDENT})\\s*\\)|(${IDENT})(?:\\s+as\\s+[^;\\n]+)?)\\s*(?=;|\\n|\\))`, 'g'))) {
      const src = m[3] ?? m[4];
      if (!all.has(src)) continue;
      bound.push([m.index, m.index + m[0].length]);
      const alias = m[2] ? `${m[1]}.current` : m[1];
      if (!all.has(alias)) { all.add(alias); grew = true; }
    }
  }
  const inBound = at => bound.some(([a, b]) => at >= a && at < b);

  for (const n of all) {
    // Not after a quote: in JSX text `row's` is prose, and in code no name
    // follows a quote directly. Not after one dot (`x.settings` is another
    // object's field), but after a spread's three it is the object itself:
    // `{ ...settings }` was skipped as a field until its known-answer line.
    for (const m of blank.matchAll(new RegExp(`(?<![\\w$'"])(?<!(?:^|[^.])\\.)${esc(n)}(?![\\w$])`, 'g'))) {
      const at = m.index;
      let end = at + n.length;
      if (inBound(at)) continue;
      const before = blank.slice(0, at);
      let after = blank.slice(end);
      // Written to, not read: an assignment's target, or a JSX attribute's name (`settings={…}`).
      if (/^\s*=(?![=>])/.test(after)) continue;
      // A cast in parentheses is the same object: `(s as Record<…>)[k]` reads like `s[k]`.
      const castOpen = before.match(/\(\s*$/);
      if (castOpen && /^\s+as\s/.test(after)) {
        end = closeOf(blank, at - castOpen[0].length);
        after = blank.slice(end);
      }
      // A field: `s.x` / `s?.x`.
      const dot = after.match(new RegExp(`^\\s*\\??\\.\\s*(${IDENT})`));
      if (dot) { reads.add(dot[1]); continue; }
      // An index: `s['x']`, `s[k]`, `s[String(gradeKey(id, g))]`.
      const idx = after.match(/^\s*(?:\?\.)?\s*\[/);
      if (idx) {
        const open = end + idx[0].length - 1;
        const inner = code.slice(open + 1, closeOf(code, open) - 1).trim();
        const ks = keys(inner, at);
        if (ks) ks.forEach(k => reads.add(k));
        else note(`\`${n}[${inner}]\` indexes with something this cannot pin to string keys`, at);
        continue;
      }
      // Only tested, never opened: `!s`, `s &&`, `s ? … :`, `s == null`. The value
      // of `s && x` is `x` or a missing `s`; a ternary's test is not its result.
      if (/(?:^|[^!=])!\s*$/.test(before) || /^\s*(?:&&|\?(?![.?])|[!=]==?\s*(?:null|undefined)\b)/.test(after)) continue;
      // Stored where an alias can find it: `r.current = s`, `t = s`.
      const assign = before.match(new RegExp(`(?<![\\w$.])(${IDENT}(?:\\.current)?)\\s*=\\s*$`));
      if (assign && /^\s*(?:;|\n|\))/.test(after)) {
        if (!all.has(assign[1])) all.add(assign[1]);
        continue;
      }
      // An object key (`{ settings: x }`), not a use.
      if (/^\s*:(?!:)/.test(after) && /[{,]\s*$/.test(before)) continue;
      // A component prop: `<Tag … attr={s}`.
      const prop = before.match(new RegExp(`(${IDENT})\\s*=\\s*\\{\\s*$`));
      if (prop && /^\s*\}/.test(after)) {
        const tag = before.slice(0, prop.index).match(/<([A-Za-z][\w$.]*)\b[^<]*$/)?.[1];
        if (!tag || !/^[A-Z]/.test(tag)) { note(`\`${n}\` handed to <${tag ?? '?'}> as ${prop[1]}`, at); continue; }
        follow(tag, -1, prop[1], [], ctx, reads, note, at, bindings, code);
        continue;
      }
      // An argument, or inside a list: walk back to the bracket that holds it.
      const openerOf = (from) => {
        let depth = 0;
        for (let i = from - 1; i >= 0; i--) {
          const ch = blank[i];
          if (CLOSE[ch]) depth++;
          else if (OPEN[ch]) { if (depth === 0) return i; depth--; }
        }
        return -1;
      };
      const opener = openerOf(at);
      // Spread into an object literal that is itself an argument,
      // `musicCordsFor({ ...settings, audioMappings: am }, areas)`: the callee
      // gets every field, so it is followed as if handed the settings. A field the
      // literal sets over the spread is then counted as read from the settings
      // too, which reads more, never less. A spread anywhere else (a returned or
      // stored copy) is reported: the copy could carry any field anywhere.
      if (/\.\.\.\s*$/.test(before)) {
        const call = opener >= 0 && blank[opener] === '{' ? openerOf(opener) : -1;
        const head = call >= 0 ? blank.slice(call + 1, opener) : '';
        if (call >= 0 && blank[call] === '(' && /(?:^|,)\s*$/.test(head)) {
          let depth = 0, idx = 0;
          for (const ch of head) { if (OPEN[ch]) depth++; else if (CLOSE[ch]) depth--; else if (ch === ',' && depth === 0) idx++; }
          const callee = blank.slice(0, call).match(new RegExp(`(${IDENT}(?:\\??\\.${IDENT})*)\\s*(?:\\?\\.)?\\s*$`))?.[1];
          if (callee && !/^(?:if|while|for|switch|return|typeof|await|settingDisabledReason)$/.test(callee)) {
            follow(callee, idx, null, splitTop(code.slice(call + 1, closeOf(blank, call) - 1)), ctx, reads, note, at, bindings, code);
            continue;
          }
        }
        note(`\`${n}\` spread into a copy: ${blank.slice(Math.max(0, at - 30), end + 20).replace(/\s+/g, ' ').trim()}`, at);
        continue;
      }
      const closer = opener >= 0 ? closeOf(blank, opener) : -1;
      const args = opener >= 0 ? splitTop(code.slice(opener + 1, closer - 1)) : [];
      const argIdx = args.findIndex(a => bare(a) === n);
      if (opener >= 0 && blank[opener] === '(' && argIdx >= 0) {
        const callee = blank.slice(0, opener).match(new RegExp(`(${IDENT}(?:\\??\\.${IDENT})*)\\s*(?:\\?\\.)?\\s*$`))?.[1];
        // `if (s)`, `while (s)`: a test.
        if (/^(?:if|while)$/.test(callee ?? '') && args.length === 1) continue;
        if (!callee || /^(?:for|switch|return|typeof|await)$/.test(callee)) { note(`a bare \`${n}\``, at); continue; }
        if (callee === 'settingDisabledReason' && ctx.gate) {
          const gks = keys(args[0], at);
          if (!gks) { note(`settingDisabledReason(${args[0].trim()}, …): a gate key this cannot pin`, at); continue; }
          for (const gk of gks) {
            if (!ctx.gate.has(gk)) note(`settingDisabledReason('${gk}', …): settingGate.ts has no case '${gk}'`, at);
            else ctx.gate.get(gk).forEach(r => reads.add(r));
          }
          continue;
        }
        follow(callee, argIdx, null, args, ctx, reads, note, at, bindings, code);
        continue;
      }
      // A hook's dependency list reads no field: a memo on the whole object reruns on any change.
      if (opener >= 0 && blank[opener] === '[' && argIdx >= 0) {
        const outer = blank.slice(0, opener).match(new RegExp(`(${IDENT}(?:\\.${IDENT})?)\\s*\\([\\s\\S]*,\\s*$`));
        if (outer && HOOKS.test(outer[1])) continue;
      }
      note(`a bare \`${n}\`: ${blank.slice(Math.max(0, at - 30), end + 20).replace(/\s+/g, ' ').trim()}`, at);
    }
  }
  return reads;
};

/**
 * Follow `name` (a function given the settings as argument `argIdx`, or a
 * component given them as prop `propName`) into its body.
 */
/**
 * The fields a nested pattern over the settings takes (`{ settings: { glow, lens:
 * l } }` reads glow and lens). A rest pattern inside it could carry any field on,
 * and a key that is not a plain name cannot be read: both reported.
 */
const addNested = (entries, reads, note) => {
  for (const e of entries) {
    if (e.rest) note('takes the settings into a rest pattern inside a nested pattern');
    else if (e.key) reads.add(e.key);
    else note('a nested pattern over the settings with a key this cannot read');
  }
};

const follow = (name, argIdx, propName, args, ctx, reads, note, at, bindings, code) => {
  if (ctx.depth >= 6) { note(`${name}: followed six calls deep`, at); return; }
  const def = name.includes('.') ? null : findDef(name, ctx.file, ctx.fs);
  if (!def) { note(`\`${name}\` is given the settings and is not defined here or in a relative import`, at); return; }
  // `findDef` takes the first definition in the file; with two, the one called
  // here may be the other (check-skeptic, 2026-12-22).
  if (defCount(stripComments(ctx.fs.read(def.file)), name) > 1) { note(`\`${name}\` is defined more than once in ${def.file}: which one is called is not read`, at); return; }
  let p, inner = null;
  if (propName) {
    p = def.params[0] ?? {};
    if (p.pattern) {
      const e = p.pattern.find(x => x.key === propName);
      if (e?.nested) { addNested(e.nested, reads, w => note(`<${name}> ${w}`, at)); return; }
      if (e?.local) inner = e.local;
      else if (p.pattern.some(x => x.rest)) { note(`<${name}> takes ${propName} into a rest pattern`, at); return; }
      else return;   // the component never names the prop: it reads nothing through it
    } else { note(`<${name}>'s props are not destructured`, at); return; }
  } else {
    p = def.params[argIdx];
    if (!p) return;   // not a parameter it declares
    if (p.pattern) {
      for (const e of p.pattern) { if (e.rest) note(`${name} takes the settings into a rest pattern`, at); else if (e.key) reads.add(e.key); }
      return;
    }
    inner = p.name;
  }
  if (!inner) { note(`${name}: a parameter this cannot read`, at); return; }
  // The keys the call passes for its other parameters, or else what their types
  // allow (`valueOf(settings, k)` with `k: BankKey` reads every key of BankKey).
  const bind = new Map();
  if (!propName) {
    def.params.forEach((q, j) => {
      if (!q.name || j === argIdx) return;
      const ks = (args[j] != null ? keyOf(args[j], code, at, bindings, ctx) : null) ?? typeUnion(q.type, def.file, ctx.fs);
      if (ks) bind.set(q.name, ks);
    });
  }
  const key = `${def.file}:${name}:${propName ?? argIdx}:${JSON.stringify([...bind])}`;
  if (!ctx.memo.has(key)) {
    ctx.memo.set(key, new Set());
    const sub = { ...ctx, file: def.file, depth: ctx.depth + 1 };
    ctx.memo.set(key, scanReads(def.body, [inner], sub, bind));
  }
  ctx.memo.get(key).forEach(r => reads.add(r));
};


/**
 * What each `settingDisabledReason` key reads: the switch's cases, each scanned
 * with `key` pinned to its own case labels, plus the locals before the switch
 * that the case names (`twoLayers`, `camera`), plus whatever the helpers it calls
 * read in their own files.
 */
export const gateReadsOf = (fs = diskFs, file = 'src/lib/settingGate.ts', unresolved = []) => {
  const src = stripComments(fs.read(file));
  const def = defIn(src, 'settingDisabledReason');
  const map = new Map();
  if (!def) { unresolved.push(`${file}: no settingDisabledReason`); return { map, unresolved, cases: 0 }; }
  const [keyP, settingsP] = def.params.map(p => p.name);
  const sw = def.body.indexOf(`switch (${keyP}) {`);
  const preamble = def.body.slice(0, sw);
  const locals = new Map();
  const localRe = new RegExp(`\\b(?:const|let)\\s+(${IDENT})\\s*(?::[^=]+)?=\\s*([^;]+);`, 'g');
  for (const m of preamble.matchAll(localRe)) locals.set(m[1], m[2]);
  // Anything else before the switch (an `if` that returns early, a call that
  // could hand the settings on) gates keys this does not read: reported, not
  // skipped (check-skeptic, 2026-12-22).
  const other = preamble.replace(localRe, '').replace(/^\s*\{/, '').trim();
  if (other) unresolved.push(`${file}: a statement before the switch that is not a const: ${other.slice(0, 60).replace(/\s+/g, ' ')}`);
  const ctx = { file, fs, gate: null, unresolved, memo: new Map(), depth: 0 };
  const groups = [];
  let cur = null;
  let fallback = null;
  for (let line of def.body.slice(sw).split('\n')) {
    // Labels are taken off the front one at a time, so `case 'a': case 'b':
    // return …;` on one line keeps its return in the case's body: the first cut
    // read only the label and dropped the rest of the line (check-skeptic,
    // 2026-12-22).
    for (let cm; (cm = line.match(/^\s*case\s+'([^']+)'\s*:/)); line = line.slice(cm[0].length)) {
      if (!cur || cur.body.trim()) groups.push(cur = { keys: [], body: '' });
      cur.keys.push(cm[1]);
    }
    if (fallback === null && /^\s*default\s*:/.test(line)) { fallback = line.replace(/^\s*default\s*:/, ''); continue; }
    if (fallback !== null) fallback += '\n' + line;
    else if (cur) cur.body += '\n' + line;
  }
  // `default:` would gate every key no case names, from reads no key lists.
  if (fallback !== null) {
    const r = scanReads(fallback, [settingsP], { file, fs, gate: null, unresolved, memo: new Map(), depth: 0 });
    if (r.size) unresolved.push(`${file}: default: reads ${[...r].sort().join(', ')} for every key no case names`);
  }
  for (const g of groups) {
    const bindings = new Map([[keyP, g.keys]]);
    const reads = scanReads(g.body, [settingsP], ctx, bindings);
    // Locals the case names, and the locals those name, scanned the same way.
    const seen = new Set();
    const queue = [g.body];
    while (queue.length) {
      const text = blankQuoted(queue.pop());
      for (const [name, expr] of locals) {
        if (seen.has(name) || !new RegExp(`(?<![\\w$.])${esc(name)}(?![\\w$])`).test(text)) continue;
        seen.add(name);
        scanReads(expr, [settingsP], ctx, bindings).forEach(r => reads.add(r));
        queue.push(expr);
      }
    }
    for (const k of g.keys) map.set(k, reads);
  }
  return { map, unresolved, cases: groups.reduce((n, g) => n + g.keys.length, 0) };
};

/**
 * The scan over one section's source (`part`, comments stripped), from `file`.
 * A section is `export const XSection = ({ c }: { c: SectionCtx }) => {` and takes
 * the settings out of `c`: every name `c` is destructured into from its key
 * `settings` is a root, and so is `c.settings`. `c` handed on whole, or a rest
 * pattern over it, could carry the settings anywhere: reported, not guessed.
 */
export const sectionReadsOf = (part, file, gate, fs = diskFs, unresolved = []) => {
  const ctx = { file, fs, gate, unresolved, memo: new Map(), depth: 0 };
  // `= ({ c }`, `= React.memo(({ c }` (Patches), `= memo(function X({ c }`. A
  // section in any other shape is reported rather than scanned for a bare
  // `settings`: that fallback read nothing through `c.settings` or `c` handed on,
  // and said nothing (check-skeptic, 2026-12-22).
  const head = part.match(new RegExp(`^export const (${IDENT})\\s*(?::[^=]+)?=\\s*(?:(?:React\\.)?(?:memo|forwardRef)\\(\\s*(?:function\\s*(?:${IDENT})?\\s*)?)?\\(\\s*\\{\\s*(${IDENT})\\s*\\}`));
  if (!head) {
    unresolved.push(`${file}: a section whose head this does not know: ${part.slice(0, 80).replace(/\s+/g, ' ')}`);
    return new Set();
  }
  const c = head[2];
  const blank = blankQuoted(part);
  const bodyFrom = closeOf(blank, head[0].lastIndexOf('('));   // past the parameter and its type, `{ c: SectionCtx }`
  const direct = new Set();
  const names = new Set([`${c}.settings`]);
  const noteC = (what, at) => unresolved.push(`${file}: ${head[1]}: ${what} (line ${part.slice(0, at).split('\n').length} of the section)`);
  const destructured = [];
  for (const m of blank.matchAll(new RegExp(`\\b(?:const|let)\\s*\\{`, 'g'))) {
    const open = m.index + m[0].length - 1;
    const close = closeOf(blank, open);
    const tail = blank.slice(close).match(new RegExp(`^\\s*=\\s*${esc(c)}(?![\\w$.])`));
    if (!tail) continue;
    destructured.push(close + tail[0].length - c.length);
    for (const e of patternEntries(part.slice(open + 1, close - 1))) {
      if (e.rest) noteC(`a rest pattern over \`${c}\` could carry the settings`, open);
      else if (e.key === 'settings' && e.nested) addNested(e.nested, direct, w => noteC(w, open));
      else if (e.key === 'settings' && e.local) names.add(e.local);
    }
  }
  for (const m of blank.matchAll(new RegExp(`(?<![\\w$.])${esc(c)}(?![\\w$])`, 'g'))) {
    if (m.index < bodyFrom || destructured.includes(m.index)) continue;
    if (/^\s*\??\.\s*[A-Za-z_$]/.test(blank.slice(m.index + c.length))) continue;   // c.field: one field, not the whole
    noteC(`\`${c}\` used whole: ${blank.slice(Math.max(0, m.index - 20), m.index + 20).replace(/\s+/g, ' ').trim()}`, m.index);
  }
  const reads = scanReads(part, [...names], ctx);
  direct.forEach(r => reads.add(r));
  return reads;
};
