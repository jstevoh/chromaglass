/**
 * Who made it, and the lock: the lines of `npm run kit` that open and save the
 * five kinds of file (docs/link.md, "Who made it"; PLAN 61a-1, built by 61b-3).
 *
 * Anyone may share a look, a sequence, a set list, a liquid or a song show, and
 * the owner's rule is that whoever made it owns it and may sell it. Two things
 * follow for a program that opens such a file. It must not rub the maker's name
 * off: somebody opens a look, turns one dial, saves it and passes it on, and
 * the file has to say as much about its maker as it did. And it must not open a
 * file that says it is locked by a lock it does not know, because the version
 * that quietly ignored the lock is the version everybody would keep.
 *
 * Both fail silently today, which is why they are asked here and not left to a
 * reading of the code. Every reader builds a new object from the fields it
 * knows, so an unknown one vanishes at the first save; and a sequence file's
 * carried looks are read inside a `catch` that drops the ones that throw, so a
 * lock refused at the look alone would open the sequence with a hole in it.
 *
 * What is compared is always a file that went in against the file that comes
 * out, through the app's own readers and writers, and through its shelf
 * (`localStorage`) as well, since a look that is opened is kept before it is
 * ever saved again. Nothing here reads how a reader is written.
 */
import { LOCKED_FILE } from './linkscript.mjs';

/** What the check needs of the app, bundled by its caller. */
export const APP_FILES = `
  export { parsePresetFile, serializePreset, parseSequenceFile, serializeSequence, loadUserPresets, saveUserPresets, PRESET_FORMAT, SEQUENCE_FORMAT } from './src/lib/userPresets';
  export { readSetListFile, writeSetListFile, loadSetList, saveSetList, SETLIST_FORMAT } from './src/lib/setList';
  export { readLiquidFile, writeLiquidFile, loadCustomLiquids, saveCustomLiquids } from './src/lib/liquidFile';
  export { parseFile, showsFile, loadShows, saveShows } from './src/lib/songShows';
  export { loadUserSequences, saveUserSequences } from './src/lib/sequencer';
  export { applyMadeToMany } from './src/lib/madeExport';
  export { DEFAULT_SETTINGS } from './src/types';`;

/** The most each field holds (docs/link.md); the first three are cut there, the rest left out past it. */
const CUT = { by: 80, about: 400, terms: 4000 };
const DROP = { id: 80, version: 20, maker: 500 };

const FULL = {
  id: 'blue-hour.2', version: '1.2-beta', by: 'A. Maker, Maker & Daughters', about: 'For slow songs.\nTurn the lamp down first — <b>not markup</b>.',
  terms: 'Yours to play at your own shows.\n\nPlease don’t resell it. 日本語も可。', maker: `ed25519:${'k'.repeat(120)}`,
};

/**
 * The five files as the app writes them. `thing` finds the part a `made` block
 * belongs on; `again` opens a file and saves it, `kept` does the same by way of
 * the shelf. Each plain file is first put through `again` once, so what is
 * compared from then on is the app's own writing and not this harness's.
 */
function kinds(app) {
  const look = (id, name) => ({ format: app.PRESET_FORMAT, version: 8, id, name, createdAt: '2026-01-01T00:00:00.000Z', settings: { ...app.DEFAULT_SETTINGS, spinRpm: 3 } });
  const seq = { id: 'seq-one', name: 'One', loop: true, stages: [{ id: 'st-1', name: 'A', seconds: 30, advance: 'time', presetId: 'user-b', transition: 4 }] };
  const song = { title: 'A Song', artist: 'A Band' };
  const text = (o) => JSON.stringify(o);
  const list = [
    {
      name: 'a look', plain: look('user-a', 'Lock and Key'), thing: (o) => o,
      again: (t) => app.serializePreset(app.parsePresetFile(t)),
      kept: (t) => { app.saveUserPresets([app.parsePresetFile(t)]); return app.serializePreset(app.loadUserPresets()[0]); },
    },
    {
      name: 'a sequence', plain: { format: app.SEQUENCE_FORMAT, version: 1, sequence: seq, presets: [look('user-b', 'B')] }, thing: (o) => o.sequence,
      again: (t) => { const f = app.parseSequenceFile(t); return app.serializeSequence(f.sequence, f.presets ?? []); },
      kept: (t) => { const f = app.parseSequenceFile(t); app.saveUserSequences([f.sequence]); return app.serializeSequence(app.loadUserSequences()[0], f.presets ?? []); },
      carried: [['a look carried in a sequence', (o) => o.presets[0]]],
    },
    {
      name: 'a set list',
      plain: { format: app.SETLIST_FORMAT, version: 1, name: 'Friday', items: [{ saved: 'user-a', name: 'A' }, { sequence: 'seq-one', name: 'One' }], presets: [look('user-a', 'A')], sequences: [seq] },
      thing: (o) => o,
      again: (t) => { const f = app.readSetListFile(t, () => true); return app.writeSetListFile(f.list, f.presets, f.sequences); },
      kept: (t) => { const f = app.readSetListFile(t, () => true); app.saveSetList(f.list); return app.writeSetListFile(app.loadSetList(), f.presets, f.sequences); },
      carried: [['a look carried in a set list', (o) => o.presets[0]], ['a sequence carried in a set list', (o) => o.sequences[0]]],
    },
    {
      name: 'a liquid', plain: { format: 'chromaglass.liquids', version: 1, liquids: [{ id: 'custom-silk', name: 'Silk', color: '#c8d0e0' }, { id: 'custom-tar', name: 'Tar', color: '#101010' }] }, thing: (o) => o.liquids[1],
      again: (t) => app.writeLiquidFile(app.readLiquidFile(t, []).liquids),
      kept: (t) => { app.saveCustomLiquids(app.readLiquidFile(t, []).liquids); return app.writeLiquidFile(app.loadCustomLiquids()); },
    },
    {
      name: 'a song show', plain: { kind: 'chromaglass-song-shows', version: 1, shows: [{ id: 'song-1', song, look: { kind: 'preset', id: 'x', name: 'X' }, actions: [], notes: 'n' }], looks: [look('user-c', 'C')] }, thing: (o) => o.shows[0],
      again: (t) => { const f = app.parseFile(t); return app.showsFile(f.shows, f.looks); },
      kept: (t) => { const f = app.parseFile(t); app.saveShows(f.shows); return app.showsFile(app.loadShows(), f.looks); },
      carried: [['a look carried with song shows', (o) => o.looks[0]]],
    },
  ];
  for (const k of list) { k.text = k.again(text(k.plain)); k.with = (find, block) => { const o = JSON.parse(k.text); Object.assign(find(o), block); return text(o); }; }
  return list;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byName = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))) : o);
const only = (o, names) => Object.fromEntries(Object.entries(o).filter(([k]) => names.includes(k)));
const short = (v) => { const s = JSON.stringify(v); return s === undefined ? 'nothing' : s.length > 90 ? `${s.slice(0, 90)}…` : s; };

/**
 * Rows of `[what, right, what was read]` under the id that owes them. `plain`
 * is owed by nobody: it is true today and has to stay true, so a reader that
 * started writing an empty block into everybody's files would be caught by it.
 */
export function fileRows(app) {
  const shelf = new Map();
  globalThis.localStorage = { getItem: (k) => shelf.get(k) ?? null, setItem: (k, v) => shelf.set(k, String(v)), removeItem: (k) => shelf.delete(k) };
  const rows = { plain: [], byline: [], made: [], lock: [] };
  const tried = (fn) => { try { return fn(); } catch (e) { return { threw: e.message }; } };
  const all = kinds(app);
  const madeOf = (k, find, out) => (typeof out === 'string' ? find(JSON.parse(out)).made : out);

  for (const k of all) {
    const ways = [['saved again', k.again], ['kept on the shelf and saved', k.kept]];
    for (const [way, go] of ways) {
      const out = tried(() => go(k.text));
      rows.plain.push([`${k.name} with no maker, ${way}, is the same file`, out === k.text && !/"(made|lock)"/.test(k.text), typeof out === 'string' ? `${out.length} bytes, was ${k.text.length}` : out.threw]);
    }
    // The two halves are asked with files of their own, so a reader that keeps
    // the byline and nothing else is told which half it owes.
    for (const [id, names] of [['byline', Object.keys(CUT).filter((n) => n !== 'terms')], ['made', ['id', 'version', 'terms', 'maker']]]) {
      const block = only(FULL, names);
      for (const [way, go] of ways) {
        const out = tried(() => go(k.with(k.thing, { made: block })));
        const got = madeOf(k, k.thing, out);
        let rest = false;
        if (typeof out === 'string') { const o = JSON.parse(out); delete k.thing(o).made; rest = same(o, JSON.parse(k.text)); }
        rows[id].push([`${k.name}'s ${names.join(', ')}, ${way}`, same(byName(got), byName(block)) && rest, `${short(got)}${rest ? '' : ', and the rest of the file changed'}`]);
      }
    }
    // What is too long, or not text, or not a block at all.
    const long = Object.fromEntries([...Object.entries(CUT), ...Object.entries(DROP)].map(([n, most]) => [n, 'x'.repeat(most + 1)]));
    const got = madeOf(k, k.thing, tried(() => k.again(k.with(k.thing, { made: long }))));
    rows.byline.push([`${k.name}'s by and about one letter too long are cut to 80 and 400`, got?.by?.length === 80 && got?.about?.length === 400, `${got?.by?.length ?? 'nothing'} and ${got?.about?.length ?? 'nothing'}`]);
    rows.made.push([`${k.name}'s terms are cut to 4000, and an id, version or maker too long is left out`, got?.terms?.length === 4000 && !('id' in got) && !('version' in got) && !('maker' in got), got ? Object.entries(got).map(([n, v]) => `${n} ${v?.length}`).join(', ') : short(got)]);
    const odd = madeOf(k, k.thing, tried(() => k.again(k.with(k.thing, { made: { by: 'A. Maker', about: 7, id: 'Blue Hour', version: null, terms: ['x'], maker: { a: 1 }, price: '5' } }))));
    rows.made.push([`${k.name}'s fields that are not text, not in the table or not an id are left out, the good one stays`, same(odd, { by: 'A. Maker' }), short(odd)]);
    const none = ['A. Maker', ['by'], null, 5, {}, { by: 5 }].map((made) => tried(() => k.again(k.with(k.thing, { made }))));
    rows.plain.push([`${k.name} whose made block holds nothing opens, and saves without one`, none.every((o) => o === k.text), none.map((o) => (typeof o === 'string' ? (o === k.text ? 'same' : 'different') : o.threw)).join(', ')]);

    // Another maker's thing inside this file keeps its own name.
    for (const [what, find] of k.carried ?? []) {
      const block = { ...FULL };
      const g = madeOf(k, find, tried(() => k.again(k.with(find, { made: block }))));
      rows.made.push([`${what} keeps its own whole block`, same(byName(g), byName(block)), short(g)]);
      const g2 = madeOf(k, find, tried(() => k.again(k.with(find, { made: long }))));
      rows.made.push([`${what} is held to the same lengths`, g2?.by?.length === 80 && g2?.terms?.length === 4000 && !('id' in g2), g2 ? Object.entries(g2).map(([n, v]) => `${n} ${v?.length}`).join(', ') : short(g2)]);
    }

    // The lock, wherever it may stand, whatever it says.
    const places = [[`${k.name} locked at the top of the file`, (o) => o], ...(k.thing({ ...JSON.parse(k.text), top: 1 })?.top ? [] : [[`${k.name} locked itself`, k.thing]]), ...(k.carried ?? []).map(([w, f]) => [`${w}, locked`, f])];
    for (const [what, find] of places) {
      const said = [{ by: 'x' }, 'v9', null, false].map((lock) => tried(() => { k.again(k.with(find, { lock })); return { threw: 'it opened' }; }).threw);
      const right = said.filter((s) => s.includes(LOCKED_FILE)).length;
      rows.lock.push([`${what}, is refused whole`, right === said.length, `${right} of ${said.length} refused${right === said.length ? '' : `; ${[...new Set(said)].filter((s) => !s.includes(LOCKED_FILE)).join(', ')}`}`]);
    }
  }
  // "Save all" asks one maker's question for a whole shelf, and a shelf holds other
  // people's liquids. Typed over theirs, the answer would sell their work as yours.
  const mine = { by: 'Me', about: '', terms: 'Mine.' };
  const theirs = [{ ...FULL }, { maker: 'ed25519:abc' }, { by: 'B. Maker' }];
  const out = tried(() => app.applyMadeToMany([{ name: 'plain' }, ...theirs.map((made) => ({ name: 'theirs', made }))], mine));
  rows.made.push(['several saved to one file: what is typed goes on the one that names nobody, and no other maker is written over',
    Array.isArray(out) && same(out[0].made, { by: 'Me', terms: 'Mine.' }) && theirs.every((m, i) => same(byName(out[i + 1].made), byName(m))), short(out.map?.((o) => o.made?.by ?? o.made?.maker ?? 'nobody') ?? out)]);
  // A set list's door also opens a look or a sequence on its own, and a liquid
  // may come with no wrapper at all: each is another way past a lock.
  const [look, seq, set, liquid] = all;
  for (const [what, t] of [
    ['a locked look opened as a set', look.with((o) => o, { lock: 1 })],
    ['a sequence opened as a set, with its lock on the sequence', seq.with((o) => o.sequence, { lock: 1 })],
    ['a sequence opened as a set, carrying a locked look', seq.with((o) => o.presets[0], { lock: 1 })],
  ]) { const said = tried(() => { set.again(t); return { threw: 'it opened' }; }).threw; rows.lock.push([`${what} is refused whole`, said.includes(LOCKED_FILE), said]); }
  for (const [what, o] of [['one liquid with no wrapper', { name: 'Silk', lock: 1 }], ['a bare list with a locked liquid second', [{ name: 'Silk' }, { name: 'Tar', lock: 1 }]]]) {
    const said = tried(() => { liquid.again(JSON.stringify(o)); return { threw: 'it opened' }; }).threw;
    rows.lock.push([`${what}, locked, is refused whole`, said.includes(LOCKED_FILE), said]);
  }
  return rows;
}
