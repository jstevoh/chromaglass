/**
 * An add-on played to a song in Node, by the app's own code (PLAN 61c-3,
 * 61c-4): the file read by the app's reader, the script run in the app's
 * sandbox, and every message put to the guard the show server puts it to.
 *
 * What a real show adds is the time things take. A script that is still busy
 * misses a report, and an answer comes back a few thousandths of a second
 * later. Neither is the same twice, so here nothing takes any time: a report
 * is due every fiftieth of a second of the song, a beat when it lands, and
 * what a script sends is answered before it hears anything else. That order
 * is written out for makers in docs/addons.md, "Trying one", because
 * `kit/try.mjs` has to keep it too.
 */
import { readFileSync } from 'node:fs';
import { HAND_MS } from '../server/assistant.js';
import { createDeviceGuard } from '../server/deviceGuard.js';
import { fromApp } from './addonfiles.mjs';

export const REPORT_MS = 50;
const worked = () => { const c = process.cpuUsage(); return (c.user + c.system) / 1000; };
const DIALS = JSON.parse(readFileSync('kit/dials.json', 'utf8'));

/**
 * The dials as the show server knows them, for a guard on a clock of our own.
 * The assistant's own (server/assistant.js) glide by a timer, which a song
 * played in half a second never sees fire; these are at the same even rate,
 * worked out when they are asked for.
 */
function dialsAt(now, rest) {
  const at = new Map(Object.entries(DIALS).map(([k, d]) => [k, { from: d.default, to: d.default, start: 0, ms: 0 }]));
  for (const [k, v] of Object.entries(rest)) at.set(k, { from: v, to: v, start: 0, ms: 0 });
  const where = (k) => { const g = at.get(k), u = g.ms ? Math.min(1, (now() - g.start) / g.ms) : 1; return u >= 1 ? g.to : g.from + (g.to - g.from) * u; };
  let look = -Infinity;
  const touched = new Map();
  return {
    known: () => true, has: (k) => at.has(k), held: (names) => names.filter((k) => now() - (touched.get(k) ?? -Infinity) < HAND_MS), where, armed: () => false,
    /** The performer's own hand: there at once, and theirs for the next ten seconds, as in the app. */
    hand(to) { for (const [k, v] of Object.entries(to)) { at.set(k, { from: v, to: v, start: 0, ms: 0 }); touched.set(k, now()); } },
    glide(to, seconds) { for (const [k, v] of Object.entries(to)) at.set(k, { from: where(k), to: v, start: now(), ms: Math.min(30, Math.max(0.5, seconds)) * 1000 }); },
    lookTooSoon: () => now() - look < 4000, lookChanged() { look = now(); },
  };
}

/** The app's three pieces. `read` is null while there is no reader (61c-2). */
export async function theApp(reader) {
  const { createSandbox, seedOf, endWords } = await fromApp('addon-play', "export * from './src/addons/sandbox.ts'; export * from './src/addons/words.ts';");
  const read = reader ? (await fromApp('addon-read', "export * from './src/lib/addonFile.ts';")).readAddonFile : null;
  const engine = await WebAssembly.compile(readFileSync('node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm'));

  /**
   * `addon` is an opened file. `song(ms)` gives a feed without its type, and
   * `beats` the tempo. `dials` are its own dials where they are not where the
   * file starts them, `rest` the show's where they are not at their defaults,
   * and `hands` what the performer moves on the way, `[[ms, { dial: value }], …]`.
   * A call has the app's twenty thousandths of a second only when `timed`, and
   * then of the processor's time and not the wall's. A song played in a third
   * of a second has five calls held up in the same ten seconds of it whenever
   * the machine is busy, and a good script was ended as slow for that.
   *
   * Gives every message with its answer; what ended it, if anything did; and,
   * ten times a second, where the dials named in `watch` stood.
   */
  async function play(addon, { song, bpm, ms, dials = {}, rest = {}, hands = [], watch = [], timed = false }) {
    let t = 0;
    const now = () => t;
    const show = dialsAt(now, rest);
    const guard = createDeviceGuard({ dials: show, send() {}, showing: () => true, now });
    const box = await createSandbox({ engine, seed: seedOf(addon.made.id), dials: { ...Object.fromEntries(addon.dials.map((d) => [d.key, d.value])), ...dials }, clock: now, now: timed ? worked : () => 0 });
    const moves = [], track = [];
    let end = null, moved = 0;
    const heard = (turn) => {
      const out = [...turn.out];
      end ??= turn.end;
      while (out.length && !end) {
        const text = out.shift(), answer = guard.hear({ id: 'addon-one', mode: 'play' }, text);
        moves.push({ t, say: JSON.parse(text), answer });
        const next = box.answer(JSON.stringify(answer));
        end ??= next.end;
        out.push(...next.out);
      }
    };
    try {
      heard(box.start(addon.script));
      for (let r = 0, b = 1; !end;) {
        const report = r * REPORT_MS, beat = bpm ? Math.round(b * 60_000 / bpm) : Infinity;
        t = Math.min(report, beat);
        if (t >= ms) break;
        while (hands.length > moved && hands[moved][0] <= t) show.hand(hands[moved++][1]);
        // A beat first, when they are due together: the plate has pressed before the report of it is written.
        if (beat <= report) { heard(box.beat(JSON.stringify({ type: 'beat', t: beat, n: b }))); b++; continue; }
        heard(box.tick(JSON.stringify({ type: 'feed', ...song(report), t: report })));
        if (watch.length && r % 2 === 0) track.push({ t, at: Object.fromEntries(watch.map((k) => [k, show.where(k)])) });
        r++;
      }
    } finally { box.dispose?.(); }
    return { moves, track, end: end ? { t, words: endWords(end.reason, end.detail) } : null };
  }
  return { read, play };
}
