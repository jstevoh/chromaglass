/*
 * The small words the engine's seam carries, each run on its own (PLAN
 * 50d-5c-1, 50d-5e-5, 50d-5e-6b, 50d-5e-6c). Node only, about a second.
 *
 *   npm run seamwords
 *
 * An engine in a web worker has no React, no screen and no window events. Four
 * things the page's plate got for nothing were lent to it, frozen, or missing:
 *
 *   1. what became of the plate's device. The engine called three React
 *      setters the component lent it. It says one word now (`TellDevice`),
 *      and the page turns the word into its setters. Checked: each word
 *      reaches its own setter and no other, no engine file names a setter,
 *      and the worker's host posts two of the words and answers the third
 *      itself;
 *   2. what the screen can show. The worker's `matchMedia` answered for ever
 *      as the page had when the plate opened, so a window dragged to an HDR
 *      projector kept the laptop's range. Checked: the page tells all its
 *      answers when one changes, the worker's lists turn and fire, the real
 *      `probeScreen` reads the new screen, and a list whose answer did not
 *      change says nothing. Control: the answers as they were at the open;
 *   3. the page's own events (the tab hidden, a licence bought, the screen, a
 *      hand's knock) as they are watched and posted, and let go of;
 *   4. the operator's own knock. A room's microphone hears the click of the
 *      hand on the glass, and the page takes that out of the beat by marking
 *      each gesture. The worker's ear had no marks, so it left a room's
 *      readings to the page's slower road. Checked on the worker's ear and
 *      the Mac app's: a marked knock is no kick, a kick with no hand near it
 *      is one, a mark that arrives after the knock and before the frame still
 *      takes it out, and what the frame counts by (`at`) goes back to the
 *      kick before. Controls: a reader with no marks, and one that judges
 *      only as the reading arrives, both let the knock through;
 *   5. every reading. The page's bands reached a worker ten times a second,
 *      the rate React's meters are drawn at. Checked on the function the ear
 *      hands out: a plate that asks for every reading gets each one and the
 *      ear's stop, and one that does not gets the view's.
 *
 * Not here: the same on a real worker page (`npm run engineworker`, main's
 * Mac shard), and a window really dragged between two screens, which needs
 * two screens.
 */
import { readFileSync } from 'node:fs';
import { watchPage, isPageWord } from '../src/components/pageWords.ts';
import { watchMedia, pageGlobals, installPageGlobals } from '../src/engine/workerGlobals.ts';
import { makeWorkerEar } from '../src/engine/workerEar.ts';
import { makeMacEar } from '../src/engine/macEar.ts';
import { probeScreen } from '../src/lib/screenRange.ts';
import { EarWorkletReadings } from '../src/lib/earWorkletReadings.ts';
import { HandSounds, HAND_HEARD_FOR_S } from '../src/lib/handSounds.ts';
import { SOURCE_NAMES } from '../src/lib/audioFeatures.ts';
import { createEarView, earNews } from '../src/hooks/useEarView.ts';

let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
};

/** A stand-in clock in ms: the ears, the marks and the worker's globals all read `performance.now`. */
let T = 1000;
Object.defineProperty(globalThis.performance, 'now', { value: () => T, configurable: true, writable: true });

// The page's half reaches the engine's mount, whose modules read WebGPU's flag names as they load: any numbers do, nothing here draws.
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUColorWrite ??= { RED: 1, GREEN: 2, BLUE: 4, ALPHA: 8, ALL: 15 };
const { hearDevice } = await import('../src/components/plateHost.ts');

const code = (p) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').replace(/\s+/g, ' ');

// ------------------------------------------------------------ 1. the device's words
console.log('\n1. what became of the plate\'s device, said in one word');
{
  const said = [];
  let epoch = 4;
  const device = hearDevice({
    setFailure: (f) => said.push(['failure', f]),
    setLost: (l) => said.push(['lost', l]),
    setEpoch: (next) => { epoch = next(epoch); said.push(['epoch', epoch]); },
  });
  const failure = { failure: 'no-adapter', detail: 'none here' };
  const after = (word) => { said.length = 0; device(word); return JSON.stringify(said); };
  const got = [after({ type: 'failure', failure }), after({ type: 'failure', failure: null }), after({ type: 'lost', lost: true }), after({ type: 'lost', lost: false }), after({ type: 'rebuild' })];
  const want = [[['failure', failure]], [['failure', null]], [['lost', true]], [['lost', false]], [['epoch', 5]]].map((x) => JSON.stringify(x));
  check('each word reaches its own setter with its value, and no other', got.join() === want.join(), got.join(' '));

  // The setters' names, whole words, in the engine's code with its comments out.
  const SETTER = /\b(setGpuFailure|setGlLost|setGlEpoch|setFailure|setLost|setEpoch)\b/;
  const FILES = ['mount', 'start', 'guards', 'gpuState', 'workerHost'].map((f) => `src/engine/${f}.ts`);
  const naming = FILES.filter((f) => SETTER.test(code(f)));
  const speaks = ['mount', 'start', 'guards'].filter((f) => !/\btellDevice\b/.test(code(`src/engine/${f}.ts`)));
  check('no engine file names a React setter, and the three that see the device say the word', naming.length === 0 && speaks.length === 0,
    `${naming.join(', ') || 'none names one'}${speaks.length ? `; silent: ${speaks.join(', ')}` : ''}`);
  check('control: the line the engine had before is caught', SETTER.test('gpu.retryTimer = setTimeout(() => setGlEpoch((n) => n + 1), wait);'));
  check('the worker\'s host mounts again itself on `rebuild` and posts the other two',
    code('src/engine/workerHost.ts').includes("device: (word) => { if (word.type === 'rebuild') setTimeout(remount, 0); else post(word); },"));
  check('the page\'s plate hands a posted word to the same reader', code('src/components/plateWorker.ts').includes("case 'failure': case 'lost': calls.device(m); return;"));
}

// ------------------------------------------------------------ a page to stand in for the real one
/** A window whose screen can change: `turn` gives new answers and tells each list whose answer changed, as a browser does. */
function fakePage(media) {
  const win = new EventTarget();
  // Node's EventTarget takes a bare `true` for capture when it adds a listener and not when it removes one, so
  // the pair every browser matches never lets go there. The options form is read the same both ways.
  const letGo = win.removeEventListener.bind(win);
  win.removeEventListener = (type, fn, o) => letGo(type, fn, typeof o === 'boolean' ? { capture: o } : o);
  const lists = [];
  win.matchMedia = (q) => {
    const l = new EventTarget();
    Object.defineProperty(l, 'matches', { get: () => !!media[q] });
    l.was = !!media[q];
    lists.push(l);
    return l;
  };
  win.location = { search: '', href: 'https://example.test/' };
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  return {
    win, doc,
    turn(next) { media = { ...media, ...next }; for (const l of lists) { if (l.was !== l.matches) { l.was = l.matches; l.dispatchEvent(new Event('change')); } } },
  };
}
const LAPTOP = { '(dynamic-range: high)': false, '(color-gamut: p3)': true, '(pointer: coarse)': false, '(any-pointer: fine)': true };

// ------------------------------------------------------------ 2a. the page tells its screen
console.log('\n2. what the screen can show');
let told = null;
{
  const p = fakePage(LAPTOP);
  globalThis.window = p.win;
  const words = [];
  const stop = watchMedia((m) => words.push(m));
  const quiet = words.length;
  p.turn({ '(dynamic-range: high)': true });
  told = words[0];
  check('a window moved to an HDR screen tells the engine all four answers, once', quiet === 0 && words.length === 1
    && JSON.stringify(told) === JSON.stringify({ ...LAPTOP, '(dynamic-range: high)': true }), JSON.stringify(told));
  stop();
  p.turn({ '(dynamic-range: high)': false });
  check('a plate that is gone is told nothing more', words.length === 1, `${words.length} told`);
}

// ------------------------------------------------------------ 3. the page's events
console.log('\n3. the page\'s own events, posted');
{
  const p = fakePage(LAPTOP);
  globalThis.window = p.win;
  globalThis.document = p.doc;
  const posted = [];
  const stop = watchPage((m) => posted.push(m));
  const fire = (target, type, extra = {}) => { const e = new Event(type); for (const [k, v] of Object.entries(extra)) Object.defineProperty(e, k, { value: v }); target.dispatchEvent(e); };
  const each = () => {
    posted.length = 0;
    p.doc.visibilityState = 'hidden'; fire(p.doc, 'visibilitychange');
    fire(p.win, 'chromaglass:license-changed');
    fire(p.win, 'cg-license-changed');
    p.turn({ '(color-gamut: p3)': !p.win.matchMedia('(color-gamut: p3)').matches });
    fire(p.win, 'pointerdown', { timeStamp: 2500, pointerType: 'touch' });
    fire(p.win, 'pointerup', { timeStamp: 2600, pointerType: 'touch' }); // a finger lifting is silent
    fire(p.win, 'pointerup', { timeStamp: 2700, pointerType: 'mouse' });
    fire(p.win, 'keydown', { timeStamp: 2800, repeat: false });
    fire(p.win, 'keydown', { timeStamp: 2850, repeat: true }); // a held key sounds once
    fire(p.win, 'keyup', { timeStamp: 2900 });
    return posted.map((m) => m.type).join();
  };
  const types = each();
  check('the tab, the licence (both its names), the screen and each gesture that sounds are posted', types === 'visibility,license,license,media,handMark,handMark,handMark,handMark', types);
  const marks = posted.filter((m) => m.type === 'handMark').map((m) => m.at);
  check('a mark carries when the hand landed, in seconds, not when it was handled', marks.join() === '2.5,2.7,2.8,2.9', marks.join(', '));
  check('the tab\'s state goes with its word', posted[0].visibility === 'hidden', posted[0].visibility);
  check('every one of them is the page\'s own word to a worker, sent outside the desk\'s lane', posted.every(isPageWord) && !isPageWord({ type: 'settings' }));
  stop();
  const late = each();
  check('a plate that is gone posts nothing more', late === '', late || 'none');
}

// ------------------------------------------------------------ 4. the operator's own knock
console.log('\n4. the operator\'s own knock in a room\'s microphone');
{
  const quiet = () => ({ hit: false, strength: 0, at: null, last: 0 });
  /** One reading off the audio thread: a kick at `kick` seconds, or none. The context's clock is the page's here. */
  const message = (t, hops, kick, room) => {
    const onsets = Object.fromEntries(SOURCE_NAMES.map((n) => [n, quiet()]));
    if (kick !== null) onsets.kick = { hit: true, strength: 0.8, at: kick, last: kick };
    return { reading: { time: t, onsets, beat: null }, t, hops, room };
  };
  const port = () => ({ close() {}, onmessage: null });

  /**
   * One run on the worker's ear: an earlier kick heard at 1.00 s and taken by a frame,
   * then a hit at 2.00 s. `mark` says when the hand's mark gets there: 'before' the
   * hit's reading, 'after' it and before the frame, or not at all.
   */
  const worker = ({ mark, room = true }) => {
    T = 900;
    const ear = makeWorkerEar(() => ({ overall: 0.3 }));
    const p = port();
    ear.port(p);
    p.onmessage({ data: message(0.9, 1, null, room) });
    T = 1010; p.onmessage({ data: message(1.01, 2, 1.0, room) });
    const first = ear.hear().features.onsets.kick;
    T = 2010;
    if (mark === 'before') ear.hand(1.99);
    p.onmessage({ data: message(2.01, 3, 2.0, room) });
    if (mark === 'after') ear.hand(1.99);
    const kick = ear.hear().features.onsets.kick;
    ear.close();
    return { first, hit: kick.hit, at: kick.at };
  };
  const near = (a, b) => a !== null && Math.abs(a - b) < 1e-6;
  const show = (r) => `hit ${r.hit}, at ${r.at?.toFixed(2)}`;
  const kept = worker({ mark: 'none' });
  check('worker: a kick with no hand near it is a kick (and so was the one before)', kept.first.hit && near(kept.first.at, 1) && kept.hit && near(kept.at, 2), show(kept));
  const before = worker({ mark: 'before' });
  check('worker: a marked knock is no kick, and the frame still reads the kick before', !before.hit && near(before.at, 1), show(before));
  const after = worker({ mark: 'after' });
  check('worker: a mark that comes after the knock and before the frame takes it out too', !after.hit && near(after.at, 1), show(after));
  const track = worker({ mark: 'before', room: false });
  check('worker: a track\'s kick is kept however the hand moves (no microphone, no knock)', track.hit && near(track.at, 2), show(track));

  // The controls, on the reader itself: one with no marks, and one that judges only as the reading arrives, as it did.
  class OnArrival extends EarWorkletReadings { publish(p, n) { p.arrived = NaN; return super.publish(p, n); } }
  const reader = (r, late) => {
    r.receive(message(0.9, 1, null, true), 0.9, true);
    r.receive(message(2.01, 2, 2.0, true), 2.01, true);
    late?.mark(1.99);
    return r.take().onsets.kick.hit;
  };
  const h1 = new HandSounds(), h2 = new HandSounds();
  const deaf = reader(new EarWorkletReadings(null)), early = reader(new OnArrival(h1), h1), now = reader(new EarWorkletReadings(h2), h2);
  check('controls: a reader with no marks lets the knock through, and so does one that judges only on arrival when the mark is late', deaf && early && !now,
    `no marks ${deaf}, on arrival ${early}, as it is ${now}`);
  const edge = new HandSounds(); edge.mark(5);
  check('a hand covers what is heard up to a quarter second after it, and nothing before it', edge.covers(5) && edge.covers(5 + HAND_HEARD_FOR_S) && !edge.covers(5.26) && !edge.covers(4.99), `${HAND_HEARD_FOR_S} s`);

  // The Mac's ear: read on the page beside the page's marks, sent as each reading comes, so the mark must be there first.
  const mac = (marked, room) => {
    T = 900;
    const hands = new HandSounds(), out = [];
    const ear = makeMacEar((m) => out.push(m), () => T, () => 0, hands);
    const p = port();
    ear.port(p);
    ear.page({ type: 'ear', at: T, bands: { overall: 0.3 }, reading: null });
    p.onmessage({ data: message(0.9, 1, null, room) });
    T = 2010;
    if (marked) hands.mark(1.99);
    p.onmessage({ data: message(2.01, 2, 2.0, room) });
    ear.close();
    return { n: out.length, hit: !!out.at(-1)?.reading?.onsets.kick.hit };
  };
  const m0 = mac(false, true), m1 = mac(true, true), m2 = mac(true, false);
  check('Mac: a room\'s readings go to the helper as a track\'s do, a kick kept and a marked knock taken out',
    m0.n === 2 && m0.hit && m1.n === 2 && !m1.hit && m2.n === 2 && m2.hit, `sent ${m0.n}, ${m1.n}, ${m2.n}; kick ${m0.hit}, knock ${m1.hit}, a track's ${m2.hit}`);
}

// ------------------------------------------------------------ 5. every reading
console.log('\n5. every reading, or the meters\' ten a second');
{
  const { view, publish } = createEarView();
  const readers = new Set();
  const onReading = (fn) => { readers.add(fn); return () => readers.delete(fn); };
  let all = 0, ten = 0;
  const stopAll = earNews(view, onReading, () => all++, true);
  const stopTen = earNews(view, onReading, () => ten++);
  // One second of an ear at 60 readings, the view told every sixth, as useAudioAnalyzer does.
  for (let i = 0; i < 60; i++) { const a = { overall: i }; for (const fn of readers) fn(a); if (i % 6 === 0) publish(a); }
  check('a plate that asks for every reading hears 60 of 60, each once; one that does not hears the view\'s 10', all === 60 && ten === 10, `${all} and ${ten}`);
  publish(null);
  check('the ear\'s stop, which is no reading, reaches both', all === 61 && ten === 11, `${all} and ${ten}`);
  stopAll(); stopTen();
  publish({ overall: 1 }); publish(null);
  check('let go of, neither hears more', readers.size === 0 && all === 61 && ten === 11, `${readers.size} left listening`);
  check('the component asks for every reading only when its engine is in a worker', /everyReading: inWorker,/.test(code('src/components/LiquidVisualizer.tsx')));
}

// ------------------------------------------------------------ 2b. the worker reads the new screen
// Last, because it puts the worker's own window, document and clock over this process's.
console.log('\n2, on the worker\'s side. The answers turn');
{
  const p = fakePage(LAPTOP);
  Object.assign(globalThis, { window: p.win, document: p.doc, location: { href: 'https://example.test/' }, innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2, requestAnimationFrame: () => 0 });
  globalThis.localStorage = { length: 0, key: () => null, getItem: () => null };
  const opened = pageGlobals();
  const g = installPageGlobals(opened, () => {});
  const range = window.matchMedia('(dynamic-range: high)'), gamut = window.matchMedia('(color-gamut: p3)');
  let rangeSaid = 0, gamutSaid = 0;
  range.addEventListener('change', () => rangeSaid++);
  gamut.addEventListener('change', () => gamutSaid++);
  const was = probeScreen();
  g.media(told);
  const is = probeScreen();
  check('the real probe reads the laptop at the open and the projector after the word', !was.dynamicHigh && was.gamutP3 && is.dynamicHigh && is.gamutP3,
    `high range ${was.dynamicHigh} → ${is.dynamicHigh}, P3 ${was.gamutP3} → ${is.gamutP3}`);
  check('the list that changed says so, once, and the one that did not says nothing', rangeSaid === 1 && gamutSaid === 0 && range.matches, `range ${rangeSaid}, gamut ${gamutSaid}`);
  g.media({ ...told });
  check('the same answers told again wake nobody', rangeSaid === 1 && gamutSaid === 0, `range ${rangeSaid}, gamut ${gamutSaid}`);
  check('control: the answers as they stood at the open still say the laptop', opened.media['(dynamic-range: high)'] === false && told['(dynamic-range: high)'] === true);
}

console.log(fails ? `\n${fails} FAILED` : '\nseamwords: all ok');
process.exit(fails ? 1 : 0);
