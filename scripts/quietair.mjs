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
 * them are `npm run bubblelook` and `npm run bubbleoptics`. And it speaks of
 * air laid while Bubbles stands at 0.3 or less: a dial turned down from 1 by
 * hand keeps the large bubbles already on the plate until they reach the rim
 * or the look changes (PLAN 33q-8).
 */
import { readFileSync, readdirSync } from 'node:fs';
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
  let count = 0, most = 0, bare = 0, wide = 0, area = 0, laid = 0;
  for (let k = 0; k < steps; k++) {
    const t = k * DT;
    if (k % 30 === 0) {
      const bass = dice.float(), x = N * (0.2 + 0.6 * dice.float()), y = N * (0.2 + 0.6 * dice.float());
      if (law.room(f, amount, 0) && musicAirRolls(dice, amount, 1)) {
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
      wide = Math.max(wide, 2 * b.r * mm);
      area += Math.PI * (over * mm) ** 2;
    }
  }
  return { laid, count: count / steps, most, bare, wide, area: area / steps, dice: dice.float() };
}
/** Every seed of a law, at an amount, in a flow: the mean count and area, the worst width. */
const plays = (law, amount, flow) => {
  const rs = SEEDS.map((s) => play(law, amount, s, flow));
  const mean = (k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
  return { rs, count: mean('count'), area: mean('area'), fewest: Math.min(...rs.map((r) => r.count)), most: Math.max(...rs.map((r) => r.most)), wide: Math.max(...rs.map((r) => r.wide)), bare: Math.max(...rs.map((r) => r.bare)), least: Math.min(...rs.map((r) => r.bare)) };
};

console.log(`The air a look lays by itself (PLAN 33q-6): ${MINUTES} minutes of kicks, ${SEEDS.length} seeds\n`);

// The ruler first: every "bare" below is read against the law's own half gap, so it is held to the dish as it
// is described (2 mm of liquid on average, curved to 3 in the middle and 1 at the rim), not to itself.
{
  const f = new BubbleField(N, makeRng(1));
  f.liquid({});
  f.gapCurve = DEFAULT_SETTINGS.plateCurve;
  const mm = (f.dishMetres / N) * 1000, deep = (x) => 2 * halfGapCells(f, x, N / 2) * mm;
  const at = [deep(N / 2), deep(N / 2 + (N / 2) * Math.SQRT1_2), deep(N)];
  check('the gap a bubble is measured against is the dish\'s own: 3, 2 and 1 mm',
    at.every((d, i) => Math.abs(d - (3 - i)) < 0.05),
    `${at[0].toFixed(2)} mm in the middle, ${at[1].toFixed(2)} halfway out by area, ${at[2].toFixed(2)} at the rim`);
}

// 0.2 is what the looks lay, 0.3 the end of the quiet part, 0.4 where Evolve may wander one of them (dialWindow, lib/drift.ts).
for (const [flowName, flow] of [['drawn to the middle', gathering], ['stirred', stirring]]) {
  for (const amount of [0.2, QUIET_AIR, 0.4]) {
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

// Tiny is a width, not only a shape: a ball in the 3 mm middle could be 3 mm across and still pass the lines above.
for (const [flowName, flow] of [['drawn to the middle', gathering], ['stirred', stirring]]) {
  const old = plays(before, 0.2, flow), quiet = plays(now, 0.2, flow);
  check(`Bubbles 0.2, ${flowName}: the widest is tiny`,
    quiet.wide <= 2.1 && old.wide > 4.2,
    `${quiet.wide.toFixed(1)} mm across in three minutes, about a hundredth of the dish (bar 2.1, the liquid's depth); was ${old.wide.toFixed(1)}`);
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
  const empty = airRoom(f, 0.2, 0);
  // Through the straw itself, three seconds of a steady breath, as the hands and the phone blow one.
  for (let k = 0; k < 180; k++) { f.blow(N / 2, N / 2, DT, 1); f.step(DT, () => [0, 0], 0, 0, 0); }
  const blown = f.bubbles[0]?.r ?? 0, straw = f.bubbles[0]?.straw === true;
  const beside = airRoom(f, 0.2, 0);
  for (let k = 0; k < 60; k++) f.step(DT, () => [0, 0], 0, 0, 0);
  /*
    How large three seconds of breath should be, worked out here from the air blown and the glass, not asked of the app.
    A steady breath gives in 3.5 s the air that fills a disc of 0.07 of the plate at the 2 mm mean gap. This was written
    as that disc's own width, which is right only where the gap is 2 mm. The straw is in the middle, where the glass is
    3 mm apart, and since PLAN 38h-16d a bubble keeps its air: the same air stands taller there and so narrower (12.4
    cells became 10.5). The owner said yes to this expectation on 2026-12-27. The shape is a flat middle of radius `flat`
    from glass to glass and a half-round rim of half the gap, so its air is 2πρ·flat² + π²ρ²·flat + 4/3πρ³.
  */
  const mm = (f.dishMetres / N) * 1000, rho = 1.5 / mm;
  const air = Math.PI * (N * 0.07) ** 2 * (2 / mm) * (3 / 3.5);
  const qa = 2 * Math.PI * rho, qb = (Math.PI * rho) ** 2, qc = (4 / 3) * Math.PI * rho ** 3 - air;
  const meant = rho + (Math.sqrt(qb * qb - 4 * qa * qc) - qb) / (2 * qa);
  check('a bubble somebody blows is as large as they blew it, stays, and the look adds nothing beside it',
    empty && straw && Math.abs(blown - meant) < 0.1 * meant && !beside && f.bubbles.length === 1 && f.bubbles[0].r > 0.95 * blown,
    `room on a bare plate ${empty}, beside a straw's bubble of ${blown.toFixed(1)} cells radius (a steady breath makes ${meant.toFixed(1)}) ${beside}; ${f.bubbles[0]?.r.toFixed(1)} a second later`);
}

// Bubbles the liquid let go (Fizz's own dial, PLAN 38h-21) are not the look's: the kick still has its room among
// them while Fizz is up, and they are bubbles like any others once it is down.
{
  const f = new BubbleField(N, makeRng(6));
  f.liquid({});
  f.gapCurve = DEFAULT_SETTINGS.plateCurve;
  for (let k = 0; k < 40; k++) f.spawn(20 + 21 * (k % 8), 40 + 25 * Math.floor(k / 8), 2);
  for (let k = 0; k < 120; k++) f.step(DT, () => [0, 0], 0, 0, 0);
  const crowd = f.bubbles.length, laid = airRoom(f, 0.2, 0.5);
  for (const b of f.bubbles) b.born = true;
  const up = airRoom(f, 0.2, 0.5), down = airRoom(f, 0.2, 0);
  check('a fizzing plate still leaves the music its room, and a flat one counts every bubble',
    crowd > 20 && !laid && up && !down, `${crowd} bubbles: room ${laid} if the look laid them, ${up} if Fizz did, ${down} with Fizz down`);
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

// And the frame lays by this law, at the look's own amount: the three places air comes from the music or Evolve
// each hand both halves of the law the setting (a 1 there would be the old plate with every line above still
// green), and nothing else in src/ spawns a bubble. The straw and the hands make theirs by `blow`.
{
  const bare = (p) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  const setting = 'currentSettings.bubbles ?? 0';
  const files = [['src/engine/frame/stepDish.ts', 'bubbleAmt', 'fizz'], ['src/engine/frame/stepEvolve.ts', setting, 'currentSettings.bubbleFizz ?? 0'], ['scripts/lookstills-entry.ts', 'bubbleAmt', 'fizz']];
  /** What each call of `name` in the code passes. */
  const given = (code, name) => [...code.matchAll(new RegExp(`\\b${name}\\(`, 'g'))].map((m) => {
    const args = [];
    let depth = 1, from = m.index + m[0].length, i = from;
    for (; i < code.length && depth; i++) {
      if (code[i] === '(') depth++; else if (code[i] === ')') depth--;
      else if (code[i] === ',' && depth === 1) { args.push(code.slice(from, i).trim()); from = i + 1; }
    }
    return [...args, code.slice(from, i - 1).trim()];
  });
  const read = files.map(([p, amount, fizz]) => {
    const code = bare(p), lay = given(code, 'layLookAir'), room = given(code, 'airRoom');
    return { p, lay, room, ok: lay.length === 1 && room.length === 1 && lay[0].at(-1) === amount && room[0].length === 3 && room[0][1] === amount && room[0][2] === fizz };
  });
  const own = [...readdirSync('src', { recursive: true }).map((p) => `src/${p}`), files[2][0]]
    .filter((p) => /\.tsx?$/.test(p) && p !== 'src/sim/lookAir.ts' && /\.spawn\(/.test(bare(p)));
  check('the kick, Evolve and the stills lay air only by this law, at the look\'s own amount',
    read.every((r) => r.ok) && own.length === 0,
    `${read.map((r) => `${r.p.split('/').pop()} ${r.ok ? 'yes' : JSON.stringify(r)}`).join(', ')}; other spawns in src: ${own.join(', ') || 'none'}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
