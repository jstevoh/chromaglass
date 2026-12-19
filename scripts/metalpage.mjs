/**
 * The page does no plate work while the Mac app's Metal plate is on (PLAN
 * 13-native-6c, "the wall"): `npm run metalpage`.
 *
 * What was reported. With View → Plate Drawn by Metal on, the Mac app's Dawn
 * helper runs the engine and draws the plate into a layer under a see-through
 * web view (13-native-6b-14), and the page's own engine never mounts
 * (`engineInWorker`, plateWorker.ts). That was taken to mean the page did
 * nothing for a plate any more. Read on the built app with the app's door
 * stood in for, it still did three things, every one of them thrown away:
 *
 *   - `main.tsx` asked the browser for a WebGPU adapter and device as the
 *     page's script started (`requestGpuEarly`), a head start for an engine
 *     that under the door is never made, so the device sat there unused, on
 *     the same GPU the helper draws with;
 *   - every animation frame with a film or a poured video playing it made an
 *     ImageBitmap of the frame (`plateWorkerPictures.ts`, a GPU upload and a
 *     readback's worth of work) and handed it to a thread whose first act is
 *     to drop it, since a bitmap cannot cross to the helper as a JSON line;
 *     a still poured as dye and the mark did the same once each;
 *   - it set the projector's frame ask (`window.__chromaglassFrame`) and
 *     posted a `draw` for each one, to a helper that paces its own frames.
 *
 * What this measures, in a browser, on the built app, with no GPU needed
 * (headless, so it runs in a cloud session and on Linux CI): the page is
 * loaded twice with the same things counted from before its first script
 * runs, by an init script:
 *
 *   - `navigator.gpu.requestAdapter` calls. `navigator.gpu` is stood in for
 *     (headless Chromium on Linux has none), and the stand-in answers "no
 *     adapter", which is a real answer the app handles; what is asserted is
 *     whether the page *asks*, which does not depend on the answer;
 *   - `createImageBitmap` calls, counted and passed through to the real one;
 *   - what the page posts to a worker thread, by message type (a picture by
 *     its use, a pour by whether it carries a frame), so the control is seen
 *     to post each thing the door phase must not;
 *   - with the door: the lines the page posts through it, by message type.
 *
 * The door phase gives the page `window.__cgMacEngine`, shaped as the app's
 * `engine.js` makes it (a `post` that takes a line, a `listen`). The control
 * phase has no door and `?engine=worker`: the same half of the page
 * (`plateWorker.ts` and its pictures) on a thread that does take bitmaps, so
 * the same film and pour that must make no bitmap under the door are seen to
 * make them there, by the same counter, in the same run. Without that a
 * line reading "0 bitmaps" would pass on a film that never played or a
 * counter that never counted.
 *
 * In both phases a film (the fixture loop, through the wall's own
 * `loadFilmUrl`), a poured video (a canvas's stream), a still and the mark
 * are given to the wall, and the film and the pour are checked to be
 * really playing before anything is counted. Then, since nothing in a
 * headless page calls the projector's frame ask and a `draw` is posted from
 * nowhere else, the check calls the ask itself where the page offers one:
 * in the control that is seen to post a `draw` to the thread, so the door
 * phase's "no draw" is a zero the same call would have broken.
 *
 * Lines (ok/FAIL, exit 1 on a FAIL):
 *   1. control: without the door this page asks for a GPU adapter as it
 *      starts (so line 4's zero is the door's doing, and the counter counts);
 *   2. control: the film and the pour are playing and the page posts the
 *      film's frames, the pour's frames, the still and the mark, each counted
 *      by its own kind, to a thread that takes them (a bar on bitmaps alone
 *      would pass on the still and the mark with no film playing);
 *   3. control: the page offers the projector's frame ask, and asked, it
 *      posts a `draw` to its thread for each ask;
 *   4. door: the plate went to the door: `open`, `hello`, `rect` and
 *      `settings` crossed, and the film's kind crossed when it was loaded
 *      (the helper plays the file itself, 13-native-6b-3);
 *   5. door: the page asked for no GPU adapter;
 *   6. door: with the film and the pour playing (checked) and a still and
 *      the mark given, the page made no bitmap at all, and said once each
 *      that it went without the four (the lines are printed from inside the
 *      branches that would have made the bitmap, so a pump that never
 *      reached a ready film cannot pass as one that made nothing of it);
 *   7. door: no `picture`, `pour` frame or `draw` was posted, to the door or
 *      short of it (the thread's own count of what it kept is read from the
 *      console lines it prints once per kind);
 *   8. door: the projector's frame ask is not set;
 *   9. no page error in either phase.
 *
 * What this does not claim: that the plate's canvas takes no WebGPU context
 * on the page. An earlier draft had that line and it could not fail: in the
 * control the engine's context is taken on a canvas handed to the worker,
 * where a hook on the page's `getContext` sees nothing, and the stand-in
 * adapter answers "none" besides, so the same zero was read with and
 * without the door. What is read of the engine's mount is line 4: the
 * plate's one `open` crossing the door, which only the half of the page that
 * hands the engine away (`plateWorker.ts`) posts.
 *
 * What this cannot say: that the Mac app's own window shows one plate. That
 * is the Mac's (the debug app launched with `--dawn-plate <out.json>
 * --from-page --under-page`, or View → Plate Drawn by Metal), and the page's
 * WebKit is not this Chromium; the reading on the MacBook Pro is filed in
 * docs/plan/needs/13-native-6c-mbp.md.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { launchChromium, port, untilServing } from './chromium.mjs';

const PORT = port(4399);
const QUERY = 'debug&gpu=mid&tier=local&look=classic&sim=128';
/** How long the film and the pour play before the counts are read. */
const PLAY_MS = 3000;
/** How many times the check calls the projector's frame ask, where the page offers one. */
const ASKS = 3;
/**
 * The fewest film frames, and the fewest pour frames, the control must post in PLAY_MS. Measured
 * here: 24 of the film (the fixture loop's own eight frames a second) and 114 of the pour. Six is
 * a quarter of the slower one, room for a slow runner, and well above the one or two a video that
 * stalled after its first frame would leave.
 */
const FRAMES_MIN = 6;

const results = [];
const line = (name, ok, detail) => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const until = async (fn, ms, every = 500) => {
  const by = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => null);
    if (v || Date.now() > by) return v;
    await new Promise((r) => setTimeout(r, every));
  }
};

/*
  Before the page's first script: the counters, and with `door` the app's
  door. Everything is kept on `window.__mp`. The door's lines are counted by
  type and not kept (the ride's settings cross every frame); the film's kinds
  are kept, since line 4 reads which kind crossed. What goes to a worker is
  counted the same way from `Worker.prototype.postMessage`, which is how
  `plateWorker.ts` reaches its engine's thread without the door.
*/
const INIT = (door) => {
  const mp = { adapter: 0, bitmaps: 0, bitmapStacks: [], worker: {}, types: {}, films: [], unread: 0, listening: 0 };
  window.__mp = mp;
  const gpu = {
    requestAdapter: () => { mp.adapter++; return Promise.resolve(null); },
    getPreferredCanvasFormat: () => 'bgra8unorm',
    wgslLanguageFeatures: new Set(),
  };
  Object.defineProperty(Navigator.prototype, 'gpu', { configurable: true, get: () => gpu });
  const make = window.createImageBitmap.bind(window);
  window.createImageBitmap = (...a) => {
    mp.bitmaps++;
    if (mp.bitmapStacks.length < 3) mp.bitmapStacks.push(String(new Error().stack).split('\n').slice(2, 5).join(' < '));
    return make(...a);
  };
  const toWorker = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function postMessage(m, ...rest) {
    if (m && typeof m.type === 'string') {
      const key = m.type === 'picture' ? `picture:${m.use}` : m.type === 'pour' ? (m.frame ? 'pour:frame' : 'pour:none') : m.type;
      mp.worker[key] = (mp.worker[key] ?? 0) + 1;
    }
    return toWorker.call(this, m, ...rest);
  };
  if (!door) return;
  window.__cgMacEngine = Object.freeze({
    post: (text) => {
      try {
        const m = JSON.parse(text);
        mp.types[m.type] = (mp.types[m.type] ?? 0) + 1;
        if (m.type === 'film') mp.films.push(m.kind);
      } catch { mp.unread++; }
      return true;
    },
    listen: (fn) => { if (fn) mp.listening++; },
  });
};

/** A video of its own on the page, a canvas's stream (a bar crossing a colour that turns), handed to the wall's pour. */
const POUR = () => {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  let t = 0;
  window.__pourTick = setInterval(() => {
    t++;
    g.fillStyle = `hsl(${(t * 10) % 360} 80% 55%)`; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#fff'; g.fillRect((t * 4) % 64, 20, 12, 24);
  }, 33);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true;
  v.srcObject = c.captureStream(30);
  window.__pourVideo = v;
  window.chromaglassWall?.()?.pourVideo(v);
  return !!window.chromaglassWall?.();
};
/** The film: the fixture loop's bytes as a blob, played by the wall's own film. */
const FILM = async (b64) => {
  const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'video/webm' }));
  await window.chromaglassWall?.()?.loadFilmUrl(url);
};
/** A still poured as dye, 48×24. */
const IMAGE = () => {
  const d = new ImageData(48, 24);
  for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : (i * 37) % 256;
  window.chromaglassWall?.()?.injectImage(d);
};
/** The mark: a 128×32 ramp, as `markTest` draws it. */
const MARK = () => {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const g = c.getContext('2d');
  const ramp = g.createLinearGradient(0, 0, 128, 0);
  ramp.addColorStop(0, '#fff'); ramp.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = ramp; g.fillRect(0, 0, 128, 32);
  window.chromaglassWall?.()?.loadMark(c, 128, 32);
};
/** Whether the film's element and the poured video are really playing: ready, sized, and (read twice) moving on. */
const PLAYING = () => {
  const f = window.chromaglassWall?.()?.filmVideoEl?.() ?? null;
  const p = window.__pourVideo ?? null;
  const of = (v) => (v ? { ready: v.readyState, w: v.videoWidth, paused: v.paused, t: v.currentTime } : null);
  return { film: of(f), pour: of(p) };
};
const FIXTURE = readFileSync(new URL('./fixtures/video/loop-16x9.webm', import.meta.url)).toString('base64');

async function phase(browser, door) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const said = [];
  page.on('pageerror', (e) => errors.push(`${door ? 'door' : 'control'}: ${String(e).slice(0, 200)}`));
  page.on('console', (m) => { if (/\[engine (mac|worker)\]/.test(m.text())) said.push(m.text().slice(0, 200)); });
  await page.addInitScript(INIT, door);
  await page.goto(`http://localhost:${PORT}/?${QUERY}${door ? '' : '&engine=worker'}`, { waitUntil: 'load' });
  const mp = () => page.evaluate(() => {
    const m = window.__mp;
    return { ...m, frameAsk: typeof window.__chromaglassFrame };
  });
  // The wall is up when its hook answers; the plate's half of the page is then open on its thread.
  const wall = await until(() => page.evaluate(() => !!window.chromaglassWall?.()), 60_000);
  const out = { door, errors, said, wall: !!wall };
  if (!wall) { out.end = await mp(); await page.close(); return out; }
  out.boot = await mp();

  await page.evaluate(FILM, FIXTURE);
  out.poured = await page.evaluate(POUR);
  // Playing: both ready and sized, the pour not paused, and the film's clock moved between two reads.
  const a = await until(async () => {
    const p = await page.evaluate(PLAYING);
    return p.film && p.pour && p.film.ready >= 2 && p.film.w > 0 && p.pour.ready >= 2 && p.pour.w > 0 && !p.pour.paused ? p : null;
  }, 30_000);
  const before = await mp();
  await page.evaluate(IMAGE);
  await page.evaluate(MARK);
  await page.waitForTimeout(PLAY_MS);
  const b = await page.evaluate(PLAYING);
  out.playing = { a, b, moved: !!a && !!b.film && b.film.t !== a.film.t && !!b.pour && b.pour.t !== a.pour.t };
  out.bitmapsWhilePlaying = (await mp()).bitmaps - before.bitmaps;
  // The frame ask, called as the projector would call it, where the page offers one. A `draw` is
  // posted from nowhere else, so without these calls "no draw" would hold on any code at all.
  out.asked = await page.evaluate((n) => {
    const ask = window.__chromaglassFrame;
    if (typeof ask !== 'function') return 0;
    for (let i = 0; i < n; i++) ask(performance.now());
    return n;
  }, ASKS);
  await page.waitForTimeout(300);
  out.end = await mp();
  // The counter itself: one bitmap the check makes on the page moves it by one.
  out.counted = await page.evaluate(async () => {
    const n = window.__mp.bitmaps;
    (await createImageBitmap(new ImageData(2, 2))).close();
    return window.__mp.bitmaps - n;
  });
  await page.close();
  return out;
}

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
const stopServer = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
try {
  await untilServing(PORT, { child: server });
  // No gesture starts a video in a check.
  const browser = await launchChromium(chromium, { args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const c = await phase(browser, false);
    const d = await phase(browser, true);
    const play = (o) => (o.playing?.a
      ? `film ready ${o.playing.b.film?.ready} ${o.playing.b.film?.w} px at ${o.playing.a.film.t.toFixed(2)} then ${o.playing.b.film?.t.toFixed(2)} s; pour ready ${o.playing.b.pour?.ready} at ${o.playing.a.pour.t.toFixed(2)} then ${o.playing.b.pour?.t.toFixed(2)} s`
      : `not playing (wall ${o.wall})`);
    const kept = (o, type) => o.said.some((s) => s.includes(`[engine mac] ${type} stays on the page`));
    // What the page says, once each, that it went without. A zero of bitmaps passes as well on a
    // pump that never reached a ready film as on one that reached it and made none; these lines
    // are printed from inside the branches that would have made the bitmap, so all four said is
    // the film's frame, the pour's frame, the still and the mark each arriving and being refused.
    const WITHOUT = ['the film\'s frames', 'the poured video\'s frames', 'a poured still', 'the mark'];
    const unsaid = WITHOUT.filter((w) => !d.said.some((s) => s.includes(`[engine mac] ${w} not made on the page`)));

    line('control: without the door this page asks for a GPU adapter as it starts',
      c.end.adapter >= 1, `${c.end.adapter} asks`);
    const w = c.end.worker ?? {};
    const n = (k) => w[k] ?? 0;
    line('control: the film and the pour play and the page posts their frames, the still and the mark to a thread that takes them',
      !!c.playing?.moved && n('picture:film') >= FRAMES_MIN && n('pour:frame') >= FRAMES_MIN && n('picture:image') >= 1 && n('picture:mark') >= 1
        && c.bitmapsWhilePlaying >= 2 * FRAMES_MIN && c.counted === 1,
      `posted: film frames ${n('picture:film')}, pour frames ${n('pour:frame')}, still ${n('picture:image')}, mark ${n('picture:mark')}; ${c.bitmapsWhilePlaying ?? 'no'} bitmaps in ${PLAY_MS / 1000} s; ${play(c)}; the counter moved ${c.counted} for one made here`);
    line('control: the page offers the projector\'s frame ask, and asked, it posts a draw each time',
      c.end.frameAsk === 'function' && c.asked === ASKS && n('draw') === ASKS,
      `frame ask ${c.end.frameAsk}; asked ${c.asked ?? 0} times, ${n('draw')} draws posted to the thread`);

    const t = d.end.types ?? {};
    line('door: the plate went to the door (open, hello, rect and settings crossed, and the film\'s kind)',
      d.wall && d.end.listening >= 1 && t.open === 1 && t.hello >= 1 && t.rect >= 1 && t.settings >= 1 && d.end.films.includes('file') && d.end.unread === 0,
      `open ${t.open ?? 0}, hello ${t.hello ?? 0}, rect ${t.rect ?? 0}, settings ${t.settings ?? 0}, film kinds [${(d.end.films ?? []).join(', ')}]`);
    line('door: the page asked for no GPU adapter', d.end.adapter === 0, `${d.end.adapter} asks`);
    line('door: with the film and the pour playing and a still and the mark given, the page made no bitmap',
      !!d.playing?.moved && d.end.bitmaps === 0 && d.counted === 1 && unsaid.length === 0,
      `${d.end.bitmaps} bitmaps (${d.bitmapsWhilePlaying ?? 'no'} while playing); ${play(d)}; the counter moved ${d.counted} for one made here; ${unsaid.length ? `the page never said it went without ${unsaid.join(', ')}` : 'the page said it went without all four'}${d.end.bitmapStacks?.length ? `; from ${d.end.bitmapStacks[0]}` : ''}`);
    const stray = ['picture', 'pour', 'draw'].filter((k) => t[k] || kept(d, k));
    line('door: no picture, pour frame or draw was posted, to the door or short of it',
      d.wall && stray.length === 0, stray.length ? `posted: ${stray.map((k) => `${k} (${t[k] ? `${t[k]} crossed` : 'kept on the page'})`).join(', ')}` : 'none');
    line('door: the projector\'s frame ask is not set',
      d.wall && d.end.frameAsk === 'undefined' && d.asked === 0, `frame ask ${d.end.frameAsk}`);
    const errors = [...c.errors, ...d.errors];
    line('no page error in either phase', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');
    if (process.argv.includes('--show')) console.log(JSON.stringify({ control: c, door: d }, null, 1));
  } finally {
    await browser.close();
  }
} finally {
  stopServer();
}
const failed = results.filter((ok) => !ok).length;
console.log(failed ? `${failed} of ${results.length} FAILED` : `all ${results.length} ok`);
process.exit(failed ? 1 : 0);
