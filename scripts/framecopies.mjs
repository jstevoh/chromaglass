/**
 * The copies of the wall's picture, with the engine in its worker (PLAN 50d-5e-8).
 *
 * The pad's thumbnail, the Live Show, a TV at home and NDI Out are fed by one
 * call at the end of the frame task (`tapFrameCopies`, src/lib/frameTaps.ts),
 * out of module state: the pad's sender, the stream's listener, the TV's
 * sender, NDI's port. A worker is its own realm with its own copy of every
 * module, so with `?engine=worker` the frame task taps a set nobody has asked,
 * and all four get nothing while the wall itself looks perfect. The Record
 * button's take failed the same way first (50c-2m, `npm run rungs`).
 *
 * So the page tells the worker what it wants (`carryFrameCopies`), the worker
 * says when it has drawn (`holdFrameCopies`), and the page makes the copies.
 * This is that lane, run for real: the module and everything it imports is
 * bundled once and loaded twice, a page and a worker that share nothing, as
 * two threads do not. Between them is a queue that clones what it carries, as
 * postMessage does. The senders at the page's end are stand-ins that count;
 * the NDI end is the app's own, through a stubbed bridge and port, because its
 * port has no setter to stand in for. The clock and the timers are the
 * check's, so a second of show is sixty frames exactly on any machine.
 *
 * The first line is the control: the same second with no carrier must give the
 * page nothing. It is the reported fault, and it is what says the two realms
 * are really apart; were they one, every line after it would pass by itself.
 *
 * What it cannot see: that a browser's placeholder canvas reads as the picture
 * and not black. That needs a browser, and is measured in the item's log entry
 * (docs/plan/log/2026-12/25-frame-copies-from-the-worker.md).
 *
 * Seen to fail, 2026-12-25, one change at a time and each put back after; all
 * 36 turned a line red. In src/lib/copies/frameCopies.ts
 * and src/lib/frameTaps.ts: each of the six wants not
 * read, the stream's size left out, a want told every look or never at once or
 * as a word for nothing, the looking slowed to a second or never undone, the
 * stack not closed or not handed on, NDI's tap left out, a stack taken for
 * nobody, no limit on frames said, the count lost over a change or never
 * lowered or never raised, each of the three holds not made or not let go, a
 * word for a hold with no copy, the range's own question without the TV and
 * NDI or with the pad. In the wiring: close, copied, the transfer, the answer,
 * a carrier for every plate, one never undone, the stack offered undrawn.
 *
 * Usage: npm run framecopies
 */
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} (${detail})`);
};

// ── Two realms, one clock ────────────────────────────────────────────────────
let clock = 10_000;
Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => clock } });
/** The timers the page's half sets, run by `pass`: a look is due when the clock says so. */
const timers = new Map();
let timerIds = 0;
Object.assign(globalThis, {
  setInterval: (fn, ms) => { timerIds += 1; timers.set(timerIds, { fn, ms, due: clock + ms }); return timerIds; },
  clearInterval: (id) => { timers.delete(id); },
});
const pass = (ms) => {
  clock += ms;
  for (const t of [...timers.values()]) while (t.due <= clock) { t.due += t.ms; t.fn(); }
};

const { outputFiles } = await build({
  stdin: {
    contents: `export * from './src/lib/frameTaps';
      export * from './src/lib/copies/frameCopies';
      export { holdEveryRefresh, everyRefreshHeld } from './src/lib/copies/everyRefresh';
      export { listenLiveFrames, liveFrameWanted, liveFrameSize } from './src/lib/liveFrame';
      export { setPadPictureSender, padPictureWanted } from './src/lib/padPicture';
      export { setTvFeedSender, tvFeedWanted } from './src/lib/tvFeed';
      export { ndiWanted } from './src/lib/ndiOut';
      export { holdSdr, sdrHeld } from './src/lib/screenRange';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'browser', write: false, logLevel: 'warning', define: { 'import.meta.env': '{}' },
});
const realm = (name) => import(`data:text/javascript;base64,${Buffer.from(`${outputFiles[0].text}\n// ${name}`).toString('base64')}`);

// The worker first, with no window, as a worker has none; then the page, whose NDI module looks for the Mac app's
// bridge as it loads and listens for the port the preload hands it.
const worker = await realm('worker');
const pageListeners = [];
const ORIGIN = 'http://page';
const pageWindow = {
  location: { origin: ORIGIN },
  addEventListener: (_type, fn) => { pageListeners.push(fn); },
  __CHROMAGLASS_NATIVE__: { shell: 'desktop', ndi: { set: async () => ({}), state: () => new Promise(() => {}), onState: () => () => {} } },
};
Object.assign(globalThis, {
  window: pageWindow,
  document: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }) },
  VideoFrame: class { format = 'BGRX'; allocationSize() { return 16; } copyTo() { return Promise.resolve([{ stride: 4 }]); } close() {} },
});
const page = await realm('page');
const fromBridge = (data, ports = []) => { for (const fn of pageListeners) fn({ source: pageWindow, origin: ORIGIN, data, ports }); };

// ── The page's four takers ───────────────────────────────────────────────────
const wall = { width: 1280, height: 720, isConnected: false };
const got = { pad: 0, live: 0, stack: 0, tv: 0, ndi: 0, wrong: 0 };
const zero = () => { for (const k of Object.keys(got)) got[k] = 0; };
const see = (what) => (canvas) => { got[what] += 1; if (canvas !== wall) got.wrong += 1; };
// Each takes a picture only while it wants one, as the real senders do: a tap is offered to all of them on every frame.
const padSender = { wanted: false, tap(canvas) { if (this.wanted) see('pad')(canvas); } };
const tvSender = { tapping: false, tap(canvas) { if (this.tapping) see('tv')(canvas); } };
page.setPadPictureSender(padSender);
page.setTvFeedSender(tvSender);
const stacks = { made: 0, closed: 0, seen: 0 };
const streamOf = (kind, size = null) => page.listenLiveFrames(kind, kind === 'plate' ? see('live')
  : (b) => { got.stack += 1; if (b.isStack && !b.closed) stacks.seen += 1; }, size);
/** NDI's port, as the preload hands it over; it answers each frame at once, as the helper does when it keeps up. */
const ndi = (on) => {
  if (!on) { fromBridge({ chromaglassNdi: 'closed' }); return; }
  const port = { onmessage: null, start() {}, close() {}, postMessage: () => { got.ndi += 1; port.onmessage?.({ data: { type: 'ack' } }); } };
  fromBridge({ chromaglassNdi: 'port' }, [port]);
};

// ── The lane between them ────────────────────────────────────────────────────
const workerWall = {};
const workerStack = { transferToImageBitmap() {
  stacks.made += 1;
  return { isStack: true, closed: false, close() { if (!this.closed) stacks.closed += 1; this.closed = true; } };
} };
const heard = [];
let toPage = [];
let said = 0;
const say = (stack) => { said += 1; toPage.push(stack); };
/** What workerHost.ts and plateWorker.ts do with the three words; their own lines are read below. */
const carrier = () => page.carryFrameCopies((wants) => { heard.push(wants); worker.holdFrameCopies(structuredClone(wants), say); });
const deliver = () => { const words = toPage; toPage = []; for (const stack of words) { page.keepFrameCopies(wall, stack); worker.frameCopied(); } };
/** Frames at 60 a second drawn by the worker, each word answered by the page unless it is `busy`. The stack is always offered, as engine/frame/present.ts offers it whenever it drew one. */
const frames = async (n, { busy = false, stack = workerStack } = {}) => {
  for (let i = 0; i < n; i += 1) {
    pass(1000 / 60);
    worker.tapFrameCopies(workerWall, stack);
    if (!busy) deliver();
    await Promise.resolve(); await Promise.resolve();
  }
};
const all = (on) => { padSender.wanted = on; tvSender.tapping = on; ndi(on); };
const counts = () => `pad ${got.pad}, stream ${got.live}, TV ${got.tv}, NDI ${got.ndi}, stack ${got.stack}`;

// ── The control: no carrier ──────────────────────────────────────────────────
all(true);
let endStream = streamOf('plate');
await frames(60);
check('with nothing carried, a second drawn in the worker reaches none of the pad, the stream, the TV and NDI: the fault this is for, and the proof the two realms share nothing',
  counts() === 'pad 0, stream 0, TV 0, NDI 0, stack 0' && said === 0 && page.padPictureWanted() && page.liveFrameWanted('plate') && page.tvFeedWanted() && page.ndiWanted(),
  `${counts()} of 60 frames, all four asking on the page`);

// The same four fed by an engine on the page, so the counts below are held to what the page road gives.
const onPage = { ...got };
for (let i = 0; i < 60; i += 1) { pass(1000 / 60); page.tapFrameCopies(wall, null); await Promise.resolve(); await Promise.resolve(); }
const direct = { ...got };
check('an engine on the page feeds all four itself, as it always has: a copy a frame each, NDI at its own 30',
  onPage.pad === 0 && direct.pad === 60 && direct.live === 60 && direct.tv === 60 && direct.ndi >= 29 && direct.ndi <= 31 && direct.wrong === 0, counts());

// ── Carried ──────────────────────────────────────────────────────────────────
zero();
let undo = carrier();
await frames(60);
check('carried, the same second reaches all four off the page\'s own canvas, as many as an engine on the page gives them',
  ['pad', 'live', 'tv'].every((k) => got[k] === direct[k]) && Math.abs(got.ndi - direct.ndi) <= 1 && got.wrong === 0 && got.stack === 0 && stacks.made === 0,
  `${counts()}; on the page pad ${direct.pad}, stream ${direct.live}, TV ${direct.tv}, NDI ${direct.ndi}; ${stacks.made} stacks taken for nobody`);
check('a plate that opens while they are on is told at once, and a second of the same wants is one word',
  heard.length === 1 && heard[0].pad && heard[0].tv && heard[0].ndi && heard[0].live.kind === 'plate' && !heard[0].every && !heard[0].sdr, JSON.stringify(heard));

// The worker's own modules answer for the page: the frame's range and its notes ask them.
const sideways = {
  live: worker.liveFrameWanted('plate'), leaves: worker.frameCopiesWanted(), tv: worker.copyHeld('tv'), ndi: worker.copyHeld('ndi'),
  pad: worker.padPictureWanted(), ndiRoad: worker.ndiWanted(),
};
check('the worker answers for the page where the frame asks (a stream, a TV, NDI, a copy that leaves the machine), and not for the pad\'s and NDI\'s second road, which would read the GPU for nobody',
  sideways.live && sideways.leaves && sideways.tv && sideways.ndi && !sideways.pad && !sideways.ndiRoad, JSON.stringify(sideways));

// One at a time: each want alone is enough to be told and to be fed, and a pad alone does not hold the wall in standard range.
endStream();
all(false);
pass(100);
const only = {};
for (const [name, on, off] of [
  ['pad', () => { padSender.wanted = true; }, () => { padSender.wanted = false; }],
  ['tv', () => { tvSender.tapping = true; }, () => { tvSender.tapping = false; }],
  ['ndi', () => ndi(true), () => ndi(false)],
  ['live', () => { endStream = streamOf('plate'); }, () => endStream()],
]) {
  on(); pass(100); zero();
  await frames(6);
  only[name] = { fed: Object.entries(got).filter(([k, v]) => v && k !== 'wrong').map(([k]) => k).join('+'), leaves: worker.frameCopiesWanted() };
  off(); pass(100);
}
check('each of the four asking alone is fed alone within a tenth of a second, and only the pad\'s thumbnail leaves an HDR wall its range',
  Object.entries(only).every(([k, v]) => v.fed === k && v.leaves === (k !== 'pad')), JSON.stringify(only));

// The end: the last word is null, the worker lets everything go, and frames are silent again.
zero(); said = 0;
await frames(60);
check('when the last one stops the worker is told null, lets go of all it held, and says nothing more',
  heard.at(-1) === null && said === 0 && !worker.frameCopiesWanted() && !worker.liveFrameWanted('plate') && counts() === 'pad 0, stream 0, TV 0, NDI 0, stack 0',
  `last word ${JSON.stringify(heard.at(-1))}, ${said} words in the second after`);

// ── The stream's own picture ─────────────────────────────────────────────────
stacks.made = 0; stacks.closed = 0; stacks.seen = 0; zero(); said = 0;
endStream = streamOf('stack', { width: 1920, height: 1080 });
pass(100);
const size = worker.liveFrameSize('stack');
await frames(60);
await frames(3, { stack: null });
const stream = { ...stacks, frames: got.stack, plate: got.live, said };
check('a stream that takes the Mixer\'s stack has it drawn in the worker at the stream\'s size, gets each one open, and every bitmap is closed after; a frame that drew no stack says nothing',
  worker.liveFrameWanted('stack') && size?.width === 1920 && size?.height === 1080 && stream.made === 60 && stream.seen === 60 && stream.closed === 60 && stream.said === 60 && stream.plate === 0,
  `${JSON.stringify(size)}; ${JSON.stringify(stream)}`);
// With the stream ended under a bitmap already on its way, nobody takes it and it must still be closed: a bitmap is GPU memory the size of the stream's frame.
worker.tapFrameCopies(workerWall, workerStack);
endStream();
deliver();
check('a stack that lands after the stream ended is closed with nobody to take it', stacks.made === 61 && stacks.closed === 61 && got.stack === 60,
  `${stacks.made} made, ${stacks.closed} closed, ${got.stack} taken`);
pass(100);

// ── A page that falls behind ─────────────────────────────────────────────────
padSender.wanted = true; pass(100); zero(); said = 0;
await frames(60, { busy: true });
const waiting = said;
// A want that changes while the page owes answers must not buy two more words.
tvSender.tapping = true; pass(100);
await frames(30, { busy: true });
const still = said;
deliver();
await frames(60);
const after = { said: said - still, pad: got.pad };
check('a page held up for a second and a half is owed two frames, not ninety, over a change of what it wants too, and gets every frame again once it answers',
  waiting === 2 && still === 2 && after.said === 60 && after.pad === 62, `${waiting} said while held up, ${still} after the change, then ${after.said} in the next second`);
padSender.wanted = false; tvSender.tapping = false; pass(100);

// ── The two holds with no copy ───────────────────────────────────────────────
zero(); said = 0;
page.holdEveryRefresh('take', true); page.holdSdr('take', true); pass(100);
const heldOn = [worker.everyRefreshHeld(), worker.sdrHeld()];
await frames(6);
page.holdEveryRefresh('take', false); page.holdSdr('take', false); pass(100);
const heldOff = [worker.everyRefreshHeld(), worker.sdrHeld()];
check('the page\'s holds on the gate (every refresh) and on the screen (standard range) hold in the worker, let go there with the page\'s, and cost no words a frame',
  heldOn.join() === 'true,true' && heldOff.join() === 'false,false' && said === 0, `held ${heldOn}, let go ${heldOff}, ${said} words`);

// ── The undo ─────────────────────────────────────────────────────────────────
const before = heard.length;
undo();
padSender.wanted = true;
pass(1000);
const quiet = heard.length - before;
padSender.wanted = false;
// The common case, a plate opened with nobody asking: not a word crosses.
undo = carrier();
pass(1000);
const unasked = heard.length - before - quiet;
undo();
check('a plate that has closed stops looking, and one opened with nobody asking says nothing at all',
  quiet === 0 && unasked === 0 && timers.size === 0, `${quiet} words after the undo, ${unasked} from a plate nobody asks, ${timers.size} timers left`);

// ── The wiring ───────────────────────────────────────────────────────────────
// `carrier` and `deliver` above stand for these lines, so they are read: comments out, the statements in.
const bare = (file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const host = bare('src/engine/workerHost.ts');
const plate = bare('src/components/plateWorker.ts');
const present = bare('src/engine/frame/present.ts');
const carried = plate.match(/(\w+) = draft \|\| mac \? null : carryFrameCopies\(\s*\(wants\) => post\(\{ type: 'copies', wants \}\)\s*\)/);
const wiring = [
  ['workerHost.ts holds what `copies` says and posts the stack as a transfer', /case 'copies':\s*holdFrameCopies\(m\.wants, \(stack\) => post\(\{ type: 'copyFrame', stack \}, stack \? \[stack\] : \[\]\)\)/.test(host)],
  ['workerHost.ts counts `copied`', /case 'copied':\s*frameCopied\(\)/.test(host)],
  ['workerHost.ts lets go on `close`', /case 'close':[\s\S]{0,200}?holdFrameCopies\(null\)/.test(host)],
  ['plateWorker.ts makes the copies, lets go a stack that lands after it closed, and answers', /case 'copyFrame':\s*if \(live\) keepFrameCopies\(live\.canvas, m\.stack\);\s*else m\.stack\?\.close\(\);\s*post\(\{ type: 'copied' \}\)/.test(plate)],
  ['plateWorker.ts carries for the wall\'s plate on a real worker only', !!carried],
  ['plateWorker.ts undoes its carrier', !!carried && new RegExp(`\\b${carried[1]}\\?\\.\\(\\)`).test(plate)],
  ['present.ts taps the wall\'s plate with the stack where one was drawn', /if \(!isDraftRef\.current\) tapFrameCopies\(canvas, gpu\.stage\?\.painted \? /.test(present)],
];
const off = wiring.filter(([, ok]) => !ok).map(([name]) => name);
check('the worker\'s host and the page\'s plate are wired so: copies, copied, close, copyFrame, the wall plate\'s carrier and its undo, the tap with the stack',
  off.length === 0, off.length ? `OFF: ${off.join('; ')}` : `${wiring.length} read in workerHost.ts, plateWorker.ts and engine/frame/present.ts`);

console.log(failed ? `\n${failed} framecopies check(s) FAILED` : '\nall framecopies checks pass');
process.exit(failed ? 1 : 0);
