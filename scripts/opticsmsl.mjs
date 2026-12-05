#!/usr/bin/env node
/**
 * The shared optics, written out for Metal (PLAN 52-13c).
 *
 *   node scripts/opticsmsl.mjs            writes mac/Sources/ChromaGlassRay/Resources/optics.msl
 *   node scripts/opticsmsl.mjs --check    fails when that file is not what this would write
 *   node scripts/opticsmsl.mjs --cases f  writes the CPU's answers for the Mac's probe to f
 *
 * PLAN 52-1 gave the light-and-lens layer one copy of each law: src/lib/optics.ts
 * says why each is the way it is, and src/gpu/wgsl/optics.ts is its twin for the
 * GPU, held to it case for case by `npm run optics`. The ray tracer in the native
 * Mac app draws with Metal's own shading language, because WebGPU has no ray
 * tracing to ask for, and the obvious thing, a third copy of Fresnel, Snell,
 * Cauchy and Airy typed out in MSL, is exactly what the audit behind PLAN 52 found
 * a dozen of on the plate, each a little different. So there is no third copy:
 * this script takes the WGSL module's own text and rewrites it, token for token,
 * into MSL. The two languages differ here only in spelling (`fn f(a: f32) -> f32`
 * against `float f(float a)`, `let` against `auto`, `vec3f` against `float3`), so
 * the rewrite is a handful of patterns and not a compiler; and because a pattern
 * can miss, it refuses to write a file in which any WGSL spelling is left, and the
 * Mac's probe then asks Metal for every function's answer and holds it to the
 * CPU's (`npm run raytrace`, line 1), the same bar the WGSL twin is held to.
 *
 * The band count is 16, the top tier's, on every Mac tier: a path follows one
 * band's ray, so the count is how finely the spectrum is cut, not how much work a
 * frame is, and the tiers save work in paths a pixel and pixels instead.
 */
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

export const MSL_PATH = 'mac/Sources/ChromaGlassRay/Resources/optics.msl';
const BANDS = 16;

async function load() {
  const out = 'node_modules/.cache/opticsmsl-src.mjs';
  await build({
    stdin: { contents: "export * from './src/lib/optics.ts'; export { opticsWgsl } from './src/gpu/wgsl/optics.ts'; export { PHYSICAL_WGSL, toneCurve } from './src/gpu/wgsl/physicalLight.ts';", resolveDir: '.', loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'warning',
  });
  return import(`../${out}?${Date.now()}`);
}

const TYPES = [['vec2f', 'float2'], ['vec3f', 'float3'], ['vec4f', 'float4'], ['f32', 'float'], ['u32', 'uint']];
const ty = (s) => TYPES.reduce((a, [w, m]) => a.replace(new RegExp(`\\b${w}\\b`, 'g'), m), s);

/** The WGSL module's text as MSL. Throws on anything it does not know how to spell. */
export function wgslToMsl(wgsl) {
  let s = wgsl;
  // struct X { a: T, b: T } -> struct X { T a; T b; };
  s = s.replace(/struct (\w+) \{([^}]*)\}/g, (_, name, body) =>
    `struct ${name} { ${body.split(',').map((f) => f.trim()).filter(Boolean).map((f) => { const [n, t] = f.split(':').map((x) => x.trim()); return `${t} ${n};`; }).join(' ')} };`);
  // fn f(a: T, b: T) -> R {   ->   static R f(T a, T b) {
  s = s.replace(/fn (\w+)\(([^)]*)\) -> ([\w<>]+) \{/g, (_, name, args, ret) =>
    `static ${ret} ${name}(${args.split(',').map((a) => { const [n, t] = a.split(':').map((x) => x.trim()); return `${t} ${n}`; }).join(', ')}) {`);
  // var w = array<T, N>( ... );   ->   T w[N] = { ... };
  s = s.replace(/var (\w+) = array<(\w+), (\d+)>\(([\s\S]*?)\);\n/g, (_, name, t, n, body) => `${t} ${name}[${n}] = {${body}};\n`);
  // const NAME: T = v;  and  const NAME = vec2f(...);
  s = s.replace(/const (\w+): (\w+) = /g, 'constant $2 $1 = ');
  s = s.replace(/const (\w+) = (\w+)\(/g, 'constant $2 $1 = $2(');
  s = s.replace(/\bfor \(var (\w+) = (\d+)u;/g, 'for (uint $1 = $2u;');
  s = s.replace(/\b(let|var) (\w+) = /g, 'auto $2 = ');
  s = ty(s);
  // What must not be left. Beside the spellings above: a typed vector or matrix (`vec3<f32>`, `mat3x3f`), an
  // argument still written name-colon-type (the number on `float3` once hid one from this test), and the few
  // things WGSL and MSL spell alike but mean differently or that MSL does not have: `%` on floats (MSL's is
  // fmod), inverseSqrt (rsqrt), bitcast (as_type). `select(a, b, c)` is not here: Metal's is the same.
  const left = s.match(/\b(fn|let|var|vec\df|f32|u32|i32|inverseSqrt|bitcast)\b|->|array<|\bvec\d<|\bmat\dx\d|: (float\d?|uint)\b| % /);
  if (left) throw new Error(`opticsmsl: a WGSL spelling is left in the MSL: "${left[0]}" near "${s.slice(Math.max(0, left.index - 40), left.index + 40)}"`);
  // And nothing may be lost on the way: every function, struct and constant the WGSL declares is declared
  // in the MSL under the same name. Without this a pattern that swallowed a function would swallow it from
  // both sides of `--check`, which only asks that the file is what this function gives.
  const names = (text, re) => [...text.matchAll(re)].map((m) => m[1]).sort().join(' ');
  for (const [what, from, to] of [['function', /\bfn (\w+)\(/g, /\bstatic [\w<>]+ (\w+)\(/g], ['struct', /\bstruct (\w+) \{/g, /\bstruct (\w+) \{/g], ['constant', /\bconst (\w+)\b/g, /\bconstant \w+ (\w+) = /g]]) {
    const a = names(wgsl, from), b = names(s, to);
    if (a !== b || (what === 'function' && !a)) throw new Error(`opticsmsl: the MSL's ${what}s are not the WGSL's: "${b}" against "${a}"`);
  }
  return s;
}

/**
 * The plate's tone curve, for the rays' finish (PLAN 52-13q). The plate turns
 * light into a picture in one place, its finish's toneCurve (physicalLight.ts):
 * under the knee the light is shown as it is, above it the brightest channel
 * rolls off and the other two follow it, so a dye at or under the lamp keeps its
 * hue and its saturation, and only light past the lamp goes toward white. The
 * rays' first finish was a curve of its own on each channel, which is the curve
 * 52-2 measured and threw out because it washes a dye's brightest channel down.
 * So the rays take the plate's, and like the optics it is not retyped: its two
 * functions are cut from PHYSICAL_WGSL's own text. There they read the knee
 * from the plate's uniforms (`toneKnee()`, the Light dial); the Metal kernel has
 * no such uniforms, so the knee becomes an argument, the one change made, and
 * the page sends it (src/lib/rays.ts). Throws if the text is not where it was.
 */
export function toneWgsl(physical) {
  const take = (name) => {
    const m = physical.match(new RegExp(`\\nfn ${name}\\([^)]*\\) -> \\w+ \\{[\\s\\S]*?\\n\\}\\n`));
    if (!m) throw new Error(`opticsmsl: PHYSICAL_WGSL has no function ${name} to take`);
    return m[0];
  };
  const s = (take('toneShoulder') + take('toneCurve'))
    .replace('fn toneShoulder(x: f32) -> f32 {\n  let knee = toneKnee();', 'fn toneShoulder(x: f32, knee: f32) -> f32 {')
    .replace('fn toneCurve(l: vec3f) -> vec3f {', 'fn toneCurve(l: vec3f, knee: f32) -> vec3f {')
    .replace(/toneKnee\(\)/g, 'knee')
    .replace(/toneShoulder\(m\)/g, 'toneShoulder(m, knee)');
  // What would mean the cut went wrong: a uniform or the knee's own function still asked for, or either
  // signature not rewritten (a WGSL change to them would then be a silent mismatch, not a failure here).
  if (/toneKnee|\bU\./.test(s) || !s.includes('fn toneShoulder(x: f32, knee: f32)') || !s.includes('fn toneCurve(l: vec3f, knee: f32)') || !s.includes('toneShoulder(m, knee)')) {
    throw new Error(`opticsmsl: the tone curve did not take its knee as an argument:\n${s}`);
  }
  return s;
}

export async function mslSource() {
  const O = await load();
  return `// GENERATED by scripts/opticsmsl.mjs from src/gpu/wgsl/optics.ts (opticsWgsl(${BANDS})) and the tone curve of
// src/gpu/wgsl/physicalLight.ts (toneShoulder, toneCurve, with the knee an argument). Never edited by hand:
// change the law in src/lib/optics.ts or physicalLight.ts and its WGSL twin, then run \`node scripts/opticsmsl.mjs\`.
// \`npm run raytrace\` fails when this file is stale, and on a Mac holds every function here to the CPU's answer.
${wgslToMsl(O.opticsWgsl(BANDS))}
${wgslToMsl(toneWgsl(O.PHYSICAL_WGSL))}`;
}

/**
 * The CPU's answers the Mac's probe holds Metal to. Each case is a function's
 * name, its arguments as flat numbers and the CPU's result as flat numbers; the
 * probe's kernel switches on the name's index. Chosen to cross every branch: both
 * sides of the critical angle, a ray from inside and from outside, a film of no
 * thickness, a thin one and one thick enough to wash out, a disc and a ring hit
 * and missed.
 */
export async function cases() {
  const O = await load();
  const out = [];
  const add = (fn, args, want) => out.push({ fn, args, want: [want].flat() });
  const n = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  for (const [n1, n2] of [[1, 1.333], [1.333, 1], [1.47, 1.333], [1, 1.52]]) for (const c of [1, 0.9, 0.66, 0.5, 0.3, 0.05]) add('fresnel', [c, n1, n2], O.fresnel(c, n1, n2));
  for (const [n1, n2] of [[1, 1.333], [1.333, 1], [1.333, 1.47]]) for (const i of [n([0, 0, -1]), n([0.3, 0.1, -1]), n([1, 0, -1]), n([2, 1, -1]), n([0.2, 0, 1])]) {
    const r = O.refract(i, [0, 0, 1], n1, n2);
    add('refract', [...i, 0, 0, 1, n1, n2], r ? [...r, 1] : [0, 0, 0, 0]);
  }
  for (const c of [O.CAUCHY_WATER, O.CAUCHY_OIL, O.CAUCHY_GLASS]) for (const nm of [400, 550, 700]) add('cauchy', [c.a, c.b, nm], O.cauchy(c.a, c.b, nm));
  for (const d of [0, 80, 320, 900, 5000]) for (const c of [1, 0.7, 0.3]) {
    add('filmReflect', [1, 1.33, 1, d, 550, c, 25], O.filmReflectance(1, 1.33, 1, d, 550, c, 25));
    add('filmRgb', [d, c, 1, 1.33, 1], O.filmRgb(d, c, 1, 1.33, 1));
  }
  // Beer's law, on a medium that absorbs, one that does not, and the two things it must not do: amplify
  // through a negative coefficient or a negative length.
  for (const [sg, m] of [[[0, 150, 900], 0.002], [[40, 400, 4000], 0.0005], [[-50, 300, 0], 0.002], [[200, 200, 200], -0.001]]) add('beer', [...sg, m], sg.map((x) => O.beer(x, m)));
  const b = O.bands(BANDS);
  for (let i = 0; i < BANDS; i++) { add('bandRgb', [i], b.rgb[i]); add('bandNm', [i], b.nm[i]); }
  const disc = { pos: [0, 0, -0.1], kind: 0, axis: [0, 0, 1], rIn: 0, radiance: [3, 2, 1], rOut: 0.02 };
  const ring = { ...disc, kind: 1, rIn: 0.01 };
  // A sharp light is asked only well clear of its edges: at an edge with no blur the answer is a step, and which
  // side of a step a 32-bit radius falls is rounding, not a law. The edges are asked with blur, where the answer is the half.
  for (const L of [disc, ring]) for (const [x, blur] of [[0, 0], [0.005, 0], [0.015, 0], [0.03, 0], [0, 0.02], [0.01, 0.02], [0.015, 0.02], [0.02, 0.02], [0.03, 0.02]]) {
    const d = n([x, 0, -0.1]);
    add('lightAlong', [...L.pos, L.kind, ...L.axis, L.rIn, ...L.radiance, L.rOut, 0, 0, 0, ...d, blur], O.lightAlong(L, [0, 0, 0], d, blur));
  }
  // The plate's tone curve with the knee at the lamp (Classic and Light just above 0), part way and at
  // Light 1: a colour under the knee, a dye at the lamp's own level, light past the lamp, and far past it.
  for (const knee of [1, 0.75, 0.5]) for (const c of [[0.2, 0.45, 0.1], [0.95, 0.5, 0.1], [0.6, 0.62, 0.58], [1.5, 0.3, 0.1], [3, 2, 1], [12, 12, 12], [0, 0, 0]]) {
    add('tone', [...c, knee], O.toneCurve(c, knee));
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = await mslSource();
  const at = process.argv.indexOf('--cases');
  if (at > 0) {
    writeFileSync(process.argv[at + 1], JSON.stringify(await cases()));
  } else if (process.argv.includes('--check')) {
    const have = existsSync(MSL_PATH) ? readFileSync(MSL_PATH, 'utf8') : '';
    if (have !== want) { console.log(` FAIL ${MSL_PATH} is not what src/gpu/wgsl/optics.ts gives: run node scripts/opticsmsl.mjs`); process.exit(1); }
    console.log(` ok   ${MSL_PATH} is the shared optics' own text (${want.length} bytes)`);
  } else {
    mkdirSync(dirname(MSL_PATH), { recursive: true });
    writeFileSync(MSL_PATH, want);
    console.log(`wrote ${MSL_PATH} (${want.length} bytes)`);
  }
}
