/**
 * What the display's splitter works out from a shader's text, held to answers known by hand
 * (PLAN.md 50e-7g).
 *
 * `npm run halves` draws the real display cut in two and asks for the same picture. It is
 * the proof, but it takes minutes and a WebGPU browser, so a pull request never runs it, and
 * it says "a pixel differs", not which rule read the text wrongly. Here a display of a dozen
 * lines stands in: small enough that which floats must cross a cut can be worked out on
 * paper, and shaped so each rule of displayCarry.ts and displayReads.ts has one line that
 * it must take and one, beside it, that it must leave alone. The second kind matters more.
 * A rule that takes too little costs a few floats; one that takes too much hands the
 * second half a wrong number.
 *
 * No device, no browser: text in, lists out.
 */
import { chooseCut, displayCuts, splitDisplayWgsl, TEXTURES_MAX, type DisplayCut } from '../src/gpu/displaySplit';
import { layoutOf, readsIn, type ReadHost } from '../src/gpu/displayReads';

let failed = 0;
const is = (what: string, got: unknown, want: unknown): void => {
  const same = JSON.stringify(got) === JSON.stringify(want);
  if (!same) failed++;
  console.log(`${same ? 'ok:  ' : 'FAIL:'} ${what}: ${JSON.stringify(got)}${same ? '' : `, expected ${JSON.stringify(want)}`}`);
};

// ---- which floats of a value a text reads -----------------------------------------------

const structs = new Map([['View', [{ name: 'phase', type: 'f32' }, { name: 'tint', type: 'vec3f' }]]]);
const fns = new Map([
  // Reads one float of its first parameter and none of its second.
  ['lift', { params: [{ name: 'p', type: 'vec4f' }, { name: 'spare', type: 'vec2f' }], body: '{ return p.w * 2.0; }' }],
  // Passes its parameter on, so what it reads is what `lift` reads.
  ['through', { params: [{ name: 'q', type: 'vec4f' }], body: '{ return lift(q, vec2f(0.0)); }' }],
]);
const host: ReadHost = { structs, fn: (name) => fns.get(name) };
const read = (text: string, name: string, type: string): string => {
  const paths = layoutOf(structs, type);
  return [...readsIn(host, text, name, type, new Map())].sort((a, b) => a - b).map((k) => paths[k]).join(' ');
};
is('a swizzle reads the floats it names', read('a = v.zx;', 'v', 'vec4f'), '.x .z');
is('a colour swizzle is the same floats', read('a = v.gb;', 'v', 'vec3f'), '.y .z');
is('a member of a member', read('a = w.tint.y;', 'w', 'View'), '.tint.y');
is('a value named whole is read whole', read('a = v * 2.0;', 'v', 'vec3f'), '.x .y .z');
is('one written and not read', read('v.x = 1.0;', 'v', 'vec2f'), '');
is('one read and written at once', read('v.x += 1.0;', 'v', 'vec2f'), '.x');
is('a comparison is a read, not a write', read('if (v.x == 1.0) { }', 'v', 'vec2f'), '.x');
is('a call reads what its parameter is read for', read('a = lift(v, s);', 'v', 'vec4f'), '.w');
is('a parameter nothing looks at', read('a = lift(v, s);', 's', 'vec2f'), '');
is('through two calls', read('a = through(v);', 'v', 'vec4f'), '.w');
is('part of a value handed to a call', read('a = lift(v.wzyx, s);', 'v', 'vec4f'), '.x');
is('an argument that is a sum is read whole', read('a = lift(v + b, s);', 'v', 'vec4f'), '.x .y .z .w');
is('a function it cannot see reads it whole', read('a = textureLoad(v, s);', 's', 'vec2f'), '.x .y');
is('another value\'s member of the same name is not it', read('a = w.v;', 'v', 'f32'), '');

// ---- what crosses a cut, and which side works it out -------------------------------------

/** A display whose cut before `let mark` is worked out by hand below. */
const display = (tail = '', extraTextures = 0): string => `
struct Uniforms { size: vec2f, gain: f32, shift: vec2f };
struct VsOut { @builtin(position) pos: vec4f };
struct Out { @location(0) color: vec4f };
@group(0) @binding(0) var<uniform> U: Uniforms;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var dye: texture_2d<f32>;
${Array.from({ length: extraTextures }, (_, i) => `@group(0) @binding(${i + 3}) var t${i}: texture_2d<f32>;`).join('\n')}
var<private> lamp: vec3f;
fn onlyBlue(c: vec4f, unused: vec2f) -> f32 { return c.b; }
@fragment
fn fs(in: VsOut) -> Out {
  var uv = in.pos.xy / U.size;
  let still = uv;
  uv += textureSampleLevel(dye, samp, uv, 0.0).xy;
  let bent = uv * 2.0;
  let four = textureSampleLevel(dye, samp, uv, 0.0);
  lamp = textureSampleLevel(dye, samp, bent, 0.0).rgb;
  let wide = textureSampleLevel(dye, samp, bent.yx, 0.0);
  let mark = 1.0;
  ${tail}
  let one = onlyBlue(four, bent);
  var out: Out;
  out.color = vec4f(one * mark, still, lamp.y + dot(textureSampleLevel(dye, samp, vec2f(0.5), 0.0).xy, vec2f(1.0)));
  ${extraTextures ? `out.color += textureSampleLevel(dye, samp, still, 0.0)${Array.from({ length: extraTextures }, (_, i) => ` + textureSampleLevel(t${i}, samp, still, 0.0)`).join('')};` : ''}
  return out;
}`;
const at = (code: string): DisplayCut => {
  const row = displayCuts(code).find((c) => c.head.startsWith('let mark'));
  if (!row) throw new Error('halvestext: no cut before `let mark`');
  return row;
};
const crosses = (row: DisplayCut): string => row.carried.flatMap((c) => c.scalars).join(' ');

// `four` goes only to a parameter read for its blue; `bent` only to one nothing reads;
// `lamp` is a private the second side reads one float of; and `still` is arithmetic on the
// pixel's position, though the `uv` it was copied from is bent by the dye a line later.
const plain = at(display());
is('only what the second side reads crosses', crosses(plain), 'four.z lamp.y');
is('`still` is worked out again, from `uv` as it stood then', plain.replayed, 2);
const halves = splitDisplayWgsl(display(), plain.cut);
is('the replay stops before the line that bends `uv`', /uv \+=/.test(halves.second), false);
is('and what the second side works out again is named', halves.workedOut, ['var uv = in.pos.xy / U.size;', 'let still = uv;']);

// Which channel each float leaves by and comes back by, in the text itself. The lists above are only a plan: a splitter that made the
// right plan and then left the restore out, or took two floats back from each other's channels, would answer every line above the
// same. A float no reader was found for is given a number no picture holds, so a reader that was missed shows.
const lineOf = (text: string, start: string): string => text.split('\n').map((l) => l.trim()).find((l) => l.startsWith(start)) ?? 'none';
is('the first half writes the two floats side by side', lineOf(halves.first, 'carryOut.c0 ='), 'carryOut.c0 = vec4f((four.z), (lamp.y), 0.0, 0.0);');
is('the second takes the local from the first channel', lineOf(halves.second, 'let four'), 'let four: vec4f = vec4f(977.0, 977.0, carry0.x, 977.0);');
is('and the private from the second', lineOf(halves.second, 'lamp ='), 'lamp = vec3f(977.0, carry0.y, 977.0);');
is('one nothing reads is declared all the same', lineOf(halves.second, 'let bent'), 'let bent: vec2f = vec2f(977.0, 977.0);');
is('the floats left behind are listed', plain.carried.flatMap((c) => c.unsent).join(' '), 'bent.x bent.y four.x four.y four.w lamp.x lamp.z');
is('a restore stands before anything the second side runs', halves.second.indexOf('lamp = vec3f(') < halves.second.indexOf('let mark'), true);

// ---- what a function does out of sight -----------------------------------------------------

// The display's own `fs` seldom writes a private or samples a texture in plain sight: it calls something that does. Each case
// here moves one line of the display into a function, two deep where the depth is the point, and the answer must not move with it.
const withFns = (fns: string, ...swaps: [string, string][]): string => swaps.reduce((code, [from, to]) => {
  if (!code.includes(from)) throw new Error(`halvestext: the display has no \`${from}\``);
  return code.replace(from, to);
}, display()).replace('@fragment', `${fns}\n@fragment`);
const setsLamp = 'lamp = textureSampleLevel(dye, samp, bent, 0.0).rgb;';
is('a private written only inside a function the first side calls crosses', crosses(at(withFns(
  'fn inner(p: vec2f) { lamp = vec3f(p, 1.0); }\nfn light(p: vec2f) { inner(p); }', [setsLamp, 'light(bent);']))), 'four.z lamp.y');
is('one read only inside a function the second side calls crosses', crosses(at(withFns(
  'fn inner() -> f32 { return lamp.z; }\nfn glow() -> f32 { return inner(); }', ['lamp.y +', 'glow() +']))), 'four.z lamp.z');
is('one a function writes through a pointer crosses', crosses(at(withFns(
  'fn fill(p: ptr<private, vec3f>, v: vec2f) { *p = vec3f(v, 1.0); }', [setsLamp, 'fill(&lamp, bent);']))), 'four.z lamp.y');
is('one the first side only reads does not', crosses(at(withFns('', [setsLamp, 'let unlit = lamp.x;']))), 'four.z');
is('arithmetic in a function is still worked out again', crosses(at(withFns(
  'fn half(p: vec2f) -> vec2f { return p * 0.5; }\nfn eased(p: vec2f) -> vec2f { return half(p); }', ['let still = uv;', 'let still = eased(uv);']))), 'four.z lamp.y');
is('a function that samples, two calls down, is not', crosses(at(withFns(
  'fn inner(p: vec2f) -> vec2f { return textureSampleLevel(dye, samp, p, 0.0).xy; }\nfn bend(p: vec2f) -> vec2f { return inner(p); }', ['let still = uv;', 'let still = bend(uv);']))), 'still.x still.y four.z lamp.y');
is('nor one that reads a private', crosses(at(withFns(
  'fn lit(p: vec2f) -> vec2f { return p * lamp.x; }', ['let still = uv;', 'let still = lit(uv);']))), 'still.x still.y four.z lamp.y');
// `uv` is bent through a pointer before `still` copies it. Miss that write and `still` looks like plain arithmetic on the position.
is('a local bent through a pointer is not worked out again', crosses(at(withFns(
  'fn push(p: ptr<function, vec2f>) { *p += textureSampleLevel(dye, samp, *p, 0.0).xy; }', ['let still = uv;', 'push(&uv);\n  let still = uv;']))), 'still.x still.y four.z lamp.y');

// The replayed value is taken from before the bend. Take it from after, and it must cross.
const late = display().replace('let still = uv;', '').replace('let bent =', 'let still = uv;\n  let bent =');
is('copied after the bend, it crosses instead', crosses(at(late)), 'still.x still.y four.z lamp.y');

// `wide` is read only to be written back to itself, so nothing hangs on it. Read once more anywhere, it crosses whole.
const spun = display().replace('let wide =', 'var wide =');
is('a value only ever updated does not cross', crosses(at(spun.replace('let mark = 1.0;', `let mark = 1.0;\n  wide *= mark;`))), 'four.z lamp.y');
is('one updated and then read does', crosses(at(spun.replace('let mark = 1.0;', `let mark = 1.0;\n  wide *= mark;`).replace('one * mark', 'one * wide.x'))), 'four.z wide.x wide.y wide.z wide.w lamp.y');

// Four floats of `four` and `wide` are read only to make two: those two cross.
const early = at(display('let pair = four.xy + wide.zw;').replace('one * mark', 'one * mark + pair.x + pair.y'));
is('a sum of four floats is worked out early as two', [early.early, crosses(early)], [1, 'four.z pair.x pair.y lamp.y']);

// The same line reading something the second side has changed by then has to stay where it is,
// however many floats that costs: before the cut it would add the wrong `uv`.
const held = at(display('uv = uv * U.gain;\n  let pair = uv + four.xy + wide.zw;').replace('one * mark', 'one * mark + pair.x + pair.y'));
is('one that reads a value changed since the cut stays put', [held.early, crosses(held)], [0, 'uv.x uv.y four.x four.y four.z wide.z wide.w lamp.y']);

// ---- the texture the carry itself needs ----------------------------------------------------

// The display's own textures and the carry's are one stage's worth between them. Here one
// statement near the end reads all sixteen, so the evenest cut, just before it, is one no
// device builds, and the only cut left is the lopsided one after it. That the evenest is
// refused has to be seen here, or a chooser that never looked at the count would pass too.
const full = displayCuts(display('', TEXTURES_MAX - 1));
const larger = (c: DisplayCut): number => Math.max(c.firstBytes, c.secondBytes);
const evenest = full.reduce((a, b) => (larger(b) < larger(a) ? b : a));
const chosen = chooseCut(full);
is('the evenest cut leaves the second half all sixteen and the carry', evenest.secondTextures, TEXTURES_MAX + 1);
is('so a more lopsided one is chosen, with room for the carry', [larger(chosen) > larger(evenest), chosen.secondTextures <= TEXTURES_MAX], [true, true]);
let refused = '';
try { splitDisplayWgsl(display('', TEXTURES_MAX - 1), evenest.cut); } catch (e) { refused = (e as Error).message; }
is('and asking for one by number is refused', /samples 17 textures/.test(refused), true);

console.log(failed ? `FAIL: ${failed} of the splitter's answers are not the ones worked out by hand` : 'ok: every answer is the one worked out by hand');
process.exit(failed ? 1 : 0);
