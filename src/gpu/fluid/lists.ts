/*
  The lists a dispatch is asked with, without a new array a time (PLAN 46v-3).

  `step` names the textures each dispatch reads as a list. Written as a
  literal, `[a, b]` is a new array on every call of every step, and with the
  args' literals that was most of what `step` still allocated itself once its
  stage closures were gone (46v-2): 1.6 KB a step on `npm run encode`'s
  sampler. These fill one array per length and hand the same one back.

  That is safe only because nothing keeps the list: `run`, `runTo`, `hsRun`
  and `runPressed` walk it for their cache and copy it, element by element,
  into the bind group they make on a miss. A callee that stored the array
  would see it change under it at the next dispatch of the same length.

  And it is one array per length, so one call may not be given two lists of
  the same length from here: `dsts3` is `runTo`'s destinations apart from its
  reads, and `nums4` / `visc4` are numbers apart from both (in an array of
  their own, so the numbers are stored unboxed). Each argument of a list
  function is worked out before the array is filled, so a read that itself
  asks for a list (`holdSoftStep`) cannot clobber the one being built.

  Named parameters, not `...items`: a rest parameter is the array this is here
  to avoid.
*/

/** A fill's value, clear: `fill` copies it into its args and keeps nothing. */
export const ZERO: [number, number, number, number] = [0, 0, 0, 0];
const a0: unknown[] = [];
const a1: unknown[] = [null];
const a2: unknown[] = [null, null];
const a3: unknown[] = [null, null, null];
const a4: unknown[] = [null, null, null, null];
const a5: unknown[] = [null, null, null, null, null];
const a6: unknown[] = [null, null, null, null, null, null];
const a7: unknown[] = [null, null, null, null, null, null, null];
const a8: unknown[] = [null, null, null, null, null, null, null, null];
const d3: unknown[] = [null, null, null];
const n4: [number, number, number, number] = [0.5, 0.5, 0.5, 0.5];
const v4: [number, number, number, number] = [0.5, 0.5, 0.5, 0.5];

export function list0(): never[] { return a0 as never[]; }
export function list1<A>(a: A): (A)[] { a1[0] = a; return a1 as (A)[]; }
export function list2<A, B>(a: A, b: B): (A | B)[] { a2[0] = a; a2[1] = b; return a2 as (A | B)[]; }
export function list3<A, B, C>(a: A, b: B, c: C): (A | B | C)[] { a3[0] = a; a3[1] = b; a3[2] = c; return a3 as (A | B | C)[]; }
export function list4<A, B, C, D>(a: A, b: B, c: C, d: D): (A | B | C | D)[] { a4[0] = a; a4[1] = b; a4[2] = c; a4[3] = d; return a4 as (A | B | C | D)[]; }
export function list5<A, B, C, D, E>(a: A, b: B, c: C, d: D, e: E): (A | B | C | D | E)[] { a5[0] = a; a5[1] = b; a5[2] = c; a5[3] = d; a5[4] = e; return a5 as (A | B | C | D | E)[]; }
export function list6<A, B, C, D, E, F>(a: A, b: B, c: C, d: D, e: E, f: F): (A | B | C | D | E | F)[] { a6[0] = a; a6[1] = b; a6[2] = c; a6[3] = d; a6[4] = e; a6[5] = f; return a6 as (A | B | C | D | E | F)[]; }
export function list7<A, B, C, D, E, F, G>(a: A, b: B, c: C, d: D, e: E, f: F, g: G): (A | B | C | D | E | F | G)[] { a7[0] = a; a7[1] = b; a7[2] = c; a7[3] = d; a7[4] = e; a7[5] = f; a7[6] = g; return a7 as (A | B | C | D | E | F | G)[]; }
export function list8<A, B, C, D, E, F, G, H>(a: A, b: B, c: C, d: D, e: E, f: F, g: G, h: H): (A | B | C | D | E | F | G | H)[] { a8[0] = a; a8[1] = b; a8[2] = c; a8[3] = d; a8[4] = e; a8[5] = f; a8[6] = g; a8[7] = h; return a8 as (A | B | C | D | E | F | G | H)[]; }
export function dsts3<T>(a: T, b: T, c: T): T[] { d3[0] = a; d3[1] = b; d3[2] = c; return d3 as T[]; }
export function nums4(a: number, b: number, c: number, d: number): [number, number, number, number] { n4[0] = a; n4[1] = b; n4[2] = c; n4[3] = d; return n4; }
export function visc4(a: number, b: number, c: number, d: number): [number, number, number, number] { v4[0] = a; v4[1] = b; v4[2] = c; v4[3] = d; return v4; }
