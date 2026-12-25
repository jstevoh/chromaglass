/**
 * The shape of the quality ladder, and what a step down it actually buys.
 *
 * The governor has no cost model. It walks a list of rungs — a solver grid
 * and a share of the display's pixels — one step at a time, down when frames
 * are slow and up when they are fast. **The order of that list is its whole
 * model**, so a rung that costs the same as the one above it is a rung the
 * governor will spend a step-down and a settling period discovering, in the
 * middle of a show that is already struggling.
 *
 *   npm run rungs
 *
 * Two things went wrong here and neither was visible from inside the app.
 *
 * The **pixel rungs were inert**. A rung's `dpr` is its share of the
 * display's pixels, and the renderer's own canvas sizing read the display's
 * ratio instead — so a step from 512² at 2x to 512² at 1x wrote a new number
 * into the readout and left the canvas at full resolution. `npm run ladder`
 * found it: the canvas was 2560×1600 on all five rungs of a five-rung
 * ladder. The governor gave up quality, believed it had bought headroom,
 * found none, and went looking for the next thing to give up.
 *
 * And on a display with one pixel per pixel — a projector, most external
 * monitors — `{512, dpr}` and `{512, 1}` are **the same rung written twice**.
 *
 * A third was read in the code rather than found by a run (PLAN.md §14c):
 * with a projector attached, **the wall's pixels came from the laptop's
 * ratio**, so a Retina laptop drew a 1080p wall at 960×540 and a 1x laptop
 * drew a 4K wall at full size on every rung. A stage has its own ladder now,
 * checked below, and the laptop's ladder with no stage is held to a fixture
 * of what it was.
 *
 * Both are arithmetic, so both can be checked here rather than by watching a
 * projector and wondering. `npm run ladder` is the other half: what each
 * rung costs on a real GPU.
 */

import { qualityLadder, canvasPixelsFor, wallPixelsFor, effectiveLadderTier, isProLicenseUnlocked } from '../src/lib/platform';
import { getEffectiveTier } from '../src/lib/tierGates';
import { LEARNABLE_SETTINGS, curveOf, settingKeyOf, valueAt, travelOf, handValueAt } from '../src/lib/midi';
import { readSetting } from '../src/lib/readout';
import { QualityGovernor, STEP_RATES } from '../src/lib/governor';
import { DrawGate } from '../src/lib/drawGate';
import { owedLines } from './rungs-owed.mjs';
import { linesPace } from './rungs-pace.mjs';
import { linesRates } from './rungs-rates.mjs';
import { linesSleep } from './rungs-sleep.mjs';

const checks = [];
const check = (what, ok, detail = '') => checks.push([what, ok, detail]);

const WINDOW = { width: 1280, height: 800 };
const STAGE = { width: 1920, height: 1080 };
const CAP = 8192;

// ── The ladder's shape ───────────────────────────────────────────────
//
// `qualityLadder` reads `window.devicePixelRatio` through `devicePixels()`,
// so a stand-in window is enough to ask it for the ladder a given display
// would be given. `stage` is a projector's own pixels, as the wall window
// announces them, or null for the laptop alone.
const ladderAt = (tier, gpu, devicePx, stage = null, gridCap = Number.POSITIVE_INFINITY) => {
  globalThis.window = {
    devicePixelRatio: devicePx,
    location: { search: '', hostname: 'localhost' },
    innerWidth: WINDOW.width,
    innerHeight: WINDOW.height,
  };
  return qualityLadder(tier, gpu, stage, gridCap);
};

for (const devicePx of [1, 1.5, 2, 3]) {
  for (const tier of ['hosted', 'local']) {
    const { rungs, start } = ladderAt(tier, 'strong', devicePx);
    const keys = rungs.map((r) => `${r.grid}:${r.dpr.toFixed(3)}`);
    check(`${tier} at ${devicePx}x: no rung is another rung written twice`,
      new Set(keys).size === keys.length, keys.join('  '));
    check(`${tier} at ${devicePx}x: it starts on a rung it has`,
      start >= 0 && start < rungs.length, `start ${start} of ${rungs.length}`);
    // Down the ladder is down: never a finer grid or more pixels than the
    // rung above, or a step down would be a step up in cost.
    let ordered = true;
    for (let i = 1; i < rungs.length; i++) {
      const a = rungs[i - 1], b = rungs[i];
      if (b.grid > a.grid || b.dpr > a.dpr) ordered = false;
    }
    check(`${tier} at ${devicePx}x: every step down gives something up`, ordered,
      rungs.map((r) => `${r.grid}@${r.dpr.toFixed(2)}`).join(' → '));
  }
}

{
  const { rungs } = ladderAt('local', 'strong', 1);
  console.log(`\n  a 1x display's local ladder: ${rungs.map((r) => `${r.grid}²@${r.dpr.toFixed(2)}`).join('  ')}`);
  const two = ladderAt('local', 'strong', 2).rungs;
  console.log(`  a 2x display's local ladder: ${two.map((r) => `${r.grid}²@${r.dpr.toFixed(2)}`).join('  ')}\n`);
  /*
    Counting rungs was the old way of saying this and it stopped being true
    the moment a 1x display gained a grid rung of its own (1024², H3): both
    ladders are five long now, and the check passed on an arithmetic
    coincidence rather than on the property it describes.

    The property is about *what a step gives up*. A rung that differs from
    the one above it only in pixels can only exist where there are pixels to
    give up, so a 1x ladder must have none and a 2x ladder must have some.
  */
  const pixelOnly = (rs) => rs.filter((r, i) => i > 0 && rs[i - 1].grid === r.grid).length;
  check('a step that gives up only pixels exists only where there are pixels to give up',
    pixelOnly(rungs) === 0 && pixelOnly(two) > 0,
    `1x has ${pixelOnly(rungs)} such steps, 2x has ${pixelOnly(two)}`);

  /*
    And 1024² is offered where it was measured to hold and nowhere else.
    `npm run ladder --device-pixels 2` puts it at 44.7 ms and 22 fps against
    the 30 the gate asks for, where one device pixel gives 30.8 ms and 32.
    The step costs the same either way — it is the grid, not the pixels —
    and what breaks it is shading four times the canvas.
  */
  check('1024² is offered at one device pixel and not at two',
    rungs.some((r) => r.grid === 1024) && !two.some((r) => r.grid === 1024),
    `1x: ${rungs.map((r) => r.grid).join(',')}  ·  2x: ${two.map((r) => r.grid).join(',')}`);
}

// ── With no wall, the laptop's ladder is the one it always had ───────
//
// PLAN.md §14c changed what the ladder is when a projector is attached, and
// the operating rules say a change keeps today's look wherever it was not
// asked to change anything. Without a stage that is everywhere: the laptop's
// own screen, the phone (which never has a stage; see §14c in PLAN.md), a
// Chromecast or a network display running its own show.
//
// So this is a fixture, not a formula. Every line was printed by the ladder
// as it stood before §14c (main at 33ad11c, #191), for each tier and each ratio a
// real screen has (1.25 and 1.5 are Windows scaling, 2.625 an Android
// phone), and a ladder that differs from it by one rung or one start is a
// changed show on a machine nobody attached a projector to. Written out
// rather than recomputed, because a check that rebuilt the ladder the way
// the code does would agree with the code whatever the code did.
{
  const TODAY = `
    hosted 1x: 512@1 384@1 256@1 | weak 2, mid 1, strong 0
    hosted 1.25x: 512@1.25 512@1 384@1 256@1 | weak 3, mid 2, strong 1
    hosted 1.5x: 512@1.5 512@1 384@1 256@1 | weak 3, mid 2, strong 1
    hosted 2x: 512@1.5 512@1 384@1 256@1 | weak 3, mid 2, strong 1
    hosted 2.625x: 512@1.5 512@1 384@1 256@1 | weak 3, mid 2, strong 1
    hosted 3x: 512@1.5 512@1 384@1 256@1 | weak 3, mid 2, strong 1
    local 1x: 1024@1 768@1 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    local 1.25x: 768@1.25 512@1.25 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    local 1.5x: 768@1.5 512@1.5 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    local 2x: 768@2 512@2 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    local 2.625x: 768@2.625 512@2.625 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    local 3x: 768@3 512@3 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    native 1x: 1024@1 768@1 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    native 1.25x: 768@1.25 512@1.25 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    native 1.5x: 768@1.5 512@1.5 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    native 2x: 768@2 512@2 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    native 2.625x: 768@2.625 512@2.625 512@1 384@1 256@1 | weak 4, mid 3, strong 2
    native 3x: 768@3 512@3 512@1 384@1 256@1 | weak 4, mid 3, strong 2
  `.trim().split('\n').map((l) => l.trim());
  const differ = [];
  for (const want of TODAY) {
    const [, tier, px] = /^(\w+) ([\d.]+)x:/.exec(want);
    const starts = [];
    // Every class's rungs, not only the last one's: the fixture's one line
    // of rungs is a claim that all three classes share it.
    const rungSets = new Set();
    for (const gpu of ['weak', 'mid', 'strong']) {
      const l = ladderAt(tier, gpu, Number(px));
      rungSets.add(l.rungs.map((r) => `${r.grid}@${+r.dpr.toFixed(3)}`).join(' '));
      starts.push(`${gpu} ${l.start}`);
    }
    const got = `${tier} ${px}x: ${[...rungSets].join(' / ')} | ${starts.join(', ')}`;
    if (got !== want) differ.push(`${got}  (was ${want.split(': ')[1]})`);
    // A software adapter gets one rung everywhere, stage or none.
    const soft = ladderAt(tier, 'software', Number(px));
    if (soft.rungs.length !== 1 || soft.rungs[0].grid !== 256 || soft.rungs[0].dpr !== 1 || soft.start !== 0) {
      differ.push(`${tier} ${px}x software: ${soft.rungs.map((r) => `${r.grid}@${r.dpr}`).join(' ')} from ${soft.start}`);
    }
  }
  check('with no stage, every tier at every ratio has the ladder and the start it had before §14c',
    differ.length === 0, differ.length ? differ.slice(0, 3).join('  ·  ') : `${TODAY.length} ladders, 3 GPU classes each, unchanged`);
}

// ── What a rung does to the canvas ───────────────────────────────────
//
// The half that was inert. These are the numbers the renderer now uses, so
// a regression here is a regression there.
{
  const full = canvasPixelsFor(2, null, CAP, WINDOW);
  const half = canvasPixelsFor(1, null, CAP, WINDOW);
  check('halving a rung\'s pixels halves the canvas',
    half.width === full.width / 2 && half.height === full.height / 2,
    `${full.width}x${full.height} → ${half.width}x${half.height}`);
  check('and quarters the pixels it has to shade',
    (half.width * half.height) * 4 === full.width * full.height,
    `${(full.width * full.height / 1e6).toFixed(2)} Mpx → ${(half.width * half.height / 1e6).toFixed(2)}`);
}

{
  // With a projector mirroring, the stage's pixels are the target and the
  // rung is a fraction of them — the window's own size does not come into it.
  const full = canvasPixelsFor(2, STAGE, CAP, WINDOW);
  check('a mirrored stage renders at the stage, not the window',
    full.width === STAGE.width && full.height === STAGE.height, `${full.width}x${full.height}`);
  /*
    And the fraction is the stage's own, whatever laptop is driving it.

    This used to read "and the rung is still a fraction of it", and assert
    that a rung of `dpr: 1` on a laptop of ratio 2 drew the stage at half:
    960 of 1920. That was the old behaviour written down, not a property,
    and it was the behaviour PLAN.md §14c is about: a rung's pixels with a
    stage were `dpr / devicePx` of the stage, so a Retina laptop opened a
    1080p projector at 960×540, because its own screen has two pixels per
    point and the projector does not. The feature changed, so the claim
    does. A stage's rungs are now shares of the stage (1, 0.75, 0.5 of it,
    `stageLadder` in lib/platform.ts), and `canvasPixelsFor` no longer takes
    the laptop's ratio at all, so what is asserted is what a share draws:
    all of the stage at 1, half its width and height at 0.5. That the
    ladder a stage is given does not depend on the laptop either is checked
    below, under §14c.
  */
  const whole = canvasPixelsFor(1, STAGE, CAP, WINDOW);
  const half = canvasPixelsFor(0.5, STAGE, CAP, WINDOW);
  check('with a stage, a rung is its share of the stage: all of it at 1, half its width at 0.5',
    whole.width === STAGE.width && whole.height === STAGE.height && half.width === STAGE.width / 2 && half.height === STAGE.height / 2,
    `${whole.width}x${whole.height} at 1, ${half.width}x${half.height} at 0.5`);
}

{
  // A rung asking for more pixels than the display has cannot have them:
  // `frac` is capped at 1, so the canvas never exceeds the stage.
  const over = canvasPixelsFor(3, STAGE, CAP, WINDOW);
  check('a rung cannot ask for more pixels than the display has',
    over.width === STAGE.width, `${over.width} of ${STAGE.width}`);
  const capped = canvasPixelsFor(1, { width: 20000, height: 20000 }, CAP, WINDOW);
  check('and never more than the GPU can allocate', capped.width === CAP, `${capped.width}`);
}

{
  /*
    The wall's own pixels hold still while the rung moves the canvas
    (PLAN 13.3-8). NDI Out sized its frames from the canvas, so a receiver
    saw the source change resolution each time the governor stepped: 768x576
    from a 1024x768 window on GitHub's Mac VM. What copies the wall out now
    sends `wallPixelsFor`, and this says that number is the top rung's canvas,
    the same for every rung, and the shape of every rung's canvas (to the
    pixel the rounding allows), so drawing a lower rung up into it neither
    crops nor stretches. With a stage, the wall is the stage on every laptop.
  */
  const { rungs } = ladderAt('local', 'strong', 2);
  const wall = wallPixelsFor(null, CAP, WINDOW, 2);
  const top = canvasPixelsFor(Math.max(...rungs.map((r) => r.dpr)), null, CAP, WINDOW);
  const shapes = rungs.map((r) => canvasPixelsFor(r.dpr, null, CAP, WINDOW));
  const sameShape = shapes.every((px) => Math.abs(px.width * wall.height / wall.width - px.height) <= 1);
  const lowest = shapes.reduce((a, b) => (b.width < a.width ? b : a));
  check('the wall\'s pixels are the top rung\'s canvas, and every rung draws its shape',
    wall.width === top.width && wall.height === top.height && sameShape && lowest.width < wall.width,
    `wall ${wall.width}x${wall.height}, top rung ${top.width}x${top.height}, rungs ${shapes.map((p) => `${p.width}x${p.height}`).join(', ')}`);
  const staged = [1, 2, 3].map((ratio) => wallPixelsFor(STAGE, CAP, WINDOW, ratio));
  const wide = wallPixelsFor(null, 4096, { width: 2560, height: 1440 }, 2);
  check('a wall past the texture cap keeps its shape (both sides scaled together)',
    wide.width === 4096 && wide.height === 2304, `2560x1440 at 2x under a 4096 cap: ${wide.width}x${wide.height}`);
  check('with a stage, the wall is the stage whatever the laptop\'s ratio',
    staged.every((p) => p.width === STAGE.width && p.height === STAGE.height),
    staged.map((p) => `${p.width}x${p.height}`).join(', '));
}

{
  // Every rung of a 2x local ladder, as canvas pixels: the numbers the
  // governor is actually trading quality for.
  const { rungs } = ladderAt('local', 'strong', 2);
  console.log(`  ${'rung'.padEnd(6)}${'grid'.padEnd(8)}${'dpr'.padStart(5)}${'canvas'.padStart(13)}${'Mpx'.padStart(8)}`);
  let last = null;
  let allDiffer = true;
  for (const [i, r] of rungs.entries()) {
    const px = canvasPixelsFor(r.dpr, null, CAP, WINDOW);
    const mpx = px.width * px.height / 1e6;
    console.log(`  ${String(i).padEnd(6)}${`${r.grid}²`.padEnd(8)}${r.dpr.toFixed(2).padStart(5)}${`${px.width}x${px.height}`.padStart(13)}${mpx.toFixed(2).padStart(8)}`);
    const key = `${r.grid}:${px.width}x${px.height}`;
    if (key === last) allDiffer = false;
    last = key;
  }
  console.log('');
  check('and no two rungs in a row are the same grid at the same pixels', allDiffer);
}

// ── A projector's pixels are the projector's (PLAN.md §14c) ──────────
//
// Read in the code, not reported: the ladder was built from the laptop's
// pixel ratio, and with a stage attached each rung drew `dpr / devicePx` of
// the stage. Two machines get that wrong in opposite directions, and these
// are the two cases the plan names.
//
// A Retina laptop on a 1080p projector opened the show on the ladder's
// `dpr: 1` rung, which on a 2x laptop is half of everything: 960×540 on a
// 1920×1080 wall, stretched by the mirror. And the 1024² rung, written for
// projectors, was gated on the laptop having one pixel per pixel, so the
// laptops that run most shows here never saw it.
//
// A 1x laptop on a 4K projector had the opposite problem: `dpr / devicePx`
// is 1 on every rung, so every rung drew all 3840×2160 and the governor had
// only the grid to give up, while what costs on a 4K wall is shading its
// pixels.
//
// Both are arithmetic on the ladder and the canvas size, so both are
// checked here, through the same two functions the show calls.
{
  const P1080 = { width: 1920, height: 1080 };
  const K4 = { width: 3840, height: 2160 };
  const at = (r, stage) => canvasPixelsFor(r.dpr, stage, CAP, WINDOW);
  const mpx = (p) => p.width * p.height / 1e6;
  const shown = (p) => `${p.width}x${p.height}`;

  // A Retina laptop (2x) and a Windows laptop at 150 %, every GPU class
  // that gets a ladder, on the hosted page and run locally: the first
  // frame on the wall has the wall's own pixels.
  const opened = [];
  let allWhole = true;
  for (const devicePx of [1.5, 2]) {
    for (const tier of ['hosted', 'local']) {
      for (const gpu of ['weak', 'mid', 'strong']) {
        const { rungs, start } = ladderAt(tier, gpu, devicePx, P1080);
        const px = at(rungs[start], P1080);
        if (px.width !== P1080.width || px.height !== P1080.height) allWhole = false;
        if (gpu === 'strong') opened.push(`${devicePx}x ${tier}: ${rungs[start].grid}² at ${shown(px)}`);
      }
    }
  }
  check('a Retina laptop with a 1080p stage starts at the stage\'s own pixels', allWhole, opened.join('  ·  '));

  {
    const { rungs } = ladderAt('local', 'strong', 2, P1080);
    const top = rungs.find((r) => r.grid === 1024);
    check('and offers 1024², the rung written for projectors',
      !!top && shown(at(top, P1080)) === shown(P1080),
      top ? `1024² at ${shown(at(top, P1080))}` : `grids offered: ${rungs.map((r) => r.grid).join(',')}`);
  }

  {
    const { rungs } = ladderAt('local', 'strong', 1, K4);
    const top = at(rungs[0], K4);
    const bottom = at(rungs[rungs.length - 1], K4);
    check('a 1x laptop with a 4K stage has a bottom rung with fewer pixels than its top',
      mpx(bottom) < mpx(top),
      `top ${rungs[0].grid}² at ${shown(top)} (${mpx(top).toFixed(2)} Mpx), bottom ${rungs[rungs.length - 1].grid}² at ${shown(bottom)} (${mpx(bottom).toFixed(2)} Mpx)`);
    /*
      And 1024² is offered by the stage's pixels, not by a ratio.

      The rung's gate was measured as a pixel count: 1024² held 32 fps at
      1280×800 (1.0 Mpx) and fell to 22 at 2560×1600 (4.1 Mpx), with the
      solver's step the same 25 ms both times. A 4K projector has one pixel
      per pixel and 8.3 Mpx, twice the count that was measured to fail, so
      offering it there would be offering a rung that cannot hold, which
      the governor climbs into, fails, and offers again ninety seconds
      later. Before §14c a 1x laptop offered it on any wall at all.
    */
    check('but not 1024² on a 4K wall, twice the pixels it was measured to fail at',
      !rungs.some((r) => r.grid === 1024), `grids offered: ${rungs.map((r) => r.grid).join(',')}`);
  }

  /*
    Two stage ladders written out, canvas size by canvas size, as the
    no-stage ones are above. The cases around them ask whether (the top has
    more pixels than the bottom, the start is the whole stage), and a ladder
    whose pixel rungs were 1, 0.99 and 0.98 of the stage passed every one of
    them (the check-skeptic). These say where: the pixel rungs are three
    quarters and half of the wall, and the grids below the opening one are
    drawn at half. Written from §14c's design, not printed from the code.
    The 4K wall opens on its three-quarter share (2880×1620, 4.67 Mpx), not
    all 8.3 Mpx: PLAN 14c-4k, whose line in rungs-owed.mjs says why.
  */
  {
    const WANT = {
      '1920x1080': '1024@1920x1080 768@1920x1080 512@1920x1080 512@1440x810 512@960x540 384@960x540 256@960x540 from 2',
      '3840x2160': '768@3840x2160 512@3840x2160 512@2880x1620 512@1920x1080 384@1920x1080 256@1920x1080 from 2',
    };
    const off = [];
    for (const stage of [P1080, K4]) {
      const { rungs, start } = ladderAt('local', 'strong', 2, stage);
      const got = `${rungs.map((r) => `${r.grid}@${shown(at(r, stage))}`).join(' ')} from ${start}`;
      if (got !== WANT[shown(stage)]) off.push(`${shown(stage)}: ${got}`);
    }
    check('a 1080p and a 4K stage get exactly their shares: all, three quarters, half',
      off.length === 0, off.length ? off.join('  ·  ') : `${Object.keys(WANT).join(' and ')}, strong, as written`);
  }

  /*
    And the 1024² gate at its edges: 1920×1200, the largest projector it is
    written for, is offered it, and 2560×1440, 3.7 Mpx (close to the 4.1
    measured to fail), is not. Only 1080p and 4K were asked before, so a gate
    moved to 1920×1080 passed.
  */
  {
    const has = (w, h) => ladderAt('local', 'strong', 2, { width: w, height: h }).rungs.some((r) => r.grid === 1024);
    const wuxga = has(1920, 1200);
    const qhd = has(2560, 1440);
    check('1024² is offered on a 1920x1200 wall and not on a 2560x1440 one',
      wuxga && !qhd, `1920x1200: ${wuxga ? 'offered' : 'not offered'}; 2560x1440: ${qhd ? 'offered' : 'not offered'}`);
  }

  /*
    A wall after the GPU has run out of memory at its opening grid.

    Below the grid a stage's ladder opens on, its rungs are all at half the
    stage. So a governor stepped down from a grid that ran out of memory
    (`failRung`, marking each rung it leaves failed for good) walks the
    pixel rungs first: 512² at 1, 0.75, 0.5, then 384² at 0.5, and a 1080p
    wall is drawn at 960×540 until a reload, when all that ran out was the
    grid (the pre-push review). The laptop's own ladder had 384² at full
    pixels to land on. So the ladder is built under the cap, and has to
    open on the whole stage at the largest grid that fits. `walked` is the
    old way, for the numbers: the uncapped ladder stepped down past the cap.
  */
  {
    const lines = [];
    let whole = true;
    for (const gpu of ['weak', 'mid', 'strong']) {
      const open = ladderAt('local', gpu, 2, P1080);
      const cap = open.rungs[open.start].grid - 1;
      if (cap < 256) continue; // the weak class opens at the bottom grid: nothing below it to fit
      const { rungs, start } = ladderAt('local', gpu, 2, P1080, cap);
      const r = rungs[start];
      const px = at(r, P1080);
      if (r.grid > cap || shown(px) !== shown(P1080) || rungs.some((x) => x.grid > cap)) whole = false;
      const walked = open.rungs.slice(open.start).find((x) => x.grid <= cap);
      lines.push(`${gpu}: out of memory at ${cap + 1}², opens ${r.grid}² at ${shown(px)} (walked down: ${walked.grid}² at ${shown(at(walked, P1080))})`);
    }
    check('a wall that ran out of memory at its grid opens on a smaller grid at the whole stage, not at half of it',
      whole && lines.length === 2, lines.join('  ·  '));
  }

  // Whatever laptop drives it, a wall is the same wall: the ladder a stage
  // gets does not depend on the laptop's own ratio at all.
  for (const stage of [P1080, K4]) {
    const seen = [1, 1.25, 1.5, 2, 3].map((devicePx) => {
      const { rungs, start } = ladderAt('local', 'strong', devicePx, stage);
      return `${rungs.map((r) => shown(at(r, stage))).join(' ')} from ${start}`;
    });
    check(`a ${shown(stage)} stage gets the same canvas sizes from a 1x, 1.25x, 1.5x, 2x or 3x laptop`,
      new Set(seen).size === 1, new Set(seen).size === 1 ? seen[0] : `${new Set(seen).size} different ladders: ${[...new Set(seen)].slice(0, 2).join('  ·  ')}`);
  }

  // The stage ladders keep the ladder's own rules: nothing twice, every
  // step down gives something up and nothing back, in grid or in pixels,
  // and the start is a rung it has.
  for (const stage of [P1080, K4]) {
    for (const tier of ['hosted', 'local']) {
      for (const gpu of ['weak', 'mid', 'strong']) {
        const { rungs, start } = ladderAt(tier, gpu, 2, stage);
        const px = rungs.map((r) => at(r, stage));
        const keys = rungs.map((r, i) => `${r.grid}:${shown(px[i])}`);
        let ordered = true;
        for (let i = 1; i < rungs.length; i++) {
          if (rungs[i].grid > rungs[i - 1].grid || mpx(px[i]) > mpx(px[i - 1])) ordered = false;
        }
        check(`${tier}, ${gpu}, ${shown(stage)} stage: no rung twice, every step down gives something up, starts on a rung`,
          new Set(keys).size === keys.length && ordered && start >= 0 && start < rungs.length,
          `${rungs.map((r, i) => `${r.grid}@${shown(px[i])}`).join(' → ')}, from ${start}`);
      }
    }
  }

  {
    const { rungs, start } = ladderAt('local', 'strong', 2, P1080);
    console.log(`\n  a 2x laptop's local ladder with a 1920x1080 stage (starts on ${start}):`);
    console.log(`  ${'rung'.padEnd(6)}${'grid'.padEnd(8)}${'share'.padStart(6)}${'canvas'.padStart(13)}${'Mpx'.padStart(8)}`);
    for (const [i, r] of rungs.entries()) {
      const px = at(r, P1080);
      console.log(`  ${String(i).padEnd(6)}${`${r.grid}²`.padEnd(8)}${r.dpr.toFixed(2).padStart(6)}${shown(px).padStart(13)}${mpx(px).toFixed(2).padStart(8)}`);
    }
    console.log('');
  }
}

// ── The curved controls reach every surface ──────────────────────────
//
// Speed's travel is cubed because thirty of the thirty-two looks sit in the
// bottom quarter of its range. Three surfaces draw that slider — the settings
// panel, the phone and the desks — and each looks the curve up its own way.
// The desk names a ride `setting:globalSpeed` where the other two use
// `globalSpeed`, so the desk's Speed handle sat against the left stop at a
// value the curve puts a third of the way along, while the other two were
// right. A control that disagrees with itself across two screens reads as two
// different programs.
{
  const curved = LEARNABLE_SETTINGS.filter((x) => (x.curve ?? 1) !== 1);
  check('something is curved at all', curved.length > 0,
    curved.map((x) => `${String(x.key)}^${x.curve}`).join(', ') || 'nothing');
  for (const spec of curved) {
    const key = String(spec.key);
    // Through the same function the sliders use, so this is the mapping and
    // not a copy of it.
    check(`${key}: the desk's own name for it finds the curve`,
      curveOf(settingKeyOf(`setting:${key}`)) === spec.curve, `setting:${key}`);
    check(`${key}: and the panel's plain name finds it too`,
      curveOf(settingKeyOf(key)) === spec.curve, key);
    check(`${key}: a value round-trips through the travel`,
      [spec.min, (spec.min + spec.max) / 2, spec.max].every((v) =>
        Math.abs(valueAt(travelOf(v, spec.min, spec.max, spec.curve), spec.min, spec.max, spec.curve) - v) < 1e-9),
      `${spec.min}..${spec.max}`);
    // The whole point: the middle of the throw is near where the looks live,
    // not near the middle of the range.
    const mid = valueAt(0.5, spec.min, spec.max, spec.curve);
    check(`${key}: half the travel is ${mid.toFixed(4)}, not ${((spec.min + spec.max) / 2).toFixed(4)}`,
      mid < (spec.min + spec.max) / 2);
    // Reported: Speed at 1% sat a fifth of the way along, and the next notch
    // down threw it to the bottom. Swept a thousandth at a time by hand, the
    // knob lands where the hand put it and the chip reads where the knob is.
    let jump = 0, worstAt = 0, misread = '';
    for (let i = 0; i <= 1000; i++) {
      const t = i / 1000;
      const v = handValueAt(t, spec.min, spec.max, spec.curve);
      const lands = travelOf(v, spec.min, spec.max, spec.curve);
      if (Math.abs(lands - t) > jump) { jump = Math.abs(lands - t); worstAt = t; }
      const shown = readSetting(key, v, spec.min, spec.max);
      if (!misread && shown.endsWith('%') && Math.abs(parseInt(shown, 10) - lands * 100) > 0.51) misread = `${shown} with the knob at ${(lands * 100).toFixed(1)}%`;
    }
    check(`${key}: the knob lands where the hand puts it, all the way to the bottom`, jump < 0.01,
      `worst ${(jump * 100).toFixed(1)}% off, at ${(worstAt * 100).toFixed(1)}%`);
    check(`${key}: and its chip reads where the knob is`, !misread, misread || 'every step');
  }
}

// ── What the governor spends, and in what order ──────────────────────
//
// The ladder above is what it can spend; this is the policy. It matters
// because the three things it can give up are not alike: a rung costs
// resolution and a post level costs an effect, both of them visible and both
// of them lasting until the machine gets faster — while halving the step rate
// costs nothing at all, because the liquid covers the same distance in the
// same second taking steps twice as long.
//
// So the order is the whole point, and it is the kind of thing that is easy
// to get backwards and never notice: a governor that drops a rung first still
// produces a smooth plate, just a coarser one than the machine had to settle
// for. None of this needs a GPU — it is a state machine fed frame intervals.
{
  const { rungs } = ladderAt('local', 'strong', 2);
  /**
   * Where a rung sits on the ladder. `g.rung` hands back the array element
   * itself, so this is exact — and it is the only unambiguous way to say
   * which direction a move went. Comparing grids alone calls 512²@2 → 512²@1
   * "no move", and comparing either half alone cannot tell a climb from a
   * drop. A lower index is a better rung.
   */
  const at = (r) => rungs.indexOf(r);
  const seen = (r) => `${r.grid}²@${r.dpr.toFixed(2)}`;

  /** Feed `seconds` of frames at a fixed interval; hand back every move it made. */
  const feed = (g, frameMs, gpuMs, seconds, from) => {
    const dt = frameMs / 1000;
    const moves = [];
    let now = from;
    const until = from + seconds;
    while (now < until) {
      now += dt;
      if (g.sample(dt, 1, now, false, gpuMs)) {
        moves.push({ rung: g.rung, index: at(g.rung), stepRate: g.stepRate, post: g.postLevel });
      }
    }
    return { moves, now };
  };

  /*
    Sixty and below divide a 60 Hz refresh; 120 (46e-4) is two to a 60 Hz
    refresh and one to a 120 Hz one, and is offered only on a plate drawing
    every refresh of a 120 Hz screen. That it is never offered anywhere else,
    60, 90, 144 or 165 Hz, is judged on the replay in rungs-120.mjs ("120
    steps a second only on a 120 Hz screen"); here, the shape.
  */
  check('every step rate is a whole ratio of a 60 Hz refresh: sixty and below divide it, anything above is a whole multiple of it',
    STEP_RATES.every((r) => (r <= 60 ? 60 % r : r % 60) === 0) && STEP_RATES.includes(60), STEP_RATES.join(', ') +
    ' — a rate that does not is uneven in a way the number hides: at 45 on a 60 Hz' +
    ' screen three frames in four advance the liquid and the fourth does not');
  check('and every step down the step ladder is a step down',
    STEP_RATES.every((r, i) => i === 0 || r < STEP_RATES[i - 1]), STEP_RATES.join(' → '));
  check('the floor is 30 — below about 20–25 a plate steps rather than flows',
    Math.min(...STEP_RATES) >= 30, `floor ${Math.min(...STEP_RATES)}`);

  {
    // A machine holding 25 fps with the GPU busy: it cannot sustain sixty
    // steps a second, so it is already dropping them, which is slow motion.
    const g = new QualityGovernor(rungs, 0, 0);
    const from = { index: at(g.rung), rate: g.stepRate };
    const { moves } = feed(g, 40, 35, 12, 0);
    check('a machine that cannot hold the rate gives up the rate first', moves.length > 0 &&
      moves[0].stepRate < from.rate && moves[0].index === from.index,
      moves.length === 0 ? 'it never moved at all'
        : `first move: ${from.rate} → ${moves[0].stepRate} steps/s, still on ${seen(moves[0].rung)}`);
    check('and only then starts giving up the picture',
      moves.length > 1 && moves[1].index > moves[0].index && moves[1].stepRate === moves[0].stepRate,
      moves.slice(0, 3).map((m) => `${seen(m.rung)} ${m.stepRate}/s`).join('  →  '));
    check('the rate never goes below the floor, however long it struggles',
      moves.every((m) => m.stepRate >= Math.min(...STEP_RATES)),
      `lowest ${Math.min(...moves.map((m) => m.stepRate))}`);
  }

  {
    // The same machine, freed: whatever is visible comes back before the
    // thing nobody can see. Going back to sixty spends the headroom and buys
    // no picture, so it waits until the rungs have been bought back.
    const g = new QualityGovernor(rungs, 0, 0);
    const down = feed(g, 40, 35, 12, 0);
    check('it did in fact both slow down and shrink before being let go',
      g.stepRate < 60 && at(g.rung) > 0, `${seen(g.rung)} at ${g.stepRate} steps/s`);

    /*
      Five seconds of fast frames before anything is recorded.

      The slow verdict outlives the feed that produced it: `slowSince` was set
      a second and a half before the fast frames started, and the average is
      still up, so the very first fast sample can fire one more *downward*
      move. Reading that as the first climb is how this check passed while
      asserting nothing — a drop changes the rung and leaves the rate alone
      too. A climb needs eight seconds of fast frames, so nothing in this
      window can be one.
    */
    const quiet = feed(g, 16.0, 3, 5, down.now);
    const sank = at(g.rung);
    const slowed = g.stepRate;
    check('and the settling window holds no climb to mistake for one',
      quiet.moves.every((m) => m.index >= sank), `${quiet.moves.length} move(s), all downward or none`);

    const up = feed(g, 16.0, 3, 200, quiet.now);
    const first = up.moves[0];
    check('coming back, the picture is restored before the step rate',
      first !== undefined && first.index < sank && first.stepRate === slowed,
      first === undefined ? 'it never climbed'
        : `first climb: ${seen(rungs[sank])} → ${seen(first.rung)}, still at ${first.stepRate} steps/s`);
    // Sixty: a governor fed 60 Hz frames is never offered 120 (46e-4).
    check('but the step rate does come back, given long enough',
      g.stepRate === 60, `ended at ${g.stepRate} steps/s on ${seen(g.rung)}`);
  }

  {
    /*
      Hunting (PLAN.md 14j). A machine that holds one rung and not the one
      above it: a fill-bound laptop that draws 26 ms frames on its opening
      rung and 16 ms one below, whatever the step rate. The governor gives
      the rate up, then the rung, and is fast; ninety seconds on it offers the
      rung again, drops frames for a second and a half finding it still too
      slow, and comes back down. With the same ninety seconds every time that
      was 38 rung changes in half an hour, a grid rebuilt both ways and four
      seconds of stutter every minute and a half, for ever. Doubling the wait
      each time the same rung fails again leaves the first retry where it
      was (a load that went away is won back as soon as before) and makes
      the fifth a matter of twenty-four minutes.
    */
    const hunt = (minutes, cooledAt = Infinity, burst = null) => {
      const g = new QualityGovernor(rungs, 1, 0);
      let now = 0;
      const moves = [];
      while (now < minutes * 60) {
        const inBurst = burst !== null && now >= burst && now < burst + 4;
        const ms = inBurst || (g.rungIndex <= 1 && now < cooledAt) ? 26 : 16;
        now += ms / 1000;
        if (g.sample(ms / 1000, 1, now, false, ms - 10)) moves.push({ at: now, index: g.rungIndex });
      }
      return { g, moves };
    };
    const { moves } = hunt(30);
    const climbs = moves.filter((m, i) => i > 0 && m.index < moves[i - 1].index).map((m) => m.at);
    const gaps = climbs.slice(1).map((t, i) => t - climbs[i]);
    check('a rung that keeps failing is offered less and less often: at most 12 rung changes in 30 minutes',
      moves.length <= 12, `${moves.length} changes; climbs at ${climbs.map((t) => t.toFixed(0)).join(', ')} s`);
    check('each retry of it waits about twice the one before',
      gaps.length >= 2 && gaps.slice(1).every((d, i) => d >= 1.8 * gaps[i]), gaps.map((d) => d.toFixed(0)).join(', ') + ' s apart');
    check('and the first retry is as soon as it always was (under two minutes)',
      climbs.length > 0 && climbs[0] < 120, climbs.length ? `${climbs[0].toFixed(0)} s` : 'never retried');
    // The same machine cooling after ten minutes: the rung is still won back, within the longest wait.
    const cooled = hunt(40, 600);
    check('a machine that cooled gets its rung back within the longest wait (24 min)',
      cooled.g.rungIndex <= 1 && cooled.moves.some((m) => m.at > 600 && m.index <= 1 && m.at < 600 + 24 * 60 + 30),
      `on rung ${cooled.g.rungIndex} after 40 minutes; climbs after cooling at ${cooled.moves.filter((m) => m.at > 600 && m.index <= 1).map((m) => m.at.toFixed(0)).join(', ')} s`);
    /*
      And it forgets. The same hunt for half an hour, the machine cooling,
      an hour held on the rung, then one four-second burst (a tab, a held
      tool): the first version of the doubling remembered the half hour and
      waited 24 minutes to climb back (the check-skeptic's model). Ten
      minutes held clears the count, so it is the first retry's wait again.
    */
    const burst = hunt(100, 1800, 5400);
    const back = burst.moves.find((m) => m.at > 5404 && m.index <= 1);
    check('a rung held for an hour and lost to a 4 s burst is back within 150 s',
      back !== undefined && back.at - 5400 <= 150, back ? `back ${(back.at - 5400).toFixed(0)} s after the burst` : 'not back in 100 minutes');
  }

  {
    // `?rung=` holds the whole rung for measuring. It has to hold the rate
    // too, or a measurement of a rung is a measurement of something else.
    const g = new QualityGovernor(rungs, 1, 0, true);
    const before = { at: seen(g.rung), rate: g.stepRate };
    feed(g, 60, 55, 30, 0);
    check('a pinned governor holds the step rate as well as the rung',
      seen(g.rung) === before.at && g.stepRate === before.rate,
      `${before.at} at ${before.rate}/s → ${seen(g.rung)} at ${g.stepRate}/s`);
  }

  {
    /*
      The climb that cost a stutter (PLAN.md 14aa-3). Poster, 1969 on the
      owner's Mac (Metal, main at fd20c71, 3 × 180 s): at thirty steps a
      second on 512² the GPU spent 7.6–8.7 ms a frame, under the 9 ms budget,
      so the governor went back to sixty; there it spent 15.6–16, about one
      frame in five missed a refresh, and every miss was followed by a frame
      of two steps to catch up, the liquid stopping and then jumping. The
      average frame sat at 22 ms, either side of the line, so it held there
      8.5 to 16.8 s before stepping back: 82 to 192 two-step frames a climb.

      What was measured, replayed: a frame's cost is the drawing (4.0 ms at
      512² and one device pixel, with the pixels) and a step (8.2 ms at 512²
      at thirty, 9.8 at sixty, which is what makes sixty's frames cost
      15.6–16 with their catch-up steps, and 25.1 at 768²); a state whose
      frames cost more than 13 ms misses refreshes, one frame in eight, five
      or three across the runs here (the owner's was about one in five), and
      one past a whole refresh misses half or more. The loop's own step
      accumulator turns the intervals into steps, catch-up rule and all, and
      the frames of two steps are counted. Seeded, three seeds a share.

      What a governor that cannot see a climb's cost does here, and the old
      one did before PLAN.md 14aa-3 (run this against that commit's governor): the opening
      at sixty is held 8 to 17 s or never left, the climb to sixty comes back
      every ninety seconds and to 512² at two pixels in between, 57 to 1105
      two-step frames after the opening across the nine runs.
    */
    const R = 1000 / 60;
    const posterAt = (missAt60) => (rung, rate) => {
      const draw = 4.0 * rung.dpr ** 2;
      const step = rung.grid === 768 ? 25.1 : rung.grid === 512 ? (rate === 60 ? 9.8 : 8.2) : 8.2 * (rung.grid / 512) ** 2;
      const perFrame = draw + step * rate / 60;
      const miss = perFrame <= 13 ? 0 : perFrame < R ? missAt60 : Math.min(1, 0.5 + (perFrame - R) / R);
      return { draw, step, miss };
    };
    /** A seeded stream in [0, 1). */
    const stream = (seed) => { let x = seed >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32; }; };
    const { rungs: ladder, start } = ladderAt('local', 'strong', 2);
    /** Replay `seconds` of a look; `slowFrom`/`slowFor` hold every frame at two refreshes for a while (another tab). */
    const replay = (machine, { seconds = 180, seed = 1, slowFrom = Infinity, slowFor = 0, rungs = ladder, open = start } = {}) => {
      const g = new QualityGovernor(rungs, open, 0);
      const next = stream(seed);
      let t = 0, last = 0, owed = 0, frames = 0, twoAfterOpening = 0;
      const moves = [];
      while (t < seconds * 1000) {
        const state = machine(g.rung, g.stepRate);
        const forced = t >= slowFrom * 1000 && t < (slowFrom + slowFor) * 1000;
        t += forced || next() < state.miss ? 2 * R : R;
        const dt = (t - last) / 1000;
        last = t;
        // LiquidVisualizer's accumulator and its catch-up rule.
        const stepS = 1 / g.stepRate;
        const catchUp = g.frameMs > 40 ? 1 : g.frameMs > 24 ? 2 : 4;
        owed = Math.min(owed + dt, stepS * catchUp + 1e-9);
        const steps = Math.floor(owed / stepS + 1e-9);
        owed -= steps * stepS;
        frames++;
        if (steps >= 2 && t > 10_000) twoAfterOpening++;
        if (g.sample(dt, 1, t / 1000, false, state.draw + state.step * steps, state.step, steps)) {
          moves.push({ at: t / 1000, index: g.rungIndex, stepRate: g.stepRate });
        }
      }
      return { g, frames, twoAfterOpening, moves };
    };
    const runs = [];
    for (const share of [1 / 8, 1 / 5, 1 / 3]) {
      for (const seed of [1, 2, 3]) runs.push({ share, seed, ...replay(posterAt(share), { seed }) });
    }
    const name = (r) => `1 in ${Math.round(1 / r.share)}, seed ${r.seed}`;
    check('Poster replayed: no frame of two steps after the opening, at any share of missed refreshes',
      runs.every((r) => r.twoAfterOpening === 0),
      runs.map((r) => `${name(r)}: ${r.twoAfterOpening}`).join('; '));
    check('it gives sixty up within 6 s of opening (settling, then a second and a half of misses)',
      runs.every((r) => r.moves.length > 0 && r.moves[0].at <= 6 && r.moves[0].stepRate === 30),
      runs.map((r) => (r.moves.length ? `${r.moves[0].at.toFixed(1)} s → ${r.moves[0].stepRate}/s` : 'never')).join(', '));
    /*
      A climb into a state it leaves again within ten seconds is a climb it
      could have known better than to take: what the old governor did every
      ninety seconds, to sixty steps and to 512² at two pixels.
    */
    const undone = (moves) => moves.filter((m, i) => i > 0 && i < moves.length - 1
      && (m.index < moves[i - 1].index || m.stepRate > moves[i - 1].stepRate) && moves[i + 1].at - m.at < 10).length;
    check('and makes no climb it undoes within 10 s, across three minutes',
      runs.every((r) => undone(r.moves) === 0),
      runs.map((r) => `${name(r)}: ${r.moves.map((m) => `${m.at.toFixed(0)}s ${seen(ladder[m.index])} ${m.stepRate}/s`).join(' → ')}`).join('; '));

    /*
      The controls: the prediction must not hold a plate down that has room,
      and the missed-refresh rule must not take sixty from one whose frames
      are on time.

      A light plate, 1.5 ms of drawing at one device pixel and a 2.5 ms step
      at 512²: it opens at sixty and climbs to two pixels, predicted 8.5 ms
      (the drawing four times over, with the pixels), and no further, since
      768² at two pixels is predicted 11.6 (the step 2.25 times over, with
      the cells). The old governor climbed there too, on a frame's cost alone.
      Stopping at two pixels is a trade, and a named one (PLAN.md 14aa-4): the
      old governor climbed on to 768² at two pixels and sixty steps, which
      in this model never misses; at Poster's measured 3.1 times a step for
      the larger grid it would cost about 13.75 ms, over the miss line, so a
      light look tops out a rung lower than it used to rather than risk that.

      Then a tab takes the machine for five seconds (every frame two
      refreshes, the plate's own cost unchanged): it gives the rate up, and
      once the retry's wait is over it has back what it gave or better.
      Better, here: at thirty steps 768² at two pixels is predicted 8.8 ms,
      and a finer grid for steps nobody sees is the trade the ladder's order
      makes on purpose (the rate comes back only when the picture is whole).
      Also a trade, named in 14aa-4: sixty steps never comes back after that,
      since 768² at two pixels and sixty is predicted at 11.6 ms; the old
      governor had it back at 154 s.

      The replay tests the policy given the governor's cost model, not the
      model: its machine scales the pixels and the smaller grids as the
      governor does, and only 768² and the step at sixty differ. The model
      itself is 14aa-4's to measure.
    */
    const light = (rung) => ({ draw: 1.5 * rung.dpr ** 2, step: 2.5 * (rung.grid / 512) ** 2, miss: 0 });
    const calm = replay(light, { seconds: 60 });
    check('a light plate keeps sixty and climbs to the best rung predicted under budget, no further',
      calm.g.stepRate === 60 && seen(calm.g.rung) === '512²@2.00' && calm.moves.length === 1,
      calm.moves.map((m) => `${m.at.toFixed(0)}s ${seen(ladder[m.index])} ${m.stepRate}/s`).join(' → ') || 'no moves');
    const tab = replay(light, { seconds: 240, slowFrom: 60, slowFor: 5 });
    const gaveUp = tab.moves.find((m) => m.stepRate === 30);
    const before = tab.moves.filter((m) => m.at < 60).at(-1);
    const back = tab.moves.find((m) => gaveUp && before && m.at > gaveUp.at
      && (m.stepRate === 60 ? m.index <= before.index : m.index < before.index));
    check('a busy tab takes sixty away, and within 100 s the plate has back what it gave or better, for good',
      gaveUp !== undefined && back !== undefined && back.at - gaveUp.at <= 100 && undone(tab.moves) === 0
        && tab.g.rungIndex <= back.index,
      tab.moves.map((m) => `${m.at.toFixed(0)}s ${seen(ladder[m.index])} ${m.stepRate}/s`).join(' → ') || 'no moves');
    /*
      A plate over the budget with its frames on time: Classic's frame costs
      on the owner's Mac (5.8 ms of drawing, a 7.1 ms step, read at 256² and
      one pixel, set here on 512² for the replay's opening rung), so sixty
      steps cost 12.9 ms a frame, over the 11 that a climb needs and under a
      refresh. Nothing is being dropped, so nothing is given up. Whether
      Classic itself keeps or regains sixty is the Mac's to say
      (`npm run stutter`).
    */
    const busy = (rung) => ({ draw: 5.8 * rung.dpr ** 2, step: 7.1 * (rung.grid / 512) ** 2, miss: 0 });
    const held = replay(busy, { seconds: 120 });
    check('a plate over the climb budget with every frame on time keeps sixty, and moves nowhere',
      held.moves.length === 0 && held.g.stepRate === 60, `${held.moves.length} moves, at ${held.g.stepRate}/s`);

    /*
      Thirty steps on a 60 Hz screen: the frame with the step is held to the
      budget, not the average (PLAN 53-5b-3; it was a 9 ms budget for the
      average there, 53-5b-2). The 11 ms of a 60 Hz frame is what 53-5b
      measured with every frame stepping; at thirty the frame with the step
      costs the average and half a step more. The Air read it on 12-09 (`npm
      run framecost`, one run a build): with the average held to 11 at
      thirty, Chemical Clock held a 384² that 9 had left, its average 8.4 to
      10.5 ms, its stepping frames done 13.0 ms after submit at p50 and 16.6
      at p90, and missed 50 refreshes in a second before it fell back.
      Replayed here at the Air's grids, opening on 256² (4.2 ms of drawing,
      the Clock's), sixty missing one refresh in four as the Air's does, and
      nothing missed at thirty so that only the price decides.

      The plates the plan names: a 384² step of 12 to 15 ms (5.3 to 6.7 at
      256²), an average of 10.2 to 11.7 ms and stepping frames of 16.2 to
      19.2, past the refresh. Under the average's price 12 to 13.5 ended on
      384² and 14 and 15 tried it at 14.5 s and stayed four seconds (the
      audit on 83c064f6, PLAN 53-5b-3). None may end there, and the one try
      `EXPLORE_UNDER` allows a grid never measured (256²'s own stepping frame
      is 9.5 to 10.9, under or just over 0.9 of 11) lasts no more than the
      settling and a second and a half, once in three minutes. The 7 ms step
      (20 ms stepping) is 53-5b-2's, which never tried it.

      The control is a 2.8 ms step at 256² (6.3 at 384²: 8.7 ms average, 10.5
      stepping), which must climb to 384² and stay, so the line is not "never
      climb at thirty". It was a 4 ms step (13.2 stepping) under 53-5b-2,
      kept there by an 8.7 ms average under 9's leave line: the frame the
      Clock missed 50 refreshes with is that frame (Check changes, 53-5b-3).
    */
    const airGrids = [512, 384, 256].map((grid) => ({ grid, dpr: 1 }));
    const clockAt = (step256) => (rung, rate) => ({ draw: 4.2, step: step256 * (rung.grid / 256) ** 2, miss: rate === 60 ? 0.25 : 0 });
    const airRun = (step256) => replay(clockAt(step256), { seconds: 180, rungs: airGrids, open: 2 });
    const airText = (r) => `ends ${airGrids[r.g.rungIndex].grid}² ${r.g.stepRate}/s; ${r.moves.map((m) => `${m.at.toFixed(1)}s ${airGrids[m.index].grid}² ${m.stepRate}/s`).join(' → ') || 'no moves'}`;
    // Seconds on 384² after the opening, and how many times it was taken.
    const on384 = (r) => {
      let held = 0;
      r.moves.forEach((m, i) => { if (airGrids[m.index].grid === 384) held += (r.moves[i + 1]?.at ?? 180) - m.at; });
      return { held, visits: r.moves.filter((m) => airGrids[m.index].grid === 384).length };
    };
    const overRun = airRun(7), fitRun = airRun(2.8);
    check('53-5b-2: at thirty on a 60 Hz screen a 384² whose stepping frame is past the refresh is not kept, one that fits is',
      airGrids[overRun.g.rungIndex].grid === 256 && airGrids[fitRun.g.rungIndex].grid === 384 && fitRun.g.stepRate === 30,
      `7 ms step: ${airText(overRun)} | control, 2.8 ms step (10.5 stepping at 384²): ${airText(fitRun)}`);
    /*
      And a pair that reaches 384² by its price and not by `EXPLORE_UNDER`
      (the check-skeptic: the 2.8 ms control climbs only as a grid never
      measured, and stays because it is under `LEAVE_OVER`, so it held green
      with the stepping frame over-priced by a third). A heavy drawing, 9.3
      ms, puts 256²'s own price at 10 ms or more, past 0.9 of 11, so nothing
      is tried untried: a 0.7 ms step at 256² is 10.9 ms stepping at 384²,
      under 11, and must be taken; 0.9 is 11.3, over, and must never be.
    */
    const heavyAt = (step256) => (rung, rate) => ({ draw: 9.3, step: step256 * (rung.grid / 256) ** 2, miss: rate === 60 ? 0.25 : 0 });
    const heavyRun = (step256) => replay(heavyAt(step256), { seconds: 180, rungs: airGrids, open: 2 });
    const heavyFits = heavyRun(0.7), heavyOver = heavyRun(0.9);
    check('53-5b-3: by its price alone, a 384² whose stepping frame is 10.9 ms is taken at thirty and one at 11.3 never is',
      airGrids[heavyFits.g.rungIndex].grid === 384 && on384(heavyOver).visits === 0,
      `0.7 ms step: ${airText(heavyFits)} | 0.9 ms step: ${airText(heavyOver)}`);
    const planned = [12, 13, 13.5, 14, 15].map((step384) => ({ step384, ...airRun(step384 / 2.25) }));
    check('53-5b-3: a 30-step plate whose 384² step is 12 to 15 ms (stepping frames 16 to 19 ms, averages 10 to 12) never ends on 384², and tries it at most once in three minutes, for at most 4 s',
      planned.every((r) => airGrids[r.g.rungIndex].grid === 256 && on384(r).visits <= 1 && on384(r).held < 4.5),
      planned.map((r) => `${r.step384} ms: ${airText(r)}, ${on384(r).held.toFixed(1)} s on 384²`).join(' | '));

    /*
      Classic on the owner's Air (PLAN 47p-7c-2f): at the floor of thirty, a
      GPU just over its rate drops refreshes the average never sees.

      What was measured (`npm run framecost`, eight runs, 12-06, 384² pinned):
      a 15.2 ms step every other frame and about 10 ms of drawing every frame
      (plate 6.3, surface height 1.9, slosh 1.7), which is 1053 ms of GPU a
      second, the whole GPU 93–97% busy, and Chromium dropping 600 to 1160
      refreshes a minute; the earlier thread's bad runs, 550–700 a minute,
      one refresh in six. A run with nothing else on the machine fits, just:
      the next CPU job tips it back. Replayed here with the GPU's demand a
      second deciding the share (under 950 ms none, up to 1300 one in six or
      one in eight, past it more than half), the step growing with the cells
      and the drawing with the pixels, as the governor scales them. Before this
      fix the average's own line took the rung at one in six after 9, 33 and
      118 s (seeds 1-3), at one in eight never in two minutes, about 400
      dropped refreshes a minute the whole time.

      The control is a plate already at thirty whose GPU cost is under the
      budget, missing the same one refresh in 4.5 from something else (a busy
      tab, a collection): a smaller grid buys none of those back, and the
      rule must not take one.
    */
    const airAt = (share) => (rung, rate) => {
      const draw = 10 * rung.dpr ** 2;
      const step = 15.2 * (rung.grid / 384) ** 2;
      const demand = step * rate + draw * 60;
      return { draw, step, miss: demand <= 950 ? 0 : demand <= 1300 ? share : 0.6 };
    };
    const air = airAt(1 / 6);
    /** Like `replay`, opening on rung `open`, with `extra` missed refreshes from elsewhere on top of the plate's own. */
    const floorRun = (machine, { open, seconds = 120, seed = 1, extra = 0, pinRate = 0 } = {}) => {
      const g = new QualityGovernor(ladder, open, 0);
      const next = stream(seed);
      let t = 0, last = 0, owed = 0, missesAfter = 0, framesAfter = 0;
      const moves = [];
      while (t < seconds * 1000) {
        const state = machine(g.rung, pinRate || g.stepRate);
        const miss = next() < state.miss || next() < extra;
        t += miss ? 2 * R : R;
        const dt = (t - last) / 1000;
        last = t;
        const rate = pinRate || g.stepRate;
        const stepS = 1 / rate;
        const catchUp = g.frameMs > 40 ? 1 : g.frameMs > 24 ? 2 : 4;
        owed = Math.min(owed + dt, stepS * catchUp + 1e-9);
        const steps = Math.floor(owed / stepS + 1e-9);
        owed -= steps * stepS;
        if (t > 20_000) { framesAfter++; if (miss) missesAfter++; }
        if (g.sample(dt, 1, t / 1000, false, state.draw + state.step * steps, state.step, steps)) {
          moves.push({ at: t / 1000, index: g.rungIndex, stepRate: g.stepRate });
        }
      }
      return { g, moves, missPerMin: missesAfter / Math.max(1, (seconds - 20)) * 60, framesAfter };
    };
    const at384 = ladder.findIndex((r) => r.grid === 384 && r.dpr === 1);
    const said = (r) => `seed ${r.seed}: ${r.moves.map((m) => `${m.at.toFixed(1)}s ${seen(ladder[m.index])} ${m.stepRate}/s`).join(' → ') || 'no moves'}, ${r.missPerMin.toFixed(0)} missed/min after 20 s`;
    const airRuns = [1 / 6, 1 / 8].flatMap((share) => [1, 2, 3].map((seed) => ({ seed: `${seed}, 1 in ${Math.round(1 / share)}`, ...floorRun(airAt(share), { open: at384, seed }) })));
    check('47p-7c-2f: Classic on the Air at thirty steps, over its GPU and dropping refreshes under the average\'s line, gives up 384² within 15 s of opening',
      at384 >= 0 && airRuns.every((r) => r.moves.some((m) => m.stepRate === 30 && ladder[m.index].grid < 384 && m.at <= 15)), airRuns.map(said).join('; '));
    check('and then drops no refresh of its own, and climbs back to nothing it cannot hold',
      airRuns.every((r) => r.missPerMin === 0 && ladder[r.g.rungIndex].grid === 256 && undone(r.moves) === 0), airRuns.map(said).join('; '));
    /*
      The controls. Classic over the budget at 384², its own frames on time,
      missing one refresh in twenty from elsewhere for five minutes (the jitter
      run read about seventy a minute on Classic, one in fifty): no rung is
      worth giving for those. And a plate under the budget missing one in
      twelve from elsewhere (a busy tab): a smaller grid buys none of them back.
    */
    const fits = (rung, rate) => ({ ...air(rung, rate), miss: 0 });
    const noisy = [1, 2, 3].map((seed) => ({ seed, ...floorRun(fits, { open: at384, seed, extra: 0.05, seconds: 300 }) }));
    check('the controls: Classic at 384² missing one refresh in twenty from elsewhere keeps its grid for five minutes',
      noisy.every((r) => !r.moves.some((m) => ladder[m.index].grid < 384)), noisy.map(said).join('; '));
    const lightFloor = (rung) => ({ draw: 1.5 * rung.dpr ** 2, step: 2.5 * (rung.grid / 512) ** 2, miss: 0 });
    const tabbed = [1, 2, 3].map((seed) => ({ seed, ...floorRun(lightFloor, { open: at384, seed, extra: 1 / 12, pinRate: 30 }) }));
    check('and a plate under the GPU budget missing one in twelve from elsewhere gives up no rung',
      tabbed.every((r) => !r.moves.some((m) => m.index > at384)), tabbed.map(said).join('; '));
  }

  {
    // ── Ambient TV mode (PLAN.md 23.8 / 14j): cool & quiet ──────────────
    // Caps physics at 30 Hz and holds at or below the opening rung so a MacBook
    // Air or Apple TV running a living-room show for hours stays cool and quiet.
    const g = new QualityGovernor(rungs, 2, 0);
    g.setAmbient(true);
    const rateInAmbient = g.stepRate;
    const rungBefore = g.rungIndex;
    feed(g, 8.33, 2, 120, 0);
    const rungAfterFast = g.rungIndex;
    const rateAfterFast = g.stepRate;
    g.setAmbient(false);
    const rateRestored = g.stepRate;
    // On a 120 Hz screen (8.333 ms/frame), DrawGate in ambient mode halves the draws to 60/s.
    const gate = new DrawGate();
    const normalGate = new DrawGate();
    gate.ambient = true;
    let ambientDraws = 0, normalDraws = 0;
    for (let i = 1; i <= 120; i++) {
      const t = i * (1000 / 120);
      if (gate.offer('frame', t)) ambientDraws++;
      if (normalGate.offer('frame', t)) normalDraws++;
    }
    // The opening rung is a ceiling for ambient mode, not only a floor on how
    // far it climbs: a governor that has already climbed above it before the
    // switch is thrown is brought back to it, and stays.
    const c = new QualityGovernor(rungs, 2, 0);
    const climbed = feed(c, 8.33, 2, 300, 0);
    const climbedTo = c.rungIndex;
    c.setAmbient(true);
    const cameBackTo = c.rungIndex;
    feed(c, 8.33, 2, 300, climbed.now);
    const heldAt = c.rungIndex;
    check('ambient TV mode brings a climbed governor back to the opening rung and holds it there',
      climbedTo < 2 && cameBackTo === 2 && heldAt === 2 && c.stepRate === 30,
      `opened on 2, climbed to ${climbedTo} with the switch off, ${cameBackTo} on throwing it, ${heldAt} after 300 s more of fast frames, ${c.stepRate}/s`);
    check('ambient TV mode caps the solver step rate at 30 Hz, holds the opening rung, and caps a 120 Hz display at 60 draws/s',
      rateInAmbient === 30 && rateAfterFast === 30 && rungAfterFast >= 2 && rateRestored === 60 && ambientDraws === 60 && normalDraws === 120,
      `ambient stepRate=${rateInAmbient} → ${rateAfterFast}/s, rung ${rungBefore} → ${rungAfterFast} (start=2), restored=${rateRestored}/s, draws on 120 Hz=${ambientDraws}/s vs ${normalDraws}/s`);
  }
}

// ── Pro unlocks the full local ladder on hosted builds (PLAN.md §23.17) ──
{
  const hostedTier = effectiveLadderTier('hosted', false);
  const proTier = effectiveLadderTier('hosted', true);
  const hostedRetina = ladderAt(hostedTier, 'strong', 2).rungs;
  const proRetina = ladderAt(proTier, 'strong', 2).rungs;
  const pro1x = ladderAt(proTier, 'strong', 1).rungs;
  check(
    'a Pro licence promotes the hosted ladder to the full local GPU/CPU ladder (768² at 2x Retina and 1024² at 1x)',
    hostedTier === 'hosted' &&
      proTier === 'local' &&
      hostedRetina[0].grid === 512 &&
      hostedRetina[0].dpr === 1.5 &&
      proRetina[0].grid === 768 &&
      proRetina[0].dpr === 2 &&
      pro1x[0].grid === 1024,
    `hosted 2x top=${hostedRetina[0].grid}²@${hostedRetina[0].dpr}x, Pro 2x top=${proRetina[0].grid}²@${proRetina[0].dpr}x, Pro 1x top=${pro1x[0].grid}²@${pro1x[0].dpr}x`,
  );
}

// ── Every Pro gate reads the tier the Account pill reads (the owner, 2026-10-25) ──
// The Mac app's pill said PRO while the Simulation card beside it sold him Pro:
// the pill asked getEffectiveTier(), the card and the ladder asked for a
// licence key alone. The page is stood in for by a bare `window` carrying what
// each build has: nothing gated (the Mac app, a local show), a gated site with
// no key, and a gated site whose native bridge holds a Pro licence. In each,
// the gate the panel asks (`isProLicenseUnlocked`), the pill's tier and the
// ladder the governor climbs must say the same thing, and the answers must
// differ between the builds, or this would pass for want of anything to tell
// apart. (The panel's own card is a one-line `!isProLicenseUnlocked()`; a
// browser check of it stalled on the forced step-down not holding on software
// WebGPU, so it is read here, at the function the card calls.)
{
  const saved = globalThis.window;
  const builds = [
    ['nothing gated, no key', {}, 'pro', 'local'],
    ['gated site, no key', { __CHROMAGLASS_NATIVE__: { license: { valid: false, tier: 'free', enforced: true } } }, 'free', 'hosted'],
    ['gated app holding a Pro licence', { __CHROMAGLASS_NATIVE__: { license: { valid: true, tier: 'pro', enforced: true } } }, 'pro', 'local'],
    ['gated app holding a Home licence', { __CHROMAGLASS_NATIVE__: { license: { valid: true, tier: 'home', enforced: true } } }, 'home', 'hosted'],
  ];
  const seen = [];
  for (const [name, bridge, tier, ladder] of builds) {
    globalThis.window = { location: { search: '' }, ...bridge };
    const pill = getEffectiveTier();
    const gate = isProLicenseUnlocked();
    const climbs = effectiveLadderTier('hosted');
    const top = ladderAt(climbs, 'strong', 2).rungs[0];
    seen.push(`${name}: pill=${pill} gate=${gate} ladder=${climbs} ${top.grid}²`);
    check(
      `${name}: the pill reads ${tier}, the Pro gate says ${tier === 'pro'} and the hosted ladder is ${ladder}`,
      pill === tier && gate === (tier === 'pro') && climbs === ladder && top.grid === (ladder === 'local' ? 768 : 512),
      seen[seen.length - 1],
    );
  }
  globalThis.window = saved;
}

// The lines written ahead of their builds (scripts/rungs-owed.mjs says which and why).
await owedLines({ check, ladderAt, canvasPixelsFor, CAP, WINDOW, QualityGovernor, DrawGate });

// The steps owed after a governor move, a first frame and a lay (scripts/rungs-pace.mjs, 19ak-66i).
linesPace({ check, ladderAt, QualityGovernor });

// What a step costs at each step rate, and what the governor keeps across a rate change (scripts/rungs-rates.mjs, 53-2b).
linesRates({ check, ladderAt, QualityGovernor });
// The quality through a display sleep, and the Mac reading's judge (scripts/rungs-sleep.mjs, 54r-0e).
linesSleep({ check, ladderAt, QualityGovernor });

let failed = 0;
for (const [what, ok, detail] of checks) {
  if (!ok) failed++;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${what}${detail ? ` — ${detail}` : ''}`);
}
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed === 0 ? 0 : 1);
