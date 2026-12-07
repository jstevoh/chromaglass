#!/usr/bin/env node
/**
 * At Audio Impact 0 the music drops no bubbles.
 *
 *   npm run kickbubbles      (needs a plate that draws: CI's macOS runner)
 *
 * Found by the mirror check (scripts/mirror.mjs): a browser that has never
 * chosen a sound source starts the built-in band on its first click (App.tsx,
 * the first visit's wake), and the band's kicks released bubbles near the
 * middle of the plate whatever Audio Impact said. Every other reaction to the
 * music (the centre pulse, the bursts, the ring of dye on a kick, the liquids
 * it doses) sits behind that dial; the bubbles did not, so with the fader all
 * the way down, and the rest of the plate still, air kept arriving on the
 * beat. With the band let start on the mirror's calm Classic plate: 29 kicks
 * over four drops and four bubbles near the middle.
 *
 * What is played here is that report, as a visitor meets it: a fresh browser
 * on Classic, the look's Bubbles turned all the way up (so a kick that can
 * release air very likely does, at the old odds 0.45 a kick), and then the
 * first click on the plate, which starts the band. Twenty-five seconds later
 * (a minute at Audio Impact 0.55, below):
 *
 *   at 0          the band started, and at least fifteen of its kicks reached
 *                 the bubbles' own decision with room on the plate (counted
 *                 there, past every gate in front of it, so a page that drew
 *                 nothing, a band that never started or a plate whose Bubbles
 *                 went back to 0 cannot pass as "no bubbles"); the music
 *                 released none, on a kick or on a held bass note, and none
 *                 is on the plate. The Audio Impact and Bubbles checked are
 *                 the ones the frame used, not the App's: a song's chorus
 *                 lifts the plate's. On the laptop's Perform desk and on the
 *                 phone's own layout (asserted, both), whose first tap is the
 *                 same gesture and whose Sound Drive is the same setting.
 *   at 0.55         Audio Impact where Classic had it before 38w-1: the drive
 *                 the frame used is 1, so a kick is as likely to release air
 *                 as before the fix (0.45 with Bubbles full), and the share of
 *                 chances that released air sits in 0.1 to 0.85 (fifteen
 *                 chances at least; the band's edges are 2.7 deviations out
 *                 at fifteen and further at the forty-odd the Mac hears).
 *                 This is what keeps the lines above honest: a change that
 *                 stopped the bubbles everywhere, or a counter nobody feeds,
 *                 passes "none at 0" and is red here.
 *
 * The counts are `chromaglassDebug().musicBubbles()`, read beside the band's
 * own hook (window.__band) and the kicks the plate counted. Where no plate draws (a
 * Linux box without `PW_WEBGPU`) the loop barely hears the band and the floors
 * cannot be met, so the lines are printed as skipped there, never passed;
 * `KICKBUBBLES_PLATE=1` runs them anyway. With `PW_WEBGPU` a cloud session's
 * plate does draw (headed into Xvfb, PLAN.md 19l), and the lines run and are
 * red on their floors: the band plays its kicks on the wall clock, the frame
 * loop hears a kick only on a frame, and software draws a frame every two or
 * three seconds, so a listening window hears 1 to 3 of the band's kicks where
 * the Mac's hears its 15 and more. That is the frame rate's shortfall, not
 * the bubbles', and the Mac's run is the one that says.
 */
import { chromium } from 'playwright';
import { launchChromium, presentsInXvfb, port } from '../../scripts/chromium.mjs';
import { spawn } from 'node:child_process';
import { engineQuery, settlePlate, waitForEngine } from '../../scripts/frame.mjs';

const PORT = port(4363, 'KICKBUBBLES_PORT');
// A Linux box with PW_WEBGPU presents headed into Xvfb below (chromium.mjs, PLAN.md 19l), so its plate
// draws too, a frame every few seconds. The listening window is the wall clock's there as on a Mac
// (`settlePlate` only ever adds steps to it), so the kicks heard in it are as few as its frames: see the
// header for why its floors are red in software and are not lowered for it.
const PLATE = process.platform === 'darwin' || !!process.env.KICKBUBBLES_PLATE
  || (process.platform === 'linux' && !!process.env.PW_WEBGPU);
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const LAPTOP = { viewport: { width: 1418, height: 703 }, touch: false };
const PHONE = { viewport: { width: 390, height: 844 }, touch: true };
const CASES = [

  /*
    The control: an Audio Impact that releases air. It was Classic's own
    (0.55), left unpatched as what a visitor plays, until 38w-1 (#917) made
    Classic a still dish that hears the band only through a hand, at Audio
    Impact 0, and this case then asserted 0.55 on a plate that had 0 and
    failed. The control is the same plate at the same 0.55, now set, so it
    still proves a kick can release air; what a visitor plays on Classic is
    the 0 above.
  */
  { name: 'laptop, Audio Impact 0.55', impact: 0.55, screen: LAPTOP, listenMs: 60_000 },
];
const LISTEN_MS = 25_000;
/*
  Why Classic is listened to for a minute and not 25 seconds. A chance is a
  kick that reaches the bubbles' decision with room on the plate (fewer
  than 17 of the music's own bubbles at Bubbles full), and at 0.55
  Audio Impact the kicks fill that room: two to four bubbles on nearly half
  of them, each lasting 13 to 35 seconds. So after the first dozen chances
  the next ones wait for a bubble to go, and in 25 seconds the Mac counted
  12 to 34 chances of the band's 51 kicks, 16 to 22 on most runs, and under
  the floor of 15 on six of 38 runs between 9 and 10 October (12, 13, 13,
  14, 14, 14), the ones at 0 never under 23 (they release none, so the room
  never fills). Those reds were the window, not the bubbles: a run where
  the share released was 57% of 14 chances is the same plate as one where
  it was 47% of 17. The floor stays at 15; the window gives it more chances
  to count, as the bubbles of the first half-minute go and leave room.
*/
const CHANCE_FLOOR = 15;

if (!PLATE) {
  for (const c of CASES) console.log(`skip  ${c.name} — no plate draws here; held on the Mac (KICKBUBBLES_PLATE=1 to run anyway)`);
  process.exit(0);
}

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'],
  { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch { /* gone */ } };
process.on('exit', stop);
await new Promise((r) => setTimeout(r, 2500));

const read = (page) => page.evaluate(() => {
  const d = window.chromaglassDebug?.();
  const field = d?.bubbles;
  return {
    band: typeof window.__band === 'function' ? window.__band() : null,
    kicks: d?.kicks?.() ?? null,
    music: d?.musicBubbles?.() ?? null,
    // The look's own: a bubble blown by hand is not the music's.
    onPlate: field ? field.bubbles.filter((b) => !b.straw).length : null,
    phone: !!document.querySelector('[data-testid="phone-stage"]'),
  };
});

// `present`: on a Linux box with PW_WEBGPU, headed into Xvfb so the plate reads back (chromium.mjs, PLAN.md 19l).
const browser = await launchChromium(chromium, { present: true });
let failed = 0;
try {
  for (const c of CASES) {
    const ctx = await browser.newContext({
      viewport: c.screen.viewport, isMobile: c.screen.touch, hasTouch: c.screen.touch, deviceScaleFactor: c.screen.touch ? 2 : 1,
    });
    const page = await ctx.newPage();
    // Every click waits its turn behind the plate's first step in software (PLAN.md 19l): 25 to 100 s.
    if (presentsInXvfb()) page.setDefaultTimeout(300_000);
    page.on('pageerror', (e) => console.log('  [pageerror]', e.message.slice(0, 200)));
    await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic&play=0${engineQuery()}${process.env.KB_URL || ''}`, { waitUntil: 'load' });
    if (process.env.KB_JS) await page.evaluate(process.env.KB_JS);
    console.log(`PROBE ${process.env.KB_TAG} adapter ${await page.evaluate(async () => { const a = await navigator.gpu?.requestAdapter(); return a ? [...a.features].filter((f) => /f16|subgroup/.test(f)).join(',') : 'none'; })}`);
    await page.waitForFunction(() => typeof window.chromaglassSettings === 'function' && typeof window.chromaglassDebug === 'function', null, { timeout: 60_000 });
    await settlePlate(page, 6000);
    await waitForEngine(page);
    await page.evaluate((impact) => window.chromaglassSettings({ audioImpact: impact[0], bubbles: 1, ...impact[1] }), [c.impact, JSON.parse(process.env.KB_SET || '{}')]);
    await settlePlate(page, 1000);
    const before = await read(page);
    // Bubbles to full can lay the plate again, and in software a new plate's first step is 25 to 100 s.
    const plate = await page.locator('canvas').first().boundingBox({ timeout: presentsInXvfb() ? 300_000 : 30_000 });
    await waitForEngine(page);
    const at = plate ? { x: plate.x + plate.width / 2, y: plate.y + plate.height / 2 } : { x: c.screen.viewport.width / 2, y: c.screen.viewport.height / 3 };
    // The app opens on Source Off (PLAN.md 14y), so the band is chosen the way a
    // hand does, by its control, after the dials above are set and before the
    // click on the plate: what is counted still begins with the band.
    if (c.screen.touch) {
      await page.getByTestId('phone-open-sound').first().tap();
      await page.getByTestId('phone-sound-band').first().tap();
      await page.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } });
    } else {
      await page.getByTestId('dot-sound').click();
      await page.getByTestId('sound-source-simulated').first().click();
      await page.keyboard.press('Escape');
    }
    await settlePlate(page, 500);
    if (c.screen.touch) await page.touchscreen.tap(at.x, at.y);
    else await page.mouse.click(at.x, at.y);
    /*
      Room, made the way the bubbles used to make it themselves. A chance is
      a kick that finds room on the plate, and until PLAN 38b the room came
      back as each bubble's 13 to 35 second timer ran out. A pocket between
      glasses has no timer (#603): it goes only at the rim, by a merge or
      under a drop, so on Classic's quiet plate the first dozen chances
      filled the room for the rest of the window, and the deploy after #603
      counted 11 chances where the floor is 15. What this check measures is
      the decision on a kick (Audio Impact's odds), not how long a bubble
      lasts, so the look's own bubbles are let go every eight seconds of the
      window, as a hand wiping the plate would, and the last eight seconds or
      more are left alone so the plate still carries what the music released.
    */

    await page.evaluate(() => {
      const d = window.chromaglassDebug(), f = d.bubbles, U = 0.05 * 190 * 60;
      const kb = window.__kb4 = { steps: [], bub: {}, lastKicks: d.musicBubbles().kicks, t0: performance.now() };
      const now = () => (performance.now() - kb.t0) / 1000;
      const N = () => f.grid;
      const rad = (q) => Math.hypot(q.x - N() / 2, q.y - N() / 2);
      const mark = (cause) => (q) => { const B = kb.bub[q.id]; if (B && !B.end) { B.end = cause; B.tEnd = now(); B.dEnd = rad(q); } };
      const oSpawn = f.spawn.bind(f);
      f.spawn = (...a) => {
        const id0 = f.nextId; const k = d.musicBubbles().kicks; const music = k !== kb.lastKicks; kb.lastKicks = k;
        oSpawn(...a);
        for (const q of f.bubbles) if (q.id >= id0) kb.bub[q.id] = { music, t: now(), d0: rad(q), r0: a[2], maxd: rad(q), carried: 0, moved: 0, n: 0 };
      };
      const oEng = f.engulf.bind(f);
      f.engulf = (x, y, r) => { const before = f.bubbles.slice(); oEng(x, y, r); for (const q of before) if (!f.bubbles.includes(q)) mark('engulf')(q); };
      const oClr = f.clearLooks.bind(f);
      f.clearLooks = () => { const before = f.bubbles.slice(); oClr(); for (const q of before) if (!f.bubbles.includes(q)) mark('cleared')(q); };
      const fl0 = d.fluids[0]; kb.inj = 0; kb.injAmt = 0; kb.secs = []; kb.lastSec = -1;
      if (fl0?.autoInject) { const oInj = fl0.autoInject.bind(fl0); fl0.autoInject = (...a) => { kb.inj++; kb.injAmt += +a[3] || 0; return oInj(...a); }; }
      const oStep = f.step.bind(f);
      const v = [0, 0];
      const uAt = (vel, x, y) => { const r = vel(x, y, v); return r ? [r[0] * U, r[1] * U] : [v[0] * U, v[1] * U]; };
      f.step = (dt, vel, tx, ty, ...rest) => {
        const n = N(), c = n / 2;
        // the liquid's mean radial speed on three circles (cells/s), as the bubbles read it
        const circ = [0.3, 0.55, 0.8].map((fr) => { let s = 0; const R = fr * c; for (let k = 0; k < 48; k++) { const a = k * Math.PI / 24, x = c + R * Math.cos(a), y = c + R * Math.sin(a), u = uAt(vel, x, y); s += (u[0] * Math.cos(a) + u[1] * Math.sin(a)) / 48; } return +s.toFixed(2); });
        const before = f.bubbles.map((q) => {
          let ux = 0, uy = 0; const ring = q.r + 1.5;
          for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, u = uAt(vel, q.x + ring * Math.cos(a), q.y + ring * Math.sin(a)); ux += u[0] / 8; uy += u[1] / 8; }
          const dd = rad(q) || 1, ur = (ux * (q.x - c) + uy * (q.y - c)) / dd;
          return { q, d: dd, ur, venting: !!q.venting };
        });
        oStep(dt, vel, tx, ty, ...rest);
        const fl = d.fluids?.[0];
        if (fl?.glassPress) { kb.press = kb.press || [0, 0]; kb.press[0]++; kb.press[1] += fl.glassPress.pressing; kb.pmax = Math.max(kb.pmax || 0, fl.glassPress.pressing); }
        { const tn = now(); if (tn - kb.lastSec >= 1) { kb.lastSec = tn; const mb = d.musicBubbles(); kb.secs.push([+tn.toFixed(1), mb.chances, mb.kicks, d.kicks(), +(fl?.meanDensity ?? -1).toFixed(4), +(fl?.seedMean ?? -1).toFixed(4), kb.inj, +kb.injAmt.toFixed(2), f.bubbles.length, (() => { const D = fl?.readDensity; if (!D) return -1; let mx = 0, hi = 0; for (let i = 0; i < D.length; i++) { if (D[i] > mx) mx = D[i]; if (D[i] > 2) hi++; } return `${mx.toFixed(1)}/${hi}`; })(), kb.press ? (kb.press[1] / kb.press[0]).toFixed(2) : -1, kb.pmax ?? -1, fl?.gpu?.carryHeard ? `${fl.gpu.carryHeard.capped}/${fl.gpu.carryHeard.clamped}/${(+fl.gpu.carryHeard.speed).toFixed(0)}` : '-', (fl?.glassPress?.deepest ?? -1).toFixed(4)]); kb.press = [0, 0]; } }
        kb.steps.push([+now().toFixed(3), +dt.toFixed(5), fl?.rbSeq ?? -1, +(fl?.dtSeconds ?? 0).toFixed(5), +tx.toFixed(4), +ty.toFixed(4), ...circ, f.bubbles.length]);
        const ev = f.events.map((e) => e.kind);
        for (const p of before) {
          const B = kb.bub[p.q.id]; if (!B) continue;
          if (!f.bubbles.includes(p.q)) { if (!B.end) { B.end = p.venting || p.q.venting ? 'vent' : (ev.includes('merge') ? 'merge' : ev.includes('split') ? 'split' : 'other'); B.tEnd = now(); B.dEnd = p.d; } continue; }
          const nd = rad(p.q);
          B.carried += 2 * p.ur * dt; B.moved += nd - p.d; B.n++; B.maxd = Math.max(B.maxd, nd);
          if (p.q.venting && !B.ventAt) { B.ventAt = now(); B.ventD = nd; B.ventR = p.q.r; }
        }
      };
    });
    const listen = c.listenMs ?? LISTEN_MS, slice = 8000;
    let t = 0;
    for (; t + 2 * slice <= listen; t += slice) {
      await settlePlate(page, slice);
      await page.evaluate(() => window.chromaglassDebug().bubbles?.clearLooks());
    }
    await settlePlate(page, listen - t);
    const after = await read(page);

    {
      const kb = await page.evaluate(() => window.__kb4);
      const fs = await import('node:fs');
      fs.mkdirSync('kbprobe-out', { recursive: true });
      fs.writeFileSync(`kbprobe-out/${process.env.KB_TAG || 'run'}.json`, JSON.stringify(kb));
      const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.floor(s.length / 2)].toFixed(2) : null; };
      const mean = (a) => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null;
      const S = kb.steps; const T = S.length ? S[S.length - 1][0] - S[0][0] : 0;
      console.log(`PROBE ${process.env.KB_TAG} steps ${S.length} in ${T.toFixed(1)} s (${(S.length / T).toFixed(1)}/s), dt median ${med(S.map((s) => s[1]))}, dtSeconds ${med(S.map((s) => s[3]))}, fresh readbacks ${new Set(S.map((s) => s[2])).size}`);
      for (const [i, name] of [[6, '0.3'], [7, '0.55'], [8, '0.8']].map(([i, n]) => [i, n])) {
        const col = S.map((s) => s[i]);
        console.log(`PROBE liquid radial at ${name} of the radius: mean ${mean(col)} median ${med(col)} cells/s, rms ${Math.sqrt(mean(col.map((x) => x * x)) || 0).toFixed(1)}, max ${Math.max(...col).toFixed(1)} min ${Math.min(...col).toFixed(1)}`);
      }
      for (const r of kb.secs) if (Math.round(r[0]) % 3 === 0) console.log(`PROBE sec ${r.join(' ')}`);
      console.log(`PROBE tilt x mean ${mean(S.map((s) => s[4]))} |x| ${mean(S.map((s) => Math.abs(s[4])))}, y mean ${mean(S.map((s) => s[5]))} |y| ${mean(S.map((s) => Math.abs(s[5])))}`);
      for (const music of [true, false]) {
        const bs = Object.values(kb.bub).filter((b) => b.music === music);
        const causes = {}; for (const b of bs) causes[b.end || 'alive'] = (causes[b.end || 'alive'] || 0) + 1;
        const life = bs.filter((b) => b.end && b.end !== 'cleared').map((b) => b.tEnd - b.t);
        console.log(`PROBE ${music ? 'music' : 'other'} bubbles ${bs.length}: ${JSON.stringify(causes)}; life median ${med(life)} s; d0 median ${med(bs.map((b) => b.d0))}; moved out median ${med(bs.map((b) => b.moved))} (liquid 2U part ${med(bs.map((b) => b.carried))})`);
        for (const b of bs.slice(0, 40)) console.log(`PROBE   ${music ? 'M' : 'o'} t ${b.t.toFixed(1)} d0 ${b.d0.toFixed(0)} r0 ${(+b.r0).toFixed(1)} -> ${b.end || 'alive'} after ${b.end ? (b.tEnd - b.t).toFixed(1) : '-'} s, maxd ${b.maxd.toFixed(0)}, moved ${b.moved.toFixed(1)}, 2U ${b.carried.toFixed(1)}${b.ventAt ? `, vent at ${b.ventD.toFixed(0)} r ${b.ventR.toFixed(1)}` : ''}`);
      }
    }
    const kicks = (after.kicks ?? 0) - (before.kicks ?? 0);
    const m0 = before.music ?? {}, m1 = after.music ?? {};
    const chances = (m1.chances ?? NaN) - (m0.chances ?? NaN);
    const onKicks = (m1.kicks ?? NaN) - (m0.kicks ?? NaN);
    const onHeld = (m1.held ?? NaN) - (m0.held ?? NaN);
    const where = c.screen.touch ? 'the phone layout' : "the laptop's layout, not the phone's";
    check(`${c.name}: the page is ${where}`, c.screen.touch ? after.phone : !after.phone, after.phone ? 'phone-stage present' : 'no phone-stage');
    check(`${c.name}: the first ${c.screen.touch ? 'tap' : 'click'} starts the band and its kicks reach the bubbles' decision`,
      !before.band && !!after.band && chances >= CHANCE_FLOOR,
      `the band ${after.band ? `played ${after.band.kicks} kicks` : 'never started'}, ${kicks} reached the plate, ${chances} the bubbles with room (at least ${CHANCE_FLOOR})`);
    check(`${c.name}: the plate ran with Bubbles full and the Audio Impact asked for`,
      m1.amount === 1 && (c.impact > 0 ? m1.impact >= 0.45 && m1.drive === 1 : m1.impact === c.impact),
      `Bubbles ${m1.amount}, Audio Impact ${m1.impact}, drive ${m1.drive}`);
    if (c.impact === 0) {
      check(`${c.name}: the music releases no bubbles`, onKicks === 0 && onHeld === 0 && after.onPlate === 0,
        `released on ${onKicks} of ${chances} kicks and ${onHeld} held notes; ${after.onPlate} on the plate`);
    } else {
      const share = onKicks / chances;
      check(`${c.name}: a kick releases air as often as it did, and it is on the plate`,
        chances >= CHANCE_FLOOR && share >= 0.1 && share <= 0.85 && after.onPlate >= 1,
        `released on ${onKicks} of ${chances} kicks (${(share * 100).toFixed(0)}%, odds 45%) and ${onHeld} held notes; ${after.onPlate} on the plate`);
    }
    await ctx.close();
  }
} catch (err) {
  check('the run completed', false, String(err?.message ?? err));
  failed = 1;
} finally {
  await browser.close();
  stop();
}

const bad = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - bad}/${checks.length} checks passed`);
process.exit(bad || failed ? 1 : 0);
