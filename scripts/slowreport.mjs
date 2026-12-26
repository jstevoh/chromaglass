#!/usr/bin/env node
/**
 * Does a crash report made on a slow plate carry its picture? (PLAN 55-20g)
 *
 *   npm run slowreport [-- --owed=page,worker]       (Chromium, no WebGPU; a few seconds)
 *
 * What was seen. Fourteen reports asked for over 108 s on a plate drawing one
 * frame in three seconds, and not one had a picture. The report waits two
 * seconds for its frame and then goes without (`screenshot` in
 * src/lib/crashLog.ts). The frame is a real one, drawn and read back
 * (`grabFrame` in src/gpu/stage.ts), so it takes its turn on the GPU: behind
 * the frames already sent, and then as long as a frame takes. On a machine that
 * is crawling, which is when somebody sends a report, that is never two
 * seconds, and the report arrives without the one thing that shows what they saw.
 *
 * There are two such waits, one inside the other. With the engine in a worker
 * (or the Mac app's helper) the page asks for the frame across the thread, and
 * that ask gives up after two seconds of its own (`askNow` in
 * src/components/plateWorker.ts). Raising the first alone leaves every worker
 * plate as it was, so both are read here, each on its own line.
 *
 * What is held is the app's own code: `buildReport`, and `makeWorkerPlate`
 * with its messages. What is made up is the thing at the far end, which hands
 * over a green frame after as long as it is told. Two lengths are read: 3 s, one frame of the plate
 * it was seen on, and 9 s, the same plate with two frames already sent
 * (`FRAMES_AHEAD`, the most the Mac app lets wait). The plate's
 * heartbeat goes on at one in three seconds meanwhile, so a fix may ask how
 * slow the plate is and wait by that, or simply wait longer.
 *
 * The page's clock is Playwright's, run on by hand, so a wait of thirty
 * seconds takes none. The canvas, the JPEG and the messages are the browser's.
 *
 * Controls, which must hold today and after: a frame that comes at once is in
 * the report, and is the frame that was handed over (its colour is read out of
 * the JPEG); and the wait still ends. A GPU that never answers is the other
 * time a report matters, so it has to come without a picture inside 30 s, and
 * at once where the plate says it has no frame to give or its device has gone.
 *
 * Not covered: how long the real read-back takes on a real slow machine. A
 * plate slower than 3 s a frame, or one with more frames waiting, needs longer.
 *
 * `--owed=page,worker` prints a line that is still red without failing the
 * run, and fails it once that line passes, so it comes out with the fix.
 */
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';

const IDS = ['page', 'worker'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: not one of ${IDS.join(', ')}`); process.exit(2); }

/** One frame of the plate this was seen on. */
const FRAME_S = 3;
/** Frames that can be ahead of the report's own. */
const AHEAD = 2;
/** What a report may take when no frame will ever come. A person is waiting on "Save file" for it. */
const PATIENCE_S = 30;
/** How long is read for: past any wait that could still be called one. */
const READ_S = 60;

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/**
 * `asBefore`: the fault is there in the shape it was found, every slow frame
 * missed. A run that misses some other way is a new fault, and is not excused.
 */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed  ${name} — ${detail}`);
};

const { outputFiles: [bundle] } = await build({
  stdin: {
    resolveDir: new URL('..', import.meta.url).pathname, loader: 'ts',
    contents: `
      import * as crashLog from './src/lib/crashLog';
      import { makeWorkerPlate } from './src/components/plateWorker';
      import { DEFAULT_SETTINGS } from './src/types';
      Object.assign(window, { crashLog, makeWorkerPlate, DEFAULT_SETTINGS });
    `,
  },
  bundle: true, write: false, format: 'esm', platform: 'browser', jsx: 'automatic', logLevel: 'error',
  loader: { '.wgsl': 'text' }, define: { 'import.meta.env': '{}' },
});

const browser = await launchChromium(chromium);
/** A page of its own for each reading, since the log and the plate's hand-ins are the page's. */
async function read({ through, after, answer = 'frame' }) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  await page.clock.install({ time: 0 });
  await page.route('**/*', (r) => (r.request().url().endsWith('/app.js')
    ? r.fulfill({ contentType: 'text/javascript', body: bundle.text })
    : r.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas id="plate" style="width:320px;height:180px"></canvas><script type="module" src="/app.js"></script>' })));
  await page.goto('http://report.check/');
  await page.waitForFunction(() => window.crashLog && window.makeWorkerPlate, null, { polling: 50 });
  await page.evaluate(({ through, after, answer, frameS }) => {
    const { crashLog, makeWorkerPlate, DEFAULT_SETTINGS } = window;
    const W = 32, H = 18;
    const green = () => { const p = new Uint8Array(W * H * 4); for (let i = 0; i < p.length; i += 4) p.set([20, 200, 60, 255], i); return p; };
    /** The far end: the frame after `after` seconds, or no answer, or no frame, or a device that has gone. */
    const far = (give, none, gone) => {
      if (answer === 'never') return;
      setTimeout(() => (answer === 'frame' ? give() : answer === 'none' ? none() : gone()), after * 1000);
    };
    window.asked = 0;
    if (through === 'page') {
      crashLog.provideReport({ gpu: () => ({ label: 'made' }), grab: () => new Promise((yes, no) => {
        window.asked++;
        far(() => yes({ width: W, height: H, pixels: green(), painted: true }), () => yes(null), () => no(new Error('the device is lost')));
      }) });
    } else {
      window.Worker = class {
        postMessage(m) {
          if (m.type !== 'ask') return;
          const reply = (r) => this.onmessage?.({ data: { type: 'answer', id: m.id, ...r } });
          if (m.ask.what === 'reportGpu') { reply({ value: { what: 'reportGpu', gpu: { label: 'made' } } }); return; }
          if (m.ask.what !== 'reportGrab') return;
          window.asked++;
          far(() => reply({ value: { what: 'reportGrab', frame: { picture: { kind: 'pixels', width: W, height: H, rgba: btoa(String.fromCharCode(...green())) }, painted: true } } }),
            () => reply({ value: { what: 'reportGrab', frame: null } }), () => reply({ error: 'the device is lost' }));
        }
        terminate() {}
      };
      const box = (current) => ({ current });
      const plate = makeWorkerPlate(
        { settings: () => DEFAULT_SETTINGS, ride: () => undefined, scene: () => null, film: () => null, tempo: () => null, earPorts: () => undefined },
        { emit: () => {}, device: () => {}, aim: () => undefined, pinch: () => undefined, canvas: () => {} },
        { acts: {}, boxes: { filmRef: box({ video: null, kind: 'none', stream: null, url: null, frame: null }), videoPourRef: box(null) } });
      plate.open(document.getElementById('plate'), { settings: DEFAULT_SETTINGS, desk: { activeLayer: 0, activeTool: 'pour' }, counts: {}, frame: null, aim: false, pinch: false });
    }
    if (answer !== 'never') setInterval(() => crashLog.beat(), frameS * 1000);
    window.got = null;
    window.begin = () => {
      const t0 = performance.now();
      crashLog.buildReport({ note: 'check' }).then((r) => { window.got = { s: (performance.now() - t0) / 1000, shot: r.screenshot, gpu: r.env.gpu }; }, (e) => { window.got = { threw: String(e) }; });
    };
  }, { through, after, answer, frameS: FRAME_S });
  // Twelve seconds of the slow plate first, so that how slow it is can be known.
  await page.clock.runFor(12_000);
  await page.evaluate(() => window.begin());
  let got = null;
  for (let s = 0; s < READ_S && !got; s += 0.5) { await page.clock.runFor(500); got = await page.evaluate(() => window.got); }
  const asked = await page.evaluate(() => window.asked);
  const colour = got?.shot ? await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    return [...g.getImageData(img.width >> 1, img.height >> 1, 1, 1).data].slice(0, 3);
  }, got.shot.dataUrl) : null;
  await page.close();
  const green = !!colour && Math.abs(colour[0] - 20) < 12 && Math.abs(colour[1] - 200) < 12 && Math.abs(colour[2] - 60) < 12;
  return { through, after, answer, asked, wrong, s: got?.s ?? null, threw: got?.threw, shot: got?.shot ?? null, gpu: got?.gpu, green, colour };
}

const SLOW = [FRAME_S, FRAME_S * (AHEAD + 1)];
const paths = await Promise.all(['page', 'worker'].map(async (through) => {
  const [quick, slow1, slow3, never, none, gone] = await Promise.all([
    read({ through, after: 0.2 }), ...SLOW.map((after) => read({ through, after })),
    read({ through, after: 0, answer: 'never' }), read({ through, after: 0.1, answer: 'none' }), read({ through, after: 0.1, answer: 'gone' }),
  ]);
  return { through, quick, slow: [slow1, slow3], never, none, gone };
}));
await browser.close();

const say = (r) => (r.threw ? `threw ${r.threw}` : r.s === null ? `no report in ${READ_S} s` : `${r.shot ? (r.green ? 'its picture' : `a picture of ${r.colour}`) : 'no picture'}, report in ${r.s.toFixed(1)} s`);
const HOW = { page: 'the engine on the page', worker: 'the engine in a worker' };
for (const { through, quick, slow, never, none, gone } of paths) {
  const all = [quick, ...slow, never, none, gone], how = HOW[through];
  const errors = all.flatMap((r) => r.wrong);
  check(`control: ${how}: every report asked the far end for a frame, and had its GPU`, all.every((r) => r.asked >= 1 && (r.s === null || r.gpu?.label === 'made')) && !errors.length,
    errors.length ? errors[0] : `${all.map((r) => r.asked).join(' ')} asks`);
  check(`control: ${how}: a frame that comes in 0.2 s is in the report`, quick.green, say(quick));
  owing(through, `${how}: a frame that takes ${SLOW.join(' or ')} s is in the report too (55-20g)`, slow.every((r) => r.green),
    slow.map((r) => `${r.after} s: ${say(r)}`).join('; '), slow.every((r) => r.s !== null && r.s < r.after && !r.shot));
  check(`${how}: with no answer ever, the report still comes, inside ${PATIENCE_S} s`, never.s !== null && never.s <= PATIENCE_S && !never.shot, say(never));
  check(`${how}: with no frame to give, or the device gone, it comes at once`, [none, gone].every((r) => r.s !== null && r.s <= 1 && !r.shot), `no frame: ${say(none)}; gone: ${say(gone)}`);
}
console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
