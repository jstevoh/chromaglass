#!/usr/bin/env node
/**
 * The Ferro Drop look: one drop, three dyes, a calm magnet, the closeup
 * riding the drop (PLAN.md 29e).
 *
 *   npm run ferrodroplook        (node only; the app's own pour, looks and camera)
 *   npm run ferrodroplook -- --owed=look,onedrop,follow
 *
 * What was asked (the owner, of a ferrofluid-and-ink film): one black drop
 * walked slowly through three colours by a magnet, filmed close, with none of
 * the paint's cells round it. No look on the list does that. Ferro Paint pours
 * 177 drops edge to edge and Magnet Garden a ring of them; both walk the
 * magnet at 0.5 or more; and the closeup cannot follow a drop of ferrofluid
 * at all. It finds its subject in the dye (src/lib/macroCamera.ts reads
 * `density`, src/engine/frame/macro.ts hands it `readDensity`), and the drop
 * is where the dye is not: it pushes the dye out of its way (phaseDisplace).
 * So the camera rides whatever colour is beside the drop and the drop walks
 * out of the frame.
 *
 * Three things have to be built, and each has a line that stays owed until it
 * is there:
 *
 *   look     the preset `ferro-drop` in PRESETS (src/presets.ts), which the
 *            desk's grid and the phone's list both read, so one entry ships on
 *            both. Three dyes in its contract, and all three on the plate at
 *            once: with the colour journey running (Hue Journey, on by default),
 *            a look of three shows two
 *            (dyesOnPlate). The magnet's walk at 0.35 or under: calmer than
 *            either look that walks one today (0.5 and 0.7), and more than
 *            none. The cells and the maze off, a closeup, and Follow.
 *   onedrop  its pour. PRESET_PHASE_POUR (src/presetPlate.ts) gives the look a
 *            shape of its own and phasePour (src/lib/phasePour.ts) lays it.
 *            Laid on a plate here as the solver lays a splat, it is ONE body
 *            of liquid, near the middle, and Ferrofluid Scale is its size.
 *            One splat or several that overlap are the same to this check. It
 *            has to be thick enough to be ferrofluid: the solver parts black
 *            from clear at half full, so a splat laid thinner than that goes
 *            back to nothing on the plate, and counts as no drop here.
 *   follow   the camera. The contract this check calls: MacroField, what the
 *            frame loop hands MacroCamera.update, gains
 *
 *                drop?: { x: number; y: number } | null
 *
 *            the middle of the ferrofluid drop in plate coordinates (0 to 1,
 *            as aimX and aimY are). In Follow, given a drop, the camera rides
 *            it; given none, it does what it does today. The same file
 *            exports what finds the drop,
 *
 *                ferroDropAt(phase: Float32Array, size: number)
 *                    : { x: number; y: number } | null
 *
 *            the middle of the biggest body of ferrofluid in a square field of
 *            it (0 clear, 1 full), a droplet that has come away from it left
 *            out, and null where there is none. How the frame loop comes by
 *            that field is the builder's: `readPhase()` is a readback made for
 *            the checks and too slow for every frame, so a coarse one a few
 *            times a second, eased, is the likely way. What this check holds
 *            is that the finder finds, that the camera uses what it is handed,
 *            and that the loop hands it a drop the finder found.
 *
 * The drop here is walked by the look's own magnet path at 0.35
 * (src/engine/frame/magnet.ts), under a 6x closeup, which is the zoom
 * `npm run steadycam` measures at. The plate round it is the hard case, and
 * the real one: a ground of dye with a hole where the drop is, and a brighter
 * body of dye lying off to one side for the camera to prefer.
 *
 * What proves the lines can see: the ring and the scatter go through the same
 * counter and read as many drops, and a splat too thin to be ferrofluid as none; the same camera on the same walk holds a
 * body of DYE in frame, so the walk is one it can follow and the bar one it
 * can meet; and the same camera today, on the ferrofluid drop, loses it.
 *
 * `--owed=<id>` marks a line whose build has not landed: it prints as owed
 * while main still has no such thing at all (no preset, the fallback ring, a
 * camera that ignores the drop). Half built is red, not owed, and an owed
 * line that passes is red too, so the build takes its id out of
 * scripts/checks.json and leaves the lines and the bars alone.
 */
import { build } from 'esbuild';
import { readdirSync, readFileSync } from 'node:fs';

const IDS = ['look', 'onedrop', 'follow'];
const owed = new Set((process.argv.find((a) => a.startsWith('--owed='))?.slice(7) ?? '').split(',').filter(Boolean));
for (const id of owed) if (!IDS.includes(id)) { console.error(`--owed=${id}: no such line; it is one of ${IDS.join(', ')}`); process.exit(1); }

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok });
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};
/** A line that waits on its build: owed only while `absent`, main's own way of not having it. */
const owedCheck = (id, name, ok, detail, absent) => {
  if (!owed.has(id)) return check(name, ok, detail);
  if (ok) return check(name, false, `${detail}; it passes, so it is no longer owed: take "${id}" out of --owed`);
  if (!absent) return check(name, false, `${detail}; owed, but something has been built and it still misses`);
  console.log(` owed  ${name} — ${detail}`);
};

const out = 'node_modules/.cache/ferrodroplook-lib.mjs';
await build({
  stdin: {
    contents: [
      "import * as camera from './src/lib/macroCamera.ts';",
      // By way of the namespace: a name main has not got yet is undefined there, not a build that stops.
      "export const { MacroCamera, ferroDropAt } = camera;",
      "export { stream } from './src/lib/rng.ts';",
      "export { DEFAULT_SETTINGS } from './src/types.ts';",
      "export { PRESETS } from './src/presets.ts';",
      "export { PRESET_CONTRACTS, dyesOnPlate, phasePourShape } from './src/presetPlate.ts';",
      "export { phasePour } from './src/lib/phasePour.ts';",
    ].join('\n'),
    resolveDir: '.', loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
  define: { 'import.meta.env.DEV': 'false' },
});
const L = await import(`../${out}`);

const ID = 'ferro-drop';
const CALM = 0.35;

// ── 1. The look ───────────────────────────────────────────────────────
const preset = L.PRESETS.find((p) => p.id === ID);
{
  const S = { ...L.DEFAULT_SETTINGS, ...(preset?.settings ?? {}) };
  const dyes = L.PRESET_CONTRACTS[ID] ?? [];
  const journey = (S.hueJourney ?? 0) > 0;
  const wants = [
    ['three different dyes, all on the plate', dyes.length === 3 && new Set(dyes).size === 3 && L.dyesOnPlate(dyes.length, journey) === 3, `dyes ${dyes.join(', ') || 'none'}${journey ? ', journey on' : ''}`],
    [`the magnet walks, at ${CALM} or under`, S.magnetWalk > 0 && S.magnetWalk <= CALM && S.magnetStrength > 0, `walk ${S.magnetWalk}, strength ${S.magnetStrength}`],
    ['the cells and the maze off', !S.macroCells && !S.ferroLabyrinth, `cells ${S.macroCells}, labyrinth ${S.ferroLabyrinth}`],
    ['ferrofluid drawn', S.phaseAmount > 0.5, `ferrofluid ${S.phaseAmount}`],
    ['a closeup that follows', S.macroZoom > 1.05 && S.macroCamera === 'follow', `zoom ${S.macroZoom}, camera ${S.macroCamera}`],
  ];
  const missed = wants.filter(([, ok]) => !ok);
  owedCheck('look', 'Ferro Drop is a look: three dyes, a calm magnet walk, the cells off, a closeup that follows',
    preset && !missed.length,
    preset ? (missed.length ? missed.map(([n, , d]) => `not ${n} (${d})`).join('; ') : wants.map(([, , d]) => d).join('; ')) : `no preset "${ID}" among ${L.PRESETS.length} looks`,
    !preset && !dyes.length);

  // The two ferrofluid looks by name, not every look: a second calm one later is no fault of this look's.
  const walks = ['magnet-garden', 'ferro-paint'].map((id) => L.PRESETS.find((p) => p.id === id)?.settings.magnetWalk ?? 0);
  check('control: the two looks that walk a drop today walk it faster than that, so the calm bar parts them',
    walks.every((w) => w > CALM), `Magnet Garden ${walks[0]}, Ferro Paint ${walks[1]}`);
}

// ── 2. The pour ───────────────────────────────────────────────────────
/**
 * The bodies of liquid a pour leaves: every splat laid as the solver lays one
 * (amount * (1 - d²) out to its radius, adding, full at 1), then the wet
 * parts that touch counted as one. Wet is half full, where the solver parts
 * black from clear: less than that drains away. `full` is its thickest point.
 */
const G = 256, WET = 1 / 2, FULL = 0.8;
function bodies(drops) {
  const f = new Float32Array(G * G);
  for (const d of drops) {
    const r = d.r * G, x = d.x * G, y = d.y * G;
    for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(G - 1, Math.ceil(y + r)); j++) {
      for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(G - 1, Math.ceil(x + r)); i++) {
        const q = ((i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2) / (r * r);
        if (q < 1) f[j * G + i] = Math.min(1, f[j * G + i] + d.amount * (1 - q));
      }
    }
  }
  const seen = new Uint8Array(G * G), found = [];
  for (let k = 0; k < G * G; k++) {
    if (seen[k] || f[k] < WET) continue;
    const stack = [k]; seen[k] = 1;
    let n = 0, sx = 0, sy = 0, full = 0;
    while (stack.length) {
      const c = stack.pop(), i = c % G, j = (c / G) | 0;
      n++; sx += i + 0.5; sy += j + 0.5; full = Math.max(full, f[c]);
      for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) {
        const m = b * G + a;
        if (a >= 0 && b >= 0 && a < G && b < G && !seen[m] && f[m] >= WET) { seen[m] = 1; stack.push(m); }
      }
    }
    found.push({ r: Math.sqrt(n / Math.PI) / G, x: sx / n / G, y: sy / n / G, full });
  }
  return found.sort((a, b) => b.r - a.r);
}
{
  const shape = L.phasePourShape(ID);
  const own = preset?.settings.phaseScale ?? L.DEFAULT_SETTINGS.phaseScale;
  const at = [0.1, own, 0.5, 0.9].sort((a, b) => a - b).map((s) => ({ s, b: bodies(L.phasePour(shape, s)) }));
  const one = at.every(({ b }) => b.length === 1 && b[0].full >= FULL);
  const r = (s) => at.find((a) => a.s === s).b[0].r;
  // Under 0.03 of the plate it is a bead, over 0.2 it is most of the picture and has nowhere to walk.
  const sized = one && r(own) >= 0.03 && r(own) <= 0.2;
  const grows = one && at.every((a, i) => i === 0 || a.b[0].r >= at[i - 1].b[0].r) && r(0.9) >= 1.5 * r(0.1);
  const middle = one && at.every(({ b }) => Math.hypot(b[0].x - 0.5, b[0].y - 0.5) <= 0.15);
  owedCheck('onedrop', 'Ferro Drop pours one drop, near the middle, 0.03 to 0.2 of the plate across its radius, and Ferrofluid Scale is its size (0.9 at least half as wide again as 0.1)',
    one && sized && grows && middle,
    `poured as "${shape}": ${at.map(({ s, b }) => `${b.length} ${b.length === 1 ? 'drop' : 'drops'} at Scale ${s} (radius ${b[0]?.r.toFixed(3) ?? 'none'}, ${b[0]?.full.toFixed(2) ?? 0} full)`).join(', ')}`,
    // Owed only while there is no look either: a look that ships on the fallback ring is half built.
    shape === 'ring' && !preset);

  // The scatter at Ferro Paint's Scale; at a fine one its drops touch and count as a sheet.
  const ring = bodies(L.phasePour('ring', 0.1)), scatter = bodies(L.phasePour('scatter', 0.3));
  const single = bodies([{ x: 0.5, y: 0.5, r: 0.1, amount: 0.9 }]);
  const thin = bodies([{ x: 0.5, y: 0.5, r: 0.1, amount: 0.4 }]);
  check('control: the counter reads the ring as many drops, the scatter as more, one splat as one drop of its own size, and a splat too thin to be ferrofluid as none',
    ring.length >= 5 && scatter.length >= 20 && single.length === 1 && single[0].r > 0.06 && single[0].r < 0.1 && !thin.length,
    `ring ${ring.length}, scatter ${scatter.length}, one splat ${single.length} (radius ${single[0]?.r.toFixed(3)} of 0.1), a thin one ${thin.length}`);
}

// ── 3. The camera ─────────────────────────────────────────────────────
const SIZE = 192, FPS = 60, DT = 1 / FPS, SECONDS = 30, SETTLE = 4, ZOOM = 6, SPAN = 1 / 1.5;
/** The look's magnet, `t` seconds in: src/engine/frame/magnet.ts's walk about the middle. */
const magnetAt = (sec) => {
  const t = sec * 0.35 * (0.6 + 0.6 * CALM);
  return { x: 0.5 + 0.34 * CALM * Math.sin(t * 0.9), y: 0.5 + 0.28 * CALM * Math.sin(t * 1.3 + 1.1) };
};
const R = 9;             // the drop, in cells: 0.047 of the plate, half the closeup's height
/**
 * The plate at one moment. `ferro`: a ground of dye parted from the drop, with
 * a brighter body of dye off to one side. Otherwise the thing that walks IS a
 * body of dye on bare glass, which is what the camera was built to follow.
 */
function plate(field, at, ferro) {
  const x = at.x * SIZE, y = at.y * SIZE, x1 = magnetAt(0).x * SIZE + 14, y1 = magnetAt(0).y * SIZE + 4;
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const d2 = (i - x) ** 2 + (j - y) ** 2;
    field[j * SIZE + i] = ferro
      ? (d2 < R * R ? 0 : 0.6 + 2.4 * Math.exp(-((i - x1) ** 2 + (j - y1) ** 2) / 40))
      : 3 * Math.exp(-d2 / 40);
  }
}
/** The closeup in Follow over the walk. Off: how far the thing followed is from the frame's middle, in half frames (1 is the edge). */
function ride({ ferro, drop }) {
  const cam = new L.MacroCamera(L.stream('plate.macro'));
  const density = new Float32Array(SIZE * SIZE), still = new Float32Array(SIZE * SIZE);
  const start = magnetAt(0);
  const path = [];
  let worst = 0, sum = 0, n = 0;
  for (let k = 0; k < FPS * SECONDS; k++) {
    const at = magnetAt(k * DT);
    plate(density, at, ferro);
    const shot = cam.update({ density, vx: still, vy: still, size: SIZE, ...(drop ? { drop: at } : {}) }, DT, {
      zoom: ZOOM, chase: L.DEFAULT_SETTINGS.macroChase ?? 0.6, hold: L.DEFAULT_SETTINGS.macroHold ?? 5,
      spanX: SPAN, spanY: SPAN, mode: 'follow', aimX: start.x, aimY: start.y, floor: 0,
      sync: 0, sway: 0, energy: 0, bass: 0, beat: false, treble: 0,
    });
    path.push(shot.cx, shot.cy);
    if (k < SETTLE * FPS) continue;
    const half = SPAN / shot.zoom / 2;
    const off = Math.max(Math.abs(at.x - shot.cx), Math.abs(at.y - shot.cy)) / half;
    worst = Math.max(worst, off); sum += off; n++;
  }
  return { worst, mean: sum / n, path };
}
{
  const HELD = 0.5;
  const say = (r) => `${r.worst.toFixed(2)} of the way to the frame's edge at worst, ${r.mean.toFixed(2)} on average`;
  const dye = ride({ ferro: false, drop: false });
  check(`control: Follow keeps a body of dye on the same walk in the middle half of a ${ZOOM}x closeup`, dye.worst <= HELD, say(dye));
  const blind = ride({ ferro: true, drop: false });
  check('control: with no drop handed over, the same camera loses the ferrofluid drop out of the frame', blind.worst > 1, say(blind));

  const told = ride({ ferro: true, drop: true });
  const same = told.path.every((v, i) => v === blind.path[i]);
  // The finder, on a made field: a drop well off the middle, nearer no mirror of itself, and a droplet far from it.
  const at = { x: 0.3, y: 0.62 }, N = 96, field = new Float32Array(N * N), none = new Float32Array(N * N).fill(0.1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const near = (x, y, r) => Math.hypot((i + 0.5) / N - x, (j + 0.5) / N - y) < r;
    field[j * N + i] = near(at.x, at.y, 0.08) || near(0.85, 0.15, 0.03) ? 1 : 0.02;
  }
  const found = L.ferroDropAt?.(field, N) ?? null, off = found ? Math.hypot(found.x - at.x, found.y - at.y) : Infinity;
  const finds = off <= 0.02 && L.ferroDropAt(none, N) === null;

  // The loop, read without its comments: they say "drop" on every other line.
  const code = (file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  const loop = code('src/engine/frame/macro.ts');
  const from = loop.indexOf('macroCamRef.current.update(');
  if (from < 0) throw new Error('src/engine/frame/macro.ts no longer calls macroCamRef.current.update: tell this check where the loop drives the camera now');
  const arg = loop.slice(from + 'macroCamRef.current.update('.length).trimStart();
  // The field written in the call, or built above it and passed by name.
  const given = arg.startsWith('{') ? arg.slice(0, arg.search(/\}\s*,/) + 1) : loop.slice(0, from);
  const value = (/\bdrop\s*[:=]\s*([^,;}]+)/.exec(given)?.[1] ?? /[{,]\s*(drop)\s*[,}]/.exec(given)?.[1])?.trim();
  const handed = !!value && !/^(null|undefined|void|\d|\{\s*x\s*:\s*[\d.])/.test(value);
  const sources = readdirSync('src', { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => `src/${f}`);
  const used = sources.some((f) => /(?<!function )\bferroDropAt\(/.test(code(f)));
  owedCheck('follow', `in Follow the closeup rides the ferrofluid drop: the drop in the middle half of a ${ZOOM}x frame through ${SECONDS} s of the magnet's walk, ferroDropAt finds its middle, and the frame loop hands the camera what it found`,
    told.worst <= HELD && finds && handed && used,
    `${same ? 'the camera takes no notice of the drop: ' : ''}${say(told)}; ${L.ferroDropAt ? `ferroDropAt ${finds ? 'finds it' : `is off by ${off.toFixed(3)} of the plate, or finds one on a clear plate`}` : 'no ferroDropAt'}; the loop ${handed ? `hands over ${value}` : 'hands over dye only'}${used ? '' : ', and nothing calls ferroDropAt'}`,
    same && !handed && !L.ferroDropAt);
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed${owed.size ? ` (${[...owed].join(', ')} owed)` : ''}`);
process.exit(failed ? 1 : 0);
