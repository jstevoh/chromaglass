#!/usr/bin/env node
/**
 * The wall under Draw's pad (PLAN 8-draw-a; lib/padPicture.ts, DrawScreen).
 *
 *   npm run drawwall               # builds, then about half a minute; no GPU
 *   node --experimental-strip-types scripts/drawwall.mjs --app
 *                                  # the real laptop's frames (CI's macOS runner)
 *
 * Reported: Draw's frame was black. The remote got the laptop's settings and
 * not its picture, so a hand drew blind on the phone. Found while building
 * the fix: the pad's touches were the plate's points, and the wall shows the
 * middle of a plate half again as wide, turned with the dish. A touch at the
 * frame's top edge went to plate y = 1, off the wall, so with a picture
 * under the finger the colour would have landed somewhere else than it.
 *
 * Without a GPU (the Measure job): a real show server, the stand-in laptop's
 * state from a socket (as `npm run draw`), and a second stand-in display, a
 * browser page running the real `PadPictureSender` (bundled from src/) on a
 * canvas painted in four coloured quarters, 4:3, the shape a 16:9 frame
 * would get wrong. Judged on the remote, which is where the feature is:
 *
 *   asks only on Draw   no picture is sent before a remote asks; on Draw it
 *                       renews the lease every second, as wide as its frame;
 *                       in Controls it stops asking and the laptop stops
 *                       sending inside the lease's three seconds
 *   the picture         lands in the frame, painted: each quarter's colour
 *                       in its own quarter (the right way up, not mirrored),
 *                       at least 8 a second, under 60 kB each, and still
 *                       8 on a page busy 70 ms of every frame
 *   the wall's shape    the frame takes the picture's 4:3, says "wall 4:3",
 *                       and a touch at its middle is 0.5, 0.5 and its corner
 *                       the corner, every pad message marked `wall`
 *   a stalled laptop    pictures that stop dim the frame, so a frozen one is
 *                       not passed off as the wall now
 *
 * With `--app` (needs WebGPU frames: the Mac): the real app is the laptop.
 * The pictures are its frame task's (the only place a WebGPU canvas can be
 * read), not black, and the same colour as the plate photographed by its
 * own `grabFrame`; and on a dish turned a radian, a drop from the pad off the
 * middle changes the picture under the finger more than anywhere else. The
 * controls: the same point mapped without the dish's turn lands elsewhere on
 * the wall, and sent the old way (no `wall`, the plate's point) it does not
 * land there either, which is the bug the mapping fixes.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';
import { build } from 'esbuild';
import { launchChromium, port } from './chromium.mjs';
import { installFrameReader } from './frame.mjs';
import { DEFAULT_SETTINGS } from '../src/types.ts';

const APP = process.argv.includes('--app');
const PORT = port(4198, 'DRAWWALL_PORT');
const KEY = '4321';
const BASE = `http://localhost:${PORT}`;

let failed = 0, total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
const near = (a, b, tol = 0.02) => typeof a === 'number' && Math.abs(a - b) <= tol;
const wait = (ms) => new Promise(r => setTimeout(r, ms));

const server = spawn(process.execPath, ['server/remote-server.js'], {
  env: { ...process.env, PORT: String(PORT), SHOW_KEY: KEY, OSC_PORT: '0' },
  stdio: ['ignore', 'pipe', 'pipe'], detached: true,
});
const stop = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } };
process.on('exit', stop);
await new Promise((resolve, reject) => {
  const bail = setTimeout(() => reject(new Error('the show server did not start')), 30_000);
  let said = '';
  server.stdout.on('data', d => { said += String(d); if (said.includes('Show key')) { clearTimeout(bail); resolve(); } });
  server.stderr.on('data', d => { said += String(d); });
  server.on('exit', c => { clearTimeout(bail); reject(new Error(`the show server exited ${c}: ${said.slice(0, 300)}`)); });
});

const browser = await launchChromium(chromium, { headless: true });
const errors = [];

async function phone(width = 844, height = 390) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  page.on('pageerror', e => errors.push(`remote: ${e.message}`));
  const cdp = await ctx.newCDPSession(page);
  const tapAt = async (x, y) => {
    const pt = [{ x, y, id: 0, radiusX: 4, radiusY: 4, force: 0.5 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await page.goto(`${BASE}/?remote=1&key=${KEY}`, { waitUntil: 'networkidle' });
  for (let t = 0; t < 10_000; t += 200) {
    if (await page.locator('[data-testid="remote-draw"][data-linked="true"]').count()) break;
    await page.waitForTimeout(200);
  }
  return { ctx, page, tapAt, box: () => page.getByTestId('draw-wall').boundingBox() };
}
/*
  Where a window's pictures went, from the sender's trace (lib/padPicture.ts):
  the frames offered while a remote asked, those passed over because every
  place in flight was taken, and the median round trip split into its read
  back from the GPU and the worker's own encode. Printed beside each rate,
  so a slow one says whether the frames, the places or the encode held it.
*/
const med = (a) => { const v = a.filter(x => x >= 0).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : '–'; };
const traceSince = (t0, t1) => {
  if (!t0 || !t1) return 'no trace';
  const n = Math.min(t1.trips.length, t1.answered - t0.answered);
  const trips = t1.trips.slice(t1.trips.length - n);
  return `${t1.frames - t0.frames} frames offered, ${t1.full - t0.full} passed over with every place taken, ${t1.refused - t0.refused} refused (no GPU slot); round trip ${med(trips.map(t => t[2]))} ms (read ${med(trips.map(t => t[0]))}, encode ${med(trips.map(t => t[1]))})`;
};
const senderTrace = (wall) => wall.evaluate(() => structuredClone(window.__sender.trace));
const framesOf = async (page) => Number(await page.getByTestId('draw-picture').getAttribute('data-frames'));
/** The remote's painted picture as a G×H grid of mean colours (its own canvas, top row first). */
const gridOf = (page, G = 8, H = 6) => page.getByTestId('draw-picture').evaluate((c, [G, H]) => {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const out = [];
  for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < G; gx++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = Math.floor(gy * c.height / H); y < Math.floor((gy + 1) * c.height / H); y++)
      for (let x = Math.floor(gx * c.width / G); x < Math.floor((gx + 1) * c.width / G); x++) {
        const i = (y * c.width + x) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
      }
    out.push([r / n, g / n, b / n]);
  }
  return out;
}, [G, H]);

// The display role takes the relay's own display key (PLAN 14m), which the
// relay gives only to the machine it runs on, as the laptop's page asks for it.
const DISPLAY_KEY = (await (await fetch(`http://127.0.0.1:${PORT}/remote-info.json`)).json()).displayKey;
try {
  if (!APP) {
    // ── The stand-in laptop's state, as `npm run draw` ─────────────────
    const heard = [];
    const laptop = new WebSocket(`ws://127.0.0.1:${PORT}/remote-ws`);
    const snapshot = { settings: { ...DEFAULT_SETTINGS, layerCount: 1 }, activePresetId: 'classic', isActive: true, isAutomated: false, overlaysVisible: true, blackout: false };
    await new Promise((resolve, reject) => { laptop.once('open', resolve); laptop.once('error', reject); });
    laptop.send(JSON.stringify({ type: 'hello', role: 'display', key: DISPLAY_KEY }));
    laptop.send(JSON.stringify({ type: 'state', state: snapshot }));
    laptop.on('message', (raw) => {
      const m = JSON.parse(String(raw));
      if (m.type === 'request-state') laptop.send(JSON.stringify({ type: 'state', state: snapshot }));
      else heard.push(m);
    });

    // ── The picture's laptop: the real sender, on a painted canvas ─────
    const bundle = (await build({
      stdin: { contents: "export * from './src/lib/padPicture.ts'; export { WebGPUPadGrab } from './src/gpu/padGrab.ts';", resolveDir: process.cwd(), loader: 'ts' },
      bundle: true, format: 'iife', globalName: 'PP', write: false, logLevel: 'silent',
    })).outputFiles[0].text;
    const wall = await (await browser.newContext({ viewport: { width: 400, height: 300 } })).newPage();
    wall.on('pageerror', e => errors.push(`wall: ${e.message}`));
    // On the show server's own origin, as the laptop's page is: from about:blank
    // (an opaque origin) CI's Chromium never opened the socket at all.
    await wall.goto(`${BASE}/remote-info.json`);
    await wall.addScriptTag({ content: bundle });
    await wall.evaluate(({ url, key }) => {
      const c = document.createElement('canvas');
      c.width = 960; c.height = 720;   // 4:3
      (document.body ?? document.documentElement).append(c);
      const ctx = c.getContext('2d');
      // Four quarters, and a texture over them so the JPEG is a picture's size, not a flat one's.
      const paint = (t) => {
        const q = [['#ff0000', 0, 0], ['#00ff00', 480, 0], ['#0000ff', 0, 360], ['#ffffff', 480, 360]];
        for (const [col, x, y] of q) { ctx.fillStyle = col; ctx.fillRect(x, y, 480, 360); }
        ctx.globalAlpha = 0.25;
        for (let i = 0; i < 120; i++) {
          ctx.fillStyle = `hsl(${(i * 37 + t / 20) % 360} 80% 50%)`;
          ctx.beginPath(); ctx.arc((i * 97) % 960, (i * 53 + t / 10) % 720, 6 + (i % 5) * 3, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
      };
      const ws = new WebSocket(url);
      window.__asked = [];
      window.__sentWidths = [];
      window.__drawing = true;
      const sender = new window.PP.PadPictureSender((m) => { window.__sentWidths.push(m.w); ws.send(JSON.stringify(m)); });
      window.__sender = sender;
      window.__heard = {};
      window.__ws = ws;
      ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', role: 'display', key }));
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        window.__heard[m.type] = (window.__heard[m.type] ?? 0) + 1;
        if (m.type === 'pad-picture') { window.__asked.push({ width: m.width, at: performance.now() }); sender.want(m.width); }
      };
      // `__hold`: milliseconds of the page's thread taken each frame, as the
      // real plate's frame takes it (the Mac's show draws 18 a second).
      window.__hold = 0;
      /*
        The WebGPU show's way (`__mode = 'gpu'`): a texture the size of the
        canvas, in the Mac's canvas format, read by the real WebGPUPadGrab.
        Its quarters are in another order from the canvas's, so the pad's
        picture says which way it came.
      */
      window.__mode = '2d';
      /*
        \`__readLag\`: frames by which each GPU read lands later than it does
        here. On the Mac's show the read is queued behind the plate's own
        frames, and on a starved runner those frames are 70 ms each: there
        three pictures in flight came to 6.3 a second at 14 frames (#436's
        run), a round trip near 480 ms, seven frames. Here the trip is three
        (the read lands two frames on, the worker's answer one more), so four
        frames of lag make the Mac's seven. The lag is on the buffer's map
        itself, so the grab's slot is held through it as the Mac's is behind
        its queued frames: held after the map, the slots were free and a grab
        kept to three of them read 14.0 a second here; held in it, 7.0.
      */
      window.__readLag = 0;
      window.__lag = (v, n) => new Promise((resolve) => { const f = () => (--n <= 0 ? resolve(v) : requestAnimationFrame(f)); requestAnimationFrame(f); });
      if (typeof GPUBuffer !== 'undefined') {
        const map = GPUBuffer.prototype.mapAsync;
        GPUBuffer.prototype.mapAsync = function (...a) { return map.apply(this, a).then(v => (window.__readLag > 0 ? window.__lag(v, window.__readLag) : v)); };
      }
      window.__gpuStart = async () => {
        const adapter = await navigator.gpu?.requestAdapter();
        if (!adapter) return 'no WebGPU adapter';
        const device = await adapter.requestDevice();
        const W = 960, H = 720;
        const tex = device.createTexture({ size: [W, H], format: 'bgra8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
        // Blue, white over red, green; written as BGRA bytes.
        const quad = [[0, 0, 255], [255, 255, 255], [255, 0, 0], [0, 255, 0]];
        const data = new Uint8Array(W * H * 4);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const [r, g, b] = quad[(y < H / 2 ? 0 : 2) + (x < W / 2 ? 0 : 1)];
          data.set([b, g, r, 255], (y * W + x) * 4);
        }
        device.queue.writeTexture({ texture: tex }, data, { bytesPerRow: W * 4 }, [W, H]);
        const grab = new window.PP.WebGPUPadGrab(device);
        window.__gpu = { tex, grab, W, H, device };
        window.__mode = 'gpu';
        return 'ok';
      };
      const loop = (t) => {
        if (window.__drawing && window.__mode === 'gpu') {
          const { tex, grab, W, H } = window.__gpu;
          sender.tapGrab((w, h) => grab.grab(tex, w, h), W, H);
        } else if (window.__drawing) { paint(t); sender.tap(c); }
        for (const end = performance.now() + window.__hold; performance.now() < end;);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }, { url: `ws://localhost:${PORT}/remote-ws`, key: DISPLAY_KEY });
    for (let t = 0; t < 10_000 && (await wall.evaluate(() => window.__ws.readyState)) !== 1; t += 200) await wait(200);
    check('the stand-in laptop is on the relay', (await wall.evaluate(() => window.__ws.readyState)) === 1);
    await wait(1500);
    check('nothing is sent before a remote asks', (await wall.evaluate(() => window.__sender.sent)) === 0);

    const d = await phone();
    const { page } = d;
    // ── Asks only on Draw ─────────────────────────────────────────────
    // From the first ask: a slow runner links late, and the gaps are what is judged.
    for (let t = 0; t < 15_000 && (await wall.evaluate(() => window.__asked.length)) === 0; t += 200) await wait(200);
    await page.waitForTimeout(3200);
    const asked = await wall.evaluate(() => window.__asked);
    const why = asked.length ? '' : `; the laptop heard ${JSON.stringify(await wall.evaluate(() => window.__heard))}, the remote is ${await page.evaluate(() => document.visibilityState)}, linked ${await page.getByTestId('remote-draw').getAttribute('data-linked')}`;
    const w0 = await d.box();
    const gaps = asked.slice(1).map((a, i) => a.at - asked[i].at);
    check('on Draw the remote asks every second', asked.length >= 3 && gaps.every(g => g > 700 && g < 1500), `${asked.length} asks, gaps ${gaps.map(g => g.toFixed(0)).join(' ')}${why}`);
    check('as wide as its frame', asked.length > 0 && Math.abs(asked[asked.length - 1].width - Math.round(w0.width)) <= 1, `${asked.at(-1)?.width} vs ${w0.width.toFixed(0)}`);
    const widths = await wall.evaluate(() => window.__sentWidths);
    // The last: the frame narrowed from 16:9 to the picture's 4:3 on the first one, and asked again.
    check('and the picture is that wide (inside 160–480)', widths.length > 0 && widths.at(-1) === Math.max(160, Math.min(480, asked.at(-1).width)), `${widths.slice(-3).join(' ')}`);

    // ── The picture ───────────────────────────────────────────────────
    const f0 = await framesOf(page), q0 = await senderTrace(wall);
    await page.waitForTimeout(3000);
    const rate = ((await framesOf(page)) - f0) / 3;
    check('the picture lands in the frame, at least 8 a second', rate >= 8, `${rate.toFixed(1)}/s; ${traceSince(q0, await senderTrace(wall))}`);
    /*
      And on a busy page. The cloud's stand-in draws in a millisecond, and the
      Mac's show takes most of every frame: there one picture in flight came
      to 4.3 a second at 18 frames (CI, f70cf59), each round trip (the
      bitmap, the post to the worker, its answer) waiting for gaps between
      frames. Held 70 ms of every frame, the stand-in's page draws 14 a
      second, and one picture in flight takes two of them: 7.0 a second,
      red. Three in flight take one every frame: 13.7.
    */
    await wall.evaluate(() => { window.__hold = 70; });
    await page.waitForTimeout(500);
    const g0 = await framesOf(page), q1 = await senderTrace(wall);
    const r0 = await wall.evaluate(() => { window.__fr = 0; const n = () => { window.__fr++; if (window.__hold) requestAnimationFrame(n); }; requestAnimationFrame(n); return 0; });
    await page.waitForTimeout(3000);
    const busy = ((await framesOf(page)) - g0) / 3;
    const fps = (await wall.evaluate(() => window.__fr)) / 3 + r0;
    const busyTrace = traceSince(q1, await senderTrace(wall));
    await wall.evaluate(() => { window.__hold = 0; });
    check('and on a page drawing 14 frames a second, still at least 8', busy >= 8 && fps < 16, `${busy.toFixed(1)}/s at ${fps.toFixed(1)} frames/s; ${busyTrace}`);
    const { sent, bytes, via } = await wall.evaluate(() => ({ sent: window.__sender.sent, bytes: window.__sender.bytes, via: window.__sender.via }));
    // Off the page's idle time: toBlob there gave the Mac's busy show 2 a second.
    check('encoded in a worker', via === 'worker', via);
    check('each under 60 kB', sent > 0 && bytes / sent < 60_000, `${(bytes / Math.max(1, sent) / 1000).toFixed(1)} kB`);
    const pic = await page.getByTestId('draw-picture').boundingBox();
    const w1 = await d.box();
    check('the picture fills the frame', pic && near(pic.x, w1.x, 1.5) && near(pic.y, w1.y, 1.5) && near(pic.width, w1.width, 3) && near(pic.height, w1.height, 3),
      `${JSON.stringify(pic)} in ${JSON.stringify(w1)}`);
    const g = await gridOf(page, 2, 2);
    const is = ([r, gg, b], want) => want.every((v, i) => (v ? [r, gg, b][i] > 140 : [r, gg, b][i] < 110));
    check('each quarter in its own quarter (the right way up, not mirrored)',
      is(g[0], [1, 0, 0]) && is(g[1], [0, 1, 0]) && is(g[2], [0, 0, 1]) && is(g[3], [1, 1, 1]),
      g.map(c => c.map(v => v.toFixed(0)).join(',')).join(' | '));
    check('the picture is shown, not hidden', (await page.getByTestId('draw-picture').evaluate(c => getComputedStyle(c).opacity)) === '1');

    // ── The WebGPU show's way: read on the GPU ────────────────────────
    /*
      The app on WebGPU does not hand the sender its canvas: on the Mac's
      show the 2D canvas's readback waited behind the plate, 6.3 pictures a
      second at 30 frames. It shrinks the frame's texture on its own device
      and reads that back (gpu/padGrab.ts). Here the real grab reads a
      texture in the Mac's format (BGRA) whose quarters are in another
      order, so the pad's picture shows which way it came, the right way up
      and in the right colours, and at the rate on a busy page. Needs
      WebGPU: `PW_WEBGPU=1`, as CI's step runs it.
    */
    if (process.env.PW_WEBGPU) {
      const started = await wall.evaluate(() => window.__gpuStart());
      check('the GPU\'s read starts (software WebGPU)', started === 'ok', started);
      if (started === 'ok') {
        await page.waitForTimeout(1000);
        const gg = await gridOf(page, 2, 2);
        check('read on the GPU, each quarter in its own quarter, in its own colour',
          is(gg[0], [0, 0, 1]) && is(gg[1], [1, 1, 1]) && is(gg[2], [1, 0, 0]) && is(gg[3], [0, 1, 0]),
          gg.map(c => c.map(v => v.toFixed(0)).join(',')).join(' | '));
        await wall.evaluate(() => { window.__hold = 70; window.__fr = 0; const n = () => { window.__fr++; if (window.__hold) requestAnimationFrame(n); }; requestAnimationFrame(n); });
        await page.waitForTimeout(500);
        const k0 = await framesOf(page), q2 = await senderTrace(wall);
        const fr0 = await wall.evaluate(() => window.__fr);
        await page.waitForTimeout(3000);
        const gpuRate = ((await framesOf(page)) - k0) / 3;
        const gpuFps = ((await wall.evaluate(() => window.__fr)) - fr0) / 3;
        const gpuTrace = traceSince(q2, await senderTrace(wall));
        check('and at least 8 a second on a page drawing 14 frames', gpuRate >= 8 && gpuFps < 16, `${gpuRate.toFixed(1)}/s at ${gpuFps.toFixed(1)} frames/s; ${gpuTrace}`);
        /*
          And with each read landing four frames later, as a starved Mac's
          does behind the plate's queued frames (PLAN 8-draw-a-4): the
          places in flight must cover a trip of seven frames, or the pad
          gets three pictures a trip, 6 a second where 14 frames were drawn.
          The trace's "passed over" says which held it.
        */
        await wall.evaluate(() => { window.__readLag = 4; });
        await page.waitForTimeout(1000);
        const l0 = await framesOf(page), q3 = await senderTrace(wall);
        const lr0 = await wall.evaluate(() => window.__fr);
        await page.waitForTimeout(3000);
        const lagRate = ((await framesOf(page)) - l0) / 3;
        const lagFps = ((await wall.evaluate(() => window.__fr)) - lr0) / 3;
        const lagTrace = traceSince(q3, await senderTrace(wall));
        check('and with each read landing four frames later (a starved Mac\'s plate ahead of it), still at least 8', lagRate >= 8 && lagFps < 16, `${lagRate.toFixed(1)}/s at ${lagFps.toFixed(1)} frames/s; ${lagTrace}`);
        // The GPU's own slots: as many reads out at once as the sender lets out.
        const slots = await wall.evaluate(() => {
          const { tex, device } = window.__gpu;
          const grab = new window.PP.WebGPUPadGrab(device);
          let n = 0;
          for (let i = 0; i < 20; i++) if (grab.grab(tex, 160, 120)) n++;
          return { n, want: window.PP.PAD_PICTURE_IN_FLIGHT };
        });
        check('and the GPU\'s read holds as many pictures out at once as the sender lets out', slots.n === slots.want && slots.want >= 8, `${slots.n} of ${slots.want}`);
        /*
          And the sender lets that many out: reads that never land, offered
          a frame every 70 ms on its own clock (past the pace, inside the
          two-second watchdog), start exactly PAD_PICTURE_IN_FLIGHT and pass
          the rest over. The lag line above holds at a sender kept to four
          (8.3 a second, a margin of nothing), so this is what pins eight.
        */
        const places = await wall.evaluate(() => {
          let t = 0, starts = 0;
          const s = new window.PP.PadPictureSender(() => {}, () => t);
          s.want(480);
          for (let i = 0; i < 20; i++, t += 70) s.tapGrab(() => { starts++; return new Promise(() => {}); }, 960, 720);
          return { starts, full: s.trace.full, want: window.PP.PAD_PICTURE_IN_FLIGHT };
        });
        check('and the sender lets that many out, and passes the rest over', places.starts === places.want && places.full === 20 - places.want, `${places.starts} started, ${places.full} passed over, of ${places.want}`);
        await wall.evaluate(() => { window.__hold = 0; window.__readLag = 0; window.__mode = '2d'; });
        await page.waitForTimeout(1500);
      }
    } else {
      console.log(' --   the GPU\'s read: run with PW_WEBGPU=1 (CI does)');
    }

    // ── The wall's shape ──────────────────────────────────────────────
    check('the frame takes the picture\'s 4:3', near(w1.width / w1.height, 4 / 3, 0.02), `${w1.width.toFixed(0)}×${w1.height.toFixed(0)}`);
    check('and says so', (await page.getByTestId('draw-wall').innerText()).includes('wall 4:3'));
    let n = heard.length;
    await d.tapAt(w1.x + w1.width / 2, w1.y + w1.height / 2);
    await wait(300);
    const mid = heard.slice(n).find(m => m.type === 'drop');
    check('a touch at its middle is 0.5, 0.5, marked as the wall\'s', mid && near(mid.x, 0.5) && near(mid.y, 0.5) && mid.wall === true, JSON.stringify(mid));
    n = heard.length;
    await d.tapAt(w1.x + w1.width * 0.9, w1.y + w1.height * 0.1);
    await wait(300);
    const corner = heard.slice(n).find(m => m.type === 'drop');
    check('near its top right corner is 0.9, 0.9', corner && near(corner.x, 0.9) && near(corner.y, 0.9) && corner.wall === true, JSON.stringify(corner));

    // ── Controls: the asking stops, and so do the pictures ────────────
    await page.getByTestId('draw-controls').tap();
    await page.waitForTimeout(3500);
    const s1 = await wall.evaluate(() => window.__sender.sent);
    await page.waitForTimeout(1000);
    const s2 = await wall.evaluate(() => window.__sender.sent);
    check('in Controls the laptop stops sending inside the lease', s1 === s2 && !(await wall.evaluate(() => window.__sender.wanted)), `${s1} → ${s2}`);

    // ── A stalled laptop dims the frame ──────────────────────────────
    await page.getByTestId('remote-pad-fullscreen').evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.getByTestId('remote-pad-fullscreen').tap();
    await page.waitForTimeout(1500);
    const before = await page.getByTestId('draw-picture').evaluate(c => getComputedStyle(c).opacity);
    await wall.evaluate(() => { window.__drawing = false; });
    await page.waitForTimeout(3000);
    const after = await page.getByTestId('draw-picture').evaluate(c => getComputedStyle(c).opacity);
    check('back on Draw the picture comes back, and dims when the laptop stops drawing', before === '1' && Number(after) < 0.5, `${before} → ${after}`);
    await d.ctx.close();
    laptop.close();
  } else {
    // ── The real laptop ───────────────────────────────────────────────
    const CALM = {
      turbulenceScale: 0, audioImpact: 0, plateRock: 0, beatSqueeze: 0, buoyancy: 0, rainDrip: 0, glassSmear: 0,
      vibrationFrequency: 0, centerGravity: 0, rotationSpeed: 0, spinImpulse: 0, bubbles: 0,
      audioMappings: { velocity: 'none', density: 'none', color: 'none', rotation: 'none' },
    };
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await installFrameReader(ctx);
    const display = await ctx.newPage();
    display.on('pageerror', e => errors.push(`display: ${e.message}`));
    // Milk Marble, not Classic (19ak-64e, the owner's choice 2026-12-17). Classic is one of
    // the looks whose water and oil are dyed apart, and since #1619 a water drop on such a
    // look takes the water's own colour (`ownDye`, src/sim/dropSplash.ts): the pad's drop
    // arrives magenta on magenta water, so what this check measures, a new colour under the
    // finger, shrank from peaks of 210-287 to 81-160 on both Macs while the Air's bar (three
    // times its drift, about 135-150) stayed put, and the check flipped. The drop still
    // landed in the right cell every time; the plate just stopped showing it. The bar is
    // unchanged. On a look that is not dyed apart the drop keeps the pad's colour, and of six
    // looks measured twice each on the Air (debb9ce) Milk Marble gave the strongest landing
    // (356-357 against a bar of 3, drift 1) and two runs that nearly match; Comet drifts past
    // anything a cell can show, and Classic also lost its first control to the low contrast.
    await display.goto(`${BASE}/?debug&look=milk-marble&key=${KEY}`, { waitUntil: 'networkidle' });
    for (let i = 0; i < 120 && !((await display.evaluate(() => window.chromaglassDebug?.()?.frames ?? 0)) > 30); i++) await display.waitForTimeout(250);
    await display.evaluate((c) => window.chromaglassSettings?.(c), CALM);
    const d = await phone();
    const { page } = d;
    /*
      The rate is the steady one, counted from the first picture painted,
      and how soon that first one comes is its own check: counted from the
      link, the window held the first ask's round trip and the worker's
      start, and the two were one number that said neither. The display's
      own frames a second are printed beside it: the pictures cannot come
      faster than the frames they are taken from.
    */
    const linked = Date.now();
    while (!((await framesOf(page)) > 0) && Date.now() - linked < 10_000) await page.waitForTimeout(50);
    const first = (Date.now() - linked) / 1000;
    check('the first picture reaches Draw within 2 s of the link', first <= 2, `${first.toFixed(2)} s`);
    const shown = async () => ({ f: await framesOf(page), ...(await display.evaluate(() => ({ d: window.chromaglassDebug?.()?.frames ?? 0, q: structuredClone(window.chromaglassDebug?.()?.padPicture?.trace ?? null) }))) });
    const a = await shown();
    await page.waitForTimeout(3000);
    const b = await shown();
    const rate = (b.f - a.f) / 3;
    check('the laptop\'s own frames reach Draw, at least 8 a second', rate >= 8, `${rate.toFixed(1)}/s, the display drawing ${((b.d - a.d) / 3).toFixed(1)} frames/s; ${traceSince(a.q, b.q)}`);
    const pad = await display.evaluate(() => { const p = window.chromaglassDebug?.()?.padPicture; return p && { ...p, trace: undefined }; });
    check('each under 60 kB', pad && pad.sent > 0 && pad.bytes / pad.sent < 60_000, JSON.stringify(pad));
    // On the GPU (gpu/padGrab.ts): the canvas's way gave 6.3/s at 30 frames here.
    check('the show reads its frames for Draw on the GPU', pad?.from === 'gpu', pad?.from);
    const mean = (grid) => [0, 1, 2].map(i => grid.reduce((s, c) => s + c[i], 0) / grid.length);
    const remoteMean = mean(await gridOf(page, 4, 3));
    const frame = await display.evaluate(() => window.__cgFrame(64, 36));
    const plateMean = frame ? [0, 1, 2].map(i => { let s = 0; for (let p = i; p < frame.length; p += 4) s += frame[p]; return s / (frame.length / 4); }) : null;
    check('the picture is not black', Math.max(...remoteMean) > 12, remoteMean.map(v => v.toFixed(0)).join(','));
    check('and is the plate\'s colour (against its own grabFrame)', plateMean && remoteMean.every((v, i) => Math.abs(v - plateMean[i]) < 20),
      `pad ${remoteMean.map(v => v.toFixed(0)).join(',')} plate ${plateMean?.map(v => v.toFixed(0)).join(',')}`);

    /*
      Where a drop lands, on a turned dish. The dish is set to a radian round
      (with CALM it holds there), and four drops go to a point off the
      middle; the picture's 8×6 grid is read before and after, and the
      change's centre (the cells over three medians, weighted) must sit on
      the point, its most changed cell the point's own. Two controls, sent
      straight onto the relay as an older remote would (no \`wall\`):
      - the same point through the camera with the dish's turn left out,
        which is on the wall by construction (same distance from the middle)
        and must land elsewhere: the turn is part of the mapping;
      - the point as the plate's own (the old pad), which must not land
        there either (off the wall, or somewhere else on it).
    */
    const G = 8, H = 6, U = 0.6875, V = 0.5833, TURN = 1.0;
    await display.evaluate((a) => window.chromaglassRotation?.([a, a]), TURN);
    await display.waitForTimeout(300);
    const cellOf = (u, v) => Math.min(G - 1, Math.floor(u * G)) + Math.min(H - 1, Math.floor((1 - v) * H)) * G;
    const change = (a, b) => a.map((c, i) => Math.abs(c[0] - b[i][0]) + Math.abs(c[1] - b[i][1]) + Math.abs(c[2] - b[i][2]));
    const settle = async () => { await page.waitForTimeout(1500); return gridOf(page, G, H); };
    const judge = (diff) => {
      const want = cellOf(U, V);
      const order = diff.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
      const median = [...diff].sort((a, b) => a - b)[Math.floor(diff.length / 2)];
      let su = 0, sv = 0, sw = 0;
      diff.forEach((v, i) => {
        const wgt = Math.max(0, v - 3 * median);
        su += wgt * ((i % G) + 0.5) / G; sv += wgt * (1 - (Math.floor(i / G) + 0.5) / H); sw += wgt;
      });
      const at = sw > 0 ? [su / sw, sv / sw] : null;
      return { want, top: order[0][1], peak: order[0][0], here: diff[want], median, at, off: at ? Math.hypot(at[0] - U, at[1] - V) : Infinity };
    };
    const say = (j) => `cell ${j.want}: ${j.here.toFixed(0)}, most changed ${j.top} (${j.peak.toFixed(0)}), median ${j.median.toFixed(0)}, centre ${j.at ? j.at.map(v => v.toFixed(2)).join(',') : 'none'}`;
    const w = await d.box();
    const a0 = await settle();
    const drift = Math.max(...change(a0, await settle()));
    const b0 = await gridOf(page, G, H);
    for (let i = 0; i < 4; i++) { await d.tapAt(w.x + U * w.width, w.y + (1 - V) * w.height); await page.waitForTimeout(120); }
    const hit = judge(change(b0, await settle()));
    check('a drop from the pad lands under the finger on a turned dish', hit.top === hit.want && hit.off < 0.1 && hit.peak > 3 * Math.max(hit.median, drift),
      `${say(hit)}, drift ≤ ${drift.toFixed(0)}`);
    const old = new WebSocket(`ws://127.0.0.1:${PORT}/remote-ws`);
    await new Promise((resolve, reject) => { old.once('open', resolve); old.once('error', reject); });
    old.send(JSON.stringify({ type: 'hello', role: 'controller', key: KEY }));
    await wait(300);
    /*
      What the display itself did over a control's window, printed beside
      it (PLAN 8-draw-a-6). On four GitHub Mac runs of two heads (#896's
      branch, #893's) the first control read the same whole-wall change,
      "median 383 to 392, centre none", where its other runs read median 3
      or 4: something moved the whole picture in that window, the same way
      each time. Its own frame says whether that was the plate or only the
      pad's picture, and the tip, rock, spin and rung whether the dish was
      tipped, sloshed or rebuilt. Read only, no bar.
    */
    const plateNow = () => display.evaluate(async ([G, H]) => {
      const d = window.chromaglassDebug?.(), f = d?.fluids?.[0];
      const px = await window.__cgFrame(64, 36);
      const grid = px ? Array.from({ length: G * H }, (_, c) => {
        let r = 0, g = 0, b = 0, n = 0;
        for (let y = Math.floor(c / G) * 36 / H; y < (Math.floor(c / G) + 1) * 36 / H; y++)
          for (let x = (c % G) * 64 / G; x < ((c % G) + 1) * 64 / G; x++) { const i = (y * 64 + x) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
        return [r / n, g / n, b / n];
      }) : null;
      const n2 = (v) => (typeof v === 'number' ? +v.toFixed(3) : v);
      return { grid, tip: f && [f.tiltX, f.tiltY, f.rockX, f.rockY].map(n2), spin: Array.from(d?.spin?.current ?? []).map(n2), rung: d?.governor?.rung?.grid ?? null, steps: f?.stepCount ?? null };
    }, [G, H]);
    const plateSaid = (p0, p1) => {
      const own = p0.grid && p1.grid ? [...change(p0.grid, p1.grid)].sort((a, b) => a - b)[Math.floor(G * H / 2)].toFixed(0) : '?';
      return `; the display's own frame changed by median ${own}, tip/rock ${JSON.stringify(p0.tip)} → ${JSON.stringify(p1.tip)}, spin ${JSON.stringify(p0.spin)} → ${JSON.stringify(p1.spin)}, rung ${p0.rung} → ${p1.rung}, steps ${p0.steps} → ${p1.steps}`;
    };
    const sendOld = async (x, y) => {
      const c0 = await gridOf(page, G, H);
      const p0 = await plateNow();
      for (let i = 0; i < 4; i++) { old.send(JSON.stringify({ type: 'drop', x, y, layer: 0, amount: 0.5 })); await wait(120); }
      const j = judge(change(c0, await settle()));
      j.display = plateSaid(p0, await plateNow());
      return j;
    };
    const flat = await display.evaluate(([u, v]) => window.chromaglassDebug?.()?.wallToPlate(u, v, 0, false), [U, V]);
    const unturned = flat ? await sendOld(flat.x, flat.y) : null;
    check('the control: through the camera without the dish\'s turn, it lands on the wall elsewhere',
      unturned && unturned.peak > 3 * Math.max(unturned.median, drift) && unturned.top !== unturned.want && unturned.off > 0.15,
      unturned ? say(unturned) + unturned.display : 'no wallToPlate on the display');
    const plain = await sendOld(U, V);
    check('the control: as the plate\'s own point (the old pad), it does not land there', plain.top !== plain.want && plain.off > 0.15, say(plain) + plain.display);
    const held = await display.evaluate(() => window.chromaglassDebug?.()?.rotation?.current ?? null);
    check('and the dish held its turn throughout', Array.isArray(held) ? Math.abs(held[0] - TURN) < 0.05 : Math.abs(Number(held) - TURN) < 0.05, JSON.stringify(held));
    old.close();
    await d.ctx.close();
  }
} catch (e) {
  check('ran to the end', false, String(e?.stack ?? e).slice(0, 400));
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
stop();
console.log(`\n${total - failed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
