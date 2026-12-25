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
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const MSL = 'mac/Sources/ChromaGlassRay/Resources';
const TMP = 'node_modules/.cache/raycpu';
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
  return { text: [...nums, ...heights, ...(s.dye || [1, 1, 1]), ...spheres.flat()].join(' '), camera: { f, r, u, th, aspect } };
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

// What the shipped kernel must not become again. Each is a fault the tracer had (the first five) or could have had
// (the last), put back into its text by hand, and every line below is asked for its own: a line that stays green on
// it reads nothing. One compile holds them all, because each spoils a plane or a scene the others do not look at.
const FAULTS = [
  ['the depth of a slanting ray is its length laid along the camera\'s axis', 'float4(gP, 1.0);', 'float4(S.eye.xyz + S.fwd.xyz * length(gP - S.eye.xyz), 1.0);'],
  ['the guide stops at the first face', 'if (!found || (ball && !seen))', 'if (!found)'],
  ['the mirrored share is told as all of it', 'oSpec.write(float4(mirror, 1.0), g);', 'oSpec.write(float4(1.0), g);'],
  ['the passed share is told as all of it', 'oAlbedo.write(float4(pass, 1.0), g);', 'oAlbedo.write(float4(1.0), g);'],
  ['only the first sample looks where the frame says it does', '(s == 0 || S.misc.w > 0 ?', '(s == 0 ?'],
  ['a path takes the answer of a ray that is only near its own', 'known = all(met.d == d) && all(met.o == o);', 'known = length(met.d - d) < 0.05 && length(met.o - o) < 0.0002;'],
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

  // 0d, 0f. a leaning look at dyed water: the depth, the normal and the two shares
  {
    const read = (exe) => {
      const im = traceCpu(exe, 'leaning', leaning, { size, jitter });
      let far = 0, tilt = 0, passed = 0, mirrored = 0, water = 0, floor = 0;
      for (const i of pixels) {
        const d = rayOf(im, i), p = along(im.eye, d, (SURFACE - im.eye[2]) / d[2]), out = Math.max(Math.abs(p[0]), Math.abs(p[1])) - 0.01;
        if (Math.abs(out) < 2e-5) continue;   // the pixel looks at the liquid's very edge
        const on = out < 0, spot = on ? p : along(im.eye, d, -im.eye[2] / d[2]);
        far = Math.max(far, Math.abs(metres(at(im.depth, i, 0)) - dot(sub(spot, im.eye), im.camera.f)));
        tilt = Math.max(tilt, ...[0, 0, 1].map((v, c) => Math.abs(at(im.normal, i, c) - v)));
        if (on) water++; else { floor++; continue; }
        const F = O.fresnel(-d[2], 1, nw), w = O.refract(d, [0, 0, 1], 1, nw), g = O.refract(d, [0, 0, 1], 1, ng);
        const left = (1 - F) * (1 - O.fresnel(-w[2], nw, ng)) * (1 - O.fresnel(-g[2], ng, 1));
        leaning.dye.forEach((s, c) => { passed = Math.max(passed, Math.abs(at(im.albedo, i, c) - left * O.beer(s, SURFACE / -w[2]))); mirrored = Math.max(mirrored, Math.abs(at(im.spec, i, c) - F)); });
      }
      return { far, tilt, passed, mirrored, water, floor };
    };
    const a = read(ship.exe), b = read(bad.exe);
    check('0d. the denoiser is told how far off the water and the floor are, at every pixel of a leaning camera, to a micron', a.water > 5000 && a.floor > 1000 && a.far < 1e-6 && a.tilt < 1e-6 && b.far > 1e-4,
      `farthest out ${p3(a.far * 1e6)} µm over ${a.water} pixels of water and ${a.floor} of floor, its normal level to ${p3(a.tilt)}; with the ray's length laid along the axis, as it was, ${p3(b.far * 1e6)} µm`);
    check('0f. the denoiser is told the share of the light the water passes (Fresnel at three faces, the dye by Beer) and the share it mirrors', a.passed < 1e-5 && a.mirrored < 1e-5 && b.passed > 0.1 && b.mirrored > 0.1,
      `farthest out ${p3(a.passed)} and ${p3(a.mirrored)} of 1 (bar 1e-5); told as 1 and 1, ${p3(b.passed)} and ${p3(b.mirrored)}`);
  }
  // 0e. a bubble lying under level water: what is in front of the camera is the bubble, where Snell puts it
  {
    const c = [0.0004, -0.0003, 0.001], R = 0.0008, scene = { ...base, eye: [0.004, -0.006, 0.03], fovY: 0.12, spheres: [[...c, R, 150, 700, 1.33, 0]] };
    const read = (exe) => {
      const im = traceCpu(exe, 'under', scene, { size, jitter });
      let ball = 0, wrong = 0, worst = 0, far = 0;
      for (const i of pixels) {
        const d = rayOf(im, i), p = along(im.eye, d, (SURFACE - im.eye[2]) / d[2]), w = O.refract(d, [0, 0, 1], 1, nw);
        const oc = sub(p, c), tc = -dot(oc, w), miss = Math.hypot(...along(oc, w, tc));
        if (Math.abs(miss - R) < 0.01 * R) continue;   // the outline itself, where the normal turns faster than a float can say
        const spot = miss < R ? along(p, w, tc - Math.sqrt(R * R - miss * miss)) : p, n = miss < R ? sub(spot, c).map((v) => v / R) : [0, 0, 1];
        if (miss < R) ball++;
        const off = Math.max(...n.map((v, k) => Math.abs(at(im.normal, i, k) - v)));
        worst = Math.max(worst, off); if (off > 0.01) wrong++;
        far = Math.max(far, Math.abs(metres(at(im.depth, i, 0)) - dot(sub(spot, im.eye), im.camera.f)));
      }
      return { ball, wrong, worst, far };
    };
    const a = read(ship.exe), b = read(bad.exe);
    check('0e. the denoiser is told of a bubble lying under the water: its own round normal and depth, inside the outline Snell\'s law draws and nowhere else', a.ball > 500 && a.wrong === 0 && a.far < 2e-6 && b.wrong > 0.9 * a.ball,
      `${a.ball} pixels of bubble, ${a.wrong} of the picture's normals wrong (worst ${p3(a.worst)}, bar 0.01), the depth out by ${p3(a.far * 1e6)} µm at most; stopped at the first face, as it was, ${b.wrong} are wrong`);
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
        if (r < RIM) { lit++; if (v === 0) dark++; } else if (v !== 0) leaked++;
      }
      return { leaked, dark, lit };
    };
    const a = read(ship.exe, true), off = read(ship.exe, false), b = read(bad.exe, true);
    check('0g. every sample of a frame the denoiser reads looks at the one place in the pixel the frame says, and a frame nothing reads still spreads them', a.lit > 1000 && a.leaked === 0 && a.dark === 0 && b.leaked > 50 && off.leaked > 50,
      `a hard-edged lamp on ${a.lit} pixels: ${a.leaked} pixels past its rim have light in them and ${a.dark} within it have none, at 8 samples; with all but the first spread, as it was, ${b.leaked} have, and ${off.leaked} with no denoiser`);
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
      ok &&= n === 0 && per(a) < 0.7 * per(b) && b.color.some((v) => v > 0.5); tripped += apart(c.color, b.color) > 0 ? 1 : 0;
      said.push(`${what}: ${p3(per(a))} rays a sample for ${p3(per(b))}, ${n} values apart`);
    }
    check('0h. the colours of a sample share the rays they agree on: the same picture to the last bit, for under 0.7 of the rays', ok && tripped > 0, `${said.join('; ')}; taking a near ray's answer for its own spoils ${tripped} of 3`);
    // Sixteen looks a pixel, spread over it, with nothing reading the guides: a picture and not a frame.
    return { w: size[0], h: size[1], px: traceCpu(ship.exe, 'picture', scenes['domes and bubbles under a lens'], { size, samples: 16, guides: false }).color };
  }
}
