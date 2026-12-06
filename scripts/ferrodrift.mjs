#!/usr/bin/env node
/**
 * Does the ferrofluid poured round Classic's middle stay where it was poured
 * while the band plays?
 *
 *   npm run ferrodrift
 *
 * Found by #238 (PLAN.md, "with the band playing, the ferrofluid poured round
 * Classic's middle drifts into it"): with the band playing, the disc 0.12
 * round the middle went from 0.180 to 0.501 of black in nine seconds on the
 * Mac, against 0.099 to 0.084 in silence, and nothing in the lab moved it.
 * #230 then took that pour out of the Magnet's pick and the line out of
 * `npm run magnet`, so no check watched it after.
 *
 * What four runs of this on the Mac found (#250, every number the disc's
 * mean at the start and twelve seconds on, unless said):
 *
 *   - With the look as it is, the ring spreads into the middle at the same
 *     rate whether the band plays or not: 0.100 → 0.248 in silence, 0.097 →
 *     0.233 with the band, and no slower with the bubbles, the centre
 *     gravity, Tempo Sync or the vibration taken away. The ferrofluid's mean
 *     distance from the middle grows as it does (0.307 → 0.312), so it is the
 *     look's own stirring spreading the ring both ways, not a pull inward.
 *   - With the plate's own currents held, as `npm run magnet` held them when
 *     #238 read its drift, on the thin gap every look plays since #248: the
 *     band moved nothing in, with its bubbles on the plate or none (0.097 →
 *     0.082 with three bubbles, 0.102 → 0.076 with none; silence 0.114 →
 *     0.117 and 0.106 → 0.110).
 *   - Held on the old plate (Thin Gap off): with two to seven of the band's
 *     bubbles near the middle it still drifts in, 0.099 → 0.150 with the mean
 *     distance falling 0.310 → 0.298; on a run where the band dropped no
 *     bubble, and with Bubbles at 0, it did not (0.086 → 0.086, 0.097 →
 *     0.093). The old plate's bubbles press the glass every frame and the
 *     squeeze film there still makes liquid from that press: PLAN.md's
 *     "a still bubble presses the glass", left open for the old plate.
 *
 * So this asks the thin gap, held, with the band playing and its bubbles
 * certainly on the plate: the band's dice drop bubbles on some runs and not
 * others, and a run with none would pass whatever the bubbles do. So the
 * music releases none (Audio Impact 0 from before the band starts), and
 * eight asked at the band's largest size are set down where it drops its own (just
 * outside the disc 0.12 round the middle) from the pour on, and kept at
 * eight. Against silence on the same plate, held the same way, which has to
 * be still itself, read as the ring's mean distance from the middle (the
 * bar, below, says why not the disc). And the old plate the same, which has
 * to be pulled in by more than the bar: the instrument shown to see the
 * drift it was built for, until the old plate's bubbles stop pressing and
 * that line turns round to ask the old plate to stay too. (Why eight, the
 * largest, from the pour, and none of the music's: SPOTS, below.)
 *
 * Needs a GPU that presents WebGPU: the macOS runner, in checks.yml.
 */
import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { spawn } from 'node:child_process';
import { engineQuery, isGpuEngine, settlePlate, waitForEngine } from './frame.mjs';

const PORT = port(4347);
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const server = spawn('./node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'],
  { detached: true, stdio: ['ignore', 'ignore', 'inherit'] });
const stop = () => { try { process.kill(-server.pid, 'SIGKILL'); } catch {} };
process.on('exit', stop);
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { stop(); process.exit(130); });
await new Promise(r => setTimeout(r, 2500));

/*
  The plate's own currents, held 2.5 s after the pour as `npm run magnet`
  held them when #238 read the drift: turbulence, Audio Impact, the rock,
  Beat Squeeze, the heat's lift and the turning off, and an ordinary plate
  clock. Audio Impact 0 holds every music reaction but the bubbles, which
  are set down here instead.
*/
const HELD = {
  rotationSpeed: 0, turbulenceScale: 0, audioImpact: 0, plateRock: 0, beatSqueeze: 0, buoyancy: 0, globalSpeed: 0.025,
};
const PAGES = [
  { name: 'silence', band: false, bubbles: false, oldPlate: false },
  { name: 'the band and its bubbles', band: true, bubbles: true, oldPlate: false },
  { name: 'the band and its bubbles, old plate', band: true, bubbles: true, oldPlate: true },
];
/*
  Where the bubbles are set down: 0.15 out from the middle, eight ways round,
  just outside the disc that is read, where Classic's ring of dye blobs sits
  (0.15 to 0.19 out) and so where the band drops its own (the densest dye of
  six tries 0.05 to 0.36 out, LiquidVisualizer "Air lives in the oil"). At
  0.2 the old plate's drift read +0.020 against the bar's +0.012 on #250's
  first run: the press pulls the ring toward the bubbles, and a bubble
  halfway to the ring pulls little of it into the disc. Nearer, the same pull
  lands in the disc, and the thin gap is asked under the same bubbles.

  Eight asked at the band's largest size (spawn draws each one's size from
  that, as it does the band's), set down from the pour on. Four of its
  middling ones set down 2.5 s after the pour were what this check first
  laid, and they were never what made the old plate drift: the band's dice
  were. Eleven Mac runs, 2026-10-04 and 05 (the old plate's pull, the mean of
  the first two readings less the last two): on the six where the band had
  dropped no bubble of its own before Audio Impact was held, 0.0029, 0.0037,
  0.0038, 0.0040, 0.0053 and 0.0091; on the five where it had dropped three
  to seven, onto the dye ring in the 3 s between the first click and the
  hold, 0.0062, 0.0076, 0.0120, 0.0224 and 0.0260. The bar asks more than
  0.004 over silence, so a run with no air of the band's own sat on the bar
  and failed about one time in three (#267 and #281's reds). The band's
  bubbles are larger (0.9 to 2.1 grid steps at 128, by the bass), come in
  twos to fours, and had pressed since before the first reading. So the
  music releases none here (Audio Impact 0 from before the first click, read
  back from the plate's own count), and this sets down what it did on its
  heavy runs, every time: as many as its clusters, at its largest size, from
  the moment the ring is poured.
*/
const SPOTS = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: 0.5 + 0.15 * Math.cos(k * Math.PI / 4 + 0.4), y: 0.5 + 0.15 * Math.sin(k * Math.PI / 4 + 0.4) }));
/** The band's largest bubble, in grid steps of 128 (LiquidVisualizer: (0.9 + bass × 1.2) × GRID_SCALE). */
const BUBBLE = 2.1;

// `present`: on a Linux box with PW_WEBGPU, headed into Xvfb so the plate reads back (chromium.mjs, PLAN.md 19l).
const browser = await launchChromium(chromium, { present: true });
const results = [];
try {
  for (const pg of PAGES) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', e => console.log('  [pageerror]', e.message.slice(0, 200)));
    // The app opens on Source None (PLAN.md 14y), so the band's pages choose it the
    // way a reload keeps it, and the first click below is still what lets it play;
    // the silent page is a chosen silence (scripts/mirror.mjs).
    await page.addInitScript((source) => {
      try { sessionStorage.setItem('chromaglass-audio-source', source); } catch { /* private window */ }
    }, pg.band ? 'simulated' : 'none');
    await page.goto(`http://localhost:${PORT}/?debug&gpu=mid&tier=local&look=classic&sim=256${engineQuery()}`, { waitUntil: 'load' });
    await settlePlate(page, 9000);
    await waitForEngine(page);
    // A cold Mac takes longer than nine seconds to open the stage, as bottles.mjs
    // found: PR #370 moved depth and the flick off the tools shard, so this became
    // the first check its runner ran, on an empty shader cache, and silence's page
    // read no engine at all at nine seconds (its two later pages, on the same
    // machine a minute on, were on the GPU at once). So the read waits up to
    // twenty seconds more for the GPU solver, as bottles.mjs does, and still fails
    // if it never comes. A warm machine reads it at nine seconds, as it always did.
    let engine = null;
    for (let k = 0; k < 10 && !isGpuEngine(engine); k++) {
      engine = await page.evaluate(() => window.chromaglassDebug?.().engine ?? null);
      if (!isGpuEngine(engine)) await settlePlate(page, 2000);
    }
    if (!isGpuEngine(engine)) {
      check(`${pg.name}: the GPU solver is the one being measured`, false, engine ?? 'no debug hook');
      await page.close();
      continue;
    }
    // The old plate: Thin Gap turned off and waited for, as bottles.mjs does.
    let plateOk = true;
    if (pg.oldPlate) {
      await page.evaluate(() => window.chromaglassSettings?.({ thinGap: 0 }));
      for (let k = 0; k < 400 && (await page.evaluate(() => !!window.chromaglassDebug().fluids?.[0]?.thinGap)); k++) await page.waitForTimeout(50);
    }

    /** The ferrofluid: the disc 0.12 round the middle (its mean), the whole plate's share and its mean distance from the middle. */
    const read = () => page.evaluate(async () => {
      const d = window.chromaglassDebug();
      const f = await d.readPhase();
      if (!f) return null;
      const { n, data } = f;
      let total = 0, disc = 0, discCells = 0, rsum = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = data[x + y * n];
        const r = Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5);
        total += v; rsum += v * r;
        if (r < 0.12) { disc += v; discCells++; }
      }
      return {
        n, disc: disc / Math.max(1, discCells), total: total / (n * n), r: total ? rsum / total : 0,
        bubbles: d.bubbles?.bubbles?.length ?? -1, drawn: d.bubbleUniforms?.().count ?? -1, kicks: d.kicks?.() ?? -1,
        thin: !!d.fluids?.[0]?.thinGap, lays: d.phaseLays?.() ?? -1,
        // __band stays defined once the band has started and returns null when it is not playing (App's).
        band: (window.__band?.() ?? null) != null,
        held: { turbulenceScale: d.settings.turbulenceScale, audioImpact: d.settings.audioImpact, phaseAmount: d.settings.phaseAmount },
      };
    });
    /*
      The bubbles, kept at eight: one set down at each spot that has none of
      the plate's bubbles within 0.05 of it, one at a time with no spread.
      It answers how many it set down (-1 with no bubbles to ask), which the
      bounds below read: a page whose bubbles have gone wrong is topped up
      at every spot every time.
    */
    const keepBubbles = () => page.evaluate(({ spots, size }) => {
      const d = window.chromaglassDebug(), b = d.bubbles, G = d.pointer().grid;
      if (!b?.spawn) return -1;
      let laid = 0;
      for (const s of spots) {
        const near = b.bubbles.some((q) => Math.hypot(q.x / G - s.x, q.y / G - s.y) < 0.05);
        if (!near) { b.spawn(s.x * G, s.y * G, size * G / 128, 1, 0); laid++; }
      }
      return laid;
    }, { spots: SPOTS, size: BUBBLE });

    /*
      No air of the music's own: Audio Impact held at 0 before the first
      click starts the band, through the app's settings so a rebuild keeps
      it, and read back from the plate. The rest of the plate's currents are
      held 2.5 s after the pour, below, as #238 held them.
    */
    /*
      And no press of the glass on the kick while the ring is poured (PLAN
      19ak-38): Classic presses the whole cover on every kick (Beat Squeeze
      1, kickGlass) and rocks it (Plate Rock 0.3), and HELD only stops that
      2.5 s after the pour. The band starts at the click below, so a kick's
      press could land in the pour or straddle the first reading, and the
      ring read its displacement as a pull: on GitHub's Mac the band page's
      first reading came out 0.321 and 0.319 out where its calm runs read
      0.308, then 0.300 a second and a half later as the glass came back up,
      a "pull" of 0.016 against a room of 0.014, with every bubble shoved off
      its spot (eight set down at once, out of bounds); on the Air the first
      reading's disc went 0.201, past the pour's own 0.2. Which runs it hit
      was where the kick fell against the pour, three runs in six on main's
      last ten deploys. The watched twelve seconds were already pressless
      (HELD), so this only takes the kick's press out of the pour as well:
      the claim, that the band's kicks pull the ring in no further than
      silence does past their own room, is the same claim.
    */
    await page.evaluate(() => window.chromaglassSettings({ audioImpact: 0, beatSqueeze: 0, plateRock: 0 }));
    for (let k = 0; k < 40 && (await page.evaluate(() => { const s = window.chromaglassDebug().settings; return s.audioImpact !== 0 || s.beatSqueeze !== 0 || s.plateRock !== 0; })); k++) await page.waitForTimeout(50);
    const music = () => page.evaluate(() => window.chromaglassDebug().musicBubbles?.() ?? null);
    const airBefore = await music();

    // The first click (in the corner, off the plate) starts the band where it is let.
    await page.mouse.click(5, 5);
    await settlePlate(page, 500);
    const laysBefore = await page.evaluate(() => window.chromaglassDebug().phaseLays?.() ?? -1);
    // Ferrofluid turned up on a bare plate pours the look's own shape: Classic's ring.
    await page.evaluate(() => { window.chromaglassDebug().settings.phaseAmount = 0.6; });
    // The bubbles press from the pour on, as the band's own did on the runs where it dropped them.
    for (let k = 0; k < 5; k++) {
      if (pg.bubbles) await keepBubbles();
      await settlePlate(page, 500);
    }
    const laysAfter = await page.evaluate(() => window.chromaglassDebug().phaseLays?.() ?? -1);
    await page.evaluate((held) => {
      const d = window.chromaglassDebug();
      Object.assign(d.settings, held, { audioMappings: { ...(d.settings.audioMappings ?? {}), rotation: 'none' } });
    }, HELD);
    /*
      Read before the bubbles are topped up, so the count is the bubbles
      that lasted the 1.5 s since (and that the frame handed the shader),
      not the ones just set down. Every sample also asks that the plate is
      the one asked for, the ring was not laid again (a new solver of the
      same size re-lays it, LiquidVisualizer "Unless the ferrofluid on the
      plate is the pool"), and the held settings and the pour are still
      what this set (App rebuilds the settings it hands the loop).
    */
    const series = [];
    let bubbleSum = 0, drawnSum = 0, steady = true;
    for (let t = 0; t <= 12; t += 1.5) {
      const s = await read();
      const laid = pg.bubbles ? await keepBubbles() : 0;
      series.push({ t, ...s, laid });
      if (s) {
        if (t > 0) { bubbleSum += s.bubbles; drawnSum += s.drawn; }
        plateOk = plateOk && s.thin === !pg.oldPlate;
        steady = steady && s.lays === laysAfter && s.held.turbulenceScale === 0 && s.held.audioImpact === 0 && s.held.phaseAmount === 0.6;
      } else steady = false;
      if (t < 12) await settlePlate(page, 1500);
    }
    const first = series[0], last = series[series.length - 1];
    if (!steady) console.log(`  ${pg.name}: the ring was laid again, a reading failed, or the held settings were let go while it was watched`);
    console.log(`  ${pg.name}: poured ${laysAfter - laysBefore} time(s); grid ${first?.n} → ${last?.n}; ` +
      `${last?.thin ? 'thin gap' : 'old plate'}; band ${last?.band ? `playing, ${last.kicks - first.kicks} kicks while watched` : 'off'}`);
    for (const s of series) {
      if (!s) { console.log('     (no phase read)'); continue; }
      console.log(`     t=${s.t.toFixed(1).padStart(4)} s  disc ${s.disc.toFixed(3)}  plate ${(s.total * 100).toFixed(2)}%  r ${s.r.toFixed(3)}  bubbles ${s.bubbles} (drawn ${s.drawn}), ${s.laid} set down after`);
    }
    const n = series.length - 1;
    const airAfter = await music();
    results.push({ pg, series, first, last, poured: laysAfter - laysBefore, plateOk, steady, bubbles: bubbleSum / n, drawn: drawnSum / n, air: airBefore && airAfter ? airAfter.kicks + airAfter.held - airBefore.kicks - airBefore.held : -1, chances: airBefore && airAfter ? airAfter.chances - airBefore.chances : -1, impact: airAfter ? airAfter.impact : NaN });
    await page.close();
  }
} finally {
  await browser.close();
}

/*
  How far the ferrofluid moved in toward the middle: its mean distance from
  the middle, the mean of the first two readings less the mean of the last
  two (so a positive number is a pull inward), on a page that poured the
  ring once (round the middle, where Classic pours it: most of it 0.28 to
  0.34 out, the disc nearly clear, about a fifth of the plate), never laid
  it again, kept its grid, its plate and its held settings.

  The mean distance, not the disc 0.12 round the middle that #238 read. The
  disc is a small window on a few drops at the ring's inner edge, and a
  pour settling in its first seconds moves it either way: two runs of
  silence on the same build read the disc +0.004 and −0.022 (first two
  readings to last two), rising 0.119 → 0.135 in the first 1.5 s and
  falling to 0.104, while the mean distance read 0.308 → 0.307 and 0.308 →
  0.308. The disc is still printed. A drift in is the ring's mean distance
  falling: the old plate with its bubbles 0.315 → 0.306 and 0.311 → 0.301,
  and #238's run, 0.310 → 0.298 on the old plate.
*/
const poured = (r) => r?.first && r.first.total > 0.15 && r.first.r > 0.28 && r.first.r < 0.34 && r.first.disc > 0.03 && r.first.disc < 0.2;
/*
  Every reading, not the first alone, held to the plate (PLAN 29c-14). Main's
  thin-gap band page blew up 1.5 s in on two of two Mac runs on 2026-11-29:
  the plate read 76,233,944% ferrofluid and the disc 4.1e6, its bubbles went
  15 → 88 and 37 → 128 (the spots read empty as the bubbles' places went
  wrong, so each reading set eight more down), and the mean distance fell
  0.304 → 0.178 and back to 0.267, so the pull read −0.0207 and the band's
  line passed on the wreck. `poured` above and `steady` asked the first
  reading's shape and every reading's settings, never every reading's
  numbers. So each one has to be there, on the first one's grid, with its
  ferrofluid's share of the plate within half to twice the first
  reading's and the disc's 0 to 1, and its mean distance on the plate
  (above 0, to the corner's 0.707). Held to the first reading, not only 0
  to 1, because every phase kernel writes 0 where its value is not finite
  (phase.ts, finite1): a solve that overflows reads back as an empty
  plate, total, disc and mean distance all 0, which 0 to 1 would pass. As
  wide as half to twice because a healthy page's share does move: on the
  cloud's software GPU, where the pour is still settling at the first
  reading, the band page went 26.3% → 20.5% of the plate and the old plate
  21.1% → 13.8% in its first 3 s, and a wreck is out by orders of
  magnitude (76,233,944%) or to nothing, not by a share. And each top-up
  after a reading sets down at most half the eight spots: a bubble can
  drift off its spot or split and be set down again, one or two, but the
  wreck set down every spot at every reading. The count on the plate is
  not bounded, since keepBubbles never promised eight: only that each spot
  has one within 0.05.
*/
const inBounds = (r) => !!r?.first && r.first.total > 0 && r.series.every((s) => s && s.n === r.first.n &&
  Number.isFinite(s.total) && s.total > 0.5 * r.first.total && s.total < 2 * r.first.total && s.total <= 1 &&
  Number.isFinite(s.disc) && s.disc >= 0 && s.disc <= 1 &&
  Number.isFinite(s.r) && s.r > 0 && s.r <= Math.SQRT1_2 &&
  s.laid >= 0 && s.laid <= SPOTS.length / 2);
const outOfBounds = (r) => {
  if (!r?.first) return 'unread';
  const bad = r.series.find((s) => !inBounds({ ...r, series: [s] }));
  return bad ? `t=${bad.t.toFixed(1)} s ${bad.n === undefined ? 'no reading' : `grid ${bad.n}, plate ${(bad.total * 100).toFixed(2)}% (first ${(r.first.total * 100).toFixed(2)}%), disc ${bad.disc.toFixed(3)}, r ${bad.r.toFixed(3)}, ${bad.laid} bubbles set down after it`}` : 'every reading in bounds';
};
const pull = (r) => {
  if (!r?.first || !r?.last || r.poured !== 1 || r.first.n !== r.last.n || !r.plateOk || !r.steady || !poured(r) || !inBounds(r)) return null;
  const S = r.series;
  return (S[0].r + S[1].r) / 2 - (S[S.length - 1].r + S[S.length - 2].r) / 2;
};
const signed = (v, d = 4) => v === null ? 'unread' : `${v >= 0 ? '+' : ''}${v.toFixed(d)}`;
const said = (r) => r?.first && r?.last ? `mean distance ${r.first.r.toFixed(4)} → ${r.last.r.toFixed(4)}, pulled in ${signed(pull(r))} (the disc 0.12 round the middle ${r.first.disc.toFixed(3)} → ${r.last.disc.toFixed(3)})` : 'unread';
const kicksIn = (r) => r?.first && r?.last ? r.last.kicks - r.first.kicks : -1;
const [quiet, band, old] = PAGES.map((p) => results.find((r) => r.pg === p));
const pq = pull(quiet), pb = pull(band), po = pull(old);
/*
  The bar, 0.004 of the plate's width more pull than silence: a third of
  #238's 0.012 and under half of the old plate's 0.009 and 0.010 now, where
  the thin gap with the band and its bubbles read 0.001 and 0.001 against
  silence's 0.001 and 0.000. Silence itself has to be still (under 0.004
  either way), or the difference could hide a drift both pages share: with
  the look's own currents let go both spread, the mean distance growing
  about 0.005 in twelve seconds.
*/
const BAR = 0.004;
check('the ring was poured round the middle on every page, once, and stayed the ring the pages watched',
  [quiet, band, old].every((r) => r && poured(r) && r.poured === 1 && r.steady && r.plateOk),
  [quiet, band, old].map((r, i) => `${PAGES[i].name}: ${r?.first ? `${(r.first.total * 100).toFixed(1)}% of the plate, ${r.first.r.toFixed(3)} out, the disc ${r.first.disc.toFixed(3)}; poured ${r.poured}, ${r.steady ? 'held' : 'not held'}, ${r.plateOk ? 'on its plate' : 'on the wrong plate'}` : 'unread'}`).join('; '));
check('every reading on every page held the plate: on its grid, the ferrofluid kept and a share of the disc, its bubbles where they were set down',
  [quiet, band, old].every((r) => inBounds(r)),
  [quiet, band, old].map((r, i) => `${PAGES[i].name}: ${outOfBounds(r)}`).join('; '));
check('silence was silent and still: no band, no kicks, no bubbles, the ring where it was poured',
  !!quiet?.last && !quiet.last.band && kicksIn(quiet) === 0 && quiet.series.every((s) => s && s.bubbles === 0) && pq !== null && Math.abs(pq) < BAR,
  `${quiet?.last?.band ? 'a band playing' : 'no band'}, ${kicksIn(quiet)} kicks while watched; ${said(quiet)}`);
check('the band played, and its bubbles lasted on the plate and were drawn, while it was watched',
  [band, old].every((r) => !!r?.last?.band && kicksIn(r) > 0 && r.bubbles >= 6 && r.drawn >= 6),
  [band, old].map((r, i) => `${PAGES[i + 1].name}: ${r?.last?.band ? `band playing, ${kicksIn(r)} kicks` : 'no band'}, ${r ? `${r.bubbles.toFixed(1)} bubbles lasting 1.5 s, ${r.drawn.toFixed(1)} drawn` : 'unread'}`).join('; '));
/*
  And every bubble was one this set down: the music released none of its own
  (the plate's count, musicBubbles), so the pages are the same plate whatever
  the band's dice said. Its own air was the old plate's drift on some runs and
  not others, above. The count alone could pass on a full plate (the music
  asks only while the plate carries fewer than 3 + 14 × Bubbles, six on
  Classic, and this keeps eight), so the impact the frame itself used is asked
  too: 0 there is the reason no air came, not the room.
*/
check('the music released no air of its own on any page: every bubble was one set down here',
  [quiet, band, old].every((r) => r && r.air === 0 && r.impact === 0),
  [quiet, band, old].map((r, i) => `${PAGES[i].name}: ${r ? (r.air < 0 ? 'unread' : `${r.air} released of ${r.chances} chances, the frame's impact ${r.impact}`) : 'unread'}`).join('; '));
/*
  The instrument, shown to see the drift it was built for: the old plate's
  bubbles still press the glass and pull the poured ring in (PLAN.md, "a
  still bubble presses the glass"). When that item lands this line turns
  round and asks the old plate to stay as the thin gap does.
*/
check('and it can see a drift: the old plate, whose bubbles still press the glass, pulls the ring in by more than the bar over silence',
  pq !== null && po !== null && po > pq + BAR,
  `the old plate with the band and its bubbles: ${said(old)}`);
/*
  The band's line asked, until 2026-11-29, for no more pull than silence's
  within BAR. That is what a plate whose liquid has no momentum would do: a
  press and its release that bring the glass back bring the liquid back. But
  the ferrofluid has momentum, and real physics says it comes back short
  (PLAN 29c-13). Its drag time in the rest gap is 67 ms (5 cSt in 2 mm,
  h²/12ν) against the oil's 15 ms, and Lava Pop's kick takes the whole
  glass down in 150 ms and up over 330 ms, so the drop's speed lags the
  flow by a different share going out than coming back, and the lag's own
  time goes as h², which the press changes. Measured in the lab (one kick,
  256², a pool 0.06 round at 0.75): 0.00033 of the plate in a kick at the
  default; with the drag's memory zeroed 0.00006, whatever the ferrofluid's
  viscosity; carrying the oil's momentum too, 0.00055. On the Mac the band
  page read +0.0080 and +0.0103 over silence in twelve seconds, at 120 bpm
  about 24 kicks' worth. The owner chose to keep the physics and ask this line for
  it (2026-11-29): the band may pull the ring in by what its kicks do, at
  most ferrokick's per-kick bar (0.0005, the bar `npm run ferrokick` holds
  the lab's one kick to) for each kick while watched. The cost, said
  plainly: the old plate's bubble drift (0.009 and 0.010, the instrument's
  line above) is now inside that room, so this line alone no longer tells a
  bubble's press from the kicks' pull; it still fails a pull past what the
  kicks can do (a ratchet in the carries; a blown-up page through the bounds
  line), and the old plate's line still asks that the instrument sees a
  bubble's drift.
*/
const KICK_PULL = 0.0005;
const kickRoom = (r) => Math.max(0, kicksIn(r)) * KICK_PULL;
check('with the band playing, the ferrofluid poured round the middle is pulled in no more than its kicks pull it, over silence',
  pq !== null && pb !== null && kicksIn(band) > 0 && pb < pq + kickRoom(band),
  `on the thin gap, with the band and its bubbles: ${said(band)}; in silence: ${said(quiet)}; over twelve seconds, ${kicksIn(band)} kicks, room ${kickRoom(band).toFixed(4)} (${KICK_PULL} a kick)`);

const failed = checks.filter(c => !c.ok);
console.log(failed.length ? `\n${failed.length} of ${checks.length} failed` : `\nall ${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
