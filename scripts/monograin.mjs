/**
 * Is the grain of the black-and-white stock grey? (PLAN 52-10b-2)
 *
 *   npm run monograin
 *   npm run monograin -- --owed=grey     (while it is not built)
 *
 * Colour film holds three dye layers, each with its own clumps, so its grain is a speckle of
 * colours: the finish draws one random number for each of red, green and blue
 * (`src/gpu/wgsl/post.ts`, "Grain, per channel"). Black-and-white film holds one image, of silver.
 * A clump of it stops red, green and blue alike, so its grain is grey. Mono's picture was made
 * neutral by 52-10b and its grain was left to the code the colour stocks share, so a grey print
 * is drawn with coloured specks on it.
 *
 * A flat grey film goes through the Physical chain twice, with the stock's grain up and without it,
 * and the difference is the grain alone. Read off the middle half of the frame:
 *
 *   `grey`   on Mono the grain is the same in all three channels, to the rounding of an 8-bit
 *            frame, at two darknesses.
 *
 * Round it, true today, each a way a careless fix would go wrong:
 *
 *   - every colour stock keeps its three layers: the channels are strangers to each other
 *     (correlation near 0). Grey grain on all of them would pass the line above;
 *   - Mono's grain is still there and as strong as today in each channel, so it was not turned
 *     down to hide its colour, nor averaged from the three, which leaves 1/√3 of it;
 *   - and it is still re-rolled every film frame, not painted on the glass: the same picture two
 *     film frames later has another grain. The lab holds the film at frame 0, so this lab is built
 *     with that one number read from the page instead.
 *
 * All of it on Mono is asked under both light models: the grain's code is shared by them, and a fix
 * that only knew the Physical light would leave coloured specks on every other look.
 *
 * `--owed=grey` prints the line without failing the run while the grain is three strangers, and
 * fails it once the line passes, or once it misses in any other way.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { openLab } from './lab.mjs';

const flag = process.argv.find((a) => a.startsWith('--owed='));
const owed = new Set(flag ? flag.slice('--owed='.length).split(',').filter(Boolean) : []);
const unknown = [...owed].filter((id) => id !== 'grey');
if (unknown.length) { console.error(`unknown --owed id: ${unknown.join(', ')} (known: grey)`); process.exit(2); }

const G = 128, AMOUNT = 0.6;
/** Two greys of the film, both inside the stocks' mid-tones where the grain is heaviest, with the grain's rms in levels on Mono today at each, by light model. */
const GREYS = [80, 104], TODAY = { 1: [5.9, 11.3], 0: [6.1, 11.5] };
const STOCKS = ['16mm reversal', 'slide', 'faded negative', 'Super 8', 'Mono'], MONO = 4;

/** The lab with the film's frame in the page's hands. If the line it changes has moved, it says so rather than hold the film still. */
const FILM = 'stockOf(view.settings, 0)', LATER = 5;
let turned = false;
const filmFrame = { name: 'filmframe', setup(b) {
  b.onLoad({ filter: /lab-entry\.ts$/ }, ({ path }) => {
    const text = readFileSync(path, 'utf8');
    turned = resolve(path) === resolve('scripts/lab-entry.ts') && text.split(FILM).length === 2;
    return { contents: text.replace(FILM, 'stockOf(view.settings, (globalThis as any).filmFrame ?? 0)'), loader: 'ts' };
  });
} };
const lab = await openLab({ plugins: [filmFrame], tag: 'filmframe' });
if (!turned) { console.error(`monograin: scripts/lab-entry.ts no longer says ${FILM} once, so the film cannot be moved on`); await lab.close(); process.exit(2); }
let shots;
try {
  shots = await lab.page.evaluate(async ([G, AMOUNT, GREYS, n, MONO, LATER]) => {
    await lab.create(128); lab.flush(); await lab.step(1);
    const grey = (v) => {
      const c = new OffscreenCanvas(G, G), g = c.getContext('2d');
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, G, G);
      return c;
    };
    const shot = async (stockType, v, stockGrain, lightModel, frame = 0) => {
      window.filmFrame = frame;
      const px = await lab.render(G, { filmMix: 1, markMix: 0, lightModel, camera: 1, aperture: 0, refraction: 0, chromaticAberration: 0,
        bloom: 0, stockGrain, stockWeave: 0, stockGate: 0, stock: 1, stockType }, { film: grey(v), time: 0.137, chain: { sensor: false, grain: false } });
      return Array.from(px);
    };
    const out = [];
    for (let stock = 0; stock < n; stock++) for (const light of stock === MONO ? [1, 0] : [1]) for (const v of GREYS) {
      const clean = await shot(stock, v, 0, light);
      out.push({ stock, light, v, clean, rough: await shot(stock, v, AMOUNT, light), later: stock === MONO ? await shot(stock, v, AMOUNT, light, LATER) : null });
    }
    return out;
  }, [G, AMOUNT, GREYS, STOCKS.length, MONO, LATER]);
} finally {
  await lab.close();
}

let failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
/** `asBefore`: the miss is the one it is owed for. Any other miss fails. */
const owing = (id, name, ok, detail, asBefore) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!asBefore) return check(name, false, `${detail}; owed, but not the miss it is owed for`);
  waiting++; console.log(` owed ${name} — ${detail}`);
};

/** The grain of a shot, a list a channel, over the middle half, and how many of its pixels sat on an end of the scale. */
const grainOf = ({ clean, rough }) => {
  const ch = [[], [], []];
  let ends = 0;
  for (let y = G / 4; y < (3 * G) / 4; y++) for (let x = G / 4; x < (3 * G) / 4; x++) {
    const i = (y * G + x) * 4;
    for (let c = 0; c < 3; c++) { ch[c].push(rough[i + c] - clean[i + c]); if (rough[i + c] === 0 || rough[i + c] === 255) ends++; }
  }
  return { ch, ends: ends / (3 * ch[0].length) };
};
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const cov = (a, b) => { const ma = mean(a), mb = mean(b); return a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0) / a.length; };
const rms = (a) => Math.sqrt(cov(a, a));
const corr = (a, b) => cov(a, b) / (rms(a) * rms(b));

const read = shots.map((s) => {
  const { ch, ends } = grainOf(s), pairs = [[0, 1], [0, 2], [1, 2]].map(([a, b]) => corr(ch[a], ch[b]));
  // How far apart the three channels of one speck are: 0 where every speck is grey.
  const spread = mean(ch[0].map((_, i) => Math.max(ch[0][i], ch[1][i], ch[2][i]) - Math.min(ch[0][i], ch[1][i], ch[2][i])));
  // The same speck two film frames on, a channel at a time: 1 where the grain is painted on the glass.
  const again = s.later ? Math.max(...grainOf({ clean: s.clean, rough: s.later }).ch.map((c, k) => Math.abs(corr(c, ch[k])))) : null;
  return { ...s, again, ch, ends, size: ch.map(rms), low: Math.min(...pairs), high: Math.max(...pairs), spread };
});
const LIGHT = { 1: 'in Physical light', 0: 'in the usual light' };
const of = (stock) => read.filter((r) => r.stock === stock);
for (let i = 0; i < STOCKS.length; i++) console.log(`   ${STOCKS[i].padEnd(15)} ${of(i).map((r) => `grain ${r.size.map((v) => v.toFixed(1)).join('/')} apart ${r.spread.toFixed(1)} alike ${r.low.toFixed(2)}..${r.high.toFixed(2)} ends ${(100 * r.ends).toFixed(1)}%`).join(' | ')}`);

const mono = of(MONO), colour = read.filter((r) => r.stock !== MONO);
const apart = mono.map((r) => r.spread.toFixed(1)).join(' and '), alike = mono.map((r) => r.low.toFixed(2)).join(' and ');
check('nothing here is read off an end of the scale, where a grain is cut short', read.every((r) => r.ends === 0), `${(100 * Math.max(...read.map((r) => r.ends))).toFixed(1)}% at worst`);
check('every colour stock keeps three layers of its own: red, green and blue grain are strangers', colour.every((r) => Math.max(Math.abs(r.low), Math.abs(r.high)) < 0.15 && r.spread > 5),
  `the most alike ${Math.max(...colour.map((r) => Math.max(Math.abs(r.low), Math.abs(r.high)))).toFixed(2)}`);
check("Mono's grain is as strong in every channel as it was", mono.every((r) => r.size.every((v) => Math.abs(v / TODAY[r.light][GREYS.indexOf(r.v)] - 1) < 0.15)), mono.map((r) => `${r.size.map((v) => v.toFixed(1)).join('/')} levels on grey ${r.v} ${LIGHT[r.light]}, ${TODAY[r.light][GREYS.indexOf(r.v)]} before`).join('; '));
check('and it is re-rolled as the film moves on, not painted on the glass', mono.every((r) => r.again < 0.15), `a speck and the same place two film frames later are alike by ${mono.map((r) => r.again.toFixed(2)).join(', ')}`);
owing('grey', "Mono's grain is grey: one image of silver stops red, green and blue alike (52-10b-2)", mono.every((r) => r.spread <= 1 && r.low > 0.98),
  `the channels of a speck are ${apart} levels apart (${mono.map((r) => `grey ${r.v} ${LIGHT[r.light]}`).join(', ')}), and alike by ${alike}`, mono.every((r) => r.spread > 5 && Math.abs(r.low) < 0.15 && Math.abs(r.high) < 0.15));
console.log(failed ? `${failed} failed` : `all passed${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
