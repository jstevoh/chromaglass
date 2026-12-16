/**
 * A lean display's text with what it can never run taken out (PLAN.md 50e-3).
 *
 * What was measured. A lean display (`displayLean.ts`) is the whole display
 * with each test its look cannot reach written `false`, and WebGPU compiles
 * the branch it guards out. But only the backend drops it: the browser's
 * shader compiler still reads, parses and type-checks all of the text first,
 * and on 2026-12-14 that text was 377.5 KB whole and 376.7 KB with every
 * gate written `false`, so a lean display was 99.8% of the whole one's
 * bytes. Of those bytes 208.6 KB (55%) are comments, the prose this repo
 * writes its shaders in, and much of the rest is effects behind a `false`:
 * the lacing's, the lumia's, the beads', the second plate's, each with
 * helpers nothing else calls.
 *
 * What this does, in order, on the lean text only (the whole display is
 * never touched, so a returning visitor's compiled whole display stays the
 * browser's):
 *
 *   1. Comments out. WGSL's comments mean nothing to the program, and block
 *      comments nest in WGSL, so they are counted, not matched lazily.
 *   2. Each `if` whose condition is `false` by its own text taken out: a
 *      condition that is `false`, or a `&&` chain with a `false` in it, or
 *      an `||` of only those, which is all `displayLean`'s rewrite makes.
 *      `if (F) {A}` goes; `if (F) {A} else {B}` becomes `{B}` (a compound
 *      statement, its own scope as the else's was); `if (F) {A} else if`
 *      becomes `if`; an `else if (F) {A}` with nothing after it goes with
 *      its `else`. Nothing else is folded: a `false` in a `select` or a
 *      `let` is left for the compiler, as it was.
 *   3. Every module-scope `fn` and `const` that no entry point reaches,
 *      through the calls and names of what it does reach, taken out. Every
 *      other declaration (the structs, the bindings, the overrides) stays:
 *      the pipeline's layout is read from the bindings in the text
 *      (`layoutFromWgsl`) and the pipeline sets `FLIP_Y` by name.
 *
 * Why this is exact: each step removes only text the program cannot run.
 * A branch under a constant `false` is never taken, and a function no entry
 * point reaches is never called; the backend drops both from the whole
 * display already, so the program the GPU runs is the same one. `npm run
 * leandisplay` holds that rather than trusting it: every shipped look's lean
 * picture is the whole one's to the byte, with this applied.
 *
 * Why a text pass and not a parser: the rewrite's `false` lands in a known
 * small set of shapes (step 2's), and the declarations a module holds are
 * told apart by their first word at brace depth 0. Anything else is left as
 * it is: a shape this pass does not know costs bytes, never correctness.
 * WGSL has no string literals, so a brace in code is a brace.
 *
 * A text with `shaderCaps.ts`'s `/*#if ...*\/` marks in it is returned with
 * nothing stripped: both of a mark's versions are in the text at once, and
 * a brace count across them could cut one in half. The display has none.
 */

/** Comments out, nested block comments counted. Newlines kept, so a compile error's line still points near its place. */
function dropComments(code: string): string {
  const parts: string[] = [];
  const n = code.length;
  let i = 0;
  for (;;) {
    // Code is copied a run at a time, up to the next `/`, not a character at a time.
    const slash = code.indexOf('/', i);
    if (slash < 0) { parts.push(code.slice(i)); break; }
    const next = code[slash + 1];
    if (next !== '/' && next !== '*') { parts.push(code.slice(i, slash + 1)); i = slash + 1; continue; }
    parts.push(code.slice(i, slash));
    if (next === '/') {
      const nl = code.indexOf('\n', slash);
      i = nl < 0 ? n : nl;
      continue;
    }
    let depth = 1;
    let k = slash + 2;
    while (k < n && depth > 0) {
      if (code[k] === '/' && code[k + 1] === '*') { depth++; k += 2; }
      else if (code[k] === '*' && code[k + 1] === '/') { depth--; k += 2; }
      else { if (code[k] === '\n') parts.push('\n'); k++; }
    }
    // WGSL reads a comment as blank space: `a/*x*/b` is two names, so one space stands where it was.
    parts.push(' ');
    i = k;
  }
  const out = parts.join('');
  // Blank lines and trailing spaces the comments left: the text is half as long, and nothing reads the layout.
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
}

const OPEN: Record<string, string> = { '(': ')', '[': ']', '{': '}' };

/** The index just past the bracket closing the one at `at`. */
function closeOf(code: string, at: number): number {
  let depth = 0;
  for (let i = at; i < code.length; i++) {
    const c = code[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { depth--; if (depth === 0) return i + 1; }
  }
  throw new Error(`wgslStrip: no bracket closes the ${code[at]} at ${at}`);
}

/** Split `text` on `sep` where it stands at bracket depth 0. */
function splitTop(text: string, sep: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c in OPEN) depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (depth === 0 && text.startsWith(sep, i)) { parts.push(text.slice(from, i)); from = i + sep.length; i += sep.length - 1; }
  }
  parts.push(text.slice(from));
  return parts;
}

/** `(x)` → `x`, as often as the parentheses wrap the whole of it. */
function unwrap(text: string): string {
  let t = text.trim();
  while (t.startsWith('(') && closeOf(t, 0) === t.length) t = t.slice(1, -1).trim();
  return t;
}

/** Whether a condition is `false` by its text alone: `false`, a `&&` chain holding one, or an `||` of only those. */
export function falseByText(cond: string): boolean {
  const t = unwrap(cond);
  if (t === 'false') return true;
  const ors = splitTop(t, '||');
  if (ors.length > 1) return ors.every(falseByText);
  const ands = splitTop(t, '&&');
  return ands.length > 1 && ands.some(falseByText);
}

const skipSpace = (code: string, i: number): number => { while (i < code.length && /\s/.test(code[i])) i++; return i; };
const isWord = (c: string | undefined): boolean => c !== undefined && /[A-Za-z0-9_]/.test(c);

/** Every `if` whose condition is `false` by its text, taken out as the header says (step 2). */
function dropDeadIfs(code: string): string {
  let from = 0;
  for (;;) {
    const at = code.indexOf('if', from);
    if (at < 0) return code;
    from = at + 2;
    if (isWord(code[at - 1]) || isWord(code[at + 2])) continue;
    // The condition runs to the body's `{` at depth 0 (WGSL lets it go without parentheses).
    let i = at + 2;
    let depth = 0;
    while (i < code.length && !(depth === 0 && code[i] === '{')) {
      const c = code[i];
      if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      else if (c === ';' || c === '}') break;
      i++;
    }
    if (code[i] !== '{' || !falseByText(code.slice(at + 2, i))) continue;
    const bodyEnd = closeOf(code, i);
    // Is this `if` an `else if`? Then `else` is just before it.
    const before = code.slice(0, at).trimEnd();
    const isElseIf = before.endsWith('else') && !isWord(before[before.length - 5]);
    const afterBody = skipSpace(code, bodyEnd);
    const hasElse = code.startsWith('else', afterBody) && !isWord(code[afterBody + 4]);
    if (hasElse) {
      // `if (F) {A} else if ...` → `if ...`; `if (F) {A} else {B}` → `{B}`, a
      // compound statement. After an `else`, that `else` stays and reads on.
      code = code.slice(0, at) + code.slice(skipSpace(code, afterBody + 4));
      from = at;
    } else if (isElseIf) {
      // `... else if (F) {A}` with nothing after: the `else` goes with it.
      const elseAt = before.length - 4;
      code = code.slice(0, elseAt) + code.slice(bodyEnd);
      from = elseAt;
    } else {
      code = code.slice(0, at) + code.slice(bodyEnd);
      from = at;
    }
  }
}

interface Decl { kind: string; name: string; start: number; end: number; entry: boolean }

/** The module-scope declarations, each with its first word, its name and its span (attributes included). */
function declarations(code: string): Decl[] {
  const out: Decl[] = [];
  let i = 0;
  while ((i = skipSpace(code, i)) < code.length) {
    const start = i;
    let entry = false;
    // Attributes: `@name` or `@name(...)`.
    while (code[i] === '@') {
      const m = /^@([A-Za-z_][A-Za-z0-9_]*)/.exec(code.slice(i, i + 64));
      if (!m) throw new Error(`wgslStrip: an attribute I cannot read at ${i}`);
      if (m[1] === 'vertex' || m[1] === 'fragment' || m[1] === 'compute') entry = true;
      i += m[0].length;
      const k = skipSpace(code, i);
      if (code[k] === '(') i = closeOf(code, k);
      i = skipSpace(code, i);
    }
    const m = /^([A-Za-z_][A-Za-z0-9_]*)(?:\s*<[^>]*>)?\s+([A-Za-z_][A-Za-z0-9_]*)?/.exec(code.slice(i, i + 256));
    const kind = m?.[1] ?? '';
    const name = m?.[2] ?? '';
    // A function and a struct end at their body's brace; everything else at a `;` at depth 0.
    let end: number;
    if (kind === 'fn' || kind === 'struct') {
      end = closeOf(code, code.indexOf('{', i));
      const k = skipSpace(code, end);
      if (code[k] === ';') end = k + 1;
    } else {
      let depth = 0;
      end = i;
      while (end < code.length && !(depth === 0 && code[end] === ';')) {
        const c = code[end];
        if (c in OPEN) depth++;
        else if (c === ')' || c === ']' || c === '}') depth--;
        end++;
      }
      end++;
    }
    out.push({ kind, name, start, end, entry });
    i = end;
  }
  return out;
}

/** Every `fn` and `const` at module scope that no entry point reaches, taken out (step 3). */
function dropUnreached(code: string): string {
  const decls = declarations(code);
  const fnByName = new Map<string, Decl>();
  const constByName = new Map<string, Decl>();
  for (const d of decls) {
    if (d.kind === 'fn' && d.name) fnByName.set(d.name, d);
    else if (d.kind === 'const' && d.name) constByName.set(d.name, d);
  }
  // Ignore `.member` accesses and `struct` field names so a `Plate` field
  // (such as `ledColor`, `lacing`, `benDay`) never pins a dead `fn` of the
  // same name; in WGSL a module-scope `fn` is only ever called as `name(`.
  const refs = (d: Decl): { calls: string[]; names: string[] } => {
    const span = code.slice(d.start, d.end);
    const calls: string[] = [];
    const names: string[] = [];
    const re = /[A-Za-z_][A-Za-z0-9_]*/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(span))) {
      let p = m.index - 1;
      while (p >= 0 && /\s/.test(span[p])) p--;
      if (p >= 0 && span[p] === '.') continue;
      const after = skipSpace(span, m.index + m[0].length);
      if (d.kind === 'struct' && span[after] === ':') continue;
      if (d.kind !== 'struct' && span[after] === '(') calls.push(m[0]);
      names.push(m[0]);
    }
    return { calls, names };
  };
  const reached = new Set<Decl>();
  const todo = decls.filter((d) => d.entry || !(d.kind === 'fn' || d.kind === 'const'));
  for (const d of todo) reached.add(d);
  while (todo.length > 0) {
    const d = todo.pop() as Decl;
    const { calls, names } = refs(d);
    for (const w of calls) {
      const t = fnByName.get(w);
      if (t && !reached.has(t)) { reached.add(t); todo.push(t); }
    }
    for (const w of names) {
      const t = constByName.get(w);
      if (t && !reached.has(t)) { reached.add(t); todo.push(t); }
    }
  }
  let out = '';
  let last = 0;
  for (const d of decls) {
    if (reached.has(d)) continue;
    out += code.slice(last, d.start);
    last = d.end;
  }
  return out + code.slice(last);
}

/** A lean display's text with its comments, its dead branches and what only they called taken out. */
export function stripDeadWgsl(code: string): string {
  if (code.includes('/*#')) return code;
  return dropUnreached(dropDeadIfs(dropComments(code))).replace(/\n{3,}/g, '\n\n');
}
