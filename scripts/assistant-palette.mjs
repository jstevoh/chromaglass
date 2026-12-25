/**
 * A picture's colours as the palette, from the owner's assistant (PLAN 43d-3):
 * its lines in `npm run assistant`. Its own file because
 * `scripts/assistant.mjs` is over the 100 KB `npm run sizes` stops growing;
 * scripts/assistant-desk.mjs calls it, since the palette is part of the hand.
 *
 * Reading a file off the owner's disk is the part that can go wrong, so most
 * of this is what must not happen. Through the real MCP server and relay:
 *  - in Play the hand works and a file for its palette does not (Full only),
 *    and nothing reaches the display;
 *  - in Full a picture or a film from the media folders reaches the display
 *    as the show server's one-off address, its name and its kind, never the
 *    path;
 *  - a palette and a file together, a drawing (.svg), a file outside the
 *    folders, a link that leads out of them, anything in a Photos library and
 *    a web address are each refused in their own words, with nothing sent.
 * On the guard itself, a `paletteUrl` typed into the message: the MCP server
 * never sends one, but whoever holds the key could.
 * On the page's own modules (app/deskNow.ts, lib/picturePalette.ts):
 *  - "From picture" is a palette only once a picture has been read;
 *  - an address that is not the show server's never reaches the reader;
 *  - a file that will not open leaves the tool, the Amount and the layer as
 *    they were, since half a change is worse than a refusal;
 *  - the kind that came with the address decides film or picture, because the
 *    address has no extension to tell by.
 *  - and the hook between the two, app/usePaletteLock.ts, passes that kind on.
 * The mutants that must each turn their line red: the server's run with
 * assistant.mjs's own (PALETTE_MUTANTS), the page's and the guard's here. The
 * folder and the link have none of their own: that rule is admitFile's, one
 * for every kind of file, and music-folder and media-folder break it.
 */
import { readFileSync, realpathSync, symlinkSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { mediaFolderOf } from './assistant-media.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HEX = /^\/assistant-media\/[0-9a-f]{32}$/;

const tryHand = async ({ mcp, display }, args) => {
  const t = Date.now();
  const r = await mcp.call('hand', args);
  await sleep(200);
  return { r, sent: display.since(t, 'assistant-desk') };
};

/** In Play: the file is refused for want of Full (the hand itself is Play's, held by desk-play). */
export async function palettePlayLines({ mcp, display, check }) {
  const file = await tryHand({ mcp, display }, { palette_path: '/any/Logo.png' });
  check('palette-full', 'in Play a picture for the palette is refused for want of Full, and nothing reaches the display (43d-3)',
    !file.r.ok && /Full mode is needed/.test(file.r.text) && file.sent.length === 0, `${file.r.text} | ${file.sent.length} sent`.slice(0, 200));
}

/** In Full, on the files mediaFullLines made. */
export async function paletteFullLines({ mcp, display, check }) {
  const media = mediaFolderOf.get(mcp);
  if (!media) { check('-', 'the palette lines have the media folder mediaFullLines made', false, 'mediaFullLines did not run first'); return; }
  const ask = (args) => tryHand({ mcp, display }, args);

  const picture = await ask({ palette_path: join(media, 'Logo.png'), tool: 'press' });
  const film = await ask({ palette_path: join(media, 'Oil Wheel.mp4') });
  const [p, f] = [picture, film].map((x) => x.sent.find((m) => m.do === 'hand')?.hand);
  check('palette-file', 'a picture and a film for the palette reach the display as the show server\'s one-off address, the name and the kind, beside the tool asked for, never the path (43d-3)',
    picture.r.ok && HEX.test(p?.paletteUrl ?? '') && p.paletteName === 'Logo' && p.paletteKind === 'image' && p.tool === 'press'
      && film.r.ok && HEX.test(f?.paletteUrl ?? '') && f.paletteUrl !== p.paletteUrl && f.paletteName === 'Oil Wheel' && f.paletteKind === 'video'
      && !JSON.stringify([picture.sent, film.sent]).includes(media) && !('palettePath' in p) && !('palettePath' in f),
    `${picture.r.text} | ${JSON.stringify(p)} | ${JSON.stringify(f)}`.slice(0, 240));

  // Real files, all of them: a refusal for a file that is not there would prove nothing about the rule.
  const library = join(media, 'Party.photoslibrary');
  mkdirSync(library, { recursive: true });
  writeFileSync(join(library, 'mine.png'), readFileSync(join(media, 'Logo.png')));
  const outside = join(dirname(realpathSync(media)), 'Outside.png');
  writeFileSync(outside, readFileSync(join(media, 'Logo.png')));
  if (!existsSync(join(media, 'away.png'))) symlinkSync(outside, join(media, 'away.png'));
  const cases = [
    ['palette-both', 'a palette and a picture together', { palette: 'Cool Ocean', palette_path: join(media, 'Logo.png') }, /not both/],
    ['palette-kind', 'a drawing', { palette_path: join(media, 'Drawing.svg') }, /a picture or a video for the palette/],
    ['palette-folder', 'a file outside the media folders', { palette_path: outside }, /media folders only/],
    ['palette-link', 'a link in the folder that leads out of it', { palette_path: join(media, 'away.png') }, /media folders only/],
    ['palette-photos', 'a picture inside a Photos library', { palette_path: join(library, 'mine.png') }, /never opens the Photos/],
    ['palette-web', 'a web address', { palette_path: 'https://example.com/a.png' }, /external addresses are not opened/],
  ];
  for (const [rule, what, args, words] of cases) {
    const x = await ask(args);
    check(rule, `${what} is refused for the palette in its own words, with nothing sent (43d-3)`, !x.r.ok && words.test(x.r.text) && x.sent.length === 0, `${x.r.text} | ${x.sent.length} sent`.slice(0, 200));
  }
}

/** The server's rules, each broken once: run by scripts/assistant.mjs with the other mutants. */
export const PALETTE_MUTANTS = [
  { rule: 'palette-full', file: 'assistantDesk.js', find: "&& !(d === 'hand' && (hand?.palettePath !== undefined || hand?.paletteUrl !== undefined))", replace: '' },
  { rule: 'palette-file', file: 'assistantDesk.js', find: "hand.paletteKind = f.type.startsWith('image/') ? 'image' : 'video';", replace: "hand.paletteKind = 'image';" },
  { rule: 'palette-file', file: 'assistantDesk.js', find: 'hand.paletteUrl = f.url;', replace: 'hand.paletteUrl = f.url; hand.palettePath = h.palettePath;' },
  { rule: 'palette-both', file: 'assistantDesk.js', find: 'if (h.palette !== undefined && (h.palettePath !== undefined || h.paletteUrl !== undefined)) return', replace: 'if (false) return' },
  { rule: 'palette-kind', file: 'assistantMedia.js', find: "['.webp', 'image/webp']]);", replace: "['.webp', 'image/webp'], ['.svg', 'image/svg+xml']]);" },
  { rule: 'palette-photos', file: 'assistantMedia.js', find: 'const PRIVATE_LIBRARY = /(\\.photoslibrary|Photo Booth Library)(\\/|$)/i;', replace: 'const PRIVATE_LIBRARY = /^$^/;' },
  { rule: 'palette-web', file: 'assistantDesk.js', find: "if (typeof h.palettePath === 'string' && /^https?:\\/\\//i.test(h.palettePath.trim())) {", replace: 'if (false) {' },
];

// ── The page's half ────────────────────────────────────────────────────

const PAGE_SRC = "export { askDesk, publishDesk, publishHand, publishPalette, setHandDoor, setPaletteDoor, setPaletteFileDoor } from './src/app/deskNow.ts'; export { PICTURE_LOCK, paletteOfFile } from './src/lib/picturePalette.ts';";
const GUARD_SRC = "export { deskGuard, deskLeast } from './server/assistantDesk.js';";

/** A module built from the repository with, for a mutant, one file's text changed. */
async function built(contents, change) {
  const { build } = await import('esbuild');
  const plugins = change ? [{ name: 'mutant', setup(b) { b.onLoad({ filter: change.filter }, () => ({ contents: change.text, loader: change.loader })); } }] : [];
  const out = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'silent', plugins });
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
}

const URL_OK = `/assistant-media/${'0123456789abcdef'.repeat(2)}`;

/** Each page rule as [name, held or not, what was read]. */
async function pageRules(page) {
  const did = [];
  let fileSays = null;
  page.publishHand('dropper', 1, 0, 2);
  page.setPaletteDoor((i) => did.push(`lock ${i}`));
  page.setHandDoor({ tool: (x) => did.push(`tool ${x}`), amount: (x, v) => did.push(`amount ${x} ${v}`), layer: (n) => did.push(`layer ${n}`) });
  // The answer comes a moment later, as a real read's does, so a page that did not wait for it is caught.
  const reader = async (url, kind, label) => { did.push(`read ${url === URL_OK ? 'the address' : url} ${kind} ${label}`); await sleep(20); return fileSays; };
  page.setPaletteFileDoor(reader);
  const ask = async (hand) => { did.length = 0; const why = await page.askDesk({ do: 'hand', hand }); return { why: why ?? 'ok', did: did.join(',') }; };
  const rules = [];

  page.publishPalette(null, false);
  const early = await ask({ palette: 'From picture' });
  const listEarly = await ask({ palette: 'Plaid' });
  page.publishPalette(null, true);
  const loaded = await ask({ palette: 'from PICTURE' });
  const listLoaded = await ask({ palette: 'Plaid' });
  rules.push(['"From picture" is refused, and left out of the list, until a picture has been read; then it is found in any case and locks it',
    /no picture palette yet/.test(early.why) && early.did === '' && !/From picture/.test(listEarly.why) && /no palette "Plaid"/.test(listEarly.why)
      && loaded.why === 'ok' && loaded.did === `lock ${page.PICTURE_LOCK}` && /From picture/.test(listLoaded.why), [early, loaded, listLoaded]]);

  const took = await ask({ paletteUrl: URL_OK, paletteKind: 'video', paletteName: ' Oil Wheel ', tool: 'magnet', amount: 2, layer: 1 });
  rules.push(['a file from the show server reaches the reader with its kind and name, then the tool, the Amount and the layer',
    took.why === 'ok' && took.did === 'read the address video Oil Wheel,tool magnet,amount magnet 2,layer 1', took]);

  fileSays = 'that file would not open as a picture';
  const bad = await ask({ paletteUrl: URL_OK, paletteKind: 'image', tool: 'magnet', amount: 2, layer: 1 });
  fileSays = null;
  rules.push(['a file that will not open is answered in the reader\'s words, and the tool, the Amount and the layer are left as they were',
    bad.why === 'that file would not open as a picture' && bad.did.startsWith('read the address image') && !/tool|amount|layer/.test(bad.did), bad]);

  const away = [];
  for (const url of ['https://example.com/a.png', '/assistant-media/../a.png', '/assistant-media/0123', `https://example.com${URL_OK}`, 7]) away.push(await ask({ paletteUrl: url, paletteKind: 'image', tool: 'magnet' }));
  rules.push(['an address that is not the show server\'s own is refused, and nothing is read or changed',
    away.every((x) => /only through the show server/.test(x.why) && x.did === ''), away]);

  const kind = await ask({ paletteUrl: URL_OK, paletteKind: 'audio', tool: 'magnet' });
  const both = await ask({ paletteUrl: URL_OK, paletteKind: 'image', palette: 'Cool Ocean' });
  page.setPaletteFileDoor(null);
  const none = await ask({ paletteUrl: URL_OK, paletteKind: 'image', tool: 'magnet' });
  rules.push(['a kind that is neither, a palette and a file together, and no reader running are each refused with nothing changed',
    /a picture or a video/.test(kind.why) && /not both/.test(both.why) && /not running/.test(none.why) && [kind, both, none].every((x) => x.did === ''), [kind, both, none]]);
  page.setPaletteDoor(null); page.setHandDoor(null);

  /*
    The kind. The show server's address is 32 hex digits and no extension, so
    the test by extension the desk's own file picker relies on calls every
    film a picture. Node has neither element, so both are stood in for, only
    to say which was asked for; the last call, with no kind, is the control:
    the film goes to the picture reader, as it did.
  */
  const made = [];
  const had = { document: globalThis.document, Image: globalThis.Image };
  globalThis.document = { createElement: (tag) => { made.push(tag); throw new Error(`a ${tag}`); } };
  globalThis.Image = class { constructor() { made.push('img'); } decode() { return Promise.reject(new Error('stand-in')); } };
  const readAs = async (...a) => { made.length = 0; await page.paletteOfFile(...a).catch(() => {}); return made.join(); };
  const kinds = [await readAs(URL_OK, 'video'), await readAs(URL_OK, 'image'), await readAs('/film.mp4', 'image'), await readAs('/film.mp4'), await readAs(URL_OK)];
  for (const [k, v] of Object.entries(had)) { if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
  rules.push(['the kind sent with an address decides film or picture, over any extension; with none sent the extension does (control: an address with neither goes to the picture reader)',
    kinds.join(' ') === 'video img img video img', kinds]);
  return rules;
}

/** The guard on a `paletteUrl` in the message itself, which only a hand-made message carries. */
async function guardRules(guard) {
  const typed = ['https://example.com/a.png', URL_OK].map((paletteUrl) => guard.deskGuard({ do: 'hand', hand: { paletteUrl, paletteKind: 'image' } }));
  return [['a typed paletteUrl is refused by the guard, even one shaped like the show server\'s, and needs Full to be asked at all',
    typed.every((x) => !x.out && /external addresses are not opened/.test(x.reason ?? '')) && guard.deskLeast('hand', { paletteUrl: URL_OK }) === 'full'
      && guard.deskLeast('hand', { palettePath: '/a.png' }) === 'full' && guard.deskLeast('hand', { palette: 'Cool Ocean' }) === 'play', typed]];
}

/*
  Between the door and the reader is a React hook, which node cannot run, and
  a kind dropped there sends every film to the picture reader with both halves
  above still right. So its three joins are read in the source, each with the
  join broken as its control.
*/
const JOINS = [
  ['paletteOfFile(file, kind)', 'paletteOfFile(file)'],
  ['setPaletteFileDoor(paletteFromFile)', 'setPaletteFileDoor(null)'],
  ['publishPalette(paletteLock, pictureDyes != null)', 'publishPalette(paletteLock, true)'],
];
function joinRules() {
  const text = readFileSync(join(ROOT, 'src/app/usePaletteLock.ts'), 'utf8');
  const joined = (t) => JOINS.every(([j]) => t.includes(j));
  const broken = JOINS.filter(([j, b]) => joined(text.replaceAll(j, b))).map(([j]) => j);
  return [['the app\'s palette hook hands the reader the kind, opens the file door, and says a picture is loaded only when one is (control: each join broken is seen)', joined(text) && broken.length === 0, { missing: JOINS.filter(([j]) => !text.includes(j)).map(([j]) => j), broken }]];
}

const DESK = 'src/app/deskNow.ts', PICTURE = 'src/lib/picturePalette.ts', GUARD = 'server/assistantDesk.js';
/** [the rule's place in its list, file, find, replace]: that rule and no other need go red, so a mutant caught by luck elsewhere still fails. */
const LOCAL_MUTANTS = [
  [0, DESK, "if (!hasPictureDyes) return 'no picture palette yet", "if (false) return 'no picture palette yet"],
  [0, DESK, 'const names = hasPictureDyes ? [...COLOR_HARMONY_NAMES, PICTURE_PALETTE_NAME] : COLOR_HARMONY_NAMES;', 'const names = [...COLOR_HARMONY_NAMES, PICTURE_PALETTE_NAME];'],
  [0, DESK, 'lock = PICTURE_LOCK;', 'lock = 0;'],
  [1, DESK, "h.paletteKind as 'image' | 'video', label)", 'undefined, label)'],
  [2, DESK, 'if (why) return why;', ''],
  [2, DESK, 'const why = await paletteFileDoor!(', 'const why = null; void paletteFileDoor!('],
  [3, DESK, 'if (!isAssistantMediaUrl(h.paletteUrl)) return', "if (typeof h.paletteUrl !== 'string') return"],
  [4, DESK, "if (h.palette !== undefined && h.paletteUrl !== undefined) return 'hand: name palette", "if (false) return 'hand: name palette"],
  [4, DESK, "if (h.paletteKind !== 'image' && h.paletteKind !== 'video') return", 'if (false) return'],
  [5, PICTURE, "const video = kind\n    ? kind === 'video'\n    : typeof file", 'const video = typeof file'],
  [0, GUARD, "if (h.paletteUrl !== undefined) return { reason: 'palette: pass", "if (false) return { reason: 'palette: pass"],
  [0, GUARD, "|| hand?.paletteUrl !== undefined)) ? 'play'", ") ) ? 'play'"],
];

export async function palettePageLines(say, mutantsOn = !process.argv.includes('--no-mutants')) {
  const all = [...await pageRules(await built(PAGE_SRC)), ...await guardRules(await built(GUARD_SRC)), ...joinRules()];
  for (const [what, held, read] of all) say(held, `picture palette: ${what} (43d-3)${held ? '' : ` ${JSON.stringify(read)}`.slice(0, 500)}`);
  if (!mutantsOn) return;
  const lived = [];
  for (const [at, file, find, replace] of LOCAL_MUTANTS) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    const name = `${file.split('/').pop()}: ${find.slice(0, 50)}`;
    if (!text.includes(find)) { lived.push(`${name} (its text is not there)`); continue; }
    const change = { filter: new RegExp(`${file.split('/').pop().replace('.', '\\.')}$`), text: text.replace(find, () => replace), loader: file.endsWith('.ts') ? 'ts' : 'js' };
    let red;
    try { red = file === GUARD ? !(await guardRules(await built(GUARD_SRC, change)))[at][1] : !(await pageRules(await built(PAGE_SRC, change)))[at][1]; } catch (e) { lived.push(`${name} (would not run: ${e.message.slice(0, 80)})`); continue; }
    if (!red) lived.push(name);
  }
  say(lived.length === 0, `picture palette: each of the ${LOCAL_MUTANTS.length} mutants of the page and the guard turns its own rule red (43d-3)${lived.length ? ` (lived: ${lived.join('; ')})` : ''}`);
}
