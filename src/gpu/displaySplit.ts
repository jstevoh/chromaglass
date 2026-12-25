/**
 * The plate's display shader cut into two real halves, as text (PLAN.md 50e-7).
 *
 * What was asked. The display is one fragment function, `fs`, of about 34 KB calling 275
 * others; a look's lean build of it (displayLean.ts, wgslStrip.ts) still costs a second on
 * Metal at that look's first opening and 2.5 to 3.4 s on software WebGPU. 50e-7's idea is to
 * draw the plate in two passes, the first writing what it worked out to textures and the
 * second finishing the picture from them, so that each pipeline holds about half the code
 * and the two compile side by side. 50e-7a measured the side-by-side half on the owner's
 * Air: two whole displays built at once take 1.13 of one, so equal halves would take about
 * 0.57 of one, under the plan's 0.6 bar. That reading could only say what PERFECT halves
 * would cost. This module writes the halves the shader can really be cut into, so the same
 * `npm run wgsl -- --time` can time them and say whether the split is worth a second pass.
 *
 * Why a cut between statements and not "decode to textures, light from them". The plan's
 * sketch assumes `fs` decodes the plate's fields first and lights them afterwards. Measured
 * on the stripped text (2026-12-25), it does not: it works layer by layer, and each layer's
 * decode, optics and compositing are interleaved (the layer-0 compositing block alone is 12%
 * of `fs`, the bubbles block 39% of Classic's). Pulling decode apart from light would be a
 * hand rewrite of the whole display, which no check could prove equal to today's picture.
 * A cut BETWEEN two top-level statements of `fs` is a mechanical move instead: the first
 * half runs statements [0, cut) and writes every value the rest still needs into colour
 * targets, the second reads them back at the same pixel and runs [cut, end). Nothing is
 * reworded, so the two-pass picture is the one-pass picture by construction, and
 * `npm run halves` proves it by drawing both on the same inputs.
 *
 * What crosses a cut, and how it is kept small:
 *  - a top-level `let` or `var` of `fs` declared before the cut and named after it;
 *  - a module `var<private>` (gapScale, dyeThrough, lampBg ...) assigned on the first side,
 *    by a statement or by any function it reaches, and named on the second;
 *  - but NOT a local the second half can work out again for nothing. `fragGl`, `aspect`,
 *    the kaleidoscope's `uv` and their like are plain arithmetic on the uniforms and the
 *    pixel's position: carrying them would spend a colour target on what three lines
 *    recompute. A statement is REPLAYED in the second half when it samples no texture,
 *    takes no screen derivative, calls only functions of which the same is true, and reads
 *    and assigns only locals whose every assignment before the cut is itself replayed (a
 *    greatest fixed point, so one texture read anywhere in a local's history carries it).
 *
 * A carried value travels as f32 scalars, four to a target, in the order the locals are
 * declared: a bool as 0 or 1, an integer as its float (exact below 2^24), a struct field by
 * field. The targets are meant to be `rgba32float`: several carried values are texture
 * coordinates, and a half float's 11 bits would move the sample.
 *
 * Their types have to be known to pack them, and WGSL text does not say them (`let rim0 =
 * fuv0;`). `typeOfExpr` infers a type from the initialiser the way the compiler would, for
 * the shapes this shader uses; a shape it does not know throws with the local's name rather
 * than guess, and a wrong guess cannot ship quietly because `npm run halves` compiles both
 * halves of the whole display and of every lean one (scripts/wgsl-split.ts).
 *
 * The second half reads the carry from ONE binding, a `texture_2d_array<f32>` with a layer
 * for each target, at `@group(1) @binding(0)`. The display already samples sixteen
 * textures, the most a stage is allowed on any device seen so far, so a texture a target
 * would not fit; one array costs one, and a lean second half has that one to spare
 * because it no longer names every texture the first half read.
 *
 * What the halves cost besides compile time is counted here too (`floats`, `targets`),
 * because it decides whether the split can be adopted. WebGPU allows a device eight colour
 * targets and, asked for, 128 bytes of colour a pixel: eight rgba32float targets, 32
 * floats (unasked a device gets 32 bytes, eight floats). Measured 2026-12-25 on the
 * stripped text, the cuts that fit and the cuts that would halve the work are not the
 * same cuts:
 *
 *   display          statements  budget     best cut  first / second KB  floats, targets
 *   whole            117         8 targets  102       154.9 / 45.2       24, 6
 *   whole            117         2 targets  19                           3, 1
 *   whole            117         even       90 to 94                     65, 17
 *   Classic's lean   100         8 targets  89        88.0 / 21.9        26, 7
 *   Classic's lean   100         2 targets  25                           7, 2
 *   Classic's lean   100         even       72 to 76                     56 to 60, 14 to 15
 *
 * The middle of `fs` is where the most is alive: both layers' normals, colours, optics
 * and the bubbles' state are all still to be composited. And the first half keeps nearly
 * every helper function whatever the cut (88.0 of 94.5 KB at Classic's best legal cut),
 * because the functions are called early. Timed as real pipelines on software WebGPU
 * (`npm run wgsl -- --time`, medians of the larger half over the one display, three runs):
 * the best cut a device can carry 0.86, 0.98 and 0.91, against the plan's bar of 0.6; the most
 * even cut 0.45, 0.42 and 0.53, which passes and cannot be carried. So this module is the measurement and the tool,
 * and the plate (plate.ts) does not draw with these halves: see the plan log entry of
 * 2026-12-25 for 50e-7 and docs/plan/needs/ for the Mac readings still owed.
 *
 * `fold` exists for that last timing only. It sums the scalars past the budget onto the
 * budget's channels, so an uncarriable cut still compiles into two halves of the right
 * size and shape; the picture is wrong, and nothing but `--time` may ask for it.
 *
 * Two things a caller must hold to, both from how fragments are shaded in 2x2 quads:
 *  - the second half takes derivatives of carried values (mip choice, edge widths) from
 *    the neighbouring pixels' carried values, which equals the one-pass derivative only
 *    where the neighbour exists: the targets must be an even number of pixels each way;
 *  - both halves must be drawn with the same vertex stage, `FLIP_Y` and target size, since
 *    the second finds a pixel's values at `in.pos`.
 *
 * Pure text, no device.
 */
import { layoutOf, readsIn, shortType, splitTop, templateOpen, VEC, type FnShape } from './displayReads';
import { stripDeadWgsl } from './wgslStrip';

/** Scalars one colour target carries: an rgba texel. */
export const CARRY_PER_TARGET = 4;
/** WebGPU's default `maxColorAttachments`: no cut may carry more than this many targets' worth. */
export const CARRY_TARGETS_MAX = 8;

/** One value the first half hands the second. */
export interface Carried {
  name: string;
  /** Its WGSL type, inferred from its declaration. */
  type: string;
  /** The f32s of it that are carried, as `name.member` (`drop.z`; `rim` for a scalar): those the second half reads somewhere, and none when it is only passed about. */
  scalars: string[];
  /** How many they are. */
  floats: number;
  /** A module `var<private>` rather than a local of `fs`. */
  global: boolean;
}

/** What cutting `fs` before its top-level statement `cut` would mean. */
export interface DisplayCut {
  cut: number;
  /** Bytes of statement text plus the functions each half reaches: how much each half must compile. */
  firstBytes: number;
  secondBytes: number;
  carried: Carried[];
  floats: number;
  /** Colour targets the first half writes: `ceil(floats / 4)`. */
  targets: number;
  /** Statements of the first half the second runs again instead of carrying their locals. */
  replayed: number;
  /** The first 60 characters of the statement the second half starts with. */
  head: string;
}

/** The two halves as text. */
export interface DisplaySplit extends DisplayCut {
  /** Statements [0, cut): entry `fs`, writing `targets` colour targets from location 0. */
  first: string;
  /** Statements [cut, end): entry `fs`, reading layer i of the array texture `carryTex` at `@group(1) @binding(0)` for target i. */
  second: string;
  /**
   * The carry sent straight back: the second half's loads and restores, then the first half's
   * writes, and none of the display between them. Drawn over a carry it must write that carry
   * again, float for float, and that is the one test of the restores that does not wait for a
   * picture to use the value. It was added after the picture test was reviewed (2026-12-25):
   * 13 of one lean display's 29 carried floats could be turned into another number and all
   * three outputs stayed as they were, because the made-up inputs of `npm run halves` leave
   * covers, the film's place in the mix, the bubbles and milk shut, so a restore that read
   * the wrong channel there would have passed. Empty when `folded` (nothing to hold a folded
   * carry to).
   */
  echo: string;
  /** More floats than the targets hold were added together: a timing build, the picture is wrong. */
  folded: boolean;
  /** How many top-level statements `fs` has. */
  statements: number;
}

interface Fn { name: string; start: number; end: number; bodyStart: number; bodyEnd: number; ret: string; shape: FnShape | undefined }
interface Stmt {
  text: string;
  /** Every identifier in it that is not a member name. */
  ids: Set<string>;
  declares: string | null;
  kind: 'let' | 'var' | null;
  /** The declared type, when written, and the initialiser, when there is one. */
  declType: string | null;
  init: string | null;
}
interface Model {
  code: string;
  fns: Map<string, Fn>;
  fs: Fn;
  stmts: Stmt[];
  structs: Map<string, { name: string; type: string }[]>;
  /** Module-scope `var`s by name, with their types; `privates` is the `var<private>` subset. */
  moduleVars: Map<string, string>;
  privates: Set<string>;
  consts: Map<string, { type: string | null; init: string }>;
  uintTextures: Set<string>;
}

const closing = (s: string, open: number): number => {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '{') depth++;
    else if (s[i] === '}' && --depth === 0) return i;
  }
  throw new Error('displaySplit: unbalanced braces');
};

const identsOf = (text: string): Set<string> => {
  const out = new Set<string>();
  // A name after a dot is a member or a swizzle (`view.gap`, `fluid0.rgb`), never a local.
  for (const m of text.matchAll(/(?<![.\w])[A-Za-z_]\w*/g)) out.add(m[0]);
  return out;
};

function parse(source: string): Model {
  const code = stripDeadWgsl(source);
  if (code.includes('//') || code.includes('/*')) throw new Error('displaySplit: the text still has comments (a build the strip leaves alone cannot be split)');
  if (/\bcarry\w*/.test(code)) throw new Error('displaySplit: the shader already uses a name starting with "carry"');
  const fns = new Map<string, Fn>();
  for (const m of code.matchAll(/(?:@(?:fragment|vertex|compute)\s+)?fn\s+([A-Za-z_]\w*)\s*\(/g)) {
    const bodyStart = code.indexOf('{', m.index);
    const bodyEnd = closing(code, bodyStart);
    const ret = /->\s*([^{]+)\{$/.exec(code.slice(m.index, bodyStart + 1));
    // A parameter list this cannot read in full leaves the shape out, and what is passed to that function counts as read whole.
    const open = m.index + m[0].length;
    const params = splitTop(code.slice(open, code.lastIndexOf(')', ret ? code.lastIndexOf('->', bodyStart) : bodyStart))).map((p) => /^([A-Za-z_]\w*)\s*:\s*([\w\s<>]+)$/.exec(p));
    const shape = params.every((p) => p) ? { params: params.map((p) => ({ name: p![1], type: shortType(p![2]) })), body: code.slice(bodyStart, bodyEnd + 1) } : undefined;
    fns.set(m[1], { name: m[1], start: m.index, end: bodyEnd + 1, bodyStart, bodyEnd, ret: ret ? shortType(ret[1]) : '', shape });
  }
  const fs = fns.get('fs');
  if (!fs || !code.slice(fs.start, fs.bodyStart).startsWith('@fragment')) throw new Error('displaySplit: no @fragment fn fs');

  // Module scope is what is left when every function's text is blanked.
  let outer = code;
  for (const f of fns.values()) outer = outer.slice(0, f.start) + ' '.repeat(f.end - f.start) + outer.slice(f.end);
  const moduleVars = new Map<string, string>();
  const privates = new Set<string>();
  const uintTextures = new Set<string>();
  for (const m of outer.matchAll(/\bvar(<[^>]*>)?\s+([A-Za-z_]\w*)\s*:\s*([^;=]+)/g)) {
    moduleVars.set(m[2], shortType(m[3]));
    if (m[1]?.includes('private')) privates.add(m[2]);
    if (/texture_2d<\s*u32\s*>/.test(m[3])) uintTextures.add(m[2]);
  }
  const consts = new Map<string, { type: string | null; init: string }>();
  for (const m of outer.matchAll(/\b(?:const|override)\s+([A-Za-z_]\w*)\s*(?::\s*([^=;]+))?=\s*([^;]+);/g)) consts.set(m[1], { type: m[2] ? shortType(m[2]) : null, init: m[3] });
  const structs = new Map<string, { name: string; type: string }[]>();
  for (const m of outer.matchAll(/\bstruct\s+([A-Za-z_]\w*)\s*\{([^}]*)\}/g)) {
    structs.set(m[1], splitTop(m[2]).map((f) => {
      const field = /^(?:@\w+(?:\([^)]*\))?\s*)*([A-Za-z_]\w*)\s*:\s*(.+)$/s.exec(f);
      if (!field) throw new Error(`displaySplit: cannot read the field "${f}" of struct ${m[1]}`);
      return { name: field[1], type: shortType(field[2]) };
    }));
  }

  // `fs` has no early return and no discard (checked below), so its top-level statements
  // run in order, every one of them, and a cut between two of them loses nothing. A
  // statement ends at a `;` outside every bracket, or at the `}` that closes a block,
  // unless an `else` follows it.
  const body = code.slice(fs.bodyStart + 1, fs.bodyEnd);
  const stmts: Stmt[] = [];
  let depth = 0;
  let start = 0;
  const push = (end: number) => {
    const text = body.slice(start, end);
    start = end;
    if (!text.trim()) return;
    const d = /^\s*(let|var)\s+([A-Za-z_]\w*)\s*(?::\s*([^=;]+))?(?:=\s*([\s\S]*))?;\s*$/.exec(text);
    stmts.push({ text, ids: identsOf(text), declares: d ? d[2] : null, kind: d ? d[1] as 'let' | 'var' : null, declType: d?.[3] ? shortType(d[3]) : null, init: d?.[4] ?? null });
  };
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === '}') { if (--depth === 0 && !/^\s*else\b/.test(body.slice(i + 1, i + 40))) push(i + 1); }
    else if (c === ';' && depth === 0) push(i + 1);
  }
  push(body.length);
  const last = stmts[stmts.length - 1];
  if (!last || !/^\s*return\b/.test(last.text)) throw new Error('displaySplit: fs does not end with its return');
  if (/\bdiscard\b/.test(body) || (body.match(/\breturn\b/g) ?? []).length !== 1) throw new Error('displaySplit: fs returns early or discards, so its statements cannot be cut apart');
  return { code, fns, fs, stmts, structs, moduleVars, privates, consts, uintTextures };
}

// ---- types -----------------------------------------------------------------------------

const SCALARS = new Set(['f32', 'i32', 'u32', 'bool']);
/** Builtins whose result is not simply the widest of their arguments' types. */
const RETURNS: Record<string, string> = {
  length: 'f32', dot: 'f32', distance: 'f32', any: 'bool', all: 'bool', arrayLength: 'u32', textureDimensions: 'vec2u',
  textureSample: 'vec4f', textureSampleLevel: 'vec4f', textureSampleGrad: 'vec4f', textureSampleBias: 'vec4f', textureLoad: 'vec4f',
};
/** A literal's type until something concrete sits beside it, as in WGSL: `2.0 * v` is `v`'s type. */
const ABSTRACT_FLOAT = 'abstract-float';
const ABSTRACT_INT = 'abstract-int';
const rank = (t: string): number => (t === ABSTRACT_INT ? 0 : t === ABSTRACT_FLOAT ? 1 : SCALARS.has(t) ? 2 : VEC.test(t) ? 1 + +VEC.exec(t)![1] : 6);
const widest = (types: string[]): string => types.reduce((a, b) => (rank(b) > rank(a) ? b : a));
const concrete = (t: string): string => (t === ABSTRACT_FLOAT ? 'f32' : t === ABSTRACT_INT ? 'i32' : t);

class Types {
  private memo = new Map<string, string>();
  private decl = new Map<string, Stmt>();
  constructor(private m: Model) {
    for (const s of m.stmts) if (s.declares) this.decl.set(s.declares, s);
  }

  /** The type of a top-level local of `fs`. */
  ofLocal(name: string): string {
    const known = this.memo.get(name);
    if (known) return known;
    const s = this.decl.get(name);
    if (!s) throw new Error(`displaySplit: "${name}" is not a top-level local of fs`);
    let t: string;
    try {
      t = s.declType ?? concrete(this.ofExpr(s.init ?? ''));
    } catch (e) {
      throw new Error(`displaySplit: cannot tell the type of fs's local "${name}" (${(e as Error).message}); give it one in the shader: let ${name}: T = ...`);
    }
    this.memo.set(name, t);
    return t;
  }

  private ofName(name: string): string {
    if (this.decl.has(name)) return this.ofLocal(name);
    const v = this.m.moduleVars.get(name);
    if (v) return v;
    const c = this.m.consts.get(name);
    if (c) return c.type ?? concrete(this.ofExpr(c.init));
    if (name === 'in') return 'VsOut';
    throw new Error(`unknown name "${name}"`);
  }

  private member(of: string, name: string): string {
    const fields = this.m.structs.get(of);
    if (fields) {
      const f = fields.find((x) => x.name === name);
      if (!f) throw new Error(`struct ${of} has no field "${name}"`);
      return f.type;
    }
    const v = VEC.exec(of);
    if (v && /^[xyzwrgba]{1,4}$/.test(name)) return name.length === 1 ? ({ f: 'f32', i: 'i32', u: 'u32' } as Record<string, string>)[v[2]] : `vec${name.length}${v[2]}`;
    throw new Error(`no member "${name}" on ${of}`);
  }

  /** The type of an expression, for the shapes the display's top-level declarations use. */
  ofExpr(expr: string): string {
    let e = expr.trim();
    if (!e) throw new Error('no initialiser');
    // Top-level operators, outside every bracket and template list.
    const cuts: { at: number; op: string }[] = [];
    let depth = 0;
    for (let i = 0; i < e.length; i++) {
      const c = e[i];
      if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      else if (c === '<' && /(?:vec[234]|mat[234]x[234]|array|bitcast)$/.test(e.slice(0, i))) depth++;
      else if (c === '>' && depth > 0 && templateOpen(e, i)) depth--;
      else if (depth === 0) {
        const two = e.slice(i, i + 2);
        if (['||', '&&', '==', '!=', '<=', '>=', '<<', '>>'].includes(two)) { cuts.push({ at: i, op: two }); i++; }
        else if ('<>'.includes(c)) cuts.push({ at: i, op: c });
        else if ('+*/%'.includes(c)) cuts.push({ at: i, op: c });
        // A minus is binary only after an operand: `a - b`, not `-a`, `a * -b` or `1e-3`.
        else if (c === '-' && /[\w)\].]\s*$/.test(e.slice(0, i)) && !/\d[eE]$/.test(e.slice(0, i))) cuts.push({ at: i, op: c });
      }
    }
    if (cuts.some((c) => ['||', '&&', '==', '!=', '<=', '>=', '<', '>'].includes(c.op))) return 'bool';
    if (cuts.length) {
      const parts: string[] = [];
      let from = 0;
      for (const c of cuts) { parts.push(e.slice(from, c.at)); from = c.at + c.op.length; }
      parts.push(e.slice(from));
      return widest(parts.map((p) => this.ofExpr(p)));
    }
    if (e[0] === '!') return 'bool';
    if (e[0] === '-') return this.ofExpr(e.slice(1));
    if (/^(?:\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)[fiu]?$/.test(e) || /^0[xX][\da-fA-F]+[iu]?$/.test(e)) {
      if (e.endsWith('u') && !/[.eE]/.test(e)) return 'u32';
      if (e.endsWith('i')) return 'i32';
      if (e.endsWith('f') && !/^0[xX]/.test(e)) return 'f32';
      return /[.eE]/.test(e) && !/^0[xX]/.test(e) ? ABSTRACT_FLOAT : ABSTRACT_INT;
    }
    if (e === 'true' || e === 'false') return 'bool';
    // A primary (a name, a call, a bracketed expression) followed by members and indexes.
    let type: string;
    let at: number;
    const head = /^([A-Za-z_]\w*)\s*(<[^()]*>)?\s*(\()?/.exec(e);
    if (e[0] === '(') {
      at = this.closeParen(e, 0);
      type = this.ofExpr(e.slice(1, at));
      at++;
    } else if (head && head[3]) {
      const open = head[0].length - 1;
      const close = this.closeParen(e, open);
      type = this.ofCall(head[1] + (head[2] ?? ''), splitTop(e.slice(open + 1, close)));
      at = close + 1;
    } else if (head) {
      type = this.ofName(head[1]);
      at = head[1].length;
    } else throw new Error(`cannot read "${e}"`);
    e = e.slice(at).trim();
    while (e) {
      const dot = /^\.\s*([A-Za-z_]\w*)/.exec(e);
      if (dot) { type = this.member(type, dot[1]); e = e.slice(dot[0].length).trim(); continue; }
      if (e[0] === '[') {
        const close = e.indexOf(']');
        const v = VEC.exec(type);
        const arr = /^array<\s*(.+?)\s*(?:,[^,]*)?>$/.exec(type);
        if (v) type = ({ f: 'f32', i: 'i32', u: 'u32' } as Record<string, string>)[v[2]];
        else if (arr) type = shortType(arr[1]);
        else throw new Error(`cannot index ${type}`);
        e = e.slice(close + 1).trim();
        continue;
      }
      throw new Error(`cannot read "${e}"`);
    }
    return type;
  }

  private closeParen(e: string, open: number): number {
    let depth = 0;
    for (let i = open; i < e.length; i++) {
      if (e[i] === '(') depth++;
      else if (e[i] === ')' && --depth === 0) return i;
    }
    throw new Error(`unbalanced brackets in "${e}"`);
  }

  private ofCall(name: string, args: string[]): string {
    const fn = this.m.fns.get(name);
    if (fn) return fn.ret;
    const t = shortType(name);
    if (SCALARS.has(t) || VEC.test(t) || this.m.structs.has(t)) return t;
    // `vec3(a, b, c)` takes its element type from what it is given.
    const bare = /^vec([234])$/.exec(name);
    if (bare) {
      const of = concrete(widest(args.map((a) => this.ofExpr(a))));
      const el = VEC.exec(of)?.[2] ?? ({ f32: 'f', i32: 'i', u32: 'u' } as Record<string, string>)[of];
      if (!el) throw new Error(`cannot tell what ${name}(...) holds`);
      return `vec${bare[1]}${el}`;
    }
    if (name === 'textureLoad' && this.m.uintTextures.has(args[0])) return 'vec4u';
    if (name === 'select') return widest([this.ofExpr(args[0]), this.ofExpr(args[1])]);
    if (RETURNS[name]) return RETURNS[name];
    if (/^(?:array|mat)/.test(name)) throw new Error(`${name} is not a type this module carries`);
    // mix, clamp, max, smoothstep, pow, normalize, dpdx and the rest: the widest argument.
    return widest(args.map((a) => this.ofExpr(a)));
  }

  /** The f32 scalars a value of this type is carried as: `value` is an expression of that type. */
  pack(type: string, value: string): string[] {
    if (type === 'f32') return [value];
    if (type === 'i32' || type === 'u32') return [`f32(${value})`];
    if (type === 'bool') return [`select(0.0, 1.0, ${value})`];
    const v = VEC.exec(type);
    if (v) return ['x', 'y', 'z', 'w'].slice(0, +v[1]).map((c) => (v[2] === 'f' ? `${value}.${c}` : `f32(${value}.${c})`));
    const fields = this.m.structs.get(type);
    if (fields) return fields.flatMap((f) => this.pack(f.type, `${value}.${f.name}`));
    throw new Error(`displaySplit: a value of type ${type} cannot be carried between the halves`);
  }

  /** The reverse: an expression of `type` from its scalars, taking them off the front of `scalars`. */
  unpack(type: string, scalars: string[]): string {
    if (type === 'f32') return scalars.shift()!;
    if (type === 'i32' || type === 'u32') return `${type}(${scalars.shift()})`;
    if (type === 'bool') return `(${scalars.shift()} > 0.5)`;
    const v = VEC.exec(type);
    if (v) {
      const parts = scalars.splice(0, +v[1]);
      return v[2] === 'f' ? `${type}(${parts.join(', ')})` : `${type}(vec${v[1]}f(${parts.join(', ')}))`;
    }
    const fields = this.m.structs.get(type);
    if (fields) return `${type}(${fields.map((f) => this.unpack(f.type, scalars)).join(', ')})`;
    throw new Error(`displaySplit: a value of type ${type} cannot be carried between the halves`);
  }
}

// ---- what a cut carries ----------------------------------------------------------------

/** Texture reads and screen derivatives: what makes a statement's value belong to the pass that ran it. */
const HELD = /\b(?:texture\w*|dpdx\w*|dpdy\w*|fwidth\w*)\s*\(/;

interface Facts {
  m: Model;
  types: Types;
  /** Per function, everything it reaches (itself included): bytes of text, privates named, privates assigned, whether it is pure. */
  reach: Map<string, Set<string>>;
  pure: Map<string, boolean>;
  /** Per statement: functions reached, top-level locals it assigns, whether it could be replayed for its text alone. */
  stmtFns: Set<string>[];
  stmtWrites: Set<string>[];
  stmtPure: boolean[];
  locals: Map<string, number>;
  /** Which floats of a value a statement (by its index) or a function (by its name) reads, by their place in `layoutOf`. */
  reads: (where: number | string, name: string, type: string) => Set<number>;
}

const assignsTo = (text: string, name: string): boolean =>
  new RegExp(`(?<![.\\w])${name}\\b\\s*(?:\\.\\w+|\\[[^\\]]*\\])*\\s*(?:=(?!=)|[-+*/%&|^]=|<<=|>>=|\\+\\+|--)`).test(text) || new RegExp(`&\\s*${name}\\b`).test(text);

function facts(m: Model): Facts {
  const idsOfFn = new Map<string, Set<string>>();
  const direct = new Map<string, string[]>();
  for (const f of m.fns.values()) {
    const ids = identsOf(m.code.slice(f.bodyStart, f.end));
    idsOfFn.set(f.name, ids);
    direct.set(f.name, [...ids].filter((w) => m.fns.has(w)));
  }
  const reach = new Map<string, Set<string>>();
  const reachOf = (name: string): Set<string> => {
    let r = reach.get(name);
    if (r) return r;
    r = new Set([name]);
    reach.set(name, r);
    for (const callee of direct.get(name) ?? []) for (const x of reachOf(callee)) r.add(x);
    return r;
  };
  const pure = new Map<string, boolean>();
  // Pure here means "the same answer in either pass": no texture, no derivative, and no
  // module variable but the plate's uniforms `U` (a private may differ between the halves,
  // a storage buffer is a read the second pass would pay twice).
  const ownPure = (name: string): boolean => {
    const f = m.fns.get(name)!;
    if (HELD.test(m.code.slice(f.bodyStart, f.end))) return false;
    for (const w of idsOfFn.get(name)!) if (w !== 'U' && m.moduleVars.has(w)) return false;
    return true;
  };
  for (const f of m.fns.keys()) pure.set(f, [...reachOf(f)].every(ownPure));

  const locals = new Map<string, number>();
  m.stmts.forEach((s, i) => { if (s.declares) locals.set(s.declares, i); });
  const stmtFns = m.stmts.map((s) => {
    const out = new Set<string>();
    for (const w of s.ids) if (m.fns.has(w)) for (const x of reachOf(w)) out.add(x);
    return out;
  });
  const stmtWrites = m.stmts.map((s) => {
    const out = new Set<string>();
    if (s.declares) out.add(s.declares);
    for (const w of s.ids) if (locals.has(w) && w !== s.declares && assignsTo(s.text, w)) out.add(w);
    return out;
  });
  const stmtPure = m.stmts.map((s, i) => {
    if (HELD.test(s.text)) return false;
    for (const w of s.ids) {
      if (w !== 'U' && m.moduleVars.has(w)) return false;
      if (m.fns.has(w) && !pure.get(w)) return false;
    }
    return i < m.stmts.length - 1;
  });
  const host = { structs: m.structs, fn: (name: string) => m.fns.get(name)?.shape };
  const params = new Map<string, Set<number>>();
  const known = new Map<string, Set<number>>();
  const reads = (where: number | string, name: string, type: string): Set<number> => {
    const key = `${where} ${name}`;
    let r = known.get(key);
    if (!r) {
      const fn = typeof where === 'string' ? m.fns.get(where)! : null;
      known.set(key, r = readsIn(host, fn ? m.code.slice(fn.bodyStart, fn.end) : m.stmts[where as number].text, name, type, params));
    }
    return r;
  };
  return { m, types: new Types(m), reach, pure, stmtFns, stmtWrites, stmtPure, locals, reads };
}

interface Plan { carried: Carried[]; replay: number[] }

function planCut(f: Facts, cut: number): Plan {
  const { m } = f;
  // The greatest fixed point of "replayable": start from every statement whose own text
  // allows it and strike out any that touches a local with a struck-out writer.
  const replayable = f.stmtPure.slice(0, cut);
  const recomputable = (name: string): boolean => {
    const at = f.locals.get(name)!;
    if (at >= cut) return false;
    for (let i = 0; i < cut; i++) if (f.stmtWrites[i].has(name) && !replayable[i]) return false;
    return true;
  };
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < cut; i++) {
      if (!replayable[i]) continue;
      for (const w of m.stmts[i].ids) {
        if (f.locals.has(w) && !recomputable(w)) { replayable[i] = false; changed = true; break; }
      }
    }
  }
  const after = new Set<string>();
  for (let i = cut; i < m.stmts.length; i++) for (const w of m.stmts[i].ids) after.add(w);
  const crossing = [...f.locals].filter(([name, at]) => at < cut && after.has(name)).map(([name]) => name);

  // Replay only what the second half's own statements lead back to, walking backwards so a
  // statement kept for one local brings in whatever wrote the locals it reads.
  const need = new Set(crossing.filter(recomputable));
  const replay: number[] = [];
  for (let i = cut - 1; i >= 0; i--) {
    if (!replayable[i] || ![...f.stmtWrites[i]].some((w) => need.has(w))) continue;
    replay.unshift(i);
    for (const w of m.stmts[i].ids) if (f.locals.has(w)) need.add(w);
  }

  // Of a value that crosses, only the floats the second side reads are carried
  // (displayReads.ts): a local passed only to a parameter nothing looks at costs no channel.
  const secondFns = new Set<string>();
  for (let i = cut; i < m.stmts.length; i++) for (const x of f.stmtFns[i]) secondFns.add(x);
  const carry = (name: string, type: string, global: boolean): Carried => {
    const read = new Set<number>();
    for (let i = cut; i < m.stmts.length; i++) if (m.stmts[i].ids.has(name)) for (const k of f.reads(i, name, type)) read.add(k);
    if (global) for (const fn of secondFns) for (const k of f.reads(fn, name, type)) read.add(k);
    f.types.pack(type, name); // throws for a type no channel can hold
    const scalars = layoutOf(m.structs, type).map((path) => name + path).filter((_, k) => read.has(k));
    return { name, type, scalars, floats: scalars.length, global };
  };
  const carried: Carried[] = [];
  for (const name of crossing) if (!recomputable(name)) carried.push(carry(name, f.types.ofLocal(name), false));
  // A private crosses when the first side may have changed it and the second side reads
  // it. "May have changed" is an assignment in a first-side statement or in any function
  // one reaches; a private only read there still holds its initial value in both halves.
  const fnText = (name: string) => { const fn = m.fns.get(name)!; return m.code.slice(fn.bodyStart, fn.end); };
  const firstFns = new Set<string>();
  for (let i = 0; i < cut; i++) for (const x of f.stmtFns[i]) firstFns.add(x);
  const firstTexts = [...m.stmts.slice(0, cut).map((s) => s.text), ...[...firstFns].map(fnText)];
  for (const g of m.privates) {
    if (!firstTexts.some((t) => assignsTo(t, g))) continue;
    // Only ever assigned on the second side, it needs no restore either: a private is already declared there.
    if (![...m.stmts.keys()].some((i) => i >= cut && m.stmts[i].ids.has(g)) && ![...secondFns].some((fn) => fnText(fn).includes(g))) continue;
    const c = carry(g, m.moduleVars.get(g)!, true);
    if (c.floats) carried.push(c);
  }
  return { carried, replay };
}

function describe(f: Facts, cut: number): DisplayCut & { plan: Plan } {
  const { m } = f;
  const plan = planCut(f, cut);
  const bytes = (from: number, to: number, extra: number[]): number => {
    const fns = new Set<string>();
    let n = 0;
    for (const i of [...extra, ...Array.from({ length: to - from }, (_, j) => from + j)]) {
      n += m.stmts[i].text.length;
      for (const x of f.stmtFns[i]) fns.add(x);
    }
    for (const x of fns) { const fn = m.fns.get(x)!; n += fn.end - fn.start; }
    return n;
  };
  const floats = plan.carried.reduce((a, c) => a + c.floats, 0);
  return {
    cut,
    firstBytes: bytes(0, cut, []),
    secondBytes: bytes(cut, m.stmts.length, plan.replay),
    carried: plan.carried,
    floats,
    targets: Math.ceil(floats / CARRY_PER_TARGET),
    replayed: plan.replay.length,
    head: m.stmts[cut].text.trim().replace(/\s+/g, ' ').slice(0, 60),
    plan,
  };
}

/**
 * Every place `fs` can be cut, with what each half would have to compile and what the cut
 * would carry. A cut whose carried values have no known type is left out (the split of it
 * would throw); `splitDisplayWgsl` at that cut says which local.
 */
export function displayCuts(code: string): DisplayCut[] {
  const f = facts(parse(code));
  const out: DisplayCut[] = [];
  for (let cut = 1; cut < f.m.stmts.length; cut++) {
    try {
      const { plan: _plan, ...row } = describe(f, cut);
      if (row.floats > 0) out.push(row);
    } catch { /* an uncarriable local: not a cut this module can make */ }
  }
  return out;
}

/**
 * The cut to use: the one whose LARGER half is smallest, among those that carry no more
 * than `maxTargets` colour targets. The larger half sets the compile time when the two are
 * built side by side, which is the whole point of splitting.
 */
export function chooseCut(cuts: DisplayCut[], maxTargets = CARRY_TARGETS_MAX): DisplayCut {
  const fit = cuts.filter((c) => c.targets <= maxTargets);
  if (!fit.length) throw new Error(`displaySplit: no cut carries ${maxTargets} targets or fewer`);
  return fit.reduce((a, b) => (Math.max(b.firstBytes, b.secondBytes) < Math.max(a.firstBytes, a.secondBytes) ? b : a));
}

/**
 * The display's text as two halves. `cut` is a top-level statement of `fs` to start the
 * second half with (see `displayCuts`); left out, `chooseCut` picks it under `maxTargets`.
 *
 * A cut that carries more than `maxTargets` targets throws, unless `fold` is set. Folding is
 * for TIMING ONLY and draws a wrong picture: the scalars past the budget are added onto the
 * channels the budget has, and the second half reads each from the channel it was added to.
 * Every carried value is still computed, written, read and used, so each half compiles the
 * work a real half at that cut would; what is lost is only which number arrives. It exists
 * because the balanced cuts carry 39 to 65 floats (measured 2026-12-25) and WebGPU grants a
 * pass eight targets, 32 floats, at the very most: without it the cut the plan's 0.6 bar is
 * about could not be built to be timed at all.
 */
export function splitDisplayWgsl(code: string, cut?: number, maxTargets = CARRY_TARGETS_MAX, fold = false): DisplaySplit {
  const m = parse(code);
  const f = facts(m);
  const at = cut ?? chooseCut(displayCuts(code), maxTargets).cut;
  if (!(at >= 1 && at < m.stmts.length)) throw new Error(`displaySplit: fs has no statement ${at} to cut before`);
  const { plan, ...row } = describe(f, at);
  if (!row.floats) throw new Error(`displaySplit: nothing crosses a cut before statement ${at}`);
  if (row.targets > maxTargets && !fold) throw new Error(`displaySplit: a cut before statement ${at} carries ${row.floats} floats, ${row.targets} targets, over the ${maxTargets} allowed`);

  // Each value's floats as the first half writes them, and which of them are carried.
  const packed = plan.carried.map((c) => {
    const paths = layoutOf(m.structs, c.type);
    return f.types.pack(c.type, c.name).map((value, k) => ({ value, sent: c.scalars.includes(c.name + paths[k]) }));
  });
  const scalars = packed.flat().filter((s) => s.sent).map((s) => s.value);
  const targets = Math.min(row.targets, maxTargets);
  const channels = targets * CARRY_PER_TARGET;
  const folded = scalars.length > channels;
  // What each channel is written with: its own scalar, or (folded) the sum of those sent to it.
  const written = Array.from({ length: channels }, (_, j) => scalars.filter((_s, i) => i % channels === j).map((v) => `(${v})`).join(' + ') || '0.0');
  const before = m.code.slice(0, m.fs.start);
  const after = m.code.slice(m.fs.end);
  const signature = m.code.slice(m.fs.start, m.fs.bodyStart + 1);
  const stmts = (from: number, to: number) => m.stmts.slice(from, to).map((s) => s.text).join('');

  const outFields = Array.from({ length: targets }, (_, i) => `@location(${i}) c${i}: vec4f`).join(', ');
  const writes = Array.from({ length: targets }, (_, i) => `  carryOut.c${i} = vec4f(${written.slice(i * 4, i * 4 + 4).join(', ')});`).join('\n');
  const first = `${before}struct CarryOut { ${outFields} };\n${signature.replace(/->\s*\w+\s*\{$/, '-> CarryOut {')}${stmts(0, at)}\n  var carryOut: CarryOut;\n${writes}\n  return carryOut;\n}${after}`;

  // One array texture, a layer per target, and not a texture each: the display already binds
  // sixteen sampled textures, the most a fragment stage is granted by default, and a look's
  // second half that still reads most of them has room for one more binding at best.
  const read = Array.from({ length: scalars.length }, (_, i) => `carry${(i % channels) >> 2}.${'xyzw'[(i % channels) & 3]}`);
  const loads = Array.from({ length: targets }, (_, i) => `  let carry${i} = textureLoad(carryTex, carryAt, ${i}, 0);`).join('\n');
  // A float the second half never reads is restored as nought: the value keeps its type, and
  // the check draws the same half with a loud number there to show that nothing asks for it.
  const restore = plan.carried.map((c, i) => {
    const value = f.types.unpack(c.type, packed[i].map((s) => (s.sent ? read.shift()! : '0.0')));
    return c.global ? `  ${c.name} = ${value};` : `  ${m.stmts[f.locals.get(c.name)!].kind} ${c.name}: ${c.type} = ${value};`;
  }).join('\n');
  const second = `${before}@group(1) @binding(0) var carryTex: texture_2d_array<f32>;\n${signature}${plan.replay.map((i) => m.stmts[i].text).join('')}\n  let carryAt = vec2i(in.pos.xy);\n${loads}\n${restore}${stmts(at, m.stmts.length)}\n}${after}`;

  // The echo takes the same `loads`, `restore` and `writes` strings the halves were just made
  // from, so what it proves of them it proves of the halves; nothing is written a second way.
  const echo = folded ? '' : `${before}@group(1) @binding(0) var carryTex: texture_2d_array<f32>;\nstruct CarryOut { ${outFields} };\n${signature.replace(/->\s*\w+\s*\{$/, '-> CarryOut {')}\n  let carryAt = vec2i(in.pos.xy);\n${loads}\n${restore}\n  var carryOut: CarryOut;\n${writes}\n  return carryOut;\n}${after}`;

  return { ...row, targets, folded, first: stripDeadWgsl(first), second: stripDeadWgsl(second), echo: echo && stripDeadWgsl(echo), statements: m.stmts.length };
}
