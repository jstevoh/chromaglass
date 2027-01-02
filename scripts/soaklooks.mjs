/**
 * Does the soak notice a look that was lost part of the way through its time? (PLAN 54r-1n-v)
 *
 *   npm run soaklooks
 *   npm run soaklooks -- --owed=rows     (while it is not built)
 *
 * The long soak changes the look every few minutes, writes a row a minute with the look that is on
 * the glass, and at the end says whether every look it went to was there. On 2026-12-26 Oil and
 * Water was asked for at 721 s and due until 1081 s. It was on the glass at 901 s, and at 961 and
 * 1021 s the rows said Classic: something had put another look back, in a show nobody would have
 * touched. The mark said every look was seen, because one row with the right look was enough.
 *
 *   `rows`   a look is seen only if every reading inside its time says so: each row, and the one
 *            taken as its time ends. The mark's words say when it was lost and to what.
 *
 * Round it, true today, each a reading that is not a lost look, and which a mark that reads every
 * row could start to fail for:
 *
 *   - the row written as the next look is asked for may already show that one;
 *   - a row written on the next ask that shows a third look (neither this look nor the next) marks
 *     this look lost, naming the third look and that time;
 *   - a row written on the next ask that shows this look's own id still counts as a reading, so
 *     with every other row of its time unreadable and nothing read at its end, it is still seen;
 *   - a row within ten seconds of the ask may still show the last look, which is dissolving;
 *   - a row that could not read the glass says nothing either way, and a look with no reading at
 *     all is not seen;
 *   - a look that never came is still not seen, nor one whose ask failed.
 *
 * The rows are made up here, on the clock of that night's soak: the page that writes them is run
 * by `npm run nativesoakpage`. What put Classic back is not asked: that needs the app's log.
 *
 * `--owed=rows` prints the line without failing the run while a lost look is called seen, and
 * fails it once the line passes, or once it misses in any other way.
 */
import { looksMark, looksSeen } from './nativesoakPage.mjs';

const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
for (const id of owed) if (id !== 'rows') { console.error(`--owed=${id}: not one of rows`); process.exit(2); }
let failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

const OIL = 'oil-and-water', NEXT = 'soap-film', LAST = 'liquid-light';
/**
 * Three looks six minutes apart, the middle one Oil and Water's, each read at the end of its time as
 * the page does. `ends` says what an end reading showed where it was not its own look: another look,
 * or null for one that could not read the glass, which the page writes too.
 */
const looks = (ends = {}) => [[361, LAST, 720], [721, OIL, 1080], [1081, NEXT, 1440]].map(([t, id, heldAt]) => ({ t, id, held: id in ends ? ends[id] : id, heldAt }));
/** A row a minute on that clock, each showing the look it should, but where `wrong` says what it showed. */
const rows = (wrong = {}) => Array.from({ length: 23 }, (_, i) => 61 + 60 * i).map((t) => ({ t, plate: t in wrong ? wrong[t] : t <= 361 ? 'classic' : t <= 721 ? LAST : t <= 1081 ? OIL : NEXT }));
const ask = (wrong, ends) => {
  const l = looks(ends), r = rows(wrong), [, ok, words] = looksMark(l, r, 24, 6);
  return { ok, words, seen: looksSeen(l, r).map((x) => x.seen) };
};

// ── What is not a lost look ─────────────────────────────────────────────
const FINE = {
  'every row right': [{}],
  'the row on the next ask shows the next look': [{ 721: OIL, 1081: NEXT }],
  'one row could not read the glass': [{ 901: undefined }],
  'the end reading could not read the glass': [{}, { [OIL]: null }],
};
const fine = Object.entries(FINE).map(([name, args]) => ({ name, ...ask(...args) }));
check('a set where every look stayed is passed, as each ask is written over the last look', fine.every((f) => f.ok === true && f.seen.every(Boolean)), fine.map((f) => `${f.name}: ${f.words}`).join('; '));
/* A row on the next ask showing this look's own id counts as a reading even when nothing else in its time could read the glass. */
const ownAtNext = ask({ ...Object.fromEntries([781, 841, 901, 961, 1021].map((t) => [t, undefined])), 1081: OIL }, { [OIL]: null });
check("a row on the next ask showing this look's own id counts as a reading when every other row and the end are unread", ownAtNext.ok === true && ownAtNext.seen.every(Boolean), ownAtNext.words);
/* An ask four seconds before a row: the row still shows the look that is leaving. */
const soon = looksMark([{ t: 57, id: LAST, held: LAST, heldAt: 416 }, { t: 417, id: OIL, held: OIL, heldAt: 776 }], rows({ ...Object.fromEntries([121, 181, 241, 301, 361].map((t) => [t, LAST])), 421: LAST, ...Object.fromEntries([481, 541, 601, 661, 721].map((t) => [t, OIL])), 61: 'classic' }).slice(0, 12), 12, 6);
check('and a row within ten seconds of an ask may still show the look that is leaving', soon[1] === true, soon[2]);
const never = ask(Object.fromEntries([781, 841, 901, 961, 1021, 1081].map((t) => [t, LAST])), { [OIL]: LAST }), blind = looksMark([{ t: 721, id: OIL }], [{ t: 781 }, { t: 841 }], 24, 6), failedAsk = looksMark([{ t: 721, id: OIL, error: 'no such look', held: OIL, heldAt: 1080 }], [{ t: 781, plate: OIL }], 24, 6);
check('a look that never came, one never read, and one whose ask failed are not seen', never.ok === false && never.seen[1] === false && blind[1] === false && failedAsk[1] === false, [never.words, blind[2], failedAsk[2]].join('; '));

// ── What is ─────────────────────────────────────────────────────────────
/*
  Each of the three looks is lost once, to different looks, and one from its first row: a mark that
  always says Classic, that forgives the first two minutes, or that never asks of the last look
  (whose time has no end) is refused. `at` is when the wrong look was first read, `lost` which look
  it was and `by` what stood there.
*/
const LOST = [
  { name: "that night's: right until 901 s and Classic after", args: [{ 961: 'classic', 1021: 'classic', 1081: 'classic' }, { [OIL]: 'classic' }], at: 961, lost: OIL, by: 'classic' },
  { name: 'another look for one minute in the middle and back', args: [{ 841: 'ferro-rose' }], at: 841, lost: OIL, by: 'ferro-rose' },
  { name: 'gone at its first row and back at its second', args: [{ 781: 'classic' }], at: 781, lost: OIL, by: 'classic' },
  { name: 'gone at the last row of its time', args: [{ 1021: 'neon-rain' }, { [OIL]: 'neon-rain' }], at: 1021, lost: OIL, by: 'neon-rain' },
  { name: 'lost after its last row, and read so as its time ended', args: [{}, { [OIL]: 'classic' }], at: 1080, lost: OIL, by: 'classic' },
  { name: 'the first look, for a minute', args: [{ 541: 'ferro-rose' }], at: 541, lost: LAST, by: 'ferro-rose' },
  { name: 'the last look, whose time has no end', args: [{ 1201: 'classic', 1261: 'classic', 1321: 'classic', 1381: 'classic' }, { [NEXT]: 'classic' }], at: 1201, lost: NEXT, by: 'classic' },
];
const lost = LOST.map((c) => ({ ...c, ...ask(...c.args) }));
/** The mark names the look, what stood in its place and when that was first read, and no other look is called lost. */
const told = (l) => l.ok === false && l.seen.join() === [LAST, OIL, NEXT].map((id) => id !== l.lost).join() && [l.lost, l.by, String(l.at)].every((w) => l.words.includes(w));
owing('rows', 'a look that was lost inside its time is not seen, and the mark says when and to what (54r-1n-v)', lost.every(told), lost.map((l) => `${l.name}: ${l.ok ? 'passed' : 'failed'}, "${l.words}"`).join('; '), lost.every((l) => l.ok === true && l.seen.every(Boolean)));
/* A row on the next ask showing a third look (neither this look nor the next) is a lost look, named with that time. */
const thirdAtNext = ask({ 1081: 'ferro-rose' });
check('a row on the next ask showing a third look marks this look lost, naming it and that time', told({ ...thirdAtNext, lost: OIL, by: 'ferro-rose', at: 1081 }), `${thirdAtNext.ok ? 'passed' : 'failed'}, "${thirdAtNext.words}"`);

console.log(failed ? `${failed} failed` : `all passed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
