#!/usr/bin/env node
/**
 * The chemical clock by its own light (PLAN 62-5, Night Rings): `npm run nightrings`.
 *
 * What was asked, for a dark room: the chemical clock as thin blue waves on
 * black, and a hit that starts a new ring at one place. Chemical Clock as it
 * stands is the opposite of a night look: the catalyst is in the whole dish, so
 * the whole dish is red under the lamp (half of white, measured below) and the
 * waves are a change of colour in a lit plate.
 *
 * The phenomenon that makes the same waves a night look is chemiluminescence.
 * With luminol in the gel and the lamp put out, the dish gives light only where
 * luminol is being oxidised, and in this reaction that is where the bromous
 * acid is: in the wave. The solver already carries it (the gel's activator,
 * `rxn.r`, which the plate has as `view.bzu`), and today's picture is drawn
 * from the other one (the catalyst, `view.bz`), which stays oxidised in a broad
 * band behind each wave. So the light wanted is the activator's, over black,
 * and this check holds a build to that and to the three limits every night
 * look keeps (PLAN section 62): a picture of 3 to 10% of white, no thirtieth of
 * a second that moves it by 2% of white (read at three times and at a touch), and the music at one place at a time.
 *
 * It was written before the look, so its lines are owed until the look is built:
 *
 *   npm run nightrings -- --owed=look,plate,hit   (as checks.json runs it until then)
 *
 *   look   (Node) A look `night-rings`, named Night Rings, among the Night
 *          looks, lit by a dial `clockGlow` at 1 over a running clock, with
 *          nothing pressing the glass and no kick bloom. Its kick and its snare are
 *          each a cord to `areaPour` on a place of activator of its own, a
 *          quarter of the plate apart or more. Night (62-3) leaves it as made.
 *   plate  (the lab, the real shaders) At 0 the plate is, to the byte, what a
 *          build without a line of it draws. At 1 a dish at rest is exactly
 *          black, with dye and oil in it too. One ring: the light's crest is
 *          on the activator's crest and no wider than its band, it is blue,
 *          the gel ahead of it is exactly black and the middle behind it is
 *          dark again. Three places left to run for forty seconds read 3 to
 *          10% of white with most of the picture black, a thirtieth of a
 *          second moves it by next to nothing, and a new touch by under 2%.
 *   hit    (the lab, every cord the look has through the app's own area hands,
 *          under a loud song) A kick and a snare landing together light
 *          their two places and next to nothing else, move the picture by under 2% of white, and twelve
 *          seconds on each is a ring with a dark middle.
 *
 * A line that is owed prints as owed and does not fail while what it is owed
 * for is not there (no such look; a dial the plate does not answer). Once it
 * is there, a red line fails, and a group with no red line left fails until
 * its word is taken out of --owed in scripts/checks.json, in the pull request
 * that builds it. Four lines are never owed, because the rest stand on them: a
 * touch in the lab's gel is a ring a sixth of the plate out twelve seconds
 * later, that ring is round, the gel behind it is smooth, and today's clock
 * under the lamp is a lit plate.
 *
 * `--fault=still` (the gel never stepped) must go red today, and so must
 * `--fault=hop` (the gel's stiff term stepped plainly, as it was until the
 * plate was lit by the activator alone) on the smooth gel and `--fault=diamond`
 * (the gel spread to four neighbours, not eight) on the round ring. `--fault=lit`
 * (the lamp left on), `--fault=flood` (a touch a third of the plate wide) and
 * `--fault=press` (the look given Chemical Clock's squeeze on the beat) must
 * each go red once their lines are built; run them without --owed.
 * `--node` stops before the lab.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { rmSync } from 'node:fs';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const FAULT = arg('fault');
const IDS = ['look', 'plate', 'hit'], FAULTS = ['', 'still', 'hop', 'diamond', 'lit', 'flood', 'press'];
const owed = new Set(arg('owed').split(',').filter(Boolean));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const bad = [...owed].filter((id) => !IDS.includes(id));
if (bad.length) check('every word in --owed is a group of this check', false, `unknown: ${bad.join(', ')} (known: ${IDS.join(', ')})`);
if (!FAULTS.includes(FAULT)) { console.error(`--fault=${FAULT}: not one of ${FAULTS.slice(1).join(', ')}`); process.exit(2); }

/*
  What each group is owed for, decided from what is measured and never from
  the source's text: `look` while there is no look by that id and Night does
  not know the dial; `plate` while the plate draws the same bytes with the
  dial at 1 as at 0; `hit` while either is missing. Set below as each is read.
*/
const absent = { look: true, plate: true, hit: true };
const red = { look: 0, plate: 0, hit: 0 };
let waiting = 0;
const line = (id, name, ok, detail = '') => {
  if (!ok) red[id]++;
  if (ok || !owed.has(id)) return check(name, ok, detail);
  if (!absent[id]) return check(name, false, `${detail}; owed, but what it is owed for has been built and misses`);
  waiting++; console.log(` owed ${name} — ${detail} [${id}]`);
};
const done = () => {
  for (const id of owed) if (IDS.includes(id) && ran.has(id) && !red[id]) check(`${id} is owed`, false, `every line of it passes: take "${id}" out of --owed in scripts/checks.json`);
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} ok${waiting ? `, ${waiting} owed` : ''}`);
  process.exit(failed.length ? 1 : 0);
};
const ran = new Set();

// ── A. The look (Node) ─────────────────────────────────────────────
const lawsOut = `node_modules/.cache/nightrings-laws-${process.pid}.mjs`;
await build({
  stdin: { contents: "export { PRESETS } from './src/presets.ts'; export { NIGHT_LOOKS } from './src/presetsNight.ts'; export { PRESET_AREAS } from './src/lib/plateAreas.ts'; export { PRESET_CONTRACTS } from './src/presetPlate.ts'; export { nightOn } from './src/lib/nightLamp.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning',
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
rmSync(lawsOut, { force: true });

const ID = 'night-rings';
const found = L.PRESETS.find((p) => p.id === ID) ?? L.NIGHT_LOOKS.find((p) => p.id === ID);
// The look as the lines below read it; `press` is the fault, Chemical Clock's squeeze on the beat.
const look = found && FAULT === 'press' ? { ...found, settings: { ...found.settings, beatSqueeze: 0.35 } } : found;
const areas = L.PRESET_AREAS[ID] ?? [];
const nightKnows = L.nightOn({ night: 2, clockGlow: 1 }) !== L.nightOn({ night: 2 });
/*
  Begun, by any of its three ends: a look under this id or this name, or any
  look that turns the dial up. Once one end is in, every word is held to its
  lines, so a look with a dial nothing draws, or a look under another id with
  Night not taught, is red and not owed for good. (The shader alone, ahead of
  the look, still leaves `look` and `hit` owed: two pull requests are fair.)
*/
const built = [...L.PRESETS, ...L.NIGHT_LOOKS].some((p) => p.id === ID || p.name === 'Night Rings' || (p.settings?.clockGlow ?? 0) > 0);
absent.look = !built && !nightKnows;
ran.add('look');
/*
  A drum's cords that pour at a place, of those that are live: every look also
  carries the music's own cords (lib/musicCords.ts), and one of them is the
  kick's bloom under the Kick Bloom master, which at 0 lays nothing.
*/
const live = (m) => (m.masters ?? []).every((k) => (look.settings[k] ?? 1) > 0);
const cordsOf = (feature) => (look?.settings.sceneMappings ?? []).filter((m) => m.source === 'hits' && m.feature === feature && m.setting === 'areaPour' && live(m));
{
  const s = look?.settings ?? {}, cords = s.sceneMappings ?? [];
  const listed = L.PRESETS.some((p) => p.id === ID) && L.NIGHT_LOOKS.some((p) => p.id === ID);
  const pressing = cords.filter((m) => m.setting === 'platePressure' || m.setting === 'beatSqueeze').length;
  /*
    A press moves the whole picture and a bloom fills the dish with light, so
    neither is a night look's; the other three Night looks hold the squeeze
    and Kick Bloom at 0 and so must this one (its ring comes from a cord,
    below). The lens's own Bloom is not read here.
  */
  line('look', 'Night Rings is a Night look: the clock running by its own light, nothing pressing the glass, no kick bloom',
    !!look && listed && look.name === 'Night Rings' && s.clockGlow === 1 && s.bzReaction >= 0.5 && s.beatSqueeze === 0 && s.kickBloom === 0 && pressing === 0,
    look ? `listed ${listed}, named ${look.name}, clockGlow ${s.clockGlow}, bzReaction ${s.bzReaction}, beatSqueeze ${s.beatSqueeze}, kickBloom ${s.kickBloom}, ${pressing} cords that press` : `no look "${ID}" in the list`);
  const kick = cordsOf('kickHit'), snare = cordsOf('snareHit');
  const a = areas[kick[0]?.area], b = areas[snare[0]?.area];
  const apart = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  // In the frame: it shows the middle two thirds of the dish, and a ring that starts off it is not seen starting.
  const seen = (p) => !!p && Math.abs(p.x - 0.5) < 0.28 && Math.abs(p.y - 0.5) < 0.28;
  line('look', 'its kick and its snare each drop activator at a place of their own, in the frame, a quarter of the plate apart',
    kick.length === 1 && snare.length === 1 && a?.liquid === 'activator' && b?.liquid === 'activator' && apart >= 0.25 && seen(a) && seen(b),
    `${kick.length} kick and ${snare.length} snare cords to areaPour that are live, on ${a?.liquid ?? 'no place'} at ${a ? `${a.x},${a.y}` : '-'} and ${b?.liquid ?? 'no place'} at ${b ? `${b.x},${b.y}` : '-'}, ${apart.toFixed(2)} apart`);
  const on = L.nightOn({ night: 2, clockGlow: 1 }), plain = L.nightOn({ night: 2 }), half = L.nightOn({ night: 2, clockGlow: 0.5 });
  line('look', 'Night leaves a dish lit by its own light as it is made, and half way takes half',
    on === 0 && plain === 2 && Math.abs(half - 1) < 1e-9, `Night 2 is ${on} with the dial at 1, ${half} at a half and ${plain} without it`);
}
if (process.argv.includes('--node')) done();

// ── B. The plate and the hit (the lab) ─────────────────────────────
const { openLab } = await import('./lab.mjs');
let cut = 0;
/*
  The plate with every line of the dial taken out: what 0 must draw to the
  byte. A use in src/gpu/wgsl/plate/ is written as its own guard,
  "if (U.clockGlow > 0.001) { … }" (a block, or one line; more terms joined by
  && are its own), or as its share of another dial's test joined by ||, and
  those are what is cut. A block is cut from its own indent to the brace that
  closes it at that indent, and a brace there that does not end it (an else)
  stops the run: what follows an else is drawn at 0 and is not the dial's to
  take. Comments may name the dial.
*/
const GUARD = 'write each use as "if (U.clockGlow > 0.001) { … }"';
const uncommented = (t) => t.replace(/\/\/[^\n]*/g, '');
const BEFORE = {
  name: 'before-nightrings',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/][A-Za-z0-9]+\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const out = readFileSync(a.path, 'utf8')
        .replace(/ \|\| U\.clockGlow > 0\.001/g, () => { cut++; return ''; })
        .replace(/U\.clockGlow > 0\.001 \|\| /g, () => { cut++; return ''; })
        .replace(/^([ \t]*)if \(U\.clockGlow > 0\.001(?: &&[^\n|]*)?\) \{[ \t]*(?:\/\/[^\n]*)?\n(?:(?!\1\})[^\n]*\n)*\1\}[^\n]*\n/gm, (m, indent) => {
          const last = m.split('\n').at(-2);
          if (!/^\}[ \t]*(\/\/.*)?$/.test(last.slice(indent.length))) throw new Error(`nightrings: a block of the dial in ${a.path} closes on "${last.trim()}", which is more than its own brace; ${GUARD}, with no else`);
          cut++; return '';
        })
        .replace(/^[ \t]*if \(U\.clockGlow > 0\.001(?: &&[^\n|]*)?\) \{[^\n]*\}[ \t]*(\/\/[^\n]*)?\n/gm, () => { cut++; return ''; });
      if (/U\.clockGlow/.test(uncommented(out))) throw new Error(`nightrings: the control left a line of the dial in ${a.path}; ${GUARD}`);
      return { contents: out, loader: 'ts' };
    });
  },
};
/*
  And outside that folder, where the control cuts nothing: the dial may be
  read only inside a WGSL function named for it (clockGlow… in its name), and
  such a function may be called only from the guarded lines above. Anything
  else is in both pictures alike, so equal bytes would not show it.
*/
const strays = [];
{
  const { readdirSync, readFileSync } = await import('node:fs');
  const ROOT = 'src/gpu/wgsl';
  const files = readdirSync(ROOT, { recursive: true }).map(String).filter((f) => f.endsWith('.ts')).map((f) => `${ROOT}/${f.replace(/\\/g, '/')}`);
  const texts = files.map((f) => [f, uncommented(readFileSync(f, 'utf8'))]);
  const own = new Set(texts.flatMap(([, t]) => [...t.matchAll(/\bfn\s+(\w*clockGlow\w*)\s*\(/gi)].map((m) => m[1])));
  const inOwn = (t, i) => { const fns = [...t.slice(0, i).matchAll(/\bfn\s+(\w+)\s*\(/g)]; return fns.length > 0 && own.has(fns.at(-1)[1]); };
  for (const [f, t] of texts) {
    const inPlate = /\/plate\/[A-Za-z0-9]+\.ts$/.test(f);
    if (!inPlate) for (const m of t.matchAll(/U\.clockGlow/g)) if (!inOwn(t, m.index)) strays.push(`${f}: the dial read outside a function named for it`);
    for (const name of own) for (const m of t.matchAll(new RegExp(`\\b${name}\\s*\\(`, 'g'))) {
      if (/\bfn\s+$/.test(t.slice(0, m.index))) continue;
      const lineStart = t.lastIndexOf('\n', m.index) + 1, before = t.slice(Math.max(0, lineStart - 400), m.index);
      if (!inPlate && !inOwn(t, m.index)) strays.push(`${f}: ${name} called outside the plate's guarded lines`);
      else if (inPlate && !/U\.clockGlow > 0\.001/.test(before)) strays.push(`${f}: ${name} called with no guard in the lines above it`);
    }
  }
}

const PX = 400, GEL_S = 0.1;
const scene = async ({ PX, GEL_S, fault, full, hit }) => {
  const N = 128, cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0 };
  // The dish as the lines read it: the lamp's ground as the clock has it, the clock at its look's rate, and the dial.
  const set = { lampGround: 1, bzReaction: 0.78, clockGlow: fault === 'lit' ? 0 : 1 };
  // A tenth of a second of the gel a step (the most the solver takes), so twelve seconds are 120 steps and not 720.
  const go = { bzReaction: fault === 'still' ? 0 : 0.78, magnetSeconds: GEL_S };
  const shot = async (s = {}, c = cam) => new Uint8ClampedArray(await lab.render(PX, { ...set, ...s }, c));
  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
  const luma = (p, k) => 0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2];
  const mean = (p) => { let m = 0; for (let i = 0; i < p.length; i += 4) m += luma(p, i); return m / (255 * PX * PX); };
  const black = (p) => { let n = 0; for (let i = 0; i < p.length; i += 4) if (luma(p, i) < 0.04 * 255) n++; return n / (PX * PX); };
  const top = (p) => { let m = 0; for (let i = 0; i < p.length; i += 4) m = Math.max(m, p[i], p[i + 1], p[i + 2]); return m; };
  const fresh = async () => { await lab.create(N); lab.flush(); await lab.step(2, go); };
  const out = {};

  // One touch in the middle, and twelve seconds: the ring every line of the plate reads.
  await fresh();
  lab.solver().addRxn(0.5, 0.5, 0.04, { bz: 0.9 }); lab.flush(); await lab.step(120, go);
  const off = await shot({ clockGlow: 0 });
  out.hashes = [hash(off), hash(await shot({ clockGlow: 0, layerCount: 2, lampGround: 0.4 }, { ...cam, backPlate: true, backRotation: 0.7 }))];
  if (!full) return out;
  const ring = await shot();
  out.answers = hash(await shot({ clockGlow: 1 })) !== out.hashes[0];
  out.old = mean(off);
  // Four spokes from the middle, a pixel at a time, and the gel's activator along the same four, a cell at a time.
  const gel = await lab.chemistry('rxn');
  const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  out.spokes = WAYS.map(([dx, dy]) => {
    const px = []; for (let r = 0; r < PX / 2 - 1; r++) { const k = 4 * (PX / 2 + dx * r + (PX / 2 + dy * r) * PX); px.push([ring[k], ring[k + 1], ring[k + 2]]); }
    // The picture's rows run down where the dish's y runs up; the ring is round, so only the sign is turned.
    const u = []; if (gel) for (let r = 0; r < gel.n / 2 - 1; r++) u.push(gel.data[4 * (gel.n / 2 + dx * r + (gel.n / 2 - dy * r) * gel.n)]);
    return { px, u };
  });
  out.gelN = gel?.n ?? 0;
  /*
    How far out the wave's front is (where the activator falls through half its
    crest on the way out, between cells) on the four spokes and on the four
    diagonals; and the largest step from one cell to the next in the gel well
    behind it, where a wake at rest has none.
  */
  if (gel) {
    const c = gel.n / 2, at = (x, y) => gel.data[4 * (x + y * gel.n)];
    const front = ([dx, dy]) => {
      const u = []; for (let r = 0; r < c - 1; r++) u.push(at(c + dx * r, c + dy * r));
      const top = Math.max(...u); let k = u.indexOf(top); while (k < u.length - 1 && u[k + 1] >= top / 2) k++;
      return (k + (u[k] - top / 2) / Math.max(1e-6, u[k] - (u[k + 1] ?? 0))) * Math.hypot(dx, dy);
    };
    const axes = WAYS.map(front), diagonals = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(front);
    const inner = Math.min(...axes, ...diagonals) - 12;
    let jump = 0, cells = 0;
    for (let y = -Math.floor(inner); y <= inner; y++) for (let x = -Math.floor(inner); x <= inner; x++) {
      if (Math.hypot(x, y) > inner) continue;
      cells++; jump = Math.max(jump, Math.abs(at(c + x + 1, c + y) - at(c + x, c + y)), Math.abs(at(c + x, c + y + 1) - at(c + x, c + y)));
    }
    out.round = { axes, diagonals, jump, cells };
  }

  // A dish at rest, clear and then with dye and a drop of oil in it.
  await fresh();
  const rest = await shot();
  lab.dyeDisc(0.4, 0.5, 0.09, [0.05, 0.6, 1.6], 0.5); lab.solver().addMix(0.62, 0.5, 0.06, { oil: 1 }); lab.flush(); await lab.step(2, go);
  const laid = await shot();
  out.rest = [top(rest), top(laid), mean(await shot({ clockGlow: 0 }))];

  // The clock's own three places (lib/plateAreas.ts) left to run: twenty, thirty and forty seconds on.
  await fresh();
  for (const [x, y] of [[0.3, 0.34], [0.7, 0.38], [0.5, 0.7]]) lab.solver().addRxn(x, y, 0.035, { bz: 0.9 });
  lab.flush(); out.room = [];
  // At each of the three, one more thirtieth of a second: the most any of them moves the picture.
  let moved = 0, b = 0;
  for (const steps of [200, 100, 100]) {
    await lab.step(steps, go); const p = await shot(); out.room.push([mean(p), black(p)]);
    await lab.step(1, { ...go, magnetSeconds: 1 / 30 }); b = mean(await shot()); moved = Math.max(moved, Math.abs(b - mean(p)));
  }
  // And one more touch, where no wave is: what a hit adds at once, read the step after it is laid.
  lab.solver().addRxn(0.5, 0.42, fault === 'flood' ? 0.3 : 0.035, { bz: 0.9 }); lab.flush(); await lab.step(1, { ...go, magnetSeconds: 1 / 30 });
  out.thirtieth = [moved, Math.abs(mean(await shot()) - b)];

  // The look's own kick and snare, landing together, through the app's area hands (areacords-entry.ts).
  if (hit) {
    const s = hit.settings, over = { dt: s.globalSpeed * 0.2, advection: s.advection ?? 0.65, damping: s.damping ?? 0.99, bzReaction: s.bzReaction };
    // Every live cord the look has, under a loud song: each drum it names (and the hats) a tenth of a second in, every band and every other reading it names held up from the start.
    const bursts = [
      ...hit.drums.map((feature) => ({ feature, t0: 0.1, dur: 0.15, level: 0.9 })),
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ feature: `band${n}`, t0: 0, dur: 1.2, level: 0.6 })),
      ...hit.held.map((feature) => ({ feature, t0: 0, dur: 1, level: 0.6, hold: true })),
    ];
    const run = await areas.run({ L: N, seconds: 0.6, areas: hit.areas, contract: hit.contract, cords: hit.cords, bursts, over, every: 600, pools: false, chem: 'rxn' });
    const see = async () => new Uint8ClampedArray(await lab.render(PX, fault === 'lit' ? { ...s, clockGlow: 0 } : s, cam));
    // Light by how far it is from each place, in hundredths of the plate: a place in the dish is 1.5 times as far from the frame's middle, and its y runs up.
    const rings = (p) => hit.at.map(([x, y]) => {
      const sum = new Float64Array(30), n = new Float64Array(30);
      for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
        const d = Math.hypot(0.5 + (i / PX - 0.5) / 1.5 - x, 0.5 - (j / PX - 0.5) / 1.5 - y), k = Math.floor(d * 100);
        if (k < 30) { sum[k] += luma(p, 4 * (i + j * PX)) / 255; n[k]++; }
      }
      return { sum: [...sum], mean: [...sum].map((v, k) => v / Math.max(1, n[k])) };
    });
    const first = await see();
    let all = 0; for (let i = 0; i < first.length; i += 4) all += luma(first, i) / 255;
    out.hit = { drops: run.drops, mean: mean(first), all, first: rings(first) };
    await lab.step(120, { ...over, magnetSeconds: GEL_S });
    out.hit.later = rings(await see());
  }
  return out;
};

const hit = look && areas.length ? {
  settings: look.settings, areas, contract: L.PRESET_CONTRACTS[ID] ?? [0],
  /*
    The harness applies no masters, so a cord a master holds at 0 (the kick's
    bloom at Kick Bloom 0) is left out here as the app leaves it out; else its
    drop at the kick's place would stand in for a kick cord that never opens.
  */
  cords: (look.settings.sceneMappings ?? []).filter(live),
  drums: [...new Set(['kickHit', 'snareHit', 'hatsHit', ...(look.settings.sceneMappings ?? []).filter(live).filter((m) => m.source === 'hits').map((m) => m.feature)])],
  held: [...new Set(['bass', 'mid', 'treble', 'energy', 'volume', ...(look.settings.sceneMappings ?? []).filter(live).filter((m) => m.source === 'sound').map((m) => m.feature)])],
  // A cord to a place from something the harness cannot play (the room, a film, notes, a shape) is not measured, and says so.
  unplayed: (look.settings.sceneMappings ?? []).filter(live).filter((m) => m.area !== undefined && !['sound', 'bands', 'hits'].includes(m.source)).map((m) => `${m.source}/${m.feature}`),
  at: [cordsOf('kickHit')[0], cordsOf('snareHit')[0]].filter(Boolean).map((m) => areas[m.area]).filter(Boolean).map((a) => [a.x, a.y, a.r]),
} : null;
/*
  The gel's step as it was before 62-5, one of its two halves at a time. A fault
  whose line is no longer in the shader stops the run: it would test nothing.
*/
const OLD_STEP = {
  hop: ['u + dt * du / max(1.0, dt * slope)', 'u + dt * du'],
  diamond: ['(4.0 * side + corner - 20.0 * m.r) / 6.0', 'side - 4.0 * m.r'],
};
const oldStep = (fault) => ({
  name: `nightrings-${fault}`,
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]fluid[\\/]reactions\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const text = readFileSync(a.path, 'utf8'), [now, was] = OLD_STEP[fault];
      if (text.split(now).length !== 2) throw new Error(`--fault=${fault}: "${now}" is not once in ${a.path}`);
      return { contents: text.replace(now, was), loader: 'ts' };
    });
  },
});
const run = async (opts, full) => { const { page, close } = await openLab(opts); try { return await page.evaluate(scene, { PX, GEL_S, fault: FAULT, full, hit: full ? hit : null }); } finally { await close(); } };
// The gel's faults go to both plates, so the line that holds them to the byte stays about the dial.
const old = OLD_STEP[FAULT] ? [oldStep(FAULT)] : [];
// Side by side: each has its own page and its own bundle, and one alone leaves half the machine idle.
const [out, before] = await Promise.all([run({ entry: 'scripts/areacords-entry.ts', plugins: old, tag: old.length ? `nightrings-${FAULT}` : 'nightrings' }, true), run({ plugins: [BEFORE, ...old], tag: 'before-nightrings' }, false)]);
if (process.env.RINGS_RAW) console.log(JSON.stringify({ ...out, spokes: out.spokes.map((s) => ({ px: s.px.map((c) => c.join('/')).join(' '), u: s.u.map((v) => v.toFixed(2)).join(' ') })) }));
absent.plate = !out.answers && !built && !nightKnows && strays.length === 0;
absent.hit = !built;
ran.add('plate');

const lin = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const pct = (v, d = 1) => `${(100 * v).toFixed(d)}%`;
/**
 * Where a row of numbers is greatest, how many in a row about it are at half
 * of that or more, and the middle of that run: a crest with a shoulder on it
 * (the brightest light held under white) is a flat top, and its first
 * greatest byte is its edge, so where it is is read from the middle.
 */
const crest = (v) => {
  let at = 0; for (let i = 1; i < v.length; i++) if (v[i] > v[at]) at = i;
  let lo = at, hi = at; while (lo > 0 && v[lo - 1] >= 0.5 * v[at]) lo--; while (hi < v.length - 1 && v[hi + 1] >= 0.5 * v[at]) hi++;
  return { at, top: v[at], wide: hi - lo + 1, mid: (lo + hi) / 2 };
};
// A gel cell in pixels: the frame shows the middle two thirds of the dish.
const CELL = out.gelN ? 1.5 * PX / out.gelN : 0;
const spokes = out.spokes.map(({ px, u }) => {
  const g = crest(u), l = crest(px.map((c) => lin(c[2])));
  const ahead = Math.max(0, ...px.slice(Math.round((g.at + 12) * CELL)).flat());
  const here = px[l.at], mid = px[Math.round(l.at / 2)], Y = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return { gelAt: (g.at + 0.5) / out.gelN, gelTop: g.top, gelWide: g.wide * CELL, lightAt: l.at, lightWide: l.wide, off: Math.abs(l.mid + 0.5 - (g.mid + 0.5) * CELL), ahead, here, behind: Y(mid) / Math.max(1, Y(here)) };
});
const each = (f) => spokes.map(f), most = (f) => Math.max(...each(f)), least = (f) => Math.min(...each(f));

// Never owed: what the rest stands on.
check('a touch in the gel is a ring a sixth of the plate out twelve seconds on, and nothing ahead of it',
  least((s) => s.gelTop) > 0.5 && least((s) => s.gelAt) > 0.12 && most((s) => s.gelAt) < 0.2 && most((s) => s.gelWide / CELL) <= 8,
  `the activator's crest ${each((s) => s.gelAt.toFixed(3)).join(', ')} of the plate out on four spokes, ${least((s) => s.gelTop).toFixed(2)} at its least, ${most((s) => s.gelWide / CELL)} cells wide at half`);
/*
  A wave in a dish runs at one speed every way, and behind it the dish is at
  rest. Stepped as it was, the diagonals came 8% short of the axes (a rounded
  diamond on the plate) and the wake was contour lines a cell apart.
*/
const round = out.round, avg = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const ratio = round ? avg(round.diagonals) / avg(round.axes) : 0;
check('the ring is round: as far out on the diagonals as on the axes, to 4%', Math.abs(ratio - 1) < 0.04,
  round ? `${avg(round.diagonals).toFixed(1)} cells against ${avg(round.axes).toFixed(1)}, ${ratio.toFixed(3)} of it` : 'no gel to read');
check('and the gel well behind it is smooth', !!round && round.cells > 500 && round.jump < 0.002,
  round ? `the largest step between two neighbours ${round.jump.toFixed(5)}, over ${round.cells} cells` : 'no gel to read');
check('and under the lamp, as the clock is today, that dish is a lit plate', out.old > 0.3, `${pct(out.old)} of white with the dial at 0`);

line('plate', 'at 0 it is the plate to the byte without a line of it, one plate and two', out.hashes.every((h, i) => h === before.hashes[i]) && cut >= 1 && strays.length === 0,
  `now ${out.hashes.map((h) => h.toString(16))}, before ${before.hashes.map((h) => h.toString(16))}, ${cut} pieces cut${strays.length ? `; ${[...new Set(strays)].join('; ')}` : ', none of it anywhere the cut does not reach'}`);
line('plate', 'a dish at rest is exactly black, with dye and oil in it too', out.rest[0] === 0 && out.rest[1] === 0 && out.rest[2] > 0.3,
  `the brightest byte ${out.rest[0]} clear and ${out.rest[1]} with dye and oil, which the lamp shows at ${pct(out.rest[2])} of white`);
/*
  The crest within two gel cells of the activator's (each read at the middle
  of its run at half height), and no wider at half its light than the
  activator's band at half and a third again: drawn from the catalyst, as
  today's blue is, it is a band six times as wide that trails the wave
  (measured: sixty pixels here against ten). The two cells are the line that
  tells the activator from the catalyst sharpened (the catalyst raised to a
  fourth or an eighth power is as thin, as blue and as dark behind, and sits
  four and a half cells back), so that number is never raised.
*/
line('plate', 'the light\'s crest is on the activator\'s, and no wider than its band',
  most((s) => s.off) <= 2 * CELL && most((s) => s.lightWide - 1.34 * s.gelWide) <= 2 && least((s) => s.here[2]) >= 160,
  `${each((s) => `${(s.off / (CELL || 1)).toFixed(1)} cells off, ${s.lightWide} px wide against the gel's ${s.gelWide.toFixed(1)}`).join('; ')}; the crest's blue ${least((s) => s.here[2])} of 255 at its least`);
line('plate', 'it is blue', spokes.every((s) => s.here[2] > 0 && s.here[0] <= 0.25 * s.here[2] && s.here[1] <= 0.7 * s.here[2]), `the crest ${each((s) => s.here.join('/')).join(', ')}`);
line('plate', 'the gel ahead of the wave is exactly black, and the middle behind it is dark again', most((s) => s.ahead) === 0 && most((s) => s.behind) <= 0.2 && least((s) => s.here[2]) > 0,
  `the brightest byte ahead ${most((s) => s.ahead)}; half way in, ${pct(most((s) => s.behind), 0)} of the crest at most`);
// Luma weighs blue at 0.07, so how bright this reads is the gain's to set: a deeper blue needs more of it to reach 3%.
line('plate', 'three places left to run are a night picture: 3 to 10% of white, most of it black', out.room.every(([m, k]) => m >= 0.03 && m <= 0.10 && k >= 0.6),
  out.room.map(([m, k], i) => `${[20, 30, 40][i]} s: ${pct(m)} of white, ${pct(k, 0)} of it under 4%`).join('; '));
line('plate', 'a thirtieth of a second moves the whole picture by next to nothing, and a new touch by under 2% of white', out.thirtieth[0] < 0.004 && out.thirtieth[1] < 0.02 && out.thirtieth[1] > 0.0005,
  `${pct(out.thirtieth[0], 2)} at the most as the waves run (read at 20, 30 and 40 s), ${pct(out.thirtieth[1], 2)} as a touch is laid`);

ran.add('hit');
if (!out.hit || hit.at.length < 2) {
  line('hit', 'a kick and a snare landing together light their two places', false, found ? 'the look has no kick and snare cord to a place each' : `no look "${ID}" to play`);
} else {
  const h = out.hit;
  // Inside each place's own round (its radius in lib/plateAreas.ts): half a second is no time for a wave to leave it.
  const near = h.first.map((r, i) => r.sum.slice(0, Math.round(100 * hit.at[i][2])).reduce((a, v) => a + v, 0));
  // Every drop inside one of the two rounds, and each round with a drop of its own.
  const inPlace = (d, [x, y, r]) => Math.hypot(d.x - x, d.y - y) <= r;
  const landed = hit.at.map((p) => h.drops.filter((d) => inPlace(d, p)).length), astray = h.drops.filter((d) => !hit.at.some((p) => inPlace(d, p))).length;
  line('hit', 'a kick and a snare landing together light their two places and next to nothing else',
    landed.every((n) => n >= 1) && astray === 0 && hit.unplayed.length === 0 && Math.min(...near) > 0.25 * h.all && near[0] + near[1] > 0.9 * h.all,
    `${landed[0]} drops at the kick's place, ${landed[1]} at the snare's, ${astray} anywhere else; ${pct(near[0] / Math.max(h.all, 1e-9), 0)} of the light at the kick's place, ${pct(near[1] / Math.max(h.all, 1e-9), 0)} at the snare's${hit.unplayed.length ? `; cords to a place the check cannot play: ${hit.unplayed.join(', ')}` : ''}`);
  line('hit', 'and move the whole picture by under 2% of white', h.mean < 0.02 && h.mean > 0.0005, `${pct(h.mean, 2)} from black, half a second after they land`);
  const later = h.later.map((r) => ({ ...crest(r.mean.slice(0, 20)), middle: r.mean[0] }));
  line('hit', 'twelve seconds on, the song over, each is a ring with a dark middle', later.every((r) => r.at >= 6 && r.top > 0.1 && r.middle <= 0.25 * r.top),
    later.map((r, i) => `${i ? 'snare' : 'kick'}: brightest ${r.at} hundredths of the plate out at ${pct(r.top, 0)} of white, ${pct(r.middle, 0)} in the middle`).join('; '));
}
done();
