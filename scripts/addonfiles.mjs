/**
 * The add-on files `npm run addonpanel` opens (PLAN 61c-2), and what the app
 * has to say of each: the Node half of that check. Its shape is written out
 * for makers in docs/addons.md, "The file".
 *
 * Kept apart from the browser half because `npm run addontry` (61c-3, 61c-4)
 * opens the starters through the same reader, and because a file is where a
 * stranger's work first touches the app: these are the ones a person will
 * really hand it, half of them wrong, and none may end in a blank row or in
 * the browser's own words for what went wrong.
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LOCKED_FILE } from './linkscript.mjs';

/** The app's own code, as Node can run it. `text` is what a module of ours would export. */
export async function fromApp(name, text) {
  const outfile = `node_modules/.cache/${name}.mjs`;
  mkdirSync('node_modules/.cache', { recursive: true });
  await build({ stdin: { contents: text, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', logLevel: 'warning', outfile });
  return import(pathToFileURL(resolve(outfile)).href);
}

/** Says where its dial stands twice a second: slower than the guard's four, so that a refusal here is never for speed. */
const SAYS = (dial, setting) => [
  'let last = -1e9;',
  'function tick(feed) {',
  '  if (feed.t - last < 500) return;',
  '  last = feed.t;',
  `  send({ type: 'dial', dials: { ${setting}: dials.${dial} } });`,
  '}',
];
const made = (id, more = {}) => ({ id, by: 'The Dye Works', version: '1.0', ...more });

/** What every test starts from. `more` replaces what it names, and an `undefined` takes it out. */
export const swirl = (more = {}) => ({
  format: 'chromaglass-addon', version: 1,
  name: 'Slow swirl',
  description: 'Turns the swirl to where its dial stands.',
  dials: [
    { key: 'amount', name: 'How fast', min: 2, max: 20, value: 8 },
    { key: 'grip', name: 'How thick', min: 0, max: 1, value: 0.3, step: 0.01 },
  ],
  script: ['let last = -1e9;', 'function tick(feed) {', '  if (feed.t - last < 500) return;', '  last = feed.t;', "  send({ type: 'dial', dials: { spinRpm: dials.amount, oilTension: dials.grip } });", '}'],
  made: made('dye-works.slow-swirl', { about: 'Made for a slow night.', terms: 'Play it anywhere. Do not sell it.' }),
  ...more,
});
/** One that moves a dial no other here does. */
export const mover = (id, name, setting, at, range = [0, 1]) => swirl({
  name, description: `Holds ${setting}.`, dials: [{ key: 'level', name: 'Level', min: range[0], max: range[1], value: at }], script: SAYS('level', setting), made: made(id),
});
export const scripted = (id, name, script) => swirl({ name, description: 'One script.', dials: [], script, made: made(id) });
/** Its first throw of the dice, on the plate's own dial. */
export const DICE = "let thrown = 0; function tick() { if (!thrown) { thrown = 2 + 18 * Math.random(); send({ type: 'dial', dials: { spinRpm: thrown } }); } }";
/** Goes on asking for one dial, and between whiles moves another and reads a third, each with an id as a maker's would have. */
export const ASKS = [
  'let last = -1e9, n = 0;',
  'function tick(feed) {',
  '  if (feed.t - last < 300) return;',
  '  last = feed.t; n++;',
  "  if (n % 3 === 0) send({ type: 'dial', dials: { spinRpm: 8 }, id: n });",
  "  else if (n % 3 === 1) send({ type: 'dial', dials: { oilTension: n % 2 ? 0.4 : 0.6 }, id: n });",
  "  else send({ type: 'read', dials: ['advection'], id: n });",
  '}',
];
export const text = (v) => (typeof v === 'string' ? v : JSON.stringify(v, null, 2));

/** Never in a sentence for a performer: what a program says to a programmer. */
const NOT_WORDS = /undefined|\[object|Unexpected|TypeError|SyntaxError|NaN|null|JSON at|is not a function|Cannot read/;
const dial = (more) => ({ ...swirl().dials[0], ...more });
const escaped = (s) => [...s].map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`).join(' ');
const dials = (n) => Array.from({ length: n }, (_, i) => dial({ key: `d${i + 1}`, name: `Dial ${i + 1}` }));

/** What is refused, and a word its sentence has to carry so that it is about this and not only a refusal. */
export const REFUSED = [
  ['text that is not JSON', 'function tick() {}', /JSON|read/i],
  ['half a file', text(swirl()).slice(0, 200), /JSON|read/i],
  ['an empty file', '', /JSON|read|empty/i],
  ['a look', { format: 'chromaglass-preset', version: 1, name: 'A look', settings: {} }, /add-on/i],
  ['a list', [swirl()], /add-on/i],
  // Every sentence here says "add-on", so the look above is refused for its missing parts by a reader that never asks what the file is. These two are whole but for that.
  ['a whole one that calls itself a look', swirl({ format: 'chromaglass-preset' }), /not a ChromaGlass add-on/i],
  ['a whole one that does not say what it is', swirl({ format: undefined }), /not a ChromaGlass add-on/i],
  ['one whose version is a word', swirl({ version: '1' }), /version/i],
  ['one with no `made` block', swirl({ made: undefined }), /made|who/i],
  ['one whose `made` block is a line of text', swirl({ made: 'The Dye Works' }), /made|who/i],
  ['one with no id', swirl({ made: made(undefined) }), /\bid\b/i],
  ['one whose id has a space and capitals', swirl({ made: made('Dye Works') }), /\bid\b/i],
  ['one whose id is 81 letters', swirl({ made: made('a'.repeat(81)) }), /\bid\b/i],
  ['one that does not say who made it', swirl({ made: made('dye-works.x', { by: undefined }) }), /\bby\b|who/i],
  // Letters nobody can see: a zero-width space, a joiner, the Hangul filler (a letter, to Unicode) and the braille cell with no dots.
  ...['\u200b', '\u200d\u2060', '\u3164', '\u2800'].map((s) => [`one signed with ${escaped(s)} alone`, swirl({ made: made('dye-works.x', { by: s }) }), /\bby\b|who/i]),
  ['one whose name cannot be seen', swirl({ name: '\u200b\u3164' }), /name/i],
  ['one with no name', swirl({ name: undefined }), /name/i],
  ['one whose name is only spaces', swirl({ name: '   ' }), /name/i],
  ['one with no script', swirl({ script: undefined }), /script/i],
  ['one with an empty script', swirl({ script: '  \n ' }), /script/i],
  ['one whose script is a list with a number in it', swirl({ script: ['function tick() {}', 4] }), /script/i],
  ['one whose script is 200,001 letters', swirl({ script: `function tick() {}${' '.repeat(200_001 - 18)}` }), /script/i],
  ['nine dials', swirl({ dials: dials(9) }), /eight|\b8\b/i],
  ['dials that are not a list', swirl({ dials: { amount: 3 } }), /dials/i],
  ['a dial whose ends are the wrong way round', swirl({ dials: [dial({ min: 20, max: 2 })] }), /amount|How fast|dial 1/i],
  ['a dial whose ends are the same', swirl({ dials: [dial({ min: 5, max: 5 })] }), /amount|How fast|dial 1/i],
  ['a dial whose ends are further apart than any number', swirl({ dials: [dial({ min: -1.7e308, max: 1.7e308 })] }), /amount|How fast|dial 1/i],
  ['a dial whose bottom is a word', swirl({ dials: [dial({ min: '2' })] }), /amount|How fast|dial 1/i],
  ['a dial with no top', swirl({ dials: [dial({ max: undefined })] }), /amount|How fast|dial 1/i],
  ['a dial whose top is a word', swirl({ dials: [dial({ max: '20' })] }), /amount|How fast|dial 1/i],
  ['a dial with no key', swirl({ dials: [dial({ key: undefined })] }), /key|dial 1/i],
  ['a dial whose key is two words', swirl({ dials: [dial({ key: 'how fast' })] }), /key|dial 1/i],
  ['a dial whose key starts with a capital', swirl({ dials: [dial({ key: 'Amount' })] }), /key|dial 1/i],
  ['a dial whose key is 33 letters', swirl({ dials: [dial({ key: 'k'.repeat(33) })] }), /key|dial 1/i],
  ['a dial whose key is __proto__', text(swirl({ dials: [dial({ key: '__proto__' })] })), /key|dial 1/i],
  ['two dials with one key', swirl({ dials: [dial(), dial()] }), /amount|How fast|two|twice|same/i],
];

const LOCKS = [
  ['a lock at the top', (v) => ({ ...swirl(), lock: v })],
  ['a lock beside who made it', (v) => swirl({ made: made('dye-works.slow-swirl', { lock: v }) })],
];

export function fileRows(read) {
  const tried = (v) => { try { return { got: read(text(v)) }; } catch (e) { return { threw: e instanceof Error ? e.message : String(e), plain: e instanceof Error && e.constructor === Error }; } };
  const rows = [];
  const row = (name, ok, detail) => rows.push([name, ok, detail]);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /** A row about one file that has to open. */
  const opens = (name, v, right) => { const r = tried(v); const said = r.got && right(r.got.addon, r.got.warnings ?? []); row(name, said === true, r.got ? (said === true ? 'as written' : `${said}`) : `refused: ${r.threw}`); };

  const want = swirl();
  opens('a good one opens, with nothing to warn of', want, (a, w) => {
    const off = [['name', want.name], ['description', want.description], ['script', want.script.join('\n')]].filter(([k, v]) => a[k] !== v).map(([k]) => `${k} is ${JSON.stringify(a[k])}`);
    for (const d of want.dials) { const g = a.dials?.find((x) => x.key === d.key); for (const k of Object.keys(d)) if (g?.[k] !== d[k]) off.push(`${d.key}'s ${k} is ${g?.[k]}`); }
    for (const [k, v] of Object.entries(want.made)) if (a.made?.[k] !== v) off.push(`made.${k} is ${a.made?.[k]}`);
    if (!same(a.dials?.map((d) => d.key), want.dials.map((d) => d.key))) off.push('its dials are in another order');
    if (w.length) off.push(`it warns: ${w[0]}`);
    return off.length ? off[0] : true;
  });
  opens('its script may be one text as well as a list of lines', swirl({ script: want.script.join('\n') }), (a) => a.script === want.script.join('\n') || 'not the same script');
  opens('it may have eight dials', swirl({ dials: dials(8) }), (a) => a.dials.length === 8 || `${a.dials.length} dials`);
  opens('or none', swirl({ dials: undefined }), (a) => same(a.dials, []) || `dials: ${JSON.stringify(a.dials)}`);
  opens('a script of 200,000 letters is not too long', swirl({ script: `function tick() {}${' '.repeat(200_000 - 18)}` }), (a) => a.script.length >= 18 || 'no script');
  opens('an id may be 80 letters, with dots and dashes', swirl({ made: made(`a.b-${'c'.repeat(76)}`) }), (a) => a.made.id.length === 80 || a.made.id);

  // What the page says may be left out, left out; and the same fields holding what they should not.
  opens('a dial with no name goes by its key', swirl({ dials: [dial({ name: undefined })] }), (a) => a.dials[0].name === 'amount' || `it is called ${JSON.stringify(a.dials[0].name)}`);
  opens('so does one whose name cannot be seen', swirl({ dials: [dial({ name: '\u200b' })] }), (a) => a.dials[0].name === 'amount' || `it is called ${JSON.stringify(a.dials[0].name)}`);
  opens('a joiner inside a name is kept, for the emoji and the languages that need it', swirl({ name: 'Night \u{1F469}\u200d\u{1F3A8}', made: made('dye-works.join', { by: '\u0645\u06cc\u200c\u062e' }) }), (a) => (a.name === 'Night \u{1F469}\u200d\u{1F3A8}' && a.made.by === '\u0645\u06cc\u200c\u062e') || JSON.stringify([a.name, a.made.by]));
  opens('one written for a newer ChromaGlass opens, and that is said', swirl({ version: 2 }), (a, w) => w.some((l) => /version/i.test(l)) || 'nothing is said');
  opens('one that does not say where it starts, starts at its bottom', swirl({ dials: [dial({ value: undefined })] }), (a, w) => (a.dials[0].value === 2 && !w.length) || `it starts at ${a.dials[0].value}${w.length ? `, and warns: ${w[0]}` : ''}`);
  opens('so does one that says it in a word, and that is said', swirl({ dials: [dial({ value: 'half' })] }), (a, w) => (a.dials[0].value === 2 && w.some((l) => /amount|How fast/.test(l))) || `it starts at ${a.dials[0].value}, and ${w[0] ?? 'nothing is said'}`);
  for (const step of [-1, 0, 'fine']) opens(`a step of ${JSON.stringify(step)} is no step`, swirl({ dials: [dial({ step })] }), (a) => a.dials[0].step === undefined || `its step is ${JSON.stringify(a.dials[0].step)}`);
  for (const [what, description] of [['with no description opens', undefined], ['whose description is not text opens without it', { a: 1 }]]) opens(`one ${what}`, swirl({ description }), (a) => a.description === '' || `its description is ${JSON.stringify(a.description)}`);

  const wrong = [];
  for (const [what, v, about] of REFUSED) {
    const r = tried(v);
    const fault = r.got ? 'opened' : !r.plain ? `threw something of the browser's own: ${r.threw}` : NOT_WORDS.test(r.threw) ? `a program's words: ${r.threw}` : r.threw.length > 240 ? `${r.threw.length} letters` : !/^\S.*[.!?]$/s.test(r.threw) ? `not a sentence: ${r.threw}` : !about.test(r.threw) ? `about something else: ${r.threw}` : null;
    if (fault) wrong.push(`${what}: ${fault}`);
  }
  row('each broken one is refused in a sentence about what is wrong with it', !wrong.length, wrong.length ? `${REFUSED.length - wrong.length} of ${REFUSED.length}; ${wrong.slice(0, 3).join('; ')}` : `${REFUSED.length} of ${REFUSED.length}`);

  const locks = LOCKS.flatMap(([what, f]) => [null, false, {}, 'x'].map((v) => [`${what}, ${JSON.stringify(v)}`, tried(f(v))])), through = locks.filter(([, r]) => !r.threw?.includes(LOCKED_FILE));
  // A lock and a fault: which is said matters, because "it has no name" sends its maker looking in a file they cannot read.
  const both = tried({ format: 'chromaglass-addon', version: 1, lock: 1 }).threw ?? 'it opened';
  row('a locked one is refused whole, and said to be locked before anything else', !through.length && both.includes(LOCKED_FILE), through.length ? `${through[0][0]}: ${through[0][1].threw ?? 'it opened'}` : both.includes(LOCKED_FILE) ? `${locks.length} of ${locks.length}` : `locked and nameless: ${both}`);

  const long = 'x'.repeat(9000);
  opens('what is only too long is cut, and an over-long version or maker left out', swirl({ name: long, description: long, dials: [dial({ name: long })], made: made('dye-works.long', { by: long, about: long, terms: long, version: '1'.repeat(21), maker: 'm'.repeat(501) }) }), (a) => {
    const is = { name: a.name.length, description: a.description.length, dial: a.dials[0].name.length, by: a.made.by.length, about: a.made.about.length, terms: a.made.terms.length, version: a.made.version?.length ?? 0, maker: a.made.maker?.length ?? 0 };
    return same(is, { name: 80, description: 400, dial: 40, by: 80, about: 400, terms: 4000, version: 0, maker: 0 }) || JSON.stringify(is);
  });
  opens('its `made` block keeps the six things the page lists, as text, and nothing else', swirl({ made: made('dye-works.more', { maker: 'm'.repeat(500), price: 5, about: { a: 1 }, colour: 'red' }) }), (a) => same(Object.keys(a.made).filter((k) => a.made[k] !== undefined).sort(), ['by', 'id', 'maker', 'version']) || Object.keys(a.made).join(', '));
  opens('a dial that starts outside its ends starts at the nearer, and that is said', swirl({ dials: [dial({ value: 50 }), dial({ key: 'low', value: -3 })] }), (a, w) => (a.dials[0].value === 20 && a.dials[1].value === 2 && w.some((s) => /amount|How fast/.test(s)) && w.some((s) => /\blow\b/.test(s))) || `starts at ${a.dials.map((d) => d.value).join(' and ')}, warns ${JSON.stringify(w)}`);
  opens('letters nobody typed are taken out of its words', swirl({ name: 'Slow\u202e swirl\u0007', made: made('dye-works.odd', { by: 'The\nDye Works\u2066' }) }), (a) => (a.name === 'Slow swirl' && !/[\n\u2066]/.test(a.made.by)) || JSON.stringify([a.name, a.made.by]));
  return rows;
}
