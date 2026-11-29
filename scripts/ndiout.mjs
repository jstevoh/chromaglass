#!/usr/bin/env node
/**
 * Does NDI® Out hand the plate to NDI as it was drawn, and to nobody below Pro?
 * (PLAN.md 13.3)
 *
 *   npm run ndiout            # about ten seconds; the real-NDI part when libndi is here
 *
 * NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/).
 *
 * The Mac app sends the plate as an NDI source in three steps (desktop/ndi.js):
 * the page copies the plate and posts the pixels on a port, the NDI helper
 * process (desktop/ndiHelper.js) takes each frame, and libndi, bound through
 * koffi (desktop/libndi.js), compresses and sends it. This drives the helper
 * and the main process's switch in plain node, with no Electron and no GPU,
 * in two parts.
 *
 * Part 1, a stand-in libndi (scripts/ndistub/libndi_stub.c, compiled here with
 * the machine's C compiler). It remembers every frame it was handed, so each
 * line reads the other end rather than our own count:
 *
 *   found      a path with no library is "not on this Mac" with where it
 *              looked, never a throw; the stand-in is found by its path
 *   starts     the helper says serving, as "ChromaGlass", with the name NDI
 *              announces, and asked NDI not to clock the frames (the stand-in
 *              refuses a sender that does: two clocks beat)
 *   frames     60 frames of 1280 x 720 BGRA, rows padded to a 5376-byte stride,
 *              arrive as sent: size, FourCC, stride, 30/1, progressive, a
 *              timecode NDI synthesizes, and a checksum of every byte the
 *              pointer reaches equal to this side's (a field out of place or a
 *              pointer to the wrong memory reads back wrong)
 *   behind     with NDI taking 25 ms a frame, 12 frames posted at once: every
 *              one acknowledged, sent + dropped = 12, some dropped, and the
 *              last one sent the newest (a slow compress makes the plate late
 *              by one frame, never by a queue)
 *   refused    a frame whose bytes are shorter than its stride x height is
 *              not handed to C (it would be read past its end), and counted
 *   receivers  the helper reports NDI's own count of connected receivers
 *   stops      stop destroys the sender and says not serving
 *   Pro        the main process's switch below Pro starts no helper and says
 *              why; at Pro it forks desktop/ndiHelper.js and hands the page
 *              and the helper the two ends of one port; a licence that lapses
 *              stops it; a helper that dies unasked is said, and off
 *
 * Part 2, NDI's own library, when `CHROMAGLASS_LIBNDI` names it (the SDK's
 * libndi.so or libndi.dylib; NDI's licence keeps it out of this repository,
 * so CI's logic shard runs part 1 only and says so). A receiver bound to the
 * same library (scripts/ndiReceiver.mjs) finds "ChromaGlass" the way a VJ app
 * does (asked at 127.0.0.1 as well, for a container with no multicast),
 * connects, and takes frames for three seconds while the helper sends a
 * four-colour test card at 30 a second:
 *
 *   arrives    at least 60 frames in three seconds, at the size sent
 *   colours    each quarter's centre within 24 of its colour in every channel
 *              (NDI's SpeedHQ is lossy; a swapped R and B misses by 200)
 *   counted    the helper's own state says one receiver
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { MessageChannel } from 'node:worker_threads';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadNdi, FOURCCS } from '../desktop/libndi.js';
import { runNdiHelper } from '../desktop/ndiHelper.js';
import { makeNdiOut, NDI_PRO_ONLY } from '../desktop/ndi.js';
import { openNdiReceiver } from './ndiReceiver.mjs';

let failed = 0, passed = 0, skipped = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const skip = (name, why) => { skipped++; console.log(` skip  ${name} — ${why}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The helper on a stand-in parent port, its frames on a node MessagePort dressed as Electron's MessagePortMain. */
function helperOn(load) {
  const said = [];
  const handlers = [];
  const parent = { on: (_ev, fn) => handlers.push(fn), postMessage: (m) => said.push(m) };
  const { port1, port2 } = new MessageChannel();
  const mainLike = {
    on: (_ev, fn) => port1.on('message', (data) => fn({ data, ports: [] })),
    start: () => {}, postMessage: (m) => port1.postMessage(m), close: () => port1.close(),
  };
  let exited = false;
  const h = runNdiHelper(parent, { load, exit: () => { exited = true; } });
  const acks = { n: 0 };
  port2.on('message', (m) => { if (m?.type === 'ack') acks.n += 1; });
  return {
    h, said, acks, page: port2, exited: () => exited,
    tell: (m, ports = []) => { for (const fn of handlers) fn({ data: m, ports }); },
    start: () => { for (const fn of handlers) fn({ data: { type: 'start', name: 'ChromaGlass' }, ports: [mainLike] }); },
    last: () => said[said.length - 1],
    close: () => { port2.close(); port1.close(); },
  };
}

const waitFor = async (pred, ms = 3000) => { const until = Date.now() + ms; while (Date.now() < until) { if (pred()) return true; await sleep(10); } return pred(); };

/* ---------------- Part 1: the stand-in ---------------- */
const dir = join(tmpdir(), 'chromaglass-ndistub');
mkdirSync(dir, { recursive: true });
const stubPath = join(dir, process.platform === 'darwin' ? 'libndi_stub.dylib' : 'libndi_stub.so');
const src = new URL('./ndistub/libndi_stub.c', import.meta.url).pathname;
let built = true;
try {
  execFileSync(process.env.CC || 'cc', ['-shared', '-fPIC', '-O1', '-o', stubPath, src], { stdio: 'pipe' });
} catch (e) {
  built = false;
  check('the stand-in libndi compiles', false, String(e.stderr ?? e.message).slice(0, 300));
}

if (built) {
  const missing = loadNdi({ env: { CHROMAGLASS_LIBNDI: join(dir, 'nothing-here.so') }, resourcesPath: null, platform: 'linux' });
  const found = loadNdi({ env: { CHROMAGLASS_LIBNDI: stubPath }, resourcesPath: null });
  check('found: no library is "not on this Mac" with where it looked; the stand-in is found by its path',
    !missing.ok && /not on this Mac/.test(missing.error) && missing.tried.some((t) => t.includes('nothing-here')) && found.ok && found.from === 'CHROMAGLASS_LIBNDI',
    `${missing.error}; ${found.ok ? `loaded from ${found.from}` : found.error}`);

  // The koffi that bound libndi, so the struct types it declared are this one's too.
  const koffi = found.lib.koffi;
  const so = koffi.load(stubPath);
  const VideoFrame = found.lib.types.VideoFrame;
  const stub = {
    set: so.func('void stub_set(int sleep, int conns)'),
    count: so.func('int stub_count(int which)'),
    last: so.func('const NDIlib_video_frame_v2_t *stub_last(void)'),
    sum: so.func('uint64_t stub_sum(void)'),
    first: so.func('uint32_t stub_first(void)'),
  };
  const lastFrame = () => koffi.decode(stub.last(), VideoFrame);

  const run = helperOn(() => loadNdi({ env: { CHROMAGLASS_LIBNDI: stubPath }, resourcesPath: null }));
  run.start();
  await waitFor(() => run.last()?.serving);
  const st = run.last();
  check('starts: serving as "ChromaGlass", under the name NDI announces, with NDI not clocking the frames',
    st?.serving === true && st.name === 'ChromaGlass' && st.source === 'STUB (ChromaGlass)' && stub.count(0) === 1,
    `serving ${st?.serving}, name ${st?.name}, source ${st?.source}, created ${stub.count(0)}${st?.error ? `, ${st.error}` : ''}`);

  // 60 frames, each numbered in its first pixel, rows padded past the width.
  const W = 1280, H = 720, STRIDE = W * 4 + 256;
  let want = 0n;
  const frameOf = (n) => {
    const b = new Uint8Array(STRIDE * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W * 4; x++) b[y * STRIDE + x] = (x * 7 + y * 13 + n) & 255;
    new DataView(b.buffer).setUint32(0, n, true);
    return b;
  };
  const sumOf = (b) => { let s = 0n; for (let y = 0; y < H; y++) for (let x = 0; x < W * 4; x++) s = (s * 31n + BigInt(b[y * STRIDE + x])) & 0xffffffffffffffffn; return s; };
  for (let n = 1; n <= 60; n++) {
    const b = frameOf(n);
    if (n === 60) want = sumOf(b);
    run.page.postMessage({ width: W, height: H, stride: STRIDE, format: 'BGRA', fps: 30, data: b.buffer }, [b.buffer]);
    await waitFor(() => run.acks.n >= n, 1000);
  }
  const f = lastFrame();
  check('frames: 60 of 1280 x 720 BGRA arrive as sent (size, FourCC, stride, 30/1, progressive, synthesized timecode, every byte)',
    stub.count(2) === 60 && f.xres === W && f.yres === H && f.FourCC === FOURCCS.BGRA && f.line_stride_in_bytes === STRIDE && f.frame_rate_N === 30 && f.frame_rate_D === 1
      && f.frame_format_type === 1 && f.timecode === 9223372036854775807n && stub.sum() === want && stub.first() === 60,
    `${stub.count(2)} sent; ${f.xres}x${f.yres} fourcc 0x${f.FourCC.toString(16)} stride ${f.line_stride_in_bytes} rate ${f.frame_rate_N}/${f.frame_rate_D} format ${f.frame_format_type}; checksum ${stub.sum() === want ? 'equal' : 'differs'}; last frame #${stub.first()}`);

  // Behind: NDI slow, a burst of frames.
  stub.set(25, 0);
  const before = { sent: stub.count(2), acks: run.acks.n, dropped: run.h.state.dropped };
  for (let n = 101; n <= 112; n++) { const b = frameOf(n); run.page.postMessage({ width: W, height: H, stride: STRIDE, format: 'BGRA', fps: 30, data: b.buffer }, [b.buffer]); }
  await waitFor(() => run.acks.n - before.acks >= 12, 3000);
  const sentB = stub.count(2) - before.sent, droppedB = run.h.state.dropped - before.dropped;
  check('behind: with NDI at 25 ms a frame, a burst of 12 is all acknowledged, sent + dropped = 12, some dropped, the newest sent last',
    run.acks.n - before.acks === 12 && sentB + droppedB === 12 && droppedB >= 1 && stub.first() === 112,
    `${run.acks.n - before.acks} acked, ${sentB} sent, ${droppedB} dropped, last sent #${stub.first()}`);
  stub.set(0, 0);

  // Refused: a short buffer.
  const sentR = stub.count(2), droppedR = run.h.state.dropped;
  const short = new Uint8Array(W * 4 * (H - 1));
  run.page.postMessage({ width: W, height: H, stride: W * 4, format: 'BGRA', fps: 30, data: short.buffer }, [short.buffer]);
  await waitFor(() => run.h.state.dropped > droppedR, 1000);
  check('refused: a frame shorter than stride x height never reaches C, and is counted', stub.count(2) === sentR && run.h.state.dropped === droppedR + 1,
    `sent ${stub.count(2) - sentR}, dropped ${run.h.state.dropped - droppedR}`);

  stub.set(0, 2);
  await waitFor(() => run.last()?.receivers === 2, 2500);
  check('receivers: the helper reports NDI\'s own count of connected receivers', run.last()?.receivers === 2, `said ${run.last()?.receivers}`);

  run.tell({ type: 'stop' });
  await waitFor(() => run.exited(), 1000);
  check('stops: the sender destroyed, not serving, the helper ends', stub.count(1) === 1 && run.last()?.serving === false && run.exited(),
    `destroyed ${stub.count(1)}, serving ${run.last()?.serving}, exited ${run.exited()}`);
  run.close();
}

/* ---------------- the main process's switch ---------------- */
{
  const forks = [];
  const pagePorts = [];
  let pro = false;
  const fakeChild = () => {
    const ev = {};
    const c = {
      posted: [], killed: false,
      on: (name, fn) => { ev[name] = fn; return c; },
      postMessage: (m, ports) => c.posted.push({ m, ports }),
      kill: () => { c.killed = true; ev.exit?.(0); },
      emit: (name, v) => ev[name]?.(v),
      stdout: null, stderr: null,
    };
    return c;
  };
  const utilityProcess = { fork: (path, args, opts) => { const c = fakeChild(); forks.push({ path, opts, c }); return c; } };
  class MessageChannelMain { constructor() { this.port1 = { side: 1 }; this.port2 = { side: 2 }; } }
  const window = { isDestroyed: () => false, webContents: { send: () => {}, postMessage: (ch, m, ports) => pagePorts.push({ ch, ports }) } };
  const out = makeNdiOut({ utilityProcess, MessageChannelMain, window: () => window, isPro: () => pro });
  const below = out.set(true);
  check('Pro: below Pro the switch starts no helper and says why', below === NDI_PRO_ONLY && forks.length === 0 && out.state().on === false, `said "${below}", ${forks.length} forks`);
  pro = true;
  const at = out.set(true);
  const fk = forks[0];
  const toHelper = fk?.c.posted[0];
  check('Pro: at Pro it forks the NDI helper and gives the helper and the page the two ends of one port',
    at === null && forks.length === 1 && /ndiHelper\.js$/.test(fk.path) && toHelper?.m.type === 'start' && toHelper.ports[0]?.side === 1
      && pagePorts[0]?.ch === 'chromaglass:ndi-port' && pagePorts[0].ports[0]?.side === 2 && out.state().on === true,
    `forked ${fk?.path?.split('/').pop()}; helper got ${toHelper?.m.type} with port ${toHelper?.ports[0]?.side}; page got ${pagePorts[0]?.ch} with port ${pagePorts[0]?.ports[0]?.side}`);
  out.pageLoaded();
  check('Pro: a page that reloads gets a fresh pair, the helper its new end', fk.c.posted[1]?.m.type === 'port' && pagePorts.length === 2, `${fk.c.posted[1]?.m.type}, ${pagePorts.length} page ports`);
  pro = false;
  out.tierChanged();
  check('Pro: a licence that lapses stops it and says why', fk.c.posted.some((p) => p.m.type === 'stop') && out.state().on === false && out.state().error === NDI_PRO_ONLY, `on ${out.state().on}, "${out.state().error}"`);
  pro = true;
  out.set(true);
  const second = forks[1];
  second?.c.emit('exit', 139);
  check('Pro: a helper that dies unasked is said, and NDI Out is off', out.state().on === false && /stopped \(exit 139\)/.test(out.state().error ?? ''), `on ${out.state().on}, "${out.state().error}"`);
}

/* ---------------- Part 2: NDI's own library ---------------- */
const real = process.env.CHROMAGLASS_LIBNDI;
if (!real || !existsSync(real)) {
  skip('real NDI: a receiver finds "ChromaGlass" and takes the test card', 'set CHROMAGLASS_LIBNDI to the NDI SDK\'s libndi (its licence keeps it out of the repository)');
} else {
  const run = helperOn(() => loadNdi({ env: { CHROMAGLASS_LIBNDI: real }, resourcesPath: null }));
  run.start();
  await waitFor(() => run.last()?.serving || run.last()?.error, 5000);
  const W = 640, H = 360;
  const COLOURS = { tl: [0, 0, 220], tr: [0, 200, 0], bl: [210, 40, 20], br: [235, 235, 235] }; // BGR
  const card = () => {
    const b = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = COLOURS[`${y < H / 2 ? 't' : 'b'}${x < W / 2 ? 'l' : 'r'}`];
      const i = (y * W + x) * 4;
      b[i] = c[0]; b[i + 1] = c[1]; b[i + 2] = c[2]; b[i + 3] = 255;
    }
    return b;
  };
  const sending = setInterval(() => { const b = card(); run.page.postMessage({ width: W, height: H, stride: W * 4, format: 'BGRA', fps: 30, data: b.buffer }, [b.buffer]); }, 1000 / 30);
  const rx = openNdiReceiver({ libPath: real, extraIps: '127.0.0.1' });
  const source = rx.ok ? await rx.waitFor('ChromaGlass', 10000) : null;
  let last = null;
  const frames = source ? await rx.take(source, 3000, (fr) => { last = fr; }) : 0;
  check('real NDI: a receiver finds "ChromaGlass" and takes at least 60 frames in 3 s at the size sent',
    !!source && frames >= 60 && last?.width === W && last?.height === H,
    `${run.last()?.version ?? run.last()?.error}; source ${source?.p_ndi_name ?? 'not found'} at ${source?.p_url_address ?? '-'}; ${frames} frames${last ? `, ${last.width}x${last.height} ${last.fourcc}` : ''}`);
  const at = { tl: [W / 4, H / 4], tr: [(3 * W) / 4, H / 4], bl: [W / 4, (3 * H) / 4], br: [(3 * W) / 4, (3 * H) / 4] };
  const misses = last ? Object.entries(at).map(([k, [x, y]]) => {
    const px = last.pixel(Math.round(x), Math.round(y));
    return { k, px: px.slice(0, 3), miss: Math.max(...COLOURS[k].map((v, i) => Math.abs(v - px[i]))) };
  }) : [];
  check('real NDI: each quarter of the card arrives its colour, within 24 in every channel',
    misses.length === 4 && misses.every((m) => m.miss <= 24), misses.map((m) => `${m.k} ${m.px.join(',')} (off ${m.miss})`).join('; ') || 'no frame');
  await waitFor(() => run.last()?.receivers >= 1, 1500);
  check('real NDI: the helper counts the receiver', run.last()?.receivers >= 1, `said ${run.last()?.receivers}`);
  clearInterval(sending);
  run.tell({ type: 'stop' });
  rx.close?.();
  run.close();
}

console.log(`\n${passed} passed, ${failed} failed${skipped ? `, ${skipped} skipped` : ''}`);
process.exit(failed === 0 ? 0 : 1);
