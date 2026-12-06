#!/usr/bin/env node
/**
 * A flicked plate's liquid trails the glass (PLAN.md 22h), in the app's own
 * frame loop.
 *
 *   npm run flick
 *
 * Until 22h a look's own turning (its motor, the music routed to rotation, a
 * flick) turned the picture rigidly, as if the liquid were bolted to the
 * glass, while only Auto Spin and the Spin tool went through the liquid's
 * drag. Now there is one dish: everything that turns it adds, the liquid
 * follows the sum with its gap's drag time τ = h²/12ν, and the picture turns
 * with the liquid.
 *
 * Which liquid, and so which τ, is the page's own (PLAN 22s-1). Since 38v-4
 * the thin gap drags with the viscosity its solve uses, `thicknessViscosity`
 * (22 cSt at the default Thickness), so under the 2 mm cover τ is about 15 ms
 * and a flicked thin plate's liquid is with the glass before the next few
 * frames have drawn: that is the physics (spin-up in a gap goes as h²/ν, and
 * 22 cSt in 2 mm is quick), not a liquid that fails to trail. This check
 * used to work its drag time out for water whatever the plate held, and from
 * 38v-4 on it measured the old model against the new physics (main's deploy
 * of 375c1e5 read the liquid at the glass's 1.790 rad/s 0.54 s after the
 * flick, the picture 0.944 rad round with the glass's 0.988, against a water
 * τ wanting 0.501). So τ is read off the page, from the very function the
 * frame loop calls (`fluids[l].spinDrag(settings).tau`), and the trailing is
 * measured where the real liquid trails: water at 1 cSt with Thin Gap off,
 * τ ≈ 0.33 s under the same cover. The thin gap gets its own line (7): the
 * liquid has caught the glass, as its 22 cSt says, where water's τ would
 * leave it at about six tenths of the glass's speed.
 * `npm run turntable` holds dishFrame, the arithmetic, to the physics; this
 * holds the frame to dishFrame, which is what a mutant reverting the frame to
 * a rigid picture would get past the node check with.
 *
 *   1. a look nobody turns (no motor, no music) has its liquid exactly still
 *      and its picture's angle unchanged over a second, while the frame loop
 *      draws at least ten frames (still, not stalled), once the plate draws
 *      twenty frames a second (it waits for that: the shaders build first);
 *   2. a flick on a plate of water, Thin Gap off: a moment later the liquid's speed is the
 *      exact answer for a dish coasting on its bed, ω_l = Ω0 (e^(−Dt) −
 *      e^(−t/τ)) / (1 − Dτ) at the page's own elapsed time, within a factor
 *      of 1.5 either way (a frame's jitter on a busy runner is a factor of
 *      about 1.1 there). A rigid picture reads ten times that; a liquid that
 *      never follows reads zero;
 *   3. and the picture turned with the liquid, not the glass: through the
 *      angle the liquid's speed integrates to, within 1.5× (about a twentieth
 *      of the glass's turn; rigid reads all of it);
 *   4. the solver was handed the dish's drag, Ω − ω_l as the frame reads
 *      them (within 1.5×: it asked for half of Ω while τ was 3 s, PLAN
 *      38r), and no stir of its own: the flick's stir in the current went
 *      in 22h and the motor's in 22j, so the step has no `twist` at all;
 *   5. two drag times later, the angle the picture has lost to the glass is
 *      the drag time's, to 15%: the speeds have nearly met by then and cannot
 *      tell τ apart, but the angle lost on the way is ∫(Ω − ω_l) and grows
 *      with τ (half τ reads half as much, 1.4 τ a quarter more, rigid none);
 *   5b. the turntable's share goes through the same liquid: a dish set
 *      turning by the turntable alone (as a hand on the Spin tool lets go of
 *      it), with no flick, has its water follow at check 2's speed;
 *   6. on the thick liquid the picture is with the glass within 0.4 s
 *      (above three quarters of its speed; water would be under a sixth);
 *   7. on the thin gap at the look's own Thickness the liquid has caught the
 *      glass 0.3 s after a flick, at least 0.9 of the drag time's answer
 *      (about the glass's own speed), and the picture has lost under a third
 *      of the angle water's τ would have cost it. A frame that went back to
 *      the carrier's 1 cSt on a thin gap (the bug 38v-4 fixed) reads about
 *      0.6 of the glass there.
 *
 * It reads the plate's refs (`chromaglassDebug().spin`, `.liquidSpin`,
 * `.rotation`, a solver's `lastStep`), not its frames, but the frame loop
 * only steps on a GPU that draws, so it runs on the Mac shards.
 */
import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { spawn } from 'node:child_process';
import { engineQuery, installFrameReader } from './frame.mjs';

const PORT = port(4364);
const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'],
  { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch {} };
process.on('exit', stop);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { stop(); process.exit(130); });
await new Promise(r => setTimeout(r, 2500));

// The tally line ("n/m checks passed") is what scripts/checks.mjs counts a
// quarantine against (19ak-1): without it no line here could be held, and
// main's deploy of 2026-11-22 needed four of them held (22s-1).
let bad = 0, total = 0;
const check = (name, ok, detail = '') => {
  total++;
  if (!ok) bad++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

// The bed's drag on the dish, as the frame's flywheel does (its Plate
// Pressure read off the page). The liquid's drag time is the page's own,
// read by dragOf() below.
const DRAG = 0.05;
const bedOf = (viscosity, press) => (0.04 + DRAG * 1.2) * (viscosity === 'thin' ? 0.8 : 1.7) * (1 + press * 0.8);

const browser = await launchChromium(chromium);
try {
  const page = await browser.newPage({ viewport: { width: 1060, height: 700 } });
  await installFrameReader(page);
  page.on('console', m => { const t = m.text(); if (/error|invalid/i.test(t)) console.log('  [page]', t.slice(0, 140)); });
  await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic${engineQuery()}`, { waitUntil: 'load' });
  await page.waitForTimeout(9000);

  const has = await page.evaluate(() => {
    const d = window.chromaglassDebug?.();
    return typeof d?.flick === 'function' && !!d.liquidSpin && !!d.spin && typeof d.frameAt === 'number';
  });
  check('the page is running the build that was just made', has, has ? 'flick(), liquidSpin and frameAt present' : 'stale bundle');
  if (!has) process.exit(1);

  // One plate, no motor, no music, no Auto Spin:
  // a flick is the only thing that turns the dish.
  // `thinGap` 0 is the plate with Thin Gap off (its carrier's viscosity,
  // 1 cSt for 'thin'); 1 is the thin gap, dragging at its Thickness's.
  const thinGapAtLoad = await page.evaluate(() => window.chromaglassDebug().settings.thinGap);
  const quiet = (viscosity, thinGap) => page.evaluate(({ viscosity, thinGap, drag }) => {
    const d = window.chromaglassDebug();
    Object.assign(d.settings, {
      layerCount: 1, rotationSpeed: 0, spinWander: 0, spinAuto: 0, spinDrag: drag,
      viscosity, thinGap, audioMappings: { ...(d.settings.audioMappings ?? {}), rotation: 'none' },
    });
    d.spin.current.fill(0);
    d.turntable.current.fill(0);
    d.liquidSpin.current.fill(0);
  }, { viscosity, thinGap, drag: DRAG });
  // The drag the frame loop turns layer 0's liquid with, as it reads it.
  const dragOf = () => page.evaluate(() => {
    const d = window.chromaglassDebug();
    const sd = d.fluids[0]?.spinDrag?.(d.settings);
    return sd && Number.isFinite(sd.tau) ? { nu: sd.nu, gap: sd.gap, tau: sd.tau } : null;
  });
  /*
    Timed by the plate's own clock, not the page's. `at` is the time the
    last frame stepped the plate to (`chromaglassDebug().frameAt`), which is
    what the speeds and angles read are the state at; a flick lands on the
    next frame, which steps the dish from that same time. The check used to
    take `performance.now()` at the read, against the last frame's speeds,
    and a frame loop that paused before the read put the liquid behind its
    clock: a run on #258 read the water at 0.117 rad/s "after 0.30 s"
    against 0.179, the picture's angle at 0.41 of the liquid's, both what
    the drag time gives at 0.19 s, on a commit whose app the same check had
    passed on an hour before (0.176 against 0.186). Reading inside an
    animation frame alone did not cure it: a frame that stalls after
    stamping its clock still leaves the page's clock ahead of it.
  */
  const read = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => {
    const d = window.chromaglassDebug();
    const st = d.fluids[0]?.lastStep ?? null;
    resolve({
      at: d.frameAt, frames: d.frames ?? 0, dish: (d.spin.current[0] ?? 0) + (d.turntable.current[0] ?? 0),
      liquid: d.liquidSpin.current[0] ?? 0, angle: d.rotation.current[0] ?? 0,
      handed: typeof st?.spinDish === 'number' ? st.spinDish : null, stir: st ? 'twist' in st : null,
    });
  })));
  const flick = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => {
    const d = window.chromaglassDebug();
    const a0 = d.rotation.current[0] ?? 0;
    d.flick(0);
    resolve({ at: d.frameAt, frames: d.frames ?? 0, angle: a0, dish: d.spin.current[0] ?? 0 });
  })));

  /*
    Measured on a plate that draws, not one still building. The first run on
    CI's Mac read its first window 11 s after load and found five frames in a
    second and one 0.46 s frame across the flick: the shaders were still
    building (the cold load starts moving at about 9.5 s there, `npm run
    loadtime`), and the speeds were right but the checks that need a step
    after the flick saw none. So wait until a half second holds ten frames,
    twice running, for up to forty seconds, and say how long it took; and
    after each flick wait for frames as well as time.
  */
  const framesNow = () => page.evaluate(() => window.chromaglassDebug().frames ?? 0);
  const steadyFrom = Date.now();
  let steadyRuns = 0, lastRate = 0;
  while (steadyRuns < 2 && Date.now() - steadyFrom < 40000) {
    const a = await framesNow();
    await page.waitForTimeout(500);
    lastRate = (await framesNow()) - a;
    steadyRuns = lastRate >= 10 ? steadyRuns + 1 : 0;
  }
  console.log(`     the plate drew ${lastRate} frames a half second after a further ${((Date.now() - steadyFrom) / 1000).toFixed(1)} s`);
  const settle = async (ms, since) => {
    await page.waitForTimeout(ms);
    for (let k = 0; k < 40 && (await framesNow()) - since < 4; k++) await page.waitForTimeout(50);
  };

  // ── 1: nothing turning ──
  await quiet('thin', 0);
  await page.waitForTimeout(1500);
  const s0 = await read();
  await page.waitForTimeout(1000);
  const s1 = await read();
  check('a look nobody turns: its liquid exactly still and its picture unturned, while the plate draws',
    s1.liquid === 0 && s1.angle === s0.angle && s1.frames - s0.frames >= 10,
    `liquid ${s1.liquid}, the angle moved ${(s1.angle - s0.angle).toExponential(2)} rad over ${s1.frames - s0.frames} frames`);

  // ── 2–4: a flick on water, Thin Gap off ──
  // The frame reads an unset Plate Pressure as 0 (`?? 0` in its flywheel).
  const press = await page.evaluate(() => window.chromaglassDebug().settings.platePressure ?? 0);
  const D = bedOf('thin', press);
  const water = await dragOf();
  check('the page hands the frame its liquid\'s drag time', !!water && water.tau > 0,
    water ? `water, Thin Gap off: ν ${(water.nu * 1e6).toFixed(1)} cSt under a ${(water.gap * 1000).toFixed(2)} mm cover, τ ${water.tau.toFixed(3)} s` : 'no spinDrag on fluids[0]');
  if (!water) process.exit(1);
  let T = water.tau;
  // A dish set to Ω0 and coasting on its bed, from rest: the glass's angle,
  // the liquid's speed behind it, and the angle the liquid (the picture) turns.
  const glassTurn = (O0, t) => O0 * (1 - Math.exp(-D * t)) / D;
  const behind = (O0, t) => O0 * (Math.exp(-D * t) - Math.exp(-t / T)) / (1 - D * T);
  const liquidTurn = (O0, t) => O0 * ((1 - Math.exp(-D * t)) / D - T * (1 - Math.exp(-t / T))) / (1 - D * T);
  const f = await flick();
  await settle(300, f.frames);
  const w = await read();
  const t = (w.at - f.at) / 1000;
  const want = behind(f.dish, t);
  const ratio = w.liquid / want;
  check('a flick on water, Thin Gap off: the liquid trails the glass by its drag time', ratio > 1 / 1.5 && ratio < 1.5,
    `${w.liquid.toFixed(3)} rad/s after ${t.toFixed(2)} s against the dish's ${w.dish.toFixed(3)}; the drag time says ${want.toFixed(3)}`);
  const turned = (w.angle - f.angle) / liquidTurn(f.dish, t);
  check('and the picture turns with the liquid, not the glass', turned > 1 / 1.5 && turned < 1.5,
    `${(w.angle - f.angle).toFixed(4)} rad, the liquid's ${liquidTurn(f.dish, t).toFixed(4)}, the glass's ${glassTurn(f.dish, t).toFixed(3)}`);
  /*
    What the step was handed is the frame's own Ω − ω_l, read in the same
    frame, within 1.5× either way (a frame's drift between the step and
    the read is a twentieth of ω_l on water at the 2 mm gap). It used to
    ask for at least half of Ω, which was the drag time's doing and not
    the hand-off's: at the 6 mm gap water's τ was 3 s, so 0.3 s after the
    flick the liquid had barely moved and Ω − ω_l was 0.9 Ω. At 2 mm τ is
    a third of a second (PLAN 38r), the liquid is half-way to the glass by
    the read, and Ω − ω_l is 0.4 Ω by the same law check 2 holds the
    liquid to. Read as the difference itself the line still fails the two
    mutants it is for: a step handed the glass's whole speed reads 2.5×,
    one handed nothing reads 0.
  */
  const handedWant = w.dish - w.liquid;
  const handedRatio = w.handed !== null && handedWant !== 0 ? w.handed / handedWant : 0;
  check('the solver is handed the dish\'s drag on the liquid, Ω − ω_l as the frame reads them, and the flick stirs nothing of its own',
    w.handed !== null && handedRatio > 1 / 1.5 && handedRatio < 1.5 && w.stir === false,
    `handed ${w.handed?.toFixed(3)} rad/s against the frame's Ω − ω_l ${handedWant.toFixed(3)} (Ω ${w.dish.toFixed(3)}, ω_l ${w.liquid.toFixed(3)}), ${w.stir ? 'a twist in the step' : 'no twist in the step'}`);

  // ── 5: caught up ──
  await page.waitForTimeout(2 * T * 1000);
  const c = await read();
  const tc = (c.at - f.at) / 1000;
  const lost = glassTurn(f.dish, tc) - (c.angle - f.angle), lostWant = glassTurn(f.dish, tc) - liquidTurn(f.dish, tc);
  check('two drag times later the picture has lost the drag time\'s angle to the glass', Math.abs(lost - lostWant) < 0.15 * Math.abs(lostWant),
    `${lost.toFixed(3)} rad behind after ${tc.toFixed(1)} s, the drag time says ${lostWant.toFixed(3)}; the water at ${c.liquid.toFixed(3)}, the glass ${c.dish.toFixed(3)} rad/s`);

  // ── 5b: the turntable's share, no flick ──
  await quiet('thin', 0);
  await page.waitForTimeout(1000);
  const g = await page.evaluate((O0) => new Promise((resolve) => requestAnimationFrame(() => {
    const d = window.chromaglassDebug();
    d.turntable.current[0] = O0;
    resolve({ at: d.frameAt, frames: d.frames ?? 0, dish: O0 });
  })), f.dish);
  await settle(300, g.frames);
  const u = await read();
  const tu = (u.at - g.at) / 1000;
  const uRatio = u.liquid / behind(g.dish, tu);
  check('a dish the turntable turns drags the same water the same way', uRatio > 1 / 1.5 && uRatio < 1.5,
    `${u.liquid.toFixed(3)} rad/s after ${tu.toFixed(2)} s, the drag time says ${behind(g.dish, tu).toFixed(3)}`);

  // ── 6: the thick liquid, Thin Gap off ──
  await quiet('thick', 0);
  await page.waitForTimeout(1000);
  const fk = await flick();
  await settle(400, fk.frames);
  const k = await read();
  // 0.93 of the glass by the drag time; water would read under a sixth.
  check('on the thick liquid the picture is with the glass at once', k.liquid > 0.75 * k.dish && k.dish > 0,
    `${k.liquid.toFixed(3)} against ${k.dish.toFixed(3)} rad/s`);

  // ── 7: the thin gap, at the look's own Thickness ──
  await quiet('thin', thinGapAtLoad ?? 1);
  await page.waitForTimeout(1000);
  const gap = await dragOf();
  const waterT = water.tau;
  T = gap?.tau ?? NaN;
  const fg = await flick();
  await settle(300, fg.frames);
  const n = await read();
  const tn = (n.at - fg.at) / 1000;
  const nWant = behind(fg.dish, tn);
  const nLost = glassTurn(fg.dish, tn) - (n.angle - fg.angle);
  T = waterT;
  const waterSpeed = behind(fg.dish, tn), waterLost = glassTurn(fg.dish, tn) - liquidTurn(fg.dish, tn);
  check('on the thin gap the liquid has caught the glass, as its own viscosity drags it',
    !!gap && gap.nu > 2 * water.nu && n.liquid >= 0.9 * nWant && nWant > 0 && Math.abs(nLost) < waterLost / 3,
    gap ? `ν ${(gap.nu * 1e6).toFixed(1)} cSt, τ ${(gap.tau * 1000).toFixed(1)} ms: ${n.liquid.toFixed(3)} rad/s after ${tn.toFixed(2)} s against the dish's ${n.dish.toFixed(3)}, the drag time says ${nWant.toFixed(3)} (water's τ ${waterSpeed.toFixed(3)}); the picture ${nLost.toFixed(4)} rad behind the glass, water's τ ${waterLost.toFixed(3)}` : 'no spinDrag on fluids[0]');
} finally { await browser.close(); stop(); }
console.log(`\n${total - bad}/${total} checks passed`);
process.exit(bad ? 1 : 0);
