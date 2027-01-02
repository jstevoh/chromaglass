#!/usr/bin/env node
/**
 * The fire under the dish and the black water over it (PLAN 62-2): `npm run firelight`.
 *
 * What was asked (the owner, 2026-12-27, about the Embers look): "imagine a
 * fireplace or candle. Let's add some low frequency lighting changes that
 * tracks the music". There are two easy ways to get that wrong. One is a
 * strobe: tie the lamp to the bass and every kick brightens the whole room.
 * The other is a fire that ignores the song: a flicker on a timer looks right
 * in a still and is a screensaver by the second chorus. So this plays a made
 * song to the fire (lib/fireLamp.ts) and measures both, then holds the plate's
 * shader to what the fire says.
 *
 *   A. The fire is one. Its colour is a blackbody's at 2200 K and at 1650 K,
 *      worked out here again from Planck's law and the eye's curves; its puffs
 *      come at the rate measured on real flames, 1.5 / sqrt(D).
 *
 *   B. It follows the song, slowly. Quiet, loud, quiet, half a minute each:
 *      the light rises over seconds and sinks more slowly than it rose, by the
 *      same amount for a record mastered at half the level, and with nothing
 *      playing it burns low and does not go out.
 *
 *   C. It never flashes. Over the whole song, drums, puffs of air and all, the
 *      picture's mean moves by less than 2% of white in any thirtieth of a
 *      second, and next to none of its movement is at 8 to 12 times a second.
 *      A drum is light at ONE place, and another place the next time.
 *
 *      And it is slow enough to sit with. The look was "very fast" (the owner,
 *      2027-01-02, from a film in the dark): each flame swells at most twice in
 *      a second, a coal takes longer than a beat to go out, no place in the
 *      picture leaps, and the dish turns at under half the speed it had.
 *
 *   D. The same fire at 30, 60 and 120 frames a second.
 *
 *   E. The plate (the lab, the real shaders). Both dials at 0 is the plate to
 *      the byte that a build without a line of this draws. At 1 the clear dish
 *      is lit as the fires' law says at sixteen places, the black water lets
 *      one part in a hundred through, and a pour or a drop of oil is a window.
 *
 * `--fault=strobe` (the hearth on the kick), `--fault=deaf` (a fire on a
 * timer), `--fault=buzz` (its puffs at ten a second), `--fault=painted` (one
 * orange at every heat), `--fault=quick` (the hearth's fire and coals of
 * December, and that look's clock) must each go red. `--node` stops before the lab.
 */
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';

const FAULT = process.argv.find((a) => a.startsWith('--fault='))?.slice(8) ?? '';
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };

/** December's numbers put back, in memory: a hearth of half a metre, coals gone in half a second, the liquid at its first speed. */
const QUICK = {
  name: 'quick',
  setup(b) {
    b.onLoad({ filter: /src[\\/](lib[\\/]fireLamp|presetsNight)\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      let s = readFileSync(a.path, 'utf8');
      const swap = (re, to) => { if (!re.test(s)) throw new Error(`firelight: the quick control found no ${re} in ${a.path}`); s = s.replace(re, to); };
      if (/fireLamp/.test(a.path)) {
        for (const [re, to] of [[/base: 2\.0,/, 'base: 0.51,'], [/base: 1\.3,/, 'base: 0.33,'], [/base: 0\.85,/, 'base: 0.21,'], [/WANDER_S = [\d.]+/, 'WANDER_S = 0.7'], [/COAL_UP_S = [\d.]+, COAL_DOWN_S = [\d.]+/, 'COAL_UP_S = 0.1, COAL_DOWN_S = 0.45'], [/COAL_SPENT = [\d.]+/, 'COAL_SPENT = 9']]) swap(re, to);
      } else swap(/(id: 'embers'[\s\S]*?globalSpeed: )[\d.]+/, '$10.012');
      return { contents: s, loader: 'ts' };
    });
  },
};
const lawsOut = 'node_modules/.cache/firelight-laws.mjs';
await build({
  stdin: { contents: "export * from './src/lib/fireLamp.ts'; export { INK_ABS, INK_THIN } from './src/gpu/wgsl/plateFireLight.ts'; export { cie, planck } from './src/lib/filmTable.ts'; export { EMBERS } from './src/presetsNight.ts'; export { lookSpeed } from './src/lib/tempoPace.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: lawsOut, logLevel: 'warning', plugins: FAULT === 'quick' ? [QUICK] : [],
});
const L = await import(pathToFileURL(`${process.cwd()}/${lawsOut}`).href);
const encode = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// ── A. A fire's colour and its puffs ───────────────────────────────
{
  /*
    A blackbody as linear sRGB, white being the screen's own (D65): a fire is
    seen beside the desk and the other looks on the same screen, so it is not
    warmed or cooled to any lamp's white first.
  */
  const body = (K) => {
    const xyz = [0, 0, 0];
    for (let nm = 380; nm <= 780; nm += 5) { const p = L.planck(nm, K), e = L.cie(nm); for (let q = 0; q < 3; q++) xyz[q] += p * e[q]; }
    return xyz;
  };
  const rgb = ([x, y, z]) => [3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.204 * y + 1.057 * z];
  const linear = (K) => rgb(body(K));
  const flame = linear(L.FLAME_K), coal = linear(L.COAL_K), out = new Float32Array(8);
  L.fireLightAt(1, 1, out, 0); L.fireLightAt(FAULT === 'painted' ? 1 : 0, 1, out, 4);
  if (FAULT === 'painted') for (let c = 4; c < 7; c++) out[c] *= 0.2;
  const green = [out[1] / out[0], out[5] / out[4]], want = [flame[1] / flame[0], coal[1] / coal[0]];
  check('a fed flame is the orange of 2200 K and an ember the red of 1650 K', Math.abs(green[0] / want[0] - 1) < 0.1 && Math.abs(green[1] / want[1] - 1) < 0.25,
    `green for each part of red: flame ${green[0].toFixed(3)} (a blackbody ${want[0].toFixed(3)}), ember ${green[1].toFixed(3)} (${want[1].toFixed(3)})`);
  const fall = luma(out[4], out[5], out[6]) / luma(out[0], out[1], out[2]), real = luma(...coal) / luma(...flame);
  check('and it loses its light as it cools, as a blackbody does', Math.abs(fall / real - 1) < 0.25, `an ember gives ${(100 * fall).toFixed(1)}% of the flame's light, a blackbody ${(100 * real).toFixed(1)}%`);
}

// ── The song: quiet, loud, quiet, then nothing ─────────────────────
const QUIET = 30, LOUD = 30, END = 90, SILENT = 110;
/** What the ear gives at `t`: 122 beats a minute, `gain` the record's level. Drums stand in both parts; the chorus is thicker. */
const songAt = (t, gain) => {
  if (t >= END) return null;
  const loud = t >= QUIET && t < QUIET + LOUD, beat = (t * 122 / 60) % 1, hat = (t * 244 / 60) % 1;
  const kick = Math.exp(-beat * 5), k = gain * (loud ? 1 : 0.55);
  return {
    bass: k * (0.25 + 0.55 * kick), mid: k * (0.35 + 0.12 * Math.sin(t * 1.7) + (loud ? 0.15 : 0)),
    treble: k * (0.15 + 0.35 * Math.exp(-hat * 7)), energy: k * (0.35 + 0.25 * kick),
  };
};
/** The mean of the picture the fires make of a clear dish, as shown (0 to 1): sixteen by nine places. */
const NX = 32, NY = 18;
const pictureOf = (f, into) => {
  let m = 0;
  for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++, k++) {
    let r = 0, g = 0, b = 0;
    for (let q = 0; q < L.FIRE_LIGHTS; q++) {
      const dx = ((i + 0.5) / NX - f.at[q * 4]) * 16 / 9 / f.at[q * 4 + 2], dy = ((j + 0.5) / NY - f.at[q * 4 + 1]) / f.at[q * 4 + 2];
      if (!(f.at[q * 4 + 2] > 0)) continue;
      const s = 1 / (1 + dx * dx + dy * dy) ** 2;
      r += f.light[q * 4] * s; g += f.light[q * 4 + 1] * s; b += f.light[q * 4 + 2] * s;
    }
    const top = Math.max(r, g, b), held = top > 0.7 ? (0.7 + 0.3 * (1 - Math.exp(-(top - 0.7) / 0.3))) / top : 1;
    const v = luma(encode(r * held), encode(g * held), encode(b * held));
    if (into) into[k] = v;
    m += v;
  }
  return m / (NX * NY);
};
/** The kick's puffs, a new place each: 0.18 s of air, as lib/areaBreath.ts blows one. */
const puffs = (f, t, on) => {
  if (!on || t >= END) return;
  const n = Math.floor(t * 122 / 60), since = t - n * 60 / 122;
  if (since > 0.18) return;
  const a = n * 2.4;
  L.windOnFire(f, 0.5 + 0.13 * Math.cos(a), 0.5 + 0.08 * Math.sin(a), Math.cos(a + 1), Math.sin(a + 1), 0.5 * (1 - since / 0.18));
};
const play = (fps, { gain = 1, flicker = 1, wind = true, sound = true } = {}) => {
  const f = L.fireLamp(), n = SILENT * fps, burn = new Float64Array(n), mean = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / fps, s = sound && FAULT !== 'deaf' ? songAt(t, gain) : null;
    puffs(f, t, wind);
    L.stepFire(f, 1 / fps, s, 1, flicker);
    if (FAULT === 'strobe' && s) L.fireLightAt(Math.min(1.2, f.heat[0] * 0.4 + s.bass), 1, f.light, 0);
    if (FAULT === 'buzz') L.fireLightAt(f.heat[0] * (1 + 0.15 * Math.sin(2 * Math.PI * 10 * t)), 1, f.light, 0);
    burn[i] = f.burn; mean[i] = pictureOf(f);
  }
  return { burn, mean, fps };
};
const over = (r, a, b, key = 'mean') => { let s = 0, n = 0; for (let i = Math.round(a * r.fps); i < b * r.fps; i++) { s += r[key][i]; n++; } return s / n; };

// ── B. It follows the song ─────────────────────────────────────────
const song = play(60), half = play(60, { gain: 0.5 }), still = play(60, { flicker: 0, wind: false });
{
  const before = over(song, 20, 30), loud = over(song, 36, 46), after = over(song, 70, 88), gone = over(song, 104, 110);
  check('the light rises with the chorus and sinks when it ends', loud > 1.25 * before && after < 0.9 * loud,
    `mean of the picture: verse ${(100 * before).toFixed(1)}%, chorus ${(100 * loud).toFixed(1)}%, after it ${(100 * after).toFixed(1)}%`);
  // How long each takes, on the fire's own height with no flicker: from the change to two thirds of the way.
  const until = (from, a, b) => { const at = a + (b - a) * 0.632; let i = Math.round(from * 60); while (i < still.burn.length && (b > a ? still.burn[i] < at : still.burn[i] > at)) i++; return i / 60 - from; };
  const top = Math.max(...still.burn.slice(30 * 60, 45 * 60)), low = Math.min(...still.burn.slice(60 * 60, 80 * 60));
  const up = until(30, still.burn[30 * 60 - 1], top), down = until(60, still.burn[60 * 60 - 1], low);
  check('over seconds, and it sinks more slowly than it rose', up > 1.2 && up < 6 && down > up && down < 10, `two thirds of the way up in ${up.toFixed(1)} s, down in ${down.toFixed(1)} s`);
  const swing = (r) => over(r, 36, 46, 'burn') - over(r, 20, 30, 'burn');
  check('a record at half the level feeds it as much', Math.abs(swing(half) / swing(song) - 1) < 0.2, `the chorus lifts it ${swing(song).toFixed(2)} at full level, ${swing(half).toFixed(2)} at half`);
  check('with nothing playing it burns low and does not go out', gone > 0.15 * loud && gone < 0.8 * loud, `${(100 * gone).toFixed(1)}% with the music gone, chorus ${(100 * loud).toFixed(1)}%`);
}

// ── C. It never flashes ────────────────────────────────────────────
{
  let most = 0, when = 0;
  for (let i = 2; i < END * 60; i++) { const d = Math.abs(song.mean[i] - song.mean[i - 2]); if (d > most) { most = d; when = i / 60; } }
  check('no thirtieth of a second moves the whole picture by 2% of white', most < 0.02, `at most ${(100 * most).toFixed(2)}% (at ${when.toFixed(1)} s)`);
  // Its movement by rate over 64 s of the song: each second's share of the swing, from a plain transform with a smooth window.
  const N = 3840, from = 15 * 60, x = Array.from({ length: N }, (_, i) => song.mean[from + i]);
  const mid = x.reduce((a, v) => a + v, 0) / N;
  const power = (a, b) => { let p = 0; for (let k = Math.ceil(a * N / 60); k < b * N / 60; k++) { let c = 0, s = 0; for (let i = 0; i < N; i++) { const w = (x[i] - mid) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); c += w * Math.cos(2 * Math.PI * k * i / N); s += w * Math.sin(2 * Math.PI * k * i / N); } p += c * c + s * s; } return p; };
  const slow = power(1 / 64, 0.5), flick = power(1, 5), bad = power(8, 12);
  check('most of its movement is slower than half a second, a little is flicker, and next to none is near ten a second', slow > 2 * flick && flick > 1e-4 * slow && bad < 0.01 * flick,
    `for each part of slow movement, ${(flick / slow).toFixed(4)} between 1 and 5 a second and ${(bad / slow).toExponential(1)} between 8 and 12`);
  // One drum on a low fire: where it is and how much of the picture it is.
  const f = L.fireLamp(), was = new Float64Array(NX * NY), now = new Float64Array(NX * NY), spots = [];
  let whole = 0, part = 1;
  for (let i = 0; i < 180; i++) L.stepFire(f, 1 / 60, null, 1, 0);
  for (const [x, y] of [[0.36, 0.42], [0.62, 0.57]]) {
    const m0 = pictureOf(f, was);
    let peak = 0, at = null, m1 = m0, lit = 0;
    for (let i = 0; i < 30; i++) {
      if (i < 11) L.windOnFire(f, x, y, 1, 0, 0.5);
      L.stepFire(f, 1 / 60, null, 1, 0); const m = pictureOf(f, now);
      if (Math.abs(m - m0) > Math.abs(m1 - m0)) m1 = m;
      for (let k = 0; k < now.length; k++) if (now[k] - was[k] > peak) { peak = now[k] - was[k]; at = [(k % NX + 0.5) / NX, (Math.floor(k / NX) + 0.5) / NY]; lit = now.reduce((a, v, q) => a + (v - was[q] > peak / 2 ? 1 : 0), 0) / now.length; }
    }
    spots.push({ peak, at }); whole = Math.max(whole, Math.abs(m1 - m0)); part = Math.min(part, 1 - lit);
    for (let i = 0; i < 180; i++) L.stepFire(f, 1 / 60, null, 1, 0);
  }
  const apart = Math.hypot((spots[0].at[0] - spots[1].at[0]) * 16 / 9, spots[0].at[1] - spots[1].at[1]);
  check('a drum wakes one ember where it lands, and the next one another', spots.every((s) => s.peak > 0.12) && apart > 0.3 && part > 0.85 && whole < 0.03,
    `each brightens by ${spots.map((s) => (100 * s.peak).toFixed(0) + '%').join(' and ')} of white over under ${(100 * (1 - part)).toFixed(0)}% of the picture, ${apart.toFixed(2)} apart; the whole picture moves ${(100 * whole).toFixed(1)}%`);
}

// ── C, the second half. It is slow ─────────────────────────────────
{
  /*
    Swells a second of each flame by itself in the chorus, the song, the puffs of
    air and all: a swell is a rise of a fiftieth of its light and a fall of as
    much. Then the fastest any one place in the picture changes in a tenth of a
    second, and how long a coal takes to lose two thirds of its light. The bars
    lie between December's fire (the `quick` control) and this one.
  */
  const f = L.fireLamp(), fps = 60, swells = [0, 0, 0], low = [9, 9, 9], high = [0, 0, 0], up = [true, true, true], seen = [];
  let leap = 0;
  for (let i = 0; i < 55 * fps; i++) {
    const t = i / fps;
    puffs(f, t, true); L.stepFire(f, 1 / fps, songAt(t, 1), 1, 1);
    if (t < 35) continue;
    for (let q = 0; q < 3; q++) {
      const h = f.heat[q];
      if (up[q]) { high[q] = Math.max(high[q], h); if (h < high[q] * 0.98) { swells[q]++; up[q] = false; low[q] = h; } }
      else { low[q] = Math.min(low[q], h); if (h > low[q] * 1.02) { up[q] = true; high[q] = h; } }
    }
    if (i % 3) continue;
    const now = new Float64Array(NX * NY); pictureOf(f, now); seen.push(now);
    const was = seen[seen.length - 3];
    if (was) for (let k = 0; k < now.length; k++) leap = Math.max(leap, Math.abs(now[k] - was[k]));
  }
  const rate = swells.map((n) => n / 20);
  check('each flame swells at most twice in a second, as a big fire does', Math.max(...rate) <= 2 && Math.min(...rate) > 0.3, `${rate.map((r) => r.toFixed(2)).join(', ')} a second (December's fire 2.40, 3.00 and 3.20)`);
  check('no place in the picture leaps', leap < 0.125, `at most ${(100 * leap).toFixed(0)}% of white in a tenth of a second, drums and all (December's 14%)`);
  const g = L.fireLamp();
  for (let i = 0; i < 120; i++) L.stepFire(g, 1 / 120, null, 1, 0);
  let top = 0, at = 0, gone = 0;
  for (let i = 0; i < 720 && !gone; i++) {
    if (i < 22) L.windOnFire(g, 0.5, 0.5, 1, 0, 0.5);
    L.stepFire(g, 1 / 120, null, 1, 0);
    const c = Math.max(...g.coal);
    if (c > top) { top = c; at = i; } else if (c < top / Math.E) gone = (i - at) / 120;
  }
  check('a coal takes longer than a beat to go out', gone > 0.7, `${gone.toFixed(2)} s to a third, from ${(at / 120).toFixed(2)} s after the puff`);
  const pace = L.lookSpeed(L.EMBERS.settings), first = L.lookSpeed({ ...L.EMBERS.settings, globalSpeed: 0.012 });
  check("and the liquid's own clock is under half December's", pace < 0.5 * first, `${(100 * pace / first).toFixed(0)}% of it`);
}

// ── D. The same at any frame rate ──────────────────────────────────
{
  const slow = play(30, { flicker: 0 }), fast = play(120, { flicker: 0 }), mid = play(60, { flicker: 0 });
  let most = 0;
  for (let s = 5; s < SILENT; s += 0.5) most = Math.max(most, Math.abs(over(slow, s - 0.5, s) - over(mid, s - 0.5, s)), Math.abs(over(fast, s - 0.5, s) - over(mid, s - 0.5, s)));
  check('30, 60 and 120 frames a second burn alike', most < 0.012, `at most ${(100 * most).toFixed(2)}% of white apart over any half second`);
}

const done = () => { const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} ok`); process.exit(bad.length ? 1 : 0); };
if (FAULT || process.argv.includes('--node')) done();

// ── E. The plate ───────────────────────────────────────────────────
const { openLab } = await import('./lab.mjs');
let cut = 0;
/** The black water's word out of a test it shares, last in the list (detail.ts) or first (layer0.ts, beside the side lamps since 46j-4g: this check stopped there, before it drew a picture). */
const uninked = (l) => l.replace(' || U.inkWater > 0.001', '').replace('U.inkWater > 0.001 || ', '');
/** The plate with every line of the fire and the black water taken out: what both dials at 0 must draw to the byte. */
const BEFORE = {
  name: 'before-firelight',
  setup(b) {
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/](display|layer0|detail)\.ts$/ }, async (a) => {
      const { readFileSync } = await import('node:fs');
      const lines = readFileSync(a.path, 'utf8').split('\n');
      const out = lines.filter((l) => !/^\s*if \(U\.(inkWater|fireLamp) > 0\.001\) \{.*\}\s*(\/\/.*)?$/.test(l)).map(uninked);
      cut += lines.length - out.length + lines.filter((l) => uninked(l) !== l).length;
      if (/U\.(inkWater|fireLamp)/.test(out.join('\n'))) throw new Error(`firelight: the control left a line of it in ${a.path}`);
      return { contents: out.join('\n'), loader: 'ts' };
    });
  },
};
// Two flames and a coal standing still, bright enough to reach the shoulder over the first.
const fires = { at: [0.3, 0.35, 0.3, 0, 0.7, 0.6, 0.2, 0, 0.5, 0.8, 0.1, 0, 0, 0, 0, 0, 0, 0, 0, 0], light: [2.2, 0.6, 0.05, 0, 0.9, 0.2, 0.01, 0, 0.5, 0.08, 0.002, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
const SPOTS = [0.2, 0.4, 0.6, 0.8].flatMap((x) => [0.2, 0.4, 0.6, 0.8].map((y) => [x, y]));
const scene = async ({ fires, spots, full }) => {
  const SIZE = 400;
  const cam = { zoom: 1, macroAmount: 0, cx: 0.5, cy: 0.5, bubbles: 0, fires };
  const hash = (p) => { let h = 2166136261; for (let i = 0; i < p.length; i++) h = Math.imul(h ^ p[i], 16777619) >>> 0; return h; };
  const shot = async (set, c = cam) => new Uint8ClampedArray(await lab.render(SIZE, { lampGround: 1, saturationBoost: 1, ...set }, c));
  // A place in the picture as read out, its rows running down.
  const mean = (p, [u, v], r = 3) => {
    const s = [0, 0, 0]; let n = 0;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const k = 4 * (Math.round(u * SIZE) + i + (Math.round(v * SIZE) + j) * SIZE); for (let c = 0; c < 3; c++) s[c] += p[k + c]; n++; }
    return s.map((x) => x / n);
  };
  await lab.create(256);
  const bare = full ? await shot({}) : null, lit = full ? await shot({ fireLamp: 1 }) : null, half = full ? await shot({ fireLamp: 0.5 }) : null, ink = full ? await shot({ inkWater: 1 }) : null;
  const pool = [0.3, 0.6], oil = [0.66, 0.4];
  lab.dyeDisc(pool[0], pool[1], 0.09, [0.05, 0.6, 1.6], 0.5);
  lab.flush(); await lab.step(2);
  const water = full ? await shot({}) : null;
  lab.solver().addMix(oil[0], oil[1], 0.08, { oil: 1 });
  lab.flush(); await lab.step(2);
  const off = await shot({ fireLamp: 0, inkWater: 0 });
  const off2 = await shot({ fireLamp: 0, inkWater: 0, layerCount: 2, lampGround: 0.4 }, { ...cam, backPlate: true, backRotation: 0.7 });
  const hashes = [hash(off), hash(off2)];
  if (!full) return { hashes };
  const dark = await shot({ inkWater: 1 });
  // A place in the dish as a place in the picture: the frame shows the middle two thirds of the dish
  // (`uvToFluid`, lib/fireLamp.ts frameToPlate), and the dish's y runs up where the picture's rows run down.
  const up = ([x, y]) => [0.5 + 1.5 * (x - 0.5), 0.5 - 1.5 * (y - 0.5)];
  return {
    hashes, bare: spots.map((q) => mean(bare, q)), lit: spots.map((q) => mean(lit, q)), half: spots.map((q) => mean(half, q)), ink: spots.map((q) => mean(ink, q)),
    clear: mean(water, up([0.5, 0.25])), pool: [mean(water, up(pool)), mean(off, up(pool)), mean(dark, up(pool))], oil: [mean(off, up(oil)), mean(dark, up(oil))], beside: mean(dark, up([0.5, 0.25])),
  };
};
const run = async (opts, full) => { const { page, close } = await openLab(opts); try { return await page.evaluate(scene, { fires, spots: SPOTS, full }); } finally { await close(); } };
const [out, before] = await Promise.all([run({}, true), run({ plugins: [BEFORE], tag: 'before-firelight' }, false)]);
if (process.env.FIRE_RAW) console.log(JSON.stringify(out));
const lin = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const f = (a) => a.map((v) => v.toFixed(0)).join(',');
check('both dials at 0 is the plate to the byte without either, one plate and two', out.hashes[0] === before.hashes[0] && out.hashes[1] === before.hashes[1] && cut >= 6,
  `now ${out.hashes.map((h) => h.toString(16))}, before ${before.hashes.map((h) => h.toString(16))}, ${cut} lines cut`);
const held = (rgb) => { const top = Math.max(...rgb), h = top > 0.7 ? 0.7 + 0.3 * (1 - Math.exp(-(top - 0.7) / 0.3)) : top; return rgb.map((v) => v * h / Math.max(top, 1e-9)); };
// The fires' y runs up the frame, as the shader's uv does; the picture's rows run down.
const firesAt = ([u, down], v = 1 - down) => [0, 1, 2].map((c) => { let s = 0; for (let q = 0; q < 3; q++) { const r = fires.at[q * 4 + 2]; s += fires.light[q * 4 + c] / (1 + ((u - fires.at[q * 4]) / r) ** 2 + ((v - fires.at[q * 4 + 1]) / r) ** 2) ** 2; } return s; });
let worst = 0, worstHalf = 0;
SPOTS.forEach((q, k) => {
  const glass = out.bare[k].map(lin), fire = firesAt(q);
  const want = held(glass.map((v, c) => v * fire[c])), wantHalf = held(glass.map((v, c) => v * (0.5 + 0.5 * fire[c])));
  worst = Math.max(worst, ...want.map((v, c) => Math.abs(v - lin(out.lit[k][c]))));
  worstHalf = Math.max(worstHalf, ...wantHalf.map((v, c) => Math.abs(v - lin(out.half[k][c]))));
});
check('a clear dish is lit as the fires\' law says at sixteen places', worst < 0.012, `off by at most ${worst.toFixed(4)} of white; the brightest ${f(out.lit.reduce((a, b) => (b[0] > a[0] ? b : a)))}, the darkest ${f(out.lit.reduce((a, b) => (b[0] < a[0] ? b : a)))}`);
check('and half way is half of each lamp', worstHalf < 0.012, `off by at most ${worstHalf.toFixed(4)}`);
const through = out.ink.map((a, k) => lin(a[1]) / lin(out.bare[k][1]));
check('the black water lets one part in a hundred through', Math.max(...through) < 0.02 && Math.min(...through) > 0.004, `${(100 * Math.min(...through)).toFixed(2)} to ${(100 * Math.max(...through)).toFixed(2)}% of the light`);
const took = out.pool[1].map((v, c) => Math.max(0, -2.2 * Math.log(Math.max(v, 1) / out.clear[c])));
const left = Math.exp(-L.INK_ABS * Math.exp(-L.INK_THIN * took.reduce((a, v) => a + v, 0) / 3)), got = lin(out.pool[2][0]) / lin(out.pool[1][0]);
check('a pour pushes it aside by as much colour as it brings', Math.abs(got - left) < 0.06 && got > 0.5, `a pool taking ${took.map((v) => v.toFixed(2))} lets ${got.toFixed(2)} of its light by, the law ${left.toFixed(2)}`);
const window = lin(out.oil[1][1]) / lin(out.oil[0][1]);
check('and clear oil is a window in it', window > 0.6 && lin(out.beside[1]) < 0.03, `oil passes ${(100 * window).toFixed(0)}% of what it did, the water beside it reads ${f(out.beside)}`);
done();
