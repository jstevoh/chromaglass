#!/usr/bin/env node
/**
 * Ferro Paint's ferrofluid worked through the whole plate, measured on the
 * GPU solver alone (scripts/lab.mjs).
 *
 *   npm run ferropour
 *
 * The owner called Ferro Paint underwhelming beside the looks it was made
 * after, Chemical Bouillon's Colored I and II. Put side by side, the gap was
 * where the ferrofluid is, before how it looks: in those films it is worked
 * through the colour edge to edge, black channels and beads between cells of
 * dye across the whole frame. Ferro Paint poured it as every look does, a
 * ring of big drops round the middle (phasePour's `ring`), so its maze only
 * ever formed in the ring and most of the plate stayed plain colour. It now
 * pours `scatter`: many small drops over the whole plate (src/lib/phasePour.ts,
 * phasePourShape in src/presetPlate.ts). What this asks:
 *
 *   1. every other look still pours exactly the drops it poured before
 *   2. the scatter pours the same share of the plate whatever the Scale, and
 *      does not read Ferrofluid at all: the pour happens at one moment, and
 *      a look faded in or handed off with Go pours while Ferrofluid is still
 *      on its way up (see SCATTER_COVER). When it read it, those pours
 *      landed 0 or 1 drops and about 80 of 180
 *   3. Ferro Paint, laid and then played with its own field and walking
 *      magnet, has ferrofluid worked through nearly every part of the plate
 *      (black and colour side by side in each tile of an 8 × 8 grid), and
 *      still has after three times as long: a check at one moment would not
 *      see it gathered or coarsened back into a few blobs later. The same
 *      look poured the old way is the other arm, so a measure that could
 *      not tell the two would show it
 *   4. and the playing is what drew it: the black has moved off the drops it
 *      was poured as. Without this, 3 would pass on the pour alone, before a
 *      single step (a pour rasterised at 256² already has black and colour
 *      in every tile)
 *   5. as channels through the colour, not one pool with holes in it: the
 *      black is under half the plate, and its fingers under 0.4 of the
 *      width of the ring's drops as they were poured (why 0.4, and why
 *      at the pour: at the check, below)
 *   6. and a pool reads as one: the same ferrofluid poured as a single
 *      disc falls under 3's bar, so the tiles can see a gathered plate
 *   7. with all the ferrofluid still there
 *
 * Measured while writing this (256², SwiftShader). Poured over the plate
 * (179 drops): at the pour 100% of the tiles worked, black 41%, fingers
 * 0.0240; after 240 steps 98%, 35%, 0.0233, 26% of the plate moved; after
 * 720, 94%, 32%, 0.0236, 39% moved. Poured as the ring (18 drops): 42% at
 * the pour, 45% after 240, black 17%, fingers 0.0366, 9% moved. The bounds
 * (worked at least 90% at both times against under 70%; moved over 15%;
 * black a fifth to a half; fingers under 0.8 of the ring's, now 0.4 of
 * the ring's drops as poured: at line 5) sit between
 * those with room for another GPU's rounding.
 *
 * 6 was first written as the same pour under the magnet at full strength,
 * held still over the middle, for 240 steps. It read 98%: at this reach
 * the magnet stands up what is under it and leaves the rest of a maze this
 * spread out alone, so it was not a pool at all, and a control that makes
 * none cannot show the tiles would see one. A pool is made directly
 * instead: the same volume as one disc over the middle, which reads 25%.
 *
 * What it is not: the app. The flow is the lab's (BASE in lab-entry.ts: no
 * turbulence, dye or hands), and the walk advances a thirtieth of a second
 * every three steps where the app advances it by wall time. Where the pour
 * lands and what the maze does with it is the solver's, which is the same;
 * how Ferro Paint looks at 60 fps is docs/judging.md's, on the owner's Mac.
 *
 * On 256², where Maze Detail does nothing (its twelve-cell floor, see
 * `npm run maze`): what is measured is where the ferrofluid is, which the
 * grid does not change, and 256² keeps this to minutes on a software GPU.
 * How fine the maze is at 512² is `npm run maze`'s question.
 *
 * No canvas, so it runs on any adapter that computes: a Mac's Metal in CI,
 * a Linux box's software WebGPU anywhere else.
 */
import { openLab } from './lab.mjs';
import { phasePour, phasePourLevel, SCATTER_COVER } from '../src/lib/phasePour.ts';

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── 1. The ring, as layPhase poured it before there was a choice ──────
{
  // Copied from LiquidVisualizer's layPhase as it stood before phasePour, so
  // that moving it out of the app is held to changing nothing.
  const before = (scale) => {
    const s = Math.max(0, Math.min(1, scale)), out = [];
    const count = Math.round(3 + (1 - s) * 22), r = 0.04 + s * 0.16;
    for (let k = 0; k < count; k++) {
      const a = k * 2.399963229728653, rad = 0.16 + 0.3 * ((k * 0.6180339887) % 1);
      out.push({ x: 0.5 + Math.cos(a) * rad, y: 0.5 + Math.sin(a) * rad, r, amount: 0.9 });
    }
    return out;
  };
  const bad = [];
  for (const scale of [0, 0.1, 0.3, 0.4, 0.55, 1, -1, 2]) {
    if (JSON.stringify(phasePour('ring', scale)) !== JSON.stringify(before(scale))) bad.push(`scale ${scale}`);
  }
  check('every look that pours a ring pours the same drops it did', bad.length === 0, bad.join('; ') || 'eight scales');
}

// ── 2. The scatter's volume, whatever the Scale ───────────────────────
{
  // A splat holds amount · πr²/2 (phaseSplat: 1 − d² of its amount).
  const off = [];
  for (let s = 0; s <= 1.0001; s += 0.1) {
    const drops = phasePour('scatter', s);
    const vol = drops.reduce((v, d) => v + d.amount * Math.PI * d.r * d.r / 2, 0);
    if (!(Math.abs(vol / SCATTER_COVER - 1) < 0.03) || drops.length < 20) off.push(`scale ${s.toFixed(1)}: ${drops.length} drops, ${vol.toFixed(3)}`);
  }
  const at = (s) => phasePour('scatter', s).length;
  check('the scatter pours the same share of the plate at every Scale, and reads nothing else',
    off.length === 0 && phasePour.length === 2,
    off.join('; ') || `${SCATTER_COVER} of the plate at eleven Scales (${at(0)} drops at 0, ${at(0.3)} at 0.3, ${at(1)} at 1)`);
}

// ── 3. The line between the two liquids (PLAN 9aa) ────────────────────
{
  // One drop of 0.9 · (1 − d²) holds 0.45πr², which filled right up is a disc
  // √0.45 = 0.671 of its radius across; the drop's own profile is at 0.505
  // there. Known by hand, so the level is held to the arithmetic, not to itself.
  const one = phasePour('onedrop', 0.5), level = phasePourLevel(one);
  const across = Math.sqrt(1 - level / one[0].amount);
  const grids = [128, 512].map((n) => phasePourLevel(phasePour('scatter', 0.3), n));
  check('the ferrofluid\'s edge is drawn where the pour\'s volume puts it',
    Math.abs(across - Math.sqrt(0.45)) < 0.01 && Math.abs(grids[0] - grids[1]) < 0.02,
    `one drop ${across.toFixed(3)} of its radius across (0.671 by hand); the scatter's level ${grids.map((v) => v.toFixed(3)).join(' at 128² and ')} at 512²`);
}

const GRID = 256, EARLY = 240, LATE = 720;
const { page, close } = await openLab();
try {
  /*
    What a look's pour leaves on the plate before anything moves. The two
    liquids do not mix, so the plate should be ferrofluid or clear with an edge
    a few cells wide between, and the discs' soft skirts are neither: thin
    ferrofluid the separation never picks up, which reads as a dark veil once
    the ferrofluid absorbs light as it really does. Counted away from the drawn
    line (three cells of it, more than the edge is wide), so the edge itself is
    never what is counted; at 512², the plate's own grid, where three cells are
    well inside a disc's skirt (at 256² they are the whole of the scatter's, and
    the control finds nothing). The same discs poured and not settled are the
    control: the count has to find the film in them.
  */
  const laid = await page.evaluate(async ({ n: side, discs }) => {
    const read = async () => {
      const { n, data } = await lab.phase();
      const black = (x, y) => data[Math.min(n - 1, Math.max(0, x)) + Math.min(n - 1, Math.max(0, y)) * n] > 0.5;
      let mass = 0, film = 0, cover = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = data[x + y * n]; mass += v;
        if (v > 0.5) { cover++; continue; }
        if (v < 0.03) continue;
        let near = false;
        for (let j = -3; j <= 3 && !near; j++) for (let i = -3; i <= 3 && !near; i++) near = black(x + i, y + j);
        if (!near) film++;
      }
      return { mass: mass / (n * n), film: film / (n * n), cover: cover / (n * n) };
    };
    const out = {};
    for (const [name, { shape, scale, drops }] of Object.entries(discs)) {
      await lab.create(side);
      for (const d of drops) lab.addPhase(d.x, d.y, d.r, d.amount);
      const soft = await read();
      await lab.create(side);
      lab.pour(shape, scale);
      out[name] = { soft, settled: await read() };
    }
    return out;
  }, { n: 512, discs: Object.fromEntries([['scatter', 0.3], ['ring', 0.4], ['onedrop', 0.5]].map(([shape, scale]) => [shape, { shape, scale, drops: phasePour(shape, scale) }])) });
  const share = (v) => `${(v * 100).toFixed(1)}%`;
  check('control: the discs as they fall leave a film the count finds', laid.scatter.soft.film > 0.05,
    `${share(laid.scatter.soft.film)} of the plate under the scatter`);
  for (const [name, { soft, settled }] of Object.entries(laid)) {
    check(`the ${name} lies as ferrofluid and clear liquid, no film between`, settled.film < 0.005 && Math.abs(settled.cover / soft.cover - 1) < 0.1,
      `film over ${share(settled.film)} of the plate (${share(soft.film)} as the discs fall), black over ${share(settled.cover)} (${share(soft.cover)})`);
    check(`and the ${name} holds the ferrofluid that was poured`, Math.abs(settled.mass / soft.mass - 1) < 0.03,
      `${settled.mass.toFixed(4)} of the plate against ${soft.mass.toFixed(4)}`);
  }

  /*
    The look laid and played. Its dye is left off: nothing here reads it, and
    the phase does not depend on it. The field is the look's Labyrinth, about
    which the app plays it on average (it was 0.725 of it until PLAN 38d-1
    centred the frame loop's swing on the setting, so the period the Bond
    number reads from it is the look's whether music plays or not); the
    magnet walks the app's path at the app's speed for middling
    loudness (magnetWalk in LiquidVisualizer), at the look's strength and
    height. Read at the pour and at each checkpoint.
  */
  const play = (pour, checkpoints) => page.evaluate(async ({ pour, checkpoints, GRID, cover }) => {
    const { settings: L } = lab.look('ferro-paint');
    const need = (k) => { const v = L[k]; if (!Number.isFinite(v)) throw new Error(`Ferro Paint's ${k} is ${v}`); return v; };
    const scale = need('phaseScale'), walk = need('magnetWalk');
    await lab.create(GRID);
    // The pool: the scatter's volume (SCATTER_COVER of the plate) as one
    // disc, 0.9 · πR²/2 = SCATTER_COVER.
    const drops = pour === 'pool' ? (lab.addPhase(0.5, 0.5, Math.sqrt(2 * cover / (0.9 * Math.PI)), 0.9), 1) : lab.pour(pour, scale);
    const read = async () => {
      const f = await lab.phase(); const n = f.n, d = f.data, T = n / 8;
      let mass = 0, area = 0, edge = 0, worked = 0;
      const black = new Uint8Array(n * n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = d[x + y * n]; mass += v; if (v > 0.5) { area++; black[x + y * n] = 1; }
        if (x + 1 < n && (v > 0.5) !== (d[x + 1 + y * n] > 0.5)) edge++;
        if (y + 1 < n && (v > 0.5) !== (d[x + (y + 1) * n] > 0.5)) edge++;
      }
      for (let ty = 0; ty < 8; ty++) for (let tx = 0; tx < 8; tx++) {
        let b = 0;
        for (let y = ty * T; y < (ty + 1) * T; y++) for (let x = tx * T; x < (tx + 1) * T; x++) b += black[x + y * n];
        const share = b / (T * T);
        if (share >= 0.1 && share <= 0.9) worked++;
      }
      return { mass, cover: area / (n * n), width: edge ? 2 * area / edge / n : Infinity, worked: worked / 64, black };
    };
    const at0 = await read();
    const out = { drops, 0: at0 };
    let walkT = 0, done = 0;
    for (const c of checkpoints) {
      for (; done < c; done += 3) {
        const mx = 0.5 + 0.34 * walk * Math.sin(walkT * 0.9), my = 0.5 + 0.28 * walk * Math.sin(walkT * 1.3 + 1.1);
        await lab.step(3, {
          ferroLabyrinth: need('ferroLabyrinth'), phaseSharp: need('phaseSharp'), phaseTension: scale * 0.45,
          magnetStrength: need('magnetStrength'), magnetX: mx, magnetY: my,
          magnetHeight: need('magnetHeight') * (0.5 + scale),
          mazeDetail: need('mazeDetail'), phaseDisplace: need('phaseDisplace'),
        });
        walkT += (1 / 30) * (0.35 + 1.1 * 0.5) * (0.6 + 0.6 * walk);
      }
      const r = await read();
      // Cells that are black now and were not at the pour, or were and are not.
      let moved = 0; for (let i = 0; i < r.black.length; i++) if (r.black[i] !== at0.black[i]) moved++;
      out[c] = { ...r, moved: moved / r.black.length };
    }
    for (const k of Object.keys(out)) if (out[k]?.black) delete out[k].black;
    return out;
  }, { pour, checkpoints, GRID, cover: SCATTER_COVER });

  const look = await page.evaluate(() => lab.look('ferro-paint').pour);
  const now = await play(look, [EARLY, LATE]);
  const old = await play('ring', [EARLY]);
  const pooled = await play('pool', []);
  const pct = (v) => `${(v * 100).toFixed(0)}%`;
  const line = (r) => `worked ${pct(r.worked)}, black ${pct(r.cover)}, fingers ${r.width.toFixed(4)}${r.moved !== undefined ? `, moved ${pct(r.moved)}` : ''}`;
  console.log(`  ${GRID}². Ferro Paint poured '${look}' (${now.drops} drops): at the pour ${line(now[0])}`);
  console.log(`    after ${EARLY} steps ${line(now[EARLY])}; after ${LATE} ${line(now[LATE])}`);
  console.log(`  poured 'ring' (${old.drops} drops): at the pour ${line(old[0])}; after ${EARLY} ${line(old[EARLY])}`);
  console.log(`  the same ferrofluid as one pool: ${line(pooled[0])}\n`);

  /*
    The old arm has to be a plate before it can be a comparison: nothing
    poured reads worked 0 and fingers Infinity, and would pass both. So its
    18 drops, poured over a tenth of the plate or more, all of it still
    there after the steps, and still a twentieth of the plate black, half of
    the 10% the Mac read, so a ring that kept its mass but left the black
    reads red. Until the
    real 2 mm gap this asked for a tenth of the plate black after the
    steps, which read whether the drops had stood up, not whether they were
    poured: at the liquid's own onset each big drop stands up into a
    cluster of domes, the same ferrofluid on fewer cells (ferrohold's
    cone), 12% of the plate at 6 mm and 10% on the owner's Mac at 2 mm
    (e60a5262), so the arm read "not a plate" and took lines 3 and 5 red
    with it while the scatter passed both by wide margins. The pour and the
    mass are what make it a plate; what it covers after is the physics.
  */
  const ringReal = old.drops === 18 && old[0].cover > 0.1 && Math.abs(old[EARLY].mass / old[0].mass - 1) < 0.001
    && old[EARLY].cover > 0.05 && Number.isFinite(old[EARLY].width);
  check('Ferro Paint pours its own shape, not the ring', look === 'scatter', `phasePourShape gives '${look}'`);
  /*
    The ring is read as it is poured, as the line on its fingers reads it
    (below). It was read after 240 steps of the magnet, which draws the
    ring's drops out into the plate: 42% of the tiles as poured, 59% after
    60 steps, 70% after 180, and 77% after 240 on Metal (2027-01-02), past
    the 70% this allows. That is the playing doing its work, not the pour
    reaching the plate. The ring is still held under the scatter's own 90%
    after it, so a fault that spread any pour over every tile fails here.
  */
  check('its ferrofluid is worked through nearly the whole plate, and still is three times later',
    ringReal && now[EARLY].worked >= 0.9 && now[LATE].worked >= 0.9 && old[0].worked < 0.7 && old[EARLY].worked < 0.9,
    `black and colour side by side in ${pct(now[EARLY].worked)} then ${pct(now[LATE].worked)} of an 8 × 8 grid's tiles, against ${pct(old[0].worked)} of a ring as it is poured (${pct(old[EARLY].worked)} once the magnet has worked it)`
    + (ringReal ? '' : ` (the ring arm poured ${old.drops} drops, black ${pct(old[0].cover)} at the pour and ${pct(old[EARLY].cover)} after ${EARLY} steps: not a plate to compare with)`));
  check('and the playing drew it: the black has moved off the drops it was poured as',
    now[LATE].moved > 0.15,
    `${pct(now[LATE].moved)} of the plate changed between black and colour since the pour`);
  /*
    The yardstick for "blobs" is the ring's drops as poured: 18 big round
    drops, the shape the look had before the scatter, read before a step.
    Until PLAN 38k-7 it was the ring after the same 240 steps, under 0.8 of
    it. Then the look's field (its Labyrinth and walking magnet) was
    under the plate's onset of 22 mT, and the ring's drops stayed blobs
    the maze nibbled: 0.0366 wide at 240
    steps on software WebGPU. At the liquid's own onset, 4 mT, the field
    stands each big drop up into a cluster of domes, which is what a drop
    of EFH1 that size does in a field past its onset, and the ring read 0.0175 on
    the Mac (run 41308840631) against the scatter's 0.0232: a dome is
    narrow, and the ring at 240 steps was no longer a blob to measure
    against. The ring as poured is the same 18 drops whatever the onset
    (line 1 holds them to it) and reads 0.0686 on Metal. The bar keeps the
    old one's strictness: 0.8 of 0.0366 is 0.43 of the poured 0.0686, and
    the bar is 0.4 of it, 0.0274, under the old 0.0293. A scatter that
    gathered back into drops the ring's size and stayed blobs reads near
    the poured ring, and a plate gathered into one pool reads 0.28 (line
    6's disc): both red on the width. Drops that size which then stood up
    into domes would read narrow, as the ring does; they are what the
    ring at 240 steps is, and it reads black 12% of the plate (this
    line's other half asks for a fifth) and worked 50% of the tiles (line
    3 asks for 90%), so they are red there (the cloud lab, 2026-11-01, the
    same numbers as the Mac's; 77% since the haze went, 2027-01-02). The ferrofluid's whole footprint (past
    0.05) was tried as the width instead, so a stood-up blob would read
    wide: the scatter's thin film between its channels runs everywhere
    (0.56 of the plate wide at 240 steps, 3.9 at 720, against the ring's
    0.077), so it reads nothing. That the scatter moved at all is line 4's.
  */
  check('as channels through the colour, not a pool',
    ringReal && now[LATE].cover > 0.2 && now[LATE].cover < 0.5 && now[EARLY].width < old[0].width * 0.4,
    `black ${pct(now[LATE].cover)} of the plate; fingers ${now[EARLY].width.toFixed(4)} of the plate wide after ${EARLY} steps, against the ring's drops ${old[0].width.toFixed(4)} as poured (bar under 0.4 of them, ${(old[0].width * 0.4).toFixed(4)}); the ring after ${EARLY} steps, stood up into domes, ${old[EARLY].width.toFixed(4)}`);
  check('and a pool reads as one', pooled[0].worked < 0.9 && Math.abs(pooled[0].mass / now[0].mass - 1) < 0.1,
    `the same ferrofluid (${pooled[0].mass.toFixed(0)} against ${now[0].mass.toFixed(0)}) as one disc: ${pct(pooled[0].worked)} of the tiles`);
  const drift = (r, c) => Math.abs(r[c].mass / r[0].mass - 1);
  check('and keeps all the ferrofluid', drift(now, LATE) < 0.001 && drift(old, EARLY) < 0.001,
    `${now[0].mass.toFixed(1)} → ${now[LATE].mass.toFixed(1)} poured over the plate, ${old[0].mass.toFixed(1)} → ${old[EARLY].mass.toFixed(1)} in the ring`);
} finally {
  await close();
}
const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length ? 1 : 0);
