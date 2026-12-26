/**
 * Every dispatch binds what its kernel declares (PLAN 19ak-89).
 *
 *   npm run bindcount
 *
 * A kernel is a string of WGSL and a dispatch is a line of TypeScript that
 * hands it textures in order, `this.run(pass, 'squeezeUpdate', dst, [a, b, c],
 * args)`. Nothing the typecheck can see ties the two together: give a kernel one
 * more texture to read and leave one of its callers as it was, and the caller
 * still compiles. On the GPU the bind group is then one short of the
 * pipeline's layout, WebGPU calls the group invalid, and the WHOLE command
 * buffer it was recorded in is dropped, every other pass in it included, with
 * a console message and no throw.
 *
 * That is what shipped on 12-25: the held press's cover (38w-19e) gave
 * `squeezeUpdate` a fourth texture, its two callers in the step were given it,
 * and `layGapRest`, which only lays the gap at rest when a plate is cleared,
 * was not. Every clear on Latest was refused from then on. The checks a pull
 * request runs have no GPU, and the ones on main that do read the picture, not
 * the console.
 *
 * So this counts, with no GPU: it reads each dispatch out of the source by
 * TypeScript's own parser (a regular expression loses its place at the first
 * nested bracket), takes the kernel's WGSL from the same `kernel()` the solver
 * asks, and holds the number of textures and samplers handed over to the
 * number of `@group(0) @binding(n)` lines less the three `run` adds itself
 * (the sim's uniform, the args, the target). Where the name or the list is
 * chosen by a condition every branch is held. What it cannot follow (a list
 * built up elsewhere, a name passed in) it prints as not read, by place, and
 * the first line holds how much of the source it did read, so that the day the
 * solver stops writing its dispatches this way the check says so rather than
 * passing on nothing.
 */
import { build } from 'esbuild';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import ts from 'typescript';

mkdirSync('node_modules/.cache', { recursive: true });
const out = 'node_modules/.cache/bindcount-lib.mjs';
await build({
  stdin: { contents: "export { kernel } from './src/gpu/wgsl/fluid.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
});
const { kernel } = await import(pathToFileURL(resolve(out)).href);

let failed = 0;
const line = (ok, what) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };

/** How many bindings a kernel declares in group 0, comments left out, or null for no such kernel. */
const declared = (name) => {
  let code;
  try { code = kernel(name, 'rgba16float'); } catch { return null; }
  if (typeof code !== 'string') return null;
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  return new Set([...bare.matchAll(/@group\(0\)\s*@binding\((\d+)\)/g)].map((m) => m[1])).size;
};

/** An expression's branches: a condition's two sides, brackets, `as` and `!` seen through. */
const branches = (e) => {
  if (ts.isConditionalExpression(e)) return [...branches(e.whenTrue), ...branches(e.whenFalse)];
  if (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e)) return branches(e.expression);
  return [e];
};

/** The lengths a list of reads can have, or null where one cannot be told from here. */
const lengths = (e) => {
  const all = [];
  for (const b of branches(e)) {
    // The step writes its lists as `list3(a, b, c)`, which fills a kept array instead of making one a frame.
    if (ts.isCallExpression(b) && ts.isIdentifier(b.expression) && /^list\d$/.test(b.expression.text)) { all.push(b.arguments.length); continue; }
    if (!ts.isArrayLiteralExpression(b)) return null;
    let sums = [0];
    for (const el of b.elements) {
      const own = ts.isSpreadElement(el) ? lengths(el.expression) : [1];
      if (!own) return null;
      sums = sums.flatMap((s) => own.map((o) => s + o));
    }
    all.push(...sums);
  }
  return [...new Set(all)];
};

/** Every `this.run(pass, name, dst, reads, …)` in one source: { at, names, counts }. */
const dispatches = (file, text) => {
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const found = [];
  const walk = (n) => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
      && n.expression.expression.kind === ts.SyntaxKind.ThisKeyword && n.expression.name.text === 'run' && n.arguments.length >= 5) {
      const names = branches(n.arguments[1]);
      found.push({
        at: `${file}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}`,
        names: names.every((x) => ts.isStringLiteralLike(x)) ? names.map((x) => x.text) : null,
        counts: lengths(n.arguments[3]),
      });
    }
    ts.forEachChild(n, walk);
  };
  walk(src);
  return found;
};

/** What is wrong with a dispatch, a line each: a kernel that is not there, or a count that is not its own. */
const wrong = (d) => d.names.flatMap((name) => {
  const all = declared(name);
  if (all === null) return [`${d.at} '${name}' is no kernel`];
  return d.counts.includes(all - 3) && (d.counts.length === 1 || d.names.length > 1)
    ? [] : [`${d.at} '${name}' reads ${all - 3}, is handed ${d.counts.join(' or ')}`];
});

const files = ['src/gpu/fluid.ts', ...readdirSync('src/gpu/fluid').filter((f) => f.endsWith('.ts')).map((f) => `src/gpu/fluid/${f}`)];
const all = files.flatMap((f) => dispatches(f, readFileSync(f, 'utf8')));
const read = all.filter((d) => d.names && d.counts);
const unread = all.filter((d) => !d.names || !d.counts);
line(read.length >= 180 && unread.length <= all.length * 0.05, `(a) the solver's dispatches read out of its source: ${read.length} of ${all.length}`);
for (const d of unread) console.log(`       not read: ${d.at}`);

const bad = read.flatMap(wrong);
line(bad.length === 0, `(b) every one of them hands its kernel as many textures as it binds: ${bad.length} do not`);
for (const b of bad) console.log(`       ${b}`);

// The fault as it shipped, put back in memory: the same line one texture short
// has to be caught, and caught as itself, or (b) could pass by reading nothing.
const core = readFileSync('src/gpu/fluid/core.ts', 'utf8');
const short = core.replace(/(this\.run\(pass, 'squeezeUpdate', this\.squeeze\.a, \[this\.squeeze\.b), this\.deltaVelTex/, '$1');
const caught = dispatches('core.ts', short).filter((d) => d.names && d.counts).flatMap(wrong);
line(caught.some((c) => c.includes("'squeezeUpdate'")), `(c) the gap's rest handed one texture less is caught: ${caught.join('; ') || 'nothing'}`);

console.log(failed ? `\n${failed} FAIL` : '\nall ok');
process.exit(failed ? 1 : 0);
