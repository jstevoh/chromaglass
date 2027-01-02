#!/usr/bin/env node
/**
 * A rebuilt Physics Lens is the liquid, lit: nothing in it is painted (PLAN 34a-22).
 *
 *   npm run lensreal     (the solver, the plate and the lens pass, in the lab: any adapter that computes and renders)
 *
 * The seventeen lens looks were found (the review of 2027-01-02, items A10 to
 * A13) to be drawn by formulas of the clock, the sound and the pixel's place,
 * laid over the plate: they looked like relief and were not the liquid's. A
 * rebuilt lens (src/gpu/wgsl/lenses/) reads the plate's real surface and
 * shades it by optics. "It looks real" cannot be checked, so this asks what
 * can be, each with a number:
 *
 *   1. Its own source names no clock, sound, last frame or noise. A lens
 *      type not rebuilt yet is an owed line (`--owed=` in scripts/checks.json);
 *      the session that rebuilds it takes its name out.
 *   2. On a plate held still, changing the clock and every sound value does
 *      not change one texel. The formula it replaces is the control: the
 *      same change must move it, or the test moved nothing.
 *   3. On a level dish, plain and evenly dyed, under Classic and Physical,
 *      each asked texel is what Kubelka and Munk, Saunderson, Fresnel and
 *      Lambert give by hand, written here again from the laws, not copied
 *      from the shader's helpers.
 *   4. On a dish laid as a known tilted plane, the same arithmetic on the
 *      surface's own slopes gives each texel, at the real relief (no lamp
 *      image, by the law of reflection) and at a lift that turns the
 *      surface far enough to throw the lamp at the eye (its image appears).
 *   5. The lens's picture sits on the plate's: a dye disc off centre is at
 *      the same place in both, at rest and on a turned, zoomed, moved plate.
 *   6. Handing the lens its surface does not change the Classic plate by
 *      one level, and with no surface the lens is the plate.
 *   7. A lens asked for is not drawn with the last lens's shader and its own
 *      dials: the hurried frame is the old lens's picture exactly, and the
 *      fault put back (`stale`) is not.
 *   8. The look itself: at Oobleck Drop's own shake the lab's dish stands
 *      waves the lens shows, and at the shake it had before it was flat.
 *
 * `--only=<n,n>` runs some groups; `--pictures=<dir>` writes what was drawn.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { openLab } from './lab.mjs';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const listed = (name) => new Set(arg(name).split(',').filter(Boolean));
const owed = listed('owed'), only = listed('only'), pictures = arg('pictures');
const want = (n) => !only.size || only.has(String(n));

/** The lens types by number (lib/physicsLens.ts), as the owed list names them. */
const KINDS = ['mica', 'schlieren', 'polymer', 'oobleck', 'nematics', 'opal', 'pilotwave', 'oddviscosity', 'pearls', 'sonoluminescence'];
for (const id of owed) if (!KINDS.includes(id)) { console.error(`${id}: not one of ${KINDS.join(', ')}`); process.exit(2); }
/** What a lens that is the liquid cannot name: the clock, the music, the colours the music's harmony picks, its own last frame, a noise texture. */
const BANNED = ['U.time', 'U.frame', 'U.bpm', 'U.beatPos', 'U.barPhase', 'U.onset', 'U.energy', 'U.bass', 'U.mid', 'U.treble', 'U.level', 'U.hit', 'U.col0', 'U.col1', 'U.col2', 'prevFrame', 'noiseTex', 'audioTex'];

let passed = 0, failed = 0, waiting = 0;
const check = (name, ok, detail = '') => { ok ? passed++ : failed++; console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); };
const n3 = (v) => v.map((x) => x.toFixed(4)).join(' ');

/* The laws, written here from the page and not from the shader. */
const fresnel = (cosI, n1, n2) => {
  const c = Math.min(1, Math.max(0, cosI)), sin2 = (n1 / n2) ** 2 * (1 - c * c);
  if (sin2 >= 1) return 1;
  const cosT = Math.sqrt(1 - sin2), rs = (n1 * c - n2 * cosT) / (n1 * c + n2 * cosT), rp = (n1 * cosT - n2 * c) / (n1 * cosT + n2 * c);
  return 0.5 * (rs * rs + rp * rp);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * One texel of the Oobleck lens by hand. `K` the pool's constants, `probe`
 * what the page read there: the four surface cells round it, the raw dye,
 * the plate's own colour; `o` the draw (side, lift, mix, lamp, physical).
 */
function oobleckByHand(K, probe, o) {
  const D = K.dishM, [x, y] = probe.texel, S = o.size;
  const fuv = [((x + 0.5) / S - 0.5) / 1.5 + 0.5, ((y + 0.5) / S - 0.5) / 1.5 + 0.5];
  // The surface between its four cells, as a height field is read between its posts.
  const px = fuv[0] * probe.n - 0.5, py = fuv[1] * probe.n - 0.5, tx = px - Math.floor(px), ty = py - Math.floor(py);
  const [a, b, d, e] = probe.cells;
  const cell = (k) => lerp(lerp(a[k], b[k], tx), lerp(d[k], e[k], tx), ty);
  const lift = o.lift, sx = cell('sx') * lift, sy = cell('sy') * lift, ior = cell('ior');
  const normal = unit([-sx, -sy, 1]);
  const at = [fuv[0] * D, fuv[1] * D, cell('height') * lift];
  const L = K.lamp, centre = [D / 2, D / 2, 0];
  const lampAt = [centre[0] + L.distance * Math.cos(L.elevation) * Math.cos(L.bearing), centre[1] + L.distance * Math.cos(L.elevation) * Math.sin(L.bearing), L.distance * Math.sin(L.elevation)];
  const axis = unit(sub(centre, lampAt));
  // The room's dimmer is not in this sum: the chain's finish dims the whole picture once, after the lens.
  const radiance = K.radiance;
  // Lambert under a disc: its radiance, its area as this patch sees it, the cosine at the patch.
  const toLamp = sub(lampAt, at), d2 = dot(toLamp, toLamp), l = toLamp.map((v) => v / Math.sqrt(d2));
  const cosI = Math.max(0, dot(normal, l)), cosL = Math.max(0, -dot(l, axis));
  const light = radiance * L.radius ** 2 * cosL * cosI / (d2 + L.radius ** 2);
  // Kubelka and Munk for the deep layer, Saunderson for the surface over it.
  // The dye as the solver reads it out, which is density (the texture the lens reads holds its square root, eighth-scaled).
  const dens = probe.dye;
  const inner = 1 - (1 - K.airDiffuse) / (ior * ior), into = 1 - fresnel(cosI, 1, ior);
  // The lamp's image: the eye's ray turned in the surface, followed to the lamp's plane.
  const r = sub([0, 0, -1], normal.map((v) => 2 * dot([0, 0, -1], normal) * v));
  const den = dot(r, axis), t = dot(sub(lampAt, at), axis) / den;
  let seen = 0;
  if (Math.abs(den) > 1e-6 && t > 0) {
    const p = sub([at[0] + t * r[0], at[1] + t * r[1], at[2] + t * r[2]], lampAt), along = dot(p, axis);
    const off = Math.hypot(...sub(p, axis.map((v) => v * along)));
    const blur = K.glossRough + 2 * lift * Math.abs(cell('kappa')) * (D / (Math.max(S, 64) * 1.5));
    const w = Math.max(blur * t, 1e-6);
    seen = 1 - smooth(L.radius - w, L.radius + w, off);
  }
  const gloss = radiance * seen * fresnel(normal[2], 1, ior);
  return [0, 1, 2].map((c) => {
    const ks = (K.poolKs + K.absorb * dens[c]) / (1 + K.scatter * dens[3]);
    const deep = 1 + ks - Math.sqrt(ks * ks + 2 * ks);
    const shade = into * (1 - inner) * deep / (1 - inner * deep) * light + gloss;
    const m = o.mix ?? 1;
    if (o.physical) return lerp(probe.plate[c], shade, m);
    return lerp(Math.max(0, probe.plate[c]) ** 2.2, shade, m) ** (1 / 2.2);
  });
}

/** A PNG of 8-bit RGBA, for `--pictures`: no picture library is in the repository. */
function png(rgba, side) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (buf) => { let c = -1; for (const v of buf) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (type, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(type, 4); data.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(side, 0); head.writeUInt32BE(side, 4); head[8] = 8; head[9] = 6;
  const rows = Buffer.alloc((side * 4 + 1) * side);
  for (let y = 0; y < side; y++) rgba.copy(rows, y * (side * 4 + 1) + 1, y * side * 4, (y + 1) * side * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

const SIZE = 256, N = 256;
const PROBES = [[128, 128], [70, 90], [190, 60], [60, 200], [200, 180]];
const { page, close } = await openLab({ entry: 'scripts/lab-lens.ts' });
let r;
try {
  r = await page.evaluate(async ({ SIZE, N, PROBES, want, pictures }) => {
    const out = { pics: {} };
    const info = lensLab.lenses();
    out.info = info;
    const keep = (name, shot) => { if (pictures) out.pics[name] = lensLab.picture(shot); };
    /** What the check's arithmetic needs at each probe: the cells round it, the dye there, the plate's and the lens's colour. */
    const probes = async (as) => {
      const s = await lensLab.surface([]);
      if (!s) return null;
      const dye = await lab.field('dye'), L = Math.round(Math.sqrt(dye.length / 4));
      const cells = [], where = [];
      for (const [x, y] of PROBES) {
        const fuv = [((x + 0.5) / SIZE - 0.5) / 1.5 + 0.5, ((y + 0.5) / SIZE - 0.5) / 1.5 + 0.5];
        const cx = Math.floor(fuv[0] * s.n - 0.5), cy = Math.floor(fuv[1] * s.n - 0.5);
        cells.push([cx, cy], [cx + 1, cy], [cx, cy + 1], [cx + 1, cy + 1]);
        where.push(fuv);
      }
      const got = (await lensLab.surface(cells)).cells, lens = lensLab.at(`${as}.lens`, PROBES), plate = lensLab.at(`${as}.plate`, PROBES);
      return PROBES.map((texel, i) => {
        const k = (Math.floor(where[i][1] * L) * L + Math.floor(where[i][0] * L)) * 4;
        return { texel, n: s.n, cells: got.slice(i * 4, i * 4 + 4), dye: [dye[k], dye[k + 1], dye[k + 2], dye[k + 3]], lens: lens[i], plate: plate[i] };
      });
    };
    const still = { faraday: 0 };

    if (want[2] || want[3] || want[6]) {
      // A level dish, first plain and then dyed evenly all over.
      await lab.create(N);
      lab.flush();
      const a = await lensLab.draw(SIZE, { kind: 3, settings: still, as: 'plain' });
      out.level = { plain: { draw: a, probes: await probes('plain') } };
      // The surface handed or not: the Classic plate under it, and the lens with none.
      const none = await lensLab.draw(SIZE, { kind: 3, settings: still, surface: false, as: 'bare' });
      out.handed = { plate: lensLab.diff('plain.plate', 'bare.plate'), lens: lensLab.diff('bare.plate', 'bare.lens'), changed: lensLab.diff('plain.plate', 'plain.lens'), draw: none, surface: !!(await lensLab.surface([])) };

      lab.dyeDisc(0.5, 0.5, 2, [0.9, 0.2, 0.5], 0.05);
      lab.flush();
      const b = await lensLab.draw(SIZE, { kind: 3, settings: still, as: 'dyed' });
      out.level.dyed = { draw: b, probes: await probes('dyed') };
      keep('level-dyed', 'dyed.lens');
      const c = await lensLab.draw(SIZE, { kind: 3, settings: still, mix: 0.6, lamp: 0.7, as: 'mixed' });
      out.level.mixed = { draw: c, probes: await probes('mixed') };
      const d = await lensLab.draw(SIZE, { kind: 3, settings: { ...still, lightModel: 1 }, physical: true, mix: 0.6, as: 'phys' });
      out.level.phys = { draw: d, probes: await probes('phys') };
    }

    if (want[2] || want[4]) {
      // A known top: a plane that rises away from the lamp, laid as the gap the plate draws from (scripts/surface.mjs lays its tops the same way).
      await lab.create(N);
      // The nematic lens looks at the solver's liquid crystal and the polymer lens at its threads' stress, each made on a step that asks for it: one step of the bare, still plate, before the top is laid (a step writes the top).
      if (info.rebuilt[4] || info.rebuilt[2]) await lab.step(1, { ...(info.rebuilt[4] && { nematicSeen: true }), ...(info.rebuilt[2] && { polymer: true }) });
      const solver = lab.solver(), device = solver.device, K = info.oobleck;
      const GAP_M = lab.DISH_GAP_METRES / lab.DISH_REST_GAP, dx = K.dishM / N;
      const SLOPE = 0.016, dir = [-Math.cos(K.lamp.bearing), -Math.sin(K.lamp.bearing)];
      const view = device.createTexture({ size: [N, N], format: 'rgba32uint', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
      const w = new Uint32Array(N * N * 4);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const h = lab.DISH_GAP_METRES + SLOPE * (((x + 0.5) * dx - K.dishM / 2) * dir[0] + ((y + 0.5) * dx - K.dishM / 2) * dir[1]);
        w[(y * N + x) * 4 + 3] = Math.max(0, Math.min(65535, Math.round(65535 * (h / GAP_M) / 0.06)));
      }
      device.queue.writeTexture({ texture: view }, w, { bytesPerRow: N * 16 }, [N, N]);
      solver.viewTex = view;
      lab.surfaceLevelling(false);
      out.tilt = { laid: [SLOPE * dir[0], SLOPE * dir[1]] };
      for (const lift of [1, 14]) {
        const a = await lensLab.draw(SIZE, { kind: 3, settings: still, params: [lift], as: `tilt${lift}` });
        out.tilt[lift] = { draw: a, probes: await probes(`tilt${lift}`) };
        keep(`tilt-lift${lift}`, `tilt${lift}.lens`);
      }
      // The same plate, dyed, so every term a lens has finds something to read; held still, then drawn at another time with every sound value full and the music's colours changed.
      lab.dyeDisc(0.5, 0.5, 2, [0.9, 0.2, 0.5], 0.05);
      lab.flush();
      out.stillness = { lenses: {} };
      for (let kind = 0; kind < info.rebuilt.length; kind++) {
        if (!info.rebuilt[kind]) continue;
        const quiet = await lensLab.draw(SIZE, { kind, settings: still, as: 'new' });
        const loud = await lensLab.draw(SIZE, { kind, settings: still, time: 7.3, sound: 1, as: 'newLoud' });
        out.stillness.lenses[kind] = { quiet, loud, on: (await probes('new'))?.[0] ?? null, rebuilt: lensLab.diff('new.lens', 'newLoud.lens'), drawn: lensLab.diff('new.plate', 'new.lens') };
      }
      // The control: a lens that does read the clock, the bass and the first colour, drawn the same two ways.
      const quiet = await lensLab.draw(SIZE, { kind: 0, clock: true, settings: still, as: 'clock' });
      const loud = await lensLab.draw(SIZE, { kind: 0, clock: true, settings: still, time: 7.3, sound: 1, as: 'clockLoud' });
      out.stillness.clock = { quiet, loud, was: lensLab.at('clock.lens', PROBES)[0], is: lensLab.at('clockLoud.lens', PROBES)[0], diff: lensLab.diff('clock.lens', 'clockLoud.lens') };
    }

    if (want[5]) {
      // One dye disc, off centre both ways, so a picture turned or mirrored against the plate's cannot agree by symmetry.
      await lab.create(N);
      lab.dyeDisc(0.4, 0.58, 0.05, [0.2, 0.9, 0.4], 0.5);
      lab.flush();
      out.place = {};
      for (const [name, cam] of [['rest', {}], ['turned', { rotation: 0.7, zoom: 1.6, cx: 0.45, cy: 0.55 }]]) {
        const a = await lensLab.draw(SIZE, { kind: 3, settings: still, ...cam, as: name });
        out.place[name] = { draw: a, plate: lensLab.spot(`${name}.plate`), lens: lensLab.spot(`${name}.lens`) };
        keep(`place-${name}`, `${name}.lens`);
      }
    }

    if (want[7]) {
      await lab.create(N);
      lab.dyeDisc(0.5, 0.5, 0.12, [0.9, 0.3, 0.1], 0.5);
      lab.flush();
      // The lab's two-dial lens (the formulas keep a last frame, so none repeats) with its own dials; then a rebuilt lens asked for with other dials and drawn before its shader is built.
      const old = await lensLab.draw(SIZE, { kind: 1, dials: true, settings: still, params: [0.3, 0.8], as: 'was' });
      await lensLab.draw(SIZE, { kind: 1, dials: true, settings: still, params: [5, 0.1], as: 'wasOther' });
      await lensLab.draw(SIZE, { kind: 1, dials: true, settings: still, params: [0.3, 0.8], as: 'wasAgain' });
      const hurried = await lensLab.draw(SIZE, { kind: 3, settings: still, params: [5, 0.1], hurry: true, surface: false, as: 'hurried' });
      const settled = await lensLab.settle(3);
      await lensLab.draw(SIZE, { kind: 1, dials: true, settings: still, params: [0.3, 0.8], as: 'wasThird' });
      const stale = await lensLab.draw(SIZE, { kind: 3, settings: still, params: [5, 0.1], hurry: true, stale: true, surface: false, as: 'stale' });
      await lensLab.settle(3);
      const after = await lensLab.draw(SIZE, { kind: 3, settings: still, as: 'after' });
      // Leaving the rebuilt lens: the frame drawn before the next shader is built still has the surface (engine/frame/draw.ts holds it), then the same frame without.
      const leaving = await lensLab.draw(SIZE, { kind: 1, dials: true, settings: still, params: [5, 0.1], hurry: true, surface: true, as: 'leaving' });
      await lensLab.settle(1, false, true);
      await lensLab.draw(SIZE, { kind: 3, settings: still, as: 'afterAgain' });
      const bare = await lensLab.draw(SIZE, { kind: 1, dials: true, settings: still, params: [5, 0.1], hurry: true, surface: false, as: 'leavingBare' });
      await lensLab.settle(1, false, true);
      // A shader with a mistake in it: the last good one goes on drawing, and its dials still answer.
      await lensLab.draw(SIZE, { kind: 1, dials: true, settings: still, params: [0.3, 0.8], as: 'good' });
      const broke = await lensLab.draw(SIZE, { kind: 1, dials: true, broken: true, settings: still, params: [5, 0.1], as: 'broke' });
      out.race = {
        old, hurried, settled, stale, after, leaving, bare, broke,
        leavingVsAfter: lensLab.diff('after.lens', 'leaving.lens'), bareVsAfter: lensLab.diff('after.lens', 'leavingBare.lens'), bareVsPlate: lensLab.diff('leavingBare.plate', 'leavingBare.lens'),
        goodVsOld: lensLab.diff('was.lens', 'good.lens'), brokeVsOther: lensLab.diff('wasOther.lens', 'broke.lens'), brokeVsGood: lensLab.diff('good.lens', 'broke.lens'),
        dialsMatter: lensLab.diff('was.lens', 'wasOther.lens'), repeat: lensLab.diff('was.lens', 'wasAgain.lens'),
        hurriedVsOld: lensLab.diff('was.lens', 'hurried.lens'), staleVsOld: lensLab.diff('was.lens', 'stale.lens'),
        afterVsOld: lensLab.diff('was.lens', 'after.lens'),
      };
    }

    if (want[8]) {
      const look = lab.look('oobleck-drop').settings;
      out.look = { shake: look.faraday, hz: look.faradayHz, lens: look.physicsLensType, runs: {} };
      for (const [name, shake] of [['now', look.faraday], ['before', 0.14]]) {
        await lab.create(N);
        for (const [x, y, c] of [[0.42, 0.58, [1, 0.3, 0.1]], [0.6, 0.45, [0.1, 0.4, 1]], [0.5, 0.5, [0.2, 1, 0.3]]]) lab.dyeDisc(x, y, 0.09, c, 0.6);
        lab.flush();
        await lab.step(240, { faradayHz: look.faradayHz, faraday: shake });
        const a = await lensLab.draw(SIZE, { kind: 3, settings: { ...look, faraday: shake }, as: name });
        const s = await lensLab.surface([]);
        out.look.runs[name] = { draw: a, steep: s.steep, rms: s.rms, lo: s.lo, hi: s.hi, spread: lensLab.spread(`${name}.lens`), vsPlate: lensLab.diff(`${name}.plate`, `${name}.lens`) };
        keep(`look-${name}`, `${name}.lens`);
      }
      out.look.diff = lensLab.diff('now.lens', 'before.lens');
    }
    return out;
  }, { SIZE, N, PROBES, want: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, want(n)])), pictures: !!pictures });
} finally { await close(); }

const K = r.info.oobleck;
const clean = (d) => d && d.own && d.drawn && !d.error;
const drew = (d) => (clean(d) ? '' : `the draw: own ${d?.own}, drawn ${d?.drawn}, ${d?.error ?? 'no device error'}`);

if (want(1)) {
  console.log('\n1. Nothing painted: the source');
  KINDS.forEach((id, kind) => {
    const lens = r.info.rebuilt[kind];
    if (!lens) {
      if (owed.has(id)) { waiting++; console.log(` owed  lens ${kind} (${id}) is still the formula ${r.info.formulas[kind]}`); }
      else check(`lens ${kind} (${id}) is rebuilt`, false, `it is still the formula ${r.info.formulas[kind]}, and is not in --owed`);
      return;
    }
    if (owed.has(id)) check(`lens ${kind} (${id}) is owed`, false, `it is rebuilt: take "${id}" out of --owed in scripts/checks.json`);
    const named = BANNED.filter((w) => new RegExp(`(^|[^A-Za-z0-9_])${w.replace('.', '\\.')}(?![A-Za-z0-9_])`).test(lens.body));
    check(`lens ${kind} (${lens.id}) names no clock, sound, music's colour, last frame or noise`, named.length === 0, named.length ? `names ${named.join(', ')}` : `${lens.body.length} characters searched for ${BANNED.length} names`);
    check(`lens ${kind} (${lens.id}) keeps no frame of its own`, lens.feedback === false, `usesFeedback ${lens.feedback}`);
    check(`lens ${kind} (${lens.id}) has a body to search`, lens.body.includes('fn cartridge'), `${lens.body.length} characters`);
  });
}

if (want(2)) {
  console.log('\n2. Nothing painted: a still plate, dyed and tilted, at another time, with every sound value full and the music\'s colours changed');
  const S = r.stillness;
  for (const [kind, s] of Object.entries(S.lenses)) {
    const id = r.info.rebuilt[kind].id, c = s.on?.cells[0];
    check(`lens ${kind} (${id}) does not change by one level`, clean(s.quiet) && clean(s.loud) && s.rebuilt.max === 0 && s.rebuilt.bad === 0 && s.drawn.count > s.drawn.texels * 0.5, `${drew(s.quiet) || drew(s.loud) || `largest difference ${s.rebuilt.max}, ${s.rebuilt.count} of ${s.rebuilt.texels} texels`}; it is drawn (${s.drawn.count} texels differ from the plate)`);
    check(`control: the plate lens ${kind} was held to is dyed and tilted`, !!c && s.on.dye[3] > 0.01 && Math.hypot(c.sx, c.sy) > 0.01, c ? `dye ${n3(s.on.dye)}; slope ${c.sx.toFixed(4)}, ${c.sy.toFixed(4)}` : 'no surface handed');
  }
  const moved = S.clock.was.map((v, c) => Math.abs(v - S.clock.is[c]));
  check('control: a lens that reads the clock, the bass and the first colour changes in all three', clean(S.clock.quiet) && clean(S.clock.loud) && moved.every((d) => d > 0.05) && S.clock.diff.count === S.clock.diff.texels, `${drew(S.clock.quiet) || drew(S.clock.loud) || `clock, bass, colour moved ${n3(moved)}`}; ${S.clock.diff.count} of ${S.clock.diff.texels} texels differ`);
}

const byHand = (name, run, o, tol) => {
  if (!run.probes) { check(name, false, 'the plate handed the lens no surface'); return; }
  let worst = 0, at = null;
  for (const p of run.probes) {
    const want = oobleckByHand(K, p, o);
    want.forEach((v, c) => { const d = Math.abs(v - p.lens[c]); if (!(d <= worst)) { worst = d; at = { p, want }; } });
  }
  check(name, clean(run.draw) && worst <= tol, `${drew(run.draw) || `worst of ${run.probes.length} texels ${worst.toFixed(5)} (bar ${tol})`}; at ${at.p.texel} drawn ${n3(at.p.lens)}, by hand ${n3(at.want)}`);
};

if (want(3)) {
  console.log('\n3. A level dish, by hand');
  const L = r.level, base = { size: SIZE, lift: 1 };
  byHand('the plain pool is the pool\'s own colour under the lamp', L.plain, base, 0.0005);
  byHand('an evenly dyed pool is its dye\'s colour', L.dyed, base, 0.0005);
  const dyeAt = L.dyed.probes[0], plainAt = L.plain.probes[0];
  check('the dye was there, and changed the picture', dyeAt.dye[3] > 0.01 && Math.max(...dyeAt.lens.map((v, c) => Math.abs(v - plainAt.lens[c]))) > 0.05, `dye read out ${n3(dyeAt.dye)}; plain ${n3(plainAt.lens)}, dyed ${n3(dyeAt.lens)}`);
  byHand('mixed 0.6 over the plate, on Classic: mixed as light; the room\'s dimmer at 0.7 does not dim the lens (the finish dims the picture once)', L.mixed, { ...base, mix: 0.6 }, 0.0005);
  byHand('mixed 0.6 on Physical: the chain\'s light, not encoded', L.phys, { ...base, mix: 0.6, physical: true }, 0.0005);
}

if (want(4)) {
  console.log('\n4. A tilted plane, by hand');
  const T = r.tilt, mid = T[1].probes?.[0];
  if (!mid) check('the tilted dish has a surface', false, 'none handed');
  else {
    const c = mid.cells[0], err = Math.hypot(c.sx - T.laid[0], c.sy - T.laid[1]);
    check('the surface the lens is handed is the plane that was laid', err < 0.0002, `slope laid ${T.laid.map((v) => v.toFixed(4)).join(', ')}, handed ${c.sx.toFixed(4)}, ${c.sy.toFixed(4)}: ${err.toExponential(1)} apart (bar 2e-4)`);
    byHand('at its real relief: Lambert on the tilted normal, no lamp image', T[1], { size: SIZE, lift: 1 }, 0.0005);
    byHand('lifted 14 times: the lamp\'s image by the law of reflection', T[14], { size: SIZE, lift: 14 }, 0.0005);
    const gain = T[14].probes[0].lens[1] - T[1].probes[0].lens[1];
    check('the lift dial turns the surface: the lamp\'s image is there at 14 and not at 1', gain > 0.15, `centre green ${T[1].probes[0].lens[1].toFixed(4)} at 1, ${T[14].probes[0].lens[1].toFixed(4)} at 14`);
  }
}

if (want(5)) {
  console.log('\n5. The lens sits on the plate');
  const P = r.place, far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const name of ['rest', 'turned']) {
    const d = far(P[name].plate, P[name].lens);
    check(`the dye disc is at the same place in both pictures, plate ${name}`, clean(P[name].draw) && d < 0.5 && P[name].lens.texels > 20, `${drew(P[name].draw) || `${d.toFixed(2)} texels apart (bar 0.5)`}: plate ${P[name].plate.x.toFixed(1)}, ${P[name].plate.y.toFixed(1)}; lens ${P[name].lens.x.toFixed(1)}, ${P[name].lens.y.toFixed(1)}`);
  }
  const moved = far(P.rest.plate, P.turned.plate);
  check('control: the turn, zoom and move did carry the disc across the plate\'s picture', moved > 20, `${moved.toFixed(1)} texels`);
}

if (want(6)) {
  console.log('\n6. The surface handed, and not');
  const H = r.handed;
  check('handing the lens its surface leaves the Classic plate as it was', H.plate.max === 0 && H.plate.bad === 0, `largest difference ${H.plate.max}, ${H.plate.count} of ${H.plate.texels} texels`);
  check('with no surface handed the lens is the plate', !H.surface && H.lens.max === 0, `surface handed ${H.surface}; largest difference ${H.lens.max}`);
  check('control: with its surface the lens is not the plate', H.changed.count > H.changed.texels * 0.5, `${H.changed.count} of ${H.changed.texels} texels differ`);
  check('the lens was drawn both times, by its own shader', clean(H.draw) && clean(r.level.plain.draw), drew(H.draw) || drew(r.level.plain.draw) || 'own shader, drawn, no device error');
}

if (want(7)) {
  console.log('\n7. A lens asked for is never drawn as the last one with the new dials');
  const R = r.race;
  check('control: the old lens reads its dials, and draws the same twice', R.dialsMatter.count > 100 && R.repeat.max === 0, `other dials move ${R.dialsMatter.count} texels; a repeat differs by ${R.repeat.max}`);
  check('the frame drawn before the new shader is built is the old lens, whole', !R.hurried.own && R.hurriedVsOld.max === 0, `own ${R.hurried.own}; largest difference from the old lens's picture ${R.hurriedVsOld.max}`);
  check('control: with the fault put back, that frame is the old shader under the new dials', R.staleVsOld.count > 100, `${R.staleVsOld.count} texels differ (largest ${R.staleVsOld.max.toFixed(4)})`);
  check('once built, the new lens is drawn', R.settled && clean(R.after) && R.afterVsOld.count > 100, `settled ${R.settled}; ${drew(R.after) || `${R.afterVsOld.count} texels differ from the old lens`}`);
  check('leaving a rebuilt lens: with its surface still handed, the frame before the next shader is built is that lens, whole', !R.leaving.own && R.leavingVsAfter.max === 0, `own ${R.leaving.own}; largest difference from the rebuilt lens's picture ${R.leavingVsAfter.max}`);
  check('control: the surface dropped on that frame, it is the bare plate', !R.bare.own && R.bareVsPlate.max === 0 && R.bareVsAfter.count > 100, `own ${R.bare.own}; ${R.bareVsAfter.count} texels differ from the rebuilt lens's picture, largest difference from the plate ${R.bareVsPlate.max}`);
  check('a shader with a mistake in it leaves the last good one drawing, and its dials still answer', !R.broke.own && R.broke.drawn && R.goodVsOld.max === 0 && R.brokeVsOther.max === 0 && R.brokeVsGood.count > 100, `own ${R.broke.own}, drawn ${R.broke.drawn}; largest difference from the good lens at the new dials ${R.brokeVsOther.max}; ${R.brokeVsGood.count} texels moved with the dials`);
}

if (want(8)) {
  console.log('\n8. Oobleck Drop: the look\'s relief is the dish\'s own waves');
  const Lk = r.look, now = Lk.runs.now, was = Lk.runs.before;
  check('the look uses the rebuilt lens', Lk.lens === 3 && !!r.info.rebuilt[3], `lens type ${Lk.lens}`);
  check('at the look\'s shake the dish stands waves', clean(now.draw) && now.rms > 0.05 && now.hi - now.lo > 0.5e-3, `${drew(now.draw) || `shake ${Lk.shake} at ${Lk.hz} Hz: slope ${now.rms.toFixed(3)} rms, ${now.steep.toFixed(3)} steepest, height ${(now.lo * 1e3).toFixed(2)} to ${(now.hi * 1e3).toFixed(2)} mm`}`);
  check('the lens shows them: the lamp\'s sheen on the slopes that face it', now.spread.hi > now.spread.mean + 0.2, `brightness ${now.spread.lo.toFixed(3)} to ${now.spread.hi.toFixed(3)}, mean ${now.spread.mean.toFixed(3)}`);
  check('control: at the shake the look had (0.14) the dish is flat, and the lens shows no sheen', clean(was.draw) && was.rms < 0.005 && !(was.spread.hi > was.spread.mean + 0.2) && Lk.diff.count > 1000, `slope ${was.rms.toExponential(1)} rms; brightness to ${was.spread.hi.toFixed(3)}, mean ${was.spread.mean.toFixed(3)}; ${Lk.diff.count} texels differ between the two`);
}

if (pictures) {
  mkdirSync(pictures, { recursive: true });
  for (const [name, b64] of Object.entries(r.pics)) writeFileSync(`${pictures}/${name}.png`, png(Buffer.from(b64, 'base64'), SIZE));
  console.log(`\npictures in ${pictures}/`);
}
console.log(`\n${failed ? `${failed} of ${passed + failed} failed` : `all ${passed} passed`}${waiting ? `, ${waiting} owed` : ''}`);
process.exit(failed ? 1 : 0);
