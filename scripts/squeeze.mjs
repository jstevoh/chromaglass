#!/usr/bin/env node
/**
 * `npm run squeeze`: Beat Squeeze presses the lead plate on a kick.
 *
 * What was found: the rhythm plate never pressed. Its centre was the middle
 * of the plate plus a fraction of thirty cells, never rounded, so every cell
 * index its disc reported was a fraction, and the plate's typed arrays drop a
 * write at a fractional index without a word. From the day it was written
 * until #185 (PLAN §10 step 4), every kick on every look with Beat Squeeze up
 * (Fillmore East, 1969, retired since, at 0.9 among them) rocked the plate and pressed
 * nothing. No check asked, because none counted what a kick laid.
 *
 * So this counts it, in the app itself, with the band playing: the cells
 * the lead plate's kick strokes lay (`pressedCells.kick`, counted as the
 * stroke reports them, whole cells only, since a fractional one is the bug)
 * against the show's kicks over the same seconds, on Bass Drop at its own 0.8,
 * on a beat tapped in (why tapped, below). And the control: the same
 * seconds with Beat Squeeze at 0, where the kicks go on and nothing is
 * pressed, which says the count is the squeeze's
 * and not something else a kick does.
 *
 * It needs the app's plate to step. On software WebGPU (a cloud session)
 * the full app barely does, so the kicks never reach the squeeze and there
 * is nothing to ask: it says so and passes only there. The Mac shard always
 * asks (SQUEEZE_GPU=1 there, as `npm run phone` has PHONE_GPU).
 */
import { chromium } from 'playwright';
import { launchChromium, port } from './chromium.mjs';
import { spawn } from 'node:child_process';
import { kickDepth } from '../src/lib/squish.ts';

const PORT = port(4371, 'SQUEEZE_PORT');
const NEED_GPU = process.env.SQUEEZE_GPU === '1';
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok });
  console.log(`${ok ? ' ok  ' : ' FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const notes = [];
async function serve() {
  const proc = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
    { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  await new Promise((resolve, reject) => {
    const bail = setTimeout(() => reject(new Error('preview server did not start')), 30_000);
    proc.stdout.on('data', d => { if (String(d).includes('localhost')) { clearTimeout(bail); resolve(); } });
    proc.stderr.on('data', d => { notes.push(String(d).trim()); });
    proc.on('exit', c => { clearTimeout(bail); reject(new Error(`preview exited ${c}: ${notes.join(' ').slice(0, 200)}`)); });
  });
  return proc;
}
const server = await serve();
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { server.kill('SIGTERM'); } };
process.on('exit', stopServer);

const browser = await launchChromium(chromium);
try {
  const page = await browser.newPage({ viewport: { width: 1060, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('  [pageerror]', e.message.slice(0, 200)); });
  // The band, chosen before the page loads: simulated audio otherwise waits
  // for a first gesture a harness never makes (`npm run killer` found that).
  await page.addInitScript(() => {
    try { sessionStorage.setItem('chromaglass-audio-source', 'simulated'); } catch { /* private window */ }
  });
  await page.goto(`http://localhost:${PORT}/?debug&look=bass-drop`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof window.chromaglassDebug === 'function' && window.chromaglassDebug().fluids?.length > 0, null, { timeout: 60_000 });
  /*
    A timeline, one line a second from the page's own clock: the lead plate's
    steps, the loop's frames, the show's kicks and the squeeze it runs at.
    Since about 11:17Z on 2026-10-28 the window at 0.8 read 170-217 steps on
    the Mac runner where it had read 220-310, while the window at 0 after it
    read as it always had (300-360), so the two windows' totals alone cannot
    say whether the squeeze got dearer or the first window started on a plate
    still coming up to speed. The timeline says which second lost them: it
    times the warm-up below, and is printed when a window falls short.
  */
  await page.evaluate(() => {
    const log = window.__squeezeLog = [];
    const tick = () => {
      const d = window.chromaglassDebug();
      log.push([Math.round(performance.now()), d.fluids[0].stepCount, d.frames, d.kicks(), d.settings.beatSqueeze]);
    };
    tick();
    setInterval(tick, 1000);
  });
  const mark = (name) => page.evaluate((n) => window.__squeezeLog.push([Math.round(performance.now()), n]), name);
  const settings = (patch) => page.evaluate((p) => {
    if (typeof window.chromaglassSettings !== 'function') throw new Error('window.chromaglassSettings is gone');
    window.chromaglassSettings(p);
  }, patch);
  /*
    Bass Drop, at the Beat Squeeze it ships (0.8): the one look left that
    carries the squeeze, so the check reads a look's own value again, as it did
    on the Fillmore (0.9). It was moved to Poster, 1969 at 0.1 laid by setting
    when the Fillmore retired (PLAN 28i-1), and on the runner that look's plate
    steps too slowly to hold the check's 200 steps a window with the squeeze
    off: 191 against 215 and 327 on the next run, 12 s each, so the line
    measured whether the governor lowers Poster's step rate and not what the
    squeeze presses. (Poster at about 16 steps a second is its own item, PLAN
    28i-2.) No setting is laid here: `on.squeeze === 0.8` reads back what the
    look shipped, and a look that lost its squeeze reads 0 and is red.
  */
  const read = () => page.evaluate(() => {
    const d = window.chromaglassDebug();
    const lead = d.fluids[0];
    if (!lead.pressedCells) throw new Error('the lead plate has no pressedCells');
    if (!lead.kickRelease) throw new Error('the lead plate has no kickRelease');
    if (!lead.glassPress) throw new Error('the lead plate has no glassPress');
    // On a thin gap Bass Drop's kick is the clock glass pressed whole (lib/glassPress.ts, PLAN 38w-28), on the old plate the discs and KickRelease: both are read.
    const kr = lead.kickRelease, gp = lead.glassPress;
    return {
      kicks: d.kicks(), kick: lead.pressedCells.kick, depth: lead.pressedDepth.kick, steps: lead.stepCount, squeeze: d.settings.beatSqueeze,
      released: kr.steps + gp.releaseSteps, given: kr.given, pressedKicks: kr.kicks + gp.kicksPressed, owed: kr.size + gp.pressing,
      discKicks: kr.kicks, glassKicks: gp.kicksPressed, glassClosed: gp.closed, glassOpened: gp.opened, glassDown: gp.live, thin: lead.thinGap,
      dt: lead.dtSeconds, stepRate: d.solver().stepRate, plate: d.plateKicks(),
    };
  });
  // Settle into the look and let the band start before counting anything.
  await page.waitForTimeout(8000);
  /*
    And let the plate come up to speed. On the show shard this ran after the
    show night and found the app's shaders built; PR #370 moved it to the
    fifth shard, where it is the first page of the app the runner opens, and
    on that cold machine the plate stepped 128 times in the first window
    (eleven a second) and 254 in the next, every other line green. The bar
    below is the plate stepping throughout, 200 steps a window: so wait,
    a second at a time and at most thirty, until one second holds that
    rate (200 in 12 s). A plate that never gets there is still read and
    still fails that line; a warm one passes this at once.

    Held over three seconds of the page's own clock, not one second of the
    harness's (2026-10-28). The second was timed here, between two reads
    that each wait on a busy page, so it ran long, and a plate stepping 12
    times a second could count 17 in it. On #541's run on the Mac runner the
    page's timeline read 12, 12 and 12 steps in the seconds before the
    window at 0.8 opened, and 13, 12 and 15 in its first three: the window
    took 208 steps while the plate climbed, and the same look at the same
    0.8 read 241 in a window opened half a minute later, warm. On every run
    whose base carries #511 the runner's plate at 0.8 runs nearer the bar
    (about 20 steps a second warm, against 27 at 0; why is PLAN 30a-3), so
    the climb alone took deploys under it (194, 170). Three seconds of the page's clock at the rate is the plate there,
    and still the bar the window is held to: the window itself still needs
    200 steps in 12 s, and a plate that never holds the rate is read after
    thirty seconds and is red.
  */
  const heldRate = () => page.evaluate(() => {
    const rows = window.__squeezeLog.filter((r) => typeof r[1] === 'number');
    const last = rows[rows.length - 1];
    for (let i = rows.length - 2; i >= 0; i--) {
      const ms = last[0] - rows[i][0];
      if (ms >= 3000) return (last[1] - rows[i][1]) * 1000 / ms;
    }
    return 0;
  });
  for (let k = 0; k < 30; k++) {
    if (await heldRate() >= 200 / 12) break;
    await page.waitForTimeout(1000);
  }
  /*
    The beat, tapped in at 150 bpm, four taps a beat apart (the Tap Tempo
    action, as a pad or the Tap button sends it). Not the band's 122: a
    clock that locked onto the band by ear would also beat every 492 ms, so
    only a tempo the band does not play says the taps are what drive it.
    Faster than the band, so a timer the busy page runs late moves the
    tapped tempo away from the band's and not toward it (check-skeptic: at
    130 bpm a mean delay of 16 ms a tap brought it within 15 ms of 492).

    Why not the kicks the show hears: it hears too few of them to count on.
    The band plays four on the floor at 122 bpm, two kicks a second, and on
    the Mac the show heard 6 in 12 s on one run and 3 in 45 s on the next
    (the #190 deploy, on main, where this failed with every other line
    green), and 6 in 42 s with Beat Squeeze at 0, so it is the ear, not the
    press: the plate stepped at the same rate either way (898 steps in 45 s,
    805 in 42 s). What the show hears of a band is the ear's question and
    PLAN has it; this check asks what the squeeze does with a kick, and a
    tapped tempo gives it one on every beat, the way a projectionist on a
    tap button or a desk's clock does. The band still plays, so each kick
    presses as hard as the bass it lands on, as in a show.
  */
  // The taps' own times, since a busy page runs a timer late: the period
  // the clock should take is the mean of the intervals as tapped. Each tap
  // is aimed at its own time from the first, so lateness does not add up.
  const tapped = await page.evaluate(() => new Promise((resolve, reject) => {
    const at = [];
    const t0 = performance.now();
    const bail = setTimeout(() => reject(new Error(`the taps did not finish: ${at.length} of 4`)), 10_000);
    const tap = () => {
      at.push(performance.now());
      window.chromaglassAction('tap-tempo');
      if (at.length < 4) setTimeout(tap, t0 + at.length * (60000 / 150) - performance.now());
      else { clearTimeout(bail); resolve((at[3] - at[0]) / 3); }
    };
    tap();
  }));
  // The clock the kicks come from, read after the taps have reached the loop:
  // driven from outside, it takes the tapped period and is sure of it.
  const beat = () => page.evaluate(() => window.chromaglassDebug().beat);
  /*
    A window of at least `ms`, held open until the show has kicked six times
    or 45 s have passed. Written when the kicks were the ones heard from the
    band, whose song has sections: on the Mac's first run it kicked 9 times
    in the first 12 s and not once in the next 12 (a breakdown), and the
    control, which needs kicks to show that at 0 they press nothing, had
    none to ask about. On the tapped beat a 12 s window holds about two
    dozen (30 at 150 bpm); the hold stays as the floor under a plate that stalls.
  */
  /*
    And held open, the same way and under the same 45 s, until the plate has
    stepped STEPS_ASKED times (PLAN 19aa-13). The line below asks 200 steps
    of each window so the squeeze had a plate stepping under its kicks to
    press, and a stalled one is red; in a fixed 12 s that also asked about
    seventeen steps a second, which no line claims. On #656's fifth shard
    a GitHub Mac read 185 and 258 steps, then 187 and 329 on the re-run,
    stepping 11 to 24 times a second, and the line went red twice with
    every other line green. The 200 is still asked
    and every other line is a rate over the window's own seconds, so a
    longer window changes no bar; a plate under 4.5 steps a second never
    fills one and is red as before. The seconds each window took are
    printed in the line. Only where the line is asked (SQUEEZE_GPU=1): a
    software plate that cannot step 200 times skips it below, and holding
    its windows to 45 s would only slow the run.
  */
  const STEPS_ASKED = 200;
  const window_ = async (ms) => {
    const a = await read();
    const t0 = Date.now();
    await page.waitForTimeout(ms);
    let b = await read();
    while ((b.kicks - a.kicks < 6 || (NEED_GPU && b.steps - a.steps < STEPS_ASKED)) && Date.now() - t0 < 45_000) {
      await page.waitForTimeout(1000);
      b = await read();
    }
    return {
      seconds: (Date.now() - t0) / 1000,
      kicks: b.kicks - a.kicks, cells: b.kick - a.kick, depth: b.depth - a.depth, steps: b.steps - a.steps, squeeze: b.squeeze,
      released: b.released - a.released, pressedKicks: b.pressedKicks - a.pressedKicks, owed: b.owed, total: b,
      taken: b.plate.taken - a.plate.taken, lost: b.plate.lost - a.plate.lost, stalls: b.plate.stalls - a.plate.stalls,
    };
  };
  await mark('on');
  const on = await window_(12000);
  await mark('off');
  await settings({ beatSqueeze: 0 });
  /*
    Until the setting has reached the loop and the last kick pressed before
    it is given back. A fixed half second was not enough (check-skeptic): a
    kick pressed just before is owed 0.48 s of *plate* time, which runs
    slower than the wall's whenever the plate steps below its rate, and its
    last release steps would land in the window that asks for none.
  */
  await page.waitForFunction(() => {
    const d = window.chromaglassDebug();
    return d.settings.beatSqueeze === 0 && d.fluids[0].kickRelease.size === 0 && !d.fluids[0].glassPress.live;
  }, null, { timeout: 10_000 }).catch(() => {});
  await mark('off window');
  const off = await window_(12000);
  // The clock and the tempo source it is handed, read together. No optional
  // chaining on the hook: a page without it throws here rather than reading
  // as "no tempo", which the check below would only report as a red it
  // could not explain.
  const { clock, tempo } = await page.evaluate(() => ({ clock: window.chromaglassDebug().beat, tempo: window.chromaglassTempo() }));
  console.log(`  Bass Drop: ${on.kicks} kicks and ${on.steps} plate steps in ${on.seconds.toFixed(0)} s at Beat Squeeze ${on.squeeze}; ${off.kicks} kicks, ${off.steps} steps in ${off.seconds.toFixed(0)} s at 0`);

  const timeline = await page.evaluate(() => window.__squeezeLog);
  let last = null;
  const lines = [];
  for (const row of timeline) {
    if (typeof row[1] === 'string') { lines.push(`--- ${row[1]}`); continue; }
    if (last) lines.push(`${((row[0] - timeline[0][0]) / 1000).toFixed(1).padStart(5)} s  steps +${row[1] - last[1]}  frames +${row[2] - last[2]}  kicks +${row[3] - last[3]}  squeeze ${row[4]}`);
    last = row;
  }
  const showTimeline = () => console.log(`  timeline, a second a line:\n    ${lines.join('\n    ')}`);

  if (errors.length) {
    check('the page runs without errors while the band plays', false, errors[0].slice(0, 200));
  } else if ((on.kicks < 5 || on.steps < 200) && !NEED_GPU) {
    console.log(' --   the app heard too few kicks or stepped too little here to ask (SQUEEZE_GPU=1 on the Mac shard asks it)');
  } else {
    /*
      Each kick lays three nested discs (radii 40, 27 and 15 at GRID_SCALE),
      a few thousand cells, but only on a kick that lands on a plate step
      with the plate active and not draining, and with bass under it (the
      amount is the bass, and a break has none), so not every kick is a kick
      pressed. Asked: the show kicked, the squeeze pressed on it (at least a
      thousand cells a kick, which one fractional disc could
      never reach, since it lays none).
    */
    const perKick = on.cells / Math.max(1, on.kicks);
    // The look and the setting it measured, and a plate that stepped: an
    // unknown look falls back to a random one, and a stalled plate presses
    // nothing while the kicks, counted a frame, go on.
    check('on Bass Drop at Beat Squeeze 0.8, then at 0, the plate stepping throughout',
      on.squeeze === 0.8 && off.squeeze === 0 && on.steps >= STEPS_ASKED && off.steps >= STEPS_ASKED,
      `Beat Squeeze ${on.squeeze} then ${off.squeeze}; ${on.steps} and ${off.steps} steps in ${on.seconds.toFixed(1)} and ${off.seconds.toFixed(1)} s`);
    // Which seconds lost the steps, when they are short: the climb, a stall, or the squeeze's own cost.
    if (on.steps < STEPS_ASKED || off.steps < STEPS_ASKED) showTimeline();
    /*
      At the tapped 150 bpm the clock beats every 400 ms, and still does
      after both windows: tapped, the tempo stays until it is cleared. (Its
      confidence is not asked: driven it is set to 1 each frame and then
      loses 0.02 on any frame 3 s past the last onset heard, so it reads
      0.98 as often as 1 while the tap is driving perfectly well.)

      Asked as two claims, each on one stopwatch (PLAN 0-tap). It used to be
      one: the clock's period within 2 ms of the harness's mean tap interval.
      But the harness stamps a tap in the page just before it calls
      `chromaglassAction('tap-tempo')`, and the app stamps it again inside
      `tapTempo`, so a pause between the two (a collection, the first call
      into `runAction` on a busy runner) lands in one mean and not the
      other. Both Mac reds read the clock short of the harness: 396.6
      against 401.4 ms (#195's deploy) and 401.7 against 404.1 (#216's show
      shard), a first stamp 14.4 and 7.2 ms late spread over three gaps,
      while the clock, as the code reads, is on the app's own period every
      frame: the feature worked and the check measured the dispatch.

      First, the feature: the clock runs on the tempo source's own period.
      `setExternal` copies it every frame with the same clamp, so the two
      agree exactly; 0.5 ms leaves room only for a heard onset nudging the
      period between a frame and this read. A tap that never reached the
      source (no tempo) or a clock that ignores it (the ear's 492 ms, or 0)
      is red here.
    */
    const sourcePeriod = tempo && tempo.source === 'tap' && tempo.period > 0 ? tempo.period : 0;
    check('the tapped beat drives the show\'s clock, the band playing under it',
      sourcePeriod > 0 && Math.abs(clock.period - sourcePeriod) <= 0.5 && Math.abs(sourcePeriod - 60000 / 122) > 15,
      `a beat every ${clock.period.toFixed(1)} ms, the tapped tempo ${sourcePeriod ? sourcePeriod.toFixed(1) + ' ms' : 'not set'} (the band plays 122, 492 ms)`);
    /*
      Second, that the taps the app counted are the harness's taps, across
      the two stopwatches, so here the dispatch is allowed for. 30 ms is
      six times the worst gap between the two means seen (4.8 ms), and a
      tap dropped or counted twice moves a mean of three 400 ms gaps by
      100 ms or more (one dropped leaves 400 and 800, a mean of 600; one
      counted twice 30 ms late adds a fourth gap, a mean of 300).
    */
    check('and the tapped tempo is the one the harness tapped',
      sourcePeriod > 0 && Math.abs(sourcePeriod - tapped) < 30,
      `the app's ${sourcePeriod ? sourcePeriod.toFixed(1) : '-'} ms against the harness's ${tapped.toFixed(1)} ms (${(60000 / tapped).toFixed(1)} bpm), over four taps`);
    /*
      And kicks on it, as many as the window has beats (three quarters of
      them, for a frame late enough to carry the clock past a beat). Asked
      as a count and not as "some": the ear alone heard 6 in 12 s on one
      run, so ">= 5" would pass on a clock that took the tapped period and
      never fired, which beatClock.ts's setExternal records happening once
      (locked to 128 bpm, nothing fired in twelve seconds). Only a floor:
      band onsets heard off the tapped grid are kicks too, on top.
    */
    const beats = (w) => w.seconds * 1000 / tapped;
    /*
      And every one of those kicks reaches the plate (PLAN 30a-3). The clock
      decides a kick once a frame, and the plate takes it on its next solver
      step (lib/plateKick.ts, asked in src/engine/frame/step.ts). Until then a
      kick on a frame that took no step was dropped: the runner drew about 25
      frames a second under the squeeze and stepped 19, and 16 of 41 kicks
      pressed in the window at 0.8 (deploy of a9dd9f2). So each kick decided
      in the window is taken or let go, give or take the one owed across each
      edge of it, and no more are let go than the plate stalled: a gap between
      frames that stepped longer than a kick's wait (KICK_OWED_MS), counted by
      the same hold as it passes the line. A kick let go for want of a step
      lies in such a gap by construction, so one let go with no stall is a
      hold dropping kicks again. Not a count of stalls guessed beforehand: the
      first Metal run let 2 of 40 go at 0.8 (#546), each in a runner stall.
    */
    const reached = (w) => Math.abs(w.taken + w.lost - w.kicks) <= 2 && w.lost <= w.stalls;
    check('and every kick reaches the plate on its next step, or is let go only in a stall',
      reached(on) && reached(off),
      `at 0.8: ${on.taken} taken and ${on.lost} let go of ${on.kicks}, ${on.stalls} stalls; at 0: ${off.taken} and ${off.lost} of ${off.kicks}, ${off.stalls} stalls`);
    check('and the show kicks on it', on.kicks >= 0.75 * beats(on) && off.kicks >= 0.75 * beats(off),
      `${on.kicks} and ${off.kicks} kicks in ${on.seconds.toFixed(0)} and ${off.seconds.toFixed(0)} s, of ${beats(on).toFixed(0)} and ${beats(off).toFixed(0)} tapped beats`);
    /*
      And pressed as deep as a kick at this look's squeeze: each disc
      kickDepth(0.8, the bass /70 capped at 1, the accent 1 at Accent 0),
      0.005 × s × (0.6 + 0.4 × the bass) with s = 0.8 × (0.38 + 0.62 × 0.8)
      since PLAN 27b, so the softest kick presses 0.0021 at the middle. On a thin gap a disc is a bowl
      (3 × depth × (1 − r²/R²)², squishDisc), whose mean over its own cells
      is the depth itself, and the three nested discs count each cell once
      a disc, so the mean depth a cell is at least half the softest kick's:
      a kick pressing at a tenth of its depth fails. A cell counted at a
      depth of nothing would not count as pressed at all (only cells that
      close the gap are counted).
    */
    const meanDepth = on.depth / Math.max(1, on.cells);
    check('and Beat Squeeze presses the lead plate on them', on.cells > 0 && perKick > 1000 && meanDepth >= 0.5 * kickDepth(0.8, 0, 1),
      `${on.cells} cells laid by kicks, ${perKick.toFixed(0)} a kick, ${meanDepth.toFixed(5)} deep a cell`);
    check('while at 0 the kicks go on and press nothing', off.kicks >= 0.75 * beats(off) && off.cells === 0, `${off.kicks} kicks, ${off.cells} cells`);
    /*
      And every kick lets go (lib/squish.ts KickRelease): pressed and never
      released, the lead plate's middle goes to the floor a few seconds into
      a song on every look whose glass comes back slowly, which is nearly all
      of them. A third of a second at the plate's step rate is a handful of
      release steps a kick, so the release laid at least three steps for each
      kick the plate pressed, is not piling up kicks it owes, and at 0, with
      nothing pressed, lays nothing.

      Not piling up: a kick is owed for KICK_HOLD + KICK_RELEASE (0.483 s) of
      *plate* time, which is the wall's only when the plate steps at the rate
      its dt says. Below it (the Mac shard stepped 20 times a second), a kick
      is owed for longer on the wall, and the kicks come as fast as the clock
      and the ear make them. So as many as land in one kick's owed time on
      the wall, at the rate they came in the window, and three more. A fixed
      4 was not that (check-skeptic): at 20 steps a second against a dt of
      1/60, a kick is owed 1.45 s, three or four clock kicks and the ear's.
    */
    const plateRate = (on.steps / on.seconds) * on.total.dt;          // plate seconds a wall second
    const owedWall = 0.483 / Math.max(0.05, plateRate);
    const owedMax = Math.ceil(owedWall * on.kicks / on.seconds) + 3;
    check('and lets each kick go again, the glass given back after it', on.pressedKicks >= 1 && on.released >= 3 * on.pressedKicks && on.owed <= owedMax,
      `${on.released} release steps for ${on.pressedKicks} kicks pressed (${on.kicks} kicks); ${on.owed} still owed at the end, of ${owedMax} (a kick owed ${owedWall.toFixed(2)} s: ${(on.steps / on.seconds).toFixed(0)} steps a second at dt 1/${(1 / on.total.dt).toFixed(0)}, step rate ${on.total.stepRate})`);
    /*
      Given back where it was taken, and as much: the release lays the kick's
      own discs with its sign turned, so over the whole run, once nothing is
      owed, the gap it gave back is the depth the kicks pressed, cell for
      cell. The app's glue (the radii at GRID_SCALE handed to the release)
      is asked here and nowhere else: discs of the wrong size would give back
      a different sum.
    */
    /*
      The glass (a thin gap, PLAN 38w-28) lays its own dent step by step:
      on a thin gap every one of Bass Drop's kicks is the glass and none the
      old discs (a plate sent back to the discs pumps the oil out to the rim,
      38w-35), and once it is up again it opened what it closed less the
      share the gap's spring gave back on its own (which the glass pressed
      again each step): opened, and at most what it closed, to 1%: a dent the spring gives nothing back of
      opens exactly what it closed, and the two sums, added in another order, tie at 1684.883 with the
      last bit either way. On the old plate it is the discs, given back as
      much as they pressed, cell for cell.
    */
    const t = off.total;
    const discsBack = t.discKicks > 0 && t.glassKicks === 0 && Math.abs(t.given - t.depth) <= 0.01 * t.depth;
    const glassBack = t.glassKicks > 0 && t.discKicks === 0 && !t.glassDown && t.glassOpened > 0 && t.glassOpened <= 1.01 * t.glassClosed;
    check('every kick\'s gap given back, the glass\'s on a thin gap and the discs\' on the old plate', t.owed === 0 && t.depth > 0 && (t.thin ? glassBack : discsBack),
      `${t.thin ? 'thin gap' : 'old plate'}; discs: ${t.discKicks} kicks, ${t.given.toFixed(3)} given back against ${t.depth.toFixed(3)} pressed; glass: ${t.glassKicks} kicks, ${t.glassOpened.toFixed(3)} opened against ${t.glassClosed.toFixed(3)} closed${t.glassDown ? ', still down' : ''}`);
    check('with nothing pressed, nothing is given back', off.released === 0 && off.owed === 0, `${off.released} release steps, ${off.owed} owed`);
  }
} finally {
  await browser.close();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
