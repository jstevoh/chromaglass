#!/usr/bin/env node
/**
 * Passes that remember the last frame, and what a cartridge is really handed (PLAN 34a-30, 34a-32b, 34a-32d).
 *
 *   npm run cartridgepasses                      every line, under half a minute on software WebGPU
 *   npm run cartridgepasses -- --owed=order,…    the lines that wait for the feature print without failing
 *
 * What is missing. A cartridge is one function and can see one thing from before, its own last picture
 * (`prevFrame`), in eight bits a channel where the plate is drawn in eight and always at full size. Anything
 * that has to keep a state of its own (a trail, a field of cells, a slow blur, a simulation) needs a
 * place to keep it that is not the picture. The makers' tools this was compared with all have one.
 *
 * What is built against this. The file lists up to four passes, `"passes": [{ "name": "trail", "size":
 * "half" }]`. Each is a function of that name in the same shader, `fn trail(uv: vec2f) -> vec4f`, drawn
 * into a float texture of its own before the picture is, in the order listed, and read anywhere in the
 * shader as `cg_trail`. A pass listed earlier is read as it was drawn this frame. Itself and those listed
 * later are read as they were at the end of the last frame. The five lines:
 *
 *   order   those two rules, read off a counter: after N frames a pass that adds one to itself stands at
 *           N, one listed before it has seen N - 1 and one listed after it N
 *   float   what a pass writes is kept as it was written: below nought, above one, a thousandth
 *   clear   every pass starts from nothing when a cartridge starts and when the picture changes size, and
 *           the frames the last cartridge drew while this one compiled leave nothing in it
 *   reads   a pass is handed all a cartridge is (the numbers, the dials, the plate, the solver's fields,
 *           `prevFrame`) and its `uv` is the picture's, the same way up, at any size. `U.res` is the
 *           picture's size in every pass
 *   swap    what is playing plays on, its state kept, while the next one compiles and when that one will
 *           not, and one still compiling when a third is asked for never gets its passes into the third
 *
 * and the ones about cost and about the way in:
 *
 *   plan    the sizes, worked out in plain Node (`planCartridgePasses`, src/lib/cartridgePasses.ts): full,
 *           half or quarter, and every pass a step smaller together until all of them fit in one cap
 *   cost    the pass makes the textures the plan says and no others, asks for nothing more once it is
 *           running, has every pass timed under a name of its own (the quality governor cannot see GPU
 *           time nobody timed, and averages two passes of one name), and gives the textures back when a cartridge without passes plays
 *   file    the app's reader takes the list, and refuses a wrong one in a sentence
 *   studio  the Studio's reader keeps the list, so opening and saving a file there does not delete it
 *   wired   the list goes from the file by the shelf and the ask (which crosses to the engine's thread as
 *           JSON) to the frame the pass is handed, and the cartridge played after it does not inherit it
 *   level   a file made for a newer app is refused with a sentence that says so
 *
 * What may not move. Every look that draws through this pass today must go on drawing exactly what it
 * does, so the lines that hold on main are as much the point as the owed ones: a cartridge with no passes
 * is compiled from the same text, character for character, behind one group of the same fifteen places,
 * with the same five textures (six with `prevFrame`) and one render pass.
 *
 * And 34a-32b, because it is the same page that answers it: `npm run cartridgenames` holds that each
 * number a cartridge reads is declared and placed, and not that it carries what it says. Here the pass is
 * handed a different number in every field and a lens reads each one back, bit for bit, through the app's
 * own bind group layout: every number of `U`, all 64 dials, every helper's answer, every texture and
 * sampler, and
 * which way up `uv` runs. What the app puts INTO those fields each frame (src/engine/frame/draw.ts) is
 * not read here: three of them are known to be wrong there and wait for 34a-32c.
 *
 * A number is carried out of the GPU as its own 32 bits, in the four bytes of one pixel, so nothing here
 * is read to the nearest 1/255.
 */
import { existsSync, readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';
import { readCartridgeFile } from '../src/lib/cartridgeFile.ts';
import { validateCartridge } from '../public/cartridges/schema.mjs';

const IDS = ['order', 'float', 'clear', 'reads', 'swap', 'plan', 'cost', 'file', 'studio', 'wired', 'level'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
let passed = 0; let failed = 0; let waiting = 0;
const check = (name, ok, detail = '') => { if (ok) passed += 1; else failed += 1; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`); };
/** `asBefore`: it misses the way it does with nothing built. A half-built feature misses some other way, and that fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) { check(name, ok, detail); return; }
  if (ok) { check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`); return; }
  if (!asBefore) { check(name, false, `${detail}; owed, but this is not the miss it is owed for`); return; }
  waiting += 1; console.log(`  owed ${name} (${detail})`);
};
/** A list of passes as [name, size] pairs, so the order a reader wrote an entry's two keys in is its own. */
const pairs = (list) => (Array.isArray(list) ? list.map((p) => [p?.name, p?.size, Object.keys(p ?? {}).length]) : list);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const KEPT = 'scripts/fixtures/cartridge-kept/level-1.cartridge.json';
const KEPT_FUNCTION = 'scripts/fixtures/cartridge-kept/level-1-function.wgsl';
const KEPT_FRAGMENT = 'scripts/fixtures/cartridge-kept/level-1-fragment.wgsl';
const PLAN_FILE = 'src/lib/cartridgePasses.ts';
const DRAW_FILE = 'src/engine/frame/draw.ts';

// ── The file, in plain Node ─────────────────────────────────────────
console.log('\nthe file');
const kept = JSON.parse(readFileSync(KEPT, 'utf8'));
const open = (input) => { try { return { ...readCartridgeFile(JSON.stringify(input)), error: null }; } catch (e) { return { cartridge: null, warnings: [], error: e instanceof Error ? e.message : String(e) }; } };

// 34a-32d: the file kept from 2027-01-02, by the app's own reader.
{
  const r = open(kept);
  const c = r.cartridge;
  check('the kept file opens, its knob the first dial and its slider the second', !!c && same(c.dials.map((d) => [d.key, d.min, d.max, d.value]), [['depth', 0, 1, 0.5], ['drift', 0, 2, 1]]), r.error ?? c.dials.map((d, i) => `param(${i}) ${d.key}`).join(', '));
  const others = ['lean', 'place', 'mirror', 'burst', 'kind', 'tint', 'inks'];
  const named = others.filter((k) => r.warnings.some((w) => w.includes(`"${k}"`)));
  // Were the app to learn one of these kinds, its dial would have to come after the two a shader already reads
  // as param(0) and param(1), wherever in the file it stands. Here they stand after both, so put one first too.
  check('its other seven controls are each named and take no place', !!c && same(named, others), `${named.length} of 7 named`);
  const first = structuredClone(kept);
  first.panels[0].controls.unshift({ key: 'early', label: 'Early', type: 'toggle', value: true });
  const f = open(first).cartridge;
  check('a control of another kind listed first moves neither dial', !!f && f.dials[0]?.key === 'depth' && f.dials[1]?.key === 'drift', f ? f.dials.map((d) => d.key).join(', ') : 'did not open');
  check('its look holds its value, and the dial it says nothing of rests', !!c && same(c.looks, [{ name: 'First', values: [0.8, 1] }]), c ? JSON.stringify(c.looks) : '');
  check('its colours and its last frame are read', !!c && same(c.palette, kept.palette) && c.usesFeedback === true);
  const long = open({ ...kept, code: `${kept.code}\n//${'x'.repeat(200_000 - kept.code.length - 3)}` });
  check('a file with 200,000 characters of code opens', long.cartridge?.wgsl.length === 200_000, long.error ?? `${long.cartridge.wgsl.length.toLocaleString('en-US')} characters`);
  check('a file with no passes reads as it did, with no word of them', !!c && !('passes' in c) && same(Object.keys(c).sort(), ['description', 'dials', 'id', 'looks', 'name', 'palette', 'usesFeedback', 'wgsl']), c ? Object.keys(c).join(', ') : '');
}

const TRAIL = 'fn trail(uv: vec2f) -> vec4f { return vec4f(0.5); }';
const withPasses = (passes, code = `${TRAIL}\nfn cartridge(uv: vec2f) -> vec4f { return textureSample(cg_trail, samp, uv); }`) => ({ schema: 'chromaglass-cartridge', version: 2, id: 'pass-file', name: 'Pass file', renderer: 'wgsl', panels: [], looks: [], code, passes });
{
  const long = `l${'o'.repeat(21)}_9`;
  const good = open(withPasses([{ name: 'trail', size: 'half' }, { name: 'glow_2', size: 'quarter' }, { name: 'cells' }, { name: long }], `${TRAIL}\nfn glow_2(uv: vec2f) -> vec4f { return vec4f(0.0); }\nfn cells(uv : vec2f) -> vec4f { return vec4f(0.0); }\nfn ${long}(uv: vec2f) -> vec4f { return vec4f(0.0); }\nfn cartridge(uv: vec2f) -> vec4f { return vec4f(1.0); }`));
  const want = [['trail', 'half', 2], ['glow_2', 'quarter', 2], ['cells', 'full', 2], [long, 'full', 2]];
  const read = good.cartridge?.passes;
  const five = ['a1', 'b1', 'c1', 'd1', 'e1'];
  const fns = (names) => `${names.map((n) => `fn ${n}(uv: vec2f) -> vec4f { return vec4f(0.0); }`).join('\n')}\nfn cartridge(uv: vec2f) -> vec4f { return vec4f(1.0); }`;
  const BAD = [
    ['a list that is not one', withPasses({ name: 'trail' })],
    ['an entry that is not a block', withPasses(['trail'])],
    ['five of them', withPasses(five.map((name) => ({ name })), fns(five))],
    ['a name with a space', withPasses([{ name: 'my trail' }], fns(['my trail']))],
    // Each of these has its function in the text, so only the name itself can be what is refused.
    ['a name that is code', withPasses([{ name: 'trail: texture_2d<f32>; fn evil' }], fns(['trail: texture_2d<f32>; fn evil']))],
    ['a name of 25 letters', withPasses([{ name: 'a'.repeat(25) }], fns(['a'.repeat(25)]))],
    ['no name', withPasses([{ size: 'half' }])],
    ['the picture’s own name', withPasses([{ name: 'cartridge' }])],
    ['a name that starts cg_', withPasses([{ name: 'cg_trail' }], fns(['cg_trail']))],
    ['the same name twice', withPasses([{ name: 'trail' }, { name: 'trail' }])],
    ['a size there is not', withPasses([{ name: 'trail', size: 'huge' }])],
    ['a size that is a word every object has', withPasses([{ name: 'trail', size: 'constructor' }])],
    ['a pass the shader has no function for', withPasses([{ name: 'ghost' }])],
  ];
  const opened = BAD.filter(([, f]) => open(f).error === null).map(([n]) => n);
  // A sentence: a capital, a full stop, and not what the JavaScript engine says when it trips.
  const rude = BAD.map(([n, f]) => [n, open(f).error]).filter(([, e]) => e !== null && (!/^[A-Z“"].*\.$/s.test(e) || /undefined|is not a function|Cannot read|\bNaN\b/.test(e)));
  const none = open(withPasses([]));
  const ok = same(pairs(read), want) && opened.length === 0 && rude.length === 0 && !!none.cartridge && !('passes' in none.cartridge);
  owing('file', 'the reader takes the list of passes and refuses a wrong one in a sentence', ok,
    `read ${JSON.stringify(read) ?? 'no passes'}; ${BAD.length - opened.length} of ${BAD.length} wrong lists refused${opened.length && opened.length < BAD.length ? `, not: ${opened.join(', ')}` : ''}${rude.length ? `; not a sentence: ${rude.map(([n, e]) => `${n}: ${e}`).join(' | ')}` : ''}${none.cartridge && 'passes' in none.cartridge ? '; an empty list is carried on as one' : ''}`,
    read === undefined && opened.length === BAD.length);

  const s = validateCartridge(withPasses([{ name: 'trail', size: 'half' }]));
  owing('studio', 'the Studio’s reader keeps the passes of a file it opens', s.ok && same(pairs(s.cartridge?.passes), [['trail', 'half', 2]]), s.ok ? `kept ${JSON.stringify(s.cartridge.passes) ?? 'nothing'}` : s.errors.join(' '), s.ok && s.cartridge.passes === undefined);

  // The app says which level it reads, so the last it opens and the first it refuses are both asked for.
  // At least 2 and not 2: each thing the format learns after the passes (34a-31, 34a-33) raises it by one.
  const own = (await import('../src/lib/cartridgeFile.ts')).CARTRIDGE_LEVEL;
  const newer = open({ ...kept, level: (own ?? 2) + 1 });
  const mine = open({ ...kept, level: own ?? 2 });
  const old = open({ ...kept, level: 1 });
  const odd = open({ ...kept, level: 'new' });
  owing('level', 'a file made for a newer app is refused, and says so', Number.isInteger(own) && own >= 2 && /newer ChromaGlass/.test(newer.error ?? '') && mine.error === null && old.error === null && odd.error !== null && !/newer/.test(odd.error), `the app reads level ${own ?? 'nothing it names'}; the next one up: ${newer.error ?? 'opens'}; its own: ${mine.error ?? 'opens'}; level 1: ${old.error ?? 'opens'}; level "new": ${odd.error ?? 'opens'}`, own === undefined && newer.error === null && old.error === null && odd.error === null);
}

// ── The sizes, in plain Node ────────────────────────────────────────
const planner = existsSync(PLAN_FILE) ? await import('../src/lib/cartridgePasses.ts') : null;
const MIB = 1024 * 1024;
{
  const list = (...sizes) => sizes.map((size, i) => ({ name: `p${i}`, size }));
  const dims = (plan) => plan.map((p) => `${p.width}x${p.height}`).join(' ');
  // Two textures a pass (this frame's and the last's), eight bytes a pixel. 256 MiB holds two full passes on a 4K wall and not four.
  const CASES = [
    ['a full, a half and a quarter', list('full', 'half', 'quarter'), 1920, 1080, '1920x1080 960x540 480x270'],
    ['an odd size rounds up', list('full', 'half', 'quarter'), 161, 25, '161x25 81x13 41x7'],
    ['never less than a pixel', list('quarter'), 2, 1, '1x1'],
    ['four full ones at 1080', list('full', 'full', 'full', 'full'), 1920, 1080, '1920x1080 1920x1080 1920x1080 1920x1080'],
    ['two full ones at 4K', list('full', 'full'), 3840, 2160, '3840x2160 3840x2160'],
    ['four full ones at 4K step down together', list('full', 'full', 'full', 'full'), 3840, 2160, '1920x1080 1920x1080 1920x1080 1920x1080'],
    ['a mixed four at 4K keep their shares', list('full', 'full', 'half', 'quarter'), 3840, 2160, '1920x1080 1920x1080 960x540 480x270'],
    ['four full ones at 8K step down twice', list('full', 'full', 'full', 'full'), 7680, 4320, '1920x1080 1920x1080 1920x1080 1920x1080'],
    ['none', [], 1920, 1080, ''],
  ];
  const wrong = [];
  if (planner) {
    for (const [name, passes, w, h, want] of CASES) {
      let got; try { got = dims(planner.planCartridgePasses(passes, w, h)); } catch (e) { got = String(e); }
      if (got !== want) wrong.push(`${name}: ${got || 'nothing'}, not ${want || 'nothing'}`);
    }
    if (planner.CARTRIDGE_PASS_BYTES_MOST !== 256 * MIB) wrong.push(`CARTRIDGE_PASS_BYTES_MOST is ${planner.CARTRIDGE_PASS_BYTES_MOST}`);
    if (planner.CARTRIDGE_PASSES_MOST !== 4) wrong.push(`CARTRIDGE_PASSES_MOST is ${planner.CARTRIDGE_PASSES_MOST}`);
    const named = planner.planCartridgePasses(list('half'), 64, 64)[0]?.name;
    if (named !== 'p0') wrong.push(`a planned pass is called ${named}`);
  }
  owing('plan', 'each pass has its size, and all of them fit in 256 MiB', !!planner && wrong.length === 0, planner ? wrong.join('; ') || `${CASES.length} cases` : `${PLAN_FILE} is not there yet`, !planner);
}

// ── Drawn ───────────────────────────────────────────────────────────
const W = 160; const H = 24;
/** A number as its own 32 bits, in the four bytes of one pixel. */
const BITS = 'fn bits(v: f32) -> vec4f { let b = bitcast<u32>(v); return vec4f(f32(b & 255u), f32((b >> 8u) & 255u), f32((b >> 16u) & 255u), f32(b >> 24u)) / 255.0; }';
/** A lens whose pixel i, in every row, is the i-th expression's value. */
const readout = (exprs, before = '') => `${BITS}\n${before}\nfn cartridge(uv: vec2f) -> vec4f {\n  let i = u32(uv.x * f32(textureDimensions(plateTex).x));\n  var v = -12345.0;\n  switch i {\n${exprs.map((e, i) => `    case ${i}u: { v = ${e}; }`).join('\n')}\n    default: {}\n  }\n  return bits(v);\n}`;
const floats = (r, count, width = W) => { if (!r.rgba) return []; const b = Buffer.from(r.rgba, 'base64'); return Array.from({ length: count }, (_, i) => b.readFloatLE(i * 4)).slice(0, width); };
const pixels = (r) => Buffer.from(r.rgba, 'base64');
const near = (a, b, by) => Math.abs(a - b) <= by;
const plain = (r) => r.errors.length === 0 && r.drew;
const why = (r) => (!r.compiled?.ok && r.compiled ? `its shader did not compile: ${r.compiled.error.split('\n')[0].slice(0, 110)}` : r.errors.length ? `GPU error: ${r.errors[0].slice(0, 140)}` : r.drew ? '' : 'nothing was drawn');
const BROKEN = 'fn cartridge(uv: vec2f) -> vec4f { return 1; }';
/** The cartridge before this one was on in every frame: those while this one compiled, and three after it would not. */
const playsOn = (r) => r.compiled?.ok === false && r.errors.length === 0 && r.during.frames > 0 && r.during.drew === r.during.frames && r.after.drew === 3 && !!r.rgba;
const playedOn = (r) => r.errors[0]?.slice(0, 140) ?? `on in ${r.during.drew} of ${r.during.frames} frame(s) while the next compiled, and in ${r.after.drew} of ${r.after.frames} after it would not`;
/** With nothing built a shader that reads `cg_…` names something that is not there, and that is the whole miss. */
const unbuilt = (r) => r.compiled?.ok === false && /unresolved value 'cg_/.test(r.compiled.error) && r.errors.length === 0;

const lab = await openLab({ entry: 'scripts/cartridgepasses-entry.ts' });
try {
  const steps = (list) => lab.page.evaluate((s) => window.cartridgePasses.steps(s), list.map((s, i) => ({ revision: i + 1, width: W, height: H, draws: 1, ...s })));

  console.log('\nwhat a cartridge is handed');
  {
    // Every number the pass is given is a different one, each held exactly by a 32-bit float, so a field filled from its neighbour is seen.
    const given = { time: 12.5, frame: 345, bpm: 97.25, beatPhase: 41.75, barPhase: 10.4375, onset: 0.0625, energy: 0.15625, bass: 0.21875, mid: 0.28125, treble: 0.34375, level: 0.40625, hit: 0.46875, physical: 1, gain: 1.53125, speed: 0.59375, lamp: 0.65625, night: 0.71875, mix: 0.78125 };
    const rows = [
      ['U.res.x', W], ['U.res.y', H], ['U.time', given.time], ['U.frame', given.frame], ['U.bpm', given.bpm], ['U.beatPos', given.beatPhase], ['U.barPhase', given.barPhase],
      ['U.onset', given.onset], ['U.energy', given.energy], ['U.bass', given.bass], ['U.mid', given.mid], ['U.treble', given.treble], ['U.level', given.level], ['U.hit', given.hit],
      ['U.gain', given.gain], ['U.speed', given.speed], ['U.lamp', given.lamp], ['U.night', given.night], ['U.mixAmount', given.mix], ['U.flags', 63],
      ...[0, 1, 2].flatMap((c) => ['r', 'g', 'b', 'a'].map((l, i) => [`U.col${c}.${l}`, l === 'a' ? 1 : (c * 3 + i + 1) / 16])),
    ];
    const dials = Array.from({ length: 64 }, (_, i) => [`param(${i}u)`, i + 0.25]);
    const NOISE = 0.71314;
    const helpers = [
      ['fluidUv(vec2f(0.7, 0.3)).x', 0.5 + 0.2 * W / 240], ['fluidUv(vec2f(0.7, 0.3)).y', 0.5 - 0.2 * H / 240], ['fluidUv(vec2f(9.0)).x', 0.998], ['fluidUv(vec2f(-9.0)).y', 0.002], ['fluidPx()', 1 / 240],
      ['screenAdvect(vec2f(0.5), vec2f(0.01, -0.02), 0.5).x', 0.4925], ['screenAdvect(vec2f(0.5), vec2f(0.01, -0.02), 0.5).y', 0.5375], ['screenAdvect(vec2f(0.5), vec2f(9.0), 1.0).x', 0.46],
      ['safe1(U.time)', 12.5], ['safe1(U.frame * 100.0)', 10000], ['safe1(U.frame * 1000.0)', 0], ['safe1(-U.frame * 100.0)', -10000],
      ['safe2(vec2f(U.time, U.frame)).y', 345], ['safe3(vec3f(U.time, U.frame, U.bpm)).z', 97.25], ['safe4(vec4f(U.time, U.frame, U.bpm, U.hit)).w', 0.46875],
      ['sampleFaradayEta(vec2f(0.4))', 0.03125], ['sampleSurfaceH(vec2f(0.4))', 0.0078125], ['sampleOilPhase(vec2f(0.4))', 0.8125],
      ...['x', 'y', 'z', 'w'].map((l, i) => [`sampleNematicQ(vec2f(0.4)).${l}`, [0.1875, -0.3125, 0.4375, -0.5625][i]]),
      ...['x', 'y', 'z', 'w'].map((l, i) => [`textureSampleLevel(fluidVel, samp, vec2f(0.4), 0.0).${l}`, [0.25, -0.5, 0.75, 1.5][i]]),
      ...['x', 'y', 'z', 'w'].map((l, i) => [`textureSampleLevel(fluidDye, samp, vec2f(0.4), 0.0).${l}`, [0.125, 0.375, 0.625, 0.875][i]]),
      ...['x', 'y', 'z', 'w'].map((l, i) => [`textureSampleLevel(fluidField, samp, vec2f(0.4), 0.0).${l}`, [-0.25, 0.5, -0.75, 2][i]]),
      // The noise is made from a fixed seed, and read a whole tile away it is the same noise only if the sampler repeats.
      ['textureSampleLevel(noiseTex, repeatSamp, vec2f(0.3, 0.6), 0.0).r', NOISE], ['textureSampleLevel(noiseTex, repeatSamp, vec2f(1.3, 2.6), 0.0).r', NOISE],
      ['textureSampleLevel(audioTex, samp, vec2f(0.5, 0.25), 0.0).r', 0.2], ['textureSampleLevel(audioTex, samp, vec2f(0.5, 0.75), 0.0).r', 0.8],
    ];
    const COUNT = 'fn cartridge(uv: vec2f) -> vec4f { return textureSampleLevel(prevFrame, samp, uv, 0.0) + vec4f(1.0, 2.0, 0.0, 0.0) / 255.0; }';
    const { results: [numbers, more, plate, uv, , back, blank], afterDispose } = await steps([
      { wgsl: readout([...rows, ...dials].map(([e]) => e)), fields: true, frame: given },
      { wgsl: readout(helpers.map(([e]) => e)), fields: true, frame: given },
      { wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return textureSampleLevel(plateTex, samp, uv, 0.0); }' },
      { wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(uv, 0.0, 1.0); }' },
      // prevFrame is not emptied between cartridges, so the count starts on a black picture.
      { wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(0.0); }', feedback: true },
      { wgsl: COUNT, feedback: true, draws: 5 },
      { wgsl: readout(['U.flags', 'sampleFaradayEta(vec2f(0.4))', 'sampleSurfaceH(vec2f(0.4))', 'sampleOilPhase(vec2f(0.4))', 'sampleNematicQ(vec2f(0.4)).x', 'textureSampleLevel(fluidVel, samp, vec2f(0.4), 0.0).x']) },
    ]);
    const off = (r, table, by) => floats(r, table.length).map((v, i) => [table[i][0], v, table[i][1]]).filter(([, v, want]) => !near(v, want, by));
    const line = (name, r, table, by) => { const o = off(r, table, by); check(name, plain(r) && o.length === 0, why(r) || (o.length ? o.slice(0, 4).map(([e, v, want]) => `${e} is ${v}, not ${want}`).join('; ') : `${table.length} read back`)); };
    line('every number of U carries what it is named for', { ...numbers }, rows, 0);
    {
      const got = floats(numbers, rows.length + 64).slice(rows.length);
      const o = got.map((v, i) => [i, v]).filter(([i, v]) => v !== i + 0.25);
      check('param(i) is the i-th dial, all 64', plain(numbers) && got.length === 64 && o.length === 0, why(numbers) || (o.length ? `param(${o[0][0]}) is ${o[0][1]}` : '64 read back'));
    }
    line('every helper and every field answers with what it was given', more, helpers, 0.0005);
    {
      const b = plain(plate) ? pixels(plate) : null; let wrong = 0;
      if (b) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; if (b[o] !== x || b[o + 1] !== y || b[o + 2] !== 77) wrong += 1; }
      check('the plate read at uv is the plate, the right way up', !!b && wrong === 0, why(plate) || `${wrong} of ${W * H} pixels are from somewhere else`);
      const u = plain(uv) ? pixels(uv) : null;
      const at = (x, y) => [u[(y * W + x) * 4] / 255, u[(y * W + x) * 4 + 1] / 255];
      const ends = u ? [at(0, 0), at(W - 1, H - 1)] : [];
      check('uv runs from the top left to the bottom right', !!u && ends[0].every((v) => v < 0.03) && ends[1].every((v) => v > 0.97), why(uv) || `${ends.map((e) => e.map((v) => v.toFixed(2)).join(', ')).join(' to ')}`);
      const c = plain(back) ? [...pixels(back).subarray(0, 2)] : [];
      check('prevFrame is the picture of the frame before', same(c, [5, 10]), why(back) || `a picture that adds 1 and 2 to itself stands at ${c.join(' and ')} after five frames`);
      const z = floats(blank, 6);
      check('with no solver every field reads nought', plain(blank) && z.every((v) => v === 0), why(blank) || z.join(', '));
    }
    check('the pass gives back every texture when it is taken down', afterDispose === 0, `${afterDispose} left`);
  }
  {
    const { results: [a, b] } = await steps([KEPT_FUNCTION, KEPT_FRAGMENT].map((f) => ({ wgsl: readFileSync(f, 'utf8'), feedback: true, draws: 3, frame: { mix: 0.5 } })));
    const colours = (r) => { if (!plain(r)) return 0; const b = pixels(r); return new Set(Array.from({ length: W * H }, (_, i) => b.readUInt32LE(i * 4))).size; };
    // The plate alone has thousands of colours, so a lens that only copied it would pass on those: most of the picture has to be something else.
    const other = (r) => { if (!plain(r)) return 0; const b = pixels(r); let n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; if (b[o] !== x || b[o + 1] !== y || b[o + 2] !== 77) n += 1; } return n / (W * H); };
    check('the two kept cartridges draw in the app’s own pass', colours(a) > 16 && colours(b) > 16 && other(a) > 0.9 && other(b) > 0.9, why(a) || why(b) || `${colours(a)} and ${colours(b)} different colours in the picture, ${(100 * other(a)).toFixed(0)} and ${(100 * other(b)).toFixed(0)} % of it not the plate`);
  }
  {
    // What a show sees when a cartridge is changed, or when one with a mistake in it is opened: the one that is on stays on.
    const { results: [, bad] } = await steps([{ wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(0.2, 0.4, 0.6, 1.0); }' }, { wgsl: BROKEN }]);
    check('a cartridge plays on while the next compiles, and when that one will not', playsOn(bad) && same([...pixels(bad).subarray(0, 3)], [51, 102, 153]), playedOn(bad));
  }

  console.log('\na cartridge with no passes');
  {
    const ONE = 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(uv, U.time, 1.0); }';
    const BACK = 'fn cartridge(uv: vec2f) -> vec4f { return textureSample(prevFrame, samp, uv) * 0.5 + vec4f(0.25); }';
    // The one with an empty list is a text of its own: a text that has compiled is kept and not compiled again (34a-rev-3), and then there is nothing to hold against today's.
    const EMPTY = 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(uv.yx, U.time, 1.0); }';
    const { results: [one, fed, empty] } = await steps([{ wgsl: ONE, settle: 6 }, { wgsl: BACK, feedback: true, draws: 2, settle: 6 }, { wgsl: EMPTY, passes: [], settle: 6 }]);
    const text = await lab.page.evaluate((l) => l.map((w) => window.cartridgePasses.wrapped(w)), [ONE, BACK, EMPTY]);
    check('is compiled from the text it is compiled from today', same(one.shaders, [text[0]]) && same(fed.shaders, [text[1]]) && same(empty.shaders, [text[2]]), `${one.shaders.length + fed.shaders.length + empty.shaders.length} shader modules for three cartridges`);
    // Fifteen since 34a-22a: the plate's real surface (`cg_plateSurface`) took the place after the fourteenth, and this line, written beside that change, still said fourteen.
    check('sits behind one group of fifteen places', same(empty.pipelineGroups, [1]) && same(empty.groupEntries, [15]), `${empty.pipelineGroups.join(', ')} group(s), ${empty.groupEntries.join(', ')} places`);
    const float = [one, fed, empty].flatMap((r) => r.alive).filter((t) => t.format === 'rgba16float').length;
    check('has five textures, and a sixth only for its last frame', one.alive.length === 5 && fed.alive.length === 6 && float === 0, `${one.alive.length}, ${fed.alive.length}, ${empty.alive.length}; ${float} float ones`);
    check('is one render pass, timed', [one, fed, empty].every((r) => r.renderPasses === 1 && r.timed === 1), [one, fed, empty].map((r) => `${r.timed} of ${r.renderPasses}`).join(', '));
    check('asks the device for nothing once it is running', [one, fed].every((r) => plain(r) && Object.values(r.settled).every((n) => n === 0)), JSON.stringify(one.settled));
  }

  console.log('\nits passes');
  const fn = (name, body) => `fn ${name}(uv: vec2f) -> vec4f { ${body} }`;
  /** Textures still held when a pass was taken down with its passes running; `cost` reads it. */
  let left = 0;
  const at0 = (name) => `textureLoad(cg_${name}, vec2i(0), 0)`;
  {
    // The functions stand in the text in another order than the list's, so the order can only have come from the list.
    const code = readout([`${at0('early')}.x`, `${at0('early')}.y`, `${at0('count')}.x`, `${at0('late')}.x`, `${at0('chain')}.x`], [
      fn('chain', `return vec4f(${at0('late')}.x + 100.0 * ${at0('early')}.x, 0.0, 0.0, 1.0);`),
      fn('count', `return ${at0('count')} + vec4f(1.0);`),
      fn('late', `return ${at0('count')};`),
      fn('early', `return vec4f(${at0('count')}.x, ${at0('chain')}.x, 0.0, 1.0);`),
    ].join('\n'));
    const { results: [r], afterDispose } = await steps([{ wgsl: code, draws: 5, passes: [{ name: 'early', size: 'full' }, { name: 'count', size: 'half' }, { name: 'late', size: 'quarter' }, { name: 'chain', size: 'full' }] }]);
    const got = floats(r, 5);
    left = afterDispose;
    owing('order', 'a pass reads the earlier ones from this frame, itself and the later ones from the last', plain(r) && same(got, [4, 304, 5, 5, 405]), why(r) || `after five frames: before the counter ${got[0]} (4), before the last ${got[1]} (304), the counter ${got[2]} (5), after it ${got[3]} (5), the last ${got[4]} (405)`, unbuilt(r));
  }
  {
    const vals = [3.5, -2.25, 0.0009765625, 1000];
    const { results: [r] } = await steps([{ wgsl: readout(['x', 'y', 'z', 'w'].map((l) => `${at0('store')}.${l}`), fn('store', `return vec4f(${vals.map((v) => v.toFixed(10)).join(', ')});`)), passes: [{ name: 'store', size: 'full' }] }]);
    const got = floats(r, 4);
    owing('float', 'a pass keeps what it was given, below nought and above one', plain(r) && same(got, vals), why(r) || got.join(', '), unbuilt(r));
  }
  {
    const code = readout(['x', 'y', 'z', 'w'].map((l) => `${at0('count')}.${l}`), fn('count', `return ${at0('count')} + vec4f(1.0, 2.0, 3.0, 4.0);`));
    const passes = [{ name: 'count', size: 'half' }];
    const { results: r } = await steps([
      { revision: 1, wgsl: code, passes, draws: 7 },
      { revision: 2, wgsl: code, passes, draws: 2 },
      { revision: 2, wgsl: code, passes, draws: 3, width: 200, height: 40 },
      { revision: 2, wgsl: code, passes, draws: 1 },
      // One pixel less each way, where the half size comes out the same: still a new picture, so still from nothing.
      { revision: 2, wgsl: code, passes, draws: 1, width: W - 1, height: H - 1 },
    ]);
    const got = r.map((x) => floats(x, 4).join(' '));
    owing('clear', 'a pass starts from nothing with a new cartridge and with a new size', r.every(plain) && same(got, ['7 14 21 28', '2 4 6 8', '3 6 9 12', '1 2 3 4', '1 2 3 4']), r.map(why).find(Boolean) || `a counter drawn 7 times, started again and drawn 2, made larger and drawn 3, made smaller and drawn 1, made a pixel smaller and drawn 1 stands at ${got.join(', ')}`, unbuilt(r[0]));
  }
  {
    // Values a half float holds exactly, each read inside a pass and carried out through its texture.
    const sees = [['U.time', 12.5], ['U.res.x', W], ['U.bass', 0.21875], ['param(5u)', 5.25], ['U.col1.g', 5 / 16], ['U.flags', 61], ['sampleOilPhase(vec2f(0.4))', 0.8125], ['textureSampleLevel(fluidVel, samp, vec2f(0.4), 0.0).w', 1.5], ['textureSampleLevel(audioTex, samp, vec2f(0.5, 0.75), 0.0).r', 0.8]];
    const body = `let i = u32(uv.x * ${W}.0); var v = -1.0; switch i { ${sees.map(([e], i) => `case ${i}u: { v = ${e}; }`).join(' ')} default: {} } return vec4f(v, 0.0, 0.0, 1.0);`;
    const code = `${BITS}\n${fn('sees', body)}\nfn cartridge(uv: vec2f) -> vec4f { return bits(textureLoad(cg_sees, vec2i(i32(uv.x * ${W}.0), 0), 0).x); }`;
    // And the place a pass draws is the place the picture reads it, whatever the pass's size: each writes its uv
    // and the plate under it, and the picture is how far off they are from its own, in 1/255 steps of a tenth.
    const place = `${fn('whole', 'return vec4f(uv, textureSampleLevel(plateTex, samp, uv, 0.0).rg);')}\n${fn('small', 'return vec4f(uv, textureSampleLevel(plateTex, samp, uv, 0.0).rg);')}\n`
      + 'fn cartridge(uv: vec2f) -> vec4f { let p = textureSampleLevel(plateTex, samp, uv, 0.0).rg; let a = abs(textureSampleLevel(cg_whole, samp, uv, 0.0) - vec4f(uv, p)); let b = abs(textureSampleLevel(cg_small, samp, uv, 0.0) - vec4f(uv, p)); return vec4f(max(a.x, a.y), max(a.z, a.w), max(b.x, b.y), max(b.z, b.w)) * 10.0; }';
    const S = [{ name: 's', size: 'half' }];
    const { results: [r, p, res, back, own] } = await steps([
      { wgsl: code, passes: [{ name: 'sees', size: 'full' }], fields: true, feedback: true, frame: { time: 12.5, bass: 0.21875 } },
      { wgsl: place, passes: [{ name: 'whole', size: 'full' }, { name: 'small', size: 'half' }] },
      { wgsl: readout([`${at0('s')}.x`, `${at0('s')}.y`], fn('s', 'return vec4f(U.res, 0.0, 1.0);')), passes: S },
      // The picture's blue is what the pass found in its red, so only a pass given the last picture can put anything there.
      { wgsl: `${fn('s', 'return textureLoad(prevFrame, vec2i(0), 0);')}\nfn cartridge(uv: vec2f) -> vec4f { return vec4f(0.2, 0.0, ${at0('s')}.x, 1.0); }`, passes: S, feedback: true, draws: 3 },
      // A cartridge that writes its own entry point may have passes too.
      { wgsl: `${fn('s', 'return vec4f(0.6);')}\n@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f { return vec4f(${at0('s')}.x, 0.0, 0.0, 1.0); }`, passes: S },
    ]);
    const got = floats(r, sees.length);
    const o = got.map((v, i) => [sees[i][0], v, sees[i][1]]).filter(([, v, want]) => !near(v, want, 0.001));
    if (!same(floats(res, 2), [W, H])) o.push(['U.res in a half size pass', floats(res, 2).join(', ') || why(res), `${W}, ${H}`]);
    for (const [name, x, lane, want] of [['prevFrame in a pass', back, 2, 51], ['a pass read by a cartridge with its own entry point', own, 0, 153]]) { const v = plain(x) ? pixels(x)[lane] : why(x); if (v !== want) o.push([name, v, want]); }
    let far = 0;
    if (plain(p)) { const b = pixels(p); for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) for (let c = 0; c < 4; c++) far = Math.max(far, b[(y * W + x) * 4 + c] / 2550); }
    owing('reads', 'a pass is handed all a cartridge is, the same way up', plain(r) && plain(p) && got.length === sees.length && o.length === 0 && far < 0.003, why(r) || why(p) || (o.length ? o.map(([e, v, want]) => `${e} is ${v}, not ${want}`).join('; ') : `${sees.length} read inside a pass; a pass and the picture disagree on a place by at most ${far.toFixed(4)}`), unbuilt(r) && unbuilt(p) && unbuilt(res) && unbuilt(back) && unbuilt(own));
  }
  {
    const code = (k) => readout([`${at0('count')}.x`], fn('count', `return ${at0('count')} + vec4f(${k}.0);`));
    const passes = [{ name: 'count', size: 'half' }];
    const names = ['one', 'two', 'three', 'four'];
    const other = `${names.map((n) => fn(n, `return ${at0(n)} + vec4f(9.0);`)).join('\n')}\nfn cartridge(uv: vec2f) -> vec4f { return ${names.map(at0).join(' + ')}; }`;
    const { results: [on, bad, third] } = await steps([
      { wgsl: code(1), passes, draws: 7 },
      { wgsl: BROKEN },
      { wgsl: other, passes: names.map((name) => ({ name, size: 'quarter' })), hurried: true },
      { wgsl: code(2), passes, draws: 3 },
    ]);
    const stands = floats(bad, 1)[0]; const want = 7 + bad.during.frames + bad.after.frames;
    const last = floats(third, 1)[0];
    owing('swap', 'what plays plays on with its state, and a cartridge passed over leaves nothing behind', plain(on) && playsOn(bad) && stands === want && plain(third) && third.during.drew === third.during.frames && last === 6,
      why(on) || why(third) || `${playedOn(bad)}, its counter at ${stands} (${want}); the one after the cartridge passed over, at ${last} (6)`, unbuilt(on) && unbuilt(third));
  }
  {
    const names = ['one', 'two', 'three', 'four'];
    const lens = (n) => `${n.map((x) => fn(x, `return ${at0(x)} + vec4f(1.0);`)).join('\n')}\nfn cartridge(uv: vec2f) -> vec4f { return ${n.map(at0).join(' + ')}; }`;
    const mixed = [{ name: 'one', size: 'full' }, { name: 'two', size: 'half' }, { name: 'three', size: 'quarter' }];
    const full4 = names.map((name) => ({ name, size: 'full' }));
    const { results: [r, odd, wall, none], afterDispose } = await steps([
      { revision: 1, wgsl: lens(names.slice(0, 3)), passes: mixed, draws: 4, settle: 6 },
      { revision: 1, wgsl: lens(names.slice(0, 3)), passes: mixed, draws: 2, width: 161, height: 25 },
      { revision: 2, wgsl: lens(names), passes: full4, draws: 1, width: 3840, height: 2160, read: false },
      { revision: 3, wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(0.5); }', draws: 3 },
    ]);
    const held = (x) => x.alive.filter((t) => t.format === 'rgba16float').map((t) => `${t.width}x${t.height}`).sort();
    // One or two textures of each size the plan gives, and nothing of any other size. Whether a pass nobody
    // reads late keeps one or two is the builder's to choose.
    const fits = (x, sizes) => { const h = held(x); return new Set(h).size === new Set(sizes).size && [...new Set(sizes)].every((s) => { const n = sizes.filter((q) => q === s).length; const m = h.filter((q) => q === s).length; return m >= n && m <= 2 * n; }); };
    const faults = [];
    for (const [n, x] of [['three passes', r], ['an odd size', odd], ['a 4K wall', wall], ['no passes after them', none]]) if (why(x)) faults.push(`${n}: ${why(x)}`);
    if (!fits(r, ['160x24', '80x12', '40x6'])) faults.push(`at ${W}x${H} it holds ${held(r).join(' ') || 'nothing'}`);
    if (!fits(odd, ['161x25', '81x13', '41x7'])) faults.push(`at 161x25 it holds ${held(odd).join(' ') || 'nothing'}`);
    if (!fits(wall, Array(4).fill('1920x1080'))) faults.push(`four full passes on a 4K wall hold ${held(wall).join(' ') || 'nothing'}`);
    if (held(none).length) faults.push(`a cartridge with no passes still holds ${held(none).join(' ')}`);
    if (Object.values(r.settled).some((n) => n > 0)) faults.push(`six more frames asked for ${JSON.stringify(r.settled)}`);
    if (r.renderPasses !== 4 || r.timed !== 4) faults.push(`${r.timed} of ${r.renderPasses} render passes timed under a name of their own, for three passes and the picture`);
    if (afterDispose || left) faults.push(`${Math.max(afterDispose, left)} textures left when it was taken down`);
    owing('cost', 'passes cost what the plan says, and nothing once they are gone', faults.length === 0, faults.join('; ') || `${held(r).length} float textures for three passes, ${held(wall).length} at 1920x1080 for four on a 4K wall, none after, nothing asked for while running`, unbuilt(r) && unbuilt(wall) && plain(none));
  }
  {
    const { results: [r, after] } = await steps([
      { wgsl: `${fn('trail', 'return vec3f(1.0);')}\nfn cartridge(uv: vec2f) -> vec4f { return textureSample(cg_trail, samp, uv); }`, passes: [{ name: 'trail', size: 'full' }] },
      { wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(1.0); }' },
    ]);
    check('a mistake in a pass is reported, and the next cartridge plays', r.compiled?.ok === false && r.errors.length === 0 && plain(after), why(after) || `${r.compiled?.error.split('\n')[0].slice(0, 90)}`);
  }

  console.log('\nfrom the file to the picture');
  {
    const code = readout([`${at0('trail')}.x`], fn('trail', `return ${at0('trail')} + vec4f(1.0);`));
    const text = JSON.stringify(withPasses([{ name: 'trail', size: 'half' }], code));
    const s = await lab.page.evaluate((t) => window.cartridgePasses.shelf(t), text);
    const { results: [r] } = await steps([{ live: true, wgsl: '', draws: 3 }]);
    await lab.page.evaluate(() => window.cartridgePasses.unshelve());
    const want = [['trail', 'half', 2]];
    const sent = s.asks.find((a) => 'play' in a)?.play;
    const got = floats(r, 1)[0];
    // The frame itself (draw.ts) needs the whole app to run, which the cloud's software GPU cannot do with a
    // cartridge in it (scripts/cartridge-live.mjs says why), so its two branches are read as text: the live
    // cartridge's passes are handed over, and a lens of the app's own is handed none.
    const frame = readFileSync(DRAW_FILE, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    const handed = [...frame.matchAll(/CARTRIDGE_FRAME\.passes\s*=\s*([^;]+);/g)].map((m) => m[1].trim());
    const inFrame = handed.some((h) => /^cs\.passes\b/.test(h)) && handed.some((h) => !/\bcs\.passes\b/.test(h));
    const gone = s.afterPlain === null || same(s.afterPlain, []);
    const ok = !s.error && same(pairs(sent?.passes), want) && same(pairs(s.passes), want) && gone && plain(r) && got === 3 && inFrame;
    owing('wired', 'a file’s passes reach the frame, and the next cartridge does not inherit them', ok,
      s.error ?? `the ask carries ${JSON.stringify(sent?.passes) ?? 'none'}, the frame’s state ${JSON.stringify(s.passes)}, after a cartridge with none ${JSON.stringify(s.afterPlain)}; draw.ts hands over ${handed.join(' and ') || 'none'}; drawn from it, the counter stands at ${got ?? 'nothing'} after three frames (3)`,
      !s.error && sent && sent.passes === undefined && s.passes === null && handed.length === 0 && unbuilt(r));
  }
} finally {
  await lab.close();
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
