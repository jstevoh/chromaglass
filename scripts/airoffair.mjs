#!/usr/bin/env node
/**
 * The air's bookkeeping costs nothing where there is no air (PLAN 52-13a-9).
 *
 *   npm run airoffair                    (every line has to hold)
 *   npm run airoffair -- --owed=idle,same   (only for a tree from before PR 2827)
 *
 * Always runs on software WebGPU (`openLab({ software: true })`) so every
 * machine measures the same rasteriser and readings compare directly.
 *
 * What is wrong today (docs/plan/log/2026-12/27-52-13a-8-kernel-timer.md):
 * on Classic at 512² with air on the plate, the air's bookkeeping kernels
 * (`airDonorStart` 13.8 ms, `airGiveSub` 9.3 ms, `airDonorSub` 5.2 ms) were
 * 28.3 ms of a 109.3 ms step, and the three carries ran their `...SubAir`
 * forms over the whole plate for every field in every substep.
 *
 * What this measures, on a made thin-gap Classic plate at 128² (16 × 16 = 256
 * tiles of 8 × 8), with dye, an oil body (`oilBodies: 1`) and `bubbleClear: 1`
 * so `airGiveSub`, `airDonorStart`, `airDonorStartSplit`, `airDonorSub`,
 * `airDonorSubSplit`, `bodyAdvectSplitSubAir`, `bodyAdvectSubAir` (heat) and
 * `mixAdvectSubAir` all run:
 *   none   no bubbles on the plate (the baseline, `airCarry` false);
 *   small  one small bubble centred inside tile (2, 2), radius 2.0 cells:
 *          1 of 256 tiles (0.39%), 0.07% of cells, and still 1 tile with a
 *          1-cell border, so well under 2% of the plate's 8 × 8 tiles;
 *   half   two bubbles at (0.25, 0.25) and (0.25, 0.75), radius 0.30:
 *          49.8% of cells and 140 of 256 tiles (54.7%).
 * Each turn lays the same vortex push (`lab.whirl`) at (0.75, 0.50), far from
 * the small bubble, so `none` and `small` take the exact same substep count
 * (`n >= 3`). Timing runs first in an uninstrumented lab, after warming all
 * three plates so no pipeline compiles on the clock, waiting on
 * `queue.onSubmittedWorkDone()` before stopping the clock, across nine
 * interleaved turns in alternating order. Work counting runs second in a
 * separate instrumented lab (the way `scripts/carryskip.mjs` counts GPU
 * work, using 64-lane atomic counters injected per kernel with no changes to
 * `src/`), measuring how many in-grid cell invocations of each active air
 * kernel read a per-cell air texture (`airWas`, `airNow`, `airGive`, `airIn`,
 * `airDon`, `airDon2`) or, for `airGive*` / `airDonor*`, executed
 * `textureStore`.
 *
 * Lines:
 *   idle  On `small`, every active air kernel works on under 2% of
 *         its cells (the tile mark skips tiles without air). Time is always
 *         measured and printed alongside, but GPU cell count carries `idle`:
 *         on SwiftShader today's turn-to-turn spread (1.079 and 1.274) is far
 *         wider than a third of the gap to 1.15 (0.166 and 0.386), and even
 *         with a throwaway tile early-exit patch (0.39% to 0.59% of cells
 *         worked on) SwiftShader still measured a small/none time ratio of
 *         2.489 because of dispatch and branch overhead (as the comment above
 *         `bodyAdvectSubAir` in `src/gpu/wgsl/fluid.ts` notes).
 *   air   (control) `half` steps slower than `none` by more than `small`'s
 *         turn spread, and on `half` every active air kernel executes air
 *         work on at least 45% of its cells while `small` still executes air
 *         work on more than 0 cells (so skipping every tile, air or not,
 *         turns `air` red).
 *   setup The skipping arm of `same`, run twice, agrees with itself bit for
 *         bit at its start and after 30 steps, on a plate that is not zeros,
 *         whose dye moved, whose air carried, and whose push took as many
 *         substeps as a timed turn of `small`. It needs no switch, so it is
 *         judged on main today. A value that is not a number stops the run. Each arm is a fresh plate made by the same calls, never a
 *         snapshot restored: the snapshot does not carry the oil's capillary
 *         history, so two runs from one snapshot differ after one step
 *         whatever the air does (the comment at the arms has the numbers).
 *   same  After 30 steps of `small`, `dye`, `oilDye`, `mix`, `vel` and
 *         `heat` are identical bit for bit (`Uint32Array`) whether tiles
 *         without air are skipped or not, checked in one process through the
 *         lab switch PR 2827 added:
 *           CONTRACT: `solver.airAllTiles` (boolean on `WebGPUFluid`, default
 *           `false`, matching `onePass` and `foldZero` in
 *           `src/gpu/fluid/core.ts`): when `true`, the air tile mark treats
 *           every 8 × 8 tile as holding air so no tile is skipped, and the
 *           skip `airDonorSub` and `airDonorSubSplit` already have is off too
 *           (their early return for a workgroup that saw no film,
 *           `src/gpu/wgsl/fluid/airDonor.ts`): the line asks every one of the
 *           8 core air kernels, those two among them, for air work on over
 *           95% of the plate's cells with the switch on. It is read each
 *           step, so it may be thrown on a plate already made.
 *         On a tree without `solver.airAllTiles` the line may be owed for that
 *         reason alone; with the switch there it fails plainly if any bit
 *         differs (or if `solver.airAllTiles = true` does not bring all 8
 *         core air kernels back over 95% of expected plate cells in exactly
 *         the dispatches expected, if any compared field — `dye`, `oilDye`,
 *         `mix`, `vel`, `heat` — is all zeros, if the setup line is red, if
 *         the arms differ before the switch is thrown, or if `idle` already
 *         passes while `solver.airAllTiles` is still absent). `vel` is the
 *         field `readField('vel')` gives, the velocity with the step's forces
 *         laid and before its carries (`velForced`), so what the thirtieth
 *         step's own last passes did to the velocity is seen only through
 *         the other four fields.
 *   edge  The question of `same`, asked of bubbles that lie on the edges of
 *         the tiles and drift over them through coloured liquid, where a tile
 *         with no air of its own hands colour to the air next door. With
 *         the mark's four border reads taken out (2027-01-02) every other line
 *         held and this one failed: 41,912 of the dye's 65,536 words differed.
 *
 * Measured on main (2026-12-27, 128², SwiftShader, 7 substeps on all plates):
 *   run 1: none 327.5 ms, small 558.8 ms (ratio 1.647, spread 1.079, gap/3 0.166),
 *          half 1309.2 ms (ratio 3.870, spread 3.328);
 *   run 2: none 217.0 ms, small 525.4 ms (ratio 2.307, spread 1.274, gap/3 0.386),
 *          half 1341.0 ms (ratio 6.138, spread 4.016);
 *   work:  all 8 active air kernels read per-cell air textures on 100.00% of
 *          cells on small (airDonorSub/SubSplit already store on 0.39% only);
 *          with a throwaway tile early-exit patch, small dropped to 0.39%
 *          (bookkeeping) and 0.59% (carries), half stayed at 54.69%-57.03%,
 *          and SwiftShader time ratio still read 2.489 (spread 0.606).
 * Updated after review (2027-01-01, main 5ad400d2d, 128², SwiftShader; heat
 * patch raises half from 7 to 9 substeps while none and small stay at 7):
 *   before (air/inv, no heat patch): 6 passed, 0 failed, 2 owed; small/none
 *          1.664 (spread 0.146), half/none 3.488; all 8 kernels 100.00% reads
 *          (airDonorSub/SubSplit stores 0.39%/54.69%);
 *   after  (air/(128² * expectedDispatches), heat patch): 7 passed, 0 failed,
 *          2 owed (7 passed, 2 failed without --owed); small/none 1.654
 *          (spread 0.277) and 1.947 (spread 0.161), half/none per substep
 *          3.423 and 4.141; all 8 kernels 100.00% of expected plate cells
 *          (airDonorSub/SubSplit stores 0.39%/54.69%).
 * With the tile mark (2027-01-02, PR 2827): 11 passed, nothing owed; the most any
 *          air kernel works on small is 0.39% of the plate; `same` and `edge`
 *          0 differing bits.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openLab } from './lab.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const N = 128;
const TILE = 8;
const TILES_PER_SIDE = N / TILE;
const TOTAL_TILES = TILES_PER_SIDE * TILES_PER_SIDE;
const TURNS = 9;
const TIME_BAR = 1.15;
const SMALL_TILE_BAR = 0.02;
const HALF_WORK_BAR = 0.45;
const SAME_STEPS = 30;
const SAME_FIELDS = ['dye', 'oilDye', 'mix', 'vel', 'heat'];
const HEAT_PATCH = 2.0;
const PUSH_AT = [0.75, 0.50];
const PUSH_WIDTH = 0.10;
const PUSH_SPEED = 18;

/*
  The line `edge`: bubbles lying on the edges of the 8 by 8 tiles, over coloured
  liquid, drifting a third of a cell a step. In cells: one that meets a tile's
  west side, one on the corner of four tiles, one on an east side, one wide.
  `small` cannot stand for these. Its bubble and the ring of cells round it lie
  inside one tile, in clear liquid, so no cell of a tile without air ever hands
  it anything; with the four border reads taken out of the tile mark (PR 2827's
  review) every line above still had nothing to see. Four steps are enough for that
  and no more are run: eight were a quarter of this check's time.
*/
const EDGE_BUBBLES = [[41.5, 44, 3.4], [64, 64, 2.6], [80, 52, 2.2], [60, 90, 9]];
const EDGE_DRIFT = [0.31, 0.17];
const EDGE_STEPS = 4;
const SMALL_BUBBLES = [[(2 * TILE + 4) / N, (2 * TILE + 4) / N, 2.0 / N]];
const HALF_BUBBLES = [[0.25, 0.25, 0.30], [0.25, 0.75, 0.30]];

const CORE_AIR_KERNELS = [
  'airGiveSub',
  'airDonorStart',
  'airDonorStartSplit',
  'airDonorSub',
  'airDonorSubSplit',
  'bodyAdvectSplitSubAir',
  'bodyAdvectSubAir',
  'mixAdvectSubAir',
];
const ALL_AIR_KERNELS = [
  ...CORE_AIR_KERNELS,
  'airGiveThin',
  'airDonorThin',
  'bodyAdvectPairSubAir',
  'bodyAdvectSharpSubAir',
  'bodyAdvectThinAir',
];
// Off-thin-gap air kernels (not dispatched on this thin-gap plate).
const OLD_PLATE_AIR_KERNELS = [
  'bodyAdvectAir',
  'bodyAdvectAirHalf',
  'airGiveKept',
];
const KNOWN_AIR_KERNEL_SET = new Set([...ALL_AIR_KERNELS, ...OLD_PLATE_AIR_KERNELS]);
// Known helpers/builders in airDonor.ts and airCarry.ts whose KERNELS.<name>
// outputs in fluid.ts are checked against KNOWN_AIR_KERNEL_SET.
const KNOWN_AIR_EXPORTS = {
  'src/gpu/wgsl/fluid/airDonor.ts': new Set(['airDonorStart', 'airDonorStep']),
  'src/gpu/wgsl/fluid/airCarry.ts': new Set(['airLiquidAt', 'airDonorFns', 'airMixed', 'airHalfStored']),
};
// The six kernels that do per-cell air reads AND (for bookkeeping) stores over
// the entire plate today; `airDonorSub` and `airDonorSubSplit` already skip
// their stores on empty tiles but still read `airWas` and `airNow` for every
// cell before returning.
const UNSKIPPED_TODAY = [
  'airGiveSub',
  'airDonorStart',
  'airDonorStartSplit',
  'bodyAdvectSplitSubAir',
  'bodyAdvectSubAir',
  'mixAdvectSubAir',
];

const PLATE_CELLS = N * N;

/** Match `donorPasses` in `src/gpu/fluid/airDonor.ts`. */
function donorPassesOf(widest, grid = N) {
  const passes = widest > 0 ? Math.ceil((widest * grid * Math.SQRT2) / TILE) + 1 : 2;
  return 2 * Math.ceil(passes / 2);
}

/**
 * Expected full-plate dispatches per step for each core air kernel on this
 * thin-gap Classic plate (3 carries: `bodyAdvectSplit`, `heat`, `mixAdvect`).
 * In `bodyAdvectSplit`, only substep 0 passes `oil` (`airDonorStartSplit`,
 * `airDonorSubSplit`); its second field and substeps 1..n-1 use the unsplit
 * donor kernels (`2n - 1` times), plus `n` each for `heat` and `mixAdvect`.
 */
function expectedDispatches(name, n, widest) {
  if (!(n >= 1) || !Number.isFinite(n)) return 0;
  const dp = donorPassesOf(widest, N);
  switch (name) {
    case 'airGiveSub': return 3 * n;
    case 'airDonorStartSplit': return 1;
    case 'airDonorSubSplit': return dp;
    case 'airDonorStart': return 4 * n - 1;
    case 'airDonorSub': return (4 * n - 1) * dp;
    case 'bodyAdvectSplitSubAir': return n;
    case 'bodyAdvectSubAir': return n;
    case 'mixAdvectSubAir': return n;
    default: return 0;
  }
}

/** Expected cell-invocations if a kernel runs every cell of every expected dispatch. */
function expectedCells(name, n, widest, actualDispatches = 0) {
  const exp = expectedDispatches(name, n, widest);
  if (exp > 0) return PLATE_CELLS * exp;
  if (CORE_AIR_KERNELS.includes(name)) return 0;
  return PLATE_CELLS * Math.max(1, actualDispatches);
}

/** Strip JS/TS/WGSL comments while preserving single- and double-quoted strings. */
function stripComments(src) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < src.length) {
    const c = src[i];
    const next = src[i + 1];
    if (quote) {
      out += c;
      if (c === '\\' && i + 1 < src.length) {
        out += next;
        i += 2;
        continue;
      }
      if (c === quote) quote = null;
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      out += c;
      i++;
      continue;
    }
    if (c === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && next === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

const AIR_TEX_REF = /\bvar\s+(air\w*|\w+Air)\s*:\s*texture_|\btexture(?:Load|Sample\w*|Dimensions|Gather\w*)\s*\(\s*(air\w*|\w+Air)\s*,/;

/**
 * Audit `airDonor.ts`, `airCarry.ts`, and `fluid.ts` so a new kernel reading
 * an air texture (or a new `KERNELS.*` built from those modules) cannot evade
 * `ALL_AIR_KERNELS` and GPU counting.
 */
function auditAirSources() {
  const issues = [];
  const importedBuilders = new Set(['airLiquid', 'airGiveKernel']);
  for (const rel of Object.keys(KNOWN_AIR_EXPORTS)) {
    const raw = readFileSync(resolve(REPO_ROOT, rel), 'utf8');
    const code = stripComments(raw);
    const known = KNOWN_AIR_EXPORTS[rel];
    const declRe = /^(?:export\s+)?(?:async\s+)?(?:function|const|let)\s+([A-Za-z_$]\w*)/gm;
    const decls = [];
    let m;
    while ((m = declRe.exec(code))) decls.push({ name: m[1], start: m.index });
    for (let i = 0; i < decls.length; i++) {
      const end = i + 1 < decls.length ? decls[i + 1].start : code.length;
      const body = code.slice(decls[i].start, end);
      if (AIR_TEX_REF.test(body) && !known.has(decls[i].name) && !ALL_AIR_KERNELS.includes(decls[i].name)) {
        issues.push(`${rel}: ${decls[i].name} references an air texture and is not in ALL_AIR_KERNELS`);
      }
    }
    if (decls.length === 0 && AIR_TEX_REF.test(code)) {
      issues.push(`${rel}: references an air texture outside any known declaration`);
    } else if (decls.length > 0 && AIR_TEX_REF.test(code.slice(0, decls[0].start))) {
      issues.push(`${rel}: references an air texture before its first declaration`);
    }
  }
  const fluidRaw = readFileSync(resolve(REPO_ROOT, 'src/gpu/wgsl/fluid.ts'), 'utf8');
  const fluidCode = stripComments(fluidRaw);
  const importRe = /import\s+\{([^}]+)\}\s+from\s+['"]\.\/fluid\/(airDonor|airCarry)['"]/g;
  let im;
  while ((im = importRe.exec(fluidCode))) {
    for (const part of im[1].split(',')) {
      const cleaned = part.trim().replace(/^type\s+/, '');
      if (!cleaned) continue;
      const [orig, alias] = cleaned.split(/\s+as\s+/).map((x) => x.trim());
      if (orig === 'LIQUID_LEAST') continue;
      importedBuilders.add(alias || orig);
    }
  }
  const builderRe = new RegExp(`\\b(?:${[...importedBuilders].join('|')})\\b`);
  const assignRe = /\bKERNELS\.([A-Za-z_$]\w*)\s*=\s*([^;]+);/g;
  let am;
  while ((am = assignRe.exec(fluidCode))) {
    const [, kName, rhs] = am;
    if (builderRe.test(rhs) && !KNOWN_AIR_KERNEL_SET.has(kName)) {
      issues.push(`src/gpu/wgsl/fluid.ts: KERNELS.${kName} uses an air builder and is not in ALL_AIR_KERNELS`);
    }
  }
  return issues;
}

const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
const CAN_OWE = ['idle', 'same'];
for (const id of owed) {
  if (!CAN_OWE.includes(id)) {
    console.error(`no owed line is called "${id}" (${CAN_OWE.join(', ')})`);
    process.exit(2);
  }
}

let passed = 0;
let failed = 0;
let waiting = 0;
const check = (name, ok, detail) => {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name} — ${detail}`);
};
/** A line that waits for its fix: it may miss only the way it is known to (`known`), and once it holds it has to come out of --owed. */
const owedCheck = (id, name, ok, known, detail) => {
  if (!owed.has(id)) {
    check(name, ok, detail);
    return;
  }
  if (ok) check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  else if (!known) check(name, false, `${detail}; it misses in a way the owed fault does not`);
  else {
    waiting += 1;
    console.log(`  owed ${name} — ${detail}`);
  }
};

function coverageOf(bubbles, halo = 0) {
  let cells = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const px = (x + 0.5) / N;
      const py = (y + 0.5) / N;
      if (bubbles.some(([cx, cy, r]) => Math.hypot(px - cx, py - cy) <= r)) cells++;
    }
  }
  let tiles = 0;
  for (let ty = 0; ty < TILES_PER_SIDE; ty++) {
    for (let tx = 0; tx < TILES_PER_SIDE; tx++) {
      let hit = false;
      for (let dy = 0; dy < TILE && !hit; dy++) {
        for (let dx = 0; dx < TILE && !hit; dx++) {
          const px = (tx * TILE + dx + 0.5) / N;
          const py = (ty * TILE + dy + 0.5) / N;
          if (bubbles.some(([cx, cy, r]) => Math.hypot(px - cx, py - cy) <= r + halo / N)) hit = true;
        }
      }
      if (hit) tiles++;
    }
  }
  return { cellFrac: cells / (N * N), tiles, totalTiles: TOTAL_TILES, tileFrac: tiles / TOTAL_TILES };
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  return s[s.length >> 1];
}

function spread(values) {
  return Math.max(...values) - Math.min(...values);
}

const smallCov = coverageOf(SMALL_BUBBLES, 0);
const smallHalo = coverageOf(SMALL_BUBBLES, 1);
const halfCov = coverageOf(HALF_BUBBLES, 0);
const smallWidest = Math.max(...SMALL_BUBBLES.map((b) => b[2]));
const halfWidest = Math.max(...HALF_BUBBLES.map((b) => b[2]));

const isBookkeeping = (name) => name.startsWith('airGive') || name.startsWith('airDonor');

let timeLab = null;
let countLab = null;
try {
  // ── 1. Uninstrumented timing, interleaved across turns ──
  timeLab = await openLab({ software: true, tag: 'airoffair-time' });
  const timeErrors = [];
  timeLab.page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) timeErrors.push(m.text().slice(0, 200)); });
  timeLab.page.on('pageerror', (e) => timeErrors.push(String(e).slice(0, 200)));

  const timed = await timeLab.page.evaluate(async ({ N, smallB, halfB, turns, pushAt, pushWidth, pushSpeed, heatPatch, sameSteps, sameFields, edgeB, edgeDrift, edgeSteps }) => {
    const s0 = lab.look('classic').settings;
    const over = { ...s0, thinGap: 1, turbScale: 0, oilBodies: 1, bubbleClear: 1 };
    const pack = (bs) => {
      const a = new Float32Array(bs.length * 4);
      for (let i = 0; i < bs.length; i++) {
        a[i * 4] = bs[i][0]; a[i * 4 + 1] = bs[i][1]; a[i * 4 + 2] = bs[i][2]; a[i * 4 + 3] = 1;
      }
      return a;
    };

    // One recipe for the plate before any air: dye, poured oil and a warm patch where the push
    // will land, then two steps. The setup below and each arm of `same` are made by these calls.
    const freshPlate = async () => {
      await lab.create(N, N);
      const made = lab.solver();
      lab.dyeDisc(pushAt[0], pushAt[1], 0.20, [0.2, 0.5, 0.9], 1);
      made.addMix(pushAt[0], pushAt[1], 0.14, { oil: 1 });
      lab.vel(pushAt[0], pushAt[1], 0.14, [0, 0, heatPatch, 0]);
      lab.flush();
      await lab.step(2, over, false);
      return made;
    };
    const s = await freshPlate();
    const device = s['device'];
    const baseSnap = s.takeSnapshot();

    const makeSnap = async (bs) => {
      s.restoreSnapshot(baseSnap);
      s['airPush'] = 0;
      s['airCover'] = 0;
      s['airCoverPrev'] = 0;
      s['airCarry'] = false;
      if (bs.length) s.setBubbles(pack(bs), bs.length, new Float32Array(4 * bs.length));
      else s.setBubbles(new Float32Array(4), 0, new Float32Array(4));
      // Three quiet steps so the bubbles have fully arrived and stand still.
      await lab.step(3, over, false);
      return {
        snap: s.takeSnapshot(),
        airPush: s['airPush'],
        airCover: s['airCover'],
        airCoverPrev: s['airCoverPrev'],
      };
    };

    const snaps = {
      none: await makeSnap([]),
      small: await makeSnap(smallB),
      half: await makeSnap(halfB),
    };

    const restore = (key) => {
      const st = snaps[key];
      s.restoreSnapshot(st.snap);
      s['airPush'] = st.airPush;
      s['airCover'] = st.airCover;
      s['airCoverPrev'] = st.airCoverPrev;
    };

    const runTurn = async (key) => {
      restore(key);
      lab.whirl(pushAt[0], pushAt[1], pushWidth, pushSpeed);
      lab.flush();
      await device.queue.onSubmittedWorkDone();
      const t0 = performance.now();
      await lab.step(1, over, true, false);
      await device.queue.onSubmittedWorkDone();
      const ms = performance.now() - t0;
      const c = await s.readCarry();
      return {
        ms,
        n: c?.n ?? 0,
        courant: c?.courant ?? 0,
        airCarry: !!s['airCarry'],
        mixLive: !!s['mixLive'],
        heatLive: !!s['heatCarried'],
        thinLive: !!s.thinGapLive,
      };
    };

    // Warm up every case before starting the clock so pipelines are already built.
    const warm = {};
    for (const k of ['none', 'small', 'half']) warm[k] = await runTurn(k);

    const times = { none: [], small: [], half: [] };
    const ns = { none: [], small: [], half: [] };
    const courants = { none: [], small: [], half: [] };
    const flags = {};
    for (let t = 0; t < turns; t++) {
      const seq = t % 2 === 0 ? ['none', 'small', 'half'] : ['half', 'small', 'none'];
      for (const k of seq) {
        const r = await runTurn(k);
        times[k].push(r.ms);
        ns[k].push(r.n);
        courants[k].push(r.courant);
        flags[k] = { airCarry: r.airCarry, mixLive: r.mixLive, heatLive: r.heatLive, thinLive: r.thinLive };
      }
    }

    // Check line `same`: bit-for-bit equality over 30 steps through solver.airAllTiles, and the
    // setup line under it, which needs no switch: the skipping arm, run twice, agrees with itself.
    //
    // Each arm is a fresh plate made by the same calls, not the `small` snapshot restored. Round
    // two of PR 2648's review found the line could never pass: with a switch that did nothing,
    // two runs from one snapshot differed after one step (dye 13,951 words, oilDye 8,863, mix
    // 6,392, vel 2,359, heat 14). The step is not at fault: two fresh plates made by these calls
    // agree in every word of all five fields after 2, 5, 6 and 35 steps. The snapshot is: it was
    // built for Undo (PLAN 49a) and does not carry the oil's capillary history, the faces' field
    // and each cell's σκ of the step before and which of each pair is the last one written
    // (capKs, capHs, capLast and capHist in src/gpu/fluid/passes.ts), so a restored plate's next
    // step reads whatever the run before it left there. With every scalar and every texture that
    // can be copied restored on top of the snapshot the step repeated (0 words); leaving out
    // capLast alone gave back exactly the 31,579 above, and leaving out any of the rest gave 0.
    // The turns timed above still start from snapshots: a clock does not need equal bits.
    const hasAllTiles = 'airAllTiles' in s;
    const readSameField = async (sv, f) => {
      if (f === 'heat') {
        const hc = sv['heatCarried']?.read;
        // Never an empty field: two empty arms would agree in every word they do not have.
        if (!hc) throw new Error('an arm of same carries no heat: its heat cannot be compared');
        return (await sv['readTextureRgba'](hc, 'read heat gpu')).data;
      }
      return await sv.readField(f, 'gpu');
    };
    const countNonZero = (f, data) => {
      let nz = 0;
      if (f === 'heat') {
        // Channels 0 and 1 hold h*max(T, 0) and h*max(-T, 0); channel 2 is h alone.
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] !== 0) nz++;
          if (data[i + 1] !== 0) nz++;
        }
        return nz;
      }
      for (let i = 0; i < data.length; i++) {
        if (data[i] !== 0) nz++;
      }
      return nz;
    };
    // A copy, because a later read may reuse the buffer this one came in.
    const bitsOf = (data) => new Uint32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
    const readBits = async (sv) => {
      const bits = {};
      const nonZero = {};
      for (const f of sameFields) {
        const data = await readSameField(sv, f);
        // A plate gone to NaN is not zero, and NaN's bits equal NaN's bits: it would pass every line below.
        for (let i = 0; i < data.length; i++) {
          if (!Number.isFinite(data[i])) throw new Error(`an arm of same reads ${data[i]} in ${f} at word ${i}`);
        }
        bits[f] = bitsOf(data);
        nonZero[f] = countNonZero(f, data);
      }
      return { bits, nonZero };
    };
    const arm = async (allTiles) => {
      const sv = await freshPlate();
      sv.setBubbles(pack(smallB), smallB.length, new Float32Array(4 * smallB.length));
      // Three quiet steps so the bubble has fully arrived and stands still, as makeSnap's.
      await lab.step(3, over, false);
      // Read before the switch is thrown, so the line can say the arms started equal.
      const start = await readBits(sv);
      if (allTiles) sv.airAllTiles = true;
      lab.whirl(pushAt[0], pushAt[1], pushWidth, pushSpeed);
      lab.flush();
      await lab.step(1, over, true);
      // What says the arm was the plate the lines above measured: its air carried on the step the
      // push landed, in as many substeps as a timed turn of `small` takes. Each arm is a new
      // solver, so a bubble that did not take or an air kernel not yet built would leave two
      // plates with no air in them, which agree in every word and say nothing about skipping.
      const airAtPush = !!sv['airCarry'];
      const nAtPush = (await sv.readCarry())?.n ?? 0;
      await lab.step(sameSteps - 1, over, false);
      await sv['device'].queue.onSubmittedWorkDone();
      const end = await readBits(sv);
      return { start: start.bits, end: end.bits, nonZero: end.nonZero, n: nAtPush, air: airAtPush && !!sv['airCarry'] };
    };
    const differ = (x, y) => {
      const o = {};
      for (const f of sameFields) {
        // Words that differ, and any one side has that the other lacks.
        const both = Math.min(x[f].length, y[f].length);
        let diff = Math.abs(x[f].length - y[f].length);
        let first = -1;
        for (let i = 0; i < both; i++) {
          if (x[f][i] !== y[f][i]) {
            if (first < 0) first = i;
            diff++;
          }
        }
        o[f] = { diff, first, len: x[f].length };
      }
      return o;
    };
    const skipped = await arm(false);
    const again = await arm(false);
    const withNonZero = (d) => { for (const f of sameFields) d[f].nonZero = skipped.nonZero[f]; return d; };
    let moved = 0;
    for (let i = 0; i < skipped.end.dye.length; i++) {
      if (skipped.end.dye[i] !== skipped.start.dye[i]) moved++;
    }
    const same = {
      hasSwitch: hasAllTiles,
      repeatStart: differ(skipped.start, again.start),
      repeat: withNonZero(differ(skipped.end, again.end)),
      dyeNonZero: skipped.nonZero.dye,
      dyeMoved: moved,
      n: [skipped.n, again.n],
      air: [skipped.air, again.air],
    };
    if (hasAllTiles) {
      const forced = await arm(true);
      same.forcedStart = differ(skipped.start, forced.start);
      same.diffs = withNonZero(differ(skipped.end, forced.end));
      same.n.push(forced.n);
      same.air.push(forced.air);
    }

    // `edge`: the same question of bubbles that lie on the tiles' edges, over colour, and move.
    const edgeArm = async (allTiles) => {
      await lab.create(N, N);
      const sv = lab.solver();
      lab.dyeDisc(0.5, 0.5, 0.45, [0.2, 0.5, 0.9], 1);
      sv.addMix(0.45, 0.5, 0.3, { oil: 1 });
      lab.vel(0.5, 0.5, 0.3, [0, 0, 1, 0]);
      lab.flush();
      await lab.step(1, over, false);
      const put = (k) => sv.setBubbles(pack(edgeB.map(([x, y, r]) => [(x + k * edgeDrift[0]) / N, (y + k * edgeDrift[1]) / N, r / N])), edgeB.length, new Float32Array(4 * edgeB.length));
      put(0);
      await lab.step(1, over, false);
      const start = await readBits(sv);
      if (allTiles) sv.airAllTiles = true;
      lab.whirl(pushAt[0], pushAt[1], pushWidth, pushSpeed);
      lab.flush();
      let n = 0;
      let airSteps = 0;
      for (let k = 1; k <= edgeSteps; k++) {
        put(k);
        await lab.step(1, over, k === 1);
        if (sv['airCarry']) airSteps++;
        if (k === 1) n = (await sv.readCarry())?.n ?? 0;
      }
      const end = await readBits(sv);
      return { start: start.bits, end: end.bits, nonZero: end.nonZero, n, airSteps };
    };
    let edge = null;
    if (hasAllTiles) {
      const skip = await edgeArm(false);
      const all = await edgeArm(true);
      edge = { start: differ(skip.start, all.start), end: differ(skip.end, all.end), moved: differ(skip.start, skip.end), nonZero: skip.nonZero, n: [skip.n, all.n], airSteps: [skip.airSteps, all.airSteps] };
    }

    return { adapter: lab.adapter(), warm, times, ns, courants, flags, same, edge };
  }, {
    N,
    smallB: SMALL_BUBBLES,
    halfB: HALF_BUBBLES,
    turns: TURNS,
    pushAt: PUSH_AT,
    pushWidth: PUSH_WIDTH,
    pushSpeed: PUSH_SPEED,
    heatPatch: HEAT_PATCH,
    sameSteps: SAME_STEPS,
    sameFields: SAME_FIELDS,
    edgeB: EDGE_BUBBLES,
    edgeDrift: EDGE_DRIFT,
    edgeSteps: EDGE_STEPS,
  });

  await timeLab.close();
  timeLab = null;

  // ── 2. Separate instrumented lab for exact GPU cell counts ──
  countLab = await openLab({ software: true, tag: 'airoffair-count' });
  const countErrors = [];
  countLab.page.on('console', (m) => { if (/gpu error|device lost/i.test(m.text())) countErrors.push(m.text().slice(0, 200)); });
  countLab.page.on('pageerror', (e) => countErrors.push(String(e).slice(0, 200)));

  await countLab.page.addInitScript((targets) => {
    const targetSet = new Set(targets);
    const baseName = (label) => (label || '').split(':')[0];
    const LANES = 64;
    const MAX_SLOTS = 24;
    const statsMeta = {
      slots: new Map(), nextSlot: 0,
      bufs: new WeakMap(), layouts: new WeakMap(), pipes: new WeakMap(), bgls: new WeakMap(),
      passPipe: new WeakMap(), dispatches: new Map(),
      instrumented: [], errors: [],
    };
    window.__cgAirStats = statsMeta;

    const getBuf = (device) => {
      let b = statsMeta.bufs.get(device);
      if (!b) {
        const size = MAX_SLOTS * 4 * LANES * 4;
        b = {
          gpu: device.createBuffer({ label: 'cg air stats', size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }),
          read: device.createBuffer({ label: 'cg air stats read', size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
          size,
        };
        statsMeta.bufs.set(device, b);
      }
      return b;
    };
    const slotFor = (name) => {
      if (!statsMeta.slots.has(name)) {
        if (statsMeta.nextSlot >= MAX_SLOTS) throw new Error(`too many instrumented kernels (>${MAX_SLOTS})`);
        statsMeta.slots.set(name, statsMeta.nextSlot++);
      }
      return statsMeta.slots.get(name);
    };

    const findMainBounds = (code) => {
      const m = /@compute\s+@workgroup_size\([^)]*\)\s*fn\s+main\s*\(/.exec(code);
      if (!m) return null;
      let i = m.index + m[0].length;
      let pDepth = 1;
      while (i < code.length && pDepth > 0) {
        if (code[i] === '(') pDepth++;
        else if (code[i] === ')') pDepth--;
        i++;
      }
      const sig = code.slice(m.index + m[0].length, i - 1);
      const gidMatch = /@builtin\(\s*global_invocation_id\s*\)\s*(\w+)\s*:/.exec(sig);
      const gidName = gidMatch ? gidMatch[1] : null;
      const braceOpen = code.indexOf('{', i);
      if (braceOpen < 0) return null;
      let bDepth = 1;
      let j = braceOpen + 1;
      while (j < code.length && bDepth > 0) {
        if (code[j] === '{') bDepth++;
        else if (code[j] === '}') bDepth--;
        j++;
      }
      return { start: m.index, bodyStart: braceOpen + 1, bodyEnd: j - 1, gidName };
    };

    const instrument = (code, name, extraBinding, slot) => {
      const isBook = name.startsWith('airGive') || name.startsWith('airDonor');
      // Track any read of per-cell air textures (never a storage tile-mark buffer).
      const airTextures = new Map([
        ['airWas', 'f32'],
        ['airNow', 'f32'],
        ['airGive', 'f32'],
        ['airIn', 'f32'],
        ['airDon', 'f32'],
        ['airDon2', 'f32'],
      ]);
      const texDeclRe = /\bvar\s+(air\w*|\w+Air)\s*:\s*texture_2d<\s*(f32|u32|i32)\s*>/g;
      let tm;
      while ((tm = texDeclRe.exec(code))) airTextures.set(tm[1], tm[2]);
      let s = code;
      const usedTypes = new Set(['f32']);
      for (const [texName, scalar] of airTextures.entries()) {
        const loadRe = new RegExp(`textureLoad\\(\\s*${texName}\\s*,`, 'g');
        if (loadRe.test(s)) {
          usedTypes.add(scalar);
          const fnName = scalar === 'u32' ? 'cgLoadAirU' : scalar === 'i32' ? 'cgLoadAirI' : 'cgLoadAirF';
          s = s.replace(loadRe, `${fnName}(${texName},`);
        }
        const sampleRe = new RegExp(`texture(?:Sample\\w*|Gather\\w*)\\(\\s*${texName}\\s*,`);
        if (sampleRe.test(s)) statsMeta.errors.push(`uninstrumented texture sample of ${texName} in ${name}`);
      }
      if (isBook) s = s.replace(/textureStore\(/g, '{ cgDidStore = 1u; } textureStore(');
      const bounds = findMainBounds(s);
      if (!bounds || !bounds.gidName) {
        statsMeta.errors.push(`no main/global_invocation_id in ${name}`);
        return code;
      }
      const base = slot * 4 * LANES;
      const loadHelpers = [
        usedTypes.has('f32') ? 'fn cgLoadAirF(t: texture_2d<f32>, p: vec2i, l: i32) -> vec4f { cgDidAir = 1u; return textureLoad(t, p, l); }' : '',
        usedTypes.has('u32') ? 'fn cgLoadAirU(t: texture_2d<u32>, p: vec2i, l: i32) -> vec4u { cgDidAir = 1u; return textureLoad(t, p, l); }' : '',
        usedTypes.has('i32') ? 'fn cgLoadAirI(t: texture_2d<i32>, p: vec2i, l: i32) -> vec4i { cgDidAir = 1u; return textureLoad(t, p, l); }' : '',
      ].filter(Boolean).join('\n');
      const decl = `
@group(0) @binding(${extraBinding}) var<storage, read_write> cgAirStats: array<atomic<u32>>;
var<private> cgDidAir: u32 = 0u;
var<private> cgDidStore: u32 = 0u;
var<private> cgLane: u32 = 0u;
var<private> cgIn: u32 = 0u;
${loadHelpers}
fn cgFlush() {
  if (cgIn == 0u) { return; }
  atomicAdd(&cgAirStats[${base}u + cgLane], 1u);
  if (cgDidAir != 0u) { atomicAdd(&cgAirStats[${base + LANES}u + cgLane], 1u); }
  if (cgDidStore != 0u) { atomicAdd(&cgAirStats[${base + 2 * LANES}u + cgLane], 1u); }
}
`;
      // The fourth block holds one number a kernel: how many of its dispatches ran at all. The hook
      // below cannot tell, because the air kernels are dispatched indirectly: the solver encodes its
      // largest count of substeps every step (33 here) and the GPU sizes the unused ones to nothing,
      // so counting calls read 99 air gives where 27 ran (review of PR 2648, round two: with every
      // third give dropped in the engine the old count still read 66 against 27 wanted and `air`
      // passed). A dispatch of any size other than nothing always runs the invocation at the origin,
      // and only one, so counting that invocation counts the dispatches that ran, whatever part of
      // the plate a later build chooses to cover.
      const ranAt = base + 3 * LANES;
      const init = `\n  if (${bounds.gidName}.x == 0u && ${bounds.gidName}.y == 0u && ${bounds.gidName}.z == 0u) { atomicAdd(&cgAirStats[${ranAt}u], 1u); }\n  cgLane = (${bounds.gidName}.x & 7u) + ((${bounds.gidName}.y & 7u) << 3u);\n  cgIn = select(0u, 1u, ${bounds.gidName}.x < u32(S.n) && ${bounds.gidName}.y < u32(S.n));\n`;
      const body = s.slice(bounds.bodyStart, bounds.bodyEnd).replace(/\breturn\s*;/g, '{ cgFlush(); return; }');
      statsMeta.instrumented.push(name);
      return s.slice(0, bounds.start) + decl + s.slice(bounds.start, bounds.bodyStart) + init + body + '\n  cgFlush();\n' + s.slice(bounds.bodyEnd);
    };

    const origCreateBGL = GPUDevice.prototype.createBindGroupLayout;
    const origCreatePL = GPUDevice.prototype.createPipelineLayout;
    const origCreateSM = GPUDevice.prototype.createShaderModule;
    const origCreateCP = GPUDevice.prototype.createComputePipeline;
    const origCreateCPA = GPUDevice.prototype.createComputePipelineAsync;
    const origGetBGL = GPUComputePipeline.prototype.getBindGroupLayout;
    const origCreateBG = GPUDevice.prototype.createBindGroup;
    const origSetPipeline = GPUComputePassEncoder.prototype.setPipeline;
    const origDispatch = GPUComputePassEncoder.prototype.dispatchWorkgroups;
    const origDispatchInd = GPUComputePassEncoder.prototype.dispatchWorkgroupsIndirect;
    const origEnd = GPUComputePassEncoder.prototype.end;
    const pending = new Map();

    GPUDevice.prototype.createBindGroupLayout = function (desc) {
      const name = baseName(desc?.label);
      if (targetSet.has(name) && desc.entries) {
        const maxB = desc.entries.reduce((m, e) => Math.max(m, e.binding), -1);
        const extraBinding = maxB + 1;
        const slot = slotFor(name);
        pending.set(desc.label, { extraBinding, slot, name });
        const entries = [...desc.entries, { binding: extraBinding, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }];
        const bgl = origCreateBGL.call(this, { ...desc, entries });
        statsMeta.bgls.set(bgl, { extraBinding, slot, name });
        return bgl;
      }
      return origCreateBGL.call(this, desc);
    };
    GPUDevice.prototype.createPipelineLayout = function (desc) {
      const pl = origCreatePL.call(this, desc);
      const bgl0 = desc?.bindGroupLayouts?.[0];
      const info = bgl0 ? statsMeta.bgls.get(bgl0) : null;
      if (info) statsMeta.layouts.set(pl, info);
      return pl;
    };
    GPUDevice.prototype.createShaderModule = function (desc) {
      const name = baseName(desc?.label);
      if (targetSet.has(name) && desc?.code) {
        const info = pending.get(desc.label);
        if (info) {
          const code = instrument(desc.code, name, info.extraBinding, info.slot);
          const mod = origCreateSM.call(this, { ...desc, code });
          mod.getCompilationInfo().then((ci) => {
            for (const msg of ci.messages) {
              if (msg.type === 'error') statsMeta.errors.push(`${desc.label}: ${msg.lineNum}:${msg.linePos} ${msg.message}`);
            }
          });
          return mod;
        }
      }
      return origCreateSM.call(this, desc);
    };
    const tagPipe = (pipe, desc) => {
      const info = desc?.layout ? statsMeta.layouts.get(desc.layout) : null;
      if (info && pipe) statsMeta.pipes.set(pipe, info);
      return pipe;
    };
    GPUDevice.prototype.createComputePipeline = function (desc) { return tagPipe(origCreateCP.call(this, desc), desc); };
    GPUDevice.prototype.createComputePipelineAsync = async function (desc) { return tagPipe(await origCreateCPA.call(this, desc), desc); };
    GPUComputePipeline.prototype.getBindGroupLayout = function (idx) {
      const bgl = origGetBGL.call(this, idx);
      const info = statsMeta.pipes.get(this);
      if (idx === 0 && info) statsMeta.bgls.set(bgl, info);
      return bgl;
    };
    GPUDevice.prototype.createBindGroup = function (desc) {
      const info = desc?.layout ? statsMeta.bgls.get(desc.layout) : null;
      if (info && desc?.entries) {
        const b = getBuf(this);
        const entries = [...desc.entries, { binding: info.extraBinding, resource: { buffer: b.gpu } }];
        return origCreateBG.call(this, { ...desc, entries });
      }
      return origCreateBG.call(this, desc);
    };
    GPUComputePassEncoder.prototype.setPipeline = function (pipe) {
      statsMeta.passPipe.set(this, statsMeta.pipes.get(pipe) ?? null);
      return origSetPipeline.call(this, pipe);
    };
    GPUComputePassEncoder.prototype.dispatchWorkgroups = function (x, y = 1, z = 1) {
      const info = statsMeta.passPipe.get(this);
      if (info && x > 0 && y > 0 && z > 0) statsMeta.dispatches.set(info.name, (statsMeta.dispatches.get(info.name) ?? 0) + 1);
      return origDispatch.call(this, x, y, z);
    };
    GPUComputePassEncoder.prototype.dispatchWorkgroupsIndirect = function (buf, offset) {
      const info = statsMeta.passPipe.get(this);
      if (info) statsMeta.dispatches.set(info.name, (statsMeta.dispatches.get(info.name) ?? 0) + 1);
      return origDispatchInd.call(this, buf, offset);
    };
    GPUComputePassEncoder.prototype.end = function () {
      statsMeta.passPipe.delete(this);
      return origEnd.call(this);
    };
    window.__cgResetStats = (device) => {
      const b = getBuf(device);
      statsMeta.dispatches.clear();
      device.queue.writeBuffer(b.gpu, 0, new Uint32Array(b.size / 4));
    };
    window.__cgReadStats = async (device) => {
      const b = getBuf(device);
      const enc = device.createCommandEncoder();
      enc.copyBufferToBuffer(b.gpu, 0, b.read, 0, b.size);
      device.queue.submit([enc.finish()]);
      await b.read.mapAsync(GPUMapMode.READ);
      const u = new Uint32Array(b.read.getMappedRange().slice(0));
      b.read.unmap();
      const out = {};
      for (const [name, slot] of statsMeta.slots.entries()) {
        let inv = 0;
        let air = 0;
        let st = 0;
        const base = slot * 4 * LANES;
        for (let l = 0; l < LANES; l++) {
          inv += u[base + l];
          air += u[base + LANES + l];
          st += u[base + 2 * LANES + l];
        }
        // dispatches: the ones that ran (the origin's count); encoded: the calls the page made, empty ones included.
        const dispatches = u[base + 3 * LANES];
        const encoded = statsMeta.dispatches.get(name) ?? 0;
        if (inv > 0 || air > 0 || st > 0 || dispatches > 0 || encoded > 0) out[name] = { inv, air, st, dispatches, encoded };
      }
      return out;
    };
  }, ALL_AIR_KERNELS);
  await countLab.page.reload();
  await countLab.page.waitForFunction(() => window.labReady === true);

  const counted = await countLab.page.evaluate(async ({ N, smallB, halfB, pushAt, pushWidth, pushSpeed, heatPatch, targets }) => {
    const s0 = lab.look('classic').settings;
    const over = { ...s0, thinGap: 1, turbScale: 0, oilBodies: 1, bubbleClear: 1 };
    const pack = (bs) => {
      const a = new Float32Array(bs.length * 4);
      for (let i = 0; i < bs.length; i++) {
        a[i * 4] = bs[i][0]; a[i * 4 + 1] = bs[i][1]; a[i * 4 + 2] = bs[i][2]; a[i * 4 + 3] = 1;
      }
      return a;
    };
    const measure = async (bs, allTiles = undefined) => {
      await lab.create(N, N);
      const s = lab.solver();
      const device = s['device'];
      lab.dyeDisc(pushAt[0], pushAt[1], 0.20, [0.2, 0.5, 0.9], 1);
      s.addMix(pushAt[0], pushAt[1], 0.14, { oil: 1 });
      lab.vel(pushAt[0], pushAt[1], 0.14, [0, 0, heatPatch, 0]);
      if (bs.length) s.setBubbles(pack(bs), bs.length, new Float32Array(4 * bs.length));
      lab.flush();
      await lab.step(3, over, false);
      // Thrown on a plate that has already stepped, as the arm of `same` throws it: a switch read
      // only when a pipeline or a group is made would show its cover here from the first step and
      // do nothing in the arm, and the arms would then agree because both skipped.
      if (allTiles !== undefined && 'airAllTiles' in s) s.airAllTiles = allTiles;
      lab.whirl(pushAt[0], pushAt[1], pushWidth, pushSpeed);
      lab.flush();
      await device.queue.onSubmittedWorkDone();
      window.__cgResetStats(device);
      await lab.step(1, over, true);
      const c = await s.readCarry();
      const stats = await window.__cgReadStats(device);
      const failedKernels = targets.filter((k) => lab.failed(k));
      return { n: c?.n ?? 0, courant: c?.courant ?? 0, failedKernels, stats, hasAllTiles: 'airAllTiles' in s };
    };
    const none = await measure([]);
    const small = await measure(smallB);
    const half = await measure(halfB);
    const forcedSmall = small.hasAllTiles ? await measure(smallB, true) : null;
    return {
      none,
      small,
      half,
      forcedSmall,
      instrumented: [...new Set(window.__cgAirStats.instrumented)],
      errors: window.__cgAirStats.errors,
    };
  }, {
    N,
    smallB: SMALL_BUBBLES,
    halfB: HALF_BUBBLES,
    pushAt: PUSH_AT,
    pushWidth: PUSH_WIDTH,
    pushSpeed: PUSH_SPEED,
    heatPatch: HEAT_PATCH,
    targets: ALL_AIR_KERNELS,
  });

  await countLab.close();
  countLab = null;

  // ── 3. Print readings and judge every line ──
  const who = timed.adapter ? `${timed.adapter.vendor} ${timed.adapter.architecture}`.trim() : 'no adapter';
  console.log(`adapter: ${who} (grid ${N}², ${TURNS} interleaved turns)`);
  console.log(`small bubble: ${(100 * smallCov.cellFrac).toFixed(2)}% of cells, ${smallCov.tiles}/${smallCov.totalTiles} tiles (${(100 * smallCov.tileFrac).toFixed(2)}%, 1-cell border ${smallHalo.tiles}/${smallHalo.totalTiles} = ${(100 * smallHalo.tileFrac).toFixed(2)}%)`);
  console.log(`half-air plate: ${(100 * halfCov.cellFrac).toFixed(1)}% of cells, ${halfCov.tiles}/${halfCov.totalTiles} tiles (${(100 * halfCov.tileFrac).toFixed(1)}%)`);

  const allSub = (arr) => [...new Set(arr)].join('/');
  const nNone = median(timed.ns.none);
  const nSmall = median(timed.ns.small);
  const nHalf = median(timed.ns.half);
  const noneMed = median(timed.times.none);
  const smallMed = median(timed.times.small);
  const halfMed = median(timed.times.half);
  const ratios = timed.times.small.map((v, i) => v / timed.times.none[i]);
  const halfRatios = timed.times.half.map((v, i) => v / timed.times.none[i]);
  const halfPerSub = timed.times.half.map((v, i) => (
    timed.ns.half[i] > 0 && timed.ns.none[i] > 0
      ? (v / timed.ns.half[i]) / (timed.times.none[i] / timed.ns.none[i])
      : NaN
  ));
  const ratioMed = median(ratios);
  const ratioSpread = spread(ratios);
  const gapThird = Math.abs(ratioMed - TIME_BAR) / 3;
  const halfRatioMed = median(halfRatios);
  const halfRatioSpread = spread(halfRatios);
  const halfPerSubMed = median(halfPerSub);

  console.log(`substeps: none ${allSub(timed.ns.none)} (count ${counted.none.n}), small ${allSub(timed.ns.small)} (count ${counted.small.n}), half ${allSub(timed.ns.half)} (count ${counted.half.n})`);
  console.log(`step ms median: none ${noneMed.toFixed(1)}, small ${smallMed.toFixed(1)}, half ${halfMed.toFixed(1)}`);
  console.log(`small/none ratio: median ${ratioMed.toFixed(3)}, spread ${ratioSpread.toFixed(3)} [${ratios.map((x) => x.toFixed(2)).join(', ')}] (third of gap to ${TIME_BAR}: ${gapThird.toFixed(3)}; idle carried by GPU work count)`);
  console.log(`half/none ratio: median ${halfRatioMed.toFixed(3)}, spread ${halfRatioSpread.toFixed(3)} (per substep median ${halfPerSubMed.toFixed(3)}) [${halfRatios.map((x) => x.toFixed(2)).join(', ')}]`);

  check('the lab ran on software WebGPU with no GPU or shader errors',
    timed.adapter?.architecture === 'swiftshader' && !timeErrors.length && !countErrors.length && !counted.errors.length
      && !counted.small.failedKernels.length && !counted.half.failedKernels.length,
    `adapter ${who}, errors ${timeErrors.length + countErrors.length + counted.errors.length}, failed kernels ${counted.small.failedKernels.concat(counted.half.failedKernels).join(', ') || 'none'}`);

  check('the small bubble covers under 2% of 8x8 tiles and the half-air plate covers ~50% of cells',
    smallCov.tileFrac < SMALL_TILE_BAR && smallHalo.tileFrac < SMALL_TILE_BAR && halfCov.cellFrac >= 0.45 && halfCov.cellFrac <= 0.55,
    `small ${smallCov.tiles}/${smallCov.totalTiles} (${(100 * smallCov.tileFrac).toFixed(2)}%, 1-cell border ${(100 * smallHalo.tileFrac).toFixed(2)}%); half ${(100 * halfCov.cellFrac).toFixed(1)}% cells, ${halfCov.tiles}/${halfCov.totalTiles} tiles`);

  const fl = timed.flags;
  check('the plate runs thin gap with oil, heat and air active on the bubble plates only',
    fl.none.thinLive && fl.none.mixLive && fl.none.heatLive && !fl.none.airCarry
      && fl.small.thinLive && fl.small.mixLive && fl.small.heatLive && fl.small.airCarry
      && fl.half.thinLive && fl.half.mixLive && fl.half.heatLive && fl.half.airCarry,
    `none airCarry=${fl.none.airCarry}, small airCarry=${fl.small.airCarry}, half airCarry=${fl.half.airCarry}, mix=${fl.small.mixLive}, heat=${fl.small.heatLive}`);

  const halfSubOk = timed.ns.half.every((n) => n >= 3) && counted.half.n >= 3;
  const sameSub = timed.ns.none.every((n, i) => n === timed.ns.small[i]) && counted.none.n === counted.small.n && nNone >= 3 && counted.small.n >= 3 && halfSubOk;
  check('none and small take the same count of substeps (>= 3) and half takes >= 3 in every turn and in the count pass',
    sameSub,
    `none [${timed.ns.none.join(',')}], small [${timed.ns.small.join(',')}], half [${timed.ns.half.join(',')}]; count none=${counted.none.n} small=${counted.small.n} half=${counted.half.n}`);

  const noneTotalInv = Object.values(counted.none.stats).reduce((a, x) => a + x.inv + x.dispatches, 0);
  const missingInstr = CORE_AIR_KERNELS.filter((k) => !counted.instrumented.includes(k));
  check('the baseline runs no air kernels, and all 8 active air kernels are instrumented',
    noneTotalInv === 0 && missingInstr.length === 0,
    `none invocations and dispatches that ran ${noneTotalInv}; instrumented ${counted.instrumented.length} (${missingInstr.length ? `missing: ${missingInstr.join(', ')}` : 'all 8 core present'})`);

  const airSourceIssues = auditAirSources();
  check('every kernel in airDonor.ts, airCarry.ts and fluid.ts that reads an air texture is in the list',
    airSourceIssues.length === 0,
    airSourceIssues.length ? airSourceIssues.join('; ') : `all air texture kernels listed (${ALL_AIR_KERNELS.length} thin-gap, ${OLD_PLATE_AIR_KERNELS.length} old-plate)`);

  // Print per-kernel cell counts for small and half, scaled by plate cells * expected dispatches.
  const activeNames = [...new Set([...Object.keys(counted.small.stats), ...Object.keys(counted.half.stats)])].sort();
  console.log('  GPU cell counts over expected plate cells (small / half):');
  for (const name of activeNames) {
    const sm = counted.small.stats[name] ?? { inv: 0, air: 0, st: 0, dispatches: 0 };
    const hf = counted.half.stats[name] ?? { inv: 0, air: 0, st: 0, dispatches: 0 };
    const smCells = expectedCells(name, counted.small.n, smallWidest, sm.dispatches);
    const hfCells = expectedCells(name, counted.half.n, halfWidest, hf.dispatches);
    const smExpD = expectedDispatches(name, counted.small.n, smallWidest);
    const hfExpD = expectedDispatches(name, counted.half.n, halfWidest);
    const smA = smCells ? `${(100 * sm.air / smCells).toFixed(2)}%` : 'n/a';
    const smS = smCells ? `${(100 * sm.st / smCells).toFixed(2)}%` : 'n/a';
    const hfA = hfCells ? `${(100 * hf.air / hfCells).toFixed(2)}%` : 'n/a';
    const hfS = hfCells ? `${(100 * hf.st / hfCells).toFixed(2)}%` : 'n/a';
    const stText = isBookkeeping(name) ? ` stores ${smS}/${hfS}` : '';
    console.log(`    ${name}: ran ${sm.dispatches}/${hf.dispatches} dispatches (exp ${smExpD}/${hfExpD}; ${sm.encoded}/${hf.encoded} encoded), inv ${sm.inv}/${hf.inv} (exp ${smCells}/${hfCells}), airReads ${smA}/${hfA}${stText}`);
  }

  // Judge `idle`: unconditionally carried by GPU cell count on SwiftShader
  // (time is still printed above; SwiftShader's spread exceeds gap/3 and even
  // an immediate tile early-exit still reads ~2.5x on SwiftShader).
  const missingSmall = CORE_AIR_KERNELS.filter((k) => !(counted.small.stats[k]?.inv > 0));
  const smallReadFracs = activeNames.map((k) => {
    const sm = counted.small.stats[k];
    const cells = expectedCells(k, counted.small.n, smallWidest, sm?.dispatches ?? 0);
    return {
      k,
      air: sm && cells > 0 ? sm.air / cells : 1,
      st: sm && cells > 0 ? sm.st / cells : 1,
      cells,
    };
  });
  const idleCountOk = missingSmall.length === 0 && smallReadFracs.every((r) => r.cells > 0 && r.air <= SMALL_TILE_BAR && (!isBookkeeping(r.k) || r.st <= SMALL_TILE_BAR));
  const idleKnown = UNSKIPPED_TODAY.every((k) => {
    const sm = counted.small.stats[k];
    const cells = expectedCells(k, counted.small.n, smallWidest, sm?.dispatches ?? 0);
    return sm && sm.inv > 0 && cells > 0 && sm.air / cells > 0.95 && (!isBookkeeping(k) || sm.st / cells > 0.95);
  });
  const idleSummary = smallReadFracs
    .filter((r) => r.cells <= 0 || r.air > SMALL_TILE_BAR || (isBookkeeping(r.k) && r.st > SMALL_TILE_BAR))
    .map((r) => `${r.k} ${r.cells > 0 ? `${(100 * Math.max(r.air, isBookkeeping(r.k) ? r.st : 0)).toFixed(1)}%` : 'n/a'}`)
    .join(', ');
  owedCheck(
    'idle',
    `idle: on small (${(100 * smallCov.tileFrac).toFixed(2)}% tiles), every air kernel works on <= ${100 * SMALL_TILE_BAR}% of plate cells (time ratio ${ratioMed.toFixed(3)}, spread ${ratioSpread.toFixed(3)})`,
    idleCountOk,
    idleKnown,
    idleCountOk
      ? `max air share ${(100 * Math.max(...smallReadFracs.map((r) => Math.max(r.air, isBookkeeping(r.k) ? r.st : 0)))).toFixed(2)}%, time ratio ${ratioMed.toFixed(3)} (spread ${ratioSpread.toFixed(3)})`
      : `time ratio ${ratioMed.toFixed(3)} (spread ${ratioSpread.toFixed(3)}, gap/3 ${gapThird.toFixed(3)}); active past ${100 * SMALL_TILE_BAR}%: ${idleSummary || (missingSmall.length ? `missing ${missingSmall.join(', ')}` : 'none')}`,
  );

  // Judge `air` (control): half-air plate has valid substeps, is slower than none by more than small's spread, dispatches every expected pass, and executes real air work.
  const halfSubValid = timed.ns.half.every((n) => n >= 1) && counted.half.n >= 1 && timed.ns.none.every((n) => n >= 1) && counted.none.n >= 1;
  const halfRate = nHalf === nNone ? halfRatioMed : halfPerSubMed;
  const halfTimeOk = halfSubValid && Number.isFinite(halfRate) && halfRate - 1 > ratioSpread;
  const halfWorkFracs = CORE_AIR_KERNELS.map((k) => {
    const hf = counted.half.stats[k];
    const sm = counted.small.stats[k];
    const hfExpD = expectedDispatches(k, counted.half.n, halfWidest);
    const hfCells = hfExpD > 0 ? PLATE_CELLS * hfExpD : 0;
    const hfDisp = hf?.dispatches ?? 0;
    const hfAir = hf && hfCells > 0 ? hf.air / hfCells : 0;
    const hfSt = hf && hfCells > 0 ? hf.st / hfCells : 0;
    const smAir = sm?.air ?? 0;
    const smSt = sm?.st ?? 0;
    const book = isBookkeeping(k);
    // Exactly, now that the count is of dispatches that ran: the shares below divide by the cells
    // expected, so a kernel run twice over half its tiles would read as one run over all of them.
    const smExpD = expectedDispatches(k, counted.small.n, smallWidest);
    const dispOk = hfExpD > 0 && hfDisp === hfExpD && (sm?.dispatches ?? 0) === smExpD;
    return {
      k,
      hfAir,
      hfSt,
      hfDisp,
      hfExpD,
      dispOk,
      ok: !!hf && hf.inv > 0 && dispOk && hfAir >= HALF_WORK_BAR && (!book || hfSt >= HALF_WORK_BAR) && smAir > 0 && (!book || smSt > 0),
    };
  });
  const halfWorkBad = halfWorkFracs.filter((r) => !r.ok);
  check(
    `air: half-air (${(100 * halfCov.cellFrac).toFixed(1)}% cells) is slower than none by more than small's spread and runs air work on >= ${100 * HALF_WORK_BAR}% of plate cells`,
    halfTimeOk && halfWorkBad.length === 0,
    `${halfSubValid ? `half/none ${halfRate.toFixed(3)} (margin ${(halfRate - 1).toFixed(3)} vs small spread ${ratioSpread.toFixed(3)}${nHalf !== nNone ? ', per substep' : ''})` : `half substeps invalid (turns [${timed.ns.half.join(',')}], count ${counted.half.n})`}; work ${halfWorkBad.length ? `bad: ${halfWorkBad.map((r) => `${r.k} half=${(100 * r.hfAir).toFixed(1)}%/${(100 * r.hfSt).toFixed(1)}% ran=${r.hfDisp}/${r.hfExpD} (small ${counted.small.stats[r.k]?.dispatches ?? 0}/${expectedDispatches(r.k, counted.small.n, smallWidest)})`).join(', ')}` : `all ${CORE_AIR_KERNELS.length} kernels >= ${(100 * Math.min(...halfWorkFracs.map((r) => isBookkeeping(r.k) ? Math.min(r.hfAir, r.hfSt) : r.hfAir))).toFixed(1)}% and small > 0`}`,
  );

  // The setup line `same` stands on, judged with or without the switch: the skipping arm, made
  // twice from nothing by the same calls, starts equal and ends equal in every word. Were it
  // red, a difference between the arms of `same` would say nothing about skipping tiles; and a
  // plate that is all zeros or never moved would agree with itself for no reason, so both are asked.
  const wordsOf = (d) => Object.entries(d).filter(([, v]) => v.diff !== 0);
  const repeatStartBad = wordsOf(timed.same.repeatStart);
  const repeatBad = wordsOf(timed.same.repeat);
  const repeatZero = Object.entries(timed.same.repeat).filter(([, d]) => !(d.len > 0 && d.nonZero > 0)).map(([f]) => f);
  const armsLive = timed.same.air.every((a) => a) && timed.same.n.every((n) => n === nSmall);
  const repeatOk = armsLive && repeatStartBad.length === 0 && repeatBad.length === 0 && repeatZero.length === 0 && timed.same.dyeMoved > 0;
  const listWords = (l) => l.map(([f, d]) => `${f} ${d.diff}/${d.len} (first ${d.first})`).join(', ');
  check(
    `setup: the skipping arm run twice (two fresh small plates, ${SAME_STEPS} steps) agrees bit for bit in ${SAME_FIELDS.join(', ')}`,
    repeatOk,
    repeatOk
      ? `0 differing words at the start and after ${SAME_STEPS} steps (non-zero: ${SAME_FIELDS.map((f) => `${f}=${timed.same.repeat[f].nonZero}`).join(', ')}; dye moved ${timed.same.dyeMoved}; air carried in every arm, ${timed.same.n.join('/')} substeps at the push)`
      : !armsLive
        ? `an arm is not the small plate measured above: air carried ${timed.same.air.join('/')}, substeps at the push ${timed.same.n.join('/')} (a timed turn takes ${nSmall})`
        : repeatStartBad.length
        ? `the two plates differ before the push: ${listWords(repeatStartBad)}`
        : repeatBad.length
          ? `differing after ${SAME_STEPS} steps: ${listWords(repeatBad)}`
          : repeatZero.length
            ? `zero compared field: ${repeatZero.join(', ')}`
            : 'dye did not move',
  );

  // Judge `same`: bit-for-bit equality over 30 steps through solver.airAllTiles.
  if (!timed.same.hasSwitch) {
    owedCheck(
      'same',
      `same: after ${SAME_STEPS} steps of small, skipping tiles without air gives the same bits as treating every tile as holding air`,
      false,
      !idleCountOk,
      idleCountOk
        ? `idle already passes, so skipping shipped without lab switch solver.airAllTiles (boolean on WebGPUFluid, default false; true treats every 8x8 tile as holding air)`
        : `lab switch solver.airAllTiles is not there today: the build adds it (boolean on WebGPUFluid, default false; true treats every 8x8 tile as holding air)`,
    );
  } else {
    const diffList = Object.entries(timed.same.diffs).filter(([, d]) => d.diff !== 0);
    const zeroFields = Object.entries(timed.same.diffs).filter(([, d]) => !(d.len > 0 && d.nonZero > 0)).map(([f]) => f);
    const forcedBad = CORE_AIR_KERNELS.filter((k) => {
      const f = counted.forcedSmall?.stats[k];
      const expD = expectedDispatches(k, counted.forcedSmall?.n ?? 0, smallWidest);
      const cells = expD > 0 ? PLATE_CELLS * expD : 0;
      return !f || f.inv <= 0 || expD <= 0 || f.dispatches !== expD || cells <= 0 || f.air / cells <= 0.95 || (isBookkeeping(k) && f.st / cells <= 0.95);
    }).map((k) => {
      const f = counted.forcedSmall?.stats[k];
      const expD = expectedDispatches(k, counted.forcedSmall?.n ?? 0, smallWidest);
      const cells = PLATE_CELLS * Math.max(1, expD);
      return `${k} (ran ${f?.dispatches ?? 0}/${expD}, air ${(100 * (f?.air ?? 0) / cells).toFixed(1)}%, stores ${(100 * (f?.st ?? 0) / cells).toFixed(1)}%)`;
    });
    const forcedStartBad = wordsOf(timed.same.forcedStart);
    const ok = repeatOk && forcedStartBad.length === 0 && diffList.length === 0 && zeroFields.length === 0 && timed.same.dyeMoved > 0 && forcedBad.length === 0;
    owedCheck(
      'same',
      `same: after ${SAME_STEPS} steps of small, skipping tiles without air gives the same bits as solver.airAllTiles = true`,
      ok,
      false,
      ok
        ? `0 differing bits across ${SAME_FIELDS.join(', ')} (non-zero: ${SAME_FIELDS.map((f) => `${f}=${timed.same.diffs[f].nonZero}`).join(', ')}, dye moved ${timed.same.dyeMoved}; airAllTiles=true hit >95% of plate cells in all ${CORE_AIR_KERNELS.length} kernels)`
        : !repeatOk
          ? 'the setup line above is red (an arm without its air, or the skipping arm not agreeing with itself), so the arms cannot be compared'
          : forcedBad.length
            ? `airAllTiles=true did not force every tile on: ${forcedBad.join(', ')}${diffList.length ? `; differing: ${listWords(diffList)}` : ''}`
            : forcedStartBad.length
              ? `the arms differ before the switch is thrown: ${listWords(forcedStartBad)}`
              : diffList.length
                ? `differing: ${listWords(diffList)}`
                : zeroFields.length
                  ? `zero compared field: ${zeroFields.join(', ')}`
                  : 'dye did not move',
    );
  }

  // `edge`: judged only where there is a mark to judge; without the switch `same` says so above.
  if (timed.edge) {
    const e = timed.edge;
    // The film's cells that lie on a tile's side, with no air in the cell across it: what the mark's border reads are for.
    const filled = (x, y) => EDGE_BUBBLES.some(([cx, cy, r]) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r);
    let onEdge = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!filled(x, y)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (((x >> 3) !== ((x + dx) >> 3) || (y >> 3) !== ((y + dy) >> 3)) && !filled(x + dx, y + dy)) onEdge++;
      }
    }
    const startBad = wordsOf(e.start);
    const endBad = wordsOf(e.end);
    const still = SAME_FIELDS.filter((f) => !(e.nonZero[f] > 0) || e.moved[f].diff === 0);
    const live = onEdge > 0 && e.airSteps.every((k) => k === EDGE_STEPS) && e.n[0] >= 3 && e.n[0] === e.n[1];
    check(
      `edge: after ${EDGE_STEPS} steps of bubbles drifting over tile edges through colour, skipping tiles without air gives the same bits as solver.airAllTiles = true`,
      live && startBad.length === 0 && still.length === 0 && endBad.length === 0,
      `${onEdge} bubble cells lie on a tile's side with no air across it; air carried on ${e.airSteps.join('/')} steps, ${e.n.join('/')} substeps at the push; ${startBad.length ? `the plates differ before the switch: ${listWords(startBad)}` : still.length ? `empty or never moved: ${still.join(', ')}` : endBad.length ? `differing: ${listWords(endBad)}` : `0 differing bits across ${SAME_FIELDS.join(', ')}`}`,
    );
  }
} catch (err) {
  check('the lab ran', false, err instanceof Error ? err.message.slice(0, 300) : String(err));
} finally {
  await timeLab?.close();
  await countLab?.close();
}

console.log(`\n${passed} passed, ${failed} failed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
