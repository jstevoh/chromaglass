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
 *   - the app counts the receiver;
 *   - clicked off, not serving.
 *
 * MIN_FPS. On the owner's Mac the page hands over 30 a second. On GitHub's Mac
 * VM a canvas read back into a VideoFrame takes 194-200 ms (measured for the
 * Live Show, 37x-4c, where buffer-made frames took 14-17), so a runner there
 * can only show the road works end to end, at 3 a second; the owner's Mac is
 * held to 25 (`CHROMAGLASS_NDI_MIN_FPS`, which the Mac runner's environment
 * sets). Skipped off a Mac, and said, when the build carries no libndi (a
 * fork's run, or one where NDI's download failed: desktop.yml says which).
 */
import { openNdiReceiver, masked } from './ndiReceiver.mjs';

const MIN_FPS = Number(process.env.CHROMAGLASS_NDI_MIN_FPS || (process.env.GITHUB_ACTIONS ? 3 : 25));

export async function ndiLine({ electronApp, check, skip, sleep }) {
  const name = `NDI out: the Show menu sends the plate as "ChromaGlass" through the app's own libndi, and a receiver takes at least ${MIN_FPS} frames a second, not black`;
  // Off a Mac only where CHROMAGLASS_LIBNDI names an NDI library for this system (a cloud session with NDI's Linux SDK).
  const given = process.env.CHROMAGLASS_LIBNDI || null;
  if (process.platform !== 'darwin' && !given) { skip(name, `the Mac app's NDI is checked on a Mac, or where CHROMAGLASS_LIBNDI names NDI's library; this is ${process.platform}`); return; }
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
  if (!lib || !existsSync(lib)) { skip(name, `this build carries no libndi (${lib ?? 'no resources path'}): desktop.yml's NDI step did not put one in`); return; }

  const at = await items();
  let ok = false, detail;
  if (!at.out) {
    detail = 'no ndi-out item in the Show menu';
  } else {
    const startOff = at.out.checked === false;
    const terms = /registered trademark of Vizrt NDI AB/.test(at.mark?.label ?? '') && /ndi\.video/.test(at.about?.label ?? '');
    await click();
    let on = await state();
    for (let t = 0; t < 50 && !(on?.serving || on?.error); t++) { await sleep(100); on = await state(); }
    const rx = openNdiReceiver({ libPath: lib, extraIps: '127.0.0.1' });
    let frames = 0, last = null, src = null, lit = false, counted = 0, mid = null;
    if (rx.ok && on?.serving) {
      src = await rx.waitFor('ChromaGlass', 10000);
      if (src) {
        // The helper counts connections once a second, and a receiver counts
        // only while it is connected: sample the app's count during the take,
        // not after it, when the receiver has already let go.
        let sampling = true;
        const sampler = (async () => {
          while (sampling) {
            const s = await state();
            if (s) { mid = s; counted = Math.max(counted, s.receivers ?? 0); }
            await sleep(250);
          }
        })();
        frames = await rx.take(src, 3000, (f) => {
          last = f;
          if (lit) return;
          for (let i = 0; i < 64 && !lit; i++) {
            const p = f.pixel(Math.floor(((i % 8) + 0.5) * f.width / 8), Math.floor((Math.floor(i / 8) + 0.5) * f.height / 8));
            if (p[0] > 8 || p[1] > 8 || p[2] > 8) lit = true;
          }
        });
        // One more of the helper's once-a-second counts while still connected.
        await sleep(1100);
        sampling = false;
        await sampler;
      }
    }
    rx.close?.();
    await click();
    let off = await state();
    for (let t = 0; t < 20 && off?.serving; t++) { await sleep(100); off = await state(); }
    const fps = frames / 3;
    ok = startOff && terms && on?.serving === true && on.from === from && !!src && fps >= MIN_FPS
      && last?.width === mid?.width && last?.height === mid?.height && lit && counted >= 1 && off?.serving === false;
    detail = `off at start ${startOff}; terms beside it ${terms}; on: serving ${on?.serving} from ${on?.from} (${on?.version ?? on?.error}); `
      + `${src ? `found ${masked(src.p_ndi_name)}` : 'no source found'}; ${frames} frames in 3 s (${fps.toFixed(1)}/s)${last ? ` at ${last.width}x${last.height}, the app says ${mid?.width}x${mid?.height} ${mid?.format ?? ''}, ${mid?.sendMs ?? '-'} ms a send` : ''}; `
      + `${lit ? 'lit' : 'black'}; receivers counted ${counted}; the helper took ${mid?.received ?? '-'} frames from the page, sent ${mid?.sent ?? '-'}, dropped ${mid?.dropped ?? '-'}${mid?.error ? ` (${mid.error})` : ''}; off: serving ${off?.serving}`;
  }
  check(name, ok, detail);
}
