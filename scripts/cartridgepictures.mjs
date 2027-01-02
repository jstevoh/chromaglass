#!/usr/bin/env node
/**
 * A performer's own picture or video in a cartridge (PLAN 34a-33).
 *
 *   npm run cartridgepictures                     every line, about half a minute on software WebGPU
 *   npm run cartridgepictures -- --owed=file,…    the lines that wait for the feature print without failing
 *
 * What is missing. A cartridge draws with the plate, the music and its dials, and with nothing of the
 * performer's: no poster, no photograph, no film. The makers' tools this was compared with all hand a
 * shader one.
 *
 * What is built against this. The file asks for one or two places by name, `"pictures": [{ "name":
 * "Poster" }]`, and carries no picture itself. The performer picks a file for each place on the cartridge's
 * row, on the desk or on the phone. The shader reads them by three functions, the first listed being 0:
 *
 *   cg_picture(i, uv)   the colour of picture i at uv, the picture's own top left at (0, 0), its colour
 *                       already multiplied by its alpha, and nothing at all (four noughts) outside 0 to 1, in
 *                       a place nobody has picked for, and for a place the file did not ask for
 *   cg_picked(i)        1 when there is a picture in it, else 0
 *   cg_shape(i)         how wide it is for its height, 1 when there is none
 *
 * They are functions and not bare textures so that what stands behind them can change, and so that a shader
 * that reads past the edge gets nothing instead of a smear of the last row. The lines:
 *
 *   file     the app's reader takes the list and refuses a wrong one in a sentence, and takes nothing else
 *            from an entry: an address written into a file is never read, so a file cannot fetch anything
 *   studio   the Studio's reader keeps the list, so opening and saving a file there does not delete it, and
 *            saves no list the app will not open
 *   docs     the page for makers says what the three functions and the key are
 *   reads    a picture's pixels come back as they were, the right way up, by both carriages
 *   empty    a place with nothing in it reads as nothing, and says so
 *   cost     a video's frame is one upload and nothing else, a still one costs nothing once it is up, and a
 *            picture taken away or replaced by one of another size is let go of
 *   late     what plays keeps its picture while the next one compiles and when that one will not, and no
 *            cartridge is given the picture of the one before it
 *   sixteen  four passes and two pictures in one cartridge compile: a shader may read sixteen textures, and
 *            that is all of them
 *   pick     a picked file is turned as the camera meant, never made larger, no longer than 2048 on its long
 *            side, and one that cannot be drawn is refused in a sentence while the picture before it stays
 *   film     a video plays muted, in its place and round again, at 1280 at most, holds one frame at a time,
 *            and stops with its cartridge whichever way that goes, or when it is taken off or picked over
 *   carried  the pick goes wherever the plate is drawn (this page, a worker, the Mac app), nothing of it is
 *            kept or sent, and a slow one never lands in another cartridge
 *   wired    the engine's end of that, and the frame
 *   panel    the row on the desk and on the phone: a button for each place, the file's name, a way to take it off
 *
 * What may not move. Every look that draws through this pass today goes on drawing exactly what it does, so
 * the lines that hold on main pin that a cartridge that asks for no picture is compiled from the same text,
 * behind one group, and costs nothing more.
 *
 * What is not read here. Whether a real phone hands the picker a photograph in a form its browser can decode,
 * and how a film keeps time on a real GPU: both need the device.
 */
import { readFileSync } from 'node:fs';
import { openLab } from './lab.mjs';
import { readCartridgeFile } from '../src/lib/cartridgeFile.ts';
import { validateCartridge } from '../public/cartridges/schema.mjs';

const IDS = ['file', 'studio', 'docs', 'reads', 'empty', 'cost', 'late', 'sixteen', 'pick', 'film', 'carried', 'wired', 'panel'];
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
/** Each line below is a list of [what, what it is, what it should be], and passes when nothing in the list is off. */
const off = (list) => list.filter(([, got, want]) => (typeof want === 'function' ? !want(got) : JSON.stringify(got) !== JSON.stringify(want))).map(([what, got]) => `${what}: ${typeof got === 'string' ? got : JSON.stringify(got)}`);
const said = (list, good) => { const o = off(list); return o.length ? o.slice(0, 5).join('; ') + (o.length > 5 ? `; and ${o.length - 5} more` : '') : good; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** A sentence: a capital (or the picked file's own name, which starts as it starts), a full stop, and not what the JavaScript engine or the browser says when it trips. */
const sentence = (e) => typeof e === 'string' && /^(?:[A-Z“"]|[\w-]+\.\w+ ).*\.$/s.test(e) && !/undefined|is not a function|Cannot read|\bNaN\b|Error\b|source image/.test(e);
const code = (file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

// ── The file, in plain Node ─────────────────────────────────────────
console.log('\nthe file');
const open = (input) => { try { return { ...readCartridgeFile(JSON.stringify(input)), error: null }; } catch (e) { return { cartridge: null, warnings: [], error: e instanceof Error ? e.message : String(e) }; } };
const PLAIN = 'fn cartridge(uv: vec2f) -> vec4f { return vec4f(1.0); }';
const file = (more = {}) => ({ schema: 'chromaglass-cartridge', version: 2, id: 'picture-file', name: 'Picture file', renderer: 'wgsl', panels: [], looks: [], code: PLAIN, ...more });
{
  const c = open(file()).cartridge;
  check('a file with no pictures reads as it did, with no word of them', !!c && !('pictures' in c), c ? Object.keys(c).join(', ') : 'did not open');

  const two = open(file({ pictures: [{ name: 'Poster' }, { name: 'A film, behind', src: 'https://example.com/a.png', url: 'x', data: 'data:image/png;base64,AAAA' }] }));
  const long = open(file({ pictures: [{ name: 'p'.repeat(90) }] })).cartridge?.pictures;
  const none = open(file({ pictures: [] }));
  const pass = (name) => file({ pictures: [{ name: 'Poster' }], passes: [{ name, size: 'half' }], code: `fn ${name}(uv: vec2f) -> vec4f { return vec4f(0.0); }\n${PLAIN}` });
  const BAD = [
    ['a list that is not one', file({ pictures: { name: 'Poster' } })],
    ['a number of them', file({ pictures: 2 })],
    ['an entry that is not a block', file({ pictures: ['Poster'] })],
    ['an entry that is nothing', file({ pictures: [null] })],
    ['three of them', file({ pictures: [{ name: 'a' }, { name: 'b' }, { name: 'c' }] })],
    ['no name', file({ pictures: [{}] })],
    ['a name that is a number', file({ pictures: [{ name: 7 }] })],
    ['a name that is only spaces', file({ pictures: [{ name: '   ' }] })],
    ['the same name twice', file({ pictures: [{ name: 'Poster' }, { name: 'Poster' }] })],
    // cg_picture, cg_picked and cg_shape are the app's, so with a picture asked for no pass may make a cg_ name that is one of them.
    ...['picture', 'picked', 'shape', 'picture_0', 'picture_1'].map((n) => [`a pass called ${n}`, pass(n)]),
  ];
  const opened = BAD.filter(([, f]) => open(f).error === null).map(([n]) => n);
  const list = [
    ['the list', two.cartridge?.pictures ?? two.error ?? 'not read', [{ name: 'Poster' }, { name: 'A film, behind' }]],
    ['a name of 90 letters', long?.[0]?.name?.length ?? 'not read', (n) => n > 0 && n <= 40],
    ['an empty list', none.error ?? ('pictures' in none.cartridge ? 'carried on as one' : 'none'), 'none'],
    ['opened', opened, []],
    ['not a sentence', BAD.map(([n, f]) => [n, open(f).error]).filter(([, e]) => e !== null && !sentence(e)), []],
  ];
  owing('file', 'the reader takes the list of pictures, its names and nothing else, and refuses a wrong one', off(list).length === 0, said(list, `${BAD.length} wrong lists refused`), two.error === null && two.cartridge.pictures === undefined && opened.length === BAD.length);

  // What the Studio saves the app must open, so of a wrong list it says so or saves one that is right.
  const kept = validateCartridge(file({ pictures: [{ name: 'Poster', src: 'https://example.com/a.png', url: 'x', data: 'y' }] }));
  const saved = BAD.map(([n, f]) => [n, validateCartridge(f)]).filter(([, v]) => v.ok && open(v.cartridge).error !== null).map(([n]) => n);
  const studio = [['its errors', kept.errors, []], ['kept', kept.cartridge?.pictures ?? 'nothing', [{ name: 'Poster' }]], ['saved though the app will not open it', saved, []]];
  owing('studio', 'the Studio’s reader keeps the pictures of a file it opens, and saves none the app refuses', off(studio).length === 0, said(studio, `${BAD.length} wrong lists refused there too`), kept.ok && kept.cartridge.pictures === undefined);

  const page = readFileSync('docs/cartridge-reference.md', 'utf8');
  const words = ['cg_picture(', 'cg_picked(', 'cg_shape(', '"pictures"'];
  const missing = words.filter((w) => !page.includes(w));
  owing('docs', 'the page for makers names the three functions and the key', missing.length === 0, missing.length ? `not there: ${missing.join(' ')}` : words.join(' '), missing.length === words.length);
}

// ── Drawn ───────────────────────────────────────────────────────────
const W = 160; const H = 24;
const pixels = (r) => Buffer.from(r.rgba, 'base64');
const at = (r, x, y = 12) => (r.rgba ? [...pixels(r).subarray((y * W + x) * 4, (y * W + x) * 4 + 4)] : []);
const plain = (r) => r.errors.length === 0 && r.drew;
const why = (r) => (!r.compiled?.ok && r.compiled ? `its shader did not compile: ${r.compiled.error.split('\n')[0].slice(0, 110)}` : r.errors.length ? `GPU error: ${r.errors[0].slice(0, 140)}` : r.drew ? '' : 'nothing was drawn');
const BROKEN = 'fn cartridge(uv: vec2f) -> vec4f { return 1; }';
/** With nothing built a shader that names a picture names something that is not there, and that is the whole miss. */
const unbuilt = (r) => r.compiled?.ok === false && /unresolved (value|call target) 'cg_/.test(r.compiled.error) && r.errors.length === 0;
const flat = (r, g, b, a = 255, width = 20, height = 10, kind = 'bitmap') => ({ kind, width, height, paint: [r, g, b, a] });
const RED = flat(255, 0, 0); const BLUE = flat(0, 0, 255);
const DRAW = 'fn cartridge(uv: vec2f) -> vec4f { return cg_picture(0u, uv); }';
/** What the two other functions say of both places and of one past them: picked as 0 or 255, shape in fifths of 255. */
const TELL = 'fn cartridge(uv: vec2f) -> vec4f { let i = min(u32(uv.x * 4.0), 2u) + select(0u, 7u, uv.x > 0.75); return vec4f(cg_picked(i), cg_shape(i) / 5.0, 0.0, 1.0); }';
const told = (r) => [0, 1, 2, 3].map((q) => at(r, q * 40 + 20).slice(0, 2));

const lab = await openLab({ entry: 'scripts/cartridgepictures-entry.ts' });
const call = (name, ...args) => lab.page.evaluate(([n, a]) => window.cartridgePictures[n](...a), [name, args]);
try {
  const steps = (list) => call('steps', list.map((s, i) => ({ revision: i + 1, draws: 1, ...s })));

  console.log('\na cartridge with no pictures');
  {
    // A text each: one that has compiled is kept and not compiled again (34a-rev-3), and then there is nothing to hold against today's.
    const TEXTS = ['uv', 'uv.yx', 'uv.xx'].map((v) => `fn cartridge(uv: vec2f) -> vec4f { return vec4f(${v}, U.time, 1.0); }`);
    const { results: r, afterDispose } = await steps([undefined, null, []].map((pictures, i) => ({ wgsl: TEXTS[i], pictures, settle: 6 })));
    const texts = await Promise.all(TEXTS.map((t) => call('wrapped', t)));
    check('is compiled from the text it is compiled from today', r.every((x, i) => plain(x) && same(x.shaders, [texts[i]])), r.map(why).find(Boolean) || `${r.flatMap((x) => x.shaders).length} shader modules for three`);
    check('sits behind one group and has the same five textures', r.every((x) => same(x.pipelineGroups, [1]) && x.textures === 5 && x.held.length === 0), `${r.map((x) => x.pipelineGroups.join()).join(', ')} group(s), ${r.map((x) => x.textures).join(', ')} textures`);
    check('asks the device for nothing once it is running, and gives all of it back', r.every((x) => Object.values(x.settled).every((n) => n === 0)) && afterDispose === 0, `${JSON.stringify(r[0].settled)}, ${afterDispose} left`);
  }

  console.log('\nits pictures');
  {
    const place = (kind) => ({ kind, width: W, height: H, paint: 'place' });
    const half = (kind) => flat(200, 100, 50, 128, 20, 10, kind);
    // Read inside an `if` on uv, where a plain textureSample is not allowed: a maker who asks only for part of the screen writes this first.
    const SIDES = 'fn cartridge(uv: vec2f) -> vec4f { if (uv.x < 0.5) { return cg_picture(0u, uv); } if (uv.y < 0.5) { return cg_picture(1u, uv); } return cg_picture(2u, uv) + cg_picture(9u, uv); }';
    const FAR = 'fn cartridge(uv: vec2f) -> vec4f { return cg_picture(0u, uv * 2.0 - 0.5); }';
    const { results: [map, text, ends, alpha, alphaText, sides, far, one] } = await steps([
      { wgsl: DRAW, pictures: [place('bitmap')] },
      { wgsl: DRAW, pictures: [place('pixels')] },
      { wgsl: DRAW, pictures: [{ kind: 'bitmap', width: 2, height: 1, paint: 'ends' }] },
      { wgsl: DRAW, pictures: [half('bitmap')] },
      { wgsl: DRAW, pictures: [half('pixels')] },
      { wgsl: SIDES, pictures: [RED, BLUE] },
      { wgsl: FAR, pictures: [RED] },
      { wgsl: 'fn cartridge(uv: vec2f) -> vec4f { return cg_picture(1u, uv); }', pictures: [RED] },
    ]);
    const all = [map, text, ends, alpha, alphaText, sides, far, one];
    const wrong = (r) => { if (!r.rgba) return -1; const b = pixels(r); let n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; if (b[o] !== x || b[o + 1] !== 255 - y || b[o + 2] !== 200 || b[o + 3] !== 255) n += 1; } return n; };
    const near = (want) => (got) => got.length === 4 && got.every((v, i) => Math.abs(v - want[i]) <= 1);
    const list = [
      ['GPU', all.map(why).find(Boolean) || '', ''],
      ['pixels not as they were, by bitmap', wrong(map), 0], ['by pixels', wrong(text), 0],
      ['two pixels stretched, the left end', at(ends, 0), [0, 0, 0, 255]], ['the right end', at(ends, W - 1), [255, 255, 255, 255]], ['their middle, which is a blend', at(ends, 79)[0], (v) => v > 110 && v < 145],
      ['a half clear colour, by bitmap', at(alpha, 80), near([100, 50, 25, 128])], ['by pixels', at(alphaText, 80), near([100, 50, 25, 128])],
      ['the first place', at(sides, 20), [255, 0, 0, 255]], ['the second', at(sides, 120, 4), [0, 0, 255, 255]], ['places past the second', at(sides, 120, 20), [0, 0, 0, 0]],
      ['inside the picture', at(far, 80), [255, 0, 0, 255]], ['off its left', at(far, 20), [0, 0, 0, 0]], ['off its right', at(far, 140), [0, 0, 0, 0]], ['off its top', at(far, 80, 2), [0, 0, 0, 0]], ['off its foot', at(far, 80, 21), [0, 0, 0, 0]],
      ['the second of a cartridge that asks for one', at(one, 80), [0, 0, 0, 0]],
    ];
    owing('reads', 'a picture is read as it is, the right way up, and is nothing outside itself', off(list).length === 0, said(list, `${W * H} pixels exact by both carriages`), all.every(unbuilt));
  }
  {
    const wide = flat(9, 9, 9, 255, 300, 100); const tall = flat(9, 9, 9, 255, 100, 300);
    const { results: [none, both, second, read, was, taken] } = await steps([
      { wgsl: TELL, pictures: [null] },
      { wgsl: TELL, pictures: [wide, tall] },
      { wgsl: TELL, pictures: [null, wide] },
      { wgsl: DRAW, pictures: [null, wide] },
      { revision: 5, wgsl: TELL, pictures: [wide, tall] },
      { revision: 5, wgsl: TELL, pictures: [null, null] },
    ]);
    const list = [
      ['GPU', [none, both, second, read, was, taken].map(why).find(Boolean) || '', ''],
      ['nothing picked', told(none), [[0, 51], [0, 51], [0, 51], [0, 51]]],
      ['300 by 100 and 100 by 300', told(both), [[255, 153], [255, 17], [0, 51], [0, 51]]],
      ['only the second', told(second), [[0, 51], [255, 153], [0, 51], [0, 51]]],
      ['both', told(was), [[255, 153], [255, 17], [0, 51], [0, 51]]], ['both taken off', told(taken), [[0, 51], [0, 51], [0, 51], [0, 51]]],
      ['the colour of an empty place', at(read, 80), [0, 0, 0, 0]],
    ];
    owing('empty', 'a place says whether it has a picture and what shape it is, and an empty one reads as nothing', off(list).length === 0, said(list, 'picked and shape read for two places and two past them'), [none, both, second, read, was].every(unbuilt));
  }
  {
    const { results: [film, still, resized, away, back, two, none, again, look], afterDispose } = await steps([
      { revision: 1, wgsl: DRAW, pictures: [flat(100, 100, 100, 255, 64, 48)], settle: 6, video: true },
      { revision: 1, wgsl: DRAW, pictures: [flat(10, 200, 10, 255, 64, 48)], settle: 6 },
      { revision: 1, wgsl: DRAW, pictures: [flat(200, 10, 10, 255, 32, 48)] },
      { revision: 1, wgsl: DRAW, pictures: [null] },
      { revision: 1, wgsl: DRAW, pictures: [flat(20, 30, 40, 255, 32, 48)] },
      { revision: 2, wgsl: DRAW, pictures: [RED, BLUE] },
      { revision: 3, wgsl: PLAIN, draws: 2, settle: 2 },
      { revision: 4, wgsl: DRAW, pictures: [RED] },
      { revision: 5, wgsl: '', ownLook: true },
    ]);
    const nothing = { textures: 0, views: 0, groups: 0, buffers: 0, layouts: 0, modules: 0, pipelines: 0 };
    const list = [
      ['GPU', [film, still, resized, away, back, two, none, again, look].map(why).find(Boolean) || '', ''],
      ['six frames of a video', film.settled, { ...nothing, uploads: 6 }], ['the last of them', at(film, 80), [95, 95, 95, 255]], ['held for it', film.held, ['64x48']],
      ['six frames over a still picture', still.settled, { ...nothing, uploads: 0 }], ['it', at(still, 80), [10, 200, 10, 255]], ['its bitmap open for a pass made later', still.open, true],
      ['held after one of another size', resized.held, ['32x48']], ['it', at(resized, 80), [200, 10, 10, 255]],
      ['held after it is taken off', away.held, []], ['what is read then', at(away, 80), [0, 0, 0, 0]],
      ['picked again', at(back, 80), [20, 30, 40, 255]],
      ['held for two', two.held, ['20x10', '20x10']], ['held by the next cartridge, which has none', none.held, []], ['its textures', none.textures, 5], ['held when a look of the app’s own takes over', look.held, []], ['left when it is taken down', afterDispose, 0],
    ];
    owing('cost', 'a video’s frame is one upload and no more, and a picture is let go of when it goes', off(list).length === 0, said(list, 'six frames, six uploads, nothing made'), [film, two].every(unbuilt) && plain(none));
  }
  {
    const { results: [red, bad, after, clean, plainOne] } = await steps([
      { wgsl: DRAW, pictures: [RED] },
      { wgsl: BROKEN, pictures: [BLUE] },
      { wgsl: DRAW, pictures: [BLUE] },
      { wgsl: `${DRAW} // passed over`, pictures: [flat(0, 255, 0)], hurried: true },
      // The same text as the one before the one passed over, and nothing picked: whatever is read here was left behind by another.
      { wgsl: DRAW, pictures: [null], draws: 3 },
      { wgsl: PLAIN },
    ]);
    const list = [
      ['GPU', [red, after, clean, plainOne].map(why).find(Boolean) || '', ''],
      ['the next one’s shader', bad.compiled?.ok, false], ['errors while it failed', bad.errors, []],
      ['frames the one before was on in after that', bad.after, { frames: 3, drew: 3 }], ['its picture then', at(bad, 80), [255, 0, 0, 255]],
      ['the one after', at(after, 80), [0, 0, 255, 255]], ['one with nothing picked', at(clean, 80), [0, 0, 0, 0]],
      ['held at the end', plainOne.held, []], ['its groups', plainOne.pipelineGroups, [1]],
    ];
    owing('late', 'what plays keeps its own picture, and none is handed on to the next', off(list).length === 0, said(list, 'red stays red while the next fails'), [red, after, clean].every(unbuilt) && plain(plainOne));
  }
  {
    const names = ['one', 'two', 'three', 'four'];
    const wgsl = `${names.map((n, i) => `fn ${n}(uv: vec2f) -> vec4f { return cg_picture(${i & 1}u, uv); }`).join('\n')}\nfn cartridge(uv: vec2f) -> vec4f { let a = textureSampleLevel(cg_one, samp, uv, 0.0); let b = textureSampleLevel(cg_four, samp, uv, 0.0); return vec4f(a.r, textureSampleLevel(cg_two, samp, uv, 0.0).b * textureSampleLevel(cg_three, samp, uv, 0.0).r * cg_picture(1u, uv).b, b.b, 1.0); }`;
    const { results: [r] } = await steps([{ wgsl, pictures: [RED, BLUE], passes: names.map((name) => ({ name, size: 'half' })), draws: 2 }]);
    const list = [['GPU', why(r), ''], ['the picture', at(r, 80), [255, 255, 255, 255]]];
    owing('sixteen', 'four passes and two pictures in one cartridge, each pass reading a picture', off(list).length === 0, said(list, 'compiled and drawn'), unbuilt(r));
  }

  console.log('\na file picked');
  const asks = (id, names, more = {}) => JSON.stringify(file({ id, name: `Asks ${id}`, pictures: names.length ? names.map((name) => ({ name })) : undefined, ...more }));
  const TWO = asks('asks-two', ['Poster', 'Behind']); const ONE = asks('asks-one', ['Banner']); const NONE = asks('asks-none', []);
  await call('clip', readFileSync('scripts/fixtures/video/cartridge-clip.webm').toString('base64'));
  const there = await call('there');
  const absent = !there.pick && !there.carry;
  const gone = `${there.pick ? '' : 'pickCartridgePicture (src/app/cartridgeShelf.ts) '}${there.pick || there.carry ? '' : 'and '}${there.carry ? '' : 'carryCartridgePictures (src/lib/cartridgeBridge.ts) '}not there yet`;
  if (!there.pick) owing('pick', 'a picked file is turned, held to size, or refused in a sentence', false, gone, absent);
  else {
    const list = [];
    const good = async (which, size, ends, name) => {
      // The short side is a rounding, and either way of rounding it is right.
      const fits = (got) => got?.[1] === null && typeof got[0] === 'string' && got[0].split('x').every((v, i) => Math.abs(v - size.split('x')[i]) <= (v < 2048 && size.includes('2048') ? 1 : 0));
      const r = await call('pick', TWO, 'asks-two', [which].flat());
      list.push([`${which}: size`, r.slots, fits], [`${which}: its row`, r.row, { name: 'Poster', file: name, words: null }], [`${which}: threw`, r.threw, null], [`${which}: bitmaps left open`, r.left, 0]);
      if (ends) list.push([`${which}: its ends`, r.ends, ends]);
    };
    await good('poster', '300x100', 'left red, right blue', 'my poster.png');
    await good('small', '64x32', 'left red, right blue', 'small.png');
    await good('wide', '2048x683', 'left red, right blue', 'wide.png');
    await good('tall', '512x2048', null, 'tall.png');
    await good('turned', '32x64', 'top red, bottom blue', 'phone.jpg');
    await good('turnedBig', '1024x2048', 'top red, bottom blue', 'phone.jpg');
    await good(['text', 'small'], '64x32', null, 'small.png');
    for (const bad of ['svg', 'text', 'badclip', 'empty']) {
      const r = await call('pick', TWO, 'asks-two', [bad]);
      const kept = await call('pick', TWO, 'asks-two', ['poster', bad]);
      list.push([`${bad}: drawn`, r.slots, [null, null]], [`${bad}: its name on the row`, r.row?.file, null], [`${bad}: its words`, r.row?.words, sentence], [`${bad}: threw`, r.threw, null],
        [`${bad} after a good one`, kept.slots, ['300x100', null]], [`${bad} after a good one: the row`, [kept.row?.file, sentence(kept.row?.words)], ['my poster.png', true]], [`${bad}: bitmaps left open`, r.left + kept.left, 0]);
      if (bad === 'svg') list.push(['svg: what to do instead', r.row?.words, (w) => /PNG/.test(w ?? '')]);
    }
    owing('pick', 'a picked file is turned, held to size, or refused in a sentence', off(list).length === 0, said(list, '7 good ones, 4 refused'), false);
  }
  if (!there.pick) owing('film', 'a video plays round again without its sound, a frame at a time, and stops with its cartridge', false, gone, absent);
  else {
    const r = await call('film', TWO, 'asks-two', ONE, 'asks-one');
    const list = [
      ['its size', r.size, '1280x640'], ['its row', r.row, { name: 'Poster', file: 'clip.webm', words: null }], ['new frames in two seconds', r.more, (n) => n >= 8],
      ['bitmaps open at once', r.most, (n) => n <= 3], ['how it plays', r.how, { muted: true, loop: true, played: true, inline: true }],
      ['frames made after it is stopped', r.madeAfter, 0], ['bitmaps left open', r.left, 0],
      ['played again', r.again, '1280x640'], ['a film in each place goes on', r.both, [true, true]], ['taken off', r.off, [null, null]], ['a still picked over it', r.over, ['64x32', null]],
      ...Object.entries(r.ways).map(([w, n]) => [`films still running, ${w}`, n, 0]),
      ['files whose address was not given back', r.addresses, 0], ['bitmaps left open at last', r.leftAtLast, 0],
    ];
    owing('film', 'a video plays round again without its sound, a frame at a time, and stops with its cartridge', off(list).length === 0, said(list, `${r.more} frames in two seconds, ${r.most} held at once`), false);
  }
  {
    const r = await call('carried', TWO, 'asks-two', ONE, 'asks-one', NONE, 'asks-none');
    const mac = r.mac?.[0] ?? []; const [mw, mh] = (mac[1] ?? '0x0').split('x').map(Number);
    const none = { file: null, words: null };
    const list = [
      ['the ask', r.asked, 2], ['its rows', r.rows, [{ name: 'Poster', ...none }, { name: 'Behind', ...none }]], ['the rows of one that asks for none', r.noneRow, []],
      ['picked before it plays', r.picked, [{ name: 'Poster', ...none }, { name: 'Behind', file: 'my poster.png', words: null }]], ['bitmaps held before it plays', r.heldBefore, 0],
      ['playing', r.playing, [null, '300x100']], ['an engine that opens late hears', r.late, [[1, '300x100', 'bitmap']]], ['one bitmap given to two', r.shared, false], ['three engines at once', r.pair, { open: true, each: 2, own: true }], ['two picked at once', r.raced, ['64x32', 'small.png']],
      ['it hears a pick', r.next, [[0, '64x32', 'bitmap']]], ['it hears one taken off', r.cleared, [[0, null, '']]], ['the row then', r.clearedRow, { name: 'Poster', ...none }],
      ['the Mac app hears', [r.mac?.length, mac[0], mac[2]], [1, 1, 'pixels']], ['the size of it', mac[1] ?? 'nothing', () => mw > 1000 && mw * mh <= 1024 * 1024 && Math.abs(mw / mh - 3) < 0.05], ['its bytes', mac[3], mw * mh * 4],
      ['a video sent to the Mac app', r.macVideo, []], ['what is there instead', r.macLast, [1, null]], ['what its row says of that', r.macRow?.words, sentence],
      ['back on this page', r.back, [null, '300x100']], ['taken off', r.off, [null, null]], ['its number raised', r.raised, true], ['its bitmap closed', r.offClosed, true],
      ['bitmaps held once it is stopped', r.stopped, 0], ['a slow one, after another cartridge started', r.crossed, [null]], ['a cartridge with none', r.afterNone, null], ['the first one again', r.again, ['64x32', '300x100']],
      ['bitmaps left open', r.left, 0], ['kept in the browser', r.kept, 'nothing new'], ['sent', r.sent, []],
    ];
    owing('carried', 'a pick goes wherever the plate is drawn, to its own cartridge only, and is kept and sent nowhere', off(list).length === 0, r.asked === null && absent ? 'a file’s ask has no pictures in it' : said(list, `${list.length} things held`), absent && r.asked === null && r.rows === null);
  }
  {
    const r = await call('arrives');
    const draw = code('src/engine/frame/draw.ts');
    const handed = [...draw.matchAll(/CARTRIDGE_FRAME\.pictures\s*=\s*([^;]+);/g)].map((m) => ({ at: m.index, what: m[1].trim() }));
    const worker = code('src/components/plateWorker.ts');
    // The live cartridge's own branch, where its text is handed over, and the other one, where a built-in look's is.
    const live = draw.indexOf('CARTRIDGE_FRAME.wgsl = cs.wgsl'); const own = draw.indexOf('CARTRIDGE_FRAME.wgsl = builtIn.wgsl'); const turn = draw.lastIndexOf('} else {', own);
    const wants = live > 0 && live < turn && turn < own;
    const both = handed.length === 1 && /^wantLiveCartridge \? cs\.pictures : (null|undefined)$/.test(handed[0].what);
    const each = handed.length === 2 && handed[0].what === 'cs.pictures' && handed[0].at < turn && /^(null|undefined)$/.test(handed[1].what) && handed[1].at > turn;
    const [page, mac] = [await call('posts', TWO, 'asks-two', false), await call('posts', TWO, 'asks-two', true)];
    const list = [
      ['a bitmap', r.bitmap, ['30x20', null]], ['pixels', r.pixels, ['30x20', '12x20']], ['one taken off', r.gone, [null, '12x20']], ['a place there is not', r.elsewhere, [null, '12x20']],
      ['poured onto the plate instead', r.poured, 0], ['bitmaps let go of', r.closed, true],
      // The frame needs the whole app and the cloud's software GPU cannot run it with a cartridge in it (scripts/cartridge-live.mjs says why), so its two branches are read as text.
      ['draw.ts’s two branches', wants, true], ['draw.ts hands over', both || each ? '' : handed.map((h) => h.what), ''],
      // sendCartridgePictures(post, mac) in src/components/plateWorkerPictures.ts: its own function so that it can be run here with a post of our own.
      ['posted to a worker', page && [page.still, page.off, page.first], [[['picture', 'cartridge', 1, 'bitmap', true, 1]], [['picture', 'cartridge', 1, null, false, 0]], [['picture', 'cartridge', 0, 'bitmap', true, 1]]]],
      ['posted to the Mac app', mac && [mac.still, mac.off, mac.first], [[['picture', 'cartridge', 1, 'pixels', false, 0]], [['picture', 'cartridge', 1, null, false, 0]], [['picture', 'cartridge', 0, 'pixels', false, 0]]]],
      ['posted after the worker is gone', [page?.after, mac?.after], [0, 0]],
      ['plateWorker.ts starts it and ends it', (() => { const name = /const (\w+) = sendCartridgePictures\(\s*post,/.exec(worker)?.[1]; return !!name && worker.includes(`${name}()`); })(), true],
    ];
    owing('wired', 'a picture sent to the engine’s thread reaches its frame and is never poured', off(list).length === 0, said(list, 'a bitmap, pixels, one taken off and a stray'), r.bitmap === null && r.pixels === null && handed.length === 0 && page === null && mac === null && wants);
  }

  console.log('\non the desk and on the phone');
  {
    lab.page.setDefaultTimeout(5000);
    await call('show', asks('asks-two', ['Poster', 'Behind']));
    await lab.page.waitForSelector('#phone [data-cartridge="asks-two"]', { state: 'attached' });
    const block = (at, i) => lab.page.locator(`#${at} [data-cartridge="asks-two"] [data-picture="${i}"]`);
    const places = await lab.page.locator('[data-picture]').count();
    const list = [['places on the two rows', places, 4]];
    if (places === 4) {
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
      const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>');
      const shows = async (at, i, want, yes = true) => { for (let t = 0; t < 40; t++) { if ((await block(at, i).innerText()).includes(want) === yes) return true; await lab.page.waitForTimeout(25); } return false; };
      // What is not there to be pressed is a miss with its name, and not the end of the run.
      try {
        for (const [i, at] of ['desk', 'phone'].entries()) {
          const b = block(at, i); const name = ['Poster', 'Behind'][i];
          list.push([`${at}: its name`, await b.innerText(), (t) => t.includes(name)], [`${at}: the file input takes`, await b.locator('input[type=file]').getAttribute('accept'), (a) => /image/.test(a ?? '') && /video/.test(a ?? '')],
            [`${at}: a way to take off what is not there`, await b.locator('[data-clear]').count(), 0]);
          // Pressed as a finger presses it, and the file given to the sheet that opens.
          const sheet = lab.page.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null);
          await b.locator('button:not([data-clear]), label').first().evaluate((e) => e.click());
          const opened = await sheet;
          list.push([`${at}: pressing it opens the file sheet`, !!opened, true]);
          const mine = { name: `mine-${at}.png`, mimeType: 'image/png', buffer: png };
          await (opened ? opened.setFiles(mine) : b.locator('input[type=file]').setInputFiles(mine));
          list.push([`${at}: names what was picked`, await shows(at, i, `mine-${at}.png`), true]);
          // A browser says nothing when the file picked is the one the input still holds, so picked again after it is taken off it would do nothing.
          list.push([`${at}: what the input still holds`, await b.locator('input[type=file]').evaluate((e) => e.value), '']);
          const buttons = await b.locator('button, label').evaluateAll((l) => l.map((e) => [e.getAttribute('aria-label') ?? e.textContent, e.className, 'clear' in e.dataset]));
          list.push([`${at}: buttons that do not say which place`, buttons.filter(([t]) => !t.includes(name)), []], [`${at}: a button to pick and one to take off`, buttons.map((x) => x[2]), [false, true]]);
          if (at === 'phone') list.push(['phone: buttons smaller than a finger', buttons.filter(([, c]) => !/\bmin-h-(1[1-9]|[2-9]\d|\[(4[4-9]|[5-9]\d)px\])/.test(c)), []]);
          const ids = await lab.page.locator(`#${at} [data-cartridge="asks-two"] [data-testid]`).evaluateAll((l) => l.map((e) => e.dataset.testid));
          list.push([`${at}: a test id used twice in one row`, ids.filter((t, k) => ids.indexOf(t) !== k), []]);
          await b.locator('input[type=file]').setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: svg });
          list.push([`${at}: says why one was refused`, await shows(at, i, 'PNG'), true]);
          await b.locator('[data-clear]').first().evaluate((e) => e.click());
          list.push([`${at}: taken off`, await shows(at, i, `mine-${at}.png`, false) && await b.locator('[data-clear]').count() === 0, true], [`${at}: the words of the refused one gone with it`, await shows(at, i, 'PNG', false), true]);
        }
      } catch (e) { list.push(['pressing them', e.message.split('\n')[0].slice(0, 160), '']); }
      list.push(['a place on a cartridge that asks for none', await lab.page.locator('[data-cartridge]:not([data-cartridge="asks-two"]) [data-picture]').count(), 0]);
    }
    owing('panel', 'each place has its button, its file’s name and a way off, on the desk and on the phone', off(list).length === 0, said(list, `${list.length} things held`), places === 0);
  }
} finally {
  await lab.close();
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
