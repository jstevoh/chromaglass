#!/usr/bin/env node
/**
 * The air a look lays by itself stays few and tiny (PLAN 33q-6, src/sim/lookAir.ts).
 *
 *   npm run quietair      (node; the logic shard, under half a minute)
 *
 * What was reported (the owner, 2026-12-26, from films of the shipped looks):
 * the bubbles are too distracting; and the choice, "fewer and quieter bubbles",
 * a few tiny ones and no big white discs. Not none: that was the other choice.
 *
 * A white disc is a pocket wider than the gap, pressed on both glasses, with
 * no liquid over or under it. So the number here is how wide the bare middle
 * of a bubble is: twice what its radius has over half the gap where it
 * stands. A ball has none. It is read on the real `BubbleField`, joining,
 * carried and lost at the rim as the show has it, over three minutes of kicks,
 * because that is where the discs came from: the air laid was mostly small,
 * and a plate left playing joined it into large.
 *
 * Two flows, because where the bubbles go decides what joins. One draws them
 * all to the middle, the worst case for joining; one stirs a closed dish. The
 * law that shipped before is written out below and played through the same
 * minutes on the same dice, and every line asks it too: a line it could pass
 * would be measuring nothing.
 *
 * What this does not see: how a bubble is drawn. The rings and the light in
 * them are `npm run bubblelook` and `npm run bubbleoptics`.
 */
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

let failed = 0, passed = 0;
const check = (name, ok, detail) => {
  console.log(`  ${ok ? '✓' : '✗'} ${name}: ${ok ? 'ok' : 'FAIL'}\n      ${detail}`);
  if (ok) passed++; else failed++;
};
globalThis.GPUTextureUsage ??= { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
globalThis.GPUBufferUsage ??= { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
globalThis.GPUMapMode ??= { READ: 1, WRITE: 2 };
globalThis.GPUShaderStage ??= { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };

const out = await build({
  stdin: {
    contents: `export { BubbleField } from './src/lib/bubbles';
      export { makeRng } from './src/lib/rng';
      export { musicAirRolls } from './src/sim/musicAir';
      export { airCount, airRoom, halfGapCells, layLookAir, QUIET_AIR } from './src/sim/lookAir';
      export { builtInSequences } from './src/lib/sequencer';
      export { designFromMap } from './src/lib/songDesign';
      export { DEFAULT_SETTINGS } from './src/types';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'warning',
});
const { BubbleField, makeRng, musicAirRolls, airCount, airRoom, halfGapCells, layLookAir, QUIET_AIR, builtInSequences, designFromMap, DEFAULT_SETTINGS } =
  await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);

const N = 192, DT = 1 / 60, SCALE = N / 128;
const MINUTES = 3, SEEDS = [1, 2, 3];

// ── The two flows, cells a second ──────────────────────────────────────────
/** Turning and drawing in, so all the air on the plate meets in the middle. */
const gathering = (x, y, t) => {
  const dx = x - N / 2, dy = y - N / 2, pull = 0.05 * (1 + Math.sin(0.3 * t));
  return [-0.12 * dy - pull * dx, 0.12 * dx - pull * dy];
};
/** A closed dish stirred by two slowly turning patterns: nothing drawn in anywhere, and still at the rim. */
const psi = (x, y, t) => {
  const X = (2 * x) / N - 1, Y = (2 * y) / N - 1, r2 = X * X + Y * Y;
  if (r2 >= 1) return 0;
  return (1 - r2) ** 2 * 1.5 * N * (Math.sin(2.6 * X + 0.13 * t) * Math.cos(3.1 * Y - 0.09 * t) + 0.6 * Math.cos(4.2 * Y + 0.17 * t + X));
};
const stirring = (x, y, t) => [psi(x, y + 0.5, t) - psi(x, y - 0.5, t), psi(x - 0.5, y, t) - psi(x + 0.5, y, t)];

// ── The two laws ───────────────────────────────────────────────────────────
/** What shipped until 2026-12-26: 3 + 14 × Bubbles, two to four at a time, any size spawn's tail gives. */
const before = {
  room: (f, amount) => f.bubbles.length < 3 + Math.round(14 * amount),
  lay: (f, dice, x, y, r, spread) => f.spawn(x, y, r, 2 + dice.int(3), spread),
};
const now = { room: airRoom, lay: layLookAir };

/** Minutes of music on one plate: a slug every half second, its air by the law given, as stepDish.ts lays it. */
function play(law, amount, seed, flow) {
  const dice = makeRng(1000 + seed);
  const f = new BubbleField(N, makeRng(seed));
  f.liquid({});
  f.gapCurve = DEFAULT_SETTINGS.plateCurve;
  const steps = Math.round((MINUTES * 60) / DT);
  const mm = (f.dishMetres / N) * 1000;
  let count = 0, most = 0, bare = 0, area = 0, laid = 0;
  for (let k = 0; k < steps; k++) {
    const t = k * DT;
    if (k % 30 === 0) {
      const bass = dice.float(), x = N * (0.2 + 0.6 * dice.float()), y = N * (0.2 + 0.6 * dice.float());
      if (law.room(f, amount) && musicAirRolls(dice, amount, 1)) {
        law.lay(f, dice, x, y, (0.45 + bass * 0.5) * SCALE, 3 * SCALE, amount);
        laid++;
      }
    }
    f.step(DT, (x, y) => flow(x, y, t), 0, 0, 0);
    count += f.bubbles.length;
    most = Math.max(most, f.bubbles.length);
    for (const b of f.bubbles) {
      const over = Math.max(0, b.r - halfGapCells(f, b.x, b.y));
      bare = Math.max(bare, 2 * over * mm);
      area += Math.PI * (over * mm) ** 2;
    }
  }
  return { laid, count: count / steps, most, bare, area: area / steps, dice: dice.float() };
}
/** Every seed of a law, at an amount, in a flow: the mean count and area, the worst width. */
const plays = (law, amount, flow) => {
  const rs = SEEDS.map((s) => play(law, amount, s, flow));
  const mean = (k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
  return { rs, count: mean('count'), area: mean('area'), fewest: Math.min(...rs.map((r) => r.count)), most: Math.max(...rs.map((r) => r.most)), bare: Math.max(...rs.map((r) => r.bare)), least: Math.min(...rs.map((r) => r.bare)) };
};

console.log(`The air a look lays by itself (PLAN 33q-6): ${MINUTES} minutes of kicks, ${SEEDS.length} seeds\n`);

// 0.2 is what the looks lay, 0.4 where Evolve may wander one of them (dialWindow, lib/drift.ts).
for (const [flowName, flow] of [['drawn to the middle', gathering], ['stirred', stirring]]) {
  for (const amount of [0.2, 0.4]) {
    const old = plays(before, amount, flow), quiet = plays(now, amount, flow);
    check(`Bubbles ${amount}, ${flowName}: no white disc`,
      quiet.bare < 1 && old.least > 1.5,
      `widest bare middle ${quiet.bare.toFixed(2)} mm of the 200 mm dish (bar 1; the old law ${old.least.toFixed(1)} to ${old.bare.toFixed(1)}, which must fail)`);
    check(`Bubbles ${amount}, ${flowName}: bare glass is under a twentieth of what it was`,
      quiet.area < old.area / 20 && old.area > 0,
      `${quiet.area.toFixed(4)} mm² on average, was ${old.area.toFixed(2)}`);
    check(`Bubbles ${amount}, ${flowName}: fewer, and not none`,
      quiet.count < old.count / 2 && quiet.fewest > 0.5 && quiet.most <= airCount(amount),
      `${quiet.count.toFixed(1)} at a time on average (at least ${quiet.fewest.toFixed(1)} in each seed), ${quiet.most} at most; was ${old.count.toFixed(1)}`);
  }
}

// At 1 the plate of loose bubbles is there for whoever asks for it by name.
{
  const old = plays(before, 1, stirring), full = plays(now, 1, stirring);
  check('Bubbles at 1 (Fizz) is what it was, to the bit',
    JSON.stringify(old) === JSON.stringify(full) && full.count > 8,
    `${full.count.toFixed(1)} at a time, widest bare middle ${full.bare.toFixed(1)} mm; was ${old.count.toFixed(1)} and ${old.bare.toFixed(1)}`);
}

// A bubble somebody blew is theirs: the look keeps its own out, and leaves it be.
{
  const f = new BubbleField(N, makeRng(5));
  f.liquid({});
  f.gapCurve = DEFAULT_SETTINGS.plateCurve;
  const empty = airRoom(f, 0.2);
  f.spawn(N / 2, N / 2, 6, 1, 0);
  const b = f.bubbles[0];
  b.r = 8; b.inject = 0;
  const beside = airRoom(f, 0.2);
  for (let k = 0; k < 60; k++) f.step(DT, () => [0, 0], 0, 0, 0);
  check('a big bubble put down by hand stays, and the look adds nothing beside it',
    empty && !beside && f.bubbles.length === 1 && f.bubbles[0].r > 7.5,
    `room on a bare plate ${empty}, beside one 8 cells across its radius ${beside}; it is ${f.bubbles[0]?.r.toFixed(2)} cells a second later`);
}

// What asks for the air: the built-in shows and a designed song stay in the quiet part of the dial.
{
  const stages = builtInSequences().flatMap((q) => q.stages.map((s) => s.settings?.bubbles)).filter((v) => typeof v === 'number');
  const most = Math.max(...stages);
  const design = designFromMap({
    durationSec: 180, frameRate: 10,
    sections: [{ start: 0, end: 60, label: 'verse', energy: 0.2 }, { start: 60, end: 120, label: 'chorus', energy: 1 }, { start: 120, end: 180, label: 'outro', energy: 0.1 }],
    energyCurve: Array.from({ length: 1800 }, (_, i) => (i >= 600 && i < 1200 ? 1 : 0.15)),
  });
  const song = JSON.stringify(design).match(/"bubbles":([\d.]+)/g)?.map((m) => Number(m.slice(10))) ?? [];
  check('the built-in shows and a designed song ask for no more than the quiet part',
    stages.length >= 8 && most <= QUIET_AIR && song.length >= 2 && Math.max(...song) <= QUIET_AIR && Math.max(...song) > Math.min(...song),
    `${stages.length} stages, most ${most}; ${song.length} song stages, ${Math.min(...song)} to ${Math.max(...song)}; quiet up to ${QUIET_AIR}`);
}

// And the frame lays by this law: the three places air comes from the music or Evolve, and no other spawn in them.
{
  const files = ['src/engine/frame/stepDish.ts', 'src/engine/frame/stepEvolve.ts', 'scripts/lookstills-entry.ts'];
  const read = files.map((p) => {
    const code = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    return { p, lay: /\blayLookAir\(/.test(code), room: /\bairRoom\(/.test(code), own: /[bB]ubbles(Ref\.current|Field)?\??\.spawn\(/.test(code) };
  });
  check('the kick, Evolve and the stills lay air only by this law',
    read.every((r) => r.lay && r.room && !r.own),
    read.map((r) => `${r.p.split('/').pop()} ${r.lay && r.room && !r.own ? 'yes' : JSON.stringify(r)}`).join(', '));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
