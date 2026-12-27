/**
 * What the ray tracer hands its denoiser, read off the shipped kernel (PLAN 52-13i, 52-13h).
 *
 * `npm run raytrace` used to say one thing about the denoiser: how far its picture is from the
 * reference, on a Mac. That says it is soft and not why. The why is in the planes MetalFX is
 * given beside the picture, a depth, a normal, what each face does to the light, and those are
 * the tracer's own work: they have right answers a page of algebra gives, and no Mac is needed
 * to ask for them. So scripts/raycpu/ compiles the kernel's own text (trace.msl after
 * optics.msl, as they ship) for this machine's processor and runs it, and each line below holds
 * one plane to the geometry. What MetalFX then makes of them is lines 6 and 11 on a Mac (scripts/raydenoise.mjs).
 *
 * The scene comes in as RayRenderer.load packs it: `packed` restates that packing (the camera's
 * three vectors, the projection, which number sits where), so a change there is a change here.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { borderLines } from './raycpuBorders.mjs';
import { threadDrawn, threadHolds, threadSaid, threadScene } from './raytraceCells.mjs';

const MSL = 'mac/Sources/ChromaGlassRay/Resources';
// A folder of its own for each run, gone when the run is: two runs at once over one folder each read whichever kernel
// the other had compiled last, and went red (or worse, green) on a shader that was not theirs.
const TMP = `node_modules/.cache/raycpu-${process.pid}`;
process.on('exit', () => rmSync(TMP, { recursive: true, force: true }));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => a.map((v, i) => v - b[i]);
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const p3 = (v) => (Number.isFinite(v) ? v.toPrecision(3) : String(v));

/**
 * Compile the kernel's text for this machine. `defs` are the kernel's own switches; `text` puts another trace.msl
 * in its place (a control). A bare 1.0 is a float in Metal and a double in C++, so each constant is given the f
 * Metal reads it with; nothing else of the text is touched. And no two operations are run together into one
 * (-ffp-contract): Apple's compiler does that by default and line 0h compares pictures bit for bit.
 */
export function compileRayCpu(name, defs = [], text = null) {
  const at = `${TMP}/${name}`, exe = `${at}/raycpu`;
  mkdirSync(at, { recursive: true });
  for (const f of ['optics.msl', 'trace.msl']) {
    const said = f === 'trace.msl' && text !== null ? text : readFileSync(`${MSL}/${f}`, 'utf8');
    writeFileSync(`${at}/${f}`, said.replace(/(?<![\w.])(?:\d+\.\d*|\.\d+)(?:e[+-]?\d+)?(?![\w.])|(?<![\w.])\d+e[+-]?\d+(?![\w.])/g, '$&f'));
  }
  const r = spawnSync('g++', ['-std=c++20', '-O2', '-ffp-contract=off', '-Wno-attributes', '-pthread', ...defs.map((d) => `-D${d}`),
    `-I${at}`, '-Iscripts/raycpu', 'scripts/raycpu/main.cpp', '-o', exe], { encoding: 'utf8' });
  const said = r.error ? String(r.error.message) : (r.stderr || '').split('\n').filter((l) => /error/.test(l)).slice(0, 3).join(' | ');
  return { exe, ok: r.status === 0, said };
}

/** How far apart two walls must turn to have a corner, as the sine: about half a degree. `RayRenderer.leastTurn`. */
const LEAST_TURN = 0.01;

/**
 * The walls and the corners of a scene's bubbles, four floats a row, as `RayRenderer.load` lays them out for the
 * shader. Out here because the Mac's own check holds the app's rows against these (raytraceCells.mjs, lines 12 and
 * 14): a picture is a poor judge of a slip in them, for a border drawn from two of its three bubbles instead of all
 * three differs from the whole one in 8 pixels of 237.
 */
export function cellRows(s) {
  // The walls as RayRenderer.load lays them out: an entry a sphere saying where its own begin and how many,
  // then two entries a wall. `s.planes` is [sphere, nx, ny, nz, off, film].
  const spheres = s.spheres || [], walls = spheres.map((b, i) => (s.planes || []).filter((w) => w[0] === i));
  let first = spheres.length;
  const ranges = walls.map((w) => { const at = [first, w.length, 0, 0]; first += 2 * w.length; return at; });
  const cells = [...ranges, ...walls.flat().flatMap(([, nx, ny, nz, off, film]) => [[nx, ny, nz, off], [film, 0, 0, 0]])];
  // Then the corners (52-13o), as RayRenderer.loadCorners lays them out: a border the page sends is a corner of
  // each of the three bubbles it runs between, a point of its axis from that bubble's centre, how far its liquid
  // reaches along a wall (√3 of these make the page's radius) and where that bubble's walls toward the other two
  // are. A bubble's wall toward another is the one whose twin is the other's: the page writes them in pairs.
  const planes = s.planes || [], entry = (i, j) => {
    const k = planes.findIndex((w, p) => w[0] === i && planes[p ^ 1]?.[0] === j);
    return k < 0 ? -1 : ranges[i][0] + 2 * walls[i].indexOf(planes[k]);
  };
  const corners = spheres.map((b, i) => (s.borders || []).filter(([of]) => of.includes(i)).map(([of, at, , r]) => {
    const [a, c] = of.filter((j) => j !== i).map((j) => entry(i, j));
    // Two walls that lie along one another meet in no line, and the shader would divide by that line's length.
    if (a >= 0 && c >= 0 && Math.hypot(...cross(cells[a], cells[c])) <= LEAST_TURN) return null;
    return a < 0 || c < 0 ? null : [[at[0] - b[0], at[1] - b[1], at[2] - b[2], r / Math.sqrt(3)], [a, c, 0, 0]];
  }).filter(Boolean));
  corners.forEach((mine, i) => { ranges[i][2] = first; ranges[i][3] = mine.length; first += 2 * mine.length; });
  cells.push(...corners.flat(2));
  return cells;
}

/** The camera and the scene's numbers, as RayRenderer.load works them out. */
export function packed(s, { size, grid, samples = 1, strata = 4, bounces = 8, frame = 0, jitter = [0, 0], guides = true }) {
  const [w, h] = size, f = unit(sub(s.target, s.eye)), r = unit(cross(f, s.up)), u = cross(r, f), th = Math.tan(s.fovY / 2), aspect = w / h;
  const near = 0.001, far = 10, view = [[...r, -dot(r, s.eye)], [...u, -dot(u, s.eye)], [...f.map((v) => -v), dot(f, s.eye)], [0, 0, 0, 1]];
  const proj = [[1 / (th * aspect), 0, 0, 0], [0, 1 / th, 0, 0], [0, 0, far / (near - far), (far * near) / (near - far)], [0, 0, -1, 0]];
  const vp = proj.map((row) => [0, 1, 2, 3].map((c) => row.reduce((a, v, k) => a + v * view[k][c], 0)));
  const media = [0, 1, 2, 3].map((i) => (s.media[i] ? [...s.media[i], 0] : [1, 0, 0, 0]));
  const lm = (l) => (s.layers[l] ? s.layers[l].above | (s.layers[l].below << 8) : 0), spheres = s.spheres || [];
  const lights = [0, 1, 2, 3].map((i) => s.lights[i] || new Array(12).fill(0));
  const nums = [...s.eye, s.aperture, ...r.map((v) => v * th * aspect), s.focus ?? 1, ...u.map((v) => v * th), s.plate[0], ...f, s.plate[1], ...media.flat(),
    w, h, frame, samples, bounces, s.layers.length, grid, Math.min(s.lights.length, 4), lm(0), lm(1), strata, spheres.length, ...jitter, s.lightBlur, guides ? 1 : 0,
    ...[0, 1, 2, 3].flatMap((c) => vp.map((row) => row[c])), ...lights.flat()];
  const heights = [0, 1].flatMap((l) => { const L = s.layers[l]; if (!L) return [1, -1]; return L.heights ? [L.side, ...L.heights] : [1, L.flat]; });
  const cells = cellRows(s);
  return { text: [...nums, ...heights, ...(s.dye || [1, 1, 1]), ...spheres.flat(), cells.length, ...cells.flat()].join(' '), camera: { f, r, u, th, aspect } };
}

/** Run the kernel over every pixel of a scene: the four-float planes it writes, and how often it asked the accelerator. */
export function traceCpu(exe, name, s, how) {
  const opts = { size: [160, 100], grid: 64, ...how }, at = `${TMP}/${name}`, { text, camera } = packed(s, opts);
  writeFileSync(`${at}.txt`, text);
  const r = spawnSync(exe, [`${at}.txt`, `${at}.f32`], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`raycpu ${name}: ${(r.stderr || '').slice(0, 300)}`);
  const b = readFileSync(`${at}.f32`), all = new Float32Array(b.buffer, b.byteOffset, b.length / 4), n = opts.size[0] * opts.size[1] * 4;
  const [color, depth, normal, albedo, spec] = [0, 1, 2, 3, 4].map((i) => all.subarray(i * n, (i + 1) * n));
  return { ...JSON.parse(r.stdout), color, depth, normal, albedo, spec, camera, eye: s.eye };
}

// What the shipped kernel must not become again. Each is a fault the tracer had (the first five) or could have
// had (the last two), put back into its text by hand, and every line below is asked for its own: a line that stays green on
// it reads nothing. One compile holds them all, because each spoils a plane or a scene the others do not look at.
const FAULTS = [
  ['the depth of a slanting ray is its length laid along the camera\'s axis', 'float4(gP, 1.0);', 'float4(S.eye.xyz + S.fwd.xyz * length(gP - S.eye.xyz), 1.0);'],
  ['the guide stops at the first face', 'if (!found || (ball && !seen))', 'if (!found)'],
  ['the mirrored share is told as all of it', 'oSpec.write(float4(mirror, 1.0), g);', 'oSpec.write(float4(1.0), g);'],
  ['the passed share is told as all of it', 'oAlbedo.write(float4(pass, 1.0), g);', 'oAlbedo.write(float4(1.0), g);'],
  ['only the first sample looks where the frame says it does', '(s == 0 || S.misc.w > 0 ?', '(s == 0 ?'],
  ['a path takes the answer of a ray that is only near its own', 'known = all(met.d == d) && all(met.o == o);', 'known = length(met.d - d) < 0.05 && length(met.o - o) < 0.0002;'],
  ['every liquid is told as level, however it stands', '{ gP = face.p; gN = face.n; }', '{ gP = face.p; gN = ball ? face.n : float3(0, 0, 1); }'],
];

/**
 * Lines 0d to 0h of `npm run raytrace`: the planes the denoiser reads, held to the geometry, and the shared rays,
 * held to the unshared ones. Hands back a picture of line 0h's domes for the readings of line 0i. `O` is src/lib/optics.ts, whose laws the shaders are the twins of.
 */
export function rayCpuLines(check, O) {
  const text = readFileSync(`${MSL}/trace.msl`, 'utf8');
  const spoiled = FAULTS.reduce((s, [, right, wrong]) => s.replace(right, wrong), text);
  const missing = FAULTS.filter(([, right]) => text.split(right).length !== 2).map(([what]) => what);
  const ship = compileRayCpu('ship'), alone = compileRayCpu('alone', ['RAY_SHARE=0']), bad = compileRayCpu('spoiled', [], spoiled);
  const built = ship.ok && alone.ok && bad.ok && missing.length === 0;
  check('0d. the ray tracer\'s shader text compiles on this machine, with its rays shared and not, and so does the copy with the old faults put back that the next lines must see',
    built, built ? `${FAULTS.length} faults put back` : [ship.said, alone.said, bad.said, ...missing.map((m) => `the line for "${m}" is not in trace.msl once: bring it up to date in scripts/raycpu.mjs`)].filter(Boolean).join('; '));
  if (!built) return null;

  const nw = O.cauchy(O.CAUCHY_WATER.a, O.CAUCHY_WATER.b, 555), ng = O.cauchy(O.CAUCHY_GLASS.a, O.CAUCHY_GLASS.b, 555), size = [160, 100], jitter = [0.3, -0.2];
  const WATER = [O.CAUCHY_WATER.a, O.CAUCHY_WATER.b, 1], SURFACE = 0.002;
  const base = { plate: [0.02, 0.02], media: [[1, 0, 0], WATER], up: [0, 1, 0], aperture: 0, focus: 0.03, lightBlur: 1e-7, layers: [{ flat: SURFACE, above: 0, below: 1 }],
    lights: [[0, 0, -0.1, 0, 0, 0, 1, 0, 1, 1, 1, 0.05]], target: [0, 0, SURFACE] };
  // The camera leans and sees past the plate's edge, so that no plane is square to it and there is floor in the
  // picture as well as water: from straight above, a depth taken along the wrong line is nearly the right one.
  const leaning = { ...base, eye: [0.012, -0.02, 0.03], fovY: 0.5, dye: [300, 100, 20] };
  const at = (plane, i, c) => plane[i * 4 + c];
  const along = (o, d, t) => o.map((v, i) => v + t * d[i]);
  /** The ray through a pixel at the frame's stated place in it: y runs down the picture and up the camera. */
  const rayOf = (im, i) => {
    const { f, r, u, th, aspect } = im.camera, x = i % size[0], y = Math.floor(i / size[0]);
    const a = ((x + 0.5 + jitter[0]) / size[0] * 2 - 1) * th * aspect, b = -((y + 0.5 + jitter[1]) / size[1] * 2 - 1) * th;
    return unit(f.map((v, k) => v + a * r[k] + b * u[k]));
  };
  /** How far in front of the camera a depth says a thing is (the projection undone: near 1 mm, far 10 m). */
  const metres = (z) => (10 * 0.001) / (10 - z * (10 - 0.001));
  const pixels = [...Array(size[0] * size[1]).keys()];

  // 0d, 0f. a leaning look at dyed water: the depth, the normal and the two shares. Twice: level water, whose edge and
  // floor are in the picture, and water that stands on a slope. Level water alone cannot ask for a normal: straight up
  // is what the guide starts from, so a kernel that never wrote one would be told right.
  {
    const side = 33, slope = [0.08, -0.05], up = unit([-slope[0], -slope[1], 1]);
    // A height is read between the middles of its picture's points, so points laid on a plane give the plane back,
    // but for half a point round the edge where the picture has run out: the slope is asked for inside that.
    const plane = [...Array(side * side).keys()].map((i) => SURFACE + 0.02 * (slope[0] * ((i % side + 0.5) / side - 0.5) + slope[1] * ((Math.floor(i / side) + 0.5) / side - 0.5)));
    const sloping = { ...leaning, layers: [{ side, heights: plane, above: 0, below: 1 }] };
    const read = (exe, scene, n) => {
      const im = traceCpu(exe, 'leaning', scene, { size, jitter }), level = n[2] === 1;
      let far = 0, tilt = 0, passed = 0, mirrored = 0, water = 0, floor = 0;
      for (const i of pixels) {
        const d = rayOf(im, i), p = along(im.eye, d, dot(sub([0, 0, SURFACE], im.eye), n) / dot(d, n)), out = Math.max(Math.abs(p[0]), Math.abs(p[1])) - 0.01;
        if (level ? Math.abs(out) < 2e-5 : out > -0.001) continue;   // the pixel looks at the liquid's very edge
        const on = out < 0, spot = on ? p : along(im.eye, d, -im.eye[2] / d[2]);
        far = Math.max(far, Math.abs(metres(at(im.depth, i, 0)) - dot(sub(spot, im.eye), im.camera.f)));
        tilt = Math.max(tilt, ...(on ? n : [0, 0, 1]).map((v, c) => Math.abs(at(im.normal, i, c) - v)));
        if (on) water++; else { floor++; continue; }
        const F = O.fresnel(-dot(d, n), 1, nw), w = O.refract(d, n, 1, nw), g = O.refract(w, [0, 0, 1], nw, ng);
        const left = (1 - F) * (1 - O.fresnel(-w[2], nw, ng)) * (1 - O.fresnel(-g[2], ng, 1));
        leaning.dye.forEach((s, c) => { passed = Math.max(passed, Math.abs(at(im.albedo, i, c) - left * O.beer(s, p[2] / -w[2]))); mirrored = Math.max(mirrored, Math.abs(at(im.spec, i, c) - F)); });
      }
      return { far, tilt, passed, mirrored, water, floor };
    };
    const flat = [0, 0, 1], a = read(ship.exe, leaning, flat), b = read(bad.exe, leaning, flat), as = read(ship.exe, sloping, up), bs = read(bad.exe, sloping, up);
    check('0d. the denoiser is told how far off the water and the floor are, at every pixel of a leaning camera, to a micron, and which way the water faces, level or on a slope',
      a.water > 5000 && a.floor > 1000 && as.water > 5000 && a.far < 1e-6 && as.far < 1e-6 && a.tilt < 1e-6 && as.tilt < 1e-4 && b.far > 1e-4 && bs.tilt > 0.05,
      `farthest out ${p3(a.far * 1e6)} µm over ${a.water} pixels of water and ${a.floor} of floor, its normal level to ${p3(a.tilt)}; on a slope ${p3(as.far * 1e6)} µm over ${as.water} and the normal to ${p3(as.tilt)}; with the ray's length laid along the axis, as it was, ${p3(b.far * 1e6)} µm, and with every liquid told level ${p3(bs.tilt)}`);
    const passed = Math.max(a.passed, as.passed), mirrored = Math.max(a.mirrored, as.mirrored);
    check('0f. the denoiser is told the share of the light the water passes (Fresnel at three faces, the dye by Beer) and the share it mirrors, level or on a slope', passed < 1e-5 && mirrored < 1e-5 && b.passed > 0.1 && b.mirrored > 0.1,
      `farthest out level ${p3(a.passed)} and ${p3(a.mirrored)} of 1, on a slope ${p3(as.passed)} and ${p3(as.mirrored)}; told as 1 and 1, ${p3(b.passed)} and ${p3(b.mirrored)}`);
  }
  // 0e. a bubble under level water, and one whose dome stands out of it: what is in front of the camera is the
  // bubble, where Snell puts it. A dome is met first and straight, and mirrors by Airy's law at the thickness its
  // film has there, 700 nm at the water and 150 at the crown; round its foot the rest of it is seen through the water.
  // A speck is asked the same questions as line 0l, from closer: `more` moves the camera and names its film and its neighbours.
  {
    const FILM = [150, 700, 1.33], under = { c: [0.0004, -0.0003, 0.001], R: 0.0008 }, dome = { c: [-0.0003, 0.0004, 0.0021], R: 0.0009 };
    const read = (exe, { c, R }, { film = FILM, spheres = [[...c, R, ...film, 0]], ...view } = {}) => {
      const im = traceCpu(exe, 'ball', { ...base, eye: [0.004, -0.006, 0.03], fovY: 0.12, spheres, ...view }, { size, jitter });
      const meet = (o, d) => { const oc = sub(o, c), tc = -dot(oc, d), miss = Math.hypot(...along(oc, d, tc)); return { miss, p: miss < R ? along(o, d, tc - Math.sqrt(R * R - miss * miss)) : null }; };
      let ball = 0, out = 0, wrong = 0, worst = 0, far = 0, mirrored = 0, passed = 0, lost = 0;
      for (const i of pixels) {
        const d = rayOf(im, i), p = along(im.eye, d, (SURFACE - im.eye[2]) / d[2]), w = O.refract(d, [0, 0, 1], 1, nw), over = meet(im.eye, d), stands = over.p !== null && over.p[2] > SURFACE;
        const under = meet(p, w), seen = stands ? over : under;
        // The outlines themselves, where the normal turns faster than a float can say, and the line the water meets the dome on.
        if ((c[2] + R > SURFACE && Math.abs(over.miss - R) < 0.01 * R) || Math.abs(under.miss - R) < 0.01 * R || (over.p && Math.abs(over.p[2] - SURFACE) < 2e-6)) continue;
        const spot = seen.p ?? p, n = seen.p ? sub(spot, c).map((v) => v / R) : [0, 0, 1];
        if (seen.p) ball++; if (stands) out++;
        const off = Math.max(...n.map((v, k) => Math.abs(at(im.normal, i, k) - v)));
        worst = Math.max(worst, off); if (!(off < 0.01)) wrong++;
        far = Math.max(far, Math.abs(metres(at(im.depth, i, 0)) - dot(sub(spot, im.eye), im.camera.f)));
        // A ray the gas has bent can come down on the floor past the critical angle (sine over 1 / 1.33), and then
        // none of it leaves: its passed share is 0, and is asked to be 0 there and nowhere else.
        let turned = false;
        if (seen.p && !stands) {
          const gas = O.refract(w, n, nw, 1), leave = gas && along(spot, gas, -2 * R * dot(gas, n)), wet = gas && leave[2] < SURFACE && O.refract(gas, sub(c, leave).map((v) => v / R), 1, nw);
          turned = Boolean(wet) && wet[2] < 0 && nw * Math.hypot(wet[0], wet[1]) > 1;
          if (turned) lost++;
        }
        const crown = c[2] + R - SURFACE, F = stands ? O.filmRgb(film[1] + (film[0] - film[1]) * (spot[2] - SURFACE) / crown, -dot(d, n), 1, film[2], 1) : [0, 0, 0].fill(O.fresnel(-d[2], 1, nw));
        F.forEach((v, k) => {
          mirrored = Math.max(mirrored, Math.abs(at(im.spec, i, k) - v));
          const left = at(im.albedo, i, k); if (!(turned ? left === 0 : left > 0 && left <= 1 - v + 1e-5)) passed++;
        });
      }
      return { ball, out, wrong, worst, far, mirrored, passed, lost };
    };
    // NaN is caught by the measures themselves: Math.max hands it on, and no bar below is met by it.
    const a = read(ship.exe, under), b = read(bad.exe, under), s = read(ship.exe, dome), t = read(bad.exe, dome), good = (q) => q.wrong === 0 && q.worst < 0.01 && q.far < 2e-6 && q.mirrored < 1e-3 && q.passed === 0;
    check('0e. the denoiser is told of a bubble, under the water or standing out of it: its own round normal and depth, inside the outline Snell\'s law draws and nowhere else, and the share its film mirrors by Airy\'s',
      a.ball > 500 && a.out === 0 && a.lost > 100 && s.out > 500 && good(a) && good(s) && b.wrong > 0.9 * a.ball && t.mirrored > 0.5,
      `under it ${a.ball} pixels of bubble, ${a.wrong} normals wrong (worst ${p3(a.worst)}, bar 0.01), the depth out by ${p3(a.far * 1e6)} µm at most, no light through where the floor turns it all back (${a.lost} pixels); standing out ${s.out} of ${s.ball} are dome, ${s.wrong} wrong (worst ${p3(s.worst)}), ${p3(s.far * 1e6)} µm, its mirrored share out by ${p3(s.mirrored)} of 1 (told as 1, ${p3(t.mirrored)}) and ${s.passed + a.passed} passed shares more than what is left; stopped at the first face, as it was, ${b.wrong} are wrong`);
    // 0l. the glinting specks (52-13o), as the page packs them (src/lib/rays.ts) from the plate's own list: a fraction
    // of a millimetre of air, floating, a quarter of it out of the water. Nothing in the tracer knows a speck from a
    // bubble, and that is the claim: one of the smallest the plate makes and one of the largest are each asked every
    // question line 0e asks a bubble, and a slot of the list with no speck in it draws nothing. Placed off the middle of
    // the dish, where a float has fewer digits left for a ball this small than it has at the origin.
    // The two stand across the middle from each other: at 2 mm apart, light one of them had bent flat enough to be turned back at the floor met the
    // other on its way down and got out through it (4 pixels), which is right and is not what the lone ball of 0e answers.
    const specks = [[0.53, 0.46, 200e-6, 1], [0.47, 0.54, 700e-6, 1], [0.535, 0.465, 500e-6, 0]], list = new Float32Array(specks.length * 8);
    specks.forEach(([u, v, r, live], k) => list.set([u, v, r, 0, 0, live, 0, 0], k * 8));
    const sent = O.packRaySpheres({ packed: new Float32Array(0), count: 0 }, list, O.DISH_METRES, SURFACE), film = [O.FILM_TOP_NM, O.FILM_WATERLINE_NM, O.FILM_IOR];
    const spheres = [...Array(sent.length / 8).keys()].map((k) => [...sent.slice(k * 8, k * 8 + 8)]), live = specks.filter((q) => q[3]);
    const placed = spheres.length === live.length && live.every(([u, v, r], k) => Math.hypot(spheres[k][0] - (u - 0.5) * O.DISH_METRES, spheres[k][1] - (v - 0.5) * O.DISH_METRES, spheres[k][3] - r) < 1e-8);
    const seen = placed ? live.map(([, , R], k) => {
      const c = spheres[k].slice(0, 3), view = { film, spheres, target: [c[0], c[1], SURFACE], eye: [c[0] + 0.004, c[1] - 0.006, 0.03], fovY: R * 100 };
      return { R, a: read(ship.exe, { c, R }, view), none: read(ship.exe, { c, R }, { ...view, spheres: [] }) };
    }) : [];
    check('0l. a speck is a bubble a fraction of a millimetre across: as the page packs it, the tracer draws a round ball with its own film, a dome above the water and the rest seen through it, and an empty slot of the list draws nothing',
      seen.length === 2 && seen.every(({ a, none }) => a.out > 300 && a.ball - a.out > 300 && good(a) && none.wrong > 0.9 * a.ball),
      placed ? seen.map(({ R, a, none }) => `${p3(R * 1e6)} µm: ${a.ball} pixels, ${a.out} of them dome, ${a.wrong} normals wrong (worst ${p3(a.worst)}, bar 0.01), ${p3(a.far * 1e6)} µm out in depth, its mirrored share out by ${p3(a.mirrored)}, ${a.passed} passed shares wrong; with no speck there ${none.wrong} wrong`).join('; ') : `the page sends ${spheres.length} specks for ${live.length} live ones, or not where they are`);
  }
  // 0g. a hard-edged lamp behind the bare floor and nothing else: a pixel whose stated place looks past the lamp's rim
  // is black, unless some sample looked elsewhere. (Read outside the rim and not within it: the floor sends some
  // samples back up by its Fresnel share, a gamble, so a pixel of lamp is not one brightness.)
  {
    const RIM = 0.02, scene = { ...base, layers: [], eye: [0, 0, 0.03], target: [0, 0, 0], fovY: 0.5, lights: [[0, 0, -0.1, 0, 0, 0, 1, 0, 1, 1, 1, RIM]] };
    const read = (exe, guides) => {
      const im = traceCpu(exe, 'lamp', scene, { size, jitter, samples: 8, guides });
      let leaked = 0, dark = 0, lit = 0;
      for (const i of pixels) {
        const d = rayOf(im, i), p = along(im.eye, d, (-0.1 - im.eye[2]) / d[2]), r = Math.hypot(p[0], p[1]), v = at(im.color, i, 1);
        if (Math.abs(r - RIM) < 1e-5) continue;
        if (r < RIM) { lit++; if (!(v > 0)) dark++; } else if (v !== 0) leaked++;
      }
      return { leaked, dark, lit };
    };
    const a = read(ship.exe, true), off = read(ship.exe, false), b = read(bad.exe, true);
    check('0g. every sample of a frame the denoiser reads looks at the one place in the pixel the frame says, and a frame nothing reads still spreads them', a.lit > 1000 && a.leaked === 0 && a.dark === 0 && b.leaked > 50 && off.leaked > 50,
      `a hard-edged lamp on ${a.lit} pixels: ${a.leaked} pixels past its rim have light in them and ${a.dark} within it have none, at 8 samples; with all but the first spread, as it was, ${b.leaked} have, and ${off.leaked} with no denoiser`);
  }
  // 0j. two bubbles that press (52-13g-2): 3 mm each, 4.5 mm apart, held clear of the water so that every face
  // is a soap film and every ray through them stays straight. What a pixel passes is then the product, over the
  // films its ray crosses, of what each does not mirror: each bubble's cap on its own side, and the wall between
  // them once, 0.66 of a radius from the axis to its rim. Drawn as two whole spheres the same ray crosses each
  // cap inside the other bubble and no wall at all. The films are given one thickness each, so that the wall's
  // and the caps' cannot be taken for one another.
  {
    const R = 0.003, z = 0.006, half = 0.00225, CAP = 400, WALL = 250, rim = Math.sqrt(R * R - half * half);
    const look = { ...base, eye: [0.014, -0.006, 0.034], target: [0, 0, z], fovY: 0.27 };
    const pair = { ...look, spheres: [-half, half].map((x) => [x, 0, z, R, CAP, CAP, 1.33, 0]), planes: [[0, 1, 0, 0, half, WALL], [1, -1, 0, 0, half, WALL]] };
    // The control is the same build given the same two spheres and no walls, which is what it drew before it read
    // them. (The build with the faults put back will not do: it has other lines' faults in it.)
    const read = (scene) => {
      const bare = traceCpu(ship.exe, 'nopair', look, { size, jitter }), im = traceCpu(ship.exe, 'pair', scene, { size, jitter });
      let seen = 0, through = 0, wrong = 0, worst = 0;
      for (const i of pixels) {
        const d = rayOf(im, i), films = [];
        let edge = false, wall = false;
        for (const [side, x] of [[-1, -half], [1, half]]) {
          const c = [x, 0, z], oc = sub(im.eye, c), tc = -dot(oc, d), miss = Math.hypot(...along(oc, d, tc));
          if (Math.abs(miss - R) < 0.01 * R) edge = true;
          if (miss >= R) continue;
          for (const t of [tc - Math.sqrt(R * R - miss * miss), tc + Math.sqrt(R * R - miss * miss)]) {
            const p = along(im.eye, d, t);
            if (Math.abs(p[0]) < 0.01 * R) edge = true;
            if (p[0] * side > 0) films.push([CAP, Math.abs(dot(sub(p, c), d)) / R]);
          }
        }
        const t = -im.eye[0] / d[0], on = along(im.eye, d, t), from = Math.hypot(on[1], on[2] - z);
        if (Math.abs(from - rim) < 0.01 * R) edge = true;
        if (from < rim) { wall = true; films.push([WALL, Math.abs(d[0])]); }
        if (edge || !films.length) continue;
        seen++; if (wall) through++;
        let off = 0;
        for (let k = 0; k < 3; k++) {
          const want = films.reduce((left, [h, cos]) => left * (1 - O.filmRgb(h, cos, 1, 1.33, 1)[k]), at(bare.albedo, i, k));
          off = Math.max(off, Math.abs(at(im.albedo, i, k) - want));
        }
        worst = Math.max(worst, off); if (!(off < 2e-3)) wrong++;
      }
      return { seen, through, wrong, worst };
    };
    const a = read(pair), b = read({ ...pair, planes: [] });
    check('0j. two bubbles that press on each other share one wall: a ray passes each one\'s cap on its own side and the film between them once, and no dome stands inside the other',
      a.seen > 3000 && a.through > 500 && a.wrong === 0 && b.wrong > 0.5 * a.through,
      `${a.seen} pixels of the pair, ${a.through} of them through the wall (${p3(rim / R)} of a radius), ${a.wrong} passing the wrong share (worst ${p3(a.worst)}, bar 0.002); drawn whole, as they were, ${b.wrong} are wrong`);
  }

  // 0k. the water where three walls meet (52-13o), in its own file: its known answer is a tracer of its own.
  borderLines(check, O, { exe: ship.exe, text, base, size, jitter, rayOf, nw });

  // 0m. line 14's own question, asked here of the shipped shader and then of threads that are wrong. Line 14 needs a
  // Mac with ray tracing and is the only one that asks whether the app's thread is in the picture, so what it would
  // and would not catch has to be known before it is relied on. Its bars were set from these numbers.
  {
    const scene = threadScene(O), from = (spoil) => threadDrawn(O, scene, (name, extra) => {
      const im = traceCpu(ship.exe, name, { ...scene, ...extra, borders: extra.borders.map(spoil) }, { size: [320, 200], samples: 32, guides: false });
      return { w: 320, h: 200, px: im.color };
    });
    const right = from((b) => b);
    const wrong = {
      'half as thick': from(([c, p, a, r]) => [c, p, a, r / 2]), 'seven tenths too thick': from(([c, p, a, r]) => [c, p, a, r * 1.7]),
      'moved by half its radius': from(([c, [x, y, z], a, r]) => [c, [x + r / 2, y, z], a, r]),
    };
    check('0m. the question line 14 asks of the app\'s picture finds the thread where it is, and is not content with one too thin, too thick or out of its place',
      threadHolds(right) && Object.values(wrong).every((t) => t.found === 1 && !threadHolds(t)),
      `${threadSaid(right)}; ${Object.entries(wrong).map(([what, t]) => `${what}: ${t.changed} changed, ${t.astray} off it`).join('; ')}`);
  }

  // 0h. the shared rays (52-13h)
  {
    const waves = (z, a) => ({ side: 33, heights: [...Array(33 * 33).keys()].map((i) => z + a * Math.sin((i % 33) / 4) * Math.cos(Math.floor(i / 33) / 5)) });
    const lights = [[0, 0, -0.1, 0, 0, 0, 1, 0, 1, 1, 1, 0.02], [0, 0, 0.1, 1, 0, 0, 1, 0.02, 6, 6, 6, 0.03]], eye = [0, 0, 0.3], look = { ...base, lights, eye, fovY: 0.05, focus: 0.298, lightBlur: 0.002 };
    const spheres = [[0, 0, 0.0011, 0.001, 150, 700, 1.33, 0], [0.004, 0.001, 0.0018, 0.0015, 150, 700, 1.33, 0], [-0.004, -0.002, 0.0006, 0.0005, 150, 700, 1.33, 0], [0.001, -0.004, 0.0013, 0.0012, 150, 700, 1.33, 0]];
    const scenes = {
      'level water': look,
      'domes and bubbles under a lens': { ...look, spheres, aperture: 0.004 },
      'oil on water, both waved': { ...look, spheres, dye: [300, 100, 20], media: [[1, 0, 0], [O.CAUCHY_OIL.a, O.CAUCHY_OIL.b, 0], WATER], layers: [{ ...waves(0.003, 2e-4), above: 0, below: 1 }, { ...waves(0.002, 1e-4), above: 1, below: 2 }] },
    };
    const said = [], apart = (a, b) => a.reduce((n, v, i) => n + (Object.is(v, b[i]) ? 0 : 1), 0);
    let ok = true, tripped = 0;
    for (const [what, scene] of Object.entries(scenes)) {
      const how = { size, samples: 2, jitter, guides: false }, a = traceCpu(ship.exe, 'shared', scene, how), b = traceCpu(alone.exe, 'unshared', scene, how), c = traceCpu(bad.exe, 'loose', scene, how);
      const n = apart(a.color, b.color), per = (im) => im.traversals / (pixels.length * 2);
      ok &&= n === 0 && per(a) < 0.7 * per(b) && b.color.every(Number.isFinite) && b.color.some((v, i) => i % 4 < 3 && v > 0.5); tripped += apart(c.color, b.color) > 0 ? 1 : 0;
      said.push(`${what}: ${p3(per(a))} rays a sample for ${p3(per(b))}, ${n} values apart`);
    }
    check('0h. the colours of a sample share the rays they agree on: the same picture to the last bit, for under 0.7 of the rays', ok && tripped === 3, `${said.join('; ')}; taking a near ray's answer for its own spoils ${tripped} of 3`);
    // Sixteen looks a pixel, spread over it, with nothing reading the guides: a picture and not a frame.
    return { w: size[0], h: size[1], px: traceCpu(ship.exe, 'picture', scenes['domes and bubbles under a lens'], { size, samples: 16, guides: false }).color };
  }
}
