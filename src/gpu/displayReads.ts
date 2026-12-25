/**
 * Which floats of a value a piece of WGSL really reads (PLAN.md 50e-7g), for displaySplit.ts.
 *
 * What was wrong. The split display hands its second half every value that is NAMED after the
 * cut, whole. A name is a poor test of use. On Classic's lean display the second half was sent
 * the four floats of `drop` and reads two; on the display with every gate shut it was sent
 * `fuv0` and `glowFilter`, five floats, only so that they could be passed to `coversOver`,
 * whose body the look's mask had already stripped of every line that used them. Each of those
 * is a channel of a render target the first half writes and the second loads at every pixel,
 * out of the thirty-two a device can grant.
 *
 * What counts as a read here. Every place the text names the value is looked at, and the
 * members after the name narrow it: `drop.z` reads one float, `fluid0.rgb` three, a struct's
 * field that field's. Handed on whole to one of the shader's own functions, the value is read
 * as far as that function's parameter is, found the same way in its body, and so on down: this
 * is what sees through `mixSourcesAt(..., normal0)` to a film layer that asks for nothing but
 * its x and y. Being the target of a plain `=` is not a read. Being that of `x += 1.0` is, but
 * one that comes to nothing if no other place reads `x`; `updates` lets the caller, who sees
 * every place, ask for the others alone (displayCarry.ts, `carry`).
 *
 * Everything else reads the whole value: an index, a `&`, a builtin's argument, a name this
 * could not place. So the answer can only err by carrying a float too many, never one too few:
 * nothing here follows the order things run in, asks which branch is taken or looks at
 * uniforms. A gate that is shut on today's knobs may open on tomorrow's, in the same pipeline;
 * only the mask, which has already cut its branches out of the text, may drop a value.
 *
 * Pure text, no device.
 */

export const VEC = /^vec([234])([fiu])$/;

/** A vector type by its short name: `vec3<f32>` is `vec3f`. */
export const shortType = (t: string): string => t.trim()
  .replace(/^vec([234])<\s*f32\s*>$/, 'vec$1f')
  .replace(/^vec([234])<\s*i32\s*>$/, 'vec$1i')
  .replace(/^vec([234])<\s*u32\s*>$/, 'vec$1u');

/** Split at the commas that are not inside brackets of any kind (a struct's fields, a call's arguments). */
export function splitTop(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (c === '<' && /(?:vec[234]|mat[234]x[234]|array|bitcast|texture_\w+|var)$/.test(text.slice(0, i))) depth++;
    else if (c === '>' && depth > 0 && text[i - 1] !== '-' && /[\w\s]/.test(text[i - 1]) && templateOpen(text, i)) depth--;
    else if (c === ',' && depth === 0) { out.push(text.slice(start, i)); start = i + 1; }
  }
  out.push(text.slice(start));
  return out.map((s) => s.trim()).filter(Boolean);
}
/** Whether the `>` at `at` closes a template list opened earlier (`array<vec4f, 3>`), not a comparison. */
export function templateOpen(text: string, at: number): boolean {
  const open = text.lastIndexOf('<', at);
  return open > 0 && /(?:vec[234]|mat[234]x[234]|array|bitcast|texture_\w+|var)$/.test(text.slice(0, open)) && !/[()]/.test(text.slice(open, at));
}

/** A function of the shader, as far as this needs it: its parameters in order, and its body. */
export interface FnShape { params: { name: string; type: string }[]; body: string }

/** What is known of the shader the text comes from. */
export interface ReadHost {
  structs: Map<string, { name: string; type: string }[]>;
  fn(name: string): FnShape | undefined;
}

/** The members that reach each f32 of a value of this type, in the order it is packed: `['.x', '.y']`, `['']` for a scalar. */
export function layoutOf(structs: ReadHost['structs'], type: string): string[] {
  const v = VEC.exec(type);
  if (v) return ['.x', '.y', '.z', '.w'].slice(0, +v[1]);
  const fields = structs.get(type);
  if (fields) return fields.flatMap((f) => layoutOf(structs, f.type).map((path) => `.${f.name}${path}`));
  return [''];
}

/** Part of a value: what type it has, and which floats of the whole value it is made of, in its own order. */
interface Part { type: string; at: number[] }

function memberOf(host: ReadHost, part: Part, name: string): Part | null {
  const v = VEC.exec(part.type);
  if (v) {
    if (!/^(?:[xyzw]{1,4}|[rgba]{1,4})$/.test(name)) return null;
    const at = [...name].map((c) => part.at['xyzw'.includes(c) ? 'xyzw'.indexOf(c) : 'rgba'.indexOf(c)]);
    return { type: name.length === 1 ? { f: 'f32', i: 'i32', u: 'u32' }[v[2]]! : `vec${name.length}${v[2]}`, at };
  }
  let from = 0;
  for (const f of host.structs.get(part.type) ?? []) {
    const n = layoutOf(host.structs, f.type).length;
    if (f.name === name) return { type: f.type, at: part.at.slice(from, from + n) };
    from += n;
  }
  return null;
}

/** The call a whole argument at [start, end) of `text` belongs to, and which argument it is; null when it is anything but a whole argument. */
function callAround(text: string, start: number, end: number): { fn: string; arg: number } | null {
  if (!/^\s*[,)]/.test(text.slice(end, end + 200)) || !/[,(]\s*$/.test(text.slice(Math.max(0, start - 200), start))) return null;
  let depth = 0;
  for (let i = start - 1; i >= 0; i--) {
    const c = text[i];
    if (c === ')' || c === ']' || c === '}') depth++;
    else if (c === '(' && depth === 0) {
      const fn = /(?<![.\w])([A-Za-z_]\w*)\s*$/.exec(text.slice(Math.max(0, i - 200), i));
      // `splitTop` drops empty pieces, so a mark stands where the argument itself would.
      return fn ? { fn: fn[1], arg: splitTop(`${text.slice(i + 1, start)}_`).length - 1 } : null;
    } else if (c === '(' || c === '[' || c === '{') depth--;
    if (depth < 0) return null;
  }
  return null;
}

/**
 * Which floats of `name`, a value of type `type`, the text reads, by their place in
 * `layoutOf`. `memo` keeps what each function's parameters read, so one shader's texts share it
 * (a parameter is never the target of anything in WGSL, so it is the same answer either way).
 * With `updates` false, a place that only updates the value (`x *= 2.0;`) is passed over.
 */
export function readsIn(host: ReadHost, text: string, name: string, type: string, memo: Map<string, Set<number>>, updates = true): Set<number> {
  const whole: Part = { type, at: layoutOf(host.structs, type).map((_, i) => i) };
  const out = new Set<number>();
  for (const m of text.matchAll(new RegExp(`(?<![.\\w])${name}\\b`, 'g'))) {
    let part = whole;
    let end = m.index + name.length;
    for (let dot; (dot = /^\s*\.\s*([A-Za-z_]\w*)/.exec(text.slice(end, end + 200)));) {
      const next = memberOf(host, part, dot[1]);
      if (!next) break;
      part = next;
      end += dot[0].length;
    }
    if (/^\s*=(?!=)/.test(text.slice(end, end + 200))) continue;
    if (!updates && /^\s*(?:[-+*/%&|^]|<<|>>)=/.test(text.slice(end, end + 200))) continue;
    const call = callAround(text, m.index, end);
    const callee = call && host.fn(call.fn);
    const param = callee?.params[call!.arg];
    // The parameter's type is the value's own (WGSL converts nothing), so their floats line up; if the text was misread and they do not, it is all read.
    if (call && callee && param && layoutOf(host.structs, param.type).length === part.at.length) {
      for (const i of paramReads(host, call.fn, callee, call.arg, memo)) out.add(part.at[i]);
    } else for (const i of part.at) out.add(i);
  }
  return out;
}

function paramReads(host: ReadHost, fn: string, shape: FnShape, arg: number, memo: Map<string, Set<number>>): Set<number> {
  const key = `${fn} ${arg}`;
  let reads = memo.get(key);
  // WGSL has no recursion, so the body is always finished before its own answer is asked for.
  if (!reads) memo.set(key, reads = readsIn(host, shape.body, shape.params[arg].name, shape.params[arg].type, memo));
  return reads;
}
