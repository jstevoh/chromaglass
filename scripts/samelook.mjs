#!/usr/bin/env node
/**
 * The look did not change (PLAN.md 46-0): the guard every speed-up is held to.
 *
 *   npm run samelook                      this tree against where it left origin/main
 *   npm run samelook -- --ref <commit>    against another commit
 *   npm run samelook -- --looks classic,roy
 *
 * What was asked (the owner, 2026-11-09): hunt for a faster opening, no
 * dropped frames, anything that makes the show cheaper to run, and "of course
 * visual quality and realism is the most important thing". A speed-up is
 * easy to find and hard to trust: the cheapest way to make a step cost less is
 * a coarser grid, a shorter solve, a cheaper advection, a smaller picture,
 * and every one of those makes the plate softer, blurrier or duller while each
 * check of the physics that tolerates a little error stays green. This is the
 * check that says the picture is the one it was.
 *
 * How: the same plates are laid, stepped and drawn twice, once by this tree's
 * solver and plate shader and once by the commit it is compared against
 * (checked out beside it, with its own lab), on the lab's software WebGPU,
 * which computes the same bytes every time for the same program
 * (`npm run lampzero` leans on the same fact). The plates are the shipped
 * looks, each with its own dyes, its own liquid poured in its own shape, a
 * seeded stir, the solver parts it switches on (its magnet, its second
 * phase, its film, its reaction) and its own settings drawn whole and in a
 * close-up (scripts/samelook-scenes.mjs). Then two kinds of comparison:
 *
 *   - after five and twenty steps, pixel for pixel. A few steps from the same
 *     plate are the same picture in any solver that does the same arithmetic
 *     (a fused kernel, a buffer written once instead of twice, a pass skipped
 *     when it has nothing to do); a change that only moves a rounding stays
 *     within a level or two of 255 that soon, and a change to the motion or
 *     to how the plate is drawn shows at once. Not one step, because one
 *     moves the liquid too little for a slower or damped step to show; and
 *     twenty as well as five, for a shortcut that only starts as the plate
 *     settles.
 *
 *   - after sixty steps, as a picture: the colour, the detail and the spread
 *     of colours, not the pixels. A flowing plate is chaotic: a change that
 *     only moves a rounding moves where an eddy curls by a cell after a few
 *     dozen steps, so the pixels part while the look is the same, and a check
 *     on the pixels would fail every honest change. What a cheaper display
 *     or camera loses is not where things are but how sharp, how saturated
 *     and how fine they are: the mean colour, the detail (the mean size of
 *     the brightness's gradient, which a blur or a smaller picture takes down
 *     first), and the colours' histogram. And each look must be a picture at
 *     all in this tree, or a look drawn blank in both would pass.
 *
 * And the controls, every run, on Classic and Roy (Roy's dots are a threshold
 * at the pixel, where one rounding can flip a pixel whole): the same tree
 * twice must be identical, or the lab is not deterministic and the comparison
 * means nothing; each lab must have run its own tree's program, the bundle the
 * guard builds from that tree itself, or the comparison was of one program
 * with itself (scripts/samelook-programs.mjs says why it is not enough to ask
 * whether the bundles differ when the files do, and `npm run samelookprograms`
 * holds it); a change the size of a rounding
 * (the advection one part in ten thousand off) must pass every bar, or the
 * bars would fail an honest change; and changes a person can see, each a
 * shortcut a speed hunt would be tempted by, must each fail one: a coarser
 * grid (96² for 128², the "lower the rung" shortcut), the picture drawn at
 * half its pixels and scaled up (the "lower the share" one), the flow a tenth
 * slower (a cheaper or damped step) and half as fast (a much slower one), and
 * Ferro Paint with its magnet off (a look's own physics skipped). If a visible
 * control passes, the bars are too loose and the run is red. (Ten times the dye's diffusion was tried as a
 * blur and one percent more viscosity as the rounding, and neither moved a
 * byte: the thin gap every look opens on reads neither. A control has to
 * change something the step reads. And the flow a tenth slower is laid on Roy
 * only: Classic's soft dye moves a tenth less than a person can tell in five
 * steps (0.11 % of its pixels past 2, a fifth of the bar) while Roy's dots are
 * a threshold that flips at the pixel (0.83 %), so no bar Classic's picture
 * keeps could ask for it, and a control that has to fail where the picture
 * does not change would be red on every tree. Classic's own slowdown is the
 * flow half as fast, which it does read.)
 *
 * In CI it runs on a pull request labelled `same-look` when it was opened, or
 * whose title starts with an id of the hunt's (a §46 id, or H2c-, 14aa-,
 * 14ab-), against the pull request's base, and the base only; on anything
 * else it says it was not asked and passes, because a pull request that means
 * to change the look (a new look, a shader that draws better) is supposed to
 * fail it. It is red on such a pull request that edits the instrument itself
 * (the lab, its browser, this guard): the ruler changes in a pull request of
 * its own. The bars are the owner's to move, never a builder's
 * (docs/handoff.md).
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { BAR, FIRST, MID, judge, px, stats } from './samelook-bars.mjs';
import { ownProgram, ranTheirOwn } from './samelook-programs.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const arg = (name, fallback) => {
  const i = process.argv.lastIndexOf(`--${name}`);
  return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : fallback;
};
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();

/*
  The looks: one of each kind of plate the display draws, so a change to most
  branches of the plate shader or the solver is drawn by at least one, each
  whole and in a close-up. Classic (the opening look, oil drops on water),
  Poster, 1969 (the heavy one the governor was tuned on), Soap Film (the
  film's colours), Oil and Water (immiscible liquid), Ferro Paint (the
  ferrofluid) and Roy (Ben-Day dots, a print drawn at the pixel). Six and not
  every look because the lab builds a solver's pipelines again for every plate
  it lays, about eighteen seconds each on SwiftShader; `--looks` takes any.
*/
const LOOKS = arg('looks', 'classic,poster-1969,soap-film,oil-and-water,ferro-paint,roy').split(',');
const CONTROL_LOOKS = ['classic', 'roy'];
const GRID = 128, RENDER = 256, STEPS = `${FIRST},${MID},60`;

/*
  Who asks. A pull request labelled same-look when it was opened (the briefs
  open them with the label), or titled with an id of the hunt's: a §46 id
  ("46a:", "46b, H2c-7:") or one of the frame-budget ids the hunt builds
  (H2c-, 14aa-, 14ab-). The label is read from the run's own event, so one
  added after the last push is not seen until the next push: the title is
  the gate a builder cannot forget.
*/
const HUNT_TITLE = /^(46[a-z]|H2c-|14a[ab]-)/;
function decide() {
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request') {
    if (process.env.CI) return { run: false, why: `a ${process.env.GITHUB_EVENT_NAME ?? 'non-pull-request'} run: the guard is asked by a pull request` };
    return { run: true };
  }
  const ev = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const pr = ev.pull_request ?? {};
  const labelled = (pr.labels ?? []).some((l) => l.name === 'same-look');
  const titled = HUNT_TITLE.test(pr.title ?? '');
  if (!labelled && !titled) return { run: false, why: `pull request #${pr.number} has no same-look label and no title of the hunt's (${HUNT_TITLE.source})` };
  return { run: true, ci: true, base: pr.base?.sha };
}

function refOf(base) {
  const ref = arg('ref', null) ?? base ?? git('merge-base', 'HEAD', 'origin/main');
  try { git('cat-file', '-e', `${ref}^{commit}`); } catch { execFileSync('git', ['fetch', '--depth=1', 'origin', ref], { cwd: ROOT, stdio: 'inherit' }); }
  return git('rev-parse', ref);
}

function scenes(tree, tag, extra = []) {
  const out = join(tmpdir(), `samelook-${tag}-${process.pid}.json`);
  return new Promise((ok, no) => {
    const p = spawn(process.execPath, [join(ROOT, 'scripts/samelook-scenes.mjs'), '--tree', tree, '--tag', tag, '--out', out,
      '--grid', String(GRID), '--size', String(RENDER), '--steps', STEPS, ...extra], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (code) => {
      if (code !== 0) return no(new Error(`${tag}: scenes exited ${code}`));
      const j = JSON.parse(readFileSync(out, 'utf8'));
      rmSync(out, { force: true });
      ok(j);
    });
  });
}

let failed = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failed++;
};

const asked = decide();
if (!asked.run) {
  console.log(`ok   not asked: ${asked.why}`);
  process.exit(0);
}
/*
  In CI the guard is the base and the six looks, nothing else: a `--ref` or
  `--looks` there (from a package.json script, say) would let a run compare
  the tree with itself or with one look.
*/
if (asked.ci && (process.argv.includes('--ref') || process.argv.includes('--looks'))) {
  console.log('FAIL in CI the guard compares against the pull request\'s base on its own looks — --ref or --looks was passed');
  process.exit(1);
}
const ref = refOf(asked.base);
const head = git('rev-parse', '--short', 'HEAD');
const changed = (paths) => git('diff', '--name-only', ref, '--', ...paths).split('\n').filter(Boolean);
/*
  The instrument is this tree's lab, so a pull request that edits the lab
  (its entry, its page, the browser it launches) or this guard edits the
  ruler it is measured with. Such a change goes in a pull request of its own
  that does not ask for this guard.
*/
const INSTRUMENT = ['scripts/lab.mjs', 'scripts/lab-entry.ts', 'scripts/samelook.mjs', 'scripts/samelook-bars.mjs', 'scripts/samelook-scenes.mjs', 'scripts/samelook-programs.mjs', 'scripts/chromium.mjs'];
const srcChanged = changed(['src']).length > 0;
console.log(`samelook: this tree (${head}${git('status', '--porcelain', '--untracked-files=no') ? ', with changes' : ''}) against ${ref.slice(0, 9)}, ${LOOKS.length} looks, ${GRID}² stepped, drawn at ${RENDER}; src/ ${srcChanged ? 'differs' : 'the same'}`);
if (asked.ci) {
  const touched = changed(INSTRUMENT);
  check('the pull request leaves the instrument alone (the lab and this guard)', touched.length === 0, touched.join(', ') || 'untouched');
  check('and it is compared with another tree', git('rev-parse', `${ref}^{tree}`) !== git('rev-parse', 'HEAD^{tree}'), `base ${ref.slice(0, 9)}`);
}
const dir = mkdtempSync(join(tmpdir(), 'samelook-ref-'));
try {
  git('worktree', 'add', '--quiet', '--detach', dir, ref);
  if (!existsSync(join(dir, 'node_modules'))) symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
  const [ownThen, ownNow] = await Promise.all([ownProgram(dir), ownProgram(ROOT)]);
  const looks = ['--looks', LOOKS.join(',')], few = ['--looks', CONTROL_LOOKS.join(',')];
  /*
    The two trees side by side, then the controls together: each lab is a
    SwiftShader that takes every core it is given, and everything at once on
    a four-core machine took longer than this.
  */
  const [then, now] = await Promise.all([scenes(dir, 'samelook-ref', looks), scenes(ROOT, 'samelook-head', looks)]);
  const [again, unseen, coarse, half, slow, halfFlow, unmagnet] = await Promise.all([
    scenes(ROOT, 'samelook-again', few),
    scenes(ROOT, 'samelook-round', [...few, '--over', JSON.stringify({ advection: 0.45 * (1 + 1e-4) })]),
    scenes(ROOT, 'samelook-grid', [...few, '--grid', '96']),
    scenes(ROOT, 'samelook-half', [...few, '--render', String(RENDER / 2)]),
    scenes(ROOT, 'samelook-slow', ['--looks', 'roy', '--over', JSON.stringify({ advection: 0.405 })]),
    scenes(ROOT, 'samelook-half-flow', [...few, '--over', JSON.stringify({ advection: 0.225 })]),
    scenes(ROOT, 'samelook-magnet', ['--looks', 'ferro-paint', '--over', JSON.stringify({ magnetStrength: 0 })]),
  ]);
  const own = { shots: now.shots.filter((s) => CONTROL_LOOKS.includes(s.look)) };
  const say = (rows) => rows.map((r) => `${r.look} ${r.steps} ${r.cam}: ${r.text}${r.ok ? '' : ' ✗'}`).join('; ');

  // The controls first: a comparison is only as good as what it can tell apart.
  const ran = ranTheirOwn({ then: then.meta, now: now.meta, ownThen, ownNow });
  check('control: the two trees ran their own programs (each lab\'s bundle is the one its own tree builds)', ran.ok, ran.text);
  const same = judge(own, again);
  check('control: this tree drawn twice is the same picture, byte for byte',
    same.length > 0 && same.every((r) => (r.kind === 'pixels' ? r.share === 0 && r.far === 0 : r.mean === 0 && r.hist === 0 && r.detail === 0)), say(same));
  const quiet = judge(own, unseen);
  check('control: a change the size of a rounding (the advection one part in ten thousand off) passes every bar', quiet.length > 0 && quiet.every((r) => r.ok), say(quiet));
  for (const [name, rows, on] of [
    ['a coarser grid (96² for 128²)', judge(own, coarse), CONTROL_LOOKS],
    ['the picture at half its pixels, scaled up', judge(own, half), CONTROL_LOOKS],
    ['the flow a tenth slower (Roy: Classic\'s soft dye does not show it, see the bars)', judge({ shots: own.shots.filter((s) => s.look === 'roy') }, slow), ['roy']],
    ['the flow half as fast', judge(own, halfFlow), CONTROL_LOOKS],
    ['Ferro Paint with its magnet off', judge({ shots: now.shots.filter((s) => s.look === 'ferro-paint') }, unmagnet), ['ferro-paint']],
  ]) {
    // Only a row that was measured is a catch: one with no twin in the other run reads not ok too, and a control that
    // found nothing to compare would otherwise pass on that.
    const caught = [...new Set(rows.filter((r) => r.kind && !r.ok).map((r) => r.look))];
    check(`control: ${name} fails a bar on every look it is laid on`, on.every((l) => caught.includes(l)), say(rows));
  }

  // Then the change.
  const rows = judge(then, now);
  for (const look of LOOKS) {
    const mine = rows.filter((r) => r.look === look);
    const early = mine.filter((r) => r.steps !== 60), late = mine.filter((r) => r.steps === 60);
    check(`${look}: after ${FIRST} and ${MID} steps the same pixels (past 2 of 255 at most ${BAR.share[FIRST] * 100} % and ${BAR.share[MID] * 100} %, past 24 at most ${BAR.far * 100} %)`,
      early.length > 0 && early.every((r) => r.ok), early.map((r) => `${r.steps} ${r.cam} ${r.text}`).join('; '));
    check(`${look}: after sixty the same picture (colour within ${BAR.mean}, detail within ${BAR.detail * 100} %, histogram within ${BAR.hist})`,
      late.length > 0 && late.every((r) => r.ok), late.map((r) => `${r.cam} ${r.text}`).join('; '));
    /* A look drawn blank in both trees would pass the two above. */
    const d = now.shots.filter((x) => x.look === look && x.steps === 60).map((x) => stats(px(x), x.size).detail);
    check(`${look}: and it is a picture in this tree (detail above 0.5 in every view)`, d.length > 0 && d.every((v) => v > 0.5), d.map((v) => v.toFixed(2)).join(', '));
  }
  /*
    When both trees build one program the lines above hold by arithmetic: they
    are green and say nothing of the change, which reaches the app by a road
    the lab does not take. Said here, last, where a reader looks for the verdict.
  */
  if (ran.oneProgram) console.log('  (both trees build the same lab program, so the looks above are one program against itself: the lab cannot see this change. `npm run samelookapp` can: it runs the two apps, frame loop and all)');
  console.log(`  (the lab: ${then.meta.seconds.toFixed(0)} s for the other tree, ${now.meta.seconds.toFixed(0)} s for this one)`);
} finally {
  try { git('worktree', 'remove', '--force', dir); } catch { rmSync(dir, { recursive: true, force: true }); }
}
console.log(failed ? `\n${failed} checks failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
