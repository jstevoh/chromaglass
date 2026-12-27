/*
  What ChromaGlass does with a shared file, asked of the app itself (PLAN
  61b-2, 61b-4), for `npm run filecheck`.

  The checker a builder runs and the pages they read are only worth having if
  they say what the app says. So nothing here is a table of what ought to be
  allowed: `keep` opens a file through the app's own reader and hands back what
  the app would keep of it, and `lost` compares that with what was written. A
  thing the file says that the app does not keep as it was said is a thing the
  maker should be told about, and nothing else is.

  The good files are one of each kind with every field it can carry filled in
  (scripts/strangergood.mjs, which `npm run strangerfile` spoils too), so a
  field added to a format is asked about here from that day.
*/
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESET_FORMAT, SEQUENCE_FORMAT, parsePresetFile, parseSequenceFile } from '../src/lib/userPresets.ts';
import { SETLIST_FORMAT, readSetListFile, writeSetListFile } from '../src/lib/setList.ts';
import { readLiquidFile, writeLiquidFile } from '../src/lib/liquidFile.ts';
import { parseFile } from '../src/lib/songShows.ts';
import { actions, look, sequence, song } from './strangergood.mjs';

const shelf = new Map();
globalThis.localStorage = { getItem: (k) => shelf.get(k) ?? null, setItem: (k, v) => shelf.set(k, String(v)), removeItem: (k) => shelf.delete(k), clear: () => shelf.clear() };

const SETTINGS = { glow: 0.4, exposure: 0.9, openingSame: true, blendMode: 'screen', audioMappings: { ...DEFAULT_SETTINGS.audioMappings, velocity: 'bass' } };
/** A look inside another file, with a handful of settings: the whole four hundred are asked about once, in a look of its own. */
const carried = (id, name) => ({ ...look(id, name), settings: { ...SETTINGS } });

export const KINDS = [
  {
    id: 'look', name: 'a look', schema: 'look', thing: [],
    good: { ...look('user-a', 'A'), settings: { ...SETTINGS, sceneMappings: look('x', 'X').settings.sceneMappings } },
    keep: (t) => parsePresetFile(t),
  },
  {
    id: 'sequence', name: 'a sequence', schema: 'sequence', thing: ['sequence'],
    good: { format: SEQUENCE_FORMAT, version: 1, sequence: sequence('seq-one', 'One'), presets: [carried('user-b', 'B')] },
    keep: (t) => parseSequenceFile(t),
    inside: [['presets', 0]],
  },
  {
    id: 'setlist', name: 'a set list', schema: 'setlist', thing: [],
    good: {
      format: SETLIST_FORMAT, version: 1, name: 'Friday', show: { logoRevealKeep: true },
      items: [
        { id: 'i1', saved: 'user-b', name: 'B', fade: 4, song, controls: { glow: 0.4, kaleidoscope: 4 }, rides: ['glow', 'spinRpm'] },
        { id: 'i2', sequence: 'seq-one', name: 'One' }, { id: 'i3', look: 'classic', name: 'Classic' },
      ],
      presets: [carried('user-b', 'B')], sequences: [sequence('seq-one', 'One')],
    },
    // Its writer leaves out what the desk has no use for in a file (each item's id, the room's switch), so those come from the reader.
    keep: (t) => {
      const r = readSetListFile(t, () => true);
      const { items } = JSON.parse(writeSetListFile(r.list, [], []));
      return { format: SETLIST_FORMAT, version: 1, name: r.list.name, items: items.map((o, i) => ({ id: r.list.items[i].id, ...o })), presets: r.presets, sequences: r.sequences, show: r.show };
    },
    inside: [['presets', 0], ['sequences', 0]],
  },
  {
    id: 'liquid', name: 'a liquid', schema: 'liquids', thing: ['liquids', 0],
    good: {
      format: 'chromaglass.liquids', version: 1,
      liquids: [
        { id: 'custom-silk', name: 'Silk', color: '#c8d0e0', description: 'Slick.', drop: { size: 3, amount: 1.2, heat: 0.1 }, behaviour: { weight: 0.4, polarity: -0.7, soap: 0.1, body: 0.2, repel: 0.5, acid: 0.3, magnetic: 0.1 } },
        { id: 'custom-tar', name: 'Tar', color: '#101010' },
      ],
    },
    keep: (t) => JSON.parse(writeLiquidFile(readLiquidFile(t, []).liquids)),
  },
  {
    id: 'songshow', name: 'a song show', schema: 'songshow', thing: ['shows', 0],
    good: { kind: 'chromaglass-song-shows', version: 1, shows: [{ id: 'song-1', song, look: { kind: 'saved', id: 'user-c', name: 'C' }, actions, notes: 'Slow.' }], looks: [carried('user-c', 'C')] },
    keep: (t) => { const r = parseFile(t); if (!r.shows) throw new Error('not a song show'); return { kind: 'chromaglass-song-shows', version: 1, shows: r.shows, looks: r.looks }; },
    inside: [['looks', 0]],
  },
];

// A song or a look used twice above is one thing in memory, and spoiling it in one place would spoil it in both.
for (const kind of KINDS) kind.good = JSON.parse(JSON.stringify(kind.good));

/** What the app keeps of a file, or null and its reason when it does not open. */
export function ask(kind, text) {
  try { return { kept: JSON.parse(JSON.stringify(kind.keep(text))) }; } catch (e) { return { kept: null, reason: String(e?.message ?? e) }; }
}

export const isObj = (v) => v !== null && typeof v === 'object';
export const at = (path) => path.join('.');

/**
 * Four settings every look comes out with whatever the file says, because the
 * app works them out: the solver's grid, and the zoom in its two scales (PLAN
 * 58-1). A file that says them has said nothing wrong.
 */
export const WORKED_OUT = new Set(['simResolution', 'plateScale', 'macroMode', 'macroZoom']);

/**
 * Every place where what was written is not what was kept. One way only: what
 * the app adds (an id it made, a default) is not something the file got wrong.
 * Text with nothing in it says nothing, and neither does a liquid's property at
 * nothing, which is how a liquid without it behaves; the app drops both.
 */
export function lost(written, kept, path = []) {
  if (written === '' && kept === undefined) return [];
  if (written === 0 && kept === undefined && path[path.length - 2] === 'behaviour') return [];
  if (!isObj(written)) return written === kept ? [] : [path];
  if (!isObj(kept) || Array.isArray(written) !== Array.isArray(kept)) return [path];
  const parts = Object.keys(written).filter((k) => !WORKED_OUT.has(k));
  // `Object.hasOwn`, or a file's own "constructor" would be found in every block there is.
  return parts.flatMap((k) => (Object.hasOwn(kept, k) || written[k] === '' || path[path.length - 1] === 'behaviour' ? lost(written[k], Object.hasOwn(kept, k) ? kept[k] : undefined, [...path, Array.isArray(written) ? Number(k) : k]) : [[...path, k]]));
}
/** The value at a place. */
export const get = (o, path) => path.reduce((v, k) => v?.[k], o);

/** Every place in a file and what is there, the file itself left out. */
export function* places(v, path = []) {
  if (path.length) yield [path, v];
  if (isObj(v)) for (const k of Object.keys(v)) yield* places(v[k], [...path, Array.isArray(v) ? Number(k) : k]);
}
/** A copy with one place changed; `undefined` takes it out. */
export function put(good, path, value) {
  const o = structuredClone(good);
  let home = o;
  for (const k of path.slice(0, -1)) home = home[k];
  const last = path[path.length - 1];
  if (value === undefined) delete home[last]; else Object.defineProperty(home, last, { value, enumerable: true, configurable: true, writable: true });
  return o;
}
/** As a file: JSON.stringify writes endless as null, and a file can really say 1e999. */
export const write = (o) => JSON.stringify(o, (_, v) => (v === Infinity ? '@endless' : v), 1).replaceAll('"@endless"', '1e999');
