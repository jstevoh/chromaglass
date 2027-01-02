#!/usr/bin/env node
/**
 * Whether the lines every cartridge is compiled behind still read as they did (PLAN 34a-32).
 *
 *   npm run cartridgenames                 the lines below, from the text: plain Node, about a second
 *   npm run cartridgenames -- --compile    the kept cartridges built by the real compiler (a browser, about ten seconds)
 *
 * What was asked. The owner (2027-01-02), after a comparison with the other places people write
 * visuals for: an update of ours should not break somebody's cartridge. The owner then chose to say
 * little about it in public while the format is young, so docs/cartridge-reference.md only describes
 * what a cartridge reads today and commits to nothing. This file is an internal test, not a public
 * undertaking: it keeps that surface from moving by accident, so that moving it is always somebody's
 * decision. A description nobody checks lasts until the first tidy-up of the shader's opening lines.
 * It reads
 * the lines every cartridge is compiled behind (`CARTRIDGE_PREAMBLE_WGSL`, src/gpu/wgsl/cartridge.ts)
 * and holds them to a list written down once, scripts/cartridge-frozen.json.
 *
 * Why text and not a GPU. A cartridge breaks in one of three ways when we change those lines, and
 * all three can be read off the text with no adapter:
 *
 *   a name it uses is gone or means another type    (its shader no longer compiles)
 *   a number it was handed sits at another offset    (it compiles and reads the wrong number)
 *   we add a name it already used for its own        (its shader no longer compiles: WGSL has one
 *                                                     namespace for a module's functions, globals
 *                                                     and types, and ours are pasted above theirs)
 *
 * The third is the one a tidy-up never sees, because nothing of ours fails. So there is a fence:
 * every name we add from now on starts `cg_`, and the page advises a cartridge writer never to start
 * one of theirs that way. This file holds us to our side of it.
 *
 * What is held:
 *
 *   `uniforms`  every number in the frozen list is still in `CartridgeUniforms`, with its type and
 *               at its byte offset (worked out here by WGSL's own layout rules). A new one may only
 *               come after them, which the offsets already say: put one in the middle and every
 *               later offset moves.
 *   `size`      the struct's size by those rules is the size the app fills
 *               (`CARTRIDGE_UNIFORM_FLOATS`). This is the control on the layout arithmetic: were the
 *               rules here wrong, it would not come to the app's own number.
 *   `bindings`  every frozen texture, sampler and buffer is at its group and binding, under its
 *               name, with its type.
 *   `helpers`   every frozen function takes what it took and gives back what it gave.
 *   `entry`     a cartridge is still `fn cartridge(uv: vec2f) -> vec4f`, or its own `@fragment`
 *               function; the wrapper adds exactly one fragment stage to the first and none to the
 *               second; the picture's `uv` still arrives at location 0.
 *   `fence`     every name the opening lines declare is either in the frozen list or starts `cg_`.
 *   `kept`      the cartridges kept from 2027-01-02 (scripts/fixtures/cartridge-kept/) are byte for
 *               byte what they were, and between them use every frozen number, binding and helper: so "it still
 *               compiles", which `-- --compile` asks of the real compiler, is asked about every listed name.
 *   `format`    the file's name and number, its renderers, control types, sound sources and tiers are all still
 *               accepted, and no limit is lower than it was.
 *   `file`      the kept cartridge file still opens with no complaint and reads the same: its nine controls, its
 *               look's values, its code to the byte.
 *   `written`   the frozen list has nothing in it the extractor cannot find a kind for, and the
 *               page names every frozen name (a name held here and missing there is one a
 *               cartridge writer was never told of).
 *
 * The list is changed by hand, and only by adding. There is no flag that rewrites it: a removal breaks
 * cartridges already written and has to be a person's decision, made knowingly and named under
 * `Check changes:` in its pull request.
 *
 * The controls are faults planted in a copy of the opening lines: a number dropped, two swapped, a
 * type changed, a binding moved, a helper's argument changed, a new bare name. Each has to turn its
 * own line red, or this file is measuring nothing.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { CARTRIDGE_PREAMBLE_WGSL, CARTRIDGE_UNIFORM_FLOATS, wrapCartridgeWgsl } from '../src/gpu/wgsl/cartridge.ts';
import * as FORMAT from '../public/cartridges/schema.mjs';

// Bundled to node_modules/.cache by the npm script, so paths are found from the working folder.
const root = process.cwd();
// Each path is one whole string, because that is what the trace of which check reads which file
// looks for (scripts/checks.mjs): built from parts, an edit to a kept cartridge would select no check.
const at = (file) => `${root}/${file}`;
const frozen = JSON.parse(readFileSync(at('scripts/cartridge-frozen.json'), 'utf8'));
const page = readFileSync(at('docs/cartridge-reference.md'), 'utf8');
const KEPT = at('scripts/fixtures/cartridge-kept');
const kept = readdirSync(KEPT).filter((f) => f.endsWith('.wgsl')).sort().map((f) => ({ file: f, text: readFileSync(`${KEPT}/${f}`, 'utf8') }));
const COMPILE = process.argv.includes('--compile');

/** sha256 of the list's level 1 entries as written on 2027-01-02 (see the `written` line). */
const LEVEL_1 = 'b25dc0933b1a530e0d2e25e3a3efda06e40719a75dfa826cbf53c9f61be6478a';

let passed = 0;
let failed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '   ok' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/** Size and alignment of the types a cartridge's numbers come in (WGSL 1.0, "Alignment and Size"). */
const LAYOUT = {
  f32: [4, 4], u32: [4, 4], i32: [4, 4],
  vec2f: [8, 8], vec3f: [16, 12], vec4f: [16, 16],
};
function layoutOf(type) {
  const arr = /^array<\s*(\w+)\s*,\s*(\d+)\s*>$/.exec(type);
  if (arr) {
    const [align, size] = layoutOf(arr[1]);
    const stride = Math.ceil(size / align) * align;
    return [align, stride * Number(arr[2])];
  }
  const l = LAYOUT[type];
  if (!l) throw new Error(`no layout rule here for the type ${type}: add it with its size and alignment`);
  return l;
}

const strip = (wgsl) => wgsl.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
const tidy = (s) => s.replace(/\s+/g, ' ').replace(/\s*([,:<>()])\s*/g, '$1').replace(/,\)/g, ')').trim();

/**
 * Every name a piece of WGSL declares at module scope, however it is spelled. Bodies are cut out first (anything inside
 * braces), so a `var` or `let` in a function is not mistaken for one, and what is left is read whatever stands before
 * it: `var<private> seed = 0.5;` has no colon, a binding may be written before its group, a line may be indented.
 */
function namesOf(text) {
  let flat = '';
  let depth = 0;
  for (const ch of strip(text)) {
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    else if (depth === 0) flat += ch;
  }
  return [...flat.matchAll(/\b(?:fn|struct|alias|const|override)\s+(\w+)|\bvar\s*(?:<[^>]*>)?\s*(\w+)/g)].map((n) => n[1] ?? n[2]);
}

/** What the opening lines hand a cartridge, read off their text. */
function read(wgsl) {
  const src = strip(wgsl);
  const out = { uniforms: [], size: 0, bindings: [], helpers: [], names: [], stage: {} };

  const st = /struct\s+CartridgeUniforms\s*\{([^}]*)\}/.exec(src);
  let at = 0;
  let most = 1;
  for (const line of (st ? st[1] : '').split('\n')) {
    const f = /^\s*(\w+)\s*:\s*(.+?)\s*[,;]?\s*$/.exec(line);
    if (!f) continue;
    const type = tidy(f[2]);
    const [align, size] = layoutOf(type);
    at = Math.ceil(at / align) * align;
    out.uniforms.push([f[1], type, at]);
    at += size;
    most = Math.max(most, align);
  }
  out.size = Math.ceil(at / most) * most;

  for (const b of src.matchAll(/@group\((\d+)\)\s*@binding\((\d+)\)\s*var\s*(<[^>]*>)?\s*(\w+)\s*:\s*([^;]+);/g)) {
    out.bindings.push([Number(b[1]), Number(b[2]), b[4], tidy(b[5]), tidy(b[3] ?? '')]);
  }
  for (const f of src.matchAll(/(@\w+\s+)?\bfn\s+(\w+)\s*\(((?:[^()]|\([^()]*\))*)\)\s*(?:->\s*([^{]+?))?\s*\{/g)) {
    if (f[1]) out.stage[f[2]] = tidy(f[1]);
    else out.helpers.push([f[2], tidy(f[3]), tidy(f[4] ?? '')]);
  }
  out.names = namesOf(src);
  out.uvAtZero = /struct\s+VsOut\s*\{[^}]*@location\(0\)\s*uv\s*:\s*vec2f/.test(src);
  return out;
}

/** The held lines, as [id, ok, detail]. One function so the planted faults run the same lines. */
function hold(wgsl, wrap) {
  const got = read(wgsl);
  const lines = [];
  const say = (id, misses, okWords) => lines.push([id, misses.length === 0, misses.length ? misses.slice(0, 4).join('; ') + (misses.length > 4 ? `; and ${misses.length - 4} more` : '') : okWords]);

  const byName = new Map(got.uniforms.map((u) => [u[0], u]));
  say('uniforms', frozen.uniforms.flatMap(([name, type, at]) => {
    const g = byName.get(name);
    if (!g) return [`U.${name} is gone`];
    if (g[1] !== type) return [`U.${name} was ${type}, is ${g[1]}`];
    if (g[2] !== at) return [`U.${name} was at byte ${at}, is at ${g[2]}`];
    return [];
  }), `${frozen.uniforms.length} numbers, each with its type and at its byte`);

  lines.push(['size', got.size === CARTRIDGE_UNIFORM_FLOATS * 4, `the struct is ${got.size} bytes by WGSL's rules; the app fills ${CARTRIDGE_UNIFORM_FLOATS * 4}`]);

  const bound = new Map(got.bindings.map((b) => [b[2], b]));
  say('bindings', frozen.bindings.flatMap(([group, binding, name, type, space]) => {
    const g = bound.get(name);
    if (!g) return [`${name} is gone`];
    if (g[0] !== group || g[1] !== binding) return [`${name} was at group ${group} binding ${binding}, is at group ${g[0]} binding ${g[1]}`];
    if (g[3] !== type || g[4] !== space) return [`${name} was ${space}${type}, is ${g[4]}${g[3]}`];
    return [];
  }), `${frozen.bindings.length} bindings, each at its place with its type`);

  const fns = new Map(got.helpers.map((h) => [h[0], h]));
  say('helpers', frozen.helpers.flatMap(([name, takes, gives]) => {
    const g = fns.get(name);
    if (!g) return [`${name}() is gone`];
    if (g[1] !== takes) return [`${name}(${takes}) now takes (${g[1]})`];
    if (g[2] !== gives) return [`${name}() gave ${gives}, gives ${g[2]}`];
    return [];
  }), `${frozen.helpers.length} functions, each with its arguments and its answer`);

  const plain = strip(wrap('fn cartridge(uv: vec2f) -> vec4f { return vec4f(uv, 0.0, 1.0); }'));
  const own = strip(wrap('@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f { return vec4f(uv, 0.0, 1.0); }'));
  const empty = strip(wrap(''));
  const stages = (s) => (s.match(/@fragment\b/g) ?? []).length;
  const entry = [];
  if (stages(plain) !== 1 || !/@fragment\s+fn\s+fs\s*\(\s*@location\(0\)\s*uv\s*:\s*vec2f\s*\)\s*->\s*@location\(0\)\s*vec4f\s*\{\s*return\s+cartridge\(uv\);\s*\}/.test(plain)) entry.push('`fn cartridge(uv: vec2f) -> vec4f` is no longer wrapped in one fragment stage that returns it');
  if (stages(own) !== 1) entry.push(`a cartridge with its own @fragment function ends with ${stages(own)} fragment stages`);
  // However the maker spaced it: a wrapper that looks for one spelling adds a second `fs` to the others.
  for (const [how, gap] of [['on the next line', '\n'], ['after two spaces', '  '], ['after a tab', '\t']]) {
    const n = stages(strip(wrap(`@fragment${gap}fn fs(@location(0) uv: vec2f) -> @location(0) vec4f { return vec4f(uv, 0.0, 1.0); }`)));
    if (n !== 1) entry.push(`an own @fragment with fn fs ${how} ends with ${n} fragment stages`);
  }
  if (stages(empty) !== 1 || !/textureSample\(plateTex,\s*samp,\s*uv\)/.test(empty)) entry.push('a cartridge with no code no longer shows the plate');
  if (got.stage.vs !== '@vertex') entry.push('the vertex stage is no longer `vs`');
  if (!got.uvAtZero) entry.push('the picture\'s uv no longer arrives at @location(0)');
  say('entry', entry, 'fn cartridge(uv) or an own @fragment fs; one fragment stage either way; uv at location 0');

  const known = new Set(frozen.names);
  const bare = got.names.filter((n) => !known.has(n) && !n.startsWith(frozen.fence)).map((n) => `${n} is new and does not start ${frozen.fence}`);
  // And what the wrapper adds around the maker's code: `fs` after the short way, nothing after the long way.
  const SHORT = 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(uv, 0.0, 1.0); }';
  const LONG = '@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f { return vec4f(uv, 0.0, 1.0); }';
  for (const [how, code, ours] of [['the short way', SHORT, ['fs']], ['the long way', LONG, []], ['with no code', '', ['fs']]]) {
    const theirs = new Set(namesOf(code));
    const lead = new Set(got.names);
    const count = new Map();
    for (const n of namesOf(wrap(code))) count.set(n, (count.get(n) ?? 0) + 1);
    for (const [n, c] of count) {
      const expected = (lead.has(n) ? 1 : 0) + (theirs.has(n) ? 1 : 0) + (ours.includes(n) && !theirs.has(n) ? 1 : 0);
      if (c > expected && !n.startsWith(frozen.fence)) bare.push(`wrapped ${how}, the app adds ${n}`);
    }
  }
  say('fence', bare, `every name is one of the ${frozen.names.length} frozen or starts ${frozen.fence}, in the opening lines and around the maker's code`);
  return { lines, got };
}

const { lines, got } = hold(CARTRIDGE_PREAMBLE_WGSL, wrapCartridgeWgsl);
const NAMES = {
  uniforms: 'Every number a cartridge is handed is still there, with its type, at its byte',
  size: 'The layout worked out here comes to the size the app fills',
  bindings: 'Every texture, sampler and buffer is at its place under its name',
  helpers: 'Every helper takes and gives what it did',
  entry: 'A cartridge is written and wrapped the way it was',
  fence: 'Every name added since starts with the fenced prefix',
};
for (const [id, ok, detail] of lines) check(NAMES[id], ok, detail);

// The list itself, and the page. A name in the list that the opening lines do not declare as
// anything is a typing mistake in the list, and would make `fence` let that name through for ever.
{
  const declared = new Set(got.names);
  const stray = frozen.names.filter((n) => !declared.has(n));
  const listed = new Set(frozen.names);
  const unlisted = [...frozen.bindings.map((b) => b[2]), ...frozen.helpers.map((h) => h[0])].filter((n) => !listed.has(n));
  const untold = [...frozen.uniforms.map((u) => `U.${u[0]}`), ...frozen.bindings.map((b) => b[2]).filter((n) => n !== 'U'), ...frozen.helpers.map((h) => h[0])]
    .filter((n) => !new RegExp(`\`${n.replace('.', '\\.')}[\`(]`).test(page));
  // The list is what is held, so it cannot be let drift with the source: its level 1 entries are pinned here, in the
  // order they were written. A later level adds after them and gets its own pin beside this one.
  const f = frozen.format;
  const one = JSON.stringify([frozen.uniforms.slice(0, 23), frozen.bindings.slice(0, 14), frozen.helpers.slice(0, 12), frozen.names.slice(0, 30), frozen.fence,
    f.schema, f.version, f.renderers.slice(0, 4), f.controlTypes.slice(0, 9), f.modSources.slice(0, 7), f.gpuTiers.slice(0, 3), f.atLeast,
    ['level-1-fragment.wgsl', 'level-1-function.wgsl', 'level-1.cartridge.json'].map((k) => frozen.kept[k])]);
  const pin = createHash('sha256').update(one).digest('hex');
  const shape = [...new Set(['FLIP_Y', 'CartridgeUniforms', 'VsOut', 'vs', ...frozen.bindings.map((b) => b[2]), ...frozen.helpers.map((h) => h[0])])];
  const misses = [
    ...(pin === LEVEL_1 ? [] : [`the list's level 1 entries were changed (their hash is ${pin}): level 1 is never edited, only added after`]),
    ...(frozen.names.length === shape.length && shape.every((n) => listed.has(n)) ? [] : ['the list\'s names are not exactly its bindings, its helpers and the four other names the opening lines declare']),
    ...stray.map((n) => `the list names ${n}, which the opening lines do not declare`),
    ...unlisted.map((n) => `${n} is frozen as a binding or helper and missing from the list's names`),
    ...untold.map((n) => `docs/cartridge-reference.md does not name ${n}`),
  ];
  check('The frozen list is sound and the page names all of it', misses.length === 0, misses.length ? misses.slice(0, 5).join('; ') : `${frozen.names.length} names, level ${frozen.level}`);
}

// The kept cartridges. Pinned by hash because the tempting repair, the day one stops compiling, is to the cartridge.
const sha = (text) => createHash('sha256').update(text).digest('hex');
function keptLine(files, list) {
  const misses = [];
  for (const k of files) {
    if (!list.kept[k.file]) misses.push(`${k.file} is in the folder and not pinned in the list`);
    else if (sha(k.text) !== list.kept[k.file]) misses.push(`${k.file} was edited: a kept cartridge is never changed, the app's lines are`);
  }
  for (const f of Object.keys(list.kept)) if (!f.endsWith('.json') && !files.some((k) => k.file === f)) misses.push(`${f} is pinned and gone from the folder`);
  const all = files.map((k) => strip(k.text)).join('\n');
  const uses = (re) => re.test(all);
  for (const [name] of list.uniforms) if (!uses(new RegExp(`\\bU\\.${name}\\b`))) misses.push(`no kept cartridge reads U.${name}`);
  for (const b of list.bindings) if (b[2] !== 'U' && !uses(new RegExp(`\\b${b[2]}\\b`))) misses.push(`no kept cartridge uses ${b[2]}`);
  for (const [name] of list.helpers) if (!uses(new RegExp(`\\b${name}\\s*\\(`))) misses.push(`no kept cartridge calls ${name}()`);
  return misses;
}
{
  const misses = keptLine(kept, frozen);
  check('The kept cartridges are untouched and between them use every listed name', misses.length === 0, misses.length ? misses.slice(0, 4).join('; ') : `${kept.length} shaders, ${frozen.uniforms.length + frozen.bindings.length - 1 + frozen.helpers.length} names`);
  // Controls: an edited kept file, and a listed name no kept file uses, each turn the line red.
  const edited = keptLine(kept.map((k, i) => (i ? k : { ...k, text: `${k.text}\n` })), frozen);
  const unused = keptLine(kept, { ...frozen, helpers: [...frozen.helpers, ['cg_new', 'x:f32', 'f32']] });
  check('An edited kept cartridge and a listed name nobody kept a use of are both seen', edited.some((m) => m.includes('was edited')) && unused.some((m) => m.includes('cg_new')), `${edited.length} and ${unused.length} misses`);
}

// The file. What the Studio writes and the app opens is one format; these are the words in it a maker has typed.
function formatLine(F, f) {
  const misses = [];
  if (F.CARTRIDGE_SCHEMA !== f.schema) misses.push(`the file's name was ${f.schema}, is ${F.CARTRIDGE_SCHEMA}`);
  if (!(F.CARTRIDGE_VERSION >= f.version)) misses.push(`the file's number was ${f.version}, is ${F.CARTRIDGE_VERSION}`);
  for (const [what, was, now] of [['renderer', f.renderers, F.RENDERERS], ['control type', f.controlTypes, F.CONTROL_TYPES], ['sound source', f.modSources, F.MOD_SOURCES], ['tier', f.gpuTiers, F.GPU_TIERS]]) {
    for (const w of was) if (!now?.includes(w)) misses.push(`the ${what} "${w}" is no longer accepted`);
  }
  for (const [k, least] of Object.entries(f.atLeast)) if (!(F[k] >= least)) misses.push(`${k} was ${least}, is ${F[k]}`);
  return misses;
}
/** What the reader does at the ends of what the page says, which the exported numbers alone do not say. */
function endsLine(F, f) {
  const misses = [];
  const A = f.atLeast;
  const base = (over) => ({ schema: f.schema, version: f.version, id: 'ends', name: 'Ends', renderer: 'wgsl', code: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(uv, 0.0, 1.0); }', ...over });
  const open = (what, file) => {
    const r = F.validateCartridge(file);
    if (!r.ok || r.errors.length) { misses.push(`${what} is refused: ${r.errors[0] ?? 'no reason given'}`); return null; }
    return r.cartridge;
  };
  const CODE = { '2d': 'ctx.fillRect(0, 0, 1, 1);', shader: '#version 300 es\nprecision highp float;\nout vec4 o;\nvoid main() { o = vec4(1.0); }', wgsl: base().code, milk: '[preset00]\nfDecay=0.98\n' };
  for (const r of f.renderers) {
    const c = open(`a ${r} cartridge`, base({ renderer: r, code: CODE[r] }));
    if (c && c.renderer !== r) misses.push(`a ${r} cartridge reads as ${c.renderer}`);
  }
  const knob = (i, over) => ({ key: `k${i}`, type: 'knob', min: 0, max: 1, ...over });
  const per = Math.ceil(A.MAX_CONTROLS / A.MAX_PANELS);
  const full = open('a file at every limit', base({
    panels: Array.from({ length: A.MAX_PANELS }, (_, p) => ({ id: `p${p}`, title: `P${p}`, controls: Array.from({ length: Math.min(per, A.MAX_CONTROLS - p * per) }, (_, i) => knob(p * per + i)) })),
    looks: Array.from({ length: A.MAX_LOOKS }, (_, i) => ({ name: `Look ${i}`, values: { k0: i / A.MAX_LOOKS } })),
    code: `${base().code}\n//`.padEnd(A.MAX_CODE_BYTES, 'x'),
  }));
  if (full) {
    const n = full.panels.reduce((a, p) => a + p.controls.length, 0);
    if (full.panels.length !== A.MAX_PANELS || n !== A.MAX_CONTROLS) misses.push(`${A.MAX_PANELS} panels of ${A.MAX_CONTROLS} controls read as ${full.panels.length} of ${n}`);
    if (full.looks.length !== A.MAX_LOOKS) misses.push(`${A.MAX_LOOKS} looks read as ${full.looks.length}`);
    if (full.code.length !== A.MAX_CODE_BYTES) misses.push(`${A.MAX_CODE_BYTES} bytes of code read as ${full.code.length}`);
  }
  const words = open('a file using every word', base({
    panels: [{ id: 'main', title: 'Main', controls: [
      ...f.modSources.filter((m) => m !== 'none').map((m, i) => knob(i, { mod: { source: m, amount: 0.5 } })),
      { key: 'a2345678901234567890123456789012', type: 'slider' },
      { key: 'place', type: 'xy', hasZ: true },
      { key: 'kind', type: 'choice', options: Array.from({ length: 12 }, (_, i) => `o${i}`) },
    ] }],
    presets: [{ name: 'Old word for a look', values: { k0: 0.25 } }],
  }));
  if (words) {
    const cs = words.panels[0]?.controls ?? [];
    const heard = cs.filter((c) => c.mod).map((c) => c.mod.source).join(' ');
    if (heard !== f.modSources.filter((m) => m !== 'none').join(' ')) misses.push(`controls following ${f.modSources.slice(1).join(' ')} read as following "${heard}"`);
    if (!cs.some((c) => c.key.length === 32)) misses.push('a control key of 32 letters is lost');
    if (cs.find((c) => c.key === 'place')?.hasZ !== true) misses.push('an xy control loses its third axis');
    if (cs.find((c) => c.key === 'kind')?.options?.length !== 12) misses.push(`a choice of 12 reads as ${cs.find((c) => c.key === 'kind')?.options?.length}`);
    if (words.looks.length !== 1 || words.looks[0].values.k0 !== 0.25) misses.push('a file that says `presets` opens without its look');
  }
  return misses;
}
function fileLine(F) {
  const text = readFileSync(`${KEPT}/level-1.cartridge.json`, 'utf8');
  const misses = [];
  if (sha(text) !== frozen.kept['level-1.cartridge.json']) misses.push('level-1.cartridge.json was edited');
  const raw = JSON.parse(text);
  const got = F.validateCartridge(raw);
  if (!got.ok || got.errors.length) return [...misses, `it is refused: ${got.errors.slice(0, 2).join(' / ') || 'no reason given'}`];
  if (got.warnings.length) misses.push(`it opens with a complaint: ${got.warnings[0]}`);
  const c = got.cartridge;
  const controls = c.panels.flatMap((p) => p.controls.map((x) => `${x.key}:${x.type}`)).join(' ');
  const WAS = 'depth:knob drift:slider lean:tilt place:xy mirror:toggle burst:button kind:choice tint:color inks:palette';
  if (controls !== WAS) misses.push(`its controls read "${controls}"`);
  const depth = c.panels[0]?.controls[0];
  if (depth?.mod?.source !== 'bass' || depth?.mod?.amount !== 0.5) misses.push(`Depth's sound source reads ${JSON.stringify(depth?.mod)}`);
  if (JSON.stringify(c.looks[0]?.values) !== '{"depth":0.8,"kind":"hard","mirror":true}') misses.push(`its look reads ${JSON.stringify(c.looks[0]?.values)}`);
  if (c.code !== raw.code) misses.push('its code is not what the file holds');
  if (c.renderer !== 'wgsl' || c.id !== raw.id || c.name !== raw.name) misses.push(`it reads as ${c.renderer} "${c.id}" "${c.name}"`);
  return misses;
}
{
  const misses = formatLine(FORMAT, frozen.format);
  check('The file\'s name, its words and its limits are all still accepted', misses.length === 0, misses.length ? misses.slice(0, 4).join('; ') : `${frozen.format.schema} ${frozen.format.version}, ${frozen.format.renderers.length} renderers, ${frozen.format.controlTypes.length} control types, ${Object.keys(frozen.format.atLeast).length} limits`);
  const file = fileLine(FORMAT);
  check('The kept cartridge file opens with no complaint and reads the same', file.length === 0, file.length ? file.slice(0, 3).join('; ') : 'nine controls, one look, its code to the byte');
  const ends = endsLine(FORMAT, frozen.format);
  check('A file at every limit, in every renderer and using every word opens whole', ends.length === 0, ends.length ? ends.slice(0, 4).join('; ') : `${frozen.format.renderers.length} renderers, ${frozen.format.atLeast.MAX_CONTROLS} controls, ${frozen.format.atLeast.MAX_LOOKS} looks, ${frozen.format.atLeast.MAX_CODE_BYTES} bytes, ${frozen.format.modSources.length - 1} sound sources`);
  // Its controls: a reader that quietly takes less than its own numbers say.
  const less = (edit) => endsLine({ ...FORMAT, validateCartridge: (raw) => { const r = FORMAT.validateCartridge(raw); if (r.cartridge) edit(r.cartridge, r); return r; } }, frozen.format);
  const quiet = [
    less((c) => { for (const p of c.panels) p.controls = p.controls.slice(0, 2); }),
    less((c) => { c.looks = []; }),
    less((c) => { for (const p of c.panels) for (const x of p.controls) delete x.mod; }),
    less((c, r) => { if (c.renderer === 'milk') { r.ok = false; r.errors = ['MilkDrop is no longer read']; } }),
    less((c) => { c.code = c.code.slice(0, 1000); }),
  ].map((m) => m.length);
  check('A reader that takes fewer controls, looks, sources, renderers or bytes than the page says is seen', quiet.every((n) => n > 0), `misses ${quiet.join(', ')}`);
  // Controls: a word dropped, a limit lowered, and a validator that forgets a control type, each seen.
  const dropped = formatLine({ ...FORMAT, CONTROL_TYPES: FORMAT.CONTROL_TYPES.filter((t) => t !== 'tilt'), MAX_LOOKS: frozen.format.atLeast.MAX_LOOKS - 1, RENDERERS: ['wgsl'] }, frozen.format);
  const deaf = fileLine({ ...FORMAT, validateCartridge: (raw) => { const r = FORMAT.validateCartridge(raw); r.cartridge.panels[0].controls.pop(); r.cartridge.looks[0].values.depth = 0.5; return r; } });
  const shut = fileLine({ ...FORMAT, validateCartridge: () => ({ ok: false, errors: ['version 2 is too old'], warnings: [], cartridge: null }) });
  const seen = dropped.some((m) => m.includes('"tilt"')) && dropped.some((m) => m.includes('MAX_LOOKS')) && dropped.some((m) => m.includes('"milk"')) && deaf.length === 2 && shut.some((m) => m.includes('too old'));
  check('A word dropped, a limit lowered, a control lost on reading and a file refused are each seen', seen, `${dropped.length}, ${deaf.length} and ${shut.length} misses`);
}

// Planted faults: each is one careless edit of the opening lines, and has to turn its own line red
// and leave the layout control alone unless the layout is what it broke.
{
  const swap = (s, a, b) => s.replace(a, '\u0000').replace(b, a).replace('\u0000', b);
  const faults = [
    ['a number dropped', 'uniforms', (s) => s.replace(/\n\s*lamp: f32,/, '')],
    ['two numbers swapped', 'uniforms', (s) => swap(s, 'bass: f32,', 'mid: f32,')],
    ['a number put in the middle', 'uniforms', (s) => s.replace('bpm: f32,', 'cg_new: f32,\n  bpm: f32,')],
    ['a number\'s type changed', 'uniforms', (s) => s.replace('res: vec2f,', 'res: vec4f,')],
    ['a texture moved to another binding', 'bindings', (s) => s.replace('@binding(7) var prevFrame', '@binding(8) var prevFrame').replace('@binding(8) var audioTex', '@binding(7) var audioTex')],
    ['a buffer made writable', 'bindings', (s) => s.replace('var<storage, read> faradayEta', 'var<storage, read_write> faradayEta')],
    ['a texture renamed', 'bindings', (s) => s.replace('var noiseTex:', 'var grainTex:')],
    ['a helper given another argument', 'helpers', (s) => s.replace('fn screenAdvect(uv: vec2f, vel: vec2f, k: f32)', 'fn screenAdvect(uv: vec2f, vel: vec2f)')],
    ['a helper\'s answer changed', 'helpers', (s) => s.replace('fn sampleNematicQ(uv: vec2f) -> vec4f', 'fn sampleNematicQ(uv: vec2f) -> vec3f')],
    ['a new bare name', 'fence', (s) => `${s}\nfn hue(x: f32) -> f32 { return x; }\n`],
    ['a new bare texture', 'fence', (s) => `${s}\n@group(0) @binding(14) var extraTex: texture_2d<f32>;\n`],
    ['a module variable with no type written', 'fence', (s) => `${s}\nvar<private> seed = 0.5;\n`],
    ['an indented module variable', 'fence', (s) => `${s}\n  var<private> seed: f32 = 0.5;\n`],
    ['a texture with its binding written first', 'fence', (s) => `${s}\n@binding(14) @group(0) var extraTex: texture_2d<f32>;\n`],
    ['a helper the wrapper adds after the maker\'s code', 'fence', (s) => s, (code) => `${wrapCartridgeWgsl(code)}\nfn hue(x: f32) -> f32 { return x; }\n`],
    ['a wrapper that knows one spelling of @fragment', 'entry', (s) => s, (code) => (/@fragment fn fs\(/.test(code) || !code.trim() ? wrapCartridgeWgsl(code) : `${CARTRIDGE_PREAMBLE_WGSL}\n${code}\n@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f { return cartridge(uv); }\n`)],
    ['the wrapper\'s stage renamed', 'entry', (s) => s, (code) => wrapCartridgeWgsl(code).replace('fn fs(', 'fn frag(')],
  ];
  const slipped = [];
  for (const [what, line, edit, wrap] of faults) {
    const text = edit(CARTRIDGE_PREAMBLE_WGSL);
    if (text === CARTRIDGE_PREAMBLE_WGSL && !wrap) { slipped.push(`"${what}" changed nothing: the fault no longer fits the lines it is planted in`); continue; }
    let red;
    try { red = hold(text, wrap ?? wrapCartridgeWgsl).lines.filter((l) => !l[1]).map((l) => l[0]); } catch (e) { red = [`threw: ${e.message}`]; }
    if (!red.includes(line)) slipped.push(`"${what}" left ${line} green (red: ${red.join(', ') || 'none'})`);
  }
  // A fenced name is the one addition that must stay green.
  const fenced = hold(`${CARTRIDGE_PREAMBLE_WGSL}\nfn cg_hue(x: f32) -> f32 { return x; }\n`, wrapCartridgeWgsl).lines.filter((l) => !l[1]).map((l) => l[0]);
  const base = lines.filter((l) => !l[1]).map((l) => l[0]).join();
  if (fenced.join() !== base) slipped.push(`a new function named cg_hue turned ${fenced.join(', ')} red: an addition inside the fence must pass`);
  const after = hold(CARTRIDGE_PREAMBLE_WGSL.replace('p: array<vec4f, 16>,', 'p: array<vec4f, 16>,\n  cg_late: vec4f,'), wrapCartridgeWgsl).lines.filter((l) => !l[1]).map((l) => l[0]);
  if (after.filter((l) => !base.split(',').includes(l)).join() !== 'size') slipped.push(`a number added after the last one turned ${after.join(', ') || 'nothing'} red: only the size control should say the app now fills too little`);
  check(`${faults.length} planted faults each turn their own line red, and the two allowed additions do not`, slipped.length === 0, slipped.join('; '));
}

// `--compile`: the kept cartridges, behind today's opening lines, through the real compiler and into a real pipeline.
// The text lines above say a name is still declared; this says the whole of a cartridge that uses it still builds.
if (COMPILE) {
  const { chromium } = await import('playwright');
  const { launchChromium } = await import('./chromium.mjs');
  const { createServer } = await import('node:http');
  const server = createServer((_, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>cartridge</title>'); }).listen(0);
  const browser = await launchChromium(chromium, {
    args: process.platform === 'darwin' ? [] : ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'],
  });
  try {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${server.address().port}/`);
    const cartridge = JSON.parse(readFileSync(`${KEPT}/level-1.cartridge.json`, 'utf8')).code;
    const fn = kept.find((k) => k.file === 'level-1-function.wgsl').text;
    const jobs = [
      ...kept.map((k) => [k.file, wrapCartridgeWgsl(k.text), true]),
      ['the kept file\'s code', wrapCartridgeWgsl(cartridge), true],
      ['no code at all', wrapCartridgeWgsl(''), true],
      // Controls. The first is the reason for the fence: one namespace, so a maker's `hue` and a later `hue` of ours
      // cannot both stand. Were this to build, the fence would be guarding nothing and the page would be wrong.
      ['control: a maker\'s function under a name the opening lines use', wrapCartridgeWgsl(`fn fluidPx() -> f32 { return 1.0; }\n${fn}`), false],
      ['control: a texture the opening lines no longer declare', wrapCartridgeWgsl(fn).replace('var noiseTex:', 'var grainTex:'), false],
      ['control: a number taken out of the struct', wrapCartridgeWgsl(fn).replace(/\n\s*lamp: f32,/, ''), false],
    ];
    const got = await page.evaluate(async (list) => {
      const adapter = await navigator.gpu?.requestAdapter();
      if (!adapter) return null;
      const device = await adapter.requestDevice();
      const out = [];
      for (const [name, code] of list) {
        device.pushErrorScope('validation');
        const module = device.createShaderModule({ code });
        const info = await module.getCompilationInfo();
        let said = info.messages.filter((m) => m.type === 'error').map((m) => `${m.lineNum}: ${m.message}`);
        try {
          await device.createRenderPipelineAsync({ layout: 'auto', vertex: { module, entryPoint: 'vs', constants: { FLIP_Y: -1 } }, fragment: { module, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] } });
        } catch (e) { if (!said.length) said = [String(e.message ?? e)]; }
        const err = await device.popErrorScope();
        if (err && !said.length) said = [err.message];
        out.push([name, said]);
      }
      return out;
    }, jobs.map(([name, code]) => [name, code]));
    if (!got) check('A WebGPU adapter to compile with', false, 'the browser gave none');
    else {
      for (let i = 0; i < jobs.length; i++) {
        const [name, , builds] = jobs[i];
        const said = got[i][1];
        if (builds) check(`Builds: ${name}`, said.length === 0, said.slice(0, 2).join(' / '));
        else check(`Refused, as it must be: ${name.replace('control: ', '')}`, said.length > 0, said.length ? said[0].slice(0, 110) : 'it built');
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
