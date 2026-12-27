/**
 * What a cut of the display hands from its first half to its second, and which half works
 * out what (PLAN.md 50e-7g). displaySplit.ts parses `fs` and writes the halves' text; this
 * module decides, for one cut, the three lists that text is written from.
 *
 * Why it is worth this care. A device carries 32 floats at most, and how EVEN a cut can be
 * is decided by which cuts fit in that. On Classic's lean display the first version of this
 * plan (50e-7b) carried whole values, and the most even cut that fitted left 77.4 KB in the
 * larger half; the cuts near the middle were a handful of floats over. Each rule below
 * takes floats off without rewording a line of the shader:
 *
 *  1. Of a value that crosses, only the floats something in the second half reads
 *     (displayReads.ts). A value read there only to be written back to itself (`lit *= 0.5` with
 *     nothing after that looks at `lit`) is not read: nothing in the picture hangs on it.
 *
 *  2. A value the second half can work out again for nothing is REPLAYED there. A
 *     statement is replayable when it samples no texture, takes no screen derivative and
 *     calls only functions of which that is true, and when every local it reads was, UP TO
 *     THAT POINT, written only by replayable statements. "Up to that point" is the part the
 *     first version lacked: `let fuvSurf = fuv0;` stands before `fuv0` is bent by the
 *     surface it reads from textures, so `fuvSurf` is plain arithmetic though `fuv0`, two
 *     lines on, is not. The replay then runs `fuv0`'s first lines for `fuvSurf`'s sake and
 *     the restore, which comes after the whole replay, gives `fuv0` its carried value.
 *
 *  3. A `let` of the second half that is plain arithmetic on the first half's values is
 *     worked out EARLY, at the end of the first half, when its answer is fewer floats than
 *     what it reads: `let fuvAir = rim0 - beadShift;` is two floats and the only reader of
 *     those four. It may move only past statements that write none of what it reads, so it
 *     gives the number it would have given in its own place. One is tried at a time, in
 *     order, and kept if the count falls: the gain is a few floats, and a search over
 *     every set of them would cost more than it could find.
 *
 * Neither move changes a value, only which pass works it out; `npm run halves` draws the
 * proof (the same picture, bit for bit, and every carried float echoed back).
 */
import { layoutOf } from './displayReads';
import { assignsTo, type Carried, type Facts } from './displaySplit';

/** One cut's halves as statement numbers of `fs`, and what passes between them. */
export interface Plan {
  carried: Carried[];
  /** Statements of the first half the second runs again, before its carried values are restored. */
  replay: number[];
  /** What the first half runs, in order: everything before the cut, then the `let`s worked out early. */
  first: number[];
  /** What the second half runs after the replay and the restore: the rest. */
  second: number[];
}

const floatsOf = (p: Plan): number => p.carried.reduce((a, c) => a + c.floats, 0);

function planWith(f: Facts, cut: number, early: number[]): Plan {
  const { m } = f;
  const first = [...Array(cut).keys(), ...early];
  const second = [...m.stmts.keys()].filter((i) => i >= cut && !early.includes(i));

  // One pass forwards is enough: a statement can only read what the ones before it wrote.
  const held = new Set<string>();
  const replayable: boolean[] = [];
  for (let i = 0; i < cut; i++) {
    replayable[i] = f.stmtPure[i] && ![...m.stmts[i].ids].some((w) => held.has(w));
    if (!replayable[i]) for (const w of f.stmtWrites[i]) held.add(w);
  }
  for (const i of early) held.add(m.stmts[i].declares!);

  const after = new Set<string>();
  for (const i of second) for (const w of m.stmts[i].ids) after.add(w);
  const crossing = [...f.locals].filter(([name, at]) => (at < cut || early.includes(at)) && after.has(name)).map(([name]) => name);

  // Replay only what the second half's own statements lead back to, walking backwards so a
  // statement kept for one local brings in whatever wrote the locals it reads before it.
  const need = new Set(crossing.filter((name) => !held.has(name)));
  const replay: number[] = [];
  for (let i = cut - 1; i >= 0; i--) {
    if (!replayable[i] || ![...f.stmtWrites[i]].some((w) => need.has(w))) continue;
    replay.unshift(i);
    for (const w of m.stmts[i].ids) if (f.locals.has(w)) need.add(w);
  }

  // Of a value that crosses, only the floats the second side reads are carried: a local
  // passed only to a parameter nothing looks at costs no channel.
  const secondFns = new Set<string>();
  for (const i of second) for (const x of f.stmtFns[i]) secondFns.add(x);
  const carry = (name: string, type: string, global: boolean): Carried => {
    const readBy = (updates: boolean): Set<number> => {
      const read = new Set<number>();
      for (const i of second) if (m.stmts[i].ids.has(name)) for (const k of f.reads(i, name, type, updates)) read.add(k);
      if (global) for (const fn of secondFns) for (const k of f.reads(fn, name, type, updates)) read.add(k);
      return read;
    };
    // A value read only to be written back to itself (`glowFilter *= dish0.x;`, with the one function
    // it was meant for stripped of the line that used it) decides nothing, so none of it crosses. If
    // anything else reads any of it, the updates count again and all they read crosses: which float
    // of an update feeds which float of its answer is not worked out here.
    const read = readBy(false).size ? readBy(true) : new Set<number>();
    f.types.pack(type, name); // throws for a type no channel can hold
    const all = layoutOf(m.structs, type).map((path) => name + path);
    const scalars = all.filter((_, k) => read.has(k));
    return { name, type, scalars, unsent: all.filter((_, k) => !read.has(k)), floats: scalars.length, global };
  };
  const carried = crossing.filter((name) => held.has(name)).map((name) => carry(name, f.types.ofLocal(name), false));

  // A private crosses when the first side may have changed it and the second side reads
  // it. "May have changed" is an assignment in a first-side statement or in any function
  // one reaches; a private only read there still holds its initial value in both halves.
  const fnText = (name: string) => { const fn = m.fns.get(name)!; return m.code.slice(fn.bodyStart, fn.end); };
  const firstFns = new Set<string>();
  for (const i of first) for (const x of f.stmtFns[i]) firstFns.add(x);
  const firstTexts = [...first.map((i) => m.stmts[i].text), ...[...firstFns].map(fnText)];
  for (const g of m.privates) {
    if (!firstTexts.some((t) => assignsTo(t, g))) continue;
    // Only ever assigned on the second side, it needs no restore either: a private is already declared there.
    if (!second.some((i) => m.stmts[i].ids.has(g)) && ![...secondFns].some((fn) => fnText(fn).includes(g))) continue;
    const c = carry(g, m.moduleVars.get(g)!, true);
    if (c.floats) carried.push(c);
  }
  return { carried, replay, first, second };
}

/** The plan of a cut before statement `cut`. Throws, naming the local, when a value that must cross has a type the splitter cannot work out. */
export function planCut(f: Facts, cut: number): Plan {
  const { m } = f;
  let best = planWith(f, cut, []);
  const early: number[] = [];
  // What a statement still in the second half has written by now: nothing that reads it may move past it.
  const written = new Set<string>();
  for (let i = cut; i < m.stmts.length; i++) {
    const s = m.stmts[i];
    const reads = [...s.ids].filter((w) => f.locals.has(w) && w !== s.declares);
    const movable = s.kind === 'let' && f.stmtPure[i] && !reads.some((w) => written.has(w));
    if (movable && reads.some((w) => best.carried.some((c) => !c.global && c.name === w))) {
      let tried: Plan | null = null;
      try { tried = planWith(f, cut, [...early, i]); } catch { /* its own type is not known: it stays where it is */ }
      if (tried && floatsOf(tried) < floatsOf(best)) { best = tried; early.push(i); continue; }
    }
    for (const w of f.stmtWrites[i]) written.add(w);
  }
  return best;
}
