/**
 * The Mac app's NDI® line in `npm run desktop` (PLAN.md 13.3, NDI out).
 *
 * NDI® is a registered trademark of Vizrt NDI AB (https://ndi.video/).
 *
 * `npm run ndiout` holds the helper and the switch in plain node; this is the
 * packed app as it ships, with the library desktop.yml put inside it
 * (desktop/fetch-ndi.mjs), and a receiver in this process bound to that same
 * library (scripts/ndiReceiver.mjs), which finds the app's source the way a
 * VJ app does. The line:
 *
 *   - the Show menu has `ndi-out`, unchecked at start, with NDI's trademark
 *     line and its link to ndi.video beside it (the SDK's terms);
 *   - clicked on, within five seconds `globalThis.__chromaglassNdi` says
 *     serving, with libndi loaded from inside the app (`from: 'app'`, never a
 *     copy elsewhere on the runner), or from `CHROMAGLASS_LIBNDI` where the
 *     run names one (a run from the repo, or NDI's Linux SDK in a cloud
 *     session under xvfb);
 *   - a receiver finds "(ChromaGlass)" and takes frames for three seconds:
 *     at least `MIN_FPS` a second, at the size the app says it sends, and not
 *     black (a presented WebGPU canvas read outside its frame task answers
 *     black, the trap lib/frameTaps.ts exists for: of 64 points across the
 *     frame, at least one brighter than 8 in some channel);
 *   - on the WebGPU engine, the page read the frames on the GPU (`grabNdiFrame`, PLAN
 *     13.3-9), not through the canvas's VideoFrame, whose readback held the
 *     frame task (`CHROMAGLASS_NDI_READ` names another road by hand);
 *   - the app counts the receiver;
 *   - clicked off, not serving.
 *
 * MIN_FPS. On the owner's Mac the page hands over 30 a second, and any run
 * there (by hand, under maclock, or on a self-hosted runner) is held to 25.
 * GitHub's own Mac VM is not timed at all (the owner's choice, 2026-12-05,
 * PLAN 13.3-9b). Its GPU process stalls on any readback: a canvas read into a
 * VideoFrame took 194-200 ms there (37x-4c), the GPU read of 13.3-9 143 ms to
 * 1.5 s, and its plate ran anywhere from 0 to 50 a second with NDI off, so a
 * rate bar there, even 3 a second, went red on unrelated PRs and measured the
 * VM, not the app. On the owner's Air the same line, before and after 13.3-9,
 * took 26.3 and 26.0 a second, then 29.0 and 28.7 (four alternating runs,
 * 2026-12-05): the bar is one real hardware meets. On the VM the line still
 * holds everything else (the source, the size, a lit and moving picture, the
 * GPU road, the helper sending what it took, off), and that needs at least
 * two frames, so frames arriving is still checked, only not how fast.
 * `CHROMAGLASS_NDI_MIN_FPS` sets a bar anywhere, the VM included, for a
 * machine said aloud.
 *
 * When it skips, and when it fails instead. Skipped off a Mac without
 * CHROMAGLASS_LIBNDI, and in a run from the repo with no library to hand.
 * The packed app (`--packaged`) is what ships, and NDI Out is a Pro feature
 * of it: a packed build without libndi fails, unless desktop.yml's NDI step
 * said NDI's download failed (`CHROMAGLASS_NDI_FETCH=failed`, with its
 * warning). And the packed app on a Mac must load its own signed copy, so a
 * run that names another with CHROMAGLASS_LIBNDI fails rather than testing
 * that one in its place.
 *
 * What makes each clause mean something (the check's review, 2026-11-29):
 *   - the source is the app's by its exact name, not any "(ChromaGlass)" on
 *     the network (the owner's own app may be running beside the check);
 *   - receivers are counted against the count before this receiver joined;
 *   - the size is the wall (the window in its screen's pixels) fitted the way src/lib/ndiOut.ts
 *     fits it, worked out here, not the helper's echo of what the page said;
 *   - "lit" is a picture: of an 8 x 8 grid, the commonest colour under 90%
 *     of the points, and the first and last frames differing (the plate
 *     moves; a frozen or flat stage fails);
 *   - most of what the page handed over was sent (a helper dropping every
 *     frame is how the transferred-buffer fault looked);
 *   - off means the source leaves the network, not only the main process's
 *     own flag.
 */
import { openNdiReceiver, masked } from './ndiReceiver.mjs';

// GitHub's own VM, not a self-hosted runner (the test scripts/macdeploy.mjs makes).
const HOSTED_VM = !!process.env.GITHUB_ACTIONS && process.env.RUNNER_ENVIRONMENT !== 'self-hosted';
const MIN_FPS = process.env.CHROMAGLASS_NDI_MIN_FPS ? Number(process.env.CHROMAGLASS_NDI_MIN_FPS) : HOSTED_VM ? null : 25;

/** The stage NDI sends for a canvas this size: the rule in src/lib/ndiOut.ts (ndiStageSize), worked out apart. */
const stageFor = (w, h) => {
  const k = Math.min(1, 1920 / w, 1080 / h);
  const even = (n) => Math.max(2, Math.round((n * k) / 2) * 2);
  return { width: even(w), height: even(h) };
};

/** The frames the page's frame loop drew a second over `ms` (chromaglassDebug's count), or null where it has none. */
const framesIn = async (page, ms) => {
  const read = () => page?.evaluate(() => {
    const f = window.chromaglassDebug?.()?.frames;
    return typeof f === 'number' ? { f, t: performance.now() } : null;
  }).catch(() => null) ?? null;
  const a = await read();
  await new Promise((r) => setTimeout(r, ms));
  const b = await read();
  return a && b && b.t > a.t ? Math.round(((b.f - a.f) * 1000) / (b.t - a.t) * 10) / 10 : null;
};

/** An 8 x 8 grid of a frame's colours, quantised to 16 levels a channel. */
const grid = (f) => {
  const g = [];
  for (let i = 0; i < 64; i++) {
    const p = f.pixel(Math.floor(((i % 8) + 0.5) * f.width / 8), Math.floor((Math.floor(i / 8) + 0.5) * f.height / 8));
    g.push([p[0], p[1], p[2]]);
  }
  return g;
};

export async function ndiLine({ electronApp, page, packaged = false, check, skip, sleep }) {
  const name = `NDI out: the Show menu sends the plate as "ChromaGlass" through the app's own libndi, and a receiver takes ${MIN_FPS == null ? "its frames (not timed on GitHub's VM)" : `at least ${MIN_FPS} frames a second`}, not black`;
  // Off a Mac only where CHROMAGLASS_LIBNDI names an NDI library for this system (a cloud session with NDI's Linux SDK).
  const given = process.env.CHROMAGLASS_LIBNDI || null;
  if (process.platform !== 'darwin' && !given) { skip(name, `the Mac app's NDI is checked on a Mac, or where CHROMAGLASS_LIBNDI names NDI's library; this is ${process.platform}`); return; }
  const shipped = packaged && process.platform === 'darwin';
  if (shipped && given) { check(name, false, 'the packed app must load its own libndi: unset CHROMAGLASS_LIBNDI for a --packaged run'); return; }
  const state = () => electronApp.evaluate(() => {
    const s = globalThis.__chromaglassNdi;
    return s ? JSON.parse(JSON.stringify(s)) : null;
  }).catch(() => null);
  const items = () => electronApp.evaluate(({ Menu }) => {
    const m = Menu.getApplicationMenu();
    const one = (id) => { const i = m?.getMenuItemById(id); return i ? { checked: i.checked, label: i.label, enabled: i.enabled } : null; };
    return { out: one('ndi-out'), about: one('ndi-about'), mark: one('ndi-trademark') };
  }).catch(() => ({}));
  const click = () => electronApp.evaluate(({ Menu }) => { Menu.getApplicationMenu().getMenuItemById('ndi-out').click(); });
  // The app's own copy, or the one this run named (the app looks there first too: desktop/libndi.js).
  const lib = given ?? await electronApp.evaluate(() => `${process.resourcesPath}/ndi/libndi.dylib`).catch(() => null);
  const from = given ? 'CHROMAGLASS_LIBNDI' : 'app';
  const { existsSync } = await import('node:fs');
  if (!lib || !existsSync(lib)) {
    const why = `this build carries no libndi (${lib ?? 'no resources path'})`;
    if (shipped && process.env.CHROMAGLASS_NDI_FETCH !== 'failed') { check(name, false, `${why}, and nothing said NDI's download failed: the download would ship without NDI Out`); return; }
    skip(name, shipped ? `${why}: desktop.yml's NDI step says NDI's download failed` : `${why}: a run from the repo with no NDI library to hand (set CHROMAGLASS_LIBNDI)`);
    return;
  }

  const at = await items();
  let ok = false, detail;
  if (!at.out) {
    detail = 'no ndi-out item in the Show menu';
  } else {
    const startOff = at.out.checked === false;
    const terms = /registered trademark of Vizrt NDI AB/.test(at.mark?.label ?? '') && /ndi\.video/.test(at.about?.label ?? '');
    // CHROMAGLASS_NDI_READ=frame or =pixels measures the canvas's reads (a
    // VideoFrame's copy, getImageData of a stage kept in memory) in place of
    // the engine's GPU read, by hand.
    const prefer = ['gpu', 'frame', 'pixels'].includes(process.env.CHROMAGLASS_NDI_READ) ? process.env.CHROMAGLASS_NDI_READ : undefined;
    // The road the frames must take. On the WebGPU engine (every Mac's, on
    // Metal) its frames are read on the GPU since 13.3-9, off the frame task:
    // the canvas's VideoFrame read held the task for the whole readback (501
    // of 507 ms a frame on GitHub's Mac VM, the plate down from 17.1 frames a
    // second to 2.6). A WebGPU page whose frames came the canvas's way has
    // lost that fix, whatever its rate. The engine is the page's own word
    // (chromaglassDebug's label, "WebGPU · 256² · 1.0x"), not the platform's:
    // a page on the WebGL engine has only the canvas's road.
    const engine = await page?.evaluate(() => window.chromaglassDebug?.()?.engine ?? null).catch(() => null) ?? null;
    const road = prefer ?? (/webgpu/i.test(engine ?? '') ? 'gpu' : null);
    if (prefer) await page?.evaluate((pr) => window.__cgNdi?.(pr), prefer).catch(() => null);
    // The plate's own rate, NDI off and then during the take (PLAN 13.3-9).
    // On GitHub's Mac VM the take came in at 0 to 10 a second while the same
    // page drew 23 to 59 a second in the ambient line moments later, and the
    // page skipped almost no frame for the two already in the post: so the
    // frame task itself ran slower while NDI was on, and these two numbers say
    // by how much, in the same run.
    const drawnBefore = await framesIn(page, 1000);
    await click();
    let on = await state();
    for (let t = 0; t < 50 && !(on?.serving && on?.source) && !on?.error; t++) { await sleep(100); on = await state(); }
    const base = on?.receivers ?? 0;
    const rx = openNdiReceiver({ libPath: lib, extraIps: '127.0.0.1' });
    let frames = 0, last = null, src = null, counted = 0, mid = null, first = null, wall = null, wallBefore = null, pageSide = null, drawnDuring = null;
    // The wall, read here from the windows and not from the plate's canvas,
    // whose size is the governor's rung (PLAN 13.3-8: GitHub's Mac VM drew
    // the plate at 768x576 for a 1024x768 wall, and NDI sent the canvas's
    // size). The largest canvas on the page was read before, which was some
    // other canvas there. With a projector open (the projector line leaves
    // one open on the stand-in screen) the wall is the projector page's own
    // pixels, which it announces to the show as the stage
    // (components/CastDisplay.tsx); with none, the show window at its
    // screen's ratio held to 1..3 (lib/platform.ts wallPixelsFor). The first
    // run of this line read only the show window, 1024x656, and the frames
    // came at the projector's 1024x768. The plate's own canvas is read beside
    // it, to say in the line when a lower rung was being drawn up.
    const wallNow = async () => {
      const cast = electronApp.windows().find((w) => /[?&]cast=/.test(w.url()));
      const px = (w) => w.evaluate(() => {
        const r = window.devicePixelRatio || 1;
        return { width: Math.max(1, Math.round(window.innerWidth * r)), height: Math.max(1, Math.round(window.innerHeight * r)), w: window.innerWidth, h: window.innerHeight, r };
      }).catch(() => null);
      const proj = cast ? await px(cast) : null;
      const win = proj ? null : await px(page);
      const drawn = await page?.evaluate(() => { const c = document.getElementById('liquid-canvas'); return c ? `${c.width}x${c.height}` : null; }).catch(() => null);
      if (!drawn) return null;
      if (proj) return { width: proj.width, height: proj.height, by: 'projector', drawn };
      if (!win) return null;
      const r = Math.max(1, Math.min(3, win.r));
      return { width: Math.max(1, Math.round(win.w * r)), height: Math.max(1, Math.round(win.h * r)), by: 'window', drawn };
    };
    if (rx.ok && on?.serving && on.source) {
      src = await rx.waitFor(on.source, 10000, { exact: true });
      if (src) {
        // The helper counts connections once a second, and a receiver counts
        // only while it is connected: sample the app's count during the take,
        // not after it, when the receiver has already let go.
        // The wall's size before and after the take: the window can still be
        // settling (the owner's Air read 2880x1602 in one run and 2940x1846 in
        // the next), and the frame is right if it fits either.
        wallBefore = await wallNow();
        let sampling = true;
        const sampler = (async () => {
          while (sampling) {
            const s = await state();
            if (s) { mid = s; counted = Math.max(counted, s.receivers ?? 0); }
            await sleep(250);
          }
        })();
        const during = framesIn(page, 3000);
        frames = await rx.take(src, 3000, (f) => { if (!first) first = grid(f); last = f; });
        drawnDuring = await during;
        // One more of the helper's once-a-second counts while still connected.
        await sleep(1100);
        sampling = false;
        await sampler;
        pageSide = await page?.evaluate(() => window.__cgNdi?.() ?? null).catch(() => null);
        wall = await wallNow();
      }
    }
    const lastGrid = last ? grid(last) : null;
    const counts = new Map();
    for (const p of lastGrid ?? []) { const k = p.map((v) => v >> 4).join(','); counts.set(k, (counts.get(k) ?? 0) + 1); }
    const commonest = Math.max(0, ...counts.values()) / 64;
    const moved = first && lastGrid ? lastGrid.filter((p, i) => p.some((v, c) => Math.abs(v - first[i][c]) > 4)).length : 0;
    const bright = (lastGrid ?? []).some((p) => p.some((v) => v > 8));
    const lit = bright && commonest < 0.9 && moved >= 1;
    const wants = [wallBefore, wall].filter(Boolean).map((w) => stageFor(w.width, w.height));
    const want = wants.find((w) => w.width === last?.width && w.height === last?.height) ?? wants[wants.length - 1] ?? null;
    await click();
    let off = await state();
    for (let t = 0; t < 20 && off?.serving; t++) { await sleep(100); off = await state(); }
    // The source leaves the network: NDI says goodbye when the sender is destroyed.
    let gone = !src;
    for (let t = 0; t < 40 && !gone; t++) { gone = !rx.sources(100).some((s) => s.p_ndi_name === src.p_ndi_name); if (!gone) await sleep(150); }
    rx.close?.();
    const fps = frames / 3;
    const kept = (mid?.sent ?? 0) > 0 && (mid?.dropped ?? 0) < (mid?.received ?? 0) / 2;
    ok = startOff && terms && on?.serving === true && on.from === from && !!src && frames >= 2 && (MIN_FPS == null || fps >= MIN_FPS)
      && (!road || pageSide?.path === road)
      && !!want && last?.width === want.width && last?.height === want.height && lit && kept && counted >= base + 1 && off?.serving === false && gone;
    detail = `off at start ${startOff}; terms beside it ${terms}; on: serving ${on?.serving} from ${on?.from} (${on?.version ?? on?.error}); `
      + `${src ? `found ${masked(src.p_ndi_name)}` : 'no source found'}; ${frames} frames in 3 s (${fps.toFixed(1)}/s)`
      + `${last ? ` at ${last.width}x${last.height}, the wall ${[wallBefore, wall].filter(Boolean).map((w) => `${w.width}x${w.height} by the ${w.by} (plate drawn ${w.drawn})`).join(' then ') || 'not read'} fits to ${wants.map((w) => `${w.width}x${w.height}`).join(' or ') || '-'}, ${mid?.format ?? '-'}, ${mid?.sendMs ?? '-'} ms a send` : ''}; `
      + `${lit ? 'lit' : 'not a picture'} (commonest colour ${Math.round(commonest * 100)}% of 64, ${moved} of 64 moved, ${bright ? 'bright' : 'black'}); `
      + `the page (${engine ?? 'no engine said'}) read by ${pageSide?.path ?? '-'}${road ? ` (${road} wanted)` : ''} at ${pageSide?.readMs ?? '-'} ms a frame (the first ${pageSide?.firstMs ?? '-'} ms), ${pageSide?.tapMs ?? '-'} ms of it in the frame task, offered ${pageSide?.offered ?? '-'}, posted ${pageSide?.posted ?? '-'}, skipped ${pageSide?.skipped ?? '-'}; `
      + `the plate drew ${drawnBefore ?? '-'}/s with NDI off, ${drawnDuring ?? '-'}/s during the take; `
      + `receivers ${base} before, ${counted} during; the helper took ${mid?.received ?? '-'} frames from the page, sent ${mid?.sent ?? '-'}, dropped ${mid?.dropped ?? '-'}`
      + `${mid?.refused && Object.keys(mid.refused).length ? ` (${Object.entries(mid.refused).map(([k, v]) => `${k} ${v}`).join(', ')})` : ''}${mid?.error ? ` "${mid.error}"` : ''}; `
      + `off: serving ${off?.serving}, source ${gone ? 'gone' : 'still listed'}`;
  }
  check(name, ok, detail);
}
