#!/usr/bin/env node
/**
 * Does the intro cover the opening, and only the opening?
 *
 *   npm run intro          (software WebGPU off a Mac: a plate to wait on)
 *
 * What was asked: an intro on the first load that covers the latency of
 * what loads behind it (src/lib/intro.ts). The plate is black on its
 * starting frame for as long as the opening's pipelines compile, nine to
 * seventeen seconds on CI's Mac with the shader cache empty (PLAN.md 14v),
 * and the window is black before that while the app downloads. The intro is
 * drawn by `index.html` so that it paints first, is taken into the plate's
 * frame when the app is up, and fades on the plate's first frame.
 *
 * The built site is served on a slowed network, as `npm run loadtime`
 * serves it, so that "before the app has arrived" is a stretch of time and
 * not a tie. What is judged is the feature, never how long a runner took:
 *
 *   1. the first frame the page draws has the intro in it, before the app's
 *      chunk has arrived
 *   2. it moves only by transform and opacity, which the compositor runs
 *      while the page's thread is held, and it does move
 *   3. once the app is up it is in the plate's frame and the plate's size,
 *      on the desk and on a phone, and never what a press lands on
 *   4. it starts to leave on the frame the plate first steps, not before
 *      and not after, fades (not a cut), and is gone from the page
 *   5. a press on the desk leaves it up; a press on it, or a key, takes it away
 *   6. a browser with no WebGPU sees the failure screen, not the intro
 *   7. the remote and a cast never show it, not even before the app has run
 *   8. an app that never arrives: it leaves when the way out appears
 *   8b. and on a phone, while it waits, its loading line counts the bytes
 *      that have come, on one line inside the screen, and the way out comes
 *      8 s after the last of them on a link the browser calls 4g
 *   8c. and 24 s after the last of them on a link it calls 3g
 *   9. it holds still while the opening builds, its render pipelines one
 *      at a time and its compute kernels after them, and moves again once
 *      every build has settled
 *   9b. and it is still from the page's first frame until then, through
 *      Chromium starting the GPU
 *   9c. its loading line says what the show is waiting for, in order, counts
 *      the opening's builds to the last, and never changes its words while a
 *      render pipeline compiles
 *
 * And it prints how much of the wait it covered: from the first paint to
 * the plate's first step, the share of that time the intro was up.
 */
import { chromium } from 'playwright';
import { launchChromium } from './chromium.mjs';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';

const checks = [];
const check = (n, ok, d = '') => { checks.push({ ok: !!ok }); console.log(` ${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); };

const DIST = resolve(process.env.INTRO_DIST ?? 'dist');
/** Pictures of each opening, when asked for: INTRO_SHOTS=<dir>. */
const SHOTS = process.env.INTRO_SHOTS ? resolve(process.env.INTRO_SHOTS) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const RTT_MS = 100;
const DOWN_MBPS = 10;

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = join(DIST, path);
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
// Not `{ present: true }` (PLAN 14v-12b asked): on Linux's software WebGPU the plain
// headless launch ran this whole script in a cloud session, 16 of 16 with no
// "device lost" line (the log line `open()` keeps for a loss), while asking
// the browser to present put the first plate step at 39 s instead of 16 s and turned
// line 4 red (the plate stepped on the frame the intro was already leaving for it, no
// fade). The loss this guards against is the watchdog's, which a CI run on the Linux
// sweep would print beside any failure; if one ever does, try present there, not here.
const browser = await launchChromium(chromium);

/*
  Read from the page every frame, from before its first: whether the intro
  was in that frame and showing, the first frame the lead plate had stepped,
  and the first frame the intro was leaving. Frames are counted, not timed:
  a software plate's frames are hundreds of milliseconds apart, and "the
  same frame" is the claim.
*/
const instruments = () => {
  const w = window;
  const at = w.__introAt = { frames: 0, shown: 0, hidden: 0, renders: [], moving: [] };
  /*
    Every render pipeline asked of the GPU, from its ask to its settle, seen
    from outside the app: check 9 holds the intro's frames against the
    opening's. Its own record (`__cgIntro.still`) says only when it meant to
    hold still; this is when the compiles really were under way.
  */
  const make = w.GPUDevice?.prototype?.createRenderPipelineAsync;
  if (make) {
    w.GPUDevice.prototype.createRenderPipelineAsync = function (desc) {
      const r = [performance.now(), null, desc?.label ?? ''];
      at.renders.push(r);
      const p = make.call(this, desc);
      const end = () => { r[1] = performance.now(); };
      p.then(end, end);
      return p;
    };
  }
  /*
    When it left the page, from the removal itself: the frames that read
    everything else can stall a second and a half on a software plate just
    as the plate starts, and a frame-sampled "gone" read 3,007 ms on a run
    where the page had removed it a second after it began to leave (#286).
  */
  new MutationObserver(() => {
    if (at.removedAt === undefined && at.shown > 0 && !document.getElementById('cg-intro')) at.removedAt = performance.now();
  }).observe(document, { childList: true, subtree: true });
  const frame = () => {
    const n = ++at.frames;
    const el = document.getElementById('cg-intro');
    const on = !!el && el.isConnected;
    const style = on ? getComputedStyle(el) : null;
    // Up and not leaving: when it was, and whether anything in it was
    // turning on this frame (a paused animation is not).
    if (on && style.display !== 'none' && !el.classList.contains('cg-out')) {
      // And how many were paused, and on which frame: still is a paused
      // animation, not none at all (9b).
      const anims = el.getAnimations({ subtree: true });
      at.moving.push([performance.now(), anims.some((a) => a.playState === 'running'), anims.filter((a) => a.playState === 'paused').length, n]);
    }
    // Seen and showing, or there and hidden by the page itself: the remote
    // and a cast must have the second and never the first, on every frame,
    // not only on one that might come after the app has removed it.
    if (on && style.display !== 'none') at.shown++;
    if (on && style.display === 'none') at.hidden++;
    if (n === 1) {
      at.firstFrame = performance.now();
      at.firstFrameIntro = on && style.display !== 'none' && style.opacity === '1';
    }
    if (at.leaving === undefined && at.shown > 0 && (!on || el.classList.contains('cg-out'))) { at.leaving = n; at.leavingAt = performance.now(); }
    /*
      The fade, as the page started it: a transition on opacity, and how
      long. Not its opacity frame by frame: on a software plate the first
      steps stall the page's frames for a second and a half just after it
      starts, so samples of it were a coin flip between four readings of 1
      and one of 0.94 (the compositor runs it whether or not they come).
    */
    if (at.leaving !== undefined && on && at.fade === undefined) {
      const t = el.getAnimations().find((a) => a.transitionProperty === 'opacity');
      if (t) at.fade = { ms: +t.effect.getTiming().duration, to: +getComputedStyle(el).getPropertyValue('opacity') };
    }
    if (at.leaving !== undefined && !on && at.goneAt === undefined) at.goneAt = performance.now();
    if (at.stepped === undefined) {
      const f = w.chromaglassDebug?.()?.fluids?.[0];
      if (f && typeof f.stepCount !== 'number') at.noCount = true;
      if ((f?.stepCount ?? 0) > 0) { at.stepped = n; at.steppedAt = performance.now(); }
    }
    // Every frame until the intro has gone from the page and the plate has
    // stepped (or three seconds of frames on a page that never shows it).
    const done = at.goneAt !== undefined && at.stepped !== undefined;
    if (!done && !(at.shown === 0 && performance.now() - at.firstFrame > 3000) && n < 20000) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

/** One opening of `query`; `prep` runs in the page before anything else. */
async function open(query, { viewport = { width: 1440, height: 900 }, phone = false, slow = false, prep = null } = {}) {
  const context = await browser.newContext({ viewport, ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}) });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log(`   page error: ${e.message}`));
  // What the app says of its own opening ("ChromaGlass: …", a warning when
  // the pipelines were not all built ahead), kept to print beside a failure.
  // A lost device too: its line does not name the app, and a loss rebuilds
  // the whole setup, the one sign of it from outside (PLAN 14v-12b).
  page.cgSaid = [];
  page.on('console', (m) => { if (/ChromaGlass|device lost/.test(m.text())) page.cgSaid.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  if (slow) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: RTT_MS, downloadThroughput: DOWN_MBPS * 1e6 / 8, uploadThroughput: 2e6 / 8 });
  }
  if (prep) await page.addInitScript(prep);
  await page.addInitScript(instruments);
  await page.goto(`${base}/${query}`, { waitUntil: 'domcontentloaded' });
  return page;
}

const intro = (page) => page.evaluate(() => {
  const el = document.getElementById('cg-intro');
  const frame = document.querySelector('[data-testid="plate-frame"]');
  const r = el?.getBoundingClientRect();
  // The frame's inside: on the desk it has a one-pixel border.
  const b = frame?.getBoundingClientRect();
  const f = b ? { left: b.left + frame.clientLeft, top: b.top + frame.clientTop, width: frame.clientWidth, height: frame.clientHeight } : null;
  const hit = r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
  return {
    there: !!el && el.isConnected,
    leaving: !!el && el.classList.contains('cg-out'),
    inPlate: !!el && !!frame && frame.contains(el),
    rect: r ? [r.left, r.top, r.width, r.height].map(Math.round) : null,
    frame: f ? [f.left, f.top, f.width, f.height].map(Math.round) : null,
    window: [innerWidth, innerHeight],
    hitIsIntro: !!hit && !!el && el.contains(hit),
    hit: hit ? `${hit.tagName.toLowerCase()}${hit.id ? '#' + hit.id : ''}` : null,
    record: { ...(window.__cgIntro ?? {}) },
    at: { ...(window.__introAt ?? {}) },
  };
});
const waitFor = async (page, fn, arg, ms) => { try { await page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }); return true; } catch { return false; } };
const s = (ms) => (ms === undefined || ms === null ? 'never' : `${(ms / 1000).toFixed(2)} s`);
const sameRect = (a, b) => !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) <= 1);

console.log(`intro: ${DIST}, the desk over ${RTT_MS} ms round trips at ${DOWN_MBPS} Mb/s`);

// ── The desk, on the slowed network ───────────────────────────────────
{
  const page = await open('?debug&look=classic', { slow: true });
  // Taken in by the plate's frame once the app is up.
  await waitFor(page, () => !!document.querySelector('[data-testid="plate-frame"] #cg-intro') || !document.getElementById('cg-intro'), null, 60000);
  const up = await intro(page);
  const anims = await page.evaluate(() => {
    const el = document.getElementById('cg-intro');
    if (!el) return null;
    const props = new Set();
    let n = 0;
    for (const a of el.getAnimations({ subtree: true })) {
      // Held still is still its animation: the opening may be compiling.
      if (a.playState !== 'running' && a.playState !== 'paused') continue;
      n++;
      for (const k of a.effect.getKeyframes()) for (const p of Object.keys(k)) if (!['offset', 'computedOffset', 'easing', 'composite'].includes(p)) props.add(p);
    }
    return { n, props: [...props] };
  });
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'desk-opening.png') });
  // The plate's first step, and the fade, for up to a minute and a half (a
  // software plate compiles slowly).
  const stepped = await waitFor(page, () => window.__introAt?.stepped !== undefined && window.__introAt?.goneAt !== undefined, null, 90000);
  const after = await intro(page);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'desk-plate.png') });
  const timing = await page.evaluate(() => {
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
    const app = performance.getEntriesByType('resource').find((e) => /\/assets\/App-[^/]*\.js$/.test(new URL(e.name).pathname));
    return { fcp, appIn: app?.responseEnd };
  });
  const at = after.at;
  const rec = after.record;
  check('1. the intro is in the first frame the page draws, before the app has arrived',
    at.firstFrameIntro === true && timing.appIn !== undefined && at.firstFrame < timing.appIn,
    `first frame at ${s(at.firstFrame)} ${at.firstFrameIntro ? 'with' : 'WITHOUT'} the intro, the app in at ${s(timing.appIn)}; first contentful paint ${s(timing.fcp)}`);
  const compositor = anims && anims.n >= 4 && anims.props.every((p) => p === 'transform' || p === 'opacity');
  check('2. it moves, and only by transform and opacity',
    compositor, anims ? `${anims.n} running, animating ${anims.props.join(', ') || 'nothing'}` : 'gone before the app was up');
  check('3. on the desk it is in the plate\'s frame, the plate\'s size, and no press lands on it',
    up.inPlate && sameRect(up.rect, up.frame) && !up.hitIsIntro,
    `in the frame: ${up.inPlate}; intro ${up.rect?.join(',')} vs frame ${up.frame?.join(',')} in a ${up.window.join('×')} window; the centre is ${up.hit}`);
  /*
    Seen from outside, every frame: the frame the lead plate's step count
    first went above nought, the first frame the intro was leaving, the
    first it was off the page, and its opacity in between. The fade is
    0.9 s; the bound on its being gone is three, because a software
    plate's frames can stall a second and a half while it compiles, and
    what it guards is "it went", not the fade's length. A cut would start
    no transition, or one of no length.
  */
  const leftOnStep = stepped && !at.noCount && at.leaving >= at.stepped && at.leaving - at.stepped <= 1;
  const faded = at.fade !== undefined && at.fade.ms >= 500;
  const goneIn = at.goneAt !== undefined && at.removedAt !== undefined && at.removedAt - at.leavingAt <= 3000;
  check('4. it leaves on the frame the plate first steps, fades, and is gone from the page',
    leftOnStep && faded && goneIn && !after.there,
    `${at.noCount ? 'no stepCount on the lead plate to read; ' : ''}${stepped ? `plate stepped on frame ${at.stepped} (${s(at.steppedAt)}), intro leaving on frame ${at.leaving} (${s(at.leavingAt)}) for "${rec.reason}"` : 'the plate never stepped, or the intro never went'}; ${at.fade ? `a ${at.fade.ms} ms fade on opacity` : 'no fade started'}; gone ${at.removedAt !== undefined ? `${Math.round(at.removedAt - at.leavingAt)} ms after (seen on a frame ${at.goneAt !== undefined ? `${Math.round(at.goneAt - at.leavingAt)} ms after` : 'never'})` : 'never'}`);
  /*
    Still through the opening, every build of it. What it guards (run
    37233245217): with the intro turning, a frame needs the GPU process, and
    on CI's Mac it waited there behind the display's compile, 2.82 s with
    no frame at all; and once the intro let go at the last render compile,
    behind the solver's kernels still compiling after it (#540's run
    40741268086: 2.35 s from 8.70 s, 0.13 s after it let go, PLAN.md 14v-11).
    Software WebGPU does not stall so, so what is held here is the cause and
    not the stall: no frame in which anything of the intro was running from
    the opening's start to its end (`prepareLog`: from its first ask until
    every build settled and the first uses were paid), and some such frames
    seen, both while a render pipeline compiled and after the last of them
    with the compute kernels going on (a check that saw none there measured
    nothing; the second stretch is the one the hold used to leave). What is
    built later, behind a plate already drawing, is not the intro's to wait
    for. Its own record says the same from inside: the hold let go no
    earlier than the opening's last build settled. And it moved again:
    every stretch it held still was let go, and once the opening was done
    it turned on some frame before it left (or left within two frames).
  */
  await waitFor(page, () => !!window.chromaglassDebug?.()?.pipelines?.()?.prepares?.some((x) => x.stage === 'opening'), null, 10000);
  const log = await page.evaluate(() => {
    const d = window.chromaglassDebug?.();
    const all = d?.pipelines?.()?.prepares;
    const p = all?.find((x) => x.stage === 'opening');
    // The last of its builds to settle: `builds` is [key, from, ms], tiling
    // the opening's wall time (gpu/prepare.ts, `buildInTurn`).
    const built = p?.builds?.length ? Math.max(...p.builds.map(([, a, ms]) => a + ms)) : null;
    return { opening: p ? { at: p.at, end: p.at + p.ms, built, asked: p.asked, settles: (p.builds ?? []).map(([, a, ms]) => a + ms) } : null, stages: all ? all.map((x) => x.stage) : null, debug: d ? Object.keys(d).length : null, pipelines: typeof d?.pipelines };
  });
  const opening = log.opening;
  if (!opening) console.log(`     no opening to read: ${log.debug ?? 'no'} debug keys, pipelines ${log.pipelines}, prepares ${JSON.stringify(log.stages)}; ${at.renders?.length ?? 0} render compiles seen in all; the app said ${JSON.stringify(page.cgSaid)}`);
  const renders = opening ? (at.renders ?? []).filter(([a]) => a >= opening.at && a <= opening.end) : [];
  const inCompile = (t) => renders.some(([a, e]) => t > a && (e === null || t < e));
  const during = (at.moving ?? []).filter(([t]) => inCompile(t));
  const lastEnd = renders.length && renders.every(([, e]) => e !== null) ? Math.max(...renders.map(([, e]) => e)) : null;
  // The opening's whole stretch, and the part of it after the last render
  // compile, where only compute kernels and the first uses were left.
  const inOpening = (t) => opening !== null && t > opening.at && t < opening.end;
  const whole = (at.moving ?? []).filter(([t]) => inOpening(t));
  const tail = lastEnd === null ? [] : whole.filter(([t]) => t > lastEnd);
  const afterward = opening === null ? [] : (at.moving ?? []).filter(([t]) => t > opening.end);
  const stills = rec.still ?? [];
  const letGo = stills.length > 0 && stills.every(([, e]) => e !== null);
  const letGoAt = letGo ? Math.max(...stills.map(([, e]) => e)) : null;
  // Against the opening's end, not its last build, so a release moved back
  // above the first uses' wait is red here too, whether or not a frame was
  // sampled in that wait. `go` comes moments before the log takes its `ms`,
  // and its `at` and `ms` are each rounded to the millisecond: 2 ms of slack.
  const heldToEnd = letGoAt !== null && opening !== null && letGoAt >= opening.end - 2;
  // One at a time, as the opening has always asked for them (`renderBusy` in
  // gpu/prepare.ts): the hold must not let the lanes ask for several at once.
  const sorted = [...renders].sort((a, b) => a[0] - b[0]);
  const overlaps = sorted.filter((r, i) => i > 0 && (sorted[i - 1][1] === null || sorted[i - 1][1] > r[0])).length;
  check('9. it holds still while the opening builds, render pipelines one at a time and kernels after, and moves again once it is built',
    overlaps === 0 && renders.length > 0 && during.length > 0 && tail.length > 0 && whole.every(([, m]) => !m) && letGo && heldToEnd && lastEnd !== null
      && (afterward.some(([, m]) => m) || afterward.length <= 2),
    `${renders.length} render compiles in the opening${opening ? '' : ' (no opening in the prepare log)'}, ${overlaps} asked while another compiled; ${whole.length} frames up in the opening (${opening ? `${s(opening.at)}–${s(opening.end)}, last build settled ${opening.built == null ? 'never' : s(opening.built)}` : 'none'}), ${whole.filter(([, m]) => m).length} of them moving; ${during.length} during the render compiles, ${tail.length} after the last of them, over ${opening && lastEnd !== null ? Math.round(opening.end - lastEnd) : '?'} ms (${tail.filter(([, m]) => m).length} moving); held still ${stills.map(([a, e]) => `${s(a)}–${e === null ? 'never let go' : s(e)}`).join(', ') || 'never'}; ${afterward.filter(([, m]) => m).length} of ${afterward.length} frames moving after the opening`);
  /*
    And still before them too, from the first frame the page draws. What it
    guards: on CI's Mac the frames stopped as long while Chromium started the
    GPU with the intro turning (startup's "no stop in the opening", a median
    1.73 s on the 119 runs after the intro against 0.53 s on the 57 before;
    three trials each, 2.13 to 2.35 s turning, 0.85 to 1.18 s still from the
    first paint: PLAN.md 14v-5). The same reading as 9, from outside the
    app: no frame with anything of the intro running from the first one to
    the end of the opening, and some frames seen
    before the first of those compiles was asked, while the GPU was starting
    (a page that drew none there measured nothing). Read from the page's
    very first frame, and still meaning its animations paused, at least the
    four line 2 counts, not absent: a frame with none reported (taken out,
    or reduced motion) would read as still and prove nothing.
  */
  const firstAsk = sorted.length ? sorted[0][0] : null;
  const early = opening === null ? [] : (at.moving ?? []).filter(([t]) => t <= opening.end);
  const beforeAsk = firstAsk === null ? [] : early.filter(([t]) => t < firstAsk);
  const pausedLeast = early.length ? Math.min(...early.map(([, , p]) => p)) : 0;
  check('9b. and it is still from the first frame the page draws until then',
    opening !== null && beforeAsk.length > 0 && early[0][3] === 1 && early.every(([, m, p]) => !m && p >= 4),
    `${early.length} frames up before the opening was built, from frame ${early.length ? early[0][3] : 'none'}, ${early.filter(([, m]) => m).length} of them moving, at least ${pausedLeast} animations paused on each; ${beforeAsk.length} of them before the first was asked (${firstAsk === null ? 'never' : s(firstAsk)}), ${beforeAsk.filter(([, m]) => m).length} moving`);
  /*
    The loading line (PLAN.md 14v-12). What was asked (the owner,
    2026-11-14): on a phone the show took about thirty seconds to start with
    nothing to say it was getting anywhere; show a loading state while
    there are no visuals, with updates. Its own record (`introStage`) says
    what it showed and when: the stages in order (the GPU starting, the
    builds counted, the first frame coming; "Loading" is the page's own
    markup and not recorded), the count reaching the last build, and the
    first frame's words before the plate stepped. And the reason it is built as it is:
    a new picture while a render pipeline compiles waits in the GPU process
    behind it on a Mac (line 9 has the runs), so no change of words falls in
    the render compiles line 9 reads. A run in which no build settled during
    those compiles would hold back nothing and prove nothing, so some must
    have (their count is printed, and must be above none).
  */
  const said = rec.stages ?? [];
  const ORDER = ['load', 'gpu', 'build', 'first'];
  const kinds = said.map(([, k]) => k);
  const inOrder = kinds.every((k, i) => i === 0 || ORDER.indexOf(k) >= ORDER.indexOf(kinds[i - 1]));
  const counts = said.filter(([, k]) => k === 'build');
  const lastCount = counts.length ? counts[counts.length - 1] : null;
  // The count is a counter and its total is the opening's own list, so
  // neither can go wrong here; what can is the line never reaching the end
  // (the last builds settling inside a compile and nothing saying so after).
  const counted = counts.length > 2 && lastCount !== null && lastCount[2] === lastCount[3];
  const firstWords = said.find(([, k]) => k === 'first');
  const beforeStep = !!firstWords && at.steppedAt !== undefined && firstWords[0] <= at.steppedAt + 1;
  /*
    And none just before one: a change of words in the 34 ms (two frames)
    before a render compile was asked had no frame of its own, and waits
    behind that compile all the same. On main after 14v-12 the words changed
    as one render pipeline finished, in the millisecond the next was asked,
    so the change sat on the compile's edge and this line read it only now
    and then (2 of 3 runs on #881's branch).
  */
  const justBefore = (t) => renders.some(([a]) => t <= a && a - t < 34);
  const changedInCompile = said.filter(([t]) => inCompile(t) || justBefore(t));
  const heldBack = opening ? opening.settles.filter((t) => inCompile(t)).length : 0;
  check('9c. its loading line says what the show waits for, counts the opening\'s builds, and holds its words while a render pipeline compiles',
    inOrder && kinds.includes('gpu') && counted && beforeStep && renders.length > 0 && heldBack > 0 && changedInCompile.length === 0,
    `${said.length} changes: ${[...new Set(kinds)].join(' → ') || 'none'}; ${counts.length} counts, the last ${lastCount ? `${lastCount[2]} of ${lastCount[3]}` : 'none'} (the opening asked ${opening?.asked ?? '?'}); the first frame's words at ${firstWords ? s(firstWords[0]) : 'never'}, the plate stepped at ${at.steppedAt === undefined ? 'never' : s(at.steppedAt)}; ${changedInCompile.length} changes during the ${renders.length} render compiles or in the two frames before one, ${heldBack} builds settled during them and held back`);
  // How much of the wait it covered: from the first paint to the plate's
  // first step, it was up from the first paint until it began to leave.
  if (timing.fcp !== undefined && at.steppedAt !== undefined && rec.out !== undefined) {
    const wait = at.steppedAt - timing.fcp;
    const covered = Math.min(rec.out, at.steppedAt) - timing.fcp;
    console.log(`     covered ${s(covered)} of the ${s(wait)} from the first paint to the plate's first step (${Math.round(100 * covered / Math.max(1, wait))} %); taken into the plate at ${s(rec.adopted)}`);
  }
  await page.context().close();
}

// ── The phone ─────────────────────────────────────────────────────────
{
  const page = await open('?debug&look=classic', { viewport: { width: 390, height: 844 }, phone: true });
  await waitFor(page, () => !!document.querySelector('[data-testid="plate-frame"] #cg-intro') || !document.getElementById('cg-intro'), null, 60000);
  const up = await intro(page);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'phone-opening.png') });
  const dock = await page.evaluate(() => {
    /*
      The dock's buttons drawn over the intro, read in paint order. The intro
      takes no presses, so a hit test looks straight through it and would
      call the dock "over" it wherever it was drawn: for the reading only,
      the intro is made a target, and the topmost thing at each of the
      dock's buttons must still be the button. Every one, and at least one:
      the phone has a dock by design, and finding none is not a pass.
    */
    const el = document.getElementById('cg-intro');
    const r = el?.getBoundingClientRect();
    if (!r) return null;
    const buttons = [...document.querySelectorAll('button')].filter((b) => {
      const q = b.getBoundingClientRect();
      const x = q.left + q.width / 2, y = q.top + q.height / 2;
      return q.width > 0 && q.height > 0 && x > r.left && x < r.right && y > r.top && y < r.bottom;
    });
    const probe = document.createElement('style');
    probe.textContent = '#cg-intro, #cg-intro * { pointer-events: auto !important; }';
    document.head.append(probe);
    let under = 0;
    for (const b of buttons) {
      const q = b.getBoundingClientRect();
      const hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
      if (!hit || el.contains(hit) || !b.contains(hit)) under++;
    }
    probe.remove();
    return { buttons: buttons.length, under };
  });
  check('3b. on a phone it is in the plate\'s frame, the plate\'s size, and under the dock',
    up.inPlate && sameRect(up.rect, up.frame) && !up.hitIsIntro && !!dock && dock.buttons > 0 && dock.under === 0,
    `intro ${up.rect?.join(',')} vs frame ${up.frame?.join(',')}; the centre is ${up.hit}; ${dock ? `${dock.buttons} of the dock's buttons over the plate, ${dock.under} of them under the intro` : 'no intro to read'}`);
  await page.context().close();
}

// ── Taken away early: a GPU that never answers, so the plate never comes ──
const hang = () => {
  const gpu = globalThis.GPU?.prototype;
  if (gpu) gpu.requestAdapter = () => new Promise(() => {});
};
{
  const page = await open('?debug&look=classic', { prep: hang });
  const adopted = await waitFor(page, () => !!document.querySelector('[data-testid="plate-frame"] #cg-intro'), null, 30000);
  const before = await intro(page);
  if (!adopted || !before.frame) throw new Error('intro: the intro never went into the plate\'s frame with the GPU held, so 5 has nothing to press');
  // A press on the desk, away from the plate's frame.
  const f = before.frame;
  // Beside it where a column is, else under it: Build (Desk v2) has no left
  // column, and its status line runs the window's width below the deck.
  const desk = !f ? null
    : f[0] > 40 ? [Math.round(f[0] / 2), Math.round(before.window[1] - 20)]
    : f[1] + f[3] < before.window[1] - 30 ? [Math.round(before.window[0] / 2), Math.round(before.window[1] - 14)] : null;
  // At 1440 the plate is framed in the desk: a desk with nowhere to press
  // beside or under the plate is a failure of this check, not a pass.
  let deskLeft = 'no desk beside the plate to press';
  if (desk) {
    // Somewhere on the desk that is not a control: its own background. The
    // first point tried can land on a control (49f put Shortcuts at the
    // desk's foot), so walk up from it to the first bare point, never into the
    // plate's frame; nowhere bare at all is still a failure.
    const spot = await page.evaluate(([x, y, top]) => {
      const bare = (py) => { const h = document.elementFromPoint(x, py); return h && !h.closest('button,input,select,a,[role="slider"],[role="button"]') ? h : null; };
      for (let py = y; py > top; py -= 12) if (bare(py)) return { at: py };
      return { tag: document.elementFromPoint(x, y)?.tagName };
    }, [...desk, desk[0] < f[0] ? f[1] : f[1] + f[3]]);
    if (spot.at !== undefined) {
      desk[1] = spot.at;
      await page.mouse.click(desk[0], desk[1]);
      await page.waitForTimeout(1300);
      const after = await intro(page);
      deskLeft = after.there && !after.leaving ? null : 'it went';
    } else deskLeft = `no bare desk up the column from ${desk.join(',')} (${spot.tag})`;
  }
  await page.mouse.click(f[0] + f[2] / 2, f[1] + f[3] / 2);
  await page.waitForTimeout(1300);
  const pressed = await intro(page);
  check('5. a press on the desk leaves it up, a press on it takes it away',
    before.inPlate && deskLeft === null && pressed.record.reason === 'skip' && !pressed.there,
    `after the desk's press: ${deskLeft === null ? 'still up' : deskLeft}; after a press on it: ${pressed.record.reason ?? 'still up'}${pressed.there ? ', still on the page' : ''}`);
  await page.context().close();

  const keyed = await open('?debug&look=classic', { prep: hang });
  const keyedUp = await waitFor(keyed, () => !!document.querySelector('[data-testid="plate-frame"] #cg-intro'), null, 30000);
  await keyed.keyboard.press('Shift');
  await keyed.waitForTimeout(1300);
  const sh = await intro(keyed);
  await keyed.keyboard.press('Escape');
  await keyed.waitForTimeout(1300);
  const k = await intro(keyed);
  check('5b. a key takes it away (Shift alone does not)',
    keyedUp && sh.there && !sh.leaving && !k.there && k.record.reason === 'skip',
    `${keyedUp ? 'up in the plate' : 'NEVER up in the plate'}; after Shift: ${sh.there && !sh.leaving ? 'still up' : 'went'}; after Escape: ${k.there ? 'still on the page' : `gone ("${k.record.reason}")`}`);
  await keyed.context().close();
}

// ── No WebGPU at all ──────────────────────────────────────────────────
{
  const page = await open('?debug&look=classic', { prep: () => { try { delete Navigator.prototype.gpu; } catch { /* */ } } });
  const shown = await waitFor(page, () => !!document.querySelector('[data-testid="needs-webgpu"]'), null, 30000);
  await page.waitForTimeout(1300);
  const r = await intro(page);
  const seen = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="needs-webgpu"]');
    const b = el?.getBoundingClientRect();
    const hit = b ? document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) : null;
    return !!hit && !!el && el.contains(hit);
  });
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'no-webgpu.png') });
  check('6. with no WebGPU the failure screen shows, and the intro has gone',
    shown && seen && !r.there && r.record.reason === 'failure',
    `failure screen ${shown ? (seen ? 'up and on top' : 'up but covered') : 'never shown'}; intro ${r.there ? 'still on the page' : 'gone'} for "${r.record.reason ?? 'nothing'}"`);
  await page.context().close();
}

// ── The remote and a cast ─────────────────────────────────────────────
/*
  On the slowed network, so the page draws frames before its entry has run:
  there the intro is in the page and hidden by `index.html`'s own script,
  which is the claim, and not merely already taken out by the app. Read on
  every frame, not one: shown on any frame is a failure.
*/
for (const q of ['?remote=1', '?cast=true']) {
  const page = await open(q, { slow: true });
  await page.waitForLoadState('load');
  await waitFor(page, () => window.__cgIntro?.out !== undefined, null, 30000);
  await page.waitForTimeout(500);
  const r = await intro(page);
  check(`7. ${q} never shows it, not even before the app has run`,
    r.at.frames > 0 && r.at.shown === 0 && r.at.hidden > 0 && !r.there && r.record.reason === 'elsewhere',
    `${r.at.frames} frames read: shown on ${r.at.shown}, there and hidden on ${r.at.hidden}; ${r.there ? 'still on the page' : 'gone'}${r.record.reason ? ` ("${r.record.reason}")` : ''}`);
  await page.context().close();
}

// ── The app that never arrives ────────────────────────────────────────
/*
  main.tsx's Loading turns into a "Clear the cache and reload" button after
  eight seconds of an app chunk that has not come. The intro sits over that
  rectangle, so it must leave when the button comes, or the way out is
  under it.
*/
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.route(/\/assets\/App-[^/]*\.js$/, () => { /* never answered */ });
  await page.addInitScript(instruments);
  await page.goto(`${base}/?look=classic`, { waitUntil: 'domcontentloaded' });
  const slowShown = await waitFor(page, () => [...document.querySelectorAll('button')].some((b) => /Clear the cache/.test(b.textContent ?? '')), null, 20000);
  await page.waitForTimeout(1300);
  const r = await intro(page);
  const onTop = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /Clear the cache/.test(x.textContent ?? ''));
    const q = b?.getBoundingClientRect();
    const hit = q ? document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2) : null;
    return !!hit && !!b && b.contains(hit);
  });
  check('8. an app that never arrives: the intro leaves when the way out appears',
    slowShown && onTop && r.at.shown > 0 && !r.there,
    `button ${slowShown ? (onTop ? 'up and on top' : 'up but covered') : 'never shown'}; intro shown on ${r.at.shown} frames, ${r.there ? 'still on the page' : `then gone ("${r.record.reason ?? 'no record'}")`}`);
  await context.close();
}

// ── The app that never arrives, on a phone: what the loading line says ─
/*
  PLAN.md 14v-15: while the app has not come, the loading line counts the
  bytes that have (from Resource Timing), in the intro's line while the intro
  is up and in Loading's own line under it, kept to one line on a 390 px
  phone. The way out waits 8 s after the last byte finished, not 8 s after
  the page opened, and 24 s only on a link the browser itself classes as 3g
  or slower.

  So that "after the last byte" is told apart from "after the page opened",
  one picture Loading counts (the intro's name) is answered 4 s late: a timer
  from mount would put the way out about 4 s after that last byte, the right
  one 8 s after it, 12 s in. The link is pinned by an init script, because
  Chromium's own guess moves from run to run around 1.5 Mb/s: 8b pins a 4g
  link with a 1.0 Mb/s downlink, which the first cut of 14v-15 (that also
  called a downlink under 1.5 slow) waited 24 s on, so 8b is red against that
  cut on every run; 8c pins a 3g link and wants the way out 24 s after the
  last byte.

  Read every 250 ms. The intro's line must be there and say what Loading's
  says on every read until the way out comes: it is written in a layout
  effect, before the paint, so no read lands between the two. Loading's own
  line is whitespace-nowrap, so one row there holds by construction and only
  "inside the screen" tests it; the intro's line can wrap, so its row count
  is a real test.
*/
async function phoneStall(effectiveType, budgetMs) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.addInitScript((type) => {
    const conn = { effectiveType: type, downlink: 1.0, rtt: 100, saveData: false, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(Navigator.prototype, 'connection', { get: () => conn, configurable: true });
  }, effectiveType);
  await page.route(/\/assets\/App-[^/]*\.js$/, () => { /* never answered */ });
  await page.route(/\/intro-name\.svg$/, async (route) => { await new Promise((r) => setTimeout(r, 4000)); await route.continue(); });
  await page.goto(`${base}/?look=classic`, { waitUntil: 'domcontentloaded' });
  const reads = [];
  let shownAt = null;
  const t0 = Date.now();
  while (Date.now() - t0 < budgetMs) {
    const q = await page.evaluate(() => {
      const one = (el) => {
        if (!el || !el.textContent) return null;
        const range = document.createRange();
        range.selectNodeContents(el);
        const rows = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)));
        const b = range.getBoundingClientRect();
        return { text: el.textContent, rows: rows.size, inside: b.left >= 0 && b.right <= innerWidth + 0.5 };
      };
      return {
        sub: one(document.querySelector('#cg-intro:not(.cg-out) .cg-sub')),
        line: one(document.querySelector('[data-testid="app-loading-line"]')),
        button: [...document.querySelectorAll('button')].some((b) => /Clear the cache/.test(b.textContent ?? '')),
        now: performance.now(),
        lastByte: Math.max(0, ...performance.getEntriesByType('resource').map((e) => e.responseEnd)),
        late: performance.getEntriesByType('resource').find((e) => /intro-name\.svg$/.test(e.name))?.responseEnd ?? null,
      };
    });
    reads.push(q);
    if (q.button) { shownAt = q; break; }
    await page.waitForTimeout(250);
  }
  await context.close();
  const bytesRe = /^Loading · [\d.]+ (B|kB|MB)$/;
  const waiting = reads.filter((q) => q.line && !q.button);
  const counted = waiting.filter((q) => bytesRe.test(q.line.text) && q.sub && q.sub.text === q.line.text).length;
  const lines = waiting.flatMap((q) => [q.sub, q.line]).filter(Boolean);
  const bad = lines.filter((l) => l.rows !== 1 || !l.inside);
  // The last byte as the read before the button saw it: the slow screen's own
  // text asks for a font the moment it draws, and that lands on the same read
  // as the button, after the stall it is the answer to.
  const before = reads.length > 1 ? reads[reads.length - 2] : null;
  const after = shownAt && before ? shownAt.now - before.lastByte : null;
  const late = before?.late ?? null;
  return {
    reads, waiting, counted, lines, bad, shownAt, after, late,
    lastText: [...waiting].reverse()[0]?.line.text ?? 'none',
    tail: shownAt ? `button ${(after / 1000).toFixed(2)} s after the last byte, ${(shownAt.now / 1000).toFixed(1)} s in` : `no button in ${budgetMs / 1000} s`,
    lateText: late ? `the late picture done at ${(late / 1000).toFixed(1)} s` : 'the late picture never done',
  };
}
{
  const r = await phoneStall('4g', 20000);
  check('8b. on a phone the loading line counts the bytes, on one line, and the way out comes 8 s after the last of them',
    !!r.shownAt && r.counted > 0 && r.counted === r.waiting.length && r.bad.length === 0
      && r.late >= 3500 && r.after >= 7900 && r.after <= 9000 && r.shownAt.now - r.late >= 7900,
    `4g link; ${r.reads.length} reads; ${r.counted} of ${r.waiting.length} waiting with the line in bytes ("${r.lastText}") and the intro's line the same; ${r.bad.length} of ${r.lines.length} lines wrapped or past the screen; ${r.lateText}; ${r.tail}`);
}
{
  const r = await phoneStall('3g', 32000);
  check('8c. on a 3g link the way out waits 24 s after the last byte',
    !!r.shownAt && r.late >= 3500 && r.after >= 23900 && r.after <= 25000,
    `3g link; ${r.lateText}; ${r.tail}`);
}

await browser.close();
server.close();
const failed = checks.filter((c) => !c.ok).length;
console.log(failed ? `\n${failed} of ${checks.length} FAILED` : `\nall ${checks.length} ok`);
// The runner (scripts/checks.mjs) honours a quarantined line (PLAN.md 19ak-1)
// only when the harness also says how many of its lines passed, in its own
// words, so a crash after the quarantined line cannot pass for it. This
// harness never printed that tally, so 19ak-9's quarantine of 9c could never
// hold: every pull request that ran the browser shard went red on 9c alone
// (found 2026-11-21 on the webpage films' run). The tally is the same count
// as the line above, in the form the runner reads.
console.log(`${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
