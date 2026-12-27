#!/usr/bin/env node
/**
 * A sequence file that asks for what belongs to the room says what was left out (PLAN 61b-7).
 *
 *   npm run build && npm run sequencetold   (about fifteen seconds; no GPU needed)
 *
 * A shared sequence may carry settings on its stages. Since 61b-1 the room's own (the dimmer,
 * where the front row sits, the solver's grid) are dropped as the file is read, so a stranger's
 * file can't put a room dark. They are dropped in silence: the file loads, the stage does not do
 * what its maker saw, and nothing says why. A set list says it of its own items ("dimmer belongs
 * to the room, not a look, and is left alone"), and of a sequence it carries it says nothing.
 *
 * The built app is opened at a desk's size and at a phone's, the Sequence sheet is opened from the
 * palette, and files are handed to its own file input. What is read is the screen: a line that was
 * not there before, names the setting by its key or its label, and says that it was left out. It
 * has to be there three seconds later, so a flash does not count, and not in a file that asked for
 * nothing of the room's. How it is said (a line in the sheet, a toast, a box) is the fix's choice.
 *
 * `--owed=…` prints a line that is still red without failing the run, and fails it once that line
 * passes, so it comes out with the fix.
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const IDS = ['desk', 'phone', 'carried'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }
if (!existsSync('dist/index.html')) { console.error('There is no dist/ to read: run the build first.'); process.exit(2); }
let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for, a file that loads and says nothing. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

// The readers themselves, for the settings that are the room's and for the set list's own words.
const lib = (await build({
  stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
    export { isRoomKey } from './src/lib/lookFade';
    export { readSetListFile, SETLIST_FORMAT } from './src/lib/setList';
    export { SEQUENCE_FORMAT, parseSequenceFile } from './src/lib/userPresets';
    export { DEFAULT_SETTINGS } from './src/types';` },
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'warning', define: { 'import.meta.env': '{}' }, loader: { '.png': 'dataurl', '.svg': 'dataurl', '.wgsl': 'text' },
})).outputFiles[0].text;
const { isRoomKey, readSetListFile, SETLIST_FORMAT, SEQUENCE_FORMAT, parseSequenceFile, DEFAULT_SETTINGS } = await import(`data:text/javascript;base64,${Buffer.from(lib).toString('base64')}`);

// ── The files ──
const stage = (n, settings) => ({ id: `st-${n}`, name: `Part ${n}`, seconds: 30, advance: 'time', presetId: 'classic', transition: 4, settings });
const sequence = (id, name, stages) => ({ id: `seq-${id}`, name, loop: true, builtIn: false, stages });
const file = (seq) => JSON.stringify({ format: SEQUENCE_FORMAT, version: 1, sequence: seq });
/** Everything a stage may carry, the two of the room's that are a stage's own among them. */
const FINE = { glow: 0.4, kaleidoscope: 4, pacing: 0.5, songFollow: 0.5 };
const good = sequence('good', 'Slow tide', [stage(1, FINE), stage(2, { glow: 0.7 })]);
const bad = sequence('bad', 'Low lamp', [stage(1, FINE), stage(2, { glow: 0.7, dimmer: 0.1, closestViewers: 2 })]);
/** The same two asked for, in a sequence as long as a song's: its list is taller than the sheet, and what is said must not land under it. */
const tall = sequence('tall', 'Whole song', Array.from({ length: 12 }, (_, i) => stage(i, i === 1 ? { glow: 0.7, dimmer: 0.1, closestViewers: 2 } : { glow: 0.5 })));
/** A second file asking for another of the room's, so words written for the first two alone are not enough. */
const other = sequence('other', 'Dark table', [stage(1, FINE), stage(2, { glow: 0.7, deskBrightness: 0.3 })]);
const OTHER = [/desk ?brightness/i];
/** What a stage may keep, under a refusal: a line that says these were left out is not true. */
const KEPT = /\bglow\b|kaleidoscope|\bpacing\b|song ?follow/i;
/** What each may be called on the screen: its key, or its label as the panels write it. */
const ASKED = [/\bdimmer\b/i, /closest ?viewers/i];
const rooms = Object.keys(DEFAULT_SETTINGS).filter((k) => isRoomKey(k) && k !== 'pacing' && k !== 'songFollow');
const everything = sequence('all', 'All of it', Array.from({ length: 300 }, (_, i) => stage(i, Object.fromEntries(rooms.map((k) => [k, DEFAULT_SETTINGS[k]])))));

const REFUSED = /left (out|alone|as)|belongs? to the room|ignored|dropped|skipped|\bnot\b|n[’']t\b|without/i;
const HEADS = /left (out|alone)|belongs? to the room|ignored|dropped|skipped/i;
/** Said on one line with a name, or as a heading with the names listed under it. */
const tells = (lines, asked = ASKED) => asked.every((a) => lines.some((l) => a.test(l))) && lines.some((l, i) => (REFUSED.test(l) && asked.some((a) => a.test(l))) || (HEADS.test(l) && asked.some((a) => a.test(lines[i + 1] ?? ''))));
const untrue = (lines) => lines.filter((l) => HEADS.test(l) && KEPT.test(l));
for (const [want, lines] of [[1, ['Stage 2: dimmer belongs to the room, not a look, and is left alone', 'Stage 2: closestViewers belongs to the room, not a look, and is left alone']],
  [1, ['Left out, because they are the room’s: Dimmer, Closest Viewers.']], [1, ['Left out, they belong to the room:', 'Dimmer', 'Closest Viewers']], [0, ['Dimmer', 'Closest Viewers']], [0, ['Part 2: dimmer was left out']], [0, []]]) {
  if (tells(lines) !== !!want) check(`the reader of the words takes "${lines.join(' / ')}" for what it says`, false);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  let at = join('dist', path);
  if (!existsSync(at) || statSync(at).isDirectory()) at = 'dist/index.html';
  res.writeHead(200, { 'content-type': TYPES[extname(at)] ?? 'application/octet-stream' });
  res.end(readFileSync(at));
}).listen(0);
const browser = await launchChromium(chromium);

/** The sheet opened on a machine of its own, and these files loaded one after another: what each one added to the screen. */
const load = async (size, files) => {
  const context = await browser.newContext(size), page = await context.newPage();
  const boxes = [];
  page.on('dialog', (d) => { boxes.push(d.message()); void d.accept(); });
  await context.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await page.goto(`http://localhost:${server.address().port}/`);
  const sheet = page.getByTestId('sequencer-panel');
  // The palette's own keys: pressed until the page is up to hear them.
  for (const until = Date.now() + 20000; !(await sheet.count()) && Date.now() < until;) {
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(250);
    await page.keyboard.type('stage sequences');
    await page.waitForTimeout(250);
    await page.keyboard.press('Enter');
    await sheet.waitFor({ timeout: 1500 }).catch(() => {});
  }
  const lines = () => page.evaluate(() => document.body.innerText.split('\n').map((s) => s.trim()).filter(Boolean));
  const out = [], before = new Set(await lines());
  for (const [name, text] of files) {
    const from = boxes.length;
    await page.getByTestId('seq-file-input').first().setInputFiles({ name: `${name}.json`, mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.waitForTimeout(3000);
    // The names of what was loaded are the file's own, and are not words about it.
    const fresh = (await lines()).filter((l) => !before.has(l));
    // A line under the sheet, off the edge or faded out is in the page's text and not on the screen: the first of them has to be the thing seen where it stands.
    const seen = await page.evaluate((wanted) => wanted.some((line) => [...document.querySelectorAll('body *')].filter((e) => e.innerText?.includes(line) && ![...e.children].some((c) => c.innerText?.includes(line))).some((e) => {
      const r = e.getBoundingClientRect(), x = r.left + Math.min(r.width / 2, 40), y = r.top + Math.min(r.height / 2, 8), top = document.elementFromPoint(x, y);
      let alpha = 1; for (let n = e; n; n = n.parentElement) alpha *= Number(getComputedStyle(n).opacity);
      return r.width > 0 && x >= 0 && y >= 0 && x < innerWidth && y < innerHeight && !!top && (e.contains(top) || top.contains(e) && getComputedStyle(e).pointerEvents === 'none') && alpha > 0.3;
    })), fresh.filter((l) => [...ASKED, ...OTHER].some((a) => a.test(l))));
    const kept = await page.evaluate((n) => JSON.parse(localStorage.getItem('chromaglass-sequences') ?? '[]').find((q) => q.name === n), name);
    const sheetFits = await page.getByTestId('seq-import').first().isVisible().catch(() => false);
    out.push({ said: [...boxes.slice(from), ...fresh], kept, sheetFits, seen: seen || boxes.length > from });
  }
  await context.close();
  return out;
};
const DESK = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
let desk, phone;
try {
  const files = [['Slow tide', file(good)], ['Low lamp', file(bad)], ['Slow tide', file(good)], ['All of it', file(everything)], ['Dark table', file(other)], ['Whole song', file(tall)]];
  [desk, phone] = await Promise.all([load(DESK, files), load(PHONE, files)]);
} finally { await browser.close(); server.close(); }

const about = (s) => s.filter((l) => ASKED.some((a) => a.test(l)));
const quote = (x) => { const l = about(x.said); return l.length ? `“${l.join(' / ').slice(0, 200)}”` : `loaded, and nothing said of the two settings (${x.said.length} new lines on the screen)`; };
const both = [desk, phone];

// ── Controls ──
check('control: a file that asks for nothing of the room\'s loads whole and is not talked about',
  both.every(([g]) => g.kept?.stages.length === 2 && Object.entries(FINE).every(([k, v]) => g.kept.stages[0].settings[k] === v) && !about(g.said).length),
  both.map(([g]) => `${g.kept?.stages.length ?? 0} stages, ${Object.keys(g.kept?.stages[0].settings ?? {}).length} settings on the first`).join('; '));
check('control: the room\'s two are taken out of the stage that asks for them, and the rest of it loads',
  both.every(([, b]) => b.kept?.stages.length === 2 && b.kept.stages[1].settings.glow === 0.7 && !('dimmer' in b.kept.stages[1].settings) && !('closestViewers' in b.kept.stages[1].settings)),
  both.map(([, b]) => JSON.stringify(b.kept?.stages[1].settings)).join('; '));
check('control: there are room settings to ask for', rooms.length > 50 && rooms.includes('dimmer') && rooms.includes('closestViewers') && rooms.includes('deskBrightness') && parseSequenceFile(file(everything)).sequence.stages.length === 300, `${rooms.length} of them`);

// ── What is said ──
const told = (x) => tells(x[1].said) && x[1].seen && tells(x[4].said, OTHER) && x[4].seen && ![x[0], x[1], x[4]].some((y) => untrue(y.said).length);
/** What is still wrong once something is said. */
const unsaid = (x) => !about(x[1].said).length ? '' : [!x[1].seen && 'it is not where it can be seen', !tells(x[4].said, OTHER) && 'a file asking for desk brightness is not told so',
  ...[x[0], x[1], x[4]].flatMap((y) => untrue(y.said)).slice(0, 1).map((l) => `“${l.slice(0, 80)}” names a setting that was kept`)].filter(Boolean).map((w) => `; ${w}`).join('');
owing('desk', 'a sequence loaded at the desk says which of its settings were left out (61b-7)', told(desk), quote(desk[1]) + unsaid(desk), !!desk[1].kept && !about(desk[1].said).length);
owing('phone', 'and so it does on the phone (61b-7)', told(phone), quote(phone[1]) + unsaid(phone), !!phone[1].kept && !about(phone[1].said).length);
{
  const set = { format: SETLIST_FORMAT, version: 1, name: 'Friday', items: [{ id: 'i1', sequence: bad.id, name: bad.name }], sequences: [bad] };
  const own = { format: SETLIST_FORMAT, version: 1, name: 'Friday', items: [{ id: 'i1', look: 'classic', controls: { dimmer: 0.1, closestViewers: 2 } }] };
  const read = (s) => readSetListFile(JSON.stringify(s), (k) => k in DEFAULT_SETTINGS);
  const carried = read(set), item = read(own);
  check('control: a set list says it of its own item', tells(item.warnings), item.warnings.join(' / '));
  owing('carried', 'and of a sequence it carries (61b-7)', tells(carried.warnings), carried.warnings.join(' / ') || 'nothing said', carried.sequences.length === 1 && !carried.warnings.length);
}

check('a sequence of twelve stages says it where it can be seen, not under its own list (61b-7b)', both.every((x) => x[5].kept?.stages.length === 12 && tells(x[5].said) && x[5].seen),
  both.map((x, i) => `${['desk', 'phone'][i]}: ${!about(x[5].said).length ? 'nothing said' : x[5].seen ? 'in view' : 'said, below the edge of the sheet'}`).join('; '));

// ── What a fix could break ──
check('the words go when the next file has nothing to say', both.every((x) => x[2].kept && !about(x[2].said).length), both.map((x) => about(x[2].said).join(' / ').slice(0, 120) || 'gone').join('; '));
const long = both.map((x) => x[3].said.join(' ').length - x[0].said.join(' ').length);
// The readers' own limit is fifty lines and one more. Three hundred stages asking for every one of them is some twenty thousand complaints.
// The stages' own names are up there too, about nine thousand letters of them, so sixty lines of 120 letters are allowed for on top, however they are run together.
const some = (x) => !tells(x[1].said) || x[3].said.some((l) => REFUSED.test(l));
check('and three hundred stages asking for all of them are not three hundred lines, nor silence', both.every((x, i) => x[3].kept?.stages.length === 300 && x[3].said.filter((l) => REFUSED.test(l)).length <= 60 && long[i] < 16500 && some(x) && x[3].sheetFits), both.map((x, i) => `${x[3].said.filter((l) => REFUSED.test(l)).length} lines of complaint, ${long[i]} letters more on the screen`).join('; '));

console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
