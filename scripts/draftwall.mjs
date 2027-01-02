#!/usr/bin/env node
/**
 * Preview builds on a copy, and the wall keeps its look (PLAN.md 8b).
 *
 * What was wrong: Preview held the sequencer and a song's show, but the plate
 * being built was the plate on the wall. The projector window is painted from
 * the show's one canvas, so every slider tried in Preview was on the wall as
 * it was tried, under a plate bar that said "not on wall".
 *
 * What this measures, in the built app at 1440x900 with the projector window
 * opened the way the desk opens it (⌘⏎ with no wall up):
 *
 *   - With no wall, Preview is one engine (a second would cost a solver for
 *     nothing anyone sees).
 *   - With the wall up, the desk's preview shows a copy (`plate-frame-draft`)
 *     and the wall's engine is hidden from the desk, not unmounted.
 *   - A look setting changed on the desk reaches the copy and not the wall:
 *     read from what the wall's engine was handed (`chromaglassDebug`, which
 *     only the wall's engine installs) and from what a cast receiver is sent
 *     (`chromaglassCastState`). The room (the dimmer) still reaches the wall.
 *   - A clear on the desk is not replayed on the wall.
 *   - The projector window is painted from the wall's canvas and never the
 *     copy's: the window's own drawImage counts the canvases it draws from.
 *     With no renderer (a cloud container) the frame loop never runs and
 *     nothing is painted, so that line says it measured nothing; on the Mac
 *     (`--frames`, the open shard) it must see frames.
 *   - Send to wall (⌘⏎ again) moves the wall to the copy's look across the fade.
 *   - Live puts the desk back on the wall's look and takes the copy down.
 *   - The wall closing mid-Preview takes the copy down and the desk keeps
 *     what it was building.
 *
 * The pixels of the projector window itself, against a look changed in
 * Preview, are not yet measured (PLAN.md 8b-5); `--frames` on the Mac shows
 * what the window draws from.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { launchChromium, port } from './chromium.mjs';
import { waitForShow } from './frame.mjs';

const PORT = port(4183, 'DRAFTWALL_PORT');
const URL = `http://localhost:${PORT}/?debug&look=classic&dpr=0.35`;
/** On the Mac, where the app draws: the painted line must see frames rather than say it measured nothing. */
const FRAMES = process.argv.includes('--frames');

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const notes = [];
async function serve() {
  const proc = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview',
    '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  await new Promise((resolve, reject) => {
    const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
    proc.stdout.on('data', d => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
    proc.stderr.on('data', d => { notes.push(String(d).trim()); });
    proc.on('exit', c => { clearTimeout(bail); reject(new Error(`preview exited ${c}${notes.length ? `: ${notes.join(' ').slice(0, 200)}` : ''}`)); });
  });
  return proc;
}
const stopServer = (proc) => { try { process.kill(-proc.pid, 'SIGTERM'); } catch { proc.kill('SIGTERM'); } };

const server = await serve();
const browser = await launchChromium(chromium, { headless: true });
let exitCode = 1;
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="desk-preview"]', { timeout: 60_000 });
  await page.waitForFunction(() => typeof window.chromaglassSettings === 'function' && typeof window.chromaglassDebug === 'function');
  /*
    The show, not a fixed second and a half (PLAN.md 19k-16). The hooks are
    there long before the show's first step: a cold Mac opening steps first
    13.5 to 14.8 s after load (src/gpu/prepare.ts), and the wall was opened
    2.8 s after load, onto an engine whose renderer had not started. Its
    canvas then took the projector's 1920x1080 at once (setStage, before the
    governor's scale), every frame the projector asked for threw before the
    mirror, and the 8 s count below ended before the opening did: 0 painted,
    on 5 of the 54 runs that printed the count (4 of them on trees that
    changed nothing near the wall), and 16 more that used the whole 8 s.
    Without frames (Measure's run, software WebGPU off) there is no first
    step to wait for, and the line it reaches allows nothing painted.
    waitForShow answers null after its minute rather than throwing; a show
    that never steps is a dead engine, not an unpainted projector, and must
    not be read as the line below going red.
  */
  if (FRAMES) {
    if ((await waitForShow(page)) === null) throw new Error('the show never took a step in 60 s, so the wall was not opened');
  } else await page.waitForTimeout(1500);

  const state = () => page.evaluate(() => {
    const vis = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { hidden: getComputedStyle(el).visibility === 'hidden', x: r.x, y: r.y, w: r.width, h: r.height };
    };
    const desk = window.chromaglassSettings();
    const dbg = window.chromaglassDebug();
    const wall = dbg.settings;
    const cast = window.chromaglassCastState().castState;
    return {
      main: vis('[data-testid="plate-frame"]'),
      draft: vis('[data-testid="plate-frame-draft"]'),
      box: vis('[data-testid="desk-preview"]'),
      canvases: document.querySelectorAll('canvas#liquid-canvas, canvas#liquid-canvas-draft').length,
      desk: { speed: desk.globalSpeed, dimmer: desk.dimmer },
      wall: { speed: wall.globalSpeed, dimmer: wall.dimmer, layers: wall.layerCount ?? 1, clears: dbg.clears },
      cast: { speed: cast.settings.globalSpeed, presetSeq: cast.presetSeq, clear: cast.clearTrigger, layers: cast.settings.layerCount ?? 1 },
    };
  });
  const near = (a, b) => Math.abs(a - b) < 1e-9;

  /*
    The strip over the preview that says what is on the wall, with its Send
    button (PLAN.md 55-10): Send was reachable only as ⌘⏎, and in Preview
    nothing on the desk showed the wall being built against. It was held by a
    read of the source (scripts/panelShowBar.mjs), which cannot say whether
    the thumbnail and the button are on screen, above the preview, and not
    under anything. `onTop` asks the page what a finger at the button's middle
    would hit.
  */
  const strip = () => page.evaluate(() => {
    const el = (id) => document.querySelector(`[data-testid="${id}"]`);
    const box = (n) => {
      if (!n) return null;
      const r = n.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return {
        y: r.y, bottom: r.bottom, w: r.width, h: r.height,
        seen: r.width > 0 && r.height > 0 && r.bottom <= innerHeight && getComputedStyle(n).visibility !== 'hidden',
        onTop: !!hit && n.contains(hit),
      };
    };
    const send = el('send-to-wall');
    const dot = el('dot-wall');
    return {
      thumb: box(el('wall-preview-thumb')),
      send: box(send),
      says: send ? send.innerText.replace(/\s+/g, ' ').trim() : '',
      preview: box(el('desk-preview')),
      // Which side of the switch is selected, so a line about Live or Preview
      // cannot pass in the other one because a click did not take.
      mode: ['live', 'preview'].find((m) => el(`plate-mode-segmented-${m}`)?.getAttribute('aria-selected') === 'true') ?? null,
      dot: dot ? { tag: dot.tagName, inButton: !!dot.closest('button') } : null,
    };
  });
  const noStrip = (t) => !!t.preview?.seen && !t.thumb && !t.send;
  const stripSays = (t) => `in ${t.mode}, thumbnail ${t.thumb ? 'drawn' : 'absent'}, Send ${t.send ? 'drawn' : 'absent'}`;

  /*
    Two clears in Live before anything else (PLAN.md 50d-5b-3), so every
    count this check compares below starts away from zero: the wall's engine,
    a receiver and the copy Preview opens all count from where the desk's
    count stands when they open. A count that started from 0 where the
    page's starts from its props reads the same as a carried one only while
    both are 0, which is all this check ever compared before. This line holds
    the two that were open at load (they opened at 0, so it is the presses
    reaching them); the one that opens mid-show, at two, is the copy's line
    after the wall goes up, read from `chromaglassDraftDebug`. The worker's
    half (`open` carrying the counts) is `npm run enginestate`'s line.
  */
  const clearsAtLoad = await page.evaluate(() => ({ wall: window.chromaglassDebug().clears, sent: window.chromaglassCastState().castState.clearTrigger }));
  for (let i = 0; i < 2; i++) { await page.evaluate(() => window.chromaglassAction('clear')); await page.waitForTimeout(250); }
  const clearsLive = await page.evaluate(() => ({ wall: window.chromaglassDebug().clears, sent: window.chromaglassCastState().castState.clearTrigger }));
  check('two clears in Live reach the wall\'s engine and a receiver, each counted from where the desk\'s count stood',
    clearsLive.wall === clearsAtLoad.wall + 2 && clearsLive.sent === clearsAtLoad.sent + 2 && clearsLive.wall === clearsLive.sent,
    `the wall's engine ${clearsAtLoad.wall} → ${clearsLive.wall}, a receiver ${clearsAtLoad.sent} → ${clearsLive.sent}`);

  await page.click('[data-testid="plate-mode-segmented-live"]');
  await page.waitForTimeout(300);
  let t = await strip();
  check('in Live with no wall there is no wall thumbnail and no Send to wall', t.mode === 'live' && noStrip(t), stripSays(t));

  // Build ships in Preview (desklayout's check); say so here too, rather than measure Live by accident.
  await page.click('[data-testid="plate-mode-segmented-preview"]');
  await page.waitForTimeout(300);

  let s = await state();
  check('with no wall up, Preview is one engine', s.draft === null && s.canvases === 1 && s.main && !s.main.hidden,
    `${s.canvases} canvas${s.canvases === 1 ? '' : 'es'}, copy ${s.draft ? 'up' : 'none'}`);
  t = await strip();
  check('nor in Preview with no wall', t.mode === 'preview' && noStrip(t), stripSays(t));

  // The wall, opened as the desk opens it.
  const [wall] = await Promise.all([
    page.waitForEvent('popup', { timeout: 30_000 }),
    page.keyboard.press('Control+Enter'),
  ]);
  await wall.waitForLoadState('load');
  await wall.waitForSelector('[data-testid="cast-display"]', { timeout: 30_000 }).catch(() => {});
  await page.waitForFunction(() => !!document.querySelector('[data-testid="plate-frame-draft"]'), null, { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(800);

  s = await state();
  const covers = s.draft && s.box && Math.abs(s.draft.x - s.box.x) < 3 && Math.abs(s.draft.y - s.box.y) < 3
    && Math.abs(s.draft.w - s.box.w) < 3 && Math.abs(s.draft.h - s.box.h) < 3;
  check('with the wall up, the desk\'s preview shows a copy', !!covers && !s.draft.hidden && s.canvases === 2,
    s.draft ? `copy at ${s.draft.x.toFixed(0)},${s.draft.y.toFixed(0)} ${s.draft.w.toFixed(0)}x${s.draft.h.toFixed(0)}, preview ${s.box.x.toFixed(0)},${s.box.y.toFixed(0)} ${s.box.w.toFixed(0)}x${s.box.h.toFixed(0)}` : 'no copy');
  /*
    The copy's engine opened just now, with the desk's count at two: it must
    open there and not at none, or the first Clear in Preview would read as
    two more (or none) against what the desk shows. Zeroing the counts the
    page opens its inbox with (`components/plateInbox.ts`) turns this red.
  */
  const copyOpened = await page.evaluate(() => window.chromaglassDraftDebug?.() ?? null);
  check('the copy\'s engine opens at the desk\'s Clear count, not at none',
    !!copyOpened && clearsLive.sent > 0 && copyOpened.clears === clearsLive.sent,
    copyOpened ? `the copy's engine ${copyOpened.clears}, the desk's ${clearsLive.sent}` : 'no copy engine to read');
  check('and the wall\'s engine is hidden from the desk, still mounted', !!s.main && s.main.hidden, s.main ? `hidden ${s.main.hidden}` : 'gone');
  t = await strip();
  check('with the wall up, Preview shows the wall\'s thumbnail and Send to wall ⌘⏎ above the preview, uncovered',
    !!t.thumb?.seen && !!t.send?.seen && t.thumb.onTop && t.send.onTop && !!t.preview
      && t.thumb.bottom <= t.preview.y + 1 && t.send.bottom <= t.preview.y + 1
      && t.says.includes('Send to wall') && t.says.includes('⌘⏎'),
    `${stripSays(t)}; thumbnail ends at ${t.thumb?.bottom.toFixed(0)}, Send at ${t.send?.bottom.toFixed(0)}, preview starts at ${t.preview?.y.toFixed(0)}; the button says "${t.says}"`);
  check('and the header\'s Wall dot is a status, not a button', t.dot?.tag === 'SPAN' && !t.dot.inButton,
    t.dot ? `<${t.dot.tag.toLowerCase()}>${t.dot.inButton ? ' inside a button' : ''}` : 'no dot-wall');

  /*
    Count what the projector window draws from: its own drawImage, patched in
    its own document, so whatever installs or re-installs the show's paint
    hook, what is counted is what reached the wall's canvas.
  */
  await wall.evaluate(() => {
    window.__painted = {};
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (src, ...rest) {
      const id = src && typeof src.id === 'string' ? src.id || '(no id)' : '(not a canvas)';
      window.__painted[id] = (window.__painted[id] ?? 0) + 1;
      return draw.call(this, src, ...rest);
    };
  });

  // A look setting on the desk.
  const before = s;
  const newSpeed = +(before.desk.speed * 3 + 0.01).toFixed(4);
  await page.evaluate((v) => window.chromaglassSettings({ globalSpeed: v }), newSpeed);
  await page.waitForTimeout(600);
  s = await state();
  check('a look setting changed in Preview reaches the copy', near(s.desk.speed, newSpeed), `desk ${s.desk.speed}`);
  check('and not the wall\'s engine', near(s.wall.speed, before.wall.speed) && !near(s.wall.speed, newSpeed),
    `wall ${s.wall.speed} (was ${before.wall.speed}), desk ${s.desk.speed}`);
  check('nor a receiver that draws its own plate', near(s.cast.speed, before.wall.speed), `sent ${s.cast.speed}`);

  // The room is still the desk's to ride.
  await page.evaluate(() => window.chromaglassSettings({ dimmer: 0.5 }));
  await page.waitForTimeout(400);
  s = await state();
  check('the dimmer still reaches the wall in Preview', near(s.wall.dimmer, 0.5), `wall dimmer ${s.wall.dimmer}`);
  await page.evaluate(() => window.chromaglassSettings({ dimmer: 1 }));

  // A clear on the desk.
  const clearWas = s.cast.clear, engineClearsWas = s.wall.clears;
  await page.evaluate(() => window.chromaglassAction('clear'));
  await page.waitForTimeout(400);
  s = await state();
  check('a clear on the desk is not sent to the wall', s.cast.clear === clearWas && s.wall.clears === engineClearsWas,
    `the wall's engine was handed ${engineClearsWas} → ${s.wall.clears} clears, a receiver ${clearWas} → ${s.cast.clear}`);

  /*
    Counted over a window of its own, with what the wall's engine drew in it
    beside, rather than whatever the steps above happened to leave: the Mac's
    first run counted 2 frames and its second 0 in about three seconds, which
    on its own cannot say whether the window was not painted or the engine
    drew nothing. With frames, waited for up to eight seconds for ten.
  */
  const drawnFrom = await page.evaluate(() => window.chromaglassDebug().frames);
  await wall.evaluate(() => { window.__painted = {}; });
  const paintsFrom = await wall.evaluate(() => window.chromaglassCast?.().paints ?? null).catch(() => null);
  const started = Date.now();
  let painted = {};
  do {
    await page.waitForTimeout(FRAMES ? 500 : 0);
    painted = await wall.evaluate(() => window.__painted ?? {});
  } while (FRAMES && (painted['liquid-canvas'] ?? 0) < 10 && Date.now() - started < 8000);
  const drawn = (await page.evaluate(() => window.chromaglassDebug().frames)) - drawnFrom;
  const seconds = (Date.now() - started) / 1000;
  const wallSize = await wall.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight, canvases: document.querySelectorAll('canvas').length }));
  const fromWall = painted['liquid-canvas'] ?? 0, fromCopy = painted['liquid-canvas-draft'] ?? 0;
  const anyPainted = fromWall + fromCopy > 0;
  /*
    What the projector window says of itself, beside the count. On #734's
    run (GitHub's Mac, 2026-11-08) this line read 0 frames from either
    canvas while the wall's engine drew 334 in 8.2 s, and on #718's the same
    day 26 against 121: the count alone cannot say whether the show stopped
    handing frames over (no mirror hook on the show's window), the window
    dropped them (a size of 0, so `paint` returns early), or the patched
    drawImage missed them. PLAN.md 19k-15.
  */
  const castSays = await wall.evaluate(() => {
    let hooked = null;
    try { hooked = typeof window.opener?.__chromaglassMirror === 'function'; } catch { /* gone */ }
    const c = window.chromaglassCast?.();
    return { hooked, ...(c ? { paints: c.paints, stage: c.stage, source: c.source, dark: c.dark, linked: c.linked } : {}) };
  }).catch(() => null);
  if (castSays && paintsFrom !== null && typeof castSays.paints === 'number') castSays.paints -= paintsFrom;
  console.log(`  (in ${seconds.toFixed(1)} s the wall's engine drew ${drawn} frames; the projector window is ${wallSize.w}x${wallSize.h} with ${wallSize.canvases} canvas(es); it says ${JSON.stringify(castSays)})`);
  check(anyPainted ? 'the projector window is painted from the wall\'s canvas, never the copy\'s'
    : `the projector window is painted from the wall's canvas (measured nothing: no frames ran here${FRAMES ? '' : '; on the Mac, --frames requires them'})`,
    FRAMES ? fromWall > 0 && fromCopy === 0 : !anyPainted || (fromWall > 0 && fromCopy === 0),
    `${fromWall} frames from the wall's, ${fromCopy} from the copy's${Object.keys(painted).length ? ` (${JSON.stringify(painted)})` : ''}`);

  /*
    Send to wall, watched for the whole fade rather than read at one moment.

    The first version read the wall once, 0.4 s after the key, and asked that
    it be neither the old look nor the new. On the Mac that one reading found
    the fade 20%, 14%, 6% and 3% of the way along on four green runs and 0% on
    main's deploy after #339 (2026-10-10): how far a fade has got 0.4 s after
    a key is how soon a loaded runner's page gets round to the key and its
    first step, not whether it fades. What the line promises is that the wall
    passes through the looks in between, over the fade, instead of jumping: so
    the wall is read over and over until it lands, and the line asks for at
    least three readings strictly between the two looks, and at least half the
    fade (DEFAULT_FADE_SECONDS is 2) from the last reading still on the old
    look to the first on the new. That gap, and not the span of the readings
    in between, because the readings and the fade share the page's thread: a
    second's stall just after the key bunches every reading into the fade's
    last part, while the fade itself, timed on the clock, still took its two
    seconds (the check's review). A jump has no readings between and its two
    sides one poll apart; a fade cut to 0.3 s fails on the gap. How long after
    the key the first reading in between came is printed, so a Send that
    starts late shows in the log.
  */
  const lo = Math.min(before.wall.speed, newSpeed), hi = Math.max(before.wall.speed, newSpeed);
  const sentAt = await page.evaluate(() => performance.now());
  await page.keyboard.press('Control+Enter');
  const between = [];
  let lastOld = 0, firstNew = null;
  for (;;) {
    const r = await page.evaluate(() => ({ at: performance.now(), v: window.chromaglassDebug().settings.globalSpeed }));
    const at = r.at - sentAt;
    if (r.v > lo + 1e-9 && r.v < hi - 1e-9) between.push(at);
    else if (near(r.v, before.wall.speed)) lastOld = at;
    else if (near(r.v, newSpeed) && firstNew === null) firstNew = at;
    if ((firstNew !== null && at > 3000) || at > 8000) break;
    await page.waitForTimeout(50);
  }
  s = await state();
  check('Send to wall moves the wall to the copy\'s look', near(s.wall.speed, newSpeed) && near(s.cast.speed, newSpeed),
    `wall ${s.wall.speed}, sent ${s.cast.speed}, desk ${s.desk.speed}`);
  const fade = firstNew === null ? 0 : (firstNew - lastOld) / 1000;
  check('across the fade, not at once', between.length >= 3 && fade >= 1,
    `${between.length} readings between ${before.wall.speed} and ${newSpeed}; ${fade.toFixed(2)} s from the last on the old look to the first on the new` +
    (between.length ? `, the first between ${(between[0] / 1000).toFixed(2)} s after the key` : ''));
  check('and the copy stays up for the next look', !!s.draft && !s.draft.hidden);

  /*
    The same Send from the button, which the lines above never press. Sent
    out and sent back, so every line below starts from the look it expects.
  */
  const clicked = +(newSpeed * 1.25).toFixed(4);
  const clickSend = async (v) => {
    await page.evaluate((v) => window.chromaglassSettings({ globalSpeed: v }), v);
    await page.waitForTimeout(400);
    const held = (await state()).wall.speed;
    await page.click('[data-testid="send-to-wall"]');
    await page.waitForFunction((v) => Math.abs(window.chromaglassDebug().settings.globalSpeed - v) < 1e-9, v, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(300);
    return { held, landed: (await state()).wall.speed };
  };
  const out = await clickSend(clicked);
  check('clicking Send to wall sends the draft too', !near(out.held, clicked) && near(out.landed, clicked),
    `the wall was at ${out.held} with ${clicked} on the desk, ${out.landed} after the click`);
  await clickSend(newSpeed);
  s = await state();

  // More changes on the copy (a look setting, a clear, a plate), then Live: the desk goes back to the wall.
  const tried = +(newSpeed * 2).toFixed(4);
  const beforeLive = s;
  const triedLayers = s.wall.layers === 1 ? 2 : 1;
  await page.evaluate(({ v, n }) => window.chromaglassSettings({ globalSpeed: v, layerCount: n }), { v: tried, n: triedLayers });
  await page.evaluate(() => window.chromaglassAction('clear'));
  await page.waitForTimeout(300);
  /*
    Every value handed on the way out is read, not only where it settles: in
    the render where Preview ends the copy is gone before the desk is put
    back, and the wall's engine and a receiver were handed the copy's plates
    and counters for that one render (the pre-push review). A harness polling
    the current value never sees it, since the next render is in the same
    task, so the engine keeps what it was handed (`handed` on the debug hook)
    and App what it sent (`sent` on the cast hook).
  */
  const mark = await page.evaluate(() => ({
    handed: window.chromaglassDebug().handed.total,
    sent: window.chromaglassCastState().sent.at(-1)?.n ?? 0,
  }));
  await page.click('[data-testid="plate-mode-segmented-live"]');
  await page.waitForTimeout(800);
  s = await state();
  check('Live takes the copy down and shows the wall\'s engine', s.draft === null && s.canvases === 1 && s.main && !s.main.hidden,
    `${s.canvases} canvas(es), main hidden ${s.main?.hidden}`);
  t = await strip();
  check('and in Live with the wall up there is no thumbnail and no Send to wall', t.mode === 'live' && noStrip(t), stripSays(t));
  check('and puts the desk back on the wall\'s look, so Live changes nothing on the wall',
    near(s.desk.speed, newSpeed) && near(s.wall.speed, newSpeed), `desk ${s.desk.speed}, wall ${s.wall.speed} (tried ${tried})`);
  const seen = await page.evaluate((mark) => {
    const h = window.chromaglassDebug().handed;
    const tail = (list, n) => (n > 0 ? list.slice(-n) : []);
    const sent = window.chromaglassCastState().sent.filter(e => e.n > mark.sent);
    return {
      layers: [...tail(h.layers, h.total.layers - mark.handed.layers), ...sent.map(e => e.layers)],
      clears: [...tail(h.clears, h.total.clears - mark.handed.clears), ...sent.map(e => e.clearTrigger)],
      seqs: sent.map(e => e.presetSeq),
      sends: sent.length,
    };
  }, mark);
  check('nor for a render: the wall and a receiver never see the copy\'s plates, clears or looks on the way out',
    seen.layers.every(n => n === beforeLive.wall.layers)
      && seen.clears.every(c => c === beforeLive.wall.clears || c === beforeLive.cast.clear)
      && seen.seqs.every(q => q === beforeLive.cast.presetSeq)
      && s.wall.layers === beforeLive.wall.layers && s.cast.clear === beforeLive.cast.clear,
    `handed and sent since: plates ${seen.layers.join('/') || 'none'} (wall's ${beforeLive.wall.layers}, copy's ${triedLayers}), clears ${seen.clears.join('/') || 'none'}, looks ${seen.seqs.join('/') || 'none'} over ${seen.sends} sends`);

  // Live in the middle of a Send's fade: the desk lands where the fade was going, not halfway.
  await page.click('[data-testid="plate-mode-segmented-preview"]');
  await page.waitForTimeout(800);
  const sent = +(newSpeed * 0.5).toFixed(4);
  await page.evaluate((v) => window.chromaglassSettings({ globalSpeed: v }), sent);
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(500);
  await page.click('[data-testid="plate-mode-segmented-live"]');
  await page.waitForTimeout(800);
  s = await state();
  check('Live in the middle of a Send\'s fade lands on the look being sent', near(s.desk.speed, sent) && near(s.wall.speed, sent),
    `desk ${s.desk.speed}, wall ${s.wall.speed}, sent ${sent}`);

  // Preview again, then the wall goes away.
  await page.click('[data-testid="plate-mode-segmented-preview"]');
  await page.waitForTimeout(800);
  s = await state();
  check('Preview with the wall up brings a copy back', !!s.draft && s.canvases === 2);
  const building = +(sent * 1.5).toFixed(4);
  await page.evaluate((v) => window.chromaglassSettings({ globalSpeed: v }), building);
  await page.waitForTimeout(300);
  await wall.close();
  await page.waitForFunction(() => !document.querySelector('[data-testid="plate-frame-draft"]'), null, { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(600);
  s = await state();
  check('the wall closing takes the copy down', s.draft === null && s.canvases === 1 && s.main && !s.main.hidden);
  t = await strip();
  check('and the thumbnail and Send to wall with it, still in Preview', t.mode === 'preview' && noStrip(t), stripSays(t));
  check('and the desk keeps what it was building', near(s.desk.speed, building) && near(s.wall.speed, building),
    `desk ${s.desk.speed}, the one engine ${s.wall.speed}`);

  // The control for the clear line above: with one engine the desk's clear is the wall's.
  const oneWas = s.cast.clear;
  await page.evaluate(() => window.chromaglassAction('clear'));
  await page.waitForTimeout(400);
  s = await state();
  check('with no copy, the same clear reaches the wall (the clear line above measures something)', s.cast.clear === oneWas + 1,
    `${oneWas} → ${s.cast.clear}`);

  exitCode = results.every(r => r.ok) ? 0 : 1;
} catch (e) {
  console.error(e);
  exitCode = 1;
} finally {
  await browser.close();
  stopServer(server);
}
const passed = results.filter(r => r.ok).length;
console.log(`\n${passed}/${results.length} Preview checks passed`);
process.exit(exitCode);
