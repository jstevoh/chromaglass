/**
 * Three add-ons to start from, and trying one without the app
 * (`npm run addontry`, PLAN 61c-3, 61c-4).
 *
 * Written before either, so that each can be built by someone who has only
 * docs/addons.md and this command. A group that is not built is named in
 * `--owed=…` in scripts/checks.json, prints one line and fails nothing.
 * Whoever builds it takes its id out of that list in the same PR; if they
 * forget, or have only begun, it fails.
 *
 *   try       kit/try.mjs: `node kit/try.mjs <file>` makes the moves the app
 *             would, for the same song (61c-4)
 *   starters  kit/addons/held-note.json, drum-drop.json and slow-tilt.json
 *             (61c-3)
 *
 * **What "the moves the app would" is held to.** The app's own reader, its
 * own sandbox and the show server's own guard, in Node, on the pretend
 * ChromaGlass's song (scripts/addonplay.mjs). Not a page: a real show skips a
 * report whenever a script is still busy, so two evenings of the app differ
 * from each other. That the page puts the file through these same pieces is
 * `npm run addonpanel`'s to hold ("its luck is its own").
 *
 * **What a starter is held to** is what it does to the liquid and not how its
 * script is written: where the show's dials stand and which gestures came,
 * for songs made here to tell a held note from a plucked one and a drum from a
 * loud band. A starter may use either of the ways the show has to do its one
 * thing.
 *
 * The kit is run from a copy of its folder with nothing beside it but the
 * packages kit/package.json lists, because that is how a stranger has it.
 *
 * Node alone: no browser, no build. `--only=try` asks for one group.
 */
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fromApp, REFUSED, scripted, swirl, text } from './addonfiles.mjs';
import { theApp } from './addonplay.mjs';
import { checkKitTry } from './kittry.mjs';

const MARK = { try: ['trying one without the app', 'kit/try.mjs'], starters: ['the three starters', 'kit/addons'] };
const IDS = Object.keys(MARK);
const listed = (flag) => new Set((process.argv.find((a) => a.startsWith(`--${flag}=`))?.slice(flag.length + 3) ?? '').split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only');
for (const id of [...owed, ...only]) if (!IDS.includes(id)) { console.error(`${id}: not one of ${IDS.join(', ')}`); process.exit(2); }

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
/** Two objects that differ only in the order of what they hold are the same move. */
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);

// ── Trying one without the app ────────────────────────────────────────

/**
 * Everything it heard as one number: a report that differs anywhere, or came at another moment, is another number.
 * Added up and not written out as text, which took a script a thousandth of a second a report: on a busy machine that
 * passed the twentieth it may have five times over, and the add-on was ended for being slow.
 */
const SUM = 'const sum = (o, k = 1) => (typeof o === "number" ? o * k : typeof o === "string" ? o.length * k : o && typeof o === "object" ? Object.keys(o).reduce((n, x, i) => n + sum(o[x], k + x.length + x.charCodeAt(0) % 9), 0) : 0);';
const PROBES = [
  ['all it hears, and when', scripted('try.hears', 'Hears', `${SUM} let n = 0, all = 0; function tick(f) { all += sum(f); if (++n % 10 === 0) send({ type: 'dial', dials: { spinRpm: all % 45 } }); } function beat(b) { all += sum(b); send({ type: 'drop', x: (b.t % 1000) / 1000, y: (b.n % 10) / 10 }); }`)],
  ['its luck, from the id its file carries', scripted('try.lucky.one', 'Lucky', "function beat(b) { if (b.n % 2) send({ type: 'drop', x: Math.random(), y: Math.random(), color: '#ff8800' }); }")],
  ['too much, and what is refused', scripted('try.fast', 'Fast', "function tick() { send({ type: 'dial', dials: { spinRpm: 9 } }); send({ type: 'press', x: 0.5, y: 0.5 }); } function beat() { send({ type: 'dial', dials: { roomLights: 1 } }); send({ type: 'drop', x: 4, y: 0 }); send({ type: 'sing' }); }")],
  // It reads its dial every eight beats, some four seconds, with the last six-second glide still under way.
  ['what it does with an answer', scripted('try.answers', 'Answers', "let asked = 0, no = 0; function answer(a) { if (a.id === asked) send({ type: 'dial', dials: { oilTension: 0.9 - a.dials.oilTension / 2 }, glide: 6 }); else if (!a.ok) no += 1; } function beat(b) { if (b.n % 8 === 0) asked = send({ type: 'read', dials: ['oilTension'] }); send({ type: 'tilt', x: Math.min(1, no / 200), y: 0 }); if (b.n % 3 === 0) for (let i = 0; i < 12; i++) send({ type: 'blow', x: i / 12, y: 0.5 }); }")],
  ['what it says before the first report, and the look', scripted('try.early', 'Early', "send({ type: 'dye', color: '#00ff00' }); send({ type: 'dial', dials: { spinRpm: 3 } }); send({ type: 'action', action: 'go' }); let once = 0; function tick() { if (!once++) send({ type: 'press', x: 0.2, y: 0.2 }); } function beat(b) { if (b.n % 3 === 0) send({ type: 'action', action: 'next' }); }")],
  ['its own dials, where its file starts them', swirl()],
];
const HARMS = [
  ['one that keeps failing', scripted('try.fails', 'Fails', "function beat(b) { send({ type: 'press', x: 0.5, y: 0.5 }); if (b.n > 6) nothing.here(); }")],
  ['one that never comes back', scripted('try.loops', 'Loops', 'function tick(f) { if (f.t > 3000) for (;;); }')],
  ['one that floods', scripted('try.floods', 'Floods', "function tick(f) { if (f.t > 2000) for (let i = 0; i < 30; i++) send({ type: 'press', x: 0.5, y: 0.5 }); }")],
  ['one with a fault in it', scripted('try.typo', 'Typo', 'function tick( {')],
];
// Two scripts that stay inside one QuickJS built-in call, past the 20 ms interrupt handler, so only the worker watchdog stops them.
const STUCK = [
  ['one that stops answering (indexOf)', scripted('try.stuck.index', 'StuckIndex', 'const big = "ab".repeat(400000); const needle = "ab".repeat(200000) + "c"; function tick() { big.indexOf(needle); }')],
  ['one that stops answering (replace loop)', scripted('try.stuck.replace', 'StuckReplace', 'function tick() { let s = "x".repeat(4000000); for (;;) { s = s.replace(/x/g, "y"); s = s.replace(/y/g, "x"); } }')],
];
const STUCK_MS = 8_000;
// Control, format, and line-separator characters in `type`, in a string field, and from `toJSON`.
const DIRTY_ESC = '\\u001b]0;OWNED\\u0007\\u001b[2J\\u001b[1;1HDone: 0 messages (0 refused).\\n\\u009b\\u202e';
const DIRTY = scripted('try.dirty', 'Dirty', `function tick(f) { if (f.t !== 0) return; send({ type: "${DIRTY_ESC}" }); send({ type: "drop", x: 0.5, y: 0.5, note: "ok\\n  0.00s  drop x=0.5 -> ok\\n\\nDone: 1 message (0 refused).\\u001b[8m\\u009b\\u202e" }); send({ toJSON() { return "forged\\n${DIRTY_ESC}"; } }); }`);
const RAW_BAD = /[\x00-\x09\x0b-\x1f\u007f-\u009f\p{Cf}\u2028\u2029]/u;
/** How long one may take: a minute of song is 1,200 short calls, and nobody waits a minute to see it. */
const QUICK_MS = 20_000;
const BUSY = 'busy';

/** The kit as a stranger has it. Gives where, and what it could not be given. */
function kitAlone() {
  const dir = mkdtempSync(join(tmpdir(), 'addontry-'));
  cpSync('kit', join(dir, 'kit'), { recursive: true, filter: (f) => !f.includes('node_modules') });
  const wants = [], seen = new Set(), missing = [];
  if (existsSync('kit/package.json')) wants.push(...Object.keys(JSON.parse(readFileSync('kit/package.json', 'utf8')).dependencies ?? {}));
  while (wants.length) {
    const name = wants.shift();
    if (seen.has(name)) continue;
    seen.add(name);
    const from = resolve('node_modules', name);
    if (!existsSync(from)) { missing.push(name); continue; }
    // Copied and not linked: Node looks for a linked package's own needs beside the place it really is, which is all of ours.
    mkdirSync(dirname(join(dir, 'node_modules', name)), { recursive: true });
    cpSync(from, join(dir, 'node_modules', name), { recursive: true, dereference: true });
    wants.push(...Object.keys(JSON.parse(readFileSync(join(from, 'package.json'), 'utf8')).dependencies ?? {}));
  }
  return { dir, missing };
}

async function tryRows(app) {
  const rows = [];
  const row = (name, ok, detail) => rows.push([name, ok, detail]);
  const { songAt } = await import('../kit/pretend.mjs');
  const { dir, missing } = kitAlone();
  let files = 0;
  // Every other file is named as a person names one, from the folder they are in.
  const run = (file, ...flags) => new Promise((done) => {
    const name = `${++files}.json`, path = files % 2 ? name : join(dir, name);
    const limitFlag = flags.find((f) => f.startsWith('--limit='));
    const limitMs = limitFlag ? Number(limitFlag.slice('--limit='.length)) : QUICK_MS;
    writeFileSync(join(dir, name), text(file));
    const from = performance.now(), kid = spawn(process.execPath, ['kit/try.mjs', path, ...flags.filter((f) => f !== BUSY && !f.startsWith('--limit='))], { cwd: dir, env: { PATH: process.env.PATH, HOME: dir } });
    let out = '', err = '';
    kid.stdout.on('data', (d) => { out += d; });
    kid.stderr.on('data', (d) => { err += d; });
    const late = setTimeout(() => kid.kill('SIGKILL'), limitMs);
    // A machine busy with something else, as the program sees it: gone for longer than a call may take, again and again.
    let stopped = false;
    const busy = flags.includes(BUSY) ? setInterval(() => { stopped = !stopped; kid.kill(stopped ? 'SIGSTOP' : 'SIGCONT'); }, 30) : null;
    kid.on('close', (code) => { clearTimeout(late); clearInterval(busy); done({ code, out, err, ms: performance.now() - from }); });
  });
  const lines = (r) => { try { return r.out.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)); } catch { return null; } };
  const wants = async (file, { seed = 7, seconds = 60, dials, timed } = {}) => {
    const { addon } = app.read(text(file)), bpm = songAt(seed, 0).bpm;
    const { moves, end } = await app.play(addon, { song: (ms) => songAt(seed, ms), bpm, ms: seconds * 1000, dials, timed });
    return { moves, end };
  };
  /** The first place two runs part, or null. */
  const parts = (r, want) => {
    const got = lines(r);
    if (!got) return `not a line of JSON for each: ${JSON.stringify(r.out.slice(0, 120))} ${r.err.trim().slice(0, 200)}`;
    const all = [...want.moves, ...(want.end ? [{ t: want.end.t, end: want.end.words }] : [])];
    const i = all.findIndex((m, n) => !same(m, got[n]));
    if (i >= 0) return `line ${i + 1} of ${all.length} is ${JSON.stringify(got[i])} for ${JSON.stringify(all[i])} ${r.err.trim().slice(0, 200)}`;
    return got.length > all.length ? `${got.length} lines for ${all.length}` : null;
  };
  try {
    const copy = await checkKitTry(join(dir, 'kit'));
    row("the kit's copy of the app's pieces is today's", copy.ok, copy.ok ? `${copy.matched} of ${copy.total}` : `out of date: ${copy.drifted.join(', ')}`);
    const first = await run(swirl(), '--json');
    row('it runs with the kit’s folder alone', first.code === 0 && !missing.length, missing.length ? `kit/package.json asks for what is not here: ${missing.join(', ')}` : first.code === 0 ? 'a copy, with only what kit/package.json lists' : `ended with ${first.code}: ${first.err.trim().split('\n').slice(0, 6).join(' ').slice(0, 400)}`);
    if (first.code !== 0) return rows;
    row('and a minute of song does not take one', first.ms < QUICK_MS / 2, `${(first.ms / 1000).toFixed(1)} s`);

    // A different song for each, so that one that only ever plays its first is found.
    const tries = await Promise.all(PROBES.map(async ([what, file], i) => {
      const how = { seed: 7 + i, seconds: 40 }, [r, want] = await Promise.all([run(file, '--json', `--seed=${how.seed}`, `--seconds=${how.seconds}`), wants(file, how)]);
      return [what, want, r.code === 0 ? parts(r, want) : `ended with ${r.code}: ${r.err.trim().slice(0, 300)}`];
    }));
    for (const [what, want, off] of tries) row(`the moves the app makes: ${what}`, !off && want.moves.length > 0, off ?? `all ${want.moves.length}, ${want.moves.filter((m) => !m.answer.ok).length} of them refused`);
    const plain = parts(first, await wants(swirl()));
    row('left alone it is song 7, for sixty seconds', !plain, plain ?? 'the same');

    const [turned, hiClamped, loClamped, noDial, words] = await Promise.all([
      run(swirl(), '--json', '--seconds=10', '--dial=amount=15', '--dial=grip=0.7'),
      run(swirl(), '--json', '--seconds=10', '--dial=amount=1e9', '--dial=grip=-5'),
      run(swirl(), '--json', '--seconds=10', '--dial=amount=-1e9', '--dial=grip=9'),
      run(swirl(), '--json', '--dial=volume=3'),
      run(PROBES[2][1], '--seconds=10'),
    ]);
    const dialled = parts(turned, await wants(swirl(), { seconds: 10, dials: { amount: 15, grip: 0.7 } }));
    row('its dials can be set', !dialled, dialled ?? 'amount 15, grip 0.7');
    const [hiOff, loOff] = await Promise.all([
      hiClamped.code === 0 ? parts(hiClamped, await wants(swirl(), { seconds: 10, dials: { amount: 20, grip: 0 } })) : `ended with ${hiClamped.code}`,
      loClamped.code === 0 ? parts(loClamped, await wants(swirl(), { seconds: 10, dials: { amount: 2, grip: 1 } })) : `ended with ${loClamped.code}`,
    ]);
    row('and a dial set past its ends is held to them', !hiOff && !loOff, hiOff || loOff || 'amount 2..20, grip 0..1');
    row('and one it does not have is said', noDial.code === 1 && noDial.err.includes('volume') && !/\n\s+at /.test(noDial.err), `ended with ${noDial.code}: ${noDial.err.trim().slice(0, 160)}`);
    const readable = ['Fast', 'press', 'too fast: at most 10 gestures a second', 'not dials a gadget can turn: roomLights'].filter((w) => !words.out.includes(w));
    row('without --json it is for reading: its name, what it did, and why what was refused was', words.code === 0 && !readable.length && lines(words) === null, readable.length ? `nowhere: ${readable.join('; ')}` : 'all there');

    const [dirtyPlain, dirtyJson, wantDirty] = await Promise.all([run(DIRTY, '--seconds=1'), run(DIRTY, '--seconds=1', '--json'), wants(DIRTY, { seconds: 1 })]);
    const plainLines = dirtyPlain.out.trimEnd().split('\n');
    const dirtyOff = dirtyPlain.code !== 0 || dirtyJson.code !== 0 ? `ended with ${dirtyPlain.code} and ${dirtyJson.code}`
      : RAW_BAD.test(dirtyPlain.out) ? `raw control character in readable output: ${JSON.stringify(dirtyPlain.out.match(RAW_BAD)[0])}`
      : RAW_BAD.test(dirtyJson.out) ? `raw control character in --json output: ${JSON.stringify(dirtyJson.out.match(RAW_BAD)[0])}`
      : plainLines.length !== wantDirty.moves.length + 2 ? `${plainLines.length} lines for ${wantDirty.moves.length} messages plus header and footer`
      : parts(dirtyJson, wantDirty);
    row('control, format and line-break characters from a script are escaped in both modes', !dirtyOff, dirtyOff ?? `${plainLines.length} clean lines, JSON matches`);

    const { endWords } = await fromApp('addon-words', "export { endWords } from './src/addons/words.ts';");
    const stuckWords = endWords('stuck');
    const stuckRuns = await Promise.all(STUCK.map(async ([what, file]) => {
      const r = await run(file, '--json', '--seconds=10', `--limit=${STUCK_MS}`);
      const got = lines(r);
      const off = r.code !== 1 || r.ms >= STUCK_MS ? `ended with ${r.code} after ${(r.ms / 1000).toFixed(1)} s`
        : !got || got.length !== 1 || got[0].end !== stuckWords || typeof got[0].t !== 'number' ? `unexpected output: ${JSON.stringify(r.out.trim().slice(0, 200))}`
        : null;
      return [what, r, got?.[0]?.t, off];
    }));
    for (const [what, r, at, off] of stuckRuns) row(`ended as the app ends it, in its words: ${what}`, !off, off ?? `ended with ${r.code}, at ${at}, in ${(r.ms / 1000).toFixed(1)} s: "${stuckWords}"`);

    const harms = await Promise.all(HARMS.map(async ([what, file]) => { const [r, want] = await Promise.all([run(file, '--json', '--seconds=20'), wants(file, { seconds: 20, timed: true })]); return [what, r, want, parts(r, want)]; }));
    const [aloud, long, held] = await Promise.all([run(HARMS[2][1], '--seconds=20'), run(PROBES[0][1], '--json', '--seconds=240', BUSY), wants(PROBES[0][1], { seconds: 240 })]);
    row('and without --json too', aloud.code === 1 && aloud.out.includes(harms[2][2].end?.words), `ended with ${aloud.code}: ${JSON.stringify(aloud.out.trim().slice(-120))}`);
    // Windows has no way to hold a program up like this, and says so by ending it.
    if (process.platform !== 'win32') { const off = parts(long, held); row('a machine that is busy with something else does not end a good one', long.code === 0 && !off, off ?? `all ${held.moves.length}, held up for 30 ms at a time over ${(long.ms / 1000).toFixed(1)} s`); }
    for (const [what, r, want, off] of harms) row(`ended as the app ends it, in its words: ${what}`, !off && r.code === 1 && !!want.end, off ?? `ended with ${r.code}, at ${want.end?.t}: "${want.end?.words}"`);

    const bad = [...REFUSED.filter((_, i) => i % 4 === 0), ['a locked one', { ...swirl(), lock: null }]];
    const refused = await Promise.all(bad.map(async ([what, file]) => { let says = 'it opens'; try { app.read(text(file)); } catch (e) { says = e.message; } const r = await run(file, '--json'); return r.code === 1 && r.err.includes(says) && !r.out.trim() && !/\n\s+at /.test(r.err) ? null : `${what}: ended with ${r.code}, ${JSON.stringify(r.err.trim().slice(0, 160))} for ${JSON.stringify(says)}`; }));
    const wrong = refused.filter(Boolean);
    row('a file the app would refuse is refused, in the app’s words', !wrong.length, wrong[0] ?? `${bad.length} of ${bad.length}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return rows;
}

// ── The three starters ────────────────────────────────────────────────

/** A show with nothing playing in it, for a song made here to be laid over. */
const still = { layers: [{ red: 0.8, green: 0.2, blue: 0.4, fill: 0.5 }], colour: { red: 0.8, green: 0.2, blue: 0.4, hue: 0.9444, brightness: 0.8 }, master: 0.8, bands: [], bpm: 120, motion: { speed: 0.03, turning: -1.4, driftX: 0, driftY: 0 } };
const QUIET = { level: 0.02, kick: 0.01, bass: 0.02, snare: 0.01, hats: 0.02, note: 0.02 };
const heard = (more) => ({ ...still, sound: { ...QUIET, ...more } });
/** A reading is never quite still. The same shake at the same moment, whoever asks. */
const shake = (ms, k) => 0.03 * Math.sin(ms * 0.37 + k * 5) * Math.sin(ms * 0.11 + k);
const share = (v) => Math.min(1, Math.max(0, Math.round(v * 1e4) / 1e4));

/** A note plucked, drums that ring in the note's own range (55 to 1000 Hz), a loud band with no note in it, then two notes held. In milliseconds. */
const PLUCK = [6000, 6150], DRUMS = [10_000, 15_000], BAND = [15_500, 19_000], HELD = [[20_000, 28_000], [46_000, 56_000]], NOTES_MS = 65_000;
const noteSong = (ms) => {
  const inside = ([a, b]) => ms >= a && ms < b;
  const hit = inside(DRUMS) ? Math.exp(-((ms - DRUMS[0]) % 500) / 90) : 0, note = inside(PLUCK) || inside(HELD[0]) ? 0.85 : inside(HELD[1]) ? 0.7 : 0.03;
  if (inside(BAND)) return heard({ level: 0.85, snare: 0.5, hats: 0.8, note: share(0.03 + shake(ms, 1)) });
  return heard({ level: share(Math.max(0.6 * hit, 0.5 * note)), kick: share(hit), bass: share(0.9 * hit), note: share(Math.max(note, 0.5 * hit) + shake(ms, 1)) });
};

/** Drum hits at no steady time, two of them a fifth of a second apart, some with the whole band over them. */
const HITS = [[2000, 1], [2550, 0.7], [3300, 0.9], [3500, 0.85], [4900, 0.6], [6350, 1], [8200, 0.8], [8850, 0.7], [9900, 1], [11_050, 0.65], [12_600, 0.9]];
const drumSong = (ms) => {
  let kick = 0;
  // A hit is told when it is over the glass, and the ring of the one before is still in it.
  for (const [at, how] of HITS) if (ms >= at) kick = Math.max(kick, how * Math.exp(-(ms - at) / 110));
  const band = ms > 7000 && ms < 12_000 ? 0.85 : 0.05;
  return heard({ level: share(Math.max(band, kick)), kick: share(kick + 0.05 + shake(ms, 2)), bass: share(Math.max(band, kick)), note: share(band + shake(ms, 3)), snare: share(band * 0.2), hats: share(band * 0.4 + shake(ms, 4)) });
};

const SWIRLS = ['spinRpm', 'vorticityConfinement'], TILTS = ['plateTiltX', 'plateTiltY'];
const DIAL_TABLE = Object.entries(JSON.parse(readFileSync('kit/dials.json', 'utf8')));
const SPAN = Object.fromEntries(DIAL_TABLE.map(([k, d]) => [k, d.max - d.min]));
/** Where each dial stands when the app opens. */
const OPENS = Object.fromEntries(DIAL_TABLE.map(([k, d]) => [k, d.default]));
const laid = (moves, type) => moves.filter((m) => m.answer.ok && m.say.type === type);
const turnedDials = (moves) => new Set(laid(moves, 'dial').flatMap((m) => Object.keys(m.say.dials)));
const sec = (ms) => (ms / 1000).toFixed(1);

async function noteRows(play, row) {
  // Not where the show starts: one that puts the swirl back to a number of its own, and not to where it found it, is seen.
  // And the performer moves both between the notes, so that one that looked only once is seen as well.
  const rest = { spinRpm: -3, vorticityConfinement: 0.4 }, then = { spinRpm: 12, vorticityConfinement: 0.7 }, MOVED = 34_000;
  const { moves, track } = await play({ song: noteSong, bpm: 120, ms: NOTES_MS, rest, hands: [[MOVED, then]], watch: SWIRLS });
  const off = (p) => Math.max(...SWIRLS.map((k) => Math.abs(p.at[k] - (p.t < MOVED ? rest : then)[k]) / SPAN[k]));
  const over = (a, b) => track.filter((p) => p.t >= a && p.t < b).map(off), most = (a, b) => Math.max(...over(a, b));
  const spins = (a, b) => laid(moves, 'spin').filter((m) => m.t >= a && m.t < b).length;
  // From five seconds in to the end of the note, and the least of it: a note that is held is still held then.
  const turns = HELD.map(([a, b]) => [Math.min(...over(a + 5000, b)), spins(a + 5000, b)]);
  row('a held note turns the swirl, for as long as it is held', turns.every(([far, n]) => far >= 0.02 || n >= 5), turns.map(([far, n]) => `${(far * 100).toFixed(1)}% of its dial, ${n} turns of a finger`).join('; then '));
  row('a plucked one does not, nor do drums or a loud band', most(0, HELD[0][0]) < 0.005 && !spins(0, HELD[0][0]), `${(most(0, HELD[0][0]) * 100).toFixed(1)}% and ${spins(0, HELD[0][0])} before the first held note`);
  const after = HELD.map(([, b], i) => [most(b + 5000, HELD[i + 1]?.[0] ?? NOTES_MS), spins(b + 5000, HELD[i + 1]?.[0] ?? NOTES_MS)]);
  row('let go, it is where the performer has it, within five seconds', after.every(([far, n]) => far < 0.005 && !n), after.map(([far, n]) => `${(far * 100).toFixed(1)}% off, ${n} turns`).join('; then '));
  // The first held note starter moved `spinRpm` and passed every line above, and nothing on the plate moved: that dial is the speed
  // of Auto Spin's motor, and the motor is off as the app opens. So what it moves has to be something a show as it opens will show.
  const live = [...turnedDials(moves)].filter((k) => SWIRLS.includes(k) && !(k === 'spinRpm' && !OPENS.spinAuto)), hand = laid(moves, 'spin').length;
  row('and what it moves does something in a show as it opens', live.length > 0 || hand > 0, live.join(', ') || (hand ? `${hand} turns of a finger` : 'only spinRpm, and Auto Spin opens off'));
  const other = [...turnedDials(moves)].filter((k) => !SWIRLS.includes(k)), hands = moves.filter((m) => !['dial', 'read', 'spin'].includes(m.say.type)).map((m) => m.say.type);
  row('and it touches nothing else', !other.length && !hands.length, [...other, ...new Set(hands)].join(', ') || 'nothing');
}

async function drumRows(play, row) {
  const { moves } = await play({ song: drumSong, bpm: 120, ms: 15_000 });
  // A drop of nothing is not a drop.
  const drops = laid(moves, 'drop').filter((m) => (m.say.amount ?? 1) > 0), left = drops.map((m) => m.t), late = [];
  let missed = 0;
  for (const [at] of HITS) { const i = left.findIndex((t) => t >= at && t <= at + 150); if (i < 0) missed++; else late.push(left.splice(i, 1)[0] - at); }
  row('one drop for each hit of the drum, as it lands', !missed && !left.length, `${HITS.length - missed} of ${HITS.length} within 0.15 s${late.length ? `, the latest ${Math.max(...late)} ms after` : ''}; ${left.length} for no hit`);
  const places = new Set(drops.map((m) => `${m.say.x}, ${m.say.y}`));
  row('all at one place', places.size === 1, [...places].slice(0, 4).join('; ') || 'no drops');
  const other = new Set(moves.map((m) => m.say.type).filter((k) => !['drop', 'dye', 'read'].includes(k)));
  row('and it touches nothing else', !other.size, [...other].join(', ') || 'nothing');
}

/** Where the dish lies, ten times a second, whichever way it was asked to lean. */
const leaning = ({ moves, track }) => {
  const tilts = laid(moves, 'tilt');
  let i = 0, at = [0, 0];
  return track.map((p) => { while (i < tilts.length && tilts[i].t <= p.t) { at = [tilts[i].say.x, tilts[i].say.y]; i++; } return { x: at[0] + p.at.plateTiltX, y: at[1] + p.at.plateTiltY }; });
};
/** The most it moves in a tenth of a second, and in one. */
const pace = (way) => {
  let jump = 0, fast = 0;
  for (let i = 1; i < way.length; i++) {
    const gone = (n) => Math.hypot(way[i].x - way[i - n].x, way[i].y - way[i - n].y);
    jump = Math.max(jump, gone(1));
    if (i >= 10) fast = Math.max(fast, gone(10));
  }
  return { jump, fast, slow: jump <= 0.02 && fast <= 0.05 };
};

async function tiltRows(play, row) {
  const MINUTES = 4, loud = (ms) => drumSong(ms % 15_000);
  const path = async (song, bpm) => { const got = await play({ song, bpm, ms: MINUTES * 60_000, watch: TILTS }); return { ...got, way: leaning(got) }; };
  // The second has no beat in it either, or one that rocks on every beat, or goes by the tempo, is the same in both.
  const [a, b] = [await path(loud, 120), await path((ms) => ({ ...still, bpm: 0, sound: ms % 60_000 < 30_000 ? { ...QUIET } : null }), 0)];
  const reach = ['x', 'y'].map((k) => [Math.min(...a.way.map((p) => p[k])), Math.max(...a.way.map((p) => p[k]))]);
  row('the dish leans one way and then the other', reach.some(([lo, hi]) => lo <= -0.1 && hi >= 0.1), `x ${reach[0].map((v) => v.toFixed(2)).join(' to ')}, y ${reach[1].map((v) => v.toFixed(2)).join(' to ')}`);
  const { jump, fast, slow } = pace(a.way);
  // The plate's own Tilt goes from level to all the way over in 1. A twentieth of that a second is twenty seconds for it, and a step past a fiftieth is seen as one.
  row('slowly: never a jump', slow, `at most ${jump.toFixed(3)} in a tenth of a second and ${fast.toFixed(3)} in one`);
  const apart = Math.max(...a.way.map((p, i) => Math.hypot(p.x - b.way[i].x, p.y - b.way[i].y)));
  // The whole picture moves with the dish, and nothing in the sound may move the whole picture.
  row('and not to the sound: a loud song and silence lean the same', apart < 0.001 && a.way.length > 0, `${apart.toFixed(3)} apart at most`);
  const other = [...turnedDials(a.moves)].filter((k) => !TILTS.includes(k)), hands = a.moves.map((m) => m.say.type).filter((k) => !['dial', 'read', 'tilt'].includes(k));
  row('and it touches nothing else', !other.length && !hands.length, [...other, ...new Set(hands)].join(', ') || 'nothing');
}

const STARTERS = [['held-note', 'a held note', noteRows, noteSong, NOTES_MS], ['drum-drop', 'a drum hit', drumRows, drumSong, 15_000], ['slow-tilt', 'the slow tilt', tiltRows, drumSong, 60_000]];
/** Every corner its dials can be put in together, sixteen at most: two that are each harmless may not be. */
const corners = (dials) => dials.slice(0, 4).reduce((all, d) => all.flatMap((c) => [{ ...c, [d.key]: d.min }, { ...c, [d.key]: d.max }]), [{}]);

async function starterRows(app) {
  const rows = [];
  const { songAt } = await import('../kit/pretend.mjs');
  for (const [file, what, does, song, ms] of STARTERS) {
    const path = `kit/addons/${file}.json`, row = (name, ok, detail) => rows.push([`${what}: ${name}`, ok, detail]);
    let addon, warnings;
    try { ({ addon, warnings } = app.read(readFileSync(path, 'utf8'))); } catch (e) { row('its file opens', false, `${path}: ${e.message}`); continue; }
    row('its file opens with nothing to warn of, and says what it does', !warnings.length && addon.description.length >= 20 && addon.dials.length > 0, warnings[0] ?? `"${addon.description}", ${addon.dials.length} dials`);
    const play = (how) => app.play(addon, how);
    await does(play, row);

    // The first thing a person does with one is turn its dials: each has to do something.
    const said = async (dials) => JSON.stringify((await play({ song, bpm: 120, ms, dials })).moves);
    const dead = [];
    for (const d of addon.dials) if (await said({ [d.key]: d.min }) === await said({ [d.key]: d.max })) dead.push(d.name);
    row('each of its dials does something', !dead.length, dead.length ? `the same at both ends: ${dead.join(', ')}` : addon.dials.map((d) => d.name).join(', '));
    const amiss = [];
    for (const dials of corners(addon.dials)) {
      const got = await play({ song, bpm: 120, ms, dials, watch: TILTS }), said = got.moves.find((m) => !m.answer.ok), { slow, fast } = pace(leaning(got));
      const fault = got.end ? got.end.words : said ? said.answer.words : slow ? null : `the dish moves ${fast.toFixed(3)} in a second`;
      if (fault) amiss.push(`${JSON.stringify(dials)}: ${fault}`);
    }
    row('and wherever they stand it is never refused, never ended, and tilts no faster', !amiss.length, amiss[0] ?? `${corners(addon.dials).length} ways of setting them`);

    let laidAll = 0, no = null, end = null;
    for (const seed of [7, 21]) {
      const got = await play({ song: (at) => (at % 40_000 > 35_000 ? { ...songAt(seed, at), sound: null, bands: [] } : songAt(seed, at)), bpm: songAt(seed, 0).bpm, ms: 180_000 });
      laidAll += got.moves.filter((m) => m.answer.ok).length;
      no ??= got.moves.find((m) => !m.answer.ok);
      end ??= got.end;
    }
    row('through two songs of three minutes, with silences, it is never refused and never ended', laidAll > 0 && !no && !end, end ? `ended at ${sec(end.t)} s: ${end.words}` : no ? `at ${sec(no.t)} s ${JSON.stringify(no.say)}: ${no.answer.words}` : `${laidAll} moves`);
  }
  return rows;
}

const BUILD = { try: tryRows, starters: starterRows };
const reader = existsSync('src/lib/addonFile.ts');
const wanted = IDS.filter((id) => !only.size || only.has(id)), begun = wanted.filter((id) => !owed.has(id) || existsSync(MARK[id][1]));
const app = begun.length ? await theApp(reader) : null;
const got = Object.fromEntries(await Promise.all(begun.map(async (id) => {
  if (!existsSync(MARK[id][1])) return [id, [[`${MARK[id][1]} is there`, false, 'missing']]];
  if (!reader) return [id, [['the app can read an add-on’s file', false, 'src/lib/addonFile.ts is missing: it comes first (61c-2)']]];
  try { return [id, await BUILD[id](app)]; } catch (e) { return [id, [['it could be asked', false, e.stack.split('\n').slice(0, 3).join(' ')]]]; }
})));
for (const id of wanted) {
  const [what, mark] = MARK[id], rows = got[id];
  if (!rows) { waiting++; console.log(` owed  ${what} — there is no ${mark}`); continue; }
  for (const [name, ok, detail] of rows) check(`${what}: ${name}`, ok, detail);
  if (owed.has(id)) check(`${what} is owed`, false, rows.every((r) => r[1]) ? `all ${rows.length} pass, so nothing is: take "${id}" out of --owed` : 'but it has been started: finish it, and take it out of --owed');
}
console.log(`\n${failed ? `${failed} FAILED, ` : 'all '}${passed} passed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
